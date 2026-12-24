import { describe, expect, it } from "vitest";
import raw from "../../../../content/data/synth/f14-funding.json";
import { describeForecast, forecast, goalChance, monthRate, phi, type F14Data } from "./model";

const data = raw as F14Data;

describe("F14 funding forecast", () => {
  it("has a normal CDF that agrees with known values", () => {
    expect(phi(0)).toBeCloseTo(0.5, 6);
    expect(phi(1.959964)).toBeCloseTo(0.975, 5);
    expect(phi(-1.281552)).toBeCloseTo(0.1, 5);
  });
  it("starts from the prior and learns this month's rate", () => {
    expect(monthRate(data, 0)).toEqual({ mean: 1, sd: expect.closeTo(data.rate_cv, 9) });
    for (let d = 1; d <= data.days; d++) expect(monthRate(data, d).sd).toBeLessThan(monthRate(data, d - 1).sd);
  });
  it("narrows every day, to nothing on the last", () => {
    const end = (d: number) => forecast(data, d, "planned").at(-1)!.sd;
    for (let d = 1; d <= data.days; d++) expect(end(d)).toBeLessThan(end(d - 1));
    expect(end(data.days)).toBe(0);
    expect(describeForecast(data, data.days, "lean")).toMatch(/^The month closed at/);
  });
  it("makes staffing matter early and hardly at all late", () => {
    const gain = (d: number) => goalChance(data, d, "extra") - goalChance(data, d, "planned");
    expect(gain(7)).toBeGreaterThan(0.2);
    expect(gain(19)).toBeLessThan(0.05);
  });
});
