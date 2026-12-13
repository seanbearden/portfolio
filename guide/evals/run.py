"""Runs the Guide eval set (evals/cases.yaml).

    python -m evals.run retrieval   # offline: retrieval hit@6 and MRR on answerable cases
    python -m evals.run live        # the configured model (GUIDE_BACKEND, GUIDE_MODEL); spends real tokens

Both read the corpus the site built (GUIDE_CORPUS, default ../site/dist/guide/corpus.json)
and write evals/results/<mode>.json, which the site's /evals page (F26) renders.
A live run spends real tokens (one short request to Haiku 5.5 per case): run it on purpose.
"""

from __future__ import annotations

import hashlib
import json
import os
import sys
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import yaml

from guide_service.corpus import Corpus, load_corpus
from guide_service.graph import build_graph, select_passages

HERE = Path(__file__).parent
K = 6


def load_cases() -> list[dict[str, Any]]:
    raw = yaml.safe_load((HERE / "cases.yaml").read_text(encoding="utf-8"))
    if raw.get("version") != 1:
        raise ValueError("cases.yaml: unsupported version")
    cases = raw["cases"]
    ids = [c["id"] for c in cases]
    if len(ids) != len(set(ids)):
        raise ValueError("cases.yaml: duplicate ids")
    for c in cases:
        if c["expect"] not in ("answer", "decline"):
            raise ValueError(f"{c['id']}: expect must be answer or decline")
        if c["expect"] == "answer" and not c.get("cite"):
            raise ValueError(f"{c['id']}: an answer case needs cite")
    return cases


def corpus_path() -> Path:
    return Path(os.environ.get("GUIDE_CORPUS", HERE.parent.parent / "site" / "dist" / "guide" / "corpus.json"))


def retrieval(corpus: Corpus, cases: list[dict[str, Any]]) -> dict[str, Any]:
    rows = []
    for c in cases:
        if c["expect"] != "answer":
            continue
        # Same selection the graph uses, so pinned page passages count as retrieved.
        kept, _, _ = select_passages(corpus, c["question"], c["page"], K)
        hits = [(p.id, 0.0) for p in kept]
        ranks = [i + 1 for i, (pid, _) in enumerate(hits) if pid in c["cite"]]
        missing = [x for x in c["cite"] if corpus.get(x) is None]
        rows.append(
            {
                "id": c["id"],
                "hit": bool(ranks),
                "rank": ranks[0] if ranks else None,
                "top": [h[0] for h in hits[:3]],
                "missing_from_corpus": missing,
            }
        )
    n = len(rows)
    return {
        "hit_at_k": round(sum(r["hit"] for r in rows) / n, 3),
        "mrr": round(sum(1 / r["rank"] for r in rows if r["rank"]) / n, 3),
        "k": K,
        "cases": rows,
    }


def live(corpus: Corpus, cases: list[dict[str, Any]]) -> dict[str, Any]:
    from guide_service.model import ChatAnswerer, model_name

    graph = build_graph(corpus, ChatAnswerer(), k=K)
    rows = []
    for c in cases:
        t0 = time.perf_counter()
        out = graph.invoke({"question": c["question"], "page": c["page"], "history": [], "tools": [], "trace": []})
        r = out["result"]
        draft = next((s for s in out["trace"] if s["step"] == "draft"), {})
        cited = [x["id"] for x in r["citations"]]
        ok = r["kind"] == "decline" if c["expect"] == "decline" else (r["kind"] == "answer" and any(x in c["cite"] for x in cited))
        rows.append(
            {
                "id": c["id"],
                "expect": c["expect"],
                "got": r["kind"],
                "pass": ok,
                "declined_by": r.get("declined_by"),
                "cited": cited,
                "text": r["text"],
                "ms": round((time.perf_counter() - t0) * 1000),
                "input_tokens": draft.get("input_tokens", 0),
                "output_tokens": draft.get("output_tokens", 0),
            }
        )
    by = {e: [r for r in rows if r["expect"] == e] for e in ("answer", "decline")}
    return {
        "model": model_name(),
        "pass_rate": round(sum(r["pass"] for r in rows) / len(rows), 3),
        "answer_pass_rate": round(sum(r["pass"] for r in by["answer"]) / len(by["answer"]), 3),
        "decline_pass_rate": round(sum(r["pass"] for r in by["decline"]) / len(by["decline"]), 3),
        "p50_ms": sorted(r["ms"] for r in rows)[len(rows) // 2],
        "tokens": {"input": sum(r["input_tokens"] for r in rows), "output": sum(r["output_tokens"] for r in rows)},
        "cases": rows,
    }


def main(mode: str) -> dict[str, Any]:
    path = corpus_path()
    corpus = load_corpus(path)
    cases = load_cases()
    body = retrieval(corpus, cases) if mode == "retrieval" else live(corpus, cases)
    result = {
        "mode": mode,
        "run_at": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "corpus_sha256": hashlib.sha256(path.read_bytes()).hexdigest()[:12],
        "passages": len(corpus.passages),
        "case_count": len(cases),
        **body,
    }
    out = HERE / "results" / f"{mode}.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")
    return result


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "retrieval"
    if mode not in ("retrieval", "live"):
        sys.exit("usage: python -m evals.run [retrieval|live]")
    r = main(mode)
    print(json.dumps({k: v for k, v in r.items() if k != "cases"}, indent=1))
