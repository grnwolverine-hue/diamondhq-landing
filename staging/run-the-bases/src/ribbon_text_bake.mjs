// Dec 10: bake the curved team names on the live-field ribbons into plain <text> with per-letter
// x/y/rotate, replacing <textPath>. Reason: in the fly-through the field is shown inside a scaled
// iframe AND scaled up again in panel mode; Chrome on Windows painted the textPath names at the wrong
// size and spot (inside the field instead of on the ribbons). Static glyph positions don't have that bug.
// Usage (from staging/run-the-bases, page served at http://localhost:4620/staging/run-the-bases/):
//   node src/ribbon_text_bake.mjs
import { chromium } from 'playwright-core'; import fs from 'fs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
await p.goto('http://localhost:4620/staging/run-the-bases/index.html');
await p.evaluate(() => document.fonts.ready);
const out = await p.evaluate(() => [...document.querySelectorAll('text > textPath')].map(tp => {
  const t = tp.parentNode, n = t.getNumberOfChars(), xs = [], ys = [], rs = [];
  for (let i = 0; i < n; i++) { const s = t.getStartPositionOfChar(i); xs.push(s.x.toFixed(2)); ys.push(s.y.toFixed(2)); rs.push(t.getRotationOfChar(i).toFixed(1)); }
  return { href: tp.getAttribute('href'), text: tp.textContent, x: xs.join(' '), y: ys.join(' '), r: rs.join(' ') };
}));
await b.close();
let s = fs.readFileSync('index.html', 'utf8'); let k = 0;
for (const o of out) {
  const re = new RegExp('(<text [^>]*?) text-anchor="middle"><textPath href="' + o.href + '" startOffset="50%">' + o.text + '</textPath></text>');
  if (!re.test(s)) throw new Error('not found ' + o.href);
  s = s.replace(re, `$1 x="${o.x}" y="${o.y}" rotate="${o.r}">${o.text}</text>`); k++;
}
fs.writeFileSync('index.html', s); console.log('baked', k, out.map(o => o.text));
