import { Worker } from "bullmq";
import { supabaseAdmin } from "../supabaseClient.js";
import { connection } from "./queue.js";
import { logger } from "../lib/logger.js";
import { PLAN_LIMITS } from "../routes/billing.js";
import { normalizePlan } from "../middleware/planGuard.js";

async function postJson(url, payload, headers = {}) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "(unreadable)");
    throw new Error(`Action HTTP failed (${response.status}): ${body}`);
  }
}

async function runSlackAction(actionConfig, payload) {
  const webhookUrl = actionConfig?.webhook_url;
  if (!webhookUrl) {
    throw new Error("Missing Slack webhook_url.");
  }

  await postJson(webhookUrl, {
    text: actionConfig.message || "Velora automation triggered",
    blocks: actionConfig.blocks || undefined,
    context: payload,
  });
}

async function runEmailAction(actionConfig, payload) {
  const resendApiKey = process.env.RESEND_API_KEY;
  const from = actionConfig?.from || process.env.AUTOMATION_EMAIL_FROM;
  const to = actionConfig?.to;

  if (!resendApiKey || !from || !to) {
    throw new Error("Email action requires RESEND_API_KEY, from, and to.");
  }

  await postJson(
    "https://api.resend.com/emails",
    {
      from,
      to: Array.isArray(to) ? to : [to],
      subject: actionConfig.subject || "Velora automation alert",
      text: actionConfig.text || `Automation triggered.\n\n${JSON.stringify(payload, null, 2)}`,
    },
    {
      Authorization: `Bearer ${resendApiKey}`,
    }
  );
}

async function logAutomationResult(payload) {
  const { workspaceId, ruleId, actionType, triggerType, context, success, errorMessage } = payload;
  await supabaseAdmin.from("automation_logs").insert({
    workspace_id: workspaceId,
    rule_id: ruleId,
    trigger_type: triggerType,
    action_type: actionType,
    payload: context || {},
    status: success ? "success" : "failed",
    error_message: errorMessage || null,
  });
}

async function assertWebhookExecutionAllowed(workspaceId) {
  const { data: workspace, error } = await supabaseAdmin
    .from("workspaces")
    .select("plan")
    .eq("id", workspaceId)
    .single();

  if (error || !workspace) {
    throw new Error("Failed to resolve workspace plan for webhook action.");
  }

  const plan = normalizePlan(workspace.plan);
  const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.starter;

  if (!limits.webhooks_access) {
    throw new Error("Webhook actions are available on the Scale plan.");
  }
}

async function performAction(job) {
  const { workspaceId, ruleId, actionType, actionConfig, triggerType, context } = job.data;

  try {
    const payload = {
      workspace_id: workspaceId,
      trigger_type: triggerType,
      context,
    };

    if (actionType === "webhook") {
      await assertWebhookExecutionAllowed(workspaceId);

      const url = actionConfig?.url;
      if (!url) {
        throw new Error("Missing webhook URL.");
      }
      await postJson(url, payload);
    }

    if (actionType === "slack") {
      await runSlackAction(actionConfig, payload);
    }

    if (actionType === "email") {
      await runEmailAction(actionConfig, payload);
    }

    await logAutomationResult({
      workspaceId,
      ruleId,
      actionType,
      triggerType,
      context,
      success: true,
    });
  } catch (err) {
    await logAutomationResult({
      workspaceId,
      ruleId,
      actionType,
      triggerType,
      context,
      success: false,
      errorMessage: err.message,
    });
    throw err;
  }
}

const actionWorker = new Worker("automation-actions-queue", performAction, { connection });

actionWorker.on("completed", (job) => {
  logger.info({ jobId: job.id }, `[BullMQ] action job completed`);
});

actionWorker.on("failed", (job, err) => {
  logger.error({
    jobId: job?.id,
    error: err.message
  }, `[BullMQ] action job failed`);
});

export default actionWorker;
