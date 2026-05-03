// =============================================================================
// Unit Tests - Workspaces Routes (handler-level)
// server/tests/unit/routes/workspaces.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: vi.fn() },
}));

import { supabase, supabaseAdmin } from "../../../supabaseClient.js";
import router from "../../../routes/workspaces.js";
import { createMockRequest, createMockResponse, createMockNext } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

function queryChain(result, count = null) {
  return {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve({ ...result, count }).then(onFulfilled),
  };
}

describe("workspaces route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(supabase.from).mockReset();
    vi.mocked(supabaseAdmin.from).mockReset();
  });

  it("POST / creates workspace and membership", async () => {
    const handler = getRouteHandler(router, "post", "/");

    vi.mocked(supabase.from).mockReturnValueOnce(queryChain({ data: null, error: null }));
    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "ws-1", name: "Acme", slug: "acme" }, error: null }))
      .mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({
      user: { id: "user-1" },
      body: { name: "Acme", slug: "acme" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(next).not.toHaveBeenCalled();
  });

  it("POST / returns conflict when slug already exists", async () => {
    const handler = getRouteHandler(router, "post", "/");

    vi.mocked(supabase.from).mockReturnValueOnce(queryChain({ data: { id: "ws-existing" }, error: null }));

    const req = createMockRequest({ user: { id: "user-1" }, body: { name: "Acme", slug: "acme" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 409, code: "SLUG_TAKEN" }));
  });

  it("POST / rolls back workspace on membership insert failure", async () => {
    const handler = getRouteHandler(router, "post", "/");

    vi.mocked(supabase.from).mockReturnValueOnce(queryChain({ data: null, error: null }));
    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "ws-2", name: "Acme" }, error: null }))
      .mockReturnValueOnce(queryChain({ error: { message: "member insert failed" } }))
      .mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({ user: { id: "user-1" }, body: { name: "Acme", slug: "acme" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 500, message: "Failed to create workspace membership." })
    );
  });

  it("GET / returns empty array when user has no memberships", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: [], error: null }));

    const req = createMockRequest({ user: { id: "user-1" }, query: { page: 1, limit: 20 } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ data: [], total: 0, page: 1, limit: 20 });
    expect(next).not.toHaveBeenCalled();
  });

  it("GET / returns workspaces with attached user role", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(
        queryChain({
          data: [{ workspace_id: "ws-1", role: "admin" }],
          error: null,
        })
      )
      .mockReturnValueOnce(
        queryChain({
          data: [{ id: "ws-1", name: "Workspace 1" }],
          error: null,
        }, 1)
      );

    const req = createMockRequest({ user: { id: "user-1" }, query: { page: 1, limit: 20 } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      data: [{ 
        id: "ws-1", 
        name: "Workspace 1", 
        user_role: "admin",
        feature_flags: {
          concierge_enabled: false,
          self_serve_enabled: true,
        }
      }],
      total: 1,
      page: 1,
      limit: 20,
    });
  });

  it("GET /:id returns workspace details", async () => {
    const handler = getRouteHandler(router, "get", "/:id");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({ data: { id: "ws-1", name: "Workspace 1" }, error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", userRole: "admin", params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      data: { 
        id: "ws-1", 
        name: "Workspace 1", 
        user_role: "admin",
        feature_flags: {
          concierge_enabled: false,
          self_serve_enabled: true,
        }
      },
    });
  });

  it("PATCH /:id updates workspace", async () => {
    const handler = getRouteHandler(router, "patch", "/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "ws-1", name: "Renamed" }, error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", body: { name: "Renamed" }, params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ data: { id: "ws-1", name: "Renamed" } });
  });

  it("DELETE /:id deletes workspace", async () => {
    const handler = getRouteHandler(router, "delete", "/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "ws-1", name: "Workspace 1" }, error: null })
    );
    vi.mocked(supabase.from).mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ message: "Workspace deleted successfully." });
  });

  it("GET /:id/members returns members", async () => {
    const handler = getRouteHandler(router, "get", "/:id/members");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({
        data: [{ id: "m-1", role: "admin", users: { id: "user-1", email: "a@test.com" } }],
        error: null,
      })
    );

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      data: [{ id: "m-1", role: "admin", users: { id: "user-1", email: "a@test.com" } }],
    });
  });

  it("POST /:id/members invites a new member", async () => {
    const handler = getRouteHandler(router, "post", "/:id/members");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "user-2" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: null, error: null }))
      .mockReturnValueOnce(queryChain({ data: { id: "member-1", role: "member" }, error: null }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      user: { id: "admin-1" },
      params: { id: "ws-1" },
      body: { email: "new@example.com", role: "member" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ data: { id: "member-1", role: "member" } });
  });
});
