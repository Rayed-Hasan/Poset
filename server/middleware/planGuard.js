// =============================================================================
// Plan Guard Middleware
// server/middleware/planGuard.js
//
// Enforces plan-based capability checks at the API layer.
// Must be used AFTER verifyJWT + requireWorkspace.
// =============================================================================

import { supabaseAdmin } from "../supabaseClient.js";
import { AppError } from "./errorHandler.js";
import { logger, getRequestId } from "../lib/logger.js";

const PLAN_PRIORITY = {
  starter: 1,
  growth: 2,
  scale: 3,
};

function normalizePlan(plan) {
  if (plan === "pro") {
    return "scale";
  }
  return plan || "starter";
}

function toPlanTitle(plan) {
  return plan.charAt(0).toUpperCase() + plan.slice(1);
}

/**
 * attachWorkspacePlan
 *
 * Fetches workspace plan and attaches it to req.workspacePlan.
 */
export async function attachWorkspacePlan(req, _res, next) {
  try {
    if (!req.workspaceId) {
      return next(new AppError("Workspace context missing before plan check.", 500));
    }

    const { data: workspace, error } = await supabaseAdmin
      .from("workspaces")
      .select("id, plan, name")
      .eq("id", req.workspaceId)
      .single();

    if (error || !workspace) {
      logger.error(
        {
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          error: error?.message,
        },
        "[planGuard] Failed to resolve workspace plan"
      );
      return next(new AppError("Failed to verify workspace plan.", 500));
    }

    req.workspacePlan = normalizePlan(workspace.plan);
    req.workspaceName = workspace.name;
    return next();
  } catch (err) {
    logger.error(
      {
        requestId: getRequestId(req),
        workspaceId: req.workspaceId,
        error: err.message,
      },
      "[planGuard] Unexpected error while reading workspace plan"
    );
    return next(new AppError("Failed to verify workspace plan.", 500));
  }
}

/**
 * requirePlanAtLeast
 *
 * @param {"starter"|"growth"|"scale"} minimumPlan
 * @param {{ featureName?: string }} options
 */
export function requirePlanAtLeast(minimumPlan, options = {}) {
  const requiredRank = PLAN_PRIORITY[minimumPlan];

  if (!requiredRank) {
    throw new Error(`Invalid plan threshold: ${minimumPlan}`);
  }

  const featureName = options.featureName || "This feature";

  return async (req, res, next) => {
    if (!req.workspacePlan) {
      await attachWorkspacePlan(req, res, (err) => {
        if (err) {
          next(err);
        }
      });

      if (!req.workspacePlan) {
        return;
      }
    }

    const currentPlan = req.workspacePlan;
    const currentRank = PLAN_PRIORITY[currentPlan] || PLAN_PRIORITY.starter;

    if (currentRank < requiredRank) {
      return next(
        new AppError(
          `${featureName} requires the ${toPlanTitle(minimumPlan)} plan or higher.`,
          403,
          "PLAN_UPGRADE_REQUIRED"
        )
      );
    }

    return next();
  };
}

export { PLAN_PRIORITY, normalizePlan };