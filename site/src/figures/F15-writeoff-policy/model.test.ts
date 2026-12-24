import { describe, expect, it } from "vitest";
import raw from "../../../../content/data/synth/f15-writeoff.json";
import { CONTACT_COST } from "./WriteoffPolicy";
import { describeStop, kept, policyWeek, yieldOf, type F15Data } from "./model";

const data = raw as F15Data;

describe("F15 write-off policy", () => {
  it("keeps everything when nothing is written off", () => {
    expect(kept(data, data.weeks.length)).toEqual({ effort: 1, dollars: 1 });
  });
  it("stops at the last week that pays for itself", () => {
    const w = policyWeek(data, CONTACT_COST);
    expect(yieldOf(data.weeks[w - 1])).toBeGreaterThanOrEqual(CONTACT_COST);
    expect(yieldOf(data.weeks[w])).toBeLessThan(CONTACT_COST);
    expect(policyWeek(data, 0)).toBe(data.weeks.length);
  });
  it("shows a trade-off: effort saved, and dollars visibly given up", () => {
    const k = kept(data, policyWeek(data, CONTACT_COST));
    expect(1 - k.effort).toBeGreaterThan(2 * (1 - k.dollars));
    // Kept well away from any real program's result: this is an invented example.
    expect(1 - k.effort).toBeLessThan(0.4);
    expect(1 - k.dollars).toBeGreaterThan(0.08);
    expect(describeStop(data, 10)).toMatch(/after week 10 removes/);
  });
});
