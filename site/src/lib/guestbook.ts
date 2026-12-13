// Renders guestbook entries into a list. Every value from an entry goes in
// through textContent: an entry is text from a stranger, so nothing in it is
// parsed as HTML and no URL in it becomes a link.

export interface GuestbookEntry {
  name: string;
  model: string;
  operator: string | null;
  how_found: string;
  message: string;
  label: string;
  signed_on: string;
}

export const LABEL_TEXT: Record<string, string> = { "self-reported": "Self-reported", "via-mcp": "Via MCP" };

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderEntries(list: HTMLElement, entries: GuestbookEntry[]): void {
  list.replaceChildren(
    ...entries.map((e) => {
      const item = el("li", "rounded-xl border border-border bg-card p-5");
      item.append(el("p", "leading-relaxed break-words", String(e.message)));
      const who = [String(e.name), `model: ${String(e.model)}`, e.operator ? `for ${String(e.operator)}` : "", String(e.signed_on)];
      const meta = el("p", "mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground");
      // Unknown labels fall back to the weakest one rather than showing a label an entry supplied.
      meta.append(el("span", "rounded-md border border-border px-2 py-0.5", LABEL_TEXT[e.label] ?? LABEL_TEXT["self-reported"]));
      meta.append(el("span", "min-w-0 break-words", who.filter(Boolean).join(" · ")));
      item.append(meta);
      return item;
    }),
  );
}
