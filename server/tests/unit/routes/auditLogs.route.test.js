import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../../middleware/auth.js", () => ({
  verifyJWT: vi.fn((req, res, next) => next()),
  requireWorkspace: vi.fn((req, res, next) => next()),
  requireRole: vi.fn(() => (req, res, next) => next()),
}));

vi.mock("../../../../middleware/validate.js", () => ({
  validateQuery: vi.fn(() => (req, res, next) => next()),
  validateBody: vi.fn(() => (req, res, next) => next()),
}));

import { supabaseAdmin } from "../../../../supabaseClient.js";

vi.mock("../../../../supabaseClient.js", () => ({
  supabaseAdmin: {
    from: vi.fn(),
  },
}));

import router from "../../../../routes/auditLogs.js";
import { getRouteHandler } from "./routeTestUtils.js";

function queryChain(result, count = null) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    then: (onFulfilled) => Promise.resolve({ ...result, count }).then(onFulfilled),
  };
}

describe("auditLogs route handlers", () => {
  let createMockRequest;
  let createMockResponse;
  let createMockNext;

  beforeEach(() => {
    vi.clearAllMocks();

    createMockRequest = (overrides = {}) => ({
      workspaceId: overrides.workspaceId || "ws-1",
      user: overrides.user || { id: "u-1" },
      query: { page: 1, limit: 50, ...overrides.query },
      ...overrides,
    });

    createMockResponse = () => {
      const res = {};
      res.status = vi.fn().mockReturnValue(res);
      res.json = vi.fn().mockReturnValue(res);
      res.send = vi.fn().mockReturnValue(res);
      return res;
    };

    createMockNext = () => vi.fn();
  });

  describe("GET /", () => {
    it("returns audit logs successfully", async () => {
      const handler = getRouteHandler(router, "get", "/");
      const req = createMockRequest();
      const res = createMockResponse();
      const next = createMockNext();

      vi.mocked(supabaseAdmin.from).mockReturnValue(
        queryChain({ data: [{ id: "log-1" }], error: null }, 1)
      );

      await handler(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        data: [{ id: "log-1" }],
        total: 1,
        page: 1,
        limit: 50,
      });
    });

    it("applies query filters when provided", async () => {
      const handler = getRouteHandler(router, "get", "/");
      const req = createMockRequest({
        query: {
          page: 2,
          limit: 10,
          action: "login",
          resource_type: "user",
          resource_id: "res-1",
          user_id: "u-1",
          from: "2024-01-01T00:00:00Z",
          to: "2024-01-02T00:00:00Z",
        },
      });
      const res = createMockResponse();
      const next = createMockNext();

      const chain = queryChain({ data: [], error: null }, 0);
      vi.mocked(supabaseAdmin.from).mockReturnValue(chain);

      await handler(req, res, next);

      expect(chain.eq).toHaveBeenCalledWith("action", "login");
      expect(chain.eq).toHaveBeenCalledWith("resource_type", "user");
      expect(chain.eq).toHaveBeenCalledWith("resource_id", "res-1");
      expect(chain.eq).toHaveBeenCalledWith("user_id", "u-1");
      expect(chain.gte).toHaveBeenCalledWith("created_at", "2024-01-01T00:00:00Z");
      expect(chain.lte).toHaveBeenCalledWith("created_at", "2024-01-02T00:00:00Z");
      expect(chain.range).toHaveBeenCalledWith(10, 19);
    });

    it("throws AppError if database query fails", async () => {
      const handler = getRouteHandler(router, "get", "/");
      const req = createMockRequest();
      const res = createMockResponse();
      const next = createMockNext();

      vi.mocked(supabaseAdmin.from).mockReturnValue(
        queryChain({ data: null, error: new Error("DB fail") })
      );

      await handler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Failed to fetch audit logs." })
      );
    });
  });
});
