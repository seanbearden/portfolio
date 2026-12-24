export interface Week { week: number; open: number; contacts: number; collected: number }
export interface F15Data { generator: string; accounts: number; weeks: Week[] }

const sum = (ws: Week[], k: "contacts" | "collected") => ws.reduce((n, w) => n + w[k], 0);

/** Shares of effort and dollars kept when collection stops after `stop` weeks. */
export function kept(d: F15Data, stop: number): { effort: number; dollars: number } {
  const head = d.weeks.slice(0, stop);
  return { effort: sum(head, "contacts") / sum(d.weeks, "contacts"), dollars: sum(head, "collected") / sum(d.weeks, "collected") };
}

/** Dollars collected per contact attempt in one week. */
export const yieldOf = (w: Week) => w.collected / w.contacts;

/** Last week in which a contact attempt still brings in at least `cost` dollars. */
export function policyWeek(d: F15Data, cost: number): number {
  const i = d.weeks.findIndex((w) => yieldOf(w) < cost);
  return i < 0 ? d.weeks.length : Math.max(1, i);
}

const pct = (v: number) => `${(v * 100).toFixed(v > 0 && v < 0.1 ? 1 : 0)}%`;

export function describeStop(d: F15Data, stop: number): string {
  if (stop >= d.weeks.length) return `Every open account is worked for all ${d.weeks.length} weeks: all of the effort, all of the dollars.`;
  const k = kept(d, stop);
  return `Writing off accounts still open after week ${stop} removes ${pct(1 - k.effort)} of contact attempts and gives up ${pct(1 - k.dollars)} of the dollars collected.`;
}
