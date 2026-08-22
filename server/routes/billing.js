// =============================================================================
// Billing Routes - Razorpay Subscriptions Integration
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

// Annual prices (20% discount)
const ANNUAL_PLAN_PRICES = {
  starter: { amount: 1247080, currency: "INR", name: "poset Starter Annual", annualINR: 12471, monthlyINR: 1299, discount_percent: 20 },
  growth: { amount: 2879040, currency: "INR", name: "poset Growth Annual", annualINR: 28790, monthlyINR: 2999, discount_percent: 20 },
  scale: { amount: 7679040, currency: "INR", name: "poset Scale Annual", annualINR: 76790, monthlyINR: 7999, discount_percent: 20 },
};

// Razorpay plan IDs (created once in Razorpay dashboard or via API)
// Format: plan_<plan>_<billing>
const RAZORPAY_PLAN_IDS = {
  starter_monthly: process.env.RAZORPAY_PLAN_STARTER_MONTHLY || "plan_starter_monthly",
  starter_annual: process.env.RAZORPAY_PLAN_STARTER_ANNUAL || "plan_starter_annual",
  growth_monthly: process.env.RAZORPAY_PLAN_GROWTH_MONTHLY || "plan_growth_monthly",
  growth_annual: process.env.RAZORPAY_PLAN_GROWTH_ANNUAL || "plan_growth_annual",
  scale_monthly: process.env.RAZORPAY_PLAN_SCALE_MONTHLY || "plan_scale_monthly",
  scale_annual: process.env.RAZORPAY_PLAN_SCALE_ANNUAL || "plan_scale_annual",
};

// Exported for usage enforcement middleware
export const PLAN_LIMITS = {
  starter: {
    ai_messages_per_month:    1000,
    conversations_per_month:  1000,
    channels:                 1,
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
    whatsapp_optional:        true,
  },
  growth: {
    ai_messages_per_month:    5000,
    conversations_per_month:  5000,
    channels:                 3,
    bots:                     3,
    kb_documents:             null,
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
    overage_rate_per_100:     5,
    gpt4o_priority:           false,
    analytics_days:           null,
    whatsapp_optional:        true,
  },
  scale: {
    ai_messages_per_month:    20000,
    conversations_per_month:  20000,
    channels:                 null,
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
    overage_rate_per_100:     4,
    gpt4o_priority:           false,
    analytics_days:           null,
    whatsapp_optional:        true,
  },
};

// =============================================================================
// Schemas
// =============================================================================

const CreateSubscriptionSchema = z.object({
  plan: z.enum(["starter", "growth", "scale"]),
  billing: z.enum(["monthly", "annual"]).default("monthly"),
  trial_days: z.number().int().min(0).max(30).optional().default(7), // 7-day free trial
});

const VerifyPaymentSchema = z.object({
  razorpay_payment_id: z.string().min(1),
  razorpay_subscription_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  plan: z.enum(["starter", "growth", "scale"]),
  billing: z.enum(["monthly", "annual"]).default("monthly"),
});

const CancelSubscriptionSchema = z.object({
  subscription_id: z.string().min(1),
  cancel_at_cycle_end: z.boolean().default(true),
});

const OverageBillingSchema = z.object({
  workspace_id: z.string().uuid(),
  amount: z.number().int().positive(),
  description: z.string().max(255),
});

// =============================================================================
// Razorpay client initialization
// =============================================================================

let razorpayInstance = null;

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

function getRazorpayPlanId(plan, billing) {
  return RAZORPAY_PLAN_IDS[`${plan}_${billing}`];
}

function getPlanExpiryDate(billing) {
  return billing === "annual"
    ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
}

async function getOrCreateRazorpayCustomer(workspaceId, email, name, contact) {
  const rzp = await initRazorpay();
  
  // Check if customer already exists in workspace
  const { data: workspace } = await supabaseAdmin
    .from("workspaces")
    .select("razorpay_customer_id")
    .eq("id", workspaceId)
    .single();

  if (workspace?.razorpay_customer_id) {
    try {
      const customer = await rzp.customers.fetch(workspace.razorpay_customer_id);
      return customer.id;
    } catch (e) {
      // Customer doesn't exist in Razorpay, create new
    }
  }

  // Create new customer
  const customer = await rzp.customers.create({
    name: name || "poset Customer",
    email,
    contact: contact || "",
    notes: { workspace_id: workspaceId },
  });

  // Update workspace with customer ID
  await supabaseAdmin
    .from("workspaces")
    .update({ razorpay_customer_id: customer.id })
    .eq("id", workspaceId);

  return customer.id;
}

