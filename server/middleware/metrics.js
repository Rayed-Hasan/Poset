// =============================================================================
// Prometheus Metrics Middleware
// server/middleware/metrics.js
// =============================================================================

import client from "prom-client";
import { logger } from "../lib/logger.js";

// Create a Registry
const register = new client.Registry();

// Enable default metrics (CPU, memory, etc.)
client.collectDefaultMetrics({ register, prefix: "poset_" });

// Custom metrics
const httpRequestDuration = new client.Histogram({
  name: "http_server_duration",
  help: "Duration of HTTP requests in milliseconds",
  labelNames: ["method", "route", "status_code"],
  buckets: [10, 25, 50, 100, 200, 500, 1000, 2000, 5000],
  registers: [register],
});

const httpRequestTotal = new client.Counter({
  name: "http_server_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"],
  registers: [register],
});

const aiCallDuration = new client.Histogram({
  name: "ai_call_duration",
  help: "Duration of AI calls in milliseconds",
  labelNames: ["provider", "model", "operation", "status"],
  buckets: [50, 100, 250, 500, 1000, 2000, 5000, 10000, 30000],
  registers: [register],
});

const aiCallTotal = new client.Counter({
  name: "ai_call_total",
  help: "Total number of AI calls",
  labelNames: ["provider", "model", "operation", "status"],
  registers: [register],
});

const aiTokensTotal = new client.Counter({
  name: "ai_tokens_total",
  help: "Total tokens used in AI calls",
  labelNames: ["provider", "model", "operation", "type"],
  registers: [register],
});

const aiCostUsdTotal = new client.Counter({
  name: "llm_usage_cost_usd_total",
  help: "Total estimated cost of AI calls in USD",
  labelNames: ["provider", "model", "operation"],
  registers: [register],
});

const ragConfidenceTierTotal = new client.Counter({
  name: "rag_confidence_tier_total",
  help: "Total RAG responses by confidence tier",
  labelNames: ["tier"],
  registers: [register],
});

const webhookSignatureFailures = new client.Counter({
  name: "webhook_signature_failures_total",
  help: "Total webhook signature verification failures",
  labelNames: ["provider"],
  registers: [register],
});

const csrfValidationFailures = new client.Counter({
  name: "csrf_validation_failures_total",
  help: "Total CSRF validation failures",
  registers: [register],
});

const rateLimitExceeded = new client.Counter({
  name: "rate_limit_exceeded_total",
  help: "Total rate limit exceeded events",
  labelNames: ["limiter"],
  registers: [register],
});

const queueWaitingJobs = new client.Gauge({
  name: "queue_waiting_jobs",
  help: "Number of jobs waiting in queue",
  labelNames: ["queue"],
  registers: [register],
});

const queueActiveJobs = new client.Gauge({
  name: "queue_active_jobs",
  help: "Number of active jobs in queue",
  labelNames: ["queue"],
  registers: [register],
});

const activeWorkspaces = new client.Gauge({
  name: "active_workspaces_total",
  help: "Total number of active workspaces",
  registers: [register],
});

const workspacesByPlan = new client.Gauge({
  name: "workspaces_by_plan",
  help: "Workspaces count by plan",
  labelNames: ["plan"],
  registers: [register],
});

/**
 * Express middleware to record HTTP metrics
 */
export function metricsMiddleware(req, res, next) {
  const startTime = Date.now();
  
  // Capture original end function
  const originalEnd = res.end;
  
  res.end = function (chunk, encoding) {
    const duration = Date.now() - startTime;
    const route = req.route?.path || req.path || "unknown";
    const method = req.method;
    const statusCode = res.statusCode;
    
    // Record metrics
    httpRequestDuration.observe({ method, route, status_code: String(statusCode) }, duration);
    httpRequestTotal.inc({ method, route, status_code: String(statusCode) });
    
    // Call original end
    return originalEnd.call(this, chunk, encoding);
  };
  
  next();
}

/**
 * Expose metrics endpoint
 */
export async function metricsEndpoint(req, res) {
  try {
    res.set("Content-Type", register.contentType);
    const metrics = await register.metrics();
    res.send(metrics);
  } catch (err) {
    logger.error({ error: err.message }, "[Metrics] Failed to generate metrics");
    res.status(500).send("Failed to generate metrics");
  }
}

/**
 * Record AI call metrics
 */
export function recordAiCall(metrics) {
  const { provider, model, operation, success, status, durationMs } = metrics;
  
  const labels = {
    provider: provider || "unknown",
    model: model || "unknown",
    operation: operation || "chat_completion",
    status: success ? "success" : (status || "error"),
  };
  
  if (durationMs) {
    aiCallDuration.observe(labels, durationMs);
  }
  
  aiCallTotal.inc(labels);
}

/**
 * Record AI token usage
 */
export function recordAiTokens(provider, model, operation, promptTokens, completionTokens) {
  aiTokensTotal.inc({ provider, model, operation, type: "prompt" }, promptTokens);
  aiTokensTotal.inc({ provider, model, operation, type: "completion" }, completionTokens);
}

/**
 * Record AI cost
 */
export function recordAiCost(provider, model, operation, costUsd) {
  aiCostUsdTotal.inc({ provider, model, operation }, costUsd);
}

/**
 * Record RAG confidence tier
 */
export function recordRagConfidenceTier(tier) {
  ragConfidenceTierTotal.inc({ tier });
}

/**
 * Record webhook signature failure
 */
export function recordWebhookSignatureFailure(provider) {
  webhookSignatureFailures.inc({ provider });
}

/**
 * Record CSRF validation failure
 */
export function recordCsrfFailure() {
  csrfValidationFailures.inc();
}

/**
 * Record rate limit exceeded
 */
export function recordRateLimitExceeded(limiter) {
  rateLimitExceeded.inc({ limiter });
}

/**
 * Update queue metrics
 */
export function updateQueueMetrics(queueName, waiting, active) {
  queueWaitingJobs.set({ queue: queueName }, waiting);
  queueActiveJobs.set({ queue: queueName }, active);
}

/**
 * Update workspace metrics
 */
export function updateWorkspaceMetrics(activeTotal, byPlan) {
  activeWorkspaces.set(activeTotal);
  for (const [plan, count] of Object.entries(byPlan)) {
    workspacesByPlan.set({ plan }, count);
  }
}

export { register };

export default {
  metricsMiddleware,
  metricsEndpoint,
  recordAiCall,
  recordAiTokens,
  recordAiCost,
  recordRagConfidenceTier,
  recordWebhookSignatureFailure,
  recordCsrfFailure,
  recordRateLimitExceeded,
  updateQueueMetrics,
  updateWorkspaceMetrics,
};