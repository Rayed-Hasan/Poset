// =============================================================================
// WhatsApp Webhook Routes
// routes/webhooks.js
//
// Handles incoming WhatsApp messages from Meta Cloud API
// - Webhook verification (GET)
// - Queue-first async ingress handling (POST)
// =============================================================================

import { Router } from "express";
import crypto from "crypto";
import { AppError } from "../middleware/errorHandler.js";
import { webhookLimiter } from "../middleware/rateLimit.js";
import { logger } from "../lib/logger.js";
import { enqueueInboundWebhookIngress } from "../services/webhooks/inboundIngressQueue.js";

const router = Router();

// Env variables should be read dynamically for test compatibility

// =============================================================================
// GET /api/webhooks/whatsapp — Webhook verification
// =============================================================================
// Meta sends a GET request during setup to verify the webhook.
// We respond with a challenge value to prove we own this endpoint.

router.get("/whatsapp", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (mode !== "subscribe" || token !== verifyToken) {
    logger.warn({
      mode,
      token: "REDACTED",
      verifyTokenProvided: !!token
    }, "[webhook/whatsapp] Webhook verification failed: invalid token");
    return res.status(403).json({ error: "Webhook verification failed" });
  }

  logger.info("[webhook/whatsapp] Webhook verified successfully");
  res.status(200).send(challenge);
});

// =============================================================================
// GET /api/webhooks/instagram — Webhook verification
// =============================================================================

router.get("/instagram", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  const verifyToken =
    process.env.INSTAGRAM_VERIFY_TOKEN ||
    process.env.WHATSAPP_VERIFY_TOKEN ||
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (mode !== "subscribe" || token !== verifyToken) {
    logger.warn(
      {
        mode,
        token: "REDACTED",
        verifyTokenProvided: !!token,
      },
      "[webhook/instagram] Webhook verification failed: invalid token"
    );

    return res.status(403).json({ error: "Webhook verification failed" });
  }

  logger.info("[webhook/instagram] Webhook verified successfully");
  res.status(200).send(challenge);
});

// =============================================================================
// POST /api/webhooks/whatsapp — Handle incoming messages
// =============================================================================
// Every incoming WhatsApp message triggers this endpoint.
// Critical: Must verify the X-Hub-Signature-256 header to ensure it's from Meta.

router.post("/whatsapp", webhookLimiter, async (req, res, next) => {
  try {
    // Signature verification remains synchronous at the edge boundary.
    verifyWebhookSignature(
      req,
      process.env.WHATSAPP_WEBHOOK_SECRET,
      "webhook/whatsapp"
    );

    const queued = await enqueueInboundWebhookIngress({
      provider: "whatsapp",
      payload: req.body,
      requestId: req.id,
      source: "provider",
    });

    return res.status(202).json({
      success: true,
      accepted: true,
      duplicate: queued.duplicate,
      queue_job_id: queued.queueJobId,
    });
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// POST /api/webhooks/instagram — Handle incoming Instagram messages
// =============================================================================

router.post("/instagram", webhookLimiter, async (req, res, next) => {
  try {
    verifyWebhookSignature(
      req,
      process.env.INSTAGRAM_WEBHOOK_SECRET || process.env.WHATSAPP_WEBHOOK_SECRET,
      "webhook/instagram"
    );

    const queued = await enqueueInboundWebhookIngress({
      provider: "instagram",
      payload: req.body,
      requestId: req.id,
      source: "provider",
    });

    return res.status(202).json({
      success: true,
      accepted: true,
      duplicate: queued.duplicate,
      queue_job_id: queued.queueJobId,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * verifyWebhookSignature — Verify the webhook came from Meta
 *
 * Meta signs every webhook with X-Hub-Signature-256 header.
 * We verify using the webhook secret to ensure authenticity.
 *
 * @throws {AppError} if signature is invalid
 */
function verifyWebhookSignature(req, secret, provider = "webhook") {
  const signature = req.headers["x-hub-signature-256"];

  if (!secret) {
    logger.error(`[${provider}] Webhook secret not configured`);
    throw new AppError(
      "Webhook configuration error.",
      500,
      "WEBHOOK_CONFIG_ERROR"
    );
  }

  if (!signature) {
    throw new AppError(
      "Missing webhook signature header.",
      401,
      "MISSING_SIGNATURE"
    );
  }

  // Use captured rawBody
  const bodyString = req.rawBody ? req.rawBody.toString() : JSON.stringify(req.body);

  // Recreate the signature
  const expectedSignature = `sha256=${crypto
    .createHmac("sha256", secret)
    .update(bodyString)
    .digest("hex")}`;

  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  // Constant-time comparison to prevent timing attacks
  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
  ) {
    logger.warn({
      requestId: req.id,
      signatureReceived: signature.substring(0, 15) + "..."
    }, `[${provider}] Invalid webhook signature received`);
    throw new AppError("Invalid webhook signature.", 401, "INVALID_SIGNATURE");
  }
}

export default router;

