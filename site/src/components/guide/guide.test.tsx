import { readFileSync } from "node:fs";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerFigureTool } from "@/lib/figure-tools";
import { ask, GuideError, historyFor, loadState, resetWarmUp, runTools, saveState, toolsToOffer, MAX_TOOLS, warmUp, type Turn } from "./client";
import { describeStep, GuidePanel } from "./GuidePanel";

const reply = (over: Record<string, unknown> = {}) => ({
  kind: "answer",
  text: "125 of 211 pull requests were merged.",
  citations: [{ id: "claim:gastown-contributor", title: "Gas Town", url: "/evidence#gastown-contributor" }],
  tool_calls: [],
  trace: [
    { step: "retrieve", hits: [{ id: "claim:gastown-contributor", score: 7.1 }], kept: ["claim:gastown-contributor"] },
    { step: "draft", model: "claude-haiku-5-5", kind: "answer", cites: ["claim:gastown-contributor"], input_tokens: 900, output_tokens: 60 },
    { step: "verify", checks: [{ check: "numbers_sourced", ok: true }], outcome: "answer" },
  ],
  ms: 840,
  ...over,
});
const okFetch = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("guide client", () => {
  it("persists the conversation in sessionStorage and survives corrupt data", () => {
    saveState({ open: true, turns: [{ role: "visitor", text: "hi", page: "/" }] });
    expect(loadState()).toEqual({ open: true, turns: [{ role: "visitor", text: "hi", page: "/" }] });
    sessionStorage.setItem("guide:v1", "{not json");
    expect(loadState()).toEqual({ open: false, turns: [] });
  });

  it("sends the last six turns, without errors, as history", () => {
    const turns: Turn[] = Array.from({ length: 9 }, (_, i) => ({ role: i % 2 ? "guide" : "visitor", text: `t${i}`, page: "/" }));
    turns.push({ role: "guide", text: "offline", page: "/", kind: "error" });
    expect(historyFor(turns).map((t) => t.text)).toEqual(["t3", "t4", "t5", "t6", "t7", "t8"]);
  });

  it("offers no more tools than the service accepts, keeping the figures nearest the reader", () => {
    const service = readFileSync("../guide/guide_service/app.py", "utf8");
    expect(service).toContain(`tools: Annotated[list[Tool], Field(max_length=${MAX_TOOLS})]`);
    const figures = Array.from({ length: MAX_TOOLS + 5 }, (_, i) => `X${i}`);
    const middle = window.innerHeight / 2;
    // Stacked down the page, with the reader looking at the last one.
    const nodes = figures.map((id, i) => {
      const top = middle - 50 - (figures.length - 1 - i) * 600;
      const el = Object.assign(document.createElement("figure"), { id });
      el.getBoundingClientRect = () => ({ top, bottom: top + 500 }) as DOMRect;
      return document.body.appendChild(el);
    });
    const offs = figures.map((figure, i) => registerFigureTool({ figure, name: `tool_${i}`, description: "d", parameters: {}, run: () => "ok" }));
    const offered = toolsToOffer().map((t) => t.figure);
    expect(offered).toHaveLength(MAX_TOOLS);
    expect(offered[0]).toBe(figures.at(-1));
    expect(offered).not.toContain("X0");
    offs.forEach((off) => off());
    nodes.forEach((n) => n.remove());
  });

  it("posts the page's figure tools with the question", async () => {
    const off = registerFigureTool({ figure: "F9", name: "set_months_on_book", description: "d", parameters: { n: { type: "integer", description: "m", minimum: 1, maximum: 24 } }, run: () => "ok" });
    const f = okFetch(reply());
    await ask("q", "/figures", [], f as unknown as typeof fetch);
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({ question: "q", page: "/figures", history: [] });
    expect(body.tools[0]).toMatchObject({ name: "set_months_on_book", figure: "F9" });
    expect(body.tools[0].run).toBeUndefined();
    off();
  });

  it("turns 429 and outages into readable errors", async () => {
    await expect(ask("q", "/", [], okFetch({}, 429) as unknown as typeof fetch)).rejects.toThrow(/resting/);
    await expect(ask("q", "/", [], okFetch({}, 404) as unknown as typeof fetch)).rejects.toBeInstanceOf(GuideError);
  });

  it("runs approved tool calls and reports failures instead of throwing", () => {
    const off = registerFigureTool({ figure: "F9", name: "set_months_on_book", description: "d", parameters: { n: { type: "integer", description: "m", minimum: 1, maximum: 24 } }, run: ({ n }) => `At ${n} months.` });
    const runs = runTools([{ name: "set_months_on_book", args: { n: 18 } }, { name: "set_months_on_book", args: { n: 99 } }, { name: "gone", args: {} }]);
    expect(runs.map((r) => r.ok)).toEqual([true, false, false]);
    expect(runs[0].result).toBe("At 18 months.");
    off();
  });

  it("describes trace steps in words", () => {
    expect(describeStep({ step: "retrieve", hits: [], kept: [] })).toBe("found nothing above the score floor");
    expect(describeStep({ step: "retrieve", hits: [], kept: ["page:/guestbook"], pinned: ["page:/guestbook"] })).toBe("the question is about this page, so used page:/guestbook");
    expect(describeStep({ step: "verify", outcome: "decline", declined_by: "unsourced_number", checks: [{ check: "numbers_sourced", ok: false, unsourced: ["300"] }] })).toBe(
      "declined (unsourced number); numbers_sourced failed: 300",
    );
  });
});

