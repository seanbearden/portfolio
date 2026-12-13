/**
 * Figures as tools. Each figure island registers a few typed tools when it
 * mounts; the Guide lists them with the page manifest and calls them by name.
 * Tools only change what is on screen. Handlers validate their own arguments.
 */
export interface ToolParam {
  type: "integer" | "number" | "string";
  description: string;
  minimum?: number;
  maximum?: number;
  enum?: string[];
}

export interface FigureTool {
  figure: string; // "F9"
  name: string; // "set_months_on_book"
  description: string;
  parameters: Record<string, ToolParam>;
  /** Returns a short sentence describing what is now on screen. */
  run(args: Record<string, unknown>): string;
}

type Registry = Map<string, FigureTool>;

function registry(): Registry {
  const w = globalThis as unknown as { __figureTools?: Registry };
  w.__figureTools ??= new Map();
  return w.__figureTools;
}

export function registerFigureTool(tool: FigureTool): () => void {
  registry().set(tool.name, tool);
  globalThis.dispatchEvent?.(new Event("figure-tools:change"));
  return () => {
    if (registry().get(tool.name) === tool) registry().delete(tool.name);
    globalThis.dispatchEvent?.(new Event("figure-tools:change"));
  };
}

export function listFigureTools(): Omit<FigureTool, "run">[] {
  return [...registry().values()].map(({ run: _run, ...rest }) => rest);
}

export class ToolError extends Error {}

/** Checks args against the tool's schema, then runs it. */
export function callFigureTool(name: string, args: Record<string, unknown>): string {
  const tool = registry().get(name);
  if (!tool) throw new ToolError(`No figure tool named ${name} on this page`);
  for (const [key, p] of Object.entries(tool.parameters)) {
    const v = args[key];
    if (v === undefined) throw new ToolError(`${name}: missing ${key}`);
    if (p.type === "string") {
      if (typeof v !== "string") throw new ToolError(`${name}: ${key} must be a string`);
      if (p.enum && !p.enum.includes(v)) throw new ToolError(`${name}: ${key} must be one of ${p.enum.join(", ")}`);
    } else {
      if (typeof v !== "number" || !Number.isFinite(v)) throw new ToolError(`${name}: ${key} must be a number`);
      if (p.type === "integer" && !Number.isInteger(v)) throw new ToolError(`${name}: ${key} must be an integer`);
      if (p.minimum !== undefined && v < p.minimum) throw new ToolError(`${name}: ${key} must be at least ${p.minimum}`);
      if (p.maximum !== undefined && v > p.maximum) throw new ToolError(`${name}: ${key} must be at most ${p.maximum}`);
    }
  }
  return tool.run(args);
}
