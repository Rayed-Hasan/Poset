// =============================================================================
// Resend Email Service
// server/services/email/resend.js
// =============================================================================

import { logger } from "../../lib/logger.js";

const RESEND_API_URL = "https://api.resend.com/emails";

/**
 * sendEmail - low-level Resend REST sender.
 *
 * @param {{ to: string|string[], subject: string, html: string, from?: string }} opts
 * @returns {Promise<object>}
 */
async function sendEmail({ to, subject, html, from }) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromAddress = from || process.env.RESEND_FROM_EMAIL || "noreply@poset.ai";

  if (!apiKey) {
    logger.warn("[email/resend] RESEND_API_KEY not set - email skipped");
    return { skipped: true };
  }

  const recipients = Array.isArray(to) ? to : [to];

  try {
    const response = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: recipients,
        subject,
        html,
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "(unreadable)");
      throw new Error(`Resend API error ${response.status}: ${body}`);
    }

    const result = await response.json();
    logger.info({ emailId: result.id, to: recipients, subject }, "[email/resend] Email sent");
    return result;
  } catch (err) {
    logger.error(
      {
        error: err.message,
        to: recipients,
        subject,
      },
      "[email/resend] Failed to send email"
    );
    return { error: err.message };
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Send handoff alert email to workspace admin.
 *
 * @param {{ adminEmail: string, lead: object, conversation: object, workspaceName: string }} opts
 * @returns {Promise<object>}
 */
export async function sendHandoffAlertEmail({ adminEmail, lead, conversation, workspaceName }) {
  const leadName = lead.name || lead.email || lead.phone || "Anonymous Lead";
  const leadScore = lead.score || 0;
  const channel = conversation.channel === "whatsapp" ? "WhatsApp" : "Web Chat";
  const dashUrl = `${process.env.ALLOWED_ORIGIN || "https://app.poset.ai"}/dashboard/crm`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #FAFAF8; padding: 40px 20px; margin: 0;">
      <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E5E5; border-radius: 16px; overflow: hidden;">
        <div style="background: #0A0A0A; padding: 24px 32px;">
          <p style="color: #FAFAF8; font-size: 13px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; margin: 0;">poset - HIGH INTENT LEAD</p>
        </div>

        <div style="padding: 32px;">
          <h1 style="font-size: 22px; font-weight: 700; color: #0A0A0A; margin: 0 0 8px;">
            ${leadName} is ready to buy
          </h1>
          <p style="font-size: 14px; color: #6B6B6B; margin: 0 0 24px;">
            Lead score: <strong style="color: #0A0A0A;">${leadScore}/100</strong> · Channel: ${channel} · Workspace: ${workspaceName}
          </p>

          <div style="background: #FAFAF8; border: 1px solid #E5E5E5; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
            <p style="font-size: 12px; font-weight: 700; color: #6B6B6B; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 12px;">Lead Details</p>
            ${lead.email ? `<p style="font-size: 14px; color: #0A0A0A; margin: 0 0 6px;">Email: ${lead.email}</p>` : ""}
            ${lead.phone ? `<p style="font-size: 14px; color: #0A0A0A; margin: 0 0 6px;">Phone: ${lead.phone}</p>` : ""}
            ${lead.status ? `<p style="font-size: 14px; color: #0A0A0A; margin: 0;">Status: ${lead.status}</p>` : ""}
          </div>

          <a href="${dashUrl}" style="display: inline-block; background: #0A0A0A; color: #FAFAF8; text-decoration: none; font-size: 13px; font-weight: 700; padding: 14px 28px; border-radius: 10px; letter-spacing: 0.03em;">
            View Lead in Dashboard ->
          </a>

          <p style="font-size: 12px; color: #6B6B6B; margin-top: 32px;">
            You received this because your workspace is set to alert admins on high-intent leads.<br>
            <a href="${dashUrl}/settings" style="color: #0A0A0A;">Manage notification settings</a>
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: adminEmail,
    subject: `High-intent lead: ${leadName} (Score: ${leadScore}/100)`,
    html,
  });
}

/**
 * Send waitlist confirmation email.
 *
 * @param {{ email: string }} opts
 * @returns {Promise<object>}
 */
