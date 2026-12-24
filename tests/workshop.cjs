// These checks run against the real simulation; no renderer is needed.
'use strict';
require('./sabit.cjs');
const assert=require('node:assert/strict');require('./play.cjs');
const {create,update}=RainSim;let n=0;
for(const hz of [60,90,120,144,165,200,240]){
 for(const rank of [0,1,2]){
 // Isolate a guard and parry at the contact frame. A single counter
 // gets both the base blade damage and the additional counter bonus.
 const log=[],s=create(0,{heart:rank,power:rank,focus:rank,riposte:rank,flow:rank,wind:rank},(t,d)=>log.push([t,d]));
 const p=s.p;
 assert.equal(p.maxHp,5+rank);assert.equal(p.maxEnergy,100+10*rank);
 p.energy=0;p.regenWait=2;
 const enemy=s.enemies.find(e=>e.kind==='guard');
 s.enemies=[enemy];s.gate=null;p.x=enemy.x-79;p.y=enemy.y;p.surface=enemy.surface;
 p.face=1;enemy.face=-1;
 Object.assign(enemy,{hp:100,maxHp:100,action:'attack',move:'cut',duration:.26,actionTime:.043,hit:false});
 update(s,{parry:true},1/hz);
 assert.equal(p.energy,42+10*rank); // 28, and 14 more for the last moment
 update(s,{attack:true},1/hz);
 for(let j=0;j<hz*.65;j++)update(s,{},1/hz);
 const hit=log.find(([t,d])=>t==='hit'&&d.riposte);assert.ok(hit);assert.equal(hit[1].amount,3+2*rank);
 // Compare actual hits to the workshop display. A standalone overhead
 // shares the finisher pose, but must not get its linked-cut bonus.
 for(const up of [false,true]){
   const cuts=[],arena=create(0,{power:rank},(type,d)=>{if(type==='hit'&&d.source==='blade')cuts.push(d.amount)});
   const a=arena.p,target=arena.enemies.find(e=>e.kind==='guard');
   target.hp=target.maxHp=100;target.cooldown=5;arena.enemies=[target];arena.gate=null;
   Object.assign(a,{x:target.x-79,y:target.y,surface:target.surface});
   for(let i=0;i<hz*(up?.4:1.04);i++)update(arena,{attack:true,up},1/hz);
   assert.deepEqual(cuts,up?[3]:[[2,2,3],[2,2,4],[2,3,4]][rank]);
 }
 const range=create(0,{focus:rank});
 range.enemies=[];
 for(let i=0;i<hz*.3&&!range.shots.length;i++)update(range,{bow:i<2},1/hz); // A tap; holding draws the heavy arrow
 assert.equal(range.shots[0].damage,2);
 assert.equal(range.p.energy,79+rank*10);
 const regen=create(0,{focus:rank});
 regen.p.energy=0;
 for(let i=0;i<hz;i++)update(regen,{},1/hz);
 assert.ok(Math.abs(regen.p.energy-21-rank*2)<.001);
 // Three presses without landing must never grant a third dash.
 const moves=[],w=create(0,{wind:rank},(t,d)=>{if(t==='dash'&&d.air)moves.push(t)});
 w.enemies=[];w.gate=null;
 for(let j=0;j<.9*hz;j++)update(w,{jump:j===0,dash:[.24,.49,.75].some(t=>j===Math.round(t*hz))},1/hz);
 assert.equal(moves.length,rank?2:1);
 n++;
 }
}
console.log("verified",n,"combinations");
