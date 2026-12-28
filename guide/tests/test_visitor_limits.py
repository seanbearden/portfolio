"""One visitor must not be able to spend what is meant for everybody, or take one part of the service down with another.

No network, no key, no model.
"""

from __future__ import annotations

import contextlib
import json
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from starlette.requests import Request
from test_guestbook import NOW, CountingStore, book, req

from guide_service import app as app_module
from guide_service.client import client_key
from guide_service.corpus import load_corpus
from guide_service.guestbook.api import GuestbookMount
from guide_service.guestbook.core import ATTEMPTS_PER_INSTANCE_PER_DAY, PER_ADDRESS_PER_DAY, TooMany
from guide_service.model import Draft

FIXTURE = Path(__file__).parent / "fixtures" / "corpus.json"


def seen_as(address: str, header: str = "x-guide-client") -> str:
    return client_key(Request({"type": "http", "headers": [(header.encode(), address.encode())], "client": ("192.0.2.1", 1)}))


# Who counts as one visitor ---------------------------------------------------------


def test_every_address_of_one_ipv6_network_is_one_visitor() -> None:
    """A home or a server holds a whole /64, 2^64 addresses. Counted singly, no per-address limit holds."""
    one = seen_as("2001:db8:1:2::1")
    assert one == seen_as("2001:db8:1:2:ffff:ffff:ffff:ffff") == seen_as("2001:0DB8:0001:0002::7")
    assert one != seen_as("2001:db8:1:3::1")


def test_an_ipv4_visitor_is_the_same_visitor_in_ipv6_dress() -> None:
    assert seen_as("::ffff:203.0.113.7") == seen_as("203.0.113.7") == "203.0.113.7"
    assert seen_as("::ffff:203.0.113.7") != seen_as("::ffff:203.0.113.8")


def test_a_forwarded_chain_counts_its_last_address() -> None:
    assert seen_as("198.51.100.1, 203.0.113.7", header="x-forwarded-for") == "203.0.113.7"
    assert seen_as("") == "192.0.2.1"


def test_a_made_up_address_stays_short_in_memory() -> None:
    assert len(seen_as("x" * 30_000)) <= 64


# The Guide -------------------------------------------------------------------------


def test_one_visitor_cannot_use_up_the_guides_whole_day() -> None:
    lim = app_module.RateLimiter(per_window=20, window_s=600, daily_cap=500, per_day=100)
    taken = sum(lim.allow("greedy", now=t) for t in range(0, 86_400, 20))
    assert taken == 100
    assert lim.allow("someone else", now=86_399)
    assert lim.allow("greedy", now=86_400 + 700)  # a new day


def test_the_live_limiter_leaves_room_for_others() -> None:
    assert app_module.limiter.per_day is not None
    assert app_module.limiter.per_day <= app_module.limiter.daily_cap / 4


class Recorder:
    calls = 0

    def draft(self, *_: Any, **__: Any) -> tuple[Draft, dict[str, Any]]:
        Recorder.calls += 1
        return Draft(kind="decline", text="", cites=[], tool_calls=[]), {"model": "fake"}


@pytest.fixture
def client() -> Iterator[TestClient]:
    Recorder.calls = 0
    app_module.app.dependency_overrides[app_module.get_corpus] = lambda: load_corpus(FIXTURE)
    app_module.app.dependency_overrides[app_module.get_answerer] = Recorder
    yield TestClient(app_module.app, headers={"x-guide-client": "198.51.100.200"})
    app_module.app.dependency_overrides.clear()


def big_question(size: int) -> bytes:
    tool = {"name": "t", "figure": "F9", "description": "d", "parameters": {"n": {"type": "string", "description": "x" * size}}}
    return json.dumps({"question": "Gas Town pull requests merged?", "tools": [tool]}).encode()


@pytest.mark.parametrize("chunked", [False, True])
def test_a_huge_question_never_reaches_the_model(client: TestClient, chunked: bool) -> None:
    """nginx stops these at 32 KB, but the service has an address of its own and the model bills by length."""
    raw = big_question(200_000)
    body: Any = (raw[i : i + 10_000] for i in range(0, len(raw), 10_000)) if chunked else raw
    r = client.post("/api/guide", content=body, headers={"content-type": "application/json"})
    assert r.status_code == 413
    assert Recorder.calls == 0


@pytest.mark.parametrize("chunked", [False, True])
def test_a_question_with_a_page_of_figure_tools_still_fits(client: TestClient, chunked: bool) -> None:
    raw = big_question(20_000)
    body: Any = iter([raw[:9_000], raw[9_000:]]) if chunked else raw
    assert client.post("/api/guide", content=body, headers={"content-type": "application/json"}).status_code == 200


# The guestbook -----------------------------------------------------------------------


def test_one_address_cannot_close_the_guestbook_for_the_rest() -> None:
    b = book(CountingStore())
    for _ in range(ATTEMPTS_PER_INSTANCE_PER_DAY + 100):
        with contextlib.suppress(TooMany):
            b.sign(req(b), "203.0.113.7", now=NOW)
    assert b.sign(req(b), "198.51.100.77", now=NOW).name == "Claude"


def test_a_refused_address_hears_why_and_costs_nothing_more() -> None:
    store = CountingStore()
    b = book(store)
    for _ in range(PER_ADDRESS_PER_DAY + 1):
        with contextlib.suppress(TooMany):
            b.sign(req(b), "203.0.113.7", now=NOW)
    seen = store.ops
    with pytest.raises(TooMany, match="This address has signed"):
        b.sign(req(b), "203.0.113.7", now=NOW)
    assert store.ops == seen


def test_the_guestbook_opens_without_a_corpus(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GUIDE_CORPUS", "/nowhere/corpus.json")
    monkeypatch.setenv("GUESTBOOK_STORE", "memory")
    app_module.get_corpus.cache_clear()
    try:
        b = GuestbookMount(app_module.figure_titles).get_book()
    finally:
        app_module.get_corpus.cache_clear()
    assert b.open and "family name" in b.challenge().question


def test_without_a_model_key_the_guestbook_holds_entries_for_a_person(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GUESTBOOK_STORE", "memory")
    monkeypatch.setenv("GUESTBOOK_PUBLISH", "screen")
    monkeypatch.setenv("GUIDE_BACKEND", "anthropic")
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    b = GuestbookMount(lambda: []).get_book()
    assert b.sign(req(b), "203.0.113.7", now=NOW).status == "pending"
    assert "until a person approves" in b.description()["review"]


def test_a_misspelled_publish_mode_still_stops_the_guestbook(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GUESTBOOK_STORE", "memory")
    monkeypatch.setenv("GUESTBOOK_PUBLISH", "scren")
    with pytest.raises(ValueError, match="GUESTBOOK_PUBLISH"):
        GuestbookMount(lambda: []).get_book()
