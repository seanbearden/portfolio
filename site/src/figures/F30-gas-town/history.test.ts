import { describe, expect, it } from "vitest";
import { citable } from "@/lib/ledger";
import { byMonth, describeMonth, pulls, tally } from "./history";

describe("F30 Gas Town history", () => {
  it("matches the counts the ledger claims", () => {
    const values = citable("gastown-contributor").figures!.map((f) => f.value);
    expect(values).toEqual([String(tally(pulls).merged), String(pulls.length)]);
  });
  it("puts every pull request in one month and keeps the empty months", () => {
    const months = byMonth();
    expect(months.reduce((n, m) => n + m.pulls.length, 0)).toBe(pulls.length);
    expect(months.map((m) => m.key)).toEqual(["02", "03", "04", "05", "06", "07", "08", "09", "10", "11"].map((m) => `2026-${m}`));
    expect(describeMonth(months[8])).toBe("October: none opened.");
  });
});
