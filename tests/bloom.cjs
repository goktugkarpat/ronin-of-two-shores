// Contact diversity, combo interruption and a complete real dash across a patrol.
'use strict';
require('./sabit.cjs');
const assert=require('node:assert/strict');
global.window=global;
for(const n of ['levels','sim','techniques','contraptions','journey','signal','bloom'])require('../rain/'+n+'.js');
let checks=0;
for(const hz of [60,90,120,144,165,240])for(let facing of [-1,1]){
 const calls=[];
 let s=RainSim.create(0,{},(k,d)=>{calls.push(k);RainBloom.event(s,k,d)});
 const a=RainBloom.create(s),p=s.p,e=s.enemies.find(u=>u.kind==='warden'&&u.marked);
 const home=e.x;
 s.enemies=[e];
 const move=(x,face)=>Object.assign(p,{x,y:e.y,face,ground:true,vx:0,vy:0,action:'idle',surface:e.surface,invulnerable:9,duration:0,dashCd:0});
 const tick=input=>{RainSim.update(s,input,1/hz);RainBloom.step(s)};
 const hit=k=>s.emit('hit',{source:k});
 const arm=()=>{hit('blade');s.emit('parry',{});hit('bow')};
 for(let n=0;n<12;n++)hit('blade');
 assert.deepEqual(a.chain,[0]);s.time+=7;RainBloom.step(s);
 assert.deepEqual(a.chain,[]);
 s.emit('hit',{source:'blade',plunge:true});hit('bow');assert.equal(a.chain.length,2);
 s.emit('hurt',{});assert.equal(a.chain.length,0);
 arm();assert.equal(calls.filter(k=>k==='bloomReady').length,1);
 assert(a.full);const initial=e.hp;
 move(home-440,1);
 tick({dash:true,move:1});
 for(let n=0;n<hz*.27;n++)tick({});
 assert(a.full);assert.equal(a.uses,0);
 move(home-facing*141,facing);
 Object.assign(e,{action:'stunned',actionTime:0,duration:2,x:home,vx:0});
 tick({dash:true,move:facing});
 for(let n=0;n<hz*.29;n++)tick({});
 assert.equal(initial-e.hp,5);assert.equal(a.uses,1);
 assert.equal(calls.filter(k=>k==='bloom').length,1);
 assert.equal(a.full,false);assert.equal(a.strike,null);assert.deepEqual(a.chain,[]);
 checks++
}
console.log(checks,'both directions and six update rates passed.');
