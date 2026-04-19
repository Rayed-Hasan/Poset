// =============================================================================
// Velora — Supabase Client Setup
// server/supabaseClient.js
//
// Two clients:
//  - supabase      → uses anon key, respects RLS (for user-scoped queries)
//  - supabaseAdmin → uses service_role key, bypasses RLS (for server ops)
// =============================================================================

import dotenv from "dotenv";
dotenv.config();

import { createClient } from "@supabase/supabase-js";
import { logger } from "./lib/logger.js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_KEY;
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

const isProduction = process.env.NODE_ENV === "production";

if (!supabaseUrl || !supabaseAnonKey) {
  logger.fatal("FATAL: SUPABASE_URL and SUPABASE_ANON_KEY (or SUPABASE_KEY) are required.");
  process.exit(1);
}

if (isProduction && !supabaseServiceKey) {
  logger.fatal("FATAL: SUPABASE_SERVICE_ROLE_KEY is required in production environment.");
  process.exit(1);
}

// Anon client — respects RLS policies
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Admin client — bypasses RLS (for server-side operations like stats, webhooks)
export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseServiceKey || supabaseAnonKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

if (!supabaseServiceKey) {
  logger.warn(
    "SUPABASE_SERVICE_ROLE_KEY/SUPABASE_SERVICE_KEY not set - admin client using anon key (RLS will apply to server queries)"
  );
}
