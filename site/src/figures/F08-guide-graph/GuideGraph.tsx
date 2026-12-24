import { useEffect, useId, useState } from "react";
import { registerFigureTool } from "@/lib/figure-tools";
import { Choice } from "../shared/Chart";
import { useChartWidth } from "../shared/useChart";
import { fullPath, graph, narrate, NODES, type NodeId } from "./graph";
import { TALL, WIDE } from "./layout";
import "./f08.css";

const BH = 54;
const sampleOf = (key: string) => graph.samples.find((s) => s.key === key)!;

/** F8: the Guide's own LangGraph, drawn from the compiled service, with three requests to step through. */
export function GuideGraph() {
  const id = useId();
  const [ref, w] = useChartWidth();
  const [key, setKey] = useState(graph.samples[0].key);
  const [step, setStep] = useState(0);
  const [about, setAbout] = useState<NodeId | null>(null);

  useEffect(() => {
    const offs = [
      registerFigureTool({
        figure: "F8", name: "highlight_node",
        description: "Highlight one step of the Guide's own graph in F8 and explain what it does.",
        parameters: { node: { type: "string", description: "Step to highlight", enum: Object.keys(NODES).filter((n) => !n.startsWith("__")) } },
        run: ({ node }) => { setAbout(node as NodeId); return `${NODES[node as NodeId].label}: ${NODES[node as NodeId].about}`; },
      }),
      registerFigureTool({
        figure: "F8", name: "trace_request",
        description: "Show a sample request's whole path through the Guide's graph in F8.",
        parameters: { sample: { type: "string", description: "Which sample", enum: graph.samples.map((s) => s.key) } },
        run: ({ sample: k }) => {
          const s = sampleOf(k as string), last = fullPath(s).length - 1;
          setAbout(null); setKey(s.key); setStep(last);
          return Array.from({ length: last + 1 }, (_, i) => narrate(s, i)).join(" ");
        },
      }),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  const sample = sampleOf(key);
  const path = fullPath(sample);
  const seen = path.slice(0, step + 1);
  const tall = w < 620;
  const spots = tall ? TALL : WIDE;
  const cols = tall ? 2 : 5, rows = tall ? 5 : 2;
  const bw = Math.min(tall ? 150 : 124, (w - 12) / cols - (tall ? 12 : 24));
  const H = rows * (tall ? 88 : 110);
  const at = (n: NodeId) => ({ x: ((spots[n][0] + 0.5) * w) / cols, y: ((spots[n][1] + 0.5) * H) / rows });

  /** Straight between neighbours, one elbow otherwise; arrows stop at the box edge. */
  const edge = (from: NodeId, to: NodeId) => {
    const a = at(from), b = at(to), gap = 7;
    if (tall) {
      if (a.x === b.x) return `M${a.x},${a.y + BH / 2}V${b.y - BH / 2 - gap}`;
      return from === "nothing_found"
        ? `M${a.x},${a.y + BH / 2}V${b.y}H${b.x + bw / 2 + gap}`
        : `M${a.x + bw / 2},${a.y}H${b.x}V${b.y - BH / 2 - gap}`;
    }
    if (a.y === b.y) return `M${a.x + bw / 2},${a.y}H${b.x - bw / 2 - gap}`;
    return from === "nothing_found"
      ? `M${a.x + bw / 2},${a.y}H${b.x}V${b.y + BH / 2 + gap}`
      : `M${a.x},${a.y + BH / 2}V${b.y}H${b.x - bw / 2 - gap}`;
  };
  const taken = (from: NodeId, to: NodeId) => seen.some((n, i) => n === to && seen[i - 1] === from);
  const now = path[step];

  return (
    <div className="fig f08" ref={ref}>
      <Choice label="Sample request" value={key} onChange={(k) => { setKey(k); setStep(0); setAbout(null); }} options={graph.samples.map((s) => ({ key: s.key, label: s.label }))} />
      <div className="f08-stage" style={{ height: H }}>
        <svg viewBox={`0 0 ${w} ${H}`} height={H} aria-hidden="true">
          {graph.edges.map((e) => {
            const on = taken(e.from, e.to);
            return <path key={`${e.from}${e.to}`} d={edge(e.from, e.to)} className={`f08-edge${e.conditional ? " f08-cond" : ""}${on ? " f08-on" : ""}`} markerEnd={`url(#${id}-${on ? "on" : "off"})`} />;
          })}
          <defs>
            {["on", "off"].map((k) => (
              <marker key={k} id={`${id}-${k}`} viewBox="0 0 8 8" refX="1" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
                <path d="M0,0L8,4L0,8z" className={`f08-tip-${k}`} />
              </marker>
            ))}
          </defs>
        </svg>
        {(Object.keys(NODES) as NodeId[]).map((n) => {
          const p = at(n);
          const cls = ["f08-node", `f08-${NODES[n].kind}`, seen.includes(n) && "f08-seen", (about ?? now) === n && "f08-now"].filter(Boolean).join(" ");
          return (
            <button key={n} type="button" className={cls} aria-pressed={about === n} onClick={() => setAbout(about === n ? null : n)} style={{ left: p.x - bw / 2, top: p.y - BH / 2, width: bw, height: BH }}>
              <b>{NODES[n].label}</b><span>{NODES[n].kind}</span>
            </button>
          );
        })}
      </div>
      <div className="fig-controls">
        <button type="button" onClick={() => { setAbout(null); setStep(step === path.length - 1 ? 0 : step + 1); }}>{step === path.length - 1 ? "Start over" : "Next step"}</button>
        <span className="f08-count">Step {step + 1} of {path.length}</span>
      </div>
      <p id={`${id}-out`} className="fig-readout" aria-live="polite">
        {about ? <><strong>{NODES[about].label}.</strong> {NODES[about].about}</> : narrate(sample, step)}
      </p>
    </div>
  );
}
