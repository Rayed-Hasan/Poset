import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockNext, createMockRequest, createMockResponse } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";
import { AppError } from "../../../middleware/errorHandler.js";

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

vi.mock("../../../services/webhooks/inboundIngressQueue.js", () => ({
  enqueueInboundWebhookIngress: vi.fn(),
}));

vi.mock("../../../workers/queue.js", () => ({
  inboundWebhookIngressQueue: {
    add: vi.fn(),
  },
}));

import router from "../../../routes/webhooks.js";
import { enqueueInboundWebhookIngress } from "../../../services/webhooks/inboundIngressQueue.js";

function signPayload(secret, payload) {
  const body = JSON.stringify(payload);
  return `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
}

describe("webhooks route ingress queue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.WHATSAPP_WEBHOOK_SECRET = "wa-test-secret";
    process.env.INSTAGRAM_WEBHOOK_SECRET = "ig-test-secret";
  });

  it("queues webhook payloads for ingress processing", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp");

    const payload = { entry: [{ id: "1" }] };
    vi.mocked(enqueueInboundWebhookIngress).mockResolvedValue({ 
      accepted: true, 
      duplicate: false, 
      queueJobId: "ingress-job-1" 
    });

    const req = createMockRequest({
      body: payload,
      rawBody: Buffer.from(JSON.stringify(payload)),
      headers: {
        "x-hub-signature-256": signPayload(process.env.WHATSAPP_WEBHOOK_SECRET, payload),
      },
      id: "test-request-id",
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(enqueueInboundWebhookIngress).toHaveBeenCalledWith({
      provider: "whatsapp",
      payload,
      requestId: "test-request-id",
      source: "provider",
    });
    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, accepted: true })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("handles webhook ingress queue failures", async () => {
    const handler = getRouteHandler(router, "post", "/whatsapp");

    const payload = { entry: [{ id: "1" }] };
    const error = new AppError("Inbound webhook queue unavailable.", 503, "INGRESS_QUEUE_UNAVAILABLE");
    
    vi.mocked(enqueueInboundWebhookIngress).mockRejectedValue(error);

    const req = createMockRequest({
      body: payload,
      rawBody: Buffer.from(JSON.stringify(payload)),
      headers: {
        "x-hub-signature-256": signPayload(process.env.WHATSAPP_WEBHOOK_SECRET, payload),
      },
      id: "test-request-id",
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(enqueueInboundWebhookIngress).toHaveBeenCalledWith({
      provider: "whatsapp",
      payload,
      requestId: "test-request-id",
      source: "provider",
    });
    expect(next).toHaveBeenCalledWith(error);
  });

  it("queues Instagram webhook payloads for ingress processing", async () => {
    const handler = getRouteHandler(router, "post", "/instagram");

    const payload = { entry: [{ id: "2" }] };
    vi.mocked(enqueueInboundWebhookIngress).mockResolvedValue({ 
      accepted: true, 
      duplicate: false, 
      queueJobId: "ingress-job-2" 
    });

    const req = createMockRequest({
      body: payload,
      rawBody: Buffer.from(JSON.stringify(payload)),
      headers: {
        "x-hub-signature-256": signPayload(process.env.INSTAGRAM_WEBHOOK_SECRET, payload),
      },
      id: "test-request-id",
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(enqueueInboundWebhookIngress).toHaveBeenCalledWith({
      provider: "instagram",
      payload,
      requestId: "test-request-id",
      source: "provider",
    });
    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, accepted: true })
    );
    expect(next).not.toHaveBeenCalled();
  });
});
