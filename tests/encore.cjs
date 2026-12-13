// Optional cuts and street mechanisms must work independently of the display rate.
'use strict';
const assert=require('node:assert/strict');
const runRoute=require('./play.cjs');
const {create,update}=RainSim;
const results={high:0,pass:0,air:0,double:0,loads:0,bridge:0,rail:0,camera:0,deflect:0,meleeRoute:0};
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
 for(const reverse of [false,true]){
   const {s,p,stand,run,calls}=world(2);s.enemies=[];
   const r=s.rails[0],deck=reverse?r.right:r.left;
   const sign=reverse?-1:1;
   stand(deck,reverse?deck.x+115:deck.x+deck.w-115,sign);
   run(1.65);assert.equal(s.nearRail,r);
   run(1.41,j=>({grapple:j===0}));
   assert.equal(calls('hook')[0][1].rail,true);
   assert.equal(p.surface,reverse?r.left:r.right);
   assert.equal(calls('rescue').length,0);
   results.rail++;
 }
 {
   const {s,p,stand,run,calls}=world(2);s.enemies=[];
   const r=s.rails[0];
   // If the trolley is still at the opposite end, use the ordinary cable.
   stand(r.right,r.right.x+103,-1);
   run(1.5,j=>({grapple:j===0}));
   assert.equal(calls('hook')[0][1].rail,false);assert.equal(p.surface,r.left);
   assert.equal(calls('rescue').length,0);results.rail++;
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
 // The Ferryman's slam produces a direct impact and two waves. All
 // reflections remain live, but one guard earns only one parry.
 {
    const {s,p,stand,run,calls}=world(6);
    const e=s.enemies.find(e=>e.kind==='ferryman');
    stand(e.surface,e.x-159);p.energy=4;p.regenWait=4;
    run(1.6,()=>({parry:e.action==='windup'&&e.progress>.972&&!p.parryCd}));
    assert.equal(calls('guard').length,1);
    assert.equal(calls('slam').length,1);
    assert.equal(calls('parry').length,1);
    assert.equal(p.energy,32);assert.equal(p.hp,p.maxHp);
    assert.equal(e.hp,e.maxHp-9);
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
