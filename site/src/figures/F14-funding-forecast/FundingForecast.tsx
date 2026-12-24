import { useEffect, useId, useState } from "react";
import { scaleLinear } from "d3-scale";
import { area, line } from "d3-shape";
import { registerFigureTool } from "@/lib/figure-tools";
import raw from "../../../../content/data/synth/f14-funding.json";
import { Choice, DataTable, Slider, XAxis, YAxis } from "../shared/Chart";
import { useChartWidth } from "../shared/useChart";
import { chanceText, describeForecast, forecast, fundedBy, goalChance, money, Z80, type F14Data, type ForecastPoint, type Level } from "./model";

const data = raw as F14Data;
const H = 360, M = { t: 28, r: 14, b: 44, l: 56 };
const Z50 = 0.67449;
const LEVELS: { key: Level; label: string }[] = (["lean", "planned", "extra"] as const).map((k) => ({
  key: k,
  label: `${k === "lean" ? "Lean" : k === "planned" ? "Planned" : "Extra"}: ${data.staffing[k].agents} agents`,
}));

/** F14: month-to-date funding with a forecast fan that narrows as days pass. */
export function FundingForecast() {
  const id = useId();
  const [ref, w] = useChartWidth();
  const [day, setDay] = useState(7);
  const [level, setLevel] = useState<Level>("planned");

  useEffect(() => registerFigureTool({
    figure: "F14", name: "set_forecast",
    description: "Set the business day and the staffing from tomorrow in the F14 funding forecast, and read the month-end range.",
    parameters: {
      day: { type: "integer", description: "Business days completed", minimum: 0, maximum: data.days },
      staffing: { type: "string", description: "Staffing level from tomorrow", enum: ["lean", "planned", "extra"] },
    },
    run: ({ day: d, staffing }) => {
      setDay(d as number);
      setLevel(staffing as Level);
      return describeForecast(data, d as number, staffing as Level);
    },
  }), []);

  const fan = forecast(data, day, level);
  const x = scaleLinear().domain([0, data.days]).range([M.l, w - M.r]);
  const y = scaleLinear().domain([0, 2800]).range([H - M.b, M.t]);
  const band = (z: number) => area<ForecastPoint>((p) => x(p.day), (p) => y(p.mean - z * p.sd), (p) => y(p.mean + z * p.sd))(fan) ?? "";
  const seen = Array.from({ length: day + 1 }, (_, d) => ({ d, v: fundedBy(data, d) }));

  return (
    <div className="fig" ref={ref}>
      <svg viewBox={`0 0 ${w} ${H}`} height={H} role="img" aria-label="Cumulative funding by business day with a forecast range" aria-describedby={`${id}-out`}>
        <YAxis ticks={[0, 500, 1000, 1500, 2000, 2500]} y={y} x0={M.l} x1={w - M.r} format={(v) => `$${v / 1000}M`} label="Funded this month" />
        <XAxis ticks={[0, 5, 10, 15, 20]} x={x} y={H - M.b} label="Business days completed" center={(M.l + w - M.r) / 2} />
        <path d={band(Z80)} fill="var(--chart-1)" fillOpacity={0.18} />
        <path d={band(Z50)} fill="var(--chart-1)" fillOpacity={0.28} />
        <path d={line<ForecastPoint>((p) => x(p.day), (p) => y(p.mean))(fan) ?? ""} fill="none" stroke="var(--chart-1)" strokeWidth={2} strokeDasharray="6 4" />
        <path d={line<{ d: number; v: number }>((p) => x(p.d), (p) => y(p.v))(seen) ?? ""} fill="none" stroke="var(--foreground)" strokeWidth={3} />
        <circle cx={x(day)} cy={y(fundedBy(data, day))} r={5.5} fill="var(--foreground)" stroke="var(--card)" strokeWidth={2} />
        <line x1={M.l} x2={w - M.r} y1={y(data.goal)} y2={y(data.goal)} stroke="var(--gold)" strokeWidth={2.5} />
        <text className="fig-strong" x={M.l + 6} y={y(data.goal) - 7}>Goal {money(data.goal)}</text>
      </svg>
      <div className="fig-controls">
        <Choice label="Staffing from tomorrow" options={LEVELS} value={level} onChange={setLevel} />
        <Slider id={`${id}-day`} label={<>Business days completed: <strong>{day}</strong> of {data.days}</>} value={day} min={0} max={data.days} onChange={setDay} valueText={`${day} business days`} />
      </div>
      <ul className="fig-legend">
        <li><i style={{ "--key": "var(--foreground)" } as React.CSSProperties} />Funded so far</li>
        <li><i style={{ "--key": "var(--chart-1)" } as React.CSSProperties} />Forecast (dashed), with 50% and 80% ranges</li>
      </ul>
      <p id={`${id}-out`} className="fig-readout" aria-live="polite">{describeForecast(data, day, level)}</p>
      <DataTable
        caption="Chance of reaching the goal, by day and staffing from the next day"
        head={["Days done", "Funded", ...LEVELS.map((l) => l.label)]}
        rows={Array.from({ length: data.days }, (_, d) => [d, money(fundedBy(data, d)), ...LEVELS.map((l) => chanceText(goalChance(data, d, l.key)))])}
      />
    </div>
  );
}
