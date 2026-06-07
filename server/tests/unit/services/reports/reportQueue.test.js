import { describe, expect, it, vi } from "vitest";

vi.mock("../../../../workers/queue.js", () => ({
  monthlyReportQueue: {
    add: vi.fn().mockResolvedValue({ id: "job-1" }),
  },
}));

import { monthlyReportQueue } from "../../../../workers/queue.js";
import { enqueueWorkspaceMonthlyReportJob } from "../../../../services/reports/reportQueue.js";

describe("reportQueue", () => {
  it("enqueues monthly report job", async () => {
    const job = await enqueueWorkspaceMonthlyReportJob({
      workspaceId: "ws-1",
      monthKey: "2024-05",
      force: true,
      requestedBy: "user-1",
    });

    expect(job).toEqual({ id: "job-1" });
    expect(monthlyReportQueue.add).toHaveBeenCalledWith(
      "generate-workspace-report",
      expect.objectContaining({ workspaceId: "ws-1", monthKey: "2024-05", force: true }),
      expect.objectContaining({ jobId: expect.stringContaining("monthly-report:ws-1:2024-05") })
    );
  });
});
