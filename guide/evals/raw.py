"""Keeps every model reply of a live run in a JSON Lines file, and replays it on the next run.

A live run that stops part way writes no result, so without this its paid replies are lost. With it,
a sample can grow into the full run and a stopped run can resume, each reply paid for once. Every
reply is one draw either way: a request that was answered is never asked again, whatever it said.
"""

from __future__ import annotations

import hashlib
import json
import os
import threading
import time
from collections.abc import Callable
from dataclasses import asdict
from pathlib import Path
from typing import Any

from guide_service.corpus import Passage
from guide_service.model import SYSTEM, Answerer, Draft, ToolSpec, render_request

from . import judge as judging


def _key(*parts: str) -> str:
    return hashlib.sha256(json.dumps(parts).encode()).hexdigest()[:24]


class RawLog:
    def __init__(self, path: Path) -> None:
        self.path, self.lock = path, threading.Lock()
        rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()] if path.exists() else []
        self.replies = {r["key"]: r for r in rows if r["ok"]}
        # Unusable replies are asked again, but they were paid for: they still count against the cap.
        self.wasted: list[tuple[str, dict[str, Any]]] = [(r["model"], r["meta"]) for r in rows if not r["ok"]]

    def add(self, row: dict[str, Any]) -> None:
        with self.lock:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            with self.path.open("a", encoding="utf-8") as f:
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
            if row["ok"]:
                self.replies[row["key"]] = row


class LoggedAnswerer:
    def __init__(self, answerer: Answerer, model: str, log: RawLog) -> None:
        self.answerer, self.model, self.log = answerer, model, log

    def draft(
        self, question: str, history: list[dict[str, str]], passages: list[Passage], tools: list[ToolSpec], page: str
    ) -> tuple[Draft, dict[str, Any]]:
        request = render_request(question, history, passages, tools, page)
        key = _key("draft", self.model, os.environ.get("GUIDE_EFFORT", "low"), SYSTEM, request)
        if row := self.log.replies.get(key):
            # The wait was real when it happened; run_case adds it back so the reported times stay true.
            return Draft.model_validate(row["reply"]), {**row["meta"], "replayed_ms": row["ms"]}
        t0 = time.perf_counter()
        draft, meta = self.answerer.draft(question, history, passages, tools, page)
        ms = round((time.perf_counter() - t0) * 1000)
        asked = {
            "question": question,
            "page": page,
            "history": history,
            "passages": [p.id for p in passages],
            "tools": [asdict(t) for t in tools],
        }
        self.log.add(
            {
                "key": key,
                "ok": True,
                "kind": "draft",
                "model": self.model,
                "ms": ms,
                "asked": asked,
                "reply": draft.model_dump(),
                "meta": meta,
            }
        )
        return draft, meta


class LoggedJudge:
    def __init__(self, judge: judging.Judge, log: RawLog) -> None:
        self.judge, self.model, self.log = judge, judge.model, log

    def grade(self, question: str, passages: list[Passage], sentences: list[str]) -> tuple[list[dict[str, Any]], dict[str, Any]]:
        key = _key("grade", self.model, judging.SYSTEM, judging.render(question, passages, sentences))
        if row := self.log.replies.get(key):
            return row["reply"], row["meta"]
        asked = {"question": question, "passages": [p.id for p in passages], "sentences": sentences}
        write: Callable[..., None] = lambda **k: self.log.add({"key": key, "kind": "grade", "model": self.model, "asked": asked, **k})  # noqa: E731
        try:
            verdicts, meta = self.judge.grade(question, passages, sentences)
        except judging.JudgeError as e:
            write(ok=False, reply=None, meta=e.meta)
            raise
        write(ok=True, reply=verdicts, meta=meta)
        return verdicts, meta
