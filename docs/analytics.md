# Analytics

Two sources, for two questions:

| Question | Source |
|---|---|
| What do people do on the site? | Google Analytics 4 (this file) |
| Which AI crawlers and bots read it, and who blocks Analytics? | Cloud Run request logs, read weekly by the avatar (`docs/presence.md` in `seanbearden/avatar`) |

## How the tag works

- `site/src/data/analytics.ts` holds the measurement ID (`G-...`). It is public, so it is committed.
  Empty turns everything off: no tag, no Google host in any page's CSP, and `/privacy` says so.
- `site/public/analytics.js` loads Google's tag, on `seanbearden.com` and `www` only. Beta and
  local builds send nothing.
- `site/src/layouts/Base.astro` adds the script and widens that page's meta CSP. The hosts are
  [Google's list for Analytics without Ads](https://developers.google.com/tag-platform/tag-manager/csp).
  The nginx header allows the same image and connection hosts on every page; a browser enforces
  both policies, so the stricter meta decides.
- Fit Briefs (`unlisted` pages) never carry the tag, and a Fit Brief's address is never sent as
  the previous page.
- No analytics cookie in the EU, Iceland, Liechtenstein, Norway, the UK or Switzerland
  (consent mode, denied by region). Ads storage and Google signals are off everywhere.
- `/privacy` is required by the [Analytics terms](https://marketingplatform.google.com/about/analytics/terms/us/), section 7.

Page views, scrolls, outbound clicks and file downloads come from Analytics' enhanced
measurement, which is on by default for a new property. A film play is sent by
`YouTubeEmbed.astro`, because the player loads only on a click.
