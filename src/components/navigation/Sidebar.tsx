"use client";

import React, { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Home,
  Flame,
  PlaySquare,
  Bell,
  History,
  ListVideo,
  User,
  Video,
  Clock,
  ThumbsUp,
  Compass,
  Newspaper,
  Pencil,
  Settings,
  Shield,
  PanelLeft,
  ExternalLink,
  ChevronRight,
  Snowflake,
  ShoppingBag,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import SnowOverlay from "@/components/ambient/SnowOverlay";
import { useChristmasMode } from "@/lib/christmas-mode";
import AvatarDecorationOverlay from "@/components/common/AvatarDecorationOverlay";
import { getNameColorClass } from "@/lib/name-colors";

interface SidebarProps {
  collapsed?: boolean;
  drawer?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
}

interface SidebarContentProps extends SidebarProps {
  searchParams: ReturnType<typeof useSearchParams> | null;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: string | number;
  badgeTone?: "count" | "tag";
  hasExternal?: boolean;
}

interface NavSection {
  title?: string;
  href?: string;
  items: NavItem[];
}

function SidebarContent({
  collapsed = false,
  drawer = false,
  isOpen = false,
  onClose,
  searchParams,
}: SidebarContentProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const [christmasMode, setChristmasMode] = useChristmasMode();

  const [isCollapsed, setIsCollapsed] = useState(collapsed);

  useEffect(() => {
    setIsCollapsed(collapsed);
  }, [collapsed]);

  useEffect(() => {
    if (drawer) return;
    const width = isCollapsed ? "4rem" : "15.25rem";
    const expanded = isCollapsed ? "false" : "true";
    document.documentElement.style.setProperty("--sidebar-width", width);
    document.documentElement.dataset.sidebarExpanded = expanded;
    window.dispatchEvent(new Event("entropy_sidebar_layout"));
    return () => {
      document.documentElement.style.setProperty("--sidebar-width", "0px");
      document.documentElement.dataset.sidebarExpanded = "false";
      window.dispatchEvent(new Event("entropy_sidebar_layout"));
    };
  }, [isCollapsed, drawer]);

  const handleToggleCollapse = () => {
    if (drawer) {
      onClose?.();
      return;
    }
    setIsCollapsed((prev) => !prev);
    window.dispatchEvent(new Event("entropy_toggle_sidebar"));
  };

  const isItemActive = (href: string) => {
    if (href === "/") {
      return pathname === "/";
    }
    if (href.includes("?")) {
      const [targetPath, queryStr] = href.split("?");
      if (pathname !== targetPath) return false;
      const targetList = new URLSearchParams(queryStr).get("list");
      const currentList =
        searchParams?.get("list") ??
        (typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("list")
          : pathname === "/playlist"
          ? "WL"
          : null);
      if (targetList) {
        return Boolean(currentList === targetList);
      }
      const targetTab = new URLSearchParams(queryStr).get("tab");
      const currentTab =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("tab")
          : null;
      return Boolean(targetTab && currentTab === targetTab);
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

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
          return (
            h === "0" ||
            n === "0" ||
            dn === "0" ||
            id === "u-1792083556851" ||
            em.startsWith("0@")
          );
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

  const navSections: NavSection[] = [
    {
      items: [
        { label: "Home", href: "/", icon: Home },
        { label: "Shorts", href: "/shorts", icon: Flame },
        { label: "Subscriptions", href: "/feed/subscriptions", icon: PlaySquare },
        {
          label: "Notifications",
          href: "/notifications",
          icon: Bell,
          badge: unreadCount > 0 ? (unreadCount > 99 ? "99+" : unreadCount) : undefined,
          badgeTone: "count",
        },
      ],
    },
    {
      title: "You",
      href: "/profile",
      items: [
        { label: "Profile", href: "/profile", icon: User },
        { label: "History", href: "/feed/history", icon: History },
        { label: "Playlists", href: "/feed/playlists", icon: ListVideo },
        { label: "Your videos", href: "/studio/videos", icon: Video },
        { label: "Create", href: "/studio/upload", icon: Pencil },
        { label: "Watch Later", href: "/playlist?list=WL", icon: Clock },
        { label: "Liked videos", href: "/playlist?list=LL", icon: ThumbsUp },
      ],
    },
    {
      title: "Explore",
      items: [
        { label: "Trending", href: "/trending", icon: Compass },
        ...(localIsZero
          ? [{ label: "Shop", href: "/shop", icon: ShoppingBag, badge: "Beta", badgeTone: "tag" as const }]
          : []),
        { label: "News", href: "/news", icon: Newspaper, hasExternal: true },
      ],
    },
    {
      title: localIsZero ? "Manage" : undefined,
      items: [
        ...(localIsZero
          ? [{ label: "Users Panel", href: "/news?tab=users", icon: Shield, badge: "Admin", badgeTone: "tag" as const }]
          : []),
        { label: "Settings", href: "/settings", icon: Settings },
      ],
    },
  ];

  const renderItem = (item: NavItem, isDrawerMode = false) => {
    const isActive = isItemActive(item.href);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={isDrawerMode ? onClose : undefined}
        className={cn(
          "group relative flex items-center justify-between px-2.5 py-[7px] rounded-[4px] text-[13px] transition-colors duration-150 select-none",
          isActive
            ? "bg-[#1c1c1c] text-white font-semibold"
            : "text-zinc-400 hover:text-zinc-100 hover:bg-[#171717] font-medium"
        )}
      >
        {/* Crisp left accent bar on active item */}
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[2.5px] rounded-r-full bg-white"
          />
        )}

        <div className="flex items-center gap-3 min-w-0">
          <Icon
            className={cn(
              "h-[17px] w-[17px] flex-shrink-0 transition-colors",
              isActive ? "text-white" : "text-zinc-500 group-hover:text-zinc-200"
            )}
            strokeWidth={isActive ? 2.15 : 1.75}
          />
          <span className="truncate">{item.label}</span>
        </div>

        {item.badge !== undefined && (
          <span
            className={cn(
              "ml-auto flex-shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-[4px] leading-tight tabular-nums",
              item.badgeTone === "tag"
                ? "bg-white/[0.08] text-zinc-300 font-semibold"
                : "bg-white text-black min-w-[18px] text-center"
            )}
          >
            {item.badge}
          </span>
        )}

        {item.hasExternal && (
          <ExternalLink
            className="ml-auto h-3 w-3 text-zinc-600 group-hover:text-zinc-300 transition-colors flex-shrink-0"
            strokeWidth={1.8}
          />
        )}
      </Link>
    );
  };

  const renderFooterDock = (isDrawerMode = false) => (
    <div className="mt-auto pt-4 space-y-1.5">
      <button
        type="button"
        onClick={() => setChristmasMode(!christmasMode)}
        className={cn(
          "w-full flex items-center justify-between px-2.5 py-2 rounded-[4px] text-[12.5px] font-medium transition-colors cursor-pointer",
          christmasMode
            ? "bg-sky-500/10 text-sky-100 hover:bg-sky-500/15"
            : "text-zinc-400 hover:text-zinc-100 hover:bg-[#171717]"
        )}
        title={christmasMode ? "Switch to standard mode" : "Switch to Christmas mode"}
      >
        <span className="flex items-center gap-2.5">
          <Snowflake
            className={cn(
              "h-4 w-4 transition-colors",
              christmasMode ? "text-sky-300" : "text-zinc-500"
            )}
            strokeWidth={1.8}
          />
          <span>{christmasMode ? "Christmas Mode" : "Standard Mode"}</span>
        </span>
        <span
          className={cn(
            "text-[10px] font-bold px-1.5 py-0.5 rounded-[3px] tracking-wide",
            christmasMode
              ? "bg-sky-400/20 text-sky-200"
              : "bg-white/[0.06] text-zinc-500"
          )}
        >
          {christmasMode ? "ON" : "OFF"}
        </span>
      </button>

      {user && (
        <div className="flex items-center gap-1 pt-1">
          <Link
            href={`/profile/@${user.handle || "user"}`}
            onClick={isDrawerMode ? onClose : undefined}
            className="flex items-center gap-2.5 flex-1 min-w-0 px-2 py-1.5 rounded-[4px] hover:bg-[#171717] transition-colors group"
          >
            <div className="relative flex-shrink-0">
              <div className="h-7 w-7 rounded-full overflow-hidden bg-[#181818]">
                {user.avatarUrl &&
                (user.avatarUrl.startsWith("data:video/") ||
                  /\.(mp4|webm|mov)(\?|$)/i.test(user.avatarUrl)) ? (
                  <video
                    src={user.avatarUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={user.avatarUrl || "/default-avatar.png"}
                    alt={user.name || "User"}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                    }}
                  />
                )}
              </div>
              <AvatarDecorationOverlay decorationId={user.avatarDecoration} />
            </div>
            <div className="min-w-0 leading-tight">
              <p
                className={cn(
                  "text-[12.5px] font-semibold truncate",
                  getNameColorClass(user.nameColor, "text-white")
                )}
              >
                {user.name || "User"}
              </p>
              <p className="text-[11px] text-zinc-500 truncate">
                @{user.handle || "user"}
              </p>
            </div>
          </Link>
        </div>
      )}
    </div>
  );

  const renderSections = (isDrawerMode = false) => (
    <div className="space-y-4">
      {navSections.map((section, sIndex) => {
        if (section.items.length === 0) return null;
        return (
          <div key={sIndex} className="space-y-0.5">
            {section.title && (
              <div className="px-2.5 pt-1 pb-1">
                {section.href ? (
                  <Link
                    href={section.href}
                    onClick={isDrawerMode ? onClose : undefined}
                    className="group inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-500 hover:text-zinc-200 transition-colors select-none"
                  >
                    <span>{section.title}</span>
                    <ChevronRight
                      className="h-3 w-3 text-zinc-600 group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-all"
                      strokeWidth={2.2}
                    />
                  </Link>
                ) : (
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-500 select-none">
                    {section.title}
                  </span>
                )}
              </div>
            )}
            {section.items.map((item) => renderItem(item, isDrawerMode))}
          </div>
        );
      })}
    </div>
  );

  // Drawer (Mobile / Overlay)
  if (drawer) {
    if (!isOpen) return null;
    return (
      <div className="fixed inset-0 z-50 flex">
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity duration-200 cursor-pointer"
          onClick={onClose}
        />

        <aside className="relative flex h-full w-[15.25rem] flex-col bg-[#0f0f0f] text-[#ebebeb] z-50 overflow-y-auto px-3 py-3 shadow-2xl animate-in slide-in-from-left duration-200 select-none scrollbar-none font-sidebar">
          {christmasMode && (
            <SnowOverlay className="pointer-events-none fixed left-0 top-0 h-screen w-[15.25rem] z-10 select-none" />
          )}

          {/* Brand + Close */}
          <div className="flex items-center justify-between px-2 pt-0.5 pb-4">
            <Link
              href="/"
              onClick={onClose}
              className={cn(
                "entropy-logo-link flex items-center group",
                christmasMode ? "-ml-1 gap-0" : "gap-2.5"
              )}
            >
              <img
                src={christmasMode ? "/christmas-entropy.png" : "/entropy-icon.png"}
                alt="Entropy"
                className={cn(
                  "object-contain group-hover:scale-105 transition-transform",
                  christmasMode ? "h-12 w-12" : "h-7 w-7"
                )}
              />
              <span
                className={cn(
                  "font-bold text-[16.5px] tracking-tight text-white",
                  christmasMode && "-ml-1.5"
                )}
              >
                Entropy
              </span>
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="text-zinc-400 hover:text-white p-1.5 rounded-[4px] hover:bg-white/[0.06] transition-colors cursor-pointer"
              title="Close sidebar"
              aria-label="Close sidebar"
            >
              <PanelLeft className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>

          {renderSections(true)}
          {renderFooterDock(true)}
        </aside>
      </div>
    );
  }

  // Collapsed Sidebar (Compact Icon Rail)
  if (isCollapsed) {
    return (
      <>
        <div className="hidden md:block flex-shrink-0 w-16" aria-hidden="true" />
        <aside className="fixed left-0 top-0 bottom-0 z-50 hidden md:flex h-screen w-16 flex-col items-center py-3 bg-[#0f0f0f] text-[#ebebeb] select-none scrollbar-none overflow-y-auto font-sidebar">
          {christmasMode && (
            <SnowOverlay className="pointer-events-none fixed left-0 top-0 h-screen w-16 z-10 select-none" />
          )}

          <button
            type="button"
            onClick={handleToggleCollapse}
            className="mb-2 flex h-10 w-10 items-center justify-center rounded-[4px] hover:bg-white/[0.06] transition-colors cursor-pointer"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <img
              src={christmasMode ? "/christmas-entropy.png" : "/entropy-icon.png"}
              alt="Expand sidebar"
              className={
                christmasMode
                  ? "h-10 w-10 scale-115 object-contain"
                  : "h-7 w-7 object-contain"
              }
            />
          </button>

          <button
            type="button"
            onClick={handleToggleCollapse}
            className="text-zinc-500 hover:text-white p-2 rounded-[4px] hover:bg-white/[0.06] mb-3 transition-colors cursor-pointer"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeft className="h-4 w-4" strokeWidth={1.8} />
          </button>

          <div className="flex flex-col items-center gap-3 w-full px-2">
            {navSections.map((section, sIndex) => {
              if (section.items.length === 0) return null;
              return (
                <div key={sIndex} className="flex flex-col items-center gap-0.5 w-full">
                  {section.items.map((item) => {
                    const isActive = isItemActive(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "relative flex items-center justify-center w-10 h-9 rounded-[4px] transition-colors duration-150",
                          isActive
                            ? "bg-[#1c1c1c] text-white"
                            : "text-zinc-500 hover:text-zinc-100 hover:bg-[#171717]"
                        )}
                        title={item.label}
                      >
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[2.5px] rounded-r-full bg-white"
                          />
                        )}
                        <Icon
                          className="h-[17px] w-[17px]"
                          strokeWidth={isActive ? 2.15 : 1.75}
                        />
                        {item.badge !== undefined && item.badgeTone !== "tag" && (
                          <span className="absolute top-1.5 right-2 h-1.5 w-1.5 rounded-full bg-white ring-2 ring-[#0f0f0f]" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>

          <div className="mt-auto pt-3">
            <button
              type="button"
              onClick={() => setChristmasMode(!christmasMode)}
              className={cn(
                "flex items-center justify-center w-10 h-9 rounded-[4px] transition-colors cursor-pointer",
                christmasMode
                  ? "bg-sky-500/15 text-sky-300 hover:bg-sky-500/20"
                  : "text-zinc-500 hover:text-zinc-100 hover:bg-[#171717]"
              )}
              title={christmasMode ? "Christmas Mode: ON" : "Christmas Mode: OFF"}
              aria-label="Toggle Christmas Mode"
            >
              <Snowflake className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>
        </aside>
      </>
    );
  }

  // Full Expanded Sidebar (15.25rem / 244px)
  return (
    <>
      <div className="hidden md:block flex-shrink-0 w-[15.25rem]" aria-hidden="true" />
      <aside className="fixed left-0 top-0 bottom-0 z-50 hidden md:flex h-screen w-[15.25rem] flex-col overflow-y-auto px-3 py-3 bg-[#0f0f0f] text-[#ebebeb] select-none scrollbar-none font-sidebar">
        {christmasMode && (
          <SnowOverlay className="pointer-events-none fixed left-0 top-0 h-screen w-[15.25rem] z-10 select-none" />
        )}

        {/* Top Header: Brand Logo + Collapse Button */}
        <div
          className={cn(
            "flex items-center justify-between pt-0.5 pb-4",
            christmasMode ? "pl-0.5 pr-1.5" : "px-2"
          )}
        >
          <Link
            href="/"
            className={cn(
              "entropy-logo-link flex items-center group",
              christmasMode ? "-ml-1 gap-0" : "gap-2.5"
            )}
          >
            <img
              src={christmasMode ? "/christmas-entropy.png" : "/entropy-icon.png"}
              alt="Entropy"
              className={cn(
                "object-contain group-hover:scale-105 transition-transform",
                christmasMode ? "h-13 w-13" : "h-7 w-7"
              )}
            />
            <span
              className={cn(
                "font-bold text-[17px] tracking-tight text-white",
                christmasMode && "-ml-1.5"
              )}
            >
              Entropy
            </span>
          </Link>
          <button
            type="button"
            onClick={handleToggleCollapse}
            className="text-zinc-500 hover:text-white p-1.5 rounded-[4px] hover:bg-white/[0.06] transition-colors cursor-pointer"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeft className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        {renderSections(false)}
        {renderFooterDock(false)}
      </aside>
    </>
  );
}

function SidebarWithParams(props: SidebarProps) {
  const searchParams = useSearchParams();
  return <SidebarContent {...props} searchParams={searchParams} />;
}

export default function Sidebar(props: SidebarProps) {
  return (
    <Suspense fallback={<SidebarContent {...props} searchParams={null} />}>
      <SidebarWithParams {...props} />
    </Suspense>
  );
}
