"""Holds the draft essay on matured cohorts to the numbers the data gives."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import f09_checks as k

COHORTS = json.loads(k.OUT.read_text())["cohorts"]


def test_pooled_rates_quoted_in_the_essay():
    quoted = {4: (5.4, 2.8, 21), 6: (7.4, 5.3, 19), 9: (9.4, 9.0, 16), 10: (10.0, 10.0, 15), 12: (10.7, 12.0, 13), 18: (11.7, 15.0, 7)}
    for mob, (base, rule, n) in quoted.items():
        b, _, _ = k.pooled(COHORTS, "baseline", mob)
        r, _, cohorts = k.pooled(COHORTS, "rule", mob)
        assert (round(100 * b, 1), round(100 * r, 1), cohorts) == (base, rule, n)


def test_early_read_is_significant_and_wrong():
    r, nr, _ = k.pooled(COHORTS, "rule", 4)
    b, nb, _ = k.pooled(COHORTS, "baseline", 4)
    assert round(k.z_stat(r, nr, b, nb)) == -11
    assert k.RULE.lifetime_loss > k.BASELINE.lifetime_loss


def test_peeking_inflates_false_alarms():
    any_look, last_look = k.peeking_error_rate(trials=4000)
    assert 0.17 < any_look < 0.23
    assert 0.04 < last_look < 0.06
