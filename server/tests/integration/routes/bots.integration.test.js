// =============================================================================
// Integration Tests — Bots Routes
// server/tests/integration/routes/bots.integration.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app.js';
import { supabase, supabaseAdmin } from '../../../supabaseClient.js';
import { createTestBot } from '../../helpers.js';

// Auth mock: always return valid user
vi.mocked(supabase.auth.getUser).mockResolvedValue({
  data: {
    user: { id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', email: 'test@example.com' },
  },
  error: null,
});

// Workspace membership mock helper
function mockWorkspaceMember(role = 'admin') {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { role }, error: null }),
  };
  vi.mocked(supabaseAdmin.from).mockReturnValueOnce(chain);
}

const AUTH_HEADERS = {
  authorization: 'Bearer test-valid-jwt',
  'x-workspace-id': 'b1a2c3d4-e5f6-7890-abcd-ef1234567890',
};

describe('GET /api/bots', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should return 200 with bot list for authenticated user', async () => {
    mockWorkspaceMember('admin');
    const mockBots = [createTestBot(), createTestBot({ id: 'bot-2', name: 'Bot 2' })];

    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: mockBots, error: null, count: mockBots.length }),
    };
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(chain);

    const res = await request(app).get('/api/bots').set(AUTH_HEADERS);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('should return 401 without authorization header', async () => {
    const res = await request(app).get('/api/bots');
    expect(res.status).toBe(401);
  });

  it('should return 400 without workspace header', async () => {
    const res = await request(app)
      .get('/api/bots')
      .set('authorization', 'Bearer test-valid-jwt');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/bots', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should create a bot and return 201', async () => {
    mockWorkspaceMember('admin');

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

    const insertChain = {
      insert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: createTestBot(), error: null }),
    };
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(insertChain);

    const res = await request(app)
      .post('/api/bots')
      .set(AUTH_HEADERS)
      .send({
        name: 'Test Bot',
        persona_prompt: 'You are helpful.',
        fallback_message: 'Contact us.',
      });

    expect(res.status).toBe(201);
  });

  it('should return 400 for missing required fields', async () => {
    mockWorkspaceMember('admin');

    const res = await request(app)
      .post('/api/bots')
      .set(AUTH_HEADERS)
      .send({ name: '' }); // missing required fields

    expect(res.status).toBe(400);
  });

  it('should return 401 without auth', async () => {
    const res = await request(app).post('/api/bots').send({ name: 'Bot' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/bots/:id', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should return 200 with bot detail for valid ID', async () => {
    mockWorkspaceMember('admin');
    const mockBot = createTestBot();

    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: mockBot, error: null }),
    };
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(chain);

    const res = await request(app)
      .get(`/api/bots/${mockBot.id}`)
      .set(AUTH_HEADERS);

    expect(res.status).toBe(200);
  });

  it('should return 400 for invalid UUID format', async () => {
    mockWorkspaceMember('admin');

    const res = await request(app)
      .get('/api/bots/not-a-valid-uuid')
      .set(AUTH_HEADERS);

    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/bots/:id', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should return 401 without auth', async () => {
    const res = await request(app).delete('/api/bots/c2b3d4e5-f6a7-8901-bcde-f12345678901');
    expect(res.status).toBe(401);
  });
});

