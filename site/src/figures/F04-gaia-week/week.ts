/**
 * F4: one GAIA Scrum cycle on the recommended one-week cadence, event by event:
 * what AI prepares before, what humans decide in the room, what AI files after.
 * DRAFT until Sean confirms the words. Follows framework version 2.3
 * (content/gaia-scrum/framework.md): section 7 for the ceremonies, 10 for how
 * rulings are filed, 4.3 and 4.5 for who does what. Two things come from
 * elsewhere: the daily meeting and its queue of questions from the public
 * Bayview article, and the Scientist checking friction against data from
 * Sean's interview answers (Dec 13 2026).
 */
export interface GaiaEvent {
  id: string;
  day: string;
  name: string;
  before: string[]; // what AI prepares
  decide: string[]; // what humans decide
  after: string[]; // what AI files
}

export const WEEK: GaiaEvent[] = [
  {
    id: "planning",
    day: "Monday",
    name: "Planning",
    before: [
      "Where each product stands against its next go-live date.",
      "What the last review settled, already checked by a person and in the backlog.",
      "Where bugs keep coming back.",
    ],
    decide: [
      "The product owner, the Scientist and the developers set the priorities for the week.",
      "Each decision a developer brings is settled in the room, or sent to the person who can settle it, with a date.",
      "A request that would push out promised work goes to the stakeholders as a trade.",
    ],
    after: ["Settled work, sorted: ready for an agent, or held for a person with the reason shown."],
  },
  {
    id: "huddle",
    day: "Every day",
    name: "Daily sync",
    before: [
      "A brief: what shipped, what broke, what needs a person.",
      "The open questions, each written up by the person who hit it, with the options and the one they recommend.",
    ],
    decide: [
      "Decisions go first, not status. The brief already covered status.",
      "Leads answer the queued questions; nobody waited on them to keep working.",
    ],
    after: ["Each decision, filed on the task it concerns, in the one record the whole team reads."],
  },
  {
    id: "questions",
    day: "All week",
    name: "Stakeholder questions",
    before: ["The list of business questions developers have raised, minus the ones the shared record already answers."],
    decide: [
      "The product owner and the Scientist send each question to the stakeholder who knows, with options and an example of each.",
      "Stakeholders answer in a meeting. A written questionnaire reads as homework.",
    ],
    after: ["Settled answers, in one shared reference that people and agents read."],
  },
  {
    id: "conveyor",
    day: "Midweek",
    name: "The Conveyor",
    before: ["What stakeholders said, drafted into requests and rulings and checked against the recording."],
    decide: [
      "The product owner and the Scientist, just the two of them, turn it into work an agent can carry out.",
      "They close stale items and write up the decisions stakeholders still have to make.",
    ],
    after: ["Finished items, sorted again: settled work to an agent, unsettled work held until its owner accepts a spec."],
  },
  {
    id: "review",
    day: "Friday",
    name: "Review",
    before: ["The state of each product against what its next go-live still lacks."],
    decide: [
      "Developers show the product working, and stakeholders react to it.",
      "Stakeholders rule on what blocks the go-live. Each ruling is said aloud and read back at the end.",
    ],
    after: ["A draft of every ruling from the transcript. It counts once a person has checked it against the recording."],
  },
  {
    id: "retro",
    day: "Friday",
    name: "Retrospective",
    before: ["Signals from the week: rework, how long reviews waited, and what monitoring caught or missed."],
    decide: [
      "The team, without the stakeholders, names its worst friction.",
      "The Scientist checks it against the data before anything changes.",
    ],
    after: ["A carry-over list. At the next retrospective each item is acted on or dropped, never carried in silence."],
  },
];

export const EVENT_IDS = WEEK.map((e) => e.id);

export function describeEvent(id: string): string {
  const e = WEEK.find((x) => x.id === id);
  if (!e) throw new Error(`Unknown GAIA event ${id}`);
  return `${e.name} (${e.day}). AI prepares: ${e.before.join(" ")} Humans decide: ${e.decide.join(" ")} AI files: ${e.after.join(" ")}`;
}
