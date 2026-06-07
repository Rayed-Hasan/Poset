import { beforeEach, describe, expect, it } from "vitest";

import {
  buildWebhookDedupKey,
  isDuplicateWebhook,
  resetWebhookDedupStore,
} from "../../../lib/webhookDedup.js";

describe("webhookDedup", () => {
  beforeEach(() => {
    resetWebhookDedupStore();
  });

  it("uses provider/account/message id key when message id exists", () => {
    const key = buildWebhookDedupKey({
      provider: "whatsapp",
      accountId: "acct-1",
      messageId: "wamid.123",
      senderId: "user-1",
      timestamp: "1700000000",
      payload: { any: "thing" },
    });

    expect(key).toBe("whatsapp:acct-1:wamid.123");
  });

  it("builds deterministic hash key when message id is missing", () => {
    const params = {
      provider: "instagram",
      accountId: "acct-2",
      senderId: "sender-1",
      timestamp: "1700000001",
      payload: { text: "hello" },
    };

    const first = buildWebhookDedupKey(params);
    const second = buildWebhookDedupKey(params);

    expect(first).toBe(second);
    expect(first.startsWith("instagram:acct-2:")).toBe(true);
  });

  it("detects duplicate keys within ttl and expires after ttl", async () => {
    const now = 1_000;
    const key = "whatsapp:acct-1:wamid.dup";

    expect(await isDuplicateWebhook(key, { now, ttlMs: 100 })).toBe(false);
    expect(await isDuplicateWebhook(key, { now: now + 50, ttlMs: 100 })).toBe(true);
    await resetWebhookDedupStore();
    expect(await isDuplicateWebhook(key, { now: now + 101, ttlMs: 100 })).toBe(false);
  });

  it("reset clears processed keys", async () => {
    const key = "whatsapp:acct-1:wamid.reset";

    expect(await isDuplicateWebhook(key)).toBe(false);
    expect(await isDuplicateWebhook(key)).toBe(true);

    await resetWebhookDedupStore();

    expect(await isDuplicateWebhook(key)).toBe(false);
  });

  it("uses redis-backed dedup when available", async () => {
    const key = "whatsapp:acct-1:wamid.redis";

    await resetWebhookDedupStore();

    expect(await isDuplicateWebhook(key)).toBe(false);
    expect(await isDuplicateWebhook(key)).toBe(true);

    await resetWebhookDedupStore();
    expect(await isDuplicateWebhook(key)).toBe(false);
  });
});
