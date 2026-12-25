import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { parse } from "yaml";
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

const base = {
  id: "a-claim",
  claim: "Did a thing.",
  period: { start: "2024-05", end: "present" },
  skills: ["x"],
  strength: "production",
  visibility: "public",
  evidence: ["li"],
};

/** One claim written as YAML text, so that YAML's own spellings are what gets tested. */
const yamlClaim = (extra: string): LedgerFile => ({
  name: "work.yaml",
  data: parse(
    `version: 1\nclaims:\n  - id: a-claim\n    claim: Did a thing.\n    period: { start: 2024, end: present }\n` +
      `    skills: [x]\n    strength: production\n    visibility: public\n    evidence: [li]\n    ${extra}\n`,
  ),
});

describe("validateLedger at its edges", () => {
  it.each<[string, Record<string, unknown>, string]>([
    ["no evidence field", { evidence: undefined }, "needs at least one evidence source"],
    ["an empty evidence list", { evidence: [] }, "needs at least one evidence source"],
    ["an empty source id", { evidence: [""] }, 'evidence "" is not defined'],
    ["evidence that is not a list", { evidence: "li" }, "needs at least one evidence source"],
    ["a number as evidence", { evidence: [5] }, "is not defined"],
    ["a number as claim", { claim: 2020 }, "missing claim"],
    ["a blank claim", { claim: "  " }, "missing claim"],
    ["a period that is text", { period: "2024" }, "missing period"],
    ["skills that are text", { skills: "x" }, "skills must be a non-empty list"],
    ["a skill that is a number", { skills: [1] }, "every skill must be text"],
    ["a list as strength", { strength: ["production"] }, "strength must be one of"],
    ["a boolean as visibility", { visibility: true }, "visibility must be one of"],
    ["a capitalised visibility", { visibility: "Private" }, "visibility must be one of"],
    ["figures that are a map", { figures: {} }, "figures must be a list"],
    ["a figure that is text", { figures: ["50%"] }, "figures[0] must be a map"],
    ["a number as figure value", { claim: "Top 500.", figures: [{ value: 500, source: "li", as_of: "2026-12-01" }] }, "missing value"],
    ["an empty figure source", { claim: "Top 500.", figures: [{ value: "500", source: "", as_of: "2026-12-01" }] }, 'source "" is not defined'],
    ["notes that are a list", { notes: ["a"] }, "notes must be text"],
    ["an unknown field", { visiblity: "private" }, 'unknown field "visiblity"'],
    ["an unknown period field", { period: { start: "2024", end: "present", ended: "2025" } }, 'unknown field "ended"'],
    ["an unknown figure field", { claim: "Top 500.", figures: [{ value: "500", source: "li", as_of: "2026-12-01", asof: "x" }] }, 'unknown field "asof"'],
  ])("rejects %s, naming the file and the id", (_, patch, message) => {
    const { errors } = run(sources, claimFile(patch));
    expect(errors).toContainEqual(expect.stringMatching(/^work\.yaml: a-claim: /));
    expect(errors.join("\n")).toContain(message);
  });

  it.each(["A-Claim", "a claim", "a_claim", "-a", "a-", "a--b", "a.b", "a/b", "é", "a-claim\n", 123, true])(
    "rejects the id %j",
    (id) => {
      expect(run(sources, claimFile({ id })).errors).toContain(`work.yaml: ${id}: id must be kebab-case`);
    },
  );

  it.each(["", null, undefined])("names a claim with id %j by its position", (id) => {
    expect(run(sources, claimFile({ id })).errors).toContain("work.yaml: #0: id must be kebab-case");
  });

  it.each([
    "private: true",
    "private: True",
    "private: TRUE",
    "private: yes",
    "private: on",
    'private: "true"',
    "private: 'yes'",
    "private: false",
    "Private: true",
    '"private": true',
    "<<: { visibility: private }",
  ])("rejects `%s` instead of publishing the claim anyway", (line) => {
    const key = line.startsWith("<<") ? "<<" : line.startsWith("Private") ? "Private" : "private";
    expect(run(sources, yamlClaim(line)).errors).toContain(`work.yaml: a-claim: unknown field "${key}"`);
  });

  it("accepts a bare year and a year-only end in the start month's year", () => {
    expect(run(sources, yamlClaim("notes: fine")).errors).toEqual([]);
    expect(run(sources, claimFile({ period: { start: "2024-05", end: "2024" } })).errors).toEqual([]);
    expect(run(sources, claimFile({ period: { start: "2024-05", end: "2023" } })).errors.join()).toContain("ends before");
  });

  it("rejects an empty claims file and an empty sources file, naming the file", () => {
    expect(run(sources, { name: "work.yaml", data: parse("") }).errors).toContain("work.yaml: expected a top-level `claims` list");
    expect(run({ name: "sources.yaml", data: parse("") }).errors).toContain("sources.yaml: expected a top-level `sources` map");
  });

  it("rejects an id defined in two files, naming the second", () => {
    const { errors } = run(sources, claimFile({}), { ...claimFile({}), name: "projects.yaml" });
    expect(errors).toEqual(["projects.yaml: a-claim: duplicate id"]);
  });

  it.each<[string, unknown, string]>([
    ["a blank title", { title: " " }, "missing title"],
    ["an empty ref", { ref: "" }, "missing ref"],
    ["a number as ref", { ref: 5 }, "missing ref"],
    ["an unknown field", { private: true }, 'unknown field "private"'],
  ])("rejects a source with %s", (_, patch, message) => {
    const li = { kind: "url", title: "T", ref: "https://x", retrieved: "2026-12-01", ...(patch as object) };
    const { errors } = run({ name: "sources.yaml", data: { version: 1, sources: { li } } }, { name: "work.yaml", data: { version: 1, claims: [base] } });
    expect(errors).toContain(`sources.yaml: li: ${message}`);
  });

  it("rejects unknown top-level fields", () => {
    const { errors } = run(sources, { name: "work.yaml", data: { version: 1, claims: [], visibility: "private" } });
    expect(errors).toContain('work.yaml: unknown field "visibility"');
  });
});

describe("loadLedger", () => {
  it.each([
    ["work.yaml", "claims:\n  - id: a-claim\n    visibility: private\n    visibility: public\n", "visibility: public"],
    ["sources.yaml", "sources:\n  li: { kind: url }\n  li: { kind: repo }\n", "li: { kind: repo }"],
  ])("names %s and quotes the line when YAML itself rejects a repeated key", (name, text, line) => {
    const dir = mkdtempSync(path.join(tmpdir(), "ledger-"));
    writeFileSync(path.join(dir, name), text);
    expect(() => loadLedger(dir)).toThrow(`${name}: `);
    expect(() => loadLedger(dir)).toThrow(line);
  });
});
