// Builds Astro's `redirects` map from the oldUrl field in each blog post's
// frontmatter. Plain .mjs so astro.config.mjs can import it before Vite runs.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

/** @param {string} raw */
export function frontmatterField(raw, key) {
  const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) return undefined;
  const line = fm[1].split(/\r?\n/).find((l) => l.startsWith(`${key}:`));
  if (!line) return undefined;
  return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
}

/**
 * Anything outside /news/ is ignored, so a redirect can never sit on a real page.
 * A query or fragment is dropped: a static file answers every query. An address
 * that cannot be served as written, or that two posts claim, fails the build.
 *
 * @param {URL | string} blogDir
 * @returns {Record<string, string>}
 */
export function squarespaceRedirects(blogDir) {
  const dir = typeof blogDir === "string" ? blogDir : fileURLToPath(blogDir);
  /** @type {Record<string, string>} */
  const out = {};
  /** @type {Record<string, string>} */
  const claimedBy = {};
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".md")).sort()) {
    const raw = readFileSync(path.join(dir, f), "utf8");
    const oldUrl = frontmatterField(raw, "oldUrl");
    const slug = frontmatterField(raw, "slug");
    if (!oldUrl || !slug || !oldUrl.startsWith("/news/")) continue;
    const from = oldUrl.replace(/[?#].*$/, "").replace(/\/+$/, "");
    // Dot segments (also percent-encoded) could climb out of /news/; [brackets] are Astro route parameters.
    const bad = from.split("/").slice(1).some((part) => /^(\.|%2e){0,2}$/i.test(part) || /[\s\\[\]]|%2f|%5c/i.test(part));
    if (from === "/news" || bad) throw new Error(`[redirects] ${f}: oldUrl "${oldUrl}" is not a usable /news/ address`);
    if (!/^[\w-]+$/.test(slug)) throw new Error(`[redirects] ${f}: slug "${slug}" is not a single path segment`);
    if (claimedBy[from]) throw new Error(`[redirects] ${claimedBy[from]} and ${f} both claim ${from}`);
    claimedBy[from] = f;
    out[from] = `/blog/${slug}`;
  }
  return out;
}
