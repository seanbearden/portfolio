/** A <details> menu stays open until its button is pressed again. This one also closes on a tap elsewhere and on Escape. */
export function bindMobileMenu(menu: HTMLDetailsElement): void {
  document.addEventListener("pointerdown", (e) => {
    if (!menu.contains(e.target as Node)) menu.open = false;
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !menu.open) return;
    menu.open = false;
    menu.querySelector("summary")?.focus();
  });
}