// =============================================================================
// POST /api/billing/create-subscription — Create Razorpay Subscription
// =============================================================================

router.post(
  "/create-subscription",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateBody(CreateSubscriptionSchema),
  async (req, res, next) => {
    try {
      const { plan, billing, trial_days } = req.body;
      const priceMap = billing === "annual" ? ANNUAL_PLAN_PRICES : PLAN_PRICES;
      const planConfig = priceMap[plan];

      if (!planConfig) {
        throw new AppError(`Invalid plan: ${plan}`, 400, "INVALID_PLAN");
      }

      // Starter plan doesn't support subscriptions (free tier with trial)
      if (plan === "starter") {
        return res.status(400).json({
          error: "Starter plan uses free trial only. No subscription required.",
          code: "STARTER_NO_SUBSCRIPTION",
        });
      }

      const rzp = await initRazorpay();

      // Get or create Razorpay customer
      const { data: user } = await supabaseAdmin
        .from("users")
        .select("email, full_name")
        .eq("id", req.user.id)
        .single();

      const { data: workspace } = await supabaseAdmin
        .from("workspaces")
        .select("name")
        .eq("id", req.workspaceId)
        .single();

      const customerId = await getOrCreateRazorpayCustomer(
        req.workspaceId,
        user?.email,
        workspace?.name,
        user?.full_name
      );

      const razorpayPlanId = getRazorpayPlanId(plan, billing);
      
      // Create subscription
      const subscription = await rzp.subscriptions.create({
        plan_id: razorpayPlanId,
        customer_id: customerId,
        total_count: billing === "annual" ? 1 : 0, // 0 = infinite for monthly
        quantity: 1,
        customer_notify: 1,
        notes: {
          workspace_id: req.workspaceId,
          plan,
          billing,
        },
        // Add trial period for new subscriptions
        ...(trial_days > 0 && { trial_period: trial_days, trial_period_unit: "days" }),
      });

      logger.info(
        {
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          plan,
          billing,
          subscriptionId: subscription.id,
          customerId,
          status: subscription.status,
        },
        "[billing] Razorpay subscription created"
      );

      // Store pending subscription in workspace
      await supabaseAdmin
        .from("workspaces")
        .update({
          razorpay_subscription_id: subscription.id,
          razorpay_customer_id: customerId,
          plan: "pending", // Will be updated on payment capture
          updated_at: new Date().toISOString(),
        })
        .eq("id", req.workspaceId);

      res.json({
        success: true,
        data: {
          subscription_id: subscription.id,
          status: subscription.status,
          current_start: subscription.current_start,
          current_end: subscription.current_end,
          plan_id: razorpayPlanId,
          customer_id: customerId,
          key_id: process.env.RAZORPAY_KEY_ID,
          plan_name: planConfig.name,
          trial_days,
        },
      });
    } catch (err) {
      if (err instanceof AppError) return next(err);
      logger.error({ error: err.message, stack: err.stack }, "[billing] create-subscription failed");
      next(new AppError("Failed to create subscription", 500));
    }
  }
);

// =============================================================================
// POST /api/billing/verify-subscription — Verify first payment & activate
// =============================================================================

