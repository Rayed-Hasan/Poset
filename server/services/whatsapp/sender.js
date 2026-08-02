// =============================================================================
// WhatsApp Sender — Send AI responses back to the user
// services/whatsapp/sender.js
//
// Handles:
// - 24-hour messaging window enforcement
// - Meta API calls with proper error handling
// - Message delivery tracking
// =============================================================================

import { supabase } from "../../supabaseClient.js";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../lib/logger.js";

const { WHATSAPP_API_VERSION = "v18.0" } = process.env;

/**
 * sendWhatsAppMessage — Send a text message via Meta Cloud API
 *
 * @param {string} accessToken - Meta access token for this integration
 * @param {string} phoneNumberId - The Meta phone_number_id
 * @param {string} recipientPhone - Recipient phone number (sender of original message)
 * @param {string} messageText - The reply text to send
 * @returns {Promise<{messageId, status}>}
 *
 * Reference: https://developers.facebook.com/docs/whatsapp/cloud-api/reference/message
 */
export async function sendWhatsAppMessage(
  accessToken,
  phoneNumberId,
  recipientPhone,
  messageText
) {
  if (!accessToken || !phoneNumberId || !recipientPhone || !messageText) {
    throw new AppError(
      "Missing required parameters for WhatsApp message send.",
      400,
      "INVALID_MESSAGE_PARAMS"
    );
  }

  // Validate message length (WhatsApp limit is 4096 chars)
  if (messageText.length > 4096) {
    throw new AppError(
      "Message exceeds WhatsApp character limit (4096).",
      400,
      "MESSAGE_TOO_LONG"
    );
  }

  const metaUrl = `https://graph.facebook.com/${WHATSAPP_API_VERSION}/${phoneNumberId}/messages`;

  const payload = {
    messaging_product: "whatsapp",
    to: recipientPhone,
    type: "text",
    text: {
      body: messageText,
    },
  };

  return sendWhatsAppPayload(accessToken, metaUrl, payload, { phoneNumberId, recipientPhone });
}

/**
 * sendWhatsAppTemplateMessage — Send a template message via Meta Cloud API
 * Template messages can be sent outside the 24-hour window and are required for proactive messaging
 *
 * @param {string} accessToken - Meta access token for this integration
 * @param {string} phoneNumberId - The Meta phone_number_id
 * @param {string} recipientPhone - Recipient phone number
 * @param {string} templateName - The name of the approved template
 * @param {Object} templateComponents - Optional template components (header, body, buttons)
 * @returns {Promise<{messageId, status}>}
 *
 * Reference: https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages
 */
export async function sendWhatsAppTemplateMessage(
  accessToken,
  phoneNumberId,
  recipientPhone,
  templateName,
  templateComponents = {}
) {
  if (!accessToken || !phoneNumberId || !recipientPhone || !templateName) {
    throw new AppError(
      "Missing required parameters for WhatsApp template message send.",
      400,
      "INVALID_TEMPLATE_PARAMS"
    );
  }

  const metaUrl = `https://graph.facebook.com/${WHATSAPP_API_VERSION}/${phoneNumberId}/messages`;

  const payload = {
    messaging_product: "whatsapp",
    to: recipientPhone,
    type: "template",
    template: {
      name: templateName,
      language: { code: "en_US" },
      ...templateComponents,
    },
  };

  return sendWhatsAppPayload(accessToken, metaUrl, payload, { phoneNumberId, recipientPhone });
}

/**
 * sendWhatsAppPayload — Internal function to send payload to Meta API
 *
 * @param {string} accessToken - Meta access token
 * @param {string} metaUrl - Full Meta API URL
 * @param {Object} payload - Message payload
 * @returns {Promise<{messageId, status}>}
 */
