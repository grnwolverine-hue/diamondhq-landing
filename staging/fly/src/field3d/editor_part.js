
// ================= flight path editor =================
const $ = id => document.getElementById(id);
const deg = r => r*180/Math.PI, rad = d => d*Math.PI/180;
const TARGETS = {
  home:{label:'Home plate', v:V(0,0.5,-0.7)}, first:{label:'First base', v:at2(c1,0.2)}, second:{label:'Second base', v:at2(P2,0.2)},
  third:{label:'Third base', v:at2(c3,0.2)}, mound:{label:'Pitching circle', v:V(0,0,-PITCH)},
  odc3:{label:'On-deck circle (3B side)', v:at2(ODC3,0)}, odc1:{label:'On-deck circle (1B side)', v:at2(ODC1,0)},
  cf:{label:'Centre field fence', v:at2(fencePt(0),4)}, lf:{label:'Left field pole', v:at2(POLE3,10)}, rf:{label:'Right field pole', v:at2(POLE1,10)},
  infield:{label:'Middle of the infield', v:V(0,0,-46)}
};
const HOLD = 0.7;

// ---- today's path, converted from the camera path we built together ----
function todaysPath(){
  const yawPitch=(p,t)=>{const d=t.clone().sub(p).normalize(); return {yaw:+deg(Math.atan2(d.x,d.z)).toFixed(1), pitch:+deg(Math.asin(d.y)).toFixed(1)};};
  const pt=(v,o={})=>({x:+v.x.toFixed(2), z:+v.z.toFixed(2), h:+v.y.toFixed(2), stop:false, look:'blend', ...o});
  const stopPt=(s,secs,o={})=>pt(s.p,{stop:true, secs, arrive:'smooth', look:'custom', ...yawPitch(s.p,s.t), ...o});
  const out=[];
  out.push(pt(V(0,260,620),{look:'custom',...yawPitch(V(0,260,620),V(0,0,-60))}));
  LEGS.forEach((L,i)=>{
    L.via.forEach((v,j)=>{
      const o={};
      if(L.name==='Third base' && j===L.via.length-1) Object.assign(o,{look:'target',target:'third'});
      if(L.name==='Heading home') Object.assign(o,{look:'target',target:'home'});
      out.push(pt(v,o));
    });
    out.push(stopPt(L.to, L.dur, {name:L.name, arrive:L.posEase==='slide'?'slide':'smooth'}));
  });
  return out;
}

// ---- state ----
let points = [];
let sel = -1;
let mode = 'move';               // 'move' | 'add'
let playing = false, tNow = 0;
let pathName = "Today's path";
let undoStack = [];
const snapshot = () => JSON.stringify(points);
function pushUndo(){ undoStack.push(snapshot()); if(undoStack.length>60) undoStack.shift(); }
function undo(){ if(!undoStack.length) return; points=JSON.parse(undoStack.pop()); sel=Math.min(sel,points.length-1); changed(false); }

