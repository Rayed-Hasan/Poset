// =============================================================================
// Unit Tests — Zod Validation Middleware
// server/tests/unit/middleware/validate.test.js
// =============================================================================

import { describe, it, expect, vi } from 'vitest';
import { validateBody, validateParams, validateQuery } from '../../../middleware/validate.js';
import { z } from 'zod';
import { createMockResponse, createMockNext } from '../../helpers.js';

describe('validateBody', () => {
  const TestSchema = z.object({
    name: z.string().min(1),
    email: z.string().email(),
    age: z.number().int().positive().optional(),
  });

  it('should call next() with valid body', () => {
    const req = { body: { name: 'Alice', email: 'alice@example.com' } };
    const res = createMockResponse();
    const next = createMockNext();

    validateBody(TestSchema)(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.body).toMatchObject({ name: 'Alice', email: 'alice@example.com' });
  });

  it('should return 400 with validation errors for invalid body', () => {
    const req = { body: { name: '', email: 'not-an-email' } };
    const res = createMockResponse();
    const next = createMockNext();

    validateBody(TestSchema)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Validation failed.', code: 'VALIDATION_ERROR' })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('should include field-level error details', () => {
    const req = { body: { name: 'Alice', email: 'bad' } };
    const res = createMockResponse();
    const next = createMockNext();

    validateBody(TestSchema)(req, res, next);

    const json = res.json.mock.calls[0][0];
    expect(json.details).toBeDefined();
    expect(Array.isArray(json.details)).toBe(true);
    expect(json.details[0]).toHaveProperty('field');
    expect(json.details[0]).toHaveProperty('message');
  });

  it('should return 400 for completely empty body', () => {
    const req = { body: {} };
    const res = createMockResponse();
    const next = createMockNext();

    validateBody(TestSchema)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('should replace req.body with parsed/coerced values', () => {
    const CoerceSchema = z.object({
      value: z.string().transform((s) => s.toUpperCase()),
    });

    const req = { body: { value: 'lowercase' } };
    const res = createMockResponse();
    const next = createMockNext();

    validateBody(CoerceSchema)(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.body.value).toBe('LOWERCASE');
  });
});

describe('validateParams', () => {
  const UUIDSchema = z.object({
    id: z.string().uuid(),
  });

  it('should call next() for valid UUID param', () => {
    const req = { params: { id: '550e8400-e29b-41d4-a716-446655440000' } };
    const res = createMockResponse();
    const next = createMockNext();

    validateParams(UUIDSchema)(req, res, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('should return 400 for invalid UUID param', () => {
    const req = { params: { id: 'not-a-uuid' } };
    const res = createMockResponse();
    const next = createMockNext();

    validateParams(UUIDSchema)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'VALIDATION_ERROR' })
    );
  });

  it('should return 400 for missing param', () => {
    const req = { params: {} };
    const res = createMockResponse();
    const next = createMockNext();

    validateParams(UUIDSchema)(req, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('validateQuery', () => {
  const PageQuerySchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  });

  it('should call next() for valid query params', () => {
    const req = { query: { page: '2', limit: '10' } };
    const res = createMockResponse();
    const next = createMockNext();

    validateQuery(PageQuerySchema)(req, res, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('should apply defaults for missing optional query params', () => {
    const req = { query: {} };
    const res = createMockResponse();
    const next = createMockNext();

    validateQuery(PageQuerySchema)(req, res, next);
    expect(next).toHaveBeenCalledWith();
    expect(req.query.page).toBe(1);
    expect(req.query.limit).toBe(20);
  });

  it('should return 400 for invalid query values', () => {
    const req = { query: { page: '-5', limit: '200' } };
    const res = createMockResponse();
    const next = createMockNext();

    validateQuery(PageQuerySchema)(req, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});
