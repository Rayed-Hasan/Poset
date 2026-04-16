import { logger } from '../lib/logger.js';
import crypto from 'crypto';
import pinoHttp from 'pino-http';
import { recordHttpRequest } from '../lib/metrics.js';

const pinoStringifySymbol = Symbol.for('pino.stringify');
const isRealPinoLogger = typeof logger?.[pinoStringifySymbol] === 'function';

/**
 * middleware/requestLogger.js
 * 
 * Injects a unique x-request-id for every incoming HTTP request and logs
 * request lifecycle metadata using pino-http.
 */
const httpLogger = pinoHttp({
  ...(isRealPinoLogger ? { logger } : {}),
  genReqId: (req) => req.headers['x-request-id'] || crypto.randomUUID(),
  customProps: (req) => ({ requestId: req.id }),
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  customReceivedMessage: (req) => `incoming-request: ${req.method} ${req.url}`,
  customSuccessMessage: (_req, res) => `request-completed: ${res.statusCode}`,
  customErrorMessage: (_req, res, error) => `request-failed: ${res.statusCode} ${error.message}`,
});

export const requestLogger = (req, res, next) => {
  // Capture start time to calculate duration later.
  const start = Date.now();

  httpLogger(req, res, () => {
    res.setHeader('x-request-id', req.id);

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
    });

    next();
  });
};
