import http from "k6/http";
import { check, sleep } from "k6";

const base = __ENV.K6_BASE_URL || "http://localhost:5000";
const token = __ENV.K6_AUTH_TOKEN;
const workspaceId = __ENV.K6_WORKSPACE_ID;

export const options = {
  vus: 50,
  duration: "1m",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<800", "p(99)<1500"],
  },
};

export default function () {
  const params = {
    headers: {
      "Authorization": `Bearer ${token}`,
      "x-workspace-id": workspaceId,
    },
  };

  const res = http.get(`${base}/api/v1/dashboard/stats?range_days=30`, params);
  
  check(res, {
    "status 200": (r) => r.status === 200,
    "has kpis": (r) => r.json().data && r.json().data.kpis !== undefined,
  });

  sleep(1);
}
