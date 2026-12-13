// =============================================================================
// Trial Expiry Worker — Auto-cancels trials and expired subscriptions
// server/workers/trialExpiryWorker.js
// =============================================================================

import { Worker } from "bullmq";
import { supabaseAdmin } from "../supabaseClient.js";
import { connection } from "./queue.js";
import { logger } from "../lib/logger.js";
import {
  sendSubscriptionExpiryEmail,
  sendTrialEndingSoonEmail,
  sendTrialExpiryEmail,
} from "../services/email/resend.js";

const worker = new Worker(
  "trial-expiry",
  async (job) => {
    const jobType = job.name || "expire-trials";
    
    if (jobType === "expire-trials") {
      return await handleTrialExpiry(job);
    } else if (jobType === "expire-subscriptions") {
      return await handleSubscriptionExpiry(job);
    } else if (jobType === "trial-ending-soon") {
      return await handleTrialEndingSoon(job);
    } else {
      throw new Error(`Unknown trial-expiry job type: ${jobType}`);
    }
  },
  { connection }
);

async function handleTrialExpiry(job) {
  logger.info({ jobId: job.id }, "[trialExpiryWorker] Checking for expired trials");

  // Find workspaces with expired trials that haven't converted
  const { data: expiredTrials, error } = await supabaseAdmin
    .from("workspaces")
    .select(`
      id, 
      name, 
      plan, 
      trial_ends_at, 
      trial_converted,
      owner_id,
      users!workspaces_owner_id_fkey(email)
    `)
    .not("trial_ends_at", "is", null)
    .lt("trial_ends_at", new Date().toISOString())
    .eq("trial_converted", false)
    .neq("plan", "starter");

  if (error) {
    logger.error({ error: error.message }, "[trialExpiryWorker] Failed to fetch expired trials");
    throw error;
  }

  let expiredCount = 0;
  let notifiedCount = 0;

  for (const workspace of expiredTrials || []) {
    try {
      // Downgrade to starter and lock usage
      const { error: updateError } = await supabaseAdmin
        .from("workspaces")
        .update({
          plan: "starter",
          plan_expires_at: null,
          trial_converted: false,
          is_usage_locked: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", workspace.id);

      if (updateError) {
        logger.error({ workspaceId: workspace.id, error: updateError.message }, "[trialExpiryWorker] Failed to expire trial");
        continue;
      }

      // Send notification email to workspace owner
      const ownerEmail = workspace.users?.email;
      if (ownerEmail) {
        try {
          await sendTrialExpiryEmail({
            to: ownerEmail,
            workspaceName: workspace.name,
            plan: workspace.plan,
            trialEndedAt: workspace.trial_ends_at,
          });
          notifiedCount++;
        } catch (emailError) {
          logger.warn({ workspaceId: workspace.id, error: emailError.message }, "[trialExpiryWorker] Failed to send trial expiry email");
        }
      }

      // Audit log
      await supabaseAdmin.from("audit_logs").insert({
        workspace_id: workspace.id,
        user_id: workspace.owner_id,
        action: "trial.expired",
        resource_type: "workspace",
        resource_id: workspace.id,
        metadata: {
          previous_plan: workspace.plan,
          trial_ended_at: workspace.trial_ends_at,
        },
        ip_address: "system",
      });

      expiredCount++;
      logger.info({ workspaceId: workspace.id, previousPlan: workspace.plan }, "[trialExpiryWorker] Trial expired, downgraded to Starter");
    } catch (workspaceError) {
      logger.error({ workspaceId: workspace.id, error: workspaceError.message }, "[trialExpiryWorker] Error processing expired trial");
    }
  }

  logger.info(
    { jobId: job.id, expiredCount, notifiedCount },
    "[trialExpiryWorker] Trial expiry check complete"
  );

  return { expiredCount, notifiedCount };
}

async function handleSubscriptionExpiry(job) {
  logger.info({ jobId: job.id }, "[trialExpiryWorker] Checking for expired subscriptions");

  // Find workspaces with expired paid plans (no active subscription)
  const { data: expiredSubs, error } = await supabaseAdmin
    .from("workspaces")
    .select(`
      id, 
      name, 
      plan, 
      plan_expires_at,
      razorpay_subscription_id,
      owner_id,
      users!workspaces_owner_id_fkey(email)
    `)
    .in("plan", ["growth", "scale"])
    .not("plan_expires_at", "is", null)
    .lt("plan_expires_at", new Date().toISOString())
    .is("razorpay_subscription_id", null); // No active subscription

  if (error) {
    logger.error({ error: error.message }, "[trialExpiryWorker] Failed to fetch expired subscriptions");
    throw error;
  }

  let expiredCount = 0;
  let notifiedCount = 0;

  for (const workspace of expiredSubs || []) {
    try {
      // Downgrade to starter and lock usage
      const { error: updateError } = await supabaseAdmin
        .from("workspaces")
        .update({
          plan: "starter",
          plan_expires_at: null,
          is_usage_locked: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", workspace.id);

      if (updateError) {
        logger.error({ workspaceId: workspace.id, error: updateError.message }, "[trialExpiryWorker] Failed to expire subscription");
        continue;
      }

      // Send notification email
      const ownerEmail = workspace.users?.email;
      if (ownerEmail) {
        try {
          await sendSubscriptionExpiryEmail({
            to: ownerEmail,
            workspaceName: workspace.name,
            plan: workspace.plan,
            expiredAt: workspace.plan_expires_at,
          });
          notifiedCount++;
        } catch (emailError) {
          logger.warn({ workspaceId: workspace.id, error: emailError.message }, "[trialExpiryWorker] Failed to send subscription expiry email");
        }
      }

      // Audit log
      await supabaseAdmin.from("audit_logs").insert({
        workspace_id: workspace.id,
        user_id: workspace.owner_id,
        action: "subscription.expired",
        resource_type: "workspace",
        resource_id: workspace.id,
        metadata: {
          previous_plan: workspace.plan,
          expired_at: workspace.plan_expires_at,
        },
        ip_address: "system",
      });

      expiredCount++;
      logger.info({ workspaceId: workspace.id, previousPlan: workspace.plan }, "[trialExpiryWorker] Subscription expired, downgraded to Starter");
    } catch (workspaceError) {
      logger.error({ workspaceId: workspace.id, error: workspaceError.message }, "[trialExpiryWorker] Error processing expired subscription");
    }
  }

  logger.info(
    { jobId: job.id, expiredCount, notifiedCount },
    "[trialExpiryWorker] Subscription expiry check complete"
  );

  return { expiredCount, notifiedCount };
}

async function handleTrialEndingSoon(job) {
  // Send reminder 3 days before trial ends
  const reminderDate = new Date();
  reminderDate.setDate(reminderDate.getDate() + 3);
  const reminderDateStr = reminderDate.toISOString().split("T")[0];

  const { data: endingTrials, error } = await supabaseAdmin
    .from("workspaces")
    .select(`
      id, 
      name, 
      plan, 
      trial_ends_at,
      owner_id,
      users!workspaces_owner_id_fkey(email)
    `)
    .not("trial_ends_at", "is", null)
    .eq("trial_converted", false)
    .neq("plan", "starter")
    .lte("trial_ends_at", reminderDateStr + "T23:59:59")
    .gte("trial_ends_at", new Date().toISOString());

  if (error) {
    logger.error({ error: error.message }, "[trialExpiryWorker] Failed to fetch ending trials");
    throw error;
  }

  let notifiedCount = 0;

  for (const workspace of endingTrials || []) {
    const ownerEmail = workspace.users?.email;
    if (ownerEmail) {
      try {
        await sendTrialEndingSoonEmail({
          to: ownerEmail,
          workspaceName: workspace.name,
          plan: workspace.plan,
          trialEndsAt: workspace.trial_ends_at,
          daysLeft: 3,
        });
        notifiedCount++;
      } catch (emailError) {
        logger.warn({ workspaceId: workspace.id, error: emailError.message }, "[trialExpiryWorker] Failed to send trial ending soon email");
      }
    }
  }

  logger.info(
    { jobId: job.id, endingTrials: endingTrials?.length || 0, notifiedCount },
    "[trialExpiryWorker] Trial ending soon notifications sent"
  );

  return { endingTrials: endingTrials?.length || 0, notifiedCount };
}

worker.on("completed", (job) => {
  logger.info({ jobId: job.id, name: job.name }, "[trialExpiryWorker] Job completed");
});

worker.on("failed", (job, err) => {
  logger.error(
    { jobId: job?.id, name: job?.name, error: err.message, stack: err.stack },
    "[trialExpiryWorker] Job failed"
  );
});

export default worker;