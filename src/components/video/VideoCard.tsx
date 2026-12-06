import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatDuration, formatViews } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { VideoItem } from "@/types";
import { isShortVideo } from "@/lib/video-storage";
import { useAuth } from "@/context/AuthContext";
import { resolveChannelAvatar } from "@/lib/user-validation";
import { MoreVertical, Clock, Check, Link2 } from "lucide-react";
import VerifiedBadge from "@/components/common/VerifiedBadge";
import { getWatchProgressPercent } from "@/lib/watch-progress";

const WATCH_LATER_KEY = "entropy_watch_later_ids";

interface VideoCardProps {
  video: VideoItem;
}

export default function VideoCard({ video }: VideoCardProps) {
  const { user } = useAuth();
  const [timeAgo, setTimeAgo] = useState<string>("Recently");
  const [isWatchLater, setIsWatchLater] = useState(false);
  const [watchProgressPct, setWatchProgressPct] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(WATCH_LATER_KEY);
      if (raw && video?.id) {
        const ids = JSON.parse(raw);
        if (Array.isArray(ids)) setIsWatchLater(ids.includes(video.id));
      }
      if (video?.id) {
        setWatchProgressPct(getWatchProgressPercent(video.id));
      }
    } catch {}
  }, [video?.id]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeMenu = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, [menuOpen]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (video?.publishedAt) {
          const publishedDate = new Date(video.publishedAt);
          if (!isNaN(publishedDate.getTime())) {
            setTimeAgo(formatDistanceToNow(publishedDate, { addSuffix: true }));
            return;
          }
        }
        setTimeAgo("Recently");
      } catch {
        setTimeAgo("Recently");
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [video?.publishedAt]);

  if (!video) return null;

  const channel = video.channel || {
    id: "creator",
    handle: "creator",
    displayName: "Creator",
    avatarUrl: "",
    subscribersCount: 0,
  };

  const rawHandle = channel.handle || channel.displayName || "creator";
  const cleanHandle = rawHandle.replace(/^@/, "");
  const displayName = channel.displayName || channel.handle || "Creator";
  const initial = (displayName.charAt(0) || "C").toUpperCase();
  const duration = Number(video.durationSeconds) || 0;
  const views = Number(video.viewCount) || 0;
  const isShort = isShortVideo(video);
  const targetUrl = isShort ? `/shorts?id=${video.id}` : `/watch?v=${video.id}`;
  const resolvedAvatar = resolveChannelAvatar(channel, video, user);

  const toggleWatchLater = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    try {
      const raw = localStorage.getItem(WATCH_LATER_KEY);
      const ids: string[] = raw ? JSON.parse(raw) : [];
      const next = ids.includes(video.id) ? ids.filter((id) => id !== video.id) : [...ids, video.id];
      localStorage.setItem(WATCH_LATER_KEY, JSON.stringify(next));
      setIsWatchLater(next.includes(video.id));
    } catch {}
  };

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      const url = `${window.location.origin}${targetUrl}`;
      navigator.clipboard?.writeText(url);
      setCopiedLink(true);
      setTimeout(() => {
        setCopiedLink(false);
        setMenuOpen(false);
      }, 1000);
    }
  };

  return (
    <div className="group flex flex-col kax-panel rounded-none hover:bg-[#d6dadc] transition-colors">
      {/* Kax Window Titlebar */}
      <div className="flex h-[18px] items-center justify-between bg-[#7d929e] px-1.5 border-b border-[#141414] shadow-[inset_0_1px_0_#c9dae8] select-none">
        <span className="truncate text-[10px] font-bold text-[#ffffff] leading-none">
          {displayName}.vid
        </span>
        <span className="flex items-center gap-0.5 flex-shrink-0">
          <span className="inline-block h-[9px] w-[9px] bg-[#c5c6c6] border border-[#141414] shadow-[inset_1px_1px_0_#ffffff]" />
        </span>
      </div>

      <div className="flex flex-col gap-2 p-2">
        {/* Thumbnail Container */}
        <Link
          href={targetUrl}
          className="relative aspect-video w-full overflow-hidden rounded-none bg-[#655561] border border-[#141414] transition-all"
        >
        <img
          src={video.thumbnailUrl || "/placeholder-thumb.jpg"}
          alt={video.title || "Video thumbnail"}
          onError={(e) => {
            (e.target as HTMLImageElement).src = "/placeholder-thumb.jpg";
          }}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <button
          type="button"
          onClick={toggleWatchLater}
          title={isWatchLater ? "Saved to Watch Later" : "Save to Watch Later"}
          aria-label={isWatchLater ? "Remove from Watch Later" : "Save to Watch Later"}
          className={`absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-md bg-black/80 backdrop-blur-sm text-[#f1f1f1] transition-opacity cursor-pointer hover:bg-black ${
            isWatchLater ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          {isWatchLater ? <Check className="h-3.5 w-3.5 text-[#3ea6ff]" /> : <Clock className="h-3.5 w-3.5" />}
        </button>
        {duration > 0 && (
          <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-0.5 text-xs font-semibold text-[#f1f1f1] tracking-wide tabular-nums">
            {formatDuration(duration)}
          </span>
        )}
        {watchProgressPct > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/20">
            <div
              className="h-full bg-[#f1f1f1] transition-all"
              style={{ width: `${watchProgressPct}%` }}
            />
          </div>
        )}
      </Link>

      {/* Video Details */}
      <div className="flex gap-3 px-1">
        {/* Channel Avatar */}
        <Link
          href={`/@${cleanHandle}`}
          className="flex-shrink-0"
          title={displayName}
        >
          <div className="h-9 w-9 overflow-hidden rounded-full bg-[#181818]">
            <img
              src={resolvedAvatar}
              alt={displayName}
              className="h-full w-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
              }}
            />
          </div>
        </Link>

        {/* Title, Channel, Stats */}
        <div className="flex flex-1 flex-col min-w-0">
          <Link
            href={targetUrl}
            className="line-clamp-2 text-sm font-bold text-[#000000] group-hover:underline transition-colors"
          >
            {video.title || "Untitled Video"}
          </Link>

          <Link
            href={`/@${cleanHandle}`}
            className="mt-1 flex items-center gap-1 text-xs text-[#4f4640] hover:text-[#000000] transition-colors"
          >
            <span className="truncate">{displayName}</span>
            <VerifiedBadge subscribersCount={video.channel?.subscribersCount} className="h-3 w-3 flex-shrink-0" />
          </Link>

          <div className="flex items-center text-xs text-[#4f4640] gap-1.5 mt-0.5 tabular-nums">
            <span>{formatViews(views)}</span>
            <span>•</span>
            <span>{timeAgo}</span>
          </div>
        </div>

        {/* Action Menu */}
        <div className="relative self-start" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`p-1 hover:bg-[#d6dadc] rounded-[2px] text-[#4f4640] hover:text-[#000000] transition-opacity cursor-pointer ${
              menuOpen ? "opacity-100 bg-[#d6dadc] border border-[#141414]" : "opacity-0 group-hover:opacity-100"
            }`}
            aria-label="Options"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 w-44 rounded-[2px] bg-[#c5c6c6] border-2 border-[#141414] p-1 shadow-[inset_1px_1px_0_#ffffff,inset_-1px_-1px_0_#9c9e9f] z-30 text-xs text-[#000000]">
              <button
                type="button"
                onClick={() => {
                  toggleWatchLater();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[2px] hover:bg-[#7c909f] hover:text-white transition-colors text-left cursor-pointer"
              >
                {isWatchLater ? <Check className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                <span>{isWatchLater ? "Saved to Watch Later" : "Save to Watch Later"}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[2px] hover:bg-[#7c909f] hover:text-white transition-colors text-left cursor-pointer"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5 text-[#aaaaaa]" />}
                <span>{copiedLink ? "Link copied!" : "Copy link"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
