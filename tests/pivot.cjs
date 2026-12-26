"use strict";
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
// Pose regression across the single frame where the visible profile swaps.
// Run with an optional alternate path to foes.js. No game/debug API changes.
const root=path.resolve(__dirname,'../rain');
global.window=global;
require(path.resolve(root,'levels.js'));require(path.resolve(root,'sim.js'));
const actors={};
for(let j=0;j<14;j++)for(const e of RainSim.create(j).enemies)if(!e.boss&&!e.elite)actors[e.kind]=e;
const noop=()=>{},gradient={addColorStop:noop};
let stack=0;
const ctx=new Proxy({globalAlpha:1,createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
  save(){stack++},restore(){stack--}},{get:(o,k)=>o[k]??noop});
const world={window:null,console,URL,Path2D:class{},Image:class{width=512;height=512;naturalWidth=512;naturalHeight=512;set src(url){this.onload()}},
  document:{currentScript:{src:'https://local.invalid/rain/foes.js'},createElement:()=>({getContext:()=>ctx})}};
world.window=world;
const source=fs.readFileSync(process.argv[2]||path.resolve(root,'foes.js'),'utf8');
vm.runInNewContext(source.replace('window.RainFoes={','window.RainFoes={poses,edgeByTrade,baton,')
 .replace('const X=i=>nodeX[i],Y=i=>nodeY[i];',"const X=i=>nodeX[i],Y=i=>nodeY[i];if(key==='silk0'||key==='scarfA')window.tail=[X(n-1),Y(n-1)]"),world);
const {RainFoes:F}=world,{sin,cos,hypot}=Math;
function inspect(kind,action,hz,face=1,initial=0){
 const e={...actors[kind],x:0,y:0,face,seed:1.25,action,actionTime:.32,progress:0,move:'slash',stridePx:initial,awake:true};
 const s=e.stats.height/150;
 // Actual apex in the painted geometry. Drowned uses the shifted 112% spear.
 const edges={silk:[0,-74],drowned:[0,(-80+4)*1.12],palace:[2,-80],duelist:[-13.5,-80]};
 const [x,y]=edges[kind]||F.edgeByTrade[kind]||F.edgeByTrade[e.role]||F.baton;
 let prev;
 for(let i=0;i<hz*.55;i++){
   if(i===3)e.face*=-1;
   e.vx=action==='run'?e.face*e.stats.speed:0;
   e.x+=e.vx/hz;e.stridePx+=Math.abs(e.vx/hz);e.actionTime+=1/hz;
   world.tail=null;F.draw(ctx,e,i/hz,i/hz);assert.equal(stack,0);
   const q=F.poses.get(e),v=q.viewFace,a=q.angle+q.lean;
   const hx=q.hip.x+q.hand.x*cos(q.lean)-q.hand.y*sin(q.lean);
   const hy=q.hip.y+q.hand.x*sin(q.lean)+q.hand.y*cos(q.lean);
   const next={v,x:s*v*(hx+x*cos(a)-y*sin(a)),y:s*(hy+x*sin(a)+y*cos(a)),hx:v*s*hx,hy:hy*s,a};
   if(world.tail){next.fx=e.x+s*v*world.tail[0];next.fy=e.y+s*world.tail[1]}
   if(prev&&prev.v!==v)return {tip:hypot(next.x-prev.x,next.y-prev.y),
     palm:hypot(next.hx-prev.hx,next.hy-prev.hy),
     tail:!world.tail?0:hypot(next.fx-prev.fx,next.fy-prev.fy)};
   prev=next;
 }
 throw Error('no flip '+kind);
}
F.ready.then(()=>{
 const report=[];
 for(const kind of 'guard warden palace immortal silk drowned sentinel heavy brute viper shade ronin duelist railhunter'.split(' ')){
   const row={kind};
   for(const hz of [60,120,240]){
     let tip=0,palm=0,tail=0;
     for(const face of [-1,1])for(const action of ['idle','run'])for(const initial of [0,65]){
       const m=inspect(kind,action,hz,face,initial);
       tip=Math.max(tip,m.tip);palm=Math.max(palm,m.palm);tail=Math.max(tail,m.tail);
     }
     row['tip'+hz]=+tip.toFixed(2);
     if(hz===120)row.tail120=+tail.toFixed(2);
     if(hz===240)row.hand240=+palm.toFixed(2);
   }
   report.push(row);
 }
 console.table(report);
 for(const row of report){
   assert.ok(row.tail120<10,row.kind+' cloth tail crossed the body');
   assert.ok(row.hand240<3,row.kind+' hand changed sides too early');
   assert.ok(row.tip240<5,row.kind+' weapon tip snapped');
 }
});
