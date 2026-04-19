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
    expect(evaluateCondition({ field: "score", operator: "lt", value: 70 }, ctx)).toBe(false);
    expect(evaluateCondition({ field: "score", operator: "lte", value: 75 }, ctx)).toBe(true);
  });

  it("handles contains and in operators", () => {
    expect(
      evaluateCondition(
        { field: "message", operator: "contains", value: "pricing" },
        { message: "Need PRICING details" }
      )
    ).toBe(true);

    expect(
      evaluateCondition(
        { field: "message", operator: "contains", value: "refund" },
        { message: "Need PRICING details" }
      )
    ).toBe(false);

    expect(evaluateCondition({ field: "missing", operator: "contains", value: undefined }, {})).toBe(true);

    expect(evaluateCondition({ field: "intent", operator: "in", value: ["pricing", "demo"] }, { intent: "demo" })).toBe(
      true
    );

    expect(evaluateCondition({ field: "intent", operator: "in", value: ["pricing", "demo"] }, { intent: "support" })).toBe(
      false
    );
    expect(evaluateCondition({ field: "intent", operator: "in", value: "pricing" }, { intent: "pricing" })).toBe(false);
    expect(evaluateCondition({ field: "intent", operator: "in", value: undefined }, { intent: "pricing" })).toBe(false);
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

  it("returns false when conditions payload is not an array", () => {
    expect(evaluateRule({ logic: "and", conditions: null }, context)).toBe(false);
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

  it("evaluates workflow DAG and returns action nodes on matched branches", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: [
          {
            id: "rule-dag",
            condition: {
              logic: "and",
              conditions: [{ field: "score", operator: "gte", value: 100 }],
            },
            action_type: "slack",
            action_config: {
              workflow_graph: {
                version: 1,
                nodes: [
                  {
                    id: "trigger-1",
                    data: { nodeRole: "trigger", triggerType: "onNewMessage" },
                  },
                  {
                    id: "cond-1",
                    data: {
                      nodeRole: "condition",
                      condition: { field: "lead_score", operator: "gte", value: 70 },
                    },
                  },
                  {
                    id: "action-slack",
                    data: {
                      nodeRole: "action",
                      actionType: "slack",
                      actionConfig: { webhook_url: "https://hooks.slack.com/services/x" },
                    },
                  },
                  {
                    id: "action-email",
                    data: {
                      nodeRole: "action",
                      actionType: "email",
                      actionConfig: { to: "ops@velora.ai" },
                    },
                  },
                ],
                edges: [
                  { source: "trigger-1", target: "cond-1" },
                  { source: "cond-1", target: "action-slack" },
                  { source: "cond-1", target: "action-email" },
                ],
              },
            },
          },
        ],
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "onNewMessage",
      context: { lead_score: 84 },
    });

    expect(result).toEqual([
      {
        ruleId: "rule-dag",
        actionType: "slack",
        actionConfig: { webhook_url: "https://hooks.slack.com/services/x" },
        graphNodeId: "action-slack",
      },
      {
        ruleId: "rule-dag",
        actionType: "email",
        actionConfig: { to: "ops@velora.ai" },
        graphNodeId: "action-email",
      },
    ]);
  });

  it("returns no DAG actions when graph condition branch does not match", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: [
          {
            id: "rule-dag-no-match",
            condition: {
              logic: "and",
              conditions: [{ field: "score", operator: "gte", value: 10 }],
            },
            action_type: "slack",
            action_config: {
              workflow_graph: {
                version: 1,
                nodes: [
                  {
                    id: "trigger-1",
                    data: { nodeRole: "trigger", triggerType: "onNewMessage" },
                  },
                  {
                    id: "cond-1",
                    data: {
                      nodeRole: "condition",
                      condition: { field: "lead_score", operator: "gte", value: 90 },
                    },
                  },
                  {
                    id: "action-1",
                    data: {
                      nodeRole: "action",
                      actionType: "slack",
                      actionConfig: { webhook_url: "https://hooks.slack.com/services/x" },
                    },
                  },
                ],
                edges: [
                  { source: "trigger-1", target: "cond-1" },
                  { source: "cond-1", target: "action-1" },
                ],
              },
            },
          },
        ],
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "onNewMessage",
      context: { lead_score: 40 },
    });

    expect(result).toEqual([]);
  });

  it("returns empty when workflow graph has no trigger for current triggerType", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: [
          {
            id: "rule-no-trigger-match",
            condition: {
              logic: "and",
              conditions: [{ field: "lead_score", operator: "gte", value: 0 }],
            },
            action_type: "slack",
            action_config: {
              workflow_graph: {
                version: 1,
                nodes: [
                  null,
                  {
                    id: "trigger-1",
                    data: { nodeRole: "trigger", triggerType: "onSalesStageUpdated" },
                  },
                  {
                    id: "action-1",
                    data: {
                      nodeRole: "action",
                      actionType: "slack",
                      actionConfig: { webhook_url: "https://hooks.slack.com/services/x" },
                    },
                  },
                ],
                edges: [{ source: "trigger-1", target: "action-1" }],
              },
            },
          },
        ],
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "onNewMessage",
      context: { lead_score: 55 },
    });

    expect(result).toEqual([]);
  });

  it("falls back to flat rule evaluation when workflow_graph is malformed", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: [
          {
            id: "rule-flat-fallback",
            condition: {
              logic: "and",
              conditions: [{ field: "intent", operator: "eq", value: "ready_to_buy" }],
            },
            action_type: "email",
            action_config: {
              workflow_graph: {
                nodes: { bad: true },
                edges: [],
              },
            },
          },
        ],
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "onNewMessage",
      context: { intent: "ready_to_buy" },
    });

    expect(result).toEqual([
      {
        ruleId: "rule-flat-fallback",
        actionType: "email",
        actionConfig: {
          workflow_graph: {
            nodes: { bad: true },
            edges: [],
          },
        },
      },
    ]);
  });

  it("handles cyclic graph traversal and uses fallback action type when action node omits actionType", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: [
          {
            id: "rule-dag-cycle",
            condition: {
              logic: "and",
              conditions: [{ field: "lead_score", operator: "gte", value: 0 }],
            },
            action_type: "slack",
            action_config: {
              workflow_graph: {
                version: 1,
                nodes: [
                  {
                    id: "trigger-1",
                    data: { nodeRole: "trigger", triggerType: "onNewMessage" },
                  },
                  {
                    id: "cond-1",
                    data: {
                      nodeRole: "condition",
                      condition: { field: "lead_score", operator: "gte", value: 1 },
                    },
                  },
                  {
                    id: "trigger-2",
                    data: { nodeRole: "trigger", triggerType: "onNewMessage" },
                  },
                  {
                    id: "passthrough-1",
                    data: { nodeRole: "custom" },
                  },
                  {
                    id: "action-1",
                    data: { nodeRole: "action", actionConfig: { channel: "alerts" } },
                  },
                ],
                edges: [
                  { source: "trigger-1", target: "cond-1" },
                  { source: "trigger-1", target: "cond-1" },
                  { source: "cond-1", target: "trigger-2" },
                  { source: "cond-1", target: "passthrough-1" },
                  { source: "passthrough-1", target: "action-1" },
                  { source: "trigger-2", target: "cond-1" },
                ],
              },
            },
          },
        ],
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "onNewMessage",
      context: { lead_score: 10 },
    });

    expect(result).toEqual([
      {
        ruleId: "rule-dag-cycle",
        actionType: "slack",
        actionConfig: { channel: "alerts" },
        graphNodeId: "action-1",
      },
    ]);
  });

  it("skips malformed condition nodes in graph branches", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: [
          {
            id: "rule-dag-bad-condition",
            condition: {
              logic: "and",
              conditions: [{ field: "lead_score", operator: "gte", value: 0 }],
            },
            action_type: "webhook",
            action_config: {
              workflow_graph: {
                version: 1,
                nodes: [
                  {
                    id: "trigger-1",
                    data: { nodeRole: "trigger", triggerType: "onNewMessage" },
                  },
                  {
                    id: "cond-1",
                    data: {
                      nodeRole: "condition",
                      condition: { field: "lead_score" },
                    },
                  },
                  {
                    id: "action-1",
                    data: {
                      nodeRole: "action",
                      actionType: "webhook",
                      actionConfig: { url: "https://example.com" },
                    },
                  },
                ],
                edges: [
                  { source: "trigger-1", target: "cond-1" },
                  { source: "cond-1", target: "action-1" },
                ],
              },
            },
          },
        ],
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "onNewMessage",
      context: { lead_score: 99 },
    });

    expect(result).toEqual([]);
  });

  it("skips graph branches where condition node has no condition payload", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: [
          {
            id: "rule-dag-empty-condition",
            condition: {
              logic: "and",
              conditions: [{ field: "lead_score", operator: "gte", value: 0 }],
            },
            action_type: "slack",
            action_config: {
              workflow_graph: {
                version: 1,
                nodes: [
                  {
                    id: "trigger-1",
                    data: { nodeRole: "trigger", triggerType: "onNewMessage" },
                  },
                  {
                    id: "cond-1",
                    data: {
                      nodeRole: "condition",
                    },
                  },
                  {
                    id: "action-1",
                    data: {
                      nodeRole: "action",
                      actionType: "slack",
                      actionConfig: { webhook_url: "https://hooks.slack.com/services/x" },
                    },
                  },
                ],
                edges: [
                  { source: "trigger-1", target: "cond-1" },
                  { source: "cond-1", target: "action-1" },
                ],
              },
            },
          },
        ],
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "onNewMessage",
      context: { lead_score: 77 },
    });

    expect(result).toEqual([]);
  });

  it("returns empty when rules query returns null data", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: null,
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "onNewMessage",
      context: { lead_score: 20 },
    });

    expect(result).toEqual([]);
  });

  it("falls back to empty action config objects when rule configs are missing", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: [
          {
            id: "rule-dag-no-action-config",
            condition: {
              logic: "and",
              conditions: [{ field: "lead_score", operator: "gte", value: 0 }],
            },
            action_type: "slack",
            action_config: {
              workflow_graph: {
                version: 1,
                nodes: [
                  {
                    id: "trigger-1",
                    data: { nodeRole: "trigger", triggerType: "onNewMessage" },
                  },
                  {
                    id: "action-1",
                    data: { nodeRole: "action", actionType: "slack" },
                  },
                ],
                edges: [{ source: "trigger-1", target: "action-1" }],
              },
            },
          },
          {
            id: "rule-flat-null-config",
            condition: {
              logic: "and",
              conditions: [{ field: "intent", operator: "eq", value: "ready_to_buy" }],
            },
            action_type: "email",
            action_config: null,
          },
        ],
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "onNewMessage",
      context: { lead_score: 55, intent: "ready_to_buy" },
    });

    expect(result).toEqual([
      {
        ruleId: "rule-dag-no-action-config",
        actionType: "slack",
        actionConfig: {},
        graphNodeId: "action-1",
      },
      {
        ruleId: "rule-flat-null-config",
        actionType: "email",
        actionConfig: {},
      },
    ]);
  });

  it("skips graph action nodes without actionType when rule fallback action_type is missing", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: [
          {
            id: "rule-dag-no-action-type",
            condition: {
              logic: "and",
              conditions: [{ field: "lead_score", operator: "gte", value: 0 }],
            },
            action_type: null,
            action_config: {
              workflow_graph: {
                version: 1,
                nodes: [
                  {
                    id: "trigger-1",
                    data: { nodeRole: "trigger", triggerType: "onNewMessage" },
                  },
                  {
                    id: "cond-1",
                    data: {
                      nodeRole: "condition",
                      condition: { field: "lead_score", operator: "gte", value: 1 },
                    },
                  },
                  {
                    id: "trigger-2",
                    data: { nodeRole: "trigger", triggerType: "onSalesStageUpdated" },
                  },
                  {
                    id: "action-1",
                    data: {
                      nodeRole: "action",
                      actionConfig: { channel: "ops-alerts" },
                    },
                  },
                ],
                edges: [
                  { source: "trigger-1", target: "cond-1" },
                  { source: "cond-1", target: "trigger-2" },
                  { source: "cond-1", target: "action-1" },
                  { source: "trigger-2", target: "action-1" },
                ],
              },
            },
          },
        ],
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "onNewMessage",
      context: { lead_score: 10 },
    });

    expect(result).toEqual([]);
  });

  it("ignores malformed graph edges and handles trigger nodes with no adjacency", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      rulesChain({
        data: [
          {
            id: "rule-dag-bad-edges",
            condition: {
              logic: "and",
              conditions: [{ field: "lead_score", operator: "gte", value: 0 }],
            },
            action_type: "email",
            action_config: {
              workflow_graph: {
                version: 1,
                nodes: [
                  {
                    id: "trigger-1",
                    data: { nodeRole: "trigger", triggerType: "onNewMessage" },
                  },
                  {
                    id: "action-1",
                    data: {
                      nodeRole: "action",
                      actionType: "email",
                      actionConfig: { to: "ops@velora.ai" },
                    },
                  },
                ],
                edges: [
                  { source: "", target: "action-1" },
                  { source: "trigger-1", target: "" },
                  { source: "missing-node", target: "action-1" },
                  { source: "trigger-1", target: "missing-action" },
                ],
              },
            },
          },
        ],
        error: null,
      })
    );

    const result = await evaluateAndCollectActions({
      workspaceId: "ws-1",
      botId: "bot-1",
      triggerType: "onNewMessage",
      context: { lead_score: 5 },
    });

    expect(result).toEqual([]);
  });
});
