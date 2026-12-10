// Render stills (and optionally the full camera path) of field.html with headless Chrome.
// Usage: node render.mjs stills | node render.mjs video
import { chromium } from 'playwright-core';
import fs from 'fs';
const mode = process.argv[2] || 'stills';
const W = 960, H = 540, FPS = 30;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text()); });
page.on('pageerror', e => console.log('pageerror:', e.message));
await page.goto('http://localhost:4610/field.html');
await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
const grab = async (file) => {
  const data = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.92));
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
};
fs.mkdirSync('out', { recursive: true });
if (mode === 'stills') {
  await page.evaluate(() => window.renderPlan()); await grab('out/plan.jpg');
  const total = await page.evaluate(() => window.TOTAL);
  const names = await page.evaluate(() => window.LEGNAMES);
  // stop frames: end of each leg's hold
  const durs = await page.evaluate(() => window.LEGDURS), HOLD = 0.7; let t = 0;
  for (let i = 0; i < durs.length; i++) { t += durs[i] + HOLD; await page.evaluate(s => window.renderAt(s), t - 0.05); await grab(`out/stop${i}.jpg`); }
  console.log('total', total, names);
} else {
  fs.mkdirSync('out/frames', { recursive: true });
  const total = await page.evaluate(() => window.TOTAL);
  const n = Math.ceil(total * FPS);
  for (let f = 0; f < n; f++) {
    await page.evaluate(s => window.renderAt(s), f / FPS);
    await grab(`out/frames/f${String(f).padStart(5, '0')}.jpg`);
    if (f % 100 === 0) console.log(f, '/', n);
  }
}
await browser.close();
