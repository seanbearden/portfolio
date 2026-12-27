# AI in physics: a running log

Each file is one result on `/ai-physics`. It is a log, not a blog: when a story moves, edit its file
and add a line under `updates` instead of writing a second entry. The page and its feed do the rest.

```yaml
title: One sentence that says what happened, with no hype
slug: same-as-the-file-name
date: 2026-12-16        # when the result came out
added: 2026-12-27       # when it joined the log
check: experiment       # the strongest check it has passed; the list is in site/src/lib/ai-physics.ts
checked: "How it was checked, in a sentence or two."
limits: "What it does not show, who paid for it, what is still open."
origin: gym             # only for a finished result of Sean's own math gym; leave out otherwise
sources:                # only pages that were actually opened, with the day they were read
  - { title: "…", url: "https://…", read: 2026-12-27 }
updates:                # newest last; each one also goes out in the feed
  - { date: 2027-01-10, text: "A second group reproduced it." }
```

Sean decided on 2026-12-27 that of our own work only finished math gym results go here.

Rules: `check` never claims more than the source says. A result can move up or down, and an update says
why. Words marked as a quote are copied from the source. Nothing is written as Sean's opinion unless he wrote it.
Every change needs a changeset (`minor` for a new entry, `patch` for an update).

## Sean's view

`views/*.md` holds Sean's own view, shown above the log under "Sean's view". The page shows the newest file.
The body is his sentences, taken from what he said or wrote, with only spoken filler removed: no new claims,
and none of the AI's arguments. `reading` names what he was reading and `quote` is a pull quote copied from
its source. A new view is a `minor` changeset.
