'use strict';
global.window=global;
require('./sabit.cjs');
const assert=require('node:assert/strict');
for(const f of ['levels','sim','techniques','contraptions','journey','signal'])require('../rain/'+f+'.js');
let wins=0,block=0,seal=0,heals=0;
for(const hz of [60,90,120,165,240])for(let i=0;i<14;i++){
 const paid=[];
 const run={ids:[]};
 const s=RainSim.create(i,{},(type,d)=>{
    RainSignal.event(s,type,d);
    if(type==='nameSaved') paid.push(d)
 });
 const a=RainSignal.create(s,run),p=s.p;
 const floor=s.level.platforms.find(f=>f.x===a.x-95);
 s.enemies=s.enemies.filter(e=>e.x>a.x+a.w+165);
 RainJourney.restore(s,run);
 // Two ambushes still ahead: the first of three waves, the next of one.
 if(!s.level.bossKind)s.arenas=[3,1].map((n,k)=>({...s.arenas[0],n:k,x0:9e4+k*9e3,x1:9e4+k*9e3+900,state:'wait',plan:Array.from({length:n},()=>['guard'])}));
 if(i%2&&!s.level.bossKind){s.arenas.shift();s.p.hp=2}
 const pos=(dx)=>Object.assign(p,{x:a.x+dx,y:a.y,vx:0,vy:0,surface:floor,ground:true});
 const tick=(keys={})=>{RainSignal.prepare(s,keys);RainSim.update(s,keys,1/hz);RainSignal.update(s,1/hz)};
 const play=(sec,keys={})=>{for(let k=0;k<hz*sec;k++)tick({...keys})};
 pos(15);tick();
 const choose=()=>a.positions.findIndex((_,i)=>!a.switches[i]);
 for(let tryN=0;tryN<16&&!a.done;tryN++){
   const n=choose(),d=a.positions[n]?.[0]-a.x;
   switch(a.kind){
    case 'relay':case 'shroud':pos(d-81);tick({dash:true,move:1});play(.7);break;
    case 'echo':case 'hammer':case 'turn':
       pos(a.w*.42);
       for(let j=0;j<hz*11&&!a.done;j++)tick({parry:a.kind==='turn'?a.phase>.405&&a.phase<.52:a.phase>.79&&a.phase<.895});
       break;
    case 'catch':pos(n?a.w*.77:a.w*.21);play(2.7);break;
    case 'order':pos(a.w*[.11,.89,.5][a.hits]);play(.1);break;
    case 'drum':pos(d);tick({jump:true});play(1.22);break;
    case 'silk':pos(d-81);tick({jump:true});play(.135);play(.36,{attack:true});play(.55);break;
    case 'mirror':pos(a.positions[a.mark][0]-a.x-85);play(.42,{attack:true});break;
    case 'name':if(!a.hits){pos(d-90);play(.33,{attack:true});play(.39);break}
    case 'switch':case 'koi':
       pos(a.kind==='koi'?0:a.positions[a.kind==='name'?0:n][0]-a.x-205);play(1.25,{bow:true,aim:NaN});play(.18);break;
    case 'snare':pos(d-102);play(.35,{attack:true});break;
   }
 }
 if(!a.done){console.log('FAIL',i,a.kind,hz,a.hits,p.action,p.y,a.phase);continue}
 if(s.level.bossKind){
   assert(a.claimed);
   const next=RainSim.create(i,{});
   RainSignal.create(next,{ids:[a.id]});RainSignal.retry(next,s);
   assert(next.signal.claimed,'unused ward must survive lantern retry');
   s.boss={};p.hp=0;s.emit('hurt',{lethal:true});assert.equal(p.hp,1);p.hp=0;s.emit('hurt',{lethal:true});assert.equal(p.hp,0);
   RainSignal.create(next,{ids:[a.id]});RainSignal.retry(next,s);
   assert(!next.signal.claimed,'ward only blocks once');block++
 }else if(i%2){assert.equal(s.arenas[0].plan.length,1);assert(!paid[0].thinned);assert.equal(p.hp,3);heals++}
 else{
   assert.equal(s.arenas[0].plan.length,2);assert(paid[0].thinned);
   const next=RainSim.create(i,{});
   next.arenas=[{...s.arenas[0],plan:[['guard'],['guard'],['guard']]}];
   RainArena.restore(next,s);assert.equal(next.arenas[0].plan.length,2);seal++;
 }
 assert.equal(paid.length,1);wins++;
}
console.log({wins,block,seal,heals});assert.equal(wins,70);

