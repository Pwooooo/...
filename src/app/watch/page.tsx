"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import VideoPlayer, { VideoPlayerHandle } from "@/components/video/VideoPlayer";
import AdBanner from "@/components/ads/AdBanner";
import { ADSENSE_SLOT_WATCH } from "@/lib/ads";
import { parseChaptersFromDescription, splitTextWithTimestamps } from "@/lib/timestamps";
import { formatDistanceToNow } from "date-fns";
import { useMiniPlayer } from "@/context/MiniPlayerContext";
import {
  ThumbsUp,
  ThumbsDown,
  Share2,
  Bookmark,
  MoreHorizontal,
  Bell,
  CheckCircle2,
  Layers,
  Sparkles,
  Play,
  Check,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
  Scissors,
  ListPlus,
  FileText,
  Flag,
  Pin,
  Heart,
  MoreVertical,
  Pencil,
  Trash2,
  PictureInPicture2,
  Maximize2,
} from "lucide-react";
import { cn, formatDuration, formatViews, formatTimeAgo, formatSubscribers } from "@/lib/utils";
import { ALL_VIDEOS, SAMPLE_CHAPTERS, SAMPLE_HIGHLIGHTS } from "@/lib/mock-data";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { findUserByHandle, resolveChannelAvatar } from "@/lib/user-validation";
import VerifiedBadge from "@/components/common/VerifiedBadge";
import {
  getUserVideos,
  getVideoBlob,
  getAllCombinedVideos,
  getBaseVideos,
  fetchServerVideos,
  isShortVideo,
  recordVideoView,
  syncVideoVote,
  syncVideoComments,
} from "@/lib/video-storage";
import { VideoItem } from "@/types";

function WatchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const videoId = searchParams.get("v") || "";
  const initialTimestamp = parseInt(searchParams.get("t") || "0", 10);
  const { activeVideo, closeMiniPlayer, openMiniPlayer, currentTime: miniPlayerTime } = useMiniPlayer();
  const [restoredSeekTime, setRestoredSeekTime] = useState<number>(0);
  const playerRef = useRef<VideoPlayerHandle>(null);
  const chaptersPanelRef = useRef<HTMLDivElement>(null);

  const [isTheaterMode, setIsTheaterMode] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        return localStorage.getItem("entropy_theater_mode") === "true";
      } catch {}
    }
    return false;
  });

  const handleToggleTheater = () => {
    setIsTheaterMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("entropy_theater_mode", String(next));
      } catch {}
      return next;
    });
  };

  const [currentVideo, setCurrentVideo] = useState<VideoItem | null>(() => {
    const combined = getAllCombinedVideos();
    const found = combined.find((v) => v.id === videoId);
    if (found) return found;
    const base = getBaseVideos();
    return base.find((v) => v.id === videoId) || combined.find((v) => !isShortVideo(v)) || combined[0] || null;
  });
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState<string | null>(null);
  const [hasFreshServerVideo, setHasFreshServerVideo] = useState(false);
  const [allRecommendedVideos, setAllRecommendedVideos] = useState<VideoItem[]>(() => {
    const combined = getAllCombinedVideos();
    return combined.filter((v) => v.id !== videoId && !isShortVideo(v));
  });

  const handleOpenMiniPlayer = () => {
    if (!currentVideo) return;
    const curTime = playerRef.current?.getCurrentTime() || 0;
    const isPlaying = playerRef.current ? !playerRef.current.isPaused() : true;
    openMiniPlayer(currentVideo, curTime, isPlaying);
  };

  const handleRestoreFromMiniPlayer = () => {
    if (miniPlayerTime > 0) {
      setRestoredSeekTime(Math.floor(miniPlayerTime));
    }
    closeMiniPlayer();
  };

  // Close floating mini player ONLY if user opened a DIFFERENT video on the watch page
  useEffect(() => {
    if (activeVideo && videoId && activeVideo.id !== videoId) {
      closeMiniPlayer();
    }
  }, [activeVideo, videoId, closeMiniPlayer]);

  // Jump to timestamp query param ?t=...
  useEffect(() => {
    if (initialTimestamp > 0) {
      const timer = setTimeout(() => {
        playerRef.current?.seekTo(initialTimestamp);
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [initialTimestamp, videoId]);

  useEffect(() => {
    let isCancelled = false;
    let activeBlobUrl: string | null = null;
    setHasFreshServerVideo(false);

    const applyVideo = async (video: VideoItem) => {
      if (isCancelled) return;
      setCurrentVideo(video);

      // Check local IndexedDB first for instant zero-latency playback
      const localBlob = await getVideoBlob(video.id);
      if (!isCancelled && localBlob) {
        const url = URL.createObjectURL(localBlob);
        activeBlobUrl = url;
        setResolvedVideoUrl(url);
        return;
      }

      if (video.rawVideoUrl) {
        let streamUrl = video.rawVideoUrl;
        if (
          streamUrl.includes("tigrisfiles.io") ||
          streamUrl.includes("storage.tigris.dev") ||
          streamUrl.includes("tigrisbucket.io") ||
          streamUrl.includes("tigrisblob.io")
        ) {
          try {
            const u = new URL(streamUrl);
            const key = u.pathname.replace(/^\/+/, "");
            streamUrl = `/api/tigris/serve?key=${encodeURIComponent(key)}`;
          } catch {}
        }
        setResolvedVideoUrl(streamUrl);
      } else if (video.id.startsWith("v-srv-") || video.id.startsWith("v-user-") || video.id) {
        setResolvedVideoUrl(`/api/videos/${video.id}/stream`);
      } else {
        setResolvedVideoUrl(
          video.masterPlaylistUrl || video.rawVideoUrl || "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"
        );
      }
    };

    const combined = getAllCombinedVideos();
    const found = combined.find((v) => v.id === videoId);

    if (found) {
      if (isShortVideo(found)) {
        window.location.replace(`/shorts?id=${found.id}`);
        return;
      }
      applyVideo(found);
    }

    fetchServerVideos(true).then((serverVideos) => {
      if (isCancelled) return;
      setHasFreshServerVideo(true);
      const allCurrent = getAllCombinedVideos();
      const srvFound =
        (Array.isArray(serverVideos) ? serverVideos.find((v) => v.id === videoId) : undefined) ||
        allCurrent.find((v) => v.id === videoId);
      if (srvFound) {
        if (isShortVideo(srvFound)) {
          window.location.replace(`/shorts?id=${srvFound.id}`);
          return;
        }
        applyVideo(srvFound);
      }
      const list = Array.isArray(serverVideos) && serverVideos.length > 0 ? serverVideos : allCurrent;
      setAllRecommendedVideos(list.filter((v) => v.id !== videoId && !isShortVideo(v)));
    });

    const handleVideosUpdated = () => {
      if (isCancelled) return;
      const combined = getAllCombinedVideos();
      const match = combined.find((v) => v.id === videoId);
      if (match) {
        if (isShortVideo(match)) {
          window.location.replace(`/shorts?id=${match.id}`);
          return;
        }
        applyVideo(match);
      }
      setAllRecommendedVideos(combined.filter((v) => v.id !== (match ? match.id : videoId) && !isShortVideo(v)));
    };

    window.addEventListener("entropy_videos_updated", handleVideosUpdated);

    return () => {
      isCancelled = true;
      window.removeEventListener("entropy_videos_updated", handleVideosUpdated);
      if (activeBlobUrl) {
        URL.revokeObjectURL(activeBlobUrl);
      }
    };
  }, [videoId]);

  const chapters =
    currentVideo?.chapters && currentVideo.chapters.length > 0
      ? currentVideo.chapters
      : parseChaptersFromDescription(currentVideo?.description);
  const highlights = currentVideo?.highlights || [];

  const { user, openAuthModal } = useAuth();
  const uHandle = (user?.handle || user?.name || "").replace(/^@/, "").toLowerCase();
  const vHandle = (currentVideo?.channel?.handle || currentVideo?.channel?.displayName || "").replace(/^@/, "").toLowerCase();
  const isOwnVideo = Boolean(
    user &&
      ((vHandle && uHandle && vHandle === uHandle) ||
        (currentVideo?.channel?.id &&
          user?.id &&
          user.id !== "u-user" &&
          currentVideo.channel.id === user.id))
  );

  const isChannelOwner = isOwnVideo;
  const isAdminZero =
    (user?.handle || "").replace(/^@/, "").trim().toLowerCase() === "0" ||
    (user?.id || "").trim().toLowerCase() === "u-1792083556851";

  const [currentPlaybackTime, setCurrentPlaybackTime] = useState(0);
  const [isChaptersPanelOpen, setIsChaptersPanelOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [likes, setLikes] = useState(0);
  const [dislikes, setDislikes] = useState(0);
  const [hasLiked, setHasLiked] = useState(false);
  const [hasDisliked, setHasDisliked] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  interface CommentReply {
    id: string;
    user: string;
    userHandle?: string;
    userId?: string;
    avatar: string;
    content: string;
    timeAgo: string;
    createdAt?: number;
    likes: number;
    dislikes?: number;
    isEdited?: boolean;
    isHearted?: boolean;
    heartedBy?: string;
    heartedByHandle?: string;
  }

  interface CommentItem {
    id: string;
    user: string;
    userHandle?: string;
    userId?: string;
    avatar: string;
    content: string;
    timeAgo: string;
    createdAt?: number;
    likes: number;
    dislikes: number;
    isPinned?: boolean;
    isHearted?: boolean;
    isEdited?: boolean;
    pinnedBy?: string;
    pinnedByHandle?: string;
    heartedBy?: string;
    heartedByHandle?: string;
    replies?: CommentReply[];
  }

  const isCommentAuthor = (item?: { user?: string; userHandle?: string; userId?: string } | null): boolean => {
    if (!user || !item) return false;
    if (item.userId && user.id && user.id !== "u-user" && item.userId === user.id) return true;
    const itemH = (item.userHandle || "").replace(/^@/, "").trim().toLowerCase();
    const curH = (user.handle || "").replace(/^@/, "").trim().toLowerCase();
    if (itemH && curH && itemH !== "guest" && itemH === curH) return true;
    const itemU = (item.user || "").trim().toLowerCase();
    const curN = (user.name || "").trim().toLowerCase();
    if (itemU && itemU !== "guest user" && ((curN && itemU === curN) || (curH && itemU === curH))) return true;
    return false;
  };

  const [commentText, setCommentText] = useState("");
  const [commentVotes, setCommentVotes] = useState<Record<string, "like" | "dislike">>({});
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});
  const [replyVotes, setReplyVotes] = useState<Record<string, "like" | "dislike">>({});
  const [activeMenuCommentId, setActiveMenuCommentId] = useState<string | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [activeMenuReplyId, setActiveMenuReplyId] = useState<string | null>(null);
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [editingReplyContent, setEditingReplyContent] = useState("");

  const getProfileLink = (username?: string, userHandle?: string) => {
    if (userHandle) {
      return `/@${userHandle.replace(/^@/, "")}`;
    }
    if (!username) return "/profile";
    const clean = username.replace(/^@/, "").trim();
    if (
      currentVideo?.channel &&
      (clean === currentVideo.channel.displayName ||
        clean === currentVideo.channel.handle?.replace(/^@/, ""))
    ) {
      return `/@${(currentVideo.channel.handle || currentVideo.channel.displayName || clean).replace(/^@/, "")}`;
    }
    return `/@${encodeURIComponent(clean)}`;
  };

  const getLatestAvatar = (
    rawAvatar?: string,
    userHandle?: string,
    userName?: string,
    userId?: string
  ): string => {
    const cleanHandle = (userHandle || "").replace(/^@/, "").trim().toLowerCase();
    const cleanName = (userName || "").trim().toLowerCase();
    const currentCleanHandle = (user?.handle || "").replace(/^@/, "").trim().toLowerCase();
    const currentCleanName = (user?.name || "").trim().toLowerCase();

    // 1. If it's the currently logged-in user, always use their latest avatar!
    if (
      user &&
      ((userId && user.id && user.id !== "u-user" && user.id === userId) ||
        (cleanHandle && currentCleanHandle && cleanHandle === currentCleanHandle) ||
        (!cleanHandle && cleanName && currentCleanName && (cleanName === currentCleanName || cleanName === currentCleanHandle)))
    ) {
      if (user.avatarUrl && user.avatarUrl !== "/default-avatar.png") return user.avatarUrl;
      if (user.avatar && user.avatar !== "/default-avatar.png") return user.avatar;
    }

    // 2. Fallback to stored avatar on comment if valid
    if (rawAvatar && rawAvatar !== "/default-avatar.png") {
      return rawAvatar;
    }

    // 3. Check registered users by handle or name
    if (cleanHandle || cleanName) {
      const found = findUserByHandle(cleanHandle || cleanName);
      if (found?.avatarUrl && found.avatarUrl !== "/default-avatar.png") return found.avatarUrl;
      if (found?.avatar && found.avatar !== "/default-avatar.png") return found.avatar;
    }

    // 4. If matches current video channel
    if (currentVideo?.channel) {
      const chHandle = (currentVideo.channel.handle || "").replace(/^@/, "").trim().toLowerCase();
      const chName = (currentVideo.channel.displayName || "").trim().toLowerCase();
      if (
        (cleanHandle && cleanHandle === chHandle) ||
        (cleanName && (cleanName === chName || cleanName === chHandle))
      ) {
        if (currentVideo.channel.avatarUrl && currentVideo.channel.avatarUrl !== "/default-avatar.png") {
          return currentVideo.channel.avatarUrl;
        }
      }
    }

    return rawAvatar || "/default-avatar.png";
  };

  const getHeartAvatar = (heartedBy?: string, heartedByHandle?: string): string => {
    const cleanHearterHandle = (heartedByHandle || "").replace(/^@/, "").trim().toLowerCase();
    const cleanHearterName = (heartedBy || "").trim().toLowerCase();
    const userHandle = (user?.handle || "").replace(/^@/, "").trim().toLowerCase();
    const userName = (user?.name || "").trim().toLowerCase();
    const channelHandle = (currentVideo?.channel?.handle || "").replace(/^@/, "").trim().toLowerCase();
    const channelName = (currentVideo?.channel?.displayName || "").trim().toLowerCase();

    const isUserTheCreator =
      isChannelOwner ||
      (user && channelHandle && userHandle === channelHandle) ||
      (user && channelName && userName === channelName);

    // 1. If user is the creator or matches hearter, use their avatar!
    if (
      user &&
      (isUserTheCreator ||
        (cleanHearterHandle && cleanHearterHandle === userHandle) ||
        (cleanHearterName && (cleanHearterName === userName || cleanHearterName === userHandle)))
    ) {
      if (user.avatarUrl && user.avatarUrl !== "/default-avatar.png") return user.avatarUrl;
      if (user.avatar && user.avatar !== "/default-avatar.png") return user.avatar;
    }

    // 2. If the current video channel has an avatar
    if (currentVideo?.channel?.avatarUrl && currentVideo.channel.avatarUrl !== "/default-avatar.png") {
      return currentVideo.channel.avatarUrl;
    }

    // 3. Check registered users by channel handle or hearter handle
    const handleToLookup = cleanHearterHandle || channelHandle || cleanHearterName || channelName;
    if (handleToLookup) {
      const found = findUserByHandle(handleToLookup);
      if (found?.avatarUrl && found.avatarUrl !== "/default-avatar.png") return found.avatarUrl;
      if (found?.avatar && found.avatar !== "/default-avatar.png") return found.avatar;
    }

    return currentVideo?.channel?.avatarUrl || "/default-avatar.png";
  };

  const getCommentDisplayTime = (timeAgo?: string, createdAt?: number | string, id?: string): string => {
    if (createdAt) {
      return formatTimeAgo(createdAt);
    }
    if (id) {
      const match = id.match(/^(?:c|r)-(\d{13,})/);
      if (match && match[1]) {
        const ts = parseInt(match[1], 10);
        if (!isNaN(ts) && ts > 1600000000000) {
          return formatTimeAgo(ts);
        }
      }
    }
    if (timeAgo && timeAgo !== "Just now") {
      return timeAgo;
    }
    return "Just now";
  };

  useEffect(() => {
    if (!currentVideo) {
      setLikes(0);
      setDislikes(0);
      setHasLiked(false);
      setHasDisliked(false);
      setComments([]);
      return;
    }

    // Record a view once per session when watching a video
    recordVideoView(currentVideo.id).then((newViewCount) => {
      if (typeof newViewCount === "number") {
        setCurrentVideo((prev) => (prev && prev.id === currentVideo.id ? { ...prev, viewCount: newViewCount } : prev));
      }
    });

    // Save to Watch History (deduped, most recent first)
    try {
      const rawHistory = localStorage.getItem("entropy_watch_history");
      const existing: VideoItem[] = rawHistory ? JSON.parse(rawHistory) : [];
      const historyEntry: VideoItem = {
        ...currentVideo,
        thumbnailUrl: currentVideo.thumbnailUrl?.startsWith("data:") ? "" : currentVideo.thumbnailUrl,
        comments: undefined,
      };
      const nextHistory = [
        historyEntry,
        ...(Array.isArray(existing) ? existing : []).filter((v) => v?.id && v.id !== currentVideo.id),
      ].slice(0, 100);
      localStorage.setItem("entropy_watch_history", JSON.stringify(nextHistory));
    } catch {}

    // Hydrate Watch Later saved state
    try {
      const rawWl = localStorage.getItem("entropy_watch_later_ids");
      const wlIds: string[] = rawWl ? JSON.parse(rawWl) : [];
      setIsSaved(Array.isArray(wlIds) && wlIds.includes(currentVideo.id));
    } catch {}

    try {
      const storedLikesRaw = localStorage.getItem(`entropy_video_likes_${currentVideo.id}`);
      const storedDislikesRaw = localStorage.getItem(`entropy_video_dislikes_${currentVideo.id}`);
      const userVote = localStorage.getItem(`entropy_video_vote_${currentVideo.id}`);

      const srvLikes = typeof currentVideo.likesCount === "number" ? currentVideo.likesCount : null;
      const srvDislikes = typeof currentVideo.dislikesCount === "number" ? currentVideo.dislikesCount : null;
      const localLikes = storedLikesRaw ? parseInt(storedLikesRaw, 10) || 0 : 0;
      const localDislikes = storedDislikesRaw ? parseInt(storedDislikesRaw, 10) || 0 : 0;

      const resolvedLikes = srvLikes !== null && srvLikes > 0 ? srvLikes : Math.max(srvLikes ?? 0, localLikes);
      const resolvedDislikes = srvDislikes !== null && srvDislikes > 0 ? srvDislikes : Math.max(srvDislikes ?? 0, localDislikes);

      setLikes(resolvedLikes);
      setDislikes(resolvedDislikes);
      setHasLiked(userVote === "like");
      setHasDisliked(userVote === "dislike");

      // If local had likes/dislikes not yet on server, sync them once
      if ((srvLikes === null || srvLikes === 0) && localLikes > 0) {
        syncVideoVote(currentVideo.id, localLikes, 0, localLikes, resolvedDislikes);
      }

      const chHandle = (currentVideo.channel?.handle || "").replace(/^@/, "").trim().toLowerCase();
      const checkSub = () => {
        if (!chHandle) return;
        try {
          setIsSubscribed(localStorage.getItem(`entropy_subscribed_${chHandle}`) === "true");
        } catch {}
      };
      checkSub();
      window.addEventListener("entropy_subscriptions_updated", checkSub);
      window.addEventListener("storage", checkSub);

      const cleanCommentList = (arr: CommentItem[]) =>
        arr.filter((c: CommentItem) => {
          if (!c || typeof c !== "object") return false;
          if (c.id?.startsWith("c-pinned-") && c.content?.includes("Welcome to the video")) return false;
          if (c.user === "alex_dev" || c.userHandle === "alex_dev") return false;
          if (c.user === "design_lead" || c.userHandle === "design_lead") return false;
          if (c.user === "Entropy Fan" || c.userHandle === "entropy_fan") return false;
          return true;
        });

      const srvComments = Array.isArray(currentVideo.comments) ? cleanCommentList(currentVideo.comments as CommentItem[]) : null;
      let localComments: CommentItem[] = [];
      const stored = localStorage.getItem(`entropy_comments_${currentVideo.id}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            localComments = cleanCommentList(parsed);
          }
        } catch {}
      }

      if (hasFreshServerVideo) {
        const fresh = srvComments || [];
        setComments(fresh);
        localStorage.setItem(`entropy_comments_${currentVideo.id}`, JSON.stringify(fresh));
        return;
      }

      if (srvComments && srvComments.length > 0) {
        setComments(srvComments);
        localStorage.setItem(`entropy_comments_${currentVideo.id}`, JSON.stringify(srvComments));
        return;
      } else if (localComments.length > 0) {
        setComments(localComments);
        return;
      }

      setComments([]);
    } catch {
      setLikes(0);
      setDislikes(0);
      setHasLiked(false);
      setHasDisliked(false);
      setComments([]);
    }
  }, [currentVideo?.id, currentVideo?.likesCount, currentVideo?.dislikesCount, currentVideo?.comments, hasFreshServerVideo]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleLike = () => {
    if (!currentVideo) return;
    let newLikes = likes;
    let newDislikes = dislikes;
    let likeDelta = 0;
    let dislikeDelta = 0;
    let newVote: "like" | null = null;

    if (hasLiked) {
      setHasLiked(false);
      likeDelta = -1;
      newLikes = Math.max(0, likes - 1);
      setLikes(newLikes);
    } else {
      setHasLiked(true);
      newVote = "like";
      likeDelta = 1;
      if (hasDisliked) {
        setHasDisliked(false);
        dislikeDelta = -1;
        newDislikes = Math.max(0, dislikes - 1);
        setDislikes(newDislikes);
      }
      newLikes = likes + 1;
      setLikes(newLikes);
      showToast("Added to Liked videos");
    }

    try {
      localStorage.setItem(`entropy_video_likes_${currentVideo.id}`, newLikes.toString());
      localStorage.setItem(`entropy_video_dislikes_${currentVideo.id}`, newDislikes.toString());
      if (newVote) {
        localStorage.setItem(`entropy_video_vote_${currentVideo.id}`, newVote);
      } else {
        localStorage.removeItem(`entropy_video_vote_${currentVideo.id}`);
      }
    } catch {}

    syncVideoVote(currentVideo.id, likeDelta, dislikeDelta, newLikes, newDislikes);
  };

  const handleDislike = () => {
    if (!currentVideo) return;
    let newLikes = likes;
    let newDislikes = dislikes;
    let likeDelta = 0;
    let dislikeDelta = 0;
    let newVote: "dislike" | null = null;

    if (hasDisliked) {
      setHasDisliked(false);
      dislikeDelta = -1;
      newDislikes = Math.max(0, dislikes - 1);
      setDislikes(newDislikes);
    } else {
      setHasDisliked(true);
      newVote = "dislike";
      dislikeDelta = 1;
      if (hasLiked) {
        setHasLiked(false);
        likeDelta = -1;
        newLikes = Math.max(0, likes - 1);
        setLikes(newLikes);
      }
      newDislikes = dislikes + 1;
      setDislikes(newDislikes);
      showToast("Feedback recorded");
    }

    try {
      localStorage.setItem(`entropy_video_likes_${currentVideo.id}`, newLikes.toString());
      localStorage.setItem(`entropy_video_dislikes_${currentVideo.id}`, newDislikes.toString());
      if (newVote) {
        localStorage.setItem(`entropy_video_vote_${currentVideo.id}`, newVote);
      } else {
        localStorage.removeItem(`entropy_video_vote_${currentVideo.id}`);
      }
    } catch {}

    syncVideoVote(currentVideo.id, likeDelta, dislikeDelta, newLikes, newDislikes);
  };

  const handleCommentLike = (commentId: string) => {
    if (!currentVideo) return;
    const vidId = currentVideo.id;
    setCommentVotes((prev) => {
      const current = prev[commentId];
      const newVotes = { ...prev };
      let updatedComments: CommentItem[];
      if (current === "like") {
        delete newVotes[commentId];
        updatedComments = comments.map((c) =>
          c.id === commentId ? { ...c, likes: Math.max(0, c.likes - 1) } : c
        );
      } else {
        newVotes[commentId] = "like";
        updatedComments = comments.map((c) => {
          if (c.id === commentId) {
            return {
              ...c,
              likes: c.likes + 1,
              dislikes: current === "dislike" ? Math.max(0, c.dislikes - 1) : c.dislikes,
            };
          }
          return c;
        });
      }
      setComments(updatedComments);
      syncVideoComments(vidId, updatedComments);
      return newVotes;
    });
  };

  const handleCommentDislike = (commentId: string) => {
    if (!currentVideo) return;
    const vidId = currentVideo.id;
    setCommentVotes((prev) => {
      const current = prev[commentId];
      const newVotes = { ...prev };
      let updatedComments: CommentItem[];
      if (current === "dislike") {
        delete newVotes[commentId];
        updatedComments = comments.map((c) =>
          c.id === commentId ? { ...c, dislikes: Math.max(0, c.dislikes - 1) } : c
        );
      } else {
        newVotes[commentId] = "dislike";
        updatedComments = comments.map((c) => {
          if (c.id === commentId) {
            return {
              ...c,
              dislikes: c.dislikes + 1,
              likes: current === "like" ? Math.max(0, c.likes - 1) : c.likes,
            };
          }
          return c;
        });
      }
      setComments(updatedComments);
      syncVideoComments(vidId, updatedComments);
      return newVotes;
    });
  };

  const handleTogglePin = (commentId: string) => {
    if (!currentVideo || !isChannelOwner) return;
    const vidId = currentVideo.id;
    const target = comments.find((c) => c.id === commentId);
    if (!target) return;
    const willBePinned = !target.isPinned;
    const creatorName = currentVideo.channel?.displayName || currentVideo.channel?.handle || "Creator";

    const updated = comments.map((c) => {
      if (c.id === commentId) {
        return {
          ...c,
          isPinned: willBePinned,
          pinnedBy: willBePinned ? creatorName : undefined,
        };
      }
      return willBePinned ? { ...c, isPinned: false } : c;
    });

    setComments(updated);
    syncVideoComments(vidId, updated);
    showToast(willBePinned ? "📌 Comment pinned to the top" : "Comment unpinned");
  };

  const handleToggleHeart = (commentId: string) => {
    if (!currentVideo || !isChannelOwner) return;
    const vidId = currentVideo.id;
    const creatorName = (isChannelOwner && user?.name) ? user.name : (currentVideo.channel?.displayName || currentVideo.channel?.handle || "Creator");
    const creatorHandle = (isChannelOwner && user?.handle) ? user.handle : (currentVideo.channel?.handle || creatorName);

    setComments((prevComments) => {
      const target = prevComments.find((c) => c.id === commentId);
      if (!target) return prevComments;
      const willBeHearted = !target.isHearted;

      const updated = prevComments.map((c) => {
        if (c.id === commentId) {
          return {
            ...c,
            isHearted: willBeHearted,
            heartedBy: willBeHearted ? creatorName : undefined,
            heartedByHandle: willBeHearted ? creatorHandle : undefined,
          };
        }
        return c;
      });

      syncVideoComments(vidId, updated);
      return updated;
    });
    showToast("❤️ Creator heart updated");
  };

  const handleToggleReplyHeart = (commentId: string, replyId: string) => {
    if (!currentVideo || !isChannelOwner) return;
    const vidId = currentVideo.id;
    const creatorName = (isChannelOwner && user?.name) ? user.name : (currentVideo.channel?.displayName || currentVideo.channel?.handle || "Creator");
    const creatorHandle = (isChannelOwner && user?.handle) ? user.handle : (currentVideo.channel?.handle || creatorName);

    setComments((prevComments) => {
      const targetComment = prevComments.find((c) => c.id === commentId);
      if (!targetComment) return prevComments;
      const targetReply = (targetComment.replies || []).find((r) => r.id === replyId);
      if (!targetReply) return prevComments;

      const willBeHearted = !targetReply.isHearted;

      const updated = prevComments.map((c) => {
        if (c.id !== commentId) return c;
        const updatedReplies = (c.replies || []).map((r) => {
          if (r.id !== replyId) return r;
          return {
            ...r,
            isHearted: willBeHearted,
            heartedBy: willBeHearted ? creatorName : undefined,
            heartedByHandle: willBeHearted ? creatorHandle : undefined,
          };
        });
        return { ...c, replies: updatedReplies };
      });

      syncVideoComments(vidId, updated);
      return updated;
    });
    showToast("❤️ Creator heart updated");
  };

  const handleDeleteComment = (commentId: string) => {
    if (!currentVideo) return;
    const target = comments.find((c) => c.id === commentId);
    if (!target || (!isCommentAuthor(target) && !isChannelOwner && !isAdminZero)) return;
    const vidId = currentVideo.id;
    const updated = comments.filter((c) => c.id !== commentId);
    setComments(updated);
    setCurrentVideo((prev) => (prev ? { ...prev, comments: updated } : prev));
    syncVideoComments(vidId, updated);
    showToast("Comment deleted");
  };

  const handleSaveEdit = (commentId: string) => {
    if (!currentVideo || !editingContent.trim()) return;
    const target = comments.find((c) => c.id === commentId);
    if (!target || !isCommentAuthor(target)) return;
    const vidId = currentVideo.id;
    const updated = comments.map((c) => {
      if (c.id === commentId) {
        return {
          ...c,
          content: editingContent.trim(),
          isEdited: true,
        };
      }
      return c;
    });
    setComments(updated);
    syncVideoComments(vidId, updated);
    setEditingCommentId(null);
    setEditingContent("");
    showToast("Comment edited");
  };

  const handleDeleteReply = (commentId: string, replyId: string) => {
    if (!currentVideo) return;
    const parent = comments.find((c) => c.id === commentId);
    const targetReply = parent?.replies?.find((r) => r.id === replyId);
    if (!targetReply || (!isCommentAuthor(targetReply) && !isChannelOwner && !isAdminZero)) return;
    const vidId = currentVideo.id;
    const updated = comments.map((c) => {
      if (c.id === commentId && c.replies) {
        return {
          ...c,
          replies: c.replies.filter((r) => r.id !== replyId),
        };
      }
      return c;
    });
    setComments(updated);
    setCurrentVideo((prev) => (prev ? { ...prev, comments: updated } : prev));
    syncVideoComments(vidId, updated);
    showToast("Reply deleted");
  };

  const handleSaveReplyEdit = (commentId: string, replyId: string) => {
    if (!currentVideo || !editingReplyContent.trim()) return;
    const parent = comments.find((c) => c.id === commentId);
    const targetReply = parent?.replies?.find((r) => r.id === replyId);
    if (!targetReply || !isCommentAuthor(targetReply)) return;
    const vidId = currentVideo.id;
    const updated = comments.map((c) => {
      if (c.id === commentId && c.replies) {
        return {
          ...c,
          replies: c.replies.map((r) =>
            r.id === replyId
              ? { ...r, content: editingReplyContent.trim(), isEdited: true }
              : r
          ),
        };
      }
      return c;
    });
    setComments(updated);
    syncVideoComments(vidId, updated);
    setEditingReplyId(null);
    setEditingReplyContent("");
    showToast("Reply edited");
  };

  const handleToggleReply = (commentId: string) => {
    if (replyingToId === commentId) {
      setReplyingToId(null);
      setReplyText("");
    } else {
      setReplyingToId(commentId);
      setReplyText("");
    }
  };

  const handleAddReply = (commentId: string) => {
    if (!currentVideo || !replyText.trim()) return;
    const vidId = currentVideo.id;
    const userHandle = user?.handle
      ? user.handle.replace(/^@/, "")
      : user?.name
      ? user.name.toLowerCase().replace(/\s+/g, "_")
      : "guest";
    const now = Date.now();
    const newReply: CommentReply = {
      id: `r-${now}`,
      user: user ? user.name : "Guest User",
      userHandle,
      userId: user?.id,
      avatar: user?.avatarUrl || user?.avatar || "/default-avatar.png",
      content: replyText.trim(),
      createdAt: now,
      timeAgo: "Just now",
      likes: 0,
      dislikes: 0,
    };

    const updated = comments.map((c) => {
      if (c.id === commentId) {
        return {
          ...c,
          replies: [...(c.replies || []), newReply],
        };
      }
      return c;
    });

    setComments(updated);
    syncVideoComments(vidId, updated);
    setReplyText("");
    setReplyingToId(null);
    setExpandedReplies((prev) => ({ ...prev, [commentId]: true }));
    showToast("Reply published");
  };

  const toggleExpandReplies = (commentId: string) => {
    setExpandedReplies((prev) => ({ ...prev, [commentId]: !prev[commentId] }));
  };

  const handleReplyLike = (commentId: string, replyId: string) => {
    if (!currentVideo) return;
    const vidId = currentVideo.id;
    setReplyVotes((prev) => {
      const current = prev[replyId];
      const newVotes = { ...prev };
      let updatedComments: CommentItem[];

      if (current === "like") {
        delete newVotes[replyId];
        updatedComments = comments.map((c) => {
          if (c.id === commentId && c.replies) {
            return {
              ...c,
              replies: c.replies.map((r) =>
                r.id === replyId ? { ...r, likes: Math.max(0, r.likes - 1) } : r
              ),
            };
          }
          return c;
        });
      } else {
        newVotes[replyId] = "like";
        updatedComments = comments.map((c) => {
          if (c.id === commentId && c.replies) {
            return {
              ...c,
              replies: c.replies.map((r) => {
                if (r.id === replyId) {
                  return {
                    ...r,
                    likes: r.likes + 1,
                    dislikes: current === "dislike" ? Math.max(0, (r.dislikes || 0) - 1) : r.dislikes,
                  };
                }
                return r;
              }),
            };
          }
          return c;
        });
      }

      setComments(updatedComments);
      syncVideoComments(vidId, updatedComments);
      return newVotes;
    });
  };

  const handleReplyDislike = (commentId: string, replyId: string) => {
    if (!currentVideo) return;
    const vidId = currentVideo.id;
    setReplyVotes((prev) => {
      const current = prev[replyId];
      const newVotes = { ...prev };
      let updatedComments: CommentItem[];

      if (current === "dislike") {
        delete newVotes[replyId];
        updatedComments = comments.map((c) => {
          if (c.id === commentId && c.replies) {
            return {
              ...c,
              replies: c.replies.map((r) =>
                r.id === replyId ? { ...r, dislikes: Math.max(0, (r.dislikes || 0) - 1) } : r
              ),
            };
          }
          return c;
        });
      } else {
        newVotes[replyId] = "dislike";
        updatedComments = comments.map((c) => {
          if (c.id === commentId && c.replies) {
            return {
              ...c,
              replies: c.replies.map((r) => {
                if (r.id === replyId) {
                  return {
                    ...r,
                    dislikes: (r.dislikes || 0) + 1,
                    likes: current === "like" ? Math.max(0, r.likes - 1) : r.likes,
                  };
                }
                return r;
              }),
            };
          }
          return c;
        });
      }

      setComments(updatedComments);
      syncVideoComments(vidId, updatedComments);
      return newVotes;
    });
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href);
      showToast("Video link copied to clipboard!");
    }
  };

  const handleToggleSubscribe = () => {
    if (!currentVideo?.channel) return;
    const chHandle = (currentVideo.channel.handle || "").replace(/^@/, "").trim().toLowerCase();
    const next = !isSubscribed;
    setIsSubscribed(next);
    if (typeof window !== "undefined" && chHandle) {
      try {
        localStorage.setItem(`entropy_subscribed_${chHandle}`, next ? "true" : "false");
        window.dispatchEvent(new Event("entropy_subscriptions_updated"));
      } catch {}
    }
    showToast(next ? `Subscribed to @${currentVideo.channel.handle}` : "Subscription removed");
  };

  const handleSeekToChapter = (seconds: number) => {
    playerRef.current?.seekTo(seconds);
    showToast(`Jumped to ${formatDuration(seconds)}`);
  };

  const renderTextWithTimestamps = (text?: string | null) => {
    if (!text) return null;
    const segments = splitTextWithTimestamps(text);
    return segments.map((seg, idx) =>
      seg.type === "timestamp" ? (
        <button
          key={`${seg.label}-${idx}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleSeekToChapter(seg.seconds);
            if (typeof window !== "undefined") {
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
          className="text-white hover:text-zinc-300 hover:underline font-semibold tabular-nums cursor-pointer"
        >
          {seg.label}
        </button>
      ) : (
        <React.Fragment key={idx}>{seg.value}</React.Fragment>
      )
    );
  };

  const handleToggleChapters = () => {
    setIsChaptersPanelOpen((prev) => {
      const next = !prev;
      if (next) {
        showToast("Opened Chapters & Most Watched Parts");
        setTimeout(() => {
          chaptersPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 100);
      }
      return next;
    });
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentVideo) return;
    if (!commentText.trim()) return;

    const userHandle = user?.handle
      ? user.handle.replace(/^@/, "")
      : user?.name
      ? user.name.toLowerCase().replace(/\s+/g, "_")
      : "guest";
    const rawAvatar = user?.avatarUrl || user?.avatar || "/default-avatar.png";
    const safeAvatar =
      rawAvatar.startsWith("data:") && rawAvatar.length > 4096
        ? "/default-avatar.png"
        : rawAvatar;
    const now = Date.now();
    const newComment: CommentItem = {
      id: `c-${now}`,
      user: user ? user.name : "Guest User",
      userHandle,
      userId: user?.id,
      avatar: safeAvatar,
      content: commentText.trim(),
      createdAt: now,
      timeAgo: "Just now",
      likes: 0,
      dislikes: 0,
    };

    const updated = [newComment, ...comments];
    setComments(updated);
    syncVideoComments(currentVideo.id, updated);
    setCommentText("");
    showToast("Comment published");
  };

  if (!currentVideo) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
        <div className="h-16 w-16 rounded-full bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-zinc-500 mb-4 shadow-inner">
          <Play className="h-7 w-7 text-zinc-400 ml-0.5" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Video not found</h2>
        <p className="text-xs text-zinc-400 mb-6 max-w-sm">
          This video does not exist or is no longer available.
        </p>
        <Link
          href="/"
          className="btn-white px-6 py-2.5 text-xs font-semibold"
        >
          Explore Videos
        </Link>
      </div>
    );
  }

  return (
    <div className={`w-full transition-all duration-300 relative ${isTheaterMode ? "bg-black" : "max-w-[1720px] mx-auto px-4 lg:px-6 py-4"}`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-white text-black px-4 py-2.5 rounded-xl font-semibold text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <Check className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div
        className={`grid gap-6 ${
          isTheaterMode
            ? "grid-cols-1 lg:grid-cols-[1fr_400px] lg:grid-rows-[auto_1fr] max-w-[1920px] mx-auto"
            : "grid-cols-1 lg:grid-cols-[1fr_400px] lg:grid-rows-[auto_1fr]"
        }`}
      >
        {/* 1. Video Player Container */}
        <div
          className={
            isTheaterMode
              ? "col-span-full w-full bg-black border-b border-zinc-900/80 flex justify-center pb-2"
              : "col-span-1 lg:col-start-1 lg:row-start-1"
          }
        >
          <div
            className={
              isTheaterMode
                ? "w-full max-w-[1920px] max-h-[82vh] aspect-video flex items-center justify-center"
                : "w-full"
            }
          >
            {activeVideo && activeVideo.id === currentVideo.id ? (
              <div className="w-full aspect-video rounded-2xl bg-zinc-950/80 border border-white/10 flex flex-col items-center justify-center p-6 text-center shadow-xl backdrop-blur-sm select-none">
                <div className="p-4 rounded-full bg-white/5 border border-white/10 mb-3">
                  <PictureInPicture2 className="h-8 w-8 text-white animate-pulse" />
                </div>
                <h3 className="text-base font-semibold text-white">Playing in Miniplayer</h3>
                <p className="text-xs text-zinc-400 mt-1 max-w-sm">
                  Video is currently playing in the floating player in the bottom right corner. You can read comments, explore, or restore to full screen.
                </p>
                <div className="flex items-center gap-3 mt-4">
                  <button
                    type="button"
                    onClick={handleRestoreFromMiniPlayer}
                    className="btn-white px-4 py-2 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Expand Video</span>
                  </button>
                  <Link
                    href="/"
                    className="px-4 py-2 bg-white/10 text-white font-medium rounded-full text-xs hover:bg-white/20 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Browse Home</span>
                  </Link>
                </div>
              </div>
            ) : (
              <VideoPlayer
                ref={playerRef}
                videoId={currentVideo.id}
                src={resolvedVideoUrl || currentVideo.rawVideoUrl || currentVideo.masterPlaylistUrl || "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"}
                poster={currentVideo.thumbnailUrl || undefined}
                autoPlay={true}
                initialTime={initialTimestamp || restoredSeekTime || 0}
                chapters={chapters}
                highlights={highlights}
                onTimeChange={setCurrentPlaybackTime}
                onToggleChapters={handleToggleChapters}
                isTheaterMode={isTheaterMode}
                onToggleTheater={handleToggleTheater}
                onToggleMiniPlayer={handleOpenMiniPlayer}
              />
            )}
          </div>
        </div>

        {/* 2. Primary Details & Comments Column */}
        <div
          className={`min-w-0 ${
            isTheaterMode
              ? "col-span-1 lg:col-start-1 lg:row-start-2 max-w-[1300px] w-full px-4 lg:pl-6 pb-8"
              : "col-span-1 lg:col-start-1 lg:row-start-2"
          }`}
        >

        {/* Video Title */}
        <h1 className="mt-4 text-xl md:text-2xl font-bold text-white tracking-tight">
          {currentVideo.title}
        </h1>

        {/* Channel & Engagement Actions Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4 pb-1">
          {/* Channel Info & Subscribe */}
          <div className="flex items-center gap-3">
            <Link href={`/@${(currentVideo.channel.handle || currentVideo.channel.displayName).replace(/^@/, "")}`}>
              <div className="h-10 w-10 overflow-hidden rounded-full bg-[#181818] border border-white/[0.08] hover:opacity-85 transition-opacity cursor-pointer">
                <img
                  src={resolveChannelAvatar(currentVideo.channel, currentVideo, user)}
                  alt={currentVideo.channel.displayName}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                  }}
                />
              </div>
            </Link>
            <div>
              <Link
                href={`/@${(currentVideo.channel.handle || currentVideo.channel.displayName).replace(/^@/, "")}`}
                className="font-semibold text-sm text-white hover:text-zinc-300 transition-colors flex items-center gap-1.5"
              >
                <span>{currentVideo.channel.displayName}</span>
                <VerifiedBadge subscribersCount={(currentVideo.channel.subscribersCount || 0) + (isSubscribed ? 1 : 0)} className="h-4 w-4" />
              </Link>
              <p className="text-xs text-zinc-400">
                {formatSubscribers((currentVideo.channel.subscribersCount || 0) + (isSubscribed ? 1 : 0))}
              </p>
            </div>

            {!isOwnVideo && (
              <button
                onClick={handleToggleSubscribe}
                className={`ml-3 px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  isSubscribed
                    ? "rounded-lg bg-[#181818] text-zinc-300 hover:bg-[#222222] border border-white/[0.08] flex items-center gap-1.5"
                    : "btn-white"
                }`}
              >
                {isSubscribed && <Bell className="h-3.5 w-3.5" />}
                {isSubscribed ? "Subscribed" : "Subscribe"}
              </button>
            )}
          </div>

          {/* Action Pills */}
          <div className="flex items-center gap-2">
            {/* Like / Dislike with Visible Dislike Count */}
            <div className="flex items-center rounded-lg bg-[#181818] p-1 text-white">
              <button
                onClick={handleLike}
                className={`flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  hasLiked ? "text-white font-bold bg-white/[0.12]" : "text-zinc-300 hover:bg-white/[0.08]"
                }`}
                title="I like this"
              >
                <ThumbsUp className={`h-4 w-4 ${hasLiked ? "fill-white text-white" : ""}`} />
                <span>{likes.toLocaleString()}</span>
              </button>

              <div className="w-px h-4 bg-gradient-to-b from-transparent via-white/20 to-transparent mx-1" />

              <button
                onClick={handleDislike}
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  hasDisliked ? "text-white font-bold bg-white/[0.12]" : "text-zinc-300 hover:bg-white/[0.08]"
                }`}
                title="I dislike this"
              >
                <ThumbsDown className={`h-4 w-4 ${hasDisliked ? "fill-white text-white" : ""}`} />
                <span>{dislikes.toLocaleString()}</span>
              </button>
            </div>

            {/* Share */}
            <button
              onClick={handleShare}
              className="flex items-center gap-2 rounded-lg bg-[#181818] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#222222] transition-colors cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              <span>Share</span>
            </button>

            {/* Save */}
            <button
              onClick={() => {
                if (!currentVideo) return;
                try {
                  const rawWl = localStorage.getItem("entropy_watch_later_ids");
                  const wlIds: string[] = rawWl ? JSON.parse(rawWl) : [];
                  const exists = wlIds.includes(currentVideo.id);
                  const next = exists
                    ? wlIds.filter((id) => id !== currentVideo.id)
                    : [currentVideo.id, ...wlIds];
                  localStorage.setItem("entropy_watch_later_ids", JSON.stringify(next));
                  window.dispatchEvent(new Event("entropy_watch_later_updated"));
                  setIsSaved(!exists);
                  showToast(!exists ? "Saved to Watch Later" : "Removed from Watch Later");
                } catch {
                  setIsSaved(!isSaved);
                  showToast(!isSaved ? "Saved to Watch Later" : "Removed from Watch Later");
                }
              }}
              className={`hidden sm:flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                isSaved ? "bg-white text-black" : "bg-[#181818] text-zinc-200 hover:bg-[#222222]"
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isSaved ? "fill-black" : ""}`} />
              <span>{isSaved ? "Saved" : "Save"}</span>
            </button>

            {/* More / Action Menu */}
            <div className="relative">
              <button
                onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
                className={`rounded-lg p-2 transition-colors cursor-pointer ${
                  isMoreMenuOpen
                    ? "bg-white text-black"
                    : "bg-[#181818] text-zinc-300 hover:bg-[#222222]"
                }`}
                title="More actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {isMoreMenuOpen && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-52 rounded-[4px] bg-[#111111] p-1.5 space-y-0.5 shadow-2xl z-40 animate-in fade-in slide-in-from-top-1 duration-150 select-none overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      showToast("Transcript opened");
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors text-left cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 text-zinc-200" />
                    <span>Show transcript</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      showToast("Clip editor opened");
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors text-left cursor-pointer"
                  >
                    <Scissors className="h-3.5 w-3.5 text-zinc-200" />
                    <span>Clip</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      if (!currentVideo) return;
                      try {
                        const rawWl = localStorage.getItem("entropy_watch_later_ids");
                        const wlIds: string[] = rawWl ? JSON.parse(rawWl) : [];
                        const exists = wlIds.includes(currentVideo.id);
                        const next = exists
                          ? wlIds.filter((id) => id !== currentVideo.id)
                          : [currentVideo.id, ...wlIds];
                        localStorage.setItem("entropy_watch_later_ids", JSON.stringify(next));
                        window.dispatchEvent(new Event("entropy_watch_later_updated"));
                        setIsSaved(!exists);
                        showToast(!exists ? "Saved to Watch Later" : "Removed from Watch Later");
                      } catch {
                        showToast("Could not update playlist");
                      }
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors text-left cursor-pointer"
                  >
                    <ListPlus className="h-3.5 w-3.5 text-zinc-200" />
                    <span>{isSaved ? "Remove from Watch Later" : "Save to Watch Later"}</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      showToast("Report submitted");
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-red-400 hover:text-white hover:bg-[#ef4e4e] transition-all duration-150 text-left cursor-pointer border-0"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>Report</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* YouTube-Style Description Box */}
        <div className="mt-4 rounded-xl bg-[#111111] hover:bg-[#141414] p-4 text-xs text-zinc-300 transition-colors">
          {/* Views, Date & Hashtags Header */}
          <div className="flex flex-wrap items-center gap-2 font-semibold text-white mb-2">
            <span>{formatViews(currentVideo.viewCount)}</span>
            <span>•</span>
            <span>{formatTimeAgo(currentVideo.publishedAt)}</span>
            {currentVideo.tags && (
              <div className="flex items-center gap-2 ml-1">
                {currentVideo.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="text-zinc-400 hover:text-white transition-colors cursor-pointer font-medium">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Description Text */}
          <div className={`leading-relaxed text-zinc-300 text-sm ${isDescriptionExpanded ? "" : "line-clamp-2"}`}>
            <p className="whitespace-pre-line mb-1 font-normal">{renderTextWithTimestamps(currentVideo.description)}</p>
          </div>

          {/* Expand / Collapse Button */}
          <button
            onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
            className="mt-2 text-xs font-bold text-white hover:underline cursor-pointer inline-flex items-center gap-1"
          >
            <span>{isDescriptionExpanded ? "Show less" : "...more"}</span>
          </button>
        </div>

        {/* Comments Section */}
        <div className="mt-8">
          <div className="flex items-center gap-6 mb-4">
            <h3 className="text-base font-bold text-white">
              {comments.length} Comments
            </h3>
          </div>

          {/* Add Comment Input */}
          <form onSubmit={handleAddComment} className="flex gap-3 mb-6">
            <Link
              href={user?.handle ? `/@${user.handle.replace(/^@/, "")}` : "/profile"}
              className="h-9 w-9 rounded-full bg-[#181818] border border-white/[0.08] flex items-center justify-center font-bold text-xs text-white flex-shrink-0 overflow-hidden hover:opacity-85 transition-opacity cursor-pointer"
              title={user ? `View ${user.name}'s profile` : "View profile"}
            >
              <img
                src={user?.avatarUrl || user?.avatar || "/default-avatar.png"}
                alt={user?.name || "User"}
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                }}
              />
            </Link>
            <div className="flex-1 flex flex-col gap-2">
              <input
                type="text"
                placeholder={user ? `Comment as ${user.name}...` : "Add a comment..."}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="w-full bg-transparent border-b border-white/[0.08] focus:border-white/30 outline-none pb-1.5 text-sm text-white placeholder-zinc-500 transition-colors"
              />
              {commentText.trim() && (
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCommentText("")}
                    className="px-3.5 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Comment
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* Comment List */}
          {comments.length === 0 ? (
            <div className="py-8 text-center text-zinc-500 text-sm">
              No comments yet. Be the first to comment!
            </div>
          ) : (
            <div className="space-y-4">
              {comments
                .slice()
                .sort((a, b) => {
                  if (a.isPinned && !b.isPinned) return -1;
                  if (!a.isPinned && b.isPinned) return 1;
                  return 0;
                })
                .map((comment) => (
                  <div
                    key={comment.id}
                    className="relative flex flex-col p-3.5 rounded-2xl transition-all duration-200 group hover:bg-white/[0.02]"
                  >
                    {/* Pinned by Channel Owner Banner */}
                    {comment.isPinned && (
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400 mb-2 pl-12">
                        <Pin className="h-3.5 w-3.5 text-zinc-300 fill-zinc-300 rotate-45" />
                        <span>
                          Pinned by{" "}
                          <Link
                            href={getProfileLink(
                              comment.pinnedBy || currentVideo.channel?.displayName,
                              comment.pinnedByHandle || currentVideo.channel?.handle
                            )}
                            className="text-zinc-200 hover:text-white hover:underline transition-colors cursor-pointer"
                          >
                            @{comment.pinnedBy || currentVideo.channel?.displayName || currentVideo.channel?.handle || "Creator"}
                          </Link>
                        </span>
                      </div>
                    )}

                    <div className="flex gap-3">
                      <Link
                        href={getProfileLink(comment.user, comment.userHandle)}
                        className="h-9 w-9 overflow-hidden rounded-full bg-[#181818] border border-white/[0.08] flex-shrink-0 hover:opacity-85 transition-opacity cursor-pointer"
                        title={`View @${comment.user}'s channel`}
                      >
                        <img
                          src={getLatestAvatar(comment.avatar, comment.userHandle, comment.user)}
                          alt={comment.user}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                          }}
                        />
                      </Link>
                      <div className="flex-1 text-xs">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Link
                              href={getProfileLink(comment.user, comment.userHandle)}
                              className="font-semibold text-zinc-200 hover:text-white hover:underline transition-colors cursor-pointer"
                            >
                              @{comment.user}
                            </Link>
                            {(comment.user === currentVideo.channel?.displayName ||
                              comment.user === currentVideo.channel?.handle?.replace(/^@/, "")) && (
                              <span className="bg-white/10 text-white text-[10px] font-bold px-2 py-0.5 rounded-full border border-white/10">
                                Creator
                              </span>
                            )}
                            <span className="text-zinc-500">{getCommentDisplayTime(comment.timeAgo, comment.createdAt, comment.id)}</span>
                          </div>

                          {/* 3-Dots Action Menu (Pin, Heart for Creator; Edit for Author; Delete for Author or Creator) */}
                          {(isChannelOwner || isCommentAuthor(comment) || isAdminZero) && (
                            <div className="relative flex-shrink-0">
                              <button
                                type="button"
                                onClick={() => setActiveMenuCommentId(activeMenuCommentId === comment.id ? null : comment.id)}
                                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer flex items-center justify-center"
                                title="Action menu"
                                aria-label="Comment options"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </button>

                              {activeMenuCommentId === comment.id && (
                                <>
                                  <div
                                    className="fixed inset-0 z-40"
                                    onClick={() => setActiveMenuCommentId(null)}
                                  />
                                  <div className="absolute right-0 top-8 z-50 w-36 rounded-lg bg-[#0c0c0c] border border-white/[0.08] p-1.5 space-y-1 shadow-2xl animate-in fade-in zoom-in-95 duration-150 select-none">
                                    {/* Pin & Heart options — Creator Only */}
                                    {isChannelOwner && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            handleTogglePin(comment.id);
                                            setActiveMenuCommentId(null);
                                          }}
                                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer text-left"
                                        >
                                          <Pin className={cn("h-4 w-4 rotate-45", comment.isPinned ? "fill-sky-400 text-sky-400" : "")} />
                                          <span>{comment.isPinned ? "Unpin" : "Pin"}</span>
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            handleToggleHeart(comment.id);
                                            setActiveMenuCommentId(null);
                                          }}
                                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer text-left"
                                        >
                                          <Heart className={cn("h-4 w-4", comment.isHearted ? "fill-rose-500 text-rose-500" : "")} />
                                          <span>{comment.isHearted ? "Remove heart" : "Heart"}</span>
                                        </button>
                                      </>
                                    )}

                                    {/* Edit option — Comment Author Only */}
                                    {isCommentAuthor(comment) && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingCommentId(comment.id);
                                          setEditingContent(comment.content);
                                          setActiveMenuCommentId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer text-left"
                                      >
                                        <Pencil className="h-4 w-4" />
                                        <span>Edit</span>
                                      </button>
                                    )}

                                    {/* Delete option — Comment Author, Video Creator, or @0 Admin */}
                                    {(isCommentAuthor(comment) || isChannelOwner || isAdminZero) && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleDeleteComment(comment.id);
                                          setActiveMenuCommentId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer text-left"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                        <span>Delete</span>
                                      </button>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Comment Content or Inline Edit Box */}
                        {editingCommentId === comment.id ? (
                          <div className="mt-1 space-y-2">
                            <textarea
                              value={editingContent}
                              onChange={(e) => setEditingContent(e.target.value)}
                              className="w-full bg-[#181818] border border-white/[0.15] focus:border-white rounded-xl p-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition-colors resize-none min-h-[60px]"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && !e.shiftKey) {
                                  e.preventDefault();
                                  handleSaveEdit(comment.id);
                                }
                                if (e.key === "Escape") {
                                  setEditingCommentId(null);
                                  setEditingContent("");
                                }
                              }}
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCommentId(null);
                                  setEditingContent("");
                                }}
                                className="px-3 py-1 rounded-full text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(comment.id)}
                                disabled={!editingContent.trim()}
                                className="btn-white px-3.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-zinc-300 text-sm leading-relaxed">
                            {renderTextWithTimestamps(comment.content)}
                            {comment.isEdited && (
                              <span className="text-[11px] text-zinc-500 ml-1.5">(edited)</span>
                            )}
                          </p>
                        )}

                        <div className="flex items-center gap-3.5 mt-2.5 text-zinc-400 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleCommentLike(comment.id)}
                            className={`flex items-center gap-1.5 transition-colors cursor-pointer ${
                              commentVotes[comment.id] === "like" ? "text-white font-semibold" : "hover:text-white"
                            }`}
                          >
                            <ThumbsUp className={`h-3.5 w-3.5 ${commentVotes[comment.id] === "like" ? "fill-white" : ""}`} />
                            <span>{comment.likes}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCommentDislike(comment.id)}
                            className={`flex items-center gap-1.5 transition-colors cursor-pointer ${
                              commentVotes[comment.id] === "dislike" ? "text-white font-semibold" : "hover:text-white"
                            }`}
                          >
                            <ThumbsDown className={`h-3.5 w-3.5 ${commentVotes[comment.id] === "dislike" ? "fill-white" : ""}`} />
                            <span>{comment.dislikes ?? 0}</span>
                          </button>

                          {/* Heart icon button directly in action bar */}
                          {comment.isHearted ? (
                            <button
                              type="button"
                              onClick={() => isChannelOwner && handleToggleHeart(comment.id)}
                              className={cn(
                                "flex items-center group transition-transform",
                                isChannelOwner ? "cursor-pointer hover:scale-110" : "cursor-default"
                              )}
                              title={`Hearted by @${comment.heartedBy || currentVideo.channel?.displayName || "Creator"}${isChannelOwner ? " (click to remove)" : ""}`}
                            >
                              <div className="relative flex items-center justify-center">
                                <div
                                  className="h-4 w-4 rounded-full overflow-hidden object-cover border border-white/20 block pointer-events-none"
                                >
                                  <img
                                    src={getHeartAvatar(comment.heartedBy, comment.heartedByHandle)}
                                    alt="Creator"
                                    className="h-full w-full object-cover"
                                    onError={(e) => {
                                      (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                                    }}
                                  />
                                </div>
                                <Heart className="h-2.5 w-2.5 fill-rose-500 text-rose-500 absolute -bottom-0.5 -right-1 drop-shadow-sm" />
                              </div>
                            </button>
                          ) : isChannelOwner ? (
                            <button
                              type="button"
                              onClick={() => handleToggleHeart(comment.id)}
                              className="p-1 rounded-full text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                              title="Award creator heart"
                            >
                              <Heart className="h-4 w-4" />
                            </button>
                          ) : null}

                          {/* Reply Button (Colored white like the icons and count) */}
                          <button
                            type="button"
                            onClick={() => handleToggleReply(comment.id)}
                            className="font-medium text-white hover:text-zinc-300 transition-colors cursor-pointer text-xs"
                          >
                            Reply
                          </button>
                        </div>

                        {/* Inline Reply Input Box */}
                        {replyingToId === comment.id && (
                          <div className="mt-3 flex gap-3 pl-2 border-l-2 border-zinc-700/60 animate-in fade-in duration-200">
                            <Link
                              href={user?.handle ? `/@${user.handle.replace(/^@/, "")}` : "/profile"}
                              className="h-7 w-7 rounded-full overflow-hidden bg-[#181818] border border-white/[0.08] flex-shrink-0 mt-0.5 hover:opacity-85 transition-opacity cursor-pointer"
                              title={user ? `View ${user.name}'s profile` : "View profile"}
                            >
                              <img
                                src={user?.avatarUrl || user?.avatar || "/default-avatar.png"}
                                alt="You"
                                className="h-full w-full object-cover"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                                }}
                              />
                            </Link>
                            <div className="flex-1 space-y-2">
                              <input
                                type="text"
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                placeholder={`Reply to @${comment.user}...`}
                                className="w-full bg-transparent border-b border-zinc-700 focus:border-white text-xs text-zinc-100 placeholder-zinc-500 pb-1.5 outline-none transition-colors"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    handleAddReply(comment.id);
                                  }
                                }}
                              />
                              <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyingToId(null);
                                    setReplyText("");
                                  }}
                                  className="px-3 py-1 rounded-full text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAddReply(comment.id)}
                                  disabled={!replyText.trim()}
                                  className="btn-white px-3.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  Reply
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Replies Thread Section */}
                        {comment.replies && comment.replies.length > 0 && (
                          <div className="mt-2.5">
                            <button
                              type="button"
                              onClick={() => toggleExpandReplies(comment.id)}
                              className="flex items-center gap-1.5 text-xs font-semibold text-white hover:text-zinc-200 hover:bg-white/[0.08] px-2.5 py-1 rounded-full transition-colors cursor-pointer w-fit"
                            >
                              {expandedReplies[comment.id] ? (
                                <>
                                  <ChevronUp className="h-3.5 w-3.5 text-white" />
                                  <span>Hide {comment.replies.length === 1 ? "reply" : `${comment.replies.length} replies`}</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="h-3.5 w-3.5 text-white" />
                                  <span>{comment.replies.length} {comment.replies.length === 1 ? "reply" : "replies"}</span>
                                </>
                              )}
                            </button>

                            {expandedReplies[comment.id] && (
                              <div className="mt-2.5 pl-3 space-y-3 border-l-2 border-zinc-800 ml-2 animate-in fade-in duration-200">
                                {comment.replies.map((reply) => (
                                  <div
                                    key={reply.id}
                                    className="flex gap-2.5 pt-1.5 p-2 rounded-xl transition-all duration-200 group/reply hover:bg-white/[0.02]"
                                  >
                                    <Link
                                      href={getProfileLink(reply.user, reply.userHandle)}
                                      className="h-6 w-6 overflow-hidden rounded-full bg-[#181818] border border-white/[0.08] flex-shrink-0 hover:opacity-85 transition-opacity cursor-pointer"
                                      title={`View @${reply.user}'s channel`}
                                    >
                                      <img
                                        src={getLatestAvatar(reply.avatar, reply.userHandle, reply.user)}
                                        alt={reply.user}
                                        className="h-full w-full object-cover"
                                        onError={(e) => {
                                          (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                                        }}
                                      />
                                    </Link>
                                    <div className="flex-1 text-xs">
                                      <div className="flex items-center justify-between mb-0.5">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <Link
                                            href={getProfileLink(reply.user, reply.userHandle)}
                                            className="font-semibold text-zinc-200 hover:text-white hover:underline transition-colors cursor-pointer"
                                          >
                                            @{reply.user}
                                          </Link>
                                          {(reply.user === currentVideo.channel?.displayName ||
                                            reply.user === currentVideo.channel?.handle?.replace(/^@/, "")) && (
                                            <span className="bg-white/10 text-white text-[9px] font-bold px-1.5 py-0.2 rounded-full">
                                              Creator
                                            </span>
                                          )}
                                          <span className="text-zinc-500 text-[11px]">{getCommentDisplayTime(reply.timeAgo, reply.createdAt, reply.id)}</span>
                                        </div>

                                        {/* 3-Dots Action Menu for Reply */}
                                        {(isChannelOwner || isCommentAuthor(reply) || isAdminZero) && (
                                          <div className="relative flex-shrink-0">
                                            <button
                                              type="button"
                                              onClick={() => setActiveMenuReplyId(activeMenuReplyId === reply.id ? null : reply.id)}
                                              className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer flex items-center justify-center"
                                              title="Action menu"
                                              aria-label="Reply options"
                                            >
                                              <MoreVertical className="h-3.5 w-3.5" />
                                            </button>

                                            {activeMenuReplyId === reply.id && (
                                              <>
                                                <div
                                                  className="fixed inset-0 z-40"
                                                  onClick={() => setActiveMenuReplyId(null)}
                                                />
                                                <div className="absolute right-0 top-6 z-50 w-36 rounded-lg bg-[#0c0c0c] border border-white/[0.08] p-1.5 space-y-1 shadow-2xl animate-in fade-in zoom-in-95 duration-150 select-none">
                                                  {/* Heart option — Creator Only */}
                                                  {isChannelOwner && (
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        handleToggleReplyHeart(comment.id, reply.id);
                                                        setActiveMenuReplyId(null);
                                                      }}
                                                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer text-left"
                                                    >
                                                      <Heart className={cn("h-3.5 w-3.5", reply.isHearted ? "fill-rose-500 text-rose-500" : "")} />
                                                      <span>{reply.isHearted ? "Remove heart" : "Heart"}</span>
                                                    </button>
                                                  )}
                                                  {/* Edit option — Reply Author Only */}
                                                  {isCommentAuthor(reply) && (
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        setEditingReplyId(reply.id);
                                                        setEditingReplyContent(reply.content);
                                                        setActiveMenuReplyId(null);
                                                      }}
                                                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer text-left"
                                                    >
                                                      <Pencil className="h-3.5 w-3.5" />
                                                      <span>Edit</span>
                                                    </button>
                                                  )}
                                                  {/* Delete option — Reply Author, Video Creator, or @0 Admin */}
                                                  {(isCommentAuthor(reply) || isChannelOwner || isAdminZero) && (
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        handleDeleteReply(comment.id, reply.id);
                                                        setActiveMenuReplyId(null);
                                                      }}
                                                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer text-left"
                                                    >
                                                      <Trash2 className="h-3.5 w-3.5" />
                                                      <span>Delete</span>
                                                    </button>
                                                  )}
                                                </div>
                                              </>
                                            )}
                                          </div>
                                        )}
                                      </div>

                                      {/* Reply Content or Edit Area */}
                                      {editingReplyId === reply.id ? (
                                        <div className="mt-1 space-y-1.5">
                                          <textarea
                                            value={editingReplyContent}
                                            onChange={(e) => setEditingReplyContent(e.target.value)}
                                            className="w-full bg-[#181818] border border-white/[0.15] focus:border-white rounded-lg p-2 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors resize-none min-h-[50px]"
                                            autoFocus
                                            onKeyDown={(e) => {
                                              if (e.key === "Enter" && !e.shiftKey) {
                                                e.preventDefault();
                                                handleSaveReplyEdit(comment.id, reply.id);
                                              }
                                              if (e.key === "Escape") {
                                                setEditingReplyId(null);
                                                setEditingReplyContent("");
                                              }
                                            }}
                                          />
                                          <div className="flex items-center justify-end gap-1.5">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingReplyId(null);
                                                setEditingReplyContent("");
                                              }}
                                              className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                                            >
                                              Cancel
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => handleSaveReplyEdit(comment.id, reply.id)}
                                              disabled={!editingReplyContent.trim()}
                                              className="btn-white px-3 py-0.5 text-[11px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                            >
                                              Save
                                            </button>
                                          </div>
                                        </div>
                                      ) : (
                                        <p className="text-zinc-300 text-xs leading-relaxed">
                                          {renderTextWithTimestamps(reply.content)}
                                          {reply.isEdited && (
                                            <span className="text-[10px] text-zinc-500 ml-1.5">(edited)</span>
                                          )}
                                        </p>
                                      )}

                                      <div className="flex items-center gap-3 mt-1.5 text-zinc-400">
                                        <button
                                          type="button"
                                          onClick={() => handleReplyLike(comment.id, reply.id)}
                                          className={`flex items-center gap-1 transition-colors cursor-pointer ${
                                            replyVotes[reply.id] === "like" ? "text-white font-semibold" : "hover:text-white"
                                          }`}
                                        >
                                          <ThumbsUp className={`h-3 w-3 ${replyVotes[reply.id] === "like" ? "fill-white text-white" : ""}`} />
                                          {reply.likes > 0 && <span>{reply.likes}</span>}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleReplyDislike(comment.id, reply.id)}
                                          className={`flex items-center gap-1 transition-colors cursor-pointer ${
                                            replyVotes[reply.id] === "dislike" ? "text-white font-semibold" : "hover:text-white"
                                          }`}
                                        >
                                          <ThumbsDown className={`h-3 w-3 ${replyVotes[reply.id] === "dislike" ? "fill-white text-white" : ""}`} />
                                        </button>

                                        {/* Heart icon button directly in reply action bar */}
                                        {reply.isHearted ? (
                                          <button
                                            type="button"
                                            onClick={() => isChannelOwner && handleToggleReplyHeart(comment.id, reply.id)}
                                            className={cn(
                                              "flex items-center group transition-transform ml-0.5",
                                              isChannelOwner ? "cursor-pointer hover:scale-110" : "cursor-default"
                                            )}
                                            title={`Hearted by @${reply.heartedBy || currentVideo.channel?.displayName || "Creator"}${isChannelOwner ? " (click to remove)" : ""}`}
                                          >
                                            <div className="relative flex items-center justify-center">
                                              <div
                                                className="h-3.5 w-3.5 rounded-full overflow-hidden object-cover border border-white/20 block pointer-events-none"
                                              >
                                                <img
                                                  src={getHeartAvatar(reply.heartedBy, reply.heartedByHandle)}
                                                  alt="Creator"
                                                  className="h-full w-full object-cover"
                                                  onError={(e) => {
                                                    (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                                                  }}
                                                />
                                              </div>
                                              <Heart className="h-2 w-2 fill-rose-500 text-rose-500 absolute -bottom-0.5 -right-0.5 drop-shadow-sm" />
                                            </div>
                                          </button>
                                        ) : isChannelOwner ? (
                                          <button
                                            type="button"
                                            onClick={() => handleToggleReplyHeart(comment.id, reply.id)}
                                            className="p-1 rounded-full text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                                            title="Award creator heart"
                                          >
                                            <Heart className="h-3.5 w-3.5" />
                                          </button>
                                        ) : null}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        </div>
                      </div>
                    </div>
                  ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Recommended Up Next Videos & Chapters Side Panel (Right Column) */}
        <div
          className={`w-full flex flex-col gap-3 ${
            isTheaterMode
              ? "col-span-1 lg:col-start-2 lg:row-start-2 px-4 lg:pr-6 pb-8"
              : "col-span-1 lg:col-start-2 lg:row-start-1 lg:row-span-2"
          }`}
        >
        {/* Chapters Panel (single clean list matching YouTube style) */}
        {isChaptersPanelOpen && chapters.length > 0 && (
          <div
            ref={chaptersPanelRef}
            className="rounded-xl bg-[#111111] overflow-hidden mb-2 animate-in fade-in slide-in-from-top-2 duration-200"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3">
              <h3 className="text-sm font-bold text-white">Chapters</h3>
              <button
                type="button"
                onClick={() => setIsChaptersPanelOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1d1d1d] transition-colors cursor-pointer"
                title="Close chapters"
                aria-label="Close chapters"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Chapter Rows */}
            <div className="max-h-[440px] overflow-y-auto px-1.5 pb-2 space-y-0.5">
              {chapters.map((ch, idx) => {
                const isActive =
                  currentPlaybackTime >= ch.seconds &&
                  (idx === chapters.length - 1 || currentPlaybackTime < chapters[idx + 1].seconds);
                const thumbSrc = ch.thumbnailUrl || currentVideo?.thumbnailUrl || "";

                return (
                  <div
                    key={ch.id}
                    onClick={() => handleSeekToChapter(ch.seconds)}
                    className={`group flex items-center gap-3 px-2.5 py-2 rounded-lg cursor-pointer transition-colors ${
                      isActive ? "bg-[#1f1f1f]" : "hover:bg-[#171717]"
                    }`}
                  >
                    <div className="relative aspect-video w-[72px] flex-shrink-0 rounded-md overflow-hidden bg-[#1a1a1a] flex items-center justify-center">
                      {thumbSrc ? (
                        <img
                          src={thumbSrc}
                          alt={ch.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Play className="h-3.5 w-3.5 text-zinc-500" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                        {ch.title}
                      </p>
                      <span className="inline-block mt-0.5 text-[11px] font-medium text-white/80 tabular-nums">
                        {formatDuration(ch.seconds)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (typeof window !== "undefined") {
                          const url = `${window.location.origin}/watch?v=${currentVideo?.id}&t=${ch.seconds}`;
                          navigator.clipboard?.writeText(url);
                          showToast(`Copied link to ${formatDuration(ch.seconds)}`);
                        }
                      }}
                      className={`p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-opacity cursor-pointer flex-shrink-0 ${
                        isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      }`}
                      title="Copy chapter link"
                      aria-label="Copy chapter link"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <AdBanner slot={ADSENSE_SLOT_WATCH} className="mb-1" />
        <h3 className="text-sm font-bold text-zinc-300 mb-1">Up next</h3>
        {allRecommendedVideos.map((rec) => (
          <Link
            key={rec.id}
            href={`/watch?v=${rec.id}`}
            className="flex gap-2.5 group cursor-pointer p-1 rounded-xl hover:bg-white/[0.04] transition-colors"
          >
            <div className="relative aspect-video w-40 flex-shrink-0 overflow-hidden rounded-xl bg-[#111111] border border-white/[0.08]">
              <img
                src={rec.thumbnailUrl || ""}
                alt={rec.title}
                className="h-full w-full object-cover group-hover:scale-105 transition-transform"
              />
              <span className="absolute bottom-1 right-1 rounded bg-black/90 px-1 text-[10px] font-semibold text-white">
                {formatDuration(rec.durationSeconds)}
              </span>
            </div>
            <div className="flex flex-col flex-1 min-w-0">
              <h4 className="line-clamp-2 text-xs font-semibold text-zinc-100 group-hover:text-zinc-300 transition-colors">
                {rec.title}
              </h4>
              <p className="mt-1 text-[11px] text-zinc-400">{rec.channel.displayName}</p>
              <p className="text-[11px] text-zinc-500">
                {formatViews(rec.viewCount)} •{" "}
                {rec.publishedAt && !isNaN(new Date(rec.publishedAt).getTime())
                  ? formatDistanceToNow(new Date(rec.publishedAt), { addSuffix: true })
                  : "Recently"}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  </div>
  );
}

export default function WatchPage() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <Navbar onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)} />
      <Sidebar drawer isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <main className="flex-1">
        <Suspense fallback={<div className="p-8 text-center text-zinc-400">Loading video player...</div>}>
          <WatchContent />
        </Suspense>
      </main>
    </div>
  );
}
