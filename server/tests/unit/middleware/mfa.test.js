// =============================================================================
// Unit Tests — MFA Middleware (TOTP)
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  requireMfaSatisfied,
  requireRecentMfa,
} from '../../../middleware/auth.js';
import { createMockRequest, createMockResponse, createMockNext, createTestUser } from '../../helpers.js';

vi.mock('../../../supabaseClient.js', () => {
  const mockFrom = vi.fn();
  
  return {
    supabase: {
      from: mockFrom,
    },
    supabaseAdmin: {
      from: mockFrom,
    },
  };
});

import { supabaseAdmin } from '../../../supabaseClient.js';

const mockUser = createTestUser({ id: 'test-user-mfa' });

function createMfaChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function createMfaChallengeChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
}

describe('MFA Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('requireMfaSatisfied', () => {
    it('should allow access when MFA is not enabled', async () => {
      // No MFA factor found
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: null, error: { code: 'PGRST116' } })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireMfaSatisfied(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should allow access when MFA factor exists but not enabled', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: { enabled_at: null }, error: null })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireMfaSatisfied(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should allow access when valid MFA challenge exists', async () => {
      // MFA factor is enabled
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: { enabled_at: new Date().toISOString() }, error: null })
      );

      // Valid challenge found
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChallengeChain({ data: [{ id: 'challenge-1' }], error: null })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireMfaSatisfied(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should reject when MFA enabled but no valid challenge', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: { enabled_at: new Date().toISOString() }, error: null })
      );

      // No valid challenge
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChallengeChain({ data: [], error: null })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireMfaSatisfied(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 403, code: 'MFA_REQUIRED' })
      );
    });

    it('should reject when challenge expired', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: { enabled_at: new Date().toISOString() }, error: null })
      );

      // Challenge exists but expired
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChallengeChain({ 
          data: [{ id: 'challenge-1', expires_at: new Date(Date.now() - 3600000).toISOString() }], 
          error: null 
        })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireMfaSatisfied(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 403, code: 'MFA_REQUIRED' })
      );
    });

    it('should reject when challenge not verified', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: { enabled_at: new Date().toISOString() }, error: null })
      );

      // Challenge exists but not verified
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChallengeChain({ 
          data: [{ id: 'challenge-1', verified_at: null, expires_at: new Date(Date.now() + 3600000).toISOString() }], 
          error: null 
        })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireMfaSatisfied(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 403, code: 'MFA_REQUIRED' })
      );
    });

    it('should handle database error gracefully', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: null, error: { message: 'Database error' } })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireMfaSatisfied(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 500 })
      );
    });

    it('should handle missing user object', async () => {
      const req = createMockRequest({ user: null });
      const res = createMockResponse();
      const next = createMockNext();

      await requireMfaSatisfied(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 500 })
      );
    });
  });

  describe('requireRecentMfa (Step-up)', () => {
    it('should allow when MFA not enabled', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: null, error: { code: 'PGRST116' } })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireRecentMfa(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should allow when MFA factor not enabled', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: { enabled_at: null }, error: null })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireRecentMfa(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should allow when recent verified challenge exists (within 5 min)', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: { enabled_at: new Date().toISOString() }, error: null })
      );

      // Recent verified challenge (2 minutes ago)
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChallengeChain({ 
          data: [{ 
            id: 'challenge-1', 
            verified_at: new Date(Date.now() - 120000).toISOString(),
            expires_at: new Date(Date.now() + 3600000).toISOString()
          }], 
          error: null 
        })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireRecentMfa(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should reject when no recent challenge (older than 5 min)', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: { enabled_at: new Date().toISOString() }, error: null })
      );

      // Challenge verified 10 minutes ago
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChallengeChain({ 
          data: [{ 
            id: 'challenge-1', 
            verified_at: new Date(Date.now() - 600000).toISOString(),
            expires_at: new Date(Date.now() + 3600000).toISOString()
          }], 
          error: null 
        })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireRecentMfa(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 403, code: 'MFA_STEP_UP_REQUIRED' })
      );
    });

    it('should reject when no verified challenge', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: { enabled_at: new Date().toISOString() }, error: null })
      );

      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChallengeChain({ data: [], error: null })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireRecentMfa(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 403, code: 'MFA_STEP_UP_REQUIRED' })
      );
    });

    it('should handle database error gracefully', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: null, error: { message: 'Database error' } })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireRecentMfa(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 500 })
      );
    });

    it('should handle missing user object', async () => {
      const req = createMockRequest({ user: null });
      const res = createMockResponse();
      const next = createMockNext();

      await requireRecentMfa(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 500 })
      );
    });
  });

  describe('MFA Edge Cases', () => {
    it('should handle PGRST116 (no rows) correctly for factor lookup', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: null, error: { code: 'PGRST116' } })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireMfaSatisfied(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should handle other database error codes correctly', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: null, error: { code: 'PGRST200', message: 'Other error' } })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireMfaSatisfied(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 500 })
      );
    });

    it('should check multiple challenges and find valid one', async () => {
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChain({ data: { enabled_at: new Date().toISOString() }, error: null })
      );

      // Multiple challenges - one valid, one expired
      supabaseAdmin.from.mockReturnValueOnce(
        createMfaChallengeChain({ 
          data: [
            { id: 'challenge-1', verified_at: null, expires_at: new Date(Date.now() - 3600000).toISOString() },
            { id: 'challenge-2', verified_at: new Date().toISOString(), expires_at: new Date(Date.now() + 3600000).toISOString() }
          ], 
          error: null 
        })
      );

      const req = createMockRequest({ user: mockUser });
      const res = createMockResponse();
      const next = createMockNext();

      await requireMfaSatisfied(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });
  });
});