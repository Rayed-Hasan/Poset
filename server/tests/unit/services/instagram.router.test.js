import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/credentials.js", () => ({
  decryptCredential: vi.fn(),
}));

import { decryptCredential } from "../../../lib/credentials.js";
import { supabase } from "../../../supabaseClient.js";
import {
  extractInstagramWebhookMetadata,
  findOrCreateInstagramConversation,
  routeInstagramWebhookToWorkspace,
} from "../../../services/instagram/router.js";

function integrationChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    contains: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function botChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function conversationSelectChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function leadSelectChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function leadInsertChain(result) {
  return {
    insert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function conversationInsertChain(result) {
  return {
    insert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

describe("instagram router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects when instagram business account id is missing", async () => {
    await expect(routeInstagramWebhookToWorkspace(""))
      .rejects
      .toMatchObject({ statusCode: 400 });
  });

  it("throws when integration is missing", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      integrationChain({ data: null, error: { message: "not found" } })
    );

    await expect(routeInstagramWebhookToWorkspace("ig-1"))
      .rejects
      .toMatchObject({ statusCode: 404 });
  });

  it("throws when token is missing", async () => {
    vi.mocked(decryptCredential).mockReturnValueOnce(null);
    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        integrationChain({
          data: {
            id: "int-1",
            workspace_id: "ws-1",
            bot_id: "bot-1",
            meta_access_token: null,
            config: {},
            status: "connected",
          },
          error: null,
        })
      );

    await expect(routeInstagramWebhookToWorkspace("ig-1"))
      .rejects
      .toMatchObject({ statusCode: 500 });
  });

  it("returns integration context when routing succeeds", async () => {
    vi.mocked(decryptCredential).mockReturnValueOnce("token-1");
    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        integrationChain({
          data: {
            id: "int-1",
            workspace_id: "ws-1",
            bot_id: "bot-1",
            meta_access_token: "enc",
            config: {},
            status: "connected",
          },
          error: null,
        })
      )
      .mockReturnValueOnce(
        botChain({ data: { id: "bot-1", is_active: true }, error: null })
      );

    const result = await routeInstagramWebhookToWorkspace("ig-1");

    expect(result).toEqual(
      expect.objectContaining({
        workspace_id: "ws-1",
        bot_id: "bot-1",
        integration_id: "int-1",
        access_token: "token-1",
        instagram_business_account_id: "ig-1",
      })
    );
  });

  it("extracts webhook metadata for valid payload", () => {
    const payload = {
      entry: [
        {
          id: "ig-1",
          messaging: [
            {
              sender: { id: "sender-1" },
              recipient: { id: "ig-1" },
              timestamp: 1700000000,
              message: { text: "hello", mid: "m1" },
            },
          ],
        },
      ],
    };

    const result = extractInstagramWebhookMetadata(payload);
    expect(result).toEqual(
      expect.objectContaining({
        instagramBusinessAccountId: "ig-1",
        senderId: "sender-1",
        messageText: "hello",
        messageId: "m1",
      })
    );
  });

  it("returns null for echo or non-message payloads", () => {
    expect(extractInstagramWebhookMetadata({ entry: [{ messaging: [] }] })).toBeNull();

    const payload = {
      entry: [
        {
          messaging: [
            {
              sender: { id: "sender-1" },
              recipient: { id: "ig-1" },
              message: { text: "hello", is_echo: true },
            },
          ],
        },
      ],
    };

    expect(extractInstagramWebhookMetadata(payload)).toBeNull();
  });

  it("finds existing instagram conversation", async () => {
    vi.mocked(supabase.from).mockReturnValueOnce(
      conversationSelectChain({ data: { id: "conv-1", lead_id: "lead-1" }, error: null })
    );

    const result = await findOrCreateInstagramConversation("sender-1", "ws-1", "bot-1");

    expect(result).toEqual({ conversation_id: "conv-1", lead_id: "lead-1", is_new: false });
  });

  it("creates lead and conversation when missing", async () => {
    vi.mocked(supabase.from)
      .mockReturnValueOnce(conversationSelectChain({ data: null, error: null }))
      .mockReturnValueOnce(leadSelectChain({ data: null, error: null }))
      .mockReturnValueOnce(leadInsertChain({ data: { id: "lead-2" }, error: null }))
      .mockReturnValueOnce(conversationInsertChain({ data: { id: "conv-2" }, error: null }));

    const result = await findOrCreateInstagramConversation("sender-2", "ws-1", "bot-1");

    expect(result).toEqual({ conversation_id: "conv-2", lead_id: "lead-2", is_new: true });
  });
});
