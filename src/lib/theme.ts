export type EntropyTheme = "system" | "light" | "dark" | "darker" | "christmas2026";

const THEME_KEY = "entropy_theme";

export function resolveTheme(theme: EntropyTheme): "light" | "dark" | "darker" | "christmas2026" {
  if (theme === "system") {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)").matches) {
      return "light";
    }
    return "dark";
  }
  return theme;
}

export function getSavedTheme(): EntropyTheme {
  if (typeof window === "undefined") return "dark";
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (
      raw === "system" ||
      raw === "light" ||
      raw === "dark" ||
      raw === "darker" ||
      raw === "christmas2026"
    ) {
      return raw;
    }
  } catch {}
  return "dark";
}

export function applyTheme(theme: EntropyTheme) {
  if (typeof document === "undefined") return;
  const resolved = resolveTheme(theme);
  const root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.setAttribute("data-theme-pref", theme);
  if (resolved === "light") {
    root.classList.remove("dark");
  } else {
    root.classList.add("dark");
  }
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
  try {
    window.dispatchEvent(new CustomEvent("entropy_theme_changed", { detail: theme }));
  } catch {}
}
