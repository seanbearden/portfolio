import { describe, expect, it } from "vitest";
import historyJson from "../../../../../content/data/repo-history.json";
import { frameAt } from "../frame";
import { gridLayout } from "../layout";
import { schedule } from "../schedule";
import { f1Spec, f1Stats, routeFor, type RepoHistory, type RepoPull } from "./f1";

const history = historyJson as RepoHistory;

const pr = (over: Partial<RepoPull> = {}): RepoPull => ({
  number: 1,
  title: "t",
  implementer: "claude",
  state: "merged",
  draft: false,
  created_at: "2026-12-01T00:00:00Z",
  closed_at: "2026-12-02T00:00:00Z",
  merged_at: "2026-12-02T00:00:00Z",
  merged_by: "seanbearden",
  ci: { runs: 2, failed: 0, failed_workflows: [], first_failure_at: null, last_conclusion: "success" },
  release: "v0.4.0",
  ...over,
});

describe("routeFor", () => {
  it("sends a clean, merged, released PR straight through", () => {
    const r = routeFor(pr());
    expect(r.route).toEqual(["dir", "agent", "guard", "approve", "ship"]);
    expect(r.outcome).toBe("done");
    expect(r.steps!.at(-1)).toBe("Merged by Sean; released in v0.4.0");
  });

  it("bounces a PR that CI failed back to the agent once", () => {
    const r = routeFor(pr({ ci: { runs: 4, failed: 2, failed_workflows: ["CI"], first_failure_at: "x", last_conclusion: "success" } }));
    expect(r.route).toEqual(["dir", "agent", "guard", "agent", "guard", "approve", "ship"]);
    expect(r.flagged).toBe(true);
    expect(r.steps![2]).toBe("Blocked by CI (2 failed runs); sent back");
  });

  it("starts Dependabot PRs at the implementer, with no human direction", () => {
    expect(routeFor(pr({ implementer: "dependabot" })).route[0]).toBe("agent");
  });

  it("drops closed PRs into the closed pile and leaves open ones waiting", () => {
    expect(routeFor(pr({ state: "closed", merged_at: null, merged_by: null, release: null })).route.at(-1)).toBe("closed");
    const open = routeFor(pr({ state: "open", merged_at: null, closed_at: null, merged_by: null, release: null }));
    expect([open.route.at(-1), open.outcome]).toEqual(["approve", "waiting"]);
    const draft = routeFor(pr({ state: "open", draft: true, merged_at: null, merged_by: null, release: null }));
    expect(draft.route.at(-1)).toBe("agent");
  });

  it("does not credit Sean with a merge GitHub did not record", () => {
    expect(routeFor(pr({ merged_by: null })).steps!.at(-1)).toMatch(/^Merged with a rollup PR/);
  });
});

describe("f1Spec on the committed snapshot", () => {
  const spec = f1Spec(history);
  const sched = schedule(spec);
  const end = frameAt(sched, gridLayout(spec, 1100, 400), sched.end).tally;
  const stats = f1Stats(history);

  it("schedules every PR", () => {
    expect(sched.timelines).toHaveLength(history.pulls.length);
    expect(history.pulls.length).toBeGreaterThan(100);
  });

  it("settles on totals that match the raw data", () => {
    expect(end.restAt.get("ship") ?? 0).toBe(stats.released);
    expect(end.restAt.get("closed") ?? 0).toBe(stats.closed);
    expect(end.reworked).toBe(history.pulls.filter((p) => p.ci.failed > 0 && !(p.state === "open" && p.draft)).length);
  });

  it("leaves out Changesets release PRs", () => {
    expect(history.pulls.every((p) => !p.title.startsWith("release: version packages"))).toBe(true);
  });

  it("finishes the run in under 25 seconds", () => {
    expect(sched.end).toBeLessThan(25_000);
  });
});
