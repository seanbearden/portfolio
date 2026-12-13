import type { FlowColors } from "./types";

export const COLOR_KEYS = ["ink", "mute", "line", "surface", "accent", "hot", "ok"] as const satisfies readonly (keyof FlowColors)[];

/**
 * Canvas needs concrete colors, but the tokens are CSS (light-dark(), OKLCH,
 * theme classes). Each probe is a hidden span whose `color` is one token, so
 * the browser resolves the cascade and we read back a color string the canvas accepts.
 */
export function readColors(probes: HTMLElement): FlowColors {
  const out = {} as FlowColors;
  for (const k of COLOR_KEYS) {
    const el = probes.querySelector<HTMLElement>(`[data-flow-color="${k}"]`);
    out[k] = (el && getComputedStyle(el).color) || "#888";
  }
  return out;
}

/**
 * Calls `onChange` when the page theme may have changed: a class, data-theme or
 * style change on <html> or <body>, or the OS color scheme flipping.
 */
export function watchTheme(onChange: () => void): () => void {
  const mo = new MutationObserver(onChange);
  for (const el of [document.documentElement, document.body]) {
    mo.observe(el, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
  }
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  mq?.addEventListener?.("change", onChange);
  return () => {
    mo.disconnect();
    mq?.removeEventListener?.("change", onChange);
  };
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
