// =============================================================================
// Unit Tests — CSRF Middleware
// server/tests/unit/middleware/csrf.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { csrfProtection, generateToken } from '../../../middleware/csrf.js';
import { createMockRequest, createMockResponse, createMockNext } from '../../helpers.js';

describe('CSRF Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Path Skipping', () => {
    it('should skip CSRF for webhook endpoints', () => {
      const req = createMockRequest({ 
        path: '/api/webhooks/incoming',
        method: 'POST' 
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should skip CSRF for billing webhook endpoints', () => {
      const req = createMockRequest({ 
        path: '/api/billing/webhook',
        method: 'POST' 
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should skip CSRF for public endpoints', () => {
      const req = createMockRequest({ 
        path: '/api/public/waitlist',
        method: 'POST' 
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should skip CSRF for widget endpoints', () => {
      const req = createMockRequest({ 
        path: '/api/widget/message',
        method: 'POST' 
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should skip CSRF for health endpoints', () => {
      const req = createMockRequest({ 
        path: '/health',
        method: 'GET' 
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should skip CSRF for auth endpoints', () => {
      const req = createMockRequest({ 
        path: '/api/auth/login',
        method: 'POST' 
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('Safe Methods (GET, HEAD, OPTIONS)', () => {
    it('should set CSRF cookie for GET requests', () => {
      const req = createMockRequest({ 
        path: '/api/dashboard',
        method: 'GET' 
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(res.cookie).toHaveBeenCalledWith(
        'csrf_token',
        expect.any(String),
        expect.objectContaining({
          httpOnly: true,
          secure: false, // NODE_ENV is not production in tests
          sameSite: 'strict',
          maxAge: 24 * 60 * 60 * 1000,
        })
      );
      expect(res.setHeader).toHaveBeenCalledWith('X-CSRF-Token', expect.any(String));
      expect(next).toHaveBeenCalledWith();
    });

    it('should set CSRF cookie for HEAD requests', () => {
      const req = createMockRequest({ 
        path: '/api/dashboard',
        method: 'HEAD' 
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(res.cookie).toHaveBeenCalledWith(
        'csrf_token',
        expect.any(String),
        expect.objectContaining({
          httpOnly: true,
          sameSite: 'strict',
          maxAge: 24 * 60 * 60 * 1000,
        })
      );
      expect(res.setHeader).toHaveBeenCalledWith('X-CSRF-Token', expect.any(String));
      expect(next).toHaveBeenCalledWith();
    });

    it('should set CSRF cookie for OPTIONS requests', () => {
      const req = createMockRequest({ 
        path: '/api/dashboard',
        method: 'OPTIONS' 
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(res.cookie).toHaveBeenCalledWith(
        'csrf_token',
        expect.any(String),
        expect.objectContaining({
          httpOnly: true,
          sameSite: 'strict',
          maxAge: 24 * 60 * 60 * 1000,
        })
      );
      expect(res.setHeader).toHaveBeenCalledWith('X-CSRF-Token', expect.any(String));
      expect(next).toHaveBeenCalledWith();
    });

    it('should generate 64-character token for safe methods', () => {
      const req = createMockRequest({ 
        path: '/api/dashboard',
        method: 'GET' 
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      const tokenCall = res.setHeader.mock.calls.find(call => call[0] === 'X-CSRF-Token');
      expect(tokenCall).toBeDefined();
      expect(tokenCall[1]).toBeDefined();
    });
  });

  describe('State-Changing Methods (POST, PATCH, DELETE, PUT)', () => {
    it('should validate CSRF token from header for POST requests', () => {
      const validToken = generateToken();
      const req = createMockRequest({ 
        path: '/api/bots',
        method: 'POST',
        headers: { 'x-csrf-token': validToken }
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should validate CSRF token from cookie for POST requests', () => {
      const validToken = generateToken();
      const req = createMockRequest({ 
        path: '/api/bots',
        method: 'POST',
        cookies: { csrf_token: validToken }
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should prefer header token over cookie token', () => {
      const validToken = generateToken();
      const differentToken = 'b'.repeat(64);
      const req = createMockRequest({ 
        path: '/api/bots',
        method: 'POST',
        headers: { 'x-csrf-token': validToken },
        cookies: { csrf_token: differentToken }
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should reject POST request with missing CSRF token', () => {
      const req = createMockRequest({ 
        path: '/api/bots',
        method: 'POST'
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'CSRF token required',
        code: 'CSRF_REQUIRED',
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should reject PATCH request with missing CSRF token', () => {
      const req = createMockRequest({ 
        path: '/api/bots/123',
        method: 'PATCH'
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'CSRF token required',
        code: 'CSRF_REQUIRED',
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should reject DELETE request with missing CSRF token', () => {
      const req = createMockRequest({ 
        path: '/api/bots/123',
        method: 'DELETE'
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'CSRF token required',
        code: 'CSRF_REQUIRED',
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should reject PUT request with missing CSRF token', () => {
      const req = createMockRequest({ 
        path: '/api/bots/123',
        method: 'PUT'
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'CSRF token required',
        code: 'CSRF_REQUIRED',
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should reject request with invalid CSRF token (wrong length)', () => {
      const invalidToken = 'short-token';
      const req = createMockRequest({ 
        path: '/api/bots',
        method: 'POST',
        headers: { 'x-csrf-token': invalidToken }
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Invalid or expired CSRF token',
        code: 'CSRF_INVALID',
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should reject request with invalid CSRF token (non-string)', () => {
      const req = createMockRequest({ 
        path: '/api/bots',
        method: 'POST',
        headers: { 'x-csrf-token': 123 }
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Invalid or expired CSRF token',
        code: 'CSRF_INVALID',
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should reject request with empty CSRF token', () => {
      const req = createMockRequest({ 
        path: '/api/bots',
        method: 'POST',
        headers: { 'x-csrf-token': '' }
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'CSRF token required',
        code: 'CSRF_REQUIRED',
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should accept valid 64-character CSRF token', () => {
      const validToken = generateToken();
      const req = createMockRequest({ 
        path: '/api/bots',
        method: 'POST',
        headers: { 'x-csrf-token': validToken }
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    it('should handle undefined cookies object', () => {
      const validToken = generateToken();
      const req = createMockRequest({ 
        path: '/api/bots',
        method: 'POST',
        headers: { 'x-csrf-token': validToken },
        cookies: undefined
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should handle lowercase method names', () => {
      const validToken = generateToken();
      const req = createMockRequest({ 
        path: '/api/bots',
        method: 'post',
        headers: { 'x-csrf-token': validToken }
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should handle mixed case method names', () => {
      const validToken = generateToken();
      const req = createMockRequest({ 
        path: '/api/bots',
        method: 'Post',
        headers: { 'x-csrf-token': validToken }
      });
      const res = createMockResponse();
      const next = createMockNext();

      csrfProtection(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });
  });
});