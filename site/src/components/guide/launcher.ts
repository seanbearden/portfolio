import { loadState, warmUp } from "./client";

export interface PanelModule {
  mount(host: HTMLElement, onClose: () => void, takeFocus: boolean): () => void;
}

/** Wires the Guide's button and every link to #guide. `load` fetches the panel, which most visits never need. */
export function startLauncher(host: HTMLElement, btn: HTMLButtonElement, load: () => Promise<PanelModule>): void {
  let open = false;

  function shut(): void {
    open = false;
    btn.hidden = false;
    btn.setAttribute("aria-expanded", "false");
  }

  async function show(takeFocus: boolean): Promise<void> {
    if (open) return;
    open = true; // before the wait: a second press must not mount a second panel
    btn.hidden = true;
    btn.setAttribute("aria-expanded", "true");
    host.replaceChildren();
    try {
      const { mount } = await load();
      mount(host, () => {
        shut();
        btn.focus();
      }, takeFocus);
    } catch {
      // Offline, or a tab older than the last release, whose files are gone from the server.
      shut();
      const note = document.createElement("p");
      note.className = "guide-load-error";
      note.setAttribute("role", "status");
      note.textContent = "The Guide did not load. Reload the page and try again.";
      host.replaceChildren(note);
    }
  }

  btn.addEventListener("click", () => void show(true));
  // A link to #guide opens the panel, on this page or arriving from another site.
  document.addEventListener("click", (e) => {
    if (!(e.target as Element).closest?.('a[href="#guide"]')) return;
    e.preventDefault();
    void show(true);
  });
  // Reaching for the button is the earliest sign a question is coming: wake the service now.
  // Not on page load, which would keep an instance running for every visitor and crawler.
  for (const ev of ["pointerenter", "focus", "touchstart"]) btn.addEventListener(ev, () => void warmUp(), { once: true, passive: true });
  // Restored from the previous page, the panel leaves the cursor where a new page puts it.
  if (location.hash === "#guide") void show(true);
  else if (loadState().open) void show(false);
}
