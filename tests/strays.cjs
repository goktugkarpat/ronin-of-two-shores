'use strict';
// Runs both from econ-/ and when copied to audit/tests/.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=fs.existsSync(path.join(__dirname,'../rain/cats.js'))?path.join(__dirname,'..'):path.join(__dirname,'../audit');
require(path.join(root,'tests/rota.cjs'));
const src=fs.readFileSync(process.argv[2]||path.join(root,'rain/cats.js'),'utf8');
const coords=[];
for(const reduced of [false,true]){
 const window={matchMedia:()=>({matches:reduced})};
 vm.runInNewContext(src,{window});
 const cats=window.RainCats;
 let paid=0;
 for(let i=0;i<Math.min(cats.strays.length,RainLevels.length);i++){
  const events=[],s=RainSim.create(i,{},(t,d)=>{if(t==='stray')events.push(d)});
  s.enemies=[];s.boss=null;s.strays=[];
  const frame=()=>{s.time+=1/30;cats.draw(null,s,-1e6,s.time,false)};
  function locate(){
   frame();
   const group=cats.list().filter(c=>c.stray);
   assert.equal(group.length,1,'strays on street '+(i+1)+' reduced='+reduced);
   return group[0];
  }
  const c=locate(),pos=[c.title,c.x,c.b.y];
  if(reduced)assert.deepEqual(pos,coords[i]);else coords.push(pos);
  const p=s.p;
  Object.assign(p,{x:c.x+74,y:c.b.y,vx:0,hp:5});
  frame();p.x=c.x;p.y+=74;frame();p.y=c.b.y;p.hp=0;frame();p.hp=5;
  s.enemies=[{x:c.x+220,y:c.b.y,hp:1}];frame();
  assert.equal(events.length,0,'distance, death or hostile');
  s.enemies=[];frame();
  assert.equal(events.length,1,'award on street '+(i+1)+' reduced='+reduced);
  assert.equal(events[0].amount,i>=14?1:2);assert.equal(events[0].id,'stray-'+i);assert.equal(events[0].name,c.title);
  paid+=events[0].amount;
  for(let k=0;k<80;k++)frame();
  assert.equal(events.length,1,'no repeated payment');
  if(reduced){
   assert.equal(c.mode,'sit');assert.equal(c.stand,0);assert.equal(c.lift,0);
   assert.deepEqual([c.title,c.x,c.b.y],pos);
   const ctx=new Proxy({globalAlpha:1},{get(o,k){return k in o?o[k]:(...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),k)}}});
   cats.draw(ctx,s,c.x-640,s.time,true);cats.front(ctx,s,c.x-640,s.time);
  }
  s.strays=[c.stray];cats.clear();assert.ok(locate().found);frame();
  assert.equal(events.length,1,'no repeated payment after reload');
 }
 console.log({reduced,streets:coords.length,paid});
}
