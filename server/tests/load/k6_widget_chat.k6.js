import http from "k6/http";
import { check, sleep } from "k6";

const base = __ENV.K6_BASE_URL || "http://localhost:5000";
const botApiKey = __ENV.K6_BOT_API_KEY;

export const options = {
  vus: 100,
  duration: "1m",
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<2000"], // AI pipeline can be slow
  },
};

export default function () {
  const payload = JSON.stringify({
    message: "Hello, I need help with my account",
    visitor_id: `k6-visitor-${__VU}`,
  });

  const params = {
    headers: {
      "Content-Type": "application/json",
      "x-bot-api-key": botApiKey,
    },
  };

  const res = http.post(`${base}/api/v1/message`, payload, params);
  
  check(res, {
    "status 200": (r) => r.status === 200,
    "has response": (r) => r.json().response !== undefined,
  });

  sleep(2);
}
