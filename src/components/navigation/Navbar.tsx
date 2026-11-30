"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Menu,
  Search,
  Mic,
  Video as VideoIcon,
  Bell,
  User,
  Play,
  LogOut,
  Tv,
  UploadCloud,
  Radio,
  Settings,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import NotificationDropdown from "./NotificationDropdown";
import { getAllCombinedVideos, isShortVideo } from "@/lib/video-storage";

interface NavbarProps {
  onToggleSidebar?: () => void;
}

export default function Navbar({ onToggleSidebar }: NavbarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const { user, openAuthModal, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const router = useRouter();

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

  return () => window.removeEventListener("keydown", handleGlobalKey);
  }, []);

  useEffect(() => {
    const syncSidebar = () => {
      setSidebarExpanded(document.documentElement.dataset.sidebarExpanded === "true");
    };
    syncSidebar();
    window.addEventListener("entropy_sidebar_layout", syncSidebar);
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

  return () => window.removeEventListener("entropy_sidebar_layout", syncSidebar);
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

  return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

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
    <header className="sticky top-0 z-40 flex h-14 w-full items-center justify-between px-4 md:pl-[calc(var(--sidebar-width,0px)+1rem)] text-foreground font-taskbar transition-[padding] duration-200">
      {/* Smoothly fading top backdrop so there is no hard horizontal seam */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-14 -z-10 bg-[#0f0f0f]/95 backdrop-blur-md"
      />
      {/* Left: Sidebar Toggle + Logo (hidden on md+ when full sidebar already shows brand) */}
      <div className={`flex items-center gap-3 ${sidebarExpanded ? "md:hidden" : ""}`}>
        <button
          type="button"
          onClick={onToggleSidebar}
          className="rounded-full p-2 hover:bg-white/[0.08] focus:outline-none transition-colors cursor-pointer"
          aria-label="Toggle menu"
        >
          <Menu className="h-5 w-5 text-zinc-300" />
        </button>
        <Link href="/" className="-ml-1.5 flex items-center gap-0 group">
          <img
            src="/christmas-entropy.png"
            alt="Entropy"
            className="h-12 w-12 object-contain group-hover:scale-105 transition-transform"
          />
          <span className="-ml-1.5 font-bold text-[17px] tracking-tight text-white hidden sm:inline">
            Entropy
          </span>
        </Link>
      </div>
      {sidebarExpanded && <div className="hidden md:block w-24 flex-shrink-0" aria-hidden="true" />}

      {/* Center: Search Bar (Subtle Outline) */}
      <form onSubmit={handleSearch} className="flex max-w-[540px] flex-1 items-center justify-center px-4">
        <div ref={searchContainerRef} className="relative w-full max-w-[440px]">
          <div className="relative flex w-full items-center rounded-full bg-[#121212] border border-[#303030] hover:border-[#444444] focus-within:border-[#3ea6ff]/70 transition-all overflow-hidden">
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
              className="w-full bg-transparent px-3.5 py-1 text-[13px] text-[#f1f1f1] placeholder-[#888888] outline-none border-none focus:ring-0"
            />
            {!searchQuery && (
              <kbd className="pointer-events-none mr-2 hidden sm:inline-flex items-center justify-center rounded border border-[#383838] bg-[#1a1a1a] px-1.5 py-0.5 text-[10px] font-mono text-[#888888]">
                /
              </kbd>
            )}
            <button
              type="submit"
              className="flex h-8 w-12 items-center justify-center bg-[#222222] hover:bg-[#303030] text-[#f1f1f1] border-l border-[#303030] transition-colors cursor-pointer"
              title="Search"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>

          {searchSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 rounded-2xl bg-[#212121] border border-white/[0.08] py-1.5 shadow-2xl z-50 overflow-hidden">
              {searchSuggestions.map((v) => {
                const href = isShortVideo(v) ? `/shorts?id=${v.id}` : `/watch?v=${v.id}`;
                return (
                  <Link
                    key={v.id}
                    href={href}
                    onClick={() => setSearchFocused(false)}
                    className="flex items-center gap-3 px-3.5 py-2 hover:bg-[#303030] transition-colors"
                  >
                    <Search className="h-3.5 w-3.5 text-[#aaaaaa] flex-shrink-0" />
                    <span className="truncate text-[13px] text-[#f1f1f1] flex-1">{v.title}</span>
                    {v.channel?.displayName && (
                      <span className="text-[11px] text-[#888888] flex-shrink-0 truncate max-w-[110px]">
                        {v.channel.displayName}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          className="ml-2.5 hidden sm:flex h-8 w-8 items-center justify-center rounded-full bg-[#272727] hover:bg-[#3f3f3f] text-[#f1f1f1] transition-colors cursor-pointer"
          title="Search with your voice"
        >
          <Mic className="h-3.5 w-3.5" />
        </button>
      </form>

      {/* Right: Actions & User Login / Account */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Create Button with Menu */}
        <div className="relative" ref={createMenuRef}>
          <button
            type="button"
            onClick={handleCreateClick}
            className="flex items-center gap-1.5 rounded-full bg-[#272727] hover:bg-[#3f3f3f] px-3.5 py-1.5 text-xs font-semibold text-[#f1f1f1] transition-colors cursor-pointer"
          >
            <VideoIcon className="h-4 w-4 text-[#f1f1f1]" />
            <span className="hidden md:inline">Create</span>
          </button>

          {user && isCreateMenuOpen && (
            <div
              className="absolute right-0 top-full mt-2 w-48 rounded-2xl bg-[#141414] border border-white/[0.08] p-1.5 shadow-2xl z-50 animate-in fade-in slide-in-from-top-1 duration-150 select-none text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <Link
                href="/studio/upload"
                onClick={() => setIsCreateMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs text-zinc-200 hover:text-white hover:bg-[#222222] transition-colors"
              >
                <UploadCloud className="h-4 w-4 text-zinc-400" />
                <span>Upload video</span>
              </Link>
              <Link
                href="/studio/upload?mode=live"
                onClick={() => setIsCreateMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs text-zinc-200 hover:text-white hover:bg-[#222222] transition-colors"
              >
                <Radio className="h-4 w-4 text-zinc-400" />
                <span>Go live</span>
              </Link>
            </div>
          )}
        </div>

        {/* Notifications Tab / Dropdown */}
        <div className="relative" ref={notificationsRef}>
          <button
            type="button"
            onClick={handleNotificationsClick}
            onMouseDown={(e) => e.stopPropagation()}
            className={`relative rounded-full p-2 transition-colors cursor-pointer ${
              isNotificationsOpen
                ? "bg-white/[0.15] text-white"
                : "hover:bg-white/[0.08] text-zinc-300"
            }`}
            title="Notifications"
            aria-label="Notifications"
            aria-expanded={isNotificationsOpen}
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-white text-[10px] font-bold text-black shadow-sm animate-in zoom-in-75 duration-200">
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
          /* Logged In Account Button & Dropdown */
          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              onClick={handleUserClick}
              onMouseDown={(e) => e.stopPropagation()}
              className={`flex items-center justify-center p-1 rounded-full transition-all duration-200 cursor-pointer border-none outline-none group ${
                isUserMenuOpen
                  ? "bg-white/[0.12] ring-2 ring-white/20"
                  : "hover:bg-white/[0.08] hover:ring-2 hover:ring-white/10"
              }`}
              title={user.name || "User"}
              aria-label="Account menu"
              aria-expanded={isUserMenuOpen}
            >
              <div className="h-8 w-8 rounded-full overflow-hidden flex items-center justify-center group-hover:scale-105 transition-transform bg-[#181818]">
                {user.avatarUrl && (user.avatarUrl.startsWith("data:video/") || /\.(mp4|webm|mov)(\?|$)/i.test(user.avatarUrl)) ? (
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
            </button>

            {isUserMenuOpen && (
              <div
                className="absolute right-0 top-full mt-2 w-60 rounded-2xl bg-[#141414] p-2 shadow-2xl z-50 select-none text-white border border-white/[0.08]"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Profile header link (matches user screenshot) */}
                <Link
                  href={`/profile/@${user.handle || "user"}`}
                  onClick={() => setIsUserMenuOpen(false)}
                  className="flex items-center gap-3 p-2.5 pb-3 border-b border-white/[0.08] hover:bg-[#222222] rounded-xl transition-colors cursor-pointer group"
                >
                  <div className="h-10 w-10 rounded-full overflow-hidden bg-[#181818] text-white flex items-center justify-center text-sm font-bold flex-shrink-0 group-hover:scale-105 transition-transform">
                    {user.avatarUrl && (user.avatarUrl.startsWith("data:video/") || /\.(mp4|webm|mov)(\?|$)/i.test(user.avatarUrl)) ? (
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
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{user.name || "User"}</p>
                    <p className="text-[11px] text-zinc-400 truncate">@{user.handle || "user"}</p>
                    <p className="text-[11px] text-white font-medium hover:underline mt-0.5">
                      View your channel
                    </p>
                  </div>
                </Link>

                <div className="py-1.5 space-y-0.5">
                  <Link
                    href="/profile"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#222222] transition-colors"
                  >
                    <User className="h-4 w-4 text-zinc-400" />
                    <span>Your channel</span>
                  </Link>

                  <Link
                    href="/studio"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#222222] transition-colors"
                  >
                    <Tv className="h-4 w-4 text-zinc-400" />
                    <span>Entropy Studio</span>
                  </Link>

                  <Link
                    href="/notifications"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#222222] transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <Bell className="h-4 w-4 text-zinc-400" />
                      <span>Notifications</span>
                    </div>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-white text-black px-1.5 py-0.2 text-[10px] font-bold">
                        {unreadCount}
                      </span>
                    )}
                  </Link>

                  <Link
                    href="/settings"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#222222] transition-colors"
                  >
                    <Settings className="h-4 w-4 text-zinc-400" />
                    <span>Settings</span>
                  </Link>
                </div>

                <div className="pt-1 border-t border-zinc-800/80">
                  <button
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-red-400 hover:text-red-300 hover:bg-[#222222] transition-colors text-left cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Sign In Pill */
          <button
            type="button"
            onClick={openAuthModal}
            className="flex items-center gap-2 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white transition-all cursor-pointer hover:border-white/40"
          >
            <User className="h-4 w-4" />
            <span>Sign in</span>
          </button>
        )}
      </div>
    </header>
  );
}
