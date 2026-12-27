// The checks in order, strongest first. Kept apart from ai-physics.ts so the content schema can
// import it without importing astro:content.
export const CHECK_IDS = ["proof", "experiment", "two-ways", "program", "authors", "model"] as const;
export type CheckId = (typeof CHECK_IDS)[number];
