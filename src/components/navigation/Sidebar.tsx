"use client";

import { useEffect } from "react";

interface SidebarProps {
  collapsed?: boolean;
  drawer?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
}

/**
 * Legacy Sidebar slot — navigation has been overhauled to the top Navbar.
 * Keeps `--sidebar-width` reset to 0px so all page layouts flow cleanly full-width.
 */
export default function Sidebar(_props: SidebarProps) {
  useEffect(() => {
    document.documentElement.style.setProperty("--sidebar-width", "0px");
    document.documentElement.dataset.sidebarExpanded = "false";
    window.dispatchEvent(new Event("entropy_sidebar_layout"));
  }, []);

  return null;
}
