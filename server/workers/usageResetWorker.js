// =============================================================================
// Usage Reset Worker — Bills overages BEFORE resetting counters
// server/workers/usageResetWorker.js
// =============================================================================

import { Worker } from "bullmq";
import { supabaseAdmin } from "../supabaseClient.js";
import { connection } from "./queue.js";
import { logger } from "../lib/logger.js";
import { PLAN_LIMITS } from "../routes/billing.js";
import { initRazorpay } from "../routes/billing.js";

const worker = new Worker(
  "usage-reset",
  async (job) => {
    const jobType = job.name || "reset-monthly-usage";
    
    if (jobType === "reset-monthly-usage") {
      await handleMonthlyUsageReset(job);
    } else if (jobType === "bill-overages") {
      await handleOverageBilling(job);
    } else {
      throw new Error(`Unknown usage-reset job type: ${jobType}`);
    }
  },
  { connection }
);

async function handleMonthlyUsageReset(job) {
  logger.info({ jobId: job.id }, "[usageResetWorker] Starting monthly usage reset with overage billing");

  // STEP 1: Fetch all workspaces with overage-enabled plans that have exceeded limits
  const { data: workspaces, error: fetchError } = await supabaseAdmin
    .from("workspaces")
    .select("id, plan, plan_expires_at, conversation_count_this_month, billing_cycle_start, razorpay_customer_id, razorpay_subscription_id")
    .in("plan", ["growth", "scale"]); // Only paid plans with overage

  if (fetchError) {
    logger.error({ error: fetchError.message }, "[usageResetWorker] Failed to fetch workspaces");
    throw fetchError;
  }

  let overageBilled = 0;
  let overageFailed = 0;
  const overageResults = [];

  // STEP 2: For each workspace, calculate overage and create invoice BEFORE reset
  for (const workspace of workspaces || []) {
    try {
      const planLimits = PLAN_LIMITS[workspace.plan];
      if (!planLimits?.overage_allowed || !planLimits.overage_rate_per_100) {
        continue; // No overage billing for this plan
      }

      const currentCount = workspace.conversation_count_this_month || 0;
      const limit = planLimits.ai_messages_per_month || planLimits.conversations_per_month;
      const overage = Math.max(0, currentCount - limit);

      if (overage === 0) {
        continue; // No overage
      }

      // Calculate overage charge
      const overageBlocks = Math.ceil(overage / 100);
      const overageAmount = overageBlocks * planLimits.overage_rate_per_100 * 100; // Convert to paise

      logger.info(
        {
          workspaceId: workspace.id,
          plan: workspace.plan,
          currentCount,
          limit,
          overage,
          overageBlocks,
          overageAmountPaise: overageAmount,
        },
        "[usageResetWorker] Overage detected"
      );

      // STEP 3: Create overage invoice in Razorpay (if customer exists)
      if (workspace.razorpay_customer_id) {
        try {
          const rzp = await initRazorpay();
          
          const invoice = await rzp.invoices.create({
            type: "invoice",
            customer_id: workspace.razorpay_customer_id,
            line_items: [
              {
                name: "Overage Charges",
                description: `${overage} messages over ${limit} limit (${overageBlocks} blocks × ₹${planLimits.overage_rate_per_100}/100)`,
                amount: overageAmount,
                currency: "INR",
                quantity: 1,
              },
            ],
            notes: {
              workspace_id: workspace.id,
              type: "overage",
              overage_count: String(overage),
              billing_cycle_start: workspace.billing_cycle_start || "",
            },
          });

          // Record overage billing in audit log
          await supabaseAdmin.from("audit_logs").insert({
            workspace_id: workspace.id,
            user_id: null, // System action
            action: "billing.overage_invoiced",
            resource_type: "workspace",
            resource_id: workspace.id,
            metadata: {
              overage_messages: overage,
              overage_blocks: overageBlocks,
              amount_paise: overageAmount,
              invoice_id: invoice.id,
              billing_cycle_start: workspace.billing_cycle_start,
            },
            ip_address: "system",
          });

          overageResults.push({
            workspaceId: workspace.id,
            overage,
            amount: overageAmount,
            invoiceId: invoice.id,
            status: "invoiced",
          });

          overageBilled++;
          logger.info(
            { workspaceId: workspace.id, invoiceId: invoice.id, amount: overageAmount },
            "[usageResetWorker] Overage invoice created"
          );
        } catch (invoiceError) {
          logger.error(
            { workspaceId: workspace.id, error: invoiceError.message },
            "[usageResetWorker] Failed to create overage invoice"
          );
          
          // Record failure
          await supabaseAdmin.from("audit_logs").insert({
            workspace_id: workspace.id,
            user_id: null,
            action: "billing.overage_invoice_failed",
            resource_type: "workspace",
            resource_id: workspace.id,
            metadata: {
              overage_messages: overage,
              error: invoiceError.message,
            },
            ip_address: "system",
          });

          overageResults.push({
            workspaceId: workspace.id,
            overage,
            amount: overageAmount,
            status: "failed",
            error: invoiceError.message,
          });
          overageFailed++;
        }
      } else {
        logger.warn(
          { workspaceId: workspace.id },
          "[usageResetWorker] No Razorpay customer, cannot bill overage"
        );
        overageResults.push({
          workspaceId: workspace.id,
          overage,
          amount: overageAmount,
          status: "skipped_no_customer",
        });
        overageFailed++;
      }
    } catch (workspaceError) {
      logger.error(
        { workspaceId: workspace.id, error: workspaceError.message },
        "[usageResetWorker] Error processing workspace"
      );
      overageFailed++;
    }
  }

  // STEP 4: Now reset the usage counters (after all overages billed)
  const { data: resetCount, error: resetError } = await supabaseAdmin.rpc("reset_monthly_usage");

  if (resetError) {
    logger.error({ error: resetError.message }, "[usageResetWorker] reset_monthly_usage RPC failed");
    throw resetError;
  }

  logger.info(
    {
      jobId: job.id,
      workspacesProcessed: workspaces?.length || 0,
      overageBilled,
      overageFailed,
      usageCountersReset: resetCount,
      overageDetails: overageResults,
    },
    "[usageResetWorker] Monthly usage reset complete with overage billing"
  );

  return {
    workspacesProcessed: workspaces?.length || 0,
    overageBilled,
    overageFailed,
    usageCountersReset: resetCount,
    overageDetails: overageResults,
  };
}

