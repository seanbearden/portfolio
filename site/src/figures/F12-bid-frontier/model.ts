export interface Bid {
  bid: number;
  win: number;
  mean_roi: number;
  mean_if_naive: number;
  p_hurdle: number;
  p_loss: number;
  expected_profit: number;
  hist: number[];
}
export interface F12Data { generator: string; estimate: number; rivals: number; hurdle: number; roi_edges: number[]; bids: Bid[] }

export const pct = (v: number) => `${Math.round(v * 100)}%`;
export const cents = (v: number) => `${v.toFixed(2)}¢`;

/** The bid with the highest expected profit, counting lost auctions as zero. */
export const bestBid = (d: F12Data): Bid => d.bids.reduce((a, b) => (b.expected_profit > a.expected_profit ? b : a));

/** The grid bid closest to `cents` per dollar of face. */
export const nearestIndex = (d: F12Data, bid: number): number =>
  d.bids.reduce((best, b, i) => (Math.abs(b.bid - bid) < Math.abs(d.bids[best].bid - bid) ? i : best), 0);

export function describeBid(d: F12Data, b: Bid): string {
  return (
    `Bidding ${cents(b.bid)} per dollar of face wins ${pct(b.win)} of auctions. The portfolios won return ${pct(b.mean_roi)} on average, ` +
    `where the estimate alone promised ${pct(b.mean_if_naive)}; ${pct(b.p_hurdle)} of them reach the ${pct(d.hurdle)} hurdle and ${pct(b.p_loss)} lose money.`
  );
}
