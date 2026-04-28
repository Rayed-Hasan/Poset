// =============================================================================
// Conversation Summary Service
// server/services/ai/conversationSummary.js
//
// Maintains a rolling LLM-generated summary for long conversations.
// Updated every 5 new messages and injected into the RAG prompt so
// context is preserved even when raw history is trimmed to 10 messages.
// =============================================================================

import { callLLM } from "./openrouter.js";
import { supabase } from "../../supabaseClient.js";
import { logger } from "../../lib/logger.js";

const SUMMARY_UPDATE_INTERVAL = 5; // Update every 5 new messages

const SUMMARY_PROMPT = `You are summarising a customer support/sales conversation.
Create a brief 3-5 sentence summary that captures:
- Who the customer is and what they need
- Key information they have shared (name, phone, budget, product interest)
- Any promises or commitments made in the conversation
- Current status (resolved, pending, escalated)

Be factual and specific. Use the customer's actual words for key details.
Output ONLY the summary paragraph, no preamble.`;

/**
 * Gets the current conversation summary, generating one if stale.
 *
 * @param {string} conversationId
 * @param {Array}  messages - Full message array [{role, content, created_at}]
 * @returns {Promise<string>} - Summary text or empty string
 */
export async function getOrGenerateSummary(conversationId, messages) {
  if (!messages || messages.length < 6) return ""; // Not long enough to need summary

  try {
    // Check if summary exists and is fresh enough
    const { data: convo } = await supabase
      .from("conversations")
      .select("workspace_id, ai_summary, ai_summary_message_count")
      .eq("id", conversationId)
      .single();

    const currentCount = messages.length;
    const summaryCount = convo?.ai_summary_message_count ?? 0;

    // If summary covers most messages, return existing
    if (convo?.ai_summary && currentCount - summaryCount < SUMMARY_UPDATE_INTERVAL) {
      return convo.ai_summary;
    }

    // Generate fresh summary
    const transcript = messages
      .slice(0, -5) // Summarise everything except the last 5 (those go as raw history)
      .map(m => `${m.role === "user" ? "Customer" : "Bot"}: ${m.content}`)
      .join("\n");

    const summary = await callLLM([
      { role: "system", content: SUMMARY_PROMPT },
      { role: "user", content: transcript },
    ], {
      temperature: 0.1,
      maxTokens: 200,
      usageContext: {
        workspaceId: convo?.workspace_id,
        conversationId,
        operation: "conversation_summary",
      },
    });

    // Persist summary
    await supabase
      .from("conversations")
      .update({
        ai_summary: summary,
        ai_summary_message_count: currentCount,
        updated_at: new Date().toISOString(),
      })
      .eq("id", conversationId);

    return summary;
  } catch (err) {
    logger.error({ conversationId, error: err.message }, "[Summary] Failed to generate");
    return ""; // Non-blocking — RAG continues without summary
  }
}
