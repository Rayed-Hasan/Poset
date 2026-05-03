// =============================================================================
// Workspace Routes
// =============================================================================

import { Router } from "express";
import { z } from "zod";
import crypto from "crypto";
import { supabase, supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace, requireRole } from "../middleware/auth.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import {
  CreateWorkspaceSchema,
  UpdateWorkspaceSchema,
  InviteMemberSchema,
  UUIDParamSchema,
} from "../schemas/index.js";
import { AppError } from "../middleware/errorHandler.js";
import { logger, getRequestId } from "../lib/logger.js";
import { PLAN_LIMITS } from "./billing.js";
import { attachWorkspacePlan, normalizePlan } from "../middleware/planGuard.js";
import {
  extractWorkspaceFeatureFlags,
  mergeWorkspaceFeatureFlags,
} from "../lib/workspaceFeatureFlags.js";
import { logAuditEvent } from "../services/automation/auditService.js";

const router = Router();

const WorkspaceFeatureFlagsSchema = z
  .object({
    concierge_enabled: z.boolean().optional(),
    self_serve_enabled: z.boolean().optional(),
  })
  .refine(
    (value) =>
      Object.prototype.hasOwnProperty.call(value, "concierge_enabled") ||
      Object.prototype.hasOwnProperty.call(value, "self_serve_enabled"),
    {
      message: "At least one feature flag must be provided.",
    }
  );

