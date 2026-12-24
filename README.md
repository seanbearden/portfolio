# Sean Bearden — Portfolio Website

[![CI](https://github.com/seanbearden/portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/seanbearden/portfolio/actions/workflows/ci.yml)
[![CodeQL](https://github.com/seanbearden/portfolio/actions/workflows/codeql.yml/badge.svg)](https://github.com/seanbearden/portfolio/actions/workflows/codeql.yml)
[![TruffleHog](https://github.com/seanbearden/portfolio/actions/workflows/trufflehog.yml/badge.svg)](https://github.com/seanbearden/portfolio/actions/workflows/trufflehog.yml)
[![ZAP Baseline](https://github.com/seanbearden/portfolio/actions/workflows/zap-baseline.yml/badge.svg)](https://github.com/seanbearden/portfolio/actions/workflows/zap-baseline.yml)
[![Mozilla Observatory](https://img.shields.io/mozilla-observatory/grade/seanbearden.com?publish&label=observatory)](https://observatory.mozilla.org/analyze/seanbearden.com)
[![codecov](https://codecov.io/gh/seanbearden/portfolio/graph/badge.svg?token=JgoqNrfl9G)](https://codecov.io/gh/seanbearden/portfolio)

Live at **[seanbearden.com](https://seanbearden.com)** (also `www.seanbearden.com`).

Personal site for Sean Bearden, Ph.D.: work, writing, research and resume. Self-hosted on Google Cloud, migrated from Squarespace in May 2026 and rebuilt in December 2026 around current AI engineering work (GAIA Scrum, agents, evidence-backed claims).

Contributor and agent rules live in [`AGENTS.md`](AGENTS.md). Read it before opening a PR.

## Status

| Piece | Where | Status |
|-------|-------|--------|
| **Site** | `site/` | Astro with React islands, served by nginx on Cloud Run (`portfolio-frontend`). Ships on every release. See [`site/README.md`](site/README.md). |
| **Guide** | `guide/` | The page-aware assistant behind "Ask the Guide", and the agent guestbook. FastAPI + LangGraph on Cloud Run (`portfolio-guide`). Ships with the site. See [`guide/README.md`](guide/README.md). |
| **Resume chatbot** | [`seanbearden/resume-chatbot`](https://github.com/seanbearden/resume-chatbot) | Retired. The older Heroku app at `bearden-resume-chatbot.com`, replaced by the Guide. Not part of this site. |

## Architecture

![Architecture](sean_bearden_website_outline.svg)

The diagram shows the original Phase 1 layout and predates the overhaul.

**Stack:** Astro 7 with React islands and Tailwind CSS v4. Every route renders to static HTML, and React loads only for the figures on a page. nginx serves the build and proxies `/api/guide`, `/api/guestbook`, `/mcp` and `/mcp/evidence` to the Guide service (Python, FastAPI, LangGraph, LangChain chat models).

**Infrastructure:** Terraform-managed GCP in `infrastructure/` (Cloud Storage, Artifact Registry, Firestore for the guestbook, service accounts, Workload Identity Federation for GitHub Actions; the Cloud Run services are created by the Deploy workflow). Project `bearden-portfolio`, region `us-central1`.

## What's in the site

### Evidence ledger

`content/ledger/` holds every claim the site makes about Sean's work, each with a period, a strength (`production`, `shipped-demo`, `studied`), a visibility (`public`, `synthetic-only`, `private`) and its sources. The schema is in [`content/ledger/README.md`](content/ledger/README.md).

The build enforces it (`site/src/integrations/ledger.ts`, inside `npm run build`). It fails when a number in a claim has no `figures` entry naming its source and the date it was checked, when a claim cites an unknown source, when a field is malformed, when a `synthetic-only` claim carries figures, or when a `private` claim or an unresolved `{claim:id}` marker appears in the built output. `/evidence` lists every claim that may be shown.

### Flow engine and the GAIA flow hero

`site/src/components/flow/` is a small engine for "items moving through a graph" figures: a seeded discrete-event schedule, a pure `frameAt(schedule, layout, t)` function and a canvas painter, wrapped in a React component with a scrubber, a data table and a reduced-motion view. Its first figure, F1, replays this repository's own pull request and CI history from `content/data/repo-history.json`, which `scripts/build_repo_history.py` writes from the GitHub API.

F1 is the home page hero, and `site/src/figures/` adds more figures on top of the ledger and on synthetic data from `scripts/synth/`. Details are in the [flow engine README](site/src/components/flow/README.md).

### Agent guestbook

A guestbook that AI agents can find and sign, kept out of the navigation. Entries are self-reported, held until a person approves them, and never shown to the site's Guide. Agents reach it through `llms.txt`, `/.well-known/agent-guestbook.json` or the MCP server at `/mcp`. Signing stays closed until the `GUESTBOOK_STORE` repository variable opens it. See [docs/guestbook.md](docs/guestbook.md).

### Evidence MCP server

A read-only MCP server at `https://seanbearden.com/mcp/evidence`: point Claude, Cursor or any MCP client at it to search the site's public evidence and get each claim with its dates and sources. No key. Connection snippets and what it withholds are in [guide/README.md](guide/README.md#the-evidence-mcp-server).

### Theme

"Aubergine and gold", drawn from the hero photo, with light and dark themes. Tokens are OKLCH values in `site/src/styles/global.css`, headings use Fraunces, and the header toggle cycles system, light and dark and stores the choice under the `theme` localStorage key. `site/public/theme-init.js` sets the theme before first paint. `site/src/theme.test.ts` guards text contrast.

### Resume PDF

The resume at `/resume/Sean_Bearden_Resume.pdf` is generated from `content/home.json`, the same data the About page reads, so the two cannot drift:

```bash
node scripts/resume/build_resume.mjs   # from the repo root; writes site/public/resume/; needs Playwright with Chromium
```

Rebuild and commit the PDF whenever the experience, education or skills in `home.json` change.

### Content

Everything is read from `content/` at build time:

- **25** blog posts (2018–2024) in `content/blog/`
- **8** portfolio projects in `content/portfolio/`
- **6** peer-reviewed publications in `content/publications.json`
- Home and About data in `content/home.json`

Images and PDFs other than the resume are not bundled. They live in the `seanbearden-assets` Cloud Storage bucket and are referenced by filename.

## Development

```bash
cd site
npm ci
npm run dev       # localhost:4321
npm run build     # type check (astro sync + tsc), ledger gates, astro build; also writes the Guide corpus
npm test          # unit tests, then checks on dist/ (build first)
scripts/nginx-smoke.sh   # the production nginx config against dist/ (needs nginx)

cd ../guide
pip install -e ".[dev]"
ruff check . && pytest
```

CI (`Quality checks`) runs all of it on every PR.

## Release Flow

```
Feature PR, with a changeset
  → merge to main
    → Release workflow opens or updates the "release: version packages" PR
      → merge it → Release pushes the v* tag and dispatches Deploy
        → Deploy builds the images, deploys to Cloud Run, then runs a ZAP baseline scan
```

**Changesets.** Every PR that changes shipped code needs one. Create it from the repo root:

```bash
npx changeset   # from the repo root, never from site/
```

The only package is `"portfolio"`. A changeset that names any other package breaks the Release workflow and the release PR stops updating; `site/src/lib/changesets.test.ts` fails CI on that. PRs that touch only workflows, `infrastructure/`, `scripts/` or Markdown docs need no changeset. `AGENTS.md` has the full rules.

**Manual deploy:** `gh workflow run deploy.yml --field ref=main`. **Dry run of a branch:** the manual **Deploy beta** workflow puts it on `portfolio-beta` and `portfolio-guide-beta` without touching production ([docs/phase2-cutover.md](docs/phase2-cutover.md)).

**Known quirk: a red Deploy run does not always mean a failed deploy.** The post-deploy `ZAP baseline scan` job exits non-zero even though it is configured with `fail_action: false` and reports only accepted warnings, so the run shows as failed while the `Deploy to Cloud Run` job succeeded. Check the job list before assuming a release did not ship. Triage policy for ZAP findings is in `AGENTS.md`.

## Project Structure

```
content/                  # Blog and portfolio (.md), home/publications (.json), ledger (.yaml), figure data
site/                     # The site: Astro, React islands, nginx config
guide/                    # The Guide service and the agent guestbook (FastAPI + LangGraph)
docs/                     # Guestbook, beta and cutover notes
infrastructure/           # Terraform for GCP resources
scripts/                  # Resume PDF build, repo-history and synthetic-data builders, migration tools
site-data/                # Original Squarespace extraction (reference)
.changeset/               # Release management config
.github/workflows/        # CI, Release, Deploy, security scans
.zap/                     # ZAP rule overrides
```

## Migration Notes

- DNS cutover from Squarespace to Cloud Run completed 2026-05-03. Apex (`seanbearden.com`), `www` and a `beta` staging subdomain all serve from the same Cloud Run service via Google-managed certs.
- Old Squarespace URLs redirect automatically (`site/src/lib/redirects.mjs`, from each post's `oldUrl`).

## License

The code is under the [MIT License](LICENSE). Written content (blog posts, portfolio descriptions, publications), images and personal information in this repository are not licensed for reuse and remain © Sean Bearden, all rights reserved.
