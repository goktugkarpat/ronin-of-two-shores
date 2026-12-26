'use strict';
const assert=require('node:assert/strict');
require('./play.cjs');
let checks=0;
for(const hz of [60,90,120,144,165,240])for(const face of [1,-1]){
 const events=[],s=RainSim.create(0,{},(t,d)=>events.push([t,d])),p=s.p;
 const original=s.enemies.find(e=>e.kind==='guard');
 s.arena=null;s.arenas=[];s.surfaces=[];s.gate=null;
 const at=x=>900+face*x;
 Object.assign(p,{x:at(0),y:300,ground:false,face});
 s.enemies=[320,455,582].map((x,i)=>({...original,x:at(x),y:211+original.stats.height*.57,hp:10,id:'cut-'+i,hidden:false,entry:null,face}));
 s.shots=[{x:at(195),y:211,kind:'bolt',life:1},{x:at(196),y:211,kind:'bolt',friendly:true,life:1}];
 const line={anchor:{},dir:face};
 RainWake.arm(s,line,'jump');assert(!s.wake);
 RainWake.arm(s,line,'sling');p.face=-face;RainWake.cut(s);assert(!s.wakes);p.face=face;
 RainWake.cut(s);RainWake.cut(s);assert.equal(s.wakes.length,1);
 for(let j=0;j<hz;j++){s.time+=1/hz;RainWake.step(s,1/hz)}
 assert.equal(s.wakes.length,0);
 assert.equal(s.shots.length,1);assert(s.shots[0].friendly);
 assert.deepEqual(s.enemies.map(e=>e.hp),[8,8,10]);
 assert.equal(events.filter(([t,d])=>t==='hit'&&d.source==='wake').length,2);
 RainWake.arm(s,line,'sling');s.time+=.54;RainWake.cut(s);assert.equal(s.wakes.length,0);
 RainWake.arm(s,line,'sling');p.ground=true;RainWake.step(s,1/hz);assert(!s.wake);
 checks++;
}
console.log({checks});
