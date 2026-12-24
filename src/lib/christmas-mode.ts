"use client";

import { useEffect, useState } from "react";
import { applyTheme, getSavedTheme } from "@/lib/theme";

const CHRISTMAS_MODE_KEY = "entropy_christmas_mode";
const CHRISTMAS_MODE_EVENT = "entropy_christmas_mode_changed";

export function getChristmasMode(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = localStorage.getItem(CHRISTMAS_MODE_KEY);
    if (raw === "false") return false;
  } catch {}
  return true;
}

export function setChristmasMode(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CHRISTMAS_MODE_KEY, enabled ? "true" : "false");
    if (enabled) {
      applyTheme("christmas2026");
    } else if (getSavedTheme() === "christmas2026") {
      applyTheme("dark");
    }
    window.dispatchEvent(new CustomEvent(CHRISTMAS_MODE_EVENT, { detail: enabled }));
  } catch {}
}

export function useChristmasMode(): [boolean, (next: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(true);

  useEffect(() => {
    setEnabled(getChristmasMode());
    const sync = () => setEnabled(getChristmasMode());
    window.addEventListener(CHRISTMAS_MODE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHRISTMAS_MODE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = (next: boolean) => {
    setChristmasMode(next);
    setEnabled(next);
  };

  return [enabled, update];
}
