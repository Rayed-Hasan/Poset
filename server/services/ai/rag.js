// =============================================================================
// RAG Retrieval — pgvector similarity search + confidence-tiered prompt builder
// server/services/ai/rag.js
// =============================================================================

import { supabase } from "../../supabaseClient.js";
import { embedText } from "../embedding/embedder.js";
import { callLLM } from "./openrouter.js";
import { logger } from "../../lib/logger.js";
import { recordDatabaseOperation } from "../../lib/metrics.js";

// ---- Tuneable constants -------------------------------------------------------
const TOP_K = 5;
const MAX_HISTORY = 10;           // Last 10 messages = 5 exchanges
const CONFIDENCE_HIGH = 0.80;     // Full KB grounding
const CONFIDENCE_MEDIUM = 0.65;   // Softened framing
// Below CONFIDENCE_MEDIUM → NO_CONTEXT tier → escalation

// ---- Confidence tier enum ----------------------------------------------------
export const ConfidenceTier = {
  HIGH:   "HIGH_CONFIDENCE",
  MEDIUM: "MEDIUM_CONFIDENCE",
  NONE:   "NO_CONTEXT",
};

/**
 * Full RAG pipeline with confidence-tiered responses.
 *
 * @param {Object}  params
 * @param {string}  params.message               - User's current message
 * @param {string}  params.botId                 - Bot ID (tenant scope)
 * @param {string}  params.personaPrompt         - Bot persona system prompt
 * @param {string}  params.fallbackMessage       - Escalation text when no context
 * @param {Array}   params.conversationHistory   - [{role, content}] prior messages
 * @param {string}  params.strategyPrompt        - Sales strategy suffix (optional)
 * @param {string}  params.workspaceGuardrails   - Workspace-level constraint text (optional)
 * @param {string}  params.conversationSummary   - Compressed summary of long conversations (optional)
 * @param {string}  params.model                 - LLM model override (optional)
 * @returns {Promise<{reply: string, context: Array, confidenceTier: string, topSimilarity: number}>}
 */
export async function ragQuery(params) {
  const {
    message,
    botId,
    workspaceId,
    conversationId,
    personaPrompt,
    fallbackMessage,
    conversationHistory = [],
    strategyPrompt = "",
    workspaceGuardrails = "",
    conversationSummary = "",
    model,
  } = params;

  // 1. Embed the user query
  let queryEmbedding = null;
  try {
    queryEmbedding = await embedText(message);
  } catch (err) {
    logger.error({ botId, error: err.message }, "[RAG] Embedding failed");
  }

  // 2. Search pgvector
  let context = [];
  if (queryEmbedding) {
    context = await searchSimilarChunks(botId, queryEmbedding, TOP_K);
  }

  // 3. Determine confidence tier from top similarity score
  const topSimilarity = context.length > 0 ? (context[0].similarity ?? 0) : 0;
  let confidenceTier;
  if (topSimilarity >= CONFIDENCE_HIGH && context.length >= 2) {
    confidenceTier = ConfidenceTier.HIGH;
  } else if (topSimilarity >= CONFIDENCE_MEDIUM) {
    confidenceTier = ConfidenceTier.MEDIUM;
  } else {
    confidenceTier = ConfidenceTier.NONE;
  }

  // 4. Build messages array using tier-aware prompt builder
  const messages = buildRAGMessages({
    message,
    personaPrompt,
    fallbackMessage,
    context,
    confidenceTier,
    conversationHistory,
    strategyPrompt,
    workspaceGuardrails,
    conversationSummary,
  });

  // 5. Call LLM — use lower temperature for high confidence (factual)
  const temperature = confidenceTier === ConfidenceTier.HIGH ? 0.2
    : confidenceTier === ConfidenceTier.MEDIUM ? 0.35
    : 0.1; // NO_CONTEXT: deterministic fallback

  const reply = await callLLM(messages, {
    temperature,
    maxTokens: 512, // Safe for both WhatsApp and widget (corrected from 350)
    model,
    usageContext: {
      workspaceId,
      conversationId,
      operation: "rag_response",
      metadata: {
        confidence_tier: confidenceTier,
        top_similarity: Number(topSimilarity.toFixed(4)),
      },
    },
  });

  logger.info({
    botId,
    confidenceTier,
    topSimilarity: topSimilarity.toFixed(3),
    chunksRetrieved: context.length,
  }, "[RAG] Pipeline complete");

  return { reply, context, confidenceTier, topSimilarity };
}

