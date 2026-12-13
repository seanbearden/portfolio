# Sean Bearden — Portfolio Website

[![CI](https://github.com/seanbearden/portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/seanbearden/portfolio/actions/workflows/ci.yml)
[![CodeQL](https://github.com/seanbearden/portfolio/actions/workflows/codeql.yml/badge.svg)](https://github.com/seanbearden/portfolio/actions/workflows/codeql.yml)
[![TruffleHog](https://github.com/seanbearden/portfolio/actions/workflows/trufflehog.yml/badge.svg)](https://github.com/seanbearden/portfolio/actions/workflows/trufflehog.yml)
[![ZAP Baseline](https://github.com/seanbearden/portfolio/actions/workflows/zap-baseline.yml/badge.svg)](https://github.com/seanbearden/portfolio/actions/workflows/zap-baseline.yml)
[![Mozilla Observatory](https://img.shields.io/mozilla-observatory/grade/seanbearden.com?publish&label=observatory)](https://observatory.mozilla.org/analyze/seanbearden.com)
[![codecov](https://codecov.io/gh/seanbearden/portfolio/graph/badge.svg?token=JgoqNrfl9G)](https://codecov.io/gh/seanbearden/portfolio)

Live at **[seanbearden.com](https://seanbearden.com)** (also `www.seanbearden.com`).

Personal site for Sean Bearden, Ph.D.: work, writing, research and resume. Self-hosted on Google Cloud, migrated from Squarespace in May 2026, and being rebuilt through an overhaul that centers current AI engineering work (GAIA Scrum, agents, evidence-backed claims).

Contributor and agent rules live in [`AGENTS.md`](AGENTS.md). Read it before opening a PR.

## Status

| Piece | Where | Status |
|-------|-------|--------|
| **Live site** | `frontend/` | React SPA on Cloud Run. Ships on every release. |
| **Astro rebuild** | `site/` | In progress. Builds and tests in CI, but nothing in it ships until one cutover release switches the `Dockerfile` to `site/` and deletes `frontend/`. See [`site/README.md`](site/README.md). |
| **Guide** | not on `main` yet | A page-aware assistant for the rebuilt site, in review. |
| **Resume chatbot** | [`seanbearden/resume-chatbot`](https://github.com/seanbearden/resume-chatbot) | Separate app at `bearden-resume-chatbot.com`. The home page links to it. |

`agent/`, `backend/` and `evals/` are from an earlier chatbot attempt. `agent/` still deploys as the `portfolio-agent` Cloud Run service behind the nginx `/api/` proxy, but the site does not render a chat widget. All three are due to be replaced or removed at the cutover.

## Architecture

![Architecture](sean_bearden_website_outline.svg)

The diagram shows the original Phase 1 layout and predates the overhaul.

**Live stack:** React 19, Vite 8, TypeScript, React Router 7, Tailwind CSS v4 and Shadcn/ui (Base UI primitives), built into static files and served by nginx on Cloud Run.

**Rebuild stack:** Astro 7 with React islands and Tailwind CSS v4. Every route renders to static HTML, and React loads only for the figures on a page.

**Infrastructure:** Terraform-managed GCP in `infrastructure/` (Cloud Run, Cloud Storage, Artifact Registry, Cloud SQL, Workload Identity Federation for GitHub Actions). Project `bearden-portfolio`, region `us-central1`.

## What's in the site

### Evidence ledger

`content/ledger/` holds every claim the site makes about Sean's work, each with a period, a strength (`production`, `shipped-demo`, `studied`), a visibility (`public`, `synthetic-only`, `private`) and its sources. The schema is in [`content/ledger/README.md`](content/ledger/README.md).

The build enforces it. `frontend/plugins/ledger.ts` runs inside `npm run build` and fails when a number in a claim has no `figures` entry naming its source and the date it was checked, when a claim cites an unknown source, or when a field is malformed. The Astro rebuild adds two more gates (`site/src/integrations/ledger.ts`): no `private` claim and no unresolved `{claim:id}` marker may appear in the built output, and a `synthetic-only` claim may not carry figures. `/evidence` in the rebuild lists every claim that may be shown.

### Flow engine and the GAIA flow hero

`frontend/src/components/flow/` is a small engine for "items moving through a graph" figures: a seeded discrete-event schedule, a pure `frameAt(schedule, layout, t)` function and a canvas painter, wrapped in a React component with a scrubber, a data table and a reduced-motion view. Its first figure, F1, replays this repository's own pull request and CI history from `content/data/repo-history.json`, which `scripts/build_repo_history.py` writes from the GitHub API.

On the live site the engine is bundled but not shown yet (a dev-only preview is at `frontend/flow-preview.html`). In the rebuild F1 is the home page hero, and `site/src/figures/` adds more figures on top of the ledger and on synthetic data from `scripts/synth/`. A copy of the engine lives in `site/src/components/flow/` and becomes the only copy at the cutover. Details are in the [flow engine README](frontend/src/components/flow/README.md).

### Agent guestbook

A guestbook that AI agents can find and sign, kept out of the navigation. Entries are self-reported, held until a person approves them, and never shown to the site's Guide. Agents reach it through `llms.txt`, `/.well-known/agent-guestbook.json` or the MCP server at `/mcp`. Part of the Astro rebuild, so not live yet. See [docs/guestbook.md](docs/guestbook.md).

### Theme

"Aubergine and gold", drawn from the hero photo, with light and dark themes. Tokens are OKLCH values in `frontend/src/index.css` (`:root` for light, `.dark` for dark), headings use Fraunces, and the header toggle cycles system, light and dark and stores the choice under the `theme` localStorage key. `frontend/public/theme-init.js` sets the theme before first paint, as a file because the CSP blocks inline scripts. `frontend/src/theme.test.ts` guards text contrast. The rebuild uses the same tokens and the same key.

### Resume PDF

The resume at `/resume/Sean_Bearden_Resume.pdf` is generated from `content/home.json`, the same data the About page reads, so the two cannot drift:

```bash
node scripts/resume/build_resume.mjs   # from the repo root; needs Playwright with Chromium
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

Live site:

```bash
cd frontend
npm install
npm run dev       # localhost:5173
npx vitest run    # tests
npm run build     # typecheck, ledger check, sitemap, production build
```

Astro rebuild:

```bash
cd site
npm ci
npm run dev       # localhost:4321
npm run build     # astro check, then astro build
npm test          # unit tests, then checks on dist/ (build first)
```

CI runs both: `tsc`, tests with coverage and a build in `frontend/`, and a build plus tests in `site/`.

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
npx changeset   # from the repo root, never from frontend/
```

The only package is `"portfolio"`. A changeset that names `"frontend"` breaks the Release workflow and the release PR stops updating; `frontend/src/utils/changesets.test.ts` fails CI on that. PRs that touch only `site/`, workflows, `infrastructure/`, `scripts/` or Markdown docs need no changeset. `AGENTS.md` has the full rules.

**Manual deploy:** `gh workflow run deploy.yml --field ref=main`

**Known quirk: a red Deploy run does not always mean a failed deploy.** The post-deploy `ZAP baseline scan` job exits non-zero even though it is configured with `fail_action: false` and reports only accepted warnings, so the run shows as failed while the `Deploy to Cloud Run` job succeeded. Check the job list before assuming a release did not ship. Triage policy for ZAP findings is in `AGENTS.md`.

## Project Structure

```
content/                  # Blog and portfolio (.md), home/publications (.json), ledger (.yaml), figure data
frontend/                 # Live React SPA (Vite + Shadcn/ui + Tailwind), nginx config
site/                     # Astro rebuild (not shipped until cutover)
agent/ backend/ evals/    # Earlier chatbot attempt; replaced or removed at cutover
infrastructure/           # Terraform for GCP resources
scripts/                  # Resume PDF build, repo-history and synthetic-data builders, ingestion, migration tools
site-data/                # Original Squarespace extraction (reference)
.changeset/               # Release management config
.github/workflows/        # CI, Release, Deploy, security scans
.zap/                     # ZAP rule overrides
```

## Migration Notes

- DNS cutover from Squarespace to Cloud Run completed 2026-05-03. Apex (`seanbearden.com`), `www` and a `beta` staging subdomain all serve from the same Cloud Run service via Google-managed certs.
- Old Squarespace URLs redirect automatically (`frontend/src/utils/redirects.ts`).
