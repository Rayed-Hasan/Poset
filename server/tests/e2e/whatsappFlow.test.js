// =============================================================================
// E2E Tests — WhatsApp Webhook Flow
// server/tests/e2e/whatsappFlow.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';

// Mocks MUST be defined before importing app or other files that use them
vi.mock('../../supabaseClient.js', async (importOriginal) => {
  const actual = await importOriginal();
  const mockDb = {
    from: vi.fn().mockImplementation(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ 
        data: { id: 'bot-1', persona_prompt: 'test', fallback_message: 'error' }, 
        error: null 
      }),
      insert: vi.fn().mockImplementation(() => ({
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { id: 'new-id' }, error: null })
      })),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      // Support await on the chain itself
      then: (onFullfilled) => Promise.resolve({ data: [], error: null }).then(onFullfilled)
    })),
  };

  return {
    ...actual,
    supabase: mockDb,
    supabaseAdmin: mockDb,
  };
});

vi.mock('../../services/whatsapp/router.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    routeWebhookToWorkspace: vi.fn().mockResolvedValue({ workspace_id: 'ws-1', bot_id: 'bot-1', meta_access_token: 'token' }),
    findOrCreateConversation: vi.fn().mockResolvedValue({ conversation_id: 'conv-1', lead_id: 'lead-1' }),
  };
});

vi.mock('../../services/whatsapp/sender.js', () => ({
  isWithin24HourWindow: vi.fn().mockResolvedValue(true),
  sendWhatsAppMessage: vi.fn().mockResolvedValue({ messageId: 'msg-id' }),
  storeOutgoingMessage: vi.fn().mockResolvedValue(),
}));

vi.mock('../../services/whatsapp/optout.js', () => ({
  shouldIgnoreConversation: vi.fn().mockResolvedValue(false),
  isOptOutMessage: vi.fn().mockReturnValue(false),
  handleOptOut: vi.fn().mockResolvedValue(),
}));

vi.mock('../../routes/message.js', () => ({
  runAIPipeline: vi.fn().mockResolvedValue({ reply: 'Test reply', intent: 'greeting', lead_score: 10 }),
  default: vi.fn(), // Mock the default export (router)
}));

import app from '../../app.js';
import { supabaseAdmin, supabase } from '../../supabaseClient.js';
import { actionQueue } from '../../workers/queue.js';


function signPayload(payload, secret = 'test-webhook-secret') {
  const str = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return `sha256=${crypto.createHmac('sha256', secret).update(str).digest('hex')}`;
}

describe('WhatsApp Webhook Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.WHATSAPP_VERIFY_TOKEN = 'test-verify-token';
    process.env.WHATSAPP_WEBHOOK_SECRET = 'test-webhook-secret';
  });

  describe('Step 1: Webhook Verification', () => {
    it('should complete Meta verification handshake', async () => {
      const res = await request(app)
        .get('/api/webhooks/whatsapp')
        .query({
          'hub.mode': 'subscribe',
          'hub.verify_token': 'test-verify-token',
          'hub.challenge': 'unique-challenge-abc123',
        });

      expect(res.status).toBe(200);
      expect(res.text).toBe('unique-challenge-abc123');
    });

    it('should reject verification with wrong token', async () => {
      const res = await request(app)
        .get('/api/webhooks/whatsapp')
        .query({
          'hub.mode': 'subscribe',
          'hub.verify_token': 'WRONG-TOKEN',
          'hub.challenge': 'challenge',
        });

      expect(res.status).toBe(403);
    });
  });

  describe('Step 2: Incoming Message Processing', () => {
    const buildWhatsAppPayload = (messageText, fromNumber = '+919876543210') => ({
      object: 'whatsapp_business_account',
      entry: [
        {
          id: 'business-account-id',
          changes: [
            {
              value: {
                messaging_product: 'whatsapp',
                metadata: {
                  display_phone_number: '+1234567890',
                  phone_number_id: 'phone-number-id-123',
                },
                messages: [
                  {
                    from: fromNumber,
                    id: `wamid.${Date.now()}`,
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    text: { body: messageText },
                    type: 'text',
                  },
                ],
              },
              field: 'messages',
            },
          ],
        },
      ],
    });

    it('should acknowledge WhatsApp message with 200', async () => {
      const payload = buildWhatsAppPayload('What are your features?');

      const res = await request(app)
        .post('/api/webhooks/whatsapp')
        .set('Content-Type', 'application/json')
        .set('x-hub-signature-256', signPayload(payload))
        .send(JSON.stringify(payload));

      // WhatsApp requires immediate 200 ack
      expect([200, 204]).toContain(res.status);
    });

    it('should handle status update payload without error', async () => {
      const statusPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: 'biz-id',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: { phone_number_id: 'pid', display_phone_number: '+1' },
                  statuses: [
                    {
                      id: 'wamid.abc',
                      status: 'delivered',
                      timestamp: '1234567890',
                      recipient_id: '+919876543210',
                    },
                  ],
                },
                field: 'messages',
              },
            ],
          },
        ],
      };

      const res = await request(app)
        .post('/api/webhooks/whatsapp')
        .set('Content-Type', 'application/json')
        .set('x-hub-signature-256', signPayload(statusPayload))
        .send(JSON.stringify(statusPayload));

      expect([200, 204]).toContain(res.status);
    });

    it('should handle payload with no messages gracefully', async () => {
      const emptyPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: 'biz-id',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: { phone_number_id: 'pid', display_phone_number: '+1' },
                },
                field: 'messages',
              },
            ],
          },
        ],
      };

      const res = await request(app)
        .post('/api/webhooks/whatsapp')
        .set('Content-Type', 'application/json')
        .set('x-hub-signature-256', signPayload(emptyPayload))
        .send(JSON.stringify(emptyPayload));

      expect([200, 204]).toContain(res.status);
    });
  });

  describe('Step 3: Server Health During Processing', () => {
    it('server should remain healthy after webhook processing', async () => {
      // Process a webhook
      await request(app)
        .post('/api/webhooks/whatsapp')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({
          object: 'whatsapp_business_account',
          entry: [
            {
              changes: [
                {
                  value: {
                    metadata: { phone_number_id: 'pid' },
                    messages: []
                  }
                }
              ]
            }
          ],
        }));

      // Server should still respond to health checks
      const healthRes = await request(app).get('/');
      expect(healthRes.status).toBe(200);
      expect(healthRes.body.status).toBe('ok');
    });
  });
});


