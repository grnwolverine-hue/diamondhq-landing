# Builds staging/fly/index.html: the ballpark fly-through.
# Dec 10 (v5): legs are cuts of one continuous repainted flight (see bake.sh).
# Dec 9 (v4): base-to-base PLAYER, button-only (forward up-arrow, back down-arrow; "Start" label at the open). Arrow keys too.
# as normal video (smooth on phones) to the next stop and parks on the last frame. Back = cut to the
# previous stop. Reduced motion = cut between stops, nothing plays.
#   python3 build.py
LEGS = [
    # Dec 10 (v5): one continuous photoreal flight cut at the stops by bake.sh (every file plays at 1x)
    ("legA", 1, "Arrival"),        # over the trees, reveal the park, through the dugout's back wall to the on-deck circle
    ("legB", 1, "Batter's box"),
    ("legC", 1, "First base"),     # pan from third to first, over the orange bag, tight circle back to the stop
    ("legD", 1, "Second base"),    # straight line, slide to a stop beside the bag at 1 ft, looking at third
    ("legE", 1, "Third base"),
    ("legF", 1, "Home"),           # spin to the mound, drift up to the finish
]
APP = "https://grnwolverine-hue.github.io/scorekeeper-app/staging/index.html"
# Stops: (index of the leg whose LAST frame is the stop, bases lit in the top-bar diamond, copy html)
# The hero is stop 0 and sits on the FIRST frame of leg 0 (leg index -1 by convention).
STOPS = [
    (-1, 0, f'''<p class="eyebrow">Adult slo-pitch · 2027 season</p>
      <h1>Score the game. Run the league.</h1>
      <p class="lede">Live scoring, standings that update from the scores, and every player's own stats.</p>
      <div class="actions"><a class="btn" href="{APP}">Get scoring</a><button class="btn btn--ghost" type="button" data-next>Run the bases</button></div>'''),
    (0, 0, '''<p class="eyebrow">On deck · Lineups</p>
      <h2>Lineup set before first pitch.</h2>
      <p class="lede">Build the batting order, check players in, and handle subs and courtesy runners from the dugout.</p>'''),
    (1, 0, '''<p class="eyebrow">Batter's box · Coaches</p>
      <h2>Put the scorebook down.</h2>
      <p class="lede">Scorekeeper: tap the result of each play. Real baserunning logic, full undo, and the box score builds itself.</p>'''),
    (2, 1, '''<p class="eyebrow">First base · Players</p>
      <h2>Your line fills in on its own.</h2>
      <p class="lede">Basepath: your batting line, spray chart and career stats, straight from your team's scorekeeper.</p>'''),
    (3, 2, '''<p class="eyebrow">Second base · League managers</p>
      <h2>One hit. The whole league updates.</h2>
      <p class="lede">Scores post, standings and leaders recalculate. No spreadsheets on a Sunday night.</p>'''),
    (4, 3, '''<p class="eyebrow">Third base · Tournaments</p>
      <h2>Brackets that build themselves.</h2>
      <p class="lede">Round robin pools, single or double elimination. Results move teams through the draw.</p>'''),
    (5, 4, f'''<p class="eyebrow">Home plate</p>
      <h2>Safe at home.</h2>
      <p class="lede">Pick the pass for your role. The 2027 early bird ends March 15. No app store: it opens in your browser, or add it to your home screen. Built in Prince George, BC.</p>
      <div class="actions"><a class="btn" href="{APP}">Get scoring</a><a class="btn btn--ghost" href="../run-the-bases/#passes">See passes and prices</a></div>'''),
]

vids = "\n".join(
    f'''  <video class="leg" data-i="{i}" data-src="assets/{stem}.mp4" data-src-m="assets/{stem}-m.mp4" data-rate="1" poster="assets/{stem.replace('leg', 'p', 1)}.webp" muted playsinline preload="none" aria-hidden="true"></video>'''
    for i, (stem, rate, _) in enumerate(LEGS))
copies = "\n".join(
    f'''  <section class="copy{' copy--hero' if k == 0 else ''}" data-stop="{k}" aria-hidden="true">
      {html}
  </section>''' for k, (_, _, html) in enumerate(STOPS))
