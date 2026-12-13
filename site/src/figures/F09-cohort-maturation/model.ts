export interface Cohort {
  id: string;
  booked_month: number;
  policy: "baseline" | "rule";
  loans: number;
  age: number;
  cumulative_default_rate: number[];
}
export interface F9Data {
  figure: "F9";
  synthetic: true;
  generator: string;
  max_months_on_book: number;
  policies: { key: "baseline" | "rule"; label: string; true_curve: number[] }[];
  cohorts: Cohort[];
}

export interface Pooled { rate: number; cohorts: number; loans: number }

/** Loan-weighted cumulative default rate at month `mob`, over cohorts that have reached it. */
export function pooledAt(data: F9Data, policy: Cohort["policy"], mob: number): Pooled | null {
  let num = 0, loans = 0, cohorts = 0;
  for (const c of data.cohorts) {
    if (c.policy !== policy || c.age < mob) continue;
    num += c.cumulative_default_rate[mob - 1] * c.loans;
    loans += c.loans;
    cohorts++;
  }
  return loans ? { rate: num / loans, cohorts, loans } : null;
}

/** Pooled curve for months 1..max, stopping where no cohort is old enough. */
export function pooledCurve(data: F9Data, policy: Cohort["policy"]): { mob: number; rate: number }[] {
  const out: { mob: number; rate: number }[] = [];
  for (let m = 1; m <= data.max_months_on_book; m++) {
    const p = pooledAt(data, policy, m);
    if (!p) break;
    out.push({ mob: m, rate: p.rate });
  }
  return out;
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

/** The sentence the figure and the Guide tool both report. */
export function describeAt(data: F9Data, mob: number): string {
  const b = pooledAt(data, "baseline", mob);
  const r = pooledAt(data, "rule", mob);
  if (!b || !r) return `At ${mob} months on book, too few cohorts have matured to compare.`;
  const verdict = r.rate < b.rate ? "the rule change looks better" : "the rule change is worse";
  return (
    `At ${mob} months on book, rule-change cohorts have lost ${pct(r.rate)} against ${pct(b.rate)} for the baseline, so ${verdict}. ` +
    `${r.cohorts} rule ${r.cohorts === 1 ? "cohort has" : "cohorts have"} reached this age.`
  );
}

/** First month where the pooled rule curve rises above the baseline. */
export function crossover(data: F9Data): number | null {
  for (let m = 1; m <= data.max_months_on_book; m++) {
    const b = pooledAt(data, "baseline", m), r = pooledAt(data, "rule", m);
    if (!b || !r) return null;
    if (r.rate > b.rate) return m;
  }
  return null;
}
