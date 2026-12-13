import type { FlowEdge, FlowSpec, NodeId } from "./types";

export interface Pt {
  x: number;
  y: number;
}

export interface Layout {
  width: number;
  height: number;
  vertical: boolean;
  nodeRadius: number;
  pos: Map<NodeId, Pt>;
  /** Where each HTML label sits, and how it is anchored. */
  label: Map<NodeId, Pt & { align: "center" | "left" }>;
  /** Top-left of each sink's pile, its column count and cell size. */
  pile: Map<NodeId, Pt & { cols: number; cell: number }>;
  /** Where the first queued item sits at a capacity node, and the step to the next. */
  queue: Map<NodeId, Pt & { dx: number; dy: number; perRow: number }>;
  /** Bend sign multiplier (vertical layouts flip arcs to the side without labels). */
  bendSign: 1 | -1;
}

export interface GridLayoutOptions {
  /** Below this width the grid turns vertical (columns become rows). */
  breakpoint?: number;
  /** Expected pile sizes, used to choose pile columns. */
  pileSizes?: Map<NodeId, number>;
}

/**
 * Places nodes on a col/row grid. Horizontal on wide screens, vertical on
 * narrow ones. Figures with computed layouts (d3-sankey for F5, d3-hierarchy
 * for F11) can build a Layout directly instead.
 */
export function gridLayout(spec: FlowSpec, width: number, height: number, opts: GridLayoutOptions = {}): Layout {
  const vertical = width < (opts.breakpoint ?? 560);
  const cols = Math.max(...spec.nodes.map((n) => n.col)) + 1;
  const nodeRadius = vertical ? 18 : 22;
  const cell = vertical ? 6 : 7;
  const pos = new Map<NodeId, Pt>();
  const label = new Map<NodeId, Pt & { align: "center" | "left" }>();
  const pile = new Map<NodeId, Pt & { cols: number; cell: number }>();
  const queue = new Map<NodeId, Pt & { dx: number; dy: number; perRow: number }>();

  if (!vertical) {
    const mx = 80;
    const span = cols > 1 ? (width - 2 * mx) / (cols - 1) : 0;
    for (const n of spec.nodes) {
      const row = n.row ?? 0;
      const p = { x: mx + n.col * span, y: height * (row === 0 ? 0.3 : 0.66) };
      pos.set(n.id, p);
      label.set(n.id, { x: p.x, y: p.y + nodeRadius + 8, align: "center" });
      if (n.sink) {
        const size = opts.pileSizes?.get(n.id) ?? 40;
        const maxCols = Math.max(4, Math.floor((span * 0.85) / cell));
        // Aim for a pile about twice as wide as it is tall, within the column.
        const c = Math.min(maxCols, Math.max(6, Math.ceil(Math.sqrt(size * 2.2))));
        pile.set(n.id, { x: p.x - (c * cell) / 2, y: p.y + nodeRadius + 48, cols: c, cell });
      }
      if (n.capacity) {
        queue.set(n.id, { x: p.x - nodeRadius - 10, y: p.y - nodeRadius - 12, dx: -11, dy: -11, perRow: Math.max(3, Math.floor((span - 60) / 11)) });
      }
    }
  } else {
    const top = 44;
    const bottom = 96; // room for the last node's label and pile
    const span = cols > 1 ? (height - top - bottom) / (cols - 1) : 0;
    for (const n of spec.nodes) {
      const row = n.narrow?.row ?? n.row ?? 0;
      const col = n.narrow?.col ?? n.col;
      const p = { x: row === 0 ? 56 : width * 0.78, y: top + col * span };
      pos.set(n.id, p);
      // Side-branch nodes carry their label underneath, so it never runs off the right edge.
      label.set(n.id, row === 0 ? { x: p.x + nodeRadius + 10, y: p.y, align: "left" } : { x: p.x, y: p.y + nodeRadius + 6, align: "center" });
      if (n.sink) {
        const c = row === 0 ? Math.max(6, Math.floor((width * 0.55 - (p.x + nodeRadius + 10)) / cell)) : Math.max(6, Math.floor(Math.min(150, 2 * (width - p.x - 8)) / cell));
        pile.set(n.id, row === 0 ? { x: p.x + nodeRadius + 10, y: p.y + 22, cols: c, cell } : { x: p.x - (c * cell) / 2, y: p.y + nodeRadius + 44, cols: c, cell });
      }
      if (n.capacity) {
        queue.set(n.id, { x: p.x + nodeRadius + 12, y: p.y - nodeRadius - 4, dx: 10, dy: -10, perRow: Math.max(3, Math.floor((width * 0.5 - 90) / 10)) });
      }
    }
  }
  return { width, height, vertical, nodeRadius, pos, label, pile, queue, bendSign: vertical ? -1 : 1 };
}

/* ---------- edge geometry: one quadratic Bezier per edge ---------- */

export interface Curve {
  a: Pt;
  c: Pt;
  b: Pt;
}

export function edgeCurve(edge: FlowEdge, layout: Layout): Curve {
  const a = layout.pos.get(edge.from)!;
  const b = layout.pos.get(edge.to)!;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const k = (edge.bend ?? 0) * len * layout.bendSign;
  // Normal (-dy, dx) / len; with y pointing down a positive bend on a right-to-left edge lifts the arc.
  const c = { x: (a.x + b.x) / 2 + (-dy / len) * k, y: (a.y + b.y) / 2 + (dx / len) * k };
  return { a, c, b };
}

export function pointOn({ a, c, b }: Curve, p: number): Pt {
  const q = 1 - p;
  return { x: q * q * a.x + 2 * q * p * c.x + p * p * b.x, y: q * q * a.y + 2 * q * p * c.y + p * p * b.y };
}

export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
