// =============================================================================
// OpenRouter LLM Client
// services/ai/openrouter.js
//
// Centralized LLM call helper used by RAG, intent classification, and strategy.
// =============================================================================

import fetch from "node-fetch";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../lib/logger.js";
import { recordAiCall } from "../../lib/metrics.js";
import {
  estimateLlmCostUsd,
  extractUsageMetrics,
  recordLlmUsageEvent,
} from "./usageTracker.js";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";
const DEFAULT_OPENROUTER_MODEL = "openai/gpt-4o-mini";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

// Conversation model routing
// Financial model correction: keep all conversational traffic on GPT-4o-mini
const MODELS = {
  default: "openai/gpt-4o-mini",
};

/**
 * Resolves which model to use for conversational AI.
 * All plans currently use GPT-4o-mini for sustainable unit economics.
 *
 * @param {string} plan - workspace plan ('starter' | 'growth' | 'scale')
 * @returns {string} - model string for OpenRouter
 */
export function resolveModel(_plan) {
  return MODELS.default;
}

function resolveProviderConfig() {
  const openrouterApiKey = process.env.OPENROUTER_API_KEY;
  if (openrouterApiKey) {
    return {
      name: "openrouter",
      apiUrl: OPENROUTER_API_URL,
      apiKey: openrouterApiKey,
      defaultModel: DEFAULT_OPENROUTER_MODEL,
      normalizeModel: (model) => model || DEFAULT_OPENROUTER_MODEL,
    };
  }

  const openaiApiKey = process.env.OPENAI_API_KEY;
  if (openaiApiKey) {
    return {
      name: "openai",
      apiUrl: OPENAI_API_URL,
      apiKey: openaiApiKey,
      defaultModel: DEFAULT_OPENAI_MODEL,
      normalizeModel: (model) => (model || DEFAULT_OPENAI_MODEL).replace(/^openai\//, ""),
    };
  }

  return null;
}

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
  const provider = resolveProviderConfig();
  const usageContext =
    options.usageContext && typeof options.usageContext === "object" ? options.usageContext : {};

  const usageWorkspaceId =
    usageContext.workspaceId || usageContext.workspace_id || options.workspaceId || null;
  const usageConversationId =
    usageContext.conversationId || usageContext.conversation_id || options.conversationId || null;
  const usageOperation = usageContext.operation || options.operation || "chat_completion";
  const usageMetadata =
    usageContext.metadata && typeof usageContext.metadata === "object" ? usageContext.metadata : {};

  const persistUsage = async ({
    status,
    model,
    promptTokens = 0,
    completionTokens = 0,
    totalTokens = 0,
    metadata = {},
  }) => {
    await recordLlmUsageEvent({
      workspaceId: usageWorkspaceId,
      conversationId: usageConversationId,
      provider: provider?.name || "unknown",
      model: model || provider?.defaultModel || "unknown",
      operation: usageOperation,
      status,
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostUsd: estimateLlmCostUsd({
        model: model || provider?.defaultModel || "unknown",
        promptTokens,
        completionTokens,
      }),
      metadata: {
        ...usageMetadata,
        ...metadata,
      },
    });
  };

  if (!provider) {
    await persistUsage({
      status: "provider_not_configured",
      model: options.model,
      metadata: {
        reason: "missing_api_key",
      },
    });

    throw new AppError("AI API key not configured. Set OPENAI_API_KEY or OPENROUTER_API_KEY.", 500);
  }

  const startedAt = Date.now();

  const {
    model = provider.defaultModel,
    temperature = 0.4,
    maxTokens = 1024,
    jsonMode = false,
  } = options;

  const normalizedModel = provider.normalizeModel(model);

  // OpenAI direct API does not accept cross-provider model IDs like anthropic/*.
  if (provider.name === "openai" && normalizedModel.includes("/")) {
    await persistUsage({
      status: "model_provider_mismatch",
      model: normalizedModel,
    });

    throw new AppError(
      "Model/provider mismatch. Configure OPENROUTER_API_KEY to use non-OpenAI models (e.g., anthropic/claude-3.5-sonnet).",
      500,
      "MODEL_PROVIDER_MISMATCH"
    );
  }

  const body = {
    model: normalizedModel,
    messages,
    max_tokens: maxTokens,
    temperature,
  };

  if (jsonMode) {
    body.response_format = { type: "json_object" };
  }

  let response;
  try {
    response = await fetch(provider.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify(body),
    });
  } catch (networkError) {
    await persistUsage({
      status: "network_error",
      model: normalizedModel,
      metadata: {
        error: networkError.message,
      },
    });

    recordAiCall({
      provider: provider.name,
      operation: "chat_completion",
      success: false,
      status: "network_error",
      durationMs: Date.now() - startedAt,
    });

    logger.error({ provider: provider.name, error: networkError.message }, "[LLM] Network error");
    throw new AppError("Could not reach the AI service.", 502);
  }

  if (!response.ok) {
    await persistUsage({
      status: `http_${response.status}`,
      model: normalizedModel,
      metadata: {
        http_status: response.status,
      },
    });

    recordAiCall({
      provider: provider.name,
      operation: "chat_completion",
      success: false,
      status: String(response.status),
      durationMs: Date.now() - startedAt,
    });

    const errorBody = await response.text().catch(() => "(unreadable)");
    logger.error(
      { provider: provider.name, status: response.status, errorBody },
      "[LLM] Upstream API error"
    );

    if (response.status === 429) {
      throw new AppError("AI service is busy. Please try again.", 429);
    }
    throw new AppError(`AI service error (${response.status}).`, 502);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    await persistUsage({
      status: "invalid_response",
      model: normalizedModel,
      metadata: {
        http_status: response.status,
      },
    });

    recordAiCall({
      provider: provider.name,
      operation: "chat_completion",
      success: false,
      status: "invalid_response",
      durationMs: Date.now() - startedAt,
    });

    throw new AppError("Invalid response from AI service.", 502);
  }

  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    const usage = extractUsageMetrics(data?.usage);

    await persistUsage({
      status: "empty_response",
      model: normalizedModel,
      promptTokens: usage.promptTokens,
      completionTokens: usage.completionTokens,
      totalTokens: usage.totalTokens,
      metadata: {
        http_status: response.status,
      },
    });

    recordAiCall({
      provider: provider.name,
      operation: "chat_completion",
      success: false,
      status: "empty_response",
      durationMs: Date.now() - startedAt,
    });

    throw new AppError("AI service returned an empty response.", 502);
  }

  const usage = extractUsageMetrics(data?.usage);

  await persistUsage({
    status: "success",
    model: normalizedModel,
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
    totalTokens: usage.totalTokens,
    metadata: {
      http_status: response.status,
      response_id: data?.id || null,
    },
  });

  recordAiCall({
    provider: provider.name,
    operation: "chat_completion",
    success: true,
    status: String(response.status),
    durationMs: Date.now() - startedAt,
  });

  return reply;
}
