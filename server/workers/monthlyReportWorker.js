// =============================================================================
// Monthly Report Worker
// server/workers/monthlyReportWorker.js
// =============================================================================

import { Worker } from "bullmq";
import { supabaseAdmin } from "../supabaseClient.js";
import { connection, monthlyReportQueue } from "./queue.js";
import { logger } from "../lib/logger.js";
import {
  generateMonthlyReportForWorkspace,
  getPreviousMonthKey,
} from "../services/reports/monthlyReportService.js";

async function handleGenerateAll(job) {
  const monthKey = job.data?.monthKey || getPreviousMonthKey();

  const { data: workspaces, error } = await supabaseAdmin
    .from("workspaces")
    .select("id, plan")
    .in("plan", ["growth", "scale"]);

  if (error) {
    throw new Error(`Failed to fetch eligible workspaces: ${error.message}`);
  }

  let enqueued = 0;

  for (const workspace of workspaces || []) {
    await monthlyReportQueue.add(
      "generate-workspace-report",
      {
        workspaceId: workspace.id,
        monthKey,
        force: false,
      },
      {
        jobId: `monthly-report:${workspace.id}:${monthKey}`,
        removeOnComplete: 50,
        removeOnFail: 100,
      }
    );
    enqueued += 1;
  }

  logger.info(
    {
      monthKey,
      enqueued,
    },
    "[monthlyReportWorker] Enqueued monthly reports"
  );

  return { monthKey, enqueued };
}

async function handleGenerateWorkspace(job) {
  const workspaceId = job.data?.workspaceId;
  const monthKey = job.data?.monthKey || getPreviousMonthKey();
  const force = Boolean(job.data?.force);

  if (!workspaceId) {
    throw new Error("workspaceId is required for monthly report job");
  }

  const result = await generateMonthlyReportForWorkspace({
    workspaceId,
    monthKey,
    force,
  });

  return {
    workspaceId,
    monthKey,
    reportId: result?.id,
    status: result?.status || "completed",
  };
}

const worker = new Worker(
  "monthly-reports",
  async (job) => {
    if (job.name === "generate-all-monthly-reports") {
      return handleGenerateAll(job);
    }

    if (job.name === "generate-workspace-report") {
      return handleGenerateWorkspace(job);
    }

    throw new Error(`Unknown monthly-reports job: ${job.name}`);
  },
  { connection }
);

worker.on("completed", (job) => {
  logger.info({ jobId: job.id, name: job.name }, "[monthlyReportWorker] Job completed");
});

worker.on("failed", (job, err) => {
  logger.error(
    {
      jobId: job?.id,
      name: job?.name,
      error: err.message,
    },
    "[monthlyReportWorker] Job failed"
  );
});

export default worker;
