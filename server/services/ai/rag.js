// =============================================================================
// RAG Retrieval — pgvector similarity search + prompt builder
// services/ai/rag.js
//
// Embeds the user query, searches pgvector for top-k chunks, and builds
// the LLM messages array with retrieved context.
// =============================================================================

import { supabase } from "../../supabaseClient.js";
import { embedText } from "../embedding/embedder.js";
import { callLLM } from "./openrouter.js";
import { logger } from "../../lib/logger.js";
import { recordDatabaseOperation } from "../../lib/metrics.js";

const TOP_K = 5;            // Number of similar chunks to retrieve
const MAX_HISTORY = 20;     // Max conversation history messages (10 exchanges)

/**
 * Full RAG pipeline: embed query → pgvector search → build prompt → LLM call.
 *
 * @param {Object} params
 * @param {string} params.message             - User's current message
 * @param {string} params.botId               - Bot ID to scope the search
 * @param {string} params.personaPrompt       - Bot's persona system prompt
 * @param {string} params.fallbackMessage     - Fallback when no context found
 * @param {Array}  params.conversationHistory - Prior messages [{role, content}]
 * @param {string} params.strategyPrompt      - Optional sales strategy suffix
 * @returns {Promise<{reply: string, context: Array}>}
 */
export async function ragQuery(params) {
  const {
    message,
    botId,
    personaPrompt,
    fallbackMessage,
    conversationHistory = [],
    strategyPrompt = "",
  } = params;

  // 1. Embed the user's message
  let queryEmbedding;
  try {
    queryEmbedding = await embedText(message);
  } catch (err) {
    logger.error({
      botId,
      error: err.message,
      stack: err.stack
    }, "[RAG] Embedding failed, falling back to no-context");
    queryEmbedding = null;
  }

  // 2. Search pgvector for similar chunks (if embedding succeeded)
  let context = [];
  if (queryEmbedding) {
    context = await searchSimilarChunks(botId, queryEmbedding, TOP_K);
  }

  // 3. Build the messages array
  const messages = buildRAGMessages({
    message,
    personaPrompt,
    fallbackMessage,
    context,
    conversationHistory,
    strategyPrompt,
  });

  // 4. Call LLM
  const reply = await callLLM(messages, {
    temperature: 0.4,
    maxTokens: 1024,
  });

  return { reply, context };
}

/**
 * Searches pgvector for the top-k most similar chunks to the query embedding.
 *
 * Uses cosine similarity via the <=> operator.
 * Scoped to a specific bot_id for multi-tenant isolation.
 *
 * @param {string} botId
 * @param {number[]} queryEmbedding - 1536-dimension vector
 * @param {number} topK
 * @returns {Promise<Array<{content: string, similarity: number, metadata: Object}>>}
 */
async function searchSimilarChunks(botId, queryEmbedding, topK = 5) {
  // Using Supabase RPC for vector similarity search
  // This calls a Postgres function we'll create, or we use raw SQL
  const startedAt = Date.now();

  const { data, error } = await supabase.rpc("match_embeddings", {
    query_embedding: queryEmbedding,
    match_bot_id: botId,
    match_count: topK,
  });

  if (error) {
    recordDatabaseOperation({
      operation: "rpc.match_embeddings",
      success: false,
      durationMs: Date.now() - startedAt,
    });

    logger.error({
      botId,
      error: error.message
    }, "[RAG] pgvector search error");
    // Don't fail — just return empty context (bot will use fallback)
    return [];
  }

  recordDatabaseOperation({
    operation: "rpc.match_embeddings",
    success: true,
    durationMs: Date.now() - startedAt,
  });

  return data ?? [];
}

/**
 * Builds the OpenAI messages array with RAG context injected.
 */
function buildRAGMessages(params) {
  const {
    message,
    personaPrompt,
    fallbackMessage,
    context,
    conversationHistory,
    strategyPrompt,
  } = params;

  // Format retrieved context into a readable block
  const contextBlock = context.length > 0
    ? context
        .map((chunk, i) => `[${i + 1}] ${chunk.content}`)
        .join("\n\n")
    : "";

  // Build system prompt
  let systemPrompt = personaPrompt || "You are a helpful AI assistant.";

  if (contextBlock) {
    systemPrompt += `

Use the following verified knowledge base to answer the customer's question accurately.
If the answer is not in the knowledge base, say: "${fallbackMessage || "I'll connect you with a team member."}"
Do NOT make up information that isn't in the knowledge base.

--- KNOWLEDGE BASE ---
${contextBlock}
--- END KNOWLEDGE BASE ---`;
  } else {
    systemPrompt += `

You don't have specific knowledge base context for this query.
If you cannot answer confidently, say: "${fallbackMessage || "I'll connect you with a team member."}"`;
  }

  // Append sales strategy if provided
  if (strategyPrompt) {
    systemPrompt += `

--- SALES STRATEGY ---
${strategyPrompt}
--- END STRATEGY ---`;
  }

  systemPrompt += "\n\nKeep responses concise, empathetic, and solution-focused.";

  // Sanitize conversation history
  const safeHistory = (conversationHistory || [])
    .filter(
      (m) =>
        m &&
        typeof m === "object" &&
        ["user", "assistant"].includes(m.role) &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.content.trim() }));

  return [
    { role: "system", content: systemPrompt },
    ...safeHistory,
    { role: "user", content: message.trim() },
  ];
}

export { searchSimilarChunks, buildRAGMessages };
