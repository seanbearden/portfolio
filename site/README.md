# site/: the Astro rebuild of seanbearden.com

Phase 2 of the overhaul plan (v3). Astro renders every route to static HTML;
React loads only for the figures on a page (islands). Content still lives in the
repo-level `content/` folder, shared with the current React app in `frontend/`,
which keeps serving the live site until one cutover release switches the
Dockerfile to this folder and deletes `frontend/`.

```bash
cd site
npm ci
npm run dev       # http://localhost:4321
npm run build     # astro check, then astro build -> dist/
npm test          # vitest: unit tests, then checks on dist/ (build first)
npm run preview   # serve dist/
```

## Layout

| Path | What |
|---|---|
| `src/content.config.ts` | Typed collections over `../content/blog` and `../content/portfolio`; a malformed post fails the build |
| `src/lib/content.ts` | `home.json`, `publications.json`, asset URLs, sorting helpers |
| `src/lib/redirects.mjs` | Old Squarespace `/news/...` URLs to `/blog/:slug`, read from each post's `oldUrl` |
| `src/layouts/Base.astro` | Head, meta, header, footer |
| `src/components/flow/` | The flow engine and F1 hero (copied from `frontend/`; this becomes the only copy) |
| `src/pages/` | One file per route. Paths match the live site; nav labels follow the plan (Work, Writing, Research) |
| `src/lib/ledger/` | The evidence ledger (`../content/ledger`): validation, typed access, the `{claim:id}` Markdown marker |
| `src/integrations/ledger.ts` | Build gates: the ledger validates before the build; no private claim or unresolved marker in `dist/` after it |
| `src/components/Claim.astro`, `Cite.astro` | Quote a claim verbatim, or add its citation chip; unknown or private ids fail the build |
| `src/pages/evidence.astro` | Every public and synthetic-only claim, with period, strength, sources and figure dates. The Guide and the chips link here |
| `tests/build.test.ts` | Checks the built output: routes, titles, canonicals, CSP hashes, redirects, islands |

## Decisions worth knowing

- **CSP.** The live nginx header allows `script-src 'self'` only. Astro islands
  hydrate through small inline scripts, so `security.csp` emits a per-page CSP
  `<meta>` with a SHA-256 hash for every inline script and `<style>`.
  `tests/build.test.ts` recomputes the hashes and fails if one is missing. At
  cutover the nginx header must drop `script-src` (or it will block the islands),
  keeping the other directives.
- **No `<ClientRouter />`.** Astro's CSP does not support it: a meta CSP is fixed
  by the first document, so islands on the next page would be blocked. Pages use
  the browser's native cross-document view transition instead. The Guide will
  keep its conversation across pages in `sessionStorage`, not `transition:persist`.
- **No Shiki.** It writes inline styles the CSP blocks; code blocks render plain.
- **Theme.** Same aubergine and gold tokens as the live site (`src/styles/global.css`),
  same `theme` localStorage key, set before first paint by `public/theme-init.js`.
- **Ledger in pages.** Write `{claim:some-id}` in a post or `<Claim id="some-id" />` in a page.
  `notes` never leaves the ledger. A `synthetic-only` claim may not carry figures, so no
  employer number can render (`frontend/plugins/ledger.ts` lacks this rule; `site/` adds it).
- **Resume PDF.** Served at `/resume/Sean_Bearden_Resume.pdf` (`RESUME_URL`). `scripts/resume/build_resume.mjs`
  writes it into `frontend/public/resume/`; `site/public/resume/` holds a copy and `src/lib/resume.test.ts`
  fails if they differ. At cutover, point the script at `site/public/resume/` and drop the test.
- **Guide.** `GuideLauncher.astro` is a plain button on every page; the React panel (`components/guide/`) loads
  only when opened. It posts to `/api/guide` (the `guide/` service), keeps the conversation in `sessionStorage`,
  and runs approved figure tools through `lib/figure-tools.ts`. The build writes `dist/guide/corpus.json`
  (`integrations/guide-corpus.ts`); `/evals` (F26) renders `guide/evals`. Until the service is deployed the panel
  says the Guide is offline.
- **YouTube.** The pool stroke page shows a poster from `img.youtube.com` and makes the player
  iframe (`www.youtube-nocookie.com`) only on click. The live header already allows
  `img.youtube.com`; at cutover add `frame-src https://www.youtube-nocookie.com`, since
  `default-src 'self'` blocks the player today.
- **URLs.** `build.format: "file"` writes `about.html` for `/about`. nginx will need
  `try_files $uri $uri.html $uri/ =404` and a real 404 at cutover.
