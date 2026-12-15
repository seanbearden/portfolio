// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Guards for the resume content (About page, home.json, and the PDF built from it).
const root = path.resolve(__dirname, "../../..");
const homeJson = readFileSync(path.join(root, "content/home.json"), "utf8");
// Same path as RESUME_URL in ./content (not imported: that module needs Astro's runtime).
const RESUME_URL = "/resume/Sean_Bearden_Resume.pdf";

describe("resume", () => {
  it("serves the PDF that scripts/resume/build_resume.mjs writes", () => {
    expect(readFileSync(path.join(root, "site/src/lib/content.ts"), "utf8")).toContain(`RESUME_URL = "${RESUME_URL}"`);
    expect(readFileSync(path.join(root, "scripts/resume/build_resume.mjs"), "utf8")).toContain(`site/public${RESUME_URL}`);
    expect(existsSync(path.join(root, "site/public", RESUME_URL))).toBe(true);
  });

  // Sean decided (Dec 2026) these stay off the site: a defunct consultancy,
  // the Valmar investment-portfolio work, and the futures-trader consult.
  it.each(["Bearden Data Solutions", "Morgan Stanley", "investment portfolio", "futures"])(
    "home.json does not mention %s",
    (term) => {
      expect(homeJson.toLowerCase()).not.toContain(term.toLowerCase());
    },
  );
});
