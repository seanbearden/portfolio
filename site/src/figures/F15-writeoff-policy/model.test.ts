import { describe, expect, it } from "vitest";
import raw from "../../../../content/data/synth/f15-writeoff.json";
import { describeStop, kept, policyWeek, yieldOf, type F15Data } from "./model";

const data = raw as F15Data;

describe("F15 write-off policy", () => {
  it("keeps everything when nothing is written off", () => {
    expect(kept(data, data.weeks.length)).toEqual({ effort: 1, dollars: 1 });
  });
  it("stops at the last week that pays for itself", () => {
    const w = policyWeek(data, 1);
    expect(yieldOf(data.weeks[w - 1])).toBeGreaterThanOrEqual(1);
    expect(yieldOf(data.weeks[w])).toBeLessThan(1);
    expect(policyWeek(data, 0)).toBe(data.weeks.length);
  });
  it("sheds far more effort than dollars", () => {
    const k = kept(data, policyWeek(data, 1));
    expect(1 - k.effort).toBeGreaterThan(8 * (1 - k.dollars));
    expect(describeStop(data, 10)).toMatch(/after week 10 removes/);
  });
});
