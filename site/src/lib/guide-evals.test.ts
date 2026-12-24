// @vitest-environment node
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { against, evalsDir, loadCases, loadGates, loadLive, pct, range, rule, SUITES, type Rate } from "./guide-evals";

function dirWith(live: object): string {
  const dir = mkdtempSync(path.join(tmpdir(), "evals-"));
  mkdirSync(path.join(dir, "results"));
  copyFileSync(path.join(evalsDir, "cases.yaml"), path.join(dir, "cases.yaml"));
  writeFileSync(path.join(dir, "results/live.json"), JSON.stringify(live));
  return dir;
}

describe("guide evals data", () => {
  it("puts every case in a suite the page shows, and gives every gate a rule", () => {
    const { cases } = loadCases();
    const known = new Set(SUITES.map((s) => s.id));
    expect(cases.filter((c) => !known.has(c.suite))).toEqual([]);
    for (const g of loadGates()) expect(rule(g), g.id).not.toBe("at least 0%");
  });

  it("refuses a results file that is not a live run of a real model", () => {
    expect(() => loadLive(dirWith({ mode: "live", model: "fake" }))).toThrow(/not a live run/);
    expect(() => loadLive(dirWith({ mode: "dry", model: "claude-haiku-5-5" }))).toThrow(/not a live run/);
  });

  it("knows when the questions changed after the run", () => {
    const sha = createHash("sha256").update(readFileSync(path.join(evalsDir, "cases.yaml"))).digest("hex").slice(0, 12);
    expect(loadLive(dirWith({ mode: "live", model: "claude-haiku-5-5", cases_sha256: sha }))?.current).toBe(true);
    expect(loadLive(dirWith({ mode: "live", model: "claude-haiku-5-5", cases_sha256: "old" }))?.current).toBe(false);
  });

  it("never rounds a miss up to 100%", () => {
    expect([pct(1), pct(0.9996), pct(0.98), pct(0.9712)]).toEqual(["100%", "99.9%", "98%", "97.1%"]);
  });

  it("never shows a missed pass mark as met", () => {
    expect([against(192 / 196, 0.98), against(0.98, 0.98), against(0.9712, 0.98), against(0.97, undefined)]).toEqual(["97.96%", "98%", "97.1%", "97%"]);
    const r: Rate = { value: 0.9, k: 54, n: 60, lo: 0.7996, hi: 0.96, interval: "exact" };
    expect(range(r, { ...loadGates()[0], lower_min: 0.8 })).toBe("54 of 60; likely range 79.96% to 96%");
  });

  it("says what zero failures does and does not show", () => {
    const r: Rate = { value: 1, k: 60, n: 60, lo: 0.9404, hi: 1, interval: "exact", failure_bound: 0.0487 };
    expect(range(r)).toBe("no failures in 60: the true failure rate is likely under 4.9%");
    expect(range({ ...r, k: 57, lo: 0.861, hi: 0.99, failure_bound: undefined })).toBe("57 of 60; likely range 86.1% to 99%");
    // A bootstrap over flawless answers has no width; the page must not print "100% to 100%".
    const cited = { value: 1, k: 300, n: 300, lo: 1, hi: 1, interval: "bootstrap over questions", answers: r };
    expect(range(cited)).toBe("300 of 300 sentences; no misses in 60: the share of answers with one is likely under 4.9%");
  });
});
