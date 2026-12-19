import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { put, del, list, get } from "@vercel/blob";
import { VideoItem } from "@/types";
import { ALL_VIDEOS } from "@/lib/mock-data";
import { getAllKvUsers } from "@/lib/kv-users";
import {
  isTigrisConfigured,
  getTigrisConfig,
  getVerifiedTigrisClient,
  uploadBufferToTigris,
  deleteObjectFromTigris,
  fetchTigrisVideosIndex,
  saveTigrisVideosIndex,
  fetchTigrisDeletedVideos,
  saveTigrisDeletedVideos,
  deleteVideoFromTigris,
} from "@/lib/tigris";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DATA_DIR = path.join(process.cwd(), "data");
const VIDEOS_FILE = path.join(DATA_DIR, "videos.json");
const BACKUP_VIDEOS_FILE = path.join(DATA_DIR, "videos_backup.json");
const DELETED_VIDEOS_FILE = path.join(DATA_DIR, "deleted_videos.json");
const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");
const VIDEOS_DIR = path.join(UPLOADS_DIR, "videos");
const THUMBNAILS_DIR = path.join(UPLOADS_DIR, "thumbnails");

function isNextJsFillerVideo(video?: { id?: string; title?: string; channel?: { id?: string; handle?: string; displayName?: string } } | null): boolean {
  if (!video || typeof video !== "object") return false;
  const id = typeof video.id === "string" ? video.id : "";

  return (
    id.startsWith("sample-") ||
    id === "v-entropy-test-video" ||
    id === "v-entropy-test-short" ||
    id === "v-srv-1792152077838" ||
    id === "v-user-1792152077838" ||
    id === "v-srv-1792158340022" ||
    id === "v-blob-CW scenario 1-1C6ka5PylZ6KeUnoSaJu9s82hRLYaK"
  );
}

function safeEnsureDirs() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(VIDEOS_DIR)) fs.mkdirSync(VIDEOS_DIR, { recursive: true });
    if (!fs.existsSync(THUMBNAILS_DIR)) fs.mkdirSync(THUMBNAILS_DIR, { recursive: true });
    if (!fs.existsSync(VIDEOS_FILE)) {
      fs.writeFileSync(VIDEOS_FILE, JSON.stringify([], null, 2), "utf-8");
    }
    if (!fs.existsSync(BACKUP_VIDEOS_FILE)) {
      fs.writeFileSync(BACKUP_VIDEOS_FILE, JSON.stringify([], null, 2), "utf-8");
    }
    if (!fs.existsSync(DELETED_VIDEOS_FILE)) {
      fs.writeFileSync(DELETED_VIDEOS_FILE, JSON.stringify(DEFAULT_SERVER_DELETED, null, 2), "utf-8");
    }
  } catch {
    // Read-only serverless environment
  }
}

const DEFAULT_SERVER_DELETED = [
  "sample-1",
  "sample-2",
  "sample-3",
  "sample-4",
  "sample-5",
  "sample-6",
];

async function readDeletedVideoIds(): Promise<Set<string>> {
  safeEnsureDirs();
  const set = new Set<string>(DEFAULT_SERVER_DELETED);
  try {
    if (fs.existsSync(DELETED_VIDEOS_FILE)) {
      const raw = fs.readFileSync(DELETED_VIDEOS_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => set.add(id));
      }
    }
  } catch {}

  try {
    if (isTigrisConfigured()) {
      const tigrisDeleted = await fetchTigrisDeletedVideos();
      tigrisDeleted.forEach((id) => set.add(id));
    }
  } catch {}

  // Explicitly ensure legitimate upload IDs are not blocked as deleted
  set.delete("snowy in the forest.1920x1080");
  set.delete("snowy-in-the-forest.1920x1080");

  return set;
}

async function recordDeletedVideoId(id: string): Promise<void> {
  safeEnsureDirs();
  try {
    const set = await readDeletedVideoIds();
    set.add(id);
    fs.writeFileSync(DELETED_VIDEOS_FILE, JSON.stringify(Array.from(set), null, 2), "utf-8");
    if (isTigrisConfigured()) {
      await saveTigrisDeletedVideos(Array.from(set));
    }
  } catch {}
}

async function unmarkDeletedVideoId(id: string): Promise<void> {
  safeEnsureDirs();
  try {
    const set = await readDeletedVideoIds();
    if (set.delete(id)) {
      fs.writeFileSync(DELETED_VIDEOS_FILE, JSON.stringify(Array.from(set), null, 2), "utf-8");
      if (isTigrisConfigured()) {
        await saveTigrisDeletedVideos(Array.from(set));
      }
    }
  } catch {}
}

