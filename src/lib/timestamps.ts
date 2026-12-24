import { VideoChapter } from "@/types";

const TIMESTAMP_REGEX = /\b((?:\d{1,2}:)?[0-5]?\d:[0-5]\d)\b/g;

export function parseTimestampToSeconds(ts: string): number {
  const parts = ts.trim().split(":").map((p) => parseInt(p, 10));
  if (parts.some((n) => isNaN(n) || n < 0)) return 0;

  if (parts.length === 2) {
    const [m, s] = parts;
    return m * 60 + s;
  }
  if (parts.length === 3) {
    const [h, m, s] = parts;
    return h * 3600 + m * 60 + s;
  }
  return 0;
}

export type TimestampSegment =
  | { type: "text"; value: string }
  | { type: "timestamp"; label: string; seconds: number };

export function splitTextWithTimestamps(text?: string | null): TimestampSegment[] {
  if (!text) return [];
  const segments: TimestampSegment[] = [];
  let lastIndex = 0;
  TIMESTAMP_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = TIMESTAMP_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }
    const label = match[1];
    segments.push({
      type: "timestamp",
      label,
      seconds: parseTimestampToSeconds(label),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: "text", value: text.slice(lastIndex) });
  }

  return segments;
}

/**
 * Automatically parses YouTube-style chapter lines (e.g. "0:00 Intro", "1:23 - Gameplay")
 * from a video description when explicit chapters aren't provided.
 */
export function parseChaptersFromDescription(description?: string | null): VideoChapter[] {
  if (!description) return [];

  const lines = description.split(/\r?\n/);
  const chapters: VideoChapter[] = [];
  const lineRegex = /^\s*(?:\[|\()?((?:\d{1,2}:)?[0-5]?\d:[0-5]\d)(?:\]|\))?\s*(?:[-–—:|•]\s*)?(.*)$/;

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(lineRegex);
    if (!m) continue;
    const label = m[1];
    const title = m[2].trim();
    if (!title) continue;
    const seconds = parseTimestampToSeconds(label);
    chapters.push({
      id: `auto-ch-${seconds}-${i}`,
      title,
      seconds,
    });
  }

  if (chapters.length === 0) return [];

  chapters.sort((a, b) => a.seconds - b.seconds);
  // Deduplicate identical second timestamps
  const deduped: VideoChapter[] = [];
  for (const ch of chapters) {
    if (deduped.length === 0 || deduped[deduped.length - 1].seconds !== ch.seconds) {
      deduped.push(ch);
    }
  }

  return deduped;
}
