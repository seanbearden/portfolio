"""Synthetic collections accounts for figure F15 (where to stop collecting).

SYNTHETIC DATA. No company data goes into this file or its output. It
illustrates a general method: the chance that a delinquent account pays falls
with time since its last payment, while the effort to work it does not, so
collection effort and collected dollars sit in different weeks.

Model. ``ACCOUNTS`` accounts go delinquent in week 0. Each open account gets
``CONTACTS`` contact attempts a week. In week w it pays and leaves the queue
with probability ``P0 * exp(-w / TAU) + FLOOR``. The chance fades slowly on
purpose: late weeks still bring in real money, so stopping early is a trade-off
with a visible cost, not a free saving. The parameters are invented for that
lesson and are not fitted to, or meant to resemble, any lender's results.

Run from the repo root:  python3 scripts/synth/f15_writeoff.py
Writes content/data/synth/f15-writeoff.json.
"""

from __future__ import annotations

import json
import math
import random
from pathlib import Path

SEED = 15
OUT = Path(__file__).resolve().parents[2] / "content" / "data" / "synth" / "f15-writeoff.json"
ACCOUNTS = 5000
WEEKS = 26
CONTACTS = 3
P0, TAU, FLOOR = 0.07, 12.0, 0.002
BALANCE, BALANCE_SD = 420.0, 140.0


def pay_probability(week: int) -> float:
    return P0 * math.exp(-week / TAU) + FLOOR


def generate(seed: int = SEED) -> dict:
    rng = random.Random(seed)
    open_accounts = ACCOUNTS
    weeks = []
    for w in range(WEEKS):
        paid = sum(rng.random() < pay_probability(w) for _ in range(open_accounts))
        dollars = sum(max(40.0, rng.gauss(BALANCE, BALANCE_SD)) for _ in range(paid))
        weeks.append({"week": w + 1, "open": open_accounts, "contacts": open_accounts * CONTACTS, "collected": round(dollars)})
        open_accounts -= paid
    return {
        "figure": "F15",
        "synthetic": True,
        "generator": "scripts/synth/f15_writeoff.py",
        "seed": seed,
        "accounts": ACCOUNTS,
        "weeks": weeks,
    }


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(generate(), separators=(",", ":")) + "\n")
    print(f"wrote {OUT.relative_to(OUT.parents[3])}")


if __name__ == "__main__":
    main()
