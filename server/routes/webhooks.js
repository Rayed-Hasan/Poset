// =============================================================================
// WhatsApp Webhook Routes
// routes/webhooks.js
//
// Handles incoming WhatsApp messages from Meta Cloud API
// - Webhook verification (GET)
// - Message handling with full AI pipeline (POST)
// =============================================================================

import express, { Router } from "express";
import crypto from "crypto";
import { supabase } from "../supabaseClient.js";
import { AppError } from "../middleware/errorHandler.js";
import { logger, getRequestId } from "../lib/logger.js";

// WhatsApp services
import { routeWebhookToWorkspace, extractWebhookMetadata, findOrCreateConversation } from "../services/whatsapp/router.js";
import { sendWhatsAppMessage, storeOutgoingMessage, isWithin24HourWindow } from "../services/whatsapp/sender.js";
import { isOptOutMessage, handleOptOut, shouldIgnoreConversation } from "../services/whatsapp/optout.js";

// AI Pipeline (reuse from message routes)
import { runAIPipeline } from "./message.js";
import { evaluateAndCollectActions } from "../services/automation/evaluationService.js";
import { actionQueue } from "../workers/queue.js";

const router = Router();

// Env variables should be read dynamically for test compatibility

// =============================================================================
// GET /api/webhooks/whatsapp — Webhook verification
// =============================================================================
// Meta sends a GET request during setup to verify the webhook.
// We respond with a challenge value to prove we own this endpoint.

router.get("/whatsapp", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (mode !== "subscribe" || token !== verifyToken) {
    logger.warn({
      mode,
      token: "REDACTED",
      verifyTokenProvided: !!token
    }, "[webhook/whatsapp] Webhook verification failed: invalid token");
    return res.status(403).json({ error: "Webhook verification failed" });
  }

  logger.info("[webhook/whatsapp] Webhook verified successfully");
  res.status(200).send(challenge);
});

// =============================================================================
// POST /api/webhooks/whatsapp — Handle incoming messages
// =============================================================================
// Every incoming WhatsApp message triggers this endpoint.
// Critical: Must verify the X-Hub-Signature-256 header to ensure it's from Meta.

