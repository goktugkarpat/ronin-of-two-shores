'use strict';
const assert=require('node:assert/strict');
require('./play.cjs');
function setup(i,n,hz){
 const events=[],s=RainSim.create(i,{},(t,d)=>events.push([t,d])),a=s.arenas[n],p=s.p;
 RainArena.skip(s,a.x0-5);
 const b=RainArena.deckAt(s,a.x0+146,a.y);
 Object.assign(p,{x:a.x0+146,y:b.y,surface:b,ground:true,invulnerable:3,face:1});
 for(let j=0;j<hz*.45;j++)RainSim.update(s,{move:0},1/hz);
 assert.equal(s.arena?.n,n,'area '+i+' '+n);
 return {s,p,a,l:a.lantern,events};
}
let rooms=0,arrows=0,shields=0,hits=0;
for(let i=0;i<14;i++)for(let n=0;n<RainSim.levels[i].arenas.length;n++){
 rooms++;
 for(const hz of [60,120,240]){
  const {s,p,a,l,events}=setup(i,n,hz);
  assert.equal(RainLanterns.live(s),l);assert(l.x>a.x0&&l.x<a.x1);
  assert(!RainLanterns.arrow(s,{x:l.x,y:l.y,life:1,vx:100,vy:0,friendly:false},.02,.02));
  assert(!RainLanterns.arrow(s,{x:l.x+100,y:l.y,life:1,vx:100,vy:0,friendly:true},.02,.02));
  p.face=Math.sign(l.x-p.x)||1;
  assert.equal(RainLanterns.aim(s),l);
  for(let j=0;j<hz*1.75;j++)RainSim.update(s,{move:0,up:true,bow:j===0,aim:NaN},1/hz);
  assert(l.spent,'arrow missed '+i+'/'+n+' hz='+hz+' '+[p.x,p.y,l.x,l.y]);
  assert.equal(events.filter(([t])=>t==='lanternOpen').length,1);
  assert.equal(RainLanterns.live(s),null);arrows++;
  if(l.kind===2){
   if(hz===240){s.lastArena=a;s.arena=null}
   p.invulnerable=0;const before=p.hp;RainSim.hurt(s,1);assert.equal(p.hp,before);p.invulnerable=0;RainSim.hurt(s,1);assert.equal(p.hp,before-1);shields++;
  }else{
   assert(l.tracks.some(r=>r.at!=null),'no targets '+i+' '+n);hits+=events.filter(([t,d])=>t==='hit'&&d.source==='lantern').length;
  }
 }
 const {s,p,l,events}=setup(i,n,120);
 Object.assign(p,{x:l.x-87,y:l.y+94,surface:null,ground:false,face:1,vy:-185});
 RainSim.action(p,'jump');
 for(let j=0;j<42;j++)RainSim.update(s,{move:0,attack:true},1/120);
 assert(l.spent,'sword missed '+i+'/'+n);
 assert.equal(events.filter(([t])=>t==='lanternOpen').length,1);
}
console.log({rooms,arrows,shields,hits})
