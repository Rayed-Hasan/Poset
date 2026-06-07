import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const originalRedisUrl = process.env.REDIS_URL;
process.env.REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

import redis, {
  cacheFetch,
  invalidateCache,
  invalidateCachePattern,
  cacheEmbedding,
  getCachedEmbedding,
  cacheWorkspaceData,
  getCachedWorkspaceData,
  invalidateWorkspaceCache,
  cacheDashboardStats,
  getCachedDashboardStats,
  CACHE_PREFIXES,
} from "../../../lib/cache.js";

afterAll(() => {
  process.env.REDIS_URL = originalRedisUrl;
});

async function clearKeys(keys) {
  if (!redis?.del) return;
  await redis.del(...keys);
}

describe("cache helpers", () => {
  const keySet = [
    "cache:test:1",
    "cache:test:null",
    `${CACHE_PREFIXES.embedding}hash-1`,
    `${CACHE_PREFIXES.workspaceData}ws-1:config`,
    `${CACHE_PREFIXES.workspaceData}ws-1:settings`,
    `${CACHE_PREFIXES.dashboardStats}ws-1:7d`,
  ];

  beforeEach(async () => {
    await clearKeys(keySet);
  });

  it("cacheFetch caches resolved values", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: true });

    const first = await cacheFetch("cache:test:1", 60, fetchFn);
    const second = await cacheFetch("cache:test:1", 60, fetchFn);

    expect(first).toEqual({ ok: true });
    expect(second).toEqual({ ok: true });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("cacheFetch skips caching null values", async () => {
    const fetchFn = vi.fn().mockResolvedValue(null);

    const first = await cacheFetch("cache:test:null", 60, fetchFn);
    const second = await cacheFetch("cache:test:null", 60, fetchFn);

    expect(first).toBeNull();
    expect(second).toBeNull();
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("stores and retrieves embeddings", async () => {
    const vector = [0.1, 0.2, 0.3];
    await cacheEmbedding("hash-1", vector);

    const cached = await getCachedEmbedding("hash-1");
    expect(cached).toEqual(vector);
  });

  it("invalidates cache keys and patterns", async () => {
    const key = `${CACHE_PREFIXES.workspaceData}ws-1:settings`;
    await cacheWorkspaceData("ws-1", "settings", { enabled: true });

    await invalidateCache(key);
    expect(await getCachedWorkspaceData("ws-1", "settings")).toBeNull();

    await cacheWorkspaceData("ws-1", "settings", { enabled: true });
    redis.scan = vi.fn().mockResolvedValueOnce(["0", [key]]);

    await invalidateCachePattern(`${CACHE_PREFIXES.workspaceData}ws-1:*`);
    expect(await getCachedWorkspaceData("ws-1", "settings")).toBeNull();
  });

  it("invalidates workspace cache for data and dashboard stats", async () => {
    await cacheWorkspaceData("ws-1", "config", { theme: "light" });
    await cacheDashboardStats("ws-1", "7d", { total: 5 });

    const dataKey = `${CACHE_PREFIXES.workspaceData}ws-1:config`;
    const statsKey = `${CACHE_PREFIXES.dashboardStats}ws-1:7d`;

    redis.scan = vi
      .fn()
      .mockResolvedValueOnce(["0", [dataKey]])
      .mockResolvedValueOnce(["0", [statsKey]]);

    await invalidateWorkspaceCache("ws-1");

    expect(await getCachedWorkspaceData("ws-1", "config")).toBeNull();
    expect(await getCachedDashboardStats("ws-1", "7d")).toBeNull();
  });
});
