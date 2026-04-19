import http from "k6/http";
import { check, sleep } from "k6";
import crypto from "k6/crypto";

const base = __ENV.K6_BASE_URL || "http://localhost:5000";
const metaAppSecret = __ENV.K6_META_APP_SECRET || "test-secret";

export const options = {
  vus: 50,
  duration: "1m",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
  },
};

export default function () {
  const payload = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [{
      id: "wa-biz-id",
      changes: [{
        value: {
          messaging_product: "whatsapp",
          metadata: { display_phone_number: "123456789", phone_number_id: "wa-phone-id" },
          contacts: [{ profile: { name: "K6 Tester" }, wa_id: `k6-user-${__VU}` }],
          messages: [{
            from: `k6-user-${__VU}`,
            id: `k6-msg-${Math.random().toString(36).substring(7)}`,
            timestamp: Math.floor(Date.now() / 1000),
            text: { body: "I am interested in your services" },
            type: "text"
          }]
        },
        field: "messages"
      }]
    }]
  });

  // Generate Meta-style signature
  const signature = "sha256=" + crypto.hmac("sha256", metaAppSecret, payload, "hex");

  const params = {
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": signature,
    },
  };

  const res = http.post(`${base}/api/webhooks/whatsapp`, payload, params);
  
  check(res, {
    "status 200": (r) => r.status === 200,
  });

  sleep(1);
}
