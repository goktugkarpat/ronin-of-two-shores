'use strict';
// Chapter III: ordinary controls drive the production simulator, including
// every entry, second wave, projectile and closed street. No audio device.
const assert=require('node:assert/strict');
global.window=global;
// Substitute just the decoded cart plate. Its wheels, cable, suspension,
// chains and magnet should use the same rig here as in a browser.
let cartPlates=0;
global.RainMortalSkins={
  ready:{then(fn){fn()}},draw(){return false},
  tool(c,key,x,y,w,h){assert.equal(key,5);assert([x,y,w,h].every(Number.isFinite));cartPlates++}
};
require('../rain/levels.js');
require('../rain/sim.js');
const sim=RainSim, kinds=Array.from(RainFoes3.kinds);
const rates=[60,120,165,240],{abs,sign}=Math;
assert.equal(kinds.length,14);
const districts=sim.levels.slice(14,21);
const snapshot=()=>JSON.stringify(districts.map(q=>[q.hooks,q.crossings,q.breakwalls,q.pipes,q.shadows]));
const pristine=snapshot();

// An isolated lane with two balconies. The same difficulty and hitboxes
// used on the corresponding street apply to its residents here.
RainStreets.street('Test lane','','roof',t=>{
  const a=t.floor(0,2210,500);
  t.streetLamp(a,95);t.perch(a,546,164,362,'balcony');t.perch(a,971,186,362,'balcony');
});
const lane=sim.levels.pop();
function start(index){
  const events=[];
  let s;
  s=sim.create(index,{},(type,data)=>events.push({type,at:s?.time,...data}));
  return {s,p:s.p,events,all:type=>events.filter(q=>q.type===type)};
}
function stand(w,x,b){
  Object.assign(w.p,{x,y:b.y,ground:true,surface:b,safe:{x,y:b.y,surface:b}});
}
function lab(kind,dx=280,extra={}){
  const index=14+Math.floor(kinds.indexOf(kind)/2),saved=sim.levels[index];
  const b=lane.platforms[0],spot={id:'trial',kind,surface:b,x:840,y:kind==='beetle'?380:500};
  sim.levels[index]={...lane,encounters:[spot],...extra};
  let w;
  try{w=start(index)}finally{sim.levels[index]=saved}
  stand(w,840-dx,b);
  w.e=w.s.enemies[0];
  return w;
}
function watch(w,hz,seconds,drive=()=>({}),stop=()=>false){
  const {s,p}=w;
  for(let i=0;i<Math.round(seconds*hz)&&!s.done;i++){
    sim.update(s,drive(w,i/hz)||{},1/hz);
    assert(Number.isFinite(p.x+p.y+p.vx+p.vy));
    for(const e of s.enemies){
      assert(Number.isFinite(e.x+e.y+e.vx+e.vy+e.push+e.progress+e.stats.height),e.kind+' left the world');
      assert(e.stats.height>0);
    }
    for(const q of s.shots)assert(Number.isFinite(q.x+q.y+q.vx+q.vy));
    if(stop(w))return i/hz;
  }
}
function duel({p,e},t,blade){
  const d=abs(e.x-p.x),dir=sign(e.x-p.x)||p.face,i={};
  if(t===0&&e.kind==='soundhound')i.move=1;
  if(blade){
    if(d>108)i.move=dir;
    if(d<155&&e.y-p.y>=-153){i.attack=!p.lastAttack;if(dir!==p.face)i.move=dir}
    if(e.kind==='beetle'&&d<180&&e.y-p.y<-120&&p.ground)i.jump=true;
    if(e.action==='windup'&&e.progress>.85&&d<195&&!p.dashCd&&!p.duration)i.dash=true;
  }else{
    if(p.face!==dir||d>501)i.move=dir;
    if(p.energy>=21&&!p.duration)i.bow=!p.lastBow;
    if(d<150&&e.action==='windup'&&e.progress>.83&&!p.dashCd)i.dash=true;
  }
  return i;
}
for(const hz of rates)for(const kind of kinds){
  const key=kind+' '+hz;
  let w=lab(kind);
  const steps=(_,t)=>({move:kind==='soundhound'&&t<.3?1:0});
  const t=watch(w,hz,7,steps,({p})=>p.hp<5);
  assert(t,key+' never attacks');
  assert(t-w.all('windup')[0].at>.34,key+' has no warning');
  assert.equal(w.p.hp,4);
  for(const move of ['parry','dash']){
    w=lab(kind);
    watch(w,hz,t+.15,(a,z)=>({...steps(a,z),[move]:z>=t-.1&&z<t-.05}));
    assert.equal(w.p.hp,5,key+' '+move);
    assert(w.all(move).length,key+' no '+move);
    if(move==='parry'&&kind==='ram')assert.equal(w.e.shield,false);
  }
  for(const blade of [true,false]){
    w=lab(kind);
    const finish=watch(w,hz,19,(w,t)=>duel(w,t,blade),({e})=>!e.hp);
    assert(finish&&w.p.hp,key+(blade?' blade':' bow'));
    watch(w,hz,1.7);
    assert(!w.s.enemies.includes(w.e),key+' body stays');
    assert.equal(w.all('coin').filter(q=>q.id==='trial').length,1,key+' reward');
    assert.equal(w.all('break').length,1);
    assert.equal(w.all(blade?'bow':'swing').length,0);
    assert.equal(w.all('parry').length,0);
  }
}

