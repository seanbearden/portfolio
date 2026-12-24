import { rng } from "../F18-memcomputing-sat/dmm";

/** Overdamped particle in V(x) = x^4/4 - x^2/2 with drive A cos(Wt) and noise intensity D. */
export interface F19Data { generator: string; a: number; w: number; particles: number; points: { d: number; snr: number; amplitude: number }[] }

export const BARRIER = 0.25;
/** Where linear-response theory puts the peak: half the barrier height. */
export const PEAK = BARRIER / 2;

/** Kramers rate of noise-driven hops out of one well. */
export const hopRate = (d: number) => Math.exp(-BARRIER / d) / (Math.SQRT2 * Math.PI);

/** Signal-to-noise ratio from two-state linear-response theory; good while D stays below the barrier. */
export const theorySnr = (d: number, a: number) => Math.PI * (a / d) ** 2 * hopRate(d);

export const potential = (x: number, tilt: number) => x ** 4 / 4 - x ** 2 / 2 - tilt * x;

export const PERIODS = 10;
export const SAMPLES = 900;
const SUBSTEPS = 16;

/** One particle's path, sampled evenly over PERIODS drive periods. The same seed gives the same kicks at every D. */
export function trajectory(d: number, a: number, w: number, seed = 4): number[] {
  const rand = rng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const span = (PERIODS * 2 * Math.PI) / w;
  const dt = span / (SAMPLES * SUBSTEPS);
  const kick = Math.sqrt(2 * d * dt);
  const out: number[] = [];
  let x = -1;
  for (let i = 0; i < SAMPLES * SUBSTEPS; i++) {
    if (i % SUBSTEPS === 0) out.push(x);
    x += (x - x ** 3 + a * Math.cos(w * i * dt)) * dt + kick * gauss();
  }
  return out;
}

/** Crossings from one well to the other, ignoring jitter around the top of the barrier. */
export function hops(path: number[]): number {
  let side = Math.sign(path[0]), n = 0;
  for (const x of path) if (Math.abs(x) > 0.5 && Math.sign(x) !== side) { side = Math.sign(x); n++; }
  return n;
}

export function describeNoise(d: number, a: number, path: number[]): string {
  const n = hops(path);
  const word = d < 0.08 ? "Too little noise: the push alone cannot lift the particle over the barrier" : d > 0.22 ? "Too much noise: the particle hops whenever it likes and the push hardly shows" : "Near the best noise level: hops tend to fall in step with the push";
  return `Noise ${d.toFixed(3)}. ${word}. This particle crossed ${n} ${n === 1 ? "time" : "times"} in ${PERIODS} periods of the push, which has ${2 * PERIODS} turning points. Theory puts the signal-to-noise ratio at ${Math.round((theorySnr(d, a) / theorySnr(PEAK, a)) * 100)}% of its peak.`;
}
