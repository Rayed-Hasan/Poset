// =============================================================================
// Global Test Setup — Mocks for Supabase, Redis, node-fetch
// server/tests/setup.js
// =============================================================================

import { vi, afterAll, afterEach } from 'vitest';

// ── Environment Variables ──────────────────────────────────────────────────
process.env.NODE_ENV = 'test';
process.env.OPENROUTER_API_KEY = 'test-openrouter-key';
process.env.OPENAI_API_KEY = 'test-openai-key';
process.env.JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long!!';
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.PORT = '5001';
process.env.WHATSAPP_VERIFY_TOKEN = 'test-verify-token';
process.env.WHATSAPP_WEBHOOK_SECRET = 'test-webhook-secret';
process.env.WHATSAPP_APP_SECRET = 'test-app-secret';
process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN = 'test-instagram-verify-token';

// ── Mock: Supabase ─────────────────────────────────────────────────────────
vi.mock('../supabaseClient.js', () => {
  const mockFrom = (_table) => ({
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    contains: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
  });

  const mockAuth = {
    getUser: vi.fn().mockResolvedValue({
      data: {
        user: {
          id: 'test-user-id',
          email: 'test@example.com',
          role: 'authenticated',
        },
      },
      error: null,
    }),
    signUp: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signInWithPassword: vi.fn().mockResolvedValue({ data: {}, error: null }),
  };

  const supabaseInstance = {
    from: vi.fn(mockFrom),
    auth: mockAuth,
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
  };

  return {
    supabase: supabaseInstance,
    supabaseAdmin: supabaseInstance,
  };
});

// ── Mock: BullMQ / Redis ───────────────────────────────────────────────────
vi.mock('bullmq', () => ({
  Queue: vi.fn().mockImplementation(() => ({
    add: vi.fn().mockResolvedValue({ id: 'mock-job-id' }),
    close: vi.fn().mockResolvedValue(undefined),
    getJobCounts: vi.fn().mockResolvedValue({ active: 0, waiting: 0 }),
  })),
  Worker: vi.fn().mockImplementation(() => ({
    close: vi.fn().mockResolvedValue(undefined),
  })),
  QueueEvents: vi.fn().mockImplementation(() => ({
    close: vi.fn().mockResolvedValue(undefined),
  })),
}));

vi.mock('ioredis', () => {
  const store = new Map();
  const RedisMock = vi.fn().mockImplementation(function() {
    return {
      ping: vi.fn().mockResolvedValue('PONG'),
      get: vi.fn().mockImplementation(async (k) => store.get(k) || null),
      set: vi.fn().mockImplementation(async (k, v, ...args) => {
        if (args.includes('NX') && store.has(k)) return null;
        store.set(k, v);
        return 'OK';
      }),
      setex: vi.fn().mockImplementation(async (k, ttl, v) => {
        store.set(k, v);
        return 'OK';
      }),
      del: vi.fn().mockImplementation(async (...keys) => {
        let deleted = 0;
        for (const k of keys) {
          if (store.has(k)) {
            store.delete(k);
            deleted++;
          }
        }
        return deleted;
      }),
      keys: vi.fn().mockImplementation(async (pattern) => {
        // Simple prefix match for testing
        const prefix = pattern.replace('*', '');
        return Array.from(store.keys()).filter(k => k.startsWith(prefix));
      }),
      scan: vi.fn().mockResolvedValue(['0', []]),
      quit: vi.fn().mockResolvedValue('OK'),
      on: vi.fn().mockReturnThis(),
    };
  });
  return { default: RedisMock };
});

// ── Mock: node-fetch ───────────────────────────────────────────────────────
vi.mock('node-fetch', () => ({
  default: vi.fn(),
}));

// ── Mock: Workers / Queues ─────────────────────────────────────────────────
vi.mock('../workers/queue.js', () => ({
  knowledgeQueue: {
    add: vi.fn().mockResolvedValue({ id: 'mock-job-id' }),
  },
  actionQueue: {
    add: vi.fn().mockResolvedValue({ id: 'mock-job-id' }),
  },
  inboundWebhookIngressQueue: {
    add: vi.fn().mockResolvedValue({ id: 'mock-ingress-job-id' }),
  },
  inboundWebhookDlqQueue: {
    add: vi.fn().mockResolvedValue({ id: 'mock-dlq-job-id' }),
  },
  inboundWebhookRetryQueue: {
    add: vi.fn().mockResolvedValue({ id: 'mock-retry-job-id' }),
  },
  connection: {
    ping: vi.fn().mockResolvedValue('PONG'),
  },
}));

// ── Cleanup ────────────────────────────────────────────────────────────────
afterEach(() => {
  vi.clearAllMocks();
});

afterAll(() => {
  vi.restoreAllMocks();
});
