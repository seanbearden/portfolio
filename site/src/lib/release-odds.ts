// The chance that a short job program in prison passes Workforce Pell's two 70% rules
// (34 CFR 690.94), given who is released in time to be working. Exact sums, no simulation.

export const READINGS = [
  { id: "failure", name: "Still inside counts as a failure", text: "The strictest reading: they stay in both counts and are not employed." },
  { id: "job-only", name: "Still inside leaves the job count only", text: "They count as finishers, but not against the job rate." },
  { id: "both", name: "Still inside leaves both counts", text: "Treats them like a student who “becomes incarcerated”." },
] as const;
/** One chance per reading, in the order of READINGS. */
export type Odds = [number, number, number];

/** The distribution of how many succeed when each has its own chance. */
export function pmf(chances: number[]): number[] {
  let a = [1];
  for (const p of chances) {
    a = [...a, 0].map((x, k) => x * (1 - p) + (k ? a[k - 1] * p : 0));
  }
  return a;
}
const same = (n: number, p: number) => pmf(Array<number>(n).fill(p));
/** Chance of k or more, for every k. */
function tail(a: number[]): number[] {
  const t = a.slice();
  for (let i = t.length - 2; i >= 0; i--) t[i] += t[i + 1];
  return t;
}
const atLeast = (t: number[], k: number) => (k <= 0 ? 1 : (t[k] ?? 0));
/** The fewest of x that make 70%. */
export const needed = (x: number) => Math.max(0, Math.ceil(0.7 * x - 1e-9));

/**
 * The chance of passing given that exactly R of n are out in time, for R = 0..n.
 * `everyone`: the job rate is over all who left the program, and those who did not finish count
 * as not hired; otherwise it is over graduates. With nobody left to count it does not pass.
 */
export function givenReleased(n: number, finish: number, hired: number, everyone: boolean): Odds[] {
  const done = Array.from({ length: n + 1 }, (_, i) => same(i, finish));
  const jobs = Array.from({ length: n + 1 }, (_, i) => tail(same(i, hired)));
  return done.map((_, R) => {
    const odds: Odds = [0, 0, 0];
    const insideDone = tail(done[n - R]);
    for (let out = 0; out <= R; out++) {
      const w = done[R][out];
      for (let inside = Math.max(0, needed(n) - out); inside <= n - R; inside++) {
        odds[0] += w * done[n - R][inside] * atLeast(jobs[out], needed(everyone ? n : out + inside));
      }
      const counted = everyone ? R : out;
      if (counted === 0) continue;
      const enough = atLeast(jobs[out], needed(counted));
      odds[1] += w * atLeast(insideDone, needed(n) - out) * enough;
      if (out >= needed(R)) odds[2] += w * enough;
    }
    return odds;
  });
}

export const mix = (released: number[], given: Odds[]): Odds =>
  [0, 1, 2].map((j) => released.reduce((s, p, i) => s + p * given[i][j], 0)) as Odds;
/** The odds at every whole percent released, 0 to 100. */
export const curve = (n: number, given: Odds[]): Odds[] => Array.from({ length: 101 }, (_, i) => mix(same(n, i / 100), given));

// ---- dates, as whole days since 1970 so that no time zone can move one ----

const DAY = 864e5;
/** 2027-08-15 or 8/15/2027; NaN for anything else, a day that does not exist included. */
export function parseDay(text: string): number {
  const iso = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(text);
  const us = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(text);
  if (!iso && !us) return NaN;
  const [y, m, d] = (iso ? [iso[1], iso[2], iso[3]] : [us![3], us![1], us![2]]).map(Number);
  const t = Date.UTC(y, m - 1, d);
  return new Date(t).getUTCMonth() === m - 1 && new Date(t).getUTCDate() === d ? t / DAY : NaN;
}
/** The last day of the second calendar quarter after the one the program ends in. */
export function lastJobDay(end: number): number {
  const t = new Date(end * DAY);
  return Date.UTC(t.getUTCFullYear(), (Math.floor(t.getUTCMonth() / 3) + 3) * 3, 0) / DAY;
}
export const showDay = (d: number) =>
  new Date(d * DAY).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });

export interface DatePlan { end: number; search: number; slipChance: number; slipDays: number }
/** Each student's chance of being out, and through with the job search, by the last job day. */
export function releaseChances(dates: number[], plan: DatePlan): number[] {
  const last = lastJobDay(plan.end);
  const inTime = (d: number) => (d + plan.search <= last ? 1 : 0);
  return dates.map((d) => (1 - plan.slipChance) * inTime(d) + plan.slipChance * inTime(d + plan.slipDays));
}
