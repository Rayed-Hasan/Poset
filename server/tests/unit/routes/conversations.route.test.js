// =============================================================================
// Unit Tests - Conversations Routes (handler-level)
// server/tests/unit/routes/conversations.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: vi.fn() },
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import router from "../../../routes/conversations.js";
import { createMockRequest, createMockResponse, createMockNext } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

function queryChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue(result),
    single: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}

describe("conversations route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET / returns paginated conversations with preview fields", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({
        data: [
          {
            id: "conv-1",
            visitor_id: "visitor-1",
            leads: { id: "lead-1", name: "Priya" },
            messages: [{ content: "Last user message", role: "user" }],
            last_message_at: "2024-01-01T00:00:00Z",
          },
        ],
        error: null,
        count: 1,
      })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      query: { page: 1, limit: 20 },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        total: 1,
        page: 1,
        limit: 20,
      })
    );
  });

  it("GET / forwards query errors to next", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "db fail" }, count: 0 })
    );

    const req = createMockRequest({ workspaceId: "ws-1", query: { page: 1, limit: 20 } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 500, message: "Failed to retrieve conversations." })
    );
  });

  it("GET /:id/messages returns conversation details and messages", async () => {
    const handler = getRouteHandler(router, "get", "/:id/messages");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(
        queryChain({
          data: { id: "conv-1", channel: "whatsapp", status: "active" },
          error: null,
        })
      )
      .mockReturnValueOnce(
        queryChain({
          data: [{ id: "msg-1", role: "user", content: "Hello" }],
          error: null,
        })
      );

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "conv-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      conversation: { id: "conv-1", channel: "whatsapp", status: "active" },
      messages: [{ id: "msg-1", role: "user", content: "Hello" }],
    });
  });

  it("GET /:id/messages returns 404 when conversation is missing", async () => {
    const handler = getRouteHandler(router, "get", "/:id/messages");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "conv-404" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, code: "NOT_FOUND" }));
  });
});
