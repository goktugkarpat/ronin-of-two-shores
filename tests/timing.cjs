'use strict';
// node tests/timing.cjs [optional renderer file] [--baseline]
// Character timing only. No browser / native dependency.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const base='..';
require(path.resolve(__dirname,base,'tests/rota.cjs'));
const root=path.resolve(__dirname,base,'rain');
const enforce=!process.argv.includes('--baseline');
const source=fs.readFileSync(path.resolve(process.argv.slice(2).find(v=>!v.startsWith('--'))||root+'/newfoes.js'),'utf8');
const pass=()=>{},gradient={addColorStop:pass};let stack=[],count=0,parts={},draws=0,m=[1,0,0,1,0,0];
function finite(...args){for(const v of args)if(typeof v==='number'&&!Number.isFinite(v))throw Error('Nonfinite transform')}
function xy(x,y){return [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]}
function transform(a,b,c,d,e,f){finite(a,b,c,d,e,f);const [i,j,k,l]=m;m=[i*a+k*b,j*a+l*b,i*c+k*d,j*c+l*d,...xy(e,f)]}
const ctx=new Proxy({globalAlpha:1,save(){stack.push(m)},restore(){m=stack.pop();assert.ok(m)},scale(x,y){transform(x,0,0,y,0,0)},translate(x,y){transform(1,0,0,1,x,y)},rotate(x){const s=Math.sin(x),c=Math.cos(x);transform(c,s,-s,c,0,0)},transform,drawImage(im,...args){finite(...args);draws++},moveTo:finite,lineTo:finite,arc:finite,bezierCurveTo:finite,quadraticCurveTo:finite,createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(a,k)=>a[k]??pass});
let tip,missile;
const world={sample(p,parts){if(p===parts.torch)tip=xy(25,0);if(p===parts.rocket)missile=xy(0,0)},console,URL,RainSim,RainNewFoes:{...RainNewFoes},Path2D:class{},Image:class{width=1024;height=1024;naturalWidth=1024;naturalHeight=1024;set src(url){this.onload()}},document:{currentScript:{src:'https://local.invalid/rain/foes.js'},createElement:()=>({getContext:()=>ctx})},
};
world.window=world;
const drawing=source.slice(source.indexOf('/* Drawing.'));
vm.runInNewContext(drawing.replace('c.drawImage(p.image,p.x,p.y,p.w,p.h);c.restore();','window.sample(p,parts);$&').replace('window.RainNewFoes.join=F=>{','window.peek={bearing,pivots,resting,minds,springs};window.RainNewFoes.join=F=>{'),world);
const api={};world.RainNewFoes.join(api);
const actors={};
for(let i=0;i<14;i++)for(const e of RainSim.create(i).enemies)actors[e.kind]=e;
function actor(kind,move){return {...actors[kind],kind,stats:actors[kind]?.stats||RainSim.kit.actors[kind],mode:kind==='hezarfen'?'air':kind==='weaver'?'hang':kind==='chainmaw'?'out':'',face:1,pool:null,action:'idle',out:1,whole:1,progress:0,hidden:false,seed:1.3,x:0,y:0,vx:0,vy:0,air:null,reel:null,move,hp:10,spin:1,roll:0,actionTime:0,wakeAt:.3,mark:{x:100,y:0},side:1}}
function render(e,t){
 m=[1,0,0,1,0,0];draws=0;const before=stack.length;api.draw(ctx,e,t,t);assert.equal(stack.length,before);count++;assert.ok(draws);
 const q=world.peek.pivots.get(e)||world.peek.resting;
 return {yaw:(q.shown||e.face)*(1-q.arc),raw:q.shown||e.face,arc:q.arc,head:q.head,step:q.step,legs:q.hip,chest:q.chest,v:{...world.peek.minds.get(e)?.v}}
}
const list=[
 ['kangal','slash',.36,.5,.30],['kangal','lunge',.5,.5,.5],
 ['weaver','shot',.62,.7,.46],['angler','chain',.8,.68,.46],
 ['hezarfen','swoop',.66,.6,.8],['hezarfen','shot',.46,1,1.05],
 ['hamal','rush',.74,0,1.25],['cirak','shot',.48,.7,.34],
 ['kestane','rush',.72,0,3.1],['topac','slash',.68,0,2.1],
 ['chainmaw','lunge',.52,.5,.44],['tessera','shot',.70,.8,.95]
];
const delta=(a,b)=>Math.abs(a.yaw-b.yaw);
const fmt=n=>+n.toFixed(3);
async function check(){
 await api.ready;
 // Measure the bore using the same canvas transform as the actual
 // torch. It must be on top of the simulated weld spatter at release.
 if(enforce){
  let samples=0,maxGap=0;
  for(const mount of ['ceiling','wall','line'])for(const side of [-1,1])for(const hz of [30,60,120,240]){
   const e=actor('weaver','shot');Object.assign(e,{mount,wall:mount==='wall'?side:0,mode:''});
   for(let i=-Math.ceil(.62*hz);i<=.46*hz;i++){
    const t=i/hz;
    e.action=t<0?'windup':'attack';e.face=t<-.19?-side:side;
    e.duration=t<0?.62:.46;e.progress=t<0?Math.max(0,1+t/.62):t/.46;
    tip=null;render(e,1+t);
    if(t>=0){
     assert.ok(tip);samples++;
     maxGap=Math.max(maxGap,Math.hypot(tip[0]-side*26,tip[1]+e.stats.height*.4));
    }
   }
  }
  console.log('Weaver nozzle',samples,maxGap);
  assert.ok(maxGap<.01,'Weaver muzzle drift '+maxGap);
 }
 // Handover of the same rocket from hand to flight, both when the
 // apprentice walks and when he is riding a moving porter.
 {
  const ledger={};
  for(const rider of [true,false])for(const side of [1,-1])for(const vx of [0,60,95])for(const hz of [30,60,120]){
   const e=actor(rider?'hamal':'cirak','shot');
   Object.assign(e,{face:side,stridePx:0,vx:vx*side,rider,action:rider?(vx?'run':'idle'):'windup',tossAt:1,duration:rider?.48:.48});
   let start;
   for(let f=-Math.ceil(.46*hz);f<=0;f++){
    const t=1.46+f/hz;e.progress=Math.max(0,1+f/(.46*hz));e.stridePx+=vx/hz;
    missile=undefined;render(e,t);if(f===0){assert.ok(missile);start=missile}
   }
   const gap=Math.hypot(start[0]-side*(rider?18:16),start[1]+(rider?216:98));
   const key=rider?'mounted':'walking';ledger[key]=Math.max(ledger[key]||0,gap);
  }
  console.log('Rocket release',ledger);
  if(enforce)assert.ok(Math.max(...Object.values(ledger))<1,'rocket handover');
 }
 const rows=[];
 const bounds={30:0,60:0,120:0};
 for(const [kind,move,wind,cut,duration] of list){
 const row={name:kind+'-'+move};
 for(const hz of [30,60,120]){
 if(kind==='hezarfen'&&move==='shot'||kind==='kestane'||kind==='topac'){
 const e=actor(kind,move);let prior;
 for(let i=-4;i<.40*hz;i++){
 const s=i/hz;
 e.action=s<0?'windup':'attack';e.progress=s<0?1+s/wind:s/duration;
 e.face=s<0?1:-1;e.duration=s<0?wind:duration;
 if(kind!=='hezarfen'&&s>.22)e.face=1;
 const p=render(e,3+s);
 if(prior)bounds[hz]=Math.max(bounds[hz],delta(p,prior));
 if(kind==='hezarfen'&&e.action==='attack'&&e.progress>=1/3.6)assert.equal(p.yaw,e.face);
 prior=p;
 }
 }
 let peak=0,reversal=0,late=0,attack=0,drift=0,which='',raw=0;
 for(const rev of [null,.033,.067,.092,.10,.13,.15]){
 const e=actor(kind,move);let last;
 for(let i=-3;i<=Math.ceil(.5*hz);i++){
 const t=i/hz;e.face=i<0||rev&&t>=rev?1:-1;
 const q=render(e,1+t);
 if(last){
 if(!rev)peak=Math.max(peak,delta(q,last));else reversal=Math.max(reversal,delta(q,last));
 }
 if(i===Math.ceil(.07*hz)){
 for(let r=0;r<4;r++)assert.equal(render(e,1+t).yaw,q.yaw)
 }
 last=q;
 }
 assert.equal(last.yaw,e.face)
 }
 for(const phase of [0,.25,.5,.75]){
 const e=actor(kind,move);let last;
 const fl=Math.ceil(cut*wind*hz-phase)-1;
 for(let i=-4;i<=Math.ceil((wind+.12)*hz);i++){
 const t=(i+phase)/hz;
 e.action=t<0?'idle':t<wind?'windup':'attack';
 e.duration=t<wind?wind:duration;e.actionTime=Math.max(0,t<wind?t:t-wind);e.progress=e.actionTime/e.duration;
 e.face=i<(cut===0?0:fl)?1:-1;
 if(e.action==='attack'&&kind==='kangal'&&move==='lunge')e.air={t:e.progress};
 if(e.action==='attack'&&kind==='hezarfen'&&move==='swoop')e.path={t:e.progress};
 const q=render(e,2+t);
 if(enforce&&e.action==='attack'&&!(kind==='hezarfen'&&move==='shot'&&e.progress<.24))assert.equal(q.yaw,e.face,kind);
 if(last){
 const gap=delta(q,last);
 if(gap>late){late=gap;raw=e.progress}
 if(e.action==='attack')attack=Math.max(attack,gap)
 }
 if(e.action==='attack'&&e.progress>0&&e.progress<.13){
 let r;for(let j=0;j<12;j++)r=render(e,2+t);
 for(const k of Object.keys(q.v))if(Math.abs(r.v[k]-q.v[k])>drift){drift=Math.abs(r.v[k]-q.v[k]);which=k}
 }
 last=q;
 }
 }
 if(enforce){assert.ok(peak<=18/hz&&reversal<=18/hz);assert.ok(drift<1e-9,kind+' pause '+drift);assert.ok(late<.86*30/hz+0.02,kind+' late '+late)}
 row[hz]=[peak,reversal,late,raw,attack,drift].map(fmt).join(' ')+ ' '+which;
 }
 rows.push(row)
 }
 console.log('normal reverse late progress attack pausedDelta field');console.table(rows); console.log('launch/steering',bounds); if(enforce)for(const hz of [30,60,120])assert.ok(bounds[hz]<=18/hz); console.log('draws',count)
}
check().catch(e=>{console.error(e);process.exitCode=1})
