// =============================================================================
// Instagram Router — Route incoming webhooks by instagram_business_account_id
// services/instagram/router.js
// =============================================================================

import { supabase } from "../../supabaseClient.js";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../lib/logger.js";
import { decryptCredential } from "../../lib/credentials.js";

/**
 * routeInstagramWebhookToWorkspace — Maps an Instagram account ID to workspace context.
 *
 * @param {string} instagramBusinessAccountId
 * @returns {Promise<{workspace_id, bot_id, integration_id, access_token, instagram_business_account_id}>}
 */
export async function routeInstagramWebhookToWorkspace(instagramBusinessAccountId) {
  if (!instagramBusinessAccountId) {
    throw new AppError(
      "Instagram business account ID is required for webhook routing.",
      400,
      "MISSING_INSTAGRAM_ACCOUNT_ID"
    );
  }

  try {
    const { data: integration, error } = await supabase
      .from("integrations")
      .select("id, workspace_id, bot_id, meta_access_token, config, status")
      .eq("status", "connected")
      .or("channel.eq.instagram,type.eq.instagram")
      .contains("config", {
        instagram_business_account_id: instagramBusinessAccountId,
      })
      .single();

    if (error || !integration) {
      logger.warn(
        { instagramBusinessAccountId },
        "[instagram/router] Integration not found or disconnected"
      );
      throw new AppError(
        "Instagram integration not found or disconnected.",
        404,
        "INTEGRATION_NOT_FOUND"
      );
    }

    const accessToken = decryptCredential(
      integration.config?.instagram_access_token || integration.meta_access_token || null
    );

    if (!accessToken) {
      throw new AppError(
        "Instagram integration token missing.",
        500,
        "INTEGRATION_CONFIG_ERROR"
      );
    }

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
      access_token: accessToken,
      instagram_business_account_id: instagramBusinessAccountId,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }

    logger.error(
      { error: err.message, instagramBusinessAccountId },
      "[instagram/router] Unexpected error in routing"
    );

    throw new AppError(
      "Failed to route Instagram webhook.",
      500,
      "ROUTING_ERROR"
    );
  }
}

/**
 * extractInstagramWebhookMetadata — Safely extracts metadata from Instagram webhook payload.
 *
 * @param {object} webhookPayload
 * @returns {{instagramBusinessAccountId, senderId, messageText, messageId, timestamp}|null}
 */
export function extractInstagramWebhookMetadata(webhookPayload) {
  try {
    const entry = webhookPayload?.entry?.[0];

    if (!entry) {
      throw new Error("Malformed webhook payload structure");
    }

    const event = entry.messaging?.[0];

    // Non-message webhook events are acknowledged but ignored.
    if (!event) {
      return null;
    }

    const senderId = event.sender?.id;
    const instagramBusinessAccountId = event.recipient?.id || entry.id;
    const messageText = event.message?.text;

    if (!senderId || !instagramBusinessAccountId) {
      throw new Error("Missing sender or recipient metadata");
    }

    // Ignore echoes and non-text payloads for now.
    if (event.message?.is_echo || !messageText) {
      return null;
    }

    return {
      instagramBusinessAccountId,
      senderId,
      messageText,
      messageId: event.message?.mid || event.message?.id || null,
      timestamp: Number(event.timestamp || Date.now()),
    };
  } catch (err) {
    logger.error(
      { error: err.message },
      "[instagram/router] Failed to extract webhook metadata"
    );

    throw new AppError(
      "Failed to parse Instagram webhook payload.",
      400,
      "MALFORMED_WEBHOOK"
    );
  }
}

/**
 * findOrCreateInstagramConversation — Lookup or create a conversation record.
 *
 * @param {string} senderId
 * @param {string} workspaceId
 * @param {string} botId
 * @returns {Promise<{conversation_id, lead_id, is_new}>}
 */
export async function findOrCreateInstagramConversation(senderId, workspaceId, botId) {
  try {
    const { data: existingConversation } = await supabase
      .from("conversations")
      .select("id, lead_id, sales_stage")
      .eq("workspace_id", workspaceId)
      .eq("bot_id", botId)
      .eq("channel", "instagram")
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

    const leadPhoneKey = `ig:${senderId}`;

    const { data: existingLead } = await supabase
      .from("leads")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("phone", leadPhoneKey)
      .single();

    let leadId;

    if (existingLead) {
      leadId = existingLead.id;
    } else {
      const { data: lead, error: leadError } = await supabase
        .from("leads")
        .insert({
          workspace_id: workspaceId,
          bot_id: botId,
          phone: leadPhoneKey,
          status: "new",
          channel: "instagram",
          score: 0,
        })
        .select("id")
        .single();

      if (leadError) {
        throw new Error(`Failed to create lead: ${leadError.message}`);
      }

      leadId = lead.id;
    }

    const { data: conversation, error: convError } = await supabase
      .from("conversations")
      .insert({
        workspace_id: workspaceId,
        bot_id: botId,
        lead_id: leadId,
        channel: "instagram",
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
    logger.error(
      { error: err.message, senderId },
      "[instagram/router] Error in findOrCreateInstagramConversation"
    );

    throw new AppError("Failed to manage Instagram conversation context.", 500);
  }
}
