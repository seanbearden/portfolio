"""Synthetic month of loan funding for figure F14 (forecast against goal).

SYNTHETIC DATA. No company data goes into this file or its output. It
illustrates a general method: forecast the month-end total from the days seen so
far, and let call-center capacity, not only demand, limit what can fund.

Model. Each business day brings Poisson(``DEMAND``) leads. Agents can work
``agents * CALLS`` of them; the rest go cold. Each worked lead funds with
probability ``month_rate``, and a funded loan averages ``LOAN`` thousand
dollars. ``month_rate`` differs from month to month around ``RATE`` and is not
known in advance, which is why early forecasts are wide. The figure's model
(site/src/figures/F14-funding-forecast/model.ts) does the forecasting; this
script supplies the days and each staffing level's daily mean and spread at the
typical rate.

Run from the repo root:  python3 scripts/synth/f14_funding.py
Writes content/data/synth/f14-funding.json.
"""

from __future__ import annotations

import json
import math
import random
from pathlib import Path

SEED = 5
OUT = Path(__file__).resolve().parents[2] / "content" / "data" / "synth" / "f14-funding.json"
DAYS = 21
GOAL = 2100.0  # thousand dollars for the month
DEMAND = 520.0  # leads per day
CALLS = 40  # leads one agent can work in a day
RATE = 0.30  # typical share of worked leads that fund
RATE_SD = 0.024  # month-to-month sd of that rate
LOAN, LOAN_SD = 0.75, 0.30  # thousand dollars per funded loan
STAFFING = {"lean": 9, "planned": 11, "extra": 13}


def poisson(rng: random.Random, lam: float) -> int:
    """Normal approximation; lam is large here."""
    return max(0, round(rng.gauss(lam, math.sqrt(lam))))


def day_total(rng: random.Random, agents: int, rate: float) -> float:
    worked = min(poisson(rng, DEMAND), agents * CALLS)
    funded = sum(rng.random() < rate for _ in range(worked))
    return max(0.0, rng.gauss(funded * LOAN, math.sqrt(funded) * LOAN_SD))


def generate(seed: int = SEED) -> dict:
    rng = random.Random(seed)
    month_rate = rng.gauss(RATE, RATE_SD)
    actual = [round(day_total(rng, STAFFING["planned"], month_rate), 1) for _ in range(DAYS)]
    staffing = {}
    for level, agents in STAFFING.items():
        xs = [day_total(rng, agents, RATE) for _ in range(1500)]
        mean = sum(xs) / len(xs)
        sd = math.sqrt(sum((x - mean) ** 2 for x in xs) / (len(xs) - 1))
        staffing[level] = {"agents": agents, "capacity": agents * CALLS, "mean": round(mean, 2), "sd": round(sd, 2)}
    return {
        "figure": "F14",
        "synthetic": True,
        "generator": "scripts/synth/f14_funding.py",
        "seed": seed,
        "days": DAYS,
        "goal": GOAL,
        "demand": DEMAND,
        "rate_cv": round(RATE_SD / RATE, 4),  # prior spread of the month's rate, relative to typical
        "actual": actual,
        "staffing": staffing,
    }


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(generate(), separators=(",", ":")) + "\n")
    print(f"wrote {OUT.relative_to(OUT.parents[3])}")


if __name__ == "__main__":
    main()
