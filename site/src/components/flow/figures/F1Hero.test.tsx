// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { F1Hero } from "./F1Hero";

afterEach(() => vi.restoreAllMocks());

describe("F1Hero", () => {
  it("mounts with no props and describes the real data", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    // jsdom has no layout; give the stage a size so the figure lays itself out.
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 1100, height: 400, x: 0, y: 0, top: 0, left: 0, right: 1100, bottom: 400, toJSON: () => ({}) });
    render(<F1Hero />);
    const fig = screen.getByRole("figure", { name: /How work ships here/ });
    expect(fig).toHaveAccessibleDescription(/pull requests opened on this site's repository/);
    expect(fig).toHaveAccessibleDescription(/Totals: \d+ released, \d+ caught by guardrails/);
    expect(screen.getByText("Sean approves")).toBeInTheDocument();
  });
});
