// Rule tests (combat, parries, rides, bosses, animation) run on the frozen
// streets of edition 3.1, kept in tests/sabit. Redesigning a street can then
// never break them. The live streets are verified by gecis.cjs and maymun.cjs.
// Put require('./sabit.cjs') first in a test to use the frozen set.
'use strict';
global.window=global;
for(const f of ['levels','levels-a','levels-b','levels-c','levels-d']){
  const id=require.resolve('../rain/'+f+'.js');
  require.cache[id]={id,filename:id,loaded:true,exports:{},children:[],paths:[]};
}
require('./sabit/levels.js');
RainLevels.frozen=true;
// Those streets were sealed by marked guards. The seal is gone from the game:
// each guard's stretch is now an ordinary street fight (rain/encounters.js),
// with whoever stands there as its only wave.
for(const level of RainLevels){
  const list=level.arenas=[];
  for(const e of level.encounters.filter(e=>e.marked).sort((a,b)=>a.x-b.x)){
    const b=e.surface,end=level.width-120;
    let x0=Math.max(b.x+16,e.x-700),x1=Math.min(b.x+b.w-16,e.x+430,end);
    if(x1-x0<760){x0=Math.max(40,Math.min(x0,x1-760));x1=Math.min(end,Math.max(x1,x0+760))}
    const last=list.at(-1);
    if(last&&x0<last.x1+160)last.x1=Math.max(last.x1,x1);
    else list.push({x0,x1,y:b.y,kind:null,waves:[[]]});
  }
}
