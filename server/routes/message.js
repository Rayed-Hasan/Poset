// =============================================================================
// Message Routes — Full RAG + Sales Agent Pipeline
// routes/message.js
// =============================================================================

import { Router } from "express";
import { supabase } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace, verifyBotApiKey } from "../middleware/auth.js";
import { checkConversationLimit } from "../middleware/usageGuard.js";
import { normalizePlan } from "../middleware/planGuard.js";
import { validateBody } from "../middleware/validate.js";
import { DashboardMessageSchema, WidgetMessageSchema } from "../schemas/index.js";
import { messageLimiter } from "../middleware/rateLimit.js";
import { AppError } from "../middleware/errorHandler.js";
import { logger } from "../lib/logger.js";
import { PLAN_LIMITS } from "./billing.js";
import { containsPromptInjection, sanitizePlainText } from "../lib/sanitizer.js";

// AI Services
import { ragQuery } from "../services/ai/rag.js";
import { classifyIntent } from "../services/ai/intent.js";
import { routeStrategy } from "../services/ai/strategy.js";
import { calculateScore, shouldHandoff, detectContactInfo } from "../services/ai/scoring.js";
import { getGuardrails } from "../services/ai/guardrails.js";
import { getOrGenerateSummary } from "../services/ai/conversationSummary.js";
import { resolveModel } from "../services/ai/openrouter.js";

// Automation
import { dispatchTriggers } from "../services/automation/triggerService.js";
import { sendHandoffAlert } from "../services/automation/notificationService.js";

const router = Router();

function sanitizeConversationHistory(history = []) {
  if (!Array.isArray(history)) {
    return [];
  }

  return history
    .map((entry) => ({
      role: entry?.role,
      content: sanitizePlainText(entry?.content, { maxLength: 5000 }),
    }))
    .filter((entry) => entry.content.length > 0);
}

function getSafeInboundMessage(message) {
  const safeMessage = sanitizePlainText(message, { maxLength: 2000 });
  if (!safeMessage) {
    throw new AppError("Message cannot be empty after sanitization.", 400, "INVALID_MESSAGE_CONTENT");
  }

  if (containsPromptInjection(safeMessage)) {
    throw new AppError(
      "Message contains suspicious prompt-injection patterns.",
      400,
      "PROMPT_INJECTION_BLOCKED"
    );
  }

  return safeMessage;
}

