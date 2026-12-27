import { describe, expect, it } from "vitest";
import { colleges, isPrison, program, STATES, totals } from "./prison-colleges";

describe("prison college data", () => {
  it("holds what the page says it holds", () => {
    expect(totals.federal).toBe(193);
    expect(totals.added).toBe(88);
    expect(totals.notListed).toHaveLength(12);
    expect([totals.prisons, totals.programs]).toEqual([117, 253]);
  });

  it("dates and links every prison entry, and knows every state", () => {
    const slug = /^(january|february|march|april|may|june|july|august|september|october|november|december)-202[3-6](-actions)?$/;
    for (const c of colleges) {
      expect(STATES[c.s], c.n).toBeTruthy();
      for (const p of c.p) {
        const dated = [p.a, p.l, p.v].filter((d) => d !== undefined);
        expect(dated.length, `${c.n}, ${p.n}`).toBeGreaterThan(0);
        for (const [, page] of dated) expect(page).toMatch(slug);
        if (p.g) expect(p.a, `${c.n}, ${p.n}: programs without an approval`).toBeDefined();
      }
      expect(new Set(c.p.map((p) => p.n)).size, c.n).toBe(c.p.length);
    }
    expect(colleges.flatMap((c) => c.p).filter((p) => !isPrison(p))).toHaveLength(1);
  });

  it("does not repeat a credential that the subject already names", () => {
    expect(program(["Associate", "Associate of Arts"])).toBe("Associate of Arts");
    expect(program(["Certificate", "Welding"])).toBe("Certificate, Welding");
  });
});
