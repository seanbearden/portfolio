import { useCallback, useEffect, useId, useRef, useState } from "react";
import { scaleBand, scaleLinear } from "d3-scale";
import { prefersReducedMotion } from "@/components/flow/theme";
import { registerFigureTool } from "@/lib/figure-tools";
import raw from "../../../../content/data/synth/f15-writeoff.json";
import { Choice, DataTable, Slider } from "../shared/Chart";
import { useChartWidth } from "../shared/useChart";
import { describeStop, policyWeek, type F15Data } from "./model";
import "./f15.css";

const data = raw as F15Data;
const ALL = data.weeks.length;
export const CONTACT_COST = 1; // synthetic dollars per attempt
const POLICY = policyWeek(data, CONTACT_COST);
const H = 380, M = { t: 28, r: 8, b: 26, l: 8 }, GAP = 34;
const maxC = Math.max(...data.weeks.map((w) => w.contacts));
const maxD = Math.max(...data.weeks.map((w) => w.collected));

/** F15: effort above, dollars below, and a write-off week that splits them. */
export function WriteoffPolicy() {
  const id = useId();
  const [ref, w] = useChartWidth();
  const [stop, setStop] = useState(POLICY);
  const timer = useRef<number | undefined>(undefined);

  /** Walks the cutoff to `to`, one week at a time, so both sides are seen leaving. */
  const slideTo = useCallback((to: number) => {
    window.clearInterval(timer.current);
    if (prefersReducedMotion()) { setStop(to); return; }
    timer.current = window.setInterval(() => {
      setStop((s) => {
        if (s === to) { window.clearInterval(timer.current); return s; }
        return s + Math.sign(to - s);
      });
    }, 60);
  }, []);
  useEffect(() => () => window.clearInterval(timer.current), []);
  const drag = (v: number) => { window.clearInterval(timer.current); setStop(v); };

  useEffect(() => registerFigureTool({
    figure: "F15", name: "show_writeoff",
    description: "Show the F15 collections figure before the write-off policy (every account worked to the end) or after it.",
    parameters: { state: { type: "string", description: "Which side", enum: ["before", "after"] } },
    run: ({ state }) => { const to = state === "before" ? ALL : POLICY; slideTo(to); return describeStop(data, to); },
  }), [slideTo]);

  const x = scaleBand<number>().domain(data.weeks.map((d) => d.week)).range([M.l, w - M.r]).padding(0.18);
  const mid = (M.t + H - M.b) / 2;
  const up = scaleLinear().domain([0, maxC]).range([0, mid - GAP / 2 - M.t]);
  const down = scaleLinear().domain([0, maxD]).range([0, H - M.b - mid - GAP / 2]);
  const cutX = stop >= ALL ? w - M.r : (x(stop + 1) ?? 0) - (x.step() * x.padding()) / 2;

  return (
    <div className="fig" ref={ref}>
      <svg viewBox={`0 0 ${w} ${H}`} height={H} role="img" aria-label="Contact attempts and dollars collected by week since the last payment" aria-describedby={`${id}-out`}>
        <text className="fig-note" x={M.l} y={14}>Contact attempts per week</text>
        <text className="fig-note" x={M.l} y={H - 6}>Dollars collected per week</text>
        {data.weeks.map((d) => {
          const off = d.week > stop ? " f15-off" : "";
          return (
            <g key={d.week}>
              <rect className={`f15-effort${off}`} x={x(d.week)} width={x.bandwidth()} y={mid - GAP / 2 - up(d.contacts)} height={up(d.contacts)} />
              <rect className={`f15-dollars${off}`} x={x(d.week)} width={x.bandwidth()} y={mid + GAP / 2} height={Math.max(1, down(d.collected))} />
              {(d.week === 1 || d.week % 5 === 0) && <text className="fig-note" x={(x(d.week) ?? 0) + x.bandwidth() / 2} y={mid + 4} textAnchor="middle">{d.week}</text>}
            </g>
          );
        })}
        <line className="fig-cursor" x1={cutX} x2={cutX} y1={M.t} y2={H - M.b} />
      </svg>
      <div className="fig-controls">
        <Choice
          label="Policy"
          options={[{ key: "before", label: "Work every account" }, { key: "after", label: "Write off at the policy week" }]}
          value={stop === ALL ? "before" : stop === POLICY ? "after" : ("" as "before" | "after")}
          onChange={(k) => slideTo(k === "before" ? ALL : POLICY)}
        />
        <Slider id={`${id}-stop`} label={<>Stop after week <strong>{stop}</strong> since the last payment</>} value={stop} min={1} max={ALL} onChange={drag} valueText={`Week ${stop}`} />
      </div>
      <p id={`${id}-out`} className="fig-readout" aria-live="polite">{describeStop(data, stop)}</p>
      <DataTable
        caption="Every week in numbers"
        head={["Week", "Open accounts", "Contact attempts", "Collected"]}
        rows={data.weeks.map((d) => [d.week, d.open.toLocaleString("en-US"), d.contacts.toLocaleString("en-US"), `$${d.collected.toLocaleString("en-US")}`])}
      />
    </div>
  );
}
