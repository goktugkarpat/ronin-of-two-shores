'use strict';
// node tests/city-origins.cjs
// Start a cut, a dash or a jump before the street changes under it. A
// continuous blade and cloak need both world axes, including high cisterns.
const assert=require('node:assert/strict');
global.window=global;
for(const file of ['levels','sim','techniques','contraptions','journey'])require('../rain/'+file+'.js');
let joins=0,runs=0;
const kinds=new Set();
for(let i=0;i<RainLevels.length;i++){
  if(!RainSim.create(i).level.link)continue;
  joins++;
  for(const [action,lead] of [['attack',31],['dash',86],['jump',120]])for(const hz of [60,120,200]){
    const run={ids:[]},tag=i+' '+action+' '+hz;
    let exited=false;
    const s=RainSim.create(i,{},type=>{if(type==='exit')exited=true});
    RainJourney.restore(s,run);
    const p=s.p,{origin,floor,arrival}=s.level.link,edge=s.level.exit.x-24,x=edge-328;
    const deck=s.level.platforms.find(b=>x>=b.x&&x<b.x+b.w&&!b.thin);
    Object.assign(s,{cleared:true,enemies:[],gate:null,boss:null,nextTarget:null,targetsLeft:0});
    Object.assign(p,{x,y:floor,surface:deck,ground:true,lens:null,travelOrigin:7123,travelOriginY:19});
    RainArena.skip(s,p.x);
    let sent=false,cam=RainSim.camera(s,x-416,0);
    for(let k=0;k<3*hz&&!exited;k++){
      const n=Math.ceil(120/hz);
      for(let j=0;j<n&&!exited;j++){
        const input={move:1};
        if(!sent&&p.x>=edge-lead){sent=true;input[action]=true}
        RainJourney.advance(s,input);RainSim.update(s,input,1/(hz*n));
      }
      cam=RainSim.camera(s,cam,1/hz);
    }
    assert(exited&&sent,tag);
    const frame=()=>[p.x+p.travelOrigin,p.y+p.travelOriginY,p.x-cam,p.y+p.frameLift,p.action,p.swingId,p.actionTime,p.vx,p.vy];
    const before=frame();kinds.add(p.action);
    RainJourney.depart(s,run);cam-=origin;
    const next=RainSim.cross(s,{},()=>{});RainJourney.restore(next,run);
    assert.equal(next.index,i+1);assert.strictEqual(next.p,p);
    frame().forEach((v,n)=>assert(v===before[n]||Math.abs(v-before[n])<1e-7,tag+' property '+n));
    assert(next.surfaces.includes(p.safe.surface)&&p.safe.y===arrival,tag);
    if(p.ground)assert.strictEqual(p.surface,p.safe.surface);
    runs++;
  }
}
assert(joins>0&&kinds.has('attack')&&kinds.has('dash')&&kinds.has('jump'));
console.log({joins,runs,actions:[...kinds]});
