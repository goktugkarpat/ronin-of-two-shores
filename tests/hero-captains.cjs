'use strict';
// Run real encounters to the lethal hit. Check joint positions in the
// local frame used by the painted sprites before translating to the deck.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
require('./play.cjs');
const noop=()=>{},gradient={addColorStop:noop};
const finite=(...a)=>a.forEach(v=>{if(typeof v==='number')assert(Number.isFinite(v))});
let depth=0;
const c=new Proxy({globalAlpha:1,save(){++depth},restore(){--depth},drawImage:finite,
  rotate:finite,translate:finite,scale:finite,createLinearGradient:()=>gradient,
  createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??noop});
const sprites={RainBoss,RainSim,document:{createElement:()=>({getContext:()=>c}),
  currentScript:{src:'https://local.invalid/rain/foes.js'}}};
const script=fs.readFileSync(path.join(__dirname,'../rain/foes.js'),'utf8')
  .replace('window.RainFoes={','window.RainFoes={poses,')
  .replace('segment(c,atlas[0],hip,knee,31*bulk);','window.ankles[far?1:0]=foot;$&');
new Function('window','document','Image','Path2D',script)(sprites,sprites.document,class{
  width=512;height=512;naturalWidth=512;naturalHeight=512;set src(url){this.onload()}
},class{});
function pose(s,e){
 const progress=e.progress;
 if(s.b1){s.b1.clock=s.time;e.b1view=s.b1}
 if(e.hp===0)e.progress=RainBoss1.fallPhase(e,s.b1?s.time-s.b1.deadAt:e.actionTime);
 sprites.ankles=[];c.globalAlpha=1;
 sprites.RainFoes.draw(c,e,s.time,s.time);
 assert.equal(depth,0,'Unbalanced captain art');
 e.progress=progress;
 return sprites.RainFoes.poses.get(e);
}
const targets={
 collector:[.46,1,.59,.94,-96],
 ferryman:[.45,0,.70],
 janissary:[.95,1.65,.95,1.49,78],
 cranequeen:[.72,1.41,.124,.55,-79],
 basilisk:[0,2.48],
 emperor:[.96,1.92,.124,.55,71]
};
function arena(index,face,active=false){
 const events=[];
 const s=RainSim.create(index,{},(name,d)=>events.push({name,d,t:s.time}));
 const e=s.enemies.find(o=>o.boss),brain=RainBoss[e.kind],base=e.surface;
 const x=base.x+190,y=base.y,cx=base.x+base.w/2;
 s.enemies=[e];
 Object.assign(s.p,{x,y,safe:{x,y,surface:base},ground:true,surface:base,invulnerable:999});
 for(let n=0;n<1440;n++){
   RainSim.update(s,n===72?{parry:true}:{},1/120);
   if(n>76&&s.boss&&e.awake&&(!s.b1||!s.b1.intro)&&(index<=8||e.haz&&!e.sealed))break;
 }
 assert.equal(s.boss,e);
 Object.assign(e,{x:cx-face*85,y,face,phase:brain.phases.length+1,hp:1,openUntil:s.time+1.2,
   vx:0,vy:0,purseOf:null,hidden:false,sealed:false,flight:0,unarmed:false,air:false,shiftTo:null,hitAt:-10});
 if(index===13){e.form='echoes';e.stance=null;Object.assign(e.stats,{height:171,r:33,speed:290})}
 if(index===10)Object.assign(e,{y:y-112,ax:cx-face*160,anchorTo:cx-face*160,water:0});
 if(s.b1){s.b1.script=null;s.b1.haz.length=0;s.b1.turning=false;s.b1.rest=1.1}
 else{e.haz.length=0;e.wait=1.2}
 RainSim.action(e,'idle');
 Object.assign(s.p,{x:cx+face*42,y,surface:base,ground:true,face:-face,invulnerable:999});
 RainSim.action(s.p,'idle');
 if(index!==10)pose(s,e);
 events.length=0;
 if(active)return {s,e};
 RainSim.wound(s,e,100,-face,3,'blade');
 assert.equal(e.hp,0,e.kind);
 return {s,e,events,brain,y};
}
const world=(q,p)=>({x:q.hip.x+Math.cos(q.lean)*p.x-Math.sin(q.lean)*p.y,
 y:q.hip.y+Math.sin(q.lean)*p.x+Math.cos(q.lean)*p.y});
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
// Boot contact samples from the outer painted heel, bridge and toe.
function contact(foot,heavy){
 const shape=heavy?[[-10.51,11.61],[-8.24,11.92],[-2.26,12.13],[15.46,11.92],[18.45,11.51],[19.58,11.2],[20.71,10.79]]:
  [[-5.82,9.21],[-4.61,9.4],[6.84,9.79],[12.61,9.69],[15.14,9.31],[16.46,9.02],[17.88,8.44]];
 return foot.y+Math.max(...shape.map(([x,y])=>x*Math.sin(foot.pitch)+y*Math.cos(foot.pitch)));
}