export async function sendWaitlistConfirmationEmail({ email }) {
  const html = `
    <!DOCTYPE html>
    <html>
    <body style="font-family: -apple-system, sans-serif; background: #FAFAF8; padding: 40px 20px; margin: 0;">
      <div style="max-width: 520px; margin: 0 auto; background: #fff; border: 1px solid #E5E5E5; border-radius: 16px; padding: 40px;">
        <p style="font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #6B6B6B; margin: 0 0 16px;">poset</p>
        <h1 style="font-size: 24px; font-weight: 700; color: #0A0A0A; margin: 0 0 12px;">You are on the list.</h1>
        <p style="font-size: 15px; color: #6B6B6B; line-height: 1.7; margin: 0 0 24px;">
          Thank you for your interest in poset. Early access members get <strong style="color: #0A0A0A;">3 months of the Growth plan free</strong> when we launch.
        </p>
        <p style="font-size: 15px; color: #6B6B6B; line-height: 1.7; margin: 0 0 32px;">
          We will email you the moment your spot is ready. In the meantime, follow our progress on Twitter/X.
        </p>
        <p style="font-size: 12px; color: #6B6B6B; border-top: 1px solid #E5E5E5; padding-top: 20px; margin: 0;">
          Built by founders, for founders. Made in India.
        </p>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: email,
    subject: "You are on the poset waitlist",
    html,
  });
}

/**
 * Send monthly AI report summary email.
 *
 * @param {{
 *   to: string|string[],
 *   workspaceName: string,
 *   monthKey: string,
 *   plan: string,
 *   modelName: string,
 *   report: { executive_summary?: string, wins?: string[], risks?: string[], recommended_actions?: string[] }
 * }} opts
 * @returns {Promise<object>}
 */
export async function sendMonthlyReportEmail({
  to,
  workspaceName,
  monthKey,
  plan,
  modelName,
  report,
}) {
  const dashboardUrl = `${process.env.ALLOWED_ORIGIN || "https://app.poset.ai"}/dashboard/reports`;

  const wins = (report?.wins || []).slice(0, 4);
  const risks = (report?.risks || []).slice(0, 4);
  const actions = (report?.recommended_actions || []).slice(0, 4);

  const renderList = (items) => {
    if (!items.length) {
      return '<li style="margin-bottom: 6px; color: #6B6B6B;">No key items</li>';
    }

    return items
      .map(
        (item) =>
          `<li style="margin-bottom: 6px; color: #0A0A0A; line-height: 1.5;">${escapeHtml(item)}</li>`
      )
      .join("");
  };

  const html = `
    <!DOCTYPE html>
    <html>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #FAFAF8; padding: 40px 20px; margin: 0;">
      <div style="max-width: 620px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E5E5; border-radius: 16px; overflow: hidden;">
        <div style="background: #0A0A0A; padding: 24px 28px;">
          <p style="color: #FAFAF8; font-size: 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; margin: 0;">poset Monthly AI Report</p>
          <p style="color: #CFCFCF; font-size: 12px; margin: 8px 0 0;">${escapeHtml(workspaceName)} · ${escapeHtml(monthKey)} · ${escapeHtml(plan)} · ${escapeHtml(modelName)}</p>
        </div>

        <div style="padding: 28px;">
          <h1 style="font-size: 22px; line-height: 1.3; color: #0A0A0A; margin: 0 0 10px;">Your monthly AI report is ready</h1>
          <p style="font-size: 14px; line-height: 1.7; color: #4B4B4B; margin: 0 0 24px;">${escapeHtml(
            report?.executive_summary ||
              "Your report has been generated and is now available in the dashboard."
          )}</p>

          <div style="display: grid; grid-template-columns: 1fr; gap: 16px; margin-bottom: 24px;">
            <div style="border: 1px solid #E5E5E5; border-radius: 12px; padding: 16px;">
              <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #6B6B6B; margin: 0 0 10px;">Wins</p>
              <ul style="margin: 0; padding-left: 18px;">${renderList(wins)}</ul>
            </div>

            <div style="border: 1px solid #E5E5E5; border-radius: 12px; padding: 16px;">
              <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #6B6B6B; margin: 0 0 10px;">Risks</p>
              <ul style="margin: 0; padding-left: 18px;">${renderList(risks)}</ul>
            </div>

            <div style="border: 1px solid #E5E5E5; border-radius: 12px; padding: 16px;">
              <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #6B6B6B; margin: 0 0 10px;">Recommended Actions</p>
              <ul style="margin: 0; padding-left: 18px;">${renderList(actions)}</ul>
            </div>
          </div>

          <a href="${dashboardUrl}" style="display: inline-block; background: #0A0A0A; color: #FAFAF8; text-decoration: none; font-size: 13px; font-weight: 700; padding: 12px 20px; border-radius: 10px; letter-spacing: 0.03em;">Open Full Report -></a>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: `poset monthly report · ${workspaceName} · ${monthKey}`,
    html,
  });
}

