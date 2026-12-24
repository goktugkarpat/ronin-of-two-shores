'use strict';
// Standalone deterministic checks of deck hazards, committed facing and
// posture counters. Use real simulation steps rather than visible debug modes.
require('./sabit.cjs');
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels.js');
require('../rain/sim.js');
const {create,update,wound,opening}=RainSim;
const rates=[60,120,165,240];
function encounter(index,kind){
  const events=[];
  const s=create(index,{},(type,payload)=>events.push({type,...payload}));
  const e=s.enemies.find(o=>o.kind===kind);
  assert(e,kind);
  s.enemies=[e];s.gate=null;s.nextTarget=null;
  const floor=e.surface;
  s.p.surface=floor;s.p.y=floor.y;
  s.p.safe={surface:floor,x:e.x-100,y:floor.y};
  s.p.x=e.x-100;
  e.cooldown=0;e.woken=true;
  e.awake=true;
  if(e.boss){s.boss=e;s.lockX=floor.x}
  return {s,e,p:s.p,events};
}
let locks=0, breaks=0, restarts=0;
for(const hz of rates){
  const dt=1/hz;
  for(const [index,kind] of [[0,'guard'],[0,'viper'],[2,'heavy'],[8,'palace'],[10,'sentinel'],[11,'mantis']]){
    const {s,e,p}=encounter(index,kind);
    if(kind==='mantis')p.x=e.x-165;
    update(s,{},dt);assert.equal(e.action,'windup',kind);
    const face=e.face;
    p.x=e.x+82;
    while(e.action==='windup'){
      update(s,{},dt);
      assert.equal(e.face,face,kind+' suddenly changed direction');
    }
    locks++;
  }
  for(const [index,kind,pose] of [[0,'guard','crown'],[0,'viper','pass'],[8,'palace','crown'],[8,'silk','pass'],[9,'duelist','air'],[11,'railhunter','pass'],[12,'brute','crown']]){
    const {s,e,p}=encounter(index,kind);
    update(s,{},dt);
    for(let i=0;i<hz&&e.progress<.24;i++)update(s,{},dt);
    assert.equal(opening(e),pose,kind);
    const hp=e.hp;
    p.swingId=2;p.energy=25;
    p[{crown:'crownSwing',pass:'passSwing',air:'aerialSwing'}[pose]]=2;
    wound(s,e,2,1,80,'blade');
    assert.equal(e.action,'stunned',kind);
    assert.equal(hp-e.hp,e.boss?6:4);assert.equal(p.energy,37);
    breaks++;
  }
  for(const method of ['blade','parry']){
    const {s,e,events}=encounter(13,'immortal');
    wound(s,e,e.hp,-1,30,method);
    if(method==='blade'){
      assert(e.hp===4&&e.restarted&&e.action==='stunned');
      assert.equal(events.filter(a=>a.type==='break').length,0);
      wound(s,e,4,-1,30,method);
    }
    assert.equal(e.hp,0);
    assert.equal(events.filter(a=>a.type==='break').length,1);restarts++;
  }
}
let aimChecks=0,cuts=0;
for(const hz of rates){
  const dt=1/hz;
  for(const i of [0,2,8,10]){
    const kind=['warden',null,'heavy',null,null,null,null,null,'palace',null,'sentinel'][i];
    for(const target of ['visor','body']){
      const {s,p,e}=encounter(i,kind);
      e.cooldown=1;
      p.x=e.x-167;
      const y=e.y-e.stats.height*(target==='visor'?RainSim.weakPoint(e):.36);
      const aim=Math.atan2(y-p.y+114,e.x-e.stats.r-p.x);
      for(let j=0;j<hz*.3;j++)update(s,j?{}:{bow:true,aim},dt);
      if(target==='visor'){
        assert.equal(e.action,'stunned',kind+' visor '+hz);
        assert.equal(e.hp,e.maxHp-4);
      }else{
        assert.notEqual(e.action,'stunned');
        assert.equal(e.hp,e.maxHp-(e.role==='warden'?0:2));
      }
      aimChecks++;
    }
  }
  for(const kind of ['guard','viper']){
    const {s,p,e}=encounter(0,kind);
    p.x=e.x-(kind==='viper'?215:106);
    for(let j=0;j<hz*.125;j++)update(s,{},dt);
    for(let j=0;j<hz*.245;j++)
      update(s,j?{}:{attack:true,dash:kind==='viper',up:kind==='guard'},dt);
    assert(e.crackAt>0,kind+' input '+hz);cuts++;
  }
}
let vaults=0,crossings=0,discharges=0;
for(const hz of rates){
 const dt=1/hz;
 for(const [i,kind] of [[8,'silk']]){
   const {s,e,p}=encounter(i,kind);
   p.x=e.x-200;
   const floorY=e.y;
   let peak=0,landed=false;
   for(let n=0;n<hz*2;n++){
     update(s,{},dt);
     assert(Number.isFinite(e.x+e.y+e.vx+e.vy));
     peak=Math.max(peak,floorY-e.y);
     if(peak>35&&e.y===floorY){landed=true;break}
   }
   assert(landed,kind+' vault '+hz);vaults++;
 }
 for(const [i,kind] of [[0,'viper'],[8,'silk'],[11,'railhunter']]){
   const {s,e,p}=encounter(i,kind);
   p.x=e.x-165;
   update(s,{},dt);
   while(e.action==='windup')update(s,{},dt);
   const hp=p.hp;
   for(let n=0;n<hz*.44;n++)update(s,n?{}:{dash:true,move:1},dt);
   assert(e.openBack>s.time&&e.x<p.x,kind+' pass '+hz);
   assert.equal(p.hp,hp);
   const before=e.hp;
   wound(s,e,2,-1,45,'blade');
   assert.equal(e.hp,before-(e.boss?7:5));
   assert.equal(e.openBack,0);
   crossings++;
 }
 const {s,e,p}=encounter(8,'peacock');
 const near={...e,x:e.x+80,kind:'drone'},far={...near,x:e.x+443},soft={...near,kind:'guard'};
 s.enemies.push(near,far,soft);
 e.pin={precise:true};
 wound(s,e,2,1,174,'bow');
 assert.equal(near.action,'stunned');
 assert.equal(near.arcFrom.x,e.x);
 assert.equal(far.action,'idle');
 assert.equal(soft.action,'idle');
 discharges++;
}
console.log({locks,breaks,restarts,aimChecks,cuts,vaults,crossings,discharges});

