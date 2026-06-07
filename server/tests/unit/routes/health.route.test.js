// =============================================================================
// Unit Tests — Health Routes (handler-level)
// server/tests/unit/routes/health.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: { from: vi.fn() },
}));

vi.mock("../../../lib/logger.js", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock("../../../lib/metrics.js", () => ({
  getMetricsSnapshot: vi.fn(() => ({ requests: 100, errors: 2 })),
  recordDatabaseOperation: vi.fn(),
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import { recordDatabaseOperation } from "../../../lib/metrics.js";
import router from "../../../routes/health.js";
import { getRouteHandler } from "./routeTestUtils.js";

function createRes() {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe("health route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET / returns ok status with uptime", async () => {
    const handler = getRouteHandler(router, "get", "/");
    const res = createRes();

    await handler({}, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "ok",
        service: "poset API",
        version: "2.0.0",
      })
    );
  });

  it("GET /live returns live status", () => {
    const handler = getRouteHandler(router, "get", "/live");
    const res = createRes();

    handler({}, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ status: "live" });
  });

  it("GET /metrics returns process memory and metrics snapshot", () => {
    const handler = getRouteHandler(router, "get", "/metrics");
    const res = createRes();

    handler({}, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body.status).toBe("ok");
    expect(body.process).toBeDefined();
    expect(body.process.memory_mb).toBeDefined();
    expect(body.metrics).toEqual({ requests: 100, errors: 2 });
  });

  it("GET /ready returns ready when DB is healthy", async () => {
    const handler = getRouteHandler(router, "get", "/ready");
    const res = createRes();

    vi.mocked(supabaseAdmin.from).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ error: null }),
    });

    await handler({}, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body.status).toBe("ready");
    expect(body.checks.database).toBe(true);
    expect(recordDatabaseOperation).toHaveBeenCalledWith(
      expect.objectContaining({ success: true })
    );
  });

  it("GET /ready returns 503 when DB check fails", async () => {
    const handler = getRouteHandler(router, "get", "/ready");
    const res = createRes();

    vi.mocked(supabaseAdmin.from).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ error: { message: "connection refused" } }),
    });

    await handler({}, res);

    expect(res.status).toHaveBeenCalledWith(503);
    const body = res.json.mock.calls[0][0];
    expect(body.status).toBe("not_ready");
    expect(body.checks.database).toBe(false);
    expect(recordDatabaseOperation).toHaveBeenCalledWith(
      expect.objectContaining({ success: false })
    );
  });

  it("GET /ready returns 503 when DB throws", async () => {
    const handler = getRouteHandler(router, "get", "/ready");
    const res = createRes();

    vi.mocked(supabaseAdmin.from).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockRejectedValue(new Error("boom")),
    });

    await handler({}, res);

    expect(res.status).toHaveBeenCalledWith(503);
    const body = res.json.mock.calls[0][0];
    expect(body.status).toBe("not_ready");
    expect(body.checks.database).toBe(false);
  });
});
