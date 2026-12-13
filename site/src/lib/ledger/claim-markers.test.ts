import { markdownToHtml } from "satteri";
import { describe, expect, it } from "vitest";
import { buildLedger } from "./index";
import { claimMarkers } from "./claim-markers";

const l = buildLedger([
  { name: "sources.yaml", data: { version: 1, sources: { li: { kind: "linkedin", title: "LinkedIn", ref: "https://x", retrieved: "2026-12-01" } } } },
  {
    name: "work.yaml",
    data: {
      version: 1,
      claims: [
        { id: "open-one", claim: "Did a public thing.", period: { start: "2024", end: "present" }, skills: ["a"], strength: "production", visibility: "public", evidence: ["li"] },
        { id: "secret-one", claim: "Did a private thing.", period: { start: "2024", end: "present" }, skills: ["a"], strength: "production", visibility: "private", evidence: ["li"] },
      ],
    },
  },
]);

const render = (md: string) => markdownToHtml(md, { mdastPlugins: [claimMarkers(() => l)] }).html;

describe("claim markers", () => {
  it("turns {claim:id} into a citation link to /evidence", () => {
    const html = render("We shipped it. {claim:open-one}");
    expect(html).toContain('href="/evidence#open-one"');
    expect(html).toContain('class="claim-cite"');
    expect(html).toContain('title="Did a public thing."');
    expect(html).not.toContain("{claim:");
  });

  it("leaves text without markers alone", () => {
    expect(render("Plain text.").trim()).toBe("<p>Plain text.</p>");
  });

  it("fails on an unknown id", () => {
    expect(() => render("x {claim:nope}")).toThrow(/unknown claim id "nope"/);
  });

  it("fails on a private claim", () => {
    expect(() => render("x {claim:secret-one}")).toThrow(/private/);
  });
});
