// The parts of the weekly changelog draft that need no network: reading merged pull requests,
// checking the model's reply, and turning it into changeset files. Tested in changelog.test.mjs.
import { parse } from "yaml";

export const PACKAGE = "portfolio";
export const BRANCH = "changelog/weekly";
const BUMPS = ["patch", "minor", "major"];
const OWN_BRANCHES = [BRANCH, "changeset-release/main"];
const MAX_BODY = 8000;
const MAX_TEXT = 400;

/** What the model must return. Every field is required, so "no changeset" is an empty string. */
export const REPLY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["entries", "left_out"],
  properties: {
    entries: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["pr", "changeset", "bump", "text"],
        properties: {
          pr: { type: "integer" },
          changeset: { type: "string", description: "File name of the changeset this entry replaces, or empty for a new entry" },
          bump: { type: "string", enum: BUMPS },
          text: { type: "string" },
        },
      },
    },
    left_out: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["pr", "reason"],
        properties: { pr: { type: "integer" }, reason: { type: "string" } },
      },
    },
  },
};

export function parseConfig(text) {
  const config = parse(text);
  for (const key of ["model", "effort", "prompt"]) {
    if (typeof config?.[key] !== "string" || !config[key].trim()) throw new Error(`config.yaml: "${key}" must be text`);
  }
  if (!Number.isInteger(config.max_tokens) || config.max_tokens < 1) throw new Error('config.yaml: "max_tokens" must be a whole number');
  return config;
}