router.post("/whatsapp", async (req, res, next) => {
  try {
    // 1. Verify webhook signature (security boundary)
    // Note: app.js captures raw body in req.rawBody via verify hook
    verifyWebhookSignature(req);

    // 2. Metadata extraction
    // req.body is already parsed by express.json in app.js
    const metadata = extractWebhookMetadata(req.body);

    // If no message data, it's a status update - just acknowledge
    if (!metadata) {
      return res.status(200).json({ success: true, message: "Status update received" });
    }

    // 3. Route to workspace using phone_number_id
    const context = await routeWebhookToWorkspace(metadata.phoneNumberId);

    // 4. Find or create conversation + lead
    const conversation = await findOrCreateConversation(
      metadata.senderId,
      context.workspace_id,
      context.bot_id
    );

    // 5. Check if lead has opted out
    const isIgnored = await shouldIgnoreConversation(
      conversation.lead_id,
      context.workspace_id
    );

    if (isIgnored) {
      logger.info({
        requestId: req.id,
        leadId: conversation.lead_id,
        workspaceId: context.workspace_id
      }, `[webhook/whatsapp] Ignoring message from opted-out lead`);
      return res.status(200).json({ success: true, message: "Message ignored (opted out)" });
    }

    // 6. Check for opt-out keywords
    if (isOptOutMessage(metadata.messageText)) {
      await handleOptOut(conversation.lead_id, context.workspace_id, conversation.conversation_id);
      // Optionally send a confirmation message, but don't run the AI pipeline
      return res.status(200).json({ success: true, message: "Opt-out processed" });
    }

    // 7. Check 24-hour messaging window
    const within24h = await isWithin24HourWindow(conversation.conversation_id);

    if (!within24h) {
      logger.warn({
        requestId: req.id,
        conversationId: conversation.conversation_id
      }, `[webhook/whatsapp] Message received outside 24h window`);
      // Don't respond; just acknowledge receipt
      return res.status(200).json({ success: true, message: "Outside 24h window" });
    }

    // 8. Get conversation history for context
    const { data: messages = [] } = await supabase
      .from("messages")
      .select("role, content")
      .eq("conversation_id", conversation.conversation_id)
      .order("created_at", { ascending: true })
      .limit(10);

    // 9. Get bot config
    const { data: bot } = await supabase
      .from("bots")
      .select("id, persona_prompt, fallback_message")
      .eq("id", context.bot_id)
      .eq("workspace_id", context.workspace_id)
      .single();

    if (!bot) {
      throw new AppError("Bot not found.", 404, "BOT_NOT_FOUND");
    }

    // 10. Run AI pipeline (same as web widget)
    const aiResult = await runAIPipeline({
      message: metadata.messageText,
      bot,
      workspaceId: context.workspace_id,
      conversationId: conversation.conversation_id,
      conversationHistory: messages,
      channel: "whatsapp",
    });

    // 11. Store the incoming user message
    await supabase.from("messages").insert({
      conversation_id: conversation.conversation_id,
      workspace_id: context.workspace_id,
      role: "user",
      content: metadata.messageText,
      intent: aiResult.intent,
      confidence: aiResult.confidence,
    });

    // 12. Check 24h window one more time before sending (paranoid check)
    const stillWithin24h = await isWithin24HourWindow(conversation.conversation_id);

    if (!stillWithin24h) {
      logger.warn({
        requestId: req.id,
        conversationId: conversation.conversation_id
      }, "[webhook/whatsapp] 24h window expired between pipeline and send");
      return res.status(200).json({ success: true, message: "Window expired" });
    }

    // 13. Send AI response via Meta API
    const sendResult = await sendWhatsAppMessage(
      context.meta_access_token,
      metadata.phoneNumberId,
      metadata.senderId,
      aiResult.reply
    );

    // 14. Store outgoing message
    await storeOutgoingMessage(
      conversation.conversation_id,
      context.workspace_id,
      aiResult.reply,
      sendResult.messageId
    );

    // 15. Update lead if score changed
    if (aiResult.lead_score > 0) {
      await supabase
        .from("leads")
        .update({
          score: aiResult.lead_score,
        })
        .eq("id", conversation.lead_id)
        .eq("workspace_id", context.workspace_id);
    }

    // 16. Trigger handoff alert if score is high
    if (aiResult.handoff) {
      await triggerHandoffAlert(
        context.workspace_id,
        conversation.lead_id,
        conversation.conversation_id,
        aiResult.lead_score
      );
    }

    // 17. Evaluate automation rules and enqueue actions
    const automationContext = {
      lead_score: aiResult.lead_score,
      intent: aiResult.intent,
      message: metadata.messageText,
      sales_stage: aiResult.sales_stage,
      conversation_id: conversation.conversation_id,
      lead_id: conversation.lead_id,
    };

    const triggersToEvaluate = [
      "onLeadScoreIncreased",
      "onSalesStageUpdated",
      "onNewMessage",
    ];

    for (const triggerType of triggersToEvaluate) {
      const matchedActions = await evaluateAndCollectActions({
        workspaceId: context.workspace_id,
        botId: context.bot_id,
        triggerType,
        context: automationContext,
      });

      await Promise.all(
        matchedActions.map((action) =>
          actionQueue.add("run-action", {
            workspaceId: context.workspace_id,
            ruleId: action.ruleId,
            triggerType,
            actionType: action.actionType,
            actionConfig: action.actionConfig,
            context: automationContext,
          })
        )
      );
    }

    // Return success immediately (don't wait for optional background tasks)
    res.status(200).json({ success: true, message_id: sendResult.messageId });
  } catch (err) {
    next(err);
  }
});

// =============================================================================
// Helpers
// =============================================================================

/**
 * verifyWebhookSignature — Verify the webhook came from Meta
 *
 * Meta signs every webhook with X-Hub-Signature-256 header.
 * We verify using the webhook secret to ensure authenticity.
 *
 * @throws {AppError} if signature is invalid
 */
function verifyWebhookSignature(req) {
  const signature = req.headers["x-hub-signature-256"];
  const secret = process.env.WHATSAPP_WEBHOOK_SECRET;

  if (!secret) {
    logger.error("[webhook] WHATSAPP_WEBHOOK_SECRET not configured!");
    throw new AppError(
      "Webhook configuration error.",
      500,
      "WEBHOOK_CONFIG_ERROR"
    );
  }

  if (!signature) {
    throw new AppError(
      "Missing webhook signature header.",
      401,
      "MISSING_SIGNATURE"
    );
  }

  // Use captured rawBody
  const bodyString = req.rawBody ? req.rawBody.toString() : JSON.stringify(req.body);

  // Recreate the signature
  const expectedSignature = `sha256=${crypto
    .createHmac("sha256", secret)
    .update(bodyString)
    .digest("hex")}`;

  // Constant-time comparison to prevent timing attacks
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
    logger.warn({
      requestId: req.id,
      signatureReceived: signature.substring(0, 15) + "..."
    }, "[webhook] Invalid webhook signature received");
    throw new AppError("Invalid webhook signature.", 401, "INVALID_SIGNATURE");
  }
}

/**
 * triggerHandoffAlert — Notify humans when lead is sales-ready
 *
 * @private
 * In future: send Slack/email notification, create task in workflow engine
 */
async function triggerHandoffAlert(workspaceId, leadId, conversationId, score) {
  try {
    logger.info({
      workspaceId,
      leadId,
      conversationId,
      score
    }, `[handoff] High-value lead ready for handoff`);
    // TODO: Implement notification service
  } catch (err) {
    logger.error({
      workspaceId,
      error: err.message
    }, "[handoff] Error triggering alert");
  }
}

export default router;