function readLocalVideosSync(deleted: Set<string>): VideoItem[] {
  safeEnsureDirs();
  const map = new Map<string, VideoItem>();

  // 1. Base static videos
  ALL_VIDEOS.forEach((v) => {
    if (v && v.id && !deleted.has(v.id) && !isNextJsFillerVideo(v)) {
      map.set(v.id, v);
    }
  });

  // 2. Backup videos file (persistent user uploads backup)
  try {
    if (fs.existsSync(BACKUP_VIDEOS_FILE)) {
      const raw = fs.readFileSync(BACKUP_VIDEOS_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((v: VideoItem) => {
          if (v && v.id && !deleted.has(v.id) && !isNextJsFillerVideo(v)) {
            map.set(v.id, v);
          }
        });
      }
    }
  } catch {}

  // 3. Primary videos file
  try {
    if (fs.existsSync(VIDEOS_FILE)) {
      const raw = fs.readFileSync(VIDEOS_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((v: VideoItem) => {
          if (v && v.id && !deleted.has(v.id) && !isNextJsFillerVideo(v)) {
            map.set(v.id, v);
          }
        });
      }
    }
  } catch {}

  return Array.from(map.values());
}

async function readLocalVideos(): Promise<VideoItem[]> {
  const deleted = await readDeletedVideoIds();
  return readLocalVideosSync(deleted);
}

function writeLocalVideos(videos: VideoItem[], deleted?: Set<string>): void {
  safeEnsureDirs();
  try {
    const del = deleted || new Set(DEFAULT_SERVER_DELETED);
    const filtered = videos.filter((v) => v && v.id && !del.has(v.id) && !isNextJsFillerVideo(v));
    fs.writeFileSync(VIDEOS_FILE, JSON.stringify(filtered, null, 2), "utf-8");

    // Also persist user uploads to backup file so they are never lost
    const userOnly = filtered.filter((v) => !v.id.startsWith("sample-"));
    fs.writeFileSync(BACKUP_VIDEOS_FILE, JSON.stringify(userOnly, null, 2), "utf-8");
  } catch {}
}

import { ensureBlobToken } from "@/lib/blob-env";

// ----------------- Vercel Blob Operations -----------------
function hasVercelBlob(): boolean {
  return Boolean(ensureBlobToken());
}

async function putSafeBlob(pathname: string, body: Buffer | string, contentType?: string) {
  const token = ensureBlobToken();
  try {
    return await put(pathname, body, {
      token,
      access: "private",
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
    });
  } catch {
    try {
      return await put(pathname, body, {
        token,
        access: "private",
        contentType,
        addRandomSuffix: true,
      });
    } catch {
      try {
        return await put(pathname, body, {
          token,
          access: "public",
          contentType,
          addRandomSuffix: false,
          allowOverwrite: true,
        });
      } catch {
        return await put(pathname, body, {
          token,
          access: "public",
          contentType,
          addRandomSuffix: true,
        });
      }
    }
  }
}

async function readBlobJson(urlOrPathname: string): Promise<any | null> {
  const token = ensureBlobToken();
  // 1. Try private access with useCache: false
  try {
    const res = await get(urlOrPathname, { token, access: "private", useCache: false });
    if (res && res.stream) {
      const text = await new Response(res.stream as unknown as BodyInit).text();
      if (text && text.trim()) return JSON.parse(text);
    }
  } catch {}

  // 2. Try public access with useCache: false
  try {
    const res = await get(urlOrPathname, { token, access: "public", useCache: false });
    if (res && res.stream) {
      const text = await new Response(res.stream as unknown as BodyInit).text();
      if (text && text.trim()) return JSON.parse(text);
    }
  } catch {}

  return null;
}

let lastDiscoveredBlobs: string[] = [];
let lastListError: string | null = null;

async function fetchBlobVideosIndex(): Promise<VideoItem[]> {
  const token = ensureBlobToken();
  if (!token) return [];
  const map = new Map<string, VideoItem>();
  const deleted = await readDeletedVideoIds();

  let allBlobs: Array<{ pathname: string; url: string; size: number; uploadedAt: Date }> = [];
  try {
    const res = await list({ token });
    allBlobs = res.blobs || [];
    lastDiscoveredBlobs = allBlobs.map((b) => b.pathname);
    lastListError = null;
  } catch (err) {
    lastListError = err instanceof Error ? err.message : String(err);
    console.warn("Could not list Vercel blobs:", err);
  }

  // 1. Read consolidated metadata files if available
  const consolidatedCandidates = [
    "metadata/videos.json",
    "metadata-videos.json",
  ];
  for (const cand of consolidatedCandidates) {
    try {
      const parsed = await readBlobJson(cand);
      if (Array.isArray(parsed)) {
        parsed.forEach((v: VideoItem) => {
          if (v && v.id && !deleted.has(v.id) && !isNextJsFillerVideo(v)) map.set(v.id, v);
        });
      }
    } catch {}
  }

  // 2. Discover all individual video metadata files (*.json)
  const jsonBlobs = allBlobs.filter((b) => b.pathname.toLowerCase().endsWith(".json"));
  for (const b of jsonBlobs) {
    try {
      const parsed = await readBlobJson(b.url || b.pathname);
      if (Array.isArray(parsed)) {
        parsed.forEach((v: VideoItem) => {
          if (v && v.id && !deleted.has(v.id) && !isNextJsFillerVideo(v)) map.set(v.id, v);
        });
      } else if (parsed && parsed.id && !deleted.has(parsed.id) && !isNextJsFillerVideo(parsed)) {
        map.set(parsed.id, parsed);
      }
    } catch {}
  }

  return Array.from(map.values()).filter(
    (v: VideoItem) => v && v.id && !deleted.has(v.id) && !isNextJsFillerVideo(v)
  );
}

