import { describe, expect, it, vi } from "vitest";

import { supabaseAdmin } from "../../../../supabaseClient.js";
import { getMonthlyReportAnalytics } from "../../../../services/reports/reportAnalyticsService.js";

function reportChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
}

function pageChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue(result),
  };
}

describe("reportAnalyticsService", () => {
  it("throws when report is not found for invalid month key", async () => {
    await expect(
      getMonthlyReportAnalytics({ workspaceId: "ws-1", monthKey: "invalid" })
    ).rejects.toThrow("Monthly report not found.");
  });

  it("builds analytics snapshot with series", async () => {
    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(
        reportChain({
          data: {
            metrics_snapshot: {
              channel_split: { web_widget: 3, whatsapp: 2, instagram: 1 },
              top_intents: [{ intent: "pricing", count: 2 }],
            },
            status: "completed",
          },
          error: null,
        })
      )
      .mockReturnValueOnce(
        pageChain({
          data: [
            { started_at: "2024-05-01T00:00:00.000Z", channel: "web_widget" },
            { started_at: "2024-05-02T00:00:00.000Z", channel: "whatsapp" },
          ],
          error: null,
        })
      )
      .mockReturnValueOnce(
        pageChain({
          data: [
            { created_at: "2024-05-01T00:00:00.000Z", status: "new" },
            { created_at: "2024-05-02T00:00:00.000Z", status: "converted" },
          ],
          error: null,
        })
      );

    const result = await getMonthlyReportAnalytics({
      workspaceId: "ws-1",
      monthKey: "2024-05",
    });

    expect(result.status).toBe("completed");
    expect(result.series.conversations.length).toBeGreaterThan(0);
    expect(result.channels.web_widget).toBe(3);
    expect(result.top_intents[0]).toEqual({ intent: "pricing", count: 2 });
  });
});
