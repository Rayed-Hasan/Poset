// =============================================================================
// Embedding Generator — OpenAI text-embedding-3-small
// services/embedding/embedder.js
//
// Generates 1536-dimension embeddings for text chunks and queries.
// Includes Redis-backed caching for repeated text inputs.
// =============================================================================

import crypto from "crypto";
import fetch from "node-fetch";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../lib/logger.js";
import { recordAiCall } from "../../lib/metrics.js";
import { getCachedEmbedding, cacheEmbedding } from "../../lib/cache.js";

const OPENAI_EMBEDDING_URL = "https://api.openai.com/v1/embeddings";
const EMBEDDING_MODEL = "text-embedding-3-small";

/**
 * Generates an embedding vector for a single text string.
 *
 * @param {string} text - Text to embed
 * @returns {Promise<number[]>} 1536-dimension float array
 */
export async function embedText(text) {
  const results = await embedBatch([text]);
  return results[0];
}

/**
 * Generates embeddings for multiple texts in a single API call.
 * OpenAI supports batch embedding — more efficient than individual calls.
 *
 * @param {string[]} texts - Array of texts to embed
 * @returns {Promise<number[][]>} Array of 1536-dimension vectors
 */
export async function embedBatch(texts) {
  // Use OpenRouter API key which supports OpenAI-compatible embedding endpoint
  // OR use a dedicated OPENAI_API_KEY if available
  const apiKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new AppError("No API key configured for embeddings.", 500);
  }

  // Determine the correct endpoint
  // If using OpenRouter, use their embedding endpoint; otherwise OpenAI directly
  const isOpenRouter = !process.env.OPENAI_API_KEY;
  const url = isOpenRouter
    ? "https://openrouter.ai/api/v1/embeddings"
    : OPENAI_EMBEDDING_URL;
  const providerName = isOpenRouter ? "openrouter" : "openai";

  if (!texts || texts.length === 0) {
    return [];
  }

  // Clean inputs — embedding API rejects empty strings
  const cleanTexts = texts.map((t) =>
    (t || "").replace(/\n/g, " ").trim()
  ).filter((t) => t.length > 0);

  if (cleanTexts.length === 0) {
    return [];
  }

  // --- Cache layer: check for cached embeddings ---
  const hashes = cleanTexts.map((t) =>
    crypto.createHash("sha256").update(t, "utf8").digest("hex")
  );

  const results = new Array(cleanTexts.length).fill(null);
  const uncachedIndices = [];

  for (let i = 0; i < cleanTexts.length; i++) {
    const cached = await getCachedEmbedding(hashes[i]);
    if (cached) {
      results[i] = cached;
    } else {
      uncachedIndices.push(i);
    }
  }

  // All embeddings already cached — skip API call
  if (uncachedIndices.length === 0) {
    return results;
  }

  const textsToEmbed = uncachedIndices.map((i) => cleanTexts[i]);

  let response;
  const startedAt = Date.now();
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        input: textsToEmbed,
        model: EMBEDDING_MODEL,
      }),
    });
  } catch (networkError) {
    recordAiCall({
      provider: providerName,
      operation: "embedding",
      success: false,
      status: "network_error",
      durationMs: Date.now() - startedAt,
    });

    logger.error({ error: networkError.message }, "[Embedder] Network error");
    throw new AppError("Could not reach embedding service.", 502);
  }

  if (!response.ok) {
    recordAiCall({
      provider: providerName,
      operation: "embedding",
      success: false,
      status: String(response.status),
      durationMs: Date.now() - startedAt,
    });

    const errorBody = await response.text().catch(() => "(unreadable)");
    logger.error({ status: response.status, errorBody }, "[Embedder] Upstream API error");
    throw new AppError(`Embedding service error (${response.status}).`, 502);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    recordAiCall({
      provider: providerName,
      operation: "embedding",
      success: false,
      status: "invalid_response",
      durationMs: Date.now() - startedAt,
    });

    throw new AppError("Invalid response from embedding service.", 502);
  }

  if (!data?.data || !Array.isArray(data.data)) {
    recordAiCall({
      provider: providerName,
      operation: "embedding",
      success: false,
      status: "unexpected_format",
      durationMs: Date.now() - startedAt,
    });

    throw new AppError("Embedding service returned unexpected format.", 502);
  }

  recordAiCall({
    provider: providerName,
    operation: "embedding",
    success: true,
    status: String(response.status),
    durationMs: Date.now() - startedAt,
  });

  // Sort by index to ensure order matches input
  const sorted = data.data.sort((a, b) => a.index - b.index);
  const freshEmbeddings = sorted.map((item) => item.embedding);

  // Cache fresh embeddings and merge into results
  for (let j = 0; j < uncachedIndices.length; j++) {
    const originalIdx = uncachedIndices[j];
    results[originalIdx] = freshEmbeddings[j];
    // Fire-and-forget cache write
    cacheEmbedding(hashes[originalIdx], freshEmbeddings[j]).catch(() => {});
  }

  return results;
}
