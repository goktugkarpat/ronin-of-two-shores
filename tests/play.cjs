global.window=global;
require('../rain/levels.js');
require('../rain/sim.js');
const assert=require('assert/strict');
const {levels,create,update}=RainSim;
// Exercise late encounters in isolation without adding a playable mid-street start.
function createArena(index,upgrades,emit){
 const full=levels[index],start=full.streetLamps[0];
 const surface=full.platforms.find(b=>!b.thin&&b.y===start.y&&b.x<=start.x&&start.x<=b.x+b.w);
 assert.ok(surface);
 try{
   levels[index]={...full,spawn:start,encounters:full.encounters.filter(e=>e.x>start.x)};
   const s=create(index,upgrades,emit);
   Object.assign(s.p,{surface,safe:{...start,surface},invulnerable:1});
   for(const item of s.level.pickups)if(item.kind==='heart'&&item.x<start.x)item.taken=true;
   return s;
 }finally{
   levels[index]=full;
 }
}
// Live streets branch and climb: rota.cjs finds the way. The scripted runner
// below knows the frozen streets only (see sabit.cjs).
let guide;
function pathfinder(){
  if(guide===undefined){
    try{guide=require('./rota.cjs').controller||null}catch(e){if(e instanceof SyntaxError)throw e;guide=null}
  }
  return guide;
}
function controller(s,style='normal'){
  if(!window.RainLevels.frozen&&pathfinder())return guide(s,style==='normal'||style==='arena'?'any':style);
  // The rebuilt captains need their own answers on the frozen streets too.
  if(s.boss&&style!=='rush')for(const n of ['./boss1.cjs','./boss2bot.cjs','./boss3bot.cjs']){let duel;try{duel=require(n)}catch(e){if(e instanceof SyntaxError)throw e}const own=typeof duel==='function'&&duel(s,style);if(own)return own}
  const {p,level}=s;
  const i={move:1};
  if(!p.hook&&p.hp>0){
    const enemy=s.enemies.filter(e=>e.hp>0&&(!e.boss||e.awake)).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];
    const d=enemy?enemy.x-p.x:Infinity;
    const hasThreat=enemy&&Math.abs(d)<405&&Math.abs(enemy.y-p.y)<240&&enemy.y-p.y<95;
    const skyline=style==='high'&&((s.index===0&&p.x>1800&&p.x<4360)||(s.index===5&&p.x>3910&&p.x<6380));
    if(p.ground&&p.surface){
     const dist=p.surface.x+p.surface.w-p.x;
     const hook=level.hooks.find(h=>h.left===p.surface);
     if(p.surface.ride){
       if(p.surface.waiting){
         const gap=p.surface.x+p.surface.w*.5-p.x;
         if(Math.abs(gap)>123)i.move=Math.sign(gap);else {i.move=0;i.attack=true}
       }else if(p.surface.travel&&!p.surface.docked)i.move=0;
       else if(dist<63)i.jump=true;
     }else if(hook&&dist<145)i.grapple=true;
     else if(!hook&&!p.surface.thin&&dist<63&&p.surface.x+p.surface.w<level.width-10)i.jump=true;
    }
    if(!p.ground&&p.vy>0&&p.airJump&&p.action!=='hurt'&&p.vy<100){
      if(skyline)i.jump=!p.skyline||p.y>45;
      else if(!s.rides.some(b=>b.travel&&p.x>b.startX-120&&p.x<b.startX+65)&&p.y>260&&p.y<530)i.jump=true;
    }
    if(s.nearHook&&s.nearHook.x>p.x&&s.nearHook.x-p.x<280)i.grapple=true;
    if(hasThreat && style!=='rush' && !i.jump && !i.grapple){
      i.move=Math.abs(d)<100?0:Math.sign(d);
      if(Math.abs(d)<150&&enemy.y>p.y-138)i.attack=true;
      else if(style!=='melee')i.bow=true;
      if(enemy.action==='windup'&&enemy.progress>.9&&enemy.move!=='volley'&&enemy.move!=='shot'&&p.parryCd===0&&Math.abs(d)<210)i.parry=true;
    }
    // A red mark cannot be parried. Leave the ground as the blow arrives.
    const red=s.enemies.find(e=>e.peril&&e.hp>0&&(e.action==='windup'&&e.duration-e.actionTime<.11||e.tech==='stomp'&&e.air?.u>.80)&&Math.abs(e.x-p.x)<(e.tech==='charge'?330:235));
    if(red&&p.ground){i.parry=false;i.attack=false;i.bow=false;i.jump=true}
    else if(red)i.parry=false;
    if(s.shots.some(q=>!q.friendly&&Math.abs(q.x-p.x)<83&&(q.x-p.x)*q.vx<0)&&p.parryCd===0)i.parry=true;
    if(style==='rush'&&s.boss){i.move=Math.abs(d)<100?0:Math.sign(d);i.attack=true}
    if(style==='tickets'&&s.post?.near&&!s.post.testFired&&!i.jump&&!i.attack&&p.ground&&!p.duration&&!p.surface?.waiting){
      i.bow=true;s.post.testFired=s.time;
    }
    if(style==='freight'){
      const k=s.nearKnot;
      // Hold a clear shot on the red tie, let the freight fall, then follow
      // the raised span on foot instead of grappling over it.
      if(k&&p.ground&&!i.jump&&!i.grapple&&k.x>p.x+325&&k.x-p.x<560&&!hasThreat){
        i.move=0;i.parry=false;i.attack=false;i.bow=!p.duration&&!s.shots.some(q=>q.kind==='arrow');i.up=i.bow;
      }else if(k&&p.ground&&!i.jump&&!i.grapple&&k.load===s.bridge&&k.x-p.x<=157){
        i.move=0;i.bow=false;i.attack=true;
      }
      if(s.bridge?.openAt!=null&&p.x>s.bridge.x-250&&p.x<s.bridge.x+s.bridge.w+30){
        i.grapple=false;i.jump=false;
        if(s.bridge.goneUntil)i.move=0;
      }
    }
    // The Switchyard drone can hover beyond a grounded cut.
    if(style==='melee'&&p.ground&&!i.grapple&&s.enemies.some(e=>
      e.kind==='drone'&&e.hp>0&&p.y-e.y>=138&&Math.abs(e.x-p.x)<154))i.jump=true;
    if(p.wall)i.jump=true;
  }
  return i;
}
function run(index, rate=120, style='normal',upgrades={},debug=false){
 const events=[],outcome={name:levels[index].name};
 const start=style==='arena'?createArena:create;
 const s=start(index,upgrades,(event,d)=>{events.push([event,d]);if(debug&&['jump','hook','rescue','death','exit','hurt','boss','victory','break'].includes(event))console.log(event,+s.time.toFixed(1),Math.round(s.p.x),Math.round(s.p.y),d.kind||'');});
 const dt=1/rate;
 const {p,level}=s;
 const {frameLift,frameScale}=p;
 assert.equal(frameScale,1);
 assert.ok(Number.isFinite(frameLift));
 if(style==='parkour'){s.enemies=s.enemies.filter(e=>e.boss)}
 for(let n=0;n<rate*(level.bossKind?200:100)&&!s.done;n++){
  const i=controller(s,style);
  update(s,i,dt);
  assert(Number.isFinite(p.x+p.y+p.vx+p.vy+p.energy+p.progress));
  assert(p.y<=860);
  // The view may follow a climb, but never turns into NaN or zooms.
  assert(Number.isFinite(p.frameLift));
  assert.equal(p.frameScale,frameScale);
 }
 outcome.result=events.at(-1)?.[0];
 outcome.duration=+s.time.toFixed(2);
 outcome.dx=Math.round(p.x-level.width);
 outcome.hp=p.hp;
 for(const tag of ['hook','jump','rescue','break','parry','hit','hurt','relic','victory','exit','death']) outcome[tag]=events.filter(([t])=>t===tag).length;
 return {s,events,outcome};
}
module.exports=run;
module.exports.controller=controller;
if(require.main===module){
 const args=process.argv.slice(2);
 const indices=args[0]==='all'?[0,1,2,3,4,5,6]:[+args[0]];
 console.table(indices.map(i=>run(i,+args[1]||120,args[2],{},!!args[3]).outcome));
}
