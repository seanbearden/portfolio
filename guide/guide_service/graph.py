"""The Guide as a LangGraph: retrieve -> draft -> verify.

Cite-or-decline is enforced here, in code, not left to the prompt:
- a draft with no citation to a retrieved passage becomes a decline;
- a number not found in a cited passage becomes a decline;
- a tool call to a tool the page did not offer, or with arguments outside its
  schema, is dropped.
Every step appends to ``trace``, which the page shows in the trace drawer (F25).
"""

from __future__ import annotations

import json
import re
import time
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph

from .corpus import Corpus, Passage
from .model import Answerer, Draft, ToolSpec

DECLINE_TEXT = (
    "I can't answer that from what's on this site. The evidence page lists everything the site claims, "
    "with sources, and the contact page reaches Sean directly."
)
MIN_SCORE = 1.0  # below this, retrieval found nothing worth drafting from
_NUMBER = re.compile(r"(?<![\w.])\d[\d,]*(?:\.\d+)?%?")


class GuideState(TypedDict, total=False):
    question: str
    page: str
    history: list[dict[str, str]]
    tools: list[ToolSpec]
    passages: list[Passage]
    draft: Draft
    result: dict[str, Any]
    trace: list[dict[str, Any]]


def _norm_number(s: str) -> str:
    return s.replace(",", "").rstrip("%")


def unsourced_numbers(text: str, sources: list[Passage]) -> list[str]:
    """Numbers in ``text`` that appear in none of ``sources`` (commas and % ignored)."""
    have = {_norm_number(m) for p in sources for m in _NUMBER.findall(f"{p.title} {p.text}")}
    return [m for m in _NUMBER.findall(text) if _norm_number(m) not in have]


def check_tool_call(name: str, args_json: str, tools: list[ToolSpec]) -> tuple[dict[str, Any] | None, str | None]:
    """Validates a drafted tool call against the page's tool specs. Returns (args, error)."""
    spec = next((t for t in tools if t.name == name), None)
    if spec is None:
        return None, f"{name} is not offered on this page"
    try:
        args = json.loads(args_json)
    except json.JSONDecodeError:
        return None, f"{name}: arguments are not JSON"
    if not isinstance(args, dict):
        return None, f"{name}: arguments must be an object"
    for key, p in spec.parameters.items():
        if key not in args:
            return None, f"{name}: missing {key}"
        v = args[key]
        if p["type"] == "string":
            if not isinstance(v, str) or ("enum" in p and v not in p["enum"]):
                return None, f"{name}: bad {key}"
        else:
            if isinstance(v, bool) or not isinstance(v, (int, float)):
                return None, f"{name}: {key} must be a number"
            if p["type"] == "integer" and not float(v).is_integer():
                return None, f"{name}: {key} must be an integer"
            if ("minimum" in p and v < p["minimum"]) or ("maximum" in p and v > p["maximum"]):
                return None, f"{name}: {key} out of range"
    extra = set(args) - set(spec.parameters)
    if extra:
        return None, f"{name}: unknown arguments {sorted(extra)}"
    return args, None


def build_graph(corpus: Corpus, answerer: Answerer, k: int = 6):
    def retrieve(state: GuideState) -> GuideState:
        t0 = time.perf_counter()
        hits = corpus.search(state["question"], k=k, page=state.get("page"))
        kept = [p for p, s in hits if s >= MIN_SCORE]
        step = {
            "step": "retrieve",
            "ms": round((time.perf_counter() - t0) * 1000, 1),
            "hits": [{"id": p.id, "score": round(s, 2)} for p, s in hits],
            "kept": [p.id for p in kept],
        }
        return {"passages": kept, "trace": [*state.get("trace", []), step]}

    def draft(state: GuideState) -> GuideState:
        t0 = time.perf_counter()
        d, meta = answerer.draft(
            state["question"], state.get("history", []), state["passages"], state.get("tools", []), state.get("page", "/")
        )
        step = {"step": "draft", "ms": round((time.perf_counter() - t0) * 1000, 1), "kind": d.kind, "cites": d.cites, **meta}
        return {"draft": d, "trace": [*state["trace"], step]}

    def verify(state: GuideState) -> GuideState:
        d = state["draft"]
        by_id = {p.id: p for p in state["passages"]}
        checks: list[dict[str, Any]] = []
        cited = [by_id[c] for c in dict.fromkeys(d.cites) if c in by_id]
        invented = [c for c in d.cites if c not in by_id]
        if invented:
            checks.append({"check": "citations_retrieved", "ok": False, "dropped": invented})

        tool_calls: list[dict[str, Any]] = []
        for tc in d.tool_calls:
            args, err = check_tool_call(tc.name, tc.args_json, state.get("tools", []))
            if err:
                checks.append({"check": "tool_call", "ok": False, "error": err})
            else:
                tool_calls.append({"name": tc.name, "args": args})

        declined_by: str | None = None
        if d.kind == "decline" or not d.text.strip():
            declined_by = "model"
        elif not cited:
            declined_by = "no_citation"
        else:
            loose = unsourced_numbers(d.text, cited)
            checks.append({"check": "numbers_sourced", "ok": not loose, **({"unsourced": loose} if loose else {})})
            if loose:
                declined_by = "unsourced_number"

        if declined_by:
            result = {"kind": "decline", "text": DECLINE_TEXT, "citations": [], "tool_calls": tool_calls, "declined_by": declined_by}
        else:
            result = {
                "kind": "answer",
                "text": d.text.strip(),
                "citations": [{"id": p.id, "title": p.title, "url": p.url} for p in cited],
                "tool_calls": tool_calls,
            }
        step = {"step": "verify", "checks": checks, "outcome": result["kind"], **({"declined_by": declined_by} if declined_by else {})}
        return {"result": result, "trace": [*state["trace"], step]}

    def nothing_found(state: GuideState) -> GuideState:
        result = {"kind": "decline", "text": DECLINE_TEXT, "citations": [], "tool_calls": [], "declined_by": "no_passages"}
        return {"result": result, "trace": [*state["trace"], {"step": "verify", "outcome": "decline", "declined_by": "no_passages"}]}

    g = StateGraph(GuideState)
    g.add_node("retrieve", retrieve)
    g.add_node("draft", draft)
    g.add_node("verify", verify)
    g.add_node("nothing_found", nothing_found)
    g.add_edge(START, "retrieve")
    g.add_conditional_edges("retrieve", lambda s: "draft" if s["passages"] else "nothing_found", ["draft", "nothing_found"])
    g.add_edge("draft", "verify")
    g.add_edge("verify", END)
    g.add_edge("nothing_found", END)
    return g.compile()