describe("warm-up", () => {
  beforeEach(resetWarmUp);

  it("asks the service for its health once per page view and returns the model's name", async () => {
    const f = okFetch({ status: "ok", model_label: "Claude Haiku 5.5" });
    expect(await warmUp(f as unknown as typeof fetch)).toBe("Claude Haiku 5.5");
    expect(await warmUp(f as unknown as typeof fetch)).toBe("Claude Haiku 5.5");
    expect(f).toHaveBeenCalledTimes(1);
    expect(f).toHaveBeenCalledWith("/api/guide/health", expect.anything());
  });

  it("is quiet when the service is down", async () => {
    expect(await warmUp((async () => { throw new TypeError("network"); }) as unknown as typeof fetch)).toBeNull();
    resetWarmUp();
    expect(await warmUp(okFetch({}, 502) as unknown as typeof fetch)).toBeNull();
  });
});

describe("GuidePanel", () => {
  beforeEach(resetWarmUp);

  it("names the model the service says is drafting, and no model when it cannot say", async () => {
    vi.stubGlobal("fetch", okFetch({ status: "ok", model_label: "Some Other Model 2" }));
    render(<GuidePanel onClose={() => {}} />);
    expect(screen.getByText(/A language model drafts/)).toBeInTheDocument();
    await screen.findByText(/Some Other Model 2 drafts; code checks every citation/);
  });

  it("shows chips first, answers with sources and a trace, and remembers the turn", async () => {
    vi.stubGlobal("fetch", okFetch(reply()));
    render(<GuidePanel onClose={() => {}} />);
    const chip = screen.getByRole("button", { name: "How does work ship on this site?" });
    await userEvent.click(chip);
    await screen.findByText("125 of 211 pull requests were merged.");
    expect(screen.getByRole("link", { name: "gastown contributor" })).toHaveAttribute("href", "/evidence#gastown-contributor");
    expect(screen.getByText(/How this answer was made · 840 ms/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "How does work ship on this site?" })).toBeNull();
    expect(loadState().turns).toHaveLength(2);
  });

  it("shows a decline plainly, with no sources", async () => {
    vi.stubGlobal("fetch", okFetch(reply({ kind: "decline", text: "I can't answer that from what's on this site.", citations: [] })));
    render(<GuidePanel onClose={() => {}} />);
    await userEvent.type(screen.getByRole("textbox"), "What is his salary?{Enter}");
    await screen.findByText("I can't answer that from what's on this site.");
    expect(screen.queryByRole("list", { name: "Sources" })).toBeNull();
  });

  it("says when the service is offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("network"); }));
    render(<GuidePanel onClose={() => {}} />);
    await userEvent.type(screen.getByRole("textbox"), "hello{Enter}");
    await waitFor(() => expect(screen.getByText(/offline right now/)).toBeInTheDocument());
  });

  it("says busy, not offline, when the model is out of quota", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
    render(<GuidePanel onClose={() => {}} />);
    await userEvent.type(screen.getByRole("textbox"), "hello{Enter}");
    await waitFor(() => expect(screen.getByText(/busy just now/)).toBeInTheDocument());
    expect(screen.queryByText(/offline right now/)).toBeNull();
  });

  it("closes on Escape and records that it is closed", async () => {
    const onClose = vi.fn();
    render(<GuidePanel onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
    expect(loadState().open).toBe(false);
  });
});
