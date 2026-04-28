import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockNext, createMockRequest, createMockResponse } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

vi.mock("../../../middleware/rateLimit.js", () => ({
  webhookLimiter: (_req, _res, next) => next(),
}));

vi.mock("../../../supabaseClient.js", () => ({
  supabase: {
    from: vi.fn(),
  },
}));

vi.mock("../../../middleware/usageGuard.js", () => ({
  checkConversationLimit: vi.fn((_req, _res, next) => next()),
}));

vi.mock("../../../lib/webhookDedup.js", () => ({
  buildWebhookDedupKey: vi.fn(() => "dedup-key"),
  isDuplicateWebhook: vi.fn(() => false),
}));

vi.mock("../../../lib/sanitizer.js", () => ({
  containsPromptInjection: vi.fn(() => false),
  sanitizePlainText: vi.fn((value) => value),
}));

vi.mock("../../../services/whatsapp/router.js", () => ({
  routeWebhookToWorkspace: vi.fn(),
  extractWebhookMetadata: vi.fn(),
  findOrCreateConversation: vi.fn(),
}));

vi.mock("../../../services/whatsapp/sender.js", () => ({
  sendWhatsAppMessage: vi.fn(),
  storeOutgoingMessage: vi.fn(),
  isWithin24HourWindow: vi.fn(() => true),
}));

vi.mock("../../../services/whatsapp/optout.js", () => ({
  isOptOutMessage: vi.fn(() => false),
  handleOptOut: vi.fn(),
  shouldIgnoreConversation: vi.fn(() => false),
}));

vi.mock("../../../services/instagram/router.js", () => ({
  routeInstagramWebhookToWorkspace: vi.fn(),
  extractInstagramWebhookMetadata: vi.fn(),
  findOrCreateInstagramConversation: vi.fn(),
}));

vi.mock("../../../services/instagram/sender.js", () => ({
  sendInstagramMessage: vi.fn(),
  storeOutgoingInstagramMessage: vi.fn(),
}));

vi.mock("../../../routes/message.js", () => ({
  runAIPipeline: vi.fn(),
}));

vi.mock("../../../workers/queue.js", () => ({
  inboundWebhookRetryQueue: {
    add: vi.fn(),
  },
}));

import router from "../../../routes/webhooks.js";
import { inboundWebhookRetryQueue } from "../../../workers/queue.js";
import {
  extractInstagramWebhookMetadata,
  routeInstagramWebhookToWorkspace,
} from "../../../services/instagram/router.js";
import { extractWebhookMetadata, routeWebhookToWorkspace } from "../../../services/whatsapp/router.js";

function signPayload(secret, payload) {
  const body = JSON.stringify(payload);
  return `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
}

describe("webhooks route retry fallback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.WHATSAPP_WEBHOOK_SECRET = "wa-test-secret";
    process.env.INSTAGRAM_WEBHOOK_SECRET = "ig-test-secret";
  });

  it("queues failed WhatsApp webhook payloads for retry", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp");

    const payload = { entry: [{ id: "1" }] };
    vi.mocked(extractWebhookMetadata).mockReturnValue({
      senderId: "wa-sender",
      messageText: "hello",
      phoneNumberId: "phone-1",
      messageId: "wamid-1",
      timestamp: "1700000000",
    });

    vi.mocked(routeWebhookToWorkspace).mockRejectedValue(new Error("temporary db outage"));
    vi.mocked(inboundWebhookRetryQueue.add).mockResolvedValue({ id: "retry-job-1" });

    const req = createMockRequest({
      body: payload,
      rawBody: Buffer.from(JSON.stringify(payload)),
      headers: {
        "x-hub-signature-256": signPayload(process.env.WHATSAPP_WEBHOOK_SECRET, payload),
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(inboundWebhookRetryQueue.add).toHaveBeenCalledWith(
      "incoming-webhook-retry",
      expect.objectContaining({
        provider: "whatsapp",
        payload,
      })
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, message: "Webhook accepted for retry processing" })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("does not queue non-retryable webhook failures", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp");

    const payload = { entry: [{ id: "1" }] };
    const error = new Error("workspace is invalid");
    error.code = "WORKSPACE_NOT_FOUND";

    vi.mocked(extractWebhookMetadata).mockReturnValue({
      senderId: "wa-sender",
      messageText: "hello",
      phoneNumberId: "phone-1",
      messageId: "wamid-1",
      timestamp: "1700000000",
    });
    vi.mocked(routeWebhookToWorkspace).mockRejectedValue(error);

    const req = createMockRequest({
      body: payload,
      rawBody: Buffer.from(JSON.stringify(payload)),
      headers: {
        "x-hub-signature-256": signPayload(process.env.WHATSAPP_WEBHOOK_SECRET, payload),
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(inboundWebhookRetryQueue.add).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(error);
  });

  it("queues failed Instagram webhook payloads for retry", async () => {
    const handler = getRouteHandler(router, "post", "/instagram");

    const payload = { entry: [{ id: "2" }] };
    vi.mocked(extractInstagramWebhookMetadata).mockReturnValue({
      senderId: "ig-sender",
      messageText: "hi",
      instagramBusinessAccountId: "ig-business-1",
      messageId: "igmid-1",
      timestamp: "1700000000",
    });

    vi.mocked(routeInstagramWebhookToWorkspace).mockRejectedValue(new Error("temporary timeout"));
    vi.mocked(inboundWebhookRetryQueue.add).mockResolvedValue({ id: "retry-job-2" });

    const req = createMockRequest({
      body: payload,
      rawBody: Buffer.from(JSON.stringify(payload)),
      headers: {
        "x-hub-signature-256": signPayload(process.env.INSTAGRAM_WEBHOOK_SECRET, payload),
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(inboundWebhookRetryQueue.add).toHaveBeenCalledWith(
      "incoming-webhook-retry",
      expect.objectContaining({
        provider: "instagram",
        payload,
      })
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
  });
});
