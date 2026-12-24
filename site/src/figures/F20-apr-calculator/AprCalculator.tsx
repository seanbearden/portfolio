import { useEffect, useId, useMemo, useState } from "react";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { registerFigureTool } from "@/lib/figure-tools";
import { Choice, DataTable, XAxis, YAxis } from "../shared/Chart";
import { useChartWidth, usePlayer } from "../shared/useChart";
import { aprSteps, describeLoan, LoanError, money, PERIODS, presentValue, unitPeriods, type AprStep, type Loan } from "./apr";
import "./f20.css";

const H = 300, M = { t: 28, r: 16, b: 44, l: 64 };
type Fields = { amount: string; payment: string; count: string };
export const DEFAULT: Loan = { amount: 1000, payment: 105, count: 12, perYear: 12, whole: 1, fraction: 0 };
const MAX_COUNT = 600;

/** F20: the APR of an installment loan, and the rounds it takes to find it. */
export function AprCalculator() {
  const id = useId();
  const [ref, w] = useChartWidth();
  const [fields, setFields] = useState<Fields>({ amount: String(DEFAULT.amount), payment: String(DEFAULT.payment), count: String(DEFAULT.count) });
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["key"]>("monthly");

  const result = useMemo((): { loan: Loan; steps: AprStep[] } | { error: string } => {
    const perYear = unitPeriods(PERIODS.find((p) => p.key === period)!, Number(fields.count));
    const loan: Loan = { amount: Number(fields.amount), payment: Number(fields.payment), count: Number(fields.count), perYear, whole: 1, fraction: 0 };
    if (loan.count > MAX_COUNT) return { error: `This calculator stops at ${MAX_COUNT} payments.` };
    try {
      return { loan, steps: aprSteps(loan) };
    } catch (e) {
      if (e instanceof LoanError) return { error: e.message };
      throw e;
    }
  }, [fields, period]);

  useEffect(() => registerFigureTool({
    figure: "F20", name: "set_loan",
    description: "Put a monthly installment loan into the F20 calculator and read its APR.",
    parameters: {
      amount: { type: "number", description: "Amount financed in dollars", minimum: 1, maximum: 1000000 },
      payment: { type: "number", description: "Monthly payment in dollars", minimum: 1, maximum: 1000000 },
      count: { type: "integer", description: "Number of monthly payments", minimum: 1, maximum: MAX_COUNT },
    },
    run: ({ amount, payment, count }) => {
      setPeriod("monthly");
      setFields({ amount: String(amount), payment: String(payment), count: String(count) });
      try {
        return describeLoan({ ...DEFAULT, amount: amount as number, payment: payment as number, count: count as number });
      } catch (e) {
        if (e instanceof LoanError) return e.message;
        throw e;
      }
    },
  }), []);

  const field = (key: keyof Fields, label: string, step: string) => (
    <label className="f20-field">
      <span>{label}</span>
      <input type="number" inputMode="decimal" min="0" step={step} value={fields[key]} onChange={(e) => setFields((f) => ({ ...f, [key]: e.target.value }))} />
    </label>
  );

  return (
    <div className="fig" ref={ref}>
      <div className="f20-form">
        {field("amount", "Amount financed ($)", "any")}
        {field("payment", "Each payment ($)", "any")}
        {field("count", "Number of payments", "1")}
      </div>
      <div className="fig-controls">
        <Choice label="Payment schedule" options={PERIODS.map(({ key, label }) => ({ key, label }))} value={period} onChange={setPeriod} />
      </div>
      <p className="f20-result" id={`${id}-out`} aria-live="polite">
        {"error" in result ? result.error : <><strong>{result.steps.at(-1)!.rate.toFixed(2)}%</strong> APR. {describeLoan(result.loan)}</>}
      </p>
      {"steps" in result && <Convergence key={JSON.stringify(result.loan)} w={w} loan={result.loan} steps={result.steps} describedBy={`${id}-out`} />}
    </div>
  );
}

function Convergence({ w, loan, steps, describedBy }: { w: number; loan: Loan; steps: AprStep[]; describedBy: string }) {
  const player = usePlayer(0, steps.length - 1, 900);
  const shown = steps.slice(0, player.value + 1);
  const rates = steps.map((s) => s.rate);
  const top = Math.max(...rates) * 1.15 + 1;
  const curve = Array.from({ length: 81 }, (_, k) => (top * k) / 80).map((r) => ({ rate: r, value: presentValue(loan, r) }));
  const x = scaleLinear().domain([0, top]).range([M.l, w - M.r]);
  const lo = Math.min(curve[80].value, loan.amount), hi = curve[0].value;
  const y = scaleLinear().domain([lo - (hi - lo) * 0.12, hi + (hi - lo) * 0.12]).range([H - M.b, M.t]);
  const last = shown[shown.length - 1];
  return (
    <>
      <svg viewBox={`0 0 ${w} ${H}`} height={H} role="img" aria-label="Present value of the payments against the rate, with each rate tried" aria-describedby={describedBy}>
        <YAxis ticks={y.ticks(4)} y={y} x0={M.l} x1={w - M.r} format={(v) => `$${v.toLocaleString("en-US")}`} label="What the payments are worth today" />
        <XAxis ticks={x.ticks(6)} x={x} y={H - M.b} format={(v) => `${v}%`} label="Annual rate tried" center={(M.l + w - M.r) / 2} />
        <line x1={M.l} x2={w - M.r} y1={y(loan.amount)} y2={y(loan.amount)} stroke="var(--gold)" strokeWidth={2.5} />
        <text className="fig-strong" x={M.l + 4} y={y(loan.amount) + 16}>Amount financed</text>
        <path d={line<AprStep>((d) => x(d.rate), (d) => y(d.value))(curve) ?? ""} fill="none" stroke="var(--chart-1)" strokeWidth={2.5} />
        {shown.slice(0, -1).map((s, k) => (
          <g key={k}>
            <path d={`M${x(s.rate)},${y(s.value)}L${x(steps[k + 1].rate)},${y(loan.amount)}L${x(steps[k + 1].rate)},${y(steps[k + 1].value)}`} className="f20-hop" />
            <circle cx={x(s.rate)} cy={y(s.value)} r={4} className="f20-try" />
          </g>
        ))}
        <circle cx={x(last.rate)} cy={y(last.value)} r={6.5} className="f20-now" />
      </svg>
      <div className="fig-controls">
        <button type="button" onClick={() => (player.playing ? player.pause() : player.play())}>{player.playing ? "Pause" : "Watch it converge"}</button>
        <p>Round {player.value} of {steps.length - 1}: trying {last.rate.toFixed(4)}%, the payments are worth {money(last.value)}.</p>
      </div>
      <DataTable
        caption="Every rate tried"
        head={["Round", "Rate", "Present value", "Off by"]}
        rows={steps.map((s, k) => [k, `${s.rate.toFixed(6)}%`, money(s.value), money(s.value - loan.amount)])}
      />
    </>
  );
}
