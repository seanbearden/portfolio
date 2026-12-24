import { describe, expect, it } from "vitest";
import raw from "../../../../content/data/synth/f19-resonance.json";
import { hops, PEAK, theorySnr, trajectory } from "./model";

describe("F19 stochastic resonance", () => {
  it("has a theory curve that peaks at half the barrier height", () => {
    for (const d of [0.05, 0.08, 0.11, 0.14, 0.2, 0.4]) expect(theorySnr(d, raw.a)).toBeLessThan(theorySnr(PEAK, raw.a));
  });
  it("cannot cross on the push alone, and crosses more with more noise", () => {
    expect(hops(trajectory(0, raw.a, raw.w))).toBe(0);
    expect(hops(trajectory(0.4, raw.a, raw.w))).toBeGreaterThan(hops(trajectory(0.09, raw.a, raw.w)));
  });
  it("counts well-to-well crossings, not jitter", () => {
    expect(hops([-1, 0.1, -0.1, 0.2, -1])).toBe(0);
    expect(hops([-1, 0, 1, 0, -1])).toBe(2);
  });
  it("is reproducible", () => expect(trajectory(0.125, raw.a, raw.w)).toEqual(trajectory(0.125, raw.a, raw.w)));
});
