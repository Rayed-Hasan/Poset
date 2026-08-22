// =============================================================================
// Multi-Provider LLM Client with Fallback Chain
// services/ai/openrouter.js
//
// Provider priority: OpenRouter → OpenAI Direct → Anthropic Direct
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
const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

const DEFAULT_MODEL = "gpt-4o-mini";
const ANTHROPIC_DEFAULT_MODEL = "claude-3-5-sonnet-20241022";

/**
 * Provider configurations in priority order
 */
function getProviderConfigs() {
  const configs = [];

  // 1. OpenRouter (primary - supports all models)
  if (process.env.OPENROUTER_API_KEY) {
    configs.push({
      name: "openrouter",
      apiUrl: OPENROUTER_API_URL,
      apiKey: process.env.OPENROUTER_API_KEY,
      defaultModel: DEFAULT_MODEL,
      supportsModels: ["openai/*", "gpt-4o*", "gpt-4*", "gpt-3.5*", "anthropic/*", "claude-*", "google/*", "meta/*", "mistral/*"],
      normalizeModel: (model) => model || DEFAULT_MODEL,
      formatRequest: (model, messages, opts) => ({
        model: model || DEFAULT_MODEL,
        messages,
        max_tokens: opts.maxTokens,
        temperature: opts.temperature,
        ...(opts.jsonMode && { response_format: { type: "json_object" } }),
      }),
      parseResponse: (data) => data?.choices?.[0]?.message?.content?.trim(),
      getUsage: (data) => extractUsageMetrics(data?.usage),
    });
  }

  // 2. OpenAI Direct (fallback for OpenAI models)
  if (process.env.OPENAI_API_KEY) {
    configs.push({
      name: "openai",
      apiUrl: OPENAI_API_URL,
      apiKey: process.env.OPENAI_API_KEY,
      defaultModel: DEFAULT_MODEL.replace("openai/", ""),
      supportsModels: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"],
      normalizeModel: (model) => (model || DEFAULT_MODEL).replace(/^openai\//, ""),
      formatRequest: (model, messages, opts) => ({
        model: model || DEFAULT_MODEL.replace("openai/", ""),
        messages,
        max_tokens: opts.maxTokens,
        temperature: opts.temperature,
        ...(opts.jsonMode && { response_format: { type: "json_object" } }),
      }),
      parseResponse: (data) => data?.choices?.[0]?.message?.content?.trim(),
      getUsage: (data) => extractUsageMetrics(data?.usage),
    });
  }

  // 3. Anthropic Direct (fallback for Claude models)
  if (process.env.ANTHROPIC_API_KEY) {
    configs.push({
      name: "anthropic",
      apiUrl: ANTHROPIC_API_URL,
      apiKey: process.env.ANTHROPIC_API_KEY,
      defaultModel: ANTHROPIC_DEFAULT_MODEL,
      supportsModels: ["claude-3-5-sonnet", "claude-3-5-haiku", "claude-3-opus", "claude-3-sonnet"],
      normalizeModel: (model) => {
        // Map OpenRouter model names to Anthropic model names
        const modelMap = {
          "anthropic/claude-3.5-sonnet": "claude-3-5-sonnet-20241022",
          "anthropic/claude-3.5-haiku": "claude-3-5-haiku-20241022",
          "anthropic/claude-3-opus": "claude-3-opus-20240229",
          "anthropic/claude-3-sonnet": "claude-3-sonnet-20240229",
        };
        return modelMap[model] || model || ANTHROPIC_DEFAULT_MODEL;
      },
      formatRequest: (model, messages, opts) => {
        // Convert OpenAI format to Anthropic format
        const systemMessage = messages.find(m => m.role === "system");
        const userMessages = messages.filter(m => m.role !== "system");
        
        return {
          model: model || ANTHROPIC_DEFAULT_MODEL,
          max_tokens: opts.maxTokens,
          temperature: opts.temperature,
          system: systemMessage?.content || "",
          messages: userMessages.map(m => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.content,
          })),
        };
      },
      parseResponse: (data) => data?.content?.[0]?.text?.trim(),
      getUsage: (data) => ({
        promptTokens: data?.usage?.input_tokens || 0,
        completionTokens: data?.usage?.output_tokens || 0,
        totalTokens: (data?.usage?.input_tokens || 0) + (data?.usage?.output_tokens || 0),
      }),
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.ANTHROPIC_API_KEY}`,
        "anthropic-version": "2023-06-01",
      },
    });
  }

  return configs;
}

/**
 * Resolves which model to use for conversational AI.
 * All plans currently use GPT-4o-mini for sustainable unit economics.
 */
export function resolveModel(_plan) {
  return DEFAULT_MODEL;
}

/**
 * Check if a model is supported by a provider
 */
function isModelSupported(provider, model) {
  if (!provider.supportsModels || provider.supportsModels.length === 0) return true;
  
  return provider.supportsModels.some(supported => {
    if (supported.endsWith("*")) {
      const prefix = supported.slice(0, -1);
      return model.startsWith(prefix) || model.includes(prefix) || (prefix.endsWith("/") && model.includes(prefix.slice(0, -1)));
    }
    return model === supported || model.includes(supported);
  });
}

/**
 * Attempt a single provider call with full error handling
 */
async function callProvider(provider, messages, options, usageContext) {
  const {
    model = provider.defaultModel,
    temperature = 0.4,
    maxTokens = 1024,
    jsonMode = false,
  } = options;

  const normalizedModel = provider.normalizeModel(model);

  // Check if provider supports this model
  if (!isModelSupported(provider, normalizedModel)) {
    throw new AppError(
      `Model ${normalizedModel} not supported by ${provider.name}`,
      400,
      "MODEL_NOT_SUPPORTED"
    );
  }

  const startedAt = Date.now();
  const requestBody = provider.formatRequest(normalizedModel, messages, { temperature, maxTokens, jsonMode });
  const headers = provider.headers || {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${provider.apiKey}`,
  };

  const persistUsage = async ({ status, promptTokens = 0, completionTokens = 0, totalTokens = 0, metadata = {} }) => {
    await recordLlmUsageEvent({
      workspaceId: usageContext.workspaceId,
      conversationId: usageContext.conversationId,
      provider: provider.name,
      model: normalizedModel,
      operation: usageContext.operation,
      status,
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostUsd: estimateLlmCostUsd({
        model: normalizedModel,
        promptTokens,
        completionTokens,
      }),
      metadata: { ...usageContext.metadata, ...metadata },
    });
  };

  let response;
  try {
    response = await fetch(provider.apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(requestBody),
    });
  } catch (networkError) {
    await persistUsage({
      status: "network_error",
      metadata: { error: networkError.message },
    });
    recordAiCall({ provider: provider.name, operation: usageContext.operation, success: false, status: "network_error", durationMs: Date.now() - startedAt });
    throw new AppError(`Network error calling ${provider.name}: ${networkError.message}`, 502);
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "(unreadable)");
    await persistUsage({
      status: `http_${response.status}`,
      metadata: { http_status: response.status, error: errorBody },
    });
    recordAiCall({ provider: provider.name, operation: usageContext.operation, success: false, status: String(response.status), durationMs: Date.now() - startedAt });
    
    // Special handling for rate limits
    if (response.status === 429) {
      throw new AppError(`${provider.name} rate limited`, 429, "RATE_LIMITED");
    }
    if (response.status === 401) {
      throw new AppError(`${provider.name} authentication failed`, 401, "AUTH_FAILED");
    }
    throw new AppError(`${provider.name} API error (${response.status}): ${errorBody}`, 502);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    await persistUsage({ status: "invalid_response", metadata: { http_status: response.status } });
    recordAiCall({ provider: provider.name, operation: usageContext.operation, success: false, status: "invalid_response", durationMs: Date.now() - startedAt });
    throw new AppError(`Invalid JSON response from ${provider.name}`, 502);
  }

  const reply = provider.parseResponse(data);
  if (!reply) {
    const usage = provider.getUsage(data);
    await persistUsage({
      status: "empty_response",
      promptTokens: usage.promptTokens,
      completionTokens: usage.completionTokens,
      totalTokens: usage.totalTokens,
      metadata: { http_status: response.status },
    });
    recordAiCall({ provider: provider.name, operation: usageContext.operation, success: false, status: "empty_response", durationMs: Date.now() - startedAt });
    throw new AppError(`${provider.name} returned empty response`, 502);
  }

  const usage = provider.getUsage(data);
  await persistUsage({
    status: "success",
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
    totalTokens: usage.totalTokens,
    metadata: { http_status: response.status, response_id: data?.id || null },
  });

  recordAiCall({
    provider: provider.name,
    operation: usageContext.operation,
    success: true,
    status: String(response.status),
    durationMs: Date.now() - startedAt,
  });

  return { reply, provider: provider.name, model: normalizedModel, usage };
}

