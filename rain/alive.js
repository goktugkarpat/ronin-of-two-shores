/* Living Istanbul: street life and passing details. Presentation only: the
   simulation reads nothing here, nobody can be hurt, nothing blocks a path. */
(() => {
  'use strict';
  const {abs,min,max,sin,cos,PI,floor,exp,hypot,atan2,sqrt}=Math;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const INK='#10132a',GOLD='#d9a35c',SEA='#74ffec';let RIM='#a9cdf2';
  // Night tone and neon of each street, picked off its own painted map.
  const NIGHT=[['#14203c','#5fe9ee'],['#241a42','#ff7ac8'],['#12283c','#5cf0d4'],['#1e1a38','#ff8b62'],['#10264a','#6ccdff'],['#1a2440','#c79bff'],['#12273f','#62e6ff'],['#1d2242','#ff9a55'],['#2c1c30','#ff6f86'],['#122036','#ff9562'],['#13282e','#62ffd6'],['#101c34','#86bfff'],['#141f38','#ff8d5c'],['#2c1424','#ffb07a']];
  let tone=NIGHT[0],tag=0;
  const clamp=(v,a,b)=>v<a?a:v>b?b:v,ease=(v,to,k)=>v+(to-v)*k,smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  const LOUD=/^(hit|hurt|slam|death|break|shatter|boss|phase|fire|cargo)$/;
  // Nobody sets up a stall on something that moves, breaks or curves.
  const UNSTEADY=/^(train|glass|wagon|tram|bridge|winch|skiff|sling|crane|dome|cable|minaret|serefe|plank|awning|grate)$/;
  const STEEP=/^(tiles|lead|tower|capital)$/;
  const PLAN=[
    ['yem','cay','simit','tavla','nazar','saz','balik','walk','olta'],
    ['balik','simit','cay','tavla','walk','yem','saz','nazar'],
    ['cay','walk','tavla','nazar','saz','simit','yem'],
    ['simit','olta','walk','yem','cay','nazar','tavla'],
    ['saz','walk','nazar','cay','yem','simit'],
    ['olta','balik','simit','cay','yem','tavla','walk'],
    ['walk','olta','simit','saz','cay','yem'],
    ['olta','tavla','balik','cay','saz','walk'],
    ['yem','cay','nazar','saz','walk'],
    ['walk','nazar','cay','saz'],
    ['nazar','cay','saz','olta','walk'],
    ['walk','cay','simit','tavla'],
    ['tavla','cay','walk','saz','nazar'],
    ['nazar','walk','saz','cay']
  ];
  const ROOFED=new Set([7,9,10,11,13,14,18,19,20]);
  // These seven routes have bombardment zones, live presses and a changing
  // skyline. Keep each resident on a known, stationary stretch of the route.
  const RESIDENTS={
    14:[['yem',999],['walk',3030],['tavla',5220],['walk',13640]],
    15:[['walk',1220],['simit',1960],['nazar',7830],['cay',8620],['saz',14335]],
    16:[['olta',1518],['walk',1935],['tavla',5950],['walk',10380],['balik',13430]],
    17:[['saz',495],['cay',6210],['walk',1286]],
    18:[['walk',1274],['nazar',1920],['walk',6020],['nazar',8630],['walk',14540]],
    19:[],
    20:[['olta',1638],['balik',2220],['walk',6420],['olta',15302]]
  };
  let street=null,last=0,acts=[],gulls=[],flocks=[],bits=[],decks=[],snatchAt=0,seed=1;
  const next=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  const say=(name,x,y,more)=>window.Sound?.play?.(name,{x,y,...more});

  /* ---------- where life settles ---------- */
  const steady=b=>!(b.indoor||b.goneUntil||b.travel||b.move||b.lift||b.belt||b.slope||b.dome||b.press||b.sink||b.buoy||b.hull||b.sail||b.unsafe||b.opening||b.carrier||b.warn!==undefined||b.angle!==undefined||b.spin!==undefined||b.vx||b.vy||UNSTEADY.test(b.kind));
  const HALF={simit:104,balik:104,cay:70,tavla:78,saz:62,nazar:58,yem:96,walk:50,olta:64,cumba:54};
  function build(s){
    tag=s.index||0;tone=NIGHT[tag%NIGHT.length];const U=window.RainUnity?.palette?.(tag);if(U?.night&&U.neon)tone=[U.night,U.neon];RIM=tone[1];
    street=s.level;last=s.time||0;sheetOf=new WeakMap();acts=[];gulls=[];flocks=[];bits=[];decks=[];snatchAt=last+7;
    const L=s.level,index=s.index|0;seed=(index*2654435761+0x3b1d)>>>0;
    const end=L.link&&typeof L.link.start==='number'?L.link.start-30:L.exit?L.exit.x-70:(L.width||1e9);
    for(const b of L.platforms)if(!b.thin&&b.x>=0&&b.w>=150&&b.x+96<end&&!(L.bossKind&&b.x+b.w>L.arenaX+4)&&steady(b))decks.push(b);
    decks.sort((a,b)=>a.x-b.x);
    if(!decks.length)return perchGulls(s,end);
    const machine=s.machine,plan=PLAN[index]||PLAN[0],cast=RESIDENTS[index];
    const room=(b,x,half)=>{
      let r=min(x-b.x,b.x+b.w-x,end-x)-half;
      const off=(X,Y,w)=>{if(typeof X==='number'&&abs((Y??b.y)-b.y)<150)r=min(r,abs(X-x)-half-w)};
      if(L.spawn)off(L.spawn.x,L.spawn.y,46);
      for(const q of L.streetLamps||[])off(q.x,q.y,30);
      for(const e of L.encounters||[])off(e.x,e.y,20);
      for(const q of L.pickups||[])if(q.kind!=='coin')off(q.x,q.y,10);
      if(machine){off(machine.x,machine.y,64);off(machine.end,machine.ey,40)}
      for(const a of L.arenas||[]){off(a.x0,a.y,60);off(a.x1,a.y,60)}
      if(L.exit)off(L.exit.x,L.exit.y,90);
      if(L.manifest)off(L.manifest.x,L.manifest.y,30);
      for(const a of acts)if(a.b===b)r=min(r,abs(a.x-x)-half-HALF[a.type]-24);
      return r;
    };
    let n=floor(next()*2),span=0,since=0;for(const b of decks)span=max(span,b.x+b.w);
    const step=900;
    for(let i=0;i<decks.length;i++){
      const b=decks[i],after=decks[i+1],gap=after?after.x-b.x-b.w:0;
      since+=b.w;
      const local=cast?.filter(([type,x])=>b.x+44<=x&&x<=b.x+b.w-44);
      const slots=local?local.length:max(b.w>=360&&since>=420?1:0,floor(b.w/step+.35));
      for(let k=0;k<slots;k++){
        // Take the next trade that fits this deck.
        for(let tries=0;tries<(local?1:plan.length);tries++){
          const type=local?local[k][0]:plan[(n+tries)%plan.length],half=HALF[type];
          if(acts.length&&acts[acts.length-1].type===type&&plan.length>1)continue;
          if((type==='cay'||type==='walk')&&b.w<540)continue;
          if(STEEP.test(b.kind)&&/simit|balik|yem|cay/.test(type))continue;
          if(!local&&type==='olta'&&gap<130)continue;
          let best=0,score=-1e9;
          if(local){best=local[k][1];score=type==='olta'?20:room(b,best,half)}
          else if(type==='olta'){best=b.x+b.w-52;score=L.exit&&abs(best-L.exit.x)<150?-1:20;for(const a of acts)if(a.b===b&&abs(a.x-best)<HALF[a.type]+70)score=-1}
          else for(let j=0;j<16;j++){
            const x=b.x+half+(b.w-2*half)*((k+(j+next())/16)/slots),r=min(room(b,x,half),140)+next()*12;
            if(r>score){score=r;best=x}
          }
          if(score<8)continue;
          const a={type,b,bx:b.x,x:best,home:best,face:next()<.5?-1:1,seed:floor(next()*1e6),t:next()*20,phase:next()*6,fear:0,scared:0,calmAt:0,cheer:0,angry:0,duck:0,step:0,pace:0,vx:0,tray:0,trayV:0,greet:0,gait:0,run:0,fish:7,row:local?(type==='olta'?-4:0):-9};
          a.lo=b.x+44;a.hi=min(b.x+b.w-44,end-20);
          if(local){a.lo=max(a.lo,best-190);a.hi=min(a.hi,best+190)}
          if(type==='walk'){a.look=floor(next()*5);a.pair=next()<.45;if(a.pair)a.pairSide=a.face}
          acts.push(a);since=0;n+=tries+1;
          if(type==='yem')flock(a,11);
          break;
        }
      }
    }
    // One neighbour every few houses, behind glass that is already there.
    let homes=0;
    for(const b of decks){
      if(cast&&![15,17].includes(index))break;
      if(b.w<330||b.solid&&b.solid<330||next()<.3)continue;
      const q=paneOf(b,next());if(!q)continue;const x=q.wx+q.ww/2;if(acts.some(a=>a.type==='cumba'&&abs(a.x-x)<900))continue;
      acts.push({type:'cumba',b,bx:b.x,x,home:x,lo:x,hi:x,...q,face:next()<.5?-1:1,seed:floor(next()*1e6),t:next()*20,phase:next()*6,fear:0,scared:0,calmAt:0,cheer:0,angry:0,greet:0,tray:0,trayV:0,vx:0,step:0,row:0});
      if(++homes>7)break;
    }
    perchGulls(s,end);
  }
  function flock(a,count){
    const f={a,birds:[],up:0,hush:0,fresh:0};flocks.push(f);
    for(let i=0;i<count;i++){
      const x=clamp(a.x+a.face*(30+next()*90)-20,a.lo-20,a.hi+20);
      f.birds.push({x,y:0,vx:0,face:next()<.5?-1:1,home:x,row:-10+next()*22,t:next()*9,wait:next()*2,air:0,delay:next()*.28,tint:floor(next()*3),peck:0,from:x,to:x,span:1,high:0,phase:next()*6});
    }
  }
  function perchGulls(s,end){
    let turn=0;const indoors=ROOFED.has(s.index)||s.index===12;
    if(s.index>=14?![16,20].includes(s.index):indoors)return;
    for(const b of decks){
      if(s.index>=14&&!/^(jetty|ferrydeck)$/.test(b.kind))continue;
      const n=s.index>=14?1:b.w>900?2:next()<.62?1:0;
      for(let i=0;i<n&&gulls.length<14;i++){
        const at=turn++&1?b.x+26+next()*46:b.x+b.w-26-next()*46;
        if(at>end-30||gulls.some(g=>abs(g.x-at)<150)||acts.some(a=>a.b===b&&a.type!=='cumba'&&abs(a.x-at)<HALF[a.type])||s.level.spawn&&abs(at-s.level.spawn.x)<70)continue;
        gulls.push({x:at,y:b.y-3,b,face:next()<.5?-1:1,t:next()*8,wait:1+next()*4,mode:'stand',phase:next()*6,u:0,taken:0,gone:false,simit:0,wing:0,head:0,ring:next()<.45});
      }
    }
    for(const g of gulls)g.scare=()=>lift(g,s);
  }

  /* ---------- wings ---------- */
  function lift(g,s,to){
    if(g.mode==='air')return;
    g.mode='air';g.gone=true;g.u=0;g.fx=g.x;g.fy=g.y;
    // Come down on another roof edge, some way off, once things settle.
    let b=g.b,best=-1e9,tx=g.x;
    if(!to)for(let k=0;k<7;k++){
      const q=decks[floor(next()*decks.length)],x=next()<.5?q.x+28+next()*40:q.x+q.w-28-next()*40,d=abs(x-g.x);
      if(s.index>=14&&!/^(jetty|ferrydeck)$/.test(q.kind))continue;
      const v=-abs(d-620)-(abs(x-s.p.x)<300?700:0)-(gulls.some(o=>o!==g&&(abs(o.x-x)<60||abs((o.tx??1e9)-x)<60))?500:0);
      if(v>best){best=v;b=q;tx=x}
    }
    g.b=to?to.b:b;g.tx=to?to.x:tx;g.ty=to?to.y:b.y-3;g.after=to?.then;
    const d=abs(g.tx-g.fx);g.span=to?1.1+d/520:2.6+d/330;g.high=to?60:200+next()*150;g.face=g.tx<g.fx?-1:1;
    if(!to&&next()<.6)say('gull',g.x,g.y);
  }
  function moveGulls(dt,s){
    const p=s.p;
    for(const g of gulls){
      g.t+=dt;
      if(g.mode==='air'){
        g.u=min(1,g.u+dt/g.span);
        const u=g.u,e=u*u*(3-2*u),x=ease(g.fx,g.tx,e),y=ease(g.fy,g.ty,e)-sin(PI*min(1,u*1.02))*g.high-(g.after?0:sin(u*9+g.phase)*9*sin(PI*u));
        g.slope=(y-g.y)/max(dt,.001);g.x=x;g.y=y;
        g.wing+=dt*(g.slope<-20||u<.16||u>.86?25:g.slope<30?9:3.2);
        if(u>=1){if(g.after){const f=g.after;g.after=null;g.mode='stand';f(g)}else{g.mode='stand';g.gone=false;g.taken=0;g.simit=0;g.wait=1+next()*4;g.t=0;g.land=1}}
        continue;
      }
      g.land=max(0,(g.land||0)-dt*2.4);
      g.y=g.b.y-3;
      const d=abs(p.x-g.x),near=d<(abs(p.vx||0)>200?165:92)&&abs(p.y-g.b.y)<130;
      if(near||g.fright>0){g.fright=max(0,(g.fright||0)-dt);if(near||g.fright===0){g.fright=0;lift(g,s)}continue}
      if((g.wait-=dt)<0){
        const r=next();g.wait=1.4+next()*4;
        if(r<.3){g.act='preen';g.actT=1.6}else if(r<.5){g.act='call';g.actT=1;if(abs(g.x-p.x)<620&&next()<.35)say('gull',g.x,g.y)}
        else if(r<.8){g.act='walk';g.actT=.9;g.face=next()<.5?-1:1}else g.face=-g.face;
      }
      if(g.act){g.actT-=dt;if(g.act==='walk')g.x=clamp(g.x+g.face*24*dt,g.b.x+16,g.b.x+g.b.w-16);if(g.actT<0)g.act=null}
    }
    // The oldest crime in Eminönü: one gull, one simit, no regrets.
    if(last>snatchAt){
      const a=acts.find(a=>a.type==='simit'&&a.fear<.2&&abs(a.x-p.x)<620&&abs(a.b.y-p.y)<260),g=a&&gulls.filter(g=>g.mode==='stand').sort((m,n)=>abs(m.x-a.x)-abs(n.x-a.x))[0];
      snatchAt=last+(g?24:4);
      if(g&&abs(g.x-a.x)<1500){
        if(abs(g.x-p.x)>760)g.x=p.x+(a.x<p.x?-1:1)*760,g.y=a.b.y-330;
        lift(g,s,{b:a.b,x:a.x+a.face*8,y:a.b.y-112,then(g){g.simit=1;a.angry=3.4;a.lost=1;say('gull',g.x,g.y);g.mode='stand';lift(g,s)}});
      }
    }
  }
  function moveFlocks(dt,s){
    const p=s.p;
    for(const f of flocks){
      const a=f.a,mid=a.home+a.face*50;
      f.hush=max(0,(f.hush||0)-dt);
      const burst=f.hush>1.2&&f.fresh||abs(p.x-mid)<128&&abs(p.y-a.b.y)<90&&abs(p.vx||0)>150;
      if(burst&&f.up<=0&&!reduced){f.up=1;f.fresh=0;f.wheel=0;for(const q of f.birds){q.air=1;q.u=-q.delay;q.from=q.x;q.fy=q.y;q.side=(p.vx||a.face)>0?1:-1;q.high=170+next()*120;q.wide=120+next()*150}
        if(abs(p.x-mid)<700)say('pigeons',mid,a.b.y)}
      if(f.up>0){
        f.wheel+=dt;const quiet=abs(p.x-mid)>170||abs(p.vx||0)<120;
        // Stagger touchdowns by varying the descent, never by pausing in midair.
        if(f.wheel>3.4&&quiet&&!f.hush){f.up=0;for(const q of f.birds){q.air=2;q.u=0;q.span=1.7+q.delay*1.8;q.from=q.x;q.fy=q.y;q.to=clamp(a.home+a.face*(20+next()*110)-20,a.lo-20,a.hi+20)}}
      }
      for(const q of f.birds){
        q.t+=dt;
        if(q.air===1){
          // Up in one clap of wings, then round together over the roofs.
          q.u+=dt;if(q.u<0)continue;
          const u=q.u,k=smooth(u/1.1),w=u*1.5+q.phase*.12,X=mid+cos(w)*q.wide*1.6*q.side+(q.home-mid)*.4,Y=-q.high-sin(w*1.3)*42;
          const nx=ease(q.from,X,k);q.face=nx<q.x?-1:1;q.x=nx;q.y=ease(q.fy,Y,k);
        }else if(q.air===2){
          q.u+=dt;
          const u=min(1,q.u/q.span),nx=ease(q.from,q.to,smooth(u));if(abs(nx-q.x)>1e-6)q.face=nx<q.x?-1:1;q.x=nx;q.y=ease(q.fy,0,u*(2-u));
          if(u>=1){q.air=0;q.y=0;q.goal=q.x;q.wait=.3+next()}
        }else{
          if((q.wait-=dt)<0){q.wait=.5+next()*1.8;q.goal=clamp(q.x+(next()-.5)*60,max(mid-85,a.lo-20),min(mid+85,a.hi+20));q.pecks=next()<.7}
          const d=(q.goal??q.x)-q.x;
          if(abs(d)>2){q.face=d<0?-1:1;q.x+=q.face*22*dt;q.step=(q.step||0)+dt*13;q.peck=ease(q.peck,0,1-Math.pow(.8,60*dt))}
          else q.peck=ease(q.peck,q.pecks&&sin(q.t*8+q.phase)>0?1:0,1-exp(-dt*22));
        }
      }
    }
  }

  /* ---------- nerves ---------- */
  function movePeople(dt,s){
    const p=s.p;
    for(const a of acts){
      const b=a.b;if(b.x!==a.bx){const d=b.x-a.bx;a.x+=d;a.home+=d;a.lo+=d;a.hi+=d;a.bx=b.x}
      a.t+=dt;a.angry=max(0,a.angry-dt);a.scared=max(0,a.scared-dt);a.cheer=max(0,a.cheer-dt);
      if(abs(a.x-p.x)>1500)continue;
      // Guards near, blades out: down behind whatever is handy.
      let danger=a.scared>0,from=p.x,guard=false;
      for(const e of s.enemies){
        if(e.hp<=0||e.dead||abs(e.y-b.y)>260)continue;const d=abs(e.x-a.x);
        if(d<(e.awake?430:300)){danger=true;guard=true;if(d<abs(from-a.x)||from===p.x)from=e.x}
      }
      if(guard)a.saw=last;
      if(danger){a.calmAt=last+1.3+(a.seed%7)*.16;a.from=from}
      const peek=!danger&&a.calmAt>0&&last<a.calmAt+1.5;
      const target=danger?1:last<a.calmAt?.8:peek?.42:0;
      if(!danger&&a.fear>.5&&!guard&&a.saw>last-7&&last>=a.calmAt){a.cheer=2.6;a.saw=-99}
      a.fear=reduced?0:ease(a.fear,target,1-exp(-dt*(danger?9:3.4)));
      a.pace=0;const old=a.x;
      if(!reduced&&(a.type==='cay'||a.type==='walk')){
        if(a.fear>.6&&danger){
          // Run first, crouch at the far end.
          const to=a.from>a.x?a.lo:a.hi;
          if(abs(to-a.x)>4&&abs(a.from-a.x)<620&&!a.held){a.face=to<a.x?-1:1;a.x+=a.face*min(abs(to-a.x),250*dt);a.pace=2}
          else a.held=1;
        }else if(a.fear<.25){
          a.held=0;
          if((a.rest=(a.rest||0)-dt)<0){
            if(a.goal==null){const reach=a.type==='cay'?320:420;a.goal=clamp(a.home+(a.goalSide=-(a.goalSide||a.face))*reach*(.5+.5*next()),a.lo+20,a.hi-20)}
            const d=a.goal-a.x;
            if(abs(d)<3||p.hp>0&&abs(p.x-a.x-sin(0))<30&&abs(p.y-b.y)<60&&d*(p.x-a.x)>0){a.goal=null;a.rest=1.6+next()*3}
            else{a.face=d<0?-1:1;a.x+=a.face*min(abs(d),(a.type==='cay'?64:46)*dt);a.pace=1}
          }
        }
      }
      const v=(a.x-old)/max(dt,.001);
      a.gait=ease(a.gait||0,a.pace?1:0,1-exp(-dt*10));a.run=ease(a.run||0,a.pace===2?1:0,1-exp(-dt*9));
      // A planted sole moves back by one full span during the stance fraction.
      a.step+=abs(a.x-old)*stance(a.run)/(2*reachAt(a.run)*.36);
      // The tea tray hangs from three chains and answers every change of pace.
      const acc=(v-a.vx)/max(dt,.004);a.vx=v;
      a.trayV+=(-60*a.tray-3.1*a.trayV-clamp(acc,-2600,2600)*.011*a.face)*dt;a.tray=clamp(a.tray+a.trayV*dt,-.95,.95);
      const near=p.hp>0&&abs(p.x-a.x)<(a.type==='cumba'?330:190)&&abs(p.y-b.y)<90;
      a.greet=ease(a.greet||0,near&&a.fear<.2&&(abs(p.vx||0)<60||a.type==='simit'||a.type==='cumba')?1:0,1-exp(-dt*4));
      if(near&&!a.met&&a.fear<.2&&a.type==='simit'){a.met=1;say('simit',a.x,b.y)}else if(abs(p.x-a.x)>900)a.met=0;
    }
  }
  function advance(dt,s){
    movePeople(dt,s);if(!reduced)moveGulls(dt,s);moveFlocks(dt,s);
    for(const q of bits){q.t+=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=q.g*dt}
    if(bits.length)bits=bits.filter(q=>q.t<q.life);
  }

  /* ---------- brush kit ---------- */
  const sheets=new Map();
  // Fixed props are painted once at three times size and then only copied.
  const furnishing={
    table:[0,70,44,35,44],stool:[1,28,31,14,31],board:[2,43,14,21.5,10],
    bucket:[3,24,29,12,29],crate:[4,41,33,20.5,33],amp:[5,35,40,17.5,40]
  };
  function prop(name,w,h,ox,oy,paint){
    if(window.RainFolk?.painted&&furnishing[name])return furnishing[name];
    let a=sheets.get(name);
    if(!a){
      const n=document.createElement('canvas');n.width=w*3;n.height=h*3;
      const x=n.getContext('2d',window.RainPaintOptions);x.scale(3,3);x.translate(ox,oy);x.lineJoin=x.lineCap='round';paint(x);
      a={n,w,h,ox,oy};sheets.set(name,a);
    }
    return a;
  }
  // Painted stalls; the drawn ones stand in until (or unless) they load.
  const plates={},root=typeof document==='undefined'?'':document.currentScript?.src||location.href;
  function plate(name,w,h,ox,oy){
    let a=plates[name];
    if(!a){
      a=plates[name]={};const im=new Image();
      im.onload=()=>{
        // Halve down to size so the hatching does not sparkle.
        let q=im,W=im.naturalWidth,H=im.naturalHeight;const tw=w*2.5;
        do{const f=max(.5,tw/W),n=document.createElement('canvas');n.width=W=Math.round(W*f);n.height=H=Math.round(H*f);const x=n.getContext('2d',window.RainPaintOptions);x.imageSmoothingQuality='high';x.drawImage(q,0,0,W,H);q=n}while(W>tw+1);
        Object.assign(a,{n:q,w,h,ox,oy});
      };
      im.src=window.RainTextures?.[name+'.webp']||new URL('art/'+name+'.webp',root).href;
    }
    return a.n?a:null;
  }
  const cartArt=()=>plate('alive-simit',127,141,64,138),stallArt=()=>plate('alive-balik',150,151,76,147);
  if(typeof document!=='undefined'){cartArt();stallArt()}
  function put(c,a,x=0,y=0){
    if(a.n)c.drawImage(a.n,x-a.ox,y-a.oy,a.w,a.h);
    else window.RainFolk.furniture(c,a[0],x-a[3],y-a[4],a[1],a[2])
  }
  function poly(c,fill,line,w,...p){
    c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();
    if(line){c.strokeStyle=line;c.lineWidth=w*.74;c.stroke()}if(fill){c.fillStyle=fill;c.fill()}
  }
  function oval(c,x,y,w,h,fill,line,lw=1.3,r=0){c.beginPath();c.ellipse(x,y,w,h,r,0,2*PI);if(line){c.strokeStyle=line;c.lineWidth=lw*.78;c.stroke()}if(fill){c.fillStyle=fill;c.fill()}}
  function stroke(c,col,w,x,y,...p){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);if(p.length===4)c.quadraticCurveTo(...p);else for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke()}
  const glows=new Map();
  function glow(c,x,y,r,col){
    let n=glows.get(col);
    if(!n){n=document.createElement('canvas');n.width=n.height=128;const q=n.getContext('2d',window.RainPaintOptions),g=q.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,col+'b8');g.addColorStop(.3,col+'52');g.addColorStop(1,col+'00');q.fillStyle=g;q.fillRect(0,0,128,128);glows.set(col,n)}
    c.drawImage(n,x-r,y-r,2*r,2*r);
  }
  function elbow(ax,ay,bx,by,l1,l2,way){
    const dx=bx-ax,dy=by-ay,d=max(.01,hypot(dx,dy)),k=min(d,l1+l2-.2),u=(l1*l1-l2*l2+k*k)/(2*k),h=sqrt(max(0,l1*l1-u*u))*way;
    return [ax+dx/d*u-dy/d*h,ay+dy/d*u+dx/d*h];
  }

  /* ---------- one townsperson ----------
     Feet stand at the origin, facing right, about 124 px tall. A look is a
     wardrobe; a pose places hip, feet and hands and the joints follow. */
  const LOOKS={
    simitci:{skin:'#c98a60',coat:'#8f2f35',lit:'#c9503f',dark:'#571d2c',leg:'#2b3148',hat:'cap',hatCol:'#3d4358',hair:'#4a3b3a',beard:'mous',apron:'#b5a084',trim:'#c43a36',belly:4},
    balikci:{skin:'#b8764f',coat:'#1f4a63',lit:'#3b84a0',dark:'#12293f',leg:'#23283b',hat:'beanie',hatCol:'#c9502f',hair:'#2a2430',beard:'full',apron:'#e2a73a',trim:'#8a5a1f',belly:5},
    cayci:{skin:'#d39a6e',coat:'#b9b4b8',lit:'#e4dcd2',dark:'#76768f',leg:'#1d2134',hat:'hair',hair:'#1d1a26',vest:'#7a1f33',beard:null,bow:'#e8b14a'},
    dede:{skin:'#c78e68',coat:'#5a5244',lit:'#8d7f63',dark:'#332f33',leg:'#3b3a48',hat:'cap',hatCol:'#6d5a42',hair:'#d9d6d0',beard:'white',scarf:'#b8433a',belly:4},
    amca:{skin:'#b97b55',coat:'#31526b',lit:'#5d8ba3',dark:'#1c2f47',leg:'#2d2a38',hat:'takke',hatCol:'#b8b0a4',hair:'#a7a3a6',beard:'mousw',scarf:'#d19b3f',belly:3},
    olta:{skin:'#bd8058',coat:'#8a642a',lit:'#c79544',dark:'#4e3320',leg:'#1e2b40',hat:'hood',hatCol:'#8a642a',hair:'#332a30',beard:'full',boots:'#1f5f63'},
    saz:{skin:'#c48a63',coat:'#3a2f58',lit:'#6b5a9c',dark:'#211a38',leg:'#1f2236',hat:'fedora',hatCol:'#2b2440',hair:'#8b8890',beard:'mousw',scarf:'#e0634a',visor:1},
    teyze:{skin:'#d8a27a',coat:'#7c2f55',lit:'#b45680',dark:'#4a1b38',leg:'#3a2a40',hat:'scarf',hatCol:'#bfa98a',flower:'#d2483f',skirt:1,belly:5},
    w0:{skin:'#d3a07a',coat:'#7c2834',lit:'#bb4c48',dark:'#611a30',leg:'#232840',hat:'bun',hair:'#2a1d28',skirt:1,scarf:'#f0c96a'},
    w1:{skin:'#b97b55',coat:'#26505e',lit:'#4c94a0',dark:'#152f40',leg:'#20243a',hat:'cap',hatCol:'#1c3444',hair:'#3a3038',beard:'full',scarf:'#e08a3c'},
    w2:{skin:'#e0b28c',coat:'#94713c',lit:'#c8a266',dark:'#553b26',leg:'#2a3352',hat:'long',hair:'#6b3324',skirt:1,visor:1},
    w3:{skin:'#c08560',coat:'#2e3558',lit:'#5b6bb0',dark:'#1a1e38',leg:'#181c30',hat:'hood',hatCol:'#2e3558',hair:'#241f2c',visor:1},
    w4:{skin:'#d8a27a',coat:'#4f7a58',lit:'#86b482',dark:'#2b4738',leg:'#3a3040',hat:'scarf',hatCol:'#c65a78',flower:'#ffe0a8',skirt:1}
  };
  function limb(c,col,lit,w0,w1,ax,ay,ex,ey,hx,hy){
    c.lineCap=c.lineJoin='round';
    stroke(c,INK,w0+1.8,ax,ay,ex,ey);stroke(c,INK,w1+1.8,ex,ey,hx,hy);
    stroke(c,col,w0,ax,ay,ex,ey);stroke(c,col,w1,ex,ey,hx,hy);
    if(lit){c.globalAlpha*=.7;const nx=ey-ay,ny=-(ex-ax),n=max(1,hypot(nx,ny)),k=w0*.27/n*(nx>0?1:-1)*(ny>0?-1:1);
      stroke(c,lit,1.5,ax+nx*k,ay+ny*k,ex+nx*k,ey+ny*k);c.globalAlpha/=.7}
  }
  function hand(c,L,x,y,r=3.5){oval(c,x,y,r,r*.92,L.skin,INK,2.4)}
  function shoe(c,col,x,y,tilt){
    c.save();c.translate(x,y);c.rotate(tilt||0);c.beginPath();c.moveTo(-5.5,-6);c.lineTo(3,-6);c.quadraticCurveTo(11,-4.5,11,0);c.lineTo(-6,0);c.closePath();
    c.strokeStyle=INK;c.lineWidth=2.4;c.stroke();c.fillStyle=col;c.fill();c.restore();
  }
  function person(c,name,P,t){
    if(window.RainFolk?.actor?.(c,name,P,t))return;
    const L=LOOKS[name],lean=P.lean||0,hx=P.hip?P.hip[0]:0,hy=P.hip?P.hip[1]:-55;
    const up=(x,y)=>[hx+x*cos(lean)-y*sin(lean),hy+x*sin(lean)+y*cos(lean)];
    const breath=sin(t*1.9+(P.phase||0))*.7;
    const [cx,cy]=up(0,-35-breath*.5),far=up(5,-31.5-breath),near=up(-3.5,-31-breath);
    const feet=P.feet||[[8,0],[-7,0]],boot=L.boots||'#191a28';
    // Far arm, both legs, then the coat over them.
    if(P.far!==null){const h=P.far||up(13,2),e=elbow(far[0],far[1],h[0],h[1],20,19,P.farBend||1);limb(c,L.dark,null,7.5,6.4,far[0],far[1],e[0],e[1],h[0],h[1]);P.hold?.(c,'far',h);hand(c,L,h[0],h[1],3.2)}
    if(!P.noLegs)for(const i of [0,1]){
      const f=feet[i],hipX=hx+(i?-3:3.4),k=elbow(hipX,hy+2,f[0]-1,f[1]-5,27,26,-1);
      limb(c,i?L.leg:'#141726',i?'#56607e':null,i?10.5:9.8,i?7.6:7,hipX,hy+2,k[0],k[1],f[0]-1,f[1]-6);shoe(c,i?boot:'#11131f',f[0]-1,f[1],f[2]);
    }
    // Coat: shoulders, belly, a hem that trails the stride.
    const hem=P.sit?6:L.skirt?31:L.vest?5:17,sw=(P.sway||0)*6,fat=L.belly||0,w=P.sit?12:11+(L.skirt?4:0);
    const A=up(-11,-30),B=up(-5,-37.5-breath),C=up(6,-37-breath),D=up(11.5,-29),E=up(11.5+fat,-12),F=[hx+w+sw*.5,hy+hem],G=[hx-w+sw*.2-2,hy+hem+1],H=up(-12,-10);
    const coat=()=>{c.beginPath();c.moveTo(A[0],A[1]);c.quadraticCurveTo(up(-10,-37)[0],up(-10,-37)[1],B[0],B[1]);c.lineTo(C[0],C[1]);c.quadraticCurveTo(up(11,-36)[0],up(11,-36)[1],D[0],D[1]);c.quadraticCurveTo(E[0]+1,E[1]-6,E[0],E[1]);c.quadraticCurveTo(E[0]-.5,E[1]+10,F[0],F[1]);c.quadraticCurveTo((F[0]+G[0])/2,F[1]+4,G[0],G[1]);c.quadraticCurveTo(H[0]-1,H[1]+8,H[0],H[1]);c.closePath()};
    coat();c.strokeStyle=INK;c.lineWidth=1.9;c.stroke();c.fillStyle=L.coat;c.fill();
    c.save();coat();c.clip();
    poly(c,L.dark,null,0,A[0]-6,A[1]-9,B[0]-1,B[1]-2,H[0]+7,H[1]+2,G[0]+8,G[1]+6,G[0]-8,G[1]+6);
    if(L.vest){poly(c,L.vest,null,0,...up(-12,-38),...up(-4,-38),...up(3,-18),...up(7,-38),...up(13,-36),...up(14,6),...up(-14,6));stroke(c,GOLD,1,...up(-4,-37),...up(3,-18),...up(7,-37));for(let i=0;i<3;i++)oval(c,...up(3.6,-14+i*5),.9,.9,GOLD)}
    if(L.flower&&L.skirt){c.globalAlpha=.8;for(let i=0;i<13;i++){const q=up(-11+(i*7)%23,-31+i*4.6);oval(c,q[0],q[1],1.5,1.4,i%2?L.flower:L.lit)}c.globalAlpha=1}
    if(L.apron){poly(c,L.apron,INK,1.1,...up(-1,-27),...up(11,-27),...up(15+fat,-8),hx+w+3,hy+hem-2,hx-4,hy+hem-1,...up(-5,-8));stroke(c,L.trim,1.6,...up(-4,-8),...up(15+fat,-9));stroke(c,L.trim,1.2,...up(0,-26),...up(-3,-37));poly(c,null,L.trim,1,...up(2,-4),...up(10,-4),...up(9.5,4),...up(2,4))}
    else if(!L.vest){stroke(c,L.lit,2.1,...up(8.4,-35),...up(11.5+fat*.8,-13));stroke(c,L.dark,1,...up(4,-34),...up(6+fat*.4,-12),hx+5+sw*.4,hy+hem);for(let i=0;i<3;i++)oval(c,...up(6.5+fat*.3,-24+i*8),1.1,1.1,GOLD)}
    c.globalAlpha=.42;for(const [u,v,w] of [[-7,-24,5],[-2,-15,7],[4,-22,4],[8,-7,5]])stroke(c,'#0b0e22',1.3,...up(u,v),...up(u+w*.5,v+5),...up(u+w,v+3.4));
    c.globalAlpha=.4;poly(c,'#0b1026',null,0,...up(-14,-4),...up(16+fat,-7),F[0]+4,F[1]+7,G[0]-4,G[1]+7);c.globalAlpha=.5;stroke(c,L.lit,1,...up(-3,-26),...up(0,-20),...up(5,-20.6));c.globalAlpha=1;
    c.restore();
    c.globalAlpha=.75;stroke(c,RIM,1.2,A[0]-.4,A[1]+1,H[0]-.6,H[1]);c.globalAlpha=1;
    head(c,L,...up(2.4,-48.5-breath),P,t,lean);
    if(L.scarf&&L.hat!=='scarf'){const q=up(1.5,-37.5-breath);oval(c,q[0],q[1],8.4,3.8,L.scarf,INK,2,lean);stroke(c,'#ffffff55',1,q[0]-5,q[1]-1.4,q[0]+4,q[1]-1.8);const e=up(-7,-34);limb(c,L.scarf,null,4,3,e[0],e[1],e[0]-5-(P.wind||0)*7,e[1]+7,e[0]-6-(P.wind||0)*15+sin(t*5)*2,e[1]+14)}
    if(L.bow){const q=up(4.6,-36.6);poly(c,L.bow,INK,1.2,q[0]-3.6,q[1]-2,q[0],q[1],q[0]+3.6,q[1]-2,q[0]+3.6,q[1]+2.2,q[0],q[1],q[0]-3.6,q[1]+2.2)}
    if(P.near!==null){
      const h=P.near||up(6,4),e=elbow(near[0],near[1],h[0],h[1],21,20,P.nearBend||1),bare=L.vest||L.apron;
      limb(c,L.coat,L.lit,8.6,7.2,near[0],near[1],e[0],e[1],ease(e[0],h[0],bare?.8:.92),ease(e[1],h[1],bare?.8:.92));P.hold?.(c,'near',h);hand(c,L,h[0],h[1]);
    }
    return {cx,cy,up};
  }
  function head(c,L,x,y,P,t,lean){
    const fright=P.fright||0,look=P.look||0,white=L.beard==='white'||L.beard==='mousw'?'#dcd8d2':L.hair;
    c.save();c.translate(x,y);c.rotate(lean*.45+(P.nod||0));
    // Hair or cloth behind the skull.
    if(L.hat==='long'){c.beginPath();c.moveTo(-3,-11);c.quadraticCurveTo(-14,-7,-12,6);c.quadraticCurveTo(-13,16,-7-(P.wind||0)*5,20);c.lineTo(-1,8);c.closePath();c.strokeStyle=INK;c.lineWidth=2.4;c.stroke();c.fillStyle=L.hair;c.fill()}
    if(L.hat==='bun')oval(c,-8.5,-8,5,4.6,L.hair,INK,2.4);
    // Neck, skull and jaw, nose: one contour.
    const mass=()=>{c.beginPath();c.moveTo(-4.4,4);c.lineTo(-4.6,14);c.lineTo(4,14);c.lineTo(4,9);c.quadraticCurveTo(9.4,9.4,8.8,4.6);c.lineTo(9,3.4);c.quadraticCurveTo(12.4,2.8,11.2,1);c.lineTo(8.9,-2.6);c.quadraticCurveTo(9.6,-11,-.2,-11);c.quadraticCurveTo(-9.4,-10.4,-8.8,-1);c.quadraticCurveTo(-8,3.4,-4.4,4);c.closePath()};
    mass();c.strokeStyle=INK;c.lineWidth=2.5;c.stroke();c.fillStyle=L.skin;c.fill();
    c.save();mass();c.clip();c.globalAlpha=.32;poly(c,'#4a1f2c',null,0,-10,-12,-2.5,-12,-1.4,2,3.6,10,4,15,-10,15);c.globalAlpha=.4;oval(c,5.6,3.4,2.2,1.5,'#e2604f');c.globalAlpha=1;c.restore();
    if(L.beard==='full'||L.beard==='white'){c.beginPath();c.moveTo(-3.2,1.6);c.quadraticCurveTo(-3,11,4.6,11.8);c.quadraticCurveTo(10.6,11,9.4,4.6);c.quadraticCurveTo(6.4,3.4,4.4,5);c.quadraticCurveTo(-.4,4.4,-3.2,1.6);c.closePath();c.strokeStyle=INK;c.lineWidth=1.1;c.stroke();c.fillStyle=white;c.fill()}
    if(L.beard){c.beginPath();c.moveTo(10.4,4.6);c.quadraticCurveTo(6.4,2.8,3,6.4);c.quadraticCurveTo(7,7.4,10.4,4.6);c.closePath();c.strokeStyle=INK;c.lineWidth=.9;c.stroke();c.fillStyle=white;c.fill()}
    // Eyes and brows carry the mood at this size.
    const blink=sin(t*.9+(P.phase||0)*3)>.985||P.shut?1:0,open=blink?.22:1+fright*.55;
    for(const [ex,w] of [[4.3,1.55],[8.1,1.1]]){oval(c,ex,-1.4,w+.35,1.75*open,'#fff6e6');oval(c,ex+.35+look*.4,-1.3,w*.62,1.35*min(1,open),'#141422')}
    const br=P.angry?1.4:-fright*1.6;stroke(c,L.beard==='white'||L.beard==='mousw'?'#b9b4b0':L.hair||'#3a2a2a',1.5,2.2,-4.4-fright*1.2-(P.angry?.6:0),5.8,-4.3-fright*1.2+br*.8);stroke(c,L.hair||'#3a2a2a',1.2,7.2,-4.3-fright*1.2+br*.8,9.4,-4.3-fright*1.1);
    const mouth=P.mouth||0;if(mouth>.15||fright>.5)oval(c,7.2,7.2,1.7,.8+1.6*max(mouth,fright*.7),'#5a1626');else if(!L.beard)stroke(c,'#6a2c34',1.1,4.6,6.6,6.8,7.8,9,6.4);
    oval(c,-3,1,2,2.8,L.skin,INK,1);
    if(L.visor){poly(c,'#0d2036',INK,1.2,1.6,-3.8,10.4,-3.4,10,.6,2.4,.8);stroke(c,SEA,1.3,2.8,-1.7,9.6,-1.4);c.globalAlpha*=.35;stroke(c,SEA,4,3,-1.6,9.4,-1.4);c.globalAlpha/=.35}
    // Hats.
    const lid=(fill,...p)=>{c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=4)c.quadraticCurveTo(p[i],p[i+1],p[i+2],p[i+3]);c.closePath();c.strokeStyle=INK;c.lineWidth=2.2;c.stroke();c.fillStyle=fill;c.fill()};
    const h=L.hat;
    if(h!=='scarf'&&h!=='hood'){lid(L.hair,-8.6,2,-12,-9,-2,-12.4,6,-13.4,8.4,-6.6,2,-8.4,0,-5.4,-3,-3.4,-4,0,-6,.4,-8.6,2)}
    if(h==='cap'){lid(L.hatCol,-10,-5,-11,-15,1,-14.6,11,-13.6,11.6,-6.8,2,-8.6,-10,-5);poly(c,L.hatCol,INK,1.4,7,-8.4,15,-6.6,14.4,-4.8,6,-6);stroke(c,'#ffffff44',1.4,-7,-10.6,-1,-13,6,-11.8)}
    else if(h==='beanie'){lid(L.hatCol,-9.8,-3.4,-11,-17,0,-16.6,11,-16,9.6,-5,0,-7.4,-9.8,-3.4);stroke(c,'#ffd9a0',2.6,-9,-5.4,0,-9,9,-6.8);oval(c,-1,-16.6,2.6,2.4,'#ffd9a0',INK,1.2)}
    else if(h==='takke'){lid(L.hatCol,-9.4,-5.6,-9.4,-14.8,0,-14.6,9.4,-14.6,9,-7.4,0,-9.4,-9.4,-5.6);stroke(c,'#a5874d',1,-8.8,-7.6,0,-11,8.8,-9)}
    else if(h==='fedora'){lid(L.hatCol,-8,-7,-9,-18,-1,-16.4,8,-18.6,8.4,-8,0,-9,-8,-7);oval(c,1,-7.6,14.4,3,L.hatCol,INK,2,.06);stroke(c,'#e0634a',2.2,-7.6,-9.4,0,-11.8,8,-9.8)}
    else if(h==='hood'){c.beginPath();c.moveTo(4,-12);c.quadraticCurveTo(-15,-18,-13,3);c.quadraticCurveTo(-12,13,-2,15);c.quadraticCurveTo(-7,4,-5.6,-3);c.quadraticCurveTo(-3,-9.4,7.4,-8.6);c.quadraticCurveTo(8,-11.6,4,-12);c.closePath();c.strokeStyle=INK;c.lineWidth=2.4;c.stroke();c.fillStyle=L.hatCol;c.fill();stroke(c,L.lit,1.5,-9.6,-7,-7,-13,4,-10.6)}
    else if(h==='scarf'){c.beginPath();c.moveTo(6.4,-10);c.quadraticCurveTo(-1,-16.6,-10,-9.6);c.quadraticCurveTo(-15,3,-12.6,13);c.lineTo(3,15);c.quadraticCurveTo(-4,8,-3.8,0);c.quadraticCurveTo(-2,-7.4,7.6,-7);c.closePath();c.strokeStyle=INK;c.lineWidth=2.4;c.stroke();c.fillStyle=L.hatCol;c.fill();for(const [q,r] of [[-3,-11],[-8,-5],[-10,2],[-7,8],[1,-10.5]]){oval(c,q,r,1.7,1.6,L.flower);oval(c,q,r,.6,.6,'#ffe9a8')}}
    c.globalAlpha*=.7;stroke(c,RIM,1.1,-9.4,-6,-10.4,-1,-9,2.6);c.restore();
  }
  // Walk: planted heel, passing knee. Run: longer reach, more air.
  const stance=run=>.58-.18*run,reachAt=run=>17+15*run;
  function stride(a,hip=-55){
    const r=a.step*PI*2*.36,g=a.gait||0,run=a.run||0,feet=[];
    for(const i of [0,1]){
      const u=((r/(2*PI)+(i?.5:0))%1+1)%1,down=stance(run),reach=reachAt(run)*g;
      const x=u<down?reach*(1-2*u/down):reach*(2*smooth((u-down)/(1-down))-1),y=u<down?0:-sin((u-down)/(1-down)*PI)*(8+15*run)*g;
      feet.push([x+(1-g)*(i?-6:7),y,u<down?(u<.1?-.28*g:u>down-.12?.3*g:0):.5*g*(1-(u-down)/(1-down))]);
    }
    return {feet,hip:[0,hip+abs(sin(r))*2.4*g-run*2],swing:sin(r)*g,lean:.05*g+.24*run};
  }
  // Down on the haunches, arms over the head; the head comes up as nerve returns.
  function cower(P,f,t){
    if(f<.02)return P;
    const k=smooth(f),low=P.low??-20,peek=clamp((.62-f)*4,0,1);
    P.hip=[ease(P.hip?P.hip[0]:0,-5,k),ease(P.hip?P.hip[1]:-55,low,k)];P.lean=ease(P.lean||0,.42-.25*peek,k);
    P.feet=(P.feet||[[8,0],[-7,0]]).map((q,i)=>[ease(q[0],i?-6:9,k),ease(q[1],0,k),ease(q[2]||0,0,k)]);
    const hx=P.hip[0]+15,hy=P.hip[1]-46+sin(t*31)*.5*k*(1-peek);
    const cover=clamp((f-.45)*3,0,1);
    if(P.near!==null&&!P.keepNear)P.near=[ease(P.near?P.near[0]:6,hx-6,cover),ease(P.near?P.near[1]:P.hip[1]+4,hy-9,cover)];
    if(P.far!==null&&!P.keepFar)P.far=[ease(P.far?P.far[0]:13,hx+8,cover),ease(P.far?P.far[1]:P.hip[1]+2,hy-6,cover)];
    if(cover>.5){if(!P.keepNear)P.nearBend=-1;if(!P.keepFar)P.farBend=-1}
    P.fright=max(P.fright||0,k);P.nod=(P.nod||0)+(.2-.35*peek)*k;P.sit=k>.5;
    return P;
  }
  function cheerful(P,a,t){
    if(a.cheer<=0)return P;const k=smooth(a.cheer*3)*smooth((2.6-a.cheer)*4),w=abs(sin(t*8.5));
    const hy=P.hip?P.hip[1]:-55;
    P.near=[ease(P.near?P.near[0]:6,7,k),ease(P.near?P.near[1]:hy,hy-68-w*9,k)];P.far=[ease(P.far?P.far[0]:12,19,k),ease(P.far?P.far[1]:hy,hy-62-(1-w)*9,k)];if(k>.4)P.nearBend=P.farBend=-1;P.mouth=max(P.mouth||0,.7*k);
    return P;
  }

  /* ---------- props ---------- */
  function simitRing(c,x,y,r=5){stroke2(c,x,y,r)}
  function stroke2(c,x,y,r){
    if(window.RainFolk?.furniture?.(c,7,x-r*1.35,y-r*1.28,r*2.7,r*2.56))return;
    c.beginPath();c.ellipse(x,y,r,r*.86,0,0,2*PI);c.strokeStyle=INK;c.lineWidth=r*.86;c.stroke();c.strokeStyle='#c9782c';c.lineWidth=r*.58;c.stroke();c.strokeStyle='#f4b862';c.lineWidth=r*.2;c.beginPath();c.ellipse(x-.2,y-.4,r,r*.86,0,3.4,5.7);c.stroke()}
  const cart=()=>prop('cart',124,142,62,138,c=>{
    for(const x of [-30,30]){oval(c,x,-12,12,12,'#2a2636',INK,2.6);oval(c,x,-12,9,9,null,GOLD,1.6);for(let i=0;i<4;i++){const a=i*PI/4;stroke(c,'#b8743a',1.2,x-cos(a)*9,-12-sin(a)*9,x+cos(a)*9,-12+sin(a)*9)}oval(c,x,-12,2.4,2.4,GOLD)}
    poly(c,'#a92832',INK,3,-49,-56,49,-56,45,-17,-45,-17);poly(c,'#b03a3e',null,0,-47,-55,47,-55,46,-47,-46,-47);poly(c,'#6e1a2c',null,0,-45.6,-24,45.6,-24,45,-18,-45,-18);
    c.strokeStyle=GOLD;c.lineWidth=1.5;c.strokeRect(-40,-43,80,16);for(let i=0;i<5;i++){const x=-30+i*15;c.beginPath();c.moveTo(x,-28.5);c.quadraticCurveTo(x-7,-36,x,-42);c.quadraticCurveTo(x+7,-36,x,-28.5);c.stroke();oval(c,x,-35,1.6,2.6,'#ffd98f')}
    // Lit glass case.
    poly(c,'#3a2430',INK,2.6,-47,-104,47,-104,49,-56,-49,-56);const g=c.createLinearGradient(0,-104,0,-56);g.addColorStop(0,'#ffe2a0');g.addColorStop(.5,'#e8923c');g.addColorStop(1,'#7c3428');c.fillStyle=g;c.fillRect(-44,-101,88,43);
    for(let row=0;row<3;row++)for(let i=0;i<9-row;i++)stroke2(c,-37+i*9.2+row*4.6,-62.5-row*8.6,4.7);
    stroke(c,'#f8d08a',1.3,-44,-88,44,-88);for(let i=0;i<6;i++)stroke2(c,-34+i*13.6,-92.6,4.6);
    c.globalAlpha=.32;poly(c,'#ffffff',null,0,-40,-101,-26,-101,-38,-58,-44,-58);poly(c,'#ffffff',null,0,8,-101,13,-101,1,-58,-4,-58);c.globalAlpha=1;
    c.strokeStyle='#e7a552';c.lineWidth=2.4;c.strokeRect(-45.5,-102.5,91,45);stroke(c,'#e7a552',1.8,0,-102,0,-58);
    // Scalloped awning.
    for(let i=0;i<8;i++){const x=-56+i*14;c.beginPath();c.moveTo(x+(i<4?5:4)-1,-124);c.lineTo(x+(i<4?19:18)-5,-124);c.lineTo(x+14,-106);c.quadraticCurveTo(x+7,-98,x,-106);c.closePath();c.strokeStyle=INK;c.lineWidth=2.2;c.stroke();c.fillStyle=i%2?'#bfa684':'#96273a';c.fill()}
    stroke(c,'#ffe6b8',1.5,-50,-123,50,-123);poly(c,GOLD,INK,1.6,-4,-124,4,-124,2,-131,-2,-131);oval(c,0,-133,2.6,2.6,'#ffe3a0',INK,1.3);
    poly(c,'#0d1a30',INK,1.4,-44,-26.5,-26,-26.5,-26,-19.5,-44,-19.5);for(let i=0;i<4;i++)oval(c,-41+i*4,-23,1,1,i%3?SEA:'#ff6a5a');stroke(c,'#17243f',1.6,-26,-22,-6,-22,-3,-17);stroke(c,SEA,.7,-26,-22.4,-6,-22.4,-3,-17.4);
    stroke(c,INK,5,47,-50,62,-54);stroke(c,'#b8743a',2.6,47,-50,61,-54);
  });
  const stallBack=()=>prop('stallBack',156,136,78,132,c=>{
    for(const x of [-66,66]){stroke(c,INK,6,x,-44,x,-112);stroke(c,'#8d5a35',3.4,x,-44,x,-112)}
    for(let i=0;i<10;i++){const x=-75+i*15;c.beginPath();c.moveTo(x+6-i*.9,-128);c.lineTo(x+18-i*.9,-128);c.lineTo(x+15,-106);c.quadraticCurveTo(x+7.5,-98,x,-106);c.closePath();c.strokeStyle=INK;c.lineWidth=2.2;c.stroke();c.fillStyle=i%2?'#93aab4':'#1b5a70';c.fill()}
    stroke(c,'#101426',1.6,-66,-98,0,-86,66,-98);
  });
  const stallFront=()=>prop('stallFront',160,64,80,58,c=>{
    for(const x of [-58,54]){poly(c,'#6d3b2a',INK,2.4,x,-22,x+7,-22,x+6,0,x+1,0)}
    poly(c,'#8e2a2f',INK,3,-72,-30,72,-30,68,-9,-68,-9);poly(c,'#9c343c',null,0,-71,-29,71,-29,70,-24,-70,-24);for(let i=0;i<7;i++)stroke(c,'#5f1a28',1,-56+i*19,-28,-55+i*18.6,-10);
    stroke(c,GOLD,1.6,-68,-13,68,-13);
    // Crushed ice on a tilted board.
    poly(c,'#7fa6bd',INK,2.6,-62,-52,62,-52,73,-30,-73,-30);poly(c,'#8fb9ca',null,0,-60,-50.6,60,-50.6,70,-32,-70,-32);
    for(let i=0;i<46;i++){const x=-62+(i*37)%124,y=-49+(i*13)%16;poly(c,i%3?'#c8e2ea':'#6f9fb8',null,0,x,y,x+3,y-1.6,x+4.4,y+1.4,x+1.6,y+2.4)}
    poly(c,'#4b8b4a',INK,1,-70,-35,-60,-39,-55,-32,-66,-30);poly(c,'#e25a3b',INK,1,58,-36,64,-39,68,-34,62,-31);
  });
  function fish(c,x,y,s=1,rot=0){
    c.save();c.translate(x,y);c.rotate(rot);c.scale(s,s);
    c.beginPath();c.moveTo(-12,0);c.quadraticCurveTo(-3,-6.2,9,-1.6);c.quadraticCurveTo(12,0,9,1.8);c.quadraticCurveTo(-3,5,-12,0);c.lineTo(-17,-4.4);c.lineTo(-15,0);c.lineTo(-17,4);c.closePath();
    c.strokeStyle=INK;c.lineWidth=1.8;c.stroke();c.fillStyle='#b9d6e6';c.fill();c.beginPath();c.moveTo(-13,-.6);c.quadraticCurveTo(-3,-6,9.4,-1.4);c.quadraticCurveTo(-1,-1.6,-13,-.6);c.fillStyle='#2f5b86';c.fill();oval(c,7,-.6,.9,.9,INK);stroke(c,'#e2604f',1,4.4,-1.8,4.8,1.8);c.restore();
  }
  const table=()=>prop('table',64,48,32,46,c=>{
    stroke(c,INK,6,-18,-34,-22,0);stroke(c,INK,6,18,-34,22,0);stroke(c,'#8a4f30',3.4,-18,-34,-22,0);stroke(c,'#8a4f30',3.4,18,-34,22,0);stroke(c,'#5e3324',2.6,-20,-12,20,-12);
    poly(c,'#a7623a',INK,2.4,-28,-41,28,-41,30,-35,-30,-35);poly(c,'#e09a5e',null,0,-28,-41,28,-41,28.6,-39,-28.6,-39);
  });
  const board=()=>prop('board',60,18,30,14,c=>{
    poly(c,'#5a2f22',INK,2,-25,-10,25,-10,28,0,-28,0);poly(c,'#d9a566',null,0,-22.6,-8.8,-1.2,-8.8,-1.4,-1.6,-25,-1.6);poly(c,'#d9a566',null,0,1.2,-8.8,22.6,-8.8,25,-1.6,1.4,-1.6);
    for(let i=0;i<10;i++){const x=-22+i*4.7+(i>4?1.4:0);poly(c,i%2?'#7d2a2c':'#2b2340',null,0,x,-8.8,x+3,-8.8,x+1.4,-4.6)}
    for(const [x,y,k] of [[-19,-3,1],[-14,-3.2,1],[-9,-7.4,0],[6,-3,0],[11,-3,0],[16,-7.4,1],[20,-3,1]])oval(c,x,y,1.9,1.2,k?'#fff2d8':'#2a1a22',INK,.6);
  });
  const stool=()=>prop('stool',30,34,15,32,c=>{for(const x of [-9,9]){stroke(c,INK,5,x*.7,-26,x,0);stroke(c,'#9a5a34',2.8,x*.7,-26,x,0)}stroke(c,'#6b3a26',2,-8,-10,8,-10);poly(c,'#c8863f',INK,2,-12,-30,12,-30,11,-25,-11,-25);for(let i=0;i<5;i++)stroke(c,'#f0c27a',.9,-9+i*4,-29,-7+i*4,-26)});
  const glassTea=(c,x,y)=>{if(window.RainFolk?.keepsake?.(c,3,x-4.65,y-10.8,9.3,12))return;c.beginPath();c.moveTo(x-2.6,y-8);c.quadraticCurveTo(x-1,y-4.6,x-2.8,y);c.lineTo(x+2.8,y);c.quadraticCurveTo(x+1,y-4.6,x+2.6,y-8);c.closePath();c.strokeStyle=INK;c.lineWidth=1.5;c.stroke();c.fillStyle='#c22a1e';c.fill();stroke(c,'#ffd2a0',.8,x-2.3,y-7.7,x+2.3,y-7.7);stroke(c,'#ff9a6a',.7,x-1.2,y-6.4,x-.9,y-2);oval(c,x,y+.5,4.2,1.1,'#f6efe2',INK,.8)};
  const amp=()=>prop('amp',44,44,22,42,c=>{poly(c,'#2a2236',INK,2.6,-17,-36,17,-36,18,0,-18,0);poly(c,'#443659',null,0,-17,-36,17,-36,17,-32,-17,-32);oval(c,0,-16,11.5,11.5,'#161223','#ff6a4a',1.6);oval(c,0,-16,7,7,'#2d2340',SEA,.9);oval(c,0,-16,2.6,2.6,'#584a74');for(let i=0;i<4;i++)oval(c,-11+i*7.2,-31,1.3,1.3,i?GOLD:'#ff5a4e')});
  const bucket=()=>prop('bucket',28,30,14,24,c=>{stroke(c,INK,2.8,-9,-17,0,-29,9,-17);stroke(c,'#b9c6d6',1.2,-9,-17,0,-29,9,-17);poly(c,'#3f7fa6',INK,2.2,-10,-18,10,-18,7.6,0,-7.6,0);poly(c,'#86bdd8',null,0,-9,-17,-4,-17,-4,-1,-6.8,-1);oval(c,0,-18,10,2.6,'#1b3f5b',INK,1.6)});
  const projector=()=>prop('projector',44,60,22,56,c=>{for(const x of [-14,14,3]){stroke(c,INK,4.4,0,-30,x,0);stroke(c,x===3?'#5d6b86':'#8fa3c0',2.2,0,-30,x,0)}poly(c,'#27304a',INK,2.4,-11,-44,11,-44,9,-28,-9,-28);poly(c,'#4c5c84',null,0,-11,-44,11,-44,10.6,-40,-10.6,-40);oval(c,0,-45,8,3,'#0c2b44',SEA,1.5);oval(c,-5,-34,1.4,1.4,'#ff5a4e');oval(c,0,-34,1.4,1.4,GOLD);oval(c,5,-34,1.4,1.4,SEA)});
  const bead=()=>prop('bead',120,120,60,60,c=>{
    // An evil eye in blown light.
    const ring=(r,col,a=1)=>{c.globalAlpha=a;oval(c,0,0,r,r,col);c.globalAlpha=1};
    ring(44,'#0f49c8',.86);oval(c,0,0,44,44,null,'#8fe9ff',2.2);ring(29,'#e9fbff',.94);ring(19,'#49b9f5');ring(9.5,'#081430');oval(c,-18,-25,8,4.6,'#e2f8ff',null,0,-.7);oval(c,-3,-4,2.6,2,'#ffffff');
    c.globalCompositeOperation='destination-out';c.globalAlpha=.34;for(let y=-46;y<46;y+=3.4)c.fillRect(-50,y,100,1.1);
  });
  const crate=()=>prop('crate',44,34,22,32,c=>{poly(c,'#8a5a38',INK,2.4,-19,-29,19,-29,19,0,-19,0);for(let i=0;i<3;i++){poly(c,i%2?'#a9713f':'#b98048',null,0,-18,-28+i*9.6,18,-28+i*9.6,18,-20.4+i*9.6,-18,-20.4+i*9.6)}stroke(c,'#5c3a28',2.4,-14,-29,-14,0);stroke(c,'#5c3a28',2.4,14,-29,14,0)});
  function brolly(c,col,lit,open=1){
    if(open===1&&window.RainFolk?.keepsake?.(c,col==='#5f1b30'||col==='#7a5220'?6:5,-46,-76,92,85))return;
    // Shaft at the origin, canopy up the -y axis.
    stroke(c,INK,3.8,0,10,0,-58);stroke(c,'#aebbd2',1.7,0,10,0,-58);
    const w=43*open,y=-44;c.beginPath();c.moveTo(-w,y);c.quadraticCurveTo(-w*.86,y-32,0,y-34);c.quadraticCurveTo(w*.86,y-32,w,y);
    for(let i=0;i<4;i++){const x=w-(i+1)*w*.5;c.quadraticCurveTo(x+w*.25,y-7,x,y)}c.closePath();
    c.strokeStyle=INK;c.lineWidth=2.8;c.stroke();c.fillStyle=col;c.fill();
    c.beginPath();c.moveTo(0,y-34);c.quadraticCurveTo(-w*.5,y-24,-w*.5,y);c.quadraticCurveTo(-w*.25,y-7,0,y);c.closePath();c.fillStyle=lit;c.fill();
    c.beginPath();c.moveTo(0,y-34);c.quadraticCurveTo(w*.62,y-26,w*.5,y);c.quadraticCurveTo(w*.75,y-7,w,y);c.quadraticCurveTo(w*.86,y-32,0,y-34);c.globalAlpha=.32;c.fillStyle='#060a18';c.fill();c.globalAlpha=1;
    stroke(c,SEA,1.3,-w,y,-w*.86,y-32,0,y-34);stroke(c,INK,3,0,y-34,0,y-39);
  }

  /* ---------- the acts ---------- */
  const flip=(c,x,y,face,fn)=>{c.save();c.translate(x,y);c.scale(face,1);fn();c.restore()};
  function shade(c,x,y,w){c.globalAlpha=.42;oval(c,x,y,w,4.6,'#03081a');c.globalAlpha=1}
  function steam(c,x,y,t,n=2){for(let i=0;i<n;i++){const u=(t*.45+i/n)%1;c.globalAlpha=sin(PI*u)*.36;stroke(c,'#f2f6ff',1.4,x+sin(u*5+i)*2,y-u*20,x+3*sin(u*7+i),y-u*20-5,x+sin(u*6+i+1)*3,y-u*20-10)}c.globalAlpha=1}
  const ACT={
    simit(c,a,t){
      const f=a.fear,y=a.b.y+a.row,wave=a.greet;
      flip(c,a.x,y,a.face,()=>{
        shade(c,0,1,66);glow(c,0,-80,96,'#ff9b3d');
        const art=cartArt(),X=ease(art?-80:-68,-22,smooth((f-.4)*2.6)),reach=.5+.5*sin(t*1.7);
        c.save();c.translate(X,0);
        const P={hip:[0,-55],phase:a.phase,lean:.05+.06*wave,near:[22+reach*7+wave*6,-60-reach*8-wave*16],far:[17,-50],look:sin(t*.6),mouth:wave*(.5+.5*sin(t*9)),nod:.05*sin(t*1.3)};
        if(a.angry>0){P.near=[14,-106+6*sin(t*17)];P.angry=1;P.mouth=.8;P.nod=-.25;P.nearBend=-1}
        const Q=cower(cheerful(P,a,t),f,t);
        Q.hold=(c,side,h)=>{if(side==='near'&&f<.4&&a.angry<=0){stroke(c,INK,3.6,h[0],h[1],h[0]+13,h[1]-5);stroke(c,'#d5dde8',1.6,h[0],h[1],h[0]+13,h[1]-5);stroke2(c,h[0]+17,h[1]-6,5)}};
        const behind=f>.45;if(behind)person(c,'simitci',Q,t);c.restore();
        put(c,art||cart());if(!behind){c.save();c.translate(X,2);person(c,'simitci',Q,t);c.restore()}
        const fl=.8+.2*sin(t*11+a.phase)*sin(t*4.3);c.globalAlpha=.5*fl;glow(c,0,-92,52,'#ffd27a');c.globalAlpha=1;steam(c,14,-104,t);steam(c,-20,-104,t+.7);
      });
    },
    balik(c,a,t){
      const f=a.fear,y=a.b.y+a.row;
      flip(c,a.x,y,a.face,()=>{
        const art=stallArt();shade(c,0,1,80);if(!art)put(c,stallBack());for(const x of art?[]:[-34,0,34]){glow(c,x,-86+abs(x)*-.12,34,'#ffc55c');oval(c,x,-86-abs(x)*.12,3,3.6,'#fff3c4',INK,1)}
        const chop=max(0,sin(t*2.6)),P={hip:[0,-52],noLegs:1,low:14,phase:a.phase,lean:.06,near:[17,-52-chop*13],far:[21,-49],mouth:max(0,sin(t*3.1)*sin(t*.7)),look:sin(t*.5)};
        if(a.angry>0){P.near=[12,-104+7*sin(t*18)];P.far=[24,-88];P.angry=1;P.mouth=1;P.nearBend=-1;P.lean=.16}
        const Q=cower(cheerful(P,a,t),f,t);
        c.save();c.beginPath();c.rect(-90,-190,180,160);c.clip();c.translate(art?(window.RainFolk?.painted?-4:4):-10,art?(window.RainFolk?.painted?2:-7):0);if(art&&a.angry<=0&&f<.1)Q.near=[17,-60-chop*17];person(c,'balikci',Q,t);c.restore();
        if(art){put(c,art);return}
        put(c,stallFront());
        for(let i=0;i<a.fish;i++)fish(c,-46+i*15.4,-41+(i%2)*3,.92,-.5+(i%3)*.08+(i===3?.1*max(0,sin(t*7))*(sin(t*.8)>.8?1:0):0));
        c.globalAlpha=.6;for(let i=0;i<3;i++){const u=(t*.5+i*.33)%1;oval(c,-50+i*48,-24+u*22,.9,1.8,'#bfe8f5')}c.globalAlpha=1;
      });
    },
    cay(c,a,t){
      const S=stride(a),f=a.fear*(1-(a.run||0));
      flip(c,a.x,a.b.y+a.row,a.face,()=>{
        shade(c,0,1,24);
        const P={...S,phase:a.phase,sway:S.swing,keepNear:1,near:[20+a.greet*4,-70-a.greet*5+abs(S.swing)*2],far:[4-S.swing*15,-54],mouth:a.greet*.6*(sin(t*7)>0?1:0),nod:-.06*a.greet};
        const Q=cower(P,f,t);if(f>.02)Q.near=[ease(Q.near[0],27,f),ease(Q.near[1],-35,f)];
        Q.hold=(c,side,h)=>{if(side!=='near')return;
          c.save();c.translate(h[0],h[1]);c.rotate(a.tray);for(const x of [-15,0,15]){stroke(c,INK,2.4,0,0,x,26);stroke(c,GOLD,1.1,0,0,x,26)}oval(c,0,0,3.4,3.4,null,GOLD,1.6);
          oval(c,0,27.5,20,4.2,'#8a5426',INK,2.4);oval(c,0,26.6,19,3.4,'#e6ab54');oval(c,-3,26,12,1.6,'#ffe0a0');
          for(const x of [-13,-4.6,4.6,13])glassTea(c,x,27-(abs(x)<6?1.2:0));c.restore();a.tip=[h[0]-sin(a.tray)*27,h[1]+cos(a.tray)*27];if(f<.3)steam(c,h[0]+sin(a.tray)*-20,h[1]+16,t,2)};
        person(c,'cayci',Q,t);
      });
    },
    tavla(c,a,t){
      const f=smooth(a.fear*1.2),y=a.b.y+a.row,turn=(t*.42)%2,who=turn<1?0:1,u=turn%1,slam=u<.55?0:u<.68?smooth((u-.55)/.13):1-smooth((u-.72)/.2),lift=f;
      if(slam>.95&&!a.clack&&a.fear<.1){a.clack=1;say('tavla',a.x,a.b.y)}else if(slam<.4)a.clack=0;
      c.save();c.translate(a.x,y);shade(c,0,1,68);
      for(const i of [0,1]){
        c.save();c.scale(i?-1:1,1);c.translate(-46,0);put(c,stool(),-3,0);
        const act=who===i?1:0,think=act?smooth(u*3)*(1-slam):0,up=act*(u<.55?smooth((u-.2)*4)*15:0);
        const P={hip:[0,-33+lift*10],sit:1,phase:a.phase+i*2,lean:.1+.1*act*slam+lift*.12,feet:[[17,0],[8,0]],near:[30+act*6*slam,-49-up+act*slam*4],far:[24,-44],look:.4,nod:.12+.05*sin(t*1.1+i*2)-.2*think*(i?0:1),mouth:who!==i&&u>.72?.8:0,fright:lift};
        if(lift>.02){P.near=[ease(P.near[0],31,lift),ease(P.near[1],-88+sin(t*29+i)*.7,lift)];P.far=[ease(P.far[0],38,lift),ease(P.far[1],-87,lift)];if(lift>.5)P.nearBend=-1}
        const Q=cheerful(P,a,t);person(c,i?'amca':'dede',Q,t);c.restore();
      }
      const handoff=window.RainFolk?.painted?26:23;
      put(c,table());glassTea(c,-handoff,-41);glassTea(c,handoff,-41);steam(c,-handoff,-50,t,1);steam(c,handoff,-50,t+.5,1);
      c.save();c.translate(0,ease(-41,-91+sin(t*29)*.7,lift));c.rotate(lift*.05*sin(t*23));put(c,board());
      if(lift<.2&&slam<.1){const j=who?1:-1;for(const k of [0,1]){const w=min(1,u*2.4),x=j*(13-w*18)+k*6,yy=-5-abs(sin(w*7))*7*(1-w);c.save();c.translate(x,yy);c.rotate(w<1?t*14:.2+k);poly(c,'#fff6e4',INK,.9,-1.9,-1.9,1.9,-1.9,1.9,1.9,-1.9,1.9);oval(c,0,0,.6,.6,'#c42f35');c.restore()}}
      c.restore();c.restore();
    },
    saz(c,a,t){
      const f=smooth(a.fear*1.2),play=1-f,beat=t*5.2;
      flip(c,a.x,a.b.y+a.row,a.face,()=>{
        shade(c,8,1,50);glow(c,40,-22,38,'#ff6a4a');put(c,amp(),43,0);put(c,crate(),-4,0);
        const P={hip:[-2,-34+f*9],sit:1,phase:a.phase,lean:.08+.05*sin(beat*.5)*play+.3*f,feet:[[18,0,sin(beat)>0?-.22*play:0],[6,0]],near:[12+2*sin(beat*2)*play,-45+3.4*sin(beat*2)*play],far:[ease(34+7*sin(t*1.7),18,f),ease(-68-3*sin(t*1.7),-54,f)],nod:.1*sin(beat*.5)*play+.24*f,shut:play>.6&&sin(t*.5)>-.2,fright:f,mouth:play*max(0,sin(t*1.9))*.6};
        if(window.RainFolk?.painted){
          const slide=31+4.5*sin(t*1.7),angle=-.62-.35*f;
          P.far=[11+slide*cos(angle),-42+7*f+slide*sin(angle)];
          P.grip=a.cheer<=0
        }
        P.hold=(c,side)=>{if(side!=='near')return;
          if(window.RainFolk?.painted){
            c.save();c.translate(11,-42+f*7);c.rotate(PI/2-.62-.35*f);
            window.RainFolk.keepsake(c,4,-12,-58,24,75);c.restore();return
          }
          // Bağlama: long neck, deep mulberry bowl, one circuit too many.
          c.save();c.translate(11,-42+f*7);c.rotate(-.62-.35*f);stroke(c,INK,6.4,6,0,50,0);stroke(c,'#8a4c2c',3.8,6,0,50,0);for(let i=0;i<8;i++)stroke(c,'#f0c27a',.8,14+i*4.4,-1.9,14+i*4.4,1.9);
          poly(c,'#5b2c22',INK,1.8,49,-3,58,-4.6,59,2.4,50,2.6);for(let i=0;i<3;i++)oval(c,51.5+i*2.8,-4.6,1,1.5,GOLD,INK,.6);
          c.beginPath();c.moveTo(12,0);c.quadraticCurveTo(4,-11.6,-8,-10.4);c.quadraticCurveTo(-17,-8,-17,0);c.quadraticCurveTo(-17,8,-8,10.4);c.quadraticCurveTo(4,11.6,12,0);c.closePath();c.strokeStyle=INK;c.lineWidth=2.6;c.stroke();c.fillStyle='#c77a3c';c.fill();oval(c,-6,-3,8,4.6,'#f0b066');oval(c,-2,0,2.4,2.4,'#2a1420',SEA,.9);stroke(c,'#fff0c8',.7,-13,-.8,50,-.8);stroke(c,'#fff0c8',.7,-13,.9,50,.9);c.restore()};
        person(c,'saz',cheerful(P,a,t),t);
        if(play>.6&&!reduced)for(let i=0;i<3;i++){const v=(t*.34+i/3)%1,x=46+v*34+7*sin(v*7+i),y=-44-v*78;c.globalAlpha=sin(PI*v)*.95;const col=i%2?SEA:'#ffcf7a';oval(c,x,y,3.1,2.4,col,INK,1,-.4);stroke(c,col,1.4,x+2.6,y-1,x+2.6,y-12);if(i===1)stroke(c,col,1.8,x+2.6,y-12,x+7,y-10)}
        c.globalAlpha=1;
        poly(c,'#2b2440',INK,2,60,-6,86,-6,82,0,64,0);oval(c,73,-6,13,2.6,'#171226',INK,1.2);for(let i=0;i<4;i++)oval(c,67+i*3.8,-6.4,1.9,1,GOLD);
      });
    },
    nazar(c,a,t){
      const y=a.b.y+a.row,f=a.fear,gl=f>.3&&sin(t*37)>.2,by=-128+3*sin(t*1.3),turn=reduced?1:cos(t*.9);
      c.save();c.translate(a.x,y);shade(c,0,1,20);
      c.globalCompositeOperation='lighter';c.globalAlpha=.24+.05*sin(t*9);poly(c,f>.5?'#d2503f':'#2f8bd8',null,0,-7,-46,7,-46,40,by+16,-40,by+16);c.globalCompositeOperation='source-over';c.globalAlpha=1;
      put(c,projector());glow(c,0,by,92,f>.5?'#ff5a4e':'#3f9bff');
      c.save();c.translate(gl?5*sin(t*61):0,by);c.transform(max(.08,abs(turn)),0,0,1,0,0);c.globalAlpha=(gl?.4:.72)-.08*sin(t*13);put(c,bead());c.restore();c.globalAlpha=1;
      if(!reduced)for(let i=0;i<7;i++){const w=t*.8+i*.9,x=cos(w)*56,yy=by+sin(w)*14;c.globalAlpha=.55+.4*sin(w);oval(c,x,yy,1.7,1.7,i%2?SEA:'#dff6ff')}
      c.globalAlpha=1;
      // The patch of light every cat on the block has sworn to catch.
      const l=spotOf(a);
      if(l){const X=l.x-a.x,Y=6;c.globalCompositeOperation='lighter';c.globalAlpha=.16;poly(c,'#59c8ff',null,0,-3,-44,3,-44,X+18,Y,X-18,Y);c.globalAlpha=.75;oval(c,X,Y,19,4.4,'#2a7fae');oval(c,X,Y,11,2.6,'#8fe9ff');oval(c,X,Y,4.4,1.3,'#ffffff');c.globalCompositeOperation='source-over';c.globalAlpha=1}
      c.restore();
    },
    yem(c,a,t){
      const u=(t*.5)%1,toss=u<.3?smooth(u/.3):1-smooth((u-.3)/.35);
      flip(c,a.x,a.b.y+a.row,a.face,()=>{
        shade(c,0,1,26);
        const P={hip:[0,-54],phase:a.phase,lean:.07+.06*toss,near:[ease(9,31,toss),ease(-55,-66,toss)],far:[13,-52],nod:.1,mouth:sin(t*2)>.6?.4:0,wind:.3+.2*sin(t)};
        const Q=cower(cheerful(P,a,t),a.fear,t);
        Q.hold=(c,side,h)=>{if(side!=='far'||a.fear>.4)return;poly(c,'#b3a48c',INK,2,h[0]-7,h[1]-3,h[0]+7,h[1]-3,h[0]+6,h[1]+10,h[0]-6,h[1]+10);poly(c,'#d9a23c',null,0,h[0]-6,h[1]-4.4,h[0]+6,h[1]-4.4,h[0]+5.4,h[1]-1,h[0]-5.4,h[1]-1)};
        person(c,'teyze',Q,t);
        if(u>.18&&u<.62&&a.fear<.3){const v=(u-.18)/.44;for(let i=0;i<9;i++){const k=v*(1+i*.05);c.globalAlpha=1-v*.4;oval(c,33+k*(30+i*7),-68+k*k*70-(i%4)*5*(1-k),1.2,1,'#ffd98a')}c.globalAlpha=1}
      });
    },
    walk(c,a,t){
      const dry=ROOFED.has(tag),S=stride(a),fear=a.fear*(1-(a.run||0)),face=a.pace===2||fear<.3?a.face:(a.from<a.x?-1:1),side=(a.pairSide||face)*face,cols=[['#5f1b30','#9c3540'],['#16414f','#2b7480'],['#33254f','#5d4288'],['#7a5220','#b08038'],['#1a2540','#35497a']][a.look];
      flip(c,a.x,a.b.y+a.row,face,()=>{
        shade(c,a.pair?-10*side:0,1,a.pair?40:26);
        if(a.pair){const o={...a,step:a.step/.95+.7},T=stride(o,-53);c.save();c.translate(-25*side,-1);c.scale(.95,.95);person(c,'w'+(a.look+2)%5,cower({...T,phase:a.phase+2,sway:T.swing,near:[5+T.swing*12,-50],far:[17,-60],nod:-.06},fear,t),t);c.restore()}
        const P={...S,phase:a.phase,sway:S.swing,near:[4+S.swing*14,-49],far:dry?[15,-52]:[13,-82],wind:.3+(a.run||0),keepFar:1,nod:.03*sin(t)};
        const Q=cower(P,fear,t);if(fear>.02)Q.far=[ease(Q.far[0],20,fear),ease(Q.far[1],-34,fear)];
        Q.hold=(c,side,h)=>{if(side!=='far')return;c.save();c.translate(h[0],h[1]);if(dry&&window.RainFolk?.painted){c.rotate(.07*S.swing);window.RainFolk.keepsake(c,7,-3,-10,17,16)}else if(dry){c.rotate(2.9+.12*S.swing);c.translate(0,-8);brolly(c,cols[0],cols[1],.15)}else{c.rotate((window.RainFolk?.painted?-.26:-.1)+.05*sin(t*1.7)-.32*(a.run||0)+1.35*fear);if(!window.RainFolk?.painted)c.translate(-6*(1-fear),-3);brolly(c,cols[0],cols[1])}c.restore()};
        if(fear>.5){const hold=Q.hold,h=Q.far;Q.hold=null;person(c,'w'+a.look,Q,t);hold(c,'far',h)}else person(c,'w'+a.look,Q,t);
      });
    },
    olta(c,a,t){
      const f=smooth(a.fear*1.1),T=(t+a.phase*3)%13,bite=T>8.4&&T<9.4?1:0,pull=T>9.2&&T<11.2?smooth((T-9.2)/1.9):0,has=T>9.2&&T<11.3&&f<.3;
      flip(c,a.x,a.b.y+a.row+4,1,()=>{
        shade(c,0,1,24);put(c,bucket(),-34,0);if(T>11.2||T<4){c.save();c.translate(-34,-17);c.rotate(.3*sin(t*13)*(T>11.2?1:.1));fish(c,0,-6,.8,-1.4);c.restore();put(c,bucket(),-34,2)}
        const bend=.12*sin(t*1.4)+bite*(.35+.2*sin(t*31))+pull*(1-pull)*2,P={hip:[0,-55],phase:a.phase,lean:.02-.13*(bite+4*pull*(1-pull)),near:[14,-57+bite*3],far:[24,-66-pull*5],fright:bite*.5,feet:[[11,0],[-8,0]],nod:.08-.1*bite};
        const Q=cower(cheerful(P,a,t),f,t);a.line=null;
        if(f<.5&&a.cheer<=0){
          Q.hold=(c,side,h)=>{if(side!=='near')return;const x=h[0],y=h[1],ex=92-bend*9,ey=-128+bend*34;
            // Lacquered rod. Each ferrule follows the bend towards the float.
            const cx=x+40+4*bend,cy=y-38-6*bend,rootX=x-10,rootY=y+8;
            stroke(c,'#100f1f',4.4,rootX,rootY,x+10,y-9);
            stroke(c,'#8a4732',2.7,rootX,rootY,x+10,y-9);
            stroke(c,'#fad68b',.7,rootX-.4,rootY-.5,x+8,y-8);
            for(let i=0,ax=x,ay=y;i<7;i++){
              const u=(i+1)/7,v=1-u,px=v*v*x+2*v*u*cx+u*u*ex,py=v*v*y+2*v*u*cy+u*u*ey;
              const wide=3.7-2.32*u;
              stroke(c,INK,wide,ax,ay,px,py);stroke(c,'#bb7740',wide*.61,ax,ay,px,py);
              stroke(c,'#ffe8ae',wide*.19,ax-.35,ay-.4,px-.25,py-.3);
              if(i%2===0)oval(c,px,py,wide*.83,wide*.53,'#dcad64',INK,.62,.79);
              ax=px;ay=py
            }
            oval(c,x+5,y-1,4.4,4.4,'#27364b',INK,1.1);
            oval(c,x+5,y-1,3.3,3.3,'#537b8b','#d7a96e',.95);
            oval(c,x+5,y-1,1.5,1.5,'#1f1631',GOLD,.5);
            stroke(c,'#e7b989',.86,x+5,y-1,x+7+2*sin(t*5),y+1.8);
            const by=has?ease(150,-60,pull):150+3*sin(t*2);const bx=has?ease(104,40,smooth(pull*1.2-.2)):104;
            a.line=[ex,ey,bx,by,has]};
        }
        person(c,'olta',Q,t);
        if(f>.4){c.save();c.translate(Q.hip[0]+18,Q.hip[1]-47-(1-f)*30);c.rotate(PI+.2+.06*sin(t*27));put(c,bucket(),0,8);c.restore()}
      });
    }
  };
  /* The aunt keeps to a window that is already painted on the house front:
     a shape against her own lamp, a lace curtain, a basket on a rope. */
  ACT.cumba=(c,a,t)=>{
    const {wx,wy,ww,wh}=a,f=smooth(a.fear*1.5),near=smooth((a.greet||0)*1.2)*(1-f);
    const lamp=1-.45*f;
    c.save();c.beginPath();c.rect(wx,wy,ww,wh);c.clip();
    c.globalAlpha=.5*lamp;glow(c,wx+ww*.5,wy+wh*.45,ww*.9,'#ffce7a');c.globalAlpha=1;
    c.save();c.translate(wx+ww*(.5-.05*a.face)+2*sin(t*.4),wy+(116-7*near+30*f)*.98);c.scale(a.face*.84,.84);
    person(c,'teyze',{hip:[-4,-60],noLegs:!window.RainFolk?.painted,sit:1,greeting:a.cheer>0,lean:.08+.1*near,near:a.cheer>0?[16+3*sin(t*7),-106-3*sin(t*12)]:[17+2*sin(t*6)*near,-94-near*(8+4*sin(t*6))],nearBend:a.cheer>0?-1:1,far:[18,-88],phase:a.phase,nod:.05*sin(t*1.7),mouth:near*max(0,sin(t*9))*.7,look:sin(t*.6)},t);c.restore();
    // Backlit: the lamp is behind her, the street only finds the edge.
    c.globalAlpha=.42+.16*(1-near);c.fillStyle='#4a1c26';c.fillRect(wx,wy,ww,wh);c.globalAlpha=1;
    // Lace, parted by a finger, then by curiosity; snatched shut at steel.
    const open=ease(.24+.42*near,.05+.05*max(0,sin(t*2.1)),f);
    for(const k of [-1,1]){
      const X=wx+(k<0?0:ww),w=ww*(.5-(k===a.face?open*.62:open*.28))+1,wave=1.4*sin(t*1.2+k);
      c.beginPath();c.moveTo(X,wy);c.lineTo(X-k*w,wy);c.quadraticCurveTo(X-k*(w+wave),wy+wh*.5,X-k*(w-open*7),wy+wh);c.lineTo(X,wy+wh);c.closePath();
      c.globalAlpha=.72;c.fillStyle='#c98a5c';c.fill();c.globalAlpha=.5;
      for(let i=1;i<5;i++)stroke(c,i%2?'#7c3b34':'#ffd9a0',1.2,X-k*w*i/5,wy,X-k*(w*i/5+wave*.4),wy+wh);
      c.globalAlpha=1;
    }
    c.restore();
    // Glazing bars go back on top.
    for(const x of a.bars[0])stroke(c,'#2a1420',a.bars[2],wx+x*ww,wy,wx+x*ww,wy+wh);
    for(const y of a.bars[1])stroke(c,'#2a1420',a.bars[2]*.8,wx,wy+y*wh,wx+ww,wy+y*wh);
    // Bread goes up by basket, gossip comes down; a parcel tag blinks on it.
    const X=wx+(a.face>0?ww+9:-9),Y=wy+wh+4,drop=34+14*sin(t*.35+a.phase),sw=sin(t*1.5+a.phase)*3;
    stroke(c,'#1c1626',2.2,X-a.face*9,Y,X,Y);stroke(c,'#8d7a62',1,X,Y,X+sw*.4,Y+drop*.5,X+sw,Y+drop);
    c.save();c.translate(X+sw,Y+drop);c.rotate(sw*.02);if(window.RainFolk?.furniture?.(c,6,-10,-1,20,21)){c.restore();return}poly(c,'#a8743f',INK,1,-3,2,-7,-7,-5,-8,1,2);poly(c,'#6d4527',INK,2,-8,2,8,2,6,12,-6,12);stroke(c,'#a9784a',1,-7,5,7,5);stroke(c,'#47291c',1,-6.6,8.6,6.6,8.6);if(sin(t*4)>0)oval(c,4.4,4,1,1,SEA);c.restore();
  };
  // Where the murals have a window at arm's reach: sheet x, y, w, h, bars.
  const PANES={timber:[500,72.5,87,43,56,[[.5],[.37,.73],2.2]],tiles:[520,92,221,61,88,[[.21,.5,.79],[.34,.68],3]]};
  function paneOf(b,want){
    const g=window.RainGround,name=g?.skin?.(street,b),q=PANES[name],k=g?.decks?.S?.[name];
    if(!q||!k||k.w!==q[0]||!k.mural)return null;
    const n=max(1,Math.round(b.w/k.w)),mw=b.w/n,i=floor(want*n)%n,seed=floor(abs(b.x)*.37),flip=(i+seed)%2,z=mw/k.w;
    return {wx:b.x+i*mw+(flip?mw-(q[1]+q[3])*z:q[1]*z),wy:b.y-k.up+q[2],ww:q[3]*z,wh:q[4],bars:q[5]};
  }
  /* ---------- light that the night glaze must not dull ---------- */
  const led=(c,w,x,y,...p)=>{const g=c.globalAlpha;c.globalAlpha=g*.28;stroke(c,tone[1],w*4.6,x,y,...p);c.globalAlpha=g;stroke(c,tone[1],w,x,y,...p);c.globalAlpha=g*.8;stroke(c,'#ffffff',w*.35,x,y,...p);c.globalAlpha=g};
  // A small street hologram: cone, shivering icon, scan gaps.
  function holo(c,x,y,r,t,paint){
    const k=sin(t*23)>.94?.35:1;c.save();c.translate(x,y);c.globalCompositeOperation='lighter';
    c.globalAlpha=.13*k;poly(c,tone[1],null,0,-3,r*1.5,3,r*1.5,r,0,-r,0);c.globalAlpha=.55*k;glow(c,0,0,r*1.5,tone[1]);
    c.globalAlpha=.85*k;c.beginPath();for(let i=-3;i<3;i++)c.rect(-r*1.4,i*r*.36+(t*7)%(r*.36),r*2.8,r*.27);c.clip();paint(cos(t*1.3));c.restore();
  }
  const warm=(c,x,y,r,a)=>{c.globalCompositeOperation='lighter';c.globalAlpha=a;glow(c,x,y,r,'#ff9d45');c.globalAlpha=1;c.globalCompositeOperation='source-over'};
  const LIT={
    simit(c,a,t){flip(c,a.x,a.b.y+a.row,a.face,()=>{if(cartArt()){warm(c,-1,-101,26,.5+.06*sin(t*7));warm(c,30,-98,22,.45);warm(c,6,-80,50,.28);led(c,.8,-13,-51,57,-57)}else{warm(c,0,-82,62,.5+.06*sin(t*7));led(c,1.2,-46,-57,46,-57);led(c,.9,-52,-125,52,-125)}holo(c,0,-156,15,t,k=>{for(const w of [4.6,1.6]){c.beginPath();c.ellipse(0,0,max(1.5,11*abs(k)),11,0,0,2*PI);c.strokeStyle=w>3?'#ff9d4a':'#ffe6b8';c.lineWidth=w;c.stroke()}})})},
    balik(c,a,t){flip(c,a.x,a.b.y+a.row,a.face,()=>{if(stallArt()){for(const [x,y] of [[-12,-109],[15,-108],[37,-107],[57,-106]])warm(c,x,y,26,.4+.03*sin(t*6+x));led(c,.8,-20,-41,72,-60)}else{for(const x of [-34,0,34]){warm(c,x,-84,40,.42);oval(c,x,-86-abs(x)*.12,2.6,3.2,'#fff3c4')}led(c,1.1,-70,-31,70,-31)}holo(c,44,-150,14,t,k=>{const w=k<0?-1:1;c.scale(w,1);stroke(c,tone[1],2,-9,0,0,-9,11,0);stroke(c,tone[1],2,-9,0,0,9,11,0);stroke(c,tone[1],2,-9,0,-15,-5,-15,5,-9,0);oval(c,5,-1,1.2,1.2,'#ffffff')})})},
    cay(c,a,t){
      if(!a.tip||a.fear>.4)return;const [x,y]=a.tip;
      flip(c,a.x,a.b.y+a.row,a.face,()=>{c.globalAlpha=.9;c.beginPath();c.ellipse(x,y,19.5,3.8,a.tray,0,2*PI);c.strokeStyle=tone[1];c.lineWidth=1;c.stroke();c.globalAlpha=1;
        holo(c,x,y-26,9,t,()=>{stroke(c,tone[1],1.5,-4,-7,-1.6,-2,-4.4,6);stroke(c,tone[1],1.5,4,-7,1.6,-2,4.4,6);stroke(c,'#ff8a6a',1.6,-2.6,-2,2.6,-2);stroke(c,tone[1],1.5,-7,7.5,7,7.5)})});
    },
    tavla(c,a,t){const f=smooth(a.fear*1.2);c.save();c.translate(a.x,a.b.y+a.row+ease(-41,-91,f));c.rotate(f*.05*sin(t*23));led(c,.9,-28,.4,28,.4);led(c,.6,0,-9,0,-1);c.restore();led(c,.9,a.x-28,a.b.y+a.row-35,a.x+28,a.b.y+a.row-35)},
    saz(c,a,t){
      const f=smooth(a.fear*1.2),play=1-f;
      flip(c,a.x,a.b.y+a.row,a.face,()=>{c.save();c.translate(11,-42+f*7);c.rotate(-.62-.35*f);const q=play*1.3*sin(t*61);for(const k of [-1,0,1]){c.globalAlpha=.9;stroke(c,k?tone[1]:'#fff3d0',.9,-13,k*1.1,16,k*1.1+q,50,k*1.1)}c.globalAlpha=.3;stroke(c,tone[1],5,-13,0,50,0);c.globalAlpha=1;for(let i=0;i<4;i++)oval(c,18+i*8,0,.9,.9,'#ffffff');c.restore();c.globalAlpha=.5+.4*play*abs(sin(t*5.2));c.beginPath();c.ellipse(43,-16,11,11,0,0,2*PI);c.strokeStyle=tone[1];c.lineWidth=1.4;c.stroke();c.globalAlpha=1});
    },
    walk(c,a,t){},
    olta(c,a,t){
      const q=a.line;if(!q||a.fear>.45)return;const [ex,ey,bx,by,has]=q;
      c.save();c.translate(a.x,a.b.y+a.row+4);c.globalAlpha=.6;stroke(c,'#b9d8ea',.9,ex,ey,(ex+bx)/2+4,(ey+by)/2,bx,by);c.globalAlpha=1;oval(c,ex,ey,1.4,1.4,tone[1]);
      if(has){fish(c,bx,by+9,1.15,-1.45+.4*sin(t*22));for(let i=0;i<4;i++)oval(c,bx-4+i*3,by+20+((t*60+i*13)%34),1,2,'#bfeaff')}else{glow(c,bx,by,13,tone[1]);oval(c,bx,by,2.6,3.6,'#b3383c',INK,1.2);oval(c,bx,by-2,1.8,1.4,'#ffffff')}
      c.restore();
    }
  };
  function spotOf(a){
    if(a.fear>.3||reduced)return null;
    const w=a.t*.62,x=a.x+(sin(w)*.72+sin(w*2.3+1)*.28)*150;
    return {x:clamp(x,a.b.x+30,a.b.x+a.b.w-30),y:a.b.y,b:a.b};
  }

  /* ---------- birds ---------- */
  function drawGull(c,g){
    const air=g.mode==='air',t=g.t,pr=g.act==='preen',call=g.act==='call';
    c.save();c.translate(g.x,g.y);c.scale(g.face*.68,.68);c.lineJoin=c.lineCap='round';
    if(!air){
      const bob=g.act==='walk'?abs(sin(t*11)):0,s=sin(t*11)*4*(g.act==='walk'?1:0);
      c.globalAlpha=.4;oval(c,0,3,17,3,'#03081a');c.globalAlpha=1;
      stroke(c,INK,3.4,-1,-9,-1+s,2);stroke(c,INK,3.4,4,-9,4-s,2);stroke(c,'#b87a35',1.6,-1,-9,-1+s,2,3+s,2);stroke(c,'#b87a35',1.6,4,-9,4-s,2,8-s,2);
      c.translate(0,-bob*1.2);
      // Tail and folded wing tips, breast, grey mantle.
      poly(c,'#1b2134',INK,2,-12,-17,-28,-13,-13,-11);
      c.beginPath();c.moveTo(-18,-14);c.quadraticCurveTo(-6,-26,7,-23);c.quadraticCurveTo(15,-20,12,-13);c.quadraticCurveTo(5,-5,-6,-8);c.closePath();c.strokeStyle=INK;c.lineWidth=2.6;c.stroke();c.fillStyle='#bcc6d8';c.fill();
      c.beginPath();c.moveTo(-22,-13);c.quadraticCurveTo(-6,-24,5,-21);c.quadraticCurveTo(4,-12,-8,-12);c.closePath();c.fillStyle='#66758f';c.fill();stroke(c,'#a9b8d0',1.1,-14,-16.4,-5,-20.6,3,-20);for(let i=0;i<4;i++)stroke(c,'#46536e',.9,-15+i*4.6,-13.4-i*.5,-12+i*4.6,-15.6-i*.7,-9+i*4.6,-13.6-i*.5);c.globalAlpha=.4;poly(c,'#3a4663',null,0,-10,-10,4,-11.6,11,-14,6,-8,-5,-7.6);c.globalAlpha=1;if(g.ring)oval(c,-1+s*.6,-3,1.7,1.2,tone[1]);
      const hx=pr?2:13+(call?2:0),hy=pr?-24:-31-(call?2:0)+bob;
      stroke(c,INK,10.6,8,-19,hx,hy);stroke(c,'#bcc6d8',8,8,-19,hx,hy);
      c.save();c.translate(hx,hy);c.rotate(pr?2.4+.2*sin(t*13):call?-.55:.08*sin(t*1.4));gullHead(c,call?max(0,sin(t*16)):0,g);c.restore();
      if(g.land>0){const w=g.land;for(const k of [1,-1]){c.globalAlpha=w;poly(c,k>0?'#66758f':'#4c5a76',INK,2,-4,-20,-10+k*4,-20-26*w,-24+k*5,-24-34*w,-14,-16)}c.globalAlpha=1}
    }else{
      const flap=sin(g.wing),tilt=clamp((g.slope||0)/520,-.5,.55);c.rotate(tilt);
      const wing=(k,far)=>{const y=-flap*24*k,y2=-flap*36*k+7;c.beginPath();c.moveTo(7,-4);c.quadraticCurveTo(6,y-3,-2+far*5,y-5);c.quadraticCurveTo(-14+far*4,y2-6,-27+far*3,y2);c.quadraticCurveTo(-15,y+6,-9,1);c.closePath();c.strokeStyle=INK;c.lineWidth=2.2;c.stroke();c.fillStyle=far?'#8b99b2':'#66758f';c.fill();
        c.beginPath();c.moveTo(-16+far*4,ease(y,y2,.62)-1.4);c.lineTo(-27+far*3,y2);c.lineTo(-15,ease(y,y2,.5)+4);c.closePath();c.fillStyle='#1b2134';c.fill()};
      wing(.86,1);
      poly(c,'#bcc6d8',INK,2,-12,-4,-24,-6,-25,3,-12,2);
      c.beginPath();c.moveTo(-15,-1);c.quadraticCurveTo(-3,-9,11,-6);c.quadraticCurveTo(17,-2,11,2);c.quadraticCurveTo(-2,8,-15,-1);c.closePath();c.strokeStyle=INK;c.lineWidth=2.4;c.stroke();c.fillStyle='#bcc6d8';c.fill();
      c.save();c.translate(14,-4);gullHead(c,0,g);c.restore();wing(1,0);
    }
    c.restore();
  }
  function gullHead(c,open,g){
    oval(c,0,0,6,5.4,'#ccd4e2',INK,2.2);poly(c,'#c98a34',INK,1.5,4.6,-2-open*1.4,15,.4-open*4,13.6,2-open*3,4.8,1.2);if(open>.1)poly(c,'#e8963a',INK,1.2,4.6,1,13,3+open*4,5,3.4);
    oval(c,11.6,1.4-open*3,1.3,1,'#e2402f');oval(c,2,-1.4,1.25,1.25,'#15182a');oval(c,2.4,-1.8,.4,.4,'#fff');if(g.simit&&g.mode==='air')stroke2(c,14,8,5.4);
  }
  const PIGEON=[['#4f5d7b','#7484a4','#28324c'],['#414a64','#66738f','#202740'],['#75645f','#a08c84','#41353a']];
  // A delayed takeoff stays in its row. An interrupted descent keeps its wings.
  const flying=q=>q.air&&(q.u>0||q.y<0);
  // The wrist leads the primaries. Fold into a flare before the feet touch
  // the coping so the last downstroke doesn't cut through the roof.
  function skyWing(c,phase,brake,lift,lit,mid,dark,far){
    const beat=sin(phase),lead=sin(phase-.61),span=far?.81:1;
    const wrist=1.3+beat*1.7+(far?3:-1)-brake,up=-2.2-8.3*beat*lift;
    const tip=wrist-(far?7.9:11.4)-3.3*cos(phase-.1)+brake*3;
    const y=up-9.4*lead*lift-1.9*brake;
    const fold=(1.1+3.6*abs(lead))*(beat>0?1:.83);
    c.save();c.translate(1,-3.8);c.scale(span,span);
    c.beginPath();c.moveTo(3.4,1.1);
    c.quadraticCurveTo(5.2,up*.48,wrist,up);
    c.quadraticCurveTo(wrist-2,up-2.1,tip,y);
    c.lineTo(tip+1.9,y+fold*.79);c.lineTo(tip-.25,y+fold*.61);
    c.lineTo(tip+2.5,y+fold*1.08);c.lineTo(tip+1.2,y+fold);
    c.quadraticCurveTo(wrist-5.5,up+4,-5.5,1.25);c.closePath();
    c.strokeStyle=INK;c.lineWidth=1.45;c.stroke();c.fillStyle=far?mid:lit;c.fill();
    if(!far){
      // Two dark wing bars stay on the folded portion even on the upstroke.
      stroke(c,dark,1.35,wrist-1,up+.4,wrist-3,up+1,wrist-4.8,up+3.6);
      stroke(c,dark,1,wrist-3.8,up+.23,wrist-5.7,up+.75,wrist-7,up+2.55);
      stroke(c,'#d2e5f1',.88,3,-.25,4,up*.54,wrist,up+.3);
      stroke(c,'#b1bed6',.75,wrist-.5,up+.25,tip+1.4,y+.85);
    }
    c.restore();
  }
  function pigeonFlight(c,q,mid,lit,dark){
    const phase=q.t*34+q.phase;
    const approach=q.air===2?clamp(q.u/(q.span||1.7),0,1):0;
    const brake=smooth((approach-.66)/.34);
    const taken=smooth((q.u||0)*5);
    const lift=q.air===1&&q.y>=-10?.38+.62*taken:1-.76*brake;
    const flight=q.air===1?-.24*(1-smooth(q.u||0)):.085-.38*brake;
    c.translate(0,-.64*sin(phase)-3.7*brake);c.rotate(flight);
    skyWing(c,phase+.28,brake,lift,lit,mid,dark,true);
    if(brake>.3){
      const down=(brake-.3)*8;
      stroke(c,'#da8b70',1.12,1,1,1,down,4,down);stroke(c,'#b57668',1,-1,0,-2,down-1,1,down);
    }
    poly(c,dark,INK,1.25,-5,-4,-15,-2-brake*2,-14,1+brake*2,-4,.65);
    stroke(c,lit,1,-12,-1.4,-6,-2.7);
    c.beginPath();c.moveTo(-11,-1.6);c.quadraticCurveTo(-2,-6.1,8,-5);c.quadraticCurveTo(12,0,6,1.7);c.quadraticCurveTo(-3,3.3,-11,-1.6);c.closePath();c.strokeStyle=INK;c.lineWidth=1.65;c.stroke();c.fillStyle=mid;c.fill();
    oval(c,7,-2.6,3.15,3.55,'#356572',null);
    oval(c,9.9,-4.65,3.35,3.1,dark,INK,1.25);poly(c,'#e2ab77',INK,.7,12,-5.1,16,-3.35,12.4,-3.4);
    oval(c,11,-5.05,.89,.89,'#ffca8e');stroke(c,'#6cabb0',1,5.7,-.9,6.9,-1.2,8,-2);
    skyWing(c,phase,brake,lift,lit,mid,dark,false);
  }

  function drawPigeon(c,q){
    const [mid,lit,dark]=PIGEON[q.tint];
    c.save();c.translate(q.x,q.gy);c.scale(q.face*1.05,1.05);c.lineJoin=c.lineCap='round';
    if(flying(q)){
      pigeonFlight(c,q,mid,lit,dark);
    }else{
      const p=q.peck,bob=abs(q.goal-q.x)>2?sin(q.step||0)*1.8:0;
      c.globalAlpha=.36;oval(c,0,.6,9,1.7,'#03081a');c.globalAlpha=1;stroke(c,'#e2706a',1.3,-1,-4,-1+bob,0);stroke(c,'#e2706a',1.3,2,-4,2-bob,0);
      c.save();c.translate(0,-4);c.rotate(p*.42);
      c.beginPath();c.moveTo(-15,-1);c.quadraticCurveTo(-7,-9.4,4,-9);c.quadraticCurveTo(9.4,-6,6,-1);c.quadraticCurveTo(0,3.4,-7,.6);c.closePath();c.strokeStyle=INK;c.lineWidth=1.9;c.stroke();c.fillStyle=mid;c.fill();
      c.beginPath();c.moveTo(-14,-1.4);c.quadraticCurveTo(-5,-8,2,-6.6);c.quadraticCurveTo(0,-1,-7,-.4);c.closePath();c.fillStyle=lit;c.fill();stroke(c,dark,1.3,-9,-3.4,-6,-1.4);stroke(c,dark,1.3,-5.6,-5,-2.8,-1.8);
      const hx=ease(8.4+bob*.8,11.4,p),hy=ease(-13.4,-1.6,p);stroke(c,INK,6.6,5,-6,hx,hy);stroke(c,'#3f8a78',4.6,5,-6,hx,hy);stroke(c,'#8a62a8',2,4.6,-5,(5+hx)/2,(hy-6)/2+.6);
      oval(c,hx,hy-.6,3,2.8,dark,INK,1.2);poly(c,'#f0b48a',INK,.7,hx+2.4,hy-1.4,hx+6.2,hy+p*2.4,hx+2.4,hy+.8);oval(c,hx+.7,hy-1.2,.85,.85,'#ff8a3a');c.restore();
    }
    c.restore();
  }

  /* ---------- frame ---------- */
  // Each act is laid on its own small sheet, then glazed with the same night
  // wash and dry-brush grain as the painted houses around it.
  const glazes=new Map();let sheetOf=new WeakMap();
  function wash(kind){
    const key=tag+kind;let a=glazes.get(key);if(a)return a;
    if(glazes.size>8)glazes.clear();
    const W=kind==='act'?300:kind==='fur'?170:120,H=kind==='act'?220:kind==='fur'?130:100;
    a=document.createElement('canvas');a.width=W*2;a.height=H*2;const g=a.getContext('2d',window.RainPaintOptions);g.scale(2,2);
    const act=kind==='act';g.globalAlpha=act?.05:.08;g.fillStyle=tone[0];g.fillRect(0,0,W,H);g.globalAlpha=1;
    const v=g.createLinearGradient(0,H*(act?.3:.42),0,H*.9);v.addColorStop(0,tone[0]+'00');v.addColorStop(1,tone[0]+(act?'48':'78'));g.fillStyle=v;g.fillRect(0,0,W,H);
    let r=77123+tag*7;const n=()=>{r=(r*1664525+1013904223)>>>0;return r/4294967296};g.lineCap='round';
    if(act)for(let i=0;i<5200;i++){
      const x=n()*W,y=n()*H,l=1+n()*3.6,dark=n()<.6;g.strokeStyle=dark?'#050818':'#ffe2bc';g.globalAlpha=dark?.07+n()*.17:.04+n()*.12;g.lineWidth=.35+n()*.8;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+l*.55,y+l);g.stroke();
    }
    // Hair by hair, or feather by feather: short, swept back and down.
    else for(let i=0;i<(kind==='fur'?3400:1300);i++){
      const x=n()*W,y=n()*H,l=2.2+n()*3.4,q=n(),d=(n()-.35)*2.4;g.strokeStyle=q<.52?'#0a0c20':q<.94?'#fff0d6':tone[1];g.globalAlpha=q<.52?.1+n()*.24:.07+n()*.2;g.lineWidth=.3+n()*.45;
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-l*.5,y+d*.2,x-l,y+d);g.stroke();
    }
    glazes.set(key,a);return a;
  }
  // Paint on a small sheet, glaze it, find its edge, light that in neon.
  // The sheet belongs to whoever is on it and is repainted `rate` times a
  // second; between those it only travels.
  let rimmer=null;
  function finish(c,kind,x,y,paint,side=-1,who=c,rate=30){
    if(typeof document==='undefined')return paint(c);
    const W=kind==='act'?300:kind==='fur'?170:120,H=kind==='act'?220:kind==='fur'?130:100;
    const m=c.getTransform?.(),k=clamp(hypot(m?.a||1,m?.b||0),.75,3),w=Math.ceil(W*k),h=Math.ceil(H*k);
    let o=sheetOf.get(who);if(!o)sheetOf.set(who,o={q:document.createElement('canvas').getContext('2d',window.RainPaintOptions),at:-9,k:0});
    const q=o.q;if(o.k===k&&o.side===side&&last>=o.at&&last-o.at<1/rate-.004){c.drawImage(q.canvas,0,0,w,h,x,y,w/k,h/k);return}
    o.at=last;o.k=k;o.side=side;
    const fit=q=>{if(q.canvas.width<w||q.canvas.height<h){q.canvas.width=max(w,q.canvas.width);q.canvas.height=max(h,q.canvas.height)}q.setTransform(1,0,0,1,0,0);q.globalAlpha=1;q.globalCompositeOperation='copy';q.fillStyle='#0000';q.fillRect(0,0,1,1);q.globalCompositeOperation='source-over'};
    fit(q);q.setTransform(k,0,0,k,-x*k,-y*k);q.lineJoin=q.lineCap='round';paint(q);
    const e=rimmer||(rimmer=document.createElement('canvas').getContext('2d',window.RainPaintOptions));fit(e);
    e.drawImage(q.canvas,0,0,w,h,0,0,w,h);e.globalCompositeOperation='destination-out';e.drawImage(q.canvas,0,0,w,h,-side*1.5*k,1.3*k,w,h);e.globalCompositeOperation='source-in';e.fillStyle=tone[1];e.fillRect(0,0,w,h);
    q.setTransform(1,0,0,1,0,0);q.globalAlpha=1;q.globalCompositeOperation='source-atop';q.drawImage(wash(kind),0,0,w,h);
    q.globalAlpha=kind==='act'?.5:.62;q.drawImage(e.canvas,0,0,w,h,0,0,w,h);
    c.drawImage(q.canvas,0,0,w,h,x,y,w/k,h/k);
  }
  function painted(c,a,t){
    if(a.type==='nazar'||a.type==='cumba')return ACT[a.type](c,a,t);
    if(window.RainFolk?.painted){ACT[a.type](c,a,t);LIT[a.type]?.(c,a,t);return}
    finish(c,'act',a.x-150,a.b.y-196,q=>ACT[a.type](q,a,t),a.b.x+a.b.w/2>a.x?1:-1,a,a.fear>.02&&a.fear<.98||abs(a.vx)>90?60:24);
    LIT[a.type]?.(c,a,t);
  }
  const bird=(c,g)=>finish(c,'bird',g.x-60,g.y-60,q=>drawGull(q,g),-1,g,g.mode==='air'?60:g.act==='walk'?40:15);
  function sync(s){
    if(s.level!==street)build(s);
    const now=s.time||0,dt=now-last;last=now;for(let d=min(dt,1);d>1e-6;d-=1/30)advance(min(d,1/30),s);
  }
  const seen=(x,worldX,w=120)=>x>worldX-w&&x<worldX+1280+w;
  function draw(c,s,worldX,t){
    if(!s?.level||!s.p)return;
    sync(s);const T=reduced?0:t;
    c.save();c.lineJoin=c.lineCap='round';
    for(const f of flocks)for(const q of f.birds)if(q.row<0&&!flying(q)&&seen(q.x,worldX,30)){q.gy=f.a.b.y+q.row*.5-3;drawPigeon(c,q)}
    for(const a of acts)if(seen(a.x,worldX,210)&&!a.b.goneUntil)painted(c,a,T+a.phase);
    for(const g of gulls)if(g.mode!=='air'&&seen(g.x,worldX,40))bird(c,g);
    for(const f of flocks)for(const q of f.birds)if(q.row>=0&&!flying(q)&&seen(q.x,worldX,30)){q.gy=f.a.b.y+q.row*.5;drawPigeon(c,q)}
    c.restore();
  }
  // Anything on the wing passes in front of the fight.
  function front(c,s,worldX){
    if(s?.level!==street)return;
    window.RainCats?.front?.(c,s,worldX,last+0);
    c.save();c.lineJoin=c.lineCap='round';
    for(const f of flocks)for(const q of f.birds)if(flying(q)&&seen(q.x,worldX,30)){q.gy=f.a.b.y+q.row*.5-(q.row<0?3:0)+q.y;drawPigeon(c,q)}
    for(const g of gulls)if(g.mode==='air'&&seen(g.x,worldX,50))bird(c,g);
    c.restore();
  }
  function event(type,d){
    if(!d||typeof d.x!=='number'||!LOUD.test(type))return;
    const y=typeof d.y==='number'?d.y:null;
    for(const a of acts)if(abs(a.x-d.x)<430&&(y===null||abs(y-a.b.y)<280))a.scared=max(a.scared,1.8);
    for(const g of gulls)if(g.mode==='stand'&&abs(g.x-d.x)<420&&!g.fright)g.fright=.05+abs(g.x-d.x)/900;
    for(const f of flocks)if(abs(f.a.x-d.x)<620&&f.hush<=0){f.hush=2.2;f.fresh=1}else if(abs(f.a.x-d.x)<620)f.hush=2.2;
  }

  // A held "down" while standing still is a hand held out to a cat.
  const sim=window.RainSim,simulate=sim?.update;
  if(simulate)sim.update=function(s,input,dt){
    const r=simulate.apply(this,arguments),p=s.p;
    p.kneel=input?.down&&p.ground&&p.hp>0&&!p.duration&&abs(p.vx||0)<40?(p.kneel||0)+(dt||0)+1e-6:0;
    return r;
  };
  window.RainAlive={draw,front,event,finish,led,glow,tones:s=>{if(s.level!==street)build(s);return tone},
    clear(){street=null;acts=[];gulls=[];flocks=[]},
    get acts(){return acts},get gulls(){return gulls},get flocks(){return flocks},
    // What the cats want to know.
    spots(s){if(s.level!==street)build(s);return acts.filter(a=>a.type!=='cumba').map(a=>({b:a.b,x:a.x,w:HALF[a.type]*.8})).concat(gulls.map(g=>({b:g.b,x:g.x,w:24})))},
    landed:()=>gulls.filter(g=>g.mode==='stand'),
    lights:()=>acts.filter(a=>a.type==='nazar').map(spotOf).filter(Boolean),
    stall(){const a=acts.find(a=>a.type==='balik'&&a.fish>0&&a.fear<.2);return a?{x:a.x,b:a.b,reach:84,fish:a.fish,take(){a.fish--;a.angry=4;}}:null},
    // For the sound desk: which quiet act is nearest, and is it playing?
    nearest(x,y,type){let best=null,d=900;for(const a of acts)if(a.type===type&&a.fear<.3&&abs(a.b.y-y)<320&&abs(a.x-x)<d){d=abs(a.x-x);best=a}return best&&{x:best.x,y:best.b.y,d}},
    lookbook(c,x,y,z,name,pose,t){c.save();c.translate(x,y);c.scale(z,z);person(c,name,pose||{},t||0);c.restore()},
    scene(c,x,y,z,type,set,t){const a={type,b:{x:-900,y:0,w:1800},x:0,home:0,face:1,t:t||0,phase:1,fear:0,cheer:0,angry:0,greet:0,step:0,gait:0,run:0,pace:0,tray:0,fish:7,row:0,look:0,from:-99,...set};c.save();c.translate(x,y);c.scale(z,z);ACT[type](c,a,t||0);c.restore()},
    bird(c,x,y,z,kind,set){c.save();c.translate(x,y);c.scale(z,z);if(kind==='gull')drawGull(c,{x:0,y:0,face:1,t:1,mode:'stand',wing:0,...set});else drawPigeon(c,{x:0,gy:0,face:1,t:1,tint:0,peck:0,phase:0,goal:0,...set});c.restore()}
  };
})();
