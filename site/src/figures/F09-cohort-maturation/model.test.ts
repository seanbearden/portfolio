import { describe, expect, it } from "vitest";
import raw from "../../../../content/data/synth/f09-cohorts.json";
import { crossover, describeAt, pooledAt, pooledCurve, type F9Data } from "./model";

const data = raw as unknown as F9Data;

describe("F9 cohort maturation model", () => {
  it("is labeled synthetic with its generator", () => {
    expect(data.synthetic).toBe(true);
    expect(data.generator).toBe("scripts/synth/f09_cohorts.py");
  });

  it("shows the rule looking better young and worse once matured", () => {
    expect(pooledAt(data, "rule", 4)!.rate).toBeLessThan(pooledAt(data, "baseline", 4)!.rate);
    expect(pooledAt(data, "rule", 18)!.rate).toBeGreaterThan(pooledAt(data, "baseline", 18)!.rate);
    const x = crossover(data)!;
    expect(x).toBeGreaterThanOrEqual(6);
    expect(x).toBeLessThanOrEqual(12);
  });

  it("only pools cohorts old enough, and says so", () => {
    expect(pooledAt(data, "rule", 24)!.cohorts).toBe(1);
    expect(describeAt(data, 4)).toMatch(/looks better/);
    expect(describeAt(data, 18)).toMatch(/is worse/);
    expect(describeAt(data, 24)).toMatch(/1 rule cohort has/);
    expect(pooledCurve(data, "rule").length).toBe(24);
  });
});
