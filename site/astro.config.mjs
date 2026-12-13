// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { squarespaceRedirects } from "./src/lib/redirects.mjs";

// Phase 2 rebuild of seanbearden.com. Content still lives in ../content,
// shared with the current React app in ../frontend until the cutover release.
export default defineConfig({
  site: "https://seanbearden.com",
  trailingSlash: "never",
  build: { format: "file" },
  integrations: [
    react(),
    sitemap({ filter: (page) => !page.includes("/news/") }),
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
      styleDirective: {
        resources: [
          { resource: "'self'", kind: "element" },
          { resource: "'unsafe-inline'", kind: "attribute" },
        ],
      },
    },
  },
  // Shiki writes inline styles, which the CSP would block; code blocks render plain.
  markdown: { syntaxHighlight: false },
  vite: {
    plugins: [tailwindcss()],
    server: { fs: { allow: [".."] } },
  },
});
