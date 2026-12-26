'use strict';
// Isolate both real breach scripts and track the skull over the turn at their apex.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
global.window=global;
const root=path.resolve(__dirname,'../rain');
require(path.resolve(root,'levels.js'));
require(path.resolve(root,'sim.js'));
function run(file,move,hz){
 const src=fs.readFileSync(file,'utf8');
 const a=src.indexOf('  const tiltOf='),b=src.indexOf('  // The painted body',a);
 assert.ok(a>=0&&b>a);
 const tilt=new Function('sin','mix','ease',src.slice(a,b)+';return tiltOf')(Math.sin,RainBoss.stage2.mix,RainBoss.stage2.ease);
 const s=RainSim.create(10,{},()=>{}),e=s.enemies.find(e=>e.boss),B=RainBoss.basilisk;
 s.enemies=[e];B.wake(s,e);e.intro=false;e.phase=move==='breach'?2:1;
 Object.assign(s.p,{x:e.L+200,y:e.G,invulnerable:999});
 e.face=move==='breach'?-1:1;
 e.script=B[move](s,e,e.cols[0]);e.wait=0;
 let prev,maxDelta=0,start=null,crest=null,land=null;
 const trace=[];
 for(let i=0;i<hz*5;i++){
   s.time=(i+1)/hz;B.step(s,e,1/hz);
   const angle=tilt(e,s.time);
   if(e.upward!=null)start=e.upward;
   if(start!=null&&e.upward==null)crest??=s.time;
   if(crest!=null){
     maxDelta=Math.max(maxDelta,Math.abs(angle-prev)*180/Math.PI);
     trace.push([s.time,e.x,e.y,e.face,e.action,e.progress]);
     if(e.action==='recover'){land=s.time;break}
   }
   prev=angle;
 }
 assert.ok(start<crest&&crest<land,'missing breach');
 return {maxDelta,trace};
}
const candidate=path.resolve(root,'boss2.js');
// 4.1.1 reference: apex to landing. Check frame count, timing, body position, heading and attack phase.
const baseline=[
 [12,2.3667,17687.4255,240.7691,1,"attack",0.7333,2.7333,17775,481,1,"recover",0],
 [10,1.4,17828.834,133.5679,-1,"attack",0.5333,1.7,17796,315,-1,"recover",0],
 [22,2.3833,17685.6276,234.2772,1,"attack",0.7667,2.7333,17775,481,1,"recover",0],
 [19,1.4,17829.6968,127.736,-1,"attack",0.5333,1.7,17796,315,-1,"recover",0],
 [42,2.375,17685.1595,232.2124,1,"attack",0.7667,2.7167,17775,481,1,"recover",0],
 [37,1.3917,17829.9228,125.9546,-1,"attack",0.5333,1.6917,17796,315,-1,"recover",0],
 [83,2.3708,17685.0402,231.4966,1,"attack",0.7583,2.7125,17775,481,1,"recover",0],
 [73,1.3833,17829.9805,125.3707,-1,"attack",0.525,1.6833,17796,315,-1,"recover",0]
];
const cases=[30,60,120,240].flatMap(hz=>['prowl','breach'].map(move=>[move,hz]));
assert.match(fs.readFileSync(candidate,'utf8'),/const tilt=tiltOf\(e,t\)/);
console.table(cases.map(([move,hz],i)=>{
 const {trace,maxDelta}=run(candidate,move,hz);
 const endpoints=[trace.length,...[trace[0],trace.at(-1)].flat().map(v=>typeof v==='number'?+v.toFixed(4):v)];
 assert.deepEqual(endpoints,baseline[i],'crest or landing changed');
 assert.ok(maxDelta*hz<570,'abrupt rotation');
 return {move,hz,frames:trace.length,degreesPerFrame:+maxDelta.toFixed(2)};
}));
console.log('PASS: smooth rotation, both crests and landings preserved.');
