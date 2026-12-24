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
import AvatarDecorationOverlay from "@/components/common/AvatarDecorationOverlay";
import { getNameColorClass } from "@/lib/name-colors";
import { useNotifications } from "@/context/NotificationContext";
import NotificationDropdown from "./NotificationDropdown";
import { getAllCombinedVideos, isShortVideo } from "@/lib/video-storage";
import { useChristmasMode } from "@/lib/christmas-mode";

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
  const [christmasMode] = useChristmasMode();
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
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, []);

  useEffect(() => {
    const syncSidebar = () => {
      setSidebarExpanded(document.documentElement.dataset.sidebarExpanded === "true");
    };
    syncSidebar();
    window.addEventListener("entropy_sidebar_layout", syncSidebar);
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
    <header className="sticky top-0 z-40 flex h-14 w-full items-center justify-between px-4 md:pl-[calc(var(--sidebar-width,17.5rem)+1rem)] text-foreground font-taskbar">
      {/* Smoothly fading top backdrop so there is no hard horizontal seam */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-14 -z-10 bg-[#0a0a0a]/95 backdrop-blur-md"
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
        <Link href="/" className={`flex items-center group ${christmasMode ? "-ml-1.5 gap-0" : "gap-2"}`}>
          <img
            src={christmasMode ? "/christmas-entropy.png" : "/entropy-icon.png"}
            alt="Entropy"
            className={`object-contain group-hover:scale-105 transition-transform ${
              christmasMode ? "h-12 w-12" : "h-8 w-8"
            }`}
          />
          <span className={`font-bold text-[17px] tracking-tight text-white hidden sm:inline ${christmasMode ? "-ml-1.5" : ""}`}>
            Entropy
          </span>
        </Link>
      </div>
      {/* Center: Search Bar (anchored stably so it never jumps across tabs) */}
      <form
        onSubmit={handleSearch}
        className="flex flex-1 md:flex-none md:absolute md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-[440px] items-center justify-center px-4 md:px-0"
      >
        <div ref={searchContainerRef} className="relative w-full max-w-[440px]">
          <div className="relative flex w-full items-center rounded-lg bg-[#141414] hover:bg-[#181818] focus-within:bg-[#1a1a1a] transition-colors overflow-hidden">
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
              className="w-full bg-transparent px-3.5 py-1.5 text-[13px] text-[#f1f1f1] placeholder-[#777777] outline-none border-none focus:ring-0"
            />
            {!searchQuery && (
              <kbd className="pointer-events-none mr-2 hidden sm:inline-flex items-center justify-center rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-mono text-zinc-500">
                /
              </kbd>
            )}
            <button
              type="submit"
              className="flex h-8 w-11 items-center justify-center bg-[#1c1c1c] hover:bg-[#262626] text-zinc-300 hover:text-white transition-colors cursor-pointer"
              title="Search"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>

          {searchSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 rounded-lg bg-[#0c0c0c] border border-white/[0.08] p-1.5 shadow-2xl z-50 overflow-hidden space-y-1">
              {searchSuggestions.map((v) => {
                const href = isShortVideo(v) ? `/shorts?id=${v.id}` : `/watch?v=${v.id}`;
                return (
                  <Link
                    key={v.id}
                    href={href}
                    onClick={() => setSearchFocused(false)}
                    className="flex items-center gap-3 px-2.5 py-1.5 rounded-md hover:bg-white/[0.08] transition-colors"
                  >
                    <div className="relative h-8 w-14 flex-shrink-0 overflow-hidden rounded-md bg-[#161616] border border-white/[0.06]">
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
                      <span className="truncate text-[13px] font-medium text-[#f1f1f1]">{v.title}</span>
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

        <button
          type="button"
          className="ml-2 hidden sm:flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/[0.08] text-zinc-300 hover:text-white transition-colors cursor-pointer"
          title="Search with your voice"
        >
          <Mic className="h-3.5 w-3.5" />
        </button>
      </form>

      {/* Right: Actions & User Login / Account */}
      <div className="flex items-center gap-2 sm:gap-3 ml-auto">
        {/* Create Button with Menu */}
        <div className="relative" ref={createMenuRef}>
          <button
            type="button"
            onClick={handleCreateClick}
            className="flex items-center gap-1.5 rounded-lg bg-[#272727] hover:bg-[#3f3f3f] px-3.5 py-1.5 text-xs font-semibold text-[#f1f1f1] transition-colors cursor-pointer"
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
            className={`relative rounded-lg p-2 transition-colors cursor-pointer ${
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
              className={`relative flex items-center justify-center p-1 rounded-full transition-all duration-200 cursor-pointer border-none outline-none group ${
                user.avatarDecoration ? "mx-1.5" : ""
              } ${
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
              <AvatarDecorationOverlay decorationId={user.avatarDecoration} />
            </button>

            {isUserMenuOpen && (
              <div
                className="absolute right-0 top-full mt-1.5 w-52 rounded-[4px] bg-[#111111] border border-white/[0.1] shadow-2xl z-50 select-none text-white overflow-hidden"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Profile header */}
                <div className="p-1 border-b border-white/[0.08]">
                  <Link
                    href={`/profile/@${user.handle || "user"}`}
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-none hover:bg-[#1c1c1c] hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)] transition-colors cursor-pointer group"
                  >
                    <div className="h-8 w-8 rounded-full overflow-hidden bg-[#181818] text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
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
                    <div className="min-w-0 leading-tight">
                      <p className={`text-xs font-bold truncate ${getNameColorClass(user.nameColor, "text-white")}`}>{user.name || "User"}</p>
                      <p className={`text-[11px] truncate ${getNameColorClass(user.nameColor, "text-zinc-400")}`}>@{user.handle || "user"}</p>
                    </div>
                  </Link>
                </div>

                <div className="p-1">
                  <Link
                    href={`/profile/@${user.handle || "user"}`}
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-none text-[13px] font-semibold text-white hover:bg-[#1c1c1c] hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)] transition-colors"
                  >
                    <User className="h-3.5 w-3.5 text-zinc-200" />
                    <span>Profile</span>
                  </Link>

                  <Link
                    href="/settings"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-none text-[13px] font-semibold text-white hover:bg-[#1c1c1c] hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)] transition-colors"
                  >
                    <Settings className="h-3.5 w-3.5 text-zinc-200" />
                    <span>Settings</span>
                  </Link>
                </div>

                <div className="border-t border-white/[0.08] p-1">
                  <Link
                    href="/studio"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-none text-[13px] font-semibold text-white hover:bg-[#1c1c1c] hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)] transition-colors"
                  >
                    <Tv className="h-3.5 w-3.5 text-zinc-200" />
                    <span>Entropy Studio</span>
                  </Link>

                  <Link
                    href="/notifications"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-none text-[13px] font-semibold text-white hover:bg-[#1c1c1c] hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)] transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <Bell className="h-3.5 w-3.5 text-zinc-200" />
                      <span>Notifications</span>
                    </div>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-white text-black px-1.5 py-0.2 text-[10px] font-bold">
                        {unreadCount}
                      </span>
                    )}
                  </Link>
                </div>

                <div className="border-t border-white/[0.08] p-1">
                  <button
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-none text-[13px] font-semibold text-red-400 hover:text-white hover:bg-[#ef4e4e] transition-all duration-150 text-left cursor-pointer border-0"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Log Out</span>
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
