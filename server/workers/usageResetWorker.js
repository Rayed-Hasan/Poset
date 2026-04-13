import { Worker } from "bullmq";
import { supabaseAdmin } from "../supabaseClient.js";
import { connection } from "./queue.js";
import { logger } from "../lib/logger.js";

const worker = new Worker(
  "usage-reset",
  async (job) => {
    logger.info({ jobId: job.id }, "[usageResetWorker] Running monthly usage reset");

    const { data, error } = await supabaseAdmin.rpc("reset_monthly_usage");

    if (error) {
      logger.error({ error: error.message }, "[usageResetWorker] reset_monthly_usage RPC failed");
      throw error;
    }

    logger.info({ rowsReset: data }, "[usageResetWorker] Monthly usage reset complete");
  },
  { connection }
);

worker.on("failed", (job, err) => {
  logger.error({ jobId: job?.id, error: err.message }, "[usageResetWorker] Job failed");
});

export default worker;
