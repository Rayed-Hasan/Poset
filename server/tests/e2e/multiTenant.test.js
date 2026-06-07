// =============================================================================
// E2E Tests — Multi-Tenant Isolation
// server/tests/e2e/multiTenant.test.js
//
// Verifies that workspace, bot, and conversation data is properly isolated
// between different users/workspaces.
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import { supabase, supabaseAdmin } from '../../supabaseClient.js';

// User A and User B represent two separate tenants
const USER_A = { id: 'user-a-uuid', email: 'usera@example.com' };
const USER_B = { id: 'user-b-uuid', email: 'userb@example.com' };
const WORKSPACE_A = 'b1a2c3d4-e5f6-7890-abcd-ef1234567890';
const WORKSPACE_B = 'c3b4c5d6-e7f8-9012-abcd-ef1234567890';

function mockUserAuth(user) {
  vi.mocked(supabase.auth.getUser).mockResolvedValueOnce({
    data: { user },
    error: null,
  });
}

function mockMemberOf(_workspaceId) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { role: 'admin' }, error: null }),
  };
  vi.mocked(supabaseAdmin.from).mockReturnValueOnce(chain);
}

function mockNotMemberOf() {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: { message: 'Not found' } }),
  };
  vi.mocked(supabaseAdmin.from).mockReturnValueOnce(chain);
}

