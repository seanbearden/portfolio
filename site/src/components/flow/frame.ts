import { edgeCurve, easeInOut, pointOn, type Curve, type Layout, type Pt } from "./layout";
import { segmentAt } from "./schedule";
import type { FlowItem, NodeId, Schedule, Segment } from "./types";

export type DotState = "moving" | "rework" | "dwell" | "queued" | "serving" | "done" | "dropped" | "waiting";

export interface Dot extends Pt {
  index: number;
  item: FlowItem;
  seg: Segment;
  state: DotState;
  /** ms since the item started its current rework trip, for the catch flash. */
  reworkAge?: number;
}

export interface Tally {
  /** Items resting at each node. */
  restAt: Map<NodeId, number>;
  /** Items waiting or being served at each capacity node, plus items resting at non-sink nodes. */
  waitingAt: Map<NodeId, number>;
  /** Items that have started at least one rework trip. */
  reworked: number;
  spawned: number;
}

export interface Frame {
  t: number;
  dots: Dot[];
  tally: Tally;
}

/**
 * Everything the renderer needs at clock t. Pure function of (schedule, layout, t),
 * so it can be unit tested without a canvas and the reduced-motion render is
 * exactly frameAt(schedule, layout, schedule.end).
 */
export function frameAt(sched: Schedule, layout: Layout, t: number): Frame {
  const { spec } = sched;
  const sinks = new Set(spec.nodes.filter((n) => n.sink).map((n) => n.id));
  const curves = new Map<number, Curve>();
  const curve = (i: number) => {
    let c = curves.get(i);
    if (!c) curves.set(i, (c = edgeCurve(spec.edges[i], layout)));
    return c;
  };

  const restAt = new Map<NodeId, number>();
  const waitingAt = new Map<NodeId, number>();
  const bump = (m: Map<NodeId, number>, k: NodeId) => m.set(k, (m.get(k) ?? 0) + 1);
  let reworked = 0;
  let spawned = 0;

  const dots: Dot[] = [];
  const queued: { dot: Dot; since: number; node: NodeId; forever: boolean }[] = [];

  for (const tl of sched.timelines) {
    const seg = segmentAt(tl, t);
    if (!seg) continue;
    spawned++;
    const firstRework = tl.segments.find((s) => s.kind === "travel" && spec.edges[s.edge].kind === "rework");
    if (firstRework && t >= firstRework.t0) reworked++;

    const base = { index: tl.index, item: tl.item, seg };
    switch (seg.kind) {
      case "travel": {
        const p = easeInOut(Math.min(1, Math.max(0, (t - seg.t0) / (seg.t1 - seg.t0))));
        const rework = spec.edges[seg.edge].kind === "rework";
        dots.push({ ...base, ...pointOn(curve(seg.edge), p), state: rework ? "rework" : "moving", reworkAge: rework ? t - seg.t0 : undefined });
        break;
      }
      case "dwell": {
        const c = layout.pos.get(seg.node)!;
        const a = t / 320 + tl.index * 2.39996; // golden-angle offsets keep dwelling dots apart
        const r = layout.nodeRadius * 0.62;
        dots.push({ ...base, x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, state: "dwell" });
        break;
      }
      case "serve": {
        const c = layout.pos.get(seg.node)!;
        bump(waitingAt, seg.node);
        dots.push({ ...base, x: c.x, y: c.y, state: "serving" });
        break;
      }
      case "queue": {
        bump(waitingAt, seg.node);
        const dot: Dot = { ...base, x: 0, y: 0, state: "queued" };
        dots.push(dot);
        queued.push({ dot, since: seg.t0, node: seg.node, forever: false });
        break;
      }
      case "rest": {
        bump(restAt, seg.node);
        if (sinks.has(seg.node)) {
          const pile = layout.pile.get(seg.node);
          const c = layout.pos.get(seg.node)!;
          const x = pile ? pile.x + (seg.slot % pile.cols) * pile.cell + pile.cell / 2 : c.x;
          const y = pile ? pile.y + Math.floor(seg.slot / pile.cols) * pile.cell + pile.cell / 2 : c.y;
          dots.push({ ...base, x, y, state: tl.item.outcome === "dropped" ? "dropped" : "done" });
        } else {
          bump(waitingAt, seg.node);
          const dot: Dot = { ...base, x: 0, y: 0, state: "waiting" };
          dots.push(dot);
          queued.push({ dot, since: seg.t0, node: seg.node, forever: true });
        }
        break;
      }
    }
  }

  // Lay queues out in arrival order; items that will wait indefinitely (open PRs) stand at the back.
  queued.sort((a, b) => Number(a.forever) - Number(b.forever) || a.since - b.since || a.dot.index - b.dot.index);
  const slots = new Map<NodeId, number>();
  for (const q of queued) {
    const i = slots.get(q.node) ?? 0;
    slots.set(q.node, i + 1);
    const lane = layout.queue.get(q.node);
    const c = layout.pos.get(q.node)!;
    if (!lane) {
      q.dot.x = c.x;
      q.dot.y = c.y - layout.nodeRadius - 10 - i * 10;
      continue;
    }
    const col = i % lane.perRow;
    const row = Math.floor(i / lane.perRow);
    q.dot.x = lane.x + col * lane.dx;
    q.dot.y = lane.y + row * lane.dy;
  }

  return { t, dots, tally: { restAt, waitingAt, reworked, spawned } };
}

/** Nearest dot to a point within `radius` px, for click and tap picking. */
export function pick(frame: Frame, x: number, y: number, radius = 14): Dot | null {
  let best: Dot | null = null;
  let bd = radius;
  for (const d of frame.dots) {
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist < bd) {
      bd = dist;
      best = d;
    }
  }
  return best;
}

/** Plain-language status of an item at time t, using its per-stop steps when the adapter gave them. */
export function describe(sched: Schedule, index: number, t: number): string {
  const tl = sched.timelines[index];
  const seg = segmentAt(tl, t);
  const { item } = tl;
  const node = (id: NodeId) => sched.spec.nodes.find((n) => n.id === id)?.label ?? id;
  if (!seg) return "Not started yet";
  const step = (hop: number) => item.steps?.[hop];
  switch (seg.kind) {
    case "travel":
      return sched.spec.edges[seg.edge].kind === "rework"
        ? (step(seg.hop) ?? `Sent back from ${node(seg.from)}`)
        : (step(seg.hop) ?? `On the way to ${node(seg.to)}`);
    case "dwell":
    case "serve":
      return step(seg.hop) ?? node(seg.node);
    case "queue":
      return `Waiting at ${node(seg.node)}`;
    case "rest":
      return step(seg.hop) ?? node(seg.node);
  }
}
