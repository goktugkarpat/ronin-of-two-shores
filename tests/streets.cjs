// Run with node tests/streets.cjs. Only the starting deck is staged.
// Jump arcs, contact, parries, pickups and bonuses run through the real sim.
'use strict';
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels.js');
require('../rain/sim.js');
const {create,update}=RainSim;
const bonuses=['boost','canopy','rail','seal','glass','sling','echo'];
function at(i,hz){
  const events=[],s=create(i,{},(type,d)=>events.push([type,d])),p=s.p;
  s.gate=null;
  const stand=(b,x)=>Object.assign(p,{surface:b,x,y:b.y,ground:true,safe:{x,y:b.y,surface:b}});
  const tick=(sec,input)=>{for(let j=0;j<sec*hz;j++)update(s,input(j,j/hz),1/hz)};
  const calls=key=>events.filter(([type])=>type===key).map(([,d])=>d);
  return {p,s,stand,tick,calls};
}
for(const hz of [60,120,200]){
  for(const [i,kind] of bonuses.entries())for(const earned of [false,true]){
    const {p,s,stand,tick,calls}=at(i,hz);
    s.flair=earned;
    if(kind==='boost'){
      const b=s.rides[0];stand(b,b.x+108);b.active=true;
      tick(2.5,j=>({dash:j===Math.round(hz*.2)}));
      assert.ok(b.docked);
    }else if(kind==='canopy'){
      const a=s.rides.find(r=>r.kind==='awning');stand(a,a.x+a.w-60);
      tick(1.4,(j,t)=>({move:1,jump:!j,attack:j===Math.round(.55*hz),down:t>=.53}));
      assert(s.enemies.some(e=>e.kind==='viper'&&e.action==='stunned'));
    }else if(kind==='rail'){
      const r=s.rails[1];stand(r.left,r.left.x+r.left.w-100);
      tick(2,j=>({grapple:!j,attack:j===Math.round(.6*hz)}));
      assert(calls('hit').some(d=>d.kind==='heavy'&&d.passCut&&d.amount===4));
    }else if(kind==='glass'){
      const b=s.rides[1];stand(b,b.x+160);p.dashCd=.5;
      update(s,{},1/hz);assert.equal(p.dashCd,0);
      tick(.9,()=>({}));
      assert(s.enemies.some(e=>e.kind==='viper'&&e.action==='stunned'));
    }else if(kind==='sling'){
      const b=s.rides.find(r=>r.kind==='sling');stand(b,b.x+244);
      tick(1.2,(j,t)=>({jump:j===Math.round(hz*.05),move:t<1.13?1:0}));
      assert(p.surface?.kind==='sling'&&p.surface!==b);
    }else{
      const boss=s.enemies.find(e=>e.boss),echo=kind==='echo';
      stand(boss.surface,boss.x-(echo?271:315));
      if(echo){boss.phase=2;boss.hp=Math.floor(boss.maxHp*.59)}
      else boss.attackNumber=1;
      let firstRead=0,readyAt=0,tapped=false;
      tick(2.1,()=>{
        if(s.trick?.ready===false&&!firstRead)firstRead=s.time;
        if(s.trick?.ready&&!readyAt)readyAt=s.time;
        const near=s.shots.some(q=>!q.friendly&&Math.abs(q.x-p.x)<(echo?110:90));
        if(!tapped&&(earned?near:readyAt&&s.time-readyAt>=.19)){tapped=true;return {parry:true}}
        return {};
      });
      assert(firstRead>0&&readyAt>firstRead+.3&&tapped);
      if(echo)assert(!boss.echo&&!calls('trick').some(d=>d.kind==='echo'));
      else assert.equal(boss.action,'stunned');
    }
    const paid=calls('coin').filter(d=>d.flair).map(d=>[d.id,d.flair,d.amount]);
    assert.deepEqual(paid,earned?[]:[[s.level.id+'-flair',kind,1]]);
  }
  // Jump to each passage from the closest approach. Passing through
  // a high ticket in the air must not replace the landing itself.
  for(let i=0;i<6;i++){
    const {s,p,stand,calls}=at(i,hz);s.enemies=[];
    const b=s.rides[s.level.niche],token=s.level.pickups[s.level.nicheToken];
    const prev=s.surfaces.filter(a=>a.x<b.x&&!a.travel&&a.x+a.w>b.x-470).sort((a,c)=>c.x-a.x)[0];
    stand(prev,Math.max(prev.x+30,Math.min(prev.x+prev.w-44,token.x-396)));p.vx=430;
    for(let k=0;k<2.3*hz;k++){
      update(s,{jump:!k||k===Math.round(hz*.36),move:token.x-p.x>38?1:0},1/hz);
      if(p.ground)break;
    }
    assert(p.surface===b&&token.taken&&!calls('rescue').length);
    assert.equal(calls('passage').length,1);
  }
  // A quick tap of Down while holding Strike can start swing two
  // just before the dive lands. Only an actual cancellation stops it.
  for(const cancel of ['','parry','dash','jump']){
    const {s,p,stand,tick,calls}=at(1,hz),a=s.rides[0];
    stand(a,a.x+a.w-60);p.vx=430;
    tick(1.3,(j,t)=>{
      const input={move:t<1.15?1:0,attack:t>=.42,down:t>=.42&&t<.50,jump:!j};
      if(cancel&&j===Math.round(hz*.60))input[cancel]=true;
      return input;
    });
    assert(calls('swing')[0].plunge&&!calls('swing')[1].plunge);
    assert.equal(calls('land')[0].plunge,!cancel);
    assert.equal(s.flair,!cancel);
  }
  // Preserve a valid bell tap across the centre of a stationary lift.
  // Starting outside its reach while running away still misses.
  for(const side of [-1,1])for(const gap of [5,-164,-184]){
    const {s,p,stand,tick,calls}=at(2,hz),b=s.rides[0];
    s.enemies=[];b.waiting=true;
    stand(b,b.x+b.w*.5-side*gap);p.vx=430*side;p.face=side;
    tick(.20,j=>({move:side,attack:!j}));
    assert.equal(calls('bell').length,gap===-184?0:1);
    assert.equal(b.active,gap!==-184);
  }
  // Jumping off a hook or trolley starts a fresh takeoff and keeps
  // the second jump. A seated ride to the end has neither launch cue.
  for(const i of [0,2])for(const bail of [false,true]){
    const {s,p,stand,calls}=at(i,hz);s.enemies=[];
    const h=s.level.hooks.find(v=>i===0||v.track===0);
    stand(h.left,h.left.x+h.left.w-100);
    update(s,{grapple:true,move:1},1/hz);assert(p.hook);
    assert.equal(!!p.hook.rail,i===2);
    for(let j=0;j<2*hz&&p.hook;j++)update(s,{jump:bail&&p.progress>.59},1/hz);
    assert(!p.hook);
    assert.equal(calls('jump').length,+bail);
    if(bail){
      assert(calls('jump')[0].release&&!p.secondJump&&!p.jumpTime&&p.airJump);
      update(s,{jump:true},1/hz);
      assert(p.secondJump&&!p.airJump&&calls('jump')[1].second);
    }
  }
  // A tap on the lantern targets the clicked point while the tram
  // moves, including when the input is buffered behind a parry.
  {
    const {s,p,stand,tick,calls}=at(0,hz);
    const b=s.rides[0];stand(b,b.x+210);b.active=true;tick(1.02,()=>({}));
    Object.assign(p,{action:'parry',duration:.265,actionTime:.174,progress:.174/.265});
    const aimX=s.post.x+4,aimY=s.post.y+9,aim=Math.atan2(aimY-p.y+114,aimX-p.x);
    tick(1,j=>j?{aim:0}:{bow:true,aim,aimX,aimY});
    assert.equal(calls('manifest').length,1);
    const q=calls('bow')[0];
    assert(Math.abs((aimY-q.y)*Math.cos(q.aim)-(aimX-q.x)*Math.sin(q.aim))<1e-6);
  }
  // A direct slam lands once at the marked point. The travelling
  // waves must take time to reach a player farther away.
  for(const [gap,height,hit] of [[98,0,true],[98,110,false],[-32,0,false],[202,0,false]]){
    const {s,p,stand,calls}=at(6,hz),e=s.enemies.find(e=>e.boss);
    stand(e.surface,e.x-gap);p.y-=height;p.ground=!height;
    Object.assign(e,{awake:true,move:'slam',face:-1,action:'attack',duration:e.stats.duration,actionTime:e.stats.duration*.279});
    s.boss=e;update(s,{},1/hz);
    assert.equal(calls('slam').length,1);assert.equal(p.hp<p.maxHp,hit);
  }
  // READY is an actionable cue. A stationary player can press it on
  // the first frame. A retreating player may also stop on that frame.
  for(const i of [3,6])for(const move of [-1,0,1]){
    const {s,p,stand,tick,calls}=at(i,hz),e=s.enemies.find(e=>e.boss);
    stand(e.surface,e.x-(i===3?385:270));
    e.phase=2;e.hp=Math.floor(e.maxHp*.5);
    e.attackNumber=i===3?1:0;
    let start=0,tapped=0;
    tick(2.7,()=>{
      if(!start&&s.trick?.ready===false)start=s.time;
      if(!tapped&&s.trick?.ready){
        tapped=s.time;
        return {parry:true};
      }
      return {move:!tapped&&start&&s.time-start>.41&&s.time-start<.82?move:0};
    });
    assert(tapped>start+.32&&start>0);
    assert.equal(calls('coin').filter(d=>d.flair===bonuses[i]).length,1);
    assert.equal(calls('parry').length,1);
    assert.equal(p.hp,p.maxHp);
    assert(!calls('trick').some(d=>d.kind==='echo'));
  }
  // Retreat during the tell. The first wave is still crossing the arena
  // when the next one starts. Only parrying wave one earns the ticket.
  for(const first of [true,false]){
    const {s,p,stand,tick,calls}=at(6,hz),e=s.enemies.find(e=>e.boss);
    stand(e.surface,e.x-243);
    e.phase=2;e.hp=Math.floor(e.maxHp*.5);
    let start=0,ready=0,jump=0,firstTap=0,secondTap=0;
    tick(3.45,()=>{
      if(!start&&e.action==='windup')start=s.time;
      if(start&&s.time-start<.8)return {move:-1};
      if(s.trick?.ready&&!ready)ready=s.time;
      if(s.trick?.text==='Jump the echo'&&!jump)jump=s.time;
      if(ready&&!firstTap&&s.time-ready>=.18){
        firstTap=s.time;
        return first?{parry:true}:{jump:true};
      }
      if(jump&&!secondTap&&s.time-jump>=.18){
        secondTap=s.time;
        return first?{jump:true}:{parry:true};
      }
      return {};
    });
    assert(firstTap>ready&&jump>firstTap&&secondTap>jump);
    assert.equal(calls('trick').filter(d=>d.kind==='echo').length,1);
    assert.equal(calls('coin').filter(d=>d.flair==='echo').length,+first);
    assert.equal(calls('parry').length,1);
    assert.equal(p.hp,p.maxHp);
  }
  // A killing counter must pay before victory clears the shots.
  {
    const {s,p,stand,calls}=at(6,hz),e=s.enemies.find(e=>e.boss);
    stand(e.surface,e.x-98);
    s.boss=e;
    Object.assign(e,{hp:3,phase:3,awake:true,face:-1,move:'slam',action:'attack',
      duration:e.stats.duration,actionTime:e.stats.duration*.279});
    update(s,{parry:true},1/hz);
    assert.equal(calls('parry').length,1);
    assert.equal(calls('coin').filter(d=>d.flair==='echo').length,1);
    assert.equal(calls('victory').length,1);
    assert.equal(s.shots.length,0);
    assert.equal(p.hp,p.maxHp);
  }
  // A point-blank counter can cross either boss HP threshold before
  // the waves are processed. The outgoing boss must finish moving and
  // follow with the real next volley, not sit frozen at progress zero.
  for(const i of [3,6])for(const phase of [1,2]){
    const {s,p,stand,tick,calls}=at(i,hz),e=s.enemies.find(e=>e.boss);
    const hp=Math.floor(e.maxHp*(phase===1?.67:.333))+2;
    s.boss=e;s.lockX=e.surface.x;
    stand(e.surface,e.x-98);
    Object.assign(e,{hp,phase,awake:true,face:-1,move:'slam',action:'attack',
      duration:e.stats.duration,actionTime:e.stats.duration*.279});
    update(s,{parry:true},1/hz);
    assert.equal(e.phase,phase+1);
    assert.equal(e.action,'run');assert.equal(e.duration,.66);
    assert.equal(calls('parry').length,1);
    assert.equal(calls('coin').filter(d=>d.flair==='echo').length,+(i===6&&phase===2));
    tick(1.1,()=>({}));
    assert.equal(e.shiftTo,null);
    assert.equal(e.action,'windup');assert.equal(e.move,'volley');
    assert(!calls('trick').some(d=>d.kind==='echo'));
    assert.equal(p.hp,p.maxHp);
  }
  for(const side of [-1,1]){
    const {s,p,stand,tick,calls}=at(0,hz),e=s.enemies.find(e=>e.kind==='guard');
    const x=e.surface.x+e.surface.w*.5;
    s.enemies=[e];stand(e.surface,x);p.face=side;
    Object.assign(e,{x:x+82*side,face:-side,action:'windup',move:'slash',duration:.6,actionTime:.56});
    tick(.12,j=>({move:-side,parry:!j}));
    assert.equal(p.face,-side);assert.equal(p.braceFace,side);
    assert.equal(calls('parry')[0].face,side);
    s.enemies=[];tick(.7,()=>({}));const origin=p.x;
    const n=Math.round(hz*.15);
    for(let j=0;j<n*40;j++)update(s,{move:(Math.floor(j/n)%2?-side:side)*.84},1/hz);
    assert(p.surface===e.surface&&Math.abs(p.x-origin)<60&&!calls('rescue').length);
  }
}
console.log('Seven bonuses, six passage jumps, dives, bells, guard cues, dismounts, contacts, retreats and turns verified at three rates.');
