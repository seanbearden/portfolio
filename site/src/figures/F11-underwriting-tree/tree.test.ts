import { describe, expect, it } from "vitest";
import raw from "../../../../content/data/synth/f11-applications.json";
import { schedule } from "@/components/flow/schedule";
import { ARCHETYPES, decide, f11Spec, FULL_COST, REASONS, summarize, type Application } from "./tree";

const apps = (raw as { applications: Application[] }).applications;

describe("F11 underwriting tree", () => {
  it("names a Regulation B style reason for every denial and none for approvals", () => {
    for (const a of apps) {
      const d = decide(a);
      if (d.approved) expect(d.reason).toBeNull();
      else expect(Object.values(REASONS)).toContain(d.reason);
    }
  });

  it("buys a data product only when cheaper stages could not decide", () => {
    for (const a of apps) {
      const d = decide(a);
      expect(d.cost).toBeLessThanOrEqual(FULL_COST);
      if (!a.identity_verified) expect(d.stagesRun).toEqual(["s1"]);
      if (d.approved) expect(d.stagesRun).toEqual(["s1", "s2", "s3"]);
    }
  });

  it("shows every branch in the synthetic data and spends less than pulling everything", () => {
    const s = summarize(apps);
    expect(s.approved).toBeGreaterThan(10);
    for (const n of s.byStage) expect(n).toBeGreaterThan(3);
    expect(s.spent).toBeLessThan(s.everything);
  });

  it("routes each archetype the way its name says", () => {
    expect(decide(ARCHETYPES.strong.app).approved).toBe(true);
    expect(decide(ARCHETYPES.unverified.app).reason).toBe(REASONS.identity);
    expect(decide(ARCHETYPES["thin-income"].app).reason).toBe(REASONS.income);
    expect(decide(ARCHETYPES.delinquent.app).reason).toBe(REASONS.delinquent);
    expect(decide(ARCHETYPES["over-extended"].app).reason).toBe(REASONS.obligations);
  });

  it("builds a flow spec the engine can schedule", () => {
    const sch = schedule(f11Spec(apps));
    expect(sch.timelines.length).toBe(apps.length);
    expect(sch.end).toBeGreaterThan(0);
  });
});
