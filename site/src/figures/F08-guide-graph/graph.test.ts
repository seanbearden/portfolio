import { describe, expect, it } from "vitest";
import { fullPath, graph, narrate, NODES } from "./graph";
import { TALL, WIDE } from "./layout";

describe("F8 Guide graph", () => {
  it("describes and places exactly the nodes the service exports", () => {
    const ids = [...graph.nodes].sort();
    for (const m of [NODES, WIDE, TALL]) expect(Object.keys(m).sort()).toEqual(ids);
  });
  it("walks samples only along real edges", () => {
    const edges = new Set(graph.edges.map((e) => `${e.from}>${e.to}`));
    for (const s of graph.samples) {
      const p = fullPath(s);
      for (let i = 1; i < p.length; i++) expect(edges.has(`${p[i - 1]}>${p[i]}`), `${s.key} ${p[i]}`).toBe(true);
      p.forEach((_, i) => expect(narrate(s, i)).not.toMatch(/undefined|null/));
    }
  });
  it("shows an answer, a rejected draft and a question with no match", () => {
    expect(graph.samples.map((s) => s.declined_by)).toEqual([null, "unsourced_number", "no_passages"]);
  });
});
