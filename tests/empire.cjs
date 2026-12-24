'use strict';
require('./sabit.cjs');
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels.js');
require('../rain/sim.js');
require('../rain/techniques.js');
const run=require('./play.cjs');
assert.equal(RainLevels.length,14);
for(let i=7;i<14;i++){
 const s=RainSim.create(i);
 assert.equal(!!s.level.link,i!==13);
 for(let frame=0;frame<120;frame++){
   RainSim.update(s,{},1/120);
   assert(s.rides.every(p=>Number.isFinite(p.x+p.y)),s.level.name);
 }
 for(const hz of [60,120,165,240]){
   for(const loadout of [{},{power:2,focus:2,heart:2}]){
     const {outcome:r}=run(i,hz,'normal',loadout);
     assert.equal(r.exit,1,JSON.stringify(r));
     assert.equal(r.death,0); assert.equal(r.rescue,0);
   }
 }
 console.log(s.level.name,'8 routes cleared');
}
