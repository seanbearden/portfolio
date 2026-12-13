import { useEffect, useId, useRef, useState } from "react";
import { registerFigureTool } from "@/lib/figure-tools";
import type { ScenarioView } from "./scenarios";
import "./f06.css";

const CHAR_MS = 14;
const LINE_PAUSE = 220;

function reducedMotion(): boolean {
  return typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
}

/**
 * F6: a terminal replays an agent's mistaken change and the guard output that
 * stopped it. Output text comes from running the real guard at build time.
 * Typing is skipped with reduced motion; every line is in the DOM from the
 * start (hidden ones are revealed, not created), so screen readers get it all.
 */
export function GuardReplay({ scenarios, repo }: { scenarios: ScenarioView[]; repo: string }) {
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(Number.POSITIVE_INFINITY); // characters revealed; Infinity = all
  const timer = useRef<number | undefined>(undefined);
  const id = useId();
  const s = scenarios[active];
  const lines = [...s.attempt.map((t) => ({ t, kind: "in" as const })), ...s.output.map((t) => ({ t, kind: "out" as const }))];

  const play = (i: number) => {
    window.clearTimeout(timer.current);
    setActive(i);
    if (reducedMotion()) {
      setShown(Number.POSITIVE_INFINITY);
      return;
    }
    const total = [...scenarios[i].attempt, ...scenarios[i].output].reduce((n, l) => n + l.length, 0);
    let n = 0;
    setShown(0);
    const tick = () => {
      n += 3;
      setShown(n);
      if (n < total) timer.current = window.setTimeout(tick, CHAR_MS);
    };
    timer.current = window.setTimeout(tick, LINE_PAUSE);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(
    () =>
      registerFigureTool({
        figure: "F6",
        name: "play_scenario",
        description: "Replay one F6 guardrail scenario: an agent's mistaken change and the real guard output that stopped it.",
        parameters: { name: { type: "string", description: "Scenario", enum: scenarios.map((x) => x.key) } },
        run: ({ name }) => {
          const i = scenarios.findIndex((x) => x.key === name);
          play(i);
          const sc = scenarios[i];
          return `${sc.title}: stopped by the ${sc.guard.name.toLowerCase()}. ${sc.why}`;
        },
      }),
    // play is stable enough for a registration made once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scenarios],
  );

  let budget = shown;
  return (
    <div className="f06">
      <div className="f06-tabs" role="tablist" aria-label="Scenarios">
        {scenarios.map((x, i) => (
          <button
            key={x.key}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === active}
            aria-controls={`${id}-panel`}
            onClick={() => play(i)}
          >
            {x.title}
          </button>
        ))}
      </div>
      <div className="f06-term" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${active}`}>
        <div className="f06-bar" aria-hidden="true"><span /><span /><span /></div>
        <pre>
          {lines.map((l, i) => {
            const take = Math.max(0, Math.min(l.t.length, budget));
            budget -= l.t.length;
            const visible = take > 0;
            return (
              <span key={i} className={`f06-line f06-${l.kind}${l.t.startsWith("+") ? " f06-add" : l.t.startsWith("-") ? " f06-del" : ""}`}>
                <span aria-hidden="true">{visible ? l.t.slice(0, take) : ""}</span>
                <span className="sr-only">{l.t}</span>
                {"\n"}
              </span>
            );
          })}
        </pre>
      </div>
      <p className="f06-why">
        <strong>{s.guard.name}</strong>{" "}
        (<a href={`${repo}${s.guard.file}`} target="_blank" rel="noopener noreferrer">{s.guard.file}</a>). {s.why}
      </p>
      <button type="button" className="f06-replay" onClick={() => play(active)}>Replay</button>
    </div>
  );
}