async function saveBlobVideosIndex(videos: VideoItem[], newVideo?: VideoItem): Promise<void> {
  if (!hasVercelBlob()) return;
  try {
    const deleted = await readDeletedVideoIds();
    const filtered = videos.filter((v) => v && v.id && !deleted.has(v.id) && !isNextJsFillerVideo(v));

    // 1. Immediately save the new video metadata individually
    if (newVideo && newVideo.id) {
      await putSafeBlob(`metadata/videos/${newVideo.id}.json`, JSON.stringify(newVideo, null, 2), "application/json");
    }

    // 2. Also save consolidated metadata/videos.json and metadata-videos.json
    const content = JSON.stringify(filtered, null, 2);
    await putSafeBlob("metadata/videos.json", content, "application/json");
    await putSafeBlob("metadata-videos.json", content, "application/json");
  } catch (err) {
    console.warn("Could not save Blob videos index:", err);
  }
}

// ----------------- Cloudflare R2 / S3 Configuration -----------------
function getR2Config() {
  const accountId =
    process.env.CLOUDFLARE_R2_ACCOUNT_ID ||
    process.env.R2_ACCOUNT_ID;

  const accessKeyId =
    process.env.CLOUDFLARE_R2_ACCESS_KEY_ID ||
    process.env.R2_ACCESS_KEY_ID;

  const secretAccessKey =
    process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY ||
    process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return null;
  }

  const bucket =
    process.env.CLOUDFLARE_R2_BUCKET_NAME ||
    process.env.R2_BUCKET_NAME ||
    "entropy-videos";

  const endpoint =
    process.env.CLOUDFLARE_R2_ENDPOINT ||
    process.env.R2_ENDPOINT ||
    `https://${accountId}.r2.cloudflarestorage.com`;

  const publicUrl = (
    process.env.CLOUDFLARE_R2_PUBLIC_URL ||
    process.env.R2_PUBLIC_URL ||
    ""
  ).replace(/\/$/, "");

  return { accountId, accessKeyId, secretAccessKey, bucket, endpoint, publicUrl };
}

let cachedR2Client: { client: S3Client; bucket: string; publicUrl: string; endpoint: string } | null = null;

function getR2Client() {
  const config = getR2Config();
  if (!config) return null;

  if (!cachedR2Client) {
    try {
      const client = new S3Client({
        region: "auto",
        endpoint: config.endpoint,
        forcePathStyle: true,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
      });
      cachedR2Client = { client, bucket: config.bucket, publicUrl: config.publicUrl, endpoint: config.endpoint };
    } catch (err) {
      console.warn("Could not create Cloudflare R2 client:", err);
      return null;
    }
  }
  return cachedR2Client;
}

async function uploadToCloudflareR2(
  buffer: Buffer,
  key: string,
  contentType: string
): Promise<string | null> {
  const r2 = getR2Client();
  if (!r2) return null;

  try {
    const command = new PutObjectCommand({
      Bucket: r2.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    });
    await r2.client.send(command);

    if (r2.publicUrl) {
      return `${r2.publicUrl}/${key}`;
    }
    return `/api/r2/serve?key=${encodeURIComponent(key)}`;
  } catch (err) {
    console.error(`Failed to upload ${key} to Cloudflare R2:`, err);
    return null;
  }
}

