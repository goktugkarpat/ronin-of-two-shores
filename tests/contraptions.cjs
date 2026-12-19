// Node-only checks for opt-in journeys, including abandoned and failed rides.
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels.js');
require('../rain/sim.js');
require('../rain/techniques.js');
require('../rain/contraptions.js');
function feed(m){
  switch(m.kind){
    case 'swing':return {move:Math.sign(m.v)||1,jump:m.charge===1};
    case 'prism':return {move:Math.abs(m.course[m.index]-m.angle)>.028?Math.sign(m.course[m.index]-m.angle):0};
    case 'reflect':return {parry:m.cursor>.79&&m.cursor<.85};
    case 'hoist':return {bow:Math.cos(m.angle)>.93};
    default:{
      const d=m.course[m.index];
      return {up:d===-1,down:d===1};
    }
  }
}
let count=0;
for(const hz of [60,120,165,240])for(let j=0;j<14;j++){
  const events=[];
  const s=RainSim.create(j,{},(event,d)=>events.push([event,d]));
  const tick=input=>RainSim.update(s,input,1/hz);
  const p=s.p;
  tick({});
  const m=s.machine,label=j+' '+m.title+' '+hz;
  assert(m.start&&m.dock,label);
  for(const e of s.enemies)if(e.marked&&e.x<m.x)e.hp=0;
  s.gate=null;
  const spawn=()=>Object.assign(p,{x:m.x,y:m.y,surface:m.start,ground:true,action:'idle',duration:0,invulnerable:.55});
  function mount(){
    spawn();tick({});
    for(let n=0;n<hz*.4&&!m.active;n++)tick({up:true});
    assert(m.active,label+' start');
  }
  mount();tick({dash:true});
  for(let n=0;n<hz*2&&m.active;n++)tick({});
  assert(!m.active&&!m.done&&!p.machineMounted&&p.surface===m.start,label+' cancel');
  mount();
  for(let n=0;n<hz*16&&m.active;n++)tick({});
  assert(!m.active&&!m.done&&!p.machineMounted&&p.surface===m.start,label+' retry');
  mount();
  for(let n=0;n<hz*16&&m.active;n++){
    tick(feed(m));
    assert(Number.isFinite(p.x+p.y+p.vx+p.vy)&&p.y<=620,label+' position');
  }
  assert(!m.active&&m.done&&!p.machineMounted,label+' failed '+m.score+' '+m.index);
  assert.equal(p.surface,m.dock,label);
  const reward=events.filter(([t])=>t==='machine');
  assert.equal(reward.length,1,label);
  assert(reward[0][1].perfect,label+' imperfect '+m.score);
  spawn();for(let n=0;n<hz*.3;n++)tick({up:true});
  assert(!m.active,label+' duplicate');
  count++;
}
console.log(count+' rides with cancellation, no input failure, perfect retry and reward lock passed.');

// Exercise each main-path reaction without the optional launcher.
let checks=0;
for(const hz of [60,120,240])for(let j=0;j<14;j++){
  const s=RainSim.create(j),p=s.p;
  s.enemies=[];s.gate=null;s.nextTarget=null;
  const tick=i=>RainSim.update(s,i,1/hz);
  tick({});
  const spawn=(b,x)=>Object.assign(p,{x,y:b.y,surface:b,ground:true,airJump:true,airDash:true,
    drift:0,wall:0,hook:null,progress:0,duration:0,action:'idle',vx:0,vy:0,face:1});
  for(const z of s.streetWorks.pieces){
    const b=z.decks?.[0],label=[j,hz,z.type].join(' ');
    if(z.type==='train'){
      spawn(b,b.x+.5*b.w);b.active=true;
      for(let t=0;t<5*hz&&!b.docked;t++)tick({down:true});
      assert(z.bars.every(a=>a.pass),label);
      assert(b.docked,label+' transit');
    }else if(z.type==='lock'){
      const deck=s.level.platforms.find(b=>!b.thin&&b.x<=z.start+225&&b.x+b.w>=z.start+225);
      spawn(deck,z.start+225);
      for(let t=0;t<3*hz&&!z.done;t++)tick({parry:z.ball&&z.ball.x-p.x<121});
      assert(z.done&&p.riposteUntil>s.time,label);
    }else if(z.type==='bells'){
      const h=z.hook;
      spawn(h.left,h.left.x+h.left.w-73);
      tick({grapple:true});
      let count=0;
      for(let t=0;t<hz*2&&p.hook;t++){
        const press=count<2&&z.bells[count].x-p.x<103;
        tick({attack:press});
        if(press)count++;
      }
      assert(z.hit,label+' double chime at '+h.x);
      for(let t=0;t<hz*.25&&!p.ground;t++)tick({});
      assert(p.surface===h.right,label+' landing');
    }else if(z.type==='zip'){
      const r=z.rail;
      spawn(r.left,r.x);
      tick({grapple:true});
      for(let t=0;t<hz*2&&p.hook;t++)tick({up:true});
      assert(z.tripped,label+' upper branch');
      for(let t=0;t<hz*.25&&!p.ground;t++)tick({});
      assert(p.surface===r.right,label+' landing');
    }else if(z.type==='ice'){
      spawn(b,b.x+43);
      for(let t=0;t<hz&&p.surface===b;t++)tick({up:true,move:1});
      assert(b.skim&&p.vy<0&&p.x>b.x+b.w,label);
    }else{
      spawn(b,b.x+b.w*.5);
      tick({up:true,jump:true,move:1});
      assert(b.spent&&p.airJump&&p.vy<0,label+' gust');
      for(let t=0;t<hz*1.7&&!p.ground;t++){
        tick({move:1});
        assert(p.y>=76&&p.hp>0,label+' safe arc');
      }
    }
    checks++;
  }
}
console.log(checks+' street action checks passed.');

