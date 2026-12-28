import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindMobileMenu } from "./mobile-menu";
import { applyThemePref, followSystemTheme } from "./theme";

describe("the phone menu", () => {
  let menu: HTMLDetailsElement;
  beforeEach(() => {
    document.body.innerHTML = '<details><summary tabindex="0">Menu</summary><a href="#x">About</a></details><p>Page</p>';
    menu = document.querySelector("details")!;
    bindMobileMenu(menu);
    menu.open = true;
  });

  it("closes when the reader taps the page", () => {
    menu.querySelector("a")!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(menu.open).toBe(true);
    document.querySelector("p")!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(menu.open).toBe(false);
  });

  it("closes on Escape and gives the focus back to its button", () => {
    menu.querySelector("a")!.focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(menu.open).toBe(false);
    expect(document.activeElement).toBe(menu.querySelector("summary"));
  });
});

describe("the System theme", () => {
  afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

  it("follows the device when it turns dark in the evening, unless the reader chose a theme", () => {
    let night = false;
    let change = () => {};
    vi.stubGlobal("matchMedia", () => ({ get matches() { return night; }, addEventListener: (_: string, f: () => void) => { change = f; } }));
    const dark = () => document.documentElement.classList.contains("dark");
    applyThemePref("system");
    followSystemTheme();
    night = true;
    change();
    expect(dark()).toBe(true);
    applyThemePref("light");
    change();
    expect(dark()).toBe(false);
  });
});
