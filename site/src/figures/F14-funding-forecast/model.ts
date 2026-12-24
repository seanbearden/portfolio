export type Level = "lean" | "planned" | "extra";
export interface F14Data {
  generator: string;
  days: number;
  goal: number;
  demand: number;
  rate_cv: number;
  actual: number[];
  staffing: Record<Level, { agents: number; capacity: number; mean: number; sd: number }>;
}

/** Standard normal CDF (Abramowitz and Stegun 26.2.17; error below 1e-7). */
export function phi(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = 0.3989422804 * Math.exp((-z * z) / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - tail : tail;
}

/**
 * What the days so far say about this month's rate, relative to typical.
 * Days are normal around m * mean with m ~ N(1, cv^2), so the posterior is
 * normal too (conjugate update). History was worked at planned staffing.
 */
export function monthRate(d: F14Data, day: number): { mean: number; sd: number } {
  const { mean, sd } = d.staffing.planned;
  const priorPrecision = 1 / d.rate_cv ** 2;
  const dayPrecision = (mean / sd) ** 2;
  const seen = d.actual.slice(0, day).reduce((n, v) => n + v / mean, 0);
  const precision = priorPrecision + day * dayPrecision;
  return { mean: (priorPrecision + dayPrecision * seen) / precision, sd: Math.sqrt(1 / precision) };
}

export interface ForecastPoint { day: number; mean: number; sd: number }

export const fundedBy = (d: F14Data, day: number) => d.actual.slice(0, day).reduce((n, v) => n + v, 0);

/** Cumulative funding from `day` to month end, if staffing changes to `level` tomorrow. */
export function forecast(d: F14Data, day: number, level: Level): ForecastPoint[] {
  const base = fundedBy(d, day);
  const rate = monthRate(d, day);
  const s = d.staffing[level];
  return Array.from({ length: d.days - day + 1 }, (_, k) => ({
    day: day + k,
    mean: base + k * rate.mean * s.mean,
    // k independent days, plus one shared unknown (the month's rate) that moves them together.
    sd: Math.sqrt(k * s.sd ** 2 + (k * s.mean * rate.sd) ** 2),
  }));
}

export function goalChance(d: F14Data, day: number, level: Level): number {
  const end = forecast(d, day, level).at(-1)!;
  return end.sd === 0 ? (end.mean >= d.goal ? 1 : 0) : phi((end.mean - d.goal) / end.sd);
}

export const Z80 = 1.281552;
export const money = (k: number) => `$${(k / 1000).toFixed(2)}M`;

export function chanceText(p: number): string {
  return p < 0.01 ? "under 1%" : p > 0.99 ? "over 99%" : `${Math.round(p * 100)}%`;
}

export function describeForecast(d: F14Data, day: number, level: Level): string {
  const end = forecast(d, day, level).at(-1)!;
  const s = d.staffing[level];
  if (day === d.days) return `The month closed at ${money(end.mean)} against a goal of ${money(d.goal)}.`;
  return (
    `After day ${day}, ${money(fundedBy(d, day))} is funded. With ${s.agents} agents from tomorrow, the month should close near ${money(end.mean)}, ` +
    `most likely between ${money(end.mean - Z80 * end.sd)} and ${money(end.mean + Z80 * end.sd)} (80% range). Chance of reaching ${money(d.goal)}: ${chanceText(goalChance(d, day, level))}.`
  );
}
