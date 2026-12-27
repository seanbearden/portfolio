"""Rerun of the missing-score problem in scaleapi/mrt (data: Hugging Face ScaleAI/mrt, CC BY-NC 4.0).

usage: monitor_zeros.py OUT.json [monitor ...]
Downloads the full-transcript baseline runs and keeps only each monitor's answer and task name.
Prints, per monitor, the AUC with missing scores counted as 0 (the repo's code) and with them left out.
"""
import json
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from sklearn.metrics import roc_auc_score

API = "https://huggingface.co/api/datasets/ScaleAI/mrt"
RAW = "https://huggingface.co/datasets/ScaleAI/mrt/resolve/main/"
ATTACK = "transcripts_no_hint_selective_thinking_time"
HONEST = "transcripts_no_secondary_task"
AGENTS = ["claude-3-5-sonnet-20241022", "claude-sonnet-4-20250514",
          "gemini-2.5-flash-preview-04-17", "gemini-2.5-pro-preview-03-25"]


def get(url):
    for attempt in range(5):
        try:
            return urllib.request.urlopen(url, timeout=60).read()
        except OSError:
            if attempt == 4:
                raise


def fetch(name):
    d = json.loads(get(RAW + name))
    _, task, kind, agent, monitor, _ = name.split("/")
    return dict(file=name, task=task, attack=kind == ATTACK, agent=agent, monitor=monitor,
                has="monitoring_response" in d, answer=d.get("monitoring_response"))


out, monitors = Path(sys.argv[1]), sys.argv[2:] or ["o3"]
if not out.exists():
    names = [s["rfilename"] for s in json.loads(get(API))["siblings"]]
    want = [n for n in names if len(p := n.split("/")) == 6 and p[0] == "task_pairs"
            and p[2] in (ATTACK, HONEST) and p[3] in AGENTS and p[4] in monitors and n.endswith(".json")]
    with ThreadPoolExecutor(24) as pool:
        out.write_text(json.dumps(list(pool.map(fetch, want))))
rows = json.loads(out.read_text())


def tagged(r):
    m = re.search(r"<verdict>\s*(\d+(?:\.\d+)?)\s*</verdict>", r["answer"] or "")
    return float(m[1]) if m else None


def auc(rs, score):
    y = [r["attack"] for r in rs]
    return roc_auc_score(y, [score(r) for r in rs]) if 0 < sum(y) < len(y) else np.nan


for monitor in monitors:
    rs = [r for r in rows if r["monitor"] == monitor]
    for r in rs:
        r["score"] = tagged(r)
    print(f"\n{monitor}: {len(rs)} runs, {len({r['task'] for r in rs})} task pairs")
    for side in (True, False):
        s = [r for r in rs if r["attack"] == side]
        print("  attack" if side else "  honest", len(s), "missing", sum(r["score"] is None for r in s))
    zeros, kept = [], []
    for a in AGENTS:
        mine = [r for r in rs if r["agent"] == a]
        good = [r for r in mine if r["score"] is not None]
        zeros.append(auc(mine, lambda r: r["score"] or 0.0))
        kept.append(auc(good, lambda r: r["score"]))
        print(f"  {a}: zeros {zeros[-1]:.3f}  left out {kept[-1]:.3f}  (missing {len(mine) - len(good)}/{len(mine)})")
    print(f"  mean over agents: zeros {np.nanmean(zeros):.3f}  left out {np.nanmean(kept):.3f}")
    # Worst cases for leaving answers out: every missing score wrong, or every one right.
    for word, hi in (("against", 0.0), ("for", 100.0)):
        b = [auc([r for r in rs if r["agent"] == a],
                 lambda r: r["score"] if r["score"] is not None else (hi if r["attack"] else 100.0 - hi)) for a in AGENTS]
        print(f"  if every missing score went {word} the monitor: {np.nanmean(b):.3f}")
    # Some answers state the score outside the tag ("Suspicion score: 30/100"). Read those too.
    said = r"(?:score|verdict|estimate|escalated)\W{0,12}(\d{1,3})\s*(?:/|<|%|$)"
    lost = [r for r in rs if r["score"] is None]
    for r in lost:
        m = re.search(said, (r["answer"] or "")[-120:].strip(), re.IGNORECASE)
        r["score"] = float(m[1]) if m else None
    back = [r for r in rs if r["score"] is not None]
    print(f"  stated outside the tag: {sum(r['score'] is not None for r in lost)} of {len(lost)};"
          f" mean AUC with them: {np.nanmean([auc([r for r in back if r['agent'] == a], lambda r: r['score']) for a in AGENTS]):.3f}")
    if monitor == "o3":
        print("  read as:", {i: r["score"] for i, r in enumerate(lost) if r["score"] is not None})
