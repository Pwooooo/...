"use client";

import React, { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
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
  const router = useRouter();
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const [christmasMode, setChristmasMode] = useChristmasMode();

  const [isCollapsed, setIsCollapsed] = useState(collapsed);

  useEffect(() => {
    setIsCollapsed(collapsed);
  }, [collapsed]);

  useEffect(() => {
    if (drawer) return;
    const width = isCollapsed ? "4rem" : "17.5rem";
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
      const currentTab = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") : null;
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

  // YouTube-style section groupings (with headers, NO horizontal line dividers)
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
          ? [{ label: "Shop", href: "/shop", icon: ShoppingBag, badge: "Tester Only" }]
          : []),
        { label: "News", href: "/news", icon: Newspaper, hasExternal: true },
      ],
    },
    {
      title: localIsZero ? "Manage" : undefined,
      items: [
        ...(localIsZero
          ? [{ label: "Users Panel", href: "/news?tab=users", icon: Shield, badge: "Admin" }]
          : []),
        { label: "Settings", href: "/settings", icon: Settings },
      ],
    },
  ];

  // Render individual navigation item
  const getActiveIconClass = (label: string, isActive: boolean) => {
    if (!isActive) return "text-[#8c8c8c] group-hover:text-[#ebebeb]";
    switch (label) {
      case "Home":
        return "text-white fill-current [&>path:first-child]:stroke-[#181818] [&>path:first-child]:fill-[#181818]";
      case "Subscriptions":
        return "text-white fill-current [&>path]:fill-[#181818] [&>path]:stroke-[#181818]";
      case "Watch Later":
        return "text-white fill-current [&>polyline]:stroke-[#181818]";
      case "Trending":
        return "text-white fill-current [&>polygon]:fill-[#181818] [&>polygon]:stroke-[#181818]";
      case "Settings":
        return "text-white fill-current [&>circle]:fill-[#181818] [&>circle]:stroke-[#181818]";
      case "News":
        return "text-white fill-current [&>path:not(:first-child)]:stroke-[#181818] [&>rect]:fill-[#181818] [&>rect]:stroke-[#181818]";
      case "History":
      case "Playlists":
        return "text-white";
      default:
        return "text-white fill-current";
    }
  };

  const renderItem = (item: NavItem, isDrawerMode = false) => {
    const isActive = isItemActive(item.href);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={isDrawerMode ? onClose : undefined}
        className={cn(
          "group flex items-center justify-between px-3 py-[7px] rounded-[4px] text-[13.5px] font-medium transition-all duration-150 select-none",
          isActive
            ? "bg-[#181818] text-[#f0f0f0] font-semibold"
            : "text-[#8c8c8c] hover:text-[#ebebeb] hover:bg-[#181818]/60"
        )}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <Icon
            className={cn(
              "h-[18px] w-[18px] flex-shrink-0 transition-colors",
              getActiveIconClass(item.label, isActive)
            )}
            strokeWidth={isActive ? 2.1 : 1.8}
          />
          <span className="truncate">{item.label}</span>
        </div>
        {item.badge !== undefined && (
          <span className="ml-auto flex-shrink-0 bg-[#f1f1f1] text-[#0f0f0f] text-[11px] font-bold px-1.5 py-0.5 rounded-md min-w-[20px] text-center leading-tight shadow-sm">
            {item.badge}
          </span>
        )}
        {item.hasExternal && (
          <ExternalLink
            className="ml-auto h-3.5 w-3.5 text-zinc-500 group-hover:text-zinc-300 transition-colors flex-shrink-0"
            strokeWidth={1.8}
          />
        )}
      </Link>
    );
  };

  // Drawer (Mobile / Overlay)
  if (drawer) {
    if (!isOpen) return null;
    return (
      <div className="fixed inset-0 z-50 flex">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity duration-200 cursor-pointer"
          onClick={onClose}
        />

        {/* Slide-over Drawer */}
        <aside className="relative flex h-full w-[17.5rem] flex-col bg-[#111111] text-[#ebebeb] border-r border-white/[0.03] z-50 overflow-y-auto px-3.5 py-3 shadow-2xl animate-in slide-in-from-left duration-250 select-none scrollbar-none font-sidebar">
          {christmasMode && (
            <SnowOverlay className="pointer-events-none fixed left-0 top-0 h-screen w-[17.5rem] z-10 select-none" />
          )}
          {/* Header: Collapse Icon */}
          <div className="flex items-center justify-end px-2 pt-1 pb-3 mb-1">
            <button
              type="button"
              onClick={onClose}
              className="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer"
              title="Close sidebar"
              aria-label="Close sidebar"
            >
              <PanelLeft className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>

          {/* Navigation Sections (YouTube headers, NO line dividers) */}
          <div className="space-y-3">
            {navSections.map((section, sIndex) => {
              if (section.items.length === 0) return null;
              return (
                <div key={sIndex} className="space-y-0.5">
                  {section.title && (
                    <div className="px-3.5 pt-1 pb-1">
                      {section.href ? (
                        <Link
                          href={section.href}
                          onClick={onClose}
                          className="group inline-flex items-center gap-1.5 text-[14px] font-bold text-white hover:text-zinc-200 transition-colors select-none"
                        >
                          <span>{section.title}</span>
                          <ChevronRight
                            className="h-3.5 w-3.5 text-zinc-400 group-hover:text-white group-hover:translate-x-0.5 transition-all"
                            strokeWidth={2}
                          />
                        </Link>
                      ) : (
                        <span className="text-[13px] font-bold text-zinc-300 tracking-wide select-none">
                          {section.title}
                        </span>
                      )}
                    </div>
                  )}
                  {section.items.map((item) => renderItem(item, true))}
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    );
  }

  // Collapsed Sidebar (Compact Strip)
  if (isCollapsed) {
    return (
      <>
        <div className="hidden md:block flex-shrink-0 w-16" aria-hidden="true" />
        <aside className="fixed left-0 top-0 bottom-0 z-50 hidden md:flex h-screen w-16 flex-col items-center py-3.5 bg-[#111111] text-[#ebebeb] border-r border-white/[0.03] select-none scrollbar-none overflow-y-auto font-sidebar">
          {christmasMode && (
            <SnowOverlay className="pointer-events-none fixed left-0 top-0 h-screen w-16 z-10 select-none" />
          )}
          <button
            type="button"
            onClick={handleToggleCollapse}
            className="mb-3 flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/[0.06] transition-colors cursor-pointer"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <img
              src={christmasMode ? "/christmas-entropy.png" : "/entropy-icon.png"}
              alt="Expand sidebar"
              className={christmasMode ? "h-10 w-10 scale-125 object-contain" : "h-7 w-7 object-contain"}
            />
          </button>
          <button
            type="button"
            onClick={handleToggleCollapse}
            className="text-zinc-400 hover:text-white p-2 rounded-xl hover:bg-white/[0.06] mb-3 transition-colors cursor-pointer"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeft className="h-4 w-4" strokeWidth={1.8} />
          </button>

          <div className="flex flex-col items-center gap-3 w-full px-2">
            {navSections.map((section, sIndex) => {
              if (section.items.length === 0) return null;
              return (
                <div key={sIndex} className="flex flex-col items-center gap-1 w-full">
                  {section.items.map((item) => {
                    const isActive = isItemActive(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "relative flex items-center justify-center w-10 h-10 rounded-[4px] transition-all duration-150",
                          isActive
                            ? "bg-[#181818] text-[#f0f0f0]"
                            : "text-[#8c8c8c] hover:text-[#ebebeb] hover:bg-[#181818]/60"
                        )}
                        title={item.label}
                      >
                        <Icon
                          className={cn("h-[18px] w-[18px]", getActiveIconClass(item.label, isActive))}
                          strokeWidth={isActive ? 2.1 : 1.8}
                        />
                        {item.badge !== undefined && (
                          <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#f1f1f1] ring-2 ring-[#0f0f0f]" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </aside>
      </>
    );
  }

  // Full Expanded Sidebar (17.5rem / 280px matching Luduvo)
  return (
    <>
      <div className="hidden md:block flex-shrink-0 w-[17.5rem]" aria-hidden="true" />
      <aside className="fixed left-0 top-0 bottom-0 z-50 hidden md:flex h-screen w-[17.5rem] flex-col overflow-y-auto px-3.5 py-3.5 bg-[#111111] text-[#ebebeb] border-r border-white/[0.03] select-none scrollbar-none font-sidebar">
        {christmasMode && (
          <SnowOverlay className="pointer-events-none fixed left-0 top-0 h-screen w-[17.5rem] z-10 select-none" />
        )}
        {/* Top Header: Brand Logo + Collapse Button */}
        <div className={cn("flex items-center justify-between pt-0.5 pb-4 mb-1", christmasMode ? "pl-0 pr-3" : "px-3")}>
          <Link href="/" className={cn("entropy-logo-link flex items-center group", christmasMode ? "-ml-1 gap-0" : "gap-2.5")}>
            <img
              src={christmasMode ? "/christmas-entropy.png" : "/entropy-icon.png"}
              alt="Entropy"
              className={cn(
                "object-contain group-hover:scale-105 transition-transform",
                christmasMode ? "h-14 w-14" : "h-8 w-8"
              )}
            />
            <span className={cn("font-bold text-[18px] tracking-tight text-white", christmasMode && "-ml-1.5")}>
              Entropy
            </span>
          </Link>
          <button
            type="button"
            onClick={handleToggleCollapse}
            className="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeft className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

      {/* Navigation Sections (YouTube headers, NO line dividers) */}
      <div className="space-y-3">
        {navSections.map((section, sIndex) => {
          if (section.items.length === 0) return null;
          return (
            <div key={sIndex} className="space-y-0.5">
              {section.title && (
                <div className="px-3.5 pt-1 pb-1">
                  {section.href ? (
                    <Link
                      href={section.href}
                      className="group inline-flex items-center gap-1.5 text-[14px] font-bold text-white hover:text-zinc-200 transition-colors select-none"
                    >
                      <span>{section.title}</span>
                      <ChevronRight
                        className="h-3.5 w-3.5 text-zinc-400 group-hover:text-white group-hover:translate-x-0.5 transition-all"
                        strokeWidth={2}
                      />
                    </Link>
                  ) : (
                    <span className="text-[13px] font-bold text-zinc-300 tracking-wide select-none">
                      {section.title}
                    </span>
                  )}
                </div>
              )}
              {section.items.map((item) => renderItem(item, false))}
            </div>
          );
        })}
      </div>
      <div className="mt-auto pt-4">
        <button
          type="button"
          onClick={() => setChristmasMode(!christmasMode)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-[4px] text-xs font-medium text-[#aaaaaa] hover:text-[#f1f1f1] hover:bg-white/[0.06] transition-colors cursor-pointer"
          title={christmasMode ? "Switch to standard mode" : "Switch to Christmas mode"}
        >
          <span className="flex items-center gap-3">
            <Snowflake className={cn("h-4 w-4", christmasMode ? "text-white" : "text-[#666666]")} />
            <span>{christmasMode ? "Christmas Mode" : "Standard Mode"}</span>
          </span>
          <span
            className={cn(
              "text-[10px] font-semibold px-1.5 py-0.5 rounded",
              christmasMode ? "bg-white/[0.12] text-[#f1f1f1]" : "bg-white/[0.04] text-[#777777]"
            )}
          >
            {christmasMode ? "ON" : "OFF"}
          </span>
        </button>
      </div>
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
