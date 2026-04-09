// =============================================================================
// BullMQ Queue Configuration
// server/workers/queue.js
// =============================================================================

import { Queue } from "bullmq";
import Redis from "ioredis";
import { logger } from "../lib/logger.js";

// Re-use connection initialization for the queue
const redisOptions = {
  maxRetriesPerRequest: null,
};

// If using Upstash REDISS URL, TLS is required
if (process.env.REDIS_URL && process.env.REDIS_URL.startsWith("rediss://")) {
  redisOptions.tls = { rejectUnauthorized: false };
}

const connection = new Redis(process.env.REDIS_URL || "redis://localhost:6379", redisOptions);

connection.on("connect", () => {
  logger.info("[BullMQ] Redis connection established for Queue.");
});

connection.on("error", (err) => {
  logger.error({ error: err.message }, "[BullMQ] Redis connection error (Queue)");
});

export const knowledgeQueue = new Queue("knowledge-queue", { connection });
export const actionQueue = new Queue("automation-actions-queue", { connection });
export { connection };
