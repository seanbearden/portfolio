import { describe, expect, it } from "vitest";
import raw from "../../../../content/data/synth/f13-vehicles.json";
import { describeStep, fitted, pavaSteps } from "./pava";

/** Closed form for the non-increasing fit: min over starts of max over ends of the mean. */
function minMax(v: number[]): number[] {
  const mean = (a: number, b: number) => v.slice(a, b + 1).reduce((n, x) => n + x, 0) / (b - a + 1);
  return v.map((_, i) => {
    const byStart = Array.from({ length: i + 1 }, (_a, a) => Math.max(...Array.from({ length: v.length - i }, (_b, k) => mean(a, i + k))));
    return Math.min(...byStart);
  });
}

const prices = raw.points.map((p) => p.price);

describe("F13 pool-adjacent-violators", () => {
  it.each([[prices], [[1, 2, 3, 4]], [[4, 3, 2, 1]], [[3, 5, 4, 4, 1, 2]]])("matches the min-max formula for %j", (v) => {
    const fit = fitted(pavaSteps(v).at(-1)!.blocks);
    minMax(v).forEach((m, i) => expect(fit[i]).toBeCloseTo(m, 9));
  });
  it("removes one block per merge and keeps the overall mean", () => {
    const steps = pavaSteps(prices);
    const total = prices.reduce((a, b) => a + b, 0);
    steps.forEach((s, k) => {
      expect(s.blocks.length).toBe(prices.length - k);
      expect(fitted(s.blocks).reduce((a, b) => a + b, 0)).toBeCloseTo(total, 6);
    });
  });
  it("says what happened and what comes next", () => {
    const steps = pavaSteps(prices);
    expect(describeStep(steps, 0, raw.points)).toMatch(/each its own block.*Next/);
    expect(describeStep(steps, steps.length - 1, raw.points)).toMatch(/never rises with mileage/);
  });
});