// A fighter who has lost a warning braces exactly once. A light hit still
// scores, and all the strong or tactical responses can break that posture.
let braced=0,salvos=0,holds=0;
for(const hz of rates){
  const dt=1/hz;
  for(const [i,kind] of [[8,'palace'],[11,'mantis'],[13,'immortal']]){
    for(const via of ['jab','rear','forte','parry','opening']){
      const {s,e,p}=encounter(i,kind);
      e.guardUntil=5;p.swingId=4;p.combo=1;p.ground=true;
      update(s,{},dt);
      assert.equal(e.action,'windup',kind);
      wound(s,e,1,-e.face,0,'blade');
      assert.equal(e.action,'hurt',kind);
      for(let k=0;k<hz&&!(e.action==='windup'&&e.progress>.2);k++)update(s,{},dt);
      assert.equal(e.action,'windup',kind);assert(e.setFeet,kind);
      p.swingId++;if(via==='forte')p.combo=3;
      if(via==='opening'){
        const where=opening(e);
        assert(where,kind);
        p[where==='air'?'aerialSwing':where+'Swing']=p.swingId;
      }
      const before=e.hp;
      wound(s,e,1,via==='rear'?e.face:-e.face,156,via==='parry'?'parry':'blade');
      assert(e.hp<before,via);
      if(via==='jab'){
        assert.equal(e.action,'windup',kind);
        assert.equal(e.push,0,kind);
        for(let k=0;k<hz&&e.action==='windup';k++)update(s,{},dt);
        assert.equal(e.action,'attack',kind);
      }else assert(['hurt','stunned'].includes(e.action),kind+' '+via);
      braced++;
    }
  }
  // The cue's gap must stay safe for an unmoving player at range.
  for(const d of [293,350,430])for(const full of [false,true]){
    const {s,p,e,events}=encounter(8,'peacock');
    const floor=s.level.platforms[0];
    p.surface=e.surface=floor;p.x=floor.x+130;p.y=floor.y;
    e.x=e.originX=p.x+d;e.y=e.originY=p.y-163;
    e.attackNumber=+full;
    let count=0;
    const hp=p.hp;
    for(let k=0;k<2.55*hz;k++){
      update(s,{},dt);
      count=Math.max(count,s.shots.length);
    }
    assert.equal(count,full?3:2);
    assert.equal(events.filter(ev=>ev.type==='fire').length,1);
    assert.equal(p.hp,hp-(full?1:0));salvos++;
  }
  // Dashing across his posted line in the last instant should not leave
  // an archer firing a fresh bolt out of the back edge of the camera.
  for(const at of ['windup','attack']){
    const {s,p,e,events}=encounter(8,'peacock');
    const floor=s.level.platforms[0];
    p.surface=e.surface=floor;p.x=floor.x+400;p.y=floor.y;
    e.x=e.originX=p.x+154;e.y=e.originY=p.y-161;
    for(let k=0;k<2*hz&&!(e.action===at&&e.progress>=(at==='windup'?.88:0));k++)update(s,{},dt);
    assert.equal(e.action,at);
    p.x=e.x+413;
    for(let k=0;k<.31*hz;k++)update(s,{},dt);
    assert(!events.some(ev=>ev.type==='fire'));holds++;
  }
}
console.log({braced,salvos,holds});