// ---- path math ----
const easeIO = t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const easeSlide = t=>1-Math.pow(1-t,2.4);
let legs=[], total=0;
function buildLegs(){
  legs=[]; total=0;
  if(points.length<2) return;
  let a=0;
  for(let i=1;i<points.length;i++){
    if(points[i].stop || i===points.length-1){
      const ctrl=points.slice(a,i+1).map(p=>V(p.x,p.h,p.z));
      if(ctrl.length===2) ctrl.splice(1,0,ctrl[0].clone().lerp(ctrl[1],0.5));
      const curve=new THREE.CatmullRomCurve3(ctrl,false,'centripetal');
      const dur=Math.max(0.5, +points[i].secs || 4);
      const padded=points.slice(a,i+1).length===2;
      // pace table: time spent on each bit of path = distance / pace, pace blended between the points
      const paces=points.slice(a,i+1).map(p=>Math.max(0.25,Math.min(3,+p.pace||1)));
      if(padded) paces.splice(1,0,(paces[0]+paces[1])/2);
      const N=240, tt=[0], tau=[0]; let prev=curve.getPoint(0), acc=0;
      for(let k=1;k<=N;k++){ const t=k/N, q=curve.getPoint(t); const seg=q.distanceTo(prev); prev=q;
        const f=t*(paces.length-1), j=Math.min(paces.length-2,Math.floor(f)), w=f-j; const pc=paces[j]+(paces[j+1]-paces[j])*w;
        acc+=seg/pc; tt.push(t); tau.push(acc); }
      for(let k=0;k<=N;k++) tau[k]/=acc||1;
      legs.push({a, b:i, curve, n:ctrl.length, dur, start:total, slide:points[i].arrive==='slide', padded, tt, tau});
      total+=dur+HOLD; a=i;
    }
  }
}
function lookOf(i, tangentAt){ // explicit look direction (yaw,pitch radians) of point i, or null for blend
  const p=points[i]; if(!p) return null;
  if(p.look==='custom') return [rad(+p.yaw||0), rad(+p.pitch||0)];
  if(p.look==='target' && TARGETS[p.target]){ const d=TARGETS[p.target].v.clone().sub(V(p.x,p.h,p.z)).normalize(); return [Math.atan2(d.x,d.z), Math.asin(d.y)]; }
  if(p.look==='ahead' && tangentAt){ const d=tangentAt(i); if(d) return [Math.atan2(d.x,d.z), Math.asin(Math.max(-1,Math.min(1,d.y)))]; }
  return null;
}
function tangentAtPoint(i){
  const L=legs.find(L=>i>=L.a&&i<=L.b) || legs[legs.length-1]; if(!L) return null;
  let k=i-L.a; if(L.padded && k===1) k=2; const t=Math.min(1,Math.max(0,k/(L.n-1)));
  return L.curve.getTangent(Math.min(0.999,Math.max(0.001,t)));
}
function stateAt(sec){
  if(!legs.length){ const p=points[0]||{x:0,h:80,z:150}; return {pos:V(p.x,p.h,p.z), yaw:Math.PI, pitch:-0.3, g:0}; }
  let L=legs[0];
  for(const l of legs){ if(sec>=l.start) L=l; }
  const r=Math.min(1,Math.max(0,(sec-L.start)/L.dur));
  const u=L.slide?easeSlide(r):easeIO(r);
  let lo=0, hi=L.tau.length-1; while(hi-lo>1){ const m=(lo+hi)>>1; if(L.tau[m]<=u) lo=m; else hi=m; }
  const t=L.tt[lo]+(L.tt[hi]-L.tt[lo])*((u-L.tau[lo])/((L.tau[hi]-L.tau[lo])||1));
  const pos=L.curve.getPoint(t);
  // fractional global point index
  let k=t*(L.n-1); if(L.padded) k=k<=1?k*0.5:0.5+(k-1)*0.5; const g=L.a+k;
  // look: blend between nearest explicit looks before and after g
  let iPrev=-1, iNext=-1;
  for(let i=Math.floor(g);i>=0;i--){ if(points[i].look!=='blend'){ iPrev=i; break; } }
  for(let i=Math.ceil(g);i<points.length;i++){ if(points[i].look!=='blend'){ iNext=i; break; } }
  let yaw, pitch;
  const lp = iPrev>=0 ? lookOf(iPrev,tangentAtPoint) : null, ln = iNext>=0 ? lookOf(iNext,tangentAtPoint) : null;
  if(points[Math.round(g)] && points[Math.round(g)].look==='ahead' && Math.abs(g-Math.round(g))<1e-6){ const d=L.curve.getTangent(Math.min(.999,Math.max(.001,t))); yaw=Math.atan2(d.x,d.z); pitch=Math.asin(d.y); }
  else if(lp && ln && iNext!==iPrev){
    let w=(g-iPrev)/(iNext-iPrev); w=easeIO(Math.max(0,Math.min(1,w)));
    let dy=ln[0]-lp[0]; while(dy>Math.PI) dy-=2*Math.PI; while(dy<-Math.PI) dy+=2*Math.PI;
    yaw=lp[0]+dy*w; pitch=lp[1]+(ln[1]-lp[1])*w;
  } else if(lp||ln){ [yaw,pitch]=lp||ln; }
  else { const d=L.curve.getTangent(Math.min(.999,Math.max(.001,t))); yaw=Math.atan2(d.x,d.z); pitch=Math.asin(d.y); }
  // ahead points between explicit ones: treat as tangent
  return {pos, yaw, pitch, g, leg:L};
}
function applyCam(cam, st){
  cam.position.copy(st.pos);
  const d=V(Math.sin(st.yaw)*Math.cos(st.pitch), Math.sin(st.pitch), Math.cos(st.yaw)*Math.cos(st.pitch));
  cam.lookAt(st.pos.clone().add(d));
}

