// Sets the light/dark class on <html> before first paint, so there is no flash.
// External file because the CSP is script-src 'self'. Keep in step with src/utils/theme.ts.
(function () {
  var pref = "system";
  try { pref = localStorage.getItem("theme") || "system"; } catch (e) {}
  var dark = pref === "dark" || (pref !== "light" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
})();
