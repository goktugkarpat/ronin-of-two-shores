require('./sabit.cjs');
const assert=require('node:assert/strict');
const run=require('./play.cjs');
require('../rain/techniques.js');
require('../rain/contraptions.js');
require('../rain/finale.js');
const all=[0,1,2,4,5,7,11,12];
function intention(s){
  const p=s.p,f=s.finale,x=p.x-f.x;
  const input=run.controller(s);
  if(!f.armed||f.won!==null||f.miss)return input;
  if(f.kind==='rod'&&x>-170&&x<0)return {move:1,dash:true};
  if(f.kind==='silk'&&x>-539&&x<130)return {move:1,jump:p.ground&&x> -425};
  if(f.kind==='express'&&x>-65&&x<1366){
    return {move:1,jump:p.ground&&x>218&&x<350||p.ground&&x>745&&x<857,
      dash:x>480&&x<612||x>1062};
  }
  if(f.kind==='rose'&&x>-190&&x<40)return {move:1,jump:p.ground&&x<-90,attack:!p.ground&&x>-120};
  if(f.kind==='gong'&&Math.abs(x)<150)return {move:1,parry:true};
  if(f.kind==='kiln'&&x>-206&&x< -64)return {move:1,attack:true};
  return input;
}
function full(i,hz,directed){
  const events=[];
  let s;
  s=RainSim.create(i,{},(type,d)=>{events.push([type,d]);RainFinale.event(s,type,d)});
  RainFinale.create(s);
  const p=s.p,f=s.finale,dt=1/hz;
  for(let n=0;n<hz*134&&!s.done;n++){
    RainSim.update(s,directed?intention(s):run.controller(s),dt);
    RainFinale.step(s,dt);
    if(process.argv.includes('--trace')&&f.armed&&p.x>f.x-570&&p.x<f.x+1410&&n%Math.ceil(hz/12)===0)
      console.log(i,Math.round(p.x-f.x),Math.round(p.y),p.action,f.bits,f.won,f.charge);
    assert(Number.isFinite(p.x+p.y+p.vx+p.vy+p.energy));
    assert(p.energy<=p.maxEnergy);
  }
  const label=i+'/'+hz+'/'+directed;
  assert.equal(events.at(-1)?.[0],'exit','Route stalled '+label);
  const awards=events.filter(([e])=>e==='finale');
  assert(awards.length<=1,'Repeated finale '+label);
  if(directed){
    assert.notEqual(f.won,null,'Never triggered '+label);
    assert.equal(awards.length,1);
    const end=events.findIndex(([e,d])=>e==='arenaclear'&&d.left===0);
    assert(end>=0&&end<events.findIndex(([e])=>e==='finale'));
  }
  return awards.length;
}
// When approaching from a rescue path the patrol can be released without
// its last seal callback. The check is deliberately keyed to the world.
for(const i of [3,6,8,9,10,13]){
  const s=RainSim.create(i,{},()=>{});
  RainFinale.create(s);assert.equal(s.finale,null);
  RainFinale.step(s,1/120);
}
{
  let awards=0;
  const s=RainSim.create(0,{},(kind,d)=>{if(kind==='finale')awards++});
  RainFinale.create(s);
  const p=s.p,f=s.finale;
  const x=f.x,y=f.y;
  Object.assign(p,{x:x-10,y,action:'dash',energy:18,dashCd:.4});
  s.shots.push({x,y,friendly:true,life:1},{x,y,friendly:false,life:1},{x:x-1400,y,friendly:false,life:1});
  RainFinale.step(s,1/60);
  assert.equal(f.armed,false);
  assert.equal(p.energy,18);
  s.cleared=true;
  RainFinale.step(s,1/60);RainFinale.step(s,1/60);
  assert.equal(p.energy,42);
  assert.equal(p.dashCd,0);assert.equal(awards,1);
  assert.equal(s.shots.length,2);assert(s.shots[0].friendly);
}
{
  const s=RainSim.create(12,{},()=>{});
  RainFinale.create(s);
  const p=s.p,f=s.finale,x=f.x,y=f.y-112;
  Object.assign(p,{x:x-307,y:f.y});
  s.cleared=true;
  s.shots.push({x,y,friendly:true,life:.53,kind:'arrow'});
  RainFinale.step(s,1/120);
  assert.equal(f.trigger,0);
  assert.equal(f.won,null);
  s.time=1.06;
  RainFinale.step(s,1/120);
  assert.equal(f.won,1.06);
}
{
  const s=RainSim.create(2,{},()=>{});
  RainFinale.create(s);s.cleared=true;
  const f=s.finale;
  s.p.x=f.x+6;RainFinale.step(s,1/60);
  s.time=6;RainFinale.step(s,1/60);
  assert(f.miss);
  s.p.x=f.x-210;RainFinale.step(s,1/60);
  assert.equal(f.miss,false);
  assert.equal(f.start,null);
}
const rates=process.argv.includes('--full')?[30,60,75,90,120,144,165,240]:[60,120];
let normal=0,directed=0;
for(const hz of rates)for(const i of all){
  normal+=full(i,hz,false);
  directed+=full(i,hz,true);
}
console.log({traversals:rates.length*all.length*2,normalWins:normal,directedWins:directed});
