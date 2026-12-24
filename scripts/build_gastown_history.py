"""Snapshot of Sean's pull requests to Gas Town, for figure F30.

Gas Town is Steve Yegge's project; Sean is an early user and contributor. This
reads the public GitHub search API and writes one record per pull request to
``content/data/gastown-history.json``. Nothing in the output is hand-entered.

Usage (from the repo root)::

    GITHUB_TOKEN=... python3 scripts/build_gastown_history.py   # or rely on `gh auth token`

The ledger claim ``gastown-contributor`` quotes the same counts. When a refresh
changes them, update the claim too: a unit test compares the two.
"""

from __future__ import annotations

import json
import re
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from build_repo_history import GitHub, resolve_token

REPO = "gastownhall/gastown"
AUTHOR = "seanbearden"
OUT = Path(__file__).resolve().parent.parent / "content" / "data" / "gastown-history.json"
_TITLE = re.compile(r"^(?P<type>[a-z]+)(?:\((?P<scope>[^)]*)\))?!?:", re.IGNORECASE)


def record(item: dict[str, Any]) -> dict[str, Any]:
    """One search result, reduced to what the figure shows."""
    merged = (item.get("pull_request") or {}).get("merged_at")
    m = _TITLE.match(item["title"])
    return {
        "number": item["number"],
        "title": item["title"],
        "scope": m["scope"] if m else None,
        "created": item["created_at"][:10],
        "state": "merged" if merged else item["state"],
    }


def fetch(gh: GitHub) -> list[dict[str, Any]]:
    query = f"author:{AUTHOR}+repo:{REPO}+is:pr"
    items = gh.paginate("/search/issues", key="items", q=query, sort="created", order="asc")
    return [record(i) for i in items]


def main() -> None:
    pulls = fetch(GitHub(resolve_token()))
    data = {"schema": 1, "repo": REPO, "author": AUTHOR, "generated_at": datetime.now(UTC).strftime("%Y-%m-%d"), "pulls": pulls}
    OUT.write_text(json.dumps(data, indent=0, ensure_ascii=False) + "\n")
    print(f"{len(pulls)} pull requests, {sum(p['state'] == 'merged' for p in pulls)} merged")


if __name__ == "__main__":
    main()
