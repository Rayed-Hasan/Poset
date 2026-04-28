import { supabaseAdmin } from "../supabaseClient.js";
import { AppError } from "./errorHandler.js";
import { logger, getRequestId } from "../lib/logger.js";
import { extractWorkspaceFeatureFlags } from "../lib/workspaceFeatureFlags.js";

export async function attachWorkspaceFeatureFlags(req, _res, next) {
  if (!req.workspaceId) {
    return next(new AppError("Workspace context missing before feature flag check.", 500));
  }

  try {
    const { data: workspace, error } = await supabaseAdmin
      .from("workspaces")
      .select("id, settings")
      .eq("id", req.workspaceId)
      .single();

    if (error || !workspace) {
      logger.error(
        {
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          error: error?.message,
        },
        "[workspaceFeatures] Failed to load workspace settings"
      );

      return next(new AppError("Failed to resolve workspace feature flags.", 500));
    }

    req.workspaceSettings = workspace.settings || {};
    req.workspaceFeatureFlags = extractWorkspaceFeatureFlags(req.workspaceSettings);
    return next();
  } catch (err) {
    logger.error(
      {
        requestId: getRequestId(req),
        workspaceId: req.workspaceId,
        error: err.message,
      },
      "[workspaceFeatures] Unexpected error"
    );

    return next(new AppError("Failed to resolve workspace feature flags.", 500));
  }
}

export function requireWorkspaceFeatureFlag(flagName, options = {}) {
  const expected = options.expected ?? true;
  const code = options.code || "FEATURE_FLAG_BLOCKED";

  return async (req, res, next) => {
    if (!req.workspaceFeatureFlags) {
      await attachWorkspaceFeatureFlags(req, res, (err) => {
        if (err) {
          next(err);
        }
      });

      if (!req.workspaceFeatureFlags) {
        return;
      }
    }

    const isEnabled = Boolean(req.workspaceFeatureFlags[flagName]);
    if (isEnabled !== expected) {
      const fallbackMessage = expected
        ? `This workspace has ${flagName} disabled.`
        : `This workspace has ${flagName} enabled.`;

      return next(new AppError(options.message || fallbackMessage, 403, code));
    }

    return next();
  };
}
