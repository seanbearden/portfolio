"""Refuses a request body over a size, before anything parses it.

The site's nginx has the same limit, but the service also answers on its own
Cloud Run address, where nothing stands in front of it.
"""

from __future__ import annotations

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send


class BodyLimit:
    def __init__(self, app: ASGIApp, path: str, max_bytes: int) -> None:
        self.app, self.path, self.max_bytes = app, path, max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["path"] != self.path:
            await self.app(scope, receive, send)
            return
        # Counted as it arrives, not read from Content-Length: a chunked body does not declare one.
        held: list[Message] = []
        size, more = 0, True
        while more:
            message = await receive()
            held.append(message)
            size += len(message.get("body", b""))
            if size > self.max_bytes:
                refusal = JSONResponse({"detail": f"The body is limited to {self.max_bytes} bytes."}, status_code=413)
                await refusal(scope, receive, send)
                return
            more = message["type"] == "http.request" and message.get("more_body", False)

        async def replay() -> Message:
            return held.pop(0) if held else await receive()

        await self.app(scope, replay, send)
