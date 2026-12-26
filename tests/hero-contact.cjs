'use strict';
// Check both sides of the low weapons' painted tips and the space above
// the beetle's lowered hook. Reproduce a running reversal and held jumps
// through the normal player controller with no upgrades or spare energy.
const assert=require('node:assert/strict');
const {stage}=require('./minds.cjs');
const {create,update}=RainSim;
const rates=[60,90,120,165,240];
let passes=0;
function street(index,kind,offset){
  const s=create(index),p=s.p,e=s.enemies.find(q=>q.kind===kind),b=e.surface;
  const x=e.x+offset;
  Object.assign(s,{enemies:[e],arenas:[],arena:null,gate:null,lockX:null,
    nextTarget:null,targetsLeft:0,cargo:[],knots:[]});
  Object.assign(p,{x,y:b.y,surface:b,ground:true,face:-Math.sign(offset),
    hp:2,energy:0,regenWait:1.2,safe:{x,y:b.y,surface:b}});
  return {s,p,e};
}
for(const hz of rates){
  // The two shorter guard weapons and both long hammers use the same
  // sweep. Once committed the warning and the damage must agree.
  for(const [kind,reach] of Object.entries({warden:142,palace:150,heavy:178,sentinel:178})){
    const attackNumber=RainPatrol.PEOPLE[kind].seq.indexOf('sweep');
    for(const face of [-1,1])for(const delta of [-1,1]){
      const {s,e,p}=stage([{kind,x:1270,set:{face,attackNumber,woken:true}}],
        {index:7,px:1270+face*119});
      update(s,{},1/hz);
      assert.equal(e.tech,'sweep');
      assert.equal(e.action,'windup');
      assert.equal(e.range,reach);
      const hp=p.hp;
      p.x=e.x+face*(reach+delta);
      for(let n=0;n<hz*2&&e.action!=='recover';n++)update(s,{},1/hz);
      assert.equal(e.action,'recover');
      assert.equal(hp-p.hp,delta<0?1:0,kind+' sweep '+delta+' at '+hz);
      passes++;
    }
  }
  // Back away as the palace guard commits, then reverse and turn toward
  // him. The returning scabbard can cross the trail before either boot.
  {
    const {s,p,e}=street(8,'palace',-109);
    for(let n=0;n<3*hz;n++){
      const swing=e.action==='attack';
      const left=e.action==='windup'?e.duration-e.actionTime:swing?0:9;
      const away=left<.205&&(!swing||e.actionTime<.021);
      update(s,{move:away?-.88:left<.1?1:0},1/hz);
      if(e.tech==='sweep'&&e.action==='recover')break;
    }
    assert.equal(e.tech,'sweep');
    assert.equal(e.action,'recover');
    assert.equal(p.hp,2,'reversal caught at '+hz);
    passes++;
  }
  for(const side of [-1,1])for(const move of ['jump','jumpGuard','late','guard','stand']){
    const {s,p,e}=street(14,'beetle',side*132);
    const hits=[];
    s.emit=key=>{if(key==='hurt'||key==='parry')hits.push(key)};
    let jumped=false,guarded=false,dive=false;
    for(let n=0;n<2*hz;n++){
      const left=e.action==='windup'?e.duration-e.actionTime:e.action==='attack'?-e.actionTime:9;
      const jump=!jumped&&(move.startsWith('jump')&&left<.112||move==='late'&&left<-.042);
      const parry=!guarded&&(move==='guard'||move==='jumpGuard')&&left<-.17;
      jumped||=jump;guarded||=parry;
      update(s,{jump,jumpHeld:jumped,parry},1/hz);
      if(e.action==='attack'&&e.move==='hook')dive=true;
      if(dive&&e.action!=='attack')break;
    }
    assert(dive&&e.action!=='attack');
    const expect=move.startsWith('jump')?[]:move==='guard'?['parry']:['hurt'];
    assert.deepEqual(hits,expect,'beetle '+move+' at '+hz);
    passes++;
  }
}
console.log(passes+' sweep, retreat, hook and guard contacts verified at '+rates.join('/')+' Hz');
