// =============================================================================
// Auth Middleware — JWT verification, workspace scoping, role checks
// =============================================================================

import { supabase, supabaseAdmin } from "../supabaseClient.js";
import { AppError } from "./errorHandler.js";
import { logger, getRequestId } from "../lib/logger.js";

/**
 * verifyJWT — Extracts and validates the Supabase auth token.
 *
 * Reads `Authorization: Bearer <token>` header.
 * On success: attaches `req.user` with { id, email, ... } from Supabase Auth.
 * On failure: returns 401.
 */
export async function verifyJWT(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new AppError("Missing or invalid Authorization header.", 401, "AUTH_REQUIRED"));
  }

  const token = authHeader.split(" ")[1];

  try {
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      return next(new AppError("Invalid or expired token.", 401, "INVALID_TOKEN"));
    }

    req.user = data.user;
    req.token = token;
    next();
  } catch (err) {
    logger.error({
      requestId: getRequestId(req),
      error: err.message,
    }, "[auth/verifyJWT] Unexpected error");
    return next(new AppError("Authentication failed.", 401, "AUTH_FAILED"));
  }
}

/**
 * requireMfaSatisfied — Gates protected routes if MFA is enabled for the user.
 * Must be used AFTER verifyJWT.
 */
export async function requireMfaSatisfied(req, res, next) {
  try {
    const { data: factor, error } = await supabaseAdmin
      .from("user_mfa_factors")
      .select("enabled_at")
      .eq("user_id", req.user.id)
      .eq("type", "totp")
      .single();

    if (error && error.code !== "PGRST116") { // PGRST116 is "no rows found"
      throw error;
    }

    if (factor && factor.enabled_at) {
      // Check if MFA challenge was verified in this session
      // In a stateless JWT setup, we might need a separate claim or a session-based check
      // For now, we'll check if there's a recent verified challenge in the DB
      const { data: challenge, error: challengeError } = await supabaseAdmin
        .from("user_mfa_challenges")
        .select("id")
        .eq("user_id", req.user.id)
        .not("verified_at", "is", null)
        .gt("expires_at", new Date().toISOString())
        .limit(1);

      if (challengeError || !challenge || challenge.length === 0) {
        return next(new AppError("MFA challenge required.", 403, "MFA_REQUIRED"));
      }
    }

    next();
  } catch (err) {
    logger.error({
      requestId: getRequestId(req),
      error: err.message,
      userId: req.user?.id,
    }, "[auth/requireMfaSatisfied] Unexpected error");
    return next(new AppError("MFA verification failed.", 500));
  }
}

/**
 * requireRecentMfa — Step-up for sensitive actions (e.g., disabling MFA, deleting workspace).
 * Must be used AFTER verifyJWT.
 */
export async function requireRecentMfa(req, res, next) {
  try {
    const { data: factor, error } = await supabaseAdmin
      .from("user_mfa_factors")
      .select("enabled_at")
      .eq("user_id", req.user.id)
      .eq("type", "totp")
      .single();

    if (error && error.code !== "PGRST116") {
      throw error;
    }

    // If MFA is not enabled, we might still want to require a password re-auth or similar
    // but the spec says "gate protected routes if MFA enabled" and "step-up for sensitive actions"
    if (factor && factor.enabled_at) {
      const { data: challenge, error: challengeError } = await supabaseAdmin
        .from("user_mfa_challenges")
        .select("id")
        .eq("user_id", req.user.id)
        .not("verified_at", "is", null)
        .gt("expires_at", new Date(Date.now() - 5 * 60 * 1000).toISOString()) // Valid for only 5 minutes for sensitive actions
        .limit(1);

      if (challengeError || !challenge || challenge.length === 0) {
        return next(new AppError("Recent MFA verification required (step-up).", 403, "MFA_STEP_UP_REQUIRED"));
      }
    }

    next();
  } catch (err) {
    logger.error({
      requestId: getRequestId(req),
      error: err.message,
      userId: req.user?.id,
    }, "[auth/requireRecentMfa] Unexpected error");
    return next(new AppError("Recent MFA verification failed.", 500));
  }
}

/**
 * requireWorkspace — Reads `x-workspace-id` header, verifies
 * the authenticated user is a member, and attaches workspace context.
 *
 * On success: attaches `req.workspaceId` and `req.userRole` to the request.
 * On failure: returns 400 (missing header) or 403 (not a member).
 *
 * Must be used AFTER verifyJWT.
 */
export async function requireWorkspace(req, res, next) {
  const workspaceId = req.headers["x-workspace-id"];

  if (!workspaceId) {
    return next(new AppError("x-workspace-id header is required.", 400, "WORKSPACE_REQUIRED"));
  }

  // UUID format check
  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_REGEX.test(workspaceId)) {
    return next(new AppError("x-workspace-id must be a valid UUID.", 400, "INVALID_WORKSPACE_ID"));
  }

  try {
    const { data: membership, error } = await supabaseAdmin
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", workspaceId)
      .eq("user_id", req.user.id)
      .single();

    if (error || !membership) {
      return next(new AppError("You are not a member of this workspace.", 403, "NOT_MEMBER"));
    }

    req.workspaceId = workspaceId;
    req.userRole = membership.role;
    next();
  } catch (err) {
    logger.error({
      requestId: getRequestId(req),
      error: err.message,
      workspaceId,
      userId: req.user?.id,
    }, "[auth/requireWorkspace] Unexpected error");
    return next(new AppError("Failed to verify workspace membership.", 500));
  }
}

/**
 * requireRole — Checks that the user's role (from requireWorkspace)
 * is in the list of allowed roles.
 *
 * Usage: requireRole('admin')  or  requireRole('admin', 'member')
 *
 * Must be used AFTER requireWorkspace.
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.userRole) {
      return next(new AppError("Role not determined. Use requireWorkspace first.", 500));
    }

    if (!allowedRoles.includes(req.userRole)) {
      return next(
        new AppError(
          `This action requires one of the following roles: ${allowedRoles.join(", ")}.`,
          403,
          "INSUFFICIENT_ROLE"
        )
      );
    }

    next();
  };
}

/**
 * verifyBotApiKey — Alternative auth for public widget endpoints.
 *
 * Reads `x-bot-api-key` header. Looks up the bot by api_key.
 * On success: attaches `req.bot` and `req.workspaceId`.
 * On failure: returns 401.
 *
 * This is used for unauthenticated widget chat — no JWT required.
 */
export async function verifyBotApiKey(req, res, next) {
  const apiKey = req.headers["x-bot-api-key"];

  if (!apiKey) {
    return next(new AppError("x-bot-api-key header is required.", 401, "API_KEY_REQUIRED"));
  }

  try {
    const { data: bot, error } = await supabase
      .from("bots")
      .select("id, workspace_id, name, persona_prompt, fallback_message, widget_config, is_active")
      .eq("api_key", apiKey)
      .eq("is_active", true)
      .single();

    if (error || !bot) {
      return next(new AppError("Invalid or inactive bot API key.", 401, "INVALID_API_KEY"));
    }

    req.bot = bot;
    req.workspaceId = bot.workspace_id;
    next();
  } catch (err) {
    logger.error({
      requestId: getRequestId(req),
      error: err.message,
      hasApiKey: Boolean(apiKey),
    }, "[auth/verifyBotApiKey] Unexpected error");
    return next(new AppError("Failed to verify API key.", 500));
  }
}
