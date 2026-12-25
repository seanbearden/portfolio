import { describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { frontmatterField, squarespaceRedirects } from "./redirects.mjs";

describe("frontmatterField", () => {
  it("reads quoted and bare values from the frontmatter only", () => {
    const raw = '---\ntitle: "A: B"\nslug: a-b\n---\nslug: not-this';
    expect(frontmatterField(raw, "title")).toBe("A: B");
    expect(frontmatterField(raw, "slug")).toBe("a-b");
    expect(frontmatterField(raw, "missing")).toBeUndefined();
    expect(frontmatterField("no frontmatter", "slug")).toBeUndefined();
  });
});

describe("squarespaceRedirects", () => {
  const map = squarespaceRedirects(path.resolve(__dirname, "../../../content/blog"));

  it("maps every old /news/ URL to a /blog/ route", () => {
    expect(Object.keys(map).length).toBeGreaterThanOrEqual(20);
    for (const [from, to] of Object.entries(map)) {
      expect(from.startsWith("/news/")).toBe(true);
      expect(from.endsWith("/")).toBe(false);
      expect(to).toMatch(/^\/blog\/[a-z0-9-]+$/);
    }
  });

  it("keeps a known Squarespace URL working", () => {
    expect(map["/news/2020/10/19/officially-dr-bearden"]).toBe("/blog/officially-dr-bearden");
  });
});

describe("squarespaceRedirects at its edges", () => {
  const redirects = (...posts: [oldUrl: string, slug?: string][]) => {
    const dir = mkdtempSync(path.join(tmpdir(), "blog-"));
    posts.forEach(([oldUrl, slug = "post"], i) => writeFileSync(path.join(dir, `${i}.md`), `---\nslug: ${slug}\noldUrl: "${oldUrl}"\n---\n`));
    return squarespaceRedirects(dir);
  };

  it.each([
    ["no trailing slash", "/news/a", "/news/a"],
    ["a trailing slash", "/news/a/", "/news/a"],
    ["two trailing slashes", "/news/a//", "/news/a"],
    ["capitals, kept as written", "/news/A-Post", "/news/A-Post"],
    ["a query string", "/news/a?format=amp", "/news/a"],
    ["a slash before the query", "/news/a/?x=1", "/news/a"],
    ["a fragment", "/news/a#top", "/news/a"],
  ])("serves an address with %s", (_, oldUrl, from) => {
    expect(redirects([oldUrl])).toEqual({ [from]: "/blog/post" });
  });

  it.each(["/about", "/", "/blog/post", "/News/a", "news/a", "https://seanbearden.com/news/a", "//news/a", "/newsletter"])(
    "ignores %s, which is outside /news/",
    (oldUrl) => {
      expect(redirects([oldUrl])).toEqual({});
    },
  );

  it.each([
    "/news/",
    "/news/?a=1",
    "/news/../about",
    "/news/%2e%2E/about",
    "/news/./a",
    "/news//a",
    "/news/..%2fabout",
    "/news/a b",
    "/news/[slug]",
    "/news/a # comment",
  ])("fails the build on %s", (oldUrl) => {
    expect(() => redirects([oldUrl])).toThrow("0.md: oldUrl");
  });

  it.each(["../news/a", "a/b", "a?b"])("fails the build on the slug %s, which could loop or point elsewhere", (slug) => {
    expect(() => redirects(["/news/a", slug])).toThrow("is not a single path segment");
  });

  it.each(["/news/a", "/news/a/", "/news/a?x=1"])("fails when a second post claims /news/a as %s", (again) => {
    expect(() => redirects(["/news/a", "one"], [again, "two"])).toThrow("0.md and 1.md both claim /news/a");
  });

  it("never redirects onto another old address or a real page", () => {
    const map = squarespaceRedirects(path.resolve(__dirname, "../../../content/blog"));
    for (const [from, to] of Object.entries(map)) {
      expect(map[to]).toBeUndefined();
      expect(existsSync(path.resolve(__dirname, `../pages${from}.astro`))).toBe(false);
    }
    expect(existsSync(path.resolve(__dirname, "../pages/news"))).toBe(false);
  });
});
