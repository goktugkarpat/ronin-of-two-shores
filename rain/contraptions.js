/* A street fair hidden in the machinery of both shores.
   The original route remains playable with every machine untouched. */
(() => {
  'use strict';
  const sim=window.RainSim,simulate=sim.update;
  const {abs,sign,max,min,sin,cos,atan2,hypot,PI}=Math;
  const clamp=(x,lo=0,hi=1)=>min(hi,max(lo,x)),mix=(a,b,t)=>a+(b-a)*t;
  function ease(t){t=clamp(t);return t*t*(3-2*t)}
  const routes=[
    // machine, launch, dock, name, course. Every dock is fixed masonry.
    ['rail',1860,4510,'Tram slalom',[-1,1,-1]],
    ['kite',2912,5660,'Silk glider',[-1,1,-1]],
    ['hoist',5412,7780,'Copper winch',3],
    ['swing',3793,4730,'Clock pendulum',1],
    ['prism',452,452,'Glass fire',[.62,-.5,.28]],
    ['skiff',3940,6769,'Racing skiff',[1,-1,1]],
    ['reflect',472,472,'Bell keeper',3],
    ['skiff',2210,4942,'Ghost skiff',[-1,1,1,-1]],
    ['kite',411,2840,'Paper phoenix',[1,-1,1,-1]],
    ['swing',2341,3440,'Sky chime',1],
    ['skiff',2218,4968,'Tidal wing',[1,-1,1,1,-1]],
    ['rail',2421,5760,'Express slalom',[1,-1,1,-1,1]],
    ['hoist',5660,8354,'Forge winch',4],
    ['prism',483,483,'Solar lens',[-.69,.34,-.22,.75]]
  ];
  const key=a=>window.RainInput?.label?.(a)||a.toUpperCase();
  // The regular "down" action label means drop-through (↓ + jump). A
  // steering prompt uses the plain direction, including rebound keys.
  const direction=(a,fallback)=>window.RainInput?.device==='pad'?fallback:window.RainInput?.keyName?.(a)||fallback;
  const up=()=>direction('up','↑'),down=()=>direction('down','↓');
  const vertical=()=>up()+' / '+down(),horizontal=()=>direction('left','←')+' / '+direction('right','→');
  const total=m=>m.course.length||m.course;
  const needed=m=>['swing','prism'].includes(m.kind)?total(m):total(m)-1;
  const deadline=m=>m.kind==='swing'?6.8:m.kind==='prism'?total(m)*3.1:m.kind==='hoist'?total(m)*2.4:0;
  function create(s){
    const [kind,x,end,title,course]=routes[s.index];
    const deck=at=>s.level.platforms.find(b=>!b.thin&&at>=b.x&&at<=b.x+b.w);
    const start=deck(x),dock=deck(end);
    const balcony=(s.index===8||s.index===13)?s.rides.find(b=>!b.travel&&b.x<x&&b.x+b.w>x):null;
    return {kind,x,end,title,course,start,dock,balcony,y:start.y,ey:dock.y,
      race:s.index===5,haunted:s.index===7,tide:s.index===10,forge:s.index===12,phoenix:s.index===8,
      id:s.level.id+'-machine',active:false,near:false,hold:0,done:!!s.paidMachine};
  }
  function begin(s,m){
    const p=s.p;
    Object.assign(m,{active:true,near:false,hold:0,age:0,cursor:0,score:0,index:0,
      origin:p.x,launch:p.surface,pitch:0,v:0,prevBow:false,angle:0,charge:0,fail:false,
      sparks:[],back:null,flight:null,boost:0,guard:0,cd:0,power:0,cancelled:false,limit:deadline(m),
      lastMark:-1,lastResult:false,legend:'',thrust:0,wisp:null,rescued:false,
      bearings:0,wingbeat:0,pronation:1,quench:-10,heldGuard:false,
      mount:{machineKind:m.kind,pitch:0,pulse:0,x:p.x-70,y:p.y,w:140,ride:true,thin:true,kind:'steel',vx:0,vy:0}});
    Object.assign(p,{machineMounted:true,wall:0,roll:1,canopy:false,secondJump:false,
      vx:0,vy:0,ground:false,surface:null,action:'idle',face:1,progress:0,duration:0,actionTime:0,
      comboWindow:0,inputBow:0,inputJump:0,inputStrike:0,inputDash:0,inputParry:0,inputHook:0});
    s.nearRail=s.nearHook=s.nearKnot=s.bowMark=s.trick=s.slingOrigin=null;
    s.emit('departure',{x:p.x,y:p.y,kind:'tram'});
  }
  function mark(s,m,ok,x,y){
    m.sparks.push({x,y,t:m.age,ok});
    m.index++;m.lastResult=ok;m.lastMark=m.age;
    if(ok){
      m.score++;
      s.emit('bell',{x,y,face:1});
    }else s.emit('guard',{x,y,face:1});
  }
  function returnHome(s,m) {
    m.back={t:m.age,x:s.p.x,y:s.p.y,span:.38+abs(s.p.x-m.x)/1800};
    m.fail=true;
  }
  function finish(s,m,won){
    const p=s.p,b=won&&m.x!==m.end?m.dock:m.launch;
    Object.assign(m,{active:false,done:won,fail:!won,hold:0,until:s.time+2.2,blocked:true});
    Object.assign(p,{machineMounted:false,ground:true,surface:b,x:won?m.end:m.x,y:b.y,
      vx:0,vy:0,action:'idle',duration:0,actionTime:0,progress:0,invulnerable:.6,
      landTime:0,landingSpeed:189,airJump:true,airDash:true,coyote:.11,extraDashUsed:false,
      lastBow:false,lastAttack:false,grip:0,hook:null,aim:0});
    if(!b.thin)p.safe={x:p.x,y:p.y,surface:b};
    s.emit('arrival',{x:p.x,y:p.y,kind:'tram',ride:m.kind});
    if(won)s.emit('machine',{id:m.id,x:p.x,y:p.y,kind:m.kind,perfect:m.score===total(m),score:m.score,total:total(m)});
  }
  function gate(m,j){return .21+.60*j/(total(m)-1)}
  function glide(m,u,value){
    const loft=ease(u/.17)*ease((1-u)/.15);
    const baseline=m.tide?413+46*sin(PI*6*u-.54)+11*sin(PI*12*u):
      m.haunted?426+16*cos(PI*4*u):m.kind==='skiff'?441+15*sin(PI*6*u):m.kind==='kite'?348+18*sin(PI*4*u):350;
    const radius=m.kind==='skiff'?77:m.kind==='kite'?91:83;
    return mix(mix(m.launch.y,m.ey,u),baseline+radius*value,loft);
  }
  function course(s,m,i,dt){
    const p=s.p,rail=m.kind==='rail',water=m.kind==='skiff';
    const duration=(m.end-m.x)/(rail?545:water?484:436);
    // Lean into the racing foil to trade steering time for speed.
    // A strong pull back scrubs speed when coming off the wake.
    if(m.race){
      const lean=clamp(i.move||0,-1,1);
      m.thrust+=clamp(lean-m.thrust,-3.9*dt,2.7*dt);
    }
    const pace=m.thrust>0?1+.48*m.thrust:1+.28*m.thrust;
    const u=m.cursor=clamp(m.cursor+dt*pace/duration);
    const axis=m.age<.10?0:(i.down?1:0)-(i.up?1:0);
    if(rail){
      // Two magnetic lanes. A short tap latches the desired rail.
      if(axis)m.angle=axis;
      m.pitch+=clamp(m.angle-m.pitch,-dt*8,dt*8);
    }else{
      // The wing carries momentum and will stall if the nose drops.
      const old=m.pitch;
      if(water){
        m.boost=max(0,m.boost-dt);
        if(i.jump&&!m.boost)m.boost=.91;
        const current=m.tide?6.2*cos(PI*6*u-.54):0;
        m.v+=(axis*33-m.v*7-m.pitch*6+current)*dt;
        m.pitch=clamp(m.pitch+m.v*dt,-1,1);
      }else{
        if(m.phoenix){
          m.wingbeat=max(0,m.wingbeat-dt);
          if(i.jump&&!m.wingbeat){m.wingbeat=.63;m.v=-6.3}
        }
        m.v+=((axis||.17)*25-m.v*6)*dt;
        m.pitch=clamp(m.pitch+m.v*dt,-1.15,1.15);
      }
      if(old===m.pitch)m.v=0;
    }
    p.x=mix(m.origin,m.end,u);
    const trim=m.pitch-(water?.89*sin(PI*m.boost/.91):0);
    p.y=glide(m,u,trim);
    // The skiff's paper lantern trails through the same ring a beat later.
    // Catch its light once by steering back into the missed lane.
    if(m.wisp){
      const w=m.wisp,elapsed=m.age-w.time;
      if(elapsed>.72)m.wisp=null;
      else if(elapsed>.11&&axis===w.lane&&abs(trim-w.lane)<.46){
        m.wisp=null;m.score++;m.rescued=true;m.lastResult=true;m.lastMark=m.age;
        m.sparks.push({x:p.x-98,y:p.y-49,t:m.age,ok:true});
        s.emit('bell',{x:p.x-98,y:p.y-49,face:1});
      }
    }
    const j=m.index;
    if(j<total(m)&&u>=gate(m,j)){
      const target=glide(m,gate(m,j),m.course[j]);
      mark(s,m,abs(p.y-target)<(rail?48:66),p.x,target-66);
      if(m.haunted&&!m.lastResult&&!m.rescued)m.wisp={time:m.age,lane:m.course[j]};
    }
    if(u===1){
      if(m.score>=needed(m))finish(s,m,true);
      else returnHome(s,m);
    }
  }
  function haul(s,m,i,dt){
    const p=s.p,n=total(m),period=s.index===2?1.38:1.18;
    // A good release kicks the same drum into reverse. Accelerate from
    // rest at the tooth that actually caught, never snap the hand to zero.
    if(m.forge){
      const speed=ease((m.age-m.quench)/.16);
      m.bearings+=speed*dt/period*(1+m.index*.091)*2*PI*m.pronation;
      m.angle=m.bearings-.97*PI;
    }else m.angle=m.age/period*PI*2-PI*.97;
    m.cd=max(0,m.cd-dt);
    if(i.bow&&!m.prevBow&&m.cd===0&&m.index<n){
      const hit=cos(m.angle)>cos(m.forge?1.19:1.01);
      m.cd=.39;
      s.emit('bow',{x:p.x,y:p.y-91,face:1,aim:-.31});
      mark(s,m,hit,p.x+207,p.y-139);
      if(m.forge){
        m.quench=m.age;
        if(hit)m.pronation*=-1;
        m.cd=.41;
      }
    }
    m.prevBow=i.bow;
    const goal=m.index/n;
    m.cursor+=min(goal-m.cursor,dt/(n*.73));
    const f=ease((m.cursor*n)%1),u=m.cursor===1?1:(Math.floor(m.cursor*n)+f)/n;
    p.x=mix(m.origin,m.end,u);
    p.y=mix(m.y,m.ey,u)-108*sin(u*PI)-(m.forge?71*sin(f*PI):0);
    if(m.cd>.12){p.action='bow';p.aim=-.13;p.progress=clamp(1-m.cd/.39)}
    else p.action='idle';
    if(u===1||m.age>m.limit&&m.index<n){
      if(m.score>=needed(m)&&u===1)finish(s,m,true);else returnHome(s,m);
    }
  }
  function pendulum(s,m,i,dt){
    const p=s.p;
    if(m.flight){
      const f=m.flight,u=clamp((m.age-f.t)/.51);
      p.x=mix(f.x,m.end,u);p.y=mix(f.y,m.ey,u)-94*sin(PI*u);
      p.action='jump';p.jumpTime=.51*u;
      if(u===1)finish(s,m,true);
      return;
    }
    const h=m.y-354,r=(m.end-m.x)*.46;
    if(!m.angle&&!m.v)m.angle=-.91;
    m.v+=(-5.2*sin(m.angle)-.24*m.v+clamp(i.move||0,-1,1)*2.6)*dt;
    m.angle=clamp(m.angle+m.v*dt,-1.21,1.21);
    if(abs(m.angle)>=1.21)m.v*=-.45;
    const a=ease(m.age/.41);
    p.x=mix(m.origin,(m.end+m.x)*.5+sin(m.angle)*r,a);
    p.y=mix(m.y,h+316*cos(m.angle),a);
    p.action='fall';
    m.charge=clamp(m.angle/(s.index===3?.57:.82));
    if(i.jump&&m.charge>=1){
      m.flight={x:p.x,y:p.y,t:m.age};
      mark(s,m,true,p.x,p.y-86);
      s.emit('jump',{x:p.x,y:p.y,face:1,second:false,wall:false,release:true,surface:'steel'});
    }else if(m.age>m.limit)returnHome(s,m);
  }
  function prism(s,m,i,dt){
    const p=s.p;
    p.x=mix(m.origin,m.x,ease(m.age/.24));p.y=m.launch.y;
    const aim=m.course[m.index];
    // Resistance from each magnetic lens gives a thumb or a key press a
    // chance to settle. The old sweep crossed faster than the charge time.
    const stick=abs(i.move||0)>.16?i.move:0;
    const drag=abs(aim-m.angle)<.19?(s.index===4?.62:.78):1.53;
    m.angle=clamp(m.angle+stick*dt*drag,-1,1);
    const aligned=abs(aim-m.angle)<.164;
    m.charge=clamp(m.charge+(aligned?dt*3.5:-dt*4));
    if(m.charge>=1){
      mark(s,m,true,p.x+473,p.y-208+aim*131);m.charge=0;
      if(m.index===total(m))finish(s,m,true);
    }else if(m.age>m.limit)returnHome(s,m);
  }
  function reflect(s,m,i,dt){
    const p=s.p;
    p.x=mix(m.origin,m.x,ease(m.age/.25));p.y=m.y;
    m.cd=max(0,m.cd-dt);
    m.guard=max(0,m.guard-dt);
    if(i.parry&&!m.cd&&!m.heldGuard){m.guard=.40;m.cd=.55;p.braceFace=1}
    m.heldGuard=!!i.parry;
    p.action=m.guard?'parry':'idle';p.progress=1-m.guard/.40;
    // Contact lasts until the trailing rim passes the player's guard.
    // A real key press made while both circles overlap should count.
    m.cursor=clamp((m.age-.35-m.index*1.43)/.97,0,1.109);
    if(m.cursor>=1&&(m.guard>0||m.cursor>=1.109)){
      mark(s,m,m.guard>0,p.x+68,p.y-98);
      m.cursor=0;
      if(m.guard)s.emit('parry',{x:p.x+68,y:p.y-98,face:1});
      if(m.index===total(m))m.score>=needed(m)?finish(s,m,true):returnHome(s,m);
    }
  }
  const update={rail:course,kite:course,skiff:course,hoist:haul,swing:pendulum,prism,reflect};
  sim.update=function(s,input,dt){
    if(!routes[s.index]||s.done||dt<=0)return simulate(s,input,dt);
    const p=s.p,m=s.machine||(s.machine=create(s));
    if(p.hp<=0){
      p.machineMounted=m.active=m.near=false;
      return simulate(s,input,dt);
    }
    if(!m.active){
      if(s.paidMachine)m.done=true;
      if(!input.up){m.blocked=false;m.runningStart=false}
      // Only a deliberate press on approach boards at a run. Holding Up since
      // the previous crossing, wall or wire cannot steal steering or combat.
      if(!m.upBefore&&input.up&&abs(p.x-m.x)<625)m.runningStart=true;
      m.upBefore=!!input.up;
      if(abs(p.x-m.x)>685)m.runningStart=false;
      const clear=!input.attack&&!input.bow&&!input.parry&&!input.jump&&!input.grapple&&!input.dash&&!input.down;
      // Passage cameras can still be easing home on the first solid roof.
      m.locked=!!s.gate&&s.gate.x<=m.end;
      const pad=p.surface===m.start||!!m.balcony&&p.surface===m.balcony;
      const approach=!m.done&&!s.boss&&!m.locked&&!m.blocked&&abs(p.x-m.x)<152;
      m.near=approach&&p.ground&&pad&&abs(p.x-m.x)<115&&!p.duration;
      m.stopped=abs(input.move||0)<.26;
      // A deliberate hold carries into touchdown or the end of the last
      // draw. Still require a free, planted stance before the wheel engages.
      const y=m.balcony&&p.y<=m.balcony.y?m.balcony.y:m.y;
      const landing=!p.ground&&!p.hook&&p.vy>0&&y>=p.y&&y-p.y<126;
      const settling=p.ground&&pad&&(!p.duration||
        (p.action==='bow'||p.action==='attack')&&p.progress>.48);
      const ready=approach&&m.runningStart&&(landing||settling);
      const deliberate=clear&&input.up&&(m.stopped||m.runningStart);
      m.hold=deliberate?(m.near?m.hold+dt:ready?min(.155,m.hold+dt):0):0;
      const close=m.runningStart&&!m.stopped&&(p.x-m.x)*sign(input.move||0)>40;
      if(m.near&&m.hold>=(close?.144:.22))begin(s,m);else return simulate(s,input,dt);
    }
    if(input.dash&&!m.back){m.cancelled=true;returnHome(s,m)}
    m.age+=dt;
    const wasX=p.x,wasY=p.y;
    if(m.back){
      const u=clamp((m.age-m.back.t)/m.back.span);
      p.x=mix(m.back.x,m.x,ease(u));p.y=mix(m.back.y,m.launch.y,ease(u))-106*sin(u*PI);
      p.action='fall';p.face=-1;
      if(u===1)finish(s,m,false);
    }else update[m.kind](s,m,input,dt);
    if(m.active){
      const b=m.mount;
      b.pitch=clamp(m.kind==='swing'||m.kind==='prism'?m.angle:m.pitch,-1,1);
      b.pulse=clamp(1-(m.age-m.lastMark)/.35);
      b.x=p.x-70;b.y=p.y;b.vx=(p.x-wasX)/dt;b.vy=(p.y-wasY)/dt;
      const riding=!m.flight&&!m.back;
      p.ground=riding;
      p.surface=riding?b:null;
      p.vx=riding?0:b.vx;p.vy=riding?0:b.vy;
      if(riding&&m.kind==='swing')p.action='idle';
      p.invulnerable=.25;
    }
    simulate(s,{},dt);
    if(m.active){s.nearHook=s.nearKnot=s.nearRail=s.bowMark=s.trick=null}
  };
  // Brass housings, chipped ink silhouettes, lacquer and thin luminous insets.
  const ink='#100e22',blue='#19354a',copper='#a75538',gold='#efad55',ivory='#fff2bd',aqua='#68f2e4',red='#fd6657';
  function path(c,fill,edge,w,...points){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  }
  const line=(c,color,w,...a)=>path(c,null,color,w,...a);
  function ring(c,x,y,r,fill,edge,w,a=0,b=PI*2){
    c.beginPath();c.arc(x,y,r,a,b);
    if(fill){c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  }
  // Reusable cloisonné inlays. Normalize to a 50-unit plate so even the
  // little wheels get a chased rim and the same tulip as the city's tickets.
  function rosette(c,x,y,r,t,hot){
    c.save();c.translate(x,y);c.scale(r/50,r/50);
    const rim=metal(c,-48,96,'#fcd991','#b67537','#552634','#f3b55f','#4b241d');
    const enamel=metal(c,-43,84,hot?'#37b4b7':'#9c523c',hot?'#00455b':'#432139','#0b1729',hot?'#166663':'#743527');
    const b=r<17?5:2;
    ring(c,0,0,51,rim,ink,b+2);
    ring(c,0,0,45,enamel,ink,b);
    ring(c,0,0,42,null,gold,b*.58);
    ring(c,0,0,32,null,copper,b*.55);
    c.save();c.rotate(t);
    for(let j=0;j<8;j++){
      c.rotate(PI/4);
      path(c,j%2?'#be6f37':ivory,ink,b*.6,-5,-35,0,-43,5,-35,0,-31);
      if(r>17){
        line(c,gold,1.2,-11,-34,-5,-30,0,-29,5,-30,11,-34);
        stud(c,0,-47,1.6);
      }
    }
    c.restore();
    ring(c,0,0,27,ink,rim,b);
    if(hot)shine(c,0,0,49,aqua);
    const leaf=metal(c,-19,38,ivory,hot?aqua:gold,hot?'#0787a2':'#c66a35');
    path(c,leaf,ink,1,-18,-14,-8,-9,0,-20,8,-9,18,-14,14,0,2,10,0,18,-2,10,-14,0);
    line(c,blue,1.6,-8,-9,0,7,8,-9);
    line(c,ivory,1.5,-16,-10,-11,0,-4,5);
    for(const d of [-1,1])line(c,gold,2,0,19,16*d,11,18*d,5,12*d,7,9*d,11);
    c.restore();
  }
  function disc(c,x,y,r,t,hot){
    rosette(c,x,y,r,t,hot);
  }
  function support(c,x,y,base,wide){
    const h=base-y,w=wide?19:11;
    c.save();c.translate(x,y);
    const iron=metal(c,0,h,'#1e3744','#52505d','#182039','#572632');
    const trim=metal(c,0,h,'#f8b85e','#8b512a','#e1b972','#743a27');
    path(c,iron,ink,3,-w,0,w,0,w*.65,h-32,w+8,h-16,w+12,h,-w-12,h,-w-7,h-16,-w*.65,h-32);
    for(const d of [-1,1]){
      line(c,trim,2,w*.8*d,0,w*.51*d,h-31,(w+6)*d,h-9);
      stud(c,d*(w+1),h-8,3);
    }
    for(let i=25;i<h-34;i+=48){
      path(c,copper,ink,1,-w-3,i-3,w+3,i-3,w,i+4,-w,i+4);
      line(c,gold,1.5,-w,i,w,i);
      path(c,trim,ink,1,0,i+8,5,i+20,0,i+40,-5,i+20);
    }
    line(c,gold,1.5,-w-9,h-3,w+9,h-3);
    c.restore();
  }
  function corona(c,x,y,t){
    c.save();c.translate(x,y);
    // Curled brass outriggers around the winch.
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      path(c,metal(c,-31,61,'#804721','#1b3547','#1b1724'),ink,3,20,-19,62,-34,94,-14,76,-10,92,-2,70,5,81,12,48,18,21,28);
      line(c,gold,1.6,35,-21,61,-29,84,-16,58,-21,36,-8);
      line(c,gold,1.6,40,9,70,-5,56,8,65,11,36,14);
      stud(c,67,-12,4);
      c.restore();
    }
    disc(c,0,0,52,t,false);
    for(let j=0;j<36;j++){
      c.rotate(PI/18);line(c,ivory,.95,0,-51,0,j%3?-47:-43);
    }
    c.restore();
  }
  function portal(c,x,y,u,t){
    c.save();c.translate(x,y);
    c.save();c.scale(.53,1);
    ring(c,0,0,65,'#ffc68112',ink,10);
    ring(c,0,0,65,null,metal(c,-65,130,ivory,gold,'#954828',gold,ivory),6);
    ring(c,0,0,58,null,ivory,1.7,-2.9,.12);
    for(let j=0;j<8;j++){
      c.rotate(PI/4);stud(c,0,-65,3.3);
    }
    c.restore();
    for(const d of [-1,1]){
      path(c,blue,ink,1.3,-12,60*d,0,75*d,12,60*d,0,51*d);
      stud(c,0,62*d,3.7);
    }
    c.globalAlpha*=.36+.16*sin(t*6+u);
    shine(c,0,0,66,aqua);c.restore();
    disc(c,x,y,18,t*1.8,true);
  }
  function tag(c,x,y,text,accent=gold,progress=0){
    c.save();c.translate(x,y);c.textAlign='center';c.textBaseline='middle';
    c.font='bold 17px "Trebuchet MS",system-ui,sans-serif';
    const w=c.measureText(text).width*.5+18;
    path(c,'#0b1525f5',ink,3,-w-7,0,-w,-18,w,-18,w+7,0,w,18,-w,18);
    line(c,accent,1.6,-w+4,-16,w-4,-16);
    if(progress)line(c,aqua,3,-w+4,16,mix(-w+4,w-4,clamp(progress)),16);
    c.fillStyle=ivory;c.fillText(text,0,1);c.restore();
  }
  function kiosk(c,m,t,y=m.y){
    c.save();c.translate(m.x,y);
    c.globalAlpha*=m.done?.42:1;
    path(c,blue,ink,3,-32,0,-25,-14,-10,-21,-8,-55,9,-55,12,-19,26,-14,30,0);
    path(c,copper,ink,2,-12,-23,-8,-48,-5,-48,-4,-23);
    line(c,gold,3,-21,-11,19,-11);
    path(c,red,ink,2,9,-53,49,-45,37,-36,48,-30,10,-32);
    line(c,gold,1.6,18,-46,33,-40,20,-38);
    if(!m.locked&&!m.done){
      const k=sin(t*3)*.5+.5;
      for(const d of [-1,1]){
        line(c,ink,3,30*d,-6,71*d,-6);
        line(c,aqua,2,28*d,-6,(51+20*k)*d,-6);
        line(c,gold,2,(80-8*k)*d,-23,(73-8*k)*d,-16,(80-8*k)*d,-9);
      }
      c.save();c.globalAlpha*=.48+.25*k;shine(c,0,-58,62,aqua);c.restore();
    }
    disc(c,0,-60,24,.4*t,m.near||m.done);
    if(m.done){
      line(c,ivory,3,-9,-61,-2,-53,11,-67);
    }else if(!m.locked){
      c.translate(0,-98+4*sin(t*3));
      for(const [col,n] of [[ink,8],[aqua,3]]){
        line(c,col,n,-9,0,0,-9,9,0);line(c,col,n,0,-7,0,9);
      }
    }
    c.restore();
  }
  function metal(c,y,h,...inks){
    const g=c.createLinearGradient(0,y,0,y+h);
    inks.forEach((color,i)=>g.addColorStop(i/(inks.length-1),color));
    return g;
  }
  function shine(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+'98');g.addColorStop(.43,color+'3a');g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function stud(c,x,y,r=2.6){
    ring(c,x,y,r,'#783421',ink,1.3);
    ring(c,x-.35*r,y-.4*r,r*.56,ivory);
  }
  function cable(c,x,y,x2,y2){
    line(c,ink,5,x,y,x2,y2);line(c,'#b8804a',2.6,x-.4,y,x2-.4,y2);
    c.save();c.setLineDash([2,6]);line(c,ivory,1.5,x-1,y,x2-1,y2);c.restore();
  }
  function lamp(c,x,y,r,t,color){
    const lustre=.84+.12*sin(t*9+x);
    path(c,ink,gold,1.2,x-r*.9,y-r,x+r*.9,y-r,x+r*.6,y+r,x-r*.6,y+r);
    ring(c,x,y,r*.79*lustre,color);
    shine(c,x,y,r*5,color);
    ring(c,x,y,r*.42,ivory);
    line(c,ink,2,x-r,y-r,x+r,y-r);
    line(c,gold,1,x-r,y-r-1,x+r,y-r-1);
  }
  function wake(c,t,jet){
    c.save();
    c.globalCompositeOperation='lighter';
    const trail=c.createLinearGradient(-268,0,-97,0);
    trail.addColorStop(0,'#2e5c8d00');trail.addColorStop(.7,'#52d7fb61');trail.addColorStop(1,'#b0ffffd0');
    path(c,trail,null,0,-101,6,-195,8+sin(t*9)*6,-264,7,-204,15,-237,20,-165,17+cos(t*13)*7,-128,20,-101,17);
    for(let j=0;j<24;j++){
      const u=(j/24+t*(.85+(j%6)*.095))%1;
      const x=-87-u*(130+9*(j%7));
      const y=13+(j%3)*3+(jet?sin(j*22)*u*15:15*u-26*sin(u*PI)*(1+j%4*.47));
      c.globalAlpha=.93*(1-u);
      line(c,j%3?aqua:ivory,j%2?1.8:1.14,x,y,x-8-j%18,y+(jet?-1:2));
    }
    c.restore();
  }
  function skiff(c,t){
    wake(c,t,false);
    const hull=metal(c,-11,49,'#f38b3d','#813527','#4e2330','#121c32','#0b1623');
    const trim=metal(c,-38,78,ivory,gold,'#7f351d','#efb471');
    // High bow and split stern, curled brass prow and rear propulsion bell.
    path(c,hull,ink,4,-123,-30,-94,-21,-63,-8,56,-8,95,-28,117,-59,130,-51,105,-15,88,10,58,31,10,37,-62,33,-92,21,-117,3);
    path(c,trim,ink,2,-120,-28,-82,-13,-58,-5,60,-5,94,-23,119,-56,124,-52,103,-20,79,-2,61,3,-64,3,-103,-10);
    path(c,'#172837',ink,2,-96,-1,-64,6,65,6,92,-6,75,11,50,23,-57,23);
    // Individual boards and overlapping cloisonné relief on the gunwale.
    for(let k=-2;k<3;k++){
      const x=k*23;
      path(c,k%2?'#7c3023':'#983e29',ink,1,x-11,8,x+11,8,x+8,20,x-9,20);
      line(c,gold,1.3,x-8,11,x,16,x+7,11);stud(c,x,11,1.65);
    }
    line(c,gold,1.3,-99,1,-66,24,-17,28,35,27,70,16,96,-8);
    line(c,copper,2,-80,23,-58,30,26,33,53,27);
    line(c,aqua,1.3,-42,31,10,32,34,29);
    for(const x of [-94,-66,-38,-11,17,45,75])stud(c,x,1,2.4);
    disc(c,0,14,14,t*.65,true);
    // Tail fins, lightweight engine with a pulsing ceramic core.
    path(c,'#303344',ink,2.5,-69,-4,-103,-36,-123,-38,-113,-26,-102,4);
    line(c,gold,1.6,-115,-33,-103,-30,-81,-8);
    path(c,metal(c,0,26,'#d7bf9b','#384255','#191b2a','#83512e'),ink,3,-116,0,-71,-2,-63,18,-101,26,-117,19);
    for(let j=0;j<4;j++)line(c,'#ae784b',2,-112+j*6,2,-109+j*6,19);
    disc(c,-76,12,16,t*5,true);
    shine(c,-116,11,42,aqua);line(c,aqua,4,-120,3,-119,17);
    // Lantern at the figurehead, suspended pennant underneath.
    line(c,ink,5,94,-18,117,-61,128,-65);
    line(c,gold,1.8,94,-18,117,-61,128,-65);
    lamp(c,126,-53,7,t,'#ff9a49');
    disc(c,92,-14,11,-t,false);
    path(c,'#b02b2c',ink,1,95,-6,90,20,85,12,78,17,89,-7);
    line(c,gold,1,92,-6,88,7);
  }
  function deck(c,t,kind){
    const carriage=kind==='rail';
    if(carriage)wake(c,t,true);
    path(c,metal(c,-5,41,'#9e5c39','#2a2432','#151929','#60402e'),ink,3,
      -97,-8,-79,-3,76,-3,101,-11,85,13,64,30,-52,29,-86,15);
    line(c,gold,2,-95,-6,-76,1,72,1,97,-8);
    path(c,metal(c,5,17,'#734335','#461e1e','#8a5433'),ink,2,-58,3,64,3,51,19,-48,19);
    for(let j=-2;j<3;j++){
      const x=j*20;
      line(c,'#c58352',1.2,x-8,9,x+1,14,x+8,8);stud(c,x,7,2.2);
    }
    line(c,carriage?aqua:gold,2,-49,23,48,23);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      path(c,blue,ink,2,52,0,89,-13,80,17,66,30,37,27);
      disc(c,66,15,14,t*(carriage?6:1)*side,carriage);
      lamp(c,86,-6,5,t,carriage?aqua:'#ffa249');
      c.restore();
    }
  }
  function glider(c,t,v){
    const flap=sin(t*5)*5+v*2;
    const y=-194;
    // Double bridles land on the footboard, rather than on the rider.
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      cable(c,69,-8,131,y+7+flap);
      line(c,ink,2,69,-8,33,y+13);
      line(c,gold,.8,70,-8,34,y+13);
      c.restore();
    }
    c.save();c.translate(0,y);
    const paper=metal(c,-48,81,'#7c2336','#e43f38','#982239','#45172b');
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      const f=flap*side;
      path(c,paper,ink,4,0,-35,54,-27,90,-18,124,-2,158,27+f,119,12+f,75,10,39,14,0,27);
      path(c,'#e67a3d',ink,1.5,8,-32,82,-17,131,7+f,62,-5,41,7);
      path(c,'#39334b',ink,1.5,41,9,63,-4,119,8+f,80,6);
      line(c,gold,2,6,-30,52,-25,89,-15,119,0,147,20+f);
      line(c,ivory,1,4,-22,62,-10,134,12+f);
      for(let j=0;j<4;j++){
        const x=18+j*14;
        line(c,ink,1.4,x,-31+j*3,x+12,14-j*2);
        line(c,gold,.95,x+1,-31+j*3,x+13,14-j*2);
      }
      disc(c,81,-4,9,.7*t,false);
      lamp(c,130,11+f,4,t,'#ffab49');
      c.restore();
    }
    disc(c,0,-4,23,.39*t,false);
    line(c,red,5,-144,18,-176,30,-197,19+6*sin(9*t),-226,29+9*sin(12*t));
    line(c,gold,1.5,-144,17,-176,29,-197,18+6*sin(9*t),-226,28+9*sin(12*t));
    c.restore();
  }
  function riverCraft(c,m){
    const t=m.age;
    if(m.race){
      if(m.thrust>.07){
        c.save();c.globalAlpha=m.thrust;
        for(let j=0;j<7;j++){
          const u=(t*2.5+j*.413)%1,y=9+sin(t*7+j)*7;
          const x=-117-u*209;
          line(c,j%2?ivory:'#fc713c',2,x,y,x-66*(1-u),y+4*(j%3-1));
        }
        shine(c,-117,8,52,'#ff6326');c.restore();
      }
      // Low swept racing pennants.
      for(let j=0;j<2;j++){
        const x=-60-j*23,y=25-j*25,h=sin(t*12+j)*8;
        path(c,j?'#be342e':gold,ink,1.4,x,y,x-73,y-18,x-120,y-12+h,x-96,y-9+h,x-114,y-2+h,x-69,y-7,x-8,y+7);
        line(c,ivory,1,x-97,y-9+h,x-75,y-12,x-15,y);
      }
    }
    if(m.haunted){
      const w=m.wisp,r=w?ease((t-w.time)/.19):0;
      const a=-96,b=-32,lift=sin(t*5)*7;
      const dx=-175-24*r,dy=mix(-61+lift,-65+77*(w?.lane||0)-77*m.pitch,r);
      // Paper prayer lantern with visible calligraphy slats and tassel.
      line(c,ink,3,a,4,a,b,a-21,b-15,dx,dy-23);
      line(c,copper,1.2,a,4,a,b,a-21,b-15,dx,dy-23);
      c.save();c.translate(dx,dy);c.rotate(.1+.18*sin(t*3));
      const glow=w?'#ff9350':aqua;
      shine(c,0,0,w?77:45,glow);
      path(c,glow,ink,2,-9,-21,9,-21,16,-9,15,10,8,19,-8,19,-15,10,-16,-9);
      for(const dir of [-1,1]){
        line(c,ink,1,0,-21,dir*8,-10,dir*7,9,0,19);
        line(c,ink,4,-12,dir*20,12,dir*20);
        line(c,gold,1,-12,dir*20,12,dir*20);
      }
      path(c,ink,null,0,0,-8,5,0,0,9,-5,0);
      line(c,red,3,0,19,-4,31,-18,34+lift,-26,40);
      c.restore();
    }
    if(m.tide){
      // Carved fish stabilisers flex with the roll of the lit wave.
      c.save();c.translate(19,24);c.rotate(m.pitch*.19);
      const enamel=metal(c,2,45,'#5ec6b1','#177c88','#253352');
      path(c,enamel,ink,2.8,-88,-5,-72,4,-49,34,-43,16,16,28,56,12,82,-16,33,-6,8,5,-51,6);
      line(c,gold,2,-81,0,-50,26,-46,10,15,21,51,9,70,-8);
      for(let j=0;j<5;j++)line(c,aqua,1,-35+14*j,8,-26+j*13,13);
      disc(c,54,-1,12,t*.48,true);c.restore();
    }
  }
  function tideArt(c,m,cam){
    const crest=[];
    for(let j=-2;j<=32;j++){
      const x=cam+j*43,u=clamp((x-m.origin)/(m.end-m.origin));
      crest.push(x,glide(m,u,0)+28+4*sin(m.age*5+x*.027));
    }
    c.save();
    const fill=c.createLinearGradient(0,371,0,600);
    fill.addColorStop(0,'#0ab6ad56');fill.addColorStop(1,'#403ca800');
    path(c,fill,null,0,...crest,cam+1400,672,cam-120,672);
    line(c,'#09284291',5,...crest);line(c,'#88eee9aa',1.6,...crest);
    for(let j=2;j<crest.length-2;j+=2){
      const x=crest[j],y=crest[j+1],bubble=sin(m.age*6+x*.06);
      line(c,'#defdff91',1.4,x-18,y+12+bubble*3,x,y+7+bubble*5,x+4,y+11+bubble*5);
      if(j%6===0)ring(c,x,y-8+bubble*7,2+1.2*bubble,ivory);
    }
    c.restore();
  }
  function forgeArt(c,x,y,m){
    c.save();c.translate(x,y);
    const f=clamp((m.age-m.quench)/.50);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      path(c,metal(c,0,124,'#582425','#9a4324','#221223'),ink,2.8,32,-41,51,-64,65,-55,76,42,45,61,28,38);
      line(c,gold,2,56,-51,64,32,46,49);
      for(let j=0;j<4;j++){
        const h=j*13-29;
        line(c,ink,6,47,h,61,h-4);
        line(c,f<.6?ivory:'#ff7044',2.6,47,h,61,h-4);
      }
      c.restore();
    }
    if(f<1){
      c.globalAlpha=1-f;
      shine(c,0,14,128,'#ff622d');
      for(let j=0;j<18;j++){
        const vx=(j%2?1:-1)*(24+j*4),vy=77+sin(j*18)*47;
        const px=vx*f,py=60+133*f*f-vy*f;
        line(c,j%2?ivory:'#ff622d',1.6,px,py,px-vx*.07,py+.06*vy-13*f);
      }
    }
    c.restore();
  }
  function vessel(c,m,x,y){
    c.save();c.translate(x,y);
    const t=m.age;
    if(m.kind==='skiff'){riverCraft(c,m);skiff(c,t)}
    else {
      if(m.kind==='kite'){
        if(m.phoenix){
          c.save();c.translate(0,-194);
          const reach=35*sin(PI*m.wingbeat/.63);
          for(const side of [-1,1]){
            c.save();c.scale(side,1);
            for(let j=0;j<4;j++){
              const x=66+j*27,y=14+reach+sin(t*5+j)*5;
              path(c,j%2?'#e14837':'#cc5829',ink,2,43,-17,x,y-8,x+39,y+24,x-14,y+6);
              line(c,gold,1.3,52,-5,x+25,y+15);
            }
            c.restore();
          }
          if(m.wingbeat)shine(c,0,5,65+reach*2,'#ffc037');
          c.restore();
        }
        glider(c,t,m.v);
      }
      if(m.kind==='hoist'||m.kind==='swing'){
        const swing=m.kind==='swing';
          const ax=swing?(m.x+m.end)*.5-x:0,ay=swing?m.y-329-y:-211;
        if(!swing){
          for(let z=0;z<2;z++){
            const a=ay-z*22;
            line(c,ink,7,-550,a+53,1030,a-103);
            line(c,gold,1.7,-550,a+52,1030,a-104);
          }
          for(let j=-4;j<10;j++){
            const x=j*109-((m.cursor*(m.end-m.x))%109);
            line(c,ink,4,x,ay-x*.098,x,ay-x*.098-22);
            stud(c,x,ay-x*.098,2.4);
          }
          path(c,metal(c,ay-24,44,gold,blue,ink,copper),ink,3,-74,ay-15,71,ay-21,49,ay+12,-53,ay+15);
          line(c,gold,1.5,-43,ay+7,43,ay+3);
          for(let j=-2;j<=2;j++)stud(c,j*12,ay-6-j,2.4);
        }
        for(const side of [-1,1]){
          const dx=ax+(swing?0:side*52),dy=ay-(swing?0:side*5);
          cable(c,side*80,-4,dx,dy);disc(c,dx,dy,16,t*2,true);
          lamp(c,side*77,-18,6,t,'#ff9f49');
        }
      }
      deck(c,t,m.kind);
    }
    c.restore();
  }
  function guide(c,s,m,cam){
    const p=s.p;
    let action='';
    if(m.back)action=m.cancelled?'Returning':m.index<total(m)?'Time up   ·   Try again':'Need '+needed(m)+' of '+total(m)+'   ·   Try again';
    else if(['rail','kite','skiff'].includes(m.kind)){
      if(m.tide)tideArt(c,m,cam);
      if(m.kind==='rail'){
        for(const lane of [-1,1]){
          const pts=[];
          for(let j=0;j<=54;j++){
            const u=j/54;
            pts.push(mix(m.origin,m.end,u),glide(m,u,lane)+21);
          }
          line(c,ink,9,...pts);line(c,'#55424c',6,...pts);line(c,lane<0?aqua:gold,2,...pts);
          for(let j=2;j<pts.length-2;j+=4){
            const x=pts[j],y=pts[j+1];
            if(abs(x-cam-640)>675)continue;
            path(c,blue,ink,1.5,x-5,y-6,x+4,y-6,x+6,y+6,x-6,y+6);
            stud(c,x,y,2.6);
          }
        }
      }
      for(let j=m.index;j<total(m);j++){
        const u=gate(m,j),x=mix(m.origin,m.end,u),y=glide(m,u,m.course[j])-66;
        if(x>cam+1400)break;
        portal(c,x,y,j,m.age);
      }
      action=vertical()+(m.kind==='rail'?'   Switch rails':m.kind==='skiff'?'   Steer   ·   '+key('jump')+'   Lift':'   Steer the kite');
      if(m.race)action=vertical()+'  Steer   ·   '+direction('right','→')+'  Race   ·   '+direction('left','←')+'  Brake';
      if(m.phoenix)action=vertical()+'   Glide   ·   '+key('jump')+'   Flap';
      if(m.tide)action=vertical()+'   Ride tide   ·   '+key('jump')+'   Lift';
      if(m.haunted&&m.wisp)action=(m.wisp.lane<0?up():down())+'   Catch the lantern!';
    }else if(m.kind==='hoist'){
      const x=p.x+207,y=p.y-139;
      cable(c,x-37,y-89,x-24,y-24);
      cable(c,x+37,y-96,x+24,y-24);
      disc(c,x-37,y-89,10,m.age,false);disc(c,x+37,y-96,10,m.age,false);
      if(m.forge)forgeArt(c,x,y,m);
      corona(c,x,y,m.forge?m.angle:-.8*m.age);
      const sector=m.forge?1.19:1.01;
      ring(c,x,y,55,null,aqua,8,-sector,sector);
      line(c,ivory,4,x,y,x+57*cos(m.angle),y+57*sin(m.angle));
      ring(c,x,y,9,ink,ivory,2);
      if(m.cd>.11){
        const k=ease((.39-m.cd)/.2);
        line(c,gold,3,p.x+47,p.y-118,mix(p.x+47,x,k),mix(p.y-118,y,k));
      }
      action=key('bow')+'   Shoot on turquoise';
    }else if(m.kind==='swing'){
      const x=(m.x+m.end)*.5,y=m.y-329;
      cable(c,x,-175,x,y);
      corona(c,x,y,m.angle);
      ring(c,x,y,80,null,ink,8,.27,2.84);
      ring(c,x,y,80,null,aqua,6,.27,s.index===3?1:.75);
      line(c,gold,4,x,y,x+80*sin(m.angle),y+80*cos(m.angle));
      action=m.flight?'Landing':m.charge>=1?key('jump')+'   Release now':horizontal()+'   Pump   ·   '+key('jump')+'   Release on turquoise';
    }else if(m.kind==='prism'){
      const x=p.x+105,y=m.y-208-(m.launch===m.balcony?61:0);
      support(c,x,y,m.y,true);
      const end=p.x+473;
      support(c,end,y-137,m.y,false);
      disc(c,end,y-142,13,.4*m.age,false);
      lamp(c,end,y-166,8,m.age,'#ff9549');
      for(let j=0;j<total(m);j++){
        disc(c,end,y+m.course[j]*131,j===m.index?25:14,m.age,j<m.index);
      }
      line(c,ink,7,x,y,end,y+m.angle*131);
      line(c,aqua,3,x,y,end,y+m.angle*131);
      line(c,ivory,1,x,y,end,y+m.angle*131);
      for(let j=0;j<8;j++){
        const f=(j/8+2*m.age)%1;
        shine(c,mix(x,end,f),y+f*m.angle*131,12,aqua);
      }
      disc(c,x,y,29,m.angle*2,true);
      ring(c,end,y+m.course[m.index]*131,30,null,aqua,5,-PI/2,m.charge*2*PI-PI/2);
      action=horizontal()+'   Tilt the beam into the large lens';
    }else{
      const x=p.x+68,y=p.y-98;
      cable(c,x+469,-130,x+469,y);
      corona(c,x+469,y,m.age*2);
      const live=m.cursor>.607;
      if(live){
        shine(c,x,y,93,aqua);
        ring(c,x,y,39+max(0,1-m.cursor)*89,null,'#fff4c370',2);
      }
      ring(c,x,y,38,null,m.guard?ivory:live?aqua:gold,4);
      const ball=x+469*(1-m.cursor);
      line(c,red,5,ball,y,ball+49,y);
      shine(c,ball,y,68,'#ff6f37');
      disc(c,ball,y,16,m.age*6,true);
      if(m.lastResult&&m.age-m.lastMark<.30){
        const back=x+469*ease((m.age-m.lastMark)/.30);
        line(c,aqua,4,back-76,y,back,y);
        shine(c,back,y,58,aqua);disc(c,back,y,14,m.age*12,true);
      }
      action=key('parry')+'   Reflect on turquoise';
    }
    if(!m.back&&!m.flight&&m.kind!=='prism'&&m.kind!=='reflect')vessel(c,m,p.x,p.y);
    for(const f of m.sparks){
      const t=(m.age-f.t)/.49;if(t>=1)continue;
      c.save();c.globalAlpha=1-t;
      ring(c,f.x,f.y,14+54*t,null,f.ok?aqua:red,4);
      c.restore();
    }
    const left=needed(m)-m.score;
    const target=m.kind==='prism'?(left===1?'lens':'lenses'):m.kind==='reflect'?'parry':
      m.kind==='hoist'?'hit':'ring';
    const many=left<2||m.kind==='prism'?target:m.kind==='reflect'?'parries':target+'s';
    const goal=left<=0?(m.score===total(m)?'Perfect':'Goal met'):left+' '+many+' to win';
    const secs=m.limit&&m.index<total(m)?Math.ceil(max(0,m.limit-m.age)):0;
    const clock=secs?'     ·     '+secs+'s':'';
    m.legend=m.back||m.flight?action:action+(m.kind==='swing'?'':'     ·     '+goal)+clock+'     ·     '+key('dash')+'   Cancel';
  }
  function draw(c,s,cam){
    const m=s.machine;
    if(!m)return;
    c.save();c.lineJoin=c.lineCap='round';
    streetArt(c,s,cam);
    if(!m.active&&abs(m.x-cam-640)<790){
      kiosk(c,m,s.time);
      if(m.balcony)kiosk(c,m,s.time,m.balcony.y);
    }
    if(m.active)guide(c,s,m,cam);
    c.restore();
  }
  function at(index){
    const [kind,x,end,title]=routes[index];
    return {kind,x,end,title,id:'rain-'+index+'-machine'};
  }
  function front(c,s,cam){
    const m=s.machine;if(!m)return;
    c.save();c.lineCap=c.lineJoin='round';
    if(m.active){
      if(!m.flight&&!m.back&&m.kind!=='prism'&&m.kind!=='reflect'){
        c.save();c.translate(s.p.x,s.p.y);
        path(c,metal(c,-3,8,'#eeb477','#8a4428','#452633'),ink,1.5,-67,-3,66,-3,60,5,-59,5);
        for(let j=-2;j<=2;j++)stud(c,j*23,1,1.7);
        c.restore();
      }
      const missed=m.age-m.lastMark<.38&&!m.lastResult;
      const hurry=m.limit>0&&m.age>m.limit-2&&m.index<total(m)&&!m.flight;
      // Low boats and sling loads touch the lower margin during a dive.
      // Keep their cues at a stable height over the water, clear of the hull.
      const guideY=m.kind==='skiff'||m.kind==='hoist'?132:649;
      if(m.legend)tag(c,cam+640,guideY-s.p.frameLift,m.legend,m.back||missed?red:hurry?gold:aqua,m.score/total(m));
    }else if(s.signal?.visible||s.journey?.active||s.boss||s.p.hp<=0){
      // A street event takes precedence over the shorter navigation tips.
    }else if(!m.done&&m.x-s.p.x<676&&s.p.x-m.x<215&&!s.p.hook&&s.p.hp>0){
      const retry=m.until>s.time&&m.fail&&!m.cancelled;
      const hint=m.locked?'Clear the marked patrol':
        m.blocked||m.upBefore&&!m.runningStart&&!m.stopped?'Release '+up()+' then hold':
        m.near&&m.hold>0?'Boarding':m.x<s.p.x-110?'← Back to the wheel':
        'Hold '+up()+(retry?' to retry':' to ride');
      const height=max(147-s.p.frameLift,(m.balcony?.y??m.y)-214);
      tag(c,clamp(m.x,cam+255,cam+1025),height,m.title+'   ·   '+hint,m.near?aqua:gold,m.hold/.22);
    }else if(s.streetWorks?.until>s.time){
      const a=s.streetWorks;
      tag(c,cam+640,128-s.p.frameLift,a.prompt,a.praiseUntil>s.time?a.tone:gold);
    }
    c.restore();
  }
  // Unscripted street obstacles. No interaction wheel or separate scene.
  // Coordinates leave the original deck transforms, lamps and doors intact.
  // Each crossing responds to a different player verb in the normal flow.
  const stretches=[
    [['train',10899,13476]],
    [['wind',16388,18068]],
    [['zip',8441,10900],['zip',13051,15100]],
    [['lock',7046,8350,7750,351]],
    [['ice',2361,4291],['ice',18438,20174]],
    [['surf',13574,16009]],
    [['lock',1060,2450,1360,509]],
    [['surf',13123,15529]],
    [['wind',11802,13462]],
    [['ice',4623,6503],['zip',6655,9190]],
    [['surf',11962,14371]],
    [['train',13831,16230]],
    [['zip',16912,20430]],
    [['zip',1668,4360]]
  ];
  // Twin wind bells hung over selected open spans, never over a cable or
  // resupply bay. The lower hook route is still safe if both are missed.
  const chimes=[[],[],[1006],[],[20469],[2105,18329],[],[18312],[9010],[],[7776],[22669.5],[],[]];
  const hidden=(x,cam)=>x<cam-366||x>cam+1646;
  // Two masts can share a common bearing even when the far roof is in
  // motion. These spans stay out of the path of every normal hook.
  // Entries are crossing start coordinates rather than array positions.
  const spans=[
    [11050,12089],null,[15866,16793],null,null,[14414,15388],null,
    [7582,8366],null,null,[9238,10838],[3365,4469],null,[6072,7170]
  ];
  function lineAt(s){
    const pair=spans[s.index];
    if(!pair)return null;
    const [left,right]=pair.map(x=>s.rides.find(b=>b.startX===x&&!b.travel));
    if(!left||!right)return null;
    const saddle=s.index===0?s.rides.find(b=>b.startX===11622):null;
    return {left,right,saddle,rolling:false,spent:false,span:{kind:'steel',thin:true,h:8},
      sag:left.kind==='sling'?21:34,charge:0,pulse:-10};
  }
  function ropeY(z,u){
    const bow=z.sag+(z.rolling?7:0);
    // Rain Street's crane actually moves through the old cable path.
    // Two roller heads on the crane lift the line as its basket rises.
    if(z.saddle){
      const a=z.left.y,b=z.right.y,k=min(z.saddle.y-24,244+(z.rolling?4:0));
      if(u<5/18){
        const v=u*18/5;
        return mix(a,k,v)+v*(1-v)*31;
      }
      if(u>16/18){
        const v=(u*18-16)/2;
        return mix(k,b,v)+v*(1-v)*12;
      }
      const v=(u*18-5)/11;
      return k+v*(1-v)*(z.rolling?24:11);
    }
    return mix(z.left.y,z.right.y,u)+bow*4*u*(1-u);
  }
  function glideWire(s,a,z,i,dt,prev){
    const p=s.p,L=z.left,R=z.right,x=L.x+L.w-5,w=R.x+4-x;
    if(!z.rolling&&prev!==L&&p.surface!==L)return;
    const release=i.jump||i.attack||i.bow||i.parry||i.dash||i.down||i.move<-.15||
      p.hook||p.action==='hurt'||p.hp<=0||p.duration||s.lockX!=null;
    if(release||s.gate&&s.gate.x<R.x+32||L.goneUntil||R.goneUntil){
      if(z.rolling&&i.jump&&p.vy<0)p.drift=max(p.drift,157);
      z.rolling=false;
      return;
    }
    if(!z.rolling){
      // Just holding forward rolls onto the continuous wire. Jumping or
      // deliberately dropping through the roof follows the old route.
      if(p.surface===L&&p.x>x-251&&p.x<x-36&&!p.duration){
        caption(s,a,direction('right','→')+'   Ride the line   ·   '+key('jump')+' to vault');
      }
      if(prev!==L||i.move<.18||p.vx<87||p.x<x||p.x>x+62||abs(p.y-L.y)>28)return;
      z.rolling=true;z.speed=max(484,p.vx);z.prev=p.x;z.charge=0;
      accent(s,a,x,L.y,'burst',gold);
      s.emit('latch',{x,y:L.y});
    }
    const u=clamp((p.x-x)/w);
    const slope=(ropeY(z,u+.005)-ropeY(z,u-.005))/(w*.01);
    const coasting=(i.move||0)<.18,target=(coasting?405:654)+350*clamp(slope,-.25,.35);
    // Advance only the speed beyond the ordinary step. Wind, slope and
    // hand steering change it continuously; no position jump on entry.
    z.speed+=clamp(target-z.speed,-740*dt,1190*dt);
    p.x=max(p.x,z.prev+z.speed*dt);z.prev=p.x;
    if(p.x>=R.x+4){
      z.rolling=false;
      Object.assign(p,{ground:true,surface:R,y:R.y,vy:0,drift:0,airDash:true,airJump:true,
        coyote:.112,landingSpeed:220,landTime:0});
      if(!p.duration)p.action='run';
      if(!z.spent){
        z.spent=true;z.pulse=s.time;
        p.energy=min(p.maxEnergy,p.energy+18);p.dashCd=0;
        accent(s,a,p.x,p.y,'burst');
        s.emit('latch',{x:p.x,y:p.y});
      }
      return;
    }
    const pos=clamp((p.x-x)/w),y=ropeY(z,pos);
    Object.assign(z.span,{x,w,y});
    Object.assign(p,{ground:true,surface:z.span,y,vy:0,airJump:true,airDash:true,
      coyote:.112,drift:0,skyline:true,roll:1});
    // The next simulation frame restores the stance before hit tests.
    if(!p.duration){p.action='dash';p.progress=.55+.12*pos}
    z.charge=pos;
  }
  function wireArt(c,s,z,t){
    const L=z.left,R=z.right,x=L.x+L.w-5,w=R.x+4-x;
    if(L.goneUntil||R.goneUntil)return;
    const hot=z.rolling||t-z.pulse<.52;
    c.save();
    if(z.saddle)for(const u of [5/18,16/18]){
      const px=x+w*u,py=ropeY(z,u)+13,dx=px<z.saddle.x?z.saddle.x+12:z.saddle.x+z.saddle.w-12;
      line(c,ink,8,dx,z.saddle.y+5,px,py);
      line(c,copper,4,dx,z.saddle.y+5,px,py);
      line(c,gold,1.2,dx-1,z.saddle.y+5,px-1,py);
      disc(c,px,py,10,t*1.7,hot);
    }
    const pts=[];
    for(let j=0;j<=18;j++)pts.push(x+w*j/18,ropeY(z,j/18)+4);
    line(c,ink,8,...pts);line(c,'#835344',4,...pts);
    line(c,hot?aqua:'#ffe3a7',1.65,...pts);
    for(const side of [0,1]){
      c.save();c.translate(x+side*w,ropeY(z,side));
      const flip=side?-1:1;
      c.scale(flip,1);
      path(c,metal(c,-2,32,gold,copper,ink),ink,2.4,-39,0,5,-1,7,12,-20,29,-44,26);
      line(c,ink,4,-36,4,-21,16,-4,5);
      rosette(c,-7,11,10,t,hot);
      stud(c,-35,17,3);c.restore();
    }
    for(let j=1;j<=3;j++){
      const u=.25*j,px=x+w*u,py=ropeY(z,u)+4;
      c.save();c.translate(px,py);
      const live=hot&&z.charge>u;
      const flutter=sin(t*4.8+j*1.73)*6;
      line(c,ink,4,-4,-3,4,12);
      path(c,live?aqua:j===2?'#9a2638':'#245967',ink,1.4,-5,8,7,8,3+flutter,37,-3+flutter,32,-9+flutter,43);
      line(c,gold,1.4,-4,16,6,16);
      stud(c,0,4,2.7);c.restore();
    }
    // A travelling glint shows the downhill direction from a distance.
    const u=(t*.71)%1;
    const xx=hot?s.p.x:x+w*u,yy=hot?s.p.y:ropeY(z,u);
    if(z.rolling){
      line(c,ink,5,xx-30,yy-1,xx+19,yy-1);
      line(c,aqua,2.4,xx-32,yy-2,xx+19,yy-2);
      for(let k=0;k<8;k++){
        const q=(t*3.74+k*.61)%1;
        const px=xx-9-q*(69+4*k),py=yy-4-sin(PI*q)*k*5+q*q*16;
        line(c,k%2?aqua:ivory,1.6,px,py,px+7,py-1);
      }
    }
    if(!hot||z.rolling)shine(c,xx,yy,hot?43:20,hot?aqua:gold);
    c.restore();
  }
  function cultivate(s){
    const pieces=[];
    for(const [type,start,end,x,y] of stretches[s.index]){
      const zone={type,start,end,x,y};
      pieces.push(zone);
      if(type==='lock'){
        // Hanging turnstile triggers one measured returnable pulse.
        zone.ready=false;zone.ball=null;
        continue;
      }
      if(type==='zip'){
        zone.rail=s.rails.find(r=>r.x>start&&r.x<end);
        continue;
      }
      const kinds={train:'tram',surf:'skiff',wind:'awning',ice:'glass'};
      zone.decks=s.rides.filter(b=>b.kind===kinds[type]&&b.startX>=start&&b.startX<end);
      if(type==='train'){
        const b=zone.decks[0];
        zone.bars=(s.index===0?[.41,.76]:[.36,.62,.88]).map(u=>({
          x:b.startX+b.w*.5+b.travel*u,y:b.startY-122,used:false
        }));
      }
    }
    for(const x of chimes[s.index]){
      const hook=s.level.hooks.find(h=>h.x===x&&h.track==null);
      if(!hook)continue;
      const bells=[-1,1].map(side=>({x:x+side*140,y:hook.y+(side<0?76:112)}));
      pieces.push({type:'bells',hook,bells,start:x-573,end:hook.right.x+min(734,hook.right.w)});
    }
    return {pieces,sky:lineAt(s),fx:[],wind:0,prompt:null};
  }
  function accent(s,a,x,y,kind,color=aqua,tx=0,ty=0){
    a.fx.push({x,y,tx,ty,time:s.time,color,kind});
  }
  function caption(s,a,text,duration=.15,good=false){
    if(a.praiseUntil>s.time&&!good)return;
    a.prompt=text;a.until=s.time+duration;
    if(good){a.praiseUntil=a.until;a.tone=good==='miss'?red:aqua}
  }
  function flow(s,a,x,y,title){
    const p=s.p;
    p.energy=min(p.maxEnergy,p.energy+28);
    p.regenWait=0;p.dashCd=0;p.airDash=true;
    accent(s,a,x,y,'burst');
    caption(s,a,title,.83,true);
    s.emit('bell',{x,y,face:p.face});
  }
  function sweep(s,z,a,x,y,range,ox=x,oy=y-70){
    let count=0;
    for(const e of s.enemies){
      if(e.boss||e.hp<=0||e.x<z.start||e.x>z.end||abs(e.x-x)>range||abs(e.y-y)>261||
          (s.gate&&e.x>s.gate.x))continue;
      if(e.action==='stunned'&&e.duration-e.actionTime>1.5)continue;
      const dir=sign(e.x-x)||1;
      Object.assign(e,{action:'stunned',duration:1.5,actionTime:0,progress:0,vx:0,
        hitCombo:0,hitCrossCut:false,hitPlunge:false,hitPassCut:false,hitRiposte:false,hitAir:false,hitHigh:false,
        flash:.08,hitDir:dir,hitPower:133,hitAt:s.time,hitSource:'cargo',push:dir*122,sentry:null});
      const cy=centerOf(e);
      accent(s,a,ox,oy,'arc',aqua,e.x,cy);
      accent(s,a,e.x,cy,'burst',gold);
      count++;
    }
    return count;
  }
  const centerOf=e=>e.y-e.stats.height*.52;
  function trainRide(s,z,a,i,dt){
    const p=s.p,b=z.decks[0];
    if(b.dir!==1||!b.active||b.docked)return;
    const grounded=p.surface===b;
    if(grounded&&i.down&&!p.duration&&!i.attack&&!i.bow&&!i.jump){
      // A roof skid keeps the knees under the live collector.
      a.skid=.09;
      if(p.action==='idle'||p.action==='run'){p.action='dash';p.progress=.62}
    }
    a.skid=max(0,(a.skid||0)-dt);
    const bar=z.bars.find(o=>!o.used&&o.x>p.x-69);
    if(!bar)return;
    const d=bar.x-p.x;
    if(d<692)caption(s,a,'Live rail   ·   Hold '+down()+' to slide   /   '+key('parry')+' to reflect');
    if(d>38||abs(p.y-b.y)>147)return;
    const parry=p.action==='parry',duck=p.action==='dash'||a.skid;
    bar.used=true;bar.at=s.time;
    if(parry||duck){
      bar.pass=true;
      flow(s,a,p.x,p.y-63,parry?'Current returned   ·   Arc strike':'Clean slide   ·   Dash restored');
      if(parry){
        sweep(s,z,a,p.x+296,p.y,548,bar.x,bar.y);
        accent(s,a,p.x,p.y-94,'arc',gold,p.x+413,p.y-211);
      }
    }else{
      const loss=min(13,p.energy);
      p.energy-=loss;
      p.regenWait=max(p.regenWait,.68);
      accent(s,a,p.x,p.y-96,'burst',red);
      caption(s,a,loss>=1?'Static drain   ·   −'+Math.floor(loss)+' energy':'Static drain',.62,'miss');
      s.emit('guard',{x:p.x,y:p.y-99,face:1});
    }
  }
  function wire(s,z,a,i,dt){
    const p=s.p,h=p.hook,r=z.rail;
    if(!r)return;
    if(h&&h.rail===r&&p.face>0){
      // Upper fork. Transfer as the trolley crosses the two bright clamps.
      const u=(h.x-r.x)/(r.x2-r.x);
      if(!h.branch&&u<.64)caption(s,a,up()+'   Take the upper wire');
      if(i.up&&u>.14&&u<.64)h.branch=true;
      if(h.branch){
        const lift=103*sin(PI*clamp((u-.14)/.86))**2;
        const amount=min(1,(h.branchAge||0)*8);
        h.branchAge=(h.branchAge||0)+dt;
        h.y-=lift*amount;p.y-=lift*amount;
        r.carY=h.y;
        if(!z.tripped&&u>.55){
          z.tripped=true;
          flow(s,a,h.x,h.y,'Live wire   ·   Landing shock');
          accent(s,a,h.x,h.y,'arc',aqua,r.x2,r.right.y);
          sweep(s,z,a,r.x2+275,r.right.y,455,r.x2,r.right.y);
          p.invulnerable=max(p.invulnerable,.46);
        }
      }
    }else if(p.surface===r.left&&r.x-p.x<319&&r.x-p.x>0){
      caption(s,a,key('grapple')+'   Cable   ·   Then hold '+up()+' for the high wire');
    }
  }
  function pane(s,z,a,i,dt,prev){
    const p=s.p,b=p.surface;
    if(b?.kind==='glass'&&z.decks.includes(b)&&!b.goneUntil){
      const lip=b.x+b.w-p.x;
      if(!p.duration&&i.move>.2&&i.up&&!i.attack&&!i.grapple&&!i.bow){
        b.slide=true;
        p.drift=335;
        p.dashCd=0;p.action='dash';p.progress=.58;
        b.skim=s.time;
        if(lip<114)caption(s,a,key('jump')+'   Vault off the lip');
      }else if(!b.slide)caption(s,a,up()+' + '+direction('right','→')+'   Skate the glass');
    }
    if(prev?.slide&&s.time-prev.skim<.09&&p.surface!==prev&&!p.hook){
      prev.slide=false;
      // Ride a wedge of fragments. The launch follows the panel you came
      // from; it cannot reverse a jump, dash or an intentional drop.
      if(i.jump&&p.vy<0){
        p.drift=max(308,p.drift);
        flow(s,a,p.x,p.y,'Glass vault   ·   Dash restored');
        if(!prev.goneUntil)prev.stress=s.time-.685;
      }else if(!i.down&&p.vy>=0&&!p.ground&&p.vx>0&&p.action!=='hurt'){
        p.vy=-481;p.drift=260;p.jumpTime=0;p.action='jump';
        accent(s,a,p.x,p.y,'burst',aqua);
      }
    }
  }
  function column(s,z,a,i,dt,prev){
    const p=s.p,wind=z.type==='wind';
    const b=z.decks.find(q=>p.x>=q.x-38&&p.x<=q.x+q.w+38);
    if(b&&b.y-p.y<301&&b.y-p.y>-70){
      if(wind&&!a.stream&&!b.spent)caption(s,a,'Hold '+up()+' in the silk draft');
      if(!wind&&p.surface===b&&!b.spent)caption(s,a,up()+' + '+key('jump')+'   Ride the spout');
    }
    const launching=i.up&&i.jump&&prev&&z.decks.includes(prev)&&p.vy<0;
    if(!p.hook&&!p.ground&&p.action!=='hurt'&&!p.duration&&
      (launching||wind&&i.up&&b&&b.y-p.y>0&&p.vy>=0&&!b.spent)){
      const source=launching?prev:b;
      if(!source.spent){
        source.spent=true;
        a.stream=source;a.rise=s.time;
        p.skyline=true;p.liftScale=1;
        const ceiling=max(108,180-p.frameLift);
        p.vy=-min(wind?850:1250,Math.sqrt(max(0,p.y-ceiling)*4100));
        p.drift=max(202,p.drift);p.airJump=true;p.airDash=true;
        if(wind){p.canopy=true;p.canopyStart=p.swingId}
        source.launch=s.time;
        flow(s,a,p.x,p.y,wind?'Silk draft   ·   Hold '+up()+' to glide':'Crest jump   ·   Dash and leap restored');
      }
    }
    // Raise the cloak to sail above the hanging garden. Release to drop,
    // or take a diving slash to land amidst foes on the stone deck.
    if(wind&&a.stream&&p.canopy&&i.up&&!p.ground&&!p.hook&&!p.duration&&
        p.vy>0&&s.time-a.rise<1.16&&!i.down&&!i.attack&&!i.bow){
      p.vy=min(108,p.vy);
      p.drift=121*sign(i.move||0);
      a.sail=s.time;
      caption(s,a,down()+' + '+key('attack')+'   Diving cut');
    }
    if(a.stream&&(p.ground||p.hook||s.time-a.rise>1.5))a.stream=null;
  }
  function locks(s,z,a,i,dt){
    const p=s.p;
    if(z.done)return;
    // The trap is live on approach. Ducking past the pulse preserves health.
    // A clean parry turns the shot into a bolt through the guard line.
    if(!z.ready&&p.x>=z.start&&p.x<z.x+26&&!p.hook){
      z.ready=true;z.at=s.time;
    }
    if(!z.ready)return;
    const age=s.time-z.at;
    if(!z.ball){
      if(age<.61){
        caption(s,a,'Pulse gate   ·   '+key('parry')+' to return, '+key('dash')+' to pass');
        return;
      }
      z.ball={x:max(p.x+230,z.x+77),y:p.y-93};
      accent(s,a,z.x,z.y-191,'arc',red,z.ball.x,z.ball.y);
    }
    const q=z.ball;
    q.x-=451*dt;
    if(q.x-p.x>44){
      caption(s,a,key('parry')+'   Return the pulse');
      return;
    }
    z.done=true;
    if(p.action==='parry'&&abs(q.y-p.y+83)<114){
      p.counterAt=s.time;p.riposteUntil=s.time+.75;p.counterFace=1;
      sweep(s,z,a,p.x+217,p.y,448,p.x,p.y-79);
      accent(s,a,p.x,p.y-79,'arc',gold,z.x,z.y-173);
      flow(s,a,p.x,p.y-80,'Pulse returned   ·   Counter ready');
    }else if((p.action==='dash'||abs(q.y-p.y+85)>76)){
      flow(s,a,p.x,p.y-80,'Pulse evaded   ·   Dash restored');
    }else{
      const loss=min(18,p.energy);
      p.energy-=loss;
      p.regenWait=.81;
      accent(s,a,p.x,p.y-81,'burst',red);
      caption(s,a,loss>=1?'Static drain   ·   −'+Math.floor(loss)+' energy':'Static drain',.64,'miss');
    }
  }
  function ringing(s,z,a,i){
    const p=s.p,h=p.hook;
    if(z.hit)return;
    if(!h||h.x!==z.hook.x||p.face<0||s.tech?.pull){
      if(!h&&p.ground&&p.x<z.hook.x&&z.hook.x-p.x<=534)
        caption(s,a,key('grapple')+'   Swing   ·   Tap '+key('attack')+' at each bell');
      return;
    }
    if(!h.bells){
      h.bells={last:false,n:0};
      for(const bell of z.bells)bell.struck=false;
    }
    const b=h.bells;
    const tap=i.attack&&!b.last;
    b.last=!!i.attack;
    const bell=z.bells[b.n],dx=bell.x-p.x;
    if(dx< -128){bell.live=false;return}
    bell.live=dx<=205;
    if(bell.live){
      caption(s,a,key('attack')+(b.n?'    Second bell!':'    Cut the first bell!'));
      if(!tap)return;
      b.n++;bell.struck=true;bell.at=s.time;bell.live=false;
      p.inputStrike=0;
      accent(s,a,p.x,p.y-66,'slash',gold,bell.x,bell.y);
      accent(s,a,bell.x,bell.y,'burst',gold);
      if(b.n===1){
        s.emit('bell',{x:bell.x,y:bell.y,face:1});
      }else{
        z.hit=true;
        flow(s,a,bell.x,bell.y,'Twin bells   ·   Shock wave');
        accent(s,a,z.bells[0].x,z.bells[0].y,'arc',aqua,bell.x,bell.y);
        const end=z.hook.right;
        if(!sweep(s,z,a,end.x+364,end.y,374,bell.x,bell.y)){
          accent(s,a,bell.x,bell.y,'arc',gold,end.x+364,end.y);
          accent(s,a,end.x+364,end.y,'burst',aqua);
        }
      }
    }else caption(s,a,key('attack')+'    Two bells   ·   '+b.n+'/2');
  }
  const handle={train:trainRide,zip:wire,wind:column,ice:pane,surf:column,lock:locks,bells:ringing};
  // A grounded drop remains a plain drop. Only cutting during its first
  // beat opens the return edge. The landing sweep shares the original
  // strike id, armour rules, recoil and damage; a guard is never hit twice.
  function ambushFloor(s,p,b){
    if(!b?.thin||b.travel||b.goneUntil||!['crane','balcony','sign','sling'].includes(b.kind))return;
    if(p.duration||p.hook||s.signal?.visible||s.arriving||s.lockX!=null)return;
    for(const e of s.enemies){
      const f=e.surface;
      if(!f||f.thin||e.hp<=0||e.boss||abs(e.x-p.x)>142||abs(e.y-f.y)>20||
        f.y-b.y<144||f.y-b.y>420||p.x<f.x+110||p.x>f.x+f.w-110||s.gate&&e.x>s.gate.x)continue;
      if(!s.rides.some(o=>o!==b&&!o.goneUntil&&o.thin&&o.y>b.y&&o.y<f.y&&
        o.x-85<p.x&&o.x+o.w+85>p.x))return f;
    }
  }
  function ambush(s,a,i,prev){
    const p=s.p;
    if(a.perch&&a.perch===prev&&i.down&&i.jump&&!p.ground&&p.vy>0){
      a.drop={floor:a.floor,x:p.x,y:prev.y,at:s.time};
      a.until=0;
    }
    a.perch=null;
    const d=a.drop;
    if(d){
      if(p.hook||p.vy<0||p.action==='hurt'||p.duration&&p.action!=='attack'||s.time-d.at>.64||abs(d.x-p.x)>186){
        a.drop=null;
        return;
      }
      if(!d.swing&&p.action==='attack'&&p.plungeSwing===p.swingId){
        d.swing=p.swingId;a.learnedDrop=true;
        accent(s,a,d.x,d.y,'burst',gold);
      }
      if(!p.ground)return;
      a.drop=null;
      if(!d.swing||p.surface!==d.floor||p.action!=='attack'||d.swing!==p.swingId)return;
      let hit=false;
      for(const e of s.enemies){
        if(e.surface!==d.floor||e.boss||abs(e.y-p.y)>28||abs(e.x-p.x)>147||s.gate&&e.x>s.gate.x)continue;
        if(e.lastSwing===d.swing){hit=true;continue}
        if(e.hp<=0)continue;
        const dir=sign(e.x-p.x)||p.face,hp=e.hp;
        e.lastSwing=d.swing;
        sim.wound(s,e,3,dir,411,'blade');
        if(e.hp<hp)hit=true;
      }
      for(const dir of [-1,1])accent(s,a,p.x,p.y-45,'slash',gold,p.x+dir*132,p.y-56);
      if(hit){
        p.dashCd=0;
        accent(s,a,p.x,p.y-32,'burst',aqua);
        caption(s,a,'Ambush   ·   Dash restored',.66,true);
      }
      return;
    }
    if(p.ground&&!a.sky?.rolling){
      const f=ambushFloor(s,p,p.surface);
      if(f){
        a.perch=p.surface;a.floor=f;
        if(!a.learnedDrop)caption(s,a,down()+' + '+key('jump')+'   then   '+key('attack')+'   Ambush',.23);
      }
    }
  }
  function ambushArt(c,s,a){
    const d=a.drop;
    if(!d?.swing)return;
    const p=s.p;
    c.save();
    for(let j=-1;j<=1;j++){
      const x=32*j;
      const h=(p.y-d.y)*(.48+.16*j);
      c.beginPath();
      c.moveTo(d.x+x*1.4,p.y-87-h);
      c.quadraticCurveTo(p.x+x*.5,p.y-81-h*.26,p.x+x,p.y-24);
      c.lineTo(p.x+x+4,p.y-44);
      c.closePath();c.fillStyle=j===0?'#ffffdbe6':'#fca353bf';c.fill();
    }
    c.restore();
  }
  function routeStep(s,input,dt,prev){
    if(!stretches[s.index]||s.done||s.p.hp<=0||s.machine?.active||s.boss||s.journey?.active)return;
    const a=s.streetWorks||(s.streetWorks=cultivate(s));
    if(a.fx.length&&s.time-a.fx[0].time>.6)a.fx.shift();
    if(a.sky)glideWire(s,a,a.sky,input,dt,prev);
    ambush(s,a,input,prev);
    for(const z of a.pieces){
      if(s.p.x<z.start||s.p.x>z.end)continue;
      handle[z.type](s,z,a,input,dt,prev);
    }
  }
  function collector(c,bar,t){
    c.save();c.translate(bar.x,bar.y);
    const hot=bar.used?(bar.pass?aqua:'#af7960'):'#ff7446';
    const lift=bar.used?ease((t-bar.at)/.25)*96:0;
    c.translate(0,-lift);
    for(const d of [-1,1]){
      cable(c,d*19,-920,d*32,-39);
      disc(c,d*32,-39,9,1.2*t,false);
      line(c,ink,6,d*32,-32,d*19,-6);
      line(c,gold,2,d*32,-32,d*19,-6);
    }
    path(c,metal(c,-34,32,'#f2c371','#43384a',ink),ink,3,-43,-34,43,-34,23,-6,-23,-6);
    for(let x=-19;x<=19;x+=9)line(c,gold,1.5,x-4,-25,x,-19,x+4,-25);
    disc(c,0,-14,12,1.4*t,bar.pass);
    for(const d of [-1,1]){
      lamp(c,d*29,-10,6,t,hot);
      line(c,hot,3,d*25,0,d*13,13,0,4);
    }
    shine(c,0,5,44,hot);
    c.restore();
  }
  function booster(c,b,air,t){
    const at=b.launch!=null?t-b.launch:9;
    const gust=at<.73?sin(PI*at/.73):0;
    c.save();c.translate(b.x+b.w*.5,b.y);
    // Diffuse light trapped in the mist; avoid solid edges over the skyline.
    c.save();
    c.scale(b.w*.49,112+gust*105);
    const g=c.createRadialGradient(0,-.1,0,0,-.1,1);
    g.addColorStop(0,air?'#ffd7906f':'#68fff968');
    g.addColorStop(.58,air?'#f4892828':'#3bccfa25');
    g.addColorStop(1,air?'#fb923100':'#429cff00');
    c.fillStyle=g;c.fillRect(-1,-1.1,2,1.44);c.restore();
    if(!air){
      for(let pass=0;pass<3;pass++){
        const h=(t*.92+pass*.31)%1;
        c.globalAlpha=1-h;
        for(const d of [-1,1]){
          const points=[];
          for(let n=0;n<=9;n++){
            const u=n/9,phase=u*PI;
            points.push(d*(20+b.w*(.08+h*.24)*u),-4-sin(phase)*(22+gust*94)*h*1.45+u*4);
          }
          line(c,'#31a6b8',3,...points);line(c,'#ddfffb',1.3,...points);
        }
      }
    }
    for(let j=0;j<15;j++){
      const u=(t*(.46+(j%4)*.14)+j*.239)%1;
      const x=b.w*.38*sin(j*13.7)+u*sin(j)*19,y=-u*(148+gust*162);
      c.globalAlpha=.8*(1-u);
      if(air){
        c.save();c.translate(x,y);c.rotate(j+u*4);
        path(c,j%3?'#feaf5a':'#e5442c','#863f34',1,-6,1,-1,-3,6,0,2,3);
        line(c,ivory,1,-5,1,2,0);
        c.restore();
      }else{
        line(c,aqua,2,x,y,x+sin(j)*7,y+13);
        ring(c,x,y,2.4,ivory);
      }
    }
    c.globalAlpha=1;
    for(let j=0;j<2;j++){
      const q=(t*.86+j*.5)%1;
      c.globalAlpha=1-q;
      line(c,ink,6,-11,-21-q*53,0,-29-q*53,11,-21-q*53);
      line(c,air?gold:aqua,3,-11,-21-q*53,0,-29-q*53,11,-21-q*53);
    }
    c.restore();
  }
  function branch(c,z,t){
    const r=z.rail;if(!r)return;
    const path=[];
    for(let j=0;j<=36;j++){
      const v=j/36,u=.14+.86*v;
      path.push(mix(r.x,r.x2,u),mix(r.y,r.y2,u)-103*sin(PI*v)**2);
    }
    line(c,ink,6,...path);line(c,copper,4,...path);line(c,gold,1.5,...path);
    for(let j=5;j<=28;j+=4){
      const x=path[j*2],y=path[j*2+1];
      line(c,ink,4,x,y,x,mix(r.y,r.y2,(x-r.x)/(r.x2-r.x)));
      line(c,'#7b5a48',1.3,x,y,x,mix(r.y,r.y2,(x-r.x)/(r.x2-r.x)));
      stud(c,x,y,3);
    }
    for(const j of [0,18,36]){
      const x=path[j*2],y=path[j*2+1];
      disc(c,x,y,j===18?23:15,t*2,!z.tripped);
      if(j===18&&!z.tripped)shine(c,x,y,46,aqua);
    }
  }
  function gateLamp(c,z,t){
    const x=z.x,y=z.y-201;
    cable(c,x,-250,x,y);
    corona(c,x,y,t*.37);
    if(!z.done){
      const flash=z.ready?7:2;
      ring(c,x,y,54,null,red,2.2,0,PI*(1.1+.9*sin(flash*t)));
      shine(c,x,y,45,'#f85f35');
      if(z.ball){
        const b=z.ball;
        line(c,red,4,b.x,b.y,b.x+50,b.y);
        disc(c,b.x,b.y,13,t*7,false);shine(c,b.x,b.y,49,red);
      }
    }
  }
  function twin(c,z,t,p){
    for(const v of z.bells){
      const u=v.struck?clamp((t-v.at)/.6):0;
      const ready=v.live&&!v.struck&&p.hook?.x===z.hook.x&&abs(p.x-v.x)<206;
      const light=v.struck?aqua:ready?'#ffe169':'#ff8646';
      c.save();
      cable(c,v.x,-266,v.x,v.y-39);
      c.translate(v.x,v.y-39);
      c.rotate(v.struck?-.69*sin(u*12)*(1-u):.049*sin(t*2+v.x));
      c.translate(0,39);
      line(c,ink,7,0,-42,0,36);
      line(c,gold,2,0,-42,0,36);
      ring(c,0,-35,7,blue,gold,2);
      path(c,metal(c,-28,48,gold,copper,ink,'#973733',ink),ink,3,
        -27,14,-20,6,-15,-18,-7,-26,7,-26,15,-18,20,6,27,14,21,18,-21,18);
      for(const d of [-1,1]){
        line(c,gold,1.6,0,-23,12*d,-13,16*d,5,21*d,9);
        line(c,copper,1,0,-20,d*8,0,0,7);
      }
      disc(c,0,-5,11,t*.67,v.struck);
      line(c,light,2,-22,11,0,13,22,11);
      line(c,gold,1,-19,16,19,16);
      lamp(c,0,25,6,t,light);
      for(let d=-1;d<=1;d++){
        path(c,d?copper:red,ink,1,d*2,30,d*4+3,34,d*6+sin(t*4+d)*3,48,d*4-3,33);
      }
      if(ready){
        shine(c,0,2,53,light);
        for(let j=0;j<4;j++){
          const angle=PI*j*.5+t*1.4;
          ring(c,0,0,37,null,ink,5,angle,angle+1);
          ring(c,0,0,37,null,ivory,2.3,angle,angle+1);
        }
      }
      c.restore();
    }
  }
  function traces(c,a,t){
    for(const f of a.fx){
      const u=clamp((t-f.time)/.52);
      if(u>=1)continue;
      c.save();c.globalAlpha=1-u;
      if(f.kind==='slash'){
        c.translate(f.x,f.y);c.rotate(atan2(f.ty-f.y,f.tx-f.x));
        const r=hypot(f.ty-f.y,f.tx-f.x);
        c.globalAlpha=1-clamp(u*2.5);
        c.beginPath();c.moveTo(-32,38);
        c.quadraticCurveTo(r*.68,38,r+36,-55);
        c.quadraticCurveTo(r*.7,9,-32,38);
        c.fillStyle=ivory;c.fill();c.strokeStyle=f.color;c.lineWidth=2;c.stroke();
      }else if(f.kind==='arc'){
        const pts=[],length=hypot(f.x-f.tx,f.y-f.ty),n=clamp(Math.ceil(length/18),6,44);
        for(let j=0;j<=n;j++){
          const v=j/n,w=sin(PI*v)*min(1,length/235);
          const jy=w*(sin(j*14.4+t*61)*13+sin(j*28.7-t*38)*6+cos(j*1.4+t*29)*8);
          pts.push(mix(f.x,f.tx,v)+w*(j%2===0?-4:4),mix(f.y,f.ty,v)+jy);
        }
        line(c,f.color+'36',12,...pts);line(c,f.color,4,...pts);line(c,ivory,1.8,...pts);
        for(let k=8;k<pts.length-7;k+=14){
          const x=pts[k],y=pts[k+1],d=k%4?1:-1,reach=19+sin(t*31+k)*17;
          line(c,f.color,1.5,x,y,x+reach,y+15*d,x+reach-6,y+20*d,x+reach+13,y+27*d);
        }
        shine(c,f.tx,f.ty,41,f.color);
      }else{
        c.translate(f.x,f.y);shine(c,0,0,92,f.color);
        for(let j=0;j<12;j++){
          c.rotate(PI/6);
          line(c,f.color,2,15+u*69,0,29+u*(79+j%4*6),0);
        }
      }
      c.restore();
    }
  }
  function streetArt(c,s,cam){
    const a=s.streetWorks;
    if(!a||s.machine?.active||s.journey?.active)return;
    const t=s.time;
    if(a.sky&&a.sky.left.x<cam+1360&&a.sky.right.x>cam-115)wireArt(c,s,a.sky,t);
    ambushArt(c,s,a);
    for(const z of a.pieces){
      if(z.start>cam+1420||z.end<cam-200)continue;
      if(z.type==='train'){
        for(const bar of z.bars)if(!hidden(bar.x,cam))collector(c,bar,t);
      }else if(z.type==='zip')branch(c,z,t);
      else if(z.type==='lock')gateLamp(c,z,t);
      else if(z.type==='bells')twin(c,z,t,s.p);
      else for(const b of z.decks){
        if(hidden(b.x+b.w/2,cam))continue;
        if(z.type==='ice'){
          if(b.goneUntil)continue;
          for(let j=0;j<3;j++){
            const x=b.x+b.w-67+j*17,y=b.y+6;
            c.globalAlpha=.5+.4*cos(j-t*7);
            line(c,ink,4,x,y-5,x+6,y,x,y+6);line(c,aqua,2.5,x,y-5,x+6,y,x,y+6);
          }
          c.globalAlpha=1;
          if(b.skim&&t-b.skim<.2)shine(c,s.p.x,s.p.y,64,aqua);
        }else if(!b.spent||t-b.launch<.72)booster(c,b,z.type==='wind',t);
      }
    }
    if(a.sail!=null&&t-a.sail<.17){
      const p=s.p;
      c.save();c.translate(p.x,p.y-85);c.scale(p.face,1);c.globalAlpha=1-(t-a.sail)/.17;
      for(let j=0;j<4;j++){
        const k=sin(t*7+j);
        line(c,j%2?ivory:gold,1.3,-54,-40+j*18,-92,-27+j*14+k*9,-154,-39+j*16+k*16);
        path(c,j%2?gold:red,ink,.8,-154,-39+j*16+k*16,-165,-42+j*16+k*16,-174,-35+j*16+k*16);
      }
      c.restore();
    }
    traces(c,a,t);
  }
  const fairStep=sim.update;
  sim.update=function(s,input,dt){
    const prev=s.p.surface;
    // Crouching uses the low dash silhouette on screen. Restore the true
    // stance before controls so the skid never confers dash invulnerability.
    if(s.p.action==='dash'&&!s.p.duration&&s.streetWorks){s.p.action='idle';s.p.progress=0}
    // Let go of Down once through the roof. A fresh attack still dives.
    const d=s.streetWorks?.drop;
    if(d&&!d.swing&&s.time-d.at<.32&&!s.p.ground&&input.attack&&!input.up&&
      !input.jump&&!s.p.hook&&s.p.vy>0&&!s.p.duration)input={...input,down:true};
    fairStep(s,input,dt);
    if(dt>0)routeStep(s,input,dt,prev);
  };
  window.RainMachines={draw,front,at};
})();
