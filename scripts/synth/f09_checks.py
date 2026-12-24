"""Numbers quoted in the draft essay on matured cohorts (docs/drafts/matured-cohorts.md).

SYNTHETIC DATA. Reads the figure F9 cohorts and the curves that generated them,
and prints every number the essay quotes, so none is typed in by hand:

1. pooled default rates by age, with a two-proportion z statistic;
2. the timing ratio G_rule / G_base against the threshold L_base / L_rule;
3. how often monthly peeking "finds" a difference between two identical policies.

Run from the repo root:  python3 scripts/synth/f09_checks.py
"""

from __future__ import annotations

import json
import math
import random

from f09_cohorts import BASELINE, OUT, RULE

Z_95 = 1.959964
PEEK_SEED = 7
PEEK_TRIALS = 20_000
PEEK_LOANS = 10_000
PEEK_MONTHS = 18


def pooled(cohorts: list[dict], policy: str, mob: int) -> tuple[float, int, int]:
    """Loan-weighted default rate at `mob`, loans and cohorts, over cohorts that old."""
    old = [c for c in cohorts if c["policy"] == policy and c["age"] >= mob]
    loans = sum(c["loans"] for c in old)
    defaults = sum(c["cumulative_default_rate"][mob - 1] * c["loans"] for c in old)
    return defaults / loans, loans, len(old)


def z_stat(p1: float, n1: int, p2: float, n2: int) -> float:
    """Two-proportion z with a pooled variance; positive when p1 > p2."""
    p = (p1 * n1 + p2 * n2) / (n1 + n2)
    return (p1 - p2) / math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2))


def peeking_error_rate(months: int = PEEK_MONTHS, trials: int = PEEK_TRIALS) -> tuple[float, float]:
    """False-alarm rates for two identical policies: (any monthly look, last look only).

    Each month's defaults are drawn on the loans still performing, in the normal
    approximation (hundreds of loans default, so it is close).
    """
    rng = random.Random(PEEK_SEED)
    n = PEEK_LOANS
    hazards = [
        (BASELINE.cdf(t) - BASELINE.cdf(t - 1)) / (1 - BASELINE.cdf(t - 1)) for t in range(1, months + 1)
    ]
    any_look = last_look = 0
    for _ in range(trials):
        d = [0.0, 0.0]
        alarms = []
        for h in hazards:
            for arm in (0, 1):
                alive = n - d[arm]
                d[arm] += rng.gauss(alive * h, math.sqrt(alive * h * (1 - h)))
            alarms.append(abs(z_stat(d[0] / n, n, d[1] / n, n)) > Z_95)
        any_look += any(alarms)
        last_look += alarms[-1]
    return any_look / trials, last_look / trials


def main() -> None:
    cohorts = json.loads(OUT.read_text())["cohorts"]
    print("age  rule   base   z      rule loans / cohorts")
    for mob in (4, 6, 9, 10, 12, 18):
        r, nr, cr = pooled(cohorts, "rule", mob)
        b, nb, _ = pooled(cohorts, "baseline", mob)
        print(f"{mob:>3}  {r:.2%}  {b:.2%}  {z_stat(r, nr, b, nb):+6.1f}  {nr} / {cr}")
    threshold = BASELINE.lifetime_loss / RULE.lifetime_loss
    print(f"\nthreshold L_base / L_rule = {threshold:.3f}")
    for mob in (4, 9, 10, 18):
        ratio = (RULE.cdf(mob) / RULE.lifetime_loss) / (BASELINE.cdf(mob) / BASELINE.lifetime_loss)
        print(f"timing ratio at {mob:>2} = {ratio:.3f}")
    any_look, last_look = peeking_error_rate()
    print(f"\nfalse alarms, identical policies: any of {PEEK_MONTHS} looks {any_look:.1%}, last look only {last_look:.1%}")


if __name__ == "__main__":
    main()
