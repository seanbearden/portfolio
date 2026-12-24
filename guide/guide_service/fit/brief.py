"""The brief itself and the rules it must pass. No model, no network.

The rules, enforced here and nowhere else:
- every citation is a ledger claim that may appear on the site;
- "demonstrated" needs at least one cited claim that ran in production;
- "transferable" needs a sentence that states the translation, "gap" one that names the gap and the plan;
- "no_evidence" says nothing: the page shows "Not in the record";
- every number in a sentence about Sean, or in the label of a row that claims a fit, is in a claim it cites.

``settle_row`` applies them to a model's proposal: a row that breaks one is moved down, never repaired.
``problems`` applies them to a finished draft, after Sean's edits: publishing refuses until it is empty.
"""

from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Any, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field

from ..corpus import Passage
from ..graph import unsourced_numbers
from .ledger import Claim, Ledger

Verdict = Literal["demonstrated", "transferable", "gap", "no_evidence"]
RANK: dict[str, int] = {"no_evidence": 0, "gap": 1, "transferable": 2, "demonstrated": 3}

# "Strong" is what the false-strong gate counts (docs/fit-brief.md). Fixed before any eval was run.
STRONG_SHARE = 2 / 3
STRONG_MIN = 3


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")  # a misspelled key in an edited draft is an error, not a silent loss


class Row(_Strict):
    id: str
    label: str
    requirement: str
    must_have: bool
    verdict: Verdict
    cites: list[str] = []
    note: str = ""


class Doubt(_Strict):
    doubt: str
    answer: str = ""  # empty: the page says the record does not answer it
    cites: list[str] = []


class Check(_Strict):
    row: str
    question: str


class Draft(_Strict):
    """The file Sean edits. ``review`` and ``run`` are for him and are never published."""

    version: Literal[1] = 1
    role: str = Field(min_length=1, max_length=120)
    org: str = Field(min_length=1, max_length=120)
    rows: list[Row]
    case_against: list[Doubt] = []
    how_to_verify: list[Check] = []
    review: list[str] = []
    run: dict[str, Any] = {}


def loose_numbers(text: str, claims: list[Claim], also: str = "") -> list[str]:
    """Numbers in ``text`` found neither in the cited claims nor in ``also``."""
    sources = [Passage(id=c.id, kind="claim", title="", text=c.text(), url="") for c in claims]
    return unsourced_numbers(text, [*sources, Passage(id="also", kind="page", title="", text=also, url="")])


def settle_row(row: Row, ledger: Ledger) -> tuple[Row, list[str]]:
    """The row the rules allow, at or below the proposed verdict, and why it moved."""
    flags: list[str] = []
    at = f"{row.id} ({row.label})"
    cites = [c for c in dict.fromkeys(row.cites) if c in ledger.claims]
    dropped = [c for c in dict.fromkeys(row.cites) if c not in ledger.claims]
    if dropped:
        flags.append(f"{at}: dropped citations that are not usable ledger claims: {', '.join(dropped)}")
    note = " ".join(row.note.split())

    def silent(why: str) -> tuple[Row, list[str]]:
        flags.append(f"{at}: {row.verdict} became no_evidence: {why}")
        return row.model_copy(update={"verdict": "no_evidence", "cites": [], "note": ""}), flags

    if row.verdict == "no_evidence":
        return row.model_copy(update={"cites": [], "note": ""}), flags
    if not cites:
        return silent("nothing in the ledger is cited")
    claims = [ledger.claims[c] for c in cites]
    # A gap may repeat the requirement's own number ("no team of 20 in the record"); a claim of fit may not.
    loose = loose_numbers(note, claims, row.requirement if row.verdict == "gap" else "")
    if loose:
        return silent(f"{', '.join(loose)} is in no cited claim. The sentence was: {note}")
    # read_of() puts the label in a sentence that says the record shows it.
    named = [] if row.verdict == "gap" else loose_numbers(row.label, claims)
    if named:
        return silent(f"its label says {', '.join(named)}, which is in no cited claim")
    verdict = row.verdict
    if verdict == "demonstrated" and not any(c.strength == "production" for c in claims):
        verdict = "transferable"
        flags.append(f"{at}: demonstrated became transferable: no cited claim ran in production")
    if verdict != "demonstrated" and not note:
        return silent("no sentence states the translation or the gap")
    return row.model_copy(update={"verdict": verdict, "cites": cites, "note": note}), flags


def settle_doubt(d: Doubt, rows: list[Row], ledger: Ledger) -> tuple[Doubt | None, list[str]]:
    """Keeps the doubt and drops a bad answer. A doubt is dropped only when it states a number from nowhere."""
    cites = [c for c in dict.fromkeys(d.cites) if c in ledger.claims]
    claims = [ledger.claims[c] for c in cites]
    asked = " ".join(r.requirement for r in rows)
    loose = loose_numbers(d.doubt, claims, asked)
    if loose or not d.doubt.strip():
        return None, [f"case against: dropped a doubt with an unsourced number ({', '.join(loose)}): {d.doubt}"]
    if d.answer.strip():
        why = "it cites nothing in the ledger" if not cites else ""
        bad = loose_numbers(d.answer, claims)
        if bad:
            why = f"{', '.join(bad)} is in no cited claim"
        if why:
            return Doubt(doubt=d.doubt.strip()), [f"case against: dropped an answer because {why}. It was: {d.answer}"]
        return Doubt(doubt=d.doubt.strip(), answer=d.answer.strip(), cites=cites), []
    return Doubt(doubt=d.doubt.strip()), []


