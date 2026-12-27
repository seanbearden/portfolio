// The prison college tracker (/prison-colleges): content/prison-colleges.json and its lookups.
// The file joins the Department of Education's March and September 2026 lists of approved prison
// education programs with the Higher Learning Commission's monthly action pages.
import data from "../../../content/prison-colleges.json";

/** [date as the page gives it, slug of the commission's monthly page]. */
type Dated = [string, string];
export interface Prison {
  /** Name, city and state. */
  n: string; c: string; s: string;
  /** I in person, D distance, C correspondence. */
  m?: string;
  /** Programs: [credential, subject]. */
  g?: [string, string][];
  /** Approved, location approved without a program named, reviewer's report accepted. */
  a?: Dated; l?: Dated; v?: Dated;
}
export interface College {
  n: string; s: string;
  /** 0 not on the September list, 1 on it since March or earlier, 2 new since March. */
  f: 0 | 1 | 2;
  t: string;
  /** Teaching places as the federal file spells them. */
  w: string;
  p: Prison[];
  /** Ways of teaching approved later for all its prison programs: [modes, date, page]. */
  m: [string, string, string][];
}
export const colleges = data as unknown as College[];

export const STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
  DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", PR: "Puerto Rico", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas",
  UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

const MODES: Record<string, string> = { I: "in person", D: "distance", C: "by mail" };
export const modes = (m = "") => [...m].map((x) => MODES[x]).join(", ");
export const actionPage = (slug: string) => `https://www.hlcommission.org/for-students/accreditation-actions/${slug}/`;
/** "Associate of Arts" already names its credential; "Welding" does not. */
export const program = ([credential, subject]: [string, string]) => (subject.startsWith(credential) ? subject : `${credential}, ${subject}`);
/** One entry is taught on the college's own campus, so it names no prison. */
export const isPrison = (p: Prison) => !p.n.startsWith("Taught");
export const prisonKey = (p: Prison) => `${p.n}, ${p.s}`;
export const searchText = (c: College) =>
  [c.n, c.w, STATES[c.s], ...c.p.flatMap((p) => [p.n, p.c, STATES[p.s], ...(p.g ?? []).map(program)])].join(" ").toLowerCase();
export const credentials = (c: College) => [...new Set(c.p.flatMap((p) => (p.g ?? []).map((g) => g[0])))];

export const totals = {
  federal: colleges.filter((c) => c.f > 0).length,
  added: colleges.filter((c) => c.f === 2).length,
  notListed: colleges.filter((c) => c.f === 0),
  prisons: new Set(colleges.flatMap((c) => c.p.filter(isPrison).map(prisonKey))).size,
  programs: colleges.flatMap((c) => c.p.flatMap((p) => p.g ?? [])).length,
};
