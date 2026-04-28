import { supabase } from "../../supabaseClient.js";
import { AppError } from "../../middleware/errorHandler.js";
import { checkConversationLimit } from "../../middleware/usageGuard.js";
import { logger } from "../../lib/logger.js";
import { buildWebhookDedupKey, isDuplicateWebhook } from "../../lib/webhookDedup.js";
import { containsPromptInjection, sanitizePlainText } from "../../lib/sanitizer.js";
import { runAIPipeline } from "../../routes/message.js";
import {
  routeWebhookToWorkspace,
  extractWebhookMetadata,
  findOrCreateConversation,
} from "../whatsapp/router.js";
import {
  sendWhatsAppMessage,
  storeOutgoingMessage,
  isWithin24HourWindow,
} from "../whatsapp/sender.js";
import {
  isOptOutMessage,
  handleOptOut,
  shouldIgnoreConversation,
} from "../whatsapp/optout.js";
import {
  routeInstagramWebhookToWorkspace,
  extractInstagramWebhookMetadata,
  findOrCreateInstagramConversation,
} from "../instagram/router.js";
import {
  sendInstagramMessage,
  storeOutgoingInstagramMessage,
} from "../instagram/sender.js";

const NON_RETRYABLE_WEBHOOK_ERRORS = new Set([
  "WEBHOOK_CONFIG_ERROR",
  "MISSING_SIGNATURE",
  "INVALID_SIGNATURE",
  "MALFORMED_WEBHOOK",
  "MISSING_PHONE_ID",
  "MISSING_INSTAGRAM_ACCOUNT_ID",
  "INTEGRATION_NOT_FOUND",
  "BOT_INACTIVE",
  "BOT_NOT_FOUND",
  "USAGE_LIMIT_EXCEEDED",
  "PROMPT_INJECTION_BLOCKED",
  "INVALID_MESSAGE_CONTENT",
]);

function isWebhookIgnoredResult(status) {
  return {
    status: "ignored",
    reason: status,
  };
}

