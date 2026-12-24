export interface LeadPoint { n: number; mean: number; sd: number }
export interface F10Data {
  generator: string;
  days: number;
  threshold: number;
  peeking: { tests: number; once: number; daily: number };
  sources: { key: string; label: string; true_mean: number; path: LeadPoint[] }[];
}

const Z95 = 1.959964;

/** 95% interval for mean profit per funded loan, or null with fewer than two loans. */
export function interval(p: LeadPoint): [number, number] | null {
  if (p.n < 2) return null;
  const half = (Z95 * p.sd) / Math.sqrt(p.n);
  return [p.mean - half, p.mean + half];
}

export type Verdict = "above" | "below" | "unsettled";

export function verdict(p: LeadPoint, threshold: number): Verdict {
  const ci = interval(p);
  if (!ci) return "unsettled";
  return ci[0] > threshold ? "above" : ci[1] < threshold ? "below" : "unsettled";
}

export const dollars = (v: number) => `${v < 0 ? "-" : ""}$${Math.abs(v).toFixed(0)}`;

const WORDS: Record<Verdict, string> = {
  above: "clears the line",
  below: "falls short of the line",
  unsettled: "still has the line inside its interval",
};

export function describeDay(data: F10Data, day: number): string {
  const parts = data.sources.map((s) => {
    const p = s.path[day - 1];
    return `${s.label} averages ${dollars(p.mean)} per funded loan over ${p.n} loans and ${WORDS[verdict(p, data.threshold)]}`;
  });
  const close = day === data.days ? " This is the decision day fixed before the test." : " The decision day has not come.";
  return `Day ${day}, line at ${dollars(data.threshold)}: ${parts.join("; ")}.${close}`;
}
