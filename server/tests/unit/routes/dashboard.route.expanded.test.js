// =============================================================================
// Unit Tests — Dashboard Routes (expanded handler-level coverage)
// server/tests/unit/routes/dashboard.route.expanded.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: { from: vi.fn(), rpc: vi.fn() },
}));

vi.mock("../../../lib/cache.js", () => ({
  cacheFetch: vi.fn((_key, _ttl, fetchFn) => fetchFn()),
}));

vi.mock("../../../services/webhooks/retryTelemetry.js", () => ({
  getInboundRetryDashboardSnapshot: vi.fn().mockResolvedValue({
    retryQueue: { active: 0, waiting: 5 },
    dlq: { total: 2 },
  }),
}));

vi.mock("../../../services/ai/usageAggregation.js", () => ({
  getWorkspaceLlmUsageSummary: vi.fn().mockResolvedValue({
    total_tokens: 50000,
    total_cost_usd: 1.25,
  }),
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import router from "../../../routes/dashboard.js";
import { createMockRequest, createMockResponse, createMockNext } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

function queryChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}

describe("dashboard route handlers (expanded)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ─── GET /funnel ──────────────────────────────────────────────────────────
  describe("GET /funnel", () => {
    it("returns funnel data with stage conversion rates", async () => {
      const handler = getRouteHandler(router, "get", "/funnel");

      vi.mocked(supabaseAdmin.rpc).mockReturnValueOnce({
        data: {
          total_leads: 100,
          stages: [
            { stage: "new", count: 50 },
            { stage: "contacted", count: 30 },
            { stage: "qualified", count: 15 },
            { stage: "proposal", count: 8 },
            { stage: "converted", count: 5 },
            { stage: "lost", count: 10 },
          ],
        },
        error: null,
      });

      const req = createMockRequest({ workspaceId: "ws-1" });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      const payload = res.json.mock.calls[0][0];
      expect(payload.data.total_leads).toBe(100);
      expect(payload.data.funnel).toHaveLength(6);
      expect(payload.data.conversions).toHaveLength(4);
      // new→contacted conversion = 30/50 = 60%
      expect(payload.data.conversions[0]).toEqual(
        expect.objectContaining({ from: "new", to: "contacted", rate: 60 })
      );
    });

    it("handles empty funnel stages", async () => {
      const handler = getRouteHandler(router, "get", "/funnel");

      vi.mocked(supabaseAdmin.rpc).mockReturnValueOnce({
        data: { total_leads: 0, stages: [] },
        error: null,
      });

      const req = createMockRequest({ workspaceId: "ws-1" });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      const payload = res.json.mock.calls[0][0];
      expect(payload.data.total_leads).toBe(0);
    });

    it("forwards RPC error", async () => {
      const handler = getRouteHandler(router, "get", "/funnel");

      vi.mocked(supabaseAdmin.rpc).mockReturnValueOnce({
        data: null,
        error: { message: "rpc failed" },
      });

      const req = createMockRequest({ workspaceId: "ws-1" });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);
      expect(next).toHaveBeenCalled();
    });
  });

  // ─── GET /bot-performance ─────────────────────────────────────────────────
  describe("GET /bot-performance", () => {
    it("returns bot performance data from RPC", async () => {
      const handler = getRouteHandler(router, "get", "/bot-performance");

      vi.mocked(supabaseAdmin.rpc).mockReturnValueOnce({
        data: [{ bot_id: "b1", conversations: 50, resolution_rate: 80 }],
        error: null,
      });

      const req = createMockRequest({ workspaceId: "ws-1" });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ bot_id: "b1" }),
          ]),
        })
      );
    });
  });

  // ─── GET /ai-confidence ───────────────────────────────────────────────────
  describe("GET /ai-confidence", () => {
    it("computes deflection rate and breakdown", async () => {
      const handler = getRouteHandler(router, "get", "/ai-confidence");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: [
            { confidence_tier: "HIGH_CONFIDENCE", created_at: "2024-01-01" },
            { confidence_tier: "HIGH_CONFIDENCE", created_at: "2024-01-02" },
            { confidence_tier: "MEDIUM_CONFIDENCE", created_at: "2024-01-03" },
            { confidence_tier: "NO_CONTEXT", created_at: "2024-01-04" },
          ],
        })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        query: { period: "30d" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload.total).toBe(4);
      expect(payload.deflection_rate).toBe(75); // (2+1)/4
      expect(payload.breakdown.high_confidence.count).toBe(2);
      expect(payload.breakdown.no_context.count).toBe(1);
    });

    it("handles zero messages gracefully", async () => {
      const handler = getRouteHandler(router, "get", "/ai-confidence");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: [] })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        query: { period: "7d" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload.total).toBe(0);
      expect(payload.deflection_rate).toBe(0);
    });

    it("handles period=90d", async () => {
      const handler = getRouteHandler(router, "get", "/ai-confidence");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: [] })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        query: { period: "90d" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ period: "90d" })
      );
    });
  });

  // ─── GET /timeseries ──────────────────────────────────────────────────────
  describe("GET /timeseries", () => {
    it("returns conversation timeseries with correct metric", async () => {
      const handler = getRouteHandler(router, "get", "/timeseries");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: [{ created_at: new Date().toISOString().slice(0, 10) + "T12:00:00Z" }],
        })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        query: { metric: "conversations", range_days: "7" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      const payload = res.json.mock.calls[0][0];
      expect(payload.data.metric).toBe("conversations");
      expect(payload.data.range_days).toBe(7);
      expect(payload.data.series).toBeInstanceOf(Array);
    });

    it("normalizes crm metric to leads", async () => {
      const handler = getRouteHandler(router, "get", "/timeseries");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: [] })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        query: { metric: "crm", range_days: "30" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload.data.metric).toBe("leads");
      expect(payload.data.requested_metric).toBe("crm");
    });

    it("normalizes sales metric to converted_leads", async () => {
      const handler = getRouteHandler(router, "get", "/timeseries");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: [
            {
              created_at: new Date().toISOString().slice(0, 10) + "T12:00:00Z",
              status: "converted",
              score: 90,
            },
          ],
        })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        query: { metric: "sales", range_days: "7" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload.data.metric).toBe("converted_leads");
    });

    it("handles qualified_leads metric filtering", async () => {
      const handler = getRouteHandler(router, "get", "/timeseries");

      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: [
            { created_at: `${yesterday}T12:00:00Z`, status: "qualified", score: 50 },
            { created_at: `${yesterday}T13:00:00Z`, status: "new", score: 30 },
          ],
        })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        query: { metric: "qualified_leads", range_days: "7" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload.data.metric).toBe("qualified_leads");
      
      const totalCount = payload.data.series.reduce((sum, s) => sum + s.value, 0);
      expect(totalCount).toBe(1); // 1 qualified lead
    });

    it("handles hot_leads metric (score >= 70)", async () => {
      const handler = getRouteHandler(router, "get", "/timeseries");

      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: [
            { created_at: `${yesterday}T10:00:00Z`, status: "new", score: 85 },
            { created_at: `${yesterday}T11:00:00Z`, status: "new", score: 40 },
          ],
        })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        query: { metric: "hot_leads", range_days: "7" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      const payload = res.json.mock.calls[0][0];
      const totalCount = payload.data.series.reduce((sum, s) => sum + s.value, 0);
      expect(totalCount).toBe(1); // 1 hot lead
    });

    it("defaults unknown metric to conversations", async () => {
      const handler = getRouteHandler(router, "get", "/timeseries");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: [] })
      );

      const req = createMockRequest({
        workspaceId: "ws-1",
        query: { metric: "unknown_thing" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload.data.metric).toBe("conversations");
    });
  });

  // ─── GET /retry-health ────────────────────────────────────────────────────
  describe("GET /retry-health", () => {
    it("returns retry health snapshot", async () => {
      const handler = getRouteHandler(router, "get", "/retry-health");

      const req = createMockRequest({
        workspaceId: "ws-1",
        query: { limit: "50" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            retryQueue: expect.any(Object),
          }),
        })
      );
    });
  });

  // ─── GET /llm-usage ───────────────────────────────────────────────────────
  describe("GET /llm-usage", () => {
    it("returns LLM usage summary", async () => {
      const handler = getRouteHandler(router, "get", "/llm-usage");

      const req = createMockRequest({
        workspaceId: "ws-1",
        query: { range_days: "30" },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            total_tokens: 50000,
            total_cost_usd: 1.25,
          }),
        })
      );
    });
  });
});
