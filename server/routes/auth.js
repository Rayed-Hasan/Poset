// =============================================================================
// Auth Routes (public)
// =============================================================================

import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../supabaseClient.js";
import { AppError } from "../middleware/errorHandler.js";
import { logger, getRequestId } from "../lib/logger.js";
import { normalizeEmailAddress } from "../lib/emailNormalization.js";
import { registerLimiter } from "../middleware/rateLimit.js";

const router = Router();

const TRIAL_USED_MESSAGE =
  "A trial was already used from this device. Contact support@velora.ai if you believe this is an error.";

const RegisterSchema = z.object({
  full_name: z.string().trim().min(2).max(255),
  company_name: z.string().trim().min(1).max(255),
  email: z.string().email().max(320),
  password: z.string().min(8).max(72),
  device_fingerprint: z.string().trim().min(8).max(255).optional().nullable(),
});

function normalizeIpAddress(value) {
  if (!value) return null;

  const ip = String(value).trim();
  if (!ip || ip === "unknown") return null;

  if (ip.startsWith("::ffff:")) {
    return ip.slice(7);
  }

  return ip;
}

function getClientIp(req) {
  const forwardedFor = req.headers["x-forwarded-for"];

  if (typeof forwardedFor === "string" && forwardedFor.trim()) {
    const firstHop = forwardedFor.split(",")[0]?.trim();
    return normalizeIpAddress(firstHop);
  }

  return normalizeIpAddress(req.ip || req.socket?.remoteAddress || null);
}

function isDuplicateUserError(error) {
  const message = String(error?.message || "").toLowerCase();
  return message.includes("already") || message.includes("exists") || message.includes("registered");
}

async function rollbackAuthUser(userId, req, reason) {
  if (!userId) return;

  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) {
    logger.warn(
      {
        requestId: getRequestId(req),
        userId,
        rollbackReason: reason,
        error: error.message,
      },
      "[auth/register] Failed to rollback auth user"
    );
  }
}

// =============================================================================
// POST /api/v1/auth/register
// =============================================================================
router.post("/register", registerLimiter, async (req, res, next) => {
  let createdAuthUserId = null;

  try {
    const parsed = RegisterSchema.parse(req.body);

    const rawEmail = parsed.email.trim();
    const normalizedEmail = normalizeEmailAddress(rawEmail);
    const deviceFingerprint = parsed.device_fingerprint || null;
    const ipAddress = getClientIp(req);
    const userAgent = req.headers["user-agent"] ? String(req.headers["user-agent"]).slice(0, 1024) : null;

    const { data: existingUsers, error: existingUsersError } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("normalized_email", normalizedEmail)
      .limit(1);

    if (existingUsersError) {
      logger.error(
        {
          requestId: getRequestId(req),
          error: existingUsersError.message,
          normalizedEmail,
        },
        "[auth/register] Failed to check normalized email"
      );
      throw new AppError("Unable to create account right now. Please try again.", 500, "REGISTER_FAILED");
    }

    if (existingUsers?.length) {
      throw new AppError("An account already exists for this email.", 409, "EMAIL_EXISTS");
    }

    if (deviceFingerprint) {
      const { data: existingDeviceTrials, error: deviceTrialsError } = await supabaseAdmin
        .from("trial_attempts")
        .select("id")
        .eq("device_fingerprint", deviceFingerprint)
        .limit(1);

      if (deviceTrialsError) {
        logger.error(
          {
            requestId: getRequestId(req),
            error: deviceTrialsError.message,
          },
          "[auth/register] Failed device-fingerprint trial check"
        );
        throw new AppError("Unable to create account right now. Please try again.", 500, "REGISTER_FAILED");
      }

      if (existingDeviceTrials?.length) {
        throw new AppError(TRIAL_USED_MESSAGE, 409, "TRIAL_ALREADY_USED");
      }
    }

    if (ipAddress) {
      const { data: existingIpTrials, error: ipTrialsError } = await supabaseAdmin
        .from("trial_attempts")
        .select("id")
        .eq("ip_address", ipAddress)
        .limit(1);

      if (ipTrialsError) {
        logger.error(
          {
            requestId: getRequestId(req),
            error: ipTrialsError.message,
            ipAddress,
          },
          "[auth/register] Failed IP-based trial check"
        );
        throw new AppError("Unable to create account right now. Please try again.", 500, "REGISTER_FAILED");
      }

      if (existingIpTrials?.length) {
        throw new AppError(TRIAL_USED_MESSAGE, 409, "TRIAL_ALREADY_USED");
      }
    }

    const { data: createdAuthUser, error: createUserError } = await supabaseAdmin.auth.admin.createUser({
      email: rawEmail,
      password: parsed.password,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.full_name,
        company_name: parsed.company_name,
        raw_email: rawEmail,
        normalized_email: normalizedEmail,
      },
    });

    if (createUserError || !createdAuthUser?.user?.id) {
      if (isDuplicateUserError(createUserError)) {
        throw new AppError("An account already exists for this email.", 409, "EMAIL_EXISTS");
      }

      logger.error(
        {
          requestId: getRequestId(req),
          error: createUserError?.message,
          normalizedEmail,
        },
        "[auth/register] Supabase auth user creation failed"
      );
      throw new AppError("Unable to create account right now. Please try again.", 500, "REGISTER_FAILED");
    }

    createdAuthUserId = createdAuthUser.user.id;

    const nowIso = new Date().toISOString();
    const { error: upsertUserError } = await supabaseAdmin
      .from("users")
      .upsert(
        {
          id: createdAuthUserId,
          email: rawEmail,
          raw_email: rawEmail,
          normalized_email: normalizedEmail,
          full_name: parsed.full_name,
          updated_at: nowIso,
        },
        { onConflict: "id" }
      );

    if (upsertUserError) {
      await rollbackAuthUser(createdAuthUserId, req, "public-users-upsert-failed");

      if (isDuplicateUserError(upsertUserError)) {
        throw new AppError("An account already exists for this email.", 409, "EMAIL_EXISTS");
      }

      logger.error(
        {
          requestId: getRequestId(req),
          error: upsertUserError.message,
          userId: createdAuthUserId,
          normalizedEmail,
        },
        "[auth/register] Failed to upsert users table row"
      );
      throw new AppError("Unable to create account right now. Please try again.", 500, "REGISTER_FAILED");
    }

    const { error: trialInsertError } = await supabaseAdmin.from("trial_attempts").insert({
      normalized_email: normalizedEmail,
      raw_email: rawEmail,
      device_fingerprint: deviceFingerprint,
      ip_address: ipAddress,
      user_agent: userAgent,
      org_id: null,
      trial_started_at: nowIso,
    });

    if (trialInsertError) {
      await rollbackAuthUser(createdAuthUserId, req, "trial-attempt-insert-failed");

      logger.error(
        {
          requestId: getRequestId(req),
          error: trialInsertError.message,
          userId: createdAuthUserId,
          normalizedEmail,
        },
        "[auth/register] Failed to persist trial attempt"
      );
      throw new AppError("Unable to create account right now. Please try again.", 500, "REGISTER_FAILED");
    }

    return res.status(201).json({
      success: true,
      data: {
        user_id: createdAuthUserId,
        email: rawEmail,
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        error: "Validation failed.",
        code: "VALIDATION_ERROR",
        details: err.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    return next(err);
  }
});

export default router;