// Actual patrols downstream of each span. A single sustained attack never
// awards both chimes. A pair of taps discharges the wave without damage.
let pairs=0;
for(const hz of [60,90,120,144,165,200,240])for(let j=0;j<14;j++){
  const base=RainSim.create(j);
  RainSim.update(base,{},1/hz);
  for(const spot of base.streetWorks.pieces.filter(z=>z.type==='bells')){
    for(const pair of [true,false]){
      const s=RainSim.create(j),p=s.p;
      RainSim.update(s,{},1/hz);
      const z=s.streetWorks.pieces.find(a=>a.hook?.x===spot.hook.x),b=z.hook.left;
      s.enemies=s.enemies.filter(e=>e.x>z.hook.x);s.gate=null;
      const patrol=s.enemies.find(e=>e.x<=z.end);
      assert(patrol,j+' chime has a target');
      const hp=patrol.hp;
      Object.assign(p,{x:b.x+b.w-73,y:b.y,surface:b,ground:true});
      for(let n=0;n<hz*.76;n++){
        const t=n/hz;
        RainSim.update(s,{grapple:!n,attack:t>.19&&(!pair||t<.26||t>.46&&t<.54)},1/hz);
      }
      const label=[hz,j,z.hook.x,pair].join(' ');
      assert.equal(!!z.hit,pair,label+' twin bell');
      assert.equal(patrol.action==='stunned',pair,label+' stun');
      assert.equal(patrol.hp,hp,label+' damage');
      pairs++;
    }
  }
}
console.log(pairs+' live patrol and held/tapped chime checks passed.');

// Restore the same id used by the atlas/save. A paid kiosk must stay dim,
// even if its payment arrived between the first tick and restoreStreet.
let restores=0;
for(let j=0;j<14;j++){
  const id=RainMachines.at(j).id;
  for(const late of [false,true]){
    const events=[],s=RainSim.create(j,{},event=>events.push(event));
    const tick=i=>RainSim.update(s,i,1/120);
    const run=JSON.parse(JSON.stringify({ids:[id]}));
    if(late)tick({});
    s.paidMachine=run.ids.includes(id);
    s.enemies=[];s.gate=null;
    tick({});
    const m=s.machine;
    assert.equal(id,m.id);
    Object.assign(s.p,{surface:m.start,x:m.x,y:m.y,ground:true});
    for(let i=0;i<94;i++)tick({up:true});
    assert(m.done&&!m.active&&!m.near&&!s.p.machineMounted);
    assert(!events.includes('machine'));
    restores++;
  }
}
console.log(restores+' pre/post-tick reward restore checks passed.');

