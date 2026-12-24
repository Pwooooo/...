"use client";

import React, { useState, useEffect, useRef } from "react";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import {
  Newspaper,
  Send,
  Image as ImageIcon,
  ThumbsUp,
  ThumbsDown,
  Share2,
  Trash2,
  Pin,
  Sparkles,
  CheckCircle2,
  X,
  MessageSquare,
  BarChart2,
  Plus,
  ChevronLeft,
  Tag,
  Folder,
  Shield,
  Lock,
  Unlock,
  Users,
  RefreshCw,
  ExternalLink,
  Search,
  Heart,
  CornerUpLeft,
  Link2,
} from "lucide-react";
import { NewsPost, CommunityComment, CommunityPollOption } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { getRegisteredUsers, resolveChannelAvatar, UserRecord } from "@/lib/user-validation";
import AvatarDecorationOverlay from "@/components/common/AvatarDecorationOverlay";
import { getNameColorClass } from "@/lib/name-colors";
import Link from "next/link";
import StudioDropdown from "@/components/ui/StudioDropdown";

export interface DiscourseCategory {
  id: string;
  name: string;
  color: string;
  description: string;
  subcategories: string[];
}

export const FORUM_CATEGORIES: DiscourseCategory[] = [
  {
    id: "updates",
    name: "Updates",
    color: "#F1592A",
    description: "Official platform announcements, patch notes, video player releases, and news from the Entropy team.",
    subcategories: ["Announcements", "Patch Notes", "Platform Releases", "Creator News"],
  },
  {
    id: "community",
    name: "Community",
    color: "#12A89D",
    description: "Show off your channels, share videos, collaborate with fellow creators, and discuss video creation.",
    subcategories: ["Creator Showcase", "General Discussion", "Collaborations", "Feedback & Advice", "Off-Topic"],
  },
  {
    id: "help-feedback",
    name: "Help & Feedback",
    color: "#0E76BD",
    description: "Get help with streaming, video uploads, Creator Studio tools, channel setup, and playback support.",
    subcategories: ["Studio & Uploads", "Streaming & Playback", "Channel & Customization", "Account Support", "Creator Tips"],
  },
  {
    id: "bug-reports",
    name: "Bug Reports",
    color: "#BF1A2F",
    description: "Found an issue with video playback, upload processing, Creator Studio, or the UI? Report it here.",
    subcategories: ["Video Player", "Studio & Uploads", "Website & UI", "Shorts & Feeds", "General Issues"],
  },
  {
    id: "feature-requests",
    name: "Feature Requests",
    color: "#3AB54A",
    description: "Share your ideas for new video player tools, Creator Studio enhancements, and platform improvements.",
    subcategories: ["Player & Viewing", "Creator Studio", "Channels & Social", "Shorts & Discovery", "Platform Ideas"],
  },
];