/**
 * pgvector cosine similarity search scoped to a bot_id.
 * Returns chunks with their similarity scores exposed.
 */
async function searchSimilarChunks(botId, queryEmbedding, topK = 5) {
  const startedAt = Date.now();

  const { data, error } = await supabase.rpc("match_embeddings", {
    query_embedding: queryEmbedding,
    match_bot_id: botId,
    match_count: topK,
  });

  recordDatabaseOperation({
    operation: "rpc.match_embeddings",
    success: !error,
    durationMs: Date.now() - startedAt,
  });

  if (error) {
    logger.error({ botId, error: error.message }, "[RAG] pgvector search error");
    return [];
  }

  return data ?? [];
}

/**
 * Builds the LLM messages array based on confidence tier.
 *
 * HIGH:   inject KB context as authoritative facts
 * MEDIUM: inject KB context with softer framing
 * NONE:   no KB context — deterministic escalation path
 */
function buildRAGMessages(params) {
  const {
    message,
    personaPrompt,
    fallbackMessage,
    context,
    confidenceTier,
    conversationHistory,
    strategyPrompt,
    workspaceGuardrails,
    conversationSummary,
  } = params;

  let systemPrompt = personaPrompt || "You are a helpful AI assistant.";

  // Workspace guardrails — injected before KB context so they take precedence
  if (workspaceGuardrails?.trim()) {
    systemPrompt += `\n\n--- IMPORTANT CONSTRAINTS ---\n${workspaceGuardrails.trim()}\n--- END CONSTRAINTS ---`;
  }

  // Conversation summary for long threads
  if (conversationSummary?.trim()) {
    systemPrompt += `\n\n--- CONVERSATION SUMMARY SO FAR ---\n${conversationSummary.trim()}\n--- END SUMMARY ---`;
  }

  // Tier-specific context injection
  if (confidenceTier === ConfidenceTier.HIGH) {
    const contextBlock = context
      .map((chunk, i) => `[${i + 1}] ${chunk.content}`)
      .join("\n\n");
    systemPrompt += `

Use the following verified business knowledge base to answer accurately.
Do NOT make up information not present below. Do NOT add speculation.

--- KNOWLEDGE BASE ---
${contextBlock}
--- END KNOWLEDGE BASE ---`;

  } else if (confidenceTier === ConfidenceTier.MEDIUM) {
    const topChunk = context[0]?.content ?? "";
    systemPrompt += `

The following partial context may be relevant — use it as a guide but frame your answer appropriately (e.g. "Based on what I know about us...").
If you cannot answer confidently from this context, say: "${fallbackMessage}"

--- PARTIAL CONTEXT ---
${topChunk}
--- END CONTEXT ---`;

  } else {
    // NO_CONTEXT — deterministic fallback, do not attempt to answer
    systemPrompt += `

You do not have specific knowledge base information for this query.
Respond with EXACTLY: "${fallbackMessage}"
Do not attempt to answer from general knowledge. Do not improvise.`;
  }

  if (strategyPrompt?.trim()) {
    systemPrompt += `\n\n--- SALES STRATEGY ---\n${strategyPrompt.trim()}\n--- END STRATEGY ---`;
  }

  systemPrompt += "\n\nKeep responses under 250 words. Be concise, warm, and solution-focused.";

  // Sanitize and trim history
  const safeHistory = (conversationHistory ?? [])
    .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_HISTORY)
    .map(m => ({ role: m.role, content: m.content.trim() }));

  return [
    { role: "system", content: systemPrompt },
    ...safeHistory,
    { role: "user", content: message.trim() },
  ];
}

export { searchSimilarChunks, buildRAGMessages };
