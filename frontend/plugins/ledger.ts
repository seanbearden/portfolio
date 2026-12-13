import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import type { Plugin } from "vite";

/**
 * Evidence ledger check. See content/ledger/README.md for the schema.
 *
 * The rule that matters most: every number in a claim must be listed in that
 * claim's `figures`, with a source the ledger defines and the date it was checked.
 */

export const STRENGTHS = ["production", "shipped-demo", "studied"] as const;
export const VISIBILITIES = ["public", "synthetic-only", "private"] as const;
export const SOURCE_KINDS = [
  "linkedin",
  "sean-statement",
  "github-search",
  "repo",
  "video",
  "publication",
  "site-content",
  "profile",
  "url",
] as const;

export const SCHEMA_VERSION = 1;
/** Figures older than this many days produce a warning, not a failure. */
export const STALE_DAYS = 180;

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PERIOD_RE = /^\d{4}(?:-(0[1-9]|1[0-2]))?$/;

/**
 * Numbers a reader would take as a figure: "50%", "$10,000", "125", "5.5".
 * Skipped: digits glued to a letter or hyphen ("F29", "MAX-2-SAT", "Q3"), and a
 * bare four-digit year from 1900 to 2099. Spelled-out numbers ("two") are not caught.
 */
const NUMBER_RE = /(?<![\p{L}\d.,-])\$?\d[\d,]*(?:\.\d+)?%?(?![\p{L}\d-])/gu;
const YEAR_RE = /^(19|20)\d{2}$/;

export function findNumbers(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(NUMBER_RE)) {
    const token = m[0].replace(/[.,]+$/, "");
    if (YEAR_RE.test(token)) continue;
    found.push(token);
  }
  return found;
}

export interface LedgerFile {
  name: string;
  data: unknown;
}

export interface LedgerReport {
  errors: string[];
  warnings: string[];
  claimCount: number;
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const asStr = (v: unknown): string | undefined =>
  typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined;

function daysBetween(isoA: string, isoB: string): number {
  return (Date.parse(isoB) - Date.parse(isoA)) / 86_400_000;
}

export function validateLedger(files: LedgerFile[], today: string): LedgerReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const sources = new Map<string, Rec>();
  const claimIds = new Set<string>();
  const usedSources = new Set<string>();
  let claimCount = 0;

  const sourceFile = files.find((f) => f.name === "sources.yaml");
  if (!sourceFile) {
    errors.push("sources.yaml is missing");
  } else if (!isRec(sourceFile.data) || !isRec(sourceFile.data.sources)) {
    errors.push("sources.yaml: expected a top-level `sources` map");
  } else {
    if (sourceFile.data.version !== SCHEMA_VERSION)
      errors.push(`sources.yaml: version must be ${SCHEMA_VERSION}`);
    for (const [id, src] of Object.entries(sourceFile.data.sources)) {
      const at = `sources.yaml: ${id}`;
      if (!ID_RE.test(id)) errors.push(`${at}: id must be kebab-case`);
      if (!isRec(src)) {
        errors.push(`${at}: must be a map`);
        continue;
      }
      if (!SOURCE_KINDS.includes(src.kind as (typeof SOURCE_KINDS)[number]))
        errors.push(`${at}: kind must be one of ${SOURCE_KINDS.join(", ")}`);
      for (const key of ["title", "ref"]) if (!asStr(src[key])) errors.push(`${at}: missing ${key}`);
      const retrieved = asStr(src.retrieved);
      if (!retrieved || !DATE_RE.test(retrieved)) errors.push(`${at}: retrieved must be YYYY-MM-DD`);
      else if (retrieved > today) errors.push(`${at}: retrieved ${retrieved} is in the future`);
      sources.set(id, src);
    }
  }

