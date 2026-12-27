"""Rerun of the 99.82% Wi-Fi presence result (Tahmid-Mahmud-Fahim/esp32-..., commit adc39ac).

usage: wifi_presence.py REPO OUT [split ...]. Uses the repo's own feature script and hyperparameters; only the
choice of which empty-room recordings are trained on changes.
"""
import subprocess
import sys
from pathlib import Path

import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

repo, out = Path(sys.argv[1]).resolve() / "phase1", Path(sys.argv[2]).resolve()
out.mkdir(parents=True, exist_ok=True)
base = pd.read_csv(repo / "data/manifest.csv")


def features(name, empties):
    m = base.copy()
    if empties:
        e = m.label == "empty"
        m.loc[e, "split"] = ["train" if s in empties else "test" for s in m.session_id[e]]
    m.to_csv(out / f"{name}.csv", index=False)
    subprocess.run([sys.executable, "python/04_prepare_dataset.py", "--manifest", out / f"{name}.csv",
                    "--out", out / name, "--fs", "25", "--window", "2.0", "--step", "0.5"],
                   cwd=repo, check=True, capture_output=True)
    return pd.read_csv(out / name / "all_features.csv")


def models(seed=42):
    return {
        "forest": RandomForestClassifier(n_estimators=300, max_depth=5, class_weight="balanced",
                                         random_state=seed, n_jobs=2),
        "logistic": make_pipeline(StandardScaler(), LogisticRegression(
            class_weight="balanced", max_iter=5000, random_state=seed)),
    }


t = {}
for i in range(1, 10):
    x = pd.read_csv(repo / f"data/raw/empty_{i:02d}_RX1.csv", usecols=["pc_monotonic_ns"])
    t[i] = (x.iloc[0, 0], x.iloc[-1, 0])
print("empty recordings, start in minutes:", [round((t[i][0] - t[1][0]) / 6e10, 1) for i in t])

splits = {
    "published": None,
    "first4": [f"empty_{i:02d}" for i in (1, 2, 3, 4)],
    # Control: as few training recordings as first4 and last4, but spread over the session.
    "spread4": [f"empty_{i:02d}" for i in (1, 3, 6, 8)],
    "last4": [f"empty_{i:02d}" for i in (6, 7, 8, 9)],
}
wanted = sys.argv[3:] or list(splits)
for name, empties in splits.items():
    if name not in wanted:
        continue
    d = features(name, empties)
    cols = [c for c in d.columns if c.startswith(("rx1_", "rx2_", "cross_"))]
    tr, te = d[d.split == "train"], d[d.split == "test"]
    for kind, m in models().items():
        m.fit(tr[cols], tr.y)
        pred = (m.predict_proba(te[cols])[:, 1] >= 0.5).astype(int)
        share = te.assign(p=pred).groupby(["label", "session_id"]).p.mean()
        print(f"\n{name} / {kind}: accuracy {(pred == te.y).mean():.4%} on {len(te)} windows")
        print("  called PERSON in empty room:", {k[-2:]: round(v, 3) for k, v in share["empty"].items()})
        print("  lowest share in a person recording:", round(share["person"].min(), 3))
