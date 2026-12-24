import { cleanup, render } from "@testing-library/react";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { DecisionRights } from "@/figures/F03-decision-rights/DecisionRights";
import { GaiaWeek } from "@/figures/F04-gaia-week/GaiaWeek";
import { GuardReplay } from "@/figures/F06-guardrail-replay/GuardReplay";
import { scenarioViews } from "@/figures/F06-guardrail-replay/scenarios";
import { CohortMaturation } from "@/figures/F09-cohort-maturation/CohortMaturation";
import { F11Tree } from "@/figures/F11-underwriting-tree/F11Tree";
import { Farm } from "@/figures/F31-farm/Farm";
import { listFigureTools } from "./figure-tools";
import { loadCases } from "./guide-evals";

afterEach(cleanup);

// The eval sends the Guide the tools written in guide/evals/cases.yaml. If a figure changes its
// tool and the YAML does not, the eval would test a page that no longer exists.
// Read from the source, so a new figure cannot be left out of the render below and pass unseen.
it("the eval lists every tool that a figure registers", () => {
  const sources = import.meta.glob<string>(["../figures/**/*.tsx", "!**/*.test.tsx"], { query: "?raw", import: "default", eager: true });
  const names = Object.entries(sources).flatMap(([file, src]) =>
    src.split("registerFigureTool({").slice(1).map((s) => s.match(/\bname: "(\w+)"/)?.[1] ?? `unreadable tool in ${file}`),
  );
  expect(names.length).toBeGreaterThan(0);
  const written = loadCases(path.resolve(__dirname, "../../../guide/evals")).tools.map((t) => t.name);
  expect(written.sort()).toEqual(names.sort());
});

it("the eval's figure tools are the ones the figures register", () => {
  render(
    <>
      <DecisionRights />
      <GaiaWeek />
      <GuardReplay scenarios={scenarioViews()} repo="" />
      <CohortMaturation />
      <F11Tree />
      <Farm />
    </>,
  );
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  const written = loadCases(path.resolve(__dirname, "../../../guide/evals")).tools.map(({ pages: _pages, ...t }) => t);
  expect(written.sort(byName)).toEqual(listFigureTools().sort(byName));
});