// ---- renderers ----
const mapWrap=$('map'), camWrap=$('cam');
const rMap=new THREE.WebGLRenderer({antialias:true}); rMap.outputColorSpace=THREE.SRGBColorSpace; mapWrap.prepend(rMap.domElement);
const rCam=new THREE.WebGLRenderer({antialias:true}); rCam.outputColorSpace=THREE.SRGBColorSpace; camWrap.prepend(rCam.domElement);
const ov=$('overlay'), og=ov.getContext('2d');
const ortho=new THREE.OrthographicCamera(-1,1,1,-1,1,3000);
const pcam=new THREE.PerspectiveCamera(55,16/9,0.3,6000);
let view={cx:0, cz:-110, s:0.9}; // feet per css px
const dpr=()=>Math.min(2,window.devicePixelRatio||1);
function sizeAll(){
  const mw=mapWrap.clientWidth, mh=mapWrap.clientHeight;
  rMap.setPixelRatio(dpr()); rMap.setSize(mw,mh,false); rMap.domElement.style.width=mw+'px'; rMap.domElement.style.height=mh+'px';
  ov.width=mw*dpr(); ov.height=mh*dpr(); ov.style.width=mw+'px'; ov.style.height=mh+'px';
  // camera view keeps 16:9 but never takes more than ~40% of the screen height, so every control stays in view
  document.documentElement.style.setProperty('--hh', document.querySelector('header').offsetHeight+'px');
  const wide=innerWidth>900; let cw=camWrap.clientWidth, ch=Math.round(cw*9/16);
  if(wide){ const maxH=Math.round(innerHeight*(innerHeight<760?0.34:0.40)); if(ch>maxH){ ch=maxH; cw=Math.round(ch*16/9); } }
  camWrap.style.height=ch+'px';
  rCam.setPixelRatio(dpr()); rCam.setSize(cw,ch,false); rCam.domElement.style.width=cw+'px'; rCam.domElement.style.height=ch+'px';
  pcam.aspect=cw/ch; pcam.updateProjectionMatrix();
  draw();
}
const toScreen=(x,z)=>[(x-view.cx)/view.s+mapWrap.clientWidth/2, (z-view.cz)/view.s+mapWrap.clientHeight/2];
const toWorld=(sx,sy)=>[(sx-mapWrap.clientWidth/2)*view.s+view.cx, (sy-mapWrap.clientHeight/2)*view.s+view.cz];

