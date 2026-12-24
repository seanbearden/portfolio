import { useEffect, useId, useMemo, useState } from "react";
import { scaleLinear } from "d3-scale";
import { area, line } from "d3-shape";
import { registerFigureTool } from "@/lib/figure-tools";
import { Slider, XAxis, YAxis } from "../shared/Chart";
import { useChartWidth, usePlayer } from "../shared/useChart";
import { plantedInstance, solve } from "./dmm";
import { CLAUSES, VARIABLES } from "./size";
import "./f18.css";

const H = 300, H2 = 130, M = { t: 28, r: 14, b: 44, l: 44 };
const PLAY_MS = 9000, TICK = 40;
const MAX_POINTS = 260; // per trace

const build = (seed: number) => {
  const inst = plantedInstance(VARIABLES, CLAUSES, seed);
  const run = solve(inst, seed);
  const last = run.frames.length - 1;
  const every = Math.max(1, Math.ceil(last / MAX_POINTS));
  const at = Array.from({ length: Math.floor(last / every) + 1 }, (_, i) => i * every);
  if (at[at.length - 1] !== last) at.push(last);
  return { run, last, at };
};

const describeRun = (seed: number, steps: number, solved: boolean) =>
  solved
    ? `Instance ${seed}: ${VARIABLES} variables and ${CLAUSES} clauses, all satisfied after ${steps} integration steps.`
    : `Instance ${seed}: not solved within ${steps} integration steps.`;

/** F18: voltages of a digital memcomputing machine evolving until every 3-SAT clause holds. */
export function SatSolver() {
  const [ref, w] = useChartWidth();
  const [seed, setSeed] = useState(1);
  // Solved in the browser after mount: 50 traces would add a lot of HTML for no reader.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => registerFigureTool({
    figure: "F18", name: "new_sat_instance",
    description: "Give the F18 memcomputing solver a numbered 3-SAT instance and watch it solve it.",
    parameters: { n: { type: "integer", description: "Instance number", minimum: 1, maximum: 9999 } },
    run: ({ n }) => { setSeed(n as number); const b = build(n as number); return describeRun(n as number, b.last, b.run.solved); },
  }), []);

  return (
    <div className="fig f18" ref={ref}>
      {mounted ? <Solve key={seed} seed={seed} w={w} onNew={() => setSeed((s) => (s % 9999) + 1)} autoplay={seed !== 1} /> : <p>The solver runs in your browser and needs JavaScript.</p>}
    </div>
  );
}

