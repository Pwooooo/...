"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BellOff,
  CheckCheck,
  Settings,
  Trash2,
  Video,
  MessageSquare,
  Sparkles,
  ThumbsUp,
  X,
  ArrowLeft,
} from "lucide-react";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import { useNotifications, NotificationItem } from "@/context/NotificationContext";
import { resolveChannelAvatar } from "@/lib/user-validation";

function formatFullTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatNotificationMessage(actorName: string, message: string): string {
  if (!actorName) return message;
  const escaped = escapeRegExp(actorName.trim());
  return message.replace(new RegExp(`^@?${escaped}\\s*:?\\s*`, "i"), "").trim();
}

export default function NotificationsPage() {
  const router = useRouter();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    removeNotification,
    clearAll,
  } = useNotifications();

  const [collapsedSidebar, setCollapsedSidebar] = useState(false);
  const [activeFilter, setActiveFilter] = useState<"all" | "unread" | "uploads" | "comments" | "system">("all");

  const filteredNotifications = notifications.filter((item) => {
    if (activeFilter === "unread") return !item.read;
    if (activeFilter === "uploads") return item.type === "upload";
    if (activeFilter === "comments") return item.type === "comment";
    if (activeFilter === "system") return item.type === "system";
    return true;
  });

  const handleItemClick = (item: NotificationItem, e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest(".action-btn")) {
      return;
    }

    markAsRead(item.id);
    if (item.linkUrl) {
      router.push(item.linkUrl);
    }
  };

  const getTypeIcon = (type: NotificationItem["type"]) => {
    switch (type) {
      case "upload":
        return <Video className="h-2.5 w-2.5 text-zinc-200" />;
      case "comment":
        return <MessageSquare className="h-2.5 w-2.5 text-zinc-200" />;
      case "like":
        return <ThumbsUp className="h-2.5 w-2.5 text-zinc-200" />;
      case "system":
      default:
        return <Sparkles className="h-2.5 w-2.5 text-zinc-200" />;
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 flex flex-col">
      <Navbar onToggleSidebar={() => setCollapsedSidebar(!collapsedSidebar)} />

      <div className="flex flex-1">
        <Sidebar collapsed={collapsedSidebar} />

        <main className="flex-1 min-w-0 px-4 md:px-8 lg:px-12 py-8">
          <div className="max-w-5xl mx-auto w-full">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div className="flex items-start gap-3">
                <Link
                  href="/"
                  className="p-1.5 -ml-1.5 mt-0.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors md:hidden"
                  title="Back to feed"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Link>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                      Notifications
                    </h1>
                    {unreadCount > 0 && (
                      <span className="rounded-md bg-[#1b1b1b] text-zinc-300 px-2 py-0.5 text-[11px] font-medium">
                        {unreadCount} unread
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                    Stay updated on new uploads, community interactions, and system events.
                  </p>
                </div>
              </div>

              {/* Header Controls */}
              <div className="flex items-center gap-2 self-start sm:self-auto">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="flex items-center gap-1.5 rounded-lg bg-[#181818] hover:bg-[#222222] text-zinc-200 hover:text-white px-3 py-2 text-xs font-medium transition-colors cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Mark all read</span>
                  </button>
                )}

                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="flex items-center gap-1.5 rounded-lg bg-[#181818] hover:bg-[#222222] text-zinc-400 hover:text-white px-3 py-2 text-xs font-medium transition-colors cursor-pointer"
                    title="Clear all notifications"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Clear all</span>
                  </button>
                )}

                <Link
                  href="/settings?tab=notifications"
                  className="p-2 rounded-lg text-zinc-400 hover:text-white bg-[#181818] hover:bg-[#222222] transition-colors"
                  title="Notification settings"
                >
                  <Settings className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 mb-5 overflow-x-auto pb-1 scrollbar-none">
              {[
                { id: "all", label: "All" },
                { id: "unread", label: "Unread", count: unreadCount },
                { id: "uploads", label: "Uploads" },
                { id: "comments", label: "Comments" },
                { id: "system", label: "System" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id as any)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer outline-none focus:outline-none ${
                    activeFilter === tab.id
                      ? "bg-[#1b1b1b] text-white"
                      : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && tab.count > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.08] text-zinc-200 tabular-nums">
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Notifications List */}
            {filteredNotifications.length === 0 ? (
              <div className="py-16 px-6 rounded-xl bg-[#111111] border border-white/[0.07] text-center flex flex-col items-center justify-center">
                <div className="h-12 w-12 rounded-xl bg-white/[0.04] flex items-center justify-center text-zinc-500 mb-3">
                  <BellOff className="h-6 w-6" />
                </div>
                <h3 className="text-sm font-semibold text-white mb-1">No notifications</h3>
                <p className="text-xs text-zinc-500 max-w-sm">
                  {activeFilter === "unread"
                    ? "You're all caught up — no unread notifications right now."
                    : "When new videos, replies, or announcements arrive, they'll appear here."}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredNotifications.map((item) => {
                  const avatarSrc =
                    item.actorAvatar ||
                    resolveChannelAvatar({ displayName: item.actorName, handle: item.actorName }) ||
                    "/default-avatar.png";

                  return (
                    <div
                      key={item.id}
                      onClick={(e) => handleItemClick(item, e)}
                      className={`group relative flex items-center gap-3.5 rounded-xl border border-white/[0.07] px-4 py-3.5 transition-colors cursor-pointer ${
                        item.read
                          ? "bg-[#111111]/80 hover:bg-[#161616]"
                          : "bg-[#141414] hover:bg-[#1a1a1a]"
                      }`}
                    >
                      {/* Unread Dot */}
                      <div className="w-2 flex-shrink-0 flex items-center justify-center">
                        {!item.read && (
                          <span
                            className="h-2 w-2 rounded-full bg-[#00a8ff]"
                            title="Unread"
                          />
                        )}
                      </div>

                      {/* Actor Avatar with Type Badge */}
                      <div className="relative flex-shrink-0">
                        <div className="h-10 w-10 rounded-full overflow-hidden bg-[#181818]">
                          <img
                            src={avatarSrc}
                            alt={item.actorName}
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                            }}
                          />
                        </div>
                        <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-[#1b1b1b] border border-[#0a0a0a] flex items-center justify-center">
                          {getTypeIcon(item.type)}
                        </div>
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0 pr-2">
                        <p className="text-xs sm:text-sm text-zinc-300 leading-snug line-clamp-2">
                          <span className="font-semibold text-white mr-1.5">
                            {item.actorName}
                          </span>
                          <span>{formatNotificationMessage(item.actorName, item.message)}</span>
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] text-zinc-500">
                            {formatFullTime(item.createdAt)}
                          </span>
                          {!item.read && (
                            <span className="text-[11px] text-[#00a8ff] font-medium">
                              • New
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Video Thumbnail if valid */}
                      {item.thumbnailUrl && (
                        <div className="relative h-12 w-20 sm:h-14 sm:w-24 flex-shrink-0 rounded-lg overflow-hidden bg-[#0a0a0a] border border-white/[0.06]">
                          <img
                            src={item.thumbnailUrl}
                            alt=""
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              const wrapper = e.currentTarget.parentElement;
                              if (wrapper) wrapper.style.display = "none";
                            }}
                          />
                        </div>
                      )}

                      {/* Quick Dismiss Action */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeNotification(item.id);
                        }}
                        className="action-btn opacity-0 group-hover:opacity-100 p-1.5 text-zinc-500 hover:text-white rounded-lg hover:bg-white/[0.08] transition-all cursor-pointer flex-shrink-0"
                        title="Remove notification"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
