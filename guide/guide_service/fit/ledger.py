"""Reads content/ledger for the Fit Brief.

Private claims are dropped here, before anything else sees them: a published brief is a page on the
site, and private claims never render on the site. ``notes`` are dropped too, as in the site build.
The site build (site/src/lib/ledger) validates the files; this reader only needs them well formed.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml

LEDGER_DIR = Path(__file__).resolve().parents[3] / "content" / "ledger"
_MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


def format_month(p: str) -> str:
    """ "2024-05" -> "May 2024"; "2024" and "present" stay as they are."""
    year, _, month = p.partition("-")
    return f"{_MONTHS[int(month) - 1]} {year}" if month else p


@dataclass(frozen=True)
class Claim:
    id: str
    claim: str
    start: str  # YYYY or YYYY-MM
    end: str  # the same, or "present"
    skills: tuple[str, ...]
    strength: str  # production | shipped-demo | studied
    synthetic_only: bool

    @property
    def period(self) -> str:
        return format_month(self.start) if self.start == self.end else f"{format_month(self.start)} to {format_month(self.end)}"

    def text(self) -> str:
        """Everything a sentence that cites this claim may draw on. The number check reads exactly this."""
        return f"{self.claim} Period: {self.period}. Strength: {self.strength}. Skills: {', '.join(self.skills)}."

    def public(self) -> dict[str, Any]:
        """What the page shows. Sources stay on /evidence, which every citation links to."""
        return {
            "claim": self.claim,
            "period": self.period,
            "start": self.start,
            "end": self.end,
            "strength": self.strength,
            "synthetic_only": self.synthetic_only,
        }


@dataclass(frozen=True)
class Ledger:
    claims: dict[str, Claim]
    sha256: str  # of the files read, so a draft records which ledger it was checked against


def load_ledger(root: str | Path = LEDGER_DIR) -> Ledger:
    root = Path(root)
    files = sorted(root.glob("*.yaml"))
    if root / "sources.yaml" not in files:
        raise FileNotFoundError(f"no evidence ledger in {root}")
    digest = hashlib.sha256()
    docs: dict[str, dict[str, Any]] = {}
    for f in files:
        raw = f.read_bytes()
        digest.update(f.name.encode() + b"\0" + raw)
        docs[f.name] = yaml.safe_load(raw)
        if docs[f.name].get("version") != 1:
            raise ValueError(f"{f.name}: unsupported ledger version")
    docs.pop("sources.yaml")
    claims: dict[str, Claim] = {}
    private: set[str] = set()
    for doc in docs.values():
        for c in doc["claims"]:
            if c["id"] in claims or c["id"] in private:
                raise ValueError(f"duplicate claim id {c['id']}")
            if c["visibility"] not in ("public", "synthetic-only"):  # an unknown visibility is treated as private
                private.add(c["id"])
                continue
            claims[c["id"]] = Claim(
                id=c["id"],
                claim=" ".join(c["claim"].split()),
                start=str(c["period"]["start"]),
                end=str(c["period"]["end"]),
                skills=tuple(c["skills"]),
                strength=c["strength"],
                synthetic_only=c["visibility"] == "synthetic-only",
            )
    return Ledger(claims, digest.hexdigest()[:12])
