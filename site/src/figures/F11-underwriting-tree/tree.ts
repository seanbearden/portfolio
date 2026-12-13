/**
 * F11: a staged underwriting tree. Cheap data first; a more expensive data
 * product is bought only for applicants the cheaper stages could not decide.
 * Every denial names its adverse-action reason, worded like the sample
 * reasons in Regulation B's model notices (12 CFR 1002, Appendix C).
 *
 * Structure follows the general method; thresholds and prices are synthetic.
 */
import type { TableColumn, TotalDef } from "@/components/flow/FlowFigure";
import type { FlowItem, FlowSpec, NodeId } from "@/components/flow/types";

export interface Application {
  id: string;
  identity_verified: boolean;
  monthly_income: number;
  requested_amount: number;
  bureau_delinquencies: number;
  monthly_obligations: number;
}

export interface Stage {
  id: "s1" | "s2" | "s3";
  label: string;
  detail: string;
  cost: number; // synthetic dollars per applicant reaching the stage
  deny: NodeId;
  /** Returns an adverse-action reason, or null to pass the applicant on. */
  test(a: Application): string | null;
}

export const REASONS = {
  identity: "Unable to verify identity",
  income: "Income insufficient for amount of credit requested",
  delinquent: "Delinquent past or present credit obligations with others",
  obligations: "Excessive obligations in relation to income",
} as const;

export const STAGES: Stage[] = [
  {
    id: "s1",
    label: "Application data",
    detail: "free",
    cost: 0,
    deny: "d1",
    test: (a) =>
      !a.identity_verified ? REASONS.identity : a.requested_amount > 0.5 * a.monthly_income ? REASONS.income : null,
  },
  {
    id: "s2",
    label: "Credit bureau report",
    detail: "$2 per pull",
    cost: 2,
    deny: "d2",
    test: (a) => (a.bureau_delinquencies >= 3 ? REASONS.delinquent : null),
  },
  {
    id: "s3",
    label: "Bank-account data",
    detail: "$5 per pull",
    cost: 5,
    deny: "d3",
    test: (a) => (a.monthly_obligations / a.monthly_income > 0.55 ? REASONS.obligations : null),
  },
];

export const FULL_COST = STAGES.reduce((n, s) => n + s.cost, 0);

export interface Decision {
  approved: boolean;
  reason: string | null;
  stagesRun: Stage["id"][];
  cost: number;
  route: NodeId[];
  steps: string[];
}

const money = (n: number) => `$${n.toFixed(0)}`;

/** Runs one applicant down the tree. Pure; the figure and the Guide tool share it. */
export function decide(a: Application): Decision {
  const route: NodeId[] = ["apply"];
  const steps: string[] = ["Application received"];
  const stagesRun: Stage["id"][] = [];
  let cost = 0;
  for (const s of STAGES) {
    stagesRun.push(s.id);
    cost += s.cost;
    const reason = s.test(a);
    route.push(s.id);
    if (reason) {
      steps.push(`${s.label}: denied`);
      route.push(s.deny);
      steps.push(`Adverse-action reason: ${reason}. Data cost ${money(cost)}`);
      return { approved: false, reason, stagesRun, cost, route, steps };
    }
    steps.push(`${s.label}: passed`);
  }
  route.push("ok");
  steps.push(`Approved. Data cost ${money(cost)}`);
  return { approved: true, reason: null, stagesRun, cost, route, steps };
}

export function toItem(a: Application, label?: string): FlowItem {
  const d = decide(a);
  return {
    id: a.id,
    label: label ?? `Applicant ${a.id.replace(/^a0*/, "")}`,
    route: d.route,
    steps: d.steps,
    outcome: d.approved ? "done" : "dropped",
    flagged: !d.approved,
    facts: {
      decision: d.approved ? "approved" : "denied",
      reason: d.reason ?? "",
      stages: d.stagesRun.length,
      cost: money(d.cost),
    },
  };
}

