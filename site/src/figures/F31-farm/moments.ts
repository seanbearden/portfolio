/**
 * F31: the farm GAIA Scrum is explained with, as a small game screen.
 *
 * The words. Sean's own: the Sun too close scorches the farm (first told as the
 * lead stakeholder getting too involved; framework 5.7 says it is agreed work
 * changing before it is done); someone who comes down from the Sun to work the
 * farm is an alien, and leaves a crop circle. The roles, the canopy, the pale
 * crops and the weather come from his GAIA Scrum framework document, version 2.3.
 */
export type RoleId = "sun" | "seedkeeper" | "scientist" | "stewards" | "farmers" | "weatherkeeper";
export type SceneId = "sun" | "alien" | "weather";
export type MomentId = "sun-far" | "sun-right" | "sun-close" | "alien" | "drought" | "rain" | "heavy-rain" | "flood";

export interface Role {
  id: RoleId;
  name: string;
  scrum: string;
  does: string;
}

export const ROLES: Role[] = [
  { id: "sun", name: "The Sun", scrum: "Stakeholders", does: "Gives the farm its energy and its purpose. The farm serves the Sun." },
  { id: "seedkeeper", name: "Seedkeeper", scrum: "Product owner", does: "Plans what gets planted, and holds the canopy that filters the sunlight." },
  { id: "scientist", name: "Scientist", scrum: "Scrum Master and tech lead", does: "Merges AI with the way people work, and teaches the team how, so it never looks like magic." },
  { id: "stewards", name: "Stewards", scrum: "Developers", does: "Tend what grows. They review the AI's work and make the judgment calls." },
  { id: "farmers", name: "Farmers", scrum: "AI coding agents", does: "Do the plowing. They write code and open pull requests." },
  { id: "weatherkeeper", name: "Weatherkeeper", scrum: "AI monitoring", does: "Watches day and night, sorts bugs by how bad they are and raises the alarm." },
];

export interface Moment {
  id: MomentId;
  scene: SceneId;
  title: string;
  farm: string;
  team: string;
  remedy: string;
}

export const MOMENTS: Record<MomentId, Moment> = {
  "sun-far": {
    id: "sun-far",
    scene: "sun",
    title: "The Sun is too far away",
    farm: "The crops come up pale, with shallow roots.",
    team: "Stakeholders are absent, or kept at arm's length, and the team guesses at what matters.",
    remedy: "Let the light reach the ground. Stakeholders try the working product while the team watches and listens.",
  },
  "sun-right": {
    id: "sun-right",
    scene: "sun",
    title: "The Sun is where it should be",
    farm: "The canopy filters the light, and everything grows.",
    team: "Stakeholders say what matters, and agreed work gets finished. The product owner plans what comes next.",
    remedy: "Keep it here. The canopy stops a new request from quietly pushing out promised work. It never blocks contact with the team.",
  },
  "sun-close": {
    id: "sun-close",
    scene: "sun",
    title: "The Sun is too close",
    farm: "It scorches the farm.",
    team: "Agreed work keeps changing before it is done, so dates stop holding and the team slows down.",
    remedy: "Make it a trade. The stakeholder names what the new request pushes out, or moves the date knowing the cost.",
  },
  alien: {
    id: "alien",
    scene: "alien",
    title: "An alien lands",
    farm: "Someone comes down from the Sun and starts working the field. What they leave behind is a crop circle.",
    team: "A stakeholder does the team's work for them. Then the team finds it: \"What is this? I didn't build this, and it makes no sense to me.\"",
    remedy: "Treat it as a sample of what the Sun wants. Ask what it is for, give it an owner, then grow it properly or clear it.",
  },
  drought: {
    id: "drought",
    scene: "weather",
    title: "Drought",
    farm: "No rain at all, and the ground cracks.",
    team: "No bugs are turning up. That is a warning, not a win: often the checks have gaps or have stopped running.",
    remedy: "Find out why it is quiet before trusting the quiet.",
  },
  rain: {
    id: "rain",
    scene: "weather",
    title: "Steady rain",
    farm: "Rain is normal, and the farm needs it.",
    team: "Bugs turn up at a steady pace and get fixed. Each fix leaves a test behind, so the soil gets richer.",
    remedy: "Keep fixing and keep testing. This is a healthy farm.",
  },
  "heavy-rain": {
    id: "heavy-rain",
    scene: "weather",
    title: "Heavy rain",
    farm: "More water than the field can drain.",
    team: "Several related things fail at once, and people using the product notice.",
    remedy: "Developers turn to the bugs, and the Scientist looks for one cause behind them.",
  },
  flood: {
    id: "flood",
    scene: "weather",
    title: "Flood",
    farm: "The field is under water.",
    team: "One failure sets off the next, faster than the team can sort them.",
    remedy: "Planting may stop. Everyone works on getting the farm stable.",
  },
};

export const MOMENT_IDS = Object.keys(MOMENTS) as MomentId[];
export const WEATHER_IDS = ["drought", "rain", "heavy-rain", "flood"] as const;

/** Slider positions, 0 (far) to 100 (on top of the farm). */
export const SUN_FAR = 30;
export const SUN_CLOSE = 70;
export const SUN_START = 50;

export function sunMoment(closeness: number): MomentId {
  if (closeness < SUN_FAR) return "sun-far";
  return closeness > SUN_CLOSE ? "sun-close" : "sun-right";
}

export interface FarmState {
  scene: SceneId;
  sun: number;
  weather: number; // index into WEATHER_IDS
}

export const START: FarmState = { scene: "sun", sun: SUN_START, weather: 1 };

export function momentOf(s: FarmState): Moment {
  if (s.scene === "alien") return MOMENTS.alien;
  return MOMENTS[s.scene === "sun" ? sunMoment(s.sun) : WEATHER_IDS[s.weather]];
}

/** The state that puts a moment on screen (for the Guide). */
export function stateFor(id: MomentId): FarmState {
  switch (id) {
    case "sun-far": return { ...START, sun: 5 };
    case "sun-right": return START;
    case "sun-close": return { ...START, sun: 95 };
    case "alien": return { ...START, scene: "alien" };
    default: return { ...START, scene: "weather", weather: WEATHER_IDS.indexOf(id) };
  }
}

export function describeMoment(id: MomentId): string {
  const m = MOMENTS[id];
  if (!m) throw new Error(`Unknown farm moment ${id}`);
  return `${m.title}. On the farm: ${m.farm} On the team: ${m.team} What helps: ${m.remedy}`;
}
