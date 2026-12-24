import path from "node:path";
import { describe, it, expect } from "vitest";
import { findNumbers, loadLedger, validateLedger, type LedgerFile } from "./validate";

const ledgerDir = path.resolve(__dirname, "../../../../content/ledger");
const TODAY = "2026-12-24";

const sources: LedgerFile = {
  name: "sources.yaml",
  data: {
    version: 1,
    sources: {
      li: { kind: "linkedin", title: "LinkedIn", ref: "https://example.com", retrieved: "2026-12-01" },
    },
  },
};

const claimFile = (claim: Record<string, unknown>): LedgerFile => ({
  name: "work.yaml",
  data: {
    version: 1,
    claims: [
      {
        id: "a-claim",
        claim: "Did a thing.",
        period: { start: "2024-05", end: "present" },
        skills: ["x"],
        strength: "production",
        visibility: "public",
        evidence: ["li"],
        ...claim,
      },
    ],
  },
});

const run = (...files: LedgerFile[]) => validateLedger(files, TODAY);

describe("findNumbers", () => {
  it("catches percentages, money, counts and decimals", () => {
    expect(findNumbers("cut effort 50%, saved $10,000, 125 of 211 PRs, model 5.5.")).toEqual([
      "50%",
      "$10,000",
      "125",
      "211",
      "5.5",
    ]);
  });

  it("skips bare years and digits glued to words", () => {
    expect(findNumbers("Since 2020, solved MAX-2-SAT and built F29 in Q3.")).toEqual([]);
  });
});

describe("validateLedger", () => {
  it("passes the real ledger", () => {
    const report = validateLedger(loadLedger(ledgerDir), TODAY);
    expect(report.errors).toEqual([]);
    expect(report.claimCount).toBeGreaterThan(20);
  });

  it("passes a claim with no numbers", () => {
    expect(run(sources, claimFile({})).errors).toEqual([]);
  });

  it("fails on an unsourced number", () => {
    const { errors } = run(sources, claimFile({ claim: "Cut effort by 50%." }));
    expect(errors).toEqual([expect.stringContaining('unsourced number "50%"')]);
  });

  it("passes when the number has a dated figure", () => {
    const { errors } = run(
      sources,
      claimFile({ claim: "Cut effort by 50%.", figures: [{ value: "50%", source: "li", as_of: "2026-12-01" }] }),
    );
    expect(errors).toEqual([]);
  });

  it("fails when a figure's source is undefined or not cited by the claim", () => {
    const undefinedSrc = run(
      sources,
      claimFile({ claim: "Cut 50%.", figures: [{ value: "50%", source: "nope", as_of: "2026-12-01" }] }),
    );
    expect(undefinedSrc.errors.join()).toContain("not defined in sources.yaml");
  });

  it("fails when a figure is missing its date or does not match the claim", () => {
    const { errors } = run(sources, claimFile({ claim: "Cut 50%.", figures: [{ value: "40%", source: "li" }] }));
    expect(errors.join("\n")).toContain('figure "40%" does not appear in the claim');
    expect(errors.join("\n")).toContain("as_of must be YYYY-MM-DD");
    expect(errors.join("\n")).toContain('unsourced number "50%"');
  });

  it("warns on stale figures without failing", () => {
    const report = run(
      sources,
      claimFile({ claim: "Top 500.", figures: [{ value: "500", source: "li", as_of: "2024-02-14" }] }),
    );
    expect(report.errors).toEqual([]);
    expect(report.warnings.join()).toContain("re-check before quoting");
  });

  it("rejects bad enums, missing evidence, bad periods and duplicate ids", () => {
    const bad = claimFile({ strength: "great", visibility: "secret", evidence: [], period: { start: "May 2024", end: "now" } });
    const { errors } = run(sources, bad, { ...claimFile({}), name: "other.yaml" });
    const text = errors.join("\n");
    expect(text).toContain("strength must be one of");
    expect(text).toContain("visibility must be one of");
    expect(text).toContain("needs at least one evidence source");
    expect(text).toContain("period.start must be");
    expect(text).toContain("period.end must be");
    expect(text).toContain("duplicate id");
  });

  it("fails a synthetic-only claim that carries a figure", () => {
    const { errors } = run(
      sources,
      claimFile({ visibility: "synthetic-only", claim: "Cut 50%.", figures: [{ value: "50%", source: "li", as_of: "2026-12-01" }] }),
    );
    expect(errors.join()).toContain("synthetic-only claims may not carry figures");
  });

  it("fails without sources.yaml", () => {
    expect(run(claimFile({})).errors).toContain("sources.yaml is missing");
  });
});
