import { useEffect, useId } from "react";
import { scaleLinear } from "d3-scale";
import { registerFigureTool } from "@/lib/figure-tools";
import raw from "../../../../content/data/synth/f13-vehicles.json";
import { DataTable, Slider, XAxis, YAxis } from "../shared/Chart";
import { useChartWidth, usePlayer } from "../shared/useChart";
import { describeStep, fitted, money, pavaSteps, type Car } from "./pava";
import "./f13.css";

const cars: Car[] = raw.points;
const steps = pavaSteps(cars.map((c) => c.price));
const LAST = steps.length - 1;
const H = 340, M = { t: 28, r: 14, b: 44, l: 56 };

/** F13: pool-adjacent-violators, one merge per step. */
export function Isotonic() {
  const id = useId();
  const [ref, w] = useChartWidth();
  const player = usePlayer(0, LAST, 900);
  const { value: k, set } = player;

  useEffect(() => registerFigureTool({
    figure: "F13", name: "show_merge",
    description: "Show the F13 isotonic regression after a number of merges; 0 is the raw data.",
    parameters: { n: { type: "integer", description: "Merges done", minimum: 0, maximum: LAST } },
    run: ({ n }) => { set(n as number); return describeStep(steps, n as number, cars); },
  }), [set]);

  const step = steps[k];
  const x = scaleLinear().domain([0, 165]).range([M.l, w - M.r]);
  const y = scaleLinear().domain([0, 28]).range([H - M.b, M.t]);
  const edge = (i: number) => (i <= 0 ? x(cars[0].miles) - 8 : i >= cars.length ? x(cars[cars.length - 1].miles) + 8 : (x(cars[i - 1].miles) + x(cars[i].miles)) / 2);
  const fit = fitted(step.blocks);

  return (
    <div className="fig" ref={ref}>
      <svg viewBox={`0 0 ${w} ${H}`} height={H} role="img" aria-label="Vehicle price against mileage with the pooled blocks" aria-describedby={`${id}-out`}>
        <YAxis ticks={[0, 5, 10, 15, 20, 25]} y={y} x0={M.l} x1={w - M.r} format={(v) => `$${v}k`} label="Price" />
        <XAxis ticks={[0, 40, 80, 120, 160]} x={x} y={H - M.b} format={(v) => `${v}k`} label="Mileage" center={(M.l + w - M.r) / 2} />
        {cars.map((c, i) => <line key={c.miles} className="f13-gap" x1={x(c.miles)} x2={x(c.miles)} y1={y(c.price)} y2={y(fit[i])} />)}
        {step.blocks.map((b, i) => {
          const state = i === step.merged ? "f13-new" : step.next !== null && (i === step.next || i === step.next + 1) ? "f13-next" : "";
          return <line key={`${b.start}-${b.end}`} className={`f13-block ${state}`} x1={edge(b.start)} x2={edge(b.end + 1)} y1={y(b.mean)} y2={y(b.mean)} />;
        })}
        {cars.map((c) => <circle key={c.miles} className="f13-car" cx={x(c.miles)} cy={y(c.price)} r={4.5} />)}
      </svg>
      <div className="fig-controls">
        <button type="button" onClick={() => (player.playing ? player.pause() : player.play())}>{player.playing ? "Pause" : "Play the merges"}</button>
        <button type="button" onClick={() => set(Math.min(LAST, k + 1))} disabled={k === LAST}>One merge</button>
        <button type="button" onClick={() => set(0)} disabled={k === 0}>Start over</button>
        <Slider id={`${id}-k`} label={<>Merges done: <strong>{k}</strong> of {LAST}</>} value={k} min={0} max={LAST} onChange={set} valueText={`${k} merges`} />
      </div>
      <ul className="fig-legend">
        <li><i className="fig-dot" style={{ "--key": "var(--chart-5)" } as React.CSSProperties} />One car</li>
        <li><i style={{ "--key": "var(--chart-1)" } as React.CSSProperties} />A block: cars that share one fitted price</li>
        <li><i style={{ "--key": "var(--chart-4)" } as React.CSSProperties} />Next pair out of order (thick, dashed)</li>
        <li><i style={{ "--key": "var(--chart-2)" } as React.CSSProperties} />Just merged (thickest)</li>
      </ul>
      <p id={`${id}-out`} className="fig-readout" aria-live={player.playing ? "off" : "polite"}>{describeStep(steps, k, cars)}</p>
      <DataTable
        caption="Every car, its price and its fitted price at this step"
        head={["Mileage", "Price", "Fitted"]}
        rows={cars.map((c, i) => [`${c.miles}k`, money(c.price), money(fit[i])])}
      />
    </div>
  );
}