function Solve({ seed, w, onNew, autoplay }: { seed: number; w: number; onNew: () => void; autoplay: boolean }) {
  const id = useId();
  const { run, last, at } = useMemo(() => build(seed), [seed]);
  // The clock counts ticks, so a short and a long solve both play in about nine seconds.
  const ticks = PLAY_MS / TICK;
  const player = usePlayer(0, ticks, TICK);
  const { play, set } = player;
  useEffect(() => { if (autoplay) play(); }, [autoplay, play]);
  const step = Math.round((player.value / ticks) * last);
  const open = new Set(run.frames[step].open);

  const x = scaleLinear().domain([0, last]).range([M.l, w - M.r]);
  const y = scaleLinear().domain([-1, 1]).range([H - M.b, M.t]);
  const maxOpen = Math.max(...at.map((s) => run.frames[s].open.length));
  const y2 = scaleLinear().domain([0, maxOpen]).range([H2 - 8, 24]);
  const paths = useMemo(() => {
    const sx = scaleLinear().domain([0, last]).range([M.l, w - M.r]);
    const sy = scaleLinear().domain([-1, 1]).range([H - M.b, M.t]);
    return Array.from({ length: VARIABLES }, (_, n) => ({
      d: line<number>((s) => sx(s), (s) => sy(run.frames[s].voltages[n]))(at) ?? "",
      on: run.frames[last].voltages[n] > 0,
    }));
  }, [run, at, last, w]);

  const cols = Math.min(43, Math.floor(w / 14));
  const cell = w / cols;
  const rows = Math.ceil(CLAUSES / cols);

  return (
    <>
      <svg viewBox={`0 0 ${w} ${H}`} height={H} role="img" aria-label="Voltage of every variable against integration step" aria-describedby={`${id}-out`}>
        <defs><clipPath id={`${id}-clip`}><rect x={0} y={0} width={x(step) + 1} height={H} /></clipPath></defs>
        <YAxis ticks={[-1, 0, 1]} y={y} x0={M.l} x1={w - M.r} format={(v) => (v > 0 ? `+${v}` : String(v))} label="Voltage of each variable (above 0 is true)" />
        <XAxis ticks={x.ticks(5).filter(Number.isInteger)} x={x} y={H - M.b} label="Integration step" center={(M.l + w - M.r) / 2} />
        <g clipPath={`url(#${id}-clip)`}>
          {paths.map((p, n) => <path key={n} d={p.d} className={p.on ? "f18-true" : "f18-false"} />)}
        </g>
        <line className="fig-cursor" x1={x(step)} x2={x(step)} y1={M.t} y2={H - M.b} />
      </svg>
      <svg viewBox={`0 0 ${w} ${H2}`} height={H2} role="img" aria-label="Unsatisfied clauses against integration step" aria-describedby={`${id}-out`}>
        <defs><clipPath id={`${id}-clip2`}><rect x={0} y={0} width={x(step) + 1} height={H2} /></clipPath></defs>
        <text className="fig-note" x={4} y={12}>Clauses still unsatisfied</text>
        <g className="fig-axis">
          <text x={M.l - 8} y={y2(maxOpen) + 4} textAnchor="end">{maxOpen}</text>
          <text x={M.l - 8} y={y2(0) + 4} textAnchor="end">0</text>
          <line x1={M.l} x2={w - M.r} y1={y2(0)} y2={y2(0)} />
        </g>
        <path clipPath={`url(#${id}-clip2)`} className="f18-open" d={area<number>((s) => x(s), () => y2(0), (s) => y2(run.frames[s].open.length))(at) ?? ""} />
      </svg>
      <svg viewBox={`0 0 ${w} ${rows * cell}`} height={rows * cell} role="img" aria-label="One square per clause, filled when satisfied" aria-describedby={`${id}-out`}>
        {Array.from({ length: CLAUSES }, (_, m) => (
          <rect key={m} className={open.has(m) ? "f18-clause f18-unsat" : "f18-clause"} x={(m % cols) * cell + 1.5} y={Math.floor(m / cols) * cell + 1.5} width={cell - 3} height={cell - 3} rx={2} />
        ))}
      </svg>
      <ul className="fig-legend">
        <li><i style={{ "--key": "var(--chart-1)" } as React.CSSProperties} />Ends true</li>
        <li><i style={{ "--key": "var(--chart-2)" } as React.CSSProperties} />Ends false</li>
        <li><i className="fig-dot" style={{ "--key": "var(--chart-3)" } as React.CSSProperties} />Satisfied clause (filled square)</li>
        <li><i className="fig-ring" style={{ "--key": "var(--chart-4)" } as React.CSSProperties} />Unsatisfied clause (outlined square)</li>
      </ul>
      <div className="fig-controls">
        <button type="button" onClick={() => (player.playing ? player.pause() : play())}>{player.playing ? "Pause" : "Solve it again"}</button>
        <button type="button" onClick={onNew}>New instance</button>
        <Slider id={`${id}-step`} label={<>Step <strong>{step}</strong> of {last}</>} value={player.value} min={0} max={ticks} onChange={set} valueText={`Step ${step}, ${open.size} clauses unsatisfied`} />
      </div>
      <p id={`${id}-out`} className="fig-readout" aria-live={player.playing ? "off" : "polite"}>
        {step === last ? describeRun(seed, last, run.solved) : `Step ${step}: ${open.size} of ${CLAUSES} clauses unsatisfied.`}
      </p>
    </>
  );
}
