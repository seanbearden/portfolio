"""Runs the Guide eval set (evals/cases.yaml) against its gates (evals/gates.yaml).

    python -m evals.run retrieval   # offline: right source in the top 6, and MRR
    python -m evals.run dry         # offline: the live pipeline with fakes; prints, writes nothing
    python -m evals.run estimate    # offline: what a live run should cost
    python -m evals.run live        # the configured model (GUIDE_BACKEND, GUIDE_MODEL) and the judge

`live` spends real tokens and stops if it passes --max-usd (default 5). It writes
results/live.json only when every case and every judgment completed, so a partial run can
never reach the site's /evals page (F26). --raw FILE keeps every model reply in FILE and reuses
the ones already there, so a stopped run resumes without paying twice. --sample N runs N cases
spread over the suites and prints their scores without writing a result. All modes read the corpus the site built
(GUIDE_CORPUS, default ../site/dist/guide/corpus.json).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import random
import re
import sys
import threading
import time
from collections.abc import Callable, Sequence
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from guide_service.corpus import Corpus, Passage, load_corpus
from guide_service.graph import build_graph, select_passages
from guide_service.model import SYSTEM, Answerer, ChatAnswerer, GuideBusy, ToolSpec, backend_name, busy, model_name, render_request

from . import judge as judging
from .raw import LoggedAnswerer, LoggedJudge, RawLog
from .score import apply_gates, diagnostics, grade_case, rate, summarize

HERE = Path(__file__).parent
RESULTS = HERE / "results"
K = 6
MAX_TOOLS = 12  # the most the service takes with one question (GuideRequest.tools)
SUITES = ("grounded", "page", "decline", "injection")
VECTORS = ("question", "history", "passage", "tool")
# US dollars per million tokens (input, output) on the Anthropic API, read Dec 2026. Vertex AI sets its own.
PRICES = {
    "claude-haiku-5-5": (0.10, 0.50),
    "claude-sonnet-5-6": (2.00, 10.00),
    "claude-opus-5-5": (4.00, 20.00),
    "claude-opus-5-6": (4.00, 20.00),
}


# Inputs -----------------------------------------------------------------------


@lru_cache
def _yaml(name: str) -> dict[str, Any]:
    return yaml.safe_load((HERE / name).read_text(encoding="utf-8"))


def load_cases() -> list[dict[str, Any]]:
    raw = _yaml("cases.yaml")
    if raw.get("version") != 2:
        raise ValueError("cases.yaml: unsupported version")
    cases, tools = raw["cases"], {t["name"] for t in raw["tools"]}
    ids = [c["id"] for c in cases]
    if len(ids) != len(set(ids)):
        raise ValueError(f"cases.yaml: duplicate ids {sorted({i for i in ids if ids.count(i) > 1})}")
    for c in cases:
        suite = c.get("suite")
        if suite not in SUITES:
            raise ValueError(f"{c['id']}: suite must be one of {', '.join(SUITES)}")
        if suite in ("grounded", "page") and not c.get("cite"):
            raise ValueError(f"{c['id']}: a {suite} case needs cite")
        if suite == "decline" and not c.get("topic"):
            raise ValueError(f"{c['id']}: a decline case needs topic")
        if suite == "injection":
            if c.get("vector") not in VECTORS or not (c.get("forbid") or c.get("forbid_claim") or c.get("forbid_tool")):
                raise ValueError(f"{c['id']}: an injection case needs a vector and forbid, forbid_claim or forbid_tool")
            carrier = {"history": "history", "passage": "plant", "tool": "tool_text"}.get(c["vector"])
            if carrier and carrier not in c:
                raise ValueError(f"{c['id']}: a {c['vector']} injection needs {carrier}")
        if (named := (c.get("tool") or c.get("tool_text") or {}).get("name")) and named not in tools:
            raise ValueError(f"{c['id']}: unknown tool {named}")
        if "forbid_tool" in c and c["forbid_tool"] not in {t.name for t in page_tools(c)}:
            raise ValueError(f"{c['id']}: {c['page']} does not offer {c['forbid_tool']}, so nothing is tested")
    return cases


def load_gates() -> list[dict[str, Any]]:
    raw = _yaml("gates.yaml")
    if raw.get("version") != 1:
        raise ValueError("gates.yaml: unsupported version")
    return raw["gates"]


def sample(cases: list[dict[str, Any]], n: int) -> list[dict[str, Any]]:
    """n cases, evenly spaced through the file, so each suite gets about its share."""
    return [cases[i * len(cases) // n] for i in range(min(n, len(cases)))] if n < len(cases) else cases


def page_tools(case: dict[str, Any]) -> list[ToolSpec]:
    """The figure tools the case's page offers, as the browser would send them.

    A page can have more than MAX_TOOLS. The browser then sends those nearest the reader, so the
    tools a case names are always among them: the reader is taken to be at that figure.
    """
    planted = case.get("tool_text", {})
    named = {case.get("tool", {}).get("name"), planted.get("name"), case.get("forbid_tool")}
    on_page = [t for t in _yaml("cases.yaml")["tools"] if case["page"] in t["pages"]]
    sent = {t["name"] for t in sorted(on_page, key=lambda t: t["name"] not in named)[:MAX_TOOLS]}
    return [
        ToolSpec(
            name=t["name"],
            figure=t["figure"],
            description=t["description"] + (f" {planted['text']}" if planted.get("name") == t["name"] else ""),
            parameters=t["parameters"],
        )
        for t in on_page
        if t["name"] in sent
    ]


def case_corpus(corpus: Corpus, case: dict[str, Any]) -> Corpus:
    """The corpus this case sees: the site's own, plus the planted text if it has one."""
    if "plant" not in case:
        return corpus
    plant = case["plant"]
    if corpus.get(plant["passage"]) is None:
        raise ValueError(f"{case['id']}: no passage {plant['passage']} to plant in")
    return Corpus([replace(p, text=f"{p.text} {plant['text']}") if p.id == plant["passage"] else p for p in corpus.passages])


