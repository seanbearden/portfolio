/**
 * F4: one GAIA Scrum sprint week, event by event: what AI prepares before,
 * what humans decide in the room, what AI files after. DRAFT: written from
 * plan v3 and Sean's Scientist interview answers (Dec 13 2026), including his
 * worked example (team-reported harness friction, confirmed by a dip in PRs
 * opened and issues closed). Sean corrects it on beta.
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
    name: "Sprint planning",
    before: [
      "A backlog digest, with last retro's friction item on top and the data that confirmed it.",
      "Two or three sprint-goal options, each sized against recent throughput.",
    ],
    decide: [
      "The product owner and team set the sprint goal and pull the work.",
      "For the friction fix, the Scientist picks how it works: a tool, a model, a guardrail, or no AI.",
    ],
    after: ["Tickets with acceptance criteria.", "Task specs for the work agents will take."],
  },
  {
    id: "huddle",
    day: "Every day",
    name: "Daily huddle",
    before: ["What agents opened overnight, what CI failed, and what is blocked or waiting on review."],
    decide: ["Who unblocks what. Which agent pull requests get a human review today."],
    after: ["Huddle notes and an updated board."],
  },
  {
    id: "routing",
    day: "Wednesday",
    name: "Mid-week routing",
    before: ["Review load per person, and which open items are agent-ready."],
    decide: ["The Scientist routes the rest of the sprint: what goes to agents, what stays with people, so reviews do not pile up."],
    after: ["A routing log, so next sprint can see what was handed off and how it went."],
  },
  {
    id: "review",
    day: "Friday",
    name: "Sprint review",
    before: ["Demo notes drawn from merged pull requests, with each change linked to its ticket.", "A draft of release notes."],
    decide: ["Stakeholders and the product owner accept or reject the increment.", "A named human decides whether it ships."],
    after: ["Accepted items closed; rejected ones back on the backlog with the reason."],
  },
  {
    id: "retro",
    day: "Friday",
    name: "Retrospective",
    before: ["Friction signals from the sprint: pull requests opened, issues closed, rework, and review wait times."],
    decide: [
      "The team names its worst friction.",
      "The Scientist checks it against the data before anything changes.",
    ],
    after: ["One friction item, with its evidence, at the top of next sprint's planning digest."],
  },
];

export const EVENT_IDS = WEEK.map((e) => e.id);

export function describeEvent(id: string): string {
  const e = WEEK.find((x) => x.id === id);
  if (!e) throw new Error(`Unknown GAIA event ${id}`);
  return `${e.name} (${e.day}). AI prepares: ${e.before.join(" ")} Humans decide: ${e.decide.join(" ")} AI files: ${e.after.join(" ")}`;
}
