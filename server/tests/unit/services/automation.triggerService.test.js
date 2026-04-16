// =============================================================================
// Unit Tests - Automation Trigger Service
// server/tests/unit/services/automation.triggerService.test.js
// =============================================================================

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../services/automation/evaluationService.js", () => ({
  evaluateAndCollectActions: vi.fn(),
}));

vi.mock("../../../workers/queue.js", () => ({
  actionQueue: {
    add: vi.fn().mockResolvedValue({ id: "job-1" }),
  },
}));

import { evaluateAndCollectActions } from "../../../services/automation/evaluationService.js";
import { actionQueue } from "../../../workers/queue.js";
import { dispatchTriggers } from "../../../services/automation/triggerService.js";

describe("dispatchTriggers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns zero counts when required params are missing", async () => {
    const result = await dispatchTriggers({
      workspaceId: "",
      botId: "bot-1",
      aiResult: null,
      conversationId: "convo-1",
      message: "hello",
    });

    expect(result).toEqual({ triggered: 0, enqueued: 0 });
    expect(evaluateAndCollectActions).not.toHaveBeenCalled();
    expect(actionQueue.add).not.toHaveBeenCalled();
  });

  it("always evaluates onNewMessage trigger", async () => {
    vi.mocked(evaluateAndCollectActions).mockResolvedValue([]);

    const result = await dispatchTriggers({
      workspaceId: "ws-1",
      botId: "bot-1",
      aiResult: {
        lead_score: 10,
        intent: "general",
        confidence: 0.9,
        sales_stage: "awareness",
        handoff: false,
      },
      conversationId: "convo-1",
      leadId: "lead-1",
      message: "hello",
      previousScore: 10,
      previousStage: "awareness",
    });

    expect(result).toEqual({ triggered: 0, enqueued: 0 });
    expect(evaluateAndCollectActions).toHaveBeenCalledTimes(1);
    expect(evaluateAndCollectActions).toHaveBeenCalledWith(
      expect.objectContaining({ triggerType: "onNewMessage" })
    );
  });

  it("evaluates score/stage triggers when values changed and enqueues matched actions", async () => {
    vi.mocked(evaluateAndCollectActions)
      .mockResolvedValueOnce([
        { ruleId: "rule-msg", actionType: "slack", actionConfig: { webhook_url: "https://hooks.slack.com/x" } },
      ])
      .mockResolvedValueOnce([
        { ruleId: "rule-score-1", actionType: "email", actionConfig: { to: "ops@velora.ai" } },
        { ruleId: "rule-score-2", actionType: "webhook", actionConfig: { url: "https://example.com/hook" } },
      ])
      .mockResolvedValueOnce([]);

    const result = await dispatchTriggers({
      workspaceId: "ws-1",
      botId: "bot-1",
      aiResult: {
        lead_score: 82,
        intent: "ready_to_buy",
        confidence: 0.92,
        sales_stage: "intent",
        handoff: true,
      },
      conversationId: "convo-1",
      leadId: "lead-1",
      message: "I want to buy",
      previousScore: 30,
      previousStage: "awareness",
    });

    expect(result).toEqual({ triggered: 3, enqueued: 3 });

    expect(evaluateAndCollectActions).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ triggerType: "onNewMessage" })
    );
    expect(evaluateAndCollectActions).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ triggerType: "onLeadScoreIncreased" })
    );
    expect(evaluateAndCollectActions).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({ triggerType: "onSalesStageUpdated" })
    );

    expect(actionQueue.add).toHaveBeenCalledTimes(3);
    expect(actionQueue.add).toHaveBeenCalledWith(
      "run-action",
      expect.objectContaining({
        ruleId: "rule-msg",
        actionType: "slack",
        triggerType: "onNewMessage",
      }),
      expect.objectContaining({ attempts: 3 })
    );
  });

  it("continues processing remaining triggers when one trigger evaluation fails", async () => {
    vi.mocked(evaluateAndCollectActions)
      .mockRejectedValueOnce(new Error("temporary lookup failure"))
      .mockResolvedValueOnce([
        { ruleId: "rule-score-1", actionType: "slack", actionConfig: {} },
      ])
      .mockResolvedValueOnce([]);

    const result = await dispatchTriggers({
      workspaceId: "ws-1",
      botId: "bot-1",
      aiResult: {
        lead_score: 92,
        intent: "ready_to_buy",
        confidence: 0.95,
        sales_stage: "intent",
        handoff: true,
      },
      conversationId: "convo-1",
      leadId: "lead-1",
      message: "pricing please",
      previousScore: 20,
      previousStage: "consideration",
    });

    expect(result).toEqual({ triggered: 1, enqueued: 1 });
    expect(actionQueue.add).toHaveBeenCalledTimes(1);
  });
});
