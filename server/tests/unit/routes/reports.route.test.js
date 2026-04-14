// =============================================================================
// Unit Tests - Reports Routes (handler-level)
// server/tests/unit/routes/reports.route.test.js
// =============================================================================

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: { from: vi.fn() },
}));

vi.mock("../../../services/reports/reportQueue.js", () => ({
  enqueueWorkspaceMonthlyReportJob: vi.fn(),
}));

vi.mock("../../../services/reports/monthlyReportService.js", () => ({
  getPreviousMonthKey: vi.fn(() => "2026-03"),
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import { enqueueWorkspaceMonthlyReportJob } from "../../../services/reports/reportQueue.js";
import router from "../../../routes/reports.js";
import { createMockNext, createMockRequest, createMockResponse } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

function queryChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}

describe("reports route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /monthly returns report list", async () => {
    const handler = getRouteHandler(router, "get", "/monthly");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({
        data: [{ id: "rep-1", month_key: "2026-03", status: "completed" }],
        error: null,
      })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      query: { limit: 12 },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ month_key: "2026-03" }),
        ]),
      })
    );
  });

  it("GET /monthly/:monthKey returns 404 when report is missing", async () => {
    const handler = getRouteHandler(router, "get", "/monthly/:monthKey");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({
        data: null,
        error: null,
      })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      params: { monthKey: "2026-03" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 404, code: "NOT_FOUND" })
    );
  });

  it("POST /monthly/generate queues a report generation job", async () => {
    const handler = getRouteHandler(router, "post", "/monthly/generate");

    vi.mocked(enqueueWorkspaceMonthlyReportJob).mockResolvedValueOnce({ id: "job-1" });

    const req = createMockRequest({
      workspaceId: "ws-1",
      user: { id: "user-1" },
      body: {},
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(enqueueWorkspaceMonthlyReportJob).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        monthKey: "2026-03",
      })
    );

    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ queued: true, job_id: "job-1" }),
      })
    );
  });
});