// =============================================================================
// POST /api/message — Protected dashboard chat (full pipeline)
// =============================================================================
router.post(
  "/",
  verifyJWT,
  requireWorkspace,
  checkConversationLimit,
  messageLimiter,
  validateBody(DashboardMessageSchema),
  async (req, res, next) => {
    try {
      const { message, bot_id, conversation_id, conversation_history } = req.body;
      const safeMessage = getSafeInboundMessage(message);
      const safeConversationHistory = sanitizeConversationHistory(conversation_history);

      // Verify bot belongs to this workspace
      const { data: bot, error: botError } = await supabase
        .from("bots")
        .select("id, persona_prompt, fallback_message")
        .eq("id", bot_id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (botError || !bot) {
        throw new AppError("Bot not found in this workspace.", 404, "BOT_NOT_FOUND");
      }

      // Run the full AI pipeline
      const result = await runAIPipeline({
        message: safeMessage,
        bot,
        workspaceId: req.workspaceId,
        conversationId: conversation_id,
        conversationHistory: safeConversationHistory,
        channel: "web_widget",
      });

      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/message/widget — Public widget chat (full pipeline, bot api_key auth)
// =============================================================================
router.post(
  "/widget",
  verifyBotApiKey,
  checkConversationLimit,
  messageLimiter,
  validateBody(WidgetMessageSchema),
  async (req, res, next) => {
    try {
      const { message, visitor_id, conversation_history } = req.body;
      const safeMessage = getSafeInboundMessage(message);
      const safeConversationHistory = sanitizeConversationHistory(conversation_history);

      const result = await runAIPipeline({
        message: safeMessage,
        bot: req.bot,
        workspaceId: req.workspaceId,
        visitorId: visitor_id,
        conversationHistory: safeConversationHistory,
        channel: "web_widget",
      });

      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// Core AI Pipeline — used by both dashboard and widget routes
// =============================================================================

/**
 * Runs the full AI pipeline:
 * 1. Classify intent
 * 2. Route sales strategy
 * 3. RAG query (embed → pgvector → LLM with context + strategy)
 * 4. Score lead
 * 5. Store messages
 * 6. Check handoff
 * 7. Dispatch automation triggers
 *
 * @returns {{reply, intent, confidence, salesStage, leadScore, handoff}}
 */
async function runAIPipeline(params) {
  const {
    message,
    bot,
    workspaceId,
    workspacePlan,
    conversationId,
    conversationHistory = [],
    skipMessageStorage = false, // Webhooks handle their own storage
  } = params;

  // 1. Classify intent (runs in parallel with step 2 prep)
  const intentResult = await classifyIntent(message, {
    workspaceId,
    conversationId,
  });

  // 2. Get or determine sales stage + previous state for trigger comparison
  let currentStage = "awareness";
  let previousScore = 0;
  let conversation = null;

  if (conversationId) {
    const { data } = await supabase
      .from("conversations")
      .select("id, sales_stage, lead_id")
      .eq("id", conversationId)
      .eq("workspace_id", workspaceId)
      .single();

    if (data) {
      conversation = data;
      currentStage = data.sales_stage || "awareness";

      // Get previous lead score for trigger comparison
      if (data.lead_id) {
        const { data: lead } = await supabase
          .from("leads")
          .select("score")
          .eq("id", data.lead_id)
          .eq("workspace_id", workspaceId)
          .single();

        if (lead) {
          previousScore = lead.score || 0;
        }
      }
    }
  }

  // 3. Route strategy based on intent + stage
  const { newStage, strategyPrompt } = routeStrategy(intentResult.intent, currentStage);

  // 3b. Fetch guardrails and conversation summary in parallel
  const [guardrails, conversationSummary] = await Promise.all([
    getGuardrails(bot.id),
    conversationId ? getOrGenerateSummary(conversationId, conversationHistory) : Promise.resolve(""),
  ]);

  // 3c. Resolve model based on workspace plan
  const normalizedPlanForModel = await resolveWorkspacePlan(workspaceId, workspacePlan);
  const model = resolveModel(normalizedPlanForModel);

  // 4. RAG query with strategy, guardrails, summary, and model injection
  const { reply, context, confidenceTier, topSimilarity } = await ragQuery({
    message,
    botId: bot.id,
    workspaceId,
    conversationId,
    personaPrompt: bot.persona_prompt,
    fallbackMessage: bot.fallback_message,
    conversationHistory: conversationHistory.slice(-5), // Last 5 messages only (summary covers the rest)
    strategyPrompt,
    workspaceGuardrails: guardrails,
    conversationSummary,
    model,
  });

  // 5. Detect contact info in user message
  const contactInfo = detectContactInfo(message);

  const normalizedPlan = await resolveWorkspacePlan(workspaceId, workspacePlan);
  const planLimits = PLAN_LIMITS[normalizedPlan] ?? PLAN_LIMITS.starter;
  const leadScoringEnabled = Boolean(planLimits.lead_scoring);

  // 6. Calculate lead score
  const scoreResult = leadScoringEnabled
    ? calculateScore({
        currentScore: previousScore,
        intent: intentResult.intent,
        signals: intentResult.signals,
        messageCount: conversationHistory.length + 1,
        hasName: contactInfo.hasName,
        hasEmail: contactInfo.hasEmail,
        hasPhone: contactInfo.hasPhone,
      })
    : { score: 0 };

  // 7. Check if handoff should be triggered
  const handoff = leadScoringEnabled && shouldHandoff(scoreResult.score);

  // 8. Update conversation sales stage (if conversation exists)
  if (conversationId && newStage !== currentStage) {
    await supabase
      .from("conversations")
      .update({
        sales_stage: newStage,
        last_message_at: new Date().toISOString(),
      })
      .eq("id", conversationId)
      .eq("workspace_id", workspaceId);
  }

  if (leadScoringEnabled && conversation?.lead_id && scoreResult.score > previousScore) {
    const { error: leadUpdateError } = await supabase
      .from("leads")
      .update({
        score: scoreResult.score,
        updated_at: new Date().toISOString(),
      })
      .eq("id", conversation.lead_id)
      .eq("workspace_id", workspaceId);

    if (leadUpdateError) {
      logger.warn(
        {
          workspaceId,
          leadId: conversation.lead_id,
          error: leadUpdateError.message,
        },
        "[message] Failed to persist lead score"
      );
    }
  }

  // 9. Store messages (user message + AI reply) with confidence tier logging
  // NOTE: Webhook flows set skipMessageStorage=true and store messages
  // themselves with channel-specific metadata (Meta message IDs, etc.)
  if (conversationId && !skipMessageStorage) {
    await supabase.from("messages").insert([
      {
        conversation_id: conversationId,
        workspace_id: workspaceId,
        role: "user",
        content: message,
        intent: intentResult.intent,
        confidence: intentResult.confidence,
      },
      {
        conversation_id: conversationId,
        workspace_id: workspaceId,
        role: "assistant",
        content: reply,
        confidence_tier: confidenceTier,
        top_similarity: topSimilarity,
      },
    ]);
  }

  // 10. Dispatch automation triggers (fire-and-forget, don't block response)
  dispatchTriggers({
    workspaceId,
    botId: bot.id,
    aiResult: {
      lead_score: scoreResult.score,
      intent: intentResult.intent,
      confidence: intentResult.confidence,
      sales_stage: newStage,
      handoff,
    },
    conversationId,
    leadId: conversation?.lead_id,
    message,
    previousScore,
    previousStage: currentStage,
  }).catch((err) => {
    logger.error({ error: err.message, workspaceId }, "[message] Automation trigger dispatch failed");
  });

  // 11. Send handoff alert if threshold crossed
  if (handoff) {
    sendHandoffAlert(workspaceId, {
      leadId: conversation?.lead_id,
      conversationId,
      score: scoreResult.score,
      name: contactInfo.hasName ? message : undefined,
      email: contactInfo.email,
      phone: contactInfo.phone,
      intent: intentResult.intent,
    }).catch((err) => {
      logger.error({ error: err.message, workspaceId }, "[message] Handoff alert failed");
    });
  }

  return {
    reply,
    intent: intentResult.intent,
    confidence: intentResult.confidence,
    signals: intentResult.signals,
    sales_stage: newStage,
    lead_score: scoreResult.score,
    handoff,
    context_chunks_used: context.length,
    confidenceTier,
    topSimilarity,
  };
}

async function resolveWorkspacePlan(workspaceId, preloadedPlan) {
  if (preloadedPlan) {
    return normalizePlan(preloadedPlan);
  }

  const { data: workspace, error } = await supabase
    .from("workspaces")
    .select("plan")
    .eq("id", workspaceId)
    .single();

  if (error || !workspace) {
    logger.warn(
      { workspaceId, error: error?.message },
      "[message] Falling back to starter plan for capability resolution"
    );
    return "starter";
  }

  return normalizePlan(workspace.plan);
}

export { runAIPipeline };
export default router;
