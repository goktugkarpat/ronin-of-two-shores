'use strict';
require('./sabit.cjs');
const assert=require('node:assert/strict');
global.window=global;
for(const file of ['levels','sim','techniques','contraptions','journey'])require('../rain/'+file+'.js');
let results=0;
for(let i=0;i<14;i++){
 for(const sign of [1,-1]){
   const run={ids:[]}, events=[];
   let s=RainSim.create(i,{},(type,d)=>{events.push(type);RainJourney.event(s,type,d)});
   RainJourney.restore(s,run);
   const l=s.level.link;if(!l){assert(i===6||i===13);continue}
   s.p.x=l.start+1800;
   const choice={up:sign===1,down:sign===-1};
   RainJourney.advance(s,choice);assert.equal(s.journey.choice,null);RainJourney.advance(s,{});
   s.cleared=true;
   RainJourney.advance(s,choice);RainJourney.advance(s,choice);assert.equal(events.filter(t=>t==='selectGift').length,1);
   assert.equal(s.journey.choice,sign===1?'ember':'tide');
   s.p.x=l.origin;
   RainJourney.depart(s,run);
   s=RainSim.cross(s,{},s.emit);
   const p=s.p;
   RainJourney.restore(s,JSON.parse(JSON.stringify(run)));
   assert.equal(s.index,i+1);assert.equal(s.journey.gift,run.gift);
   if(run.gift==='dawn'){
     assert.equal(p.maxHp,6);assert.equal(p.hp,6);
     RainJourney.depart(s,run);assert.equal(p.maxHp,5);
   }else if(run.gift==='pearl'){
     p.hp=0;s.emit('hurt',{amount:1});assert.equal(p.hp,1);
     p.hp--;s.emit('hurt',{amount:1});assert.equal(p.hp,0)
   }else if(run.gift==='tide'){
     p.hp=2;for(let k=0;k<7;k++)s.emit('parry',{});
     assert.equal(p.hp,4);assert.equal(s.journey.parries,1)
   }else if(run.gift==='reed'){
     p.energy=0;s.emit('break',{});assert.equal(p.energy,p.maxEnergy)
   }else if(run.gift==='volley'){
     for(let k=0;k<60;k++)RainSim.update(s,{bow:k<=14},1/120);
     assert.equal(s.shots.filter(q=>q.wing).length,2);assert.equal(s.shots.filter(q=>q.kind==='arrow').length,3)
   }else if(run.gift==='echo'){
     p.airDash=false;p.dashCd=.4;s.emit('hit',{source:'blade',air:true});
     assert.equal(p.airDash,true);assert.equal(p.dashCd,0)
   }else{
     assert.ok(['cinder','spark'].includes(run.gift));
     const strike={x:100,y:80,face:1,source:'blade',combo:1};
     s.emit('hit',strike);assert.equal(s.shots.length,0);
     if(run.gift==='cinder')strike.combo=3;else strike.riposte=true;
     s.emit('hit',strike);s.emit('hit',strike);
     assert.equal(s.shots.length,1);assert.equal(s.shots[0].kind,'ember')
   }
   results++;
 }
}
assert.equal(results,24);console.log('PASS 24 gift routes • 8 effects • carry, restore, expiry, no duplicates');