stop_legs = [leg for leg, _, _ in STOPS]
stop_bases = [b for _, b, _ in STOPS]
# sharp stills that dissolve in once the camera parks (motion blur in the clip's last frame)
STILLS = {}   # v5: every stop frame is already sharp
# app piece shown beside the copy at each stop: Run the Bases ?panel=N (0 live field, 1 pad+scoresheet,
# 2 spray chart, 3 league, 4 brackets, 5 box score). Rendered at desktop width and scaled into the card.
PANELS = {1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5}
RTB = '../run-the-bases/index.html'

page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>(Staging) DiamondHQ: fly-through draft</title>
<meta name="robots" content="noindex, nofollow">
<link rel="icon" href="assets/favicon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<link rel="preload" href="assets/pA.webp" as="image">
<style>
@font-face {{ font-family: "Bebas Neue"; src: url(assets/fonts/bebas-neue-latin-400-normal.woff2) format("woff2"); font-weight: 400; font-display: swap; }}
@font-face {{ font-family: "Barlow"; src: url(assets/fonts/barlow-latin-400-normal.woff2) format("woff2"); font-weight: 400; font-display: swap; }}
@font-face {{ font-family: "Barlow"; src: url(assets/fonts/barlow-latin-600-normal.woff2) format("woff2"); font-weight: 600; font-display: swap; }}
@font-face {{ font-family: "Barlow Condensed"; src: url(assets/fonts/barlow-condensed-latin-700-normal.woff2) format("woff2"); font-weight: 700; font-display: swap; }}
:root {{ --ink: #F5F1E6; --soft: #C9C4B6; --gold: #D4AF37; --gold-ink: #15110F; --display: "Bebas Neue", Impact, sans-serif; --text: "Barlow", system-ui, sans-serif; }}
* {{ box-sizing: border-box; }}
html, body {{ margin: 0; height: 100%; overflow: hidden; background: #07090C; color: var(--ink); font-family: var(--text); overscroll-behavior: none; touch-action: none; }}
.stage {{ position: fixed; inset: 0; height: 100svh; overflow: hidden; background: #07090C; }}
.leg {{ position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity 380ms ease; }}
.leg.on {{ opacity: 1; }}
.still {{ position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity 500ms ease; pointer-events: none; }}
.still.on {{ opacity: 1; }}
.scrim {{ position: fixed; inset: 0; pointer-events: none; background: linear-gradient(to right, rgba(4,6,9,0.72) 0%, rgba(4,6,9,0.42) 38%, rgba(4,6,9,0) 62%); transition: opacity 500ms ease; }}
body.moving .scrim {{ opacity: 0.35; }}
.bar {{ position: fixed; inset: 0 0 auto 0; z-index: 30; display: flex; align-items: center; gap: 14px; padding: 12px clamp(16px, 3vw, 36px); background: linear-gradient(to bottom, rgba(5,7,10,0.75), rgba(5,7,10,0)); }}
.bar__brand {{ display: flex; align-items: center; gap: 10px; color: var(--ink); text-decoration: none; margin-right: auto; }}
.bar__brand img {{ width: 34px; height: 34px; border-radius: 8px; }}
.bar__brand span {{ font: 700 1.6rem/1 "Barlow Condensed", sans-serif; letter-spacing: 0.01em; }}
.rail {{ width: 46px; height: 46px; }}
.rail .bag {{ fill: none; stroke: var(--ink); stroke-opacity: 0.5; stroke-width: 2.5; transition: fill 250ms, stroke 250ms; }}
.rail .bag.on {{ fill: var(--gold); stroke: var(--gold); stroke-opacity: 1; }}
.btn {{ display: inline-flex; align-items: center; min-height: 46px; padding: 0 20px; border-radius: 10px; border: 0; cursor: pointer; font: 700 1rem var(--text); background: var(--gold); color: var(--gold-ink); text-decoration: none; }}
.btn--ghost {{ background: transparent; color: var(--ink); border: 1.5px solid rgba(245,241,230,0.55); }}
.copy {{ position: fixed; z-index: 20; left: clamp(20px, 5vw, 72px); bottom: clamp(3rem, 12vh, 9rem); max-width: 34rem; opacity: 0; transform: translateY(14px); transition: opacity 450ms ease, transform 450ms ease; pointer-events: none; }}
.copy.on {{ opacity: 1; transform: none; pointer-events: auto; }}
.eyebrow {{ font: 400 clamp(0.95rem, 1.4vw, 1.15rem)/1 var(--display); letter-spacing: 0.18em; color: var(--gold); margin: 0 0 12px; }}
.copy h1, .copy h2 {{ font: 400 clamp(2.8rem, 7vw, 6rem)/0.92 var(--display); margin: 0 0 16px; text-shadow: 0 2px 24px rgba(0,0,0,0.55); }}
.lede {{ font-size: clamp(1.05rem, 1.6vw, 1.3rem); line-height: 1.45; margin: 0 0 22px; text-shadow: 0 1px 12px rgba(0,0,0,0.7); }}
.actions {{ display: flex; gap: 12px; flex-wrap: wrap; }}
.nav {{ position: fixed; z-index: 25; right: clamp(16px, 3vw, 36px); bottom: clamp(16px, 4vh, 36px); display: flex; flex-direction: column; gap: 10px; }}
.nav button {{ width: 52px; height: 52px; border-radius: 50%; border: 1.5px solid rgba(245,241,230,0.5); background: rgba(7,9,12,0.55); color: var(--ink); font-size: 1.3rem; cursor: pointer; transition: opacity 250ms; }}
.nav button[disabled] {{ opacity: 0.25; cursor: default; }}
.nav .next {{ background: var(--gold); color: var(--gold-ink); border-color: var(--gold); }}
.nav {{ align-items: center; }}
.start {{ font: 400 1.15rem/1 var(--display); letter-spacing: 0.14em; color: var(--gold); text-shadow: 0 1px 8px rgba(0,0,0,0.7); transition: opacity 300ms; }}
body:not(.at-start) .start {{ opacity: 0; pointer-events: none; }}
.panel {{ position: fixed; z-index: 22; right: clamp(16px, 3vw, 40px); top: 84px; bottom: 200px; width: min(44vw, 640px); border-radius: 18px; overflow: hidden;
  background: rgba(8,10,14,0.62); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); box-shadow: 0 18px 50px rgba(0,0,0,0.45);
  opacity: 0; transform: translateY(16px); transition: opacity 450ms ease, transform 450ms ease; pointer-events: none; }}
.panel.on {{ opacity: 1; transform: none; pointer-events: auto; }}
.panel iframe {{ position: absolute; left: 0; top: 0; border: 0; transform-origin: 0 0; background: transparent; visibility: hidden; }}
.panel iframe.on {{ visibility: visible; }}
.draft {{ position: fixed; left: 12px; bottom: 12px; z-index: 30; font-size: 0.72rem; color: var(--soft); background: rgba(5,7,10,0.6); padding: 3px 7px; border-radius: 6px; }}
.sr {{ position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }}
@media (max-width: 760px) {{
  .scrim {{ background: linear-gradient(to bottom, rgba(4,6,9,0.85) 0%, rgba(4,6,9,0.55) 38%, rgba(4,6,9,0) 62%); }}
  .copy {{ left: 20px; right: 20px; top: 80px; bottom: auto; max-width: none; transform: translateY(-10px); }}
  .copy h1, .copy h2 {{ font-size: clamp(2.4rem, 11vw, 3.4rem); }}
  .nav {{ flex-direction: column; right: 16px; bottom: 18px; }}
  .panel {{ left: 12px; right: 12px; width: auto; top: var(--panel-top, 330px); bottom: 172px; border-radius: 14px; }}
  .leg[data-i="0"] {{ object-position: 45% 50%; }}   /* on-deck circle sits just left of centre */
  .leg[data-i="2"] {{ object-position: 78% 50%; }}   /* first base bag sits right of centre */
  .leg[data-i="3"] {{ object-position: 62% 50%; }}   /* second base bag */
}}
</style>
</head>
<body>
<div class="stage">
{vids}
  <img class="still" alt="" aria-hidden="true">
</div>
<div class="scrim"></div>
<header class="bar">
  <a class="bar__brand" href="#" data-home aria-label="DiamondHQ, back to the start"><img src="assets/apple-touch-icon.png" alt="" width="34" height="34"><span>DiamondHQ</span></a>
  <svg class="rail" viewBox="-30 -30 60 60" aria-hidden="true">
    <rect class="bag" data-bag="1" x="13" y="-5" width="10" height="10" transform="rotate(45 18 0)"/>
    <rect class="bag" data-bag="2" x="-5" y="-23" width="10" height="10" transform="rotate(45 0 -18)"/>
    <rect class="bag" data-bag="3" x="-23" y="-5" width="10" height="10" transform="rotate(45 -18 0)"/>
    <path class="bag" data-bag="4" d="M-6 14 L6 14 L6 20 L0 25 L-6 20 Z"/>
  </svg>
  <a class="btn" href="{APP}">Get scoring</a>
</header>
<main>
{copies}
</main>
<div class="panel" aria-label="App preview"></div>
<nav class="nav" aria-label="Run the bases">
  <span class="start">Start</span>
  <button class="next" type="button" aria-label="Forward to the next base">&#9650;</button>
  <button class="prev" type="button" aria-label="Back one base">&#9660;</button>
</nav>
<p class="sr" aria-live="polite" id="live"></p>
<p class="draft">Staging draft</p>

<script>
(function () {{
  var STOP_LEG = {stop_legs}, STOP_BASES = {stop_bases}, STILLS = {STILLS};
  var still = document.querySelector('.still');
  Object.keys(STILLS).forEach(function (k) {{ var i = new Image(); i.src = STILLS[k]; }});
  var vids = [].slice.call(document.querySelectorAll('.leg'));
  var copies = [].slice.call(document.querySelectorAll('.copy'));
  var mobile = matchMedia('(max-width: 760px)').matches;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cur = 0, moving = false, shown = null;
  var PANELS = {PANELS}, RTB = '{RTB}', panelEl = document.querySelector('.panel'), frames = {{}};
  var IW = mobile ? 900 : 1100;                  // render Run the Bases at a desktop width, then scale the frame down
  function frameFor(k) {{
    var n = PANELS[k]; if (n == null) return null;
    if (!frames[n]) {{ var f = document.createElement('iframe'); f.title = 'App preview'; f.loading = 'eager'; f.src = RTB + '?panel=' + n; panelEl.appendChild(f); frames[n] = f; }}
    return frames[n];
  }}
  function sizeFrames() {{
    var w = panelEl.clientWidth, h = panelEl.clientHeight; if (!w || !h) return;
    var sc = w / IW;
    Object.keys(frames).forEach(function (n) {{ var f = frames[n]; f.style.width = IW + 'px'; f.style.height = Math.round(h / sc) + 'px'; f.style.transform = 'scale(' + sc + ')'; }});
  }}
  function showPanel(k) {{
    if (mobile) {{ var c = copies[k].getBoundingClientRect(); document.documentElement.style.setProperty('--panel-top', Math.round(c.bottom + 12) + 'px'); }}
    var f = frameFor(k);
    Object.keys(frames).forEach(function (n) {{ frames[n].classList.toggle('on', frames[n] === f); }});
    sizeFrames();
    panelEl.classList.toggle('on', !!f);
    // ask the piece to redraw its SVG text once the card has settled (Chrome on Windows painted the
    // ribbon team names at a stale scale until something repainted them)
    if (f) [60, 520].forEach(function (ms) {{ setTimeout(function () {{ try {{ f.contentWindow.dhqRepaint && f.contentWindow.dhqRepaint(); }} catch (e) {{}} }}, ms); }});
    var nxt = k + 1; if (PANELS[nxt] != null) {{ frameFor(nxt); sizeFrames(); }}   // warm the next base's piece
  }}
  addEventListener('resize', sizeFrames);

  var live = document.getElementById('live');

  // light = 720p files. Phones always; laptops too if ?q=low, or after a move that drops >8% of frames.
  var light = mobile || /[?&]q=low/.test(location.search);
  function src(v) {{ if (!v.src) {{ v.src = light ? v.dataset.srcM : v.dataset.src; v.preload = 'auto'; v.load(); }} }}
  function quality() {{ var t = 0, d = 0; vids.forEach(function (v) {{ if (v.getVideoPlaybackQuality) {{ var q = v.getVideoPlaybackQuality(); t += q.totalVideoFrames; d += q.droppedVideoFrames; }} }}); return [t, d]; }}
  var q0 = [0, 0];
  function checkDrops() {{
    if (light) return;
    var q = quality(), t = q[0] - q0[0], d = q[1] - q0[1];
    if (t > 30 && d / t > 0.08) {{ // struggling: swap every leg not yet shown to the 720p file
      light = true;
      vids.forEach(function (v) {{ if (v !== shown && v.src) {{ v.removeAttribute('src'); v.load(); }} }});
    }}
  }}
  function warm(from) {{ // load the legs the next move needs, plus one beyond
    var a = Math.max(STOP_LEG[from], 0), b = STOP_LEG[Math.min(from + 1, STOP_LEG.length - 1)] + 1;
    for (var i = a; i <= Math.min(b, vids.length - 1); i++) src(vids[i]);
  }}
  function show(v) {{ if (shown === v) return; var f = +(v.dataset.fade || 380); v.style.transitionDuration = f + 'ms'; v.classList.add('on'); var old = shown; shown = v;
    if (old) setTimeout(function () {{ if (shown !== old) old.classList.remove('on'); }}, f + 40); }}
  function whenReady(v, fn) {{ if (v.readyState >= 2) fn(); else v.addEventListener('loadeddata', fn, {{ once: true }}); }}
  function park(k) {{
    cur = k; moving = false; document.body.classList.remove('moving');
    copies.forEach(function (c, i) {{ var on = i === k; c.classList.toggle('on', on); c.setAttribute('aria-hidden', on ? 'false' : 'true'); }});
    document.querySelectorAll('.rail .bag').forEach(function (b) {{ b.classList.toggle('on', +b.dataset.bag <= STOP_BASES[k]); }});
    document.querySelector('.prev').disabled = k === 0;
    document.querySelector('.next').disabled = k === STOP_LEG.length - 1;
    document.body.classList.toggle('at-start', k === 0);
    live.textContent = copies[k].querySelector('h1,h2').textContent;
    warm(k);
    showPanel(k);
    if (STILLS[k]) {{ still.src = STILLS[k]; still.style.objectPosition = getComputedStyle(vids[STOP_LEG[k]]).objectPosition; requestAnimationFrame(function () {{ still.classList.add('on'); }}); }}
  }}
  function cutTo(k) {{ // jump straight to a stop's frame (back button, reduced motion)
    var i = STOP_LEG[k];
    var v = vids[Math.max(i, 0)]; src(v);
    whenReady(v, function () {{
      v.pause();
      v.currentTime = i < 0 ? 0 : Math.max(v.duration - 0.05, 0);
      show(v); park(k);
    }});
  }}
  function playLeg(i, last, done) {{
    var v = vids[i]; src(v);
    whenReady(v, function () {{
      v.currentTime = 0; v.playbackRate = +v.dataset.rate;
      var p = v.play(); if (p && p.catch) p.catch(function () {{}});
      show(v);
      v.onended = function () {{ v.onended = null; if (i < last) playLeg(i + 1, last, done); else done(); }};
    }});
  }}
  function go(dir) {{
    if (moving) return;
    var k = cur + dir;
    if (k < 0 || k >= STOP_LEG.length) return;
    copies[cur].classList.remove('on'); still.classList.remove('on'); panelEl.classList.remove('on');
    if (dir < 0 || reduce) {{ moving = true; setTimeout(function () {{ cutTo(k); }}, 250); return; }}
    moving = true; document.body.classList.add('moving'); document.body.classList.remove('at-start');
    q0 = quality();
    playLeg(STOP_LEG[cur] + 1, STOP_LEG[k], function () {{ checkDrops(); park(k); }});
  }}
  window.dhqGo = go;

  // navigation is button-only (Jamie, Dec 9); arrow keys kept for keyboard users
  addEventListener('keydown', function (e) {{
    var k = e.key;
    if (k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey && !e.target.closest('a,button'))) {{ e.preventDefault(); go(1); }}
    else if (k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey)) {{ e.preventDefault(); go(-1); }}
    else if (k === 'Home') {{ e.preventDefault(); if (!moving && cur) {{ copies[cur].classList.remove('on'); still.classList.remove('on'); panelEl.classList.remove('on'); cutTo(0); }} }}
  }});
  document.querySelector('.next').addEventListener('click', function () {{ go(1); }});
  document.querySelector('.prev').addEventListener('click', function () {{ go(-1); }});
  document.querySelectorAll('[data-next]').forEach(function (b) {{ b.addEventListener('click', function () {{ go(1); }}); }});
  document.querySelector('[data-home]').addEventListener('click', function (e) {{ e.preventDefault(); if (!moving && cur) {{ copies[cur].classList.remove('on'); still.classList.remove('on'); panelEl.classList.remove('on'); cutTo(0); }} }});

  // start on the hero: first frame of leg 1 (its poster shows until the video is ready)
  show(vids[0]); park(0);
}})();
</script>
</body>
</html>
'''
open("index.html", "w").write(page)
print("built", len(LEGS), "legs,", len(STOPS), "stops")
