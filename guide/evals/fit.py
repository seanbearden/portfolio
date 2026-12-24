"""The Fit Brief's two gates, fixed in the overhaul plan before any brief existed.

    python -m evals.fit batch JD_DIR DRAFT_DIR          # the only live step: one brief per .txt file, spends real tokens
    python -m evals.fit sheet DRAFT_DIR labels.csv      # requirements to label, with the tool's verdicts left out
    python -m evals.fit agreement DRAFT_DIR labels.csv  # weighted kappa against those labels
    python -m evals.fit false-strong DRAFT_DIR          # unrelated roles: how many came out "strong"?

- Agreement: 30 roles, labeled before the tool's output is seen. Linear-weighted Cohen's kappa of at least 0.7.
  It comes before the first real brief is sent. The interval is a bootstrap over roles, not rows, because rows
  of one brief share a job description and a model call.
- False strong: 60 unrelated roles, zero called strong. It comes before any public job-description box.

Results hold counts only, no job description and no role, so they can be committed.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import random
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from guide_service.fit.brief import RANK, load_draft, overall, save_draft

RESULTS = Path(__file__).parent / "results"
KAPPA_GATE, ROLES_NEEDED = 0.7, 30
UNRELATED_NEEDED = 60
FIELDS = ["draft", "row", "must_have", "requirement", "label"]


def weighted_kappa(pairs: list[tuple[int, int]]) -> float:
    """Linear-weighted Cohen's kappa over the four ordered verdicts.

    kappa = 1 - sum(w O) / sum(w E) with w = |i - j|: O is the observed table and E the table two raters
    with the same marginals would produce independently. NaN when both raters only ever used one same label.
    """
    n = len(pairs)
    a, b = Counter(x for x, _ in pairs), Counter(y for _, y in pairs)
    observed = sum(abs(x - y) for x, y in pairs) / n if n else math.nan
    expected = sum(abs(i - j) * a[i] * b[j] for i in a for j in b) / n**2 if n else math.nan
    return 1 - observed / expected if expected else math.nan


def cluster_interval(clusters: list[list[tuple[int, int]]], reps: int = 2000, seed: int = 7) -> tuple[float, float]:
    """95% percentile bootstrap, resampling whole briefs."""
    rng = random.Random(seed)
    stats = (weighted_kappa([p for c in rng.choices(clusters, k=len(clusters)) for p in c]) for _ in range(reps))
    ks = sorted(k for k in stats if not math.isnan(k))
    return (ks[int(0.025 * len(ks))], ks[min(len(ks) - 1, int(0.975 * len(ks)))]) if ks else (math.nan, math.nan)


def upper_bound(failures: int, n: int, alpha: float = 0.05) -> float:
    """One-sided exact (Clopper-Pearson) upper bound on a rate: the p at which P(X <= failures) = alpha."""
    if failures >= n:
        return 1.0
    lo, hi = 0.0, 1.0
    for _ in range(60):
        p = (lo + hi) / 2
        cdf = sum(math.comb(n, k) * p**k * (1 - p) ** (n - k) for k in range(failures + 1))
        lo, hi = (p, hi) if cdf > alpha else (lo, p)
    return hi


def drafts(folder: Path) -> dict[str, Any]:
    found = {f.stem: load_draft(f) for f in sorted(folder.glob("*.yaml"))}
    if not found:
        raise SystemExit(f"no drafts in {folder}")
    return found


def write_sheet(folder: Path, out: Path) -> int:
    if out.exists():
        raise SystemExit(f"{out} exists; labels are never overwritten")
    rows = [
        {"draft": name, "row": r.id, "must_have": r.must_have, "requirement": r.requirement, "label": ""}
        for name, d in drafts(folder).items()
        for r in d.rows
    ]
    random.Random(7).shuffle(rows)  # rows of one role apart, so one answer does not anchor the next
    with out.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, FIELDS)
        w.writeheader()
        w.writerows(rows)
    return len(rows)


def agreement(folder: Path, labels: Path) -> dict[str, Any]:
    tool = {(name, r.id): r.verdict for name, d in drafts(folder).items() for r in d.rows}
    clusters: dict[str, list[tuple[int, int]]] = {}
    seen: set[tuple[str, str]] = set()
    with labels.open(newline="", encoding="utf-8") as f:
        for line, r in enumerate(csv.DictReader(f), start=2):
            key, mine = (r["draft"], r["row"]), r["label"].strip().lower().replace(" ", "_")
            if mine not in RANK:
                raise SystemExit(f"line {line}: label must be one of {', '.join(RANK)}, not {r['label']!r}")
            if key not in tool or key in seen:
                raise SystemExit(f"line {line}: {key} is {'repeated' if key in seen else 'in no draft'}")
            seen.add(key)
            clusters.setdefault(key[0], []).append((RANK[mine], RANK[tool[key]]))
    if len(seen) != len(tool):
        raise SystemExit(f"{len(tool) - len(seen)} rows have no label")
    pairs = [p for c in clusters.values() for p in c]
    kappa = weighted_kappa(pairs)
    lo, hi = cluster_interval(list(clusters.values()))
    clean = [None if math.isnan(x) else round(x, 3) for x in (kappa, lo, hi)]
    return {
        "roles": len(clusters),
        "rows": len(pairs),
        "kappa": clean[0],
        "interval_95": clean[1:],
        "exact_match": round(sum(x == y for x, y in pairs) / len(pairs), 3),
        "tool_higher": sum(y > x for x, y in pairs),  # overselling, the direction that matters
        "tool_lower": sum(y < x for x, y in pairs),
        "gate": f"kappa >= {KAPPA_GATE} on at least {ROLES_NEEDED} roles",
        "gate_met": len(clusters) >= ROLES_NEEDED and kappa >= KAPPA_GATE,
    }


def false_strong(folder: Path) -> dict[str, Any]:
    reads = Counter(overall(d.rows) for d in drafts(folder).values())
    n, k = sum(reads.values()), reads["strong"]
    return {
        "roles": n,
        "strong": k,
        "partial": reads["partial"],
        "weak": reads["weak"],
        "rate_upper_95": round(upper_bound(k, n), 4),
        "gate": f"0 strong on at least {UNRELATED_NEEDED} unrelated roles",
        "gate_met": n >= UNRELATED_NEEDED and k == 0,
    }


def batch(jds: Path, out: Path, model: Any = None) -> int:
    """Drafts one brief per job description. Safe to stop and rerun: a finished draft is skipped."""
    from guide_service.fit.graph import BriefFailed, ChatModel, generate
    from guide_service.fit.ledger import load_ledger

    ledger, failed = load_ledger(), 0
    model = model or ChatModel()
    out.mkdir(parents=True, exist_ok=True)
    for f in sorted(jds.glob("*.txt")):
        target = out / f"{f.stem}.yaml"
        if target.exists():
            continue
        try:
            save_draft(generate(f.read_text(encoding="utf-8"), f.stem, "eval", ledger, model), target)
            print(f"{f.stem}: drafted")
        except (BriefFailed, ValueError) as e:
            failed += 1
            print(f"{f.stem}: {e}")
    return failed


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="evals.fit")
    p.add_argument("step", choices=["batch", "sheet", "agreement", "false-strong"])
    p.add_argument("folder", type=Path)
    p.add_argument("other", type=Path, nargs="?")
    a = p.parse_args(argv)
    if a.step != "false-strong" and a.other is None:
        p.error(f"{a.step} needs a second path")
    if a.step == "batch":
        return 1 if batch(a.folder, a.other) else 0
    if a.step == "sheet":
        print(f"{write_sheet(a.folder, a.other)} rows. Fill in label with one of: {', '.join(RANK)}")
        return 0
    result = agreement(a.folder, a.other) if a.step == "agreement" else false_strong(a.folder)
    result = {"run_at": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"), **result}
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / f"fit-{a.step}.json").write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
