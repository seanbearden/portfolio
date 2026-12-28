import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";

/**
 * The release dispatches Deploy on the new tag and passes no `ref`. GitHub then fills in the
 * input's default, so a default of "main" built whatever was on main and called it v1.2.3.
 */
const workflow = parse(fs.readFileSync(path.resolve(process.cwd(), "../.github/workflows/deploy.yml"), "utf8"));
type Step = { id?: string; uses?: string; run?: string; with?: Record<string, string>; env?: Record<string, string> };
const steps: Step[] = workflow.jobs.deploy.steps;

describe("deploy.yml", () => {
  it("builds the ref it was started on unless someone names another", () => {
    expect(workflow.on.workflow_dispatch.inputs.ref.default ?? "").toBe("");
    const checkout = steps.find((s) => s.uses?.startsWith("actions/checkout"))!;
    expect(checkout.with!.ref).toMatch(/inputs\.ref \|\| github\.ref/);
  });

  it("runs one deploy at a time and never kills one halfway", () => {
    expect(workflow.concurrency).toMatchObject({ "cancel-in-progress": false });
  });
});

describe("the image tag names the commit that was built", () => {
  let repo: string;
  let first: string;
  const git = (...a: string[]) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", ...a], { cwd: repo, encoding: "utf8" }).trim();

  beforeAll(() => {
    repo = fs.mkdtempSync(path.join(os.tmpdir(), "deploy-tag-"));
    git("init", "-q");
    git("commit", "-q", "--allow-empty", "-m", "one");
    first = git("rev-parse", "HEAD");
    git("tag", "v1.0.0");
    git("commit", "-q", "--allow-empty", "-m", "two");
  });
  afterAll(() => fs.rmSync(repo, { recursive: true, force: true }));

  /** Runs the step as GitHub would: started on `ref`, with `input` typed into the form, `at` checked out. */
  function tag({ ref, input, at }: { ref: string; input: string; at: string }): string {
    git("checkout", "-q", at);
    const out = path.join(repo, "output");
    fs.writeFileSync(out, "");
    const step = steps.find((s) => s.id === "version")!;
    const env = { PATH: process.env.PATH!, GITHUB_REF: ref, GITHUB_SHA: "f".repeat(40), GITHUB_OUTPUT: out, REF_INPUT: input };
    execFileSync("bash", ["-e", "-c", step.run!], { cwd: repo, env });
    return fs.readFileSync(out, "utf8").trim();
  }

  it("is the version for a release", () => {
    expect(tag({ ref: "refs/tags/v1.0.0", input: "", at: first })).toBe("tag=v1.0.0");
  });

  it("is the version for a rollback that names the old tag", () => {
    expect(tag({ ref: "refs/tags/v1.0.0", input: "v1.0.0", at: first })).toBe("tag=v1.0.0");
  });

  it("is the built commit for anything else, not the commit the run started on", () => {
    const head = git("rev-parse", "--short=8", "HEAD@{0}");
    expect(tag({ ref: "refs/heads/main", input: "some-branch", at: head })).toBe(`tag=sha-${head}`);
    expect(tag({ ref: "refs/tags/v1.0.0", input: "some-branch", at: head })).toBe(`tag=sha-${head}`);
  });
});
