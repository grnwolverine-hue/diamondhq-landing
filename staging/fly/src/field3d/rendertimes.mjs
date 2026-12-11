// node rendertimes.mjs path.json outdir W H times.json
import { chromium } from 'playwright-core'; import fs from 'fs';
const [file,outdir,W,H,tfile]=process.argv.slice(2);
const pts=JSON.parse(fs.readFileSync(file,'utf8')).points, times=JSON.parse(fs.readFileSync(tfile,'utf8'));
fs.rmSync(outdir,{recursive:true,force:true}); fs.mkdirSync(outdir,{recursive:true});
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1200,height:800}}); p.on('pageerror',e=>console.log('pageerror',e.message));
await p.goto('http://localhost:4610/planner-local.html'); await p.waitForFunction(()=>window.__flight,null,{timeout:60000});
await p.evaluate(a=>window.__flight.setPoints(a),pts);
for(let i=0;i<times.length;i++){ const d=await p.evaluate(([s,w,h])=>window.__flight.frame(s,w,h),[times[i],+W,+H]);
  fs.writeFileSync(`${outdir}/f${String(i).padStart(5,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64')); }
await b.close();
