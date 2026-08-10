// =============================================================================
// Unit Tests - Integrations Routes (handler-level)
// server/tests/unit/routes/integrations.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: vi.fn() },
}));

vi.mock("../../../services/whatsapp/sender.js", () => ({
  sendWhatsAppMessage: vi.fn(),
  sendWhatsAppTemplateMessage: vi.fn(),
}));

vi.mock("../../../services/instagram/sender.js", () => ({
  sendInstagramMessage: vi.fn(),
}));

import { supabase } from "../../../supabaseClient.js";
import { sendWhatsAppMessage } from "../../../services/whatsapp/sender.js";
import { sendInstagramMessage } from "../../../services/instagram/sender.js";
import router from "../../../routes/integrations.js";
import { createMockRequest, createMockResponse, createMockNext } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

function queryChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    contains: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}

describe("integrations route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("POST /whatsapp/connect creates a new integration", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/connect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: null, error: null }))
      .mockReturnValueOnce(
        queryChain({
          data: {
            id: "int-1",
            meta_phone_number_id: "phone-1",
            status: "connected",
          },
          error: null,
        })
      );

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ id: "phone-1" }),
    });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "bot-1",
        meta_phone_number_id: "phone-1",
        meta_access_token: "token-1",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ id: "int-1", status: "connected" })
    );
  });

  it("POST /whatsapp/connect returns 404 when bot is missing", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/connect");

    vi.mocked(supabase.from).mockReturnValueOnce(queryChain({ data: null, error: { message: "not found" } }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "bot-404",
        meta_phone_number_id: "phone-1",
        meta_access_token: "token-1",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, code: "BOT_NOT_FOUND" }));
  });

  it("POST /whatsapp/connect blocks already connected phone", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/connect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: { id: "int-1", status: "connected" }, error: null }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "bot-1",
        meta_phone_number_id: "phone-1",
        meta_access_token: "token-1",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 409, code: "ALREADY_CONNECTED" }));
  });

  it("POST /whatsapp/connect updates existing disconnected integration", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/connect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: { id: "int-old", status: "disconnected" }, error: null }))
      .mockReturnValueOnce(
        queryChain({
          data: { id: "int-old", meta_phone_number_id: "phone-1", status: "connected" },
          error: null,
        })
      );

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ id: "phone-1" }),
    });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "bot-1",
        meta_phone_number_id: "phone-1",
        meta_access_token: "token-1",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ id: "int-old", status: "connected" }));
  });

  it("POST /whatsapp/connect fails when Meta credential check fails", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/connect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: null, error: null }));

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: vi.fn().mockResolvedValue({ error: { message: "Invalid access token" } }),
    });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "bot-1",
        meta_phone_number_id: "phone-1",
        meta_access_token: "bad-token",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, code: "META_CONNECTION_FAILED" }));
  });

  it("POST /instagram/connect creates a new integration", async () => {
    const handler = getRouteHandler(router, "post", "/instagram/connect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: null, error: null }))
      .mockReturnValueOnce(
        queryChain({
          data: {
            id: "ig-int-1",
            channel: "instagram",
            status: "connected",
            config: { instagram_business_account_id: "17841400000000000" },
          },
          error: null,
        })
      );

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ id: "17841400000000000", username: "poset_ig" }),
    });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "bot-1",
        instagram_business_account_id: "17841400000000000",
        instagram_access_token: "ig-token-1",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ id: "ig-int-1", channel: "instagram", status: "connected" })
    );
  });

  it("POST /instagram/connect blocks already connected account", async () => {
    const handler = getRouteHandler(router, "post", "/instagram/connect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: { id: "ig-int-1", status: "connected" }, error: null }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "bot-1",
        instagram_business_account_id: "17841400000000000",
        instagram_access_token: "ig-token-1",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 409, code: "ALREADY_CONNECTED" }));
  });

  it("POST /instagram/connect updates existing disconnected integration", async () => {
    const handler = getRouteHandler(router, "post", "/instagram/connect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: { id: "ig-int-old", status: "disconnected" }, error: null }))
      .mockReturnValueOnce(
        queryChain({
          data: {
            id: "ig-int-old",
            channel: "instagram",
            status: "connected",
            config: { instagram_business_account_id: "17841400000000000" },
          },
          error: null,
        })
      );

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ id: "17841400000000000", username: "poset_ig" }),
    });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "bot-1",
        instagram_business_account_id: "17841400000000000",
        instagram_access_token: "ig-token-1",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ id: "ig-int-old", channel: "instagram", status: "connected" })
    );
  });

  it("POST /instagram/connect fails when Meta credential check fails", async () => {
    const handler = getRouteHandler(router, "post", "/instagram/connect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: null, error: null }));

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: vi.fn().mockResolvedValue({ error: { message: "Invalid Instagram token" } }),
    });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "bot-1",
        instagram_business_account_id: "17841400000000000",
        instagram_access_token: "bad-ig-token",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 400, code: "INSTAGRAM_CONNECTION_FAILED" })
    );
  });

  it("POST /whatsapp/disconnect marks integration disconnected", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/disconnect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        queryChain({ data: { id: "int-1", channel: "whatsapp", status: "connected" }, error: null })
      )
      .mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: { integration_id: "int-1" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ id: "int-1", status: "disconnected" })
    );
  });

  it("POST /whatsapp/disconnect rejects wrong channel", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/disconnect");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({ data: { id: "int-1", channel: "email", status: "connected" }, error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", body: { integration_id: "int-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, code: "WRONG_CHANNEL" }));
  });

  it("POST /whatsapp/disconnect returns not found when integration is missing", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/disconnect");

    vi.mocked(supabase.from).mockReturnValueOnce(queryChain({ data: null, error: { message: "not found" } }));

    const req = createMockRequest({ workspaceId: "ws-1", body: { integration_id: "int-404" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, code: "INTEGRATION_NOT_FOUND" }));
  });

  it("POST /whatsapp/disconnect handles update failures", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/disconnect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        queryChain({ data: { id: "int-1", channel: "whatsapp", status: "connected" }, error: null })
      )
      .mockReturnValueOnce(queryChain({ error: { message: "update failed" } }));

    const req = createMockRequest({ workspaceId: "ws-1", body: { integration_id: "int-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: "Failed to disconnect: update failed" }));
  });

  it("POST /instagram/disconnect marks integration disconnected", async () => {
    const handler = getRouteHandler(router, "post", "/instagram/disconnect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        queryChain({
          data: { id: "ig-int-1", channel: "instagram", type: "instagram", status: "connected" },
          error: null,
        })
      )
      .mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({ workspaceId: "ws-1", body: { integration_id: "ig-int-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ id: "ig-int-1", status: "disconnected" })
    );
  });

  it("POST /instagram/disconnect rejects wrong channel", async () => {
    const handler = getRouteHandler(router, "post", "/instagram/disconnect");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({ data: { id: "ig-int-1", channel: "whatsapp", type: "whatsapp", status: "connected" }, error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", body: { integration_id: "ig-int-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, code: "WRONG_CHANNEL" }));
  });

  it("POST /whatsapp/test sends message and updates last_tested_at", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/test");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        queryChain({
          data: {
            id: "int-wa-1",
            channel: "whatsapp",
            status: "connected",
            meta_access_token: "wa-token",
            meta_phone_number_id: "wa-phone-id",
          },
          error: null,
        })
      )
      .mockReturnValueOnce(queryChain({ error: null }));

    vi.mocked(sendWhatsAppMessage).mockResolvedValueOnce({ messageId: "wamid.123" });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        integration_id: "int-wa-1",
        recipient_phone: "919999999999",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(sendWhatsAppMessage).toHaveBeenCalledWith(
      "wa-token",
      "wa-phone-id",
      "919999999999",
      expect.stringContaining("poset test message")
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, messageId: "wamid.123" })
    );
  });

  it("POST /instagram/test sends message and updates last_tested_at", async () => {
    const handler = getRouteHandler(router, "post", "/instagram/test");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        queryChain({
          data: {
            id: "int-ig-1",
            channel: "instagram",
            type: "instagram",
            status: "connected",
            meta_access_token: "ig-token",
            config: {
              instagram_business_account_id: "17841400000000000",
            },
          },
          error: null,
        })
      )
      .mockReturnValueOnce(queryChain({ error: null }));

    vi.mocked(sendInstagramMessage).mockResolvedValueOnce({ messageId: "igid.123" });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        integration_id: "int-ig-1",
        recipient_id: "1234567890",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(sendInstagramMessage).toHaveBeenCalledWith(
      "ig-token",
      "17841400000000000",
      "1234567890",
      expect.stringContaining("poset test message")
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, messageId: "igid.123" })
    );
  });

  it("GET / returns integrations list", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({
        data: [
          {
            id: "int-1",
            channel: "whatsapp",
            status: "connected",
            meta_phone_number_id: "phone-1",
            meta_access_token: "wa_secret_token",
            bot_id: "bot-1",
            config: {
              webhook_url: "https://hooks.slack.com/services/T/B/SECRET",
              instagram_access_token: "IG_SECRET_TOKEN",
            },
            created_at: "2026-01-01T00:00:00.000Z",
            connected_at: "2026-01-01T00:00:00.000Z",
            last_tested_at: "2026-01-02T00:00:00.000Z",
          },
        ],
        error: null,
      })
    );

    const req = createMockRequest({ workspaceId: "ws-1" });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      integrations: [
        {
          id: "int-1",
          channel: "whatsapp",
          type: undefined,
          status: "connected",
          meta_phone_number_id: "phone-1",
          bot_id: "bot-1",
          config: {
            webhook_url: "http...ET",
            instagram_access_token: "IG_S...EN",
          },
          created_at: "2026-01-01T00:00:00.000Z",
          connected_at: "2026-01-01T00:00:00.000Z",
          last_tested_at: "2026-01-02T00:00:00.000Z",
          credentials: {
            has_meta_access_token: true,
            has_instagram_access_token: true,
            has_webhook_url: true,
          },
        },
      ],
      total: 1,
    });
  });

  it("GET / never leaks raw webhook or access tokens", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({
        data: [
          {
            id: "int-2",
            channel: "instagram",
            status: "connected",
            meta_access_token: "META_SECRET_TOKEN",
            config: {
              instagram_access_token: "IG_SUPER_SECRET",
              nested: {
                token: "nested_secret",
              },
            },
          },
        ],
        error: null,
      })
    );

    const req = createMockRequest({ workspaceId: "ws-1" });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    const payload = res.json.mock.calls[0]?.[0];
    expect(payload.integrations[0].config.instagram_access_token).not.toBe("IG_SUPER_SECRET");
    expect(payload.integrations[0].config.nested.token).toMatch(/\.\.\./);
    expect(payload.integrations[0].credentials.has_meta_access_token).toBe(true);
  });

  it("GET / forwards list errors", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "fetch failed" } })
    );

    const req = createMockRequest({ workspaceId: "ws-1" });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: "Failed to fetch integrations: fetch failed" }));
  });

  it("POST /slack/connect creates a new Slack integration", async () => {
    const handler = getRouteHandler(router, "post", "/slack/connect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: null, error: null }))
      .mockReturnValueOnce(
        queryChain({
          data: {
            id: "slack-1",
            type: "slack",
            status: "connected",
            config: { webhook_url: "https://hooks.slack.com/services/123", label: "My Slack" },
          },
          error: null,
        })
      );

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: { webhook_url: "https://hooks.slack.com/services/123", label: "My Slack" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ id: "slack-1", channel: "slack", status: "connected" })
    );
  });

  it("POST /slack/connect updates an existing Slack integration", async () => {
    const handler = getRouteHandler(router, "post", "/slack/connect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "slack-1", status: "disconnected" }, error: null }))
      .mockReturnValueOnce(
        queryChain({
          data: {
            id: "slack-1",
            type: "slack",
            status: "connected",
          },
          error: null,
        })
      );

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: { webhook_url: "https://hooks.slack.com/services/123", channel_name: "#alerts" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ id: "slack-1", status: "connected" })
    );
  });

  it("POST /slack/disconnect disconnects a Slack integration", async () => {
    const handler = getRouteHandler(router, "post", "/slack/disconnect");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(
        queryChain({ data: { id: "slack-1", type: "slack", status: "connected" }, error: null })
      )
      .mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: { integration_id: "slack-1" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ id: "slack-1", status: "disconnected" })
    );
  });

  it("POST /slack/disconnect rejects wrong channel type", async () => {
    const handler = getRouteHandler(router, "post", "/slack/disconnect");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({ data: { id: "int-1", type: "whatsapp", status: "connected" }, error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", body: { integration_id: "int-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, code: "WRONG_CHANNEL" }));
  });

  it("POST /import-templates returns empty stats if no approved templates", async () => {
    const handler = getRouteHandler(router, "post", "/import-templates");

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: vi.fn().mockResolvedValue({ data: [{ status: "PENDING" }] }),
    });

    // Assume resolveTemplateImportBotId returns some botId
    vi.mocked(supabase.from).mockReturnValue(queryChain({ data: { id: "bot-1" }, error: null }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: { waba_id: "waba-1", access_token: "token-1", bot_id: "bot-1" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ imported: 0, skipped: 0, failed: 0 })
    );
  });

  it("POST /import-templates handles Meta API error responses", async () => {
    const handler = getRouteHandler(router, "post", "/import-templates");

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: vi.fn().mockResolvedValue("Unauthorized"),
    });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: { waba_id: "waba-1", access_token: "bad-token" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it("POST /whatsapp/template sends template message successfully", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/template");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({
        data: {
          id: "int-1",
          channel: "whatsapp",
          meta_phone_number_id: "phone-1",
          meta_access_token: "encrypted-token",
        },
        error: null,
      })
    );

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: vi.fn().mockResolvedValue({ message_id: "msg-1" }),
    });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        recipient_phone: "+15551234567",
        integration_id: "int-1",
        template_name: "welcome",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("POST /whatsapp/template handles template send failures", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp/template");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({
        data: {
          id: "int-1",
          channel: "whatsapp",
          meta_phone_number_id: "phone-1",
          meta_access_token: "encrypted-token",
        },
        error: null,
      })
    );

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: vi.fn().mockResolvedValue({ error: { message: "Invalid template" } }),
    });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        recipient_phone: "+15551234567",
        integration_id: "int-1",
        template_name: "invalid_template",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it("GET / returns integrations list successfully", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({
        data: [
          { id: "int-1", channel: "whatsapp", status: "connected" },
          { id: "int-2", channel: "instagram", status: "connected" },
        ],
        error: null,
      })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("GET / handles database query errors", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabase.from).mockReturnValueOnce(queryChain({ data: null, error: { message: "database error" } }));

    const req = createMockRequest({
      workspaceId: "ws-1",
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
  });
});