// Both waves, default health, no upgrades. The only movement assistance is
// taking position inside the entrance before the shutters close.
function arena(index,hz,blade){
  const w=start(index),{p,s}=w,a=s.arenas[0],x=a.x0+160;
  const floor=s.surfaces.find(b=>b.x<=x&&b.x+b.w>=x&&b.y===a.y&&!b.thin);
  stand(w,x,floor);
  const homes=s.rides.map(o=>o.x),startHooks=s.level.hooks.slice(),surfaces=s.surfaces.slice();
  const key=[index,hz,blade?'blade':'bow'].join(' ');
  watch(w,hz,48,(_,t)=>{
    const crew=s.enemies.filter(o=>o.fight===a.n&&o.hp>0&&!o.hidden&&!o.entry);
    if(!crew.length)return;
    const rank=o=>abs(o.x-p.x)+abs(o.y-p.y)*.82;
    const e=w.e=crew.sort((a,b)=>rank(a)-rank(b))[0];
    const i=duel(w,t,blade);
    if(p.ground&&p.surface?.thin&&p.y<e.y-117){i.down=true;i.jump=true}
    if(!blade){
      for(const foe of crew){
        const d=foe.x-p.x;
        if(foe.action==='attack'&&!foe.hit&&['rush','hook','lunge','glass'].includes(foe.move)&&abs(d)<159&&!p.dashCd)
          return {dash:true,move:sign(d)};
        if(foe.action==='windup'&&['stitch','root','screen'].includes(foe.move)&&foe.progress>.78&&p.ground)i.jump=true;
      }
      for(const q of s.shots)if(!q.friendly&&q.vx){
        const until=(p.x-q.x)/q.vx;
        if(until>0&&until<.155&&!p.dashCd)return {move:-sign(q.vx),dash:true};
      }
    }
    return i;
  },()=>a.state==='done'||!p.hp);
  assert.equal(a.state,'done',key+' stuck at wave '+a.wave);
  assert.equal(s.arena,null);
  assert(p.hp,key+' lethal exchange');
  assert.equal(w.all('arenawave').length,a.plan.length);
  assert.equal(w.all('arenaclear').length,1);
  assert.equal(w.all(blade?'bow':'swing').length,0);
  assert.equal(w.all('parry').length,0);
  for(const list of ['pins','ties','scrap'])assert.equal(s.foes3[list].length,0,key+' stray '+list);
  assert(!s.shots.some(q=>q.mortal),key+' late shot');
  assert.deepEqual(s.level.hooks,startHooks,key+' stray hook');
  assert(s.surfaces.every(o=>surfaces.includes(o)),key+' stray step');
  for(let i=0;i<s.rides.length;i++){
    assert(!s.rides[i].heldBy3,key+' stuck balcony');
    if(s.rides[i].kind==='balcony'&&!s.rides[i].move)assert.equal(s.rides[i].x,homes[i]);
  }
  watch(w,hz,.18);
  assert(p.hp,key+' last shot after opening');
}
for(const hz of rates)for(let i=14;i<=20;i++)for(const blade of [true,false])arena(i,hz,blade);
assert.equal(snapshot(),pristine,'live objects escaped into level definitions');
console.log('Chapter III: '+14*2*rates.length+' duels, '+7*2*rates.length+' two-wave arenas, blade and bow independently');

