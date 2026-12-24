import { Redis } from "@upstash/redis";

export interface UserRecord {
  id: string;
  name: string;
  email?: string;
  handle: string;
  avatarUrl?: string;
  avatar?: string;
  avatarPosition?: { x: number; y: number; zoom: number };
  avatarDecoration?: string;
  nameColor?: string;
  bannerUrl?: string;
  bannerPosition?: { x: number; y: number; zoom: number };
  bio?: string;
  country?: string;
  joinedAt?: string;
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string;
}

// Built-in seed users that are always available
export const SEED_USERS: UserRecord[] = [];

function getRedisClient(): Redis | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    "";

  if (!url || !token) {
    return null;
  }

  try {
    return new Redis({ url, token });
  } catch (err) {
    console.warn("Could not initialize Upstash Redis client:", err);
    return null;
  }
}

// Local in-memory cache for development or when Redis is pending configuration
const memoryStore = new Map<string, UserRecord>();
SEED_USERS.forEach((u) => {
  memoryStore.set(u.handle.toLowerCase(), u);
});

export async function getKvUserByHandle(rawHandle: string): Promise<UserRecord | null> {
  const clean = decodeURIComponent(rawHandle).replace(/^%40|^@/, "").trim().toLowerCase();
  if (!clean) return null;

  // 1. Check Redis if configured
  const redis = getRedisClient();
  if (redis) {
    try {
      const data = await redis.get<UserRecord>(`entropy:user:handle:${clean}`);
      if (data && data.handle) {
        return data;
      }
    } catch (err) {
      console.warn("Redis lookup failed for handle:", clean, err);
    }
  }

  // 2. Check in-memory store
  if (memoryStore.has(clean)) {
    return memoryStore.get(clean) || null;
  }

  // 3. Check seed users
  const seedMatch = SEED_USERS.find((u) => u.handle.toLowerCase() === clean);
  if (seedMatch) return seedMatch;

  return null;
}

export async function saveKvUser(user: UserRecord): Promise<boolean> {
  if (!user || !user.handle) return false;
  const cleanHandle = user.handle.replace(/^%40|^@/, "").trim().toLowerCase();
  const normalized: UserRecord = {
    ...user,
    handle: cleanHandle,
  };

  // Always store in memory store
  memoryStore.set(cleanHandle, normalized);

  // Store in Redis if configured
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(`entropy:user:handle:${cleanHandle}`, normalized);
      await redis.sadd("entropy:users:all_handles", cleanHandle);
      return true;
    } catch (err) {
      console.warn("Redis save failed for user:", cleanHandle, err);
    }
  }

  return true;
}

export async function getAllKvUsers(): Promise<UserRecord[]> {
  const map = new Map<string, UserRecord>();

  // Add seeds
  SEED_USERS.forEach((u) => map.set(u.handle.toLowerCase(), u));

  // Add memory store
  memoryStore.forEach((u, h) => map.set(h, u));

  // Fetch from Redis if configured
  const redis = getRedisClient();
  if (redis) {
    try {
      const handleSet = new Set<string>();
      const handles = await redis.smembers("entropy:users:all_handles");
      if (Array.isArray(handles)) {
        handles.forEach((h) => {
          if (typeof h === "string" && h.trim()) handleSet.add(h.trim().toLowerCase());
        });
      }

      // Also scan for any entropy:user:handle:* keys not in the set
      let cursor = "0";
      do {
        const res = await redis.scan(cursor, { match: "entropy:user:handle:*", count: 200 });
        cursor = String(res[0]);
        const keys = res[1] || [];
        for (const k of keys) {
          if (typeof k === "string" && k.startsWith("entropy:user:handle:")) {
            const h = k.slice("entropy:user:handle:".length).trim().toLowerCase();
            if (h) handleSet.add(h);
          }
        }
      } while (cursor !== "0");

      const allHandles = Array.from(handleSet);
      if (allHandles.length > 0) {
        const records = await Promise.all(
          allHandles.map((h) => redis.get<UserRecord>(`entropy:user:handle:${h}`).catch(() => null))
        );
        for (const u of records) {
          if (u && u.handle) {
            map.set(u.handle.toLowerCase(), u);
          }
        }
      }
    } catch (err) {
      console.warn("Redis fetch all users failed:", err);
    }
  }

  return Array.from(map.values());
}
