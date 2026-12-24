"""Published briefs. A brief reaches a store only through ``cli.py publish``, after a person approved it.

One Firestore document per brief, in ``fit_briefs``, keyed by its slug. A document holds the page's data,
who approved it and when, an expiry and a view count. It never holds the job description or an address.
"""

from __future__ import annotations

import os
import re
import secrets
from dataclasses import dataclass, replace
from datetime import datetime
from typing import Any, Protocol

COLLECTION = "fit_briefs"
# No vowels or look-alikes: no accidental words, and it survives being read aloud.
_ALPHABET = "23456789bcdfghjkmnpqrstvwxz"
SUFFIX = 12  # 27^12 is about 2^57: not guessable at any rate the service answers
SLUG = re.compile(rf"^[a-z0-9]+(?:-[a-z0-9]+)*-[{_ALPHABET}]{{{SUFFIX}}}$")
MAX_SLUG = 80


def new_slug(org: str, role: str) -> str:
    words = re.sub(r"[^a-z0-9]+", "-", f"{org} {role}".lower()).strip("-")
    words = words[: MAX_SLUG - SUFFIX - 1].strip("-") or "brief"
    return f"{words}-{''.join(secrets.choice(_ALPHABET) for _ in range(SUFFIX))}"


@dataclass(frozen=True)
class Published:
    slug: str
    brief: dict[str, Any]
    approved_by: str
    approved_at: datetime
    expires_at: datetime
    views: int = 0

    def live(self, now: datetime) -> bool:
        return now < self.expires_at


class Store(Protocol):
    def add(self, p: Published) -> None: ...

    def get(self, slug: str) -> Published | None: ...

    def count_view(self, slug: str) -> None: ...

    def expire(self, slug: str, now: datetime) -> bool: ...

    def all(self) -> list[Published]: ...


class MemoryStore:
    """For tests."""

    def __init__(self) -> None:
        self.docs: dict[str, Published] = {}

    def add(self, p: Published) -> None:
        if p.slug in self.docs:
            raise ValueError(f"{p.slug} exists")
        self.docs[p.slug] = p

    def get(self, slug: str) -> Published | None:
        return self.docs.get(slug)

    def count_view(self, slug: str) -> None:
        self.docs[slug] = replace(self.docs[slug], views=self.docs[slug].views + 1)

    def expire(self, slug: str, now: datetime) -> bool:
        if slug not in self.docs:
            return False
        self.docs[slug] = replace(self.docs[slug], expires_at=min(now, self.docs[slug].expires_at))
        return True

    def all(self) -> list[Published]:
        return list(self.docs.values())


class FirestoreStore:
    def __init__(self, project: str | None = None, database: str = "guestbook") -> None:
        from google.cloud import firestore

        self._increment = firestore.Increment
        self.docs = firestore.Client(project=project, database=database).collection(COLLECTION)

    @staticmethod
    def _read(slug: str, d: dict[str, Any]) -> Published:
        return Published(slug, d["brief"], d["approved_by"], d["approved_at"], d["expires_at"], d.get("views", 0))

    def add(self, p: Published) -> None:
        # create, not set: an existing brief is never overwritten.
        self.docs.document(p.slug).create(
            {"brief": p.brief, "approved_by": p.approved_by, "approved_at": p.approved_at, "expires_at": p.expires_at, "views": 0}
        )

    def get(self, slug: str) -> Published | None:
        snap = self.docs.document(slug).get()
        return self._read(slug, snap.to_dict() or {}) if snap.exists else None

    def count_view(self, slug: str) -> None:
        self.docs.document(slug).update({"views": self._increment(1)})

    def expire(self, slug: str, now: datetime) -> bool:
        p = self.get(slug)
        if p is None:
            return False
        self.docs.document(slug).update({"expires_at": min(now, p.expires_at)})
        return True

    def all(self) -> list[Published]:
        return [self._read(s.id, s.to_dict() or {}) for s in self.docs.stream()]


def store_from_env() -> Store | None:
    """FIT_STORE is the switch: unset or "off", every brief address is a 404 and Firestore is never called."""
    kind = os.environ.get("FIT_STORE", "").strip().lower()
    if kind == "firestore":
        return FirestoreStore(os.environ.get("GUIDE_GCP_PROJECT") or None, os.environ.get("FIT_DATABASE", "guestbook"))
    if kind and kind != "off":
        raise ValueError(f"FIT_STORE must be 'firestore', 'off' or unset, not {kind!r}")
    return None
