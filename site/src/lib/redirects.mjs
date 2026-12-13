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
 * @param {URL | string} blogDir
 * @returns {Record<string, string>}
 */
export function squarespaceRedirects(blogDir) {
  const dir = typeof blogDir === "string" ? blogDir : fileURLToPath(blogDir);
  /** @type {Record<string, string>} */
  const out = {};
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".md")).sort()) {
    const raw = readFileSync(path.join(dir, f), "utf8");
    const oldUrl = frontmatterField(raw, "oldUrl");
    const slug = frontmatterField(raw, "slug");
    if (!oldUrl || !slug || !oldUrl.startsWith("/news/")) continue;
    out[oldUrl.replace(/\/$/, "")] = `/blog/${slug}`;
  }
  return out;
}
