import { describe, expect, it } from "vitest";
import { plantedInstance, solve, unsatisfied } from "./dmm";
import { CLAUSES, VARIABLES } from "./size";

describe("F18 digital memcomputing machine", () => {
  it("builds satisfiable instances over distinct variables, the same for the same seed", () => {
    const inst = plantedInstance(20, 86, 7);
    expect(inst.clauses).toHaveLength(86);
    for (const c of inst.clauses) expect(new Set(c.map(([v]) => v)).size).toBe(3);
    expect(plantedInstance(20, 86, 7)).toEqual(inst);
  });
  it("solves the first instances a visitor sees, checked against the clauses themselves", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const inst = plantedInstance(VARIABLES, CLAUSES, seed);
      const run = solve(inst, seed);
      expect(run.solved, `seed ${seed}`).toBe(true);
      const last = run.frames.at(-1)!;
      expect(unsatisfied(inst, [...last.voltages].map((v) => v > 0)), `seed ${seed}`).toEqual([]);
      expect(last.voltages.every((v) => v >= -1 && v <= 1)).toBe(true);
    }
  });
  it("stops and says so when it runs out of steps", () => {
    const run = solve(plantedInstance(VARIABLES, CLAUSES, 1), 1, 2);
    expect(run.solved).toBe(false);
    expect(run.frames).toHaveLength(3);
  });
});
