import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";

/**
 * Evidence ledger check. See content/ledger/README.md for the schema.
 * One rule beyond the schema: a synthetic-only claim carries no figures,
 * because real employer numbers may never render.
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

/** Every field the schema knows. Anything else is a typo or a wish (`private: true`) that nothing would honour. */
const FIELDS = {
  sourcesFile: ["version", "sources"],
  claimsFile: ["version", "claims"],
  source: ["kind", "title", "ref", "retrieved", "note"],
  claim: ["id", "claim", "period", "skills", "strength", "visibility", "evidence", "figures", "notes"],
  period: ["start", "end"],
  figure: ["value", "source", "as_of"],
};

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
const asStr = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
/** For period only: YAML reads a bare year (`start: 2024`) as a number. */
const asPeriod = (v: unknown): string | undefined => (typeof v === "number" ? String(v) : asStr(v));
const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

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

  const knownOnly = (rec: Rec, known: string[], at: string) => {
    for (const key of Object.keys(rec)) if (!known.includes(key)) errors.push(`${at}: unknown field "${key}"`);
  };

  const sourceFile = files.find((f) => f.name === "sources.yaml");
  if (!sourceFile) {
    errors.push("sources.yaml is missing");
  } else if (!isRec(sourceFile.data) || !isRec(sourceFile.data.sources)) {
    errors.push("sources.yaml: expected a top-level `sources` map");
  } else {
    knownOnly(sourceFile.data, FIELDS.sourcesFile, "sources.yaml");
    if (sourceFile.data.version !== SCHEMA_VERSION)
      errors.push(`sources.yaml: version must be ${SCHEMA_VERSION}`);
    for (const [id, src] of Object.entries(sourceFile.data.sources)) {
      const at = `sources.yaml: ${id}`;
      if (!ID_RE.test(id)) errors.push(`${at}: id must be kebab-case`);
      if (!isRec(src)) {
        errors.push(`${at}: must be a map`);
        continue;
      }
      knownOnly(src, FIELDS.source, at);
      if (src.note !== undefined && !asStr(src.note)) errors.push(`${at}: note must be text`);
      if (!SOURCE_KINDS.includes(src.kind as (typeof SOURCE_KINDS)[number]))
        errors.push(`${at}: kind must be one of ${SOURCE_KINDS.join(", ")}`);
      for (const key of ["title", "ref"]) if (!isText(src[key])) errors.push(`${at}: missing ${key}`);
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
    knownOnly(doc, FIELDS.claimsFile, file.name);
    if (doc.version !== SCHEMA_VERSION) errors.push(`${file.name}: version must be ${SCHEMA_VERSION}`);

    doc.claims.forEach((raw, i) => {
      claimCount++;
      if (!isRec(raw)) {
        errors.push(`${file.name}[${i}]: claim must be a map`);
        return;
      }
      // Name the claim by whatever id was written, else by its position.
      const id = String(raw.id ?? "") || `#${i}`;
      const at = `${file.name}: ${id}`;
      knownOnly(raw, FIELDS.claim, at);
      if (raw.notes !== undefined && typeof raw.notes !== "string") errors.push(`${at}: notes must be text`);

      if (typeof raw.id !== "string" || !ID_RE.test(raw.id)) errors.push(`${at}: id must be kebab-case`);
      else if (claimIds.has(id)) errors.push(`${at}: duplicate id`);
      claimIds.add(id);

      const claim = asStr(raw.claim);
      if (!claim || !claim.trim()) errors.push(`${at}: missing claim`);

      if (!isRec(raw.period)) errors.push(`${at}: missing period {start, end}`);
      else {
        knownOnly(raw.period, FIELDS.period, `${at}: period`);
        const start = asPeriod(raw.period.start);
        const end = asPeriod(raw.period.end);
        if (!start || !PERIOD_RE.test(start)) errors.push(`${at}: period.start must be YYYY or YYYY-MM`);
        if (!end || (end !== "present" && !PERIOD_RE.test(end)))
          errors.push(`${at}: period.end must be YYYY, YYYY-MM or present`);
        // Compare at the coarser precision: 2024-05 to 2024 is within one year, not backwards.
        const n = Math.min(start?.length ?? 0, end?.length ?? 0);
        if (start && end && end !== "present" && end.slice(0, n) < start.slice(0, n)) errors.push(`${at}: period ends before it starts`);
      }

      if (!Array.isArray(raw.skills) || raw.skills.length === 0) errors.push(`${at}: skills must be a non-empty list`);
      else if (!raw.skills.every(isText)) errors.push(`${at}: every skill must be text`);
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
        knownOnly(fig, FIELDS.figure, `${at}: figures[${j}]`);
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
      if (raw.visibility === "synthetic-only" && figures.length > 0)
        errors.push(`${at}: synthetic-only claims may not carry figures (employer numbers never render)`);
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
    .map((name) => {
      try {
        return { name, data: parse(fs.readFileSync(path.join(dir, name), "utf8")) };
      } catch (e) {
        // The parser quotes the offending line (a repeated key, say) but not which file it is in.
        throw new Error(`${name}: ${(e as Error).message}`);
      }
    });
}
