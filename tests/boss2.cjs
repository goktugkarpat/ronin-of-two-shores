'use strict';
// Crimson Crane, Basilisk, Emperor: every fight can be won by answering its
// tells, every phase is reached, and standing still is punished.
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels.js');
require('../rain/sim.js');
const play=require('./play.cjs');
const {create,update}=RainSim;
const captains=[[9,'cranequeen'],[10,'basilisk'],[13,'emperor']];
function arena(index,emit){
  const s=create(index,{},emit),e=s.enemies.find(o=>o.boss),b=e.surface;
  s.enemies=[e];
  Object.assign(s.p,{x:b.x+200,y:b.y,surface:b,ground:true,safe:{x:b.x+200,y:b.y,surface:b}});
  return s;
}
function fight(index,hz,brain,limit=220){
  const log=[],hurts={},s=arena(index,(k,d)=>{log.push([+s?.time.toFixed(2),k,d]);
    if(k==='hurt'){const e=s.boss,h=e?.haz?.filter(h=>h.hit&&s.time-h.at-h.tell<h.live+.05).at(-1);const n=e?.attack?.name||h?.kind||'shot';const q='P'+(e?.phase)+' '+n;hurts[q]=(hurts[q]||0)+1}});
  let sealed=0,reach={1:0};
  while(!s.done&&s.time<limit&&s.p.hp>0){
    update(s,brain(s),1/hz);
    const e=s.boss;if(e){if(!reach[e.phase])reach[e.phase]=s.time;if(e.hp<=0)break;assert(Number.isFinite(e.x+e.y+s.p.x+s.p.y))}
  }
  const e=s.enemies.find(o=>o.boss);
  return {s,log,hurts,reach,won:!e||e.hp<=0,time:+s.time.toFixed(1),hp:s.p.hp,left:e?.hp};
}
// A stream of what the captain chose, against someone who only stands there.
function choices(index,hz,span){
  const seen=[],s=arena(index,(k,d)=>{if(k==='windup')seen.push(d.attack||d.move)});
  while(s.time<span){s.p.hp=s.p.maxHp;update(s,{},1/hz)}
  return seen.join(' ');
}
function wake(index,hz=120,key={}){
  const seen=[],s=arena(index,(k,d)=>seen.push([k,d]));
  s.p.invulnerable=1e9;
  let e;for(let n=0;n<hz*12&&!((e=s.boss)&&e.haz&&!e.sealed);n++)update(s,s.boss?.sealed&&n%4===0?key:{},1/hz);
  assert(e?.haz&&!e.sealed,'the entrance never ended');
  return {s,e,p:s.p,seen,intro:s.time};
}
function rules(index,kind){
  const marks=RainBoss[kind].phases;
  // The frame rate never picks the attack.
  const first=choices(index,60,40);
  assert(new Set(first.split(' ')).size>=3,kind+' repeats itself: '+first);
  for(const hz of [90,120,144,165,200,240]){
    const other=choices(index,hz,40),n=Math.min(first.length,other.length);
    assert.equal(other.slice(0,n),first.slice(0,n),kind+' chose otherwise at '+hz+' Hz');
  }
  // A drawn blade ends the entrance.
  const slow=wake(index).intro,quick=wake(index,120,{attack:true}).intro;
  assert(quick<slow-.4,kind+' entrance cannot be skipped '+[slow,quick]);
  // No single blow crosses a phase, and a sealed captain takes nothing.
  const {s,e}=wake(index);
  marks.forEach((mark,i)=>{
    e.openUntil=s.time+1;e.purseOf=null;
    for(let n=0;n<60&&e.phase===i+1;n++){
      const hp=e.hp;RainSim.wound(s,e,999,1,0,'blade');
      assert(e.hp>=Math.floor(e.maxHp*mark)-1&&hp-e.hp<=e.maxHp*.12+1,kind+' lost '+(hp-e.hp)+' at once');
      e.openUntil=s.time+1;e.purseOf=null;update(s,{},1/120);
    }
    assert.equal(e.phase,i+2,kind+' stuck in a phase');
    for(let n=0;n<30&&!e.sealed;n++)update(s,{},1/120);
    const hp=e.hp;assert(e.sealed,kind+' changes without a scene');
    RainSim.wound(s,e,20,1,0,'blade');assert.equal(e.hp,hp,kind+' was hurt mid-change');
    for(let n=0;n<120*12&&e.sealed;n++){s.p.hp=s.p.maxHp;update(s,{},1/120)}
    assert(!e.sealed,kind+' never came back');
  });
  // An opening is worth more than hacking at a closed guard.
  const cost=open=>{const {s,e}=wake(index),hp=e.hp;e.openUntil=open?s.time+2:-1;for(let n=0;n<3;n++)RainSim.wound(s,e,6,1,0,'blade');return hp-e.hp};
  assert(cost(true)>cost(false)*1.3,kind+' opening pays '+[cost(true),cost(false)]);
}
module.exports={arena,fight,captains};
if(require.main===module){
  if(process.argv[2]){
    for(const [i,kind] of captains)if(process.argv[2]==='all'||+process.argv[2]===i)for(const hz of [60,120,165,240]){
      const s0=play.controller,r=fight(i,hz,s=>{
        // 'insan': a good player, not a perfect one. Reacts late to openings,
        // wastes some swings, dodges a third of what could be parried.
        const j=s0(s);if(process.argv[3]==='insan'){s.p.hp=5;const b=s.boss,R=k=>{const v=Math.sin(Math.floor(s.time/k)*127.1+k)*43758.5;return v-Math.floor(v)},open=b&&s.time<b.openUntil;
          if(open?(b.openSeen=b.openSeen===b.openUntil?b.openSeen:(b.openAt=s.time,b.openUntil),s.time-b.openAt<.4||R(.8)<.4):(b?.haz?.length||R(1.1)<.6))j.attack=false;
          if(!open&&R(1.7)<.75)j.bow=false;if(j.parry&&R(1.3)<.34){j.parry=false;j.dash=true}}
        return j},300);
      console.log(kind,hz,r.won?'WON':'lost',r.time+'s','hp',r.hp,'left',r.left,'phases',Object.values(r.reach).map(v=>+v.toFixed(1)).join(' '),JSON.stringify(r.hurts));
    }
  }else{
    for(const [i,kind] of captains){
      for(const hz of [60,120,165,240]){
        const r=fight(i,hz,play.controller);
        assert(r.won,kind+' '+hz+' Hz: '+JSON.stringify([r.time,r.left,r.hurts]));
        assert.equal(Object.keys(r.reach).length,i===13?4:3,kind+' skipped a phase');
        assert(r.time>35&&r.time<200,kind+' lasted '+r.time);
        // A charge lured into a pillar, a guard thrown back: both must pay.
        const by=new Set(r.log.filter(l=>l[1]==='hit').map(l=>l[2].source));
        assert(by.has('parry'),kind+' parry pays nothing');
        if(i===10)assert(by.has('cargo'),'no pillar ever fell on the serpent');
      }
      rules(i,kind);
      const idle=fight(i,120,()=>({}));
      assert(!idle.won&&idle.hp<=0,kind+' let a sleeper live');
      console.log(kind,'won at four frame rates; standing still lost in',idle.time+'s');
    }
  }
}
