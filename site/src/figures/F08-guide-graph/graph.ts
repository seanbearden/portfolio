import raw from "../../../../content/data/guide-graph.json";

export type NodeId = "__start__" | "retrieve" | "draft" | "verify" | "nothing_found" | "__end__";
export interface Sample { key: string; label: string; question: string; path: NodeId[]; drafted: string | null; kept: string[]; outcome: string; declined_by: string | null }

export const graph = raw as { source: string; nodes: NodeId[]; edges: { from: NodeId; to: NodeId; conditional: boolean }[]; samples: Sample[] };

/** What each node of guide/guide_service/graph.py does. Every node of the exported graph needs an entry (tested). */
export const NODES: Record<NodeId, { label: string; kind: string; about: string }> = {
  __start__: { label: "Question", kind: "input", about: "The reader's question, the page they are on, and what that page's figures can do." },
  retrieve: { label: "Retrieve", kind: "code", about: "Ranks passages from this site's public pages against the question. No model runs here. If nothing scores high enough, the question goes to Nothing found." },
  draft: { label: "Draft", kind: "model", about: "The one step where a language model runs. It sees only the retrieved passages, and must name the ones it used." },
  verify: { label: "Verify", kind: "code", about: "Plain code reads the draft. No citation to a retrieved passage, or a number that is not in a cited passage, and the draft is thrown away and the Guide declines." },
  nothing_found: { label: "Nothing found", kind: "code", about: "Declines without calling a model, because there is nothing on the site to answer from." },
  __end__: { label: "Reply", kind: "output", about: "Either an answer with its citations or a plain decline. Both come with a trace of the steps taken." },
};

export const fullPath = (s: Sample): NodeId[] => ["__start__", ...s.path, "__end__"];

const WHY: Record<string, string> = {
  no_passages: "nothing on the site matched",
  unsourced_number: "it contains a number that no cited passage holds",
  no_citation: "it cites nothing",
  model: "the model itself declined",
};

/** One sentence on what this sample does at step i. */
export function narrate(s: Sample, i: number): string {
  switch (fullPath(s)[i]) {
    case "__start__": return `The question: "${s.question}"`;
    case "retrieve": return s.kept.length ? `Retrieve keeps ${s.kept.length} passage${s.kept.length === 1 ? "" : "s"}: ${s.kept.map((k) => k.replace("figure:", "figure ")).join(", ")}.` : "Retrieve finds no passage that matches.";
    case "draft": return `The model drafts: "${s.drafted}"`;
    case "verify": return s.outcome === "answer" ? "Verify finds a citation and no unsourced number, so the draft passes." : `Verify rejects the draft: ${WHY[s.declined_by ?? "model"]}.`;
    case "nothing_found": return "No model is called. There is nothing to answer from.";
    default: return s.outcome === "answer" ? "The reader gets the answer with its citation." : "The reader gets a plain decline, not a guess.";
  }
}
