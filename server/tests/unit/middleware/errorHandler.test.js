// =============================================================================
// Unit Tests — Global Error Handler Middleware
// server/tests/unit/middleware/errorHandler.test.js
// =============================================================================

import { describe, it, expect, vi } from 'vitest';
import { AppError, globalErrorHandler, notFoundHandler } from '../../../middleware/errorHandler.js';
import { createMockRequest, createMockResponse, createMockNext } from '../../helpers.js';

describe('AppError', () => {
  it('should create an error with statusCode and code', () => {
    const err = new AppError('Test error', 404, 'NOT_FOUND');
    expect(err.message).toBe('Test error');
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe('NOT_FOUND');
    expect(err.isOperational).toBe(true);
  });

  it('should default statusCode to 500 when not provided', () => {
    const err = new AppError('Internal error');
    expect(err.statusCode).toBe(500);
  });

  it('should be an instance of Error', () => {
    const err = new AppError('Test');
    expect(err).toBeInstanceOf(Error);
  });

  it('should accept optional field property', () => {
    const err = new AppError('Validation error', 400, 'VALIDATION_ERROR', 'email');
    expect(err.field).toBe('email');
  });
});

describe('globalErrorHandler', () => {
  const mockReq = createMockRequest({ method: 'GET', path: '/test' });
  const mockNext = createMockNext();

  it('should return structured error for operational AppError', () => {
    const err = new AppError('Resource not found', 404, 'NOT_FOUND');
    const res = createMockResponse();

    globalErrorHandler(err, mockReq, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Resource not found', code: 'NOT_FOUND' })
    );
  });

  it('should include field in response when AppError has field', () => {
    const err = new AppError('Invalid field', 400, 'VALIDATION_ERROR', 'email');
    const res = createMockResponse();

    globalErrorHandler(err, mockReq, res, mockNext);

    const json = res.json.mock.calls[0][0];
    expect(json.field).toBe('email');
  });

  it('should return 500 for unknown non-operational errors', () => {
    const err = new Error('Unknown database crash');
    const res = createMockResponse();

    globalErrorHandler(err, mockReq, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'INTERNAL_ERROR' })
    );
  });

  it('should not leak error message for unknown errors', () => {
    const err = new Error('Sensitive internal message');
    const res = createMockResponse();

    globalErrorHandler(err, mockReq, res, mockNext);

    const json = res.json.mock.calls[0][0];
    expect(json.error).toBe('An unexpected error occurred.');
    expect(json.error).not.toContain('Sensitive internal message');
  });

  it('should handle ZodError with validation details', () => {
    const zodErr = {
      name: 'ZodError',
      errors: [
        { path: ['email'], message: 'Invalid email' },
        { path: ['name'], message: 'Required' },
      ],
    };
    const res = createMockResponse();

    globalErrorHandler(zodErr, mockReq, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(400);
    const json = res.json.mock.calls[0][0];
    expect(json.code).toBe('VALIDATION_ERROR');
    expect(json.details).toHaveLength(2);
    expect(json.details[0]).toMatchObject({ field: 'email', message: 'Invalid email' });
  });

  it('should handle AppError with statusCode 401', () => {
    const err = new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const res = createMockResponse();

    globalErrorHandler(err, mockReq, res, mockNext);
    expect(res.status).toHaveBeenCalledWith(401);
  });
});

describe('notFoundHandler', () => {
  it('should return 404 with route info', () => {
    const req = createMockRequest({ method: 'GET', originalUrl: '/api/unknown-route' });
    const res = createMockResponse();
    const next = createMockNext();

    notFoundHandler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    const json = res.json.mock.calls[0][0];
    expect(json.error).toContain('/api/unknown-route');
    expect(json.code).toBe('NOT_FOUND');
  });
});