async function sendWhatsAppPayload(accessToken, metaUrl, payload, context = {}) {
  try {
    const response = await fetch(metaUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    const responseBody = await response.json();

    if (!response.ok) {
      const { phoneNumberId = null, recipientPhone = null } = context;

      logger.error({
        phoneNumberId,
        recipientPhone,
        statusCode: response.status,
        response: responseBody
      }, "[whatsapp/sender] Meta API error");

      // Handle specific Meta error codes
      if (responseBody.error?.code === 131026) {
        // Token expired
        throw new AppError(
          "WhatsApp access token has expired. Please reconnect.",
          401,
          "TOKEN_EXPIRED"
        );
      }

      if (responseBody.error?.message?.includes("Outside the support window")) {
        throw new AppError(
          "Message sent outside 24-hour service window.",
          429,
          "OUTSIDE_24H_WINDOW"
        );
      }

      throw new AppError(
        `WhatsApp API error: ${responseBody.error?.message || "Unknown error"}`,
        response.status,
        "META_API_ERROR"
      );
    }

    return {
      messageId: responseBody.messages?.[0]?.id || null,
      status: "sent",
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    const { phoneNumberId = null, recipientPhone = null } = context;

    logger.error({ 
      error: err.message, 
      recipientPhone,
      phoneNumberId
    }, "[whatsapp/sender] Unexpected error sending message");
    throw new AppError(
      "Failed to send WhatsApp message.",
      500,
      "SEND_ERROR"
    );
  }
}

/**
 * storeOutgoingMessage — Save the AI's outgoing message to the database
 *
 * @param {string} conversationId - The conversation this belongs to
 * @param {string} workspaceId - The workspace (for RLS scoping)
 * @param {string} messageText - The text content
 * @param {string} metaMessageId - Optional Meta message ID for tracking
 * @param {Object} aiMeta - Optional AI reliability metadata
 * @param {string} aiMeta.confidenceTier - HIGH_CONFIDENCE/MEDIUM_CONFIDENCE/NO_CONTEXT
 * @param {number} aiMeta.topSimilarity - Top vector similarity score (0-1)
 */
export async function storeOutgoingMessage(
  conversationId,
  workspaceId,
  messageText,
  _metaMessageId = null,
  aiMeta = {}
) {
  try {
    const row = {
      conversation_id: conversationId,
      workspace_id: workspaceId,
      role: "assistant",
      content: messageText,
    };

    // Include confidence data if available (from AI reliability pipeline)
    if (aiMeta.confidenceTier) row.confidence_tier = aiMeta.confidenceTier;
    if (aiMeta.topSimilarity != null) row.top_similarity = aiMeta.topSimilarity;

    const { error } = await supabase.from("messages").insert(row);

    if (error) {
      throw new Error(`Failed to store outgoing message: ${error.message}`);
    }
  } catch (err) {
    // Log but don't throw - message was already sent to user
    logger.error({
      conversationId,
      error: err.message
    }, "[whatsapp/sender] Error storing message");
  }
}

/**
 * isWithin24HourWindow — Check if the last user message is within 24 hours
 *
 * When a customer initiates, we can always reply for 24 hours.
 * After 24h, we can only send if they message again (resetting the window).
 *
 * @param {string} conversationId - The conversation ID
 * @returns {Promise<boolean>}
 */
export async function isWithin24HourWindow(conversationId) {
  try {
    // Get the most recent user message in this conversation
    const { data: lastUserMessage } = await supabase
      .from("messages")
      .select("created_at")
      .eq("conversation_id", conversationId)
      .eq("role", "user")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (!lastUserMessage) {
      // No messages yet, we're good (shouldn't happen in sendWhatsAppMessage flow)
      return true;
    }

    const lastMessageTime = new Date(lastUserMessage.created_at);
    const now = new Date();
    const hoursDiff = (now - lastMessageTime) / (1000 * 60 * 60);

    return hoursDiff < 24;
  } catch (err) {
    logger.error({
      conversationId,
      error: err.message
    }, "[whatsapp/sender] Error checking 24h window");
    // Be conservative: if we can't verify, don't send
    return false;
  }
}

/**
 * canSendProactiveMessage — Check if we can send without a recent user message
 *
 * This is stricter: only send proactive notifications if explicitly enabled.
 * Typically used for handoff alerts, not for regular responses.
 *
 * @param {string} workspaceId - The workspace
 * @returns {boolean}
 */
export function canSendProactiveMessage(_workspaceId) {
  // In future, this could check workspace settings
  // For now, we don't allow proactive messages without explicit opt-in
  return false;
}
