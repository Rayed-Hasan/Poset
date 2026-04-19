// =============================================================================
// Unit Tests - Bots Routes (handler-level)
// server/tests/unit/routes/bots.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: vi.fn() },
}));

vi.mock("../../../services/automation/auditService.js", () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import { logAuditEvent } from "../../../services/automation/auditService.js";
import router from "../../../routes/bots.js";
import { createMockRequest, createMockResponse, createMockNext } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

function queryChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}

describe("bots route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST / creates bot when within plan limit", async () => {
    const handler = getRouteHandler(router, "post", "/");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ count: 0, error: null }))
      .mockReturnValueOnce(queryChain({ data: { plan: "starter" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1", name: "Sales Bot" }, error: null }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        name: "Sales Bot",
        persona_prompt: "Be helpful",
        fallback_message: "Let me connect you",
        widget_config: {},
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ data: { id: "bot-1", name: "Sales Bot" } });
  });

  it("POST / returns 500 when count query fails", async () => {
    const handler = getRouteHandler(router, "post", "/");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ count: 0, error: { message: "count fail" } }));

    const req = createMockRequest({ workspaceId: "ws-1", body: { name: "Bot", persona_prompt: "x", fallback_message: "y" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });

  it("POST / returns 404 when workspace plan is missing", async () => {
    const handler = getRouteHandler(router, "post", "/");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ count: 0, error: null }))
      .mockReturnValueOnce(queryChain({ data: null, error: { message: "missing" } }));

    const req = createMockRequest({ workspaceId: "ws-1", body: { name: "Bot", persona_prompt: "x", fallback_message: "y" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it("POST / blocks bot creation when plan limit is reached", async () => {
    const handler = getRouteHandler(router, "post", "/");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ count: 1, error: null }))
      .mockReturnValueOnce(queryChain({ data: { plan: "starter" }, error: null }));

    const req = createMockRequest({ workspaceId: "ws-1", body: { name: "Bot", persona_prompt: "x", fallback_message: "y" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403, code: "PLAN_LIMIT_REACHED" }));
  });

  it("POST / returns 500 when insert fails", async () => {
    const handler = getRouteHandler(router, "post", "/");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ count: 0, error: null }))
      .mockReturnValueOnce(queryChain({ data: { plan: "growth" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: null, error: { message: "insert fail" } }));

    const req = createMockRequest({ workspaceId: "ws-1", body: { name: "Bot", persona_prompt: "x", fallback_message: "y" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });

  it("GET / returns bot list", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: [{ id: "bot-1" }], error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1" });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ data: [{ id: "bot-1" }] });
  });

  it("GET /:id returns 404 when bot not found", async () => {
    const handler = getRouteHandler(router, "get", "/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: null, error: { message: "not found" } }));

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "bot-404" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, code: "NOT_FOUND" }));
  });

  it("PATCH /:id handles success, not-found, and error branches", async () => {
    const handler = getRouteHandler(router, "patch", "/:id");

    // success
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: { id: "bot-1", name: "New" }, error: null }));
    let req = createMockRequest({ workspaceId: "ws-1", params: { id: "bot-1" }, body: { name: "New" } });
    let res = createMockResponse();
    let next = createMockNext();
    await handler(req, res, next);
    expect(res.status).toHaveBeenCalledWith(200);

    // not found
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: null, error: null }));
    req = createMockRequest({ workspaceId: "ws-1", params: { id: "bot-404" }, body: { name: "New" } });
    res = createMockResponse();
    next = createMockNext();
    await handler(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, code: "NOT_FOUND" }));

    // update error
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: null, error: { message: "update fail" } }));
    req = createMockRequest({ workspaceId: "ws-1", params: { id: "bot-1" }, body: { name: "New" } });
    res = createMockResponse();
    next = createMockNext();
    await handler(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });

  it("DELETE /:id handles not-found, delete-error, and success branches", async () => {
    const handler = getRouteHandler(router, "delete", "/:id");

    // not found
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: null, error: { message: "not found" } }));
    let req = createMockRequest({ workspaceId: "ws-1", params: { id: "bot-404" } });
    let res = createMockResponse();
    let next = createMockNext();
    await handler(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, code: "NOT_FOUND" }));

    // delete error
    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ error: { message: "delete fail" } }));
    req = createMockRequest({ workspaceId: "ws-1", params: { id: "bot-1" } });
    res = createMockResponse();
    next = createMockNext();
    await handler(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));

    // success
    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ error: null }));
    req = createMockRequest({ workspaceId: "ws-1", params: { id: "bot-1" } });
    res = createMockResponse();
    next = createMockNext();
    await handler(req, res, next);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("POST /:id/rotate-keys rotates API key and writes audit log", async () => {
    const handler = getRouteHandler(router, "post", "/:id/rotate-keys");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1", api_key: "old-key-123" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1", api_key: "new-key" }, error: null }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      params: { id: "bot-1" },
      user: { id: "user-1" },
      ip: "127.0.0.1",
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    const payload = res.json.mock.calls[0][0];
    expect(payload.message).toBe("API key rotated successfully.");
    expect(payload.new_api_key).toMatch(/^[a-f0-9]{64}$/);

    expect(logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        userId: "user-1",
        action: "bot.api_key_rotated",
        resourceType: "bot",
        resourceId: "bot-1",
        metadata: expect.objectContaining({
          old_key_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
          new_key_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
        }),
        ipAddress: "127.0.0.1",
      })
    );
  });

  it("POST /:id/rotate-keys returns 404 when bot is missing", async () => {
    const handler = getRouteHandler(router, "post", "/:id/rotate-keys");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: null, error: { message: "not found" } }));

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "bot-404" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, code: "NOT_FOUND" }));
  });

  it("POST /:id/rotate-keys returns 500 when key update fails", async () => {
    const handler = getRouteHandler(router, "post", "/:id/rotate-keys");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1", api_key: "old-key-123" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: null, error: { message: "update failed" } }));

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "bot-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 500, code: "API_KEY_ROTATION_FAILED" })
    );
  });
});
