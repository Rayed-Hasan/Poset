// =============================================================================
// Public Web Widget Routes (CORS Open)
// routes/widget.js
// =============================================================================

import { Router } from "express";
import cors from "cors";
import { supabaseAdmin } from "../supabaseClient.js";
import { verifyBotApiKey, verifyJWT, requireWorkspace, requireRole } from "../middleware/auth.js";
import { checkConversationLimit } from "../middleware/usageGuard.js";
import { messageLimiter } from "../middleware/rateLimit.js";
import { WidgetMessageSchema } from "../schemas/index.js";
import { validateBody } from "../middleware/validate.js";
import { AppError } from "../middleware/errorHandler.js";
import { logger, getRequestId } from "../lib/logger.js";
import { runAIPipeline } from "./message.js"; // Reuse core AI pipeline
import { PLAN_LIMITS } from "./billing.js";
import { normalizePlan } from "../middleware/planGuard.js";
import { isIP } from "node:net";
import { z } from "zod";

const router = Router();

const VerifyInstallationSchema = z.object({
  url: z.string().url().max(2048),
  bot_key: z.string().min(8).max(128).optional(),
});

function isPrivateOrLocalHost(hostname) {
  const normalized = hostname.toLowerCase();

  if (
    normalized === "localhost"
    || normalized === "127.0.0.1"
    || normalized === "0.0.0.0"
    || normalized === "::1"
    || normalized.endsWith(".local")
  ) {
    return true;
  }

  const ipVersion = isIP(normalized);

  if (ipVersion === 4) {
    const [a, b] = normalized.split(".").map((part) => Number(part));

    if (
      a === 10
      || a === 127
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168)
      || (a === 169 && b === 254)
    ) {
      return true;
    }
  }

  if (ipVersion === 6) {
    if (normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe80")) {
      return true;
    }
  }

  return false;
}

async function requireApiAccess(req, _res, next) {
  try {
    if (!req.workspaceId) {
      return next(new AppError("Workspace context missing for API access check.", 500));
    }

    const { data: workspace, error } = await supabaseAdmin
      .from("workspaces")
      .select("plan")
      .eq("id", req.workspaceId)
      .single();

    if (error || !workspace) {
      return next(new AppError("Failed to verify workspace plan.", 500));
    }

    const plan = normalizePlan(workspace.plan);
    const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.starter;

    if (!limits.api_access) {
      return next(
        new AppError(
          "Developer API access is available on the Scale plan.",
          403,
          "PLAN_UPGRADE_REQUIRED"
        )
      );
    }

    req.workspacePlan = plan;
    return next();
  } catch (err) {
    logger.error({ reqId: getRequestId(req), error: err.message }, "[widget/api-access] Failed to verify plan");
    return next(new AppError("Failed to verify workspace plan.", 500));
  }
}

// Apply open CORS strictly to the widget routes
router.use(cors({ origin: "*" }));

