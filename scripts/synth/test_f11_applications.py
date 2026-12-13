"""Checks the F11 synthetic applications: deterministic, sane, committed."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import f11_applications as g  # noqa: E402


def test_deterministic_and_committed():
    assert g.generate() == g.generate()
    assert json.loads(g.OUT.read_text()) == g.generate(), "re-run python3 scripts/synth/f11_applications.py"


def test_fields_are_in_range():
    apps = g.generate()["applications"]
    assert len(apps) == g.N
    assert len({a["id"] for a in apps}) == g.N
    for a in apps:
        assert a["monthly_income"] > 0
        assert 0 <= a["monthly_obligations"] < a["monthly_income"]
        assert 0 <= a["bureau_delinquencies"] <= 6
        assert a["requested_amount"] in (300, 500, 750, 1000, 1250, 1500, 2000)


def test_some_applicants_fail_identity():
    apps = g.generate()["applications"]
    assert 0 < sum(not a["identity_verified"] for a in apps) < g.N // 4
