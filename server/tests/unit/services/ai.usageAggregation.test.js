import { describe, expect, it, vi } from "vitest";

import { supabaseAdmin } from "../../../supabaseClient.js";
import { getWorkspaceLlmUsageSummary } from "../../../services/ai/usageAggregation.js";

function usageChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue(result),
  };
}

describe("usageAggregation", () => {
  it("aggregates usage by provider and model", async () => {
    const rows = [
      {
        provider: "openai",
        model: "gpt-4",
        operation: "chat_completion",
        status: "success",
        prompt_tokens: 10,
        completion_tokens: 20,
        total_tokens: 30,
        estimated_cost_usd: 0.003,
        created_at: "2024-05-01T00:00:00.000Z",
      },
      {
        provider: "openai",
        model: "gpt-4",
        operation: "chat_completion",
        status: "failed",
        prompt_tokens: 5,
        completion_tokens: 0,
        total_tokens: 5,
        estimated_cost_usd: 0.0,
        created_at: "2024-05-01T01:00:00.000Z",
      },
    ];

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(usageChain({ data: rows, error: null }))
      .mockReturnValueOnce(usageChain({ data: [], error: null }));

    const result = await getWorkspaceLlmUsageSummary({
      workspaceId: "ws-1",
      rangeDays: 7,
    });

    expect(result.totals.requests).toBe(2);
    expect(result.totals.success).toBe(1);
    expect(result.totals.failed).toBe(1);
    expect(result.by_provider[0]).toEqual(
      expect.objectContaining({ key: "openai", requests: 2 })
    );
    expect(result.by_model[0]).toEqual(
      expect.objectContaining({ key: "gpt-4", requests: 2 })
    );
    expect(result.daily.length).toBeGreaterThan(0);
  });
});
