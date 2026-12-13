import { describe, expect, it } from "vitest";
import { EVENT_IDS, WEEK, describeEvent } from "./week";

describe("F4 GAIA week", () => {
  it("has the five events in order", () => {
    expect(EVENT_IDS).toEqual(["planning", "huddle", "routing", "review", "retro"]);
  });

  it("fills before, decide and after for every event", () => {
    for (const e of WEEK) for (const k of ["before", "decide", "after"] as const) expect(e[k].length).toBeGreaterThan(0);
  });

  it("keeps the ship decision with a named human", () => {
    expect(WEEK.find((e) => e.id === "review")!.decide.join(" ")).toMatch(/named human/);
  });

  it("closes the loop: retro files what planning reads", () => {
    expect(WEEK.at(-1)!.after.join(" ")).toMatch(/planning/);
    expect(WEEK[0].before.join(" ")).toMatch(/retro/);
  });

  it("describes an event and rejects unknown ids", () => {
    expect(describeEvent("retro")).toMatch(/^Retrospective \(Friday\)\. AI prepares:/);
    expect(() => describeEvent("standup")).toThrow();
  });
});
