// =============================================================================
// Instagram Sender — Send AI responses back to Instagram users
// services/instagram/sender.js
// =============================================================================

import { supabase } from "../../supabaseClient.js";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../lib/logger.js";

const { INSTAGRAM_API_VERSION = "v18.0" } = process.env;

/**
 * sendInstagramMessage — Send a text message via Instagram Messaging API.
 *
 * @param {string} accessToken
 * @param {string} instagramBusinessAccountId
 * @param {string} recipientId
 * @param {string} messageText
 * @returns {Promise<{messageId: string|null, status: string}>}
 */
export async function sendInstagramMessage(
  accessToken,
  instagramBusinessAccountId,
  recipientId,
  messageText
) {
  if (!accessToken || !instagramBusinessAccountId || !recipientId || !messageText) {
    throw new AppError(
      "Missing required parameters for Instagram message send.",
      400,
      "INVALID_MESSAGE_PARAMS"
    );
  }

  if (messageText.length > 1000) {
    throw new AppError(
      "Message exceeds Instagram text limit (1000).",
      400,
      "MESSAGE_TOO_LONG"
    );
  }

  const url = `https://graph.facebook.com/${INSTAGRAM_API_VERSION}/${instagramBusinessAccountId}/messages`;

  const payload = {
    messaging_product: "instagram",
    recipient: {
      id: recipientId,
    },
    message: {
      text: messageText,
    },
  };

  return sendInstagramPayload(accessToken, url, payload);
}

/**
 * sendInstagramTemplateMessage — Send a template message via Instagram Messaging API.
 * Template messages can be sent outside the 24-hour window.
 *
 * @param {string} accessToken
 * @param {string} instagramBusinessAccountId
 * @param {string} recipientId
 * @param {string} templateName
 * @param {Object} templateComponents - Optional template components
 * @returns {Promise<{messageId: string|null, status: string}>}
 */
export async function sendInstagramTemplateMessage(
  accessToken,
  instagramBusinessAccountId,
  recipientId,
  templateName,
  templateComponents = {}
) {
  if (!accessToken || !instagramBusinessAccountId || !recipientId || !templateName) {
    throw new AppError(
      "Missing required parameters for Instagram template message send.",
      400,
      "INVALID_TEMPLATE_PARAMS"
    );
  }

  const url = `https://graph.facebook.com/${INSTAGRAM_API_VERSION}/${instagramBusinessAccountId}/messages`;

  const payload = {
    messaging_product: "instagram",
    recipient: {
      id: recipientId,
    },
    message: {
      template: {
        name: templateName,
        language: { code: "en_US" },
        ...templateComponents,
      },
    },
  };

  return sendInstagramPayload(accessToken, url, payload);
}

/**
 * sendInstagramPayload — Internal function to send payload to Instagram API.
 *
 * @param {string} accessToken
 * @param {string} url
 * @param {Object} payload
 * @returns {Promise<{messageId: string|null, status: string}>}
 */
async function sendInstagramPayload(accessToken, url, payload) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    const responseBody = await response.json();

    if (!response.ok) {
      logger.error(
        {
          url,
          statusCode: response.status,
          response: responseBody,
        },
        "[instagram/sender] Meta API error"
      );

      // Handle specific Meta error codes
      if (responseBody.error?.code === 131026) {
        throw new AppError(
          "Instagram access token has expired. Please reconnect.",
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
        `Instagram API error: ${responseBody.error?.message || "Unknown error"}`,
        response.status,
        "INSTAGRAM_API_ERROR"
      );
    }

    return {
      messageId: responseBody.message_id || responseBody.messages?.[0]?.id || null,
      status: "sent",
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }

    logger.error(
      {
        error: err.message,
        url,
      },
      "[instagram/sender] Unexpected error sending message"
    );

    throw new AppError(
      "Failed to send Instagram message.",
      500,
      "SEND_ERROR"
    );
  }
}

/**
 * storeOutgoingInstagramMessage — Save outgoing assistant message to DB.
 *
 * @param {string} conversationId
 * @param {string} workspaceId
 * @param {string} messageText
 * @param {Object} aiMeta - Optional AI reliability metadata
 * @param {string} aiMeta.confidenceTier - HIGH_CONFIDENCE/MEDIUM_CONFIDENCE/NO_CONTEXT
 * @param {number} aiMeta.topSimilarity - Top vector similarity score (0-1)
 */
export async function storeOutgoingInstagramMessage(
  conversationId,
  workspaceId,
  messageText,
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
    logger.error(
      {
        conversationId,
        error: err.message,
      },
      "[instagram/sender] Error storing message"
    );
  }
}

/**
 * isWithinInstagram24HourWindow — Check if the last user message is within 24 hours
 *
 * When a customer initiates, we can always reply for 24 hours.
 * After 24h, we can only send if they message again (resetting the window).
 *
 * @param {string} conversationId - The conversation ID
 * @returns {Promise<boolean>}
 */
export async function isWithinInstagram24HourWindow(conversationId) {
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
      // No messages yet, we're good (shouldn't happen in sendInstagramMessage flow)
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
    }, "[instagram/sender] Error checking 24h window");
    // Be conservative: if we can't verify, don't send
    return false;
  }
}

/**
 * canSendInstagramProactiveMessage — Check if we can send without a recent user message
 *
 * This is stricter: only send proactive notifications if explicitly enabled.
 * Typically used for handoff alerts, not for regular responses.
 *
 * @param {string} workspaceId - The workspace
 * @returns {boolean}
 */
export function canSendInstagramProactiveMessage(_workspaceId) {
  // In future, this could check workspace settings
  // For now, we don't allow proactive messages without explicit opt-in
  return false;
}
