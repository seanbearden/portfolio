import { describe, expect, it } from "vitest";
import { describePosition, describeShot, positionsOf, shots, shotsAt } from "./shots";

describe("F29 drill shots", () => {
  it("holds the ninety published drill shots", () => {
    expect(shots.filter((s) => s.drill === "stop")).toHaveLength(70);
    expect(shots.filter((s) => s.drill === "draw")).toHaveLength(20);
  });
  it("agrees with the counts in the published report", () => {
    expect(describePosition("stop", 4)).toBe("Stop shot, position 4: 6 good of 22.");
    expect(describePosition("draw", 3)).toBe("Draw shot, position 3: 0 good of 7.");
  });
  it("covers every shot from the position picker", () => {
    const n = (["stop", "draw"] as const).flatMap((d) => positionsOf(d).map((p) => shotsAt(d, p).length)).reduce((a, b) => a + b);
    expect(n).toBe(shots.length);
  });
  it("says higher when the hit is nearer the centre than the set, and copes with a missing reading", () => {
    const s = { drill: "stop", run: 1, n: 2, position: 3, height_mm: 4.3, set_height_mm: 9.4, speed_m_s: 4.33, good: false } as const;
    expect(describeShot(s)).toContain("0.4 of a tip higher than it was set");
    expect(describeShot({ ...s, set_height_mm: null })).toContain("could not be read");
  });
});