// =============================================================================
// POST /api/workspaces — Create a new workspace
// =============================================================================
router.post(
  "/",
  verifyJWT,
  validateBody(CreateWorkspaceSchema),
  async (req, res, next) => {
    try {
      const { name, slug, primary_channel, signup_source } = req.body;
      const userId = req.user.id;
      const isMigrationSignup = ["interakt_migration", "zoko_migration"].includes(signup_source);

      // Check slug uniqueness
      const { data: existing } = await supabase
        .from("workspaces")
        .select("id")
        .eq("slug", slug)
        .single();

      if (existing) {
        throw new AppError("This slug is already taken.", 409, "SLUG_TAKEN", "slug");
      }

      // Create workspace
      const trialDays = isMigrationSignup ? 14 : 7;
      const trialEndsAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString();
      const initialPlan = isMigrationSignup ? "growth" : "starter";
      const resolvedPrimaryChannel = primary_channel || (isMigrationSignup ? "whatsapp" : "widget");
      const defaultFeatureFlags = isMigrationSignup
        ? { concierge_enabled: true, self_serve_enabled: false }
        : { concierge_enabled: false, self_serve_enabled: true };

      const insertPayload = {
        owner_id: userId,
        name,
        slug,
        plan: initialPlan,
        plan_expires_at: trialEndsAt,
        settings: {
          feature_flags: defaultFeatureFlags,
        },
      };

      // Include optional two-product architecture fields
      if (resolvedPrimaryChannel) insertPayload.primary_channel = resolvedPrimaryChannel;
      if (signup_source) insertPayload.signup_source = signup_source;

      const { data: workspace, error: wsError } = await supabaseAdmin
        .from("workspaces")
        .insert(insertPayload)
        .select()
        .single();

      if (wsError) {
        logger.error({
          requestId: getRequestId(req),
          error: wsError.message,
          userId,
          slug,
        }, "[workspaces/create] Workspace insert failed");
        throw new AppError("Failed to create workspace.", 500);
      }

      // Add creator as admin member
      const { error: memberError } = await supabaseAdmin
        .from("workspace_members")
        .insert({
          workspace_id: workspace.id,
          user_id: userId,
          role: "admin",
        });

      if (memberError) {
        logger.error({
          requestId: getRequestId(req),
          error: memberError.message,
          workspaceId: workspace.id,
          userId,
        }, "[workspaces/create] Member insert failed");
        // Rollback workspace creation
        await supabaseAdmin.from("workspaces").delete().eq("id", workspace.id);
        throw new AppError("Failed to create workspace membership.", 500);
      }

      await logAuditEvent({
        workspaceId: workspace.id,
        userId,
        action: "workspace.created",
        resourceType: "workspace",
        resourceId: workspace.id,
        metadata: {
          name: workspace.name,
          plan: workspace.plan,
          primary_channel: workspace.primary_channel ?? null,
          signup_source: signup_source || null,
        },
        ipAddress: req.ip,
      });

      return res.status(201).json({
        data: {
          ...workspace,
          feature_flags: extractWorkspaceFeatureFlags(workspace.settings),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/workspaces — List current user's workspaces (with pagination)
// =============================================================================
const WorkspaceListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

router.get(
  "/",
  verifyJWT,
  validateQuery(WorkspaceListQuery),
  async (req, res, next) => {
    try {
      const { page, limit } = req.query;
      const offset = (page - 1) * limit;
      const userId = req.user.id;

      // Get all workspace_ids user belongs to
      const { data: memberships, error: memError } = await supabaseAdmin
        .from("workspace_members")
        .select("workspace_id, role")
        .eq("user_id", userId);

      if (memError) {
        throw new AppError("Failed to retrieve workspaces.", 500);
      }

      if (!memberships || memberships.length === 0) {
        return res.status(200).json({ data: [], total: 0, page, limit });
      }

      const workspaceIds = memberships.map((m) => m.workspace_id);

      const { data: workspaces, error: wsError, count } = await supabaseAdmin
        .from("workspaces")
        .select("*", { count: "exact" })
        .in("id", workspaceIds)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (wsError) {
        throw new AppError("Failed to retrieve workspaces.", 500);
      }

      // Attach user's role to each workspace
      const result = workspaces.map((ws) => ({
        ...ws,
        user_role: memberships.find((m) => m.workspace_id === ws.id)?.role,
        feature_flags: extractWorkspaceFeatureFlags(ws.settings),
      }));

      return res.status(200).json({
        data: result,
        total: count ?? 0,
        page,
        limit,
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/workspaces/:id — Get workspace detail
// =============================================================================
router.get(
  "/:id",
  verifyJWT,
  validateParams(UUIDParamSchema),
  requireWorkspace,
  async (req, res, next) => {
    try {
      const { data: workspace, error } = await supabase
        .from("workspaces")
        .select("*")
        .eq("id", req.workspaceId)
        .single();

      if (error || !workspace) {
        throw new AppError("Workspace not found.", 404, "NOT_FOUND");
      }

      return res.status(200).json({
        data: {
          ...workspace,
          user_role: req.userRole,
          feature_flags: extractWorkspaceFeatureFlags(workspace.settings),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/workspaces/:id/features — Get workspace feature flags
// =============================================================================
router.get(
  "/:id/features",
  verifyJWT,
  validateParams(UUIDParamSchema),
  requireWorkspace,
  async (req, res, next) => {
    try {
      const { data: workspace, error } = await supabaseAdmin
        .from("workspaces")
        .select("id, settings")
        .eq("id", req.workspaceId)
        .single();

      if (error || !workspace) {
        throw new AppError("Workspace not found.", 404, "NOT_FOUND");
      }

      return res.status(200).json({
        data: {
          workspace_id: workspace.id,
          feature_flags: extractWorkspaceFeatureFlags(workspace.settings),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// PATCH /api/workspaces/:id/features — Update workspace feature flags (admin)
// =============================================================================
router.patch(
  "/:id/features",
  verifyJWT,
  validateParams(UUIDParamSchema),
  requireWorkspace,
  requireRole("admin"),
  validateBody(WorkspaceFeatureFlagsSchema),
  async (req, res, next) => {
    try {
      const { data: workspace, error: workspaceError } = await supabaseAdmin
        .from("workspaces")
        .select("id, settings")
        .eq("id", req.workspaceId)
        .single();

      if (workspaceError || !workspace) {
        throw new AppError("Workspace not found.", 404, "NOT_FOUND");
      }

      const mergedSettings = mergeWorkspaceFeatureFlags(workspace.settings, req.body);

      const { data: updatedWorkspace, error } = await supabaseAdmin
        .from("workspaces")
        .update({
          settings: mergedSettings,
          updated_at: new Date().toISOString(),
        })
        .eq("id", req.workspaceId)
        .select("id, settings")
        .single();

      if (error || !updatedWorkspace) {
        throw new AppError("Failed to update workspace feature flags.", 500);
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "workspace.settings_updated",
        resourceType: "workspace",
        resourceId: req.workspaceId,
        metadata: { feature_flags: req.body },
        ipAddress: req.ip,
      });

      return res.status(200).json({
        data: {
          workspace_id: updatedWorkspace.id,
          feature_flags: extractWorkspaceFeatureFlags(updatedWorkspace.settings),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// PATCH /api/workspaces/:id — Update workspace (admin only)
// =============================================================================
router.patch(
  "/:id",
  verifyJWT,
  validateParams(UUIDParamSchema),
  requireWorkspace,
  requireRole("admin"),
  validateBody(UpdateWorkspaceSchema),
  async (req, res, next) => {
    try {
      const allowedFields = [
        "name",
        "settings",
        "onboarding_completed",
        "onboarding_steps_completed",
      ];

      const updates = { updated_at: new Date().toISOString() };
      for (const field of allowedFields) {
        if (field in req.body) updates[field] = req.body[field];
      }

      const { data: workspace, error } = await supabaseAdmin
        .from("workspaces")
        .update(updates)
        .eq("id", req.workspaceId)
        .select()
        .single();

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          error: error.message,
          workspaceId: req.workspaceId,
        }, "[workspaces/update] Update failed");
        throw new AppError("Failed to update workspace.", 500);
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "workspace.settings_updated",
        resourceType: "workspace",
        resourceId: req.workspaceId,
        metadata: { updates: Object.keys(req.body || {}) },
        ipAddress: req.ip,
      });

      return res.status(200).json({ data: workspace });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// DELETE /api/workspaces/:id — Delete workspace (admin only)
// =============================================================================
router.delete(
  "/:id",
  verifyJWT,
  validateParams(UUIDParamSchema),
  requireWorkspace,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const { data: workspace } = await supabaseAdmin
        .from("workspaces")
        .select("id, name")
        .eq("id", req.workspaceId)
        .single();

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "workspace.deleted",
        resourceType: "workspace",
        resourceId: req.workspaceId,
        metadata: { name: workspace?.name || null },
        ipAddress: req.ip,
      });

      const { error } = await supabase
        .from("workspaces")
        .delete()
        .eq("id", req.workspaceId);

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          error: error.message,
          workspaceId: req.workspaceId,
        }, "[workspaces/delete] Delete failed");
        throw new AppError("Failed to delete workspace.", 500);
      }

      return res.status(200).json({ message: "Workspace deleted successfully." });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/workspaces/:id/members — List workspace members
// =============================================================================
router.get(
  "/:id/members",
  verifyJWT,
  validateParams(UUIDParamSchema),
  requireWorkspace,
  async (req, res, next) => {
    try {
      const { data: members, error } = await supabase
        .from("workspace_members")
        .select(`
          id,
          role,
          joined_at,
          user_id,
          users ( id, email, full_name, avatar_url )
        `)
        .eq("workspace_id", req.workspaceId)
        .order("joined_at", { ascending: true });

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          error: error.message,
          workspaceId: req.workspaceId,
        }, "[workspaces/members] Query failed");
        throw new AppError("Failed to retrieve members.", 500);
      }

      return res.status(200).json({ data: members });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/workspaces/:id/members — Invite member (admin only)
// =============================================================================
router.post(
  "/:id/members",
  verifyJWT,
  validateParams(UUIDParamSchema),
  requireWorkspace,
  attachWorkspacePlan,
  requireRole("admin"),
  validateBody(InviteMemberSchema),
  async (req, res, next) => {
    try {
      const { email, role } = req.body;

      // Find user by email
      const { data: users, error: userError } = await supabase
        .from("users")
        .select("id")
        .eq("email", email)
        .single();

      if (userError || !users) {
        throw new AppError(
          "No user found with that email. They must sign up first.",
          404,
          "USER_NOT_FOUND",
          "email"
        );
      }

      // Check not already a member
      const { data: existingMember } = await supabase
        .from("workspace_members")
        .select("id")
        .eq("workspace_id", req.workspaceId)
        .eq("user_id", users.id)
        .single();

      if (existingMember) {
        throw new AppError("User is already a member of this workspace.", 409, "ALREADY_MEMBER");
      }

      // Enforce plan seat limits before inviting another member.
      const normalizedPlan = normalizePlan(req.workspacePlan || "scale");
      const seatLimit = req.workspacePlan
        ? ((PLAN_LIMITS[normalizedPlan] ?? PLAN_LIMITS.starter).team_members ?? Infinity)
        : Infinity;

      if (Number.isFinite(seatLimit)) {
        const { count: memberCount, error: countError } = await supabaseAdmin
          .from("workspace_members")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", req.workspaceId);

        if (countError) {
          throw new AppError("Failed to validate team seat limits.", 500);
        }

        if ((memberCount ?? 0) >= seatLimit) {
          throw new AppError(
            `Your ${normalizedPlan} plan allows up to ${seatLimit} team seat(s). Upgrade to invite more members.`,
            403,
            "PLAN_LIMIT_REACHED"
          );
        }
      }

      // Add member
      const { data: member, error: insertError } = await supabase
        .from("workspace_members")
        .insert({
          workspace_id: req.workspaceId,
          user_id: users.id,
          role,
          invited_by: req.user.id,
        })
        .select()
        .single();

      if (insertError) {
        logger.error({
          requestId: getRequestId(req),
          error: insertError.message,
          workspaceId: req.workspaceId,
          invitedUserId: users.id,
        }, "[workspaces/invite] Invite failed");
        throw new AppError("Failed to invite member.", 500);
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "member.invited",
        resourceType: "member",
        resourceId: member.id,
        metadata: {
          invited_user_id: users.id,
          email,
          role,
        },
        ipAddress: req.ip,
      });

      return res.status(201).json({ data: member });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/workspaces/:id/invites — Create shareable invite link (admin only)
// =============================================================================
const CreateInviteSchema = z.object({
  role: z.enum(["admin", "member"]).default("member"),
  expires_in_days: z.number().int().min(1).max(30).default(7),
  max_uses: z.number().int().min(1).max(100).default(1),
});

router.post(
  "/:id/invites",
  verifyJWT,
  validateParams(UUIDParamSchema),
  requireWorkspace,
  requireRole("admin"),
  validateBody(CreateInviteSchema),
  async (req, res, next) => {
    try {
      const { role, expires_in_days, max_uses } = req.body;
      const token = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
      const expiresAt = new Date(Date.now() + expires_in_days * 24 * 60 * 60 * 1000).toISOString();

      const { data: invite, error } = await supabaseAdmin
        .from("workspace_invites")
        .insert({
          workspace_id: req.workspaceId,
          token_hash: tokenHash,
          role,
          created_by: req.user.id,
          expires_at: expiresAt,
          max_uses,
        })
        .select()
        .single();

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          error: error.message,
          workspaceId: req.workspaceId,
        }, "[workspaces/invites/create] Create failed");
        throw new AppError("Failed to create invite.", 500);
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "member.invite_link_created",
        resourceType: "invite",
        resourceId: invite.id,
        metadata: {
          role,
          expires_at: expiresAt,
          max_uses,
        },
        ipAddress: req.ip,
      });

      return res.status(201).json({
        data: {
          ...invite,
          token, // Only return the raw token once
          invite_url: `${process.env.ALLOWED_ORIGIN || "http://localhost:5173"}/invite/${token}`,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/workspaces/:id/invites — List active invites (admin only)
// =============================================================================
router.get(
  "/:id/invites",
  verifyJWT,
  validateParams(UUIDParamSchema),
  requireWorkspace,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const { data: invites, error } = await supabaseAdmin
        .from("workspace_invites")
        .select("*")
        .eq("workspace_id", req.workspaceId)
        .is("revoked_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });

      if (error) {
        throw new AppError("Failed to retrieve invites.", 500);
      }

      return res.status(200).json({ data: invites });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// DELETE /api/workspaces/:id/invites/:inviteId — Revoke invite (admin only)
// =============================================================================
router.delete(
  "/:id/invites/:inviteId",
  verifyJWT,
  validateParams(z.object({ id: z.string().uuid(), inviteId: z.string().uuid() })),
  requireWorkspace,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const { inviteId } = req.params;

      const { error } = await supabaseAdmin
        .from("workspace_invites")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", inviteId)
        .eq("workspace_id", req.workspaceId);

      if (error) {
        throw new AppError("Failed to revoke invite.", 500);
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "member.invite_revoked",
        resourceType: "invite",
        resourceId: inviteId,
        metadata: {},
        ipAddress: req.ip,
      });

      return res.status(200).json({ message: "Invite revoked successfully." });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/workspaces/invites/:token/accept — Accept invite (auth user)
// =============================================================================
router.post(
  "/invites/:token/accept",
  verifyJWT,
  async (req, res, next) => {
    try {
      const { token } = req.params;
      const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

      // Find valid invite
      const { data: invite, error: inviteError } = await supabaseAdmin
        .from("workspace_invites")
        .select("*")
        .eq("token_hash", tokenHash)
        .is("revoked_at", null)
        .gt("expires_at", new Date().toISOString())
        .single();

      if (inviteError || !invite) {
        throw new AppError("Invalid or expired invite link.", 404, "INVALID_INVITE");
      }

      if (invite.used_count >= invite.max_uses) {
        throw new AppError("This invite link has already been used.", 410, "INVITE_EXHAUSTED");
      }

      // Check if already a member
      const { data: existingMember } = await supabaseAdmin
        .from("workspace_members")
        .select("id")
        .eq("workspace_id", invite.workspace_id)
        .eq("user_id", req.user.id)
        .single();

      if (existingMember) {
        throw new AppError("You are already a member of this workspace.", 409, "ALREADY_MEMBER");
      }

      // Add member
      const { error: memberError } = await supabaseAdmin
        .from("workspace_members")
        .insert({
          workspace_id: invite.workspace_id,
          user_id: req.user.id,
          role: invite.role,
        });

      if (memberError) {
        throw new AppError("Failed to join workspace.", 500);
      }

      // Update invite usage
      await supabaseAdmin
        .from("workspace_invites")
        .update({
          used_count: invite.used_count + 1,
          accepted_by: req.user.id,
          accepted_at: new Date().toISOString(),
        })
        .eq("id", invite.id);

      await logAuditEvent({
        workspaceId: invite.workspace_id,
        userId: req.user.id,
        action: "member.invite_accepted",
        resourceType: "invite",
        resourceId: invite.id,
        metadata: { role: invite.role },
        ipAddress: req.ip,
      });

      return res.status(200).json({ message: "Joined workspace successfully.", workspace_id: invite.workspace_id });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// DELETE /api/workspaces/:id/members/:memberId — Remove member (admin only)
// =============================================================================
router.delete(
  "/:id/members/:memberId",
  verifyJWT,
  validateParams(z.object({ id: z.string().uuid(), memberId: z.string().uuid() })),
  requireWorkspace,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const { memberId } = req.params;

      // Cannot remove yourself if you are the owner
      const { data: workspace } = await supabaseAdmin
        .from("workspaces")
        .select("owner_id")
        .eq("id", req.workspaceId)
        .single();

      const { data: targetMember } = await supabaseAdmin
        .from("workspace_members")
        .select("user_id")
        .eq("id", memberId)
        .single();

      if (targetMember?.user_id === workspace?.owner_id) {
        throw new AppError("Cannot remove the workspace owner.", 403, "OWNER_REMOVAL_FORBIDDEN");
      }

      const { error } = await supabaseAdmin
        .from("workspace_members")
        .delete()
        .eq("id", memberId)
        .eq("workspace_id", req.workspaceId);

      if (error) {
        throw new AppError("Failed to remove member.", 500);
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "member.removed",
        resourceType: "member",
        resourceId: memberId,
        metadata: { user_id: targetMember?.user_id || null },
        ipAddress: req.ip,
      });

      return res.status(200).json({ message: "Member removed successfully." });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// PATCH /api/workspaces/:id/members/:memberId — Change role (admin only)
// =============================================================================
router.patch(
  "/:id/members/:memberId",
  verifyJWT,
  validateParams(z.object({ id: z.string().uuid(), memberId: z.string().uuid() })),
  requireWorkspace,
  requireRole("admin"),
  validateBody(z.object({ role: z.enum(["admin", "member"]) })),
  async (req, res, next) => {
    try {
      const { memberId } = req.params;
      const { role } = req.body;

      const { error } = await supabaseAdmin
        .from("workspace_members")
        .update({ role })
        .eq("id", memberId)
        .eq("workspace_id", req.workspaceId);

      if (error) {
        throw new AppError("Failed to update member role.", 500);
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "member.role_changed",
        resourceType: "member",
        resourceId: memberId,
        metadata: { role },
        ipAddress: req.ip,
      });

      return res.status(200).json({ message: "Member role updated successfully." });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
