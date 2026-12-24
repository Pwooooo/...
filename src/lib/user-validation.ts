import { getAllCombinedVideos } from "./video-storage";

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
  subscribersCount?: number;
}

const REGISTERED_USERS_KEY = "entropy_registered_users";

export const DEFAULT_PLATFORM_USERS: UserRecord[] = [];

export function getRegisteredUsers(): UserRecord[] {
  if (typeof window === "undefined") return DEFAULT_PLATFORM_USERS;
  try {
    const raw = localStorage.getItem(REGISTERED_USERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    let list: UserRecord[] = Array.isArray(parsed) ? parsed : [];
    
    // Purge deleted placeholder user if present
    list = list.filter((u) => u.handle && u.handle.toLowerCase() !== "dj_skimmy_dew_kat");

    return list;
  } catch {}
  return DEFAULT_PLATFORM_USERS;
}

export function saveRegisteredUser(user: UserRecord, syncToServer = true): void {
  if (typeof window === "undefined") return;
  try {
    const existing = getRegisteredUsers();
    const cleanHandle = user.handle.replace(/^@/, "").toLowerCase();
    const normalizedUser = { ...user, handle: cleanHandle };

    const idx = existing.findIndex(
      (u) => u.id === user.id || (u.handle && u.handle.toLowerCase() === cleanHandle)
    );
    let updated: UserRecord[];
    if (idx >= 0) {
      updated = [...existing];
      updated[idx] = { ...updated[idx], ...normalizedUser };
    } else {
      updated = [...existing, normalizedUser];
    }
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(updated));

    // Asynchronously save to server Key-Value store only when explicitly requested
    if (syncToServer) {
      fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(normalizedUser),
      }).catch(() => {});
    }
  } catch {}
}

export async function fetchRemoteUserByHandle(rawHandle: string): Promise<UserRecord | null> {
  const clean = decodeURIComponent(rawHandle).replace(/^%40|^@/, "").trim().toLowerCase();
  if (!clean) return null;

  try {
    const res = await fetch(`/api/users?handle=${encodeURIComponent(clean)}`, { cache: "no-store" });
    const data = await res.json();
    if (data.success && data.user) {
      // Cache locally without posting back to server
      saveRegisteredUser(data.user, false);
      return data.user;
    }
  } catch {}

  return null;
}

export function findUserByHandle(rawHandle: string): UserRecord | null {
  const clean = decodeURIComponent(rawHandle).replace(/^%40|^@/, "").trim().toLowerCase();
  if (!clean) return null;

  // 1. Check registered users (including seed users)
  const registered = getRegisteredUsers();
  const match = registered.find((u) => u.handle && u.handle.toLowerCase() === clean);
  if (match) return match;

  // 2. Check current logged-in user in localStorage
  if (typeof window !== "undefined") {
    try {
      const currentRaw = localStorage.getItem("entropy_user");
      if (currentRaw) {
        const cur = JSON.parse(currentRaw);
        if (cur && (cur.handle?.toLowerCase() === clean || cur.name?.toLowerCase() === clean)) {
          return cur;
        }
      }
    } catch {}
  }

  // 3. Check channels in videos
  try {
    const videos = getAllCombinedVideos();
    const videoWithChannel = videos.find((v) => {
      const vHandle = (v.channel?.handle || "").replace(/^@/, "").toLowerCase();
      const vName = (v.channel?.displayName || "").toLowerCase();
      return vHandle === clean || vName === clean;
    });
    if (videoWithChannel?.channel) {
      const ch = videoWithChannel.channel;
      return {
        id: ch.id || `ch-${clean}`,
        name: ch.displayName || clean,
        handle: clean,
        avatarUrl: ch.avatarUrl || undefined,
        bio: `Official channel for @${clean}.`,
        joinedAt: ch.joinedAt || "Joined recently",
        subscribersCount: ch.subscribersCount,
      };
    }
  } catch {}

  return null;
}

