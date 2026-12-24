import { useEffect, useId, useState } from "react";
import { scaleLinear } from "d3-scale";
import { registerFigureTool } from "@/lib/figure-tools";
import { Choice, DataTable, Slider, YAxis } from "../shared/Chart";
import { useChartWidth } from "../shared/useChart";
import { BALL_MM, describePosition, describeShot, DRILL_LABEL, positionsOf, shotsAt, TIP_MM, tips, type Drill, type Shot } from "./shots";
import "./f29.css";

const DRILLS: Drill[] = ["stop", "draw"];
const MAX_TIPS = 1.45;
const H = 300, M = { t: 28, r: 10, b: 28, l: 44 };
const BALL = 190;

/** Good shots are discs, the rest crosses, so outcome never rests on color. */
function Hit({ s, x, y }: { s: Shot; x: number; y: number }) {
  return s.good
    ? <circle className="f29-good" cx={x} cy={y} r={6} />
    : <path className="f29-bad" d={`M${x - 5},${y - 5}l10,10M${x + 5},${y - 5}l-10,10`} />;
}

/** F29: where the tip was set and where it arrived, shot by shot, in two filmed drills. */
export function StrokeExplorer() {
  const id = useId();
  const [ref, w] = useChartWidth();
  const [drill, setDrill] = useState<Drill>("stop");
  const [position, setPosition] = useState(4);
  const [index, setIndex] = useState(0);

  const show = (d: Drill, p: number) => { setDrill(d); setPosition(p); setIndex(0); };
  useEffect(() => registerFigureTool({
    figure: "F29", name: "show_position",
    description: "Show one drill and ladder position in F29: where the cue tip was set and where it hit the cue ball on every filmed shot. Higher positions are farther from the object ball.",
    parameters: {
      drill: { type: "string", description: "Which drill", enum: DRILLS },
      position: { type: "integer", description: "Ladder position; the draw drill has 1 to 4", minimum: 1, maximum: 6 },
    },
    run: ({ drill: d, position: p }) => {
      if (!positionsOf(d as Drill).includes(p as number)) return `No ${DRILL_LABEL[d as Drill].toLowerCase()} was filmed from position ${p}.`;
      show(d as Drill, p as number);
      return describePosition(d as Drill, p as number);
    },
  }), []);

  const list = shotsAt(drill, position);
  const shot = list[index];
  const side = w >= 600;
  const cw = side ? w - BALL - 24 : w;
  const y = scaleLinear().domain([0, MAX_TIPS]).range([M.t, H - M.b]);
  const x = (i: number) => M.l + ((i + 0.5) * (cw - M.l - M.r)) / list.length;
  // The ball seen from behind the cue, to scale.
  const k = (BALL - 10) / BALL_MM, c = BALL / 2;

  return (
    <div className="fig" ref={ref}>
      <div className="f29-pick">
        <Choice label="Drill" value={drill} onChange={(d) => show(d, positionsOf(d).includes(position) ? position : 3)} options={DRILLS.map((d) => ({ key: d, label: DRILL_LABEL[d] }))} />
        <Choice label="Ladder position" value={String(position)} onChange={(p) => show(drill, Number(p))} options={positionsOf(drill).map((p) => ({ key: String(p), label: String(p) }))} />
      </div>
      <div className={side ? "f29-row" : undefined}>
        <svg viewBox={`0 0 ${cw} ${H}`} height={H} style={{ width: cw }} role="img" aria-label="Tip height below centre for each shot, set and at the hit" aria-describedby={`${id}-out`}>
          <YAxis ticks={[0, 0.5, 1]} y={y} x0={M.l} x1={cw - M.r} format={(v) => (v === 0 ? "centre" : v.toFixed(1))} label="Tip widths below the ball's centre" />
          <rect className="f29-band" x={x(index) - 9} y={M.t - 6} width={18} height={H - M.t - M.b + 12} rx={6} />
          {list.map((s, i) => (
            <g key={`${s.run}-${s.n}`}>
              {s.set_height_mm !== null && (
                <>
                  <line className="f29-move" x1={x(i)} x2={x(i)} y1={y(tips(s.set_height_mm))} y2={y(tips(s.height_mm))} />
                  <line className="f29-set" x1={x(i) - 6} x2={x(i) + 6} y1={y(tips(s.set_height_mm))} y2={y(tips(s.set_height_mm))} />
                </>
              )}
              <Hit s={s} x={x(i)} y={y(tips(s.height_mm))} />
            </g>
          ))}
          <text className="fig-note" x={(M.l + cw) / 2} y={H - 8} textAnchor="middle">Shots in the order they were played</text>
        </svg>
        <svg className="f29-ball" viewBox={`0 0 ${BALL} ${BALL}`} width={BALL} height={BALL} style={{ width: BALL }} role="img" aria-label="The cue ball from behind the cue, with the set and the hit drawn to scale" aria-describedby={`${id}-out`}>
          <circle className="f29-cue" cx={c} cy={c} r={(BALL_MM / 2) * k} />
          <line className="f29-centre" x1={5} x2={BALL - 5} y1={c} y2={c} />
          <circle className={shot.good ? "f29-tip f29-tip-good" : "f29-tip f29-tip-bad"} cx={c} cy={c + shot.height_mm * k} r={(TIP_MM / 2) * k} />
          {shot.set_height_mm !== null && <circle className="f29-ring" cx={c} cy={c + shot.set_height_mm * k} r={(TIP_MM / 2) * k} />}
        </svg>
      </div>
      <ul className="fig-legend">
        <li><i className="f29-key-set" />Where the tip was set (bar, or dashed ring on the ball)</li>
        <li><i className="fig-dot" style={{ "--key": "var(--chart-3)" } as React.CSSProperties} />Hit, good shot</li>
        <li><b className="f29-key-bad" aria-hidden="true">×</b>Hit, not good</li>
      </ul>
      <div className="fig-controls">
        <Slider id={`${id}-shot`} label={<>Shot <strong>{index + 1}</strong> of {list.length}</>} value={index} min={0} max={list.length - 1} onChange={setIndex} valueText={describeShot(shot)} />
      </div>
      <p id={`${id}-out`} className="fig-readout" aria-live="polite">{describePosition(drill, position)} {describeShot(shot)}</p>
      <DataTable
        caption="These shots as a table"
        head={["Run and shot", "Set (tips)", "Hit (tips)", "Speed (m/s)", "Result"]}
        rows={list.map((s) => [`${s.run}.${s.n}`, s.set_height_mm === null ? "not read" : tips(s.set_height_mm).toFixed(2), tips(s.height_mm).toFixed(2), s.speed_m_s.toFixed(2), s.good ? "good" : "not good"])}
      />
    </div>
  );
}
