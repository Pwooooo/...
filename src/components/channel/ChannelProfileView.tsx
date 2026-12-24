"use client";

import React, { useState, use, useEffect, useRef } from "react";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import VideoCard from "@/components/video/VideoCard";
import {
  CheckCircle2,
  Bell,
  Share2,
  Film,
  Plus,
  Pencil,
  MoreHorizontal,
  Camera,
  Globe,
  Info,
  PlaySquare,
  TrendingUp,
  X,
  Settings,
  Sparkles,
  UserX,
  ExternalLink,
  Link as LinkIcon,
  ImagePlus,
  Move,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { VideoItem } from "@/types";
import Link from "next/link";
import CommunityTab from "@/components/channel/CommunityTab";
import { getAllCombinedVideos, fetchServerVideos, isUserVideoOwner } from "@/lib/video-storage";
import VerifiedBadge from "@/components/common/VerifiedBadge";
import AvatarDecorationOverlay from "@/components/common/AvatarDecorationOverlay";
import { AVATAR_DECORATIONS } from "@/lib/decorations";
import { getNameColorClass, NAME_COLORS } from "@/lib/name-colors";
import MediaPositionModal, { MediaPosition } from "@/components/channel/MediaPositionModal";
import { formatSubscribers } from "@/lib/utils";
import {
  findUserByHandle,
  fetchRemoteUserByHandle,
  validateDisplayName,
  validateHandle,
  resolveChannelAvatar,
  UserRecord,
} from "@/lib/user-validation";

const PROFILE_TABS = ["Videos", "Playlists", "Community", "About"];

function isVideoMedia(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith("data:video/")) return true;
  const clean = url.split("?")[0].toLowerCase();
  return clean.endsWith(".mp4") || clean.endsWith(".webm") || clean.endsWith(".mov");
}

interface ChannelProfileViewProps {
  params?: Promise<{ handle: string }>;
  isSelfProfile?: boolean;
}

