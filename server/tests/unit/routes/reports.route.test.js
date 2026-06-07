// =============================================================================
// Unit Tests — Reports Routes (handler-level)
// server/tests/unit/routes/reports.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Module mocks ─────────────────────────────────────────────────────────────
vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: { from: vi.fn() },
}));

vi.mock("../../../services/reports/monthlyReportService.js", () => ({
  getPreviousMonthKey: vi.fn().mockReturnValue("2024-01"),
}));

vi.mock("../../../services/reports/reportAnalyticsService.js", () => ({
  getMonthlyReportAnalytics: vi.fn().mockResolvedValue({ total_leads: 100 }),
}));

vi.mock("../../../services/reports/reportQueue.js", () => ({
  enqueueWorkspaceMonthlyReportJob: vi.fn().mockResolvedValue({ id: "job-123" }),
}));

vi.mock("../../../services/reports/reportPdfService.js", () => ({
  buildMonthlyReportPdf: vi.fn().mockResolvedValue(Buffer.from("PDF DATA")),
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import router from "../../../routes/reports.js";
import { createMockRequest, createMockResponse, createMockNext } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";
import { getMonthlyReportAnalytics } from "../../../services/reports/reportAnalyticsService.js";
import { enqueueWorkspaceMonthlyReportJob } from "../../../services/reports/reportQueue.js";
import { buildMonthlyReportPdf } from "../../../services/reports/reportPdfService.js";

function queryChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
    single: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}

describe("reports route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ─── GET /monthly ─────────────────────────────────────────────────────────
  describe("GET /monthly", () => {
    it("returns list of monthly reports", async () => {
      const handler = getRouteHandler(router, "get", "/monthly");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: [{ id: "r1", month_key: "2024-01" }],
          error: null,
        })
      );

      const req = createMockRequest({ workspaceId: "ws-1", query: { limit: 12 } });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([expect.objectContaining({ id: "r1" })]),
        })
      );
    });

    it("forwards DB error", async () => {
      const handler = getRouteHandler(router, "get", "/monthly");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: null, error: { message: "db error" } })
      );

      const req = createMockRequest({ workspaceId: "ws-1" });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 500 })
      );
    });
  });

  // ─── GET /monthly/:monthKey ───────────────────────────────────────────────
  describe("GET /monthly/:monthKey", () => {
    it("returns single report by month_key", async () => {
      const handler = getRouteHandler(router, "get", "/monthly/:monthKey");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: { id: "r1", month_key: "2024-01" },
          error: null,
        })
      );

      const req = createMockRequest({ workspaceId: "ws-1", params: { monthKey: "2024-01" } });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ data: { id: "r1", month_key: "2024-01" } });
    });

    it("returns 404 when report not found", async () => {
      const handler = getRouteHandler(router, "get", "/monthly/:monthKey");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: null, error: null })
      );

      const req = createMockRequest({ workspaceId: "ws-1", params: { monthKey: "2024-01" } });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 404 })
      );
    });
  });

  // ─── GET /monthly/:monthKey/analytics ─────────────────────────────────────
  describe("GET /monthly/:monthKey/analytics", () => {
    it("returns generated analytics data", async () => {
      const handler = getRouteHandler(router, "get", "/monthly/:monthKey/analytics");

      const req = createMockRequest({ workspaceId: "ws-1", params: { monthKey: "2024-01" } });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(getMonthlyReportAnalytics).toHaveBeenCalledWith({
        workspaceId: "ws-1",
        monthKey: "2024-01",
      });
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ data: { total_leads: 100 } });
    });

    it("forwards 404 error when report is missing", async () => {
      const handler = getRouteHandler(router, "get", "/monthly/:monthKey/analytics");

      vi.mocked(getMonthlyReportAnalytics).mockRejectedValueOnce(
        new Error("Monthly report not found.")
      );

      const req = createMockRequest({ workspaceId: "ws-1", params: { monthKey: "2024-01" } });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 404 })
      );
    });
  });

  // ─── GET /monthly/:monthKey/pdf ───────────────────────────────────────────
  describe("GET /monthly/:monthKey/pdf", () => {
    it("returns generated PDF buffer with correct headers", async () => {
      const handler = getRouteHandler(router, "get", "/monthly/:monthKey/pdf");

      vi.mocked(supabaseAdmin.from)
        // 1) fetch report
        .mockReturnValueOnce(
          queryChain({
            data: { id: "r1", status: "completed" },
            error: null,
          })
        )
        // 2) fetch workspace name
        .mockReturnValueOnce(
          queryChain({
            data: { name: "Test Corp" },
            error: null,
          })
        );

      const req = createMockRequest({ workspaceId: "ws-1", params: { monthKey: "2024-01" } });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(buildMonthlyReportPdf).toHaveBeenCalled();
      expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "application/pdf");
      expect(res.setHeader).toHaveBeenCalledWith(
        "Content-Disposition",
        'attachment; filename="poset_report_2024-01.pdf"'
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.send).toHaveBeenCalledWith(Buffer.from("PDF DATA"));
    });

    it("returns 409 when report status is not completed", async () => {
      const handler = getRouteHandler(router, "get", "/monthly/:monthKey/pdf");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: { id: "r1", status: "generating" },
          error: null,
        })
      );

      const req = createMockRequest({ workspaceId: "ws-1", params: { monthKey: "2024-01" } });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 409, code: "REPORT_NOT_READY" })
      );
    });
  });

  // ─── POST /monthly/generate ───────────────────────────────────────────────
  describe("POST /monthly/generate", () => {
    it("queues report generation and returns job_id", async () => {
      const handler = getRouteHandler(router, "post", "/monthly/generate");

      const req = createMockRequest({
        workspaceId: "ws-1",
        user: { id: "u1" },
        body: { month_key: "2024-02", force: true },
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(enqueueWorkspaceMonthlyReportJob).toHaveBeenCalledWith({
        workspaceId: "ws-1",
        monthKey: "2024-02",
        force: true,
        requestedBy: "u1",
      });

      expect(res.status).toHaveBeenCalledWith(202);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ job_id: "job-123", queued: true }),
        })
      );
    });

    it("uses default previous month_key if none provided", async () => {
      const handler = getRouteHandler(router, "post", "/monthly/generate");

      const req = createMockRequest({
        workspaceId: "ws-1",
        user: { id: "u1" },
        body: {},
      });
      const res = createMockResponse();
      const next = createMockNext();

      await handler(req, res, next);

      expect(enqueueWorkspaceMonthlyReportJob).toHaveBeenCalledWith(
        expect.objectContaining({ monthKey: "2024-01" })
      );
    });
  });
});
