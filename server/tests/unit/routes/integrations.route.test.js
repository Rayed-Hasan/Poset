// =============================================================================
// Unit Tests - Integrations Routes (handler-level)
// server/tests/unit/routes/integrations.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
}));

import { supabase } from "../../../supabaseClient.js";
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
      json: vi.fn().mockResolvedValue({ id: "17841400000000000", username: "velora_ig" }),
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
      json: vi.fn().mockResolvedValue({ id: "17841400000000000", username: "velora_ig" }),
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

  it("GET / returns integrations list", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({
        data: [{ id: "int-1", channel: "whatsapp", status: "connected" }],
        error: null,
      })
    );

    const req = createMockRequest({ workspaceId: "ws-1" });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      integrations: [{ id: "int-1", channel: "whatsapp", status: "connected" }],
      total: 1,
    });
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
});
