import { describe, expect, it } from "vitest";
import raw from "../../../../content/data/synth/f10-lead-test.json";
import { describeDay, dollars, interval, verdict, type F10Data } from "./model";

const data = raw as unknown as F10Data;

describe("F10 lead-source test", () => {
  it("computes a 95% interval, and none for a single loan", () => {
    const [lo, hi] = interval({ n: 100, mean: 10, sd: 50 })!;
    expect(lo).toBeCloseTo(0.2, 2);
    expect(hi).toBeCloseTo(19.8, 2);
    expect(interval({ n: 1, mean: 10, sd: 0 })).toBeNull();
  });
  it("calls neither source early and both correctly on the decision day", () => {
    const at = (d: number) => data.sources.map((s) => verdict(s.path[d - 1], data.threshold));
    expect(at(10)).toEqual(["unsettled", "unsettled"]);
    expect(at(data.days)).toEqual(["above", "below"]);
    expect(describeDay(data, 10)).toMatch(/has not come/);
    expect(describeDay(data, data.days)).toMatch(/decision day fixed before the test/);
  });
  it("puts the minus sign before the dollar", () => expect(dollars(-12.4)).toBe("-$12"));
});
