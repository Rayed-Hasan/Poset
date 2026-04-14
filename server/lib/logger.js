import pino from 'pino';

// Get log level from environment or default to 'info'
const logLevel = process.env.LOG_LEVEL || 'info';

/**
 * Centrally configured Pino logger instance.
 * - Pretty-printing enabled in development environment.
 * - Standard JSON format for production for easy log management.
 */
export const logger = pino({
  level: logLevel,
  transport: process.env.NODE_ENV === 'development'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          ignore: 'pid,hostname',
          translateTime: 'SYS:standard',
        },
      }
    : undefined,
});

// Helper for request logging middleware
export function getRequestId(req) {
  return req?.id || req?.headers?.['x-request-id'] || 'system';
}
