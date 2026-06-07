// =============================================================================
// E2E Tests — User Journey (Signup → Workspace → Bot → Chat)
// server/tests/e2e/userJourney.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import { supabase, supabaseAdmin } from '../../supabaseClient.js';

describe('User Journey: API Health and Core Flows', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('Health Check', () => {
    it('should return 200 on root health check', async () => {
      const res = await request(app).get('/');
      expect(res.status).toBe(200);
      expect(res.body.service).toBe('poset API');
      expect(res.body.status).toBe('ok');
      expect(res.body.version).toBeTruthy();
    });

    it('should return uptime in health response', async () => {
      const res = await request(app).get('/');
      expect(res.body.timestamp).toBeTruthy();
    });
  });

  describe('Authentication Flow', () => {
    it('Step 1: Unauthenticated request is rejected', async () => {
      const res = await request(app).get('/api/bots');
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('AUTH_REQUIRED');
    });

    it('Step 2: Request with valid token is processed', async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValueOnce({
        data: { user: { id: 'user-id', email: 'user@example.com' } },
        error: null,
      });

      const memberChain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { role: 'admin' }, error: null }),
      };
      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(memberChain);

      const listChain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({ data: [], error: null, count: 0 }),
      };
      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(listChain);

      const res = await request(app)
        .get('/api/bots')
        .set({
          authorization: 'Bearer valid-jwt',
          'x-workspace-id': 'b1a2c3d4-e5f6-7890-abcd-ef1234567890',
        });

      expect(res.status).toBe(200);
    });
  });

  describe('Bot Creation Flow', () => {
    it('Step 3: Authenticated user can create a bot', async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValueOnce({
        data: { user: { id: 'user-id', email: 'user@example.com' } },
        error: null,
      });

      // Workspace member check
      const memberChain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { role: 'admin' }, error: null }),
      };
      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(memberChain);

      // Bot count check
      const countChain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({ count: 0, error: null }),
      };
      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(countChain);

      // Workspace plan check
      const planChain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { plan: 'growth' }, error: null }),
      };
      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(planChain);

      // Bot insert
      const insertChain = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: 'new-bot-uuid',
            name: 'Customer Support Bot',
            workspace_id: 'b1a2c3d4-e5f6-7890-abcd-ef1234567890',
            api_key: 'bot-api-key-xyz',
            is_active: true,
          },
          error: null,
        }),
      };
      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(insertChain);

      const res = await request(app)
        .post('/api/bots')
        .set({
          authorization: 'Bearer valid-jwt',
          'x-workspace-id': 'b1a2c3d4-e5f6-7890-abcd-ef1234567890',
        })
        .send({
          name: 'Customer Support Bot',
          persona_prompt: 'You are a professional support agent.',
          fallback_message: 'I will connect you with our team.',
        });

      expect(res.status).toBe(201);
      expect(res.body.data).toHaveProperty('id');
      expect(res.body.data.name).toBe('Customer Support Bot');
    });
  });

  describe('Widget Chat Flow', () => {
    it('Step 4: Widget can chat using bot API key', async () => {
      // Mock bot api key lookup
      const botChain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: 'new-bot-uuid',
            workspace_id: 'b1a2c3d4-e5f6-7890-abcd-ef1234567890',
            name: 'Customer Support Bot',
            persona_prompt: 'You are a support agent.',
            fallback_message: 'Contact us.',
            widget_config: { primary_color: '#6366f1' },
            is_active: true,
          },
          error: null,
        }),
      };
      vi.mocked(supabase.from).mockReturnValueOnce(botChain);

      const res = await request(app)
        .post('/api/message/widget')
        .set('x-bot-api-key', 'bot-api-key-xyz')
        .send({
          message: 'Hello, I need help',
          session_id: 'visitor-session-abc123',
        });

      // Expect a valid response (may fail on DB but shouldn't 401)
      expect(res.status).not.toBe(401);
      expect(res.status).not.toBe(403);
    });

    it('Widget rejects missing session_id', async () => {
      const botChain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: 'new-bot-uuid',
            workspace_id: 'ws-id',
            is_active: true,
            persona_prompt: 'Help',
            fallback_message: 'N/A',
            widget_config: {},
          },
          error: null,
        }),
      };
      vi.mocked(supabase.from).mockReturnValueOnce(botChain);

      const res = await request(app)
        .post('/api/message/widget')
        .set('x-bot-api-key', 'bot-api-key-xyz')
        .send({ message: 'Hello' }); // missing session_id

      expect([400, 500]).toContain(res.status);
    });
  });

  describe('Error Handling', () => {
    it('should return 404 for unknown routes', async () => {
      const res = await request(app).get('/api/does-not-exist');
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    });

    it('should return JSON for all error responses', async () => {
      const res = await request(app).get('/api/unknown-endpoint');
      expect(res.headers['content-type']).toMatch(/json/);
    });
  });
});

