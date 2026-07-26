// =============================================================================
// Input Sanitization Middleware
// =============================================================================
// Sanitizes and validates user input to prevent injection attacks
// =============================================================================

import { z } from "zod";

/**
 * Common injection patterns to detect
 */
const INJECTION_PATTERNS = [
  // SQL injection
  /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|EXEC|ALTER|CREATE)\b.*\b(FROM|INTO|TABLE|WHERE)\b)/i,
  // XSS
  /<script[^>]*>.*?<\/script>/gi,
  /javascript:/gi,
  /on\w+\s*=/gi,
  // Command injection
  /[;&|`$()]/,
  // Path traversal
  /\.\.[\/\\]/,
];

/**
 * Detect potential injection attempts in a string
 */
function detectInjection(value) {
  if (typeof value !== 'string') return false;
  
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(value)) {
      return true;
    }
  }
  return false;
}

/**
 * Recursively scan an object for injection attempts
 */
function scanForInjections(obj, path = '') {
  const results = [];
  
  if (typeof obj === 'string') {
    if (detectInjection(obj)) {
      results.push({ path, value: obj });
    }
  } else if (Array.isArray(obj)) {
    obj.forEach((item, index) => {
      results.push(...scanForInjections(item, `${path}[${index}]`));
    });
  } else if (obj && typeof obj === 'object') {
    Object.entries(obj).forEach(([key, value]) => {
      results.push(...scanForInjections(value, path ? `${path}.${key}` : key));
    });
  }
  
  return results;
}

/**
 * Middleware to sanitize request body, query, and params
 */
export function sanitizeInput(req, res, next) {
  const skipPaths = [
    '/api/message',
    '/api/knowledge',
    '/api/webhooks',
  ];
  
  // Skip sanitization for certain endpoints that need raw input
  if (skipPaths.some(path => req.path.startsWith(path))) {
    return next();
  }
  
  const injections = [
    ...scanForInjections(req.body),
    ...scanForInjections(req.query),
    ...scanForInjections(req.params),
  ];
  
  if (injections.length > 0) {
    return res.status(400).json({
      error: 'Invalid input detected',
      code: 'INVALID_INPUT',
      details: 'Request contains potentially malicious content',
    });
  }
  
  next();
}

/**
 * Zod schema for common string inputs (email, names, etc.)
 */
export const commonStringSchema = z.string()
  .max(1000)
  .transform(val => val.trim())
  .refine(val => !detectInjection(val), {
    message: 'Input contains invalid characters',
  });

/**
 * Schema for email addresses
 */
export const emailSchema = z.string()
  .email()
  .max(255)
  .toLowerCase()
  .trim();

/**
 * Schema for UUIDs
 */
export const uuidSchema = z.string()
  .uuid()
  .transform(val => val.toLowerCase());

/**
 * Schema for safe text (no HTML, limited length)
 */
export const safeTextSchema = z.string()
  .max(5000)
  .transform(val => val.trim())
  .refine(val => !/<[^>]*>/g.test(val), {
    message: 'HTML tags are not allowed',
  });
