import { useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { draw } from "./draw";
import { describe, frameAt, pick, type Frame, type Tally } from "./frame";
import { gridLayout, type Layout } from "./layout";
import { schedule } from "./schedule";
import { COLOR_KEYS, prefersReducedMotion, readColors, watchTheme } from "./theme";
import type { FlowColors, FlowItem, FlowSpec, Schedule, Tone } from "./types";
import "./flow.css";

export interface TotalDef {
  key: string;
  label: string;
  tone?: Tone;
  count: (tally: Tally) => number;
}

export interface TableColumn {
  key: string;
  label: string;
}

/** What the Guide (and anything else on the page) can do to a flow figure. */
export interface FlowHandle {
  /** Pin an item and return a sentence about it; null when the id is unknown. */
  explainItem(id: string): string | null;
  /** Pin an item and replay its trip from the moment it starts. */
  followItem(id: string): boolean;
  highlightNode(id: string, ms?: number): void;
  /** Add an item that starts now, e.g. the Guide's "show me a guardrail catching a change". */
  injectItem(item: FlowItem): void;
  play(): void;
  pause(): void;
  replay(): void;
  seek(t: number): void;
}

export interface FlowFigureProps {
  spec: FlowSpec;
  title: string;
  subtitle?: string;
  caption: ReactNode;
  /** Screen-reader description of the finished figure. */
  summary: string;
  totals?: TotalDef[];
  columns?: TableColumn[];
  /** Line under the scrubber naming the newest item in play, e.g. a PR and its date. */
  nowLabel?: (item: FlowItem) => string;
  theme?: "auto" | "light" | "dark";
  /** Stage height in px, wide and narrow (<560px). Reserved before hydration. */
  height?: number;
  narrowHeight?: number;
  /** Places the nodes; the default is the two-row grid. Pass a stable function, not an inline one. */
  layoutFn?: typeof gridLayout;
  autoplay?: boolean;
  /** Called after a user clicks a dot, so a host Guide can follow along. */
  onSelect?: (item: FlowItem | null) => void;
  ref?: Ref<FlowHandle>;
  /** Catalog number ("F1"); sets the element id and data-figure the Guide's corpus reads. */
  figureId?: string;
}

const TAIL = 600; // ms after the last arrival before the run counts as finished

export function FlowFigure({
  spec: initialSpec,
  title,
  subtitle,
  caption,
  summary,
  totals = [],
  columns = [],
  nowLabel,
  theme = "auto",
  figureId,
  height = 400,
  narrowHeight = 560,
  layoutFn = gridLayout,
  autoplay = true,
  onSelect,
  ref,
}: FlowFigureProps) {
  const uid = useId();
  const [spec, setSpec] = useState(initialSpec);
  const sched = useMemo(() => schedule(spec), [spec]);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [playing, setPlaying] = useState(false);
  const [announce, setAnnounce] = useState("");

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const probesRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const scrubRef = useRef<HTMLInputElement>(null);
  const nowRef = useRef<HTMLDivElement>(null);
  const totalRefs = useRef(new Map<string, HTMLElement>());

  // Mutable animation state lives in refs so a frame never re-renders React.
  const clock = useRef(0);
  const pinned = useRef<number | null>(null);
  const spotlight = useRef<{ id: string; until: number } | null>(null);
  const colors = useRef<FlowColors | null>(null);
  const lastFrame = useRef<Frame | null>(null);
  const schedRef = useRef<Schedule>(sched);
  const layoutRef = useRef<Layout | null>(null);
  const playingRef = useRef(false);
  const inView = useRef(true);

  const runEnd = sched.end + TAIL;

  // Callbacks and formatters from props, read through a ref so `paint` stays stable
  // and inline props from the host never restart the animation.
  const hostRef = useRef({ totals, nowLabel, onSelect });
  useEffect(() => {
    hostRef.current = { totals, nowLabel, onSelect };
  }, [totals, nowLabel, onSelect]);

  const paint = useCallback(() => {
    const cv = canvasRef.current;
    const lay = layoutRef.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !lay || !ctx) return;
    if (!colors.current && probesRef.current) colors.current = readColors(probesRef.current);
    const s = schedRef.current;
    const t = clock.current;
    const frame = frameAt(s, lay, t);
    lastFrame.current = frame;
    const now = performance.now();
    if (spotlight.current && now > spotlight.current.until) spotlight.current = null;
    draw(ctx, s, lay, frame, colors.current!, { pinned: pinned.current, spotlight: spotlight.current?.id ?? null, now });

    const { totals: tots, nowLabel: fmtNow } = hostRef.current;
    for (const tot of tots) {
      const el = totalRefs.current.get(tot.key);
      if (el) el.textContent = String(tot.count(frame.tally));
    }
    if (scrubRef.current) scrubRef.current.value = String(Math.round(Math.min(t, s.end)));
    if (nowRef.current && fmtNow) {
      const newest = frame.tally.spawned > 0 ? s.timelines[frame.tally.spawned - 1]?.item : undefined;
      nowRef.current.textContent = newest ? fmtNow(newest) : "";
    }
    const tip = tipRef.current;
    if (tip) {
      const d = pinned.current == null ? undefined : frame.dots.find((x) => x.index === pinned.current);
      if (!d) tip.hidden = true;
      else {
        tip.hidden = false;
        tip.replaceChildren(`#${d.item.id} ${d.item.label}`, Object.assign(document.createElement("em"), { textContent: describe(s, d.index, t) }));
        tip.style.left = `${Math.max(8, Math.min(lay.width - 268, d.x + 14))}px`;
        tip.style.top = `${Math.max(8, d.y - 58)}px`;
      }
    }
  }, []);

  // Keep refs in step with React state (effects, not render, per the hooks rules).
  useEffect(() => {
    schedRef.current = sched;
    paint();
  }, [sched, paint]);
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  // Size the canvas and lay out nodes whenever the stage box changes.
  useEffect(() => {
    const stage = stageRef.current;
    const cv = canvasRef.current;
    if (!stage || !cv) return;
    const resize = () => {
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(r.width * dpr);
      cv.height = Math.round(r.height * dpr);
      cv.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pileSizes = new Map<string, number>();
      for (const tl of schedRef.current.timelines) {
        const last = tl.item.route[tl.item.route.length - 1];
        pileSizes.set(last, (pileSizes.get(last) ?? 0) + 1);
      }
      const lay = layoutFn(schedRef.current.spec, r.width, r.height, { pileSizes });
      layoutRef.current = lay;
      setLayout(lay);
      paint();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [paint, sched, layoutFn]);

  // Theme: re-read token colors when the host theme or OS scheme changes.
  useEffect(
    () =>
      watchTheme(() => {
        colors.current = null;
        paint();
      }),
    [paint],
  );

  // Until it plays, the figure shows its finished state. That is the whole
  // figure for reduced-motion readers, and the server-rendered first paint.
  useEffect(() => {
    clock.current = schedRef.current.end;
    paint();
  }, [paint]);

  // Autoplay from the start the first time the figure scrolls into view (never
  // under reduced motion), and only animate while it stays on screen.
  const autoplayRef = useRef(autoplay);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const io = new IntersectionObserver((es) => {
      inView.current = es[0]?.isIntersecting ?? true;
      if (inView.current && autoplayRef.current) {
        autoplayRef.current = false;
        if (!prefersReducedMotion()) {
          clock.current = 0;
          setPlaying(true);
        }
      }
    });
    io.observe(stage);
    return () => io.disconnect();
  }, []);

  // The loop runs only while playing; it stops itself at the end of the run.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(50, now - last) : 16;
      last = now;
      if (inView.current && !document.hidden) {
        clock.current += dt;
        paint();
        if (clock.current >= runEnd && !spotlight.current) {
          setPlaying(false);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, paint, runEnd]);

  const select = useCallback(
    (index: number | null, speak: boolean) => {
      pinned.current = index;
      paint();
      const s = schedRef.current;
      const item = index == null ? null : s.timelines[index].item;
      if (speak && item && index != null) setAnnounce(`#${item.id} ${item.label}: ${describe(s, index, clock.current)}`);
      hostRef.current.onSelect?.(item);
    },
    [paint],
  );

  const api = useMemo<FlowHandle>(
    () => ({
      explainItem(id) {
        const s = schedRef.current;
        const tl = s.timelines.find((x) => x.item.id === id);
        if (!tl) return null;
        // If the item is not on screen yet, jump to where it settles so the reader sees its outcome.
        if (clock.current < tl.spawn) {
          clock.current = Math.min(s.end, tl.segments[tl.segments.length - 1].t0);
          setPlaying(false);
        }
        select(tl.index, true);
        return `#${tl.item.id} ${tl.item.label}: ${describe(s, tl.index, clock.current)}`;
      },
      followItem(id) {
        const s = schedRef.current;
        const tl = s.timelines.find((x) => x.item.id === id);
        if (!tl) return false;
        clock.current = Math.max(0, tl.spawn - 200);
        select(tl.index, true);
        setPlaying(true);
        return true;
      },
      highlightNode(id, ms = 3200) {
        spotlight.current = { id, until: performance.now() + ms };
        if (!playingRef.current) {
          // Run the loop just long enough to pulse, without advancing the figure clock past its end.
          const stopAt = performance.now() + ms;
          const pulse = () => {
            paint();
            if (performance.now() < stopAt && !playingRef.current) requestAnimationFrame(pulse);
          };
          requestAnimationFrame(pulse);
        }
      },
      injectItem(item) {
        const at = Math.min(clock.current, schedRef.current.end);
        clock.current = at;
        setSpec((prev) => ({ ...prev, items: [...prev.items.filter((x) => x.id !== item.id), { ...item, spawnAt: at }] }));
        setPlaying(true);
      },
      play() {
        if (clock.current >= schedRef.current.end + TAIL) clock.current = 0;
        setPlaying(true);
      },
      pause() {
        setPlaying(false);
      },
      replay() {
        clock.current = 0;
        pinned.current = null;
        setPlaying(true);
      },
      seek(t) {
        clock.current = Math.max(0, Math.min(t, schedRef.current.end));
        paint();
      },
    }),
    [paint, select],
  );
  useImperativeHandle(ref, () => api, [api]);

  const onCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = lastFrame.current;
    const d = f ? pick(f, e.clientX - r.left, e.clientY - r.top) : null;
    select(d ? d.index : null, true);
  };

  const finalTally = useMemo(() => (layout ? frameAt(sched, layout, sched.end).tally : null), [sched, layout]);
  const [tableOpen, setTableOpen] = useState(false);
  const descId = `${uid}-desc`;

  return (
    <figure
      className="flow-figure"
      id={figureId}
      data-figure={figureId}
      data-theme={theme === "auto" ? undefined : theme}
      aria-labelledby={`${uid}-title`}
      aria-describedby={totals.length ? `${descId} ${uid}-totals` : descId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && pinned.current != null) select(null, false);
      }}
    >
      <span ref={probesRef} aria-hidden="true">
        {COLOR_KEYS.map((k) => (
          <span key={k} data-flow-color={k} />
        ))}
      </span>
      <div className="flow-bar">
        <span className="flow-title" id={`${uid}-title`}>
          {title} {subtitle && <span>· {subtitle}</span>}
        </span>
        <button type="button" className="flow-btn" onClick={() => (playing ? api.pause() : api.play())} aria-pressed={playing}>
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" className="flow-btn" onClick={() => api.replay()}>
          Replay
        </button>
      </div>
      <div className="flow-scrubrow">
        <label htmlFor={`${uid}-scrub`}>Timeline</label>
        <input
          ref={scrubRef}
          id={`${uid}-scrub`}
          className="flow-scrub"
          type="range"
          min={0}
          max={Math.round(sched.end)}
          step={10}
          defaultValue={0}
          onInput={(e) => {
            setPlaying(false);
            api.seek(Number(e.currentTarget.value));
          }}
        />
      </div>
      <div className="flow-now" ref={nowRef} aria-hidden="true" />
      <div className="flow-stage" ref={stageRef} style={{ "--flow-h": `${height}px`, "--flow-h-narrow": `${narrowHeight}px` } as React.CSSProperties}>
        <canvas ref={canvasRef} aria-hidden="true" onClick={onCanvasClick} />
        {layout &&
          spec.nodes.map((n) => {
            const l = layout.label.get(n.id)!;
            return (
              <div key={n.id} className="flow-label" data-align={l.align} style={{ left: l.x, top: l.y }}>
                <b>{n.label}</b>
                {n.detail && <span>{n.detail}</span>}
              </div>
            );
          })}
        <div className="flow-tip" ref={tipRef} hidden aria-hidden="true" />
      </div>
      {totals.length > 0 && (
        <div className="flow-totals" style={{ "--flow-cols": totals.length } as React.CSSProperties} aria-hidden="true">
          {totals.map((t) => (
            <div key={t.key} data-tone={t.tone}>
              <strong
                ref={(el) => {
                  if (el) totalRefs.current.set(t.key, el);
                  else totalRefs.current.delete(t.key);
                }}
              >
                0
              </strong>
              <span>{t.label}</span>
            </div>
          ))}
        </div>
      )}
      <figcaption className="flow-caption">
        <p id={descId}>{summary}</p>
        {finalTally && totals.length > 0 && (
          <p className="flow-sr" id={`${uid}-totals`}>{`Totals: ${totals.map((t) => `${t.count(finalTally)} ${t.label}`).join(", ")}.`}</p>
        )}
        {caption}
        {columns.length > 0 && (
          <details onToggle={(e) => setTableOpen(e.currentTarget.open)}>
            <summary className="flow-summary">Every item in this figure ({spec.items.length})</summary>
            {tableOpen && (
              <div className="flow-tablewrap">
                <table className="flow-table">
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">Item</th>
                      {columns.map((c) => (
                        <th key={c.key} scope="col">
                          {c.label}
                        </th>
                      ))}
                      <th scope="col">
                        <span className="flow-sr">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {spec.items.map((it) => (
                      <tr key={it.id}>
                        <td>{it.id}</td>
                        <td>{it.label}</td>
                        {columns.map((c) => (
                          <td key={c.key}>{it.facts?.[c.key] ?? ""}</td>
                        ))}
                        <td>
                          <button type="button" className="flow-show" onClick={() => api.explainItem(it.id)} aria-label={`Show #${it.id} on the figure`}>
                            Show
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </details>
        )}
        <div className="flow-sr" aria-live="polite">
          {announce}
        </div>
      </figcaption>
    </figure>
  );
}
