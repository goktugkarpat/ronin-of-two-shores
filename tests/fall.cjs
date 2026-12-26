'use strict';
// The last pose is visual only. Drawing twice, skipping a frame, a splice at
// impact, or a reflection must not alter the actor or its combat timer.
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels.js');require('../rain/sim.js');
const {actors,roles}=RainSim.kit;
const kinds=Object.keys(actors).filter(k=>!['collector','ferryman'].includes(roles[k]||k));
const F=RainFall,{deckY,grade}=RainParkour,s=RainSim.create(0);
assert.equal(kinds.length,46);
const flat={x:0,y:530,w:1000},ramp={...flat,slope:-210},roof={...flat,dome:175};
function fall(kind,b=flat,x=540,dir=1){
  const y=deckY(b,x),e=RainSim.enlist(s,{kind,surface:b,x,y},1);
  Object.assign(e,{action:'dead',surface:b,x,y,duration:1.25,actionTime:0,
    hp:0,hitAt:1,hitDir:dir,hitPower:230,hitSource:'blade',progress:0,fling:null});
  F.start({surfaces:[b]},e);return e;
}
const pose=(e,t)=>{e.actionTime=t;e.progress=t/e.duration;return F.pose(e)};
const near=(a,b,tol=.00001)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
let checks=0;
for(const kind of kinds)for(const d of [-1,1])for(const hz of [30,60,120,165]){
  const e=fall(kind,ramp,410,d);
  let roll=0,fade=1,clock=-1;
  for(let i=0;i<=Math.ceil(1.25*hz);i++){
    const f=pose(e,i/hz);
    assert(f.t>=0&&f.touch>.24&&f.touch<.63&&f.dir===d,kind);
    assert(f.roll>=roll&&f.fade<=fade&&f.bounce>=0&&f.bounce<=1.05,kind);
    roll=f.roll;fade=f.fade;
    const frame=F.still(f,112+f.t,.24);
    assert(frame>=clock,kind+' clock reversed');
    if(f.since>.31)assert.equal(frame,clock,kind+' resting pose moved');
    clock=frame;
    const before=[e.x,e.y,e.progress,e.actionTime,e.duration,e.face,e.hp,e.action];
    let angle=0;
    const c={globalAlpha:1,translate(x,y){assert(Number.isFinite(x+y))},rotate(a){angle=a},
      beginPath(){},rect(){},clip(){}};
    F.place(c,e,F.pose(e));if(f.u>=1)near(Math.tan(angle),grade(ramp,e.x));
    assert.deepEqual(before,[e.x,e.y,e.progress,e.actionTime,e.duration,e.face,e.hp,e.action]);
    checks++;
  }
  near(roll,1);near(fade,0);
}
for(const d of [-1,1]){
  const e=fall('duelist',roof,500+d*214,d),f=pose(e,.74);
  F.align({translate(){},rotate(){}},e,f);
  const a=f.arc;
  for(const x of [112*d,161*d]){
    const h=F.bed(f,x);
    near(a.y+x*a.s+h*a.c,deckY(roof,a.x+x*a.c-h*a.s),.7);
  }
}
// A wall hit, a first blow against the floor and the end of the bounce
// are simulation events. The final pose must survive a missing render.
function bounce(paint){
  const e=fall('guard');e.fling={vx:460,vy:-415};F.start(s,e);
  for(let i=1;i<=60;i++){
    e.actionTime=i/60;
    if(i===7){e.fling.wall=true;F.rebound(e)}
    if(i===12){e.fling.bounced=true;F.rebound(e)}
    if(i===29){F.land(e);e.fling=null}
    if(paint)F.pose(e);
  }
  const f=F.pose(e);return [f.touch,f.landed,f.roll,f.trail,f.rest];
}
assert.deepEqual(bounce(false),bounce(true));
const glider=fall('hezarfen');glider.y-=412;
F.support(glider,glider.surface.y,1900,-36);
const arrival=pose(glider,.44);
assert(arrival.touch>.69&&arrival.roll<.8);
for(const kind of ['drone','peacock','leech']){
  const b={...flat,y:424},e=fall(kind);
  e.y=271;F.start({surfaces:[flat,{...b,y:370,goneUntil:4},b]},e);
  for(let i=1;i<=96;i++){e.actionTime=i/120;F.descend(e,1/120)}
  assert.equal(e.surface,b);near(e.y,b.y);
  b.goneUntil=7;
  for(let i=97;i<=144;i++){e.actionTime=i/120;F.descend(e,1/120)}
  assert.equal(e.surface,flat);near(e.y,flat.y);
}
const boss={boss:true,action:'dead',role:'drone',y:415};
F.start(s,boss);F.descend(boss,.05);assert.equal(F.pose(boss),null);assert.equal(boss.y,415);
console.log('Falls:',kinds.length,'street enemies,',checks,'poses, both directions, 4 rates, ramp, roof, wall, bounce and breakaway deck.');
// Use the native patrol and lethal arrow path too. Patrol's collapse takes
// precedence over the default enemy step, so descend() alone is insufficient.
for(const hz of [30,60,120,200]){
  for(const [index,kind] of [[1,'drone'],[7,'leech'],[8,'peacock']]){
    const game=RainSim.create(index),e=game.enemies.find(q=>q.kind===kind);
    const floor=e.surface,high=e.y;
    game.enemies=[e];RainSim.wound(game,e,99,1,0,'bow');
    assert.equal(e.hp,0);
    for(let j=0;j<Math.round(.74*hz);j++)RainSim.update(game,{},1/hz);
    assert.ok(e.y>high+80&&!e.removed,kind+' remained aloft or vanished at '+hz);
    near(e.y,deckY(floor,e.x),.02);
    for(let j=0;j<hz;j++)RainSim.update(game,{},1/hz);
    assert.ok(e.removed,kind+' did not clear');
  }
  let wet=0;
  const pier=RainSim.create(5,{},name=>{if(name==='splashdown')wet++}),unit=pier.enemies.find(q=>q.kind==='drone');
  pier.enemies=[unit];RainSim.wound(pier,unit,99,1,0,'bow');
  for(let j=0;j<Math.round(.82*hz);j++)RainSim.update(pier,{},1/hz);
  assert.equal(wet,1);
  assert.ok(unit.y>unit.surface.y+70,'caught by an invisible floor over open water');

  // Lure the warden onto the first skylight. His guard stops one arrow.
  // The next fells him. Break the floor with a real jump and plunge.
  const {hall,watch,pane}=skylight();
  let onPane=-1,dead=-1,landed=false;
  for(let j=0;j<hz*5&&!watch.removed;j++){
    if(watch.surface===pane&&onPane<0)onPane=j;
    if(!watch.hp&&dead<0)dead=j;
    const bow=j===onPane||onPane>=0&&j-onPane===Math.round(hz*.392);
    const plunge=dead>=0&&j-dead===1+Math.round(hz*.15);
    RainSim.update(hall,{bow,jump:dead>=0&&j-dead===1,down:plunge,attack:plunge},1/hz);
    if(pane.goneUntil&&!watch.removed&&watch.surface.kind==='cistern'){
      near(watch.y,deckY(watch.surface,watch.x));landed=true;
    }
  }
  assert.ok(onPane>=0&&watch.hitSource==='bow'&&pane.goneUntil,'missed the skylight sequence at '+hz);
  assert.ok(landed&&watch.removed,'warden hung over the broken skylight at '+hz);

  // Catch the same leap with a drawn arrow. The old jump must not pull
  // him back to the pane when the throw lands on the stone parapet.
  const {hall:street,watch:guard}=skylight();
  let struckInAir=false;
  for(let j=1;j<hz*4&&!guard.removed;j++){
    const x=guard.x,y=guard.y,jumping=guard.air&&guard.hp>0;
    RainSim.update(street,{bow:j===1||j/hz>=.72&&j/hz<1.27},1/hz);
    if(jumping&&guard.fling&&guard.hitSource==='bow')struckInAir=true;
    if(struckInAir)assert.ok(Math.hypot(guard.x-x,guard.y-y)<900/hz,'jump replayed after landing at '+hz);
  }
  assert.ok(struckInAir&&guard.removed&&guard.surface.kind==='rampart');
}
function skylight(){
  const hall=RainSim.create(3),watch=hall.enemies.find(e=>e.kind==='warden'&&e.x===4880);
  const pane=hall.rides.find(b=>b.brittle&&b.x===4340&&b.y===395);
  hall.arenas=[];hall.enemies=[watch];watch.hp=1;
  Object.assign(hall.p,{x:4490,y:pane.y,surface:pane,safe:{x:4490,y:pane.y,surface:pane}});
  return {hall,watch,pane};
}
