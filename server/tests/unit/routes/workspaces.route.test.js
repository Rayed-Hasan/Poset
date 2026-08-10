// =============================================================================
// Unit Tests - Workspaces Routes (expanded)
// server/tests/unit/routes/workspaces.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: vi.fn() },
}));

vi.mock("../../../services/automation/auditService.js", () => ({
  logAuditEvent: vi.fn(),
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
    is: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
    maybeSingle: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve({ ...result, count }).then(onFulfilled),
  };
}

describe("workspaces route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(supabase.from).mockReset();
    vi.mocked(supabaseAdmin.from).mockReset();
  });

  // --- POST / ---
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

  // --- GET / ---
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
          data: [{ id: "ws-1", name: "Workspace 1", settings: { feature_flags: {} } }],
          error: null,
        }, 1)
      );

    const req = createMockRequest({ user: { id: "user-1" }, query: { page: 1, limit: 20 } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ total: 1 }));
  });

  // --- GET /:id ---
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
  });

  // --- GET /:id/features ---
  it("GET /:id/features returns workspace features", async () => {
    const handler = getRouteHandler(router, "get", "/:id/features");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "ws-1", settings: { feature_flags: { concierge_enabled: true } } }, error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      data: {
        workspace_id: "ws-1",
        feature_flags: expect.objectContaining({ concierge_enabled: true }),
      },
    });
  });

  // --- PATCH /:id/features ---
  it("PATCH /:id/features updates workspace feature flags", async () => {
    const handler = getRouteHandler(router, "patch", "/:id/features");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "ws-1", settings: {} }, error: null }))
      .mockReturnValueOnce(queryChain({ data: { id: "ws-1", settings: { feature_flags: { self_serve_enabled: true } } }, error: null }));

    const req = createMockRequest({ workspaceId: "ws-1", user: { id: "user-1" }, params: { id: "ws-1" }, body: { self_serve_enabled: true } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  // --- PATCH /:id ---
  it("PATCH /:id updates workspace", async () => {
    const handler = getRouteHandler(router, "patch", "/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "ws-1", name: "Renamed" }, error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", user: { id: "u1" }, body: { name: "Renamed" }, params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  // --- DELETE /:id ---
  it("DELETE /:id deletes workspace", async () => {
    const handler = getRouteHandler(router, "delete", "/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "ws-1", name: "Workspace 1" }, error: null })
    );
    vi.mocked(supabase.from).mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({ workspaceId: "ws-1", user: { id: "u1" }, params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  // --- GET /:id/members ---
  it("GET /:id/members returns members", async () => {
    const handler = getRouteHandler(router, "get", "/:id/members");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({ data: [{ id: "m-1", role: "admin" }], error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  // --- POST /:id/members ---
  it("POST /:id/members invites a new member", async () => {
    const handler = getRouteHandler(router, "post", "/:id/members");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "user-2" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: null, error: null }))
      .mockReturnValueOnce(queryChain({ data: { id: "member-1", role: "member" }, error: null }));

    // mock for plan limits
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: null, error: null }, 1));

    const req = createMockRequest({
      workspaceId: "ws-1",
      user: { id: "admin-1" },
      params: { id: "ws-1" },
      body: { email: "new@example.com", role: "member" },
      workspacePlan: "scale",
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(201);
  });

  // --- POST /:id/invites ---
  it("POST /:id/invites creates a new invite link", async () => {
    const handler = getRouteHandler(router, "post", "/:id/invites");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "invite-1", role: "member" }, error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", userRole: "admin", user: { id: "u1" }, params: { id: "ws-1" }, body: { role: "member", expires_in_days: 7, max_uses: 1 } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ invite_url: expect.any(String) }),
    }));
  });

  // --- GET /:id/invites ---
  it("GET /:id/invites lists active invites", async () => {
    const handler = getRouteHandler(router, "get", "/:id/invites");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: [{ id: "invite-1" }], error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  // --- DELETE /:id/invites/:inviteId ---
  it("DELETE /:id/invites/:inviteId revokes an invite", async () => {
    const handler = getRouteHandler(router, "delete", "/:id/invites/:inviteId");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", user: { id: "u1" }, params: { id: "ws-1", inviteId: "inv-123" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  // --- POST /invites/:token/accept ---
  it("POST /invites/:token/accept accepts a valid invite", async () => {
    const handler = getRouteHandler(router, "post", "/invites/:token/accept");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "inv-1", workspace_id: "ws-1", role: "member", used_count: 0, max_uses: 1 }, error: null }))
      .mockReturnValueOnce(queryChain({ data: null, error: null })) // existing member check
      .mockReturnValueOnce(queryChain({ data: null, error: null })) // insert member
      .mockReturnValueOnce(queryChain({ data: null, error: null })); // update invite

    const req = createMockRequest({ user: { id: "user-1" }, params: { token: "secret-token" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ message: "Joined workspace successfully.", workspace_id: "ws-1" });
  });

  it("POST /invites/:token/accept returns 410 when used_count >= max_uses", async () => {
    const handler = getRouteHandler(router, "post", "/invites/:token/accept");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "inv-1", workspace_id: "ws-1", used_count: 1, max_uses: 1 }, error: null }));

    const req = createMockRequest({ user: { id: "user-1" }, params: { token: "secret-token" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 410 }));
  });

  it("POST / returns 500 when workspace creation fails", async () => {
    const handler = getRouteHandler(router, "post", "/");

    vi.mocked(supabase.from).mockReturnValueOnce(queryChain({ data: null, error: null }));
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "DB error" } })
    );

    const req = createMockRequest({
      user: { id: "user-1" },
      body: { name: "Acme", slug: "acme" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it("GET / returns 500 when membership query fails", async () => {
    const handler = getRouteHandler(router, "get", "/");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "DB error" } })
    );

    const req = createMockRequest({ user: { id: "user-1" }, query: { page: 1, limit: 20 } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it("GET /:id returns 404 when workspace not found", async () => {
    const handler = getRouteHandler(router, "get", "/:id");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "not found" } })
    );

    const req = createMockRequest({ workspaceId: "ws-1", userRole: "admin", params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it("PATCH /:id returns 500 when workspace not found", async () => {
    const handler = getRouteHandler(router, "patch", "/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "not found" } })
    );

    const req = createMockRequest({ workspaceId: "ws-1", user: { id: "u1" }, body: { name: "Renamed" }, params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });

  it("DELETE /:id handles deletion errors", async () => {
    const handler = getRouteHandler(router, "delete", "/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "ws-1", name: "Workspace 1" }, error: null })
    );
    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "delete failed" } })
    );

    const req = createMockRequest({ workspaceId: "ws-1", user: { id: "u1" }, params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it("PATCH /:id/features returns 404 when workspace not found", async () => {
    const handler = getRouteHandler(router, "patch", "/:id/features");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "not found" } })
    );

    const req = createMockRequest({ workspaceId: "ws-1", user: { id: "user-1" }, params: { id: "ws-1" }, body: { self_serve_enabled: true } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it("POST /:id/members returns 404 when user not found", async () => {
    const handler = getRouteHandler(router, "post", "/:id/members");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "user not found" } })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      user: { id: "admin-1" },
      params: { id: "ws-1" },
      body: { email: "new@example.com", role: "member" },
      workspacePlan: "scale",
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it("POST /:id/members returns 409 when user already member", async () => {
    const handler = getRouteHandler(router, "post", "/:id/members");

    vi.mocked(supabase.from)
      .mockReturnValueOnce(queryChain({ data: { id: "user-2" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: { id: "existing-member" }, error: null }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      user: { id: "admin-1" },
      params: { id: "ws-1" },
      body: { email: "new@example.com", role: "member" },
      workspacePlan: "scale",
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 409 }));
  });

  it("POST /invites/:token/accept returns 404 when invite not found", async () => {
    const handler = getRouteHandler(router, "post", "/invites/:token/accept");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "not found" } })
    );

    const req = createMockRequest({ user: { id: "user-1" }, params: { token: "invalid-token" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it("GET /:id/members handles empty member list", async () => {
    const handler = getRouteHandler(router, "get", "/:id/members");

    vi.mocked(supabase.from).mockReturnValueOnce(
      queryChain({ data: [], error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ data: [] }));
  });

  it("GET /:id/invites handles empty invite list", async () => {
    const handler = getRouteHandler(router, "get", "/:id/invites");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: [], error: null })
    );

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "ws-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ data: [] }));
  });
});
