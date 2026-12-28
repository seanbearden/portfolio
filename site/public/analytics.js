// Google Analytics 4, loaded by Base.astro on public pages only (docs/analytics.md).
// External file so it needs no CSP hash.
(function () {
  var id = document.currentScript && document.currentScript.dataset.id;
  // Beta, previews and local builds are not visits.
  if (!id || !/^(www\.)?seanbearden\.com$/.test(location.hostname)) return;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  // No analytics cookie in regions whose law asks for consent first: EU, Iceland, Liechtenstein,
  // Norway, the UK and Switzerland. Ads storage is off everywhere. The last line is EU
  // territory with a code of its own: Åland and the French outermost regions.
  gtag("consent", "default", {
    analytics_storage: "denied",
    region: ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU",
      "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
      "AX", "GF", "GP", "MF", "MQ", "RE", "YT"],
  });
  gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });

  var config = { allow_google_signals: false, allow_ad_personalization_signals: false };
  // A Fit Brief's address is private; it must not reach Google as the previous page.
  if (document.referrer.indexOf(location.origin + "/fit") === 0) config.page_referrer = location.origin + "/";
  gtag("js", new Date());
  gtag("config", id, config);

  var tag = document.createElement("script");
  tag.async = true;
  tag.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
  document.head.appendChild(tag);
})();
