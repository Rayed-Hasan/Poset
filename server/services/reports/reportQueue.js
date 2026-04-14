// =============================================================================
// Report Queue Helpers
// server/services/reports/reportQueue.js
// =============================================================================

/**
 * Enqueue a workspace monthly report job.
 * Dynamic import avoids opening Redis connections during route-module import.
 */
export async function enqueueWorkspaceMonthlyReportJob({
  workspaceId,
  monthKey,
  force = false,
  requestedBy,
}) {
  const { monthlyReportQueue } = await import("../../workers/queue.js");

  const job = await monthlyReportQueue.add(
    "generate-workspace-report",
    {
      workspaceId,
      monthKey,
      force,
      requestedBy,
    },
    {
      jobId: force
        ? `monthly-report:${workspaceId}:${monthKey}:${Date.now()}`
        : `monthly-report:${workspaceId}:${monthKey}`,
      removeOnComplete: 50,
      removeOnFail: 100,
    }
  );

  return job;
}
