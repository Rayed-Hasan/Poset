// =============================================================================
// Audit Service — Tracks sensitive operations
// services/automation/auditService.js
//
// Logs important actions for security compliance and troubleshooting.
// Covers: rule changes, integration connect/disconnect, API key rotation,
// knowledge deletion, MFA changes, and other sensitive operations.
// =============================================================================

import { supabaseAdmin } from "../../supabaseClient.js";
import { logger } from "../../lib/logger.js";

/**
 * Log an audit event for a sensitive operation.
 *
 * @param {Object} params
 * @param {string} [params.workspaceId] — Workspace UUID (null for user-level events like MFA)
 * @param {string} params.userId       — User who performed the action
 * @param {string} params.action       — Action identifier (e.g., "rule.created", "mfa.totp_enabled")
 * @param {string} params.resourceType — Type of resource affected (e.g., "rule", "user", "bot")
 * @param {string} [params.resourceId] — UUID of the affected resource
 * @param {Object} [params.metadata]   — Additional context (changes, old values, etc.)
 * @param {string} [params.ipAddress]  — Client IP address
 * @returns {Promise<void>}
 */
export async function logAuditEvent(params) {
  const {
    workspaceId = null,
    userId,
    action,
    resourceType,
    resourceId = null,
    metadata = {},
    ipAddress = null,
  } = params;

  try {
    const row = {
      user_id: userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      metadata,
      ip_address: ipAddress,
    };

    // workspace_id is optional for user-level events (MFA, auth)
    if (workspaceId) {
      row.workspace_id = workspaceId;
    }

    const { error } = await supabaseAdmin.from("audit_logs").insert(row);

    if (error) {
      // Don't crash the main operation if audit logging fails
      logger.error(
        {
          workspaceId,
          userId,
          action,
          error: error.message,
        },
        "[auditService] Failed to write audit log"
      );
    }
  } catch (err) {
    // Audit logging is fire-and-forget — never block the main flow
    logger.error(
      {
        workspaceId,
        action,
        error: err.message,
      },
      "[auditService] Unexpected error writing audit log"
    );
  }
}

/**
 * Known audit actions for reference:
 *
 * rule.created          — Automation rule created
 * rule.updated          — Automation rule modified
 * rule.deleted          — Automation rule removed
 * rule.activated        — Automation rule enabled
 * rule.deactivated      — Automation rule disabled
 * integration.connected — External integration connected (WhatsApp, Slack)
 * integration.disconnected — External integration disconnected
 * integration.secrets_rotated — Stored integration secrets re-encrypted
 * bot.api_key_rotated   — Bot API key was regenerated
 * bot.created           — Bot created
 * bot.updated           — Bot updated
 * bot.deleted           — Bot deleted
 * knowledge.deleted     — Knowledge document removed
 * workspace.created     — Workspace created
 * workspace.deleted     — Workspace deleted
 * workspace.settings_updated — Workspace settings changed
 * billing.plan_updated  — Workspace plan updated
 * member.invited        — New member invited to workspace
 * member.removed        — Member removed from workspace
 * member.invite_link_created — Invite link created
 * member.invite_revoked — Invite link revoked
 * member.invite_accepted — Invite link accepted
 * member.role_changed   — Member role updated
 * mfa.totp_enabled      — TOTP MFA factor enabled (user-level)
 * mfa.totp_disabled     — TOTP MFA factor disabled (user-level)
 * mfa.sms_enabled       — SMS MFA factor enabled (user-level)
 * mfa.sms_disabled      — SMS MFA factor disabled (user-level)
 */

