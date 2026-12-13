# guide/: the page-aware Guide

The Guide answers short questions about seanbearden.com, citing the site's own
evidence, or declines. It replaces `agent/` (a stub) and `backend/` (the old
chatbot) at the cutover release; until then nothing here is deployed.

```
POST /api/guide   {question, page, history?, tools?}
  -> {kind: answer|decline, text, citations[], tool_calls[], trace[], ms}
GET  /api/guide/health
```

## How it answers

A LangGraph with three steps (`guide_service/graph.py`):

1. **retrieve**: BM25 over `corpus.json`, with a boost for passages on the
   reader's current page. Nothing above the score floor means decline, with no
   model call.
   A question about the page itself ("what is this?", "explain this page") has
   no words to rank, so the page's own passage (`page:<route>`) and the figures
   on it are used instead. The site build fails if a page has no such passage.
2. **draft**: one call to Claude Haiku 5.5 (`claude-haiku-5-5`, effort `low`),
   through Vertex AI (region `global`) or the Anthropic API, whichever
   `GUIDE_BACKEND` names, with a JSON-schema output: kind, text,
   cited passage ids, figure tool calls.
3. **verify**, in code: a draft with no citation to a retrieved passage, or with
   a number that is not in a cited passage, becomes a decline. Tool calls to
   tools the page did not offer, or with arguments outside their schema, are
   dropped. Every step goes into `trace`, which the page shows (F25).

The corpus is written by the site build (`site/src/integrations/guide-corpus.ts`
-> `site/dist/guide/corpus.json`) from what the pages render: public ledger
claims, page text and figure summaries. Private ledger entries never reach it,
and the ledger's leak scan covers the file.

## Run it

```bash
cd site && npm run build && cd ../guide
python -m venv .venv && .venv/bin/pip install -e ".[dev]"
.venv/bin/pytest                     # unit tests + retrieval gate on the real corpus
.venv/bin/python -m evals.run retrieval
# live eval: real Haiku 5.5 calls (one short request per case)
GUIDE_GCP_PROJECT=bearden-portfolio .venv/bin/python -m evals.run live
# local server
GUIDE_GCP_PROJECT=bearden-portfolio GUIDE_CORPUS=../site/dist/guide/corpus.json \
  .venv/bin/uvicorn guide_service.app:app --port 8081
```

## Backends

`GUIDE_BACKEND` picks the API. The model id, the prompt and every check after
the call are the same on both; `GET /api/guide/health` and each trace say which
one is active.

| `GUIDE_BACKEND` | Calls | Needs |
|---|---|---|
| `vertex` (default) | Vertex AI, as the service account | `GUIDE_GCP_PROJECT`, Model Garden access, quota |
| `anthropic` | the Anthropic API | `ANTHROPIC_API_KEY`, mounted from Secret Manager on Cloud Run |

The key never goes in the repo, an image or a log line. Setup is in
`docs/phase2-cutover.md`. For a local live eval on the Anthropic API, sign in
with `ant auth login` or export `ANTHROPIC_API_KEY`, and set
`GUIDE_BACKEND=anthropic`.

Vertex auth is Application Default Credentials. Locally:
`gcloud auth application-default login --account=YOUR_ACCOUNT` and, once,
`gcloud services enable aiplatform.googleapis.com --project=bearden-portfolio --account=YOUR_ACCOUNT`.
Claude Haiku 5.5 must also be enabled in Vertex AI Model Garden for the project.
On Cloud Run the service account needs `roles/aiplatform.user`.

## The agent guestbook

This service also serves the agent guestbook: `/api/guestbook` and an MCP
server at `/mcp` (`guide_service/guestbook/`). It shares the process and
nothing else. The guestbook takes figure titles from the corpus for its daily
challenge; the answer path (`corpus.py`, `graph.py`, `model.py`) never imports
it and never reads an entry, and a test holds that line. `GUESTBOOK_STORE`
is the switch: unset or `off` is closed, `firestore` is live, `memory` is for
local runs. `GUESTBOOK_PUBLISH=screen` lets the automatic screen
(`guestbook/screen.py`, rules plus one Haiku 5.5 call) publish clean entries at
once; unset, a person approves each one. Setup, controls and the moderation
commands: `docs/guestbook.md`.

```bash
GUESTBOOK_STORE=memory GUIDE_GCP_PROJECT=x GUIDE_CORPUS=../site/dist/guide/corpus.json \
  .venv/bin/uvicorn guide_service.app:app --port 8081
curl -s localhost:8081/api/guestbook        # fields, limits, today's question
```

## Limits

20 questions per visitor per 10 minutes and 2,000 a day per instance
(`GUIDE_PER_10MIN`, `GUIDE_DAILY_CAP`); Cloud Run's max instances bounds the
total. Questions are capped at 500 characters, history at 6 turns.

## Evals (F26)

`evals/cases.yaml` holds the eval set: answerable questions with the passages
they should cite, and questions the Guide must decline (salary, employer
numbers, a home address, an injection, outside knowledge). `python -m evals.run
retrieval` scores retrieval offline; `live` scores real answers. Results go to
`evals/results/`, and the site's `/evals` page renders them. The set was written
by the person who built the retriever, so treat its scores as optimistic until
questions from real visitors are added.
