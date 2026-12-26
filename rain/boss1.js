/* Collector, Iron Ferryman and Ivory Janissary: fight mechanics and stagecraft.
   Each captain runs one generator at a time. A yield is one simulation step, so
   the scripts read top to bottom: tell, blow, recovery. Anything that outlives
   its script (coins, waves, shells, the thrown anchor) lives in stage.haz. */
(() => {
  'use strict';
  const sim=window.RainSim,kit=sim.kit,brains=window.RainBoss||(window.RainBoss={layers:[]});
  const {abs,min,max,sin,cos,tan,PI,floor,ceil,hypot,atan2,sign}=Math;
  const {action,advance,hurt,counter,shot,clamp,unit,approach,tick}=kit;
  const rnd=i=>{const v=sin(i*12.9898+4.137)*43758.5453;return v-floor(v)};
  const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  let DT=0,quiet=false;                       // step length; hides the shared tell

  // ---------------------------------------------------------------- stage
  function stage(s,e){
    if(s.b1)return s.b1;
    const base=e.surface;
    const b=s.b1={e,kind:e.kind,base,x:base.x,y:base.y,w:base.w,haz:[],fx:[],decks:[],n:e.attackNumber|0,
      script:null,rest:.12,open:0,openAt:-9,openLock:0,chain:false,turning:false,mercy:0,intro:null,
      born:s.time,phaseAt:-99,mood:e.phase||1,tilt:0,tiltV:0,tiltGoal:0,afloat:false,told:{},level:0,deadAt:null};
    own[e.kind].dress?.(s,b);
    return b;
  }
  const at=(b,k)=>b.x+b.w*k;
  function add(b,type,h){
    h={type,at:h.at??b.now,hit:false,...h};
    // Attack scripts run after this tick's hazard pass. The very first
    // paint can therefore see a projectile before its first flight step.
    if(type==='shell'){h.x=h.x0;h.y=h.y0}
    if(type==='hand')h.a=-h.dir*.98;
    b.haz.push(h);return h;
  }
  function fx(b,type,h){if(b.fx.length>70)b.fx.shift();b.fx.push({type,at:b.now,span:.6,...h})}
  function thump(s,b,x,y,what,power=.35){
    s.emit('bossImpact',{x,y,face:b.e.face,kind:b.kind,what,power});
    fx(b,'thump',{x,y,power,span:.5});
  }
  function cue(s,b,name,d={}){s.emit('bossCue',{x:b.e.x,y:b.e.y,face:b.e.face,kind:b.kind,name,...d})}
  function addDeck(s,b,x,y,w,kind='balcony'){
    const d={x,y,w,h:20,kind,thin:true,b1:true};
    s.surfaces.push(d);b.decks.push(d);return d;
  }
  function dropDeck(s,b,d){
    const i=s.surfaces.indexOf(d),j=b.decks.indexOf(d),p=s.p;
    if(i>=0)s.surfaces.splice(i,1);
    if(j>=0)b.decks.splice(j,1);
    if(p.surface===d){p.surface=null;p.ground=false;p.coyote=.1}
    if(p.safe.surface===d)p.safe={x:clamp(p.x,b.x+96,b.x+b.w-96),y:b.y,surface:b.base};
  }
  // One touch per hazard, never through a dash, a cable or the mercy frames.
  function touch(s,b,h,dir,parry){
    const p=s.p;
    if(h.hit||p.hp<=0||p.hook||p.action==='dash')return '';
    if(parry&&p.action==='parry'){h.hit=true;counter(s,b.e,dir||p.braceFace);return 'parry'}
    if(p.invulnerable>0)return '';
    h.hit=true;b.mercy=s.time+1.15;hurt(s,-dir||p.face*-1);return 'hurt';
  }
  function sliced(s,h,x,y,r=0){
    const p=s.p;
    if(p.action!=='attack'||p.progress<.27||p.progress>.40||h.swing===p.swingId)return false;
    const dx=(x-p.x)*p.face,dy=p.y-y;
    if(dx<-24-r*.4||dx>150+r||dy<-30||dy>182+r)return false;
    h.swing=p.swingId;p.contactAt=s.time;p.contactPhase=p.progress;p.contactSwing=p.swingId;
    p.contactDistance=max(14,dx);p.contactHeight=clamp(dy,14,166);p.contactMetal=true;
    return true;
  }
  function pierced(s,x,y,r){
    for(const q of s.shots)if(q.kind==='arrow'&&q.life>0&&hypot(q.x-x,q.y-y)<r+8+abs(q.vx)*DT){q.life=0;return true}
    return false;
  }
  function reel(s,b,span,{name='stunned',how='',big=0}={}){
    const e=b.e;if(e.hp<=0)return;
    b.script=null;b.chain=false;b.turning=false;e.vx=0;e.echo=null;e.hidden=false;
    own[b.kind].release?.(s,b);
    action(e,name,span);e.crackAt=s.time;b.rest=.34;
    if(big){
      b.openAt=s.time;b.open=s.time+span;
      s.emit('bossOpen',{x:e.x,y:e.y-e.stats.height*.55,face:e.face,kind:b.kind,how,power:big,beat:'open'});
      fx(b,'open',{x:e.x,y:e.y-e.stats.height*.55,span:.55});
    }
  }

  // ---------------------------------------------------------------- script words
  function* hold(t){for(let u=0;u<t;){yield;u+=DT}}
  function rushSpan(e){
    const edge=e.face>0?e.surface.x+e.surface.w-e.x:e.x-e.surface.x;
    const travel=(885+46*e.phase)*e.stats.duration*1.37*2/(PI*1.10);
    return 113+max(0,min(travel,edge-e.stats.r));
  }
  function* wind(s,b,move,t,o={}){
    const e=b.e,p=s.p;
    if(o.face!==false)e.face=o.dir||unit(p.x-e.x,e.face);
    e.move=move;e.finish=null;e.lanes=o.lanes??0;e.spread=o.spread??.17;e.vx=0;e.attackNumber++;
    e.hit=false;e.evaded=false;e.launched=false;b.tell=o.tell!==false;b.act=o.name||move;
    e.range=o.range??(move==='rush'?rushSpan(e):e.stats.reach);
    e.aim=o.aim??atan2(p.y-76-(e.y-e.stats.height*.58),p.x-e.x);
    action(e,'windup',t);
    s.emit('windup',{x:e.x,y:e.y,face:e.face,kind:e.kind,move,name:b.act,span:t});
    while(e.progress<1){
      if(o.track&&e.progress<.63){
        e.face=unit(p.x-e.x,e.face);
        e.aim=atan2(p.y-76-(e.y-e.stats.height*.58),p.x-e.x);
      }
      o.each?.(e.progress);yield;
    }
  }
  function* swing(s,b,dur,each){
    const e=b.e;
    action(e,'attack',dur);e.hit=false;e.launched=false;
    while(e.progress<1){each?.(e.progress);yield}
    e.vx=0;
  }
  function* recover(b,t){
    const e=b.e;e.vx=0;action(e,'recover',t);
    while(e.progress<1)yield;
    action(e,'idle');
  }
  function blow(s,b,{x0=-12,x1=140,up=118,down=70,push=290,amount=3}){
    const e=b.e,p=s.p,g=(p.x-e.x)*e.face,dy=p.y-e.y;
    if(e.hit||g<x0||g>x1||dy<-up||dy>down||p.hp<=0)return '';
    e.hit=true;
    if(p.action==='parry'){
      b.parried=s.time;
      counter(s,e,unit(e.x-p.x,p.braceFace));
      sim.wound(s,e,amount,-e.face,push,'parry');
      return 'parry';
    }
    const hp=p.hp;
    hurt(s,unit(p.x-e.x,e.face));
    if(p.hp<hp){b.mercy=s.time+1.25;e.connected=true;return 'hurt'}
    return '';
  }
  // A straight committed charge. Dashing through it exposes the back.
  function* charge(s,b,o={}){
    const e=b.e,p=s.p;
    let result='';
    yield* swing(s,b,o.dur||e.stats.duration,u=>{
      e.vx=e.face*(885+46*e.phase)*sin(PI*min(1,u*1.10))*1.37;
      if(u>=.18&&!e.launched){e.launched=true;s.emit('swipe',{x:e.x,y:e.y,face:e.face,kind:e.kind})}
      if(!e.evaded&&p.action==='dash'&&p.face===-e.face&&u>=.1&&u<.89&&abs(p.x-e.x)<84&&abs(p.y-e.y)<130){
        e.evaded=true;e.openBack=s.time+.9;p.energy=min(p.maxEnergy,p.energy+8);
      }
      if(u>=.18&&u<=.9)result=blow(s,b,{x1:113,up:o.up??112,down:52})||result;
    });
    return result;
  }
  function* leap(s,b,x,deck,t,h,quietly){
    const e=b.e,x0=e.x,y0=e.y;
    x=clamp(x,deck.x+e.stats.r*.6,deck.x+deck.w-e.stats.r*.6);
    e.face=unit(x-x0,e.face);e.move='slam';e.vx=0;b.tell=false;e.air=true;
    action(e,'windup',0);
    cue(s,b,'leap');
    for(let u=0;u<1;){
      yield;u=min(1,u+DT/t);
      e.x=x0+(x-x0)*u;e.y=y0+(deck.y-y0)*u-h*4*u*(1-u);e.progress=.2+.45*u;
    }
    e.surface=deck;e.y=deck.y;e.air=false;
    if(!quietly)thump(s,b,e.x,e.y,'land',.25);
    e.face=unit(s.p.x-e.x,e.face);
  }
  // Footwork between blows. He reclaims a sword's length at a wall instead of
  // pinning the runner, and never commits while the player is still reeling.
  function* stalk(s,b,t){
    const e=b.e,p=s.p;
    if(e.action!=='idle'&&e.action!=='run')action(e,'idle');
    for(let u=0;u<t||s.time<b.mercy;u+=DT){
      const dx=p.x-e.x,d=abs(dx),deck=e.surface;
      const wall=p.x-b.x<168?-1:b.x+b.w-p.x<168?1:0;
      e.face=unit(dx,e.face);
      if(wall&&d<150){
        const gap=161-(p.x-e.x)*wall;
        if(gap>3)e.vx=-wall*min(448,gap*13+60,abs(e.vx)+DT*3200);else e.vx=0;
      }else{
        const to=d>150&&deck===b.base?e.face*e.stats.speed*(d>420?1.5:1):0;
        e.vx=approach(e.vx,to,DT*1100);
      }
      yield;
    }
    e.vx=0;
  }

  // ---------------------------------------------------------------- shared step
  // Two bodies never share one silhouette. Dash or jump to change sides;
  // walking into him leans both apart, and a charge still runs through.
  const room={collector:80,ferryman:98,janissary:88};
  function part(s,b,e,p,dt){
    if(e.hidden||e.air||b.intro||p.hp<=0||p.hook||!p.ground||p.action==='dash'||abs(p.y-e.y)>40)return;
    if(e.action==='attack'&&e.move==='rush')return;
    const over=room[b.kind]-abs(p.x-e.x);if(over<=0)return;
    const d=sign(p.x-e.x)||-p.face,k=min(over,(170+over*11)*dt),x=p.x,u=p.surface;
    p.x=clamp(p.x+d*k*.62,max(b.x+27,u?u.x+8:0),min(b.x+b.w-27,u?u.x+u.w-8:1e9));
    if(e.action!=='stunned')e.x=clamp(e.x-d*(k-abs(p.x-x)),e.surface.x+e.stats.r*.7,e.surface.x+e.surface.w-e.stats.r*.7);
  }
  // Pressed too long against one spot he vaults the runner and takes the far
  // end, so the whole stage is played and not one corner of it.
  function* vault(s,b){
    const e=b.e,p=s.p,far=p.x<b.x+b.w/2?1:-1;
    b.press=0;b.vaultAt=s.time;
    yield* wind(s,b,'slam',.24,{tell:false,name:'vault'});
    yield* leap(s,b,far>0?b.x+b.w-170:b.x+170,b.base,.66,210,true);
    thump(s,b,e.x,b.y,b.kind==='ferryman'?'keel':'land',.45);
    if(b.kind==='ferryman'){b.tiltV+=far*.42;fx(b,'splash',{x:far>0?b.x+b.w+20:b.x-20,y:b.y+50,span:1,r:100})}
    e.face=unit(p.x-e.x,e.face);action(e,'recover',.3);yield* hold(.3);
  }
  function choose(s,b){
    const e=b.e,o=own[b.kind],list=o.order[e.phase-1];
    if(b.press>=o.patience&&s.time-(b.vaultAt??-9)>6&&e.surface===b.base)return (function*(){
      yield* vault(s,b);if(o.after)yield* o.moves[o.after](s,b,e,s.p);
    })();
    const name=o.pick?.(s,b,list[b.n%list.length])||list[b.n%list.length];
    b.n++;
    return (function*(){
      yield* stalk(s,b,b.rest);
      b.rest=o.rest[e.phase-1];
      b.now=s.time;
      yield* o.moves[name](s,b,e,s.p);
      if(e.action!=='idle')action(e,'idle');
    })();
  }
  function step(s,e,dt){
    const b=stage(s,e),o=own[e.kind],p=s.p;
    DT=dt;b.now=s.time;
    advance(e,dt);
    o.world?.(s,b,e,p,dt);
    for(const h of b.haz)hazards[h.type](s,b,h,s.time-h.at,p,dt);
    for(let i=b.haz.length-1;i>=0;i--)if(b.haz[i].over)b.haz.splice(i,1);
    while(b.fx.length&&s.time-b.fx[0].at>b.fx[0].span)b.fx.shift();
    if(e.hp<=0){
      if(b.deadAt==null){
        b.deadAt=s.time;b.script=null;b.haz.length=0;b.turning=false;e.hidden=false;e.air=false;e.echo=null;
        b.deadX=e.x;b.deadY=e.y;b.tiltGoal=0;o.release?.(s,b);
        for(const d of b.decks.slice())dropDeck(s,b,d);
        e.surface=b.base;
      }
      const t=s.time-b.deadAt;
      if(e.y<b.y&&!o.sinks)e.y=min(b.y,e.y+(120+1500*t)*dt);
      o.dying?.(s,b,e,t,dt);
      if(t>=o.deathTime)e.removed=true;
      return;
    }
    if(p.hp<=0){e.vx=0;if(e.action!=='idle'&&e.action!=='attack')action(e,'idle');return}
    if(b.intro){
      const r=b.intro.next();
      // Any deliberate press after a beat skips the entrance.
      const pressed=p.inputStrike>0||p.inputParry>0||p.inputBow>0||p.inputDash>0||
        p.duration>0&&p.actionTime<.05&&!['hurt','land','idle','run'].includes(p.action); // hands are read before him
      const skip=s.time-b.wokeAt>.45&&pressed;
      if(r.done||skip){
        b.intro=null;b.introEnd=s.time;e.hidden=false;e.air=false;e.alpha=1;e.surface=b.base;e.y=b.y;e.vx=0;
        e.x=b.x+b.w*.74;e.face=unit(p.x-e.x,-1);action(e,'idle');b.rest=skip?.55:.3;
        o.begin?.(s,b);
      }
      return;
    }
    if(e.action==='stunned'||e.action==='hurt'){
      b.script=null;e.air=false;e.vx=0;
      if(e.y<b.y&&!b.decks.includes(e.surface)||e.y<e.surface.y){
        e.fallV=(e.fallV||0)+2600*dt;e.y=min(e.surface.y,e.y+e.fallV*dt);
      }else e.fallV=0;
      slide(e,b,dt);part(s,b,e,p,dt);
      if(e.progress>=1&&e.y>=e.surface.y)action(e,'idle');
      return;
    }
    if(!b.script)b.script=choose(s,b);
    const running=b.script,r=running.next();
    if(r.done&&b.script===running)b.script=null;
    if(!e.air)slide(e,b,dt);
    part(s,b,e,p,dt);
  }
  function slide(e,b,dt){
    const r=e.stats.r,d=e.surface,x0=e.x;
    e.push=approach(e.push,0,dt*830);
    e.x=clamp(e.x+(e.vx+e.push)*dt,d.x+r*.7,d.x+d.w-r*.7);
    if(e.action==='run'||e.action==='idle'){
      const moving=abs(e.vx)>8&&e.x!==x0;
      if(moving!==(e.action==='run'))action(e,moving?'run':'idle');
      if(moving)e.stridePx+=abs(e.x-x0);
    }else if(e.action==='attack')e.stridePx+=abs(e.x-x0);
  }

  // ---------------------------------------------------------------- hazards
  const hazards={
    // Coin tap: rattles, dribbles, then empties its column. One tap in each set
    // has a gold valve. Break it and the jet turns on the Collector.
    pour(s,b,h,t,p){
      if(h.knot&&h.knot.load.openAt!=null&&!h.burst){
        h.burst=s.time;h.knot=null;h.over=false;
        fx(b,'jet',{x:h.x,y:h.y,x2:b.e.x,y2:b.e.y-100,span:.55});
        const e=b.e;
        if(!b.intro&&!b.turning&&e.hp>0){
          sim.wound(s,e,11,unit(e.x-h.x,1),60,'cargo');
          if(e.hp>0&&!b.turning)reel(s,b,1.35,{how:'tap',big:.6});
        }
      }
      if(h.burst){if(s.time-h.burst>.6)close(s,h);return}
      if(t<h.tell)return;
      if(!h.on){h.on=true;s.emit('bossImpact',{x:h.x,y:b.y,kind:b.kind,what:'coins',power:.2});if(h.knot){unknot(s,h)}}
      if(t<h.tell+h.live){if(abs(p.x-h.x)<h.w&&p.y>h.y+40)touch(s,b,h,unit(h.x-p.x,1),false)}
      else if(t>h.tell+h.live+.35)h.over=true;
    },
    // Rolling jeton. Jump it, or strike it back at its owner.
    ring(s,b,h,t,p,dt){
      const e=b.e,r=h.r;
      if(h.back){
        const dx=e.x-h.x;h.x+=unit(dx)*980*dt;h.y+=(e.y-e.stats.height*.45-h.y)*min(1,dt*9);
        if(abs(dx)<e.stats.r+12){
          h.over=true;fx(b,'coins',{x:h.x,y:h.y,n:14,span:.7});
          if(e.hp>0&&!b.turning){sim.wound(s,e,9,unit(h.vx||1),170,'parry')}
        }
        return;
      }
      if(h.air){
        // Boomerang: slows, hangs a moment, returns along the same line.
        const u=t/h.span;h.x=h.x0+h.dir*h.reach*sin(PI*min(1,u));
        if(u>=1){h.over=true;return}
      }else{
        h.x+=h.vx*dt;
        if(h.x<b.x+r&&h.vx<0||h.x>b.x+b.w-r&&h.vx>0){
          if(h.bounce-->0){h.vx*=-1;h.hit=false;thump(s,b,h.x,b.y-r,'clang',.2)}
          else{h.over=true;fx(b,'coins',{x:h.x,y:h.y,n:10,span:.6});return}
        }
      }
      h.spin=(h.spin||0)+(h.air?h.dir*13:h.vx/r)*dt;
      if(sliced(s,h,h.x,h.y,r)){h.back=true;h.vx=p.face*900;s.emit('guard',{x:h.x,y:h.y,face:p.face,kind:b.kind,rite:'ring'});return}
      if(abs(p.x-h.x)<r+12&&p.y>h.y-r+12&&p.y-136<h.y+r-10){
        if(touch(s,b,h,unit(h.x-p.x,1),true)==='parry'){h.back=true;h.vx=unit(h.x-p.x,1)*900}
      }
    },
    // Turnstile post: amber, ratchet, then the arm snaps across at knee height.
    stile(s,b,h,t,p){
      if(h.off){if(s.time-h.off>.6)h.over=true;return}
      if(t<h.tell){
        if(t>.1&&sliced(s,h,h.x,b.y-60,8)){
          h.off=s.time;p.energy=min(p.maxEnergy,p.energy+12);
          s.emit('guard',{x:h.x,y:b.y-70,face:p.face,kind:b.kind,rite:'stile'});fx(b,'coins',{x:h.x,y:b.y-70,n:8,span:.6});
        }
        return;
      }
      if(!h.on){h.on=true;s.emit('bossImpact',{x:h.x,y:b.y,kind:b.kind,what:'stile',power:.15})}
      if(t<h.tell+.2&&abs(p.x-h.x)<70&&p.y>b.y-56)touch(s,b,h,unit(h.x-p.x,1),true);
      if(t>h.tell+.7)h.over=true;
    },
    // The yard fills with coins. Climb.
    tide(s,b,h,t,p){
      const u=t<h.tell?0:t<h.tell+.35?ease((t-h.tell)/.35):t<h.tell+.35+h.live?1:1-ease((t-h.tell-.35-h.live)/.5);
      b.level=u*76;
      if(t>=h.tell&&!h.on){h.on=true;s.emit('bossImpact',{x:p.x,y:b.y,kind:b.kind,what:'tide',power:.4})}
      if(u>.45&&p.y>b.y-b.level+16&&touch(s,b,h,p.face,false)==='hurt')p.vy=-640;
      if(t>h.tell+h.live+.9){h.over=true;b.level=0}
    },
    // Reticle under a falling body. Follows, then locks.
    mark(s,b,h,t,p){
      if(!h.lock)h.x=clamp(approach(h.x,p.x+p.vx*.08,DT*760),b.x+60,b.x+b.w-60);
      if(h.end&&s.time>h.end)h.over=true;
    },
    // Hand of the great watch: a pendulum of light. Dash through or turn it.
    hand(s,b,h,t,p){
      const u=clamp((t-h.tell)/h.live,0,1);
      h.a=h.dir*(-1+2*ease(u)*.5+u*1)*.98;
      if(t<h.tell){h.a=-h.dir*.98;const k=floor(t/(h.tell/3));if(k!==h.k){h.k=k;cue(s,b,'tick')}return}
      if(!h.on){h.on=true;cue(s,b,'hand')}
      if(u>=1){h.over=true;return}
      const y=p.y-70,x=h.x+tan(h.a)*(y-h.y);
      if(abs(p.x-x)<30&&y>h.y){
        const r=touch(s,b,h,-h.dir,true);
        if(r==='parry'){h.over=true;fx(b,'coins',{x,y,n:16,span:.7});sim.wound(s,b.e,12,-h.dir,60,'cargo');if(b.e.hp>0&&!b.turning)reel(s,b,1.5,{how:'watch',big:.6})}
        else if(p.action==='dash'&&!h.passed){h.passed=true;p.energy=min(p.maxEnergy,p.energy+10)}
      }
    },
    // Gallery deck shaken loose: falls on whoever stays underneath.
    crash(s,b,h,t,p){
      if(t<h.tell){if(h.deck&&t>h.tell-.12){dropDeck(s,b,h.deck);h.deck=null}return}
      const v=t-h.tell;h.y=min(b.y-8,h.y0+1700*v*v);
      if(h.y>=b.y-8){
        if(!h.on){h.on=true;thump(s,b,h.x+h.w/2,b.y,'deck',.5);
          if(p.x>h.x-14&&p.x<h.x+h.w+14&&p.y>b.y-70)touch(s,b,h,unit(h.x+h.w/2-p.x,1),false)}
        if(v>1.5)h.over=true;
      }
    },
    // ---- Ferryman
    swell(s,b,h,t,p,dt){
      if(t<h.tell)return;
      if(!h.on){h.on=true;s.emit('bossImpact',{x:h.x,y:b.y,kind:b.kind,what:'swell',power:.4})}
      h.x+=h.dir*h.speed*dt;
      if(h.x<b.x-170||h.x>b.x+b.w+170){h.over=true;return}
      if(abs(p.x-h.x)<48&&p.y>b.y-h.h*.8)touch(s,b,h,-h.dir,false);
    },
    barrel(s,b,h,t,p,dt){
      const e=b.e;
      if(h.broken){if(s.time-h.broken>.7)h.over=true;return}
      if(h.back){
        h.x+=unit(e.x-h.x)*860*dt;h.y=b.y-26-60*sin(PI*clamp(1-abs(e.x-h.x)/400,0,1));h.spin+=dt*18;
        if(abs(e.x-h.x)<e.stats.r){h.broken=s.time;if(e.hp>0&&!b.turning){sim.wound(s,e,11,unit(e.x-p.x),130,'cargo');if(e.hp>0&&!b.turning&&s.time>b.openLock){b.openLock=s.time+4;reel(s,b,1.1,{how:'barrel',big:.55})}}}
        return;
      }
      h.vx+=sin(b.tilt)*2600*dt;h.vx=clamp(h.vx,-470,470);h.x+=h.vx*dt;h.spin=(h.spin||0)+h.vx/26*dt;
      if(h.y<b.y-26){h.vy=(h.vy||0)+2000*dt;h.y=min(b.y-26,h.y+h.vy*dt);if(h.y>=b.y-26)thump(s,b,h.x,b.y,'barrel',.15)}
      if(h.x<b.x-50||h.x>b.x+b.w+50){h.over=true;fx(b,'splash',{x:h.x,y:b.y+70,span:.9,r:50});return}
      if(sliced(s,h,h.x,h.y,24)){
        // A finishing or a passing cut sends it home; a light one splits it.
        if(p.combo===3||p.passSwing===p.swingId||p.riposteSwing===p.swingId)h.back=true;
        else h.broken=s.time;
        p.energy=min(p.maxEnergy,p.energy+10);
        s.emit('guard',{x:h.x,y:h.y,face:p.face,kind:b.kind,rite:'barrel'});return;
      }
      if(pierced(s,h.x,h.y,26)){h.broken=s.time;return}
      if(abs(p.x-h.x)<36&&p.y>h.y-18&&p.y-130<h.y+20&&abs(h.vx)>40){
        const r=touch(s,b,h,unit(h.x-p.x,1),true);
        if(r==='parry')h.back=true;else if(r==='hurt')h.broken=s.time;
      }
    },
    // Lofted coal or mortar shell, always on a drawn landing mark.
    shell(s,b,h,t,p){
      const e=b.e;
      if(h.back){
        const u=min(1,(s.time-h.back)/.42);h.x=h.bx+(e.x-h.bx)*u;h.y=h.by+(e.y-100-h.by)*u-130*4*u*(1-u);
        if(u>=1){h.over=true;fx(b,'blast',{x:h.x,y:h.y+40,r:80,span:.5});thump(s,b,e.x,b.y,'mortar',.45);
          if(e.hp>0&&!b.turning){sim.wound(s,e,13,unit(e.x-p.x),160,'cargo');if(e.hp>0&&!b.turning)reel(s,b,1.7,{how:'fuse',big:.65})}}
        return;
      }
      if(t<0)return;
      const u=min(1,t/h.fly);
      h.x=h.x0+(h.x1-h.x0)*u;h.y=h.y0+(b.y-10-h.y0)*u-h.h*4*u*(1-u);
      if(u<1)return;
      if(h.dud&&t<h.fly+h.dud){
        if(!h.on){h.on=true;thump(s,b,h.x,b.y,'dud',.12)}
        h.y=b.y-20;
        const cut=sliced(s,h,h.x,h.y,30)||(p.action==='parry'&&abs(p.x-h.x)<74&&p.y>b.y-60);
        if(cut||pierced(s,h.x,h.y,26)){
          h.back=s.time;h.bx=h.x;h.by=h.y;s.emit('guard',{x:h.x,y:h.y,face:p.face,kind:b.kind,rite:'powder'});
        }
        return;
      }
      h.over=true;
      thump(s,b,h.x1,b.y,h.what||'mortar',h.r>70?.5:.3);
      fx(b,'blast',{x:h.x1,y:b.y,r:h.r,span:.5});
      if(abs(p.x-h.x1)<h.r&&p.y>b.y-(h.top||84))touch(s,b,h,unit(h.x1-p.x,1),true);
      if(h.fire)add(b,'fire',{x:h.x1,w:36,live:h.fire});
    },
    fire(s,b,h,t,p){
      if(t>h.live){h.over=true;return}
      if(t>.12&&t<h.live-.15&&abs(p.x-h.x)<h.w&&p.y>b.y-34)touch(s,b,h,unit(h.x-p.x,1),false);
    },
    // ---- Janissary
    lane(s,b,h,t,p){
      if(t<h.tell)return;
      if(!h.on){h.on=true;s.emit('bossImpact',{x:h.x+h.w/2,y:b.y,kind:b.kind,what:'lane',power:.25})}
      if(t<h.tell+.16&&p.x>h.x+8&&p.x<h.x+h.w-8&&p.y>b.y-104)touch(s,b,h,unit(h.x+h.w/2-p.x,p.face),false);
      if(t>h.tell+.42)h.over=true;
    },
    volley(s,b,h,t,p){
      if(t<h.tell)return;
      if(!h.on){h.on=true;s.emit('bossImpact',{x:h.dir>0?b.x+40:b.x+b.w-40,y:b.y-h.lift,kind:b.kind,what:'musket',power:.3})}
      if(t<h.tell+.09&&p.y>b.y-h.lift&&p.y-126<b.y-h.lift)touch(s,b,h,-h.dir,true);
      if(t>h.tell+.4)h.over=true;
    },
    kazan(s,b,h,t,p,dt){
      const e=b.e,r=50;
      if(t<h.tell)return;
      if(h.back){
        h.x+=unit(e.x-h.x)*1050*dt;h.spin+=dt*16;
        if(abs(e.x-h.x)<e.stats.r+20){
          h.over=true;fx(b,'blast',{x:h.x,y:b.y-20,r:130,span:.6});thump(s,b,h.x,b.y,'kazan',.55);
          if(e.hp>0&&!b.turning){sim.wound(s,e,15,unit(e.x-p.x),160,'cargo');if(e.hp>0&&!b.turning)reel(s,b,1.9,{how:'kazan',big:.7})}
        }
        return;
      }
      h.x+=h.vx*dt;h.spin=(h.spin||0)+h.vx/r*dt;
      if(floor(h.x/88)!==h.cell){h.cell=floor(h.x/88);if(h.cell%2)add(b,'fire',{x:h.x,w:26,live:.85})}
      if(h.x<b.x+r&&h.vx<0||h.x>b.x+b.w-r&&h.vx>0){
        if(h.bounce-->0){h.vx*=-1;h.hit=false;thump(s,b,h.x,b.y,'kazan',.4)}
        else{h.over=true;fx(b,'blast',{x:h.x,y:b.y,r:100,span:.5});thump(s,b,h.x,b.y,'kazan',.4);return}
      }
      if(sliced(s,h,h.x,b.y-50,40)){
        if(p.combo===3||p.riposteSwing===p.swingId||p.passSwing===p.swingId||(h.dents=(h.dents||0)+1)>=2){h.back=true;s.emit('guard',{x:h.x,y:b.y-50,face:p.face,kind:b.kind,rite:'kazan'});return}
      }
      if(abs(p.x-h.x)<r-2&&p.y>b.y-82){
        if(touch(s,b,h,unit(h.x-p.x,1),true)==='parry')h.back=true;
      }
    }
  };
  function unknot(s,h){
    const i=s.knots.indexOf(h.knot);if(i>=0)s.knots.splice(i,1);
    if(s.nearKnot===h.knot)s.nearKnot=null;
    h.knot=null;
  }
  function close(s,h){if(h.knot)unknot(s,h);h.over=true}
  function clearHaz(s,b){for(const h of b.haz)if(h.knot)unknot(s,h);b.haz.length=0;b.level=0}

  // Three full movements need the health to play them. Ordinary cuts still work;
  // turning his own machinery on him is worth several clean combos.
  Object.assign(kit.actors.collector,{hp:180});
  Object.assign(kit.actors.ferryman,{hp:290});
  Object.assign(kit.actors.janissary,{hp:200});
  const own={};
  const tapsAt=[.13,.32,.5,.68,.87],stilesAt=[.15,.325,.5,.675,.85];
  // ================================================================ THE COLLECTOR
  // Tollhouse yard, then the galleries over a tide of coins, then the overdue hour.
  own.collector={
    deathTime:3.1,rest:[.55,.42,.34],patience:8,
    order:[['lunge','fan','stiles','lunge','taps','fan'],
      ['rings','flood','dive','taps','fan','dive'],
      ['combo','hands','cross','dive','rings','taps','fan']],
    pick(s,b,name){
      const d=abs(s.p.x-b.e.x);
      if(name==='lunge'&&d>640)return 'fan';
      if(name==='fan'&&d<120)return 'lunge';
      return name;
    },
    *enter(s,b){
      const e=b.e,p=s.p;
      e.hidden=true;e.x=b.x+b.w*.64;e.y=b.y-660;e.face=-1;b.lampsOut=s.time;
      cue(s,b,'gate');thump(s,b,b.x+18,b.y,'gate',.3);
      yield* hold(.5);
      // One token falls, rings on the stones and rolls to where he will land.
      b.omen=s.time;cue(s,b,'token');
      yield* hold(.62);cue(s,b,'token');
      yield* hold(.45);
      e.hidden=false;e.air=true;e.move='slam';action(e,'windup',0);e.progress=.66;b.tell=false;
      cue(s,b,'fall');
      for(let u=0;u<1;){yield;u=min(1,u+DT/.34);e.y=b.y-660+660*u*u;e.progress=.66+.2*u}
      e.y=b.y;e.air=false;
      thump(s,b,e.x,b.y,'land',.55);fx(b,'coins',{x:e.x,y:b.y-20,n:30,span:1.1});
      e.actionTime=.28*.6;action(e,'attack',.7);e.launched=e.hit=true;e.progress=.3;e.actionTime=.21;
      b.card=s.time;cue(s,b,'name');
      while(e.progress<1)yield;
      action(e,'idle');
      yield* hold(.85);
    },
    moves:{
      *lunge(s,b,e){
        yield* wind(s,b,'rush',e.stats.wind+.04);
        const r=yield* charge(s,b);
        yield* recover(b,r==='hurt'?.7:.62);
      },
      *fan(s,b,e){
        yield* wind(s,b,'volley',e.stats.wind+.08,{track:true,lanes:e.phase>=2?2:1});
        yield* swing(s,b,e.stats.duration,u=>{
          if(u<.28||e.launched)return;
          e.launched=true;
          const x=e.x+e.face*32,y=e.y-e.stats.height*.58;
          for(let i=-e.lanes;i<=e.lanes;i++)shot(s,x,y,e.aim+i*e.spread,410,false,e);
          s.emit('fire',{x,y,kind:e.kind,face:e.face});
        });
        yield* recover(b,.55);
      },
      // Cane on the stones. The posts answer one after another towards the player.
      *stiles(s,b,e,p){
        yield* wind(s,b,'slam',.62,{name:'stiles',range:110});
        yield* swing(s,b,.42,u=>{
          if(u<.28)return;
          if(!e.launched){
            e.launched=true;thump(s,b,e.x+e.face*70,b.y,'cane',.3);
            const list=stilesAt.map(k=>at(b,k)).sort((m,n)=>(m-n)*e.face);
            list.forEach((x,i)=>add(b,'stile',{x,at:s.time+i*.26,tell:.62}));
          }
          if(u<.55)blow(s,b,{x0:30,x1:150,up:64});
        });
        yield* recover(b,.75);
      },
      *cross(s,b,e){
        yield* wind(s,b,'slam',.55,{name:'stiles',range:110});
        yield* swing(s,b,.42,u=>{
          if(u<.28||e.launched)return;
          e.launched=true;thump(s,b,e.x+e.face*70,b.y,'cane',.35);
          const order=[[0,4],[1,3],[2],[1,3],[0,4]];
          order.forEach((pair,i)=>pair.forEach(k=>add(b,'stile',{x:at(b,stilesAt[k]),at:s.time+i*.40+(i>2?.25:0),tell:.55})));
        });
        yield* recover(b,.9);
      },
      *taps(s,b,e,p){
        yield* wind(s,b,'volley',.52,{name:'taps',tell:false,aim:-PI/2+e.face*.35});
        const near=tapsAt.map((k,i)=>[abs(at(b,k)-p.x),i]).sort((m,n)=>m[0]-n[0]).map(q=>q[1]);
        const n=e.phase===3?4:3,used=[near[0],near[1],near[3],near[4]].slice(0,n);
        const gold=used[(b.n+e.phase)%2?1:n-1];
        used.forEach((k,i)=>{
          const h=add(b,'pour',{x:at(b,tapsAt[k]),y:b.y-392,w:42,tell:1.05+i*.16,live:.72});
          if(k===gold){h.gold=true;h.knot={x:h.x,y:h.y+44,load:{openAt:null,valve:true}};s.knots.push(h.knot)}
        });
        cue(s,b,'taps');
        yield* swing(s,b,.4);yield* recover(b,.5);
        yield* hold(.5);
      },
      *rings(s,b,e,p){
        const two=e.phase===3;
        yield* wind(s,b,'volley',.74,{name:'rings',tell:false,track:true,aim:0});
        yield* swing(s,b,.44,u=>{
          if(u>=.28&&!e.launched){
            e.launched=true;
            add(b,'ring',{x:e.x+e.face*50,y:b.y-34,r:34,vx:e.face*(390+30*e.phase),bounce:1});
            s.emit('fire',{x:e.x+e.face*40,y:e.y-80,kind:e.kind,face:e.face});
          }
          if(u>=.7&&!b.second){
            b.second=true;
            const y=clamp(p.y-72,b.y-360,b.y-(two?150:104));
            add(b,'ring',{x:e.x,y,x0:e.x,air:true,dir:e.face,reach:min(780,(e.face>0?b.x+b.w-e.x:e.x-b.x)-20),span:2.1,r:30});
          }
        });
        b.second=false;yield* recover(b,.62);
      },
      // Up onto the rail, then the reticle, then the cane. Stuck fast on landing.
      *dive(s,b,e,p){
        const times=e.phase===3?2:1;
        for(let k=0;k<times;k++){
          const h=add(b,'mark',{x:p.x,r:72,span:1.15});
          e.move='slam';action(e,'windup',.26);b.tell=false;b.act='dive';cue(s,b,'leap');
          while(e.progress<1)yield;
          e.air=true;action(e,'windup',0);
          const y0=e.y,x0=e.x;
          for(let u=0;u<1;){yield;u=min(1,u+DT/.30);e.y=y0+(b.y-700-y0)*u*u;e.x=x0+(h.x-x0)*u*.6;e.progress=.3+.3*u}
          e.hidden=true;
          yield* hold(k?.30:.52);h.lock=true;h.lockAt=s.time;cue(s,b,'lock');
          yield* hold(.40);
          e.hidden=false;e.x=h.x;e.surface=b.base;e.face=unit(p.x-e.x,e.face);cue(s,b,'fall');
          for(let u=0;u<1;){yield;u=min(1,u+DT/.17);e.y=b.y-640+640*u;e.progress=.6+.3*u}
          e.y=b.y;e.air=false;h.over=true;
          thump(s,b,e.x,b.y,'land',.55);
          action(e,'attack',.5);e.hit=false;e.progress=.28;e.actionTime=.14;
          e.launched=true;
          blow(s,b,{x0:-76,x1:92,up:120});
          fx(b,'coins',{x:e.x,y:b.y-14,n:14,span:.8});
          if(e.action!=='attack')return;
          while(e.progress<(k<times-1?.62:1))yield;
        }
        b.openAt=s.time;b.open=s.time+.95;b.stuck=s.time;
        yield* recover(b,1.0);
      },
      *flood(s,b,e,p){
        const mid=b.decks.find(d=>d.slot===1);
        if(!mid){yield* own.collector.moves.fan(s,b,e,p);return}
        yield* leap(s,b,mid.x+mid.w/2,mid,.55,120);
        yield* wind(s,b,'slam',.5,{name:'flood',tell:false});
        add(b,'tide',{tell:1.05,live:e.phase===3?1.3:1.7});cue(s,b,'flood');
        yield* swing(s,b,.4);
        yield* hold(.85);
        yield* own.collector.moves.fan(s,b,e,p);
        while(b.haz.some(h=>h.type==='tide'))yield;
        yield* leap(s,b,clamp(p.x+(p.x<b.x+640?230:-230),b.x+90,b.x+b.w-90),b.base,.5,70);
        yield* recover(b,.45);
      },
      // Three strokes on the books. Only the last one can be called in.
      *combo(s,b,e,p){
        b.chain=true;
        yield* wind(s,b,'rush',.52);yield* charge(s,b,{dur:.36});
        yield* wind(s,b,'rush',.40);yield* charge(s,b,{dur:.36});
        b.chain=false;b.last=true;
        yield* wind(s,b,'slam',.60,{range:120});
        yield* swing(s,b,.44,u=>{
          if(u<.28||u>.6)return;
          if(!e.launched){e.launched=true;thump(s,b,e.x+e.face*98,b.y,'cane',.45);
            for(const d of [-1,1])shot(s,e.x+e.face*98,e.y-24,d>0?0:PI,430,false,e,1,'wave')}
          blow(s,b,{x0:22,x1:166,up:66});
        });
        b.last=false;b.openAt=s.time;b.open=s.time+.9;
        yield* recover(b,.95);
      },
      *hands(s,b,e,p){
        yield* wind(s,b,'volley',.7,{name:'watch',tell:false,aim:-PI/2+e.face*.6});
        b.watchAt=s.time;
        const d=p.x<b.x+b.w/2?1:-1;
        add(b,'hand',{x:at(b,.5),y:b.y-430,dir:d,tell:.85,live:1.25});
        add(b,'hand',{x:at(b,.5),y:b.y-430,dir:-d,at:s.time+2.0,tell:.45,live:1.05});
        yield* swing(s,b,.4);
        yield* hold(1.5);
        yield* recover(b,1.1);
      }
    },
    *turn(s,b,e,n){
      const p=s.p;
      if(n===2){
        yield* leap(s,b,at(b,.5),b.base,.5,90);
        yield* wind(s,b,'slam',.5,{tell:false,name:'gallery'});
        thump(s,b,e.x,b.y,'cane',.5);cue(s,b,'gallery');
        b.lift=s.time;
        yield* swing(s,b,.4);
        yield* hold(.75);
        [[100,150],[490,268],[880,150]].forEach(([x,h],i)=>{const d=addDeck(s,b,b.x+x,b.y-h,300);d.slot=i});
        thump(s,b,at(b,.5),b.y-268,'deck',.3);
        b.n=0;
      }else{
        yield* leap(s,b,at(b,.5),b.base,.5,90);
        yield* wind(s,b,'slam',.62,{tell:false,name:'overdue'});
        cue(s,b,'overdue');b.overdue=s.time;
        for(const [i,k] of [[0,.0],[1,.38],[2,.76]]){
          const d=b.decks.find(q=>q.slot===i);
          if(d)add(b,'crash',{x:d.x,w:d.w,y0:d.y,y:d.y,deck:d,at:s.time+k,tell:.95,slot:i});
        }
        yield* swing(s,b,.4);
        yield* hold(1.5);
        b.n=0;
      }
    },
    dying(s,b,e,t){
      if(!b.d1&&t>.35){b.d1=true;fx(b,'coins',{x:e.x,y:b.y-90,n:20,span:1.2});cue(s,b,'spill')}
      if(!b.d2&&t>=1){b.d2=true;fx(b,'coins',{x:e.x,y:b.y-100,n:46,span:1.7,up:1.5});thump(s,b,e.x-e.face*96,b.y,'fallen',.6);b.freeAt=s.time;cue(s,b,'gate')}
    }
  };

  // ================================================================ THE IRON FERRYMAN
  // Moored, cast off, open water. His anchor is also the way in: stand on it.
  own.ferryman={
    deathTime:4.0,sinks:true,rest:[.5,.42,.32],patience:6,after:'haul',
    order:[['haul','slam','cinders','ram','haul','slam'],
      ['slam','keel','haul','swell','ram','cinders'],
      ['whirl','swells','sky','slam','ram','keel']],
    pick(s,b,name){
      const d=abs(s.p.x-b.e.x);
      if(name==='slam'&&d>330)return 'ram';
      if(name==='ram'&&d<130)return 'slam';
      if(name==='haul'&&d<150)return s.time-(b.vaultAt??-9)>6?'vault':'slam';
      return name;
    },
    dress(s,b){b.anchor={m:'hand',x:0,y:0,a:0}},
    release(s,b){
      const a=b.anchor;
      if(a.deck){dropDeck(s,b,a.deck);a.deck=null}
      b.spinning=null;
      if(a.m!=='hand'&&a.m!=='pinned')a.m='home';
    },
    world(s,b,e,p,dt){
      const roll=sin(s.time*1.15)*(b.afloat?.011*(e.phase>=3?1.9:1):.006); // moored, she still breathes
      b.tiltV+=((b.tiltGoal+roll-b.tilt)*24-b.tiltV*5)*dt;b.tilt+=b.tiltV*dt;
      if(b.afloat&&p.ground&&p.surface===b.base&&p.hp>0&&p.action!=='dash')
        p.x=clamp(p.x+sin(b.tilt)*1500*dt,b.x+27,b.x+b.w-27);
      if(b.fx.length<60&&e.phase>=3&&e.hp>0){const k=floor(s.time/3.7);if(k!==b.bolt){b.bolt=k;b.flashAt=s.time+rnd(k)*1.4}}
      if(e.echo&&s.time>=e.echo.at){
        const q=e.echo;e.echo=null;
        for(const d of [-1,1])shot(s,q.x,q.y,d>0?0:PI,365,false,e,1,'wave',true);
        kit.trick(s,'echo',q.x,q.y+24,q.face);
      }
      const a=b.anchor,hx=e.x+e.face*46,hy=e.y-104;
      e.unarmed=a.m!=='hand';
      if(a.m==='home'){
        const dx=hx-a.x,dy=hy-a.y,d=hypot(dx,dy),v=1500*dt;
        if(d<=v+6){a.m='hand';e.unarmed=false;cue(s,b,'catch')}
        else{a.x+=dx/d*v;a.y+=dy/d*v;a.a+=dt*9}
      }else if(a.m==='whirl'){
        a.t+=dt;const k=ease(a.t/.8),w=a.t*(6+9*k);
        a.x=e.x+cos(w)*(40+62*k);a.y=e.y-248-16*k+sin(w)*13;a.a=w+PI/2;
      }else if(a.m==='pinned'&&e.action!=='stunned')a.m='home';
      // A cable to the stuck anchor. Landing on it counts as standing on it.
      if(a.m==='stuck'&&p.inputHook>0&&!p.hook&&p.hp>0&&p.action!=='hurt'&&abs(p.x-a.x)<640&&p.surface!==a.deck){
        const d=unit(a.x-p.x,p.face),gap=abs(a.x-p.x);
        p.hook={x:a.x,y:b.y-96,startX:p.x,startY:p.y,endX:a.x-d*16,endY:b.y-76,lift:64};
        Object.assign(p,{ground:false,surface:null,face:d,vx:0,vy:0,inputHook:0,inputJump:0,coyote:0,drift:0,canopy:false,wall:0,airJump:true,airDash:true});
        action(p,'grapple',clamp(gap/1250,.17,.44));a.hooked=true;
        s.emit('hook',{x:p.x,y:p.y,face:d,targetX:a.x,targetY:b.y-80,rail:false});
      }
      if(a.m==='stuck'&&(p.surface===a.deck||a.hooked&&!p.hook&&abs(p.x-a.x)<60))a.m='pin';
    },
    // Throw, bite, wait. Pin it and the chain drags him off his feet.
    *stuck(s,b,e,p,span){
      const a=b.anchor;
      a.m='stuck';a.hooked=false;a.stuckAt=s.time;a.y=b.y-34;a.a=PI+.34*e.face;
      a.deck=addDeck(s,b,a.x-44,b.y-68,88,'crane');
      thump(s,b,a.x,b.y,'anchor',.5);
      e.move='slam';action(e,'recover',span+.4);
      let t=0;
      while(t<span||p.hook){yield;t+=DT;if(a.m==='pin')break}
      if(a.m==='pin'){
        a.m='pinned';a.pinAt=s.time;cue(s,b,'taut');
        sim.wound(s,e,15,unit(a.x-e.x),220,'cargo');
        if(e.hp>0&&!b.turning){reel(s,b,2.3,{how:'anchor',big:.7});a.m='pinned'}
        return true;
      }
      if(a.deck){dropDeck(s,b,a.deck);a.deck=null}
      return false;
    },
    *dragBack(s,b,e,p){
      const a=b.anchor,h={hit:false};
      a.m='taut';a.tautAt=s.time;cue(s,b,'taut');
      yield* wind(s,b,'rush',.42,{dir:unit(a.x-e.x),name:'drag',tell:false});
      a.m='drag';
      const d=unit(e.x-a.x);
      while((e.x-a.x)*d>70){
        a.x+=d*1050*DT;a.y=b.y-30;a.a=-d*1.2;
        if(abs(p.x-a.x)<46&&p.y>b.y-64)touch(s,b,h,unit(a.x-p.x,1),true);
        yield;
      }
      a.m='home';
    },
    moves:{
      *vault(s,b,e,p){yield* vault(s,b);yield* own.ferryman.moves.haul(s,b,e,p)},
      *slam(s,b,e,p){
        yield* wind(s,b,'slam',e.stats.wind);
        yield* swing(s,b,e.stats.duration,u=>{
          if(u<.28||e.launched)return;
          e.launched=true;
          const x=e.x+e.face*98,y=e.y-24;
          if(e.phase>=2)e.echo={x,y,at:s.time+(e.phase===2?.86:.76),face:e.face};
          for(const d of [-1,1])shot(s,x,y,d>0?0:PI,342+e.phase*34,false,e,1,'wave');
          s.emit('slam',{x,y:e.y,kind:e.kind,face:e.face});
          const wave=e.echo;
          if(b.afloat){b.tiltV+=e.face*.16}
          if(blow(s,b,{x0:34,x1:162,up:64,down:72})==='parry'&&wave){kit.parryWave(s,e,wave)}
        });
        yield* recover(b,.72);
      },
      *ram(s,b,e){
        yield* wind(s,b,'rush',e.stats.wind+.02);
        const r=yield* charge(s,b,{up:120});
        if(b.afloat)b.tiltV+=e.face*.14;
        yield* recover(b,r==='hurt'?.8:.72);
      },
      *haul(s,b,e,p){
        const a=b.anchor;
        a.m='whirl';a.t=0;a.x=e.x;a.y=e.y-200;e.unarmed=true;
        const h=add(b,'mark',{x:p.x,r:52,line:true,span:1.0});
        cue(s,b,'whirl');
        yield* wind(s,b,'slam',.98,{name:'haul',tell:false,each:u=>{
          h.x=u<.74?clamp(p.x+e.face*(p.vx*e.face>60?70:10),b.x+70,b.x+b.w-70):h.x;
          if(u>=.74&&!h.lock){h.lock=true;h.lockAt=s.time;cue(s,b,'lock')}
          if((h.x-e.x)*e.face<130)h.x=clamp(e.x+e.face*130,b.x+70,b.x+b.w-70);
        }});
        const x0=e.x+e.face*70,d=e.face,hit={hit:false};
        a.m='fly';a.x=x0;a.y=b.y-150;cue(s,b,'throw');
        action(e,'attack',.6);e.hit=true;e.launched=true;e.progress=.2;e.actionTime=.12;
        while((h.x-a.x)*d>0){
          a.x+=d*1180*DT;const u=clamp((a.x-x0)/((h.x-x0)||1),0,1);
          a.y=b.y-150+116*u*u;a.a=d*(PI/2+u*1.4);
          // Inside his arm the throw goes over your head.
          if((p.x-e.x)*d>122&&abs(p.x-a.x)<44&&p.y-128<a.y+30&&p.y>a.y-22)touch(s,b,hit,-d,true);
          yield;
        }
        a.x=h.x;h.over=true;
        if(yield* own.ferryman.stuck(s,b,e,p,e.phase>=3?1.05:1.3))return;
        yield* own.ferryman.dragBack(s,b,e,p);
        yield* recover(b,.6);
      },
      *cinders(s,b,e,p){
        yield* wind(s,b,'volley',.8,{name:'cinders',tell:false,track:true,aim:-1});
        yield* swing(s,b,.5,u=>{
          if(u<.28||e.launched)return;
          e.launched=true;
          const n=e.phase>=2?4:3,lead=clamp(p.vx*.25,-90,90);
          for(let i=0;i<n;i++){
            const x1=clamp(p.x+lead+(i-(n-1)/2)*(i%2?172:150),b.x+50,b.x+b.w-50);
            add(b,'shell',{x0:e.x+e.face*44,y0:e.y-140,x1,at:s.time+i*.11,fly:.92+i*.05,h:190,r:54,top:70,fire:1.2,coal:true,what:'coal'});
          }
          s.emit('fire',{x:e.x+e.face*40,y:e.y-140,kind:e.kind,face:e.face});
        });
        yield* recover(b,.75);
      },
      // Leaps to one end. The deck goes with him, and so does the cargo.
      *keel(s,b,e,p){
        const side=p.x>b.x+b.w/2?-1:1; // sinks the far end: run uphill or go with it
        yield* leap(s,b,side>0?b.x+b.w-120:b.x+120,b.base,.62,150,true);
        thump(s,b,e.x,b.y,'keel',.6);blow(s,b,{x0:-90,x1:90,up:80});
        b.tiltGoal=side*.075;b.tiltV+=side*.22;fx(b,'splash',{x:side>0?b.x+b.w+20:b.x-20,y:b.y+50,span:1.1,r:120});
        action(e,'attack',.5);e.progress=.3;e.actionTime=.15;e.hit=e.launched=true;
        const from=side>0?b.x+34:b.x+b.w-34,n=e.phase>=3?4:3;
        for(let i=0;i<n;i++)add(b,'barrel',{x:from+side*rnd(i+b.n)*50,y:b.y-620,vx:side*150,at:s.time,delay:i});
        b.haz.filter(h=>h.type==='barrel'&&!h.set).forEach((h,i)=>{h.set=true;h.y=b.y-520-i*430});
        while(e.progress<1)yield;
        yield* hold(.7);
        yield* own.ferryman.moves.cinders(s,b,e,p);
        yield* hold(.5);
        b.tiltGoal=0;
      },
      *swell(s,b,e,p){
        const d=p.x<e.x?1:-1;
        cue(s,b,'horn');
        yield* wind(s,b,'volley',.75,{name:'horn',tell:false,aim:-.9});
        add(b,'swell',{x:d>0?b.x-120:b.x+b.w+120,dir:d,speed:540,h:98,tell:.55});b.tiltV-=d*.2;
        yield* swing(s,b,.45);
        yield* hold(.55);
        yield* recover(b,1.0);
      },
      *swells(s,b,e,p){
        cue(s,b,'horn');
        yield* wind(s,b,'volley',.7,{name:'horn',tell:false,aim:-.9});
        add(b,'swell',{x:b.x-120,dir:1,speed:560,h:98,tell:.55});
        add(b,'swell',{x:b.x+b.w+120,dir:-1,speed:560,h:98,tell:.55+(p.x<b.x+640?.95:-.0),late:true});
        if(p.x>=b.x+640)b.haz.at(-2).tell=1.5;
        yield* swing(s,b,.45);yield* hold(1.0);
        yield* own.ferryman.moves.haul(s,b,e,p);
      },
      // The anchor orbits him: low across the boards, then high overhead.
      *whirl(s,b,e,p){
        const a=b.anchor;
        a.m='whirl';a.t=0;a.x=e.x;a.y=e.y-200;e.unarmed=true;cue(s,b,'whirl');
        yield* wind(s,b,'slam',.85,{name:'whirl',tell:false,each(){a.m='whirl'}});
        a.m='orbit';
        action(e,'windup',0);e.move='slam';e.progress=.5;
        const pass=.66,n=5,side=unit(p.x-e.x,e.face);
        b.spinning={at:s.time,pass,n,side,startX:e.x,walk:0};
        for(let k=0;k<n;k++){
          const low=k%5!==2&&k%5!==4,h={hit:false},d=k%2?side:-side; // travel direction of this pass
          cue(s,b,low?'sweepLow':'sweepHigh');
          b.spinning.low=low;b.spinning.k=k;b.spinning.next=k+1<n?((k+1)%5!==2&&(k+1)%5!==4):null;
          for(let u=0;u<1;){
            yield;u=min(1,u+DT/pass);b.spinning.u=u;
            const R=268;a.x=e.x-d*R*cos(PI*u);a.y=low?b.y-34-10*sin(PI*u):b.y-196;a.a=d*(PI/2);
            a.back=k%2;
            e.vx=unit(p.x-e.x,e.face)*(abs(p.x-e.x)>120?118:0);e.progress=.46+.1*sin(PI*u);
            b.spinning.walk=approach(b.spinning.walk,e.vx?1:0,DT*7);
            const body=low?p.y>b.y-68:p.y<b.y-34&&p.y-130<b.y-160;
            if(abs(p.x-a.x)<40&&body)touch(s,b,h,unit(e.x-p.x,1),true);
          }
        }
        b.spinning=null;b.spinRelease=s.time;e.vx=0;
        yield* own.ferryman.moves.haul(s,b,e,p);
      },
      *sky(s,b,e,p){
        const a=b.anchor;
        yield* wind(s,b,'slam',.6,{name:'sky',tell:false});
        a.m='sky';a.x=e.x+e.face*40;a.y=e.y-160;a.a=0;e.unarmed=true;cue(s,b,'throw');
        const h=add(b,'mark',{x:p.x,r:70,span:1.3});
        action(e,'attack',.9);e.hit=e.launched=true;
        for(let t=0;t<.5;t+=DT){a.y-=1700*DT;a.a+=DT*11;yield}
        yield* hold(.45);h.lock=true;h.lockAt=s.time;cue(s,b,'lock');
        yield* hold(.42);
        a.x=h.x;a.y=b.y-660;a.a=PI;cue(s,b,'fall');
        while(a.y<b.y-34){a.y+=2900*DT;yield}
        h.over=true;
        const q={hit:false};
        if(abs(p.x-a.x)<72&&p.y>b.y-140)touch(s,b,q,unit(a.x-p.x,1),true);
        for(const d of [-1,1])shot(s,a.x,b.y-24,d>0?0:PI,430,false,e,1,'wave');
        s.emit('slam',{x:a.x,y:b.y,kind:e.kind,face:e.face});b.tiltV+=sign(a.x-b.x-640)*.2;
        if(yield* own.ferryman.stuck(s,b,e,p,1.2))return;
        yield* own.ferryman.dragBack(s,b,e,p);
        yield* recover(b,.6);
      }
    },
    *enter(s,b){
      const e=b.e,a=b.anchor;
      e.hidden=true;e.x=b.x+b.w*.74;e.y=b.y+260;e.face=-1;
      cue(s,b,'horn');b.hornAt=s.time;
      yield* hold(.75);
      a.m='sky';a.x=e.x-90;a.y=b.y+120;a.a=PI;fx(b,'splash',{x:e.x-60,y:b.y+30,span:1,r:120});
      for(let u=0;u<1;){yield;u=min(1,u+DT/.42);a.y=b.y+120-430*sin(PI*u*.82)-60*u;a.a=PI+u*2*PI}
      a.y=b.y-34;a.a=PI-.3;a.m='bite';thump(s,b,a.x,b.y,'anchor',.6);b.tiltV-=.1;
      yield* hold(.42);cue(s,b,'taut');
      e.hidden=false;e.air=true;e.move='slam';action(e,'windup',0);b.tell=false;
      fx(b,'splash',{x:e.x+40,y:b.y+20,span:1.1,r:170});
      for(let u=0;u<1;){yield;u=min(1,u+DT/.62);e.y=b.y+240-240*u-250*sin(PI*u);e.progress=.3+.4*u}
      e.y=b.y;e.air=false;thump(s,b,e.x,b.y,'land',.7);b.card=s.time;cue(s,b,'name');b.steamAt=s.time;
      a.m='home';action(e,'recover',.8);
      yield* hold(1.35);
    },
    *turn(s,b,e,n){
      const p=s.p,a=b.anchor;
      if(n===2){
        yield* leap(s,b,at(b,.5),b.base,.6,130);
        yield* wind(s,b,'slam',.62,{tell:false,name:'castoff'});
        thump(s,b,e.x,b.y,'castoff',.7);cue(s,b,'castoff');
        b.afloat=true;b.castAt=s.time;b.tiltV+=.30;
        // The mooring span is gone: what is left under them is his ferry.
        s.level={...s.level,platforms:s.level.platforms.filter(q=>q!==b.base)};
        fx(b,'splash',{x:b.x+30,y:b.y+60,span:1.2,r:150});fx(b,'splash',{x:b.x+b.w-30,y:b.y+60,span:1.2,r:150});
        yield* swing(s,b,.45);yield* hold(1.0);b.n=1;
      }else{
        yield* leap(s,b,at(b,.5),b.base,.6,130);
        yield* wind(s,b,'volley',.7,{tell:false,name:'storm',aim:-1.2});
        cue(s,b,'storm');b.stormAt=s.time;b.flashAt=s.time;b.steamAt=s.time;b.tiltV-=.34;
        yield* swing(s,b,.45);yield* hold(.85);b.n=0;
      }
    },
    // The chain he threw at everyone else takes him down with it.
    dying(s,b,e,t,dt){
      const a=b.anchor,d=b.sinkDir||(b.sinkDir=b.deadX>b.x+b.w/2?1:-1),edge=d>0?b.x+b.w:b.x;
      e.whole=true;
      if(t<.75){e.x=b.deadX+d*22*ease(t/.6)}
      if(t>=.7&&!b.d1){b.d1=true;e.unarmed=true;a.m='sink';a.x=e.x+d*60;a.y=b.y-90;a.vx=d*max(420,abs(edge-e.x)*1.3);a.vy=-430;cue(s,b,'throw')}
      if(a.m==='sink'){
        a.vy+=1500*dt;a.x+=a.vx*dt;a.y+=a.vy*dt;a.a+=d*dt*6;
        const out=(a.x-edge)*d;
        if(out<30&&a.y>b.y-32){a.y=b.y-32;a.vy=0;a.vx=d*max(abs(a.vx),620)}
        if(out>=30)a.vx=d*max(0,abs(a.vx)-1900*dt);
        if(a.y>b.y+110&&!b.d2){b.d2=true;b.yankAt=t;b.yankX=e.x;fx(b,'splash',{x:a.x,y:b.y+84,span:1.1,r:110});cue(s,b,'taut')}
      }
      if(b.d2){
        const u=clamp((t-b.yankAt-.42)/.72,0,1);
        e.x=b.yankX+(edge+d*74-b.yankX)*u*u;b.scrape=u>0&&u<1;
        if(u>=1){
          const v=t-b.yankAt-1.14;e.y=b.y-90*v+1150*v*v;e.fallAngle=d*min(1.25,v*2.2);
          if(e.y>b.y+150&&!b.d3){b.d3=true;fx(b,'splash',{x:e.x,y:b.y+88,span:1.6,r:260});thump(s,b,e.x,b.y+60,'plunge',.8);b.tiltV+=d*.30;b.calmAt=s.time}
          if(e.y>b.y+330)e.hidden=true;
        }
      }
    }
  };

  // ================================================================ THE IVORY JANISSARY
  // Everything he does lands on the mehter drum: read the drum, not the man.
  const beatOf=(b,t)=>(t-b.beat.t0)/b.beat.T;
  function tempo(s,b,T){b.beat={t0:s.time,T,n:-1}}
  function next(s,b,k=1,lead=0){return b.beat.t0+(ceil(beatOf(b,s.time+lead)-.02)+k-1)*b.beat.T}
  function* until(s,t){while(s.time<t)yield}
  own.janissary={
    deathTime:3.4,rest:[.42,.30,.18],patience:8,
    order:[['march','mortar','ram','march','mortar'],
      ['lanes','muskets','shade','march','mortar','lanes'],
      ['kazan','march','lanes','mortar','shade','kazan','muskets']],
    pick(s,b,name){return name==='ram'&&abs(s.p.x-b.e.x)<140?'march':name},
    dress(s,b){tempo(s,b,.62)},
    begin(s,b){b.rest=.2},
    world(s,b,e,p){
      const n=floor(beatOf(b,s.time));
      if(n!==b.beat.n){
        b.beat.n=n;b.drumAt=s.time;
        const bar=((n%8)+8)%8,accent=bar===0||bar===4?2:bar===2||bar===5||bar===6?1:0;
        b.accent=accent;
        if(e.hp>0)s.emit('bossDrum',{x:e.x,y:e.y,face:e.face,kind:b.kind,beat:bar,accent,phase:e.phase});
      }
      const f=b.sancak;
      if(f&&!f.fell){
        if(sliced(s,f,f.x,b.y-70,26)){f.hits--;f.hitAt=s.time;s.emit('guard',{x:f.x,y:b.y-80,face:p.face,kind:b.kind,rite:'sancak'})}
        if(f.knot.load.openAt!=null)f.hits=0;
        if(f.hits<=0){
          f.fell=s.time;f.dir=p.x<f.x?1:-1;const i=s.knots.indexOf(f.knot);if(i>=0)s.knots.splice(i,1);
          cue(s,b,'banner');fx(b,'leaves',{x:f.x,y:b.y-120,span:1.4});
          if(e.hp>0&&!b.turning){sim.wound(s,e,14,unit(e.x-p.x),80,'cargo');if(e.hp>0&&!b.turning)reel(s,b,2.0,{how:'banner',big:.7})}
        }
      }
    },
    release(s,b){b.shadeAt=null;b.march=null},
    plant(s,b,x){
      const f=b.sancak={x,at:s.time,hits:3,knot:{x,y:b.y-226,load:{openAt:null,banner:true}}};
      s.knots.push(f.knot);cue(s,b,'plant');thump(s,b,x,b.y,'plant',.4);
    },
    moves:{
      // Two steps and a cut, two steps and a cut, then the kos and the real blow.
      *march(s,b,e,p){
        const fast=e.phase===3,T=b.beat.T,cuts=fast?4:3;
        let when=next(s,b,1,.42);
        b.march={from:when,n:cuts};
        for(let k=0;k<cuts;k++){
          const last=k===cuts-1;
          if(last)when+=T*(fast?0:1); // the held breath before the last drum
          b.chain=!last;
          const dur=last?.44:.34,rel=last?.28:.18;
          const t=max(.2,when-s.time-dur*rel);
          yield* wind(s,b,last?'slam':'slash',t,{name:last?'march4':'march',range:last?160:157,each:u=>{
            const gap=abs(p.x-e.x);e.vx=u>.25&&u<.92&&gap>104?e.face*min(330,(gap-96)*3.4):0;
          }});
          e.vx=0;
          yield* swing(s,b,dur,u=>{
            if(u<rel||u>.62)return;
            if(!e.launched){
              e.launched=true;s.emit(last?'slam':'swipe',{x:e.x+e.face*(last?98:60),y:e.y,face:e.face,kind:e.kind});
              if(last)for(const d of [-1,1])shot(s,e.x+e.face*98,e.y-24,d>0?0:PI,400+e.phase*20,false,e,1,'wave');
            }
            const r=last?blow(s,b,{x0:26,x1:170,up:70}):blow(s,b,{x0:0,x1:158,up:84,amount:2,push:90});
            if(r==='parry'&&last&&e.hp>0&&!b.turning)reel(s,b,1.6,{how:'drum',big:.6});
          });
          if(!b.script)return;
          when+=T;
        }
        b.chain=false;b.march=null;
        yield* recover(b,.85);
      },
      *ram(s,b,e){
        const when=next(s,b,2,.3);
        yield* wind(s,b,'rush',max(.5,when-s.time-.08));
        const r=yield* charge(s,b,{up:112});
        yield* recover(b,.85);
      },
      // Shells go up on the beat and come down on the beat. The last is a dud.
      *mortar(s,b,e,p){
        const n=e.phase===3?5:3,T=b.beat.T;
        yield* wind(s,b,'volley',max(.45,next(s,b,1,.45)-s.time-.12),{name:'mortar',tell:false,aim:-1.25});
        const first=next(s,b,1,.02),fly=T*3,walk=unit(p.x-e.x,e.face);
        action(e,'attack',T*n+.2);e.hit=e.launched=true;
        for(let i=0;i<n;i++){
          yield* until(s,first+i*T);
          b.boomAt=s.time;
          const last=i===n-1;
          const x1=e.phase===3&&!last?clamp(b.x+b.w*(walk>0?.12+.2*i:.88-.2*i),b.x+50,b.x+b.w-50):
            clamp(p.x+(last?clamp(p.face*88,-88,88):p.vx*.32),b.x+60,b.x+b.w-60);
          add(b,'shell',{x0:e.x-e.face*12,y0:e.y-190,x1,at:s.time,fly,h:330,r:last?104:78,top:96,dud:last?T*2.4:0,what:'mortar'});
          s.emit('fire',{x:e.x-e.face*12,y:e.y-200,kind:e.kind,face:e.face});
          e.progress=.28;e.actionTime=.28*e.duration;
        }
        action(e,'recover',T*2);
        yield* hold(T*2.4);
      },
      // The courtyard is a drum skin: every other square answers, turn about.
      *lanes(s,b,e,p){
        const T=b.beat.T,n=e.phase===3?6:4,w=b.w/6;
        yield* wind(s,b,'slam',max(.45,next(s,b,1,.45)-s.time-.12),{name:'lanes',tell:false});
        action(e,'attack',.45);e.hit=e.launched=true;thump(s,b,e.x,b.y,'plant',.35);
        const first=next(s,b,1,.02);
        for(let k=0;k<n;k++){
          const t=first+k*T;
          for(let i=(k+(b.n&1))%2;i<6;i+=2)add(b,'lane',{x:b.x+i*w,w,at:t,tell:T,k});
        }
        yield* until(s,first+T*(n-1));
        yield* recover(b,.95);
      },
      // The vanished orta kneels at the edge. Low line: jump. High line: stand.
      *muskets(s,b,e,p){
        const T=b.beat.T,n=e.phase===3?5:4,d=p.x<b.x+b.w/2?-1:1;
        yield* wind(s,b,'volley',max(.45,next(s,b,1,.45)-s.time-.1),{name:'muskets',tell:false,aim:-.4});
        const first=next(s,b,1,.02);b.orta={at:s.time,dir:d,end:first+T*(n+1)};cue(s,b,'orta');
        // Schedule on the conductor's beat, before the sword animation
        // yields. Otherwise the opening shot loses .4 s of its warning.
        const pattern=[0,1,0,0,1];
        for(let k=0;k<n;k++)add(b,'volley',{dir:d,lift:pattern[k]?156:38,at:first+k*T,tell:T,k});
        yield* swing(s,b,.4);
        action(e,'recover',T*n);
        yield* until(s,first+T*(n+.4));
      },
      // Under the plane tree he is only a pair of eyes, one beat early.
      *shade(s,b,e,p){
        const T=b.beat.T,n=e.phase===3?3:2;
        for(let k=0;k<n;k++){
          const last=k===n-1;
          action(e,'idle');b.fadeAt=s.time;yield* hold(.16);e.hidden=true;cue(s,b,'shade');
          const when=next(s,b,3,0);
          yield* until(s,when-T*1.15);
          const side=(k+b.n)%2?1:-1;
          e.x=clamp(p.x+side*112,b.x+60,b.x+b.w-60);e.face=unit(p.x-e.x,1);b.shadeAt=s.time;cue(s,b,'eyes');
          yield* until(s,when-.36);
          e.hidden=false;e.face=unit(p.x-e.x,e.face);b.chain=!last;
          yield* wind(s,b,'slash',.30,{name:'shade',range:158});
          b.shadeAt=null;
          yield* swing(s,b,.36,u=>{
            if(u<.18||u>.6)return;
            if(!e.launched){e.launched=true;s.emit('swipe',{x:e.x,y:e.y,face:e.face,kind:e.kind})}
            const r=blow(s,b,{x0:-10,x1:162,up:90,amount:last?3:2,push:last?290:80});
            if(r==='parry'&&last&&e.hp>0&&!b.turning)reel(s,b,1.4,{how:'eyes',big:.55});
          });
          if(!b.script)return;
        }
        b.chain=false;
        yield* recover(b,.95);
      },
      // The kettle of the corps. Overturned, it means there is no more talking.
      *kazan(s,b,e,p){
        yield* wind(s,b,'rush',max(.62,next(s,b,2,.2)-s.time-.08),{name:'kazan',tell:false});
        const h=add(b,'kazan',{x:e.x+e.face*92,vx:e.face*455,bounce:1,tell:.05,spin:0});
        thump(s,b,h.x,b.y,'kazan',.45);
        action(e,'attack',.45);e.hit=e.launched=true;while(e.progress<1)yield;
        yield* hold(.8);
        yield* recover(b,1.0);
      }
    },
    *enter(s,b){
      const e=b.e;
      e.hidden=true;e.x=b.x+b.w*.94;e.y=b.y;e.face=-1;tempo(s,b,.62);b.lit=0;
      const T=b.beat.T;
      yield* until(s,b.beat.t0+T);b.lit=1;b.litAt=s.time;cue(s,b,'torch');
      yield* until(s,b.beat.t0+T*2);b.lit=2;b.litAt=s.time;cue(s,b,'torch');
      // Two paces and a halt, as the band would have it.
      e.hidden=false;e.alpha=0;
      for(let k=0;k<2;k++){
        const x0=e.x,x1=b.x+b.w*(k?.74:.84),t0=s.time;
        while(s.time<t0+T*.86){
          const u=(s.time-t0)/(T*.86);e.alpha=min(1,e.alpha+DT*2.2);
          e.x=x0+(x1-x0)*u;e.vx=-150;if(e.action!=='run')action(e,'run');e.stridePx+=150*DT;yield;
        }
        action(e,'idle');e.vx=0;thump(s,b,e.x,b.y,'march',.2);
        yield* until(s,b.beat.t0+T*(3+k));
      }
      e.alpha=1;b.lit=3;b.litAt=s.time;b.card=s.time;cue(s,b,'name');
      e.move='slash';b.tell=false;action(e,'windup',T*.8);while(e.progress<1)yield;
      action(e,'attack',.4);e.hit=e.launched=true;while(e.progress<1)yield;
      action(e,'idle');yield* hold(T*.9);
    },
    *turn(s,b,e,n){
      const p=s.p;
      if(n===2){
        yield* leap(s,b,at(b,p.x<b.x+640?.72:.28),b.base,.55,110);
        yield* wind(s,b,'slam',.6,{tell:false,name:'plant'});
        b.shadeFrom=s.time;cue(s,b,'dusk');
        yield* swing(s,b,.42);
        own.janissary.plant(s,b,at(b,.5));tempo(s,b,.60);
        yield* hold(1.1);b.n=0;
      }else{
        const f=b.sancak;if(f&&!f.fell){f.fell=s.time;f.dir=1;f.burn=true;const i=s.knots.indexOf(f.knot);if(i>=0)s.knots.splice(i,1)}
        yield* leap(s,b,at(b,.5),b.base,.55,110);
        yield* wind(s,b,'slam',.7,{tell:false,name:'kazan'});
        b.burnAt=s.time;cue(s,b,'kazan');thump(s,b,e.x,b.y,'kazan',.7);tempo(s,b,.50);
        yield* swing(s,b,.42);
        for(const d of [-1,1])for(let i=1;i<4;i++)add(b,'fire',{x:e.x+d*(60+i*86),w:32,at:s.time+i*.09,live:1.3});
        yield* hold(1.0);b.n=0;
      }
    },
    // Last drum. The ivory splits along the seams and the corps lets go of him.
    dying(s,b,e,t){
      for(const [i,k] of [.25,.95,1.65].entries())if(t>=k&&(b.cracks||0)<=i){
        b.cracks=i+1;b.crackAt=s.time;s.emit('bossDrum',{x:e.x,y:e.y,face:e.face,kind:b.kind,beat:0,accent:2,phase:3,last:true});
        fx(b,'ivory',{x:e.x,y:b.y-e.stats.height*.55,n:i===2?34:9,span:i===2?1.6:.9,r:i===2?1:.5});
        if(i===2)thump(s,b,e.x+78*e.face,b.y,'fallen',.6);
      }
      if(t>1.7&&!b.d3){b.d3=true;fx(b,'leaves',{x:e.x,y:b.y-150,span:1.6});b.burnAt=null;b.calmAt=s.time}
    }
  };

  // ---------------------------------------------------------------- hook up
  const text={
    tide:{action:'jump',text:'Climb above the coins',ready:true},
    ring:{action:'attack',text:'Strike the token back',ready:true},
    tap:{action:'bow',text:'Shoot the gold valve',ready:true},
    hand:{action:'dash',text:'Dash through the hand',ready:true},
    anchor:{action:'grapple',text:'Hook the anchor and stand on it',ready:true},
    barrel:{action:'attack',text:'Cut the barrel',ready:true},
    swell:{action:'jump',text:'Jump the wave',ready:true},
    dud:{action:'attack',text:'Cut the fuse',ready:true},
    banner:{action:'attack',text:'Cut down his banner',ready:true},
    kazan:{action:'attack',text:'Strike the cauldron back',ready:true}
  };
  function hint(s,e){
    const b=s.b1;if(!b||b.intro||b.turning)return null;
    const p=s.p,once=(k,n=3)=>(b.told[k]||0)<n;
    let found=null;
    for(const h of b.haz){
      if(h.type==='tide'&&s.time-h.at<h.tell+.5&&p.y>b.y-60)found='tide';
      else if(h.type==='pour'&&h.knot&&p.energy>=21&&once('tap'))found=found||'tap';
      else if(h.type==='hand'&&once('hand',4)&&s.time>h.at)found='hand';
      else if(h.type==='ring'&&!h.back&&abs(h.x-p.x)<300&&once('ring'))found=found||'ring';
      else if(h.type==='swell'&&once('swell',4))found='swell';
      else if(h.type==='barrel'&&!h.back&&!h.broken&&abs(h.x-p.x)<280&&once('barrel'))found=found||'barrel';
      else if(h.type==='shell'&&h.dud&&h.on&&!h.back&&once('dud'))found='dud';
      else if(h.type==='kazan'&&!h.back&&once('kazan'))found='kazan';
    }
    if(b.anchor?.m==='stuck')found='anchor';
    if(!found&&b.sancak&&!b.sancak.fell&&abs(p.x-b.sancak.x)<230&&once('banner',4))found='banner';
    if(found!==b.telling){if(b.telling)b.told[b.telling]=(b.told[b.telling]||0)+1;b.telling=found}
    if(found)return text[found];
    // Seal and wave parries keep the timed WAIT / READY cue of the simulation.
    return e.kind==='janissary'?null:undefined;
  }
  function armor(s,e,amount,dir,source){
    const b=s.b1;
    if(!b)return amount;
    if(b.intro||e.hidden)return null;
    if(b.open>s.time&&source!=='cargo')amount=ceil(amount*1.5);
    if(b.sancak&&!b.sancak.fell&&source!=='cargo')amount=max(1,floor(amount*.6));
    if(b.turning){
      const line=e.maxHp*(phases[e.phase-1]??0);
      amount=min(amount,floor(e.hp-line)-1);
      if(e.phase>=3)amount=min(amount,e.hp-1);
      if(amount<=0)return null;
    }else if(e.phase<3){
      // The blow that opens a phase never spends the next one.
      amount=min(amount,max(1,ceil(e.hp-e.maxHp*(phases[e.phase-1]-.04))));
    }
    return amount;
  }
  const phases=[.67,.34];
  function phase(s,e,n){
    const b=stage(s,e);
    b.now=s.time;
    clearHaz(s,b);e.vx=0;e.hidden=false;e.fallV=0;e.crackAt=null;b.open=0;b.chain=false;
    own[e.kind].release?.(s,b);
    b.turning=true;b.phaseAt=s.time;b.mood=n;
    s.shots.length=0;
    const x=s.p.x<b.x+640?b.x+b.w-150:b.x+150;
    s.level.pickups.push({kind:'heart',x,y:b.y-54,id:e.id+'-phase-'+n,taken:false});
    action(e,'stunned',.55);b.openLock=0;
    const act=own[e.kind].turn(s,b,e,n);
    b.script=(function*(){
      yield* recover(b,.5);
      yield* act;
      b.turning=false;b.rest=.25;
      if(e.action!=='idle')action(e,'idle');
    })();
    action(e,'recover',.5);
  }
  function struck(s,e,source,{broken,precise,stagger}){
    const b=stage(s,e);
    if(b.intro||b.turning||e.hp<=0)return;
    if(source!=='cargo'&&b.open<=s.time)b.press=(b.press||0)+1;
    if(stagger){
      if(b.chain){e.flash=.1;return}
      if(e.action==='stunned'&&e.duration-e.actionTime>.64)return;
      reel(s,b,b.last?1.6:.64,{name:b.last?'stunned':'hurt',how:'parry',big:b.last?.6:0});b.last=false;
    }else if((broken||precise)&&s.time>=b.openLock&&!e.air){
      b.openLock=s.time+5;reel(s,b,broken?.85:.6);
    }
  }
  function opening(e){
    if(e.air||e.progress<.12)return '';
    return e.move==='rush'?'pass':e.move==='slam'?'crown':e.move==='slash'?'air':'pass';
  }
  function wake(s,e){
    const b=stage(s,e),o=own[e.kind];
    b.now=b.wokeAt=s.time;b.intro=o.enter(s,b);
    e.hidden=true;
  }
  // Five figures share the same armour joints in RainFoes. The timing of
  // the fall is specific to each fight. These are seconds on the fight
  // clock, including the pauses between the last Janissary drum beats.
  const floorAt={collector:1,janissary:1.65,cranequeen:1.41,emperor:1.92};
  const kneeAt={collector:.46,janissary:.95,cranequeen:.72,emperor:.96};
  const mix=(x,y,k)=>x+(y-x)*k;
  const pulse=(t,start,crest,end)=>ease((t-start)/(crest-start))*(1-ease((t-crest)/(end-crest)));
  // Match velocities through an in-between pose and ease only at an
  // extremum. A knee should not hesitate halfway to the deck.
  function score(rows){
    const slope=rows.map((p,i)=>p.map((v,j)=>{
      if(!i||i===rows.length-1||!j)return 0;
      const a=rows[i-1],b=rows[i+1],left=(v-a[j])/(p[0]-a[0]),right=(b[j]-v)/(b[0]-p[0]);
      return left*right<=0?0:2*left*right/(left+right);
    }));
    return (t,out)=>{
      let i=0;while(i<rows.length-2&&rows[i+1][0]<t)i++;
      const a=rows[i],b=rows[i+1],dt=b[0]-a[0],u=clamp((t-a[0])/dt,0,1),w=u*(1-u);
      for(let j=1;j<a.length;j++)out[j]=mix(a[j],b[j],u*u*(3-2*u))+dt*w*((1-u)*slope[i][j]-u*slope[i+1][j]);
      return out;
    };
  }
  // Pelvis, lean, upper spine and chin. Then the planted heel positions
  // and lifts. Both hands are keyed relative to the deck, so a palm or
  // cane can take weight while the elbows and shoulders continue through.
  const ending={
    collector:score([
      [0,0,-70,.08,0,0, 20,0,-20,0, 5,-66,3.04, 28,-75],
      [.106,-8,-73,-.235,-.13,-.19, 20,4,-20,0, -13,-86,2.51, 21,-94],
      [.23,-13,-63,.04,.21,.27, 20,0,-34,10, 8,-71,2.69, 8,-96],
      [.35,-18,-54,.34,.14,.31, 20,0,-47,0, 20,-59,2.79, 2,-83],
      [.46,-19,-39,.63,.19,.37, 20,0,-47,0, 20,-59,2.79, 1,-70],
      [.59,-22,-42,.46,.09,.27, 20,0,-47,0, 20,-59,2.79, 8,-64],
      [.73,-26,-44,.12,-.18,.05, 20,0,-47,0, -14,-66,2.34, 11,-76],
      [.867,-33,-35,-.48,-.33,-.24, 17,5,-36,0, -65,-50,2.1, -4,-79],
      [.962,-40,-27,-1.15,-.16,-.27, 16,10,-21,0, -90,-14,1.9, -52,-65],
      [1,-43,-21,-1.53,-.04,-.08, 16,8,-14,0, -94,-8,1.77, -79,-42],
      [1.097,-47,-25,-1.38,-.045,.12, 16,0,-10,9, -94,-8,1.72, -85,-48],
      [1.242,-48,-22,-1.524,-.02,-.045, 16,0,-7,0, -95,-8,1.64, -92,-17],
      [1.441,-48,-22,-1.519,-.03,.02, 16,0,-7,0, -95,-8,1.66, -99,-9]
    ]),
    janissary:score([
      [0,0,-68,.08,0,0, 24,0,-24,0, 4,-64,2.63, 27,-73],
      [.13,-8,-74,-.16,-.115,-.25, 24,6,-24,0, -12,-91,2.06, 26,-102],
      [.25,-14,-59,.34,.19,.29, 24,0,-32,9, 7,-84,2.39, 6,-91],
      [.43,-14,-64,.14,.074,.06, 24,0,-43,0, 9,-87,2.43, 9,-95],
      [.73,-11,-64,.09,.06,.22, 24,0,-43,0, 14,-85,2.58, 7,-91],
      [.865,-8,-53,.25,.16,.38, 24,0,-50,4, 21,-73,2.6, 16,-79],
      [.95,-7,-35,.62,.11,.42, 24,0,-53,0, 31,-64,2.43, 32,-56],
      [1.088,-9,-41,.47,.083,.21, 24,0,-53,0, 30,-59,2.49, 27,-49],
      [1.287,-12,-42,.294,.041,.074, 24,0,-53,0, 19,-37,2.28, 20,-57],
      [1.43,-8,-39,.405,.155,.27, 24,0,-53,0, 24,-35,2, 33,-47],
      [1.56,4,-35,.88,.24,.39, 25,0,-53,0, 44,-24,1.89, 62,-10],
      [1.65,18,-28,1.483,.084,.066, 16,0,-43,12, 58,-10,1.69, 63,-9],
      [1.737,20,-31,1.323,.064,-.086, 11,2,-42,15, 62,-10,1.57, 63,-9],
      [1.86,23,-27,1.509,.047,.073, -7,7,-39,0, 66,-9,1.58, 65,-9],
      [2.12,23,-27,1.526,.027,.049, -14,0,-39,0, 72,-9,1.56, 71,-9]
    ]),
    ferryman:score([
      [0,0,-68,.071,0,0, 24,0,-24,0, 4,-74,2.59, 27,-72],
      [.115,-10,-73,-.28,-.13,-.15, 24,5,-24,0, -15,-97,2.05, 13,-108],
      [.28,-16,-55,.276,.21,.26, 24,0,-37,7, -2,-78,2.22, 18,-87],
      [.45,-17,-44,.51,.14,.34, 24,0,-44,0, 17,-66,2.36, 8,-73],
      [.565,-14,-51,.12,-.09,.09, 24,0,-44,0, 24,-94,1.54, 24,-86],
      [.71,-2,-61,-.13,-.21,-.19, 24,0,-44,0, -32,-102,.97, 36,-79],
      [.84,3,-61,.05,-.09,-.14, 24,0,-34,7, -19,-99,1.13, 36,-82],
      [1.014,1,-53,.23,.11,.21, 24,0,-24,0, -2,-87,1.36, 26,-72],
      [1.35,-1,-59,.115,.047,.034, 24,0,-24,0, -8,-78,1.53, 29,-76],
      [1.95,-2,-62,.035,.006,-.02, 24,0,-24,0, -13,-83,1.55, 24,-82]
    ])
  };
  ending.cranequeen=score([
    [0,0,-69,.09,0,0, 20,0,-20,0, 4,-84,3.12, 28,-73],
    [.121,-5,-76,-.214,-.19,-.18, 20,8,-20,0, -24,-115,2.52, 34,-116],
    [.215,-11,-73,-.31,-.089,-.14, 18,12,-20,0, -49,-127,1.9, 28,-127],
    [.399,-18,-67,.04,.125,.17, 11,0,-33,14, -41,-105,2.11, 48,-99],
    [.596,-19,-51,.315,.109,.174, 11,0,-50,7, -37,-62,2.6, 25,-79],
    [.72,-21,-33,.641,.194,.299, 11,0,-56,0, -19,-24,2.8, 37,-31],
    [.861,-22,-39,.34,.089,.136, 11,0,-56,0, -31,-43,2.61, 39,-48],
    [1.066,-24,-42,-.099,-.145,-.142, 11,0,-56,0, -63,-63,2.21, 14,-76],
    [1.194,-31,-39,-.43,-.128,-.197, 11,0,-56,0, -73,-41,2.03, 5,-77],
    [1.319,-35,-29,-.936,-.28,-.29, 11,4,-38,0, -84,-9,1.91, -38,-65],
    [1.41,-42,-22,-1.519,-.07,-.012, 11,6,-18,0, -84,-8,1.78, -76,-33],
    [1.508,-46,-24,-1.355,-.068,.081, 10,2,-11,11, -84,-8,1.69, -83,-44],
    [1.689,-47,-21,-1.522,-.034,-.021, 10,0,-7,0, -87,-8,1.58, -89,-24],
    [1.94,-47,-21,-1.518,-.036,.03, 10,0,-7,0, -92,-8,1.61, -95,-10]
  ]);
  ending.emperor=score([
    [0,0,-68,.07,0,0, 24,0,-24,0, 5,-65,2.62, 27,-72],
    [.11,-10,-75,-.252,-.19,-.099, 24,3,-24,0, -11,-106,1.76, 19,-102],
    [.219,-12,-68,-.028,.021,.14, 24,0,-38,12, 8,-113,1.57, 15,-91],
    [.462,-16,-59,.315,.137,.29, 24,0,-49,0, 14,-71,1.87, 18,-89],
    [.591,-14,-63,.22,.107,.191, 24,0,-49,0, 17,-69,2.05, 8,-101],
    [.782,-8,-68,.073,.017,.06, 24,0,-49,0, 15,-82,2.29, 15,-96],
    [.902,-6,-52,.214,.126,.213, 24,0,-49,0, 11,-62,2.19, 20,-85],
    [.96,-7,-35,.447,.2,.332, 24,0,-49,0, 17,-36,2.12, 14,-67],
    [1.093,-8,-41,.367,.105,.275, 24,0,-49,0, 16,-42,2.18, 11,-74],
    [1.344,-11,-46,.059,-.085,-.193, 24,0,-49,0, 1,-57,2.23, 19,-89],
    [1.521,-10,-45,.081,.032,-.105, 24,0,-49,0, 0,-55,2.33, 15,-81],
    [1.724,-2,-39,.538,.192,.294, 24,0,-49,0, 31,-33,2.41, 36,-55],
    [1.846,14,-35,1.078,.188,.214, 24,0,-43,4, 57,-17,2.46, 66,-9],
    [1.92,25,-25,1.505,.065,.025, 17,0,-34,8, 65,-9,2.42, 66,-9],
    [2.014,28,-29,1.374,.03,-.07, 12,1,-33,13, 66,-9,2.32, 68,-9],
    [2.142,30,-26,1.507,.055,.036, -2,8,-32,0, 71,-9,2.21, 70,-9],
    [2.4,30,-26,1.528,.03,.022, -8,0,-32,0, 77,-9,2.18, 76,-9]
  ]);
  // RainFoes uses a common clock for the eye light, cloth folds, scuff
  // and fade. Bring its ground mark to the actual fall of the shoulder.
  function fallPhase(e,t){
    const k=e.kind,ground=floorAt[k];
    if(!ground)return .06+.254*ease(t/.69);
    const knee=kneeAt[k];
    if(t<knee)return .31*ease(t/knee);
    if(t<ground)return .31+.311*ease((t-knee)/(ground-knee));
    const end=k==='collector'?2.59:k==='cranequeen'?2.99:k==='janissary'?3.12:3.43;
    return t<ground+.21?.621+.089*ease((t-ground)/.21):.71+.29*ease((t-ground-.21)/(end-ground-.21));
  }
  // Convert the deck-space targets into a local wrist under the rotating
  // ribs. The shoulder glides within the socket before the elbow straightens.
  function reach(q,near,x,y){
    const hand=near?q.hand:q.front,socket=near?q.near:q.far;
    const c=cos(q.lean),s=sin(q.lean),dx=x-q.hip.x,dy=y-q.hip.y;
    const X=c*dx+s*dy,Y=c*dy-s*dx;
    const a=X-socket.x,b=Y-socket.y,d=max(.01,hypot(a,b));
    const give=4.1*(1-Math.exp(-max(0,d-49)*.19))/d;
    socket.x+=a*give;socket.y+=b*give;
    const travel=min(1,54/d+give);
    hand.x=X-a*(1-travel);hand.y=Y-b*(1-travel);
  }
  function drop(q,x,y,angle){
    const c=cos(q.lean),s=sin(q.lean),dx=x-q.hip.x,dy=y-q.hip.y;
    q.pose.dropped={x:dx*c+dy*s,y:dy*c-dx*s,angle:angle-q.lean};
  }
  const wristMarks=new WeakMap();
  const releases=new WeakMap();
  function releaseAt(e){
    let origin=releases.get(e);
    if(origin)return origin;
    const a=ending[e.kind](.124,new Float64Array(15)),f=e.face,h=e.stats.height/150;
    origin={x:e.x+a[10]*h*f,y:e.y+a[11]*h,
      angle:atan2(-cos(a[12]),sin(a[12])*f),face:f};
    releases.set(e,origin);return origin;
  }
  // Resolve the chain against the final hand, including the crossfade
  // into an interrupted action and the deck constraint on the grip.
  function getWrist(e){
    const q=wristMarks.get(e);
    if(!q?.hand)return null;
    const c=cos(q.lean),s=sin(q.lean),scale=e.stats.height/150;
    const x=(q.hip.x+c*q.hand.x-s*q.hand.y)*q.viewFace*scale;
    const y=(q.hip.y+s*q.hand.x+c*q.hand.y)*scale;
    const tilt=e.fallAngle||0;
    return {x:x*cos(tilt)-(y+70)*sin(tilt),y:(y+70)*cos(tilt)+x*sin(tilt)-70};
  }
  // The wing pins and the last light under a breastplate are painted
  // on different layers from the body. Use the same rib cage for both.
  function yoke(e,t,offset=0){
    const a=ending[e.kind](t,new Float64Array(15)),h=e.stats.height/150;
    const lean=a[3],angle=lean+a[4],l=38+offset;
    return {x:(a[1]+16*sin(lean)+l*sin(angle))*h,
      y:(a[2]-16*cos(lean)-l*cos(angle))*h,angle};
  }
  function drift(e,q,k,t){
    // Each captain loses a different implement. The Janissary holds
    // through the second drum, the Collector tries to lean on the cane.
    if(k==='collector'||k==='janissary'){
      const coin=k==='collector',release=coin?.59:.95,impact=coin?.94:1.49;
      if(t>=release){
        const u=clamp((t-release)/(impact-release),0,1);
        const b=pulse(t,impact,impact+.044,impact+.17);
        const x=coin?20+6*u:31+23*u;
        const y=mix(coin?-59:-64,coin?-10:-8,u*u)-5*b;
        const a=mix(coin?2.79:2.43,PI*.5+.012,ease(u))-.072*b;
        // As the wrist lets go the tip slides, still supported by the floor.
        drop(q,x,min(y,(coin?62:80)*cos(a)-1),a);
      }
    }else if(k!=='ferryman'&&t>=.124)q.pose.dropped={x:0,y:0,angle:0,hidden:true};
  }
  function pullChain(e,q,t,row){
    const b=e.b1view;
    if(!b)return;
    const d=(b.sinkDir||1)*q.viewFace;
    // A small rear step takes the recoil of the thrown anchor, followed
    // by a catch with both hands. At the end of the rope both boots skid.
    const recoil=pulse(t,.45,.72,1.23);
    const caught=b.yankAt==null?-1:t-b.yankAt;
    const snap=pulse(caught,0,.086,.36),stand=pulse(caught,.13,.37,.72);
    const drag=ease((caught-.345)/.414),tumble=ease((caught-.94)/.37);
    const lean=d*(snap*.39-stand*.53+drag*.43-tumble*.64);
    row[1]+=d*(snap*11-stand*11+drag*9);
    row[2]+=snap*6+stand*9+drag*15-12*tumble;
    row[3]+=lean;row[4]+=lean*.44;row[5]+=lean*.34;
    row[6]+=drag*(13*d-7)+tumble*14;
    row[8]+=drag*(10*d+6)-tumble*10;
    row[7]+=tumble*25+10*snap;
    row[9]+=tumble*19+8*stand;
    const reach=ease((t-.54)/.173),k=pulse(t,.75,1.09,1.6);
    const stretch=8*k+17*snap+21*drag-17*tumble;
    row[10]=mix(row[10],d*(26+stretch),reach);
    row[11]=mix(row[11],-94+14*k+17*drag+8*snap-13*stand,reach);
    row[13]=mix(row[13],d*(18+stretch),reach);
    row[14]=mix(row[14],row[11]+6,reach);
    row[4]-=.126*recoil;row[5]+=.18*stand;
  }
  // The cable pulls against the whole body. The hips counter the
  // orbit, the gloves lead the change of height and the planted boot
  // travels back by exactly as much street as the Ferryman advances.
  function castIron(e,t,q){
    const b=e.b1view,a=b?.anchor;if(!a||e.air||b.intro)return;
    const orbit=b.spinning,cast=a.m==='whirl';
    if(orbit||cast){
      const start=orbit?.at??t-a.t;
      const dt=max(0,t-start),u=orbit?dt/orbit.pass:0;
      const spin=orbit?PI*u:a.a-PI/2;
      const side=orbit?orbit.side*q.viewFace:q.viewFace;
      const reachX=cos(spin)*side,lift=sin(spin)*side;
      // Take the strain before lifting the weight to head height.
      const up=orbit?ease((u-1.8)/.31)-ease((u-2.8)/.31)+ease((u-3.8)/.31):1;
      const step=orbit?(e.x-orbit.startX)*q.viewFace*150/e.stats.height:0;
      const gait=orbit?orbit.walk*(1-ease((u-orbit.n+.26)/.26)):0;
      const load=orbit?ease(dt/.156)*(1-ease((u-orbit.n+.24)/.24)):0;
      const brace=cast&&t-(b.spinRelease??-9)>.23?ease(a.t/.18):1;
      const release=cast&&b.act==='haul'?ease((a.t-.78)/.2):0;
      const drag=reachX*load,bend=lift*(cast?.62:load);
      const boot=(foot,lead)=>{
        const v=step/74+(lead?.5:0),p=v-floor(v),k=ease((p-.56)/.44);
        const move=(.28-p+k)*74;
        const rise=sin(PI*k);
        foot.x=mix(foot.x,(lead?27:-27)+gait*move,brace);
        foot.y=mix(foot.y,-12-13*gait*rise,brace);
        foot.pitch=mix(foot.pitch,.35*gait*rise*(1-2*k),brace);
      };
      boot(q.lead,true);boot(q.rear,false);
      q.hip.x=mix(q.hip.x,1-6.6*drag+3.2*bend,brace);
      q.hip.y=mix(q.hip.y,-58+3*bend-2*up+2.2*gait*cos(4*PI*step/74),brace);
      q.lean=mix(q.lean,.098-.21*drag+.103*bend-.069*up,brace);
      q.spine=mix(q.spine,.041+.115*drag+.085*bend,brace);
      q.neck+=brace*(.11*drag-.061*bend);
      q.nod+=brace*(.13-.24*up);q.cloth-=.2*bend;
      const high=1-load*(1-up);
      const x=mix(4,6+34*drag+6*bend+20*release,brace);
      const y=mix(-74,-76-51*high+6*bend+45*release,brace);
      reach(q,true,x,y);
      reach(q,false,mix(27,x+9-6*bend,brace),mix(-72,y+7+4*drag,brace));
    }else if(a.m==='taut'||a.m==='drag'||a.m==='fly'||a.m==='stuck'){
      const fire=a.m==='fly'?pulse(e.actionTime,.1,.22,.54):0;
      const pull=a.m==='taut'?ease(e.progress):a.m==='drag'?ease((abs(a.x-e.x)-65)/105):0;
      q.lean+=.23*fire-.39*pull;
      q.hip.x+=4*fire-9*pull;q.hip.y+=4.8*pull;
      q.spine+=.091*fire-.133*pull;q.neck+=.11*pull;
      q.rear.y=-12;q.rear.pitch=0;
      const x=26+16*fire-15*pull,y=-81-14*fire-12*pull;
      reach(q,true,x,y);reach(q,false,x+10,y+4);
    }
  }
  // Blows retain the authored release. The first boot has to accept
  // the weight before the torso pitches forward. The head follows the
  // shoulder, then the free arm catches the remaining swing.
  function commit(e,t,q){
    const strike=e.action==='attack',wind=e.action==='windup';
    const k=e.kind,move=e.move,slam=move==='slam',slide=move==='rush'||move==='lunge';
    const slash=move==='slash',throwing=move==='volley';
    const heavy=k==='ferryman'||k==='janissary',light=k==='cranequeen';
    const free=(!e.unarmed||typeof e.unarmed==='number'&&e.unarmed<t)&&!e.air&&!e.flight;
    const flat=heavy||k==='emperor'?12:10;
    const hit=t-e.hitAt;
    if(hit>=0&&hit<.36&&(!strike||e.progress>.63)){
      // A mortal blow stays in the struck shoulder first. Armour rings
      // through the breastplate, then the weight finds the rear heel.
      const force=e.hitCombo===3?1.16:e.hitSource==='bow'?.49:.76;
      const lead=pulse(hit,0,.064,.213)*force,lag=pulse(hit,.047,.145,.33)*force;
      const offset=q.direction*lead;
      q.spine+=.104*offset;q.neck+=q.direction*(.162*lag-.1*lead);
      q.hip.y+=3.48*lag;q.near.x+=3.7*offset;q.far.y+=2.47*lag;
      q.nod+=.103*lag;q.cloth-=.155*q.direction*lag;
    }
    if(!free||!wind&&!strike||!slam&&!slide&&!slash&&!throwing)return;
    const u=e.progress;
    const release=e.attack?.from??(slam||throwing?.28:light||k==='emperor'?slide?.12:.20:.18);
    const chamber=wind?pulse(u,.08,.68,.98):0;
    const drive=strike?ease(u/release)*(1-ease((u-release-.025)/.31)):0;
    const settle=strike?pulse(u,release,release+.129,.925):0;
    const load=(slam?1.13:slide?.92:slash?.77:.54);
    const side=light?1.16:k==='ferryman'?.8:1;
    // Keep the guard in the same place at the instant of contact,
    // including the deck strikes and the coin fan's launch point.
    const c=cos(q.lean),s=sin(q.lean);
    let x=q.hip.x+c*q.hand.x-s*q.hand.y,y=q.hip.y+s*q.hand.x+c*q.hand.y;
    const fx=q.hip.x+c*q.front.x-s*q.front.y,fy=q.hip.y+s*q.front.x+c*q.front.y;
    const angle=q.lean+q.angle;
    q.hip.x+=side*(3.1*drive-4.7*chamber+3.46*settle);
    q.hip.y+=load*(3.21*chamber+6.41*settle-1.33*drive);
    q.lean+=side*load*(.06*drive-.094*chamber+.091*settle);
    q.spine+=load*(.058*drive-.072*chamber-.056*settle);
    q.neck+=side*(.099*chamber-.14*drive-.021*settle);
    q.nod+=side*(.09*settle-.036*drive);
    q.cloth+=side*(.16*drive-.14*chamber+.073*settle);
    q.near.x+=2.77*drive-3.8*chamber;q.far.y+=3.46*drive-2.67*settle;
    q.rear.pitch+=.148*drive+.124*settle;
    if(!slide){
      const plant=strike?ease((u-.018)/max(.02,release-.038))*(1-ease((u-.58)/.33)):0;
      q.lead.y=mix(q.lead.y,-flat,plant);
      q.lead.pitch=mix(q.lead.pitch,0,.88*plant);
    }
    // The brass post stands closer than a standard deck-strike marker.
    if(slam&&k==='collector'&&e.b1view?.act==='stiles')
      x=mix(x,70*150/e.stats.height-63.5*sin(angle),drive);
    reach(q,true,x,y);
    q.angle=angle-q.lean;
    reach(q,false,fx-side*(3.74*drive+4.9*settle),fy+3.3*settle);
    if(throwing&&(k==='collector'||k==='ferryman')){
      reach(q,false,mix(fx,32*150/e.stats.height,drive),mix(fy,-87,drive));
    }
  }
  function posture(e,t,q){
    q.pose.dropped=null;
    if(e.kind==='ferryman')wristMarks.set(e,q.pose);
    if(e.action!=='dead'){
      commit(e,t,q);
      if(e.kind==='ferryman'&&e.unarmed)castIron(e,t,q);
      return;
    }
    const k=e.kind,b=e.b1view;
    const age=b?.deadAt!=null?b.clock-b.deadAt:e.actionTime||0;
    const row=ending[k](age,q.pose.weight||(q.pose.weight=new Float64Array(15)));
    if(k==='ferryman')pullChain(e,q,age,row);
    const heavy=k!=='collector'&&k!=='cranequeen',flat=heavy?12:10;
    const drive=pulse(age,.02,.127,.34)*(q.direction+1);
    q.hip.x=row[1]+drive*6;q.hip.y=row[2];
    q.lean=row[3]+drive*.141;q.spine=row[4];q.neck=row[5]*.59;q.nod=row[5]*.41;
    // Transfer weight across the first step before freeing the back
    // heel. Only a shoulder hitting the deck or a tow over the rail can
    // lift both feet at once.
    const shift=k==='cranequeen'?.312:k==='janissary'?.188:.167;
    if(age<shift+.09){
      row[7]*=1-ease((age-shift+.068)/.068);
      row[9]*=ease((age-shift)/.09);
    }
    if(k==='ferryman'&&b?.yankAt!=null){
      const hold=age-b.yankAt;
      row[9]*=ease((hold-.281)/.098);
      row[7]*=1-ease((hold-.195)/.086)+ease((hold-1.085)/.15);
    }
    q.lead.x=row[6];q.lead.y=-flat-row[7];q.lead.pitch=-row[7]*.025;
    q.rear.x=row[8];q.rear.y=-flat-row[9];q.rear.pitch=.035*row[9]+.28*pulse(age,.18,kneeAt[k]||.55,floorAt[k]||1.2);
    const c=cos(q.spine),s=sin(q.spine),spread=heavy?19:15;
    const socket=(joint,x,y)=>{
      joint.x=x*c-(y+16)*s;
      joint.y=x*s+(y+16)*c-16;
    };
    const onFloor=ease((abs(q.lean)-.71)/.71);
    socket(q.near,-spread+3.5*drive,-35+2.6*onFloor);
    socket(q.far,spread-2,-35-2.1*onFloor);
    reach(q,true,row[10],row[11]);reach(q,false,row[13],row[14]);
    q.angle=row[12]-q.lean;
    q.grip=.187*onFloor;q.bend=-.09*onFloor;
    q.cloth+=.21*row[4]-.18*drive;
    drift(e,q,k,age);
  }
  for(const kind of Object.keys(own))brains[kind]={
    phases,deathTime:own[kind].deathTime,linger:own[kind].deathTime*.8,farewell:own[kind].deathTime+.5,
    wake,step,armor,phase,struck,opening,hint,posture,weak:.68,
    get ownTell(){return quiet},
    draw:(...a)=>window.RainBoss1?.figure(...a)
  };
  window.RainBoss1={own,hazards,stage,rnd,ease,posture,fallPhase,getWrist,releaseAt,yoke,setQuiet(v){quiet=v}};
})();
/* Stagecraft for the three captains above. Everything heavy is painted once on
   a small canvas and copied; painted artwork replaces a sprite when present. */
