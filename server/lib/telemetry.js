// =============================================================================
// OpenTelemetry Setup — Distributed Tracing & Metrics
// server/lib/telemetry.js
// =============================================================================

import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-grpc";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-grpc";
import { PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { Resource } from "@opentelemetry/resources";
import { SemanticResourceAttributes } from "@opentelemetry/semantic-conventions";
import { logger } from "./logger.js";

let sdk = null;

/**
 * Initialize OpenTelemetry SDK
 * Call this early in your application startup (e.g., in index.js before other imports)
 */
export function initTelemetry() {
  if (sdk) {
    logger.warn("[Telemetry] Already initialized");
    return sdk;
  }

  const serviceName = process.env.OTEL_SERVICE_NAME || "poset-api";
  const environment = process.env.NODE_ENV || "development";
  const otlpEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "http://localhost:4317";
  const otlpHeaders = process.env.OTEL_EXPORTER_OTLP_HEADERS || "";

  // Parse headers
  const headers = {};
  if (otlpHeaders) {
    otlpHeaders.split(",").forEach(h => {
      const [key, value] = h.split("=");
      if (key && value) headers[key.trim()] = value.trim();
    });
  }

  // Resource identification
  const resource = new Resource({
    [SemanticResourceAttributes.SERVICE_NAME]: serviceName,
    [SemanticResourceAttributes.SERVICE_VERSION]: process.env.npm_package_version || "1.0.0",
    [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: environment,
    [SemanticResourceAttributes.CLOUD_PROVIDER]: "oracle",
    [SemanticResourceAttributes.CLOUD_REGION]: process.env.ORACLE_REGION || "unknown",
  });

  // Trace exporter
  const traceExporter = new OTLPTraceExporter({
    url: `${otlpEndpoint}/v1/traces`,
    headers,
  });

  // Metrics exporter
  const metricExporter = new OTLPMetricExporter({
    url: `${otlpEndpoint}/v1/metrics`,
    headers,
  });

  const metricReader = new PeriodicExportingMetricReader({
    exporter: metricExporter,
    exportIntervalMillis: 30000, // Export every 30 seconds
  });

  // Configure SDK
  sdk = new NodeSDK({
    resource,
    traceExporter,
    metricReader,
    instrumentations: [
      getNodeAutoInstrumentations({
        // Disable noisy instrumentations
        "@opentelemetry/instrumentation-fs": { enabled: false },
        "@opentelemetry/instrumentation-dns": { enabled: false },
        // Configure specific instrumentations
        "@opentelemetry/instrumentation-express": {
          enabled: true,
          requestHook: (span, req) => {
            // Add custom attributes
            if (req.user) {
              span.setAttribute("enduser.id", req.user.id);
            }
            if (req.workspaceId) {
              span.setAttribute("workspace.id", req.workspaceId);
            }
          },
        },
        "@opentelemetry/instrumentation-http": {
          enabled: true,
          requestHook: (span, request) => {
            span.setAttribute("http.request.body.size", request.headers?.["content-length"] || 0);
          },
        },
        "@opentelemetry/instrumentation-pg": {
          enabled: true,
          enhancedDatabaseReporting: true,
        },
        "@opentelemetry/instrumentation-redis": {
          enabled: true,
        },
      }),
    ],
  });

  // Start SDK
  try {
    sdk.start();
    logger.info({ serviceName, environment, otlpEndpoint }, "[Telemetry] OpenTelemetry initialized");
    
    // Graceful shutdown
    process.on("SIGTERM", () => {
      shutdownTelemetry();
    });
    
    return sdk;
  } catch (err) {
    logger.error({ error: err.message }, "[Telemetry] Failed to initialize");
    throw err;
  }
}

/**
 * Get tracer for manual instrumentation
 */
export function getTracer(name) {
  if (!sdk) {
    logger.warn("[Telemetry] Tracer requested before initTelemetry()");
    return {
      startActiveSpan: (name, fn) => fn({ end: () => {}, setAttribute: () => {}, recordException: () => {} }),
    };
  }
  return sdk.getTracerProvider().getTracer(name);
}

/**
 * Get meter for custom metrics
 */
export function getMeter(name) {
  if (!sdk) {
    logger.warn("[Telemetry] Meter requested before initTelemetry()");
    return {
      createCounter: () => ({ add: () => {} }),
      createHistogram: () => ({ record: () => {} }),
      createUpDownCounter: () => ({ add: () => {} }),
    };
  }
  return sdk.getMeterProvider().getMeter(name);
}

/**
 * Shutdown telemetry gracefully
 */
export async function shutdownTelemetry() {
  if (sdk) {
    try {
      await sdk.shutdown();
      logger.info("[Telemetry] OpenTelemetry shut down gracefully");
    } catch (err) {
      logger.error({ error: err.message }, "[Telemetry] Error during shutdown");
    }
  }
}

/**
 * Custom span attributes for business logic
 */
export const SpanAttributes = {
  // Business attributes
  WORKSPACE_ID: "workspace.id",
  USER_ID: "enduser.id",
  BOT_ID: "bot.id",
  CONVERSATION_ID: "conversation.id",
  PLAN: "workspace.plan",
  
  // AI attributes
  AI_MODEL: "ai.model",
  AI_PROVIDER: "ai.provider",
  AI_OPERATION: "ai.operation",
  AI_CONFIDENCE_TIER: "ai.confidence_tier",
  AI_TOKENS_PROMPT: "ai.tokens.prompt",
  AI_TOKENS_COMPLETION: "ai.tokens.completion",
  AI_COST_USD: "ai.cost_usd",
  
  // Billing attributes
  BILLING_PLAN: "billing.plan",
  BILLING_CYCLE: "billing.cycle",
  BILLING_AMOUNT: "billing.amount",
  
  // Queue attributes
  QUEUE_NAME: "queue.name",
  JOB_ID: "job.id",
  JOB_ATTEMPT: "job.attempt",
};

/**
 * Create a span with common attributes
 */
export function createBusinessSpan(tracer, name, attributes = {}) {
  return tracer.startActiveSpan(name, {
    attributes: {
      [SpanAttributes.WORKSPACE_ID]: attributes.workspaceId,
      [SpanAttributes.USER_ID]: attributes.userId,
      [SpanAttributes.BOT_ID]: attributes.botId,
      [SpanAttributes.CONVERSATION_ID]: attributes.conversationId,
      [SpanAttributes.PLAN]: attributes.plan,
      ...attributes.custom,
    },
  }, (span) => {
    return span;
  });
}

export default { initTelemetry, getTracer, getMeter, shutdownTelemetry, SpanAttributes, createBusinessSpan };