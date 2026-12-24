import { describe, expect, it } from "vitest";
import raw from "../../../../content/data/synth/f12-bids.json";
import { bestBid, describeBid, nearestIndex, type F12Data } from "./model";

const data = raw as F12Data;

describe("F12 bid frontier", () => {
  it("finds an interior best bid below the estimate", () => {
    const b = bestBid(data);
    expect(b.bid).toBeGreaterThan(data.bids[0].bid);
    expect(b.bid).toBeLessThan(data.estimate);
  });
  it("snaps a requested bid to the grid", () => {
    expect(data.bids[nearestIndex(data, 7.6)].bid).toBe(7.5);
    expect(nearestIndex(data, 99)).toBe(data.bids.length - 1);
  });
  it("says what winning costs", () => expect(describeBid(data, bestBid(data))).toMatch(/wins \d+% .* promised \d+%.*lose money/));
});