export function isHandleTaken(rawHandle: string, currentUserId?: string): boolean {
  const clean = rawHandle.replace(/^@/, "").trim().toLowerCase();
  if (!clean) return false;

  // Check registered users
  const registered = getRegisteredUsers();
  for (const u of registered) {
    if (currentUserId && u.id === currentUserId) continue;
    const uHandle = (u.handle || "").replace(/^@/, "").toLowerCase();
    if (uHandle === clean) return true;
  }

  // Check currently stored user (if not same id)
  if (typeof window !== "undefined") {
    try {
      const currentRaw = localStorage.getItem("entropy_user");
      if (currentRaw) {
        const cur = JSON.parse(currentRaw);
        if (cur && cur.id !== currentUserId) {
          const curHandle = (cur.handle || "").replace(/^@/, "").toLowerCase();
          if (curHandle === clean) return true;
        }
      }
    } catch {}
  }

  // Reserved system routes
  const reserved = [
    "watch",
    "shorts",
    "studio",
    "feed",
    "profile",
    "settings",
    "trending",
    "news",
    "notifications",
    "playlist",
    "users",
    "api",
    "admin",
  ];
  if (reserved.includes(clean)) return true;

  return false;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  cleanHandle?: string;
}

/**
 * Validates display name (3-20 letters/characters, or 1+ if allowShort)
 */
export function validateDisplayName(name: string, allowShort = false): ValidationResult {
  const trimmed = name.trim();
  if (!trimmed) {
    return { valid: false, error: allowShort ? "Name is required." : "Name is required (3–20 characters)." };
  }
  if (!allowShort && trimmed.length < 3) {
    return { valid: false, error: "Name must be at least 3 characters." };
  }
  if (trimmed.length > 20) {
    return { valid: false, error: "Name cannot exceed 20 characters." };
  }
  return { valid: true };
}

/**
 * Validates handle for sign up & updates:
 * Length: 3–30 characters.
 * Allowed: letters, numbers, and supported language characters (\p{L}\p{N}).
 * Special characters allowed: _ - . ·
 * Restrictions: Special separators cannot be at the beginning or end.
 * Handles must also be unique.
 */
export function validateHandle(rawHandle: string, currentUserId?: string, allowShort = false): ValidationResult {
  let handle = rawHandle.trim();
  if (handle.startsWith("@")) {
    handle = handle.slice(1);
  }

  if (!handle) {
    return { valid: false, error: allowShort ? "Handle is required." : "Handle is required (3–30 characters)." };
  }

  if (!allowShort && handle.length < 3) {
    return { valid: false, error: "Handle must be at least 3 characters long." };
  }

  if (handle.length > 30) {
    return { valid: false, error: "Handle cannot exceed 30 characters." };
  }

  // Check special separators at beginning
  const separators = ["_", "-", ".", "·"];
  if (separators.some((s) => handle.startsWith(s))) {
    return { valid: false, error: "Special separators (_ - . ·) cannot be at the beginning." };
  }

  // Check special separators at end
  if (separators.some((s) => handle.endsWith(s))) {
    return { valid: false, error: "Special separators (_ - . ·) cannot be at the end." };
  }

  // Allowed: letters, numbers, supported language characters, and _ - . ·
  const allowedPattern = /^[\p{L}\p{N}_\-.·]+$/u;
  if (!allowedPattern.test(handle)) {
    return {
      valid: false,
      error: "Only letters, numbers, and special characters (_ - . ·) are allowed.",
    };
  }

  // Check uniqueness
  if (isHandleTaken(handle, currentUserId)) {
    return {
      valid: false,
      error: `Handle @${handle} is already taken. Please choose another.`,
    };
  }

  return { valid: true, cleanHandle: handle };
}

/**
 * Helper to auto-generate a valid suggested handle from a display name
 */
