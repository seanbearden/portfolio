"""HTTP surface for the Guide: POST /api/guide, GET /api/guide/health.

nginx proxies /api/ to this service (same origin, so the page CSP's
connect-src 'self' covers it). Limits are deliberately small: the Guide
answers short questions about one site.
"""

from __future__ import annotations

import logging
import os
import threading
import time
from collections import Counter, defaultdict, deque
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from functools import lru_cache
from typing import Annotated, Any, Literal

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from .body_limit import BodyLimit
from .client import client_key
from .corpus import Corpus, CorpusError, load_corpus
from .evidence_mcp import EvidenceMount
from .fit.api import FitMount
from .graph import build_graph, decline
from .guestbook.api import GuestbookMount
from .model import Answerer, ChatAnswerer, GuideBusy, ToolSpec, backend_name, model_label, model_name

# uvicorn configures only its own loggers. Without this, INFO lines from "guide" and "guestbook" never reach Cloud Logging.
logging.basicConfig(level=os.environ.get("GUIDE_LOG_LEVEL", "INFO"), format="%(levelname)s %(name)s %(message)s")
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
    question: Annotated[str, Field(min_length=1, max_length=500, pattern=r"\S")]  # not only whitespace
    page: Annotated[str, Field(max_length=200, pattern=r"^/[A-Za-z0-9/_.-]*$")] = "/"
    history: Annotated[list[Turn], Field(max_length=6)] = []
    tools: Annotated[list[Tool], Field(max_length=12)] = []


class RateLimiter:
    """Sliding window per client plus a daily cap. Per instance: Cloud Run's
    max-instances bounds the total, so the cap is approximate by design.

    ``per_day`` is one client's share of the daily cap, so nobody can use up everybody's day.

    Requests run on a thread pool, hence the lock. Idle clients are dropped once
    MAX_CLIENTS are held, so a stream of new addresses cannot grow memory without bound."""

    MAX_CLIENTS = 5000

    def __init__(self, per_window: int, window_s: float, daily_cap: int, per_day: int | None = None) -> None:
        self.per_window, self.window_s, self.daily_cap = per_window, window_s, daily_cap
        self.per_day = per_day
        self.hits: dict[str, deque[float]] = defaultdict(deque)
        self.shares: Counter[str] = Counter()  # answered today, by client; the daily cap bounds its size
        self.day = time.strftime("%Y-%m-%d", time.gmtime())
        self.today = 0
        self._lock = threading.Lock()

    def allow(self, key: str, now: float | None = None) -> bool:
        with self._lock:
            return self._allow(key, time.time() if now is None else now)

    def _allow(self, key: str, now: float) -> bool:
        day = time.strftime("%Y-%m-%d", time.gmtime(now))
        if day != self.day:
            self.day, self.today = day, 0
            self.shares.clear()
        if self.today >= self.daily_cap or (self.per_day is not None and self.shares[key] >= self.per_day):
            return False
        if len(self.hits) >= self.MAX_CLIENTS and key not in self.hits:
            for k in [k for k, seen in self.hits.items() if not seen or now - seen[-1] > self.window_s]:
                del self.hits[k]
        q = self.hits[key]
        while q and now - q[0] > self.window_s:
            q.popleft()
        if len(q) >= self.per_window:
            return False
        q.append(now)
        self.today += 1
        if self.per_day is not None:
            self.shares[key] += 1
        return True


@lru_cache(maxsize=1)
def get_corpus() -> Corpus:
    return load_corpus(os.environ.get("GUIDE_CORPUS", "corpus.json"))


@lru_cache(maxsize=1)
def get_answerer() -> Answerer:
    return ChatAnswerer()


