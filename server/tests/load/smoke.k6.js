import http from "k6/http";
import { check, sleep } from "k6";

const base = __ENV.K6_BASE_URL || "http://localhost:5000";

export const options = {
  stages: [
    { duration: "15s", target: 50 },   // ramp up to 50 VUs
    { duration: "30s", target: 100 },   // ramp up to 100 VUs
    { duration: "30s", target: 100 },   // sustain 100 VUs
    { duration: "15s", target: 0 },     // ramp down
  ],
  thresholds: {
    http_req_failed: ["rate<0.10"],            // error rate < 10%
    http_req_duration: ["p(50)<200", "p(95)<500", "p(99)<1000"],
  },
};

export default function () {
  const healthRes = http.get(`${base}/health/live`);
  check(healthRes, {
    "live status 200": (r) => r.status === 200,
    "live p95 < 500ms": (r) => r.timings.duration < 500,
  });

  const rootRes = http.get(`${base}/health`);
  check(rootRes, {
    "health status 200": (r) => r.status === 200,
    "health has status field": (r) => {
      try { return r.json().status === "ok"; } catch { return false; }
    },
  });

  const metricsRes = http.get(`${base}/health/metrics`);
  check(metricsRes, {
    "metrics status 200": (r) => r.status === 200,
    "metrics has latency_ms": (r) => {
      try { return r.json().metrics.latency_ms !== undefined; } catch { return false; }
    },
  });

  sleep(0.3);
}