"""Figure F8 draws the Guide's graph from a committed export; keep the two in step."""

import json

from evals.export_graph import OUT, export


def test_committed_export_matches_the_graph():
    assert json.loads(OUT.read_text()) == export(), "re-run python -m evals.export_graph"


def test_samples_show_an_answer_and_both_kinds_of_decline():
    got = {s["key"]: (s["outcome"], s["declined_by"], s["path"]) for s in export()["samples"]}
    assert got["answered"] == ("answer", None, ["retrieve", "draft", "verify"])
    assert got["invented-number"] == ("decline", "unsourced_number", ["retrieve", "draft", "verify"])
    assert got["off-topic"] == ("decline", "no_passages", ["retrieve", "nothing_found"])
