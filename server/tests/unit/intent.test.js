import { describe, it, expect, vi } from "vitest";

vi.mock("../../services/ai/openrouter.js", () => ({
  callLLM: vi.fn().mockResolvedValue(
    JSON.stringify({
      intent: "price_check",
      confidence: 0.92,
      signals: ["price", "cost"],
    })
  ),
}));

import { classifyIntent } from "../../services/ai/intent.js";

describe("Intent Classifier", () => {
  it("returns a valid intent object shape", async () => {
    const result = await classifyIntent("How much does it cost?");

    expect(result).toHaveProperty("intent");
    expect(result).toHaveProperty("confidence");
    expect(
      [
        "greeting",
        "product_inquiry",
        "price_check",
        "objection",
        "ready_to_buy",
        "support",
        "off_topic",
      ]
    ).toContain(result.intent);

    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });
});
