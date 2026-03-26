// =============================================================================
// Rate Limiting Middleware
// =============================================================================

import rateLimit from "express-rate-limit";

/**
 * Default API rate limiter — 100 requests per minute per IP.
 */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please try again later.",
    code: "RATE_LIMITED",
  },
});

/**
 * Strict limiter for auth endpoints — 10 requests per minute.
 * Prevents brute-force login/signup attempts.
 */
export const authLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many auth attempts. Please try again later.",
    code: "RATE_LIMITED",
  },
});

/**
 * Message endpoint limiter — 30 requests per minute.
 * Prevents abuse of the AI chat endpoint specifically.
 */
export const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many messages. Please slow down.",
    code: "RATE_LIMITED",
  },
});
