// Run after every change to hit timing, movement or route geometry.
require('./sabit.cjs');
const assert = require('node:assert/strict');
const run = require('./play.cjs');
const {levels,create,update}=RainSim;
assert.ok(!('respawn' in RainSim));
const rates=[60,90,120,144,165,200,240];
const builds=[{},{heart:2,power:2,focus:2},{power:1},{focus:2}];
const tally={routes:0,hibernating:0,hookTransfers:0,roofGaps:0,fallRecovery:0,
             death:0,walkway:0,relic:0,combat:0,arena:0,streetRestarts:0,phases:0,
             coyote:0,wall:0,buffer:0,chain:0,dash:0,lock:0,spacing:0,metal:0,motion:0,draw:0,roll:0,transit:0,reply:0,tide:0,pane:0,archery:0,manifest:0,backstep:0,grounded:0};
const hits=new Set();
for(const style of ['normal','arena'])for(const build of builds)for(const hz of rates)for(const [i,l] of levels.entries()){
 const {s,events,outcome:r}=run(i,hz,style,build);
 const stamp=l.name+' '+hz+' '+style+' '+JSON.stringify(build);
 const data=name=>events.filter(([tag])=>tag===name).map(([,d])=>d);
 assert.equal(r.exit,1,stamp+' route failed');
 assert.equal(r.death,0,stamp+' death');
 assert.equal(r.rescue,0,stamp+' pit');
 assert.equal(data('checkpoint').length,0,stamp+' lamp triggered a save');
 assert.ok(!('checkpoint' in s));
 assert.ok(s.cleared && !s.arena && (l.bossKind||s.arenasLeft===0));
 const coinDrops=new Set(data('coin').map(c=>c.id));
 assert.equal(coinDrops.size,data('coin').length,stamp+' repeat drop');
 for(const h of data('hit')) {
  // A captain's own scenery can be turned on him; nowhere else.
  if(h.source==='cargo')assert.ok(l.bossKind,stamp+' loose cargo');
  else if(h.source==='lantern'||h.source==='wake'){
    assert.ok(!h.boss,stamp+' street damage on boss');
    assert.ok(data(h.source==='lantern'?'lanternOpen':'wakeCut').length,stamp+' untriggered hit');
  }
  else hits.add(h.source);
  assert.ok(h.combo>=1&&h.combo<=3);
 }
 if(l.bossKind){
  assert.equal(data('boss').length,1);
  assert.equal(r.victory,1);
  assert.deepEqual(data('phase').map(d=>d.phase),i===13?[2,3,4]:[2,3]);
  tally.phases+=2;
 } else {
  // Every street fight closes once, in order, and opens again with its last man.
  const ahead=l.arenas.length-(style==='normal'?0:1);
  assert.equal(data('arenastart').length,ahead,stamp+' fights begun');
  assert.deepEqual(data('arenaclear').map(d=>d.left),[1,0].slice(-ahead),stamp+' fights won');
  assert.deepEqual(data('arenaclear').map(d=>d.n),data('arenastart').map(d=>d.n),stamp+' fight order');
 }
 if(style==='normal')tally.routes++;
 else tally.arena++;
}
for(const [i,l] of levels.entries()){
 assert.ok(!('checkpoints' in l));
 assert.equal(l.streetLamps.length,2);
 for(const lamp of l.streetLamps){
  const floor=l.platforms.find(b=>!b.thin&&b.y===lamp.y&&b.x<=lamp.x&&lamp.x<=b.x+b.w);
  assert.ok(floor,l.name+' unsupported lamp');
  const {s,p,events}=spawn(i,lamp.x,floor);
  update(s,{},1/120);
  assert.ok(!('checkpoint' in s));
  p.hp=1;
  s.shots.push({x:p.x,y:p.y-70,vx:1,vy:0,r:8,life:1,kind:'bolt',friendly:false});
  for(let n=0;n<150;n++)update(s,{},1/120);
  assert.ok(s.done&&p.hp===0);
  assert.deepEqual(events.filter(([tag])=>['checkpoint','rescue','exit','death'].includes(tag)),
                   [['death',{x:p.x,y:p.y,face:p.face}]]);
  const retry=create(i);
  assert.equal(retry.p.x,l.spawn.x);
  assert.equal(retry.p.y,l.spawn.y);
  assert.equal(retry.p.safe.x,l.spawn.x);
  assert.equal(retry.p.hp,retry.p.maxHp);
  assert.deepEqual(retry.enemies.map(e=>e.id),l.encounters.map(e=>e.id));
  assert.equal(retry.arenasLeft,l.bossKind?0:2);
  assert.ok(!retry.arena&&retry.arenas.every(a=>a.state==='wait'));
  assert.ok(!retry.cleared&&!retry.level.pickups.some(item=>item.taken));
  tally.streetRestarts++;
 }
}
assert.deepEqual([...hits].sort(),['blade','bow','parry']);
function spawn(i,x,base){
 const events=[];
 const s=create(i,{},(e,d)=>events.push([e,d]));
 if(base) {
  s.enemies=[];RainArena.skip(s);
  Object.assign(s.p,{x,y:base.y,surface:base,safe:{x,y:base.y,surface:base}});
 }
 return {events,s,p:s.p};
}
for(const [i,l] of levels.entries()){
 for(const h of l.hooks)for(const d of [-1,1])for(const offset of [5,100,191])for(const hz of [60,120,200]){
  const [src,dst]=d>0?[h.left,h.right]:[h.right,h.left];
  const x=d>0?src.x+src.w-offset:src.x+offset;
  // One cast of the light cord and one leap clear every gap that has an
  // anchor. The cord never carries for longer than half a second.
  const {events,s,p}=spawn(i,x,src);p.face=d;
  const past=()=>p.ground&&p.surface!==src&&(p.x-(d>0?src.x+src.w:src.x))*d>0;
  let cast=false,held=0;
  for(let j=0;j<hz*3&&!past();j++){
    const throwNow=!cast&&!!s.nearHook&&(s.nearHook.x-p.x)*d>0,edge=d>0?src.x+src.w-p.x:p.x-src.x;
    cast=cast||throwNow;
    update(s,{move:d,grapple:throwNow,jump:!p.hook&&(p.ground?edge<30&&!cast:p.vy>260&&p.airJump)},1/hz);
    if(p.hook)held+=1/hz;
  }
  const at=JSON.stringify({i,hook:h.x,d,offset,hz,x:p.x,y:p.y});
  assert.ok(cast,'no anchor offered '+at);
  assert.ok(past()&&!p.hook,'gap not cleared '+at);
  assert.ok(held<.47,'cord held '+held+' '+at);
  assert.equal(events.filter(([tag])=>tag==='hook').length,1);
  assert.ok(!events.some(([tag])=>tag==='rescue'));
  tally.hookTransfers++;
 }
 const floors=l.platforms.filter(p=>!p.thin);
 for(let j=1;j<floors.length;j++){
  if(l.hooks.some(h=>h.right===floors[j]))continue;
  for(const d of [-1,1])for(const hz of [60,120,200]){
   const [src,dst]=d>0?[floors[j-1],floors[j]]:[floors[j],floors[j-1]];
   const crossing=l.crossings.find(b=>b.travel && b.x>=floors[j-1].x+floors[j-1].w && b.x+b.travel+b.w<=floors[j].x);
   if(l.crossings.some(b=>b.kind==='skiff'&&b.x>=floors[j-1].x+floors[j-1].w&&b.x+b.w<=floors[j].x)){
     // The pier crosses 2,400 units of open water using three independently moving decks.
     for(const start of [0,.76,1.62,2.23,3.09]){
       const {events,s,p}=spawn(i,d>0?src.x+src.w-125:src.x+125,src);
       const boarded=new Set();
       s.time=start;
       for(let k=0;k<hz*9&&p.surface!==dst;k++){
         const end=p.ground?(d>0?p.surface.x+p.surface.w-p.x:p.x-p.surface.x):1e5;
         if(p.surface?.kind==='skiff')boarded.add(p.surface);
         update(s,{move:d,jump:end<55},1/hz);
       }
       assert.ok(boarded.size===3&&p.surface===dst&&!events.some(([e])=>e==='rescue'),'pier '+[d,hz,start,p.x,p.y,boarded.size]);
       tally.tide++;
     }
     continue;
   }
   if(crossing){
     // A line is crossed by boarding and disembarking, in both directions.
     const {events,s,p}=spawn(i,d>0?src.x+src.w-125:src.x+125,src);
     const ride=s.rides.find(r=>r.startX===crossing.x&&r.kind===crossing.kind);
     if(d<0)for(let k=0;k<6*hz;k++)update(s,{},1/hz);
     assert.equal(ride.x,ride.startX+(d>0?0:ride.travel));
     let first=false,boarded=false,second=false,again=false,anchor=0;
     for(let k=0;k<hz*12;k++){
       let jump=false,move=d,attack=false;
       if(p.ground&&p.surface===dst)break;
       if(p.ground){
         const end=d>0?p.surface.x+p.surface.w-p.x:p.x-p.surface.x;
         if(p.surface===src&&end<53&&!first){jump=first=true}
         if(p.surface===ride){
           if(!boarded){boarded=true;anchor=p.x-ride.x}
           if(ride.waiting){
             const gap=ride.x+ride.w/2-p.x;
             if(Math.abs(gap)>115)move=Math.sign(gap);else {move=0;attack=true}
             anchor=p.x-ride.x;
           }else if(!ride.docked){
             move=0;
             if(ride.age>.4)assert.ok(Math.abs(p.x-ride.x-anchor)<38);
             assert.equal(p.y,ride.y);
           }else if(end<65&&!second){jump=second=true}
         }
       }
       if(second&&!p.ground&&!again&&p.vy>=0){jump=again=true}
       update(s,{move,jump,attack},1/hz);
     }
     assert.ok(first&&boarded&&second&&p.surface===dst,'line crossing '+l.name+' '+d+' '+hz+' x='+p.x);
     assert.equal(events.filter(([e])=>e==='departure').length,1);
     if(ride.kind==='winch')assert.equal(events.filter(([e])=>e==='bell').length,1);
     assert.ok(!events.some(([e])=>e==='rescue'));tally.transit++;
     continue;
   }
   const x=d>0?src.x+src.w-110:src.x+110;
   const {events,s,p}=spawn(i,x,src);
   let step=0;
   let arrived=false;
   for(let k=0;k<hz*2;k++){
    const move=d;
    const jump=(step===0&&k/hz>.11)||(step===1&&k/hz>.5);
    if(jump)step++;
    update(s,{move,jump},1/hz);
    if(step&&p.ground&&p.x>=dst.x-18&&p.x<=dst.x+dst.w+18&&p.y<=dst.y){arrived=true;break}
   }
   assert.ok(arrived&&!events.some(([e])=>e==='rescue'),JSON.stringify({i,j,hz,d,x,src,dst,at:p.x,y:p.y,events}));
   tally.roofGaps++;
  }
 }
 for(const b of l.platforms.filter(p=>p.thin)) {
  const x=b.x+b.w*.5;
  const {s,p}=spawn(i,x,b);
  update(s,{jump:true,down:true},1/120);
  assert.ok(!p.ground&&p.y>b.y);
  tally.walkway++;
 }
 for(const relic of l.pickups.filter(p=>p.kind==='relic')){
  const b=l.platforms.find(base=>base.thin&&relic.x>base.x&&relic.x<base.x+base.w&&base.y>relic.y&&base.y<relic.y+155);
  assert.ok(b);
  const floor=floors.find(base=>relic.x>base.x&&relic.x<base.x+base.w);
  for(const hz of [60,120,200]){
   const {s,events,p}=spawn(i,relic.x,floor);
   for(let k=0;k<hz*1.5;k++)update(s,{jump:k===0||k===Math.round(.38*hz)},1/hz);
   assert.ok(p.ground&&p.surface===b,l.name+' relic not reachable');
   assert.equal(events.filter(([e])=>e==='relic').length,1);
  }
  assert.equal(relic.taken,false); // definitions are immutable across runs
  tally.relic++;
 }
}
for(const hz of rates) {
 let {s,p,events}=spawn(0);
 for(let k=0;k<hz*2;k++) update(s,{move:k<hz*.55?1:0},1/hz);
 assert.equal(events.filter(([t])=>t==='rescue').length,1);
 assert.ok(p.ground&&p.x<440&&p.hp===5);tally.fallRecovery++;
 ({s,p,events}=spawn(1));
 for(let k=0;k<hz*20;k++)update(s,{},1/hz);
 assert.equal(p.hp,0);
 assert.equal(events.filter(([t])=>t==='death').length,1);tally.death++;
 ({s,p,events}=spawn(6));
 for(let k=0;k<hz*4;k++)update(s,{},1/hz);
 assert.equal(s.boss,null);assert.equal(s.cleared,false);assert.equal(s.shots.length,0);tally.hibernating++;
 ({s,p,events}=spawn(0));
 const guard=s.enemies[0];
 Object.assign(p,{x:guard.x-86,y:guard.y,surface:guard.surface});
 let lastBlood=0,priorSwing=-1,priorPhase=0;
 for(let k=0;k<hz*2;k++){
  update(s,{attack:k<hz*.75},1/hz);
  if(p.action==='attack'){
    if(p.swingId===priorSwing)assert.ok(p.progress>priorPhase,'Swing must keep moving at '+hz+' Hz');
    priorSwing=p.swingId;priorPhase=p.progress;
  }
  if(p.bladeBlood===1)lastBlood=s.time;
  if(s.time-lastBlood>.45)assert.ok(p.bladeBlood<.01);
 }
 assert.equal(guard.hp,0);
 assert.equal(guard.hitDir,1);
 assert.ok(guard.hitPower>=400&&p.contactSwing===3&&p.bloodCoat>0&&p.bladeBlood===0);
 assert.deepEqual(events.filter(([tag])=>tag==='hit').map(([,d])=>d.combo),[1,2,3]);
 assert.deepEqual(events.filter(([tag])=>tag==='hit').map(([,d])=>d.lethal),[false,false,true]);
 s.enemies.length=0;
 for(let j=0;j<hz*16;j++)update(s,{},1/hz);
 assert.equal(p.bloodCoat,0);
 tally.combat++;
 // Footfalls and landings come from movement, never a repeating audio timer.
 const train=levels[0].platforms.find(b=>b.kind==='train'&&!b.thin);
 ({s,p,events}=spawn(0,train.x+55,train));
 for(let j=0;j<hz*.94;j++)update(s,{move:1},1/hz);
 const steps=events.filter(([name])=>name==='step').map(([,d])=>d);
 assert.ok(steps.length>=3&&steps.length<=5);
 assert.ok(steps.every((d,j)=>d.surface==='train'&&(!j||d.foot!==steps[j-1].foot)));
 const baseLift=p.frameLift,baseScale=p.frameScale;
 for(let j=0;j<hz*1.8;j++){
   update(s,{jump:j===0||j===Math.round(hz*.35)},1/hz);
   assert.ok(p.frameLift===baseLift&&p.frameScale===baseScale&&(p.y+p.frameLift-164)*p.frameScale>=0);
 }
 assert.equal(events.filter(([name])=>name==='step').length,steps.length);
 assert.deepEqual(events.filter(([name])=>name==='jump').map(([,d])=>[d.second,d.surface]),[[false,'train'],[true,'train']]);
 assert.equal(events.filter(([name])=>name==='land').length,1);
 tally.motion++;
 ({s,p,events}=spawn(0));
 Object.assign(p,{x:451,vx:400});
 for(let k=0;k<hz*.17;k++)update(s,{move:1,jump:k===Math.floor(hz*.14)},1/hz);
 assert.ok(!p.ground&&p.vy<0&&p.airJump);tally.coyote++;
 ({s,p,events}=spawn(0));
 const base=s.level.platforms[1];
 Object.assign(p,{ground:false,coyote:0,x:base.x-20,airJump:false,y:base.y+54,vx:360,vy:500});
 for(let k=0;k<hz*1.5;k++)update(s,{move:1,jump:k===Math.floor(hz*.07)},1/hz);
 assert.ok(p.ground&&p.surface===base);tally.wall++;
 ({s,p,events}=spawn(0));
 Object.assign(p,{ground:false,coyote:0,airJump:false,y:422,vy:430});
 for(let k=0;k<hz*.15;k++)update(s,{jump:k===0},1/hz);
 assert.ok(p.vy<0&&p.airJump&&events.some(([tag])=>tag==='land'));tally.buffer++;
 ({s,p,events}=spawn(0));
 for(let k=0;k<hz*.9;k++)update(s,{attack:k===0||k===Math.floor(hz*.07)},1/hz);
 assert.deepEqual(events.filter(([tag])=>tag==='swing').map(([,d])=>d.combo),[1,2]);tally.chain++;
 ({s,p,events}=spawn(0));
 Object.assign(p,{x:85});
 for(let k=0;k<hz*.35;k++)update(s,{dash:k===0||k===Math.floor(hz*.17)},1/hz);
 assert.ok(p.x>245&&p.x<460);
 assert.equal(events.filter(([tag])=>tag==='dash').length,1);tally.dash++;
 ({s,p,events}=spawn(0));
 // A live fight's curtain turns a dash back without a scratch. Once the last
 // man is down the same dash goes straight through.
 const ring=s.arenas[0],sentry=s.enemies.find(e=>e.x>ring.x0+30&&e.x<ring.x1-30&&Math.abs(e.y-ring.y)<150);
 s.enemies=[sentry];
 const kerb=sentry.surface;
 Object.assign(p,{x:ring.x1-64,y:ring.y,surface:kerb,invulnerable:9});
 for(let k=0;k<hz*.38;k++){update(s,{move:1,dash:k===0},1/hz);assert.ok(p.x<=ring.x1-24+1e-6,'curtain leaked')}
 assert.equal(s.arena,ring);assert.equal(p.hp,5);
 assert.ok(events.some(([tag])=>tag==='arenaedge'));
 sentry.hp=0;Object.assign(p,{x:ring.x1-64,y:ring.y,vx:0,dashCd:0});update(s,{},1/hz);update(s,{},1/hz);
 assert.ok(!s.arena&&ring.state==='done','the fight outlived its last man');
 for(let k=0;k<hz*.38;k++)update(s,{move:1,dash:k===0},1/hz);
 assert.ok(p.x>ring.x1+20,'something still holds the runner');tally.lock++;
 ({s,p,events}=spawn(1));
 const hunter=s.enemies[0];
 Object.assign(p,{x:hunter.x-114,y:hunter.y,surface:hunter.surface});
 for(let k=0;k<hz*.2;k++)update(s,{attack:true},1/hz);
 assert.equal(p.contactMetal,true);
 assert.equal(p.bladeBlood,0);
 assert.equal(p.bloodCoat,0);
 assert.equal(p.contactSwing,1);tally.metal++;
 ({s,p,events}=spawn(0));
 let attacking=false;
 const cuts=[],foe=s.enemies[0];
 for(let k=0;k<hz*3.5;k++){
   if(p.x>=1410)attacking=true;
   update(s,{grapple:k===0,move:!attacking||cuts.length===1?1:0,attack:attacking},1/hz);
   if(p.contactSwing>cuts.length)cuts.push(p.contactDistance);
 }
 assert.equal(cuts.length,3);
 // The opening cut may land at full reach (143 plus the guard's own radius)
 // and never beyond it. Its lunge then brings the next two beats in close.
 assert.ok(cuts[0]>=78&&Math.round(cuts[0])<=143+foe.stats.r) /* the sim compares whole pixels */;
 assert.ok(cuts.slice(1).every(d=>d>=78&&d<110));
 tally.spacing++;
 // A tap, a held combo and a counter all return to the belt. Interruptions
 // must not leave a phantom strike or a second scabbard sound.
 ({s,p,events}=spawn(0,train.x+500,train));
 const order=[];
 for(let k=0;k<hz*1.65;k++){
   update(s,{attack:k<hz*.75},1/hz);
   if(p.action==='attack'&&p.progress>=.275&&!order[p.swingId-1]){
     const expected=[.07125,.07875,.166][p.combo-1];
     assert.ok(p.actionTime>=expected&&p.actionTime-expected<=1/hz+1e-7);
     order.push(p.combo);
   }
 }
 assert.deepEqual(order,[1,2,3]);
 assert.deepEqual(events.filter(([t])=>t==='swing'||t==='sheathe').map(([t,d])=>t+d.combo),
   ['swing1','sheathe1','swing2','sheathe2','swing3','sheathe3']);
 for(const [,d] of events.filter(([t])=>t==='sheathe')){
   assert.equal(d.source,'blade');assert.ok(d.remaining>.05&&d.remaining<.138);
 }
 ({s,p,events}=spawn(0,train.x+300,train));
 for(let k=0;k<hz*.85;k++)update(s,{attack:k===0,dash:k===Math.ceil(.05*hz),parry:k===Math.round(hz*.44)},1/hz);
 assert.deepEqual(events.filter(([t])=>t==='sheathe').map(([,d])=>d.source),['parry']);
 for(const gap of [-33,28,110]){
   ({s,p,events}=spawn(0));
   const g=s.enemies[0];
   Object.assign(p,{x:g.x-gap,y:g.y,surface:g.surface});
   for(let k=0;k<hz*.5;k++)update(s,{move:k===0?1:0,attack:k===0},1/hz);
   assert.equal(events.filter(([t])=>t==='hit').length,gap<0?0:1);
   if(gap===28)assert.ok(p.contactDistance>gap+8&&p.contactDistance<65);
 }
 tally.draw++;
 // An immediate single tap during a successful deflection must survive the
 // return to neutral. The next attack is flagged only once.
 for(const side of [-1,1]) {
   ({s,p,events}=spawn(0));
   const enemy=s.enemies[0];
   s.enemies=[enemy];p.x=enemy.x-side*79;p.y=enemy.y;p.surface=enemy.surface;
   p.face=side;enemy.face=-side;
   Object.assign(enemy,{action:'attack',move:'cut',duration:.26,actionTime:.043,hit:false});
   update(s,{parry:true},1/hz);
   assert.ok(p.counterAt>=0);
   update(s,{attack:true},1/hz);
   for(let k=0;k<hz*.74;k++)update(s,{},1/hz);
   const swings=()=>events.filter(([t])=>t==='swing').map(([,ev])=>ev.riposte);
   assert.deepEqual(swings(),[true]);
   update(s,{attack:true},1/hz);
   assert.deepEqual(swings(),[true,false]);tally.reply++;
 }
 for(const side of [-1,1])for(const cancel of ['','attack','parry','dash']){
   ({s,p,events}=spawn(0));
   s.enemies=[];p.face=side;
   update(s,{jump:true},1/hz);
   assert.equal(p.roll,1);assert.ok(!p.secondJump&&p.airJump);
   for(let f=1;f<.28*hz;f++)update(s,{},1/hz);
   update(s,{jump:true},1/hz);
   assert.ok(p.secondJump&&!p.airJump&&p.roll>0&&p.roll<.05);
   const half=Math.ceil(.19*hz);
   for(let f=1;f<half;f++)update(s,{move:-side},1/hz);
   assert.ok(p.roll>=.47&&p.roll<=.53);
   assert.equal(p.rollFace,side);
   if(cancel){
     update(s,{[cancel]:true},1/hz);
     assert.equal(p.action,cancel);
     for(let i=1;i<.055*hz;i++)update(s,{},1/hz);
     assert.equal(p.roll,1);
   }else{
     for(let i=half;i<.41*hz;i++)update(s,{},1/hz);
     assert.ok(p.roll===1&&!p.ground&&p.vy>0);
     for(let i=0;i<hz&&!p.ground;i++)update(s,{},1/hz);
     assert.ok(p.ground&&p.airJump);
   }
   tally.roll++;
 }
}
for(const hz of rates){
  for(const side of [-1,1]){
    const {s,p}=spawn(1);
    const e=s.enemies.find(a=>a.kind==='viper');
    s.enemies=[e];RainArena.skip(s);
    Object.assign(p,{x:e.x+side*15,y:e.y,surface:e.surface,invulnerable:2});
    Object.assign(e,{action:'attack',move:'lunge',duration:.31,actionTime:.3099,face:-side,hit:true,launched:true});
    const start=e.x;
    let previous=0;
    for(let i=0;i<hz*.45;i++){
      update(s,{},1/hz);
      assert.equal(e.face,side);
      assert.ok(e.backstep>=previous && e.backstep<=1);
      assert.ok(Math.abs(start-e.x-side*e.backstep*60)<1e-7);
      previous=e.backstep;
    }
    assert.equal(previous,1);tally.backstep++;
  }
  for(const side of [-1,1])for(const contact of [false,true]){
    const {s,p,events}=spawn(0),g=s.enemies[0];
    const x=g.surface.x+g.surface.w*.5;
    s.enemies=contact?[g]:[];
    Object.assign(p,{x,y:g.y,face:side,surface:g.surface});
    Object.assign(g,{x:x+side*68,cooldown:2});
    const floor=p.y,locked=p.frameLift;
    for(let i=0;i<1.19*hz;i++){
      update(s,{attack:i<hz*1.04},1/hz);
      assert.ok(p.ground && p.y===floor && p.vy===0 && p.frameLift===locked);
    }
    assert.deepEqual(events.filter(([n])=>n==='swing').map(([,d])=>d.combo),[1,2,3]);
    assert.equal(events.some(([n])=>n==='hit'),contact);tally.grounded++;
  }
  for(const dir of [-1,1])for(const distance of [14,55,285])for(const auto of [false,true]){
    const {s,p,events}=spawn(0);
    const g=s.enemies[0];
    s.enemies=[g];p.surface=g.surface;p.y=g.y;p.x=g.x-dir*distance;p.face=dir;
    if(dir<0&&distance>200){p.x-=100;g.x-=100;}
    RainArena.skip(s);
    for(let n=0;n<.48*hz;n++)update(s,n===0?{bow:true,aim:auto?undefined:dir<0?Math.PI:0}:{},1/hz);
    assert.equal(events.filter(([name])=>name==='bow').length,1);
    assert.equal(events.filter(([name])=>name==='hit').length,1,JSON.stringify({hz,dir,distance,auto}));
    assert.equal(g.hitSource,'bow');
    assert.equal(g.hp,g.maxHp-2);
    assert.ok(g.pin&&Number.isFinite(g.pin.x+g.pin.y+g.pin.angle));
    assert.equal(g.hitDir,dir);
    tally.archery++;
  }
  for(let i=0;i<4;i++){
    const {s,p,events}=spawn(4);
    s.enemies=[];RainArena.skip(s);
    const b=s.rides.filter(a=>a.kind==='glass')[i],x=b.x+b.w*.5;
    Object.assign(p,{x,y:b.y-7,vy:190,ground:false,surface:null});
    for(let n=0;n<.59*hz;n++)update(s,{},1/hz);
    assert.equal(p.surface,b);
    assert.ok(b.stress>0&&!b.goneUntil);
    assert.notEqual(p.safe.surface,b);
    for(let n=0;n<.78*hz;n++)update(s,{},1/hz);
    assert.ok(p.surface?.kind==='market'&&p.ground&&b.goneUntil>s.time);
    for(let n=0;n<2*hz;n++)update(s,{},1/hz);
    assert.ok(!b.goneUntil&&p.surface!==b);
    assert.equal(events.filter(([name])=>name==='crack').length,1);
    assert.equal(events.filter(([name])=>name==='shatter').length,1);
    assert.ok(!events.some(([name])=>name==='rescue'));
    tally.pane++;
  }
  for(const n of [0,2,5]){
    const trial=run(n,hz,'tickets');
    assert.equal(trial.outcome.exit,1);
    assert.ok(trial.s.post.open&&trial.s.post.unsealed>=trial.s.post.testFired);
    assert.equal(trial.events.filter(([tag,d])=>tag==='coin'&&d.id===trial.s.post.id&&d.amount===4).length,1);
    assert.equal(trial.events.filter(([tag,d])=>tag==='manifest').length,1);
    tally.manifest++;
  }
  const upper=run(5,hz,'high');
  assert.equal(upper.outcome.exit,1);
  assert.equal(upper.outcome.rescue,0);
  // The upper route rides the slings, although the cord may carry him over one.
  // So each of the four gantries west of the first lamp is proven on its own:
  // from one to the next with a run and a double leap, never touching water.
  const lampX=upper.s.level.streetLamps[0].x;
  assert.ok(upper.events.some(([tag,d])=>tag==='land'&&d.surface==='sling'&&d.x<lampX));
  const gantries=create(5).rides.filter(b=>b.kind==='sling'&&b.x<lampX).length;
  assert.equal(gantries,4);
  for(let k=0;k<gantries-1;k++){
    const {events,s,p}=spawn(5);s.enemies=[];RainArena.skip(s);
    const [from,to]=s.rides.filter(b=>b.kind==='sling'&&b.x<lampX).sort((a,b)=>a.x-b.x).slice(k,k+2);
    Object.assign(p,{x:from.x+40,y:from.y,surface:from,ground:true,face:1,safe:{x:from.x+40,y:from.y,surface:from}});
    let left=false;
    for(let n=0;n<hz*4&&p.surface!==to;n++){
      const end=from.x+from.w-p.x,aim=to.x+to.w/2-p.x;
      const jump=p.ground?end<45:p.airJump&&p.vy>40;
      if(!p.ground)left=true;
      update(s,{move:left?Math.max(-1,Math.min(1,aim/60)):1,jump},1/hz);
    }
    assert.ok(p.surface===to&&!events.some(([tag])=>tag==='rescue'),'gantry '+k+' at '+hz+' Hz, x '+Math.round(p.x));
    tally.gantry=(tally.gantry||0)+1;
  }
}
console.log(tally);
