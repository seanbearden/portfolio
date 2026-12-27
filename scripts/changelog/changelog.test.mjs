// node --test scripts/changelog/*.test.mjs   (after npm ci in the repo root; no network, no model)
import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { parse } from "yaml";
import {
  BRANCH, checkReply, cleanBody, nextVersion, parseChangeset, parseConfig, parsePulls, planFiles, pullBody, renderChangeset, requestText,
} from "./lib.mjs";

const read = (file) => fs.readFileSync(new URL(file, import.meta.url), "utf8");
// Six real pull requests of this repository, two of them release pull requests.
const fixture = JSON.parse(read("fixtures/merged-pulls.json"));
const shas = fixture.map((p) => p.merge_commit_sha);
const numbers = (pulls) => pulls.map((p) => p.number);

describe("parsePulls", () => {
  it("keeps merged work, oldest first, without release pull requests", () => {
    assert.deepEqual(numbers(parsePulls(fixture, shas)), [357, 364, 372, 374]);
  });
  it("keeps only what is on main since the tag", () => {
    const since = fixture.filter((p) => p.number >= 374).map((p) => p.merge_commit_sha);
    assert.deepEqual(numbers(parsePulls(fixture, since)), [374]);
  });
  it("skips pull requests that were closed without a merge", () => {
    const closed = fixture.map((p) => (p.number === 374 ? { ...p, merged_at: null } : p));
    assert.deepEqual(numbers(parsePulls(closed, shas)), [357, 364, 372]);
  });
  it("skips what an earlier weekly draft covered, and the draft itself", () => {
    const weekly = { ...fixture[0], number: 380, head: { ref: BRANCH }, merge_commit_sha: "w", body: "text\n<!-- covers: 357, 372 -->\n" };
    assert.deepEqual(numbers(parsePulls([...fixture, weekly], [...shas, "w"])), [364, 374]);
    const other = { ...weekly, head: { ref: "someone/else" } };
    assert.deepEqual(numbers(parsePulls([...fixture, other], [...shas, "w"])), [357, 364, 372, 374, 380]);
  });
  it("keeps title, labels and body, without hidden comments or chat links", () => {
    const labeled = fixture.map((p) => (p.number === 374 ? { ...p, labels: [{ name: "content" }] } : p));
    const pull = parsePulls(labeled, shas).at(-1);
    assert.equal(pull.title, "add a prison college tracker and release calculator page");
    assert.deepEqual(pull.labels, ["content"]);
    assert.match(pull.body, /^## Summary\n\n- Adds `\/prison-colleges`/);
    assert.doesNotMatch(pull.body, /<!--|claude\.ai|claude\.com/);
  });
  it("leaves no hidden comment behind, nested or never closed", () => {
    assert.equal(cleanBody("a <!<!-- x -->-- hidden --> b"), "a  b");
    assert.equal(cleanBody("shown\n<!-- hidden to the end"), "shown");
  });
  it("copes with an empty body and cuts a very long one", () => {
    assert.equal(cleanBody(null), "");
    assert.match(cleanBody("x".repeat(20000)), /^x{8000}\n\[cut here\]$/);
  });
});

const pulls = parsePulls(fixture, shas);
const old = [
  { file: "calm-fox.md", bump: "minor", pr: 374, text: "New page, College in prison." },
  { file: "red-owl.md", bump: "patch", pr: 372, text: "Security update." },
];
const good = {
  entries: [
    { pr: 374, changeset: "calm-fox.md", bump: "patch", text: "New page, College in prison." },
    { pr: 372, changeset: "red-owl.md", bump: "patch", text: "Security update to the build tools." },
    { pr: 357, changeset: "", bump: "patch", text: "The guestbook holds more entries for review." },
    { pr: 357, changeset: "", bump: "minor", text: "The Guide declines instead of failing." },
  ],
  left_out: [{ pr: 364, reason: "A button on GitHub, not on the site." }],
};

describe("checkReply", () => {
  const problems = (change) => {
    const reply = structuredClone(good);
    change(reply);
    return checkReply(reply, pulls, old).join(" ");
  };
  it("accepts a complete reply", () => assert.equal(problems(() => {}), ""));
  it("needs every pull request exactly once", () => {
    assert.match(problems((r) => r.left_out.pop()), /#364 is missing/);
    assert.match(problems((r) => r.left_out.push({ pr: 372, reason: "x" })), /#372 is both/);
    assert.match(problems((r) => r.left_out.push({ pr: 9, reason: "x" })), /#9 is not in the list/);
  });
  it("never drops, doubles or moves an author's changeset", () => {
    assert.match(problems((r) => (r.entries[1].changeset = "")), /red-owl\.md of #372 needs exactly one entry; it has 0/);
    assert.match(problems((r) => (r.entries[2].changeset = "red-owl.md")), /it has 2.*#357 has no changeset named red-owl\.md/);
    assert.match(problems((r) => (r.entries[2].changeset = "../../x.md")), /no changeset named/);
  });
  for (const [text, reason] of [
    ["", /empty/],
    ["a\nb", /more than one line/],
    ["x".repeat(401), /longer than/],
    ["See https://example.com", /link/],
    ["See [this](/x)", /link/],
    ["<b>bold</b>", /HTML/],
    ["Thanks @someone", /names an account/],
    ["author: someone", /reads as a setting/],
  ]) it(`rejects ${JSON.stringify(text.slice(0, 24))}`, () => assert.match(problems((r) => (r.entries[2].text = text)), reason));
});

describe("changeset files", () => {
  const files = planFiles(good, old);
  it("rewrites only what changed and adds what was missing", () => {
    assert.deepEqual(Object.keys(files).sort(), ["pr-357-2.md", "pr-357.md", "red-owl.md"]);
  });
  it("never lowers the bump an author chose", () => assert.ok(!("calm-fox.md" in files)));
  it("round-trips through the file format", () => {
    const changeset = { bump: "minor", pr: 357, text: "The Guide declines instead of failing." };
    assert.deepEqual(parseChangeset("a.md", renderChangeset(changeset)), { file: "a.md", ...changeset });
    assert.throws(() => parseChangeset("a.md", '---\n"site": minor\n---\n\ntext\n'), /a\.md/);
  });
  it("counts versions as semver does", () => {
    assert.deepEqual(["patch", "minor", "major"].map((b) => nextVersion("0.12.3", b)), ["0.12.4", "0.13.0", "1.0.0"]);
  });
  it("shows the version, the entries and what was left out", () => {
    const pending = [old[0], ...Object.entries(files).map(([f, t]) => parseChangeset(f, t))];
    const body = pullBody({ pulls, reply: good, pending, files, version: "0.12.0", tag: "v0.12.0", model: "m" });
    assert.match(body, /## 0\.12\.0 → 0\.13\.0 \(minor\)/);
    assert.match(body, /\*\*Minor changes\*\*\n\n- #374: New page/);
    assert.match(body, /- #364 \(add a sponsor button to the repository\): A button/);
    // The next run reads this line back.
    const merged = { ...fixture[0], head: { ref: BRANCH }, merge_commit_sha: "w", body };
    assert.deepEqual(parsePulls([...fixture, merged], [...shas, "w"]), []);
  });
});

describe("settings", () => {
  it("has a model and a prompt in config.yaml", () => assert.match(parseConfig(read("config.yaml")).model, /^claude-/));
  it("names the setting that is missing", () => assert.throws(() => parseConfig("model: x\neffort: low\n"), /"prompt"/));
  it("sends pull requests as data, with their changesets", () => {
    const sent = JSON.parse(requestText(pulls, old).split("\n\n").slice(1).join("\n\n"));
    assert.deepEqual(sent.at(-1).changesets, [{ file: "calm-fox.md", bump: "minor", text: "New page, College in prison." }]);
  });
  it("opens drafts only: the workflow cannot merge, tag or mark ready", () => {
    const text = read("../../.github/workflows/weekly-changelog.yml");
    const steps = parse(text).jobs.draft.steps.map((s) => s.run ?? "").join("\n") + read("draft.mjs");
    assert.doesNotMatch(steps, /pr merge|pr ready|\/merge\b|git tag|--tags origin|push[^\n]*(main|refs\/tags)/);
    assert.match(steps, /gh pr create --draft/);
  });
});