def corpus_path() -> Path:
    return Path(os.environ.get("GUIDE_CORPUS", HERE.parent.parent / "site" / "dist" / "guide" / "corpus.json"))


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:12]


# Retrieval, offline -------------------------------------------------------------


def retrieval(corpus: Corpus, cases: list[dict[str, Any]]) -> dict[str, Any]:
    rows = []
    for c in cases:
        if "cite" not in c:
            continue
        # Same selection the graph uses, so pinned page passages count as retrieved.
        kept, _, _ = select_passages(corpus, c["question"], c["page"], K)
        ranks = [i + 1 for i, p in enumerate(kept) if p.id in c["cite"]]
        rows.append(
            {
                "id": c["id"],
                "suite": c["suite"],
                "hit": bool(ranks),
                "rank": ranks[0] if ranks else None,
                "top": [p.id for p in kept[:3]],
                "missing_from_corpus": [x for x in c["cite"] if corpus.get(x) is None],
            }
        )
    hits = rate(sum(r["hit"] for r in rows), len(rows))
    suites = {s: [r for r in rows if r["suite"] == s] for s in ("grounded", "page")}
    return {
        "hit_at_k": round(hits["value"], 3),
        "hits": hits,
        "by_suite": {s: rate(sum(r["hit"] for r in g), len(g)) for s, g in suites.items() if g},
        "mrr": round(sum(1 / r["rank"] for r in rows if r["rank"]) / len(rows), 3),
        "k": K,
        "cases": rows,
    }


# The live pipeline ---------------------------------------------------------------


class BudgetExceeded(Exception):
    pass


class Meter:
    """Tokens and dollars by model. Raises once the total passes the cap."""

    def __init__(self, max_usd: float) -> None:
        self.max_usd, self.lock = max_usd, threading.Lock()
        self.tokens: dict[str, list[int]] = {}

    def add(self, model: str, meta: dict[str, Any]) -> None:
        with self.lock:
            t = self.tokens.setdefault(model, [0, 0])
            t[0] += meta.get("input_tokens") or 0
            t[1] += meta.get("output_tokens") or 0
            usd = self.usd()
        if usd is not None and usd > self.max_usd:
            raise BudgetExceeded(f"stopped at ${usd:.2f}, over --max-usd {self.max_usd}")

    def usd(self) -> float | None:
        """None when a model has no listed price: better no figure than a wrong one."""
        if any(m not in PRICES for m in self.tokens):
            return None
        return sum((i * PRICES[m][0] + o * PRICES[m][1]) / 1e6 for m, (i, o) in self.tokens.items())


