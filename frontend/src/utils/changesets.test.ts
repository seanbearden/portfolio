// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import matter from "gray-matter";

// The workspace has one package, "portfolio" (root package.json). A changeset
// naming any other package (e.g. "frontend", from running `npx changeset`
// inside frontend/) makes changesets/action fail and blocks every release.
const dir = path.resolve(__dirname, "../../../.changeset");
const rootName = JSON.parse(fs.readFileSync(path.resolve(dir, "../package.json"), "utf8")).name;
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md") && f !== "README.md");

describe("changesets", () => {
  it.each(files)("%s only bumps the root package", (file) => {
    const { data } = matter(fs.readFileSync(path.join(dir, file), "utf8"));
    expect(Object.keys(data)).toEqual([rootName]);
  });
});
