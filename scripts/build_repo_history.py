"""Build-time snapshot of this repository's pull request and CI history.

Emits ``content/data/repo-history.json``: one record per pull request with who
implemented it, what the CI guardrails said, who merged it, and which release
tag shipped it. The F1 hero ("How work ships here") and later figures such as
F7 read this file; nothing in it is hand-entered.

Usage (from the repo root)::

    GITHUB_TOKEN=... python3 scripts/build_repo_history.py
    python3 scripts/build_repo_history.py --repo seanbearden/portfolio --out content/data/repo-history.json

The token only needs read access to pull requests, actions and contents. Without
``GITHUB_TOKEN`` the script falls back to ``gh auth token``.

Classification rules (kept deliberately simple and auditable):

* implementer: ``claude`` when the branch starts with ``claude/`` or a commit or
  the PR body carries a Claude Code trailer; ``jules`` when Google Jules's bot
  authored a commit;
  ``dependabot``; otherwise ``unattributed`` (Sean by hand, or an agent that left
  no trace). Release PRs opened by Changesets are excluded from ``pulls`` and
  only counted in ``meta``.
* guardrail catch: at least one workflow run on the PR ended ``failure`` or
  ``timed_out``. Cancelled and skipped runs do not count.
* shipped: merged, and the PR's merge commit is reachable from a ``v*`` tag.
  Approximated by the first tag whose commit date is at or after the merge time.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from collections import defaultdict
from collections.abc import Iterable, Iterator
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

API = "https://api.github.com"
DEFAULT_REPO = "seanbearden/portfolio"
DEFAULT_OUT = (
    Path(__file__).resolve().parent.parent / "content" / "data" / "repo-history.json"
)
SCHEMA_VERSION = 1

FAILED_CONCLUSIONS = frozenset({"failure", "timed_out"})
CLAUDE_MARKERS = re.compile(
    r"(co-authored-by:\s*claude|generated with \[?claude code|claude\.ai/code)",
    re.IGNORECASE,
)
JULES_BOT = "google-labs-jules[bot]"

Json = dict[str, Any]


# --------------------------------------------------------------------------- HTTP


class GitHub:
    """Minimal paginating GitHub REST client (stdlib only)."""

    def __init__(self, token: str) -> None:
        self._headers = {
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "repo-history-builder",
        }
        self.calls = 0

    def get(self, path: str, **params: str | int) -> Any:
        query = "&".join(f"{k}={v}" for k, v in params.items())
        url = f"{API}{path}{'?' + query if query else ''}"
        req = urllib.request.Request(url, headers=self._headers)
        self.calls += 1
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.load(resp)
        except urllib.error.HTTPError as exc:
            raise RuntimeError(f"GET {url} failed: {exc.code} {exc.reason}") from exc

    def paginate(
        self, path: str, key: str | None = None, **params: str | int
    ) -> Iterator[Json]:
        """Walk pages explicitly (page=N) until a short page comes back."""
        page = 1
        while True:
            body = self.get(path, per_page=100, page=page, **params)
            items = body[key] if key else body
            yield from items
            if len(items) < 100:
                return
            page += 1


def resolve_token() -> str:
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if token:
        return token
    try:
        return subprocess.run(
            ["gh", "auth", "token"], check=True, capture_output=True, text=True
        ).stdout.strip()
    except (OSError, subprocess.CalledProcessError) as exc:
        raise SystemExit("Set GITHUB_TOKEN or sign in with `gh auth login`.") from exc


# --------------------------------------------------------------------------- model


@dataclass
class CiSummary:
    runs: int = 0
    failed: int = 0
    failed_workflows: list[str] = field(default_factory=list)
    first_failure_at: str | None = None
    last_conclusion: str | None = None


@dataclass
class PullRecord:
    number: int
    title: str
    implementer: str
    state: str  # open | merged | closed
    draft: bool
    created_at: str
    closed_at: str | None
    merged_at: str | None
    merged_by: str | None
    ci: CiSummary
    release: str | None


# --------------------------------------------------------------------------- pure rules (unit tested)


def is_release_pr(pr: Json) -> bool:
    return str(pr["head"]["ref"]).startswith("changeset-release/")


def classify_implementer(
    branch: str, author: str, commit_authors: Iterable[str], texts: Iterable[str]
) -> str:
    """Who wrote the change, from evidence only: bot logins, branch prefixes, commit trailers.

    The PR body is not searched for agent names, because PRs written by one agent
    often talk about another (e.g. a Claude PR that configures Jules).
    """
    if author == "dependabot[bot]" or branch.startswith("dependabot/"):
        return "dependabot"
    if branch.startswith("claude/"):
        return "claude"
    if (
        author == JULES_BOT
        or JULES_BOT in set(commit_authors)
        or branch.startswith("jules-")
    ):
        return "jules"
    if CLAUDE_MARKERS.search("\n".join(t for t in texts if t)):
        return "claude"
    return "unattributed"


def pr_state(pr: Json) -> str:
    if pr.get("merged_at"):
        return "merged"
    return "open" if pr["state"] == "open" else "closed"


def summarize_ci(runs: list[Json], merged_at: str | None) -> CiSummary:
    """Summarize workflow runs for one PR. Runs after the merge are ignored."""
    relevant = sorted(
        (r for r in runs if merged_at is None or r["created_at"] <= merged_at),
        key=lambda r: r["created_at"],
    )
    summary = CiSummary(runs=len(relevant))
    failed_names: list[str] = []
    for run in relevant:
        if run.get("conclusion") in FAILED_CONCLUSIONS:
            summary.failed += 1
            summary.first_failure_at = summary.first_failure_at or run["created_at"]
            if run["name"] not in failed_names:
                failed_names.append(run["name"])
    summary.failed_workflows = failed_names
    completed = [r for r in relevant if r.get("conclusion")]
    summary.last_conclusion = completed[-1]["conclusion"] if completed else None
    return summary


def release_for(merged_at: str | None, tags: list[tuple[str, str]]) -> str | None:
    """First tag (by commit date) at or after the merge. ``tags`` is (name, date) sorted by date."""
    if not merged_at:
        return None
    for name, date in tags:
        if date >= merged_at:
            return name
    return None


def group_runs_by_pr(
    runs: Iterable[Json], branch_to_prs: dict[str, list[Json]]
) -> dict[int, list[Json]]:
    """Attach each pull_request run to its PR: by the API's link, else by branch and time window."""
    grouped: dict[int, list[Json]] = defaultdict(list)
    for run in runs:
        if run.get("event") != "pull_request":
            continue
        linked = [p["number"] for p in run.get("pull_requests") or []]
        if not linked:
            for pr in branch_to_prs.get(run.get("head_branch") or "", []):
                end = pr.get("closed_at") or "9999"
                if pr["created_at"] <= run["created_at"] <= end:
                    linked = [pr["number"]]
                    break
        for n in linked:
            grouped[n].append(run)
    return grouped


