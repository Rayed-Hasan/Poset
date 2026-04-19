// =============================================================================
// WhatsApp Webhook Routes
// routes/webhooks.js
//
// Handles incoming WhatsApp messages from Meta Cloud API
// - Webhook verification (GET)
// - Message handling with full AI pipeline (POST)
// =============================================================================

import { Router } from "express";
import crypto from "crypto";
import { supabase } from "../supabaseClient.js";
import { AppError } from "../middleware/errorHandler.js";
import { checkConversationLimit } from "../middleware/usageGuard.js";
import { webhookLimiter } from "../middleware/rateLimit.js";
import { logger } from "../lib/logger.js";
import { buildWebhookDedupKey, isDuplicateWebhook } from "../lib/webhookDedup.js";
import { containsPromptInjection, sanitizePlainText } from "../lib/sanitizer.js";

// WhatsApp services
import { routeWebhookToWorkspace, extractWebhookMetadata, findOrCreateConversation } from "../services/whatsapp/router.js";
import { sendWhatsAppMessage, storeOutgoingMessage, isWithin24HourWindow } from "../services/whatsapp/sender.js";
import { isOptOutMessage, handleOptOut, shouldIgnoreConversation } from "../services/whatsapp/optout.js";
import {
  routeInstagramWebhookToWorkspace,
  extractInstagramWebhookMetadata,
  findOrCreateInstagramConversation,
} from "../services/instagram/router.js";
import {
  sendInstagramMessage,
  storeOutgoingInstagramMessage,
} from "../services/instagram/sender.js";

// AI Pipeline (reuse from message routes)
import { runAIPipeline } from "./message.js";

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
// GET /api/webhooks/instagram — Webhook verification
// =============================================================================

router.get("/instagram", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  const verifyToken =
    process.env.INSTAGRAM_VERIFY_TOKEN ||
    process.env.WHATSAPP_VERIFY_TOKEN ||
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (mode !== "subscribe" || token !== verifyToken) {
    logger.warn(
      {
        mode,
        token: "REDACTED",
        verifyTokenProvided: !!token,
      },
      "[webhook/instagram] Webhook verification failed: invalid token"
    );

    return res.status(403).json({ error: "Webhook verification failed" });
  }

  logger.info("[webhook/instagram] Webhook verified successfully");
  res.status(200).send(challenge);
});

// =============================================================================
// POST /api/webhooks/whatsapp — Handle incoming messages
// =============================================================================
// Every incoming WhatsApp message triggers this endpoint.
// Critical: Must verify the X-Hub-Signature-256 header to ensure it's from Meta.

