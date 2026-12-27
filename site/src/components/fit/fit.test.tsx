import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { monthIndex, slugOf, timeline, type Brief } from "./brief";
import { BriefView, FitBrief } from "./FitBrief";

const NOW = new Date("2026-12-24T00:00:00Z");
const evidence: Brief["evidence"] = {
  agents: { claim: "Builds AI tools in production.", period: "May 2024 to present", start: "2024-05", end: "present", strength: "production", synthetic_only: true },
  rbm: { claim: "Introduced mode-assisted training.", period: "2020", start: "2020", end: "2020", strength: "production", synthetic_only: false },
};
const brief: Brief = {
  version: 1, role: "Head of AI", org: "Acme", published_on: "2026-12-24", read: ["First.", "Second."],
  rows: [
    { id: "r1", label: "Agents", requirement: "Ship agents", must_have: true, verdict: "demonstrated", cites: ["agents"], note: "Shows <b>it</b>." },
    { id: "r2", label: "Nursing", requirement: "A licence", must_have: false, verdict: "no_evidence", cites: [], note: "" },
  ],
  case_against: [{ doubt: "Team size?", answer: "", cites: [] }],
  how_to_verify: [{ about: "Agents", question: "Which one failed?" }],
  evidence,
};

afterEach(() => vi.unstubAllGlobals());

describe("Fit Brief", () => {
  it("reads the slug from the address and nothing else", () => {
    expect(slugOf("/fit/acme-ai-23456789bcdf")).toBe("acme-ai-23456789bcdf");
    for (const p of ["/fit", "/fit/", "/fit/a/b", "/fit/../x", "/fit/A"]) expect(slugOf(p)).toBeNull();
  });

  it("puts the cited work on one axis, oldest first", () => {
    expect(monthIndex("2020", "end", NOW) - monthIndex("2020", "start", NOW)).toBe(11);
    const { bars, years } = timeline(evidence, NOW);
    expect(bars.map((b) => b.id)).toEqual(["rbm", "agents"]);
    expect(bars[0].left).toBe(0);
    expect(bars[0].width).toBeCloseTo(100 / 7); // 2020 of 2020 to 2026
    expect(bars[1].left + bars[1].width).toBeCloseTo(100);
    expect(years.length).toBeLessThanOrEqual(6);
    expect(timeline({}, NOW)).toEqual({ bars: [], years: [] });
  });

  it("shows gaps and unanswered doubts, links evidence, and never parses text as HTML", () => {
    const { container } = render(<BriefView brief={brief} now={NOW} />);
    const nursing = screen.getByRole("heading", { name: "Nursing" }).closest("li")!;
    expect(within(nursing).getByText("Not in the record")).toBeTruthy();
    expect(screen.getByText("The record does not answer this.")).toBeTruthy();
    expect(screen.getByRole("link", { name: evidence.agents.claim }).getAttribute("href")).toBe("/evidence#agents");
    expect(screen.getByText("Shows <b>it</b>.")).toBeTruthy();
    expect(container.querySelector("b")).toBeNull();
  });

  it("fetches the brief at its address", async () => {
    const f = vi.fn(async (_url: string) => new Response(JSON.stringify(brief)));
    vi.stubGlobal("fetch", f);
    render(<FitBrief path="/fit/acme-ai-23456789bcdf" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Head of AI" })).toBeTruthy();
    expect(f.mock.calls[0][0]).toBe("/api/fit/acme-ai-23456789bcdf");
    // React sets the title in an effect, which can run just after the heading appears.
    await waitFor(() => expect(document.title).toContain("Head of AI, Acme"));
  });

  it.each([[404, "There is no brief at this address"], [500, "The brief could not be loaded"]])("says so on a %i", async (status, text) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status })));
    render(<FitBrief path="/fit/acme-ai-23456789bcdf" />);
    expect(await screen.findByRole("heading", { level: 1, name: text })).toBeTruthy();
  });
});
