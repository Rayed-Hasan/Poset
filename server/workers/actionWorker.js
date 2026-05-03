import { Worker } from "bullmq";
import { supabaseAdmin } from "../supabaseClient.js";
import { connection } from "./queue.js";
import { logger } from "../lib/logger.js";
import { PLAN_LIMITS } from "../routes/billing.js";
import { normalizePlan } from "../middleware/planGuard.js";
import { decryptCredential } from "../lib/credentials.js";
import {
  sendEmailNotification,
  sendSlackNotification,
} from "../services/automation/notificationService.js";

async function postJson(url, payload, headers = {}, method = "POST") {
  const response = await fetch(url, {
    method,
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

function normalizeWebhookHeaders(headers) {
  if (!headers || typeof headers !== "object") {
    return {};
  }

  return Object.entries(headers).reduce((acc, [key, value]) => {
    if (typeof value === "string" && value.trim()) {
      acc[key] = value;
    }
    return acc;
  }, {});
}

function normalizeWebhookMethod(method) {
  const normalized = String(method || "POST").toUpperCase();
  if (normalized === "PUT" || normalized === "PATCH") {
    return normalized;
  }
  return "POST";
}

async function resolveWorkspaceOwnerEmail(workspaceId) {
  const { data: workspace, error } = await supabaseAdmin
    .from("workspaces")
    .select("owner_id")
    .eq("id", workspaceId)
    .single();

  if (error || !workspace?.owner_id) {
    return null;
  }

  const { data: owner, error: ownerError } = await supabaseAdmin
    .from("users")
    .select("email")
    .eq("id", workspace.owner_id)
    .single();

  if (ownerError || !owner?.email) {
    return null;
  }

  return owner.email;
}

async function resolveEmailRecipients(workspaceId, actionConfig) {
  const to = actionConfig?.to;

  if (Array.isArray(to)) {
    const filtered = to.filter((entry) => typeof entry === "string" && entry.trim());
    if (filtered.length > 0) {
      return filtered;
    }
  }

  if (typeof to === "string" && to.trim()) {
    return to.trim();
  }

  return resolveWorkspaceOwnerEmail(workspaceId);
}

async function runSlackAction(workspaceId, actionConfig) {
  const result = await sendSlackNotification(workspaceId, {
    text: actionConfig?.message || "Velora automation triggered",
    blocks: actionConfig?.blocks || undefined,
    webhookUrl: actionConfig?.webhook_url || actionConfig?.webhookUrl,
  });

  if (!result.success) {
    throw new Error(result.error || "Slack notification failed.");
  }
}

async function runEmailAction(workspaceId, actionConfig, payload) {
  const to = await resolveEmailRecipients(workspaceId, actionConfig);

  if (!to) {
    throw new Error("Email action requires a recipient address.");
  }

  const result = await sendEmailNotification({
    to,
    from: actionConfig?.from || process.env.AUTOMATION_EMAIL_FROM,
    subject: actionConfig?.subject || "Velora automation alert",
    text: actionConfig?.text || `Automation triggered.\n\n${JSON.stringify(payload, null, 2)}`,
    html: actionConfig?.html || undefined,
  });

  if (!result.success) {
    throw new Error(result.error || "Email notification failed.");
  }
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
      rule_id: ruleId,
      trigger_type: triggerType,
      action_type: actionType,
      fired_at: new Date().toISOString(),
      context,
    };

    if (actionType === "webhook") {
      await assertWebhookExecutionAllowed(workspaceId);

      const url = actionConfig?.url || actionConfig?.webhook_url || actionConfig?.webhookUrl;
      if (typeof url !== "string" || !url.trim()) {
        throw new Error("Missing webhook URL.");
      }

      const resolvedUrl = decryptCredential(url.trim());
      const headers = normalizeWebhookHeaders(actionConfig?.headers);
      const method = normalizeWebhookMethod(actionConfig?.method);
      await postJson(resolvedUrl, payload, headers, method);
    }

    if (actionType === "slack") {
      await runSlackAction(workspaceId, actionConfig);
    }

    if (actionType === "email") {
      await runEmailAction(workspaceId, actionConfig, payload);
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
