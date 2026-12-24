import { useEffect, useId, useState } from "react";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { registerFigureTool } from "@/lib/figure-tools";
import raw from "../../../../content/data/synth/f12-bids.json";
import { DataTable, Slider, XAxis, YAxis } from "../shared/Chart";
import { useChartWidth } from "../shared/useChart";
import { bestBid, cents, describeBid, nearestIndex, pct, type Bid, type F12Data } from "./model";
import "./f12.css";

const data = raw as F12Data;
const best = bestBid(data);
const LO = data.bids[0].bid, HI = data.bids[data.bids.length - 1].bid;
const H = 230, M = { t: 28, r: 14, b: 44, l: 48 };
const edges = data.roi_edges;
const STEP = edges[1] - edges[0];
const maxBar = Math.max(...data.bids.flatMap((b) => b.hist));

/** F12: drag a bid; the chance of winning and the return if you win move against each other. */
export function BidFrontier() {
  const id = useId();
  const [ref, w] = useChartWidth();
  const [i, setI] = useState(nearestIndex(data, best.bid));
  const b = data.bids[i];

  useEffect(() => registerFigureTool({
    figure: "F12", name: "set_bid",
    description: "Set the bid in the F12 portfolio auction, in cents per dollar of face value, and read the win chance and return.",
    parameters: { cents: { type: "number", description: "Bid in cents per dollar of face", minimum: LO, maximum: HI } },
    run: ({ cents: c }) => { const k = nearestIndex(data, c as number); setI(k); return describeBid(data, data.bids[k]); },
  }), []);

  const x = scaleLinear().domain([LO, HI]).range([M.l, w - M.r]);
  const y = scaleLinear().domain([-0.2, 1]).range([H - M.b, M.t]).clamp(true);
  const win = line<Bid>((d) => x(d.bid), (d) => y(d.win));
  const roi = line<Bid>((d) => x(d.bid), (d) => y(d.mean_roi));
  const naive = line<Bid>((d) => x(d.bid), (d) => y(d.mean_if_naive)).defined((d) => d.mean_if_naive <= 1);

  const hx = scaleLinear().domain([edges[0], 1.2]).range([M.l, w - M.r]);
  const hy = scaleLinear().domain([0, maxBar]).range([H - M.b, M.t]);
  const bars = b.hist.map((h, k) => ({ h, lo: edges[k] })).filter((d) => d.lo < 1.15);

  return (
    <div className="fig" ref={ref}>
      <svg viewBox={`0 0 ${w} ${H}`} height={H} role="img" aria-label="Chance of winning and average return, by bid" aria-describedby={`${id}-out`}>
        <YAxis ticks={[-0.2, 0, 0.2, 0.4, 0.6, 0.8, 1]} y={y} x0={M.l} x1={w - M.r} format={pct} label="Chance of winning, and average return if you win" />
        <XAxis ticks={[5, 6, 7, 8, 9, 10, 11, 12]} x={x} y={H - M.b} format={(v) => `${v}¢`} label="Bid per dollar of face value" center={(M.l + w - M.r) / 2} />
        <path d={naive(data.bids) ?? ""} className="f12-naive" />
        <path d={win(data.bids) ?? ""} className="f12-win" />
        <path d={roi(data.bids) ?? ""} className="f12-roi" />
        <line className="fig-cursor" x1={x(b.bid)} x2={x(b.bid)} y1={M.t} y2={H - M.b} />
        <circle cx={x(b.bid)} cy={y(b.win)} r={5.5} className="f12-win-dot" />
        <circle cx={x(b.bid)} cy={y(b.mean_roi)} r={5.5} className="f12-roi-dot" />
      </svg>
      <ul className="fig-legend">
        <li><i style={{ "--key": "var(--chart-1)" } as React.CSSProperties} />Chance of winning (thick)</li>
        <li><i style={{ "--key": "var(--chart-3)" } as React.CSSProperties} />Average return if you win</li>
        <li><i style={{ "--key": "var(--chart-5)" } as React.CSSProperties} />Return your own estimate promises (dotted)</li>
      </ul>
      <div className="fig-controls">
        <Slider id={`${id}-bid`} label={<>Bid <strong>{cents(b.bid)}</strong> per dollar of face</>} value={i} min={0} max={data.bids.length - 1} onChange={setI} valueText={`${cents(b.bid)} per dollar of face`} />
        <button type="button" onClick={() => setI(nearestIndex(data, best.bid))}>Go to the best expected profit</button>
      </div>
      <svg viewBox={`0 0 ${w} ${H}`} height={H} role="img" aria-label={`Returns on portfolios won at ${cents(b.bid)}`} aria-describedby={`${id}-out`}>
        <XAxis ticks={[-0.6, -0.2, 0.2, 0.6, 1]} x={hx} y={H - M.b} format={pct} label="Return on a portfolio you win" center={(M.l + w - M.r) / 2} />
        <text className="fig-note" x={4} y={12}>Share of portfolios won at this bid</text>
        {bars.map((d) => (
          <rect
            key={d.lo}
            className={d.lo < -1e-9 ? "f12-bar f12-lose" : d.lo < data.hurdle - 1e-9 ? "f12-bar f12-thin" : "f12-bar f12-clear"}
            x={hx(d.lo) + 1}
            width={Math.max(1, hx(d.lo + STEP) - hx(d.lo) - 2)}
            y={hy(d.h)}
            height={hy(0) - hy(d.h)}
          />
        ))}
        <line x1={M.l} x2={w - M.r} y1={hy(0)} y2={hy(0)} stroke="var(--border)" />
      </svg>
      <ul className="fig-legend">
        <li><i className="fig-dot" style={{ "--key": "var(--chart-4)" } as React.CSSProperties} />Loses money</li>
        <li><i className="fig-dot" style={{ "--key": "var(--chart-2)" } as React.CSSProperties} />Makes money, misses the {pct(data.hurdle)} hurdle</li>
        <li><i className="fig-dot" style={{ "--key": "var(--chart-3)" } as React.CSSProperties} />Clears the hurdle</li>
      </ul>
      <p id={`${id}-out`} className="fig-readout" aria-live="polite">{describeBid(data, b)}</p>
      <DataTable
        caption="Every bid in numbers"
        head={["Bid", "Wins", "Average return", "Estimate promised", "Clears hurdle", "Loses money"]}
        rows={data.bids.map((d) => [cents(d.bid), pct(d.win), pct(d.mean_roi), pct(d.mean_if_naive), pct(d.p_hurdle), pct(d.p_loss)])}
      />
    </div>
  );
}
