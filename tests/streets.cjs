// Run with node tests/streets.cjs. Only the starting deck is staged.
// Jump arcs, contact, parries, pickups and bonuses run through the real sim.
'use strict';
require('./sabit.cjs');
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels.js');
require('../rain/sim.js');
require('../rain/parkour.js');
const {create,update}=RainSim;
const bonuses=[[1,'canopy'],[4,'glass']];
function at(i,hz){
  const events=[],s=create(i,{},(type,d)=>events.push([type,d])),p=s.p;
  s.gate=null;
  const stand=(b,x)=>Object.assign(p,{surface:b,x,y:b.y,ground:true,safe:{x,y:b.y,surface:b}});
  const tick=(sec,input)=>{for(let j=0;j<sec*hz;j++)update(s,input(j,j/hz),1/hz)};
  const calls=key=>events.filter(([type])=>type===key).map(([,d])=>d);
  return {p,s,stand,tick,calls};
}
for(const hz of [60,120,200]){
  for(const [i,kind] of bonuses)for(const earned of [false,true]){
    const {p,s,stand,tick,calls}=at(i,hz);
    s.flair=earned;
    if(kind==='canopy'){
      const a=s.rides.find(r=>r.kind==='awning');stand(a,a.x+a.w-60);
      tick(1.4,(j,t)=>({move:1,jump:!j,attack:j===Math.round(.55*hz),down:t>=.53}));
      assert(s.enemies.some(e=>e.kind==='viper'&&e.action==='stunned'));
    }else if(kind==='glass'){
      const b=s.rides[1];stand(b,b.x+160);p.dashCd=.5;
      update(s,{},1/hz);assert.equal(p.dashCd,0);
      tick(.9,()=>({}));
      assert(s.enemies.some(e=>e.kind==='viper'&&e.action==='stunned'));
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
    tick(2.2,(j,t)=>{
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
  // The light cord. Three anchors without touching the ground pay a chain
  // street once; two midair cuts and a leap off a slope pay theirs.
  const stage=(i,build)=>{
    const a=at(i,hz),{s,p}=a,b={x:0,y:480,w:900,h:34,kind:'steel',thin:false,travel:0,rise:0};
    s.enemies.length=0;s.arenas.length=0;s.level={...s.level,hooks:[],park:[],pickups:[]};
    s.surfaces.length=0;s.surfaces.push(b);build(s,b);RainParkour.setup(s);
    a.stand(b,820);p.face=1;return a;
  };
  for(const earned of [false,true]){
    const {s,p,tick,calls}=stage(0,(s,b)=>{for(let k=0;k<4;k++)s.level.hooks.push({x:1150+k*450,y:120,anchor:true,skin:'neon'})});
    s.flair=earned;let from=0;
    tick(2.6,()=>{if(p.hook&&!from)from=s.time;return {move:1,grapple:!p.hook&&!!s.nearHook}});
    assert(calls('tether').length>=3,'cord chain '+calls('tether').length+' at '+hz);
    assert.equal(calls('trick').filter(d=>d.kind==='chain').length,1);
    assert.deepEqual(calls('coin').filter(d=>d.flair).map(d=>[d.id,d.flair,d.amount]),earned?[]:[['rain-0-flair','chain',1]]);
  }
  for(const how of ['ride','jump']){
    const {s,p,tick,calls}=stage(0,s=>s.level.hooks.push({x:1150,y:120,anchor:true,skin:'neon'}));
    update(s,{},1/hz);update(s,{grapple:true,move:1},1/hz);assert(p.hook?.tether,'no cord at '+hz);
    const start=s.time;while(p.hook&&s.time-start<1)update(s,{move:1,jump:how==='jump'&&p.hook.u>.5},1/hz);
    assert(!p.hook&&s.time-start<=.46,'cord held for '+(s.time-start).toFixed(2));
    assert.equal(calls('tetherdrop')[0].how,how==='jump'?'jump':'sling');
    assert(p.vx>450&&p.airJump&&p.airDash&&!p.dashCd,'cord must hand back speed, leap and dash');
    const vy=p.vy;update(s,{},1/hz);update(s,{jump:true},1/hz);assert(!p.airJump&&p.vy<vy+200);
  }
  {
    const {s,p,tick,calls}=stage(5,s=>s.level.park.push(...[1010,1230].map(x=>({type:'paper',x,y:330,kind:'kite',back:4,cut:0}))));
    tick(1.3,j=>({move:1,jump:!j,attack:s.park.some(q=>!q.cut&&Math.abs(q.x-p.x-60)<70)&&p.action!=='attack'}));
    assert(calls('airslash').length>=2,'midair cuts '+calls('airslash').length+' at '+hz);
    assert.deepEqual(calls('coin').filter(d=>d.flair).map(d=>[d.id,d.flair,d.amount]),[['rain-5-flair','skycut',1]]);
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
// Every live street can still pay its own bonus: the parts it needs exist
// and are close enough together to be used in one breath. (A flying patrol
// can be cut twice in the air just as well as two lanterns.)
{
  const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),w={console};w.window=w;
  for(const f of ['levels','levels-a','levels-b','levels-c','levels-d'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../rain',f+'.js'),'utf8'),w);
  const kinds=['chain','canopy','chain','','glass','skycut','','chain','canopy','slide','slide','chain','skycut',''];
  w.RainLevels.forEach((l,i)=>{
    const decks=[...l.platforms,...l.crossings],near=(a,b,x,y)=>b.x-a.x>60&&b.x-a.x<x&&Math.abs(b.y-a.y)<y,name=i+' '+l.name;
    if(kinds[i]==='chain'){const h=l.hooks.filter(h=>h.anchor);assert(h.some(a=>h.some(b=>near(a,b,620,330)&&h.some(c=>near(b,c,620,330)))),name+': no three anchors in reach')}
    if(kinds[i]==='skycut'){const q=l.park.filter(q=>q.type==='paper');const sky=l.encounters.some(e=>/drone|kestrel|weaver|rider/.test(e.kind));assert(sky||q.some(a=>q.some(b=>near(a,b,720,300))),name+': no two midair cuts in reach')}
    if(kinds[i]==='slide')assert(decks.some(b=>(b.slope||b.dome)&&b.w>=260),name+': nothing to slide down');
    if(kinds[i]==='glass')assert(decks.some(b=>b.kind==='glass'),name+': no glass');
    if(kinds[i]==='canopy')assert(decks.some(b=>b.kind==='awning'),name+': no awning');
  });
}
console.log('Street bonuses, cord, midair cuts, passages, dives, bells, lantern and turns verified at three rates.');
