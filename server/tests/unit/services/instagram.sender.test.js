import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { supabase } from "../../../supabaseClient.js";
import {
  sendInstagramMessage,
  sendInstagramTemplateMessage,
  storeOutgoingInstagramMessage,
  isWithinInstagram24HourWindow,
  canSendInstagramProactiveMessage,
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

  it("sends instagram template message successfully", async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ message_id: "mid-2" }),
    });

    const result = await sendInstagramTemplateMessage("token", "ig-1", "user-1", "welcome");

    expect(result).toEqual({ messageId: "mid-2", status: "sent" });
  });

  it("throws when template params are missing", async () => {
    await expect(sendInstagramTemplateMessage("", "", "", ""))
      .rejects
      .toMatchObject({ statusCode: 400 });
  });

  it("handles expired token error from Instagram API", async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: vi.fn().mockResolvedValue({ error: { code: 131026, message: "Token expired" } }),
    });

    await expect(sendInstagramMessage("token", "ig-1", "user-1", "hi"))
      .rejects
      .toMatchObject({ statusCode: 401, code: "TOKEN_EXPIRED" });
  });

  it("handles 24-hour window error from Instagram API", async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: vi.fn().mockResolvedValue({ error: { message: "Outside the support window" } }),
    });

    await expect(sendInstagramMessage("token", "ig-1", "user-1", "hi"))
      .rejects
      .toMatchObject({ statusCode: 429, code: "OUTSIDE_24H_WINDOW" });
  });

  it("handles network errors gracefully", async () => {
    global.fetch.mockRejectedValueOnce(new Error("Network error"));

    await expect(sendInstagramMessage("token", "ig-1", "user-1", "hi"))
      .rejects
      .toMatchObject({ statusCode: 500, code: "SEND_ERROR" });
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

  it("handles database errors when storing outgoing message", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce({
      insert: vi.fn().mockResolvedValue({ error: { message: "DB error" } }),
    });

    // Should not throw, just log error
    await expect(
      storeOutgoingInstagramMessage("conv-1", "ws-1", "Hello")
    ).resolves.toBeUndefined();
  });

  it("returns true when last user message is within 24 hours", async () => {
    const recentDate = new Date(Date.now() - 12 * 60 * 60 * 1000); // 12 hours ago

    vi.mocked(supabase.from).mockReturnValueOnce({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: { created_at: recentDate.toISOString() },
        error: null,
      }),
    });

    const result = await isWithinInstagram24HourWindow("conv-1");
    expect(result).toBe(true);
  });

  it("returns false when last user message is outside 24 hours", async () => {
    const oldDate = new Date(Date.now() - 48 * 60 * 60 * 1000); // 48 hours ago

    vi.mocked(supabase.from).mockReturnValueOnce({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: { created_at: oldDate.toISOString() },
        error: null,
      }),
    });

    const result = await isWithinInstagram24HourWindow("conv-1");
    expect(result).toBe(false);
  });

  it("returns true when no user messages exist", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    });

    const result = await isWithinInstagram24HourWindow("conv-1");
    expect(result).toBe(true);
  });

  it("returns false on database error when checking 24h window", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      single: vi.fn().mockRejectedValue(new Error("DB error")),
    });

    const result = await isWithinInstagram24HourWindow("conv-1");
    expect(result).toBe(false);
  });

  it("returns false for proactive message checks", () => {
    const result = canSendInstagramProactiveMessage("ws-1");
    expect(result).toBe(false);
  });
});