/**
 * Calls LLM with automatic fallback across providers.
 *
 * @param {Array} messages - OpenAI-format messages array
 * @param {Object} options
 * @param {string} options.model - Model to use
 * @param {number} options.temperature - Sampling temperature
 * @param {number} options.maxTokens - Max tokens
 * @param {boolean} options.jsonMode - Request JSON output
 * @param {Object} options.usageContext - Usage tracking context
 * @returns {Promise<{reply, provider, model, usage}>}
 */
export async function callLLM(messages, options = {}) {
  const providers = getProviderConfigs();
  
  if (providers.length === 0) {
    throw new AppError(
      "No AI provider configured. Set OPENROUTER_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY.",
      500,
      "NO_PROVIDER_CONFIGURED"
    );
  }

  const usageContext = {
    workspaceId: options.usageContext?.workspaceId || options.workspaceId || null,
    conversationId: options.usageContext?.conversationId || options.conversationId || null,
    operation: options.usageContext?.operation || options.operation || "chat_completion",
    metadata: options.usageContext?.metadata || {},
  };

  const requestedModel = options.model || providers[0].defaultModel;

  // Filter providers that support the requested model
  const eligibleProviders = providers.filter(p => isModelSupported(p, requestedModel));
  
  if (eligibleProviders.length === 0) {
    throw new AppError(
      `No provider supports model: ${requestedModel}`,
      400,
      "NO_PROVIDER_FOR_MODEL"
    );
  }

  let lastError;
  
  // Try each eligible provider in order
  for (const provider of eligibleProviders) {
    try {
      logger.info({ provider: provider.name, model: requestedModel, operation: usageContext.operation }, "[LLM] Attempting call");
      
      const result = await callProvider(provider, messages, { ...options, model: requestedModel }, usageContext);
      
      logger.info({ provider: provider.name, model: result.model, operation: usageContext.operation }, "[LLM] Call succeeded");
      return result.reply; // Return just the reply for backward compatibility
      
    } catch (err) {
      lastError = err;
      logger.warn({ provider: provider.name, error: err.message, code: err.code }, "[LLM] Provider failed, trying next");
      
      // Don't fallback on client errors (4xx) except rate limits
      if (err.statusCode >= 400 && err.statusCode < 500 && err.statusCode !== 429) {
        throw err;
      }
      
      // Continue to next provider for 5xx, 429, network errors
      continue;
    }
  }

  // All providers failed
  logger.error({ error: lastError?.message, operation: usageContext.operation }, "[LLM] All providers failed");
  throw lastError || new AppError("All AI providers failed", 502, "ALL_PROVIDERS_FAILED");
}

/**
 * Call LLM with explicit provider selection (for testing/specific use cases)
 */
export async function callLLMWithProvider(providerName, messages, options = {}) {
  const providers = getProviderConfigs().filter(p => p.name === providerName);
  
  if (providers.length === 0) {
    throw new AppError(`Provider ${providerName} not configured`, 400, "PROVIDER_NOT_CONFIGURED");
  }
  
  const usageContext = {
    workspaceId: options.usageContext?.workspaceId || options.workspaceId || null,
    conversationId: options.usageContext?.conversationId || options.conversationId || null,
    operation: options.usageContext?.operation || options.operation || "chat_completion",
    metadata: options.usageContext?.metadata || {},
  };
  
  return callProvider(providers[0], messages, options, usageContext);
}

export { getProviderConfigs };