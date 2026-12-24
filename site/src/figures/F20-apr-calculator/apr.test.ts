import { describe, expect, it } from "vitest";
import { apr, aprSteps, describeLoan, LoanError, PERIODS, presentValue, unitPeriods, type Loan } from "./apr";

const loan = (o: Partial<Loan>): Loan => ({ amount: 1000, payment: 105, count: 12, perYear: 12, whole: 1, fraction: 0, ...o });

describe("F20 APR by the Appendix J method", () => {
  // Regulation Z, Appendix J, paragraph (c)(1): a regular first period, then a first period of one month and 19 days.
  it("reproduces Appendix J's single-advance examples", () => {
    expect(apr(loan({ amount: 5000, payment: 230, count: 24 }))).toBeCloseTo(9.69, 2);
    expect(apr(loan({ amount: 6000, payment: 200, count: 36, fraction: 19 / 30 }))).toBeCloseTo(11.82, 2);
  });
  it("solves the equation it claims to, across small and very high rates", () => {
    for (const l of [loan({}), loan({ payment: 83.4 }), loan({ amount: 300, payment: 60, count: 26, perYear: 26 }), loan({ amount: 100, payment: 40, count: 52, perYear: 52 })])
      expect(presentValue(l, apr(l))).toBeCloseTo(l.amount, 5);
  });
  it("counts a single payment's term in days, not in 26ths or 52nds of a year", () => {
    const [monthly, biweekly, weekly] = PERIODS;
    const once = loan({ amount: 500, payment: 575, count: 1, perYear: unitPeriods(biweekly, 1) });
    // One period, so the rate is simple interest: 15% times 365 / 14.
    expect(apr(once)).toBeCloseTo(391.07, 2);
    expect(describeLoan(once)).toContain("1 payment of");
    expect([unitPeriods(weekly, 1), unitPeriods(monthly, 1), unitPeriods(biweekly, 2)]).toEqual([365 / 7, 12, 26]);
  });
  it("gives zero for a loan with no finance charge", () => {
    expect(apr(loan({ amount: 1200, payment: 100 }))).toBeCloseTo(0, 4);
  });
  it("refuses loans that have no positive rate", () => {
    expect(() => aprSteps(loan({ payment: 50 }))).toThrow(LoanError);
    expect(() => aprSteps(loan({ count: 2.5, payment: 900 }))).toThrow(LoanError);
    expect(() => aprSteps(loan({ amount: Number.NaN }))).toThrow(LoanError);
  });
  it("describes the loan in words", () => expect(describeLoan(loan({}))).toMatch(/finance charge is \$260\.00 and the APR is \d+\.\d\d%/));
});
