'use strict';
// Route-finding player. Builds a graph from every walkable surface and plays it
// with ordinary inputs, so vertical and branching streets can be verified.
//   node tests/rota.cjs <street> [hz] [low|high|any] [log]
global.window=global;
{// Another desk may be halfway through saving an optional part: skip it aloud.
  const load=require('module')._extensions,js=load['.js'];
  load['.js']=(m,f)=>{try{js(m,f)}catch(e){if(!(e instanceof SyntaxError)||!/rain.(boss|newfoes|acts|scenes)/.test(f))throw e;console.error('ATLANDI',f)}};
}
if(!global.RainSim){require('../rain/levels.js');require('../rain/sim.js')}
const pilot=require('./pilot.cjs');
const {abs,sign,max,min,sqrt}=Math;
const RUN=430,G=2200;
const clamp=(x,a,b)=>min(b,max(a,x));
const isUp=(s,b)=>!b.goneUntil;
// Airtime from a double leap that ends h above the take-off, with a margin.
function airtime(h,twice=true){
  const top=twice?300:160,rise=twice?.75:.393;
  return h>top?-1:rise+sqrt(2*(top-h)/G);
}
// The harbour ship drifts in from offstage. Plan against its moorings
// even after the scene has moved it, but steer by the real, live decks.
const berths=new WeakMap();
const lo=b=>(berths.get(b)?.[0]??b.startX??b.x),hi=b=>lo(b)+b.w+(b.travel||0);
const top=b=>berths.get(b)?.[1]??(b.travel&&b.rise?b.startY:(b.startY??b.y));
function link(a,b){
  // Horizontal gap in the direction of travel, zero when they overlap.
  const gap=max(0,lo(b)-hi(a),lo(a)-hi(b)),h=top(a)-top(b);
  const reach=(airtime(h)*RUN+(h<150?90:0))*.86;
  if(airtime(h)<0||gap>reach)return null;
  // A deep overlap onto a solid mass is only possible from outside it.
  const over=min(hi(a),hi(b))-max(lo(a),lo(b));
  if(over>0&&h<0&&!a.thin&&over>=a.w-40)return null;
  return {gap,h,over,cost:(gap+abs(h)*.55)/RUN+.35};
}
function graph(s){
  const ship=s.sceneC?.ghost;
  ship?.decks.forEach((deck,i)=>berths.set(deck,ship.home[i]));
  const nodes=s.surfaces.filter(b=>b.w>=36&&b.x+b.w>-3200),edges=new Map();
  for(const a of nodes){
    const out=[];
    for(const b of nodes)if(a!==b&&lo(b)<hi(a)+720&&hi(b)>lo(a)-720){
      const e=link(a,b);
      if(e)out.push({to:b,type:'leap',...e});
    }
    edges.set(a,out);
  }
  for(const h of s.level.hooks){
    edges.get(h.left)?.push({to:h.right,type:'hook',hook:h,cost:1.4});
    edges.get(h.right)?.push({to:h.left,type:'hook',hook:h,cost:3});
  }
  toolLinks(s,nodes,edges);
  s.level.botEdges?.(s,edges,nodes);
  return {nodes,edges};
}
// Lines, ropes, ladders and columns of air: any deck beside one end of the
// tool leads to any deck beside the rest of it. pilot.cjs finds the inputs.
function toolLinks(s,nodes,edges){
  const add=(a,b,cost)=>{if(a!==b&&!edges.get(a).some(e=>e.to===b))edges.get(a).push({to:b,type:'tool',cost})};
  const span=q=>q.type==='zip'?[min(q.x1,q.x2),max(q.x1,q.x2),min(q.y1,q.y2)+158,max(q.y1,q.y2)+158]
    :q.type==='swing'?[q.x-(q.len||0)*.6,q.x+(q.len||0)*.6,q.y+100,q.y+(q.len||0)+158]
    :q.type==='climb'?[q.x,q.x,q.yTop,q.yBottom]
    :q.type==='vent'?[q.x,q.x+q.w,q.yTop,q.yBottom]
    :q.type==='wallrun'?[q.x,q.x+q.w,q.y+70,q.y+q.h+70]
    :q.type==='balloon'?[q.x-20,q.x+20,q.y-300,q.y]
    :q.type==='gull'?[min(...q.points.map(a=>a[0])),max(...q.points.map(a=>a[0])),min(...q.points.map(a=>a[1]))+158,max(...q.points.map(a=>a[1]))+158]
    :q.type==='paper'?[q.x-60,q.x+60,q.y-60,q.y+200]
    :q.type==='door'?[min(q.x1,q.x2),max(q.x1,q.x2),min(q.y1,q.y2),max(q.y1,q.y2)]
    :null;
  const spans=(s.park||[]).map(span).filter(Boolean);
  // Free anchors: the tether swings under them and carries on past.
  for(const h of s.level.hooks)if(!h.left)spans.push([h.x-120,h.x+120,h.y+60,h.y+260]);
  // Two tall blocks face to face are a shaft.
  const tall=nodes.filter(b=>b.solid);
  for(const a of tall)for(const b of tall)if(b.x-a.x-a.w>90&&b.x-a.x-a.w<340)spans.push([a.x+a.w,b.x,max(a.y,b.y)-20,min(a.y+a.solid,b.y+b.solid)+120]);
  const beside=(b,q)=>lo(b)<q[1]+330&&hi(b)>q[0]-330&&top(b)>q[2]-60&&top(b)<q[3]+330;
  // Neighbouring tools read as one passage, three at most in one breath.
  const next=spans.map(a=>spans.filter(b=>a!==b&&max(a[0],b[0])-min(a[1],b[1])<330&&max(a[2],b[2])-min(a[3],b[3])<230));
  const decks=spans.map(q=>nodes.filter(b=>beside(b,q)||b.move&&beside({...b,startX:b.x-150,travel:300},q)));
  for(const a of nodes){
    let ring=spans.filter((q,i)=>decks[i].includes(a));const seen=new Set(ring);
    for(let deep=0;deep<7&&ring.length;deep++){
      for(const q of ring)for(const b of decks[spans.indexOf(q)])add(a,b,3.2+(abs(lo(a)-lo(b))+abs(top(a)-top(b)))/500+deep*2.5);
      const more=[];for(const q of ring)for(const n of next[spans.indexOf(q)])if(!seen.has(n)){seen.add(n);more.push(n)}
      ring=more;
    }
  }
  // A travelling deck reaches whatever its own path passes.
  for(const a of nodes)if(a.move?.points||a.move?.r||a.move?.type==='loop'||a.move?.type==='press'){
    const m=a.move,xs=m.points?m.points.map(z=>z[0]):m.r?[m.cx-m.r,m.cx+m.r]:m.type==='loop'?[m.x0,m.x1]:[a.x+a.w/2],ys=m.points?m.points.map(z=>z[1]):m.r?[m.cy-m.r,m.cy+m.r]:m.type==='press'?[m.top,m.bottom]:[a.y];
    const box=[min(...xs)-a.w/2,max(...xs)+a.w/2,min(...ys),max(...ys)];
    for(const b of nodes)if(!b.move&&lo(b)<box[1]+260&&hi(b)>box[0]-260&&top(b)>box[2]-250&&top(b)<box[3]+500){add(a,b,3);if(top(b)>box[2]-300)add(b,a,3)}
  }
}
function plan(s,g,from,taste,ban){
  const goal=s.gate?s.gate.target.surface:null,exit=s.level.exit;
  const end=b=>goal?b===goal||b.ride&&b.startX===goal.x&&b.startY===goal.y:exit.x>=b.x-2&&exit.x<=b.x+b.w+2&&abs(exit.y-b.y)<5;
  const dist=new Map([[from,0]]),prev=new Map(),open=new Set([from]);
  while(open.size){
    let a=null,best=Infinity;
    for(const b of open)if(dist.get(b)<best){best=dist.get(b);a=b}
    open.delete(a);
    if(end(a)){
      const path=[];
      for(let b=a;prev.has(b);b=prev.get(b).from)path.unshift(prev.get(b));
      return path;
    }
    for(const e of g.edges.get(a)||[]){
      if(ban.has(e)||e.to.goneUntil===Infinity&&!e.to.opener)continue;
      const mid=b=>lo(b)+(hi(b)-lo(b))/2;
      let cost=e.cost+abs(clamp(mid(e.to),lo(a),hi(a))-mid(a))/RUN*.7;
      if(taste==='high')cost*=e.to.y<380?.55:1.7;
      if(taste==='low')cost*=e.to.y<380?1.7:.8;
      const d=best+cost+.02;
      if(d<(dist.get(e.to)??Infinity)){
        dist.set(e.to,d);prev.set(e.to,{from:a,...e,edge:e});open.add(e.to);
      }
    }
  }
  return null;
}
// Would the current fall pass through the top of b?
function lands(p,b,move){
  let {x,y,vx,vy}=p;
  for(let t=0;t<1.4;t+=1/60){
    vy=min(1210,vy+G/60);const oy=y;y+=vy/60;
    const want=move*RUN;vx+=clamp(want-vx,-2300/60,2300/60);x+=vx/60;
    if(move>0&&x>b.x+b.w-34)x=b.x+b.w-34;
    if(move<0&&x<b.x+34)x=b.x+34;
    if(vy>0&&oy<=b.y&&y>=b.y)return x>b.x-10&&x<b.x+b.w+10;
    if(vy>0&&y>b.y)return false;
  }
  return false;
}
// Something is in the hand: a ledge, a rope, a mast or a running line.
function dangle(s,m,i){
  const {p}=s,h=p.park,q=h.item,to=m.step?.to;
  const goal=to?clamp(p.x,to.x+40,to.x+to.w-40):p.x+300,dir=sign(goal-p.x)||p.face||1;
  if(m.held!==q){m.held=q;m.heldAt=s.time}
  const long=s.time-m.heldAt;
  if(h.kind==='ledge'){i.up=true;return i}
  if(h.kind==='swing'){
    i.move=q.omega*q.theta>=0||abs(q.omega)<.4?dir:sign(q.omega)||dir;
    const ready=q.omega*dir>.5&&q.theta*dir>.3;
    const deep=to&&to.y>p.y+60&&abs(goal-p.x)<60;
    if(deep)i.down=true;
    else if(ready&&(q.theta*dir>.62||long>2.5)||long>7){i.move=dir;i.jump=true}
    return i;
  }
  if(h.kind==='climb'){
    const up=!to||to.y<p.y-10;
    if(up&&p.y>q.yTop+14){
      i.up=true;
      // Step off as soon as the wanted deck is within a leap.
      if(to&&abs(goal-p.x)>40&&to.y>p.y-60&&to.y<p.y+40){i.move=dir;i.jump=true}
    }else if(!up&&to&&abs(goal-p.x)<30)i.down=true;
    else{i.move=dir;i.jump=long>.1}
    return i;
  }
  if(h.kind==='zip'){
    i.move=dir;
    if(to&&to.y>p.y&&abs(goal-p.x)<20&&long>.3&&lands(p,to,0))i.down=true;
    return i;
  }
  return i;
}
function drive(s,m){
  const {p}=s,i={};
  if(p.hook||p.hp<=0||s.done){return m.hold||i}
  // A crossing already rehearsed is simply performed, unless it went astray.
  if(m.tape){
    const k=m.tape,q=k.list[k.n++];
    if(q&&p.hp>=k.hp&&!(k.n>2&&s.enemies.some(e=>e.hp>0&&e.action==='windup'&&abs(e.x-p.x)<200&&abs(e.y-p.y)<120)&&p.ground)){if(k.n<k.list.length)return {...q,noFight:true};m.tape=null;m.since=s.time;return {...q,noFight:true}}
    m.tape=null;
  }
  if(p.park?.hang)return dangle(s,m,i);
  const taste=m.taste||'any';
  if(!m.g||m.level!==s.level){m.level=s.level;m.g=graph(s);m.ban=new Set();m.step=null;m.stuck=0}
  const on=p.ground?p.surface:null;
  if(on&&on!==m.last){
    if(m.step&&m.step.to!==on&&m.last)m.tries=(m.tries||0)+1;
    else if(m.step?.to===on)m.tries=0;
    if(m.tries>5&&m.step){m.ban.add(m.step.edge);m.tries=0;m.log?.('ban',m.step)}
    m.last=on;m.step=null;m.since=s.time;
  }
  if(on&&(!m.step||s.time-m.planned>1.5)){
    const from=m.g.edges.has(on)?on:null;
    const route=from&&plan(s,m.g,from,taste,m.ban);
    m.step=route?.[0]||null;m.route=route;m.planned=s.time;
    if(from&&!route&&m.ban.size)m.ban.clear();
  }
  const st=m.step;
  if(on&&st&&!st.custom&&st.type!=='hook'&&!st.to.opener&&!on.travel&&!st.to.travel&&(st.type==='tool'||on.move||st.to.move||(m.tries||0)>1||s.time-(m.since||0)>7)&&!s.enemies.some(e=>e.hp>0&&abs(e.x-p.x)<330&&abs(e.y-p.y)<190)){
    const step=st.edge,also=new Set((m.route||[]).slice(1).map(e=>e.to));
    const list=pilot.search(s,st.to,{also,hz:m.hz||120});
    if(list){m.tape={list,n:0,hp:p.hp};m.tries=0;return drive(s,m)}
    m.log?.('KAPALI',Math.round(on.x)+','+Math.round(on.y)+' '+on.kind,'->',Math.round(st.to.x)+','+Math.round(st.to.y)+' '+st.to.kind,st.type);
    m.failed=(m.failed||[]);m.failed.push(step);m.ban.add(step);m.step=null;m.tries=0;m.since=s.time;return i;
  }
  if(on){
    if(!st){
      // Final deck, or an unknown surface such as the bridge between streets.
      const goal=s.gate?s.gate.target.x:s.level.exit.x+60;
      i.move=sign(goal-p.x)||1;
      if(!m.route&&on.x+on.w-p.x<50&&s.level.exit.x>on.x+on.w+80)i.jump=true;
      return i;
    }
    const b=st.to,near=clamp(p.x,b.x+34,b.x+b.w-34);
    if(st.type==='hook'){
      const dir=sign(st.hook.x-p.x)||1,edge=dir>0?on.x+on.w-90:on.x+90;
      i.move=(edge-p.x)*dir>0?dir:0;
      if(s.nearHook===st.hook&&(edge-p.x)*dir<40){i.move=dir;i.grapple=true}
      return i;
    }
    if(st.custom)return st.custom(s,i,st,m)||i;
    // A deck that must first be summoned knows how (scenes-b.js mirrors).
    if(b.goneUntil===Infinity&&b.opener)return b.opener(s,i)||i;
    if(on.travel&&!on.docked){
      if(on.waiting){
        const gap=on.x+on.w*.5-p.x;
        if(abs(gap)>120)i.move=sign(gap);else i.attack=true;
      }else i.move=clamp((on.x+on.w*.5-p.x)/60,-1,1);
      return i;
    }
    if(b.travel&&!b.docked&&b.active&&abs(near-p.x)>420)return i;
    const drop=b.y-on.y;
    // Decks that meet edge to edge are simply walked across.
    if(abs(drop)<3&&!b.goneUntil&&(abs(b.x-on.x-on.w)<4||abs(on.x-b.x-b.w)<4)){i.move=b.x>on.x?1:-1;return i}
    if(drop>20){
      // Prefer walking off; a thin deck may simply be dropped through.
      if(on.thin&&p.x>b.x+30&&p.x<b.x+b.w-30){i.down=i.jump=true;return i}
      if(on.thin&&min(on.x+on.w,b.x+b.w)-max(on.x,b.x)>80){
        const x=clamp(p.x,max(on.x,b.x)+36,min(on.x+on.w,b.x+b.w)-36);
        i.move=clamp((x-p.x)/30,-1,1);if(abs(x-p.x)<8)i.down=i.jump=true;return i;
      }
    }
    const right=on.x+on.w,left=on.x;
    let dir,take;
    if(b.x>right-60){dir=1;take=right-22}
    else if(b.x+b.w<left+60){dir=-1;take=left+22}
    else{
      const x0=max(b.x,left)+30,x1=min(b.x+b.w,right)-30;
      if(b.thin||drop>0){dir=0;take=clamp(p.x,x0,max(x0,x1))}
      // A solid block standing on this deck: leap at its nearer face.
      else{dir=p.x<b.x+b.w/2?1:-1;take=dir>0?b.x-95:b.x+b.w+95}
    }
    const d=take-p.x;
    if(dir===0){
      i.move=clamp(d/40,-1,1);
      if(abs(d)<16&&!p.duration)i.jump=true;
    }else{
      i.move=d*dir>0?dir:-dir*.4;
      const slack=max(40,abs(p.vx)*.045);
      if(d*dir<slack&&(!p.duration||p.action==='dash')){i.move=dir;i.jump=true}
      if(d*dir< -60)i.move=-dir;
    }
    return i;
  }
  // In the air: steer over the landing deck, spend the second leap when the
  // present arc would miss it, then the dash as a last resort.
  const b=st?.to||s.surfaces.filter(b=>isUp(s,b)&&b.y>p.y-20).sort((a,c)=>
    abs(clamp(p.x,a.x,a.x+a.w)-p.x)+(a.y-p.y)*.2-abs(clamp(p.x,c.x,c.x+c.w)-p.x)-(c.y-p.y)*.2)[0];
  if(!b)return {move:1};
  const goal=clamp(p.x,b.x+min(60,b.w*.4),b.x+b.w-min(60,b.w*.4)),gap=goal-p.x;
  i.move=abs(gap)<6?0:abs(gap)<50?sign(gap)*max(.25,abs(gap)/50):sign(gap);
  const blocked=!b.thin&&p.y>b.y+3&&(p.x<b.x||p.x>b.x+b.w);
  if(p.wall){i.jump=!m.wallHeld||s.time-m.wallHeld>.12;m.wallHeld=s.time;return i}
  if(p.vy>-90&&!p.duration){
    const ok=lands(p,b,sign(gap)*(abs(gap)>10?1:0));
    if(!ok&&p.airJump&&(p.vy>-20||blocked))i.jump=true;
    else if(!ok&&!p.airJump&&p.airDash&&!p.dashCd&&abs(gap)>110&&p.y<b.y-4&&p.vy>0){i.dash=true;i.move=sign(gap)}
  }
  if(s.nearHook&&!p.airJump&&p.vy>200&&p.y>b.y+40)i.grapple=true;
  return i;
}
// Combat habits shared with play.cjs, layered over the route.
function fight(s,i,m,style){
  const p=s.p,on=p.ground&&p.surface;
  const foe=s.enemies.filter(e=>e.hp>0&&(!e.boss||e.awake)).sort((a,b)=>abs(a.x-p.x)-abs(b.x-p.x)||a.y-b.y)[0];
  const d=foe?foe.x-p.x:Infinity,dy=foe?foe.y-p.y:0;
  const threat=foe&&abs(d)<(style==='rush'?170:foe.boss?900:330)&&dy<60&&dy>-190;
  if(p.hook||p.machineMounted||p.hp<=0)return i;
  if(threat&&p.ground&&!i.grapple&&!on?.travel&&!(on?.kind==='glass'&&on.ride)&&!i.noFight){
    const safe=clamp(foe.x,on.x+60,on.x+on.w-60);
    i.move=abs(d)<100?0:sign(safe-p.x)*(abs(safe-p.x)>8?1:0);i.jump=false;i.down=false;
    if(abs(d)<150&&dy>-140)i.attack=true;
    else if(style!=='rush'&&abs(d)<560&&!(foe.boss&&s.time%3>2.2))i.bow=true;
    else if(!i.move&&abs(d)>150)i.move=0;
    if(foe.action==='windup'&&foe.progress>.9&&foe.move!=='volley'&&foe.move!=='shot'&&!p.parryCd&&abs(d)<210)i.parry=true;
    if(p.wall)i.jump=true;
    m.engaged=s.time;
  }
  if(s.shots.some(q=>!q.friendly&&abs(q.x-p.x)<83&&(q.x-p.x)*q.vx<0)&&!p.parryCd)i.parry=true;
  // The blow to answer is the one arriving, not merely the nearest body.
  if(p.ground&&!i.noFight&&!p.parryCd&&s.enemies.some(e=>e.hp>0&&!e.boss&&!e.peril&&e.action==='windup'&&e.duration-e.actionTime<.09&&e.role!=='drone'&&e.move!=='shot'&&e.move!=='toss'&&e.move!=='fade'&&abs(e.x-p.x)<210&&abs(e.y-p.y)<90))i.parry=true;
  // Read the charging shield, which can start well beyond sword reach.
  if(s.index===14&&style!=='rush'&&!p.parryCd&&p.ground&&
     s.enemies.some(e=>e.kind==='ram'&&e.hp>0&&e.action==='attack'&&!e.hit&&
       (p.x-e.x)*e.face>=-10&&(p.x-e.x)*e.face<=188&&abs(p.y-e.y)<76)){
    i.parry=true;i.attack=false;i.bow=false;
  }
  // A red mark (patrol.js) cannot be parried: leave the ground instead.
  const red=s.enemies.find(e=>e.peril&&e.hp>0&&(e.action==='windup'&&e.duration-e.actionTime<.11||e.tech==='stomp'&&e.air?.u>.80)&&abs(e.x-p.x)<(e.tech==='charge'?330:235));
  if(red){i.parry=false;if(p.ground){i.attack=false;i.jump=true}}
  return i;
}
const minds=new WeakMap();
const duel=require('./boss1.cjs'),duel2=require('./boss2bot.cjs'),duel3=require('./boss3bot.cjs');
function controller(s,style='any'){
  if(style!=='rush'&&typeof duel==='function'){const own=duel(s)||duel2(s)||duel3(s,style);if(own)return own}
  let m=minds.get(s.p);
  if(!m)minds.set(s.p,m={taste:style==='high'||style==='low'?style:'any'});
  // Rehearsals must run at the caller's own frame rate.
  if(m.clock<s.time&&s.time-m.clock<.05)m.hz=Math.round(1/(s.time-m.clock));
  m.clock=s.time;
  // A closed ring is fought to the end: close in on the nearest guard, and
  // keep off its curtains.
  if(s.arena&&!s.p.hook&&!s.p.park?.hang){
    const p=s.p,a=s.arena,on=p.ground&&p.surface,i={};
    if(m.tape){m.tape=null;m.step=null}
    const e=s.enemies.filter(e=>e.hp>0&&!e.entry?.hidden&&e.x>a.x0-200&&e.x<a.x1+200).sort((x,y)=>abs(x.x-p.x)+abs(x.y-p.y)-abs(y.x-p.x)-abs(y.y-p.y))[0];
    const goal=clamp(e?e.x-sign(e.x-p.x)*70:(a.x0+a.x1)/2,a.x0+90,a.x1-90),d=goal-p.x;
    if(abs(d)>26)i.move=sign(d);
    if(on){
      // Back to the arena floor from a loft, over the small gaps on foot.
      const low=on.thin&&a.y!=null&&p.y<a.y-90&&(!e||e.y>p.y+60);
      if(low){i.down=i.jump=true}
      else if(i.move&&(i.move>0?on.x+on.w-p.x<46:p.x-on.x<46))i.jump=true;
      else if(e&&e.y<p.y-120&&abs(e.x-p.x)<170&&s.time%1.1<.02)i.jump=true;
    }else if(p.airJump&&p.vy>120&&!s.surfaces.some(b=>!b.goneUntil&&b.y>p.y-8&&p.x>b.x&&p.x<b.x+b.w))i.jump=true;
    if(e&&!on&&abs(e.x-p.x)<150&&abs(e.y-p.y)<130)i.attack=true;
    m.since=s.time;m.moved=s.time;m.planned=-9;
    return on?fight(s,i,m,style):i;
  }
  const i=fight(s,drive(s,m),m,style);
  return i;
}
function play(index,hz=120,style='any',opt={}){
  const events=[],s=RainSim.create(index,opt.skills||{},(t,d)=>events.push([t,d,s?.time,s?.p.x,s?.p.y]));
  opt.setup?.(s);
  if(process.env.HP)s.p.hp=s.p.maxHp=+process.env.HP;
  const m={taste:style,log:opt.log,hz};minds.set(s.p,m);
  const limit=opt.limit||300,trail=[];let mark=0,where=[0,0],idle=0;
  for(let n=0;n<limit*hz&&!s.done;n++){
    const input=controller(s,style);
    (opt.wrap||RainSim.update)(s,input,1/hz);
    const p=s.p;
    if(!Number.isFinite(p.x+p.y+p.vx+p.vy))throw Error('not finite');
    if(s.time-mark>1){
      mark=s.time;trail.push([+s.time.toFixed(0),Math.round(p.x),Math.round(p.y)]);
      if(abs(p.x-where[0])+abs(p.y-where[1])>90||s.boss||s.time-(m.engaged||-9)<2){where=[p.x,p.y];idle=0}else idle++;
      if(p.x>(m.best||-1e9)+60||s.boss){m.best=max(p.x,m.best||0);m.moved=s.time}
      if(idle>14||s.time-(m.moved||0)>45)break;
    }
  }
  const count=t=>events.filter(e=>e[0]===t).length,p=s.p;
  return {s,m,events,trail,outcome:{name:s.level.name,done:s.done&&p.hp>0,time:+s.time.toFixed(1),x:Math.round(p.x),y:Math.round(p.y),hp:p.hp,
    rescue:count('rescue'),hurt:count('hurt'),coin:count('coin'),relic:count('relic'),death:count('death'),
    step:m.step&&!s.done?`${m.step.type} ${Math.round(m.last?.x)},${Math.round(m.last?.y)} -> ${m.step.to.kind} ${Math.round(m.step.to.x)},${Math.round(m.step.to.y)}`:m.route===null?'NO ROUTE':''}};
}
// What can be reached at all, from the spawn or any given deck.
function reach(s,from=s.p.surface){
  const g=graph(s),seen=new Set([from]),queue=[from];
  while(queue.length)for(const e of g.edges.get(queue.pop())||[])if(!seen.has(e.to)&&(e.to.goneUntil!==Infinity||e.to.opener)){seen.add(e.to);queue.push(e.to)}
  const tag=b=>b.kind+' '+Math.round(b.x)+','+Math.round(top(b))+' w'+Math.round(b.w);
  return {far:[...seen].filter(b=>!b.free).sort((a,b)=>hi(b)-hi(a)).slice(0,4).map(tag),lost:g.nodes.filter(b=>!seen.has(b)).map(tag)};
}
module.exports={play,reach,controller,graph,plan,link};
if(require.main===module){
  const [i,hz,style,log]=process.argv.slice(2);
  for(const n of i==='all'?RainSim.levels.keys():[+i]){
    const r=play(n,+hz||120,style||'any',{log:log?console.log:null});
    console.log(JSON.stringify(r.outcome));
    if(!r.outcome.done){const q=reach(RainSim.create(n));console.log('uzak:',q.far.join(' | '),'\nulasilmayan:',q.lost.join(' | '))}
    if(log){console.log(r.trail.slice(r.outcome.done?0:-14).map(t=>t.join(' ')).join(' | '));
      for(const [t,d,time,x,y] of r.events)if(['rescue','hurt','death'].includes(t))console.log(t,time.toFixed(1),Math.round(x),Math.round(y),d.kind||'')}
  }
}
