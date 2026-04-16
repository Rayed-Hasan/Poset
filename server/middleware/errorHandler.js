// =============================================================================
// Error Handler Middleware + AppError Class
// =============================================================================
import { logger } from "../lib/logger.js";
import { captureException } from "../lib/sentry.js";


/**
 * Custom application error with HTTP status code and error code.
 * Throw this from any route/service for consistent error responses.
 */
export class AppError extends Error {
  constructor(message, statusCode = 500, code = null, field = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.field = field;
    this.isOperational = true;
  }
}

/**
 * 404 catch-all — must be mounted AFTER all valid routes.
 */
export function notFoundHandler(req, res, _next) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    code: "NOT_FOUND",
  });
}

/**
 * Global error handler — must be mounted LAST (4 args required for Express).
 * - AppError → returns structured error with appropriate status code
 * - Zod errors → 400 with field-level validation details
 * - Anything else → 500 with safe message (no stack leak)
 */
export function globalErrorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const requestId = req.id || "N/A";

  // Log full details with Pino
  logger.error({
    requestId,
    method: req.method,
    path: req.path,
    statusCode,
    errorCode: err.code,
    message: err.message,
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
  }, `[api-error] ${err.message}`);

  if (statusCode >= 500 || !err.isOperational) {
    captureException(err, {
      tags: {
        layer: "globalErrorHandler",
        method: req.method,
        route: req.path,
        statusCode,
        errorCode: err.code || "UNKNOWN",
      },
      user: req.user?.id ? { id: req.user.id } : undefined,
      extra: {
        requestId,
        params: req.params,
        query: req.query,
      },
    });
  }

  // Known operational error
  if (err.isOperational) {
    const body = { error: err.message };
    if (err.code) body.code = err.code;
    if (err.field) body.field = err.field;
    return res.status(statusCode).json(body);
  }

  // Zod validation error (if thrown directly without wrapper)
  if (err.name === "ZodError") {
    return res.status(400).json({
      error: "Validation failed.",
      code: "VALIDATION_ERROR",
      details: err.errors.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      })),
    });
  }

  // Unknown error — don't leak internals
  return res.status(500).json({
    error: "An unexpected error occurred.",
    code: "INTERNAL_ERROR",
  });
}
