import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { applyThemePref, nextThemePref, readThemePref, type ThemePref } from "@/utils/theme";

const LABEL: Record<ThemePref, string> = { system: "System", light: "Light", dark: "Dark" };
const ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/** Cycles system, light, dark. "System" follows the OS live. */
export function ThemeToggle() {
  const [pref, setPref] = useState<ThemePref>(readThemePref);

  useEffect(() => {
    applyThemePref(pref);
    if (pref !== "system") return;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onChange = () => applyThemePref("system");
    mq?.addEventListener?.("change", onChange);
    return () => mq?.removeEventListener?.("change", onChange);
  }, [pref]);

  const Icon = ICON[pref];
  const next = nextThemePref(pref);
  return (
    <button
      type="button"
      onClick={() => setPref(next)}
      aria-label={`Color theme: ${LABEL[pref]}. Switch to ${LABEL[next]}`}
      title={`Theme: ${LABEL[pref]}`}
      className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
