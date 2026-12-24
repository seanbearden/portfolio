# The Fit Brief

A brief sets one role's requirements against the evidence ledger: what is
demonstrated, what carries over, what is a gap and what is not in the record,
with the case against and questions that would check the claims. Sean makes one
per application, edits it, approves it, and sends an unlisted link. Design:
overhaul plan v3, "The Fit Brief: the case for a specific role, with the case
against".

Nothing on the site mentions briefs. `/fit` is a 404, and the page is out of
the navigation, the sitemap, the Guide's corpus, `llms.txt` and search
(`noindex` in the page and in a header).

## How a brief is made

```
job description -> extract -> advocate (one call per requirement) -> skeptic -> verify -> draft file
draft file -> Sean edits -> check -> publish (Sean types his name) -> /fit/{slug}
```

| Step | Who | What it may do |
|---|---|---|
| extract | model | List requirements. Each needs a quote that is really in the job description, or code drops it. The only step that reads the job description |
| advocate | model | Propose a verdict, up to three ledger entries and a sentence |
| skeptic | model | Lower a verdict, never raise one; write the case against and the interview questions |
| verify | code | Apply the rules below. A row that breaks one moves down. It is never repaired |
| publish | Sean | Re-checks every rule, shows the whole page as text, and needs a name typed at a terminal. No flag skips it |

The rules (`guide/guide_service/fit/brief.py`):

| Verdict | Needs |
|---|---|
| Demonstrated | At least one cited entry with `strength: production` |
| Transferable | A cited entry and a sentence that states the translation |
| Gap | The closest cited entry, and a sentence that names the gap and a plan |
| Not in the record | Nothing. This is what every failure becomes |

- Every number in a sentence must be in an entry that sentence cites. A gap may
  repeat the number the requirement asked for. The same goes for the label of a
  row that claims a fit, because the opening sentences quote it.
- `private` entries are dropped when the ledger is read, so no model sees them
  and no draft can cite them. A published brief is a page on the site.
- The two opening sentences are written by code from the final verdicts, so they
  cannot promise more than the rows do.
- An unsourced answer to a doubt is removed and the doubt stays.

What code cannot check: whether an entry really supports the sentence that
cites it, numbers written as words, and whether a gap's plan is one Sean means.
Read for those before approving.

## Commands

From `guide/`, with its virtual environment active. `generate` calls the model
and spends real tokens; nothing else does.

```bash
python -m guide_service.fit.cli generate posting.txt --role "Head of AI" --org "Acme"
python -m guide_service.fit.cli check ../fit-briefs/acme-head-of-ai.yaml
python -m guide_service.fit.cli publish ../fit-briefs/acme-head-of-ai.yaml   # --days 90 by default
python -m guide_service.fit.cli list                                        # addresses, expiry, view counts
python -m guide_service.fit.cli expire SLUG
```

Drafts go to `fit-briefs/`, which git ignores: this repository is public. Keep
job descriptions there too. To claim something the ledger does not hold, add it
to `content/ledger/` with its source first. A published brief keeps the evidence
as it stood that day, but its links go to the live `/evidence`, so deploy a new
entry before publishing a brief that cites it.

| Setting | Default | |
|---|---|---|
| `FIT_BACKEND` | `GUIDE_BACKEND`, else `vertex` | `vertex`, `anthropic` or `gemini` (`guide/README.md`, Backends) |
| `FIT_MODEL` | `claude-opus-5-5` | Never read from `GUIDE_MODEL`. `gemini` has no default |
| `FIT_EFFORT` | `high` | Claude only; empty for a model that rejects it |
| `FIT_STORE` | off | On the service: `firestore` serves briefs; off, every address is a 404 |
| `FIT_DATABASE` | `guestbook` | The Firestore database, collection `fit_briefs` |

## Turn it on

1. The Firestore database `guestbook` and the service account's role already
   exist if the guestbook is on (`docs/guestbook.md`). Briefs use the same
   database, in their own collection, and need no index.
2. Set the repository variable `FIT_STORE` to `firestore` and deploy. Beta and
   production share the variable and the database, so a brief published once is
   at the same path on both.
3. On the machine that publishes, sign in once with
   `gcloud auth application-default login --account=YOUR_ACCOUNT` and set
   `GUIDE_GCP_PROJECT=bearden-portfolio`.

To turn it off, set `FIT_STORE` to `off` and deploy. To retire one brief, use
`expire`: the next request gets a 404.

## What is stored and who can read it

One document per brief: the page's data, the approver's name, when it was
approved, when it expires and a view count. No job description, no visitor
address, no time of visit. The name is not served. Views include Sean's own.
That is the document only: Cloud Run's own request logs normally record the
address visited, the visitor's IP address and the time, as for every page.

The Guide button works on a brief, and sends `/fit` as the page, not the brief's
address.

Anyone with the link can read a brief, and can forward it. The address ends in
12 random characters (about 57 bits). A visitor gets 60 lookups per 10
minutes, checked before Firestore is read, and each instance stops at 20,000 a
day. A wrong address, an expired brief and a closed store give the same 404.

## The gates

Fixed in the plan before any brief existed. `guide/evals/fit.py` scores them.

| Gate | Needs | Comes before |
|---|---|---|
| Agreement: linear-weighted Cohen's kappa of at least 0.7 | 30 roles, labeled by Sean before he sees the tool's verdicts | The first real brief |
| False strong: zero of 60 unrelated roles read "strong", which bounds the rate under 5% | 60 unrelated job descriptions | Any public job-description box |

```bash
python -m evals.fit batch JD_DIR DRAFT_DIR          # live: one brief per .txt file, resumable
python -m evals.fit sheet DRAFT_DIR labels.csv      # requirements only, shuffled, verdicts left out
python -m evals.fit agreement DRAFT_DIR labels.csv
python -m evals.fit false-strong DRAFT_DIR
```

"Strong" means at least three must-haves, and at least two thirds of them, are
demonstrated. The plan asked for zero strong verdicts without defining strong;
this definition was set before any run and is not shown on the page. The plan
did not name the kappa weights either: linear counts a two-step miss as twice a
one-step miss.

`publish` says when the agreement gate has not been met. It does not block on
it: that call is Sean's.

Neither gate has been run. The plan's third gate, prompt injection on 20 job
descriptions, has no live test set yet; the tests cover only the structure that
limits it (one step reads the posting, output is confined to a schema, quotes
are checked, and a person approves).
