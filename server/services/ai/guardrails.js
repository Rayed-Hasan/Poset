// =============================================================================
// Workspace AI Guardrails
// server/services/ai/guardrails.js
//
// Fetches and formats workspace-level AI constraints (never/always/escalate)
// from the bots table. Cached per bot with a 5-minute TTL.
// =============================================================================

import { supabase } from "../../supabaseClient.js";
import { logger } from "../../lib/logger.js";

const CACHE_TTL_MS = 5 * 60 * 1000;
const REDIS_KEY_PREFIX = "guardrails:";

let redisClient = null;

async function getRedisClient() {
  if (!redisClient) {
    try {
      // Import ioredis lazily to avoid circular dependencies
      const { default: Redis } = await import("ioredis");
      const redisUrl = process.env.REDIS_URL || process.env.UPSTASH_REDIS_REST_URL;
      
      if (!redisUrl) {
        logger.warn("[Guardrails] Redis not configured, falling back to in-memory (not production-ready)");
        return null;
      }
      
      redisClient = new Redis(redisUrl);
      redisClient.on("error", (err) => {
        logger.error({ error: err.message }, "[Guardrails] Redis connection error");
      });
      
      return redisClient;
    } catch (err) {
      logger.error({ error: err.message }, "[Guardrails] Failed to initialize Redis");
      return null;
    }
  }
  return redisClient;
}

// Fallback in-memory cache for when Redis is unavailable
const fallbackCache = new Map();

/**
 * Fetches workspace guardrails for a bot.
 * Returns formatted constraint text for injection into system prompt.
 *
 * @param {string} botId
 * @returns {Promise<string>}
 */
export async function getGuardrails(botId) {
  const client = await getRedisClient();
  const redisKey = `${REDIS_KEY_PREFIX}${botId}`;
  
  if (client) {
    try {
      // Try Redis first
      const cached = await client.get(redisKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Date.now() - parsed.ts < CACHE_TTL_MS) {
          return parsed.text;
        }
      }
      
      // Fetch from database
      const { data } = await supabase
        .from("bots")
        .select("guardrails")
        .eq("id", botId)
        .single();

      const guardrailText = formatGuardrails(data?.guardrails);
      
      // Cache in Redis
      await client.setex(redisKey, Math.ceil(CACHE_TTL_MS / 1000), JSON.stringify({
        text: guardrailText,
        ts: Date.now()
      }));
      
      return guardrailText;
    } catch (err) {
      logger.warn({ botId, error: err.message }, "[Guardrails] Redis failed, using fallback");
      return getGuardrailsFallback(botId);
    }
  } else {
    // Redis not configured, use fallback (not production-ready)
    return getGuardrailsFallback(botId);
  }
}

async function getGuardrailsFallback(botId) {
  const cached = fallbackCache.get(botId);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.text;
  }

  // Simple purge of expired entries
  for (const [cacheKey, cacheValue] of fallbackCache.entries()) {
    if (Date.now() - cacheValue.ts >= CACHE_TTL_MS) {
      fallbackCache.delete(cacheKey);
    }
  }

  try {
    const { data } = await supabase
      .from("bots")
      .select("guardrails")
      .eq("id", botId)
      .single();

    const guardrailText = formatGuardrails(data?.guardrails);
    fallbackCache.set(botId, { text: guardrailText, ts: Date.now() });
    return guardrailText;
  } catch (err) {
    logger.warn({ botId, error: err.message }, "[Guardrails] Fetch failed, using empty");
    return "";
  }
}

/**
 * Formats a guardrails JSONB object into constraint text.
 *
 * @param {Object} guardrails - { never: string[], always: string[], escalate_topics: string[] }
 * @returns {string}
 */
function formatGuardrails(guardrails) {
  if (!guardrails) return "";

  const lines = [];

  if (guardrails.never?.length) {
    lines.push("NEVER do any of the following:");
    guardrails.never.forEach(rule => lines.push(`- ${rule}`));
  }

  if (guardrails.always?.length) {
    lines.push("\nALWAYS do the following:");
    guardrails.always.forEach(rule => lines.push(`- ${rule}`));
  }

  if (guardrails.escalate_topics?.length) {
    lines.push("\nIMMEDIATELY escalate to a human agent if the customer asks about:");
    guardrails.escalate_topics.forEach(topic => lines.push(`- ${topic}`));
    lines.push("When escalating, say: \"Let me connect you with our team who can help with this.\"");
  }

  return lines.join("\n");
}

/**
 * Invalidates the guardrail cache for a bot (call after bot config update).
 */
export async function invalidateGuardrailCache(botId) {
  fallbackCache.delete(botId);
  const client = await getRedisClient();
  if (client) {
    try {
      await client.del(`${REDIS_KEY_PREFIX}${botId}`);
    } catch (err) {
      logger.warn({ botId, error: err.message }, "[Guardrails] Failed to invalidate Redis cache");
    }
  }
}