// The covered road approaches two early kiosks on upper terraces. Start on
// the actual terrace, fail once, then ride. Do not teleport to the street.
for(const j of [8,13])for(const hz of [60,120,240]){
  const s=RainSim.create(j),p=s.p;
  const tick=i=>RainSim.update(s,i,1/hz);
  s.enemies=[];s.gate=null;
  tick({});
  const m=s.machine;
  Object.assign(p,{x:m.x,y:m.balcony.y,surface:m.balcony,ground:true});
  for(let trial=0;trial<2;trial++){
    for(let t=0;t<hz*.35&&!m.active;t++)tick({up:true,move:.14});
    assert(m.active&&m.launch===m.balcony);
    for(let t=0;t<hz*18&&m.active;t++)tick(trial?feed(m):{});
    assert(!m.active&&m.done===!!trial);
    if(!trial||j===13)assert.equal(p.surface,m.balcony);
    tick({});
  }
}
console.log('Both upper terraces permit a new attempt and a clean dismount.');

// A moving rider can hold Up without letting go of Right, while a key
// carried from a previous cable, wall or gift must never pull them aboard.
let rolling=0;
for(let j=0;j<14;j++)for(const hz of [60,90,120,165,240])for(const carry of [false,true]){
  const s=RainSim.create(j),p=s.p;
  s.enemies=[];s.gate=null;
  RainSim.update(s,{},1/hz);
  const m=s.machine,b=m.start;
  Object.assign(p,{x:m.x-238,y:b.y,surface:b,ground:true,vx:370,action:'run'});
  m.upBefore=carry;
  for(let n=0;n<hz&&!m.active&&p.x<m.x+116;n++){
    RainSim.update(s,{move:1,up:true},1/hz)
  }
  assert.equal(m.active,!carry,[j,hz,p.x,carry].join(' '));
  if(!carry){assert.equal(m.mount.machineKind,m.kind);assert(Number.isFinite(m.mount.pitch+m.mount.pulse))}
  rolling++;
}
console.log(rolling+' moving board and held-key bypass checks passed.');

// A skyline shortcut must be easy to leave. No unearned permanent
// rewards, phantom landing, repeated grant, or crossing a blocked door.
let wireCases=0,dropCases=0,helmCases=0;
for(const hz of [30,60,120,240]){
  const dt=1/hz;
  for(const i of [0,2,5,7,10,11,13])for(const exit of ['ride','jump','attack','down','dash','left']){
    const s=RainSim.create(i),p=s.p;
    s.enemies=[];s.gate=null;
    RainSim.update(s,{},dt);
    const z=s.streetWorks.sky,L=z.left;
    Object.assign(p,{surface:L,ground:true,x:L.x+L.w-124,y:L.y,vx:430,action:'run',energy:0});
    let reached=false;
    for(let n=0;n<hz*4;n++){
      const turn=z.charge>.35&&exit!=='ride';
      const input={move:turn&&exit==='left'?-1:1};
      if(turn&&exit!=='left')input[exit]=true;
      RainSim.update(s,input,dt);
      assert(Number.isFinite(p.x+p.y+p.vy+p.drift));
      if(!turn&&!z.spent)continue;
      assert(!z.rolling);
      if(turn){
        assert(!z.spent);
        if(exit==='jump')assert(p.vy<0);
      }else assert(p.surface===z.right&&p.airJump&&p.airDash);
      reached=true;break;
    }
    assert(reached,[hz,i,exit].join(' '));
    wireCases++;
  }
  // Preserve a safe ordinary drop and respect the combat layer's armour
  // bonus. A plunge and its return edge share one hit on the same foe.
  const perches=[[0,17441],[1,3703],[3,6051],[6,1965],[7,5000],[8,3203],[9,864],[12,4319],[13,771]];
  for(const [i,x] of perches)for(const delay of [0,.10,.17,null]){
    const hits=[];
    const s=RainSim.create(i,{},(t,d)=>{if(t==='hit')hits.push(d)}),p=s.p;
    RainSim.update(s,{},dt);
    const b=s.rides.find(b=>b.startX===x);
    const e=s.enemies.find(e=>e.x>b.x-64&&e.x<b.x+b.w+48&&e.y>b.y+140&&e.hp>0);
    for(const m of s.enemies)if(m.marked&&m.x<b.x-65)m.hp=0;
    RainSim.updateLocks(s);
    Object.assign(p,{surface:b,ground:true,x:Math.max(b.x+2,Math.min(b.x+b.w-3,e.x-39)),
      y:b.y,vx:0,vy:0,action:'idle',invulnerable:2});
    RainSim.update(s,{},dt);
    assert(s.streetWorks.perch===b);
    const hp=e.hp;
    for(let n=0;n<hz*.78;n++){
      const cut=delay!==null&&n===Math.round(hz*delay);
      RainSim.update(s,{jump:n===0,down:n===0,attack:cut},dt);
      if(p.ground)break;
    }
    assert(p.ground&&p.surface===e.surface);
    assert.equal(e.hp<hp,delay!==null);
    assert.equal(hits.filter(h=>h.kind===e.kind&&h.source==='blade').length,delay===null?0:1,[i,hz,delay]);
    dropCases++;
  }
  for(const i of [5,7,8,10,12]){
    const s=RainSim.create(i),p=s.p;
    RainSim.update(s,{},dt);
    const m=s.machine;
    for(const e of s.enemies)if(e.marked&&e.x<m.x)e.hp=0;
    RainSim.updateLocks(s);
    Object.assign(p,{surface:m.start,ground:true,x:m.x,y:m.y,vx:0,vy:0,action:'idle',invulnerable:3});
    for(let n=0;n<hz&&!m.active;n++)RainSim.update(s,{up:true},dt);
    assert(m.active);
    let flapped=false,reversals=0;
    for(let n=0;n<hz*12&&m.active;n++){
      const next=m.course[m.index],before=m.pronation;
      const input=feed(m);
      if(m.haunted&&!m.rescued){
        // Deliberately miss gate one. Recover only by following its light.
        input.up=!!m.wisp;input.down=!m.wisp;
      }
      if(m.race)input.move=1;
      if(m.phoenix&&next===-1&&m.pitch>0&&!m.wingbeat)input.jump=true;
      RainSim.update(s,input,dt);
      if(m.wingbeat>0)flapped=true;
      if(m.pronation!==before)reversals++;
      assert(p.y<620&&Number.isFinite(p.x+p.y));
    }
    assert(m.done&&m.score===(m.course.length||m.course));
    if(m.forge)assert.equal(reversals,4);
    if(m.phoenix)assert(flapped);
    if(m.race)assert(m.age<4.2);
    if(m.haunted)assert(m.rescued);
    helmCases++;
  }
}
console.log(wireCases+' wire, '+dropCases+' ambush, '+helmCases+' special ride checks passed.');

