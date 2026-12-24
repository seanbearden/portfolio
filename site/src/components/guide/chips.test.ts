import { describe, expect, it } from "vitest";
import { chipsFor, guidePage } from "./chips";

describe("guide chips", () => {
  it("picks the most specific page first", () => {
    expect(chipsFor("/portfolio/pool-stroke-analysis")[0]).toBe("How many shots were measured?");
    expect(chipsFor("/portfolio/other")[0]).toBe("What does Sean build with AI agents?");
  });
  it("falls back for unknown pages and keeps every chip short", () => {
    expect(chipsFor("/contact").length).toBeGreaterThan(0);
    for (const p of ["/", "/about", "/figures", "/evidence", "/publications", "/blog/x", "/x"])
      for (const c of chipsFor(p)) expect(c.length).toBeLessThan(70);
  });
  it("never sends a Fit Brief's private address to the Guide", () => {
    expect(guidePage("/fit/acme-head-of-ai-23456789bcdf")).toBe("/fit");
    expect(guidePage("/about.html")).toBe("/about");
    expect(guidePage("/")).toBe("/");
  });
});
