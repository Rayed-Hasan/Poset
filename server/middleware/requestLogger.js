import { logger } from '../lib/logger.js';
import crypto from 'crypto';
import { recordHttpRequest } from '../lib/metrics.js';

/**
 * middleware/requestLogger.js
 * 
 * Injects a unique x-request-id for every incoming HTTP request and logs 
 * basic metadata (method, path, requestId).
 */
export const requestLogger = (req, res, next) => {
  // Generate or reuse Request ID
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();
  req.id = requestId;
  res.setHeader('x-request-id', requestId);

  // Log the incoming request
  logger.info({
    requestId,
    method: req.method,
    path: req.path,
    ip: req.ip,
  }, `incoming-request: ${req.method} ${req.path}`);

  // Capture start time to calculate duration later
  const start = Date.now();

  // Log completion when response finishes
  res.on('finish', () => {
    const duration = Date.now() - start;
    const normalizedPath = req.baseUrl && req.route?.path
      ? `${req.baseUrl}${req.route.path}`
      : req.path;

    recordHttpRequest({
      method: req.method,
      path: normalizedPath,
      statusCode: res.statusCode,
      durationMs: duration,
    });

    logger.info({
      requestId,
      method: req.method,
      path: normalizedPath,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
    }, `request-completed: ${res.statusCode}`);
  });

  next();
};
