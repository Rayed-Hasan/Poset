// =============================================================================
// Unit Tests — Automation Routes (handler-level)
// server/tests/unit/routes/automation.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Module mocks ─────────────────────────────────────────────────────────────
vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: { from: vi.fn() },
}));

vi.mock("../../../services/automation/auditService.js", () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../../middleware/planGuard.js", () => ({
  requirePlanAtLeast: vi.fn(() => (req, res, next) => next()),
  normalizePlan: vi.fn((plan) => plan || "starter"),
  PLAN_PRIORITY: { starter: 1, growth: 2, scale: 3 },
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import router from "../../../routes/automation.js";
import { createMockRequest, createMockResponse, createMockNext } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

// ── Helper: chainable supabase mock ──────────────────────────────────────────
function queryChain(result, extra = {}) {
  return {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve({ ...result, ...extra }).then(onFulfilled),
    ...extra,
  };
}

describe("automation route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ─── GET /rules — List rules ──────────────────────────────────────────────
  describe("GET /rules", () => {
    it("returns paginated rule list", async () => {
      const handler = getRouteHandler(router, "get", "/rules");

      const rulesData = [
        {
          id: "r1",
          name: "Rule 1",
          trigger_type: "onNewMessage",
          action_type: "email",
          is_active: true,
        },
      ];

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain(null, {
          data: rulesData,
          error: null,
          count: 1,
          then: (fn) => Promise.resolve({ data: rulesData, error: null, count: 1 }).then(fn),
        })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        query: { page: 1, limit: 25 },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ id: "r1", trigger: "onNewMessage" }),
          ]),
          total: 1,
        })
      );
    });

    it("forwards error when DB query fails", async () => {
      const handler = getRouteHandler(router, "get", "/rules");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain(null, {
          data: null,
          error: { message: "db error" },
          count: null,
          then: (fn) => Promise.resolve({ data: null, error: { message: "db error" }, count: null }).then(fn),
        })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        query: { page: 1, limit: 25 },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 500 })
      );
    });

    it("handles empty rules list", async () => {
      const handler = getRouteHandler(router, "get", "/rules");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain(null, {
          data: [],
          error: null,
          count: 0,
          then: (fn) => Promise.resolve({ data: [], error: null, count: 0 }).then(fn),
        })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        query: { page: 1, limit: 25 },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: [],
          total: 0,
        })
      );
    });
  });

  // ─── POST /rules — Create rule ────────────────────────────────────────────
  describe("POST /rules", () => {
    const validRuleBody = {
      bot_id: "b1a2c3d4-e5f6-7890-abcd-ef1234567890",
      name: "Test Rule",
      trigger_type: "onNewMessage",
      condition: { logic: "and", conditions: [{ field: "score", operator: "gte", value: 70 }] },
      action_type: "email",
      action_config: {},
      is_active: true,
    };

    it("creates rule and returns 201", async () => {
      const handler = getRouteHandler(router, "post", "/rules");

      vi.mocked(supabaseAdmin.from)
        // 1) bot lookup
        .mockReturnValueOnce(queryChain({ data: { id: validRuleBody.bot_id }, error: null }))
        // 2) workflow capacity check (count active rules)
        .mockReturnValueOnce(queryChain(null, { count: 0 }))
        // 3) insert rule
        .mockReturnValueOnce(
          queryChain({
            data: { id: "new-rule", ...validRuleBody },
            error: null,
          })
        );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        user: { id: "u1" },
        body: validRuleBody,
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ id: "new-rule" }) })
      );
    });

    it("returns 404 when bot is not found", async () => {
      const handler = getRouteHandler(router, "post", "/rules");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: null, error: { message: "not found" } })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        user: { id: "u1" },
        body: validRuleBody,
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 404, code: "BOT_NOT_FOUND" })
      );
    });

    it("blocks webhook action on non-scale plan", async () => {
      const handler = getRouteHandler(router, "post", "/rules");

      vi.mocked(supabaseAdmin.from)
        // 1) bot lookup
        .mockReturnValueOnce(queryChain({ data: { id: validRuleBody.bot_id }, error: null }))
        // 2) workflow capacity check
        .mockReturnValueOnce(queryChain(null, { count: 0 }));

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        user: { id: "u1" },
        body: { ...validRuleBody, action_type: "webhook" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 403, code: "PLAN_UPGRADE_REQUIRED" })
      );
    });
  });

  // ─── GET /rules/:id — Get single rule ─────────────────────────────────────
  describe("GET /rules/:id", () => {
    it("returns rule with stats and recent logs", async () => {
      const handler = getRouteHandler(router, "get", "/rules/:id");

      vi.mocked(supabaseAdmin.from)
        // 1) fetch rule
        .mockReturnValueOnce(
          queryChain({
            data: { id: "r1", name: "Rule A", trigger_type: "onNewMessage" },
            error: null,
          })
        )
        // 2) total runs count
        .mockReturnValueOnce(
          queryChain(null, {
            count: 10,
            then: (fn) => Promise.resolve({ count: 10 }).then(fn),
          })
        )
        // 3) success runs count
        .mockReturnValueOnce(
          queryChain(null, {
            count: 8,
            then: (fn) => Promise.resolve({ count: 8 }).then(fn),
          })
        )
        // 4) recent logs
        .mockReturnValueOnce(
          queryChain({
            data: [{ id: "log-1", status: "success" }],
            error: null,
          })
        );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        params: { id: "r1" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            id: "r1",
            stats: expect.objectContaining({
              total_runs: 10,
              success_runs: 8,
              failure_runs: 2,
              success_rate: 80,
            }),
          }),
        })
      );
    });

    it("returns 404 when rule not found", async () => {
      const handler = getRouteHandler(router, "get", "/rules/:id");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: null, error: { message: "not found" } })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        params: { id: "missing" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 404, code: "NOT_FOUND" })
      );
    });
  });

  // ─── PATCH /rules/:id/toggle ──────────────────────────────────────────────
  describe("PATCH /rules/:id/toggle", () => {
    it("toggles rule from active to inactive", async () => {
      const handler = getRouteHandler(router, "patch", "/rules/:id/toggle");

      vi.mocked(supabaseAdmin.from)
        // 1) fetch current state
        .mockReturnValueOnce(
          queryChain({ data: { id: "r1", is_active: true }, error: null })
        )
        // 2) workflow capacity check (not needed when deactivating)
        // 3) update
        .mockReturnValueOnce(
          queryChain({ data: { id: "r1", is_active: false }, error: null })
        );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        user: { id: "u1" },
        params: { id: "r1" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ is_active: false }),
        })
      );
    });

    it("returns 404 when rule not found", async () => {
      const handler = getRouteHandler(router, "patch", "/rules/:id/toggle");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: null, error: { message: "not found" } })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        user: { id: "u1" },
        params: { id: "missing" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 404 })
      );
    });
  });

  // ─── DELETE /rules/:id ────────────────────────────────────────────────────
  describe("DELETE /rules/:id", () => {
    it("deletes rule and returns id", async () => {
      const handler = getRouteHandler(router, "delete", "/rules/:id");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: { id: "r1", name: "Test" }, error: null })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        user: { id: "u1" },
        params: { id: "r1" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Rule deleted.", id: "r1" })
      );
    });

    it("returns 404 when rule not found", async () => {
      const handler = getRouteHandler(router, "delete", "/rules/:id");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: null, error: { message: "not found" } })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        user: { id: "u1" },
        params: { id: "missing" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 404 })
      );
    });
  });

  // ─── GET /logs — List logs ────────────────────────────────────────────────
  describe("GET /logs", () => {
    it("returns paginated log list with normalized data", async () => {
      const handler = getRouteHandler(router, "get", "/logs");

      const logsData = [
        {
          id: "log-1",
          trigger_type: "onNewMessage",
          action_type: "email",
          status: "success",
          rules: { name: "My Rule" },
        },
      ];

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain(null, {
          data: logsData,
          error: null,
          count: 1,
          then: (fn) => Promise.resolve({ data: logsData, error: null, count: 1 }).then(fn),
        })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        query: { page: 1, limit: 25 },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({
              trigger: "onNewMessage",
              rule_name: "My Rule",
            }),
          ]),
        })
      );
    });
  });

  // ─── GET /stats — Summary metrics ─────────────────────────────────────────
  describe("GET /stats", () => {
    it("returns aggregated automation stats", async () => {
      const handler = getRouteHandler(router, "get", "/stats");

      // 9 parallel supabase calls
      for (let i = 0; i < 9; i++) {
        const isLastCall = i === 8;
        vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
          queryChain(null, {
            count: isLastCall ? undefined : i + 1,
            data: isLastCall
              ? [{ id: "log-1", trigger_type: "onNewMessage", status: "success" }]
              : undefined,
            then: (fn) =>
              Promise.resolve({
                count: isLastCall ? undefined : i + 1,
                data: isLastCall
                  ? [{ id: "log-1", trigger_type: "onNewMessage", status: "success" }]
                  : undefined,
              }).then(fn),
          })
        );
      }

      const req = createMockRequest({ workspaceId: "ws-1", workspacePlan: "growth" });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            rules: expect.objectContaining({ total: expect.any(Number) }),
            executions: expect.objectContaining({ total: expect.any(Number) }),
            by_action: expect.objectContaining({
              slack: expect.any(Number),
              email: expect.any(Number),
              webhook: expect.any(Number),
            }),
          }),
        })
      );
    });

    it("handles logs endpoint database errors", async () => {
      const handler = getRouteHandler(router, "get", "/logs");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain(null, {
          data: null,
          error: { message: "db error" },
          count: null,
          then: (fn) => Promise.resolve({ data: null, error: { message: "db error" }, count: null }).then(fn),
        })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        query: { page: 1, limit: 25 },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(next).toHaveBeenCalled();
    });

    it("handles empty logs list", async () => {
      const handler = getRouteHandler(router, "get", "/logs");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain(null, {
          data: [],
          error: null,
          count: 0,
          then: (fn) => Promise.resolve({ data: [], error: null, count: 0 }).then(fn),
        })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        workspacePlan: "growth",
        query: { page: 1, limit: 25 },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: [],
          total: 0,
        })
      );
    });
  });
});
