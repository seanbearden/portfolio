import { describe, expect, it } from "vitest";
import raw from "../../../../content/data/repo-history.json";
import type { RepoHistory } from "@/components/flow/figures/f1";
import { AUTHORS, describeAuthor, duration, median, mergedPulls, swarm } from "./times";

const merged = mergedPulls(raw as RepoHistory);

describe("F7 time to merge", () => {
  it("keeps merged pull requests only, all with a known author and a positive time", () => {
    expect(merged).toHaveLength(raw.pulls.filter((p) => p.state === "merged").length);
    const known = new Set<string>(AUTHORS.map((a) => a.key));
    for (const p of merged) { expect(known.has(p.author)).toBe(true); expect(p.hours).toBeGreaterThan(0); }
  });
  it("takes medians and writes durations", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect([1 / 3600, 0.5, 1, 30, 72].map(duration)).toEqual(["1 second", "30 minutes", "1 hour", "30 hours", "3 days"]);
    expect(describeAuthor(merged, "all")).toContain(`${merged.length} merged`);
  });
  it("never overlaps two dots on one level", () => {
    const xs = [0, 1, 2, 3, 20, 21];
    const ys = swarm(xs, 8);
    xs.forEach((x, i) => xs.forEach((x2, j) => { if (i < j && ys[i] === ys[j]) expect(Math.abs(x - x2)).toBeGreaterThanOrEqual(8); }));
  });
});
