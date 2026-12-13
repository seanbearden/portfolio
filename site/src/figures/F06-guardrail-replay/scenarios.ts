/**
 * F6 scenarios: an agent makes a plausible mistake and one of this repo's
 * guards stops it. The guard output is not typed in by hand: `run()` calls the
 * real guard at build time on a copy of the real ledger with the mistake
 * applied, so the replay shows exactly what CI would print.
 */
import { buildLedger, citable, LEDGER_DIR } from "@/lib/ledger";
import { loadLedger, validateLedger, type LedgerFile } from "@/lib/ledger/validate";

export interface Scenario {
  key: string;
  title: string;
  /** What the agent tried, as terminal lines. */
  attempt: string[];
  /** The guard that stopped it and where it lives in the repo. */
  guard: { name: string; file: string };
  /** One sentence on why the rule exists. */
  why: string;
  /** Runs the real guard and returns its output lines. */
  run(): string[];
}

type Claims = { claims: Record<string, unknown>[] };

function withEdit(file: string, id: string, patch: Record<string, unknown>): LedgerFile[] {
  return loadLedger(LEDGER_DIR).map((f) => {
    if (f.name !== file) return f;
    const data = structuredClone(f.data) as Claims;
    const c = data.claims.find((x) => x.id === id);
    if (!c) throw new Error(`[F6] scenario claim ${id} is gone from ${file}`);
    Object.assign(c, patch);
    return { ...f, data };
  });
}

function ledgerErrors(files: LedgerFile[]): string[] {
  const { errors } = validateLedger(files, new Date().toISOString().slice(0, 10));
  if (!errors.length) throw new Error("[F6] the guard let the mistake through; the scenario no longer demonstrates it");
  return errors.map((e) => `[ledger] ${e}`);
}

export const SCENARIOS: Scenario[] = [
  {
    key: "unsourced-number",
    title: "A number with no source",
    attempt: [
      "$ agent: tighten the Cash Lane reporting claim",
      "~ content/ledger/work.yaml",
      '- claim: Runs automated daily, weekly and monthly reporting and KPI feeds on Google Cloud, ...',
      "+ claim: Cut reporting time 80% with automated KPI feeds on Google Cloud.",
      "$ npm run build",
    ],
    guard: { name: "Evidence ledger check", file: "site/src/lib/ledger/validate.ts" },
    why: "Every number the site states needs a source and the date it was checked.",
    run: () =>
      ledgerErrors(
        withEdit("work.yaml", "cashlane-reporting-infra", {
          claim: "Cut reporting time 80% with automated KPI feeds on Google Cloud.",
        }),
      ),
  },
  {
    key: "synthetic-figure",
    title: "A real employer number on a synthetic-only claim",
    attempt: [
      "$ agent: add the result to the underwriting claim",
      "~ content/ledger/work.yaml  (valmar-decision-tree-underwriting, visibility: synthetic-only)",
      '+ figures: [{ value: "50%", source: linkedin-experience, as_of: 2026-12-13 }]',
      "$ npm run build",
    ],
    guard: { name: "Evidence ledger check", file: "site/src/lib/ledger/validate.ts" },
    why: "Employer work appears only as general methods and synthetic data, so no company figure may render.",
    run: () =>
      ledgerErrors(
        withEdit("work.yaml", "valmar-decision-tree-underwriting", {
          figures: [{ value: "50%", source: "linkedin-experience", as_of: "2026-12-13" }],
        }),
      ),
  },
  {
    key: "private-claim",
    title: "Citing a private claim on a page",
    attempt: [
      "$ agent: cite a private entry on the About page",
      "~ site/src/pages/about.astro",
      '+ <Claim id="example-private-claim" />',
      "$ npm run build",
    ],
    guard: { name: "Citable-claim guard", file: "site/src/lib/ledger/index.ts" },
    why: "Private entries may inform a brief Sean reviews by hand, and never render on the site.",
    // The real ledger plus one stand-in private entry: the replay must not
    // print the id of a real private claim (the build's leak check forbids it).
    run: () => {
      const files = loadLedger(LEDGER_DIR);
      const work = files.find((f) => f.name === "work.yaml")!;
      const data = structuredClone(work.data) as Claims;
      data.claims.push({
        id: "example-private-claim",
        claim: "Stand-in for a private entry.",
        period: { start: "2024", end: "present" },
        skills: ["example"],
        strength: "production",
        visibility: "private",
        evidence: ["linkedin-experience"],
      });
      const l = buildLedger(files.map((f) => (f === work ? { ...work, data } : f)));
      try {
        citable("example-private-claim", l);
      } catch (e) {
        return [(e as Error).message, "build failed: 1 page could not render"];
      }
      throw new Error("[F6] the citable-claim guard let a private claim through");
    },
  },
];

export interface ScenarioView {
  key: string;
  title: string;
  attempt: string[];
  output: string[];
  guard: { name: string; file: string };
  why: string;
}

/** Runs every guard. Called at build time; the island receives plain data. */
export function scenarioViews(): ScenarioView[] {
  return SCENARIOS.map(({ run, ...s }) => ({ ...s, output: run() }));
}
