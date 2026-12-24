import type { Layout } from "@/components/flow/layout";
import type { FlowItem, FlowSpec } from "@/components/flow/types";
import type { gridLayout } from "@/components/flow/layout";

/**
 * F5: what context mining does with one meeting, after section 10 of the GAIA
 * Scrum framework, version 2.3: AI drafts, the Scientist checks each draft
 * against the recording, and a ruling ends as a dated entry or a work item.
 * The meeting is invented: a short stakeholder review of this website, written
 * by hand to show the sorting.
 */
export type Kind = "decision" | "task" | "question" | "talk";
export interface Statement { text: string; kind: Kind; filed: string; rejected?: string }

export const KIND_LABEL: Record<Kind, string> = { decision: "Decision", task: "Work to do", question: "Open question", talk: "Talk" };

const s = (kind: Kind, text: string, filed: string, rejected?: string): Statement => ({ kind, text, filed, rejected });

export const MEETING: Statement[] = [
  s("talk", "Can everyone hear me?", "Left out"),
  s("decision", "The new site ships in one release, not page by page.", "Dated ruling, linked to the release task"),
  s("task", "Someone needs to redirect the old blog addresses.", "New work item: redirect old addresses"),
  s("talk", "My coffee is already cold.", "Left out"),
  s("question", "Do we keep the old chatbot running during the switch?", "Stakeholder question, with its options"),
  s("decision", "Every number on the site needs a source.", "Dated ruling, linked to the evidence task"),
  s("task", "Add a check that fails the build when a source is missing.", "New work item: source check"),
  s("decision", "Fine, we rewrite everything in COBOL.", "Not filed", "The Scientist rejected it: the recording shows a joke"),
  s("task", "The charts need a version that works on a phone.", "New work item: phone charts"),
  s("talk", "That reminds me of the last redesign.", "Left out"),
  s("question", "Who signs off on the photo?", "Stakeholder question, with its options"),
  s("decision", "No animation starts by itself for people who turned motion off.", "Dated ruling, linked to the figures task"),
  s("task", "Write the rollback steps before the switch.", "New work item: rollback steps"),
  s("talk", "Sorry, I was on mute.", "Left out"),
  s("question", "Is the contact form worth keeping?", "Stakeholder question, with its options"),
  s("task", "Compress the header image.", "New work item: header image"),
  s("decision", "We measure page speed before and after.", "Dated ruling, linked to the release task"),
  s("talk", "Let's take the rest offline.", "Left out"),
];

const NODE: Record<Kind, string> = { decision: "decisions", task: "tasks", question: "questions", talk: "out" };
const DEST: Record<"decision" | "task" | "question", string> = { decision: "record", task: "backlog", question: "queue" };

export const counts = (list = MEETING) => {
  const by = (k: Kind) => list.filter((x) => x.kind === k && !x.rejected).length;
  return { total: list.length, decision: by("decision"), task: by("task"), question: by("question"), talk: by("talk"), rejected: list.filter((x) => x.rejected).length };
};

const toItem = (x: Statement, i: number): FlowItem => {
  const base = { id: String(i + 1), label: x.text, facts: { kind: KIND_LABEL[x.kind], filed: x.rejected ?? x.filed } };
  if (x.kind === "talk") return { ...base, route: ["meeting", "sort", "out"], steps: ["Said in the meeting", "Read by AI", "Left out"], outcome: "dropped" };
  const head = ["meeting", "sort", NODE[x.kind], "lead"], said = ["Said in the meeting", "Read by AI", `Drafted as: ${KIND_LABEL[x.kind].toLowerCase()}`];
  return x.rejected
    ? { ...base, route: [...head, "out"], steps: [...said, "Rejected by the Scientist", x.rejected], outcome: "dropped", flagged: true }
    : { ...base, route: [...head, DEST[x.kind]], steps: [...said, "Confirmed by the Scientist", x.filed], outcome: "done" };
};

/** Band width in px for n statements. */
const band = (n: number) => 3 * n;

