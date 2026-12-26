'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const {load,d,game,metrics}=require('./hero-grips.cjs');
const hero=load(process.argv[2]||path.join(__dirname,'../rain/hero.js'));
const stats={poses:0,bows:0,shots:0,hold:0,worstGrip:0,worstBow:0,headJump:0,feet:0,sink:0,root:0,lining:0,tip:0};
for(const i of [0,1])for(const hz of [30,60,120,240])for(const side of [-1,1])for(const angle of [0,.58,-.87])for(const reverse of [-1,1]){
 const s=game(i,side);let last,shot=false;
 for(let f=0;f<hz*1.17;f++){
  const t=f/hz,key=f===Math.round(hz*.30),aim=side*reverse<0?Math.PI-angle:angle;
  const frame=metrics(hero,s,hz,{move:side,bow:key||t>.30&&t<.72,aim});
  const {q,paints}=frame,{s:state,b}=q;
  for(const piece of ['face','lining','long','short']){
   const k=state.silk[piece];assert(k.x.every(Number.isFinite)&&k.y.every(Number.isFinite));
   if(piece==='face'||piece==='lining'){
    const root=Math.hypot(k.x[0]-s.p.x-q.face*q.neck.x,k.y[0]-s.p.y-q.neck.y);
    stats[piece==='face'?'root':'lining']=Math.max(stats[piece==='face'?'root':'lining'],root);
    stats.tip=Math.max(stats.tip,Math.max(...k.y)-s.p.y);
   }
  }
  if(s.p.ground){
   assert.equal(paints.feet.length,4);stats.feet++;
   stats.sink=Math.max(stats.sink,...paints.feet);
  }
  if(frame.a==='bow'){
   const bow=b.bow;
   const sep=Math.max(d(q.far.palm,{x:bow.fx,y:bow.fy}),d(q.near.palm,{x:bow.gx,y:bow.gy}));
   stats.worstBow=Math.max(stats.worstBow,sep);
   if(last.a!=='bow'){
    const hand=Math.max(d(frame.far,last.far),d(frame.near,last.near));
    stats.worstGrip=Math.max(stats.worstGrip,hand);
    if(hz>=120)assert(hand<1.5,hand);
    if(hz===120&&i===0&&angle===0&&side===1&&reverse===-1)console.log('turn start',hand,d(frame.head,last.head));
   }
   const head=d(frame.head,last.head);
   stats.headJump=Math.max(stats.headJump,head);
   if(bow.u>.259&&!bow.free){
    assert.equal(frame.f,side*reverse);
    assert(Math.abs(Math.sin(bow.pitch-angle))<.07);
    stats.hold++;
   }
   if(s.p.fired&&!shot){shot=true;stats.shots++}
   stats.bows++;
  }
  stats.poses++;last=frame;
 }
}
console.log(stats);
assert.equal(stats.shots,96);
assert(stats.worstBow<1e-5&&stats.root<32&&stats.lining<32);
