import { describe, expect, it } from "vitest";
import { findHomeHidden } from "./ledger";
import { HOME_HIDDEN_CLAIMS } from "../data/home-hidden";
import { PROOF } from "../figures/F02-proof-counters/data";

describe("claims kept off the home page", () => {
  it("finds a hidden claim by its evidence link or its sentence", () => {
    expect(findHomeHidden('<a href="/evidence#valmar-write-off-policy">source</a>')).toEqual(["valmar-write-off-policy"]);
    expect(findHomeHidden("<title>Designed a data-informed write-off strategy that cut collection effort</title>")).toEqual(["valmar-write-off-policy"]);
    expect(findHomeHidden("<p>125 merged pull requests</p>")).toEqual([]);
  });

  it("names real ledger claims, and the proof strip uses none of them", () => {
    for (const id of HOME_HIDDEN_CLAIMS) expect(findHomeHidden(`#${id}`, undefined, [id])).toEqual([id]);
    expect(PROOF.filter((p) => HOME_HIDDEN_CLAIMS.includes(p.claim))).toEqual([]);
  });
});
