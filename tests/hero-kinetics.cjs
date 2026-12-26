'use strict';
// Exercise the game controller and the private motion rig together. Observe
// the final brush samples without exporting any of the drawing internals.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {game,d,metrics}=require('./hero-grips.cjs');
const source=fs.readFileSync(path.join(__dirname,'../rain/hero.js'),'utf8')
  .replace('observe({face,spin,','observe({b,s,blade,face,spin,')
  // The transform-only harness has no paint stack. Start each draw opaque.
  .replace('function draw(ctx,p,time,extra,observe) {','$&ctx.globalAlpha=1;')
  .replace('soften(paintX);','window.tipStudy={paintX,paintY,widthX,widthY};soften(paintX);');
new Function('window','Image','Path2D',source)(global,Image,Path2D);
const hero=global.Ronin;
const count={frames:0,links:0,brush:0,catch:0,anchor:0,brace:0,land:0};
const peak={};
function worst(key,value){
  assert(Number.isFinite(value),key);
  peak[key]=Math.max(peak[key]||0,value);
}
const modes=['walk','sprint','jump','combo','charge','launcher','air','juggle','bow','hurt','knockout'];
for(const hz of [30,60,90,120,165,240])for(const direction of [-1,1])for(const mode of modes){
 const s=game(3,direction),p=s.p;p.x-=315*direction;
 if(mode==='juggle'){
   const enemy=RainSim.enlist(s,{kind:'guard',x:p.x+108*direction,y:p.y,surface:p.surface,
      awake:true,elite:false,patrol:false,doze:false,guardUntil:6},1);
   s.enemies=[Object.assign(enemy,{face:-direction,hp:6,cooldown:3})];
 }
 let last,tipStart,tipTrail;
 const length=['combo','charge'].includes(mode)?2.42:mode==='air'?1.86:1.46;
 for(let i=0;i<length*hz;i++){
   const t=i/hz,key=(...times)=>times.some(v=>i===Math.round(v*hz));
   if((mode==='hurt'||mode==='knockout')&&key(.35)){
     p.hp=mode==='hurt'?4:1;p.invulnerable=0;RainSim.hurt(s,-direction);
   }
   const input={
     combo:{attack:key(.24,.46,.76,1.38,1.6,1.86)},
     charge:{attack:t>.16&&t<1.87},
     launcher:{attack:key(.26),up:true},
     juggle:{up:t<.49,attack:[.36,.72,.98,1.22].some(z=>t>=z&&t<z+.05)},
     walk:{move:t>.1&&t<1.2?.36*direction:0},
     sprint:{move:t>.12&&t<1?direction:0},
     jump:{move:t<1.2?.74*direction:0,jump:key(.24),jumpHeld:t<.6},
     air:{move:t<1.35?.68*direction:0,jump:key(.23,.81),jumpHeld:t<1.53,attack:key(.54,1.07),down:t>.98&&t<1.31},
     bow:{bow:t>.18&&t<.7,aim:direction===1?-.48:Math.PI+.48,attack:key(.825)},
     hurt:{move:t<.23?direction:0,attack:key(.255,.86)},
     knockout:{bow:t>.18&&t<.43,aim:direction===1?.35:Math.PI-.35}
   }[mode];
   global.tipStudy=null;
   const frame=metrics(hero,s,hz,input),{q}=frame,{b,blade,spin,face}=q;
   count.frames++;
   for(const arm of [q.near,q.far]){
     worst('upper',d(arm.shoulder,arm.elbow));
     worst('lower',d(arm.elbow,arm.wrist));
   }
   const at=mode+' '+hz+' Hz '+i+' '+p.action+' '+p.progress;
   if(last&&frame.a==='attack'&&last.a==='attack'&&p.swingId!==last.id){
     count.links++;
     if(hz>=120){
       worst('link',Math.max(d(frame.near,last.near),d(frame.far,last.far)));
       worst('shoulder',d(q.near.shoulder,last.shoulder));
     }
   }
   if(last?.a==='bow'&&frame.a==='attack'){
     count.catch++;
     if(hz>=120)worst('catch',Math.max(d(frame.near,last.near),d(frame.far,last.far)));
   }
   if(hz>=120&&mode==='juggle'&&p.stroke?.type==='air3'&&frame.u<.15){
     worst('climb',d(frame.near,last.near));
   }
   if(frame.a==='attack'&&blade.out>.01){
     worst('guard',d(q.near.palm,blade.grip));
     const trail=q.s.slashes.at(-1);
     if(trail?.path.length){
       if(tipTrail===trail)assert.equal(d(tipStart,trail.path[0]),0,at);
       else {tipStart={...trail.path[0]};tipTrail=trail}
       assert(trail.path.length<160,at);
     }
   }else if(frame.a!=='attack')assert.equal(q.s.slashes.length,0,at);
   if(global.tipStudy){
     count.brush++;
     const {paintX,paintY,widthX,widthY}=global.tipStudy;
     assert([paintX,paintY,widthX,widthY].every(a=>a.every(Number.isFinite)),at);
     assert.equal(Math.hypot(widthX.at(-1),widthY.at(-1)),0,at);
     // Compose the katana transform in the same order as a real canvas.
     const a=blade.angle,r=spin*2*Math.PI,axis=(9+86*blade.out*blade.projection)*(blade.yaw?blade.aspect:1);
     const camber=-8*blade.out**2;
     const x=blade.grip.x+Math.cos(a)*axis-Math.sin(a)*camber;
     const y=blade.grip.y+Math.sin(a)*axis+Math.cos(a)*camber+85;
     worst('point',Math.hypot(paintX.at(-1)-x*Math.cos(r)+y*Math.sin(r),paintY.at(-1)-x*Math.sin(r)-y*Math.cos(r)+85));
   }
   if(frame.a==='bow'&&b.bow.u>.259&&!b.bow.free){
     const z=b.bow;
     const x=(z.fx+(z.nock+69)*z.c-z.notch*z.s)*face;
     const y=z.fy+(z.nock+69)*z.s+z.notch*z.c;
     worst('arrow',Math.hypot(x-63*Math.cos(p.aim),y+114-63*Math.sin(p.aim)));
     count.anchor++;
   }
   if(frame.a==='dead'&&p.progress>.75){
     worst('brace',d(q.near.palm,{x:56,y:-7}));count.brace++;
   }
   if((mode==='walk'||mode==='sprint')&&t>.46&&t<.96){
     worst(mode,b.lead.lift);
     if(b.lead.lift<.01&&last?.lift<.01)worst('slip',Math.abs(p.x+b.lead.x*face-last.sole));
   }
   if(last&&mode==='jump'&&p.ground&&!last.ground)count.land++;
   last={...frame,id:p.swingId,shoulder:{...q.near.shoulder},lift:b.lead.lift,sole:p.x+b.lead.x*face};
 }
}
// Cut while moving from the Crane's roof down to the Basilisk's street.
// The deck's 895 pixel change in local height must never enter the stroke.
for(const rate of [30,60,120,165,240]){
 let s=game(9,1);const p=s.p,{origin,arrival,floor}=s.level.link,edge=origin-1064;
 const x=edge-228,roof=s.level.platforms.find(r=>x>=r.x&&x<r.x+r.w&&!r.thin);
 Object.assign(s,{cleared:true,clearedAt:s.time,lockX:null});
 Object.assign(p,{x,y:floor,surface:roof,ground:true,safe:{x,y:floor,surface:roof}});
 let tapped=false,checked=false;
 for(let i=0;i<rate;i++){
   const attack=p.x>=edge-46&&!tapped;
   tapped||=attack;
   global.tipStudy=null;
   const {q}=metrics(hero,s,rate,{move:1,attack});
   if(p.x<edge||!global.tipStudy)continue;
   const tail=global.tipStudy.paintY[0];
   const prev=q.s.slashes.at(-1).prev;
   const cloth=Array.from(q.s.silk.face.y);
   s=RainSim.cross(s);
   global.tipStudy=null;
   const again=metrics(hero,s,rate,{move:1});
   assert.equal(p.y+p.travelOriginY,floor);
   assert.equal(p.y,arrival);
   assert(Math.abs(prev.y-again.q.s.slashes.at(-1).prev.y)<40,'Blade left its district.');
   assert(Math.abs(global.tipStudy.paintY[0]-tail)<16,'The end of the brush jumped.');
   assert(again.q.s.silk.face.y.every((y,j)=>Math.abs(y-cloth[j])<70),'Cape changed altitude.');
   checked=true;break;
 }
 assert(checked,'Failed to reach next street with the blade out.');
}
assert(count.links>=48&&count.brush>=2400&&count.catch>=12);
assert(count.anchor>350&&count.brace>350&&count.land===12);
assert(peak.upper<30&&peak.lower<26,'An arm stretched beyond its painted sleeve.');
assert(peak.walk<19&&peak.sprint>30&&peak.slip<.1,'Walk, flight or foot plant regressed.');
assert(peak.link<6&&peak.shoulder<3,'A chained cut skipped its transfer of weight.');
assert(peak.climb<23,'An aerial cut skipped its overhead wind-up.');
assert(peak.catch<4,'The string hand jumped directly to the hilt.');
assert(peak.point<1e-5&&peak.guard<1e-5,'The trail or hand left the sword.');
assert(peak.arrow<1e-5,'A nocked arrow misses its point of release.');
assert(peak.brace<.1,'The supporting hand drifted after the fall.');
console.log('Verified',count.frames,'poses,',count.brush,'blade trails,',count.links,
  'cut transitions and',count.catch,'bow cancels in both directions at 30–240 Hz.');
