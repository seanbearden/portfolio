"""Who counts as one visitor, for every per-address limit in this service."""

from __future__ import annotations

import ipaddress

from starlette.requests import Request

MAX_KEY = 64  # longer than any address; the header can hold anything when the caller skips nginx


def client_key(request: Request) -> str:
    """The visitor's address, with a whole IPv6 network counted as one visitor.

    The site's nginx sends the visitor's address (the one Google Front End
    appended) as X-Guide-Client. A caller that skips nginx can set this header
    to dodge a per-visitor limit; the daily caps and max instances still bound spend.
    """
    seen = request.headers.get("x-guide-client") or request.headers.get("x-forwarded-for", "").split(",")[-1]
    return _network(seen.strip() or (request.client.host if request.client else "unknown"))


def _network(address: str) -> str:
    """IPv4 as it is, IPv6 as its /64: one home or server holds all 2^64 addresses of it and can send from any."""
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return address[:MAX_KEY]
    if isinstance(ip, ipaddress.IPv4Address):
        return str(ip)
    if ip.ipv4_mapped:
        return str(ip.ipv4_mapped)
    return str(ipaddress.ip_network((int(ip), 64), strict=False))
