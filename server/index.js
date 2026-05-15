// =============================================================================
// Velora — Server Entry Point
// server/index.js
//
// Imports the configured Express app and starts listening.
// =============================================================================

import dotenv from "dotenv";
dotenv.config();

import { z } from "zod";
import app from "./app.js";
import { logger } from "./lib/logger.js";
import { captureException, flushSentry, initSentry } from "./lib/sentry.js";

// =============================================================================
// Validate environment (Strict Zod Schema)
// =============================================================================

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().min(1024).max(65535).default(5000),

  // Critical Supabase Config
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),

  // AI & LLM
  OPENROUTER_API_KEY: z.string().min(10),

  // Integration Secrets (Optional but recommended)
  WHATSAPP_VERIFY_TOKEN: z.string().optional(),
  WHATSAPP_WEBHOOK_SECRET: z.string().optional(),
  INSTAGRAM_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
  INSTAGRAM_WEBHOOK_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  REDIS_URL: z.string().url().optional().or(z.string().startsWith("rediss://")).optional(),
});

try {
  EnvSchema.parse(process.env);
  logger.info("[env] Environment variables validated successfully");
} catch (err) {
  const isTest = process.env.NODE_ENV === "test";
  if (err instanceof z.ZodError) {
    const missing = err.issues.map((e) => `${e.path.join(".")}: ${e.message}`);
    if (isTest) {
      logger.warn({ missing }, "WARN: Invalid environment configuration in TEST mode. Continuing anyway.");
    } else {
      logger.fatal({ missing }, "FATAL: Invalid environment configuration. Exiting.");
      process.exit(1);
    }
  } else {
    logger.fatal({ error: err.message }, "FATAL: Unexpected error during env validation.");
    if (!isTest) process.exit(1);
  }
}

const {
  PORT = 5000,
  NODE_ENV = "development",
  OPENROUTER_API_KEY,
  OPENAI_API_KEY,
} = process.env;

if (OPENROUTER_API_KEY && OPENAI_API_KEY) {
  logger.warn(
    "Both OPENROUTER_API_KEY and OPENAI_API_KEY are set. Runtime prefers OPENROUTER to support cross-provider model IDs (e.g., Anthropic Sonnet)."
  );
}

const sentryEnabled = initSentry({ environment: NODE_ENV });

const llmProvider = "openrouter";

// Optional — warn but don't crash
const optional = {
  WHATSAPP_VERIFY_TOKEN: process.env.WHATSAPP_VERIFY_TOKEN,
  WHATSAPP_WEBHOOK_SECRET: process.env.WHATSAPP_WEBHOOK_SECRET,
  INSTAGRAM_WEBHOOK_VERIFY_TOKEN:
    process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN || process.env.INSTAGRAM_VERIFY_TOKEN,
  INSTAGRAM_WEBHOOK_SECRET: process.env.INSTAGRAM_WEBHOOK_SECRET,
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  UPSTASH_REDIS_URL: process.env.UPSTASH_REDIS_URL,
};

for (const [key, value] of Object.entries(optional)) {
  if (!value) {
    logger.warn({ missingKey: key }, "Optional environment variable is not set; related features will be disabled.");
  }
}

// Side-effect import to boot worker
await import("./workers/knowledgeWorker.js");
logger.info("[BullMQ] Knowledge worker booted");
await import("./workers/actionWorker.js");
logger.info("[BullMQ] Action worker booted");
await import("./workers/usageResetWorker.js");
logger.info("[BullMQ] Usage reset worker booted");
await import("./workers/monthlyReportWorker.js");
logger.info("[BullMQ] Monthly report worker booted");
await import("./workers/webhookWorker.js");
logger.info("[BullMQ] Webhook delivery worker booted");
await import("./workers/incomingWebhookRetryWorker.js");
logger.info("[BullMQ] Inbound webhook ingress workers booted");

try {
  const {
    scheduleMonthlyUsageReset,
    scheduleMonthlyReportGeneration,
  } = await import("./workers/queue.js");
  await scheduleMonthlyUsageReset();
  logger.info("[BullMQ] Monthly usage reset cron scheduled");
  await scheduleMonthlyReportGeneration();
  logger.info("[BullMQ] Monthly report generation cron scheduled");
} catch (err) {
  logger.error({ error: err.message }, "[BullMQ] Failed to schedule recurring cron jobs");
}

// =============================================================================
// Start Server
// =============================================================================

const server = app.listen(PORT, () => {
  logger.info(
    {
      environment: NODE_ENV,
      port: Number(PORT),
      supabaseUrl: process.env.SUPABASE_URL,
      whatsappEnabled: Boolean(optional.WHATSAPP_VERIFY_TOKEN),
      razorpayEnabled: Boolean(optional.RAZORPAY_KEY_ID),
      adminClientEnabled: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      sentryEnabled,
      llmProvider,
    },
    "Velora API started"
  );
});

// =============================================================================
// Graceful Shutdown
// =============================================================================

function shutdown(signal) {
  logger.info({ signal }, "Shutting down gracefully");

  server.close(async () => {
    await flushSentry(2000);
    logger.info("[server] All connections closed.");
    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(async () => {
    await flushSentry(500);
    logger.error("[server] Forced shutdown after timeout.");
    process.exit(1);
  }, 10000);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

// Safety net for unhandled rejections
process.on("unhandledRejection", (reason) => {
  logger.error({ reason }, "[unhandledRejection]");
  captureException(reason, {
    tags: { handler: "unhandledRejection" },
    extra: { reasonType: typeof reason },
  });
});

process.on("uncaughtException", (err) => {
  logger.error({ error: err.message, stack: err.stack }, "[uncaughtException]");
  captureException(err, {
    tags: { handler: "uncaughtException" },
  });
  shutdown("uncaughtException");
});
