// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { RESUME_URL } from "./content";

// Guards for the resume content (About page, home.json, and the PDF built from it).
const root = path.resolve(__dirname, "../../..");
const homeJson = fs.readFileSync(path.join(root, "content/home.json"), "utf8");

describe("resume content", () => {
  it("serves a resume PDF that exists in frontend/public", () => {
    expect(fs.existsSync(path.join(root, "frontend/public", RESUME_URL))).toBe(true);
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
