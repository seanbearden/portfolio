import { useCallback, useEffect, useRef, useState } from "react";
import { registerFigureTool } from "@/lib/figure-tools";
import { drawFarm, H, W } from "./draw";
import { MOMENT_IDS, ROLES, START, WEATHER_IDS, MOMENTS, describeMoment, momentOf, stateFor, type FarmState, type MomentId, type RoleId, type SceneId } from "./moments";
import "./f31.css";

const SCENES: { id: SceneId; label: string }[] = [
  { id: "sun", label: "The Sun" },
  { id: "alien", label: "The alien" },
  { id: "weather", label: "The weather" },
];
const VISIT_SECONDS = 9;
/** The one frame of the visit that readers who prefer less motion see. */
const VISIT_STILL = 0.755;
const FPS = 12;

/** F31: the farm analogy as a small game screen. Words in moments.ts, pixels in draw.ts. */
export function Farm() {
  const [state, setState] = useState<FarmState>(START);
  const [point, setPoint] = useState<RoleId>();
  const [paused, setPaused] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ state, point, paused, sun: START.sun / 100, weather: START.weather as number, visit: 0, t: 0 });
  live.current.state = state;
  live.current.point = point;
  live.current.paused = paused;

  const show = useCallback((next: FarmState) => {
    if (next.scene === "alien") live.current.visit = 0;
    setPaused(false);
    setState(next);
  }, []);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let last = 0;
    let onScreen = true;

    const paint = () => {
      const l = live.current;
      drawFarm(ctx, { scene: l.state.scene, sun: l.sun, weather: l.weather, visit: l.visit, t: l.t, point: l.point });
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 1000 / FPS) return;
      const dt = Math.min(0.2, (now - last) / 1000);
      last = now;
      const l = live.current;
      if (motion.matches) {
        const [sun, weather, visit] = [l.state.sun / 100, l.state.weather, VISIT_STILL];
        const key = JSON.stringify([l.state, l.point]);
        if (key === still) return;
        still = key;
        Object.assign(l, { sun, weather, visit, t: 1 });
        return paint();
      }
      // the slider answers even while the farm is paused
      l.sun += (l.state.sun / 100 - l.sun) * Math.min(1, dt * 7);
      l.weather += (l.state.weather - l.weather) * Math.min(1, dt * 4);
      if (!l.paused) {
        l.t += dt;
        if (l.state.scene === "alien") l.visit = Math.min(1, l.visit + dt / VISIT_SECONDS);
      }
      paint();
    };
    let still = "";
    const start = () => { cancelAnimationFrame(raf); if (onScreen) raf = requestAnimationFrame(tick); };
    // one callback can carry several changes; only the newest says where the canvas is now
    const io = new IntersectionObserver((seen) => { onScreen = seen[seen.length - 1].isIntersecting; start(); });
    io.observe(canvas.current!);
    const reset = () => { still = ""; };
    motion.addEventListener("change", reset);
    start();
    return () => { cancelAnimationFrame(raf); io.disconnect(); motion.removeEventListener("change", reset); };
  }, []);

  useEffect(
    () =>
      registerFigureTool({
        figure: "F31",
        name: "show_farm_moment",
        description: "Show one moment of the F31 GAIA Scrum farm analogy, such as the Sun too close or the alien's crop circle, and explain it.",
        parameters: { moment: { type: "string", description: "Which moment", enum: MOMENT_IDS } },
        run: ({ moment }) => {
          show(stateFor(moment as MomentId));
          return describeMoment(moment as MomentId);
        },
      }),
    [show],
  );

  const m = momentOf(state);
  return (
    <div className="f31">
      <div className="f31-tabs" role="group" aria-label="What happens on the farm">
        {SCENES.map((s) => (
          <button key={s.id} type="button" aria-pressed={state.scene === s.id} onClick={() => show({ ...state, scene: s.id })}>{s.label}</button>
        ))}
      </div>

      <div className="f31-screen">
        <canvas ref={canvas} width={W} height={H} role="img" aria-label={`Pixel art of the farm. ${m.title}. ${m.farm}`} />
        <button type="button" className="f31-pause" onClick={() => setPaused((p) => !p)}>{paused ? "Play" : "Pause"}</button>
      </div>

      <div className="f31-control">
        {state.scene === "sun" && (
          <label>
            <span>How close is the Sun?</span>
            <input type="range" min={0} max={100} value={state.sun} aria-valuetext={m.title} onChange={(e) => setState({ ...state, sun: Number(e.target.value) })} />
            <span className="f31-ends" aria-hidden="true"><span>Far</span><span>On top of the farm</span></span>
          </label>
        )}
        {state.scene === "alien" && <button type="button" onClick={() => show({ ...state })}>Land again</button>}
        {state.scene === "weather" && (
          <div className="f31-tabs" role="group" aria-label="How hard is it raining?">
            {WEATHER_IDS.map((id, n) => (
              <button key={id} type="button" aria-pressed={state.weather === n} onClick={() => setState({ ...state, weather: n })}>{MOMENTS[id].title}</button>
            ))}
          </div>
        )}
      </div>

      <div className="f31-says" aria-live="polite">
        <h4>{m.title}</h4>
        <dl>
          <div><dt>On the farm</dt><dd>{m.farm}</dd></div>
          <div><dt>On the team</dt><dd>{m.team}</dd></div>
          <div><dt>What helps</dt><dd>{m.remedy}</dd></div>
        </dl>
      </div>

      <h4 className="f31-who">Who is who</h4>
      <ul className="f31-roles">
        {ROLES.map((r) => (
          <li key={r.id}>
            <button type="button" aria-pressed={point === r.id} onClick={() => setPoint(point === r.id ? undefined : r.id)}>
              <span className="f31-name">{r.name}</span> <span className="f31-scrum">{r.scrum}</span>
              <span className="f31-does">{r.does}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