export default function GlobalNewsPage() {
  const { user, openAuthModal } = useAuth();
  const [collapsedSidebar, setCollapsedSidebar] = useState(false);
  const [posts, setPosts] = useState<NewsPost[]>([]);

  const [localIsZero, setLocalIsZero] = useState(false);

  useEffect(() => {
    const checkUserZero = () => {
      try {
        const check = (u: any) => {
          if (!u) return false;
          const h = String(u.handle || "").replace(/^@/, "").trim().toLowerCase();
          const n = String(u.name || "").trim().toLowerCase();
          const dn = String(u.displayName || "").trim().toLowerCase();
          const id = String(u.id || "").trim().toLowerCase();
          const em = String(u.email || "").trim().toLowerCase();
          return h === "0" || n === "0" || dn === "0" || id === "u-1792083556851" || em.startsWith("0@");
        };

        if (check(user)) {
          setLocalIsZero(true);
          return;
        }

        const raw = localStorage.getItem("entropy_user");
        if (raw && check(JSON.parse(raw))) {
          setLocalIsZero(true);
          return;
        }
        setLocalIsZero(false);
      } catch {
        setLocalIsZero(false);
      }
    };

    checkUserZero();
    window.addEventListener("entropy_user_updated", checkUserZero);
    window.addEventListener("storage", checkUserZero);
    return () => {
      window.removeEventListener("entropy_user_updated", checkUserZero);
      window.removeEventListener("storage", checkUserZero);
    };
  }, [user]);

  const isUserZero = localIsZero;
  const [activeTab, setActiveTab] = useState<"categories" | "latest" | "top" | "users">("categories");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeSubcategory, setActiveSubcategory] = useState<string | null>(null);

  // Locked Users Panel state (only for @0)
  const [isUsersUnlocked, setIsUsersUnlocked] = useState(false);
  const [usersPasswordInput, setUsersPasswordInput] = useState("");
  const [usersPasswordError, setUsersPasswordError] = useState("");
  const [allPlatformUsers, setAllPlatformUsers] = useState<UserRecord[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [usersSearchQuery, setUsersSearchQuery] = useState("");

  const loadAllPlatformUsers = async () => {
    setIsLoadingUsers(true);
    try {
      const [usersRes, videosRes] = await Promise.all([
        fetch("/api/users", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
        fetch("/api/videos", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
      ]);

      const fromServer: UserRecord[] =
        usersRes?.success && Array.isArray(usersRes.users) ? usersRes.users : [];
      const fromLocal = getRegisteredUsers();
      const map = new Map<string, UserRecord>();

      const upsertUser = (u: Partial<UserRecord> & { handle?: string }) => {
        const clean = (u.handle || "").replace(/^@/, "").trim().toLowerCase();
        if (!clean) return;
        const existing = map.get(clean);
        map.set(clean, {
          id: existing?.id || u.id || `u-${clean}`,
          name: u.name || existing?.name || clean,
          handle: clean,
          email: u.email || existing?.email,
          avatarUrl:
            (u.avatarUrl && u.avatarUrl !== "/default-avatar.png" ? u.avatarUrl : "") ||
            existing?.avatarUrl ||
            u.avatarUrl ||
            "",
          avatar: u.avatar || existing?.avatar,
          avatarDecoration: u.avatarDecoration ?? existing?.avatarDecoration,
          nameColor: u.nameColor ?? existing?.nameColor,
          bio: u.bio || existing?.bio,
          country: u.country || existing?.country,
          joinedAt: u.joinedAt || existing?.joinedAt,
          subscribersCount: u.subscribersCount ?? existing?.subscribersCount,
        });
      };

      // 1. Registered server users
      fromServer.forEach(upsertUser);

      // 2. Creators from all server videos
      const serverVideos = Array.isArray(videosRes?.videos)
        ? videosRes.videos
        : Array.isArray(videosRes)
        ? videosRes
        : [];
      for (const v of serverVideos) {
        const ch = v?.channel;
        if (ch && (ch.handle || ch.displayName)) {
          const handle = (ch.handle || ch.displayName || "").replace(/^@/, "").trim().toLowerCase();
          if (handle) {
            upsertUser({
              id: ch.id || `u-${handle}`,
              name: ch.displayName || handle,
              handle,
              avatarUrl: ch.avatarUrl || "",
              avatarDecoration: ch.avatarDecoration || undefined,
              nameColor: ch.nameColor || undefined,
              subscribersCount: ch.subscribersCount,
            });
          }
        }
      }

      // 3. Forum post authors
      for (const p of posts) {
        const handle = (p.channelHandle || p.channelName || "").replace(/^@/, "").trim().toLowerCase();
        if (handle) {
          upsertUser({
            id: `u-${handle}`,
            name: p.channelName || handle,
            handle,
            avatarUrl: p.channelAvatar || "",
          });
        }
      }

      // 4. Local registered users (highest freshness on current browser)
      fromLocal.forEach(upsertUser);

      setAllPlatformUsers(Array.from(map.values()));
    } catch {
      setAllPlatformUsers(getRegisteredUsers());
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const handleUnlockUsers = (e: React.FormEvent) => {
    e.preventDefault();
    if (usersPasswordInput === "entropy67") {
      setIsUsersUnlocked(true);
      setUsersPasswordError("");
      loadAllPlatformUsers();
    } else {
      setUsersPasswordError("Incorrect password. Access denied.");
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const tabParam = sp.get("tab");
      if (tabParam === "users" && isUserZero) {
        setActiveTab("users");
        setActiveCategory(null);
        setActiveSubcategory(null);
      }
    }
  }, [isUserZero]);

  const [showComposer, setShowComposer] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postText, setPostText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const replyInputRef = useRef<HTMLTextAreaElement>(null);
  const [composerCategory, setComposerCategory] = useState(FORUM_CATEGORIES[0].name);
  const [composerSubcategory, setComposerSubcategory] = useState(FORUM_CATEGORIES[0].subcategories[0]);
  const [isPinned, setIsPinned] = useState(false);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);

  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadPosts = () => {
    try {
      const stored = localStorage.getItem("entropy_news_posts");
      let allPosts: NewsPost[] = [];
      if (stored) {
        allPosts = JSON.parse(stored);
        if (Array.isArray(allPosts)) {
          allPosts = allPosts.filter((p) => !p.id.startsWith("news-"));
          localStorage.setItem("entropy_news_posts", JSON.stringify(allPosts));
        } else {
          allPosts = [];
          localStorage.setItem("entropy_news_posts", JSON.stringify([]));
        }
      }

      allPosts.sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        const timeA = new Date(a.publishedAt).getTime();
        const timeB = new Date(b.publishedAt).getTime();
        if (isNaN(timeA) || isNaN(timeB)) return 0;
        return timeB - timeA;
      });

      setPosts(allPosts);
    } catch {
      setPosts([]);
    }
  };

  useEffect(() => {
    loadPosts();

    // Hydrate latest forum posts from server (Redis + Tigris S3)
    fetch("/api/forum", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!data?.success || !Array.isArray(data.posts)) return;
        const serverPosts = (data.posts as NewsPost[]).filter((p) => p?.id && !p.id.startsWith("news-"));

        let localPosts: NewsPost[] = [];
        try {
          const raw = localStorage.getItem("entropy_news_posts");
          const parsed = raw ? JSON.parse(raw) : [];
          if (Array.isArray(parsed)) {
            localPosts = parsed.filter((p) => p?.id && !p.id.startsWith("news-"));
          }
        } catch {}

        // Merge server + any local-only posts (and push local-only up once)
        const serverIds = new Set(serverPosts.map((p) => p.id));
        const localOnly = localPosts.filter((p) => !serverIds.has(p.id));
        const merged = [...localOnly, ...serverPosts];
        merged.sort((a, b) => {
          if (a.isPinned && !b.isPinned) return -1;
          if (!a.isPinned && b.isPinned) return 1;
          return (new Date(b.publishedAt).getTime() || 0) - (new Date(a.publishedAt).getTime() || 0);
        });

        try {
          localStorage.setItem("entropy_news_posts", JSON.stringify(merged));
        } catch {}
        setPosts(merged);

        if (localOnly.length > 0) {
          fetch("/api/forum", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "sync", posts: localOnly }),
          }).catch(() => {});
        }
      })
      .catch(() => {});

    if (typeof window !== "undefined") {
      window.addEventListener("entropy_news_updated", loadPosts);
      window.addEventListener("storage", loadPosts);
      return () => {
        window.removeEventListener("entropy_news_updated", loadPosts);
        window.removeEventListener("storage", loadPosts);
      };
    }
  }, []);

  const getCategoryPostCount = (category: DiscourseCategory) => {
    return posts.filter((p) => {
      if (!p.tag) return false;
      const tagLower = p.tag.toLowerCase();
      if (tagLower === category.name.toLowerCase()) return true;
      return category.subcategories.some((sub) => sub.toLowerCase() === tagLower);
    }).length;
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("Please choose an image file (PNG, JPG, WebP)");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 1200;
        let width = img.width;
        let height = img.height;
        if (width > MAX_WIDTH) {
          height = Math.round((height * MAX_WIDTH) / width);
          width = MAX_WIDTH;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setAttachedImage(canvas.toDataURL("image/jpeg", 0.85));
        } else {
          setAttachedImage(event.target?.result as string);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleAddPollOption = () => {
    if (pollOptions.length < 5) {
      setPollOptions([...pollOptions, ""]);
    }
  };

  const handleRemovePollOption = (idx: number) => {
    if (pollOptions.length > 2) {
      setPollOptions(pollOptions.filter((_, i) => i !== idx));
    }
  };

  const handlePollOptionChange = (idx: number, val: string) => {
    const updated = [...pollOptions];
    updated[idx] = val;
    setPollOptions(updated);
  };

  const handleCategoryChange = (catName: string) => {
    setComposerCategory(catName);
    const cat = FORUM_CATEGORIES.find((c) => c.name === catName);
    if (cat && cat.subcategories.length > 0) {
      setComposerSubcategory(cat.subcategories[0]);
    } else {
      setComposerSubcategory("");
    }
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim() || !user) return;

    let pollData: CommunityPollOption[] | undefined = undefined;
    if (showPollCreator) {
      const validOptions = pollOptions.map((opt) => opt.trim()).filter(Boolean);
      if (validOptions.length >= 2) {
        pollData = validOptions.map((opt, i) => ({
          id: `opt-${i}-${Date.now()}`,
          text: opt,
          votes: 0,
        }));
      }
    }

    const tagToUse = composerSubcategory || composerCategory;
    const combinedContent = postTitle.trim()
      ? `${postTitle.trim()}\n${postText.trim()}`
      : postText.trim();

    const rawAvatar = user.avatarUrl || user.avatar || "";
    const safeAvatar =
      rawAvatar.startsWith("data:") && rawAvatar.length > 4096 ? "" : rawAvatar;

    const newPost: NewsPost = {
      id: `post-${Date.now()}`,
      channelHandle: user.handle,
      channelName: user.name || user.handle,
      channelAvatar: safeAvatar,
      content: combinedContent,
      imageUrl: attachedImage || undefined,
      pollOptions: pollData,
      publishedAt: new Date().toISOString(),
      likes: 0,
      dislikes: 0,
      hasLiked: false,
      hasDisliked: false,
      tag: tagToUse,
      isPinned,
      comments: [],
    };

    try {
      let allPosts: NewsPost[] = [];
      try {
        const stored = localStorage.getItem("entropy_news_posts");
        const parsed = stored ? JSON.parse(stored) : [];
        allPosts = Array.isArray(parsed) ? parsed : [];
      } catch {
        allPosts = posts;
      }

      const cleaned = allPosts.filter(
        (p) => p && typeof p.id === "string" && !p.id.startsWith("news-")
      );
      const updated = [newPost, ...cleaned];

      const trySave = (list: NewsPost[]) => {
        localStorage.setItem("entropy_news_posts", JSON.stringify(list));
      };

      try {
        trySave(updated);
      } catch {
        // Strip large inline data: avatars from existing posts to free localStorage quota
        const compacted = updated.map((p) => ({
          ...p,
          channelAvatar:
            p.channelAvatar && p.channelAvatar.startsWith("data:") && p.channelAvatar.length > 4096
              ? ""
              : p.channelAvatar,
          comments: (p.comments || []).map((c) => ({
            ...c,
            authorAvatar:
              c.authorAvatar && c.authorAvatar.startsWith("data:") && c.authorAvatar.length > 4096
                ? ""
                : c.authorAvatar,
          })),
        }));
        try {
          trySave(compacted);
        } catch {
          // Last resort: drop inline images from older posts (keep newest post's image)
          const trimmed = compacted.map((p, idx) =>
            idx === 0 ? p : { ...p, imageUrl: p.imageUrl?.startsWith("data:") ? undefined : p.imageUrl }
          );
          trySave(trimmed);
        }
      }

      setPosts(updated);
      fetch("/api/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", post: newPost }),
      }).catch(() => {});
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("entropy_news_updated"));
      }

      setPostTitle("");
      setPostText("");
      setAttachedImage(null);
      setShowPollCreator(false);
      setPollOptions(["", ""]);
      setIsPinned(false);
      setShowComposer(false);
      showToast("Topic published successfully!");
    } catch (err) {
      console.error("Failed to save topic:", err);
      showToast(
        err instanceof Error && err.name === "QuotaExceededError"
          ? "Browser storage full — try a smaller image"
          : "Failed to save topic"
      );
    }
  };

  const handleVotePoll = (postId: string, optionId: string) => {
    try {
      const stored = localStorage.getItem("entropy_news_posts");
      const allPosts: NewsPost[] = stored ? JSON.parse(stored) : [];

      const updated = allPosts.map((post) => {
        if (post.id === postId && post.pollOptions) {
          if (post.pollVotedId) return post;
          const options = post.pollOptions.map((opt) => {
            if (opt.id === optionId) {
              return { ...opt, votes: opt.votes + 1 };
            }
            return opt;
          });
          return { ...post, pollOptions: options, pollVotedId: optionId };
        }
        return post;
      });

      localStorage.setItem("entropy_news_posts", JSON.stringify(updated));
      fetch("/api/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "vote", postId, optionId }),
      }).catch(() => {});
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("entropy_news_updated"));
      }
    } catch {
    }
  };

  const handleLikePost = (postId: string) => {
    try {
      const stored = localStorage.getItem("entropy_news_posts");
      const allPosts: NewsPost[] = stored ? JSON.parse(stored) : [];
      let likeDelta = 0;
      let dislikeDelta = 0;

      const updated = allPosts.map((post) => {
        if (post.id === postId) {
          const currentlyLiked = Boolean(post.hasLiked);
          const currentlyDisliked = Boolean(post.hasDisliked);
          likeDelta = currentlyLiked ? -1 : 1;
          dislikeDelta = currentlyDisliked ? -1 : 0;
          return {
            ...post,
            hasLiked: !currentlyLiked,
            likes: currentlyLiked ? Math.max(0, post.likes - 1) : post.likes + 1,
            hasDisliked: false,
            dislikes: currentlyDisliked ? Math.max(0, (post.dislikes || 1) - 1) : post.dislikes,
          };
        }
        return post;
      });

      localStorage.setItem("entropy_news_posts", JSON.stringify(updated));
      fetch("/api/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "like", postId, delta: likeDelta, dislikeDelta }),
      }).catch(() => {});
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("entropy_news_updated"));
      }
    } catch {
    }
  };

  const handleDislikePost = (postId: string) => {
    try {
      const stored = localStorage.getItem("entropy_news_posts");
      const allPosts: NewsPost[] = stored ? JSON.parse(stored) : [];
      let dislikeDelta = 0;
      let likeDelta = 0;

      const updated = allPosts.map((post) => {
        if (post.id === postId) {
          const currentlyDisliked = Boolean(post.hasDisliked);
          const currentlyLiked = Boolean(post.hasLiked);
          dislikeDelta = currentlyDisliked ? -1 : 1;
          likeDelta = currentlyLiked ? -1 : 0;
          return {
            ...post,
            hasDisliked: !currentlyDisliked,
            dislikes: currentlyDisliked ? Math.max(0, (post.dislikes || 1) - 1) : (post.dislikes || 0) + 1,
            hasLiked: false,
            likes: currentlyLiked ? Math.max(0, post.likes - 1) : post.likes,
          };
        }
        return post;
      });

      localStorage.setItem("entropy_news_posts", JSON.stringify(updated));
      fetch("/api/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "dislike", postId, delta: dislikeDelta, likeDelta }),
      }).catch(() => {});
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("entropy_news_updated"));
      }
    } catch {
    }
  };

  const handleDeletePost = (postId: string) => {
    try {
      const stored = localStorage.getItem("entropy_news_posts");
      if (stored) {
        const allPosts: NewsPost[] = JSON.parse(stored);
        const updated = allPosts.filter((p) => p.id !== postId);
        localStorage.setItem("entropy_news_posts", JSON.stringify(updated));
        setPosts(updated);
        fetch("/api/forum", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", postId }),
        }).catch(() => {});
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("entropy_news_updated"));
        }
        showToast("Topic deleted");
      }
    } catch {
      showToast("Failed to delete topic");
    }
  };

  const handleDeleteComment = (postId: string, commentId: string) => {
    try {
      const stored = localStorage.getItem("entropy_news_posts");
      const allPosts: NewsPost[] = stored ? JSON.parse(stored) : posts;
      const updated = allPosts.map((p) =>
        p.id === postId
          ? { ...p, comments: (p.comments || []).filter((c) => c.id !== commentId) }
          : p
      );
      localStorage.setItem("entropy_news_posts", JSON.stringify(updated));
      setPosts(updated);
      fetch("/api/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deleteComment", postId, commentId }),
      }).catch(() => {});
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("entropy_news_updated"));
      }
      showToast("Reply deleted");
    } catch {
      showToast("Failed to delete reply");
    }
  };

  const handleSharePost = (post: NewsPost) => {
    if (typeof window !== "undefined") {
      const url = `${window.location.origin}/news/posts/${encodeURIComponent(post.id)}`;
      navigator.clipboard.writeText(url);
      showToast("Link copied to clipboard!");
    }
  };

  const handleAddComment = (postId: string) => {
    const text = commentInputs[postId]?.trim();
    if (!text || !user) return;

    try {
      let allPosts: NewsPost[] = [];
      try {
        const stored = localStorage.getItem("entropy_news_posts");
        const parsed = stored ? JSON.parse(stored) : [];
        allPosts = Array.isArray(parsed) && parsed.length > 0 ? parsed : posts;
      } catch {
        allPosts = posts;
      }

      const rawAvatar = user.avatarUrl || user.avatar || "";
      const safeAvatar =
        rawAvatar.startsWith("data:") && rawAvatar.length > 4096 ? "" : rawAvatar;

      const newComment: CommunityComment = {
        id: `comm-${Date.now()}`,
        authorHandle: user.handle,
        authorName: user.name || user.handle,
        authorAvatar: safeAvatar,
        content: text,
        createdAt: new Date().toISOString(),
        likes: 0,
        hasLiked: false,
      };

      const updated = allPosts.map((post) => {
        if (post.id === postId) {
          return {
            ...post,
            comments: [newComment, ...(post.comments || [])],
          };
        }
        return post;
      });
      fetch("/api/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "comment", postId, comment: newComment }),
      }).catch(() => {});

      const trySave = (list: NewsPost[]) => {
        localStorage.setItem("entropy_news_posts", JSON.stringify(list));
      };

      try {
        trySave(updated);
      } catch {
        const compacted = updated.map((p) => ({
          ...p,
          channelAvatar:
            p.channelAvatar && p.channelAvatar.startsWith("data:") && p.channelAvatar.length > 4096
              ? ""
              : p.channelAvatar,
          comments: (p.comments || []).map((c) => ({
            ...c,
            authorAvatar:
              c.authorAvatar && c.authorAvatar.startsWith("data:") && c.authorAvatar.length > 4096
                ? ""
                : c.authorAvatar,
          })),
        }));
        try {
          trySave(compacted);
        } catch {
          const trimmed = compacted.map((p) => ({
            ...p,
            imageUrl: p.imageUrl?.startsWith("data:") ? undefined : p.imageUrl,
          }));
          trySave(trimmed);
        }
      }

      setPosts(updated);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("entropy_news_updated"));
      }

      setCommentInputs({ ...commentInputs, [postId]: "" });
      showToast("Reply posted");
    } catch (err) {
      console.error("Failed to post reply:", err);
      showToast(
        err instanceof Error && err.name === "QuotaExceededError"
          ? "Browser storage full — could not save reply"
          : "Failed to post reply"
      );
    }
  };

  const formatPostTime = (dateStr?: string) => {
    if (!dateStr) return "Recently";
    if (dateStr.includes("ago") || dateStr.includes("Yesterday")) {
      return dateStr;
    }
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;

    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return "Just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;

    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: d.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    });
  };

  const selectedCategoryObj = activeCategory
    ? FORUM_CATEGORIES.find((c) => c.name.toLowerCase() === activeCategory.toLowerCase())
    : null;

  const getPostTitle = (post: NewsPost) => {
    const firstLine = (post.content || "").split(/\r?\n/).find((l) => l.trim().length > 0);
    return firstLine?.trim() || "Untitled Discussion";
  };

  const renderInlineMarkdown = (text: string, keyPrefix: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        return (
          <strong key={`${keyPrefix}-b-${i}`} className="font-semibold text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
        return (
          <code
            key={`${keyPrefix}-c-${i}`}
            className="rounded bg-white/[0.08] px-1 py-0.5 font-mono text-[0.88em] text-zinc-100"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={`${keyPrefix}-t-${i}`}>{part}</React.Fragment>;
    });
  };

  const renderForumMarkdown = (raw: string) => {
    if (!raw) return null;
    const lines = raw.split(/\r?\n/);
    const elements: React.ReactNode[] = [];
    let bulletBuffer: string[] = [];

    const flushBullets = (key: string) => {
      if (bulletBuffer.length === 0) return;
      elements.push(
        <ul key={key} className="list-disc pl-5 space-y-1 text-sm text-zinc-200 leading-relaxed">
          {bulletBuffer.map((item, idx) => (
            <li key={`${key}-${idx}`}>{renderInlineMarkdown(item, `${key}-${idx}`)}</li>
          ))}
        </ul>
      );
      bulletBuffer = [];
    };

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (/^[-*]\s+/.test(trimmed)) {
        bulletBuffer.push(trimmed.replace(/^[-*]\s+/, ""));
        return;
      }

      flushBullets(`ul-${idx}`);

      if (!trimmed) {
        elements.push(<div key={`sp-${idx}`} className="h-1.5" />);
        return;
      }

      if (trimmed.startsWith("### ")) {
        elements.push(
          <h4 key={`h3-${idx}`} className="text-sm font-bold text-white pt-2">
            {renderInlineMarkdown(trimmed.slice(4), `h3-${idx}`)}
          </h4>
        );
      } else if (trimmed.startsWith("## ")) {
        elements.push(
          <h3 key={`h2-${idx}`} className="text-base font-bold text-white pt-2.5">
            {renderInlineMarkdown(trimmed.slice(3), `h2-${idx}`)}
          </h3>
        );
      } else if (trimmed.startsWith("# ")) {
        elements.push(
          <h2 key={`h1-${idx}`} className="text-lg font-bold text-white pt-2.5">
            {renderInlineMarkdown(trimmed.slice(2), `h1-${idx}`)}
          </h2>
        );
      } else {
        elements.push(
          <p key={`p-${idx}`} className="text-sm text-zinc-200 leading-relaxed">
            {renderInlineMarkdown(line, `p-${idx}`)}
          </p>
        );
      }
    });

    flushBullets("ul-end");
    return <div className="space-y-1.5">{elements}</div>;
  };

  const getPostBody = (post: NewsPost) => {
    const lines = (post.content || "").split(/\r?\n/);
    const firstIdx = lines.findIndex((l) => l.trim().length > 0);
    if (firstIdx === -1) return "";
    const rest = lines.slice(firstIdx + 1).join("\n").trim();
    return rest || lines[firstIdx].trim();
  };

  const formatCompactTime = (dateStr?: string) => {
    if (!dateStr) return "now";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return "now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
    if (diffSec < 2592000) return `${Math.floor(diffSec / 86400)}d`;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const selectedPost = selectedPostId ? posts.find((p) => p.id === selectedPostId) || null : null;

  const displayedPosts = posts.filter((p) => {
    if (activeCategory) {
      if (!p.tag) return false;
      const tagLower = p.tag.toLowerCase();
      if (activeSubcategory) {
        if (tagLower !== activeSubcategory.toLowerCase()) return false;
      } else if (tagLower !== activeCategory.toLowerCase()) {
        if (!selectedCategoryObj || !selectedCategoryObj.subcategories.some((sub) => sub.toLowerCase() === tagLower)) {
          return false;
        }
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchesTitle = (p.content || "").toLowerCase().includes(q);
      const matchesAuthor = (p.channelName || "").toLowerCase().includes(q) || (p.channelHandle || "").toLowerCase().includes(q);
      const matchesTag = (p.tag || "").toLowerCase().includes(q);
      if (!matchesTitle && !matchesAuthor && !matchesTag) return false;
    }

    return true;
  }).sort((a, b) => {
    if (activeTab === "top") {
      return (b.likes || 0) - (a.likes || 0);
    }
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 flex flex-col relative">
      <Navbar onToggleSidebar={() => setCollapsedSidebar(!collapsedSidebar)} />

      <div className="flex flex-1 relative">
        <Sidebar collapsed={collapsedSidebar} />

        <main className="flex-1 min-w-0 px-4 md:px-8 lg:px-12 py-8">
          <div className="max-w-5xl mx-auto w-full">
            {toastMessage && (
              <div className="fixed bottom-6 right-6 z-50 bg-white text-black px-4 py-2.5 rounded-xl font-semibold text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
                <CheckCircle2 className="h-4 w-4" />
                <span>{toastMessage}</span>
              </div>
            )}

            {/* Header (shown on list & users views, hidden inside detail view like example) */}
            {!selectedPost && (
              <div className="mb-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                      Community Forums
                    </h1>
                    <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                      Discuss video creation, platform updates, feedback, and feature suggestions
                    </p>
                  </div>

                  {activeTab !== "users" && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!user) {
                          openAuthModal();
                          return;
                        }
                        if (activeCategory) {
                          handleCategoryChange(activeCategory);
                        }
                        setShowComposer(!showComposer);
                      }}
                      className="btn-white inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer self-start sm:self-auto"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New Discussion</span>
                    </button>
                  )}
                </div>

                {/* Filter Tabs + Search Row */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mt-6">
                  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 md:pb-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory(null);
                        setActiveSubcategory(null);
                        setActiveTab("latest");
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap outline-none focus:outline-none focus-visible:outline-none ${
                        !activeCategory && activeTab !== "users"
                          ? "bg-[#1b1b1b] text-white"
                          : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
                      }`}
                    >
                      All
                    </button>
                    {FORUM_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setActiveCategory(cat.name);
                          setActiveSubcategory(null);
                          setActiveTab("latest");
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap outline-none focus:outline-none focus-visible:outline-none ${
                          activeCategory === cat.name && activeTab !== "users"
                            ? "bg-[#1b1b1b] text-white"
                            : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                    {isUserZero && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("users");
                          setActiveCategory(null);
                          setActiveSubcategory(null);
                          if (!isUsersUnlocked) {
                            loadAllPlatformUsers();
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 outline-none focus:outline-none focus-visible:outline-none ${
                          activeTab === "users"
                            ? "bg-[#1b1b1b] text-white"
                            : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
                        }`}
                      >
                        <Shield className="h-3.5 w-3.5 text-zinc-300" />
                        <span>Users Panel</span>
                      </button>
                    )}
                  </div>

                  {activeTab !== "users" && (
                    <div className="relative w-full md:w-64 shrink-0">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search discussions..."
                        className="w-full pl-9 pr-3.5 py-1.5 rounded-lg bg-[#111111]/90 border border-white/[0.08] text-xs text-white placeholder-zinc-500 outline-none focus:border-white/20 transition-colors"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Topic Composer */}
            {showComposer && !selectedPost && (
              <form
                onSubmit={handleCreatePost}
                className="rounded-xl bg-[#111111] border border-white/[0.08] p-5 mb-6 shadow-2xl transition-all animate-in fade-in slide-in-from-top-2 duration-200"
              >
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/[0.06]">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Plus className="h-4 w-4 text-zinc-400" />
                    <span>New Discussion</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowComposer(false)}
                    className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3.5">
                  <input
                    type="text"
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="Discussion title..."
                    className="w-full rounded-lg bg-[#0a0a0a] border border-white/[0.08] px-3.5 py-2 text-sm font-medium text-white placeholder-zinc-500 outline-none focus:border-white/20 transition-colors"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                        Category
                      </label>
                      <StudioDropdown
                        value={composerCategory}
                        onChange={(val) => handleCategoryChange(val)}
                        options={FORUM_CATEGORIES.map((cat) => cat.name)}
                        className="w-full"
                        buttonClassName="!bg-[#0a0a0a] hover:!bg-[#121212] !border-white/[0.08] !rounded-lg py-2 px-3 text-xs text-white shadow-none"
                        menuClassName="w-full max-w-none bg-[#111111] rounded-[4px]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                        Tag / Subcategory
                      </label>
                      <StudioDropdown
                        value={composerSubcategory}
                        onChange={(val) => setComposerSubcategory(val)}
                        options={
                          FORUM_CATEGORIES.find((c) => c.name === composerCategory)?.subcategories || []
                        }
                        className="w-full"
                        buttonClassName="!bg-[#0a0a0a] hover:!bg-[#121212] !border-white/[0.08] !rounded-lg py-2 px-3 text-xs text-white shadow-none"
                        menuClassName="w-full max-w-none bg-[#111111] rounded-[4px]"
                      />
                    </div>
                  </div>

                  <textarea
                    rows={4}
                    required
                    value={postText}
                    onChange={(e) => setPostText(e.target.value)}
                    placeholder="Write your discussion post, announcement, or feedback..."
                    className="w-full rounded-lg bg-[#0a0a0a] border border-white/[0.08] p-3 text-xs sm:text-sm text-white placeholder-zinc-500 outline-none focus:border-white/20 transition-colors resize-none leading-relaxed"
                  />

                  {attachedImage && (
                    <div className="relative rounded-lg overflow-hidden border border-white/[0.08] max-h-72">
                      <img src={attachedImage} alt="Attachment" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setAttachedImage(null)}
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-black/80 hover:bg-black text-white transition-colors cursor-pointer"
                        title="Remove image"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  {showPollCreator && (
                    <div className="rounded-lg bg-[#0a0a0a] border border-white/[0.08] p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-zinc-300 mb-1">
                        <span className="flex items-center gap-1.5">
                          <BarChart2 className="h-3.5 w-3.5 text-zinc-400" />
                          Poll Options
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowPollCreator(false)}
                          className="text-zinc-500 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {pollOptions.map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => handlePollOptionChange(idx, e.target.value)}
                            placeholder={`Option ${idx + 1}`}
                            className="flex-1 rounded-lg bg-[#141414] border border-white/[0.08] px-3 py-1.5 text-xs text-white placeholder-zinc-600 outline-none focus:border-white/20"
                          />
                          {pollOptions.length > 2 && (
                            <button
                              type="button"
                              onClick={() => handleRemovePollOption(idx)}
                              className="p-1 text-zinc-500 hover:text-white"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                      {pollOptions.length < 5 && (
                        <button
                          type="button"
                          onClick={handleAddPollOption}
                          className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 font-medium pt-1"
                        >
                          <Plus className="h-3 w-3" />
                          Add Option
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleImageSelect}
                        accept="image/*"
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center gap-1.5 rounded-lg bg-[#1a1a1a] hover:bg-[#242424] text-zinc-300 hover:text-white px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                      >
                        <ImageIcon className="h-3.5 w-3.5 text-zinc-400" />
                        <span>Image</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowPollCreator(!showPollCreator)}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          showPollCreator
                            ? "bg-white text-black font-semibold"
                            : "bg-[#1a1a1a] text-zinc-300 hover:text-white hover:bg-[#242424]"
                        }`}
                      >
                        <BarChart2 className="h-3.5 w-3.5" />
                        <span>Poll</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsPinned(!isPinned)}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          isPinned
                            ? "bg-white/[0.12] text-white"
                            : "bg-[#1a1a1a] text-zinc-400 hover:text-white hover:bg-[#242424]"
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                        <span>Pin</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        type="button"
                        onClick={() => setShowComposer(false)}
                        className="rounded-lg px-3.5 py-1.5 text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={!postText.trim()}
                        className="btn-white inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Send className="h-3 w-3" />
                        <span>Publish</span>
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )}

            {activeTab === "users" && isUserZero ? (
              /* Users Panel (Password Locked for @0) */
              !isUsersUnlocked ? (
                <div className="max-w-md mx-auto py-12 px-6 sm:px-8 rounded-3xl bg-[#141414] border border-white/[0.08] shadow-2xl text-center flex flex-col items-center animate-in fade-in zoom-in-95 duration-200">
                  <div className="h-16 w-16 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-white mb-5 shadow-inner">
                    <Lock className="h-8 w-8 text-zinc-300" />
                  </div>
                  <h2 className="text-xl font-bold text-white mb-2">Users Panel Locked</h2>
                  <p className="text-xs text-zinc-400 mb-6 leading-relaxed">
                    This panel is strictly restricted to @0. Enter the password to access the platform user database.
                  </p>
                  <form onSubmit={handleUnlockUsers} className="w-full space-y-4">
                    <div>
                      <input
                        type="password"
                        autoFocus
                        value={usersPasswordInput}
                        onChange={(e) => {
                          setUsersPasswordInput(e.target.value);
                          setUsersPasswordError("");
                        }}
                        placeholder="Enter password..."
                        className="w-full rounded-xl bg-black border border-white/[0.1] px-4 py-2.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/30 transition-colors font-mono"
                      />
                      {usersPasswordError && (
                        <p className="text-xs text-red-400 mt-2 font-medium">
                          {usersPasswordError}
                        </p>
                      )}
                    </div>
                    <button
                      type="submit"
                      className="btn-white w-full py-2.5 text-xs font-semibold cursor-pointer"
                    >
                      Unlock Panel
                    </button>
                  </form>
                </div>
              ) : (
                <div className="space-y-6 animate-in fade-in duration-200">
                  {/* Controls Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#141414] border border-white/[0.08] shadow-xl">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-white tracking-tight">Platform Users Registry</h2>
                        <span className="px-2 py-0.5 rounded-full bg-white/[0.08] border border-white/10 text-[11px] font-mono text-zinc-300">
                          {allPlatformUsers.filter((u) => {
                            if (!usersSearchQuery.trim()) return true;
                            const q = usersSearchQuery.toLowerCase();
                            return (
                              (u.name && u.name.toLowerCase().includes(q)) ||
                              (u.handle && u.handle.toLowerCase().includes(q)) ||
                              (u.id && u.id.toLowerCase().includes(q)) ||
                              (u.email && u.email.toLowerCase().includes(q))
                            );
                          }).length} users
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-1">
                        Centralized overview of all registered creator accounts across Entropy.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={loadAllPlatformUsers}
                        disabled={isLoadingUsers}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-colors cursor-pointer"
                        title="Refresh users"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${isLoadingUsers ? "animate-spin" : ""}`} />
                        <span>Refresh</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsUsersUnlocked(false);
                          setUsersPasswordInput("");
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-colors cursor-pointer"
                        title="Lock panel"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>Lock</span>
                      </button>
                    </div>
                  </div>

                  {/* Search Filter */}
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                    <input
                      type="text"
                      value={usersSearchQuery}
                      onChange={(e) => setUsersSearchQuery(e.target.value)}
                      placeholder="Search users by name, handle, email, or user ID..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#141414] border border-white/[0.08] text-xs text-white placeholder-zinc-500 outline-none focus:border-white/20 transition-colors"
                    />
                  </div>

                  {/* Users List */}
                  {isLoadingUsers ? (
                    <div className="py-20 flex justify-center items-center">
                      <div className="h-8 w-8 rounded-full border-2 border-white/20 border-t-white animate-spin" />
                    </div>
                  ) : (
                    (() => {
                      const filtered = allPlatformUsers.filter((u) => {
                        if (!usersSearchQuery.trim()) return true;
                        const q = usersSearchQuery.toLowerCase();
                        return (
                          (u.name && u.name.toLowerCase().includes(q)) ||
                          (u.handle && u.handle.toLowerCase().includes(q)) ||
                          (u.id && u.id.toLowerCase().includes(q)) ||
                          (u.email && u.email.toLowerCase().includes(q))
                        );
                      });

                      if (filtered.length === 0) {
                        return (
                          <div className="py-16 text-center rounded-2xl bg-[#141414] border border-white/[0.08] p-8">
                            <Users className="h-10 w-10 text-zinc-600 mx-auto mb-3" />
                            <h3 className="text-sm font-bold text-white mb-1">No users found</h3>
                            <p className="text-xs text-zinc-500">No registered accounts match your filter.</p>
                          </div>
                        );
                      }

                      return (
                        <div className="rounded-2xl bg-[#141414] border border-white/[0.08] overflow-hidden shadow-xl divide-y divide-white/[0.06]">
                          {filtered.map((u) => {
                            const isSelf = u.handle?.toLowerCase() === "0";
                            return (
                              <div
                                key={u.id || u.handle}
                                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                              >
                                <div className="flex items-center gap-3.5">
                                  <div className="relative h-12 w-12 flex-shrink-0">
                                    <div className={`relative h-12 w-12 rounded-full ${u.avatarDecoration ? "" : "border border-white/10"} bg-zinc-900 overflow-hidden flex items-center justify-center font-bold text-lg text-white`}>
                                      <img
                                        src={u.avatarUrl || u.avatar || "/default-avatar.png"}
                                        alt={u.name}
                                        className="h-full w-full object-cover"
                                        onError={(e) => {
                                          (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                                        }}
                                      />
                                    </div>
                                    <AvatarDecorationOverlay decorationId={u.avatarDecoration} />
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className={`font-bold text-sm ${getNameColorClass(u.nameColor, "text-white")}`}>{u.name}</span>
                                      {isSelf && (
                                        <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[10px] font-semibold">
                                          Admin / You
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 mt-0.5">
                                      <span className="font-mono text-zinc-300">@{u.handle}</span>
                                      <span className="text-zinc-600">•</span>
                                      <span className="font-mono text-[11px] text-zinc-500">{u.id}</span>
                                      {u.email && (
                                        <>
                                          <span className="text-zinc-600">•</span>
                                          <span className="text-zinc-400">{u.email}</span>
                                        </>
                                      )}
                                      {u.joinedAt && (
                                        <>
                                          <span className="text-zinc-600">•</span>
                                          <span>{u.joinedAt}</span>
                                        </>
                                      )}
                                    </div>
                                    {u.bio && (
                                      <p className="text-xs text-zinc-400 mt-1 line-clamp-1 max-w-xl">
                                        {u.bio}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 self-end sm:self-auto">
                                  <Link
                                    href={`/profile/@${u.handle}`}
                                    target="_blank"
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 hover:text-white transition-colors"
                                  >
                                    <span>View Profile</span>
                                    <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
                                  </Link>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()
                  )}
                </div>
              )
            ) : selectedPost ? (
              /* Discussion Detail View */
              (() => {
                const post = selectedPost;
                const totalPollVotes = post.pollOptions?.reduce((acc, o) => acc + o.votes, 0) || 0;
                const replies = post.comments || [];
                const postAvatar =
                  post.channelAvatar ||
                  resolveChannelAvatar(
                    { handle: post.channelHandle, displayName: post.channelName },
                    null,
                    user
                  );
                const participantMap = new Map<string, { name: string; avatar?: string }>();
                participantMap.set((post.channelHandle || post.channelName || "author").toLowerCase(), {
                  name: post.channelName || post.channelHandle,
                  avatar: postAvatar,
                });
                replies.forEach((c) => {
                  const key = (c.authorHandle || c.authorName || c.id).toLowerCase();
                  if (!participantMap.has(key)) {
                    participantMap.set(key, {
                      name: c.authorName,
                      avatar:
                        c.authorAvatar ||
                        resolveChannelAvatar(
                          { handle: c.authorHandle, displayName: c.authorName },
                          null,
                          user
                        ),
                    });
                  }
                });
                const participants = Array.from(participantMap.values());

                return (
                  <div className="animate-in fade-in duration-150">
                    {/* Back Link */}
                    <button
                      type="button"
                      onClick={() => setSelectedPostId(null)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors mb-4 cursor-pointer"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Back to discussions</span>
                    </button>

                    {/* Title Header Card */}
                    <div className="rounded-xl bg-[#111111]/90 border border-white/[0.07] px-5 py-4 mb-6">
                      <div className="flex items-start justify-between gap-3">
                        <h1 className="text-base sm:text-lg font-bold text-white leading-snug">
                          {getPostTitle(post)}
                        </h1>
                        {user && (user.handle || "").toLowerCase() === (post.channelHandle || "").toLowerCase() && (
                          <button
                            type="button"
                            onClick={() => {
                              handleDeletePost(post.id);
                              setSelectedPostId(null);
                            }}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
                            title="Delete discussion"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        {post.isPinned && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-white">
                            <Pin className="h-2.5 w-2.5 fill-white" />
                            <span>Pinned</span>
                          </span>
                        )}
                        {post.tag && (
                          <span className="inline-block px-2.5 py-0.5 rounded bg-white/[0.07] text-zinc-300 text-[11px] font-medium">
                            {post.tag}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Original Post */}
                    <div className="px-1">
                      <div className="flex items-center justify-between gap-3">
                        <Link
                          href={`/@${post.channelHandle}`}
                          className="flex items-center gap-3 group"
                        >
                          <div className="h-9 w-9 rounded-full bg-[#181818] border border-white/[0.08] flex-shrink-0 overflow-hidden flex items-center justify-center font-bold text-xs text-white">
                            {postAvatar ? (
                              <img src={postAvatar} alt={post.channelName || "Channel"} className="h-full w-full object-cover" />
                            ) : (
                              <span>{(post.channelName || post.channelHandle || "C").slice(0, 1).toUpperCase()}</span>
                            )}
                          </div>
                          <span className="text-sm font-semibold text-white group-hover:underline">
                            {post.channelName || post.channelHandle}
                          </span>
                        </Link>
                        <span className="text-xs text-zinc-500">
                          {formatCompactTime(post.publishedAt)}
                        </span>
                      </div>

                      <div className="pl-12 mt-2 space-y-4">
                        {renderForumMarkdown(getPostBody(post))}

                        {post.imageUrl && (
                          <div className="rounded-xl overflow-hidden border border-white/[0.08] max-h-[480px] bg-[#0a0a0a]">
                            <img
                              src={post.imageUrl}
                              alt="Discussion media"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}

                        {post.pollOptions && post.pollOptions.length > 0 && (
                          <div className="space-y-2 bg-[#111111] border border-white/[0.07] rounded-xl p-3">
                            <div className="text-xs font-semibold text-zinc-400 mb-2 flex items-center justify-between">
                              <span>Poll</span>
                              <span>{totalPollVotes} {totalPollVotes === 1 ? "vote" : "votes"}</span>
                            </div>
                            {post.pollOptions.map((opt) => {
                              const pct = totalPollVotes > 0 ? Math.round((opt.votes / totalPollVotes) * 100) : 0;
                              const isSelected = post.pollVotedId === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  disabled={Boolean(post.pollVotedId)}
                                  onClick={() => handleVotePoll(post.id, opt.id)}
                                  className={`relative w-full overflow-hidden rounded-lg border p-2.5 text-left transition-all ${
                                    isSelected
                                      ? "border-white/40 bg-white/[0.08]"
                                      : "border-white/[0.08] bg-[#0a0a0a] hover:border-white/20"
                                  } ${!post.pollVotedId ? "cursor-pointer" : "cursor-default"}`}
                                >
                                  {post.pollVotedId && (
                                    <div
                                      className={`absolute inset-0 transition-all duration-500 ${
                                        isSelected ? "bg-white/[0.16]" : "bg-white/[0.05]"
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  )}
                                  <div className="relative flex items-center justify-between text-xs font-medium">
                                    <span className="text-zinc-200">{opt.text}</span>
                                    {post.pollVotedId && (
                                      <span className="font-semibold text-zinc-300 ml-2">{pct}%</span>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Bottom-right Post Actions */}
                      <div className="flex items-center justify-end gap-4 mt-5 text-xs text-zinc-400">
                        <button
                          type="button"
                          onClick={() => handleLikePost(post.id)}
                          className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            post.hasLiked ? "text-white" : "hover:text-white"
                          }`}
                          title="Like"
                        >
                          <Heart className={`h-4 w-4 ${post.hasLiked ? "fill-white" : ""}`} />
                          {post.likes > 0 && <span>{post.likes}</span>}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSharePost(post)}
                          className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                          title="Copy link"
                        >
                          <Link2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => replyInputRef.current?.focus()}
                          className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer font-medium"
                        >
                          <CornerUpLeft className="h-3.5 w-3.5" />
                          <span>Reply</span>
                        </button>
                      </div>
                    </div>

                    {/* Stats Bar */}
                    <div className="border-y border-white/[0.07] py-3 my-5 flex items-center gap-6 px-1">
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-white leading-none">{replies.length}</span>
                        <span className="text-[11px] text-zinc-500 mt-1">
                          {replies.length === 1 ? "reply" : "replies"}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-white leading-none">{participants.length}</span>
                        <span className="text-[11px] text-zinc-500 mt-1">
                          {participants.length === 1 ? "user" : "users"}
                        </span>
                      </div>
                      <div className="flex items-center -space-x-2">
                        {participants.slice(0, 5).map((p, idx) => (
                          <div
                            key={idx}
                            className="h-6 w-6 rounded-full border border-[#0a0a0a] bg-zinc-800 overflow-hidden flex items-center justify-center text-[10px] font-bold text-white"
                            title={p.name}
                          >
                            {p.avatar ? (
                              <img src={p.avatar} alt={p.name} className="h-full w-full object-cover" />
                            ) : (
                              <span>{p.name.slice(0, 1).toUpperCase()}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Replies List */}
                    {replies.length > 0 && (
                      <div className="divide-y divide-white/[0.06] mb-5">
                        {replies.map((comment) => {
                          const replyAvatar =
                            comment.authorAvatar ||
                            resolveChannelAvatar(
                              { handle: comment.authorHandle, displayName: comment.authorName },
                              null,
                              user
                            );
                          const currentHandle = (user?.handle || "").replace(/^@/, "").toLowerCase();
                          const commentHandle = (comment.authorHandle || "").replace(/^@/, "").toLowerCase();
                          const postHandle = (post.channelHandle || "").replace(/^@/, "").toLowerCase();
                          const canDeleteReply =
                            Boolean(user) &&
                            (isUserZero ||
                              (currentHandle && (currentHandle === commentHandle || currentHandle === postHandle)));
                          return (
                          <div key={comment.id} className="py-4 px-1 group/reply">
                            <div className="flex items-center justify-between gap-3">
                              <Link
                                href={`/@${(comment.authorHandle || comment.authorName || "").replace(/^@/, "")}`}
                                className="flex items-center gap-2.5 group"
                              >
                                <div className="h-7 w-7 rounded-full bg-[#181818] border border-white/[0.08] flex items-center justify-center font-bold text-[10px] text-white flex-shrink-0 overflow-hidden">
                                  {replyAvatar ? (
                                    <img src={replyAvatar} alt={comment.authorName} className="h-full w-full object-cover" />
                                  ) : (
                                    <span>{(comment.authorName || "U").slice(0, 1).toUpperCase()}</span>
                                  )}
                                </div>
                                <span className="text-xs font-semibold text-zinc-200 group-hover:text-white group-hover:underline">
                                  {comment.authorName}
                                </span>
                              </Link>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-zinc-500">
                                  {formatCompactTime(comment.createdAt)}
                                </span>
                                {canDeleteReply && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteComment(post.id, comment.id)}
                                    className="p-1 rounded-md text-zinc-500 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                                    title="Delete reply"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-xs sm:text-sm text-zinc-300 mt-1.5 pl-9 leading-relaxed whitespace-pre-wrap">
                              {comment.content}
                            </p>
                          </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Reply Box */}
                    <div className="rounded-xl bg-[#111111]/90 border border-white/[0.07] p-4">
                      {user ? (
                        <>
                          <textarea
                            ref={replyInputRef}
                            rows={3}
                            value={commentInputs[post.id] || ""}
                            onChange={(e) => setCommentInputs({ ...commentInputs, [post.id]: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                                e.preventDefault();
                                handleAddComment(post.id);
                              }
                            }}
                            placeholder="Write a reply..."
                            className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-zinc-500 outline-none resize-none leading-relaxed"
                          />
                          <div className="flex justify-end pt-2">
                            <button
                              type="button"
                              onClick={() => handleAddComment(post.id)}
                              disabled={!commentInputs[post.id]?.trim()}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 disabled:cursor-not-allowed text-zinc-200 hover:text-white px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>Reply</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="text-center py-3 text-xs text-zinc-400">
                          <button
                            type="button"
                            onClick={openAuthModal}
                            className="text-white hover:underline font-semibold cursor-pointer"
                          >
                            Sign in
                          </button>{" "}
                          to write a reply.
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              /* Discussions List View */
              <div className="space-y-2.5">
                {displayedPosts.length === 0 ? (
                  <div className="py-16 text-center rounded-xl bg-[#111111]/85 border border-white/[0.07] p-8 flex flex-col items-center">
                    <Sparkles className="h-9 w-9 text-zinc-600 mb-3" />
                    <h3 className="text-sm font-semibold text-white mb-1">No discussions found</h3>
                    <p className="text-xs text-zinc-500 max-w-sm mb-4">
                      {searchQuery.trim()
                        ? "No discussions match your search."
                        : "Be the first to start a discussion or post an update."}
                    </p>
                    {user && !searchQuery.trim() && (
                      <button
                        type="button"
                        onClick={() => setShowComposer(true)}
                        className="btn-white inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>New Discussion</span>
                      </button>
                    )}
                  </div>
                ) : (
                  displayedPosts.map((post) => (
                    <div
                      key={post.id}
                      id={post.id}
                      onClick={() => setSelectedPostId(post.id)}
                      className="rounded-xl bg-[#111111]/85 hover:bg-[#161616] border border-white/[0.07] px-5 py-4 transition-colors cursor-pointer flex items-center justify-between gap-4 group"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {post.isPinned && (
                            <Pin className="h-3.5 w-3.5 text-white fill-white shrink-0" />
                          )}
                          <h3 className="text-sm font-semibold text-white group-hover:text-zinc-100 truncate">
                            {getPostTitle(post)}
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 mt-1.5">
                          <span className={`font-medium ${getNameColorClass(getRegisteredUsers().find((u) => (u.handle || "").replace(/^@/, "").toLowerCase() === (post.channelHandle || "").replace(/^@/, "").toLowerCase())?.nameColor, "text-zinc-400")}`}>
                            {post.channelName || post.channelHandle}
                          </span>
                          {post.tag && (
                            <>
                              <span>•</span>
                              <span className="px-2 py-0.5 rounded bg-white/[0.06] text-zinc-300 text-[11px] font-medium">
                                {post.tag}
                              </span>
                            </>
                          )}
                          <span>•</span>
                          <span>{formatCompactTime(post.publishedAt)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-zinc-400 shrink-0">
                        <span className="inline-flex items-center gap-1.5">
                          <MessageSquare className="h-3.5 w-3.5 text-zinc-500" />
                          <span className="tabular-nums">{(post.comments || []).length}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <ThumbsUp className={`h-3.5 w-3.5 ${post.hasLiked ? "text-white fill-white" : "text-zinc-500"}`} />
                          <span className="tabular-nums">{post.likes || 0}</span>
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