let vents=0,exhausted=0;
for(const hz of rates){
 const dt=1/hz;
 for(const how of ['blade','bow','gap','parry','rear']){
  const {s,e,p}=encounter(7,'drowned');
  update(s,{},dt);
  assert.equal(e.action,'windup');
  const near={...e,kind:'leech',x:e.x+472},far={...near,x:e.x+549},soft={...near,kind:'viper'};
  s.enemies.push(near,far,soft);
  p.combo=1;p.swingId=14;
  if(how==='bow'){
    assert.equal(RainSim.weakPoint(e),.65);
    e.pin={precise:true};
  }
  if(how==='gap'){p.passSwing=p.swingId;e.progress=.3;}
  wound(s,e,1,how==='rear'?e.face:-e.face,0,how==='parry'||how==='bow'?how:'blade');
  if(how==='blade'){
    assert.equal(e.leakAt,s.time);
    assert.equal(e.ventAt,undefined);
    s.time+=.34;
    wound(s,e,1,-e.face,0,'blade');
  }
  assert.equal(e.ventAt,s.time);
  assert.equal(near.action,'stunned');
  assert.equal(far.action,'windup');
  assert.equal(soft.action,'windup');
  const at=e.ventAt;
  s.time+=.1;
  wound(s,e,1,e.face,0,'blade');
  assert.equal(e.ventAt,at);
  assert.equal(near.arcFrom.at,at);vents++;
 }
 // A missed charge retains its original heading even if the hunter
 // skates just past the runner. Attacking from behind consumes the opening.
 for(const side of [-1,1]){
  const {s,e,p}=encounter(11,'railhunter');
  const floor=s.level.platforms[0];e.surface=p.surface=floor;
  e.x=e.originX=floor.x+555;e.y=p.y=e.originY=floor.y;
  // Nobody turns on the spot any more: he starts facing the runner.
  p.x=e.x+side*122;e.face=side;
  update(s,{},dt);
  assert.equal(e.action,'windup');assert.equal(e.face,side);
  p.x=e.x-side*64;
  for(let k=0;k<1.5*hz&&e.action!=='recover';k++)update(s,{},dt);
  assert.equal(e.action,'recover');assert.equal(e.face,side);
  assert.equal(e.exhaustAt,s.time);assert(e.openBack>s.time);
  p.swingId=47;p.combo=1;
  const before=e.hp;
  wound(s,e,1,side,0,'blade');
  assert.equal(e.hp,before-4);
  assert.equal(e.openBack,0);
  exhausted++;
 }
}
console.log({vents,exhausted});

