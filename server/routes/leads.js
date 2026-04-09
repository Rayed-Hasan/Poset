// =============================================================================
// Leads Routes — CRM Lead Management
// routes/leads.js
// =============================================================================

import { Router } from "express";
import { supabase, supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace } from "../middleware/auth.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import { UUIDParamSchema } from "../schemas/index.js";
import { AppError } from "../middleware/errorHandler.js";
import { z } from "zod";
import { logger, getRequestId } from "../lib/logger.js";

const router = Router();

// =============================================================================
// Query/Body Schemas
// =============================================================================

const LeadListQuery = z.object({
  status: z
    .enum(["new", "contacted", "qualified", "proposal", "converted", "lost"])
    .optional(),
  sort: z.enum(["score", "created_at", "updated_at", "name"]).default("created_at"),
  order: z.enum(["asc", "desc"]).default("desc"),
  channel: z.enum(["web_widget", "whatsapp"]).optional(),
  search: z.string().max(255).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const LeadUpdateSchema = z.object({
  name: z.string().min(1).max(255).trim().optional(),
  email: z.string().email().optional(),
  phone: z.string().max(50).optional(),
  status: z
    .enum(["new", "contacted", "qualified", "proposal", "converted", "lost"])
    .optional(),
  score: z.number().int().min(0).max(100).optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
  query_summary: z.string().max(2000).optional(),
});

// =============================================================================
// GET /api/leads — List leads with pagination, search, filter
// =============================================================================
router.get(
  "/",
  verifyJWT,
  requireWorkspace,
  validateQuery(LeadListQuery),
  async (req, res, next) => {
    try {
      const { status, sort, order, channel, search, page, limit } = req.query;
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("leads")
        .select(
          "id, workspace_id, bot_id, conversation_id, name, email, phone, channel, query_summary, status, score, tags, opted_out, opted_out_at, created_at, updated_at",
          { count: "exact" }
        )
        .eq("workspace_id", req.workspaceId)
        .order(sort, { ascending: order === "asc" })
        .range(offset, offset + limit - 1);

      if (status) query = query.eq("status", status);
      if (channel) query = query.eq("channel", channel);
      if (search) {
        query = query.or(
          `name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`
        );
      }

      const { data, error, count } = await query;

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          error: error.message,
        }, "[leads/list] Query failed");
        throw new AppError("Failed to retrieve leads.", 500);
      }

      return res.status(200).json({
        data: data ?? [],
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
// GET /api/leads/:id — Get single lead with conversation history
// =============================================================================
router.get(
  "/:id",
  verifyJWT,
  requireWorkspace,
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      const { data: lead, error } = await supabaseAdmin
        .from("leads")
        .select(
          "id, workspace_id, bot_id, conversation_id, name, email, phone, channel, query_summary, status, score, tags, opted_out, opted_out_at, created_at, updated_at"
        )
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (error || !lead) {
        throw new AppError("Lead not found.", 404, "NOT_FOUND");
      }

      // Get associated conversations
      const { data: conversations } = await supabaseAdmin
        .from("conversations")
        .select("id, channel, status, sales_stage, started_at, last_message_at")
        .eq("lead_id", lead.id)
        .eq("workspace_id", req.workspaceId)
        .order("last_message_at", { ascending: false });

      // Get notes
      const { data: notes } = await supabaseAdmin
        .from("lead_notes")
        .select("id, content, created_at, author_id, users(full_name)")
        .eq("lead_id", lead.id)
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: false });

      return res.status(200).json({
        data: {
          ...lead,
          conversations: conversations ?? [],
          notes: notes ?? [],
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// PATCH /api/leads/:id — Update lead
// =============================================================================
router.patch(
  "/:id",
  verifyJWT,
  requireWorkspace,
  validateParams(UUIDParamSchema),
  validateBody(LeadUpdateSchema),
  async (req, res, next) => {
    try {
      const updates = { ...req.body, updated_at: new Date().toISOString() };

      const { data: lead, error } = await supabaseAdmin
        .from("leads")
        .update(updates)
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .select()
        .single();

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          leadId: req.params.id,
          error: error.message,
        }, "[leads/update] Update failed");
        throw new AppError("Failed to update lead.", 500);
      }

      if (!lead) {
        throw new AppError("Lead not found.", 404, "NOT_FOUND");
      }

      return res.status(200).json({ data: lead });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
