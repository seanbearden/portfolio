// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

// The workspace has one package, "portfolio" (root package.json). A changeset
// naming any other package (e.g. "site", from running `npx changeset` inside
// site/) makes changesets/action fail and blocks every release.
const dir = path.resolve(__dirname, "../../../.changeset");
const rootName = JSON.parse(fs.readFileSync(path.resolve(dir, "../package.json"), "utf8")).name;
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md") && f !== "README.md");

function packages(file: string): string[] {
  const text = fs.readFileSync(path.join(dir, file), "utf8");
  const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
  if (front === undefined) return ["(no front matter)"];
  return Object.keys((parse(front) as Record<string, string> | null) ?? {});
}

describe("changesets", () => {
  // One test, not it.each: the release PR consumes every changeset, and an
  // empty it.each leaves a suite with no tests, which vitest fails.
  it("only bump the root package", () => {
    expect(files.filter((file) => packages(file).join() !== rootName)).toEqual([]);
  });
});
