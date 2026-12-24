// The one verb hidden in a high deck: hold Down and jump to drop through,
// attack on the way to cut everyone below. Frozen streets, any frame rate.
'use strict';
require('./sabit.cjs');
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels.js');
require('../rain/sim.js');
require('../rain/techniques.js');
require('../rain/contraptions.js');
let drops=0;
for(const hz of [30,60,120,240]){
  const dt=1/hz;
  // Preserve a safe ordinary drop and respect the combat layer's armour
  // bonus. A plunge and its return edge share one hit on the same foe.
  const perches=[[0,17441],[1,3703],[3,6051],[6,1965],[7,5000],[8,12631],[9,864],[12,4319],[13,771]];
  for(const [i,x] of perches)for(const delay of [0,.10,.17,null]){
    const hits=[];
    const s=RainSim.create(i,{},(t,d)=>{if(t==='hit')hits.push(d)}),p=s.p;
    RainSim.update(s,{},dt);
    const b=s.rides.find(b=>b.startX===x);
    const e=s.enemies.find(e=>e.x>b.x-64&&e.x<b.x+b.w+48&&e.y>b.y+140&&e.hp>0);
    assert(e,[hz,i,x].join(' '));
    for(const m of s.enemies)if(m.marked&&m.x<b.x-65)m.hp=0;
    
    Object.assign(p,{surface:b,ground:true,x:Math.max(b.x+2,Math.min(b.x+b.w-3,e.x-39)),
      y:b.y,vx:0,vy:0,action:'idle',invulnerable:2});
    RainSim.update(s,{},dt);
    assert(s.streetWorks.perch===b,[hz,i].join(' '));
    const hp=e.hp;
    for(let n=0;n<hz*.78;n++){
      const cut=delay!==null&&n===Math.round(hz*delay);
      RainSim.update(s,{jump:n===0,down:n===0,attack:cut},dt);
      if(p.ground)break;
    }
    assert(p.ground&&p.surface===e.surface);
    assert.equal(e.hp<hp,delay!==null);
    assert.equal(/* a crash into a wall is its own blow */hits.filter(h=>h.kind===e.kind&&h.source==='blade'&&h.stroke!=='crash').length,delay===null?0:1,[i,hz,delay].join(' '));
    drops++;
  }
}
console.log(drops+' ambush drops passed.');

// Nothing may take the controls away: a runner who holds Right with every
// key in turn is never parked on a machine, a cable or a rail.
let free=0;
for(let i=0;i<14;i++)for(const key of ['up','down','grapple','dash']){
  const s=RainSim.create(i),p=s.p;s.enemies=[];p.invulnerable=60;
  for(let n=0;n<120*8&&!s.done;n++){
    RainSim.update(s,{move:1,[key]:n%60<8,jump:n%47===0},1/120);
    assert(!s.machine&&!p.machineMounted&&!s.nearRail&&!p.hook?.rail,[i,key].join(' '));
  }
  free++;
}
console.log(free+' runs without a carrier passed.');
