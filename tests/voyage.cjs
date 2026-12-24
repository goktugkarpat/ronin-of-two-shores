'use strict';
// Exercise uninterrupted crossings, rather than restarting with full
// health and a new camera at every street. Same inputs as the menu game.
require('./sabit.cjs');
const assert=require('node:assert/strict');
const {controller}=require('./play.cjs');
for(const f of ['techniques','contraptions','journey','signal','bloom','patrol','finale'])require('../rain/'+f+'.js');
let count=0,transfers=0;
const all=[];
for(const hz of [60,120,165,240])for(const start of [0,7])for(const plan of ['up','down','none']){
 const run={ids:[]},skills={};
 let s,finished=false;
 for(let i=start;i<start+7;i++){
  let outcome=null;
  const emit=(t,d)=>{
   RainBloom.event(s,t,d);
   if(RainJourney.event(s,t,d)||RainSignal.event(s,t,d))return;
   if(t==='exit'||t==='death')outcome=t;
   if(t==='nameSaved')run.ids.push(d.id)
  };
  const cross=!!s;
  if(cross)RainJourney.depart(s,run);
  s=s?RainSim.cross(s,skills,emit):RainSim.create(i,skills,emit);
  RainJourney.restore(s,run);
  RainSignal.create(s,run);RainBloom.create(s);RainPatrol.setup(s);RainFinale.create(s);
  if(cross){transfers++;assert.equal(!!s.journey.gift,plan!=='none')}
  const p=s.p,began=s.time;
  for(let k=0;k<(s.level.bossKind?200:120)*hz&&!outcome;k++){
   const input=controller(s);
   if(plan!=='none'&&s.cleared&&s.level.link&&s.p.x>=s.level.link.start+1690)input[plan]=true;
   RainJourney.advance(s,input);
   RainSignal.prepare(s,input);
   RainSim.update(s,input,1/hz);
   RainSignal.update(s,1/hz);RainFinale.step(s,1/hz);RainBloom.step(s);
   assert(Number.isFinite(p.x+p.y+p.vx+p.vy+p.energy));
   assert(s.enemies.every(e=>Number.isFinite(e.x+e.y+e.vx+e.vy+e.progress)));
  }
  all.push([i,hz,plan,outcome,+p.x.toFixed(),p.hp,+(s.time-began).toFixed(1)]);
  count++;
  if(outcome==='death'){// Retry normally, from the current street.
    const gift=s.journey.gift;s=null;run.gift=gift;
    if(all.at(-2)?.[0]===i)break;
    i--;continue
  }
  if(outcome!=='exit')break;
  finished=i===start+6
 }
 if(!finished)console.log('blocked',all.at(-1));
}
const bad=all.filter(a=>a[3]!=='exit');console.log({count,transfers,issues:bad.length,sample:bad.slice(0,12)});
assert(all.filter(a=>a[3]==='exit').length===168);
