"use client";

import React, { Suspense, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  Mic,
  Bell,
  User,
  LogOut,
  Tv,
  Settings,
  Video as VideoIcon,
  UploadCloud,
  Radio,
  Snowflake,
  ExternalLink,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import AvatarDecorationOverlay from "@/components/common/AvatarDecorationOverlay";
import { getNameColorClass } from "@/lib/name-colors";
import { useNotifications } from "@/context/NotificationContext";
import NotificationDropdown from "./NotificationDropdown";
import { getAllCombinedVideos, isShortVideo } from "@/lib/video-storage";
import { useChristmasMode } from "@/lib/christmas-mode";

interface NavbarProps {
  onToggleSidebar?: () => void;
}

interface TopTabItem {
  label: string;
  href: string;
  hasExternal?: boolean;
}

// Persist last active tab rect across client-side route transitions so the
// Chrome-style tab glides smoothly even when Navbar remounts on a new page.
let lastTabIndicatorRect: { left: number; width: number } | null = null;

function NavbarInner({ onToggleSidebar: _onToggleSidebar }: NavbarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [localIsZero, setLocalIsZero] = useState(false);
  const [optimisticHref, setOptimisticHref] = useState<string | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [indicatorStyle, setIndicatorStyle] = useState<{
    left: number;
    width: number;
    animate: boolean;
    visible: boolean;
  }>(() =>
    lastTabIndicatorRect
      ? { left: lastTabIndicatorRect.left, width: lastTabIndicatorRect.width, animate: false, visible: true }
      : { left: 0, width: 0, animate: false, visible: false }
  );

  const { user, openAuthModal, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const [christmasMode, setChristmasMode] = useChristmasMode();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const userMenuRef = useRef<HTMLDivElement>(null);
  const createMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<(HTMLElement | null)[]>([]);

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

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "/" && !isTyping && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && document.activeElement === searchInputRef.current) {
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: Event) => {
      const target = e.target as Node;
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setIsUserMenuOpen(false);
      }
      if (createMenuRef.current && !createMenuRef.current.contains(target)) {
        setIsCreateMenuOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setIsNotificationsOpen(false);
      }
      if (searchContainerRef.current && !searchContainerRef.current.contains(target)) {
        setSearchFocused(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsUserMenuOpen(false);
        setIsCreateMenuOpen(false);
        setIsNotificationsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const topTabs: TopTabItem[] = [
    { label: "Home", href: "/" },
    { label: "Shorts", href: "/shorts" },
    { label: "Subscriptions", href: "/feed/subscriptions" },
    { label: "History", href: "/feed/history" },
    { label: "Playlists", href: "/feed/playlists" },
    { label: "Watch Later", href: "/playlist?list=WL" },
    { label: "Liked", href: "/playlist?list=LL" },
    { label: "Trending", href: "/trending" },
    { label: "News", href: "/news", hasExternal: true },
    ...(localIsZero
      ? [
          { label: "Shop", href: "/shop" },
          { label: "Users", href: "/news?tab=users" },
        ]
      : []),
  ];

  const currentSearch = searchParams?.toString() || "";

  const isTabActive = (href: string) => {
    if (optimisticHref) return optimisticHref === href;
    if (href === "/") return pathname === "/";
    if (href.includes("?")) {
      const [targetPath, queryStr] = href.split("?");
      if (pathname !== targetPath) return false;
      const targetParams = new URLSearchParams(queryStr);
      const targetList = targetParams.get("list");
      if (targetList) {
        const currentList = searchParams?.get("list") ?? (pathname === "/playlist" ? "WL" : null);
        return currentList === targetList;
      }
      const targetTab = targetParams.get("tab");
      if (targetTab) {
        return searchParams?.get("tab") === targetTab;
      }
    }
    if (href === "/news" && searchParams?.get("tab") === "users") {
      return false;
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  const activeTabIndex = topTabs.findIndex((item) => isTabActive(item.href));

  // Clear optimistic href once route catches up
  useEffect(() => {
    setOptimisticHref(null);
  }, [pathname, currentSearch]);

  // Measure active tab and smoothly glide the Chrome-style tab indicator to it
  useEffect(() => {
    const updateIndicator = (shouldAnimate: boolean) => {
      if (activeTabIndex < 0) {
        setIndicatorStyle((prev) => ({ ...prev, visible: false }));
        return;
      }
      const el = tabRefs.current[activeTabIndex];
      if (!el) return;
      const nextLeft = el.offsetLeft;
      const nextWidth = el.offsetWidth;
      const prev = lastTabIndicatorRect;
      lastTabIndicatorRect = { left: nextLeft, width: nextWidth };

      if (shouldAnimate && prev && (prev.left !== nextLeft || prev.width !== nextWidth)) {
        setIndicatorStyle({ left: prev.left, width: prev.width, animate: false, visible: true });
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setIndicatorStyle({ left: nextLeft, width: nextWidth, animate: true, visible: true });
          });
        });
      } else {
        setIndicatorStyle({ left: nextLeft, width: nextWidth, animate: shouldAnimate, visible: true });
      }
    };

    updateIndicator(true);
    const onResize = () => updateIndicator(false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [activeTabIndex, localIsZero]);

  const handleCreateClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsNotificationsOpen(false);
    setIsUserMenuOpen(false);
    if (!user) {
      openAuthModal();
    } else {
      setIsCreateMenuOpen((prev) => !prev);
    }
  };

  const handleNotificationsClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsCreateMenuOpen(false);
    setIsUserMenuOpen(false);
    setIsNotificationsOpen((prev) => !prev);
  };

  const handleUserClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsCreateMenuOpen(false);
    setIsNotificationsOpen(false);
    setIsUserMenuOpen((prev) => !prev);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setSearchFocused(false);
      router.push(`/results?search_query=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const searchSuggestions = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !searchFocused) return [];
    try {
      return getAllCombinedVideos()
        .filter(
          (v) =>
            v.title?.toLowerCase().includes(q) ||
            v.channel?.displayName?.toLowerCase().includes(q) ||
            v.channel?.handle?.toLowerCase().includes(q)
        )
        .slice(0, 6);
    } catch {
      return [];
    }
  }, [searchQuery, searchFocused]);

  return (
    <header className="sticky top-0 z-40 w-full text-foreground font-taskbar">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[#0a0a0a]/95 backdrop-blur-md"
      />

      {/* Row 1: Top Utility Bar */}
      <div className="flex h-14 w-full items-center justify-between gap-4 px-4 md:px-6 border-b border-white/[0.07]">
        {/* Left: Entropy Brand */}
        <div className="flex items-center flex-shrink-0">
          <Link
            href="/"
            className={`entropy-logo-link flex items-center group ${
              christmasMode ? "-ml-1 gap-0" : "gap-2"
            }`}
          >
            <img
              src={christmasMode ? "/christmas-entropy.png" : "/entropy-icon.png"}
              alt="Entropy"
              className={`object-contain group-hover:scale-105 transition-transform ${
                christmasMode ? "h-11 w-11" : "h-7 w-7"
              }`}
            />
            <span
              className={`font-bold text-[18px] tracking-tight text-white ${
                christmasMode ? "-ml-1.5" : ""
              }`}
            >
              Entropy
            </span>
          </Link>
        </div>

        {/* Right: Search Bar + Mic + Create + Christmas Toggle + Notifications + Account */}
        <div className="flex items-center gap-2 sm:gap-2.5 flex-1 justify-end min-w-0">
          {/* Search Input */}
          <form onSubmit={handleSearch} className="flex-1 max-w-[380px] min-w-[130px]">
            <div ref={searchContainerRef} className="relative w-full">
              <div className="relative flex w-full items-center rounded-[6px] bg-[#161616] hover:bg-[#1b1b1b] focus-within:bg-[#1e1e1e] transition-colors">
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  className="w-full bg-transparent pl-3.5 pr-9 py-2 text-[13px] text-[#f1f1f1] placeholder-zinc-500 outline-none border-none focus:ring-0"
                />
                {searchQuery ? (
                  <button
                    type="submit"
                    className="absolute right-2.5 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    title="Search"
                    aria-label="Search"
                  >
                    <Search className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <kbd className="pointer-events-none absolute right-2.5 hidden sm:inline-flex items-center justify-center rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-mono text-zinc-500">
                    /
                  </kbd>
                )}
              </div>

              {searchSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 rounded-[4px] bg-[#111111] p-1.5 shadow-2xl z-50 overflow-hidden space-y-0.5">
                  {searchSuggestions.map((v) => {
                    const href = isShortVideo(v) ? `/shorts?id=${v.id}` : `/watch?v=${v.id}`;
                    return (
                      <Link
                        key={v.id}
                        href={href}
                        onClick={() => setSearchFocused(false)}
                        className="flex items-center gap-3 px-2.5 py-1.5 rounded-[4px] hover:bg-[#1c1c1c] transition-colors"
                      >
                        <div className="relative h-8 w-14 flex-shrink-0 overflow-hidden rounded-[3px] bg-[#161616]">
                          <img
                            src={v.thumbnailUrl || "/placeholder-thumb.jpg"}
                            alt={v.title}
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = "/placeholder-thumb.jpg";
                            }}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="truncate text-[13px] font-medium text-[#f1f1f1]">
                            {v.title}
                          </span>
                          {v.channel?.displayName && (
                            <span className="truncate text-[11px] text-[#aaaaaa]">
                              {v.channel.displayName}
                            </span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </form>

          {/* Voice Search Mic */}
          <button
            type="button"
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-[4px] text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer flex-shrink-0"
            title="Search with your voice"
            aria-label="Search with your voice"
          >
            <Mic className="h-[17px] w-[17px]" strokeWidth={1.8} />
          </button>

          {/* Create Button with Dropdown */}
          <div className="relative flex-shrink-0" ref={createMenuRef}>
            <button
              type="button"
              onClick={handleCreateClick}
              onMouseDown={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5 rounded-[4px] bg-[#222222] hover:bg-[#303030] px-3 py-1.5 text-xs font-semibold text-[#f1f1f1] transition-colors cursor-pointer"
            >
              <VideoIcon className="h-4 w-4 text-[#f1f1f1]" />
              <span className="hidden md:inline">Create</span>
            </button>

            {user && isCreateMenuOpen && (
              <div
                className="absolute right-0 top-full mt-1.5 w-44 rounded-[4px] bg-[#111111] p-1.5 shadow-2xl z-50 animate-in fade-in slide-in-from-top-1 duration-150 select-none text-white flex flex-col gap-0.5"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <Link
                  href="/studio/upload"
                  onClick={() => setIsCreateMenuOpen(false)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-xs font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                >
                  <UploadCloud className="h-3.5 w-3.5 text-zinc-300" />
                  <span>Upload video</span>
                </Link>
                <Link
                  href="/studio/upload?mode=live"
                  onClick={() => setIsCreateMenuOpen(false)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-xs font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                >
                  <Radio className="h-3.5 w-3.5 text-zinc-300" />
                  <span>Go live</span>
                </Link>
              </div>
            )}
          </div>

          {/* Christmas Mode Toggle */}
          <button
            type="button"
            onClick={() => setChristmasMode(!christmasMode)}
            className={`hidden sm:flex h-8 w-8 items-center justify-center rounded-[4px] transition-colors cursor-pointer flex-shrink-0 ${
              christmasMode
                ? "text-sky-300 bg-sky-500/15 hover:bg-sky-500/20"
                : "text-zinc-400 hover:text-white hover:bg-white/[0.08]"
            }`}
            title={christmasMode ? "Christmas Mode: ON" : "Christmas Mode: OFF"}
            aria-label="Toggle Christmas Mode"
          >
            <Snowflake className="h-4 w-4" strokeWidth={1.8} />
          </button>

          {/* Notifications Bell */}
          <div className="relative flex-shrink-0" ref={notificationsRef}>
            <button
              type="button"
              onClick={handleNotificationsClick}
              onMouseDown={(e) => e.stopPropagation()}
              className={`relative flex h-8 w-8 items-center justify-center rounded-[4px] transition-colors cursor-pointer ${
                isNotificationsOpen
                  ? "bg-white/[0.14] text-white"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.08]"
              }`}
              title="Notifications"
              aria-label="Notifications"
              aria-expanded={isNotificationsOpen}
            >
              <Bell className="h-[17px] w-[17px]" strokeWidth={1.8} />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-[4px] bg-white text-[10px] font-bold text-black shadow-sm tabular-nums animate-in zoom-in-75 duration-200">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            <NotificationDropdown
              isOpen={isNotificationsOpen}
              onClose={() => setIsNotificationsOpen(false)}
            />
          </div>

          {/* User Profile / Sign In */}
          {user ? (
            <div className="relative flex-shrink-0" ref={userMenuRef}>
              <button
                type="button"
                onClick={handleUserClick}
                onMouseDown={(e) => e.stopPropagation()}
                className={`relative flex items-center justify-center p-0.5 rounded-full transition-all duration-150 cursor-pointer border-0 outline-none group ${
                  user.avatarDecoration ? "mx-1" : ""
                } ${
                  isUserMenuOpen
                    ? "bg-white/[0.12] ring-2 ring-white/20"
                    : "hover:bg-white/[0.08] hover:ring-2 hover:ring-white/10"
                }`}
                title={user.name || "User"}
                aria-label="Account menu"
                aria-expanded={isUserMenuOpen}
              >
                <div className="h-7 w-7 rounded-full overflow-hidden flex items-center justify-center group-hover:scale-105 transition-transform bg-[#181818]">
                  {user.avatarUrl &&
                  (user.avatarUrl.startsWith("data:video/") ||
                    /\.(mp4|webm|mov)(\?|$)/i.test(user.avatarUrl)) ? (
                    <video
                      src={user.avatarUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      style={
                        user.avatarPosition
                          ? {
                              objectPosition: `${user.avatarPosition.x}% ${user.avatarPosition.y}%`,
                              transform: `scale(${user.avatarPosition.zoom})`,
                            }
                          : undefined
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <img
                      src={user.avatarUrl || "/default-avatar.png"}
                      alt={user.name || "User"}
                      style={
                        user.avatarPosition
                          ? {
                              objectPosition: `${user.avatarPosition.x}% ${user.avatarPosition.y}%`,
                              transform: `scale(${user.avatarPosition.zoom})`,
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
                <AvatarDecorationOverlay decorationId={user.avatarDecoration} />
              </button>

              {isUserMenuOpen && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-52 rounded-[4px] bg-[#111111] shadow-2xl z-50 select-none text-white overflow-hidden"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Profile header */}
                  <div className="p-1.5 pb-0.5">
                    <Link
                      href={`/profile/@${user.handle || "user"}`}
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] hover:bg-[#1c1c1c] transition-colors cursor-pointer group"
                    >
                      <div className="h-8 w-8 rounded-full overflow-hidden bg-[#181818] text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                        {user.avatarUrl &&
                        (user.avatarUrl.startsWith("data:video/") ||
                          /\.(mp4|webm|mov)(\?|$)/i.test(user.avatarUrl)) ? (
                          <video
                            src={user.avatarUrl}
                            autoPlay
                            loop
                            muted
                            playsInline
                            style={
                              user.avatarPosition
                                ? {
                                    objectPosition: `${user.avatarPosition.x}% ${user.avatarPosition.y}%`,
                                    transform: `scale(${user.avatarPosition.zoom})`,
                                  }
                                : undefined
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={user.avatarUrl || "/default-avatar.png"}
                            alt={user.name || "User"}
                            style={
                              user.avatarPosition
                                ? {
                                    objectPosition: `${user.avatarPosition.x}% ${user.avatarPosition.y}%`,
                                    transform: `scale(${user.avatarPosition.zoom})`,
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
                      <div className="min-w-0 leading-tight">
                        <p
                          className={`text-xs font-bold truncate ${getNameColorClass(
                            user.nameColor,
                            "text-white"
                          )}`}
                        >
                          {user.name || "User"}
                        </p>
                        <p
                          className={`text-[11px] truncate ${getNameColorClass(
                            user.nameColor,
                            "text-zinc-400"
                          )}`}
                        >
                          @{user.handle || "user"}
                        </p>
                      </div>
                    </Link>
                  </div>

                  <div className="p-1.5 py-0.5 space-y-0.5">
                    <Link
                      href={`/profile/@${user.handle || "user"}`}
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                    >
                      <User className="h-3.5 w-3.5 text-zinc-200" />
                      <span>Profile</span>
                    </Link>

                    <Link
                      href="/settings"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                    >
                      <Settings className="h-3.5 w-3.5 text-zinc-200" />
                      <span>Settings</span>
                    </Link>
                  </div>

                  <div className="p-1.5 py-0.5 space-y-0.5">
                    <Link
                      href="/studio"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                    >
                      <Tv className="h-3.5 w-3.5 text-zinc-200" />
                      <span>Entropy Studio</span>
                    </Link>

                    <Link
                      href="/notifications"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <Bell className="h-3.5 w-3.5 text-zinc-200" />
                        <span>Notifications</span>
                      </div>
                      {unreadCount > 0 && (
                        <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-[4px] bg-white text-black px-1 text-[10px] font-bold tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                    </Link>
                  </div>

                  <div className="p-1.5 pt-0.5">
                    <button
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-red-400 hover:text-white hover:bg-[#ef4e4e] transition-all duration-150 text-left cursor-pointer border-0"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Log Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={openAuthModal}
              className="flex items-center gap-1.5 rounded-[4px] bg-[#1b1b1b] hover:bg-[#272727] px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer border-0 flex-shrink-0"
              title="Sign in"
            >
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">Sign in</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Horizontal Chrome-Style Sliding Navigation Tabs */}
      <nav
        aria-label="Primary navigation"
        className="relative flex h-10 w-full items-end px-4 md:px-6 overflow-x-auto scrollbar-none bg-[#0a0a0a]/60"
      >
        {/* Seamless bottom shelf matching the active Chrome tab */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[var(--tab-active-bg,#1d1d1f)]"
        />

        {/* Smoothly sliding Chrome-style active tab backdrop with 10px concave scoops */}
        {indicatorStyle.visible && (
          <div
            aria-hidden="true"
            style={{
              transform: `translateX(${indicatorStyle.left}px)`,
              width: `${indicatorStyle.width}px`,
              transition: indicatorStyle.animate
                ? "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), width 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease"
                : "none",
            }}
            className="pointer-events-none absolute left-0 bottom-[2px] h-[34px] rounded-t-[10px] bg-[var(--tab-active-bg,#1d1d1f)] will-change-transform"
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              className="absolute -left-[10px] bottom-0 text-[var(--tab-active-bg,#1d1d1f)]"
            >
              <path d="M10 0v10H0A10 10 0 0 0 10 0Z" fill="currentColor" />
            </svg>
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              className="absolute -right-[10px] bottom-0 text-[var(--tab-active-bg,#1d1d1f)]"
            >
              <path d="M0 0v10h10A10 10 0 0 1 0 0Z" fill="currentColor" />
            </svg>
          </div>
        )}

        {topTabs.map((item, idx) => {
          const active = idx === activeTabIndex;
          const showDivider =
            idx > 0 &&
            !active &&
            idx - 1 !== activeTabIndex &&
            hoveredIdx !== idx &&
            hoveredIdx !== idx - 1;

          return (
            <Link
              key={item.href}
              href={item.href}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              onClick={() => setOptimisticHref(item.href)}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`relative z-10 inline-flex items-center justify-center gap-1.5 h-[34px] mb-[2px] px-4 rounded-t-[10px] text-[13px] whitespace-nowrap select-none flex-shrink-0 transition-colors duration-150 group ${
                active ? "text-white font-semibold" : "text-zinc-400 hover:text-zinc-100 font-medium"
              }`}
            >
              {showDivider && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 h-3.5 w-px bg-white/[0.08] transition-opacity duration-150"
                />
              )}
              {!active && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-1 inset-y-1 rounded-[7px] bg-white/0 group-hover:bg-white/[0.06] transition-colors duration-150"
                />
              )}
              <span className="relative z-10">{item.label}</span>
              {item.hasExternal && (
                <ExternalLink className="relative z-10 h-3 w-3 opacity-55" strokeWidth={1.9} />
              )}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

export default function Navbar(props: NavbarProps) {
  return (
    <Suspense fallback={<div className="h-[96px] w-full bg-[#0a0a0a]" />}>
      <NavbarInner {...props} />
    </Suspense>
  );
}
