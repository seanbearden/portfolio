"""Intervals for the eval's rates. Standard library only.

Rates over independent questions get an exact (Clopper-Pearson) 95% interval: it never
undercovers, which matters here because the rates sit near 1, where the normal
approximation collapses to zero width.

Citation precision is a rate over sentences, and sentences of one answer share a model call,
so they are not independent. It gets a bootstrap over questions instead (`cluster_bootstrap`).
"""

from __future__ import annotations

import math
import random
from collections.abc import Callable, Sequence


def _cdf(k: int, n: int, p: float) -> float:
    """P(X <= k) for X ~ Binomial(n, p)."""
    return math.fsum(math.comb(n, i) * p**i * (1 - p) ** (n - i) for i in range(k + 1))


def _bisect(f: Callable[[float], float], lo: float = 0.0, hi: float = 1.0) -> float:
    """Root of f, decreasing on [lo, hi]."""
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if f(mid) > 0 else (lo, mid)
    return (lo + hi) / 2


def exact_interval(k: int, n: int, alpha: float = 0.05) -> tuple[float, float]:
    """Two-sided Clopper-Pearson interval for k successes in n trials."""
    if not 0 <= k <= n or n == 0:
        raise ValueError(f"need 0 <= k <= n and n > 0, got k={k}, n={n}")
    # lower solves P(X >= k | p) = alpha/2; upper solves P(X <= k | p) = alpha/2
    lo = 0.0 if k == 0 else _bisect(lambda p: _cdf(k - 1, n, p) - (1 - alpha / 2))
    hi = 1.0 if k == n else _bisect(lambda p: _cdf(k, n, p) - alpha / 2)
    return lo, hi


def zero_failure_bound(n: int, alpha: float = 0.05) -> float:
    """One-sided upper bound on a failure rate after n trials with none: solves (1 - p)^n = alpha."""
    return 1 - alpha ** (1 / n)


def cluster_bootstrap(clusters: Sequence[tuple[int, int]], reps: int = 10_000, seed: int = 20261224) -> tuple[float, float]:
    """95% percentile interval for sum(k) / sum(n), resampling whole clusters (questions).

    With no failure in any cluster every resample is 1.0 and the interval has zero width. That says
    nothing about the failure rate; report `exact_interval` over clusters beside it.
    """
    if not clusters or sum(n for _, n in clusters) == 0:
        raise ValueError("no sentences to resample")
    rng = random.Random(seed)
    m = len(clusters)
    stats = []
    for _ in range(reps):
        draw = rng.choices(clusters, k=m)
        total = sum(n for _, n in draw)
        if total:
            stats.append(sum(k for k, _ in draw) / total)
    stats.sort()
    return stats[int(0.025 * len(stats))], stats[min(len(stats) - 1, int(0.975 * len(stats)))]