/** Drops hidden comments, this project's boilerplate and private chat links from a pull request body. */
export function cleanBody(body) {
  let visible = (body ?? "").replace(/\r\n/g, "\n");
  // Again until nothing changes: removing one comment can join the pieces of another. GitHub hides
  // everything after a comment that is never closed, so that goes too.
  for (let before; before !== visible; ) {
    before = visible;
    visible = visible.replace(/<!--[\s\S]*?(?:-->|$)/g, "");
  }
  const text = visible
    .split("\n")
    .filter((line) => !/claude\.ai\/|Generated (by|with) \[Claude Code\]/.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text.length > MAX_BODY ? `${text.slice(0, MAX_BODY)}\n[cut here]` : text;
}

/**
 * The pull requests to draft from, oldest first.
 * @param pulls  closed pull requests, as GitHub's REST API lists them
 * @param shas   commits on main since the last release tag
 */
export function parsePulls(pulls, shas) {
  const since = new Set(shas);
  const merged = pulls.filter((p) => p.merged_at && since.has(p.merge_commit_sha));
  // An earlier weekly draft that was merged lists what it covered; those entries have been reviewed.
  const covered = new Set(
    merged
      .filter((p) => p.head.ref === BRANCH)
      .flatMap((p) => (p.body?.match(/<!-- covers: ([\d, ]*) -->/)?.[1] ?? "").split(",").map(Number)),
  );
  return merged
    .filter((p) => !OWN_BRANCHES.includes(p.head.ref) && !covered.has(p.number))
    .sort((a, b) => a.merged_at.localeCompare(b.merged_at))
    .map((p) => ({ number: p.number, title: p.title, labels: p.labels.map((l) => l.name), body: cleanBody(p.body) }));
}

export function parseChangeset(file, text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const bump = match && parse(match[1])?.[PACKAGE];
  if (!BUMPS.includes(bump)) throw new Error(`${file}: expected a patch, minor or major bump of "${PACKAGE}"`);
  const pr = match[2].match(/^pr: #?(\d+)$/m);
  return { file, bump, pr: pr ? Number(pr[1]) : null, text: match[2].replace(/^pr: .*$/m, "").trim() };
}

/** `pr:` tells @changesets/changelog-github which pull request to link and thank. */
export function renderChangeset({ bump, pr, text }) {
  return `---\n"${PACKAGE}": ${bump}\n---\n\n${pr ? `pr: #${pr}\n\n` : ""}${text}\n`;
}

/** The user message: data only, as JSON, so nothing in a body can pose as a new section. */
export function requestText(pulls, changesets) {
  const data = pulls.map((p) => ({
    ...p,
    changesets: changesets.filter((c) => c.pr === p.number).map(({ file, bump, text }) => ({ file, bump, text })),
  }));
  return `Pull requests merged since the last release:\n\n${JSON.stringify(data, null, 2)}`;
}

/** Everything wrong with a reply, in words the model can act on. Empty means it can be used. */
export function checkReply(reply, pulls, changesets) {
  const problems = [];
  const known = new Set(pulls.map((p) => p.number));
  const mine = changesets.filter((c) => known.has(c.pr));
  const inEntries = new Set(reply.entries.map((e) => e.pr));
  const leftOut = new Set(reply.left_out.map((l) => l.pr));

  for (const n of new Set([...inEntries, ...leftOut])) if (!known.has(n)) problems.push(`#${n} is not in the list.`);
  for (const n of known) {
    if (!inEntries.has(n) && !leftOut.has(n)) problems.push(`#${n} is missing.`);
    if (inEntries.has(n) && leftOut.has(n)) problems.push(`#${n} is both an entry and left out.`);
  }
  for (const c of mine) {
    const uses = reply.entries.filter((e) => e.changeset === c.file).length;
    if (uses !== 1) problems.push(`Changeset ${c.file} of #${c.pr} needs exactly one entry; it has ${uses}.`);
  }
  for (const e of reply.entries) {
    const old = mine.find((c) => c.file === e.changeset);
    if (e.changeset && old?.pr !== e.pr) problems.push(`#${e.pr} has no changeset named ${e.changeset}.`);
    if (e.text.trim() === old?.text) continue; // the author's own words were reviewed with their pull request
    const bad = textProblem(e.text.trim());
    if (bad) problems.push(`The entry for #${e.pr} ${bad}.`);
  }
  return problems;
}

function textProblem(text) {
  if (!text) return "is empty";
  if (/[\r\n]/.test(text)) return "has more than one line";
  if (text.length > MAX_TEXT) return `is longer than ${MAX_TEXT} characters`;
  if (/https?:|www\.|\]\(|claude\.ai/i.test(text)) return "has a link; use a path such as /guestbook";
  if (/[<>]/.test(text)) return "has HTML or angle brackets";
  if (/(^|\s)@\w/.test(text)) return "names an account with @";
  if (/^\s*(pr|pull|pull request|commit|author|user):/i.test(text)) return "starts with a word the changelog tool reads as a setting";
  return null;
}

/** The changeset files to write: { file: contents }, only those that differ from what is there. */
export function planFiles(reply, changesets) {
  const files = {};
  const taken = new Set(changesets.map((c) => c.file));
  for (const e of reply.entries) {
    const text = e.text.trim();
    const old = changesets.find((c) => c.file === e.changeset);
    if (old) {
      // The draft may raise the bump its author chose, never lower it.
      const bump = highest([old.bump, e.bump]);
      if (text !== old.text || bump !== old.bump) files[old.file] = renderChangeset({ bump, pr: e.pr, text });
      continue;
    }
    let file = `pr-${e.pr}.md`;
    for (let n = 2; taken.has(file); n++) file = `pr-${e.pr}-${n}.md`;
    taken.add(file);
    files[file] = renderChangeset({ bump: e.bump, pr: e.pr, text });
  }
  return files;
}

export const highest = (bumps) => bumps.reduce((a, b) => (BUMPS.indexOf(b) > BUMPS.indexOf(a) ? b : a));

export function nextVersion(version, bump) {
  const [major, minor, patch] = version.split(".").map(Number);
  return { major: `${major + 1}.0.0`, minor: `${major}.${minor + 1}.0`, patch: `${major}.${minor}.${patch + 1}` }[bump];
}

/** The draft pull request's body. `pending` is every changeset as it will stand after the files are written. */
export function pullBody({ pulls, reply, pending, files, version, tag, model }) {
  const bump = highest(pending.map((c) => c.bump));
  const title = { major: "Major", minor: "Minor", patch: "Patch" };
  const section = ["major", "minor", "patch"].flatMap((b) => {
    const lines = pending.filter((c) => c.bump === b).map((c) => `- ${c.pr ? `#${c.pr}: ` : ""}${c.text}`);
    return lines.length ? [`**${title[b]} changes**`, "", ...lines, ""] : [];
  });
  // Model text and titles, shown as plain text: no mentions, no HTML, one line.
  const plain = (s) => s.replace(/\s+/g, " ").replace(/[<>]/g, "").replace(/@/g, "@\u200b");
  const names = new Map(pulls.map((p) => [p.number, p.title]));
  return [
    `Changelog draft for the ${pulls.length} pull request${pulls.length === 1 ? "" : "s"} merged since ${tag}, written by ${model}.`,
    "",
    `## ${version} → ${nextVersion(version, bump)} (${bump})`,
    "",
    ...section,
    ...(reply.left_out.length
      ? ["## Left out", "", ...reply.left_out.map((l) => `- #${l.pr} (${plain(names.get(l.pr))}): ${plain(l.reason)}`), ""]
      : []),
    "## What merging does",
    "",
    `It changes ${Object.keys(files).length} file${Object.keys(files).length === 1 ? "" : "s"} in \`.changeset/\` and nothing else. The Release workflow then puts this text and this version in the \`release: version packages\` pull request. Nothing is tagged or published until you merge that one.`,
    "",
    "Edit the files on this branch if a sentence is wrong; the next weekly run leaves an edited branch alone. If a release went out after this draft was made, close it instead.",
    "",
    `<!-- covers: ${pulls.map((p) => p.number).join(", ")} -->`,
    "",
  ].join("\n");
}
