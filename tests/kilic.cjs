'use strict';
// The ronin's own fighting: every new stroke, what it tells the effects and
// where it sends the foe. Same outcome at every refresh rate.
const assert=require('node:assert/strict');
require('./sabit.cjs');
require('./play.cjs');
require('../rain/techniques.js');
const {create,update}=RainSim;
const rates=[60,90,120,144,165,240];
let cases=0;
function stage(hz,{hp=60,gap=95,kind='guard',index=0,wall=0,...rest}={}){
  const ev=[];let s;
  s=create(index,{},(k,d)=>ev.push({k,t:s?s.time:0,...d}));
  const e=s.enemies.find(e=>e.kind===kind),deck={x:0,y:455,w:wall||4000,h:385,kind:'market'};
  Object.assign(s,{gate:null,nextTarget:null,rides:[],rails:[],cargo:[],knots:[],post:null,bridge:null});
  s.level={...s.level,hooks:[],anchors:[]};if(s.lanes)s.lanes=null;
  s.surfaces.length=0;s.surfaces.push(deck);
  if(wall)s.surfaces.push({x:wall,y:150,w:600,h:690,kind:'market'});
  s.enemies=[e];
  Object.assign(e,{surface:deck,x:1000,y:455,originX:1000,originY:455,hp,maxHp:hp,marked:false,cooldown:9,awake:true},rest);
  if(wall)e.x=wall-70;
  Object.assign(s.p,{x:e.x-gap,y:455,surface:deck,ground:true,face:1,safe:{x:900,y:455,surface:deck}});
  const run=(seconds,plan,watch)=>{
    const at=t=>Math.round(t*hz);
    for(let i=0;i<at(seconds);i++){update(s,plan(i/hz,t=>i===at(t)),1/hz);watch?.(s.p,e)}
  };
  cases++;
  return {s,p:s.p,e,ev,run,of:k=>ev.filter(q=>q.k===k)};
}
for(const hz of rates){
  // Up and strike throws a light foe, three taps follow him and the last
  // one drives him into the deck.
  {
    const {p,e,run,of}=stage(hz);let top=455,air=455;
    run(2.3,(t,tap)=>({up:tap(0),attack:tap(0)||tap(.35)||tap(.6)||tap(.85)}),(p,e)=>{top=Math.min(top,e.y);air=Math.min(air,p.y)});
    const hits=of('hit');
    assert.deepEqual(hits.map(h=>h.stroke).filter(k=>k!=='crash'&&k!=='quake'),['rise','air1','air2','air3']);
    assert(hits[0].launch&&hits[0].vy<-500&&top<300&&air<360);
    assert(hits[3].slam&&hits[3].last&&hits[3].power>hits[1].power);
    assert(hits[1].juggle>=1&&of('crash').length>=1);
    assert(p.ground&&e.y===455&&!e.fling);
    for(const h of hits)assert(h.power>0&&h.power<=1&&Number.isFinite(h.angle)&&Number.isFinite(h.vx));
  }
  // Heavy patrols and bosses keep their feet.
  {
    const {e,run,of}=stage(hz,{kind:'heavy',index:3});let top=455;
    run(.7,(t,tap)=>({up:tap(0),attack:tap(0)}),(p,e)=>{top=Math.min(top,e.y)});
    assert(of('hit').length===1&&top>=330&&e.hp>0);
  }
  // A held strike gathers after the third beat. A short press never does.
  {
    const {run,of}=stage(hz,{hp:90});
    run(2.6,t=>({attack:t<2.2}));
    assert.equal(of('charged').length,1);
    const cut=of('hit').find(h=>h.charged);
    assert(cut&&cut.power>.9&&cut.last);
    const quick=stage(hz,{hp:90});
    quick.run(1.4,(t,tap)=>({attack:tap(0)||tap(.3)||tap(.62)}));
    assert.equal(quick.of('charge').length,0);
    assert.deepEqual(quick.of('swing').map(h=>h.stroke),['cut1','cut2','cut3']);
  }
  // Dash, then strike: out on the far side with cover all the way.
  {
    const {p,e,run,of}=stage(hz,{gap:200});
    run(.8,(t,tap)=>({dash:tap(0),attack:tap(.05)}));
    assert(p.x>e.x&&of('through').length===1&&of('hit')[0].stroke==='through');
  }
  // A foe who cannot answer is finished with two crossing cuts.
  {
    const {p,e,run,of}=stage(hz,{hp:7,action:'stunned',duration:3,actionTime:.4});
    run(1,(t,tap)=>({attack:tap(0)}));
    const hits=of('hit').filter(h=>h.finisher);
    assert.equal(hits.length,2);assert(!hits[0].lethal&&hits[1].lethal&&hits[1].last);
    assert(e.hp<=0&&p.x>e.x-60);
  }
  // The arrow drawn to the end pierces; a tap keeps the light one.
  for(const held of [false,true]){
    const {run,of}=stage(hz,{gap:420});
    run(1.4,(t,tap)=>({bow:held?t<.9:tap(0)}));
    assert.equal(of('hit')[0].stroke==='heavyArrow',held);
    assert.equal(of('bow')[0].charged,held);
  }
  // Thrown against masonry, he hits it.
  {
    const {run,of}=stage(hz,{wall:1600,hp:60});
    run(1.4,t=>({attack:t<1}));
    assert(of('crash').some(c=>c.wall));
  }
  // A parry in the last tenth earns the perfect reply.
  {
    const {e,run,of}=stage(hz,{hp:60,action:'windup',duration:.3,actionTime:0,face:-1,move:'slash'});
    let braced=false;
    run(1.2,(t,tap)=>{
      const now=!braced&&e.action==='attack';if(now)braced=true;
      return {parry:now||!braced&&e.action==='windup'&&e.duration-e.actionTime<.03&&(braced=true),attack:braced&&of('parry').length>0&&!of('swing').length};
    });
    const parry=of('parry')[0],hit=of('hit').find(h=>h.stroke==='reply');
    assert(parry&&parry.perfect&&hit&&hit.perfect&&hit.power===1);
  }
  // The cord: a light foe comes to him, a heavy one brings him over. Striking
  // on the way in carries the blade straight through.
  {
    const {p,e,run,of}=stage(hz,{gap:330});const x=p.x;
    run(.5,(t,tap)=>({grapple:tap(.02)}));
    assert(Math.abs(p.x-x)<40&&e.x-p.x<190&&of('tether').length===1&&!p.hook);
    const heavy=stage(hz,{gap:330,kind:'heavy',index:3}),from=heavy.p.x;
    heavy.run(.75,(t,tap)=>({grapple:tap(.02),attack:tap(.2)}));
    assert(heavy.p.x>from+300&&heavy.of('through').length===1&&heavy.of('hit')[0].stroke==='through');
  }
  // A blade that lands in the air returns the leap and the dash.
  {
    const {s,p,e,run}=stage(hz);
    let fresh=false;
    run(1.2,(t,tap)=>({jump:tap(0),attack:tap(.6)}),p=>{
      if(p.ground||p.contactSwing!==p.swingId){if(!p.ground&&!fresh){p.airJump=false;p.airDash=false;p.dashCd=.5}}
      else if(!fresh){fresh=true;assert(p.airJump&&p.airDash&&!p.dashCd)}
    });
    assert(fresh);
  }
}
// Nothing here may shorten a fight by itself: over the same six seconds the
// charged route never beats the plain chain by more than a tenth.
{
  const drain=plan=>{const {e,run,s}=stage(120,{hp:900,kind:'ferryman',index:6});let hold=e.x;
    run(6,(t,tap)=>{e.x=hold;e.action='idle';e.duration=0;e.cooldown=9;e.trap=null;s.p.x=Math.min(s.p.x,hold-70);return plan(t,s)});return 900-e.hp};
  const chain=drain((t,s)=>({attack:Math.floor(t*120)%8===0}));
  const held=drain(()=>({attack:true}));
  const bow=drain((t,s)=>({bow:true}));
  console.log('Damage in 6 s: chain',chain,'held',held,'bow',bow);
  assert(held<=chain*1.1);
  assert(bow<chain);
}
console.log('Verified '+cases+' strokes, throws and tethers.');