  for (const file of files) {
    if (file.name === "sources.yaml") continue;
    const doc = file.data;
    if (!isRec(doc) || !Array.isArray(doc.claims)) {
      errors.push(`${file.name}: expected a top-level \`claims\` list`);
      continue;
    }
    if (doc.version !== SCHEMA_VERSION) errors.push(`${file.name}: version must be ${SCHEMA_VERSION}`);

    doc.claims.forEach((raw, i) => {
      claimCount++;
      if (!isRec(raw)) {
        errors.push(`${file.name}[${i}]: claim must be a map`);
        return;
      }
      const id = asStr(raw.id) ?? `#${i}`;
      const at = `${file.name}: ${id}`;

      if (!ID_RE.test(id)) errors.push(`${at}: id must be kebab-case`);
      else if (claimIds.has(id)) errors.push(`${at}: duplicate id`);
      claimIds.add(id);

      const claim = asStr(raw.claim);
      if (!claim || !claim.trim()) errors.push(`${at}: missing claim`);

      if (!isRec(raw.period)) errors.push(`${at}: missing period {start, end}`);
      else {
        const start = asStr(raw.period.start);
        const end = asStr(raw.period.end);
        if (!start || !PERIOD_RE.test(start)) errors.push(`${at}: period.start must be YYYY or YYYY-MM`);
        if (!end || (end !== "present" && !PERIOD_RE.test(end)))
          errors.push(`${at}: period.end must be YYYY, YYYY-MM or present`);
        if (start && end && end !== "present" && end < start) errors.push(`${at}: period ends before it starts`);
      }

      if (!Array.isArray(raw.skills) || raw.skills.length === 0) errors.push(`${at}: skills must be a non-empty list`);
      if (!STRENGTHS.includes(raw.strength as (typeof STRENGTHS)[number]))
        errors.push(`${at}: strength must be one of ${STRENGTHS.join(", ")}`);
      if (!VISIBILITIES.includes(raw.visibility as (typeof VISIBILITIES)[number]))
        errors.push(`${at}: visibility must be one of ${VISIBILITIES.join(", ")}`);

      const evidence = Array.isArray(raw.evidence) ? raw.evidence.map(asStr) : [];
      if (evidence.length === 0) errors.push(`${at}: needs at least one evidence source`);
      for (const ev of evidence) {
        if (!ev || !sources.has(ev)) errors.push(`${at}: evidence "${ev}" is not defined in sources.yaml`);
        else usedSources.add(ev);
      }

      // The core rule: no number without a dated, defined source.
      const figures = raw.figures === undefined ? [] : raw.figures;
      if (!Array.isArray(figures)) {
        errors.push(`${at}: figures must be a list`);
        return;
      }
      const listed = new Map<string, Rec>();
      figures.forEach((fig, j) => {
        if (!isRec(fig)) {
          errors.push(`${at}: figures[${j}] must be a map`);
          return;
        }
        const value = asStr(fig.value);
        const source = asStr(fig.source);
        const asOf = asStr(fig.as_of);
        if (!value) errors.push(`${at}: figures[${j}] missing value`);
        else {
          listed.set(value, fig);
          if (claim && !findNumbers(claim).includes(value))
            errors.push(`${at}: figure "${value}" does not appear in the claim`);
        }
        if (!source || !sources.has(source))
          errors.push(`${at}: figure "${value}" source "${source}" is not defined in sources.yaml`);
        else if (!evidence.includes(source))
          errors.push(`${at}: figure "${value}" source "${source}" is not in this claim's evidence`);
        if (!asOf || !DATE_RE.test(asOf)) errors.push(`${at}: figure "${value}" as_of must be YYYY-MM-DD`);
        else if (daysBetween(asOf, today) > STALE_DAYS)
          warnings.push(`${at}: figure "${value}" was last checked ${asOf}; re-check before quoting`);
      });
      if (claim) {
        for (const n of findNumbers(claim)) {
          if (!listed.has(n)) errors.push(`${at}: unsourced number "${n}" (add it to figures with a source and as_of)`);
        }
      }
    });
  }

  for (const id of sources.keys()) {
    if (!usedSources.has(id)) warnings.push(`sources.yaml: ${id} is not cited by any claim`);
  }

  return { errors, warnings, claimCount };
}

export function loadLedger(dir: string): LedgerFile[] {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".yaml") || f.endsWith(".yml"))
    .sort()
    .map((name) => ({ name, data: parse(fs.readFileSync(path.join(dir, name), "utf8")) }));
}

/** Fails `vite build` on any ledger error; in dev it only warns. */
export function ledgerPlugin(options: { dir: string; today?: () => string }): Plugin {
  let command: "build" | "serve" = "build";
  return {
    name: "evidence-ledger",
    configResolved(config) {
      command = config.command;
    },
    buildStart() {
      const today = options.today?.() ?? new Date().toISOString().slice(0, 10);
      const { errors, warnings, claimCount } = validateLedger(loadLedger(options.dir), today);
      for (const w of warnings) this.warn(`[ledger] ${w}`);
      if (errors.length === 0) return;
      const msg = `[ledger] ${errors.length} error(s) in ${claimCount} claims:\n  ${errors.join("\n  ")}`;
      if (command === "build") this.error(msg);
      else this.warn(msg);
    },
  };
}
