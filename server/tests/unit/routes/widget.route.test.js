// =============================================================================
// Unit Tests - Widget Routes
// server/tests/unit/routes/widget.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: { from: vi.fn(), rpc: vi.fn() },
}));

vi.mock("../../../routes/message.js", () => ({
  runAIPipeline: vi.fn().mockResolvedValue({
    reply: "Test reply",
    intent: "greeting",
    confidence: 0.9,
    handoff: false,
  }),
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
});
