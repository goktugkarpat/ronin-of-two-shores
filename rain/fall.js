/* The street cast's last step. The simulation alone moves the actor, hits
   walls and chooses a deck. These are joint timings in seconds from the cut.
   Draw twice (reflection, photo mode) and the pose is still the same. */
(()=>{
  'use strict';
  const {max,min,abs,sin,PI,sqrt}=Math;
  const clamp=v=>max(0,min(1,v)),ease=u=>{u=clamp(u);return u*u*(3-2*u)};
  const peak=(x,a,b,c)=>x<b?ease((x-a)/(b-a)):1-ease((x-b)/(c-b));
  const deck=(e,x=e.x)=>e.dropTo??(e.surface?(window.RainParkour?.deckY?.(e.surface,x)??e.surface.y):e.y);
  const time=e=>e.actionTime||(e.progress||0)*(e.duration||1.25);
  const tracks=new WeakMap();
  // First contact. A long coat catches a boot. A runner loses both feet.
  const beats={
    guard:.397,warden:.542,ronin:.513,reaper:.388,viper:.347,shade:.373,
    hunter:.445,engineer:.477,heavy:.516,drowned:.449,palace:.524,silk:.393,
    bronze:.399,sentinel:.504,railhunter:.465,brute:.522,duelist:.496,mantis:.398,immortal:.525,
    drone:.447,peacock:.498,leech:.381,
    kangal:.353,weaver:.391,angler:.417,hezarfen:.473,hamal:.535,cirak:.332,
    kestane:.322,topac:.449,chainmaw:.443,tessera:.372,
    ram:.538,beetle:.379,spool:.405,needle:.352,riveter:.479,scrapper:.427,
    ticket:.413,projector:.47,facade:.367,echo:.336,soundhound:.312,
    burrower:.421,lamplighter:.511,halfprint:.392
  };
  function start(s,e){
    if(e.boss)return;
    const b=e.blow||{},force=clamp(b.power??((e.hitPower||180)/360));
    const dir=e.hitDir||-(e.face||1),seed=sin((e.seed||0)*12.37);
    const smash=!!(b.slam||e.hitPlunge),bow=e.hitSource==='bow';
    const lift=!!(b.loft||e.hitHigh||e.hitCombo===1&&!e.hitAir&&!smash&&!bow);
    const thrown=!!e.fling;
    const span=(beats[e.kind]||.409)*(1.068-force*.121+seed*.033)*(smash?.76:1);
    const gap=max(0,deck(e)-e.y),launch=e.fling;
    let v=launch?.vy||0;
    if(launch&&(e.surface?.slope||e.surface?.dome)){
      // On the same ramp a throw uphill lands earlier than a throw with
      // the grade. Estimate relative fall speed in the support frame.
      const dx=(launch.vx||0)*max(.17,(-v+sqrt(v*v+3500*gap))/1750);
      if(abs(dx)>1)v-=launch.vx*(deck(e,e.x+dx)-deck(e))/dx;
    }
    // A tentative contact lets the limbs brace on descent. A wall, a bounce
    // or a change of deck can still replace it with the real landing.
    const touch=thrown?max(.165,(-v+sqrt(v*v+3500*gap))/1750+.041):
      max(span,min(.8,sqrt(gap/940)+.058));
    const f={dir,seed,force,bow,smash,lift,thrown,span,touch,hit:e.hitAt,t:0};
    f.legs=e.hitZone==='legs'||e.hitPassCut||b.height==='low';
    f.high=e.hitZone==='head'||e.hitHigh||b.height==='high';
    if(e.role==='drone'){
      f.surfaces=s?.surfaces;
      const up=smash?0:83+76*force;
      f.v=thrown?0:-up;f.g=thrown?1880:max(900,2*(gap+up*touch)/(touch*touch));
    }
    tracks.set(e,f);
    return f;
  }
  // The wall spider and the glider may leave their home platform alive.
  // Use the drop to the newly selected roof for their bracing motion.
  function support(e,height,gravity,speed=0){
    const f=tracks.get(e);
    if(!f||f.thrown||f.landed!=null||height<=e.y+3)return;
    const gap=height-e.y;
    const travel=(sqrt(speed*speed+2*gravity*gap)-speed)/gravity;
    f.touch=max(f.span,min(1,travel+.033));
  }
  function land(e){
    const f=tracks.get(e);
    if(!f)return;
    const t=time(e);
    // Keep a little give in the knees on the final ground frame.
    if(!e.fling?.bounced)f.touch=min(t+.102,max(t+.025,f.touch));
    if(e.role==='drone')f.receiver=e.surface;
    f.landed=t;
  }
  // Wall catches and the first impact of a bounce have their own contact
  // beat. Record it on the physics step, even on a skipped paint frame.
  function rebound(e){
    const f=tracks.get(e);
    if(!f||e.boss)return;
    const t=time(e);
    if(e.fling?.bounced){
      f.touch=min(f.touch,max(.12,t+.024));
      f.bounced=t;
    }else f.touch=min(f.touch,max(.16,t+.144));
  }
  function pose(e){
    if(e.action!=='dead'||e.boss)return null;
    let f=tracks.get(e);
    const t=time(e);
    if(!f||f.hit!==e.hitAt||t<f.t)f=start(null,e);
    if(f.thrown&&!f.descending&&f.landed==null&&!e.fling)land(e);
    const u=t/f.touch,v=t-f.touch;
    f.t=t;f.u=u;f.since=v;
    f.shock=peak(t,0,.061,.235)*(.72+.37*f.force)*(f.bow?.76:1);
    f.snap=peak(t,.032,.12,.284);
    // Let the planted leg buckle before the chest rolls through. The wrist,
    // helmet and loose items keep travelling after the hip hits the boards.
    f.buckle=ease((u-.119)/.697);
    f.roll=ease((u-.147)/.852);
    f.drop=ease((u-.25)/.75);
    f.hang=peak(u,.17,.578,1.04);
    f.head=ease((v+.225)/.277);
    f.hand=ease((v+.19)/.315);
    f.bounce=peak(v,-.001,.057,.154)*(.69+.33*f.force);
    f.trail=peak(v,.048,.129,.237);
    f.rest=ease((v+.021)/.201);
    f.dim=1-ease((t-.074)/.32);
    f.fade=1-ease((t-(e.duration||1.25)+.268)/.268);
    f.floor=deck(e)-e.y;
    return f;
  }
  // Keep a stable clock for the last cloth or motor movement. Repeatedly
  // subtracting the elapsed fall from wall time can produce tiny negative
  // steps and restart a settled rope or a partially interrupted turn.
  function still(f,time,tail){
    if(f.epoch==null)f.epoch=time-f.t;
    return min(time,f.epoch+f.touch+tail);
  }
  // Set the support plane before scaling or reflecting the painted figure.
  // A standing fighter keeps their balance on a slope. As the legs buckle
  // the shoulders turn into the slope, even before a launched body lands.
  function align(c,e,f,step=0){
    const b=e.surface;
    f.arc=null;
    if(f.water!=null){
      c.beginPath();c.rect(-320,-360,640,max(0,360+f.water-e.y));c.clip();return;
    }

    if(!b||!(b.slope||b.dome)||b.goneUntil||e.overboard||e.dropTo!=null)return;
    const x=e.x+step,y=deck(e,x),floor=deck(e);
    const gap=abs(floor-e.y);
    if(gap>84||x<b.x-8||x>b.x+b.w+8)return;
    const close=1-ease((gap-5)/79);
    const onset=ease(f.t/min(.173,f.touch*.62));
    const grip=close*onset;
    const grade=(q)=>window.RainParkour?.grade?.(b,q)??(deck(e,q+4)-deck(e,q-4))*.125;
    // A dome drops away on both sides of its tangent. Take the tangent
    // beneath the chest and let two separated points support the body.
    const h=b.dome?min(27,(e.stats?.height||150)*.15)*f.drop:0;
    const angle=Math.atan(grade(x+h*f.dir))*grip;
    const sink=b.dome?min(3,abs(grade(x+34)-grade(x-34))*19)*f.drop*grip:0;
    c.translate(0,(y-floor)*close+sink);
    c.rotate(angle);
    if(b.dome&&gap<5)f.arc={b,x,y:y+sink,s:sin(angle),c:Math.cos(angle),grip};
  }
  // Height below the support plane at a given distance along the figure.
  // A curved roof can fall away by an entire sword width past the hilt.
  function bed(f,x){
    const a=f.arc;
    if(!a)return 0;
    let h=0;
    for(let i=0;i<2;i++){
      const u=a.x+x*a.c-h*a.s;
      const edge=max(a.b.x,min(a.b.x+a.b.w,u));
      let y=window.RainParkour?.deckY?.(a.b,edge)??a.b.y;
      if(edge!==u)y+=(u-edge)*(window.RainParkour?.grade?.(a.b,edge)||0);
      h=(y-a.y-x*a.s)/a.c;
    }
    return max(0,min(74,h))*a.grip;
  }
  function outline(c,f,k=1){
    c.moveTo(-288,-320);c.lineTo(288,-320);
    for(let j=288;j>=-288;j-=24)c.lineTo(j,2+bed(f,j*k)/abs(k));
    c.closePath();
  }
  // Small heel skid in addition to the simulation's recoil. It takes up
  // only free space on the deck. A launched body already travels in world
  // coordinates and needs no added arc or translation.
  function place(c,e,f){
    const b=e.surface,d=f.dir;
    const edge=b?max(0,(d>0?b.x+b.w-e.x:e.x-b.x)-min(25,e.stats?.r??18)):50;
    const mass=(e.role==='heavy'||e.stats?.anchored) ? .57 : 1;
    const slide=min(edge,(8+f.force*17+f.seed*3)*mass);
    const step=f.thrown?0:d*slide*(1-(1-clamp(f.u*.99))**2);
    c.globalAlpha*=f.fade;
    c.translate(step,0);
    align(c,e,f,step);
    if(!b||e.fling||b.goneUntil||e.overboard||abs(f.floor)>4)return;
    // A two-pixel seam allows a soft shoe or an apron to compress.
    c.beginPath();
    if(f.arc)outline(c,f);
    else c.rect(-320,-360,640,362);
    c.clip();
  }
  // One ballistic flight followed by a short, damped skip. Used for gear
  // that leaves a grip or an axle. Keep it local to this one body sprite.
  function loose(t,from,span,loft){
    const u=clamp((t-from)/span),tap=clamp((t-from-span)/.159);
    const hop=sin(PI*tap)*(1-tap);
    return {u,x:u*(2-u),y:u*u,lift:4*loft*u*(1-u)+hop*6,hop};
  }
  // Follow a falling lantern or a broken foothold in world coordinates.
  // Flight and bounce from a launch are already owned by flungStep.
  function descend(e,dt,s){
    if(e.boss||e.action!=='dead'||e.fling)return;
    const flyer=e.role==='drone';
    if(!flyer&&!e.surface?.ride&&!e.surface?.goneUntil)return;
    const f=tracks.get(e)||start(s,e);
    if(!flyer&&!f.descending){
      if(!e.surface.goneUntil){e.y=deck(e);return}
      f.surfaces=s?.surfaces;f.v=30;f.g=1880;
    }
    f.descending=true;
    if(f.receiver){
      const b=f.receiver,x=e.x+(flyer&&b.ride?b.vx||0:0)*dt;
      if(!b.goneUntil&&x>=b.x-18&&x<=b.x+b.w+18){
        e.x=x;e.y=window.RainParkour?.deckY?.(b,x)??b.y;return;
      }
      f.receiver=null;f.landed=null;f.v=30;
    }
    const next=e.y+dt*(f.v+.5*f.g*dt);
    f.v+=f.g*dt;
    if(f.water!=null){e.y=next;return}
    if(f.v>0){
      let h=Infinity;
      for(const b of f.surfaces||[e.surface]){
        if(!b||b.goneUntil||e.x<b.x-16||e.x>b.x+b.w+16)continue;
        const y=window.RainParkour?.deckY?.(b,e.x)??b.y;
        if(y<h&&e.y<=(b.ride?b.prevY??y:y)+3&&next>=y){h=y;f.receiver=b}
      }
      if(f.receiver){
        e.surface=f.receiver;e.y=h;f.landed=max(.001,time(e));
        // A guard may already be prone. Do not wind the knees back up.
        if(flyer)f.touch=f.landed;
        return;
      }
      // Water is scenery, never a platform. Only extinguish a body once
      // it crosses a real stretch of sea between the moving hulls.
      if(s?.sceneB?.swells)for(const sea of s.sceneB.swells){
        if(e.x<sea.x0||e.x>sea.x1||e.y>sea.y||next<sea.y)continue;
        f.water=sea.y;
        s.emit('splashdown',{x:e.x,y:f.water,face:f.dir});
        break;
      }
    }
    e.y=next;
  }
  window.RainFall={start,land,rebound,support,pose,still,place,align,bed,outline,loose,descend};
})();
