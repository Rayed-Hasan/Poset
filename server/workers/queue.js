// =============================================================================
// BullMQ Queue Configuration
// server/workers/queue.js
// =============================================================================

import { Queue } from "bullmq";
import Redis from "ioredis";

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
    console.log("[BullMQ] Redis connection established for Queue.");
});

connection.on("error", (err) => {
    console.error("[BullMQ] Redis connection error (Queue):", err.message);
});

export const knowledgeQueue = new Queue("knowledge-queue", { connection });
export const actionQueue = new Queue("automation-actions-queue", { connection });
export { connection };
