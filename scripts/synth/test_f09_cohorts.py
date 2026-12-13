"""Checks that the F9 synthetic data shows what its caption claims."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import f09_cohorts as g  # noqa: E402


def pooled(data: dict, policy: str, mob: int) -> float:
    """Loan-weighted cumulative default rate at `mob`, over cohorts old enough."""
    num = den = 0.0
    for c in data["cohorts"]:
        if c["policy"] == policy and c["age"] >= mob:
            num += c["cumulative_default_rate"][mob - 1] * c["loans"]
            den += c["loans"]
    return num / den


def test_deterministic():
    assert g.generate() == g.generate()


def test_curves_are_monotone_rates_ending_at_cohort_age():
    for c in g.generate()["cohorts"]:
        r = c["cumulative_default_rate"]
        assert len(r) == c["age"]
        assert all(0.0 <= x <= 1.0 for x in r)
        assert all(b >= a for a, b in zip(r, r[1:]))


def test_rule_looks_better_young_and_is_worse_mature():
    d = g.generate()
    assert pooled(d, "rule", 4) < pooled(d, "baseline", 4)
    assert pooled(d, "rule", 18) > pooled(d, "baseline", 18)


def test_true_curves_cross_once_between_months_6_and_12():
    b = g.BASELINE
    r = g.RULE
    signs = [r.cdf(t) > b.cdf(t) for t in range(1, g.MAX_MOB + 1)]
    flips = [t for t in range(1, len(signs)) if signs[t] != signs[t - 1]]
    assert len(flips) == 1
    assert 6 <= flips[0] + 1 <= 12


def test_committed_json_matches_generator():
    committed = json.loads(g.OUT.read_text())
    assert committed == g.generate(), "re-run python3 scripts/synth/f09_cohorts.py"
