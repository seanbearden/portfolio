import { afterEach, describe, expect, it } from "vitest";
import { callFigureTool, listFigureTools, registerFigureTool, ToolError } from "./figure-tools";

let off: (() => void) | undefined;
afterEach(() => off?.());

const register = () => {
  let months = 0;
  off = registerFigureTool({
    figure: "F9",
    name: "set_months_on_book",
    description: "Scrub",
    parameters: { n: { type: "integer", description: "months", minimum: 1, maximum: 24 } },
    run: ({ n }) => {
      months = n as number;
      return `now at ${months}`;
    },
  });
};

describe("figure tools", () => {
  it("lists registered tools without their handlers", () => {
    register();
    expect(listFigureTools()).toEqual([expect.objectContaining({ name: "set_months_on_book", figure: "F9" })]);
    expect("run" in listFigureTools()[0]).toBe(false);
  });

  it("validates arguments before running", () => {
    register();
    expect(callFigureTool("set_months_on_book", { n: 6 })).toBe("now at 6");
    expect(() => callFigureTool("set_months_on_book", { n: 0 })).toThrow(ToolError);
    expect(() => callFigureTool("set_months_on_book", { n: 2.5 })).toThrow(/integer/);
    expect(() => callFigureTool("set_months_on_book", {})).toThrow(/missing n/);
    expect(() => callFigureTool("delete_everything", {})).toThrow(/No figure tool/);
  });

  it("unregisters on unmount", () => {
    register();
    off!();
    off = undefined;
    expect(listFigureTools()).toEqual([]);
  });
});
