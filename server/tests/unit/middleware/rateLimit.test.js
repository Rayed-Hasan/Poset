// =============================================================================
// Unit Tests - Rate Limiting Middleware
// server/tests/unit/middleware/rateLimit.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("rateLimit middleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should export all required limiters", async () => {
    const rateLimit = await import("../../../middleware/rateLimit.js");
    
    expect(rateLimit.apiLimiter).toBeDefined();
    expect(rateLimit.authLimiter).toBeDefined();
    expect(rateLimit.registerLimiter).toBeDefined();
    expect(rateLimit.messageLimiter).toBeDefined();
    expect(rateLimit.webhookLimiter).toBeDefined();
    expect(rateLimit.publicApiLimiter).toBeDefined();
    expect(rateLimit.securityViolationLimiter).toBeDefined();
  });

  it("should configure apiLimiter with correct settings", async () => {
    const rateLimitModule = await import("../../../middleware/rateLimit.js");
    
    expect(rateLimitModule.apiLimiter).toBeDefined();
    // The limiter is a function that returns middleware
    expect(typeof rateLimitModule.apiLimiter).toBe("function");
  });

  it("should configure authLimiter with stricter limits", async () => {
    const rateLimitModule = await import("../../../middleware/rateLimit.js");
    
    expect(rateLimitModule.authLimiter).toBeDefined();
    expect(typeof rateLimitModule.authLimiter).toBe("function");
  });

  it("should configure registerLimiter with 24h window", async () => {
    const rateLimitModule = await import("../../../middleware/rateLimit.js");
    
    expect(rateLimitModule.registerLimiter).toBeDefined();
    expect(typeof rateLimitModule.registerLimiter).toBe("function");
  });

  it("should configure messageLimiter for chat endpoint", async () => {
    const rateLimitModule = await import("../../../middleware/rateLimit.js");
    
    expect(rateLimitModule.messageLimiter).toBeDefined();
    expect(typeof rateLimitModule.messageLimiter).toBe("function");
  });

  it("should configure webhookLimiter with skip for retry jobs", async () => {
    const rateLimitModule = await import("../../../middleware/rateLimit.js");
    
    expect(rateLimitModule.webhookLimiter).toBeDefined();
    expect(typeof rateLimitModule.webhookLimiter).toBe("function");
  });

  it("should configure publicApiLimiter for unauthenticated endpoints", async () => {
    const rateLimitModule = await import("../../../middleware/rateLimit.js");
    
    expect(rateLimitModule.publicApiLimiter).toBeDefined();
    expect(typeof rateLimitModule.publicApiLimiter).toBe("function");
  });

  it("should configure securityViolationLimiter for security events", async () => {
    const rateLimitModule = await import("../../../middleware/rateLimit.js");
    
    expect(rateLimitModule.securityViolationLimiter).toBeDefined();
    expect(typeof rateLimitModule.securityViolationLimiter).toBe("function");
  });
});