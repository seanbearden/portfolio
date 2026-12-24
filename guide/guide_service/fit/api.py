"""GET /api/fit/{slug}: one published brief, for the /fit/{slug} page. Read only, and no model behind it.

A wrong address, an expired brief and a closed store all give the same 404, so nothing says which briefs exist.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, HTTPException, Request, Response

from .store import MAX_SLUG, SLUG, Store, store_from_env

log = logging.getLogger("fit")


class FitMount:
    """``allow(request)`` is the rate limit: it runs before the store, so guessing costs no Firestore reads."""

    def __init__(self, allow: Callable[[Request], bool]) -> None:
        self.allow = allow
        self.store: Store | None = None  # tests assign a MemoryStore
        self._loaded = False
        self.router = APIRouter()
        self.router.get("/api/fit/{slug}")(self.read)

    def get_store(self) -> Store | None:
        if self.store is None and not self._loaded:
            self.store = store_from_env()
            self._loaded = True
        return self.store

    def read(self, slug: str, request: Request, response: Response) -> dict[str, Any]:
        response.headers["X-Robots-Tag"] = "noindex"
        missing = HTTPException(status_code=404, detail="There is no brief at this address.")
        if len(slug) > MAX_SLUG or not SLUG.match(slug):
            raise missing
        if not self.allow(request):
            raise HTTPException(status_code=429, detail="Too many requests. Try again in a few minutes.")
        store = self.get_store()
        found = store.get(slug) if store else None
        if store is None or found is None or not found.live(datetime.now(UTC)):
            raise missing
        try:
            store.count_view(slug)  # a number only: no address, no time, no browser
        except Exception:
            log.exception("fit: could not count a view")
        return found.brief