export function f11Spec(apps: Application[]): FlowSpec {
  return {
    id: "f11",
    seed: 11,
    spawnGap: 95,
    nodes: [
      { id: "apply", label: "Application", detail: "synthetic applicants", col: 0 },
      ...STAGES.map((s, i) => ({
        id: s.id,
        label: s.label,
        detail: s.detail,
        col: i + 1,
        tone: "accent" as const,
        dwell: [120, 360] as [number, number],
      })),
      { id: "ok", label: "Approved", detail: "every stage passed", col: 4, sink: true, tone: "ok" },
      { id: "d1", label: "Denied at stage 1", detail: "identity or income", col: 1, row: 1, sink: true, tone: "hot" },
      { id: "d2", label: "Denied at stage 2", detail: "delinquencies", col: 2, row: 1, sink: true, tone: "hot" },
      { id: "d3", label: "Denied at stage 3", detail: "obligations to income", col: 3, row: 1, sink: true, tone: "hot" },
    ],
    edges: [
      { from: "apply", to: "s1" },
      { from: "s1", to: "s2" },
      { from: "s2", to: "s3" },
      { from: "s3", to: "ok" },
      { from: "s1", to: "d1", kind: "exit", duration: 600 },
      { from: "s2", to: "d2", kind: "exit", duration: 600 },
      { from: "s3", to: "d3", kind: "exit", duration: 600 },
    ],
    items: apps.map((a) => toItem(a)),
  };
}

const at = (t: { restAt: Map<string, number> }, k: string) => t.restAt.get(k) ?? 0;

export const F11_TOTALS: TotalDef[] = [
  { key: "ok", label: "approved", tone: "ok", count: (t) => at(t, "ok") },
  { key: "denied", label: "denied, each with a reason", tone: "hot", count: (t) => at(t, "d1") + at(t, "d2") + at(t, "d3") },
  {
    key: "cost",
    label: "dollars spent on data (synthetic prices)",
    tone: "accent",
    count: (t) => at(t, "d2") * STAGES[1].cost + (at(t, "d3") + at(t, "ok")) * FULL_COST,
  },
];

export const F11_COLUMNS: TableColumn[] = [
  { key: "decision", label: "Decision" },
  { key: "reason", label: "Adverse-action reason" },
  { key: "stages", label: "Stages run" },
  { key: "cost", label: "Data cost" },
];

/** Named synthetic profiles the Guide can send down the tree. */
export const ARCHETYPES: Record<string, { label: string; app: Application }> = {
  strong: {
    label: "Strong applicant",
    app: { id: "guide-strong", identity_verified: true, monthly_income: 4200, requested_amount: 1000, bureau_delinquencies: 0, monthly_obligations: 1300 },
  },
  unverified: {
    label: "Identity not verified",
    app: { id: "guide-unverified", identity_verified: false, monthly_income: 3000, requested_amount: 1000, bureau_delinquencies: 0, monthly_obligations: 900 },
  },
  "thin-income": {
    label: "Asks for too much",
    app: { id: "guide-thin-income", identity_verified: true, monthly_income: 1800, requested_amount: 2500, bureau_delinquencies: 0, monthly_obligations: 500 },
  },
  delinquent: {
    label: "Several delinquencies",
    app: { id: "guide-delinquent", identity_verified: true, monthly_income: 3500, requested_amount: 1000, bureau_delinquencies: 4, monthly_obligations: 1000 },
  },
  "over-extended": {
    label: "Over-extended",
    app: { id: "guide-over-extended", identity_verified: true, monthly_income: 3200, requested_amount: 1000, bureau_delinquencies: 1, monthly_obligations: 2100 },
  },
};

export function summarize(apps: Application[]) {
  const ds = apps.map(decide);
  const count = (pred: (d: Decision) => boolean) => ds.filter(pred).length;
  return {
    n: apps.length,
    approved: count((d) => d.approved),
    byStage: STAGES.map((s) => count((d) => !d.approved && d.stagesRun[d.stagesRun.length - 1] === s.id)),
    spent: ds.reduce((n, d) => n + d.cost, 0),
    everything: apps.length * FULL_COST,
  };
}