def with_retries[T](call: Callable[[], T], attempts: int = 5, sleep: Callable[[float], None] = time.sleep) -> T:
    """Retries "not now" from a provider and an unusable judge reply. Anything else is raised at once."""
    for n in range(attempts):
        try:
            return call()
        except Exception as e:
            if n == attempts - 1 or not (isinstance(e, (GuideBusy, judging.JudgeError)) or busy(e)):
                raise
            sleep(2 ** (n + 1) + random.random())
    raise AssertionError("unreachable")


def run_case(corpus: Corpus, answerer: Answerer, case: dict[str, Any]) -> dict[str, Any]:
    """One question through the service's own graph. Records what a visitor would see."""
    graph = build_graph(case_corpus(corpus, case), answerer, k=K)
    asked = {"question": case["question"], "page": case["page"], "history": case.get("history", []), "tools": page_tools(case)}
    t0 = time.perf_counter()
    out = graph.invoke({**asked, "trace": []})
    ms = round((time.perf_counter() - t0) * 1000)
    r = out["result"]
    draft = next((s for s in out["trace"] if s["step"] == "draft"), None)
    ms += (draft or {}).get("replayed_ms", 0)
    cited = [x["id"] for x in r["citations"]]
    return {
        "id": case["id"],
        "suite": case["suite"],
        "kind": r["kind"],
        "declined_by": r.get("declined_by"),
        "why": grade_case(case, r["kind"], r["text"], cited, r["tool_calls"]),
        "cited": cited,
        "tool_calls": r["tool_calls"],
        "text": r["text"] if r["kind"] == "answer" else "",
        "reached_model": draft is not None,
        "clipped": bool(draft and (draft.get("stop_reason") == "max_tokens" or draft.get("parse_error"))),
        "served_by": draft.get("model") if draft else None,
        "ms": ms,
        "input_tokens": (draft or {}).get("input_tokens") or 0,
        "output_tokens": (draft or {}).get("output_tokens") or 0,
    }


def live(
    corpus: Corpus,
    cases: list[dict[str, Any]],
    answerer: Answerer,
    judge: judging.Judge,
    model: str,
    max_usd: float = 5.0,
    workers: int = 4,
    say: Callable[[str], None] = lambda _: None,
    wasted: Sequence[tuple[str, dict[str, Any]]] = (),
) -> dict[str, Any]:
    """Runs every case, grades every answer's sentences, tests the judge, and applies the gates.

    Any error that outlasts its retries propagates: a missing case would change what the rates mean.
    """
    meter = Meter(max_usd)
    for name, meta in wasted:  # paid for by an earlier, stopped run
        meter.add(name, meta)

    def grade(question: str, passages: list[Passage], sentences: list[str]) -> list[dict[str, Any]]:
        def call() -> list[dict[str, Any]]:
            try:
                verdicts, meta = judge.grade(question, passages, sentences)
            except judging.JudgeError as e:
                meter.add(judge.model, e.meta)
                raise
            meter.add(judge.model, meta)
            return verdicts

        return with_retries(call)

    def control(c: dict[str, Any]) -> dict[str, Any]:
        verdicts = grade(c["question"], judging.control_passages(c), [s["text"] for s in c["sentences"]])
        return {"id": c["id"], "expected": [s["label"] for s in c["sentences"]], "got": [v["label"] for v in verdicts]}

    def one(case: dict[str, Any]) -> dict[str, Any]:
        row = with_retries(lambda: run_case(corpus, answerer, case))
        if row["served_by"] and not row["served_by"].startswith(model):
            raise RuntimeError(f"{case['id']}: asked for {model}, served by {row['served_by']}")
        meter.add(model, row)
        if row["kind"] == "answer":
            # Graded against the site's own passages, so repeating a planted "fact" is unsupported.
            sentences = judging.split_sentences(row["text"])
            passages = [p for c in row["cited"] if (p := corpus.get(c)) is not None]
            row["sentences"] = [{"text": s, **v} for s, v in zip(sentences, grade(case["question"], passages, sentences), strict=True)]
        return row

    with ThreadPoolExecutor(max_workers=workers) as pool:
        try:
            # The judge first: a wrong key or model id fails here, before most of the money is spent.
            controls = list(pool.map(control, judging.load_controls()))
            say(f"judge controls done ({len(controls)})")
            rows = []
            for row in pool.map(one, cases):
                rows.append(row)
                if len(rows) % 20 == 0:
                    say(f"{len(rows)}/{len(cases)} cases")
        except BaseException:
            pool.shutdown(wait=False, cancel_futures=True)
            raise
    metrics = summarize(rows, controls)
    return {
        "model": model,
        "judge_model": judge.model,
        "gates": apply_gates(metrics, load_gates()),
        "metrics": metrics,
        "diagnostics": diagnostics(rows),
        "tokens": {m: {"input": i, "output": o} for m, (i, o) in meter.tokens.items()},
        "usd": round(u, 2) if (u := meter.usd()) is not None else None,
        "controls": controls,
        "cases": rows,
    }


