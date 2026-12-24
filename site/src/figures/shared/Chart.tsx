import type { ReactNode } from "react";
import "./chart.css";

export interface Margin { t: number; r: number; b: number; l: number }

interface YAxisProps {
  ticks: number[];
  y: (v: number) => number;
  x0: number;
  x1: number;
  format: (v: number) => string;
  label?: string;
}

/** Horizontal grid lines with their values, and the axis name above them. */
export function YAxis({ ticks, y, x0, x1, format, label }: YAxisProps) {
  return (
    <g className="fig-axis">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x0} x2={x1} y1={y(t)} y2={y(t)} />
          <text x={x0 - 8} y={y(t) + 4} textAnchor="end">{format(t)}</text>
        </g>
      ))}
      {label && <text x={4} y={12}>{label}</text>}
    </g>
  );
}

interface XAxisProps {
  ticks: number[];
  x: (v: number) => number;
  y: number;
  format?: (v: number) => string;
  label?: string;
  center: number;
}

export function XAxis({ ticks, x, y, format = String, label, center }: XAxisProps) {
  return (
    <g className="fig-axis">
      {ticks.map((t) => (
        <text key={t} x={x(t)} y={y + 18} textAnchor="middle">{format(t)}</text>
      ))}
      {label && <text x={center} y={y + 38} textAnchor="middle">{label}</text>}
    </g>
  );
}

interface SliderProps {
  id: string;
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  valueText: string;
}

export function Slider({ id, label, value, min, max, step = 1, onChange, valueText }: SliderProps) {
  return (
    <div className="fig-slider">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={valueText} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

interface ChoiceProps<T extends string> {
  label: string;
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}

/** A row of toggle buttons, one pressed. */
export function Choice<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  return (
    <div className="fig-choice" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} type="button" aria-pressed={o.key === value} onClick={() => onChange(o.key)}>{o.label}</button>
      ))}
    </div>
  );
}

/** The chart's numbers as a table, closed until asked for. */
export function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="fig-table">
      <summary>{caption}</summary>
      <div>
        <table>
          <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
