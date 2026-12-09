# Builds staging/fly/index.html: the ballpark fly-through (scroll-craft worldflight mode).
# Add a leg to LEGS when Jamie approves its clip, then: python3 build.py
LEGS = [
    # file stem, scroll weight (viewport-heights), linger, waypoint label, base index for the top-bar diamond
    ("leg1", 1.6, 0.0, "Arrival", -1),
    ("leg2", 1.4, 0.0, "On deck", -1),
    ("legod", 0.8, 0.4, "Batter's box", 0),
    ("leg3", 1.2, 0.3, "First base", 1),
    ("leg4", 1.4, 0.3, "Second base", 2),
    ("leg5", 1.4, 0.3, "Third base", 3),
    ("leg6", 0.7, 0.0, "Rounding third", 3),
    ("legrv", 1.2, 0.6, "Home", 4),
]
# Copy windows, tied to legs (index into LEGS) so they land on the right stretch of flight as legs are added.
# (leg index, from, to) as fractions of that leg; "hero" and "finale" are special.
STOPS = [
    {"leg": 2, "eyebrow": "Batter's box · Coaches", "h": "Put the scorebook down.",
     "p": "Scorekeeper: tap the result of each play. Real baserunning logic, full undo, and the box score builds itself."},
    {"leg": 3, "eyebrow": "First base · Players", "h": "Your line fills in on its own.",
     "p": "Basepath: your batting line, spray chart and career stats, straight from your team's scorekeeper."},
    {"leg": 4, "eyebrow": "Second base · League managers", "h": "One hit. The whole league updates.",
     "p": "Scores post, standings and leaders recalculate. No spreadsheets on a Sunday night."},
    {"leg": 5, "eyebrow": "Third base · Tournaments", "h": "Brackets that build themselves.",
     "p": "Round robin pools, single or double elimination. Results move teams through the draw."},
]
APP = "https://grnwolverine-hue.github.io/scorekeeper-app/staging/index.html"

total = sum(w for _, w, *_ in LEGS)
track = total + 1.0
starts, c = [], 0.0
for _, w, *_ in LEGS:
    starts.append(c); c += w

def frac(leg, a, b):
    s = starts[leg]; w = LEGS[leg][1]
    return (s + a * w) / track, (s + b * w) / track

segs = "\n".join(
    f'''    <div data-sc-segment data-sc-w="{w}" data-sc-linger="{lg}" data-sc-waypoint="{label}">
      <img class="sc-world__poster" src="assets/{stem.replace('leg', 'p', 1)}.webp" alt="" decoding="async">
      <video data-sc-src="assets/{stem}.mp4" data-sc-src-mobile="assets/{stem}-m.mp4" muted playsinline preload="none"></video>
    </div>''' for stem, w, lg, label, _ in LEGS)

stops_html = ""
for s in STOPS:
    if s["leg"] >= len(LEGS):
        continue
    a, b = frac(s["leg"], 0.45, 1.0)
    stops_html += f'''
    <div class="sc-copy sc-copy--lead stop" data-sc-copy data-sc-window="{a:.3f} {b:.3f}">
      <p class="eyebrow">{s["eyebrow"]}</p>
      <h2>{s["h"]}</h2>
      <p class="lede">{s["p"]}</p>
    </div>'''

finale = f'''
    <div class="sc-copy sc-copy--lead finale" data-sc-copy data-sc-window="finale">
      <p class="eyebrow">Home plate</p>
      <h2>Safe at home.</h2>
      <p class="lede">Pick the pass for your role. The 2027 early bird ends March 15. No app store: it opens in your browser, or add it to your home screen. Built in Prince George, BC.</p>
      <div class="actions"><a class="btn" href="{APP}">Get scoring</a><a class="btn btn--ghost" href="../run-the-bases/#passes">See passes and prices</a></div>
    </div>''' if len(LEGS) >= 8 else ""

html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>(Staging) DiamondHQ: fly-through draft</title>
<meta name="robots" content="noindex, nofollow">
<link rel="icon" href="assets/favicon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<link rel="preload" href="assets/p1.webp" as="image">
<link rel="stylesheet" href="scrollcraft.css">
<style>
@font-face {{ font-family: "Bebas Neue"; src: url(assets/fonts/bebas-neue-latin-400-normal.woff2) format("woff2"); font-weight: 400; font-display: swap; }}
@font-face {{ font-family: "Barlow"; src: url(assets/fonts/barlow-latin-400-normal.woff2) format("woff2"); font-weight: 400; font-display: swap; }}
@font-face {{ font-family: "Barlow"; src: url(assets/fonts/barlow-latin-600-normal.woff2) format("woff2"); font-weight: 600; font-display: swap; }}
@font-face {{ font-family: "Barlow Condensed"; src: url(assets/fonts/barlow-condensed-latin-700-normal.woff2) format("woff2"); font-weight: 700; font-display: swap; }}
:root {{
  --sc-canvas: #07090C; --sc-surface: #12151A; --sc-ink: #F5F1E6; --sc-ink-soft: #C9C4B6;
  --sc-accent: #D4AF37; --sc-accent-ink: #15110F;
  --sc-font-display: "Bebas Neue", Impact, sans-serif; --sc-font-text: "Barlow", system-ui, sans-serif;
}}
html, body {{ background: var(--sc-canvas); color: var(--sc-ink); font-family: var(--sc-font-text); margin: 0; }}
.bar {{ position: fixed; inset: 0 0 auto 0; z-index: 300; display: flex; align-items: center; gap: 14px; padding: 12px clamp(16px, 3vw, 36px);
  background: linear-gradient(to bottom, rgba(5,7,10,0.75), rgba(5,7,10,0)); }}
