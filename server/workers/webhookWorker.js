import { Worker } from 'bullmq';
import axios from 'axios';
import crypto from 'crypto';
import { supabaseAdmin } from '../supabaseClient.js';
import { connection } from './queue.js';
import { logger } from '../lib/logger.js';

const WEBHOOK_TIMEOUT = 10000; // 10s

export const webhookWorker = new Worker(
    'webhook-deliveries',
    async (job) => {
        const { deliveryId, url, secret, eventType, payload, idempotencyKey } = job.data;

        const startTime = Date.now();
        let lastStatus = 0;
        let lastError = null;

        try {
            // Generate HMAC signature
            const signature = crypto
                .createHmac('sha256', secret)
                .update(JSON.stringify(payload))
                .digest('hex');

            const response = await axios.post(url, payload, {
                headers: {
                    'Content-Type': 'application/json',
                    'X-Velora-Signature': `sha256=${signature}`,
                    'X-Velora-Event': eventType,
                    'X-Velora-Idempotency-Key': idempotencyKey,
                    'User-Agent': 'Velora-Webhooks/1.0',
                },
                timeout: WEBHOOK_TIMEOUT,
            });

            lastStatus = response.status;
            
            // Update delivery record on success
            await supabaseAdmin
                .from('webhook_deliveries')
                .update({
                    attempts: job.attemptsMade + 1,
                    last_status: lastStatus,
                    response_ms: Date.now() - startTime,
                    delivered_at: new Date().toISOString(),
                })
                .eq('id', deliveryId);

            return { success: true, status: lastStatus };
        } catch (err) {
            lastStatus = err.response?.status || 0;
            lastError = err.message || 'Unknown error';

            // Update delivery record on failure
            await supabaseAdmin
                .from('webhook_deliveries')
                .update({
                    attempts: job.attemptsMade + 1,
                    last_status: lastStatus,
                    last_error: lastError,
                    response_ms: Date.now() - startTime,
                    next_retry_at: job.nextRetryAt ? new Date(job.nextRetryAt).toISOString() : null,
                })
                .eq('id', deliveryId);

            throw err; // Re-throw for BullMQ to handle retries
        }
    },
    { 
        connection,
        concurrency: 20,
        limiter: {
            max: 100,
            duration: 1000,
        }
    }
);

webhookWorker.on('completed', (job) => {
    logger.info({ jobId: job.id, deliveryId: job.data.deliveryId }, 'Webhook delivered successfully');
});

webhookWorker.on('failed', (job, err) => {
    logger.error({ jobId: job.id, deliveryId: job.data.deliveryId, error: err.message }, 'Webhook delivery failed');
});
