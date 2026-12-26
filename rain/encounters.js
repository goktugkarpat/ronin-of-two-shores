/* Street fights. A stretch of the district closes behind the runner, patrols
   come on stage wave by wave, and the way ahead opens with the last one.
   Nothing outside a live fight ever holds anybody. The curtain itself is lit
   by feel.js; what lowers it is drawn below. Loaded after sim.js. */
(() => {
  'use strict';
  const sim=window.RainSim,{abs,min,max,sin,cos,sqrt,round,PI}=Math;
  const {clamp,unit,actors,roles}=sim.kit;
  const G=2200,EDGE=24,ENTER=130,GAP=.2;
  const hash=n=>{const v=sin(n*12.9898+4.137)*43758.5453;return v-Math.floor(v)};
  const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  // What the city uses to close a stretch: drone curtain, shutters, steam.
  const DRESS=['scan','scan','scan','shutter','shutter','steam','scan','shutter','steam','steam','steam','scan','shutter','scan'];
  const ways={scan:['side','drone','roof'],shutter:['side','roof','drone'],steam:['roof','side','drone']};
  const flying=kind=>(roles[kind]||kind)==='drone'||!!actors[kind]?.flies;
  const loose=['glass','skylight','sling','skiff','awning','winch','tram','plank'];
  const firm=b=>!b.goneUntil&&!b.unsafe&&!b.travel&&!b.lift&&!b.brittle&&!b.move&&!(b.ride&&loose.includes(b.kind))&&b.w>=130;
  const deckY=(b,x)=>window.RainParkour?.deckY?.(b,x)??b.y;
  const people=kind=>window.RainPatrol?.PEOPLE[kind];

  /* ---------- layout ---------- */
  // The street floor below a point; `near` keeps to one storey.
  function deckAt(s,x,near,reach=420){
    let best=null,score=Infinity;
    for(const b of s.surfaces){
      if(!firm(b)||b.thin&&near==null)continue;
      const off=max(0,b.x+34-x,x-b.x-b.w+34);
      if(off>reach)continue;
      const cost=off*1.4+(near==null?-b.y*.5:abs(b.y-near)*(b.thin?1.3:1));
      if(cost<score){score=cost;best=b}
    }
    return best;
  }
  function setup(s){
    const plan=s.level.arenas||[];
    s.arena=null;s.lastArena=null;
    s.arenas=[...plan].sort((a,b)=>a.x0-b.x0).map((q,n)=>({
      n,x0:q.x0,x1:q.x1,kind:q.kind||DRESS[s.index]||'scan',plan:q.waves?.length?q.waves:[[]],
      y:q.y,early:q.early||0,storey:!!q.storey,state:'wait',wave:-1,left:0,at:0,next:0,edgeAt:-9,used:[]
    }));
    for(const a of s.arenas){
      if(a.y==null)a.y=(deckAt(s,(a.x0+a.x1)/2)||s.level.platforms[0]).y;
      a.foot=[a.x0,a.x1].map(x=>footAt(s,x,a.y));
      a.top=a.y-430;
    }
    count(s);
  }
  // Where an edge meets the ground, or null over open water.
  function footAt(s,x,near){
    let best=null;
    for(const b of s.surfaces){
      if(b.goneUntil||b.ride&&(b.travel||b.move)||x<b.x-6||x>b.x+b.w+6)continue;
      const y=deckY(b,clamp(x,b.x,b.x+b.w));
      if(best==null||abs(y-near)<abs(best-near))best=y;
    }
    return best!=null&&abs(best-near)<260?best:null;
  }
  function count(s){
    s.arenasLeft=s.arenas.filter(a=>a.state!=='done').length;
    if(!s.level.bossKind){
      const open=!s.arenasLeft;
      if(open&&!s.cleared&&s.time)s.clearedAt=s.time;
      s.cleared=open;
    }
  }

  /* ---------- coming on stage ---------- */
  function spotFor(s,a,spec,k){
    if(typeof spec==='string')spec={kind:spec};
    else if(Array.isArray(spec))spec={kind:spec[0],dx:spec[1],...spec[2]};
    const p=s.p,free=spec.x==null&&spec.dx==null;
    const fly=flying(spec.kind),order=ways[a.kind]||ways.scan;
    let from=spec.from||(fly?'sky':actors[spec.kind].height>175?'drone':order[(k+a.wave+a.n)%3]);
    let x=spec.x??(free?null:a.x0+spec.dx);
    if(free){
      // Both sides of the runner, never on top of him.
      const right=(k+a.wave)%2===0,step=250+130*Math.floor(k/2)+40*hash(k+a.n*7+a.wave*3);
      x=p.x+(right?step:-step);
      if(x>a.x1-90||x<a.x0+90)x=p.x-(right?step:-step);
      // Over the curtain he lands close to it, not across the whole street.
      if(from==='side')x=x>p.x?max(x,a.x1-430):min(x,a.x0+430);
    }
    x=clamp(x,a.x0+80,a.x1-80);
    const b=spec.surface&&s.surfaces.find(q=>q===spec.surface||q.startX===spec.surface.x&&q.startY===spec.surface.y)||deckAt(s,x,spec.y??a.y);
    if(!b)return null;
    const lo=max(a.x0+70,b.x+40),hi=min(a.x1-70,b.x+b.w-40);
    x=clamp(x,lo,max(lo,hi));
    // Shoulder room between two men of one wave.
    if(free)for(let tries=0;tries<6;tries++){
      const near=a.used.find(u=>abs(u-x)<115)??(abs(p.x-x)<150?p.x:null);
      if(near==null)break;
      const go=tries<3?unit(x-near,hi-x>x-lo?1:-1):-unit(x-near,1);
      x=clamp(near+go*(near===p.x?170:122),lo,max(lo,hi));
    }
    a.used.push(x);
    if(from==='roof'&&!roofOver(s,b,x))from='side';
    const y=deckY(b,x)-(spec.lift??(fly?150:0));
    return {...spec,x,y,surface:b,from,id:spec.id||s.level.id+'-wave-'+a.n+'-'+a.wave+'-'+k};
  }
  const roofOver=(s,b,x)=>s.surfaces.some(o=>o!==b&&firm(o)&&b.y-o.y>=70&&b.y-o.y<=430&&x>o.x-420&&x<o.x+o.w+420);
  function call(s,a,w){
    a.wave=w;a.next=0;a.used=[];
    const list=a.plan[w]||[];
    let n=0;
    list.forEach((spec,k)=>{
      const kind=typeof spec==='string'?spec:Array.isArray(spec)?spec[0]:spec.kind;
      if(!actors[kind])return;
      const spot=spotFor(s,a,spec,k);
      if(!spot)return;
      const e=sim.enlist(s,spot,60+a.n*17+w*7+k);
      Object.assign(e,{fight:a.n,woken:true,hidden:true,face:unit(s.p.x-spot.x,-1)});
      s.enemies.push(e);admit(s,a,e,spot,k);n++;
    });
    s.emit('arenawave',{x:(a.x0+a.x1)/2,y:a.y,wave:w,waves:a.plan.length,kind:a.kind,count:n});
  }
  function admit(s,a,e,spot,k){
    const {x,y,from}=spot,p=s.p,side=unit(x-p.x,1),delay=.03+.12*k;
    const wall=x-a.x0<a.x1-x?a.x0-110:a.x1+110,T=clamp(abs(x-wall)/700,.5,.8);
    Object.assign(e,{x,y,surface:spot.surface,originX:x,originY:y,hidden:true,air:null,hop:null,sentry:null});
    const q=e.entry={from,t:-delay,x1:x,y1:y,k};
    if(from==='sky')Object.assign(q,{T:.62,x0:x+side*190,y0:y-430});
    else if(from==='door')Object.assign(q,{T:.52,x0:x,y0:y});
    else if(from==='side'||from==='climb')Object.assign(q,{from:'side',T,x0:wall,y0:y-max(60,G/2*(T-.23)**2-58)});
    else if(from==='roof')Object.assign(q,{T:.56,x0:x+side*150,y0:y-520});
    else Object.assign(q,{from:'drone',T:.68,x0:x,y0:y-600});
    // Ballistic ways in: the launch speed that lands exactly on the spot.
    if(q.from==='roof'||q.from==='side')q.v=(q.y1-q.y0)/q.T-G*q.T/2;
  }
  function landed(s,e,hard){
    const q=e.entry;
    e.entry=null;e.hidden=false;e.air=null;e.fadeAt=null;e.fadeIn=null;e.vy=0;e.vx=0;
    if(q.from==='drone')e.lineAt=s.time;
    e.x=q.x1;e.y=q.y1;e.cooldown=max(e.cooldown,.3+.16*q.k);
    if(!flying(e.kind))e.originY=e.surface.y;
    e.home=e.surface;
    if(people(e.kind)){e.mode='fight';e.modeAt=e.thoughtAt=s.time;e.lostFor=0;e.seenX=s.p.x;e.bit=''}
    if(hard){
      e.landAt=s.time;e.landPow=e.role==='heavy'?1:.6;
      s.emit('foeLand',{x:e.x,y:e.y,face:e.face,kind:e.kind,power:e.landPow,surface:e.surface.kind,entry:true});
    }
    sim.kit.action(e,'idle');
  }
  // Runs in place of the fighter's own mind. A clean cut on a man still in the
  // air takes him over at once: the ordinary fall picks the body up from here.
  function enter(s,e,dt){
    const q=e.entry;
    if(!q||!q.from)return false;
    if(e.hp<=0||e.fling||e.hitAt>s.time-.05&&q.t>0){
      e.entry=null;e.hidden=false;e.air=null;e.fadeAt=null;e.fadeIn=null;e.home=e.surface;
      if(flying(e.kind)||e.fling||e.hp<=0&&e.y>=q.y1-20)return false;
      e.fling={vx:unit(e.hitDir||-e.face)*150,vy:-170,slam:false,at:s.time,from:e.y};
      sim.kit.action(e,'launch',.4);
      return false;
    }
    q.t+=dt;e.flash=max(0,e.flash-dt);
    if(q.t<0){e.hidden=true;return true}
    if(e.hidden){
      e.hidden=false;e.x=q.x0;e.y=q.y0;e.face=unit(s.p.x-q.x1,e.face);
      if(q.from==='door'){e.fadeAt=s.time;e.fadeIn=0}
      s.emit('arenaenter',{x:q.x1,y:q.y1,from:q.from,kind:e.kind,face:e.face});
    }
    const u=min(1,q.t/q.T),oy=e.y,ox=e.x;
    if(q.from==='door'){e.fadeIn=min(1,u*1.5);e.x=q.x1;e.y=q.y1}
    else if(q.from==='sky'){const k=1-(1-u)**3;e.x=q.x0+(q.x1-q.x0)*k;e.y=q.y0+(q.y1-q.y0)*k}
    else if(q.from==='drone'){
      // Down the cable, then a short drop from its end.
      const k=min(1,u/.74),d=1-(1-k)**2.2,hang=q.y1-108;
      e.x=q.x1;e.y=u<.74?q.y0+(hang-q.y0)*d:hang+108*((u-.74)/.26)**2;
    }else{e.x=q.x0+(q.x1-q.x0)*u;e.y=q.y0+q.v*q.t+G*q.t*q.t/2;if(u===1)e.y=q.y1}
    if(q.from!=='door'&&!flying(e.kind)){
      e.air=e.air||{kind:q.from==='drone'?'drop':'flip',deck:e.surface,late:0,
        x0:q.x0,y0:q.y0,x1:q.x1,y1:q.y1,v:q.v??(q.y1-q.y0)/q.T-G*q.T/2};
      Object.assign(e.air,{u,t:min(q.t,q.T-.001),T:q.T,vx:(e.x-ox)/dt,vy:(e.y-oy)/dt});
      e.vy=e.air.vy;
    }
    if(u===1)landed(s,e,q.from!=='door'&&q.from!=='sky');
    return true;
  }

  /* ---------- the fight ---------- */
  const mine=(s,a)=>s.enemies.filter(e=>e.fight===a.n&&e.hp>0&&!e.removed);
  function begin(s,a){
    a.state='live';a.at=s.time;a.wave=0;s.arena=a;
    const p=s.p,low=a.x0+EDGE,high=a.x1-EDGE;
    a.top=min(a.y-430,p.y-300);
    // Whoever already stands here on street level belongs to the first wave.
    let n=0;a.standing=[];
    for(const e of s.enemies)if(!e.boss&&e.fight==null&&e.hp>0&&e.x>low&&e.x<high&&
      abs((e.surface?.y??e.y)-a.y)<150){e.fight=a.n;e.heard=s.time+.08+.12*n++;a.standing.push(e.id)}
    const b=p.ground&&p.surface&&!p.surface.unsafe&&!p.surface.ride?p.surface:deckAt(s,p.x,a.y);
    if(b){
      const lo=max(low+30,b.x+45),hi=min(high-30,b.x+b.w-45),x=clamp(p.x,lo,max(lo,hi));
      p.safe={x,y:b.y,surface:b};
    }
    s.emit('arenastart',{x:p.x,y:a.y,...frame(a),waves:a.plan.length});
    call(s,a,0);
  }
  const frame=a=>({x0:a.x0,x1:a.x1,y0:a.top,y1:a.y,floor:a.y,kind:a.kind,n:a.n});
  function clear(s,a){
    a.state='done';a.wonAt=s.time;s.arena=null;s.lastArena=a;
    count(s);
    s.emit('arenaclear',{x:s.p.x,y:s.p.y,...frame(a),left:s.arenasLeft,last:!s.arenasLeft});
  }
  // Someone out of reach never stalls the street: he comes back in from above.
  function fetch(s,a,e,dt){
    if(e.entry||e.fling)return;
    const lost=e.x<a.x0-60||e.x>a.x1+60||e.y>a.y+460||e.y<a.y-620;
    const idle=s.time-max(e.hitAt,a.at,e.calledAt||0)>14&&abs(e.y-s.p.y)>170;
    e.astray=lost||idle?(e.astray||0)+dt:0;
    if(e.astray<1.2)return;
    e.astray=0;e.calledAt=s.time;a.used=[];
    const spot=spotFor(s,a,{kind:e.kind,from:flying(e.kind)?'sky':'drone'},e.seed|0);
    if(spot)admit(s,a,e,spot,0);
  }
  function step(s,dt){
    if(!s.arenas)return;
    const p=s.p,a=s.arena;
    if(!a){
      if(s.lockX!==null||s.boss)return;
      for(const q of s.arenas){
        if(q.state!=='wait')continue;
        const level=!q.storey||abs(p.y-q.y)<260;
        // Dropped in further along (a lamp, a bench): the stretch behind is over.
        if(p.x>q.x1-EDGE){if(!level&&p.x<q.x1+400)continue;q.state='done';q.wonAt=-9;count(s);continue}
        if(level&&p.x>q.x0+ENTER&&(!p.hook||p.x>q.x1-260)){begin(s,q);break}
      }
      return;
    }
    a.top+=(min(a.y-430,p.y-300)-a.top)*(1-Math.exp(-dt*7));
    const crew=mine(s,a);
    a.left=crew.length;
    for(const e of crew){
      if(!e.entry&&!e.fling&&!e.air&&e.x>a.x0-60&&e.x<a.x1+60)e.x=clamp(e.x,a.x0+30,a.x1-30);
      fetch(s,a,e,dt);
    }
    const more=a.wave+1<a.plan.length;
    if(crew.length&&!(more&&crew.length<=a.early))return;
    if(!more)return clear(s,a);
    a.next+=dt;
    if(a.next>=GAP)call(s,a,a.wave+1);
  }
  // The curtain gives a little, then hands the runner back unharmed.
  function hold(s){
    const a=s.arena,p=s.p;
    if(!a||p.hp<=0)return;
    const lo=a.x0+EDGE,hi=a.x1-EDGE,dir=p.x<lo?1:p.x>hi?-1:0;
    if(!dir)return;
    p.x=dir>0?lo:hi;
    if(p.hook||p.park?.hang){p.hook=null;if(p.park)p.park.hang=null;sim.action(p,'idle')}
    if(p.vx*dir<0)p.vx=0;
    if(s.time-a.edgeAt>.3){
      a.edgeAt=s.time;p.drift=dir*230;
      s.emit('arenaedge',{x:dir>0?a.x0:a.x1,y:p.y-70,face:dir,kind:a.kind});
    }
  }
  // Word of a saved name gets round: the next ambush comes one wave short.
  function mercy(s){
    const a=s.arenas?.find(q=>q.state==='wait'&&q.plan.length>1);
    if(!a)return false;
    a.plan=a.plan.slice(0,-1);return true;
  }
  // After a fall: finished stretches stay open, the one he fell in starts clean.
  function restore(s,old){
    for(const a of s.arenas){
      const prev=old?.arenas?.[a.n];
      if(prev?.state==='done'){a.state='done';a.wonAt=-9}
      // The rescued passenger already called off the last wave. Do not
      // recreate it from the original plan if we died en route.
      else if(prev?.plan?.length<a.plan.length)a.plan=prev.plan.slice();
    }
    count(s);
  }
  const crewOf=s=>s.arena?s.arena.standing||[]:[];
  // Test bench: close every fight that ends before x (all of them without x).
  function skip(s,x=Infinity){
    if(s.arena&&s.arena.x1-EDGE<x)s.arena=null;
    for(const a of s.arenas||[])if(a.x1-EDGE<x&&a.state!=='done'){a.state='done';a.wonAt=-9}
    if(s.arenas)count(s);
  }
  // Is a point on the far side of a live curtain?
  const apart=(s,x)=>!!s.arena&&(x<s.arena.x0||x>s.arena.x1);

  /* ---------- framing ---------- */
  // Null leaves the ordinary follow camera alone.
  function lens(s){
    const p=s.p,a=s.arena,from=a||s.lastArena;
    if(!from)return null;
    if(!a){
      // The way opens: the picture leans forward, then the runner has it again.
      const t=s.time-from.wonAt;
      if(t>1.7)return null;
      return {x:p.x-416+120*sin(PI*clamp(t/1.7,0,1)),rate:2.4+5.6*ease(t/1.3)};
    }
    const wide=from.x1-from.x0;
    let x=wide<=1290?(from.x0+from.x1)/2-640:clamp(p.x-640+unit(p.face)*46,from.x0-70,from.x1+70-1280);
    // The runner always stays inside the picture.
    x=clamp(x,p.x-1130,p.x-150);
    return {x,rate:2+3.4*ease((s.time-a.at)/.8)};
  }

  // Vertical offset during a fight: the street floor stays in the picture even
  // while the runner stands on a roof above it.
  const sill=(s,lift)=>max(min(lift,612-s.arena.y),150-s.p.y);

  const api=window.RainArena={setup,step,hold,enter,lens,sill,mercy,restore,crewOf,skip,apart,deckAt,DRESS,draw(){},lamps:()=>[]};
  if(typeof document==='undefined')return;
  /* ---------- what closes the street (browser only) ---------- */
  const art={};
  for(const key of ['drone','steam','door']){
    const file='arena-'+key+'.webp',im=new Image();
    im.onload=()=>{art[key]=im};im.src=window.RainTextures?.[file]||'rain/art/'+file;
  }
  // One copy per street, taken into its own night once.
  const toned=new Map();
  function part(key,street){
    const im=art[key];if(!im)return null;
    const id=key+street;let k=toned.get(id);
    if(!k){
      k=document.createElement('canvas');k.width=im.naturalWidth;k.height=im.naturalHeight;
      k.getContext('2d').drawImage(im,0,0);window.RainUnity?.tone?.(k,street,{power:.7});
      if(toned.size>8)toned.clear();toned.set(id,k);
    }
    return k;
  }
  const spin=document.createElement('canvas');spin.width=96;spin.height=20;
  {
    const g=spin.getContext('2d'),f=g.createRadialGradient(48,48,4,48,48,46);
    f.addColorStop(0,'#cfe2ff55');f.addColorStop(.7,'#9db6de30');f.addColorStop(1,'#9db6de00');
    g.scale(1,.2);g.fillStyle=f;g.fillRect(0,0,96,96);
  }
  const calm=()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // How far each end has come down, and where it hangs, at this moment.
  function edgeOf(s,a,side,t){
    const i=side<0?0:1,x=i?a.x1:a.x0,live=a.state==='live',on=t-a.at,off=live?0:t-a.wonAt;
    const foot=a.foot[i],kind=a.kind==='steam'&&foot==null?'scan':a.kind;
    const come=ease(on/.34),leave=live?0:ease((off-.1)/.95);
    return {x,side,kind,foot:foot??a.y+230,ground:foot,come,leave,live,
      top:a.top,down:live?clamp((on-.14)/.36,0,1):0,near:clamp(1-(abs(s.p.x-x)-70)/560,0,1)};
  }
  function carrier(c,s,q,t){
    const {x,side,come,leave,top}=q,im=part('drone',s.index);
    if(!im)return;
    const sway=calm()?0:1,w=168,h=w*im.height/im.width;
    const px=x+side*(22+(1-come)*170+leave*260)+sway*3*sin(t*1.7+side),py=top-14-(1-come)*330-leave*420+sway*2.5*sin(t*2.3+x);
    c.save();c.globalAlpha*=min(1,come*3)*(1-ease((leave-.6)/.4));
    c.translate(px,py);c.rotate(side*(.16*(1-come)-.22*leave)+sway*.018*sin(t*1.9));c.scale(-side,1);
    c.drawImage(im,-w/2,-h*.86,w,h);
    c.restore();
    if(come>.2){
      // The two warning lamps take turns.
      const beat=(t*2.6+(side>0?.5:0))%1<.5;
      window.RainUnity?.halo?.(c,px+(beat?-1:1)*w*.3,py-h*.45,26,beat?'#ff4452':'#4fa8ff',.7*(1-leave));
    }
  }
  function manifold(c,s,q,t){
    const im=part('steam',s.index);
    if(!im||q.ground==null)return;
    const w=118,h=w*im.height/im.width,x=q.x+q.side*34;
    window.RainUnity?.ground?.(c,s.index,x,q.ground,w*.9,{});
    c.save();c.translate(x,q.ground+4);c.scale(-q.side,1);c.drawImage(im,-w/2,-h,w,h);c.restore();
  }
  const DOOR=[.328,.272,.364,.69];
  function doorway(c,s,x,y,open,t){
    const im=part('door',s.index);if(!im)return;
    const h=232,w=h*im.width/im.height;
    window.RainUnity?.ground?.(c,s.index,x,y,w,{});
    c.save();c.translate(x-w/2,y+5-h);c.drawImage(im,0,0,w,h);
    const [u,v,q,r]=DOOR,H=h*r*(1-open);
    if(H>1){
      c.beginPath();c.rect(w*u,h*v,w*q,H);c.clip();
      for(let i=0,j=0;i<h*r;i+=7,j++){
        const yy=h*v+H-i-7;
        c.fillStyle=j%2?'#1d2638':'#26314a';c.fillRect(w*u,yy,w*q,7);
        c.fillStyle='#0b1120';c.fillRect(w*u,yy+6,w*q,1.4);c.fillStyle='#53617f66';c.fillRect(w*u,yy,w*q,1);
      }
    }
    c.restore();
    if(open>.05)window.RainUnity?.halo?.(c,x,y-70,120,'#ffb35e',.55*open);
  }
  // Doors a street has asked for stand there all night, not just for the fight.
  function doors(a){
    if(a.doors)return a.doors;
    const list=[];
    for(const w of a.plan)for(const q of w){
      const o=Array.isArray(q)?{dx:q[1],...q[2]}:q;
      if(o?.from==='door'&&(o.dx!=null||o.x!=null))list.push({x:o.x??a.x0+o.dx});
    }
    return a.doors=list;
  }
  function draw(c,s,cam,t,layer){
    const now=s.time;
    if(layer==='back')for(const e of s.enemies)if((e.entry||e.lineAt>now-.4)&&abs(e.x-cam-640)<900)cable(c,s,e,now);
    for(const a of s.arenas||[]){
      if(a.x1<cam-500||a.x0>cam+1780)continue;
      if(layer==='back')for(const d of doors(a)){
        const b=deckAt(s,d.x,a.y);if(!b)continue;
        const e=s.enemies.find(e=>e.entry?.from==='door'&&abs(e.entry.x1-d.x)<30);
        if(e&&!e.hidden)d.at=now;
        doorway(c,s,d.x,deckY(b,d.x),d.at==null?0:1-ease((now-d.at-.5)/.6),t);
      }
      const over=a.state==='done'&&now-a.wonAt<1.15,live=a.state==='live';
      for(const side of [-1,1]){
        const x=side<0?a.x0:a.x1;
        if(x<cam-420||x>cam+1700)continue;
        // Steam fittings are part of the street and stay where they are.
        if(layer==='back'&&a.kind==='steam')manifold(c,s,edgeOf(s,a,side,now),t);
        if(!live&&!over)continue;
        const q=edgeOf(s,a,side,now);
        if(layer==='back'&&q.kind==='scan')carrier(c,s,q,t);
        if(!live||(q.kind==='shutter')!==(layer==='back'))continue;
        window.RainFeel?.veil?.(c,{x:q.x,y0:q.top+(q.kind==='scan'?2:0),y1:q.foot,side,kind:q.kind,down:q.down,near:q.near,t});
        // Whoever leaps higher than the ironwork meets the patrol's light there.
        const high=q.kind==='shutter'?clamp((q.foot-s.p.y-90)/120,0,1)*q.near:0;
        if(high>.02)window.RainFeel?.veil?.(c,{x:q.x,y0:q.top,y1:q.foot-236,side,kind:'scan',down:high,near:q.near*high,t});
      }
    }
  }
  // The line a man is lowered on runs up to a carrier over the roofs, and is
  // reeled in once his boots are down.
  function cable(c,s,e,now){
    const live=e.entry?.from==='drone'&&!e.hidden,out=live?0:e.lineAt==null?1:clamp((now-e.lineAt)/.36,0,1);
    if(out>=1||e.hp<=0&&!live)return;
    const drop=live&&e.entry.t/e.entry.T>.74,x=e.x+e.face*3,y=(drop?e.entry.y1-108:e.y)-e.stats.height*.94-560*ease(out);
    c.save();c.lineCap='round';c.globalAlpha*=1-out*.6;
    const sway=drop||out?9*sin(now*21)*(1-out):0;
    for(const [w,ink] of [[3.6,'#080d1b'],[1.1,'#7f95b8']]){
      c.lineWidth=w;c.strokeStyle=ink;c.beginPath();c.moveTo(x-6,y-900);c.quadraticCurveTo(x+sway,y-260,x+sway*.4,y);c.stroke();
    }
    c.fillStyle='#10182b';c.fillRect(x+sway*.4-3,y-3,6,10);
    window.RainUnity?.halo?.(c,x+sway*.4,y+2,20,'#ff4a52',.7*(1-out));
    c.restore();
  }
  // Light the edges give to the wet deck and the walls around them.
  const none=[];
  function lamps(s){
    const a=s.arena;if(!a)return none;
    const k=.35+.55*clamp((s.time-a.at)/.4,0,1),steam=a.kind==='steam';
    return [a.x0,a.x1].map((x,i)=>({x,y:(a.foot[i]??a.y)-70,r:1,g:steam?.6:.16,b:steam?.42:.14,tint:steam?'gold':'red',gain:k}));
  }
  Object.assign(api,{draw,lamps});
})();