# --------------------------------------------------------------------------- fetch + assemble


def fetch_tags(gh: GitHub, repo: str) -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []
    for tag in gh.paginate(f"/repos/{repo}/tags"):
        if not tag["name"].startswith("v"):
            continue
        commit = gh.get(f"/repos/{repo}/commits/{tag['commit']['sha']}")
        out.append((tag["name"], commit["commit"]["committer"]["date"]))
    return sorted(out, key=lambda t: t[1])


def fetch_runs(gh: GitHub, repo: str) -> list[Json]:
    """Every pull_request run. Filtered here: with ``event=`` GitHub stops after the newest 1,000 and says nothing."""
    runs = gh.paginate(f"/repos/{repo}/actions/runs", key="workflow_runs")
    return [r for r in runs if r["event"] == "pull_request"]


def build(gh: GitHub, repo: str) -> Json:
    pulls = list(
        gh.paginate(
            f"/repos/{repo}/pulls", state="all", sort="created", direction="asc"
        )
    )
    runs = fetch_runs(gh, repo)
    tags = fetch_tags(gh, repo)

    branch_to_prs: dict[str, list[Json]] = defaultdict(list)
    for pr in pulls:
        branch_to_prs[pr["head"]["ref"]].append(pr)
    runs_by_pr = group_runs_by_pr(runs, branch_to_prs)

    records: list[PullRecord] = []
    release_prs = 0
    for pr in pulls:
        if is_release_pr(pr):
            release_prs += 1
            continue
        branch, author = pr["head"]["ref"], pr["user"]["login"]
        texts: list[str] = [pr.get("body") or ""]
        commit_authors: list[str] = []
        if classify_implementer(branch, author, [], []) not in {"dependabot", "claude"}:
            commits = gh.get(
                f"/repos/{repo}/pulls/{pr['number']}/commits", per_page=100
            )
            texts += [c["commit"]["message"] for c in commits]
            commit_authors = [
                (c.get("author") or {}).get("login") or "" for c in commits
            ]
        merged_by = None
        if pr.get("merged_at"):
            merged_by = (
                gh.get(f"/repos/{repo}/pulls/{pr['number']}").get("merged_by") or {}
            ).get("login")
        records.append(
            PullRecord(
                number=pr["number"],
                title=pr["title"],
                implementer=classify_implementer(branch, author, commit_authors, texts),
                state=pr_state(pr),
                draft=bool(pr.get("draft")),
                created_at=pr["created_at"],
                closed_at=pr.get("closed_at"),
                merged_at=pr.get("merged_at"),
                merged_by=merged_by,
                ci=summarize_ci(runs_by_pr.get(pr["number"], []), pr.get("merged_at")),
                release=release_for(pr.get("merged_at"), tags),
            )
        )

    return {
        "schema": SCHEMA_VERSION,
        "repo": repo,
        "generated_at": datetime.now(UTC)
        .replace(microsecond=0)
        .isoformat()
        .replace("+00:00", "Z"),
        "meta": {
            "release_prs_excluded": release_prs,
            "workflow_runs_seen": len(runs),
            "tags": [{"name": n, "date": d} for n, d in tags],
            "rules": {
                "guardrail_catch": "a pull_request workflow run ended failure or timed_out before merge",
                "shipped": "merged, and a v* tag was cut at or after the merge",
                "implementer": "branch prefix, PR body or commit trailers; otherwise unattributed",
            },
        },
        "pulls": [asdict(r) for r in records],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--repo", default=DEFAULT_REPO)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args(argv)

    gh = GitHub(resolve_token())
    data = build(gh, args.repo)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(data, indent=1) + "\n")
    pulls = data["pulls"]
    print(
        f"{len(pulls)} PRs, {sum(p['ci']['failed'] > 0 for p in pulls)} caught by CI, "
        f"{sum(p['release'] is not None for p in pulls)} shipped; {gh.calls} API calls -> {args.out}",
        file=sys.stderr,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
