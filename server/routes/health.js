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
import { getMetricsSnapshot, recordDatabaseOperation } from "../lib/metrics.js";

const router = Router();
const startTime = Date.now();

router.get("/live", (_req, res) => {
  res.status(200).json({ status: "live" });
});

router.get("/metrics", (_req, res) => {
  const memory = process.memoryUsage();

  res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString(),
    process: {
      pid: process.pid,
      node_version: process.version,
      memory_mb: {
        rss: Number((memory.rss / 1024 / 1024).toFixed(2)),
        heap_used: Number((memory.heapUsed / 1024 / 1024).toFixed(2)),
        heap_total: Number((memory.heapTotal / 1024 / 1024).toFixed(2)),
      },
    },
    metrics: getMetricsSnapshot(),
  });
});

router.get("/ready", async (_req, res) => {
  const checks = { database: false, uptime_ms: Date.now() - startTime };
  let statusCode = 200;
  const dbCheckStartedAt = Date.now();

  try {
    const { error } = await supabaseAdmin
      .from("workspaces")
      .select("id")
      .limit(1);

    checks.database = !error;

    if (error) {
      recordDatabaseOperation({
        operation: "health.ready.database",
        success: false,
        durationMs: Date.now() - dbCheckStartedAt,
      });

      logger.warn({ error: error.message }, "[health/ready] DB check failed");
      statusCode = 503;
    } else {
      recordDatabaseOperation({
        operation: "health.ready.database",
        success: true,
        durationMs: Date.now() - dbCheckStartedAt,
      });
    }
  } catch (err) {
    checks.database = false;
    statusCode = 503;

    recordDatabaseOperation({
      operation: "health.ready.database",
      success: false,
      durationMs: Date.now() - dbCheckStartedAt,
    });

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
