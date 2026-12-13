import type { FlowNode, FlowSpec, ItemTimeline, Schedule, Segment } from "./types";

const DEFAULT_TRAVEL = 800;
const DEFAULT_SERVICE = 400;
/** Target length of a full run when spawns are evenly spaced. */
const TARGET_RUN = 12_000;

/** mulberry32: small, fast, seeded PRNG so every render of a figure is identical. */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const edgeKey = (from: string, to: string) => `${from}>${to}`;

export function defaultSpawnGap(n: number): number {
  return Math.min(520, Math.max(40, TARGET_RUN / Math.max(1, n)));
}

/** Throws on routes that use a missing node or edge, so a bad adapter fails the build, not the page. */
export function validate(spec: FlowSpec): void {
  const nodes = new Set(spec.nodes.map((n) => n.id));
  const edges = new Set(spec.edges.map((e) => edgeKey(e.from, e.to)));
  for (const e of spec.edges) {
    if (!nodes.has(e.from) || !nodes.has(e.to)) throw new Error(`${spec.id}: edge ${e.from}>${e.to} names a missing node`);
  }
  const ids = new Set<string>();
  for (const it of spec.items) {
    if (ids.has(it.id)) throw new Error(`${spec.id}: duplicate item id ${it.id}`);
    ids.add(it.id);
    if (it.route.length === 0) throw new Error(`${spec.id}: item ${it.id} has an empty route`);
    if (!nodes.has(it.route[0])) throw new Error(`${spec.id}: item ${it.id} starts at missing node ${it.route[0]}`);
    for (let i = 1; i < it.route.length; i++) {
      if (!edges.has(edgeKey(it.route[i - 1], it.route[i]))) {
        throw new Error(`${spec.id}: item ${it.id} uses missing edge ${it.route[i - 1]}>${it.route[i]}`);
      }
    }
    if (it.steps && it.steps.length !== it.route.length) {
      throw new Error(`${spec.id}: item ${it.id} has ${it.steps.length} steps for ${it.route.length} route stops`);
    }
  }
}

interface Ev {
  t: number;
  seq: number;
  type: "arrive" | "free";
  item: number;
  hop: number;
  node: string;
}

/**
 * Discrete-event simulation of every item's walk. Capacity nodes are FIFO
 * multi-server queues; other nodes hold an item for a seeded random dwell.
 * Pure: same spec in, same schedule out.
 */
export function schedule(spec: FlowSpec): Schedule {
  validate(spec);
  const rand = prng(spec.seed ?? 1);
  const nodeById = new Map<string, FlowNode>(spec.nodes.map((n) => [n.id, n]));
  const edgeIndex = new Map(spec.edges.map((e, i) => [edgeKey(e.from, e.to), i] as const));
  const gap = spec.spawnGap ?? defaultSpawnGap(spec.items.length);

  const timelines: ItemTimeline[] = spec.items.map((item, index) => ({
    item,
    index,
    spawn: item.spawnAt ?? index * gap,
    segments: [],
  }));

  const events: Ev[] = [];
  let seq = 0;
  const push = (e: Omit<Ev, "seq">) => {
    // Keep events sorted by (t, seq); insertion from the back is cheap because most pushes are near the end.
    const ev = { ...e, seq: seq++ };
    let i = events.length;
    while (i > 0 && (events[i - 1].t > ev.t || (events[i - 1].t === ev.t && events[i - 1].seq > ev.seq))) i--;
    events.splice(i, 0, ev);
  };

  const queues = new Map<string, { item: number; hop: number; since: number }[]>();
  const servers = new Map<string, number[]>(); // freeAt per server
  const restCount = new Map<string, number>();

  const depart = (item: number, hop: number, t: number) => {
    const tl = timelines[item];
    const from = tl.item.route[hop];
    const to = tl.item.route[hop + 1];
    const ei = edgeIndex.get(edgeKey(from, to))!;
    const dur = spec.edges[ei].duration ?? DEFAULT_TRAVEL;
    tl.segments.push({ kind: "travel", t0: t, t1: t + dur, hop, from, to, edge: ei });
    push({ t: t + dur, type: "arrive", item, hop: hop + 1, node: to });
  };

  const pump = (nodeId: string, t: number) => {
    const node = nodeById.get(nodeId)!;
    const q = queues.get(nodeId) ?? [];
    const free = servers.get(nodeId) ?? Array.from({ length: node.capacity ?? 1 }, () => 0);
    servers.set(nodeId, free);
    while (q.length) {
      const s = free.findIndex((f) => f <= t);
      if (s < 0) return;
      const { item, hop, since } = q.shift()!;
      const service = node.service ?? DEFAULT_SERVICE;
      const tl = timelines[item];
      if (t > since) tl.segments.push({ kind: "queue", t0: since, t1: t, hop, node: nodeId });
      tl.segments.push({ kind: "serve", t0: t, t1: t + service, hop, node: nodeId });
      free[s] = t + service;
      push({ t: t + service, type: "free", item: -1, hop: -1, node: nodeId });
      depart(item, hop, t + service);
    }
  };

  timelines.forEach((tl, i) => push({ t: tl.spawn, type: "arrive", item: i, hop: 0, node: tl.item.route[0] }));

  let end = 0;
  while (events.length) {
    const ev = events.shift()!;
    if (ev.type === "free") {
      pump(ev.node, ev.t);
      continue;
    }
    const tl = timelines[ev.item];
    const node = nodeById.get(ev.node)!;
    const last = ev.hop === tl.item.route.length - 1;
    if (last) {
      const slot = restCount.get(ev.node) ?? 0;
      restCount.set(ev.node, slot + 1);
      tl.segments.push({ kind: "rest", t0: ev.t, t1: Infinity, hop: ev.hop, node: ev.node, slot });
      end = Math.max(end, ev.t);
    } else if (node.capacity) {
      const q = queues.get(ev.node) ?? [];
      q.push({ item: ev.item, hop: ev.hop, since: ev.t });
      queues.set(ev.node, q);
      pump(ev.node, ev.t);
    } else {
      const [lo, hi] = node.dwell ?? [0, 0];
      const d = lo + (hi - lo) * rand();
      if (d > 0) tl.segments.push({ kind: "dwell", t0: ev.t, t1: ev.t + d, hop: ev.hop, node: ev.node });
      depart(ev.item, ev.hop, ev.t + d);
    }
  }

  return { spec, timelines, end, edgeIndex };
}

/** The segment an item is in at time t, or null before it spawns. */
export function segmentAt(tl: ItemTimeline, t: number): Segment | null {
  if (t < tl.spawn) return null;
  // Segments are appended in time order; scan from the end since most lookups are late in a run.
  for (let i = tl.segments.length - 1; i >= 0; i--) {
    const s = tl.segments[i];
    if (t >= s.t0) return t < s.t1 || s.kind === "rest" ? s : (tl.segments[i + 1] ?? s);
  }
  // Between spawn and the first segment (zero-dwell first stop): treat as leaving the first node.
  return tl.segments[0] ?? null;
}
