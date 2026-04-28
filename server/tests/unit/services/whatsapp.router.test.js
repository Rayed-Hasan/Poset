// =============================================================================
// Unit Tests - WhatsApp Router
// server/tests/unit/services/whatsapp.router.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabase: {
    from: vi.fn(),
  },
}));

import { supabase } from "../../../supabaseClient.js";
import {
  routeWebhookToWorkspace,
  extractWebhookMetadata,
  findOrCreateConversation,
} from "../../../services/whatsapp/router.js";
import { encryptCredential } from "../../../lib/credentials.js";

function singleChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function insertChain(result) {
  return {
    insert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

describe("routeWebhookToWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws AppError when phoneNumberId is missing", async () => {
    await expect(routeWebhookToWorkspace("")).rejects.toMatchObject({
      statusCode: 400,
      code: "MISSING_PHONE_ID",
    });
  });

  it("throws when integration is missing", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      singleChain({ data: null, error: { message: "not found" } })
    );

    await expect(routeWebhookToWorkspace("phone-1")).rejects.toMatchObject({
      statusCode: 404,
      code: "INTEGRATION_NOT_FOUND",
    });
  });

  it("throws when bot is inactive", async () => {
    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        singleChain({
          data: {
            id: "int-1",
            workspace_id: "ws-1",
            bot_id: "bot-1",
            meta_access_token: "token-1",
            status: "connected",
          },
          error: null,
        })
      )
      .mockReturnValueOnce(singleChain({ data: null, error: { message: "inactive" } }));

    await expect(routeWebhookToWorkspace("phone-1")).rejects.toMatchObject({
      statusCode: 404,
      code: "BOT_INACTIVE",
    });
  });

  it("returns workspace routing context for active integration", async () => {
    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        singleChain({
          data: {
            id: "int-1",
            workspace_id: "ws-1",
            bot_id: "bot-1",
            meta_access_token: "token-1",
            status: "connected",
          },
          error: null,
        })
      )
      .mockReturnValueOnce(
        singleChain({
          data: { id: "bot-1", is_active: true },
          error: null,
        })
      );

    const result = await routeWebhookToWorkspace("phone-1");

    expect(result).toEqual({
      workspace_id: "ws-1",
      bot_id: "bot-1",
      integration_id: "int-1",
      meta_access_token: "token-1",
    });
  });

  it("decrypts encrypted tokens before returning routing context", async () => {
    const encrypted = encryptCredential("meta-live-token");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        singleChain({
          data: {
            id: "int-enc-1",
            workspace_id: "ws-1",
            bot_id: "bot-1",
            meta_access_token: encrypted,
            status: "connected",
          },
          error: null,
        })
      )
      .mockReturnValueOnce(
        singleChain({
          data: { id: "bot-1", is_active: true },
          error: null,
        })
      );

    const result = await routeWebhookToWorkspace("phone-1");

    expect(result.meta_access_token).toBe("meta-live-token");
  });

  it("throws ROUTING_ERROR on unexpected query exception", async () => {
    vi.mocked(supabase.from).mockImplementationOnce(() => {
      throw new Error("db exploded");
    });

    await expect(routeWebhookToWorkspace("phone-1")).rejects.toMatchObject({
      statusCode: 500,
      code: "ROUTING_ERROR",
    });
  });
});

describe("extractWebhookMetadata", () => {
  it("throws AppError for malformed payload", () => {
    expect(() => extractWebhookMetadata({})).toThrow("Failed to parse WhatsApp webhook payload.");
  });

  it("returns null for status-only payload without messages", () => {
    const payload = {
      entry: [{ changes: [{ value: { metadata: { phone_number_id: "123" } } }] }],
    };

    expect(extractWebhookMetadata(payload)).toBeNull();
  });

  it("returns null for non-text messages", () => {
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: "123" },
                messages: [{ from: "9199999999", id: "wamid-1", timestamp: "1711111111", image: {} }],
              },
            },
          ],
        },
      ],
    };

    expect(extractWebhookMetadata(payload)).toBeNull();
  });

  it("extracts expected metadata for a valid text message", () => {
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: "12345" },
                messages: [
                  {
                    from: "919876543210",
                    id: "wamid.abc",
                    timestamp: "1712345678",
                    text: { body: "Hello" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    expect(extractWebhookMetadata(payload)).toEqual({
      phoneNumberId: "12345",
      senderId: "919876543210",
      messageText: "Hello",
      messageId: "wamid.abc",
      timestamp: 1712345678,
    });
  });
});

describe("findOrCreateConversation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns existing conversation when found", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      singleChain({
        data: { id: "conv-1", lead_id: "lead-1", sales_stage: "awareness" },
        error: null,
      })
    );

    const result = await findOrCreateConversation("91999", "ws-1", "bot-1");

    expect(result).toEqual({
      conversation_id: "conv-1",
      lead_id: "lead-1",
      is_new: false,
    });
  });

  it("creates conversation using existing lead", async () => {
    vi.mocked(supabase.from)
      .mockReturnValueOnce(singleChain({ data: null, error: null }))
      .mockReturnValueOnce(singleChain({ data: { id: "lead-1" }, error: null }))
      .mockReturnValueOnce(insertChain({ data: { id: "conv-2" }, error: null }));

    const result = await findOrCreateConversation("91999", "ws-1", "bot-1");

    expect(result).toEqual({
      conversation_id: "conv-2",
      lead_id: "lead-1",
      is_new: true,
    });
  });

  it("creates both lead and conversation when neither exists", async () => {
    vi.mocked(supabase.from)
      .mockReturnValueOnce(singleChain({ data: null, error: null }))
      .mockReturnValueOnce(singleChain({ data: null, error: null }))
      .mockReturnValueOnce(insertChain({ data: { id: "lead-2" }, error: null }))
      .mockReturnValueOnce(insertChain({ data: { id: "conv-3" }, error: null }));

    const result = await findOrCreateConversation("91999", "ws-1", "bot-1");

    expect(result).toEqual({
      conversation_id: "conv-3",
      lead_id: "lead-2",
      is_new: true,
    });
  });

  it("throws AppError when lead creation fails", async () => {
    vi.mocked(supabase.from)
      .mockReturnValueOnce(singleChain({ data: null, error: null }))
      .mockReturnValueOnce(singleChain({ data: null, error: null }))
      .mockReturnValueOnce(insertChain({ data: null, error: { message: "insert failed" } }));

    await expect(findOrCreateConversation("91999", "ws-1", "bot-1")).rejects.toMatchObject({
      statusCode: 500,
    });
  });
});
