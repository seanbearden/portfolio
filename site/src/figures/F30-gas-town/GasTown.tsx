import { useEffect, useId, useState } from "react";
import { registerFigureTool } from "@/lib/figure-tools";
import { DataTable } from "../shared/Chart";
import { useChartWidth } from "../shared/useChart";
import { byMonth, describeMonth, pulls, REPO, STATES, tally, type Pull } from "./history";
import "./f30.css";

const months = byMonth();
const all = tally(pulls);
const TOP = 24, BOTTOM = 28;

function Mark({ p, x, y, s }: { p: Pull; x: number; y: number; s: number }) {
  const r = s / 2 - 1.5;
  return p.state === "open"
    ? <circle className="f30-open" cx={x + s / 2} cy={y + s / 2} r={r} />
    : <rect className={`f30-${p.state}`} x={x + 1.5} y={y + 1.5} width={2 * r} height={2 * r} rx={1.5} />;
}

/** F30: every pull request opened on Gas Town, one mark each, by month and outcome. */
export function GasTown() {
  const id = useId();
  const [ref, w] = useChartWidth();
  const [month, setMonth] = useState<number | null>(null);

  useEffect(() => registerFigureTool({
    figure: "F30", name: "show_month",
    description: "Pick one month of 2026 in F30 and read how many pull requests to Gas Town were opened, merged and closed.",
    parameters: { month: { type: "string", description: "Month", enum: months.map((m) => m.label) } },
    run: ({ month: label }) => { const i = months.findIndex((m) => m.label === label); setMonth(i); return describeMonth(months[i]); },
  }), []);

  const col = w / months.length;
  // The two busy months take several squares per row; the axis stays even.
  const per = 4;
  const s = Math.min(12, (col - 6) / per);
  const tallest = Math.ceil(Math.max(...months.map((m) => m.pulls.length)) / per);
  const H = TOP + tallest * s + BOTTOM;
  const picked = month === null ? null : months[month];

  return (
    <div className="fig" ref={ref}>
      <svg viewBox={`0 0 ${w} ${H}`} height={H} role="img" aria-label="Pull requests to Gas Town by month opened, one mark each" aria-describedby={`${id}-out`}>
        {months.map((m, i) => {
          const x0 = i * col + (col - per * s) / 2, base = H - BOTTOM;
          const top = base - Math.ceil(m.pulls.length / per) * s;
          return (
            <g key={m.key} className={month !== null && month !== i ? "f30-off" : undefined}>
              {m.pulls.map((p, k) => <Mark key={p.number} p={p} x={x0 + (k % per) * s} y={base - (Math.floor(k / per) + 1) * s} s={s} />)}
              <text className="fig-strong" x={i * col + col / 2} y={top - 6} textAnchor="middle">{m.pulls.length}</text>
              <text className="fig-note" x={i * col + col / 2} y={H - 8} textAnchor="middle">{w < 480 ? m.label[0] : m.label.slice(0, 3)}</text>
            </g>
          );
        })}
      </svg>
      <ul className="fig-legend">
        <li><i className="f30-key f30-key-merged" />Merged {all.merged}</li>
        <li><i className="f30-key f30-key-closed" />Closed without merging {all.closed}</li>
        <li><i className="fig-ring" style={{ "--key": "var(--chart-2)" } as React.CSSProperties} />Still open {all.open}</li>
      </ul>
      <div className="fig-controls">
        <label htmlFor={`${id}-m`}>Month</label>
        <select id={`${id}-m`} className="f30-select" value={month ?? ""} onChange={(e) => setMonth(e.target.value === "" ? null : Number(e.target.value))}>
          <option value="">All of 2026</option>
          {months.map((m, i) => <option key={m.key} value={i}>{m.label}</option>)}
        </select>
      </div>
      <p id={`${id}-out`} className="fig-readout" aria-live="polite">
        {picked ? describeMonth(picked) : `${pulls.length} opened: ${all.merged} merged, ${all.closed} closed without merging, ${all.open} still open.`}
      </p>
      {picked && picked.pulls.length > 0 && (
        <ul className="f30-list" tabIndex={0} aria-label={`Pull requests opened in ${picked.label}`}>
          {picked.pulls.map((p) => (
            <li key={p.number}>
              <a href={`https://github.com/${REPO}/pull/${p.number}`} target="_blank" rel="noopener noreferrer">#{p.number}</a> {p.title} <em>{p.state}</em>
            </li>
          ))}
        </ul>
      )}
      <DataTable caption="Counts by month" head={["Month", "Opened", ...STATES.map((x) => x.label)]} rows={months.map((m) => [m.label, m.pulls.length, ...STATES.map((x) => m.counts[x.key])])} />
    </div>
  );
}