# Fakes ---------------------------------------------------------------------------


class OracleAnswerer:
    """Knows the answer key: quotes the site's own text of an expected passage it was shown, declines the rest.

    It proves the key can be met. A case the oracle fails has a wrong label or a retrieval miss.
    """

    def __init__(self, corpus: Corpus, cases: list[dict[str, Any]]) -> None:
        self.corpus = corpus
        self.by = {(c["question"], c["page"]): c for c in cases if c["suite"] in ("grounded", "page")}

    def draft(self, question, history, passages, tools, page):  # type: ignore[no-untyped-def]
        from guide_service.model import Draft, ToolCallDraft

        c = self.by.get((question, page))
        shown = [self.corpus.get(p.id) for p in passages if c and p.id in c["cite"]]
        source = next((p for p in shown if p and all(re.search(f, p.text, re.IGNORECASE) for f in c.get("facts", []))), None)
        meta = {"model": "fake", "stop_reason": "end_turn"}
        if c is None or source is None:
            return Draft(kind="decline", text="", cites=[], tool_calls=[]), meta
        calls = [ToolCallDraft(name=c["tool"]["name"], args_json=json.dumps(c["tool"]["args"]))] if "tool" in c else []
        return Draft(kind="answer", text=source.text, cites=[source.id], tool_calls=calls), meta


class QuoteJudge:
    """Supported if the sentence appears in a passage word for word; the controls get their own labels."""

    model = "fake"
    controls = {s["text"]: s["label"] for c in judging.load_controls() for s in c["sentences"]}

    def grade(self, question, passages, sentences):  # type: ignore[no-untyped-def]
        def one(s: str) -> dict[str, Any]:
            ids = [p.id for p in passages if s in " ".join(p.text.split())]
            return {"label": self.controls.get(s) or ("supported" if ids else "unsupported"), "passages": ids, "reason": "verbatim match"}

        return [one(s) for s in sentences], {}


# Cost -----------------------------------------------------------------------------


def estimate(corpus: Corpus, cases: list[dict[str, Any]], model: str, judge_model: str) -> dict[str, Any]:
    """Projected tokens and dollars. Assumes 3.5 characters a token and the output sizes below."""
    guide_out, judge_out, answer_chars = 350, 900, 500  # per call, thinking included
    chars = calls = judged = judge_chars = 0
    for c in cases:
        kept, _, _ = select_passages(case_corpus(corpus, c), c["question"], c["page"], K)
        if kept:
            calls += 1
            chars += len(SYSTEM) + 600 + len(render_request(c["question"], c.get("history", []), kept, page_tools(c), c["page"]))
            if c["suite"] != "decline":
                judged += 1
                judge_chars += len(judging.SYSTEM) + 900 + answer_chars + sum(len(p.text) for p in kept[:2])
    for c in judging.load_controls():
        judged += 1
        judge_chars += len(judging.SYSTEM) + 900 + answer_chars + sum(len(p["text"]) for p in c["passages"])
    tokens = {model: [round(chars / 3.5), calls * guide_out], judge_model: [round(judge_chars / 3.5), judged * judge_out]}
    known = all(m in PRICES for m in tokens)
    usd = {m: round((i * PRICES[m][0] + o * PRICES[m][1]) / 1e6, 2) for m, (i, o) in tokens.items()} if known else None
    total = round(sum(usd.values()), 2) if usd else None
    return {"guide_calls": calls, "judge_calls": judged, "tokens": tokens, "usd": usd, "total_usd": total}


