// Optional cuts and street mechanisms must work independently of the display rate.
'use strict';
require('./sabit.cjs');
const assert=require('node:assert/strict');
const runRoute=require('./play.cjs');
const {create,update}=RainSim;
const results={high:0,pass:0,air:0,double:0,loads:0,bridge:0,tether:0,camera:0,deflect:0,meleeRoute:0};
for(const hz of [60,90,120,144,165,200,240]){
 const dt=1/hz;
 // Verify that the high Switchyard route remains playable without the bow.
 const yard=runRoute(2,hz,'melee');
 assert.equal(yard.outcome.exit,1);
 assert.ok(yard.events.some(([key,d])=>key==='break'&&d.kind==='drone'));
 assert.ok(!yard.events.some(([key])=>key==='bow'));
 results.meleeRoute++;
 function world(i){
   const events=[];
   const s=create(i,{},(key,d)=>events.push([key,d,s.time]));
   const p=s.p;
   s.gate=null; // The fixture starts beyond the cleared patrol gate.
   const stand=(surface,x,face=1)=>{
     const y=surface.y;
     Object.assign(p,{x,y,surface,face,vx:0,vy:0,ground:true,safe:{x,y,surface}});
   };
   const run=(secs,input={})=>{
     for(let j=0;j<Math.ceil(secs*hz);j++)update(s,typeof input==='function'?input(j):input,dt);
   };
   const calls=k=>events.filter(a=>a[0]===k);
   return {p,s,stand,run,calls};
 }
 for(const face of [-1,1]){
   for(const mode of ['high','pass','air']){
     const {p,s,stand,run,calls}=world(0);
     const e=s.enemies.find(e=>e.kind==='guard');
     s.enemies=[e];
     const floor=e.surface;
     e.x=floor.x+floor.w*.5;e.cooldown=3;
     stand(floor,e.x-(mode==='pass'?234:115)*face,face);
     if(mode==='air'){
       run(.32,j=>({jump:j===0}));assert.ok(!p.ground);
     }
     run(.87,j=>({up:mode==='high',down:mode==='air',attack:j===0,dash:mode==='pass'&&j===0}));
     const swings=calls('swing'),hits=calls('hit');
     const where=mode+' '+face+' at '+hz;
     assert.equal(swings.length,1,where);
     assert.equal(hits.length,1,where);
     assert.equal(hits[0][1].combo,mode==='pass'?1:3);
     assert.equal(hits[0][1].passCut,mode==='pass');
     assert.equal(hits[0][1].plunge,mode==='air');
     assert.equal(calls('sheathe').length,1,where);
     assert.ok(p.ground&&p.y===floor.y,where);
     assert.equal(calls('land').filter(a=>a[1].plunge).length,mode==='air'?1:0);
     const delay=hits[0][2]-swings[0][2],need=swings[0][1].contactAt*swings[0][1].duration;
     assert.ok(delay>=need-1e-6&&delay<need+dt+(mode==='air'?.095:.0001),where);
     results[mode]++;
   }
 }
 for(const stage of [1,4,5])for(const manual of [false,true]){
    const {s,p,stand,run,calls}=world(stage);
    const c=s.cargo[0],e=s.enemies.find(a=>a.sentry===c);
    assert.ok(e);s.enemies=[e];
    stand(e.surface,c.x-442); run(.8);
    assert.ok(s.nearKnot,[stage,c.x,c.y,p.x,p.y,p.face,s.gate?.x].join('/'));
    const aim=manual?Math.atan2(c.y-p.y+114,c.x-p.x):NaN;
    run(1.33,j=>({up:!manual,bow:j===0,aim}));
    assert.equal(calls('rope').length,1);assert.equal(calls('cargo').length,1);
    const [,d,at]=calls('cargo')[0];
    assert.equal(d.count,1);assert.equal(e.action,'stunned');
    assert.ok(at>=c.openAt+.44-1e-6&&at<c.openAt+.44+dt);
    assert.equal(e.hp,e.maxHp);assert.equal(p.hp,p.maxHp);
    while(e.action==='stunned'&&s.time-at<1.56)update(s,{},dt);
    assert.ok(Math.abs(s.time-at-1.3)<dt*1.1);
    run(1,j=>({up:true,bow:j===0,aim}));
    assert.equal(calls('cargo').length,1);
    results.loads++;
 }

 for(const sword of [false,true]){
   const {s,p,stand,run,calls}=world(5);s.enemies=[];
   const b=s.bridge;
   const shore=s.level.platforms.find(f=>f.x+f.w===b.x);
   stand(shore,b.switchX-(sword?108:345));assert.ok(b.goneUntil);
   run(1.6,j=>({up:!sword,bow:!sword&&j===0,attack:sword&&j===0}));
   assert.equal(calls('bridge').length,1);
   assert.ok(!b.goneUntil);assert.equal(calls('latch').length,1);
   assert.ok(Math.abs(calls('latch')[0][2]-b.openAt-.74)<=dt+.0001);
   run(sword?2.20:2.65,{move:1});
   assert.ok(p.ground&&p.x>b.x+b.w&&calls('rescue').length===0);
   results.bridge++;
 }
 // The light tether takes over from the yard trolley: both ways, with
 // nobody holding a key, and never through a carriage.
 for(const reverse of [false,true]){
   const {s,p,stand,run,calls}=world(2);s.enemies=[];
   const h=s.level.hooks.find(h=>h.left&&h.right),deck=reverse?h.right:h.left,face=reverse?-1:1;
   stand(deck,h.x-face*300,face);
   if(p.x<deck.x+40||p.x>deck.x+deck.w-40)stand(deck,reverse?deck.x+60:deck.x+deck.w-60,face);
   run(.1);assert.ok(s.nearHook);
   const from=s.time;
   run(.6,j=>({grapple:j===0}));
   assert.equal(calls('tether').length,1);
   const drop=calls('tetherdrop')[0];
   assert.ok(drop&&drop[2]-from<=.46,'tether time '+hz);
   assert.ok(drop[1].vx*face>430,'tether speed '+hz);
   assert.ok(!p.hook&&p.airJump&&p.airDash);
   results.tether++;
 }
 for(const face of [-1,1])for(const at of [.36,.46,.56,.62,.68,.73,.8,.94]){
   const {s,p,stand,run,calls}=world(0);
   const e=s.enemies.find(e=>e.kind==='guard');
   s.enemies=[e];e.cooldown=3;
   const deck=e.surface;
   e.x=deck.x+deck.w*.56;
   stand(deck,e.x-face*110,face);
   run(1.6,j=>({jump:j===0||j===Math.round(hz*.32),attack:j===Math.round(hz*at),down:j===Math.round(hz*at)}));
   const hits=calls('hit');
   assert.equal(hits.length,1,'Double jump dive '+at+'s / '+hz+'Hz / '+face);
   assert.ok(hits[0][1].plunge&&hits[0][2]-at<.28);
   assert.ok(p.ground&&p.y===deck.y);
   results.double++;
 }
 // One guard earns only one parry from one blow, even while it is held in
 // the sword's path. (The Ferryman's own reads live in boss1.cjs.)
 {
    const {s,p,stand,run,calls}=world(0);
    const e=s.enemies.find(e=>e.kind==='guard');
    s.enemies=[e];e.cooldown=0;
    stand(e.surface,e.x-105);p.energy=4;p.regenWait=4;
    let blow=0;
    for(let n=0;n<hz*4&&(!blow||n<blow+hz*.45);n++)run(dt,()=>{
      const now=e.action==='windup'&&(e.duration||1)*(1-e.progress)<.05&&!p.parryCd&&!blow;
      if(now)blow=n;return{parry:now};
    });
    assert.equal(calls('guard').length,1);
    assert.equal(calls('parry').length,1);
    assert.ok(p.energy>4);assert.equal(p.hp,p.maxHp);
    results.deflect++;
 }
 // Camera framing leaves room for the coat at either wall. When the
 // pair split for the next phase, both are still visible.
 for(const zone of [3,6])for(const side of [-1,1]){
   const {s,p}=world(zone),edge=s.level.arenaX;
   const e=s.enemies.find(e=>e.boss);
   s.boss=e;s.lockX=edge;
   p.x=edge+640+side*613;
   e.x=p.x-side*128;
   let cam=edge;
   for(let k=0;k<hz;k++)cam=RainSim.camera(s,cam,dt);
   assert.ok(p.x-cam>119&&p.x-cam<1161);
   assert.ok(Math.abs(cam-edge)<=100);
   e.x=edge+640-side*520;
   for(let k=0;k<hz;k++)cam=RainSim.camera(s,cam,dt);
   assert.ok(p.x-cam>=46&&p.x-cam<=1234);
   assert.ok(e.x-cam>=99&&e.x-cam<=1181);
   e.x=edge+640-side*613;
   for(let k=0;k<hz;k++)cam=RainSim.camera(s,cam,dt);
   assert.ok(Math.abs(cam-edge)<.05);
   results.camera++;
 }
}
console.log(results);
