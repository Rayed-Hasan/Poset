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

export default redis;
