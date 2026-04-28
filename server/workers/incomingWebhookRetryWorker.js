import { Worker } from "bullmq";
import { logger } from "../lib/logger.js";
import { sendOperationalAlert } from "../lib/alerts.js";
import { processInboundWebhookEvent, isNonRetryableWebhookError } from "../services/webhooks/inboundProcessor.js";
import { connection, inboundWebhookDlqQueue } from "./queue.js";

async function publishToInboundDlq({ job, error, reason }) {
  const provider = job?.data?.provider || "unknown";

  await inboundWebhookDlqQueue.add("incoming-webhook-dlq", {
    originalQueue: job?.queueName || "incoming-webhook-ingress",
    originalJobId: job?.id || null,
    originalProvider: provider,
    payload: job?.data?.payload || null,
    sourceRequestId: job?.data?.sourceRequestId || null,
    attemptsMade: job?.attemptsMade || 0,
    maxAttempts: job?.opts?.attempts || 1,
    reason,
    failedCode: error?.code || null,
    failedMessage: error?.message || "Unknown inbound webhook failure",
    stacktrace: error?.stack || null,
    movedAt: new Date().toISOString(),
  });

  await sendOperationalAlert({
    title: "Inbound webhook moved to DLQ",
    severity: "critical",
    source: "inbound-webhooks",
    details: {
      provider,
      queue: job?.queueName,
      jobId: job?.id,
      attemptsMade: job?.attemptsMade,
      maxAttempts: job?.opts?.attempts || 1,
      reason,
      error: error?.message,
    },
  });
}

async function processInboundJob(job) {
  const { provider, payload, sourceRequestId } = job.data || {};

  if (!provider || !payload) {
    throw new Error("Inbound webhook job missing required provider/payload fields.");
  }

  try {
    return await processInboundWebhookEvent({
      provider,
      payload,
      sourceRequestId,
    });
  } catch (error) {
    if (isNonRetryableWebhookError(error)) {
      await publishToInboundDlq({
        job,
        error,
        reason: "non_retryable_error",
      });

      return {
        status: "dlq_non_retryable",
        provider,
      };
    }

    throw error;
  }
}

function attachWorkerEvents(worker, tag) {
  worker.on("completed", (job, result) => {
    logger.info(
      {
        worker: tag,
        jobId: job?.id,
        provider: job?.data?.provider,
        status: result?.status,
        attemptsMade: job?.attemptsMade,
      },
      "[webhook-ingress] Inbound webhook job completed"
    );
  });

  worker.on("failed", async (job, err) => {
    const attemptsMade = job?.attemptsMade || 0;
    const maxAttempts = job?.opts?.attempts || 1;
    const exhausted = attemptsMade >= maxAttempts;

    if (exhausted) {
      try {
        await publishToInboundDlq({
          job,
          error: err,
          reason: "attempts_exhausted",
        });
      } catch (dlqError) {
        logger.error(
          {
            worker: tag,
            jobId: job?.id,
            error: dlqError?.message,
          },
          "[webhook-ingress] Failed to move exhausted job to DLQ"
        );
      }
    }

    logger.error(
      {
        worker: tag,
        jobId: job?.id,
        provider: job?.data?.provider,
        attemptsMade,
        maxAttempts,
        error: err?.message,
      },
      "[webhook-ingress] Inbound webhook job failed"
    );
  });
}

export const incomingWebhookIngressWorker = new Worker(
  "incoming-webhook-ingress",
  processInboundJob,
  {
    connection,
    concurrency: 20,
  }
);

// Legacy compatibility worker. It drains any jobs previously queued on the old retry queue.
export const incomingWebhookRetryWorker = new Worker(
  "incoming-webhook-retries",
  processInboundJob,
  {
    connection,
    concurrency: 5,
  }
);

attachWorkerEvents(incomingWebhookIngressWorker, "incoming-webhook-ingress");
attachWorkerEvents(incomingWebhookRetryWorker, "incoming-webhook-retries");
