import { useEffect, useId, useMemo, useState } from "react";
import { scaleLinear, scaleLog } from "d3-scale";
import { line } from "d3-shape";
import { registerFigureTool } from "@/lib/figure-tools";
import raw from "../../../../content/data/synth/f19-resonance.json";
import { DataTable, Slider, XAxis, YAxis } from "../shared/Chart";
import { useChartWidth, usePlayer } from "../shared/useChart";
import { describeNoise, PEAK, PERIODS, potential, SAMPLES, theorySnr, trajectory, type F19Data } from "./model";
import "./f19.css";

const data = raw as F19Data;
const LO = 0.04, HI = 0.5, STEPS = 60;
/** Slider positions are even in log noise, like the chart below. */
const noiseAt = (s: number) => LO * (HI / LO) ** (s / STEPS);
const slotOf = (d: number) => Math.round((Math.log(d / LO) / Math.log(HI / LO)) * STEPS);
const M = { t: 28, r: 14, b: 44, l: 48 };
const HT = 220, HW = 170, HS = 250;

/** F19: noise that helps a weak signal get through a double well. */
export function Resonance() {
  const id = useId();
  const [ref, w] = useChartWidth();
  const [slot, setSlot] = useState(slotOf(PEAK));
  const d = noiseAt(slot);
  const path = useMemo(() => trajectory(d, data.a, data.w), [d]);
  const player = usePlayer(0, SAMPLES - 1, 30);
  const now = player.value;

  useEffect(() => registerFigureTool({
    figure: "F19", name: "set_noise",
    description: "Set the noise level in the F19 stochastic resonance figure and read how well the weak signal gets through. Theory puts the best level at 0.125.",
    parameters: { d: { type: "number", description: "Noise intensity", minimum: LO, maximum: HI } },
    run: ({ d: v }) => { const s = slotOf(v as number); setSlot(s); const n = noiseAt(s); return describeNoise(n, data.a, trajectory(n, data.a, data.w)); },
  }), []);

  const x = scaleLinear().domain([0, SAMPLES - 1]).range([M.l, w - M.r]);
  const y = scaleLinear().domain([-1.8, 1.8]).range([HT - M.b, M.t]).clamp(true);
  const phase = (i: number) => Math.cos((2 * Math.PI * PERIODS * i) / SAMPLES);
  const idx = Array.from({ length: SAMPLES }, (_, i) => i);

  const tilt = 0.12 * phase(now);
  const wx = scaleLinear().domain([-1.75, 1.75]).range([M.l, w - M.r]);
  const wy = scaleLinear().domain([-0.45, 0.55]).range([HW - 12, 20]).clamp(true);
  const well = Array.from({ length: 81 }, (_, i) => -1.75 + (3.5 * i) / 80);
  const px = Math.max(-1.7, Math.min(1.7, path[now]));

  const sx = scaleLog().domain([LO, HI]).range([M.l, w - M.r]);
  const sy = scaleLinear().domain([0, 0.1]).range([HS - M.b, M.t]);
  const curve = Array.from({ length: STEPS + 1 }, (_, s) => noiseAt(s));

  return (
    <div className="fig" ref={ref}>
      <div className="fig-controls">
        <Slider id={`${id}-d`} label={<>Noise <strong>{d.toFixed(3)}</strong></>} value={slot} min={0} max={STEPS} onChange={setSlot} valueText={`Noise ${d.toFixed(3)}`} />
        <button type="button" onClick={() => (player.playing ? player.pause() : player.play())}>{player.playing ? "Pause" : "Play the particle"}</button>
      </div>
      <svg viewBox={`0 0 ${w} ${HW}`} height={HW} role="img" aria-label="Particle in a double well that the push tilts back and forth" aria-describedby={`${id}-out`}>
        <text className="fig-note" x={4} y={12}>The particle, in two wells that the push tilts</text>
        <path className="f19-well" d={line<number>((v) => wx(v), (v) => wy(potential(v, tilt)))(well) ?? ""} />
        <circle className="f19-ball" cx={wx(px)} cy={wy(potential(px, tilt)) - 8} r={8} />
      </svg>
      <svg viewBox={`0 0 ${w} ${HT}`} height={HT} role="img" aria-label="Particle position over time with the weak push" aria-describedby={`${id}-out`}>
        <YAxis ticks={[-1, 0, 1]} y={y} x0={M.l} x1={w - M.r} format={String} label="Position" />
        <XAxis ticks={[0, 2, 4, 6, 8, 10].map((p) => (p * (SAMPLES - 1)) / PERIODS)} x={x} y={HT - M.b} format={(v) => String(Math.round((v * PERIODS) / (SAMPLES - 1)))} label="Time, in periods of the push" center={(M.l + w - M.r) / 2} />
        <path className="f19-path" d={line<number>((v, i) => x(i), (v) => y(v))(path) ?? ""} />
        <path className="f19-push" d={line<number>((i) => x(i), (i) => y(phase(i)))(idx) ?? ""} />
        <line className="fig-cursor" x1={x(now)} x2={x(now)} y1={M.t} y2={HT - M.b} />
      </svg>
      <svg viewBox={`0 0 ${w} ${HS}`} height={HS} role="img" aria-label="Signal-to-noise ratio against noise level, rising to a peak and falling" aria-describedby={`${id}-out`}>
        <YAxis ticks={[0, 0.05, 0.1]} y={sy} x0={M.l} x1={w - M.r} format={(v) => v.toFixed(2)} label="Signal-to-noise ratio" />
        <XAxis ticks={[0.05, 0.1, 0.2, 0.4]} x={sx} y={HS - M.b} label="Noise level (log scale)" center={(M.l + w - M.r) / 2} />
        <path className="f19-theory" d={line<number>((v) => sx(v), (v) => sy(theorySnr(v, data.a)))(curve) ?? ""} />
        {data.points.map((p) => <circle key={p.d} className="f19-sim" cx={sx(p.d)} cy={sy(p.snr)} r={4.5} />)}
        <line className="fig-cursor" x1={sx(d)} x2={sx(d)} y1={M.t} y2={HS - M.b} />
      </svg>
      <ul className="fig-legend">
        <li><i style={{ "--key": "var(--chart-1)" } as React.CSSProperties} />Particle, and theory curve</li>
        <li><i style={{ "--key": "var(--chart-2)" } as React.CSSProperties} />The push (dashed, not to scale)</li>
        <li><i className="fig-ring" style={{ "--key": "var(--chart-3)" } as React.CSSProperties} />Simulation, {data.particles.toLocaleString("en-US")} particles each</li>
      </ul>
      <p id={`${id}-out`} className="fig-readout" aria-live="polite">{describeNoise(d, data.a, path)}</p>
      <DataTable
        caption="Simulated and theoretical signal-to-noise ratio"
        head={["Noise", "Simulated", "Theory"]}
        rows={data.points.map((p) => [p.d, p.snr.toFixed(3), theorySnr(p.d, data.a).toFixed(3)])}
      />
    </div>
  );
}
