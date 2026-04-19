// =============================================================================
// Bot Routes
// =============================================================================

import { Router } from "express";
import crypto from "crypto";
import { supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace, requireRole } from "../middleware/auth.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import {
  CreateBotSchema,
  UpdateBotSchema,
  UUIDParamSchema,
} from "../schemas/index.js";
import { AppError } from "../middleware/errorHandler.js";
import { logger, getRequestId } from "../lib/logger.js";
import { PLAN_LIMITS } from "./billing.js";
import { normalizePlan } from "../middleware/planGuard.js";
import { containsPromptInjection, sanitizePersonaPrompt, sanitizePlainText } from "../lib/sanitizer.js";
import { logAuditEvent } from "../services/automation/auditService.js";

const router = Router();

// [Bots Route Logger is handled by global requestLogger middleware]

const WHITE_LABEL_WIDGET_KEYS = new Set([
  "whitelabel",
  "hidebranding",
  "hidepoweredby",
  "removepoweredby",
  "removevelorabranding",
  "brandname",
  "brandlogo",
  "brandlogourl",
  "customdomain",
]);

function normalizeWidgetConfigKey(key) {
  return String(key || "")
    .replace(/[^a-zA-Z]/g, "")
    .toLowerCase();
}

function containsWhiteLabelSettings(widgetConfig) {
  if (!widgetConfig || typeof widgetConfig !== "object" || Array.isArray(widgetConfig)) {
    return false;
  }

  const stack = [widgetConfig];

  while (stack.length > 0) {
    const current = stack.pop();

    for (const [key, value] of Object.entries(current)) {
      const normalizedKey = normalizeWidgetConfigKey(key);

      if (
        WHITE_LABEL_WIDGET_KEYS.has(normalizedKey) &&
        value !== undefined &&
        value !== null &&
        value !== false &&
        value !== ""
      ) {
        return true;
      }

      if (value && typeof value === "object" && !Array.isArray(value)) {
        stack.push(value);
      }
    }
  }

  return false;
}

function ensureWhiteLabelAllowed(plan, widgetConfig) {
  if (!containsWhiteLabelSettings(widgetConfig)) {
    return;
  }

  const normalizedPlan = normalizePlan(plan);
  const limits = PLAN_LIMITS[normalizedPlan] ?? PLAN_LIMITS.starter;

  if (!limits.white_label) {
    throw new AppError(
      "White-label widget settings are available on the Scale plan.",
      403,
      "PLAN_UPGRADE_REQUIRED"
    );
  }
}

function ensureSafePersonaPrompt(personaPrompt) {
  const sanitizedPersona = sanitizePersonaPrompt(personaPrompt);
  if (!sanitizedPersona) {
    throw new AppError("Persona prompt cannot be empty after sanitization.", 400, "INVALID_PERSONA_PROMPT");
  }

  if (containsPromptInjection(sanitizedPersona)) {
    throw new AppError(
      "Persona prompt contains disallowed prompt-injection patterns.",
      400,
      "PROMPT_INJECTION_BLOCKED"
    );
  }

  return sanitizedPersona;
}

function hashApiKeyForAudit(apiKey) {
  return crypto.createHash("sha256").update(String(apiKey ?? "")).digest("hex");
}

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

      const normalizedPlan = normalizePlan(workspace.plan);
      const planLimits = PLAN_LIMITS[normalizedPlan] ?? PLAN_LIMITS.starter;
      const rawBotLimit = planLimits.bots;
      const botLimit = rawBotLimit == null ? Infinity : rawBotLimit;

      if (Number.isFinite(botLimit) && (count ?? 0) >= botLimit) {
        throw new AppError(
          `Your ${normalizedPlan} plan allows a maximum of ${botLimit} bot(s). Please upgrade.`,
          403,
          "PLAN_LIMIT_REACHED"
        );
      }

      const { name, persona_prompt, fallback_message, widget_config } = req.body;
      ensureWhiteLabelAllowed(normalizedPlan, widget_config);

      const safeName = sanitizePlainText(name, { maxLength: 255 });
      const safePersonaPrompt = ensureSafePersonaPrompt(persona_prompt);
      const safeFallbackMessage = fallback_message
        ? sanitizePlainText(fallback_message, { maxLength: 1000 })
        : null;

      if (!safeName) {
        throw new AppError("Bot name cannot be empty after sanitization.", 400, "INVALID_BOT_NAME");
      }

      const { data: bot, error: insertError } = await supabaseAdmin
        .from("bots")
        .insert({
          workspace_id: req.workspaceId,
          name: safeName,
          persona_prompt: safePersonaPrompt,
          fallback_message: safeFallbackMessage,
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
      if (req.body.widget_config !== undefined) {
        const { data: workspace, error: workspaceError } = await supabaseAdmin
          .from("workspaces")
          .select("plan")
          .eq("id", req.workspaceId)
          .single();

        if (workspaceError || !workspace) {
          throw new AppError("Workspace not found.", 404, "WORKSPACE_NOT_FOUND");
        }

        ensureWhiteLabelAllowed(workspace.plan, req.body.widget_config);
      }

      const updates = { ...req.body, updated_at: new Date().toISOString() };

      if (typeof updates.name === "string") {
        updates.name = sanitizePlainText(updates.name, { maxLength: 255 });
        if (!updates.name) {
          throw new AppError("Bot name cannot be empty after sanitization.", 400, "INVALID_BOT_NAME");
        }
      }

      if (typeof updates.persona_prompt === "string") {
        updates.persona_prompt = ensureSafePersonaPrompt(updates.persona_prompt);
      }

      if (typeof updates.fallback_message === "string") {
        updates.fallback_message = sanitizePlainText(updates.fallback_message, { maxLength: 1000 });
      }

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

// =============================================================================
// POST /api/bots/:id/rotate-keys — Rotate bot API key (admin-only)
// =============================================================================
router.post(
  "/:id/rotate-keys",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      const { data: existingBot, error: fetchError } = await supabaseAdmin
        .from("bots")
        .select("id, api_key")
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (fetchError || !existingBot) {
        throw new AppError("Bot not found.", 404, "NOT_FOUND");
      }

      const newApiKey = crypto.randomBytes(32).toString("hex");

      const { data: updatedBot, error: updateError } = await supabaseAdmin
        .from("bots")
        .update({
          api_key: newApiKey,
          updated_at: new Date().toISOString(),
        })
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .select("id, api_key")
        .single();

      if (updateError || !updatedBot) {
        throw new AppError("Failed to rotate API key.", 500, "API_KEY_ROTATION_FAILED");
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "bot.api_key_rotated",
        resourceType: "bot",
        resourceId: req.params.id,
        metadata: {
          old_key_hash: hashApiKeyForAudit(existingBot.api_key),
          new_key_hash: hashApiKeyForAudit(newApiKey),
        },
        ipAddress: req.ip,
      });

      return res.status(200).json({
        message: "API key rotated successfully.",
        new_api_key: newApiKey,
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/bots/:id/invalidate-cache — Clear guardrail cache
// =============================================================================
router.post(
  "/:id/invalidate-cache",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const { invalidateGuardrailCache } = await import("../services/ai/guardrails.js");
      invalidateGuardrailCache(req.params.id);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
