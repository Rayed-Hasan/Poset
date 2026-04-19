// =============================================================================
// Conversation Routes — List conversations & messages
// routes/conversations.js
// =============================================================================

import { Router } from "express";
import { supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace } from "../middleware/auth.js";
import { validateParams, validateQuery } from "../middleware/validate.js";
import { UUIDParamSchema } from "../schemas/index.js";
import { AppError } from "../middleware/errorHandler.js";
import { z } from "zod";
import { logger, getRequestId } from "../lib/logger.js";
import { emitWebhookEvent } from "../services/webhookService.js";

const router = Router();

// =============================================================================
// Query Schemas
// =============================================================================

const ConversationListQuery = z.object({
  status: z.enum(["active", "resolved", "handed_off"]).optional(),
  channel: z.enum(["web_widget", "whatsapp", "instagram"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// =============================================================================
// GET /api/conversations — List conversations for workspace
// =============================================================================
router.get(
  "/",
  verifyJWT,
  requireWorkspace,
  validateQuery(ConversationListQuery),
  async (req, res, next) => {
    try {
      const { status, channel, page, limit } = req.query;
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("conversations")
        .select(
          `
          id, bot_id, channel, status, sales_stage, visitor_id,
          started_at, last_message_at, resolved_at, metadata,
          leads!lead_id ( id, name, email, phone, score, status ),
          messages ( content, role, created_at )
        `,
          { count: "exact" }
        )
        .eq("workspace_id", req.workspaceId)
        .order("last_message_at", { ascending: false })
        .order("created_at", { foreignTable: "messages", ascending: false })
        .limit(1, { foreignTable: "messages" })
        .range(offset, offset + limit - 1);

      if (status) query = query.eq("status", status);
      if (channel) query = query.eq("channel", channel);

      const { data, error, count } = await query;

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          error: error.message,
        }, "[conversations/list] Query failed");
        throw new AppError("Failed to retrieve conversations.", 500);
      }

      const conversationsWithPreview = (data ?? []).map((convo) => {
        const lastMsg = convo.messages?.[0];

        return {
          ...convo,
          customer: convo.leads || { name: convo.visitor_id },
          last_message: lastMsg?.content?.slice(0, 100) || null,
          last_message_role: lastMsg?.role || null,
          updated_at: convo.last_message_at,
        };
      });

      return res.status(200).json({
        conversations: conversationsWithPreview,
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
// GET /api/conversations/:id/messages — Get messages for a conversation
// =============================================================================
router.get(
  "/:id/messages",
  verifyJWT,
  requireWorkspace,
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      // Verify conversation belongs to this workspace
      const { data: convo } = await supabaseAdmin
        .from("conversations")
        .select("id, channel, status, sales_stage, visitor_id, leads(id, name, email, score)")
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (!convo) {
        throw new AppError("Conversation not found.", 404, "NOT_FOUND");
      }

      const { data: messages, error } = await supabaseAdmin
        .from("messages")
        .select("id, role, content, intent, confidence, created_at")
        .eq("conversation_id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: true });

      if (error) {
        throw new AppError("Failed to retrieve messages.", 500);
      }

      return res.status(200).json({
        conversation: convo,
        messages: messages ?? [],
      });
    } catch (err) {
      next(err);
    }
  }
);
// =============================================================================
// PATCH /api/conversations/:id — Update conversation status (takeover/resolve)
// =============================================================================
router.patch(
  "/:id",
  verifyJWT,
  requireWorkspace,
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      const { status } = req.body;
      const allowed = ["active", "handed_off", "resolved"];

      if (!status || !allowed.includes(status)) {
        throw new AppError(
          `Invalid status. Must be one of: ${allowed.join(", ")}`,
          400,
          "INVALID_STATUS"
        );
      }

      const updates = { status };
      if (status === "resolved") {
        updates.resolved_at = new Date().toISOString();
      }

      const { data: convo, error } = await supabaseAdmin
        .from("conversations")
        .update(updates)
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .select()
        .single();

      if (error || !convo) {
        throw new AppError("Failed to update conversation.", 500);
      }

      if (status === "resolved") {
        emitWebhookEvent(req.workspaceId, "conversation_closed", {
          conversation_id: convo.id,
          bot_id: convo.bot_id,
          channel: convo.channel,
          visitor_id: convo.visitor_id,
          lead_id: convo.lead_id,
          resolved_at: convo.resolved_at,
        });
      }

      return res.status(200).json({ data: convo });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
