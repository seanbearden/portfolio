/**
 * Google Analytics 4 (docs/analytics.md). The measurement ID is public: it is in every page
 * that uses it. Empty means no tag, no Google address in any page's CSP, and a privacy page
 * that says so.
 */
export const GA_MEASUREMENT_ID: string = "G-K2GGJSX86D";

/** Google's documented CSP hosts for Analytics without any Ads feature. */
export const GA_SCRIPT = "https://www.googletagmanager.com";
export const GA_DIRECTIVES = [
  "img-src https://www.googletagmanager.com https://*.google-analytics.com",
  "connect-src https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com",
] as const;
