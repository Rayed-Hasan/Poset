import crypto from "crypto";
import { logger } from "../lib/logger.js";

const DEFAULT_TTL_MS = 5 * 60 * 1000;
const REDIS_KEY_PREFIX = "webhook:dedup:";

let redisClient = null;

async function getRedisClient() {
  if (!redisClient) {
    try {
      // Import ioredis lazily to avoid circular dependencies
      const { default: Redis } = await import("ioredis");
      const redisUrl = process.env.REDIS_URL || process.env.UPSTASH_REDIS_REST_URL;
      
      if (!redisUrl) {
        logger.warn("[webhookDedup] Redis not configured, falling back to in-memory (not production-ready)");
        return null;
      }
      
      redisClient = new Redis(redisUrl);
      redisClient.on("error", (err) => {
        logger.error({ error: err.message }, "[webhookDedup] Redis connection error");
      });
      
      return redisClient;
    } catch (err) {
      logger.error({ error: err.message }, "[webhookDedup] Failed to initialize Redis");
      return null;
    }
  }
  return redisClient;
}

export function buildWebhookDedupKey({
  provider,
  accountId,
  messageId,
  senderId,
  timestamp,
  payload,
}) {
  if (messageId) {
    return `${provider}:${accountId}:${messageId}`;
  }

  const fallback = JSON.stringify({
    provider,
    accountId,
    senderId,
    timestamp,
    payload,
  });

  const digest = crypto.createHash("sha256").update(fallback).digest("hex");
  return `${provider}:${accountId}:${digest}`;
}

// Fallback in-memory cache for when Redis is unavailable
const fallbackCache = new Map();

export async function isDuplicateWebhook(key, { ttlMs = DEFAULT_TTL_MS } = {}) {
  const client = await getRedisClient();
  
  if (client) {
    try {
      const redisKey = `${REDIS_KEY_PREFIX}${key}`;
      const result = await client.set(redisKey, "1", "EX", Math.ceil(ttlMs / 1000), "NX");
      return result === null; // null = key already existed = duplicate
    } catch (err) {
      logger.warn({ error: err.message, key }, "[webhookDedup] Redis failed, using fallback");
      return isDuplicateWebhookFallback(key, ttlMs);
    }
  } else {
    // Redis not configured, use fallback (not production-ready)
    return isDuplicateWebhookFallback(key, ttlMs);
  }
}

function isDuplicateWebhookFallback(key, ttlMs) {
  const now = Date.now();
  
  // Simple purge of expired entries
  for (const [cacheKey, expiresAt] of fallbackCache.entries()) {
    if (expiresAt <= now) {
      fallbackCache.delete(cacheKey);
    }
  }
  
  const existingExpiry = fallbackCache.get(key);
  if (existingExpiry && existingExpiry > now) {
    return true;
  }
  
  fallbackCache.set(key, now + ttlMs);
  
  // Prevent memory leaks
  if (fallbackCache.size > 5000) {
    for (const [cacheKey, expiresAt] of fallbackCache.entries()) {
      if (expiresAt <= now) {
        fallbackCache.delete(cacheKey);
      }
    }
  }
  
  return false;
}

export async function resetWebhookDedupStore() {
  const client = await getRedisClient();
  if (client) {
    try {
      const pattern = `${REDIS_KEY_PREFIX}*`;
      const keys = await client.keys(pattern);
      if (keys.length > 0) {
        await client.del(...keys);
      }
    } catch (err) {
      logger.error({ error: err.message }, "[webhookDedup] Failed to clear Redis cache");
    }
  }
  fallbackCache.clear();
}
