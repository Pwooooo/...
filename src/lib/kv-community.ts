import { Redis } from "@upstash/redis";
import { CommunityPost } from "@/types";

function getRedisClient(): Redis | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    "";

  if (!url || !token) return null;

  try {
    return new Redis({ url, token });
  } catch (err) {
    console.warn("Could not initialize Upstash Redis client for community posts:", err);
    return null;
  }
}

// Local in-memory fallback when Redis is not configured
const memoryCommunityStore = new Map<string, CommunityPost[]>();

function normalizeHandle(rawHandle: string): string {
  return decodeURIComponent(rawHandle || "")
    .replace(/^%40|^@/, "")
    .trim()
    .toLowerCase();
}

function getKey(handle: string): string {
  return `entropy:community:channel:${handle}`;
}

export async function getKvCommunityPosts(rawHandle: string): Promise<CommunityPost[]> {
  const clean = normalizeHandle(rawHandle);
  if (!clean) return [];

  const redis = getRedisClient();
  if (redis) {
    try {
      const data = await redis.get<CommunityPost[]>(getKey(clean));
      if (Array.isArray(data)) {
        memoryCommunityStore.set(clean, data);
        return data;
      }
      return [];
    } catch (err) {
      console.warn("Redis fetch failed for community posts:", clean, err);
    }
  }

  return memoryCommunityStore.get(clean) || [];
}

export async function saveKvCommunityPosts(
  rawHandle: string,
  posts: CommunityPost[]
): Promise<boolean> {
  const clean = normalizeHandle(rawHandle);
  if (!clean) return false;

  memoryCommunityStore.set(clean, posts);

  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(getKey(clean), posts);
      await redis.sadd("entropy:community:all_handles", clean);
      return true;
    } catch (err) {
      console.warn("Redis save failed for community posts:", clean, err);
      return false;
    }
  }

  return true;
}
