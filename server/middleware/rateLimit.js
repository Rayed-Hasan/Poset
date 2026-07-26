// =============================================================================
// Rate Limiting Middleware
// =============================================================================

import rateLimit from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import Redis from "ioredis";
import { logger } from "../lib/logger.js";

const redisUrl = process.env.REDIS_URL || process.env.UPSTASH_REDIS_URL || "redis://localhost:6379";
const redisOptions = {};

if (process.env.UPSTASH_REDIS_TOKEN) {
  redisOptions.password = process.env.UPSTASH_REDIS_TOKEN;
}

if (redisUrl.startsWith("rediss://")) {
  redisOptions.tls = { rejectUnauthorized: false };
}

let client = null;

try {
  if (process.env.NODE_ENV !== "test" && process.env.DISABLE_REDIS_RATE_LIMIT !== "true") {
    client = new Redis(redisUrl, redisOptions);
    client.on("error", (error) => {
      logger.error({ error: error.message }, "[rate-limit] Redis client error");
    });
  }
} catch (error) {
  logger.warn(
    { error: error.message },
    "[rate-limit] Redis unavailable, falling back to in-memory limiter store"
  );
}

function createStore(prefix) {
  if (!client) {
    return undefined;
  }

  return new RedisStore({
    prefix,
    sendCommand: (...args) => client.call(...args),
  });
}

function createLimiter({ windowMs, max, message, handler, prefix, skip }) {
  const store = createStore(prefix);

  const limiterConfig = {
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
  };

  if (store) {
    limiterConfig.store = store;
    limiterConfig.passOnStoreError = true;
  }

  if (handler) {
    limiterConfig.handler = handler;
  } else {
    limiterConfig.message = message;
  }

  if (skip) {
    limiterConfig.skip = skip;
  }

  return rateLimit(limiterConfig);
}

/**
 * Default API rate limiter — 100 requests per minute per IP.
 */
export const apiLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 100,
  prefix: "rl:api:",
  message: {
    error: "Too many requests. Please try again later.",
    code: "RATE_LIMITED",
  },
});

/**
 * Strict limiter for auth endpoints — 10 requests per minute.
 * Prevents brute-force login/signup attempts.
 */
export const authLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 10,
  prefix: "rl:auth:",
  message: {
    error: "Too many auth attempts. Please try again later.",
    code: "RATE_LIMITED",
  },
});

/**
 * Registration limiter for trial abuse prevention.
 * Max 3 account registrations from one IP per 24 hours.
 */
export const registerLimiter = createLimiter({
  windowMs: 24 * 60 * 60 * 1000,
  max: 3,
  prefix: "rl:register:",
  handler: (_req, res) => {
    res.status(429).json({
      error:
        "Too many accounts created from this location. Try again tomorrow or contact support.",
      code: "RATE_LIMITED",
    });
  },
});

/**
 * Message endpoint limiter — 30 requests per minute.
 * Prevents abuse of the AI chat endpoint specifically.
 */
export const messageLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 30,
  prefix: "rl:message:",
  message: {
    error: "Too many messages. Please slow down.",
    code: "RATE_LIMITED",
  },
});

/**
 * Webhook limiter — 100 requests per minute.
 * Protects against Meta Webhook floods.
 */
export const webhookLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 100,
  prefix: "rl:webhook:",
  skip: (req) => req.headers["x-poset-retry-job"] === "1",
  message: {
    error: "Webhook rate limit exceeded.",
    code: "RATE_LIMITED",
  },
});

/**
 * Public unauthenticated JSON endpoints (waitlist, client error reports).
 * Stricter than the default API limiter to reduce abuse.
 */
export const publicApiLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 30,
  prefix: "rl:public:",
  message: {
    error: "Too many requests on public endpoints. Please try again later.",
    code: "RATE_LIMITED",
  },
});

/**
 * Security violation limiter - Blocks IPs that repeatedly trigger security events
 * 5 security violations per hour leads to temporary block
 */
export const securityViolationLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  prefix: "rl:security:",
  handler: (_req, res) => {
    res.status(429).json({
      error: "Too many security violations. Your IP has been temporarily blocked.",
      code: "SECURITY_BLOCKED",
    });
  },
});