// Signature counters. Each trial uses the same inputs and timing at every rate.
for(const hz of rates){
  const walls=[{x:638,y:500},{x:496,y:500}];
  let w=lab('ram',475,{breakwalls:walls});
  watch(w,hz,2.5,()=>({move:1}));
  assert(w.s.flair&&w.all('coin').filter(o=>o.flair==='ram').length===1,'double breach pays once');
  assert(w.s.foes3.walls.every(q=>!q.hp&&!w.s.surfaces.includes(q.body)));
  w=lab('ram',475,{breakwalls:walls});
  assert.equal(RainFoes3.shell(w.s,w.e.x,w.e.y),1);
  assert.equal(RainFoes3.shell(w.s,w.e.x,w.e.y),0);
  assert.equal(w.e.shield,false);
  assert.equal(w.e.action,'stunned');
  assert(!w.s.flair,'artillery is not a charge');
  // The wall remains a real obstacle even when the ram has fallen.
  w=lab('ram',672,{breakwalls:[{x:464,y:500},{x:563,y:500}]});
  w.e.cooldown=12;
  watch(w,hz,1.4,()=>({move:1}));
  assert(w.p.x<440&&w.s.foes3.walls.every(q=>q.hp));
  watch(w,hz,1.6,()=>({move:1,attack:true}));
  assert(w.p.x>500&&w.s.foes3.walls.every(q=>!q.hp));

  w=lab('beetle',341);
  watch(w,hz,.64,(_,t)=>({grapple:t===0,attack:t>.13&&t<.16}));
  assert(w.p.freshSwing&&w.p.airDash&&w.p.airJump&&w.e.hp<w.e.maxHp);

  w=lab('spool',341);
  watch(w,hz,.83);
  const pair=w.s.foes3.ties[0].pairs;
  assert(pair.every(q=>q.picked&&q.o.heldBy3&&(q.x0-q.o.x)*q.side>32));
  assert.equal(lane.crossings[0].x,546,'pull moved the original balcony');
  w=lab('spool',341);
  watch(w,hz,1.63,(_,t)=>({up:true,bow:t>.68&&t<.715}));
  assert(w.e.action==='stunned'&&!w.s.foes3.ties.length);
  assert(w.s.rides.every(b=>!b.heldBy3&&b.x===b.startX));
  // A street without balconies uses two temporary ledges.
  w=lab('spool',341,{crossings:[]});
  watch(w,hz,.85);
  const racks=w.s.foes3.ties[0].pairs.map(q=>q.o);
  assert(racks.every(b=>w.s.surfaces.includes(b)&&b.unsafe));
  watch(w,hz,1.5);
  assert(racks.every(b=>!w.s.surfaces.includes(b)));

  w=lab('needle',341);
  watch(w,hz,2,(_,t)=>({jump:t>=1&&t<1.05}));
  const hook=w.s.foes3.pins[0];
  assert(hook&&w.s.level.hooks.includes(hook)&&!lane.hooks.includes(hook));
  assert(RainParkour.anchorFor(w.s,-1)===hook);
  watch(w,hz,.02,()=>({move:-1,grapple:true}));
  assert.equal(w.p.hook.anchor,hook);
  watch(w,hz,4.8);
  assert(!w.s.level.hooks.includes(hook));

  // The second rivet clips the final milliseconds of the dash. Neither
  // projectile may hurt the runner when the dash ends behind it.
  w=lab('riveter');
  watch(w,hz,2.9,(_,t)=>({dash:t>=1.4&&t<1.45}));
  const plates=w.s.foes3.pins.map(o=>o.b);
  assert.equal(w.p.hp,5);assert.equal(plates.length,2);
  assert(plates.every(o=>w.s.surfaces.includes(o)&&o.unsafe));
  const first=plates[0];
  const on=watch(w,hz,1.65,(_,t)=>({jump:t>.42&&t<.45,move:w.p.x>first.x+first.w*.58?-1:0}),
    ()=>w.p.surface===first);
  assert(on&&w.p.hp===5,'could not land on the cooled rivet');
  watch(w,hz,3.83);
  assert(plates.every(o=>!w.s.surfaces.includes(o)&&o!==w.p.surface));

  w=lab('scrapper',341);
  watch(w,hz,1.17,(_,t)=>({grapple:t>.49&&t<.56}));
  assert.equal(w.e.action,'stunned');
  assert(w.e.hp<=w.e.maxHp/2&&!w.s.foes3.scrap.length&&!w.s.level.hooks.some(q=>q.hot));

  // A burst plate from a nearby guard feeds the second chamber. The two
  // notices can occur on the same frame and both shots must still launch.
  w=lab('riveter',341);
  const cart=sim.enlist(w.s,{id:'helper',kind:'scrapper',surface:w.e.surface,x:935,y:500},9);
  w.s.enemies.push(cart);
  watch(w,hz,2.12,(_,t)=>({bow:t===0}));
  assert(cart.plan.cold&&w.e.shed);
  assert.equal(w.all('fire').filter(o=>o.kind==='scrapper').length,2);
  assert(!w.s.foes3.scrap.length,'spent scrap never retired');

  w=lab('facade',341);
  watch(w,hz,1.3,(_,t)=>({bow:t>.32&&t<.4}));
  assert.equal(w.e.glass,false);assert.equal(w.e.action,'stunned');
  w=lab('echo',341);
  watch(w,hz,1.53,(_,t)=>({attack:t===0,dash:t>.58&&t<.63}));
  assert(w.e.move==='repeat'&&w.e.plan.record.x<w.p.x-210&&w.p.hp===5,'blade copy followed the dash');
  w=lab('echo',400);
  watch(w,hz,1.5,(_,t)=>({bow:t===0,aim:-1.17,move:t>.58?-1:0}));
  const shot=w.s.shots.find(o=>o.mortal==='memory');
  assert(shot&&abs(Math.atan2(shot.vy,shot.vx)+1.17)<.001,'lost the manual aim angle');

  w=lab('soundhound');
  watch(w,hz,2.9);assert(!w.e.attackNumber&&w.p.hp===5,'standing still made noise');
  w=lab('soundhound',548,{pipes:[{x:493,y:378}]});
  watch(w,hz,2,(_,t)=>({bow:t===0,up:true}));
  assert(w.e.action==='stunned'&&abs(w.e.x-493)<58&&w.p.hp===5);
  w=lab('burrower');
  watch(w,hz,.93);assert(w.e.stats.height<w.e.bodyHeight*.35);
  watch(w,hz,.83);assert(w.e.stats.height===w.e.bodyHeight&&w.e.openUntil>w.s.time);

  w=lab('lamplighter',341,{shadows:[{x:478,y:500,w:174}]});
  watch(w,hz,2);assert(w.p.hp===5&&!w.all('snare').length,'light caught a sheltered player');
  w=lab('lamplighter',341);
  watch(w,hz,1.43,(_,t)=>({up:true,bow:t>.68&&t<.715}));
  assert(w.e.darkUntil>w.s.time&&w.e.action==='stunned');
  w=lab('halfprint',341);
  watch(w,hz,1.16,(_,t)=>({bow:t===0}));
  assert(w.e.hp===w.e.maxHp-4&&w.e.print<.25);
  watch(w,hz,4.65);assert.equal(w.e.print,1);
}

