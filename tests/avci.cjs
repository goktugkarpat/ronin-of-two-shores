// Regressions found by hunting: things that only break away from the old
// 180..540 band, at the edges of a deck or at odd frame rates.
'use strict';
require('./sabit.cjs');require('./play.cjs');
const assert=require('node:assert/strict');
const {create,update}=RainSim;let checks=0;
function stage(y,index=4,w=4000){
  const events=[],s=create(index,{},(t,d)=>events.push([t,d,s?.time])),p=s.p;
  s.enemies.length=0;s.level.pickups.length=0;s.level.crossings.length=0;s.rides.length=0;s.knots.length=0;s.post=null;s.gate=null;
  const b={x:0,y,w,h:34,kind:'steel',thin:true,travel:0,rise:0};
  s.surfaces.length=0;s.surfaces.push(b);
  Object.assign(p,{x:600,y,surface:b,ground:true,face:1,safe:{x:600,y,surface:b}});
  return {s,p,b,events,count:t=>events.filter(e=>e[0]===t).length};
}
for(const hz of [60,120,165,240]){
  // One leap and a double leap reach the same height at every altitude.
  const tops=[];
  for(const y of [500,120,-300,-900]){
    for(const twice of [false,true]){
      const {s,p}=stage(y);let top=y;
      for(let k=0;k<hz*1.6;k++){update(s,{jump:!k||twice&&k===Math.round(.37*hz)},1/hz);top=Math.min(top,p.y)}
      assert(p.ground&&p.y===y,'lands back on the deck');
      tops.push([twice,y-top]);checks++;
    }
  }
  for(const twice of [false,true]){
    const h=tops.filter(t=>t[0]===twice).map(t=>t[1]);
    assert(Math.max(...h)-Math.min(...h)<4,'altitude changes the jump: '+h.map(v=>v.toFixed(0)));
    assert(h[0]>(twice?270:145),'weak jump '+h[0]);
  }
  // Arrows and bolts live as long on a high roof as in the street.
  for(const y of [500,-300,-900]){
    const {s,p}=stage(y);let alive=0;
    for(let k=0;k<hz;k++){update(s,{bow:k<hz*.03,aim:0},1/hz);if(s.shots.length)alive+=1/hz}
    assert(alive>.6,'arrow vanished after '+alive.toFixed(2)+' s at y='+y);
    const e=stage(y),q={x:e.p.x+500,y:y-70,vx:-420,vy:0,r:8,life:3,kind:'bolt',friendly:false};
    e.s.shots.push(q);for(let k=0;k<hz*2;k++)update(e.s,{},1/hz);
    assert.equal(e.count('hurt'),1,'bolt never arrived at y='+y);checks++;
  }
  // Walking off anything ends on a deck again, soon and only once.
  for(const y of [500,-300,-900]){
    const {s,p,count,b}=stage(y);p.x=b.w-60;p.safe.x=b.w-200;let back=0;
    for(let k=0;k<hz*4&&!back;k++){update(s,{move:p.ground&&!count('rescue')?1:0},1/hz);if(count('rescue')&&p.ground)back=s.time}
    assert(back&&back<3.2,'not rescued from y='+y+' ('+back+')');checks++;
  }
  // A patrol thrown off a dome falls and lands (or is gone); it used to stay
  // glued to the roof line and glide sideways for ever.
  for(const dir of [-1,1]){
    const {s,b}=stage(480),dome={x:1500,y:100,w:900,h:34,kind:'dome',dome:120,thin:false,travel:0,rise:0};
    s.surfaces.push(dome);s.level={...s.level};
    const e=create(4,{},()=>{}).enemies.find(e=>e.kind==='viper');
    {
      s.enemies.push(e);Object.assign(e,{x:1950+dir*400,surface:dome,elite:false,patrol:null,air:null,entry:null,action:'launch',duration:.4});
      e.y=RainParkour.deckY(dome,e.x);e.fling={vx:dir*620,vy:-320,slam:false,at:s.time,from:e.y};let t=0;
      while(e.fling&&!e.removed&&t<4){update(s,{},1/hz);t+=1/hz}
      assert(t<3,'thrown off a dome, still flying after '+t.toFixed(1)+' s at x='+Math.round(e.x));checks++;
    }
  }
  // Standing still for a while never drifts, sinks or starts an action.
  {
    const {s,p}=stage(480);for(let k=0;k<hz*5;k++)update(s,{},1/hz);
    assert(p.x===600&&p.y===480&&p.action==='idle');checks++;
  }
  // A press on the very last step before landing is kept (jump buffer) and a
  // press just after leaving an edge still counts (late leap).
  for(const early of [.02,.06,.11]){
    const {s,p,count}=stage(480);update(s,{jump:true},1/hz);p.airJump=false;let done=false;
    for(let k=0;k<hz*1.6;k++){
      const left=p.vy>0?(480-p.y)/p.vy:9;p.airJump=p.ground?p.airJump:false;
      const hit=!done&&left<=early;if(hit)done=true;update(s,{jump:hit},1/hz);
    }
    assert.equal(count('jump'),2,'buffered leap lost '+early+' s before landing at '+hz+' Hz');checks++;
  }
}
console.log('avcı: '+checks+' denetim geçti (yükseklik, ok ömrü, kurtarma, tampon) dört hızda.');