const marks={poses:0,slams:0,deaths:0,weapon:0,slip:0,deck:0};
function trial(index,face,hz){
  const {s,e,events,y}=arena(index,face);
  const k=e.kind,[knee,ground,release,deck,offset]=targets[k],label=k+' '+hz+' Hz';
  let prior,shoulder=false,landed=false;
  for(let i=1;i<6*hz;i++){
    const n=Math.ceil(120/hz);
    for(let j=0;j<n;j++)RainSim.update(s,{},1/(hz*n));
    if(e.removed)break;
    const age=s.b1?.deadAt!=null?s.time-s.b1.deadAt:e.actionTime;
    if(index===10){
      finite(e.x,e.y,e.ax);
      if(e.shattered)assert(Math.abs(y-e.y-68)<1,'Basilisk shattered before touching the water');
      continue;
    }
    if(e.hidden)continue;
    const q=pose(s,e),wrist=world(q,q.hand),off=world(q,q.front);
    marks.poses++;
    assert(Math.max(dist(q.near,q.hand),dist(q.far,q.front))<=54.001,label+' overstretched a sleeve');
    assert(Math.max(wrist.y,off.y)<-5,label+' buried a hand');
    const support=Math.max(...sprites.ankles.map(a=>contact(a,index!==3&&index!==9)));
    assert(Number.isFinite(support));
    marks.deck=Math.max(marks.deck,support);
    if(age<=(ground||((s.b1.yankAt??3)+1.085)))marks.slip=Math.max(marks.slip,-support);
    if(prior){
      const velocity=Math.max(dist(prior.wrist,wrist),dist(prior.off,off))*hz;
      assert(velocity<1300,label+' skipped a pose at '+age);
    }
    if(ground){
      if(age>=ground&&!shoulder){
        assert(q.hip.y>=-30&&Math.abs(q.lean)>1.38,label+' shoulder missed the impact');
        shoulder=true;
      }
      if(age>=release&&!landed){
        assert(q.dropped,label+' held a released weapon');
        if(index===3||index===8){
          const at=world(q,q.dropped);
          assert(dist(wrist,at)<7,label+' missed weapon release');
        }else{
          const h=e.stats.height/150,at=RainBoss1.releaseAt(e);
          assert(q.dropped.hidden);
          assert(dist(at,{x:e.x+wrist.x*face*h,y:e.y+wrist.y*h})<18,label+' missed saber release');
        }
        landed=true;marks.weapon++;
      }
      if((index===3||index===8)&&age>=deck+.19){
        const at=world(q,q.dropped);
        assert(Math.abs(at.y+(index===3?10:8))<.01,label+' dropped weapon drifted');
      }
    }else{
      assert(RainBoss1.getWrist(e),label+' no chain contact');
      if(s.b1.anchor.m==='sink')assert(e.unarmed,label+' duplicated the anchor');
    }
    prior={wrist,off};
  }
  assert(e.removed,label+' did not close');
  const impacts=events.filter(v=>v.name===(index===10?'slam':'bossImpact'));
  assert.equal(impacts.length,1,label+' needs one ground impact');
  const [{t,d}]=impacts,age=t-(s.b1?.deadAt??e.fell);
  const due=ground||s.b1.yankAt+1.542;
  assert(Math.abs(age-due)<=.018,label+' impact fired at '+age+' instead of '+due);
  if(index===6)assert.equal(d.what,'plunge');
  else if(index!==10){
    assert.equal(d.what,'fallen');
    assert(shoulder&&landed,label);
    assert.equal(d.x,e.x+offset*face,label);
    assert(Math.abs(RainBoss1.fallPhase(e,knee)-.31)<1e-6);
    assert(Math.abs(RainBoss1.fallPhase(e,ground)-.621)<1e-6);
  }
  marks.deaths++;
}
function strike(index,face){
  const s=RainSim.create(index),e=s.enemies.find(e=>e.boss);
  const scale=e.stats.height/150;
  Object.assign(e,{face,awake:true,move:'slam',action:'attack',progress:.28,
    attackNumber:2,actionTime:.28*e.stats.duration,duration:e.stats.duration});
  s.time=2;
  if(index===3)e.b1view={act:'stiles'};
  const q=pose(s,e),angle=q.lean+q.angle,point=world(q,q.hand);
  const [x,y,gap]=index===3?[0,63.5,70]:index===6?[0,81,98]:[-27,82,98];
  const tx=scale*(point.x+x*Math.cos(angle)+y*Math.sin(angle));
  const ty=scale*(point.y+x*Math.sin(angle)-y*Math.cos(angle));
  assert(Math.abs(tx-gap)<2&&Math.abs(ty)<2,e.kind+' missed marker '+tx+' '+ty);
  marks.slams++;
}
// Block both ends of the arena and let the anchor make all five passes.
function orbit(hz,face){
  const {s,e}=arena(6,face,true),b=s.b1,p=s.p;
  p.x=e.x+face*388;e.hp=e.maxHp;b.n=2;b.rest=0;
  b.script=RainBoss1.own.ferryman.moves.whirl(s,b,e,p);
  let last,high=0,low=0;
  for(let i=0;i<hz*4.4;i++){
    const ticks=Math.ceil(120/hz);
    for(let j=0;j<ticks;j++)RainSim.update(s,{},1/(ticks*hz));
    const q=pose(s,e),wrist=world(q,q.hand);
    if(b.spinning){
      if(b.spinning.low)low++;else high++;
      const foot=Math.max(...sprites.ankles.map(a=>contact(a,true)));
      assert(Math.abs(foot)<.4,'Both feet lifted during the spin.');
      const chain=RainBoss1.getWrist(e),scale=e.stats.height/150;
      const gap=Math.hypot(chain.x-wrist.x*q.viewFace*scale,chain.y-wrist.y*scale);
      assert(gap<1e-5,'Cable detached from the casting hand.');
      assert(dist(last,wrist)*hz<890,'Jump while changing the sweep height.');
    }
    last=wrist;
  }
  assert(high>1.29*hz&&low>1.93*hz,'Missing anchor pass.');
}
sprites.RainFoes.ready.then(()=>{
  for(const index of [3,6,8,9,10,13])for(const face of [-1,1]){
    for(const hz of [30,60,120,165,240]){
      trial(index,face,hz);
      if(index===6)orbit(hz,face);
    }
    if(index<=8)strike(index,face);
  }
  assert(marks.slip<.5&&marks.deck<.25,'Boot contact drifted');
  assert.equal(marks.weapon,40);
  console.log('Captain motion, both directions at 30–240 Hz',marks);
});
