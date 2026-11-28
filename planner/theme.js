// Runs before the page draws.
// 1) Refuse to show inside another site's frame (stops click-jacking and look-alike pages).
// 2) Pick day or night before the first paint so the page never flashes the wrong theme.
(function () {
  if (window.top !== window.self) {
    document.documentElement.style.display = "none";
    try { window.top.location.replace(window.self.location.href); } catch (e) {}
    return;
  }
  var t = "auto";
  try {
    t = localStorage.getItem("munjez:theme") || "";
    if (!t) { var s = JSON.parse(localStorage.getItem("munjez:v1")); t = (s && s.settings && s.settings.theme) || "auto"; }
  } catch (e) { t = "auto"; }
  var dark = t === "dark" || (t !== "light" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
})();
