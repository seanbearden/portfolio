"""Copies the drill shots figure F29 needs out of seanbearden/billiards-ai-coach.

The source is that repository's published per-shot file (MIT licensed, Sean's
own measurements): 90 shots from nine ladder runs filmed inside two drills on
30 November 2026. Heights are millimetres below the cue ball's centre.

Usage (from the repo root, with a clone of billiards-ai-coach at hand)::

    python3 scripts/build_pool_shots.py path/to/billiards-ai-coach
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

SOURCE = Path("examples/f2_in_drill_report/data.json")
OUT = Path(__file__).resolve().parent.parent / "content" / "data" / "pool-drill-shots.json"
KEEP = ("run", "n", "position", "height_mm", "set_height_mm", "speed_m_s", "good")


def main(repo: Path) -> None:
    src = json.loads((repo / SOURCE).read_text())
    drills = {"stop": src["f2"], "draw": src["f4"]}
    data = {
        "source": f"https://github.com/seanbearden/billiards-ai-coach/blob/main/{SOURCE}",
        "shots": [{"drill": d, **{k: s[k] for k in KEEP}} for d, shots in drills.items() for s in shots],
    }
    OUT.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"{len(data['shots'])} shots")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
