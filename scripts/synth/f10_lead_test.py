"""Synthetic lead-source test for figure F10 (a threshold drawn before the test).

SYNTHETIC DATA. No company data goes into this file or its output. It
illustrates a general method: fix the profit threshold, the sample size and the
decision day before a test starts, then read the test once, on that day.

Model. Each funded loan from source s earns ``gain`` when it repays and loses
``loss`` when it defaults (probability ``p_default``), net of the source's cost
per funded loan. Loans fund at a Poisson rate per day. Each path stores the
running count, mean and standard deviation of profit per funded loan, by day.

The two sources sit on opposite sides of the threshold in truth. The seed is
chosen so that each starts on the WRONG side of the line, which is the case the
figure is about; ``peeking_error`` measures how often looking every day misleads
in general, over many simulated tests of a source that sits exactly on the line.

Run from the repo root:  python3 scripts/synth/f10_lead_test.py
Writes content/data/synth/f10-lead-test.json.
"""

from __future__ import annotations

import json
import math
import random
from dataclasses import dataclass
from pathlib import Path

SEED = 209
OUT = Path(__file__).resolve().parents[2] / "content" / "data" / "synth" / "f10-lead-test.json"
DAYS = 60
THRESHOLD = 30.0  # dollars of profit per funded loan, fixed before day 1
LOANS_PER_DAY = 14.0
MIN_LOANS = 30  # earliest look counted when measuring what daily peeking does
Z95 = 1.959964


@dataclass(frozen=True)
class Source:
    key: str
    label: str
    p_default: float
    gain: float
    loss: float
    cost: float

    @property
    def mean(self) -> float:
        return (1 - self.p_default) * self.gain - self.p_default * self.loss - self.cost

    def draw(self, rng: random.Random) -> float:
        return (-self.loss if rng.random() < self.p_default else self.gain) - self.cost


A = Source("a", "Source A", p_default=0.16, gain=160.0, loss=320.0, cost=25.0)
B = Source("b", "Source B", p_default=0.22, gain=160.0, loss=320.0, cost=45.0)


def poisson(rng: random.Random, lam: float) -> int:
    limit, k, p = math.exp(-lam), 0, 1.0
    while True:
        p *= rng.random()
        if p <= limit:
            return k
        k += 1


def run(rng: random.Random, source: Source, days: int = DAYS) -> list[dict]:
    """Running count, mean and sample sd of profit per funded loan, by day."""
    n, total, squares, path = 0, 0.0, 0.0, []
    for _ in range(days):
        for _ in range(poisson(rng, LOANS_PER_DAY)):
            x = source.draw(rng)
            n, total, squares = n + 1, total + x, squares + x * x
        mean = total / n if n else 0.0
        sd = math.sqrt(max(0.0, squares - n * mean * mean) / (n - 1)) if n > 1 else 0.0
        path.append({"n": n, "mean": round(mean, 2), "sd": round(sd, 2)})
    return path


def outside(point: dict) -> bool:
    """True when the 95% interval excludes the threshold."""
    return point["n"] > 1 and abs(point["mean"] - THRESHOLD) > Z95 * point["sd"] / math.sqrt(point["n"])


def peeking_error(seed: int = 1, tests: int = 1000) -> dict[str, float]:
    """False-call rates for a source exactly on the threshold: one look at the end, or a look every day."""
    rng = random.Random(seed)
    on_line = Source("null", "On the line", 0.16, 160.0, 320.0, cost=(0.84 * 160 - 0.16 * 320) - THRESHOLD)
    once = daily = 0
    for _ in range(tests):
        path = run(rng, on_line)
        once += outside(path[-1])
        daily += any(outside(p) for p in path if p["n"] >= MIN_LOANS)
    return {"tests": tests, "once": round(once / tests, 3), "daily": round(daily / tests, 3)}


def generate(seed: int = SEED) -> dict:
    rng = random.Random(seed)
    return {
        "figure": "F10",
        "synthetic": True,
        "generator": "scripts/synth/f10_lead_test.py",
        "seed": seed,
        "days": DAYS,
        "threshold": THRESHOLD,
        "peeking": peeking_error(),
        "sources": [
            {"key": s.key, "label": s.label, "true_mean": round(s.mean, 2), "path": run(rng, s)} for s in (A, B)
        ],
    }


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(generate(), separators=(",", ":")) + "\n")
    print(f"wrote {OUT.relative_to(OUT.parents[3])}")


if __name__ == "__main__":
    main()
