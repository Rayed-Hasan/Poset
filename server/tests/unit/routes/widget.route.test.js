// =============================================================================
// Unit Tests - Widget Routes
// server/tests/unit/routes/widget.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: { from: vi.fn(), rpc: vi.fn() },
}));

vi.mock("../../../middleware/planGuard.js", () => ({
  normalizePlan: vi.fn((plan) => plan || "starter"),
}));

vi.mock("../../../routes/message.js", () => ({
  runAIPipeline: vi.fn().mockResolvedValue({
    reply: "Test reply",
    intent: "greeting",
    confidence: 0.9,
    handoff: false,
  }),
}));

vi.mock("../../../routes/billing.js", () => ({
  PLAN_LIMITS: {
    starter: { api_access: false },
    growth: { api_access: false },
    scale: { api_access: true },
  },
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import router from "../../../routes/widget.js";
import { createMockRequest, createMockResponse } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

function queryChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}

describe("widget route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST /verify-installation detects modern widget and exact bot key", async () => {
    const handler = getRouteHandler(router, "post", "/verify-installation");

    // stub global fetch
    const mockResp = {
      ok: true,
      status: 200,
      url: "https://example.com/",
      text: vi.fn().mockResolvedValue('<script src="/widget/poset-widget.min.js" data-bot-key="abc123"></script>'),
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(mockResp));

    const req = createMockRequest({ body: { url: "https://example.com", bot_key: "abc123" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        installed: true,
        checks: expect.objectContaining({
          has_modern_script: true,
          has_exact_bot_key: true,
        }),
      })
    );
  });

  it("POST /verify-installation rejects private/localhost targets", async () => {
    const handler = getRouteHandler(router, "post", "/verify-installation");

    const req = createMockRequest({ body: { url: "http://localhost:3000" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toMatch(/Cannot verify private or local/i);
  });

  it("GET /config returns bot details when found and 404 when missing", async () => {
    const handler = getRouteHandler(router, "get", "/config");

    // Successful bot lookup
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "bot-1", name: "Test Bot", trigger_greeting: null }, error: null })
    );

    const req = createMockRequest({ query: { bot_id: "bot-1" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ id: "bot-1", name: "Test Bot" }),
      })
    );

    // Bot missing
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: null, error: { message: "not found" } }));

    const req2 = createMockRequest({ query: { bot_id: "missing-bot" } });
    const res2 = createMockResponse();
    const next2 = vi.fn();

    await handler(req2, res2, next2);
    expect(next2).toHaveBeenCalled();
  });

  it("POST /chat returns AI pipeline result", async () => {
    const handler = getRouteHandler(router, "post", "/chat");

    const req = createMockRequest({ body: { message: "hello", visitor_id: "v1" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({ reply: "Test reply", intent: "greeting" }),
      })
    );
  });

  it("POST /message creates convo, runs AI pipeline and returns reply", async () => {
    const handler = getRouteHandler(router, "post", "/message");

    // Sequence of DB responses used by handler
    // 1) No activeConversationId -> insert new conversation
    vi.mocked(supabaseAdmin.from)
      // 1) insert new conversation
      .mockReturnValueOnce(queryChain({ data: { id: "conv-1" }, error: null }))
      // 2) currentConvo status check
      .mockReturnValueOnce(queryChain({ data: { status: "active" }, error: null }))
      // 3) insert user message
      .mockReturnValueOnce(queryChain({ data: null }))
      // 4) fetch messages history
      .mockReturnValueOnce(queryChain({ data: [] }))
      // 5) insert assistant message
      .mockReturnValueOnce(queryChain({ data: null }))
      // 6) update conversations
      .mockReturnValueOnce(queryChain({ data: null }));

    const req = createMockRequest({ body: { visitor_id: "v1", message: "hi there" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ reply: "Test reply" }),
      })
    );
  });

  it("POST /verify-installation rejects invalid URL protocols", async () => {
    const handler = getRouteHandler(router, "post", "/verify-installation");

    const req = createMockRequest({ body: { url: "ftp://example.com" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
    const err = next.mock.calls[0][0];
    expect(err.message).toMatch(/http\/https/i);
  });

  it("POST /verify-installation detects legacy widget script", async () => {
    const handler = getRouteHandler(router, "post", "/verify-installation");

    const mockResp = {
      ok: true,
      status: 200,
      url: "https://example.com/",
      text: vi.fn().mockResolvedValue('<script src="/widget.js" data-bot-key="abc123"></script>'),
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(mockResp));

    const req = createMockRequest({ body: { url: "https://example.com", bot_key: "abc123" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        checks: expect.objectContaining({
          has_legacy_script: true,
          has_exact_bot_key: true,
        }),
      })
    );
  });

  it("GET /config returns 400 when bot_id is missing", async () => {
    const handler = getRouteHandler(router, "get", "/config");

    const req = createMockRequest({ query: {} });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
    const err = next.mock.calls[0][0];
    expect(err.statusCode).toBe(400);
  });

  it("POST /chat handles AI pipeline errors", async () => {
    const handler = getRouteHandler(router, "post", "/chat");

    const { runAIPipeline } = await import("../../../routes/message.js");
    vi.mocked(runAIPipeline).mockRejectedValueOnce(new Error("AI pipeline failed"));

    const req = createMockRequest({ body: { message: "hello", visitor_id: "v1" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it("POST /message uses existing conversation when provided", async () => {
    const handler = getRouteHandler(router, "post", "/message");

    vi.mocked(supabaseAdmin.from)
      // 1) fetch existing conversation
      .mockReturnValueOnce(queryChain({ data: { id: "conv-1", status: "active", visitor_id: "v1" }, error: null }))
      // 2) currentConvo status check
      .mockReturnValueOnce(queryChain({ data: { status: "active" }, error: null }))
      // 3) insert user message
      .mockReturnValueOnce(queryChain({ data: null }))
      // 4) fetch messages history
      .mockReturnValueOnce(queryChain({ data: [] }))
      // 5) insert assistant message
      .mockReturnValueOnce(queryChain({ data: null }))
      // 6) update conversations
      .mockReturnValueOnce(queryChain({ data: null }));

    const req = createMockRequest({ body: { visitor_id: "v1", message: "hi", conversation_id: "conv-1" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("POST /message handles handed off conversations", async () => {
    const handler = getRouteHandler(router, "post", "/message");

    vi.mocked(supabaseAdmin.from)
      // 1) fetch existing conversation
      .mockReturnValueOnce(queryChain({ data: { id: "conv-1", status: "handed_off", visitor_id: "v1" }, error: null }))
      // 2) insert user message
      .mockReturnValueOnce(queryChain({ data: null }));

    const req = createMockRequest({ body: { visitor_id: "v1", message: "hi", conversation_id: "conv-1" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it("POST /message handles stale conversation IDs", async () => {
    const handler = getRouteHandler(router, "post", "/message");

    vi.mocked(supabaseAdmin.from)
      // 1) fetch existing conversation - returns null (stale)
      .mockReturnValueOnce(queryChain({ data: null, error: null }))
      // 2) insert new conversation
      .mockReturnValueOnce(queryChain({ data: { id: "conv-2" }, error: null }))
      // 3) currentConvo status check
      .mockReturnValueOnce(queryChain({ data: { status: "active" }, error: null }))
      // 4) insert user message
      .mockReturnValueOnce(queryChain({ data: null }))
      // 5) fetch messages history
      .mockReturnValueOnce(queryChain({ data: [] }))
      // 6) insert assistant message
      .mockReturnValueOnce(queryChain({ data: null }))
      // 7) update conversations
      .mockReturnValueOnce(queryChain({ data: null }));

    const req = createMockRequest({ body: { visitor_id: "v1", message: "hi", conversation_id: "stale-conv" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("POST /message handles conversation creation errors", async () => {
    const handler = getRouteHandler(router, "post", "/message");

    vi.mocked(supabaseAdmin.from)
      // 1) fetch existing conversation - returns null
      .mockReturnValueOnce(queryChain({ data: null, error: null }))
      // 2) insert new conversation - fails
      .mockReturnValueOnce(queryChain({ data: null, error: { message: "insert failed" } }));

    const req = createMockRequest({ body: { visitor_id: "v1", message: "hi" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it("POST /verify-installation handles target unreachable error", async () => {
    const handler = getRouteHandler(router, "post", "/verify-installation");

    const mockResp = {
      ok: false,
      status: 404,
      text: vi.fn().mockResolvedValue("Not Found"),
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(mockResp));

    const req = createMockRequest({ body: { url: "https://example.com" } });
    const res = createMockResponse();
    const next = vi.fn();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
    const err = next.mock.calls[0][0];
    expect(err.message).toMatch(/404/i);
  });
});