/**
 * Send trial expiry email to workspace owner.
 */
export async function sendTrialExpiryEmail({ to, workspaceName, plan, trialEndedAt }) {
  const dashboardUrl = `${process.env.ALLOWED_ORIGIN || "https://app.poset.ai"}/dashboard/billing`;
  const endedDate = new Date(trialEndedAt).toLocaleDateString("en-IN", { 
    day: "numeric", 
    month: "long", 
    year: "numeric" 
  });

  const html = `
    <!DOCTYPE html>
    <html>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #FAFAF8; padding: 40px 20px; margin: 0;">
      <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E5E5; border-radius: 16px; overflow: hidden;">
        <div style="background: #DC2626; padding: 24px 32px;">
          <p style="color: #FFFFFF; font-size: 13px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; margin: 0;">poset - TRIAL EXPIRED</p>
        </div>

        <div style="padding: 32px;">
          <h1 style="font-size: 22px; font-weight: 700; color: #0A0A0A; margin: 0 0 8px;">
            Your ${plan} trial has ended
          </h1>
          <p style="font-size: 14px; color: #6B6B6B; margin: 0 0 24px;">
            Workspace: <strong style="color: #0A0A0A;">${escapeHtml(workspaceName)}</strong> · Trial ended: ${endedDate}
          </p>

          <div style="background: #FEF2F2; border: 1px solid #FECACA; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
            <p style="font-size: 12px; font-weight: 700; color: #991B1B; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 12px;">What happened</p>
            <p style="font-size: 14px; color: #7F1D1D; margin: 0; line-height: 1.6;">
              Your 7-day free trial of the ${plan} plan has expired. Your workspace has been downgraded to the <strong>Starter (free) plan</strong> with usage limits applied.
            </p>
          </div>

          <p style="font-size: 14px; color: #4B4B4B; margin: 0 0 16px; line-height: 1.6;">
            To continue using ${plan} features without limits, upgrade your plan:
          </p>

          <a href="${dashboardUrl}" style="display: inline-block; background: #0A0A0A; color: #FAFAF8; text-decoration: none; font-size: 13px; font-weight: 700; padding: 14px 28px; border-radius: 10px; letter-spacing: 0.03em; margin-bottom: 24px;">
            Upgrade to ${plan} ->
          </a>

          <p style="font-size: 12px; color: #6B6B6B; margin: 0;">
            Questions? <a href="mailto:support@poset.ai" style="color: #0A0A0A;">Contact support</a> — we're happy to help.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: `Your ${plan} trial has ended — upgrade to continue`,
    html,
  });
}

/**
 * Send subscription expiry email.
 */
export async function sendSubscriptionExpiryEmail({ to, workspaceName, plan, expiredAt }) {
  const dashboardUrl = `${process.env.ALLOWED_ORIGIN || "https://app.poset.ai"}/dashboard/billing`;
  const expiredDate = new Date(expiredAt).toLocaleDateString("en-IN", { 
    day: "numeric", 
    month: "long", 
    year: "numeric" 
  });

  const html = `
    <!DOCTYPE html>
    <html>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #FAFAF8; padding: 40px 20px; margin: 0;">
      <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E5E5; border-radius: 16px; overflow: hidden;">
        <div style="background: #DC2626; padding: 24px 32px;">
          <p style="color: #FFFFFF; font-size: 13px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; margin: 0;">poset - SUBSCRIPTION EXPIRED</p>
        </div>

        <div style="padding: 32px;">
          <h1 style="font-size: 22px; font-weight: 700; color: #0A0A0A; margin: 0 0 8px;">
            Your ${plan} subscription has expired
          </h1>
          <p style="font-size: 14px; color: #6B6B6B; margin: 0 0 24px;">
            Workspace: <strong style="color: #0A0A0A;">${escapeHtml(workspaceName)}</strong> · Expired: ${expiredDate}
          </p>

          <div style="background: #FEF2F2; border: 1px solid #FECACA; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
            <p style="font-size: 12px; font-weight: 700; color: #991B1B; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 12px;">What happened</p>
            <p style="font-size: 14px; color: #7F1D1D; margin: 0; line-height: 1.6;">
              Your ${plan} subscription has expired and was not renewed. Your workspace has been downgraded to the <strong>Starter (free) plan</strong> with usage limits applied.
            </p>
          </div>

          <a href="${dashboardUrl}" style="display: inline-block; background: #0A0A0A; color: #FAFAF8; text-decoration: none; font-size: 13px; font-weight: 700; padding: 14px 28px; border-radius: 10px; letter-spacing: 0.03em; margin-bottom: 24px;">
            Resubscribe to ${plan} ->
          </a>

          <p style="font-size: 12px; color: #6B6B6B; margin: 0;">
            Need help? <a href="mailto:support@poset.ai" style="color: #0A0A0A;">Contact support</a>
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: `Your ${plan} subscription has expired`,
    html,
  });
}

