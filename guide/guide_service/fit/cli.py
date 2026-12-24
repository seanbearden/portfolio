"""Make, check, approve and retire Fit Briefs from a terminal. Runs from a checkout; the service has no write path.

    python -m guide_service.fit.cli generate jd.txt --role "Head of AI" --org "Acme"   # spends real tokens
    python -m guide_service.fit.cli check   ../fit-briefs/acme-head-of-ai.yaml         # after editing it
    python -m guide_service.fit.cli publish ../fit-briefs/acme-head-of-ai.yaml         # asks for your name
    python -m guide_service.fit.cli list
    python -m guide_service.fit.cli expire SLUG

``generate`` writes a draft file and nothing else. ``publish`` is the only way a brief gets an address: it
re-checks every rule, shows the whole page as text, and waits for a person at a terminal to type their name.
There is no flag that skips the question, on purpose.

``publish``, ``list`` and ``expire`` use Application Default Credentials and GUIDE_GCP_PROJECT or --project.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import textwrap
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from .brief import Draft, cautions, load_draft, overall, problems, publication, save_draft
from .ledger import LEDGER_DIR, Ledger, load_ledger
from .store import FirestoreStore, Published, Store, new_slug

REPO = LEDGER_DIR.parents[1]
DRAFTS = REPO / "fit-briefs"  # git-ignored: this repository is public
AGREEMENT = REPO / "guide" / "evals" / "results" / "fit-agreement.json"
SITE = "https://seanbearden.com"
VERDICTS = {
    "demonstrated": "DEMONSTRATED",
    "transferable": "TRANSFERABLE",
    "gap": "GAP",
    "no_evidence": "NOT IN THE RECORD",
}


def render(page: dict[str, Any]) -> str:
    """Every word the published page will hold, as text."""
    out: list[str] = [f"{page['role']} at {page['org']}", "", *page["read"], ""]

    def cited(ids: list[str]) -> None:
        for c in ids:
            e = page["evidence"][c]
            out.append(f"      [{c}] {e['claim']} ({e['period']}, {e['strength']})")

    for r in page["rows"]:
        out.append(f"{VERDICTS[r['verdict']]}: {r['label']}{'' if r['must_have'] else ' (nice to have)'}")
        out.append(f"      Asked: {r['requirement']}")
        if r["note"]:
            out.append(f"      {r['note']}")
        cited(r["cites"])
    out += ["", "THE CASE AGAINST"]
    for d in page["case_against"]:
        out += [f"  - {d['doubt']}", f"      {d['answer'] or 'The record does not answer this.'}"]
        cited(d["cites"])
    out += ["", "HOW TO VERIFY THIS", *(f"  - {c['about']}: {c['question']}" for c in page["how_to_verify"])]
    return "\n".join("\n".join(textwrap.wrap(x, 110, subsequent_indent=" " * (len(x) - len(x.lstrip()) + 2)) or [""]) for x in out)


def gate_note(path: Path = AGREEMENT) -> str | None:
    """The agreement gate Sean set for the first real brief (docs/fit-brief.md). Shown, not enforced: he decides."""
    try:
        met = json.loads(path.read_text(encoding="utf-8"))["gate_met"] is True
    except (OSError, ValueError, KeyError):
        return "The agreement gate (weighted kappa of at least 0.7 against your own labels) has not been run."
    return None if met else "The agreement gate (weighted kappa of at least 0.7 against your own labels) is NOT met."


def report(draft: Draft, ledger: Ledger, out=sys.stdout) -> bool:
    bad = problems(draft, ledger)
    if bad:
        print("Not publishable. These entries break a rule as written:", *(f"  - {b}" for b in bad), sep="\n", file=out)
    else:
        print(f"Every rule holds. Read as a yes/no test, this brief is: {overall(draft.rows)}.", file=out)
    look = cautions(draft, ledger)
    if look:
        print("Look at these yourself:", *(f"  - {c}" for c in look), sep="\n", file=out)
    return not bad


def generate_cmd(jd: Path, role: str, org: str, out_path: Path | None, ledger: Ledger, model: Any, out=sys.stdout) -> int:
    from .graph import BriefFailed, generate

    path = out_path or DRAFTS / f"{re.sub(r'[^a-z0-9]+', '-', f'{org} {role}'.lower()).strip('-')}.yaml"
    if path.exists():
        print(f"{path} exists. Move it or pass --out: your edits are never overwritten.", file=out)
        return 1
    try:
        draft = generate(jd.read_text(encoding="utf-8"), role, org, ledger, model)
    except (BriefFailed, ValueError) as e:
        print(f"No draft: {e}", file=out)
        return 1
    path.parent.mkdir(parents=True, exist_ok=True)
    save_draft(draft, path)
    print(f"Draft: {path}\nModel: {', '.join(draft.run['models'])}, {draft.run['calls']} calls, ", end="", file=out)
    print(f"{draft.run['input_tokens']} tokens in, {draft.run['output_tokens']} out.", file=out)
    if draft.review:
        print("What the checks changed:", *(f"  - {r}" for r in draft.review), sep="\n", file=out)
    report(draft, ledger, out)
    return 0


def publish_cmd(
    path: Path,
    ledger: Ledger,
    get_store: Callable[[], Store],
    days: int,
    ask: Callable[[str], str] = input,
    is_terminal: Callable[[], bool] = sys.stdin.isatty,
    now: datetime | None = None,
    out=sys.stdout,
) -> int:
    now = now or datetime.now(UTC)
    draft = load_draft(path)
    if not report(draft, ledger, out):
        return 1
    page = publication(draft, ledger, now.date())
    print("", render(page), "", sep="\n", file=out)
    note = gate_note()
    if note:
        print(note, file=out)
    if not is_terminal():
        print("Not published: a person has to approve this at a terminal.", file=out)
        return 1
    expires = now + timedelta(days=days)
    print(f"This puts the text above at an unlisted public address until {expires:%B %d, %Y}.", file=out)
    name = " ".join(ask("Type your name to approve it, or press Enter to stop: ").split())
    if not name:
        print("Not published.", file=out)
        return 1
    slug = new_slug(draft.org, draft.role)
    get_store().add(Published(slug, page, approved_by=name, approved_at=now, expires_at=expires))
    print(f"Published: {SITE}/fit/{slug}\nRetire it with: python -m guide_service.fit.cli expire {slug}", file=out)
    return 0


def list_cmd(store: Store, now: datetime | None = None, out=sys.stdout) -> int:
    now = now or datetime.now(UTC)
    for p in sorted(store.all(), key=lambda p: p.approved_at, reverse=True):
        state = f"until {p.expires_at:%Y-%m-%d}" if p.live(now) else "expired"
        print(f"{SITE}/fit/{p.slug}  {state}, {p.views} views, approved by {p.approved_by} {p.approved_at:%Y-%m-%d}", file=out)
    return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="fit", description="Make, check, approve and retire Fit Briefs.")
    p.add_argument("--project", default=os.environ.get("GUIDE_GCP_PROJECT"))
    p.add_argument("--database", default=os.environ.get("FIT_DATABASE", "guestbook"))
    sub = p.add_subparsers(dest="action", required=True)
    g = sub.add_parser("generate", help="job description to draft file (calls the model)")
    g.add_argument("jd", type=Path)
    g.add_argument("--role", required=True)
    g.add_argument("--org", required=True)
    g.add_argument("--out", type=Path)
    c = sub.add_parser("check", help="re-check an edited draft")
    c.add_argument("draft", type=Path)
    b = sub.add_parser("publish", help="approve a draft and give it an address")
    b.add_argument("draft", type=Path)
    b.add_argument("--days", type=int, default=90, help="days until the address stops working (default 90)")
    sub.add_parser("list", help="published briefs, with view counts")
    e = sub.add_parser("expire", help="stop serving a brief now")
    e.add_argument("slug")
    a = p.parse_args(argv)

    def store() -> Store:
        return FirestoreStore(project=a.project, database=a.database)

    try:
        if a.action == "generate":
            from .graph import ChatModel

            return generate_cmd(a.jd, a.role, a.org, a.out, load_ledger(), ChatModel())
        if a.action == "check":
            return 0 if report(load_draft(a.draft), load_ledger()) else 1
        if a.action == "publish":
            if a.days < 1:
                p.error("--days must be at least 1")
            return publish_cmd(a.draft, load_ledger(), store, a.days)
    except ValidationError as err:
        print("The draft file is not well formed:", *(f"  - {'.'.join(map(str, x['loc']))}: {x['msg']}" for x in err.errors()), sep="\n")
        return 1
    if a.action == "list":
        return list_cmd(store())
    found = store().expire(a.slug, datetime.now(UTC))
    print(f"{a.slug}: {'expired' if found else 'not found'}")
    return 0 if found else 1


if __name__ == "__main__":
    raise SystemExit(main())