router.post("/whatsapp", webhookLimiter, async (req, res, next) => {
  try {
    // 1. Verify webhook signature (security boundary)
    // Note: app.js captures raw body in req.rawBody via verify hook
    verifyWebhookSignature(
      req,
      process.env.WHATSAPP_WEBHOOK_SECRET,
      "webhook/whatsapp"
    );

    // 2. Metadata extraction
    // req.body is already parsed by express.json in app.js
    const metadata = extractWebhookMetadata(req.body);

    // If no message data, it's a status update - just acknowledge
    if (!metadata) {
      return res.status(200).json({ success: true, message: "Status update received" });
    }

    const safeMessageText = sanitizePlainText(metadata.messageText, { maxLength: 2000 });
    if (!safeMessageText) {
      return res.status(200).json({ success: true, message: "Message ignored after sanitization" });
    }

    const dedupKey = buildWebhookDedupKey({
      provider: "whatsapp",
      accountId: metadata.phoneNumberId,
      messageId: metadata.messageId,
      senderId: metadata.senderId,
      timestamp: metadata.timestamp,
      payload: req.body,
    });

    if (isDuplicateWebhook(dedupKey)) {
      logger.info({ requestId: req.id, dedupKey }, "[webhook/whatsapp] Duplicate webhook ignored");
      return res.status(200).json({ success: true, message: "Duplicate webhook ignored" });
    }

    // 3. Route to workspace using phone_number_id
    const context = await routeWebhookToWorkspace(metadata.phoneNumberId);

    // 3b. Enforce workspace usage limits before AI processing
    req.workspaceId = context.workspace_id;
    await new Promise((resolve, reject) => {
      checkConversationLimit(req, res, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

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
    if (isOptOutMessage(safeMessageText)) {
      await handleOptOut(conversation.lead_id, context.workspace_id, conversation.conversation_id);
      // Optionally send a confirmation message, but don't run the AI pipeline
      return res.status(200).json({ success: true, message: "Opt-out processed" });
    }

    if (containsPromptInjection(safeMessageText)) {
      logger.warn(
        {
          requestId: req.id,
          workspaceId: context.workspace_id,
          conversationId: conversation.conversation_id,
        },
        "[webhook/whatsapp] Prompt injection pattern blocked"
      );
      return res.status(200).json({ success: true, message: "Message blocked by security policy" });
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
    const { data: rawMessages = [] } = await supabase
      .from("messages")
      .select("role, content")
      .eq("conversation_id", conversation.conversation_id)
      .order("created_at", { ascending: false })
      .limit(20);

    const messages = [...rawMessages].reverse();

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

    // 9b. Get previous lead score + stage for smart trigger filtering
    // 10. Run AI pipeline (same as web widget)
    const aiResult = await runAIPipeline({
      message: safeMessageText,
      bot,
      workspaceId: context.workspace_id,
      conversationId: conversation.conversation_id,
      conversationHistory: messages,
      channel: "whatsapp",
      skipMessageStorage: true, // Webhook handles its own storage below
    });

    // 11. Store the incoming user message
    await supabase.from("messages").insert({
      conversation_id: conversation.conversation_id,
      workspace_id: context.workspace_id,
      role: "user",
      content: safeMessageText,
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

    // 14. Store outgoing message (with AI confidence metadata)
    await storeOutgoingMessage(
      conversation.conversation_id,
      context.workspace_id,
      aiResult.reply,
      sendResult.messageId,
      { confidenceTier: aiResult.confidenceTier, topSimilarity: aiResult.topSimilarity }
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

    // Return success immediately (don't wait for optional background tasks)
    res.status(200).json({ success: true, message_id: sendResult.messageId });
  } catch (err) {
    next(err);
  }
});

// =============================================================================
// POST /api/webhooks/instagram — Handle incoming Instagram messages
// =============================================================================

router.post("/instagram", webhookLimiter, async (req, res, next) => {
  try {
    // 1. Verify webhook signature
    verifyWebhookSignature(
      req,
      process.env.INSTAGRAM_WEBHOOK_SECRET || process.env.WHATSAPP_WEBHOOK_SECRET,
      "webhook/instagram"
    );

    // 2. Metadata extraction
    const metadata = extractInstagramWebhookMetadata(req.body);

    if (!metadata) {
      return res.status(200).json({ success: true, message: "Event received" });
    }

    const safeMessageText = sanitizePlainText(metadata.messageText, { maxLength: 2000 });
    if (!safeMessageText) {
      return res.status(200).json({ success: true, message: "Message ignored after sanitization" });
    }

    const dedupKey = buildWebhookDedupKey({
      provider: "instagram",
      accountId: metadata.instagramBusinessAccountId,
      messageId: metadata.messageId,
      senderId: metadata.senderId,
      timestamp: metadata.timestamp,
      payload: req.body,
    });

    if (isDuplicateWebhook(dedupKey)) {
      logger.info({ requestId: req.id, dedupKey }, "[webhook/instagram] Duplicate webhook ignored");
      return res.status(200).json({ success: true, message: "Duplicate webhook ignored" });
    }

    // 3. Route to workspace by instagram account id
    const context = await routeInstagramWebhookToWorkspace(
      metadata.instagramBusinessAccountId
    );

    // 3b. Enforce workspace usage limits before AI processing
    req.workspaceId = context.workspace_id;
    await new Promise((resolve, reject) => {
      checkConversationLimit(req, res, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    // 4. Find or create conversation + lead
    const conversation = await findOrCreateInstagramConversation(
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
      logger.info(
        {
          requestId: req.id,
          leadId: conversation.lead_id,
          workspaceId: context.workspace_id,
        },
        "[webhook/instagram] Ignoring message from opted-out lead"
      );

      return res.status(200).json({ success: true, message: "Message ignored (opted out)" });
    }

    // 6. Check for opt-out keywords
    if (isOptOutMessage(safeMessageText)) {
      await handleOptOut(
        conversation.lead_id,
        context.workspace_id,
        conversation.conversation_id
      );
      return res.status(200).json({ success: true, message: "Opt-out processed" });
    }

    if (containsPromptInjection(safeMessageText)) {
      logger.warn(
        {
          requestId: req.id,
          workspaceId: context.workspace_id,
          conversationId: conversation.conversation_id,
        },
        "[webhook/instagram] Prompt injection pattern blocked"
      );

      return res.status(200).json({ success: true, message: "Message blocked by security policy" });
    }

    // 7. Check 24-hour messaging window
    const within24h = await isWithin24HourWindow(conversation.conversation_id);

    if (!within24h) {
      logger.warn(
        {
          requestId: req.id,
          conversationId: conversation.conversation_id,
        },
        "[webhook/instagram] Message received outside 24h window"
      );

      return res.status(200).json({ success: true, message: "Outside 24h window" });
    }

    // 8. Get conversation history for context
    const { data: rawMessages = [] } = await supabase
      .from("messages")
      .select("role, content")
      .eq("conversation_id", conversation.conversation_id)
      .order("created_at", { ascending: false })
      .limit(20);

    const messages = [...rawMessages].reverse();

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

    // 9b. Get previous lead score + stage for smart trigger filtering
    // 10. Run AI pipeline
    const aiResult = await runAIPipeline({
      message: safeMessageText,
      bot,
      workspaceId: context.workspace_id,
      conversationId: conversation.conversation_id,
      conversationHistory: messages,
      channel: "instagram",
      skipMessageStorage: true, // Webhook handles its own storage below
    });

    // 11. Store incoming user message
    await supabase.from("messages").insert({
      conversation_id: conversation.conversation_id,
      workspace_id: context.workspace_id,
      role: "user",
      content: safeMessageText,
      intent: aiResult.intent,
      confidence: aiResult.confidence,
    });

    // 12. Check 24h window one more time before sending
    const stillWithin24h = await isWithin24HourWindow(conversation.conversation_id);

    if (!stillWithin24h) {
      logger.warn(
        {
          requestId: req.id,
          conversationId: conversation.conversation_id,
        },
        "[webhook/instagram] 24h window expired between pipeline and send"
      );

      return res.status(200).json({ success: true, message: "Window expired" });
    }

    // 13. Send AI response via Meta API
    const sendResult = await sendInstagramMessage(
      context.access_token,
      metadata.instagramBusinessAccountId,
      metadata.senderId,
      aiResult.reply
    );

    // 14. Store outgoing message (with AI confidence metadata)
    await storeOutgoingInstagramMessage(
      conversation.conversation_id,
      context.workspace_id,
      aiResult.reply,
      { confidenceTier: aiResult.confidenceTier, topSimilarity: aiResult.topSimilarity }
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

    return res.status(200).json({ success: true, message_id: sendResult.messageId });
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
function verifyWebhookSignature(req, secret, provider = "webhook") {
  const signature = req.headers["x-hub-signature-256"];

  if (!secret) {
    logger.error(`[${provider}] Webhook secret not configured`);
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

  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  // Constant-time comparison to prevent timing attacks
  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
  ) {
    logger.warn({
      requestId: req.id,
      signatureReceived: signature.substring(0, 15) + "..."
    }, `[${provider}] Invalid webhook signature received`);
    throw new AppError("Invalid webhook signature.", 401, "INVALID_SIGNATURE");
  }
}

export default router;

