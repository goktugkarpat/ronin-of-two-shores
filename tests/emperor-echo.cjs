'use strict';
require('./play.cjs');
const assert=require('node:assert/strict');
// Start the Emperor's second phase on the real deck. Only the opening
// position and parry timing vary. The attack runs through the full sim.
function test(hz,style){
 const events=[],s=RainSim.create(13,{},(k,d)=>events.push([k,d,s.time])),p=s.p,e=s.enemies.find(e=>e.kind==='emperor'),b=e.surface;
 s.enemies=[e];RainArena.skip(s);
 Object.assign(p,{x:b.x+200,y:b.y,surface:b,ground:true,safe:{x:b.x+200,y:b.y,surface:b}});
 RainSim.update(s,{move:0},1/hz);
 Object.assign(e,{form:'regent',phase:2,intro:false,sealed:false,x:e.C,y:e.G,vx:0,push:0,staging:1,wait:0,script:RainBoss.emperor.cleave(s,e)});
 Object.assign(e.stats,{height:213,r:47,speed:210});p.x=e.C-(style==='overhead'?145:style==='far'?530:320);
 if(style==='second')p.invulnerable=2.2;
 for(let j=0;j<2.62*hz;j++){
   const block=style==='overhead'?e.attack&&e.attack.due-s.time<.05&&e.attack.due>s.time:style!=='none'&&(style!=='second'||events.filter(([k])=>k==='slam').length===2)&&s.shots.some(q=>q.kind==='wave'&&Math.abs(q.x-p.x)<75&&(q.x-p.x)*q.vx<0);
   RainSim.update(s,{move:0,parry:!!block},1/hz);
 }
 return {style,hz,slams:events.filter(([k])=>k==='slam').length,parries:events.filter(([k])=>k==='parry').length,tricks:events.filter(([k,d])=>k==='coin'&&d.id==='rain-13-flair').length};
}

const cases={none:[2,0,0],overhead:[0,1,1],near:[1,1,1],far:[2,1,1],second:[2,1,0]};
for(const hz of [60,120,165,240])for(const [style,[slams,parries,tricks]] of Object.entries(cases)){
 assert.deepEqual(test(hz,style),{hz,style,slams,parries,tricks});
}
console.log('Emperor cleave and echo verified in five cases at four rates.');
