# AGENTS.md

Source of truth for both human contributors and autonomous coding agents (Jules, Codex, Cursor, Claude Code, Amp, Factory). Follows the [agents.md](https://agents.md) standard.

`CLAUDE.md` is a one-line pointer to this file via Claude Code's `@import` directive (per [Anthropic's memory docs](https://docs.anthropic.com/en/docs/claude-code/memory#agents-md)).

## What This Is

Personal site for Sean Bearden, Ph.D., self-hosted on GCP (Cloud Run). Two shipped pieces:

- `site/`: the site. Astro with React islands, built to static HTML and served by nginx. Pages for work, writing, research, the evidence ledger, GAIA Scrum and the figures.
- `guide/`: the Python service behind "Ask the Guide" and the agent guestbook. FastAPI + LangGraph.

Both ship in the same release. The React SPA (`frontend/`) and the old chatbot (`agent/`, `backend/`, `evals/`) were removed at the December 2026 cutover: don't bring them back, and treat any note that mentions them as history.

## Release process — REQUIRED on every PR

This repo uses [Changesets](https://github.com/changesets/changesets) (`@changesets/cli`) with `changesets/action@v1`. The `Release` workflow opens a rolling `release: version packages` PR; merging it tags a release and triggers the Cloud Run deploy.

**Every PR that changes shipped code MUST include a changeset** in `.changeset/`. Shipped code is `site/`, `guide/`, `content/` and the root `Dockerfile`. Without a changeset, the change is invisible in release notes and won't trigger a release.

To add a changeset:

```bash
# from the repo root: the only package is "portfolio"
npx changeset
```

Run it from the repo root, never from `site/`. A changeset that names any package other than `"portfolio"` breaks the `Release` workflow ("package ... which is not in the workspace"), and the release PR stops updating. `site/src/lib/changesets.test.ts` fails CI on that.

- Bump type: `patch` (bugfix, perf, refactor, test, code-health), `minor` (user-visible feature or content addition), `major` (breaking change — unlikely on this site).
- Summary: one sentence in user-facing language. Describe the change, not the implementation.
- Commit the generated `.changeset/<random-name>.md` alongside your code changes.

**Skip a changeset only when** the PR touches *only*:
- `.github/workflows/**` (CI doesn't ship)
- `infrastructure/**` (Terraform doesn't ship in the image)
- `scripts/**` (build-time tools, not in the runtime image)
- `*.md` documentation (README, AGENTS.md, CLAUDE.md, etc.)
- `.changeset/config.json` itself

If a PR mixes shipped code with one of the above, still add a changeset for the shipped portion.

## Commands

```bash
# Site (from site/)
cd site
npm ci
npm run dev          # Astro dev server on localhost:4321
npm run build        # type check (astro sync + tsc) + ledger gates + astro build → site/dist/, and the Guide corpus (run before opening a PR)
npm test             # vitest: unit tests, then checks on dist/ (build first)
scripts/nginx-smoke.sh   # production nginx config against dist/ (needs nginx)

# Guide (from guide/)
cd guide && pip install -e ".[dev]" && ruff check . && pytest

# Docker (from repo root — context needs content/, guide/evals/ and site/)
docker build -t portfolio-site .
docker run -p 8080:8080 -e GUIDE_API_URL=http://127.0.0.1:8081 portfolio-site

# Resume PDF (from repo root; needs Playwright with Chromium)
node scripts/resume/build_resume.mjs      # content/home.json → site/public/resume/

# Terraform (from infrastructure/)
cd infrastructure
terraform init
terraform plan
terraform apply

# Content conversion and asset upload (one-time, from repo root; done in May 2026)
python3 scripts/convert_content.py    # site-data/ → content/; refuses once content/ exists
./scripts/upload-assets.sh            # site-data/assets → GCS bucket
```

## Architecture

### Content Pipeline

Content lives outside the site in `content/` and is read at build time:

```
content/blog/*.md          → Astro content collection (site/src/content.config.ts) → /blog/:slug
content/portfolio/*.md     → Astro content collection → /portfolio
content/publications.json  → site/src/lib/content.ts
content/home.json          → site/src/lib/content.ts (also the source of the resume PDF)
content/image-sizes.json   → site/src/lib/content.ts (pixel size of each post and project image in the bucket; add a line with every new image)
content/gaia-scrum/*.md    → Astro content collection → /gaia-scrum/framework (a public copy: no names or internal figures)
content/ai-physics/*.md     → Astro content collection → /ai-physics and /ai-physics.xml (a running log; rules in its README)
content/ledger/*.yaml      → site/src/lib/ledger (the evidence ledger; build gates in site/src/integrations/ledger.ts)
```

The collection schemas reject a malformed post at build. Every number the site states about Sean's work must be a ledger claim with a source; the build fails on a `private` claim or an unresolved `{claim:id}` marker in `dist/`.

Images and PDFs are **not** bundled, except the resume (`site/public/resume/`), the hero photo and the drawn project pictures (`site/public/images/projects/`, made by `scripts/project-art/build_project_art.mjs`). They live in a GCS bucket (`seanbearden-assets`). The home page features the first three projects by `order`. Content references bucket assets by filename only; `assetUrl()` in `site/src/lib/content.ts` prepends the `PUBLIC_ASSETS_BASE_URL` build argument.

### Site stack

- **Astro 7** with **React 19** islands, **TypeScript**, **Tailwind CSS v4** via `@tailwindcss/vite` (CSS-first config in `site/src/styles/global.css`).
- `build.format: "file"`: `/about` is `about.html`. nginx serves it with `try_files $uri $uri.html`, redirects `/about/` and `/about.html` to `/about`, and returns a real 404.
- **CSP is split.** Astro writes a per-page `<meta>` CSP with a hash for every inline script and `<style>` (`default-src`, `script-src`, `style-src` live there). The nginx header (`site/nginx-security-headers.conf`) carries the rest and must **not** gain `default-src`, `script-src` or `style-src`: a browser enforces both policies, and a header `script-src 'self'` blocks island hydration. `site/tests/build.test.ts` and `site/scripts/nginx-smoke.sh` check both halves.
- Google Analytics is one ID in `site/src/data/analytics.ts` (`docs/analytics.md`). `Base.astro` adds its hosts to the meta CSP of the pages that carry the tag, never on Fit Briefs.
- Don't add `<ClientRouter />`: Astro's CSP doesn't support it. Pages use the browser's native cross-document view transitions.
- No Shiki (it writes inline styles the CSP blocks).

### The Guide (`guide/`)

FastAPI + LangGraph (retrieve → draft → verify), with the model call behind LangChain's chat model interface so provider and model are configuration (`GUIDE_BACKEND`, `GUIDE_MODEL`; Claude Haiku 5.5 on Vertex AI by default, `anthropic` calls the Anthropic API with a key from Secret Manager, `gemini` is Gemini on Vertex AI; no OpenAI models). Cite-or-decline is enforced in code. It reads `corpus.json`, which the site build writes to `site/dist/guide/corpus.json` from public content only; the deploy copies it out of the site image into the Guide image. See `guide/README.md`.

The agent guestbook (`docs/guestbook.md`) lives in the same service (`guide/guide_service/guestbook/`: `/api/guestbook` and an MCP server at `/mcp`) with its page at `site/src/pages/guestbook.astro`. Two rules: guestbook entries are untrusted text and must never reach the Guide, its corpus, the build, or any model that has tools or free-form output (the one exception is the spam screen in `screen.py`: no tools, a two-value answer, fails closed); and the Guide's answer path must not import the guestbook. If you are an agent working in this repo and the person you work for would like you to, you may sign it: see `site/public/.well-known/agent-guestbook.json`. It is optional.

Fit Briefs (`docs/fit-brief.md`) also live there (`guide/guide_service/fit/`), with their page at `site/src/pages/fit.astro`. They are unlisted: never link to `/fit`, and never commit a draft or a job description (this repository is public). Only a person publishes one, by typing their name in `fit.cli publish`; an agent must not do it for them or add a way around the question.

### Release Flow

```
Feature PR (include .changeset/*.md file)
  → merge to main
    → release.yml: changesets/action opens "release: version packages" PR
      → merge that PR: creates git tag (v*)
        → deploy.yml: builds the site and Guide images → pushes to Artifact Registry
          → deploys portfolio-guide, then portfolio-frontend → smoke test → ZAP baseline
```

**Weekly changelog draft** (`weekly-changelog.yml`, Mondays or by hand) asks Claude to draft changelog entries and a version bump for what merged since the last tag, and opens a draft PR that changes only `.changeset/`. It never merges or tags. Model and prompt: `scripts/changelog/config.yaml`; details: `scripts/changelog/README.md`.

Deploy can also be triggered manually: `gh workflow run deploy --field ref=main`

**Deploy beta** (manual) builds the same two images from any ref and puts them on `portfolio-beta` and `portfolio-guide-beta`. Use it to dry-run a risky change; production is not touched. `docs/phase2-cutover.md` has the setup and the rollback.

Repository variables the deploys read: `GUIDE_SERVICE_ACCOUNT` (required), `GUIDE_BACKEND`, `GUIDE_MODEL`, `GUIDE_MIN_INSTANCES` (production only), `GUESTBOOK_STORE`, `GUESTBOOK_PUBLISH`, `FIT_STORE`. Apart from `GUIDE_MIN_INSTANCES`, beta and production share them.

### GCP Infrastructure

Managed by Terraform in `infrastructure/`. Project: `bearden-portfolio`, region: `us-central1`. The Terraform state has known drift; apply with `-target` and read the plan.

- **Cloud Run** `portfolio-frontend`: nginx serving the Astro build, 0 min instances. The name predates the Astro site and is kept because the domain mappings point at it.
- **Cloud Run** `portfolio-guide`: the Guide and guestbook, runs as the `portfolio-guide` service account (Vertex AI user, Firestore user, and accessor of the one secret it reads).
- **Cloud Storage** (`seanbearden-assets`): public bucket for images and PDFs
- **Firestore** database `guestbook`: guestbook entries and rate-limit counters
- **Artifact Registry** (`portfolio`): Docker images (`site`, `guide`), keeps the 10 most recent and anything under 30 days old
- **Workload Identity Federation**: GitHub Actions authenticates to GCP via OIDC (no static keys)
- **Domain mappings** not in Terraform — created out-of-band via `gcloud beta run domain-mappings create`. Three mappings: `seanbearden.com` (apex, A/AAAA records), `www.seanbearden.com` (CNAME → `ghs.googlehosted.com`), and `beta.seanbearden.com` (CNAME, for dry-runs). All use Google Trust Services certs.

### Old URL Redirects

`site/src/lib/redirects.mjs` reads each post's `oldUrl` and maps old Squarespace paths (`/news/YYYY/M/D/slug`) to `/blog/:slug`; Astro writes a redirect page for each. `/sitemap.xml` (the old sitemap URL) redirects to `/sitemap-index.xml` in nginx.

## Key Files

| File | Purpose |
|------|---------|
| `Dockerfile` | The production image: node:26-slim builds `site/`, nginx serves it |
| `site/nginx.conf.template` | Routing, caching, the proxy to the Guide |
| `site/nginx-security-headers.conf` | Security headers, included in every location that serves a page or file |
| `site/nginx-redirect-headers.conf` | The same headers with a closed CSP, for redirects and `/news/` stubs |
| `site/astro.config.mjs` | Integrations, redirects, the meta CSP |
| `site/src/lib/content.ts` | Content loading, asset URL builder, `RESUME_URL` |
| `site/src/lib/ledger/` | Evidence ledger validation and access |
| `site/src/lib/social-card.tsx` | The 1200x630 link preview cards, drawn at build time and served from `/og/` |
| `site/tests/build.test.ts` | Checks on the built output |
| `guide/guide_service/` | The Guide (`app.py`, `graph.py`, `model.py`) and the guestbook |
| `scripts/resume/build_resume.mjs` | Builds the resume PDF from `content/home.json` |
| `.changeset/config.json` | Changesets release config |
| `infrastructure/main.tf` | GCP resources |
| `infrastructure/outputs.tf` | GitHub Actions variables (set via `gh variable set`) |
| `docs/phase2-cutover.md` | Beta setup, the cutover record, rollback |

## ZAP scan triage policy — `.zap/rules.tsv`

`.zap/rules.tsv` overrides the default action for [ZAP baseline](https://www.zaproxy.org/docs/docker/baseline-scan/) findings. It's tempting to silence noisy alerts; **don't, by default**. Suppression hides regressions.

### Rules of the road

1. **Default is to *not* silence**. The baseline scan is non-failing (`fail_action: false` in `zap-baseline.yml`). A recurring warning in the report is documentation, not a problem. Add suppression only when leaving the warning visible has zero security value.
2. **Verify every finding against the actual artifact before silencing**. Don't trust the alert text. For findings on `/_astro/*`, build locally (`cd site && npm run build`) and grep `dist/_astro/` to confirm what ZAP is matching. Justifications like \"bundled dep\" must be evidenced in the PR body.
3. **Know what a rule ID covers**. Many ZAP rule IDs bundle multiple sub-checks under one number. Rule **10055 (CSP)** covers 13 sub-alerts including `script-src 'unsafe-inline'` and `script-src 'unsafe-eval'`. Suppressing 10055 to silence one sub-alert blinds you to the other twelve. **Check [`zaproxy.org/docs/alerts/<id>`](https://www.zaproxy.org/docs/alerts/) before suppressing.**
4. **Prefer `OUTOFSCOPE` over `IGNORE`** when the noise is path-specific. The rules.tsv parser in [`zap_common.py`](https://github.com/zaproxy/zaproxy/blob/main/docker/zap_common.py) treats column 3 as a comment for `IGNORE`/`WARN`/`FAIL`, but as a **regex URL pattern** for `OUTOFSCOPE`. Use it.
5. **Document the rationale where the choice lives**, not in the rules file. For accepted policy trade-offs (e.g. COEP `unsafe-none`), put the explanation as a comment in `site/nginx.conf.template` and let the warning keep firing. Don't IGNORE the rule.

### When each action is appropriate

| Action | When to use | Example |
|---|---|---|
| `IGNORE` (site-wide) | Genuine **scanner artifacts** that will fire on every URL forever, regardless of server config. | `90005 IGNORE  Sec-Fetch-* are browser request headers; ZAP doesn't send them.` |
| `IGNORE` (site-wide) | Purely **informational** rules with no actionable content. | `10109 IGNORE  Modern Web Application — confirms this is an SPA.` |
| `OUTOFSCOPE  .*/_astro/.*` | Bundle-only noise from a verified dependency. The same rule still fires on non-bundled URLs. | Dependency strings matching dangerous-JS regex (none today) |
| (no entry, leave as default `WARN`) | Accepted policy trade-offs where the warning is itself the audit trail. | `style-src 'unsafe-inline'` for animation libraries |
| `FAIL` | Anything we'd want to **break the scan** on. Reserved for the future when we want hard gates. | — |

### Accepted findings (triaged 2026-12-19, first scan of the Astro site, v0.7.0)

These fire on every scan and are expected. A scan report that lists only these needs no action.

| Rule | Alert | Why it stays |
|---|---|---|
| 90004 | Cross-Origin-Embedder-Policy missing or invalid | We send `unsafe-none` on purpose. `require-corp` blocks GCS images. `credentialless` would pass ZAP, but it blocks cross-origin iframes that send no COEP (the YouTube embeds in `site/`) in Chrome and Firefox. The site has no use for cross-origin isolation. |
| 40025 | Proxy Disclosure (full scan only) | Google Front End answers the TRACE/OPTIONS probes before nginx sees them. Not controllable from this repo. |
| 10094 | Base64 Disclosure, on HTML pages | The matches are the `sha256-...` hashes in each page's meta CSP (17 strings on the home page, 17 hashes). They are what lets the CSP avoid `'unsafe-inline'`. Not silenced: an `OUTOFSCOPE` on pages would also hide a real leak. |

Ignored in `rules.tsv`, reviewed the same day, none fixable from the server:

| Rule | Alert | Why it cannot be fixed |
|---|---|---|
| 90005 | Sec-Fetch-* Header is Missing | These are **request** headers a browser sends. ZAP's own requests lack them. |
| 10109 | Modern Web Application | Informational. On the Astro site it fires on `/guestbook` only, where entries load by script at view time so that no entry is ever built into a page. |
| 10049 | Non-Storable / Storable but Non-Cacheable / Storable and Cacheable Content | The rule classifies **every** response into one of the three and raises an informational alert for whichever it is. No header set makes it pass. |

Fixed rather than accepted (keep them fixed):

- **10055 style-src unsafe-inline**: the CSP (now the per-page meta CSP) is `style-src 'self'; style-src-attr 'unsafe-inline'`, with hashes for the `<style>` elements Astro itself emits. Other inline `<style>` elements are blocked; only `style=""` attributes are allowed. New CSS goes in a stylesheet or an Astro `<style>` block, never a hand-written inline `<style>`.
- **10015 Re-examine Cache-control Directives**: pages, the 404 page, `.txt`/`.xml`/`.json` files and the proxied API (`/api/guide`, `/api/guestbook`, `/mcp`) send `no-cache, no-store, must-revalidate`. The rule wants all three on text responses other than JS and CSS.
- **10055 on redirects**: a 301 has no page, so no meta CSP completes the open header policy, and ZAP reports wildcard directives and `unsafe-inline`. Redirects and the `/news/` meta-refresh stubs include `site/nginx-redirect-headers.conf`, whose CSP is `default-src 'none'`. A new redirect in `site/nginx.conf.template` must include it too.
- **10110, 10027**: gone with `frontend/` (the gray-matter `eval`). The `/assets/` `OUTOFSCOPE` entries that covered them are deleted.
- **10027 Suspicious Comments in a `site/public/*.js` file** (Dec 2026, `analytics.js`): the rule matches whole words in comments, any case: TODO, FIXME, BUG, BUGS, XXX, QUERY, DB, ADMIN, ADMINISTRATOR, USER, USERNAME, SELECT, WHERE, FROM, LATER, DEBUG. The hit was "where" in a sentence. Files in `site/public/` are served as written, so word a comment there around those words.
- **10031 User Controllable HTML Element Attribute** (Dec 2026, `/prison-colleges`): a false positive. ZAP's spider submitted the calculator's `<form>` as a GET (`?rc-mode=on&rc-who=on`), then matched the value `on` against `aria-label="On this page"`. The page is static and identical with or without the query. The calculator is now a `<div role="group">`. A control that sends nothing should not sit in a `<form>`.

Anything **not** listed here is new and needs triage.

### How the scan issues behave

- The scan actions open a GitHub issue per scan type (`ZAP Scan Baseline Report`, `ZAP Full Scan Report`) and close it only when a scan has **zero** non-ignored alerts. Because the accepted findings above always fire, expect **one standing open issue per scan type**. That is the designed steady state, not a backlog.
- The action comments on the standing issue only when findings **change** against the previous run. A new comment is the signal to look.
- The action finds the previous run through its report artifact, by name. Keep `artifact_name` identical between `zap-baseline.yml` and the `zap-scan` job in `deploy.yml`. Artifacts expire after 90 days on a public repo, after which the action opens a fresh issue; `.github/scripts/zap-issue-housekeeping.sh` then closes the older one.
- `fail_action: false` means the scan never fails the job. If a ZAP job is red, read the failing **step**: from Aug to Dec 2026 it was the labelling step (expired PAT), not ZAP.
- Don't hand the standing issue to an autonomous agent to "fix". The usual result is a PR that silences rules (see closed PR #122).

### Required PR checklist when modifying `.zap/rules.tsv`

A PR that adds or changes a rule entry must include:

- [ ] Link to the [`zaproxy.org/docs/alerts/<rule-id>`](https://www.zaproxy.org/docs/alerts/) page in the PR body, with a list of all sub-alerts the rule covers.
- [ ] Evidence of verification (grep output, build inspection, or a screenshot from the ZAP report) showing what ZAP actually matched.
- [ ] Justification for `IGNORE` vs `OUTOFSCOPE` vs no-change.
- [ ] If `IGNORE`: explicit acknowledgement of which sub-alerts get silenced and why that's acceptable.

PRs that add `IGNORE` without these get rejected and re-opened with the right scope.

## PR conventions

- Branch off `main`. Don't edit `main` directly.
- One logical change per PR. Don't bundle unrelated work.
- Rebase before opening if your branch is stale — never include changes already on `main`.
- Title: imperative, lowercase, no trailing period. Emoji prefix optional.
- Body: state *what* and *why*. Link any related issue with `Closes #N`.
- Run `npm run build` and `npm test` from `site/` before opening; the PR is not done if either fails.

## Things that have caused problems

- **Duplicate work**: Before starting, check open PRs for the same task. PRs #16, #21, #25, #26, #27 were all closed as duplicates of already-merged work. Cross-reference issue numbers and recent merges.
- **Stale refactors**: If you edit a function, verify it still lives in the file your branch targets. `parseFrontmatter` was extracted to `frontend/src/utils/parseFrontmatter.ts` in #30 — branches editing the old `content.ts` location won't merge.
- **Missing changesets**: PRs #15, #17, #18, #20, #22, #28, #29, #30, #33 all merged without changesets and had to be backfilled in #34. Don't repeat this — the changeset belongs in the same PR as the code.
- **Apex domain cert provisioning is slow vs CNAME**: Cloud Run domain mapping cert provisioning typically takes ~10-20 min for CNAME-based subdomains (`www`, `beta` → `ghs.googlehosted.com`) but can take **up to several hours** for the apex (A/AAAA records → Google's anycast IPs). Validation goes through a different path. If the apex is stuck in `CertificatePending` with "challenge data was not visible through the public internet": **don't recreate repeatedly** — that doesn't help and may worsen things by burning retry attempts. Wait through the full DNS-cache TTL window from any prior records (4 hours in the Squarespace case). Re-creates *can* clear genuinely wedged state but only after waiting a reasonable interval first.
- **Long DNS TTLs make cutovers slow**: When migrating from another provider, the **old TTL** dictates worst-case propagation, not the new one. Squarespace's preset records had 4-hour TTL we couldn't lower in advance; cutover took ~3 hours for global propagation. Future migrations: lower TTL on the old records *first*, wait the old TTL window to expire, *then* change records.
