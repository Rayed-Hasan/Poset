// =============================================================================
// Unit Tests — Inbound Webhook Ingress Queue
// server/tests/unit/services/webhooks/inboundIngressQueue.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../../workers/queue.js", () => ({
  inboundWebhookIngressQueue: {
    add: vi.fn(),
  },
}));

import {
  enqueueInboundWebhookIngress,
  buildInboundIngressJobId,
} from "../../../../services/webhooks/inboundIngressQueue.js";
import { inboundWebhookIngressQueue } from "../../../../workers/queue.js";

const samplePayload = {
  object: "whatsapp_business_account",
  entry: [
    {
      changes: [
        {
          value: {
            metadata: { phone_number_id: "phone-123" },
            messages: [{ id: "wamid.123" }],
          },
        },
      ],
    },
  ],
};

describe("enqueueInboundWebhookIngress", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns accepted metadata when queued", async () => {
    vi.mocked(inboundWebhookIngressQueue.add).mockResolvedValueOnce({ id: "job-1" });

    const result = await enqueueInboundWebhookIngress({
      provider: "whatsapp",
      payload: samplePayload,
      requestId: "req-1",
    });

    const expectedJobId = buildInboundIngressJobId({ provider: "whatsapp", payload: samplePayload });

    expect(inboundWebhookIngressQueue.add).toHaveBeenCalledWith(
      "incoming-webhook-ingress",
      expect.objectContaining({
        provider: "whatsapp",
        payload: samplePayload,
        sourceRequestId: "req-1",
      }),
      { jobId: expectedJobId }
    );

    expect(result).toEqual({
      accepted: true,
      duplicate: false,
      queueJobId: "job-1",
    });
  });

  it("returns duplicate true when jobId already exists", async () => {
    vi.mocked(inboundWebhookIngressQueue.add).mockRejectedValueOnce(new Error("JobId already exists"));

    const result = await enqueueInboundWebhookIngress({
      provider: "whatsapp",
      payload: samplePayload,
      requestId: "req-dup",
    });

    const expectedJobId = buildInboundIngressJobId({ provider: "whatsapp", payload: samplePayload });

    expect(result).toEqual({
      accepted: true,
      duplicate: true,
      queueJobId: expectedJobId,
    });
  });

  it("throws AppError when provider or payload is missing", async () => {
    await expect(
      enqueueInboundWebhookIngress({ provider: "", payload: null })
    ).rejects.toMatchObject({ statusCode: 400, code: "INGRESS_PAYLOAD_INVALID" });
  });

  it("throws AppError when queue is unavailable", async () => {
    vi.mocked(inboundWebhookIngressQueue.add).mockRejectedValueOnce(new Error("Redis down"));

    await expect(
      enqueueInboundWebhookIngress({ provider: "whatsapp", payload: samplePayload })
    ).rejects.toMatchObject({ statusCode: 503, code: "INGRESS_QUEUE_UNAVAILABLE" });
  });
});
