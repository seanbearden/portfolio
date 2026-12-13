// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { satteri } from "@astrojs/markdown-satteri";
import { squarespaceRedirects } from "./src/lib/redirects.mjs";
import { evidenceLedger } from "./src/integrations/ledger";
import { guideCorpus } from "./src/integrations/guide-corpus";
import { claimMarkers } from "./src/lib/ledger/claim-markers";

// Phase 2 rebuild of seanbearden.com. Content still lives in ../content,
// shared with the current React app in ../frontend until the cutover release.
export default defineConfig({
  site: "https://seanbearden.com",
  trailingSlash: "never",
  build: { format: "file" },
  integrations: [
    react(),
    sitemap({ filter: (page) => !page.includes("/news/") && !page.endsWith("/figures") }),
    // Writes dist/guide/corpus.json for the Guide service; runs before the leak scan so the scan covers it.
    guideCorpus(),
    // Fails the build on a ledger error or a private claim in dist/.
    evidenceLedger(),
  ],
  // Old Squarespace blog URLs (/news/YYYY/M/D/slug) from each post's oldUrl.
  redirects: squarespaceRedirects(new URL("../content/blog/", import.meta.url)),
  // Islands hydrate through inline bootstrap scripts, which the current nginx
  // header CSP (script-src 'self') would block. Astro instead emits a per-page
  // CSP meta tag with a hash for every inline script and <style> it renders.
  // Style attributes (set by figures and islands) stay allowed, the same
  // trade-off the live site already accepts for style-src.
  // Astro's CSP does not support <ClientRouter />: a meta CSP is fixed for the
  // first document, so the next page's island scripts would be blocked. Page
  // transitions therefore use the browser's native cross-document view
  // transitions (global.css), and nothing relies on transition:persist.
  security: {
    csp: {
      // Everything a meta CSP can carry lives here, so preview and production
      // agree and tests/build.test.ts can check it. nginx adds frame-ancestors
      // (ignored in meta) and repeats these without script-src/style-src.
      directives: [
        "default-src 'self'",
        "img-src 'self' data: https://storage.googleapis.com https://img.youtube.com",
        "font-src 'self' data:",
        "connect-src 'self'",
        "frame-src https://www.youtube-nocookie.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      styleDirective: {
        resources: [
          { resource: "'self'", kind: "element" },
          { resource: "'unsafe-inline'", kind: "attribute" },
        ],
      },
    },
  },
  // Shiki writes inline styles, which the CSP would block; code blocks render plain.
  // {claim:id} in Markdown cites a ledger entry; unknown or private ids fail.
  markdown: { syntaxHighlight: false, processor: satteri({ mdastPlugins: [claimMarkers()] }) },
  vite: {
    plugins: [tailwindcss()],
    server: { fs: { allow: [".."] } },
  },
});
