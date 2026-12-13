export type ThemePref = "system" | "light" | "dark";

const KEY = "theme";
const NEXT: Record<ThemePref, ThemePref> = { system: "light", light: "dark", dark: "system" };

export function nextThemePref(p: ThemePref): ThemePref {
  return NEXT[p];
}

export function readThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function systemDark(): boolean {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

/** Resolves a preference to the scheme actually shown. */
export function resolveTheme(p: ThemePref): "light" | "dark" {
  return p === "system" ? (systemDark() ? "dark" : "light") : p;
}

/** Stores the preference and applies it to <html>. Mirrors public/theme-init.js. */
export function applyThemePref(p: ThemePref): void {
  try {
    if (p === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, p);
  } catch {
    // Storage can be unavailable (private mode); the class still applies for this visit.
  }
  document.documentElement.classList.toggle("dark", resolveTheme(p) === "dark");
}
