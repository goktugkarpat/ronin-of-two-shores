'use strict';
// Verify the feet, hips, companions and props of the city walkers.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
require(path.join(root,'tests/play.cjs'));
function load(file){
 const window={};
 const code=fs.readFileSync(file,'utf8')
 .replace('window.RainAlive={','window.RainAlive={movePeople,ACT,')
 .replace('function person(c,name,P,t){','function person(c,name,P,t){c.pose(P);return;');
 vm.runInNewContext(code,{window});return window.RainAlive;
}
function setup(api,i,type){
 const s=RainSim.create(i);
 s.time=3;api.tones(s);
 const a=api.acts.find(a=>a.type===type);
 assert(a);
 api.acts.splice(0,api.acts.length,a);
 s.enemies=[];s.p.x=a.x-80;s.p.y=a.b.y;
 return {a,s};
}
// Capture coordinates at the transform used to draw each layer, including the companion.
function sample(api,a){
 let x=0,k=1;const stack=[],out=[];
 const c=new Proxy({
  globalAlpha:1, save(){stack.push([x,k])},restore(){[x,k]=stack.pop()},
  translate(u,v){x+=u*k},scale(m){k*=m},
  pose(P){out.push({x,hip:P.hip[1],hand:P.far[1],feet:P.feet.map(f=>[x+k*(f[0]-1),f[1]])})}
 },{get:(q,key)=>q[key]??(()=>{})});
 api.ACT[a.type](c,a,a.t);assert.equal(stack.length,0);return out;
}
function measure(file){
 const api=load(file),stats={};
 const first=RainSim.create(0);first.enemies=[];api.tones(first);
 const resident=api.acts.find(a=>Math.abs(a.x-first.p.x)<1500);
 assert(resident);
 for(let j=0;j<60;j++){first.time+=1/60;api.movePeople(1/60,first)}
 console.log('Initial fear after one second in a quiet street:',resident.fear);
 assert.equal(resident.fear,0);
 for(const rate of [30,60,120,240]){
  let walk=0,run=0,jump=0,pairPop=0,handPop=0,frames=0,contacts=0;
  for(const [i,type] of [[0,'walk'],[1,'cay'],[3,'walk']]){
   for(const sprint of [false,true])for(const dir of [-1,1]){
    const {a,s}=setup(api,i,type);
    const v=sprint?250:type==='cay'?64:46;
    Object.assign(a,{x:(a.lo+a.hi)/2,face:dir,rest:0,gait:1,run:+sprint,pace:sprint?2:1,fear:+sprint,scared:sprint?4:0,goal:dir>0?a.hi:a.lo});
    s.p.x=a.x-dir*85;
    let before=sample(api,a);
    for(let f=0;f<rate*1.5;f++){
      api.movePeople(1/rate,s); const now=sample(api,a);frames++;
      assert.equal(a.pace,sprint?2:1);
      for(let j=0;j<now.length;j++)for(let l=0;l<2;l++){
        const [x,y]=now[j].feet[l],[u,b]=before[j].feet[l];
        if(y||b)continue;
        const slip=Math.abs((x-u)*rate/v);
        contacts++;
        if(sprint)run=Math.max(run,slip);else walk=Math.max(walk,slip);
      }
      before=now;
    }
   }
   const {a,s}=setup(api,i,type);
   a.x=a.hi-160;a.scared=3;a.face=1;s.p.x=a.x-80;
   let previous=sample(api,a);
   for(let f=0;f<rate*2;f++){
    api.movePeople(1/rate,s);
    const now=sample(api,a);frames++;
    jump=Math.max(jump,Math.abs(now.at(-1).hip-previous.at(-1).hip));
    if(a.pair)pairPop=Math.max(pairPop,Math.abs((now[0].x-now[1].x)-(previous[0].x-previous[1].x)));
    previous=now;
   }
   assert.equal(a.held,1);
  }
  const {a,s}=setup(api,7,'walk');
  a.scared=3;
  const before=sample(api,a).at(-1);
  api.movePeople(1/rate,s);
  handPop=Math.abs(sample(api,a).at(-1).hand-before.hand);
  stats[rate]={walk,run,jump,pairPop,handPop,contacts,frames};
 }
 return stats;
}
const after=measure(path.join(root,'rain/alive.js'));
console.table(after);
for(const [rate,s] of Object.entries(after)){
 assert(s.walk<1e-6&&s.run<1e-6&&s.contacts>100,rate+'Hz planted foot slip');
 assert(s.jump<415/rate+1,rate+'Hz hip jump');
 assert(s.pairPop<1e-6,rate+'Hz pedestrian changed sides');
 assert(s.handPop<170/rate,rate+'Hz folded umbrella jump');
}
