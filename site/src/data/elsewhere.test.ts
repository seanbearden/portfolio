import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ELSEWHERE } from "./elsewhere";

const ledger = (f: string) => readFileSync(resolve(process.cwd(), "../content/ledger", f), "utf8");

describe("writing published elsewhere", () => {
  it("links out over https and is dated", () => {
    for (const item of ELSEWHERE) {
      expect(item.url).toMatch(/^https:\/\//);
      expect(item.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("names a ledger claim that exists, and the ledger cites the same link", () => {
    const claims = ledger("ai-engineering.yaml");
    const sources = ledger("sources.yaml");
    for (const item of ELSEWHERE) {
      if (item.claim) expect(claims).toContain(`id: ${item.claim}`);
      expect(sources).toContain(`ref: ${item.url}`);
    }
  });

  it("carries no figures: the article's numbers are anecdotes", () => {
    for (const item of ELSEWHERE) expect(item.blurb).not.toMatch(/\d/);
  });
});
