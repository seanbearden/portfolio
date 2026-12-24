// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { callFigureTool, listFigureTools, type ToolParam } from "@/lib/figure-tools";
import { ContextMining } from "../F05-context-mining/ContextMining";
import { MergeTime } from "../F07-merge-time/MergeTime";
import { GuideGraph } from "../F08-guide-graph/GuideGraph";
import { LeadTest } from "../F10-lead-test/LeadTest";
import { BidFrontier } from "../F12-bid-frontier/BidFrontier";
import { Isotonic } from "../F13-isotonic-regression/Isotonic";
import { FundingForecast } from "../F14-funding-forecast/FundingForecast";
import { WriteoffPolicy } from "../F15-writeoff-policy/WriteoffPolicy";
import { SatSolver } from "../F18-memcomputing-sat/SatSolver";
import { Resonance } from "../F19-stochastic-resonance/Resonance";
import { AprCalculator } from "../F20-apr-calculator/AprCalculator";
import { StrokeExplorer } from "../F29-stroke-explorer/StrokeExplorer";
import { GasTown } from "../F30-gas-town/GasTown";

const FIGURES: Record<string, ComponentType> = {
  F5: ContextMining, F7: MergeTime, F8: GuideGraph, F10: LeadTest, F12: BidFrontier, F13: Isotonic, F14: FundingForecast,
  F15: WriteoffPolicy, F18: SatSolver, F19: Resonance, F20: AprCalculator, F29: StrokeExplorer, F30: GasTown,
};

/** Every enum value, or both ends of a range. */
const edges = (p: ToolParam): unknown[] => p.enum ?? [p.minimum, p.maximum];
const cases = (params: Record<string, ToolParam>) =>
  Object.entries(params).reduce<Record<string, unknown>[]>((acc, [k, p]) => acc.flatMap((a) => edges(p).map((v) => ({ ...a, [k]: v }))), [{}]);

describe("figure tools on mounted figures", () => {
  beforeAll(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    vi.useFakeTimers();
  });
  afterAll(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("gives every tool a name of its own", () => {
    const mounted = Object.values(FIGURES).map((F) => {
      const before = listFigureTools().length;
      const r = render(<F />);
      expect(listFigureTools().length, "a tool replaced another of the same name").toBeGreaterThan(before);
      return r;
    });
    const names = listFigureTools().map((t) => t.name);
    mounted.forEach((r) => r.unmount());
    expect(new Set(names).size).toBe(names.length);
    expect(listFigureTools()).toEqual([]);
  });

  it.each(Object.entries(FIGURES))("%s answers in words and still draws at every edge of its tools", (figure, F) => {
    const { container, unmount } = render(<F />);
    const tools = listFigureTools();
    expect(tools.length).toBeGreaterThan(0);
    for (const t of tools) {
      expect(t.figure).toBe(figure);
      expect(t.description.length, `${t.name}: the Guide refuses longer descriptions`).toBeLessThanOrEqual(300);
      for (const args of cases(t.parameters)) {
        let said = "";
        act(() => { said = callFigureTool(t.name, args); });
        act(() => { vi.advanceTimersByTime(500); });
        const at = `${t.name} ${JSON.stringify(args)}`;
        expect(said.length, at).toBeGreaterThan(10);
        expect(said, at).not.toMatch(/NaN|undefined|Infinity|null/);
        const drawn = [...container.querySelectorAll("svg")].map((el) => el.outerHTML).join("");
        expect(/NaN|undefined|Infinity/.test(drawn), at).toBe(false);
      }
    }
    unmount();
  });
});
