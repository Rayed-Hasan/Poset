// =============================================================================
// BullMQ Queue Configuration
// server/workers/queue.js
// =============================================================================

import { Queue } from "bullmq";
import Redis from "ioredis";
import { logger } from "../lib/logger.js";

// Re-use connection initialization for queues
const redisOptions = {
  maxRetriesPerRequest: null,
};

const redisUrl = process.env.REDIS_URL || process.env.UPSTASH_REDIS_URL || "redis://localhost:6379";

if (process.env.UPSTASH_REDIS_TOKEN) {
  redisOptions.password = process.env.UPSTASH_REDIS_TOKEN;
}

// If using REDISS URL, TLS is required
if (redisUrl.startsWith("rediss://")) {
  redisOptions.tls = { rejectUnauthorized: false };
}

const connection = new Redis(redisUrl, redisOptions);

connection.on("connect", () => {
  logger.info("[BullMQ] Redis connection established for Queue.");
});

connection.on("error", (err) => {
  logger.error({ error: err.message }, "[BullMQ] Redis connection error (Queue)");
});

export const knowledgeQueue = new Queue("knowledge-queue", {
  connection,
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 2000, // 2s, 4s, 8s, 16s, 32s
    },
    removeOnComplete: 100,
    removeOnFail: 200,
  }
});

export const actionQueue = new Queue("automation-actions-queue", {
  connection,
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 2000, // Handle OpenRouter 429s gracefully
    },
    removeOnComplete: 100,
    removeOnFail: 200,
  }
});

export const usageResetQueue = new Queue("usage-reset", { connection });
export const monthlyReportQueue = new Queue("monthly-reports", { connection });
export const webhookQueue = new Queue("webhook-deliveries", { connection });

export const inboundWebhookIngressQueue = new Queue("incoming-webhook-ingress", {
  connection,
  defaultJobOptions: {
    attempts: 8,
    backoff: {
      type: "exponential",
      delay: 5000,
    },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  },
});

export const inboundWebhookDlqQueue = new Queue("incoming-webhook-dlq", {
  connection,
  defaultJobOptions: {
    attempts: 1,
    removeOnComplete: false,
    removeOnFail: false,
  },
});

// Legacy compatibility queue. Existing deployments may still have jobs in this queue.
export const inboundWebhookRetryQueue = new Queue("incoming-webhook-retries", {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 5000,
    },
    removeOnComplete: 1000,
    removeOnFail: 1000,
  },
});

export const evaluationQueue = new Queue("evaluation", {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 10000,
    },
    removeOnComplete: 50,
    removeOnFail: 100,
  },
});

/**
 * Schedule monthly usage reset at midnight UTC on the first day of each month.
 * Job id is fixed for deduplication.
 */
export async function scheduleMonthlyUsageReset() {
  await usageResetQueue.add(
    "monthly-reset",
    {},
    {
      repeat: { pattern: "0 0 1 * *" },
      jobId: "monthly-usage-reset",
    }
  );
}

/**
 * Schedule monthly AI report generation for eligible workspaces.
 * Runs shortly after usage reset so monthly counters are clean.
 */
export async function scheduleMonthlyReportGeneration() {
  await monthlyReportQueue.add(
    "generate-all-monthly-reports",
    {},
    {
      repeat: { pattern: "20 0 1 * *" },
      jobId: "monthly-reports-generate-all",
    }
  );
}

export { connection };
