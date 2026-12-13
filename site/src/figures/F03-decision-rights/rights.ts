/**
 * F3: who may do what on a GAIA Scrum team. DRAFT: written from plan v3 and
 * Sean's Scientist interview answers (Dec 13 2026); Sean corrects it on beta.
 *
 * Cell kinds:
 *   acts    the role does this as part of its normal work
 *   assists the role drafts, advises or does a first pass; someone else decides
 *   signs   a named human signs off; nothing irreversible happens without it
 *   none    not this role's call
 *   locked  an AI agent may not do this, whatever it is asked
 */
export type Kind = "acts" | "assists" | "signs" | "none" | "locked";

export const ROLES = [
  { id: "stakeholder", label: "Stakeholder" },
  { id: "product-owner", label: "Product owner" },
  { id: "engineer", label: "Engineer" },
  { id: "scientist", label: "Scientist" },
  { id: "agent", label: "AI agent" },
] as const;
export type RoleId = (typeof ROLES)[number]["id"];

export const ACTIONS = [
  { id: "propose", label: "Propose", irreversible: false },
  { id: "implement", label: "Implement", irreversible: false },
  { id: "review", label: "Review", irreversible: false },
  { id: "merge", label: "Merge", irreversible: true },
  { id: "deploy", label: "Deploy", irreversible: true },
  { id: "delete", label: "Delete", irreversible: true },
] as const;
export type ActionId = (typeof ACTIONS)[number]["id"];

export interface Cell {
  kind: Kind;
  note: string;
}

export const MATRIX: Record<RoleId, Record<ActionId, Cell>> = {
  stakeholder: {
    propose: { kind: "acts", note: "Brings needs and priorities to the product owner." },
    implement: { kind: "none", note: "" },
    review: { kind: "assists", note: "Sees the increment at sprint review and says whether it meets the need." },
    merge: { kind: "none", note: "" },
    deploy: { kind: "none", note: "" },
    delete: { kind: "none", note: "" },
  },
  "product-owner": {
    propose: { kind: "acts", note: "Orders the backlog and sets the sprint goal with the team." },
    implement: { kind: "none", note: "" },
    review: { kind: "acts", note: "Accepts or rejects work against its acceptance criteria." },
    merge: { kind: "none", note: "" },
    deploy: { kind: "signs", note: "Says when a release goes out." },
    delete: { kind: "signs", note: "Signs off on removing a feature or user data." },
  },
  engineer: {
    propose: { kind: "acts", note: "Raises technical work and risks." },
    implement: { kind: "acts", note: "Builds, or directs agents to build and checks the result." },
    review: { kind: "acts", note: "Reviews code, including every agent-written change." },
    merge: { kind: "signs", note: "A named engineer approves each merge." },
    deploy: { kind: "signs", note: "Runs or approves the deploy after the release call." },
    delete: { kind: "signs", note: "Deletes branches, data or infrastructure only by hand or with explicit sign-off." },
  },
  scientist: {
    propose: { kind: "acts", note: "Turns friction the team names in retro into backlog items, after confirming it with data." },
    implement: { kind: "acts", note: "Picks how a friction fix works: the tool, model or guardrail, or no AI at all." },
    review: { kind: "acts", note: "Guards the seam where AI output meets human work and standards." },
    merge: { kind: "none", note: "" },
    deploy: { kind: "none", note: "" },
    delete: { kind: "none", note: "" },
  },
  agent: {
    propose: { kind: "assists", note: "Drafts tickets, plans and options; a human decides." },
    implement: { kind: "acts", note: "Writes code and docs on its own branch." },
    review: { kind: "assists", note: "Does a first-pass review and runs checks; a human review still follows." },
    merge: { kind: "locked", note: "Opens pull requests; never merges them." },
    deploy: { kind: "locked", note: "Never deploys or releases." },
    delete: { kind: "locked", note: "Never deletes data, branches it did not create, or infrastructure." },
  },
};

export const KIND_LABEL: Record<Kind, string> = {
  acts: "Does it",
  assists: "Drafts or advises; others decide",
  signs: "Named human signs",
  none: "Not its call",
  locked: "Locked for agents",
};

export function roleLabel(id: RoleId): string {
  return ROLES.find((r) => r.id === id)!.label;
}

/** One sentence describing a role's row, for screen readers and the Guide. */
export function describeRole(id: RoleId): string {
  const row = MATRIX[id];
  const by = (k: Kind) => ACTIONS.filter((a) => row[a.id].kind === k).map((a) => a.label.toLowerCase());
  const parts: string[] = [];
  const acts = by("acts"), assists = by("assists"), signs = by("signs"), locked = by("locked");
  if (acts.length) parts.push(`does ${list(acts)}`);
  if (assists.length) parts.push(`prepares ${list(assists)} for others to decide`);
  if (signs.length) parts.push(`signs off on ${list(signs)}`);
  if (locked.length) parts.push(`is locked out of ${list(locked)}`);
  return `${roleLabel(id)}: ${parts.join("; ")}.`;
}

function list(xs: string[]): string {
  return xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
}

/** Invariant the figure exists to show: every irreversible action has a named human and no agent. */
export function irreversibleGuarded(): boolean {
  return ACTIONS.filter((a) => a.irreversible).every(
    (a) => MATRIX.agent[a.id].kind === "locked" && ROLES.some((r) => MATRIX[r.id][a.id].kind === "signs"),
  );
}
