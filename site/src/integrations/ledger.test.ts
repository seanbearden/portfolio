import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findPrivateLeaks } from "./ledger";

const LEDGER = path.resolve(__dirname, "../../../content/ledger");

describe("findPrivateLeaks", () => {
  const dist = mkdtempSync(path.join(tmpdir(), "dist-"));
  mkdirSync(path.join(dist, "blog"));
  writeFileSync(path.join(dist, "ok.html"), "<p>Nothing to see.</p>");

  it("passes clean output", () => {
    expect(findPrivateLeaks(dist, LEDGER)).toEqual([]);
  });

  it("catches a private claim id, private claim text and an unresolved marker", () => {
    writeFileSync(path.join(dist, "blog", "a.html"), '<a href="/evidence#valmar-investment-portfolio">x</a>');
    writeFileSync(path.join(dist, "b.html"), "<p>{claim:anything}</p>");
    const leaks = findPrivateLeaks(dist, LEDGER);
    expect(leaks).toContain(`blog${path.sep}a.html: valmar-investment-portfolio`);
    expect(leaks).toContain("b.html: unresolved {claim:...} marker");
  });
});
