/**
 * A digital memcomputing machine for 3-SAT, from Bearden, Pei and Di Ventra,
 * "Efficient solution of Boolean satisfiability problems with digital
 * memcomputing", Scientific Reports 10, 19741 (2020). Equations, parameters and
 * step rule follow the reference code in github.com/seanbearden/SpinSAT
 * (src/dmm.rs and src/integrator.rs), forward Euler.
 *
 * Each variable is a voltage v in [-1, 1]; each clause m has
 *   C_m  = 1/2 min_i (1 - q_i v_i)            unsatisfied when C_m >= 1/2
 *   x_s' = beta (x_s + eps)(C_m - gamma)      short-term memory, in [0, 1]
 *   x_l' = alpha (C_m - delta)                long-term memory, in [1, 1e4 M]
 *   v_n' = sum_m x_l x_s G + (1 + zeta x_l)(1 - x_s) C_m R
 * where G pushes every literal of a clause and R holds the best one in place.
 */
export type Literal = readonly [variable: number, sign: 1 | -1];
export type Clause = readonly [Literal, Literal, Literal];
export interface Instance { variables: number; clauses: Clause[] }

const P = { alpha: 5, beta: 20, gamma: 0.25, delta: 0.05, eps: 1e-3, zeta: 1e-3, dtMin: 1 / 128, dtMax: 1024 } as const;

/** Small seeded generator (mulberry32), so every instance can be replayed. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random clauses over distinct variables, keeping only those a hidden assignment satisfies. */
export function plantedInstance(variables: number, clauseCount: number, seed: number): Instance {
  const rand = rng(seed);
  const sign = (): 1 | -1 => (rand() < 0.5 ? 1 : -1);
  const hidden = Array.from({ length: variables }, sign);
  const clauses: Clause[] = [];
  while (clauses.length < clauseCount) {
    const vars = new Set<number>();
    while (vars.size < 3) vars.add(Math.floor(rand() * variables));
    const [a, b, c] = [...vars].map((v): Literal => [v, sign()]);
    if ([a, b, c].some(([v, q]) => hidden[v] === q)) clauses.push([a, b, c]);
  }
  return { variables, clauses };
}

/** Checks an assignment against the clauses directly, independent of the dynamics. */
export const unsatisfied = (inst: Instance, truth: boolean[]): number[] =>
  inst.clauses.flatMap((c, m) => (c.some(([v, q]) => truth[v] === (q === 1)) ? [] : [m]));

export interface Frame { voltages: Float32Array; open: number[] }
export interface Run { frames: Frame[]; solved: boolean }

/** Integrates until every clause is satisfied, keeping every step. */
export function solve(inst: Instance, seed: number, maxSteps = 6000): Run {
  const rand = rng(seed ^ 0x9e3779b9);
  const N = inst.variables, M = inst.clauses.length;
  const v = Float64Array.from({ length: N }, () => 1 - 2 * rand());
  const dv = new Float64Array(N), cm = new Float64Array(M);
  const xs = new Float64Array(M), xl = new Float64Array(M).fill(1);
  const level = (c: Clause, i: number) => 0.5 * (1 - c[i][1] * v[c[i][0]]);
  inst.clauses.forEach((c, m) => { xs[m] = Math.min(level(c, 0), level(c, 1), level(c, 2)); });

  const frames: Frame[] = [];
  for (let step = 0; ; step++) {
    dv.fill(0);
    const open: number[] = [];
    for (let m = 0; m < M; m++) {
      const c = inst.clauses[m];
      const l = [level(c, 0), level(c, 1), level(c, 2)];
      const best = l[0] <= l[1] && l[0] <= l[2] ? 0 : l[1] <= l[2] ? 1 : 2;
      cm[m] = l[best];
      if (cm[m] >= 0.5) open.push(m);
      const second = Math.min(l[(best + 1) % 3], l[(best + 2) % 3]);
      for (let i = 0; i < 3; i++) dv[c[i][0]] += xl[m] * xs[m] * c[i][1] * (i === best ? second : cm[m]);
      const [n, q] = c[best];
      dv[n] += (1 + P.zeta * xl[m]) * cm[m] * (1 - xs[m]) * 0.5 * (q - v[n]);
    }
    frames.push({ voltages: Float32Array.from(v), open });
    if (open.length === 0) return { frames, solved: true };
    if (step >= maxSteps) return { frames, solved: false };

    const fastest = dv.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
    const dt = fastest > 0 ? Math.max(P.dtMin, Math.min(P.dtMax, 1 / fastest)) : P.dtMax;
    for (let n = 0; n < N; n++) v[n] = Math.max(-1, Math.min(1, v[n] + dt * dv[n]));
    for (let m = 0; m < M; m++) {
      xs[m] = Math.max(0, Math.min(1, (xs[m] + P.eps) * Math.exp(P.beta * (cm[m] - P.gamma) * dt) - P.eps));
      xl[m] = Math.max(1, Math.min(1e4 * M, xl[m] + dt * P.alpha * (cm[m] - P.delta)));
    }
  }
}