// =============================================================================
// POST /api/widget/verify-installation — Verify customer-domain script install
// =============================================================================
router.post(
  "/verify-installation",
  verifyJWT,
  requireWorkspace,
  requireRole("admin", "member"),
  validateBody(VerifyInstallationSchema),
  async (req, res, next) => {
    try {
      const { url, bot_key } = req.body;
      const targetUrl = new URL(url);

      if (!["http:", "https:"].includes(targetUrl.protocol)) {
        throw new AppError("Only http/https URLs are supported.", 400, "INVALID_URL_PROTOCOL");
      }

      if (isPrivateOrLocalHost(targetUrl.hostname)) {
        throw new AppError("Cannot verify private or local addresses.", 400, "INVALID_TARGET_HOST");
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);

      let response;
      try {
        response = await fetch(targetUrl.toString(), {
          method: "GET",
          redirect: "follow",
          signal: controller.signal,
          headers: {
            "User-Agent": "VeloraWidgetVerifier/1.0 (+https://velora.ai)",
            Accept: "text/html,application/xhtml+xml",
          },
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        throw new AppError(
          `Target URL returned ${response.status}.`,
          400,
          "TARGET_UNREACHABLE"
        );
      }

      const html = (await response.text()).slice(0, 400_000);

      const hasModernWidgetScript = /widget\/velora-widget\.min\.js/i.test(html);
      const hasLegacyWidgetScript = /\/widget\.js/i.test(html);
      const hasAnyWidgetScript = hasModernWidgetScript || hasLegacyWidgetScript;

      const hasDataBotKey = /data-bot-key\s*=\s*["'][^"']+["']/i.test(html);
      const hasExactBotKey = bot_key
        ? html.includes(`data-bot-key="${bot_key}"`) || html.includes(`data-bot-key='${bot_key}'`)
        : null;

      const installed = Boolean(
        hasAnyWidgetScript && (hasExactBotKey === null ? hasDataBotKey : hasExactBotKey)
      );

      return res.status(200).json({
        installed,
        checks: {
          has_widget_script: hasAnyWidgetScript,
          has_modern_script: hasModernWidgetScript,
          has_legacy_script: hasLegacyWidgetScript,
          has_data_bot_key: hasDataBotKey,
          has_exact_bot_key: hasExactBotKey,
        },
        inspected_url: response.url,
        message: installed
          ? "Widget installation detected on target page."
          : "Widget script was not detected with the expected bot key.",
      });
    } catch (err) {
      if (err.name === "AbortError") {
        return next(new AppError("Verification timed out while fetching target URL.", 408, "VERIFY_TIMEOUT"));
      }

      next(err);
    }
  }
);

// =============================================================================
// GET /api/widget/config — Fetch Bot Details for UI
// =============================================================================
router.get("/config", async (req, res, next) => {
  try {
    const { bot_id } = req.query;
    if (!bot_id) throw new AppError("bot_id is required", 400);

    const { data: bot, error } = await supabaseAdmin
      .from("bots")
      .select("name, trigger_greeting, id")
      .eq("id", bot_id)
      .single();

    if (error || !bot) {
      throw new AppError("Bot not found", 404);
    }

    return res.status(200).json({
      data: {
        id: bot.id,
        name: bot.name,
        greeting: bot.trigger_greeting || "Hi! How can I help you today?",
      },
    });
  } catch (err) {
    next(err);
  }
});

// =============================================================================
// POST /api/widget/chat - Public bot-key based widget chat
// =============================================================================
router.post(
  "/chat",
  verifyBotApiKey,
  checkConversationLimit,
  messageLimiter,
  validateBody(WidgetMessageSchema),
  async (req, res, next) => {
    try {
      const { message, visitor_id, conversation_history } = req.body;

      const result = await runAIPipeline({
        message,
        bot: req.bot,
        workspaceId: req.workspaceId,
        visitorId: visitor_id,
        conversationHistory: conversation_history,
        channel: "web_widget",
      });

      return res.status(200).json({
        success: true,
        data: {
          reply: result.reply,
          intent: result.intent,
          confidence: result.confidence,
          sales_stage: result.sales_stage,
          lead_score: result.lead_score,
          handoff: result.handoff,
        },
      });
    } catch (err) {
      if (err instanceof AppError) return next(err);
      logger.error({ reqId: getRequestId(req), error: err.message }, "Widget Chat Error");
      next(new AppError("Failed to process widget chat.", 500));
    }
  }
);

// =============================================================================
// POST /api/widget/message — Send message from external widget
// =============================================================================
router.post(
  "/message",
  verifyBotApiKey,
  requireApiAccess,
  checkConversationLimit,
  messageLimiter,
  validateBody(WidgetMessageSchema),
  async (req, res, next) => {
    try {
      const { visitor_id, message, conversation_id } = req.body;
      const bot = req.bot;
      const workspaceId = req.workspaceId;
      let activeConversationId = conversation_id;

      // 2. Fetch or Create Conversation
      if (activeConversationId) {
        // Verify conversation belongs to bot and is active
        const { data: convo } = await supabaseAdmin
          .from("conversations")
          .select("id, status, visitor_id")
          .eq("id", activeConversationId)
          .eq("bot_id", bot.id)
          .single();

        if (!convo) {
          activeConversationId = null; // Stale or invalid ID, fall through to create new
        } else if (convo.status !== "active") {
          // If handed_off, we still save the message but don't run AI
          activeConversationId = convo.id;
        }
      }

      if (!activeConversationId) {
        const { data: newConvo, error: insertError } = await supabaseAdmin
          .from("conversations")
          .insert({
            workspace_id: workspaceId,
            bot_id: bot.id,
            channel: "web_widget",
            status: "active",
            visitor_id: visitor_id, // Unauthenticated tracking ID
            sales_stage: "awareness",
          })
          .select()
          .single();

        if (insertError) throw new AppError("Failed to initialize conversation", 500);
        activeConversationId = newConvo.id;
      }

      // Check status again if we found an existing one
      const { data: currentConvo } = await supabaseAdmin
        .from("conversations")
        .select("status")
        .eq("id", activeConversationId)
        .single();
        
      const isHandedOff = currentConvo?.status === "handed_off";

      // 3. Save User Message
      await supabaseAdmin.from("messages").insert({
        workspace_id: workspaceId,
        conversation_id: activeConversationId,
        role: "user",
        content: message,
      });

      // 4. Handle Routing
      let aiResult;
      
      if (isHandedOff) {
        // Human takeover active — do not run AI pipeline.
        return res.status(200).json({
          data: {
            conversation_id: activeConversationId,
            reply: "Your message has been sent to our team.",
            status: "handed_off",
          },
        });
      } else {
         // Run Full Pipeline
         // Fetch recent context (last 6 messages)
         const { data: history } = await supabaseAdmin
           .from("messages")
           .select("role, content")
           .eq("conversation_id", activeConversationId)
           .order("created_at", { ascending: false })
           .limit(6);
           
         const conversationHistory = (history || []).reverse();

         aiResult = await runAIPipeline({
            message,
            bot,
            workspaceId,
            conversationId: activeConversationId,
            visitorId: visitor_id,
            conversationHistory,
          channel: "web_widget",
          skipMessageStorage: true,
         });
         
         // 5. Save AI Reply
         await supabaseAdmin.from("messages").insert({
            workspace_id: workspaceId,
            conversation_id: activeConversationId,
            role: "assistant",
            content: aiResult.reply,
            intent: aiResult.intent,
            confidence: aiResult.confidence,
          confidence_tier: aiResult.confidenceTier,
          top_similarity: aiResult.topSimilarity,
         });

         // Update Conversation Last Message Time
         await supabaseAdmin
           .from("conversations")
           .update({ last_message_at: new Date().toISOString() })
           .eq("id", activeConversationId);
      }

      return res.status(200).json({
        data: {
          conversation_id: activeConversationId,
          reply: aiResult.reply,
          status: aiResult.handoff ? "handed_off" : "active",
        },
      });
    } catch (err) {
      if (err instanceof AppError) next(err);
      else {
        logger.error({ reqId: getRequestId(req), error: err.message }, "Widget Message Error");
        next(new AppError("Failed to process message.", 500));
      }
    }
  }
);

export default router;
