"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  Mic,
  Bell,
  User,
  LogOut,
  Tv,
  Settings,
  UploadCloud,
  Radio,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import AvatarDecorationOverlay from "@/components/common/AvatarDecorationOverlay";
import { getNameColorClass } from "@/lib/name-colors";
import { useNotifications } from "@/context/NotificationContext";
import NotificationDropdown from "./NotificationDropdown";
import Sidebar from "./Sidebar";
import { getAllCombinedVideos, isShortVideo } from "@/lib/video-storage";
import { useChristmasMode } from "@/lib/christmas-mode";

interface NavbarProps {
  onToggleSidebar?: () => void;
}

const SUB_NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "Shorts", href: "/shorts" },
  { label: "Subscriptions", href: "/feed/subscriptions" },
  { label: "History", href: "/feed/history" },
  { label: "Explore", href: "/trending" },
  { label: "Create", href: "/studio/upload", isCreate: true },
];

export default function Navbar({ onToggleSidebar }: NavbarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const { user, openAuthModal, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const [christmasMode] = useChristmasMode();
  const router = useRouter();
  const pathname = usePathname();

  const userMenuRef = useRef<HTMLDivElement>(null);
  const createMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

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
        setIsDrawerOpen(false);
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

  const isNavActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  };

  const handleDrawerToggle = () => {
    setIsDrawerOpen((prev) => !prev);
    onToggleSidebar?.();
  };

  const handleCreateClick = (e: React.MouseEvent) => {
    e.preventDefault();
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
    <>
      <header className="sticky top-0 z-40 w-full text-foreground font-taskbar">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[#0a0a0a]/95 backdrop-blur-md"
        />

        {/* Row 1: Top Utility Bar */}
        <div className="flex h-14 w-full items-center justify-between gap-4 px-4 md:px-6 border-b border-white/[0.07]">
          {/* Left: Minimal 2-Line Menu Toggle + Entropy Brand */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={handleDrawerToggle}
              className="flex h-8 w-8 items-center justify-center rounded-[4px] text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              aria-label="Open navigation menu"
              title="Menu"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2 5.25H14"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
                <path
                  d="M2 10.75H10"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            </button>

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

          {/* Right: Search Bar + Mic + Notifications + Account */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-1 justify-end min-w-0">
            {/* Search Input */}
            <form
              onSubmit={handleSearch}
              className="flex-1 max-w-[380px] min-w-[140px]"
            >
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

        {/* Row 2: Horizontal Navigation Tab Strip (Chrome-style active tab with concave scoops) */}
        <nav
          aria-label="Primary navigation"
          className="flex h-11 w-full items-end gap-1 px-4 md:px-6 overflow-x-auto md:overflow-visible scrollbar-none border-b border-white/[0.06]"
        >
          {SUB_NAV_ITEMS.map((item) => {
            const active = item.isCreate
              ? isNavActive(item.href) || isCreateMenuOpen
              : isNavActive(item.href);

            const chromeScoops = active && (
              <>
                <svg
                  aria-hidden="true"
                  width="8"
                  height="8"
                  viewBox="0 0 8 8"
                  className="pointer-events-none absolute -left-[8px] bottom-0 text-[var(--tab-active-bg,#1c1c1c)]"
                >
                  <path d="M8 0v8H0a8 8 0 0 0 8-8Z" fill="currentColor" />
                </svg>
                <svg
                  aria-hidden="true"
                  width="8"
                  height="8"
                  viewBox="0 0 8 8"
                  className="pointer-events-none absolute -right-[8px] bottom-0 text-[var(--tab-active-bg,#1c1c1c)]"
                >
                  <path d="M0 0v8h8A8 8 0 0 1 0 0Z" fill="currentColor" />
                </svg>
              </>
            );

            const tabClasses = active
              ? "relative inline-flex items-center px-4 py-2 rounded-t-[10px] bg-[var(--tab-active-bg,#1c1c1c)] text-[13.5px] font-semibold text-white whitespace-nowrap select-none transition-colors -mb-px z-10"
              : "relative inline-flex items-center px-3.5 py-1.5 mb-1 rounded-[7px] text-[13.5px] font-medium text-zinc-400 hover:text-white hover:bg-white/[0.07] whitespace-nowrap select-none transition-colors";

            if (item.isCreate) {
              return (
                <div key={item.href} className="relative flex-shrink-0" ref={createMenuRef}>
                  <button
                    type="button"
                    onClick={handleCreateClick}
                    onMouseDown={(e) => e.stopPropagation()}
                    className={`${tabClasses} cursor-pointer`}
                  >
                    {chromeScoops}
                    <span>{item.label}</span>
                  </button>

                  {user && isCreateMenuOpen && (
                    <div
                      className="absolute left-0 top-full mt-2 w-44 rounded-[4px] bg-[#111111] p-1.5 shadow-2xl z-50 animate-in fade-in slide-in-from-top-1 duration-150 select-none text-white flex flex-col gap-0.5"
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
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${tabClasses} flex-shrink-0`}
              >
                {chromeScoops}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Slide-over Navigation Drawer triggered by top-left menu button */}
      <Sidebar drawer isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
    </>
  );
}
