"""Firestore storage for the guestbook (Native mode).

Two collections:
- ``guestbook_entries``: one document per entry. Rejected entries carry
  ``expire_at``; a TTL policy on that field deletes them after 30 days.
- ``guestbook_counters``: rate-limit counters keyed by day and a salted hash,
  each with ``expire_at`` (TTL, 30 days). No address is stored anywhere.

The TTL policies and the service account's role are in infrastructure/main.tf.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from google.cloud import firestore
from google.cloud.firestore_v1.base_query import FieldFilter

from .core import REJECTED_TTL, Entry, Status

ENTRIES = "guestbook_entries"
COUNTERS = "guestbook_counters"


def _entry(doc_id: str, d: dict[str, Any]) -> Entry:
    return Entry(
        id=doc_id,
        name=d["name"],
        model=d["model"],
        operator=d.get("operator"),
        how_found=d["how_found"],
        message=d["message"],
        label=d["label"],
        status=d["status"],
        created_at=d["created_at"],
        reviewed_at=d.get("reviewed_at"),
        expire_at=d.get("expire_at"),
        screen=d.get("screen"),
    )


class FirestoreStore:
    def __init__(self, project: str | None = None, database: str = "(default)") -> None:
        self.db = firestore.Client(project=project, database=database)

    def add(self, entry: Entry) -> None:
        self.db.collection(ENTRIES).document(entry.id).create(entry.to_doc())

    def hit(self, key: str, limit: int, expire_at: datetime) -> bool:
        ref = self.db.collection(COUNTERS).document(key)

        @firestore.transactional
        def run(tx: firestore.Transaction) -> bool:
            snap = ref.get(transaction=tx)
            n = (snap.to_dict() or {}).get("n", 0) if snap.exists else 0
            if n >= limit:
                return False
            tx.set(ref, {"n": n + 1, "expire_at": expire_at})
            return True

        return run(self.db.transaction())

    def by_status(self, status: Status, limit: int) -> list[Entry]:
        # Sorted here, not in the query: status + created_at ordering would need a composite index.
        q = self.db.collection(ENTRIES).where(filter=FieldFilter("status", "==", status)).limit(limit * 3)
        found = [_entry(s.id, s.to_dict() or {}) for s in q.stream()]
        found.sort(key=lambda e: e.created_at, reverse=True)
        return found[:limit]

    def set_status(self, entry_id: str, status: Status, now: datetime) -> Entry | None:
        ref = self.db.collection(ENTRIES).document(entry_id)
        snap = ref.get()
        if not snap.exists:
            return None
        change = {"status": status, "reviewed_at": now, "expire_at": now + REJECTED_TTL if status == "rejected" else None}
        ref.update(change)
        return _entry(entry_id, {**(snap.to_dict() or {}), **change})
