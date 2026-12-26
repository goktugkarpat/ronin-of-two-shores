'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const audit=path.resolve(__dirname,'..');
require(path.join(audit,'tests/play.cjs'));
require(path.join(audit,'rain/alive.js'));
function load(file){
 const window={RainAlive};
 vm.runInNewContext(fs.readFileSync(file,'utf8').replace('window.RainCats={','window.RainCats={rig,'),{window});
 return window.RainCats;
}
function run(file,fixed){
 const cats=load(file);
 let samples=0,miss=0,behind=0,rollJump=0,hop=0,caseCount=0,backSteps=0;
 for(let i=0;i<14;i++)for(const side of [-1,1])for(const hz of [30,60,120])for(const start of [18,-42]){
  const s=RainSim.create(i);s.enemies=[];s.boss=null;
  cats.draw(null,s,-1e6,0,false);
  const c=cats.list().find(c=>!c.stray&&!c.kit&&c.role==='walk'&&c.b.w>182);
  assert(c);cats.list().splice(0,cats.count,c);
  const p=s.p,b=c.b;
  Object.assign(p,{x:b.x+b.w/2,y:b.y,face:side,ground:true,kneel:true,vx:0});
  c.x=p.x+side*start;
  let prevY,previousStep=c.step;
  const frame=()=>{
   s.time+=1/hz;cats.draw(null,s,-1e6,s.time,false);
   const q=cats.rig(c,s.time);
   assert.ok(Number.isFinite(q.headX+q.headY));
   assert.equal(q.legs.length,4);
   for(const l of q.legs)assert(Number.isFinite(l.px+l.py+l.ax+l.ay));
   if(c.step<previousStep)backSteps++;
   previousStep=c.step;samples++;
   assert.ok(c.x>=b.x+19&&c.x<=b.x+b.w-19);
  };
  for(let k=0;k<hz*6;k++){
   frame();
   if(p.petCat&&p.petCat.at===s.time){
    if((p.petCat.x-p.x)*side<=0)behind++;
    if(prevY!=null)rollJump=Math.max(rollJump,Math.abs(prevY-p.petCat.y));
    prevY=p.petCat.y;
   }
   if(k===hz*3){caseCount++;if(Math.abs((c.x-p.x)*side-60)>2.01)miss++}
  }
  if(fixed){assert(c.flop>.9);assert(p.petCat&&p.petCat.at===s.time)}
  p.kneel=false;cats.event('hit',{x:p.x,y:b.y});
  let high=0;
  for(let k=0;k<hz;k++){frame();high=Math.max(high,c.lift)}
  assert(high>20);assert.equal(c.lift,0);assert.equal(c.mode,'wary');hop++;
 }
 console.log({fixed,caseCount,samples,miss,behind,rollJump,hop,backSteps});
 if(fixed){assert.equal(miss,0);assert.equal(behind,0);assert(rollJump<3.2&&backSteps>0)}
}
run(path.join(audit,'rain/cats.js'),true);
