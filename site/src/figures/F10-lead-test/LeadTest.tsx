import { useEffect, useId, useState } from "react";
import { scaleLinear } from "d3-scale";
import { area, line } from "d3-shape";
import { registerFigureTool } from "@/lib/figure-tools";
import raw from "../../../../content/data/synth/f10-lead-test.json";
import { DataTable, Slider, XAxis, YAxis } from "../shared/Chart";
import { useChartWidth, usePlayer } from "../shared/useChart";
import { describeDay, dollars, interval, type F10Data, type LeadPoint } from "./model";

const data = raw as unknown as F10Data;
const H = 360, M = { t: 28, r: 14, b: 44, l: 48 };
const Y: [number, number] = [-60, 120];
const COLORS = ["var(--chart-1)", "var(--chart-3)"];
const DASH = [undefined, "7 4"];

/** F10: two lead sources tested against a profit line fixed before day 1. */
export function LeadTest() {
  const id = useId();
  const [ref, w] = useChartWidth();
  const player = usePlayer(1, data.days, 130);
  const [day, setDay] = [player.value, player.set];
  const [band, setBand] = useState(true);
  const { play } = player;

  useEffect(() => registerFigureTool({
    figure: "F10", name: "set_test_day",
    description: "Move the F10 lead-source test to a day and read where each source stands against the profit line.",
    parameters: { n: { type: "integer", description: "Day of the test", minimum: 1, maximum: data.days } },
    run: ({ n }) => { setDay(n as number); return describeDay(data, n as number); },
  }), [setDay]);
  useEffect(() => registerFigureTool({
    figure: "F10", name: "play_lead_test",
    description: "Play the F10 lead-source test from its first day to its decision day.",
    parameters: {},
    run: () => { setDay(1); play(); return `Playing. ${describeDay(data, data.days)}`; },
  }), [setDay, play]);

  const x = scaleLinear().domain([1, data.days]).range([M.l, w - M.r]);
  const y = scaleLinear().domain(Y).range([H - M.b, M.t]).clamp(true);
  const path = line<LeadPoint>((_p, i) => x(i + 1), (p) => y(p.mean));
  const ribbon = area<LeadPoint>((_p, i) => x(i + 1), (p) => y(interval(p)?.[0] ?? p.mean), (p) => y(interval(p)?.[1] ?? p.mean));

  return (
    <div className="fig" ref={ref}>
      <svg viewBox={`0 0 ${w} ${H}`} height={H} role="img" aria-label="Average profit per funded loan by day, two lead sources against a fixed line" aria-describedby={`${id}-out`}>
        <YAxis ticks={[-60, -30, 0, 30, 60, 90, 120]} y={y} x0={M.l} x1={w - M.r} format={dollars} label="Average profit per funded loan so far" />
        <XAxis ticks={[1, 10, 20, 30, 40, 50, 60]} x={x} y={H - M.b} label="Day of the test" center={(M.l + w - M.r) / 2} />
        {data.sources.map((s, i) => {
          const seen = s.path.slice(0, day);
          const last = seen[seen.length - 1];
          return (
            <g key={s.key}>
              {band && <path d={ribbon(seen) ?? ""} fill={COLORS[i]} fillOpacity={0.12} />}
              <path d={path(seen) ?? ""} fill="none" stroke={COLORS[i]} strokeWidth={2.5} strokeDasharray={DASH[i]} />
              <circle cx={x(day)} cy={y(last.mean)} r={5.5} fill={COLORS[i]} stroke="var(--card)" strokeWidth={2} />
            </g>
          );
        })}
        <line x1={M.l} x2={w - M.r} y1={y(data.threshold)} y2={y(data.threshold)} stroke="var(--gold)" strokeWidth={2.5} />
        <text className="fig-strong" x={w - M.r} y={y(data.threshold) - 7} textAnchor="end">{dollars(data.threshold)}, set before day 1</text>
      </svg>
      <div className="fig-controls">
        <button type="button" onClick={() => (player.playing ? player.pause() : play())}>{player.playing ? "Pause" : "Play the test"}</button>
        <button type="button" aria-pressed={band} onClick={() => setBand((b) => !b)}>95% intervals</button>
        <Slider id={`${id}-day`} label={<>Day <strong>{day}</strong> of {data.days}</>} value={day} min={1} max={data.days} onChange={setDay} valueText={`Day ${day}`} />
      </div>
      <ul className="fig-legend">
        <li><i style={{ "--key": COLORS[0] } as React.CSSProperties} />{data.sources[0].label}, solid line</li>
        <li><i style={{ "--key": COLORS[1] } as React.CSSProperties} />{data.sources[1].label}, dashed line</li>
      </ul>
      <p id={`${id}-out`} className="fig-readout" aria-live={player.playing ? "off" : "polite"}>{describeDay(data, day)}</p>
      <DataTable
        caption="The test in numbers, every fifth day"
        head={["Day", ...data.sources.flatMap((s) => [`${s.label} loans`, `${s.label} average`])]}
        rows={Array.from({ length: data.days / 5 }, (_, i) => (i + 1) * 5).map((d) => [d, ...data.sources.flatMap((s) => [s.path[d - 1].n, dollars(s.path[d - 1].mean)])])}
      />
    </div>
  );
}
