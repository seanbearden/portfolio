/**
 * Annual percentage rate by the actuarial method of Regulation Z, Appendix J
 * (12 CFR 1026), for one advance repaid in equal payments.
 *
 * With i the rate per unit period, payment j falls t = j - 1 + whole full unit
 * periods plus a fraction f after the advance, and the rate solves
 *
 *     A = sum_j P / ((1 + f i) (1 + i)^t)
 *
 * Appendix J finds it by trying a rate, trying one 0.1 percentage point
 * higher, and interpolating, until the estimate stops moving. `aprSteps`
 * records each round so the figure can show it converge.
 */
export interface Loan {
  /** Amount financed, dollars. */
  amount: number;
  payment: number;
  count: number;
  /** Unit periods in a year: 12 monthly, 26 every two weeks, 52 weekly; see unitPeriods for one payment. */
  perYear: number;
  /** Full unit periods from the advance to the first payment. */
  whole: number;
  /** Odd fraction of a unit period before the first payment, 0 to 1. */
  fraction: number;
}

/**
 * Unit periods in a year for a schedule. A loan repaid in one payment has its
 * whole term as the unit period, and Appendix J (b)(5)(vii) then counts 365
 * days over the days in the term, unless the term is whole months.
 */
export const unitPeriods = (p: (typeof PERIODS)[number], count: number): number => (count === 1 && p.days ? 365 / p.days : p.perYear);

/** Present value of the payments at an annual rate in percent. */
export function presentValue(l: Loan, annualPct: number): number {
  const i = annualPct / 100 / l.perYear;
  let v = 0;
  for (let j = 0; j < l.count; j++) v += l.payment / ((1 + l.fraction * i) * (1 + i) ** (l.whole + j));
  return v;
}

export interface AprStep { rate: number; value: number }

export class LoanError extends Error {}

export function checkLoan(l: Loan): void {
  const positive = [l.amount, l.payment, l.count, l.perYear].every((v) => Number.isFinite(v) && v > 0);
  if (!positive || !Number.isInteger(l.count)) throw new LoanError("Enter an amount, a payment and a whole number of payments, all above zero.");
  if (l.payment * l.count < l.amount) throw new LoanError("The payments add up to less than the amount financed, so there is no positive rate.");
}

/** Every rate tried, ending at the APR in percent. */
export function aprSteps(l: Loan, start = 12): AprStep[] {
  checkLoan(l);
  let rate = start;
  const steps: AprStep[] = [{ rate, value: presentValue(l, rate) }];
  for (let k = 0; k < 60; k++) {
    const v1 = steps[steps.length - 1].value;
    const v2 = presentValue(l, rate + 0.1);
    // A long step can overshoot below zero; halving toward zero keeps the rate valid.
    const next = rate + (0.1 * (l.amount - v1)) / (v2 - v1);
    const bounded = next < 0 ? rate / 2 : next;
    const moved = Math.abs(bounded - rate);
    rate = bounded;
    steps.push({ rate, value: presentValue(l, rate) });
    if (moved < 1e-6) break;
  }
  return steps;
}

export const apr = (l: Loan): number => aprSteps(l).at(-1)!.rate;

export const financeCharge = (l: Loan) => l.payment * l.count - l.amount;

export const PERIODS = [
  { key: "monthly", label: "Monthly", perYear: 12, days: null },
  { key: "biweekly", label: "Every two weeks", perYear: 26, days: 14 },
  { key: "weekly", label: "Weekly", perYear: 52, days: 7 },
] as const;

export const money = (v: number) => v.toLocaleString("en-US", { style: "currency", currency: "USD" });

export function describeLoan(l: Loan): string {
  const steps = aprSteps(l);
  return (
    `${money(l.amount)} financed, repaid in ${l.count} ${l.count === 1 ? "payment" : "payments"} of ${money(l.payment)}: the finance charge is ${money(financeCharge(l))} ` +
    `and the APR is ${steps.at(-1)!.rate.toFixed(2)}%, found in ${steps.length - 1} rounds.`
  );
}
