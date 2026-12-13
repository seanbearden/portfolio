import { defineMdastPlugin } from "satteri";
import { citable, type Ledger, ledger as loadLedger } from "./index";

/**
 * `{claim:some-id}` in Markdown becomes a small citation link to the claim on
 * /evidence. An unknown or private id fails the build.
 */
export const CLAIM_MARKER = /\{claim:([a-z0-9]+(?:-[a-z0-9]+)*)\}/g;

export function claimMarkers(getLedger: () => Ledger = () => loadLedger()) {
  return defineMdastPlugin({
    name: "evidence-ledger-claims",
    text(node, ctx) {
      if (!node.value.includes("{claim:")) return;
      const l = getLedger();
      const children: unknown[] = [];
      let last = 0;
      for (const m of node.value.matchAll(CLAIM_MARKER)) {
        const c = citable(m[1], l);
        const before = node.value.slice(last, m.index).replace(/\s+$/, "");
        if (before) children.push({ type: "text", value: before });
        children.push({
          type: "link",
          url: `/evidence#${c.id}`,
          title: c.claim,
          data: { hProperties: { className: ["claim-cite"], "data-claim": c.id } },
          children: [{ type: "text", value: "source" }],
        });
        last = (m.index ?? 0) + m[0].length;
      }
      const after = node.value.slice(last);
      if (after) children.push({ type: "text", value: after });
      // A parent custom node renders as <span> around the pieces.
      ctx.replaceNode(node, { type: "claimText", data: { hName: "span" }, children } as never);
    },
  });
}
