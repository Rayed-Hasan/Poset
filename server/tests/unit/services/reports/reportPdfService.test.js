import { describe, expect, it } from "vitest";

import { buildMonthlyReportPdf } from "../../../../services/reports/reportPdfService.js";

describe("reportPdfService", () => {
  it("builds a PDF buffer", async () => {
    const buffer = await buildMonthlyReportPdf({
      workspaceName: "Acme",
      report: {
        month_key: "2024-05",
        plan: "growth",
        model_name: "openai/gpt-4o-mini",
        metrics_snapshot: {
          conversations_total: 10,
          resolution_rate: 80,
          leads_total: 4,
          hot_leads: 1,
          converted_leads: 2,
          lead_conversion_rate: 50,
          avg_response_seconds: 12.3,
          automation_success_rate: 90,
        },
        report_json: {
          executive_summary: "Summary",
          wins: ["Win 1"],
          risks: ["Risk 1"],
          recommended_actions: ["Action 1"],
          cost_watchouts: ["Cost 1"],
        },
      },
      analytics: {
        series: {
          conversations: [
            { date: "2024-05-01", label: "01 May", value: 2 },
            { date: "2024-05-02", label: "02 May", value: 3 },
          ],
          leads: [
            { date: "2024-05-01", label: "01 May", value: 1 },
          ],
        },
        channels: { web_widget: 3, whatsapp: 2, instagram: 1 },
        funnel: {
          stages: [
            { stage: "new", count: 2 },
            { stage: "converted", count: 1 },
          ],
        },
        top_intents: [{ intent: "pricing", count: 2 }],
      },
    });

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(0);
  });
});