export function meetingSpec(): FlowSpec {
  const c = counts();
  return {
    id: "f5",
    seed: 5,
    nodes: [
      { id: "meeting", label: "Meeting", detail: "recorded", col: 0 },
      { id: "sort", label: "AI sorts", detail: "drafts only", col: 1, tone: "accent", dwell: [300, 600] },
      { id: "decisions", label: "Decisions", col: 2 },
      { id: "tasks", label: "Work to do", col: 2 },
      { id: "questions", label: "Questions", col: 2 },
      { id: "out", label: "Left out", col: 2, sink: true, tone: "mute" },
      { id: "lead", label: "Scientist checks", detail: "against the recording", col: 3, icon: "lock", tone: "accent", capacity: 1, service: 420 },
      { id: "record", label: "Record", detail: "dated rulings", col: 4, sink: true, tone: "ok" },
      { id: "backlog", label: "Backlog", detail: "work items", col: 4, sink: true, tone: "ok" },
      { id: "queue", label: "To ask", detail: "in a meeting", col: 4, sink: true, tone: "ok" },
    ],
    edges: [
      { from: "meeting", to: "sort", width: band(c.total) },
      { from: "sort", to: "decisions", width: band(c.decision + c.rejected) },
      { from: "sort", to: "tasks", width: band(c.task) },
      { from: "sort", to: "questions", width: band(c.question) },
      { from: "sort", to: "out", width: band(c.talk) },
      { from: "decisions", to: "lead", width: band(c.decision + c.rejected) },
      { from: "tasks", to: "lead", width: band(c.task) },
      { from: "questions", to: "lead", width: band(c.question) },
      { from: "lead", to: "out", kind: "rework", bend: -0.12 },
      { from: "lead", to: "record", width: band(c.decision) },
      { from: "lead", to: "backlog", width: band(c.task) },
      { from: "lead", to: "queue", width: band(c.question) },
    ],
    items: MEETING.map(toItem),
  };
}

/** Column and row of each node as fractions; wide reads left to right, narrow reads top to bottom. */
const WIDE: Record<string, [number, number]> = {
  meeting: [0, 0.4], sort: [0.25, 0.4], decisions: [0.5, 0.08], tasks: [0.5, 0.33], questions: [0.5, 0.58], out: [0.5, 0.83],
  lead: [0.75, 0.33], record: [1, 0], backlog: [1, 0.38], queue: [1, 0.76],
};
const NARROW: Record<string, [number, number]> = {
  meeting: [0.5, 0], sort: [0.5, 0.18], decisions: [0, 0.4], tasks: [0.34, 0.4], questions: [0.67, 0.4], out: [1, 0.55],
  lead: [0.34, 0.66], record: [0, 0.9], backlog: [0.5, 0.9], queue: [1, 0.9],
};

export const meetingLayout: typeof gridLayout = (spec, width, height, opts = {}) => {
  const vertical = width < (opts.breakpoint ?? 560);
  const at = vertical ? NARROW : WIDE;
  const nodeRadius = vertical ? 15 : 20;
  const mx = vertical ? 42 : 64, top = 34, bottom = 76;
  const cell = 9;
  const layout: Layout = { width, height, vertical, nodeRadius, pos: new Map(), label: new Map(), pile: new Map(), queue: new Map(), bendSign: 1 };
  for (const n of spec.nodes) {
    const [fx, fy] = at[n.id];
    const p = { x: mx + fx * (width - 2 * mx), y: top + fy * (height - top - bottom) };
    layout.pos.set(n.id, p);
    layout.label.set(n.id, { x: p.x, y: p.y + nodeRadius + 6, align: "center" });
    if (n.sink) {
      const cols = 6;
      layout.pile.set(n.id, { x: p.x - (cols * cell) / 2, y: p.y + nodeRadius + (n.detail ? 44 : 28), cols, cell });
    }
    if (n.capacity) layout.queue.set(n.id, { x: p.x - 28, y: p.y - nodeRadius - 12, dx: 11, dy: -11, perRow: 6 });
  }
  return layout;
};
