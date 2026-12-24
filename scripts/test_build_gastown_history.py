"""Unit tests for the Gas Town snapshot's one pure rule."""

from build_gastown_history import record


def item(title: str, state: str = "closed", merged: str | None = None) -> dict:
    return {"number": 1, "title": title, "state": state, "created_at": "2026-02-07T01:02:03Z", "pull_request": {"merged_at": merged}}


def test_merged_wins_over_closed():
    assert record(item("fix: x", merged="2026-02-08T00:00:00Z"))["state"] == "merged"
    assert record(item("fix: x"))["state"] == "closed"
    assert record(item("fix: x", state="open"))["state"] == "open"


def test_scope_comes_from_the_title_or_is_missing():
    assert record(item("fix(mail): x"))["scope"] == "mail"
    assert record(item("feat: x"))["scope"] is None
    assert record(item("Fix doctor false positive"))["scope"] is None
