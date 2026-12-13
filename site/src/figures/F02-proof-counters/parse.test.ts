import { describe, expect, it } from "vitest";
import { parseFigure } from "./parse";
import { PROOF } from "./data";
import { ledger } from "@/lib/ledger";

describe("F2 proof counters", () => {
  it("parses money, percentages and counts", () => {
    expect(parseFigure("50%")).toEqual({ prefix: "", n: 50, suffix: "%", grouped: false });
    expect(parseFigure("$10,000")).toEqual({ prefix: "$", n: 10000, suffix: "", grouped: true });
    expect(() => parseFigure("5.5")).toThrow();
  });

  it("only shows numbers the ledger sources, from public claims", () => {
    const l = ledger();
    for (const p of PROOF) {
      const c = l.claims.get(p.claim);
      expect(c, p.claim).toBeDefined();
      expect(c!.visibility).toBe("public");
      expect(c!.figures?.map((f) => f.value)).toContain(p.value);
    }
  });
});
