import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerFigureTool } from "@/lib/figure-tools";
import { ask, GuideError, historyFor, loadState, pageFor, resetWarmUp, runTools, saveState, warmUp, type Turn } from "./client";
import { describeStep, GuidePanel } from "./GuidePanel";
import { startLauncher } from "./launcher";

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

  it("sends a page address the service accepts, even from a mistyped URL", () => {
    expect(pageFor("/blog/officially-dr-bearden")).toBe("/blog/officially-dr-bearden");
    expect(pageFor("/")).toBe("/");
    expect(pageFor("/nope%20x")).toBe("/404");
    expect(pageFor(`/${"a".repeat(300)}`)).toBe("/404");
  });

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

  /** A fetch whose answer to the question arrives when the test says so. */
  function slowFetch() {
    const waiting: ((body: unknown) => void)[] = [];
    const f = vi.fn((url: string) =>
      url.endsWith("/health")
        ? Promise.resolve(new Response("{}"))
        : new Promise<Response>((done) => waiting.push((body) => done(new Response(JSON.stringify(body))))),
    );
    vi.stubGlobal("fetch", f);
    return (body: unknown) => act(async () => { waiting.shift()!(body); await new Promise((r) => setTimeout(r)); });
  }

  it("drops an answer that arrives after Clear, and can be asked again at once", async () => {
    const answer = slowFetch();
    render(<GuidePanel onClose={() => {}} />);
    await userEvent.type(screen.getByRole("textbox"), "first{Enter}");
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("Checking the evidence…")).toBeNull();
    await userEvent.type(screen.getByRole("textbox"), "second{Enter}");
    await answer(reply({ text: "Answer to the first." }));
    expect(screen.queryByText("Answer to the first.")).toBeNull();
    expect(screen.getByText("Checking the evidence…")).toBeInTheDocument();
    await answer(reply({ text: "Answer to the second." }));
    expect(loadState().turns.map((t) => t.text)).toEqual(["second", "Answer to the second."]);
  });

  it("keeps an answer that arrives after the panel was closed, and leaves the page alone", async () => {
    const run = vi.fn(() => "moved");
    const off = registerFigureTool({ figure: "F9", name: "set_months_on_book", description: "d", parameters: {}, run });
    const answer = slowFetch();
    const { unmount } = render(<GuidePanel onClose={() => unmount()} />);
    await userEvent.type(screen.getByRole("textbox"), "hello{Enter}");
    await userEvent.click(screen.getByRole("button", { name: "Close the Guide" }));
    await answer(reply({ tool_calls: [{ name: "set_months_on_book", args: {} }] }));
    expect(run).not.toHaveBeenCalled();
    expect(loadState()).toMatchObject({ open: false, turns: [{ text: "hello" }, { text: "125 of 211 pull requests were merged." }] });
    off();
  });

  it("shows a late answer in a panel that was closed and opened again", async () => {
    const answer = slowFetch();
    const first = render(<GuidePanel onClose={() => first.unmount()} />);
    await userEvent.type(screen.getByRole("textbox"), "hello{Enter}");
    await userEvent.click(screen.getByRole("button", { name: "Close the Guide" }));
    render(<GuidePanel onClose={() => {}} />);
    await answer(reply());
    expect(screen.getByText("125 of 211 pull requests were merged.")).toBeInTheDocument();
    expect(loadState().open).toBe(true);
  });

  it("takes the cursor when the reader opens it, not when it is restored on the next page", () => {
    vi.stubGlobal("fetch", okFetch({}));
    render(<GuidePanel onClose={() => {}} takeFocus={false} />);
    expect(screen.getByRole("textbox")).not.toHaveFocus();
    cleanup();
    render(<GuidePanel onClose={() => {}} />);
    expect(screen.getByRole("textbox")).toHaveFocus();
  });
});

describe("the Guide's button", () => {
  beforeEach(() => {
    resetWarmUp();
    vi.stubGlobal("fetch", okFetch({}));
    document.body.innerHTML = '<a href="#guide">Ask</a><div id="host"></div><button id="open">Ask the Guide</button>';
  });
  afterEach(() => { document.body.innerHTML = ""; });
  const parts = () => ({ host: document.getElementById("host")!, btn: document.getElementById("open") as HTMLButtonElement });

  it("comes back, and says what to do, when the panel cannot be loaded", async () => {
    // A tab left open over a release asks for a file that no longer exists.
    const { host, btn } = parts();
    startLauncher(host, btn, () => Promise.reject(new TypeError("Failed to fetch dynamically imported module")));
    btn.click();
    await waitFor(() => expect(host).toHaveTextContent(/Reload the page/));
    expect(btn.hidden).toBe(false);
    expect(btn).toHaveAttribute("aria-expanded", "false");
  });

  it("opens one panel however often it is pressed while loading", async () => {
    const { host, btn } = parts();
    const mount = vi.fn(() => () => {});
    startLauncher(host, btn, async () => ({ mount }));
    const link = document.querySelector("a")!;
    link.click();
    link.click();
    btn.click();
    await waitFor(() => expect(mount).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r));
    expect(mount).toHaveBeenCalledTimes(1);
    expect(btn.hidden).toBe(true);
  });
});
