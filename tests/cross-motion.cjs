'use strict';
// The same physical point can change both coordinates during a street
// handoff. No reference here should keep a defeated opponent targetable.
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels.js');
require('../rain/sim.js');
let seams=0;
for(let i=0;i<RainLevels.length;i++){
 const s=RainSim.create(i),l=s.level.link;
 if(!l)continue;
 const dx=-l.origin,dy=l.arrival-l.floor,x=l.origin-1060,y=l.floor,foe=s.enemies[0];
 Object.assign(s.p,{x,y,ground:true,travelOrigin:2390,travelOriginY:114,drawTarget:foe,prey:foe,
   clicked:{x:x+80,y:y-106},throughX:x-90,hook:{anchor:{x,y},sx:x-110,sy:y-70,x,y,X:x-60,Y:y-40,ax:x-75,ay:y-60}});
 const X=x+s.p.travelOrigin,Y=y+s.p.travelOriginY;
 const a={kind:'arrow',friendly:true,life:1,x:x+86,y:y-102,fixture:foe,source:null,pierced:[foe],vy:0,vx:1035};
 s.shots=[a,{...a,kind:'bolt',friendly:false}];
 s.wakes=[{x,y,hits:[foe],flash:[{x:x+66,y:y-26}]}];
 const q=RainSim.cross(s,{},()=>{}),p=q.p;
 assert.equal(X,p.x+p.travelOrigin);assert.equal(Y,p.y+p.travelOriginY);
 assert.equal(q.shots.length,1);assert.equal(q.shots[0].x,p.x+86);
 assert.equal(q.shots[0].y,p.y-102);assert.equal(q.shots[0].fixture,null);
 assert.deepEqual(q.shots[0].pierced,[]);assert.equal(a.x,x+86);
 assert.equal(q.wakes[0].flash[0].y,y-26+dy);
 assert.equal(p.clicked.x,x+80+dx);assert.equal(p.throughX,p.x-90);
 assert.equal(p.hook.ax,p.x-75);assert.equal(p.hook.sy,p.y-70);
 assert.deepEqual(p.hook.anchor,{x:p.x,y:p.y});
 assert.equal(p.drawTarget,null);assert.equal(p.prey,null);
 assert(!Object.values(p.hook).some(Number.isNaN));
 seams++;
}
assert.equal(seams,18);
console.log(seams,'gateways preserve player, arrow, wake and tether.');
