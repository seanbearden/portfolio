"""The Guide's corpus and retrieval.

The corpus is built by the site (``site/src/pages/guide/corpus.json.ts``) from
public sources only: public ledger claims, page descriptions and figure
summaries. Private ledger entries never reach it, so the Guide cannot leak
what it was never given.

Retrieval is Okapi BM25 over passage text. With a few hundred short passages
this is fast, deterministic and testable offline; the offline retrieval eval
(``evals/retrieval.py``) measures whether it is good enough.
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

_TOKEN = re.compile(r"[a-z0-9]+(?:\.[0-9]+)?")
_STOP = frozenset(
    [
        "a",
        "an",
        "and",
        "are",
        "as",
        "at",
        "be",
        "by",
        "did",
        "do",
        "does",
        "for",
        "from",
        "has",
        "have",
        "he",
        "his",
        "how",
        "i",
        "in",
        "is",
        "it",
        "its",
        "of",
        "on",
        "or",
        "that",
        "the",
        "this",
        "to",
        "was",
        "what",
        "when",
        "where",
        "which",
        "who",
        "why",
        "with",
        "you",
        "your",
        "sean",
        "bearden",
        "s",
    ]
)


def tokenize(text: str) -> list[str]:
    return [t for t in _TOKEN.findall(text.lower()) if t not in _STOP]


class CorpusError(ValueError):
    """The corpus file is missing or cannot be read as a corpus."""


@dataclass(frozen=True)
class Passage:
    id: str  # "claim:gastown-contributor", "page:/about", "figure:F9"
    kind: str  # "claim" | "page" | "figure"
    title: str
    text: str
    url: str  # where a citation chip links
    pages: tuple[str, ...] = ()  # routes this passage belongs to, for the page boost
    visibility: str = ""  # the build's mark; the evidence MCP server serves "public" only, so a missing mark withholds
    detail: dict[str, Any] = field(default_factory=dict, compare=False)  # claims: period, strength, skills, figures, sources


@dataclass
class Corpus:
    passages: list[Passage]
    k1: float = 1.4
    b: float = 0.75
    _tf: list[Counter[str]] = field(init=False, repr=False)
    _df: Counter[str] = field(init=False, repr=False)
    _avgdl: float = field(init=False, repr=False)

    def __post_init__(self) -> None:
        ids = [p.id for p in self.passages]
        if len(ids) != len(set(ids)):
            dupes = sorted({i for i in ids if ids.count(i) > 1})
            raise ValueError(f"duplicate passage ids: {dupes}")
        self._tf = [Counter(tokenize(f"{p.title} {p.text}")) for p in self.passages]
        self._df = Counter(t for tf in self._tf for t in tf)
        lengths = [sum(tf.values()) for tf in self._tf]
        self._avgdl = (sum(lengths) / len(lengths)) if lengths else 1.0

    def get(self, pid: str) -> Passage | None:
        return next((p for p in self.passages if p.id == pid), None)

    def on_page(self, page: str) -> list[Passage]:
        """Figure passages shown on ``page`` (not the claims it cites), in corpus order."""
        return [p for p in self.passages if p.kind == "figure" and page in p.pages]

    def search(self, query: str, k: int = 6, page: str | None = None, page_boost: float = 1.25) -> list[tuple[Passage, float]]:
        """Top-k passages by BM25; passages that belong to ``page`` get a multiplicative boost."""
        q = tokenize(query)
        if not q:
            return []
        n = len(self.passages)
        scored: list[tuple[Passage, float]] = []
        for p, tf in zip(self.passages, self._tf, strict=True):
            dl = sum(tf.values())
            s = 0.0
            for t in q:
                f = tf.get(t, 0)
                if not f:
                    continue
                idf = math.log(1 + (n - self._df[t] + 0.5) / (self._df[t] + 0.5))
                s += idf * f * (self.k1 + 1) / (f + self.k1 * (1 - self.b + self.b * dl / self._avgdl))
            if s > 0:
                if page and page in p.pages:
                    s *= page_boost
                scored.append((p, s))
        scored.sort(key=lambda x: (-x[1], x[0].id))
        return scored[:k]


def load_corpus(path: str | Path) -> Corpus:
    try:
        return _read_corpus(path)
    except (OSError, ValueError, KeyError, TypeError, AttributeError, RecursionError) as e:
        raise CorpusError(f"cannot load the corpus at {path}: {type(e).__name__}: {e}") from e


def _read_corpus(path: str | Path) -> Corpus:
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    if raw.get("version") != 1:
        raise ValueError(f"unsupported corpus version {raw.get('version')!r}")
    passages = [
        Passage(
            id=e["id"],
            kind=e["kind"],
            title=e["title"],
            text=e["text"],
            url=e["url"],
            pages=tuple(e.get("pages", [])),
            visibility=e.get("visibility", ""),
            detail=e.get("detail", {}),
        )
        for e in raw["passages"]
    ]
    if not all(isinstance(p.id, str) and p.id for p in passages):
        raise ValueError("every passage needs a non-empty string id")
    return Corpus(passages)
