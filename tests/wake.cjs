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


// At high speed the wave can touch a guard before the same sword stroke
// reaches him. Exercise the moving player and the live melee contact window.
for(const [hz,distance] of [[60,351],[120,354],[240,360]]){
 const hits=[],s=RainSim.create(0,{},(t,d)=>{if(t==='hit')hits.push([d.swing,d.source])}),p=s.p;
 const e=s.enemies.find(e=>e.kind==='guard');
 s.arena=null;s.arenas=[];s.surfaces=[];s.gate=null;s.enemies=[e];
 Object.assign(p,{x:900,y:300,vx:860,vy:-250,ground:false,surface:null,face:1,cordEnd:0});
 Object.assign(e,{x:900+distance,y:300,hp:10,hidden:false,entry:null,face:1,surface:{x:0,w:2500,y:300}});
 RainWake.arm(s,{anchor:{},dir:1},'sling');
 for(let j=0;j<hz*.36;j++)RainSim.update(s,{move:1,attack:j===0},1/hz);
 assert.deepEqual(hits,[[1,'wake']],'same swing hit twice at '+hz+' Hz');
 assert.equal(e.hp,8);
 s.surfaces=[e.surface];
 Object.assign(p,{ground:true,surface:e.surface,x:e.x-100,y:e.y,vx:0,vy:0,face:1});
 RainSim.action(p,'idle');
 for(let j=0;j<hz*.28;j++)RainSim.update(s,{move:0,attack:j===0},1/hz);
 assert.deepEqual(hits,[[1,'wake'],[2,'blade']],'next swing must still land');
 checks++;
}
console.log({checks});