let drawQueued=false;
function draw(){ if(drawQueued) return; drawQueued=true; requestAnimationFrame(()=>{drawQueued=false; drawNow();}); }
function drawNow(){
  const mw=mapWrap.clientWidth, mh=mapWrap.clientHeight;
  ortho.left=-mw/2*view.s; ortho.right=mw/2*view.s; ortho.top=mh/2*view.s; ortho.bottom=-mh/2*view.s; ortho.updateProjectionMatrix();
  ortho.position.set(view.cx,1200,view.cz); ortho.up.set(0,0,-1); ortho.lookAt(view.cx,0,view.cz);
  const fog=scene.fog; scene.fog=null; rMap.render(scene,ortho); scene.fog=fog;
  const st=stateAt(tNow); applyCam(pcam,st); rCam.render(scene,pcam);
  // overlay
  const k=dpr(); og.setTransform(k,0,0,k,0,0); og.clearRect(0,0,mw,mh);
  og.lineCap='round'; og.lineJoin='round';
  // path, coloured by height
  legs.forEach(L=>{ const N=Math.max(24,L.n*24); let prev=null;
    for(let i=0;i<=N;i++){ const p=L.curve.getPoint(i/N); const s=toScreen(p.x,p.z);
      if(prev){ og.strokeStyle=hcol(p.y); og.lineWidth=3; og.beginPath(); og.moveTo(prev[0],prev[1]); og.lineTo(s[0],s[1]); og.stroke(); }
      prev=s; } });
  // look arrows on points with an explicit look
  points.forEach((p,i)=>{ const lk=lookOf(i,tangentAtPoint); if(!lk||p.look==='ahead') return; const s=toScreen(p.x,p.z);
    const len=26; og.strokeStyle='rgba(255,255,255,.85)'; og.lineWidth=2;
    const ex=s[0]+Math.sin(lk[0])*len, ey=s[1]+Math.cos(lk[0])*len;
    og.beginPath(); og.moveTo(s[0],s[1]); og.lineTo(ex,ey); og.stroke();
    const a=Math.atan2(ey-s[1],ex-s[0]); og.beginPath(); og.moveTo(ex,ey); og.lineTo(ex-8*Math.cos(a-0.45),ey-8*Math.sin(a-0.45)); og.lineTo(ex-8*Math.cos(a+0.45),ey-8*Math.sin(a+0.45)); og.closePath(); og.fillStyle='rgba(255,255,255,.85)'; og.fill(); });
  // points
  let stopN=0;
  points.forEach((p,i)=>{ const s=toScreen(p.x,p.z); const isSel=i===sel;
    og.fillStyle=p.stop?'#ffd400':'#ffffff'; og.strokeStyle=isSel?'#ff3d00':'#111'; og.lineWidth=isSel?3:1.5;
    og.beginPath(); if(p.stop) og.rect(s[0]-7,s[1]-7,14,14); else og.arc(s[0],s[1],5.5,0,Math.PI*2); og.fill(); og.stroke();
    const pc=+p.pace||1, pl = pc!==1 ? ' · ×'+(+pc.toFixed(2)) : '';
    const lab = p.stop ? (++stopN)+' · '+Math.round(p.h)+' ft'+pl : (i===0?'Start · '+Math.round(p.h)+' ft'+pl : (pl? Math.round(p.h)+' ft'+pl : ''));
    if(lab||isSel){ const t=lab||Math.round(p.h)+' ft'; og.font='600 12px system-ui,sans-serif'; const w=og.measureText(t).width+10;
      og.fillStyle='rgba(10,14,20,.78)'; og.fillRect(s[0]+10,s[1]-20,w,18); og.fillStyle='#fff'; og.fillText(t,s[0]+15,s[1]-7); } });
  // camera now
  { const s=toScreen(st.pos.x,st.pos.z); const a=st.yaw; const fov=rad(30);
    og.fillStyle='rgba(255,61,0,.22)'; og.beginPath(); og.moveTo(s[0],s[1]);
    og.lineTo(s[0]+Math.sin(a-fov)*60, s[1]+Math.cos(a-fov)*60); og.lineTo(s[0]+Math.sin(a+fov)*60, s[1]+Math.cos(a+fov)*60); og.closePath(); og.fill();
    og.fillStyle='#ff3d00'; og.beginPath(); og.arc(s[0],s[1],6,0,Math.PI*2); og.fill(); }
  // readouts
  $('time').textContent=fmt(tNow)+' / '+fmt(total);
  $('scrub').max=String(total||0); if(!scrubbing) $('scrub').value=String(tNow);
  $('camread').textContent=`${Math.round(st.pos.y)} ft up · facing ${compass(st.yaw)} · tilt ${Math.round(deg(st.pitch))}°`;
}
const fmt=s=>{s=Math.max(0,s); return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')+'.'+Math.floor((s%1)*10);};
const hcol=h=>{ const t=Math.max(0,Math.min(1,Math.log(1+h)/Math.log(301))); const c1=[79,209,255], c2=[255,201,40], c3=[255,90,60];
  const m=t<.5?[c1,c2,t*2]:[c2,c3,(t-.5)*2]; const c=m[0].map((v,i)=>Math.round(v+(m[1][i]-v)*m[2])); return `rgb(${c})`; };
function compass(yaw){ // yaw 0 = toward home side (+z) ; field directions are more useful than N/E
  const d=V(Math.sin(yaw),0,Math.cos(yaw)); const opts=[['centre field',V(0,0,-1)],['home',V(0,0,1)],['first base side',V(1,0,0)],['third base side',V(-1,0,0)],
    ['right field',V(.7,0,-.7)],['left field',V(-.7,0,-.7)],['the 1B dugout',V(.7,0,.7)],['the 3B dugout',V(-.7,0,.7)]];
  let best=opts[0], bd=-2; for(const o of opts){ const v=d.dot(o[1].normalize()); if(v>bd){bd=v;best=o;} } return best[0]; }

// ---- inspector ----
function renderInspector(){
  const box=$('insp');
  if(sel<0||!points[sel]){ box.hidden=true; $('hint').hidden=false; return; }
  box.hidden=false; $('hint').hidden=true;
  const p=points[sel], stops=points.filter(q=>q.stop).length;
  $('ititle').textContent = sel===0 ? 'Start point' : p.stop ? 'Stop '+(points.slice(0,sel+1).filter(q=>q.stop).length)+(p.name?' · '+p.name:'') : 'Point '+(sel+1);
  $('ih').value=String(p.h); $('ihn').value=String(p.h);
  $('istop').checked=!!p.stop; $('istop').disabled=sel===0;
  $('iname').value=p.name||''; $('stopbits').hidden=!p.stop;
  $('isecs').value=String(p.secs||4); $('iarrive').value=p.arrive||'smooth';
  { const pc=+p.pace||1; $('ipace').value=String(pc); $('ipacen').textContent = pc===1?'normal':(pc<1?'×'+pc.toFixed(2)+' slower':'×'+pc.toFixed(2)+' faster'); }
  $('ilook').value=p.look||'blend';
  $('itarget').value=p.target||'home'; $('itarget').hidden=p.look!=='target';
  $('customs').hidden=p.look!=='custom';
  $('iyaw').value=String(p.yaw||0); $('iyawn').textContent=Math.round(p.yaw||0)+'°';
  $('ipitch').value=String(p.pitch||0); $('ipitchn').textContent=Math.round(p.pitch||0)+'°';
  $('lookhelp').textContent={blend:'Turns smoothly from the last set direction to the next one.',ahead:'Faces the way it is flying.',target:'Keeps its eye on a spot on the field.',custom:'Set the direction yourself. Drag the white arrow on the map, or use the sliders.'}[p.look||'blend'];
}
function edit(fn, undoable=true){ if(sel<0) return; if(undoable) pushUndo(); fn(points[sel]); changed(); }
$('ih').addEventListener('input',e=>edit(p=>{p.h=+e.target.value; $('ihn').value=e.target.value;}, false));
$('ih').addEventListener('change',()=>{pushUndo();});
$('ihn').addEventListener('change',e=>edit(p=>{p.h=Math.max(1,Math.min(800,+e.target.value||1));}));
$('istop').addEventListener('change',e=>edit(p=>{p.stop=e.target.checked; if(p.stop){p.secs=p.secs||4; p.arrive=p.arrive||'smooth';}}));
$('iname').addEventListener('change',e=>edit(p=>{p.name=e.target.value.trim();}));
$('isecs').addEventListener('change',e=>edit(p=>{p.secs=Math.max(0.5,Math.min(30,+e.target.value||4));}));
$('iarrive').addEventListener('change',e=>edit(p=>{p.arrive=e.target.value;}));
$('ipace').addEventListener('input',e=>edit(p=>{ const v=+e.target.value; if(Math.abs(v-1)<0.04) delete p.pace; else p.pace=v; },false));
$('ipace').addEventListener('change',()=>pushUndo());
$('ipace').addEventListener('dblclick',()=>edit(p=>{ delete p.pace; }));
$('ilook').addEventListener('change',e=>edit(p=>{ const was=p.look; p.look=e.target.value;
  if(p.look==='custom' && was!=='custom'){ const st=stateAt(stopTime(sel)); p.yaw=+deg(st.yaw).toFixed(1); p.pitch=+deg(st.pitch).toFixed(1); }
  if(p.look==='target' && !p.target) p.target='home'; }));
$('itarget').addEventListener('change',e=>edit(p=>{p.target=e.target.value;}));
$('iyaw').addEventListener('input',e=>edit(p=>{p.yaw=+e.target.value;},false));
$('ipitch').addEventListener('input',e=>edit(p=>{p.pitch=+e.target.value;},false));
$('iyaw').addEventListener('change',()=>pushUndo()); $('ipitch').addEventListener('change',()=>pushUndo());
$('idel').addEventListener('click',()=>{ if(sel<0||points.length<=2) return; pushUndo(); points.splice(sel,1); sel=Math.min(sel,points.length-1); changed(); });
$('iview').addEventListener('click',()=>{ if(sel<0) return; tNow=stopTime(sel); playing=false; $('play').textContent='Play'; draw(); });

// time at which the camera is at point i (end of its leg for stops, interpolated otherwise)
function stopTime(i){
  for(const L of legs){ if(i===L.b) return L.start+L.dur; if(i>=L.a&&i<L.b){
    let lo=L.start, hi=L.start+L.dur; for(let k=0;k<30;k++){ const mid=(lo+hi)/2; if(stateAt(mid).g<i) lo=mid; else hi=mid; } return (lo+hi)/2; } }
  return 0;
}

function changed(save=true){
  buildLegs(); tNow=Math.min(tNow,total); renderInspector(); renderStops(); draw();
  if(save){ try{ localStorage.setItem('dhq-flight-draft',JSON.stringify({name:pathName,points})); }catch(e){} setSaved(false); }
}
function renderStops(){
  const list=$('stoplist'); let n=0;
  list.innerHTML = legs.map(L=>{ const p=points[L.b]; n++; return `<button class="chip" data-i="${L.b}">${n}. ${esc(p.name||('Stop '+n))} <span>${(+p.secs||4)}s${p.arrive==='slide'?' · slide':''}</span></button>`; }).join('');
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
$('stoplist').addEventListener('click',e=>{ const b=e.target.closest('.chip'); if(!b) return; sel=+b.dataset.i; tNow=stopTime(sel); playing=false; $('play').textContent='Play'; renderInspector(); draw(); });

// ---- map interaction ----
let drag=null; const pointers=new Map(); let pinch=null;
function hitPoint(sx,sy){ let best=-1, bd=14; points.forEach((p,i)=>{ const s=toScreen(p.x,p.z); const d=Math.hypot(s[0]-sx,s[1]-sy); if(d<bd){bd=d;best=i;} }); return best; }
function hitArrow(sx,sy){ if(sel<0) return false; const p=points[sel]; if(p.look!=='custom') return false; const s=toScreen(p.x,p.z); const lk=lookOf(sel);
  const ex=s[0]+Math.sin(lk[0])*26, ey=s[1]+Math.cos(lk[0])*26; return Math.hypot(ex-sx,ey-sy)<14; }
function hitSegment(sx,sy){ // returns index to insert before
  let best=-1, bd=12;
  legs.forEach(L=>{ const N=L.n*16; for(let i=0;i<N;i++){ const p=L.curve.getPoint(i/N), q=L.curve.getPoint((i+1)/N); const a=toScreen(p.x,p.z), b=toScreen(q.x,q.z);
    const t=Math.max(0,Math.min(1,((sx-a[0])*(b[0]-a[0])+(sy-a[1])*(b[1]-a[1]))/((b[0]-a[0])**2+(b[1]-a[1])**2||1)));
    const d=Math.hypot(sx-(a[0]+t*(b[0]-a[0])), sy-(a[1]+t*(b[1]-a[1])));
    if(d<bd){ bd=d; let k=(i+0.5)/N*(L.n-1); if(L.padded) k=k<=1?k*0.5:0.5+(k-1)*0.5; best=L.a+Math.floor(k)+1; } } });
  return best;
}
ov.addEventListener('pointerdown',e=>{
  ov.setPointerCapture(e.pointerId); pointers.set(e.pointerId,[e.offsetX,e.offsetY]);
  if(pointers.size===2){ const [a,b]=[...pointers.values()]; pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]), s:view.s}; drag=null; return; }
  const sx=e.offsetX, sy=e.offsetY;
  if(hitArrow(sx,sy)){ pushUndo(); drag={kind:'arrow'}; return; }
  const h=hitPoint(sx,sy);
  if(h>=0){ sel=h; pushUndo(); drag={kind:'point', moved:false}; renderInspector(); draw(); return; }
  if(mode==='add'){ const [x,z]=toWorld(sx,sy); pushUndo();
    const ins=hitSegment(sx,sy);
    const ref=points[ins>0?ins-1:points.length-1]||{h:6};
    const np={x:+x.toFixed(2), z:+z.toFixed(2), h:ref.h, stop:false, look:'blend'};
    if(ins>0){ points.splice(ins,0,np); sel=ins; } else { np.stop=true; np.secs=4; np.arrive='smooth'; points.push(np); sel=points.length-1; }
    changed(); drag={kind:'point', moved:true}; return; }
  drag={kind:'pan', sx, sy, cx:view.cx, cz:view.cz, moved:false};
});
ov.addEventListener('pointermove',e=>{
  if(pointers.has(e.pointerId)) pointers.set(e.pointerId,[e.offsetX,e.offsetY]);
  if(pinch && pointers.size===2){ const [a,b]=[...pointers.values()]; const d=Math.hypot(a[0]-b[0],a[1]-b[1]); view.s=Math.max(0.08,Math.min(4,pinch.s*pinch.d/d)); draw(); return; }
  if(!drag) { ov.style.cursor = hitPoint(e.offsetX,e.offsetY)>=0||hitArrow(e.offsetX,e.offsetY) ? 'grab' : (mode==='add'?'crosshair':'default'); return; }
  if(drag.kind==='point' && sel>=0){ const [x,z]=toWorld(e.offsetX,e.offsetY); points[sel].x=+x.toFixed(2); points[sel].z=+z.toFixed(2); drag.moved=true; buildLegs(); draw(); }
  else if(drag.kind==='arrow'){ const p=points[sel]; const s=toScreen(p.x,p.z); p.yaw=+deg(Math.atan2(e.offsetX-s[0], e.offsetY-s[1])).toFixed(1); renderInspector(); draw(); }
  else if(drag.kind==='pan'){ view.cx=drag.cx-(e.offsetX-drag.sx)*view.s; view.cz=drag.cz-(e.offsetY-drag.sy)*view.s; drag.moved=true; draw(); }
});
function endPointer(e){
  pointers.delete(e.pointerId); if(pointers.size<2) pinch=null;
  if(!drag) return;
  if(drag.kind==='point'){ if(!drag.moved) undoStack.pop(); else changed(); }
  if(drag.kind==='arrow') changed();
  if(drag.kind==='pan' && !drag.moved && mode==='move'){ sel=-1; renderInspector(); draw(); }
  drag=null;
}
ov.addEventListener('pointerup',endPointer); ov.addEventListener('pointercancel',endPointer);
ov.addEventListener('wheel',e=>{ e.preventDefault(); const [wx,wz]=toWorld(e.offsetX,e.offsetY); const f=Math.exp(e.deltaY*0.0015);
  view.s=Math.max(0.08,Math.min(4,view.s*f)); const [nx,nz]=toWorld(e.offsetX,e.offsetY); view.cx+=wx-nx; view.cz+=wz-nz; draw(); },{passive:false});
