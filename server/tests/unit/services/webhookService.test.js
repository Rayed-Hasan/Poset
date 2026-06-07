import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../workers/queue.js", () => ({
  webhookQueue: {
    add: vi.fn().mockResolvedValue({ id: "job-1" }),
  },
}));

import { webhookQueue } from "../../../workers/queue.js";
import { supabaseAdmin } from "../../../supabaseClient.js";
import { emitWebhookEvent } from "../../../services/webhookService.js";

function subscriptionResult(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    contains: vi.fn().mockResolvedValue(result),
  };
}

function deliveryChain(result) {
  return {
    insert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

describe("webhookService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns early when no subscriptions are active", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      subscriptionResult({ data: [], error: null })
    );

    await emitWebhookEvent("ws-1", "lead_scored", { lead_id: "lead-1" });

    expect(webhookQueue.add).not.toHaveBeenCalled();
  });

  it("creates deliveries and enqueues webhook jobs", async () => {
    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(
        subscriptionResult({
          data: [
            {
              id: "sub-1",
              url: "https://example.com/hook",
              secret: "secret",
            },
          ],
          error: null,
        })
      )
      .mockReturnValueOnce(
        deliveryChain({ data: { id: "del-1" }, error: null })
      );

    await emitWebhookEvent("ws-1", "lead_scored", { lead_id: "lead-1" });

    expect(webhookQueue.add).toHaveBeenCalledTimes(1);
  });
});
