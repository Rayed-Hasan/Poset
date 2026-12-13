// =============================================================================
// E2E Test Setup with Testcontainers — Real PostgreSQL + Redis
// =============================================================================
// This replaces the global mocks with real containers for integration testing
// =============================================================================

import { vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer, StartedRedisContainer } from '@testcontainers/redis';
import { createClient } from 'redis';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';

// Global container instances
let pgContainer = null;
let redisContainer = null;
let pgInstance = null;
let redisInstance = null;
let redisClient = null;
let supabaseUrl = '';
let supabaseAnonKey = '';
let supabaseServiceKey = '';

// Test database connection pool
let testDb = null;

/**
 * Start test containers before all tests
 */
export async function startTestContainers() {
  console.log('[E2E Setup] Starting PostgreSQL container...');
  pgContainer = new PostgreSqlContainer('pgvector/pgvector:pg16')
    .withDatabase('poset_test')
    .withUsername('test')
    .withPassword('test')
    .withExposedPorts(5432);

  pgInstance = await pgContainer.start();
  console.log('[E2E Setup] PostgreSQL started on port:', pgInstance.getMappedPort(5432));

  console.log('[E2E Setup] Starting Redis container...');
  redisContainer = new RedisContainer('redis:7-alpine')
    .withExposedPorts(6379);

  redisInstance = await redisContainer.start();
  console.log('[E2E Setup] Redis started on port:', redisInstance.getMappedPort(6379));

  // Initialize Redis client
  redisClient = createClient({
    socket: {
      host: redisInstance.getHost(),
      port: redisInstance.getMappedPort(6379),
    },
  });
  await redisClient.connect();
  console.log('[E2E Setup] Redis client connected');

  // Set environment variables for tests
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = pgInstance.getConnectionUri();
  process.env.PG_HOST = pgInstance.getHost();
  process.env.PG_PORT = String(pgInstance.getMappedPort(5432));
  process.env.PG_DATABASE = 'poset_test';
  process.env.PG_USER = 'test';
  process.env.PG_PASSWORD = 'test';
  process.env.REDIS_URL = `redis://${redisInstance.getHost()}:${redisInstance.getMappedPort(6379)}`;
  process.env.SUPABASE_URL = 'http://localhost:54321'; // Mock for Supabase client
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
  process.env.OPENROUTER_API_KEY = 'test-openrouter-key';
  process.env.OPENAI_API_KEY = 'test-openai-key';
  process.env.ANTHROPIC_API_KEY = 'test-anthropic-key';
  process.env.JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long!!';
  process.env.WHATSAPP_VERIFY_TOKEN = 'test-verify-token';
  process.env.WHATSAPP_WEBHOOK_SECRET = 'test-webhook-secret';
  process.env.WHATSAPP_APP_SECRET = 'test-app-secret';
  process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN = 'test-instagram-verify-token';
  process.env.CSRF_SECRET = 'test-csrf-secret-32-chars-long!!';
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  process.env.RESEND_API_KEY = 're_test_key';
  process.env.ALLOWED_ORIGIN = 'http://localhost:5173';

  // Run migrations
  await runMigrations();

  console.log('[E2E Setup] All containers ready!');
}

/**
 * Run database migrations against test database
 */
async function runMigrations() {
  const fs = await import('fs');
  const path = await import('path');
  const { fileURLToPath } = await import('url');
  
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const migrationsDir = path.join(__dirname, '../../migrations');
  const pg = await import('pg');
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
  });
  testDb = pool;

  await pool.query(`
    CREATE EXTENSION IF NOT EXISTS pgcrypto;
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE TABLE IF NOT EXISTS auth.users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT,
      raw_user_meta_data JSONB NOT NULL DEFAULT '{}'::jsonb
    );
    CREATE OR REPLACE FUNCTION auth.uid()
    RETURNS UUID
    LANGUAGE SQL
    STABLE
    AS $function$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::UUID
    $function$;
  `);

  const migrationFiles = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql')
      && !['000_FULL_PRODUCTION_SETUP.sql', '012_seed_test_data.sql'].includes(f))
    .sort();
  
  for (const file of migrationFiles) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    await pool.query(sql);
    console.log(`[E2E Setup] Applied migration: ${file}`);
  }
  
  console.log('[E2E Setup] Migrations complete');
}

/**
 * Stop test containers after all tests
 */
