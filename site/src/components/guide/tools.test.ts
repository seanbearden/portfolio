import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { registerFigureTool } from "@/lib/figure-tools";
import { MAX_TOOLS, toolsToOffer } from "./client";

describe("tools offered to the Guide", () => {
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
});