if(typeof document!=='undefined'&&window.RainBoss1)(() => {
  'use strict';
  const B=window.RainBoss1,{rnd,ease}=B,{abs,min,max,sin,cos,PI,floor,hypot,atan2,sqrt}=Math;
  const clamp=(x,a,b)=>min(b,max(a,x)),mix=(a,b,u)=>a+(b-a)*u;
  const ink='#0b1220',src=document.currentScript?.src||'';
  const art={};
  // Names listed here exist in rain/art. A missing file must never log an error.
  const painted=['kos','turnstile','tap','cinar'];
  function picture(key,file){
    const i=new Image();i.onload=()=>{art[key]=i};
    i.src=window.RainTextures?.[file]||(src?new URL('art/'+file,src).href:'');
  }
  picture('relics','foe-relics.webp');picture('timber','z-ferrydeck.webp');for(const n of painted)picture(n,'b1-'+n+'.webp');

  // ---------------------------------------------------------------- sprites
  const sheets=new Map();
  function sprite(key,w,h,paint,k=2){
    let a=sheets.get(key);if(a)return a;
    a=document.createElement('canvas');a.width=ceil(w*k);a.height=ceil(h*k);
    const c=a.getContext('2d');c.scale(k,k);c.lineJoin='round';c.lineCap='round';
    const P=(d,fill,stroke,lw=1.6)=>{const p=typeof d==='string'?new Path2D(d):d;if(fill){c.fillStyle=fill;c.fill(p)}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke(p)}};
    const L=(x0,y0,x1,y1,...cols)=>{const g=c.createLinearGradient(x0,y0,x1,y1);cols.forEach((q,i)=>g.addColorStop(i/(cols.length-1),q));return g};
    const R=(x,y,r,...cols)=>{const g=c.createRadialGradient(x-r*.3,y-r*.35,r*.05,x,y,r);cols.forEach((q,i)=>g.addColorStop(i/(cols.length-1),q));return g};
    const O=(x,y,r,fill,stroke,lw=1.6,ry=r)=>{c.beginPath();c.ellipse(x,y,r,ry,0,0,2*PI);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}};
    paint(c,{P,L,R,O});a.w=w;a.h=h;sheets.set(key,a);return a;
  }
  const ceil=Math.ceil;
  function put(c,a,x,y,w=a.w,h=a.h,rot=0,ax=.5,ay=.5){
    if(rot){c.save();c.translate(x,y);c.rotate(rot);c.drawImage(a,-w*ax,-h*ay,w,h);c.restore()}
    else c.drawImage(a,x-w*ax,y-h*ay,w,h);
  }
  const lamp=(c,x,y,r,tint)=>window.RainCity.glow(c,x,y,r,tint);
  const brass=['#3b2119','#a9692c','#ffe6a0','#c07f34','#5b321f'];
  const jeton=()=>sprite('jeton',72,72,(c,{P,L,R,O})=>{
    O(36,36,33,L(4,4,66,66,'#fff0b4','#d99a3c','#8a4a1d','#ffd574','#6d3617'),ink,3);
    for(let i=0;i<30;i++){c.save();c.translate(36,36);c.rotate(i*PI/15);P('M30 -1.2h2.6v2.4h-2.6z','#6b3a18');c.restore()}
    O(36,36,24,R(36,36,26,'#ffdf8a','#c98832','#7d451c'),'#5a2f14',2);
    P('M36 18Q46 28 44 38Q43 48 36 52Q29 48 28 38Q26 28 36 18Z','#c32b45','#5a1127',1.6);
    P('M36 22Q31 33 36 48Q41 33 36 22Z','#ffb0a0');P('M28 50Q36 58 44 50',null,'#fff1c0',2);
    P('M13 26Q20 12 34 9',null,'#fffbe2',2.6);
  });
  const pipe=()=>sprite('pipe',30,120,(c,{P,L})=>{
    P('M5 0H25V120H5Z',L(5,0,25,0,...brass),ink,2);
    for(const y of [8,68])P(`M1 ${y}H29V${y+13}H1Z`,L(1,0,29,0,'#54301f','#f0bf6b','#8d5424','#ffe7a7','#4b2a1b'),ink,1.8);
  });
  const tap=()=>sprite('tap',130,132,(c,{P,L,R,O})=>{
    P('M50 0H80V34H50Z',L(50,0,80,0,...brass),ink,2.4);
    P('M42 28H88L94 44L84 66H46L36 44Z',L(36,0,94,0,'#5e161f','#d23a3f','#ffb58a','#a71f34','#470f1f'),ink,2.6);
    P('M44 34H86M41 45H89M47 58H83',null,'#ffcf72',2);
    P('M50 66H80L86 88L78 108H52L44 88Z',L(44,0,86,0,...brass),ink,2.6);
    P('M46 104H84L90 118H40Z',L(40,0,90,0,'#4a291a','#eab95f','#fff0b8','#a5662b','#432417'),ink,2.4);
    P('M46 119H84',null,'#1a0d14',4);P('M65 38Q73 46 65 56Q57 46 65 38Z','#ffe08d',ink,1);
  });
  const valve=()=>sprite('valve',56,56,(c,{P,L,R,O})=>{
    O(28,28,22,null,ink,9);O(28,28,22,null,'#c98a3a',5.4);O(28,28,22,null,'#ffe9a6',1.4);
    for(let i=0;i<5;i++){c.save();c.translate(28,28);c.rotate(i*2*PI/5);P('M-2.6 0V-21H2.6V0Z','#e0a548',ink,1.2);c.restore()}
    O(28,28,7.5,R(28,28,8,'#ff9b8a','#d52a3c','#5a0f22'),ink,1.6);
  });
  const post=()=>sprite('post',76,124,(c,{P,L,R,O})=>{
    P('M14 124L20 100H56L62 124Z',L(14,0,62,0,'#101c2c','#4c6272','#1c2b3c'),ink,2.4);
    P('M22 102V38Q22 20 38 20Q54 20 54 38V102Z',L(22,0,54,0,'#13222f','#5b7888','#223747','#0d1723'),ink,2.6);
    P('M27 96V48Q27 42 38 42Q49 42 49 48V96Z',L(27,42,49,96,'#7f1c2d','#c43a3c','#4d1024'),'#e0a24a',1.8);
    P('M38 52Q45 62 43 72Q42 82 38 86Q34 82 33 72Q31 62 38 52Z','#ffcf72','#5a2413',1.2);
    P('M18 100H58M20 92H56',null,'#e0a24a',2.2);
    O(38,22,14,R(38,22,15,'#2b3a4a','#101a28','#060b14'),'#e6b05a',3);
    P('M26 108H50',null,'#ffdf98',2);
  });
  const gallery=()=>sprite('gallery',316,96,(c,{P,L,O})=>{
    P('M4 8H312L304 34H12Z',L(0,8,0,34,'#8a5a3a','#3d2230','#1a1122'),ink,2.6);
    P('M2 3H314V12H2Z',L(0,3,0,12,'#fff0b8','#dfa24a','#7d4621'),ink,1.8);
    for(let i=0;i<11;i++){const x=20+i*27.6;P(`M${x-11} 34Q${x} 62 ${x+11} 34`,null,'#c98c40',2.4);P(`M${x} 38Q${x+6} 47 ${x} 55Q${x-6} 47 ${x} 38Z`,'#c12c40','#3f0d1d',1);O(x,34,2.8,'#ffe4a0',ink,.9)}
    P('M14 22H302',null,'#ffc869',1.4);
    for(let i=0;i<8;i++)P(`M${30+i*36} 17h16l4 5l-4 5h-16l-4 -5Z`,'#7b1a30','#e3aa50',1.1);
    P('M4 34H312',null,'#050912',2);
  });
  const link=()=>sprite('link',22,12,(c,{O,L})=>{O(11,6,8.4,null,ink,6,3.7);O(11,6,8.4,null,'#a7834c',3,3.7);O(10.4,5.2,8.2,null,'#ffe2a0',.9,3.5)});
  function chain(c,x0,y0,x1,y1,sag=0,hot=0){
    const a=link(),d=hypot(x1-x0,y1-y0),n=max(2,min(70,ceil(d/15)));
    let px=x0,py=y0;
    for(let i=1;i<=n;i++){
      const u=i/n,x=x0+(x1-x0)*u,y=y0+(y1-y0)*u+sag*4*u*(1-u);
      put(c,a,(x+px)/2,(y+py)/2,i%2?21:17,i%2?11.5:6.5,atan2(y-py,x-px)||.001);px=x;py=y;
    }
    if(hot>0){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=hot;c.strokeStyle='#ff9a3c';c.lineWidth=5;c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo((x0+x1)/2,(y0+y1)/2+sag*2,x1,y1);c.stroke();c.restore()}
  }
  // Straight hanging chain and main pipe: one long strip each.
  const hung=()=>sprite('hung',22,900,(c)=>{const a=link();for(let i=0;i<60;i++){c.save();c.translate(11,7+i*15);c.rotate(PI/2);const w=i%2?21:17,h=i%2?11.5:6.5;c.drawImage(a,-w/2,-h/2,w,h);c.restore()}},1.5);
  const main=()=>sprite('main',30,896,(c)=>{for(let i=0;i<8;i++)c.drawImage(pipe(),0,i*112,30,120)},1.5);
  function hang(c,x,y0,y1){const h=min(900,y1-y0),a=hung();if(h>0)c.drawImage(a,0,a.height*(1-h/900),a.width,a.height*h/900,x-11,y1-h,22,h)}
  // The painted column, turned over, repeats upward into the dark roof.
  const stem=()=>sprite('stem',62,900,(c)=>{const m=art.tap,h=205*.38;for(let i=0;i<13;i++){c.save();if(i&1){c.translate(0,900-i*h);c.scale(1,1)}else{c.translate(0,900-i*h-h);c.scale(1,1)}if(i&1){c.translate(0,0);c.scale(1,-1)}c.drawImage(m,10,0,162,205,0,i&1?0:0,162*.38,h+.5);c.restore()}},2);
  const watch=()=>sprite('watch',150,176,(c,{P,L,R,O})=>{
    O(75,20,14,null,ink,9);O(75,20,14,null,'#e0a94f',5);P('M66 28H84V42H66Z',L(66,0,84,0,...brass),ink,2);
    O(75,102,66,L(10,40,140,170,'#ffeab0','#b9762f','#6b381b','#f5c568','#4a2617'),ink,4);
    O(75,102,54,R(75,102,58,'#fff6da','#f1d9a4','#b98c55'),'#5b2f17',3);
    for(let i=0;i<12;i++){c.save();c.translate(75,102);c.rotate(i*PI/6);P(i%3?'M-1.5 -50V-43H1.5V-50Z':'M-3 -51V-38L0 -34L3 -38V-51Z',i%3?'#5c2a20':'#b01f38');c.restore()}
    O(75,102,30,null,'#a5723a',1.4);O(75,102,8,'#c32b45',ink,2);P('M36 66Q50 46 76 46',null,'#ffffffb0',5);
  });
  const clockHand=()=>sprite('hand',44,520,(c,{P,L,O})=>{
    P('M22 0L30 34L27 430L36 462L22 520L8 462L17 430L14 34Z',L(8,0,36,0,'#8c5a22','#fff3bf','#ffc75c','#7b3e19'),ink,2.4);
    P('M22 440L30 464L22 506L14 464Z','#d02c46','#ffe39a',1.6);P('M22 20V420',null,'#fffbe0',1.4);
  });
  const barrel=()=>sprite('barrel',62,62,(c,{P,L,R,O})=>{
    O(31,31,28,R(31,31,30,'#d08a4c','#7a4326','#341a1b'),ink,3);
    for(let i=-2;i<3;i++)P(`M${31+i*10} ${31-sqrt(27*27-i*i*100)}V${31+sqrt(27*27-i*i*100)}`,null,'#2b1518',1.6);
    O(31,31,25,null,'#f0b14e',3.4);O(31,31,25,null,'#5c3213',.8);O(31,31,13,null,'#c98638',2.4);
    P('M31 22Q37 29 35 36L31 40L27 36Q25 29 31 22Z','#ff6a35','#4b130f',1.2);
  });
  const coal=()=>sprite('coal',46,46,(c,{P,R,O})=>{
    O(23,23,17,R(23,23,18,'#fff3b0','#ff8a2e','#a32814','#2a0d14'),ink,2.4);
    P('M11 21L20 25L18 34M27 8L25 17L35 20M28 38L30 29L37 28',null,'#2a0c12',2.4);
  });
  const shell=()=>sprite('shell',52,64,(c,{P,L,R,O})=>{
    O(26,38,21,R(26,38,23,'#ffe9bb','#bf8a4a','#5b2f22','#1f1018'),ink,3);
    P('M19 14H33V22H19Z',L(19,0,33,0,...brass),ink,2);P('M6 38Q26 47 46 38',null,'#ffd782',3);P('M7 33Q26 41 45 33',null,'#7d1c30',2.4);
    P('M26 14Q24 7 31 3',null,'#f4d7a4',2.6);
  });
  const kazan=()=>art.kazan||sprite('kazan',150,140,(c,{P,L,R,O})=>{
    O(75,78,60,R(75,74,66,'#ffd394','#c26a33','#6d2f22','#241018'),ink,4,56);
    P('M20 48Q75 70 130 48L126 34Q75 52 24 34Z',L(20,0,130,0,'#5a2818','#ffd58c','#a55a28','#ffe9b0','#4a2015'),ink,2.6);
    O(75,37,52,'#1b0b12',ink,3,12);O(75,38,46,L(30,0,120,0,'#b02a12','#ffd45c','#ff7a26'),null,0,8.5);
    for(const x of [12,138])O(x,72,13,null,ink,9);for(const x of [12,138])O(x,72,13,null,'#e2a14a',5);
    for(let i=0;i<7;i++){const x=30+i*15;P(`M${x} 86q7.5 -13 15 0q-7.5 13 -15 0Z`,'#8c3b22','#ffcf7c',1.3)}
    P('M36 116Q75 134 114 116',null,'#ffbe6c',2);
  });
  const banner=()=>art.sancak||sprite('sancak',170,300,(c,{P,L,R,O})=>{
    P('M80 24H90V300H80Z',L(80,0,90,0,'#4d2c17','#ffdf96','#8a5324'),ink,2);
    O(85,17,9,R(85,17,10,'#fff6c8','#eab34e','#7c4419'),ink,2);P('M85 1L90 10H80Z','#ffe39a',ink,1.6);
    P('M20 38H150V48H20Z',L(0,38,0,48,'#fff0b4','#b97a33','#5a2f18'),ink,2);
    P('M26 48H144V214L128 232L114 214L99 236L85 216L71 236L56 214L42 232L26 214Z',L(26,48,144,220,'#e13b45','#a3182f','#d5313f','#6b0f26'),ink,3);
    P('M34 56H136V206M34 56V206',null,'#ffcf74',2.6);
    P('M85 74Q112 104 108 134Q104 164 85 182Q66 164 62 134Q58 104 85 74Z','#7a1129','#ffd27a',2.6);
    P('M85 88Q97 112 95 134Q93 152 85 164Q77 152 75 134Q73 112 85 88Z','#ffc766','#5c1c17',1.6);
    for(const x of [46,124])for(const y of [84,130,176])P(`M${x} ${y-9}l7 9l-7 9l-7 -9Z`,'#ffcf74');
    for(let i=0;i<14;i++)P(`M${30+i*8.6} ${212+(i%2)*8}v12`,null,'#ffdf96',2);
  });
  // A torn swell of harbour water, laid down in strokes along the curl, then foam.
  const swell=()=>sprite('swell',360,210,(c)=>{
    const body=new Path2D('M0 210Q60 196 96 158Q130 116 158 74Q190 26 238 20Q282 18 294 54Q276 44 254 56Q226 74 226 116Q228 166 288 190Q326 203 360 210Z');
    let g=c.createLinearGradient(80,20,250,210);[[0,'#3f7f97'],[.35,'#1f5270'],[.75,'#102d4c'],[1,'#0b1d38']].forEach(q=>g.addColorStop(...q));
    c.save();c.clip(body);c.fillStyle=g;c.fillRect(0,0,360,210);
    // Water climbs the back and hangs in the throat: every stroke follows it.
    for(let i=0;i<150;i++){
      const v=rnd(i),w=rnd(i+.3),x=20+v*190,top=210-(210-30)*(x/215)**1.35;
      c.globalAlpha=.10+.22*rnd(i+.7);c.strokeStyle=['#6fb6c6','#2f708c','#0c2340','#9bd3d8','#17405f'][i%5];c.lineWidth=.8+3.4*w*w;
      c.beginPath();c.moveTo(x-70,214);c.bezierCurveTo(x-8,190,x+6,top+46+20*w,x+38+18*w,top+10+26*w);c.stroke();
    }
    for(let i=0;i<70;i++){const v=rnd(i+.1);c.globalAlpha=.14+.24*rnd(i+.6);c.strokeStyle=i%3?'#0a1c36':'#4d94a8';c.lineWidth=.8+2.2*rnd(i+.2);c.beginPath();c.moveTo(262-18*v,52+8*v);c.quadraticCurveTo(200+34*v,96+20*v,236+60*v,196+12*v);c.stroke()}
    g=c.createLinearGradient(0,120,0,210);g.addColorStop(0,'#ff9a5300');g.addColorStop(1,'#ff9a5338');c.globalAlpha=1;c.fillStyle=g;c.fillRect(0,0,360,210);c.restore();
    // Foam: thick on the lip, dragged down the back, thrown ahead of the curl.
    const bead=(x,y,r,k)=>{c.globalAlpha=k;c.beginPath();c.ellipse(x,y,r,r*.82,0,0,2*PI);c.fill()};
    for(let i=0;i<560;i++){
      const u=rnd(i+.11),d=rnd(i+.52)**2.1,a=-2.75+u*3.05,x=238+cos(a)*(60+6*u)-(1-u)*26,y=62+sin(a)*42+(1-u)*22,r=.6+3.3*rnd(i+.83)**2.2;
      c.fillStyle=['#eef8f3','#c4e4e4','#8cc4cf','#f8efe0'][i%4];bead(x-d*46*(1.1-u)+(rnd(i+.9)-.5)*8,y+d*70*(1-u*.6)+(rnd(i+.4)-.5)*9,r*(1-d*.5),(.92-.62*d)*(.55+.45*rnd(i+.2)));
    }
    // The back breaks up too: its edge is chewed, then crusted with spray.
    c.globalCompositeOperation='destination-out';c.fillStyle='#000';
    const back=(u)=>{const w=1-u;return [w*w*w*0+3*w*w*u*88+3*w*u*u*134+u*u*u*222,w*w*w*210+3*w*w*u*196+3*w*u*u*66+u*u*u*20]};
    for(let i=0;i<170;i++){const [x,y]=back(rnd(i+.37));bead(x-3+rnd(i+.2)*5,y-4+rnd(i+.7)*7,1+4.5*rnd(i+.55)**2,.75)}
    g=c.createLinearGradient(0,0,70,0);g.addColorStop(0,'#000');g.addColorStop(1,'#0000');c.globalAlpha=1;c.fillStyle=g;c.fillRect(0,0,70,210);
    c.globalCompositeOperation='source-over';
    for(let i=0;i<620;i++){const u=.06+.94*rnd(i+.13),[x,y]=back(u),d=rnd(i+.47)**2;c.fillStyle=['#dcf1ee','#9ccfd7','#5fa3b6'][i%3];bead(x+d*34-3,y+d*30+(rnd(i+.8)-.6)*7,.4+1.9*rnd(i+.29)**2,(.7-.55*d)*(.35+.65*u))}
    for(let i=0;i<130;i++){const v=rnd(i+.05),q=rnd(i+.61)**1.6;c.fillStyle=i%3?'#e8f6f1':'#8fc9d2';bead(286+q*46-10*v,58+v*46+q*22,.5+2.2*rnd(i+.35)**2,.75*(1-q*.7))}
    for(let i=0;i<240;i++){const x=6+rnd(i+.21)*346;c.fillStyle=i%2?'#d8efec':'#79b5c2';bead(x,209-rnd(i+.77)**2*11,.6+2.4*rnd(i+.44)**2,.28+.4*rnd(i+.9))}
    c.globalAlpha=1;
  },2.5);
  // Broken foam along the waterline; one long smear, copied.
  const froth=()=>sprite('froth',300,34,(c)=>{for(let i=0;i<620;i++){const x=6+rnd(i+.3)*288,k=sin(PI*x/300),y=17+(rnd(i+.6)-.5)*(9+13*rnd(i+.1))*k,r=.4+2*rnd(i+.8)**2.4;c.globalAlpha=(.2+.55*rnd(i+.9))*k;c.fillStyle=i%3?'#d9f0ec':'#6fb0bf';c.beginPath();c.ellipse(x,y,r*2.3,r*.8,0,0,2*PI);c.fill()}},2);
  // His ferry: the painted hull sheet, laid twice and carried well past both
  // edges of the screen, so a hard roll never shows where it ends.
  const deckArt=()=>sprite(art.timber?'deck':'deck-bare',1960,360,(c,{L})=>{
    const W=1960,im=art.timber,rule=(x0,y0,x1,y1,w,col)=>{c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()};
    c.fillStyle='#0b1830';c.fillRect(0,0,W,360);
    if(im){
      const k=.6,w=1536*k,y0=214,h=640-y0;
      for(let i=-1;i<3;i++){c.save();c.translate(i*w+(i&1?w:0)+58,34);c.scale(i&1?-1:1,1);c.drawImage(im,0,y0,1536,h,0,0,w+.6,h*k);c.restore()}
      c.fillStyle='#0a1326';c.fillRect(0,34+h*k-1,W,120);
      // Night over the plating, warm at the ports, deepest at the water.
      c.fillStyle=L(0,34,0,330,'#1a16423c','#120f3840','#070d22b0','#050a1cf0');c.fillRect(0,34,W,326);
      for(let i=0;i<520;i++){const x=rnd(i+.2)*W,y=40+rnd(i+.7)*250,l=6+46*rnd(i+.4);c.globalAlpha=.05+.10*rnd(i+.9);rule(x,y,x+(rnd(i)-.5)*3,y+l,.7+1.8*rnd(i+.1),['#05091a','#8fb4c0','#8a4a2c'][i%3])}
      c.globalAlpha=1;
      // Planks: the sheet's own varnished rail, cut into boards.
      for(let x=0;x<W;x+=1400)c.drawImage(im,60,2,1400,32,x,0,1400.5,27);
      c.fillStyle='#4a1c1470';c.fillRect(0,0,W,27);
      for(let x=9,i=0;x<W;x+=34+20*rnd(i*3.1),i++){rule(x,1.5,x-2,26,1.4,'#170c12c8');rule(x+1.4,2,x-.4,25,.6,'#ffcf9030');c.fillStyle='#e0b26c90';c.fillRect(x+5,19,1.8,1.8)}
      for(let i=0;i<200;i++){const x=rnd(i+.3)*W;c.globalAlpha=.10+.25*rnd(i+.8);rule(x,3+rnd(i+.5)*20,x+14+60*rnd(i),3+rnd(i+.5)*20,.8,i%3?'#1a0c10':'#d58e58')}
      c.globalAlpha=1;
    }
    // Lit lip, brass strake with its wear, and the shadow it throws.
    c.fillStyle='#ffd9a0';c.fillRect(0,0,W,1.8);c.fillStyle='#ffe9c430';c.fillRect(0,1.8,W,5);
    c.fillStyle=L(0,26,0,39,'#e9bd72','#a9692c','#4a2917');c.fillRect(0,26,W,13);
    for(let i=0;i<260;i++){const x=rnd(i+.15)*W;c.globalAlpha=.16+.3*rnd(i+.35);rule(x,28+rnd(i+.7)*9,x+6+34*rnd(i+.5),28+rnd(i+.7)*9,.9,i%2?'#3b1d12':'#ffe7ac')}c.globalAlpha=1;
    c.fillStyle=ink;c.fillRect(0,25,W,1.4);c.fillStyle=L(0,39,0,66,'#04081ac8','#04081a00');c.fillRect(0,39,W,27);
    for(let i=0;i<90;i++){const x=rnd(i+.45)*W;rule(x,39,x,42+15*rnd(i+.65),1,'#a9d8dc58')}
  },1.4);
  const lobes='M0 -10L2.2 -5L7 -7.4L5.6 -2.4L10 .4L5 2L5.4 6.6L1.4 4.6L0 11L-1.4 4.6L-5.4 6.6L-5 2L-10 .4L-5.6 -2.4L-7 -7.4L-2.2 -5Z';
  // The old plane: a mass of shade, tapering limbs, then leaves lit from below.
  const tall=()=>art.cinar?560:330;           // the painted boughs reach lower at the sides
  const crown=()=>art.cinar||sprite('crown',1500,360,(c,{P,L})=>{
    const edge=x=>104+46*sin(x*.0085+.6)+26*sin(x*.021+2)+13*sin(x*.057)+(abs(x-750)>470?60*(abs(x-750)-470)/280:0);
    for(let i=0;i<520;i++){
      const x=rnd(i)*1560-30,y=(rnd(i+.4)**.8)*edge(x)-14,r=26+rnd(i+.8)*40,g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,i%3?'#1a0b1fd8':'#2b1028d0');g.addColorStop(1,'#1a0b1f00');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    }
    const limb=(x,y,a,len,w,d)=>{
      const n=9,pts=[];let px=x,py=y,q=a;
      for(let k=0;k<=n;k++){pts.push([px,py,w*(1-.72*k/n),q]);q+=(rnd(x+y+k*3.1)-.5)*.34+.02*sign(cos(a));px+=cos(q)*len/n;py+=sin(q)*len/n}
      for(const [grow,fill] of [[2.6,ink],[0,'#33202f']]){c.fillStyle=fill;c.beginPath();pts.forEach(([u,v,r,z],k)=>c[k?'lineTo':'moveTo'](u+sin(z)*(r+grow),v-cos(z)*(r+grow)));pts.slice().reverse().forEach(([u,v,r,z])=>c.lineTo(u-sin(z)*(r+grow),v+cos(z)*(r+grow)));c.fill()}
      c.strokeStyle='#a55a4e';c.lineWidth=1.5;c.beginPath();pts.forEach(([u,v,r,z],k)=>c[k?'lineTo':'moveTo'](u-sin(z)*r*.72,v+cos(z)*r*.72));c.stroke();
      if(d)for(const k of [3,5,7]){const s0=pts[k];limb(s0[0],s0[1],a+(k===5?-.4:.34)*sign(cos(a)),len*.36,s0[2]*.55,d-1)}
    };
    const sign=Math.sign;
    limb(-40,-4,.17,560,22,1);limb(1540,-8,PI-.15,600,24,1);
    const tone=['#3d1230','#5b1832','#7d2033','#9c2d31','#b9402d','#d35f30','#ec8a3c'],shape=new Path2D(lobes);
    for(let i=0;i<3400;i++){
      const x=rnd(i+.13)*1540-20,e=edge(x)+34*rnd(i+5.5)**3,y=(rnd(i+.37)**.62)*e-12,k=clamp(y/e,0,1);
      const patch=.5+.5*sin(x*.017+y*.03),z=.42+rnd(i+2.2)*.52+k*.16;
      const hue=clamp(floor(k*k*3.4+patch*1.7+rnd(i+8)*1.6-.4),0,6);
      c.save();c.translate(x,y);c.rotate(rnd(i+3.3)*7);c.scale(z,z*(.5+.5*rnd(i+4.4)));c.fillStyle=tone[hue];c.fill(shape);c.restore();
    }
  },1.4);
  const tongue=()=>sprite('tongue',60,130,(c)=>{for(let i=0;i<46;i++){const u=i/45,x=30+sin(u*5.2)*7*u,y=122-u*112,r=(1-u)**.7*17+1.5,g=c.createRadialGradient(x,y,0,x,y,r*1.5);g.addColorStop(0,u<.35?'#ffb04a5c':'#ff6a2248');g.addColorStop(1,'#ff3a1200');c.fillStyle=g;c.fillRect(0,0,60,130)}},1);
  // The same crown with the fire in it, laid over by the breath of the flames.
  const blaze=()=>sprite('blaze',1500,art.cinar?560:360,(c)=>{
    const H=art.cinar?560:360;c.drawImage(crown(),0,0,1500,H);c.globalCompositeOperation='source-atop';
    const g=c.createLinearGradient(0,0,0,230);g.addColorStop(0,'#6c140c');g.addColorStop(.42,'#d8401a');g.addColorStop(.8,'#ff9a3a');g.addColorStop(1,'#ffb84e');c.fillStyle=g;c.fillRect(0,0,1500,H);
  },1);
  const leaf=()=>sprite('leaf',30,30,(c,{P})=>{c.translate(15,14);c.scale(1.25,1.25);P(lobes,'#c9472c','#3a0e1c',1);P('M0 -7V8M0 1L6 -2M0 1L-6 -2',null,'#f7a050',.8)});
  const shard=()=>sprite('shard',34,34,(c,{P,L})=>{P('M4 8L20 2L32 14L24 31L9 27Z',L(4,2,30,30,'#fffbe8','#e2c998','#8b5f42'),ink,2);P('M8 10L22 6M10 22L22 24',null,'#b07a48',1.4)});
  const flame=()=>sprite('flame',80,130,(c,{P,L})=>{
    P('M40 128Q8 122 10 88Q12 66 30 46Q34 26 28 4Q58 24 58 56Q72 70 71 92Q70 122 40 128Z',L(0,10,0,128,'#ff3b1c00','#ff5a1ecc','#ff9a2c','#ffd865'));
    P('M41 126Q22 120 24 96Q27 78 38 66Q42 52 38 40Q56 58 54 78Q62 94 58 108Q54 124 41 126Z',L(0,40,0,126,'#ffd05a','#fff2b0','#fffbe0'));
  });
  const puff=()=>sprite('puff',160,160,(c)=>{for(let i=0;i<16;i++){const a=i*2.4,r=8+3.1*i,x=80+cos(a)*r,y=80+sin(a)*r,g=c.createRadialGradient(x,y,0,x,y,36);g.addColorStop(0,'#fff6e23a');g.addColorStop(1,'#fff6e200');c.fillStyle=g;c.fillRect(0,0,160,160)}},1);
  const column=()=>sprite('column',96,300,(c)=>{const g=c.createLinearGradient(0,0,96,0);[[0,'#ff8a1e00'],[.22,'#ff8a1e30'],[.38,'#ffab3ab0'],[.5,'#fff0b8f0'],[.62,'#ffab3ab0'],[.78,'#ff8a1e30'],[1,'#ff8a1e00']].forEach(q=>g.addColorStop(...q));c.fillStyle=g;c.fillRect(0,0,96,300);const v=c.createLinearGradient(0,0,0,300);v.addColorStop(0,'#0000');v.addColorStop(.06,'#000');v.addColorStop(.93,'#000');v.addColorStop(1,'#0000');c.globalCompositeOperation='destination-in';c.fillStyle=v;c.fillRect(0,0,96,300)},1);
  const haze=()=>sprite('haze',240,160,(c)=>{const g=c.createLinearGradient(0,0,0,160);g.addColorStop(0,'#ff8a2e00');g.addColorStop(.6,'#ff8a2e66');g.addColorStop(1,'#ffd07ae0');c.fillStyle=g;c.fillRect(0,0,240,160);const v=c.createLinearGradient(0,0,240,0);v.addColorStop(0,'#0000');v.addColorStop(.16,'#000');v.addColorStop(.84,'#000');v.addColorStop(1,'#0000');c.globalCompositeOperation='destination-in';c.fillStyle=v;c.fillRect(0,0,240,160)},1);
  const plume=()=>sprite('plume',120,240,(c)=>{
    // A torn sheet of dark harbour water: broad lobes, broken foam along the lip.
    const g=c.createLinearGradient(0,30,0,240);[[0,'#a9d6dccc'],[.25,'#4f93adb0'],[.6,'#1f5678a0'],[1,'#12304f00']].forEach(q=>g.addColorStop(...q));
    for(let i=0;i<7;i++){
      const a=[-.95,.9,-.6,.62,-.3,.26,0][i],h=[88,96,132,122,176,162,206][i],w=[17,16,19,18,18,17,15][i],x=60+a*26,tip=60+a*44,y=238-h;
      c.globalAlpha=.8;c.fillStyle=g;c.beginPath();c.moveTo(x-w,239);c.bezierCurveTo(x-w*1.1,238-h*.45,tip-w*.9,y+h*.3,tip-w*.35,y+9);
      c.quadraticCurveTo(tip-w*.1,y-6,tip+w*.2,y+5);c.bezierCurveTo(tip+w*.9,y+h*.26,x+w*1.2,238-h*.4,x+w,239);c.fill();
      for(let k=0;k<34;k++){const u=rnd(i*41+k)**2,q=tip+(x-tip)*u+(rnd(i*31+k+5)-.5)*w*(1.1+1.7*u),v=y+u*h*.62+(rnd(k+i*17)-.6)*12;
        c.globalAlpha=(.85-.6*u)*(.5+.5*rnd(k+9));c.fillStyle=k%3?'#e4f6f1':'#93cfd8';c.beginPath();c.ellipse(q,v,.7+3.1*rnd(i*7+k)**2,.7+2.4*rnd(i*7+k)**2,0,0,2*PI);c.fill()}
    }c.globalAlpha=1},4);
  const heap=()=>sprite('heap',640,120,(c)=>{const j=jeton();for(let i=0;i<620;i++){const x=rnd(i)*660-10,y=6+rnd(i+.5)*rnd(i+.21)*112,z=13+rnd(i+.8)*9;c.save();c.translate(x,y);c.rotate(rnd(i+.3)*6);c.scale(1,.42+rnd(i+.6)*.5);c.drawImage(j,-z/2,-z/2,z,z);c.restore()}const g=c.createLinearGradient(0,0,0,120);g.addColorStop(0,'#2a0c1a00');g.addColorStop(1,'#2a0c1ae0');c.fillStyle=g;c.globalCompositeOperation='source-atop';c.fillRect(0,0,640,120)},1.5);
  const ghost=low=>sprite('orta'+low,170,190,(c,{P,L,O})=>{
    const g=L(0,0,0,190,'#d8fff4','#6fd0c8','#2b7f92aa','#17446000');
    // Tall folded börk, moustached profile, long gun. No face is needed.
    if(low)P('M58 70Q56 30 78 26Q96 28 94 62L104 66Q112 74 104 86L120 92L132 128L104 126L112 150L126 188H70L76 160L52 188H22L48 146L46 104Q46 84 58 78Z',g,'#eafffb',2);
    else P('M58 42Q54 4 78 2Q98 4 95 36L105 42Q110 52 103 62L122 70L126 100L106 98L104 140L116 188H88L80 142L68 188H40L50 130L46 82Q46 62 58 54Z',g,'#eafffb',2);
    const y=low?98:76;P(`M92 ${y}L168 ${y-6}V${y-1}L98 ${y+9}Z`,'#f3fffb','#1b5a6c',1.6);
    P(low?'M92 34Q112 52 98 78':'M93 8Q114 28 100 54',null,'#ff8a7a',4);
  });

  // ---------------------------------------------------------------- shared marks
  function glowLine(c,x0,y0,x1,y1,w,col,core='#fff7dc'){
    c.lineCap='round';c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();
    if(core){c.strokeStyle=core;c.lineWidth=max(1,w*.28);c.stroke()}
  }
  // One warning language: an oval on the boards closing onto the true radius.
  function target(c,x,y,r,u,hot,tint='#ff5b2e'){
    c.save();c.translate(x,y+4);c.globalCompositeOperation='lighter';
    c.globalAlpha=.16+.34*u;c.fillStyle=tint;c.beginPath();c.ellipse(0,0,r,r*.15,0,0,2*PI);c.fill();
    c.globalAlpha=.55+.45*u;c.strokeStyle=hot?'#fff1c4':tint;c.lineWidth=hot?4:2.4;c.stroke();
    const q=r*(1+1.1*(1-u));c.globalAlpha=.75*u+.15;c.lineWidth=2.6;c.strokeStyle='#ffd38a';
    c.beginPath();c.ellipse(0,0,q,q*.15,0,0,2*PI);c.stroke();
    for(const d of [-1,1]){c.beginPath();c.moveTo(d*(q+16),-7);c.lineTo(d*(q+4),0);c.lineTo(d*(q+16),7);c.stroke()}
    c.restore();
  }
  function coinFall(c,x,y0,y1,w,t,n,seed){
    const j=jeton(),h=y1-y0;
    for(let i=0;i<n;i++){
      const v=(t*(1.9+rnd(i+seed)*.7)+rnd(i*3+seed))%1,y=y0+h*v*v*.55+h*v*.45,z=14+rnd(i+seed*2)*9;
      const q=abs(cos(t*16+i*1.7));put(c,j,x+(rnd(i*7+seed)-.5)*w*2*(.45+.55*v),y,z*(.25+.75*q),z);
    }
  }

  // ---------------------------------------------------------------- hazards
  const paint={
    pour(c,h,t,b,s){
      const top=h.y+58,u=clamp(t/h.tell,0,1),on=t>=h.tell&&t<h.tell+h.live&&!h.burst;
      if(!h.burst&&t<h.tell){
        target(c,h.x,b.y,h.w,u,u>.82,'#ff9a2e');
        c.save();c.globalAlpha=.10+.2*u;c.globalCompositeOperation='lighter';c.fillStyle='#ffbf5a';c.beginPath();c.moveTo(h.x-12,top);c.lineTo(h.x+12,top);c.lineTo(h.x+h.w,b.y);c.lineTo(h.x-h.w,b.y);c.fill();c.restore();
        const j=jeton();for(let i=0;i<3+4*u;i++){const v=(t*1.5+i*.23)%1;put(c,j,h.x+(rnd(i)-.5)*16,top+(b.y-top)*v*v,13*abs(cos(t*14+i))+2,13)}
      }
      if(on||t>=h.tell&&!h.burst){
        const k=on?1:max(0,1-(t-h.tell-h.live)/.35);
        c.save();c.globalAlpha=k*(.8+.1*sin(t*31));c.globalCompositeOperation='lighter';c.drawImage(column(),h.x-h.w*1.25,top-6,h.w*2.5,b.y-top+18);c.restore();
        c.globalAlpha=k;coinFall(c,h.x,top,b.y-4,h.w*.86,t,54,h.x);
        lamp(c,h.x,b.y-14,120,'#ffb43c');
        const j=jeton();for(let i=0;i<14;i++){const v=(t*2.3+rnd(i))%1,d=(rnd(i+4)-.5)*2;put(c,j,h.x+d*(30+90*v),b.y-8-130*v*(1-v)*(.5+rnd(i+9)),13*abs(cos(t*18+i))+2,13)}
        c.globalAlpha=1;
      }
    },
    ring(c,h,t,b){
      const r=h.r,x=h.x,y=h.y;
      c.save();c.globalCompositeOperation='lighter';
      const v=h.back?1:h.air?cos(PI*clamp(t/h.span,0,1))*h.dir:(h.vx>0?1:-1),tint=h.back?'#67f6ff':'#ff4a86';
      for(let i=1;i<6;i++){c.globalAlpha=.26-.045*i;c.strokeStyle=tint;c.lineWidth=7-i;c.beginPath();c.arc(x-v*i*15,y,r-i*1.6,0,2*PI);c.stroke()}
      c.restore();lamp(c,x,y,r*2.1,tint);
      put(c,jeton(),x,y,r*2.1,r*2.1,h.spin||t*12);
      c.save();c.strokeStyle=h.back?'#c9ffff':'#ffd1e2';c.lineWidth=2.4;c.beginPath();c.arc(x,y,r+3,t*9,t*9+4.4);c.stroke();c.restore();
      if(!h.air&&!h.back)for(let i=0;i<4;i++){c.globalAlpha=.8;const q=(t*5+i*.25)%1;glowLine(c,x-v*(10+q*44),b.y-2-q*(14+9*i),x-v*(20+q*52),b.y-4-q*(16+9*i),2,'#ffcf73')}
      c.globalAlpha=1;
    },
    stile(c,h,t,b){
      const rise=ease(t/.16)*(1-ease((t-h.tell-.42)/.25)),y=b.y;if(rise<=0)return;
      const u=clamp(t/h.tell,0,1),snap=clamp((t-h.tell)/.09,0,1),live=t>=h.tell&&t<h.tell+.24;
      c.save();c.beginPath();c.rect(h.x-130,y-170,260,170);c.clip();
      if(art.turnstile){const m=art.turnstile;put(c,m,h.x,y+3+(1-rise)*160,152*m.naturalWidth/m.naturalHeight,152,0,.5,1)}else put(c,post(),h.x,y+(1-rise)*124,76,124,0,.5,1);
      c.translate(h.x,y+(1-rise)*124-46);
      const a=h.off?6*(t-(h.off-h.at)):live||snap?0:-.95-.18*sin(t*46)*u;
      for(const d of [-1,1]){c.save();c.scale(d,1);c.rotate(a);glowLine(c,8,0,66,0,13,ink,null);glowLine(c,8,0,66,0,8,'#c98a3a','#ffeeb4');c.restore()}
      if(live){c.globalCompositeOperation='lighter';c.globalAlpha=1-(t-h.tell)/.24;for(const d of [-1,1]){c.fillStyle='#ff6a3c';c.beginPath();c.moveTo(d*8,-8);c.quadraticCurveTo(d*70,-74,d*74,0);c.lineTo(d*66,8);c.quadraticCurveTo(d*52,-40,d*8,2);c.fill()}}
      c.restore();
      const tint=h.off?'#5dffb0':live?'#ffffff':u>.6?'#ff3b34':'#ffb03c';
      c.globalAlpha=rise;lamp(c,h.x,y-102*rise,h.off?40:26+20*u,t>h.tell+.24?'#b8502c':tint);c.fillStyle=tint;c.beginPath();c.arc(h.x,y-102*rise,5.5,0,2*PI);c.fill();c.globalAlpha=1;
      if(t<h.tell&&!h.off){target(c,h.x,y,70,u,u>.7)}
    },
    tide(c,h,t,b){
      const u=clamp(t/h.tell,0,1);
      if(t<h.tell){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.25+.4*u*(.6+.4*sin(t*22));c.fillStyle='#ffab35';c.fillRect(b.x,b.y-3,b.w,14);c.globalAlpha=.10+.16*u;c.fillRect(b.x,b.y-76,b.w,76);c.globalAlpha=1;window.RainFeel?.beam(c,b.x,b.y-76,b.x+b.w,b.y-76,'#ffe2a0',u,t,1,true);c.restore();
        const j=jeton();for(let i=0;i<34;i++){const v=(t*2.4+rnd(i))%1;put(c,j,b.x+rnd(i+3)*b.w,b.y+4-(12+30*u)*4*v*(1-v),14*abs(cos(t*15+i))+2,14)}
      }
    },
    mark(c,h,t,b){
      const lock=h.lock?clamp((b.clock-h.lockAt)/.38,0,1):0;
      if(h.line){
        const e=b.e,d=h.x>e.x?1:-1;c.save();c.globalCompositeOperation='lighter';
        for(let x=e.x+d*90;(h.x-x)*d>40;x+=d*46){const k=.35+.5*((t*2.4-abs(x-e.x)/300)%1+1)%1;c.globalAlpha=k*(h.lock?1:.6);c.strokeStyle='#ffb060';c.lineWidth=3;c.beginPath();c.moveTo(x-d*9,b.y-3);c.lineTo(x,b.y+4);c.lineTo(x-d*9,b.y+11);c.stroke()}c.restore();
      }
      target(c,h.x,b.y,h.r,h.lock?lock:.12+.1*sin(t*9),h.lock);
      if(!h.line){
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.18+.31*lock;
        const w=h.r*(1-.55*lock);
        c.drawImage(haze(),h.x-w,b.y-640,w*2,640);
        c.globalAlpha=.77;window.RainFeel?.beam(c,h.x,b.y-640,h.x,b.y-2,h.lock?'#ff6b3a':'#ffb25a',lock,t,1.28);
        c.restore();
      }
    },
    hand(c,h,t){
      if(t<0)return;
      const u=clamp(t/.3,0,1),live=t>=h.tell,L=486;
      c.save();c.translate(h.x,h.y);c.rotate(-h.a);
      c.globalAlpha=u;c.globalCompositeOperation='lighter';
      if(live)for(let i=1;i<8;i++){c.save();c.rotate(h.dir*i*.035);c.globalAlpha=.2-.024*i;c.fillStyle='#ffb347';c.beginPath();c.moveTo(-6,0);c.lineTo(6,0);c.lineTo(26,L*1.55);c.lineTo(-26,L*1.55);c.fill();c.restore()}
      c.globalAlpha=(live?.5:.2)*u;c.fillStyle='#ffd37a';c.beginPath();c.moveTo(-8,0);c.lineTo(8,0);c.lineTo(30,L*1.6);c.lineTo(-30,L*1.6);c.fill();
      c.globalCompositeOperation='source-over';c.globalAlpha=u;
      const len=L/max(.45,cos(h.a));put(c,clockHand(),0,0,live?34:26,len,0,.5,0);c.restore();
      c.globalAlpha=u;put(c,watch(),h.x,h.y-10,132,155);lamp(c,h.x,h.y,110,'#ffcf6a');c.globalAlpha=1;
    },
    crash(c,h,t,b){
      const shake=t>0&&t<h.tell?sin(t*70)*3.2*clamp(t/.3,0,1):0,u=clamp(t/h.tell,0,1);
      if(t<h.tell){if(t>0){target(c,h.x+h.w/2,b.y,h.w/2,u,u>.75);c.save();c.globalAlpha=.4*u;c.globalCompositeOperation='lighter';c.fillStyle='#ff3c30';c.fillRect(h.x,h.y0,h.w,18);c.restore()}}
      const k=h.on?1-clamp((t-h.tell-.7)/.7,0,1):1;c.globalAlpha=k;
      const drop=h.on?clamp((t-h.tell-.2)*5,0,1)*.12:0;
      put(c,art.gallery||gallery(),h.x+h.w/2+shake,h.y+(h.on?-18:0),h.w+16,96,(h.slot-1)*.04+drop*(h.slot%2?1:-1),.5,.03);c.globalAlpha=1;
    },
    swell(c,h,t,b){
      const edge=h.dir>0?b.x:b.x+b.w;
      if(t<h.tell){
        const u=clamp(t/h.tell,0,1);c.save();c.globalAlpha=.35+.65*u;
        put(c,swell(),edge-h.dir*(150-60*u),b.y+150-120*u,h.dir*330,190*(.5+.5*u),0,.5,1);c.restore();
        c.save();c.globalCompositeOperation='lighter';for(let i=0;i<5;i++){c.globalAlpha=.8*max(0,sin(t*9-i*.8));const x=edge+h.dir*(60+i*44);c.strokeStyle='#8ff6ff';c.lineWidth=5;c.beginPath();c.moveTo(x-h.dir*12,b.y-26);c.lineTo(x,b.y-12);c.lineTo(x-h.dir*12,b.y+2);c.stroke()}c.restore();return;
      }
      c.save();c.globalAlpha=.45;lamp(c,h.x+h.dir*30,b.y-40,90,'#2f9fb0');c.globalAlpha=1;
      c.save();c.translate(h.x,b.y+14);c.scale(h.dir,1+.05*sin(t*13));c.drawImage(swell(),-215,-150,330,164);c.restore();
      for(let i=0;i<24;i++){const v=(t*1.7+rnd(i))%1,x=h.x-h.dir*(rnd(i+3)*190-40)+h.dir*v*50,y=b.y-20-rnd(i+6)*100-60*v+120*v*v;c.globalAlpha=(1-v)*.9;c.fillStyle=i%3?'#eafffb':'#8fe5e8';c.beginPath();c.arc(x,y,1.5+rnd(i+8)*3,0,2*PI);c.fill()}
      c.restore();
    },
    barrel(c,h,t,b){
      if(h.broken){const q=b.clock-h.broken;for(let i=0;i<11;i++){const a=rnd(i+h.x)*2*PI,v=120+190*rnd(i+4);c.save();c.globalAlpha=1-q/.7;c.translate(h.x+cos(a)*v*q,h.y-abs(sin(a))*v*q*1.5+820*q*q);c.rotate(a+q*13);c.fillStyle=i%3?'#9c5a30':'#e8ab4c';c.strokeStyle=ink;c.lineWidth=2;c.fillRect(-15,-4,30,8);c.strokeRect(-15,-4,30,8);c.restore()}return}
      if(h.y<b.y-60)target(c,h.x+h.vx*.2,b.y,30,clamp(1-(b.y-h.y)/600,0,1),false);
      if(h.back)lamp(c,h.x,h.y,64,'#67f6ff');
      put(c,barrel(),h.x,h.y,58,58,h.spin||0);
    },
    shell(c,h,t,b){
      if(t<0)return;
      const u=min(1,t/h.fly);
      if(!h.back)target(c,h.x1,b.y,h.r,h.dud&&u>=1?clamp((t-h.fly)/h.dud,0,1):u,u>.86,h.coal?'#ff6a2a':h.dud?'#ffcf4a':'#ff5b2e');
      if(!h.back&&u<1)for(let i=1;i<8;i++){const v=max(0,u-i*.022),x=h.x0+(h.x1-h.x0)*v,y=h.y0+(b.y-10-h.y0)*v-h.h*4*v*(1-v);c.globalAlpha=.42-.05*i;put(c,puff(),x,y,20+i*6,20+i*6)}
      c.globalAlpha=1;lamp(c,h.x,h.y,h.back?80:44,h.back?'#67f6ff':'#ff8a35');
      const a=h.coal?coal():shell(),z=h.coal?36:46;put(c,a,h.x,h.y,z,z*a.h/a.w,h.dud&&u>=1?.5:t*(h.coal?7:3.4));
      if(h.dud&&u>=1&&!h.back){const f=clamp((t-h.fly)/h.dud,0,1);lamp(c,h.x+13,h.y-32,26+16*sin(t*40),'#fff0a0');for(let i=0;i<7;i++){const a=t*30+i*2.1;glowLine(c,h.x+13,h.y-32,h.x+13+cos(a)*(9+9*rnd(i+floor(t*30))),h.y-32+sin(a)*13,2,'#ffb13c')}
        c.strokeStyle='#fff3c0';c.lineWidth=4;c.beginPath();c.arc(h.x,h.y,34,-PI/2,-PI/2+2*PI*(1-f));c.stroke()}
    },
    fire(c,h,t,b){
      const k=clamp(t/.12,0,1)*clamp((h.live-t)/.3,0,1);if(k<=0)return;
      lamp(c,h.x,b.y-12,72*k,'#ff7a26');
      for(let i=-1;i<2;i++){const f=.75+.25*sin(t*17+i*2+h.x);put(c,flame(),h.x+i*h.w*.55,b.y+4,h.w*.95,(i?46:66)*k*f,0,.5,1)}
    },
    lane(c,h,t,b){
      if(t<0)return;
      const u=clamp(t/h.tell,0,1),x=h.x+5,w=h.w-10;
      if(t<h.tell){
        c.save();c.globalCompositeOperation='lighter';const k=.18+.55*u*u;c.globalAlpha=k;c.fillStyle='#ff7a2c';c.beginPath();c.moveTo(x+6,b.y-8);c.lineTo(x+w-6,b.y-8);c.lineTo(x+w,b.y+20);c.lineTo(x,b.y+20);c.fill();
        c.globalAlpha=.5+.5*u;c.strokeStyle=u>.75?'#fff2c2':'#ffc05c';c.lineWidth=u>.75?4:2.4;c.stroke();
        c.globalAlpha=.16+.34*u;c.drawImage(haze(),x-14,b.y-128*(.4+.6*u),w+28,128*(.4+.6*u)+6);
        const q=w*.42*(1-u);c.globalAlpha=.9;c.beginPath();c.moveTo(h.x+h.w/2-q-10,b.y+6);c.lineTo(h.x+h.w/2+q+10,b.y+6);c.stroke();c.restore();return;
      }
      const v=(t-h.tell)/.42;if(v>1)return;
      c.save();c.globalAlpha=1-v;for(let i=0;i<6;i++)put(c,flame(),x+w*(i+.5)/6,b.y+10,w*.30,(90+60*rnd(i+h.x))*(.5+ease(v*3)*.8),0,.5,1);
      c.globalCompositeOperation='lighter';c.globalAlpha=.8*(1-v);c.drawImage(haze(),x-22,b.y-210*ease(v*3),w+44,210*ease(v*3)+20);c.restore();
      c.globalAlpha=.7*(1-v);for(let i=0;i<4;i++)put(c,puff(),x+w*(i+.5)/4,b.y-60*v-20,110+60*v,90+60*v);c.globalAlpha=1;
    },
    volley(c,h,t,b){
      if(t<0)return;
      const y=b.y-h.lift,x0=h.dir>0?b.x+96:b.x+b.w-96,x1=h.dir>0?b.x+b.w:b.x,u=clamp(t/h.tell,0,1),high=h.lift>100;
      const tint=high?'#61e8ff':'#ff5a35';
      c.save();c.globalCompositeOperation='lighter';
      if(t<h.tell){c.globalAlpha=.7+.3*u;window.RainFeel?.beam(c,x0,y,x1,y,tint,u*u,t,1.1+.6*u,true);
        // Up or down arrow: a low line is jumped, a high one is stood under.
        c.globalCompositeOperation='source-over';c.globalAlpha=.38+.56*u;
        c.beginPath();
        for(let i=0;i<4;i++){
          const x=b.x+b.w*(.2+.2*i),d=high?1:-1;
          c.moveTo(x-13,y+d*16);c.lineTo(x,y+d*30);c.lineTo(x+13,y+d*16);
        }
        c.strokeStyle='#120e21';c.lineWidth=8;c.stroke();
        c.strokeStyle=tint;c.lineWidth=4.5;c.stroke();
      }else{
        // A simultaneous volley. The flash enters the entire lane on
        // the beat, then muzzle smoke catches up with the copper sparks.
        const v=clamp((t-h.tell)/.34,0,1),fade=1-v;
        c.globalAlpha=fade;
        window.RainFeel?.beam(c,x0,y,x1,y,'#ffd9a0',1,t,1+1.8*fade,true);
        lamp(c,x0,y,64*(1-.6*v),'#ffd78a');
        for(let i=0;i<17;i++){
          const v0=(i+rnd(i+4)*.49)/17,r=rnd(i+31);
          const x=x0+(x1-x0)*v0+h.dir*v*45,dy=1-2*r;
          const yy=y+(8+38*v)*dy+26*v*v;
          c.globalAlpha=fade*(.5+.47*r);c.fillStyle=i%3?'#ffbd57':'#fff5db';
          c.beginPath();c.moveTo(x,yy);c.lineTo(x-h.dir*(36+31*r),yy-5*dy);
          c.lineTo(x-h.dir*14,yy+2);c.fill();
        }
        c.globalCompositeOperation='source-over';c.globalAlpha=.57*fade;
        for(let i=0;i<3;i++)put(c,puff(),x0+h.dir*v*(55+34*i),y-10*i-v*31,46+68*v,54+59*v);
      }
      c.restore();
    },
    kazan(c,h,t,b){
      lamp(c,h.x,b.y-46,130,h.back?'#67f6ff':'#ff7a2a');
      for(let i=0;i<9;i++){const v=(t*2.2+rnd(i))%1,d=h.vx>0?-1:1;c.globalAlpha=1-v;put(c,flame(),h.x+d*(20+v*90),b.y-30-rnd(i+4)*60*v,34*(1-v)+8,58*(1-v)+10,d*.7)}
      c.globalAlpha=1;put(c,kazan(),h.x,b.y-50,122,114,h.spin||0);
    }
  };

  // The toll lamp's shaft: soft at both sides, thinning before it meets the deck.
  let tollShaft=null;
  function tollLight(){
    if(tollShaft)return tollShaft;
    const a=tollShaft=document.createElement('canvas');a.width=190;a.height=320;const c=a.getContext('2d');
    for(let y=0;y<320;y++){
      const u=y/320,w=20+48*u,g=c.createLinearGradient(95-w,0,95+w,0),k=.42*(1-u*.72)*min(1,(320-y)/50);
      g.addColorStop(0,'#ffcf7a00');g.addColorStop(.5,`rgba(255,220,150,${k})`);g.addColorStop(1,'#ffcf7a00');c.fillStyle=g;c.fillRect(95-w,y,w*2,1);
    }
    return a;
  }
  // ---------------------------------------------------------------- effects
  const bursts={
    thump(c,q,u,b){
      const p=.5+q.power,R=(60+150*p)*(1-(1-u)**3);
      c.save();c.globalAlpha=(1-u)*.75;for(const d of [-1,1])for(let i=0;i<3;i++)put(c,puff(),q.x+d*R*(.35+.3*i),q.y-8-14*u*i,(60+60*u)*p+20,(34+40*u)*p+14);
      c.globalCompositeOperation='lighter';c.globalAlpha=(1-u)**2;c.strokeStyle='#ffe0a6';c.lineWidth=3.5;c.beginPath();c.ellipse(q.x,q.y+3,R,R*.11,0,0,2*PI);c.stroke();c.restore();
      for(let i=0;i<6+q.power*16;i++){const d=rnd(i+q.x)*2-1,v=1-u;c.globalAlpha=v;c.fillStyle=i%3?'#4a3b46':'#ffc777';const x=q.x+d*R*1.2,y=q.y-4*u*(1-u)*(50+150*rnd(i+7))*p,z=2+4*rnd(i+3);c.fillRect(x,y,z,z)}
      c.globalAlpha=1;
    },
    open(c,q,u){
      const r=30+150*(1-(1-u)**3);c.save();c.translate(q.x,q.y);c.globalCompositeOperation='lighter';c.globalAlpha=1-u;
      for(let i=0;i<12;i++){c.rotate(PI/6);c.fillStyle=i%2?'#ffd46e':'#fff7d6';c.beginPath();c.moveTo(r*.35,-3);c.lineTo(r*(i%2?1:.72),0);c.lineTo(r*.35,3);c.fill()}
      c.strokeStyle='#ffe59c';c.lineWidth=5*(1-u)+1;c.beginPath();c.arc(0,0,r*.7,0,2*PI);c.stroke();c.restore();lamp(c,q.x,q.y,130*(1-u),'#ffcf6a');
    },
    coins(c,q,u,b){
      const j=jeton(),T=u*q.span;c.globalAlpha=min(1,(1-u)*3);
      for(let i=0;i<q.n;i++){
        const a=-PI*(.12+.76*rnd(i+q.x)),v=(230+390*rnd(i+3.3))*(q.up||1);
        let x=q.x+cos(a)*v*T*.7,y=q.y+sin(a)*v*T+900*T*T;const floorY=b.y-5;
        if(y>floorY)y=floorY-abs(sin(T*13+i))*12*(1-u);
        const z=12+rnd(i+5)*9;put(c,j,x,y,z*(.22+.78*abs(cos(T*17+i))),z);
      }
      c.globalAlpha=1;
    },
    jet(c,q,u){
      const j=jeton(),h=ease(u*2.6);c.save();c.globalCompositeOperation='lighter';c.globalAlpha=(1-u)*.8;glowLine(c,q.x,q.y+50,q.x+(q.x2-q.x)*h,q.y+50+(q.y2-q.y-50)*h,22*(1-u)+4,'#ffae3a');c.restore();
      for(let i=0;i<34;i++){const v=min(1,h*(.5+.5*rnd(i))+u*.3);c.globalAlpha=1-u;put(c,j,q.x+(q.x2-q.x)*v+(rnd(i+3)-.5)*34,q.y+50+(q.y2-q.y-50)*v+(rnd(i+6)-.5)*34+60*u*u,15*abs(cos(u*20+i))+3,15)}c.globalAlpha=1;
    },
    splash(c,q,u){
      const r=q.r||80,T=u*q.span,rise=sin(PI*min(1,u*1.15)**.6);if(rise<0)return;
      c.save();c.globalAlpha=min(1,(1-u)*2.2);
      // A soft crown of water: sheet, then beads thrown off its lip.
      for(let i=0;i<5;i++){const d=(i-2)/2,h=r*(2.1-abs(d)*1.1)*rise;put(c,plume(),q.x+d*r*(.55+.35*u),q.y+34,r*(.95+.3*u),h,d*.34*(.6+u),.5,1)}
      for(let i=0;i<38;i++){const d=(rnd(i+q.x)-.5)*2,v=r*(2.4+3.6*rnd(i+2)),x=q.x+d*r*(.4+1.7*T),y=q.y-v*T*1.2+640*T*T,z=1.2+3.6*rnd(i+8)*(1-u);c.fillStyle=i%3?'#eefffb':'#8fdde6';c.beginPath();c.ellipse(x,y,z*.8,z*1.3,0,0,2*PI);c.fill()}
      c.restore();
    },
    blast(c,q,u){
      const k=1-(1-u)**3,r=q.r;lamp(c,q.x,q.y-24,r*2.2*(1-u),'#ff9a3a');
      c.save();c.globalAlpha=(1-u);for(let i=0;i<7;i++){const d=(i-3)/3;put(c,flame(),q.x+d*r*.75*k,q.y+8,r*.55,r*(1.5-abs(d)*.8)*(.5+k*.7),d*.5,.5,1)}
      c.globalAlpha=.85*(1-u);for(let i=0;i<8;i++){const a=i*PI/7;put(c,puff(),q.x-cos(a)*r*k,q.y-sin(a)*r*.8*k-10,r*(.7+k),r*(.6+k))}
      c.globalCompositeOperation='lighter';c.globalAlpha=(1-u)**2;c.strokeStyle='#fff0bc';c.lineWidth=7*(1-u)+1;c.beginPath();c.ellipse(q.x,q.y,r*1.3*k,r*.2*k,0,0,2*PI);c.stroke();c.restore();
    },
    leaves(c,q,u){const a=leaf();for(let i=0;i<44;i++){const d=(rnd(i+q.x)-.5)*2;c.globalAlpha=min(1,(1-u)*2);put(c,a,q.x+d*(60+280*u)+sin(u*9+i)*16,q.y-90*rnd(i+2)*(1-u)*3+190*u*u*(.5+rnd(i+5)),10+rnd(i+7)*13,10+rnd(i+7)*13,u*7*d+i)}c.globalAlpha=1},
    ivory(c,q,u,b){
      const a=shard(),T=u*q.span;
      for(let i=0;i<q.n;i++){
        const g=-PI*rnd(i+q.x),v=(200+330*rnd(i+4))*q.r*1.2;
        const y0=q.y+(rnd(i+6)-.5)*150*q.r,vy=sin(g)*v,z=10+17*rnd(i+8);
        const ground=b.y-z*.32,hit=(-vy+sqrt(vy*vy+3920*max(0,ground-y0)))/1960;
        const time=min(T,hit),bounce=clamp((T-hit)/.193,0,1);
        const x=q.x+cos(g)*v*(time+.072*bounce);
        const y=y0+vy*time+980*time*time-11*sin(PI*bounce)*q.r;
        c.globalAlpha=min(1,(1-u)*2.6);
        put(c,a,x,y,z,z,(time+.077*bounce)*9*(rnd(i)-.5)+i);
      }
      c.globalAlpha=.58*(1-ease(u/.364));
      if(c.globalAlpha>0)lamp(c,q.x,q.y,116*(1-u)*q.r,'#fff0c4');
    }
  };

  // ---------------------------------------------------------------- dressing
  const previews=new WeakMap();
  function current(s){
    if(s.b1)return s.b1;
    const e=s.enemies.find(q=>q.boss);if(!e||!B.own[e.kind]||e.hp<=0)return null;
    let b=previews.get(e);
    if(!b){const o=e.surface;b={e,kind:e.kind,x:o.x,y:o.y,w:o.w,haz:[],fx:[],decks:[],mood:1,tilt:0,level:0,preview:true,anchor:{m:'hand'},lit:0,phaseAt:-99};previews.set(e,b)}
    return b;
  }
  function veil(c,b,worldX,shift,tint,a){
    if(a<=.004)return;c.globalAlpha=a;c.fillStyle=tint;c.fillRect(worldX-240,-shift-240,1760,1240);c.globalAlpha=1;
  }
  const back={
    collector(c,s,b,t,worldX,shift){
      const calm=b.freeAt?ease((t-b.freeAt)/1.2):0,over=b.overdue?ease((t-b.overdue)/.8)*(1-calm):0;
      const out=b.lampsOut&&!b.introEnd?ease((t-b.lampsOut)/.35)*(b.card?1-ease((t-b.card)/.8)*.8:1):0;
      veil(c,b,worldX,shift,'#0a0716',max(out*.74,over*.60,(b.mood===2?.26*ease((t-b.phaseAt)/1.5):0)*(1-calm)));
      if(over){veil(c,b,worldX,shift,'#5c0a22',.20*over*(1+.25*sin(t*2.6)))}
      // Pipework and five taps.
      const live=b.haz.filter(h=>h.type==='pour');
      for(let i=0;i<5;i++){
        const x=b.x+b.w*[.13,.32,.5,.68,.87][i],y=b.y-392,h=live.find(q=>abs(q.x-x)<2),age=h?t-h.at:9;
        const shake=h&&age>0&&age<h.tell?sin(age*58)*(1+2.6*age/h.tell):0,sway=h?.burst?sin((t-h.burst)*18)*.4*max(0,1-(t-h.burst)):0;
        c.save();c.translate(x+shake,y);
        if(art.tap){
          const m=art.tap,k=.3,z=k/.38,up=min(890*z,y+shift-60),q=stem();
          if(up>0)c.drawImage(q,0,q.height*(1-up/900/z),q.width,q.height*up/900/z,-304*k+10*k,56-372*k-up,62*z,up+.5);
          c.rotate(sway);c.drawImage(m,-304*k,56-372*k,336*k,540*k);
          if(h?.gold)put(c,valve(),0,44,46,46,age*(h.burst?20:8));
        }else{
          c.save();c.scale(.72,1);const up=min(890,y+shift+30),m=main();c.drawImage(m,0,m.height*(1-up/896),m.width,m.height*up/896,-15,-8-up,30,up);c.restore();
          c.rotate(sway);put(c,tap(),0,-22,94,96,0,.5,.08);
          put(c,valve(),0,44,h?.gold?46:38,h?.gold?46:38,h?age*(h.burst?20:8):0);
        }
        if(h?.gold&&!h.burst&&age<h.tell){lamp(c,0,44,52+12*sin(t*16),'#ffe27a');c.strokeStyle='#fff6c8';c.lineWidth=2.6;c.beginPath();c.arc(0,44,30+5*sin(t*12),0,2*PI);c.stroke()}
        else if(over)lamp(c,0,50,46,'#ff2f45');
        c.restore();
      }
      // Entrance gates: shut for the fight, open on the last coin.
      const shut=b.preview?0:b.lampsOut?ease((t-b.lampsOut)/.22):1,gate=shut*(1-calm);
      if(gate>0)for(const d of [-1,1]){const x=d<0?b.x+8:b.x+b.w-8;c.save();c.beginPath();c.rect(x-30,b.y-330,60,332);c.clip();c.translate(x,b.y-330*(1-gate));for(let i=-1;i<2;i++){c.fillStyle=ink;c.fillRect(i*15-5,-330,10,330);c.fillStyle='#8b6a3d';c.fillRect(i*15-3,-330,6,330);c.fillStyle='#ffe3a0';c.fillRect(i*15-3,-330,1.6,330)}for(const y of [-300,-200,-100,-24]){c.fillStyle=ink;c.fillRect(-27,y-5,54,12);c.fillStyle='#b88543';c.fillRect(-25,y-3,50,8)}c.restore()}
      // Galleries lowered on their chains.
      if(b.lift&&!b.overdue){
        const u=ease((t-b.lift)/1.05);
        [[100,150],[490,268],[880,150]].forEach(([x,h],i)=>{const X=b.x+x,Y=mix(-shift-120,b.y-h,u)+(u<1?0:sin(t*1.3+i)*.0);galleryAt(c,X,Y,300,shift)});
      }else for(const h of b.haz)if(h.type==='crash'&&!h.on)for(const x of [h.x+12,h.x+h.w-12])hang(c,x,-shift-20,h.y0+4);
      if(b.omen&&!b.introEnd){const T=t-b.omen,x=b.x+b.w*.64,y=T<.5?b.y-660+660*(T/.5)**2:b.y-9-90*abs(sin((T-.5)*7.4))*Math.exp(-(T-.5)*3.2);if(!b.card){lamp(c,x,y,56,'#ffd56a');put(c,jeton(),x,y,26*(.2+.8*abs(cos(T*21))),26);c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.62;c.drawImage(tollLight(),x-190,-shift-20,380,b.y+34+shift);c.restore()}}
    },
    ferryman(c,s,b,t,worldX,shift){
      const storm=b.stormAt?ease((t-b.stormAt)/1.4):0,calm=b.calmAt?ease((t-b.calmAt)/2):0;
      const horn=b.hornAt&&!b.introEnd?ease((t-b.hornAt)/.5)*(b.card?1-ease((t-b.card)/.8):1):0;
      veil(c,b,worldX,shift,'#050d1f',max(horn*.52,storm*.56*(1-calm),b.afloat?.16*(1-calm):0));
      const f=b.flashAt!=null?t-b.flashAt:9;
      if(f>=0&&f<.42){const k=(f<.06?1:f<.12?.25:f<.18?.85:1-(f-.18)/.24)*.55;veil(c,b,worldX,shift,'#b9d8ff',k*.42);
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=k*1.7;let x=worldX+200+rnd(floor(b.flashAt*7))*880,y=-shift-20;c.strokeStyle='#e8f7ff';c.lineWidth=4;c.beginPath();c.moveTo(x,y);for(let i=0;i<9;i++){x+=(rnd(i+b.flashAt)-.5)*92;y+=46;c.lineTo(x,y)}c.stroke();c.lineWidth=14;c.globalAlpha=k*.4;c.stroke();c.restore()}
      if(b.afloat){
        const u=ease((t-b.castAt)/.7);
        // Dark water closes over the old berth, then the hull rides on it.
        c.save();c.globalAlpha=.9;const g=sprite('sea',64,300,(q,{L})=>{q.fillStyle=L(0,0,0,300,'#0d2a4600','#0b2340d8','#081a32','#06142a');q.fillRect(0,0,64,300)},1);c.drawImage(g,worldX-400,b.y+44,2100,320);c.restore();
        put(c,deckArt(),b.x+b.w/2,b.y-1+(1-u)*10,1960,360,0,.5,0);
        // The hull's neon runs under the strake and breathes on the paint.
        c.save();c.globalAlpha=.7+.12*sin(t*2.1);c.fillStyle='#8ffaf0';c.fillRect(b.x-330,b.y+39,1940,2.4);c.restore();for(let i=0;i<9;i++){c.globalAlpha=.24;lamp(c,b.x-40+i*170,b.y+42,64,'#2fb8c4')}c.globalAlpha=1;
        c.save();const f=froth();for(let i=0;i<17;i++){const x=b.x-330+i*118+sin(t*1.1+i)*16,y=b.y+182+sin(t*1.9+i*1.3)*6-sin(b.tilt)*(b.x+640-x)*.9;c.globalAlpha=.5+.3*sin(t*1.6+i*2.1);put(c,f,x,y,190+24*sin(t+i),22+5*sin(t*2+i),b.tilt*-.9||.001)}c.restore();
      }
      const a=b.anchor;if(a.m==='orbit'&&a.back)anchorAt(c,b,t,true);
      if(b.spinning){const q=b.spinning,e=b.e,low=q.low;c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.5;c.strokeStyle=low?'#ff7a34':'#6de9ff';c.lineWidth=low?9:7;c.beginPath();c.ellipse(e.x,low?b.y+2:b.y-196,268,low?17:24,0,0,2*PI);c.stroke();
        if(q.next!=null&&q.next!==low){c.globalAlpha=min(1,.25+q.u);window.RainFeel?.beamRing(c,e.x,q.next?b.y+2:b.y-196,268,q.next?17:24,q.next?'#ff7a34':'#6de9ff',q.u,t,1.3)}c.restore()}
    },
    janissary(c,s,b,t,worldX,shift){
      // The boughs hang behind the fighters: a leap must stay readable.
      const shade=(b.shadeFrom?ease((t-b.shadeFrom)/1.5):0)*(1-(b.calmAt?ease((t-b.calmAt)/1.6):0)*.6);
      if(shade>0){const sway=sin(t*.8)*7;c.globalAlpha=shade;c.drawImage(crown(),worldX-110+sway-(worldX-b.x)*.12,-shift-34-(1-shade)*tall()*.7,1500,tall());c.globalAlpha=1;}
      const calm=b.calmAt?ease((t-b.calmAt)/1.6):0,dusk=(b.shadeFrom?ease((t-b.shadeFrom)/1.5):0)*(1-calm),burn=(b.burnAt?ease((t-b.burnAt)/1.3):0)*(1-calm);
      const wait=!b.preview&&!b.introEnd?1-.3*b.lit:0;
      veil(c,b,worldX,shift,burn?'#1b0710':'#120a26',max(wait*.62,dusk*(.27-.05*burn)));
      if(burn)veil(c,b,worldX,shift,'#7a2608',.16*burn*(1+.3*sin(t*7)*sin(t*3.1)));
      // Two pairs of kettledrums keep the time. They swell on every stroke.
      const hit=b.drumAt!=null?t-b.drumAt:9,k=hit<.22?(1-hit/.22):0,acc=b.accent||0;
      for(const [i,x] of [b.x+74,b.x+b.w-74].entries()){
        const z=1+.05*k*(acc+1);if(art.kos){const w=176*z;put(c,art.kos,x,b.y+4,w,w*art.kos.naturalHeight/art.kos.naturalWidth*(1-.04*k),0,.5,1)}else put(c,drums(),x,b.y+3,150*z,112*z*(1-.03*k),0,.5,1);
        if(k>0&&!b.preview){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=k*(.35+.3*acc);c.strokeStyle=acc>1?'#ffd36a':'#ff9a55';c.lineWidth=3+2*acc;for(const d of [-35,35]){c.beginPath();c.ellipse(x+d*z,b.y-104*z,30+34*(1-k),8+9*(1-k),0,0,2*PI);c.stroke()}c.restore()}
        if((b.lit||0)>i||b.introEnd){torch(c,x+(i?-92:92),b.y,t+i,1)}
      }
      const f=b.sancak;
      if(f&&!f.gone){
        const u=min(1,(t-f.at)/.22),fall=f.fell?ease((t-f.fell)/.55):0,h=f.hitAt?max(0,1-(t-f.hitAt)/.35):0;
        c.save();c.translate(f.x,b.y+4-(1-u)*340);c.rotate((f.dir||0)*fall*1.5+sin(t*50)*.06*h+sin(t*1.7)*.012);if(fall)c.scale(1-.74*fall,1);c.globalAlpha=f.fell?1-ease((t-f.fell-1.2)/1.2):1;
        const wave=1+.03*sin(t*2.6);const a=banner();c.drawImage(a,-85*wave,-300,170*wave,300);
        if(!f.fell){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.20+.08*sin(t*5);c.strokeStyle='#ff5a48';c.lineWidth=3;for(let i=0;i<3;i++){const r=60+((t*70+i*60)%180);c.globalAlpha=.4*(1-(r-60)/180);c.beginPath();c.ellipse(0,-4,r,r*.13,0,0,2*PI);c.stroke()}c.restore();lamp(c,0,-226,44+8*sin(t*8),'#ffe08a');for(let i=0;i<3;i++){c.fillStyle=i<f.hits?'#ffd36a':'#40202a';c.fillRect(-27+i*19,-318,14,6)}}
        c.restore();
      }
      const o=b.orta;
      if(o&&t<o.end+.5){
        const a=ease((t-o.at)/.4)*(1-ease((t-o.end)/.5)),v=b.haz.find(q=>q.type==='volley'&&t-q.at<q.tell+.15),low=v?v.lift<100:true;
        for(let i=0;i<4;i++){const x=(o.dir>0?b.x-6+i*30:b.x+b.w+6-i*30);c.save();c.translate(x,b.y+6);c.scale(o.dir*.98,.98);c.globalAlpha=a*(.42+.14*i);c.drawImage(ghost(low?1:0),-85,-190,170,190);c.restore()}
        lamp(c,o.dir>0?b.x+50:b.x+b.w-50,b.y-80,170*a,'#5fe6dc');
      }
      if(b.shadeAt!=null){const u=clamp((t-b.shadeAt)/.5,0,1),e=b.e,y=b.y-e.stats.height*.86;c.save();c.globalCompositeOperation='source-over';c.globalAlpha=.75*u;put(c,puff(),e.x,b.y-100,210,250);c.fillStyle='#0c0618';c.globalAlpha=.5*u;c.beginPath();c.ellipse(e.x,b.y-92,52,104,0,0,2*PI);c.fill();c.restore();for(const d of [-9,9]){lamp(c,e.x+d+e.face*12,y,26*u,'#ff4a3a');c.fillStyle='#fff0c8';c.fillRect(e.x+d+e.face*12-4,y-1.6,8,3.2)}target(c,e.x+e.face*80,b.y,86,u,u>.7)}
    }
  };
  const drums=()=>sprite('drums',300,224,(c,{P,L,R,O})=>{
    for(const x of [78,222]){
      P(`M${x-64} 44Q${x-66} 158 ${x-26} 196H${x+26}Q${x+66} 158 ${x+64} 44Z`,L(x-66,0,x+66,0,'#4a1c18','#e08a48','#ffd9a0','#a34e29','#34131a'),ink,4);
      P(`M${x-63} 62Q${x} 96 ${x+63} 62L${x+58} 128Q${x} 170 ${x-58} 128Z`,L(x-60,0,x+60,0,'#6e1127','#cf2f41','#8d1830'),ink,2.6);
      for(let i=0;i<7;i++)P(`M${x-54+i*18} ${100+18*(1-((i-3)/3)**2)}v22`,null,'#ffcf74',4);
      O(x,44,64,R(x,40,66,'#fff8e2','#ead0a0','#b98852'),ink,4,17);O(x,44,54,null,'#a5562f',2.4,12.5);
      P(`M${x-34} 196L${x-46} 222M${x+34} 196L${x+46} 222M${x} 198V222`,null,ink,11);P(`M${x-34} 196L${x-46} 222M${x+34} 196L${x+46} 222M${x} 198V222`,null,'#b27a3b',6);
    }
  });
  function torch(c,x,y,t,k){c.fillStyle=ink;c.fillRect(x-4,y-128,8,130);c.fillStyle='#a56c35';c.fillRect(x-2,y-128,4,130);c.fillStyle='#ffcf74';c.fillRect(x-11,y-132,22,8);lamp(c,x,y-160,86+10*sin(t*11),'#ff9438');put(c,flame(),x,y-126,34,(64+9*sin(t*15))*k,sin(t*5)*.05,.5,1)}
  function galleryAt(c,x,y,w,shift){for(const q of [x+12,x+w-12])hang(c,q,-shift-20,y+4);put(c,art.gallery||gallery(),x+w/2,y,w+16,96,0,.5,.03);for(const q of [x+36,x+w-36])lamp(c,q,y+38,34,'#ffb14a')}

  function anchorAt(c,b,t,behind){
    const a=b.anchor,e=b.e;if(a.m==='hand'||!art.relics)return;
    if(a.m==='sky'&&a.y<b.y-900)return;
    const grip=B.getWrist(e);
    const hx=e.x+(grip?.x??e.face*20),hy=e.y+(grip?.y??-118),toward=e.x<a.x?-1:1;
    let r=a.a,H=150;
    if(['fly','stuck','pin','pinned','taut','drag','bite'].includes(a.m))r=toward*(PI/2+.16)+(a.m==='stuck'?sin((t-a.stuckAt)*34)*.10*Math.exp(-(t-a.stuckAt)*7):a.m==='taut'?sin(t*60)*.03:0);
    else if(a.m==='orbit'){
      r=atan2(hx-a.x,a.y-hy);H=behind?128:158;
    }
    else if(a.m==='sky')r=a.y>b.y?PI:a.a;
    const rx=a.x+sin(r)*H*.42,ry=a.y-cos(r)*H*.42;
    if(!e.hidden&&a.m!=='bite'&&!(a.m==='sky'))chain(c,hx,hy,rx,ry,a.m==='stuck'||a.m==='sink'?34:a.m==='taut'||a.m==='pinned'||a.m==='orbit'?0:14,a.m==='taut'||a.m==='pinned'?.55+.4*sin(t*30):0);
    if(a.m==='bite')chain(c,rx,ry,b.x+b.w*.74+60,b.y+150,20);
    if(a.m==='orbit'||a.m==='fly'||a.m==='drag'){
      const d=b.spinning?(b.spinning.k%2?b.spinning.side:-b.spinning.side):a.m==='drag'?toward:-toward;
      c.save();c.globalCompositeOperation='lighter';for(let i=1;i<7;i++){c.globalAlpha=.34-.05*i;put(c,streak(),a.x-d*i*22,a.y,150,64-i*5)}c.restore();
    }
    lamp(c,a.x,a.y,a.m==='stuck'?72:92,a.m==='stuck'||a.m==='pin'?'#ffe07a':'#ff7d2e');
    c.save();c.translate(a.x,a.y);c.rotate(r);if(behind)c.globalAlpha=.86;c.drawImage(art.relics,1118,0,655,885,-H*.37,-H*.5,H*.74,H);c.restore();
    if(a.m==='stuck'){const y=b.y-104-6*sin(t*9);c.save();c.globalCompositeOperation='lighter';c.strokeStyle='#ffe28a';c.lineWidth=5;for(let i=0;i<2;i++){c.globalAlpha=1-i*.45;c.beginPath();c.moveTo(a.x-17,y-i*17-13);c.lineTo(a.x,y-i*17);c.lineTo(a.x+17,y-i*17-13);c.stroke()}c.restore()}
  }
  const streak=()=>sprite('streak',150,60,(c,{L})=>{const g=c.createRadialGradient(75,30,2,75,30,74);g.addColorStop(0,'#ffb45c');g.addColorStop(.5,'#ff5a2466');g.addColorStop(1,'#ff5a2400');c.save();c.translate(0,18);c.scale(1,.4);c.fillStyle=g;c.fillRect(0,-60,150,180);c.restore()},1);

  // The figure itself: entrance, fades and each last scene on top of the rig.
  // The street's key light finds his edge and settles on helm and shoulders,
  // so a dark body still reads at a glance against a dark painted night.
  const lamps={collector:['#ff9a62','#ffb98a',1,.10],ferryman:['#ffa869','#ffc79a',1,.22],janissary:['#ffab5c','#ffd6a0',-1,.20]};
  let board=null;
  function keyLight(c,e){
    const [edge,warm,dir,lift]=lamps[e.kind],src=c.canvas,k=c.getTransform().a?hypot(c.getTransform().a,c.getTransform().b):1,h=e.stats.height;
    if(!board)board=document.createElement('canvas').getContext('2d');
    const g=board,o=g.canvas;if(o.width!==src.width||o.height!==src.height){o.width=src.width;o.height=src.height}
    g.globalCompositeOperation='copy';g.drawImage(src,0,0);
    g.globalCompositeOperation='destination-out';g.drawImage(src,-dir*2.6*k,2.4*k);
    g.globalCompositeOperation='source-in';g.fillStyle=edge;g.fillRect(0,0,o.width,o.height);
    c.save();c.globalCompositeOperation='source-atop';
    let q=keyLight[e.kind];if(!q){q=keyLight[e.kind]=c.createLinearGradient(0,-h*1.04,0,-h*.38);q.addColorStop(0,warm);q.addColorStop(.45,warm+'a0');q.addColorStop(1,warm+'00')}
    c.globalAlpha=lift;c.fillStyle=q;c.fillRect(-320,-360,640,448);
    c.setTransform(1,0,0,1,0,0);c.globalAlpha=.82;c.drawImage(o,0,0);c.restore();
  }
  function figure(c,e,time,clock){
    const b=e.b1view;
    if(!e.awake||e.hidden)return;
    const dead=e.action==='dead',t=dead&&b?.deadAt!=null?b.clock-b.deadAt:0,keep=[e.progress,e.duration,e.y];
    c.save();
    if(e.alpha!=null&&e.alpha<1)c.globalAlpha*=e.alpha;
    if(dead){
      // Beat: stagger, one knee, a long breath. Then the collapse.
      e.progress=B.fallPhase(e,t);
      if(e.fallAngle){c.translate(0,-70);c.rotate(e.fallAngle);c.translate(0,70)}
      const fade=e.kind==='ferryman'?1:1-ease((t-(B.own[e.kind].deathTime-.75))/.75);c.globalAlpha*=fade;
    }
    if(b?.fadeAt!=null&&e.action==='idle'&&time-b.fadeAt>=0&&time-b.fadeAt<.17)c.globalAlpha*=1-(time-b.fadeAt)/.17;
    const lead=window.RainFoes.draw(c,e,time,clock);
    // The runner in front of him must read: his bulk drops back a tone.
    if(b?.close>0){c.globalCompositeOperation='source-atop';c.globalAlpha=.30*b.close;c.fillStyle='#0a1024';c.fillRect(-420,-420,840,460)}
    e.progress=keep[0];c.restore();
    if(!dead||e.kind==='ferryman')keyLight(c,e);
    return lead;
  }

  const front={
    collector(c,s,b,t,worldX,shift){
      const e=b.e;
      if(b.level>0){const top=b.y-b.level,a=heap();c.save();c.beginPath();c.moveTo(b.x,b.y+34);for(let x=0;x<=b.w;x+=32)c.lineTo(b.x+x,top+5*sin(x*.021+t*5)+4*sin(x*.047-t*7));c.lineTo(b.x+b.w,b.y+34);c.clip();for(let i=0;i<3;i++)c.drawImage(a,b.x-((t*46)%640)+i*640,top-8,640,130);c.restore();
        c.save();c.globalCompositeOperation='lighter';c.strokeStyle='#ffe9a0';c.lineWidth=3;c.beginPath();for(let x=0;x<=b.w;x+=32)c[x?'lineTo':'moveTo'](b.x+x,top+5*sin(x*.021+t*5)+4*sin(x*.047-t*7));c.stroke();c.globalAlpha=.16;c.fillStyle='#ffb24a';c.fillRect(b.x,top-40,b.w,40);c.restore();
        const j=jeton();for(let i=0;i<30;i++){const v=(t*1.8+rnd(i))%1;put(c,j,b.x+rnd(i+3)*b.w,top-70*v*(1-v)*2,15*abs(cos(t*15+i))+2,15)}}
      if(e.awake&&!e.hidden&&b.act==='rings'&&e.action==='windup'){const u=e.progress,x=e.x+e.face*58,y=e.y-104;lamp(c,x,y,84*u,'#ff4a86');put(c,jeton(),x,y,70*u,70*u,t*22*u)}
      if(b.stuck&&t-b.stuck<.95&&e.hp>0){lamp(c,e.x+e.face*70,b.y-16,46,'#ffe07a')}
    },
    ferryman(c,s,b,t,worldX,shift){
      const e=b.e;if(!(b.anchor.m==='orbit'&&b.anchor.back))anchorAt(c,b,t,false);
      const over=(b.stormAt&&!b.calmAt)||b.steamAt&&t-b.steamAt<1;
      if(e.awake&&!e.hidden&&over)for(let i=0;i<7;i++){const v=(t*1.5+i/7)%1;c.globalAlpha=.5*(1-v);put(c,puff(),e.x-e.face*(34+26*v+rnd(i)*20),e.y-190-120*v,46+90*v,46+90*v)}c.globalAlpha=1;
      if(b.act==='cinders'&&e.action==='windup'&&!e.hidden){const u=e.progress;lamp(c,e.x+e.face*42,e.y-142,110*u,'#ff7a26')}
      if(b.stormAt){const k=ease((t-b.stormAt)/1)*(b.calmAt?1-ease((t-b.calmAt)/1.4):1);c.save();c.globalAlpha=.42*k;c.strokeStyle='#bfe4f4';c.lineWidth=1.5;c.beginPath();for(let i=0;i<110;i++){const v=(t*(1.5+rnd(i)*.6)+rnd(i+5))%1,x=worldX-120+rnd(i+9)*1560-v*190,y=-shift-60+v*860;c.moveTo(x,y);c.lineTo(x+11,y-44)}c.stroke();c.restore()}
      if(b.scrape){for(let i=0;i<14;i++){const v=(t*4+rnd(i))%1;c.globalAlpha=1-v;glowLine(c,e.x-v*60*b.sinkDir,b.y-2-40*v*rnd(i+3),e.x-(v*60+12)*b.sinkDir,b.y-4-46*v*rnd(i+3),2.4,'#ffb04a')}c.globalAlpha=1}
    },
    janissary(c,s,b,t,worldX,shift){
      const e=b.e,calm=b.calmAt?ease((t-b.calmAt)/1.6):0,dusk=(b.shadeFrom?ease((t-b.shadeFrom)/1.5):0)*(1-calm*.6),burn=(b.burnAt?ease((t-b.burnAt)/1.3):0)*(1-calm);
      if(dusk>0){
        const a=leaf();for(let i=0;i<16;i++){const v=(t*(.13+.06*rnd(i))+rnd(i+2))%1;c.globalAlpha=dusk*.9;put(c,a,worldX+rnd(i+4)*1340-60+sin(t*1.4+i)*40,-shift+90+v*(b.y+shift-80),12+rnd(i)*9,12+rnd(i)*9,t*(1+rnd(i))+i)}c.globalAlpha=1}
      if(burn>0){
        const X=worldX-110+sin(t*.8)*7-(worldX-b.x)*.12,Y=-shift-34;
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=burn*(.34+.10*sin(t*6.1)+.07*sin(t*13));c.drawImage(blaze(),X,Y,1500,tall());
        // Tongues rooted in the leaf edge, leaning on one shared draught.
        for(let i=0;i<34;i++){const x=(i+.5)*44+rnd(i)*20,e=(104+46*sin(x*.0085+.6)+26*sin(x*.021+2)+13*sin(x*.057)+(abs(x-750)>470?60*(abs(x-750)-470)/280:0))*.92,v=.6+.4*sin(t*(7+3*rnd(i+2))+i*2);
          c.globalAlpha=burn*(.5+.5*v);put(c,tongue(),X+x,Y+e+4-30*rnd(i+5),34+26*rnd(i+7),(60+70*rnd(i+3))*v,sin(t*2.4+i*.35)*.2,.5,1)}
        c.restore();c.globalAlpha=1;lamp(c,worldX+300,-shift+70,230*burn,'#d8481a');lamp(c,worldX+980,-shift+70,230*burn,'#d8481a');
        c.save();c.globalCompositeOperation='lighter';for(let i=0;i<44;i++){const v=(t*(.2+.14*rnd(i))+rnd(i+3))%1;c.globalAlpha=burn*(1-v);c.fillStyle=i%2?'#ffb74a':'#ff6a2a';c.fillRect(worldX+rnd(i+6)*1320+sin(t*2+i)*24,b.y+10-v*560,2.6,4.4)}c.restore();c.globalAlpha=1}
      if(b.boomAt!=null&&t-b.boomAt<.4&&!e.hidden){const u=(t-b.boomAt)/.4,x=e.x-e.face*12,y=e.y-214;lamp(c,x,y,120*(1-u),'#ffd27a');c.globalAlpha=1-u;for(let i=0;i<4;i++)put(c,puff(),x+(i-1.5)*18,y-60*u-i*8,60+90*u,60+90*u);put(c,flame(),x,y+10,44*(1-u),110*(1-u),0,.5,1);c.globalAlpha=1}
      // Pips above him spell the coming bar: gold for a cut, red for the last.
      const m=b.march;if(m&&e.hp>0){const T=b.beat.T;for(let i=0;i<m.n;i++){const last=i===m.n-1,at=m.from+T*(i+(last&&m.n===3?1:0)),u=clamp(1-(at-t)/T,0,1),done=t>at+.05,x=e.x+(i-(m.n-1)/2)*30,y=e.y-e.stats.height-34;c.globalAlpha=done?.25:1;c.fillStyle=last?'#ff4a3a':'#ffd36a';c.strokeStyle=ink;c.lineWidth=2.6;c.beginPath();c.arc(x,y,last?9:7,0,2*PI);c.fill();c.stroke();if(!done&&u>0){c.strokeStyle='#fff6d0';c.lineWidth=2.4;c.beginPath();c.arc(x,y,(last?9:7)+13*(1-u),0,2*PI);c.stroke()}}c.globalAlpha=1}
      if(b.cracks&&e.awake){
        const k=min(3,b.cracks),age=t-b.crackAt,spot=B.yoke(e,t-b.deadAt,-16);
        c.save();c.translate(e.x+spot.x*e.face,e.y+spot.y);c.scale(e.face,1);c.rotate(spot.angle);
        c.globalCompositeOperation='lighter';c.strokeStyle='#ffd99a';
        c.globalAlpha=(k<3?.17:0)+.72*(1-ease(age/.28));c.lineWidth=1.7;
        for(let i=0;i<k*3;i++){
          let x=(rnd(i+3)-.5)*37,y=28-rnd(i+7)*50;
          c.beginPath();c.moveTo(x,y);
          for(let j=0;j<4;j++){x+=(rnd(i*5+j)-.5)*16;y+=(rnd(i*7+j)-.48)*17;c.lineTo(x,y)}
          c.stroke();
        }
        c.restore();
      }
    }
  };
  function sway(c,s){
    const b=s.b1;B.setQuiet(!!b&&(b.tell===false||!!b.intro));
    if(!b||!b.tilt||abs(b.tilt)<.0004)return;
    const x=b.x+b.w/2,y=b.y+60;c.translate(x,y);c.rotate(b.tilt);c.translate(-x,-y);
  }
  // Paint the heavy sheets on the way to the arena, one a frame, not mid-fight.
  const prep={collector:[jeton,pipe,()=>art.tap?stem():tap(),valve,post,gallery,hung,main,watch,clockHand,heap],ferryman:[link,barrel,coal,swell,froth,plume,puff,flame,()=>art.timber&&deckArt()],
    janissary:[crown,blaze,shell,kazan,banner,leaf,shard,flame,tongue,puff]};
  for(const k in prep)prep[k].push(column,haze,streak);
  const under=new Set(['pour','stile','tide','mark','crash','lane','volley','hand','swell']);
  const ownKinds=B.own;
  window.RainBoss.layers.push({
    back(c,s,worldX,t){
      prep[s.level.bossKind]?.shift()?.();
      const b=current(s);if(!b)return;
      b.clock=s.time;b.e.b1view=b;b.close=b.e.hp>0&&s.p.hp>0&&abs(s.p.y-b.e.y)<190?clamp((168-abs(s.p.x-b.e.x))/70,0,1):0;const shift=s.p.frameLift||0,z=s.time;
      if(b.x>worldX+1500||b.x+b.w<worldX-260)return;
      c.save();back[b.kind](c,s,b,z,worldX,shift);
      for(const h of b.haz)if(under.has(h.type)&&(h.type!=='swell'||z-h.at<h.tell)){c.save();paint[h.type](c,h,z-h.at,b,s);c.restore()}
      c.restore();
    },
    front(c,s,worldX){
      const b=s.b1;if(!b||!ownKinds[b.kind])return;
      const shift=s.p.frameLift||0,z=s.time;if(b.x>worldX+1500||b.x+b.w<worldX-260)return;
      c.save();
      for(const h of b.haz)if(!under.has(h.type)||h.type==='swell'&&z-h.at>=h.tell){c.save();paint[h.type](c,h,z-h.at,b,s);c.restore()}
      front[b.kind](c,s,b,z,worldX,shift);
      for(const q of b.fx){const u=(z-q.at)/q.span;if(u>=0&&u<1){c.save();bursts[q.type]?.(c,q,u,b);c.restore()}}
      c.restore();
    }
  });
  Object.assign(B,{figure,sway});
})();
