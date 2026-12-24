/** A published Fit Brief as GET /api/fit/{slug} returns it (guide/guide_service/fit/brief.py, publication()). */
export type Verdict = "demonstrated" | "transferable" | "gap" | "no_evidence";

export interface Evidence {
  claim: string;
  period: string;
  start: string;
  end: string;
  strength: "production" | "shipped-demo" | "studied";
  synthetic_only: boolean;
}
export interface Brief {
  version: 1;
  role: string;
  org: string;
  published_on: string;
  read: string[];
  rows: { id: string; label: string; requirement: string; must_have: boolean; verdict: Verdict; cites: string[]; note: string }[];
  case_against: { doubt: string; answer: string; cites: string[] }[];
  how_to_verify: { about: string; question: string }[];
  evidence: Record<string, Evidence>;
}

export const VERDICTS: Record<Verdict, { label: string; means: string }> = {
  demonstrated: { label: "Demonstrated", means: "At least one cited entry ran in production" },
  transferable: { label: "Transferable", means: "Related work, with the translation spelled out" },
  gap: { label: "Gap", means: "Not done, with the closest work and a plan" },
  no_evidence: { label: "Not in the record", means: "The evidence ledger is silent" },
};

/** "/fit/acme-head-of-ai-…" -> its slug. */
export const slugOf = (path: string) => path.match(/^\/fit\/([a-z0-9-]+)\/?$/)?.[1] ?? null;

/** Months since year 0. A bare year starts in January and ends in December; "present" is `now`. */
export function monthIndex(p: string, edge: "start" | "end", now: Date): number {
  if (p === "present") return now.getUTCFullYear() * 12 + now.getUTCMonth();
  const [y, m] = p.split("-").map(Number);
  return y * 12 + (m ? m - 1 : edge === "start" ? 0 : 11);
}

export interface Bar { id: string; claim: string; period: string; left: number; width: number }

/** The cited entries on one time axis, oldest first. `left` and `width` are percentages of the axis. */
export function timeline(evidence: Brief["evidence"], now: Date): { bars: Bar[]; years: { year: number; left: number }[] } {
  const spans = Object.entries(evidence)
    .map(([id, e]) => ({ id, claim: e.claim, period: e.period, from: monthIndex(e.start, "start", now), to: monthIndex(e.end, "end", now) + 1 }))
    .sort((a, b) => a.from - b.from || a.to - b.to || a.id.localeCompare(b.id));
  if (!spans.length) return { bars: [], years: [] };
  const first = Math.floor(spans[0].from / 12) * 12;
  const last = Math.ceil(Math.max(...spans.map((s) => s.to)) / 12) * 12;
  const pct = (m: number) => ((m - first) / (last - first)) * 100;
  const count = (last - first) / 12;
  const step = Math.ceil(count / 6); // at most six year labels, so they fit a phone
  const years = Array.from({ length: Math.ceil(count / step) }, (_, i) => ({ year: first / 12 + i * step, left: pct(first + i * step * 12) }));
  return { bars: spans.map((s) => ({ id: s.id, claim: s.claim, period: s.period, left: pct(s.from), width: pct(s.to) - pct(s.from) })), years };
}

export class NoBrief extends Error {}

export async function fetchBrief(slug: string): Promise<Brief> {
  const r = await fetch(`/api/fit/${slug}`, { headers: { accept: "application/json" } });
  if (r.status === 404) throw new NoBrief();
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as Brief;
}
