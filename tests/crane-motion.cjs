'use strict';
// Compare the actual step and draw functions with no browser or audio.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
global.window=global;
const root=path.resolve(__dirname,'../rain');
require(path.resolve(root,'levels.js'));
require(path.resolve(root,'sim.js'));
const list=[];
for(let i=0;i<14;i++){
  const s=RainSim.create(i,{},()=>{}),e=s.enemies.filter(e=>e.boss);
  for(const b of e)list.push([i,b.kind]);
}
assert.deepEqual(list,[[3,'collector'],[6,'ferryman'],[8,'janissary'],[9,'cranequeen'],[10,'basilisk'],[13,'emperor']]);
console.log('Boss slots over 14 streets:',JSON.stringify(list));
function probe(file){
 const src=fs.readFileSync(file,'utf8');
 const part=(a,b)=>{const i=src.indexOf('  function '+a+'('),j=src.indexOf('  const '+b+'=',i);assert.ok(i>=0&&j>i);return src.slice(i,j)};
 const noop=()=>{},c={save:noop,scale:noop,restore:noop,translate:noop,rotate:noop,globalAlpha:1};
 const factory=new Function('window','wings','at','line','hash','mix',`
   const {min,max,sin,cos,abs}=Math,PI=Math.PI,calm=false;
   ${part('drawCrane','saber')}
   ${part('craneFront','disc0')}
   return {drawCrane,craneFront};
 `);
 let spread,feather;
 const {drawCrane,craneFront}=factory({RainFoes:{draw:noop}},(_,v)=>spread=v,(_,x)=>{feather??=x},noop,RainBoss.stage2.hash,RainBoss.stage2.mix);
 const rates=[30,60,120,240],res=[];
 for(const rate of rates){
  const e={stats:{height:169,r:30},wingAt:.05,action:'windup',move:'volley',kind:'cranequeen',phase:2,hp:200,face:-1,flight:0,
   wind:{at:0,until:3,dir:1},haz:[],ghosts:[],shade:0,shadeTo:0,duration:1,actionTime:0,
   x:900,y:500,G:500,L:0,R:1280,vx:0,push:0,wait:3,groundY:500};
  const s={time:0,p:{vx:0,hp:5}};
  const draw=()=>{feather=null;drawCrane(c,e,s.time,s.time);craneFront(c,s,e,0,s.time);return [spread,feather]};
  let start,last;
  for(let i=1;i<=rate;i++){
   s.time=i/rate;RainBoss.cranequeen.step(s,e,1/rate);last=draw();
   if(i===rate/10)start=last;
  }
  const repeat=draw();
  res.push({rate,spread100ms:+start[0].toFixed(6),featherX1s:+last[1].toFixed(6),repeatDeltaPx:+(repeat[1]-last[1]).toFixed(6)});
 }
 console.table(res);
 return res;
}
const results=probe(path.resolve(root,'boss2.js'));
assert.equal(new Set(results.map(r=>r.spread100ms)).size,1,'wing spread varies by rendering frequency');
assert.equal(new Set(results.map(r=>r.featherX1s)).size,1,'feather position varies by rendering frequency');
for(const r of results){
 assert.ok(Math.abs(r.spread100ms-(1-.95*Math.pow(.8,6)))<1e-6,'preserve 60 Hz opening speed');
 assert.equal(r.repeatDeltaPx,0,'paused redraw advanced a feather');
}
console.log('PASS: motion timing and repeat drawings at 30, 60, 120, 240 Hz.');