def settle_check(c: Check, rows: list[Row], ledger: Ledger) -> tuple[Check | None, list[str]]:
    row = next((r for r in rows if r.id == c.row), None)
    if row is None or RANK[row.verdict] < RANK["transferable"]:
        return None, [f"how to verify: dropped a question about {c.row}, which claims no fit: {c.question}"]
    loose = loose_numbers(c.question, [ledger.claims[x] for x in row.cites], row.requirement)
    if loose or not c.question.strip():
        return None, [f"how to verify: dropped a question with an unsourced number: {c.question}"]
    return c, []


def problems(draft: Draft, ledger: Ledger) -> list[str]:
    """Every rule the draft breaks as it stands. Empty means it may be published."""
    out: list[str] = []
    if not draft.rows:
        out.append("the brief has no requirements")
    ids = [r.id for r in draft.rows]
    out += [f"row id {i} is used twice" for i in sorted({i for i in ids if ids.count(i) > 1})]
    for r in draft.rows:
        flags = settle_row(r, ledger)[1]
        out += flags
        if not flags and r.verdict == "no_evidence" and (r.cites or r.note.strip()):
            out.append(f"{r.id} ({r.label}): no_evidence must have no citation and no note")
        if len(set(r.cites)) != len(r.cites):
            out.append(f"{r.id} ({r.label}): the same entry is cited twice")
        if not r.label.strip() or not r.requirement.strip():
            out.append(f"{r.id}: label and requirement cannot be empty")
    # An edit can break what hangs off a row, so these are judged against the rows as written.
    for d in draft.case_against:
        kept, flags = settle_doubt(d, draft.rows, ledger)
        out += flags
        if len(set(d.cites)) != len(d.cites):
            out.append(f"case against: the same entry is cited twice: {d.doubt}")
        if kept and not flags and set(kept.cites) != set(d.cites):
            out.append(f"case against: citations that do nothing or do not exist: {', '.join(sorted(set(d.cites) - set(kept.cites)))}")
    if not out:  # settle_check reads the rows' citations, which are known good only now
        for c in draft.how_to_verify:
            out += settle_check(c, draft.rows, ledger)[1]
    return out


def cautions(draft: Draft, ledger: Ledger) -> list[str]:
    """Things no rule can settle and a person should look at before publishing."""
    out = []
    for r in draft.rows:
        claims = [ledger.claims[c] for c in r.cites if c in ledger.claims]
        asked = loose_numbers(r.requirement, claims)
        if r.verdict == "demonstrated" and asked:
            out.append(f"{r.id} ({r.label}): demonstrated, but the requirement asks for {', '.join(asked)}, which no cited claim states")
        if r.verdict == "gap":
            out.append(f"{r.id} ({r.label}): the plan is a commitment in your name. Keep it only if you would say it in an interview")
    if not draft.case_against:
        out.append("the case against is empty")
    return out


def overall(rows: list[Row]) -> Literal["strong", "partial", "weak"]:
    """The brief as a yes/no test: strong when two thirds of the must-haves, and at least three, are demonstrated."""
    must = [r for r in rows if r.must_have] or rows
    shown = sum(r.verdict == "demonstrated" for r in must)
    if shown >= STRONG_MIN and shown / len(must) >= STRONG_SHARE:
        return "strong"
    return "partial" if any(RANK[r.verdict] >= RANK["transferable"] for r in rows) else "weak"


def _join(labels: list[str]) -> str:
    return labels[0] if len(labels) == 1 else f"{', '.join(labels[:-1])} and {labels[-1]}"


def read_of(rows: list[Row]) -> list[str]:
    """The opening: where the fit is strong, then where it is not. Written by code, so it cannot outrun the rows."""
    must = [r for r in rows if r.must_have]
    base, kind = (must, "must-have requirements") if must else (rows, "requirements")
    by = {v: [r.label for r in base if r.verdict == v] for v in RANK}
    n = len(by["demonstrated"])
    first = f"Production work in the record demonstrates {n} of the {len(base)} {kind}" + (f": {_join(by['demonstrated'])}." if n else ".")
    parts = []
    if by["transferable"]:
        parts.append(f"carried over from related work: {_join(by['transferable'])}")
    if by["gap"]:
        parts.append(f"a gap: {_join(by['gap'])}")
    if by["no_evidence"]:
        parts.append(f"not in the record: {_join(by['no_evidence'])}")
    if not parts:
        return [first]
    rest = "; ".join(parts)
    return [first, f"{rest[0].upper()}{rest[1:]}."]


def publication(draft: Draft, ledger: Ledger, on: date) -> dict[str, Any]:
    """The page's data: self-contained, with the evidence copied in. Raises if any rule is broken."""
    bad = problems(draft, ledger)
    if bad:
        raise ValueError("not publishable:\n  " + "\n  ".join(bad))
    used = dict.fromkeys(c for part in (draft.rows, draft.case_against) for x in part for c in x.cites)
    return {
        "version": 1,
        "role": draft.role,
        "org": draft.org,
        "published_on": on.isoformat(),
        "read": read_of(draft.rows),
        "rows": [r.model_dump() for r in draft.rows],
        "case_against": [d.model_dump() for d in draft.case_against],
        "how_to_verify": [
            {"about": next(r.label for r in draft.rows if r.id == c.row), "question": c.question} for c in draft.how_to_verify
        ],
        "evidence": {c: ledger.claims[c].public() for c in used},
    }


def save_draft(draft: Draft, path: Path) -> None:
    text = yaml.safe_dump(draft.model_dump(), sort_keys=False, allow_unicode=True, width=110)
    path.write_text(text, encoding="utf-8")


def load_draft(path: Path) -> Draft:
    return Draft.model_validate(yaml.safe_load(path.read_text(encoding="utf-8")))
