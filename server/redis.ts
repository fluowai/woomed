import Redis from "ioredis";
import { logger } from "./logger";

const REDIS_URL = process.env.REDIS_URL || "";

let redisClient: Redis | null = null;
let redisReady = false;

export function getRedisClient(): Redis | null {
  if (!REDIS_URL) return null;
  if (!redisClient) {
    redisClient = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });
    redisClient.on("ready", () => {
      redisReady = true;
      logger.info("Redis connected and ready.");
    });
    redisClient.on("error", (err) => {
      redisReady = false;
      logger.warn("Redis connection error", { meta: { error: err.message } });
    });
    redisClient.on("close", () => {
      redisReady = false;
    });
    redisClient.connect().catch(() => {
      redisReady = false;
    });
  }
  return redisReady ? redisClient : null;
}

export function isRedisAvailable(): boolean {
  return Boolean(REDIS_URL && redisReady && redisClient);
}

export async function cacheGet(key: string): Promise<string | null> {
  const client = getRedisClient();
  if (!client) return null;
  try {
    return await client.get(key);
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  const client = getRedisClient();
  if (!client) return;
  try {
    await client.set(key, value, "EX", ttlSeconds);
  } catch {
    // Graceful degradation when Redis is unavailable
  }
}

export async function cacheDel(key: string): Promise<void> {
  const client = getRedisClient();
  if (!client) return;
  try {
    await client.del(key);
  } catch {
    // Ignore
  }
}
