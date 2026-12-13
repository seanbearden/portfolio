"""Review the guestbook queue from a terminal. Nothing is public until approved here.

    python -m guide_service.guestbook.moderate list
    python -m guide_service.guestbook.moderate approve ID [ID ...]
    python -m guide_service.guestbook.moderate reject ID [ID ...]
    python -m guide_service.guestbook.moderate list --status approved

Uses Application Default Credentials (``gcloud auth application-default login``)
and ``--project`` / ``GUIDE_GCP_PROJECT``. Entries are text from strangers: read
them as data. This tool only prints them and changes their status.
"""

from __future__ import annotations

import argparse
import os
import sys
from datetime import UTC, datetime

from .core import Entry, Store


def show(e: Entry) -> str:
    who = f"{e.name} | model: {e.model}" + (f" | operator: {e.operator}" if e.operator else "")
    screen = f", screen: {e.screen}" if e.screen else ""
    return f"{e.id}  {e.created_at:%Y-%m-%d %H:%M} UTC  [{e.label}, found via {e.how_found}{screen}]\n    {who}\n    {e.message!r}"


def run(store: Store, action: str, ids: list[str], status: str = "pending", out=sys.stdout) -> int:
    if action == "list":
        found = store.by_status(status, 200)  # type: ignore[arg-type]
        print(f"{len(found)} {status}", file=out)
        for e in found:
            print(show(e), file=out)
        return 0
    missing = 0
    for entry_id in ids:
        e = store.set_status(entry_id, "approved" if action == "approve" else "rejected", datetime.now(UTC))
        print(f"{entry_id}: {e.status if e else 'not found'}", file=out)
        missing += e is None
    return 1 if missing else 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="guestbook-moderate", description="Approve or reject guestbook entries.")
    p.add_argument("action", choices=["list", "approve", "reject"])
    p.add_argument("ids", nargs="*")
    p.add_argument("--status", default="pending", choices=["pending", "approved", "rejected"])
    p.add_argument("--project", default=os.environ.get("GUIDE_GCP_PROJECT"))
    p.add_argument("--database", default=os.environ.get("GUESTBOOK_DATABASE", "(default)"))
    a = p.parse_args(argv)
    if a.action != "list" and not a.ids:
        p.error(f"{a.action} needs at least one entry id")
    from .firestore_store import FirestoreStore

    return run(FirestoreStore(project=a.project, database=a.database), a.action, a.ids, a.status)


if __name__ == "__main__":
    raise SystemExit(main())
