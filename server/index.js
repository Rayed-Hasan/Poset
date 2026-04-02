// =============================================================================
// Velora — Server Entry Point
// server/index.js
//
// Imports the configured Express app and starts listening.
// This file should stay minimal.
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
  WHATSAPP_WEBHOOK_VERIFY_TOKEN,
  WHATSAPP_WEBHOOK_SECRET,
  PORT = 5000,
  NODE_ENV = "development",
} = process.env;

const required = {
  OPENROUTER_API_KEY,
  SUPABASE_URL,
  SUPABASE_KEY,
  WHATSAPP_WEBHOOK_VERIFY_TOKEN,
  WHATSAPP_WEBHOOK_SECRET,
};

for (const [key, value] of Object.entries(required)) {
  if (!value) {
    console.error(`❌ FATAL: ${key} is not set. Exiting.`);
    process.exit(1);
  }
}

// =============================================================================
// Start Server
// =============================================================================

app.listen(PORT, () => {
  console.log(`\n🚀 Velora API`);
  console.log(`   Environment : ${NODE_ENV}`);
  console.log(`   Port        : ${PORT}`);
  console.log(`   Supabase    : ${SUPABASE_URL}`);
  console.log(`   Ready.\n`);
});

// Safety net for unhandled rejections
process.on("unhandledRejection", (reason) => {
  console.error("[unhandledRejection]", reason);
});