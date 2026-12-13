import { describe, expect, it } from "vitest";
import { ledger, publicClaims } from "@/lib/ledger";
import { buildBands, toMonth } from "./model";

const TODAY = new Date("2026-12-13T00:00:00Z");

describe("F23 skill trajectory model", () => {
  it("maps every public skill in the real ledger to a family", () => {
    expect(() => buildBands(publicClaims(ledger()), TODAY)).not.toThrow();
  });

  it("puts the newest family first and orders segments by start", () => {
    const bands = buildBands(publicClaims(ledger()), TODAY);
    expect(bands.length).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < bands.length; i++) expect(bands[i - 1].first).toBeGreaterThanOrEqual(bands[i].first);
    for (const b of bands) for (let i = 1; i < b.segments.length; i++) expect(b.segments[i].start).toBeGreaterThanOrEqual(b.segments[i - 1].start);
  });

  it("converts periods to months, treating a bare year as the whole year", () => {
    expect(toMonth("2010-01", TODAY)).toBe(0);
    expect(toMonth("2020", TODAY)).toBe(120);
    expect(toMonth("present", TODAY)).toBe(203);
    const [band] = buildBands(
      [{ id: "x", claim: "x", period: { start: "2020", end: "2020" }, skills: ["physics"], strength: "production", visibility: "public", evidence: [], group: "research" }],
      TODAY,
    );
    expect(band.segments[0].end - band.segments[0].start).toBe(12);
  });

  it("fails loudly on a skill with no family", () => {
    expect(() =>
      buildBands([{ id: "y", claim: "y", period: { start: "2024", end: "present" }, skills: ["juggling"], strength: "studied", visibility: "public", evidence: [], group: "projects" }], TODAY),
    ).toThrow(/juggling/);
  });
});
