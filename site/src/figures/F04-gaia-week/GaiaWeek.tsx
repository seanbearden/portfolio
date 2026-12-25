import { useEffect, useRef, useState } from "react";
import { registerFigureTool } from "@/lib/figure-tools";
import { EVENT_IDS, WEEK, describeEvent } from "./week";
import "./f04.css";

const COLS = [
  { key: "before", label: "AI prepares" },
  { key: "decide", label: "Humans decide" },
  { key: "after", label: "AI files or drafts" },
] as const;

/**
 * F4: a GAIA Scrum week as a timeline. Every event renders in full (no-JS readers
 * get the whole week); the island adds the day rail, marks the event in view,
 * and lets the Guide jump to an event.
 */
export function GaiaWeek() {
  const [active, setActive] = useState(WEEK[0].id);
  const refs = useRef<Record<string, HTMLElement | null>>({});

  const go = (id: string) => {
    setActive(id);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    refs.current[id]?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  };

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (hit) setActive((hit.target as HTMLElement).dataset.event!);
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: [0, 0.5, 1] },
    );
    Object.values(refs.current).forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(
    () =>
      registerFigureTool({
        figure: "F4",
        name: "go_to_day",
        description: "Scroll the F4 GAIA week timeline to one event and describe it.",
        parameters: { event: { type: "string", description: "Event", enum: EVENT_IDS } },
        run: ({ event }) => {
          go(event as string);
          return describeEvent(event as string);
        },
      }),
    [],
  );

  return (
    <div className="f04">
      <nav className="f04-rail" aria-label="Events in the week">
        {WEEK.map((e) => (
          <button key={e.id} type="button" aria-current={active === e.id ? "step" : undefined} onClick={() => go(e.id)}>
            <span className="f04-day">{e.day}</span>
            <span>{e.name}</span>
          </button>
        ))}
      </nav>
      <ol className="f04-events">
        {WEEK.map((e) => (
          <li key={e.id} data-event={e.id} ref={(el) => { refs.current[e.id] = el; }} className={active === e.id ? "f04-on" : undefined}>
            <h4><span className="f04-day">{e.day}</span> {e.name}</h4>
            <div className="f04-cols">
              {COLS.map((c) => (
                <section key={c.key} className={`f04-${c.key}`}>
                  <h5>{c.label}</h5>
                  <ul>{e[c.key].map((t) => <li key={t}>{t}</li>)}</ul>
                </section>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
