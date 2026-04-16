import * as Sentry from "@sentry/node";
import { logger } from "./logger.js";

let enabled = false;

function parseSampleRate(envVar, fallback) {
  const raw = process.env[envVar];
  if (raw === undefined || raw === "") {
    return fallback;
  }

  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    logger.warn({ envVar, value: raw }, "[sentry] Invalid sample rate; using fallback.");
    return fallback;
  }

  return value;
}

export function initSentry({ environment } = {}) {
  const dsn = process.env.SENTRY_DSN;

  if (!dsn) {
    enabled = false;
    logger.info("[sentry] SENTRY_DSN not set; Sentry is disabled.");
    return false;
  }

  const tracesSampleRate = parseSampleRate("SENTRY_TRACES_SAMPLE_RATE", 0.1);
  const profilesSampleRate = parseSampleRate("SENTRY_PROFILES_SAMPLE_RATE", 0.0);

  Sentry.init({
    dsn,
    environment: environment || process.env.NODE_ENV || "development",
    tracesSampleRate,
    profilesSampleRate,
  });

  enabled = true;
  logger.info({ tracesSampleRate, profilesSampleRate }, "[sentry] Initialized.");
  return true;
}

export function captureException(error, context = {}) {
  if (!enabled) {
    return;
  }

  const normalizedError = error instanceof Error ? error : new Error(String(error));

  Sentry.withScope((scope) => {
    if (context.tags && typeof context.tags === "object") {
      for (const [key, value] of Object.entries(context.tags)) {
        if (value !== undefined && value !== null) {
          scope.setTag(key, String(value));
        }
      }
    }

    if (context.user && typeof context.user === "object") {
      scope.setUser(context.user);
    }

    if (context.extra && typeof context.extra === "object") {
      scope.setExtras(context.extra);
    }

    if (context.level) {
      scope.setLevel(context.level);
    }

    Sentry.captureException(normalizedError);
  });
}

export async function flushSentry(timeoutMs = 2000) {
  if (!enabled) {
    return true;
  }

  try {
    return await Sentry.flush(timeoutMs);
  } catch (err) {
    logger.warn({ error: err.message }, "[sentry] Failed to flush events.");
    return false;
  }
}
