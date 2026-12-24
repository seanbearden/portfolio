"""The read-only evidence MCP server: what it exposes, what it withholds, and its limits. No network, no model."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import pytest
import yaml
from fastapi.testclient import TestClient

from guide_service import app as app_module
from guide_service import evidence_mcp
from guide_service.app import RateLimiter
from guide_service.corpus import Corpus, Passage, load_corpus
from guide_service.evidence_mcp import EvidenceMount, public_only

REPO = Path(__file__).resolve().parents[2]
BUILT = REPO / "site" / "dist" / "guide" / "corpus.json"
HEADERS = {"accept": "application/json, text/event-stream", "content-type": "application/json", "x-guide-client": "198.51.100.9"}
DETAIL = {
    "period": "Feb 2026 – present",
    "strength": "Public artifact",
    "skills": ["Go"],
    "figures": [{"value": "125", "as_of": "2026-12-13"}],
    "sources": [{"title": "GitHub search", "url": "https://github.com/search", "read": "2026-12-13"}],
}


def passage(id: str, text: str, visibility: str = "public", **over: Any) -> Passage:
    kind = id.split(":")[0]
    return Passage(id=id, kind=kind, title=text, text=text, url=f"/evidence#{id}", visibility=visibility, **over)


CORPUS = Corpus(
    [
        passage("claim:orchestrator", "Contributor to an orchestration harness with 125 merged pull requests.", detail=DETAIL),
        passage("claim:synthetic", "Orchestration of underwriting pilots.", "synthetic-only", detail=DETAIL),
        passage("claim:private", "Orchestration for a private client.", "private", detail=DETAIL),
        passage("claim:unmarked", "Orchestration with no mark at all.", ""),
        passage("page:/about", "Orchestration background and experience."),
        passage("figure:F3", "Who decides what when orchestration meets review."),
        passage("page:/quoting", "Orchestration page that quotes a withheld claim.", "synthetic-only"),
        # Enough unrelated text that a word's rarity (BM25's idf) is realistic.
        *(passage(f"page:/filler-{i}", f"Unrelated note number {i} on gardening.") for i in range(30)),
    ]
)
ABOUT_IT = {"claim:orchestrator", "page:/about", "figure:F3"}  # the public passages on orchestration


@pytest.fixture()
def client(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(app_module, "get_corpus", lambda: CORPUS)
    monkeypatch.setattr(app_module, "evidence_limiter", RateLimiter(per_window=20, window_s=600, daily_cap=1000))
    with TestClient(app_module.app) as c:
        yield c


def rpc(client: TestClient, method: str, params: dict[str, Any] | None = None, path: str = evidence_mcp.PATH) -> dict[str, Any]:
    r = client.post(path, headers=HEADERS, json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}})
    assert r.status_code == 200, r.text
    return r.json()["result"]


def call(client: TestClient, name: str, **args: Any) -> dict[str, Any]:
    return rpc(client, "tools/call", {"name": name, "arguments": args})


def test_offers_two_read_only_tools_and_nothing_from_the_guestbook(client: TestClient) -> None:
    tools = {t["name"]: t for t in rpc(client, "tools/list")["tools"]}
    assert set(tools) == {"search_evidence", "get_claim"}
    for t in tools.values():
        assert t["annotations"]["readOnlyHint"] is True and "ctx" not in t["inputSchema"]["properties"]
    # And the guestbook's own server is unchanged.
    assert {t["name"] for t in rpc(client, "tools/list", path="/mcp")["tools"]} == {"read_guestbook", "sign_guestbook"}


def test_search_returns_public_passages_only(client: TestClient) -> None:
    out = call(client, "search_evidence", query="orchestration", limit=10)["structuredContent"]["results"]
    assert {r["id"] for r in out} == ABOUT_IT
    assert all(r["url"].startswith("https://seanbearden.com/") for r in out)


def test_filter_fails_closed() -> None:
    assert {p.id for p in public_only(CORPUS).passages if "filler" not in p.id} == ABOUT_IT


def test_kind_and_limit(client: TestClient) -> None:
    pages = call(client, "search_evidence", query="background experience", kind="page")["structuredContent"]["results"]
    assert [r["id"] for r in pages] == ["page:/about"]
    figures = call(client, "search_evidence", query="orchestration", kind="figure", limit=1)["structuredContent"]["results"]
    assert [r["id"] for r in figures] == ["figure:F3"]  # the limit applies after the kind filter
    for bad in ({"query": ""}, {"query": "x" * 301}, {"query": "x", "limit": 11}, {"query": "x", "kind": "private"}):
        assert call(client, "search_evidence", **bad)["isError"] is True


def test_nothing_found_is_an_empty_list(client: TestClient) -> None:
    out = call(client, "search_evidence", query="zzzz qqqq")
    assert out["structuredContent"] == {"results": []} and not out.get("isError")


@pytest.mark.parametrize("id", ["claim:orchestrator", "orchestrator"])
def test_get_claim_carries_dates_and_sources(client: TestClient, id: str) -> None:
    got = call(client, "get_claim", id=id)["structuredContent"]
    assert got["id"] == "claim:orchestrator" and "125" in got["claim"]
    assert {k: got[k] for k in DETAIL} == DETAIL


def test_a_withheld_claim_looks_like_an_unknown_one(client: TestClient) -> None:
    answers = [call(client, "get_claim", id=i) for i in ("claim:nope", "claim:synthetic", "claim:private", "claim:unmarked", "page:/about")]
    assert all(a["isError"] for a in answers)
    assert len({a["content"][0]["text"] for a in answers}) == 1


def test_calls_are_limited_per_address_and_listing_is_free(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(app_module, "evidence_limiter", RateLimiter(per_window=2, window_s=600, daily_cap=1000))
    guide_before = app_module.limiter.today
    for _ in range(2):
        assert not call(client, "search_evidence", query="orchestration").get("isError")
    over = call(client, "get_claim", id="orchestrator")
    assert over["isError"] and "Too many requests" in over["content"][0]["text"]
    assert rpc(client, "tools/list")["tools"]
    assert app_module.limiter.today == guide_before  # the Guide's own allowance is untouched


def test_get_is_refused_rather_than_held_open(client: TestClient) -> None:
    assert client.get(evidence_mcp.PATH, headers=HEADERS).status_code == 405


def test_an_oversized_body_is_refused(client: TestClient) -> None:
    r = client.post(evidence_mcp.PATH, headers=HEADERS, content=b'{"x":"' + b"a" * evidence_mcp.MAX_BODY_BYTES + b'"}')
    assert r.status_code == 413


def test_the_query_is_not_logged(client: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level("INFO"):
        call(client, "search_evidence", query="orchestration sekrit")
    assert "search_evidence" in caplog.text and "sekrit" not in caplog.text


def test_a_broken_corpus_leaves_the_app_up(monkeypatch: pytest.MonkeyPatch) -> None:
    def broken() -> Corpus:
        raise FileNotFoundError("corpus.json")

    monkeypatch.setattr(app_module, "evidence", EvidenceMount(broken, lambda _: True))
    with TestClient(app_module.app):
        pass


@pytest.mark.skipif(not BUILT.exists(), reason="run `npm run build` in site/ first")
def test_the_built_corpus_exposes_exactly_the_ledgers_public_claims() -> None:
    """End to end against the ledger's own YAML, not the build's word for it."""
    claims = [c for f in (REPO / "content" / "ledger").glob("*.yaml") for c in yaml.safe_load(f.read_text("utf-8")).get("claims", [])]
    public = {f"claim:{c['id']}" for c in claims if c["visibility"] == "public"}
    withheld = [c for c in claims if c["visibility"] != "public"]
    assert public and withheld
    shown = public_only(load_corpus(BUILT)).passages
    assert {p.id for p in shown if p.kind == "claim"} == public
    assert all(p.detail["sources"] for p in shown if p.kind == "claim")
    text = re.sub(r"\s+", " ", json.dumps([[p.title, p.text, p.detail] for p in shown], ensure_ascii=False))
    for c in withheld:
        assert re.sub(r"\s+", " ", c["claim"]).strip() not in text, c["id"]