GUIDE_DAILY_CAP = int(os.environ.get("GUIDE_DAILY_CAP", "2000"))
limiter = RateLimiter(
    per_window=int(os.environ.get("GUIDE_PER_10MIN", "20")),
    window_s=600,
    daily_cap=GUIDE_DAILY_CAP,
    per_day=max(1, GUIDE_DAILY_CAP // 5),
)


def figure_titles() -> list[tuple[str, str, str]]:
    """Figure ids, titles and URLs for the guestbook's daily challenge. Public page text only.

    None without a corpus: the guestbook then asks its fallback question and stays open.
    """
    try:
        corpus = get_corpus()
    except CorpusError:
        log.exception("guestbook: no corpus, so the challenge is the fallback question")
        return []
    return [(p.id.removeprefix("figure:"), p.title, p.url) for p in corpus.passages if p.kind == "figure"]


# The agent guestbook (/api/guestbook, /mcp) shares this service and nothing else:
# it takes figure titles from the corpus, and the Guide's answer path never reads an entry.
guestbook = GuestbookMount(figure_titles)

# The read-only evidence server (/mcp/evidence). It calls no model, so it has its own, looser limit
# and never uses up a visitor's questions to the Guide.
evidence_limiter = RateLimiter(
    per_window=int(os.environ.get("EVIDENCE_PER_10MIN", "120")),
    window_s=600,
    daily_cap=int(os.environ.get("EVIDENCE_DAILY_CAP", "20000")),
)
evidence = EvidenceMount(
    lambda: get_corpus(), lambda request: evidence_limiter.allow(client_key(request) if request is not None else "mcp")
)

_ready: dict[str, Any] = {"corpus": False, "model": False, "startup_ms": None}


def warm() -> dict[str, float]:
    """Loads the corpus and the model client now, timing each step, so no visitor's first question pays for it.

    A failure is logged and left for the first request to retry: a missing key must not take the
    guestbook (same service) down with it.
    """
    steps: dict[str, float] = {}
    for name, load in (("corpus", get_corpus), ("model", get_answerer)):
        t0 = time.perf_counter()
        try:
            load()
            _ready[name] = True
        except Exception:
            log.exception("startup: %s failed to load; the first request will retry", name)
        steps[f"{name}_ms"] = round((time.perf_counter() - t0) * 1000, 1)
    return steps


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # uvicorn opens the port only after this returns, so Cloud Run's startup probe covers the loading.
    t0 = time.perf_counter()
    steps = warm()
    async with guestbook.lifespan(app), evidence.lifespan(app):
        _ready["startup_ms"] = round((time.perf_counter() - t0) * 1000, 1)
        # cpu_s_since_process_start is mostly imports: on one vCPU it is close to the wall time they took.
        log.info(
            "startup %s",
            {
                **steps,
                "mcp_ms": round(_ready["startup_ms"] - sum(steps.values()), 1),
                "total_ms": _ready["startup_ms"],
                "cpu_s_since_process_start": round(time.process_time(), 2),
            },
        )
        yield


app = FastAPI(title="seanbearden.com Guide", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
guestbook.attach(app)
evidence.attach(app)

# Published Fit Briefs (/api/fit/{slug}): read only, no model. Generous for a reader, useless for guessing addresses.
# The daily cap is over twice what one address can send in a day (8,640), so no single client can close every brief.
fit_limiter = RateLimiter(per_window=60, window_s=600, daily_cap=20_000)
fit = FitMount(lambda request: fit_limiter.allow(client_key(request)))
app.include_router(fit.router)

# The size the site's nginx lets through (site/nginx.conf.template).
app.add_middleware(BodyLimit, path="/api/guide", max_bytes=32 * 1024)


@app.middleware("http")
async def time_request(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    """Times the whole request, dependencies included, and says so in the log and in Server-Timing.

    The handler's own timer once read 25 ms on a request that took 25 s: the time went before the
    handler ran. A slow request now logs where it was slow.
    """
    request.state.t0 = t0 = time.perf_counter()
    response = await call_next(request)
    ms = round((time.perf_counter() - t0) * 1000, 1)
    response.headers["Server-Timing"] = f"app;dur={ms}"
    if ms >= 1000 or request.url.path == "/api/guide":
        log.info("request %s", {"path": request.url.path, "status": response.status_code, "ms": ms})
    return response


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, exc: RequestValidationError) -> Response:
    """FastAPI's 422 repeats the input, and fails with a 500 when that is a lone surrogate or NaN. Then leave it out."""
    try:
        return await request_validation_exception_handler(request, exc)
    except ValueError:
        return JSONResponse({"detail": [{"type": e["type"], "msg": e["msg"]} for e in exc.errors()]}, status_code=422)


@app.exception_handler(CorpusError)
async def no_corpus(request: Request, exc: CorpusError) -> Response:
    """With no corpus there is nothing to cite, so the Guide declines every question.

    Only the question route: health still fails, so a deploy's smoke test catches a bad corpus.
    """
    if request.url.path != "/api/guide":
        raise exc
    log.error("guide has no corpus", exc_info=exc)
    trace = [{"step": "verify", "outcome": "decline", "declined_by": "no_corpus"}]
    return JSONResponse({**decline("no_corpus"), "trace": trace, "ms": 0})


@app.get("/api/guide/health")
def health() -> dict[str, Any]:
    """Also the panel's warm-up call: cheap, and it starts an instance while the visitor types."""
    backend = backend_name()
    try:
        model = model_name(backend)
    except RuntimeError:
        model = ""
    return {
        "status": "ok",
        "passages": len(get_corpus().passages),
        "backend": backend,
        "model": model,
        "model_label": model_label(model) if model else "",
        "ready": {k: _ready[k] for k in ("corpus", "model")},
        "startup_ms": _ready["startup_ms"],
    }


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
    t0 = getattr(request.state, "t0", None) or time.perf_counter()  # set by time_request: the whole request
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
