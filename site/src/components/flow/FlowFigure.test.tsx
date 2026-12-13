// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FlowFigure, type FlowHandle } from "./FlowFigure";
import type { FlowSpec } from "./types";

const spec: FlowSpec = {
  id: "t",
  nodes: [
    { id: "a", label: "Start here", detail: "first", col: 0 },
    { id: "g", label: "Gate", col: 1, capacity: 1 },
    { id: "s", label: "Done", col: 2, sink: true },
  ],
  edges: [
    { from: "a", to: "g" },
    { from: "g", to: "s" },
  ],
  items: [
    { id: "7", label: "First change", route: ["a", "g", "s"], steps: ["asked", "approved", "shipped"], outcome: "done", facts: { who: "Claude Code" } },
    { id: "8", label: "Second change", route: ["a", "g", "s"], outcome: "done", facts: { who: "Jules" } },
  ],
};

const totals = [{ key: "done", label: "shipped", tone: "ok" as const, count: (t: { restAt: Map<string, number> }) => t.restAt.get("s") ?? 0 }];

/** Makes the next IntersectionObserver report "visible" as soon as it observes. */
function visibleOnObserve() {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      cb: (e: { isIntersecting: boolean }[]) => void;
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
        this.cb = cb;
      }
      observe() {
        this.cb([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
}

function setReducedMotion(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: on && q.includes("reduced-motion"),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

beforeEach(() => {
  // jsdom has no canvas; the component must cope with a null 2D context.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 900, height: 400, x: 0, y: 0, top: 0, left: 0, right: 900, bottom: 400, toJSON: () => ({}) });
});
const SetupIntersectionObserver = globalThis.IntersectionObserver;
afterEach(() => {
  vi.restoreAllMocks();
  vi.stubGlobal("IntersectionObserver", SetupIntersectionObserver);
});

describe("FlowFigure", () => {
  it("renders labels as HTML, a hidden canvas and a text summary", () => {
    setReducedMotion(true);
    render(<FlowFigure spec={spec} title="How work ships" summary="Two changes flow to done." caption={<p>cap</p>} totals={totals} />);
    expect(screen.getByRole("figure", { name: /How work ships/ })).toHaveAccessibleDescription(/Two changes flow to done\. Totals: 2 shipped\./);
    expect(screen.getByText("Start here")).toBeInTheDocument();
    expect(document.querySelector("canvas")).toHaveAttribute("aria-hidden", "true");
  });

  it("does not autoplay under reduced motion and offers Play", () => {
    setReducedMotion(true);
    visibleOnObserve();
    render(<FlowFigure spec={spec} title="F" summary="s" caption={null} />);
    expect(screen.getByRole("button", { name: "Play" })).toHaveAttribute("aria-pressed", "false");
  });

  it("autoplays once it scrolls into view", () => {
    setReducedMotion(false);
    visibleOnObserve();
    render(<FlowFigure spec={spec} title="F" summary="s" caption={null} />);
    expect(screen.getByRole("button", { name: "Pause" })).toHaveAttribute("aria-pressed", "true");
  });

  it("has a keyboard-reachable timeline and a data table whose Show buttons announce the item", async () => {
    setReducedMotion(true);
    const user = userEvent.setup();
    render(<FlowFigure spec={spec} title="F" summary="s" caption={null} columns={[{ key: "who", label: "Implemented by" }]} />);
    expect(screen.getByRole("slider", { name: "Timeline" })).toBeInTheDocument();
    await user.click(screen.getByText(/Every item in this figure \(2\)/));
    expect(screen.getByRole("columnheader", { name: "Implemented by" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show #7 on the figure" }));
    expect(screen.getByText("#7 First change: shipped")).toBeInTheDocument();
  });

  it("exposes Guide tools through a ref", () => {
    setReducedMotion(true);
    const ref = createRef<FlowHandle>();
    render(<FlowFigure ref={ref} spec={spec} title="F" summary="s" caption={null} />);
    let said: string | null = null;
    act(() => {
      said = ref.current!.explainItem("7");
    });
    expect(said).toBe("#7 First change: shipped");
    expect(ref.current!.explainItem("nope")).toBeNull();
    act(() => ref.current!.followItem("8"));
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    act(() => ref.current!.injectItem({ id: "9", label: "Injected", route: ["a", "g", "s"], outcome: "done" }));
    act(() => {
      said = ref.current!.explainItem("9");
    });
    expect(said).toMatch(/^#9 Injected/);
  });

  it("forces a theme when asked", () => {
    setReducedMotion(true);
    render(<FlowFigure spec={spec} title="F" summary="s" caption={null} theme="dark" />);
    expect(screen.getByRole("figure")).toHaveAttribute("data-theme", "dark");
  });
});
