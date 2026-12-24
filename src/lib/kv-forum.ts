import { Redis } from "@upstash/redis";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { NewsPost } from "@/types";
import { getVerifiedTigrisClient } from "@/lib/tigris";

const REDIS_KEY = "entropy:forum:posts";
const TIGRIS_KEY = "metadata/forum/posts.json";

let memoryForumStore: NewsPost[] = [];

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
    console.warn("Could not initialize Upstash Redis client for forum posts:", err);
    return null;
  }
}

export async function getKvForumPosts(): Promise<NewsPost[]> {
  // 1. Try Upstash Redis
  const redis = getRedisClient();
  if (redis) {
    try {
      const data = await redis.get<NewsPost[]>(REDIS_KEY);
      if (Array.isArray(data)) {
        memoryForumStore = data;
        return data;
      }
    } catch (err) {
      console.warn("Redis fetch failed for forum posts:", err);
    }
  }

  // 2. Try Tigris S3 metadata store
  try {
    const tigris = await getVerifiedTigrisClient();
    if (tigris) {
      const res = await tigris.client.send(
        new GetObjectCommand({
          Bucket: tigris.bucket,
          Key: TIGRIS_KEY,
        })
      );
      const bodyStr = await res.Body?.transformToString();
      if (bodyStr) {
        const parsed = JSON.parse(bodyStr);
        if (Array.isArray(parsed)) {
          memoryForumStore = parsed;
          return parsed;
        }
      }
      return [];
    }
  } catch (err: unknown) {
    const code =
      (err as { name?: string; Code?: string })?.name ||
      (err as { Code?: string })?.Code ||
      "";
    if (code === "NoSuchKey" || code === "NotFound") {
      return [];
    }
    console.warn("Tigris fetch failed for forum posts:", err);
  }

  if (redis) return [];
  return memoryForumStore;
}

export async function saveKvForumPosts(posts: NewsPost[]): Promise<boolean> {
  memoryForumStore = posts;
  let saved = false;

  // 1. Save to Upstash Redis
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(REDIS_KEY, posts);
      saved = true;
    } catch (err) {
      console.warn("Redis save failed for forum posts:", err);
    }
  }

  // 2. Save to Tigris S3 metadata store
  try {
    const tigris = await getVerifiedTigrisClient();
    if (tigris) {
      await tigris.client.send(
        new PutObjectCommand({
          Bucket: tigris.bucket,
          Key: TIGRIS_KEY,
          Body: Buffer.from(JSON.stringify(posts)),
          ContentType: "application/json",
        })
      );
      saved = true;
    }
  } catch (err) {
    console.warn("Tigris save failed for forum posts:", err);
  }

  return saved;
}
