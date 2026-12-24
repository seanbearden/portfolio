"""Stochastic resonance simulation for figure F19 (needs numpy).

Overdamped particle in the double well V(x) = x^4/4 - x^2/2, pushed by a weak
periodic force and by white noise of intensity D:

    dx/dt = x - x^3 + A cos(W t) + sqrt(2 D) xi(t)

Barrier dV = 1/4, wells at x = +-1. The force alone cannot carry the particle
over the barrier (A is far below the 2/(3 sqrt 3) = 0.385 it would need). For
each D this script integrates many independent particles (Euler-Maruyama) and
measures the signal-to-noise ratio of x at the driving frequency: pi * a^2 / S,
with a the amplitude of the mean response at W and S the noise power spectrum
there. Linear-response theory gives pi (A/D)^2 r, with the Kramers rate
r = exp(-dV/D) / (sqrt 2 pi), which peaks at D = dV/2 = 0.125.

Run from the repo root:  python3 scripts/synth/f19_resonance.py
Writes content/data/synth/f19-resonance.json.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np

SEED = 19
OUT = Path(__file__).resolve().parents[2] / "content" / "data" / "synth" / "f19-resonance.json"
A, W = 0.12, 0.1
DT = 0.05
PERIODS, WARMUP = 24, 6
PARTICLES = 1500
NOISE = [0.04, 0.05, 0.06, 0.075, 0.09, 0.105, 0.125, 0.15, 0.18, 0.22, 0.27, 0.33, 0.4, 0.5]


def simulate(seed: int = SEED) -> list[dict[str, float]]:
    rng = np.random.default_rng(seed)
    d = np.array(NOISE)[:, None]
    x = np.where(rng.random((len(NOISE), PARTICLES)) < 0.5, -1.0, 1.0)
    kick = np.sqrt(2 * d * DT)
    per = round(2 * math.pi / W / DT)
    spectrum = np.zeros_like(x, dtype=complex)
    for i in range((PERIODS + WARMUP) * per):
        t = i * DT
        x = x + (x - x**3 + A * math.cos(W * t)) * DT + kick * rng.standard_normal(x.shape)
        if i >= WARMUP * per:
            spectrum += x * complex(math.cos(W * t), -math.sin(W * t)) * DT
    span = PERIODS * per * DT
    mean = spectrum.mean(axis=1)
    noise = (np.abs(spectrum - mean[:, None]) ** 2).sum(axis=1) / (PARTICLES - 1) / span
    amp = 2 * np.abs(mean) / span
    return [
        {"d": n, "snr": round(float(math.pi * a * a / s), 4), "amplitude": round(float(a), 4)}
        for n, a, s in zip(NOISE, amp, noise)
    ]


def generate(seed: int = SEED) -> dict:
    return {"figure": "F19", "generator": "scripts/synth/f19_resonance.py", "seed": seed, "a": A, "w": W, "particles": PARTICLES, "points": simulate(seed)}


if __name__ == "__main__":
    OUT.write_text(json.dumps(generate(), separators=(",", ":")) + "\n")
    print(f"wrote {OUT.relative_to(OUT.parents[3])}")