$('zin').addEventListener('click',()=>{view.s=Math.max(0.08,view.s/1.4); draw();});
$('zout').addEventListener('click',()=>{view.s=Math.min(4,view.s*1.4); draw();});
$('zfit').addEventListener('click',()=>fitView(true));
function fitView(all){
  const pts = all && points.length ? points : [{x:-110,z:-140},{x:110,z:45}];
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity; pts.forEach(p=>{x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z);});
  if(all){ x0=Math.min(x0,-300); x1=Math.max(x1,300); z0=Math.min(z0,-320); }
  view.cx=(x0+x1)/2; view.cz=(z0+z1)/2; view.s=Math.max((x1-x0)/(mapWrap.clientWidth-40),(z1-z0)/(mapWrap.clientHeight-40)); draw();
}
function setMode(m){ mode=m; $('madd').setAttribute('aria-pressed',String(m==='add')); $('mmove').setAttribute('aria-pressed',String(m==='move')); $('modehint').textContent = m==='add' ? 'Tap the map to add a stop at the end, or tap on the line to add a point in between.' : 'Drag points to move them. Drag the map to pan; scroll or pinch to zoom.'; }
$('madd').addEventListener('click',()=>setMode('add')); $('mmove').addEventListener('click',()=>setMode('move'));
$('undo').addEventListener('click',undo);
document.addEventListener('keydown',e=>{ if((e.ctrlKey||e.metaKey)&&e.key==='z'){ e.preventDefault(); undo(); }
  if((e.key==='Delete'||e.key==='Backspace') && sel>=0 && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){ $('idel').click(); }
  if(e.key===' ' && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)){ e.preventDefault(); $('play').click(); } });

