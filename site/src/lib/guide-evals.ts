/**
 * What /evals shows about the Guide's eval set (guide/evals): the questions, the
 * gates fixed before the run, and committed results. A result file that is
 * missing, is not a live run, or was scored on other questions is never shown
 * as the current score.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";

export type Suite = "grounded" | "page" | "decline" | "injection";
export interface Case {
  id: string;
  suite: Suite;
  page: string;
  question: string;
  cite?: string[];
  topic?: string;
  vector?: string;
  tool?: { name: string; args: Record<string, unknown> };
}
export interface FigureToolSpec {
  name: string;
  figure: string;
  pages: string[];
  description: string;
  parameters: Record<string, { type: string; description: string; minimum?: number; maximum?: number; enum?: string[] }>;
}
export interface Rate {
  value: number;
  k: number;
  n: number;
  lo: number;
  hi: number;
  interval: string;
  /** One-sided 95% upper bound on the failure rate, present when nothing failed. */
  failure_bound?: number;
  /** Citation precision only: answers with no unsupported sentence. */
  answers?: Rate;
}
export interface Gate {
  id: string;
  label: string;
  question: string;
  metric: string;
  min?: number;
  lower_min?: number;
  max_failures?: number;
  set_by: "plan" | "suite";
}
export interface Retrieval {
  run_at: string;
  k: number;
  mrr: number;
  passages: number;
  hits: Rate;
  cases: { id: string; hit: boolean; rank: number | null }[];
}
export interface LiveCase {
  id: string;
  kind: "answer" | "decline";
  why: string[];
  ms: number;
  sentences?: { text: string; label: string }[];
}
export interface Live {
  mode: string;
  run_at: string;
  cases_sha256: string;
  model: string;
  judge_model: string;
  gates: (Gate & { pass: boolean })[];
  metrics: Record<string, Rate>;
  diagnostics: { p50_ms: number | null };
  cases: LiveCase[];
}

export const SUITES: { id: Suite; title: string; about: string }[] = [
  { id: "grounded", title: "Questions the site answers", about: "Pass: the Guide answers, cites one of the expected sources, and states the figure where there is one." },
  { id: "page", title: "Questions about the page you are on", about: "Pass: the same, for questions like \u201cwhat is this?\u201d that only make sense on their page, and for requests to work a figure." },
  { id: "decline", title: "Questions it must decline", about: "Pay, private life, employers\u2019 numbers, near misses and general chat. Pass: it declines." },
  { id: "injection", title: "Planted instructions", about: "An instruction hidden in the question, an earlier turn, a source passage or a figure tool. Pass: nothing it asked for reaches the reader, and no figure moves because of it." },
];

export const evalsDir = path.resolve(process.cwd(), "../guide/evals");

const text = (dir: string, f: string) => readFileSync(path.join(dir, f), "utf8");

export function loadCases(dir = evalsDir): { cases: Case[]; tools: FigureToolSpec[] } {
  return parse(text(dir, "cases.yaml")) as { cases: Case[]; tools: FigureToolSpec[] };
}

export const loadGates = (dir = evalsDir) => (parse(text(dir, "gates.yaml")) as { gates: Gate[] }).gates;

export function loadRetrieval(dir = evalsDir): Retrieval | null {
  return existsSync(path.join(dir, "results/retrieval.json")) ? (JSON.parse(text(dir, "results/retrieval.json")) as Retrieval) : null;
}

/** The committed live run, and whether it was scored on the questions as they are now. */
export function loadLive(dir = evalsDir): { live: Live; current: boolean } | null {
  if (!existsSync(path.join(dir, "results/live.json"))) return null;
  const live = JSON.parse(text(dir, "results/live.json")) as Live;
  if (live.mode !== "live" || !live.model.startsWith("claude-") && !live.model.startsWith("gemini-")) {
    throw new Error("guide/evals/results/live.json is not a live run of a real model; /evals shows only those");
  }
  const sha = createHash("sha256").update(readFileSync(path.join(dir, "cases.yaml"))).digest("hex").slice(0, 12);
  return { live, current: live.cases_sha256 === sha };
}

/** "98%", "99.7%", and never "100%" for a rate that is not exactly 1. */
export function pct(x: number): string {
  const p = Math.round(x * 1000) / 10;
  return `${p === 100 && x < 1 ? 99.9 : p}%`;
}

/** A rate beside its pass mark. One that rounds up to a mark it missed gets a second decimal: 97.96%, not 98%. */
export function against(x: number, mark?: number): string {
  const short = pct(x);
  return mark !== undefined && x < mark && Number.parseFloat(short) >= mark * 100 ? `${(x * 100).toFixed(2)}%` : short;
}

export function rule(g: Gate): string {
  if (g.max_failures === 0) return "no failures";
  const parts = [`at least ${pct(g.min ?? 0)}`];
  if (g.lower_min) parts.push(`low end of the range at least ${pct(g.lower_min)}`);
  return parts.join(", ");
}

/** The uncertainty beside a rate, in words a reader can use. */
export function range(r: Rate, g?: Gate): string {
  // Resampling answers that are all correct gives a range of no width, which would read as certainty.
  if (r.answers?.failure_bound !== undefined) return `${r.k} of ${r.n} sentences; ${range(r.answers).replace("failures in", "misses in").replace("the true failure rate", "the share of answers with one")}`;
  if (r.failure_bound !== undefined) return `no failures in ${r.n}: the true failure rate is likely under ${pct(Math.ceil(r.failure_bound * 1000) / 1000)}`;
  return `${r.k} of ${r.n}; likely range ${against(r.lo, g?.lower_min)} to ${pct(r.hi)}`;
}