async function runConversationLimitGuard({ workspaceId, sourceRequestId }) {
  const req = {
    workspaceId,
    id: sourceRequestId || "ingress-worker",
  };

  await new Promise((resolve, reject) => {
    checkConversationLimit(req, null, (err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });

  return req.usageLimits || null;
}

async function processWhatsAppWebhook({ payload, sourceRequestId }) {
  const metadata = extractWebhookMetadata(payload);
  if (!metadata) {
    return isWebhookIgnoredResult("status_update_or_non_text");
  }

  const safeMessageText = sanitizePlainText(metadata.messageText, { maxLength: 2000 });
  if (!safeMessageText) {
    return isWebhookIgnoredResult("empty_after_sanitization");
  }

  const dedupKey = buildWebhookDedupKey({
    provider: "whatsapp",
    accountId: metadata.phoneNumberId,
    messageId: metadata.messageId,
    senderId: metadata.senderId,
    timestamp: metadata.timestamp,
    payload,
  });

  if (isDuplicateWebhook(dedupKey)) {
    return isWebhookIgnoredResult("duplicate");
  }

  const context = await routeWebhookToWorkspace(metadata.phoneNumberId);
  await runConversationLimitGuard({
    workspaceId: context.workspace_id,
    sourceRequestId,
  });

  const conversation = await findOrCreateConversation(
    metadata.senderId,
    context.workspace_id,
    context.bot_id
  );

  const ignored = await shouldIgnoreConversation(conversation.lead_id, context.workspace_id);
  if (ignored) {
    return isWebhookIgnoredResult("lead_opted_out");
  }

  if (isOptOutMessage(safeMessageText)) {
    await handleOptOut(conversation.lead_id, context.workspace_id, conversation.conversation_id);
    return isWebhookIgnoredResult("opt_out_processed");
  }

  if (containsPromptInjection(safeMessageText)) {
    logger.warn(
      {
        sourceRequestId,
        workspaceId: context.workspace_id,
        conversationId: conversation.conversation_id,
      },
      "[webhook/whatsapp] Prompt injection pattern blocked"
    );

    return isWebhookIgnoredResult("prompt_injection_blocked");
  }

  const within24h = await isWithin24HourWindow(conversation.conversation_id);
  if (!within24h) {
    return isWebhookIgnoredResult("outside_24h_window");
  }

  const { data: rawMessages = [] } = await supabase
    .from("messages")
    .select("role, content")
    .eq("conversation_id", conversation.conversation_id)
    .order("created_at", { ascending: false })
    .limit(20);

  const messages = [...rawMessages].reverse();

  const { data: bot } = await supabase
    .from("bots")
    .select("id, persona_prompt, fallback_message")
    .eq("id", context.bot_id)
    .eq("workspace_id", context.workspace_id)
    .single();

  if (!bot) {
    throw new AppError("Bot not found.", 404, "BOT_NOT_FOUND");
  }

  const aiResult = await runAIPipeline({
    message: safeMessageText,
    bot,
    workspaceId: context.workspace_id,
    conversationId: conversation.conversation_id,
    conversationHistory: messages,
    channel: "whatsapp",
    skipMessageStorage: true,
  });

  await supabase.from("messages").insert({
    conversation_id: conversation.conversation_id,
    workspace_id: context.workspace_id,
    role: "user",
    content: safeMessageText,
    intent: aiResult.intent,
    confidence: aiResult.confidence,
  });

  const stillWithin24h = await isWithin24HourWindow(conversation.conversation_id);
  if (!stillWithin24h) {
    return isWebhookIgnoredResult("window_expired_before_send");
  }

  const sendResult = await sendWhatsAppMessage(
    context.meta_access_token,
    metadata.phoneNumberId,
    metadata.senderId,
    aiResult.reply
  );

  await storeOutgoingMessage(
    conversation.conversation_id,
    context.workspace_id,
    aiResult.reply,
    sendResult.messageId,
    {
      confidenceTier: aiResult.confidenceTier,
      topSimilarity: aiResult.topSimilarity,
    }
  );

  if (aiResult.lead_score > 0) {
    await supabase
      .from("leads")
      .update({ score: aiResult.lead_score })
      .eq("id", conversation.lead_id)
      .eq("workspace_id", context.workspace_id);
  }

  return {
    status: "processed",
    provider: "whatsapp",
    workspaceId: context.workspace_id,
    conversationId: conversation.conversation_id,
    messageId: sendResult.messageId || null,
  };
}

async function processInstagramWebhook({ payload, sourceRequestId }) {
  const metadata = extractInstagramWebhookMetadata(payload);
  if (!metadata) {
    return isWebhookIgnoredResult("status_update_or_non_text");
  }

  const safeMessageText = sanitizePlainText(metadata.messageText, { maxLength: 2000 });
  if (!safeMessageText) {
    return isWebhookIgnoredResult("empty_after_sanitization");
  }

  const dedupKey = buildWebhookDedupKey({
    provider: "instagram",
    accountId: metadata.instagramBusinessAccountId,
    messageId: metadata.messageId,
    senderId: metadata.senderId,
    timestamp: metadata.timestamp,
    payload,
  });

  if (isDuplicateWebhook(dedupKey)) {
    return isWebhookIgnoredResult("duplicate");
  }

  const context = await routeInstagramWebhookToWorkspace(metadata.instagramBusinessAccountId);
  await runConversationLimitGuard({
    workspaceId: context.workspace_id,
    sourceRequestId,
  });

  const conversation = await findOrCreateInstagramConversation(
    metadata.senderId,
    context.workspace_id,
    context.bot_id
  );

  const ignored = await shouldIgnoreConversation(conversation.lead_id, context.workspace_id);
  if (ignored) {
    return isWebhookIgnoredResult("lead_opted_out");
  }

  if (isOptOutMessage(safeMessageText)) {
    await handleOptOut(conversation.lead_id, context.workspace_id, conversation.conversation_id);
    return isWebhookIgnoredResult("opt_out_processed");
  }

  if (containsPromptInjection(safeMessageText)) {
    logger.warn(
      {
        sourceRequestId,
        workspaceId: context.workspace_id,
        conversationId: conversation.conversation_id,
      },
      "[webhook/instagram] Prompt injection pattern blocked"
    );

    return isWebhookIgnoredResult("prompt_injection_blocked");
  }

  const within24h = await isWithin24HourWindow(conversation.conversation_id);
  if (!within24h) {
    return isWebhookIgnoredResult("outside_24h_window");
  }

  const { data: rawMessages = [] } = await supabase
    .from("messages")
    .select("role, content")
    .eq("conversation_id", conversation.conversation_id)
    .order("created_at", { ascending: false })
    .limit(20);

  const messages = [...rawMessages].reverse();

  const { data: bot } = await supabase
    .from("bots")
    .select("id, persona_prompt, fallback_message")
    .eq("id", context.bot_id)
    .eq("workspace_id", context.workspace_id)
    .single();

  if (!bot) {
    throw new AppError("Bot not found.", 404, "BOT_NOT_FOUND");
  }

  const aiResult = await runAIPipeline({
    message: safeMessageText,
    bot,
    workspaceId: context.workspace_id,
    conversationId: conversation.conversation_id,
    conversationHistory: messages,
    channel: "instagram",
    skipMessageStorage: true,
  });

  await supabase.from("messages").insert({
    conversation_id: conversation.conversation_id,
    workspace_id: context.workspace_id,
    role: "user",
    content: safeMessageText,
    intent: aiResult.intent,
    confidence: aiResult.confidence,
  });

  const stillWithin24h = await isWithin24HourWindow(conversation.conversation_id);
  if (!stillWithin24h) {
    return isWebhookIgnoredResult("window_expired_before_send");
  }

  const sendResult = await sendInstagramMessage(
    context.access_token,
    metadata.instagramBusinessAccountId,
    metadata.senderId,
    aiResult.reply
  );

  await storeOutgoingInstagramMessage(
    conversation.conversation_id,
    context.workspace_id,
    aiResult.reply,
    {
      confidenceTier: aiResult.confidenceTier,
      topSimilarity: aiResult.topSimilarity,
    }
  );

  if (aiResult.lead_score > 0) {
    await supabase
      .from("leads")
      .update({ score: aiResult.lead_score })
      .eq("id", conversation.lead_id)
      .eq("workspace_id", context.workspace_id);
  }

  return {
    status: "processed",
    provider: "instagram",
    workspaceId: context.workspace_id,
    conversationId: conversation.conversation_id,
    messageId: sendResult.messageId || null,
  };
}

export async function processInboundWebhookEvent({
  provider,
  payload,
  sourceRequestId,
}) {
  if (provider === "whatsapp") {
    return processWhatsAppWebhook({ payload, sourceRequestId });
  }

  if (provider === "instagram") {
    return processInstagramWebhook({ payload, sourceRequestId });
  }

  throw new AppError(`Unsupported webhook provider: ${provider}`, 400, "UNSUPPORTED_PROVIDER");
}

export function isNonRetryableWebhookError(error) {
  return NON_RETRYABLE_WEBHOOK_ERRORS.has(error?.code);
}
