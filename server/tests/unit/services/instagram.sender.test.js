import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { supabase } from "../../../supabaseClient.js";
import {
  sendInstagramMessage,
  storeOutgoingInstagramMessage,
} from "../../../services/instagram/sender.js";

const originalFetch = global.fetch;

describe("instagram sender", () => {
  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.clearAllMocks();
  });

  it("throws when required params are missing", async () => {
    await expect(sendInstagramMessage("", "", "", ""))
      .rejects
      .toMatchObject({ statusCode: 400 });
  });

  it("rejects oversized messages", async () => {
    const longText = "a".repeat(1001);

    await expect(sendInstagramMessage("token", "ig-1", "user-1", longText))
      .rejects
      .toMatchObject({ statusCode: 400 });
  });

  it("returns error when API responds with failure", async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: vi.fn().mockResolvedValue({ error: { message: "Bad request" } }),
    });

    await expect(sendInstagramMessage("token", "ig-1", "user-1", "hi"))
      .rejects
      .toMatchObject({ statusCode: 400 });
  });

  it("sends instagram message successfully", async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ message_id: "mid-1" }),
    });

    const result = await sendInstagramMessage("token", "ig-1", "user-1", "hello");

    expect(result).toEqual({ messageId: "mid-1", status: "sent" });
  });

  it("stores outgoing instagram message", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce({
      insert: vi.fn().mockResolvedValue({ error: null }),
    });

    await storeOutgoingInstagramMessage("conv-1", "ws-1", "Hello", {
      confidenceTier: "HIGH_CONFIDENCE",
      topSimilarity: 0.82,
    });

    expect(supabase.from).toHaveBeenCalledWith("messages");
  });
});
