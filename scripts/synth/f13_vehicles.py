"""Synthetic vehicle prices for figure F13 (isotonic regression, step by step).

SYNTHETIC DATA. No company or market data goes into this file or its output.
Price falls with mileage on an exponential curve, with lognormal noise, so
neighbouring cars often break the order that the fit has to restore.

Run from the repo root:  python3 scripts/synth/f13_vehicles.py
Writes content/data/synth/f13-vehicles.json.
"""

from __future__ import annotations

import json
import math
import random
from pathlib import Path

SEED = 13
OUT = Path(__file__).resolve().parents[2] / "content" / "data" / "synth" / "f13-vehicles.json"
N = 24


def generate(seed: int = SEED) -> dict:
    rng = random.Random(seed)
    miles = sorted(rng.sample(range(8, 160), N))  # thousands, distinct
    points = [
        {"miles": m, "price": round(26.0 * math.exp(-m / 110) * math.exp(rng.gauss(0, 0.13)), 1)} for m in miles
    ]
    return {
        "figure": "F13",
        "synthetic": True,
        "generator": "scripts/synth/f13_vehicles.py",
        "seed": seed,
        "points": points,  # miles and price both in thousands
    }


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(generate(), separators=(",", ":")) + "\n")
    print(f"wrote {OUT.relative_to(OUT.parents[3])}")


if __name__ == "__main__":
    main()
