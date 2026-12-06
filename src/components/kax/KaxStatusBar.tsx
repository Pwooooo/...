"use client";

import React from "react";
import { usePathname } from "next/navigation";

export default function KaxStatusBar() {
  const pathname = usePathname() || "/";

  return (
    <footer
      aria-label="Status bar"
      className="sticky bottom-0 z-40 flex h-6 w-full items-center justify-between bg-[#7d929e] px-3 text-[11px] font-bold text-[#ffffff] border-t border-[#141414] shadow-[inset_0_1px_0_#c9dae8] select-none font-taskbar"
    >
      <div className="flex items-center gap-2 truncate">
        <span className="inline-block h-2 w-2 bg-[#ffffff] border border-[#141414]" />
        <span>ENTROPY // READY</span>
        <span className="opacity-75 hidden sm:inline">[{pathname}]</span>
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        <span className="hidden sm:inline opacity-90">Press [/] Search</span>
        <span>entropyy.vercel.app</span>
      </div>
    </footer>
  );
}
