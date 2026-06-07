import { beforeEach, describe, expect, it, vi } from "vitest";

import { supabaseAdmin } from "../../../supabaseClient.js";
import { checkConversationLimit } from "../../../middleware/usageGuard.js";
import { PLAN_LIMITS } from "../../../routes/billing.js";

function workspaceChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function updateChain(result) {
  return {
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockResolvedValue(result),
  };
}

describe("usageGuard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns error when workspace context is missing", async () => {
    const req = {};
    const next = vi.fn();

    await checkConversationLimit(req, {}, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 500 })
    );
  });

  it("blocks when workspace is usage locked", async () => {
    const req = { workspaceId: "ws-1" };
    const next = vi.fn();

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      workspaceChain({
        data: {
          id: "ws-1",
          plan: "starter",
          conversation_count_this_month: 10,
          is_usage_locked: true,
        },
        error: null,
      })
    );

    await checkConversationLimit(req, {}, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 429 })
    );
  });

  it("locks workspace when hard cap is reached", async () => {
    const req = { workspaceId: "ws-1" };
    const next = vi.fn();
    const limit = PLAN_LIMITS.starter.conversations_per_month;

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(
        workspaceChain({
          data: {
            id: "ws-1",
            plan: "starter",
            conversation_count_this_month: limit,
            is_usage_locked: false,
          },
          error: null,
        })
      )
      .mockReturnValueOnce(updateChain({ data: null, error: null }));

    await checkConversationLimit(req, {}, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 429 })
    );
  });

  it("marks overage when plan allows", async () => {
    const req = { workspaceId: "ws-1" };
    const next = vi.fn();
    const limit = PLAN_LIMITS.growth.conversations_per_month;

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      workspaceChain({
        data: {
          id: "ws-1",
          plan: "growth",
          conversation_count_this_month: limit,
          is_usage_locked: false,
        },
        error: null,
      })
    );

    vi.mocked(supabaseAdmin.rpc).mockResolvedValueOnce({ data: null, error: null });

    await checkConversationLimit(req, {}, next);

    expect(req.isOverage).toBe(true);
    expect(req.overageCount).toBe(1);
    expect(req.usageLimits).toEqual(
      expect.objectContaining({
        plan: "growth",
        limit,
        overage: true,
      })
    );
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("continues when increment RPC fails", async () => {
    const req = { workspaceId: "ws-1" };
    const next = vi.fn();

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      workspaceChain({
        data: {
          id: "ws-1",
          plan: "growth",
          conversation_count_this_month: 10,
          is_usage_locked: false,
        },
        error: null,
      })
    );

    vi.mocked(supabaseAdmin.rpc).mockResolvedValueOnce({
      data: null,
      error: { message: "fail" },
    });

    await checkConversationLimit(req, {}, next);

    expect(next).toHaveBeenCalledTimes(1);
  });
});
