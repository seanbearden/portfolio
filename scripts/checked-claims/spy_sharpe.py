"""Rerun of the Sharpe comparison in PazSheimy/spy-intraday-momentum-oos (commit 32fd5a3).

The repo annualises the Sharpe ratio, S = sqrt(252) * s, and then uses Lo's (2002) standard error
for iid returns, sqrt((1 + s^2/2) / N), with the annual S in place of the daily s and no factor
sqrt(252). Var(S) = 252 * (1 + s^2/2) / N = (252 + S^2/2) / N, so its error is far too small.
"""
import math

import numpy as np

YEAR = 252


def z_repo(s1, s2, n1, n2):
    return (s1 - s2) / np.sqrt((1 + s1**2 / 2) / n1 + (1 + s2**2 / 2) / n2)


def z_right(s1, s2, n1, n2):
    return (s1 - s2) / np.sqrt((YEAR + s1**2 / 2) / n1 + (YEAR + s2**2 / 2) / n2)


def p(z):
    return math.erfc(abs(z) / math.sqrt(2))


def sharpe(rng, true, n, trials, fat):
    r = rng.standard_t(4, (trials, n)) / math.sqrt(2) if fat else rng.standard_normal((trials, n))
    r += true / math.sqrt(YEAR)
    return r.mean(1) / r.std(1, ddof=1) * math.sqrt(YEAR)


N1, N2 = 2333, 480  # the paper's day counts
for name, z in (("repo", z_repo), ("right units", z_right)):
    v = z(1.34, 0.39, N1, N2)
    print(f"published 1.34 vs 0.39, {name}: z = {v:.2f}, p = {p(v):.2g}")
se = math.sqrt((YEAR + 1.34**2 / 2) / N1 + (YEAR + 0.39**2 / 2) / N2)
print(f"gap 0.95, standard error {se:.2f}, 95% interval {0.95 - 1.96 * se:.2f} to {0.95 + 1.96 * se:.2f}")
rng = np.random.default_rng(20261227)
for true in (0.0, 0.8, 1.34):
    for fat in (False, True):
        a = np.concatenate([sharpe(rng, true, N1, 1000, fat) for _ in range(10)])
        b = np.concatenate([sharpe(rng, true, N2, 1000, fat) for _ in range(10)])
        rate = [np.mean(np.abs(z(a, b, N1, N2)) > 1.96) for z in (z_repo, z_right)]
        print(f"no true decline, Sharpe {true}, {'fat tails' if fat else 'normal'}: "
              f"called significant {rate[0]:.1%} (repo), {rate[1]:.1%} (right units)")
a = np.concatenate([sharpe(rng, 1.34, N1, 1000, False) for _ in range(10)])
b = np.concatenate([sharpe(rng, 0.39, N2, 1000, False) for _ in range(10)])
print(f"power if the decline were exactly as published: {np.mean(np.abs(z_right(a, b, N1, N2)) > 1.96):.1%}")
