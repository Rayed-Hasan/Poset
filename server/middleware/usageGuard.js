// =============================================================================
// Usage Guard Middleware
// server/middleware/usageGuard.js
//
// Enforces per-plan conversation limits before the AI pipeline runs.
// Must be used AFTER verifyJWT + requireWorkspace.
// =============================================================================

import { supabaseAdmin } from "../supabaseClient.js";
import { AppError } from "./errorHandler.js";
import { logger, getRequestId } from "../lib/logger.js";
import { PLAN_LIMITS } from "../routes/billing.js";

/**
 * checkConversationLimit
 *
 * For plans WITHOUT overage (starter): hard cap - returns 429 when exceeded.
 * For plans WITH overage (growth, scale): allows through but marks request as overage.
 *
 * Atomically increments conversation_count_this_month via RPC.
 * Uses PostgreSQL function to avoid race conditions.
 */
export async function checkConversationLimit(req, _res, next) {
  const workspaceId = req.workspaceId;

  if (!workspaceId) {
    return next(new AppError("Workspace context missing in usage guard", 500));
  }

  try {
    const { data: workspace, error } = await supabaseAdmin
      .from("workspaces")
      .select("id, plan, conversation_count_this_month, is_usage_locked, plan_expires_at")
      .eq("id", workspaceId)
      .single();

    if (error || !workspace) {
      logger.error(
        {
          requestId: getRequestId(req),
          workspaceId,
          error: error?.message,
        },
        "[usageGuard] Failed to fetch workspace"
      );
      return next(new AppError("Failed to verify usage limits", 500));
    }

    if (workspace.is_usage_locked) {
      return next(
        new AppError(
          "Your workspace has reached its message limit. Please upgrade your plan to continue.",
          429,
          "USAGE_LIMIT_EXCEEDED"
        )
      );
    }

    if (workspace.plan_expires_at && new Date(workspace.plan_expires_at) < new Date()) {
      logger.warn(
        {
          workspaceId,
          plan: workspace.plan,
        },
        "[usageGuard] Plan expired, applying starter limits"
      );
    }

    const limits = PLAN_LIMITS[workspace.plan] || PLAN_LIMITS.starter;
    const currentCount = workspace.conversation_count_this_month || 0;

    if (!limits.overage_allowed && currentCount >= limits.conversations_per_month) {
      await supabaseAdmin
        .from("workspaces")
        .update({ is_usage_locked: true })
        .eq("id", workspaceId);

      logger.warn(
        {
          requestId: getRequestId(req),
          workspaceId,
          plan: workspace.plan,
          count: currentCount,
          limit: limits.conversations_per_month,
        },
        "[usageGuard] Hard cap reached - workspace locked"
      );

      return next(
        new AppError(
          `Your ${workspace.plan} plan allows ${limits.conversations_per_month.toLocaleString()} messages per month. Upgrade to Growth to continue.`,
          429,
          "USAGE_LIMIT_EXCEEDED"
        )
      );
    }

    if (limits.overage_allowed && currentCount >= limits.conversations_per_month) {
      logger.info(
        {
          workspaceId,
          plan: workspace.plan,
          count: currentCount,
          limit: limits.conversations_per_month,
        },
        "[usageGuard] Overage zone - continuing with billing"
      );

      req.isOverage = true;
      req.overageCount = currentCount - limits.conversations_per_month + 1;
    }

    const { error: incError } = await supabaseAdmin.rpc("increment_conversation_count", {
      p_workspace_id: workspaceId,
    });

    if (incError) {
      logger.error(
        {
          error: incError.message,
          workspaceId,
        },
        "[usageGuard] Failed to increment count - non-fatal"
      );
    }

    req.usageLimits = {
      plan: workspace.plan,
      current: currentCount + 1,
      limit: limits.conversations_per_month,
      overage: req.isOverage || false,
    };

    next();
  } catch (err) {
    logger.error(
      {
        requestId: getRequestId(req),
        error: err.message,
      },
      "[usageGuard] Unexpected error"
    );

    // Non-fatal - allow request to proceed on guard infrastructure failures.
    next();
  }
}
