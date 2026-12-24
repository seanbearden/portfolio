// @vitest-environment node
import { describe, expect, it } from "vitest";
import { pageCard } from "./social-card";

describe("pageCard", () => {
  it("draws a PNG", async () => {
    const png = await pageCard({ label: "Work", title: "A title" });
    expect(Buffer.from(png.subarray(1, 4)).toString()).toBe("PNG");
  });

  it("fails on a title too long for the card rather than cutting it off", async () => {
    await expect(pageCard({ label: "Work", title: "Memcomputing and more ".repeat(20) })).rejects.toThrow("runs off the card");
  });

  it("fails on characters the card fonts lack", async () => {
    await expect(pageCard({ label: "Work", title: "量子" })).rejects.toThrow("no glyph");
  });
});
