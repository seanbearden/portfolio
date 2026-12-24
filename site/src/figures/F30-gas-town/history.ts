import raw from "../../../../content/data/gastown-history.json";

export type State = "merged" | "closed" | "open";
export interface Pull { number: number; title: string; created: string; state: State }
export interface Month { key: string; label: string; pulls: Pull[]; counts: Record<State, number> }

export const STATES: { key: State; label: string }[] = [
  { key: "merged", label: "Merged" },
  { key: "closed", label: "Closed without merging" },
  { key: "open", label: "Still open" },
];
export const pulls = raw.pulls as Pull[];
export const REPO = raw.repo;
export const TAKEN = raw.generated_at;

export const tally = (list: Pull[]): Record<State, number> => ({
  merged: list.filter((p) => p.state === "merged").length,
  closed: list.filter((p) => p.state === "closed").length,
  open: list.filter((p) => p.state === "open").length,
});

/** Every month from the first pull request to the last, empty ones included. */
export function byMonth(list: Pull[] = pulls): Month[] {
  const keys = list.map((p) => p.created.slice(0, 7)).sort();
  const out: Month[] = [];
  let [y, m] = keys[0].split("-").map(Number);
  const last = keys[keys.length - 1];
  for (let key = keys[0]; key <= last; key = `${y}-${String(m).padStart(2, "0")}`) {
    const mine = list.filter((p) => p.created.startsWith(key));
    const order: State[] = ["merged", "closed", "open"];
    out.push({
      key,
      label: new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }),
      pulls: mine.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || a.number - b.number),
      counts: tally(mine),
    });
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}

export const describeMonth = (m: Month) =>
  m.pulls.length ? `${m.label}: ${m.pulls.length} opened. ${m.counts.merged} merged, ${m.counts.closed} closed without merging, ${m.counts.open} still open.` : `${m.label}: none opened.`;