async function deleteFromCloudflareR2(keyOrUrl: string): Promise<boolean> {
  const r2 = getR2Client();
  if (!r2 || !keyOrUrl) return false;

  try {
    let key = keyOrUrl;
    if (key.startsWith("http://") || key.startsWith("https://")) {
      try {
        const u = new URL(key);
        key = u.pathname.replace(/^\//, "");
        if (key.startsWith(`${r2.bucket}/`)) {
          key = key.replace(`${r2.bucket}/`, "");
        }
      } catch {}
    }

    const command = new DeleteObjectCommand({
      Bucket: r2.bucket,
      Key: key,
    });
    await r2.client.send(command);
    return true;
  } catch (err) {
    console.warn(`Could not delete object ${keyOrUrl} from Cloudflare R2:`, err);
    return false;
  }
}

async function fetchR2VideosIndex(): Promise<VideoItem[]> {
  const r2 = getR2Client();
  if (!r2) return [];

  try {
    const command = new GetObjectCommand({
      Bucket: r2.bucket,
      Key: "metadata/videos.json",
    });
    const response = await r2.client.send(command);
    const bodyStr = await response.Body?.transformToString();
    if (bodyStr) {
      const parsed = JSON.parse(bodyStr);
      if (Array.isArray(parsed)) {
        const deleted = await readDeletedVideoIds();
        return parsed.filter((v: VideoItem) => !deleted.has(v.id));
      }
    }
  } catch (err: unknown) {
    const name = (err as { name?: string })?.name;
    if (name !== "NoSuchKey" && name !== "NotFound") {
      console.warn("Could not fetch R2 videos index:", err);
    }
  }
  return [];
}

async function saveR2VideosIndex(videos: VideoItem[]): Promise<void> {
  const r2 = getR2Client();
  if (!r2) return;

  try {
    const deleted = await readDeletedVideoIds();
    const filtered = videos.filter((v) => !deleted.has(v.id));
    const command = new PutObjectCommand({
      Bucket: r2.bucket,
      Key: "metadata/videos.json",
      Body: Buffer.from(JSON.stringify(filtered, null, 2)),
      ContentType: "application/json",
    });
    await r2.client.send(command);
  } catch (err) {
    console.warn("Could not save R2 videos index:", err);
  }
}

type VideosPayload = {
  success: boolean;
  storageStatus: Record<string, unknown>;
  videos: VideoItem[];
};

const VIDEOS_CACHE_TTL_MS = 60 * 1000;
let videosResponseCache: { payload: VideosPayload; cachedAt: number } | null = null;

function invalidateVideosCache() {
  videosResponseCache = null;
}

function toSummaryPayload(payload: VideosPayload): VideosPayload {
  return {
    ...payload,
    videos: payload.videos.map((v) => ({
      ...v,
      description: "",
      comments: [],
    })),
  };
}

export async function GET(req: NextRequest) {
  try {
    const searchParams = new URL(req.url).searchParams;
    const isSummary = searchParams.get("summary") === "1";
    const isForceFresh = searchParams.has("t");

    if (!isForceFresh && videosResponseCache && Date.now() - videosResponseCache.cachedAt < VIDEOS_CACHE_TTL_MS) {
      const responsePayload = isSummary
        ? toSummaryPayload(videosResponseCache.payload)
        : videosResponseCache.payload;
      return NextResponse.json(responsePayload, {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      });
    }

    ensureBlobToken();
    const [deleted, tigrisVideos, blobVideos, r2Videos, localVideos, verifiedTigris] = await Promise.all([
      readDeletedVideoIds(),
      fetchTigrisVideosIndex(),
      fetchBlobVideosIndex(),
      fetchR2VideosIndex(),
      readLocalVideos(),
      getVerifiedTigrisClient(),
    ]);

    // Priority merge: Tigris uploads take highest priority, then blob/R2, then local user uploads
    const map = new Map<string, VideoItem>();
    tigrisVideos.forEach((v) => {
      if (v && v.id && !v.id.startsWith("sample-")) {
        map.set(v.id, v);
      }
    });
    blobVideos.forEach((v) => {
      if (!deleted.has(v.id) && !map.has(v.id)) map.set(v.id, v);
    });
    r2Videos.forEach((v) => {
      if (!deleted.has(v.id) && !map.has(v.id)) map.set(v.id, v);
    });
    localVideos.forEach((v) => {
      if (!deleted.has(v.id) && !map.has(v.id)) map.set(v.id, v);
    });

    const allItems = Array.from(map.values()).filter((v) => !v.id.startsWith("sample-") || !deleted.has(v.id));
    // Sort so user/cloud uploaded videos appear first before sample videos
    const userCloudVideos = allItems.filter((v) => !v.id.startsWith("sample-"));
    const sampleVideos = allItems.filter((v) => v.id.startsWith("sample-"));
    let all = [...userCloudVideos, ...sampleVideos];

    // Keep local store warm if running locally and cloud had new items
    if (tigrisVideos.length > 0 || r2Videos.length > 0 || blobVideos.length > 0) {
      writeLocalVideos(all);
    }

    // Enrich video channels with latest user cosmetics (avatarDecoration, nameColor)
    try {
      const kvUsers = await getAllKvUsers();
      if (kvUsers.length > 0) {
        const byHandle = new Map(
          kvUsers.map((u) => [u.handle.replace(/^@/, "").trim().toLowerCase(), u])
        );
        all = all.map((v) => {
          const chHandle = (v.channel?.handle || v.channel?.displayName || "")
            .replace(/^@/, "")
            .trim()
            .toLowerCase();
          const matched = chHandle ? byHandle.get(chHandle) : undefined;
          if (!matched) return v;
          return {
            ...v,
            channel: {
              ...v.channel,
              avatarDecoration: matched.avatarDecoration || v.channel?.avatarDecoration || "",
              nameColor: matched.nameColor || v.channel?.nameColor || "",
              avatarUrl:
                matched.avatarUrl && matched.avatarUrl !== "/default-avatar.png"
                  ? matched.avatarUrl
                  : v.channel?.avatarUrl,
            },
          };
        });
      }
    } catch {
      // Non-fatal: return videos without cosmetics enrichment
    }

    const storageStatus = {
      tigrisConfigured: isTigrisConfigured(),
      tigrisVerified: Boolean(verifiedTigris),
      tigrisBucket: verifiedTigris ? verifiedTigris.bucket : getTigrisConfig()?.bucket || null,
      tigrisVideosCount: tigrisVideos.length,
      blobConfigured: hasVercelBlob(),
      r2Configured: Boolean(getR2Config()),
      totalVideos: all.length,
      userVideosCount: userCloudVideos.length,
      blobVideosCount: blobVideos.length,
      rawBlobCount: lastDiscoveredBlobs.length,
      listError: lastListError,
      r2VideosCount: r2Videos.length,
      localVideosCount: localVideos.length,
    };

    const payload = { success: true, storageStatus, videos: all };
    videosResponseCache = { payload, cachedAt: Date.now() };

    const responsePayload = isSummary ? toSummaryPayload(payload) : payload;
    return NextResponse.json(responsePayload, {
      headers: {
        "Cache-Control": isForceFresh
          ? "no-store, no-cache, must-revalidate"
          : "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error reading videos";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  invalidateVideosCache();
  try {
    safeEnsureDirs();
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawTitle = (formData.get("title") as string) || "Untitled Video";
    const title = rawTitle.slice(0, 100);
    const rawDescription = (formData.get("description") as string) || "";
    const description = rawDescription.slice(0, 10000);
    const category = (formData.get("category") as string) || "Technology";
    const tagsRaw = (formData.get("tags") as string) || "";
    const durationRaw = (formData.get("duration") as string) || "0";
    const channelRaw = (formData.get("channel") as string) || "{}";
    const thumbnailFile = formData.get("thumbnailFile") as File | null;
    const thumbnailDataUrl = (formData.get("thumbnailDataUrl") as string) || "";

    const requestedId = (formData.get("id") as string) || "";
    let videoId = requestedId || `v-srv-${Date.now()}`;

    // Block all filler videos from ever being accepted or revived
    if (isNextJsFillerVideo({ id: videoId, title })) {
      await recordDeletedVideoId(videoId);
      return NextResponse.json({ success: false, error: "Filler video is permanently removed" }, { status: 400 });
    }

    const currentDeleted = await readDeletedVideoIds();
    if (currentDeleted.has(videoId)) {
      if (file || formData.get("rawVideoUrl")) {
        // If an upload payload carries a previously deleted ID, assign a fresh ID
        videoId = `v-srv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      } else {
        return NextResponse.json({ success: false, error: "Video has been permanently deleted" }, { status: 400 });
      }
    }

    let rawVideoUrl = (formData.get("rawVideoUrl") as string) || "";

    // 1. Video file handling (Tigris -> Vercel Blob -> Cloudflare R2 -> local disk fallback)
    if (file) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "mp4";
      const videoBuffer = Buffer.from(await file.arrayBuffer());

      // Try Tigris Object Storage first
      if (isTigrisConfigured()) {
        try {
          const tigrisVideoKey = `videos/${videoId}.${ext}`;
          const tigrisVideoUrl = await uploadBufferToTigris(
            videoBuffer,
            tigrisVideoKey,
            file.type || "video/mp4"
          );
          if (tigrisVideoUrl) {
            rawVideoUrl = tigrisVideoUrl;
          }
        } catch (err) {
          console.warn("Could not upload video to Tigris:", err);
        }
      }

      // Try Vercel Blob (private or public)
      if (!rawVideoUrl && hasVercelBlob()) {
        try {
          const blob = await putSafeBlob(
            `videos/${videoId}.${ext}`,
            videoBuffer,
            file.type || "video/mp4"
          );
          if (blob?.pathname) {
            rawVideoUrl = `/api/blob/serve?pathname=${encodeURIComponent(blob.pathname)}`;
          } else if (blob?.url) {
            rawVideoUrl = blob.url;
          }
        } catch (err) {
          console.warn("Could not upload to Vercel Blob:", err);
        }
      }

      // Try Cloudflare R2
      if (!rawVideoUrl) {
        const r2VideoKey = `videos/${videoId}.${ext}`;
        const r2VideoUrl = await uploadToCloudflareR2(
          videoBuffer,
          r2VideoKey,
          file.type || "video/mp4"
        );
        if (r2VideoUrl) {
          rawVideoUrl = r2VideoUrl;
        }
      }

      // Local disk fallback
      try {
        const videoFileName = `${videoId}.${ext}`;
        const videoFilePath = path.join(VIDEOS_DIR, videoFileName);
        await fs.promises.writeFile(videoFilePath, videoBuffer);
        if (!rawVideoUrl) {
          rawVideoUrl = `/api/videos/${videoId}/stream`;
        }
      } catch (err) {
        console.warn("Could not write video file locally:", err);
      }
    }

    if (!rawVideoUrl) {
      rawVideoUrl = `/api/videos/${videoId}/stream`;
    }

    // 2. Thumbnail handling (Tigris -> Vercel Blob -> Cloudflare R2 -> local disk fallback)
    let thumbnailUrl = (formData.get("thumbnailUrl") as string) || "";

    if (thumbnailFile) {
      const thumbExt = thumbnailFile.name.split(".").pop()?.toLowerCase() || "jpg";
      const thumbBuffer = Buffer.from(await thumbnailFile.arrayBuffer());

      if (isTigrisConfigured()) {
        try {
          const tigrisThumbKey = `thumbnails/${videoId}.${thumbExt}`;
          const tigrisThumbUrl = await uploadBufferToTigris(
            thumbBuffer,
            tigrisThumbKey,
            thumbnailFile.type || "image/jpeg"
          );
          if (tigrisThumbUrl) {
            thumbnailUrl = tigrisThumbUrl;
          }
        } catch (err) {
          console.warn("Could not upload thumbnail to Tigris:", err);
        }
      }

      if (!thumbnailUrl && hasVercelBlob()) {
        try {
          const blob = await putSafeBlob(
            `thumbnails/${videoId}.${thumbExt}`,
            thumbBuffer,
            thumbnailFile.type || "image/jpeg"
          );
          if (blob?.pathname) {
            thumbnailUrl = `/api/blob/serve?pathname=${encodeURIComponent(blob.pathname)}`;
          } else if (blob?.url) {
            thumbnailUrl = blob.url;
          }
        } catch {}
      }

      if (!thumbnailUrl) {
        const r2ThumbKey = `thumbnails/${videoId}.${thumbExt}`;
        const r2ThumbUrl = await uploadToCloudflareR2(
          thumbBuffer,
          r2ThumbKey,
          thumbnailFile.type || "image/jpeg"
        );
        if (r2ThumbUrl) {
          thumbnailUrl = r2ThumbUrl;
        }
      }

      try {
        const thumbFileName = `${videoId}.${thumbExt}`;
        const thumbFilePath = path.join(THUMBNAILS_DIR, thumbFileName);
        await fs.promises.writeFile(thumbFilePath, thumbBuffer);
        if (!thumbnailUrl) {
          thumbnailUrl = `/uploads/thumbnails/${thumbFileName}`;
        }
      } catch {}
    } else if (thumbnailDataUrl && thumbnailDataUrl.startsWith("data:image")) {
      const matches = thumbnailDataUrl.match(/^data:image\/([a-zA-Z+]+);base64,(.+)$/);
      if (matches && matches[2]) {
        try {
          const thumbBuffer = Buffer.from(matches[2], "base64");

          if (isTigrisConfigured()) {
            try {
              const tigrisThumbKey = `thumbnails/${videoId}.jpg`;
              const tigrisThumbUrl = await uploadBufferToTigris(
                thumbBuffer,
                tigrisThumbKey,
                "image/jpeg"
              );
              if (tigrisThumbUrl) {
                thumbnailUrl = tigrisThumbUrl;
              }
            } catch (err) {
              console.warn("Could not upload dataUrl thumbnail to Tigris:", err);
            }
          }

          if (!thumbnailUrl && hasVercelBlob()) {
            try {
              const blob = await putSafeBlob(
                `thumbnails/${videoId}.jpg`,
                thumbBuffer,
                "image/jpeg"
              );
              if (blob?.pathname) {
                thumbnailUrl = `/api/blob/serve?pathname=${encodeURIComponent(blob.pathname)}`;
              } else if (blob?.url) {
                thumbnailUrl = blob.url;
              }
            } catch {}
          }

          if (!thumbnailUrl) {
            const r2ThumbKey = `thumbnails/${videoId}.jpg`;
            const r2ThumbUrl = await uploadToCloudflareR2(
              thumbBuffer,
              r2ThumbKey,
              "image/jpeg"
            );
            if (r2ThumbUrl) {
              thumbnailUrl = r2ThumbUrl;
            }
          }

          const thumbFileName = `${videoId}.jpg`;
          const thumbFilePath = path.join(THUMBNAILS_DIR, thumbFileName);
          await fs.promises.writeFile(thumbFilePath, thumbBuffer);
          if (!thumbnailUrl) {
            thumbnailUrl = `/uploads/thumbnails/${thumbFileName}`;
          }
        } catch {
          if (!thumbnailUrl) thumbnailUrl = thumbnailDataUrl;
        }
      } else {
        thumbnailUrl = thumbnailDataUrl;
      }
    }

    if (!thumbnailUrl) {
      thumbnailUrl = "/placeholder-thumb.jpg";
    }

    let channel = {
      id: "unknown",
      handle: "anonymous",
      displayName: "Creator",
      avatarUrl: "/default-avatar.png",
      subscribersCount: 0,
    };

    try {
      const parsedChannel = JSON.parse(channelRaw);
      channel = {
        ...channel,
        ...parsedChannel,
        avatarUrl: parsedChannel.avatarUrl || "/default-avatar.png",
      };
    } catch {}

    const tags = tagsRaw
      .split(",")
      .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
      .filter(Boolean)
      .slice(0, 10);

    const isShortRaw = formData.get("isShort") as string | null;
    const isShort = isShortRaw === "true" || category === "Shorts" || tags.includes("shorts");
    const songName = (formData.get("songName") as string) || "Original Audio";

    let finalTags = tags;
    if (isShort && !finalTags.includes("shorts")) {
      finalTags = [...finalTags.slice(0, 9), "shorts"];
    } else if (finalTags.length === 0) {
      finalTags = [category];
    }
    finalTags = finalTags.slice(0, 10);

    const newVideo: VideoItem = {
      id: videoId,
      title: title.trim(),
      description: description.trim(),
      thumbnailUrl: thumbnailUrl || "/placeholder-thumb.jpg",
      masterPlaylistUrl: null,
      rawVideoUrl: rawVideoUrl || null,
      durationSeconds: Math.round(Number(durationRaw)) || 0,
      viewCount: 0,
      publishedAt: new Date().toISOString(),
      category: isShort && category === "Technology" ? "Shorts" : category,
      tags: finalTags,
      channel,
      isShort,
      songName,
    };

    // Merge into Tigris, Vercel Blob, R2, and local disk stores
    const tigrisVideos = await fetchTigrisVideosIndex();
    const blobVideos = await fetchBlobVideosIndex();
    const r2Videos = await fetchR2VideosIndex();
    const localVideos = await readLocalVideos();
    const map = new Map<string, VideoItem>();
    localVideos.forEach((v) => map.set(v.id, v));
    r2Videos.forEach((v) => map.set(v.id, v));
    blobVideos.forEach((v) => map.set(v.id, v));
    tigrisVideos.forEach((v) => map.set(v.id, v));
    map.set(newVideo.id, newVideo);

    const updatedVideos = [newVideo, ...Array.from(map.values()).filter((v) => v.id !== newVideo.id)];

    if (isTigrisConfigured()) {
      try {
        await saveTigrisVideosIndex(updatedVideos, newVideo);
      } catch (tigrisSaveErr) {
        console.error("Failed to save Tigris videos index:", tigrisSaveErr);
      }
    }
    await saveBlobVideosIndex(updatedVideos, newVideo);
    await saveR2VideosIndex(updatedVideos);
    writeLocalVideos(updatedVideos);

    return NextResponse.json({ success: true, video: newVideo });
  } catch (err: unknown) {
    console.error("Failed to upload video:", err);
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  invalidateVideosCache();
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const userId = searchParams.get("userId") || req.headers.get("x-entropy-user-id");
    const userHandle = searchParams.get("userHandle") || req.headers.get("x-entropy-user-handle");

    if (!id) {
      return NextResponse.json({ success: false, error: "ID required" }, { status: 400 });
    }

    const tigrisVideos = await fetchTigrisVideosIndex();
    const blobVideos = await fetchBlobVideosIndex();
    const r2Videos = await fetchR2VideosIndex();
    const localVideos = await readLocalVideos();
    const map = new Map<string, VideoItem>();
    localVideos.forEach((v) => map.set(v.id, v));
    r2Videos.forEach((v) => map.set(v.id, v));
    blobVideos.forEach((v) => map.set(v.id, v));
    tigrisVideos.forEach((v) => map.set(v.id, v));

    const target = map.get(id);

    // Ownership verification: If the video belongs to a channel, reject if requester does not match
    if (target && target.channel && (target.channel.id || target.channel.handle)) {
      const chanId = (target.channel.id || "").trim().toLowerCase();
      const chanHandle = (target.channel.handle || "").replace(/^@/, "").trim().toLowerCase();
      const chanName = (target.channel.displayName || "").trim().toLowerCase();

      const reqUserId = (userId || "").trim().toLowerCase();
      const reqHandle = (userHandle || "").replace(/^@/, "").trim().toLowerCase();

      // Only allow deletion if credentials match the video's channel owner
      if (chanId || chanHandle) {
        const isOwner =
          (reqUserId && chanId && reqUserId === chanId) ||
          (reqHandle && chanHandle && reqHandle === chanHandle) ||
          (reqHandle && chanName && reqHandle === chanName);

        if (!isOwner) {
          return NextResponse.json(
            { success: false, error: "Unauthorized: You do not own this video" },
            { status: 403 }
          );
        }
      }
    }

    await recordDeletedVideoId(id);
    if (target) {
      // Delete from Tigris Object Storage if applicable
      if (isTigrisConfigured()) {
        try {
          if (target.rawVideoUrl) {
            await deleteObjectFromTigris(target.rawVideoUrl);
          }
          if (target.thumbnailUrl) {
            await deleteObjectFromTigris(target.thumbnailUrl);
          }
        } catch (err) {
          console.warn(`Could not delete Tigris media for video ${id}:`, err);
        }
      }

      // Delete from Vercel Blob if applicable
      if (hasVercelBlob()) {
        try {
          const extractPath = (urlOrPath?: string | null) => {
            if (!urlOrPath) return null;
            if (urlOrPath.includes("pathname=")) {
              const match = urlOrPath.match(/pathname=([^&]+)/);
              if (match) return decodeURIComponent(match[1]);
            }
            if (urlOrPath.includes("blob.vercel-storage.com")) return urlOrPath;
            return null;
          };
          const videoP = extractPath(target.rawVideoUrl);
          const thumbP = extractPath(target.thumbnailUrl);
          if (videoP) await del(videoP).catch(() => {});
          if (thumbP) await del(thumbP).catch(() => {});
          await del(`metadata/videos/${id}.json`).catch(() => {});
        } catch {}
      }

      // Delete from Cloudflare R2 if applicable
      if (target.rawVideoUrl) {
        await deleteFromCloudflareR2(target.rawVideoUrl);
      }
      if (target.thumbnailUrl) {
        await deleteFromCloudflareR2(target.thumbnailUrl);
      }

      // Delete from local filesystem
      const exts = [".mp4", ".webm", ".mov", ".mkv", ".m4v"];
      for (const ext of exts) {
        const videoPath = path.join(VIDEOS_DIR, `${id}${ext}`);
        try {
          if (fs.existsSync(videoPath)) fs.unlinkSync(videoPath);
        } catch {}
      }
      if (target.thumbnailUrl && target.thumbnailUrl.startsWith("/uploads/thumbnails/")) {
        const thumbPath = path.join(process.cwd(), "public", target.thumbnailUrl);
        try {
          if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
        } catch {}
      }
      const thumbExts = [".jpg", ".png", ".webp"];
      for (const ext of thumbExts) {
        const thumbPath = path.join(THUMBNAILS_DIR, `${id}${ext}`);
        try {
          if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
        } catch {}
      }
    }

    if (isTigrisConfigured()) {
      await deleteVideoFromTigris(id);
    }

    await deleteFromCloudflareR2(`videos/${id}.mp4`);
    await deleteFromCloudflareR2(`videos/${id}.webm`);
    await deleteFromCloudflareR2(`thumbnails/${id}.jpg`);
    await deleteFromCloudflareR2(`thumbnails/${id}.png`);

    map.delete(id);
    const updated = Array.from(map.values()).filter((v) => v.id !== id);

    if (isTigrisConfigured()) {
      await saveTigrisVideosIndex(updated);
    }
    await saveBlobVideosIndex(updated);
    await saveR2VideosIndex(updated);
    const delSet = await readDeletedVideoIds();
    writeLocalVideos(updated, delSet);

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error deleting video";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  invalidateVideosCache();
  try {
    const body = await req.json();
    const {
      id,
      action,
      title,
      description,
      category,
      tags,
      thumbnailUrl,
      likeDelta,
      dislikeDelta,
      likesCount,
      dislikesCount,
      comments,
    } = body;
    const userId = body.userId || req.headers.get("x-entropy-user-id");
    const userHandle = body.userHandle || req.headers.get("x-entropy-user-handle");

    if (!id) {
      return NextResponse.json({ success: false, error: "ID required" }, { status: 400 });
    }

    const tigrisVideos = await fetchTigrisVideosIndex();
    const blobVideos = await fetchBlobVideosIndex();
    const r2Videos = await fetchR2VideosIndex();
    const localVideos = await readLocalVideos();
    const map = new Map<string, VideoItem>();
    localVideos.forEach((v) => map.set(v.id, v));
    r2Videos.forEach((v) => map.set(v.id, v));
    blobVideos.forEach((v) => map.set(v.id, v));
    tigrisVideos.forEach((v) => map.set(v.id, v));

    const existing = map.get(id);
    if (!existing) {
      return NextResponse.json({ success: false, error: "Video not found" }, { status: 404 });
    }

    const isEditingOwnerFields =
      title !== undefined ||
      description !== undefined ||
      category !== undefined ||
      tags !== undefined ||
      thumbnailUrl !== undefined;

    // Ownership verification: Only required when modifying video metadata (title, description, category, tags, thumbnailUrl)
    if (isEditingOwnerFields && existing.channel && (existing.channel.id || existing.channel.handle)) {
      const chanId = (existing.channel.id || "").trim().toLowerCase();
      const chanHandle = (existing.channel.handle || "").replace(/^@/, "").trim().toLowerCase();
      const chanName = (existing.channel.displayName || "").trim().toLowerCase();

      const reqUserId = (userId || "").trim().toLowerCase();
      const reqHandle = (userHandle || "").replace(/^@/, "").trim().toLowerCase();

      if (chanId || chanHandle) {
        const isOwner =
          (reqUserId && chanId && reqUserId !== "u-user" && reqUserId === chanId) ||
          (reqHandle && chanHandle && reqHandle === chanHandle) ||
          (reqHandle && chanName && reqHandle === chanName);

        if (!isOwner) {
          return NextResponse.json(
            { success: false, error: "Unauthorized: You do not own this video" },
            { status: 403 }
          );
        }
      }
    }

    let nextViews = Number(existing.viewCount) || 0;
    if (action === "view" || body.incrementView === true) {
      nextViews += 1;
    }

    let nextLikes = Number(existing.likesCount) || 0;
    if (likeDelta !== undefined) {
      nextLikes = Math.max(0, nextLikes + (Number(likeDelta) || 0));
    } else if (likesCount !== undefined) {
      nextLikes = Math.max(0, Number(likesCount) || 0);
    }

    let nextDislikes = Number(existing.dislikesCount) || 0;
    if (dislikeDelta !== undefined) {
      nextDislikes = Math.max(0, nextDislikes + (Number(dislikeDelta) || 0));
    } else if (dislikesCount !== undefined) {
      nextDislikes = Math.max(0, Number(dislikesCount) || 0);
    }

    const nextComments = Array.isArray(comments) ? comments : existing.comments;

    const updatedVideo: VideoItem = {
      ...existing,
      title: title !== undefined ? title : existing.title,
      description: description !== undefined ? description : existing.description,
      category: category !== undefined ? category : existing.category,
      tags: tags !== undefined ? tags : existing.tags,
      thumbnailUrl: thumbnailUrl !== undefined ? thumbnailUrl : existing.thumbnailUrl,
      viewCount: nextViews,
      likesCount: nextLikes,
      dislikesCount: nextDislikes,
      comments: nextComments,
    };

    map.set(id, updatedVideo);
    const updatedList = Array.from(map.values());

    if (isTigrisConfigured()) {
      await saveTigrisVideosIndex(updatedList, updatedVideo);
    }
    await saveBlobVideosIndex(updatedList);
    await saveR2VideosIndex(updatedList);
    const delSet = await readDeletedVideoIds();
    writeLocalVideos(updatedList, delSet);
    invalidateVideosCache();

    return NextResponse.json({ success: true, video: updatedVideo });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error updating video";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
