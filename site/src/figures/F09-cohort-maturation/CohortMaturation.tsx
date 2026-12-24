import { useEffect, useId, useMemo, useState } from "react";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { registerFigureTool } from "@/lib/figure-tools";
import raw from "../../../../content/data/synth/f09-cohorts.json";
import { describeAt, pooledAt, pooledCurve, type Cohort, type F9Data } from "./model";
import "./f09.css";

const data = raw as unknown as F9Data;
const MAX = data.max_months_on_book;
const W = 720, H = 380, M = { t: 16, r: 20, b: 44, l: 52 };

const x = scaleLinear().domain([0, MAX]).range([M.l, W - M.r]);
const yMax = Math.ceil(Math.max(...data.cohorts.flatMap((c) => c.cumulative_default_rate)) * 50) / 50 + 0.02;
const y = scaleLinear().domain([0, yMax]).range([H - M.b, M.t]);
const path = line<number>((_v, i) => x(i + 1), (v) => y(v));
const pooledPath = line<{ mob: number; rate: number }>((d) => x(d.mob), (d) => y(d.rate));
const pct = (v: number) => `${Math.round(v * 100)}%`;

const curves = { baseline: pooledCurve(data, "baseline"), rule: pooledCurve(data, "rule") };

export interface CohortMaturationProps { initialMonths?: number }

/**
 * F9: why an underwriting rule judged on young cohorts looks better than it
 * is. Drag the months-on-book line; cohorts too young to have reached it fade,
 * and the pooled loss of each policy is read off at that month.
 */
export function CohortMaturation({ initialMonths = 4 }: CohortMaturationProps) {
  const [mob, setMob] = useState(initialMonths);
  const id = useId();
  const sentence = useMemo(() => describeAt(data, mob), [mob]);
  const b = pooledAt(data, "baseline", mob);
  const r = pooledAt(data, "rule", mob);

  useEffect(
    () =>
      registerFigureTool({
        figure: "F9",
        name: "set_months_on_book",
        description: "Move the F9 cohort-maturation figure to a number of months on book and read the pooled loss of each policy there.",
        parameters: { n: { type: "integer", description: "Months on book", minimum: 1, maximum: MAX } },
        run: ({ n }) => {
          setMob(n as number);
          return describeAt(data, n as number);
        },
      }),
    [],
  );

  const cohortClass = (c: Cohort) => `f09-cohort f09-${c.policy}${c.age < mob ? " f09-young" : ""}`;

  return (
    <div className="f09">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cumulative default rate by months on book, baseline and rule-change cohorts" aria-describedby={`${id}-readout`}>
        <g className="f09-axis" aria-hidden="true">
          {y.ticks(5).map((t) => (
            <g key={t}>
              <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} />
              <text x={M.l - 8} y={y(t) + 4} textAnchor="end">{pct(t)}</text>
            </g>
          ))}
          {[0, 6, 12, 18, 24].map((t) => (
            <text key={t} x={x(t)} y={H - M.b + 18} textAnchor="middle">{t}</text>
          ))}
          <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle">Months on book</text>
          <text transform={`translate(14 ${(M.t + H - M.b) / 2}) rotate(-90)`} textAnchor="middle">Cumulative default rate</text>
        </g>
        <g aria-hidden="true">
          {data.cohorts.map((c) => (
            <path key={c.id} className={cohortClass(c)} d={path(c.cumulative_default_rate) ?? ""} />
          ))}
          <path className="f09-pooled f09-baseline" d={pooledPath(curves.baseline) ?? ""} />
          <path className="f09-pooled f09-rule" d={pooledPath(curves.rule) ?? ""} />
          <line className="f09-cursor" x1={x(mob)} x2={x(mob)} y1={M.t} y2={H - M.b} />
          {b && <circle className="f09-dot f09-baseline" cx={x(mob)} cy={y(b.rate)} r={6} />}
          {r && <circle className="f09-dot f09-rule" cx={x(mob)} cy={y(r.rate)} r={6} />}
        </g>
      </svg>
      <div className="f09-controls">
        <label htmlFor={`${id}-mob`}>
          Judge the rule at <strong>{mob}</strong> {mob === 1 ? "month" : "months"} on book
        </label>
        <input
          id={`${id}-mob`}
          type="range"
          min={1}
          max={MAX}
          step={1}
          value={mob}
          onChange={(e) => setMob(Number(e.target.value))}
          aria-valuetext={`${mob} months on book`}
        />
        <ul className="f09-legend" aria-hidden="true">
          <li><span className="f09-swatch f09-baseline" /> {data.policies[0].label} (12 cohorts)</li>
          <li><span className="f09-swatch f09-rule" /> {data.policies[1].label} (24 cohorts)</li>
          <li><span className="f09-swatch f09-young-swatch" /> too young to count at this month</li>
        </ul>
      </div>
      <p id={`${id}-readout`} className="f09-readout" aria-live="polite">{sentence}</p>
    </div>
  );
}
