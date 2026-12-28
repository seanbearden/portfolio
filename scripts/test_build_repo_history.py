import unittest
from typing import ClassVar

import build_repo_history as brh


def run(
    created: str,
    conclusion: str | None,
    name: str = "CI",
    prs: list[int] | None = None,
    branch: str = "b",
) -> dict:
    return {
        "event": "pull_request",
        "created_at": created,
        "conclusion": conclusion,
        "name": name,
        "head_branch": branch,
        "pull_requests": [{"number": n} for n in (prs or [])],
    }


class TestClassifyImplementer(unittest.TestCase):
    def test_dependabot(self):
        self.assertEqual(
            brh.classify_implementer("dependabot/npm/x", "dependabot[bot]", [], []),
            "dependabot",
        )

    def test_claude_branch(self):
        self.assertEqual(
            brh.classify_implementer("claude/fix-x", "seanbearden", [], []), "claude"
        )

    def test_jules_commit_author_beats_branch_name(self):
        self.assertEqual(
            brh.classify_implementer(
                "perf-x-123", "seanbearden", ["google-labs-jules[bot]"], []
            ),
            "jules",
        )

    def test_claude_trailer(self):
        msg = "fix: thing\n\nCo-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
        self.assertEqual(
            brh.classify_implementer("fix/x", "seanbearden", ["seanbearden"], [msg]),
            "claude",
        )

    def test_body_mentioning_jules_is_not_evidence(self):
        body = "Jules auto-discovers AGENTS.md"
        self.assertEqual(
            brh.classify_implementer("chore/x", "seanbearden", ["seanbearden"], [body]),
            "unattributed",
        )


class TestSummarizeCi(unittest.TestCase):
    def test_failure_then_pass_is_a_catch(self):
        s = brh.summarize_ci(
            [
                run("2026-01-02", "success"),
                run("2026-01-01", "failure", "CI"),
                run("2026-01-01", "cancelled"),
            ],
            merged_at="2026-01-03",
        )
        self.assertEqual((s.runs, s.failed, s.failed_workflows), (3, 1, ["CI"]))
        self.assertEqual(s.first_failure_at, "2026-01-01")
        self.assertEqual(s.last_conclusion, "success")

    def test_runs_after_merge_ignored(self):
        s = brh.summarize_ci([run("2026-01-05", "failure")], merged_at="2026-01-03")
        self.assertEqual((s.runs, s.failed), (0, 0))

    def test_open_pr_counts_everything(self):
        s = brh.summarize_ci([run("2026-01-05", "timed_out", "CodeQL")], merged_at=None)
        self.assertEqual(s.failed_workflows, ["CodeQL"])


class TestReleaseFor(unittest.TestCase):
    TAGS: ClassVar[list[tuple[str, str]]] = [
        ("v0.1.0", "2026-01-01T00:00:00Z"),
        ("v0.2.0", "2026-02-01T00:00:00Z"),
    ]

    def test_first_tag_at_or_after_merge(self):
        self.assertEqual(brh.release_for("2026-01-15T00:00:00Z", self.TAGS), "v0.2.0")
        self.assertEqual(brh.release_for("2026-01-01T00:00:00Z", self.TAGS), "v0.1.0")

    def test_unreleased_and_unmerged(self):
        self.assertIsNone(brh.release_for("2026-03-01T00:00:00Z", self.TAGS))
        self.assertIsNone(brh.release_for(None, self.TAGS))


class TestGroupRuns(unittest.TestCase):
    def test_linked_and_branch_fallback(self):
        prs = {
            "feat": [
                {"number": 7, "created_at": "2026-01-01", "closed_at": "2026-01-09"}
            ]
        }
        runs = [
            run("2026-01-02", "success", prs=[5]),
            run("2026-01-03", "failure", branch="feat"),
            run("2026-02-01", "failure", branch="feat"),  # outside the PR's window
            {**run("2026-01-03", "success"), "event": "push"},
        ]
        grouped = brh.group_runs_by_pr(runs, prs)
        self.assertEqual(sorted(grouped), [5, 7])
        self.assertEqual(len(grouped[7]), 1)


class CappedGitHub(brh.GitHub):
    """GitHub's run list: with an event, branch or date filter it stops after 1,000 runs, without one it does not."""

    def __init__(self, runs: list[dict]) -> None:
        self.runs = runs

    def get(self, path: str, **params: str | int) -> dict:
        found = self.runs
        if "event" in params:
            found = [r for r in found if r["event"] == params["event"]][:1000]
        start = (int(params["page"]) - 1) * 100
        return {"workflow_runs": found[start : start + 100]}


class TestFetchRuns(unittest.TestCase):
    def test_every_run_is_read_past_githubs_limit_of_a_filtered_list(self):
        runs = [run(f"{i:05d}", "success") for i in range(1500)]
        runs.insert(700, {**run("push", "success"), "event": "push"})
        self.assertEqual(len(brh.fetch_runs(CappedGitHub(runs), "o/r")), 1500)


class TestReleasePr(unittest.TestCase):
    def test_changeset_branch(self):
        self.assertTrue(brh.is_release_pr({"head": {"ref": "changeset-release/main"}}))
        self.assertFalse(brh.is_release_pr({"head": {"ref": "claude/x"}}))


if __name__ == "__main__":
    unittest.main()
