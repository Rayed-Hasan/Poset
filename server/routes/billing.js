// =============================================================================
// Billing Routes - Razorpay Integration
// routes/billing.js
// =============================================================================

import express, { Router } from "express";
import crypto from "crypto";
import { supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { AppError } from "../middleware/errorHandler.js";
import { z } from "zod";
import { logger, getRequestId } from "../lib/logger.js";
import { logAuditEvent } from "../services/automation/auditService.js";

const router = Router();

// =============================================================================
// Plan pricing (amounts in paise - INR smallest unit)
// =============================================================================
const PLAN_PRICES = {
  starter: { amount: 129900, currency: "INR", name: "poset Starter", monthlyINR: 1299 },
  growth: { amount: 299900, currency: "INR", name: "poset Growth", monthlyINR: 2999 },
  scale: { amount: 799900, currency: "INR", name: "poset Scale", monthlyINR: 7999 },
};

// Annual prices (20% discount = 2.4 months free)
const ANNUAL_PLAN_PRICES = {
  starter: { amount: 1247080, currency: "INR", name: "poset Starter Annual", annualINR: 12471, monthlyINR: 1299, discount_percent: 20 },
  growth: { amount: 2879040, currency: "INR", name: "poset Growth Annual", annualINR: 28790, monthlyINR: 2999, discount_percent: 20 },
  scale: { amount: 7679040, currency: "INR", name: "poset Scale Annual", annualINR: 76790, monthlyINR: 7999, discount_percent: 20 },
};

// Exported for usage enforcement middleware
export const PLAN_LIMITS = {
  starter: {
    ai_messages_per_month:    1000,
    conversations_per_month:  1000,   // backwards compat alias
    channels:                 1,      // WhatsApp/Instagram combined
    bots:                     1,
    kb_documents:             25,
    personas:                 1,
    team_members:             2,
    whatsapp_numbers:         1,
    messaging_channels:       1,
    workflows:                0,
    lead_scoring:             false,
    crm_access:               false,
    crm_sync:                 false,
    api_access:               false,
    white_label:              false,
    webhooks_access:          false,
    overage_allowed:          false,
    overage_rate_per_100:     null,
    gpt4o_priority:           false,
    analytics_days:           30,
    whatsapp_optional:        true,   // Can use widget-only without WA
  },
  growth: {
    ai_messages_per_month:    5000,
    conversations_per_month:  5000,
    channels:                 3,
    bots:                     3,
    kb_documents:             null,   // Unlimited
    personas:                 3,
    team_members:             5,
    whatsapp_numbers:         3,
    messaging_channels:       3,
    workflows:                5,
    lead_scoring:             true,
    crm_access:               true,
    crm_sync:                 true,
    api_access:               false,
    white_label:              false,
    webhooks_access:          false,
    overage_allowed:          true,
    overage_rate_per_100:     5,      // Corrected: covers AI cost + margin
    gpt4o_priority:           false,
    analytics_days:           null,   // Unlimited history
    whatsapp_optional:        true,
  },
  scale: {
    ai_messages_per_month:    20000,
    conversations_per_month:  20000,
    channels:                 null,   // Unlimited
    bots:                     null,
    kb_documents:             null,
    personas:                 null,
    team_members:             15,
    whatsapp_numbers:         null,
    messaging_channels:       null,
    workflows:                null,
    lead_scoring:             true,
    crm_access:               true,
    crm_sync:                 true,
    api_access:               true,
    white_label:              true,
    webhooks_access:          true,
    overage_allowed:          true,
    overage_rate_per_100:     4,      // Corrected: volume discount, still above cost
    gpt4o_priority:           false,
    analytics_days:           null,
    whatsapp_optional:        true,
  },
};

// =============================================================================
// Schemas
// =============================================================================

const CreateOrderSchema = z.object({
  plan: z.enum(["starter", "growth", "scale"]),
  billing: z.enum(["monthly", "annual"]).default("monthly"),
});

const VerifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  plan: z.enum(["starter", "growth", "scale"]),
  billing: z.enum(["monthly", "annual"]).default("monthly"),
});

// =============================================================================
// Razorpay client initialization
// =============================================================================

let razorpayInstance = null;

