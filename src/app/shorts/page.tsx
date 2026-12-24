"use client";

import React, { useState, useEffect, useRef } from "react";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import { ShortItem } from "@/lib/mock-data";
import {
  getAllCombinedVideos,
  fetchServerVideos,
  isShortVideo,
  getVideoBlob,
  recordVideoView,
  syncVideoVote,
  syncVideoComments,
} from "@/lib/video-storage";
import { VideoItem, CommentItem } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { findUserByHandle, resolveChannelAvatar } from "@/lib/user-validation";
import VerifiedBadge from "@/components/common/VerifiedBadge";
import { formatTimeAgo } from "@/lib/utils";
import {
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  Share2,
  MoreVertical,
  Music,
  ChevronUp,
  ChevronDown,
  Flame,
  Volume2,
  VolumeX,
  Play,
  Pause,
  X,
  RotateCw,
  SlidersHorizontal,
  Flag,
  Check,
  Trash2,
} from "lucide-react";
import Link from "next/link";

interface ShortComment {
  id: string;
  author: string;
  authorId?: string;
  authorHandle?: string;
  avatar: string;
  content: string;
  timeAgo: string;
  createdAt?: number;
  likes: number;
  dislikes: number;
}

export default function ShortsPage() {
  const { user } = useAuth();

  const [shortsList, setShortsList] = useState<ShortItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isLooping, setIsLooping] = useState(true);

  const [likes, setLikes] = useState<Record<string, number>>({});
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [dislikes, setDislikes] = useState<Record<string, number>>({});
  const [dislikedMap, setDislikedMap] = useState<Record<string, boolean>>({});
  const [subscribedMap, setSubscribedMap] = useState<Record<string, boolean>>({});
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Comments state
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [commentsMap, setCommentsMap] = useState<Record<string, ShortComment[]>>({});
  const [commentInput, setCommentInput] = useState("");
  const [commentVotes, setCommentVotes] = useState<Record<string, "like" | "dislike">>({});

  // Settings menu state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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

    if (
      user &&
      ((userId && user.id && user.id !== "u-user" && user.id === userId) ||
        (cleanHandle && currentCleanHandle && cleanHandle === currentCleanHandle) ||
        (!cleanHandle && cleanName && currentCleanName && (cleanName === currentCleanName || cleanName === currentCleanHandle)))
    ) {
      if (user.avatarUrl && user.avatarUrl !== "/default-avatar.png") return user.avatarUrl;
      if (user.avatar && user.avatar !== "/default-avatar.png") return user.avatar;
    }

    if (rawAvatar && rawAvatar !== "/default-avatar.png") {
      return rawAvatar;
    }

    if (cleanHandle || cleanName) {
      const found = findUserByHandle(cleanHandle || cleanName);
      if (found?.avatarUrl && found.avatarUrl !== "/default-avatar.png") return found.avatarUrl;
      if (found?.avatar && found.avatar !== "/default-avatar.png") return found.avatar;
    }

    return "/default-avatar.png";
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

  const videoRef = useRef<HTMLVideoElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    const syncShorts = (videos: VideoItem[]) => {
      const shortsOnly = videos.filter((v) => isShortVideo(v));

      const mapped: ShortItem[] = shortsOnly.map((v) => ({
        id: v.id,
        title: v.title,
        videoUrl: v.rawVideoUrl || v.masterPlaylistUrl || "",
        likesCount: typeof v.likesCount === "number" ? v.likesCount : 0,
        commentsCount: Array.isArray(v.comments) ? v.comments.length : 0,
        channel: v.channel || {
          id: "creator",
          handle: "creator",
          displayName: "Creator",
        },
        songName: v.songName || "Original Audio",
      }));

      setShortsList(mapped);

      if (typeof window !== "undefined") {
        const urlParams = new URLSearchParams(window.location.search);
        const targetId = urlParams.get("id") || urlParams.get("v");
        if (targetId) {
          const idx = mapped.findIndex((s) => s.id === targetId);
          if (idx !== -1) {
            setCurrentIndex(idx);
          }
        }
      }

      // Restore saved vote states and server counts
      try {
        const storedLiked: Record<string, boolean> = {};
        const storedDisliked: Record<string, boolean> = {};
        const storedLikes: Record<string, number> = {};
        const storedDislikes: Record<string, number> = {};
        const nextCommentsMap: Record<string, ShortComment[]> = {};

        shortsOnly.forEach((v) => {
          const vote = localStorage.getItem(`entropy_video_vote_${v.id}`);
          if (vote === "like") storedLiked[v.id] = true;
          if (vote === "dislike") storedDisliked[v.id] = true;

          const l = localStorage.getItem(`entropy_video_likes_${v.id}`);
          const localL = l ? parseInt(l, 10) || 0 : 0;
          storedLikes[v.id] = typeof v.likesCount === "number" && v.likesCount > 0 ? v.likesCount : localL;

          const d = localStorage.getItem(`entropy_video_dislikes_${v.id}`);
          const localD = d ? parseInt(d, 10) || 0 : 0;
          storedDislikes[v.id] = typeof v.dislikesCount === "number" && v.dislikesCount > 0 ? v.dislikesCount : localD;

          if (Array.isArray(v.comments) && v.comments.length > 0) {
            nextCommentsMap[v.id] = v.comments.map((c: any) => ({
              id: c.id,
              author: c.author || c.user || "Viewer",
              authorId: c.authorId || c.userId,
              authorHandle: c.authorHandle || c.userHandle,
              avatar: c.avatar || "/default-avatar.png",
              content: c.content || "",
              timeAgo: c.timeAgo || "Just now",
              createdAt: c.createdAt,
              likes: Number(c.likes) || 0,
              dislikes: Number(c.dislikes) || 0,
            }));
          }
        });

        const storedSub: Record<string, boolean> = {};
        shortsOnly.forEach((v) => {
          const h = (v.channel?.handle || "").replace(/^@/, "").trim().toLowerCase();
          if (h && localStorage.getItem(`entropy_subscribed_${h}`) === "true") {
            storedSub[v.channel.handle] = true;
            storedSub[h] = true;
          }
        });
        setSubscribedMap(storedSub);

        setLikedMap(storedLiked);
        setDislikedMap(storedDisliked);
        setLikes(storedLikes);
        setDislikes(storedDislikes);
        if (Object.keys(nextCommentsMap).length > 0) {
          setCommentsMap((prev) => ({ ...prev, ...nextCommentsMap }));
        }
      } catch {}
    };

    syncShorts(getAllCombinedVideos());

    fetchServerVideos(false, true).then(() => {
      syncShorts(getAllCombinedVideos());
    });

    const handleUpdate = () => {
      syncShorts(getAllCombinedVideos());
    };

    window.addEventListener("entropy_videos_updated", handleUpdate);
    return () => window.removeEventListener("entropy_videos_updated", handleUpdate);
  }, []);

  const currentShort = shortsList[currentIndex] || null;

  // Restore comments and record view for current short
  useEffect(() => {
    if (!currentShort) return;
    recordVideoView(currentShort.id);
    try {
      const allVids = getAllCombinedVideos();
      const fullVid = allVids.find((v) => v.id === currentShort.id);
      const srvComments = Array.isArray(fullVid?.comments) ? fullVid!.comments : null;

      const stored = localStorage.getItem(`entropy_comments_${currentShort.id}`);
      let localList: ShortComment[] = [];
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          localList = parsed
            .filter((c) => c && !c.id?.startsWith("c-1-") && c.content !== "Check out this short!")
            .map((c: any) => ({
              id: c.id,
              author: c.author || c.user || "Viewer",
              authorId: c.authorId || c.userId,
              authorHandle: c.authorHandle || c.userHandle,
              avatar: c.avatar || "/default-avatar.png",
              content: c.content || "",
              timeAgo: c.timeAgo || "Just now",
              createdAt: c.createdAt,
              likes: Number(c.likes) || 0,
              dislikes: Number(c.dislikes) || 0,
            }));
        }
      }

      if (srvComments && srvComments.length > 0) {
        const mappedSrv: ShortComment[] = srvComments.map((c: any) => ({
          id: c.id,
          author: c.author || c.user || "Viewer",
          authorId: c.authorId || c.userId,
          authorHandle: c.authorHandle || c.userHandle,
          avatar: c.avatar || "/default-avatar.png",
          content: c.content || "",
          timeAgo: c.timeAgo || "Just now",
          createdAt: c.createdAt,
          likes: Number(c.likes) || 0,
          dislikes: Number(c.dislikes) || 0,
        }));
        const srvIds = new Set(mappedSrv.map((c) => c.id));
        const unsynced = localList.filter((c) => c.id && !srvIds.has(c.id));
        const merged = [...unsynced, ...mappedSrv];
        setCommentsMap((prev) => ({ ...prev, [currentShort.id]: merged }));
        if (unsynced.length > 0) {
          syncVideoComments(currentShort.id, merged as unknown as CommentItem[]);
        }
        return;
      } else if (localList.length > 0) {
        setCommentsMap((prev) => ({ ...prev, [currentShort.id]: localList }));
        syncVideoComments(currentShort.id, localList as unknown as CommentItem[]);
        return;
      }
    } catch {}

    setCommentsMap((prev) => {
      if (prev[currentShort.id]) return prev;
      return {
        ...prev,
        [currentShort.id]: [],
      };
    });
  }, [currentShort?.id]);

  const [resolvedShortUrl, setResolvedShortUrl] = useState<string>("");

  useEffect(() => {
    let isCancelled = false;
    let objectUrl = "";
    if (currentShort?.id) {
      getVideoBlob(currentShort.id).then((blob) => {
        if (isCancelled) return;
        if (blob) {
          objectUrl = URL.createObjectURL(blob);
          setResolvedShortUrl(objectUrl);
        } else {
          setResolvedShortUrl(currentShort.videoUrl || "");
        }
      });
    }
    return () => {
      isCancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [currentShort?.id, currentShort?.videoUrl]);

  // When switching shorts, keep playback rate & reset playing state
  useEffect(() => {
    setIsPlaying(true);
    setIsSettingsOpen(false);
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
      videoRef.current.loop = isLooping;
    }
  }, [currentIndex, playbackSpeed, isLooping]);

  const togglePlayPause = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    showToast(`Speed set to ${speed === 1 ? "Normal" : `${speed}x`}`);
  };

  const toggleLoop = () => {
    const next = !isLooping;
    setIsLooping(next);
    if (videoRef.current) {
      videoRef.current.loop = next;
    }
    showToast(next ? "Loop video: On" : "Loop video: Off");
  };

  const handleNext = () => {
    if (currentIndex < shortsList.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  // Wheel & touch-swipe navigation with cooldown so trackpads/mice scroll smoothly
  const lastWheelAtRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);

  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (isSettingsOpen) return;
      // Allow normal scrolling inside the comments panel
      const target = e.target as HTMLElement | null;
      if (isCommentsOpen && target?.closest?.("[data-shorts-comments]")) return;

      const now = Date.now();
      if (now - lastWheelAtRef.current < 420) return;
      if (Math.abs(e.deltaY) < 24) return;

      lastWheelAtRef.current = now;
      if (e.deltaY > 0) {
        handleNext();
      } else {
        handlePrev();
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (isCommentsOpen || isSettingsOpen) return;
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (touchStartYRef.current === null || isCommentsOpen || isSettingsOpen) return;
      const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
      const deltaY = touchStartYRef.current - endY;
      touchStartYRef.current = null;
      if (Math.abs(deltaY) < 48) return;
      if (deltaY > 0) {
        handleNext();
      } else {
        handlePrev();
      }
    };

    window.addEventListener("wheel", handleWheel, { passive: true });
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [currentIndex, shortsList.length, isCommentsOpen, isSettingsOpen]);

  // Keyboard navigation & playback control
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (targetTag === "input" || targetTag === "textarea") return;

      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        handlePrev();
      } else if (e.key === "m") {
        setIsMuted((prev) => !prev);
      } else if (e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === "Escape") {
        if (isCommentsOpen) setIsCommentsOpen(false);
        if (isSettingsOpen) setIsSettingsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentIndex, shortsList.length, isCommentsOpen, isSettingsOpen, isPlaying]);

  const toggleLike = (id: string) => {
    const isLiked = likedMap[id];
    const newLiked = !isLiked;
    const likeDelta = newLiked ? 1 : -1;
    let dislikeDelta = 0;
    setLikedMap((prev) => ({ ...prev, [id]: newLiked }));

    const baseLikes = likes[id] ?? currentShort?.likesCount ?? 0;
    const newCount = Math.max(0, baseLikes + likeDelta);
    setLikes((prev) => ({ ...prev, [id]: newCount }));

    let newDCount = dislikes[id] ?? 0;
    if (dislikedMap[id]) {
      setDislikedMap((prev) => ({ ...prev, [id]: false }));
      dislikeDelta = -1;
      newDCount = Math.max(0, newDCount - 1);
      setDislikes((prev) => ({ ...prev, [id]: newDCount }));
      try {
        localStorage.setItem(`entropy_video_dislikes_${id}`, newDCount.toString());
      } catch {}
    }

    try {
      localStorage.setItem(`entropy_video_likes_${id}`, newCount.toString());
      if (newLiked) {
        localStorage.setItem(`entropy_video_vote_${id}`, "like");
      } else {
        localStorage.removeItem(`entropy_video_vote_${id}`);
      }
    } catch {}

    syncVideoVote(id, likeDelta, dislikeDelta, newCount, newDCount);
  };

  const toggleDislike = (id: string) => {
    const isDisliked = dislikedMap[id];
    const newDisliked = !isDisliked;
    const dislikeDelta = newDisliked ? 1 : -1;
    let likeDelta = 0;
    setDislikedMap((prev) => ({ ...prev, [id]: newDisliked }));

    const baseDislikes = dislikes[id] ?? 0;
    const newDCount = Math.max(0, baseDislikes + dislikeDelta);
    setDislikes((prev) => ({ ...prev, [id]: newDCount }));

    let newLCount = likes[id] ?? currentShort?.likesCount ?? 0;
    if (likedMap[id]) {
      setLikedMap((prev) => ({ ...prev, [id]: false }));
      likeDelta = -1;
      newLCount = Math.max(0, newLCount - 1);
      setLikes((prev) => ({ ...prev, [id]: newLCount }));
      try {
        localStorage.setItem(`entropy_video_likes_${id}`, newLCount.toString());
      } catch {}
    }

    try {
      localStorage.setItem(`entropy_video_dislikes_${id}`, newDCount.toString());
      if (newDisliked) {
        localStorage.setItem(`entropy_video_vote_${id}`, "dislike");
      } else {
        localStorage.removeItem(`entropy_video_vote_${id}`);
      }
    } catch {}

    syncVideoVote(id, likeDelta, dislikeDelta, newLCount, newDCount);
  };

  const toggleSubscribe = (handle: string) => {
    const clean = handle.replace(/^@/, "").trim().toLowerCase();
    setSubscribedMap((prev) => {
      const nextVal = !prev[handle];
      if (typeof window !== "undefined" && clean) {
        try {
          localStorage.setItem(`entropy_subscribed_${clean}`, nextVal ? "true" : "false");
          window.dispatchEvent(new Event("entropy_subscriptions_updated"));
        } catch {}
      }
      return { ...prev, [handle]: nextVal, [clean]: nextVal };
    });
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim() || !currentShort) return;

    const now = Date.now();
    const authorName = user?.name || user?.handle || "Viewer";
    const newComment: ShortComment & { user?: string; userHandle?: string; userId?: string } = {
      id: `c-${now}`,
      author: authorName,
      user: authorName,
      authorId: user?.id,
      userId: user?.id,
      authorHandle: user?.handle,
      userHandle: user?.handle,
      avatar: user?.avatarUrl || user?.avatar || "/default-avatar.png",
      content: commentInput.trim(),
      createdAt: now,
      timeAgo: "Just now",
      likes: 0,
      dislikes: 0,
    };

    const currentList = commentsMap[currentShort.id] || [];
    const updated = [newComment, ...currentList];
    setCommentsMap((prev) => ({ ...prev, [currentShort.id]: updated }));
    setCommentInput("");

    syncVideoComments(currentShort.id, updated as unknown as CommentItem[]);
  };

  const canDeleteComment = (comment: ShortComment): boolean => {
    if (!user || !currentShort) return false;

    // 1. Is user the creator of this Short?
    const isVideoCreator =
      Boolean(user.id && currentShort.channel?.id && user.id === currentShort.channel.id) ||
      Boolean(user.handle && currentShort.channel?.handle && user.handle.toLowerCase() === currentShort.channel.handle.toLowerCase()) ||
      Boolean(user.name && currentShort.channel?.displayName && user.name.toLowerCase() === currentShort.channel.displayName.toLowerCase());

    if (isVideoCreator) return true;

    // 2. Is user the author of this comment?
    const isCommentAuthor =
      Boolean(comment.authorId && user.id && comment.authorId === user.id) ||
      Boolean(comment.authorHandle && user.handle && comment.authorHandle.toLowerCase() === user.handle.toLowerCase()) ||
      Boolean(comment.author && user.name && comment.author.toLowerCase() === user.name.toLowerCase()) ||
      Boolean(comment.author && user.handle && comment.author.toLowerCase() === user.handle.toLowerCase());

    return Boolean(isCommentAuthor);
  };

  const handleDeleteComment = (commentId: string) => {
    if (!currentShort) return;
    const currentList = commentsMap[currentShort.id] || [];
    const updated = currentList.filter((c) => c.id !== commentId);
    setCommentsMap((prev) => ({ ...prev, [currentShort.id]: updated }));
    syncVideoComments(currentShort.id, updated as unknown as CommentItem[]);
    showToast("Comment deleted");
  };

  const handleCommentVote = (commentId: string, type: "like" | "dislike") => {
    if (!currentShort) return;
    const currentVote = commentVotes[commentId];
    const newVote = currentVote === type ? undefined : type;

    setCommentVotes((prev) => {
      const next = { ...prev };
      if (newVote) next[commentId] = newVote;
      else delete next[commentId];
      return next;
    });

    setCommentsMap((prev) => {
      const list = prev[currentShort.id] || [];
      const updated = list.map((c) => {
        if (c.id !== commentId) return c;
        let l = c.likes;
        let d = c.dislikes;

        if (currentVote === "like") l = Math.max(0, l - 1);
        if (currentVote === "dislike") d = Math.max(0, d - 1);

        if (newVote === "like") l += 1;
        if (newVote === "dislike") d += 1;

        return { ...c, likes: l, dislikes: d };
      });
      syncVideoComments(currentShort.id, updated as unknown as CommentItem[]);
      return { ...prev, [currentShort.id]: updated };
    });
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 flex flex-col">
      <Navbar onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)} />
      <Sidebar drawer isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-white text-black px-4 py-2 rounded-xl font-semibold text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <Check className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="flex flex-1">
        <Sidebar collapsed={true} />

        <main className="flex-1 flex items-center justify-center py-6 px-4 relative">
          {!currentShort ? (
            <div className="text-center max-w-sm py-20 animate-in fade-in">
              <div className="h-16 w-16 rounded-full bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-zinc-400 mb-4 mx-auto shadow-inner">
                <Flame className="h-8 w-8 text-zinc-300" />
              </div>
              <h2 className="text-xl font-bold text-white mb-1.5">No shorts yet</h2>
              <p className="text-xs text-zinc-400 mb-6">Short vertical videos will appear here.</p>
              <Link
                href="/studio/upload?type=short"
                className="btn-white px-6 py-2 text-xs font-semibold"
              >
                Upload Short
              </Link>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-3 sm:gap-5 w-full max-w-7xl mx-auto transition-all duration-300">
              {/* Short Player + Action Buttons */}
              <div className="flex items-end gap-3 sm:gap-4 flex-shrink-0">
                {/* Vertical Video Container */}
                <div
                  onClick={togglePlayPause}
                  className="relative aspect-[9/16] h-[calc(100vh-100px)] max-h-[760px] w-auto max-w-[430px] rounded-xl overflow-hidden bg-black shadow-2xl ring-1 ring-inset ring-white/[0.08] flex items-center justify-center cursor-pointer select-none group"
                >
                  <video
                    ref={videoRef}
                    key={currentShort.id}
                    src={resolvedShortUrl || currentShort.videoUrl}
                    autoPlay
                    loop={isLooping}
                    muted={isMuted}
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />

                  {/* Paused Play Icon Indicator */}
                  {!isPlaying && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/35 pointer-events-none z-10 animate-in fade-in zoom-in-75 duration-150">
                      <div className="h-14 w-14 rounded-full bg-black/65 backdrop-blur-md flex items-center justify-center text-white shadow-2xl">
                        <Play className="h-6 w-6 fill-white ml-0.5" />
                      </div>
                    </div>
                  )}

                  {/* Overlay Content */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25 flex flex-col justify-between p-4 pointer-events-none">
                    <div className="flex justify-end items-center pointer-events-auto">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsMuted((prev) => !prev);
                        }}
                        className="h-9 w-9 flex items-center justify-center rounded-lg bg-black/55 hover:bg-black/75 backdrop-blur-md text-white transition-colors cursor-pointer"
                        title={isMuted ? "Unmute (M)" : "Mute (M)"}
                      >
                        {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      </button>
                    </div>

                    {/* Bottom Channel & Title Info */}
                    <div className="pointer-events-auto flex flex-col gap-3">
                      <div className="flex items-center gap-3">
                        <Link
                          href={`/@${currentShort.channel.handle}`}
                          onClick={(e) => e.stopPropagation()}
                          className="h-9 w-9 rounded-full overflow-hidden bg-zinc-800 flex-shrink-0"
                        >
                          <img
                            src={resolveChannelAvatar(currentShort.channel, currentShort, user)}
                            alt={currentShort.channel.displayName}
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                            }}
                          />
                        </Link>
                        <Link
                          href={`/@${currentShort.channel.handle}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-semibold text-sm text-white flex items-center gap-1.5 hover:underline"
                        >
                          <span>@{currentShort.channel.handle}</span>
                          <VerifiedBadge subscribersCount={currentShort.channel.subscribersCount} className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSubscribe(currentShort.channel.handle);
                          }}
                          className={`px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            subscribedMap[currentShort.channel.handle]
                              ? "rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300"
                              : "btn-white"
                          }`}
                        >
                          {subscribedMap[currentShort.channel.handle] ? "Subscribed" : "Subscribe"}
                        </button>
                      </div>

                      <p className="text-sm text-zinc-100 font-medium line-clamp-2">
                        {currentShort.title}
                      </p>

                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Music className="h-3.5 w-3.5" />
                        <span className="truncate">{currentShort.songName}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Action Bar */}
                <div className="flex flex-col items-center gap-3.5 pb-2 flex-shrink-0">
                  {/* Like */}
                  <div className="flex flex-col items-center gap-1">
                    <button
                      onClick={() => toggleLike(currentShort.id)}
                      className={`h-11 w-11 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                        likedMap[currentShort.id]
                          ? "bg-[#262626] text-white ring-1 ring-white/15"
                          : "bg-[#161616] hover:bg-[#222222] text-zinc-300 hover:text-white"
                      }`}
                      title="Like"
                    >
                      <ThumbsUp className={`h-5 w-5 ${likedMap[currentShort.id] ? "fill-white text-white" : ""}`} />
                    </button>
                    <span className="text-[11px] font-medium text-zinc-400 tabular-nums">
                      {(likes[currentShort.id] ?? currentShort.likesCount ?? 0).toLocaleString()}
                    </span>
                  </div>

                  {/* Dislike */}
                  <div className="flex flex-col items-center gap-1">
                    <button
                      onClick={() => toggleDislike(currentShort.id)}
                      className={`h-11 w-11 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                        dislikedMap[currentShort.id]
                          ? "bg-[#262626] text-white ring-1 ring-white/15"
                          : "bg-[#161616] hover:bg-[#222222] text-zinc-300 hover:text-white"
                      }`}
                      title="Dislike"
                    >
                      <ThumbsDown className={`h-5 w-5 ${dislikedMap[currentShort.id] ? "fill-white text-white" : ""}`} />
                    </button>
                    <span className="text-[11px] font-medium text-zinc-400 tabular-nums">
                      {(dislikes[currentShort.id] ?? 0).toLocaleString()}
                    </span>
                  </div>

                  {/* Comments Toggle Button */}
                  <div className="flex flex-col items-center gap-1">
                    <button
                      onClick={() => setIsCommentsOpen((prev) => !prev)}
                      className={`h-11 w-11 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                        isCommentsOpen
                          ? "bg-[#262626] text-white ring-1 ring-white/15"
                          : "bg-[#161616] hover:bg-[#222222] text-zinc-300 hover:text-white"
                      }`}
                      title="Comments"
                    >
                      <MessageSquare className="h-5 w-5" />
                    </button>
                    <span className="text-[11px] font-medium text-zinc-400 tabular-nums">
                      {(commentsMap[currentShort.id]?.length ?? currentShort.commentsCount ?? 0).toLocaleString()}
                    </span>
                  </div>

                  {/* Share */}
                  <div className="flex flex-col items-center gap-1">
                    <button
                      onClick={() => {
                        if (typeof window !== "undefined") {
                          navigator.clipboard?.writeText(`${window.location.origin}/shorts?id=${currentShort.id}`);
                          showToast("Link copied to clipboard!");
                        }
                      }}
                      className="h-11 w-11 flex items-center justify-center rounded-lg bg-[#161616] hover:bg-[#222222] text-zinc-300 hover:text-white transition-colors cursor-pointer"
                      title="Share"
                    >
                      <Share2 className="h-5 w-5" />
                    </button>
                    <span className="text-[11px] font-medium text-zinc-400">Share</span>
                  </div>

                  {/* Settings / More Options */}
                  <div className="relative">
                    <button
                      onClick={() => setIsSettingsOpen((prev) => !prev)}
                      className={`h-11 w-11 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                        isSettingsOpen
                          ? "bg-[#262626] text-white ring-1 ring-white/15"
                          : "bg-[#161616] hover:bg-[#222222] text-zinc-300 hover:text-white"
                      }`}
                      title="Settings"
                    >
                      <MoreVertical className="h-5 w-5" />
                    </button>

                    {isSettingsOpen && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-full bottom-0 mr-3 w-56 rounded-lg bg-[#0c0c0c] border border-white/[0.08] p-1.5 space-y-1 shadow-2xl z-40 animate-in fade-in slide-in-from-right-2 duration-150 text-xs"
                      >
                        {/* Playback speed */}
                        <div className="px-2 py-1 text-zinc-400 font-semibold text-[11px] uppercase tracking-wider">
                          Playback Speed
                        </div>
                        <div className="grid grid-cols-4 gap-1 mb-1">
                          {[0.5, 1, 1.5, 2].map((spd) => (
                            <button
                              key={spd}
                              type="button"
                              onClick={() => handleSpeedChange(spd)}
                              className={`py-1 rounded-md font-medium text-center transition-colors cursor-pointer text-xs ${
                                playbackSpeed === spd
                                  ? "bg-white/[0.14] text-white font-semibold"
                                  : "bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                              }`}
                            >
                              {spd === 1 ? "1x" : `${spd}x`}
                            </button>
                          ))}
                        </div>

                        <div className="h-px bg-gradient-to-r from-white/[0.09] via-white/[0.04] to-transparent my-1" />

                        {/* Loop toggle */}
                        <button
                          type="button"
                          onClick={toggleLoop}
                          className="w-full flex items-center justify-between px-2.5 py-2 rounded-md text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer text-left"
                        >
                          <div className="flex items-center gap-2">
                            <RotateCw className="h-4 w-4 text-zinc-400" />
                            <span>Loop video</span>
                          </div>
                          <span className="text-[11px] font-medium text-zinc-400">
                            {isLooping ? "On" : "Off"}
                          </span>
                        </button>

                        {/* Quality */}
                        <div className="flex items-center justify-between px-2.5 py-2 rounded-md text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer">
                          <div className="flex items-center gap-2">
                            <SlidersHorizontal className="h-4 w-4 text-zinc-400" />
                            <span>Quality</span>
                          </div>
                          <span className="text-[11px] font-medium text-zinc-400">1080p (HD)</span>
                        </div>

                        {/* Report */}
                        <button
                          type="button"
                          onClick={() => {
                            showToast("Feedback sent. Thank you!");
                            setIsSettingsOpen(false);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer text-left"
                        >
                          <Flag className="h-4 w-4 text-zinc-400" />
                          <span>Report</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Desktop Comments Section (Placed on the right side of the Short, matching YouTube) */}
              {isCommentsOpen && (
                <div
                  data-shorts-comments
                  className="hidden md:flex flex-col w-[380px] lg:w-[420px] h-[calc(100vh-100px)] max-h-[760px] rounded-xl bg-[#111111] border border-white/[0.08] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-right-4 duration-200 flex-shrink-0"
                >
                  {/* Header */}
                  <div className="flex items-center justify-between px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-sm text-white">Comments</h3>
                      <span className="text-xs text-zinc-400 font-medium tabular-nums">
                        {(commentsMap[currentShort.id]?.length ?? 0).toLocaleString()}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsCommentsOpen(false)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                      title="Close"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="h-px bg-gradient-to-r from-white/[0.09] via-white/[0.04] to-transparent" />

                  {/* Comment List */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {(!commentsMap[currentShort.id] || commentsMap[currentShort.id].length === 0) ? (
                      <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-xs py-10">
                        <MessageSquare className="h-8 w-8 mb-2 opacity-40" />
                        <p>No comments yet.</p>
                        <p className="text-[11px] text-zinc-600 mt-0.5">Be the first to comment!</p>
                      </div>
                    ) : (
                      commentsMap[currentShort.id].map((comment) => (
                        <div key={comment.id} className="flex gap-3 text-xs">
                          <img
                            src={getLatestAvatar(comment.avatar, comment.authorHandle, comment.author, comment.authorId)}
                            alt={comment.author}
                            className="h-8 w-8 rounded-full object-cover flex-shrink-0"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                            }}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-1">
                              <span className="font-semibold text-zinc-200 truncate">@{comment.author}</span>
                              <span className="text-[11px] text-zinc-500">{getCommentDisplayTime(comment.timeAgo, comment.createdAt, comment.id)}</span>
                              {canDeleteComment(comment) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(comment.id)}
                                  className="ml-auto p-1 rounded text-zinc-500 hover:text-red-400 hover:bg-white/[0.06] transition-colors cursor-pointer"
                                  title="Delete comment"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                            <p className="text-zinc-300 text-xs leading-relaxed break-words">{comment.content}</p>
                            <div className="flex items-center gap-4 mt-2 text-zinc-400">
                              <button
                                type="button"
                                onClick={() => handleCommentVote(comment.id, "like")}
                                className={`flex items-center gap-1 hover:text-white transition-colors cursor-pointer ${
                                  commentVotes[comment.id] === "like" ? "text-white font-bold" : ""
                                }`}
                              >
                                <ThumbsUp className={`h-3 w-3 ${commentVotes[comment.id] === "like" ? "fill-white" : ""}`} />
                                <span className="text-[11px]">{comment.likes}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCommentVote(comment.id, "dislike")}
                                className={`flex items-center gap-1 hover:text-white transition-colors cursor-pointer ${
                                  commentVotes[comment.id] === "dislike" ? "text-white font-bold" : ""
                                }`}
                              >
                                <ThumbsDown className={`h-3 w-3 ${commentVotes[comment.id] === "dislike" ? "fill-white" : ""}`} />
                                <span className="text-[11px]">{comment.dislikes}</span>
                              </button>
                              <button
                                type="button"
                                className="font-semibold hover:text-white transition-colors cursor-pointer"
                              >
                                Reply
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add Comment Input Bar */}
                  <div className="h-px bg-gradient-to-r from-white/[0.09] via-white/[0.04] to-transparent" />
                  <form
                    onSubmit={handleAddComment}
                    className="p-3 bg-[#111111] flex items-center gap-2.5"
                  >
                    <img
                      src={user?.avatarUrl || user?.avatar || "/default-avatar.png"}
                      alt="Avatar"
                      className="h-8 w-8 rounded-full object-cover flex-shrink-0"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Add a comment..."
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      className="flex-1 bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3.5 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/25 transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={!commentInput.trim()}
                      className="btn-white px-4 py-2 disabled:opacity-30 disabled:cursor-not-allowed text-xs font-semibold cursor-pointer flex-shrink-0"
                    >
                      Post
                    </button>
                  </form>
                </div>
              )}

              {/* Mobile Drawer (When screen is small) */}
              {isCommentsOpen && (
                <div
                  className="md:hidden fixed inset-x-0 bottom-0 top-16 z-50 bg-[#0f0f0f] border-t border-white/[0.08] shadow-2xl flex flex-col rounded-t-3xl overflow-hidden animate-in fade-in slide-in-from-bottom duration-200"
                >
                  {/* Header */}
                  <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-white">Comments</h3>
                      <span className="text-xs text-zinc-400">
                        {(commentsMap[currentShort.id]?.length ?? 0).toLocaleString()}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsCommentsOpen(false)}
                      className="p-1.5 rounded-full text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  {/* Comment List */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {(!commentsMap[currentShort.id] || commentsMap[currentShort.id].length === 0) ? (
                      <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-xs py-10">
                        <MessageSquare className="h-8 w-8 mb-2 opacity-40" />
                        <p>No comments yet.</p>
                      </div>
                    ) : (
                      commentsMap[currentShort.id].map((comment) => (
                        <div key={comment.id} className="flex gap-2.5 text-xs">
                          <img
                            src={getLatestAvatar(comment.avatar, comment.authorHandle, comment.author, comment.authorId)}
                            alt={comment.author}
                            className="h-7 w-7 rounded-full object-cover flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="font-semibold text-zinc-200 truncate">@{comment.author}</span>
                              <span className="text-[10px] text-zinc-500">{getCommentDisplayTime(comment.timeAgo, comment.createdAt, comment.id)}</span>
                              {canDeleteComment(comment) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(comment.id)}
                                  className="ml-auto p-1 rounded text-zinc-500 hover:text-red-400 hover:bg-white/[0.06] transition-colors cursor-pointer"
                                  title="Delete comment"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                            <p className="text-zinc-300 text-xs leading-relaxed break-words">{comment.content}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Input Form */}
                  <form
                    onSubmit={handleAddComment}
                    className="p-3 border-t border-white/[0.08] bg-[#121212] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      placeholder="Add a comment..."
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      className="flex-1 bg-white/[0.06] border border-white/[0.08] rounded-full px-3.5 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/20 transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={!commentInput.trim()}
                      className="btn-white px-3.5 py-1.5 text-xs font-semibold disabled:opacity-30 cursor-pointer"
                    >
                      Post
                    </button>
                  </form>
                </div>
              )}

              {/* Up/Down Navigation Controls */}
              <div className="hidden xl:flex flex-col gap-2.5 flex-shrink-0 ml-2">
                <button
                  onClick={handlePrev}
                  disabled={currentIndex === 0}
                  className="rounded-lg p-2.5 bg-[#161616] text-zinc-300 disabled:opacity-30 hover:bg-[#222222] hover:text-white transition-colors cursor-pointer"
                  title="Previous Short (↑)"
                >
                  <ChevronUp className="h-5 w-5" />
                </button>
                <button
                  onClick={handleNext}
                  disabled={currentIndex === shortsList.length - 1}
                  className="rounded-lg p-2.5 bg-[#161616] text-zinc-300 disabled:opacity-30 hover:bg-[#222222] hover:text-white transition-colors cursor-pointer"
                  title="Next Short (↓)"
                >
                  <ChevronDown className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
