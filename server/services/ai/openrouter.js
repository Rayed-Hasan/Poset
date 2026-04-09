// =============================================================================
// OpenRouter LLM Client
// services/ai/openrouter.js
//
// Centralized LLM call helper used by RAG, intent classification, and strategy.
// =============================================================================

import fetch from "node-fetch";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../lib/logger.js";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-4o-mini";

/**
 * Calls the OpenRouter API with the given messages array.
 *
 * @param {Array} messages        - OpenAI-format messages array
 * @param {Object} options
 * @param {string} options.model  - Model to use (default: gpt-4o-mini)
 * @param {number} options.temperature - Sampling temperature (default: 0.4)
 * @param {number} options.maxTokens  - Max tokens (default: 1024)
 * @param {boolean} options.jsonMode  - If true, request JSON output
 * @returns {Promise<string>} The AI reply text
 */
export async function callLLM(messages, options = {}) {
  const {
    model = DEFAULT_MODEL,
    temperature = 0.4,
    maxTokens = 1024,
    jsonMode = false,
  } = options;

  const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
  if (!OPENROUTER_API_KEY) {
    throw new AppError("OpenRouter API key not configured.", 500);
  }

  const body = {
    model,
    messages,
    max_tokens: maxTokens,
    temperature,
  };

  if (jsonMode) {
    body.response_format = { type: "json_object" };
  }

  let response;
  try {
    response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify(body),
    });
  } catch (networkError) {
    logger.error({ error: networkError.message }, "[OpenRouter] Network error");
    throw new AppError("Could not reach the AI service.", 502);
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "(unreadable)");
    logger.error({ status: response.status, errorBody }, "[OpenRouter] Upstream API error");

    if (response.status === 429) {
      throw new AppError("AI service is busy. Please try again.", 429);
    }
    throw new AppError(`AI service error (${response.status}).`, 502);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new AppError("Invalid response from AI service.", 502);
  }

  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new AppError("AI service returned an empty response.", 502);
  }

  return reply;
}
