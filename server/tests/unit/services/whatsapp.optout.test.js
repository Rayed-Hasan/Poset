// =============================================================================
// Unit Tests - WhatsApp Opt-Out
// server/tests/unit/services/whatsapp.optout.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabase: {
    from: vi.fn(),
  },
}));

import { supabase } from "../../../supabaseClient.js";
import {
  isOptOutMessage,
  handleOptOut,
  shouldIgnoreConversation,
} from "../../../services/whatsapp/optout.js";

function updateChain(result) {
  const chain = {
    update: vi.fn().mockReturnThis(),
    eq: vi.fn(),
  };

  chain.eq.mockReturnValueOnce(chain);
  chain.eq.mockResolvedValueOnce(result);
  return chain;
}

function singleChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

describe("isOptOutMessage", () => {
  it("matches opt-out keywords case-insensitively", () => {
    expect(isOptOutMessage("STOP")).toBe(true);
    expect(isOptOutMessage("unsubscribe")).toBe(true);
    expect(isOptOutMessage("  no thanks  ")).toBe(true);
  });

  it("returns false for regular messages", () => {
    expect(isOptOutMessage("tell me more about pricing")).toBe(false);
  });
});

describe("handleOptOut", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates lead status to opted_out", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(updateChain({ error: null }));

    await expect(handleOptOut("lead-1", "ws-1", "conv-1")).resolves.toBeUndefined();
    expect(supabase.from).toHaveBeenCalledWith("leads");
  });

  it("swallows update failures (non-blocking behavior)", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      updateChain({ error: { message: "update failed" } })
    );

    await expect(handleOptOut("lead-1", "ws-1", "conv-1")).resolves.toBeUndefined();
  });
});

describe("shouldIgnoreConversation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns true for opted out lead", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      singleChain({ data: { status: "opted_out" }, error: null })
    );

    const result = await shouldIgnoreConversation("lead-1", "ws-1");
    expect(result).toBe(true);
  });

  it("returns true for archived lead", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      singleChain({ data: { status: "archived" }, error: null })
    );

    const result = await shouldIgnoreConversation("lead-1", "ws-1");
    expect(result).toBe(true);
  });

  it("returns false for active lead", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      singleChain({ data: { status: "new" }, error: null })
    );

    const result = await shouldIgnoreConversation("lead-1", "ws-1");
    expect(result).toBe(false);
  });

  it("returns true when query fails", async () => {
    vi.mocked(supabase.from).mockImplementationOnce(() => {
      throw new Error("db down");
    });

    const result = await shouldIgnoreConversation("lead-1", "ws-1");
    expect(result).toBe(true);
  });
});
