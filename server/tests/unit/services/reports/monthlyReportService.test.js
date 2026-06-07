import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../services/ai/openrouter.js", () => ({
  callLLM: vi.fn(),
}));

vi.mock("../../../../services/email/resend.js", () => ({
  sendMonthlyReportEmail: vi.fn(),
}));

import { callLLM } from "../../../../services/ai/openrouter.js";
import { sendMonthlyReportEmail } from "../../../../services/email/resend.js";
import { supabaseAdmin } from "../../../../supabaseClient.js";
import {
  generateMonthlyReportForWorkspace,
  getPreviousMonthKey,
} from "../../../../services/reports/monthlyReportService.js";

function singleChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function maybeSingleChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
}

function upsertChain(result) {
  return {
    upsert: vi.fn().mockResolvedValue(result),
  };
}

function upsertSelectChain(result) {
  return {
    upsert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function countChain(count) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lt: vi.fn().mockResolvedValue({ count, data: [], error: null }),
  };
}

function intentChain(data) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data, error: null }),
  };
}

function messagesChain(data) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data, error: null }),
  };
}

function membersChain(result) {
  const eq = vi.fn();
  eq.mockImplementationOnce(function () {
    return this;
  }).mockResolvedValueOnce(result);

  return {
    select: vi.fn().mockReturnThis(),
    eq,
  };
}

function updateChain(result) {
  return {
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockResolvedValue(result),
  };
}

describe("monthlyReportService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns previous month key", () => {
    const date = new Date(Date.UTC(2024, 5, 15));
    expect(getPreviousMonthKey(date)).toBe("2024-05");
  });

  it("generates and saves monthly report", async () => {
    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(
        singleChain({ data: { id: "ws-1", name: "Acme", plan: "growth" }, error: null })
      )
      .mockReturnValueOnce(
        maybeSingleChain({ data: null, error: null })
      )
      .mockReturnValueOnce(upsertChain({ data: null, error: null }))
      .mockReturnValueOnce(countChain(10))
      .mockReturnValueOnce(countChain(6))
      .mockReturnValueOnce(countChain(3))
      .mockReturnValueOnce(countChain(5))
      .mockReturnValueOnce(countChain(2))
      .mockReturnValueOnce(countChain(4))
      .mockReturnValueOnce(countChain(1))
      .mockReturnValueOnce(countChain(2))
      .mockReturnValueOnce(countChain(7))
      .mockReturnValueOnce(countChain(5))
      .mockReturnValueOnce(
        intentChain([
          { intent: "pricing" },
          { intent: "pricing" },
          { intent: "support" },
        ])
      )
      .mockReturnValueOnce(
        messagesChain([
          {
            conversation_id: "conv-1",
            role: "user",
            created_at: "2024-05-01T00:00:00.000Z",
          },
          {
            conversation_id: "conv-1",
            role: "assistant",
            created_at: "2024-05-01T00:00:10.000Z",
          },
        ])
      )
      .mockReturnValueOnce(
        upsertSelectChain({ data: { id: "report-1", status: "completed" }, error: null })
      )
      .mockReturnValueOnce(
        membersChain({ data: [{ users: { email: "admin@acme.com" } }], error: null })
      )
      .mockReturnValueOnce(updateChain({ data: null, error: null }));

    vi.mocked(callLLM).mockResolvedValueOnce(
      JSON.stringify({
        executive_summary: "Summary",
        wins: ["Win"],
        risks: ["Risk"],
        recommended_actions: ["Action"],
        cost_watchouts: ["Cost"],
      })
    );

    vi.mocked(sendMonthlyReportEmail).mockResolvedValueOnce({ error: null, skipped: false });

    const result = await generateMonthlyReportForWorkspace({
      workspaceId: "ws-1",
      monthKey: "2024-05",
      force: false,
    });

    expect(result).toEqual(expect.objectContaining({ id: "report-1", status: "completed" }));
    expect(callLLM).toHaveBeenCalledTimes(1);
    expect(sendMonthlyReportEmail).toHaveBeenCalledTimes(1);
  });
});
