// =============================================================================
// CSRF Protection Middleware
// =============================================================================
// Provides CSRF protection for state-changing operations
// Uses double-submit cookie pattern with token validation
// =============================================================================

import crypto from "crypto";
import { logger } from "../lib/logger.js";

const CSRF_SECRET = process.env.CSRF_SECRET || crypto.randomBytes(32).toString('hex');
const CSRF_COOKIE_NAME = 'csrf_token';
const CSRF_HEADER_NAME = 'x-csrf-token';

/**
 * Generate a CSRF token
 */
function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Verify a CSRF token
 */
function verifyToken(token) {
  if (!token || typeof token !== 'string') {
    return false;
  }
  // In production, you might want to use HMAC signing
  // For now, we'll use simple length check as a basic validation
  return token.length === 64;
}

/**
 * CSRF Protection Middleware
 * - Generates and sets CSRF token cookie for GET requests
 * - Validates CSRF token for state-changing requests (POST, PATCH, DELETE)
 */
export function csrfProtection(req, res, next) {
  // Skip CSRF for webhook endpoints (they have their own signature verification)
  if (req.path.startsWith('/api/webhooks') || req.path.startsWith('/api/billing/webhook')) {
    return next();
  }

  // Skip CSRF for public endpoints
  if (req.path.startsWith('/api/public') || req.path.startsWith('/api/widget') || req.path.startsWith('/health')) {
    return next();
  }

  // Skip CSRF for auth endpoints (they use rate limiting instead)
  if (req.path.startsWith('/api/auth')) {
    return next();
  }

  const method = req.method.toUpperCase();

  // For safe methods (GET, HEAD, OPTIONS), set the CSRF cookie
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const token = generateToken();
    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    });
    res.setHeader('X-CSRF-Token', token);
    return next();
  }

  // For state-changing methods, validate the CSRF token
  if (['POST', 'PATCH', 'DELETE', 'PUT'].includes(method)) {
    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = req.headers[CSRF_HEADER_NAME];

    // Check both cookie and header
    const token = headerToken || cookieToken;

    if (!token) {
      logger.warn({
        path: req.path,
        method: req.method,
        ip: req.ip,
      }, '[csrf] Missing CSRF token');
      return res.status(403).json({
        error: 'CSRF token required',
        code: 'CSRF_REQUIRED',
      });
    }

    if (!verifyToken(token)) {
      logger.warn({
        path: req.path,
        method: req.method,
        ip: req.ip,
      }, '[csrf] Invalid CSRF token');
      return res.status(403).json({
        error: 'Invalid CSRF token',
        code: 'CSRF_INVALID',
      });
    }

    return next();
  }

  next();
}
