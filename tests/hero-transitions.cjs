'use strict';
// Exercise fast edges and held controls through the actual combat simulation.
// The two wrists are compared in screen space after the depth exchange and roll.
const assert=require('node:assert/strict');
const {load,game,metrics,d}=require('./hero-grips.cjs'),hero=load();
const frames={all:0,brace:0,pull:0,exit:0,interrupt:0,link:0,air:0};
const peak={};
function maximum(name,v){assert(Number.isFinite(v));peak[name]=Math.max(peak[name]||0,v)}
for(const hz of [30,60,90,120,165,240])for(const face of [1,-1])
for(const name of ['taps','hold','reply','reverse','hook','light','heavy','wall','hurtAir','hurtFlip','bow']){
 const wall=name==='wall',hook=name==='hook',tether=name==='light'||name==='heavy';
 if((wall||hook)&&face===-1)continue;
 const s=game(wall?0:14,face),p=s.p,b=s.level.platforms[wall?3:hook?1:0],x=wall?2610:hook?2580:985;
 Object.assign(p,{x,y:b.y,surface:b,safe:{surface:b,x,y:b.y},ground:true});
 Object.assign(s,{arena:null,arenas:[],gate:null,nextTarget:null,lockX:null,targetsLeft:0,cargo:[],knots:[]});
 if(tether||name==='reply'){
   const e=RainSim.enlist(s,{kind:name==='heavy'?'heavy':'guard',x:p.x+face*(tether?355:108),y:p.y,
     surface:b,awake:true,elite:false,patrol:false,doze:false,guardUntil:6},1);
   s.enemies=[Object.assign(e,{face:-face,hp:8,cooldown:tether?6:.19})];
 }
 const tag=name+' '+face+' at '+hz+' Hz';
 let previous,braced=false,answered=false,grip=false,returned=false,charged=false,onWall=false;
 const swings=[];
 const sub=Math.ceil(120/hz);
 for(let i=0;i<hz*(name==='hold'?2.7:1.64);i++){
   const t=i/hz,key=(...ts)=>ts.some(v=>i===Math.round(v*hz));
   if(name==='hurtAir'&&key(.53)||name==='hurtFlip'&&key(.47)){
      p.invulnerable=0;RainSim.hurt(s,-face);
   }
   const input=tether?{grapple:key(.266),attack:key(.39,.72,.98)}:{
     taps:{attack:key(.2,.42,.68)},
     hold:{attack:t>.2&&t<2.12},
     reply:{parry:!braced&&s.enemies[0]?.action==='attack'&&(braced=true),
       attack:p.deflected&&!answered&&s.time>=p.counterAt+.1&&(answered=true)},
     reverse:{attack:key(.2,.58),parry:key(.35),move:t>.316&&t<.73?-face:0},
     bow:{bow:t>.22&&t<.71,aim:face===1?-.52:Math.PI+.52,parry:key(.43,.96)},
     hurtAir:{jump:key(.22),move:t<.49?.68*face:0,attack:key(.405,.81)},
     hurtFlip:{jump:key(.1,.32),jumpHeld:t<.62,move:t<.46?.75*face:0,attack:key(.83)},
     hook:{move:t<1.39?1:0,grapple:key(.4),up:t<.7,attack:key(.795,1.05)},
     wall:{move:t<.95?1:-1,jump:key(.29,.975),jumpHeld:t<.83||t>.95&&t<1.31,up:t>.73&&t<.94}
   }[name];
   // Only the first simulation step sees a press on jump, parry or hook.
   for(let j=0;j<sub-1;j++){
     RainSim.update(s,input,1/(hz*sub));
     input.jump=input.grapple=input.parry=false;
   }
   const {q,a}=metrics(hero,s,hz*sub,input);
   const r=q.spin*2*Math.PI,c=Math.cos(r),z=Math.sin(r);
   const world=pt=>({x:q.face*(pt.x*c-(pt.y+85)*z),y:pt.x*z+(pt.y+85)*c-85});
   const near=world(q.near.palm),far=world(q.far.palm),head=world(q.head);
   if(a==='attack'&&previous?.id!==p.swingId)swings.push(p.combo);
   if(a==='charge')charged=true;
   if(p.hook)grip=true;
   if(p.pose==='climb')onWall=true;
   if(previous){
     const hands=Math.max(d(near,previous.near),d(far,previous.far));
     if(previous.grip&&!p.hook){
       if(hz>=120)maximum('exit',hands);
       frames.exit++;
     }
     if(grip&&!returned&&a==='attack'){
       if(hz>=120)maximum('grasp',hands);
       if(hz===240)maximum('grasp240',hands);
       frames.pull++;returned=true;
     }
     if(a==='hurt'){
       if(previous.a!==a){frames.interrupt++;if(hz>=120)maximum('hurt',hands)}
       if(hz===240){maximum('impact',d(head,previous.head));frames.air++}
     }
     if(a==='parry'&&previous.a==='bow'&&hz>=120)maximum('bow',hands);
     if(name==='reverse'&&a==='parry'&&q.face!==previous.face&&hz===240){
       maximum('pivot',hands);frames.brace++;
     }
     if(name==='wall'&&previous.climb&&!p.pose&&hz===240)maximum('wall',hands);
     if(a==='attack'&&q.blade.out>.01){maximum('lock',d(q.near.palm,q.blade.grip));frames.link++}
   }
   previous={a,near,far,head,grip:!!p.hook,climb:p.pose==='climb',id:p.swingId,face:q.face};
   frames.all++;
 }
 if(name==='reply')assert(braced&&answered&&p.perfectAt>=0&&p.riposteSwing>0,tag);
 if(name==='taps')assert.deepEqual(swings,[1,2,3],tag);
 if(name==='hold')assert(charged&&swings.length>=4,tag);
 if(tether||hook)assert(returned,tag);
 if(wall)assert(onWall,tag);
}
// A follow-up can start just after the displaced wrist passes ±π.
// Sample both cross-body accents with a nearly seated blade.
const rates=[30,60,90,120,165,240];
let links=0,wraps=0,deaths=0;
for(const hz of rates)for(const face of [-1,1]){
 const step=Math.ceil(120/hz);
 for(const skew of [0,.05])for(const cycle of [0,1]){
   const s=game(14,face),p=s.p;p.cutCycle=cycle;
   let last;
   for(let i=0;i<hz*1.17;i++){
     const tap=(...ts)=>ts.some(v=>i===Math.round(v*hz));
     const {q}=metrics(hero,s,hz,{attack:tap(.18,.45+skew,.76+2*skew)});
     frames.all++;
     if(p.action!=='attack'){last=null;continue}
     const a=q.blade.angle,current={a,out:q.blade.out,id:p.swingId};
     if(last&&current.id!==last.id&&p.combo>=2){
       links++;
       if(q.s.edgeFrom.angle>1&&p.combo===2)wraps++;
       if(p.progress<.001)maximum('redraw',Math.abs(q.blade.out-last.out));
     }
     if(last&&p.combo===2&&p.progress<.27&&q.s.edgeFrom?.action==='attack'){
       const angle=Math.atan2(Math.sin(a-last.a),Math.cos(a-last.a));
       if(hz>=120)maximum('sweep',Math.abs(angle)*hz);
       if(hz===240)maximum('backtrack',-angle);
       if(q.s.edgeFrom.angle>1&&p.progress>.12&&p.progress<.192){
         const point=q.near.palm.y+Math.sin(a)*(9+86*q.blade.projection)-8*Math.cos(a);
         assert(point< -120,'The rising wrist dipped before the second cut.');
       }
     }
     last=current;
   }
 }
 // An aerial knockout must come down on one boot before the supporting
 // palm meets the deck. Test the double-jump apex, including the roll.
 const s=game(14,face),p=s.p;let hit=false,land=false,last;
 for(let i=0;i<hz*1.5&&!s.done;i++){
   const key=(...ts)=>ts.some(v=>i===Math.round(v*hz));
   if(key(.63)){p.hp=1;p.invulnerable=0;RainSim.hurt(s,-face);hit=true}
   const input={move:i/hz<.7?face*.83:0,jump:key(.22,.47),jumpHeld:i/hz<.75};
   for(let j=1;j<step;j++){RainSim.update(s,input,1/(hz*step));input.jump=false}
   const {q}=metrics(hero,s,hz*step,input);
   frames.all++;
   if(!hit)continue;
   const {head,near:{palm},pelvis}=q;
   if(!p.ground&&p.progress>.35){
     assert(palm.y< -48&&pelvis.y< -61,'Falling in a grounded kneel.');
   }
   if(p.ground&&last){
     if(!land){maximum('touch',d(last.head,head));deaths++}
     land=true;
     if(hz>=120)maximum('drop',d(last.head,head)*hz);
     maximum('pullback',last.palm.y-palm.y);
     if(p.progress>.94)maximum('rest',d(palm,{x:56,y:-7}));
   }
   last={head:{...head},palm:{...palm}};
 }
}
assert(links>=80&&wraps>=24&&deaths===12);
assert(peak.redraw<.001&&peak.sweep<115&&peak.backtrack<.04,'Late draw crossed its own arc.');
assert(peak.touch<4&&peak.drop<1400&&peak.pullback<2&&peak.rest<.1,'Airborne landing lost its brace.');
assert(frames.pull===30&&frames.exit===30&&frames.interrupt===24&&frames.brace===2);
assert(frames.air>150&&frames.link>8000&&peak.lock<1e-5,'A drawn blade left its grip.');
assert(peak.exit<4&&peak.grasp<5&&peak.grasp240<3,'A buffered attack dropped the line hand.');
assert(peak.pivot<18&&peak.wall<16,'Wrist jumped while exchanging sides.');
assert(peak.bow<4&&peak.hurt<7&&peak.impact<17,'Interruption skipped the recovery pose.');
console.log('Verified',frames.all,'poses at 30–240 Hz,',frames.pull,'buffered grapple releases,',
  frames.interrupt,'airborne hits,',links,'late taps and',deaths,'aerial knockouts.');
