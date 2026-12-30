"use client";

import { useEffect } from "react";

interface SidebarProps {
  collapsed?: boolean;
  drawer?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
}

/**
 * Sidebar removed — all navigation now lives in the two-tier top Navbar.
 * Keeps `--sidebar-width` at 0px so every page renders full-width cleanly.
 */
export default function Sidebar(_props: SidebarProps) {
  useEffect(() => {
    document.documentElement.style.setProperty("--sidebar-width", "0px");
    document.documentElement.dataset.sidebarExpanded = "false";
    window.dispatchEvent(new Event("entropy_sidebar_layout"));
  }, []);

  return null;
}
