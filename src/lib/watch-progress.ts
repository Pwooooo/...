const WATCH_PROGRESS_KEY = "entropy_watch_progress_v1";
const MAX_STORED_ENTRIES = 100;

export interface WatchProgressEntry {
  time: number;
  duration: number;
  updatedAt: number;
}

function readAllProgress(): Record<string, WatchProgressEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(WATCH_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getWatchProgress(videoId: string): WatchProgressEntry | null {
  if (!videoId) return null;
  const all = readAllProgress();
  return all[videoId] || null;
}

export function getWatchProgressPercent(videoId: string): number {
  const entry = getWatchProgress(videoId);
  if (!entry || !entry.duration || entry.duration <= 0) return 0;
  const pct = (entry.time / entry.duration) * 100;
  if (pct < 2) return 0;
  if (entry.duration - entry.time <= 4 || pct >= 96) return 100;
  return Math.min(100, Math.round(pct));
}

export function saveWatchProgress(videoId: string, time: number, duration: number): void {
  if (typeof window === "undefined" || !videoId || !duration || duration <= 5) return;
  try {
    const all = readAllProgress();
    // If near the very start (< 3s), don't clutter progress
    if (time < 3) return;
    // If finished, store full duration so card shows 100% watched, while resume won't jump to the very end
    all[videoId] = {
      time: duration - time <= 4 ? duration : Math.floor(time),
      duration: Math.floor(duration),
      updatedAt: Date.now(),
    };

    const keys = Object.keys(all);
    if (keys.length > MAX_STORED_ENTRIES) {
      keys
        .sort((a, b) => (all[a]?.updatedAt || 0) - (all[b]?.updatedAt || 0))
        .slice(0, keys.length - MAX_STORED_ENTRIES)
        .forEach((oldKey) => delete all[oldKey]);
    }

    localStorage.setItem(WATCH_PROGRESS_KEY, JSON.stringify(all));
  } catch {}
}
