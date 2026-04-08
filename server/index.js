// =============================================================================
// Velora — Server Entry Point
// server/index.js
//
// Imports the configured Express app and starts listening.
// =============================================================================

import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";

// =============================================================================
// Validate environment
// =============================================================================

const {
  OPENROUTER_API_KEY,
  SUPABASE_URL,
  SUPABASE_KEY,
  PORT = 5000,
  NODE_ENV = "development",
} = process.env;

// Critical — app cannot function without these
const critical = { OPENROUTER_API_KEY, SUPABASE_URL, SUPABASE_KEY };
for (const [key, value] of Object.entries(critical)) {
  if (!value) {
    console.error(`❌ FATAL: ${key} is not set. Exiting.`);
    process.exit(1);
  }
}

// Optional — warn but don't crash
const optional = {
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN,
  WHATSAPP_WEBHOOK_SECRET: process.env.WHATSAPP_WEBHOOK_SECRET,
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
  SUPABASE_SERVICE_KEY: process.env.SUPABASE_SERVICE_KEY,
};

for (const [key, value] of Object.entries(optional)) {
  if (!value) {
    console.warn(`⚠️  ${key} is not set — related features will be disabled.`);
  }
}

// Side-effect import to boot worker
await import("./workers/knowledgeWorker.js");
console.log("[BullMQ] Knowledge worker booted");
await import("./workers/actionWorker.js");
console.log("[BullMQ] Action worker booted");

// =============================================================================
// Start Server
// =============================================================================

const server = app.listen(PORT, () => {
  console.log(`\n🚀 Velora API`);
  console.log(`   Environment : ${NODE_ENV}`);
  console.log(`   Port        : ${PORT}`);
  console.log(`   Supabase    : ${SUPABASE_URL}`);
  console.log(`   WhatsApp    : ${optional.WHATSAPP_WEBHOOK_VERIFY_TOKEN ? "✅" : "❌ disabled"}`);
  console.log(`   Razorpay    : ${optional.RAZORPAY_KEY_ID ? "✅" : "❌ disabled"}`);
  console.log(`   Admin Client: ${optional.SUPABASE_SERVICE_KEY ? "✅" : "⚠️ using anon key"}`);
  console.log(`   Ready.\n`);
});

// =============================================================================
// Graceful Shutdown
// =============================================================================

function shutdown(signal) {
  console.log(`\n[${signal}] Shutting down gracefully...`);
  server.close(() => {
    console.log("[server] All connections closed.");
    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(() => {
    console.error("[server] Forced shutdown after timeout.");
    process.exit(1);
  }, 10000);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

// Safety net for unhandled rejections
process.on("unhandledRejection", (reason) => {
  console.error("[unhandledRejection]", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[uncaughtException]", err);
  shutdown("uncaughtException");
});
