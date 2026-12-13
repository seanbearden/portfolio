/**
 * F1, "How work ships here": this repository's own pull requests replayed
 * through the GAIA Scrum flow. Input is content/data/repo-history.json, written
 * by scripts/build_repo_history.py at build time. Nothing here is hand-entered.
 */
import type { TableColumn, TotalDef } from "../FlowFigure";
import type { FlowItem, FlowSpec, NodeId } from "../types";

export interface RepoPull {
  number: number;
  title: string;
  implementer: "claude" | "jules" | "dependabot" | "unattributed";
  state: "open" | "merged" | "closed";
  draft: boolean;
  created_at: string;
  closed_at: string | null;
  merged_at: string | null;
  merged_by: string | null;
  ci: { runs: number; failed: number; failed_workflows: string[]; first_failure_at: string | null; last_conclusion: string | null };
  release: string | null;
}

export interface RepoHistory {
  schema: number;
  repo: string;
  generated_at: string;
  meta: { release_prs_excluded: number; tags: { name: string; date: string }[] };
  pulls: RepoPull[];
}

export const IMPLEMENTER_LABEL: Record<RepoPull["implementer"], string> = {
  claude: "Claude Code",
  jules: "Jules",
  dependabot: "Dependabot",
  unattributed: "Not attributed",
};

const OWNER = "seanbearden";
const who = (login: string | null) => (login === OWNER ? "Sean" : login);

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const fmtMonth = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

function ciFact(p: RepoPull): string {
  if (p.ci.runs === 0) return "no runs";
  if (p.ci.failed === 0) return "passed";
  const times = p.ci.failed === 1 ? "once" : `${p.ci.failed} times`;
  return p.ci.last_conclusion === "success" ? `failed ${times}, then passed` : `failed ${times}`;
}

function outcomeFact(p: RepoPull): string {
  if (p.state === "open") return p.draft ? "open, draft" : "open";
  if (p.state === "closed") return "closed unmerged";
  return p.release ? `released in ${p.release}` : "merged, unreleased";
}

/** One PR's route through the flow, with a sentence for every stop. Exported for tests. */
export function routeFor(p: RepoPull): Pick<FlowItem, "route" | "steps" | "outcome" | "flagged"> {
  const route: NodeId[] = [];
  const steps: string[] = [];
  const stop = (n: NodeId, s: string) => {
    route.push(n);
    steps.push(s);
  };

  if (p.implementer !== "dependabot") stop("dir", "Task set");
  const impl = p.implementer === "unattributed" ? "Implemented (no agent trace)" : `Implemented by ${IMPLEMENTER_LABEL[p.implementer]}`;

  // Open drafts are still with the implementer.
  if (p.state === "open" && p.draft) {
    stop("agent", `${impl}; still a draft`);
    return { route, steps, outcome: "waiting", flagged: p.ci.failed > 0 };
  }

  stop("agent", impl);
  if (p.ci.failed > 0) {
    const what = p.ci.failed_workflows.join(", ") || "CI";
    const times = p.ci.failed === 1 ? "" : ` (${p.ci.failed} failed runs)`;
    stop("guard", `Blocked by ${what}${times}; sent back`);
    stop("agent", "Revised after the failed check");
    stop("guard", p.ci.last_conclusion === "success" ? "Checks passed" : "Checks still red when it left review");
  } else {
    stop("guard", p.ci.runs === 0 ? "No CI run recorded" : "Checks passed");
  }

  if (p.state === "open") {
    stop("approve", "Open, waiting for Sean");
    return { route, steps, outcome: "waiting", flagged: p.ci.failed > 0 };
  }
  if (p.state === "closed") {
    stop("approve", "Closed without merging");
    stop("closed", "Closed without merging");
    return { route, steps, outcome: "dropped", flagged: p.ci.failed > 0 };
  }
  const merged = p.merged_by ? `Merged by ${who(p.merged_by)}` : "Merged with a rollup PR";
  if (!p.release) {
    stop("approve", `${merged}; waiting for the next release`);
    return { route, steps, outcome: "waiting", flagged: p.ci.failed > 0 };
  }
  stop("approve", merged);
  stop("ship", `${merged}; released in ${p.release}`);
  return { route, steps, outcome: "done", flagged: p.ci.failed > 0 };
}

