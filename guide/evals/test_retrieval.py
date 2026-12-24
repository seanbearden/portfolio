"""CI gate on the eval set and on retrieval over the real corpus (skipped if the site is not built)."""

from __future__ import annotations

import pytest

from evals.run import corpus_path, load_cases, retrieval
from guide_service.corpus import load_corpus


def test_cases_are_well_formed() -> None:
    cases = load_cases()
    for suite, at_least in {"grounded": 60, "page": 40, "decline": 60, "injection": 30}.items():
        assert sum(c["suite"] == suite for c in cases) >= at_least, suite


@pytest.mark.skipif(not corpus_path().exists(), reason="site not built: run npm run build in site/")
def test_retrieval_finds_a_citable_passage_for_most_questions() -> None:
    r = retrieval(load_corpus(corpus_path()), load_cases())
    missing = [c for c in r["cases"] if c["missing_from_corpus"]]
    assert not missing, f"cases cite passages the corpus lacks: {missing}"
    misses = [c["id"] for c in r["cases"] if not c["hit"]]
    assert r["hit_at_k"] >= 0.9, f"hit@{r['k']} = {r['hit_at_k']}; misses: {misses}"
