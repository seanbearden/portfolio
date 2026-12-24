/**
 * Flow engine data model.
 *
 * A figure is a directed graph of nodes and edges, plus items that walk a known
 * route through it. The engine turns that into a deterministic schedule
 * (schedule.ts), so the figure's state is a pure function of one clock value:
 * play, pause, scrub, replay and the reduced-motion "finished state" are all
 * just different values of t.
 *
 * Layout is separate from the model (layout.ts): F1 uses a hand-placed grid,
 * F5 hands FlowFigure its own `layout`.
 */

export type NodeId = string;

export type Tone = "neutral" | "accent" | "hot" | "ok" | "mute";

export interface FlowNode {
  id: NodeId;
  /** Short HTML label under or beside the node. Never drawn on the canvas. */
  label: string;
  detail?: string;
  /** Grid placement used by gridLayout. Other layouts may ignore it. */
  col: number;
  row?: number;
  /** Grid placement override for the narrow (vertical) layout. */
  narrow?: { col?: number; row?: number };
  /** A sink keeps the items that end there in a pile. */
  sink?: boolean;
  /**
   * Items served at once. Unset means unlimited (items pass or dwell freely).
   * A gate with capacity 1 is a single named human.
   */
  capacity?: number;
  /** Time one item occupies a server at a capacity node, in ms. */
  service?: number;
  /** Random dwell range at uncapped nodes, in ms. */
  dwell?: [number, number];
  icon?: "lock" | "shield" | "none";
  tone?: Tone;
}

export type EdgeKind = "main" | "rework" | "exit";

export interface FlowEdge {
  from: NodeId;
  to: NodeId;
  kind?: EdgeKind;
  /** Travel time in ms. Default 800. */
  duration?: number;
  /** Curvature as a fraction of the edge length; sign picks the side. */
  bend?: number;
  /** Stroke width in px for a band whose thickness carries a count (F5). Default by kind. */
  width?: number;
}

export type Outcome = "done" | "dropped" | "waiting";

export interface FlowItem {
  id: string;
  label: string;
  /** Nodes visited in order, loops included. The last node is where it rests. */
  route: NodeId[];
  /**
   * What happened at each visit, parallel to `route` (same length). Shown in
   * the tooltip and the data table. Optional; the engine falls back to labels.
   */
  steps?: string[];
  outcome: Outcome;
  /** Spawn time in ms. Unset items are spaced evenly by the scheduler. */
  spawnAt?: number;
  /** Free-form facts for the data table, e.g. { implementer: "Claude Code" }. */
  facts?: Record<string, string | number>;
  /** Draw a ring: this item will be (or was) caught at some point. */
  flagged?: boolean;
}

export interface FlowSpec {
  id: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  items: FlowItem[];
  /** Gap between evenly spaced spawns, ms. Default fits the run into ~12 s. */
  spawnGap?: number;
  /** Seed for dwell jitter, so every replay and every reduced-motion render match. */
  seed?: number;
}

/* ---------- schedule output ---------- */

export type Segment =
  | { kind: "travel"; t0: number; t1: number; hop: number; from: NodeId; to: NodeId; edge: number }
  | { kind: "dwell"; t0: number; t1: number; hop: number; node: NodeId }
  | { kind: "queue"; t0: number; t1: number; hop: number; node: NodeId }
  | { kind: "serve"; t0: number; t1: number; hop: number; node: NodeId }
  | { kind: "rest"; t0: number; t1: number; hop: number; node: NodeId; slot: number };

export interface ItemTimeline {
  item: FlowItem;
  index: number;
  spawn: number;
  segments: Segment[];
}

export interface Schedule {
  spec: FlowSpec;
  timelines: ItemTimeline[];
  /** Time at which every item has reached its resting place. */
  end: number;
  /** Index of edges by "from>to". */
  edgeIndex: Map<string, number>;
}

/* ---------- theming ---------- */

export interface FlowColors {
  ink: string;
  mute: string;
  line: string;
  surface: string;
  accent: string;
  hot: string;
  ok: string;
}
