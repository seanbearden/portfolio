import { describe, expect, it } from "vitest";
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
