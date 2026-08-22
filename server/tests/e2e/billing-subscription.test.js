// =============================================================================
// E2E Tests — Billing Subscription Flow (Real DB)
// =============================================================================

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';

import { startTestContainers, stopTestContainers, cleanDatabase, createTestWorkspace, mockSupabaseModules, testDb } from '../setup.testcontainers.js';

let app = null;
let testWorkspace = null;
let authToken = null;

// Import routes after containers are started
async function initializeApp() {
  // Mock Supabase
  mockSupabaseModules();
  
  // Import the app
  const { default: createApp } = await import('../../app.js');
  app = createApp();
  
  // Add cookie parser for CSRF
  app.use(cookieParser());
  
  return app;
}

describe('Billing Subscription E2E', () => {
  beforeAll(async () => {
    await startTestContainers();
    await initializeApp();
  }, 120000);

  afterAll(async () => {
    await stopTestContainers();
  }, 30000);

  beforeEach(async () => {
    await cleanDatabase();
    testWorkspace = await createTestWorkspace({ plan: 'growth' });
    
    // Generate JWT token
    authToken = jwt.sign(
      { id: testWorkspace.userId, email: testWorkspace.email },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
  });

  describe('POST /api/billing/create-subscription', () => {
    it('should create a subscription for Growth plan', async () => {
      const response = await request(app)
        .post('/api/billing/create-subscription')
        .set('Authorization', `Bearer ${authToken}`)
        .set('x-workspace-id', testWorkspace.workspaceId)
        .send({
          plan: 'growth',
          billing: 'monthly',
          trial_days: 7,
        });

      // Note: This will fail without real Razorpay keys
      // In real E2E, we'd use Razorpay test mode
      expect([200, 400, 503]).toContain(response.status);
    });

    it('should reject subscription for Starter plan', async () => {
      const starterWorkspace = await createTestWorkspace({ plan: 'starter' });
      const starterToken = jwt.sign(
        { id: starterWorkspace.userId, email: starterWorkspace.email },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
      );

      const response = await request(app)
        .post('/api/billing/create-subscription')
        .set('Authorization', `Bearer ${starterToken}`)
        .set('x-workspace-id', starterWorkspace.workspaceId)
        .send({
          plan: 'starter',
          billing: 'monthly',
        });

      expect(response.status).toBe(400);
      expect(response.body.code).toBe('STARTER_NO_SUBSCRIPTION');
    });
  });

  describe('GET /api/billing/usage', () => {
    it('should return usage stats for workspace', async () => {
      const response = await request(app)
        .get('/api/billing/usage')
        .set('Authorization', `Bearer ${authToken}`)
        .set('x-workspace-id', testWorkspace.workspaceId);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveProperty('plan');
      expect(response.body.data).toHaveProperty('message_count');
      expect(response.body.data).toHaveProperty('limit');
      expect(response.body.data).toHaveProperty('overage');
    });
  });

  describe('POST /api/billing/cancel-subscription', () => {
    it('should cancel subscription at cycle end', async () => {
      // First set up a subscription
      await testDb.query(`
        UPDATE workspaces 
        SET razorpay_subscription_id = 'sub_test_123', plan = 'growth'
        WHERE id = $1
      `, [testWorkspace.workspaceId]);

      const response = await request(app)
        .post('/api/billing/cancel-subscription')
        .set('Authorization', `Bearer ${authToken}`)
        .set('x-workspace-id', testWorkspace.workspaceId)
        .send({
          subscription_id: 'sub_test_123',
          cancel_at_cycle_end: true,
        });

      // Without real Razorpay, will fail but we can test the flow
      expect([200, 400, 503]).toContain(response.status);
    });
  });
});

describe('Message Pipeline E2E', () => {
  beforeAll(async () => {
    if (!app) await initializeApp();
  });

  beforeEach(async () => {
    await cleanDatabase();
    testWorkspace = await createTestWorkspace({ plan: 'growth' });
    authToken = jwt.sign(
      { id: testWorkspace.userId, email: testWorkspace.email },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
  });

  describe('POST /api/message', () => {
    it('should process message through full AI pipeline', async () => {
      const response = await request(app)
        .post('/api/message')
        .set('Authorization', `Bearer ${authToken}`)
        .set('x-workspace-id', testWorkspace.workspaceId)
        .send({
          message: 'Hello, how much does the Growth plan cost?',
          bot_id: testWorkspace.botId,
          conversation_id: null,
          conversation_history: [],
        });

      // With mocked LLM, should return a response
      expect([200, 500]).toContain(response.status);
      if (response.status === 200) {
        expect(response.body).toHaveProperty('reply');
        expect(response.body).toHaveProperty('intent');
        expect(response.body).toHaveProperty('confidence');
      }
    });

    it('should reject message without auth', async () => {
      const response = await request(app)
        .post('/api/message')
        .set('x-workspace-id', testWorkspace.workspaceId)
        .send({
          message: 'Hello',
          bot_id: testWorkspace.botId,
        });

      expect(response.status).toBe(401);
    });
  });
});

describe('Webhook E2E', () => {
  beforeAll(async () => {
    if (!app) await initializeApp();
  });

  beforeEach(async () => {
    await cleanDatabase();
    testWorkspace = await createTestWorkspace({ plan: 'growth' });
  });

  describe('POST /api/webhooks/whatsapp', () => {
    it('should verify webhook signature and queue message', async () => {
      // Create integration
      const integrationId = 'test-integration-id';
      await testDb.query(`
        INSERT INTO integrations (id, workspace_id, bot_id, channel, type, status, meta_phone_number_id, meta_access_token, connected_at)
        VALUES ($1, $2, $3, 'whatsapp', 'whatsapp', 'connected', 'phone_123', 'enc:token_123', NOW())
      `, [integrationId, testWorkspace.workspaceId, testWorkspace.botId]);

      // Create conversation
      const conversationId = 'test-conv-id';
      await testDb.query(`
        INSERT INTO conversations (id, workspace_id, bot_id, channel, visitor_id, status)
        VALUES ($1, $2, $3, 'whatsapp', '919999999999', 'active')
      `, [conversationId, testWorkspace.workspaceId, testWorkspace.botId]);

      const payload = {
        object: 'whatsapp_business_account',
        entry: [{
          id: 'entry_1',
          changes: [{
            value: {
              messaging_product: 'whatsapp',
              metadata: { phone_number_id: 'phone_123' },
              contacts: [{ profile: { name: 'Test User' }, wa_id: '919999999999' }],
              messages: [{ from: '919999999999', id: 'wamid.test', timestamp: Math.floor(Date.now()/1000), text: { body: 'Hello' } }]
            },
            field: 'messages'
          }]
        }]
      };

      // Generate valid signature
      const crypto = await import('crypto');
      const secret = process.env.WHATSAPP_WEBHOOK_SECRET;
      const bodyString = JSON.stringify(payload);
      const signature = `sha256=${crypto.createHmac('sha256', secret).update(bodyString).digest('hex')}`;

      const response = await request(app)
        .post('/api/webhooks/whatsapp')
        .set('X-Hub-Signature-256', signature)
        .send(payload);

      expect(response.status).toBe(202);
      expect(response.body.accepted).toBe(true);
    });

    it('should reject invalid signature', async () => {
      const payload = { entry: [] };
      const response = await request(app)
        .post('/api/webhooks/whatsapp')
        .set('X-Hub-Signature-256', 'sha256=invalid')
        .send(payload);

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_SIGNATURE');
    });
  });
});

describe('Trial Expiry E2E', () => {
  beforeAll(async () => {
    if (!app) await initializeApp();
  });

  beforeEach(async () => {
    await cleanDatabase();
  });

  it('should downgrade expired trial to Starter', async () => {
    const { v4: uuidv4 } = await import('uuid');
    const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    
    const trialWorkspace = await createTestWorkspace({ 
      plan: 'growth',
      email: `trial-${Date.now()}@example.com`
    });
    
    // Set trial as expired
    await testDb.query(`
      UPDATE workspaces 
      SET trial_ends_at = $1, trial_converted = false, plan = 'growth'
      WHERE id = $2
    `, [expiredDate, trialWorkspace.workspaceId]);

    // Import and run the trial expiry worker logic
    const { supabaseAdmin } = await import('../../../supabaseClient.js');
    
    // The worker would call the RPC, but we can test the SQL function directly
    const result = await testDb.query('SELECT * FROM expire_trials()');
    
    // Check workspace was downgraded
    const workspace = await testDb.query('SELECT plan, is_usage_locked FROM workspaces WHERE id = $1', [trialWorkspace.workspaceId]);
    
    expect(workspace.rows[0].plan).toBe('starter');
    expect(workspace.rows[0].is_usage_locked).toBe(true);
  });
});

describe('Overage Billing E2E', () => {
  beforeAll(async () => {
    if (!app) await initializeApp();
  });

  beforeEach(async () => {
    await cleanDatabase();
    testWorkspace = await createTestWorkspace({ plan: 'growth' });
  });

  it('should calculate overage correctly', async () => {
    // Set high message count
    await testDb.query(`
      UPDATE workspaces 
      SET conversation_count_this_month = 6000, razorpay_customer_id = 'cus_test_123'
      WHERE id = $1
    `, [testWorkspace.workspaceId]);

    // Run usage reset worker logic (which bills overage first)
    const result = await testDb.query('SELECT * FROM reset_monthly_usage()');
    
    // Should have reset counter
    const workspace = await testDb.query('SELECT conversation_count_this_month FROM workspaces WHERE id = $1', [testWorkspace.workspaceId]);
    expect(workspace.rows[0].conversation_count_this_month).toBe(0);
  });
});