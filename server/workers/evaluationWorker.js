// =============================================================================
// Evaluation Worker — Nightly RAG Quality Assessment
// server/workers/evaluationWorker.js
// =============================================================================

import { Worker } from "bullmq";
import { connection } from "./queue.js";
import { logger } from "../lib/logger.js";
import { runNightlyEvaluation } from "../services/ai/evaluation.js";

const worker = new Worker(
  "evaluation",
  async (job) => {
    if (job.name === "nightly-evaluation") {
      return await runNightlyEvaluation();
    } else if (job.name === "manual-evaluation") {
      const { filterCategories, parallel } = job.data || {};
      const { runEvaluationSuite } = await import("../services/ai/evaluation.js");
      
      // Mock RAG function for evaluation
      const evalRagQuery = async (params) => {
        const { ragQuery } = await import("../services/ai/rag.js");
        return ragQuery({
          ...params,
          botId: `eval-bot-${Math.random().toString(36).substr(2, 9)}`,
        });
      };
      
      const { results, summary } = await runEvaluationSuite(evalRagQuery, {
        filterCategories,
        parallel: parallel !== false,
      });
      
      const { persistEvaluationRun } = await import("../services/ai/evaluation.js");
      const runId = await persistEvaluationRun(results, summary, {
        trigger: "manual",
        filterCategories,
      });
      
      return { runId, summary };
    } else {
      throw new Error(`Unknown evaluation job: ${job.name}`);
    }
  },
  { connection }
);

worker.on("completed", (job) => {
  logger.info({ jobId: job.id, name: job.name }, "[evaluationWorker] Job completed");
});

worker.on("failed", (job, err) => {
  logger.error(
    { jobId: job?.id, name: job?.name, error: err.message, stack: err.stack },
    "[evaluationWorker] Job failed"
  );
});

// Schedule nightly evaluation (runs at 2 AM UTC)
import { evaluationQueue } from "./queue.js";

async function scheduleNightlyEvaluation() {
  // Run daily at 2 AM UTC
  await evaluationQueue.add(
    "nightly-evaluation",
    {},
    {
      repeat: { pattern: "0 2 * * *" }, // Cron: 2 AM daily
      removeOnComplete: 30,
      removeOnFail: 10,
      jobId: "nightly-evaluation-daily",
    }
  );
  
  logger.info("[evaluationWorker] Scheduled nightly evaluation at 2 AM UTC");
}

scheduleNightlyEvaluation().catch(err => {
  logger.error({ error: err.message }, "[evaluationWorker] Failed to schedule nightly evaluation");
});

export default worker;