// Runs before the app. Kept as a separate file (not inline in index.html) so the
// Content-Security-Policy can forbid inline scripts.

// Calm mode: apply the saved choice before first paint so nothing flashes or moves.
try { if (localStorage.getItem("calm") === "1") document.documentElement.setAttribute("data-calm", ""); } catch (e) { /* private mode */ }

// Indic-script fonts load without blocking first paint: the stylesheet starts as media=print,
// then switches to all once it has arrived.
(function () {
  var links = document.querySelectorAll("link[data-async-font]");
  for (var i = 0; i < links.length; i++) {
    (function (l) {
      var on = function () { l.media = "all"; };
      if (l.sheet) on(); else l.addEventListener("load", on);
    })(links[i]);
  }
})();
