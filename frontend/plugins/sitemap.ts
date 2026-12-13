import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { Plugin } from "vite";

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq?: "weekly" | "monthly" | "yearly";
  priority?: number;
}

const STATIC_ROUTES: SitemapEntry[] = [
  { loc: "/", changefreq: "monthly", priority: 1.0 },
  { loc: "/about", changefreq: "monthly", priority: 0.8 },
  { loc: "/portfolio", changefreq: "monthly", priority: 0.8 },
  { loc: "/blog", changefreq: "weekly", priority: 0.7 },
  { loc: "/publications", changefreq: "yearly", priority: 0.6 },
  { loc: "/contact", changefreq: "yearly", priority: 0.5 },
];

function toIsoDate(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  return undefined;
}

/** One entry per blog post, from the same frontmatter the app routes on. */
export function blogEntries(blogDir: string): SitemapEntry[] {
  return fs
    .readdirSync(blogDir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .flatMap((file) => {
      const { data } = matter(fs.readFileSync(path.join(blogDir, file), "utf8"));
      if (typeof data.slug !== "string" || !data.slug) return [];
      return [{ loc: `/blog/${data.slug}`, lastmod: toIsoDate(data.date), changefreq: "yearly", priority: 0.5 } satisfies SitemapEntry];
    });
}

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export function renderSitemap(origin: string, entries: SitemapEntry[]): string {
  const urls = entries.map((e) => {
    const lines = [`    <loc>${escapeXml(origin + e.loc)}</loc>`];
    if (e.lastmod) lines.push(`    <lastmod>${e.lastmod}</lastmod>`);
    if (e.changefreq) lines.push(`    <changefreq>${e.changefreq}</changefreq>`);
    if (e.priority !== undefined) lines.push(`    <priority>${e.priority.toFixed(1)}</priority>`);
    return `  <url>\n${lines.join("\n")}\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

/** Emits sitemap.xml at build time: the static routes plus every blog post. */
export function sitemapPlugin(options: { origin: string; blogDir: string }): Plugin {
  return {
    name: "portfolio-sitemap",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: renderSitemap(options.origin, [...STATIC_ROUTES, ...blogEntries(options.blogDir)]),
      });
    },
  };
}
