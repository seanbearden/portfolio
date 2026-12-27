// The AI in physics log (/ai-physics, content/ai-physics/*.md): the checks a result can pass,
// strongest first, and the feed built from new entries and their updates.
import { getCollection, type CollectionEntry } from "astro:content";
import { CHECK_IDS, type CheckId } from "./ai-physics-checks";

export type PhysicsEntry = CollectionEntry<"aiPhysics">;

export const CHECKS: { id: CheckId; label: string; meaning: string }[] = [
  { id: "proof", label: "Machine-checked proof", meaning: "A program verified every step of the logic." },
  { id: "experiment", label: "Measured in a lab", meaning: "Someone made the thing and measured it." },
  { id: "two-ways", label: "Two independent methods", meaning: "Separate routes gave the same answer." },
  { id: "program", label: "Tested by a program", meaning: "Code compared the answer with known or numerical values." },
  { id: "authors", label: "Checked by its authors", meaning: "The people who made it tested it. No outside confirmation found yet." },
  { id: "model", label: "Reviewed by a model", meaning: "An AI graded AI work." },
];

export const checkOf = (id: CheckId) => CHECKS[CHECK_IDS.indexOf(id)];

export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** Newest result first. */
export async function physicsLog(): Promise<PhysicsEntry[]> {
  const entries = await getCollection("aiPhysics");
  return entries.sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || a.data.slug.localeCompare(b.data.slug));
}

type Dated = { data: Pick<PhysicsEntry["data"], "added" | "updates"> };

/** The day the log last changed: an entry added or updated. */
export function lastChanged(entries: Dated[]): Date {
  const days = entries.flatMap((e) => [e.data.added, ...e.data.updates.map((u) => u.date)]);
  return new Date(Math.max(...days.map((d) => d.getTime())));
}

/** Sean's own views, newest first. The page shows the newest. */
export async function physicsViews(): Promise<CollectionEntry<"aiPhysicsViews">[]> {
  const views = await getCollection("aiPhysicsViews");
  return views.sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || b.data.slug.localeCompare(a.data.slug));
}
