# Launch essay drafts

Unpublished. Nothing here is built, listed, in the RSS feed or in the Guide's corpus: the site reads posts
from `content/blog/` only. This repository is public, so the files can be read on GitHub.

| Draft | Plan v3 piece | Figure to embed |
|---|---|---|
| `gaia-scrum.md` | 2. GAIA Scrum | F4 (week), F3 (decision rights) |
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
  picks what and the Scientist picks how, the "seam" comparison, the harness example. Source: `scientist-role-definition`
  and `scientist-harness-example` in the ledger.
- **The public Bayview article, paraphrased from the ledger:** the four daily practices, the guardrails,
  "scientists, not magicians". The article was not re-read for these drafts.
- **Drafted for figures F3 and F4, not confirmed by Sean:** planning, mid-week and review in "A week"; who may merge,
  deploy and delete.
- **Arguments Claude supplied, for Sean to keep or cut:**
  - `gaia-scrum.md`: "The slow part moved" and its queue example, why the line falls at irreversible actions,
    "What I can't claim", starting with the question queue.
  - `the-scientist.md`: why friction comes before data, weak signals that agree, the cost of running fewer tests,
    the three "asks", what each direction of translation means, "Where I would start".
  - `matured-cohorts.md`: the whole method discussion. The ledger supports only that rules are validated on matured
    cohorts and that pilots are controlled.
- **Numbers:** the queue example and the break-even example are invented and say so. Every other number in
  `matured-cohorts.md` is synthetic, printed by `scripts/synth/f09_checks.py` and held by its test.
- **From general knowledge, not checked against the Scrum Guide:** what Scrum's events and roles are.

The GAIA Scrum start date is unsettled, so no draft states one.

## To publish one

1. Answer or delete every `[SEAN: ...]` line and the figure placeholder.
2. Embed the figure. Posts are plain Markdown and cannot hold one yet, so `site/src/pages/blog/[slug].astro` needs a slot.
3. Set the date, then move the file to `content/blog/<date>-<slug>.md` and add a `minor` changeset.
4. `gaia-scrum.md` links to `the-scientist.md`. Publish them together, or remove the link.