export function suggestHandleFromName(name: string): string {
  let cleaned = name
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^\p{L}\p{N}_\-.·]/gu, "")
    .slice(0, 30);

  // Strip leading separators
  cleaned = cleaned.replace(/^[_\-.·]+/, "");
  // Strip trailing separators
  cleaned = cleaned.replace(/[_\-.·]+$/, "");

  if (cleaned.length < 3) {
    cleaned = cleaned ? `${cleaned}${Math.floor(100 + Math.random() * 900)}` : "user123";
  }

  return cleaned.slice(0, 30);
}

function isGenericChannelOrUserId(id: string): boolean {
  if (!id) return true;
  const lower = id.trim().toLowerCase();
  return (
    !lower ||
    lower === "u-user" ||
    lower === "creator" ||
    lower === "unknown" ||
    lower === "u-guest" ||
    lower === "user" ||
    lower === "anonymous" ||
    lower.startsWith("ch-")
  );
}

/**
 * Resolves the latest avatar for a channel or video dynamically,
 * checking currently logged-in user, channel's latest videos, registered users, and fallback.
 */
export function resolveChannelAvatar(
  channel?: { id?: string | null; handle?: string | null; displayName?: string | null; avatarUrl?: string | null } | null,
  _videoOrId?: { id?: string | null } | string | null,
  currentUser?: { id?: string | null; handle?: string | null; name?: string | null; avatarUrl?: string | null; avatar?: string | null } | null
): string {
  const cleanHandle = (channel?.handle || "").replace(/^@/, "").trim().toLowerCase();
  const cleanName = (channel?.displayName || "").trim().toLowerCase();
  const channelId = (channel?.id || "").trim().toLowerCase();

  // 1. Current logged in user (passed in or from localStorage)
  let user = currentUser;
  if (currentUser === undefined && typeof window !== "undefined") {
    try {
      const rawUser = localStorage.getItem("entropy_user");
      if (rawUser) {
        user = JSON.parse(rawUser);
      }
    } catch {}
  }

  if (user) {
    const uHandle = (user.handle || "").replace(/^@/, "").trim().toLowerCase();
    const uName = (user.name || "").trim().toLowerCase();
    const uId = (user.id || "").trim().toLowerCase();

    const isOwn =
      (!isGenericChannelOrUserId(uId) && !isGenericChannelOrUserId(channelId) && uId === channelId) ||
      (cleanHandle && uHandle && cleanHandle === uHandle) ||
      (!cleanHandle && cleanName && uName && (cleanName === uName || cleanName === uHandle));

    if (isOwn) {
      if (user.avatarUrl && user.avatarUrl !== "/default-avatar.png") return user.avatarUrl;
      if (user.avatar && user.avatar !== "/default-avatar.png") return user.avatar;
      if (user.avatarUrl === "") return "/default-avatar.png";
    }
  }

  // 2. Check channel's own avatarUrl directly
  if (channel?.avatarUrl && channel.avatarUrl !== "/default-avatar.png") {
    return channel.avatarUrl;
  }

  // 3. Check newest video from the same channel in case an older video had /default-avatar.png
  if (cleanHandle || !isGenericChannelOrUserId(channelId)) {
    try {
      const allVids = getAllCombinedVideos();
      const matchVid = allVids.find((v) => {
        if (!v?.channel?.avatarUrl || v.channel.avatarUrl === "/default-avatar.png") return false;
        const vId = (v.channel.id || "").trim().toLowerCase();
        const vHandle = (v.channel.handle || "").replace(/^@/, "").trim().toLowerCase();
        return (
          (!isGenericChannelOrUserId(channelId) && !isGenericChannelOrUserId(vId) && channelId === vId) ||
          (cleanHandle && vHandle && cleanHandle === vHandle)
        );
      });
      if (matchVid?.channel?.avatarUrl) {
        return matchVid.channel.avatarUrl;
      }
    } catch {}
  }

  // 4. Check registered users
  if (cleanHandle || cleanName || channelId) {
    const registered = getRegisteredUsers();
    const match = registered.find((u) => {
      const rHandle = (u.handle || "").replace(/^@/, "").trim().toLowerCase();
      const rName = (u.name || "").trim().toLowerCase();
      const rId = (u.id || "").trim().toLowerCase();
      return (
        (!isGenericChannelOrUserId(channelId) && !isGenericChannelOrUserId(rId) && channelId === rId) ||
        (cleanHandle && rHandle && cleanHandle === rHandle) ||
        (!cleanHandle && cleanName && rName && cleanName === rName)
      );
    });
    if (match) {
      if (match.avatarUrl && match.avatarUrl !== "/default-avatar.png") return match.avatarUrl;
      if (match.avatar && match.avatar !== "/default-avatar.png") return match.avatar;
    }
  }

  return "/default-avatar.png";
}