export async function stopTestContainers() {
  console.log('[E2E Teardown] Stopping containers...');
  
  if (redisClient) {
    await redisClient.quit();
  }
  
  if (testDb) {
    await testDb.end();
  }
  
  if (pgInstance) {
    await pgInstance.stop();
  }
  
  if (redisInstance) {
    await redisInstance.stop();
  }
  
  console.log('[E2E Teardown] All containers stopped');
}

/**
 * Clean database between tests (truncate all tables)
 */
export async function cleanDatabase() {
  if (!testDb) return;
  
  const tables = [
    'llm_usage_events',
    'webhook_deliveries',
    'webhook_subscriptions',
    'workspace_invites',
    'user_mfa_backup_codes',
    'user_mfa_challenges',
    'user_mfa_factors',
    'trial_attempts',
    'monthly_reports',
    'automation_logs',
    'rules',
    'workflow_steps',
    'workflows',
    'integrations',
    'lead_notes',
    'leads',
    'messages',
    'conversations',
    'embeddings',
    'knowledge_base_documents',
    'bots',
    'workspace_members',
    'workspaces',
    'users',
    'waitlist',
    'audit_logs',
  ];
  
  for (const table of tables) {
    try {
      await testDb.query(`TRUNCATE TABLE ${table} RESTART IDENTITY CASCADE;`);
    } catch (err) {
      // Table might not exist yet
    }
  }
  
  // Re-seed the auth.users trigger function
  await testDb.query(`
    CREATE OR REPLACE FUNCTION public.handle_new_user()
    RETURNS TRIGGER AS $$
    BEGIN
      INSERT INTO public.users (id, email, raw_email, normalized_email, full_name, avatar_url)
      VALUES (
        NEW.id,
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'raw_email', ''), NEW.email),
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'raw_email', ''), NEW.email),
        COALESCE(
          NULLIF(NEW.raw_user_meta_data->>'normalized_email', ''),
          public.normalize_email(COALESCE(NULLIF(NEW.raw_user_meta_data->>'raw_email', ''), NEW.email))
        ),
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', NULL)
      )
      ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        raw_email = EXCLUDED.raw_email,
        normalized_email = EXCLUDED.normalized_email,
        full_name = COALESCE(EXCLUDED.full_name, public.users.full_name),
        avatar_url = COALESCE(EXCLUDED.avatar_url, public.users.avatar_url),
        updated_at = NOW();
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql SECURITY DEFINER;
  `);
}

/**
 * Create a test user with workspace
 */
export async function createTestWorkspace(overrides = {}) {
  const userId = randomUUID();
  const workspaceId = randomUUID();
  const email = overrides.email || `test-${Date.now()}@example.com`;
  const password = overrides.password || 'TestPass123!';
  
  // Insert user (simulating Supabase Auth)
  await testDb.query(`
    INSERT INTO users (id, email, raw_email, normalized_email, full_name, created_at, updated_at)
    VALUES ($1, $2, $3, $3, $4, NOW(), NOW())
    ON CONFLICT (id) DO NOTHING
  `, [userId, email, email.toLowerCase(), overrides.name || 'Test User']);
  
  // Insert workspace
  await testDb.query(`
    INSERT INTO workspaces (id, owner_id, name, slug, plan, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
  `, [workspaceId, userId, overrides.workspaceName || 'Test Workspace', `test-${Date.now()}`, overrides.plan || 'starter']);
  
  // Insert workspace member
  await testDb.query(`
    INSERT INTO workspace_members (workspace_id, user_id, role, joined_at)
    VALUES ($1, $2, 'admin', NOW())
  `, [workspaceId, userId]);
  
  // Create a bot
  const botId = randomUUID();
  await testDb.query(`
    INSERT INTO bots (id, workspace_id, name, persona_prompt, is_active, api_key, created_at, updated_at)
    VALUES ($1, $2, $3, $4, true, $5, NOW(), NOW())
  `, [botId, workspaceId, overrides.botName || 'Test Bot', 'You are a helpful assistant.', `bot_${randomUUID().replace(/-/g, '')}`]);
  
  return { userId, workspaceId, botId, email, password };
}

/**
 * Get a Supabase-compatible client for tests (using our test DB)
 */
