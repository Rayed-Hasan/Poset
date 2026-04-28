import { supabaseAdmin } from "../../supabaseClient.js";
import { logger } from "../../lib/logger.js";

const DEFAULT_MODEL_PRICING = {
  prompt: 0,
  completion: 0,
};

const MODEL_PRICING_USD_PER_1M = {
  "openai/gpt-4o-mini": { prompt: 0.15, completion: 0.6 },
  "gpt-4o-mini": { prompt: 0.15, completion: 0.6 },
  "anthropic/claude-3.5-sonnet": { prompt: 3.0, completion: 15.0 },
  "claude-3.5-sonnet": { prompt: 3.0, completion: 15.0 },
};

function toSafeObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value;
}

function toNonNegativeInt(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 0;
  }

  return Math.max(0, Math.floor(numeric));
}

function resolveModelPricing(model) {
  const normalizedModel = String(model || "").toLowerCase();

  if (MODEL_PRICING_USD_PER_1M[normalizedModel]) {
    return MODEL_PRICING_USD_PER_1M[normalizedModel];
  }

  if (normalizedModel.includes("gpt-4o-mini")) {
    return MODEL_PRICING_USD_PER_1M["gpt-4o-mini"];
  }

  if (normalizedModel.includes("claude-3.5-sonnet")) {
    return MODEL_PRICING_USD_PER_1M["claude-3.5-sonnet"];
  }

  return DEFAULT_MODEL_PRICING;
}

export function extractUsageMetrics(usagePayload) {
  const safeUsage = toSafeObject(usagePayload);

  const promptTokens = toNonNegativeInt(safeUsage.prompt_tokens);
  const completionTokens = toNonNegativeInt(safeUsage.completion_tokens);
  const totalTokens = Math.max(
    toNonNegativeInt(safeUsage.total_tokens),
    promptTokens + completionTokens
  );

  return {
    promptTokens,
    completionTokens,
    totalTokens,
  };
}

export function estimateLlmCostUsd({ model, promptTokens = 0, completionTokens = 0 }) {
  const pricing = resolveModelPricing(model);

  const promptCost = (toNonNegativeInt(promptTokens) / 1_000_000) * pricing.prompt;
  const completionCost = (toNonNegativeInt(completionTokens) / 1_000_000) * pricing.completion;

  return Number((promptCost + completionCost).toFixed(6));
}

export async function recordLlmUsageEvent({
  workspaceId,
  conversationId = null,
  provider,
  model,
  operation,
  status = "success",
  promptTokens = 0,
  completionTokens = 0,
  totalTokens = 0,
  estimatedCostUsd = 0,
  metadata = {},
}) {
  if (!workspaceId) {
    return;
  }

  try {
    const payload = {
      workspace_id: workspaceId,
      conversation_id: conversationId || null,
      provider: provider || "unknown",
      model: model || "unknown",
      operation: operation || "chat_completion",
      status,
      prompt_tokens: toNonNegativeInt(promptTokens),
      completion_tokens: toNonNegativeInt(completionTokens),
      total_tokens: toNonNegativeInt(totalTokens),
      estimated_cost_usd: Number.isFinite(Number(estimatedCostUsd))
        ? Number(estimatedCostUsd)
        : 0,
      metadata: toSafeObject(metadata),
      created_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from("llm_usage_events").insert(payload);

    if (error) {
      logger.warn(
        {
          workspaceId,
          provider: payload.provider,
          operation: payload.operation,
          error: error.message,
        },
        "[llm-usage] Failed to persist LLM usage event"
      );
    }
  } catch (error) {
    logger.warn(
      {
        workspaceId,
        provider,
        operation,
        error: error.message,
      },
      "[llm-usage] Unexpected error while persisting LLM usage"
    );
  }
}
