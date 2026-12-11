# Run the Bases "panel mode": index.html?panel=N shows ONLY station N's visual (fully working),
# centred and scaled to fit the window, on a transparent page. Used by the fly-through
# (staging/fly/) to embed the app pieces at each base via <iframe>.
#   0 live field, 1 scoring pad + scoresheet, 2 spray chart, 3 league standings/leaders,
#   4 tournament formats, 5 final box score
# Run after the other patches:  python3 -I lab/panel_patch.py
p = "index.html"
s = open(p).read()
if "panel-mode" in s:
    raise SystemExit("panel_patch already applied")

css = """
/* ---- panel mode (?panel=N): one station's visual, alone, for embedding ---- */
html.panel-mode, html.panel-mode body { background: transparent !important; overflow: hidden !important; }
html.panel-mode body * { visibility: hidden; }
html.panel-mode body .panel-visual, html.panel-mode body .panel-visual * { visibility: visible; }
html.panel-mode .panel-visual { position: fixed !important; left: 50% !important; top: 50% !important; margin: 0 !important;
  width: var(--pw, 460px) !important; max-width: none !important; opacity: 1 !important; z-index: 9999;
  transform-origin: 50% 50%; transform: translate(calc(-50% + var(--dx, 0px)), calc(-50% + var(--dy, 0px))) scale(var(--ps, 1)) !important; }
"""
i = s.index("</style>")
s = s[:i] + css + s[i:]

old = "  function fitVisuals() {\n    if (!on) return;"
assert old in s, "fitVisuals not found"
s = s.replace(old, "  function fitVisuals() {\n    if (!on || root.classList.contains(\"panel-mode\")) return;")

old = "  if (reduce.addEventListener) reduce.addEventListener(\"change\", enable);\n  enable();\n})();"
assert old in s, "enable() tail not found"
hook = """  if (reduce.addEventListener) reduce.addEventListener("change", enable);
  var PANEL = (location.search.match(/[?&]panel=(\\d)/) || [])[1];
  if (PANEL != null) root.classList.add("panel-mode");
  enable();
  if (PANEL != null) {
    var pn = Math.max(0, Math.min(5, +PANEL)), pv = stations[pn].querySelector(".visual");
    var PW = [400, 520, 500, 520, 520, 470];          // natural design width of each station's card
    pv.classList.add("panel-visual");
    // the box score's note points at Run the Bases' own opening screen; drop that sentence when embedded
    Array.prototype.forEach.call(pv.querySelectorAll("p"), function (el) {
      if (el.textContent.indexOf("opening screen") > -1) el.innerHTML = el.innerHTML.replace(/The 4-run 4th is the inning on the opening screen\.\s*/, "");
    });
    pv.style.setProperty("--pw", PW[pn] + "px");
    function fitPanel() {
      pv.style.setProperty("--ps", "1"); pv.style.setProperty("--dx", "0px"); pv.style.setProperty("--dy", "0px");
      var r = pv.getBoundingClientRect();
      var sc = Math.min((innerWidth - 16) / r.width, (innerHeight - 16) / r.height, 2.2);
      pv.style.setProperty("--ps", sc.toFixed(3));
      // some stations offset the card inside its box; measure where it landed and centre it
      var q = pv.getBoundingClientRect();
      pv.style.setProperty("--dx", Math.round(innerWidth / 2 - (q.left + q.width / 2)) + "px");
      pv.style.setProperty("--dy", Math.round(innerHeight / 2 - (q.top + q.height / 2)) + "px");
      repaintText();
    }
    // Chrome (seen on Windows) can keep painting SVG text at the old scale after --ps changes, so the
    // ribbon team names sat small inside the field until something else repainted. Nudge every SVG
    // text in the piece on the next two frames so it is redrawn at the new scale.
    function repaintText() {
      var ts = pv.querySelectorAll("svg text");
      requestAnimationFrame(function () {
        [].forEach.call(ts, function (t) { t.dataset.dx0 = t.getAttribute("dx") || ""; t.setAttribute("dx", "0.01"); });
        requestAnimationFrame(function () {
          [].forEach.call(ts, function (t) { if (t.dataset.dx0) t.setAttribute("dx", t.dataset.dx0); else t.removeAttribute("dx"); });
        });
      });
    }
    requestAnimationFrame(function () {
      if (on) { track.scrollLeft = pn * W; apply(); }
      current = -1; arrive(pn); fitPanel();
      if (document.fonts) document.fonts.ready.then(fitPanel);
      setTimeout(fitPanel, 400); setTimeout(fitPanel, 1500);
      if (window.ResizeObserver) new ResizeObserver(function () { fitPanel(); }).observe(pv);
    });
    addEventListener("resize", fitPanel);
    window.dhqRepaint = repaintText;   // the fly-through calls this after it rescales or shows the card
  }
})();"""
s = s.replace(old, hook)
open(p, "w").write(s)
print("panel mode added")
