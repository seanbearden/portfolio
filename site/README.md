# site/: seanbearden.com

Astro renders every route to static HTML; React loads only for the figures on a
page (islands). Content lives in the repo-level `content/` folder. The root
`Dockerfile` builds this folder into the production nginx image.

```bash
cd site
npm ci
npm run dev       # http://localhost:4321
npm run build     # type check (astro sync + tsc), then astro build -> dist/
npm test          # vitest: unit tests, then checks on dist/ (build first)
scripts/nginx-smoke.sh   # the production nginx config against dist/ (needs nginx)
npm run preview   # serve dist/
```

## Layout

| Path | What |
|---|---|
| `src/content.config.ts` | Typed collections over `../content/blog` and `../content/portfolio`; a malformed post fails the build |
| `src/lib/content.ts` | `home.json`, `publications.json`, asset URLs, sorting helpers |
| `src/lib/redirects.mjs` | Old Squarespace `/news/...` URLs to `/blog/:slug`, read from each post's `oldUrl` |
| `src/layouts/Base.astro` | Head, meta, header, footer |
| `src/components/flow/` | The flow engine and F1 hero |
| `src/pages/` | One file per route. Paths match the live site; nav labels follow the plan (Work, Writing, Research) |
| `src/lib/ledger/` | The evidence ledger (`../content/ledger`): validation, typed access, the `{claim:id}` Markdown marker |
| `src/integrations/ledger.ts` | Build gates: the ledger validates before the build; no private claim or unresolved marker in `dist/` after it |
| `src/components/Claim.astro`, `Cite.astro` | Quote a claim verbatim, or add its citation chip; unknown or private ids fail the build |
| `src/pages/evidence.astro` | Every public and synthetic-only claim, with period, strength, sources and figure dates. The Guide and the chips link here |
| `tests/build.test.ts` | Checks the built output: routes, titles, canonicals, CSP hashes, redirects, islands |

## Decisions worth knowing

- **CSP.** Astro islands hydrate through small inline scripts, so `security.csp`
  emits a per-page CSP `<meta>` with a SHA-256 hash for every inline script and
  `<style>`. `tests/build.test.ts` recomputes the hashes and fails if one is
  missing. The nginx header (`nginx-security-headers.conf`) therefore carries no
  `default-src`, `script-src` or `style-src`: a browser enforces both policies,
  and a header `script-src 'self'` would block the islands. Inline `<style>`
  without a hash stays blocked; `style-src-attr 'unsafe-inline'` allows
  `style=""` attributes only.
- **No `<ClientRouter />`.** Astro's CSP does not support it: a meta CSP is fixed
  by the first document, so islands on the next page would be blocked. Pages use
  the browser's native cross-document view transition instead. The Guide will
  keep its conversation across pages in `sessionStorage`, not `transition:persist`.
- **No Shiki.** It writes inline styles the CSP blocks; code blocks render plain.
- **Theme.** Same aubergine and gold tokens as the live site (`src/styles/global.css`),
  same `theme` localStorage key, set before first paint by `public/theme-init.js`.
- **Ledger in pages.** Write `{claim:some-id}` in a post or `<Claim id="some-id" />` in a page.
  `notes` never leaves the ledger. A `synthetic-only` claim may not carry figures, so no
  employer number can render.
- **Resume PDF.** Served at `/resume/Sean_Bearden_Resume.pdf` (`RESUME_URL`). `scripts/resume/build_resume.mjs`
  builds it from `content/home.json` into `public/resume/`; rebuild and commit it when the experience changes.
  `src/lib/resume.test.ts` guards the path and the terms Sean keeps off the site.
- **Guide.** `GuideLauncher.astro` is a plain button on every page; the React panel (`components/guide/`) loads
  only when opened. It posts to `/api/guide` (the `guide/` service), keeps the conversation in `sessionStorage`,
  and runs approved figure tools through `lib/figure-tools.ts`. The build writes `dist/guide/corpus.json`
  (`integrations/guide-corpus.ts`); `/evals` (F26) renders `guide/evals`. If the service cannot be reached the panel
  says the Guide is offline.
- **YouTube.** The pool stroke page shows a poster from `img.youtube.com` and makes the player
  iframe (`www.youtube-nocookie.com`) only on click. The header CSP allows exactly those two hosts
  (`img-src`, `frame-src`).
- **URLs.** `build.format: "file"` writes `about.html` for `/about`. nginx serves it with
  `try_files $uri $uri.html $uri/index.html =404`, redirects `/about.html` and `/about/` to `/about`,
  and returns a real 404. `/sitemap.xml` (the old site's URL) redirects to `/sitemap-index.xml`.
- **Caching.** Pages and crawler files are `no-cache, no-store, must-revalidate`; `/_astro/` is immutable.
  `scripts/nginx-smoke.sh` checks all of this in CI.
