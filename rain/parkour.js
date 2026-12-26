/* Traversal set pieces shared by both chapters: simulation, camera lift and drawing. */
(() => {
  'use strict';
  const sim=window.RainSim,park=window.RainParkour||(window.RainParkour={});
  const {abs,min,max,sin,cos,atan2,hypot,exp,sqrt,sign,PI}=Math;
  const clamp=(x,lo=0,hi=1)=>min(hi,max(lo,x));
  const GRAVITY=2200;

  /* ---------- Vertical camera ----------
     The lens rests on the deck underfoot, never on the bobbing body. A jump
     inside the frame does not move it. Climbing opens the view upward and a
     fall leads down to the deck that will catch the ronin. */
  function resting(s,b,y){
    const base=s.p.baseLift;
    const deck=s.b1||s.boss?.surface; // a duel is framed on its floor, not on his gallery
    if(s.lockX!=null&&deck)return clamp(base,560-deck.y,640-deck.y);
    const g=y+base;
    if(g>640)return 640-y;
    if(g>=470)return base;
    // Open the sky, but keep the storey below in frame when there is one.
    if(b&&b.lensBelow===undefined){
      let low=Infinity;
      for(const o of s.surfaces){
        const d=o.y-y;
        if(d>70&&d<=430&&o.x<b.x+b.w+260&&o.x+o.w>b.x-160)low=min(low,o.y);
      }
      b.lensBelow=low;
    }
    const low=b?.lensBelow??Infinity;
    return max(base,min(490-y,low<Infinity?694-low:Infinity),285-y);
  }
  function landing(s){
    const p=s.p;
    let best=null,by=Infinity;
    for(const b of s.surfaces){
      if(b.goneUntil)continue;
      const h=max(0,b.y-p.y);
      const t=(sqrt(p.vy*p.vy+2*GRAVITY*h)-p.vy)/GRAVITY,x=p.x+p.vx*min(t,.6);
      if(x<b.x-30||x>b.x+b.w+30)continue;
      const y=deckY(b,x);
      if(y>p.y-4&&y<by){best=b;by=y}
    }
    return best&&{b:best,y:by};
  }
  function lens(s,dt){
    const p=s.p,base=p.baseLift;
    const fresh=!p.lens;
    const c=p.lens||(p.lens={v:0,aim:p.frameLift,y:p.y,free:0});
    // A rescue or a scripted move is a pan, not a hard follow.
    if(abs(p.y-c.y)>70+1500*dt)c.free=.5;
    c.y=p.y;c.free=max(0,c.free-dt);
    let aim=c.aim,span=.36;
    const hung=p.park&&p.park.hang||p.wall||p.hook&&!p.hook.rail;
    if(s.lockX!=null||p.machineMounted)aim=resting(s,null,p.machineMounted?450:p.y);
    else if(p.ground&&p.surface){aim=resting(s,p.surface,p.y);span=.42}
    else if(hung){
      if(p.y+base<470)aim=max(aim,min(430-p.y,aim+260));
      if(p.vy>120)aim=min(aim,max(min(base,640-p.y),520-p.y-p.vy*.2));
      aim=clamp(aim,240-p.y,600-p.y);
    }else{
      if(p.vy>240){
        const to=landing(s);
        if(to){aim=resting(s,to.b,to.y);aim=min(max(aim,205-p.y),max(600-p.y-p.vy*.16,aim))}
        else aim=min(aim,max(base-40,560-p.y-p.vy*.24));
      }
      // Frame the top of the arc from take-off, not once the head has left.
      const apex=p.vy<0?p.y-p.vy*p.vy/(2*GRAVITY):p.y;
      aim=max(aim,218-apex);
      if(p.y<840)aim=min(aim,max(base-60,620-p.y));
    }
    if(s.arena)aim=window.RainArena.sill(s,aim);
    c.aim=aim;
    const at=p.y+p.frameLift;
    if((at<170||at>650)&&!c.free)span=.17;
    if(fresh&&dt===0||abs(aim-p.frameLift)>1500){p.frameLift=aim;c.v=0;return}
    // Exact critically damped step: identical at 60 and 240 Hz.
    const w=2/span,x=p.frameLift-aim,k=(c.v+w*x)*dt,e=exp(-w*dt);
    c.v=(c.v-w*k)*e;
    let lift=aim+(x+k)*e;
    if(!c.free&&p.hp>0){
      const held=max(lift,118-p.y);
      if(held!==lift){lift=held;c.v=max(c.v,-p.vy)}
    }
    if(abs(lift-aim)<.02&&abs(c.v)<.5){lift=aim;c.v=0}
    p.frameLift=lift;
  }
  /* ---------- Shapes ---------- */
  const TAU=2*PI,HAND=158,RUN=430;
  // A dome springs from a short drum, so its rim can be walked onto.
  const DOME=.8,RIM=sqrt(1-DOME*DOME);
  function deckY(b,x){
    if(b.slope)return b.y+b.slope*clamp((x-b.x)/b.w);
    if(b.dome){const u=DOME*(2*clamp((x-b.x)/b.w)-1);return b.y-b.dome*sqrt(1-u*u)}
    return b.y;
  }
  // Rise over run underfoot, positive when it falls away to the right.
  function grade(b,x){
    if(b.slope)return b.slope/b.w;
    if(b.dome){const u=DOME*(2*clamp((x-b.x)/b.w)-1);return b.dome*u/sqrt(1-u*u)*2*DOME/b.w}
    return 0;
  }
  const approach=(from,to,by)=>from+clamp(to-from,-by,by);
  const ease=u=>{u=clamp(u);return u*u*(3-2*u)};
  const mod=(x,n)=>((x%n)+n)%n;
  const at=p=>({x:p.x,y:p.y,face:p.face});
  // Machinery beyond the edge of the frame runs silently.
  const report=(s,type,d)=>{if(abs(d.x-s.p.x)<980)s.emit(type,d)};

  /* ---------- The light tether ----------
     A cord of light snaps to an anchor, takes up slack inside a tenth of a
     second and slings the ronin past it. The path is a closed curve in time,
     so every frame rate flies the same arc. The exit is always quicker than a
     run; letting go early keeps whatever speed the cord has already given. */
  const REACH=600,HANG=104,FLING=620,LOFT=600;
  function solidAt(s,x,y,h=84){
    for(const b of s.surfaces){
      if(b.thin||b.goneUntil||b.move||b.ride||x<b.x+2||x>b.x+b.w-2)continue;
      const top=deckY(b,x),foot=b.solid?b.y+b.solid:b.y+max(258,800-b.y);
      if(y>top+7&&y-h<foot)return true;
    }
    return false;
  }
  function open(s,x,y,X,Y){
    const n=max(4,Math.ceil(hypot(X-x,Y-y)/46));
    for(let i=1;i<=n;i++)if(solidAt(s,x+(X-x)*i/n,y+(Y-y)*i/n,70))return false;
    return true;
  }
  // The best anchor lies ahead and above: an easy 45 degrees, not the nearest.
  function anchorFor(s,dir){
    const p=s.p;let best=null,score=1e9;
    if(p.hook||p.hp<=0)return null;
    const duel=s.lockX!==null&&s.level.bossKind;
    const pen=s.arena;
    for(const h of s.level.hooks){
      if(duel?(!s.boss||s.boss.hp<=0||h.boss!==s.boss.kind):h.boss)continue;
      const dx=(h.x-p.x)*dir,up=p.y-h.y,d=hypot(dx,up-HANG);
      if(dx<-40||up<(p.ground?40:-96)||up<40&&dx<110||d>REACH||d<60)continue;
      if(pen&&(h.x<pen.x0||h.x>pen.x1))continue;
      if(p.cordAt===h&&s.time-p.cordEnd<.6)continue;
      const q=abs(dx-300)+abs(up-250)*.45+(dx<60?170:0);
      if(q<score&&open(s,p.x,p.y-6,h.x-dir*6,h.y+HANG)){score=q;best=h}
    }
    return best;
  }
  function cast(s,h,dir){
    const p=s.p,vx=p.vx+(p.drift||0),vy=p.ground?-190:max(-620,min(p.vy,460));
    const X=h.x-dir*6,Y=h.y+HANG,d=hypot(X-p.x,Y-p.y);
    const slack=min(.115,.065+d/11000),pull=max(.15,min(.33,d/1750));
    // A foot already moving faster than the cord keeps its own pace.
    const out=max(FLING,min(880,vx*dir+90));
    // The first beat lets the body run on while the cord goes taut.
    const ax=p.x+vx*slack*.86,ay=p.y+vy*slack*.7;
    p.hook={tether:true,x:h.x,y:h.y,skin:h.skin||'',anchor:h,dir,t:0,slack,pull,sx:p.x,sy:p.y,vx,vy,ax,ay,X,Y,
      wx:vx*.72,wy:vy*.4,ox:out*dir,oy:-LOFT,u:0};
    p.ground=false;p.surface=null;p.face=dir;p.coyote=0;p.wall=0;p.drift=0;p.canopy=false;p.park=null;p.pose='';p.flung=0;p.grip=0;
    p.airJump=true;p.airDash=true;p.extraDashUsed=false;p.dashCd=0;p.inputHook=0;p.inputJump=0;p.sheathing=false;
    s.nearHook=null;s.slingOrigin=null;
    // Three anchors without a foot on the ground is a street's own skill.
    p.links=(p.links||0)+1;if(p.links===3)sim.trick(s,'chain',p.x,p.y,dir);
    sim.action(p,'grapple',slack+pull);
    s.emit('tether',{x:p.x,y:p.y,face:dir,targetX:h.x,targetY:h.y,kind:h.skin||'neon',staged:true});
    // Older listeners know the cord by this name.
    s.emit('hook',{x:p.x,y:p.y,face:dir,targetX:h.x,targetY:h.y,rail:false,tether:true});
  }
  function haul(s,dt){
    const p=s.p,h=p.hook,was=h.t,px=p.x,py=p.y;
    h.t=min(h.slack+h.pull,h.t+dt);
    let x,y;
    if(h.t<h.slack){
      const u=h.t/h.slack;x=h.sx+(h.ax-h.sx)*u;y=h.sy+(h.ay-h.sy)*u;
    }else{
      if(was<h.slack)for(const name of ['tethergrab','tetherpull'])s.emit(name,{x:p.x,y:p.y,face:h.dir,targetX:h.x,targetY:h.y,kind:h.skin||'neon'});
      const T=h.pull,u=h.u=(h.t-h.slack)/T,a=u*u,b=a*u,k0=2*b-3*a+1,k1=b-2*a+u,k2=3*a-2*b,k3=b-a;
      x=k0*h.ax+k1*T*h.wx+k2*h.X+k3*T*h.ox;y=k0*h.ay+k1*T*h.wy+k2*h.Y+k3*T*h.oy;
    }
    const stop=solidAt(s,x,y,90);
    p.vx=(x-px)/dt;p.vy=(y-py)/dt;
    if(stop){p.vx=0;p.vy=max(-420,min(p.vy,0));return slip(s,'')}
    p.x=x;p.y=y;p.aim=atan2(h.y-(p.y-106),h.x-p.x);
    const done=h.t>=h.slack+h.pull-1e-9;
    if(done){p.vx=h.ox;p.vy=h.oy;return slip(s,'sling')}
    if(h.t<h.slack)return;
    if(p.inputJump>0){
      p.vx=h.dir*max(470,min(900,abs(p.vx)));p.vy=min(-790,max(-900,p.vy-240));p.inputJump=0;
      slip(s,'jump');
    }else if(p.inputDash>0||p.inputStrike>0&&h.u>.3){
      p.vx=h.dir*max(FLING*.8,min(880,abs(p.vx)));p.vy=max(-LOFT,min(-150,p.vy));slip(s,'cut');
    }
  }
  function slip(s,how){
    const p=s.p,h=p.hook;p.hook=null;p.cordAt=h.anchor;p.cordEnd=s.time;
    p.flung=how?300:0;p.grip=how==='sling'?.1:0;p.jumpCut=false;p.liftScale=1;
    p.jumpTime=0;p.secondJump=how==='sling';p.airJump=true;p.airDash=true;p.extraDashUsed=false;p.dashCd=0;
    p.roll=how==='sling'?0:1;p.rollFace=h.dir;p.rollExit=0;
    p.invulnerable=max(p.invulnerable,.13);
    sim.action(p,p.vy<0?'jump':'fall');
    window.RainWake?.arm(s,h,how);
    s.emit('tetherdrop',{x:p.x,y:p.y,face:h.dir,vx:p.vx,vy:p.vy,how,kind:h.skin||'neon'});
  }
  // A blade that lands in midair pays for the next leap.
  function refresh(s,x,y,kind,pop=true){
    const p=s.p;
    if(p.ground||p.hook||p.freshSwing===p.swingId)return;
    p.freshSwing=p.swingId;p.airJump=true;p.airDash=true;p.extraDashUsed=false;p.dashCd=0;p.cordAt=null;
    if(pop&&p.plungeSwing!==p.swingId)p.vy=min(p.vy,-330);
    p.liftScale=1;p.cuts=(p.cuts||0)+1;if(p.cuts===2)sim.trick(s,'skycut',x,y,p.face);
    s.emit('airslash',{x,y,face:p.face,kind});
  }
  function slashables(s){
    const p=s.p,L=s.lanes?.paper;
    if(!L)return;
    for(const q of L){
      if(q.cut&&s.time-q.cut>q.back){q.cut=0;q.bornAt=s.time}
      if(q.cut||p.action!=='attack'||p.ground||p.progress<.12||p.progress>.62)continue;
      const dx=(q.x-p.x)*p.face,dy=q.y-(p.y-78);
      if(dx<-54||dx>150||abs(dy)>118)continue;
      q.cut=s.time;q.dir=p.face;p.freshSwing=-1;refresh(s,q.x,q.y,q.kind);
    }
  }

  function setup(s){
    s.park=(s.level.park||[]).map((q,id)=>{
      const o={...q,id};
      if(q.type==='swing'){o.theta=q.amp*sin(q.phase+q.x*.0071);o.omega=0;o.w0=sqrt(1500/q.len)}
      return o;
    });
    s.lanes={};
    for(const q of s.park)(s.lanes[q.type]||(s.lanes[q.type]=[])).push(q);
    // A surface with its own clock starts in place, before the first frame.
    for(const b of s.rides)if(b.move)carry(s,b,0);
  }

  /* ---------- Decks with their own motion ---------- */
  function carry(s,b,dt){
    const m=b.move,p=s.p,t=s.time;let on=p.surface===b;
    let x=b.x,y=b.y,jump=false;
    switch(m.type){
      case 'semazen':{
        // The skirt flares on the beat. Its rim is only there while he spins.
        const u=mod(t/m.beat+m.phase,1);
        const k=u<.16?ease(u/.16):u<.62?1:u<.78?1-ease((u-.62)/.16):0;
        b.flare=k;b.spin=(b.spin||0)+dt*(1.6+9*k);
        const w=60+(m.span-60)*k;
        b.w=w;b.x=x=m.cx-w/2;b.opening=u<.2;
        break;
      }
      case 'sink':{
        b.sunk=b.sunk||0;
        if(b.goneUntil){if(t>=b.goneUntil){b.goneUntil=0;b.sunk=m.depth*.55}}
        else{
          const v=on?74+b.sunk*.7:-62;
          b.sunk=clamp(b.sunk+v*dt,0,m.depth);
          if(on&&b.sunk>=m.depth){b.goneUntil=t+1.6;p.coyote=.12;s.emit('splash',{x:b.x+b.w/2,y:b.y,face:p.face,kind:'sink'})}
        }
        y=b.startY+b.sunk+4*sin(t*1.8+b.phase);x=b.startX+7*sin(t*.9+b.phase);
        break;
      }
      case 'crumble':{
        if(b.goneUntil){
          if(t>=b.goneUntil){b.goneUntil=0;b.stress=0;report(s,'crumbleback',{x:b.x+b.w/2,y:b.startY,face:1,kind:b.kind})}
        }else if(b.stress&&t-b.stress>=m.hold){
          b.goneUntil=t+m.back;b.fellAt=t;
          if(on)p.coyote=.13;
          s.emit('crumbled',{x:b.x+b.w/2,y:b.y,face:p.face,kind:b.kind,w:b.w});
        }
        y=b.startY+(b.stress&&!b.goneUntil?ease((t-b.stress)/m.hold)*7:0);
        break;
      }
      case 'stall':{
        const span=m.open+m.shut,u=mod(t+m.phase*span,span);
        // fold: 0 set for business, 1 flat against the wall.
        b.fold=u<m.open?1-ease(u/.16):ease((u-m.open)/.14);
        b.warn=u>m.open-.35&&u<m.open?1-(m.open-u)/.35:0;
        const shut=u>=m.open;
        if(shut&&!b.goneUntil){if(on)p.coyote=.12;report(s,'stall',{x:b.x+b.w/2,y:b.y,face:1,kind:'shut'})}
        if(!shut&&b.goneUntil)report(s,'stall',{x:b.x+b.w/2,y:b.y,face:1,kind:'open'});
        b.goneUntil=shut?t+span-u:0;
        break;
      }
      case 'press':{
        const u=mod(t/m.period+m.phase,1),span=m.bottom-m.top;
        // Hold, tremble, fall, rest, then climb with its passenger.
        const k=u<.30?0:u<.42?0:u<.50?((u-.42)/.08)**2:u<.62?1:1-ease((u-.62)/.38);
        y=m.top+span*k;b.warn=u>.24&&u<.42?(u-.24)/.18:0;
        const fell=b.fall;b.fall=u>=.42&&u<.50;
        if(fell&&!b.fall)report(s,'pressdown',{x:b.x+b.w/2,y:y+b.h,face:1,kind:'press'});
        if(!dt)break;
        // The ram is no lift: its greased head throws off whoever stands on it.
        if(on){on=false;p.surface=null;p.ground=false;p.vy=-340;p.vx=(p.x<b.x+b.w/2?-1:1)*330}
        const foot=y+b.h;
        if(!on&&p.hp>0&&abs(p.x-b.x-b.w/2)<b.w/2+12&&p.y>foot-4&&p.y-128<foot&&!p.hook&&!p.park?.hang){
          const side=p.x<b.x+b.w/2?-1:1;
          p.x=side<0?b.x-20:b.x+b.w+20;
          if(b.fall||u<.5&&u>.42)sim.hurt(s,side);
        }
        break;
      }
    }
    if(!dt){b.x=x;b.y=b.prevY=y;b.vx=b.vy=0;return}
    const dx=jump?0:x-(m.type==='semazen'?x:b.x),dy=y-b.y;
    b.vx=dx/dt;b.vy=dy/dt;b.x=x;b.y=y;
    if(jump){if(on){p.surface=null;p.ground=false;p.coyote=.1}b.prevY=y;return}
    if(on){p.x+=dx;p.y=y}
    if(p.safe.surface===b){p.safe.x+=dx;p.safe.y=y}
  }

  /* ---------- Holds ---------- */
  function letGo(s,vx,vy,o={}){
    const p=s.p,h=p.park;
    s.regrab={item:h?.item,until:s.time+(o.wait??.3)};
    p.park=null;p.pose='';p.vx=vx;p.vy=vy;p.ground=false;p.surface=null;p.liftScale=1;
    p.jumpTime=0;p.secondJump=false;p.roll=o.roll?0:1;p.rollFace=sign(vx)||p.face;p.rollExit=0;
    p.airJump=true;p.airDash=true;p.extraDashUsed=false;p.dashCd=min(p.dashCd,.05);p.coyote=0;p.jumpCut=false;
    p.inputJump=0;p.grip=o.grip||0;p.wall=0;p.wallAt=-1;p.drift=0;p.flung=o.flung??360;
    if(abs(vx)>40)p.face=sign(vx);
    sim.action(p,vy<0?'jump':'fall');
    if(!o.quiet)s.emit('parkjump',{...at(p),kind:h?.kind});
  }
  function take(s,kind,item,extra){
    const p=s.p;
    p.park={kind,item,hang:true,t:0,...extra};
    p.ground=false;p.surface=null;p.vx=p.vy=0;p.drift=0;p.coyote=0;p.canopy=false;p.flung=0;p.roll=1;
    p.airJump=true;p.airDash=true;p.extraDashUsed=false;s.slingOrigin=null;p.wall=0;
    if(p.duration)sim.action(p,'jump');
    s.emit('parkgrab',{...at(p),kind:item?.kind||kind,hold:kind});
  }
  function settle(s,b,y){
    const p=s.p;
    p.park=null;p.pose='';p.y=y;p.vy=1;p.ground=false;p.surface=null;p.flung=0;
    p.jumpCut=false;p.airJump=true;p.airDash=true;
    s.regrab={item:null,until:s.time+.12};
    if(b){p.ground=true;p.surface=b;p.vy=0;p.coyote=.112;sim.action(p,'idle')}
  }
  function deckUnder(s,x,y0,y1){
    let best=null,by=Infinity;
    for(const b of s.surfaces){
      if(b.goneUntil||x+16<b.x||x-16>b.x+b.w)continue;
      const y=deckY(b,x);
      if(y>=y0-2&&y<=y1&&y<by){best=b;by=y}
    }
    return best&&{b:best,y:by};
  }
  function bob(q,r=q.len){return[q.x+r*sin(q.theta),q.y+r*cos(q.theta)]}
  function pendulum(q,dt,push,len=q.len){
    const n=max(1,Math.ceil(dt*240-1e-6)),h=dt/n;
    for(let i=0;i<n;i++){
      q.omega+=(-1500/len*sin(q.theta)+push*cos(q.theta))*h;
      q.theta+=q.omega*h;
      if(abs(q.theta)>1.32){q.theta=sign(q.theta)*1.32;if(q.omega*q.theta>0)q.omega=0}
    }
  }
  function hold(s,i,dt){
    const p=s.p,h=p.park,q=h.item;
    const ax=clamp(i.move||0,-1,1),dir=abs(ax)>.08?sign(ax):0;
    h.t+=dt;
    if(p.hp<=0){p.park=null;return false}
    if(!h.hang){return false}
    const strike=p.inputStrike>0&&h.t>.08;
    if(h.kind==='ledge'){
      const lip=h.side>0?q.x:q.x+q.w,top=deckY(q,lip);
      p.pose='ledge';p.poseGrip={x:lip,y:top};p.poseWall=h.side;p.face=h.side;
      p.x=lip-h.side*18;p.y=top+150;p.vx=p.vy=0;
      if(q.goneUntil){letGo(s,0,60);return true}
      if(p.inputJump&&dir===-h.side){letGo(s,-h.side*372,-800,{grip:.14});return true}
      if(i.down||dir===-h.side&&h.t>.16){letGo(s,-h.side*40,60,{wait:.4,quiet:true});return true}
      if(p.inputJump||i.up&&h.t>.05||dir===h.side&&h.t>.11){
        p.park={kind:'mantle',item:q,side:h.side,hang:true,t:0};p.inputJump=0;
        s.emit('mantle',{...at(p),kind:q.kind});
      }
      return true;
    }
    if(h.kind==='mantle'){
      const lip=h.side>0?q.x:q.x+q.w,u=clamp(h.t/.27),top=deckY(q,lip+h.side*30);
      p.pose='mantle';p.poseU=u;p.poseGrip={x:lip,y:deckY(q,lip)};p.poseWall=h.side;
      p.y=top+150*(1-ease(u*1.25));p.x=lip-h.side*18+h.side*48*ease((u-.35)/.65);
      p.vx=0;p.vy=0;
      if(p.inputJump&&u>.55){settle(s,q,top);return false}
      if(u>=1){settle(s,q,top);p.vx=dir===h.side?h.side*250:0}
      return true;
    }
    if(h.kind==='swing'){
      const bar=q.kind==='bar',len=bar?158:h.r;
      if(!bar&&(q.kind==='rope'||q.kind==='silk'||q.kind==='chain')&&h.t>.15){
        if(i.up)h.r=max(80,h.r-190*dt);if(i.down&&!p.inputJump)h.r=min(q.len,h.r+230*dt);
      }
      // Lean with the motion to pump. Pushing against it only bleeds speed.
      pendulum(q,dt,dir*(dir*q.omega>=-.1?4.4:2.2),len);q.omega*=exp(-.22*dt);
      const [gx,gy]=bob(q,len),sn=sin(q.theta),cs=cos(q.theta);
      const ox=p.x,oy=p.y,pull=ease(h.t/.09);
      const lean=q.theta*.62,tx=bar?gx:gx+HAND*sin(lean),ty=bar?gy:gy+HAND*cos(lean);
      p.x=h.fromX+(tx-h.fromX)*pull;p.y=h.fromY+(ty-h.fromY)*pull;
      const vx=q.omega*len*cs,vy=-q.omega*len*sn;
      p.vx=(p.x-ox)/dt;p.vy=(p.y-oy)/dt;
      if(dir&&abs(q.omega)<.5)p.face=dir;else if(abs(q.omega)>.9)p.face=sign(q.omega);
      p.pose='swing';p.poseGrip=bar?{x:q.x,y:q.y}:{x:gx,y:gy};p.poseAngle=q.theta;p.poseRate=q.omega;
      if(p.inputJump){
        const lead=dir*150;
        letGo(s,clamp(vx*1.15+lead,-820,820),clamp(vy*1.15-560,-980,-600),{flung:260,roll:abs(vx)>330,wait:.45});return true;
      }
      if(strike){letGo(s,clamp(vx+dir*90,-760,760),min(-320,vy-320),{flung:300,wait:.45});p.inputStrike=.15;return true}
      if(i.down&&h.t>.2&&(bar||h.r>=q.len-1)){letGo(s,vx,vy,{wait:.5,quiet:true});return true}
      return true;
    }
    if(h.kind==='climb'){
      const fast=q.kind==='mast'||q.kind==='minaret'?320:280;
      const v=i.up?-fast:i.down?390:0;
      h.v=approach(h.v||0,v,2600*dt);
      const old=p.y;p.y+=h.v*dt;
      p.x=approach(p.x,q.x,520*dt);
      p.vx=0;p.vy=h.v;
      if(dir&&!i.up&&!i.down)p.face=dir;
      p.pose='climb';p.poseDist=(p.poseDist||0)+abs(p.y-old);p.poseWall=p.face;p.poseGrip={x:q.x,y:p.y-150};
      if(p.inputJump){
        if(dir)letGo(s,dir*400,-800,{wait:.25,flung:900});
        else letGo(s,0,-640,{wait:.42});
        return true;
      }
      if(strike){letGo(s,dir*240,-240,{wait:.4});p.inputStrike=.15;return true}
      if(h.v<0&&p.y<=q.yTop+8){
        const up=deckUnder(s,q.x,q.yTop-14,q.yTop+14)||deckUnder(s,q.x+34,q.yTop-14,q.yTop+14)||deckUnder(s,q.x-34,q.yTop-14,q.yTop+14);
        if(up){settle(s,up.b,up.y);p.x=clamp(p.x,up.b.x+4,up.b.x+up.b.w-4);return true}
        p.y=q.yTop+8;h.v=0;
      }
      if(h.v>0){
        const down=deckUnder(s,p.x,old-1,p.y+1);
        if(down&&!(abs(down.y-q.yTop)<16)){settle(s,down.b,down.y);return true}
        if(p.y>=q.yBottom+4){letGo(s,0,40,{wait:.4,quiet:true});return true}
      }
      return true;
    }
    if(h.kind==='door'){
      p.vx=p.vy=0;p.fade=h.t<.24?h.t/.24:max(0,1-(h.t-.24)/.26);
      if(h.t>=.24&&!h.moved){
        h.moved=true;p.x=h.to[0];p.y=h.to[1];
        s.emit('doorout',{...at(p),kind:q.kind});
      }
      p.invulnerable=max(p.invulnerable,.2);
      if(h.t>=.5){
        p.fade=0;const b=deckUnder(s,p.x,p.y-8,p.y+30);
        settle(s,b?.b,b?b.y:p.y);
        if(b)p.safe={x:p.x,y:b.y,surface:b.b};
      }
      return true;
    }
    return false;
  }
  function catchLedge(s,b,side,top,i){
    const p=s.p;
    if(b.goneUntil||b.noLedge||p.vy<-40||p.duration&&p.action!=='dash'||i.down||p.hook)return false;
    if(s.regrab&&s.regrab.item===b&&s.time<s.regrab.until)return false;
    const h=p.y-top;
    if(h<118||h>166)return false;
    // Another deck at the lip would mean hanging inside a wall.
    p.y=top+150;take(s,'ledge',b,{side});
    p.face=side;s.emit('ledge',{...at(p),kind:b.kind});
    return true;
  }

  /* ---------- Free movement: slides, crouch, wall runs, columns of air ---------- */
  function steer(s,i,dt){
    const p=s.p;
    const ax=clamp(i.move||0,-1,1),dir=abs(ax)>.08?sign(ax):0;
    if(!p.park)p.pose='';
    p.pace=1;p.low=false;
    if(p.ground)p.wallRun=0;
    // Release the button early for a short hop.
    if(p.jumpCut&&i.jumpHeld===false&&p.vy<-300&&!p.ground)p.vy=max(p.vy,-864)*exp(-13*dt);
    if(!p.ground&&p.vy>=0)p.jumpCut=false;
    if(p.wall&&i.up&&dir===p.wall&&!i.jump&&!p.duration&&(p.wallRun||0)<.36&&s.index<7){
      p.vy=-530;p.wallRun=(p.wallRun||0)+dt;
    }
    if(p.wall&&!p.ground)p.poseWall=p.wall;
    if(p.park?.kind==='wallrun')return runWall(s,i,dt,dir);
    const b=p.surface;
    if(p.ground&&b&&!p.duration){
      const g=grade(b,p.x),steep=abs(g)>1.15;
      const slide=(i.down&&abs(g)>.1||steep||p.sliding&&abs(g)>.1&&dir*g>=0&&abs(p.vx)>460)&&!i.jump;
      if(slide){
        if(!p.sliding)s.emit('slide',{...at(p),kind:b.kind});
        p.sliding=true;
        const down=sign(g),n=1+g*g;
        p.vx+=down*(2200*.62*abs(g)/n+(i.down?260:0))*dt+ax*340*dt;
        if(p.vx*down<150)p.vx=approach(p.vx,down*150,2400*dt);
        p.vx=clamp(p.vx,-760,760);p.face=down;
        p.pose='slide';p.poseAngle=Math.atan(g);p.low=true;p.gait=.25;
        s.slideAt=s.time;
        return true;
      }
      if(g)p.pace=clamp(1+dir*g*.34,.66,1.16);
      p.sliding=false;
      if(i.down&&!i.jump){
        p.low=true;
        // Speed carried off a slide runs out low to the ground.
        const run=abs(p.vx)>300;
        p.pose=run?'slide':'crouch';p.poseAngle=0;
        p.vx=approach(p.vx,run?0:dir*150,(run?720:3000)*dt);
        return true;
      }
    }else if(!p.ground)p.sliding=false;
    for(const w of s.lanes?.wind||[]){
      if(!inside(w,p))continue;
      const k=gust(w,s.time);
      if(!k)continue;
      if(p.ground&&w.vx){p.pace=clamp(1+dir*sign(w.vx)*k*abs(w.vx)/900,.5,1.4);if(dir*w.vx<0||!dir)p.pose='brace'}
    }
    return false;
  }
  const inside=(w,p)=>p.x>w.x&&p.x<w.x+w.w&&p.y-70>w.y&&p.y-70<w.y+w.h;
  // 0..1 strength of a gust or a vent, with a visible build-up and release.
  function gust(w,t){
    if(!w.on)return 1;
    const span=w.on+w.off,u=mod(t+w.phase*span,span);
    return u<w.on?min(1,u/.18,(w.on-u)/.22):0;
  }
  function runWall(s,i,dt,dir){
    const p=s.p,h=p.park,q=h.item;
    h.t+=dt;
    const over=h.t>.92||p.x<q.x-14||p.x>q.x+q.w+14||dir===-h.dir;
    if(p.inputJump){
      p.park=null;p.pose='';p.airJump=true;p.airDash=true;p.inputJump=0;p.grip=.05;
      p.vx=h.dir*560;p.vy=-840;p.flung=420;p.jumpTime=0;p.secondJump=false;p.roll=1;
      s.emit('parkjump',{...at(p),kind:'wallrun'});sim.action(p,'jump');return true;
    }
    if(over||p.duration){p.park=null;p.pose='';p.flung=500;return false}
    p.vx=approach(p.vx,h.dir*520,1500*dt);p.face=h.dir;
    p.vy=-215+430*h.t/.92-2200*dt;
    p.pose='wallrun';p.poseDist=(p.poseDist||0)+abs(p.vx)*dt;
    return true;
  }

  /* ---------- Contact with everything that is not a deck ---------- */
  function bounce(s,vy,kind){
    const p=s.p;
    p.vy=-vy;p.ground=false;p.surface=null;p.airJump=true;p.airDash=true;p.extraDashUsed=false;p.dashCd=0;p.liftScale=1;
    p.jumpTime=0;p.jumpCut=false;p.launchAt=s.time;p.coyote=0;p.secondJump=false;
    if(p.duration&&p.action!=='attack')sim.action(p,'jump');
    s.emit('spring',{...at(p),surface:kind,kind});
  }
  // Closest approach of the moving hand to a point, without tunnelling.
  function sweep(ax,ay,bx,by,x,y){
    const dx=bx-ax,dy=by-ay,u=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1));
    return hypot(ax+dx*u-x,ay+dy*u-y);
  }
  const free=(s,q)=>!(s.regrab&&s.time<s.regrab.until&&(s.regrab.item===q||s.regrab.item===null));
  function touch(s,i,dt,px,py,wasGround){
    const p=s.p,L=s.lanes;
    if(!L)return;
    const b=p.surface,t=s.time;
    slashables(s);
    // Enemies share the curve of the roof they patrol.
    for(const e of s.enemies)if(e.surface&&(e.surface.slope||e.surface.dome)&&e.role!=='drone'&&!e.airborne&&!e.fling&&!e.air&&!e.entry){
      e.y=e.originY=deckY(e.surface,e.x);
    }
    if(p.ground&&b){
      if(b.belt)p.x+=b.belt*dt;
      const m=b.move;
      if(m?.type==='crumble'&&!b.stress){
        b.stress=t;s.emit('crumble',{x:b.x+b.w/2,y:b.y,face:p.face,kind:b.kind,w:b.w});
        if(m.bounce&&!wasGround){b.stress=t-m.hold+.16;bounce(s,m.bounce,b.kind)}
      }
      if(m?.type==='sink'&&!wasGround)b.splash=t;
    }else if(wasGround&&!p.ground&&p.vy<0&&s.lastDeck){
      const d=s.lastDeck,face=sign(i.move||0)||p.face;
      if(d.belt)p.drift+=d.belt*.8;
      if(d.move?.type==='semazen'&&d.opening){
        p.drift+=face*240;p.vy*=1.12;s.emit('semazen',{...at(p),kind:'fling'});
      }
    }
    if(p.ground)s.lastDeck=b;
    idle(s,dt);
    if(p.hp<=0||p.machineMounted)return;
    blocks(s,i,px);
    for(const w of L.wind||[]){
      const k=inside(w,p)&&!p.hook?gust(w,t):0;
      if(!k)continue;
      // Planted feet hold; only a runner or a jumper is pushed.
      p.x+=w.vx*k*dt*(p.ground?abs(p.vx)>30?.38:0:1);
      if(w.vy&&!p.ground)p.vy=approach(p.vy,w.vy,3600*k*dt);
      s.windAt=t;
    }
    for(const v of L.vent||[]){
      if(abs(p.x-v.x-v.w/2)>v.w/2+10||p.y>v.yBottom+14||p.y<v.yTop-60||p.hook||p.action==='hurt')continue;
      const k=gust(v,t);
      if(k<=0||p.ground&&!i.up)continue;
      if(p.plungeSwing===p.swingId&&p.action==='attack')continue;
      if(p.ground){p.ground=false;p.surface=null;p.y-=3;p.coyote=0;s.emit('vent',{...at(p),kind:v.kind});p.vy=-240}
      const want=clamp((v.yTop-p.y)*5,-620,220);
      p.vy=approach(p.vy,want,(5200*k+2200)*dt);
      p.airJump=true;p.airDash=true;p.jumpCut=false;v.riderAt=t;p.floatAt=t;
    }
    for(const q of L.balloon||[]){
      if(q.popped&&t-q.popped<q.back)continue;
      if(q.popped){q.popped=0;q.bornAt=t}
      const sway=balloonY(q,t);
      if(p.vy>0&&!p.ground&&abs(p.x-q.x)<q.r+24&&py<=sway-q.r*.4&&p.y>=sway-q.r-8){
        q.popped=t;p.y=sway-q.r;bounce(s,q.power,'balloon');
        s.emit('balloon',{x:q.x,y:sway,face:p.face,kind:q.kind});
      }
    }
    for(const q of L.beam||[])for(const x of beamsAt(q,t)){
      if(abs(x-p.x)>34+abs(q.speed)*dt||p.y<q.y+12||p.hook||p.park?.hang)continue;
      if(p.y-(p.low?82:138)<q.y&&p.y-6>q.y-70)sim.hurt(s,sign(q.speed));
    }
    if(p.ground&&i.up&&!p.duration&&!p.park&&!s.upHeld)for(const d of L.door||[]){
      const a=abs(p.x-d.x1)<44&&abs(p.y-d.y1)<14,z=abs(p.x-d.x2)<44&&abs(p.y-d.y2)<14;
      if(!a&&!z)continue;
      p.park={kind:'door',item:d,hang:true,t:0,to:a?[d.x2,d.y2]:[d.x1,d.y1]};p.vx=0;
      s.emit('doorin',{...at(p),kind:d.kind});break;
    }
    s.upHeld=!!i.up;
    for(const c of L.cover||[]){
      const seen=p.x>c.x-6&&p.x<c.x+c.w+6&&p.y-60>c.y&&p.y-60<c.y+c.h;
      c.open=approach(c.open||0,seen?1:0,dt*3.4);
      if(seen&&!c.found){c.found=true;s.emit('secret',{...at(p),kind:c.kind})}
    }
    if(!p.park&&!p.hook&&p.action!=='hurt')reach(s,i,dt,px,py);
  }
  function reach(s,i,dt,px,py){
    const p=s.p,L=s.lanes,busy=p.duration&&p.action!=='dash';
    if(p.ground&&p.surface){
      // Step onto a ladder from below, or back over its top.
      if(!busy)for(const q of L.climb||[]){
        const mid=abs(p.x-q.x)<26;
        if(q.folded&&!q.openAt&&abs(p.x-q.x)<54&&abs(p.y-q.yTop)<12){
          q.openAt=s.time;s.emit('ladderdrop',{x:q.x,y:q.yTop,face:1,kind:q.kind});
        }
        if(!mid||q.folded&&!(q.openAt&&s.time-q.openAt>.4))continue;
        if(i.up&&p.y>q.yTop+30&&p.y<=q.yBottom+24||i.down&&!i.jump&&abs(p.y-q.yTop)<12&&!s.downHeld){
          if(!i.up)p.y+=14;
          take(s,'climb',q,{v:0});break;
        }
      }
      s.downHeld=!!i.down;
      return;
    }
    s.downHeld=!!i.down;
    if(busy||i.down)return;
    const hx=p.x,hy=p.y-HAND,ox=px,oy=py-HAND,call=p.inputHook>0;
    for(const q of L.climb||[]){
      if(!free(s,q)||q.folded&&!q.openAt)continue;
      if(p.y<q.yTop+16||p.y>q.yBottom+30||!(i.up||q.auto&&p.vy>-420))continue;
      if(abs(p.x-q.x)<16||(px-q.x)*(p.x-q.x)<=0){take(s,'climb',q,{v:0});return}
    }
    for(const q of L.swing||[]){
      if(!free(s,q))continue;
      const long=q.kind==='rope'||q.kind==='silk'||q.kind==='chain';
      let r=q.len;
      if(q.kind==='bar'){
        if(sweep(ox,oy,hx,hy,q.x,q.y)>(call?120:36)||p.vy<-560)continue;
        q.theta=clamp(-p.vx/2100,-.5,.5);q.theta=clamp(atan2(p.x-q.x,max(40,p.y-q.y)),-1,1);r=158;
        q.omega=clamp(p.vx/158*.92,-4.4,4.4);
      }else{
        if(long)r=clamp((hx-q.x)*sin(q.theta)+(hy-q.y)*cos(q.theta),90,q.len);
        const [bx,by]=bob(q,r);
        if(sweep(ox,oy,hx,hy,bx,by)>(call?150:long?30:46))continue;
        const push=(p.vx*cos(q.theta)-p.vy*sin(q.theta)*.5)/r;
        q.omega=clamp(q.omega*.35+push*.86,-4.6,4.6);
      }
      p.inputHook=0;
      take(s,'swing',q,{r,fromX:p.x,fromY:p.y});s.emit('swinggrab',{...at(p),kind:q.kind});return;
    }
    const dir=sign(i.move||0);
    if(dir&&abs(p.vx)>230&&p.vx*dir>0&&p.vy>-470&&p.vy<520&&!p.duration)for(const q of L.wallrun||[]){
      if(!free(s,q)||s.wallUsed===q.id&&s.wallDeck===s.lastDeck&&s.wallAt===s.landMark)continue;
      if(p.x<q.x||p.x>q.x+q.w||p.y-70<q.y||p.y-70>q.y+q.h)continue;
      if(dir>0?p.x>q.x+q.w-60:p.x<q.x+60)continue;
      s.regrab={item:q,until:s.time+1.4};
      p.park={kind:'wallrun',item:q,hang:false,t:0,dir};p.airJump=true;p.flung=0;p.roll=1;
      s.emit('wallrun',{...at(p),kind:q.kind});return;
    }
  }
  const balloonY=(q,t)=>q.y+5*sin(t*1.7+q.x*.03);
  function beamsAt(q,t){
    const span=q.x1-q.x0,v=abs(q.speed),out=[];
    for(let a=mod(t+q.phase*q.every,q.every);a*v<=span;a+=q.every)out.push(q.speed<0?q.x1-a*v:q.x0+a*v);
    return out;
  }
  // Swings keep living while nobody holds them.
  function idle(s,dt){
    const p=s.p,L=s.lanes;
    for(const q of L.swing||[]){
      if(p.park?.item===q)continue;
      if(q.kind==='bar'){q.theta*=exp(-3*dt);q.omega=0;continue}
      pendulum(q,dt,0);
      const E=q.omega*q.omega/2+q.w0*q.w0*(1-cos(q.theta)),goal=q.w0*q.w0*(1-cos(q.amp));
      q.omega*=exp(clamp((goal-E)/(goal+.4),-1.6,.8)*dt);
    }
  }
  function shutterFoot(q,t){
    const span=q.open+q.shut,u=mod(t+q.phase*span,span);
    q.warn=u>q.open-.4&&u<q.open?1:0;
    const k=u<q.open?1-ease(u/.34):ease((u-q.open)/.26);
    return q.yTop+(q.yBottom-q.yTop)*(.09+.91*k);
  }
  function smash(s,q,dir,kind){
    q.broken=s.time;q.dir=dir;
    s.emit('wallbreak',{x:q.x+q.w/2,y:q.y+q.h/2,face:dir,kind:q.kind,by:kind,w:q.w,h:q.h});
  }
  function blocks(s,i,px){
    const p=s.p;
    const stop=(x0,x1,top,foot,q)=>{
      // Body band, not only the boots: a shutter can be slid under.
      if(p.y<=top+4||p.y-(p.low?74:118)>=foot||p.x+16<=x0||p.x-16>=x1)return false;
      const side=px<(x0+x1)/2?-1:1;
      if(q&&p.action==='dash'){smash(s,q,-side,'dash');return false}
      p.x=side<0?x0-16.01:x1+16.01;
      if(p.vx*side<0)p.vx=0;if(p.drift*side<0)p.drift=0;
      return true;
    };
    for(const q of s.lanes.wall||[]){
      if(q.broken)continue;
      const mid=q.x+q.w/2,near=(mid-p.x)*p.face;
      if(p.action==='attack'&&p.progress>.26&&p.progress<.48&&near>-20&&near<150+q.w/2&&p.y-30>q.y&&p.y-120<q.y+q.h){
        smash(s,q,p.face,'blade');continue;
      }
      let shot=null;
      for(const a of s.shots)if(a.friendly&&a.x>q.x-14&&a.x<q.x+q.w+14&&a.y>q.y&&a.y<q.y+q.h){shot=a;break}
      if(shot){shot.life=0;smash(s,q,sign(shot.vx),'bow');continue}
      for(const a of s.shots)if(!a.friendly&&a.x>q.x&&a.x<q.x+q.w&&a.y>q.y&&a.y<q.y+q.h)a.life=0;
      if(!p.hook&&!p.park?.hang)stop(q.x,q.x+q.w,q.y,q.y+q.h,q);
    }
    for(const q of s.lanes.shutter||[]){
      const old=q.foot,foot=q.foot=shutterFoot(q,s.time);
      if(old!==undefined&&foot>q.yBottom-2&&old<=q.yBottom-2)report(s,'shutter',{x:q.x+q.w/2,y:q.yBottom,face:1,kind:'down'});
      if(!p.hook&&!p.park?.hang)stop(q.x,q.x+q.w,q.yTop,foot,null);
    }
  }
  function breakDeck(s,b){
    const p=s.p;
    if(b.goneUntil)return true;
    if(!(p.action==='attack'&&p.plungeSwing===p.swingId&&p.vy>120))return false;
    b.goneUntil=Infinity;b.fellAt=s.time;b.contactX=p.x;
    s.stunPatrolAt=s.time;
    s.emit('skylight',{x:p.x,y:b.y,face:p.face,kind:b.skin||b.kind,w:b.w});
    return true;
  }
  // Nothing left to land on: bring the ronin back long before the old floor.
  function lost(s){
    const p=s.p;
    for(const q of s.level.pits||[])if(p.x>=q.x1&&p.x<=q.x2&&p.y>q.y&&p.y<q.y+400)return true;
    if(p.y<p.safe.y+560)return false;
    for(const b of s.surfaces)if(b.y>p.y-10&&b.goneUntil!==Infinity&&b.x<p.x+420&&b.x+b.w>p.x-420)return false;
    return true;
  }
  Object.assign(park,{anchorFor,cast,haul,refresh,slashables,solidAt,REACH,HANG,lens,deckY,grade,setup,carry,hold,steer,touch,catchLedge,breakDeck,lost,bob,gust,beamsAt,balloonY,mod,ease});
})();
