"""Synthetic loan applications for figure F11 (staged underwriting tree).

SYNTHETIC DATA. Profiles are drawn from simple distributions chosen to make
every branch of the tree visible; they describe no lender's applicants. The
tree itself (stages, rules, adverse-action reasons) lives with the figure in
site/src/figures/F11-underwriting-tree/tree.ts.

Run from the repo root:  python3 scripts/synth/f11_applications.py
Writes content/data/synth/f11-applications.json.
"""

from __future__ import annotations

import json
import random
from pathlib import Path

SEED = 1113
N = 120
OUT = Path(__file__).resolve().parents[2] / "content" / "data" / "synth" / "f11-applications.json"


def profile(rng: random.Random, i: int) -> dict:
    requested = rng.choice([300, 500, 750, 1000, 1250, 1500, 2000])
    income = int(rng.lognormvariate(8.15, 0.4))  # monthly, median about $3,500
    return {
        "id": f"a{i + 1:03d}",
        "identity_verified": rng.random() > 0.07,
        "monthly_income": income,
        "requested_amount": requested,
        "bureau_delinquencies": min(6, int(rng.expovariate(0.55))),
        "monthly_obligations": int(income * rng.uniform(0.15, 0.75)),
    }


def generate(seed: int = SEED) -> dict:
    rng = random.Random(seed)
    return {
        "figure": "F11",
        "synthetic": True,
        "generator": "scripts/synth/f11_applications.py",
        "seed": seed,
        "applications": [profile(rng, i) for i in range(N)],
    }


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(generate(), separators=(",", ":")) + "\n")
    print(f"wrote {OUT.relative_to(OUT.parents[3])}")


if __name__ == "__main__":
    main()
