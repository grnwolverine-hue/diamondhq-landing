import { chromium } from 'playwright-core'; import fs from 'fs';
const pts=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).points;
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage(); p.on('pageerror',e=>console.log('pageerror',e.message));
await p.goto('http://localhost:4610/planner-local.html'); await p.waitForFunction(()=>window.__flight&&window.__trees);
const r=await p.evaluate(a=>{ const T=window.__flight.setPoints(a); const tr=window.__trees; let worst={c:1e9};
  for(let s=0;s<=T;s+=0.05){ const [x,y,z]=window.__flight.pos(s);
    for(const t of tr){ const d=Math.hypot(x-t.x,z-t.z); if(d>20) continue;
      // clearance: how far the camera is outside the cone (positive = clear)
      const hAbove=y-t.top; const coneR = y<t.top ? t.r*(t.top-y)/(t.top-t.base) : 0;
      const c = y>=t.top ? Math.hypot(Math.max(0,d), hAbove) : d-coneR;
      if(c<worst.c) worst={c, s, x, y, z, tree:t}; } }
  return {T, worst, n:tr.length}; }, pts);
console.log(JSON.stringify(r));
await b.close();
