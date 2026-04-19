import crypto from "crypto";

const DEFAULT_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_SIZE = 5000;

const processedWebhooks = new Map();

function purgeExpired(now = Date.now()) {
  for (const [key, expiresAt] of processedWebhooks.entries()) {
    if (expiresAt <= now) {
      processedWebhooks.delete(key);
    }
  }
}

export function buildWebhookDedupKey({
  provider,
  accountId,
  messageId,
  senderId,
  timestamp,
  payload,
}) {
  if (messageId) {
    return `${provider}:${accountId}:${messageId}`;
  }

  const fallback = JSON.stringify({
    provider,
    accountId,
    senderId,
    timestamp,
    payload,
  });

  const digest = crypto.createHash("sha256").update(fallback).digest("hex");
  return `${provider}:${accountId}:${digest}`;
}

export function isDuplicateWebhook(key, { ttlMs = DEFAULT_TTL_MS, now = Date.now() } = {}) {
  purgeExpired(now);

  const existingExpiry = processedWebhooks.get(key);
  if (existingExpiry && existingExpiry > now) {
    return true;
  }

  processedWebhooks.set(key, now + ttlMs);

  if (processedWebhooks.size > MAX_CACHE_SIZE) {
    purgeExpired(now);
  }

  return false;
}

export function resetWebhookDedupStore() {
  processedWebhooks.clear();
}
