import { describe, expect, it } from "vitest";
import historyJson from "../../../../content/data/repo-history.json";
import { draw } from "./draw";
import { frameAt } from "./frame";
import { gridLayout } from "./layout";
import { schedule } from "./schedule";
import { f1Spec, type RepoHistory } from "./figures/f1";
import type { FlowColors } from "./types";

const colors: FlowColors = { ink: "#111", mute: "#666", line: "#ddd", surface: "#fff", accent: "#06c", hot: "#c30", ok: "#080" };

/** A 2D context that records calls instead of drawing, since jsdom has no canvas. */
function recorder() {
  const calls: string[] = [];
  const fills: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(target, key: string) {
      if (key in target) return target[key];
      return (...args: unknown[]) => {
        calls.push(key);
        if (key === "fillRect") fills.push(String(target.fillStyle));
        return args;
      };
    },
    set(target, key: string, value) {
      target[key] = value;
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, fills };
}

const spec = f1Spec(historyJson as RepoHistory);
const sched = schedule(spec);

describe("draw", () => {
  for (const [name, w, h] of [["wide", 1100, 400], ["narrow", 390, 560]] as const) {
    it(`paints the finished ${name} figure: one square per released PR, one outline per closed PR`, () => {
      const lay = gridLayout(spec, w, h);
      const frame = frameAt(sched, lay, sched.end);
      const { ctx, fills, calls } = recorder();
      draw(ctx, sched, lay, frame, colors, { pinned: frame.dots[0].index, spotlight: "approve", now: 350 });
      const released = frame.tally.restAt.get("ship") ?? 0;
      const closed = frame.tally.restAt.get("closed") ?? 0;
      // fillRect is used for released squares and the padlock body.
      expect(fills.filter((f) => f === colors.ok)).toHaveLength(released);
      expect(calls.filter((c) => c === "strokeRect")).toHaveLength(closed);
      expect(calls[0]).toBe("clearRect");
    });
  }

  it("paints moving, reworked and dwelling items mid-run", () => {
    const lay = gridLayout(spec, 1100, 400);
    const { ctx, calls } = recorder();
    for (let t = 0; t < sched.end; t += 997) {
      draw(ctx, sched, lay, frameAt(sched, lay, t), colors, { pinned: null, spotlight: null, now: t });
    }
    expect(calls.filter((c) => c === "arc").length).toBeGreaterThan(100);
  });
});
