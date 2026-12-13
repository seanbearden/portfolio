// Sets the light/dark class on <html> before first paint, so there is no flash.
// External file so it needs no CSP hash. Keep in step with src/lib/theme.ts.
(function () {
  function apply(doc) {
    var pref = "system";
    try { pref = localStorage.getItem("theme") || "system"; } catch (e) {}
    var dark = pref === "dark" || (pref !== "light" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    doc.documentElement.classList.toggle("dark", dark);
  }
  apply(document);
})();
