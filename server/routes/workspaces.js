// =============================================================================
// Workspace Routes
// =============================================================================

import { Router } from "express";
import { supabase, supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace, requireRole } from "../middleware/auth.js";
import { validateBody, validateParams } from "../middleware/validate.js";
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

const router = Router();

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

      const insertPayload = {
        owner_id: userId,
        name,
        slug,
        plan: initialPlan,
        plan_expires_at: trialEndsAt,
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

      return res.status(201).json({ data: workspace });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/workspaces — List current user's workspaces
// =============================================================================
router.get("/", verifyJWT, async (req, res, next) => {
  try {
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
      return res.status(200).json({ data: [] });
    }

    const workspaceIds = memberships.map((m) => m.workspace_id);

    const { data: workspaces, error: wsError } = await supabaseAdmin
      .from("workspaces")
      .select("*")
      .in("id", workspaceIds)
      .order("created_at", { ascending: false });

    if (wsError) {
      throw new AppError("Failed to retrieve workspaces.", 500);
    }

    // Attach user's role to each workspace
    const result = workspaces.map((ws) => ({
      ...ws,
      user_role: memberships.find((m) => m.workspace_id === ws.id)?.role,
    }));

    return res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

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

      return res.status(200).json({ data: { ...workspace, user_role: req.userRole } });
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

      return res.status(201).json({ data: member });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
