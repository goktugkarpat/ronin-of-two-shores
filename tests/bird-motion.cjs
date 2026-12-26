'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
require(path.join(root,'tests/play.cjs'));
function load(file,reduced=false){
 const window={matchMedia:()=>({matches:reduced})};
 const src=fs.readFileSync(file,'utf8').replace('window.RainAlive={','window.RainAlive={moveFlocks,sync,drawPigeon,lift,moveGulls,');
 new Function('window',src)(window);return window.RainAlive;
}
function check(file,strict){
 const api=load(file),out={flocks:0,gulls:0,skyFeet:0,hover:0,worstGap:0,deckLoss:0,quietFirstHit:0,repeatBread:0,peck:[]};
 let shadows=0;
 const noop=()=>{};
 const c={save:noop,restore:noop,beginPath:noop,moveTo:noop,lineTo:noop,quadraticCurveTo:noop,stroke:noop,fill:noop,scale:noop,rotate:noop,translate:noop,closePath:noop,ellipse(x,y,w,h){if(w===9&&h===1.7)shadows++}};
 for(let i=0;i<14;i++){
  const s=RainSim.create(i);s.enemies=[];api.tones(s);
  out.gulls+=api.gulls.length;out.flocks+=api.flocks.length;
  for(const flock of api.flocks){
   const a=flock.a,mid=a.home+a.face*50;
   Object.assign(s.p,{x:mid+230,y:a.b.y,vx:0});
   api.event('hit',{x:mid,y:a.b.y});api.moveFlocks(1/60,s);
   if(!flock.up)out.quietFirstHit++;
   s.p.x=mid;s.p.vx=230;api.moveFlocks(1/60,s);
   s.p.vx=0;s.p.x=mid+230;
   let landed=0;
   for(let j=0;j<60*6;j++){
    const before=flock.birds.map(q=>[q.x,q.y,q.air]);
    api.moveFlocks(1/60,s);
    for(const [k,q] of flock.birds.entries()){
     const [x,y,air]=before[k];
     if(q.air===2&&q.y<-30){
      shadows=0;api.drawPigeon(c,q);
      if(shadows){out.skyFeet++;out.worstGap=Math.max(out.worstGap,-q.y)}
      if(q.x===x&&q.y===y)out.hover++;
     }
     if(air===2&&!q.air)landed++;
     assert(Number.isFinite(q.x+q.y));
    }
   }
   assert.equal(landed,flock.birds.length);
  }
 }
 for(const hz of [30,60,120,240]){
  const s=RainSim.create(0);api.tones(s);
  s.p.x=-100;
  const a=api.flocks[0].birds[0];
  Object.assign(a,{peck:1,goal:a.x+30,wait:10});
  for(let j=0;j<hz*.1;j++)api.moveFlocks(1/hz,s);
  out.peck.push(+a.peck.toFixed(6));
 }
 const s=RainSim.create(5);api.tones(s);
 s.p.x=-100;
 for(let j=0;j<60*90;j++){
  api.moveFlocks(1/60,s);
  for(const f of api.flocks)for(const q of f.birds)if(q.x<f.a.b.x||q.x>f.a.b.x+f.a.b.w)out.deckLoss++;
 }
 // Start near a real vendor; wait for the snatch, landing and a second ordinary flight.
 let stolen=0;
 for(let i=0;i<7&&!stolen;i++){
  const g=RainSim.create(i);api.tones(g);g.enemies=[];
  const a=api.acts.find(a=>a.type==='simit');
  if(!a)continue;
  Object.assign(g.p,{x:a.x+170,y:a.b.y,vx:0});
  let thief;
  for(let j=0;j<60*75;j++){
   g.time+=1/60;api.sync(g);
   if(!thief)thief=api.gulls.find(t=>t.simit);
   if(!thief)continue;
   g.p.x=-900;
   if(thief.mode==='stand'){
    stolen++;
    api.lift(thief,g);
    if(thief.simit)out.repeatBread++;
    break;
   }
  }
 }
 assert(stolen>0);
 console.log(path.basename(path.dirname(file)),out);
 if(strict){for(const k of ['skyFeet','hover','deckLoss','quietFirstHit','repeatBread'])assert.equal(out[k],0,k);assert(out.peck.every(p=>p===out.peck[0]))}
}
check(process.argv[2]||path.join(root,'rain/alive.js'),true);
