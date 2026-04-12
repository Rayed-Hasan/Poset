// =============================================================================
// Audit Service — Tracks sensitive operations
// services/automation/auditService.js
//
// Logs important actions for security compliance and troubleshooting.
// Covers: rule changes, integration connect/disconnect, API key rotation,
// knowledge deletion, and other sensitive workspace operations.
// =============================================================================

import { supabaseAdmin } from "../../supabaseClient.js";
import { logger } from "../../lib/logger.js";

/**
 * Log an audit event for a sensitive operation.
 *
 * @param {Object} params
 * @param {string} params.workspaceId  — Workspace UUID
 * @param {string} params.userId       — User who performed the action
 * @param {string} params.action       — Action identifier (e.g., "rule.created", "integration.connected")
 * @param {string} params.resourceType — Type of resource affected (e.g., "rule", "integration", "bot")
 * @param {string} [params.resourceId] — UUID of the affected resource
 * @param {Object} [params.metadata]   — Additional context (changes, old values, etc.)
 * @param {string} [params.ipAddress]  — Client IP address
 * @returns {Promise<void>}
 */
export async function logAuditEvent(params) {
  const {
    workspaceId,
    userId,
    action,
    resourceType,
    resourceId = null,
    metadata = {},
    ipAddress = null,
  } = params;

  try {
    const { error } = await supabaseAdmin.from("audit_logs").insert({
      workspace_id: workspaceId,
      user_id: userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      metadata,
      ip_address: ipAddress,
    });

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
 * bot.api_key_rotated   — Bot API key was regenerated
 * knowledge.deleted     — Knowledge document removed
 * workspace.settings_updated — Workspace settings changed
 * member.invited        — New member invited to workspace
 * member.role_changed   — Member role updated
 */