/**
 * Resolves the equipped avatar decoration for a channel or video dynamically.
 */
export function resolveChannelDecoration(
  channel?: { id?: string | null; handle?: string | null; displayName?: string | null; avatarDecoration?: string | null } | null,
  currentUser?: { id?: string | null; handle?: string | null; name?: string | null; avatarDecoration?: string | null } | null
): string {
  const cleanHandle = (channel?.handle || "").replace(/^@/, "").trim().toLowerCase();
  const cleanName = (channel?.displayName || "").trim().toLowerCase();
  const channelId = (channel?.id || "").trim().toLowerCase();

  let user = currentUser;
  if (currentUser === undefined && typeof window !== "undefined") {
    try {
      const rawUser = localStorage.getItem("entropy_user");
      if (rawUser) user = JSON.parse(rawUser);
    } catch {}
  }

  if (user) {
    const uHandle = (user.handle || "").replace(/^@/, "").trim().toLowerCase();
    const uName = (user.name || "").trim().toLowerCase();
    const uId = (user.id || "").trim().toLowerCase();

    const isOwn =
      (!isGenericChannelOrUserId(uId) && !isGenericChannelOrUserId(channelId) && uId === channelId) ||
      (cleanHandle && uHandle && cleanHandle === uHandle) ||
      (!cleanHandle && cleanName && uName && (cleanName === uName || cleanName === uHandle));

    if (isOwn) {
      return user.avatarDecoration || "";
    }
  }

  if (channel?.avatarDecoration) {
    return channel.avatarDecoration;
  }

  if (cleanHandle) {
    const reg = findUserByHandle(cleanHandle);
    if (reg?.avatarDecoration) return reg.avatarDecoration;
  }

  return "";
}

/**
 * Resolves the equipped name color for a channel or video dynamically.
 */
export function resolveChannelNameColor(
  channel?: { id?: string | null; handle?: string | null; displayName?: string | null; nameColor?: string | null } | null,
  currentUser?: { id?: string | null; handle?: string | null; name?: string | null; nameColor?: string | null } | null
): string {
  const cleanHandle = (channel?.handle || "").replace(/^@/, "").trim().toLowerCase();
  const cleanName = (channel?.displayName || "").trim().toLowerCase();
  const channelId = (channel?.id || "").trim().toLowerCase();

  let user = currentUser;
  if (currentUser === undefined && typeof window !== "undefined") {
    try {
      const rawUser = localStorage.getItem("entropy_user");
      if (rawUser) user = JSON.parse(rawUser);
    } catch {}
  }

  if (user) {
    const uHandle = (user.handle || "").replace(/^@/, "").trim().toLowerCase();
    const uName = (user.name || "").trim().toLowerCase();
    const uId = (user.id || "").trim().toLowerCase();

    const isOwn =
      (!isGenericChannelOrUserId(uId) && !isGenericChannelOrUserId(channelId) && uId === channelId) ||
      (cleanHandle && uHandle && cleanHandle === uHandle) ||
      (!cleanHandle && cleanName && uName && (cleanName === uName || cleanName === uHandle));

    if (isOwn) {
      return user.nameColor || "";
    }
  }

  if (channel?.nameColor) {
    return channel.nameColor;
  }

  if (cleanHandle) {
    const reg = findUserByHandle(cleanHandle);
    if (reg?.nameColor) return reg.nameColor;
  }

  return "";
}
