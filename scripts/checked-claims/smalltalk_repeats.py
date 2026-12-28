"""Is smalltalk's published speed inflated by replaying the same 14 requests? (tweedge/smalltalk)

usage: smalltalk_repeats.py REPO [--families]. Reads only the author's own Jetson result files. A block is one
server lifetime: files NAME-r1.json ... NAME-rK.json. Compares repeat 1 with the later repeats.
"""
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

blocks = defaultdict(dict)
for f in (Path(sys.argv[1]) / "bench/results").glob("*-r[0-9]*.json"):
    name, k = re.fullmatch(r"(.+)-r(\d+)", f.stem).groups()
    speeds = [c["tok_s"] for c in (json.loads(f.read_text()) or {}).get("cases", []) if c.get("tok_s")]
    if speeds:
        blocks[name][int(k)] = np.mean(speeds)
five = {n: b for n, b in blocks.items() if set(b) >= {1, 2, 3, 4, 5}}
off = {n: b for n, b in five.items() if "nospec" in n}
on = {n: b for n, b in five.items() if n not in off}
rng = np.random.default_rng(1)


def show(title, group):
    if not group:
        return print(title, "none")
    r = np.array([b[1] / np.mean([b[k] for k in (2, 3, 4, 5)]) - 1 for b in group.values()])
    boot = rng.choice(r, (20000, len(r))).mean(1)
    print(f"{title}: {len(r)} blocks, repeat 1 vs repeats 2-5: {r.mean():+.1%} "
          f"[{np.quantile(boot, .025):+.1%}, {np.quantile(boot, .975):+.1%}], slower in {(r < 0).sum()}")
    print("   mean tok/s by repeat:", [round(float(np.mean([b[k] for b in group.values()])), 1) for k in range(1, 6)])


show("all 5-repeat blocks", on)
if "--families" not in sys.argv:
    on = {}
fam = defaultdict(dict)
for n, b in on.items():
    fam[re.sub(r"[-_]?[A-Z]?\d+$", "", n)][n] = b
for k in sorted(fam):
    show("  " + k, fam[k])

# Control: speculation off has two or three repeats, so compare repeat 1 with whatever came later.
offs = {n: b for n, b in blocks.items() if ("nospec" in n or "spec-off" in n) and {1, 2} <= set(b)}
r = [b[1] / np.mean([v for k, v in b.items() if k > 1]) - 1 for b in offs.values()]
print(f"speculation off: {len(r)} blocks, {np.mean(r):+.2%}, each {[f'{x:+.1%}' for x in r]}")

# Published gains, over all repeats and on first passes only. The first version of this script had PR #18
# alone, and the post said from that one that every gain survives. The blocks of PR #23, the version that
# ships, are in subfolders.
latest = defaultdict(dict)
for f in (Path(sys.argv[1]) / "bench/results").glob("ha_AB-hq-*/*-r[0-9]*.json"):
    name, k = re.fullmatch(r"(.+)-r(\d+)", f.stem).groups()
    speeds = [c["tok_s"] for c in (json.loads(f.read_text()) or {}).get("cases", []) if c.get("tok_s")]
    if speeds:
        latest[name][int(k)] = np.mean(speeds)
show("PR #23, five-repeat blocks", latest)
gains = {
    "PR #12": ([blocks["ha_Q-llama-q4few-spec"]], [blocks["ha_Q-llama-q4few-spec-ngmatch8"]]),
    "PR #18": ([b for n, b in blocks.items() if "W-pair-base" in n], [b for n, b in blocks.items() if "W-pair-cand" in n]),
    "PR #23": ([b for n, b in latest.items() if "hq-A" in n], [b for n, b in latest.items() if "hq-B" in n]),
}
for pr, (base, cand) in gains.items():
    for word, pick in (("all repeats", lambda b: np.mean(list(b.values()))), ("repeat 1 only", lambda b: b[1])):
        x, y = np.mean([pick(b) for b in base]), np.mean([pick(b) for b in cand])
        print(f"{pr}, {word}: {x:.1f} to {y:.1f} tok/s, {y / x - 1:+.1%} ({len(base)} vs {len(cand)} blocks)")
