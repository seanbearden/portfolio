import { describe, expect, it } from "vitest";
import { EVENT_IDS, WEEK, describeEvent } from "./week";

describe("F4 GAIA week", () => {
  it("has the framework's events in order", () => {
    expect(EVENT_IDS).toEqual(["planning", "huddle", "questions", "conveyor", "review", "retro"]);
  });

  it("fills before, decide and after for every event", () => {
    for (const e of WEEK) for (const k of ["before", "decide", "after"] as const) expect(e[k].length).toBeGreaterThan(0);
  });

  it("lets no ruling count until a person has checked it", () => {
    expect(WEEK.find((e) => e.id === "review")!.after.join(" ")).toMatch(/person has checked it against the recording/);
  });

  it("closes the loop: planning reads what the review settled", () => {
    expect(WEEK[0].before.join(" ")).toMatch(/last review settled/);
  });

  it("keeps the Conveyor to the product owner and the Scientist", () => {
    expect(WEEK.find((e) => e.id === "conveyor")!.decide[0]).toMatch(/^The product owner and the Scientist, just the two of them/);
  });

  it("describes an event and rejects unknown ids", () => {
    expect(describeEvent("retro")).toMatch(/^Retrospective \(Friday\)\. AI prepares:/);
    expect(() => describeEvent("standup")).toThrow();
  });
});
