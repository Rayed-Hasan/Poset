import { Router } from "express";
import { supabaseAdmin } from "../supabaseClient.js";
import { logger } from "../lib/logger.js";
import { captureException } from "../lib/sentry.js";
import { z } from "zod";
import { sendWaitlistConfirmationEmail } from "../services/email/resend.js";

const router = Router();

const WaitlistSchema = z.object({
  email: z.string().email(),
  source: z.string().optional().default("landing_page"),
});

const ClientErrorSchema = z.object({
  message: z.string().min(1).max(4000),
  stack: z.string().max(24000).nullable().optional(),
  componentStack: z.string().max(24000).nullable().optional(),
  url: z.string().url().optional(),
  userAgent: z.string().max(1000).optional(),
  timestamp: z.string().optional(),
});

// POST /api/v1/waitlist
router.post("/waitlist", async (req, res, next) => {
  try {
    const { email, source } = WaitlistSchema.parse(req.body);

    logger.info({ email, source }, "waitlist-entry-received");

    // Stub: In a real app, we'd save to a 'waitlist' table
    // For now, we'll try to insert if the table exists, else just log success
    const { error } = await supabaseAdmin
      .from("waitlist")
      .insert([{ email, source, created_at: new Date().toISOString() }]);

    if (error && error.code !== "PGRST116") {
      // Table might not exist yet, we'll just log and return 200 for now to keep landing page working
      logger.warn({ error: error.message }, "waitlist-db-insert-failed-likely-table-missing");
    }

    // Fire-and-forget transactional confirmation email
    sendWaitlistConfirmationEmail({ email }).catch(() => {});

    res.status(200).json({
      success: true,
      message: "🎉 You're on the list! We'll be in touch soon.",
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid email address" });
    }
    next(err);
  }
});

// POST /api/v1/client-errors
router.post("/client-errors", async (req, res, next) => {
  try {
    const payload = ClientErrorSchema.parse(req.body);

    logger.error(
      {
        message: payload.message,
        url: payload.url,
        userAgent: payload.userAgent,
        timestamp: payload.timestamp,
      },
      "frontend-crash-report"
    );

    const clientError = new Error(payload.message);
    if (payload.stack) {
      clientError.stack = payload.stack;
    }

    captureException(clientError, {
      tags: {
        source: "frontend",
        route: "public-client-errors",
      },
      extra: {
        componentStack: payload.componentStack,
        url: payload.url,
        userAgent: payload.userAgent,
        timestamp: payload.timestamp,
      },
    });

    return res.status(202).json({ success: true });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid client error payload" });
    }

    next(err);
  }
});

export default router;
