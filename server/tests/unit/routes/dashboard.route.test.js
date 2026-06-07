// =============================================================================
// Unit Tests - Dashboard Routes (handler-level)
// server/tests/unit/routes/dashboard.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: { from: vi.fn(), rpc: vi.fn() },
}));

vi.mock("../../../lib/cache.js", () => ({
  cacheFetch: vi.fn((_key, _ttl, fetchFn) => fetchFn()),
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

describe("dashboard route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /stats returns aggregated KPI payload", async () => {
    const handler = getRouteHandler(router, "get", "/stats");

    vi.mocked(supabaseAdmin.rpc).mockReturnValueOnce({
      data: {
        total_convos: 10,
        open_convos: 4,
        resolved_convos: 6,
        today_convos: 3,
        today_open: 2,
        today_resolved: 1,
        total_leads: 3,
        hot_leads: 2,
        converted_leads: 1,
        total_automation_runs: 5,
        automation_success_runs: 4,
        web_convos: 6,
        wa_convos: 3,
        ig_convos: 1
      },
      error: null
    });

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(
        queryChain({
          data: [{ id: "conv-1", channel: "whatsapp", status: "active" }],
        })
      )
      .mockReturnValueOnce(
        queryChain({
          data: [{ id: "lead-1", name: "Asha", score: 85 }],
        })
      )
      // Avg response time messages
      .mockReturnValueOnce(
        queryChain({
          data: [
            { created_at: "2024-01-01T10:00:05Z", role: "assistant" },
            { created_at: "2024-01-01T10:00:00Z", role: "user" },
            { created_at: "2024-01-01T09:59:50Z", role: "assistant" },
          ],
        })
      )
      // Intent breakdown
      .mockReturnValueOnce(
        queryChain({
          data: [
            { intent: "pricing" },
            { intent: "pricing" },
            { intent: "demo_request" },
          ],
        })
      );

    const req = createMockRequest({ workspaceId: "ws-1" });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          kpis: expect.objectContaining({
            conversations: 10,
            leads: 3,
            resolution_rate: 60,
            hot_leads: 2,
            automation_runs: 5,
            automation_success_rate: 80,
          }),
          channels: expect.objectContaining({
            web_widget: 6,
            whatsapp: 3,
            instagram: 1,
          }),
          recent_conversations: expect.any(Array),
          recent_leads: expect.any(Array),
        }),
      })
    );
  });

  it("GET /stats forwards unexpected failures", async () => {
    const handler = getRouteHandler(router, "get", "/stats");

    vi.mocked(supabaseAdmin.rpc).mockImplementation(() => {
      throw new Error("db unavailable");
    });

    const req = createMockRequest({ workspaceId: "ws-1" });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalled();
  });
});
