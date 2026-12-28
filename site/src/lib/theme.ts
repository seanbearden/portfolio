export type ThemePref = "system" | "light" | "dark";

const KEY = "theme";
const NEXT: Record<ThemePref, ThemePref> = { system: "light", light: "dark", dark: "system" };
const LABEL: Record<ThemePref, string> = { system: "System", light: "Light", dark: "Dark" };

export const nextThemePref = (p: ThemePref): ThemePref => NEXT[p];

export function readThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function resolveTheme(p: ThemePref): "light" | "dark" {
  if (p !== "system") return p;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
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

/** Repaints an open page when the device changes between light and dark, as phones do in the evening. */
export function followSystemTheme(): void {
  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener("change", () => {
    document.documentElement.classList.toggle("dark", resolveTheme(readThemePref()) === "dark");
  });
}

function paint(btn: HTMLElement, pref: ThemePref): void {
  for (const icon of btn.querySelectorAll<SVGElement>("[data-icon]")) {
    icon.classList.toggle("hidden", icon.dataset.icon !== pref);
  }
  const next = nextThemePref(pref);
  btn.setAttribute("aria-label", `Color theme: ${LABEL[pref]}. Switch to ${LABEL[next]}`);
  btn.title = `Theme: ${LABEL[pref]}`;
}

/** Wires every [data-theme-toggle] button in root. Idempotent. */
export function bindThemeToggles(root: ParentNode): void {
  for (const btn of root.querySelectorAll<HTMLElement>("[data-theme-toggle]")) {
    if (btn.dataset.bound) continue;
    btn.dataset.bound = "1";
    paint(btn, readThemePref());
    btn.addEventListener("click", () => {
      const next = nextThemePref(readThemePref());
      applyThemePref(next);
      paint(btn, next);
    });
  }
}
