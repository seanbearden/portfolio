"""HTTP surface for the Guide: POST /api/guide, GET /api/guide/health.

nginx proxies /api/ to this service (same origin, so the page CSP's
connect-src 'self' covers it). Limits are deliberately small: the Guide
answers short questions about one site.
"""

from __future__ import annotations

import logging
import os
import time
from collections import defaultdict, deque
from functools import lru_cache
from typing import Annotated, Any, Literal

from fastapi import Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

from .corpus import Corpus, load_corpus
from .graph import build_graph
from .guestbook.api import GuestbookMount
from .model import Answerer, ClaudeAnswerer, GuideBusy, ToolSpec, backend_name

log = logging.getLogger("guide")


class Turn(BaseModel):
    role: Literal["visitor", "guide"]
    text: Annotated[str, Field(max_length=1200)]


class ToolParam(BaseModel):
    type: Literal["integer", "number", "string"]
    description: str = ""
    minimum: float | None = None
    maximum: float | None = None
    enum: list[str] | None = None


class Tool(BaseModel):
    name: Annotated[str, Field(max_length=64, pattern=r"^[a-z_][a-z0-9_]*$")]
    figure: Annotated[str, Field(max_length=8)]
    description: Annotated[str, Field(max_length=300)]
    parameters: dict[str, ToolParam]


class GuideRequest(BaseModel):
    question: Annotated[str, Field(min_length=1, max_length=500)]
    page: Annotated[str, Field(max_length=200, pattern=r"^/[A-Za-z0-9/_.-]*$")] = "/"
    history: Annotated[list[Turn], Field(max_length=6)] = []
    tools: Annotated[list[Tool], Field(max_length=12)] = []


class RateLimiter:
    """Sliding window per client plus a daily cap. Per instance: Cloud Run's
    max-instances bounds the total, so the cap is approximate by design."""

    def __init__(self, per_window: int, window_s: float, daily_cap: int) -> None:
        self.per_window, self.window_s, self.daily_cap = per_window, window_s, daily_cap
        self.hits: dict[str, deque[float]] = defaultdict(deque)
        self.day = time.strftime("%Y-%m-%d", time.gmtime())
        self.today = 0

    def allow(self, key: str, now: float | None = None) -> bool:
        now = time.time() if now is None else now
        day = time.strftime("%Y-%m-%d", time.gmtime(now))
        if day != self.day:
            self.day, self.today = day, 0
        if self.today >= self.daily_cap:
            return False
        q = self.hits[key]
        while q and now - q[0] > self.window_s:
            q.popleft()
        if len(q) >= self.per_window:
            return False
        q.append(now)
        self.today += 1
        return True


@lru_cache(maxsize=1)
def get_corpus() -> Corpus:
    return load_corpus(os.environ.get("GUIDE_CORPUS", "corpus.json"))


@lru_cache(maxsize=1)
def get_answerer() -> Answerer:
    return ClaudeAnswerer()


limiter = RateLimiter(
    per_window=int(os.environ.get("GUIDE_PER_10MIN", "20")),
    window_s=600,
    daily_cap=int(os.environ.get("GUIDE_DAILY_CAP", "2000")),
)


def figure_titles() -> list[tuple[str, str, str]]:
    """Figure ids, titles and URLs for the guestbook's daily challenge. Public page text only."""
    return [(p.id.removeprefix("figure:"), p.title, p.url) for p in get_corpus().passages if p.kind == "figure"]


# The agent guestbook (/api/guestbook, /mcp) shares this service and nothing else:
# it takes figure titles from the corpus, and the Guide's answer path never reads an entry.
guestbook = GuestbookMount(figure_titles)

app = FastAPI(title="seanbearden.com Guide", docs_url=None, redoc_url=None, openapi_url=None, lifespan=guestbook.lifespan)
guestbook.attach(app)


def client_key(request: Request) -> str:
    # The site's nginx sends the visitor's address (the one Google Front End
    # appended) as X-Guide-Client. A caller that skips nginx can set this header
    # to dodge the per-visitor window; the daily cap and max instances still bound spend.
    seen = request.headers.get("x-guide-client") or request.headers.get("x-forwarded-for", "").split(",")[-1]
    return seen.strip() or (request.client.host if request.client else "unknown")


@app.get("/api/guide/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "passages": len(get_corpus().passages), "backend": backend_name()}


@app.post("/api/guide")
def guide(
    body: GuideRequest,
    request: Request,
    corpus: Annotated[Corpus, Depends(get_corpus)],
    answerer: Annotated[Answerer, Depends(get_answerer)],
) -> dict[str, Any]:
    if not limiter.allow(client_key(request)):
        raise HTTPException(status_code=429, detail="The Guide is resting. Try again in a few minutes.")
    tools = [
        ToolSpec(
            name=t.name,
            figure=t.figure,
            description=t.description,
            parameters={k: v.model_dump(exclude_none=True) for k, v in t.parameters.items()},
        )
        for t in body.tools
    ]
    graph = build_graph(corpus, answerer)
    t0 = time.perf_counter()
    try:
        state = graph.invoke(
            {
                "question": body.question,
                "page": body.page,
                "history": [t.model_dump() for t in body.history],
                "tools": tools,
                "trace": [],
            }
        )
    except GuideBusy as e:
        # Quota or overload upstream. 503 (not 429): the visitor did nothing wrong, and 429 is
        # this service's own rate limit, which the panel words differently.
        log.warning("guide busy: %s (cause: %r)", e, e.__cause__)
        raise HTTPException(
            status_code=503, detail="The Guide is busy just now. Try again in a minute.", headers={"Retry-After": "60"}
        ) from None
    except Exception:
        log.exception("guide failed")
        raise HTTPException(status_code=502, detail="The Guide could not answer just now.") from None
    ms = round((time.perf_counter() - t0) * 1000)
    # One structured log line per question: Cloud Logging keeps it; no visitor id beyond the request itself.
    log.info("guide %s", {"page": body.page, "outcome": state["result"]["kind"], "ms": ms, "trace": state["trace"]})
    return {**state["result"], "trace": state["trace"], "ms": ms}
