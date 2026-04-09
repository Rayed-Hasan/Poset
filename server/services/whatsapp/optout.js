// =============================================================================
// WhatsApp Opt-Out Handler — Manage customer opt-outs
// services/whatsapp/optout.js
//
// Compliance: WhatsApp requires respecting opt-out (STOP) keywords
// When a user sends STOP, we must flag the lead and stop messaging
// =============================================================================

import { supabase } from "../../supabaseClient.js";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../lib/logger.js";

// Keywords that trigger opt-out (case-insensitive)
const OPT_OUT_KEYWORDS = ["stop", "unsubscribe", "no thanks", "leave me alone"];

/**
 * isOptOutMessage — Check if message contains opt-out keywords
 *
 * @param {string} messageText - The user's message
 * @returns {boolean}
 */
export function isOptOutMessage(messageText) {
  const lowerText = messageText.toLowerCase().trim();
  return OPT_OUT_KEYWORDS.some((keyword) => lowerText === keyword);
}

/**
 * handleOptOut — Mark lead as opted out and prevent future messages
 *
 * @param {string} leadId - The lead to opt out
 * @param {string} workspaceId - The workspace (for RLS scoping)
 * @param {string} conversationId - The conversation context
 *
 * Side effects:
 * - Updates lead.status to "opted_out"
 * - Updates integration settings to prevent future messages (future)
 * - Logs the opt-out event
 */
export async function handleOptOut(leadId, workspaceId, conversationId) {
  try {
    // Mark lead as opted out
    const { error: leadError } = await supabase
      .from("leads")
      .update({
        status: "opted_out",
      })
      .eq("id", leadId)
      .eq("workspace_id", workspaceId);

    if (leadError) {
      throw new Error(`Failed to update lead opt-out: ${leadError.message}`);
    }

    // Log the event for audit trail
    await logOptOutEvent(conversationId, workspaceId, "user_initiated");

      logger.info({
        leadId,
        conversationId
      }, "[whatsapp/optout] Lead opted out successfully");
    } catch (err) {
      logger.error({
        leadId,
        error: err.message
      }, "[whatsapp/optout] Error handling opt-out");
      // Don't throw - opt-out is non-blocking (we already received the message)
    }
}

/**
 * logOptOutEvent — Store opt-out in audit log for compliance
 *
 * @private
 * @param {string} conversationId - The conversation ID
 * @param {string} workspaceId - The workspace ID
 * @param {string} reason - Why opted out (user_initiated, admin, etc.)
 */
async function logOptOutEvent(conversationId, workspaceId, reason) {
  try {
    // In future, this could be stored in an audit_log table
    logger.info({
      conversationId,
      workspaceId,
      reason
    }, "[audit] Opt-out event logged");
  } catch (err) {
    logger.error({
      conversationId,
      error: err.message
    }, "[whatsapp/optout] Error logging event");
  }
}

/**
 * shouldIgnoreConversation — Check if we should stop responding to a lead
 *
 * @param {string} leadId - The lead ID
 * @param {string} workspaceId - The workspace
 * @returns {Promise<boolean>} - true if we should NOT respond
 */
export async function shouldIgnoreConversation(leadId, workspaceId) {
  try {
    const { data: lead } = await supabase
      .from("leads")
      .select("status")
      .eq("id", leadId)
      .eq("workspace_id", workspaceId)
      .single();

    // If lead has opted out or is archived, don't respond
    return lead?.status === "opted_out" || lead?.status === "archived";
  } catch (err) {
    logger.error({
      leadId,
      error: err.message
    }, "[whatsapp/optout] Error checking conversation ignore status");
    // Be conservative: if we can't verify, don't respond
    return true;
  }
}
