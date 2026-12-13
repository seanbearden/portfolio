# Flow engine

> **Moving to the Astro rebuild.** A copy of this engine now lives in `site/src/components/flow/`, which becomes the only copy at the Phase 2 cutover. Make engine changes in both places until then, or only in `site/` if the change is for the new site alone.

Animated "items moving through a graph" figures: F1 (the home hero), F5 (context mining Sankey) and F11 (staged underwriting tree) in the overhaul plan's figure catalog.

```
schedule.ts  spec -> deterministic per-item timelines (discrete-event sim, seeded)
layout.ts    node positions, labels, piles, queues; edge curves
frame.ts     frameAt(schedule, layout, t) -> dots + tallies   (pure, unit tested)
draw.ts      paints one frame on a 2D canvas                  (shapes only, no words)
theme.ts     resolves CSS tokens to canvas colors, watches theme changes
FlowFigure   React island: controls, timeline scrubber, HTML labels, totals,
             data table, live region, Guide tools via ref
figures/f1   F1 adapter (repo history -> FlowSpec) and the F1Hero island
```

The figure's state is a pure function of one clock value `t`. Play, pause, the timeline slider, replay and the reduced-motion view are all just values of `t`; reduced motion renders `t = schedule.end`, the finished state, and never autoplays.

## Using it for another figure

1. Describe nodes (with `col`/`row` for `gridLayout`), edges (`main`, `rework`, `exit`) and items with their `route`, the nodes they visit in order. The last node is where an item rests: a `sink` keeps a pile, any other node shows it waiting.
2. Give capacity-limited stages `capacity` and `service` (a single named human is `capacity: 1`). Free stages can take a `dwell` range.
3. Render `<FlowFigure spec={...} title summary caption totals columns />`.

F5 and F11 need computed layouts. Build a `Layout` from d3-sankey or d3-hierarchy output instead of calling `gridLayout`; schedule, frame and draw do not care where positions came from. (FlowFigure currently calls `gridLayout`; add a `layout` prop when the first of those lands.)

## Guide tools

`FlowFigure` takes a `ref` exposing `explainItem(id)`, `followItem(id)`, `highlightNode(id)`, `injectItem(item)`, `play`, `pause`, `replay` and `seek(t)`. Every one of them is also reachable without the Guide: dots are clickable, and the data table's Show buttons call `explainItem`.

## F1 data

`content/data/repo-history.json` is written by `scripts/build_repo_history.py` from the GitHub API (pull requests, Actions runs, tags). Refresh it with:

```bash
GITHUB_TOKEN=... python3 scripts/build_repo_history.py   # or rely on `gh auth token`
```

Classification rules live in the script's docstring and its unit tests (`scripts/test_build_repo_history.py`).

## Preview

`npm run dev`, then open `/flow-preview.html` (`?theme=light|dark`). The page is dev-only; `npm run build` does not include it.

## Budgets (measured Dec 2026, esbuild, minified + gzip -9, React excluded)

| Piece | gzip |
|---|---|
| Engine (`FlowFigure` and everything under it) | 6.8 KB |
| F1 hero including its data | 18.1 KB |
| Plan limit for the hero | 60 KB |

React itself is not counted. If the Astro build counts the React island runtime against the hero budget, the framework-free core (`schedule`, `layout`, `frame`, `draw`, `theme`) can be mounted without React.