.bar__brand {{ display: flex; align-items: center; gap: 10px; color: var(--sc-ink); text-decoration: none; margin-right: auto; }}
.bar__brand img {{ width: 34px; height: 34px; border-radius: 8px; }}
.bar__brand span {{ font: 700 1.6rem/1 "Barlow Condensed", sans-serif; letter-spacing: 0.01em; }}
.rail {{ width: 46px; height: 46px; }}
.rail .bag {{ fill: none; stroke: var(--sc-ink); stroke-opacity: 0.5; stroke-width: 2.5; transition: fill 250ms, stroke 250ms; }}
.rail .bag.on {{ fill: var(--sc-accent); stroke: var(--sc-accent); stroke-opacity: 1; }}
.btn {{ display: inline-flex; align-items: center; min-height: 46px; padding: 0 20px; border-radius: 10px; font: 700 1rem var(--sc-font-text);
  background: var(--sc-accent); color: var(--sc-accent-ink); text-decoration: none; }}
.btn--ghost {{ background: transparent; color: var(--sc-ink); border: 1.5px solid rgba(245,241,230,0.55); }}
.sc-copy {{ max-width: 34rem; }}
.eyebrow {{ font: 400 clamp(0.95rem, 1.4vw, 1.15rem)/1 var(--sc-font-display); letter-spacing: 0.18em; color: var(--sc-accent); margin: 0 0 12px; }}
.sc-copy h1, .sc-copy h2 {{ font: 400 clamp(2.8rem, 7vw, 6rem)/0.92 var(--sc-font-display); margin: 0 0 16px; text-shadow: 0 2px 24px rgba(0,0,0,0.55); }}
.lede {{ font-size: clamp(1.05rem, 1.6vw, 1.3rem); line-height: 1.45; margin: 0 0 22px; text-shadow: 0 1px 12px rgba(0,0,0,0.7); }}
.actions {{ display: flex; gap: 12px; flex-wrap: wrap; }}
.sc-world__scrim {{ background: linear-gradient(to right, rgba(4,6,9,0.72) 0%, rgba(4,6,9,0.45) 38%, rgba(4,6,9,0) 62%); }}
.draft {{ position: fixed; right: 12px; bottom: 12px; z-index: 300; font-size: 0.75rem; color: var(--sc-ink-soft); background: rgba(5,7,10,0.6); padding: 4px 8px; border-radius: 6px; }}
@media (max-width: 760px) {{
  .sc-world__scrim {{ background: linear-gradient(to bottom, rgba(4,6,9,0.75) 0%, rgba(4,6,9,0.35) 45%, rgba(4,6,9,0) 70%); }}
}}
</style>
</head>
<body>
<header class="bar">
  <a class="bar__brand" href="#top" aria-label="DiamondHQ"><img src="assets/apple-touch-icon.png" alt="" width="34" height="34"><span>DiamondHQ</span></a>
  <svg class="rail" viewBox="-30 -30 60 60" aria-hidden="true">
    <rect class="bag" data-bag="1" x="13" y="-5" width="10" height="10" transform="rotate(45 18 0)"/>
    <rect class="bag" data-bag="2" x="-5" y="-23" width="10" height="10" transform="rotate(45 0 -18)"/>
    <rect class="bag" data-bag="3" x="-23" y="-5" width="10" height="10" transform="rotate(45 -18 0)"/>
    <path class="bag" data-bag="4" d="M-6 14 L6 14 L6 20 L0 25 L-6 20 Z"/>
  </svg>
  <a class="btn" href="{APP}">Get scoring</a>
</header>

<main id="top" data-sc-mode="worldflight" data-sc-seam="0.12">
  <div data-sc-world>
{segs}
  </div>

  <div data-sc-world-copy>
    <div class="sc-world__scrim"></div>
    <div class="sc-copy sc-copy--lead hero" data-sc-copy data-sc-window="hero">
      <p class="eyebrow">Adult slo-pitch · 2027 season</p>
      <h1>Score the game. Run the league.</h1>
      <p class="lede">Live scoring, standings that update from the scores, and every player's own stats.</p>
      <div class="actions"><a class="btn" href="{APP}">Get scoring</a><a class="btn btn--ghost" href="#fly" onclick="window.scrollBy({{top: innerHeight, behavior: 'smooth'}}); return false;">Scroll to fly in</a></div>
    </div>{stops_html}{finale}
  </div>

  <div data-sc-spacer aria-hidden="true" id="fly"></div>
</main>
<p class="draft">Staging draft</p>

<script src="scrollcraft.js"></script>
<script>
  ScrollCraft.mount(document);
  function relayout() {{ dispatchEvent(new Event('resize')); }}
  addEventListener('load', relayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  var BASE = {[b for *_, b in LEGS]};
  addEventListener('sc:waypoint', function (e) {{
    var reached = BASE[e.detail.index];
    document.querySelectorAll('.rail .bag').forEach(function (el) {{ el.classList.toggle('on', +el.dataset.bag <= reached); }});
  }});
</script>
</body>
</html>
'''
open("index.html", "w").write(html)
print("built", len(LEGS), "legs, track", track, "vh")
