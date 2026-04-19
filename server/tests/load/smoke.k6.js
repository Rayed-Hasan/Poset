import http from "k6/http";
import { check, sleep } from "k6";

const base = __ENV.K6_BASE_URL || "http://localhost:5000";

export const options = {
  vus: 10,
  duration: "30s",
  thresholds: {
    http_req_failed: ["rate<0.10"],
    http_req_duration: ["p(95)<500"],
  },
};

export default function () {
  const res = http.get(`${base}/health/live`);
  check(res, { "status 200": (r) => r.status === 200 });
  sleep(0.3);
}