/**
 * Initialize and memoize Razorpay client.
 *
 * @returns {Promise<any>}
 */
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

/**
 * Calculate plan expiry date from billing cycle.
 *
 * @param {"monthly"|"annual"} billing
 * @returns {Date}
 */
function getPlanExpiryDate(billing) {
  return billing === "annual"
    ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
}

// =============================================================================
// POST /api/billing/create-order
// =============================================================================

router.post(
  "/create-order",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateBody(CreateOrderSchema),
  async (req, res, next) => {
    try {
      const { plan, billing } = req.body;
      const priceMap = billing === "annual" ? ANNUAL_PLAN_PRICES : PLAN_PRICES;
      const planConfig = priceMap[plan];

      if (!planConfig) {
        throw new AppError(`Invalid plan: ${plan}`, 400, "INVALID_PLAN");
      }

      const rzp = await initRazorpay();

      const order = await rzp.orders.create({
        amount: planConfig.amount,
        currency: planConfig.currency,
        receipt: `poset_${req.workspaceId.slice(0, 8)}_${Date.now()}`,
        notes: {
          workspace_id: req.workspaceId,
          plan,
          billing,
        },
      });

      logger.info(
        {
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          plan,
          billing,
          orderId: order.id,
          amount: planConfig.amount,
        },
        "[billing] Razorpay order created"
      );

      res.json({
        success: true,
        data: {
          order_id: order.id,
          amount: planConfig.amount,
          currency: planConfig.currency,
          key_id: process.env.RAZORPAY_KEY_ID,
          plan_name: planConfig.name,
        },
      });
    } catch (err) {
      if (err instanceof AppError) return next(err);
      logger.error({ error: err.message }, "[billing] create-order failed");
      next(new AppError("Failed to create payment order", 500));
    }
  }
);

// =============================================================================
// POST /api/billing/verify
// =============================================================================