/**
 * Send trial ending soon reminder email (3 days before).
 */
export async function sendTrialEndingSoonEmail({ to, workspaceName, plan, trialEndsAt, daysLeft }) {
  const dashboardUrl = `${process.env.ALLOWED_ORIGIN || "https://app.poset.ai"}/dashboard/billing`;
  const endDate = new Date(trialEndsAt).toLocaleDateString("en-IN", { 
    day: "numeric", 
    month: "long", 
    year: "numeric" 
  });

  const html = `
    <!DOCTYPE html>
    <html>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #FAFAF8; padding: 40px 20px; margin: 0;">
      <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E5E5; border-radius: 16px; overflow: hidden;">
        <div style="background: #F59E0B; padding: 24px 32px;">
          <p style="color: #FFFFFF; font-size: 13px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; margin: 0;">poset - TRIAL ENDING SOON</p>
        </div>

        <div style="padding: 32px;">
          <h1 style="font-size: 22px; font-weight: 700; color: #0A0A0A; margin: 0 0 8px;">
            Your trial ends in ${daysLeft} days
          </h1>
          <p style="font-size: 14px; color: #6B6B6B; margin: 0 0 24px;">
            Workspace: <strong style="color: #0A0A0A;">${escapeHtml(workspaceName)}</strong> · Trial ends: ${endDate}
          </p>

          <div style="background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
            <p style="font-size: 12px; font-weight: 700; color: #92400E; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 12px;">Action required</p>
            <p style="font-size: 14px; color: #78350F; margin: 0; line-height: 1.6;">
              Your 7-day free trial of the ${plan} plan ends on <strong>${endDate}</strong>. After that, your workspace will be downgraded to the Starter (free) plan with usage limits.
            </p>
          </div>

          <a href="${dashboardUrl}" style="display: inline-block; background: #0A0A0A; color: #FAFAF8; text-decoration: none; font-size: 13px; font-weight: 700; padding: 14px 28px; border-radius: 10px; letter-spacing: 0.03em; margin-bottom: 24px;">
            Upgrade now to keep ${plan} features ->
          </a>

          <p style="font-size: 12px; color: #6B6B6B; margin: 0;">
            Questions? <a href="mailto:support@poset.ai" style="color: #0A0A0A;">Contact support</a>
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: `Your ${plan} trial ends in ${daysLeft} days — upgrade to continue`,
    html,
  });
}
