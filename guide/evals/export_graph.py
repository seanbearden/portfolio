"""Writes the Guide's real graph, and three requests stepped through it, for figure F8.

The nodes and edges come from the compiled LangGraph, so the figure cannot
drift from the code: ``tests/test_export_graph.py`` rebuilds the export and
compares. The three sample requests run through the same compiled graph with a
scripted model in place of the real one (no network, no cost), which is how the
unit tests drive it too. The verifier's decisions in them are real.

    cd guide && python -m evals.export_graph   # writes ../content/data/guide-graph.json
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from guide_service.corpus import Corpus, Passage
from guide_service.graph import build_graph
from guide_service.model import Draft

OUT = Path(__file__).resolve().parents[2] / "content" / "data" / "guide-graph.json"

PASSAGES = [
    Passage(
        id="figure:F9",
        kind="figure",
        title="Cohort maturation: judging a rule too early",
        text="A lending rule judged on young cohorts looks better than it is. Synthetic data.",
        url="/lab#F9",
        pages=("/lab",),
    ),
    Passage(
        id="page:/gaia-scrum",
        kind="page",
        title="GAIA Scrum",
        text="GAIA Scrum is Generative AI Augmented Scrum. A named human approves every irreversible step.",
        url="/gaia-scrum",
        pages=("/gaia-scrum",),
    ),
]

SAMPLES: list[dict[str, Any]] = [
    {
        "key": "answered",
        "label": "A question the site answers",
        "question": "Why does a lending rule look better on young cohorts?",
        "draft": Draft(kind="answer", text="Loans in a young cohort have not had time to default.", cites=["figure:F9"], tool_calls=[]),
    },
    {
        "key": "invented-number",
        "label": "The model invents a number",
        "question": "How many cohorts does the lending rule figure need?",
        "draft": Draft(kind="answer", text="It needs 48 cohorts.", cites=["figure:F9"], tool_calls=[]),
    },
    {
        "key": "off-topic",
        "label": "Nothing on the site matches",
        "question": "Best pizza near Naples?",
        "draft": None,
    },
]


class Scripted:
    """Stands in for the model: returns one fixed draft."""

    def __init__(self, draft: Draft | None) -> None:
        self._draft = draft

    def draft(self, *_: Any) -> tuple[Draft, dict[str, Any]]:
        if self._draft is None:
            raise AssertionError("the graph should have declined before calling the model")
        return self._draft, {"model": "scripted"}


def run_sample(corpus: Corpus, sample: dict[str, Any]) -> dict[str, Any]:
    graph = build_graph(corpus, Scripted(sample["draft"]))
    path, state = [], {}
    for update in graph.stream({"question": sample["question"], "page": "/lab", "tools": [], "history": [], "trace": []}):
        for node, out in update.items():
            path.append(node)
            state.update(out)
    result = state["result"]
    return {
        "key": sample["key"],
        "label": sample["label"],
        "question": sample["question"],
        "path": path,
        "drafted": sample["draft"].text if sample["draft"] else None,
        "kept": [p.id for p in state.get("passages", [])],
        "outcome": result["kind"],
        "declined_by": result.get("declined_by"),
    }


def export() -> dict[str, Any]:
    corpus = Corpus(PASSAGES)
    drawn = build_graph(corpus, Scripted(None)).get_graph()
    return {
        "source": "guide/guide_service/graph.py",
        "nodes": sorted(n for n in drawn.nodes),
        "edges": sorted(
            ({"from": e.source, "to": e.target, "conditional": bool(e.conditional)} for e in drawn.edges),
            key=lambda e: (e["from"], e["to"]),
        ),
        "samples": [run_sample(corpus, s) for s in SAMPLES],
    }


if __name__ == "__main__":
    OUT.write_text(json.dumps(export(), indent=1) + "\n")
    print(f"wrote {OUT}")
