import type { Claim, Strength } from "@/lib/ledger";
import { FAMILIES, SKILL_FAMILY, type FamilyKey } from "./families";

/** Months since Jan 2010, so periods line up on one axis. */
export function toMonth(p: string, today: Date): number {
  if (p === "present") return (today.getUTCFullYear() - 2010) * 12 + today.getUTCMonth();
  const [y, m] = p.split("-").map(Number);
  return (y - 2010) * 12 + ((m ?? 1) - 1);
}

export const STRENGTH_WEIGHT: Record<Strength, number> = { production: 1, "shipped-demo": 0.7, studied: 0.4 };

export interface Segment { claim: string; text: string; start: number; end: number; strength: Strength }
export interface Band { key: FamilyKey; label: string; segments: Segment[]; first: number }

/**
 * One band per skill family: every public claim that touches the family adds
 * a segment over its period. Throws on a skill with no family.
 */
export function buildBands(claims: Claim[], today: Date): Band[] {
  const by = new Map<FamilyKey, Segment[]>();
  for (const c of claims) {
    if (c.visibility === "private") continue;
    const fams = new Set<FamilyKey>();
    for (const s of c.skills) {
      const f = SKILL_FAMILY[s];
      if (!f) throw new Error(`[F23] skill "${s}" (claim ${c.id}) has no family in families.ts`);
      fams.add(f);
    }
    const start = toMonth(c.period.start, today);
    // A period with only a year ("2020") covers that whole year.
    const endRaw = c.period.end;
    const end = endRaw === "present" ? toMonth("present", today) : toMonth(endRaw, today) + (endRaw.includes("-") ? 1 : 12);
    for (const f of fams) {
      const list = by.get(f) ?? [];
      list.push({ claim: c.id, text: c.claim, start, end: Math.max(end, start + 1), strength: c.strength });
      by.set(f, list);
    }
  }
  return FAMILIES.filter((f) => by.has(f.key))
    .map((f) => {
      const segments = by.get(f.key)!.sort((a, b) => a.start - b.start);
      return { key: f.key, label: f.label, segments, first: segments[0].start };
    })
    .sort((a, b) => b.first - a.first || a.label.localeCompare(b.label));
}
