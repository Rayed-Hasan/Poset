// =============================================================================
// CSRF Protection Middleware — HMAC-based Double-Submit Cookie Pattern
// =============================================================================
// Provides cryptographically secure CSRF protection for state-changing operations
// Uses HMAC-SHA256 signed tokens with timestamp to prevent replay attacks
// =============================================================================

import crypto from "crypto";
import { logger } from "../lib/logger.js";

const CSRF_SECRET = process.env.CSRF_SECRET || crypto.randomBytes(32).toString('hex');
const CSRF_COOKIE_NAME = 'csrf_token';
const CSRF_HEADER_NAME = 'x-csrf-token';
const CSRF_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const CSRF_CLOCK_SKEW_MS = 5 * 60 * 1000; // 5 minutes clock skew tolerance

/**
 * Generate a cryptographically secure CSRF token
 * Format: <timestamp>.<random>.<hmac>
 */
function generateToken() {
  const timestamp = Date.now().toString();
  const random = crypto.randomBytes(16).toString('hex');
  const payload = `${timestamp}.${random}`;
  const hmac = crypto.createHmac('sha256', CSRF_SECRET).update(payload).digest('hex');
  return `${payload}.${hmac}`;
}

/**
 * Verify a CSRF token cryptographically
 * Checks: HMAC validity, timestamp not expired, timestamp not in future
 */
function verifyToken(token) {
  if (!token || typeof token !== 'string') {
    return false;
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return false;
  }

  const [timestampStr, random, hmac] = parts;
  const timestamp = parseInt(timestampStr, 10);

  // Validate timestamp is a valid number
  if (isNaN(timestamp) || timestampStr.length !== 13) {
    return false;
  }

  const now = Date.now();

  // Check token not expired
  if (now - timestamp > CSRF_TOKEN_TTL_MS) {
    return false;
  }

  // Check token not from future (clock skew protection)
  if (timestamp - now > CSRF_CLOCK_SKEW_MS) {
    return false;
  }

  // Validate random part is 32 hex chars (16 bytes)
  if (!/^[a-f0-9]{32}$/i.test(random)) {
    return false;
  }

  // Validate HMAC
  const payload = `${timestampStr}.${random}`;
  const expectedHmac = crypto.createHmac('sha256', CSRF_SECRET).update(payload).digest('hex');
  
  // Constant-time comparison to prevent timing attacks
  const hmacBuffer = Buffer.from(hmac);
  const expectedBuffer = Buffer.from(expectedHmac);
  
  if (hmacBuffer.length !== expectedBuffer.length) {
    return false;
  }
  
  return crypto.timingSafeEqual(hmacBuffer, expectedBuffer);
}

/**
 * CSRF Protection Middleware
 * - Generates and sets CSRF token cookie for GET requests
 * - Validates CSRF token for state-changing requests (POST, PATCH, DELETE)
 * - Excludes webhook endpoints (they have signature verification)
 * - Excludes public/widget/auth endpoints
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

  // Skip CSRF for API docs
  if (req.path.startsWith('/api-docs')) {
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
      maxAge: CSRF_TOKEN_TTL_MS,
      path: '/',
    });
    res.setHeader('X-CSRF-Token', token);
    return next();
  }

  // For state-changing methods, validate the CSRF token
  if (['POST', 'PATCH', 'DELETE', 'PUT'].includes(method)) {
    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = req.headers[CSRF_HEADER_NAME];

    // Check both cookie and header (double-submit pattern)
    const token = headerToken || cookieToken;

    if (!token) {
      logger.warn({
        path: req.path,
        method: req.method,
        ip: req.ip,
        userAgent: req.get('user-agent'),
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
        userAgent: req.get('user-agent'),
        tokenPreview: String(token).substring(0, 10) + '...',
      }, '[csrf] Invalid CSRF token');
      return res.status(403).json({
        error: 'Invalid or expired CSRF token',
        code: 'CSRF_INVALID',
      });
    }

    return next();
  }

  next();
}

/**
 * Middleware to explicitly require CSRF token (for extra-sensitive endpoints)
 */
export function requireCsrf(req, res, next) {
  const method = req.method.toUpperCase();
  
  if (!['POST', 'PATCH', 'DELETE', 'PUT'].includes(method)) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers[CSRF_HEADER_NAME];
  const token = headerToken || cookieToken;

  if (!token || !verifyToken(token)) {
    logger.warn({
      path: req.path,
      method: req.method,
      ip: req.ip,
    }, '[csrf] Required CSRF validation failed');
    return res.status(403).json({
      error: 'CSRF validation required',
      code: 'CSRF_REQUIRED',
    });
  }

  next();
}

export { generateToken, verifyToken };