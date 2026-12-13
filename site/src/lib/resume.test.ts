import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("resume PDF", () => {
  it("site/ serves the same PDF the build script writes for frontend/", () => {
    const root = path.resolve(__dirname, "../../..");
    const built = readFileSync(path.join(root, "frontend/public/resume/Sean_Bearden_Resume.pdf"));
    const served = readFileSync(path.join(root, "site/public/resume/Sean_Bearden_Resume.pdf"));
    expect(served.equals(built), "copy frontend/public/resume/Sean_Bearden_Resume.pdf to site/public/resume/").toBe(true);
  });
});
