import Redis from 'ioredis';
import { logger } from './logger.js';

const redisUrl = process.env.REDIS_URL;
let redis = null;

if (redisUrl) {
    try {
        redis = new Redis(redisUrl, {
            maxRetriesPerRequest: 3,
            retryStrategy: (times) => Math.min(times * 50, 2000),
        });
        redis.on('error', (err) => logger.error({ err }, 'Redis cache error'));
    } catch (err) {
        logger.error({ err }, 'Failed to initialize Redis cache');
    }
}

// =============================================================================
// Cache Key Prefixes
// =============================================================================

const CACHE_PREFIXES = {
    workspace: 'ws:',
    workspaceData: 'ws-data:',
    embedding: 'emb:',
    ragContext: 'rag:',
    botConfig: 'bot:',
    dashboardStats: 'dash-stats:',
};

// =============================================================================
// Core Cache Operations
// =============================================================================

/**
 * cacheFetch — Simple Redis-backed cache with TTL.
 * 
 * @param {string} key - Cache key.
 * @param {number} ttlSeconds - TTL in seconds.
 * @param {function} fetchFn - Function to fetch data if cache miss.
 */
export async function cacheFetch(key, ttlSeconds, fetchFn) {
    if (!redis) return await fetchFn();

    try {
        const cached = await redis.get(key);
        if (cached) {
            return JSON.parse(cached);
        }

        const fresh = await fetchFn();
        if (fresh !== undefined && fresh !== null) {
            await redis.set(key, JSON.stringify(fresh), 'EX', ttlSeconds);
        }
        return fresh;
    } catch (err) {
        logger.error({ err, key }, 'Cache fetch failed, falling back to fresh fetch');
        return await fetchFn();
    }
}

/**
 * invalidateCache — Deletes a cache key.
 * 
 * @param {string} key - Cache key.
 */
export async function invalidateCache(key) {
    if (!redis) return;
    try {
        await redis.del(key);
    } catch (err) {
        logger.error({ err, key }, 'Cache invalidation failed');
    }
}

/**
 * invalidateCachePattern — Deletes all cache keys matching a glob pattern.
 * Uses SCAN to avoid blocking Redis with KEYS command.
 * 
 * @param {string} pattern - Glob pattern (e.g., "ws:*", "emb:workspace123:*").
 */
export async function invalidateCachePattern(pattern) {
    if (!redis) return;
    try {
        let cursor = '0';
        do {
            const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
            cursor = nextCursor;
            if (keys.length > 0) {
                await redis.del(...keys);
            }
        } while (cursor !== '0');
    } catch (err) {
        logger.error({ err, pattern }, 'Cache pattern invalidation failed');
    }
}

// =============================================================================
// RAG Embedding Cache
// =============================================================================

/**
 * cacheEmbedding — Cache a computed embedding vector for a text hash.
 * TTL: 24 hours (embeddings rarely change for the same text).
 * 
 * @param {string} textHash - SHA-256 hash of the text.
 * @param {number[]} embedding - The embedding vector.
 */
export async function cacheEmbedding(textHash, embedding) {
    if (!redis) return;
    const key = `${CACHE_PREFIXES.embedding}${textHash}`;
    try {
        await redis.set(key, JSON.stringify(embedding), 'EX', 86400); // 24h
    } catch (err) {
        logger.error({ err, key }, 'Failed to cache embedding');
    }
}

/**
 * getCachedEmbedding — Retrieve a cached embedding vector.
 * 
 * @param {string} textHash - SHA-256 hash of the text.
 * @returns {Promise<number[]|null>} The cached embedding or null.
 */
export async function getCachedEmbedding(textHash) {
    if (!redis) return null;
    const key = `${CACHE_PREFIXES.embedding}${textHash}`;
    try {
        const cached = await redis.get(key);
        return cached ? JSON.parse(cached) : null;
    } catch (err) {
        logger.error({ err, key }, 'Failed to get cached embedding');
        return null;
    }
}

// =============================================================================
// Workspace Data Cache
// =============================================================================

/**
 * cacheWorkspaceData — Cache workspace configuration/settings.
 * TTL: 5 minutes.
 * 
 * @param {string} workspaceId - Workspace UUID.
 * @param {string} dataType - Type of data (e.g., "config", "members", "settings").
 * @param {object} data - The data to cache.
 */
export async function cacheWorkspaceData(workspaceId, dataType, data) {
    if (!redis) return;
    const key = `${CACHE_PREFIXES.workspaceData}${workspaceId}:${dataType}`;
    try {
        await redis.set(key, JSON.stringify(data), 'EX', 300); // 5 min
    } catch (err) {
        logger.error({ err, key }, 'Failed to cache workspace data');
    }
}

/**
 * getCachedWorkspaceData — Retrieve cached workspace data.
 * 
 * @param {string} workspaceId - Workspace UUID.
 * @param {string} dataType - Type of data.
 * @returns {Promise<object|null>} The cached data or null.
 */
export async function getCachedWorkspaceData(workspaceId, dataType) {
    if (!redis) return null;
    const key = `${CACHE_PREFIXES.workspaceData}${workspaceId}:${dataType}`;
    try {
        const cached = await redis.get(key);
        return cached ? JSON.parse(cached) : null;
    } catch (err) {
        logger.error({ err, key }, 'Failed to get cached workspace data');
        return null;
    }
}

/**
 * invalidateWorkspaceCache — Clear all cached data for a workspace.
 * Call this when workspace settings, members, or config change.
 * 
 * @param {string} workspaceId - Workspace UUID.
 */
export async function invalidateWorkspaceCache(workspaceId) {
    if (!redis) return;
    await invalidateCachePattern(`${CACHE_PREFIXES.workspaceData}${workspaceId}:*`);
    await invalidateCachePattern(`${CACHE_PREFIXES.dashboardStats}${workspaceId}:*`);
}

// =============================================================================
// Dashboard Stats Cache
// =============================================================================

/**
 * cacheDashboardStats — Cache dashboard statistics.
 * TTL: 2 minutes (dashboard data refreshes frequently).
 * 
 * @param {string} workspaceId - Workspace UUID.
 * @param {string} rangeKey - Range identifier (e.g., "7d", "30d").
 * @param {object} stats - The stats data.
 */
export async function cacheDashboardStats(workspaceId, rangeKey, stats) {
    if (!redis) return;
    const key = `${CACHE_PREFIXES.dashboardStats}${workspaceId}:${rangeKey}`;
    try {
        await redis.set(key, JSON.stringify(stats), 'EX', 120); // 2 min
    } catch (err) {
        logger.error({ err, key }, 'Failed to cache dashboard stats');
    }
}

/**
 * getCachedDashboardStats — Retrieve cached dashboard stats.
 * 
 * @param {string} workspaceId - Workspace UUID.
 * @param {string} rangeKey - Range identifier.
 * @returns {Promise<object|null>} Cached stats or null.
 */
export async function getCachedDashboardStats(workspaceId, rangeKey) {
    if (!redis) return null;
    const key = `${CACHE_PREFIXES.dashboardStats}${workspaceId}:${rangeKey}`;
    try {
        const cached = await redis.get(key);
        return cached ? JSON.parse(cached) : null;
    } catch (err) {
        logger.error({ err, key }, 'Failed to get cached dashboard stats');
        return null;
    }
}

export { CACHE_PREFIXES };
export default redis;
