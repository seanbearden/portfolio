import { useEffect, useId, useMemo, useState } from "react";
import { scaleLog } from "d3-scale";
import raw from "../../../../content/data/repo-history.json";
import type { RepoHistory } from "@/components/flow/figures/f1";
import { registerFigureTool } from "@/lib/figure-tools";
import { Choice, DataTable, XAxis } from "../shared/Chart";
import { useChartWidth } from "../shared/useChart";
import { AUTHORS, describeAuthor, duration, median, mergedPulls, swarm, type AuthorKey } from "./times";
import "./f07.css";

const merged = mergedPulls(raw as RepoHistory);
const TICKS = [10 / 3600, 1 / 60, 10 / 60, 1, 10, 100, 1000];
const TICK_LABEL = ["10 s", "1 min", "10 min", "1 h", "10 h", "100 h", "1,000 h"];
const LO = Math.min(...merged.map((p) => p.hours)) * 0.8, HI = Math.max(...merged.map((p) => p.hours)) * 1.25;
const TOP = 16, BOTTOM = 50;
type View = "all" | "split";

/** F7: how long each merged pull request in this repository stayed open, pooled or by author. */
export function MergeTime() {
  const id = useId();
  const [ref, w] = useChartWidth();
  const [view, setView] = useState<View>("split");
  const [pick, setPick] = useState<AuthorKey | "all">("all");

  useEffect(() => registerFigureTool({
    figure: "F7", name: "show_merge_time",
    description: "In F7, show how long pull requests in this site's repository took to merge, for one author or all of them.",
    parameters: { author: { type: "string", description: "Who wrote the pull request", enum: ["all", ...AUTHORS.map((a) => a.key)] } },
    run: ({ author }) => { setPick(author as AuthorKey | "all"); setView(author === "all" ? "all" : "split"); return describeAuthor(merged, author as AuthorKey | "all"); },
  }), []);

  const x = scaleLog().domain([LO, HI]).range([12, w - 12]);
  const narrow = w < 480;
  const r = narrow ? 3 : 4.5, H = narrow ? 540 : 480;
  const lane = (H - TOP - BOTTOM) / AUTHORS.length;
  const spots = useMemo(() => {
    const sx = scaleLog().domain([LO, HI]).range([12, w - 12]);
    const pooled = swarm(merged.map((p) => sx(p.hours)), 2 * r + 1);
    const split = new Array<number>(merged.length);
    for (const a of AUTHORS) {
      const at = merged.flatMap((p, i) => (p.author === a.key ? [i] : []));
      swarm(at.map((i) => sx(merged[i].hours)), 2 * r + 1).forEach((v, k) => { split[at[k]] = v; });
    }
    return { pooled, split };
  }, [w, r]);
  const laneY = (i: number) => TOP + lane * (i + 0.5) + 8;
  const mid = (H - BOTTOM + TOP) / 2;
  const lanes = view === "all" ? [{ key: "all" as const, label: "Everyone", y: mid }] : AUTHORS.map((a, i) => ({ key: a.key, label: a.label, y: laneY(i) }));

  return (
    <div className="fig" ref={ref}>
      <Choice label="Group the pull requests" value={view} onChange={(v) => { setView(v); setPick("all"); }} options={[{ key: "all", label: "All together" }, { key: "split", label: "By who wrote it" }]} />
      <svg viewBox={`0 0 ${w} ${H}`} height={H} role="img" aria-label="Time from opening to merging, one dot per pull request, log scale" aria-describedby={`${id}-out`}>
        <g className="fig-axis">{TICKS.filter((t) => t > LO && t < HI).map((t) => <line key={t} x1={x(t)} x2={x(t)} y1={TOP} y2={H - BOTTOM} />)}</g>
        <XAxis ticks={TICKS.filter((t) => t > LO && t < HI)} x={x} y={H - BOTTOM} format={(t) => TICK_LABEL[TICKS.indexOf(t)]} label="Time from opening to merging (log scale)" center={w / 2} />
        {merged.map((p, i) => {
          const a = AUTHORS.findIndex((q) => q.key === p.author);
          const cy = view === "all" ? mid + spots.pooled[i] : laneY(a) + spots.split[i];
          return (
            <circle key={p.number} className={pick !== "all" && pick !== p.author ? "f07-dot f07-off" : "f07-dot"} r={r} fill={AUTHORS[a].color} style={{ transform: `translate(${x(p.hours)}px, ${cy}px)` }}>
              <title>{`#${p.number} ${p.title}: ${duration(p.hours)}`}</title>
            </circle>
          );
        })}
        {lanes.map((l) => {
          const m = median(merged.filter((p) => l.key === "all" || p.author === l.key).map((p) => p.hours));
          const half = view === "all" ? 90 : lane / 2 - 14;
          return (
            <g key={l.key}>
              <line className="f07-median" x1={x(m)} x2={x(m)} y1={l.y - half} y2={l.y + half} />
              <text className="fig-strong f07-halo" x={w - 4} y={l.y - half} textAnchor="end">{l.label}: median {duration(m)}</text>
            </g>
          );
        })}
      </svg>
      <p id={`${id}-out`} className="fig-readout" aria-live="polite">{describeAuthor(merged, pick)}</p>
      <DataTable
        caption="Time to merge by author"
        head={["Author", "Merged", "Median", "Slowest"]}
        rows={AUTHORS.map((a) => { const xs = merged.filter((p) => p.author === a.key).map((p) => p.hours); return [a.label, xs.length, duration(median(xs)), duration(Math.max(...xs))]; })}
      />
    </div>
  );
}
