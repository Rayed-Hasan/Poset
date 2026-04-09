// =============================================================================
// Unit Tests - Automation Evaluation Service
// server/tests/unit/services/automation.evaluationService.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: {
    from: vi.fn(),
  },
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import {
  evaluateCondition,
  evaluateRule,
  evaluateAndCollectActions,
} from "../../../services/automation/evaluationService.js";

function rulesChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue(result),
  };
}

describe("evaluateCondition", () => {
  it("handles equality operators", () => {
    expect(evaluateCondition({ field: "status", operator: "eq", value: "new" }, { status: "new" })).toBe(
      true
    );
    expect(evaluateCondition({ field: "status", operator: "neq", value: "new" }, { status: "hot" })).toBe(
      true
    );
  });

  it("handles numeric comparisons", () => {
    const ctx = { score: 75 };
    expect(evaluateCondition({ field: "score", operator: "gt", value: 70 }, ctx)).toBe(true);
    expect(evaluateCondition({ field: "score", operator: "gte", value: 75 }, ctx)).toBe(true);
    expect(evaluateCondition({ field: "score", operator: "lt", value: 80 }, ctx)).toBe(true);
    expect(evaluateCondition({ field: "score", operator: "lte", value: 75 }, ctx)).toBe(true);
  });

  it("handles contains and in operators", () => {
    expect(
      evaluateCondition(
        { field: "message", operator: "contains", value: "pricing" },
        { message: "Need PRICING details" }
      )
    ).toBe(true);

    expect(evaluateCondition({ field: "intent", operator: "in", value: ["pricing", "demo"] }, { intent: "demo" })).toBe(
      true
    );
  });

  it("returns false for invalid conditions", () => {
    expect(evaluateCondition({ field: "x", operator: "unknown", value: 1 }, { x: 1 })).toBe(false);
    expect(evaluateCondition({ field: "x" }, { x: 1 })).toBe(false);
  });
});

describe("evaluateRule", () => {
  const context = { score: 90, intent: "ready_to_buy", status: "new" };

  it("uses AND logic by default", () => {
    const result = evaluateRule(
      {
        conditions: [
          { field: "score", operator: "gte", value: 80 },
          { field: "intent", operator: "eq", value: "ready_to_buy" },
        ],
      },
      context
    );

    expect(result).toBe(true);
  });

  it("supports OR logic", () => {
    const result = evaluateRule(
      {
        logic: "or",
        conditions: [
          { field: "status", operator: "eq", value: "lost" },
          { field: "intent", operator: "eq", value: "ready_to_buy" },
        ],
      },
      context
    );

    expect(result).toBe(true);
  });

  it("returns false when no conditions", () => {
    expect(evaluateRule({ conditions: [] }, context)).toBe(false);
  });
});

describe("evaluateAndCollectActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates required input params", async () => {
    await expect(
      evaluateAndCollectActions({ workspaceId: "", botId: "bot-1", triggerType: "message_received", context: {} })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("throws AppError when rules query fails", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({ data: null, error: { message: "query failed" } })
    );

    await expect(
      evaluateAndCollectActions({
        workspaceId: "ws-1",
        botId: "bot-1",
        triggerType: "message_received",
        context: { score: 50 },
      })
    ).rejects.toMatchObject({ statusCode: 500 });
  });

  it("returns only actions for matched active rules", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: [
          {
            id: "rule-1",
            condition: {
              logic: "and",
              conditions: [{ field: "score", operator: "gte", value: 70 }],
            },
            action_type: "send_template",
            action_config: { template: "hot_lead_followup" },
          },
          {
            id: "rule-2",
            condition: {
              logic: "and",
              conditions: [{ field: "intent", operator: "eq", value: "complaint" }],
            },
            action_type: "handoff_human",
            action_config: {},
          },
        ],
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "message_received",
      context: { score: 85, intent: "ready_to_buy" },
    });

    expect(result).toEqual([
      {
        ruleId: "rule-1",
        actionType: "send_template",
        actionConfig: { template: "hot_lead_followup" },
      },
    ]);
  });
});
