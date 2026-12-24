# Launch essay drafts

Unpublished. Nothing here is built, listed, in the RSS feed or in the Guide's corpus: the site reads posts
from `content/blog/` only. This repository is public, so the files can be read on GitHub.

| Draft | Plan v3 piece | Figure to embed |
|---|---|---|
| `gaia-scrum.md` | 2. GAIA Scrum | F31 (farm), F3 (decision rights) |
| `the-scientist.md` | 3. The Scientist | F3 |
| `matured-cohorts.md` | 4. Judging an underwriting rule on matured cohorts | F9 |
| `now.md` | 1. Now copy (Home and About are already live) | none |

## Open questions

Each gap is marked `[SEAN: ...]` where the answer goes:

```bash
grep -n "\[SEAN:" docs/drafts/*.md
```

## What came from where

- **Sean's words or approved framing:** the Scientist definition, team names friction and Scientist confirms it, the team
  picks what and the Scientist picks how, the "seam", the harness example, the Sun that scorches the farm, the alien and
  the crop circle. Source: `scientist-role-definition`, `scientist-harness-example` and `gaia-scrum-farm` in the ledger.
- **The framework document, version 2.3** (`content/gaia-scrum/framework.md`, added by PR 339): both GAIA Scrum drafts
  were checked against it on Dec 24, 2026. From it come the harvest and the trade rule, the farm roles, the week, what
  agents cannot reach, where the Scientist sits in Scrum, the magician risk, the bus factor and its guards, the status
  marks, and starting with a soil check. The drafts say when a rule has not been tried.
- **The public Bayview article, paraphrased from the ledger:** the four daily practices and the rules around the edges.
  The article was not re-read for these drafts.
- **Arguments Claude supplied, for Sean to keep or cut:**
  - `gaia-scrum.md`: "The slow part moved" and its queue example, why the sprint commitment goes, why the
    line falls at irreversible actions, the missing controlled comparison in "What I can't claim".
  - `the-scientist.md`: why friction comes before data, weak signals that agree, the cost of running fewer tests,
    why the two accountabilities belong together, translation toward people, "Where I would start".
  - `matured-cohorts.md`: the whole method discussion. The ledger supports only that rules are validated on matured
    cohorts and that pilots are controlled.
- **Numbers:** the queue example and the break-even example are invented and say so. Every other number in
  `matured-cohorts.md` is synthetic, printed by `scripts/synth/f09_checks.py` and held by its test.
- **From general knowledge, not checked against the Scrum Guide:** what Scrum's events and roles are.

Do not embed F4 (the week) as it stands: its Wednesday routing step is not in version 2.3, which has the Conveyor there.

The GAIA Scrum start date is unsettled, so no draft states one.

## To publish one

1. Answer or delete every `[SEAN: ...]` line and the figure placeholder.
2. Embed the figure. Posts are plain Markdown and cannot hold one yet, so `site/src/pages/blog/[slug].astro` needs a slot.
3. Set the date, then move the file to `content/blog/<date>-<slug>.md` and add a `minor` changeset.
4. `gaia-scrum.md` links to `/gaia-scrum/framework`, which exists once PR 339 is merged, and to `the-scientist.md`. Publish the two essays together, or remove the link.