// Check that paint paths are finite and isolated. A projection may reuse a
// portrait but must never enter the enemy list or cast a physical shadow.
{
  const verify=(...args)=>{for(const n of args)if(typeof n==='number')assert(Number.isFinite(n))};
  global.Path2D=class{
    constructor(path){
      if(typeof path==='string')assert(!/NaN|Infinity/.test(path));
      return new Proxy(this,{get:(obj,key)=>obj[key]??verify});
    }
  };
  const gradient=(...v)=>{verify(...v);return {addColorStop:verify}};
  const stack=[];
  const c=new Proxy({
    globalAlpha:1,
    save(){stack.push(this.globalAlpha)},
    restore(){assert(stack.length);this.globalAlpha=stack.pop()},
    createLinearGradient:gradient,createRadialGradient:gradient
  },{get:(obj,k)=>obj[k]??verify});
  const art=RainMortalArt.draw,drawn=[];
  RainMortalArt.draw=(c,id,t,pose,lag,opts)=>{
    drawn.push({id,t,pose,lag,opts});
    for(const x of [pose,lag,opts.turn,opts.walk,opts.brace,opts.air,opts.land,opts.sprint,opts.recover])
      assert(x>=-1e-6&&x<=1.000001,id+' invalid pose '+x);
    assert(opts.height>0&&abs(opts.face)===1);
    if(opts.aim!=null)verify(opts.aim);
    return art(c,id,t,pose,lag,opts);
  };
  const F={draw:()=>1,lift:()=>82,tell:()=>12,pin:()=>3,projectile:()=>5};
  RainFoes3.join(F);
  assert.equal(F.draw(c,{kind:'guard'},0),1);
  let frames=0;
  for(const kind of kinds){
    const w=lab(kind,341),{e,s}=w;
    let warned=false,fired=false;
    watch(w,120,3.7,(_,t)=>{
      const every=Math.round(t*120)%11===0;
      if(e.action==='windup')warned=true;
      if(e.action==='attack')fired=true;
      if(every){
        const before=s.enemies.length;
        drawn.length=0;
        for(const layer of RainBoss.layers)layer.back?.(c,s,0);
        F.tell(c,e,s.time);F.draw(c,e,s.time,s.time);
        for(const layer of RainBoss.layers)layer.front?.(c,s,0);
        const fake=(kind==='ticket'?2:kind==='projector'?1:0);
        if(fake&&e.action==='windup')assert.equal(drawn.length,1+fake,kind+' projections');
        if(kind==='ticket'&&drawn.length>1)for(const q of drawn)assert.deepEqual(q,drawn.at(-1),'inspector duplicate desynchronised');
        assert.equal(s.enemies.length,before);
        for(const q of s.shots)F.projectile(c,q,s.time);
        assert.equal(stack.length,0,kind+' unbalanced save/restore');
        frames++;
      }
      return {move:kind==='soundhound'&&t<.35?1:0};
    });
    assert(warned&&fired,kind+' draw test missed an attack');
  }
  RainMortalArt.draw=art;
  assert(cartPlates>60,'scrapper plate missing');
  console.log(frames+' rig frames and live warning paths checked');
}

