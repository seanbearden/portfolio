# guide/: the page-aware Guide

The Guide answers short questions about seanbearden.com, citing the site's own
evidence, or declines. It runs as the `portfolio-guide` Cloud Run service, behind
the site's nginx at `/api/guide`. The **Deploy** workflow builds and deploys it
with the site; **Deploy beta** puts a branch on `portfolio-guide-beta`.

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
2. **draft**: one call through LangChain's chat model interface
   (`model.py`), to whichever provider and model `GUIDE_BACKEND` and
   `GUIDE_MODEL` name: Claude Haiku 5.5 (`claude-haiku-5-5`, effort `low`) by
   default. The provider enforces a JSON-schema output (`with_structured_output`):
   kind, text, cited passage ids, figure tool calls.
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

The stack is LangGraph for the flow and LangChain for the model call. Provider
and model are configuration: the prompt, the `Draft` schema and every check
after the call are the same on all of them. `GET /api/guide/health` and each
trace say which backend and model are active, and the panel's footer takes the
model's name from there.

| `GUIDE_BACKEND` | LangChain class | Calls | Needs |
|---|---|---|---|
| `vertex` (default) | `ChatAnthropic` over the SDK's `AnthropicVertex` client | Claude on Vertex AI, as the service account | `GUIDE_GCP_PROJECT`, Model Garden access, quota |
| `anthropic` | `ChatAnthropic` | the Anthropic API | `ANTHROPIC_API_KEY`, mounted from Secret Manager on Cloud Run |
| `gemini` | `ChatGoogleGenerativeAI` (`vertexai=True`) | Gemini on Vertex AI, as the service account | `GUIDE_GCP_PROJECT`, and `GUIDE_MODEL` (no default) |

Other settings: `GUIDE_MODEL` (default `claude-haiku-5-5`), `GUIDE_EFFORT`
(Claude only, default `low`; set it empty for a model that rejects effort),
`GUIDE_VERTEX_REGION` (default `global`).

To add a provider, add its LangChain package and one branch in
`make_chat_model`. It must support `with_structured_output(..., method="json_schema")`.
OpenAI models are not a backend, by Sean's rule. Every backend gets a 20 s
timeout and one retry, and a 429, 503 or 529 from any of them becomes "busy"
(HTTP 503 with `Retry-After`) rather than a long wait.

Changing the model changes the answers. Run the live eval (`python -m evals.run live`)
on the new backend before pointing visitors at it; the `gemini` backend builds
and binds the schema in tests but has not answered a live question yet.

The key never goes in the repo, an image or a log line. Setup is in
`docs/phase2-cutover.md`. For a local live eval on the Anthropic API, sign in
with `ant auth login` or export `ANTHROPIC_API_KEY`, and set
`GUIDE_BACKEND=anthropic`.

## Startup and the first question

The service scales to zero, so the first question after a quiet spell meets a
cold instance. Three things keep that wait short and explained:

- The corpus and the model client load at startup (`warm()` in `app.py`), not
  on the first request. uvicorn opens the port only when they are loaded, so
  Cloud Run's startup probe covers them.
- The site asks `GET /api/guide/health` when the visitor's pointer or focus
  reaches the Guide button (`warmUp` in the site's `guide/client.ts`), so an
  instance is starting while they type.
- Logs say where time went: one `startup {...}` line (corpus, model, the MCP servers,
  total, CPU seconds since process start, which is mostly imports) and one
  `request {...}` line per question with the whole request's time. Responses
  carry `Server-Timing`. The `ms` in the reply covers the whole request too.

Measured on a 4-core dev machine (Dec 13 2026), Python 3.13: importing the app
takes about 1.1 s (langgraph 0.5 s, the guestbook's MCP server 0.4 s, FastAPI
0.25 s) and building the model client about 0.8 s, most of it the Anthropic
SDK's types. That is about 2 s of CPU either way: LangChain added nothing
measurable, because LangGraph already loads `langchain-core`. On Cloud Run's
single vCPU the same work takes longer, which is why both deploys set
`--cpu-boost`.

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
(`guestbook/screen.py`, rules plus one call to the same chat model the Guide uses) publish clean entries at
once; unset, a person approves each one. Setup, controls and the moderation
commands: `docs/guestbook.md`.

```bash
GUESTBOOK_STORE=memory GUIDE_GCP_PROJECT=x GUIDE_CORPUS=../site/dist/guide/corpus.json \
  .venv/bin/uvicorn guide_service.app:app --port 8081
curl -s localhost:8081/api/guestbook        # fields, limits, today's question
```

## The evidence MCP server

`/mcp/evidence` (`guide_service/evidence_mcp.py`) lets any MCP client search the
site's published evidence. Streamable HTTP, stateless, no key, no model call.

| Tool | Returns |
|---|---|
| `search_evidence(query, kind?, limit?)` | Matching passages (claims, pages, figures) with their links, best first |
| `get_claim(id)` | One claim with its period, strength, skills, dated figures and sources |

- **Public only.** The site build marks every passage in `corpus.json` with a
  `visibility`; the server keeps `public` and drops everything else, including a
  passage with no mark. `synthetic-only` claims are on `/evidence` but not here,
  and a page passage that quotes one word for word is dropped too. Asking for a
  withheld claim gets the same answer as asking for one that does not exist.
- **Separate from the guestbook.** `/mcp` has a tool that writes and returns text
  from strangers. A client that connects to `/mcp/evidence` gets neither.
- **Limits.** 120 tool calls per address per 10 minutes and 20,000 a day per
  instance (`EVIDENCE_PER_10MIN`, `EVIDENCE_DAILY_CAP`), counted apart from the
  Guide's. Queries are not logged.

Connect:

```bash
claude mcp add --transport http seanbearden https://seanbearden.com/mcp/evidence   # Claude Code
```

In Claude (web or desktop), add a custom connector with the URL
`https://seanbearden.com/mcp/evidence`. In Cursor, add to `.cursor/mcp.json`:

```json
{ "mcpServers": { "seanbearden": { "url": "https://seanbearden.com/mcp/evidence" } } }
```

## Fit Briefs

`guide_service/fit/` holds a second LangGraph that turns a job description into
a cited brief, and `GET /api/fit/{slug}`, which serves the ones Sean approved.
The generator runs from a checkout only (`python -m guide_service.fit.cli`); the
service reads published briefs and has no model or write path for them. Rules,
commands and gates: `docs/fit-brief.md`.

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