// Full chapter runs, including campaign gifts and all optional vehicles.
if(process.argv.includes('--voyage')){
  const {controller}=require('./play.cjs');
  require('../rain/journey.js');
  require('../rain/signal.js');
  let streets=0,transfers=0;
  for(const hz of [60,120,165,240])for(const start of [0,7])for(const gift of ['up','down',null]){
    const run={ids:[]};
    let s;
    for(let i=start;i<start+7;i++){
      let result=null,rides=0;
      const emit=(kind,d)=>{
        if(RainJourney.event(s,kind,d)||RainSignal.event(s,kind,d))return;
        if(kind==='exit'||kind==='death')result=kind;
        if(kind==='nameSaved'||kind==='machine')run.ids.push(d.id);
        if(kind==='machine')rides++;
      };
      if(s){RainJourney.depart(s,run);transfers++}
      s=s?RainSim.cross(s,{},emit):RainSim.create(i,{},emit);
      RainJourney.restore(s,run);
      RainSignal.create(s,run);
      s.paidMachine=run.ids.includes(RainMachines.at(i).id);
      const p=s.p;
      for(let k=0;k<120*hz&&!result;k++){
        let input=controller(s);
        const m=s.machine;
        if(m?.active)input=feed(m);
        else if(m&&!m.done&&p.ground&&(p.surface===m.start||p.surface===m.balcony)&&(!s.gate||s.gate.x>m.end)){
          const d=m.x-p.x;
          if(Math.abs(d)<94)input={up:true};
          else if(d>0&&d<185){input.move=1;input.jump=false;input.grapple=false}
        }
        if(gift&&s.cleared&&s.level.link&&p.x>=s.level.link.start+1690)input[gift]=true;
        RainJourney.advance(s,input);
        RainSignal.prepare(s,input);
        RainSim.update(s,input,1/hz);
        RainSignal.update(s,1/hz);
        assert(Number.isFinite(p.x+p.y+p.vx+p.vy+p.energy));
      }
      const label=[hz,start,i,gift,p.x].join(' ');
      assert.equal(result,'exit',label);
      assert.equal(rides,1,label);
      streets++;
    }
  }
  console.log(streets+' integrated rides and '+transfers+' seamless transfers passed.');
}