router.post(
  "/verify",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateBody(VerifyPaymentSchema),
  async (req, res, next) => {
    try {
      const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        plan,
        billing,
      } = req.body;

      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keySecret) {
        throw new AppError("Billing not configured.", 503, "BILLING_NOT_CONFIGURED");
      }

      const generatedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

      if (generatedSignature !== razorpay_signature) {
        logger.warn(
          {
            requestId: getRequestId(req),
            orderId: razorpay_order_id,
          },
          "[billing/verify] Invalid signature detected"
        );
        throw new AppError(
          "Payment verification failed - invalid signature.",
          400,
          "INVALID_SIGNATURE"
        );
      }

      const expiresAt = getPlanExpiryDate(billing);

      const { data: workspace, error } = await supabaseAdmin
        .from("workspaces")
        .update({
          plan,
          plan_expires_at: expiresAt.toISOString(),
          is_usage_locked: false,
          razorpay_customer_id: razorpay_payment_id,
          razorpay_subscription_id: razorpay_order_id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", req.workspaceId)
        .select()
        .single();

      if (error) {
        logger.error(
          {
            requestId: getRequestId(req),
            workspaceId: req.workspaceId,
            error: error.message,
          },
          "[billing/verify] Workspace update error"
        );
        throw new AppError("Failed to update workspace plan.", 500);
      }

      logger.info(
        {
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          plan,
          billing,
          paymentId: razorpay_payment_id,
        },
        "[billing] Workspace upgraded successfully"
      );

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "billing.plan_updated",
        resourceType: "workspace",
        resourceId: req.workspaceId,
        metadata: {
          plan,
          billing,
          order_id: razorpay_order_id,
          payment_id: razorpay_payment_id,
        },
        ipAddress: req.ip,
      });

      return res.status(200).json({
        success: true,
        data: {
          plan: workspace.plan,
          billing,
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
// GET /api/billing/usage — Check current usage and overage status
// =============================================================================

router.get(
  "/usage",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const { data: workspace } = await supabaseAdmin
        .from("workspaces")
        .select("plan, plan_expires_at, billing_cycle_start")
        .eq("id", req.workspaceId)
        .single();

      if (!workspace) {
        throw new AppError("Workspace not found.", 404, "NOT_FOUND");
      }

      const planLimits = PLAN_LIMITS[workspace.plan];
      if (!planLimits) {
        throw new AppError("Invalid plan configuration.", 500);
      }

      // Calculate current billing cycle
      const cycleStart = workspace.billing_cycle_start 
        ? new Date(workspace.billing_cycle_start)
        : new Date(workspace.plan_expires_at);
      
      cycleStart.setMonth(cycleStart.getMonth() - 1);
      const cycleEnd = new Date(cycleStart);
      cycleEnd.setMonth(cycleEnd.getMonth() + 1);

      // Get message count for current cycle
      const { data: messages } = await supabaseAdmin
        .from("messages")
        .select("id")
        .eq("workspace_id", req.workspaceId)
        .eq("role", "assistant")
        .gte("created_at", cycleStart.toISOString())
        .lt("created_at", cycleEnd.toISOString());

      const messageCount = messages?.length || 0;
      const limit = planLimits.ai_messages_per_month;
      const overage = Math.max(0, messageCount - (limit || Infinity));

      // Calculate overage charges
      let overageCharges = 0;
      if (overage > 0 && planLimits.overage_allowed && planLimits.overage_rate_per_100) {
        const overageBlocks = Math.ceil(overage / 100);
        overageCharges = overageBlocks * planLimits.overage_rate_per_100;
      }

      return res.status(200).json({
        data: {
          plan: workspace.plan,
          cycle_start: cycleStart.toISOString(),
          cycle_end: cycleEnd.toISOString(),
          message_count: messageCount,
          limit: limit,
          overage: overage,
          overage_allowed: planLimits.overage_allowed,
          overage_rate_per_100: planLimits.overage_rate_per_100,
          overage_charges: overageCharges,
          is_usage_locked: workspace.is_usage_locked || false,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/billing/webhook — Razorpay async event handler
// =============================================================================

router.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    try {
      const signature = req.headers["x-razorpay-signature"];
      const secret = process.env.RAZORPAY_KEY_SECRET;

      if (!signature || !secret || typeof signature !== "string") {
        logger.warn("[billing/webhook] Missing signature or secret");
        return res.status(400).json({ error: "Missing signature" });
      }

      const expectedSig = crypto
        .createHmac("sha256", secret)
        .update(req.body)
        .digest("hex");

      const sigBuffer = Buffer.from(signature);
      const expectedBuffer = Buffer.from(expectedSig);

      if (
        sigBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
      ) {
        logger.warn("[billing/webhook] Invalid Razorpay signature");
        return res.status(400).json({ error: "Invalid signature" });
      }

      const event = JSON.parse(req.body.toString());
      logger.info(
        {
          event: event.event,
          entity: event.payload?.payment?.entity?.id,
        },
        "[billing/webhook] Event received"
      );

      switch (event.event) {
        case "payment.captured": {
          const payment = event.payload.payment.entity;
          const { workspace_id, plan, billing } = payment.notes || {};

          if (workspace_id && plan) {
            const expiresAt = getPlanExpiryDate(billing === "annual" ? "annual" : "monthly");

            const { error } = await supabaseAdmin
              .from("workspaces")
              .update({
                plan,
                plan_expires_at: expiresAt.toISOString(),
                is_usage_locked: false,
                updated_at: new Date().toISOString(),
              })
              .eq("id", workspace_id);

            if (error) {
              logger.error(
                {
                  error: error.message,
                  workspace_id,
                  plan,
                },
                "[billing/webhook] Failed to update workspace plan"
              );
            } else {
              logger.info(
                {
                  workspace_id,
                  plan,
                  billing,
                },
                "[billing/webhook] Plan upgraded successfully"
              );
            }
          }
          break;
        }

        case "payment.failed": {
          const payment = event.payload.payment.entity;
          const { workspace_id } = payment.notes || {};
          if (workspace_id) {
            logger.warn({ workspace_id }, "[billing/webhook] Payment failed for workspace");
          }
          break;
        }

        default:
          logger.info({ event: event.event }, "[billing/webhook] Unhandled event type - ignoring");
      }

      res.status(200).json({ received: true });
    } catch (err) {
      logger.error({ error: err.message }, "[billing/webhook] Webhook processing error");
      res.status(200).json({ received: true });
    }
  }
);

export default router;
