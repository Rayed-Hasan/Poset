// =============================================================================
// Test Helpers — Factories for test data + mock utilities
// server/tests/helpers.js
// =============================================================================

import { vi } from 'vitest';

// ── Mock JWT Token ─────────────────────────────────────────────────────────
export function createTestUser(overrides = {}) {
  return {
    id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    email: 'test@example.com',
    role: 'authenticated',
    created_at: '2024-01-01T00:00:00Z',
    ...overrides,
  };
}

// ── Mock Workspace ─────────────────────────────────────────────────────────
export function createTestWorkspace(overrides = {}) {
  return {
    id: 'b1a2c3d4-e5f6-7890-abcd-ef1234567890',
    name: 'Test Workspace',
    owner_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    plan: 'growth',
    created_at: '2024-01-01T00:00:00Z',
    ...overrides,
  };
}

// ── Mock Bot ───────────────────────────────────────────────────────────────
export function createTestBot(overrides = {}) {
  return {
    id: 'c2b3d4e5-f6a7-8901-bcde-f12345678901',
    workspace_id: 'b1a2c3d4-e5f6-7890-abcd-ef1234567890',
    name: 'Test Bot',
    persona_prompt: 'You are a helpful assistant.',
    fallback_message: 'Let me connect you with a team member.',
    api_key: 'test-api-key-xyz',
    is_active: true,
    widget_config: { primary_color: '#6366f1' },
    created_at: '2024-01-01T00:00:00Z',
    ...overrides,
  };
}

// ── Mock Conversation ──────────────────────────────────────────────────────
export function createTestConversation(overrides = {}) {
  return {
    id: 'd3c4e5f6-a7b8-9012-cdef-123456789012',
    bot_id: 'c2b3d4e5-f6a7-8901-bcde-f12345678901',
    workspace_id: 'b1a2c3d4-e5f6-7890-abcd-ef1234567890',
    lead_id: null,
    status: 'open',
    channel: 'widget',
    created_at: '2024-01-01T00:00:00Z',
    ...overrides,
  };
}

// ── Mock Express Request ───────────────────────────────────────────────────
export function createMockRequest(overrides = {}) {
  return {
    headers: {},
    body: {},
    params: {},
    query: {},
    user: createTestUser(),
    workspaceId: 'b1a2c3d4-e5f6-7890-abcd-ef1234567890',
    userRole: 'admin',
    bot: createTestBot(),
    ip: '127.0.0.1',
    method: 'GET',
    path: '/',
    originalUrl: '/',
    id: 'test-request-id',
    get: function(headerName) {
      const lower = headerName.toLowerCase();
      return this.headers?.[lower] || this.headers?.[headerName];
    },
    ...overrides,
  };
}

// ── Mock Express Response ──────────────────────────────────────────────────
export function createMockResponse() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
    setHeader: vi.fn().mockReturnThis(),
    end: vi.fn().mockReturnThis(),
    cookie: vi.fn().mockReturnThis(),
  };
  return res;
}

// ── Mock Next Function ─────────────────────────────────────────────────────
export function createMockNext() {
  return vi.fn();
}

// ── Mock Supabase Result ───────────────────────────────────────────────────
export function mockSupabaseSuccess(data) {
  return { data, error: null };
}

export function mockSupabaseError(message = 'Database error', code = 'PGRST000') {
  return { data: null, error: { message, code } };
}

// ── Mock OpenRouter Response ───────────────────────────────────────────────
export function mockLLMResponse(content = 'Test AI response') {
  return {
    ok: true,
    status: 200,
    json: vi.fn().mockResolvedValue({
      choices: [
        {
          message: {
            content,
            role: 'assistant',
          },
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
    }),
    text: vi.fn().mockResolvedValue(content),
  };
}

export function mockLLMError(status = 429, message = 'Rate limited') {
  return {
    ok: false,
    status,
    text: vi.fn().mockResolvedValue(message),
    json: vi.fn().mockRejectedValue(new Error('Not JSON')),
  };
}

// ── Mock Embedding Response ────────────────────────────────────────────────
export function mockEmbeddingResponse(dimensions = 1536, count = 1) {
  const embedding = Array.from({ length: dimensions }, (_, i) => i * 0.001);
  return {
    ok: true,
    status: 200,
    json: vi.fn().mockResolvedValue({
      data: Array.from({ length: count }, (_, i) => ({
        embedding,
        index: i,
      })),
      model: 'text-embedding-ada-002',
      usage: { prompt_tokens: 5, total_tokens: 5 },
    }),
    text: vi.fn().mockResolvedValue(''),
  };
}

// ── Auth Header ────────────────────────────────────────────────────────────
export function bearerToken(token = 'test-valid-jwt-token') {
  return { authorization: `Bearer ${token}` };
}

export function workspaceHeader(id = 'b1a2c3d4-e5f6-7890-abcd-ef1234567890') {
  return { 'x-workspace-id': id };
}
