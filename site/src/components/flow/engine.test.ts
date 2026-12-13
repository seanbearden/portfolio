import { describe as suite, expect, it } from "vitest";
import { describe, frameAt, pick } from "./frame";
import { edgeCurve, gridLayout, pointOn } from "./layout";
import { prng, schedule, segmentAt, validate } from "./schedule";
import type { FlowSpec } from "./types";

/** A small pipeline with a rework loop, a single-server gate and two sinks: the shape of F1. */
function pipeline(items: FlowSpec["items"], extra: Partial<FlowSpec> = {}): FlowSpec {
  return {
    id: "t",
    spawnGap: 100,
    nodes: [
      { id: "a", label: "A", col: 0 },
      { id: "b", label: "B", col: 1, dwell: [50, 150] },
      { id: "g", label: "Gate", col: 2, capacity: 1, service: 300 },
      { id: "s", label: "Ship", col: 3, sink: true },
      { id: "x", label: "Drop", col: 2, row: 1, sink: true },
    ],
    edges: [
      { from: "a", to: "b" },
      { from: "b", to: "g" },
      { from: "g", to: "b", kind: "rework", bend: 0.5 },
      { from: "g", to: "s" },
      { from: "g", to: "x", kind: "exit" },
    ],
    items,
    ...extra,
  };
}

const ok = (id: string) => ({ id, label: id, route: ["a", "b", "g", "s"], outcome: "done" as const });

suite("prng", () => {
  it("is deterministic per seed and stays in [0, 1)", () => {
    const a = prng(7);
    const b = prng(7);
    const xs = Array.from({ length: 1000 }, () => a());
    expect(xs).toEqual(Array.from({ length: 1000 }, () => b()));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
  });
});

suite("validate", () => {
  it("rejects a route over a missing edge", () => {
    expect(() => validate(pipeline([{ id: "1", label: "", route: ["a", "s"], outcome: "done" }]))).toThrow(/missing edge a>s/);
  });
  it("rejects steps that do not match the route", () => {
    expect(() => validate(pipeline([{ ...ok("1"), steps: ["only one"] }]))).toThrow(/1 steps for 4/);
  });
  it("rejects duplicate ids", () => {
    expect(() => validate(pipeline([ok("1"), ok("1")]))).toThrow(/duplicate/);
  });
});

suite("schedule", () => {
  it("is deterministic", () => {
    const spec = pipeline([ok("1"), ok("2"), ok("3")]);
    expect(schedule(spec).timelines.map((t) => t.segments)).toEqual(schedule(spec).timelines.map((t) => t.segments));
  });

  it("produces contiguous segments that end in one rest", () => {
    const s = schedule(pipeline([ok("1"), { id: "2", label: "", route: ["a", "b", "g", "b", "g", "x"], outcome: "dropped" }]));
    for (const tl of s.timelines) {
      expect(tl.segments[0].t0).toBe(tl.spawn);
      for (let i = 1; i < tl.segments.length; i++) expect(tl.segments[i].t0).toBeCloseTo(tl.segments[i - 1].t1, 6);
      expect(tl.segments.at(-1)!.kind).toBe("rest");
      expect(tl.segments.filter((x) => x.kind === "rest")).toHaveLength(1);
    }
  });

  it("serves a capacity-1 gate one item at a time, first come first served", () => {
    // Ten items arrive faster than the gate's 300 ms service: a queue must form.
    const s = schedule(pipeline(Array.from({ length: 10 }, (_, i) => ok(String(i)))));
    const serves = s.timelines.flatMap((tl) => tl.segments.filter((x) => x.kind === "serve").map((x) => ({ ...x, id: tl.index })));
    serves.sort((p, q) => p.t0 - q.t0);
    for (let i = 1; i < serves.length; i++) expect(serves[i].t0).toBeGreaterThanOrEqual(serves[i - 1].t1 - 1e-9);
    expect(s.timelines.some((tl) => tl.segments.some((x) => x.kind === "queue"))).toBe(true);
    // FIFO: whoever reached the gate first is served first.
    const arrivals = s.timelines.map((tl) => {
      const first = tl.segments.find((x) => x.kind === "queue" || x.kind === "serve")!;
      const serve = tl.segments.find((x) => x.kind === "serve")!;
      return { arrive: first.t0, serve: serve.t0 };
    });
    arrivals.sort((p, q) => p.arrive - q.arrive);
    for (let i = 1; i < arrivals.length; i++) expect(arrivals[i].serve).toBeGreaterThanOrEqual(arrivals[i - 1].serve);
  });

  it("numbers pile slots per sink in arrival order", () => {
    const s = schedule(pipeline([ok("1"), ok("2"), { id: "3", label: "", route: ["a", "b", "g", "x"], outcome: "dropped" }]));
    const rests = s.timelines.map((tl) => tl.segments.at(-1)!);
    expect(rests.map((r) => (r.kind === "rest" ? [r.node, r.slot] : null))).toEqual([
      ["s", 0],
      ["s", 1],
      ["x", 0],
    ]);
    expect(s.end).toBe(Math.max(...rests.map((r) => r.t0)));
  });

  it("honours explicit spawn times", () => {
    const s = schedule(pipeline([{ ...ok("1"), spawnAt: 5000 }]));
    expect(s.timelines[0].spawn).toBe(5000);
    expect(segmentAt(s.timelines[0], 4999)).toBeNull();
    expect(segmentAt(s.timelines[0], 5000)).not.toBeNull();
  });
});