export function getTestSupabaseClient() {
  // This is a minimal mock that uses our test database
  // For real Supabase integration tests, you'd use a local Supabase instance
  return {
    from: (table) => {
      // Simple query builder that uses testDb
      return {
        select: (columns) => {
          const filters = [];
          const execute = async (singleRow = false, hasNoRowsError = false) => {
            const whereClause = filters
              .map((filter, index) => `${filter.column} ${filter.operator} $${index + 1}`)
              .join(' AND ');
            const result = await testDb.query(
              `SELECT ${columns} FROM ${table}${whereClause ? ` WHERE ${whereClause}` : ''}${singleRow ? ' LIMIT 1' : ''}`,
              filters.map((filter) => filter.value)
            );
            const data = singleRow ? result.rows[0] || null : result.rows;
            return {
              data,
              error: hasNoRowsError && !data ? { message: 'Not found' } : null,
            };
          };
          const query = {
            addFilter: (column, operator, value) => {
              filters.push({ column, operator, value });
              return query;
            },
            eq: (column, value) => query.addFilter(column, '=', value),
            gte: (column, value) => query.addFilter(column, '>=', value),
            lt: (column, value) => query.addFilter(column, '<', value),
            single: () => execute(true, true),
            maybeSingle: () => execute(true),
            then: (resolve, reject) => execute().then(resolve, reject),
            order: () => ({
              limit: () => ({
                range: async (from, to) => {
                  const limit = to - from + 1;
                  const result = await testDb.query(
                    `SELECT ${columns} FROM ${table} LIMIT $1 OFFSET $2`,
                    [limit, from]
                  );
                  return { data: result.rows, error: null, count: result.rows.length };
                },
              }),
            }),
          };
          return query;
        },
        insert: (data) => ({
          select: () => ({
            single: async () => {
              const columns = Object.keys(data);
              const values = Object.values(data);
              const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');
              const result = await testDb.query(
                `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders}) RETURNING *`,
                values
              );
              return { data: result.rows[0], error: null };
            },
          }),
        }),
        update: (data) => ({
          eq: (col, val) => ({
            select: () => ({
              single: async () => {
                const columns = Object.keys(data);
                const values = Object.values(data);
                const setClause = columns.map((c, i) => `${c} = $${i + 1}`).join(', ');
                const result = await testDb.query(
                  `UPDATE ${table} SET ${setClause} WHERE ${col} = $${columns.length + 1} RETURNING *`,
                  [...values, val]
                );
                return { data: result.rows[0] || null, error: result.rows[0] ? null : { message: 'Not found' } };
              },
            }),
          }),
        }),
        delete: () => ({
          eq: (col, val) => ({
            select: () => ({
              single: async () => {
                const result = await testDb.query(
                  `DELETE FROM ${table} WHERE ${col} = $1 RETURNING *`,
                  [val]
                );
                return { data: result.rows[0] || null, error: result.rows[0] ? null : { message: 'Not found' } };
              },
            }),
          }),
        }),
        rpc: async (fnName, params) => {
          const result = await testDb.query(`SELECT * FROM ${fnName}($1)`, [JSON.stringify(params)]);
          return { data: result.rows, error: null };
        },
      };
    },
    auth: {
      getUser: async (token) => {
        try {
          const user = jwt.verify(token, process.env.JWT_SECRET);
          return {
            data: { user: { id: user.id, email: user.email } },
            error: null,
          };
        } catch (error) {
          return { data: { user: null }, error };
        }
      },
    },
    rpc: async (fnName, params) => {
      const result = await testDb.query(`SELECT * FROM ${fnName}($1)`, [JSON.stringify(params)]);
      return { data: result.rows, error: null };
    },
  };
}

/**
 * Mock Supabase modules for tests that need them
 */
export function mockSupabaseModules() {
  const testSupabase = getTestSupabaseClient();
  
  vi.doMock('../../supabaseClient.js', () => ({
    supabase: testSupabase,
    supabaseAdmin: testSupabase,
  }));
  
  vi.doMock('../../lib/credentials.js', () => ({
    encryptCredential: (val) => `enc:${val}`,
    decryptCredential: (val) => val.replace('enc:', ''),
    isEncryptedCredential: (val) => val.startsWith('enc:'),
  }));
  
  vi.doMock('bullmq', () => ({
    Queue: vi.fn().mockImplementation(() => ({
      add: vi.fn().mockResolvedValue({ id: 'mock-job-id' }),
      close: vi.fn().mockResolvedValue(undefined),
    })),
    Worker: vi.fn().mockImplementation(() => ({
      close: vi.fn().mockResolvedValue(undefined),
      on: vi.fn(),
    })),
  }));
}

export { testDb, redisClient, pgInstance, redisInstance };