'use strict';
// node tests/first-paint.cjs [alternate boss1.js]
// Draw hazard layers in the very same tick in which each live script adds one.
// This checks actual coordinates before and after flight begins. No browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../rain');
const target=process.argv[2]||path.resolve(root,'boss1.js');
global.window=global;
require(path.resolve(root,'levels.js'));require(path.resolve(root,'sim.js'));
let label='',frames=0,gradients=0;
function numbers(method,args){
 for(const v of args)if(typeof v!=='number'||!Number.isFinite(v))
   throw Error(label+' '+method+'('+args.map(String).join(',')+')');
}
function canvas(){
 const sheet={width:256,height:256};
 const ctx={canvas:sheet,globalAlpha:1};
 const grad={addColorStop(value){numbers('stop',[value])}};
 for(const method of ['translate','scale','rotate','transform','setTransform','lineTo','moveTo','quadraticCurveTo','bezierCurveTo',
 'fillRect','strokeRect','clearRect','rect','arc','ellipse','drawImage','createLinearGradient','createRadialGradient']){
   ctx[method]=(...args)=>{
     if(method==='drawImage')args.shift();
     if(typeof args.at(-1)==='boolean')args.pop();
     numbers(method,args);
     if(method==='createRadialGradient')gradients++;
     return grad;
   };
 }
 const proxy=new Proxy(ctx,{get(o,k){return o[k]??noop}});
 sheet.getContext=()=>proxy;
 return sheet;
}
function noop(){}
const doc={createElement:canvas},screen=canvas().getContext();
class Picture{naturalWidth=512;naturalHeight=512;width=512;height=512;set src(_){this.onload?.()}}
class Shape{moveTo(){}lineTo(){}arc(){}rect(){}closePath(){}}
const city=fs.readFileSync(path.resolve(root,'city.js'),'utf8');
const light=city.slice(city.indexOf('const lights=new Map()'),city.indexOf('const cameraDepth='));
window.RainCity=new Function('document',light+';return {glow}')(doc);
new Function('window','document','Image','Path2D',fs.readFileSync(target,'utf8'))(window,doc,Picture,Shape);
const layer=RainBoss.layers.at(-1);
const {create,update,wound}=RainSim,{own}=RainBoss1;
const counts={},starts={},delayed={};
function run(index,kind,hz,name,phase){
 const s=create(index,{},noop),e=s.enemies.find(o=>o.boss),d=e.surface,p=s.p;
 s.enemies=[e];Object.assign(p,{x:d.x+195,y:d.y,hp:99,maxHp:99,surface:d,ground:true,vx:0,vy:0,safe:{x:d.x+195,y:d.y,surface:d}});
 const seen=new WeakSet(),active=new WeakSet();
 function step(keys={}){
   update(s,keys,1/hz);
   const b=s.b1;if(!b)return;
   const fresh=b.haz.filter(h=>!seen.has(h)),live=b.haz.filter(h=>!active.has(h)&&s.time>=h.at);
   if(fresh.length||live.length||Math.round(s.time*hz)%Math.ceil(hz/6)===0){
     label=kind+' '+name+' '+hz+'Hz t='+s.time+' new='+fresh.map(h=>h.type)+' live='+live.map(h=>h.type);
     layer.back(screen,s,d.x,s.time);layer.front(screen,s,d.x,s.time);frames++;
   }
   for(const h of fresh){
     seen.add(h);counts[h.type]=(counts[h.type]||0)+1;
     if(h.type==='shell'){
       assert.equal(h.x,h.x0,label);assert.equal(h.y,h.y0,label);
       const group=h.coal?'coal':'mortar';
       if(h.at>s.time)delayed[group]=(delayed[group]||0)+1;
       else starts[group]=(starts[group]||0)+1;
     }
     if(h.type==='hand'){
       assert.equal(h.a,-h.dir*.98,label);
       if(h.at>s.time)delayed.hand=(delayed.hand||0)+1;
       else starts.hand=(starts.hand||0)+1;
     }
   }
   for(const h of live)active.add(h);
   for(const h of b.haz)if(h.type==='shell'&&!h.back&&s.time>=h.at&&s.time-h.at<h.fly){
     const u=(s.time-h.at)/h.fly;
     assert.equal(h.x,h.x0+(h.x1-h.x0)*u,label);
     assert.equal(h.y,h.y0+(b.y-10-h.y0)*u-h.h*4*u*(1-u),label);
   }
 }
 for(let n=0;n<5*hz&&(!s.b1||s.b1.intro);n++)step();
 assert.ok(s.b1&&!s.b1.intro,kind+' entrance');
 for(let q=2;q<=phase;q++){
   wound(s,e,9999,1,1,'cargo');assert.equal(e.phase,q);
   for(let n=0;n<12*hz&&s.b1.turning;n++){p.invulnerable=1;step()}
   assert.ok(!s.b1.turning);p.invulnerable=0;
 }
 for(let i=0;i<10*hz;i++)step();
}
for(const hz of [60,120,240])for(const [index,kind] of [[8,'janissary'],[6,'ferryman'],[3,'collector']]){
 const o=own[kind],{order,pick,patience}=o;
 for(let phase=1;phase<=3;phase++)for(const name of new Set(order[phase-1])){
   Object.assign(o,{order:[[name],[name],[name]],pick:()=>name,patience:1e9});
   try{run(index,kind,hz,name,phase)}finally{Object.assign(o,{order,pick,patience})}
 }
}
for(const name of Object.keys(RainBoss1.hazards))assert.ok(counts[name],'unexercised '+name);
for(const name of ['mortar','coal','hand'])assert.ok(starts[name],name+' did not render at birth');
assert.ok(delayed.hand&&delayed.coal&&gradients>0);
console.log({frames,gradients,counts,starts,delayed});
