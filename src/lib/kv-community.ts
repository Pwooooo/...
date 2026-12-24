import { Redis } from "@upstash/redis";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { CommunityPost } from "@/types";
import { getVerifiedTigrisClient } from "@/lib/tigris";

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

// Local in-memory fallback when neither Redis nor Tigris is configured
const memoryCommunityStore = new Map<string, CommunityPost[]>();

function normalizeHandle(rawHandle: string): string {
  return decodeURIComponent(rawHandle || "")
    .replace(/^%40|^@/, "")
    .trim()
    .toLowerCase();
}

function getRedisKey(handle: string): string {
  return `entropy:community:channel:${handle}`;
}

function getTigrisKey(handle: string): string {
  return `metadata/community/${handle}.json`;
}

export type CommunityStorageSource = "redis" | "tigris" | "memory";

export async function getKvCommunityPostsWithMeta(rawHandle: string): Promise<{
  posts: CommunityPost[];
  storage: CommunityStorageSource;
}> {
  const clean = normalizeHandle(rawHandle);
  if (!clean) return { posts: [], storage: "memory" };

  // 1. Try Upstash Redis
  const redis = getRedisClient();
  if (redis) {
    try {
      const data = await redis.get<CommunityPost[]>(getRedisKey(clean));
      if (Array.isArray(data)) {
        memoryCommunityStore.set(clean, data);
        return { posts: data, storage: "redis" };
      }
      // Key doesn't exist yet in Redis — check Tigris fallback below before returning empty
    } catch (err) {
      console.warn("Redis fetch failed for community posts:", clean, err);
    }
  }

  // 2. Try Tigris S3 metadata store
  try {
    const tigris = await getVerifiedTigrisClient();
    if (tigris) {
      const res = await tigris.client.send(
        new GetObjectCommand({
          Bucket: tigris.bucket,
          Key: getTigrisKey(clean),
        })
      );
      const bodyStr = await res.Body?.transformToString();
      if (bodyStr) {
        const parsed = JSON.parse(bodyStr);
        if (Array.isArray(parsed)) {
          memoryCommunityStore.set(clean, parsed);
          return { posts: parsed, storage: "tigris" };
        }
      }
      return { posts: [], storage: "tigris" };
    }
  } catch (err: unknown) {
    const code =
      (err as { name?: string; Code?: string })?.name ||
      (err as { Code?: string })?.Code ||
      "";
    if (code === "NoSuchKey" || code === "NotFound") {
      return { posts: [], storage: redis ? "redis" : "tigris" };
    }
    console.warn("Tigris fetch failed for community posts:", clean, err);
  }

  // 3. If Redis is configured and had no error, it's just empty for this channel
  if (redis) {
    return { posts: [], storage: "redis" };
  }

  return { posts: memoryCommunityStore.get(clean) || [], storage: "memory" };
}

export async function getKvCommunityPosts(rawHandle: string): Promise<CommunityPost[]> {
  const { posts } = await getKvCommunityPostsWithMeta(rawHandle);
  return posts;
}

export async function saveKvCommunityPosts(
  rawHandle: string,
  posts: CommunityPost[]
): Promise<{ saved: boolean; storage: CommunityStorageSource }> {
  const clean = normalizeHandle(rawHandle);
  if (!clean) return { saved: false, storage: "memory" };

  memoryCommunityStore.set(clean, posts);

  let savedRedis = false;
  let savedTigris = false;

  // 1. Save to Upstash Redis if configured
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(getRedisKey(clean), posts);
      await redis.sadd("entropy:community:all_handles", clean);
      savedRedis = true;
    } catch (err) {
      console.warn("Redis save failed for community posts:", clean, err);
    }
  }

  // 2. Also save to Tigris S3 metadata store (works even if Redis isn't set or payload > 1MB)
  try {
    const tigris = await getVerifiedTigrisClient();
    if (tigris) {
      await tigris.client.send(
        new PutObjectCommand({
          Bucket: tigris.bucket,
          Key: getTigrisKey(clean),
          Body: Buffer.from(JSON.stringify(posts)),
          ContentType: "application/json",
        })
      );
      savedTigris = true;
    }
  } catch (err) {
    console.warn("Tigris save failed for community posts:", clean, err);
  }

  if (savedRedis) return { saved: true, storage: "redis" };
  if (savedTigris) return { saved: true, storage: "tigris" };
  return { saved: false, storage: "memory" };
}
