/**
 * Guide client: talks to /api/guide, keeps the conversation in
 * sessionStorage (so it follows the reader across pages without
 * <ClientRouter />), and runs the figure tool calls the service approved.
 */
import { callFigureTool, listFigureTools, ToolError } from "@/lib/figure-tools";

export interface Citation { id: string; title: string; url: string }
export interface TraceStep { step: string; [k: string]: unknown }
export interface ToolRun { name: string; args: Record<string, unknown>; result: string; ok: boolean }

export interface Turn {
  role: "visitor" | "guide";
  text: string;
  page: string;
  kind?: "answer" | "decline" | "error";
  citations?: Citation[];
  tools?: ToolRun[];
  trace?: TraceStep[];
  ms?: number;
}

export interface GuideState { open: boolean; turns: Turn[] }

const KEY = "guide:v1";
const MAX_TURNS = 40;

export function loadState(store: Storage | undefined = globalThis.sessionStorage): GuideState {
  try {
    const raw = store?.getItem(KEY);
    const s = raw ? (JSON.parse(raw) as GuideState) : null;
    if (s && Array.isArray(s.turns)) return { open: !!s.open, turns: s.turns.slice(-MAX_TURNS) };
  } catch {
    /* corrupt or unavailable storage: start fresh */
  }
  return { open: false, turns: [] };
}

export function saveState(s: GuideState, store: Storage | undefined = globalThis.sessionStorage): void {
  try {
    store?.setItem(KEY, JSON.stringify({ open: s.open, turns: s.turns.slice(-MAX_TURNS) }));
  } catch {
    /* private mode or full: the conversation just won't persist */
  }
}

/** Files an answer under its question in the saved conversation. False when the question is gone or answered. */
export function keepLateAnswer(question: Turn, answer: Turn): boolean {
  const { open, turns } = loadState();
  const i = turns.findLastIndex((t) => t.role === "visitor" && t.text === question.text && t.page === question.page);
  if (i < 0 || turns[i + 1]?.role === "guide") return false;
  saveState({ open, turns: [...turns.slice(0, i + 1), answer, ...turns.slice(i + 1)] });
  return true;
}

/** The last few turns, as the service accepts them. Errors are not history. */
export function historyFor(turns: Turn[]): { role: "visitor" | "guide"; text: string }[] {
  return turns.filter((t) => t.kind !== "error").slice(-6).map((t) => ({ role: t.role, text: t.text.slice(0, 1200) }));
}

export interface GuideReply {
  kind: "answer" | "decline";
  text: string;
  citations: Citation[];
  tool_calls: { name: string; args: Record<string, unknown> }[];
  trace: TraceStep[];
  ms: number;
}

/** GuideRequest.tools in guide/guide_service/app.py refuses a longer list. */
export const MAX_TOOLS = 12;

/** The tools to offer: those of the figures nearest the middle of the screen, when a page has more than fit. */
export function toolsToOffer() {
  const away = new Map<string, number>();
  const distance = (figure: string) => {
    if (!away.has(figure)) {
      const box = document.getElementById(figure)?.getBoundingClientRect();
      const mid = window.innerHeight / 2;
      away.set(figure, box ? Math.max(box.top - mid, mid - box.bottom, 0) : Infinity);
    }
    return away.get(figure)!;
  };
  const tools = listFigureTools();
  if (tools.length > MAX_TOOLS) tools.sort((a, b) => (distance(a.figure) === distance(b.figure) ? 0 : distance(a.figure) - distance(b.figure)));
  return tools.slice(0, MAX_TOOLS).map((t) => ({ name: t.name, figure: t.figure, description: t.description, parameters: t.parameters }));
}

export async function ask(question: string, page: string, turns: Turn[], fetcher: typeof fetch = fetch): Promise<GuideReply> {
  const tools = toolsToOffer();
  const res = await fetcher("/api/guide", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question, page: pageFor(page), history: historyFor(turns), tools }),
  });
  if (res.status === 429) throw new GuideError("The Guide is resting. Try again in a few minutes.");
  if (res.status === 503) throw new GuideError("The Guide is busy just now. Try again in a minute.");
  if (!res.ok) throw new GuideError("The Guide is offline right now. Everything it knows is on the evidence page.");
  return (await res.json()) as GuideReply;
}

/** The page as the service accepts it. An address that names no page of this site is only seen on the 404 page. */
export const pageFor = (path: string): string => (/^\/[A-Za-z0-9/_.-]{0,199}$/.test(path) ? path : "/404");

export class GuideError extends Error {}

let warm: Promise<string | null> | null = null;

/**
 * Wakes the Guide service before the first question and learns which model is drafting.
 * The service scales to zero, so a cold instance takes seconds to start; asking for its
 * health when the reader reaches for the Guide spends that time while they type.
 * One request per page view, however often it is called. Resolves to the model's name, or null.
 */
export function warmUp(fetcher: typeof fetch = fetch): Promise<string | null> {
  warm ??= fetcher("/api/guide/health", { headers: { accept: "application/json" } })
    .then(async (res) => (res.ok ? (((await res.json()) as { model_label?: string }).model_label ?? null) : null))
    .catch(() => null);
  return warm;
}

/** For tests: forget the page view's warm-up. */
export function resetWarmUp(): void {
  warm = null;
}

/** Runs approved tool calls on this page's figures and brings the figure into view. */
export function runTools(calls: GuideReply["tool_calls"]): ToolRun[] {
  return calls.map(({ name, args }) => {
    try {
      const result = callFigureTool(name, args);
      const figure = listFigureTools().find((t) => t.name === name)?.figure;
      if (figure) document.getElementById(figure)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return { name, args, result, ok: true };
    } catch (e) {
      return { name, args, result: e instanceof ToolError ? e.message : "The figure did not respond.", ok: false };
    }
  });
}
