import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { prefersReducedMotion } from "@/components/flow/theme";

/** Width the server renders at; the client then draws at the real width, so chart text never shrinks on phones. */
const SSR_WIDTH = 720;

export function useChartWidth(): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(SSR_WIDTH);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

export interface Player {
  value: number;
  playing: boolean;
  /** Jump to a value and stop. */
  set(v: number): void;
  /** Run to the end; restarts from the beginning when already there. Jumps under reduced motion. */
  play(): void;
  pause(): void;
}

/** A whole-number clock from `from` to `to`, one step every `stepMs`. Never starts by itself. */
export function usePlayer(from: number, to: number, stepMs: number, initial = to): Player {
  const [value, setValue] = useState(initial);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setValue((v) => Math.min(to, v + 1)), stepMs);
    return () => window.clearInterval(id);
  }, [playing, to, stepMs]);

  const running = playing && value < to;
  useEffect(() => {
    if (playing && value >= to) setPlaying(false);
  }, [playing, value, to]);

  const set = useCallback((v: number) => {
    setPlaying(false);
    setValue(v);
  }, []);
  const pause = useCallback(() => setPlaying(false), []);
  const play = useCallback(() => {
    if (prefersReducedMotion()) {
      setValue(to);
      return;
    }
    setValue((v) => (v >= to ? from : v));
    setPlaying(true);
  }, [from, to]);
  return { value, playing: running, set, play, pause };
}
