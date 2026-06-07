import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../services/ai/openrouter.js", () => ({
  callLLM: vi.fn(),
}));

import { callLLM } from "../../../services/ai/openrouter.js";
import { supabase } from "../../../supabaseClient.js";
import { getOrGenerateSummary } from "../../../services/ai/conversationSummary.js";

function selectChain(result) {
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

describe("conversationSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty string when messages are too short", async () => {
    const result = await getOrGenerateSummary("conv-1", [
      { role: "user", content: "hi" },
      { role: "assistant", content: "hello" },
      { role: "user", content: "question" },
      { role: "assistant", content: "answer" },
      { role: "user", content: "thanks" },
    ]);

    expect(result).toBe("");
    expect(callLLM).not.toHaveBeenCalled();
  });

  it("returns existing summary when still fresh", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      selectChain({
        data: {
          workspace_id: "ws-1",
          ai_summary: "existing summary",
          ai_summary_message_count: 10,
        },
        error: null,
      })
    );

    const messages = Array.from({ length: 12 }, (_, idx) => ({
      role: idx % 2 === 0 ? "user" : "assistant",
      content: `msg-${idx}`,
    }));

    const result = await getOrGenerateSummary("conv-1", messages);

    expect(result).toBe("existing summary");
    expect(callLLM).not.toHaveBeenCalled();
  });

  it("generates and persists summary when stale", async () => {
    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        selectChain({
          data: {
            workspace_id: "ws-1",
            ai_summary: "old summary",
            ai_summary_message_count: 1,
          },
          error: null,
        })
      )
      .mockReturnValueOnce(updateChain({ data: null, error: null }));

    vi.mocked(callLLM).mockResolvedValueOnce("new summary");

    const messages = Array.from({ length: 8 }, (_, idx) => ({
      role: idx % 2 === 0 ? "user" : "assistant",
      content: `msg-${idx}`,
    }));

    const result = await getOrGenerateSummary("conv-1", messages);

    expect(result).toBe("new summary");
    expect(callLLM).toHaveBeenCalledTimes(1);
  });
});