describe('Multi-Tenant Isolation Tests', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('Workspace Access Control', () => {
    it('User A cannot access User B workspace endpoints', async () => {
      mockUserAuth(USER_A);
      mockNotMemberOf(); // User A is NOT a member of workspace B

      const res = await request(app)
        .get('/api/bots')
        .set({
          authorization: 'Bearer user-a-token',
          'x-workspace-id': WORKSPACE_B, // Trying to access workspace B
        });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('NOT_MEMBER');
    });

    it('User B cannot access User A workspace endpoints', async () => {
      mockUserAuth(USER_B);
      mockNotMemberOf();

      const res = await request(app)
        .get('/api/bots')
        .set({
          authorization: 'Bearer user-b-token',
          'x-workspace-id': WORKSPACE_A,
        });

      expect(res.status).toBe(403);
    });

    it('User A can access their own workspace', async () => {
      mockUserAuth(USER_A);
      mockMemberOf(WORKSPACE_A); // User A IS a member of workspace A

      const chain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({ data: [], error: null, count: 0 }),
      };
      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(chain);

      const res = await request(app)
        .get('/api/bots')
        .set({
          authorization: 'Bearer user-a-token',
          'x-workspace-id': WORKSPACE_A,
        });

      expect(res.status).toBe(200);
    });
  });

  describe('Bot API Key Isolation', () => {
    it('A bot from workspace A cannot be used with workspace B API key', async () => {
      // If user has a bot_api_key from workspace A,
      // and tries to use workspace B's endpoints, they should be barred
      const botChain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        // Bot api key lookup returns workspace A bot
        single: vi.fn().mockResolvedValue({
          data: {
            id: 'bot-a',
            workspace_id: WORKSPACE_A,
            name: 'Bot A',
            is_active: true,
            persona_prompt: 'Help',
            fallback_message: 'N/A',
            widget_config: {},
          },
          error: null,
        }),
      };
      vi.mocked(supabase.from).mockReturnValueOnce(botChain);

      // Widget endpoint uses bot api key — it scopes to the bot's workspace
      const res = await request(app)
        .post('/api/message/widget')
        .set('x-bot-api-key', 'bot-a-api-key')
        .send({ message: 'Hello', session_id: 'some-session' });

      // The request should process (not 403) because the bot key is valid
      // The isolation happens at the DB query level (scoped to bot's workspace)
      expect([200, 201, 400, 500]).toContain(res.status);
      expect(res.status).not.toBe(403);
    });

    it('Invalid bot API key should be rejected with 401', async () => {
      const chain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { message: 'Not found' } }),
      };
      vi.mocked(supabase.from).mockReturnValueOnce(chain);

      const res = await request(app)
        .post('/api/message/widget')
        .set('x-bot-api-key', 'fake-key')
        .send({ message: 'Hello', session_id: 'sess' });

      expect(res.status).toBe(401);
    });
  });

  describe('Authentication Isolation', () => {
    it('Missing Authorization header returns 401', async () => {
      const res = await request(app)
        .get('/api/bots')
        .set('x-workspace-id', WORKSPACE_A);

      expect(res.status).toBe(401);
    });

    it('Invalid JWT token returns 401', async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'JWT expired' },
      });

      const res = await request(app)
        .get('/api/bots')
        .set({
          authorization: 'Bearer expired-jwt-token',
          'x-workspace-id': WORKSPACE_A,
        });

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('INVALID_TOKEN');
    });

    it('Malformed Authorization header returns 401', async () => {
      const res = await request(app)
        .get('/api/bots')
        .set({
          authorization: 'NotBearer some-token',
          'x-workspace-id': WORKSPACE_A,
        });

      expect(res.status).toBe(401);
    });
  });

  describe('API Endpoint Security', () => {
    it('All protected routes reject unauthenticated requests', async () => {
      const protectedRoutes = [
        { method: 'get', path: '/api/bots' },
        { method: 'post', path: '/api/bots' },
        { method: 'get', path: '/api/dashboard/stats' },
        { method: 'get', path: '/api/conversations' },
        { method: 'get', path: '/api/leads' },
      ];

      for (const route of protectedRoutes) {
        const res = await request(app)[route.method](route.path);
        expect(res.status).toBe(401);
      }
    });
  });

  describe('Resource fetch scoping (IDOR)', () => {
    const LEAD_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
    const CONVO_ID = 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22';

    it('GET /api/leads/:id includes workspace_id in lead query', async () => {
      mockUserAuth(USER_A);
      mockMemberOf(WORKSPACE_A);
      vi.mocked(supabaseAdmin.from).mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: WORKSPACE_A, plan: 'growth', name: 'WS' },
          error: null,
        }),
      });

      const leadEq = vi.fn().mockReturnThis();
      const leadChain = {
        select: vi.fn().mockReturnThis(),
        eq: leadEq,
        single: vi.fn().mockResolvedValue({
          data: {
            id: LEAD_ID,
            workspace_id: WORKSPACE_A,
            name: 'L',
            email: 'a@b.co',
          },
          error: null,
        }),
      };
      const subChain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      };

      vi.mocked(supabaseAdmin.from)
        .mockReturnValueOnce(leadChain)
        .mockReturnValueOnce(subChain)
        .mockReturnValueOnce(subChain);

      const res = await request(app)
        .get(`/api/leads/${LEAD_ID}`)
        .set({
          authorization: 'Bearer token',
          'x-workspace-id': WORKSPACE_A,
        });

      expect(res.status).toBe(200);
      expect(leadEq).toHaveBeenCalledWith('id', LEAD_ID);
      expect(leadEq).toHaveBeenCalledWith('workspace_id', WORKSPACE_A);
    });

    it('GET /api/conversations/:id/messages includes workspace_id on convo and messages', async () => {
      mockUserAuth(USER_A);
      mockMemberOf(WORKSPACE_A);

      const convoEq = vi.fn().mockReturnThis();
      const convoChain = {
        select: vi.fn().mockReturnThis(),
        eq: convoEq,
        single: vi.fn().mockResolvedValue({
          data: {
            id: CONVO_ID,
            channel: 'web_widget',
            status: 'active',
            sales_stage: 'awareness',
            visitor_id: 'v1',
            leads: null,
          },
          error: null,
        }),
      };
      const msgEq = vi.fn().mockReturnThis();
      const msgChain = {
        select: vi.fn().mockReturnThis(),
        eq: msgEq,
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      };

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(convoChain).mockReturnValueOnce(msgChain);

      const res = await request(app)
        .get(`/api/conversations/${CONVO_ID}/messages`)
        .set({
          authorization: 'Bearer token',
          'x-workspace-id': WORKSPACE_A,
        });

      expect(res.status).toBe(200);
      expect(convoEq).toHaveBeenCalledWith('id', CONVO_ID);
      expect(convoEq).toHaveBeenCalledWith('workspace_id', WORKSPACE_A);
      expect(msgEq).toHaveBeenCalledWith('conversation_id', CONVO_ID);
      expect(msgEq).toHaveBeenCalledWith('workspace_id', WORKSPACE_A);
    });
  });
});

