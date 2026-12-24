"""Synthetic portfolio auction for figure F12 (bid and ROI frontier).

SYNTHETIC DATA. No company data goes into this file or its output. It
illustrates a general method: a bid sets two things at once, the chance of
winning and the return if you win, and winning is itself news about value.

Model (a common-value, first-price auction). A portfolio is worth V cents per
dollar of face, net of collection cost, lognormal around your estimate. Each of
four rivals sees V with its own lognormal error and bids a fixed share of what
it sees. You win when your bid beats all of them. Because rivals bid less when V
is low, the portfolios you win are worth less than your estimate on average:
the winner's curse. ``mean_if_naive`` is the return you would expect if you
ignored that.

Run from the repo root:  python3 scripts/synth/f12_bids.py
Writes content/data/synth/f12-bids.json.
"""

from __future__ import annotations

import json
import math
import random
from bisect import bisect_right
from pathlib import Path

SEED = 12
OUT = Path(__file__).resolve().parents[2] / "content" / "data" / "synth" / "f12-bids.json"
DRAWS = 20_000
ESTIMATE = 10.0  # your median estimate of net recoveries, cents per dollar of face
VALUE_SD = 0.25  # log sd of true value around the estimate
RIVALS = 4
RIVAL_SD = 0.15  # log sd of each rival's error
RIVAL_SHARE = 0.68  # share of its own estimate a rival bids
HURDLE = 0.20  # required return on the purchase price
BIDS = [round(5.0 + 0.25 * i, 2) for i in range(29)]  # 5 to 12 cents
EDGES = [round(-0.8 + 0.1 * i, 1) for i in range(29)]  # ROI histogram, -80% to +200%


def draws(seed: int = SEED, n: int = DRAWS) -> list[tuple[float, float]]:
    """(true value, highest rival bid) pairs."""
    rng = random.Random(seed)
    out = []
    for _ in range(n):
        v = ESTIMATE * math.exp(rng.gauss(0, VALUE_SD))
        top = max(RIVAL_SHARE * v * math.exp(rng.gauss(0, RIVAL_SD)) for _ in range(RIVALS))
        out.append((v, top))
    return out


def at_bid(pairs: list[tuple[float, float]], bid: float) -> dict:
    won = [v for v, top in pairs if bid > top]
    roi = [v / bid - 1 for v in won]
    hist = [0] * (len(EDGES) - 1)
    for r in roi:
        i = min(max(bisect_right(EDGES, r) - 1, 0), len(hist) - 1)
        hist[i] += 1
    n = len(won)
    mean_all = sum(v for v, _ in pairs) / len(pairs)
    return {
        "bid": bid,
        "win": round(n / len(pairs), 4),
        "mean_roi": round(sum(roi) / n, 4) if n else None,
        "mean_if_naive": round(mean_all / bid - 1, 4),
        "p_hurdle": round(sum(r >= HURDLE for r in roi) / n, 4) if n else None,
        "p_loss": round(sum(r < 0 for r in roi) / n, 4) if n else None,
        # Expected profit per 100 dollars of face offered, counting the auctions you lose as zero.
        "expected_profit": round(sum(v - bid for v in won) / len(pairs), 4),
        "hist": [round(h / n, 4) if n else 0 for h in hist],
    }


def generate(seed: int = SEED) -> dict:
    pairs = draws(seed)
    return {
        "figure": "F12",
        "synthetic": True,
        "generator": "scripts/synth/f12_bids.py",
        "seed": seed,
        "estimate": ESTIMATE,
        "rivals": RIVALS,
        "hurdle": HURDLE,
        "roi_edges": EDGES,
        "bids": [at_bid(pairs, b) for b in BIDS],
    }


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(generate(), separators=(",", ":")) + "\n")
    print(f"wrote {OUT.relative_to(OUT.parents[3])}")


if __name__ == "__main__":
    main()
