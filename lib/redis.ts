import Redis from "ioredis";

const globalForRedis = globalThis as unknown as { redis?: Redis };

function makeClient(): Redis {
  const url = process.env.REDIS_URL;
  if (!url) throw new Error("REDIS_URL is not set");
  const c = new Redis(url, { maxRetriesPerRequest: 3, lazyConnect: false });
  c.on("error", (e) => console.error("[redis]", e.message));
  return c;
}

export const redis = globalForRedis.redis ?? makeClient();
if (process.env.NODE_ENV !== "production") globalForRedis.redis = redis;

/** SET NX EX — returns true if lock acquired */
export async function acquireLock(key: string, ttl = 10): Promise<boolean> {
  const res = await redis.set(`lock:${key}`, "1", "EX", ttl, "NX");
  return res === "OK";
}

export async function releaseLock(key: string): Promise<void> {
  await redis.del(`lock:${key}`);
}
