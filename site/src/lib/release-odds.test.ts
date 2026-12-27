import { describe, expect, it } from "vitest";
import { curve, givenReleased, lastJobDay, mix, needed, parseDay, pmf, releaseChances, showDay } from "./release-odds";

const at = (n: number, released: number, everyone = false) =>
  mix(pmf(Array<number>(n).fill(released)), givenReleased(n, 0.85, 0.85, everyone)).map((x) => Math.round(x * 1000) / 10);

describe("release odds", () => {
  it("gives the figures worked out apart from this code", () => {
    expect(at(20, 0.8)).toEqual([44.7, 90.5, 87.2]);
    expect(at(100, 0.9)[0]).toBe(91.9);
    expect(at(20, 0.8, true)[0]).toBe(19.1);
    expect(at(20, 1, true)).toEqual([69.2, 69.2, 69.2]);
  });

  it("agrees with a class small enough to list every outcome", () => {
    const [n, finish, hired] = [4, 0.7, 0.6];
    const out = [1, 0.9, 0.5, 0.2];
    const want = [0, 0, 0];
    for (let bits = 0; bits < 8 ** n; bits++) {
      let p = 1, R = 0, K = 0, KR = 0, J = 0;
      for (let i = 0; i < n; i++) {
        const b = Math.floor(bits / 8 ** i) % 8;
        const [r, k, j] = [b & 1, (b >> 1) & 1, (b >> 2) & 1];
        p *= (r ? out[i] : 1 - out[i]) * (k ? finish : 1 - finish) * (j ? hired : 1 - hired);
        R += r; K += k; KR += r & k; J += r & k & j;
      }
      const ok = (a: number, b: number) => b > 0 && a * 10 >= b * 7;
      if (ok(K, n) && ok(J, K)) want[0] += p;
      if (ok(K, n) && ok(J, KR)) want[1] += p;
      if (ok(KR, R) && ok(J, KR)) want[2] += p;
    }
    mix(pmf(out), givenReleased(n, finish, hired, false)).forEach((x, j) => expect(x).toBeCloseTo(want[j], 10));
  });

  it("asks for a whole number of students, without a rounding slip at 70%", () => {
    expect([10, 20, 30, 7, 1, 0].map(needed)).toEqual([7, 14, 21, 5, 1, 0]);
    expect(curve(10, givenReleased(10, 1, 1, false))[100]).toEqual([1, 1, 1]);
  });

  it("counts jobs through the end of the second quarter after the program ends", () => {
    const last = (d: string) => showDay(lastJobDay(parseDay(d)));
    expect(last("2027-06-15")).toBe("December 31, 2027");
    expect(last("2027-12-31")).toBe("June 30, 2028");
    expect(last("1/1/2027")).toBe("September 30, 2027");
    for (const bad of ["", "2027-02-30", "13/1/2027", "soon"]) expect(parseDay(bad), bad).toBeNaN();
  });

  it("weighs a slipped date", () => {
    const plan = { end: parseDay("2027-06-15"), search: 45, slipChance: 0.25, slipDays: 90 };
    expect(releaseChances(["2027-07-01", "2027-10-01", "2028-01-01"].map(parseDay), plan)).toEqual([1, 0.75, 0]);
  });
});
