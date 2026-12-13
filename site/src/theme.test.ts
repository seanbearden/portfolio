import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Contrast guard (plan v3 standard: text at least 4.5:1) for the site tokens in
 * styles/global.css and for every text colour the Guide panel uses.
 * Parses the oklch() values of :root (light) and .dark, converts OKLCH -> linear
 * sRGB (Ottosson's matrices), and checks WCAG 2.x ratios.
 */
type Oklch = [number, number, number];
const read = (f: string) => readFileSync(resolve(process.cwd(), "src", f), "utf8");
const css = read("styles/global.css");

function block(selector: string): Record<string, Oklch> {
  const start = css.indexOf(`\n${selector} {`);
  const body = css.slice(start, css.indexOf("}", start));
  const out: Record<string, Oklch> = {};
  for (const m of body.matchAll(/--([\w-]+):\s*oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g)) {
    out[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])];
  }
  return out;
}

function luminance([L, C, h]: Oklch): number {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clip = (x: number) => Math.min(1, Math.max(0, x));
  const r = clip(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  const g = clip(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  const bl = clip(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

function ratio(x: Oklch, y: Oklch): number {
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

const THEMES: [string, string][] = [["light", ":root"], ["dark", ".dark"]];

const PAIRS: [string, string][] = [
  ["foreground", "background"],
  ["muted-foreground", "background"],
  ["muted-foreground", "muted"],
  ["muted-foreground", "card"],
  ["primary", "background"],
  ["primary", "card"],
  ["primary-foreground", "primary"],
  ["card-foreground", "card"],
  ["accent-foreground", "accent"],
  ["secondary-foreground", "secondary"],
  ["gold", "background"],
  ["gold", "card"],
  ["gold-fill-foreground", "gold-fill"],
  ["success", "background"],
  ["destructive", "background"],
];

describe.each(THEMES)("theme tokens (%s)", (_name, selector) => {
  const t = block(selector);
  it.each(PAIRS)("%s on %s is at least 4.5:1", (fg, bg) => {
    expect(t[fg], `--${fg} missing`).toBeDefined();
    expect(t[bg], `--${bg} missing`).toBeDefined();
    expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
  });
});

// The Guide panel ------------------------------------------------------------

interface Rule { selector: string; decls: Record<string, string> }

function rules(src: string): Rule[] {
  return [...src.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1].trim().replace(/\s+/g, " "),
    decls: Object.fromEntries(m[2].split(";").map((d) => d.split(":").map((x) => x.trim())).filter((d) => d.length === 2)),
  }));
}

const guide = rules(read("components/guide/guide.css"));
const token = (v: string | undefined) => v?.match(/^var\(--([\w-]+)\)$/)?.[1];

/** The surface a rule's text sits on: its own background, else the panel's card. Hover rows sit on muted. */
function surfaceOf(r: Rule): string {
  const own = token(r.decls.background);
  if (own) return own;
  if (/\.guide-visitor|\.guide-form button/.test(r.selector)) return "primary";
  return "card";
}

const coloured = guide.filter((r) => r.decls.color);
/** What a visitor reads as the Guide's reply, a decline or error included. */
const READING = [".guide-decline > p:first-child", ".guide-error > p:first-child", ".guide-trace", ".guide-panel"];

describe("Guide panel text", () => {
  it("finds the panel's colour rules", () => {
    expect(coloured.length).toBeGreaterThanOrEqual(10);
    for (const sel of READING) expect(coloured.some((r) => r.selector.split(", ").includes(sel)), sel).toBe(true);
  });

  it("uses theme tokens only, so both themes are covered", () => {
    for (const r of coloured) expect(token(r.decls.color), `${r.selector}: color ${r.decls.color}`).toBeDefined();
  });

  describe.each(THEMES)("%s", (_name, selector) => {
    const t = block(selector);
    it.each(coloured.map((r) => [r.selector, token(r.decls.color)!, surfaceOf(r)]))("%s: %s on %s is at least 4.5:1", (_s, fg, bg) => {
      expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
    });

    it("reply text, declines and errors included, is at least 7:1", () => {
      for (const r of coloured.filter((x) => x.selector.split(", ").some((s) => READING.includes(s)))) {
        expect(ratio(t[token(r.decls.color)!], t[surfaceOf(r)]), r.selector).toBeGreaterThanOrEqual(7);
      }
    });
  });

  it("never fades text with opacity (a disabled button aside) or sets it in italics", () => {
    for (const r of guide) {
      if (!/:disabled|::placeholder/.test(r.selector)) expect(r.decls.opacity, r.selector).toBeUndefined();
      expect(r.decls["font-style"], r.selector).toBeUndefined();
    }
  });

  it("keeps every font size at 0.75rem or more", () => {
    for (const r of guide) {
      const rem = r.decls["font-size"]?.match(/^([\d.]+)rem$/)?.[1];
      if (r.decls["font-size"]) expect(Number(rem), `${r.selector}: ${r.decls["font-size"]}`).toBeGreaterThanOrEqual(0.75);
    }
  });
});