// ---- playback ----
let scrubbing=false, lastTs=0;
$('play').addEventListener('click',()=>{ if(!total) return; playing=!playing; if(playing && tNow>=total-0.01) tNow=0; $('play').textContent=playing?'Pause':'Play'; lastTs=performance.now(); if(playing) requestAnimationFrame(tick); });
function tick(ts){ if(!playing) return; tNow+=(ts-lastTs)/1000; lastTs=ts; if(tNow>=total){ tNow=total; playing=false; $('play').textContent='Play'; } drawNow(); if(playing) requestAnimationFrame(tick); }
$('scrub').addEventListener('input',e=>{ scrubbing=true; tNow=+e.target.value; draw(); });
$('scrub').addEventListener('change',()=>{ scrubbing=false; });
$('prevstop').addEventListener('click',()=>{ const ends=[0,...legs.map(L=>L.start+L.dur)]; const t=[...ends].reverse().find(x=>x<tNow-0.05); tNow=t??0; draw(); });
$('nextstop').addEventListener('click',()=>{ const ends=legs.map(L=>L.start+L.dur); const t=ends.find(x=>x>tNow+0.05); tNow=t??total; draw(); });

// ---- saving: the artifact's database (so Claude can read it), with a local draft as backup ----
let db=null; const savedEl=$('saved');
function setSaved(ok,msg){ savedEl.textContent = msg || (ok?'Saved':'Not saved yet'); savedEl.dataset.ok=String(!!ok); }
const slugOf=n=>n.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'path';
async function refreshList(){
  if(!db) return;
  try{ const snap=await db.collection('paths').get(); const sel_=$('loadsel'); const cur=sel_.value;
    const items=snap.docs.map(d=>({id:d.id, ...d.data()})).sort((a,b)=>(b.updated||'').localeCompare(a.updated||''));
    sel_.innerHTML='<option value="">Open a saved path…</option>'+items.map(it=>`<option value="${esc(it.id)}">${esc(it.name||it.id)}</option>`).join('');
    sel_.value=cur; window.__saved=items;
  }catch(e){ setSaved(false,'Could not load saved paths'); }
}
$('save').addEventListener('click',async()=>{
  pathName=$('pname').value.trim()||"Today's path";
  const doc={name:pathName, points, updated:new Date().toISOString(), seconds:+total.toFixed(1), units:'feet; x toward first-base side, z toward home (centre field is -z), h height'};
  try{ localStorage.setItem('dhq-flight-draft',JSON.stringify({name:pathName,points})); }catch(e){}
  if(!db){ setSaved(false,'Saved on this device only'); return; }
  try{ setSaved(false,'Saving…'); await db.doc('paths/'+slugOf(pathName)).set(doc); setSaved(true,'Saved as “'+pathName+'”'); refreshList(); }
  catch(e){ setSaved(false,'Save failed: '+(e&&e.message||'try again')); }
});
// re-read the saved list whenever the menu is opened, so paths saved elsewhere (or by Claude) show up without a reload
$('loadsel').addEventListener('pointerdown',()=>refreshList()); $('loadsel').addEventListener('focus',()=>refreshList());
$('loadsel').addEventListener('change',e=>{ const it=(window.__saved||[]).find(x=>x.id===e.target.value); if(!it) return;
  pushUndo(); points=JSON.parse(JSON.stringify(it.points||[])); pathName=it.name||it.id; $('pname').value=pathName; sel=-1; tNow=0; changed(false); setSaved(true,'Opened “'+pathName+'”'); fitView(true); });
