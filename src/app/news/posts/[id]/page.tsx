"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import { useAuth } from "@/context/AuthContext";
import { NewsPost, CommunityComment } from "@/types";
import {
  ArrowLeft,
  Pin,
  ThumbsUp,
  ThumbsDown,
  Share2,
  MessageSquare,
  Send,
  CheckCircle2,
} from "lucide-react";
import AvatarDecorationOverlay from "@/components/common/AvatarDecorationOverlay";
import { getNameColorClass } from "@/lib/name-colors";
import { formatDistanceToNow } from "date-fns";

interface LiveUserInfo {
  handle: string;
  name?: string;
  avatarUrl?: string;
  avatar?: string;
  avatarDecoration?: string;
  nameColor?: string;
}

function renderInlineMarkdown(text: string, keyPrefix: string) {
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
}

function renderForumMarkdown(raw: string) {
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
}

export default function ForumPostDetailPage() {
  const params = useParams();
  const postId = decodeURIComponent(String(params?.id || ""));
  const { user, openAuthModal } = useAuth();

  const [post, setPost] = useState<NewsPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const [usersByHandle, setUsersByHandle] = useState<Record<string, LiveUserInfo>>({});

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    if (!postId) {
      setLoading(false);
      return;
    }

    const resolveFromList = (list: NewsPost[]): NewsPost | null => {
      const exact = list.find((p) => p.id === postId);
      if (exact) return exact;
      // Support 1-based numeric index URLs like /news/posts/1
      const num = parseInt(postId, 10);
      if (!isNaN(num) && String(num) === postId && num >= 1 && num <= list.length) {
        return list[num - 1];
      }
      return null;
    };

    try {
      const raw = localStorage.getItem("entropy_news_posts");
      const localList: NewsPost[] = raw ? JSON.parse(raw) : [];
      const foundLocal = Array.isArray(localList) ? resolveFromList(localList) : null;
      if (foundLocal) setPost(foundLocal);
    } catch {}

    fetch("/api/users", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.users)) {
          const map: Record<string, LiveUserInfo> = {};
          data.users.forEach((u: LiveUserInfo) => {
            const h = (u.handle || "").replace(/^@/, "").trim().toLowerCase();
            if (h) map[h] = u;
          });
          setUsersByHandle(map);
        }
      })
      .catch(() => {});

    fetch("/api/forum", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.posts)) {
          const found = resolveFromList(data.posts as NewsPost[]);
          if (found) setPost(found);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [postId]);

  const handleLike = () => {
    if (!post) return;
    const nextLiked = !liked;
    const likeDelta = nextLiked ? 1 : -1;
    const dislikeDelta = disliked && nextLiked ? -1 : 0;
    setLiked(nextLiked);
    if (nextLiked) setDisliked(false);
    setPost((prev) =>
      prev
        ? {
            ...prev,
            likes: Math.max(0, (prev.likes || 0) + likeDelta),
            dislikes: Math.max(0, (prev.dislikes || 0) + dislikeDelta),
          }
        : null
    );
    fetch("/api/forum", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "like", postId: post.id, delta: likeDelta, dislikeDelta }),
    }).catch(() => {});
  };

  const handleDislike = () => {
    if (!post) return;
    const nextDisliked = !disliked;
    const dislikeDelta = nextDisliked ? 1 : -1;
    const likeDelta = liked && nextDisliked ? -1 : 0;
    setDisliked(nextDisliked);
    if (nextDisliked) setLiked(false);
    setPost((prev) =>
      prev
        ? {
            ...prev,
            dislikes: Math.max(0, (prev.dislikes || 0) + dislikeDelta),
            likes: Math.max(0, (prev.likes || 0) + likeDelta),
          }
        : null
    );
    fetch("/api/forum", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dislike", postId: post.id, delta: dislikeDelta, likeDelta }),
    }).catch(() => {});
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href);
      showToast("Post link copied!");
    }
  };

  const handleReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal();
      return;
    }
    const text = replyText.trim();
    if (!text || !post) return;

    const newComment: CommunityComment = {
      id: `comm-${Date.now()}`,
      authorHandle: user.handle,
      authorName: user.name || user.handle,
      authorAvatar: user.avatarUrl || user.avatar || "",
      content: text,
      createdAt: new Date().toISOString(),
      likes: 0,
      hasLiked: false,
    };

    setPost((prev) =>
      prev ? { ...prev, comments: [newComment, ...(prev.comments || [])] } : null
    );
    setReplyText("");

    fetch("/api/forum", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "comment", postId: post.id, comment: newComment }),
    }).catch(() => {});
    showToast("Reply posted!");
  };

  const title = post
    ? (post.content || "").split(/\r?\n/).find((l) => l.trim().length > 0)?.trim() || "Forum Post"
    : "Forum Post";
  const body = post
    ? (() => {
        const lines = (post.content || "").split(/\r?\n/);
        const firstIdx = lines.findIndex((l) => l.trim().length > 0);
        if (firstIdx === -1) return "";
        return lines.slice(firstIdx + 1).join("\n").trim();
      })()
    : "";

  const relativeTime =
    post?.publishedAt && !isNaN(new Date(post.publishedAt).getTime())
      ? formatDistanceToNow(new Date(post.publishedAt), { addSuffix: true })
      : "Recently";

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 flex flex-col">
      <Navbar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 min-w-0 px-4 md:px-8 py-6">
          <div className="max-w-3xl mx-auto space-y-6">
            <Link
              href="/news"
              className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Forum</span>
            </Link>

            {loading ? (
              <div className="rounded-xl bg-[#111111] p-8 text-center text-xs text-zinc-400">
                Loading post...
              </div>
            ) : !post ? (
              <div className="rounded-xl bg-[#111111] p-12 text-center space-y-2">
                <p className="text-sm font-bold text-white">Post not found</p>
                <p className="text-xs text-zinc-400">
                  This forum topic may have been removed or hasn&apos;t synced yet.
                </p>
              </div>
            ) : (
              <>
                <article className="rounded-xl bg-[#111111] p-6 space-y-4">
                  {(() => {
                    const h = (post.channelHandle || "creator").replace(/^@/, "").toLowerCase();
                    const liveAuthor = usersByHandle[h];
                    const authorAvatar =
                      liveAuthor?.avatarUrl ||
                      liveAuthor?.avatar ||
                      post.channelAvatar ||
                      "/default-avatar.png";
                    const authorName = liveAuthor?.name || post.channelName || post.channelHandle;
                    const authorDecoration = liveAuthor?.avatarDecoration;
                    const authorNameColor = liveAuthor?.nameColor;

                    return (
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <Link
                        href={`/@${h}`}
                        className="relative h-10 w-10 rounded-full shrink-0"
                      >
                        <div className="h-full w-full rounded-full overflow-hidden bg-[#181818]">
                          <img
                            src={authorAvatar}
                            alt={authorName || "Creator"}
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                            }}
                          />
                        </div>
                        <AvatarDecorationOverlay decorationId={authorDecoration} />
                      </Link>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            href={`/@${h}`}
                            className={`text-sm font-bold truncate ${getNameColorClass(authorNameColor, "text-white")}`}
                          >
                            {authorName}
                          </Link>
                          <span className={`text-xs ${getNameColorClass(authorNameColor, "text-zinc-500")}`}>
                            @{h}
                          </span>
                          <span className="text-zinc-600">•</span>
                          <span className="text-xs text-zinc-400">{relativeTime}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          {post.isPinned && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-white">
                              <Pin className="h-2.5 w-2.5 fill-white" />
                              <span>Pinned</span>
                            </span>
                          )}
                          {post.tag && (
                            <span className="text-[10px] font-medium text-zinc-300 bg-white/[0.06] px-2 py-0.5 rounded">
                              {post.tag}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                    );
                  })()}

                  <h1 className="text-xl font-bold text-white leading-snug">{title}</h1>

                  {body && <div>{renderForumMarkdown(body)}</div>}

                  {post.imageUrl && (
                    <img
                      src={post.imageUrl}
                      alt={title}
                      className="rounded-lg max-h-[520px] w-auto object-contain bg-black/40"
                    />
                  )}

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleLike}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        liked ? "bg-white text-black" : "bg-[#1a1a1a] text-zinc-300 hover:bg-[#242424] hover:text-white"
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>{post.likes || 0}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDislike}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        disliked ? "bg-white text-black" : "bg-[#1a1a1a] text-zinc-300 hover:bg-[#242424] hover:text-white"
                      }`}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      <span>{post.dislikes || 0}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleShare}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1a1a1a] hover:bg-[#242424] px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Share</span>
                    </button>
                    <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-zinc-400">
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>{(post.comments || []).length} replies</span>
                    </span>
                  </div>
                </article>

                {/* Replies */}
                <section className="rounded-xl bg-[#111111] p-5 space-y-4">
                  <h2 className="text-sm font-bold text-white">Replies</h2>

                  <form onSubmit={handleReply} className="flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={user ? "Write a reply..." : "Sign in to reply..."}
                      className="flex-1 rounded-lg bg-[#0a0a0a] px-3.5 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:ring-1 focus:ring-white/20"
                    />
                    <button
                      type="submit"
                      className="btn-white px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Reply</span>
                    </button>
                  </form>

                  <div className="space-y-3">
                    {(post.comments || []).map((c) => (
                      <div key={c.id} className="rounded-lg bg-[#0a0a0a] p-3.5 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white">{c.authorName}</span>
                          <span className="text-[11px] text-zinc-500">@{c.authorHandle}</span>
                        </div>
                        <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap">
                          {c.content}
                        </p>
                      </div>
                    ))}
                    {(post.comments || []).length === 0 && (
                      <p className="text-xs text-zinc-500 text-center py-4">No replies yet.</p>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>
        </main>
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-white text-black px-4 py-2.5 rounded-xl font-semibold text-xs shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
