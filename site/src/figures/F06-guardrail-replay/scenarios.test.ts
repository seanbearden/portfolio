import { describe, expect, it } from "vitest";
import { scenarioViews } from "./scenarios";

describe("F6 guardrail scenarios", () => {
  const views = scenarioViews();

  it("records real guard output for every scenario", () => {
    expect(views.length).toBeGreaterThanOrEqual(3);
    for (const v of views) {
      expect(v.output.length, v.key).toBeGreaterThan(0);
      expect(new Set(views.map((x) => x.key)).size).toBe(views.length);
    }
  });

  it("shows the guard's own wording", () => {
    const by = Object.fromEntries(views.map((v) => [v.key, v.output.join("\n")]));
    expect(by["unsourced-number"]).toContain('unsourced number "80%"');
    expect(by["synthetic-figure"]).toContain("synthetic-only claims may not carry figures");
    expect(by["private-claim"]).toContain("is private and may not render on the site");
  });
});
