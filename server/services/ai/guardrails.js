// =============================================================================
// Workspace AI Guardrails
// server/services/ai/guardrails.js
//
// Fetches and formats workspace-level AI constraints (never/always/escalate)
// from the bots table. Cached per bot with a 5-minute TTL.
// =============================================================================

import { supabase } from "../../supabaseClient.js";
import { logger } from "../../lib/logger.js";

// Cached guardrails per bot (TTL 5 minutes)
const guardrailCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Fetches workspace guardrails for a bot.
 * Returns formatted constraint text for injection into system prompt.
 *
 * @param {string} botId
 * @returns {Promise<string>}
 */
export async function getGuardrails(botId) {
  const cached = guardrailCache.get(botId);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.text;
  }

  try {
    const { data } = await supabase
      .from("bots")
      .select("guardrails")
      .eq("id", botId)
      .single();

    const guardrailText = formatGuardrails(data?.guardrails);
    guardrailCache.set(botId, { text: guardrailText, ts: Date.now() });
    return guardrailText;
  } catch (err) {
    logger.warn({ botId, error: err.message }, "[Guardrails] Fetch failed, using empty");
    return "";
  }
}

/**
 * Formats a guardrails JSONB object into constraint text.
 *
 * @param {Object} guardrails - { never: string[], always: string[], escalate_topics: string[] }
 * @returns {string}
 */
function formatGuardrails(guardrails) {
  if (!guardrails) return "";

  const lines = [];

  if (guardrails.never?.length) {
    lines.push("NEVER do any of the following:");
    guardrails.never.forEach(rule => lines.push(`- ${rule}`));
  }

  if (guardrails.always?.length) {
    lines.push("\nALWAYS do the following:");
    guardrails.always.forEach(rule => lines.push(`- ${rule}`));
  }

  if (guardrails.escalate_topics?.length) {
    lines.push("\nIMMEDIATELY escalate to a human agent if the customer asks about:");
    guardrails.escalate_topics.forEach(topic => lines.push(`- ${topic}`));
    lines.push("When escalating, say: \"Let me connect you with our team who can help with this.\"");
  }

  return lines.join("\n");
}

/**
 * Invalidates the guardrail cache for a bot (call after bot config update).
 */
export function invalidateGuardrailCache(botId) {
  guardrailCache.delete(botId);
}
