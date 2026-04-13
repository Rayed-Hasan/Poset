// =============================================================================
// Health Check Routes
// server/routes/health.js
//
// GET /health       - liveness probe (always 200 if server is running)
// GET /health/ready - readiness probe (checks DB connection)
// GET /health/live  - ultra-fast liveness (no I/O)
// =============================================================================

import { Router } from "express";
import { supabaseAdmin } from "../supabaseClient.js";
import { logger } from "../lib/logger.js";

const router = Router();
const startTime = Date.now();

router.get("/live", (_req, res) => {
  res.status(200).json({ status: "live" });
});

router.get("/ready", async (_req, res) => {
  const checks = { database: false, uptime_ms: Date.now() - startTime };
  let statusCode = 200;

  try {
    const { error } = await supabaseAdmin
      .from("workspaces")
      .select("id")
      .limit(1);

    checks.database = !error;
    if (error) {
      logger.warn({ error: error.message }, "[health/ready] DB check failed");
      statusCode = 503;
    }
  } catch (err) {
    checks.database = false;
    statusCode = 503;
    logger.error({ error: err.message }, "[health/ready] DB check threw");
  }

  res.status(statusCode).json({
    status: statusCode === 200 ? "ready" : "not_ready",
    checks,
    version: process.env.npm_package_version || "1.0.0",
    node_env: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

router.get("/", async (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "Velora API",
    version: "2.0.0",
    uptime_seconds: Math.floor((Date.now() - startTime) / 1000),
    timestamp: new Date().toISOString(),
  });
});

export default router;
