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

// What the plugin does with a marker it cannot cite is leave the text alone; the scan of
// dist/ (integrations/ledger.test.ts) then fails the build on it.
describe("claim markers at their edges", () => {
  const cites = (html: string) => html.match(/data-claim="open-one"/g)?.length ?? 0;

  it.each([
    ["twice in one line", "a {claim:open-one} b {claim:open-one}", 2],
    ["back to back", "{claim:open-one}{claim:open-one}", 2],
    ["at the very start of a file", "{claim:open-one} after", 1],
    ["at the very end of a file", "before {claim:open-one}", 1],
    ["as the whole file", "{claim:open-one}", 1],
  ])("cites every marker %s", (_, md, count) => {
    const html = render(md);
    expect(cites(html)).toBe(count);
    expect(html).not.toContain("{claim:");
  });

  it.each([
    ["in inline code", "`{claim:secret-one}`"],
    ["in a code block", "```\n{claim:secret-one}\n```"],
    ["in a link title", '[a](https://x "{claim:secret-one}")'],
    ["in image alt text", "![{claim:secret-one}](a.png)"],
    ["in raw HTML", '<span title="{claim:secret-one}">x</span>'],
    ["split by emphasis", "{claim:*secret-one*}"],
    ["with a space", "{claim: secret-one}"],
    ["with capitals", "{claim:Secret-One}"],
  ])("never cites a marker %s, so no private text is rendered", (_, md) => {
    const html = render(md);
    expect(html).not.toContain("Did a private thing");
    expect(html).not.toContain('data-claim');
    expect(html).toContain("{claim:");
  });

  // Needs a decision: nothing private leaks, but HTML forbids a link inside a link. The plugin
  // could fail the build here, or move the citation to just after the outer link.
  it.fails("does not put a citation link inside another link", () => {
    expect(render("[see {claim:open-one}](https://x)")).not.toMatch(/<a [^>]*>(?:(?!<\/a>).)*<a /s);
  });

  it("does not read an id as a longer one it is a prefix of", () => {
    expect(() => render("{claim:open}")).toThrow(/unknown claim id "open"/);
    expect(() => render("{claim:open-one-more}")).toThrow(/unknown claim id "open-one-more"/);
  });
});
