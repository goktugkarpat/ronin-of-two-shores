'use strict';
// Finds the inputs that carry the ronin from one deck to the next by trying
// them on a copy of the live street. Every parkour tool works unchanged.
//   const tape=pilot.search(s,to,{also:Set,hz}) -> [input,...] or null
const {abs,sign,max,min}=Math;
const clamp=(x,a,b)=>min(b,max(a,x));
// Copies a state with its identities intact. The street's cast stays behind.
function fork(s){
  const seen=new Map();
  const copy=v=>{
    if(!v||typeof v!=='object')return v;
    const old=seen.get(v);if(old)return old;
    if(v instanceof Map){const m=new Map();seen.set(v,m);for(const [k,x] of v)m.set(copy(k),copy(x));return m}
    if(v instanceof Set){const m=new Set();seen.set(v,m);for(const x of v)m.add(copy(x));return m}
    if(Array.isArray(v)){const a=new Array(v.length);seen.set(v,a);for(let i=0;i<v.length;i++)a[i]=copy(v[i]);return a}
    if(ArrayBuffer.isView(v))return v.slice();
    const o={};seen.set(v,o);
    for(const k in v)o[k]=copy(v[k]);
    return o;
  };
  seen.set(s.enemies,[]);
  const c=copy(s);c.emit=()=>{};c.shots=[];
  // A ring still ahead must not close on a rehearsal.
  for(const a of c.arenas||[])if(a.state==='wait')a.state='done';
 c.deckOf=b=>seen.get(b);
  return c;
}
let seed=1;
const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const mix=(a,b)=>a+(b-a)*rnd();
const some=(...a)=>a[Math.floor(rnd()*a.length)];
const top=b=>b.y;
// What stands within reach of a leap from this deck, and leads somewhere.
function doors(s,on,to){
  const out=[],p=s.p,park=s.park||[];
  const near=(x,y)=>x>on.x-420&&x<on.x+on.w+420&&y<on.y+260&&y>on.y-520;
  for(const q of park){
    if(q.type==='zip'){
      const up=q.y1<=q.y2?[q.x1,q.y1]:[q.x2,q.y2];
      for(const u of [0,.12,.3,.6,1]){const x=up[0]+((up[0]===q.x1?q.x2:q.x1)-up[0])*u,y=up[1]+((up[1]===q.y1?q.y2:q.y1)-up[1])*u;if(near(x,y+158)){out.push([x,y+158,q]);break}}
    }else if(q.type==='swing'){if(near(q.x,q.y+(q.len||0)+120))out.push([q.x,q.y+(q.len||0)+140,q])}
    else if(q.type==='climb'){if(q.x>on.x-420&&q.x<on.x+on.w+420&&q.yBottom>on.y-330&&q.yTop<on.y+40)out.push([q.x,clamp(on.y,q.yTop+40,q.yBottom),q])}
    else if(q.type==='vent'){if(near(q.x+q.w/2,clamp(on.y,q.yTop,q.yBottom)))out.push([q.x+q.w/2,clamp(on.y,q.yTop,q.yBottom),q])}
    else if(q.type==='balloon'){if(near(q.x,q.y))out.push([q.x,q.y-60,q])}
    else if(q.type==='wallrun'){if(near(q.x+60,q.y+q.h/2+70)||near(q.x+q.w-60,q.y+q.h/2+70))out.push([q.x+q.w/2,q.y+q.h/2+70,q])}
    else if(q.type==='gull'){if(near(q.x,q.y+158))out.push([q.x,q.y+158,q])}
    else if(q.type==='door'){for(const [x,y] of [[q.x1,q.y1],[q.x2,q.y2]])if(abs(y-on.y)<14&&x>on.x&&x<on.x+on.w)out.push([x,y,q])}
    else if(q.type==='wind'&&q.vy){if(near(q.x+q.w/2,on.y))out.push([q.x+q.w/2,on.y,q])}
  }
  for(const h of s.level.hooks||[])if(h.anchor&&near(h.x,h.y+250))out.push([h.x-sign(h.x-on.x-on.w/2)*280,h.y+260,{type:'anchor'}]);
  for(const q of park)if(q.type==='paper'&&near(q.x,q.y+80))out.push([q.x-sign(q.x-on.x-on.w/2)*90,q.y+80,q]);
  const shaft=[];
  for(const b of s.surfaces)if(b.solid&&b!==on&&b.y<on.y-100&&b.y+b.solid>on.y-330&&b.x>on.x-300&&b.x<on.x+on.w+300)shaft.push([b.x>on.x+on.w/2?b.x-30:b.x+b.w+30,on.y,b]);
  return out.concat(shaft);
}
// One set of habits for one crossing.
function habits(s,on,to,gates){
  const mid=to.x+to.w/2,p=s.p;
  const gate=gates.length&&rnd()<.72?some(...gates):null;
  const aim=gate?gate[0]:mid,dir=sign(aim-(on.x+on.w/2))||1;
  const edge=some(on.x+on.w-20,on.x+20,clamp(aim,on.x+14,on.x+on.w-14),clamp(aim-sign(aim-p.x)*mix(60,260),on.x+14,on.x+on.w-14),mix(on.x+14,on.x+on.w-14),p.x);
  return {gate,take:edge,wait:rnd()<.5?0:mix(0,2.6),lead:some(0,0,-1,1),leap:rnd()<.84,off:some(1,-1,sign(aim-edge)||1,sign(aim-edge)||1),
    second:rnd()<.8?mix(.12,.8):9,dash:rnd()<.35?mix(.2,1.1):9,follow:rnd()<.8,up:rnd()<.75,
    ang:mix(.1,.95),rate:mix(-.2,3),ride:mix(.1,1.02),hop:mix(0,1),hold:mix(.05,3.5),kick:mix(.02,.22),
    late:mix(.1,.6),land:mix(.12,.88),out:some(1,-1,0,sign(mid-aim)||1,sign(mid-aim)||1),drop:rnd()<.25,ride2:mix(0,1.6),cut:rnd()<.8?mix(70,150):0,crouch:rnd()<.12,cord:rnd()<.72,snag:mix(.04,.5)};
}
function mutate(h){const o={...h};for(const k of ['take','wait','second','dash','ang','rate','ride','hop','hold','late','land','kick','ride2'])if(rnd()<.4)o[k]=o[k]*mix(.88,1.12)+(k==='take'?mix(-26,26):0);if(rnd()<.15)o.up=!o.up;if(rnd()<.15)o.out=some(1,-1,0);if(rnd()<.1)o.leap=!o.leap;return o}
function rollout(base,to0,also0,h,hz,limit){
  const s=fork(base),p=s.p,to=base.surfaces.indexOf(to0),also=new Set([...also0].map(b=>s.surfaces[base.surfaces.indexOf(b)])),goal=s.surfaces[to];
  const tape=[],from=p.surface,hp=p.hp;let left=0,air=0,twice=false,dashed=false,held=0,grabbed=null,score=1e9,wall=0,best=null,waited=0,vent=0,off=null;
  let rescue=false;s.emit=t=>{if(t==='rescue')rescue=true};
  for(let n=0;n<limit*hz;n++){
    const i={},t=s.time;
    const gx=clamp(p.x,goal.x+goal.w*min(h.land,.5)*.5+12,goal.x+goal.w-12-goal.w*min(1-h.land,.5)*.5);
    if(p.park?.hang){
      const q=p.park.item,k=p.park.kind;
      if(grabbed!==q||k==='mantle'){grabbed=q;held=t}
      const d=sign(goal.x+goal.w/2-p.x)*(h.out===0?0:1)||h.out;twice=false;dashed=false;air=t;
      if(k==='ledge')i.up=true;
      else if(k==='swing'){
        i.move=abs(q.omega)<.3?d:sign(q.omega);
        if(q.kind!=='bar'&&h.hop>.6)i.up=true;else if(q.kind!=='bar'&&h.hop<.2)i.down=t-held>.16;
        if(q.theta*d>h.ang&&q.omega*d>h.rate-1.4||t-held>6){i.move=d;if(h.drop){i.down=true}else i.jump=true;off=d}
      }else if(k==='climb'){
        const y=q.yTop+(q.yBottom-q.yTop)*h.hop;
        if(h.up){i.up=true;if(h.ride<.75&&(p.y<y||p.y<=q.yTop+14)&&t-held>.1){i.up=false;i.move=d;i.jump=true;off=d}else if(p.y<=q.yTop+10&&t-held>.3){i.move=d;i.jump=true;off=d}}
        else if(p.y<y)i.down=true;else{i.move=d;i.jump=t-held>.1;off=d}
      }else if(k==='zip'){i.move=h.out;const u=p.park.u,q0=p.park.v>0?u:1-u;if(q0>h.ride){if(h.drop)i.down=true;else i.jump=true;i.move=d;off=d}}
      else if(k==='gull'){if(t-held>h.hold){i.jump=true;off=d}}
    }else if(p.ground&&p.surface){
      const b=p.surface;
      if(b===goal||also.has(b)){tape.push({});return {ok:true,tape,score:-1,h}}
      if(b!==from&&b!==left){left=b;waited=t;best=[b,t]}
      const second=b!==from,x=second?(h.leap?clamp(gx,b.x+10,b.x+b.w-10):b.x+b.w/2):h.take+(b.x-(base.p.surface?.x??b.x));
      twice=false;dashed=false;
      if(h.gate&&h.gate[2].type==='vent'&&abs(p.x-h.gate[0])<h.gate[2].w/2)i.up=true;
      const d=x-p.x;
      if((second?t-waited:t-base.time)<(second?h.ride2:h.wait)){i.move=abs(d)>10?clamp(d/60,-1,1):0}
      else if(abs(d)>max(9,abs(p.vx)*.03)&&!(sign(d)!==h.off&&abs(d)<30)){i.move=clamp(d/24,-1,1)}
      else{
        const go=second?sign(goal.x+goal.w/2-p.x):h.off;i.move=go;
        if(h.gate&&h.gate[2].type==='climb'&&!second){i.move=0;if(h.up)i.up=true;else i.down=true;if(!p.park&&t-base.time>h.wait+2.5)i.jump=true}
        else if(h.gate&&h.gate[2].type==='door'&&!second)i.up=true;
        else if(h.drop&&b.thin){i.down=i.jump=true}
        else if(h.leap||second)i.jump=true;
        else h.take=go>0?1e6:-1e6;
      }
      air=t;off=null;
    }else{
      const g=h.gate&&!grabbed?h.gate[0]:gx,d=g-p.x;
      i.move=off!=null&&t-air<h.late?off:abs(d)<8?0:clamp(d/60,-1,1);
      if(p.wall){
        if(!wall)wall=t;
        i.move=p.wall;
        if(t-wall>h.kick){i.jump=true;i.move=h.follow?-p.wall:0;wall=0;air=t;off=i.move;}
        else if(h.up)i.up=true;
      }else{
        wall=0;
        // The light tether: throw it whenever an anchor glows on the way.
        if(h.cord&&s.nearHook&&!p.hook&&t-air>h.snag&&((s.nearHook.x-p.x)*(gx-p.x)>=0&&abs(gx-p.x)>120||p.y-goal.y>140)){i.move=sign(s.nearHook.x-p.x)||p.face;i.grapple=true;air=t;twice=false;dashed=false}
        if(!twice&&t-air>h.second&&p.airJump&&p.vy>-300){i.jump=true;twice=true}
        if(!dashed&&t-air>h.dash&&!p.dashCd&&p.airDash){i.dash=true;dashed=true}
      }
      if(h.gate&&h.gate[2].type==='climb'&&!grabbed)i.up=true;
    }
    // Paper lanterns and low drones are cut on the way past.
    if(!p.ground&&!p.hook&&!p.park?.hang&&!p.duration&&h.cut)for(const q of s.lanes?.paper||[]){
      const dx=(q.x-p.x)*p.face,dy=q.y-(p.y-78);
      if(!q.cut&&dx>-10&&dx<h.cut&&abs(dy)<105){i.attack=true;twice=false;air=t;break}
    }
    const key={...i};tape.push(key);
    RainSim.update(s,{...i},1/hz);
    if(p.hp<hp||rescue||s.done&&p.hp<=0)return {ok:false,tape,score:score+(p.hp<hp?90:0),h};
    if(!p.ground||p.surface!==from){
      const dx=max(0,goal.x-p.x,p.x-goal.x-goal.w),dy=p.y>goal.y?(p.y-goal.y):(p.y-goal.y)*-.35;
      score=min(score,dx+dy*.9);
      if(!grabbed&&h.gate)score=min(score,400+abs(h.gate[0]-p.x)+abs(h.gate[1]-p.y));
    }
  }
  return {ok:false,tape,score,h};
}
function search(s,to,o={}){
  const hz=o.hz||120,p=s.p,on=p.surface;
  if(!on||!p.ground)return null;
  seed=1+Math.floor(abs(p.x)*13+s.time*977)%2147480000;
  const gates=doors(s,on,to),pool=[];let good=null;
  const tries=o.tries||420,end=Date.now()+(o.ms||9000);
  for(let n=0;n<tries&&Date.now()<end;n++){
    const h=pool.length>5&&rnd()<.55?mutate(pool[Math.floor(rnd()*rnd()*min(8,pool.length))].h):habits(s,on,to,gates);
    const keep={...h},r=rollout(s,to,o.also||new Set(),h,hz,o.span||8);
    if(r.ok){if(!good||r.tape.length<good.length)good=r.tape;if(o.first||n>30)break;o.first=true;continue}
    r.h=keep;pool.push(r);pool.sort((a,b)=>a.score-b.score);if(pool.length>40)pool.length=40;
  }
  return good;
}
module.exports={search,fork,doors};
