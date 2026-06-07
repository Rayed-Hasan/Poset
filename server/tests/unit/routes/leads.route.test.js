// =============================================================================
// Unit Tests - Leads Routes (handler-level)
// server/tests/unit/routes/leads.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: vi.fn() },
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import router from "../../../routes/leads.js";
import { createMockRequest, createMockResponse, createMockNext } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

function queryChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}

describe("leads route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET / returns paginated lead list", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({
        data: [{ id: "lead-1", name: "Asha", score: 85 }],
        error: null,
        count: 1,
      })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      query: {
        sort: "created_at",
        order: "desc",
        page: 1,
        limit: 25,
        search: "Asha",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      data: [{ id: "lead-1", name: "Asha", score: 85 }],
      total: 1,
      page: 1,
      limit: 25,
    });
  });

  it("GET / forwards list query errors", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "query fail" }, count: 0 })
    );

    const req = createMockRequest({ workspaceId: "ws-1", query: { sort: "created_at", order: "desc", page: 1, limit: 25 } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 500, message: "Failed to retrieve leads." })
    );
  });

  it("GET /:id returns lead with conversations and notes", async () => {
    const handler = getRouteHandler(router, "get", "/:id");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(
        queryChain({
          data: { id: "lead-1", name: "Asha", workspace_id: "ws-1" },
          error: null,
        })
      )
      .mockReturnValueOnce(
        queryChain({ data: [{ id: "conv-1" }], error: null })
      )
      .mockReturnValueOnce(
        queryChain({ data: [{ id: "note-1", content: "important" }], error: null })
      );

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "lead-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      data: {
        id: "lead-1",
        name: "Asha",
        workspace_id: "ws-1",
        conversations: [{ id: "conv-1" }],
        notes: [{ id: "note-1", content: "important" }],
      },
    });
  });

  it("GET /:id returns 404 when lead does not exist", async () => {
    const handler = getRouteHandler(router, "get", "/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "not found" } })
    );

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "lead-404" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, code: "NOT_FOUND" }));
  });

  it("PATCH /:id updates lead", async () => {
    const handler = getRouteHandler(router, "patch", "/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "lead-1", status: "qualified" }, error: null })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      params: { id: "lead-1" },
      body: { status: "qualified" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ data: { id: "lead-1", status: "qualified" } });
  });

  it("PATCH /:id forwards update errors", async () => {
    const handler = getRouteHandler(router, "patch", "/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "update failed" } })
    );

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "lead-1" }, body: { status: "lost" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 500, message: "Failed to update lead." })
    );
  });

  it("GET /export returns CSV with correct headers", async () => {
    const handler = getRouteHandler(router, "get", "/export");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({
        data: [
          {
            id: "lead-1",
            name: "Asha",
            email: "asha@test.com",
            phone: "+91999",
            channel: "whatsapp",
            status: "new",
            score: 85,
            query_summary: "Asked about pricing",
            tags: ["hot"],
            created_at: "2024-01-01",
            updated_at: "2024-01-02",
          },
        ],
        error: null,
      })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      query: { sort: "created_at", order: "desc", page: 1, limit: 25 },
    });
    const res = createMockResponse();
    res.setHeader = vi.fn();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "text/csv; charset=utf-8");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.send).toHaveBeenCalledWith(expect.stringContaining("ID,Name,Email,Phone,Channel,Status"));
    expect(res.send).toHaveBeenCalledWith(expect.stringContaining("asha@test.com"));
  });

  it("GET /export forwards query errors", async () => {
    const handler = getRouteHandler(router, "get", "/export");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "db err" } })
    );

    const req = createMockRequest({ workspaceId: "ws-1", query: { sort: "created_at", order: "desc", page: 1, limit: 25 } });
    const res = createMockResponse();
    res.setHeader = vi.fn();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 500, message: "Failed to export leads." })
    );
  });

  it("GET /pipeline returns pipeline data", async () => {
    const handler = getRouteHandler(router, "get", "/pipeline");

    // cacheFetch will call the factory → supabaseAdmin.rpc
    vi.mocked(supabaseAdmin.from).mockReturnValue({
      rpc: vi.fn(),
    });
    // Mock supabaseAdmin.rpc directly if used
    supabaseAdmin.rpc = vi.fn().mockResolvedValue({
      data: [{ status: "new", count: 5 }],
      error: null,
    });

    const req = createMockRequest({ workspaceId: "ws-1" });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
  });
});
