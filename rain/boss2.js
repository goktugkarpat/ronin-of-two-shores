/* Crimson Crane, Basilisk and Emperor: fight mechanics and stagecraft.
   Each captain is a script (a generator) of tells, blows and openings; every
   danger on the deck is a hazard with one clear answer. Pictures live at the
   end of the file and only read this state. */
(() => {
  'use strict';
  const sim=window.RainSim, K=sim.kit, brains=window.RainBoss;
  const {action,advance,points,hurt,counter,shot,approach,clamp,unit}=K, wound=sim.wound;
  const {abs,min,max,sin,cos,atan2,PI,hypot,sign,floor}=Math;
  const mix=(a,b,t)=>a+(b-a)*t, ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
  // A repeatable scatter: the same fight always throws the same feathers.
  const hash=n=>{const v=sin(n*127.1+311.7)*43758.5453;return v-floor(v)};
  const BODY=20, TALL=108;

  // ---- hazards -------------------------------------------------------------
  // tell: seconds of warning, live: seconds of danger, then `fade` of afterglow.
  function hazard(s,e,h){
    e.haz.push(Object.assign({at:s.time,tell:.6,live:.2,fade:.3,hit:false,seed:e.haz.length+e.beat*7},h));
    return e.haz[e.haz.length-1];
  }
  const age=(s,h)=>s.time-h.at-h.tell;
  const live=(s,h)=>{const t=age(s,h);return t>=0&&t<h.live};
  const overlaps=(p,b)=>p.x+BODY>b[0]&&p.x-BODY<b[2]&&p.y>b[1]&&p.y-TALL<b[3];
  function hazards(s,e,dt){
    const p=s.p;
    for(let i=e.haz.length-1;i>=0;i--){
      const h=e.haz[i];
      if(h.step)h.step(s,e,h,dt);
      const t=age(s,h);
      if(t>=0&&!h.begun){h.begun=true;h.start?.(s,e,h)}
      if(live(s,h)&&!h.hit&&!h.spent&&p.hp>0){
        const boxes=h.boxes(s,h);
        if(boxes&&boxes.some(b=>overlaps(p,b)))strikeBy(s,e,h);
      }
      if(t>=h.live&&!h.ended){h.ended=true;h.end?.(s,e,h)}
      if(h.gone||t>=h.live+h.fade)e.haz.splice(i,1);
    }
  }
  function strikeBy(s,e,h){
    const p=s.p, side=h.side?h.side(s,h):unit(p.x-(h.x??e.x),-p.face);
    if(h.parry&&p.action==='parry'){
      h.hit=true;counter(s,e,-side);
      if(h.parried)h.parried(s,e,h);
      return;
    }
    if(p.action==='dash'||p.invulnerable>0||p.hook)return;
    if(!h.again)h.hit=true;
    hurt(s,side);
    if(h.touched)h.touched(s,e,h);
  }

  // ---- scripts -------------------------------------------------------------
  function begin(e,script){e.script=script;e.wait=0}
  function setup(s,e,rest){
    if(e.haz)return;
    const f=e.surface;
    Object.assign(e,{haz:[],beat:0,L:f.x,G:f.y,C:f.x+f.w*.5,R:f.x+f.w,props:[],ghosts:[],seen:{},
      sealed:false,openUntil:-1,poise:0,groundY:f.y,vx:0,push:0,stagedAt:s.time,card:-9,shade:0,shadeTo:0},rest);
    if(brains[e.kind].stage)brains[e.kind].stage(s,e);
    begin(e,brains[e.kind].fight(s,e));
  }
  function drive(s,e,dt){
    e.wait-=dt;
    for(let k=0;k<12&&e.wait<=1e-9;k++){
      const me=e.script,r=me.next();
      // A parry or a broken phase may replace the plan from inside a blow.
      if(e.script!==me){e.wait=0;continue}
      if(r.done){begin(e,brains[e.kind].fight(s,e));continue}
      if(r.value>0)e.wait+=r.value;else{e.wait=0;break}
    }
  }
  function common(s,e,dt){
    setup(s,e);
    e.shade+=(e.shadeTo-e.shade)*(1-Math.exp(-dt*2.2));
    if(e.hp<=0){
      if(!e.fell){e.fell=s.time;e.haz.length=0;e.ghosts.length=0;brains[e.kind].fall?.(s,e)}
      e.haz.length=0;
      advance(e,dt);brains[e.kind].dying?.(s,e,dt);
      if(e.progress>=1)e.removed=true;
      return false;
    }
    e.clock=dt;
    advance(e,dt);drive(s,e,dt);hazards(s,e,dt);
    return true;
  }
  // Ordinary footing: velocity, recoil and stride on the deck.
  function footing(s,e,dt){
    e.push=approach(e.push,0,dt*830);
    if(e.y<e.groundY-1)e.push=0;
    const old=e.x, pad=e.stats.r+6;
    e.x=clamp(e.x+(e.vx+e.push)*dt,e.L+pad,e.R-pad);
    if(e.action==='run'||e.action==='idle'){
      const moving=abs(e.vx)>8&&e.x!==old;
      if(moving!==(e.action==='run'))action(e,moving?'run':'idle');
    }
    if(e.vx)e.stridePx+=abs(e.x-old);
  }
  const facing=(s,e)=>{e.face=unit(s.p.x-e.x,e.face)};
  const cue=(s,e,name,x=e.x,y=e.y-e.stats.height*.6,power=.5)=>s.emit('bossCue',{x,y,face:e.face,kind:e.kind,name,power});
  function* hold(s,e,sec,follow=true){
    e.vx=0;
    for(let t=0;t<sec;t+=e.clock){if(follow)facing(s,e);yield 0}
  }
  // Close in or give ground until the captain stands one stride from his mark.
  function* stalk(s,e,sec,gap=170,speed=e.stats.speed){
    for(let t=0;t<sec;t+=e.clock){
      facing(s,e);
      const d=abs(s.p.x-e.x), want=d>gap+26?1:d<gap-46?-.72:0;
      e.vx=approach(e.vx,want*speed*e.face,e.clock*1500);
      yield 0;
    }
    e.vx=0;
  }
  function* glide(s,e,x,y,sec,arc=0){
    const x0=e.x,y0=e.y;e.vx=0;
    x=clamp(x,e.L+50,e.R-50);
    for(let t=0;t<sec;){
      t+=e.clock;const u=min(1,t/sec),v=ease(u);
      const nx=mix(x0,x,v);e.stridePx+=abs(nx-e.x);e.x=nx;e.y=mix(y0,y,v)-arc*sin(PI*u);
      yield 0;
    }
    e.x=x;e.y=y;
  }
  // The reward for a good answer: no guard, extra damage, plenty of time.
  function* reel(s,e,sec,power=.7){
    e.vx=0;e.haz=e.haz.filter(h=>h.keep);e.attack=null;
    e.openUntil=s.time+sec;
    s.emit('bossOpen',{...points(e),kind:e.kind,power,height:e.stats.height,span:sec});
    action(e,'stunned',sec);
    if(e.y<e.groundY-4){
      const y0=e.y;let t=0;
      while(e.y<e.groundY){t+=e.clock;e.y=min(e.groundY,y0+1500*t*t);yield 0}
      cue(s,e,'thud',e.x,e.y);
    }
    yield max(.05,e.openUntil-s.time);
    action(e,'idle');
  }
  function interrupt(s,e,what){
    const kind=e.kind,phase=e.phase;
    begin(e,(function*(){
      yield* what;
      if(e.phase===phase)yield* brains[kind].fight(s,e);
    })());
  }
  // One committed blade: a tell, a window, and how it was answered.
  function* blow(s,e,o){
    const p=s.p;
    if(!o.keepFace)facing(s,e);
    e.attack={...o,at:s.time,due:s.time+o.tell+o.dur*(o.from??.2)};e.beat++;
    e.move=o.move||'slash';e.finish=null;e.range=o.reach;e.vx=0;e.hit=false;e.launched=false;
    e.stats.duration=o.dur;
    action(e,'windup',o.tell);
    s.emit('windup',{...points(e),kind:e.kind,move:e.move,attack:o.name});
    for(let t=0;t<o.tell;t+=e.clock){
      if(o.track&&t<o.tell*.6)facing(s,e);
      if(o.creep)e.vx=e.face*o.creep;
      yield 0;
    }
    action(e,'attack',o.dur);s.emit('swipe',{...points(e),kind:e.kind});
    e.launched=true;
    let result='miss';
    const from=o.from??.2,to=o.to??.62,lunge=o.travel?o.travel/(o.dur*.63):0;
    while(e.action==='attack'&&e.actionTime<o.dur){
      e.vx=lunge?e.face*lunge*sin(PI*min(1,e.progress*1.02)):0;
      if(o.onStep)o.onStep(e.progress);
      const gap=(p.x-e.x)*e.face,dy=p.y-e.y;
      if(lunge&&result==='miss'&&p.action==='dash'&&p.face===-e.face&&abs(gap)<95){
        result='evaded';e.openBack=s.time+1;p.energy=min(p.maxEnergy,p.energy+8);
      }
      if(result==='miss'&&e.progress>=from&&e.progress<=to&&gap>=-14&&gap<=o.reach&&dy>-(o.high||100)&&dy<90){
        if(p.action==='parry'){
          result='parried';e.hit=true;
          counter(s,e,unit(e.x-p.x,p.face));
          wound(s,e,3,-e.face,260,'parry');
          yield 0;
        }else if(p.action!=='dash'&&p.invulnerable<=0){
          result='hit';e.hit=true;hurt(s,unit(p.x-e.x,e.face));
        }
      }
      yield 0;
    }
    e.vx=0;e.attack=null;
    return result;
  }
  function* recover(s,e,sec){e.vx=0;action(e,'recover',sec);yield sec;action(e,'idle')}
  function heart(s,e,x){
    s.level.pickups.push({kind:'heart',x,y:e.G-54,id:e.id+'-phase-'+e.phase,taken:false});
  }
  function deck(s,e,x,y,w,kind,extra){
    const b={x:x-w/2,y,w,h:34,kind,thin:true,ride:true,vy:0,vx:0,prevY:y,travel:0,goneUntil:0,arena:true,...extra};
    s.surfaces.push(b);return b;
  }
  // Damage has a shape, so stronger steel shortens no phase to nothing:
  // a closed guard wears a long string down, an opening pays double until its
  // purse is spent, and no single blow carries past a phase.
  function armor(s,e,amount,dir,source){
    if(!e.haz)setup(s,e);
    if(e.sealed){e.hurry=true;return null}
    const open=s.time<e.openUntil,rest=s.time-(e.wornAt??-9);
    e.worn=max(0,(e.worn||0)-rest*1.5);e.wornAt=s.time;
    if(open){
      if(e.purseOf!==e.openUntil){e.purseOf=e.openUntil;e.purse=e.maxHp*.11}
      amount=min(amount*1.6,max(1,e.purse));e.purse-=amount;
    }else if(source==='blade'){amount=min(amount,6)/(1+.34*e.worn);e.worn=min(6,e.worn+1)}
    else if(source==='bow'){amount=min(amount,8)/(1+.16*e.worn);e.worn=min(6,e.worn+.8)}
    const floorHp=e.maxHp*(brains[e.kind].phases[e.phase-1]??0);
    return max(1,min(Math.round(amount),Math.ceil(e.hp-floorHp)));
  }
  // Entrances never lock the player: a drawn blade or an arrow ends them.
  function* entrance(s,e,sec){
    const p=s.p,swing=p.swingId;
    e.sealed=true;e.hurry=false;e.card=s.time;
    s.b2={intro:true};let named=false; // the band holds its breath until the name
    for(let t=0;t<sec;t+=e.clock){
      e.staging=t/sec;
      if(!named&&t>1){named=true;s.emit('bossCue',{...points(e),kind:e.kind,name:e.kind==='basilisk'?'hiss':'steel',power:.7,card:true})}
      if(e.hurry||p.swingId!==swing||p.action==='bow'||p.action==='parry')break;
      yield 0;
    }
    e.staging=1;e.sealed=false;s.b2.intro=false;
  }
  // Advice for the prompt strip and the test player: the soonest danger and
  // what answers it. `in` is seconds until contact at the present position.
  function advice(s){
    const e=s.boss;
    if(!e||!e.haz||e.hp<=0)return null;
    const p=s.p;let best=null;
    const offer=a=>{if(a&&a.in>-.12&&(!best||a.in<best.in))best=a};
    if(e.attack&&!e.hit&&(e.action==='windup'||e.action==='attack')){
      const a=e.attack,gap=(p.x-e.x)*e.face,span=a.reach+(a.travel||0);
      if(gap>-20&&gap<span+60&&p.y-e.y>-(a.high||100)-40){
        const reach=a.travel?a.dur*(.12+.5*clamp((gap-a.reach)/a.travel,0,1)):0;
        offer({act:a.ans||'parry',in:a.due-s.time+reach,name:a.name,text:a.text||'Parry'});
      }
    }
    for(const h of e.haz){
      if(h.hit||h.spent||!h.ans)continue;
      const a=h.ans(s,e,h);
      if(a)offer({name:h.kind,...a});
    }
    return best;
  }
  brains.advice=advice;
  // Teach each new danger the first two times it matters, then stay quiet.
  function hint(s,e){
    const a=advice(s);
    if(!a||!a.text||s.p.action==='hurt')return null;
    const n=e.seen[a.name]||(e.seen[a.name]={count:0,last:-9});
    if(s.time-n.last>1.6){n.count++}
    n.last=s.time;
    if(n.count>2)return null;
    const act=a.act==='go'?(a.x>s.p.x?'right':'left'):a.act;
    return {action:act,text:a.text,ready:a.act==='go'?undefined:a.in<=.26};
  }

  // ==== THE CRIMSON CRANE ====================================================
  // One: a dance with flying twin blades. Two: she takes the minarets and the
  // storm. Three: the festival lights fall and only a sword is left.
  const PERCH=212;
  function twin(s,e,low,delay){
    const dir=e.face,x0=e.x+dir*30,edge=dir>0?e.R-40:e.L+40;
    const span=clamp(abs(edge-x0),240,720);
    const blade=hazard(s,e,{kind:'blade',tell:delay,live:1.72,fade:.02,parry:true,dir,x0,span,low,x:x0,y:e.y-90,spin:0,
      side:(q,h)=>unit(h.vx||dir),
      step(q,b,h){
        const u=clamp(age(q,h)/h.live,0,1),old=h.x;
        if(h.back){return}
        h.x=x0+dir*span*sin(PI*u)+(b.x-x0)*u*u;h.vx=(h.x-old)/max(1e-4,b.clock);
        // One skims the boards on the way out, its sister on the way home.
        const swap=ease((u-.38)/.24),near=ease(min(u,1-u)*7);
        h.y=e.G-mix(mix(92,156,u),mix(low?30:318,low?318:30,swap),near);
        h.spin=age(q,h)*21;
      },
      boxes:(q,h)=>[[h.x-34,h.y-24,h.x+34,h.y+24]],
      ans(q,b,h){
        const p=q.p,u=clamp(age(q,h)/h.live,0,1);
        const outbound=u<.5;
        if(low!==outbound&&!(u>=.38&&u<.5&&!low))return null;
        const v=h.vx||dir*900,d=(p.x-h.x)*unit(v);
        if(d<-30)return null;
        return {act:'jump',in:max(0,d-54)/max(120,abs(v))+max(0,-age(q,h)),text:'Leap the blade, or parry it'};
      },
      parried(q,b,h){
        h.gone=true;
        wound(q,b,5,unit(b.x-q.p.x),200,'parry');
        if(b.hp>0&&!b.sealed)interrupt(q,b,reel(q,b,1.35));
      }
    });
    return blade;
  }
  function plumes(s,e,n,spread,speed,aim){
    const x=e.x+e.face*24,y=e.y-104;
    for(let i=0;i<n;i++)shot(s,x,y,aim+(i-(n-1)/2)*spread,speed,false,e);
    s.emit('fire',{x,y,kind:e.kind,face:e.face});
  }
  // Falling quills close whole lanes of the roof. Two or three stay clear.
  function lane(s,e,x,w,tell,extra){
    return hazard(s,e,{kind:'lane',x,w,tell,live:.2,fade:.42,
      boxes:(q,h)=>[[x-w/2+9,e.G-560,x+w/2-9,e.G+20]],
      start(q,b){if(!b.laneCue||q.time-b.laneCue>.1){b.laneCue=q.time;cue(q,b,'whoosh',x,b.G-40,.4)}},
      ans(q,b,h){
        const off=abs(q.p.x-x);
        // Beside a marked lane the answer is to hold still.
        if(off>w/2+BODY)return age(q,h)<h.live&&off<w*1.7&&!b.haz.some(o=>o.w&&o.x!=null&&age(q,o)<0&&abs(q.p.x-o.x)<=o.w/2+BODY)?{act:'stay',x:q.p.x,in:max(0,-age(q,h)),safe:true}:null;
        const safe=clearSpot(q,b,h);
        return {act:'go',x:safe,in:-age(q,h),text:'Find clear ground'};
      },...extra});
  }
  // The nearest stretch of deck no falling hazard covers at that moment.
  function clearSpot(s,e,h){
    const p=s.p,due=h.at+h.tell;let best=p.x,cost=Infinity;
    for(let x=e.L+44;x<=e.R-44;x+=16){
      let bad=false;
      for(const o of e.haz)if(o.x!=null&&o.w&&!o.spent&&abs(o.at+o.tell-due)<.3&&abs(o.x-x)<o.w/2+BODY+5){bad=true;break}
      if(!bad&&abs(x-p.x)<cost){cost=abs(x-p.x);best=x}
    }
    return best;
  }
  function crossing(s,e,x0,x1,tell,o={}){
    // A drawn cut from one edge of the roof to the other.
    const dir=unit(x1-x0),dur=o.dur||.17;
    return hazard(s,e,{kind:'crossing',tell,live:dur+.03,fade:.5,x0,x1,dir,parry:true,x:x0,
      side:()=>dir,
      boxes(q,h){const u=clamp(age(q,h)/dur,0,1),x=mix(x0,x1,u),b=mix(x0,x1,max(0,u-.4));return [[min(x,b)-30,e.G-104,max(x,b)+30,e.G+20]]},
      ans(q,b,h){
        const u=abs(q.p.x-x0)/max(1,abs(x1-x0));
        if((q.p.x-x0)*dir<-30||u>1.04)return null;
        return {act:o.act||'parry',in:-age(q,h)+max(0,u-.05)*dur,text:o.text||'Parry on the flash'};
      },...o.more});
  }
  const crane=brains.cranequeen={
    ownTell:true,phases:[.64,.33],deathTime:3.3,linger:3.2,farewell:3.9,weak:.72,armor,hint,
    posture:window.RainBoss1.posture,
    opening:e=>e.attack?.move==='rush'?'pass':e.attack?'crown':'',
    wake(s,e){setup(s,e)},
    stage(s,e){
      e.G0=e.G;
      e.perches=[deck(s,e,e.L+170,e.G-PERCH,206,'serefe'),deck(s,e,e.R-170,e.G-PERCH,206,'serefe')];
      e.intro=true;
    },
    step(s,e,dt){
      const alive=common(s,e,dt);
      if(alive)footing(s,e,dt);
      // The game clock drives both gestures. At 60 Hz this retains the
      // original 20% opening, 16% closing and half step of wind per frame.
      const opening=e.action==='windup';
      const folded=e.action==='stunned'||e.action==='dead'||e.action==='run'||e.action==='attack';
      const target=opening?1:folded?.05:e.flight?.72:e.perched?.5:.2;
      e.wingAt=mix(e.wingAt??0,target,1-Math.pow(opening?.8:.84,60*dt));
      if(!alive)return;
      if(e.wind&&s.time<e.wind.until)e.gust=(e.gust??0)+30*dt*e.wind.dir;
      const p=s.p;
      // A head wind costs speed. It never carries anyone who stands still.
      if(e.wind&&s.time<e.wind.until&&p.vx*e.wind.dir<0&&p.action!=='dash'&&!p.hook)
        p.x=clamp(p.x+e.wind.dir*min(165,abs(p.vx)*.42)*dt*min(1,(s.time-e.wind.at)*4),e.L+27,e.R-27);
    },
    struck(s,e,source,{broken,precise}){
      if(e.sealed)return;
      if(e.perched){
        e.poise+=source==='bow'?3:4;
        if(e.poise>=7){e.poise=0;e.perched=false;interrupt(s,e,reel(s,e,1.9))}
        return;
      }
      if((broken||precise)&&s.time>e.openUntil&&s.time-(e.brokeAt??-9)>4){
        e.brokeAt=s.time;interrupt(s,e,reel(s,e,1.15));
      }
    },
    phase(s,e,n){
      e.haz.length=0;e.ghosts.length=0;e.attack=null;e.poise=0;e.perched=false;s.shots.length=0;e.openUntil=-1;
      heart(s,e,s.p.x<e.C?e.R-110:e.L+110);
      begin(e,n===2?crane.ascend(s,e):crane.lights(s,e));
    },
    *fight(s,e){
      if(e.intro){
        e.intro=false;
        e.y=e.G-430;e.x=e.R-250;e.face=-1;action(e,'attack',2.6);e.move='rush';e.flight=1;
        cue(s,e,'crane',e.x,e.G-300,.8);
        const land=(function*(){yield* glide(s,e,e.R-260,e.G,1.5,70)})();
        const show=entrance(s,e,2.5);
        while(!show.next().done){land.next();yield 0}
        while(!land.next().done)yield 0;
        e.flight=0;e.y=e.G;action(e,'idle');cue(s,e,'steel');
        yield* hold(s,e,.25);
      }
      if(e.phase===1)yield* crane.dance(s,e);
      else if(e.phase===2)yield* crane.storm(s,e);
      else yield* crane.duel(s,e);
    },
    *dance(s,e){
      const plan=['rush','twin','fan','rush','combo','twin'];
      for(;;){
        const near=abs(s.p.x-e.x)<190;let next=plan[(e.turn=(e.turn??-1)+1)%plan.length];
        if(near&&next==='twin')next='combo';
        if(!near&&next==='combo')next='rush';
        yield* crane[next](s,e);
        yield* stalk(s,e,.5,190);
      }
    },
    *rush(s,e,tell=.6){
      facing(s,e);
      const room=(e.face>0?e.R-e.x:e.x-e.L)-60,d=abs(s.p.x-e.x);
      const r=yield* blow(s,e,{name:'rush',move:'rush',tell,dur:.44,from:.12,to:.86,reach:104,high:104,
        travel:clamp(d+190,120,max(120,room)),text:'Parry, or dash through her'});
      if(r==='parried')yield* reel(s,e,1.25);
      else if(r==='evaded'){facing(s,e);e.face*=-1;yield* recover(s,e,.95)}
      else yield* recover(s,e,.62);
    },
    *twin(s,e){
      facing(s,e);e.beat++;e.move='volley';e.aim=e.face>0?0:PI;action(e,'windup',.56);e.stats.duration=.4;
      s.emit('windup',{...points(e),kind:e.kind,move:'twin',attack:'twin'});
      twin(s,e,true,.58);twin(s,e,false,.66);
      yield .56;
      action(e,'attack',.4);cue(s,e,'whoosh',e.x+e.face*60,e.y-60,.6);e.unarmed=s.time+1.85;
      yield .4;
      // Both swords are away: she can only give ground and wait for them.
      action(e,'idle');yield* stalk(s,e,1.35,330,190);
      e.unarmed=0;cue(s,e,'steel');
      yield* recover(s,e,.45);
    },
    *fan(s,e,n=5,again=false){
      facing(s,e);
      const back=clamp(e.x-e.face*150,e.L+120,e.R-120);
      e.flight=1;action(e,'run',0);cue(s,e,'wings');
      yield* glide(s,e,back,e.G-238,.42,24);
      for(let k=0;k<(again?2:1);k++){
        facing(s,e);e.move='volley';e.stats.duration=.36;action(e,'windup',.5);
        s.emit('windup',{...points(e),kind:e.kind,move:'volley',attack:'fan'});
        const aimAt=()=>atan2(s.p.y-62-(e.y-104),s.p.x-e.x);
        e.fan={n,spread:.21,until:s.time+.5};
        for(let t=0;t<.5;t+=e.clock){if(t<.34){facing(s,e);e.aim=aimAt()}yield 0}
        e.fan=null;action(e,'attack',.36);plumes(s,e,n,.21,455,e.aim+(k?.105:0));
        yield .4;
      }
      action(e,'run',0);
      yield* glide(s,e,e.x+e.face*70,e.G,.34);
      e.flight=0;cue(s,e,'land',e.x,e.G,.3);
      yield* recover(s,e,.7);
    },
    *combo(s,e,quick=1){
      // Two light beats and a held third. The rhythm is the riddle.
      let r=yield* blow(s,e,{name:'combo',tell:.46*quick,dur:.27,reach:150,high:100,travel:46});
      if(r==='parried')yield* hold(s,e,.16,false);
      r=yield* blow(s,e,{name:'combo',tell:.27*quick+.04,dur:.27,reach:150,high:100,travel:54});
      if(r==='parried')yield* hold(s,e,.16,false);
      e.glint=s.time+.44*quick+.12;
      r=yield* blow(s,e,{name:'thrust',move:'lunge',tell:.60*quick+.06,dur:.34,from:.12,to:.8,reach:108,high:92,travel:170,text:'Wait for the glint, then parry'});
      if(r==='parried')yield* reel(s,e,1.7,.8);else yield* recover(s,e,.85);
    },
    // ---- two: the minarets
    *ascend(s,e){
      e.sealed=true;e.flight=1;action(e,'run',0);e.shadeTo=.55;e.storm=s.time;
      cue(s,e,'crane',e.x,e.y-160,1);
      yield* glide(s,e,e.C,e.G-300,.8,40);
      e.move='rush';action(e,'attack',1.1);e.swirl=s.time;
      yield .75;
      const side=s.p.x<e.C?1:0;
      yield* crane.takePerch(s,e,side);
      e.sealed=false;
      yield* crane.fight(s,e);
    },
    *takePerch(s,e,side){
      e.flight=1;e.side=side;action(e,'run',0);
      const b=e.perches[side];
      yield* glide(s,e,b.x+b.w/2,b.y,.62,70);
      e.flight=0;e.perched=true;e.poise=0;facing(s,e);action(e,'idle');cue(s,e,'land',e.x,e.y,.25);
    },
    *storm(s,e){
      if(!e.perched)yield* crane.takePerch(s,e,s.p.x<e.C?1:0);
      const plan=['quills','stab','dive','gale','quills','dive'];
      for(;;){
        const next=plan[(e.turn2=(e.turn2??-1)+1)%plan.length];
        yield* hold(s,e,.42);
        // Climb to her gallery and she must answer with steel at once.
        if(e.perched&&abs(s.p.y-e.y)<46&&abs(s.p.x-e.x)<170){
          const r=yield* blow(s,e,{name:'combo',tell:.55,dur:.3,reach:150,high:100});
          if(r==='parried'){e.perched=false;yield* reel(s,e,1.8);continue}
          yield* hold(s,e,.3);
          if(e.perched&&abs(s.p.y-e.y)<60){e.perched=false;yield* crane.takePerch(s,e,1-e.side)}
          continue;
        }
        yield* crane[next](s,e);
      }
    },
    *quills(s,e){
      e.move='volley';e.aim=-PI/2;
      for(let wave=0;wave<3;wave++){
        action(e,'windup',.66);s.emit('windup',{...points(e),kind:e.kind,move:'quills',attack:'quills'});
        const w=e.surface.w/8,gap=floor(hash(e.beat+wave*3.7)*3)+wave;
        for(let i=0;i<8;i++)if((i+gap)%3!==0)lane(s,e,e.L+w*(i+.5),w,.82);
        e.beat++;
        yield .66;e.stats.duration=.3;action(e,'attack',.3);yield .42;
      }
      action(e,'idle');yield* hold(s,e,.7);
    },
    // The twin swords leave her hands, hunt from above and bury themselves.
    *stab(s,e){
      action(e,'windup',.6);e.move='volley';e.aim=-PI/2;
      s.emit('windup',{...points(e),kind:e.kind,move:'stab',attack:'stab'});
      e.unarmed=s.time+4.6;
      for(let k=0;k<4;k++){
        crane.dagger(s,e,k);yield .62;
        if(k===0)action(e,'idle');
      }
      yield* hold(s,e,1.5);e.unarmed=0;
    },
    dagger(s,e,k){
      const start=e.x;
      hazard(s,e,{kind:'dagger',tell:.98,live:.1,fade:1.65,x:start,y:e.y-120,w:86,k,
        step(q,b,h){
          const t=q.time-h.at,p=q.p;
          if(t<.6){h.x=approach(h.x,clamp(p.x+p.vx*.05,b.L+40,b.R-40),(700+900*t)*b.clock);h.y=approach(h.y,b.G-330,900*b.clock);h.lock=0}
          else h.lock=clamp((t-.6)/.38,0,1);
          const f=age(q,h);
          if(f>=0&&!h.flung)h.y=mix(b.G-330,b.G-8,clamp(f/.09,0,1));
          if(f>=.1&&!h.stuck){h.stuck=q.time;cue(q,b,'thud',h.x,b.G,.35)}
          if(h.stuck&&!h.flung&&f>.16&&p.action==='attack'&&p.progress>=.27&&p.progress<.4&&abs(p.x-h.x)<128&&abs(p.y-b.G)<120&&(h.x-p.x)*p.face>-30){
            // Cut a buried sword loose and it goes home point first.
            h.flung=q.time;h.fx=h.x;h.fy=h.y;h.fade+=.6;q.emit('guard',{x:h.x,y:b.G-60,face:p.face,kind:b.kind,rite:'dagger'});
          }
          if(h.flung){
            const u=clamp((q.time-h.flung)/.26,0,1);h.x=mix(h.fx,b.x,u);h.y=mix(h.fy,b.y-90,u)-60*sin(PI*u);
            if(u===1&&!h.gone){h.gone=true;b.poise+=9;wound(q,b,6,unit(b.x-h.fx),160,'bow')}
          }
        },
        boxes:(q,h)=>[[h.x-32,e.G-420,h.x+32,e.G+20]],
        ans(q,b,h){
          if(abs(q.p.x-h.x)>32+BODY+16&&h.lock)return null;
          const t=-age(q,h);
          if(t>.42)return null;
          const x=h.x+(h.x>b.C?-1:1)*110;
          return {act:'go',x:abs(q.p.x-h.x)>8?clamp(h.x+unit(q.p.x-h.x)*110,b.L+30,b.R-30):x,in:t,text:'Step out from under it'};
        }
      });
    },
    *dive(s,e){
      facing(s,e);e.flight=1;e.move='rush';action(e,'windup',.72);
      s.emit('windup',{...points(e),kind:e.kind,move:'dive',attack:'dive'});
      cue(s,e,'crane',e.x,e.y-120,.7);
      const x0=e.x,y0=e.y,h=hazard(s,e,{kind:'dive',tell:.72,live:.3,fade:.35,parry:true,x:s.p.x,x0,y0,w:150,
        step(q,b,q2){if(q.time-q2.at<.46)q2.x=approach(q2.x,clamp(q.p.x,b.L+90,b.R-90),1500*b.clock)},
        side:()=>e.face,
        boxes:(q,q2)=>age(q,q2)<.1?null:[[e.x-52,e.y-104,e.x+52,e.y+14]],
        ans:(q,b,q2)=>abs(q.p.x-q2.x)>112?null:{act:'parry',in:-age(q,q2)+.17,text:'Parry the dive'},
        parried(q,b){wound(q,b,5,-b.face,240,'parry');if(b.hp>0&&!b.sealed)interrupt(q,b,reel(q,b,1.9,.8))}
      });
      e.perched=false;
      yield .72;
      e.face=unit(h.x-x0,e.face);action(e,'attack',.34);e.stats.duration=.34;s.emit('swipe',{...points(e),kind:e.kind});
      for(let t=0;t<.26;){t+=e.clock;const u=min(1,t/.26);e.x=mix(x0,h.x,u);e.y=mix(y0,e.G,u*u);yield 0}
      e.y=e.G;e.flight=0;s.emit('slam',{x:e.x,y:e.G,kind:e.kind,face:e.face});
      // Both points are buried in the lead. This is the moment.
      e.openUntil=s.time+1.05;yield* recover(s,e,1.05);
      yield* crane.combo(s,e,.94);
      yield* crane.takePerch(s,e,s.p.x<e.C?1:0);
    },
    *gale(s,e){
      facing(s,e);e.move='volley';e.aim=e.face>0?0:PI;action(e,'windup',.6);
      s.emit('windup',{...points(e),kind:e.kind,move:'gale',attack:'gale'});cue(s,e,'wings',e.x,e.y-90,.8);
      yield .6;
      const dir=e.face;e.wind={dir,at:s.time,until:s.time+2.5};
      action(e,'attack',.5);
      for(let k=0;k<4;k++){
        const x=dir>0?e.L-20:e.R+20,y=e.G-(k%2?46:58);
        shot(s,x,y,dir>0?0:PI,560,false,e);
        yield .52;
      }
      action(e,'idle');yield .4;e.wind=null;
      yield* hold(s,e,.5);
    },
    // ---- three: the lights come down
    *lights(s,e){
      e.sealed=true;e.wind=null;e.flight=1;e.unarmed=0;action(e,'run',0);
      yield* glide(s,e,e.C,e.G-330,.7,30);
      e.move='slash';action(e,'attack',.5);cue(s,e,'steel',e.x,e.y-90,1);
      e.lightsAt=s.time;e.shadeTo=1;
      for(let i=0;i<6;i++)lane(s,e,e.L+118+i*209,92,.62+i*.05,{kind:'lantern',fade:1.5+hash(i)*.7,seed:i});
      yield .3;
      yield* glide(s,e,s.p.x<e.C?e.R-190:e.L+190,e.G,.5,10);
      e.flight=0;e.y=e.G;facing(s,e);cue(s,e,'land',e.x,e.G,.4);
      yield .35;e.sealed=false;
      yield* crane.fight(s,e);
    },
    *duel(s,e){
      const plan=['iai','combo','mirror','rush','twin','iai','fan'];
      for(;;){
        const near=abs(s.p.x-e.x)<200;let next=plan[(e.turn3=(e.turn3??-1)+1)%plan.length];
        if(!near&&next==='combo')next='rush';
        if(next==='fan')yield* crane.fan(s,e,6,true);
        else if(next==='combo'||next==='rush')yield* crane[next](s,e,next==='rush'?.5:.86);
        else yield* crane[next](s,e);
        yield* stalk(s,e,.36,180);
      }
    },
    // Three crossings with an uneven pulse. Her scabbard flashes before each.
    *iai(s,e){
      const at=x=>clamp(x,e.L+70,e.R-70);
      let side=s.p.x<e.C?1:-1;
      e.flight=1;action(e,'run',0);
      yield* glide(s,e,at(side>0?e.R:e.L),e.G,.34,60);e.flight=0;
      const tells=[.84,.62,.94];
      for(let k=0;k<3;k++){
        const x0=e.x,x1=at(side>0?e.L:e.R);
        e.face=-side;e.move='rush';e.attackNumber=k;action(e,'windup',tells[k]);
        s.emit('windup',{...points(e),kind:e.kind,move:'iai',attack:'iai'});
        e.glint=s.time+tells[k]-.24;
        let caught=false;
        crossing(s,e,x0,x1,tells[k],{more:{parried(q,b){caught=true;wound(q,b,4,-b.face,240,'parry')}}});
        yield tells[k];
        action(e,'attack',.3);e.stats.duration=.3;s.emit('swipe',{...points(e),kind:e.kind});
        for(let t=0;t<.17;){t+=e.clock;e.x=mix(x0,x1,min(1,t/.17));yield 0}
        e.x=x1;
        if(caught&&k===2){yield* reel(s,e,2.1,.85);return}
        yield .16;side=-side;
      }
      // The last sheathing leaves her on one knee.
      e.openUntil=s.time+1;yield* recover(s,e,1);
    },
    // Three cranes take the roof. Only one of them casts a red light.
    *mirror(s,e){
      const p=s.p,true3=floor(hash(e.beat*1.7)*3);e.beat++;
      e.flight=1;action(e,'run',0);cue(s,e,'wings',e.x,e.y-90,.8);
      const spots=[e.L+150,e.C,e.R-150];
      yield* glide(s,e,spots[true3],e.G-(true3===1?250:0),.4,80);
      e.ghosts=spots.map((x,i)=>({x,y:e.G-(i===1?250:0),face:unit(p.x-x),i})).filter(g=>g.i!==true3);
      for(const g of e.ghosts)Object.assign(g,{at:s.time});
      e.veil=s.time;facing(s,e);e.move='rush';action(e,'windup',1.0);
      s.emit('windup',{...points(e),kind:e.kind,move:'mirror',attack:'mirror'});
      const order=[0,1,2].sort((a,b)=>hash(e.beat+a)-hash(e.beat+b));
      const lunge=(x0,y0,tell,own)=>hazard(s,e,{kind:'swoop',tell,live:.3,fade:.2,parry:true,x0,y0,own,tx:p.x,x:x0,
        step(q,b,h){if(-age(q,h)>.3)h.tx=clamp(q.p.x,b.L+80,b.R-80);h.dir=unit(h.tx-x0,h.dir||1);
          const u=clamp(age(q,h)/.26,0,1.35);h.x=clamp(x0+(h.tx-x0)*u+h.dir*(u>0?60*u:0),b.L+50,b.R-50);h.y=mix(y0,b.G,min(1,u*u));},
        side:(q,h)=>h.dir,boxes:(q,h)=>[[h.x-46,h.y-104,h.x+46,h.y+14]],
        ans:(q,b,h)=>({act:'parry',in:-age(q,h)+.2,text:'Parry each pass'}),
        parried(q,b,h){if(own){wound(q,b,6,-b.face,240,'parry');if(b.hp>0&&!b.sealed){b.ghosts.length=0;interrupt(q,b,reel(q,b,2,.85))}}}
      });
      let when=1;
      for(const i of order){
        const g=e.ghosts.find(o=>o.i===i);
        const h=lunge(spots[i],e.G-(i===1?250:0),when,!g);
        if(g)g.lunge=h;else{e.lunge=h;h.when=when}
        when+=.56;
      }
      const me=e.lunge;
      while(-age(s,me)>.02){facing(s,e);if(e.action==='windup'&&e.progress>=1)action(e,'windup',.4);yield 0}
      action(e,'attack',.4);e.stats.duration=.4;
      while(age(s,me)<.3){e.x=me.x;e.y=me.y;e.face=me.dir;yield 0}
      e.y=e.G;e.flight=0;
      while(e.haz.some(h=>h.kind==='swoop'&&age(s,h)<.3))yield 0;
      e.ghosts.length=0;
      e.openUntil=s.time+.8;yield* recover(s,e,.9);
    },
    fall(s,e){
      e.flight=0;s.emit('bossFall',{...points(e),kind:e.kind,power:1,beat:'final',height:e.stats.height});
      e.fallY=e.y;cue(s,e,'crane',e.x,e.y-100,1);
    },
    dying(s,e,dt){
      const elapsed=s.time-e.fell;
      e.y=min(e.groundY,e.fallY+215*elapsed+1070*elapsed*elapsed);e.shadeTo=0;
      if(elapsed>=1.41&&!e.groundedAt){
        e.groundedAt=s.time;
        s.emit('bossImpact',{x:e.x-79*e.face,y:e.groundY,face:e.face,kind:e.kind,what:'fallen',power:.45});
      }
    }
  };
  brains.stage2={hazard,age,live,common,setup,footing,facing,cue,hold,stalk,glide,reel,interrupt,blow,recover,heart,deck,armor,entrance,hint,begin,
    lane,crossing,twin,mix,ease,hash,BODY};
})();
(() => {
  'use strict';
  const sim=window.RainSim, K=sim.kit, brains=window.RainBoss, B=brains.stage2;
  const {action,points,shot,approach,clamp,unit}=K, wound=sim.wound;
  const {abs,min,max,sin,atan2,PI,floor}=Math;
  const {hazard,age,common,footing,facing,cue,hold,stalk,glide,reel,interrupt,blow,recover,heart,deck,armor,entrance,hint,begin,
    lane,crossing,twin,mix,ease,hash,BODY}=B;

  // ==== THE BASILISK =========================================================
  // One: coils between the columns; its gaze is answered with marble or steel.
  // Two: the cistern floods and the fight climbs onto the capitals.
  // Three: it hunts by crashing. A column can be made to fall on its skull.
  const LEDGE=166, SHADOW=152;
  const shadowOf=(c,dir)=>dir>0?[c.x+24,c.x+24+SHADOW]:[c.x-24-SHADOW,c.x-24];
  function lit(e,dir){
    // The deck minus every marble shadow.
    const cuts=e.cols.filter(c=>c.standing).map(c=>shadowOf(c,dir)).sort((a,b)=>a[0]-b[0]);
    const out=[];let x=e.L-60;
    for(const [a,b] of cuts){if(a>x)out.push([x,a]);x=max(x,b)}
    out.push([x,e.R+60]);return out;
  }
  function* emerge(s,e,x,y=e.G-104,sec=.55){
    e.hidden=true;e.ax=e.anchorTo=x;e.boil={x,at:s.time,until:s.time+.5};
    cue(s,e,'bubble',x,e.G,.4);yield .42;
    e.x=x;e.y=e.G+150;e.hidden=false;e.splash={x,at:s.time,big:1};cue(s,e,'splash',x,e.G,.6);
    yield* glide(s,e,x,y,sec,60);
  }
  function* sink(s,e,sec=.42){
    e.gapeTo=0;yield* glide(s,e,mix(e.x,e.ax,.7),e.G+160,sec,30);
    e.splash={x:e.ax,at:s.time,big:.7};cue(s,e,'splash',e.ax,e.G,.4);e.hidden=true;
  }
  // Glide the skull to where the next question is asked from.
  function* poise(s,e,x,y,sec){
    x=clamp(x,e.L+66,e.R-66);
    if(e.hidden)yield* emerge(s,e,clamp(x,e.L+120,e.R-120),y);
    e.anchorTo=clamp(x+unit(x-s.p.x)*150,e.L+40,e.R-40);
    yield* glide(s,e,x,y,sec,24);facing(s,e);
  }
  const serpent=brains.basilisk={
    ownTell:true,big:true,phases:[.67,.34],deathTime:4,linger:3.8,farewell:4.5,weak:.55,armor,hint,opening:()=>'',
    wake(s,e){B.setup(s,e)},
    stage(s,e){
      Object.assign(e.stats,{height:106,r:60});
      Object.assign(e,{intro:true,hidden:true,ax:e.C,anchorTo:e.C,gape:0,gapeTo:0,water:0,waterTo:0,x:e.C,y:e.G+150});
      e.cols=[290,640,990].map((dx,i)=>({x:e.L+dx,i,hurt:0,standing:true,ledge:deck(s,e,e.L+dx,e.G-LEDGE,158,'capital')}));
    },
    step(s,e,dt){
      const ok=common(s,e,dt);
      e.gape+=(e.gapeTo-e.gape)*(1-Math.exp(-dt*13));
      e.ax+=(e.anchorTo-e.ax)*(1-Math.exp(-dt*3.4));
      e.water=approach(e.water,e.waterTo,dt*(e.waterTo>e.water?.62:.9));
      if(ok)e.push=0;
    },
    struck(s,e,source){
      if(e.sealed||s.time<e.openUntil)return;
      e.flinch=s.time;e.poise+=source==='blade'?2:1;
      // Worried at close quarters it coils away instead of taking a beating.
      if(e.poise>=9&&!e.haz.length){e.poise=0;interrupt(s,e,sink(s,e))}
    },
    phase(s,e,n){
      e.haz.length=0;e.attack=null;s.shots.length=0;e.openUntil=-1;e.poise=0;e.gapeTo=0;e.eyeAt=null;e.stoneAt=null;e.runs=false;
      heart(s,e,s.p.x<e.C?e.R-90:e.L+90);
      begin(e,n===2?serpent.deluge(s,e):serpent.ruin(s,e));
    },
    *fight(s,e){
      if(e.intro){
        e.intro=false;
        const show=entrance(s,e,3),act=(function*(){
          cue(s,e,'rumble',e.C,e.G,.6);e.swim={at:s.time,span:1.5};yield 1.3;
          yield* emerge(s,e,e.R-210,e.G-190,.6);facing(s,e);e.gapeTo=1;cue(s,e,'roar',e.x,e.y,1);yield .8;e.gapeTo=0;
        })();
        // The two reels run side by side; drawing steel cuts both short.
        let w=0,done=false;
        while(!show.next().done){
          w-=e.clock;
          for(let k=0;k<4&&!done&&w<=1e-9;k++){const r=act.next();if(r.done)done=true;else if(r.value>0)w+=r.value;else{w=0;break}}
          yield 0;
        }
        e.swim=null;e.gapeTo=0;
        if(e.hidden||e.y>e.G)yield* emerge(s,e,e.R-210,e.G-120);
      }
      if(e.phase===1)yield* serpent.coils(s,e);
      else if(e.phase===2)yield* serpent.flooded(s,e);
      else yield* serpent.hunt(s,e);
    },
    *coils(s,e){
      const plan=['prowl','bite','spit','tail','prowl','gaze','bite'];
      for(;;){
        const next=plan[(e.turn=(e.turn??-1)+1)%plan.length];
        yield* serpent[next](s,e);
        yield* serpent.sway(s,e,.55);
      }
    },
    // Down through the boards, a wake between the columns, up under his feet.
    *prowl(s,e){
      if(!e.hidden)yield* sink(s,e);
      const gaps=[145,465,815,1135].map(x=>e.L+x),from=e.ax;
      let to=gaps[0];for(const x of gaps)if(abs(x-s.p.x)<abs(to-s.p.x))to=x;
      const far=to>e.C?e.L+145:e.R-145,run=1.15;
      e.wake={x0:abs(from-to)>300?from:far,x1:to,at:s.time,until:s.time+run};cue(s,e,'rumble',e.wake.x0,e.G,.5);
      yield run;
      e.boil={x:to,at:s.time,until:s.time+.85,big:1.2};cue(s,e,'bubble',to,e.G,.7);
      s.emit('windup',{...points(e),x:to,kind:e.kind,move:'breach',attack:'prowl'});
      hazard(s,e,{kind:'breach',tell:.84,live:.32,fade:.3,x:to,w:168,low:true,parry:true,
        boxes:()=>[[to-70,e.G-420,to+70,e.G+20]],
        ans(q,b,h){const d=q.p.x-to;return abs(d)>70+BODY?null:{act:'go',x:clamp(to+unit(d)*126,b.L+30,b.R-30),in:-age(q,h),text:'Step off the boiling boards'}},
        parried(q,b){wound(q,b,6,1,0,'parry')}});
      yield .84;
      e.x=to;e.ax=e.anchorTo=to;e.y=e.G+120;e.hidden=false;e.gape=e.gapeTo=1;action(e,'attack',.5);e.upward=s.time;
      e.splash={x:to,at:s.time,big:1.5};cue(s,e,'splash',to,e.G,1);
      yield* glide(s,e,to,e.G-250,.26);yield .12;
      e.upward=null;e.diveAt=s.time;facing(s,e);yield* glide(s,e,to+e.face*90,e.G,.34,-10);e.gapeTo=.15;
      s.emit('slam',{x:e.x,y:e.G,kind:e.kind,face:e.face});
      e.openUntil=s.time+1.3;action(e,'recover',1.3);yield 1.3;action(e,'idle');
    },
    *sway(s,e,sec){
      if(e.hidden)return;
      yield* poise(s,e,s.p.x+unit(e.x-s.p.x)*230,e.G-96,min(sec,.42));
      yield max(.05,sec-.42);
    },
    *bite(s,e,tell=.86,again=false){
      const p=s.p;let side=unit((e.hidden?e.C:e.x)-p.x);
      if(side>0&&p.x>e.R-300)side=-1;else if(side<0&&p.x<e.L+300)side=1;
      yield* poise(s,e,p.x+side*320,e.G-62,.34);
      side=unit(e.x-p.x,side);e.face=-side;e.gapeTo=1;e.beat++;
      s.emit('windup',{...points(e),kind:e.kind,move:'bite',attack:'bite'});cue(s,e,'hiss',e.x,e.y,.6);
      action(e,'windup',tell);e.move='rush';
      // A runner perched on a capital is bitten at the capital.
      const x0=e.x-e.face*46;let x1=p.x,y1=e.G;
      hazard(s,e,{kind:'bite',tell,live:.36,fade:.2,parry:true,x:e.x,face:e.face,
        side:()=>e.face,step(q,b,o){if(-age(q,o)>.3){x1=q.p.x;y1=q.p.y<b.G-110?b.G-LEDGE:b.G}o.x=b.x;o.to=x1;o.y=y1},
        boxes:()=>[[e.x-64,e.y-92,e.x+64,e.y+20]],
        ans(q,b,o){const d=(q.p.x-x0)*e.face;if(abs(q.p.y-y1)>120)return null;if(d<-20||d>560)return null;
          return {act:'parry',in:-age(q,o)+.2*clamp((d-90)/420,0,1),text:'Parry the fangs, or leap'}},
        parried(q,b){wound(q,b,5,-b.face,0,'parry');if(b.hp>0&&!b.sealed)interrupt(q,b,serpent.stun(q,b,1.9))}
      });
      for(let t=0;t<tell;t+=e.clock){e.x=mix(e.x,x0,1-Math.exp(-e.clock*5));yield 0}
      const from=e.x,to=clamp(x1+e.face*110,e.L+50,e.R-50),y0=e.y;
      action(e,'attack',.36);s.emit('swipe',{...points(e),kind:e.kind});
      for(let t=0;t<.25;){t+=e.clock;const u=min(1,t/.25);e.x=mix(from,to,u*u*(2-u));e.y=mix(y0,y1,min(1,u*2));yield 0}
      s.emit('slam',{x:e.x+e.face*30,y:y1,kind:e.kind,face:e.face});e.gapeTo=.2;
      yield .12;
      if(again){yield* serpent.bite(s,e,.6);return}
      // Fangs lodged between the boards.
      e.openUntil=s.time+1.2;action(e,'recover',1.2);yield 1.2;action(e,'idle');
    },
    *stun(s,e,sec){
      e.gapeTo=.55;yield* glide(s,e,e.x,e.G,.16);
      yield* reel(s,e,sec,.8);e.gapeTo=0;
    },
    *spit(s,e){
      yield* poise(s,e,s.p.x+unit(e.x-s.p.x)*430,e.G-190,.4);
      action(e,'windup',.62);e.move='volley';e.throat=s.time;
      s.emit('windup',{...points(e),kind:e.kind,move:'spit',attack:'spit'});cue(s,e,'gurgle');
      yield .4;e.gapeTo=.85;yield .22;
      action(e,'attack',.4);s.emit('fire',{x:e.x+e.face*50,y:e.y-40,kind:e.kind,face:e.face});
      const spread=e.phase===3?[-2,-1,0,1,2]:[-1,0,1],aim=clamp(s.p.x+s.p.vx*.22,e.L+90,e.R-90);
      spread.forEach((k,i)=>{
        const x=clamp(aim+k*168,e.L+40,e.R-40),x0=e.x+e.face*58,y0=e.y-34,tell=.78+i*.05,y=e.G;
        hazard(s,e,{kind:'glob',tell,live:.14,fade:.3,x,x0,y0,y,w:96,
          boxes:()=>[[x-46,y-64,x+46,y+20]],
          ans:(q,b,h)=>abs(q.p.x-x)>46+BODY||abs(q.p.y-y)>90?null:{act:'go',x:x+unit(q.p.x-x+k*.01)*84,in:-age(q,h),text:'Keep off the green marks'},
          end(q,b){cue(q,b,'splash',x,y,.3);hazard(q,b,{kind:'pool',tell:0,live:2.1,fade:.5,x,w:104,
            boxes:()=>[[x-44,b.G-16,x+44,b.G+20]],
            ans:q2=>abs(q2.p.x-x)>44+BODY+6?null:{act:'go',x:x+unit(q2.p.x-x)*90,in:.1}})}
        });
      });
      yield .3;e.gapeTo=0;action(e,'recover',.8);yield .8;action(e,'idle');
    },
    *tail(s,e){
      const dir=s.p.x<e.C?1:-1;                       // starts at the far edge
      yield* poise(s,e,e.C-dir*430,e.G-160,.36);
      action(e,'windup',.9);e.move='slam';s.emit('windup',{...points(e),kind:e.kind,move:'tail',attack:'tail'});
      const x0=dir>0?e.R+30:e.L-30,x1=dir>0?e.L-140:e.R+140,run=1.12;
      cue(s,e,'bubble',x0,e.G,.6);
      hazard(s,e,{kind:'tail',tell:.92,live:run,fade:.35,x:x0,dir:-dir,
        step(q,b,h){h.x=mix(x0,x1,clamp(age(q,h)/run,0,1))},side:()=>-dir,
        start(q,b){cue(q,b,'whoosh',x0,b.G-30,.8)},
        boxes:(q,h)=>[[h.x-40,e.G-54,h.x+40,e.G+20]],
        ans(q,b,h){const d=(h.x-q.p.x)*dir;if(d<-60)return null;
          return {act:'jump',in:max(0,-age(q,h))+max(0,d-60)/(1450/run),text:'Leap the tail'}}
      });
      yield .92+run;action(e,'recover',.6);yield .55;action(e,'idle');
    },
    // Marble hides him; a guard raised into the light sends it back.
    *gaze(s,e,side,quick){
      const p=s.p;
      side=side||(p.x<e.C?1:-1);const dir=-side,tell=quick||1.5;
      yield* poise(s,e,side>0?e.R-78:e.L+78,e.G-205,.5);
      e.face=dir;e.eyeAt=s.time;e.eyeSpan=tell;action(e,'windup',tell);e.move='volley';
      s.emit('windup',{...points(e),kind:e.kind,move:'gaze',attack:'gaze'});cue(s,e,'charge',e.x,e.y-50,.8);
      const zones=lit(e,dir);
      hazard(s,e,{kind:'gaze',tell,live:.5,fade:.45,dir,zones,parry:true,x:e.x,
        side:()=>dir,start(q,b){cue(q,b,'beam',b.x,b.y-50,1)},
        boxes:()=>zones.map(([a,b])=>[a,e.G-900,b,e.G+20]),
        ans(q,b,h){
          const inside=zones.some(([a,c])=>p.x+BODY>a&&p.x-BODY<c);
          let best=null;
          for(const c of b.cols)if(c.standing){const [a,z]=shadowOf(c,dir),x=(a+z)/2;if(best==null||abs(x-p.x)<abs(best-p.x))best=x}
          if(best==null)return {act:'parry',in:-age(q,h),text:'Parry the gaze'};
          return {act:'go',x:inside?best:p.x,in:-age(q,h),text:inside?'Hide behind the marble':'',safe:!inside};
        },
        parried(q,b){
          // Perseus' answer. The light finds its own eye.
          b.mirror=q.time;wound(q,b,9,-b.face,0,'parry');cue(q,b,'stone',b.x,b.y-50,1);
          if(b.hp>0&&!b.sealed)interrupt(q,b,serpent.petrified(q,b));
        },
        end(q,b){for(const c of b.cols)if(c.standing&&abs(p.x-c.x)<190){c.hurt=min(1,c.hurt+.34);cue(q,b,'crack',c.x,b.G-200,.4)}}
      });
      yield tell;action(e,'attack',.5);yield .5;
      e.eyeAt=null;action(e,'recover',.9);
      yield* glide(s,e,e.x+dir*60,e.G-60,.3);yield .6;action(e,'idle');
    },
    *petrified(s,e){
      e.haz.length=0;e.eyeAt=null;e.stoneAt=s.time;e.stoneSpan=2.5;
      yield* glide(s,e,e.x+e.face*50,e.G,.5);
      s.emit('slam',{x:e.x,y:e.G,kind:e.kind,face:e.face});
      yield* reel(s,e,2.1,.9);e.stoneAt=null;
    },
    // ---- two: the flood
    *deluge(s,e){
      e.sealed=true;e.shadeTo=.5;e.gapeTo=1;cue(s,e,'roar',e.x,e.y,1);yield .6;
      yield* sink(s,e);e.sealed=false;
      yield* serpent.fight(s,e);
    },
    *flooded(s,e){
      for(;;){
        yield* serpent.surge(s,e);
        yield* serpent.bite(s,e,.8);yield* serpent.sway(s,e,.4);
        yield* serpent.gaze(s,e);yield* serpent.sway(s,e,.4);
        yield* serpent.tail(s,e);yield* serpent.bite(s,e,.8);
      }
    },
    near(s,e){let c=null;for(const o of e.cols)if(o.standing&&(!c||abs(o.x-s.p.x)<abs(c.x-s.p.x)))c=o;return c},
    *surge(s,e){
      if(!e.hidden)yield* sink(s,e);
      const rise=2,span=9.4;
      s.emit('windup',{...points(e),x:e.C,kind:e.kind,move:'flood',attack:'flood'});cue(s,e,'flood',e.C,e.G,1);
      e.waterTo=1;
      const flood=hazard(s,e,{kind:'flood',tell:rise,live:span,fade:.4,again:true,keep:true,
        boxes:()=>[[e.L-60,e.G-26,e.R+60,e.G+60]],side:q=>{const c=serpent.near(q,e);return c?unit(c.x-q.p.x):1},
        touched(q){q.p.vy=-880;q.p.airJump=true},
        ans(q,b,h){
          const c=serpent.near(q,b);if(!c)return null;
          if(b.haz.some(o=>o.kind==='breach'&&age(q,o)<o.live))return null;
          if(q.p.surface!==c.ledge&&q.p.y>b.G-LEDGE-4)
            return {act:'climb',x:c.x,y:b.G-LEDGE,in:max(.02,-age(q,h)),text:'Up onto the capitals'};
          return {act:'stay',x:c.x,in:1.2};
        }});
      yield rise+.1;
      for(let k=0;k<3;k++){const c=serpent.near(s,e);if(c)yield* serpent.breach(s,e,c)}
      e.waterTo=0;cue(s,e,'drain',e.C,e.G,.6);
      yield .5;flood.gone=true;
    },
    *breach(s,e,c){
      const x=c.x;e.boil={x,at:s.time,until:s.time+1.15,big:1};cue(s,e,'bubble',x,e.G,.7);
      s.emit('windup',{...points(e),x,kind:e.kind,move:'breach',attack:'breach'});
      hazard(s,e,{kind:'breach',tell:1.12,live:.34,fade:.3,x,w:160,parry:true,
        boxes:()=>[[x-66,e.G-560,x+66,e.G+20]],
        ans(q,b,h){
          if(b.cols.some(o=>o!==c&&o.ledge===q.p.surface)||age(q,h)>h.live)return null;
          let to=null;for(const o of b.cols)if(o!==c&&o.standing&&(!to||abs(o.x-q.p.x)<abs(to.x-q.p.x)))to=o;
          return to?{act:'hop',x:to.x,y:b.G-LEDGE,in:-age(q,h),text:'Leap to the next capital'}:{act:'parry',in:-age(q,h),text:'Parry the jaws'};
        },
        parried(q,b){wound(q,b,7,1,0,'parry')}
      });
      yield 1.12;
      e.x=x;e.ax=e.anchorTo=x;e.y=e.G+90;e.hidden=false;e.gape=1;e.gapeTo=1;action(e,'attack',.5);e.upward=s.time;
      e.splash={x,at:s.time,big:1.5};cue(s,e,'splash',x,e.G,1);
      yield* glide(s,e,x,e.G-LEDGE-190,.26);
      e.upward=null;e.diveAt=s.time;facing(s,e);
      yield* glide(s,e,x+e.face*34,e.G-LEDGE,.3,-6);e.gapeTo=.15;
      s.emit('slam',{x:e.x,y:e.G-LEDGE,kind:e.kind,face:e.face});
      e.openUntil=s.time+1.5;action(e,'recover',1.5);yield 1.5;
      yield* sink(s,e,.4);yield .1;
    },
    // ---- three: the nave comes down
    *ruin(s,e){
      e.sealed=true;e.waterTo=0;e.shadeTo=1;e.rage=s.time;e.gapeTo=1;cue(s,e,'roar',e.x,e.y,1);
      for(const c of e.cols)c.hurt=max(c.hurt,.7);
      yield .7;yield* sink(s,e);
      for(let i=0;i<5;i++)serpent.stone(s,e,e.L+150+i*245+(hash(i)-.5)*60,.9+i*.08);
      yield .9;e.sealed=false;
      yield* serpent.fight(s,e);
    },
    stone(s,e,x,tell){
      lane(s,e,clamp(x,e.L+50,e.R-50),104,tell,{kind:'stone',fade:.6,live:.14,end(q,b,h){q.emit('slam',{x:h.x,y:b.G,kind:b.kind,face:1})}});
    },
    *hunt(s,e){
      const plan=['charge','double','quake','charge','spit','gazes','charge','quake'];
      for(;;){
        const next=plan[(e.turn3=(e.turn3??-1)+1)%plan.length];
        if(next==='double')yield* serpent.bite(s,e,.72,true);
        else yield* serpent[next](s,e);
        if(!e.hidden)yield* serpent.sway(s,e,.4);
      }
    },
    *quake(s,e){
      yield* poise(s,e,e.C,e.G-210,.4);
      e.gapeTo=1;action(e,'windup',.7);cue(s,e,'roar',e.x,e.y,.8);s.emit('windup',{...points(e),kind:e.kind,move:'quake',attack:'quake'});
      for(let w=0;w<3;w++){
        serpent.stone(s,e,s.p.x,.95);
        for(let k=0;k<3;k++)serpent.stone(s,e,e.L+80+((hash(e.beat+w*5+k)*.9+k)/3)*1120,.95+k*.06);
        e.beat++;yield .84;
      }
      e.gapeTo=0;action(e,'idle');yield* glide(s,e,e.x,e.G-60,.35);yield .8;
    },
    *gazes(s,e){
      const side=s.p.x<e.C?1:-1;
      yield* serpent.gaze(s,e,side,1.4);
      yield* serpent.gaze(s,e,-side,1.4);
    },
    *charge(s,e){
      if(!e.hidden)yield* sink(s,e);
      const p=s.p,dir=p.x<e.C?-1:1,x0=dir>0?e.L-110:e.R+110,x1=dir>0?e.R+150:e.L-150,speed=1040,tell=1.25;
      e.boil={x:dir>0?e.L+30:e.R-30,at:s.time,until:s.time+tell,big:1.4};cue(s,e,'rumble',e.boil.x,e.G,1);
      s.emit('windup',{...points(e),x:e.boil.x,kind:e.kind,move:'charge',attack:'charge'});
      const lured=q=>e.cols.find(c=>c.standing&&(q.p.x-c.x)*dir>0&&(q.p.x-c.x)*dir<205);
      const h=hazard(s,e,{kind:'charge',tell,live:1.6,fade:.2,dir,x:x0,side:()=>dir,
        boxes:()=>e.hidden?null:[[e.x-58,e.G-84,e.x+58,e.G+20]],
        ans(q,b,o){
          const d=(q.p.x-(b.hidden?x0:b.x))*dir;if(d<-60)return null;
          const t=max(0,-age(q,o)),c=lured(q);
          if(c)return {act:'stay',x:c.x+dir*105,in:.4,safe:true};
          let to=null;for(const k of b.cols)if(k.standing&&(!to||abs(k.x+dir*105-q.p.x)<abs(to.x+dir*105-q.p.x)))to=k;
          if(to&&abs(to.x+dir*105-q.p.x)/400<t+max(0,(to.x-(b.hidden?x0:b.x))*dir)/speed-.12)return {act:'go',x:to.x+dir*105,in:t+.2,text:'Put a pillar in its way'};
          return {act:'jump',in:t+max(0,d-78)/speed,text:'Leap the skull'};
        }});
      yield tell;
      e.hidden=false;e.x=x0;e.y=e.G;e.face=dir;e.gape=e.gapeTo=.5;e.anchorTo=e.ax=x0-dir*60;e.runs=true;action(e,'attack',1.4);
      e.splash={x:x0,at:s.time,big:1.2};cue(s,e,'roar',x0,e.G-60,1);
      while((x1-e.x)*dir>0){
        const old=e.x;e.x+=dir*speed*e.clock;e.anchorTo=e.ax=e.x-dir*420;
        const c=lured(s);
        if(c&&(old-c.x)*dir<=-66&&(e.x-c.x)*dir>-66){
          e.x=c.x-dir*66;h.spent=true;e.runs=false;
          c.standing=false;c.fellAt=s.time;c.dir=-dir;c.ledge.goneUntil=Infinity;
          s.emit('slam',{x:c.x,y:e.G,kind:e.kind,face:dir});cue(s,e,'collapse',c.x,e.G-160,1);
          wound(s,e,11,-dir,0,'cargo');yield 0;
          yield* reel(s,e,2.5,.95);
          return;
        }
        yield 0;
      }
      e.runs=false;e.hidden=true;h.spent=true;e.gapeTo=0;yield .5;
    },
    fall(s,e){
      Object.assign(e,{hidden:false,waterTo:0,stoneAt:s.time,stoneSpan:9,eyeAt:null,runs:false,upward:null});
      s.emit('bossFall',{...points(e),kind:e.kind,power:1,beat:'final',height:160});cue(s,e,'stone',e.x,e.y-50,1);
      e.diedX=clamp(e.x,e.L+160,e.R-160);
      e.finalCoil={x:e.x,y:e.y,anchor:e.ax};
    },
    dying(s,e,dt){
      if(e.shattered)return;
      const t=e.actionTime,q=e.finalCoil;
      const recoil=ease(t/.13)*(1-ease((t-.14)/.39));
      const rise=ease((t-.122)/.89),rear=ease((t-.65)/.72);
      const sag=ease((t-1.23)/.74),give=ease((t-2.014)/.466);
      // A last full extension, a slowly stiffening neck, then the
      // lower coil fails and its weight drives the head into the water.
      e.shadeTo=0;e.gapeTo=t<.21?.17:t<.93?1:.58;
      e.x=mix(q.x,e.diedX,rise)-e.face*(34*recoil+33*rear-26*sag-33*give);
      e.y=mix(q.y,e.G-207,rise)+18*recoil+27*sag+112*give;
      e.anchorTo=mix(q.anchor,e.diedX-136*e.face,rise)-e.face*(29*rear-20*sag-31*give);
      if(e.progress>=.62){
        e.shattered=s.time;s.emit('slam',{x:e.x,y:e.G,kind:e.kind,face:e.face});cue(s,e,'collapse',e.x,e.G-140,1);
      }
    }
  };

  // ==== THE IMMORTAL EMPEROR =================================================
  // A colossus on his throne, the regent who climbs out of it, the naked blade,
  // and at last the echoes of every duel he ever won, as the walls come down.
  const emperor=brains.emperor={
    ownTell:true,big:e=>e.form==='colossus'&&e.hp>0,phases:[.75,.45,.2],deathTime:4.2,linger:4,farewell:4.6,weak:.62,hint,
    posture:window.RainBoss1.posture,
    armor(s,e,amount,dir,source){
      amount=armor(s,e,amount);
      if(amount==null)return null;
      if(e.stance&&source==='blade'){e.provoked=true;s.emit('guard',{...points(e),kind:e.kind,blocked:true,height:e.stats.height});return null}
      return amount;
    },
    opening:e=>e.form==='colossus'||!e.attack?'':e.attack.move==='rush'?'pass':e.form==='regent'?'crown':'',
    wake(s,e){B.setup(s,e)},
    stage(s,e){
      e.intro=true;e.form='colossus';Object.assign(e.stats,{height:112,r:66,speed:205});
      e.core={x:e.C,y:e.G-92};e.rise=0;
      e.hands=[-1,1].map(k=>({k,x:e.C+k*350,y:e.G-120,tx:e.C+k*350,ty:e.G-120,down:false,speed:7}));
      e.x=e.core.x;e.y=e.core.y;
    },
    step(s,e,dt){
      if(!common(s,e,dt))return;
      if(e.form==='colossus'){
        e.push=0;e.vx=0;
        for(const h of e.hands){
          if(!h.busy){h.tx=e.C+h.k*(350+14*sin(s.time*1.1+h.k));h.ty=e.G-126+16*sin(s.time*1.7+h.k*2);h.speed=5}
          const f=1-Math.exp(-dt*h.speed);h.x+=(h.tx-h.x)*f;h.y+=(h.ty-h.y)*f;
        }
        const f=e.focus;
        e.x=f?f.x:e.core.x;e.y=f?f.y:e.core.y;
        e.stats.height=f?136:112;
      }else footing(s,e,dt);
    },
    struck(s,e,source,{broken,precise}){
      if(e.sealed)return;
      if(e.stance){e.stance=null;interrupt(s,e,reel(s,e,1.5));return}
      if(e.form!=='colossus'&&(broken||precise)&&s.time>e.openUntil&&s.time-(e.brokeAt??-9)>4.5){
        e.brokeAt=s.time;interrupt(s,e,reel(s,e,1.1));
      }
    },
    phase(s,e,n){
      e.haz.length=0;e.ghosts.length=0;e.attack=null;e.focus=null;e.stance=null;e.coreAt=null;s.shots.length=0;e.openUntil=-1;
      heart(s,e,s.p.x<e.C?e.R-110:e.L+110);
      begin(e,(n===2?emperor.uncrown:n===3?emperor.disrobe:emperor.breachWalls)(s,e));
    },
    *fight(s,e){
      if(e.intro){
        e.intro=false;cue(s,e,'rumble',e.C,e.G,1);
        const show=entrance(s,e,3.1);
        while(!show.next().done){e.rise=ease(e.staging*1.25);if(e.staging>.55&&!e.roared){e.roared=true;cue(s,e,'horn',e.C,e.G-300,1)}yield 0}
        e.rise=1;
      }
      const plan={
        colossus:['smash','blades','smash','sweep','roar'],
        regent:['cleave','disc','edict','rush','pair'],
        blade:['unsheathe','string','stance','rush2','feint','unsheathe'],
        echoes:['pincer','string','procession','edict','stance','procession']
      }[e.form];
      for(;;){
        let next=plan[(e.turn=(e.turn??-1)+1)%plan.length];
        const near=abs(s.p.x-e.x)<210;
        if(!near&&(next==='string'||next==='pair'||next==='feint'))next=e.form==='regent'?'rush':'rush2';
        yield* emperor[next](s,e);
        if(e.form==='colossus')yield .4;
        else yield* stalk(s,e,e.form==='regent'?.55:.4,185);
      }
    },
    // ---- the colossus
    *smash(s,e){
      const p=s.p,h=e.hands[p.x<e.C?0:1];h.busy=true;h.speed=9;e.beat++;
      s.emit('windup',{x:h.x,y:h.y,face:1,kind:e.kind,move:'smash',attack:'smash'});cue(s,e,'gear',h.x,h.y,.7);
      let caught=false,x=p.x;
      hazard(s,e,{kind:'fist',tell:1.02,live:.12,fade:.3,x,w:176,parry:true,
        step(q,b,o){if(-age(q,o)>.36){x=clamp(q.p.x,b.L+95,b.R-95);h.tx=x;h.ty=b.G-330}else if(-age(q,o)>.1)h.ty=b.G-372;o.x=x},
        side:q=>unit(q.p.x-x),boxes:()=>[[x-80,e.G-190,x+80,e.G+20]],
        ans:(q,b,o)=>abs(q.p.x-x)>100?null:{act:'parry',in:-age(q,o),text:'Parry the fist, or dash clear'},
        parried(){caught=true}
      });
      yield .94;h.speed=70;h.tx=x;h.ty=e.G;yield .08;h.x=x;h.y=e.G;h.down=true;
      yield .02;
      e.focus=h;e.x=h.x;e.y=h.y;s.emit('slam',{x,y:e.G,kind:e.kind,face:1,power:.8});
      if(caught){
        h.crack=(h.crack||0)+1;
        e.openUntil=s.time+2.4;s.emit('bossOpen',{x,y:e.G,face:1,kind:e.kind,power:.8,height:130,span:2.4});
        wound(s,e,8,1,0,'parry');yield 2.4;
      }else{
        for(const d of [0,PI])shot(s,x+(d?-60:60),e.G-24,d,390,false,e,1,'wave');
        e.openUntil=s.time+1.5;yield 1.5;
      }
      e.focus=null;h.down=false;h.busy=false;yield .25;
    },
    *sweep(s,e){
      const p=s.p,dir=p.x<e.C?1:-1,h=e.hands[dir>0?1:0],run=1.05;h.busy=true;h.speed=8;
      const x0=dir>0?e.R-50:e.L+50,x1=dir>0?e.L-150:e.R+150;h.tx=x0;h.ty=e.G-30;h.flat=1;
      s.emit('windup',{x:h.x,y:h.y,face:-dir,kind:e.kind,move:'sweep',attack:'sweep'});cue(s,e,'gear',h.x,h.y,.7);
      hazard(s,e,{kind:'sweep',tell:1,live:run,fade:.2,x:x0,dir:-dir,side:()=>-dir,
        start(q,b){cue(q,b,'whoosh',x0,b.G-60,1)},
        step(q,b,o){const t=age(q,o);if(t>=0){o.x=mix(x0,x1,clamp(t/run,0,1));h.x=h.tx=o.x;h.y=h.ty=b.G}},
        boxes:(q,o)=>[[o.x-66,e.G-86,o.x+66,e.G+20]],
        ans(q,b,o){const d=(o.x-q.p.x)*dir;if(d<-90)return null;
          return {act:'jump',in:max(0,-age(q,o))+max(0,d-88)/(1380/run),text:'Leap the hand'}}
      });
      yield 1+run;h.flat=0;h.busy=false;h.y=e.G-100;yield .5;
    },
    // The halo lets go of its blades in order. Two neighbours are missing.
    swords(s,e,skip,from,step,tell=.92){
      const n=11,w=e.surface.w/n;
      for(let j=0;j<n;j++){
        const i=from>0?j:n-1-j;
        if(i===skip||i===skip+1)continue;
        lane(s,e,e.L+w*(i+.5),w,tell+j*step,{kind:'sword',fade:.95,i,parry:true,parried(q,b,h){h.back=q.time;wound(q,b,3,1,0,'parry')}});
      }
    },
    *blades(s,e){
      e.haloAt=s.time;s.emit('windup',{x:e.C,y:e.G-330,face:1,kind:e.kind,move:'edict',attack:'edict'});cue(s,e,'steel',e.C,e.G-360,.9);
      const w=e.surface.w/11;
      for(let k=0;k<2;k++){
        const here=floor((s.p.x-e.L)/w);
        emperor.swords(s,e,clamp(here+(hash(e.beat++)>.5?2:-3),0,9),k%2?-1:1,.045,1);
        yield 1.75;
      }
      yield .5;
    },
    // The mask shouts and the ribs part. The heart is the richest target.
    *roar(s,e){
      e.coreAt=s.time;s.emit('windup',{x:e.C,y:e.G-250,face:1,kind:e.kind,move:'roar',attack:'roar'});cue(s,e,'charge',e.C,e.G-250,.8);
      yield .7;e.openUntil=s.time+2.8;cue(s,e,'horn',e.C,e.G-250,1);
      s.emit('bossOpen',{x:e.C,y:e.G-120,face:1,kind:e.kind,power:.5,height:110,span:2.8});
      for(let k=0;k<3;k++){
        const aim=atan2(s.p.y-64-(e.G-322),s.p.x-e.C);
        for(let i=-2;i<=2;i++)shot(s,e.C,e.G-322,aim+i*.27+(k%2?.13:0),345,false,e);
        s.emit('fire',{x:e.C,y:e.G-322,kind:e.kind,face:1});yield .85;
      }
      yield .5;e.coreAt=null;
    },
    // ---- the regent
    *uncrown(s,e){
      e.sealed=true;e.collapse=s.time;e.shadeTo=.35;cue(s,e,'collapse',e.C,e.G-260,1);
      for(let i=0;i<5;i++)lane(s,e,e.L+140+i*250+(hash(i+3)-.5)*70,104,1+i*.12,{kind:'debris',fade:.5,seed:i,end(q,b,h){q.emit('slam',{x:h.x,y:b.G,kind:b.kind,face:1})}});
      yield 1.9;
      e.form='regent';Object.assign(e.stats,{height:213,r:47,speed:210});e.turn=-1;
      e.x=e.C;e.y=e.G-470;facing(s,e);e.flight=1;e.move='slam';action(e,'windup',.4);
      for(let t=0;t<.4;){t+=e.clock;const u=min(1,t/.4);e.y=mix(e.G-470,e.G,u*u);yield 0}
      e.y=e.G;e.flight=0;s.emit('slam',{x:e.x,y:e.G,kind:e.kind,face:e.face,power:.9});action(e,'recover',.7);yield .7;
      e.sealed=false;yield* emperor.fight(s,e);
    },
    waves(s,e,x,echo=null){
      s.emit('slam',{x,y:e.G,kind:e.kind,face:e.face});
      for(const d of [0,PI]){
        shot(s,x,e.G-24,d,385,false,e,1,'wave');
        s.shots[s.shots.length-1].echo=echo;
      }
    },
    *cleave(s,e){
      yield* stalk(s,e,.3,140);
      const r=yield* blow(s,e,{name:'cleave',move:'slam',tell:.82,dur:.46,from:.27,to:.42,reach:172,high:120,text:'Parry the overhead'});
      // Both halves of this strike share a guard. A distant parry can
      // earn the token but cannot recall an echo already in flight.
      const x=e.x+e.face*98,echo={x,y:e.G-24,face:e.face,at:s.time+.6};
      if(r==='parried'){K.parryWave(s,e,echo);yield* reel(s,e,1.5,.75);return}
      emperor.waves(s,e,x,echo);
      yield* recover(s,e,.6);
      if(!echo.guarded)emperor.waves(s,e,x);
      yield* recover(s,e,.8);
    },
    *disc(s,e){
      facing(s,e);e.beat++;
      for(const [tell,rest] of [[.7,.34],[.5,.4]]){
        facing(s,e);e.move='volley';e.aim=e.face>0?0:PI;action(e,'windup',tell);
        s.emit('windup',{...points(e),kind:e.kind,move:'disc',attack:'disc'});
        Object.assign(twin(s,e,true,tell+.02),{disc:true,live:2});yield tell;
        e.stats.duration=rest;action(e,'attack',rest);cue(s,e,'whoosh',e.x,e.y-110,.8);e.unarmed=s.time+2.1;yield rest;
      }
      action(e,'idle');yield* stalk(s,e,1.7,260,150);e.unarmed=0;
      yield* recover(s,e,.45);
    },
    *edict(s,e){
      facing(s,e);e.move='volley';e.aim=-PI/2;action(e,'windup',.8);e.haloAt=s.time;
      s.emit('windup',{...points(e),kind:e.kind,move:'edict',attack:'edict'});cue(s,e,'steel',e.x,e.y-160,.8);
      const w=e.surface.w/11,here=floor((s.p.x-e.L)/w);
      emperor.swords(s,e,clamp(here+(hash(e.beat++)>.5?1:-2),0,9),s.p.x<e.x?1:-1,.05,1);
      yield .8;e.stats.duration=.4;action(e,'attack',.4);yield .5;
      yield* recover(s,e,1.05);
    },
    *rush(s,e){
      facing(s,e);
      const room=(e.face>0?e.R-e.x:e.x-e.L)-70,d=abs(s.p.x-e.x);
      const r=yield* blow(s,e,{name:'rush',move:'rush',tell:.78,dur:.56,from:.12,to:.86,reach:122,high:126,travel:clamp(d+210,140,max(140,room)),text:'Parry, or dash through'});
      if(r==='parried')yield* reel(s,e,1.6,.75);
      else yield* recover(s,e,r==='evaded'?1.2:.85);
    },
    *pair(s,e){
      let r=yield* blow(s,e,{name:'pair',tell:.6,dur:.36,reach:176,high:110,travel:50});
      if(r==='parried')yield* hold(s,e,.2,false);
      r=yield* blow(s,e,{name:'pair',tell:.44,dur:.36,reach:176,high:110,travel:60});
      if(r==='parried')yield* reel(s,e,1.5,.75);else yield* recover(s,e,.95);
    },
    // ---- the naked blade
    *disrobe(s,e){
      e.sealed=true;e.shadeTo=.7;facing(s,e);
      action(e,'stunned',1.1);yield .9;e.shed=s.time;cue(s,e,'steel',e.x,e.y-120,1);
      const h0=e.stats.height,r0=e.stats.r;
      for(let t=0;t<.5;){t+=e.clock;const u=ease(t/.5);e.stats.height=mix(h0,171,u);e.stats.r=mix(r0,33,u);yield 0}
      e.form='blade';e.turn=-1;Object.assign(e.stats,{height:171,r:33,speed:290});action(e,'idle');
      yield* glide(s,e,s.p.x+unit(e.x-s.p.x)*330,e.G,.3);
      e.sealed=false;yield* emperor.fight(s,e);
    },
    // One crossing. The flash on the guard is the whole warning.
    *slice(s,e,tell,past=190){
      facing(s,e);
      const x0=e.x,x1=clamp(s.p.x+e.face*past,e.L+70,e.R-70);
      let caught=false;e.move='rush';e.attackNumber=(e.attackNumber||0)+1;
      action(e,'windup',tell);s.emit('windup',{...points(e),kind:e.kind,move:'iai',attack:'draw'});e.glint=s.time+tell-.24;
      crossing(s,e,x0,x1,tell,{dur:.15,more:{parried(q,b){caught=true;wound(q,b,4,-b.face,240,'parry')}}});
      yield tell;e.stats.duration=.3;action(e,'attack',.3);s.emit('swipe',{...points(e),kind:e.kind});
      for(let t=0;t<.15;){t+=e.clock;e.x=mix(x0,x1,min(1,t/.15));yield 0}
      e.x=x1;yield .05;
      return caught;
    },
    *unsheathe(s,e){
      if(abs(s.p.x-e.x)<260)yield* glide(s,e,clamp(s.p.x-unit(s.p.x-e.x)*330,e.L+80,e.R-80),e.G,.26);
      if(yield* emperor.slice(s,e,.78)){yield* reel(s,e,1.5,.75);return}
      yield .12;
      if(yield* emperor.slice(s,e,.56)){yield* reel(s,e,1.5,.75);return}
      yield* recover(s,e,.95);
    },
    *string(s,e){
      for(const tell of [.44,.27,.27]){
        const r=yield* blow(s,e,{name:'string',tell,dur:.25,reach:146,high:100,travel:52});
        if(r==='parried')yield* hold(s,e,.12,false);
      }
      e.glint=s.time+.42;
      const r=yield* blow(s,e,{name:'thrust',move:'rush',tell:.62,dur:.32,from:.12,to:.8,reach:104,high:92,travel:210,text:'Wait for the glint, then parry'});
      if(r==='parried')yield* reel(s,e,1.8,.8);else yield* recover(s,e,.9);
    },
    *rush2(s,e){
      facing(s,e);const d=abs(s.p.x-e.x),room=(e.face>0?e.R-e.x:e.x-e.L)-60;
      const r=yield* blow(s,e,{name:'rush',move:'rush',tell:.5,dur:.4,from:.12,to:.86,reach:104,high:104,travel:clamp(d+170,120,max(120,room)),text:'Parry, or dash through'});
      if(r==='parried')yield* reel(s,e,1.3);else yield* recover(s,e,r==='evaded'?1:.6);
    },
    // The arm falls, thinks better of it, and falls again.
    *feint(s,e){
      facing(s,e);e.move='slash';action(e,'windup',.62);s.emit('windup',{...points(e),kind:e.kind,move:'slash',attack:'feint'});
      yield .4;action(e,'idle');cue(s,e,'cloth');yield* stalk(s,e,.34,130,330);
      const r=yield* blow(s,e,{name:'feint',tell:.36,dur:.25,reach:158,high:100,travel:80,text:'He feinted: now parry'});
      if(r==='parried')yield* reel(s,e,1.5,.75);else yield* recover(s,e,.75);
    },
    // Blade reversed, eyes shut. Steel wakes him; an arrow does not ask.
    *stance(s,e){
      facing(s,e);yield* glide(s,e,clamp(s.p.x-e.face*250,e.L+80,e.R-80),e.G,.28);
      facing(s,e);e.stance={at:s.time,until:s.time+2.1};e.provoked=false;action(e,'idle');
      s.emit('windup',{...points(e),kind:e.kind,move:'stance',attack:'stance'});cue(s,e,'charge',e.x,e.y-100,.5);
      hazard(s,e,{kind:'stance',tell:2.1,live:0,fade:0,boxes:()=>null,ans:()=>({act:'bow',in:.5,text:'Do not strike: shoot'})});
      for(let t=0;t<2.1&&!e.provoked;t+=e.clock)yield 0;
      e.stance=null;e.haz=e.haz.filter(h=>h.kind!=='stance');
      let caught;
      if(e.provoked){
        e.blink=s.time;yield* glide(s,e,clamp(s.p.x-s.p.face*170,e.L+70,e.R-70),e.G,.14);
        caught=yield* emperor.slice(s,e,.42);
      }else caught=yield* emperor.slice(s,e,.6);
      if(caught)yield* reel(s,e,1.4);else yield* recover(s,e,.65);
    },
    // ---- the echoes
    *breachWalls(s,e){
      e.sealed=true;e.shadeTo=1;e.wallsAt=s.time;cue(s,e,'collapse',e.C,e.G-200,1);facing(s,e);
      action(e,'windup',2);e.move='volley';e.aim=-PI/2;
      for(let i=0;i<6;i++)lane(s,e,e.L+110+i*212+(hash(i+9)-.5)*60,108,.95+i*.13,{kind:'debris',fade:.5,seed:i+5,end(q,b,h){q.emit('slam',{x:h.x,y:b.G,kind:b.kind,face:1})}});
      yield 1.1;cue(s,e,'horn',e.x,e.y-100,1);yield .9;
      e.form='echoes';e.turn=-1;action(e,'idle');e.sealed=false;
      yield* emperor.fight(s,e);
    },
    ghostCut(s,e,x0,x1,tell){
      const g={x:x0,y:e.G,face:unit(x1-x0),at:s.time,x0,x1,tell};e.ghosts.push(g);
      crossing(s,e,x0,x1,tell,{dur:.17,more:{ghost:g,
        step(q,b,h){const t=age(q,h);g.x=mix(x0,x1,clamp(t/.17,0,1));g.u=t},
        end(q){g.ended=q.time}}});
    },
    // He draws from one side while his shadow finishes from the other.
    *pincer(s,e){
      const side=s.p.x<e.C?1:-1,far=side>0?e.R-80:e.L+80,near=side>0?e.L+80:e.R-80;
      yield* glide(s,e,far,e.G,.3);e.ghosts.length=0;
      emperor.ghostCut(s,e,near,far,1.36);
      const hit=yield* emperor.slice(s,e,.78,900);
      yield .6;
      if(hit&&s.time-s.p.counterAt<.7)yield* reel(s,e,1.7,.8);else yield* recover(s,e,.85);
      e.ghosts.length=0;
    },
    // Four remembered victories cross in time, then the man himself.
    *procession(s,e){
      const side=s.p.x<e.C?1:-1;
      yield* glide(s,e,side>0?e.R-80:e.L+80,e.G,.3);facing(s,e);e.ghosts.length=0;
      action(e,'windup',3.3);e.move='volley';e.aim=-PI/2;s.emit('windup',{...points(e),kind:e.kind,move:'echoes',attack:'echoes'});cue(s,e,'horn',e.x,e.y-120,.6);
      [.95,1.55,2.15,2.75].forEach((t,i)=>{const d=i%2?1:-1;emperor.ghostCut(s,e,d>0?e.L+60:e.R-60,d>0?e.R-60:e.L+60,t)});
      yield 2.95;
      if(yield* emperor.slice(s,e,.7,900))yield* reel(s,e,2.3,.9);else yield* recover(s,e,1.1);
      e.ghosts.length=0;
    },
    fall(s,e){
      e.shadeTo=0;e.dawn=s.time;e.flight=0;
      s.emit('bossFall',{...points(e),kind:e.kind,power:1,beat:'final',height:e.stats.height});cue(s,e,'steel',e.x,e.y-100,1);
    },
    dying(s,e,dt){
      e.y=min(e.G,e.y+900*dt);
      if(s.time-e.fell>=1.92&&!e.groundedAt){
        e.groundedAt=s.time;
        s.emit('bossImpact',{x:e.x+71*e.face,y:e.G,face:e.face,kind:e.kind,what:'fallen',power:.61});
      }
    }
  };
})();
/* ---- stagecraft: everything below only draws ---- */
(() => {
  'use strict';
  if(typeof document==='undefined')return;
  const brains=window.RainBoss,B=brains.stage2,{age,mix,ease,hash}=B;
  const {abs,min,max,sin,cos,atan2,PI,hypot,floor}=Math,TAU=PI*2;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x)),out=u=>1-(1-clamp(u))**3;
  const calm=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const src=document.currentScript.src,INK='#0a0d1c';
  const glow=(c,x,y,r,tint,a=1)=>{const o=c.globalAlpha;c.globalAlpha=o*a;window.RainCity.glow(c,x,y,r,tint);c.globalAlpha=o};
  function path(c,v,fill,stroke,w=1,open){
    c.beginPath();c.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
    if(!open)c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
  }
  const line=(c,x,y,u,v,ink,w=1)=>{c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=ink;c.lineWidth=w;c.stroke()};
  const svg=(c,d,fill,stroke,w=1)=>{const p=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(p)}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}};
  const grad=(c,x0,y0,x1,y1,cols)=>{const g=c.createLinearGradient(x0,y0,x1,y1);cols.forEach((k,i)=>g.addColorStop(i/(cols.length-1),k));return g};
  // Heavy pictures are painted once, twice their stage size, then copied.
  const sheets=new Map();
  function bake(key,w,h,ox,oy,paint,scale=2){
    let b=sheets.get(key);
    if(!b){
      const cv=document.createElement('canvas');cv.width=Math.ceil(w*scale);cv.height=Math.ceil(h*scale);
      const c=cv.getContext('2d',window.RainPaintOptions);c.scale(scale,scale);c.translate(ox,oy);c.lineJoin='round';c.lineCap='round';
      paint(c);b={cv,w,h,ox,oy};sheets.set(key,b);
    }
    return b;
  }
  const put=(c,b,x=0,y=0)=>c.drawImage(b.cv,x-b.ox,y-b.oy,b.w,b.h);
  function at(c,x,y,a,sx,sy,f){c.save();c.translate(x,y);if(a)c.rotate(a);c.scale(sx,sy);f(c);c.restore()}
  // Real painted stone, tile and iron are worked into every large plate.
  const pics={};
  function pic(name){
    let p=pics[name];
    if(!p){
      p=pics[name]=new Image();
      p.src=window.RainTextures?.[name+'.webp']||new URL('art/'+name+'.webp',src).href;
      p.decode().then(()=>{p.painted=true},()=>{p.painted=null;p.missing=true});
    }
    return p.painted?p:null;
  }
  const settled=name=>!!pic(name)||!!pics[name].missing;
  // Work a texture into the shape just painted. Only ever used while baking.
  function weave(c,d,name,size,alpha,mode='overlay',x=0,y=0){
    const im=pic(name);if(!im)return;
    const p=c.createPattern(im,'repeat'),k=size/im.width;p.setTransform(new DOMMatrix([k,0,0,k,x,y]));
    c.save();if(d)c.clip(typeof d==='string'?new Path2D(d):d);c.globalCompositeOperation=mode;c.globalAlpha=alpha;c.fillStyle=p;c.fillRect(-1200,-1200,2400,2400);c.restore();
  }
  // Night on a finished sheet: cold sky on one edge, fire on the other.
  function night(c,x0,y0,x1,y1,cold,warm,foot){
    c.save();c.globalCompositeOperation='source-atop';
    c.fillStyle=grad(c,x0,0,x1,0,[cold,'#0a0d1c00','#0a0d1c00',warm]);c.fillRect(x0,y0,x1-x0,y1-y0);
    if(foot){c.fillStyle=grad(c,0,y0,0,y1,['#0a0d1c00','#0a0d1c00',foot]);c.fillRect(x0,y0,x1-x0,y1-y0)}c.restore();
  }
  // Stone speckle: fine chips so large plates never read as flat fills.
  function grain(c,x,y,w,h,n,dark,light){
    for(let i=0;i<n;i++){
      const a=x+hash(i*3.1+w)*w,b=y+hash(i*7.7+h)*h,l=2+hash(i*1.3)*7;
      line(c,a,b,a+l,b+(hash(i*5.1)-.5)*4,i%3?dark:light,.7+hash(i)*.9);
    }
  }
  function veil(c,e,wx,top,bottom,a){
    if(a<.01)return;
    const b=bake('veil'+top+bottom,4,256,0,0,g=>{g.fillStyle=grad(g,0,0,0,256,[top,top,bottom,bottom]);g.fillRect(0,0,4,256)},1);
    c.globalAlpha=a;c.drawImage(b.cv,wx-80,e.G-760,1440,1200);c.globalAlpha=1;
  }

  // ---- shared warnings on the deck -------------------------------------------
  const shaft=ink=>bake('shaft'+ink,64,256,0,0,c=>{
    const g=grad(c,0,0,0,256,[ink+'00',ink+'18',ink+'8c']);c.fillStyle=g;c.fillRect(0,0,64,256);
    c.fillStyle=grad(c,0,0,64,0,[ink+'70',ink+'00',ink+'00',ink+'70']);c.fillRect(0,0,64,256);
  },1);
  function lane(c,h,t,G,ink,pale){
    const u=clamp(1+t/h.tell),w=h.w-12,x=h.x;
    if(t<0){
      c.save();c.globalCompositeOperation='lighter';
      c.globalAlpha=.16+.42*u*u;c.drawImage(shaft(ink).cv,x-w/2,G-330,w,334);c.restore();
      c.globalAlpha=.5+.5*u;
      line(c,x-w/2,G-2,x+w/2,G-2,INK,6);line(c,x-w/2*u,G-2,x+w/2*u,G-2,ink,3);
      for(const d of [-1,1]){path(c,[x+d*w/2,G-20,x+d*w/2,G-2,x+d*(w/2-13),G-2],null,INK,5,true);path(c,[x+d*w/2,G-20,x+d*w/2,G-2,x+d*(w/2-13),G-2],null,pale,2,true)}
      const y=G-60+24*u;path(c,[x-10,y-9,x,y,x+10,y-9],null,pale,2.6,true);path(c,[x-7,y-20,x,y-13,x+7,y-20],null,ink,2,true);
      c.globalAlpha=1;
    }
  }
  function crossing(c,s,e,h,ink,pale){
    const t=age(s,h),G=e.G,{x0,x1,dir}=h,span=x1-x0,y=G-62;
    if(t<0){
      // Each echo has its own approach. Do not add four warnings on
      // top of the same floor while the first one is still on the way.
      const u=clamp(1+t/min(h.tell,h.ghost?.73:1)),k=ease(1+t/.24);
      if(!u)return;
      const f=ease(u*1.4),end=x0+span*f;
      if(abs(end-x0)<2)return;
      const rose=e.kind==='cranequeen',bow=(rose?-1:1)*(12+6*(1-u));
      const ribbon=[x0,y-16];
      for(let i=1;i<=18;i++){
        const v=i/18;
        ribbon.push(mix(x0,end,v),y-16*(1-v)+bow*sin(PI*v)-6*sin(2*PI*v));
      }
      c.save();c.globalAlpha=(.38+.48*u)*ease(u*5);
      window.RainFeel?.beamPath(c,ribbon,ink,u,s.time,1.25+.36*k);
      c.globalAlpha=.22+.25*u;
      window.RainFeel?.beam(c,x0,G-4,end,G-4,ink,u,s.time,.62,true);
      c.globalCompositeOperation='lighter';
      const count=max(2,Math.round(abs(span)/125));
      for(let i=0;i<count;i++){
        const v=(i+((s.time*2.2)%1))/count,x=x0+span*v;if(v>=f)break;
        const w=v/f,z=y-16*(1-w)+bow*sin(PI*w)-6*sin(2*PI*w);
        c.globalAlpha=(.44+.51*u)*sin(PI*v)*ease((f-v)*16);
        path(c,[x-dir*15,z-9,x,z,x-dir*15,z+9],null,pale,2.4,true);
      }
      c.restore();
    }else{
      // Keep the wet edge on the swordsman. Only the last two-fifths
      // of the dash are live. The drying pigment contracts into the hilt.
      const dur=h.live-.03,u=clamp(t/dur),l=clamp((t-dur)/.183);
      const f=1-ease(l),runner=h.ghost||e;
      const end=runner.x+dir*22;
      const tail=min(abs(runner.x-x0),abs(span)*.4)*f;
      if(f<=0||tail<2)return;
      c.save();c.translate(end,y-23-11*sin(u*PI));c.scale(dir,1);
      c.globalCompositeOperation='lighter';
      const echo=h.ghost,rose=e.kind==='cranequeen';
      const bow=(rose?-1:1)*(7+16*u),tip=14*sin(u*PI+.35),wash=echo?.77:.92;
      const stroke=(color,power,width,lift,length)=>{
        const dx=tail*length;
        c.globalAlpha=f*power*wash;c.fillStyle=color;
        c.beginPath();c.moveTo(-dx,tip+lift);
        c.bezierCurveTo(-dx*.65,bow+lift-width*.44,-dx*.29,9-width,0,0);
        c.bezierCurveTo(-dx*.34,9+width,-dx*.6,bow+lift+width*.62,-dx,tip+lift);c.fill();
      };
      stroke(ink,.23,41,3,1.14);stroke(ink,.63,19,1,1);
      stroke(pale,.76,6,-1,.92);stroke('#fff7da',.91,2,1,.87);
      stroke(ink,.51,4,19,.71);stroke(pale,.48,1.4,-16,.89);
      c.globalAlpha=.78*f;glow(c,0,0,84,ink);
      if(!calm)for(let i=0;i<8;i++){
        const v=(hash(i+17)+t*1.9)%1,x=-v*tail,z=sin(v*PI);
        const dy=tip*v+(hash(i+87)-.5)*74*z;
        c.globalAlpha=.88*f*z;line(c,x,dy,x-(7+hash(i)*23)*z,dy+3*sin(i),i%2?ink:pale,1.1+z);
      }
      c.restore();
    }
  }
  function glint(c,x,y,r,a,ink='#ffffff'){
    if(a<=0)return;c.save();c.translate(x,y);c.globalCompositeOperation='lighter';c.globalAlpha=a;glow(c,0,0,r*1.5,ink,.8);
    for(const [q,l] of [[0,r*1.9],[PI/2,r*.9],[PI/4,r*.5],[-PI/4,r*.5]]){c.save();c.rotate(q);path(c,[-l,0,0,-2.4,l,0,0,2.4],'#ffffff');c.restore()}
    c.restore();
  }


  // Openings carry a slow broken ring: hit me now, for this long.
  function openRing(c,s,e){
    const left=e.openUntil-s.time;if(left<=0||e.hp<=0||e.hidden)return;
    const r=e.stats.height*.42+16,y=e.y-e.stats.height*.52,a=min(1,left*4)*.85;
    c.save();c.globalCompositeOperation='lighter';c.translate(e.x,y);c.globalAlpha=a*.5;glow(c,0,0,r*1.25,'#ffd67a55');
    c.globalAlpha=a;c.rotate(s.time*.9);c.strokeStyle='#ffdf94';c.lineWidth=2.4;
    for(let i=0;i<4;i++){c.beginPath();c.arc(0,0,r,i*PI/2+.18,i*PI/2+.18+(PI/2-.36)*min(1,left/1.2));c.stroke()}
    c.restore();
  }

  // ==== CRIMSON CRANE ==========================================================
  const plume=()=>bake('plume',190,44,184,24,c=>{
    const g=grad(c,-180,0,4,0,['#2a0a1c','#7d0d2b','#e2314f','#ff8a7c','#fff0d8','#d63a55']);
    svg(c,'M4 0C-24 -20 -96 -24 -180 -8L-150 -4L-166 2L-132 2L-146 10L-108 6C-66 14 -20 10 4 0Z',g,INK,2.2);
    svg(c,'M-8 -2C-50 -16 -110 -16 -160 -8L-118 -7L-60 -5Z','#fff1cfb0');
    svg(c,'M-172 -7L-90 -4L2 0',null,'#ffce8a',1.6);
    for(let i=0;i<13;i++)line(c,-22-i*10,-3,-34-i*10,-12-hash(i)*3,'#6d0a2699',1.1);
    for(let i=0;i<10;i++)line(c,-24-i*10,1,-38-i*10,7,'#3b0a2099',1.1);
    svg(c,'M-180 -8L-154 -10L-150 -4Z','#0d1124');
  });
  const dark=()=>bake('plumeB',160,40,154,20,c=>{
    svg(c,'M4 0C-24 -16 -84 -19 -150 -6L-120 -2L-130 5L-92 4C-54 11 -18 8 4 0Z',grad(c,-150,0,4,0,['#060a18','#16203f','#3d2145','#8f1f3c']),INK,2);
    svg(c,'M-146 -6L-72 -4L2 0',null,'#ff7d8a',1.4);for(let i=0;i<10;i++)line(c,-22-i*11,-3,-33-i*11,-10,'#e9546b66',1);
  });
  const feathers=red=>painted('wing')?quill(red):red?plume():dark();
  function wings(c,open,flap,k=1){
    if(painted('wing')){
      // Two great wings of four leaves each. Shut they are one blade along the
      // back; before a blow they open like a fan.
      const o=clamp(open),n=o>.06?3:0;
      for(const back of [1,0]){
        c.save();c.translate(back?6:-8,-116);c.globalAlpha*=k;
        const base=mix(-1.0,-.30,o)+(back?.16+.30*o:0)+flap*(back?.7:1);
        // Ease the three outer leaves in and out of the folded blade.
        for(let i=n;i>=0;i--){c.save();if(i)c.globalAlpha*=ease((o-.06)/.10);c.rotate(base+i*.36*o);const l=mix(.62,1,o)*(1-.07*abs(i-1.4))*(back?.94:1);c.scale(l,l*mix(.66,1,o)*(1-.18*abs(flap)));put(c,wingArt(back));c.restore()}
        c.restore();
      }
      return;
    }
    // Two banks of blades on a brass shoulder: spread is the whole gesture.
    for(const [back,rot,shade] of [[true,.34,.72],[false,0,1]]){
      c.save();c.translate(-10,-112);c.globalAlpha*=shade*k;
      const lift=mix(.95,-.62,open)+flap*(back?.7:1)+rot;
      for(let i=8;i>=0;i--){
        const v=i/8,a=lift+v*mix(.16,1.28,open)-.1*v*flap,l=mix(.62,1.14,sin(PI*(.28+.62*v)))*mix(.7,1,open);
        c.save();c.rotate(a);c.scale(l,mix(.7,1.02,open));put(c,(i+(back?1:0))%3===1?dark():plume());c.restore();
      }
      c.restore();
    }
    path(c,[-16,-122,-2,-126,6,-114,-2,-102,-15,-105],'#a5642c',INK,2);path(c,[-11,-118,-2,-121,1,-114,-6,-108],'#ffdc92');
  }
  const poses=new WeakMap();
  function stand(e,over){let p=poses.get(e);if(!p){p=Object.create(e);poses.set(e,p)}for(const k of Object.keys(p))delete p[k];return Object.assign(p,over)}
  function drawCrane(c,e,t,clock,wingPass=false){
    const dying=e.action==='dead',fly=e.flight||0;
    // The outer quills rise beyond the 360 px reflection surface.
    // In the arena they unfold on the roof layer behind the fighter.
    // Isolated previews still paint the complete figure in one pass.
    if(wingPass||!e.stage){
      const k=e.stats.height/169,spread=e.wingAt??0;
      c.save();c.scale(e.face*k,k);
      if(dying&&e.actionTime<1.24){
        const v=e.actionTime,z=window.RainBoss1.yoke(e,v),open=ease(v/.29)*(1-ease((v-.31)/.58));
        c.beginPath();c.rect(-540,-540,1080,541);c.clip();
        c.translate(z.x/k-12,z.y/k+12);
        c.rotate(.74*z.angle-.216*open);c.translate(9,114);
        c.globalAlpha*=1-ease((v-.39)/.85);
        wings(c,mix(spread,1,open),.26*open-.49*ease((v-.28)/.38));
      }else if(!dying)wings(c,spread,fly?.34*sin(t*9.5):.05*sin(t*2.1));
      c.restore();
      if(wingPass)return;
    }
    if(dying){
      const phase=e.progress;
      try{e.progress=window.RainBoss1.fallPhase(e,e.actionTime);window.RainFoes.draw(c,e,t,clock)}
      finally{e.progress=phase}
    }else if(fly&&e.action==='run')window.RainFoes.draw(c,stand(e,{action:'attack',move:'rush',progress:.42,duration:.4,actionTime:.17}),t,clock);
    else window.RainFoes.draw(c,e,t,clock);
    if(e.glint>t&&e.glint-t<.24)glint(c,e.face*44,-92,40,sin(PI*(1-(e.glint-t)/.24)));
    if(e.ghosts?.length){glow(c,e.face*16,-138,26,'#ff2b2bcc');glow(c,0,-70,90,'#ff1f3c55')}
  }
  const saber=()=>bake('saber',150,60,20,30,c=>{
    const g=grad(c,0,-10,0,12,['#f8ffff','#9fd6e8','#2c5f7e','#0f2743']);
    svg(c,'M0 -4C40 -16 90 -22 124 -14C94 -10 46 -2 0 7Z',g,INK,2.2);svg(c,'M4 -3C44 -14 86 -18 116 -14C84 -11 44 -5 4 1Z','#ffffffcc');
    path(c,[-16,-5,2,-8,3,9,-15,6],'#641430',INK,1.6);path(c,[0,-12,6,-11,6,12,0,13],'#f3b45c',INK,1.6);
    for(let i=0;i<4;i++)line(c,-14+i*4,-4,-12+i*4,5,'#ffcf85',1.2);path(c,[-20,-3,-14,-6,-14,7,-20,4],'#f3b45c',INK,1.3);
  });
  const minaret=()=>bake('minaret',230,1000,115,620,c=>{
    // Feet at y=0 are the gallery floor. The shaft continues below the roof.
    const stone=grad(c,-34,0,34,0,['#1a2036','#5d5a66','#c9a979','#e9cf9c','#8d6f56','#262339']);
    const body=(w,y0,y1)=>{path(c,[-w,y0,w,y0,w,y1,-w,y1],stone,INK,2);for(let i=-2;i<=2;i++)line(c,i*w*.38,y0+4,i*w*.38,y1-4,i%2?'#00000040':'#fff0c428',2.2);const q=new Path2D();q.rect(-w,y0,w*2,y1-y0);weave(c,q,'z-tas',210,.75,'overlay');weave(c,q,'z-tas',210,.35,'multiply');c.fillStyle=grad(c,-w,0,w,0,['#0a0d1cd0','#0a0d1c10','#fff0c018','#0a0d1c30','#0a0d1cc8']);c.fillRect(-w,y0,w*2,y1-y0);line(c,-w,y0,-w,y1,INK,3);line(c,w,y0,w,y1,INK,3)};
    body(33,40,212);path(c,[-42,196,42,196,48,212,-48,212],'#8d6f56',INK,2.4);body(24,-250,0);
    path(c,[-30,-252,30,-252,27,-240,-27,-240],'#d7a55a',INK,2);
    svg(c,'M-25 -252C-22 -330 -8 -420 0 -470C8 -420 22 -330 25 -252Z',grad(c,-24,0,24,0,['#111a33','#38527a','#8fb0c8','#33466a','#0f1630']),INK,2.4);
    for(let i=-2;i<=2;i++)svg(c,`M${i*9} -254Q${i*5} -380 0 -466`,null,'#0b122855',1.6);
    svg(c,'M0 -470V-512',null,'#f0b85e',4);c.beginPath();c.arc(0,-486,6,0,TAU);c.fillStyle='#ffd88a';c.fill();c.strokeStyle=INK;c.lineWidth=1.5;c.stroke();
    svg(c,'M-9 -528A10 10 0 1 0 9 -528A8.5 8.5 0 1 1 -9 -528Z','#ffe3a0',INK,1.2);
    for(const y of [-206,-120]){svg(c,`M-9 ${y+38}V${y+10}Q0 ${y-8} 9 ${y+10}V${y+38}Z`,'#2a1424',INK,2);svg(c,`M-6 ${y+36}V${y+12}Q0 ${y-2} 6 ${y+12}V${y+36}Z`,'#ffb04e')}
    // Gallery: carved rail hangs below the floor line, honeycomb beneath.
    for(let r=0;r<4;r++){const w=94-r*15,y=34+r*15;path(c,[-w,y,w,y,w-15,y+16,-w+15,y+16],grad(c,-w,0,w,0,['#241d33','#96764f','#f0d39a','#a37c50','#221a30']),INK,1.8);
      for(let i=0;i<13-r*2;i++){const x=-w+10+i*((w*2-20)/(12-r*2));svg(c,`M${x-6} ${y+1}Q${x} ${y+15} ${x+6} ${y+1}`,'#2b1b2dcc','#ffe2a077',1)}}
    path(c,[-103,0,103,0,101,34,-101,34],grad(c,-103,0,103,0,['#3a3040','#c9a878','#fff0c9','#cda671','#352a3c']),INK,2.4);
    for(let i=0;i<9;i++){const x=-88+i*22;svg(c,`M${x-7} 29V14Q${x} 3 ${x+7} 14V29Z`,'#1c1a30','#7a5a3c',1.2);svg(c,`M${x} 10V29M${x-6} 20H${x+6}`,null,'#d9b273',1.3)}
    path(c,[-107,-6,107,-6,105,3,-105,3],'#ffe9b8',INK,2);line(c,-100,-3,100,-3,'#ffffffaa',1.2);
    grain(c,-90,36,180,56,60,'#00000033','#fff2cc44');night(c,-115,-560,115,220,'#24306a66','#ff9a4a22','#0a0d1c77');
  });
  const lantern=(lit)=>bake('kandil'+lit,30,44,15,8,c=>{
    line(c,0,-8,0,2,'#caa05c',1.5);svg(c,'M-8 4H8L11 16Q8 30 0 34Q-8 30 -11 16Z',lit?grad(c,0,4,0,34,['#fff4c0','#ffb340','#d1471f']):'#232338',INK,1.8);
    svg(c,'M-8 4L-3 33M8 4L3 33M-11 16H11',null,lit?'#7b2b16':'#4b4a60',1.2);path(c,[-7,0,7,0,9,5,-9,5],'#b8843f',INK,1.2);
  });
  // Festival lights between the towers. When she cuts the cord they swing out.
  function mahya(c,s,e,t){
    const [a,b]=e.perches,x0=a.x+a.w/2,x1=b.x+b.w/2,y=e.G-B_PERCH-232,cut=e.lightsAt!=null?s.time-e.lightsAt:-1;
    if(cut<0){
      const n=17;c.beginPath();
      for(let i=0;i<=n;i++){const v=i/n,x=mix(x0,x1,v),yy=y+62*4*v*(1-v)+sin(t*1.3+i*.4)*2;i?c.lineTo(x,yy):c.moveTo(x,yy)}
      c.strokeStyle='#0c1022';c.lineWidth=3;c.stroke();c.strokeStyle='#c89b56';c.lineWidth=1.1;c.stroke();
      for(let i=1;i<n;i++){const v=i/n,x=mix(x0,x1,v),yy=y+62*4*v*(1-v)+sin(t*1.3+i*.4)*2;
        // The hanging lamps draw a tulip in the air.
        const q=abs(i-n/2),d=[58,86,70,40,20,14,10,10,10][floor(q)]||10;
        line(c,x,yy,x,yy+d,'#8f6b3a88',1);glow(c,x,yy+d+14,26,'#ffae45',.5+.12*sin(t*3+i));at(c,x,yy+d,.06*sin(t*1.7+i),.62,.62,g=>put(g,lantern(1)));
        if(q<4){glow(c,x,yy+d*.45,13,'#ffd27a',.8);c.fillStyle='#fff0bd';c.beginPath();c.arc(x,yy+d*.45,2.4,0,TAU);c.fill()}}
    }else for(const [px,dir] of [[x0,1],[x1,-1]]){
      const swing=dir*(PI/2-.35)*Math.exp(-cut*.55)*cos(cut*2.5);
      c.save();c.translate(px,y);c.rotate(-swing);line(c,0,0,0,300,'#0c1022',3);line(c,0,0,0,300,'#9d7844',1);
      for(let i=1;i<7;i++)at(c,0,i*46,swing*.6,.55,.55,g=>put(g,lantern(0)));c.restore();
    }
  }
  const B_PERCH=212;
  const bird=(c,x,y,k,beat,ink)=>{c.save();c.translate(x,y);c.scale(k,abs(k));const w=sin(beat);
    path(c,[2,0,-12,-15*w-4,-30,-24*w-2,-8,2],ink,INK,1);path(c,[4,0,-2,-18*w-5,-14,-30*w-2,-4,3],'#ffd9c8',INK,1);path(c,[-18,3,2,-3,16,-9,24,-8,14,-4,4,5],ink,INK,1);path(c,[16,-9,24,-8,16,-6],'#fff2d2');c.restore()};
  function craneBack(c,s,e,wx,t){
    veil(c,e,wx,'#070a22','#1b0b26',.62*e.shade);
    if(e.lightsAt!=null){const u=ease((s.time-e.lightsAt)/2.4),k=e.hp>0?1:1-ease(e.progress*1.3);
      // A red moon climbs behind the last duel.
      const mx=wx+640,my=e.G-452+110*(1-u);c.globalAlpha=u*k;glow(c,mx,my,330,'#ff2a3a66');
      put(c,bake('moon',360,360,180,180,g=>{const q=g.createRadialGradient(0,0,20,0,0,150);['#ff9a78','#f2604e','#cf2f43','#a01838'].forEach((k2,i)=>q.addColorStop(i/3,k2));g.fillStyle=q;g.beginPath();g.arc(0,0,148,0,TAU);g.fill();
        for(let i=0;i<26;i++){const a=hash(i)*TAU,r=hash(i+9)*118;g.fillStyle='#5a0a2433';g.beginPath();g.ellipse(cos(a)*r,sin(a)*r,8+hash(i+3)*26,5+hash(i+5)*15,a,0,TAU);g.fill()}},1.5),mx,my);
      c.globalAlpha=1;
      if(!calm)for(let i=0;i<7;i++){const v=((t*.035+hash(i))%1);bird(c,wx-60+v*1400,my-90+60*sin(i*2.3)+14*sin(t+i),.5+.25*hash(i+4),t*5+i,'#2a0818')}
    }
    mahya(c,s,e,t);
    for(const b of e.perches){const x=b.x+b.w/2;put(c,painted('rail','spire')?minaretArt():minaret(),x,b.y);
      if(e.lightsAt==null){for(const d of [-62,0,62]){glow(c,x+d,b.y+52,34,'#ffa23c',.55+.1*sin(t*2+d));at(c,x+d,b.y+34,0,.6,.6,g=>put(g,lantern(1)))}glow(c,x,b.y-190,46,'#ff9d3a88')}}
    if(!e.hidden&&!e.removed){
      c.save();c.translate(e.x+(window.RainFeel?.tremble(e)||0),e.y);
      drawCrane(c,e,t,t,true);c.restore();
    }
  }
  function craneFront(c,s,e,wx,t){
    const ink='#ff3f68',pale='#ffe6cf',G=e.G;
    if((e.phase>=2&&e.hp>0||e.swirl)&&!calm){
      // The storm is made of her own feathers.
      const wind=e.wind&&s.time<e.wind.until?e.wind.dir:0,pushed=e.gust??0;
      const n=e.phase===2?30:14;
      for(let i=0;i<n;i++){const d=.5+hash(i)*.9,x=((hash(i+30)*1500+t*46*d+pushed*24*d)%1500+1500)%1500-110,y=((hash(i+60)*760+t*62*d)%760)-420;
        c.globalAlpha=.55+.4*d*.5;at(c,wx+x,G+y,sin(t*1.4*d+i)*.9+(wind?.2*wind:.6),.17*d*(wind<0?-1:1),.24*d,g=>put(g,i%3?feathers(1):feathers(0)))}
      c.globalAlpha=1;
      if(wind)for(let i=0;i<14;i++){const v=(t*1.7+hash(i))%1,x=wx+(wind>0?v:1-v)*1500-110,y=G-30-hash(i+7)*330;c.globalAlpha=.4*sin(PI*v);line(c,x,y,x-wind*(90+80*hash(i+2)),y+3,'#ffe9e2',1.4)}
      c.globalAlpha=1;
    }
    for(const h of e.haz){
      const q=age(s,h);
      if(h.kind==='lane'){
        lane(c,h,q,G,ink,pale);
        if(q>-.16){const u=(q+.16)/.26,f=1-clamp((q-.12)/.42);for(let i=0;i<5;i++){const x=h.x+(i-2)*h.w*.19,y=min(G-6-hash(i+h.seed)*10,G-560+(560+hash(i+h.seed)*40)*u);c.globalAlpha=f;if(u<1)line(c,x,y-120,x,y,ink+'88',3);at(c,x,y,-PI/2+.1*(hash(i+h.x)-.5),-.42,.62,g=>put(g,i%2?feathers(1):feathers(0)))}c.globalAlpha=1}
      }else if(h.kind==='lantern'){
        if(q<0){lane(c,h,q,G,'#ff9b3d','#fff0c4');const u=clamp(1+q/.5);if(u>0){const y=mix(G-430,G-26,u*u);glow(c,h.x,y+14,50,'#ffa53d');at(c,h.x,y,sin(t*9+h.seed),1.05,1.05,g=>put(g,lantern(1)))}}
        else{const f=1-clamp((q-h.live)/h.fade);for(let i=0;i<5;i++){const x=h.x+(i-2)*15,l=(16+20*hash(i+h.seed)+8*sin(t*(7+i)+i*2))*(.35+.65*f);c.globalAlpha=f;path(c,[x-8,G,x-3+3*sin(t*8+i),G-l*.6,x+2*sin(t*9+i),G-l,x+5,G-l*.5,x+8,G],i%2?'#ff7a2c':'#ffc45a');}glow(c,h.x,G-14,70*f,'#ff8a34',.7);c.globalAlpha=1;path(c,[h.x-18,G,h.x-9,G-9,h.x+4,G-4,h.x+16,G-11,h.x+20,G],'#3a2030',INK,1.4)}
      }else if(h.kind==='blade'){
        if(q<0)continue;
        if(h.disc){sunDisc(c,h.x,h.y,h.spin,1);c.globalAlpha=.5;c.beginPath();c.ellipse(h.x,G-2,34,4,0,0,TAU);c.fillStyle='#ffb648';c.fill();c.globalAlpha=1;continue}
        c.save();c.translate(h.x,h.y);glow(c,0,0,58,h.y>G-70?'#ff4a6c88':'#7fe4ff55');
        c.globalAlpha=.35;for(let i=1;i<4;i++){c.save();c.rotate(h.spin-i*.5);c.globalAlpha=.3-.07*i;c.scale(.62,.62);put(c,saber(),-52,0);c.restore()}
        c.globalAlpha=1;c.rotate(h.spin);c.scale(.62,.62);put(c,saber(),-52,0);c.restore();
        if(h.y>G-90){c.globalAlpha=.7;for(let i=0;i<4;i++)line(c,h.x-(h.vx>0?1:-1)*(20+i*18),G-2-i*2,h.x-(h.vx>0?1:-1)*(34+i*22),G-4-i*5,'#ffd9a0',1.6);c.globalAlpha=1}
      }else if(h.kind==='dagger'){
        const f=q<h.live?1:1-clamp((q-h.live-1.2)/.45),lock=h.lock||0;
        if(q<0){c.globalAlpha=.6+.4*lock;window.RainFeel?.beam(c,h.x,h.y+90,h.x,G-4,ink,lock,t,1+.4*lock);
          const r=46-18*lock;window.RainFeel?.beamRing(c,h.x,G-3,r,r*.17,ink,lock,t,1);c.globalAlpha=1}
        c.globalAlpha=h.flung?1:f;glow(c,h.x,h.y-40,44,'#ff4a6c77');
        if(q>=0&&q<.14){c.globalAlpha=1-ease(q/.14);window.RainFeel?.beam(c,h.x,G-330,h.x,h.y-90,ink,1,t,1.5);c.globalAlpha=f}
        const spin=h.flung?(s.time-h.flung)*32:0;
        at(c,h.x,h.y-(h.stuck?6:0),PI/2+spin+(q<0?.12*sin(t*5+h.k):h.stuck?.05*Math.exp(-(s.time-h.stuck)*7)*sin((s.time-h.stuck)*60):0),.8,.8,g=>put(g,saber(),-112,12));
        if(h.stuck&&!h.flung){c.globalAlpha=.6+.4*sin(t*9);glow(c,h.x,G-84,24,'#ffe28a');c.globalAlpha=1}
        c.globalAlpha=1;
      }else if(h.kind==='dive'){
        if(q<0){const u=clamp(1+q/h.tell);c.globalAlpha=.6+.4*u;window.RainFeel?.beam(c,h.x0,h.y0-70,h.x,G-30,ink,u,t,1+.6*u);
          for(const k of [1,.62])window.RainFeel?.beamRing(c,h.x,G-3,(74+50*(1-u))*k,(12+7*(1-u))*k,ink,u,k<1?-t:t,k);c.globalAlpha=1}
      }else if(h.kind==='swoop'){
        if(q<0&&q>-.62){const u=clamp(1+q/.62);c.globalAlpha=min(1,.2+u);window.RainFeel?.beam(c,h.x0,h.y0-60,h.tx,G-40,h.own?'#ff2738':'#d9b9c4',u,t,h.own?1.2:.9);glint(c,h.x0,h.y0-96,26*u,u*.8,h.own?'#ff4040':'#ffffff');c.globalAlpha=1}
      }else if(h.kind==='crossing')crossing(c,s,e,h,ink,pale);
    }
    if(e.fan){const u=clamp(1-(e.fan.until-s.time)/.5);c.save();c.translate(e.x+e.face*24,e.y-104);c.globalAlpha=.25+.55*u;for(let i=0;i<e.fan.n;i++){const a=e.aim+(i-(e.fan.n-1)/2)*e.fan.spread;line(c,cos(a)*40,sin(a)*40,cos(a)*(90+330*u),sin(a)*(90+330*u),ink,1.8);glow(c,cos(a)*46,sin(a)*46,16,'#ff6a86')}c.restore()}
    for(const g of e.ghosts){const h=g.lunge,q=h?age(s,h):-1,gone=h&&q>.3;if(gone)continue;
      const p=g.pose||(g.pose=Object.create(e));Object.assign(p,{x:h&&q>=0?h.x:g.x,y:h&&q>=0?h.y:g.y,face:h?.dir||g.face,action:q>=0?'attack':'windup',move:'rush',progress:q>=0?.4:.55,actionTime:.2,duration:.4,ghosts:null,flight:1,wingAt:.7,glint:0,hitAt:-9});
      const a=min(1,(s.time-g.at)*4)*.8;c.save();c.globalAlpha=a;c.translate(p.x,p.y);c.save();c.scale(p.face,1);wings(c,.8,.2*sin(t*8+g.i),.8);c.restore();window.RainFoes.draw(c,p,t,t);c.restore()}
    if(e.veil&&s.time-e.veil<.5){const u=(s.time-e.veil)/.5;for(let i=0;i<26;i++){const a=hash(i)*TAU,r=u*220*(.4+hash(i+5));c.globalAlpha=1-u;at(c,e.x+cos(a)*r,e.y-90+sin(a)*r*.7,a,.2,.26,g=>put(g,feathers(1)))}c.globalAlpha=1}
    if(e.hp<=0&&e.fell!=null){
      // She comes apart into the birds she was named for.
      const v=s.time-e.fell;
      for(let i=0;i<34;i++){const d=.25+hash(i)*1.5,w=v-d;if(w<0||w>3.4)continue;const a=-PI/2+(hash(i+11)-.5)*1.9,r=w*(170+150*hash(i+2)),x=e.x+cos(a)*r+18*sin(w*4+i),y=e.y-70+sin(a)*r;
        c.globalAlpha=min(1,w*5)*(1-clamp((w-2.3)/1.1));glow(c,x,y,20,'#ff4a5a66');bird(c,x,y,(cos(a)<0?-1:1)*(.7+.5*hash(i+3)),w*13+i,'#e62744')}
      for(let i=0;i<30;i++){const w=v-.1-hash(i+70)*.8;if(w<0||w>2.6)continue;const x=e.x+(hash(i+20)-.5)*190+30*sin(w*2+i),y=min(G-4,e.y-150-60*hash(i)+w*w*46+w*30);c.globalAlpha=1-clamp((w-1.7)/.9);at(c,x,y,sin(w*2.2+i)*1.2,.24,.32,g=>put(g,i%3?feathers(1):feathers(0)))}
      c.globalAlpha=1;
      // The second sabre comes clear of the wing later. Let the pair
      // tumble away from one another and strike the deck point first.
      const origin=window.RainBoss1.releaseAt(e);
      for(const side of [1,-1]){
        const when=side>0?.124:.204,land=side>0?.55:.655,age=e.actionTime??v;
        if(age<when)continue;
        const d=side*e.face,u=clamp((age-when)/(land-when));
        const fall=4*u*(1-u),sink=sin(PI*ease((age-land)/.124));
        const start=side>0?origin.angle:origin.angle-e.face*.41;
        const end=PI*.5+.16*d;
        const spin=atan2(sin(end-start),cos(end-start))+d*TAU;
        const a=start+spin*u+.073*sink;
        const x=mix(origin.x-side*3,e.x+76*d,u),y=mix(origin.y,G-9,u*u)-96*fall+3*sink;
        const k=.77,h=122*k*u;
        c.save();c.globalAlpha=(1-clamp((v-2.9)/.5))*(side>0?1:ease(u/.13));
        at(c,x-cos(a)*h-9*u*sin(a),y-sin(a)*h+9*u*cos(a),a,k,k,g=>put(g,saber()));
        c.restore();
      }
    }
  }
  const disc0=()=>bake('disc',110,110,55,55,c=>{
    for(let i=0;i<16;i++){c.save();c.rotate(i*TAU/16);svg(c,'M-7 -30L2 -53L8 -29Z',grad(c,-7,0,8,0,['#8a3a1c','#ffd77a','#b5601f']),INK,1.6);c.restore()}
    c.beginPath();c.arc(0,0,33,0,TAU);c.fillStyle=grad(c,-30,-30,30,30,['#fff3c4','#f0a83a','#7c2a1a','#ffcf6d']);c.fill();c.strokeStyle=INK;c.lineWidth=2.4;c.stroke();
    c.beginPath();c.arc(0,0,21,0,TAU);c.fillStyle='#4a1024';c.fill();c.strokeStyle='#ffdf94';c.lineWidth=2;c.stroke();
    for(let i=0;i<8;i++){c.save();c.rotate(i*TAU/8);svg(c,'M0 -19L4 -7L0 -2L-4 -7Z','#ffbe4e');c.restore()}
  });
  function sunDisc(c,x,y,a,k){glow(c,x,y,74*k,'#ffa52e99');at(c,x,y,a,.86*k,.86*k,g=>put(g,disc0()))}
  // ==== PAINTED PARTS ==========================================================
  // Cut-out paintings (art/b2-*.webp) dressed as sheets. Places on a painting
  // are fractions of its canvas, so a resized file still fits. A part that has
  // not loaded leaves the drawn version standing.
  const KIT={
    // Both skulls share one canvas, so the jaw can open by a short dissolve.
    shut:{file:'b2-yilan-kapali',w:760,h:560,k:.40,eye:[.60,.255],neck:[.05,.395],keep:[0,0,1,0,1,1,.35,1,.345,.655,.26,.62,0,.60]},
    wide:{file:'b2-yilan-acik',w:760,h:560,k:.40,eye:[.60,.255],neck:[.05,.395],keep:[0,.13,.2,.0,1,0,1,1,.5,1,.40,.72,.355,.655,.262,.625,0,.60]},
    hide:{file:'b2-yilan-pul',w:1024,h:256},
    giant:{file:'b2-dev',w:866,h:1280,k:.56,core:[.644,.574]},
    crack:{file:'b2-dev-maske-catlak',w:138,h:223,k:.56,at:[452,295]},
    upper:{file:'b2-dev-kol',w:279,h:321,k:.62,top:[.663,.153]},
    fist:{file:'b2-yumruk',w:280,h:768,k:.616,foot:[.446,.99],elbow:[.457,.05]},
    seat:{file:'b2-taht@2',w:580,h:889,k:.86,foot:[.502,.991]},
    wing:{file:'b2-kanat',w:652,h:456,k:.51,root:[.955,.85]},
    rail:{file:'b2-serefe@2',w:382,h:402,k:.565,foot:[.5,.03]},
    tower:{file:'b2-burc',w:394,h:638,k:.62,foot:[.507,.86]},
    rock:{file:'b2-moloz',w:1200,h:300},
    spire:{file:'lay-minare',w:288,h:1694}
  };
  const art=k=>pic(KIT[k].file);
  // The painting, scaled, with the named place at the origin and only `keep` left.
  function lay(c,k,at0,scale=KIT[k].k,keep=KIT[k].keep){
    const q=KIT[k],W=q.w*scale,H=q.h*scale,x=-at0[0]*W,y=-at0[1]*H;
    c.save();
    if(keep){c.beginPath();for(let i=0;i<keep.length;i+=2)c.lineTo(x+keep[i]*W,y+keep[i+1]*H);c.closePath();c.clip()}
    c.imageSmoothingQuality='high';c.drawImage(art(k),x,y,W,H);c.restore();
  }
  // The same, with a cold light creeping round its left edge.
  function lit(c,k,at0,scale,keep,ink='#5fe6ff',off=-3,blur=5){
    c.save();c.shadowColor=ink;c.shadowBlur=blur;c.shadowOffsetX=off;c.shadowOffsetY=-1;lay(c,k,at0,scale,keep);c.restore();lay(c,k,at0,scale,keep);
  }
  // Marble: the colour goes, the brushwork stays.
  function petrify(c,x,y,w,h){
    c.save();c.globalCompositeOperation='saturation';
    const hold=document.createElement('canvas');hold.width=c.canvas.width;hold.height=c.canvas.height;hold.getContext('2d').drawImage(c.canvas,0,0);
    c.fillStyle='#808080';c.fillRect(x,y,w,h);c.globalCompositeOperation='color-dodge';c.fillStyle='#6a665e';c.fillRect(x,y,w,h);c.globalCompositeOperation='destination-in';c.setTransform(1,0,0,1,0,0);c.drawImage(hold,0,0);c.restore();
    c.save();c.globalCompositeOperation='source-atop';c.fillStyle='#e8e0d022';c.fillRect(x,y,w,h);c.restore();
    c.save();c.globalCompositeOperation='source-atop';const im=pic('z-mermer');if(im){c.globalAlpha=.4;c.drawImage(im,x,y,w,h)}c.restore();
  }
  // The cut end of a neck melts into the hide that follows it.
  function feather(c,x0,y0,x1,y1,w){
    c.save();c.globalCompositeOperation='destination-out';c.fillStyle=grad(c,x0,y0,x1,y1,['#00000000','#000000ff']);
    c.beginPath();const a=atan2(y1-y0,x1-x0),l=hypot(x1-x0,y1-y0);c.translate(x0,y0);c.rotate(a);c.rect(0,-w,l+40,w*2);c.fill();c.restore();
  }
  const EYE=[46,-36];
  const joint=k=>{const q=KIT[k];return [EYE[0]+(q.neck[0]-q.eye[0])*q.w*q.k,EYE[1]+(q.neck[1]-q.eye[1])*q.h*q.k]};
  const headArt=(k,stone)=>bake('b2'+k+stone,340,270,160,110,c=>{
    c.save();c.translate(EYE[0],EYE[1]);lay(c,k,KIT[k].eye);c.restore();
    const [x,y]=joint(k);feather(c,x+20,y,x-14,y,90);
    if(stone)petrify(c,-160,-110,340,270);
    else night(c,-160,-110,180,160,'#04121c66','#ffb04a14','#04121c44');
  },2.4);
  const HIDE=640,HIDEH=160;
  const hideArt=stone=>bake('b2hide'+stone,HIDE,HIDEH,0,0,c=>{
    const im=art('hide');c.drawImage(im,0,0,HIDE,HIDEH);
    // Round it: lit along the shoulder, lost in the dark at either edge.
    c.save();c.globalCompositeOperation='source-atop';c.fillStyle=grad(c,0,0,0,HIDEH,['#04121caa','#04121c88','#04121c22','#eafff514','#04121c11','#04121c66','#04121ce6']);c.fillRect(0,0,HIDE,HIDEH);c.restore();
    if(stone)petrify(c,0,0,HIDE,HIDEH);
  },2);
  // Wrap the hide along a spine of x,y,width triples that starts at the head.
  // `s0` slides the pattern, so the scales travel with the body.
  function wrap(c,v,stone,s0=0){
    const b=hideArt(stone),q=b.cv.width/HIDE,run=[0],dots=[],step=12;
    for(let i=3;i<v.length;i+=3)run.push(run[run.length-1]+hypot(v[i]-v[i-3],v[i+1]-v[i-2]));
    const total=run[run.length-1];
    for(let d=0,j=0;d<=total;d+=step){
      while(j<run.length-2&&run[j+1]<d)j++;
      const u=(d-run[j])/max(1e-3,run[j+1]-run[j]),i=j*3;dots.push(mix(v[i],v[i+3],u),mix(v[i+1],v[i+4],u),mix(v[i+2],v[i+5],u),d);
    }
    const n=dots.length,turn=(i,k)=>atan2(dots[i+1]-dots[k+1],dots[i]-dots[k]);
    for(let i=n-4;i>=0;i-=4){
      const a=max(0,i-4),z=min(n-4,i+4),t=turn(a,z),w=dots[i+2],k=w/(HIDEH*.80);
      let bend=0;if(i>=4&&i<n-4){const d=turn(a,i)-turn(i,z);bend=abs(atan2(sin(d),cos(d)))}
      const l=step+2+w*.75*min(.55,bend),sw=min(l/k,HIDE*.4);let src=((s0-dots[i+3]-l/2)/k%HIDE+HIDE)%HIDE;if(src+sw>HIDE)src=max(0,HIDE-sw);
      c.save();c.translate(dots[i],dots[i+1]);c.rotate(t);c.drawImage(b.cv,src*q,0,sw*q,HIDEH*q,-l/2,-w*.70,l,w*1.25);c.restore();
    }
  }
  // Water thrown by something heavy: soft paint, no ink. Three moments of it,
  // a crown of leaning jets that rises, tears into drops and falls.
  const drop=(c,x,y,r,l,a,ink,o)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(l,1);const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,ink+'ff');g.addColorStop(.5,ink+'99');g.addColorStop(1,ink+'00');c.globalAlpha=o;c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore()};
  const spray=n=>bake('b2spray'+n,460,280,230,262,c=>{
    const old=[.5,.92,1.35][n],JETS=11;
    for(let pass=0;pass<3;pass++)for(let i=0;i<[260,360,230][pass];i++){
      const h=i*3+pass*1700+n*53,j=floor(hash(h)*JETS),p=(j-(JETS-1)/2)/((JETS-1)/2)+(hash(j+7)-.5)*.16,v=hash(h+31)**.75;
      const L=(150+110*hash(j+40))*(1-.25*abs(p)),lean=p*.92,thick=(9+26*v*old)*(hash(h+13)-.5)*(pass?1.25:1);
      const d=v*old*.95,x=sin(lean)*L*d*1.15+thick*cos(lean),y=-cos(lean)*L*d*1.35+78*d*d*old-thick*sin(lean)*.4,a=atan2(-cos(lean)*1.35+d*old,sin(lean)*1.15);
      if(y>4)continue;
      const thin=1-.55*v*min(1,old*.8);
      drop(c,x,y,[14,6.5,2.6][pass]*(.55+hash(h+5)*.8)*(pass===0?thin:1),[2.2,2.6,1.7][pass],a,[['#0f6a72','#1c8f97','#0c4a58'],['#5cc9c2','#8fe6dc','#36a5a8'],['#f2fffb','#d6fff6','#ffe9bd']][pass][floor(hash(h+3)*3)],[.40,.46,.9][pass]*thin*(n===2?.75:1));
    }
  },1.3);
  const froth=ends=>bake('b2froth'+(ends||0),512,46,0,24,c=>{
    for(let i=0;i<300;i++){const x=hash(i)*512,y=(hash(i+300)-.5)*15,r=2.5+hash(i+600)*8;for(const o of [-512,0,512])drop(c,x+o,y,r,1.9,0,['#eafffb','#8fe6dc','#2f8f92','#d6fff6'][i%4],.6)}
    for(let i=0;i<110;i++){c.fillStyle='#ffffffbb';c.beginPath();c.arc(hash(i+80)*512,(hash(i+170)-.6)*12,.6+hash(i+9)*1.2,0,TAU);c.fill()}
    if(ends){c.globalCompositeOperation='destination-in';c.fillStyle=grad(c,0,0,512,0,['#0000','#000','#000','#0000']);c.fillRect(0,-24,512,46)}
  },1.5);
  // One painted giant. The late one has lost the half of its mask that lied.
  const giantArt=broken=>bake('b2giant'+broken,560,770,336,424,c=>{
    lit(c,'giant',KIT.giant.core,KIT.giant.k,null,'#5fe6ff',-5,7);
    if(broken){const g=KIT.giant,q=KIT.crack;c.drawImage(art('crack'),q.at[0]*g.k-g.core[0]*g.w*g.k,q.at[1]*g.k-g.core[1]*g.h*g.k,q.w*q.k,q.h*q.k)}
    c.save();c.globalCompositeOperation='source-atop';c.fillStyle=grad(c,0,60,0,250,['#07040c00','#07040ccc']);c.fillRect(-336,40,560,310);c.restore();
  },1.6);
  const heartArt=()=>bake('b2heart',90,120,45,60,c=>{lay(c,'giant',KIT.giant.core);
    c.globalCompositeOperation='destination-in';const g=c.createRadialGradient(0,0,8,0,0,52);g.addColorStop(0,'#000');g.addColorStop(.6,'#000c');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(-45,-60,90,120)},2);
  // Knuckles at 0. The forearm hangs from its elbow at 0 to the wrist at 278.
  const handArt=()=>bake('b2hand',200,200,100,188,c=>{lit(c,'fist',KIT.fist.foot,KIT.fist.k,[0,.605,1,.605,1,1,0,1],'#6ff0ff',-3,5)},1.8);
  const armArt=()=>bake('b2arm',200,330,100,36,c=>{lit(c,'fist',KIT.fist.elbow,KIT.fist.k,[0,0,1,0,1,.665,0,.665]);},1.6);
  // Shoulder at 0, elbow straight below at 145. Painted as his left-hand one.
  const upperArt=()=>bake('b2upper',240,260,120,50,c=>{c.rotate(-.349);lit(c,'upper',KIT.upper.top);c.save();c.globalCompositeOperation='source-atop';c.fillStyle='#07040c55';c.fillRect(-300,-300,600,600);c.restore()},1.6);
  // The seat stands back in the dark so that the enamel in front of it burns.
  const seatArt=()=>bake('b2seat',540,790,270,772,c=>{lit(c,'seat',KIT.seat.foot,KIT.seat.k,null,'#3fb8d8',-3,6);
    c.save();c.globalCompositeOperation='source-atop';c.fillStyle='#0a0d2277';c.fillRect(-270,-772,540,790);c.fillStyle=grad(c,0,-300,0,0,['#07040c00','#07040c88']);c.fillRect(-270,-772,540,790);c.restore()},1.5);
  // Masonry from the same rubble the floor is strewn with.
  const stone=i=>bake('b2stone'+i,84,84,42,42,c=>{
    const [x,w,h]=[[6,285,283],[300,295,235],[606,290,130],[905,290,185],[300,295,235],[606,290,130]][i],k=[.25,.2,.25,.22,.17,.2][i];if(i>3)c.scale(-1,1);
    c.save();c.shadowColor='#07040c';c.shadowBlur=3;c.drawImage(art('rock'),x,298-h,w,h,-w*k/2,30-h*k,w*k,h*k);c.restore();
  },2.4);
  const towerArt=()=>bake('b2tower',270,480,135,400,c=>{lit(c,'tower',[.507,.86],.66,null,'#5fb8ff',-3,6);c.save();c.globalCompositeOperation='source-atop';c.fillStyle=grad(c,0,-370,0,0,['#2a3a7a55','#07040c33','#5a1a2499']);c.fillRect(-135,-400,270,480);c.restore()},1.4);
  // Crimson at the tips, ivory by the shoulder. The far one stands in shadow.
  const wingArt=back=>bake('b2wing'+back,360,256,332,212,c=>{
    lit(c,'wing',KIT.wing.root,KIT.wing.k,null,'#ffb0a0',-1,3);
    const hold=document.createElement('canvas');hold.width=c.canvas.width;hold.height=c.canvas.height;hold.getContext('2d').drawImage(c.canvas,0,0);
    c.save();c.globalCompositeOperation='screen';c.fillStyle=grad(c,-330,-150,-20,20,['#e0405a','#c22a48','#9a2a3c','#6a3a34','#3a1a1c']);c.fillRect(-332,-212,360,256);
    c.globalCompositeOperation='overlay';c.fillStyle=grad(c,-330,-150,-20,20,['#ff9a8a','#c8405a','#e8c0a0','#ffe2c0']);c.globalAlpha=.55;c.fillRect(-332,-212,360,256);c.globalAlpha=1;
    c.globalCompositeOperation='destination-in';c.setTransform(1,0,0,1,0,0);c.drawImage(hold,0,0);c.restore();
    if(back){c.save();c.globalCompositeOperation='source-atop';c.fillStyle='#16081ea0';c.fillRect(-332,-212,360,256);c.restore()}
  },2);
  // Single quills, taken from the same wing. The red ones wear her colour.
  const quill=red=>bake('b2quill'+red,190,44,184,22,c=>{
    c.save();c.rotate(-.12);lay(c,'wing',[.44,.485],.64,[.02,.41,.20,.425,.40,.455,.45,.475,.45,.495,.36,.51,.25,.505,.10,.47]);c.restore();
    c.save();c.globalCompositeOperation='source-atop';if(red){c.globalAlpha=.7;c.fillStyle=grad(c,-180,0,0,0,['#7a1030','#d8304c','#ff8a7a','#ffc0a0'])}else c.fillStyle='#c8304c2a';c.fillRect(-190,-30,200,60);c.restore();
  },2);
  // The gallery keeps its floor line at y=0; the shaft goes on up to a lead spire.
  const minaretArt=()=>bake('b2minaret',260,900,130,672,c=>{
    const q=KIT.spire,im=art('spire'),k=.86;
    c.save();c.beginPath();c.rect(-130,-672,260,676);c.clip();c.drawImage(im,-q.w*k/2,-138-592*k,q.w*k,q.h*k);c.restore();
    night(c,-130,-672,130,6,'#24306a4d','#ff9a4a14','#0a0d1c66');
    c.save();c.globalCompositeOperation='source-atop';c.fillStyle=grad(c,0,-90,0,4,['#07040c00','#07040c99']);c.fillRect(-130,-90,260,94);c.restore();
    lay(c,'rail',KIT.rail.foot);
  },1.6);
  const painted=(...k)=>k.every(q=>!!art(q));
  // ==== THE BASILISK ===========================================================
  // One coil of bronze scale, seen side on: x runs along the spine.
  const coil=stone=>bake('coil'+stone,74,128,37,64,c=>{
    const cols=stone?['#2b2f3a','#6d7280','#b9b7b0','#8d8c8c','#4b4e5a','#25283a']:['#071a24','#0f4a4e','#2fa58c','#146259','#0a2f3c','#050f1e'];
    svg(c,'M-33 -52Q0 -66 31 -54Q37 0 31 54Q0 64 -33 52Q-22 0 -33 -52Z',grad(c,0,-62,0,62,cols),INK,2.6);
    // Belly plates in old gold, ridge plates along the back.
    svg(c,'M-31 26Q0 38 32 27L31 54Q0 64 -33 52Z',grad(c,0,24,0,62,stone?['#a3a19b','#5c5e69']:['#f1c877','#8a4d28']),INK,1.8);
    for(let i=0;i<3;i++)svg(c,`M${-20+i*17} 32Q${-16+i*17} 46 ${-20+i*17} 58`,null,'#00000055',1.6);
    for(let r=0;r<5;r++)for(let i=0;i<4;i++){
      const x=-26+i*17+(r%2)*8,y=-45+r*16;if(x>28)continue;
      svg(c,`M${x-9} ${y-7}Q${x+2} ${y-9} ${x+9} ${y}Q${x+2} ${y+9} ${x-9} ${y+7}Q${x-4} ${y} ${x-9} ${y-7}Z`,stone?(hash(r*7+i)>.5?'#8b8d94':'#74767f'):['#1f7f73','#16625f','#2c9a83','#0f4a50','#0c3946'][r],stone?'#2b2d3a99':'#04141fcc',1.4);
      svg(c,`M${x-6} ${y-5}Q${x+2} ${y-6} ${x+6} ${y-1}`,null,stone?'#d9d6cd66':r<3?'#9ff4d077':'#4fb6a044',1.3);
    }
    svg(c,'M-34 -50L-14 -70L-4 -55L14 -73L20 -54Z',stone?'#8f9096':grad(c,0,-74,0,-50,['#ffe0a0','#a7622c']),INK,2);
    svg(c,'M-28 -44Q0 -56 27 -46',null,stone?'#e5e1d699':'#d4ffe9aa',2);
  });
  const tailTip=stone=>bake('tailtip'+stone,170,90,20,45,c=>{
    svg(c,'M-14 -34Q40 -30 88 -10L142 -24L122 -2L144 18L86 12Q40 32 -14 34Q-4 0 -14 -34Z',grad(c,0,-34,0,34,stone?['#a7a7a4','#4b4e5a']:['#2fa58c','#0f4a4e','#071a24']),INK,2.6);
    for(let i=0;i<5;i++)svg(c,`M${6+i*17} ${-26+i*4}Q${18+i*17} 0 ${6+i*17} ${26-i*4}`,null,'#00000066',2);
    svg(c,'M88 -10L142 -24L122 -2L144 18L86 12L98 0Z',stone?'#92949b':grad(c,86,-20,140,14,['#a7622c','#ffe0a0','#b0662e']),INK,2);
  });
  // A crowned viper with a Gorgon's brow: bronze locks, marble fangs.
  const skull=stone=>bake('skull'+stone,300,230,120,140,c=>{
    const m=(a,b)=>stone?b:a;
    for(let i=0;i<8;i++){const y=-92+i*13,l=54+22*sin(i*1.4),q=i*.24-.6;
      const g=grad(c,-40-l,0,-20,0,m(['#5a2a1c','#d58f45','#ffe0a0'],['#44475a','#8d8c8c','#bdb9b0']));
      svg(c,`M-26 ${y}C-52 ${y-20+q*10} -58 ${y+20*q} ${-52-l*.5} ${y-8+18*q}S${-66-l*.6} ${y+22+q*18} ${-46-l*.8} ${y+20+q*22}C${-70-l*.2} ${y+34+q*20} -46 ${y+12} -24 ${y+12}Z`,g,INK,2);
    }
    svg(c,'M-54 -44C-54 -96 -4 -118 46 -92C84 -82 128 -52 150 -26C154 -12 146 -2 132 0L40 6C-10 20 -48 14 -54 -44Z',grad(c,0,-112,20,16,m(['#6fe0b4','#1f7f73','#0f4a50','#082632'],['#cfcac0','#8d8c8c','#5b5d69','#343748'])),INK,3.4);
    {const d='M-54 -44C-54 -96 -4 -118 46 -92C84 -82 128 -52 150 -26C154 -12 146 -2 132 0L40 6C-10 20 -48 14 -54 -44Z';
      c.save();c.clip(new Path2D(d));
      for(let r=0;r<10;r++)for(let i=0;i<17;i++){const x=-58+i*13+(r%2)*6.5,y=-112+r*12.5+i*i*.12,k=1-i*.022;
        svg(c,`M${x-8*k} ${y-6*k}Q${x+2} ${y-8*k} ${x+8*k} ${y}Q${x+2} ${y+8*k} ${x-8*k} ${y+6*k}Q${x-4*k} ${y} ${x-8*k} ${y-6*k}Z`,stone?['#8b8d94','#74767f','#9a9ba0'][(r+i)%3]:['#23907f','#16625f','#1c7a70','#2fa58c'][floor(hash(r*17+i)*4)],stone?'#2b2d3a88':'#04141f99',1.2);
        svg(c,`M${x-5*k} ${y-4*k}Q${x+2} ${y-5*k} ${x+5*k} ${y-1}`,null,stone?'#e6e1d555':r<5?'#a8ffdc88':'#4fb6a044',1.2)}
      c.fillStyle=grad(c,0,-112,0,16,m(['#c9ffe530','#04141f00','#04141fb0'],['#ffffff30','#25283a00','#25283ab0']));c.fillRect(-60,-120,220,140);
      // Cheekbone and sunken socket.
      svg(c,'M-10 -30Q30 -6 96 -14L132 0L30 14Q-20 14 -44 -10Z',m('#04141f77','#25283a77'));svg(c,'M8 -52Q46 -70 84 -44Q70 -14 30 -20Q8 -30 8 -52Z',m('#020a12cc','#1a1c28bb'));
      c.restore();weave(c,d,'z-mermer',300,stone?.8:.45);svg(c,d,null,INK,3.4);}
    svg(c,'M-40 -62C-24 -98 14 -104 46 -84C84 -72 116 -48 138 -28',null,m('#c4ffe0aa','#ffffff88'),2.4);
    // Heavy brow, nostril, lip scales.
    svg(c,'M8 -62L74 -58L96 -40L62 -42L22 -34Z',grad(c,0,-64,0,-34,m(['#ffe6a8','#a7622c'],['#b9b7b0','#686a75'])),INK,2.2);
    svg(c,'M24 -38Q46 -50 70 -36Q48 -20 24 -38Z',m('#1a0a18','#30323f'),INK,2);
    svg(c,'M118 -34Q130 -36 134 -26Q124 -24 118 -34Z','#050a16');
    for(let i=0;i<7;i++)svg(c,`M${20+i*17} -8Q${28+i*17} -20 ${37+i*17} -8`,null,m('#052430aa','#2b2d3aaa'),1.8);
    for(let i=0;i<9;i++){const x=-34+hash(i*3)*60,y=-28+hash(i*5)*30;svg(c,`M${x-7} ${y}Q${x} ${y-8} ${x+7} ${y}Q${x} ${y+7} ${x-7} ${y}Z`,m('#0c3946aa','#4b4e5aaa'),m('#6fd8b066','#cfcac066'),1.2)}
    // A diadem of coins across the forehead.
    svg(c,'M-32 -84L-22 -124L-6 -98L8 -136L22 -98L42 -124L46 -86C20 -100 -8 -100 -32 -84Z',grad(c,0,-136,0,-84,m(['#fff0be','#e09a45','#7b3a20'],['#d6d1c5','#8d8c8c','#55586a'])),INK,2.6);
    for(const [x,y] of [[-20,-100],[8,-112],[36,-102]])svg(c,`M${x} ${y-9}L${x+6} ${y}L${x} ${y+9}L${x-6} ${y}Z`,m('#e6264e','#9a9ba0'),INK,1.4);
    for(const [x,l] of [[118,38],[100,26],[136,17],[78,15],[58,12]])svg(c,`M${x-7} -3Q${x-1} ${l*.6} ${x-3} ${l}Q${x+8} ${l*.5} ${x+8} -4Z`,grad(c,0,0,0,l,m(['#c79a70','#fff6dc'],['#8d8c8c','#c9c5bb'])),INK,1.7);
  });
  const jaw=stone=>bake('jaw'+stone,220,90,30,24,c=>{
    const m=(a,b)=>stone?b:a;
    svg(c,'M-20 -14C20 -4 90 -8 142 -14Q152 -4 140 8C96 34 30 48 -18 34Z',grad(c,0,-14,0,40,m(['#7b1f38','#146259','#071a24'],['#5b5d69','#7b7d86','#343748'])),INK,3);
    svg(c,'M-8 -8C30 4 90 0 134 -8L128 0C90 14 30 18 -8 8Z',m('#d0345a','#6a6c77'));
    svg(c,'M-14 26C30 38 92 24 138 6',null,m('#f1c877','#b9b7b0'),3);
    for(const [x,l] of [[126,24],[108,16],[88,12],[68,10]])svg(c,`M${x-6} -8Q${x-3} ${-l*.6-8} ${x+2} ${-l-8}Q${x+6} ${-l*.5-8} ${x+7} -8Z`,m('#fff0d0','#bdb9b0'),INK,1.5);
  });
  const spines=new WeakMap();
  // Both the skull and its neck use the same turn at the crest of a breach.
  const tiltOf=(e,t)=>{
    if(e.upward!=null)return -1.15;
    if(e.runs)return .02;
    if(e.hp<=0){
      const v=e.actionTime;
      return -.09+.28*ease(v/.18)-.986*ease((v-.166)/.77)+.161*ease((v-1.18)/.47)+.563*ease((v-2.084)/.396);
    }
    const hit=t-(e.hitAt??-10),rear=ease(hit/.062)*(1-ease((hit-.062)/.164));
    const tilt=-.10+.05*sin(t*1.6)+(e.action==='stunned'?.22+.07*sin(t*7):0)-rear*(e.hitCombo===3?.238:.147);
    return e.diveAt!=null&&t<e.diveAt+.18?mix(-1.15,tilt,ease((t-e.diveAt)/.18)):tilt;
  };
  // The painted body leaves the skull along its own neck, bends and goes under.
  function paintedSpine(e,t){
    const f=e.face,a=tiltOf(e,t),[jx,jy]=joint('shut'),ox=e.x-f*40,oy=e.y-46,X=x=>ox+f*x,ca=cos(a),sa=sin(a);
    const hx=jx*ca-jy*sa,hy=jx*sa+jy*ca,v=[],w0=80;
    if(e.runs){for(let i=0;i<=34;i++){const u=i/34,d=u*1180;v.push(X(hx-d),oy+hy-10*sin(PI*min(1,u*3))-44*sin(u*15-t*13)*min(1,u*4)+24*u,mix(w0,96,min(1,u*5))*(1-.6*max(0,u-.45)/.55))}return v}
    const bx=(e.ax-ox)*f,by=e.G+74-oy,rise=by-hy,bow=clamp((rise-90)/220);
    const dead=e.hp<=0,life=dead?1-ease((e.actionTime-.71)/.789):1;
    const impact=t-(e.hitAt??-10),transfer=life*ease(impact/.14)*(1-ease((impact-.142)/.246));
    const buckle=dead?ease((e.actionTime-1.918)/.462):0;
    const len=max(70,min(210,hypot(hx-bx,rise)*.55));
    const p1x=hx-ca*len-14*transfer,p1y=hy-sa*len-8*life*sin(t*1.2)+17*transfer;
    const p2x=bx-(10+36*bow)+12*life*sin(t*1.1)-39*buckle+12*transfer;
    const p2y=by-max(min(70,max(0,rise)),rise*.62)+34*buckle;
    for(let i=0;i<=30;i++){const u=i/30,w=1-u,A=w*w*w,b=3*w*w*u,d=3*w*u*u,g=u*u*u;v.push(X(A*hx+b*p1x+d*p2x+g*bx),oy+A*hy+b*p1y+d*p2y+g*by,mix(w0,122,ease(u*1.5)))}
    return v;
  }
  // World points into the mirrored frame of a serpent that faces left.
  function hideAlong(c,v,face,stone,s0){
    if(face>0){if(stone<1)wrap(c,v,0,s0);if(stone>0){const a=c.globalAlpha;c.globalAlpha=a*stone;wrap(c,v,1,s0);c.globalAlpha=a}return}
    const m=v.slice();for(let i=0;i<m.length;i+=3)m[i]=-m[i];c.save();c.scale(-1,1);hideAlong(c,m,1,stone,s0);c.restore();
  }
  // The spine: a lazy S between the water and the skull.
  function spine(e,t){
    const hx=e.x-e.face*38,hy=e.y-52,by=e.G+70,v=[];
    if(e.runs){
      const n=24;for(let i=0;i<=n;i++){const u=i/n,x=e.x-e.face*(40+u*1150);v.push(x,e.G-44-34*sin(u*17-t*14)*min(1,u*5)-6,1-.35*u)}
      return v;
    }
    const bx=e.ax,rise=max(60,by-hy),bow=clamp((rise-90)/220)*92+20,side=e.face,n=16+floor(clamp(hypot(hx-bx,rise)/420)*7);
    const c1x=bx-side*bow*1.4+18*sin(t*1.1),c1y=by-rise*.45,c2x=hx-side*(120+bow*.9)+12*sin(t*1.5+1),c2y=hy-26+20*sin(t*1.2);
    for(let i=0;i<=n;i++){const u=i/n,w=1-u,a=w*w*w,b=3*w*w*u,d=3*w*u*u,f=u*u*u;v.push(a*hx+b*c2x+d*c1x+f*bx,a*hy+b*c2y+d*c1y+f*by,.7+.42*ease(u*1.6))}
    return v;
  }
  function serpentBody(c,e,t,stone){
    if(painted('shut','wide','hide')){const v=paintedSpine(e,t);spines.set(e,v);hideAlong(c,v,e.face,stone,e.runs?-e.x*e.face*.0:0);return}
    const v=spine(e,t);spines.set(e,v);
    const drawAll=k=>{
      for(let i=v.length-3;i>=0;i-=3){
        const j=max(0,i-3),l=min(v.length-3,i+3),a=atan2(v[j+1]-v[l+1],v[j]-v[l]),flip=cos(a)<0?-1:1;
        c.save();c.translate(v[i],v[i+1]);c.rotate(a);c.scale(v[i+2],v[i+2]*(e.runs?1:flip*e.face*e.face)*.86);put(c,coil(k));c.restore();
      }
      const n=v.length-3;if(e.runs){const a=atan2(v[n+1]-v[n-2],v[n]-v[n-3]);at(c,v[n],v[n+1],a,.8,.7,g=>put(g,tailTip(k)))}
    };
    if(stone<1)drawAll(0);
    if(stone>0){c.globalAlpha=stone;drawAll(1);c.globalAlpha=1}
  }
  function serpentHead(c,s,e,t,stone){
    const g=e.gape,shake=e.eyeAt!=null&&!calm?sin(t*12.2)*.59:0;
    const tilt=tiltOf(e,t);
    const real=painted('shut','wide','hide'),show=ease((g-.22)/.34);
    const one=k=>{
      if(real){
        const a=c.globalAlpha;if(show<1)put(c,headArt('shut',k));
        if(show>0){c.globalAlpha=a*show;put(c,headArt('wide',k));c.globalAlpha=a}
        return;
      }
      at(c,-8,2,g*.62,1,1,q=>put(q,jaw(k)));
      if(!k&&g>.25){c.save();c.globalAlpha*=clamp(g*1.4-.3);const w=sin(t*13);svg(c,`M40 2Q90 ${10+w*5} 128 ${4+w*9}L152 ${-6+w*8}M128 ${4+w*9}L150 ${14+w*10}`,null,'#ff4a77',4);c.restore()}
      at(c,0,0,-g*.30,1,1,q=>put(q,skull(k)));
    };
    c.save();c.translate(e.x-e.face*40+shake,e.y-46);c.scale(e.face*1.02,1.02);c.rotate(tilt);
    if(stone<1)one(0);if(stone>0){c.globalAlpha=stone;one(1);c.globalAlpha=1}
    // The eye is always the brightest thing in the room.
    if(stone<.7){
      const u=e.eyeAt!=null?clamp((t-e.eyeAt)/e.eyeSpan):0,hot=e.rage?'#ff5a4a':real?'#3dffb0':'#b8ff6a',a=real?0:-g*.30;
      const x=46*cos(a)+36*sin(a),y=46*sin(a)-36*cos(a);
      glow(c,x,y,24+u*92,u>0?'#fff27a':hot,.75+.25*u);
      if(real){if(e.rage||u>0){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.45+.4*u;c.fillStyle=e.rage?'#ff3a1a':'#ffe95a';c.beginPath();c.arc(x,y,19,0,TAU);c.fill();c.restore()}c.fillStyle='#04121c';c.beginPath();c.ellipse(x+1.5,y,2.6+1.6*u,13+3*u,0,0,TAU);c.fill();c.fillStyle='#f2fff6';c.beginPath();c.arc(x+5,y-7,2.6,0,TAU);c.fill()}
      else{c.fillStyle='#fffbd0';c.beginPath();c.ellipse(x,y,13,6+3*u,a+.08,0,TAU);c.fill();c.fillStyle='#1a0a10';c.beginPath();c.ellipse(x+1,y,2.4+2*u,6.4,a,0,TAU);c.fill()}
      if(e.throat&&t-e.throat<.7){glow(c,60,12,60*sin(PI*(t-e.throat)/.7),'#86ff3a')}
    }
    c.restore();
  }
  const chunk=i=>bake('chunk'+i,64,56,32,28,c=>{
    const v=[];for(let k=0;k<7;k++){const a=k/7*TAU,r=17+hash(i*9+k)*11;v.push(cos(a)*r*1.15,sin(a)*r)}
    path(c,v,grad(c,-20,-24,16,24,['#d6d1c5','#8d8c8c','#3d4050']),INK,2.2);{const q=new Path2D();q.moveTo(v[0],v[1]);for(let k=2;k<14;k+=2)q.lineTo(v[k],v[k+1]);q.closePath();weave(c,q,i%2?'z-tas':'z-tugla',230,.9,'overlay',i*31,i*17);weave(c,q,i%2?'z-tas':'z-tugla',230,.55,'multiply',i*31,i*17);c.strokeStyle=INK;c.lineWidth=2.6;c.stroke(q)}path(c,[v[0],v[1],v[2],v[3],0,0],'#ffffff30');path(c,[v[8],v[9],v[10],v[11],0,0],'#00000044');grain(c,-16,-14,32,28,10,'#2b2d3a88','#fff6dd66');
  });
  const boulder=i=>painted('rock')?stone(i):chunk(i);
  function chunks(c,x,y,since,seed,n,w,h,G,power=1){
    // Stone that falls, bounces once and stays where it lands.
    for(let i=0;i<n;i++){
      const q=seed*13+i,vx=(hash(q)-.5)*420*power,vy=-(120+hash(q+3)*340)*power,x0=x+(hash(q+5)-.5)*w,y0=y-hash(q+7)*h,g=1300,fl=G-8;
      const land=(-vy+Math.sqrt(vy*vy+2*g*max(0,fl-y0)))/g,u=min(since,land),b=clamp((since-land)/.34);
      const px=x0+vx*u+vx*.13*b,py=y0+vy*u+g*u*u/2-(since>land?24*sin(PI*b):0),k=.42+hash(q+9)*.8;
      if(painted('rock'))at(c,px,min(fl,py)+10-22*k,(hash(q+2)-.5)*(9*(u+b*.2-land-.2)+.3),k,k,z=>put(z,stone(floor(hash(q+4)*6))));
      else at(c,px,min(fl,py),(hash(q+2)-.5)*9*(u+b*.2),k,k,z=>put(z,chunk(floor(hash(q+4)*6))));
    }
  }
  function drawSerpent(c,e,t){
    if(e.hidden||e.shattered||e.L==null)return;
    const stone=e.stoneAt!=null?(e.hp>0?min(ease((t-e.stoneAt)/.45),1-ease((t-e.stoneAt-e.stoneSpan+.3)/.4)):ease((e.progress-.1)/.45)):0;
    // Dead flesh fades; marble does not.
    c.save();if(e.hp<=0)c.globalAlpha=1;c.translate(-e.x,-e.y);
    c.beginPath();c.rect(e.L-400,e.G-1300,2100,1312);c.clip();
    if(e.eyeAt!=null||e.phase===3)glow(c,e.x,e.y-60,190,e.phase===3?'#ff5a3a44':'#d8ff7a44');
    serpentBody(c,e,t,stone);serpentHead(c,null,e,t,stone);
    if(e.hitAt>t-.109){c.globalCompositeOperation='lighter';glow(c,e.x,e.y-50,106,'#fffde6',.56*(1-ease((t-e.hitAt)/.109)))}
    c.restore();
  }
  // Broken cistern columns: tall enough to hide behind, wide enough to stand on.
  const column=()=>bake('column',200,240,100,190,c=>{
    const pillar=pic('c-pillar'),gorgon=pic('medusa-head');
    if(pillar){
      c.drawImage(pillar,62,268,176,430,-30,-128,60,128);
      c.fillStyle=grad(c,-30,0,30,0,['#061018cc','#06101800','#06101800','#061018bb']);c.fillRect(-30,-128,60,128);
      // The capital opens wide enough to stand on.
      c.drawImage(pillar,0,0,293,262,-64,-166,128,46);
    }else{
      path(c,[-27,-140,27,-140,31,0,-31,0],grad(c,-31,0,31,0,['#1b2430','#5d6b70','#d2c7ac','#58605f','#1a222e']),INK,3);
      svg(c,'M-28 -138Q-34 -154 -62 -160H62Q34 -154 28 -138Z','#cdbf9b',INK,2.6);
    }
    svg(c,'M-79 -166H79L70 -154Q40 -148 34 -140H-34Q-40 -148 -70 -154Z',grad(c,0,-166,0,-140,['#f6e9c2','#8d7f5c','#3a3a38']),INK,2.4);
    {const d='M-79 -166H79L70 -154Q40 -148 34 -140H-34Q-40 -148 -70 -154Z';weave(c,d,'z-tas',190,.92,'source-over',20,-40);c.save();c.clip(new Path2D(d));c.fillStyle=grad(c,0,-168,0,-138,['#ffe9b844','#0a1a2000','#04121ccc']);c.fillRect(-80,-168,160,32);c.fillStyle=grad(c,-80,0,80,0,['#04121caa','#04121c00','#04121c00','#04121cbb']);c.fillRect(-80,-168,160,32);for(let i=0;i<9;i++){const x=-70+hash(i+4)*140;c.fillStyle=i%2?'#3c6a3ecc':'#5c8a3a99';c.beginPath();c.ellipse(x,-165+hash(i)*3,6+hash(i+7)*9,2.6,0,0,TAU);c.fill()}c.restore();svg(c,d,null,INK,1.6);line(c,-76,-165,76,-165,'#ffe9b899',1.3)}
    if(gorgon){c.drawImage(gorgon,-56,-71,112,87);c.save();c.globalCompositeOperation='soft-light';c.globalAlpha=.8;c.drawImage(gorgon,-56,-71,112,87);c.restore()}else path(c,[-52,-34,52,-34,58,2,-58,2],'#a89d86',INK,3);
    night(c,-100,-180,100,20,'#0c4a5a44','#ffb04a33','#04121c44');
  },2.4);
  const cracks=n=>bake('cracks'+n,120,190,60,180,c=>{
    const d=['M-8 -150L4 -122L-9 -98L10 -72L-2 -48','M20 -128L6 -104L22 -84M-24 -92L-6 -74L-20 -50L2 -24','M-26 -140L-10 -118M26 -60L8 -44L18 -20M-18 -30L-4 -14'];
    for(let i=0;i<=n;i++){svg(c,d[i],null,'#0a0d1c',5);svg(c,d[i],null,'#ffb46a55',1.3)}
  });
  function columns(c,s,e,t){
    for(const o of e.cols){
      if(o.standing){
        const j=o.hurt>.6&&!calm&&e.phase===3?sin(t*31+o.i*2)*.5:0;
        put(c,column(),o.x+j,e.G);if(o.hurt>.3)put(c,cracks(o.hurt>.9?2:o.hurt>.6?1:0),o.x+j,e.G);
      }else{
        const v=s.time-o.fellAt;
        if(v<.42){const u=v/.42;c.save();c.translate(o.x+o.dir*20,e.G);c.rotate(o.dir*u*u*1.1);put(c,column(),-o.dir*20,0);c.restore()}
        else{c.save();c.beginPath();c.moveTo(o.x-200,e.G+14);for(let i=0;i<=16;i++)c.lineTo(o.x-64+i*8,e.G-30-hash(i*5+o.i)*34*sin(PI*i/16));c.lineTo(o.x+200,e.G+14);c.clip();put(c,column(),o.x,e.G);c.restore()}
        chunks(c,o.x,e.G,v,o.i+3,16,90,150,e.G,.8);
      }
    }
  }
  function foam(c,x,G,at0,big,t,s){
    const v=s.time-at0;if(v<0||v>.95)return;const f=1-v/.95;
    // Three painted moments of the same water dissolve into each other.
    const u=v/.95,k=big**.8,lift=.55+.45*sin(PI*min(1,u*1.2+.16));
    for(let n=0;n<3;n++){
      const m=clamp(1-abs(u-[.10,.34,.68][n])/[.26,.30,.34][n]);if(m<=0)continue;
      c.globalAlpha=min(1,m*1.35)*(n===2?min(1,f*2.2):[.55,.8][n]);
      at(c,x,G+5+(n===2?26*u:0),0,k*(.86+.34*u),k*lift*(n===2?.86:1),g=>put(g,spray(n)));
    }
    for(let i=0;i<16;i++){const vx=(hash(i+3)-.5)*460*big,vy=-(230+hash(i+8)*400)*big**.5,px=x+vx*v,py=G+vy*v+720*v*v;if(py>G+4)continue;glow(c,px,py,4+hash(i)*7,i%3?'#8fe6dc':'#f2fffb',f)}
    c.globalAlpha=f*.9;const fw=(150+230*u)*k;c.drawImage(froth(1).cv,x-fw/2,G-14,fw,26);
    c.globalAlpha=1;
  }
  function boil(c,b,G,t,s){
    if(!b||s.time>b.until)return;const u=clamp((s.time-b.at)/(b.until-b.at)),k=b.big||1;
    glow(c,b.x,G,(60+80*u)*k,'#4affd0',.35+.4*u);
    for(let i=0;i<3;i++){const v=(t*1.1+i/3)%1,w=(70+150*v)*k;c.globalAlpha=(1-v)*(.35+.6*u);c.drawImage(froth(1).cv,b.x-w/2,G-9-6*u,w,22)}
    c.strokeStyle='#c9fff0';for(let i=0;i<0;i++){const v=(t*1.4+i/3)%1;c.globalAlpha=(1-v)*(.4+.6*u);c.lineWidth=2.4;c.beginPath();c.ellipse(b.x,G-2,(18+70*v)*k,(4+10*v)*k,0,0,TAU);c.stroke()}
    for(let i=0;i<12;i++){const v=(t*(1.3+hash(i))+hash(i+5))%1,x=b.x+(hash(i+2)-.5)*110*k,r=(3+hash(i)*6)*(.5+u);c.globalAlpha=1-v;glow(c,x,G-4-v*40*u*k,r*2.1*(1-v*.4),i%3?'#8fe6dc':'#f2fffb',.9)}
    c.globalAlpha=1;
  }
  function serpentBack(c,s,e,wx,t){
    veil(c,e,wx,'#02131c','#062a2c',.5*e.shade+.12);
    // A long back rolls through the dark water behind the columns.
    if((e.hidden||e.phase===2)&&e.hp>0){
      const sw=e.swim?clamp((s.time-e.swim.at)/e.swim.span):(t*.11+.2)%1,x=e.L-200+sw*1700;
      c.save();c.beginPath();c.rect(wx-90,e.G-420,1460,420-10);c.clip();c.globalAlpha=e.swim?.95:.55;
      if(painted('hide')){const v=[];for(let i=0;i<=52;i++){const q=i*.17-t*2.2,u=i/52;v.push(x-i*18,e.G+34-88*max(-.2,sin(q)),92*(1-.55*u*u))}hideAlong(c,v,1,0,0)}
      else for(let i=0;i<20;i++){const q=i*.42-t*2.2,px=x-i*46,py=e.G+18-74*max(0,sin(q));at(c,px,py,-.75*cos(q),.86,.8,g=>put(g,coil(0)))}
      c.restore();
    }
    columns(c,s,e,t);
  }
  function serpentFront(c,s,e,wx,t){
    const G=e.G,ink='#4dffb4',pale='#eafff0';
    for(const h of e.haz){
      const q=age(s,h);
      if(h.kind==='bite'){
        if(q<0){const u=clamp(1+q/h.tell),y=h.y??G,x0=e.x+e.face*70,x1=h.to??s.p.x,d=e.face;
          c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.2+.3*u;path(c,[x0,e.y-20,x1+d*60,y-6,x1-d*50,y-6],'#ff6a4a');c.restore();
          c.globalAlpha=.5+.5*u;for(const k of [-1,1]){const g=62-26*u;path(c,[x1+k*(g+20),y-34,x1+k*g,y-3,x1+k*(g-16),y-3],null,INK,7,true);path(c,[x1+k*(g+20),y-34,x1+k*g,y-3,x1+k*(g-16),y-3],null,u>.7?'#ffffff':'#ff8a5c',3.4,true)}
          c.globalAlpha=1;if(q>-.2)glint(c,e.x+e.face*62,e.y-44,34,sin(PI*(1+q/.2)),'#ffe28a')}
      }else if(h.kind==='glob'){
        const u=clamp(1+q/h.tell);
        if(q<0){const x=mix(h.x0,h.x,u),y=mix(h.y0,h.y-8,u)-190*sin(PI*u);
          c.globalAlpha=.4+.5*u;c.strokeStyle=INK;c.lineWidth=6;c.beginPath();c.ellipse(h.x,h.y-2,46,8,0,0,TAU);c.stroke();c.strokeStyle='#8dff4a';c.lineWidth=2.6;c.stroke();c.beginPath();c.ellipse(h.x,h.y-2,46*u,8*u,0,0,TAU);c.fillStyle='#8dff4a55';c.fill();c.globalAlpha=1;
          glow(c,x,y,44,'#7dff3a');for(let i=3;i>=0;i--){const w=max(0,u-i*.045),gx=mix(h.x0,h.x,w),gy=mix(h.y0,h.y-8,w)-190*sin(PI*w);c.beginPath();c.arc(gx,gy,13-i*2.6,0,TAU);c.fillStyle=i?'#4fbd34':'#d9ff8a';c.fill();if(!i){c.strokeStyle='#16431f';c.lineWidth=2.4;c.stroke()}}
        }else{const f=1-clamp(q/(h.live+h.fade));c.globalAlpha=f;for(let i=0;i<9;i++){const a=-PI*(i+.5)/9,r=20+110*(1-f);line(c,h.x+cos(a)*r*.6,h.y-4+sin(a)*r*.7,h.x+cos(a)*r,h.y-4+sin(a)*r+60*(1-f)**2,'#b8ff5a',5*f+1)}c.globalAlpha=1}
      }else if(h.kind==='pool'){
        const f=clamp(1-(q-h.live)/h.fade)*min(1,q*8);c.globalAlpha=.9*f;c.beginPath();c.ellipse(h.x,G-2,50,8,0,0,TAU);c.fillStyle='#2f8a2e';c.fill();c.strokeStyle='#d0ff7a';c.lineWidth=2.4;c.stroke();glow(c,h.x,G-8,64,'#7dff3a',.6*f);
        for(let i=0;i<5;i++){const v=(t*1.5+i*.23)%1;c.globalAlpha=f*(1-v);c.beginPath();c.arc(h.x-38+i*19,G-4-v*24,3+3*v,0,TAU);c.strokeStyle='#e6ffb0';c.lineWidth=1.6;c.stroke()}c.globalAlpha=1;
      }else if(h.kind==='tail'){
        const d=h.dir;
        if(q<0){const u=clamp(1+q/h.tell),x0=d>0?e.L:e.R;boil(c,{x:x0+d*36,at:h.at,until:h.at+h.tell,big:1.2},G,t,s);
          c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.14+.2*u;c.fillStyle=ink;c.fillRect(e.L,G-54,1280,54);c.restore();
          for(let i=0;i<13;i++){const v=(i+((t*2.4)%1))/13;if(v>u*1.3)continue;const x=x0+d*1280*v;c.globalAlpha=.8*sin(PI*min(1,v+.12))*u;path(c,[x-d*12,G-38,x+d*4,G-27,x-d*12,G-16],null,pale,3,true)}c.globalAlpha=1;
          line(c,e.L,G-54,e.R,G-54,'#4dffb466',1.5)}
        else{const f=q<h.live?1:1-clamp((q-h.live)/h.fade);c.globalAlpha=f;
          if(painted('hide')){const v=[];for(let i=0;i<=34;i++){const u=i/34,r=u*600;v.push(h.x-d*(r-6),G-24-9*sin(r*.017-t*16)-10*u,mix(10,74,ease(u*1.7)))}hideAlong(c,v,d,0,-h.x*d)}
          else{for(let i=13;i>=0;i--){const x=h.x-d*(i*42+20),y=G-20-10*sin(i*.7-t*16),k=.36+min(.44,i*.05);at(c,x,y,.16*sin(i*.7-t*16),k*d,k,g=>put(g,coil(0)))}
          at(c,h.x-d*20,G-24,.1*sin(t*22),.62*d,.72,g=>put(g,tailTip(0)))}
          for(let i=0;i<5;i++)at(c,h.x-d*(i*60-10),G+4,0,d*.5,.34*(1-i*.13)*(.8+.3*hash(i+floor(t*14))),g=>put(g,spray((i+floor(t*14))%3)));c.globalAlpha=1}
      }else if(h.kind==='gaze'){
        const u=clamp(1+q/h.tell),on=q>=0,f=on?1-clamp((q-h.live)/h.fade):1;
        const tilt=tiltOf(e,t)+(painted('shut','wide','hide')?0:-.3*e.gape);
        const ex=e.x+e.face*(1.02*(46*cos(tilt)+36*sin(tilt))-40);
        const ey=e.y-46+1.02*(46*sin(tilt)-36*cos(tilt)),tint=e.rage?'#ff8a5a':'#fff27a';
        // Dust picks up the light first. Keep the brightest edge on
        // the water and leave the runner visible through the shaft.
        c.save();c.globalCompositeOperation='lighter';
        const rays=grad(c,ex,ey,ex,G,[tint+'bc',tint+'35',tint+'28',tint+'4a',tint+'e0']);
        for(const [a0,b0] of h.zones){
          const a=clamp(a0,e.L-40,e.R+40),b=clamp(b0,e.L-40,e.R+40);if(b-a<2)continue;
          c.globalAlpha=on?.51*f:.08+.24*u*u;path(c,[ex,ey,b,G,a,G],rays);
          const weight=on?f:.27+.54*u;
          c.globalAlpha=.47*weight;
          for(const x of [a,b])window.RainFeel?.beam(c,ex,ey,x,G-3,tint,u,t,.59);
          if(!calm)for(let i=0;i<10;i++){
            const v=(hash(i+3)+t*(on?.81:.33))%1;
            const x=mix(a,b,hash(i+75)),l=max(0,v-(on?.027:.014));
            c.globalAlpha=weight*sin(PI*v)*(.35+.57*hash(i));
            line(c,mix(ex,x,l),mix(ey,G,l),mix(ex,x,v),mix(ey,G,v),'#fff9ba',1.1+hash(i+23));
          }
          c.globalAlpha=weight;window.RainFeel?.beam(c,a,G-2,b,G-2,tint,u,t,on?1.72:1,true);
        }
        c.restore();
        // The shade behind each column is the refuge.
        const shade=grad(c,0,G-136,0,G,['#10244300','#08163765','#07224a95']);
        for(const o of e.cols)if(o.standing){
          const [a,b]=h.dir>0?[o.x+24,o.x+176]:[o.x-176,o.x-24];
          c.globalAlpha=(.35+.54*u)*f;path(c,[a,G-136,b,G-136,b,G,a,G],shade);
          window.RainFeel?.beam(c,a+4,G-3,b-4,G-3,'#58c8ff',u,t,1.25,true);
          const x=(a+b)/2,y=G-26-3*sin(t*6);
          path(c,[x-9,y-8,x,y,x+9,y-8],null,'#b6ecff',3,true);c.globalAlpha=1;
        }
        if(on)glow(c,ex,ey,164,tint,.79*f);
        else{
          glow(c,ex,ey,50+76*u,tint,.64);
          for(let i=0;i<10;i++){
            const v=(t*1.6+i/10)%1,a=i*2.4;c.globalAlpha=v*u;
            line(c,ex+cos(a)*130*(1-v),ey+sin(a)*130*(1-v),ex+cos(a)*110*(1-v),ey+sin(a)*110*(1-v),'#fffbd0',2);
          }
          c.globalAlpha=1;
        }
      }else if(h.kind==='breach'){
        if(q<0){const u=clamp(1+q/h.tell);lane(c,h,q,h.low?G:G-166*clamp(e.water),'#ffb04a','#fff0c4');c.globalAlpha=u;glint(c,h.x-24,G-18-20*u,18*u,u,'#b8ff6a');glint(c,h.x+24,G-18-20*u,18*u,u,'#b8ff6a');c.globalAlpha=1}
      }else if(h.kind==='stone'){
        lane(c,h,q,G,'#ffb27a','#fff0d8');const u=clamp(1+q/.42);if(u>0&&q<0)at(c,h.x,mix(G-620,G-30,u*u),h.seed+q*4,1.7,1.7,g=>put(g,boulder(h.seed%6)));else if(q>=0){c.globalAlpha=1-clamp((q-.25)/.45);chunks(c,h.x,G-20,q,h.seed,6,40,20,G,.7);c.globalAlpha=1}
      }else if(h.kind==='charge'&&q<0){
        const u=clamp(1+q/h.tell),d=h.dir,x0=d>0?e.L:e.R;
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.12+.24*u;c.fillStyle='#ff6a3a';c.fillRect(e.L,G-84,1280,84);c.restore();
        for(let i=0;i<11;i++){const v=(i+(t*3)%1)/11,x=x0+d*1280*v;c.globalAlpha=u*sin(PI*min(1,v+.1));path(c,[x-d*24,G-66,x+d*6,G-42,x-d*24,G-18],null,'#ffcf9a',4.4,true)}c.globalAlpha=1;
        const ey=G-80;glow(c,x0+d*20,ey,120*u,'#ff5a3a');glint(c,x0+d*30,ey,40*u,u,'#ffd27a');
      }
    }
    if(e.wake&&s.time<e.wake.until){
      // A crest of bronze fins cuts the boards on its way to him.
      const u=(s.time-e.wake.at)/(e.wake.until-e.wake.at),d=e.wake.x1<e.wake.x0?-1:1,x=mix(e.wake.x0,e.wake.x1,ease(u));
      for(let i=0;i<8;i++){const px=x-d*i*34,k=.5+.5*sin(i*.9-t*13);if((px-e.wake.x0)*d<-20)continue;
        path(c,[px-d*22,G+3,px-d*8,G-(17+16*k)*(1-i*.07),px+d*12,G+3],'#d58f45',INK,2.2);path(c,[px-d*12,G+2,px-d*7,G-(12+12*k)*(1-i*.07),px+d*2,G+2],'#ffe6a8');}
      glow(c,x,G-6,110,'#4affd0',.8);for(let i=0;i<4;i++)at(c,x-d*(i*52-8),G+4,0,d*.42,.24*(1-i*.16)*(.8+.4*hash(i+floor(t*14))),g=>put(g,spray((i+floor(t*14))%3)));
    }
    boil(c,e.boil,G-(e.water>.1?40*e.water:0),t,s);
    if(e.splash)foam(c,e.splash.x,G-(e.water>.1?40*e.water:0),e.splash.at,e.splash.big,t,s);
    // A ring of foam where the body leaves the floor.
    if(!e.hidden&&!e.shattered&&!e.runs)for(let i=0;i<2;i++){const w=170+i*54+9*sin(t*3+i*2);c.globalAlpha=.85-.4*i;c.drawImage(froth(1).cv,e.ax-w/2,G-10+i*3,w,20)}c.globalAlpha=1;
    if(e.water>.01){
      const top=G+12-54*e.water,w0=wx-90,w1=wx+1370;
      const wave=x=>top+5*sin(x*.013+t*2.3)+3*sin(x*.031-t*3.1);
      c.beginPath();c.moveTo(w0,G+420);for(let x=w0;x<=w1;x+=20)c.lineTo(x,wave(x));c.lineTo(w1,G+420);c.closePath();
      c.save();c.clip();c.globalAlpha=.93;c.drawImage(bake('deep',4,256,0,0,g=>{g.fillStyle=grad(g,0,0,0,256,['#49b8ac99','#0f6468dd','#083f4cf2','#052833','#031822']);g.fillRect(0,0,4,256)},1).cv,w0,top-10,w1-w0,300);
      const ray=bake('ray',160,240,0,0,g=>{g.transform(1,0,-.42,1,100,0);g.fillStyle=grad(g,0,0,58,0,['#8ffff000','#8ffff0aa','#8ffff000']);g.fillRect(0,0,58,240);g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='destination-in';g.fillStyle=grad(g,0,0,0,240,['#ffffffff','#ffffff00']);g.fillRect(0,0,160,240)},1);
      for(let i=0;i<7;i++){const x=w0+((i*217+t*22*(i%2?1:-1))%1460+1460)%1460;c.globalAlpha=.28+.14*sin(t*2+i);c.drawImage(ray.cv,x-100,top,220,230)}c.restore();c.globalAlpha=1;
      c.globalAlpha=.9;{const f=froth(),q=f.cv.width/512;for(let x=w0;x<w1;x+=32){const y0=wave(x),m=(wave(x+32)-y0)/32;c.save();c.translate(x,y0);c.transform(1,m,0,1,0,0);c.drawImage(f.cv,min(479,((x+t*26)%512+512)%512)*q,0,33*q,f.cv.height,0,-12,33,24);c.restore()}}
      c.globalAlpha=.6;for(const [o,ink2,w] of [[1,'#bff3ea',1.4],[9,'#54d8c8',1.4],[24,'#2a9a98',1.2]]){c.beginPath();for(let x=w0;x<=w1;x+=20)c.lineTo(x,wave(x+o*7)+o);c.strokeStyle=ink2;c.lineWidth=w;c.stroke()}
      c.globalAlpha=.7;for(let i=0;i<26;i++){const x=w0+((hash(i)*1460+t*(50+hash(i+4)*70))%1460),y=wave(x)+12+hash(i+9)*90;line(c,x,y,x+18+hash(i)*30,y+1,i%4?'#8ff5e055':'#ffd27a77',1.8)}c.globalAlpha=1;
    }
    if(e.phase===3&&e.hp>0&&!calm)for(let i=0;i<16;i++){const v=(t*(.35+hash(i)*.5)+hash(i+3))%1,x=wx+hash(i+6)*1280;c.globalAlpha=.55*(1-v);line(c,x,G-560+v*560,x+2,G-552+v*560,'#d6cbb0',2.2)}c.globalAlpha=1;
    if(e.mirror&&s.time-e.mirror<.4){const u=(s.time-e.mirror)/.4;c.save();c.globalCompositeOperation='lighter';c.globalAlpha=1-u;line(c,s.p.x,s.p.y-70,e.x,e.y-80,'#fff27a',26*(1-u)+4);line(c,s.p.x,s.p.y-70,e.x,e.y-80,'#ffffff',9*(1-u)+2);glow(c,e.x,e.y-80,220,'#fff6b0');c.restore()}
    if(e.shattered){
      const v=s.time-e.shattered,b=spines.get(e);
      if(b)for(let i=0;i<b.length;i+=3)if(b[i+1]<G+20)chunks(c,b[i],b[i+1]+20,max(0,v-.19*i/b.length),i,4,60,46,G,1);
      chunks(c,e.x,e.y-20,v,77,14,150,90,G,1.15);
      if(v<.55)glow(c,e.x,e.y-60,236*(1-v/.55),'#fff3c0',.65);
      // The eye lands last and stays lit.
      const y=min(G-14,e.y-80-300*v+900*v*v),a=1-clamp((v-1.2)/.6);c.globalAlpha=a;glow(c,e.x+40*min(1,v),y,54,'#d8ff7a');c.fillStyle='#fffbd0';c.beginPath();c.arc(e.x+40*min(1,v),y,9,0,TAU);c.fill();c.globalAlpha=1;
    }
  }
  // ==== THE EMPEROR ============================================================
  const GOLD=['#fff3c0','#eab052','#9a5426','#4a1f1c'],PORPHYRY=['#8a3050','#571a38','#2b0d24','#150a1c'];
  const greatsword=()=>bake('greatsword',44,214,22,18,c=>{
    // Point down, hilt up: y=0 is the pommel.
    const steel='M-9 44H9L7.5 160L0 192L-7.5 160Z';svg(c,steel,grad(c,-9,0,9,0,['#2a4a66','#8fb4c8','#e8f6fb','#56728a','#1c3048']));weave(c,steel,'z-demir',70,.85,'overlay');weave(c,steel,'z-demir',70,.35,'multiply');
    path(c,[-1.8,48,1.8,48,1.2,150,0,158,-1.2,150],'#16283caa');for(let i=0;i<7;i++)svg(c,`M-3 ${62+i*13}q3 -5 6 0q-3 5 -6 0`,null,'#e0b060aa',1);line(c,-7.4,50,-6,158,'#7fe9ff99',1.4);line(c,6.6,50,5.6,158,'#ffd9a099',1.2);svg(c,steel,null,INK,2);
    {const d='M-21 32Q-12 38 0 33Q12 38 21 32L17 45Q8 41 0 48Q-8 41 -17 45Z';svg(c,d,grad(c,-20,30,18,48,['#6a3318','#e8b45c','#fff0c0','#9a5426','#3a1a14']));weave(c,d,'z-mermer',70,.8);svg(c,d,null,INK,1.8)}c.fillStyle='#d81f4c';c.beginPath();c.arc(0,39,3.4,0,TAU);c.fill();c.strokeStyle=INK;c.lineWidth=1.2;c.stroke();path(c,[-4,4,4,4,4,36,-4,36],'#571a38',INK,1.6);
    for(let i=0;i<4;i++)line(c,-4,10+i*7,4,13+i*7,'#eab052',1.6);c.beginPath();c.arc(0,0,7,0,TAU);c.fillStyle='#eab052';c.fill();c.strokeStyle=INK;c.lineWidth=2;c.stroke();
  });
  const throne=()=>bake('throne',900,640,450,620,c=>{
    const stone=grad(c,-300,0,300,0,['#0f0b1c','#2c2036','#4d3548','#6a4a55','#43303f','#201628','#0d0a18']);
    const slab=(d,size,w=4)=>{svg(c,d,stone);weave(c,d,'z-mermer',size,.9);svg(c,d,null,INK,w)};
    slab('M-330 0L-306 -44H306L330 0Z',520);slab('M-292 -44L-276 -84H276L292 -44Z',520);slab('M-254 -84L-240 -120H240L254 -84Z',520);
    for(const y of [-44,-84,-120])line(c,y<-100?-240:y<-60?-276:-306,y,y<-100?240:y<-60?276:306,y,'#d79a49aa',2.2);
    slab('M-206 -120V-430Q-206 -570 0 -612Q206 -570 206 -430V-120Z',620,5);
    const inner='M-158 -120V-424Q-158 -528 0 -566Q158 -528 158 -424V-120Z';
    svg(c,inner,grad(c,0,-566,0,-120,['#5a1230','#360a22','#12060f']));weave(c,inner,'z-cini',150,.34,'soft-light');weave(c,inner,'z-cini',150,.22,'multiply');
    c.save();c.clip(new Path2D(inner));for(let i=0;i<31;i++){const a=-PI*(i+.5)/31;path(c,[cos(a)*54,-410+sin(a)*54,cos(a-.03)*210,-410+sin(a-.03)*210,cos(a+.03)*210,-410+sin(a+.03)*210],i%2?'#eab05230':'#0a061255')}
    c.fillStyle=grad(c,-158,0,158,0,['#000000cc','#00000000','#00000000','#000000cc']);c.fillRect(-160,-570,320,460);c.restore();svg(c,inner,null,'#d79a49',5);svg(c,inner,null,'#fff0b055',1.4);
    for(let r=0;r<2;r++)for(let i=0;i<46;i++){const a=-PI*(i+.5)/46,q=168+r*13;c.fillStyle=['#eab052','#2f6f8a','#8a3050','#f7e2a8'][(i*3+r)%4];c.fillRect(cos(a)*q-4,-424+sin(a)*q*.96-4,7,7)}
    for(const d of [-1,1]){
      c.save();c.scale(d,1);slab('M206 -120H262L254 -470L232 -552L210 -470Z',400);
      for(let i=0;i<8;i++){svg(c,`M234 ${-146-i*38}l15 18 -15 18 -15 -18Z`,i%2?'#a4703f':'#5a1a34',INK,1.4);svg(c,`M234 ${-146-i*38}l15 18H219Z`,'#ffffff22')}
      svg(c,'M232 -552L220 -574Q216 -600 232 -622Q248 -600 244 -574Z',grad(c,216,0,248,0,GOLD),INK,2.6);
      // Arm rests carry the braziers.
      slab('M176 -120V-196H270L284 -120Z',300);path(c,[168,-208,276,-208,270,-194,176,-194],grad(c,168,0,276,0,GOLD),INK,2.4);
      c.restore();
    }
    for(let i=0;i<15;i++){const x=-301+i*43;svg(c,`M${x-12} -6V-26Q${x} -40 ${x+12} -26V-6Z`,'#0a0612','#d79a4966',1.8)}
    svg(c,'M-150 -560L-112 -500L-134 -462L-84 -392M186 -480L166 -420L190 -372',null,'#050309',6);svg(c,'M-148 -558L-110 -500L-131 -462',null,'#ff7a3a55',1.6);
    night(c,-450,-620,450,20,'#1a2a6a55','#1a2a6a55','#07040cbb');
  },1.3);
  const colossus=()=>bake('colossus',820,700,410,660,c=>{
    const plate=(d,cols,x0,x1,tex,size,a=.8,w=3)=>{svg(c,d,grad(c,x0,-420,x1,-40,cols));if(tex)weave(c,d,tex,size,a);svg(c,d,null,INK,w)};
    const STEEL=['#c9d8e2','#5f7489','#1f2d44','#0a1020'];
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      // A brocade kaftan falls like a cliff on either side of the ribs.
      const robe='M34 0L52 -250L188 -330L262 -206L318 0Z';
      svg(c,robe,grad(c,40,-300,318,0,['#8a2146','#5a1236','#2b0a22','#12060f']));weave(c,robe,'z-cini',120,.5,'soft-light');weave(c,robe,'z-cini',120,.2,'multiply');
      c.save();c.clip(new Path2D(robe));for(let i=0;i<7;i++){const x=76+i*36;svg(c,`M${x} 6Q${x-6} -130 ${x-6+i*4} -300L${x+10+i*4} -300Q${x+14} -130 ${x+22} 6Z`,i%2?'#00000066':'#ff8aa81c')}c.restore();
      svg(c,robe,null,INK,4);svg(c,'M52 -246L38 -4',null,'#eab052',8);svg(c,'M52 -246L38 -4',null,'#fff3c0',2);
      // Pauldrons: iron scales under a gold crest of blades.
      plate('M84 -262Q170 -300 262 -254Q306 -226 320 -164Q262 -206 180 -204Z',STEEL,90,320,'z-demir',230,1);
      plate('M78 -290Q166 -338 252 -294Q300 -262 306 -204Q246 -244 166 -240Z',STEEL,90,310,'z-demir',230,1);
      plate('M70 -318Q150 -392 244 -346Q296 -310 296 -246Q236 -288 158 -280Z',GOLD,70,300,'z-mermer',300,.9);
      for(let i=0;i<8;i++){const a=i/7,x=104+a*176,y=-338+a*a*66;svg(c,`M${x} ${y}L${x+14+a*22} ${y-46+a*14}L${x+22} ${y+10+a*8}Z`,grad(c,x,y-40,x+20,y,['#fff3c0','#a4642c']),INK,2)}
      for(let i=0;i<8;i++){const x=112+i*23,y=-282+i*i*.75;c.beginPath();c.arc(x,y,4,0,TAU);c.fillStyle='#ffe9a8';c.fill();c.strokeStyle=INK;c.lineWidth=1.6;c.stroke()}
      c.restore();
    }
    const cage='M-108 -326Q0 -358 108 -326L96 -150L50 -66H-50L-96 -150Z';
    svg(c,cage,grad(c,0,-340,0,-60,['#141b30','#07091a']));weave(c,cage,'z-demir',120,.7);svg(c,cage,null,INK,4);
    for(const s of [-1,1])for(let i=0;i<5;i++){c.save();c.scale(s,1);const y=i*42,d=`M7 ${-306+y}Q68 ${-326+y} ${104-i*9} ${-290+y}L${100-i*9} ${-264+y}Q64 ${-298+y} 7 ${-280+y}Z`;svg(c,d,grad(c,0,-320+y,30,-260+y,['#fff0b8','#d8953f','#7a3a1e','#2c1016']));weave(c,d,'z-mermer',200,.8);svg(c,d,null,INK,2.8);svg(c,`M10 ${-303+y}Q66 ${-320+y} ${98-i*9} ${-288+y}`,null,'#fffbe0aa',1.8);c.restore()}
    const belt='M-126 -72H126L142 -24H-142Z';svg(c,belt,grad(c,-140,0,140,0,['#3a1418','#d8953f','#fff0b8','#d8953f','#3a1418']));weave(c,belt,'z-mermer',200,.8);svg(c,belt,null,INK,3.4);
    for(let i=-4;i<=4;i++){svg(c,`M${i*28} -66l11 18 -11 18 -11 -18Z`,i%2?'#1f7f92':'#b01e44',INK,2);svg(c,`M${i*28} -66l11 18H${i*28-11}Z`,'#ffffff55')}
    // Aventail of rings, war mask, and a crown made of drawn swords.
    const mail='M-70 -430Q-94 -360 -96 -314Q0 -286 96 -314Q94 -360 70 -430Z';svg(c,mail,grad(c,-96,0,96,0,['#0a1020','#33455f','#6c8399','#1f2d44','#0a1020']));
    c.save();c.clip(new Path2D(mail));for(let y=-426;y<-292;y+=9)for(let x=-100+(y/9&1)*5;x<100;x+=10)svg(c,`M${x} ${y}a4.6 4.6 0 0 0 9 0`,null,'#c9d8e288',1.5);c.restore();svg(c,mail,null,INK,3);
    const helm='M-66 -398Q-78 -470 -58 -512Q0 -548 58 -512Q78 -470 66 -398L44 -352L0 -334L-44 -352Z';
    svg(c,helm,grad(c,-70,-520,64,-340,['#c9d8e2','#5f7489','#1f2d44','#070b18']));weave(c,helm,'z-demir',90,.8);svg(c,helm,null,INK,4);
    // The gilded face is a mask bolted on; darkness looks out of it.
    const face='M-46 -474L-14 -462L0 -486L14 -462L46 -474L50 -420L34 -376L0 -350L-34 -376L-50 -420Z';
    svg(c,face,grad(c,-50,-480,46,-350,['#fff3c8','#e0a14a','#8f4c22','#3a161a']));weave(c,face,'z-mermer',160,.95);svg(c,face,null,INK,3.4);
    for(const s of [-1,1]){c.save();c.scale(s,1);
      svg(c,'M5 -446L46 -462L42 -432L14 -424Z','#050309',INK,2);svg(c,'M4 -452L50 -470L48 -460L8 -442Z',grad(c,0,-470,50,-440,GOLD),INK,2);
      svg(c,'M10 -418L38 -424L30 -386L14 -392Z','#3a161a88');svg(c,'M44 -420L30 -380L6 -364',null,'#fff3c088',2);svg(c,'M4 -372L34 -384',null,'#fff3c066',1.6);c.restore()}
    svg(c,'M0 -482L-7 -404L0 -396L7 -404Z',grad(c,-7,0,7,0,['#fff3c8','#8f4c22']),INK,2);svg(c,'M-20 -384L0 -380L20 -384L13 -375H-13Z','#050309',INK,1.6);
    svg(c,'M26 -478L14 -446L30 -418L18 -390L32 -368',null,'#07030a',5);svg(c,'M27 -476L16 -446L31 -418',null,'#ff7a3a',1.8);
    for(const i of [-4,4,-3,3,-2,2,-1,1,0]){
      const x=i*17,h=112-abs(i)*13,q=i*7;
      svg(c,`M${x-9} ${-506+abs(i)*3}L${x+q-4} ${-506-h}L${x+q+1} ${-520-h}L${x+q+6} ${-506-h}L${x+9} ${-506+abs(i)*3}Z`,grad(c,x-9,0,x+10,0,['#7a3a1e','#fff3c8','#e0a14a','#4a1f1c']),INK,2.4);line(c,x,-510,x+q+1,-506-h,'#ffffff99',1.4);
    }
    const band='M-72 -486Q0 -530 72 -486L70 -510Q0 -556 -70 -510Z';svg(c,band,grad(c,-72,0,72,0,['#4a1f1c','#e0a14a','#fff3c8','#e0a14a','#4a1f1c']));weave(c,band,'z-mermer',160,.8);svg(c,band,null,INK,3);
    for(let i=-3;i<=3;i++){const x=i*20,y=-522+i*i*2.6;svg(c,`M${x} ${y-9}L${x+7} ${y}L${x} ${y+9}L${x-7} ${y}Z`,i%2?'#27a7bb':'#d81f4c',INK,1.8);svg(c,`M${x} ${y-9}L${x+7} ${y}H${x-7}Z`,'#ffffff66')}
    night(c,-410,-660,410,20,'#2a46a066','#ff6a2a44','#07040cee');
  },1.7);
  const fist=()=>bake('fist',230,250,115,225,c=>{
    const plate=(d,cols,x0,y0,x1,y1,size=90,a=1,w=3.4)=>{svg(c,d,grad(c,x0,y0,x1,y1,cols));weave(c,d,'z-demir',size,a);svg(c,d,null,INK,w)};
    const ST=['#e2edf4','#7d93a8','#2c3b54','#0a1020'];
    const cuff='M-58 -200H58L74 -138H-74Z';svg(c,cuff,grad(c,-74,0,74,0,['#3a1418','#d8953f','#fff0b8','#a45c28','#2c1016']));weave(c,cuff,'z-mermer',170,.9);svg(c,cuff,null,INK,4);
    for(let i=-2;i<=2;i++){svg(c,`M${i*25} -190l9 19 -9 19 -9 -19Z`,i%2?'#1f7f92':'#b01e44',INK,2);svg(c,`M${i*25} -190l9 19h-18Z`,'#ffffff55')}
    plate('M-78 -138Q-98 -80 -90 -30Q-60 4 0 4Q60 4 90 -30Q98 -80 78 -138Z',ST,-60,-140,50,10,110);
    svg(c,'M-70 -128L70 -128L84 -86H-84Z','#ffffff18');
    for(let i=0;i<4;i++){const x=-86+i*43.5;
      plate(`M${x} -70Q${x+2} -104 ${x+22} -106Q${x+42} -104 ${x+42} -70L${x+38} -14Q${x+21} 6 ${x+4} -14Z`,ST,x,-104,x+40,0,70,.9,3);
      svg(c,`M${x+3} -52L${x+21} -44L${x+39} -52`,null,'#050a16cc',4);svg(c,`M${x+4} -50L${x+21} -41L${x+38} -50`,null,'#ffffff44',1.4);
      svg(c,`M${x+21} -122L${x+33} -98L${x+21} -80L${x+9} -98Z`,grad(c,x+9,-122,x+33,-80,GOLD),INK,2.4);svg(c,`M${x+21} -122L${x+33} -98L${x+21} -100Z`,'#ffffff88')}
    plate('M-88 -112Q-114 -88 -100 -44L-62 -30Q-50 -68 -64 -108Z',ST,-114,-110,-60,-30,80);
    night(c,-115,-225,115,25,'#2a46a055','#ff7a2a55','#07040caa');
  });
  const armor1=()=>bake('armseg',90,84,45,42,c=>{path(c,[-34,-34,34,-34,40,30,-40,30],grad(c,-40,0,40,0,['#101a33','#6c8399','#d7e6ee','#4a5e78','#0f1730']),INK,3);path(c,[-38,18,38,18,42,36,-42,36],grad(c,-40,0,40,0,['#4a1f1c','#eab052','#fff3c0','#9a5426']),INK,2.4);weave(c,'M-34 -34H34L40 30H-40Z','z-demir',80,1);svg(c,'M-34 -34H34L40 30H-40Z',null,INK,3);night(c,-45,-42,45,42,'#2a46a055','#ff7a2a33')});
  function halo(c,s,e,x,y,r,t){
    // Eleven blades in a slow wheel. They point at the deck before they fall.
    const h=e.haloAt!=null?s.time-e.haloAt:9,down=clamp(h/.5)*(1-clamp((h-2.4)/.8));
    glow(c,x,y,r*1.5,'#ff9a3a44');c.strokeStyle='#eab05288';c.lineWidth=3;c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();c.lineWidth=1.4;c.beginPath();c.arc(x,y,max(0,r-9),0,TAU);c.stroke();
    for(let i=0;i<11;i++){const a=-PI/2+i*TAU/11+t*.12,q=r+16+14*down,gone=down>.6&&h>.5&&h<2.1;c.globalAlpha=gone?.15:1;at(c,x+cos(a)*q,y+sin(a)*q,mix(a-PI/2+PI,0,0)+down*.0,r/330,r/330,g=>put(g,greatsword()));c.globalAlpha=1}
  }
  function drawColossus(c,s,e,t){
    const rise=e.rise??1,col=e.collapse!=null?s.time-e.collapse:-1,G=e.G,C=e.C;
    const sink=col>0?520*ease(col/1.9):0,y=G+64+(1-rise)*560+sink+(calm?0:4*sin(t*1.15)),shake=(col>0||rise<1&&rise>0)&&!calm?sin(t*55)*3:0;
    c.save();c.beginPath();c.rect(C-900,G-1200,1800,1200);c.clip();
    c.translate(shake,0);c.save();if(col>0){c.translate(C,G);c.rotate(.12*ease(col/1.6));c.translate(-C,-G)}
    const real=painted('giant','crack','upper','fist'),K=KIT.giant,gx=C+22,gy=y-212,on=(px,py)=>[gx+px*K.k-K.core[0]*K.w*K.k,gy+py*K.k-K.core[1]*K.h*K.k];
    if(col<0&&rise>.6&&!real)halo(c,s,e,C,y-388,196*clamp((rise-.6)*2.5),t);
    if(real){
      const [hx,hy]=on(491,390);
      if(col<0&&rise>.6&&e.haloAt!=null)halo(c,s,e,hx,hy,236,t);
      put(c,giantArt(col>0||e.hp<e.maxHp*.82?1:0),gx,gy);
      const lit=.7+.3*sin(t*3.1),o=e.coreAt!=null?ease((s.time-e.coreAt)/.6):0;
      for(const [px,py] of [[473,378],[543,386]]){const [x,yy]=on(px,py);glow(c,x,yy,26,'#ff4a1a',lit)}
      // The heart shows through the enamel, and burns when he shouts.
      glow(c,gx,gy,86+150*o,o>.2?'#ffca5a':'#ff5a2a',.55+.45*o);
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.25+.2*lit+.5*o;const k=1+.38*o*(.92+.08*sin(t*13));c.translate(gx,gy);c.scale(k,k);put(c,heartArt());c.restore();
      if(o>.02)for(let i=0;i<9;i++){const a=i*TAU/9+t*.35,r=60+70*o;c.globalAlpha=.35*o;line(c,gx+cos(a)*44,gy+sin(a)*52,gx+cos(a)*r*1.5,gy+sin(a)*r*1.6,'#ffd27a',3)}
      c.globalAlpha=1;
    }else{const b=colossus();c.drawImage(b.cv,C-b.ox*.88,y-b.oy*.88,b.w*.88,b.h*.88)}
    if(!real){
    // Eyes and heart. The ribs part when he shouts.
    const lit=.7+.3*sin(t*3.1);for(const d of [-1,1]){glow(c,C+d*23,y-389,21,'#ff4a2a',lit*.8);path(c,[C+d*8,y-385,C+d*37,y-398,C+d*33,y-385,C+d*14,y-378],'#ffe9a0')}
    const o=e.coreAt!=null?ease((s.time-e.coreAt)/.6):0,by=y-212;
    glow(c,C,by,70+130*o,o>.2?'#ffca5a':'#ff5a2a',.5+.5*o);
    if(o>.02){for(const d of [-1,1])at(c,C+d*(16+38*o),by,d*.24*o,1,1,g=>{for(let i=-2;i<=2;i++)svg(g,`M0 ${i*30-8}Q${d*34} ${i*32-18} ${d*54} ${i*30}L${d*50} ${i*30+14}Q${d*30} ${i*32} 0 ${i*30+10}Z`,'#eab052',INK,2.6)});
      const k=(.8+.12*sin(t*13))*o;at(c,C,by,t*.7,k,k,g=>{path(g,[0,-54,38,-22,42,24,0,56,-42,24,-38,-22],'#ff4a3a',INK,3);path(g,[0,-54,38,-22,8,-6,-14,-14],'#fff0b0');path(g,[8,-6,42,24,0,56],'#a3163a');path(g,[-14,-14,8,-6,0,56,-42,24],'#ff8a4a')})}
    }
    c.restore();c.restore();
    for(const h of e.hands){
      const fall=col>0?col*col*620:0,hy=min(G+(col>0?180:0),h.y+(1-rise)*600+fall),sx=real?on(h.k<0?218:744,660)[0]:C+h.k*214,sy=real?on(0,600)[1]:y-236;
      c.save();c.beginPath();c.rect(C-1000,G-1200,2000,1204);c.clip();
      const wx=h.x,wy=hy-196,reach=hypot(wx-sx,wy-sy),flat=h.flat?.62:1;
      let ex=(sx+wx)/2+h.k*min(90,30+9e3/(reach+60)),ey=(sy+wy)/2+max(18,96-reach*.2),px=h.x,py=hy-95*flat,turn=.04*sin(t*1.7+h.k);
      if(real){
        // One arm, always whole: the elbow is found first and the fist hangs
        // from it. Past its reach the arm runs out on a burning piston.
        const L=max(60,hypot(px-sx,py-sy)),ux=(px-sx)/L,uy=(py-sy)/L,far=max(1,L/400),A=150*far,B=300*far,m=clamp((A*A-B*B+L*L)/(2*L),-A*.15,A*.94),p=Math.sqrt(A*A-m*m),side=1-2*ease((-uy-.08)/.42);
        ex=sx+ux*m+h.k*max(.25,abs(uy))*p;ey=sy+uy*m-abs(ux)*side*p-(1-abs(ux))*0;
        if(col>0){ex=px+h.k*60;ey=py-300}
        const full=atan2(ex-px,-(ey-py)),low=ease((G-hy)/150),lim=mix(.42,3.2,low);turn=clamp(full,-lim,lim)*(h.down?.8:1);
        const qx=px+sin(turn)*78*flat,qy=py-cos(turn)*78*flat,rod=(x0,y0,x1,y1)=>{line(c,x0,y0,x1,y1,INK,40);line(c,x0,y0,x1,y1,'#5a4636',33);line(c,x0,y0,x1,y1,'#2a1d22',22);c.save();c.globalCompositeOperation='lighter';line(c,x0,y0,x1,y1,'#ff6a1f',11+2*sin(t*9));line(c,x0,y0,x1,y1,'#ffe0a0',4);c.restore()};
        const bone=(x0,y0,x1,y1,len,most,sheet,k,end)=>{
          // Anchored at the shoulder or the wrist; the piston fills the rest.
          const l=hypot(x1-x0,y1-y0),z=min(most,(l+(end?14:0))/len),a=atan2(y1-y0,x1-x0)-PI/2;if(z*len<l-8)rod(x0,y0,x1,y1);
          if(end)at(c,x1-cos(a+PI/2)*(z*len-14),y1-sin(a+PI/2)*(z*len-14),a,k,z,g=>put(g,sheet));else at(c,x0,y0,a,k,z,g=>put(g,sheet));
        };
        if(col<.2)bone(sx,sy,ex,ey,145,1.35,upperArt(),-h.k,0);
        bone(ex,ey,qx,qy,278,1.12,armArt(),h.k,1);
        glow(c,qx,qy,58,'#ff7a2a',.5);
      }else for(const [ax,ay,bx,by2,n] of [[sx,sy,ex,ey,3],[ex,ey,wx,wy,3]])for(let i=0;i<n;i++){const u=(i+.5)/n,a=atan2(by2-ay,bx-ax)-PI/2,l=hypot(bx-ax,by2-ay);at(c,mix(ax,bx,u),mix(ay,by2,u),a,1.02,max(.5,l/n/60),g=>put(g,armor1()))}
      if(h.busy&&!h.down)glow(c,h.x,hy-60,150,'#ff7a3a66');
      const cracks=(g,y)=>{for(let i=0;i<min(3,h.crack||0);i++){svg(g,`M${-40+i*34} ${y}l10 24 -13 22 9 30`,null,INK,6);svg(g,`M${-40+i*34} ${y}l10 24 -13 22 9 30`,null,'#ff7a3a',1.8)}};
      if(real)at(c,px,py,turn,h.k*(h.flat?1.1:1),flat,g=>{g.translate(0,95);put(g,handArt());cracks(g,-120)});
      else{at(c,h.x,hy,h.flat?0:.04*sin(t*1.7+h.k),h.k*(h.flat?1.1:1),flat,g=>put(g,fist()));c.save();c.translate(h.x,hy);cracks(c,-120);c.restore()}
      c.restore();
      if(h.down)glow(c,h.x,G-20,130,'#ffb04a',.5);
    }
    if(col>0)chunks(c,C,G-180,col,5,26,520,300,G,1.2);
    if(e.hitAt>t-.09){const f=e.focus||{x:C,y:G-150};c.save();c.globalCompositeOperation='lighter';glow(c,f.x,f.y-70,150,'#ffffffaa');c.restore()}
  }
  const guise=new WeakMap();
  function drawEmperor(c,e,t,clock){
    const s=e.stage;
    if(e.form==='colossus'){if(s&&warmed.emperor>=2){c.save();c.translate(-e.x,-e.y);drawColossus(c,s,e,t);c.restore()}return}
    let g=guise.get(e);if(!g){g=Object.create(e);guise.set(e,g)}
    const bare=e.form!=='regent',v=e.hp<=0?e.progress:0;
    g.phase=bare?3:2;
    if(e.stance){g.action='windup';g.move='lunge';g.progress=.35+.03*sin(t*3);g.duration=1;g.actionTime=.35}else for(const k of ['action','move','progress','duration','actionTime'])delete g[k];
    if(!bare&&e.hp>0&&s){const y=-e.stats.height+18;c.save();c.globalAlpha=.9;halo(c,s,e,-e.face*8,y,62,t);c.restore()}
    if(v>0){
      g.action='dead';g.progress=window.RainBoss1.fallPhase(e,e.actionTime);
      g.actionTime=e.actionTime;g.duration=e.duration;
    }
    if(v>.5)c.globalAlpha=1-ease((v-.5)/.3);
    window.RainFoes.draw(c,g,t,clock);c.globalAlpha=1;
    if(v>0&&v<.85){
      // Light escapes from the broken plate, following the breast as
      // it descends. Leave the mask and the hand on the deck legible.
      const chest=window.RainBoss1.yoke(e,e.actionTime,-12),heat=ease(v*2)*(1-ease((v-.55)/.3));
      c.save();c.globalCompositeOperation='lighter';c.translate(e.face*chest.x,chest.y);
      c.globalAlpha=.53*heat;
      for(let i=0;i<7;i++){
        const h=118+126*hash(i+4),r=4.2+3*hash(i+77);
        const col=grad(c,0,0,0,-h,['#fffde71a','#ffd3584c','#ffcb651c','#ffc55800']);
        c.save();c.rotate((i-3)*.34-.13*e.face+.117*sin(i+v*4.1));
        c.fillStyle=col;c.beginPath();c.moveTo(0,0);
        c.quadraticCurveTo(-r,-h*.49,-r*2,-h);c.lineTo(r*2,-h);
        c.quadraticCurveTo(r,-h*.48,0,0);c.fill();c.restore();
      }
      glow(c,0,0,63,'#ffbd56',.42*heat);
      glow(c,0,0,19,'#fff0c0',.73*heat);c.restore();
    }
    if(e.glint>t&&e.glint-t<.24)glint(c,e.face*40,-96,46,sin(PI*(1-(e.glint-t)/.24)));
    if(e.stance){const u=clamp((t-e.stance.at)/.3);c.save();c.globalAlpha=.8*u;c.strokeStyle='#9fe8ff';c.lineWidth=2.4;for(let i=0;i<3;i++){c.beginPath();c.arc(0,-84,96+i*9+4*sin(t*4+i),t*(i%2?1:-1)+i,t*(i%2?1:-1)+i+1.5);c.stroke()}glow(c,0,-84,150,'#58c8ff55');
      // Crossed blades, struck out: steel is the wrong answer.
      const y=-e.stats.height-34;line(c,-13,y-12,13,y+12,INK,8);line(c,13,y-12,-13,y+12,INK,8);line(c,-13,y-12,13,y+12,'#bfefff',3.4);line(c,13,y-12,-13,y+12,'#bfefff',3.4);c.beginPath();c.arc(0,y,21,0,TAU);c.strokeStyle=INK;c.lineWidth=7;c.stroke();c.strokeStyle='#ff5a6a';c.lineWidth=3.2;c.stroke();line(c,-15,y+15,15,y-15,'#ff5a6a',3.4);c.restore()}
    if(e.shed&&t-e.shed<.7){const u=(t-e.shed)/.7;c.globalAlpha=1-u;for(let i=0;i<16;i++){const a=hash(i)*TAU,r=40+230*u*(.5+hash(i+2));at(c,cos(a)*r,-110+sin(a)*r*.8+130*u*u,a+u*7,.3,.3,q=>put(q,armor1()))}c.globalAlpha=1}
  }
  // Theodosian walls: banded brick, crenels, a tower between each pair.
  const wall=k=>bake('wall'+k,350,440,175,430,c=>{
    const tower=k%2===0,w=tower?94:166,h=tower?372+k*6:236+k*9,n=tower?4:7,step=(w*2-12)/n;
    let d=`M${-w} 4V${-h}`;for(let i=0;i<n;i++){const x=-w+6+i*step,cut=hash(k*7+i)<.22?16:0;d+=`H${x}V${-h-30+cut}L${x+step*.32} ${-h-38+cut*1.6}L${x+step*.64} ${-h-30+cut}V${-h}`}d+=`H${w}V4Z`;
    svg(c,d,'#8d7468');weave(c,d,'z-tugla',430,1,'source-over',k*37,k*21);
    c.save();c.clip(new Path2D(d));c.fillStyle=grad(c,-w,0,w,0,tower?['#07040ce0','#07040c30','#ffcf9a18','#07040c40','#07040ce0']:['#07040c88','#07040c30','#07040c30','#07040c88']);c.fillRect(-w,-h-50,w*2,h+60);
    c.fillStyle=grad(c,0,-h-40,0,0,['#2a3a7a55','#07040c44','#5a1a2488']);c.fillRect(-w,-h-50,w*2,h+60);
    if(tower){path(c,[-w,-h+34,w,-h+34,w,-h+22,-w,-h+22],'#c9a27a',INK,2);path(c,[-w,-h+46,w,-h+46,w,-h+34,-w,-h+34],'#00000066')}
    for(const x of tower?[0]:[-88,20,110]){const y=tower?-h+130:-104;svg(c,`M${x-13} ${y+52}V${y}Q${x} ${y-24} ${x+13} ${y}V${y+52}Z`,'#07040c','#c98a5a99',3);svg(c,`M${x-8} ${y+48}V${y+4}Q${x} ${y-12} ${x+8} ${y+4}V${y+48}Z`,grad(c,0,y-10,0,y+50,['#ffcf7a','#c9551f']))}
    svg(c,`M${-w+22} ${-h}l18 60 -16 44 26 70M${w-30} -20l-22 -64 14 -40`,null,'#07040ccc',5);
    for(let i=0;i<16;i++){const x=-w+hash(i+k)*w*2,y=-h+hash(i*3+k)*30;svg(c,`M${x} ${y}q${6-hash(i)*12} 26 ${4-hash(i+2)*8} ${40+hash(i+5)*50}`,null,i%2?'#1f3a2a':'#3c6a3e',3.4)}
    c.restore();svg(c,d,null,INK,4);
  },1.4);
  const eclipse=()=>bake('eclipse',620,620,310,310,c=>{
    const q=c.createRadialGradient(0,0,90,0,0,305);q.addColorStop(0,'#fff6d8');q.addColorStop(.1,'#ffc060');q.addColorStop(.3,'#ff6a3a77');q.addColorStop(1,'#a0204000');c.fillStyle=q;c.fillRect(-310,-310,620,620);
    for(let i=0;i<26;i++){const a=i*TAU/26,l=120+hash(i)*150;path(c,[cos(a-.05)*96,sin(a-.05)*96,cos(a)*l,sin(a)*l,cos(a+.05)*96,sin(a+.05)*96],'#ffe9b066')}
    c.beginPath();c.arc(0,0,98,0,TAU);c.fillStyle='#07060f';c.fill();c.strokeStyle='#fff6d8';c.lineWidth=3;c.stroke();
  },1);
  function emperorBack(c,s,e,wx,t){
    const G=e.G,C=e.C,wall0=e.wallsAt!=null?s.time-e.wallsAt:-1,dawn=e.dawn?ease((s.time-e.dawn-.4)/2.6):0;
    veil(c,e,wx,'#0b0618','#2a0d20',.5*max(e.shade,.3)*(1-dawn));
    // The painted rampart stands until the last phase. Dust swallows it, and
    // what is left of the land walls comes down in front of an open sky.
    if(wall0>0){
      const open=ease((wall0-.35)/.9);
      c.globalAlpha=open;c.drawImage(bake('breach',4,256,0,0,g=>{g.fillStyle=grad(g,0,0,0,256,['#0b0a1f','#2a1030','#7a2434','#d8653c','#5a1f2c','#1a0c18']);g.fillRect(0,0,4,256)},1).cv,wx-80,G-760,1440,764);c.globalAlpha=1;
      // At dawn the black disc climbs to where the closing sky keeps its sun.
      const z=s.p.frameScale||1,up=ease(dawn*1.3),mx=mix(wx+640,wx+640-37/z,up),my=mix(G-372+60*(1-open),77/z-(s.p.frameLift||0),up),k=mix(1,.857,up);
      c.globalAlpha=open*(1-ease(dawn*1.5-.35));glow(c,mx,my,420,'#ff7a3a55');at(c,mx,my,0,k,k,g=>put(g,eclipse()));
      c.globalAlpha=1;
      for(let i=0;i<9;i++){
        const x=C-800+i*200,at0=.45+abs(i-4)*.14+hash(i)*.2,v=wall0-at0,gone=i>1&&i<7,low=gone?0:70+hash(i+2)*60;
        c.save();c.beginPath();c.rect(x-400,G-900,800,903);c.clip();
        if(!gone||v<1.1){const u=gone?clamp(v/1.1):ease(wall0/1.4)*.3;c.translate(x+(v<0&&!calm?sin(t*50+i)*2:0),G);c.rotate((i-4||.6)*(gone?.10*u*u:.012));c.globalAlpha=ease(wall0/.35);put(c,painted('tower')?towerArt():wall(i%4),0,(painted('tower')&&i%2?118:0)+(gone?460*u*u:low*ease(wall0)))}
        c.restore();
        if(gone&&v>0)chunks(c,x,G,v,i+21,9,170,210,G,.7);
      }
      if(wall0<2.6)for(let k=0;k<14;k++){const v=wall0-hash(k)*.7;if(v<0)continue;c.globalAlpha=.42*min(1,v*4)*(1-clamp(v/1.9));glow(c,wx+k*98,G-40-90*v*hash(k+3),150+110*v,'#c08a78')}
      c.globalAlpha=1;
    }
    const out0=e.collapse!=null?ease((s.time-e.collapse)/1.6):0;
    const down=wall0>0?ease((wall0-.7)/1.5):0;
    // At the last the throne goes under with the wall and leaves its steps.
    c.save();c.beginPath();c.rect(C-700,G-900,1400,902);c.clip();c.translate(C,G);c.rotate(-.05*down);{const real=painted('seat');if(real)glow(c,0,-330,520,'#04061a',.9);put(c,real?seatArt():throne(),0,out0*8+(real?780:500)*down*down)}c.restore();
    c.save();if(down)chunks(c,C,G,wall0-.7,41,16,420,300,G,.9);
    if(out0&&!down){svg(c,`M${C-150} ${G-330}l40 60 -26 70 50 90M${C+120} ${G-420}l-30 80 34 70 -40 90`,null,'#0a0612',9);chunks(c,C,G,s.time-e.collapse,5,20,460,240,G,1)}
    c.restore();
    if(down<.1)for(const d of [-1,1]){const x=C+d*224;c.save();c.translate(0,-144);const f=1+.12*sin(t*9+d);if(painted('seat')){if(!dawn)glow(c,C+d*205,G-190,110*f,'#ff8a3a',.28);c.restore();continue}path(c,[x-26,G-70,x+26,G-70,x+16,G-46,x-16,G-46],'#9a5426',INK,2.4);path(c,[x-8,G-46,x+8,G-46,x+14,G-62+0,x-14,G-62],'#4a1f1c');if(!dawn){glow(c,x,G-96,90*f,'#ff8a3a');for(let i=0;i<4;i++){const h=(38+16*sin(t*(8+i)+i*2))*(1-i*.16);path(c,[x-16+i*4,G-70,x-8+i*3+4*sin(t*7+i),G-70-h*.6,x+3*sin(t*9+i),G-70-h,x+10-i*2,G-70-h*.5,x+16-i*4,G-70],['#d1381f','#ff7a2c','#ffb84a','#fff0b0'][i])}}c.restore()}
  }
  function emperorFront(c,s,e,wx,t){
    const G=e.G,ink='#ffb040',pale='#fff3cf';
    for(const h of e.haz){
      const q=age(s,h);
      if(h.kind==='fist'||h.kind==='sweep'){
        if(h.kind==='fist'&&q<0){const u=clamp(1+q/h.tell),r=88+60*(1-u);c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.12+.3*u;c.beginPath();c.ellipse(h.x,G-3,88,15,0,0,TAU);c.fillStyle='#ff6a2a';c.fill();c.restore();
          for(const [k,w] of [[INK,7],[u>.75?'#ffffff':'#ff9a4a',3.2]]){c.strokeStyle=k;c.lineWidth=w;c.beginPath();c.ellipse(h.x,G-3,r,r*.17,0,0,TAU);c.stroke()}
          if(q>-.26)glint(c,h.x,e.hands[h.x<e.C?0:1].y-20,64,sin(PI*(1+q/.26)),'#ffd27a')}
        if(h.kind==='sweep'){const d=h.dir;if(q<0){const u=clamp(1+q/h.tell),x0=d>0?e.L:e.R;c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.1+.2*u;c.fillStyle='#ff7a2a';c.fillRect(e.L,G-86,1280,86);c.restore();for(let i=0;i<11;i++){const v=(i+(t*2.4)%1)/11;if(v>u*1.4)continue;const x=x0+d*1280*v;c.globalAlpha=u*sin(PI*min(1,v+.12));path(c,[x-d*20,G-62,x+d*4,G-40,x-d*20,G-18],null,pale,4,true)}c.globalAlpha=1}
          else if(q<h.live)for(let i=0;i<14;i++)line(c,h.x-d*(40+i*20),G-3-hash(i+floor(t*24))*70,h.x-d*(90+i*24),G-3-hash(i+floor(t*24))*60,i%2?'#ffd27a':'#ff8a4a',2.6)}
      }else if(h.kind==='sword'){
        lane(c,h,q,G,ink,pale);
        const drop=clamp((q+.13)/.13),y=q<-.13?G-520+30*sin(t*3+h.i)+(-clamp(-q-.13)*0):mix(G-520,G-168,drop*drop),f=1-clamp((q-h.live-.35)/.55),back=h.back?(s.time-h.back):0;
        c.globalAlpha=f*(q<-.13?clamp((q+h.tell)*4):1);
        if(q>=0&&q<.12){c.globalAlpha*=1-ease(q/.12);window.RainFeel?.beam(c,h.x,G-560,h.x,G-150,ink,1,t,2.1);c.globalAlpha=f}
        at(c,h.x,y-back*1600,back*14+(q>0&&!back?.05*Math.exp(-q*9)*sin(q*70):0),.98,.98,g=>put(g,greatsword()));c.globalAlpha=1;
        if(q>=0&&q<.3)glow(c,h.x,G-10,70*(1-q/.3),'#ffd27a');
      }else if(h.kind==='debris'){
        lane(c,h,q,G,'#ff8a6a','#ffe6d0');const u=clamp(1+q/.44);if(u>0&&q<0)at(c,h.x,mix(G-640,G-30,u*u),h.seed+q*4,1.9,1.9,g=>put(g,boulder(h.seed%6)));else if(q>=0){c.globalAlpha=1-clamp((q-.25)/.4);chunks(c,h.x,G-20,q,h.seed,7,40,20,G,.8);c.globalAlpha=1}
      }else if(h.kind==='blade'&&q>=0){
        sunDisc(c,h.x,h.y,h.spin,1);for(let i=1;i<5;i++)glow(c,h.x-(h.vx>0?1:-1)*i*20,h.y,30-i*4,'#ff9a3a',.6-.1*i);
        if(h.y>G-90){c.globalAlpha=.7;for(let i=0;i<5;i++)line(c,h.x-(h.vx>0?1:-1)*(16+i*14),G-2,h.x-(h.vx>0?1:-1)*(38+i*22),G-8-i*7,'#fff0c0',2);c.globalAlpha=1}
      }else if(h.kind==='crossing')crossing(c,s,e,h,h.ghost?'#58c8ff':ink,h.ghost?'#e0f8ff':pale);
    }
    for(const g of e.ghosts){
      const u=g.u??-1,v=g.ended!=null?s.time-g.ended:0;if(v>.4)continue;
      const p=g.pose||(g.pose=Object.create(e)),near=clamp((s.time-g.at)/Math.max(.3,g.tell-.3));
      Object.assign(p,{x:g.x,y:g.y,face:g.face,phase:3,stance:null,action:u>=0?'attack':'windup',move:'rush',progress:u>=0?.45:near*.9,duration:u>=0?.3:g.tell,actionTime:u>=0?.13:near*g.tell,hitAt:-9,glint:0});
      c.save();c.translate(g.x,g.y);glow(c,0,-84,130,'#58c8ff55');c.globalAlpha=(.28+.42*near)*(1-v/.4);window.RainFoes.draw(c,p,t,t);
      if(u>-.24&&u<0)glint(c,g.face*40,-96,40,sin(PI*(1+u/.24)),'#9fe8ff');c.restore();
    }
    if(e.blink&&s.time-e.blink<.3){const u=(s.time-e.blink)/.3;c.globalAlpha=1-u;glow(c,e.x,e.y-80,180,'#9fe8ff');c.globalAlpha=1}
    if((e.phase===4||e.phase===2&&e.collapse)&&e.hp>0&&!calm)for(let i=0;i<34;i++){const v=(t*(.16+hash(i)*.3)+hash(i+3))%1,x=wx+((hash(i+6)*1360+t*40*hash(i))%1360)-40;c.globalAlpha=.8*sin(PI*v);const y=G+10-v*600;line(c,x,y,x+3+4*sin(t*3+i),y-5,i%3?'#ff8a3a':'#ffd98a',2.2)}c.globalAlpha=1;
    if(e.hp<=0&&e.dawn){
      // Gold leaf leaves the body and the sun takes it.
      const v=s.time-e.dawn;c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.34*ease((v-.6)/2);c.drawImage(bake('dawn',4,128,0,0,g=>{g.fillStyle=grad(g,0,0,0,128,['#3a4a8000','#ff9a5a66','#ffd98acc','#ff8a4a33']);g.fillRect(0,0,4,128)},1).cv,wx-80,G-720,1440,760);c.restore();
      for(let i=0;i<60;i++){const w=v-1.5-hash(i)*1.2;if(w<0||w>2.4)continue;const x=e.x+(hash(i+4)-.5)*80+60*sin(w*1.7+i)+w*50,y=e.y-20-hash(i+9)*130-w*110;c.globalAlpha=min(1,w*4)*(1-w/2.4);at(c,x,y,w*4+i,1,cos(w*6+i),g=>path(g,[-5,-3,4,-5,6,3,-3,5],i%3?'#ffd98a':'#fff6d8'))}
      // The released blade tumbles from the hand. Its point catches
      // first. Only then does it split, dropping the hilt to the stones.
      const age=e.actionTime??v;
      if(age>=.124){
        const origin=window.RainBoss1.releaseAt(e),f=e.face;
        const fallen=clamp((age-.124)/.426),k=.613+.074*fallen;
        const start=origin.angle-PI/2,end=.182*f;
        const spin=atan2(sin(end-start),cos(end-start))+TAU*f;
        const turn=start+spin*fallen;
        const mark=e.x-66*f,targetY=G-2,span=168*k;
        const hx=mix(origin.x,mark+span*sin(end),fallen);
        const hy=mix(origin.y,targetY-span*cos(end),fallen*fallen)-341*fallen*(1-fallen);
        c.save();c.globalAlpha=1-clamp((v-3.6)/.5);
        if(fallen<1)at(c,hx,hy,turn,k,k,g=>put(g,greatsword(),0,-24));
        else{
          const u=clamp((age-.55)/.332),bounce=sin(PI*clamp((age-.882)/.152));
          const tilt=end+.057*f*sin(PI*clamp((age-.55)/.121));
          const x0=mark+90*k*sin(end),y0=targetY-90*k*cos(end);
          const x=mix(x0,e.x-34*f,u),y=mix(y0,G-8,u*u)-7*bounce;
          at(c,mark,targetY,tilt,k,k,g=>{
            g.beginPath();g.rect(-28,-90,56,92);g.clip();put(g,greatsword(),0,-192);
          });
          at(c,x,y,mix(end,f*1.56,ease(u))+.15*f*bounce,k,k,g=>{
            g.beginPath();g.rect(-28,-104,56,104);g.clip();put(g,greatsword(),0,-102);
          });
        }
        c.restore();
      }
      c.globalAlpha=1;
    }
  }

  // ---- hooks ------------------------------------------------------------------
  brains.cranequeen.draw=drawCrane;brains.basilisk.draw=drawSerpent;brains.emperor.draw=drawEmperor;
  const names={cranequeen:['THE CRIMSON CRANE','Keeper of the seven domes'],basilisk:['THE BASILISK','What the cistern was built to hold'],emperor:['THE IMMORTAL EMPEROR','He has kept one body for himself']};
  for(const k in names)[brains[k].title,brains[k].epithet]=names[k];
  // The arena outlives its captain, so the last stage is remembered.
  const stages=new WeakMap();
  const acts={cranequeen:[craneBack,craneFront],basilisk:[serpentBack,serpentFront],emperor:[emperorBack,emperorFront]};
  const looms={cranequeen:['b2-serefe@2','lay-minare','b2-kanat','z-tas'],basilisk:['b2-moloz','b2-yilan-kapali','b2-yilan-acik','b2-yilan-pul','c-pillar','medusa-head','z-tas','z-tugla','z-mermer'],emperor:['b2-dev','b2-dev-kol','b2-dev-maske-catlak','b2-yumruk','b2-taht@2','b2-burc','b2-moloz','z-demir','z-mermer','z-cini','z-tas','z-tugla']};
  const six=f=>[0,1,2,3,4,5].map(i=>()=>f(i));
  const later=(parts,...jobs)=>jobs.map(f=>()=>{if(painted(...parts))f()});
  const rocks=later(['rock'],...[0,1,2,3,4,5].map(i=>()=>stone(i)));
  const benches={cranequeen:[...later(['rail','spire'],minaretArt),...later(['wing'],()=>wingArt(0),()=>wingArt(1),()=>quill(0),()=>quill(1)),minaret,()=>lantern(0),()=>lantern(1),plume,dark,saber],
    basilisk:[...later(['shut','wide','hide'],()=>headArt('shut',0),()=>headArt('wide',0),()=>hideArt(0),()=>headArt('shut',1),()=>headArt('wide',1),()=>hideArt(1)),()=>spray(0),()=>spray(1),()=>spray(2),()=>froth(),()=>froth(1),...rocks,column,()=>skull(0),()=>jaw(0),()=>coil(0),()=>tailTip(0),()=>skull(1),()=>jaw(1),()=>coil(1),()=>tailTip(1),...six(chunk),()=>cracks(0),()=>cracks(1),()=>cracks(2)],
    emperor:[...later(['seat'],seatArt),...later(['giant','crack','upper','fist'],()=>giantArt(0),()=>giantArt(1),heartArt,handArt,armArt,upperArt),...later(['tower'],towerArt),...rocks,throne,colossus,fist,armor1,()=>wall(0),()=>wall(1),()=>wall(2),()=>wall(3),greatsword,eclipse,disc0,...six(chunk)]};
  const warmed={};
  function ready(k){
    if(!looms[k].map(settled).every(Boolean))return false;
    const at0=warmed[k]||0;if(at0<benches[k].length){benches[k][at0]();warmed[k]=at0+1}
    return true;
  }
  function staged(s,wx){
    const k=s.level.bossKind;if(!acts[k]||!ready(k))return null;
    let e=stages.get(s);
    if(!e||(e.hp<=0||!e.haz)&&s.boss&&s.boss!==e){e=s.boss&&s.boss.kind===k?s.boss:s.enemies.find(o=>o.boss&&o.kind===k);if(!e)return null;stages.set(s,e)}
    if(!e.haz||e.C<wx-1500||e.C>wx+2800)return null;
    if(e.stage!==s)Object.defineProperty(e,'stage',{value:s,enumerable:false,configurable:true});
    return e;
  }
  brains.layers.push({
    back(c,s,wx,t){const e=staged(s,wx);if(e){c.save();c.lineJoin='round';acts[e.kind][0](c,s,e,wx,s.time);c.restore()}},
    front(c,s,wx,t){const e=staged(s,wx);if(e){c.save();c.lineJoin='round';if(!e.removed)openRing(c,s,e);acts[e.kind][1](c,s,e,wx,s.time);c.restore()}}
  });
})();
