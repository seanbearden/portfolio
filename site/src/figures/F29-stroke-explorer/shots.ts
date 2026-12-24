import raw from "../../../../content/data/pool-drill-shots.json";

export type Drill = "stop" | "draw";
export interface Shot { drill: Drill; run: number; n: number; position: number; height_mm: number; set_height_mm: number | null; speed_m_s: number; good: boolean }

export const SOURCE = raw.source;
export const shots = raw.shots as Shot[];
export const DRILL_LABEL: Record<Drill, string> = { stop: "Stop shot", draw: "Draw shot" };

/** The source report's unit: one tip is the 11.75 mm shaft. */
export const TIP_MM = 11.75;
export const BALL_MM = 57.15;
export const tips = (mm: number) => mm / TIP_MM;

export const positionsOf = (d: Drill) => [...new Set(shots.filter((s) => s.drill === d).map((s) => s.position))].sort((a, b) => a - b);
export const shotsAt = (d: Drill, position: number) => shots.filter((s) => s.drill === d && s.position === position);

export function describeShot(s: Shot): string {
  const low = `${tips(s.height_mm).toFixed(1)} of a tip below centre`;
  const head = `Run ${s.run}, shot ${s.n}: hit ${low} at ${s.speed_m_s.toFixed(1)} m/s, ${s.good ? "good" : "not good"}.`;
  if (s.set_height_mm === null) return `${head} The set height could not be read.`;
  const d = tips(s.set_height_mm - s.height_mm);
  return `${head} ${Math.abs(d) < 0.05 ? "The tip arrived where it was set." : `The tip arrived ${Math.abs(d).toFixed(1)} of a tip ${d > 0 ? "higher" : "lower"} than it was set.`}`;
}

export function describePosition(d: Drill, position: number): string {
  const list = shotsAt(d, position);
  return `${DRILL_LABEL[d]}, position ${position}: ${list.filter((s) => s.good).length} good of ${list.length}.`;
}
