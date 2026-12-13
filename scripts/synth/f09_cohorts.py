"""Synthetic loan cohorts for figure F9 (cohort maturation).

SYNTHETIC DATA. No company data goes into this file or its output. The shape
illustrates a general method: judge an underwriting rule on matured cohorts,
because loss curves with different timing can cross.

Model. Cohort c books n_c loans. A loan from policy p defaults by month t on
book with probability given by a Weibull CDF scaled to a lifetime loss rate:

    F_p(t) = L_p * (1 - exp(-(t / s_p) ** k_p))

The baseline defaults early (k < 1.5, small s); the rule change admits loans
that default later but more often (larger L, s and k). Before about month 9
the rule looks better; after it, worse. Each cohort's monthly defaults are
binomial draws on the conditional hazard, so curves are noisy, monotone and
end at the cohort's age on the as-of date.

Run from the repo root:  python3 scripts/synth/f09_cohorts.py
Writes content/data/synth/f09-cohorts.json.
"""

from __future__ import annotations

import json
import math
import random
from dataclasses import dataclass
from pathlib import Path

SEED = 20261213
OUT = Path(__file__).resolve().parents[2] / "content" / "data" / "synth" / "f09-cohorts.json"
MAX_MOB = 24


@dataclass(frozen=True)
class Policy:
    key: str
    label: str
    lifetime_loss: float  # L
    scale: float  # s, months
    shape: float  # k

    def cdf(self, t: float) -> float:
        if t <= 0:
            return 0.0
        return self.lifetime_loss * (1.0 - math.exp(-((t / self.scale) ** self.shape)))


BASELINE = Policy("baseline", "Baseline policy", lifetime_loss=0.12, scale=6.0, shape=1.2)
RULE = Policy("rule", "Rule change", lifetime_loss=0.16, scale=10.0, shape=1.8)


def binomial(rng: random.Random, n: int, p: float) -> int:
    """Exact binomial draw for the modest n used here (stdlib only)."""
    return sum(1 for _ in range(n) if rng.random() < p)


def simulate_cohort(rng: random.Random, policy: Policy, loans: int, age: int) -> list[float]:
    """Cumulative default rate at months 1..age (age capped at MAX_MOB)."""
    alive = loans
    defaulted = 0
    curve: list[float] = []
    for t in range(1, min(age, MAX_MOB) + 1):
        survive_prev = 1.0 - policy.cdf(t - 1)
        hazard = (policy.cdf(t) - policy.cdf(t - 1)) / survive_prev if survive_prev > 0 else 0.0
        d = binomial(rng, alive, hazard)
        alive -= d
        defaulted += d
        curve.append(round(defaulted / loans, 5))
    return curve


def generate(seed: int = SEED) -> dict:
    """Baseline cohorts booked for 12 months, then the rule for 24 months, as of the last month."""
    rng = random.Random(seed)
    cohorts = []
    total_months = 36
    for i in range(total_months):
        policy = BASELINE if i < 12 else RULE
        age = total_months - i  # months on book at the as-of date
        loans = rng.randint(700, 1100)
        cohorts.append(
            {
                "id": f"c{i + 1:02d}",
                "booked_month": i + 1,
                "policy": policy.key,
                "loans": loans,
                "age": min(age, MAX_MOB),
                "cumulative_default_rate": simulate_cohort(rng, policy, loans, age),
            }
        )
    return {
        "figure": "F9",
        "synthetic": True,
        "generator": "scripts/synth/f09_cohorts.py",
        "seed": seed,
        "max_months_on_book": MAX_MOB,
        "policies": [
            {"key": p.key, "label": p.label, "true_curve": [round(p.cdf(t), 5) for t in range(1, MAX_MOB + 1)]}
            for p in (BASELINE, RULE)
        ],
        "cohorts": cohorts,
    }


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(generate(), separators=(",", ":")) + "\n")
    print(f"wrote {OUT.relative_to(OUT.parents[3])}")


if __name__ == "__main__":
    main()
