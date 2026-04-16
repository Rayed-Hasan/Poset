// =============================================================================
// Velora — Server Entry Point
// server/index.js
//
// Imports the configured Express app and starts listening.
// =============================================================================

import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";
import { logger } from "./lib/logger.js";
import { captureException, flushSentry, initSentry } from "./lib/sentry.js";

// =============================================================================
// Validate environment
// =============================================================================

const {
  OPENROUTER_API_KEY,
  OPENAI_API_KEY,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  SUPABASE_KEY,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_SERVICE_KEY,
  PORT = 5000,
  NODE_ENV = "development",
} = process.env;

// Critical — app cannot function without these
const critical = {
  SUPABASE_URL,
  SUPABASE_ANON_KEY: SUPABASE_ANON_KEY || SUPABASE_KEY,
  SUPABASE_SERVICE_ROLE_KEY: SUPABASE_SERVICE_ROLE_KEY || SUPABASE_SERVICE_KEY,
  OPENROUTER_API_KEY,
};

for (const [key, value] of Object.entries(critical)) {
  if (!value) {
    logger.fatal({ missingKey: key }, "FATAL: Required environment variable is not set. Exiting.");
    process.exit(1);
  }
}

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
  INSTAGRAM_VERIFY_TOKEN: process.env.INSTAGRAM_VERIFY_TOKEN,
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
      supabaseUrl: SUPABASE_URL,
      whatsappEnabled: Boolean(optional.WHATSAPP_VERIFY_TOKEN),
      razorpayEnabled: Boolean(optional.RAZORPAY_KEY_ID),
      adminClientEnabled: Boolean(critical.SUPABASE_SERVICE_ROLE_KEY),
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
