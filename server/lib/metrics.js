// =============================================================================
// Runtime Metrics (In-Memory)
// =============================================================================

const LATENCY_WINDOW_SIZE = 500;

const state = {
  startedAt: Date.now(),
  http: {
    requestsTotal: 0,
    byMethod: Object.create(null),
    byStatus: Object.create(null),
    byRoute: Object.create(null),
  },
  latencyMs: {
    count: 0,
    sum: 0,
    max: 0,
    recent: [],
  },
  ai: {
    total: 0,
    success: 0,
    failure: 0,
    byProvider: Object.create(null),
    byOperation: Object.create(null),
    byStatus: Object.create(null),
    latency: {
      count: 0,
      sum: 0,
      max: 0,
      recent: [],
    },
  },
  database: {
    total: 0,
    success: 0,
    failure: 0,
    byOperation: Object.create(null),
    latency: {
      count: 0,
      sum: 0,
      max: 0,
      recent: [],
    },
  },
};

function increment(map, key) {
  const normalizedKey = String(key ?? "unknown");
  map[normalizedKey] = (map[normalizedKey] || 0) + 1;
}

function percentile(sortedValues, p) {
  if (!sortedValues.length) {
    return 0;
  }

  const index = Math.ceil((p / 100) * sortedValues.length) - 1;
  const clampedIndex = Math.max(0, Math.min(index, sortedValues.length - 1));
  return sortedValues[clampedIndex];
}

function recordLatency(target, durationMs) {
  const duration = Number.isFinite(durationMs) ? Math.max(0, durationMs) : 0;

  target.count += 1;
  target.sum += duration;
  target.max = Math.max(target.max, duration);
  target.recent.push(duration);

  if (target.recent.length > LATENCY_WINDOW_SIZE) {
    target.recent.shift();
  }
}

export function recordHttpRequest({ method, path, statusCode, durationMs }) {
  state.http.requestsTotal += 1;
  increment(state.http.byMethod, method || "UNKNOWN");
  increment(state.http.byStatus, statusCode ?? "unknown");
  increment(state.http.byRoute, path || "unknown");

  recordLatency(state.latencyMs, durationMs);
}

export function recordAiCall({ provider, operation, success, status, durationMs }) {
  state.ai.total += 1;
  if (success) {
    state.ai.success += 1;
  } else {
    state.ai.failure += 1;
  }

  increment(state.ai.byProvider, provider || "unknown");
  increment(state.ai.byOperation, operation || "unknown");
  increment(state.ai.byStatus, status || "unknown");
  recordLatency(state.ai.latency, durationMs);
}

export function recordDatabaseOperation({ operation, success, durationMs }) {
  state.database.total += 1;
  if (success) {
    state.database.success += 1;
  } else {
    state.database.failure += 1;
  }

  increment(state.database.byOperation, operation || "unknown");
  recordLatency(state.database.latency, durationMs);
}

export function getMetricsSnapshot() {
  const recentSorted = [...state.latencyMs.recent].sort((a, b) => a - b);
  const aiRecentSorted = [...state.ai.latency.recent].sort((a, b) => a - b);
  const dbRecentSorted = [...state.database.latency.recent].sort((a, b) => a - b);

  const avgLatency = state.latencyMs.count > 0
    ? Number((state.latencyMs.sum / state.latencyMs.count).toFixed(2))
    : 0;
  const avgAiLatency = state.ai.latency.count > 0
    ? Number((state.ai.latency.sum / state.ai.latency.count).toFixed(2))
    : 0;
  const avgDbLatency = state.database.latency.count > 0
    ? Number((state.database.latency.sum / state.database.latency.count).toFixed(2))
    : 0;

  return {
    uptime_seconds: Math.floor((Date.now() - state.startedAt) / 1000),
    http: {
      requests_total: state.http.requestsTotal,
      by_method: state.http.byMethod,
      by_status: state.http.byStatus,
      by_route: state.http.byRoute,
    },
    latency_ms: {
      avg: avgLatency,
      max: state.latencyMs.max,
      p50: percentile(recentSorted, 50),
      p95: percentile(recentSorted, 95),
      p99: percentile(recentSorted, 99),
      sample_size: recentSorted.length,
    },
    ai: {
      total: state.ai.total,
      success: state.ai.success,
      failure: state.ai.failure,
      by_provider: state.ai.byProvider,
      by_operation: state.ai.byOperation,
      by_status: state.ai.byStatus,
      latency_ms: {
        avg: avgAiLatency,
        max: state.ai.latency.max,
        p50: percentile(aiRecentSorted, 50),
        p95: percentile(aiRecentSorted, 95),
        p99: percentile(aiRecentSorted, 99),
        sample_size: aiRecentSorted.length,
      },
    },
    database: {
      total: state.database.total,
      success: state.database.success,
      failure: state.database.failure,
      by_operation: state.database.byOperation,
      latency_ms: {
        avg: avgDbLatency,
        max: state.database.latency.max,
        p50: percentile(dbRecentSorted, 50),
        p95: percentile(dbRecentSorted, 95),
        p99: percentile(dbRecentSorted, 99),
        sample_size: dbRecentSorted.length,
      },
    },
  };
}