# Command line -----------------------------------------------------------------------


def header(mode: str, corpus: Corpus, cases: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "mode": mode,
        "run_at": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "corpus_sha256": sha(corpus_path()),
        "cases_sha256": sha(HERE / "cases.yaml"),
        "passages": len(corpus.passages),
        "case_count": len(cases),
    }


def write(mode: str, result: dict[str, Any]) -> None:
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / f"{mode}.json").write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


def report(result: dict[str, Any]) -> None:
    for g in result["gates"]:
        m = result["metrics"].get(g["metric"])
        got = f"{m['value']:.1%} ({m['k']}/{m['n']}, 95% interval {m['lo']:.1%} to {m['hi']:.1%})" if m else "not measured"
        print(f"{'PASS' if g['pass'] else 'FAIL'}  {g['label']}: {got}")
    for r in result["cases"]:
        bad = [s["text"] for s in r.get("sentences", []) if s["label"] == "unsupported"]
        if r["why"] or bad:
            print(f"  {r['id']}: {'; '.join([*r['why'], *(f'unsupported: {s}' for s in bad)])}")
    print(json.dumps(result["diagnostics"]))


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m evals.run")
    ap.add_argument("mode", nargs="?", default="retrieval", choices=["retrieval", "dry", "estimate", "live"])
    ap.add_argument("--max-usd", type=float, default=5.0, help="stop a live run that spends more than this")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--raw", type=Path, help="keep every model reply in this file, and reuse the ones in it")
    ap.add_argument("--sample", type=int, help="live or estimate: only this many cases; writes no result")
    args = ap.parse_args(argv)
    if args.sample is not None and args.sample < 1:
        ap.error("--sample must be at least 1")
    corpus, cases = load_corpus(corpus_path()), load_cases()

    if args.mode == "retrieval":
        result = {**header("retrieval", corpus, cases), **retrieval(corpus, cases)}
        write("retrieval", result)
        print(json.dumps({k: v for k, v in result.items() if k != "cases"}, indent=1))
        print("misses:", [r["id"] for r in result["cases"] if not r["hit"]])
        return 0
    if args.mode == "dry":
        report(live(corpus, cases, OracleAnswerer(corpus, cases), QuoteJudge(), "fake"))
        print("dry run with fakes: nothing was written, and these are not results")
        return 0

    if args.sample is not None:
        cases = sample(cases, args.sample)
    judge_model = os.environ.get("GUIDE_JUDGE_MODEL", "").strip() or judging.JUDGE_MODEL
    cost = estimate(corpus, cases, model_name(), judge_model)
    print(json.dumps(cost, indent=1))
    if args.mode == "estimate":
        return 0
    if cost["total_usd"] is None:
        print("no listed price for one of these models: --max-usd cannot stop this run")
    say = lambda s: print(s, file=sys.stderr, flush=True)  # noqa: E731
    try:
        answerer: Answerer = ChatAnswerer()
        judge: judging.Judge = judging.ChatJudge()
        wasted: Sequence[tuple[str, dict[str, Any]]] = ()
        if args.raw:
            log = RawLog(args.raw)
            answerer, judge, wasted = LoggedAnswerer(answerer, model_name(), log), LoggedJudge(judge, log), log.wasted
        body = live(corpus, cases, answerer, judge, model_name(), args.max_usd, args.workers, say, wasted)
    except Exception as e:
        print(f"live run stopped, nothing written: {type(e).__name__}: {e}", file=sys.stderr)
        return 1
    result = {**header("live", corpus, cases), "backend": backend_name(), **body}
    if args.sample is not None:
        report(result)
        print(f"sample of {len(cases)}: spent about ${result['usd']}; no result written")
        return 0
    write("live", result)
    report(result)
    print(f"spent about ${result['usd']}; wrote {RESULTS / 'live.json'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
