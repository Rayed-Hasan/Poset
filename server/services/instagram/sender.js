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
          instagramBusinessAccountId,
          recipientId,
          statusCode: response.status,
          response: responseBody,
        },
        "[instagram/sender] Meta API error"
      );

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
        recipientId,
        instagramBusinessAccountId,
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
