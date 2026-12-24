import type { RepoHistory } from "@/components/flow/figures/f1";

export const AUTHORS = [
  { key: "claude", label: "Claude Code", color: "var(--chart-1)" },
  { key: "jules", label: "Jules", color: "var(--chart-2)" },
  { key: "dependabot", label: "Dependabot", color: "var(--chart-3)" },
  { key: "unattributed", label: "No agent trace", color: "var(--chart-5)" },
] as const;
export type AuthorKey = (typeof AUTHORS)[number]["key"];
export interface Merged { number: number; title: string; author: AuthorKey; hours: number }

export function mergedPulls(h: Pick<RepoHistory, "pulls">): Merged[] {
  return h.pulls.flatMap((p) =>
    p.merged_at ? [{ number: p.number, title: p.title, author: p.implementer as AuthorKey, hours: (Date.parse(p.merged_at) - Date.parse(p.created_at)) / 3.6e6 }] : []);
}

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function duration(hours: number): string {
  const [n, unit] = hours < 1 / 60 ? [hours * 3600, "second"] : hours < 1 ? [hours * 60, "minute"] : hours < 48 ? [hours, "hour"] : [hours / 24, "day"];
  const v = n < 10 && unit !== "second" ? Math.round(n * 10) / 10 : Math.round(n);
  return `${v} ${unit}${v === 1 ? "" : "s"}`;
}

/** Stacks dots so none overlap: each goes to the free level nearest the centre line. */
export function swarm(xs: number[], gap: number): number[] {
  const levels: number[] = []; // right edge taken on each level
  const out = new Array<number>(xs.length);
  for (const i of xs.map((_, k) => k).sort((a, b) => xs[a] - xs[b])) {
    let l = 0;
    while (levels[l] !== undefined && xs[i] - levels[l] < gap) l++;
    levels[l] = xs[i];
    out[i] = (l % 2 ? 1 : -1) * Math.ceil(l / 2) * gap;
  }
  return out;
}

export function describeAuthor(list: Merged[], key: AuthorKey | "all"): string {
  const xs = list.filter((p) => key === "all" || p.author === key).map((p) => p.hours);
  const who = key === "all" ? "All merged pull requests" : AUTHORS.find((a) => a.key === key)!.label;
  return `${who}: ${xs.length} merged, half of them within ${duration(median(xs))} of opening. The fastest took ${duration(Math.min(...xs))} and the slowest ${duration(Math.max(...xs))}.`;
}
