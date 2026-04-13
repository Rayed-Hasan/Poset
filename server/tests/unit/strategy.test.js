import { describe, it, expect } from "vitest";
import { getNextStage, getStrategyPrompt, routeStrategy } from "../../services/ai/strategy.js";

describe("Sales Stage Machine", () => {
  it("advances stage forward on matching intent", () => {
    expect(getNextStage("awareness", "product_inquiry")).toBe("interest");
    expect(getNextStage("interest", "price_check")).toBe("consideration");
    expect(getNextStage("consideration", "ready_to_buy")).toBe("intent");
  });

  it("never moves stage backwards", () => {
    expect(getNextStage("intent", "greeting")).toBe("intent");
    expect(getNextStage("consideration", "product_inquiry")).toBe("consideration");
  });

  it("holds stage on support/off_topic intent", () => {
    expect(getNextStage("interest", "support")).toBe("interest");
    expect(getNextStage("consideration", "off_topic")).toBe("consideration");
  });

  it("returns a non-empty strategy prompt for every intent", () => {
    const intents = [
      "greeting",
      "product_inquiry",
      "price_check",
      "objection",
      "ready_to_buy",
      "support",
      "off_topic",
    ];

    intents.forEach((intent) => {
      const { strategyPrompt } = routeStrategy(intent, "awareness");
      expect(typeof strategyPrompt).toBe("string");
      expect(strategyPrompt.length).toBeGreaterThan(0);
    });
  });

  it("exposes prompt lookup for explicit assertions", () => {
    const prompt = getStrategyPrompt("price_check", "consideration");
    expect(prompt).toContain("value");
  });
});