suite("layout", () => {
  const spec = pipeline([ok("1")]);
  it("lays out horizontally when wide and vertically when narrow", () => {
    const wide = gridLayout(spec, 1000, 400);
    expect(wide.vertical).toBe(false);
    expect(wide.pos.get("a")!.x).toBeLessThan(wide.pos.get("s")!.x);
    const narrow = gridLayout(spec, 390, 560);
    expect(narrow.vertical).toBe(true);
    expect(narrow.pos.get("a")!.y).toBeLessThan(narrow.pos.get("s")!.y);
  });
  it("keeps every node inside the stage", () => {
    for (const [w, h] of [
      [1200, 400],
      [600, 400],
      [390, 560],
      [320, 560],
    ]) {
      const l = gridLayout(spec, w, h);
      for (const p of l.pos.values()) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(w);
        expect(p.y).toBeGreaterThan(0);
        expect(p.y).toBeLessThan(h);
      }
    }
  });
  it("bends rework arcs above the track when horizontal and away from labels when vertical", () => {
    const rework = spec.edges[2];
    const wide = gridLayout(spec, 1000, 400);
    const top = pointOn(edgeCurve(rework, wide), 0.5);
    expect(top.y).toBeLessThan(wide.pos.get("b")!.y);
    const narrow = gridLayout(spec, 390, 560);
    const side = pointOn(edgeCurve(rework, narrow), 0.5);
    expect(side.x).toBeLessThan(narrow.pos.get("b")!.x);
  });
});

suite("frameAt", () => {
  const spec = pipeline([ok("1"), ok("2"), { id: "3", label: "", route: ["a", "b", "g", "b", "g", "x"], outcome: "dropped" }, { id: "4", label: "", route: ["a", "b", "g"], outcome: "waiting" }]);
  const sched = schedule(spec);
  const lay = gridLayout(spec, 1000, 400);

  it("shows nothing before the first spawn and every item at the end", () => {
    expect(frameAt(sched, lay, -1).dots).toHaveLength(0);
    const end = frameAt(sched, lay, sched.end);
    expect(end.dots).toHaveLength(4);
    expect(end.tally.restAt.get("s")).toBe(2);
    expect(end.tally.restAt.get("x")).toBe(1);
    expect(end.tally.waitingAt.get("g")).toBe(1);
    expect(end.tally.reworked).toBe(1);
    expect(end.dots.map((d) => d.state).sort()).toEqual(["done", "done", "dropped", "waiting"]);
  });

  it("keeps every dot finite and on the stage at every moment of the run", () => {
    for (let t = 0; t <= sched.end; t += 37) {
      for (const d of frameAt(sched, lay, t).dots) {
        expect(Number.isFinite(d.x) && Number.isFinite(d.y)).toBe(true);
        expect(d.x).toBeGreaterThanOrEqual(0);
        expect(d.x).toBeLessThanOrEqual(lay.width);
        expect(d.y).toBeGreaterThanOrEqual(0);
        expect(d.y).toBeLessThanOrEqual(lay.height);
      }
    }
  });

  it("picks the nearest dot within the radius", () => {
    const f = frameAt(sched, lay, sched.end);
    const d = f.dots[0];
    expect(pick(f, d.x + 1, d.y)?.index).toBe(d.index);
    expect(pick(f, -100, -100)).toBeNull();
  });

  it("describes items with their steps when given", () => {
    const withSteps = pipeline([{ ...ok("1"), steps: ["asked", "built", "approved", "shipped"] }]);
    const s = schedule(withSteps);
    expect(describe(s, 0, -1)).toBe("Not started yet");
    expect(describe(s, 0, s.end)).toBe("shipped");
  });
});

suite("branching graphs (the F11 shape)", () => {
  it("routes items down different branches of a tree", () => {
    const tree: FlowSpec = {
      id: "tree",
      nodes: [
        { id: "root", label: "Apply", col: 0 },
        { id: "cheap", label: "Cheap data", col: 1 },
        { id: "approve", label: "Approve", col: 2, sink: true },
        { id: "deep", label: "Expensive data", col: 2, row: 1 },
        { id: "deny", label: "Deny", col: 3, row: 1, sink: true },
      ],
      edges: [
        { from: "root", to: "cheap" },
        { from: "cheap", to: "approve" },
        { from: "cheap", to: "deep" },
        { from: "deep", to: "deny" },
      ],
      items: [
        { id: "1", label: "", route: ["root", "cheap", "approve"], outcome: "done" },
        { id: "2", label: "", route: ["root", "cheap", "deep", "deny"], outcome: "dropped" },
      ],
    };
    const s = schedule(tree);
    const f = frameAt(s, gridLayout(tree, 900, 400), s.end);
    expect(f.tally.restAt.get("approve")).toBe(1);
    expect(f.tally.restAt.get("deny")).toBe(1);
  });
});
