import crypto from 'crypto';
import { supabaseAdmin } from '../supabaseClient.js';
import { webhookQueue } from '../workers/queue.js';
import { logger } from '../lib/logger.js';

/**
 * emitWebhookEvent — Dispatches a webhook event to all active subscriptions for a workspace.
 * 
 * @param {string} workspaceId - The workspace ID.
 * @param {string} eventType - The event type (e.g., 'lead_scored', 'conversation_closed').
 * @param {object} payload - The event payload.
 */
export async function emitWebhookEvent(workspaceId, eventType, payload) {
    try {
        // Find active subscriptions for this workspace and event type
        const { data: subscriptions, error } = await supabaseAdmin
            .from('webhook_subscriptions')
            .select('*')
            .eq('workspace_id', workspaceId)
            .eq('status', 'active')
            .contains('enabled_events', [eventType]);

        if (error) throw error;
        if (!subscriptions || subscriptions.length === 0) return;

        // Create deliveries and queue them
        for (const sub of subscriptions) {
            const idempotencyKey = crypto.createHash('sha256')
                .update(`${sub.id}:${eventType}:${JSON.stringify(payload)}:${Date.now()}`)
                .digest('hex');

            const { data: delivery, error: deliveryError } = await supabaseAdmin
                .from('webhook_deliveries')
                .insert({
                    subscription_id: sub.id,
                    event_type: eventType,
                    payload,
                    idempotency_key: idempotencyKey,
                })
                .select()
                .single();

            if (deliveryError) {
                logger.error({ deliveryError, subId: sub.id }, 'Failed to create webhook delivery record');
                continue;
            }

            // Add to BullMQ queue
            await webhookQueue.add('deliver_webhook', {
                deliveryId: delivery.id,
                url: sub.url,
                secret: sub.secret,
                eventType,
                payload,
                idempotencyKey
            }, {
                attempts: 5,
                backoff: {
                    type: 'exponential',
                    delay: 5000,
                },
                removeOnComplete: true,
            });
        }
    } catch (err) {
        logger.error({ err, workspaceId, eventType }, 'Webhook event emission failed');
    }
}
