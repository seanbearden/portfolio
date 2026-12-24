"""A read-only MCP server at /mcp/evidence: search the site's published evidence from any MCP client.

It serves the Guide's corpus, which the site build writes from public pages, and only the
passages the build marked ``visibility: public``. A passage with any other mark, or none, is
dropped at load. No model is called, nothing is written, and it is a separate server from the
guestbook at /mcp, so a client that connects here gets no tool that writes and no text from strangers.
"""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from typing import Annotated, Any, Literal

from fastapi import FastAPI, Request
from mcp.server.mcpserver import Context, MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp.server.transport_security import TransportSecuritySettings
from mcp.types import ToolAnnotations
from pydantic import Field
from starlette.routing import Route
from starlette.types import Receive, Scope, Send

from .corpus import Corpus, Passage
from .graph import MIN_SCORE

log = logging.getLogger("evidence")

PATH = "/mcp/evidence"
SITE = "https://seanbearden.com"
MAX_RESULTS = 10
MAX_BODY_BYTES = 16 * 1024
READ_ONLY = ToolAnnotations(read_only_hint=True, open_world_hint=False)
INSTRUCTIONS = (
    "Read-only access to the published evidence on seanbearden.com, the personal site of Sean Bearden, Ph.D. "
    "Use search_evidence to find what the site says about his work, then get_claim for one claim's period, strength, "
    "figures and sources. Sean wrote these claims about himself; the sources are there so you can check them. "
    "Link the url of whatever you quote, keep each figure's as_of date, and if a search finds nothing, "
    "say the site does not cover it."
)


def public_only(corpus: Corpus) -> Corpus:
    """Fails closed: a corpus built before passages carried ``visibility`` exposes nothing."""
    return Corpus([p for p in corpus.passages if p.visibility == "public"])


def _absolute(p: Passage) -> str:
    return f"{SITE}{p.url}"


def build_evidence_mcp(corpus: Corpus, allow: Callable[[Request | None], bool]) -> MCPServer:
    """``corpus`` is filtered here, so no caller can hand the tools a passage that is not public."""
    public = public_only(corpus)
    mcp = MCPServer("seanbearden.com evidence", instructions=INSTRUCTIONS, website_url=f"{SITE}/evidence")

    def check_limit(ctx: Context) -> None:
        if not allow(ctx.request_context.request):
            raise ToolError("Too many requests. Try again in a few minutes.")

    @mcp.tool(title="Search the evidence", annotations=READ_ONLY)
    def search_evidence(
        query: Annotated[str, Field(min_length=1, max_length=300, description="Topic words, such as 'agent orchestration'.")],
        ctx: Context,
        kind: Annotated[
            Literal["any", "claim", "page", "figure"],
            Field(description="claim: sourced statements about Sean's work. page: page text. figure: what a figure shows."),
        ] = "any",
        limit: Annotated[int, Field(ge=1, le=MAX_RESULTS)] = 5,
    ) -> dict[str, Any]:
        """Search what seanbearden.com says about Sean Bearden's work, writing and research.

        Keyword search (BM25), best match first: use topic words rather than a full question.
        Pass a result's id to get_claim when its kind is "claim". An empty list means the site does not cover the topic.
        """
        check_limit(ctx)
        # Rank over everything, then filter: scores from an index of 7 figures would not be comparable with MIN_SCORE.
        ranked = public.search(query, k=len(public.passages))
        hits = [(p, s) for p, s in ranked if s >= MIN_SCORE and kind in ("any", p.kind)][:limit]
        log.info("evidence %s", {"tool": "search_evidence", "kind": kind, "hits": len(hits)})  # never the query
        return {
            "results": [
                {"id": p.id, "kind": p.kind, "title": p.title, "text": p.text, "url": _absolute(p), "score": round(s, 2)} for p, s in hits
            ]
        }

    @mcp.tool(title="Get one claim", annotations=READ_ONLY)
    def get_claim(
        id: Annotated[str, Field(min_length=1, max_length=120, description="A claim id, such as 'claim:gastown-contributor'.")],
        ctx: Context,
    ) -> dict[str, Any]:
        """Get one claim with its period, strength, skills, dated figures and sources (with links where they are public).

        strength says how strong the evidence is: Production (ran in a real business, or published work),
        Public artifact (code or work anyone can inspect) or Studied (coursework, competitions or reading).
        """
        check_limit(ctx)
        p = public.get(id if id.startswith("claim:") else f"claim:{id}")
        log.info("evidence %s", {"tool": "get_claim", "found": p is not None})
        if p is None:
            # The same answer for an unknown id and a withheld one: it must not confirm that a claim exists.
            raise ToolError("No public claim has that id. Use search_evidence with kind='claim' to find one.")
        return {"id": p.id, "claim": p.title, "url": _absolute(p), **p.detail}

    return mcp


class EvidenceMount:
    """Adds /mcp/evidence to the Guide's app. The MCP app is built at startup: a session manager runs once."""

    def __init__(self, get_corpus: Callable[[], Corpus], allow: Callable[[Request | None], bool]) -> None:
        self.get_corpus, self.allow = get_corpus, allow
        self._app: Any = None

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if self._app is None:
            raise RuntimeError("The MCP server starts with the app's lifespan.")
        await self._app(scope, receive, send)

    def attach(self, app: FastAPI) -> None:
        # POST only: the server is stateless, so there is no stream to GET and no session to DELETE. An open GET
        # would hold a connection until the proxy timed out. A route, not a mount: MCP clients do not follow redirects.
        app.router.routes.append(Route(PATH, endpoint=self, methods=["POST"]))

    @asynccontextmanager
    async def lifespan(self, _: FastAPI) -> AsyncIterator[None]:
        try:
            corpus = self.get_corpus()
        except Exception:
            # As in warm(): a bad corpus must not take the guestbook down with it. The server then finds nothing.
            log.exception("evidence: the corpus failed to load; serving no passages")
            corpus = Corpus([])
        mcp = build_evidence_mcp(corpus, self.allow)
        self._app = mcp.streamable_http_app(
            streamable_http_path=PATH,
            json_response=True,
            stateless_http=True,
            max_request_body_size=MAX_BODY_BYTES,
            # nginx and Cloud Run set Host, so the SDK's localhost-only Host check would refuse every request.
            transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
        )
        try:
            async with mcp.session_manager.run():
                yield
        finally:
            self._app = None
