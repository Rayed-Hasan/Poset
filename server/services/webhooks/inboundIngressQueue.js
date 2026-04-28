import crypto from "crypto";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../lib/logger.js";
import { inboundWebhookIngressQueue } from "../../workers/queue.js";

function extractAccountId(provider, payload) {
  if (provider === "whatsapp") {
    return payload?.entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id || "unknown";
  }

  if (provider === "instagram") {
    return (
      payload?.entry?.[0]?.messaging?.[0]?.recipient?.id ||
      payload?.entry?.[0]?.id ||
      "unknown"
    );
  }

  return "unknown";
}

function extractMessageId(provider, payload) {
  if (provider === "whatsapp") {
    return payload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.id || null;
  }

  if (provider === "instagram") {
    return payload?.entry?.[0]?.messaging?.[0]?.message?.mid || null;
  }

  return null;
}

function digestPayload(payload) {
  const body = JSON.stringify(payload || {});
  return crypto.createHash("sha256").update(body).digest("hex");
}

export function buildInboundIngressJobId({ provider, payload }) {
  const accountId = extractAccountId(provider, payload);
  const messageId = extractMessageId(provider, payload);
  const suffix = messageId || digestPayload(payload);
  return `ingress:${provider}:${accountId}:${suffix}`;
}

export async function enqueueInboundWebhookIngress({
  provider,
  payload,
  requestId,
  source = "provider",
}) {
  if (!provider || !payload) {
    throw new AppError("Webhook ingress queue payload is incomplete.", 400, "INGRESS_PAYLOAD_INVALID");
  }

  const jobId = buildInboundIngressJobId({ provider, payload });

  try {
    const job = await inboundWebhookIngressQueue.add(
      "incoming-webhook-ingress",
      {
        provider,
        payload,
        source,
        sourceRequestId: requestId || null,
        queuedAt: new Date().toISOString(),
      },
      {
        jobId,
      }
    );

    return {
      accepted: true,
      duplicate: false,
      queueJobId: job?.id || jobId,
    };
  } catch (error) {
    const message = String(error?.message || "");
    if (/already exists|jobid/i.test(message)) {
      logger.info(
        {
          provider,
          requestId,
          jobId,
        },
        "[webhook/ingress] Duplicate ingress job deduplicated"
      );

      return {
        accepted: true,
        duplicate: true,
        queueJobId: jobId,
      };
    }

    logger.error(
      {
        provider,
        requestId,
        error: error?.message,
      },
      "[webhook/ingress] Failed to enqueue inbound webhook"
    );

    throw new AppError("Inbound webhook queue unavailable.", 503, "INGRESS_QUEUE_UNAVAILABLE");
  }
}