// No output device, timers or network. Validate each scheduled voice against
// the game's sample table and the same warning events used by the renderer.
global.location={search:'?sessiz'};
let opened=0;
global.AudioContext=class{constructor(){opened++}};
require('../rain/mortal-foley.js');
require('../rain/audio.js');
Sound.start();Sound.mute(true);Sound.mute(false);
assert.equal(opened,0,'capture mode opened an audio device');
const bankText=require('node:fs').readFileSync(require.resolve('../rain/audio.js'),'utf8');
const samples=JSON.parse(bankText.match(/const cuts=(\{[^\n]+\});/)[1]);
const calls=[];
const finite=(...args)=>args.forEach(x=>assert(Number.isFinite(x)));
const bank={
  fx:{},room:{},
  place(d,dir){return {pan:dir*.77,near:.89}},
  sample(key,t,g,o){
    assert(samples[key]||samples[key+'1'],'unknown sample '+key);
    finite(t,g,o.pan,o.to,o.rate,o.hold,o.rank);
    assert(o.rate>0&&g>0&&g<1&&o.hold>0);
    calls.push(['cut',key,t,g,o.rate]);
  },
  note(bus,t,w,f,end,seconds,g,attack,pan){
    assert.equal(bus,this.fx);finite(t,f,end,seconds,g,attack,pan);
    assert(f>0&&end>0&&seconds>0&&g>0&&g<.2&&abs(pan)<=1);
    calls.push(['tone',t,w,f,end,seconds,g]);
  },
  hiss(bus,t,f,end,seconds,g,q,pan){
    assert.equal(bus,this.room);finite(t,f,end,seconds,g,q,pan);
    assert(f>0&&end>0&&q>0&&seconds>0&&g>0&&g<.35&&abs(pan)<=1);
    calls.push(['air',t,f,end,seconds,g]);
  },
  duck(t,depth,span){finite(t,depth,span);assert(depth>0&&depth<=1&&span>0)}
};
function cue(name,data){
  assert.equal(Sound.events[name],name,'unmapped sound '+name);
  calls.length=0;
  assert(RainMortalFoley.play(name,data,.02,bank),name+' '+data.kind+' '+data.name);
  assert(calls.some(q=>q[0]!=='cut'),'no fallback for '+name+' '+data.kind);
  assert(calls.length<=8,'excess voices on '+name);
  return JSON.stringify(calls);
}
const warnings=new Set();
for(const kind of kinds){
  const w=lab(kind);
  watch(w,120,3,(_,t)=>({move:kind==='soundhound'&&t<.3?1:0}));
  const event=w.all('windup')[0];
  warnings.add(cue('windup',event));
  for(const e of w.events)if(['fire','bound','paws','snare','snap','pop'].includes(e.type))cue(e.type,e);
}
assert.equal(warnings.size,14,'indistinguishable street warnings');
for(const phase of ['load','lock','impact'])cue('wallGun',{phase});
const whistles=move=>JSON.parse(cue('windup',{kind:'rauf',move})).filter(q=>q[0]==='tone'&&q[3]===1253);
const short=whistles('ports'),long=whistles('heel');
assert(short.length===2&&short[1][1]-short[0][1]>.25&&short[0][5]<.3);
assert(long.length===1&&long[0][5]>1);
cue('bossCue',{kind:'rauf',name:'horn'});
cue('bell',{street:true});
for(const [kind,moves] of Object.entries({
  siege:'sight lock piston',nermin:'stitch vault',rauf:'ports heel salvo engine',
  leyla:'onair broadcast',kenji:'record split shoulder',suna:'listen lower water',sinan:'focus shadow shoulder'
})){
  for(const move of moves.split(' '))cue('windup',{kind,move});
  cue('bossOpen',{kind});cue('bossFall',{kind});
}
for(const name of 'gear tick clang lock mortar plant march leap whirl throw taut castoff horn gate catch gallery dud rumble swell anchor torch eyes charge steel whoosh shade hiss roar splash overdue deck cloth sweepLow stile crack'.split(' ')){
  cue('bossCue',{kind:'sinan',name});
}
for(const name of 'crack collapse land gallery anchor coal beam steel swell'.split(' '))cue('bossImpact',{kind:'siege',name});
assert.equal(RainMortalFoley.play('windup',{kind:'hunter'},.02,bank),false);
assert.equal(RainMortalFoley.play('bossCue',{kind:'collector',name:'tick'},.02,bank),false);
console.log('All street warnings, wall gun and boss moves checked silently');
