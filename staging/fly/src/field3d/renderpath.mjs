// Render a saved planner path to frames: node renderpath.mjs first-flight.json outdir [width height fps]
import { chromium } from 'playwright-core';
import fs from 'fs';
const [file, outdir, W = 960, H = 540, FPS = 30] = process.argv.slice(2);
const path = JSON.parse(fs.readFileSync(file, 'utf8'));
fs.rmSync(outdir, { recursive: true, force: true }); fs.mkdirSync(outdir, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://localhost:4610/planner-local.html');
await p.waitForFunction(() => window.__flight, null, { timeout: 60000 });
const total = await p.evaluate(pts => window.__flight.setPoints(pts), path.points);
const stops = await p.evaluate(() => window.__flight.stops());
fs.writeFileSync(outdir + '/stops.json', JSON.stringify({ total, stops }, null, 1));
const n = Math.ceil(total * FPS);
for (let f = 0; f <= n; f++) {
  const d = await p.evaluate(([s, w, h]) => window.__flight.frame(s, w, h), [Math.min(total, f / FPS), +W, +H]);
  fs.writeFileSync(`${outdir}/f${String(f).padStart(5, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  if (f % 200 === 0) console.log(f, '/', n);
}
console.log('total', total, stops);
await b.close();