let hammerResets=0;
for(const hz of [30,...rates]){
  for(const miss of [false,true]){
    const s=create(12,{},()=>{}),e=s.enemies.find(q=>q.kind==='brute'),p=s.p;
    assert(e);
    s.enemies=[e];const post=e.surface.x+640;p.x=post;p.y=e.surface.y;p.ground=true;p.surface=e.surface;
    e.x=p.x-73;e.y=p.y;e.face=1;e.action='attack';e.duration=e.stats.duration;
    e.move='slam';e.actionTime=e.duration*.999;e.progress=.999;e.launched=true;e.connected=!miss;
    // The runner stands with the closed curtain at his back.
    const a=s.arenas[0];Object.assign(a,{state:'live',wave:0,left:1,plan:[[]],x0:post-500,x1:post+80,y:p.y,top:p.y-430});s.arena=a;e.fight=a.n;
    const x=e.x;
    update(s,{},1/hz);
    assert.equal(e.action,'recover');
    for(let k=0;k<.57*hz;k++)update(s,{},1/hz);
    assert.equal(p.x,post);
    if(miss)assert(Math.abs(p.x-e.x-e.stats.reach)<1e-4);
    else assert.equal(x,e.x);
    hammerResets++;
  }
}
console.log({hammerResets});

// Optional campaign sweep. Follow the real camera through 42 approaches,
// including a runner who only stops at marks and a held-cut rush.
// Confirm each ranged release was signalled on screen before the arena.
if(process.argv.includes('--routes')){
 const {controller}=require('./play.cjs');
 let arcs=0,departures=0;
 const ripostes={mantis:0,palace:0,drowned:0};
 for(let street=0;street<RainLevels.length;street++)for(const mode of ['normal','pace','cut']){
  const rate=120,dt=1/rate;
  let cam=0;
  const visible=new Set();
  const s=create(street,{},(type,d)=>{
    if(type==='fire'&&!s.boss){
      const missile=s.shots[s.shots.length-1];
      assert(missile&&visible.has(missile.source),street+' unannounced '+d.kind);
      assert(d.x-cam>=0&&d.x-cam<=1280,street+' offscreen '+d.kind);
      arcs++;
    }
    if(type==='exit'&&mode==='normal')departures++;
  });
  const p=s.p;
  for(let n=0;n<rate*134&&!s.done;n++){
    const keys=controller(s,mode==='normal'?'normal':'rush');
    if(mode!=='normal'){
      if(s.boss)break;
      keys.parry=false;
      if(mode==='cut')keys.attack=true;
      if(s.nextTarget?.marked&&s.nextTarget.x-p.x<360&&s.nextTarget.x-p.x> -880&&!keys.jump)
        Object.assign(keys,controller(s,'normal'));
    }
    update(s,keys,dt);
    cam=RainSim.camera(s,cam,dt);
    for(const e of s.enemies){
      if(e.action==='windup'&&e.x>cam&&e.x<cam+1280)visible.add(e);
      if(e.action!=='windup'&&e.action!=='attack')visible.delete(e);
      if(mode==='normal'&&e.kind in ripostes&&!e.tallied&&
         (e.kind==='drowned'?e.ventAt!=null:e.action==='attack'&&e.setFeet)){
        ripostes[e.kind]++;e.tallied=true;
      }
    }
  }
 }
 assert.equal(departures,RainLevels.length);
 assert(arcs>0&&Object.values(ripostes).every(n=>n>0));
 console.log({arcs,departures,ripostes});
}
// The three dynasty captains (cranequeen, basilisk, emperor) have their own
// scripted fights now: see boss2.cjs.
// Exercise every boss hit pose and its tell on a finite-coordinate
// canvas. No test hooks or test assets in the playable build.
async function checkDrawing(){
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
 let frames=0,stack=0,bolts=0;
 const noop=()=>{},gradient={addColorStop:noop};
 function finite(...args){
  for(const v of args)if(typeof v==='number')assert(Number.isFinite(v));
 }
 const ctx=new Proxy({globalAlpha:1,save(){stack++},restore(){stack--},
  createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
  translate:finite,rotate:finite,transform:finite,scale:finite,drawImage:finite,
  lineTo:finite,moveTo:finite,arc:finite,quadraticCurveTo:finite,bezierCurveTo:finite
 },{get:(a,k)=>a[k]??noop});
 const world={console,URL,Path2D:class{},Image:class{set src(url){this.onload()}},RainSim,
   document:{currentScript:{src:'https://local.invalid/rain/foes.js'},createElement:()=>({getContext:()=>ctx})}};
 world.window=world;
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../rain/foes.js'),'utf8'),world);
 const artist=world.RainFoes;
 await artist.ready;
 const types=new Set();
 for(const [i,level] of RainLevels.entries()){
   for(const e of create(i).enemies){
    if(types.has(e.kind))continue;
    types.add(e.kind);
    if(['peacock','leech','bronze','engineer','sentinel','brute'].includes(e.kind)){
      for(const friendly of [false,true])for(const sign of [-1,1]){
        const kind=e.role==='heavy'?'wave':'bolt';
        const shot={kind,x:e.x,y:e.y,vx:380*sign,vy:-37,source:e,friendly};
        assert.equal(artist.projectile(ctx,shot,1.2),!friendly);
        assert.equal(stack,0);bolts++;
      }
    }
    const moves=e.boss?['volley','slam','rush']:['hunter','drone','engineer'].includes(e.role)?['shot']:['slash','lunge'];
    for(const phase of [1,2,3])for(const move of moves)for(const action of ['run','windup','attack','recover','hurt','dead']){
      Object.assign(e,{vx:178,action,duration:.64,phase,move,lanes:2,range:250,aim:-.33});
      for(let j=0;j<32;j++){
        e.progress=j/32;e.actionTime=e.progress*.64;
        artist.draw(ctx,e,i+e.actionTime);artist.tell(ctx,e,i+e.actionTime);
        assert.equal(stack,0);frames++;
      }
    }
   }
   if(!level.bossKind)continue;
   const {s,e,p}=encounter(i,level.bossKind);
   p.x=e.surface.x+500;e.x=p.x+100;
   e.phase=i===13?3:2;e.attackNumber=i===8||i===13?3:2;
   for(let n=0;n<151;n++){
     update(s,{},1/120);
     artist.draw(ctx,e,s.time);artist.tell(ctx,e,s.time);frames++;
     assert.equal(stack,0);
   }
   assert(s.b1&&s.b1.e===e||e.haz||e.finish); // the captains of boss1.js and boss2.js keep their own script
   for(const friendly of [true,false])for(const kind of ['bolt','wave']){
     const shot={kind,x:e.x,y:e.y,vx:420,vy:34,source:e,friendly};
     const active=artist.projectile(ctx,shot,3.5);
     if(kind==='bolt'||friendly)assert.equal(active,!friendly);
     assert.equal(stack,0);bolts++;
   }
   for(const phase of [2,3]){
      const {s,e,p}=encounter(i,level.bossKind);
      p.x=e.surface.x+500;e.x=p.x+206;
      e.phase=phase-1;
      wound(s,e,Math.ceil(e.maxHp*(phase===2?.35:.70)),1,58,'blade');
      for(let n=0;n<241;n++){
        update(s,{},1/120);artist.draw(ctx,e,s.time);artist.tell(ctx,e,s.time);frames++;
        assert.equal(stack,0);
      }
   }
 }

 let contacts=0;
 for(const [i,kind] of [[7,'drowned'],[8,'peacock'],[8,'palace'],[11,'mantis'],[11,'railhunter'],[12,'brute']]){
   for(const dir of [-1,1]){
     const {s,e,p}=encounter(i,kind);
     const floor=s.level.platforms[0];
     e.surface=p.surface=floor;
     e.x=e.originX=floor.x+635;
     p.ground=true;p.x=e.x+dir*(kind==='peacock'?360:97);p.y=floor.y;
     e.y=e.originY=p.y-(kind==='peacock'?153:0);
     e.guardUntil=10;
     if(kind==='brute'){
       s.gate={x:p.x+23,target:e};e.marked=true;
       Object.assign(e,{move:'slam',action:'attack',duration:e.stats.duration,
         actionTime:e.stats.duration*.99,face:dir,hit:true,launched:true,connected:false});
     }
     for(let j=0;j<203;j++){
       if(j===1&&kind==='railhunter')p.x=e.x-dir*94;
       if((j===12&&['drowned','palace','mantis'].includes(kind))||(j===48&&kind==='drowned')){
         p.combo=1;p.swingId=28;wound(s,e,1,-dir,0,'blade');
       }
       update(s,{},1/120);
       artist.draw(ctx,e,s.time);artist.tell(ctx,e,s.time);contacts++;
       assert.equal(stack,0);
     }
   }
 }
 console.log({enemyContacts:contacts});
 console.log({kinds:types.size,frames,bolts});
}
// Drive impact.js with actual sim payloads, including pooled objects after
// reuse. Synthetic canvas counts primitive calls, not GPU frame times.
function checkImpacts(){
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
 const blood=new Set(['#d9122b','#ff3e33','#8c0c24','#f02033','#b50625']);
 const shader={addColorStop(){}};
 const machines=new Set(),coverage=new Set();
 let samples=0,worst=0;
 for(const reduced of [false,true]){
   let ops=0,bled=false,scrap=0,saves=0;
   const finite=(...a)=>{ops++; for(const b of a)if(typeof b==='number')assert(Number.isFinite(b))};
   const ctx=new Proxy({globalAlpha:1,save(){saves++},restore(){assert(--saves>=0)},
     createRadialGradient(){return shader},createLinearGradient(){return shader},
     drawImage(b,...a){if(b.width===80)scrap++;finite(...a)},
     set fillStyle(v){if(blood.has(v))bled=true}
   },{get:(a,k)=>a[k]??finite});
   const world={console,Path2D:class{},RainSim,matchMedia:()=>({matches:reduced}),Nocturne:{active:true},
     document:{createElement:()=>({getContext:()=>ctx})}};
   world.window=world;
   vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../rain/impact.js'),'utf8'),world);
   const fx=world.RainImpact;
   const kinds=new Set();
   for(let i=0;i<RainLevels.length;i++)for(const b of create(i).enemies){
     if(kinds.has(b.kind))continue;
     kinds.add(b.kind);
     for(const source of ['blade','bow','parry'])for(const lethal of [true,false]){
       const {s,e,p,events}=encounter(i,b.kind);
       e.guardUntil=5;e.marked=false;
       p.combo=3;
       if(source==='bow')e.pin={x:2,y:-40,precise:true};
       wound(s,e,lethal?e.hp:1,1,150,source);
       const hit=events.find(q=>q.type==='hit');
       assert(hit);
       if(hit.material==='machine')machines.add(e.kind);
       fx.clear();bled=false;scrap=0;
       for(const q of events)fx.trigger(q.type,q,s);
       for(let j=0;j<29;j++){
         fx.advance(j<4?.017:.048);ops=0;fx.draw(ctx);
         assert.equal(saves,0);worst=Math.max(worst,ops);samples++;
       }
       if(hit.material==='machine'){
         assert(!bled,e.kind+' bled on '+source);assert(scrap,e.kind+' no debris');
       }
       if(hit.material==='flesh'&&source==='blade'&&!reduced&&!bled)throw Error(e.kind+' missed ink');
       coverage.add(e.kind);
     }
   }
   // Dense sweep from a normal third stroke, a reflected industrial
   // bolt and the petal dash. Exercise reuse after a crowded beat.
   for(const style of ['blade','parry','bloom']){
     fx.clear();bled=false;scrap=0;
     const s=create(12),p=s.p,floor=s.enemies[0].surface;
     s.emit=(type,d)=>fx.trigger(type,d,s);
     if(style==='bloom')s.bloom={strike:{}};
     Object.assign(p,{combo:3,surface:floor,x:floor.x+30,y:floor.y});
     const targets=s.enemies.filter(e=>['brute','mantis','railhunter','immortal','peacock'].includes(e.kind)).slice(0,4);
     assert.equal(targets.length,4);
     for(const [n,e] of targets.entries()){
       Object.assign(e,{hp:4,face:-1,x:p.x+77+n*31,y:p.y,marked:false,watch:false,surface:floor,guardUntil:3});
       wound(s,e,5,1,255,style==='bloom'?'parry':style);
     }
     let most=0;
     for(let j=0;j<50;j++){
       ops=0;fx.advance(.016);fx.draw(ctx);fx.ground(ctx,s);
       most=Math.max(most,ops);assert.equal(saves,0);
     }
     assert(!bled&&scrap>=4);
     assert(most<(style==='bloom'?600:style==='blade'?1100:750),style+' crowded '+most);
   }
 }
 assert.equal(coverage.size,28);assert.equal(machines.size,14);
 console.log({materials:coverage.size,machines:machines.size,samples,worst});
}
checkImpacts();

