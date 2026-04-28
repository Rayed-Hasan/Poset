// =============================================================================
// WhatsApp Router — Route incoming webhooks by phone_number_id
// services/whatsapp/router.js
//
// Context-agnostic webhook routing:
// - No auth token available at webhook arrival
// - Must route by phone_number_id to find workspace + bot
// - All subsequent queries scoped to that workspace_id
// =============================================================================

import { supabase } from "../../supabaseClient.js";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../lib/logger.js";
import { decryptCredential } from "../../lib/credentials.js";

/**
 * routeWebhookToWorkspace — Maps a Meta phone_number_id to workspace context
 *
 * @param {string} phoneNumberId - The Meta phone_number_id from webhook metadata
 * @returns {Promise<{workspace_id, bot_id, integration_id, meta_access_token}>}
 * @throws {AppError} if phone_number_id not found or integration inactive
 *
 * This lookup is the security boundary — all downstream queries use this workspace_id.
 */
export async function routeWebhookToWorkspace(phoneNumberId) {
  if (!phoneNumberId) {
    throw new AppError(
      "Phone number ID is required for webhook routing.",
      400,
      "MISSING_PHONE_ID"
    );
  }

  try {
    const { data: integration, error } = await supabase
      .from("integrations")
      .select("id, workspace_id, bot_id, meta_access_token, status")
      .eq("meta_phone_number_id", phoneNumberId)
      .eq("status", "connected")
      .single();

    if (error || !integration) {
      // Log but don't expose which phone number failed (security)
      logger.warn({ phoneNumberId }, `[whatsapp/router] Integration not found or disconnected`);
      throw new AppError(
        "WhatsApp integration not found or disconnected.",
        404,
        "INTEGRATION_NOT_FOUND"
      );
    }

    // Verify bot is still active in this workspace
    const { data: bot, error: botError } = await supabase
      .from("bots")
      .select("id, is_active")
      .eq("id", integration.bot_id)
      .eq("workspace_id", integration.workspace_id)
      .eq("is_active", true)
      .single();

    if (botError || !bot) {
      throw new AppError(
        "Bot not found, inactive, or not in workspace.",
        404,
        "BOT_INACTIVE"
      );
    }

    return {
      workspace_id: integration.workspace_id,
      bot_id: integration.bot_id,
      integration_id: integration.id,
      meta_access_token: decryptCredential(integration.meta_access_token),
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    logger.error({ error: err.message, phoneNumberId }, "[whatsapp/router] Unexpected error in routing");
    throw new AppError(
      "Failed to route WhatsApp webhook.",
      500,
      "ROUTING_ERROR"
    );
  }
}

/**
 * extractWebhookMetadata — Safely extracts message metadata from Meta webhook payload
 *
 * @param {object} webhookPayload - Raw webhook body from Meta
 * @returns {Promise<{phoneNumberId, senderId, messageText, messageId, timestamp}>}
 * @throws {AppError} if payload is malformed
 *
 * Meta webhook structure:
 * {
 *   "entry": [{
 *     "changes": [{
 *       "value": {
 *         "metadata": { "phone_number_id": "..." },
 *         "messages": [{
 *           "from": "...",
 *           "id": "...",
 *           "timestamp": "...",
 *           "text": { "body": "..." }
 *         }]
 *       }
 *     }]
 *   }]
 * }
 */
export function extractWebhookMetadata(webhookPayload) {
  try {
    if (!webhookPayload.entry?.[0]?.changes?.[0]?.value) {
      throw new Error("Malformed webhook payload structure");
    }

    const value = webhookPayload.entry[0].changes[0].value;

    // Extract metadata
    if (!value.metadata?.phone_number_id) {
      throw new Error("Missing phone_number_id in metadata");
    }

    // Extract message
    if (!value.messages?.[0]) {
      // This could be a status update, not a message - safely return null
      return null;
    }

    const message = value.messages[0];

    // Only handle text messages for now
    if (!message.text?.body) {
      logger.info({ phoneNumberId: value.metadata.phone_number_id }, "[whatsapp/router] Received non-text message, ignoring");
      return null;
    }

    return {
      phoneNumberId: value.metadata.phone_number_id,
      senderId: message.from,
      messageText: message.text.body,
      messageId: message.id,
      timestamp: parseInt(message.timestamp || Date.now() / 1000),
    };
  } catch (err) {
    logger.error({ error: err.message }, "[whatsapp/router] Failed to extract webhook metadata");
    throw new AppError(
      "Failed to parse WhatsApp webhook payload.",
      400,
      "MALFORMED_WEBHOOK"
    );
  }
}

/**
 * findOrCreateConversation — Lookup or create a conversation record
 *
 * @param {string} senderId - The WhatsApp sender phone number
 * @param {string} workspaceId - The workspace ID
 * @param {string} botId - The bot ID
 * @returns {Promise<{conversation_id, lead_id, is_new}>}
 *
 * Conversational continuity: If sender has messaged before, use that conversation.
 * Otherwise, create a new one and link to a new/existing lead.
 */
export async function findOrCreateConversation(senderId, workspaceId, botId) {
  try {
    // Look for existing conversation with this sender
    const { data: existingConversation } = await supabase
      .from("conversations")
      .select("id, lead_id, sales_stage")
      .eq("workspace_id", workspaceId)
      .eq("bot_id", botId)
      .eq("channel", "whatsapp")
      .eq("visitor_id", senderId)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (existingConversation) {
      return {
        conversation_id: existingConversation.id,
        lead_id: existingConversation.lead_id,
        is_new: false,
      };
    }

    // Look for existing lead by phone
    const { data: existingLead } = await supabase
      .from("leads")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("phone", senderId)
      .single();

    let leadId;
    if (existingLead) {
      leadId = existingLead.id;
    } else {
      // Create new lead
      const { data: lead, error: leadError } = await supabase
        .from("leads")
        .insert({
          workspace_id: workspaceId,
          bot_id: botId,
          phone: senderId,
          status: "new",
          channel: "whatsapp",
          score: 0,
        })
        .select("id")
        .single();

      if (leadError) {
        throw new Error(`Failed to create lead: ${leadError.message}`);
      }
      leadId = lead.id;
    }

    // Create new conversation
    const { data: conversation, error: convError } = await supabase
      .from("conversations")
      .insert({
        workspace_id: workspaceId,
        bot_id: botId,
        lead_id: leadId,
        channel: "whatsapp",
        visitor_id: senderId,
        sales_stage: "awareness",
      })
      .select("id")
      .single();

    if (convError) {
      throw new Error(`Failed to create conversation: ${convError.message}`);
    }

    return {
      conversation_id: conversation.id,
      lead_id: leadId,
      is_new: true,
    };
  } catch (err) {
    logger.error({ error: err.message, senderId }, "[whatsapp/router] Error in findOrCreateConversation");
    throw new AppError("Failed to manage conversation context.", 500);
  }
}
