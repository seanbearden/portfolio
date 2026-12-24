"""Checks that the synthetic data for F10 and F12 to F15 (and the F19 simulation) shows what each caption claims."""

import json
import math
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent))

import f10_lead_test as f10  # noqa: E402
import f12_bids as f12  # noqa: E402
import f13_vehicles as f13  # noqa: E402
import f14_funding as f14  # noqa: E402
import f15_writeoff as f15  # noqa: E402


@pytest.mark.parametrize("module", [f10, f12, f13, f14, f15], ids=lambda m: m.__name__)
def test_committed_json_matches_generator(module):
    data = module.generate()
    assert json.loads(module.OUT.read_text()) == data, f"re-run python3 scripts/synth/{module.__name__}.py"
    assert data["synthetic"] is True
    assert (Path(__file__).parents[2] / data["generator"]).exists()


def test_f10_sources_start_on_the_wrong_side_and_end_on_the_right_one():
    a, b = (s["path"] for s in f10.generate()["sources"])
    assert f10.A.mean > f10.THRESHOLD > f10.B.mean
    assert a[9]["mean"] < f10.THRESHOLD < b[9]["mean"]
    assert a[-1]["mean"] > f10.THRESHOLD > b[-1]["mean"]
    assert f10.outside(a[-1]) and f10.outside(b[-1])


def test_f10_daily_peeking_misleads_far_more_often_than_one_look():
    p = f10.peeking_error()
    assert 0.03 < p["once"] < 0.07
    assert p["daily"] > 4 * p["once"]


def test_f12_higher_bids_win_more_and_earn_less():
    bids = f12.generate()["bids"]
    for lo, hi in zip(bids, bids[1:]):
        assert hi["win"] > lo["win"] and hi["mean_roi"] < lo["mean_roi"] and hi["p_loss"] > lo["p_loss"]
    assert all(b["mean_roi"] < b["mean_if_naive"] for b in bids)  # the winner's curse
    profits = [b["expected_profit"] for b in bids]
    assert 0 < profits.index(max(profits)) < len(bids) - 1  # an interior best bid
    assert all(abs(sum(b["hist"]) - 1) < 0.01 for b in bids)


def test_f13_has_order_violations_to_repair():
    pts = f13.generate()["points"]
    assert [p["miles"] for p in pts] == sorted({p["miles"] for p in pts})
    assert sum(b["price"] > a["price"] for a, b in zip(pts, pts[1:])) >= 5


def test_f14_staffing_raises_the_daily_mean_with_diminishing_returns():
    s = f14.generate()["staffing"]
    lean, planned, extra = (s[k]["mean"] for k in ("lean", "planned", "extra"))
    assert lean < planned < extra
    assert extra - planned < planned - lean


def test_f15_dollars_come_earlier_than_effort_but_stopping_early_costs_real_money():
    weeks = f15.generate()["weeks"]
    share = lambda key, n: sum(w[key] for w in weeks[:n]) / sum(w[key] for w in weeks)  # noqa: E731
    for n in (6, 12, 18):
        assert share("collected", n) > share("contacts", n) + 0.1
    half = next(n for n in range(1, len(weeks)) if share("contacts", n) >= 0.5)
    assert share("collected", half) < 0.8


def test_f19_signal_to_noise_peaks_at_a_middle_noise_level():
    """Reads the committed file: the generator needs numpy, which CI does not install."""
    d = json.loads((f15.OUT.parent / "f19-resonance.json").read_text())
    best = max(d["points"], key=lambda p: p["snr"])
    assert 0.09 <= best["d"] <= 0.2  # theory: dV / 2 = 0.125
    assert best["snr"] > 1.5 * d["points"][0]["snr"] and best["snr"] > 1.5 * d["points"][-1]["snr"]
    for p in d["points"]:
        if 0.09 <= p["d"] <= 0.18:
            theory = (d["a"] / p["d"]) ** 2 * math.exp(-0.25 / p["d"]) / math.sqrt(2)
            assert abs(p["snr"] / theory - 1) < 0.25
