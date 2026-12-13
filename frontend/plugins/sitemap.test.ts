import path from "node:path";
import { describe, it, expect } from "vitest";
import { blogEntries, renderSitemap } from "./sitemap";

const blogDir = path.resolve(__dirname, "../../content/blog");

describe("sitemap", () => {
  it("lists every blog post with its date", () => {
    const entries = blogEntries(blogDir);
    expect(entries.length).toBeGreaterThan(20);
    for (const e of entries) {
      expect(e.loc).toMatch(/^\/blog\/[a-z0-9-]+$/);
      expect(e.lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(new Set(entries.map((e) => e.loc)).size).toBe(entries.length);
  });

  it("renders valid, escaped XML", () => {
    const xml = renderSitemap("https://seanbearden.com", [
      { loc: "/", priority: 1 },
      { loc: "/blog/a&b", lastmod: "2024-05-10" },
    ]);
    expect(xml).toContain("<loc>https://seanbearden.com/</loc>");
    expect(xml).toContain("<priority>1.0</priority>");
    expect(xml).toContain("<loc>https://seanbearden.com/blog/a&amp;b</loc>");
    expect(xml).toContain("<lastmod>2024-05-10</lastmod>");
    expect(xml).not.toContain("<!--");
  });
});
