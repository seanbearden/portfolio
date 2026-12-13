import path from "node:path";
import { loadLedger, validateLedger, type LedgerFile } from "./validate";

/** Build-time access to content/ledger. Server-side only (reads the filesystem). */

export type Strength = "production" | "shipped-demo" | "studied";
export type Visibility = "public" | "synthetic-only" | "private";

export interface Figure { value: string; source: string; as_of: string }
export interface Claim {
  id: string;
  claim: string;
  period: { start: string; end: string };
  skills: string[];
  strength: Strength;
  visibility: Visibility;
  evidence: string[];
  figures?: Figure[];
  /** Which ledger file it came from, without .yaml: work, ai-engineering, ... */
  group: string;
}
export interface Source { id: string; kind: string; title: string; ref: string; retrieved: string }

/** Builds and tests run from site/, so the ledger is one level up. */
export const LEDGER_DIR = path.resolve(process.cwd(), "../content/ledger");

export interface Ledger {
  claims: Map<string, Claim>;
  sources: Map<string, Source>;
}

export function buildLedger(files: LedgerFile[]): Ledger {
  const claims = new Map<string, Claim>();
  const sources = new Map<string, Source>();
  for (const f of files) {
    const data = f.data as { sources?: Record<string, Omit<Source, "id">>; claims?: Omit<Claim, "group">[] };
    if (f.name === "sources.yaml") {
      for (const [id, s] of Object.entries(data.sources ?? {})) {
        sources.set(id, { id, kind: s.kind, title: s.title, ref: s.ref, retrieved: String(s.retrieved) });
      }
      continue;
    }
    const group = f.name.replace(/\.ya?ml$/, "");
    for (const c of data.claims ?? []) {
      // Keep only the fields that may render: `notes` never leaves the ledger.
      claims.set(c.id, {
        id: c.id,
        claim: c.claim,
        period: { start: String(c.period.start), end: String(c.period.end) },
        skills: c.skills,
        strength: c.strength,
        visibility: c.visibility,
        evidence: c.evidence,
        figures: c.figures,
        group,
      });
    }
  }
  return { claims, sources };
}

let cached: Ledger | null = null;

/** The ledger, validated. Throws (failing the build) on any ledger error. */
export function ledger(dir = LEDGER_DIR): Ledger {
  if (cached && dir === LEDGER_DIR) return cached;
  const files = loadLedger(dir);
  const { errors } = validateLedger(files, new Date().toISOString().slice(0, 10));
  if (errors.length) throw new Error(`[ledger] ${errors.length} error(s):\n  ${errors.join("\n  ")}`);
  const l = buildLedger(files);
  if (dir === LEDGER_DIR) cached = l;
  return l;
}

/** A claim that may appear on the site. Unknown or private ids fail the build. */
export function citable(id: string, l: Ledger = ledger()): Claim {
  const c = l.claims.get(id);
  if (!c) throw new Error(`[ledger] unknown claim id "${id}"`);
  if (c.visibility === "private") throw new Error(`[ledger] claim "${id}" is private and may not render on the site`);
  return c;
}

/** Every claim that may render, in ledger order. */
export function publicClaims(l: Ledger = ledger()): Claim[] {
  return [...l.claims.values()].filter((c) => c.visibility !== "private");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function fmt(p: string): string {
  if (p === "present") return "present";
  const [y, m] = p.split("-");
  return m ? `${MONTHS[Number(m) - 1]} ${y}` : y;
}

export function formatPeriod({ start, end }: Claim["period"]): string {
  return start === end ? fmt(start) : `${fmt(start)} – ${fmt(end)}`;
}

/** A source as a reader may see it. Sean's statements cite him, not internal notes. */
export function sourceLabel(s: Source): { text: string; href?: string } {
  if (s.kind === "sean-statement") return { text: `${s.title} (Sean Bearden, ${fmt(s.retrieved.slice(0, 7))})` };
  return /^https?:\/\//.test(s.ref) ? { text: s.title, href: s.ref } : { text: s.title };
}

export const STRENGTH_LABEL: Record<Strength, string> = {
  production: "Production",
  "shipped-demo": "Public artifact",
  studied: "Studied",
};
