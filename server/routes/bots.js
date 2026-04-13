// =============================================================================
// Bot Routes
// =============================================================================

import { Router } from "express";
import { supabase, supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace } from "../middleware/auth.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import {
  CreateBotSchema,
  UpdateBotSchema,
  UUIDParamSchema,
} from "../schemas/index.js";
import { AppError } from "../middleware/errorHandler.js";
import { logger, getRequestId } from "../lib/logger.js";

const router = Router();

// [Bots Route Logger is handled by global requestLogger middleware]

// Plan limits for bot count
const PLAN_BOT_LIMITS = {
  starter: 1,
  growth: 3,
  scale: Infinity,
  pro: Infinity,
};

// =============================================================================
// POST /api/bots — Create a new bot
// =============================================================================
router.post(
  "/",
  verifyJWT,
  requireWorkspace,
  validateBody(CreateBotSchema),
  async (req, res, next) => {
    try {
      // Check bot count against plan limit
      const { count, error: countError } = await supabaseAdmin
        .from("bots")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", req.workspaceId);

      if (countError) {
        throw new AppError("Failed to check bot count.", 500);
      }

      // Get workspace plan
      const { data: workspace, error: wsError } = await supabaseAdmin
        .from("workspaces")
        .select("plan")
        .eq("id", req.workspaceId)
        .single();

      if (wsError || !workspace) {
        throw new AppError("Workspace not found.", 404);
      }

      const limit = PLAN_BOT_LIMITS[workspace.plan] ?? 1;
      if (count >= limit) {
        throw new AppError(
          `Your ${workspace.plan} plan allows a maximum of ${limit} bot(s). Please upgrade.`,
          403,
          "PLAN_LIMIT_REACHED"
        );
      }

      const { name, persona_prompt, fallback_message, widget_config } = req.body;

      const { data: bot, error: insertError } = await supabaseAdmin
        .from("bots")
        .insert({
          workspace_id: req.workspaceId,
          name,
          persona_prompt,
          fallback_message,
          widget_config,
        })
        .select()
        .single();

      if (insertError) {
        logger.error({
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          error: insertError.message
        }, "[bots/create] Failed to create bot");
        throw new AppError("Failed to create bot.", 500);
      }

      return res.status(201).json({ data: bot });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/bots — List bots for current workspace
// =============================================================================
router.get("/", verifyJWT, requireWorkspace, async (req, res, next) => {
  try {
    const { data: bots, error } = await supabaseAdmin
      .from("bots")
      .select("*")
      .eq("workspace_id", req.workspaceId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new AppError("Failed to retrieve bots.", 500);
    }

    return res.status(200).json({ data: bots ?? [] });
  } catch (err) {
    next(err);
  }
});

// =============================================================================
// GET /api/bots/:id — Get bot detail
// =============================================================================
router.get(
  "/:id",
  verifyJWT,
  requireWorkspace,
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      const { data: bot, error } = await supabaseAdmin
        .from("bots")
        .select("*")
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (error || !bot) {
        throw new AppError("Bot not found.", 404, "NOT_FOUND");
      }

      return res.status(200).json({ data: bot });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// PATCH /api/bots/:id — Update bot
// =============================================================================
router.patch(
  "/:id",
  verifyJWT,
  requireWorkspace,
  validateParams(UUIDParamSchema),
  validateBody(UpdateBotSchema),
  async (req, res, next) => {
    try {
      const updates = { ...req.body, updated_at: new Date().toISOString() };

      const { data: bot, error } = await supabaseAdmin
        .from("bots")
        .update(updates)
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .select()
        .single();

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          botId: req.params.id,
          error: error.message
        }, "[bots/update] Failed to update bot");
        throw new AppError("Failed to update bot.", 500);
      }

      if (!bot) {
        throw new AppError("Bot not found.", 404, "NOT_FOUND");
      }

      return res.status(200).json({ data: bot });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// DELETE /api/bots/:id — Delete bot
// =============================================================================
router.delete(
  "/:id",
  verifyJWT,
  requireWorkspace,
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      // Verify bot belongs to workspace before deleting
      const { data: bot, error: findError } = await supabaseAdmin
        .from("bots")
        .select("id")
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (findError || !bot) {
        throw new AppError("Bot not found.", 404, "NOT_FOUND");
      }

      const { error } = await supabaseAdmin
        .from("bots")
        .delete()
        .eq("id", req.params.id);

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          botId: req.params.id,
          error: error.message
        }, "[bots/delete] Failed to delete bot");
        throw new AppError("Failed to delete bot.", 500);
      }

      return res.status(200).json({ message: "Bot deleted successfully." });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
