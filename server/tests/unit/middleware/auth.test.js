// =============================================================================
// Unit Tests — Auth Middleware
// server/tests/unit/middleware/auth.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  verifyJWT,
  requireWorkspace,
  requireRole,
  verifyBotApiKey,
} from '../../../middleware/auth.js';
import { createMockRequest, createMockResponse, createMockNext, createTestUser } from '../../helpers.js';

vi.mock('../../../supabaseClient.js', () => {
  const mockGetUser = vi.fn();
  const mockFrom = vi.fn();

  return {
    supabase: {
      auth: { getUser: mockGetUser },
      from: mockFrom,
    },
    supabaseAdmin: {
      from: mockFrom,
    },
  };
});

import { supabase, supabaseAdmin } from '../../../supabaseClient.js';

describe('verifyJWT', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should attach user to req on valid token', async () => {
    const mockUser = createTestUser();
    supabase.auth.getUser.mockResolvedValueOnce({ data: { user: mockUser }, error: null });

    const req = createMockRequest({ headers: { authorization: 'Bearer valid-token' } });
    const res = createMockResponse();
    const next = createMockNext();

    await verifyJWT(req, res, next);

    expect(next).toHaveBeenCalledWith(); // no error
    expect(req.user).toEqual(mockUser);
    expect(req.token).toBe('valid-token');
  });

  it('should call next with 401 when Authorization header is missing', async () => {
    const req = createMockRequest({ headers: {} });
    const res = createMockResponse();
    const next = createMockNext();

    await verifyJWT(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, code: 'AUTH_REQUIRED' })
    );
  });

  it('should call next with 401 when token format is wrong', async () => {
    const req = createMockRequest({ headers: { authorization: 'Token bad-format' } });
    const res = createMockResponse();
    const next = createMockNext();

    await verifyJWT(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, code: 'AUTH_REQUIRED' })
    );
  });

  it('should call next with 401 when Supabase returns invalid token', async () => {
    supabase.auth.getUser.mockResolvedValueOnce({
      data: { user: null },
      error: { message: 'Invalid JWT' },
    });

    const req = createMockRequest({ headers: { authorization: 'Bearer bad-token' } });
    const res = createMockResponse();
    const next = createMockNext();

    await verifyJWT(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, code: 'INVALID_TOKEN' })
    );
  });

  it('should call next with 401 on unexpected auth error', async () => {
    supabase.auth.getUser.mockRejectedValueOnce(new Error('Network error'));

    const req = createMockRequest({ headers: { authorization: 'Bearer token' } });
    const res = createMockResponse();
    const next = createMockNext();

    await verifyJWT(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, code: 'AUTH_FAILED' })
    );
  });
});

describe('requireWorkspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should attach workspaceId and userRole on valid membership', async () => {
    const mockChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { role: 'admin' }, error: null }),
    };
    supabaseAdmin.from.mockReturnValueOnce(mockChain);

    const req = createMockRequest({
      headers: { 'x-workspace-id': 'b1a2c3d4-e5f6-7890-abcd-ef1234567890' },
      user: createTestUser(),
    });
    const res = createMockResponse();
    const next = createMockNext();

    await requireWorkspace(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.workspaceId).toBe('b1a2c3d4-e5f6-7890-abcd-ef1234567890');
    expect(req.userRole).toBe('admin');
  });

  it('should call next with 400 when workspace header is missing', async () => {
    const req = createMockRequest({ headers: {} });
    const res = createMockResponse();
    const next = createMockNext();

    await requireWorkspace(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 400, code: 'WORKSPACE_REQUIRED' })
    );
  });

  it('should call next with 400 when workspace ID is not a valid UUID', async () => {
    const req = createMockRequest({ headers: { 'x-workspace-id': 'not-a-uuid' } });
    const res = createMockResponse();
    const next = createMockNext();

    await requireWorkspace(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 400, code: 'INVALID_WORKSPACE_ID' })
    );
  });

  it('should call next with 403 when user is not a workspace member', async () => {
    const mockChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: { message: 'Not found' } }),
    };
    supabaseAdmin.from.mockReturnValueOnce(mockChain);

    const req = createMockRequest({
      headers: { 'x-workspace-id': 'b1a2c3d4-e5f6-7890-abcd-ef1234567890' },
      user: createTestUser(),
    });
    const res = createMockResponse();
    const next = createMockNext();

    await requireWorkspace(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 403, code: 'NOT_MEMBER' })
    );
  });
});

describe('requireRole', () => {
  it('should call next() when user has sufficient role', () => {
    const req = createMockRequest({ userRole: 'admin' });
    const res = createMockResponse();
    const next = createMockNext();

    requireRole('admin', 'owner')(req, res, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('should call next() when user has one of multiple allowed roles', () => {
    const req = createMockRequest({ userRole: 'member' });
    const res = createMockResponse();
    const next = createMockNext();

    requireRole('admin', 'member')(req, res, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('should call next with 403 when user has insufficient role', () => {
    const req = createMockRequest({ userRole: 'member' });
    const res = createMockResponse();
    const next = createMockNext();

    requireRole('admin')(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 403, code: 'INSUFFICIENT_ROLE' })
    );
  });

  it('should call next with 500 when userRole is not set', () => {
    const req = createMockRequest({ userRole: undefined });
    const res = createMockResponse();
    const next = createMockNext();

    requireRole('admin')(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 500 })
    );
  });
});

describe('verifyBotApiKey', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should attach bot and workspaceId on valid API key', async () => {
    const mockBot = {
      id: 'bot-id',
      workspace_id: 'ws-id',
      name: 'Test Bot',
      persona_prompt: 'Help users.',
      fallback_message: 'Contact us.',
      widget_config: {},
      is_active: true,
    };
    const mockChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: mockBot, error: null }),
    };
    supabase.from.mockReturnValueOnce(mockChain);

    const req = createMockRequest({ headers: { 'x-bot-api-key': 'valid-api-key' } });
    const res = createMockResponse();
    const next = createMockNext();

    await verifyBotApiKey(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.bot).toEqual(mockBot);
    expect(req.workspaceId).toBe('ws-id');
  });

  it('should call next with 401 when API key header is missing', async () => {
    const req = createMockRequest({ headers: {} });
    const res = createMockResponse();
    const next = createMockNext();

    await verifyBotApiKey(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, code: 'API_KEY_REQUIRED' })
    );
  });

  it('should call next with 401 when API key is invalid or inactive', async () => {
    const mockChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: { message: 'Not found' } }),
    };
    supabase.from.mockReturnValueOnce(mockChain);

    const req = createMockRequest({ headers: { 'x-bot-api-key': 'invalid-key' } });
    const res = createMockResponse();
    const next = createMockNext();

    await verifyBotApiKey(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, code: 'INVALID_API_KEY' })
    );
  });

  it('should handle database errors during bot lookup', async () => {
    const mockChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockRejectedValue(new Error('Database error')),
    };
    supabase.from.mockReturnValueOnce(mockChain);

    const req = createMockRequest({ headers: { 'x-bot-api-key': 'valid-key' } });
    const res = createMockResponse();
    const next = createMockNext();

    await verifyBotApiKey(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 500 })
    );
  });
});

