'use strict';
require('./sabit.cjs');
const assert=require('node:assert/strict');
require('./play.cjs');
const {create,update}=RainSim;
let checks=0;
// Put a patrol between the bow and the rope. A manual shot follows its
// line, but the foreground rigging is reachable with assisted aim.
for(const hz of [60,90,120,144,165,200,240])for(const direction of [-1,1]){
  for(const mode of ['knot','lamp','enemies','force','manual','spent','behind']){
    const s=create(0),p=s.p,e=s.enemies[0];
    s.gate=null;s.enemies=[e];s.cargo=[];s.post=null;
    p.x=385;p.face=direction;
    Object.assign(e,{x:p.x+direction*145,y:p.y,surface:p.surface,cooldown:4,marked:false});
    const goal={x:p.x+direction*(mode==='behind'?-284:284),y:p.y-140,load:{openAt:mode==='spent'?0:null}};
    s.knots=[goal];s.enemiesFirst=mode==='enemies'||mode==='force';
    if(mode==='lamp'){s.knots=[];s.post={...goal,id:'mock',open:false}}
    const aim=mode==='manual'?(direction<0?Math.PI:0):NaN;
    update(s,{},1/hz);
    assert.equal(!!s.bowMark,['knot','lamp','manual'].includes(mode),mode);
    for(let j=0;j<hz*.56;j++)update(s,{bow:j===0,up:mode==='force',aim},1/hz);
    if(mode==='lamp')assert.equal(s.post.open,true);
    else if(mode==='knot'||mode==='force')assert.ok(goal.load.openAt>0);
    else assert.equal(e.hitSource,'bow',mode);
    checks++;
  }
}
console.log(checks,'aim and priority checks passed');
