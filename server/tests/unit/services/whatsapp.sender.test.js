// =============================================================================
// Unit Tests - WhatsApp Sender
// server/tests/unit/services/whatsapp.sender.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabase: {
    from: vi.fn(),
  },
}));

import { supabase } from "../../../supabaseClient.js";
import {
  sendWhatsAppMessage,
  storeOutgoingMessage,
  isWithin24HourWindow,
  canSendProactiveMessage,
} from "../../../services/whatsapp/sender.js";

function messageLookupChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function messageInsertChain(result) {
  return {
    insert: vi.fn().mockResolvedValue(result),
  };
}

describe("sendWhatsAppMessage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("validates required parameters", async () => {
    await expect(sendWhatsAppMessage("", "phone", "to", "hello")).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_MESSAGE_PARAMS",
    });
  });

  it("rejects messages over WhatsApp character limit", async () => {
    await expect(
      sendWhatsAppMessage("token", "phone", "to", "a".repeat(4097))
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "MESSAGE_TOO_LONG",
    });
  });

  it("returns sent status on successful API response", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        messages: [{ id: "wamid.sent-1" }],
      }),
    });

    const result = await sendWhatsAppMessage("token", "phone-1", "91999", "hello");
    expect(result).toEqual({ messageId: "wamid.sent-1", status: "sent" });
  });

  it("maps token expiry error from Meta", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: vi.fn().mockResolvedValue({
        error: { code: 131026, message: "Token expired" },
      }),
    });

    await expect(sendWhatsAppMessage("token", "phone-1", "91999", "hello")).rejects.toMatchObject({
      statusCode: 401,
      code: "TOKEN_EXPIRED",
    });
  });

  it("maps outside 24h window error from Meta", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: vi.fn().mockResolvedValue({
        error: { message: "Outside the support window" },
      }),
    });

    await expect(sendWhatsAppMessage("token", "phone-1", "91999", "hello")).rejects.toMatchObject({
      statusCode: 429,
      code: "OUTSIDE_24H_WINDOW",
    });
  });

  it("returns generic META_API_ERROR for other API failures", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: vi.fn().mockResolvedValue({
        error: { message: "Server exploded" },
      }),
    });

    await expect(sendWhatsAppMessage("token", "phone-1", "91999", "hello")).rejects.toMatchObject({
      statusCode: 500,
      code: "META_API_ERROR",
    });
  });

  it("wraps unexpected fetch failures", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("network down"));

    await expect(sendWhatsAppMessage("token", "phone-1", "91999", "hello")).rejects.toMatchObject({
      statusCode: 500,
      code: "SEND_ERROR",
    });
  });
});

describe("storeOutgoingMessage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("inserts assistant message into messages table", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      messageInsertChain({ error: null })
    );

    await expect(
      storeOutgoingMessage("conv-1", "ws-1", "AI reply", "wamid-1")
    ).resolves.toBeUndefined();
  });

  it("swallows storage errors to avoid breaking reply flow", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      messageInsertChain({ error: { message: "insert failed" } })
    );

    await expect(
      storeOutgoingMessage("conv-1", "ws-1", "AI reply")
    ).resolves.toBeUndefined();
  });
});

describe("isWithin24HourWindow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns true when there is no last user message", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      messageLookupChain({ data: null, error: null })
    );

    const result = await isWithin24HourWindow("conv-1");
    expect(result).toBe(true);
  });

  it("returns true for messages within 24 hours", async () => {
    const recentIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    vi.mocked(supabase.from).mockReturnValueOnce(
      messageLookupChain({ data: { created_at: recentIso }, error: null })
    );

    const result = await isWithin24HourWindow("conv-1");
    expect(result).toBe(true);
  });

  it("returns false for messages older than 24 hours", async () => {
    const oldIso = new Date(Date.now() - 30 * 60 * 60 * 1000).toISOString();
    vi.mocked(supabase.from).mockReturnValueOnce(
      messageLookupChain({ data: { created_at: oldIso }, error: null })
    );

    const result = await isWithin24HourWindow("conv-1");
    expect(result).toBe(false);
  });

  it("returns false when lookup fails", async () => {
    vi.mocked(supabase.from).mockImplementationOnce(() => {
      throw new Error("db unavailable");
    });

    const result = await isWithin24HourWindow("conv-1");
    expect(result).toBe(false);
  });
});

describe("canSendProactiveMessage", () => {
  it("currently returns false for all workspaces", () => {
    expect(canSendProactiveMessage("ws-1")).toBe(false);
  });
});
