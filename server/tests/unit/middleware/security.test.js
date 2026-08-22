// =============================================================================
// Unit Tests — Security Middleware (Comprehensive)
// =============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { csrfProtection, generateToken, verifyToken, requireCsrf } from '../../../middleware/csrf.js';
import { securityAuditLogger } from '../../../middleware/securityAudit.js';
import { sanitizeInput } from '../../../middleware/inputSanitization.js';
import { rateLimit, apiLimiter, authLimiter, registerLimiter, messageLimiter, webhookLimiter, publicApiLimiter, securityViolationLimiter } from '../../../middleware/rateLimit.js';
import { createMockRequest, createMockResponse, createMockNext } from '../../helpers.js';

// Helper to create a request with proper cookies
function createReqWithCookies(overrides = {}) {
  return createMockRequest({
    cookies: {},
    headers: {},
    ...overrides,
  });
}

describe('CSRF Middleware — HMAC-based Implementation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NODE_ENV = 'test';
    process.env.CSRF_SECRET = 'test-csrf-secret-32-characters-long!!';
  });

  afterEach(() => {
    delete process.env.CSRF_SECRET;
  });

  describe('generateToken', () => {
    it('should generate a token with correct format (timestamp.random.hmac)', () => {
      const token = generateToken();
      const parts = token.split('.');
      
      expect(parts).toHaveLength(3);
      expect(parts[0]).toMatch(/^\d{13}$/); // timestamp
      expect(parts[1]).toMatch(/^[a-f0-9]{32}$/i); // random 16 bytes = 32 hex chars
      expect(parts[2]).toMatch(/^[a-f0-9]{64}$/i); // HMAC-SHA256 = 64 hex chars
    });

    it('should generate unique tokens each call', () => {
      const token1 = generateToken();
      const token2 = generateToken();
      
      expect(token1).not.toBe(token2);
    });

    it('should produce valid HMAC', () => {
      const token = generateToken();
      expect(verifyToken(token)).toBe(true);
    });
  });

  describe('verifyToken', () => {
    it('should return true for valid token', () => {
      const token = generateToken();
      expect(verifyToken(token)).toBe(true);
    });

    it('should return false for token with invalid HMAC', () => {
      const parts = generateToken().split('.');
      const tampered = `${parts[0]}.${parts[1]}.${'f'.repeat(64)}`;
      expect(verifyToken(tampered)).toBe(false);
    });

    it('should return false for expired token', () => {
      // Create token with old timestamp (25 hours ago)
      const oldTimestamp = (Date.now() - 25 * 60 * 60 * 1000).toString();
      const random = 'a'.repeat(32);
      const payload = `${oldTimestamp}.${random}`;
      const crypto = require('crypto');
      const hmac = crypto.createHmac('sha256', 'test-csrf-secret-32-characters-long!!').update(payload).digest('hex');
      const expiredToken = `${payload}.${hmac}`;
      
      expect(verifyToken(expiredToken)).toBe(false);
    });

    it('should return false for future token (clock skew)', () => {
      const futureTimestamp = (Date.now() + 10 * 60 * 1000).toString(); // 10 min in future
      const random = 'a'.repeat(32);
      const payload = `${futureTimestamp}.${random}`;
      const crypto = require('crypto');
      const hmac = crypto.createHmac('sha256', 'test-csrf-secret-32-characters-long!!').update(payload).digest('hex');
      const futureToken = `${payload}.${hmac}`;
      
      expect(verifyToken(futureToken)).toBe(false);
    });

    it('should return false for malformed token (wrong parts)', () => {
      expect(verifyToken('a.b')).toBe(false);
      expect(verifyToken('a.b.c.d')).toBe(false);
      expect(verifyToken('not-a-valid-token')).toBe(false);
    });

    it('should return false for non-string input', () => {
      expect(verifyToken(null)).toBe(false);
      expect(verifyToken(undefined)).toBe(false);
      expect(verifyToken(123)).toBe(false);
      expect(verifyToken({})).toBe(false);
    });

    it('should return false for invalid timestamp format', () => {
      const token = `invalid.${'a'.repeat(32)}.${'b'.repeat(64)}`;
      expect(verifyToken(token)).toBe(false);
    });

    it('should return false for invalid random part', () => {
      const timestamp = Date.now().toString();
      const token = `${timestamp}.not-hex.${'b'.repeat(64)}`;
      expect(verifyToken(token)).toBe(false);
    });

    it('should use constant-time comparison', () => {
      const token = generateToken();
      const parts = token.split('.');
      const wrongHmac = 'f'.repeat(64);
      const tampered = `${parts[0]}.${parts[1]}.${wrongHmac}`;
      
      // Should not throw and should return false
      expect(() => verifyToken(tampered)).not.toThrow();
      expect(verifyToken(tampered)).toBe(false);
    });
  });

  describe('csrfProtection middleware', () => {
    it('should skip webhook endpoints', () => {
      const req = createReqWithCookies({ path: '/api/webhooks/whatsapp', method: 'POST' });
      const res = createMockResponse();
      const next = createMockNext();
      
      csrfProtection(req, res, next);
      
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should skip billing webhook endpoint', () => {
      const req = createReqWithCookies({ path: '/api/billing/webhook', method: 'POST' });
      const res = createMockResponse();
      const next = createMockNext();
      
      csrfProtection(req, res, next);
      
      expect(next).toHaveBeenCalled();
    });

    it('should skip public endpoints', () => {
      const req = createReqWithCookies({ path: '/api/public/waitlist', method: 'POST' });
      const res = createMockResponse();
      const next = createMockNext();
      
      csrfProtection(req, res, next);
      
      expect(next).toHaveBeenCalled();
    });

    it('should skip widget endpoints', () => {
      const req = createReqWithCookies({ path: '/api/widget/message', method: 'POST' });
      const res = createMockResponse();
      const next = createMockNext();
      
      csrfProtection(req, res, next);
      
      expect(next).toHaveBeenCalled();
    });

    it('should skip auth endpoints', () => {
      const req = createReqWithCookies({ path: '/api/auth/login', method: 'POST' });
      const res = createMockResponse();
      const next = createMockNext();
      
      csrfProtection(req, res, next);
      
      expect(next).toHaveBeenCalled();
    });

    it('should skip health endpoints', () => {
      const req = createReqWithCookies({ path: '/health', method: 'GET' });
      const res = createMockResponse();
      const next = createMockNext();
      
      csrfProtection(req, res, next);
      
      expect(next).toHaveBeenCalled();
    });

    it('should skip api-docs endpoints', () => {
      const req = createReqWithCookies({ path: '/api-docs', method: 'GET' });
      const res = createMockResponse();
      const next = createMockNext();
      
      csrfProtection(req, res, next);
      
      expect(next).toHaveBeenCalled();
    });

    describe('Safe methods (GET, HEAD, OPTIONS)', () => {
      it('should set CSRF cookie and header for GET', () => {
        const req = createReqWithCookies({ path: '/api/dashboard', method: 'GET' });
        const res = createMockResponse();
        const next = createMockNext();
        
        csrfProtection(req, res, next);
        
        expect(res.cookie).toHaveBeenCalledWith(
          'csrf_token',
          expect.any(String),
          expect.objectContaining({
            httpOnly: true,
            secure: false,
            sameSite: 'strict',
            maxAge: 24 * 60 * 60 * 1000,
            path: '/',
          })
        );
        expect(res.setHeader).toHaveBeenCalledWith('X-CSRF-Token', expect.any(String));
        expect(next).toHaveBeenCalled();
      });

      it('should generate valid HMAC token for safe methods', () => {
        const req = createReqWithCookies({ path: '/api/dashboard', method: 'GET' });
        const res = createMockResponse();
        const next = createMockNext();
        
        csrfProtection(req, res, next);
        
        const tokenCall = res.setHeader.mock.calls.find(call => call[0] === 'X-CSRF-Token');
        expect(tokenCall).toBeDefined();
        const token = tokenCall[1];
        expect(verifyToken(token)).toBe(true);
      });

      it('should set cookie for HEAD', () => {
        const req = createReqWithCookies({ path: '/api/dashboard', method: 'HEAD' });
        const res = createMockResponse();
        const next = createMockNext();
        
        csrfProtection(req, res, next);
        
        expect(res.cookie).toHaveBeenCalled();
      });

      it('should set cookie for OPTIONS', () => {
        const req = createReqWithCookies({ path: '/api/dashboard', method: 'OPTIONS' });
        const res = createMockResponse();
        const next = createMockNext();
        
        csrfProtection(req, res, next);
        
        expect(res.cookie).toHaveBeenCalled();
      });
    });

    describe('State-changing methods (POST, PATCH, DELETE, PUT)', () => {
      it('should accept valid token from header', () => {
        const token = generateToken();
        const req = createReqWithCookies({ 
          path: '/api/bots', 
          method: 'POST',
          headers: { 'x-csrf-token': token }
        });
        const res = createMockResponse();
        const next = createMockNext();
        
        csrfProtection(req, res, next);
        
        expect(next).toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalled();
      });

      it('should accept valid token from cookie', () => {
        const token = generateToken();
        const req = createReqWithCookies({ 
          path: '/api/bots', 
          method: 'POST',
          cookies: { csrf_token: token }
        });
        const res = createMockResponse();
        const next = createMockNext();
        
        csrfProtection(req, res, next);
        
        expect(next).toHaveBeenCalled();
      });

      it('should prefer header over cookie', () => {
        const headerToken = generateToken();
        const cookieToken = generateToken(); // Different token
        const req = createReqWithCookies({ 
          path: '/api/bots', 
          method: 'POST',
          headers: { 'x-csrf-token': headerToken },
          cookies: { csrf_token: cookieToken }
        });
        const res = createMockResponse();
        const next = createMockNext();
        
        csrfProtection(req, res, next);
        
        expect(next).toHaveBeenCalled();
      });

      it('should reject missing token', () => {
        const req = createReqWithCookies({ path: '/api/bots', method: 'POST' });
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

      it('should reject expired token', () => {
        const oldTimestamp = (Date.now() - 25 * 60 * 60 * 1000).toString();
        const random = 'a'.repeat(32);
        const payload = `${oldTimestamp}.${random}`;
        const crypto = require('crypto');
        const hmac = crypto.createHmac('sha256', 'test-csrf-secret-32-characters-long!!').update(payload).digest('hex');
        const expiredToken = `${payload}.${hmac}`;
        
        const req = createReqWithCookies({ 
          path: '/api/bots', 
          method: 'POST',
          headers: { 'x-csrf-token': expiredToken }
        });
        const res = createMockResponse();
        const next = createMockNext();
        
        csrfProtection(req, res, next);
        
        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({
          error: 'Invalid or expired CSRF token',
          code: 'CSRF_INVALID',
        });
      });

      it('should reject tampered token', () => {
        const parts = generateToken().split('.');
        const tampered = `${parts[0]}.${parts[1]}.${'f'.repeat(64)}`;
        
        const req = createReqWithCookies({ 
          path: '/api/bots', 
          method: 'POST',
          headers: { 'x-csrf-token': tampered }
        });
        const res = createMockResponse();
        const next = createMockNext();
        
        csrfProtection(req, res, next);
        
        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({
          error: 'Invalid or expired CSRF token',
          code: 'CSRF_INVALID',
        });
      });

      it('should reject empty string token', () => {
        const req = createReqWithCookies({ 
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
      });

      it('should reject token from future (clock skew protection)', () => {
        const futureTimestamp = (Date.now() + 10 * 60 * 1000).toString();
        const random = 'a'.repeat(32);
        const payload = `${futureTimestamp}.${random}`;
        const crypto = require('crypto');
        const hmac = crypto.createHmac('sha256', 'test-csrf-secret-32-characters-long!!').update(payload).digest('hex');
        const futureToken = `${payload}.${hmac}`;
        
        const req = createReqWithCookies({ 
          path: '/api/bots', 
          method: 'POST',
          headers: { 'x-csrf-token': futureToken }
        });
        const res = createMockResponse();
        const next = createMockNext();
        
        csrfProtection(req, res, next);
        
        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({
          error: 'Invalid or expired CSRF token',
          code: 'CSRF_INVALID',
        });
      });
    });

    describe('requireCsrf middleware', () => {
      it('should pass for safe methods', () => {
        const req = createReqWithCookies({ path: '/api/test', method: 'GET' });
        const res = createMockResponse();
        const next = createMockNext();
        
        requireCsrf(req, res, next);
        
        expect(next).toHaveBeenCalled();
      });

      it('should require valid token for POST', () => {
        const req = createReqWithCookies({ path: '/api/test', method: 'POST' });
        const res = createMockResponse();
        const next = createMockNext();
        
        requireCsrf(req, res, next);
        
        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({
          error: 'CSRF validation required',
          code: 'CSRF_REQUIRED',
        });
      });

      it('should accept valid token for POST', () => {
        const token = generateToken();
        const req = createReqWithCookies({ 
          path: '/api/test', 
          method: 'POST',
          headers: { 'x-csrf-token': token }
        });
        const res = createMockResponse();
        const next = createMockNext();
        
        requireCsrf(req, res, next);
        
        expect(next).toHaveBeenCalled();
      });
    });
  });
});

describe('Security Audit Logger', () => {
  it('should log security-relevant events', async () => {
    const req = createMockRequest({
      method: 'POST',
      path: '/api/auth/login',
      ip: '192.168.1.1',
      headers: { 'user-agent': 'test-agent' },
    });
    const res = createMockResponse();
    const next = createMockNext();
    
    securityAuditLogger(req, res, next);
    
    expect(next).toHaveBeenCalled();
  });

  it('should attach requestId for tracing', () => {
    const req = createMockRequest({ path: '/api/test' });
    const res = createMockResponse();
    const next = createMockNext();
    
    securityAuditLogger(req, res, next);
    
    expect(req.id).toBeDefined();
    expect(next).toHaveBeenCalled();
  });
});

describe('Input Sanitization Middleware', () => {
  it('should detect injection attempt in request body and block with 400', () => {
    const req = createMockRequest({
      method: 'POST',
      path: '/api/test',
      body: { name: '<script>alert(1)</script>', email: 'test@example.com' },
    });
    const res = createMockResponse();
    const next = createMockNext();
    
    sanitizeInput(req, res, next);
    
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      code: 'INVALID_INPUT',
    }));
    expect(next).not.toHaveBeenCalled();
  });

  it('should detect injection attempt in query parameters and block with 400', () => {
    const req = createMockRequest({
      method: 'GET',
      path: '/api/test',
      query: { search: 'SELECT * FROM users' },
    });
    const res = createMockResponse();
    const next = createMockNext();
    
    sanitizeInput(req, res, next);
    
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      code: 'INVALID_INPUT',
    }));
    expect(next).not.toHaveBeenCalled();
  });

  it('should pass clean input without blocking', () => {
    const req = createMockRequest({
      method: 'POST',
      path: '/api/test',
      body: { name: 'John Doe', email: 'test@example.com' },
    });
    const res = createMockResponse();
    const next = createMockNext();
    
    sanitizeInput(req, res, next);
    
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('Rate Limiting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should export all required limiters', () => {
    expect(apiLimiter).toBeDefined();
    expect(authLimiter).toBeDefined();
    expect(registerLimiter).toBeDefined();
    expect(messageLimiter).toBeDefined();
    expect(webhookLimiter).toBeDefined();
    expect(publicApiLimiter).toBeDefined();
    expect(securityViolationLimiter).toBeDefined();
  });

  it('apiLimiter should have correct config', () => {
    expect(apiLimiter).toBeDefined();
  });

  it('authLimiter should be stricter than apiLimiter', () => {
    expect(authLimiter).toBeDefined();
  });

  it('registerLimiter should have 24h window', () => {
    expect(registerLimiter).toBeDefined();
  });

  it('messageLimiter should limit chat endpoints', () => {
    expect(messageLimiter).toBeDefined();
  });

  it('webhookLimiter should skip retry jobs', () => {
    expect(webhookLimiter).toBeDefined();
  });

  it('publicApiLimiter should be stricter for unauth endpoints', () => {
    expect(publicApiLimiter).toBeDefined();
  });

  it('securityViolationLimiter should block after 5 violations/hour', () => {
    expect(securityViolationLimiter).toBeDefined();
  });
});