// Interrupt a live windup with each combo cut. Compare the actual joint
// positions used by the painter, not a count of requested animation frames.
async function recoilCheck(){
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 const noop=()=>{},gradient={addColorStop:noop};
 const ctx=new Proxy({globalAlpha:1,createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(a,k)=>a[k]??noop});
 const world={console,URL,Path2D:class{},Image:class{set src(url){this.onload()}},document:{currentScript:{src:'https://local.invalid/rain/foes.js'},createElement:()=>({getContext:()=>ctx})}};
 world.window=world;
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../rain/foes.js'),'utf8').replace('window.RainFoes={','window.RainFoes={poses,hinges,'),world);
 const artist=world.RainFoes;
 await artist.ready;
 const types=new Set();
 let hand=0,hip=0,samples=0;
 for(let i=0;i<14;i++)for(const b of create(i).enemies){
  if(types.has(b.kind)||b.role==='drone'||b.kind==='basilisk')continue;
  types.add(b.kind);
  for(let n=0;n<6;n++){
    const {s,e,p}=encounter(i,b.kind),floor=e.surface;
    Object.assign(p,{surface:floor,y:floor.y,x:floor.x+183,invulnerable:100});
    p.safe={surface:floor,x:p.x,y:floor.y};
    Object.assign(e,{x:p.x+115,face:-1,cooldown:.1,woken:true,awake:true,marked:false,watch:false});
    let prev=null;
    for(let j=0;j<79;j++){
      if(j===34){
        e.guardUntil=5;p.combo=1+n%3;
        wound(s,e,n===5?e.hp:1,1,n===2?270:160,n===3?'parry':n===4?'bow':'blade');
      }
      update(s,{},1/120);
      artist.draw(ctx,e,s.time,s.time);
      const q=artist.poses.get(e);
      if(prev&&j>=34){
        hand=Math.max(hand,Math.hypot(prev.hand.x-q.hand.x,prev.hand.y-q.hand.y));
        hip=Math.max(hip,Math.hypot(prev.hip.x-q.hip.x,prev.hip.y-q.hip.y));
        samples++;
      }
      prev={...q};
    }
  }
 }
 assert(hand<14&&hip<8,'impact displacement '+hand+' '+hip);
 console.log({recoil:types.size,samples,hand,hip});
 // A head previously reset by ~100 local units the instant a slam
 // was parried. Check the jaw tilt and the opening position together.
 let pivot=0,angle=0;
 for(const i of [10,7,8,0])for(const pattern of i===10?['slash','rush','volley','slam']:['shot'])
 for(const interrupt of [false,'hurt','stunned','dead'])for(const rate of [60,120]){
   const e=create(i).enemies.find(a=>i===10?a.kind==='basilisk':a.role==='drone');
   e.woken=e.awake=true;e.face=1;e.vx=0;e.move=pattern;e.finish=pattern==='slash'?{style:'bite'}:null;
   let age=1,prev=null;
   function sample(action,duration,end=1){
     Object.assign(e,{action,duration});
     const frames=Math.round(rate*duration*end);
     for(let j=0;j<frames;j++){
       age+=1/rate;e.progress=j/frames*end;e.actionTime=e.progress*duration;
       artist.draw(ctx,e,age);
       const f=artist.hinges.get(e);
       if(prev){
         pivot=Math.max(pivot,Math.hypot(f.x-prev.x,f.y-prev.y)*rate/120);
         angle=Math.max(angle,Math.abs(f.a-prev.a)*rate/120);
       }
       const before={...f};
       artist.draw(ctx,e,age);
       assert.deepEqual([f.x,f.y,f.a],[before.x,before.y,before.a]);
       prev=before;
     }
   }
   sample('idle',.2);sample('windup',e.stats.wind);sample('attack',e.stats.duration,interrupt?.28:1);
   if(interrupt){
     e.hitAt=age;e.hitSource='parry';e.hitDir=-1;e.hitCombo=0;e.hitPower=150;
     sample(interrupt,interrupt==='hurt'?.27:.79);
   }else sample('recover',e.stats.wait);
   if(interrupt!=='dead')sample('idle',.22);
 }
 assert(pivot<12&&angle<.19);
 console.log({pivot,angle});
 // Sword geometry uses the visible blade tip. The three captains with
 // curved swords must contact the painted reservation, also while hit.
 let contacts=0,tipError=0;
 for(const face of [-1,1])for(const i of [8,9,13])for(const phase of [1,2,3]){
   const e=create(i).enemies.find(a=>a.boss);
   const [rim,tip]=i===8?[-27,82]:i===13&&phase!==3?[-23,94]:[-14,80];
   Object.assign(e,{phase,face,vx:0,move:'slam',attackNumber:2,action:'attack',duration:e.stats.duration,
     x:0,y:0,progress:.28,actionTime:e.stats.duration*.28,awake:true,woken:true});
   if(i===13)e.stats.height=[0,253,213,171][phase];
   for(let combo=0;combo<=3;combo++){
     if(combo)Object.assign(e,{hitDir:1,hitAt:2.938,hitPower:256,hitCombo:combo,hitCrossCut:combo<3,hitPlunge:combo===3});
     artist.draw(ctx,e,3);
     const q=artist.poses.get(e),k=e.stats.height/150,theta=q.lean+q.angle;
     const x=k*(q.hip.x+q.hand.x*Math.cos(q.lean)-q.hand.y*Math.sin(q.lean)+rim*Math.cos(theta)+tip*Math.sin(theta));
     const y=k*(q.hip.y+q.hand.y*Math.cos(q.lean)+q.hand.x*Math.sin(q.lean)+rim*Math.sin(theta)-tip*Math.cos(theta));
     tipError=Math.max(tipError,Math.hypot(x-98,y));
     assert(Math.hypot(q.hand.x-q.near.x,q.hand.y-q.near.y)>14);
     contacts++;
   }
 }
 console.log({tipError,contacts});
 assert(tipError<3);
}
recoilCheck().catch(e=>{console.error(e);process.exitCode=1});

checkDrawing().catch(e=>{console.error(e);process.exitCode=1});
