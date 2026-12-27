"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  Search,
  Bell,
  User,
  LogOut,
  Tv,
  Settings,
  ExternalLink,
  History,
  ListVideo,
  Clock,
  ThumbsUp,
  Shield,
  Snowflake,
  Video as VideoIcon,
  UploadCloud,
  Radio,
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

interface TopNavItem {
  label: string;
  href: string;
  hasExternal?: boolean;
}

export default function Navbar({ onToggleSidebar }: NavbarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [localIsZero, setLocalIsZero] = useState(false);
  const { user, openAuthModal, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const [christmasMode, setChristmasMode] = useChristmasMode();
  const router = useRouter();
  const pathname = usePathname();

  const userMenuRef = useRef<HTMLDivElement>(null);
  const createMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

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
        setIsMobileNavOpen(false);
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

  const topNavItems: TopNavItem[] = [
    { label: "Home", href: "/" },
    { label: "Shorts", href: "/shorts" },
    { label: "Subscriptions", href: "/feed/subscriptions" },
    { label: "Trending", href: "/trending" },
    { label: "Forum", href: "/news", hasExternal: true },
    ...(localIsZero ? [{ label: "Shop", href: "/shop" }] : []),
  ];

  const isNavActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  };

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
        className="pointer-events-none absolute inset-0 -z-10 bg-[#0d0d0d]/95 backdrop-blur-md"
      />

      <div className="mx-auto flex h-14 w-full max-w-[1380px] items-center justify-between gap-4 px-4 md:px-6">
        {/* Left: Logo + Horizontal Navigation Links */}
        <div className="flex items-center gap-5 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (onToggleSidebar) {
                setIsMobileNavOpen((prev) => !prev);
              } else {
                setIsMobileNavOpen((prev) => !prev);
              }
            }}
            className="md:hidden rounded-[4px] p-1.5 text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            aria-label="Toggle menu"
          >
            {isMobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link
            href="/"
            className="entropy-logo-link flex items-center flex-shrink-0 group"
            title="Entropy"
          >
            <img
              src={christmasMode ? "/christmas-entropy.png" : "/entropy-icon.png"}
              alt="Entropy"
              className={`object-contain group-hover:scale-105 transition-transform ${
                christmasMode ? "h-11 w-11" : "h-8 w-8"
              }`}
            />
          </Link>

          <nav className="hidden md:flex items-center gap-5">
            {topNavItems.map((item) => {
              const active = isNavActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1 text-[13.5px] whitespace-nowrap transition-colors select-none ${
                    active
                      ? "text-white font-semibold"
                      : "text-zinc-400 hover:text-white font-medium"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.hasExternal && (
                    <ExternalLink className="h-3 w-3 opacity-60" strokeWidth={1.9} />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Center: Clean Search Bar */}
        <form
          onSubmit={handleSearch}
          className="flex-1 max-w-[360px] mx-2"
        >
          <div ref={searchContainerRef} className="relative w-full">
            <div className="relative flex w-full items-center rounded-[6px] bg-[#161616] hover:bg-[#1b1b1b] focus-within:bg-[#1e1e1e] transition-colors">
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search Entropy"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                className="w-full bg-transparent pl-3.5 pr-9 py-2 text-[13px] text-[#f1f1f1] placeholder-zinc-500 outline-none border-none focus:ring-0"
              />
              <button
                type="submit"
                className="absolute right-2.5 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
                title="Search"
                aria-label="Search"
              >
                <Search className="h-4 w-4" />
              </button>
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

        {/* Right: Create, Christmas Toggle, Notifications, Profile */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          {/* Create Button with Menu */}
          <div className="relative" ref={createMenuRef}>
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
            className={`hidden sm:inline-flex items-center justify-center rounded-[4px] p-2 transition-colors cursor-pointer ${
              christmasMode
                ? "text-sky-300 bg-white/[0.08] hover:bg-white/[0.14]"
                : "text-zinc-400 hover:text-white hover:bg-white/[0.06]"
            }`}
            title={christmasMode ? "Christmas Mode: ON" : "Christmas Mode: OFF"}
            aria-label="Toggle Christmas Mode"
          >
            <Snowflake className="h-4 w-4" />
          </button>

          {/* Notifications Bell */}
          <div className="relative" ref={notificationsRef}>
            <button
              type="button"
              onClick={handleNotificationsClick}
              onMouseDown={(e) => e.stopPropagation()}
              className={`relative rounded-[4px] p-2 transition-colors cursor-pointer ${
                isNotificationsOpen
                  ? "bg-white/[0.12] text-white"
                  : "hover:bg-white/[0.06] text-zinc-300 hover:text-white"
              }`}
              title="Notifications"
              aria-label="Notifications"
              aria-expanded={isNotificationsOpen}
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-[4px] bg-white text-[10px] font-bold text-black shadow-sm tabular-nums animate-in zoom-in-75 duration-200">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            <NotificationDropdown
              isOpen={isNotificationsOpen}
              onClose={() => setIsNotificationsOpen(false)}
            />
          </div>

          {user ? (
            /* Logged In User Trigger (Avatar + Name) & Dropdown */
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={handleUserClick}
                onMouseDown={(e) => e.stopPropagation()}
                className={`relative flex items-center gap-2 rounded-[4px] px-1.5 py-1 transition-colors cursor-pointer border-0 outline-none group ${
                  isUserMenuOpen ? "bg-white/[0.08]" : "hover:bg-white/[0.06]"
                }`}
                title={user.name || "User"}
                aria-label="Account menu"
                aria-expanded={isUserMenuOpen}
              >
                <div className={`relative flex-shrink-0 ${user.avatarDecoration ? "mx-1" : ""}`}>
                  <div className="h-7 w-7 rounded-full overflow-hidden flex items-center justify-center bg-[#181818]">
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
                </div>
                <span
                  className={`hidden sm:inline max-w-[110px] truncate text-[13px] font-semibold ${getNameColorClass(
                    user.nameColor,
                    "text-white"
                  )}`}
                >
                  {user.name || "User"}
                </span>
              </button>

              {isUserMenuOpen && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-56 rounded-[4px] bg-[#111111] shadow-2xl z-50 select-none text-white overflow-hidden"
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

                  {/* Personal Library & Account Links */}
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
                      href="/feed/history"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                    >
                      <History className="h-3.5 w-3.5 text-zinc-200" />
                      <span>History</span>
                    </Link>

                    <Link
                      href="/feed/playlists"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                    >
                      <ListVideo className="h-3.5 w-3.5 text-zinc-200" />
                      <span>Playlists</span>
                    </Link>

                    <Link
                      href="/playlist?list=WL"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                    >
                      <Clock className="h-3.5 w-3.5 text-zinc-200" />
                      <span>Watch Later</span>
                    </Link>

                    <Link
                      href="/playlist?list=LL"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                    >
                      <ThumbsUp className="h-3.5 w-3.5 text-zinc-200" />
                      <span>Liked videos</span>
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
                      href="/settings"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                    >
                      <Settings className="h-3.5 w-3.5 text-zinc-200" />
                      <span>Settings</span>
                    </Link>

                    {localIsZero && (
                      <Link
                        href="/news?tab=users"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold text-white hover:bg-[#1c1c1c] transition-colors"
                      >
                        <Shield className="h-3.5 w-3.5 text-zinc-200" />
                        <span>Users Panel</span>
                      </Link>
                    )}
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
            /* Sign In Button */
            <button
              type="button"
              onClick={openAuthModal}
              className="flex items-center gap-2 rounded-[4px] bg-[#1b1b1b] hover:bg-[#272727] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer border-0"
            >
              <User className="h-4 w-4" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isMobileNavOpen && (
        <div className="md:hidden bg-[#0d0d0d] border-b border-white/[0.06] px-4 py-3 space-y-1 animate-in fade-in slide-in-from-top-1 duration-150">
          {topNavItems.map((item) => {
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileNavOpen(false)}
                className={`flex items-center justify-between px-3 py-2 rounded-[4px] text-sm transition-colors ${
                  active
                    ? "bg-[#1c1c1c] text-white font-semibold"
                    : "text-zinc-400 hover:text-white hover:bg-[#161616]"
                }`}
              >
                <span>{item.label}</span>
                {item.hasExternal && <ExternalLink className="h-3.5 w-3.5 opacity-60" />}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setChristmasMode(!christmasMode)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-[4px] text-sm text-zinc-400 hover:text-white hover:bg-[#161616] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Snowflake className="h-4 w-4" />
              <span>Christmas Mode</span>
            </span>
            <span className="text-xs font-semibold text-zinc-300">
              {christmasMode ? "ON" : "OFF"}
            </span>
          </button>
        </div>
      )}
    </header>
  );
}
