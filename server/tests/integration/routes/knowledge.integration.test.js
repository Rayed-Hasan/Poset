// =============================================================================
// Integration Tests — Knowledge Routes
// server/tests/integration/routes/knowledge.integration.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app.js';
import { supabase, supabaseAdmin } from '../../../supabaseClient.js';

vi.mock('../../../services/embedding/embedder.js', () => ({
  embedText: vi.fn().mockResolvedValue(Array(1536).fill(0.1)),
  embedBatch: vi.fn().mockResolvedValue([Array(1536).fill(0.1)]),
}));

vi.mock('../../../services/embedding/chunker.js', () => ({
  chunkText: vi.fn().mockReturnValue([
    { content: 'Chunk one content', chunkIndex: 0 },
    { content: 'Chunk two content', chunkIndex: 1 },
  ]),
}));

function mockAuth() {
  vi.mocked(supabase.auth.getUser).mockResolvedValue({
    data: { user: { id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', email: 'test@example.com' } },
    error: null,
  });
}

function mockWorkspaceMember(role = 'admin') {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { role }, error: null }),
  };
  vi.mocked(supabaseAdmin.from).mockReturnValueOnce(chain);
}

function mockWorkspaceFeatureFlags(flags = { self_serve_enabled: true, concierge_enabled: false }) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({
      data: { id: 'b1a2c3d4-e5f6-7890-abcd-ef1234567890', settings: { feature_flags: flags } },
      error: null,
    }),
  };
  vi.mocked(supabaseAdmin.from).mockReturnValueOnce(chain);
}

const AUTH_HEADERS = {
  authorization: 'Bearer test-valid-jwt',
  'x-workspace-id': 'b1a2c3d4-e5f6-7890-abcd-ef1234567890',
};

describe('GET /api/knowledge/:botId', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth();
  });

  it('should return 200 with knowledge items for a bot', async () => {
    mockWorkspaceMember('admin');

    // Mock for "bots" query
    const botChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id: 'c2b3d4e5-f6a7-8901-bcde-f12345678901' }, error: null }),
    };
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(botChain);

    // Mock for "knowledge_base_documents" query
    const docChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({
        data: [
          { id: 'k1', bot_id: 'c2b3d4e5-f6a7-8901-bcde-f12345678901', type: 'text', title: 'FAQ', created_at: new Date() },
        ],
        error: null,
        count: 1,
      }),
    };
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(docChain);

    const res = await request(app)
      .get('/api/knowledge/c2b3d4e5-f6a7-8901-bcde-f12345678901')
      .set(AUTH_HEADERS);

    expect(res.status).toBe(200);
  });

  it('should return 401 without auth', async () => {
    const res = await request(app).get('/api/knowledge/c2b3d4e5-f6a7-8901-bcde-f12345678901');
    expect(res.status).toBe(401);
  });

  it('should return 400 for invalid bot UUID', async () => {
    mockWorkspaceMember('admin');
    const res = await request(app)
      .get('/api/knowledge/not-a-uuid')
      .set(AUTH_HEADERS);
    expect(res.status).toBe(400);
  });
});

describe('POST /api/knowledge/text', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth();
  });

  it('should return 401 without auth', async () => {
    const res = await request(app)
      .post('/api/knowledge/text')
      .send({ bot_id: 'c2b3d4e5-f6a7-8901-bcde-f12345678901', content: 'Some text', title: 'Test' });
    expect(res.status).toBe(401);
  });

  it('should return 400 for missing required fields', async () => {
    mockWorkspaceMember('admin');
    mockWorkspaceFeatureFlags();

    const res = await request(app)
      .post('/api/knowledge/text')
      .set(AUTH_HEADERS)
      .send({ content: '' }); // missing bot_id

    expect(res.status).toBe(400);
  });
});

describe('POST /api/knowledge/faq', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth();
  });

  it('should return 401 without auth', async () => {
    const res = await request(app)
      .post('/api/knowledge/faq')
      .send({ bot_id: 'bot-id', faqs: [] });
    expect(res.status).toBe(401);
  });

  it('should return 400 for empty FAQs array', async () => {
    mockWorkspaceMember('admin');
    mockWorkspaceFeatureFlags();

    const res = await request(app)
      .post('/api/knowledge/faq')
      .set(AUTH_HEADERS)
      .send({ bot_id: 'c2b3d4e5-f6a7-8901-bcde-f12345678901', question: '', answer: '' });

    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/knowledge/:id', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth();
  });

  it('should return 401 without auth', async () => {
    const res = await request(app)
      .delete('/api/knowledge/550e8400-e29b-41d4-a716-446655440000');
    expect(res.status).toBe(401);
  });
});

