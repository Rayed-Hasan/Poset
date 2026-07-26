// =============================================================================
// Security Audit Logger Middleware
// =============================================================================
// Logs security-relevant events for audit trail
// Tracks authentication failures, authorization failures, suspicious activities
// =============================================================================

import { logger } from "../lib/logger.js";
import { getRequestId } from "../lib/logger.js";

/**
 * Security event types
 */
const SECURITY_EVENTS = {
  AUTH_FAILURE: 'AUTH_FAILURE',
  AUTH_SUCCESS: 'AUTH_SUCCESS',
  AUTHZ_FAILURE: 'AUTHZ_FAILURE',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  CSRF_FAILURE: 'CSRF_FAILURE',
  SUSPICIOUS_REQUEST: 'SUSPICIOUS_REQUEST',
  MFA_FAILURE: 'MFA_FAILURE',
  MFA_SUCCESS: 'MFA_SUCCESS',
  WEBHOOK_FAILURE: 'WEBHOOK_FAILURE',
};

/**
 * Log a security event
 */
function logSecurityEvent(req, eventType, details = {}) {
  const securityLog = {
    requestId: getRequestId(req),
    eventType,
    timestamp: new Date().toISOString(),
    ip: req.ip,
    userAgent: req.headers['user-agent'],
    path: req.path,
    method: req.method,
    userId: req.user?.id,
    workspaceId: req.workspaceId,
    ...details,
  };

  logger.warn(securityLog, `[security] ${eventType}`);
}

/**
 * Middleware to log authentication failures
 */
export function logAuthFailure(req, res, next) {
  const originalSend = res.send;
  res.send = function(data) {
    if (res.statusCode === 401 && req.path.includes('/auth')) {
      logSecurityEvent(req, SECURITY_EVENTS.AUTH_FAILURE, {
        reason: data?.error || 'Unknown',
      });
    }
    originalSend.call(this, data);
  };
  next();
}

/**
 * Middleware to log authorization failures
 */
export function logAuthzFailure(req, res, next) {
  const originalSend = res.send;
  res.send = function(data) {
    if (res.statusCode === 403) {
      logSecurityEvent(req, SECURITY_EVENTS.AUTHZ_FAILURE, {
        reason: data?.error || 'Unknown',
        requiredRole: data?.code === 'INSUFFICIENT_ROLE' ? 'role_check' : 'unknown',
      });
    }
    originalSend.call(this, data);
  };
  next();
}

/**
 * Middleware to log rate limit violations
 */
export function logRateLimitViolation(req, res, next) {
  const originalSend = res.send;
  res.send = function(data) {
    if (res.statusCode === 429) {
      logSecurityEvent(req, SECURITY_EVENTS.RATE_LIMIT_EXCEEDED, {
        limit: data?.limit,
        reset: data?.resetAt,
      });
    }
    originalSend.call(this, data);
  };
  next();
}

/**
 * Middleware to detect suspicious request patterns
 */
export function detectSuspiciousActivity(req, res, next) {
  // Check for common attack patterns
  const suspiciousPatterns = [
    /\.\./, // Path traversal
    /<script>/i, // XSS attempt
    /union.*select/i, // SQL injection attempt
    /eval\(/i, // Code injection
    /document\.cookie/i, // Cookie theft attempt
  ];

  const body = JSON.stringify(req.body);
  const query = JSON.stringify(req.query);
  const combined = (body + query + req.path).toLowerCase();

  for (const pattern of suspiciousPatterns) {
    if (pattern.test(combined)) {
      logSecurityEvent(req, SECURITY_EVENTS.SUSPICIOUS_REQUEST, {
        pattern: pattern.toString(),
        matched: true,
      });
      // Don't block, just log - let other security measures handle it
      break;
    }
  }

  next();
}

/**
 * Combined security audit middleware
 */
export function securityAuditLogger(req, res, next) {
  logAuthFailure(req, res, () => {});
  logAuthzFailure(req, res, () => {});
  logRateLimitViolation(req, res, () => {});
  detectSuspiciousActivity(req, res, next);
}
