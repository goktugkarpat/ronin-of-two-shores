'use strict';
// Rules of the three rebuilt captains: the entrance, three fair phases,
// warnings, answers that pay, and an end that always finishes.
require('./sabit.cjs');
const assert=require('node:assert/strict');
require('../rain/levels.js');
require('../rain/sim.js');
const {create,update,wound}=RainSim,{own,hazards}=RainBoss1;
const streets=[[3,'collector'],[6,'ferryman'],[8,'janissary']],rates=[60,120,240];
const tally={entrances:0,phases:0,warned:0,answers:0,tokens:0,vaults:0,corners:0,ends:0};
function arena(index,hz,{skip=true,hp=5}={}){
  const calls=[],s=create(index,{},(type,d)=>calls.push([type,d,s?.time??0]));
  const e=s.enemies.find(q=>q.boss),p=s.p,base=e.surface;
  s.enemies=[e];Object.assign(p,{x:base.x+90,y:base.y,surface:base,ground:true,vx:0,vy:0,hp,maxHp:hp});p.safe={x:p.x,y:p.y,surface:base};
  const run=(t,f=()=>({}))=>{for(let i=0,n=Math.round(t*hz);i<n;i++)if(update(s,f(i,i/hz)||{},1/hz),false)return};
  const until=(ok,t=8,f)=>{for(let i=0;i<t*hz;i++){if(ok())return true;update(s,f?.(i)||{},1/hz)}return !!ok()};
  const of=n=>calls.filter(c=>c[0]===n).map(c=>c[1]);
  assert(until(()=>s.b1,2),'wakes');
  if(skip){run(.6);run(1/hz,()=>({parry:true}));assert(!s.b1.intro,'skipped');run(.5)}
  return {s,e,p,b:s.b1,calls,run,until,of,base};
}
function only(kind,name,f){
  const o=own[kind],{order,pick,patience}=o;
  Object.assign(o,{order:[[name],[name],[name]],pick:()=>name,patience:1e9});
  try{return f()}finally{Object.assign(o,{order,pick,patience})}
}
function toPhase(a,n){
  for(let q=a.e.phase+1;q<=n;q++){
    a.until(()=>!a.e.hidden,3);wound(a.s,a.e,9999,1,1,'cargo');assert.equal(a.e.phase,q,[a.b.kind,a.b.act,a.e.hp,a.e.hidden,a.e.action].join(' '));
    a.p.hp=a.p.maxHp;
    assert(a.until(()=>{a.p.hp=a.p.maxHp;a.p.invulnerable=1;return !a.b.turning},12),'phase settles');
  }
  a.p.invulnerable=0;
}
for(const hz of rates)for(const [index,kind] of streets){
  // The entrance never hurts, always ends, and any deliberate press skips it.
  {
    const a=arena(index,hz,{skip:false});
    wound(a.s,a.e,50,1,1,'blade');assert.equal(a.e.hp,a.e.maxHp,'untouchable while he arrives');
    assert(a.until(()=>!a.b.intro,4.5),'entrance ends');assert.equal(a.p.hp,a.p.maxHp);
    for(const key of ['parry','attack','dash','bow']){
      const c=arena(index,hz,{skip:false});c.run(.6);assert(c.b.intro);
      c.run(2/hz,j=>({[key]:!j}));assert(!c.b.intro,kind+' skips on '+key);assert(!c.e.hidden&&c.e.y===c.b.y);tally.entrances++;
    }
  }
  // No blow, however strong, can jump over a phase. The third one ends it.
  {
    const a=arena(index,hz);
    toPhase(a,2);assert(a.e.hp>a.e.maxHp*.34);
    toPhase(a,3);assert(a.e.hp>0);
    assert.deepEqual(a.of('phase').map(d=>d.phase),[2,3]);assert.equal(a.s.level.pickups.filter(q=>String(q.id).includes('-phase-')).length,2);tally.phases+=2;
    wound(a.s,a.e,9999,1,1,'cargo');a.p.hp=a.p.maxHp;assert.equal(a.e.hp,0);
    assert(a.until(()=>a.of('victory').length,8),'victory');
    a.run(1.5);
    assert.equal(a.of('victory').length,1);assert.equal(a.p.hp,a.p.maxHp,'nothing hurts after he falls');
    assert(!a.s.surfaces.some(d=>d.b1)&&!a.b.haz.length,'stage cleared');tally.ends++;
  }
  // Someone who only stands still is warned before each hit and never
  // struck twice within a breath, in every attack of every phase.
  for(let ph=1;ph<=3;ph++)for(const name of new Set(own[kind].order[ph-1]))only(kind,name,()=>{
    const a=arena(index,hz,{hp:99});toPhase(a,ph);
    a.p.x=a.base.x+a.base.w*.5;a.p.y=a.base.y;a.p.surface=a.base;a.p.ground=true;
    const from=a.s.time;a.calls.length=0;a.run(11);
    const hurts=a.calls.filter(c=>c[0]==='hurt').map(c=>c[2]);
    const tells=a.calls.filter(c=>['windup','bossCue','bossDrum'].includes(c[0])).map(c=>c[2]);
    assert(tells.length,kind+' '+name+' says nothing');
    if(hurts.length)assert(hurts[0]-Math.max(from,tells[0])>=.28,`${kind} ${name} ${ph}: ${(hurts[0]-tells[0]).toFixed(2)} s warning`);
    for(let i=1;i<hurts.length;i++)assert(hurts[i]-hurts[i-1]>.85,`${kind} ${name} ${ph}: two hits in ${(hurts[i]-hurts[i-1]).toFixed(2)} s`);
    assert(Number.isFinite(a.e.x+a.e.y+a.p.x+a.p.y));tally.warned++;
  });
  // Backed against either end with him on top: the bodies come apart at once.
  for(const side of [-1,1]){
    const a=arena(index,hz,{hp:99});a.b.haz.length=0;a.b.script=(function*(){for(;;)yield})();
    a.p.x=side>0?a.base.x+a.base.w-29:a.base.x+29;a.e.x=a.p.x-side*56;a.e.vx=0;RainSim.kit.action(a.e,'idle');
    a.run(.5);assert((a.p.x-a.e.x)*side>=76,kind+' corner '+side+' '+hz+' '+(a.p.x-a.e.x));assert(a.p.x>=a.base.x+20&&a.p.x<=a.base.x+a.base.w-20);tally.corners++;
  }
  // Camping on him: he takes the far end instead of standing in one corner.
  {
    const a=arena(index,hz,{hp:99});const x=a.e.x;a.b.press=99;a.b.vaultAt=-9;
    assert(a.until(()=>a.of('windup').some(d=>d.name==='vault'),14),'vaults');a.run(1.6);
    assert(Math.abs(a.e.x-x)>200||Math.abs(a.e.x-a.p.x)>300,'far end');tally.vaults++;
  }
}
// Answers that pay. Each one is the hazard itself, met by a hand on time.
for(const hz of rates){
  const put=(a,type,h)=>{a.b.haz.length=0;a.e.vx=0;RainSim.kit.action(a.e,'idle');a.b.script=(function*(){for(;;)yield})();const q={type,at:a.s.time,hit:false,...h};a.b.haz.push(q);return q};
  // A rolled token is parried or cut back into the Collector; ignored, it costs one heart.
  for(const how of ['parry','attack','none']){
    const a=arena(3,hz),{p,e,b}=a;p.x=b.x+200;p.face=1;e.x=b.x+900;
    const h=put(a,'ring',{x:p.x+420,y:b.y-40,r:40,vx:-420,bounce:0});
    let done=false;a.run(1.6,()=>{const g=h.x-p.x;if(!done&&how!=='none'&&g<(how==='parry'?78:215)){done=true;return {[how]:true}}});
    if(how==='none'){assert.equal(p.hp,p.maxHp-1);assert.equal(e.hp,e.maxHp)}
    else{assert.equal(p.hp,p.maxHp,how+' '+hz);assert(e.hp<=e.maxHp-9,how+' returns the token')}
    tally.answers++;
  }
  // A dud shell: cut the fuse and it goes home; leave the ring and it is harmless.
  for(const how of ['cut','leave','stay']){
    const a=arena(8,hz),{p,e,b}=a;p.x=b.x+300;p.face=1;e.x=b.x+900;
    const h=put(a,'shell',{x0:e.x,y0:b.y-120,x1:how==='leave'?p.x+260:p.x+50,h:200,fly:.8,r:92,dud:1.3});
    let cut=false;a.run(3,()=>{if(how==='cut'&&!cut&&h.on){cut=true;return {attack:true}}});
    assert.equal(p.hp,p.maxHp-(how==='stay'?1:0),how+' '+hz);
    if(how==='cut'){assert(e.hp<=e.maxHp-13);assert(a.of('bossOpen').some(d=>d.how==='fuse'))}else assert.equal(e.hp,e.maxHp);
    tally.answers++;
  }
  // A dash passes through every hazard, and mercy frames cover the landing.
  {
    const a=arena(3,hz),{p,b}=a;p.x=b.x+300;p.face=1;
    const h=put(a,'ring',{x:p.x+330,y:b.y-40,r:40,vx:-420,bounce:0});let done=false;
    a.run(1.2,()=>{if(!done&&h.x-p.x<110){done=true;return {dash:true,move:1}}});
    assert.equal(p.hp,p.maxHp,'dash '+hz);tally.answers++;
  }
  // Street tokens are still earned here: the returned seal and the parried wave.
  only('collector','fan',()=>{
    const a=arena(3,hz,{hp:99}),{s,p}=a;
    a.until(()=>a.of('coin').some(d=>d.flair==='seal'),25,()=>({parry:!p.parryCd&&s.shots.some(q=>!q.friendly&&Math.hypot(q.x-p.x,q.y-p.y+70)<95)}));
    a.run(6,()=>({parry:!p.parryCd&&s.shots.some(q=>!q.friendly&&Math.hypot(q.x-p.x,q.y-p.y+70)<95)}));
    assert.deepEqual(a.of('coin').filter(d=>d.flair).map(d=>[d.id,d.flair,d.amount]),[[s.level.id+'-flair','seal',1]]);tally.tokens++;
  });
  only('ferryman','slam',()=>{
    const a=arena(6,hz,{hp:99}),{s,p}=a;toPhase(a,2);
    const tap=()=>({parry:!p.parryCd&&s.shots.some(q=>!q.friendly&&Math.abs(q.x-p.x)<95)});
    a.until(()=>a.of('coin').some(d=>d.flair==='echo'),30,tap);a.run(5,tap);
    assert.deepEqual(a.of('coin').filter(d=>d.flair).map(d=>[d.id,d.flair,d.amount]),[[s.level.id+'-flair','echo',1]]);tally.tokens++;
  });
}
console.log(tally);
