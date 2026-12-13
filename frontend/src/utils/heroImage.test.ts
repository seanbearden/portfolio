// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import home from "../../../content/home.json";

// v0.4.0 shipped a hero pointing at files that were never uploaded. A
// site-local hero image (leading slash) must exist in frontend/public/.
describe("hero image", () => {
  it("exists when served from the site itself", () => {
    const illustration = (home.hero as { illustration?: string }).illustration;
    if (!illustration?.startsWith("/")) return;
    expect(fs.existsSync(path.resolve(__dirname, "../../public", illustration.slice(1)))).toBe(true);
  });
});