$('reset').addEventListener('click',()=>{ pushUndo(); points=todaysPath(); pathName="Today's path"; $('pname').value=pathName; sel=-1; tNow=0; changed(); fitView(true); });
$('copy').addEventListener('click',async()=>{ try{ await navigator.clipboard.writeText(JSON.stringify({name:pathName,points},null,1)); $('copy').textContent='Copied'; setTimeout(()=>$('copy').textContent='Copy as text',1500);}catch(e){ $('copy').textContent='Copy blocked'; } });


// ---- render hook (used to make video files from a saved path) ----
let rOut=null;
window.__flight={
  setPoints(arr){ points=JSON.parse(JSON.stringify(arr)); buildLegs(); return total; },
  total:()=>total,
  pos(sec){ const st=stateAt(sec); return [st.pos.x,st.pos.y,st.pos.z]; },
  stops:()=>legs.map(L=>({name:points[L.b].name||'', at:L.start+L.dur})),
  frame(sec,w,h){ if(!rOut){ rOut=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}); rOut.outputColorSpace=THREE.SRGBColorSpace; rOut.setPixelRatio(1); }
    rOut.setSize(w,h,false); const c=new THREE.PerspectiveCamera(55,w/h,0.3,6000); applyCam(c,stateAt(sec)); rOut.render(scene,c); return rOut.domElement.toDataURL('image/jpeg',0.92); }
};

// ---- start ----
(function init(){
  let draft=null; try{ draft=JSON.parse(localStorage.getItem('dhq-flight-draft')||'null'); }catch(e){}
  if(draft && Array.isArray(draft.points) && draft.points.length>1){ points=draft.points; pathName=draft.name||pathName; }
  else points=todaysPath();
  $('pname').value=pathName;
  TARGETS && ($('itarget').innerHTML=Object.entries(TARGETS).map(([k,v])=>`<option value="${k}">${v.label}</option>`).join(''));
  setMode('move'); buildLegs(); renderStops(); renderInspector();
  new ResizeObserver(sizeAll).observe(mapWrap); addEventListener('resize',sizeAll);
  sizeAll(); fitView(false); tNow=0; draw();
  setSaved(false, draft ? 'Draft restored from this device' : 'Not saved yet');
  if(window.claude && claude.use){ claude.use('db').then(d=>{ db=d; if(db){ refreshList(); } }).catch(()=>{}); }
})();