export default function ChannelProfileView({
  params,
  isSelfProfile = false,
}: ChannelProfileViewProps) {
  const resolvedParams = params ? use(params) : null;
  const { user, openAuthModal, updateUser } = useAuth();

  const [activeTab, setActiveTab] = useState("Videos");
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNameColorOpen, setIsNameColorOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editHandle, setEditHandle] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editCountry, setEditCountry] = useState("");
  const [editAvatarUrl, setEditAvatarUrl] = useState("");
  const [editBannerUrl, setEditBannerUrl] = useState("");
  const [editAvatarPos, setEditAvatarPos] = useState<MediaPosition>({ x: 50, y: 50, zoom: 1 });
  const [editDecoration, setEditDecoration] = useState("");
  const [isAvatarMenuOpen, setIsAvatarMenuOpen] = useState(false);
  const [isDecoModalOpen, setIsDecoModalOpen] = useState(false);
  const [editBannerPos, setEditBannerPos] = useState<MediaPosition>({ x: 50, y: 50, zoom: 1 });
  const [positionModal, setPositionModal] = useState<{
    mode: "avatar" | "banner";
    previewUrl: string;
    isVideo: boolean;
    isAnimated: boolean;
    file: File | null;
  } | null>(null);
  const [isUploadingMedia, setIsUploadingMedia] = useState<"avatar" | "banner" | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const [allVideos, setAllVideos] = useState<VideoItem[]>([]);
  const [channelLinks, setChannelLinks] = useState<{ title: string; url: string }[]>([]);
  const [remoteUser, setRemoteUser] = useState<UserRecord | null>(null);
  const [isCheckingRemote, setIsCheckingRemote] = useState(false);

  // Resolve target handle
  const rawParamHandle = resolvedParams?.handle ? decodeURIComponent(resolvedParams.handle).replace(/^%40|^@/, "").trim() : "";
  const cleanHandle = isSelfProfile
    ? (user?.handle || "").replace(/^@/, "").trim()
    : rawParamHandle;

  const targetClean = cleanHandle.toLowerCase();
  const userHandle = (user?.handle || "").replace(/^@/, "").trim().toLowerCase();
  const userName = (user?.name || "").trim().toLowerCase();
  const userId = (user?.id || "").trim().toLowerCase();

  const isOwnProfile = Boolean(
    user && (isSelfProfile || userHandle === targetClean || userName === targetClean || userId === targetClean)
  );

  useEffect(() => {
    const loadVideos = () => {
      try {
        setAllVideos(getAllCombinedVideos());
      } catch {
        setAllVideos([]);
      }
    };

    loadVideos();
    fetchServerVideos().then(() => loadVideos());
    window.addEventListener("entropy_videos_updated", loadVideos);
    window.addEventListener("entropy_user_updated", loadVideos);
    window.addEventListener("storage", loadVideos);
    return () => {
      window.removeEventListener("entropy_videos_updated", loadVideos);
      window.removeEventListener("entropy_user_updated", loadVideos);
      window.removeEventListener("storage", loadVideos);
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const tabParam = sp.get("tab");
      if (tabParam && PROFILE_TABS.includes(tabParam)) {
        setActiveTab(tabParam);
      }
    }
  }, []);

  useEffect(() => {
    if (user && isOwnProfile) {
      setEditName(user.name || "");
      setEditHandle(user.handle || "");
      setEditBio(user.bio || "");
      setEditCountry(user.country || "");
      setEditAvatarUrl(user.avatarUrl || user.avatar || "");
      setEditBannerUrl(user.bannerUrl || "");
      setEditAvatarPos(user.avatarPosition || { x: 50, y: 50, zoom: 1 });
      setEditDecoration(user.avatarDecoration || "");
      setEditBannerPos(user.bannerPosition || { x: 50, y: 50, zoom: 1 });
    }
  }, [user, isOwnProfile]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("entropy_channel_links");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setChannelLinks(parsed);
          }
        } else if (isOwnProfile) {
          setChannelLinks([
            { title: "Website", url: "https://entropyy.vercel.app" },
            { title: "GitHub", url: "https://github.com/YourUsername/YourProject" },
          ]);
        }
      } catch {}
    }
  }, [isOwnProfile]);

  // Sync subscription state with localStorage
  useEffect(() => {
    if (!cleanHandle || typeof window === "undefined") return;
    const chKey = `entropy_subscribed_${cleanHandle.toLowerCase()}`;
    const checkSub = () => {
      try {
        setIsSubscribed(localStorage.getItem(chKey) === "true");
      } catch {}
    };
    checkSub();
    window.addEventListener("entropy_subscriptions_updated", checkSub);
    window.addEventListener("storage", checkSub);
    return () => {
      window.removeEventListener("entropy_subscriptions_updated", checkSub);
      window.removeEventListener("storage", checkSub);
    };
  }, [cleanHandle]);

  // Always refresh remote user from Key-Value store for latest cosmetics & profile data
  useEffect(() => {
    if (cleanHandle && !isOwnProfile) {
      const hasLocal = Boolean(findUserByHandle(cleanHandle));
      if (!hasLocal) setIsCheckingRemote(true);
      fetchRemoteUserByHandle(cleanHandle)
        .then((found) => {
          if (found) setRemoteUser(found);
        })
        .finally(() => {
          if (!hasLocal) setIsCheckingRemote(false);
        });
    }
  }, [cleanHandle, isOwnProfile]);

  // If visiting /profile while not logged in, prompt sign in
  if (isSelfProfile && !user) {
    return (
      <div className="min-h-screen bg-black text-zinc-100 flex flex-col">
        <Navbar />
        <div className="flex flex-1">
          <Sidebar />
          <main className="flex-1 flex items-center justify-center p-6">
            <div className="rounded-3xl bg-zinc-950 border border-white/10 p-10 max-w-md w-full text-center flex flex-col items-center shadow-2xl">
              <div className="h-16 w-16 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center text-white mb-4">
                <Sparkles className="h-8 w-8 text-zinc-300" />
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Sign in to view your profile</h2>
              <p className="text-xs text-zinc-400 mb-6 leading-relaxed">
                Connect to customize your profile header, manage uploads, and track your channel activity.
              </p>
              <button
                type="button"
                onClick={openAuthModal}
                className="rounded-full bg-white hover:bg-zinc-200 text-black px-6 py-2.5 text-xs font-bold transition-all cursor-pointer shadow-lg"
              >
                Sign In
              </button>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // Filter videos that belong to this channel
  const channelVideos = allVideos.filter((v: VideoItem) => {
    if (!v) return false;
    if (isOwnProfile && user) {
      return isUserVideoOwner(v, user);
    }
    if (!v.channel) return false;
    const h = typeof v.channel.handle === "string" ? v.channel.handle.replace(/^@/, "").toLowerCase() : "";
    const id = typeof v.channel.id === "string" ? v.channel.id.toLowerCase() : "";
    const d = typeof v.channel.displayName === "string" ? v.channel.displayName.toLowerCase() : "";
    return h === targetClean || id === targetClean || d === targetClean;
  });

  // Check if channel exists (either logged in user, registered in localStorage/KV, or creator of uploaded videos)
  const registeredUser = remoteUser || (cleanHandle ? findUserByHandle(cleanHandle) : null);
  const channelExists = isOwnProfile || Boolean(registeredUser) || channelVideos.length > 0;

  if (isCheckingRemote) {
    return (
      <div className="min-h-screen bg-black text-zinc-100 flex flex-col">
        <Navbar />
        <div className="flex flex-1">
          <Sidebar />
          <main className="flex-1 flex items-center justify-center p-6">
            <div className="h-8 w-8 rounded-full border-2 border-white/20 border-t-white animate-spin" />
          </main>
        </div>
      </div>
    );
  }

  // If handle does not exist anywhere, show a clean 404 screen (no fake user!)
  if (!channelExists) {
    return (
      <div className="min-h-screen bg-black text-zinc-100 flex flex-col">
        <Navbar />
        <div className="flex flex-1">
          <Sidebar />
          <main className="flex-1 flex items-center justify-center p-6">
            <div className="rounded-3xl bg-zinc-950 border border-white/10 p-10 max-w-md w-full text-center flex flex-col items-center shadow-2xl">
              <div className="h-16 w-16 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center text-zinc-400 mb-4 shadow-inner">
                <UserX className="h-8 w-8 text-zinc-400" />
              </div>
              <h2 className="text-xl font-bold text-white mb-2">This channel does not exist</h2>
              <p className="text-xs text-zinc-400 mb-6 leading-relaxed">
                The user <span className="text-white font-semibold">@{cleanHandle}</span> could not be found. Check the handle or explore creators and videos on Entropy.
              </p>
              <Link
                href="/"
                className="rounded-full bg-white hover:bg-zinc-200 text-black px-6 py-2.5 text-xs font-bold transition-all shadow-lg"
              >
                Go to Home
              </Link>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // Resolve channel subscriber count from videos, registered user, or auth user
  const channelSubscribers =
    (channelVideos.find((v) => typeof v.channel?.subscribersCount === "number" && v.channel.subscribersCount > 0)?.channel?.subscribersCount) ??
    (registeredUser?.subscribersCount) ??
    (isOwnProfile && typeof user?.subscribersCount === "number" ? user.subscribersCount : undefined) ??
    (channelVideos[0]?.channel?.subscribersCount) ??
    0;

  // Resolve channel metadata
  const channel = isOwnProfile && user
    ? {
        id: user.id,
        handle: (user.handle || cleanHandle).replace(/^@/, ""),
        displayName: user.name || cleanHandle,
        avatarUrl: user.avatarUrl || user.avatar || "",
        avatarPosition: user.avatarPosition,
        avatarDecoration: user.avatarDecoration || "",
        nameColor: user.nameColor || "",
        bannerUrl: user.bannerUrl || "",
        bannerPosition: user.bannerPosition,
        description: user.bio || "Welcome to my Entropy channel!",
        country: user.country || "",
        joinedAt: user.joinedAt || "Joined recently",
        subscribersCount: channelSubscribers,
      }
    : registeredUser
    ? {
        id: registeredUser.id,
        handle: (registeredUser.handle || cleanHandle).replace(/^@/, ""),
        displayName: registeredUser.name || cleanHandle,
        avatarUrl: registeredUser.avatarUrl || registeredUser.avatar || "",
        avatarPosition: registeredUser.avatarPosition,
        avatarDecoration: registeredUser.avatarDecoration || "",
        nameColor: registeredUser.nameColor || "",
        bannerUrl: registeredUser.bannerUrl || "",
        bannerPosition: registeredUser.bannerPosition,
        description: registeredUser.bio || `Official channel for @${registeredUser.handle}.`,
        country: registeredUser.country || "",
        joinedAt: registeredUser.joinedAt || "Joined recently",
        subscribersCount: channelSubscribers,
      }
    : {
        id: channelVideos[0]?.channel?.id || `ch-${cleanHandle}`,
        handle: (channelVideos[0]?.channel?.handle || cleanHandle).replace(/^@/, ""),
        displayName: channelVideos[0]?.channel?.displayName || cleanHandle,
        avatarUrl: channelVideos[0]?.channel?.avatarUrl || "",
        avatarPosition: undefined,
        avatarDecoration: "",
        nameColor: "",
        bannerUrl: "",
        bannerPosition: undefined,
        description: `Official channel for @${cleanHandle}. Watch the latest releases and live streams.`,
        country: "",
        joinedAt: "Joined recently",
        subscribersCount: channelSubscribers,
      };

  const totalViews = channelVideos.reduce((acc, v) => acc + (v.viewCount || 0), 0);

  const handleToggleSubscribe = () => {
    if (!cleanHandle) return;
    const next = !isSubscribed;
    setIsSubscribed(next);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(`entropy_subscribed_${cleanHandle.toLowerCase()}`, next ? "true" : "false");
        window.dispatchEvent(new Event("entropy_subscriptions_updated"));
      } catch {}
    }
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      const shareUrl = `${window.location.origin}/profile/@${channel.handle}`;
      navigator.clipboard?.writeText(shareUrl);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    }
  };

  const handleMediaFileSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "avatar" | "banner"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    if (!isImage && !isVideo) {
      setEditError("Please select a valid image, GIF, or MP4/WebM video file.");
      return;
    }

    const isAnimated = file.type === "image/gif" || file.type === "image/webp" || isVideo;
    const previewUrl = URL.createObjectURL(file);
    setEditError(null);
    setPositionModal({
      mode: kind,
      previewUrl,
      isVideo,
      isAnimated,
      file,
    });
  };

  const handlePositionDone = async (result: { croppedDataUrl?: string; position: MediaPosition }) => {
    if (!positionModal) return;
    const { mode, previewUrl, file, isVideo } = positionModal;
    const setter = mode === "banner" ? setEditBannerUrl : setEditAvatarUrl;
    const posSetter = mode === "banner" ? setEditBannerPos : setEditAvatarPos;

    if (previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setPositionModal(null);
    posSetter(result.position);

    // If static image was baked onto canvas, use/upload the cropped JPEG
    if (result.croppedDataUrl) {
      setter(result.croppedDataUrl);
      return;
    }

    if (!file) return;
    setIsUploadingMedia(mode);

    // 1. Try direct Tigris presigned upload
    try {
      const res = await fetch("/api/tigris/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type || (isVideo ? "video/mp4" : "image/jpeg"),
          type: mode,
          videoId: `${mode}-${(cleanHandle || "user").replace(/[^a-z0-9_-]/gi, "")}-${Date.now()}`,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.uploadUrl && data?.fileUrl) {
          const putRes = await fetch(data.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": file.type || "application/octet-stream" },
            body: file,
          });
          if (putRes.ok) {
            setter(data.fileUrl);
            setIsUploadingMedia(null);
            return;
          }
        }
      }
    } catch {
      // Fall back to local Data URL below
    }

    // 2. Fallback: preserve GIF/WebP/Video animation directly as Data URL
    if (file.size > 4 * 1024 * 1024) {
      setEditError("Animated files over 4 MB require Tigris storage to be configured.");
      setIsUploadingMedia(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === "string") {
        setter(event.target.result);
      }
      setIsUploadingMedia(null);
    };
    reader.onerror = () => {
      setEditError("Failed to read media file.");
      setIsUploadingMedia(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);

    const isShortNameExempt = Boolean(
      user && (user.handle?.toLowerCase() === "0" || user.name === "0")
    );

    const nameVal = validateDisplayName(editName, isShortNameExempt);
    if (!nameVal.valid) {
      setEditError(nameVal.error || "Invalid name");
      return;
    }

    const handleVal = validateHandle(editHandle, user?.id, isShortNameExempt);
    if (!handleVal.valid) {
      setEditError(handleVal.error || "Invalid handle");
      return;
    }

    updateUser({
      name: editName.trim(),
      handle: handleVal.cleanHandle,
      bio: editBio.trim(),
      country: editCountry.trim(),
      avatarUrl: editAvatarUrl.trim(),
      avatarPosition: editAvatarPos,
      avatarDecoration: editDecoration,
      bannerUrl: editBannerUrl.trim(),
      bannerPosition: editBannerPos,
    });
    setIsEditModalOpen(false);
  };

  const channelAvatar = resolveChannelAvatar(
    channel,
    undefined,
    isOwnProfile ? user : null
  );

  return (
    <div className="min-h-screen bg-black text-zinc-100 flex flex-col">
      <Navbar />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 overflow-x-hidden p-4 md:p-8">
          <div className="max-w-5xl mx-auto">
            {/* Channel Banner (supports static images, GIFs, and animated MP4/WebM) */}
            <div className="relative h-36 sm:h-48 md:h-56 w-full rounded-2xl bg-[#171717] overflow-hidden group">
              {channel.bannerUrl ? (
                isVideoMedia(channel.bannerUrl) ? (
                  <video
                    src={channel.bannerUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    style={
                      channel.bannerPosition
                        ? {
                            objectPosition: `${channel.bannerPosition.x}% ${channel.bannerPosition.y}%`,
                            transform: `scale(${channel.bannerPosition.zoom})`,
                          }
                        : undefined
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={channel.bannerUrl}
                    alt={`${channel.displayName} banner`}
                    style={
                      channel.bannerPosition
                        ? {
                            objectPosition: `${channel.bannerPosition.x}% ${channel.bannerPosition.y}%`,
                            transform: `scale(${channel.bannerPosition.zoom})`,
                          }
                        : undefined
                    }
                    className="h-full w-full object-cover"
                  />
                )
              ) : null}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent to-black/25" />
              {isOwnProfile && (
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(true)}
                  className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 backdrop-blur-sm text-white text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5 cursor-pointer border border-white/10"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Edit banner</span>
                </button>
              )}
            </div>

            {/* Profile Info Header Bar (Overlapping Banner) */}
            <div className="px-4 sm:px-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 mb-6">
                {/* Left: Circular Avatar + Name/Handle */}
                <div className={`flex items-end ${channel.avatarDecoration ? "gap-8 sm:gap-9" : "gap-3.5 sm:gap-4"}`}>
                  {/* Circular Avatar with Blue Status Dot */}
                  {isOwnProfile ? (
                    <button
                      type="button"
                      onClick={() => setIsEditModalOpen(true)}
                      className="relative flex-shrink-0 z-10 cursor-pointer group text-left"
                      title="Click to edit profile"
                      aria-label="Edit profile and avatar"
                    >
                      <div className={`relative h-24 w-24 sm:h-28 sm:w-28 rounded-full ${channel.avatarDecoration ? "" : "border-4 border-black"} bg-zinc-900 text-white shadow-2xl overflow-hidden flex items-center justify-center font-bold text-3xl sm:text-4xl transition-transform duration-200 group-hover:scale-105`}>
                        {isVideoMedia(channelAvatar) ? (
                          <video
                            src={channelAvatar}
                            autoPlay
                            loop
                            muted
                            playsInline
                            style={
                              channel.avatarPosition
                                ? {
                                    objectPosition: `${channel.avatarPosition.x}% ${channel.avatarPosition.y}%`,
                                    transform: `scale(${channel.avatarPosition.zoom})`,
                                  }
                                : undefined
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={channelAvatar}
                            alt={channel.displayName}
                            style={
                              channel.avatarPosition
                                ? {
                                    objectPosition: `${channel.avatarPosition.x}% ${channel.avatarPosition.y}%`,
                                    transform: `scale(${channel.avatarPosition.zoom})`,
                                  }
                                : undefined
                            }
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                            }}
                          />
                        )}
                        {/* Hover Overlay */}
                        <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity text-white">
                          <Camera className="h-6 w-6 mb-1" />
                          <span className="text-[10px] font-semibold">Change</span>
                        </div>
                      </div>
                      <AvatarDecorationOverlay decorationId={channel.avatarDecoration} />
                      {/* Sky Blue Active Indicator Dot */}
                      <span
                        className="absolute bottom-1 right-1.5 h-4 w-4 rounded-full bg-[#00a8ff] border-2 border-black shadow-md ring-2 ring-[#00a8ff]/20"
                        title="Online"
                      />
                    </button>
                  ) : (
                    <div className="relative flex-shrink-0 z-10">
                      <div className={`relative h-24 w-24 sm:h-28 sm:w-28 rounded-full ${channel.avatarDecoration ? "" : "border-4 border-black"} bg-zinc-900 text-white shadow-2xl overflow-hidden flex items-center justify-center font-bold text-3xl sm:text-4xl`}>
                        {isVideoMedia(channelAvatar) ? (
                          <video
                            src={channelAvatar}
                            autoPlay
                            loop
                            muted
                            playsInline
                            style={
                              channel.avatarPosition
                                ? {
                                    objectPosition: `${channel.avatarPosition.x}% ${channel.avatarPosition.y}%`,
                                    transform: `scale(${channel.avatarPosition.zoom})`,
                                  }
                                : undefined
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={channelAvatar}
                            alt={channel.displayName}
                            style={
                              channel.avatarPosition
                                ? {
                                    objectPosition: `${channel.avatarPosition.x}% ${channel.avatarPosition.y}%`,
                                    transform: `scale(${channel.avatarPosition.zoom})`,
                                  }
                                : undefined
                            }
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                            }}
                          />
                        )}
                      </div>
                      <AvatarDecorationOverlay decorationId={channel.avatarDecoration} />
                      <span
                        className="absolute bottom-1 right-1.5 h-4 w-4 rounded-full bg-[#00a8ff] border-2 border-black shadow-md ring-2 ring-[#00a8ff]/20"
                        title="Online"
                      />
                    </div>
                  )}

                  {/* Name and Handle */}
                  <div className="pb-1 sm:pb-2 relative">
                    <div className="flex items-center gap-2">
                      {isOwnProfile ? (
                        <button
                          type="button"
                          onClick={() => setIsNameColorOpen((v) => !v)}
                          title="Change name color"
                          className={`text-xl sm:text-2xl font-bold tracking-tight leading-tight cursor-pointer hover:opacity-85 transition-opacity text-left ${getNameColorClass(channel.nameColor, "text-white")}`}
                        >
                          {channel.displayName}
                        </button>
                      ) : (
                        <h1 className={`text-xl sm:text-2xl font-bold tracking-tight leading-tight ${getNameColorClass(channel.nameColor, "text-white")}`}>
                          {channel.displayName}
                        </h1>
                      )}
                      <VerifiedBadge
                        subscribersCount={(channel.subscribersCount || 0) + (isSubscribed ? 1 : 0)}
                        className="h-5 w-5"
                      />
                    </div>
                    <p className="text-xs sm:text-sm text-zinc-400 font-normal mt-0.5 flex flex-wrap items-center gap-1.5">
                      {isOwnProfile ? (
                        <button
                          type="button"
                          onClick={() => setIsNameColorOpen((v) => !v)}
                          title="Change name color"
                          className={`font-semibold hover:underline cursor-pointer ${getNameColorClass(channel.nameColor, "text-white")}`}
                        >
                          @{channel.handle}
                        </button>
                      ) : (
                        <Link
                          href={`/profile/@${channel.handle}`}
                          className={`font-semibold hover:underline cursor-pointer ${getNameColorClass(channel.nameColor, "text-white")}`}
                          title="Channel handle"
                        >
                          @{channel.handle}
                        </Link>
                      )}
                      <span className="text-zinc-600">•</span>
                      <span>
                        {formatSubscribers((channel.subscribersCount || 0) + (isSubscribed ? 1 : 0))}
                      </span>
                      <span className="text-zinc-600">•</span>
                      <span>{channelVideos.length} {channelVideos.length === 1 ? "video" : "videos"}</span>
                    </p>

                    {isOwnProfile && isNameColorOpen && (() => {
                      let ownedIds: string[] = [];
                      if (typeof window !== "undefined") {
                        try {
                          const rawOwned = localStorage.getItem("entropy_owned_name_colors");
                          if (rawOwned) {
                            const parsed = JSON.parse(rawOwned);
                            if (Array.isArray(parsed)) ownedIds = parsed;
                          }
                          if (localStorage.getItem("entropy_christmas_gift_2026_claimed") === "true") {
                            if (!ownedIds.includes("frost")) ownedIds.push("frost");
                          }
                        } catch {}
                      }
                      if (channel.nameColor && !ownedIds.includes(channel.nameColor)) {
                        ownedIds.push(channel.nameColor);
                      }
                      const ownedColors = NAME_COLORS.filter((nc) => ownedIds.includes(nc.id));

                      return (
                        <>
                          <div
                            className="fixed inset-0 z-40"
                            onClick={() => setIsNameColorOpen(false)}
                            aria-hidden="true"
                          />
                          <div className="absolute left-0 top-full mt-2 z-50 w-64 rounded-lg bg-[#111111] shadow-2xl p-2 space-y-1.5 select-none">
                            <div className="flex items-center justify-between px-1.5 pb-1">
                              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                                Your Name Colors
                              </span>
                              <span className="text-[10px] font-mono text-zinc-500">
                                {ownedColors.length + 1} owned
                              </span>
                            </div>

                            {/* Default White Card */}
                            <button
                              type="button"
                              onClick={() => {
                                updateUser({ nameColor: "" });
                                setIsNameColorOpen(false);
                              }}
                              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md cursor-pointer transition-all text-left ${
                                !channel.nameColor
                                  ? "bg-white/[0.1] shadow-inner"
                                  : "bg-white/[0.03] hover:bg-white/[0.07]"
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-white truncate">
                                  {channel.displayName}
                                </p>
                                <p className="text-[10px] text-zinc-400">Default White</p>
                              </div>
                              <span
                                className={`h-2.5 w-2.5 rounded-full flex-shrink-0 ${
                                  !channel.nameColor ? "bg-white ring-4 ring-white/20" : "bg-white/30"
                                }`}
                              />
                            </button>

                            {/* Owned / Claimed Color Cards */}
                            {ownedColors.map((nc) => {
                              const active = channel.nameColor === nc.id;
                              return (
                                <button
                                  key={nc.id}
                                  type="button"
                                  onClick={() => {
                                    updateUser({ nameColor: nc.id });
                                    setIsNameColorOpen(false);
                                  }}
                                  className={`relative w-full overflow-hidden flex items-center justify-between gap-3 px-3 py-2.5 rounded-md cursor-pointer transition-all text-left ${
                                    active
                                      ? "bg-white/[0.1] shadow-inner"
                                      : "bg-white/[0.03] hover:bg-white/[0.07]"
                                  }`}
                                >
                                  <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-y-0 left-0 w-1"
                                    style={{ background: nc.swatchStyle }}
                                  />
                                  <div className="min-w-0 pl-1">
                                    <p className={`text-sm font-bold truncate ${nc.textClass}`}>
                                      {channel.displayName}
                                    </p>
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                      <span className="text-[10px] text-zinc-300 font-medium">
                                        {nc.title}
                                      </span>
                                      <span className="text-[9px] uppercase tracking-wider px-1 py-0.2 rounded bg-white/[0.08] text-zinc-300 font-semibold">
                                        {nc.price === "Gift" ? "Gift" : nc.category}
                                      </span>
                                    </div>
                                  </div>
                                  <span
                                    className="h-3 w-3 rounded-full flex-shrink-0"
                                    style={{
                                      background: nc.swatchStyle,
                                      boxShadow: active ? "0 0 0 3px rgba(255,255,255,0.22)" : undefined,
                                    }}
                                  />
                                </button>
                              );
                            })}

                            {ownedColors.length === 0 && (
                              <p className="px-2 py-2 text-[11px] text-zinc-500 text-center leading-snug">
                                Unlock more name colors from gifts or the Shop.
                              </p>
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-2 pb-1 sm:pb-2 self-start sm:self-end">
                  {isOwnProfile ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsEditModalOpen(true)}
                        className="flex items-center gap-1.5 rounded-lg bg-[#181818] hover:bg-[#222222] text-white px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5 text-zinc-300" />
                        <span>Edit Profile</span>
                      </button>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setIsMenuOpen(!isMenuOpen)}
                          className="p-2 rounded-lg bg-[#181818] hover:bg-[#222222] text-white transition-colors cursor-pointer flex items-center justify-center"
                          title="More options"
                        >
                          <MoreHorizontal className="h-4 w-4 text-zinc-200" />
                        </button>

                        {isMenuOpen && (
                          <div className="absolute right-0 top-full mt-1.5 w-52 rounded-[4px] bg-[#111111] shadow-2xl p-1.5 space-y-0.5 z-30 animate-in fade-in zoom-in-95 select-none overflow-hidden">
                            <button
                              type="button"
                              onClick={() => {
                                handleShare();
                                setIsMenuOpen(false);
                              }}
                              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors cursor-pointer text-left"
                            >
                              <Share2 className="h-3.5 w-3.5 text-zinc-200" />
                              <span>Copy profile link</span>
                            </button>
                            <Link
                              href="/studio/upload"
                              onClick={() => setIsMenuOpen(false)}
                              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                            >
                              <Plus className="h-3.5 w-3.5 text-zinc-200" />
                              <span>Upload video</span>
                            </Link>
                            <Link
                              href="/studio/videos"
                              onClick={() => setIsMenuOpen(false)}
                              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                            >
                              <Film className="h-3.5 w-3.5 text-zinc-200" />
                              <span>Manage videos</span>
                            </Link>
                            <Link
                              href="/settings"
                              onClick={() => setIsMenuOpen(false)}
                              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                            >
                              <Settings className="h-3.5 w-3.5 text-zinc-200" />
                              <span>Settings</span>
                            </Link>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleSubscribe}
                        className={`flex items-center gap-2 px-5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                          isSubscribed
                            ? "rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white"
                            : "btn-white"
                        }`}
                      >
                        {isSubscribed ? (
                          <>
                            <Bell className="h-3.5 w-3.5" />
                            <span>Subscribed</span>
                          </>
                        ) : (
                          <span>Subscribe</span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleShare}
                        className="p-2 rounded-lg bg-[#181818] hover:bg-[#222222] text-white transition-colors cursor-pointer flex items-center justify-center relative"
                        title="Share channel"
                      >
                        <Share2 className="h-4 w-4 text-zinc-300" />
                        {isCopied && (
                          <span className="absolute -top-8 right-0 bg-white text-black px-2 py-0.5 rounded text-[10px] font-bold shadow-lg animate-in fade-in">
                            Copied!
                          </span>
                        )}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Bio & Copied Feedback */}
              <div className="mb-4 max-w-2xl">
                <div
                  onClick={() => setIsAboutModalOpen(true)}
                  className="cursor-pointer group flex items-start gap-1.5 text-xs sm:text-sm text-zinc-300 hover:text-white transition-colors"
                >
                  <p className="line-clamp-2 leading-relaxed">
                    {channel.description || "Welcome to my Entropy channel!"}
                  </p>
                  <span className="text-xs font-bold text-white group-hover:underline flex-shrink-0 pt-0.5">
                    ...more
                  </span>
                </div>
              </div>

              {isCopied && isOwnProfile && (
                <div className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5 mb-4 animate-in fade-in">
                  <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                  <span>Profile link copied to clipboard!</span>
                </div>
              )}

              {/* Navigation Tabs (Pill style - EXACT match) */}
              <div className="flex items-center gap-2 mt-6 overflow-x-auto scrollbar-none pb-1">
                {PROFILE_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`px-3.5 py-1.5 rounded-[4px] text-sm font-semibold transition-all duration-200 ease-out cursor-pointer ${
                      activeTab === tab
                        ? "bg-white/[0.08] text-white shadow-sm"
                        : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="py-6">
                {activeTab === "Videos" && (
                  <div>
                    {channelVideos.length === 0 ? (
                      <div className="py-12 text-center rounded-2xl bg-zinc-900/40 border border-dashed border-zinc-800 p-8 flex flex-col items-center">
                        <Film className="h-10 w-10 text-zinc-600 mb-3" />
                        <h3 className="text-sm font-bold text-white mb-1">
                          {isOwnProfile ? "No uploaded videos" : "No videos yet"}
                        </h3>
                        <p className="text-xs text-zinc-400 mb-4 max-w-sm">
                          {isOwnProfile
                            ? "Upload videos through Entropy Studio to showcase them on your profile."
                            : "This channel hasn't uploaded any videos yet."}
                        </p>
                        {isOwnProfile && (
                          <Link
                            href="/studio/upload"
                            className="btn-white px-4 py-2 text-xs font-semibold"
                          >
                            Upload a video
                          </Link>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {channelVideos.map((video) => (
                          <VideoCard key={video.id} video={video} />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "Playlists" && (
                  <div className="py-12 text-center rounded-2xl bg-[#141414] border border-white/[0.08] p-8">
                    <p className="text-xs text-zinc-400">No public playlists created yet.</p>
                  </div>
                )}

                {activeTab === "Community" && (
                  <CommunityTab
                    channel={{
                      id: channel.id,
                      handle: channel.handle,
                      displayName: channel.displayName,
                      avatarUrl: channelAvatar,
                    }}
                    isOwnProfile={isOwnProfile}
                  />
                )}

                {activeTab === "About" && (
                  <div className="space-y-6 max-w-xl text-xs sm:text-sm text-zinc-300">
                    <div>
                      <h4 className="text-sm font-bold text-white mb-2">Description</h4>
                      <p className="text-zinc-300 leading-relaxed whitespace-pre-line">
                        {channel.description || "No description provided."}
                      </p>
                    </div>

                    <div className="pt-2">
                      <h4 className="text-base font-bold text-white mb-4">More info</h4>
                      <div className="space-y-4 text-xs sm:text-sm text-zinc-200">
                        <div className="flex items-center gap-3.5">
                          <LinkIcon className="h-4 w-4 text-zinc-400 flex-shrink-0" />
                          <span className="truncate hover:underline cursor-pointer select-all" onClick={handleShare}>
                            entropyy.vercel.app/profile/@{channel.handle}
                          </span>
                        </div>

                        {channel.country && (
                          <div className="flex items-center gap-3.5">
                            <Globe className="h-4 w-4 text-zinc-400 flex-shrink-0" />
                            <span>{channel.country}</span>
                          </div>
                        )}

                        <div className="flex items-center gap-3.5">
                          <Info className="h-4 w-4 text-zinc-400 flex-shrink-0" />
                          <span>{channel.joinedAt || "Joined recently"}</span>
                        </div>

                        <div className="flex items-center gap-3.5">
                          <PlaySquare className="h-4 w-4 text-zinc-400 flex-shrink-0" />
                          <span>{channelVideos.length} {channelVideos.length === 1 ? "video" : "videos"}</span>
                        </div>

                        <div className="flex items-center gap-3.5">
                          <TrendingUp className="h-4 w-4 text-zinc-400 flex-shrink-0" />
                          <span>{totalViews.toLocaleString()} {totalViews === 1 ? "view" : "views"}</span>
                        </div>
                      </div>
                    </div>

                    {channelLinks.length > 0 && (
                      <div className="pt-2">
                        <h4 className="text-base font-bold text-white mb-3">Links</h4>
                        <div className="space-y-2">
                          {channelLinks.map((l, i) => (
                            <a
                              key={i}
                              href={l.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between text-xs text-zinc-200 hover:text-white p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.04] transition-colors"
                            >
                              <span className="font-semibold">{l.title || "Link"}</span>
                              <div className="flex items-center gap-1 text-zinc-400 font-mono text-[11px]">
                                <span className="truncate max-w-[200px]">{l.url.replace(/^https?:\/\//, "")}</span>
                                <ExternalLink className="h-3 w-3 flex-shrink-0" />
                              </div>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Edit Profile Modal */}
      {isEditModalOpen && isOwnProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setIsEditModalOpen(false)}
          />

          <div
            className="relative w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden rounded-xl bg-[#111111] border border-white/[0.08] shadow-2xl text-white z-10 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.07] bg-[#111111] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.06] border border-white/[0.06]">
                  <Pencil className="h-3.5 w-3.5 text-zinc-300" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white leading-tight">Edit Profile</h3>
                  <p className="text-[11px] text-zinc-500">Customize how your channel appears</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="flex flex-col min-h-0 flex-1">
              <div className="overflow-y-auto px-6 py-5 space-y-5">
                {editError && (
                  <div className="p-3 rounded-lg bg-red-950/50 border border-red-500/30 text-xs text-red-200">
                    {editError}
                  </div>
                )}

                {/* Visual Channel Header Editor (Banner + Overlapping Avatar) */}
                <div>
                  <input
                    type="file"
                    ref={bannerInputRef}
                    accept="image/*,video/mp4,video/webm"
                    onChange={(e) => handleMediaFileSelect(e, "banner")}
                    className="hidden"
                  />
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*,video/mp4,video/webm"
                    onChange={(e) => handleMediaFileSelect(e, "avatar")}
                    className="hidden"
                  />

                  {/* Banner Preview */}
                  <div className="relative h-32 w-full rounded-xl bg-[#0a0a0a] border border-white/[0.07] overflow-hidden group flex items-center justify-center">
                    {editBannerUrl ? (
                      isVideoMedia(editBannerUrl) ? (
                        <video
                          src={editBannerUrl}
                          autoPlay
                          loop
                          muted
                          playsInline
                          style={{
                            objectPosition: `${editBannerPos.x}% ${editBannerPos.y}%`,
                            transform: `scale(${editBannerPos.zoom})`,
                          }}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src={editBannerUrl}
                          alt="Banner Preview"
                          style={{
                            objectPosition: `${editBannerPos.x}% ${editBannerPos.y}%`,
                            transform: `scale(${editBannerPos.zoom})`,
                          }}
                          className="h-full w-full object-cover"
                        />
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={isUploadingMedia !== null}
                        onClick={() => bannerInputRef.current?.click()}
                        className="flex flex-col items-center gap-1.5 text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
                      >
                        <ImagePlus className="h-5 w-5" />
                        <span className="text-xs font-medium">
                          {isUploadingMedia === "banner" ? "Uploading banner..." : "Add channel banner"}
                        </span>
                        <span className="text-[10px] text-zinc-600">PNG, JPG, GIF, WebP, MP4, WebM</span>
                      </button>
                    )}

                    {/* Subtle gradient for action legibility */}
                    {editBannerUrl && (
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/30" />
                    )}

                    {/* Banner Action Controls */}
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isUploadingMedia !== null}
                        onClick={() => bannerInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/70 hover:bg-black/90 backdrop-blur-sm text-white text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>{isUploadingMedia === "banner" ? "Uploading..." : editBannerUrl ? "Change" : "Upload"}</span>
                      </button>
                      {editBannerUrl && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPositionModal({
                                mode: "banner",
                                previewUrl: editBannerUrl,
                                isVideo: isVideoMedia(editBannerUrl),
                                isAnimated: true,
                                file: null,
                              })
                            }
                            className="p-1.5 rounded-lg bg-black/70 hover:bg-black/90 backdrop-blur-sm text-zinc-200 hover:text-white transition-colors cursor-pointer"
                            title="Reposition banner"
                          >
                            <Move className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditBannerUrl("")}
                            className="p-1.5 rounded-lg bg-black/70 hover:bg-black/90 backdrop-blur-sm text-zinc-200 hover:text-white transition-colors cursor-pointer"
                            title="Remove banner"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Overlapping Avatar + Controls */}
                  <div className="-mt-9 px-3 flex flex-wrap items-end justify-between gap-3 relative z-10 pb-2">
                    <div className={`flex items-end ${editDecoration ? "gap-8" : "gap-3.5"}`}>
                      <div className="relative h-20 w-20 flex-shrink-0">
                        <button
                          type="button"
                          disabled={isUploadingMedia !== null}
                          onClick={() => {
                            if (user?.handle?.toLowerCase() === "0" || user?.name === "0") {
                              setIsAvatarMenuOpen((v) => !v);
                            } else {
                              fileInputRef.current?.click();
                            }
                          }}
                          className={`relative h-20 w-20 rounded-full ${editDecoration ? "" : "border-4 border-[#111111]"} bg-[#0a0a0a] overflow-hidden flex items-center justify-center group cursor-pointer shadow-lg`}
                          title={
                            user?.handle?.toLowerCase() === "0" || user?.name === "0"
                              ? "Edit avatar or decoration"
                              : "Change profile picture"
                          }
                        >
                          {isVideoMedia(editAvatarUrl) ? (
                            <video
                              src={editAvatarUrl}
                              autoPlay
                              loop
                              muted
                              playsInline
                              style={{
                                objectPosition: `${editAvatarPos.x}% ${editAvatarPos.y}%`,
                                transform: `scale(${editAvatarPos.zoom})`,
                              }}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <img
                              src={editAvatarUrl || "/default-avatar.png"}
                              alt="Avatar Preview"
                              style={{
                                objectPosition: `${editAvatarPos.x}% ${editAvatarPos.y}%`,
                                transform: `scale(${editAvatarPos.zoom})`,
                              }}
                              className="h-full w-full object-cover"
                            />
                          )}
                          <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Camera className="h-5 w-5 text-white" />
                          </div>
                        </button>
                        <AvatarDecorationOverlay decorationId={editDecoration} />

                        {isAvatarMenuOpen && (user?.handle?.toLowerCase() === "0" || user?.name === "0") && (
                          <div className="absolute left-0 top-full mt-2 w-44 rounded-lg bg-[#0a0a0a] p-1 shadow-2xl z-30 animate-in fade-in zoom-in-95 duration-150">
                            <button
                              type="button"
                              onClick={() => {
                                setIsAvatarMenuOpen(false);
                                fileInputRef.current?.click();
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-zinc-200 hover:bg-[#1a1a1a] hover:text-white transition-colors cursor-pointer text-left"
                            >
                              <Camera className="h-3.5 w-3.5 text-zinc-400" />
                              <span>Change Avatar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsAvatarMenuOpen(false);
                                setIsDecoModalOpen(true);
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-zinc-200 hover:bg-[#1a1a1a] hover:text-white transition-colors cursor-pointer text-left"
                            >
                              <Sparkles className="h-3.5 w-3.5 text-zinc-400" />
                              <span>Avatar Decoration</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="pb-1">
                        <p className="text-sm font-semibold text-white leading-tight truncate max-w-[180px]">
                          {editName || "Your Name"}
                        </p>
                        <p className="text-xs text-zinc-500 font-mono truncate max-w-[180px]">
                          @{editHandle.replace(/^@/, "") || "handle"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 pb-1">
                      <button
                        type="button"
                        disabled={isUploadingMedia !== null}
                        onClick={() => {
                          setIsAvatarMenuOpen(false);
                          fileInputRef.current?.click();
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#1c1c1c] hover:bg-[#262626] disabled:opacity-50 text-white text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        {isUploadingMedia === "avatar" ? "Uploading..." : "Change Avatar"}
                      </button>
                      {editAvatarUrl && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPositionModal({
                                mode: "avatar",
                                previewUrl: editAvatarUrl,
                                isVideo: isVideoMedia(editAvatarUrl),
                                isAnimated: true,
                                file: null,
                              })
                            }
                            className="p-1.5 rounded-lg bg-[#1c1c1c] hover:bg-[#262626] text-zinc-300 hover:text-white transition-colors cursor-pointer"
                            title="Reposition avatar"
                          >
                            <Move className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditAvatarUrl("")}
                            className="p-1.5 rounded-lg bg-[#1c1c1c] hover:bg-[#262626] text-zinc-300 hover:text-white transition-colors cursor-pointer"
                            title="Remove avatar"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Name & Handle Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-xs font-medium text-zinc-300">
                        Display Name
                      </label>
                      <span className="text-[11px] text-zinc-500 font-mono">
                        {editName.length}/20
                      </span>
                    </div>
                    <input
                      type="text"
                      required
                      minLength={user?.handle?.toLowerCase() === "0" || user?.name === "0" ? 1 : 3}
                      maxLength={20}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-lg bg-[#0a0a0a] border border-white/[0.08] px-3 py-2 text-xs text-white placeholder-zinc-600 outline-none focus:border-white/25 transition-colors"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-xs font-medium text-zinc-300">
                        Channel Handle
                      </label>
                      <span className="text-[11px] text-zinc-500 font-mono">
                        {editHandle.replace(/^@/, "").length}/30
                      </span>
                    </div>
                    <div className="flex items-center rounded-lg bg-[#0a0a0a] border border-white/[0.08] px-3 py-2 focus-within:border-white/25 transition-colors">
                      <span className="text-zinc-500 text-xs font-mono select-none">@</span>
                      <input
                        type="text"
                        required
                        minLength={user?.handle?.toLowerCase() === "0" || user?.name === "0" ? 1 : 3}
                        maxLength={30}
                        value={editHandle.replace(/^@/, "")}
                        onChange={(e) => setEditHandle(e.target.value)}
                        className="w-full bg-transparent text-xs text-white placeholder-zinc-600 outline-none ml-1 font-mono"
                      />
                    </div>
                    <p className="text-[10px] text-zinc-500 mt-1">
                      3–30 chars · letters, numbers, _ - . ·
                    </p>
                  </div>
                </div>

                {/* Bio */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Bio / Description
                  </label>
                  <textarea
                    rows={3}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="Tell your viewers about yourself..."
                    className="w-full rounded-lg bg-[#0a0a0a] border border-white/[0.08] px-3 py-2.5 text-xs text-white placeholder-zinc-600 outline-none focus:border-white/25 transition-colors resize-none leading-relaxed"
                  />
                </div>

                {/* Country / Location */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Country / Location
                  </label>
                  <div className="flex items-center gap-2 rounded-lg bg-[#0a0a0a] border border-white/[0.08] px-3 py-2 focus-within:border-white/25 transition-colors">
                    <Globe className="h-3.5 w-3.5 text-zinc-500 flex-shrink-0" />
                    <input
                      type="text"
                      value={editCountry}
                      onChange={(e) => setEditCountry(e.target.value)}
                      placeholder="e.g. United States, Germany, Japan"
                      className="w-full bg-transparent text-xs text-white placeholder-zinc-600 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-white/[0.07] bg-[#111111] shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-white px-5 py-2 text-xs font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Avatar Decoration Modal (Tester Only) */}
      {isDecoModalOpen && (user?.handle?.toLowerCase() === "0" || user?.name === "0") && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setIsDecoModalOpen(false)}
          />

          <div
            className="relative w-full max-w-md rounded-xl bg-[#111111] border border-white/[0.08] shadow-2xl text-white z-10 overflow-hidden animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07]">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-zinc-300" />
                <h3 className="text-sm font-semibold text-white">Avatar Decoration</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDecoModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                aria-label="Close decoration picker"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Live Avatar + Decoration Preview */}
              <div className="flex items-center justify-center py-4 rounded-xl bg-[#0a0a0a]">
                <div className="relative h-24 w-24 flex-shrink-0">
                  <div className="h-24 w-24 rounded-full bg-[#181818] overflow-hidden flex items-center justify-center">
                    {isVideoMedia(editAvatarUrl) ? (
                      <video
                        src={editAvatarUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        style={{
                          objectPosition: `${editAvatarPos.x}% ${editAvatarPos.y}%`,
                          transform: `scale(${editAvatarPos.zoom})`,
                        }}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <img
                        src={editAvatarUrl || "/default-avatar.png"}
                        alt="Avatar Preview"
                        style={{
                          objectPosition: `${editAvatarPos.x}% ${editAvatarPos.y}%`,
                          transform: `scale(${editAvatarPos.zoom})`,
                        }}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <AvatarDecorationOverlay decorationId={editDecoration} />
                </div>
              </div>

              {/* Decoration Grid */}
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setEditDecoration("")}
                  className={`rounded-lg px-2 py-2.5 flex flex-col items-center justify-center gap-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    editDecoration === ""
                      ? "bg-[#1e1e1e] text-white ring-1 ring-white/30"
                      : "bg-[#0a0a0a] text-zinc-400 hover:bg-[#171717] hover:text-zinc-200"
                  }`}
                >
                  <div className="h-10 w-10 rounded-full border border-dashed border-white/20 flex items-center justify-center text-[10px] text-zinc-500">
                    Off
                  </div>
                  <span>None</span>
                </button>
                {AVATAR_DECORATIONS.map((deco) => {
                  const active = editDecoration === deco.id;
                  return (
                    <button
                      key={deco.id}
                      type="button"
                      onClick={() => setEditDecoration(deco.id)}
                      className={`rounded-lg px-2 py-2.5 flex flex-col items-center justify-center gap-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-[#1e1e1e] text-white ring-1 ring-white/30"
                          : "bg-[#0a0a0a] text-zinc-400 hover:bg-[#171717] hover:text-zinc-200"
                      }`}
                    >
                      <img
                        src={deco.src}
                        alt={deco.title}
                        draggable={false}
                        className="h-10 w-10 object-contain pointer-events-none select-none"
                      />
                      <span className="truncate max-w-full">{deco.title.replace(" Decoration", "")}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-white/[0.07] flex justify-end">
              <button
                type="button"
                onClick={() => setIsDecoModalOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-gradient-to-b from-white to-zinc-200 hover:from-zinc-100 hover:to-zinc-300 text-black text-xs font-semibold transition-all cursor-pointer shadow-sm"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Media Position & Crop Modal */}
      {positionModal && (
        <MediaPositionModal
          isOpen={true}
          mode={positionModal.mode}
          previewUrl={positionModal.previewUrl}
          isVideo={positionModal.isVideo}
          isAnimated={positionModal.isAnimated}
          initialPosition={positionModal.mode === "banner" ? editBannerPos : editAvatarPos}
          onCancel={() => {
            if (positionModal.previewUrl.startsWith("blob:")) {
              URL.revokeObjectURL(positionModal.previewUrl);
            }
            setPositionModal(null);
          }}
          onDone={handlePositionDone}
        />
      )}

      {/* About Channel Modal */}
      {isAboutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setIsAboutModalOpen(false)}
          />

          <div
            className="relative w-full max-w-lg rounded-2xl bg-[#141414] border border-white/[0.08] p-6 shadow-2xl text-white z-10 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <h3 className="text-base font-bold text-white">About</h3>
              <button
                type="button"
                onClick={() => setIsAboutModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 pt-4 max-h-[70vh] overflow-y-auto scrollbar-thin">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Description</h4>
                <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-line">
                  {channel.description || "No description provided."}
                </p>
              </div>

              <div className="space-y-3 pt-3 border-t border-white/[0.08]">
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Channel Details</h4>
                <div className="flex items-center gap-3 text-xs text-zinc-300">
                  <Info className="h-4 w-4 text-zinc-400" />
                  <span>{channel.joinedAt}</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-zinc-300">
                  <TrendingUp className="h-4 w-4 text-zinc-400" />
                  <span>{totalViews.toLocaleString()} views</span>
                </div>
                {channel.country && (
                  <div className="flex items-center gap-3 text-xs text-zinc-300">
                    <Globe className="h-4 w-4 text-zinc-400" />
                    <span>Location: {channel.country}</span>
                  </div>
                )}
                <div className="flex items-center gap-3 text-xs text-zinc-300">
                  <LinkIcon className="h-4 w-4 text-zinc-400" />
                  <span className="font-mono text-zinc-400">entropyy.vercel.app/profile/@{channel.handle}</span>
                </div>
              </div>

              {channelLinks.length > 0 && (
                <div className="space-y-2.5 pt-3 border-t border-white/[0.08]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Links</h4>
                  <div className="space-y-1.5">
                    {channelLinks.map((l, i) => (
                      <a
                        key={i}
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between text-xs text-zinc-200 hover:text-white p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.04] hover:border-white/10 transition-colors group"
                      >
                        <div className="flex items-center gap-2">
                          <LinkIcon className="h-3.5 w-3.5 text-zinc-500 group-hover:text-white transition-colors" />
                          <span className="font-semibold text-white">{l.title || "Link"}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-zinc-500 font-mono text-[11px] group-hover:text-zinc-300">
                          <span className="truncate max-w-[180px]">
                            {l.url.replace(/^https?:\/\//, "")}
                          </span>
                          <ExternalLink className="h-3 w-3 flex-shrink-0" />
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleShare}
                  className="btn-white w-full flex items-center justify-center gap-2 py-2.5 font-semibold text-xs cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share Channel</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
