import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findHomeHidden, findPrivateLeaks } from "./ledger";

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

describe("findPrivateLeaks at its edges", () => {
  const ledgerDir = mkdtempSync(path.join(tmpdir(), "ledger-"));
  const secretText = `Advised "Acme" & Sons on a confidential restructuring, keeping the client's name out of it.`;
  const claim = (id: string, text: string, visibility: string) => ({
    id, claim: text, visibility, period: { start: "2024", end: "present" }, skills: ["a"], strength: "production", evidence: ["li"],
  });
  // JSON is YAML, which saves quoting by hand.
  writeFileSync(
    path.join(ledgerDir, "work.yaml"),
    JSON.stringify({ version: 1, claims: [claim("deal", secretText, "private"), claim("deal-public", "Did a public thing.", "public")] }),
  );

  const scan = (content: string, file = "page.html") => {
    const dist = mkdtempSync(path.join(tmpdir(), "dist-"));
    writeFileSync(path.join(dist, file), content);
    return findPrivateLeaks(dist, ledgerDir);
  };
  const marker = "unresolved {claim:...} marker";

  it.each([
    ["in a code block", "<pre><code>{claim:deal-public}</code></pre>"],
    ["inside an attribute", '<span title="{claim:deal-public}">x</span>'],
    ["percent-encoded in a link", '<a href="%7Bclaim:deal-public%7D">x</a>'],
    ["written as entities", "&#123;claim&#58;deal-public&#x7d;"],
    ["split by an element", "{<em></em>claim:<b>deal-public</b>}"],
    ["split inside the word", "{cl<em>aim</em>:deal-public}"],
    ["split by a React comment", "{claim<!-- -->:deal-public}"],
    ["spaced", "{ claim : deal-public }"],
    ["capitalised", "{Claim:Deal-Public}"],
    ["at the very start and end of a file", "{claim:deal-public}"],
    ["with no id", "{claim:}"],
  ])("fails on a marker %s", (_, html) => {
    expect(scan(html)).toEqual([`page.html: ${marker}`]);
  });

  it.each(["a.txt", "a.xml", "a.json", "a.svg", "a.css", "a.webmanifest", "a.md", "a.js", "a.mjs"])("searches %s", (file) => {
    expect(scan('"{claim:deal-public}" "/evidence#deal"', file)).toEqual([`${file}: deal`, `${file}: ${marker}`]);
  });

  it("does not take a script's object for a marker", () => {
    expect(scan("const a={claim:e},b={claim:`deal-public`};", "a.js")).toEqual([]);
  });

  it.each([
    ["a link", '<a href="/evidence#deal">x</a>'],
    ["a data attribute", "<a data-claim='deal'>x</a>"],
    ["a corpus passage id", "claim:deal"],
    ["a minified script string", "cite(`deal`)"],
  ])("fails on the private id in %s", (_, html) => {
    expect(scan(html)).toEqual(["page.html: deal"]);
  });

  it("does not mistake a longer public id for the private id it starts with", () => {
    expect(scan('<a href="/evidence#deal-public" data-claim="deal-public">claim:deal-public</a>')).toEqual([]);
  });

  it.each([
    ["as written", secretText],
    ["HTML-escaped", "Advised &quot;Acme&quot; &amp; Sons on a confidential restructuring"],
    ["JSON-escaped", JSON.stringify({ text: secretText })],
    ["with curly quotes", "Advised \u201cAcme\u201d & Sons on a confidential restructuring"],
    ["split by markup", "Advised <em>\"Acme\"</em> & <a title='a > b'>Sons</a> on a confidential restructuring"],
    ["over two lines", 'Advised "Acme" &\n  Sons on a<br>confidential restructuring'],
    ["in capitals", secretText.toUpperCase()],
  ])("fails on the private sentence %s", (_, html) => {
    expect(scan(html)).toEqual(["page.html: deal"]);
  });

  // Needs a decision: only the first 40 characters are searched for. Matching every window of
  // the sentence would also fail builds over phrases a private claim shares with public copy.
  it.fails("fails on the private sentence quoted from its middle", () => {
    expect(scan("keeping the client's name out of it.")).toEqual(["page.html: deal"]);
  });
});

describe("findHomeHidden", () => {
  it("takes a claim by its whole id, not by the start of a longer one", () => {
    expect(findHomeHidden('<a href="/evidence#deal-public">x</a>', LEDGER, ["deal"])).toEqual([]);
    expect(findHomeHidden('<a href="/evidence#deal">x</a>', LEDGER, ["deal"])).toEqual(["deal"]);
  });
});
