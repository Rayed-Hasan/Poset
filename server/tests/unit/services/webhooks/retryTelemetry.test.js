import { beforeEach, describe, expect, it, vi } from "vitest";

import { inboundWebhookIngressQueue, inboundWebhookDlqQueue } from "../../../../workers/queue.js";
import { getInboundRetryDashboardSnapshot } from "../../../../services/webhooks/retryTelemetry.js";

describe("retryTelemetry", () => {
  beforeEach(() => {
    inboundWebhookIngressQueue.getJobCounts = vi.fn().mockResolvedValue({
      waiting: 0,
      active: 0,
      completed: 0,
      failed: 1,
      delayed: 0,
      paused: 0,
    });

    inboundWebhookIngressQueue.getJobs = vi.fn().mockResolvedValue([
      {
        id: "job-1",
        data: { provider: "whatsapp" },
        attemptsMade: 2,
        opts: { attempts: 5 },
        failedOn: Date.now() - 1000,
        failedReason: "timeout",
        timestamp: Date.now() - 2000,
      },
    ]);

    inboundWebhookDlqQueue.getJobCounts = vi.fn().mockResolvedValue({
      waiting: 1,
      active: 0,
      completed: 0,
      failed: 0,
      delayed: 0,
      paused: 0,
    });

    inboundWebhookDlqQueue.getJobs = vi.fn().mockResolvedValue([
      {
        id: "job-2",
        data: { provider: "instagram" },
        attemptsMade: 1,
        opts: { attempts: 3 },
        timestamp: Date.now() - 5000,
      },
    ]);
  });

  it("builds retry dashboard snapshot", async () => {
    const result = await getInboundRetryDashboardSnapshot({ failedJobLimit: 10 });

    expect(result.summary.failed_jobs).toBe(1);
    expect(result.summary.dlq_jobs).toBe(1);
    expect(result.provider_breakdown.whatsapp.failed).toBe(1);
    expect(result.provider_breakdown.instagram.dlq).toBe(1);
  });
});