router.post(
  "/verify-subscription",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateBody(VerifyPaymentSchema),
  async (req, res, next) => {
    try {
      const {
        razorpay_payment_id,
        razorpay_subscription_id,
        razorpay_signature,
        plan,
        billing,
      } = req.body;

      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keySecret) {
        throw new AppError("Billing not configured.", 503, "BILLING_NOT_CONFIGURED");
      }

      // Verify signature for subscription payment
      const generatedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${razorpay_payment_id}|${razorpay_subscription_id}`)
        .digest("hex");

      if (generatedSignature !== razorpay_signature) {
        logger.warn(
          {
            requestId: getRequestId(req),
            subscriptionId: razorpay_subscription_id,
          },
          "[billing/verify-subscription] Invalid signature detected"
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
          billing_cycle: billing,
          plan_expires_at: expiresAt.toISOString(),
          is_usage_locked: false,
          razorpay_subscription_id,
          razorpay_payment_id,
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
          "[billing/verify-subscription] Workspace update error"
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
          subscriptionId: razorpay_subscription_id,
        },
        "[billing] Subscription activated successfully"
      );

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "billing.subscription_activated",
        resourceType: "workspace",
        resourceId: req.workspaceId,
        metadata: {
          plan,
          billing,
          subscription_id: razorpay_subscription_id,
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
          subscription_id: razorpay_subscription_id,
          expires_at: expiresAt.toISOString(),
          message: `Successfully subscribed to ${plan} plan (${billing}).`,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/billing/cancel-subscription — Cancel subscription
// =============================================================================

router.post(
  "/cancel-subscription",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateBody(CancelSubscriptionSchema),
  async (req, res, next) => {
    try {
      const { subscription_id, cancel_at_cycle_end } = req.body;

      const rzp = await initRazorpay();

      // Verify subscription belongs to this workspace
      const { data: workspace } = await supabaseAdmin
        .from("workspaces")
        .select("razorpay_subscription_id, plan")
        .eq("id", req.workspaceId)
        .single();

      if (!workspace || workspace.razorpay_subscription_id !== subscription_id) {
        throw new AppError("Subscription not found for this workspace.", 404, "SUBSCRIPTION_NOT_FOUND");
      }

      // Cancel in Razorpay
      const cancelled = await rzp.subscriptions.cancel(subscription_id, {
        cancel_at_cycle_end: cancel_at_cycle_end ? 1 : 0,
      });

      const newPlan = "starter"; // Revert to starter on cancellation
      const updates = {
        plan: newPlan,
        plan_expires_at: cancel_at_cycle_end ? workspace.plan_expires_at : new Date().toISOString(),
        is_usage_locked: !cancel_at_cycle_end,
        updated_at: new Date().toISOString(),
      };

      // If immediate cancellation, clear subscription ID
      if (!cancel_at_cycle_end) {
        updates.razorpay_subscription_id = null;
      }

      await supabaseAdmin
        .from("workspaces")
        .update(updates)
        .eq("id", req.workspaceId);

      logger.info(
        {
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          subscriptionId: subscription_id,
          cancelAtCycleEnd: cancel_at_cycle_end,
          newPlan,
        },
        "[billing] Subscription cancelled"
      );

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "billing.subscription_cancelled",
        resourceType: "workspace",
        resourceId: req.workspaceId,
        metadata: {
          subscription_id,
          cancel_at_cycle_end,
          previous_plan: workspace.plan,
        },
        ipAddress: req.ip,
      });

      return res.status(200).json({
        success: true,
        data: {
          status: cancelled.status,
          message: cancel_at_cycle_end
            ? `Subscription will be cancelled at end of billing cycle. You'll retain ${workspace.plan} access until then.`
            : "Subscription cancelled immediately. Reverted to Starter plan.",
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/billing/create-overage-invoice — Create invoice for overage charges
// =============================================================================

router.post(
  "/create-overage-invoice",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateBody(OverageBillingSchema),
  async (req, res, next) => {
    try {
      const { workspace_id, amount, description } = req.body;

      // Verify workspace belongs to user
      if (workspace_id !== req.workspaceId) {
        throw new AppError("Unauthorized workspace.", 403, "UNAUTHORIZED");
      }

      const { data: workspace } = await supabaseAdmin
        .from("workspaces")
        .select("razorpay_customer_id, plan")
        .eq("id", workspace_id)
        .single();

      if (!workspace?.razorpay_customer_id) {
        throw new AppError("No Razorpay customer found. Please subscribe first.", 400, "NO_CUSTOMER");
      }

      const rzp = await initRazorpay();

      // Create a one-time invoice for overage
      const invoice = await rzp.invoices.create({
        type: "invoice",
        customer_id: workspace.razorpay_customer_id,
        line_items: [
          {
            name: "Overage Charges",
            description,
            amount,
            currency: "INR",
            quantity: 1,
          },
        ],
        billing_email: (await supabaseAdmin.from("users").select("email").eq("id", req.user.id).single()).data?.email,
        notes: { workspace_id, type: "overage" },
      });

      logger.info(
        {
          requestId: getRequestId(req),
          workspaceId: workspace_id,
          invoiceId: invoice.id,
          amount,
        },
        "[billing] Overage invoice created"
      );

      return res.status(200).json({
        success: true,
        data: {
          invoice_id: invoice.id,
          amount,
          currency: "INR",
          status: invoice.status,
          short_url: invoice.short_url,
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
        .select("plan, plan_expires_at, billing_cycle_start, razorpay_subscription_id")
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
          subscription_id: workspace.razorpay_subscription_id,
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
// POST /api/billing/webhook — Razorpay async event handler (Subscriptions)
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
          entity: event.payload?.subscription?.entity?.id || event.payload?.payment?.entity?.id,
        },
        "[billing/webhook] Event received"
      );

      switch (event.event) {
        // Subscription lifecycle events
        case "subscription.created": {
          const subscription = event.payload.subscription.entity;
          const { workspace_id, plan, billing } = subscription.notes || {};
          
          if (workspace_id) {
            await supabaseAdmin
              .from("workspaces")
              .update({
                razorpay_subscription_id: subscription.id,
                updated_at: new Date().toISOString(),
              })
              .eq("id", workspace_id);
            
            logger.info({ workspace_id, subscriptionId: subscription.id }, "[billing/webhook] Subscription created");
          }
          break;
        }

        case "subscription.charged": {
          const invoice = event.payload.invoice.entity;
          const subscription = event.payload.subscription?.entity;
          const subscriptionId = subscription?.id || invoice.subscription_id;
          
          if (!subscriptionId) break;

          // Find workspace by subscription ID
          const { data: workspace } = await supabaseAdmin
            .from("workspaces")
            .select("id, plan")
            .eq("razorpay_subscription_id", subscriptionId)
            .single();

          if (workspace) {
            const { plan, billing } = subscription.notes || {};
            const expiresAt = getPlanExpiryDate(billing === "annual" ? "annual" : "monthly");

            await supabaseAdmin
              .from("workspaces")
              .update({
                plan: plan || workspace.plan,
                plan_expires_at: expiresAt.toISOString(),
                is_usage_locked: false,
                billing_cycle_start: new Date(invoice.period_start * 1000).toISOString(),
                updated_at: new Date().toISOString(),
              })
              .eq("id", workspace.id);

            // Process overage charges if any
            if (invoice.amount_paid > invoice.amount_due) {
              // Overage was charged in this invoice
              logger.info({ workspaceId: workspace.id, overage: invoice.amount_paid - invoice.amount_due }, "[billing/webhook] Overage charged");
            }

            logger.info({ workspaceId: workspace.id, subscriptionId }, "[billing/webhook] Subscription renewed");
          }
          break;
        }

        case "subscription.cancelled": {
          const subscription = event.payload.subscription.entity;
          const { data: workspace } = await supabaseAdmin
            .from("workspaces")
            .select("id")
            .eq("razorpay_subscription_id", subscription.id)
            .single();

          if (workspace) {
            await supabaseAdmin
              .from("workspaces")
              .update({
                plan: "starter",
                plan_expires_at: new Date().toISOString(),
                is_usage_locked: true,
                razorpay_subscription_id: null,
                updated_at: new Date().toISOString(),
              })
              .eq("id", workspace.id);

            logger.info({ workspaceId: workspace.id }, "[billing/webhook] Subscription cancelled, reverted to Starter");
          }
          break;
        }

        case "subscription.paused": {
          const subscription = event.payload.subscription.entity;
          const { data: workspace } = await supabaseAdmin
            .from("workspaces")
            .select("id")
            .eq("razorpay_subscription_id", subscription.id)
            .single();

          if (workspace) {
            await supabaseAdmin
              .from("workspaces")
              .update({
                is_usage_locked: true,
                updated_at: new Date().toISOString(),
              })
              .eq("id", workspace.id);

            logger.info({ workspaceId: workspace.id }, "[billing/webhook] Subscription paused, usage locked");
          }
          break;
        }

        case "subscription.resumed": {
          const subscription = event.payload.subscription.entity;
          const { data: workspace } = await supabaseAdmin
            .from("workspaces")
            .select("id")
            .eq("razorpay_subscription_id", subscription.id)
            .single();

          if (workspace) {
            await supabaseAdmin
              .from("workspaces")
              .update({
                is_usage_locked: false,
                updated_at: new Date().toISOString(),
              })
              .eq("id", workspace.id);

            logger.info({ workspaceId: workspace.id }, "[billing/webhook] Subscription resumed");
          }
          break;
        }

        case "subscription.completed": {
          const subscription = event.payload.subscription.entity;
          const { data: workspace } = await supabaseAdmin
            .from("workspaces")
            .select("id")
            .eq("razorpay_subscription_id", subscription.id)
            .single();

          if (workspace) {
            await supabaseAdmin
              .from("workspaces")
              .update({
                plan: "starter",
                plan_expires_at: new Date().toISOString(),
                is_usage_locked: true,
                razorpay_subscription_id: null,
                updated_at: new Date().toISOString(),
              })
              .eq("id", workspace.id);

            logger.info({ workspaceId: workspace.id }, "[billing/webhook] Subscription completed (annual ended), reverted to Starter");
          }
          break;
        }

        // Payment events for one-time charges (overage invoices)
        case "payment.captured": {
          const payment = event.payload.payment.entity;
          const { workspace_id, type } = payment.notes || {};
          
          if (type === "overage" && workspace_id) {
            logger.info({ workspace_id, paymentId: payment.id }, "[billing/webhook] Overage payment captured");
          }
          break;
        }

        case "payment.failed": {
          const payment = event.payload.payment.entity;
          const { workspace_id, subscription_id } = payment.notes || {};
          
          if (subscription_id) {
            const { data: workspace } = await supabaseAdmin
              .from("workspaces")
              .select("id")
              .eq("razorpay_subscription_id", subscription_id)
              .single();

            if (workspace) {
              await supabaseAdmin
                .from("workspaces")
                .update({
                  is_usage_locked: true,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", workspace.id);

              logger.warn({ workspaceId: workspace.id, subscriptionId: subscription_id }, "[billing/webhook] Payment failed, usage locked");
            }
          }
          break;
        }

        case "invoice.created": {
          // Could be used to notify customer of upcoming charge
          break;
        }

        default:
          logger.info({ event: event.event }, "[billing/webhook] Unhandled event type - ignoring");
      }

      res.status(200).json({ received: true });
    } catch (err) {
      logger.error({ error: err.message, stack: err.stack }, "[billing/webhook] Webhook processing error");
      res.status(200).json({ received: true });
    }
  }
);

// =============================================================================
// GET /api/billing/subscription-status — Get current subscription status
// =============================================================================

router.get(
  "/subscription-status",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const { data: workspace } = await supabaseAdmin
        .from("workspaces")
        .select("plan, plan_expires_at, razorpay_subscription_id, razorpay_customer_id, billing_cycle")
        .eq("id", req.workspaceId)
        .single();

      if (!workspace) {
        throw new AppError("Workspace not found.", 404, "NOT_FOUND");
      }

      let subscriptionDetails = null;
      if (workspace.razorpay_subscription_id) {
        try {
          const rzp = await initRazorpay();
          subscriptionDetails = await rzp.subscriptions.fetch(workspace.razorpay_subscription_id);
        } catch (e) {
          logger.warn({ workspaceId: req.workspaceId, error: e.message }, "[billing] Failed to fetch subscription from Razorpay");
        }
      }

      return res.status(200).json({
        data: {
          plan: workspace.plan,
          plan_expires_at: workspace.plan_expires_at,
          billing_cycle: workspace.billing_cycle || "monthly",
          subscription_id: workspace.razorpay_subscription_id,
          customer_id: workspace.razorpay_customer_id,
          subscription_status: subscriptionDetails?.status,
          subscription_current_start: subscriptionDetails?.current_start,
          subscription_current_end: subscriptionDetails?.current_end,
          is_active: workspace.plan !== "starter" && !!workspace.razorpay_subscription_id,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;