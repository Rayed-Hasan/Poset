// =============================================================================
// Notification Service — Centralized alert dispatch
// services/automation/notificationService.js
//
// Handles Slack, Email, and handoff notifications.
// Used by the automation action worker and the handoff alert system.
// =============================================================================

import { supabaseAdmin } from "../../supabaseClient.js";
import { logger } from "../../lib/logger.js";

/**
 * Send a Slack notification using a stored workspace webhook URL.
 *
 * @param {string} workspaceId — Workspace UUID
 * @param {Object} options
 * @param {string} options.text     — Fallback plain text
 * @param {Array}  [options.blocks] — Slack Block Kit blocks
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function sendSlackNotification(workspaceId, options = {}) {
  try {
    // Look up the stored Slack webhook for this workspace
    const { data: integration, error } = await supabaseAdmin
      .from("integrations")
      .select("config")
      .eq("workspace_id", workspaceId)
      .eq("type", "slack")
      .eq("status", "connected")
      .single();

    if (error || !integration) {
      return { success: false, error: "No active Slack integration found." };
    }

    const webhookUrl = integration.config?.webhook_url;
    if (!webhookUrl) {
      return { success: false, error: "Slack webhook URL not configured." };
    }

    const payload = {
      text: options.text || "Velora notification",
    };

    if (options.blocks) {
      payload.blocks = options.blocks;
    }

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "(unreadable)");
      return { success: false, error: `Slack webhook returned ${response.status}: ${body}` };
    }

    return { success: true };
  } catch (err) {
    logger.error(
      { workspaceId, error: err.message },
      "[notificationService] Slack notification failed"
    );
    return { success: false, error: err.message };
  }
}

/**
 * Send an email notification using the Resend API.
 *
 * @param {Object} options
 * @param {string|string[]} options.to — Recipient email(s)
 * @param {string} options.subject     — Email subject
 * @param {string} options.text        — Plain text body
 * @param {string} [options.html]      — HTML body (optional)
 * @param {string} [options.from]      — Sender address (defaults to env)
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function sendEmailNotification(options = {}) {
  const resendApiKey = process.env.RESEND_API_KEY;
  const from = options.from || process.env.AUTOMATION_EMAIL_FROM;

  if (!resendApiKey) {
    return { success: false, error: "RESEND_API_KEY not configured." };
  }

  if (!from || !options.to) {
    return { success: false, error: "Missing 'from' or 'to' address." };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from,
        to: Array.isArray(options.to) ? options.to : [options.to],
        subject: options.subject || "Velora Notification",
        text: options.text || "",
        html: options.html || undefined,
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "(unreadable)");
      return { success: false, error: `Resend API returned ${response.status}: ${body}` };
    }

    return { success: true };
  } catch (err) {
    logger.error(
      { error: err.message },
      "[notificationService] Email notification failed"
    );
    return { success: false, error: err.message };
  }
}

/**
 * Send a sales handoff alert — rich notification when a lead crosses
 * the handoff threshold (score >= 80).
 *
 * Sends to Slack (if configured) and/or email (if admin email available).
 *
 * @param {string} workspaceId
 * @param {Object} leadData
 * @param {string} leadData.leadId
 * @param {string} leadData.conversationId
 * @param {number} leadData.score
 * @param {string} [leadData.name]
 * @param {string} [leadData.email]
 * @param {string} [leadData.phone]
 * @param {string} [leadData.intent]
 * @returns {Promise<void>}
 */
export async function sendHandoffAlert(workspaceId, leadData) {
  const { leadId, conversationId, score, name, email, phone, intent } = leadData;

  const leadLabel = name || email || phone || leadId;
  const scoreEmoji = score >= 90 ? "🔥" : "⚡";

  // Build Slack Block Kit message
  const slackBlocks = [
    {
      type: "header",
      text: { type: "plain_text", text: `${scoreEmoji} High-Value Lead Ready for Handoff`, emoji: true },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*Lead:*\n${leadLabel}` },
        { type: "mrkdwn", text: `*Score:*\n${score}/100` },
        { type: "mrkdwn", text: `*Intent:*\n${intent || "N/A"}` },
        { type: "mrkdwn", text: `*Conversation:*\n${conversationId}` },
      ],
    },
  ];

  if (email || phone) {
    const contactParts = [];
    if (email) contactParts.push(`📧 ${email}`);
    if (phone) contactParts.push(`📱 ${phone}`);
    slackBlocks.push({
      type: "section",
      text: { type: "mrkdwn", text: `*Contact Info:*\n${contactParts.join("  |  ")}` },
    });
  }

  slackBlocks.push({
    type: "context",
    elements: [
      { type: "mrkdwn", text: `Sent by Velora AI • ${new Date().toISOString()}` },
    ],
  });

  // Attempt Slack notification
  const slackResult = await sendSlackNotification(workspaceId, {
    text: `${scoreEmoji} High-value lead "${leadLabel}" (score: ${score}) is ready for handoff!`,
    blocks: slackBlocks,
  });

  if (slackResult.success) {
    logger.info({ workspaceId, leadId, score }, "[handoff] Slack alert sent");
  } else {
    logger.warn(
      { workspaceId, leadId, error: slackResult.error },
      "[handoff] Slack alert skipped or failed"
    );
  }

  // Try email to workspace admin
  try {
    const { data: workspace } = await supabaseAdmin
      .from("workspaces")
      .select("owner_id")
      .eq("id", workspaceId)
      .single();

    if (workspace?.owner_id) {
      const { data: owner } = await supabaseAdmin
        .from("users")
        .select("email")
        .eq("id", workspace.owner_id)
        .single();

      if (owner?.email) {
        await sendEmailNotification({
          to: owner.email,
          subject: `${scoreEmoji} High-Value Lead Alert — ${leadLabel} (Score: ${score})`,
          text: [
            `A lead has crossed the handoff threshold on Velora.`,
            ``,
            `Lead: ${leadLabel}`,
            `Score: ${score}/100`,
            `Intent: ${intent || "N/A"}`,
            email ? `Email: ${email}` : null,
            phone ? `Phone: ${phone}` : null,
            ``,
            `Conversation ID: ${conversationId}`,
            `Time: ${new Date().toISOString()}`,
          ].filter(Boolean).join("\n"),
        });
      }
    }
  } catch (err) {
    logger.warn(
      { workspaceId, error: err.message },
      "[handoff] Email alert failed"
    );
  }
}
