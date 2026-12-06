"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface MenuItem {
  label: string;
  shortcut?: string;
  href?: string;
  separator?: boolean;
}

interface TopMenu {
  label: string;
  items: MenuItem[];
}

const MENUS: TopMenu[] = [
  {
    label: "File",
    items: [
      { label: "Upload Video", shortcut: "U", href: "/studio/upload" },
      { label: "Creator Studio", href: "/studio" },
      { label: "Settings", href: "/settings" },
      { label: "", separator: true },
      { label: "Profile", href: "/profile" },
    ],
  },
  {
    label: "Browse",
    items: [
      { label: "Home", href: "/" },
      { label: "Shorts", href: "/shorts" },
      { label: "Trending", href: "/trending" },
      { label: "Subscriptions", href: "/feed/subscriptions" },
      { label: "", separator: true },
      { label: "News", href: "/news" },
    ],
  },
  {
    label: "Library",
    items: [
      { label: "History", href: "/feed/history" },
      { label: "Playlists", href: "/feed/playlists" },
      { label: "Watch Later", href: "/playlist?list=WL" },
    ],
  },
  {
    label: "View",
    items: [
      { label: "Notifications", href: "/notifications" },
      { label: "Creators", href: "/users" },
    ],
  },
];

export default function KaxMenuBar() {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [openMenu]);

  return (
    <div
      ref={barRef}
      className="relative z-50 flex h-6 w-full items-center gap-0.5 bg-[#d3cbbd] px-2 md:pl-[calc(var(--sidebar-width,0px)+0.5rem)] border-b border-[#141414] shadow-[inset_0_1px_0_#ffffff] text-[11px] font-bold text-[#000000] select-none font-taskbar transition-[padding] duration-200"
    >
      {MENUS.map((menu) => {
        const isOpen = openMenu === menu.label;
        return (
          <div key={menu.label} className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(isOpen ? null : menu.label)}
              onMouseEnter={() => {
                if (openMenu && openMenu !== menu.label) setOpenMenu(menu.label);
              }}
              className={`px-2 py-0.5 cursor-pointer transition-colors ${
                isOpen
                  ? "bg-[#7c909f] text-[#ffffff] border border-[#141414]"
                  : "hover:bg-[#d6dadc] text-[#000000] border border-transparent"
              }`}
            >
              {menu.label}
            </button>

            {isOpen && (
              <div className="absolute left-0 top-full mt-0.5 min-w-[164px] bg-[#d3cbbd] border border-[#000000] p-[3px] shadow-[inset_0_0_0_1px_#ffffff,2px_2px_0_rgba(20,20,20,0.45)] z-50">
                {menu.items.map((item, idx) =>
                  item.separator ? (
                    <div
                      key={`sep-${idx}`}
                      className="my-1 mx-1 h-[1px] border-t border-dotted border-[#888276]"
                    />
                  ) : (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        if (item.href) router.push(item.href);
                      }}
                      className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-bold text-[#000000] hover:bg-[#7c909f] hover:text-[#ffffff] hover:shadow-[inset_1px_1px_0_#8fa4b0,inset_-1px_-1px_0_#687c88] text-left cursor-pointer"
                    >
                      <span>{item.label}</span>
                      {item.shortcut && (
                        <span className="ml-4 opacity-75 font-mono text-[10px]">[{item.shortcut}]</span>
                      )}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
