// Drafts the changelog for what has merged since the last release tag, as changeset files.
// It writes files and a pull request body; the workflow commits them. It never merges or tags.
//
//   node scripts/changelog/draft.mjs --body /tmp/body.md      needs ANTHROPIC_API_KEY and gh
//   node scripts/changelog/draft.mjs --request                prints what would be sent, calls nothing
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import { checkReply, parseChangeset, parseConfig, parsePulls, planFiles, pullBody, REPLY_SCHEMA, requestText } from "./lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const dir = path.join(root, ".changeset");
const repo = process.env.GITHUB_REPOSITORY ?? "seanbearden/portfolio";
const ATTEMPTS = 2;

const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 }).trim();
const api = (route) => JSON.parse(run("gh", "api", `repos/${repo}/${route}`));

/** Closed pull requests, newest activity first, back to the last release. */
function closedPulls(sinceMs) {
  const pulls = [];
  for (let page = 1; ; page++) {
    const batch = api(`pulls?state=closed&base=main&sort=updated&direction=desc&per_page=100&page=${page}`);
    pulls.push(...batch);
    if (batch.length < 100 || Date.parse(batch.at(-1).updated_at) < sinceMs) return pulls;
  }
}

function pendingChangesets() {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .sort()
    .map((file) => {
      const changeset = parseChangeset(file, fs.readFileSync(path.join(dir, file), "utf8"));
      if (changeset.pr) return changeset;
      const added = run("git", "log", "-1", "--diff-filter=A", "--format=%H", "--", `.changeset/${file}`);
      const pr = added && api(`commits/${added}/pulls`).find((p) => p.merged_at)?.number;
      return { ...changeset, pr: pr || null };
    });
}

async function ask(config, pulls, changesets) {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set. Add it as a repository secret: Settings, Secrets and variables, Actions.");
  }
  const client = new Anthropic();
  const content = requestText(pulls, changesets);
  let problems = [];
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const retry = problems.length ? `\n\nAn earlier draft was rejected. Avoid these problems:\n- ${problems.join("\n- ")}` : "";
    const response = await client.messages.parse({
      model: config.model,
      max_tokens: config.max_tokens,
      system: config.prompt,
      messages: [{ role: "user", content: content + retry }],
      output_config: { effort: config.effort, format: jsonSchemaOutputFormat(REPLY_SCHEMA) },
    });
    console.log(`${response.model}: ${response.usage.input_tokens} tokens in, ${response.usage.output_tokens} out`);
    if (response.stop_reason !== "end_turn" || !response.parsed_output) throw new Error(`No usable reply: ${response.stop_reason}`);
    problems = checkReply(response.parsed_output, pulls, changesets);
    if (!problems.length) return response.parsed_output;
    console.log(`Draft ${attempt} rejected:\n- ${problems.join("\n- ")}`);
  }
  throw new Error(`The model's draft was rejected ${ATTEMPTS} times; no pull request was opened.`);
}

/** none: nothing merged. unchanged: the changesets are already right. drafted: files were written. */
function finish(status, message) {
  console.log(message);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `status=${status}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${message}\n`);
}

async function main() {
  const { values } = parseArgs({ options: { body: { type: "string" }, request: { type: "boolean", default: false } } });
  if (!values.body && !values.request) throw new Error("Give --body FILE, or --request to see what would be sent.");

  const config = parseConfig(fs.readFileSync(path.join(here, "config.yaml"), "utf8"));
  const tag = run("git", "describe", "--tags", "--abbrev=0", "--match", "v[0-9]*");
  const shas = run("git", "rev-list", "--first-parent", `${tag}..HEAD`).split("\n").filter(Boolean);
  const tagged = Number(run("git", "log", "-1", "--format=%ct", tag)) * 1000;
  const pulls = shas.length ? parsePulls(closedPulls(tagged), shas) : [];
  if (!pulls.length) return finish("none", `Nothing new has merged since ${tag}.`);

  const changesets = pendingChangesets();
  if (values.request) return console.log(`${config.prompt}\n---\n${requestText(pulls, changesets)}`);

  const reply = await ask(config, pulls, changesets);
  const files = planFiles(reply, changesets);
  if (!Object.keys(files).length) {
    return finish("unchanged", `Every change since ${tag} already has a clear changelog entry; there is nothing to propose.`);
  }
  for (const [file, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, file), text);

  const pending = changesets.filter((c) => !(c.file in files)).concat(Object.entries(files).map(([f, t]) => parseChangeset(f, t)));
  const { version } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  fs.writeFileSync(values.body, pullBody({ pulls, reply, pending, files, version, tag, model: config.model }));
  finish("drafted", `Drafted ${Object.keys(files).join(", ")} from ${pulls.length} pull requests since ${tag}.`);
}

main().catch((error) => {
  console.error(`::error::${error.message.replace(/\n/g, " ")}`);
  process.exitCode = 1;
});
