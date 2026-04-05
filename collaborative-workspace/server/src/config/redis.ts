import Redis from 'ioredis';
import { env } from './env';

let redisClient: Redis | null = null;
let redisPub: Redis | null = null;
let redisSub: Redis | null = null;

export function getRedisClient(): Redis {
  if (!redisClient) {
    redisClient = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      lazyConnect: true,
    });

    redisClient.on('connect', () => console.log('✅ Redis connected'));
    redisClient.on('error', (err) => console.error('Redis error:', err));
  }
  return redisClient;
}

export function getRedisPub(): Redis {
  if (!redisPub) {
    redisPub = new Redis(env.REDIS_URL, { lazyConnect: true });
  }
  return redisPub;
}

export function getRedisSub(): Redis {
  if (!redisSub) {
    redisSub = new Redis(env.REDIS_URL, { lazyConnect: true });
  }
  return redisSub;
}

export async function connectRedis(): Promise<void> {
  try {
    const client = getRedisClient();
    await client.connect();
    console.log('✅ Redis client ready');
  } catch (error) {
    console.error('❌ Redis connection failed:', error);
    // Redis is non-critical for basic functionality - continue but warn
    console.warn('⚠️ App will run without Redis (no pub/sub scaling or caching)');
  }
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) await redisClient.quit();
  if (redisPub) await redisPub.quit();
  if (redisSub) await redisSub.quit();
}
