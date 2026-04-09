// =============================================================================
// Billing Routes — Razorpay Integration
// routes/billing.js
//
// Flow:
//  1. Frontend calls POST /api/billing/create-order → gets order_id
//  2. Frontend opens Razorpay Checkout modal with that order_id
//  3. On success, frontend calls POST /api/billing/verify with payment details
//  4. Server verifies HMAC signature and upgrades workspace plan
//
// Additionally:
//  POST /api/webhooks/razorpay handles async payment events
// =============================================================================

import { Router } from "express";
import crypto from "crypto";
import { supabase, supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { AppError } from "../middleware/errorHandler.js";
import { z } from "zod";
import { logger, getRequestId } from "../lib/logger.js";

const router = Router();

// =============================================================================
// Plan pricing (amounts in paise — INR smallest unit)
// =============================================================================
const PLAN_PRICES = {
  growth: { amount: 299900, currency: "INR", name: "Velora Growth" },      // ₹2,999
  pro:    { amount: 999900, currency: "INR", name: "Velora Pro" },         // ₹9,999
};

// =============================================================================
// Schemas
// =============================================================================

const CreateOrderSchema = z.object({
  plan: z.enum(["growth", "pro"]),
});

const VerifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  plan: z.enum(["growth", "pro"]),
});

// =============================================================================
// Razorpay client initialization
// =============================================================================
let razorpayInstance = null;

// Lazy init to avoid crash on startup if keys aren't set
async function initRazorpay() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new AppError(
      "Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to .env",
      503,
      "BILLING_NOT_CONFIGURED"
    );
  }

  if (!razorpayInstance) {
    const { default: Razorpay } = await import("razorpay");
    razorpayInstance = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }

  return razorpayInstance;
}

// =============================================================================
// POST /api/billing/create-order — Create Razorpay Order
// =============================================================================
router.post(
  "/create-order",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateBody(CreateOrderSchema),
  async (req, res, next) => {
    try {
      const { plan } = req.body;
      const planConfig = PLAN_PRICES[plan];

      if (!planConfig) {
        throw new AppError("Invalid plan selected.", 400, "INVALID_PLAN");
      }

      const razorpay = await initRazorpay();

      const order = await razorpay.orders.create({
        amount: planConfig.amount,
        currency: planConfig.currency,
        receipt: `ws_${req.workspaceId}_${Date.now()}`,
        notes: {
          workspace_id: req.workspaceId,
          plan,
          user_id: req.user.id,
        },
      });

      return res.status(200).json({
        data: {
          order_id: order.id,
          amount: order.amount,
          currency: order.currency,
          key_id: process.env.RAZORPAY_KEY_ID,
          plan_name: planConfig.name,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/billing/verify — Verify Razorpay Payment Signature
// =============================================================================
router.post(
  "/verify",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateBody(VerifyPaymentSchema),
  async (req, res, next) => {
    try {
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan } = req.body;

      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keySecret) {
        throw new AppError("Billing not configured.", 503, "BILLING_NOT_CONFIGURED");
      }

      // Verify HMAC signature
      const generatedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

      if (generatedSignature !== razorpay_signature) {
        logger.warn({
          requestId: getRequestId(req),
          orderId: razorpay_order_id,
        }, "[billing/verify] Invalid signature detected");
        throw new AppError("Payment verification failed — invalid signature.", 400, "INVALID_SIGNATURE");
      }

      // Signature is valid — upgrade workspace plan
      const { data: workspace, error } = await supabaseAdmin
        .from("workspaces")
        .update({
          plan,
          razorpay_customer_id: razorpay_payment_id,
          razorpay_subscription_id: razorpay_order_id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", req.workspaceId)
        .select()
        .single();

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          error: error.message
        }, "[billing/verify] Workspace update error");
        throw new AppError("Failed to update workspace plan.", 500);
      }

      logger.info({
        requestId: getRequestId(req),
        workspaceId: req.workspaceId,
        plan,
        paymentId: razorpay_payment_id
      }, `[billing] Workspace upgraded successfully`);

      return res.status(200).json({
        data: {
          plan: workspace.plan,
          payment_id: razorpay_payment_id,
          message: `Successfully upgraded to ${plan} plan.`,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/webhooks/razorpay — Razorpay Webhook Handler
// =============================================================================
router.post("/webhook", async (req, res, next) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (webhookSecret) {
      // Verify webhook signature
      const signature = req.headers["x-razorpay-signature"];
      const bodyString =
        typeof req.body === "string"
          ? req.body
          : JSON.stringify(req.body);

      const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(bodyString)
        .digest("hex");

      if (signature !== expectedSignature) {
        logger.warn({
          requestId: "razorpay_webhook",
          signature
        }, "[webhook/razorpay] Invalid webhook signature");
        return res.status(401).json({ error: "Invalid webhook signature." });
      }
    }

    const event = req.body?.event;
    const payload = req.body?.payload;

    if (!event || !payload) {
      return res.status(200).json({ received: true });
    }

    logger.info({
      requestId: "razorpay_webhook",
      event,
    }, `[webhook/razorpay] Processing event: ${event}`);

    switch (event) {
      case "payment.captured": {
        const notes = payload.payment?.entity?.notes;
        if (notes?.workspace_id && notes?.plan) {
          await supabaseAdmin
            .from("workspaces")
            .update({
              plan: notes.plan,
              updated_at: new Date().toISOString(),
            })
            .eq("id", notes.workspace_id);

          logger.info({
            requestId: "razorpay_webhook",
            workspaceId: notes.workspace_id,
            plan: notes.plan
          }, `[webhook/razorpay] Workspace plan updated via webhook`);
        }
        break;
      }

      case "subscription.cancelled":
      case "payment.failed": {
        const notes = payload.payment?.entity?.notes || payload.subscription?.entity?.notes;
        if (notes?.workspace_id) {
          await supabaseAdmin
            .from("workspaces")
            .update({
              plan: "starter",
              updated_at: new Date().toISOString(),
            })
            .eq("id", notes.workspace_id);

          logger.info({
            requestId: "razorpay_webhook",
            workspaceId: notes.workspace_id
          }, `[webhook/razorpay] Workspace downgraded to starter via webhook`);
        }
        break;
      }

      default:
        logger.info({
          requestId: "razorpay_webhook",
          event
        }, `[webhook/razorpay] Unhandled event type`);
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    logger.error({
      requestId: "razorpay_webhook",
      error: err.message,
      stack: err.stack
    }, "[webhook/razorpay] Error processing webhook");
    return res.status(200).json({ received: true }); // Always 200 to prevent retries
  }
});

export default router;
