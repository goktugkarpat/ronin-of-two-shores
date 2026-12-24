'use strict';
// New street foes: every kind must tell, strike, be parried, dodged, shot and
// killed at every frame rate, pay once, and never leave its world.
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels.js');require('../rain/sim.js');
const {create,update,wound,levels}=RainSim,{kinds,spawn}=RainNewFoes;
const quiet=process.argv[2]!=='-v';
// A bench: two roofs, a balcony overhead and open water between.
const original=levels[0];
RainStreets.street('Bench','','roof',({floor,shelf,streetLamp})=>{
  const a=floor(0,1500,500);streetLamp(a);streetLamp(a,300);
  shelf(a,500,460,170);floor(300,1500,470);
});
const bench=levels.pop();
function lab(kind,x=800,extra={},px=500){
  levels[0]=bench;const events=[];let s;
  try{s=create(0,{},(type,d)=>events.push({type,at:s?.time,...d}))}finally{levels[0]=original}
  s.enemies.length=0;const e=kind&&spawn(s,kind,x,{surface:s.surfaces.find(b=>!b.thin&&x>=b.x&&x<=b.x+b.w+(extra.pool?300:0)),...extra});
  if(e)e.cooldown=.1;
  const p=s.p;p.x=px;p.y=500;p.surface=s.surfaces.find(b=>b.x===0&&!b.thin);p.ground=true;p.safe={x:px,y:500,surface:p.surface};
  return {s,e,p,events,first:type=>events.find(v=>v.type===type),all:type=>events.filter(v=>v.type===type)};
}
function play(w,hz,seconds,drive=()=>({}),stop=()=>false){
  const n=Math.round(hz*seconds);
  for(let i=0;i<n&&!w.s.done;i++){
    update(w.s,drive(w.s,i/hz)||{},1/hz);
    for(const e of w.s.enemies){
      assert(Number.isFinite(e.x+e.y+e.vx+e.push+e.progress),e.kind+' lost its numbers');
      assert(e.x>-400&&e.x<4400&&e.y>-900&&e.y<1400,e.kind+' left the world '+e.x+','+e.y);
      if(e.role!=='drone'&&!e.fling&&!e.air&&!e.drop&&!e.pool&&e.mode!=='back'&&e.mode!=='crash'&&e.hp>0)
        assert(Math.abs(e.y-e.surface.y)<3,e.kind+' '+e.mode+' floats at '+e.y+' over '+e.surface.y);
    }
    for(const q of w.s.shots)assert(Number.isFinite(q.x+q.y+q.vx+q.vy));
    if(stop(w.s,i/hz))return i/hz;
  }
  return null;
}
if(process.argv[2]==='iz'){
  // node tests/yeni_dusman.cjs iz <kind> [brawler]: print every change of state.
  const kind=process.argv[3],w=lab(kind,800,{...(kind==='hezarfen'?{lift:240}:{}),...JSON.parse(process.argv[5]||'{}')});let last='',n=0;w.p.hp=w.p.maxHp=20;
  play(w,120,14,process.argv[4]==='b'?s=>brawler(s):()=>({}),(s,t)=>{
    while(n<w.events.length){const v=w.events[n++];if(!['step','swing','sheathe','nock','bow'].includes(v.type))console.log('   ',t.toFixed(2),v.type,Math.round(v.x),Math.round(v.y),v.kind||'',v.move||v.source||'')}
    const e=w.e,k=[e.mode,e.action,e.move,'hp'+e.hp,e.air?'air':'',e.hidden?'hidden':''].join(' ');
    if(k!==last){console.log(t.toFixed(2),k,Math.round(e.x),Math.round(e.y),'p',Math.round(s.p.x),Math.round(s.p.y),s.p.hp);last=k}
  });process.exit();
}
const rates=[60,120,165,240];
const extra={weaver:{},hezarfen:{lift:240},chainmaw:{}};
const report={},at=kind=>kind==='kestane'?700:800; // the cart sleeps until approached
for(const kind of kinds){
  const r=report[kind]={};
  for(const hz of rates){
    // A runner who only stands there gets warned first, then hurt.
    let w=lab(kind,at(kind),extra[kind]);
    play(w,hz,12,()=>({}),s=>s.p.hp<5);
    const tell=w.events.find(v=>v.type==='windup'),hurt=w.first('hurt');
    assert(hurt,kind+' never threatens a standing runner at '+hz);
    assert(tell&&hurt.at-tell.at>.28,kind+' strikes without a readable tell '+hz+' '+(hurt.at-tell?.at));
    r.hurtAt=+hurt.at.toFixed(2);r.tell=+(hurt.at-tell.at).toFixed(2);
    assert(w.p.hp===4,kind+' double damage');
    // Damage kills it, pays one coin, removes the body.
    w=lab(kind,at(kind),extra[kind]);play(w,hz,.5);
    for(let i=0;i<40&&w.e.hp>0;i++){w.e.hidden=false;w.s.p.invulnerable=9;w.p.swingId++;w.p.combo=3;wound(w.s,w.e,3,1,100,'blade');play(w,hz,.4,()=>{w.p.invulnerable=9;return {}})}
    assert(w.e.hp<=0,kind+' cannot be cut down');
    play(w,hz,1.6);
    assert(!w.s.enemies.includes(w.e),kind+' body stays');
    assert.equal(w.all('coin').filter(c=>c.id===w.e.id).length,1,kind+' pays once');
    assert.equal(w.all('break').filter(c=>c.kind===kind).length,1);
  }
}
// The controller of a careful player: cut, guard late, keep facing.
function brawler(s){
  const p=s.p,e=s.enemies.filter(e=>e.hp>0&&!e.hidden).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0],i={};
  if(!e)return i;
  const dx=e.x-p.x,d=Math.abs(dx);
  i.move=d>110?Math.sign(dx):0;
  if(d<150&&e.y-e.stats.height<p.y-20&&e.y>p.y-150)i.attack=!p.lastAttack;
  else if(!p.duration&&d<640)i.bow=!p.lastBow;
  if(p.x>1420)i.move=-1;
  if(!p.parryCd&&(e.action==='windup'&&e.progress>.88&&d<240||e.action==='attack'&&!e.hit&&d<150||
    s.shots.some(q=>!q.friendly&&Math.hypot(q.x-p.x,q.y-p.y+70)<95)))i.parry=true;
  return i;
}
for(const kind of kinds)for(const hz of rates){
  const w=lab(kind,at(kind),extra[kind]);w.p.maxHp=w.p.hp=40;
  const t=play(w,hz,45,brawler,s=>!s.enemies.some(e=>e.hp>0));
  assert(t!==null,kind+' could not be beaten at '+hz+' hp '+w.e.hp+' '+w.e.mode);
  (report[kind].beaten??=[]).push(+t.toFixed(1));(report[kind].cost??=[]).push(40-w.p.hp);
}
// Signature answers -------------------------------------------------------
for(const hz of rates){
  // Hound: crosses the water after a runner, unless a closed fight holds it.
  for(const held of [false,true]){
    const w=lab('kangal',1300,{},1900);w.p.y=470;w.p.surface=w.s.surfaces.find(b=>b.x===1800);
    w.p.maxHp=w.p.hp=60;if(held)w.e.fight=9;
    play(w,hz,5,()=>{if(held)w.s.arena={n:9,x0:200,x1:1950,y:500,top:0,plan:[[]],wave:0,next:0,early:0,at:0,edgeAt:0,kind:'scan',state:'live'};w.p.invulnerable=1;return {}});
    assert.equal(w.p.surface?.x,1800);assert.equal(w.e.surface.x,held?0:1800,'hound deck '+held);
  }
  // Spider: finds the balcony, an arrow drops it on its back, it climbs home.
  {
    const w=lab('weaver',800);play(w,hz,.2);assert.equal(w.e.mount,'ceiling');assert.equal(w.e.y,170+34+64);
    wound(w.s,w.e,1,1,50,'bow');play(w,hz,.7);assert.equal(w.e.mode,'back');assert.equal(w.e.y,500);
    w.p.x=60;play(w,hz,6,()=>{w.p.invulnerable=1;return {}});assert.equal(w.e.role,'drone');assert(w.e.y<420);
    const wall=lab('weaver',0,{wall:1,lift:-100});play(wall,hz,3,()=>({}));assert.equal(wall.e.mount,'wall');assert.equal(wall.e.x,1522);
  }
  // Rod: the line drags, a cut frees, a guard reels the fisher in.
  {
    let w=lab('angler',860);play(w,hz,6,()=>({}),()=>w.e.reel);assert(w.e.reel,'no catch');
    const x=w.p.x;play(w,hz,.4);assert(w.p.x>x+70,'no drag '+(w.p.x-x));
    assert.equal(w.s.trick?.text,'Cut the line');
    play(w,hz,.5,()=>({attack:!w.p.lastAttack}),()=>!w.e.reel);assert.equal(w.e.lineHow,'cut');assert.equal(w.e.action,'stunned');assert.equal(w.p.hp,5);
    w=lab('angler',860);play(w,hz,6,()=>({}),()=>w.e.reel);play(w,hz,.15);
    const ex=w.e.x;play(w,hz,.4,(s,t)=>({parry:t===0}));assert.equal(w.e.lineHow,'yank');assert(w.e.x<ex-60);
  }
  // Wing rider: an arrow grounds it, open water swallows it.
  {
    let w=lab('hezarfen',760,{lift:240},520);play(w,hz,.6);assert.equal(w.e.mode,'air');
    wound(w.s,w.e,1,1,50,'bow');play(w,hz,1.4);assert.equal(w.e.mode,'ground');assert.equal(w.e.y,500);
    w=lab('hezarfen',760,{lift:240},520);play(w,hz,.6);w.e.x=1650;w.e.surface=bench.platforms[0];wound(w.s,w.e,1,1,0,'bow');
    play(w,hz,2);assert(w.first('splash'));assert.equal(w.all('coin').length,1);
  }
  // Porter: the tray stops a light cut, a dive drops the boy, both pay.
  {
    const w=lab('hamal',700);play(w,hz,.3);w.e.action='idle';w.e.face=-1;w.p.combo=1;const hp=w.e.hp;
    wound(w.s,w.e,2,1,50,'blade');assert.equal(w.e.hp,hp);
    w.p.plungeSwing=++w.p.swingId;wound(w.s,w.e,3,1,50,'blade');
    assert(w.s.enemies.some(e=>e.kind==='cirak'));assert.equal(w.e.stats.height,176);
    play(w,hz,.2);assert.equal(w.e.action,'stunned');
    play(w,hz,3,()=>{w.p.invulnerable=1;return {}});
    const boy=w.s.enemies.find(e=>e.kind==='cirak');assert.equal(boy.y,500);
  }
  // Cart: an arrow from afar sets it off, and it takes the guard with it.
  {
    const w=lab('kestane',900,{},200),g=spawn(w.s,'cirak',980,{surface:w.e.surface});g.cooldown=9;
    play(w,hz,.1);wound(w.s,w.e,2,1,50,'bow');play(w,hz,1);
    assert(w.first('blast'));assert(g.hp<=0,'bystander survived');assert.equal(w.p.hp,5);assert.equal(w.all('coin').length,2);
    const k=lab('kestane',640,{},540);k.e.hp=5;play(k,hz,.05);k.p.combo=3;wound(k.s,k.e,3,1,50,'blade');
    play(k,hz,.6);assert(k.e.x>820,'kick '+k.e.x);
  }
  // Top: blades refuse a cut while it whirls; a guard breaks the spin.
  {
    let w=lab('topac',700);play(w,hz,6,()=>({}),()=>w.e.action==='attack');
    const hp=w.e.hp;w.p.combo=1;wound(w.s,w.e,2,1,50,'blade');assert.equal(w.e.hp,hp);
    wound(w.s,w.e,2,1,50,'parry');play(w,hz,.05);assert.equal(w.e.action,'stunned');assert(w.e.hp<hp);
  }
  // Eel: cannot be hit under the boards, a pool eel rises through the gap.
  {
    let w=lab('chainmaw',800);play(w,hz,.1);assert(w.e.hidden);const hp=w.e.hp;wound(w.s,w.e,5,1,1,'blade');assert.equal(w.e.hp,hp);
    w=lab('chainmaw',1650,{pool:{x0:1520,x1:1780,y:700}},1470);
    play(w,hz,8,()=>({}),()=>w.e.mode==='leap');assert.equal(w.e.mode,'leap');
    play(w,hz,2);assert(w.all('splash').length>=2);
  }
  // Mosaic: a light cut scatters it behind the runner.
  {
    const w=lab('tessera',640);play(w,hz,1.4,()=>{w.p.invulnerable=1;return {}});
    w.e.action='idle';w.e.mode='';w.e.scatterNext=0;w.p.combo=1;w.p.face=1;const side=Math.sign(w.e.x-w.p.x);
    wound(w.s,w.e,2,1,50,'blade');play(w,hz,.3);assert(w.e.hidden);play(w,hz,.4);
    assert.equal(Math.sign(w.e.x-w.p.x),-side);assert(!w.e.hidden);
  }
}
// Two waves in a closed fight: every kind gets in, can be beaten, and the
// street opens behind it. Same bench, now with an arena on the first roof.
RainStreets.street('Ring','','roof',({floor,streetLamp,arena})=>{
  const a=floor(0,1900,500);streetLamp(a);streetLamp(a,300);arena(a.x+300,a.x+1500,{waves:[['guard'],['guard']]});floor(300,1500,470);
});
const ring=levels.pop();
for(const kind of kinds)for(const hz of [60,120]){
  const events=[];levels[0]=ring;let s;
  try{s=create(0,{},(type,d)=>events.push({type,at:s?.time,...d}))}finally{levels[0]=original}
  s.enemies.length=0;const p=s.p,a=s.arenas[0];a.plan=[[kind],[kind,kind]];
  p.x=650;p.y=500;p.surface=s.surfaces.find(b=>b.x===0);p.ground=true;p.safe={x:650,y:500,surface:p.surface};
  const w={s,p,events};let seen=0;
  play(w,hz,.2);assert(s.arena,kind+' arena did not close');
  for(let i=0;i<240&&s.arena;i++){
    play(w,hz,.25,()=>{p.invulnerable=9;return {}});
    for(const e of s.enemies)if(e.fight===a.n&&e.hp>0&&!e.entry&&!e.hidden&&e.whole!==0){
      seen=Math.max(seen,s.time);assert(e.x>=a.x0-60&&e.x<=a.x1+60,kind+' outside the fight at '+e.x);
      if(i>5){p.combo=3;p.swingId++;wound(s,e,3,1,60,'blade')}
    }
  }
  assert(seen,kind+' never showed itself');
  assert(!s.arena&&a.state==='done'&&s.cleared,kind+' keeps the fight shut: '+s.enemies.filter(e=>e.hp>0).map(e=>e.kind+':'+e.mode+':'+e.action+':'+e.hp+(e.hidden?':hidden':'')));
  assert.equal(events.filter(v=>v.type==='arenaclear').length,1);
}
if(!quiet)console.table(report);
console.log('Yeni düşmanlar: '+kinds.size+' tür, '+rates.length+' kare hızı, hepsi geçti');