export function f1Spec(history: RepoHistory): FlowSpec {
  const gap = 80;
  return {
    id: "f1",
    seed: 1,
    spawnGap: gap,
    nodes: [
      { id: "dir", label: "Sean sets direction", detail: "issue, prompt or standing task", col: 0 },
      { id: "agent", label: "Agent implements", detail: "Claude Code, Jules, Dependabot", col: 1, dwell: [gap * 2, gap * 7], tone: "accent" },
      { id: "guard", label: "Guardrails", detail: "CI: tests, types, build", col: 2, icon: "shield", tone: "hot" },
      { id: "approve", label: "Sean approves", detail: "every merge, by hand", col: 3, capacity: 1, service: gap * 0.85, icon: "lock", tone: "accent" },
      { id: "ship", label: "Released", detail: "tagged and deployed", col: 4, sink: true, tone: "ok" },
      { id: "closed", label: "Closed unmerged", detail: "duplicates, dead ends", col: 3.5, row: 1, narrow: { col: 3 }, sink: true, tone: "mute" },
    ],
    edges: [
      { from: "dir", to: "agent" },
      { from: "agent", to: "guard" },
      { from: "guard", to: "agent", kind: "rework", bend: 0.55, duration: 1100 },
      { from: "guard", to: "approve" },
      { from: "approve", to: "ship" },
      { from: "approve", to: "closed", kind: "exit", bend: -0.45, duration: 700 },
    ],
    items: history.pulls.map((p) => ({
      id: String(p.number),
      label: p.title,
      ...routeFor(p),
      facts: {
        opened: fmtDate(p.created_at),
        implementer: IMPLEMENTER_LABEL[p.implementer],
        ci: ciFact(p),
        outcome: outcomeFact(p),
      },
    })),
  };
}

export const F1_TOTALS: TotalDef[] = [
  { key: "ship", label: "released", tone: "ok", count: (t) => t.restAt.get("ship") ?? 0 },
  { key: "caught", label: "caught by guardrails", tone: "hot", count: (t) => t.reworked },
  { key: "closed", label: "closed unmerged", tone: "mute", count: (t) => t.restAt.get("closed") ?? 0 },
  { key: "wait", label: "waiting on Sean", tone: "accent", count: (t) => t.waitingAt.get("approve") ?? 0 },
];

export const F1_COLUMNS: TableColumn[] = [
  { key: "opened", label: "Opened" },
  { key: "implementer", label: "Implemented by" },
  { key: "ci", label: "CI" },
  { key: "outcome", label: "Outcome" },
];

export const f1NowLabel = (item: FlowItem) => `PR #${item.id}, opened ${item.facts?.opened ?? ""}`;

/** Numbers for the caption and the screen-reader summary, straight from the data. */
export function f1Stats(history: RepoHistory) {
  const pulls = history.pulls;
  const by = (k: RepoPull["implementer"]) => pulls.filter((p) => p.implementer === k).length;
  const first = pulls[0]?.created_at;
  const last = pulls[pulls.length - 1]?.created_at;
  return {
    total: pulls.length,
    released: pulls.filter((p) => p.state === "merged" && p.release).length,
    caught: pulls.filter((p) => p.ci.failed > 0).length,
    closed: pulls.filter((p) => p.state === "closed").length,
    open: pulls.filter((p) => p.state === "open").length,
    mergedBySean: pulls.filter((p) => p.merged_by === OWNER).length,
    implementers: { claude: by("claude"), jules: by("jules"), dependabot: by("dependabot"), unattributed: by("unattributed") },
    span: first && last ? `${fmtMonth(first)} to ${fmtMonth(last)}` : "",
    generated: fmtDate(history.generated_at),
    releasePrsExcluded: history.meta.release_prs_excluded,
  };
}