async function handleOverageBilling(job) {
  // Manual overage billing job (can be triggered ad-hoc)
  const workspaceId = job.data?.workspaceId;
  
  if (!workspaceId) {
    throw new Error("workspaceId required for bill-overages job");
  }

  const { data: workspace } = await supabaseAdmin
    .from("workspaces")
    .select("id, plan, conversation_count_this_month, razorpay_customer_id")
    .eq("id", workspaceId)
    .single();

  if (!workspace) {
    throw new Error("Workspace not found");
  }

  const planLimits = PLAN_LIMITS[workspace.plan];
  if (!planLimits?.overage_allowed) {
    throw new Error("Plan does not allow overage billing");
  }

  const currentCount = workspace.conversation_count_this_month || 0;
  const limit = planLimits.ai_messages_per_month;
  const overage = Math.max(0, currentCount - limit);

  if (overage === 0) {
    return { message: "No overage to bill" };
  }

  const overageBlocks = Math.ceil(overage / 100);
  const overageAmount = overageBlocks * planLimits.overage_rate_per_100 * 100;

  if (!workspace.razorpay_customer_id) {
    throw new Error("No Razorpay customer for workspace");
  }

  const rzp = await initRazorpay();
  const invoice = await rzp.invoices.create({
    type: "invoice",
    customer_id: workspace.razorpay_customer_id,
    line_items: [
      {
        name: "Overage Charges (Manual)",
        description: `${overage} messages over ${limit} limit`,
        amount: overageAmount,
        currency: "INR",
        quantity: 1,
      },
    ],
    notes: { workspace_id: workspace.id, type: "overage_manual" },
  });

  return { invoiceId: invoice.id, amount: overageAmount, overage };
}

worker.on("completed", (job) => {
  logger.info({ jobId: job.id, name: job.name }, "[usageResetWorker] Job completed");
});

worker.on("failed", (job, err) => {
  logger.error(
    { jobId: job?.id, name: job?.name, error: err.message, stack: err.stack },
    "[usageResetWorker] Job failed"
  );
});

export default worker;