/* New street enemies: simulation and drawing.
   Nine bodies that share nothing with the patrol skeleton: a rooftop hound,
   a ceiling repair spider, a rod fisher, a wing rider, a porter carrying his
   thrower, a cart that bites, a bladed top, a chained eel and a mosaic.
   Each registers a mind with RainSim.foe; wounds, locks, rewards, arrows,
   parries and freight still run through the shared simulation. */
(() => {
  'use strict';
  const sim=window.RainSim,{action,advance,points,hurt,counter,shot,trick,approach,tick,clamp,unit,actors}=sim.kit;
  const {abs,min,max,sin,cos,atan2,hypot,sqrt,sign,PI}=Math;
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  const deckY=(b,x)=>typeof b.top==='function'?b.top(x):b.y;
  const kinds=new Set();
  const define=(kind,stats,material,mind,role)=>{kinds.add(kind);sim.foe(kind,stats,material,mind,role)};

  // Shared body rules -------------------------------------------------------
  function fall(s,e,dt){
    advance(e,dt);
    // A ceiling repairer on a wall is already below the roof of its
    // mounting block. A glider may have flown clear of its starting deck.
    // Receive them on the first actual surface under the body.
    if(!e.fallChecked){
      e.fallChecked=true;
      if(e.pool)e.dropTo=e.pool.y??700;
      else if((e.kind==='weaver'||e.kind==='hezarfen')&&e.dropTo==null){
        let next=null,under=Infinity;
        for(const b of s.surfaces){
          if(b.goneUntil||e.x<b.x-6||e.x>b.x+b.w+6)continue;
          const y=deckY(b,e.x);
          if(y<e.y-3||y>=under)continue;
          next=b;under=y;
        }
        if(next){
          e.surface=next;
          window.RainFall?.support(e,under,1900,e.vy||0);
        }
        else{e.dropTo=e.y+950;e.overboard=true}
      }
    }
    const floor=e.dropTo??deckY(e.surface,e.x);
    if(e.y<floor){e.vy=(e.vy||0)+1900*dt;e.y=min(floor,e.y+e.vy*dt)}
    e.x+=e.push*dt;
    if(!e.overboard)e.x=clamp(e.x,e.surface.x-20,e.surface.x+e.surface.w+20);
    e.push=approach(e.push,0,dt*1510);
    if(e.progress>=1)e.removed=true;
  }
  // Returns false when the common rules already spent this step.
  function begin(s,e,dt){
    const p=s.p;
    if(!e.ready){
      e.ready=true;e.mode=e.mode||'';e.vy=0;
      // An encounter points at the level's template of a moving deck.
      if(!s.surfaces.includes(e.surface))
        e.surface=s.surfaces.find(b=>b.startX===e.surface.x&&b.startY===e.surface.y)||e.surface;
      sim.kit.minds[e.kind].settle?.(s,e);
    }
    e.flash=tick(e.flash,dt);
    if(e.hp<=0){fall(s,e,dt);return false}
    if(abs(p.x-e.x)>1020||abs(p.y-e.y)>1050||s.lockX!==null){
      e.vx=0;
      // A leap or a fall already under way always finishes.
      if(!e.air&&!e.drop&&!e.shotDown&&e.mode!=='crash'&&e.mode!=='leap'&&e.mode!=='kicked'&&!e.fuse){
        if(e.action!=='idle')action(e,'idle');
        return false;
      }
    }
    advance(e,dt);
    e.cooldown=tick(e.cooldown,dt);
    e.push=approach(e.push,0,dt*830);
    return true;
  }
  function gait(e,moved){
    if(e.action!=='run'&&e.action!=='idle')return;
    const going=abs(moved)>.02;
    if(going!==(e.action==='run'))action(e,going?'run':'idle');
  }
  // Walk on the home deck. Returns true at an edge.
  function tread(e,dt){
    const b=e.surface,r=e.stats.r*.72,from=e.x;
    const lo=b.x+min(r,b.w/2),hi=b.x+b.w-min(r,b.w/2);
    const want=e.x+(e.vx+e.push)*dt;
    e.x=clamp(want,lo,hi);e.y=deckY(b,e.x);
    e.stridePx+=abs(e.x-from);
    gait(e,(e.x-from)/dt/60);
    if(want!==e.x){e.push=0;return true}
    return false;
  }
  function warn(s,e,move,span,range){
    e.move=move;e.range=range;e.hit=false;e.launched=false;e.connected=false;e.evaded=false;e.setFeet=false;
    e.attackNumber++;
    if(move!=='shot'){s.turnBy=e;s.turnAt=s.time}
    action(e,'windup',span*(e.stats.wind||1));
    s.emit('windup',{...points(e),kind:e.kind,move});
  }
  const go=(e,span)=>action(e,'attack',span);
  // Two raised blades never land on the same beat.
  function turn(s,e){
    if(s.turnBy&&s.turnBy!==e&&s.turnBy.hp>0&&s.time-(s.turnAt??-9)<.3)return false;
    for(const o of s.enemies){
      if(o===e||o.boss||o.hp<=0||o.action!=='windup'||o.move==='shot')continue;
      if(abs(o.x-s.p.x)<420&&o.duration-o.actionTime>.12)return false;
    }
    return true;
  }
  // One contact per attack. A guard answers through the shared counter.
  function touch(s,e,side,{stagger=2,push=290}={}){
    if(e.hit)return '';
    const p=s.p;
    e.hit=true;
    if(p.action==='parry'){
      counter(s,e,unit(e.x-p.x,p.braceFace));
      sim.wound(s,e,stagger,unit(e.x-p.x,-e.face),push,'parry');
      return 'parry';
    }
    const hp=p.hp;
    hurt(s,side||unit(p.x-e.x,e.face));
    e.connected=p.hp<hp;
    return e.connected?'hit':'miss';
  }
  const stunned=e=>e.action==='hurt'||e.action==='stunned';
  const settleStun=e=>{if(e.progress>=1){action(e,'idle');return true}return false};
  function daze(s,e,span){
    e.crackAt=s.time;e.vx=0;action(e,'stunned',span);
  }
  function floorUnder(s,x,y,reach=900){
    let best=null;
    for(const b of s.surfaces){
      if(b.goneUntil||x<b.x||x>b.x+b.w)continue;
      const d=deckY(b,x)-y;
      if(d>=-6&&d<reach&&(!best||d<best.y-y))best=b;
    }
    return best;
  }
  // Lobbed shots keep a tick of their own: weight, then a burst on the deck.
  const lob=(weight,burst)=>(s,q,dt)=>{
    if(q.friendly||q.spent)return;
    const y=q.y;
    q.vy+=weight*dt;q.spin=(q.spin||0)+dt;
    for(const b of s.surfaces){
      if(b.goneUntil||q.x<b.x||q.x>b.x+b.w||q.vy<0)continue;
      const deck=deckY(b,q.x);
      if(y<=deck&&y+q.vy*dt>=deck-4){
        q.y=deck-3;q.vx=q.vy=0;q.spent=true;q.kind='pop';q.popAt=s.time;
        q.life=burst.life;q.r=burst.r;q.tick=null;
        s.emit('pop',{x:q.x,y:deck,face:1,kind:q.source?.kind,skin:q.skin});
        return;
      }
    }
  };
  function throwAt(s,e,x,y,tx,ty,time,weight,skin,burst){
    const vx=(tx-x)/time,vy=(ty-y)/time-.5*weight*time;
    shot(s,x,y,0,0,false,e);
    const q=s.shots[s.shots.length-1];
    q.vx=vx;q.vy=vy;q.skin=skin;q.r=9;q.life=time+1.6;q.tick=lob(weight,burst);
    return q;
  }

  // 1. The rooftop hound ----------------------------------------------------
  // Flanks, crouches, then crosses the target in one long bound. An unmarked
  // hound follows the runner from roof to roof.
  function bound(s,e,to,x,y,time,high,bite){
    e.air={x0:e.x,y0:e.y,x1:x,y1:y,t:0,time,high,to,bite};
    e.face=unit(x-e.x,e.face);e.vx=0;
    go(e,time+.0001);
    s.emit('bound',{...points(e),kind:e.kind});
  }
  function airborne(s,e,dt){
    const a=e.air;
    a.t=min(1,a.t+dt/a.time);
    const x=a.x0+(a.x1-a.x0)*a.t,y=a.y0+(a.y1-a.y0)*a.t-4*a.high*a.t*(1-a.t);
    e.vx=(x-e.x)/dt;e.vy=(y-e.y)/dt;e.x=x;e.y=y;
    return a.t>=1;
  }
  function pounceReach(s,e){
    const p=s.p,dx=p.x-e.x,dy=p.y-e.y;
    return abs(dx)<50&&dy>-52&&dy<128;
  }
  function crossing(s,e){
    // The nearest solid deck the runner stands on that one bound can reach.
    const p=s.p,b=p.surface;
    if(!b||b===e.surface||b.ride||b.goneUntil||b.w<220||e.watch||e.stay)return null;
    // A closed fight holds it inside the curtain.
    if(s.arena&&e.fight===s.arena.n&&(b.x<s.arena.x0-40||b.x+b.w>s.arena.x1+40))return null;
    const right=b.x>e.surface.x+e.surface.w-40,left=b.x+b.w<e.surface.x+40;
    const dir=right?1:left?-1:0;
    if(!dir){
      // Overlapping storeys: only drop down, never teleport through a floor.
      return null;
    }
    const edge=dir>0?e.surface.x+e.surface.w-34:e.surface.x+34;
    const land=dir>0?b.x+58:b.x+b.w-58;
    const rise=deckY(b,land)-e.y;
    if(abs(land-edge)>520||rise<-240||rise>470)return null;
    return {to:b,dir,edge,land,y:deckY(b,land)};
  }
  define('kangal',{hp:8,height:92,r:40,speed:318,reach:330,wind:1,duration:.5,wait:.7},'machine',{
    settle(s,e){e.side=e.seed%2<1?1:-1},
    struck(s,e,amount){
      if(e.air)e.knocked=true;
      return amount;
    },
    step(s,e,dt){
      if(!begin(s,e,dt))return;
      const p=s.p,dx=p.x-e.x,dy=p.y-e.y,d=abs(dx);
      if(e.air){
        if(e.knocked||stunned(e)){
          // Cut out of the air: the hound drops where it was met.
          const b=floorUnder(s,e.x,e.y)||e.air.to||e.surface;
          e.surface=b;e.originY=b.y;e.air=null;e.knocked=false;e.drop=true;e.vy=60;
          if(!stunned(e))daze(s,e,.8);
        }else{
          const done=airborne(s,e,dt);
          if(e.air.bite&&!e.hit&&e.air.t>.16&&e.air.t<.93&&pounceReach(s,e)){
            if(p.action==='dash'){
              if(!e.evaded){e.evaded=true;e.openBack=s.time+.95;p.energy=min(p.maxEnergy,p.energy+8)}
            }else if(touch(s,e,e.face,{push:360})==='parry')return;
          }
          if(done){
            const to=e.air.to||e.surface;
            const missed=e.air.bite&&!e.connected;
            e.surface=to;e.originY=to.y;e.air=null;e.y=deckY(to,e.x);e.vx=e.face*250;
            s.emit('paws',{...points(e),kind:e.kind});
            if(missed)e.openBack=max(e.openBack||0,s.time+.62);
            action(e,'recover',e.air===null&&missed?.66:.42);
          }
          return;
        }
      }
      if(e.drop){
        const deck=deckY(e.surface,e.x);
        e.vy+=2300*dt;e.y=min(deck,e.y+e.vy*dt);
        e.x=clamp(e.x+e.push*dt,e.surface.x+20,e.surface.x+e.surface.w-20);
        if(e.y>=deck){e.drop=false;e.vy=0;s.emit('paws',{...points(e),kind:e.kind,hard:true})}
        return;
      }
      if(e.action==='windup'){
        e.vx=approach(e.vx,e.move==='slash'?0:-e.face*26,dt*1600);
        if(e.progress<.5)e.face=unit(dx,e.face);
        tread(e,dt);
        if(e.progress>=1){
          if(e.move==='slash'){go(e,.30);return}
          // Commit to the spot under the runner, plus the length of the body.
          const b=e.surface,lead=clamp(p.vx*.16,-80,80);
          const x=clamp(p.x+lead+e.face*104,b.x+44,b.x+b.w-44);
          const span=.44+min(.16,abs(x-e.x)/2600);
          bound(s,e,b,x,deckY(b,x),span,74+abs(x-e.x)*.11,true);
        }
        return;
      }
      if(e.action==='attack'){
        // The short snap: one step in, jaws at knee height.
        e.vx=e.face*430*sin(PI*min(1,e.progress*1.25));
        tread(e,dt);
        const gap=dx*e.face;
        if(e.progress>.2&&e.progress<.62&&gap>-10&&gap<96&&dy>-70&&dy<60)
          if(touch(s,e,e.face)==='parry')return;
        if(e.progress>=1){e.vx=0;action(e,'recover',.46)}
        return;
      }
      if(e.action==='recover'||stunned(e)){
        e.vx=approach(e.vx,0,dt*(e.action==='recover'?620:2400));
        tread(e,dt);
        if(e.progress>=1){action(e,'idle');e.cooldown=max(e.cooldown,.55);e.side=-e.side}
        return;
      }
      // Prowl: hold a flank at a bound's length, trot, turn, never stand still.
      e.face=unit(dx,e.face);
      const level=abs(dy)<150&&p.x>e.surface.x-30&&p.x<e.surface.x+e.surface.w+30;
      if(level&&e.cooldown===0&&turn(s,e)){
        if(d<98){warn(s,e,'slash',.36,96);return}
        if(d<342){e.growlAt=s.time;warn(s,e,'lunge',.50,min(330,d+104));return}
      }
      const hop=!level&&p.ground&&crossing(s,e);
      if(hop){
        const gap=(hop.edge-e.x)*hop.dir;
        e.face=hop.dir;
        if(gap<16){
          bound(s,e,hop.to,hop.land,hop.y,.50+abs(hop.land-e.x)/1150,64+max(0,e.y-hop.y)*.45,false);
          return;
        }
        e.vx=approach(e.vx,hop.dir*e.stats.speed*1.35,dt*1500);
        tread(e,dt);return;
      }
      for(const o of s.enemies)if(o!==e&&o.kind==='kangal'&&o.hp>0&&abs(o.x-e.x)<460&&o.side===e.side&&o.seed<e.seed)e.side=-o.side;
      const slot=p.x+e.side*(212+26*sin(s.time*1.3+e.seed));
      const goal=clamp(slot,e.surface.x+40,e.surface.x+e.surface.w-40);
      const want=clamp((goal-e.x)*3.4,-1,1)*min(e.stats.speed*(d>420?1.35:1),abs(goal-e.x)*3.4);
      e.vx=approach(e.vx,want,dt*1500);
      if(abs(e.vx)>60&&d>300)e.face=unit(e.vx,e.face);
      tread(e,dt);
    }
  });

  // 2. The ceiling mender ---------------------------------------------------
  const HANG=30;
  function settleWeaver(s,e){
    const b=e.surface;
    if(e.wall){
      e.mount='wall';
      e.x=e.wall<0?b.x-22:b.x+b.w+22;
      e.top=b.y+70;e.low=b.y+360;
      e.y=clamp(e.y,e.top,e.low);
      e.homeY=e.y;return;
    }
    let best=null;
    for(const q of s.surfaces){
      if(q===b||!q.thin||q.goneUntil||q.travel||e.originX<q.x+10||e.originX>q.x+q.w-10)continue;
      const under=q.y+(q.h||34),d=b.y-under;
      if(d>=150&&d<=620&&(!best||under>best.y+34))best=q;
    }
    if(best){e.mount='ceiling';e.roost=best;e.y=best.y+(best.h||34)+e.stats.height}
    else{e.mount='line';e.anchor=e.originY<b.y-60?e.originY-e.stats.height:b.y-330;e.y=e.anchor+e.stats.height+HANG}
  }
  const roof=e=>e.mount==='line'?e.anchor:e.roost.y+(e.roost.h||34);
  define('weaver',{hp:6,height:64,r:34,speed:158,reach:430,wind:1,duration:.4,wait:.8},'machine',{fling:false,
    settle:settleWeaver,
    // Lowered into a fight by its own winch drone.
    arrive(s,e){
      e.ready=true;e.hidden=false;e.mode='';e.role='drone';e.wall=0;e.mount='line';e.roost=null;
      e.homeAnchor=e.surface.y-330;e.come=1;e.anchor=e.homeAnchor-460;e.y=e.anchor+e.stats.height+HANG;e.cooldown=1;
    },
    struck(s,e,amount,dir,push,source){
      // Anything that lands on the thread, or an arrow up into the eaves,
      // brings it down on its back.
      if(e.mode!=='back'&&e.role==='drone'&&(e.mode==='hang'||source==='bow'||source==='parry')){
        e.cut=true;amount+=1;
      }else if(e.mode==='back')amount+=1;
      return amount;
    },
    step(s,e,dt){
      if(!begin(s,e,dt))return;
      const p=s.p,b=e.surface,dx=p.x-e.x,d=abs(dx),h=e.stats.height;
      if(e.come&&!e.cut){
        e.come=max(0,e.come-dt/.75);e.anchor=e.homeAnchor-460*e.come**2;e.y=e.anchor+h+HANG;return;
      }
      if(e.cut){
        e.cut=false;e.mode='back';e.role='weaver';e.vy=40;e.thread=null;
        const f=floorUnder(s,clamp(e.x,b.x+2,b.x+b.w-2),e.y);
        if(f)e.surface=f;
        e.x=clamp(e.x,e.surface.x+24,e.surface.x+e.surface.w-24);
        s.emit('snap',{x:e.x,y:e.y-h,face:e.face,kind:e.kind});
        daze(s,e,1.75);return;
      }
      if(e.mode==='back'){
        const deck=deckY(e.surface,e.x);
        if(e.y<deck){
          e.vy+=2200*dt;e.y=min(deck,e.y+e.vy*dt);
          if(e.y>=deck)s.emit('paws',{...points(e),kind:e.kind,hard:true});
        }
        e.vx=0;e.x=clamp(e.x+e.push*dt,e.surface.x+24,e.surface.x+e.surface.w-24);
        if(e.action!=='stunned'&&e.action!=='hurt'||e.progress>=1){
          // Right itself, then climb the thread home.
          e.mode='climb';e.role='drone';action(e,'recover',9);
        }
        return;
      }
      const home=(e.mount==='wall'?e.homeY:roof(e)+h+(e.mount==='line'?HANG:0));
      if(e.mode==='climb'){
        if(stunned(e)){if(e.progress>=1)action(e,'recover',9);return}
        const hx=e.mount==='wall'?(e.wall<0?b.x-22:b.x+b.w+22):e.x;
        e.x=approach(e.x,hx,dt*220);
        e.y=approach(e.y,home,dt*(e.mount==='wall'?300:430));
        if(e.y===home&&e.x===hx){e.mode='';e.thread=null;action(e,'idle');e.cooldown=.7}
        else if(e.mount!=='wall')e.thread=roof(e);
        return;
      }
      e.role='drone';
      if(e.mode==='drop'){
        e.vy=min(1250,e.vy+5200*dt);e.y+=e.vy*dt;
        const f=e.dropY;
        const dy=p.y-e.y;
        if(!e.hit&&abs(dx)<48&&dy>-46&&dy<h+92){
          const r=touch(s,e,unit(dx,e.face));
          if(r==='parry')return; // struck() has cut the thread
        }
        if(e.y>=f){
          e.y=f;e.vy=0;e.mode='hang';action(e,'recover',1.25);
          s.emit('paws',{...points(e),kind:e.kind});
        }
        return;
      }
      if(e.mode==='hang'){
        // Dangling at sword height is the opening.
        e.y=e.dropY-5-5*sin(s.time*5+e.seed);
        if(e.action==='hurt'){if(e.progress>=1)action(e,'recover',.5);return}
        if(e.progress>=1)e.mode='climb';
        return;
      }
      if(stunned(e)){if(e.progress>=1)action(e,'idle');return}
      if(e.action==='windup'){
        e.vx=0;
        if(e.move==='shot'&&e.progress<.7)e.face=unit(dx,e.face);
        if(e.progress>=1){
          if(e.move==='shot')go(e,.46);
          else{e.mode='drop';e.vy=120;e.thread=roof(e);go(e,2);s.emit('zip',{...points(e),kind:e.kind})}
        }
        return;
      }
      if(e.action==='attack'){
        // Weld spatter: three drops, each a beat apart on its own arc.
        const n=min(3,1+Math.floor(e.progress*3));
        while((e.spat||0)<n){
          const i=e.spat=(e.spat||0)+1,x=e.x+e.face*26,y=e.y-h*.4;
          const tx=e.aimX+(i-2)*74,ty=e.aimY;
          throwAt(s,e,x,y,tx,ty,.58+.05*i,1250,'weld',{life:.34,r:20});
          s.emit('fire',{x,y,kind:e.kind,face:e.face});
        }
        if(e.progress>=1){e.spat=0;action(e,'recover',.55)}
        return;
      }
      if(e.action==='recover'){if(e.progress>=1){action(e,'idle');e.cooldown=max(e.cooldown,.6)}return}
      e.face=unit(dx,e.face);
      const below=p.y-e.y;
      if(e.cooldown===0&&d<470&&below>-90&&below<640){
        if(e.mount!=='wall'&&d<44&&below>40&&turn(s,e)){
          const f=floorUnder(s,e.x,e.y+20);
          e.dropY=f?min(deckY(f,e.x)-14,p.ground?p.y-14:1e9):e.y+240;
          warn(s,e,'drop',.50,60);return;
        }
        if(e.mount==='wall'?d>30:d>300||d>70&&(e.attackNumber%3!==2||s.time-(e.turnAt||0)>3.2)){
          e.turnAt=s.time;
          e.aimX=p.x+clamp(p.vx*.22,-90,90);e.aimY=p.y-8;
          e.aim=atan2(p.y-90-e.y,dx);
          warn(s,e,'shot',.62,430);return;
        }
      }
      const from=e.mount==='wall'?e.y:e.x;
      if(e.mount==='wall'){
        const want=clamp(p.y-150,e.top,e.low);
        e.homeY=e.y=approach(e.y,want,dt*e.stats.speed*.8);
        e.stridePx+=abs(e.y-from);gait(e,(e.y-from)/dt/60);
      }else if(e.mount==='ceiling'){
        const q=e.roost;
        e.y=roof(e)+h;
        const goal=clamp(p.x,q.x+30,q.x+q.w-30);
        e.x=approach(e.x,goal,dt*e.stats.speed*(d<260?1:.6));
        e.stridePx+=abs(e.x-from);gait(e,(e.x-from)/dt/60);
      }else{
        const goal=clamp(p.x,e.originX-210,e.originX+210);
        e.x=approach(e.x,goal,dt*e.stats.speed*.8);
        e.y=home+7*sin(s.time*2+e.seed);
        e.thread=e.anchor;
        e.stridePx+=abs(e.x-from);gait(e,(e.x-from)/dt/60);
      }
    }
  },'drone');

  // 3. The rod fisher -------------------------------------------------------
  function cutLine(s,e,how){
    e.reel=null;e.lineCutAt=s.time;e.lineHow=how;
    s.emit('snap',{x:(e.x+s.p.x)/2,y:s.p.y-90,face:e.face,kind:e.kind});
    if(how==='cut'){s.p.energy=min(s.p.maxEnergy,s.p.energy+14);daze(s,e,.85)}
    else{e.vx=0;action(e,'recover',.6)}
  }
  define('angler',{hp:9,height:148,r:28,speed:112,reach:500,wind:1,duration:.5,wait:.8},'flesh',{
    struck(s,e,amount,dir,push,source){
      if(e.reel&&source!=='parry'){cutLine(s,e,'cut')}
      return amount;
    },
    step(s,e,dt){
      if(!begin(s,e,dt))return;
      const p=s.p,dx=p.x-e.x,d=abs(dx),dy=p.y-e.y;
      if(e.reel){
        const r=e.reel;
        r.t+=dt;
        e.face=unit(dx,e.face);
        if(p.hp<=0||p.hook||p.action==='dash'){cutLine(s,e,'slip');return}
        if(p.swingId!==r.swing&&p.action==='attack'&&p.progress>.2){cutLine(s,e,'cut');return}
        if(p.action==='parry'&&!p.deflected){
          // Brace against the pull: the fisher comes to the hook instead.
          counter(s,e,-e.face);e.reel=null;e.lineCutAt=s.time;e.lineHow='yank';
          e.push=e.face*620;daze(s,e,1.3);e.crackAt=s.time;return;
        }
        if(d<92){
          e.reel=null;p.vx=0;warn(s,e,'slash',.34,126);return;
        }
        const f=p.surface,dir=-unit(dx);
        const rim=f&&(dir>0?f.x+f.w-p.x:p.x-f.x);
        if(r.t>1.7||p.ground&&f!==e.surface&&rim<46||abs(dy)>330){cutLine(s,e,'slip');return}
        if(p.action!=='hurt')p.vx=dir*(p.ground?470:380)*smooth(r.t/.22);
        r.zap=(r.zap||0)+dt;
        e.vx=0;
        return;
      }
      if(e.action==='windup'){
        e.vx=approach(e.vx,0,dt*1500);tread(e,dt);
        if(e.move==='chain'&&e.progress<.68)e.face=unit(dx,e.face);
        if(e.progress>=1)go(e,e.move==='chain'?.46:.32);
        return;
      }
      if(e.action==='attack'){
        const gap=dx*e.face;
        if(e.move==='chain'){
          // The lure crosses its whole range in the first half of the cast.
          const reach=e.range*clamp(e.progress/.5,0,1);
          e.lure=e.progress<.5?reach:e.range*(1-smooth((e.progress-.5)/.5));
          if(!e.hit&&e.progress<.56&&gap>40&&gap<reach+16&&dy>-118&&dy<74){
            e.hit=true;
            if(p.action==='parry'){
              counter(s,e,-e.face);sim.wound(s,e,1,-e.face,120,'parry');
              if(e.hp>0){e.push=e.face*640;daze(s,e,1.3)}
              return;
            }
            if(p.action!=='dash'&&p.invulnerable<=0&&!p.hook){
              e.reel={t:0,swing:p.swingId};e.lure=0;e.connected=true;
              s.emit('snare',{x:p.x,y:p.y-84,face:e.face,kind:e.kind});
              go(e,9);
              return;
            }
          }
        }else{
          e.vx=e.face*150*sin(PI*min(1,e.progress*1.4));tread(e,dt);
          if(e.progress>.2&&e.progress<.6&&gap>-10&&gap<e.range&&dy>-128&&dy<70)
            if(touch(s,e,e.face)==='parry')return;
        }
        if(e.progress>=1){e.lure=0;e.vx=0;action(e,'recover',e.connected?.5:.8)}
        return;
      }
      if(e.action==='recover'||stunned(e)){
        e.vx=approach(e.vx,0,dt*2000);tread(e,dt);
        if(settleStun(e))e.cooldown=max(e.cooldown,.55);
        return;
      }
      e.face=unit(dx,e.face);
      if(e.cooldown===0&&abs(dy)<150&&turn(s,e)){
        if(d<120){warn(s,e,'slash',.42,126);return}
        if(d>150&&d<e.stats.reach-20&&!p.hook){warn(s,e,'chain',.80,e.stats.reach);return}
      }
      // Keep the long cast: yield ground slowly, never chase.
      const want=d<230?-e.face*e.stats.speed:d>430?e.face*e.stats.speed:0;
      e.vx=approach(e.vx,want,dt*900);tread(e,dt);
    }
  });

  // 4. The wing rider -------------------------------------------------------
  function ditch(s,e){
    // Knocked out of the sky. Over water the wings are the last thing seen.
    const f=floorUnder(s,e.x,e.y,1400);
    e.mode='crash';e.role='drone';e.vy=-90;e.crashX=clamp(e.push||0,-260,260);
    e.path=null;
    if(f){e.landing=f;}
    else e.landing=null;
    action(e,'stunned',6);
    s.emit('snap',{x:e.x,y:e.y-60,face:e.face,kind:e.kind});
  }
  define('hezarfen',{hp:7,height:118,r:30,speed:262,reach:560,wind:1,duration:.9,wait:.9},'flesh',{fling:false,
    settle(s,e){e.mode='perch';e.perchY=e.y;e.lane=e.y},
    struck(s,e,amount,dir,push,source){
      if(e.mode==='air'&&(source==='bow'||source==='parry')||e.mode==='perch'&&source==='bow')e.shotDown=true;
      return amount;
    },
    step(s,e,dt){
      if(!begin(s,e,dt))return;
      const p=s.p,dx=p.x-e.x,d=abs(dx);
      if(e.shotDown){e.shotDown=false;ditch(s,e);return}
      if(e.mode==='perch'){
        if(stunned(e)){if(e.progress>=1)action(e,'idle')}
        e.face=unit(dx,e.face);
        if(d<620&&abs(p.y-e.y)<760||e.hp<e.maxHp){
          e.mode='air';e.cooldown=.9;e.launchAt=s.time;e.side=-unit(dx);action(e,'run');
          s.emit('flap',{...points(e),kind:e.kind});
        }
        return;
      }
      if(e.mode==='crash'){
        e.vy+=1500*dt;e.y+=e.vy*dt;e.x+=e.crashX*dt;
        const f=e.landing;
        if(!f){
          e.dropTo=e.y+400;
          if(e.y>e.originY+520||e.y>760){
            e.overboard=true;e.hidden=false;
            s.emit('splash',{x:e.x,y:min(e.y,716),kind:e.kind,face:1});
            sim.wound(s,e,e.hp,1,0,'parry');
          }
          return;
        }
        e.x=clamp(e.x,f.x+26,f.x+f.w-26);
        const deck=deckY(f,e.x);
        if(e.y>=deck){
          e.y=deck;e.vy=0;e.mode='ground';e.role='hezarfen';e.surface=f;e.push=0;
          e.landAt=s.time;s.emit('paws',{...points(e),kind:e.kind,hard:true});
          daze(s,e,1.25);
        }
        return;
      }
      if(e.mode==='ground'){
        // Winded on foot: one wing buffet, then a running take-off.
        const f=e.surface;
        e.y=deckY(f,e.x);
        if(stunned(e)||e.action==='recover'){
          e.vx=0;tread(e,dt);
          if(e.progress>=1){action(e,'idle');e.groundUntil=e.groundUntil>s.time?e.groundUntil:s.time+1.5}
          return;
        }
        if(e.action==='windup'){tread(e,dt);if(e.progress>=1)go(e,.34);return}
        if(e.action==='attack'){
          const gap=dx*e.face;
          if(e.progress>.18&&e.progress<.6&&gap>-20&&gap<128&&abs(p.y-e.y)<110)
            if(touch(s,e,e.face)==='parry')return;
          if(e.progress>=1)action(e,'recover',.5);
          return;
        }
        e.face=unit(dx,e.face);
        if(d<116&&e.cooldown===0&&turn(s,e)){warn(s,e,'slash',.42,126);return}
        if(s.time>(e.groundUntil||0)){
          e.mode='air';e.role='drone';e.launchAt=s.time;e.cooldown=1.1;e.side=-unit(dx);action(e,'run');
          s.emit('flap',{...points(e),kind:e.kind});return;
        }
        e.vx=approach(e.vx,-e.face*120,dt*900);tread(e,dt);
        return;
      }
      // On the wing.
      if(e.action==='hurt'||e.action==='stunned'){
        e.y+=30*dt;e.x+=e.push*dt;
        if(e.progress>=1)action(e,'run');
        return;
      }
      if(e.path){
        // A dive is one parabola through the marked point and out again.
        const a=e.path;
        a.t+=dt/a.time;
        const u=min(1,a.t),x=a.x0+(a.x1-a.x0)*u,k=2*u-1;
        const y=a.low-(a.low-(u<.5?a.y0:a.y1))*k*k;
        e.vx=(x-e.x)/dt;e.vy=(y-e.y)/dt;e.x=x;e.y=y;
        const dy=p.y-e.y;
        if(!e.hit&&u>.2&&u<.82&&abs(p.x-x)<62&&dy>-70&&dy<118){
          if(p.action==='dash'){if(!e.evaded){e.evaded=true;p.energy=min(p.maxEnergy,p.energy+8)}}
          else if(touch(s,e,e.face,{push:160})==='parry')return;
        }
        if(u>=1){e.path=null;e.side=e.face;action(e,'run');e.cooldown=1.15}
        return;
      }
      if(e.action==='windup'){
        // Hang on the wind with both wings raised, then fold.
        e.vx=approach(e.vx,0,dt*900);e.x+=e.vx*dt;e.y-=26*dt;
        if(e.move==='swoop'){
          if(e.progress<.6){e.face=unit(dx,e.face);e.mark={x:p.x,y:p.y}}
        }else e.face=unit(e.vx||dx,e.face);
        if(e.progress>=1){
          if(e.move==='swoop'){
            const m=e.mark,span=2*(m.x-e.x);
            const over=e.face*max(300,abs(span));
            e.path={t:0,time:.62+abs(over)/1500,x0:e.x,y0:e.y,x1:e.x+over,y1:min(e.y,m.y-230),low:m.y-6};
            go(e,e.path.time);
            s.emit('dive',{...points(e),kind:e.kind});
          }else{e.dropped=0;e.runDir=unit(dx,e.face);e.face=e.runDir;go(e,1.05)}
        }
        return;
      }
      if(e.action==='attack'){
        // Bombing run: straight across, three tulips of fire underneath.
        e.vx=approach(e.vx,e.runDir*520,dt*1700);e.x+=e.vx*dt;
        const n=min(3,Math.floor(e.progress*3.6));
        while(e.dropped<n){
          e.dropped++;
          throwAt(s,e,e.x,e.y-8,e.x+e.vx*.35,e.y+260,.7,1050,'tulip',{life:.42,r:34});
          s.emit('fire',{x:e.x,y:e.y,kind:e.kind,face:e.face});
        }
        if(e.progress>=1){action(e,'run');e.side=unit(e.x-p.x);e.cooldown=.95}
        return;
      }
      const alt=min(p.y-262,(e.surface?deckY(e.surface,clamp(e.x,e.surface.x,e.surface.x+e.surface.w)):p.y)-230);
      const sway=sin(s.time*.9+e.seed);
      const goalX=clamp(p.x+e.side*(250+70*sway),e.originX-880,e.originX+880);
      if(e.watch){
        const b=e.surface;e.vx=approach(e.vx,clamp((clamp(goalX,b.x-60,b.x+b.w+60)-e.x)*2.4,-e.stats.speed,e.stats.speed),dt*760);
      }else e.vx=approach(e.vx,clamp((goalX-e.x)*2.4,-e.stats.speed*1.3,e.stats.speed*1.3),dt*760);
      const from=e.x;
      e.x+=(e.vx+e.push)*dt;
      const vy=clamp((alt+22*sin(s.time*2.1+e.seed)-e.y)*2.2,-330,260);
      e.vy=approach(e.vy||0,vy,dt*1200);e.y+=e.vy*dt;
      e.face=abs(e.vx)>90?unit(e.vx):unit(dx,e.face);
      e.stridePx+=abs(e.x-from);
      if(e.action==='idle')action(e,'run');
      if(e.cooldown===0&&d<560&&d>90&&p.y-e.y>120&&p.y-e.y<560){
        if(e.attackNumber%3===2&&d>170){warn(s,e,'shot',.46,560);e.aim=PI/2;e.lanes=0;return}
        if(turn(s,e)){warn(s,e,'swoop',.66,max(120,abs(dx)*2));return}
      }
    }
  },'drone');

  // 5. The porter and his thrower ------------------------------------------
  function dismount(s,e,dir){
    if(!e.rider)return;
    e.rider=false;e.riderOff=s.time;e.stats.height=176;
    s.emit('tumble',{...points(e),kind:'cirak'});
    const boy=recruit(s,e,'cirak',e.id+'-cirak');
    boy.x=clamp(e.x-e.face*20,e.surface.x+24,e.surface.x+e.surface.w-24);
    boy.y=e.y-150;boy.vy=-260;boy.drop=true;boy.push=(dir||-e.face)*240;boy.face=e.face;
    daze(s,boy,1.0);boy.ready=true;
  }
  function recruit(s,e,kind,id){
    const base=actors[kind],stats={...base};
    const foe={id,kind,surface:e.surface,x:e.x,y:e.y,originX:e.x,originY:e.surface.y,role:sim.kit.roles[kind]||kind,stats,
      hp:stats.hp,maxHp:stats.hp,face:e.face,phase:1,aim:PI,vx:0,vy:0,seed:e.seed+1.37,action:'idle',progress:0,
      duration:0,actionTime:0,flash:0,push:0,stridePx:0,hitAt:-5,hitCombo:0,hitSource:'',cooldown:.6,attackNumber:0,
      lastSwing:-1,boss:false,move:'',range:stats.reach,hit:false,awake:false,mode:''};
    // A helper belongs to the same fight as the one he came with.
    if(e.fight!=null)Object.assign(foe,{fight:e.fight,woken:true});
    s.enemies.push(foe);
    return foe;
  }
  function rocket(s,e,x,y){
    const p=s.p,time=clamp(.62+abs(p.x-x)/900,.66,1.15);
    throwAt(s,e,x,y,p.x+clamp(p.vx*.35,-150,150),p.y-10,time,980,'rocket',{life:.44,r:44});
    s.emit('fire',{x,y,kind:'cirak',face:e.face});
  }
  define('hamal',{hp:18,height:232,r:44,speed:92,reach:150,wind:1,duration:.5,wait:.8},'armor',{
    settle(s,e){e.rider=true;e.throwAt=s.time+1.4},
    struck(s,e,amount,dir,push,source){
      const p=s.p;
      const over=source==='blade'&&(p.plungeSwing===p.swingId||p.y<e.y-150);
      const high=source==='bow'&&e.pin&&e.pin.y<-166;
      if(e.rider&&(over||high||source==='parry'&&e.move==='rush')){
        dismount(s,e,dir);
        if(over)e.stagger=true;
        return high?1:amount;
      }
      const heavy=source==='blade'&&(p.combo===3||p.riposteSwing===p.swingId||p.crownSwing===p.swingId);
      const covered=dir===-e.face&&source!=='parry'&&source!=='cargo'&&!heavy&&
        !(stunned(e)||e.action==='recover'||e.action==='attack'&&e.move!=='rush');
      if(covered){
        e.guardAt=s.time;e.pin=null;e.trayHit=s.time;
        s.emit('guard',{...points(e),kind:e.kind,blocked:true,height:176});
        return 0;
      }
      return amount;
    },
    step(s,e,dt){
      if(!begin(s,e,dt))return;
      const p=s.p,dx=p.x-e.x,d=abs(dx),dy=p.y-e.y;
      if(e.hitAt===s.time||s.time-e.hitAt<dt*1.5)e.push*=.36;
      if(e.stagger){e.stagger=false;daze(s,e,1.1)}
      if(e.rider&&s.time>e.throwAt&&d<620&&d>120&&!stunned(e)){
        if(!e.tossAt||s.time-e.tossAt>1.2){e.tossAt=s.time;s.emit('windup',{...points(e),kind:'cirak',move:'shot'})}
        if(s.time-e.tossAt>.46){
          rocket(s,e,e.x+e.face*18,e.y-216);
          e.releaseAt=s.time;e.throwAt=s.time+2.3;e.tossAt=0;
        }
      }
      if(e.action==='windup'){
        e.vx=approach(e.vx,0,dt*900);tread(e,dt);
        if(e.progress>=1)go(e,e.move==='rush'?1.25:.46);
        return;
      }
      if(e.action==='attack'){
        const gap=dx*e.face;
        if(e.move==='rush'){
          e.vx=e.face*430*smooth(e.actionTime/.25);
          const edge=tread(e,dt);
          if(gap>-30&&gap<82&&dy>-112&&dy<60){
            if(p.action==='dash'){if(!e.evaded){e.evaded=true;e.openBack=s.time+1.2}}
            else if(touch(s,e,e.face,{push:320})==='parry')return;
          }
          if(edge||e.progress>=1||gap<-210||e.connected){
            if(edge)s.emit('slam',{...points(e),kind:e.kind});
            e.vx=0;e.openBack=max(e.openBack||0,s.time+.9);
            action(e,'recover',edge?1.15:.9);
          }
          return;
        }
        e.vx=e.face*210*sin(PI*min(1,e.progress*1.5));tread(e,dt);
        if(e.progress>.24&&e.progress<.6&&gap>-16&&gap<e.range&&dy>-150&&dy<70)
          if(touch(s,e,e.face,{push:240})==='parry')return;
        if(e.progress>=1){e.vx=0;action(e,'recover',.72)}
        return;
      }
      if(e.action==='recover'||stunned(e)){
        e.vx=approach(e.vx,0,dt*1500);tread(e,dt);
        if(settleStun(e))e.cooldown=max(e.cooldown,.4);
        return;
      }
      // A heavy man turns late. Getting behind him is worth the trouble.
      if(unit(dx,e.face)!==e.face){
        e.turnFor=(e.turnFor||0)+dt;
        if(e.turnFor>.42){e.face=-e.face;e.turnFor=0}
        else{e.vx=approach(e.vx,0,dt*900);tread(e,dt);return}
      }else e.turnFor=0;
      if(e.cooldown===0&&abs(dy)<170&&turn(s,e)){
        if(d<138){warn(s,e,'slash',.62,146);return}
        if(d>210&&d<470&&e.attackNumber%2===0||d<400&&!e.rider){warn(s,e,'rush',.74,min(520,d+190));return}
        if(e.attackNumber%2===1&&d<300)e.attackNumber++;
      }
      const want=d>112?e.face*e.stats.speed*(e.rider?1:1.5):0;
      e.vx=approach(e.vx,want,dt*600);tread(e,dt);
    }
  });
  define('cirak',{hp:4,height:112,r:22,speed:268,reach:520,wind:1,duration:.4,wait:.7},'flesh',{
    step(s,e,dt){
      if(!begin(s,e,dt))return;
      const p=s.p,dx=p.x-e.x,d=abs(dx);
      if(e.drop){
        const deck=deckY(e.surface,e.x);
        e.vy+=1900*dt;e.y=min(deck,e.y+e.vy*dt);
        e.x=clamp(e.x+e.push*dt,e.surface.x+20,e.surface.x+e.surface.w-20);
        if(e.y>=deck){e.drop=false;e.vy=0;s.emit('paws',{...points(e),kind:e.kind})}
        return;
      }
      if(stunned(e)||e.action==='recover'){
        e.vx=approach(e.vx,0,dt*1600);tread(e,dt);
        if(settleStun(e))e.cooldown=max(e.cooldown,.5);
        return;
      }
      if(e.action==='windup'){
        e.vx=approach(e.vx,0,dt*1500);tread(e,dt);
        if(e.progress<.7)e.face=unit(dx,e.face);
        if(e.progress>=1){go(e,.34);rocket(s,e,e.x+e.face*16,e.y-98);e.releaseAt=s.time}
        return;
      }
      if(e.action==='attack'){if(e.progress>=1)action(e,'recover',.4);return}
      const b=e.surface,away=-unit(dx,e.face);
      const room=away>0?b.x+b.w-e.x:e.x-b.x;
      if(e.cooldown===0&&d>150&&d<540&&abs(p.y-e.y)<300){e.aim=atan2(-180,dx);warn(s,e,'shot',.48,520);return}
      // Cornered, he bolts under the blade to the far side.
      if(d<190&&room<70)e.bolt=s.time+.7;
      const bolt=e.bolt>s.time;
      const want=bolt?-away*e.stats.speed*1.4:d<300?away*e.stats.speed:d>430?-away*e.stats.speed*.8:0;
      e.vx=approach(e.vx,want,dt*1600);
      e.face=abs(e.vx)>70?unit(e.vx):unit(dx,e.face);
      tread(e,dt);
    }
  });

  // 6. The chestnut cart ----------------------------------------------------
  function light(s,e,span){
    if(e.fuse)return;
    e.fuse=s.time+span;e.fuseSpan=span;
    s.emit('fuse',{...points(e),kind:e.kind});
  }
  function boom(s,e){
    const p=s.p,R=152,y=e.y-54;
    e.boomAt=s.time;e.fuse=0;e.bursting=true;
    s.emit('blast',{x:e.x,y:e.y,r:R,kind:e.kind,face:e.face});
    s.emit('slam',{...points(e),kind:e.kind});
    if(p.hp>0&&hypot(p.x-e.x,(p.y-70-y)*.86)<R){
      if(p.action==='parry')counter(s,e,unit(e.x-p.x,p.braceFace));
      else hurt(s,unit(p.x-e.x,e.face));
    }
    for(const o of s.enemies){
      if(o===e||o.hp<=0||o.boss||o.hidden||hypot(o.x-e.x,(o.y-o.stats.height*.5-y)*.86)>R+34)continue;
      if(o.kind==='kestane'){light(s,o,.28);continue}
      sim.wound(s,o,6,unit(o.x-e.x,1),330,'cargo');
      if(o.hp>0)sim.kit.disrupt(s,o,1.1);
    }
    sim.wound(s,e,e.hp,e.face,0,'cargo');
  }
  define('kestane',{hp:5,height:128,r:50,speed:470,reach:240,wind:1,duration:3,wait:.8},'machine',{fling:false,
    settle(s,e){e.mode='still';e.roll=0},
    struck(s,e,amount,dir,push,source){
      if(e.bursting)return amount;
      if(source==='cargo')return amount;
      // A blow never simply breaks it: it lights the coals and sends it off.
      const kick=source==='blade'?(s.p.combo===3||s.p.riposteSwing===s.p.swingId?640:470):source==='parry'?700:60;
      e.kick=dir*kick;e.wakeAt??=s.time;e.mode='kicked';
      light(s,e,source==='bow'?.55:source==='parry'?.8:.95);
      return min(amount,max(0,e.hp-1))||(e.flash=.098,e.hitAt=s.time,0);
    },
    step(s,e,dt){
      if(!begin(s,e,dt))return;
      const p=s.p,dx=p.x-e.x,d=abs(dx),dy=p.y-e.y;
      const roll=()=>{const from=e.x,edge=tread(e,dt);e.roll+=(e.x-from)/27;return edge};
      if(e.fuse&&s.time>=e.fuse){boom(s,e);return}
      if(e.mode==='still'){
        e.vx=0;e.y=deckY(e.surface,e.x);
        if(d<(s.arena&&e.fight===s.arena.n?900:236)&&abs(dy)<(s.arena?260:120)){
          e.mode='wake';e.wakeAt=s.time;e.face=unit(dx,e.face);warn(s,e,'rush',.72,330);
        }
        return;
      }
      if(e.mode==='kicked'){
        if(e.kick){e.vx=e.kick;e.kick=0}
        e.vx=approach(e.vx,0,dt*330);
        if(roll())e.vx=-e.vx*.45;
        // Anything it runs into sets it off early.
        if(abs(e.vx)>150)for(const o of s.enemies)
          if(o!==e&&o.hp>0&&!o.boss&&!o.hidden&&abs(o.x-e.x)<o.stats.r+46&&abs(o.y-e.y)<90){boom(s,e);return}
        return;
      }
      if(stunned(e)){roll();if(e.progress>=1){action(e,'idle');e.mode='wake'}return}
      if(e.action==='windup'){e.vx=approach(e.vx,-e.face*40,dt*400);roll();if(e.progress>=1)go(e,3.1);return}
      if(e.action==='attack'){
        const want=unit(dx,e.face);
        if(want!==e.face&&d>60)e.face=want;
        e.vx=approach(e.vx,e.face*e.stats.speed,dt*(e.vx*e.face<0?900:560));
        const edge=roll();
        if(d<92&&abs(dy)<130||e.progress>=1||edge&&abs(e.vx)>200)light(s,e,.46);
        if(e.fuse)e.vx=approach(e.vx,0,dt*900);
        if(e.progress>=1)action(e,'recover',1);
        return;
      }
      roll();
      if(!e.fuse)light(s,e,.46);
    }
  });

  // 7. The bladed top -------------------------------------------------------
  define('topac',{hp:10,height:158,r:34,speed:128,reach:300,wind:1,duration:2.1,wait:.9},'armor',{fling:false,
    settle(s,e){e.spin=0;e.rate=1.6},
    struck(s,e,amount,dir,push,source){
      const p=s.p,whirl=e.action==='attack';
      if(!whirl)return e.action==='stunned'?amount+1:amount;
      const top=source==='blade'&&(p.plungeSwing===p.swingId||p.crownSwing===p.swingId&&p.combo===3);
      if(top||source==='parry'||source==='cargo'){e.broke=true;return amount+1}
      // Steel on steel: the skirt throws the blow, but each one costs it speed.
      e.guardAt=s.time;e.pin=null;e.actionTime=min(e.duration,e.actionTime+.16);
      if(source==='blade'&&p.ground)p.vx=-p.face*330;
      s.emit('guard',{...points(e),kind:e.kind,blocked:true,height:120});
      return 0;
    },
    step(s,e,dt){
      if(!begin(s,e,dt))return;
      const p=s.p,dx=p.x-e.x,d=abs(dx),dy=p.y-e.y;
      const goal=e.action==='attack'?27:e.action==='windup'?4+23*e.progress**2:stunned(e)?.9:e.action==='recover'?5*(1-e.progress)+1:1.9;
      e.rate=approach(e.rate,goal,dt*(e.broke||stunned(e)?70:34));
      e.spin+=e.rate*dt;
      if(e.broke){e.broke=false;daze(s,e,1.5);e.openBack=0}
      if(e.action==='windup'){
        e.vx=approach(e.vx,0,dt*700);tread(e,dt);
        if(e.progress>=1){go(e,2.1);e.whirlDir=unit(dx,e.face);e.nextCut=0;s.emit('whirr',{...points(e),kind:e.kind})}
        return;
      }
      if(e.action==='attack'){
        // Drawn towards the runner like a top on a tilted tray.
        const b=e.surface;
        e.vx+=(unit(dx,e.whirlDir)*640-e.vx*.9)*dt;
        e.vx=clamp(e.vx,-385,385);
        if(tread(e,dt)){e.vx=-e.vx*.9;s.emit('guard',{...points(e),kind:e.kind,blocked:true,height:60})}
        e.face=unit(e.vx,e.face);
        if(s.time>=(e.nextCut||0)&&d<72&&dy>-150&&dy<60){
          e.hit=false;e.nextCut=s.time+.42;
          const r=touch(s,e,unit(dx,e.face),{push:200});
          if(r==='parry')return;
          if(r==='hit')e.vx=-unit(dx)*260;
        }
        if(e.progress>=1){e.vx*=.3;action(e,'recover',1.15);e.openBack=0}
        return;
      }
      if(e.action==='recover'||stunned(e)){
        e.vx=approach(e.vx,0,dt*420);tread(e,dt);
        if(settleStun(e))e.cooldown=max(e.cooldown,.55);
        return;
      }
      e.face=unit(dx,e.face);
      if(e.cooldown===0&&d<330&&abs(dy)<190&&turn(s,e)){warn(s,e,'slash',.68,92);return}
      const want=d>250?e.face*e.stats.speed:d<150?-e.face*e.stats.speed*.7:sin(s.time*1.4+e.seed)*70;
      e.vx=approach(e.vx,want,dt*500);tread(e,dt);
    }
  });

  // 8. The chained eel ------------------------------------------------------
  define('chainmaw',{hp:12,height:170,r:38,speed:232,reach:200,wind:1,duration:.5,wait:.9},'machine',{fling:false,
    settle(s,e){
      e.trace=true;e.hidden=true;e.mode=e.pool?'pool':'under';e.out=0;
      if(e.pool){e.y=e.pool.y??700;e.x=clamp(e.x,e.pool.x0,e.pool.x1)}
    },
    struck(s,e,amount){return e.hidden?0:amount},
    // Called into a fight it is already under the boards.
    arrive(s,e){e.ready=true;e.trace=true;e.hidden=true;e.out=0;e.mode=e.pool?'pool':'under';e.cooldown=.5;if(e.pool)e.y=e.pool.y??700},
    step(s,e,dt){
      if(!begin(s,e,dt)){if(e.hp>0)e.hidden=e.out<.12;return}
      const p=s.p,dx=p.x-e.x,d=abs(dx),dy=p.y-e.y;
      if(e.pool){
        const w=e.pool,top=w.y??700;
        if(e.mode==='pool'){
          e.hidden=true;e.out=0;e.y=top;
          const near=p.x>w.x0-150&&p.x<w.x1+150&&p.y<top+40;
          const goal=clamp(p.x+clamp(p.vx*.42,-150,150),w.x0+30,w.x1-30);
          if(e.action!=='windup'){
            e.x=approach(e.x,near?goal:(w.x0+w.x1)/2,dt*e.stats.speed*1.7);
            if(near&&e.cooldown===0&&(!p.ground||(p.x>w.x0-60&&p.x<w.x1+60)))warn(s,e,'erupt',.40,60);
          }else if(e.progress>=1){
            e.mode='leap';e.hidden=false;
            const high=clamp(top-(p.y-70),170,620);
            e.vy=-sqrt(2*1500*high);e.face=unit(dx,e.face);e.leapX=clamp(dx,-90,90);
            go(e,3);s.emit('splash',{x:e.x,y:top,kind:e.kind,face:e.face});
            s.emit('maw',{...points(e),kind:e.kind});
          }
          return;
        }
        // Up through the gap and back into the water on one arc.
        e.vy+=1500*dt;e.y+=e.vy*dt;e.x=clamp(e.x+e.leapX*dt,w.x0+16,w.x1-16);
        e.out=clamp((top-e.y)/e.stats.height,0,1);
        if(e.action==='attack'&&!e.hit&&abs(p.x-e.x)<56&&p.y>e.y-e.stats.height-30&&p.y-110<e.y&&e.vy<260)
          if(touch(s,e,unit(dx,1))==='parry'){e.vy=max(e.vy,120);return}
        if(e.y>=top){
          e.y=top;e.hidden=true;e.out=0;e.mode='pool';action(e,'idle');e.cooldown=1.1;
          s.emit('splash',{x:e.x,y:top,kind:e.kind,face:e.face});
        }
        return;
      }
      const b=e.surface;
      e.y=deckY(b,e.x);
      if(e.mode==='under'){
        e.out=approach(e.out,0,dt*4.2);e.hidden=e.out<.12;
        if(stunned(e)){if(e.progress>=1)action(e,'idle');return}
        if(e.action==='windup'){
          e.vx=0;
          if(e.progress>=1){
            e.mode='out';e.hidden=false;go(e,.52);
            s.emit('maw',{...points(e),kind:e.kind});s.emit('slam',{...points(e),kind:e.kind});
          }
          return;
        }
        if(!e.hidden)return;
        const same=p.x>b.x-30&&p.x<b.x+b.w+30&&abs(p.y-e.y)<260;
        const goal=same?p.x+clamp(p.vx*.3,-110,110):e.originX;
        e.vx=approach(e.vx,clamp((goal-e.x)*4,-e.stats.speed,e.stats.speed),dt*1300);
        tread(e,dt);
        if(same&&p.ground&&d<54&&e.cooldown===0&&turn(s,e)){
          e.vx=0;e.face=unit(p.vx||dx,e.face);warn(s,e,'erupt',.62,62);
        }
        return;
      }
      // Out of the boards: strike up, sway open, then one low bite.
      e.out=approach(e.out,1,dt*6.5);
      if(stunned(e)){if(e.progress>=1)action(e,'recover',.45);return}
      if(e.action==='attack'){
        if(e.move==='erupt'){
          if(!e.hit&&e.progress<.5&&d<58&&dy>-205&&dy<40)
            if(touch(s,e,unit(dx,e.face),{stagger:3})==='parry'){daze(s,e,1.5);return}
          if(e.progress>=1)action(e,'recover',1.0);
        }else{
          const gap=dx*e.face;
          if(!e.hit&&e.progress>.2&&e.progress<.62&&gap>-14&&gap<e.range&&dy>-116&&dy<50)
            if(touch(s,e,e.face,{stagger:3})==='parry'){daze(s,e,1.4);return}
          if(e.progress>=1){action(e,'recover',.8);e.bitten=true}
        }
        return;
      }
      if(e.action==='windup'){if(e.progress<.5)e.face=unit(dx,e.face);if(e.progress>=1)go(e,.44);return}
      if(e.action==='recover'){
        if(e.progress>.3&&!e.bitten)e.face=unit(dx,e.face);
        if(e.progress<1)return;
        if(!e.bitten&&d<230&&abs(dy)<150&&turn(s,e)){warn(s,e,'lunge',.52,188);return}
        e.bitten=false;e.mode='under';action(e,'idle');e.cooldown=.75;
        s.emit('splash',{x:e.x,y:e.y,kind:e.kind,face:e.face,small:true});
        return;
      }
      action(e,'recover',.3);
    }
  });

  // 9. The mosaic guard -----------------------------------------------------
  function scatter(s,e){
    const p=s.p,b=e.surface;
    const back=p.x-p.face*146;
    const x=clamp(back,b.x+40,b.x+b.w-40);
    e.drift={x0:e.x,x1:abs(x-e.x)<60?clamp(p.x+p.face*160,b.x+40,b.x+b.w-40):x,t:0};
    e.hidden=true;e.mode='tiles';e.scatterAt=s.time;e.vx=e.push=0;
    action(e,'recover',.62);
    s.emit('shards',{...points(e),kind:e.kind});
  }
  define('tessera',{hp:11,height:172,r:30,speed:124,reach:430,wind:1,duration:.42,wait:.8},'armor',{fling:false,
    settle(s,e){e.trace=true;e.mode='wall';e.whole=0;e.stele=true;e.originX=e.x},
    // Called into a fight: a run of loose stones gathers on the spot.
    arrive(s,e){
      e.ready=true;e.trace=true;e.hidden=true;e.whole=0;e.mode='tiles';e.scatterAt=s.time;
      const x=e.x;e.drift={x0:clamp(x+unit(x-s.p.x,1)*300,e.surface.x+24,e.surface.x+e.surface.w-24),x1:x,t:0};e.x=e.drift.x0;action(e,'recover',.95);
    },
    struck(s,e,amount,dir,push,source){
      if(e.mode==='wall'){e.mode='rise';action(e,'idle')}
      const open=stunned(e)||e.action==='attack';
      e.bruise=(e.bruise||0)+1;
      if(source==='blade'&&!open&&s.p.combo!==3&&s.p.crownSwing!==s.p.swingId&&
         s.time>(e.scatterNext||0)&&amount<e.hp){e.flee=true}
      return amount;
    },
    step(s,e,dt){
      if(!begin(s,e,dt))return;
      const p=s.p,dx=p.x-e.x,d=abs(dx),dy=p.y-e.y;
      if(e.flee){e.flee=false;e.scatterNext=s.time+2.7;scatter(s,e);return}
      if(e.mode==='wall'){
        e.vx=0;e.y=deckY(e.surface,e.x);e.whole=0;
        if(d<330&&abs(dy)<220){e.mode='rise';action(e,'recover',.8);s.emit('assemble',{...points(e),kind:e.kind})}
        return;
      }
      if(e.mode==='tiles'){
        const a=e.drift;
        a.t=min(1,e.progress/.86);
        e.x=a.x0+(a.x1-a.x0)*smooth(a.t);e.y=deckY(e.surface,e.x);
        e.face=unit(dx,e.face);
        e.hidden=e.progress<.74;e.whole=e.hidden?0:(e.progress-.74)/.26;
        if(e.progress>=1){e.mode='';e.hidden=false;e.whole=1;e.cooldown=0;warn(s,e,'slash',.44,176)}
        return;
      }
      e.whole=approach(e.whole,1,dt*1.7);
      if(e.mode==='rise'){if(e.whole>=1&&!stunned(e)){e.mode='';action(e,'idle')}if(e.action==='recover'&&e.progress<1)return}
      if(e.action==='windup'){
        e.vx=approach(e.vx,0,dt*800);tread(e,dt);
        if(e.move==='shot'){
          if(e.progress<.8)e.face=unit(dx,e.face);
          e.aim=atan2(p.y-78-(e.y-100),dx);
        }
        if(e.progress>=1){e.sent=0;go(e,e.move==='shot'?.95:.40)}
        return;
      }
      if(e.action==='attack'){
        const gap=dx*e.face;
        if(e.move==='shot'){
          // Five stones leave the halo one after another, each re-aimed.
          const n=min(5,Math.floor(e.progress*6));
          while(e.sent<n){
            const a=-PI/2+(e.sent-2)*.62,x=e.x+cos(a)*46*e.face,y=e.y-134+sin(a)*46;
            e.sent++;
            shot(s,x,y,atan2(p.y-78-y,p.x-x),430,false,e);
            s.shots[s.shots.length-1].skin='tile';
            s.emit('fire',{x,y,kind:e.kind,face:e.face});
          }
        }else{
          e.vx=e.face*300*sin(PI*min(1,e.progress*1.5));tread(e,dt);
          if(e.progress>.16&&e.progress<.58&&gap>-10&&gap<e.range&&dy>-120&&dy<70)
            if(touch(s,e,e.face,{stagger:3})==='parry'){if(e.hp>0)daze(s,e,1.4);return}
        }
        if(e.progress>=1){e.vx=0;action(e,'recover',.66)}
        return;
      }
      if(e.action==='recover'||stunned(e)){
        e.vx=approach(e.vx,0,dt*900);tread(e,dt);
        if(settleStun(e))e.cooldown=max(e.cooldown,.45);
        return;
      }
      e.face=unit(dx,e.face);
      if(e.cooldown===0&&abs(dy)<230){
        if(d<172&&abs(dy)<140&&turn(s,e)){warn(s,e,'slash',.56,176);return}
        if(d>190&&d<440){e.lanes=0;warn(s,e,'shot',.70,430);return}
      }
      const want=d>205?e.face*e.stats.speed:d<96?-e.face*e.stats.speed*.8:0;
      e.vx=approach(e.vx,want,dt*420);tread(e,dt);
    }
  });

  // The hooked runner gets one short order.
  const step=sim.update,order={action:'attack',text:'Cut the line',ready:true};
  sim.update=function(s,input,dt){
    step(s,input,dt);
    window.RainNewFoes.prey=s.p;
    // Called into a fight: some kinds swap the common way in for their own.
    if(s.arena)for(const e of s.enemies)if(e.entry){
      const own=sim.kit.minds[e.kind]?.arrive;
      if(own){e.entry=null;e.air=null;own(s,e);s.emit('arenaenter',{x:e.x,y:e.y,from:'own',kind:e.kind,face:e.face})}
    }
    if(!s.done)for(const e of s.enemies)if(e.reel){s.trick=order;break}
  };
  // Bench and set-piece helper: drop one onto a deck in a running street.
  function spawn(s,kind,x,extra={}){
    const at=extra.surface||floorUnder(s,x,extra.y??-900,2600)||s.surfaces[0];
    const e=recruit(s,{surface:at,x,y:at.y-(extra.lift||0),face:-1,seed:s.enemies.length*2.96},kind,'spawn-'+kind+'-'+Math.round(x));
    e.originY=e.y;e.seed-=1.37;
    return Object.assign(e,extra);
  }
  window.RainNewFoes={kinds,deckY,spawn};
})();

/* Drawing. Every body is a set of parts baked once at three times the figure
   scale: sculpted plates share the painted atlases' ink, brass and wear, and
   limbs are cut and re-dyed from the same sheets. Only joints move per frame. */
(() => {
  'use strict';
  if(typeof document==='undefined'||!document.currentScript)return;
  const {abs,min,max,sin,cos,atan2,hypot,sqrt,exp,PI}=Math,TAU=2*PI;
  const {kinds,deckY}=window.RainNewFoes;
  const src=document.currentScript.src,options=()=>window.RainPaintOptions;
  const calm=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const clamp=(x,lo=0,hi=1)=>min(hi,max(lo,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const pulse=(t,a,b,c)=>t<=a||t>=c?0:t<b?ease((t-a)/(b-a)):1-ease((t-b)/(c-b));
  const hash=n=>{const v=sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)};
  const INK='#130d1c',S=3;
  const sheets={},parts={};
  function sheet(name,optional){
    return new Promise(done=>{
      const image=new Image();
      image.onload=()=>{sheets[name]=image;done()};
      image.onerror=()=>done(optional?undefined:console.error('Missing artwork: '+name));
      image.src=window.RainTextures?.[name+'.webp']||new URL('art/'+name+'.webp',src).href;
    });
  }
  function board(w,h){
    const image=document.createElement('canvas');image.width=max(1,Math.ceil(w));image.height=max(1,Math.ceil(h));
    return [image,image.getContext('2d',options())];
  }
  // Pieces of the painted sheets, optionally re-dyed without losing the ink.
  const crops={
    cuffA:['foe-limbs',110,20,235,405],shinA:['foe-limbs',565,20,250,410],domeA:['foe-limbs',972,20,253,405],
    fistA:['foe-limbs',1440,20,212,405],skirtB:['foe-limbs',83,462,278,410],shinB:['foe-limbs',510,462,314,410],
    domeB:['foe-limbs',940,462,312,410],fistB:['foe-limbs',1418,462,230,410],
    baton:['foe-relics',160,10,160,855],kama:['foe-relics',460,40,270,420],eagle:['foe-relics',785,0,325,300],anchor:['foe-relics',1125,450,640,425],
shaftA:['foe-limbs',565,20,250,285],bootA:['foe-limbs',558,295,267,144],shaftB:['foe-limbs',509,462,314,262],bootB:['foe-limbs',502,714,330,164],
    guardT:['foe-body',132,1,289,497],viperT:['foe-body',632,4,270,495],hunterT:['foe-body',1143,0,282,501],
    lordT:['foe-body',99,505,338,516],ferryT:['foe-body',557,505,417,515],lampT:['foe-body',1180,575,277,330],fan:['foe-body',1100,600,125,125],
    disc:['foe-relics',1370,680,156,156],furnace:['foe-body',832,690,145,185],spire:['foe-relics',905,300,90,555],
    plateA:['foe-limbs',1010,60,190,120],plateB:['foe-limbs',1000,500,230,150],cloth:['foe-limbs',150,300,170,110],
    plateAG:['foe-limbs',1030,70,150,100],plateBG:['foe-limbs',1000,500,230,150],clothG:['foe-body',190,330,170,110]
  };
  const cuts=new Map();
  function cut(name,dye,strength=.8,lift=0){
    const key=name+dye+strength+lift;
    let image=cuts.get(key);
    if(image)return image;
    const [sheetName,x,y,w,h]=crops[name],k=name.endsWith('T')?.8:.62;
    let c;[image,c]=board(w*k,h*k);
    const copy=()=>c.drawImage(sheets[sheetName],x,y,w,h,0,0,w*k,h*k);
    c.imageSmoothingQuality='high';copy();
    if(dye){
      c.globalCompositeOperation='color';c.globalAlpha=strength;c.fillStyle=dye;c.fillRect(0,0,w*k,h*k);
      if(lift){c.globalCompositeOperation='soft-light';c.globalAlpha=lift;c.fillStyle='#fff3d0';c.fillRect(0,0,w*k,h*k)}
      c.globalCompositeOperation='destination-in';c.globalAlpha=1;copy();
    }
    cuts.set(key,image);return image;
  }
  // A baked plate and its brushes. Coordinates are figure units.
  function sculpt(w,h,x,y,paint){
    const [image,c]=board(w*S,h*S);
    c.scale(S,S);c.translate(-x,-y);c.lineJoin=c.lineCap='round';c.imageSmoothingQuality='high';
    let seed=w*13+h*7;
    const rnd=()=>hash(seed++);
    const P=d=>d instanceof Path2D?d:new Path2D(d);
    const K={
      ramp(x0,y0,x1,y1,colors){
        const g=c.createLinearGradient(x0,y0,x1,y1);
        colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
      },
      shape(d,fill,{ink=1.7,tex=.55,skin='plateA',rim='#ffdca6',light=.42,shade=.6,wear=8,box}={}){
        const p=P(d);
        if(ink){c.strokeStyle=INK;c.lineWidth=ink*1.25;c.stroke(p)}
        c.fillStyle=fill;c.fill(p);
        c.save();c.clip(p);
if(tex){
          // Real painted armour at the density of the old figures, never
          // stretched: overlapping patches of it, turned and offset.
          const [bx,by,bw,bh]=box||[x,y,w,h],pw=skin==='cloth'?34:40,ph=skin==='cloth'?22:26;
          for(let yy=by-6;yy<by+bh;yy+=ph*.8)for(let xx=bx-8;xx<bx+bw;xx+=pw*.82){
            c.save();c.translate(xx+pw/2+rnd()*6,yy+ph/2+rnd()*5);c.rotate((rnd()-.5)*.5);c.scale(rnd()<.5?-1:1,1);
            c.globalAlpha=min(1,tex*1.25);c.globalCompositeOperation='hard-light';
            c.drawImage(cut(skin+'G','#6f665f',1),-pw/2,-ph/2,pw,ph);c.restore();
          }
          // Brush mottling, soot below, wet grime running down.
          c.globalCompositeOperation='soft-light';
          for(let k=0;k<bw*bh/70;k++){
            c.globalAlpha=.16+.3*rnd();c.fillStyle=rnd()<.55?'#0b0a22':rnd()<.6?'#ffd9a0':'#4fb9c9';
            c.beginPath();c.ellipse(bx+rnd()*bw,by+rnd()*bh,1.5+5*rnd(),.7+1.8*rnd(),rnd()*3,0,TAU);c.fill();
          }
          c.globalCompositeOperation='multiply';
          const soot=c.createLinearGradient(0,by,0,by+bh);soot.addColorStop(0,'#ffffff');soot.addColorStop(.45,'#cfc4d6');soot.addColorStop(1,'#5b5278');
          c.globalAlpha=.75;c.fillStyle=soot;c.fillRect(bx,by,bw,bh);
          c.strokeStyle='#2a1a2c';c.lineWidth=.7;
          for(let k=0;k<bw/7;k++){const sx=bx+rnd()*bw,sy=by+rnd()*bh*.8;c.globalAlpha=.25+.3*rnd();c.beginPath();c.moveTo(sx,sy);c.lineTo(sx+rnd()-.5,sy+3+9*rnd());c.stroke()}
          c.globalCompositeOperation='source-over';
        }
        c.globalAlpha=1;
        for(let i=0;i<wear;i++){
          // Chipped lacquer: a pale nick with its own dark lip.
          const nx=x+rnd()*w,ny=y+rnd()*h,l=1+rnd()*3.4,a=-.5+rnd()*.9;
          c.lineWidth=.8;c.strokeStyle='#05061499';c.beginPath();c.moveTo(nx,ny+.7);c.lineTo(nx+l*cos(a),ny+.7+l*sin(a));c.stroke();
          c.lineWidth=.45;c.strokeStyle='#ffe2b08c';c.beginPath();c.moveTo(nx,ny);c.lineTo(nx+l*cos(a),ny+l*sin(a));c.stroke();
        }
        c.save();c.translate(1.2,1.7);c.globalAlpha=shade;c.strokeStyle='#04041a';c.lineWidth=5;c.stroke(p);c.restore();
        // Lamp-warm upper edge, broken by wear; neon-cold return from below.
        c.save();c.translate(-.35,-.55);c.globalAlpha=light;c.strokeStyle=rim;c.lineWidth=1.3;
        c.setLineDash([7+5*rnd(),1.4,3+4*rnd(),2.6+2*rnd(),12,1]);c.lineDashOffset=rnd()*20;c.stroke(p);c.setLineDash([]);c.restore();
        c.save();c.translate(.7,.9);c.globalAlpha=.30;c.globalCompositeOperation='screen';c.strokeStyle='#2f93b4';c.lineWidth=1;c.stroke(p);c.restore();
        c.restore();
        if(ink){c.globalAlpha=.8;c.strokeStyle=INK;c.lineWidth=ink*.4;c.stroke(p);c.globalAlpha=1}
      },
      trim(d,w=1.6,tone=['#4c2614','#c98535','#ffe6a2']){
        const p=P(d);
        c.strokeStyle=INK;c.lineWidth=w+.9;c.stroke(p);
        c.strokeStyle=tone[0];c.lineWidth=w+.3;c.stroke(p);
        c.strokeStyle=tone[1];c.lineWidth=w*.78;c.stroke(p);
        c.save();c.translate(-w*.1,-w*.2);c.strokeStyle=tone[2];c.lineWidth=w*.27;c.setLineDash([5,1.2,2,2.4,9,.8]);c.lineDashOffset=rnd()*18;c.stroke(p);c.setLineDash([]);c.restore();
      },
      neon(d,color,w=1.3){
        const p=P(d);
        c.strokeStyle=INK;c.lineWidth=w+2;c.stroke(p);
        c.strokeStyle=color+'55';c.lineWidth=w+3.4;c.stroke(p);
        c.strokeStyle=color;c.lineWidth=w;c.stroke(p);
        c.strokeStyle='#ffffe8';c.lineWidth=w*.36;c.stroke(p);
      },
      lens(lx,ly,r,color,ring=true){
        c.fillStyle=INK;c.beginPath();c.arc(lx,ly,r+1.7,0,TAU);c.fill();
        if(ring){
          c.lineWidth=1.5;c.strokeStyle=K.ramp(lx-r,ly-r,lx+r,ly+r,['#ffeeb0','#b06a2a','#4c2614','#e2a44a']);
          c.beginPath();c.arc(lx,ly,r+.8,0,TAU);c.stroke();
        }
        const g=c.createRadialGradient(lx-r*.25,ly-r*.3,0,lx,ly,r);
        g.addColorStop(0,'#fffbe0');g.addColorStop(.32,color);g.addColorStop(1,'#1c0c1c');
        c.fillStyle=g;c.beginPath();c.arc(lx,ly,r,0,TAU);c.fill();
        c.fillStyle='#ffffffc8';c.beginPath();c.ellipse(lx-r*.35,ly-r*.42,r*.26,r*.16,-.6,0,TAU);c.fill();
      },
      rivet(...xy){
        for(let i=0;i<xy.length;i+=2){
          c.fillStyle=INK;c.beginPath();c.arc(xy[i],xy[i+1],1.35,0,TAU);c.fill();
          c.fillStyle='#d99a48';c.beginPath();c.arc(xy[i],xy[i+1],.85,0,TAU);c.fill();
          c.fillStyle='#fff0bc';c.beginPath();c.arc(xy[i]-.25,xy[i+1]-.3,.33,0,TAU);c.fill();
        }
      },
      // Collage a piece of painted armour, pinned by its centre.
      piece(name,px,py,pw,ph,a=0,dye,strength,flip=1){
        c.save();c.translate(px,py);c.rotate(a);c.scale(flip,1);
        c.drawImage(cut(name,dye,strength),-pw/2,-ph/2,pw,ph);c.restore();
      },
      // Short ink-edged strokes for coat, mane and feather.
      tuft(tx,ty,l,a,color,wide=2.6){
        c.save();c.translate(tx,ty);c.rotate(a);
        c.beginPath();c.moveTo(0,-wide/2);c.quadraticCurveTo(l*.55,-wide*.6,l,0);c.quadraticCurveTo(l*.5,wide*.7,0,wide/2);c.closePath();
        c.strokeStyle=INK;c.lineWidth=1;c.stroke();c.fillStyle=color;c.fill();
        c.strokeStyle='#fff0c866';c.lineWidth=.5;c.beginPath();c.moveTo(1,-.3);c.lineTo(l*.7,-.2);c.stroke();c.restore();
      },
      stroke(d,color,w=.8){c.strokeStyle=color;c.lineWidth=w;c.stroke(P(d))},
      fill(d,color){c.fillStyle=color;c.fill(P(d))},
      rnd
    };
    paint(c,K);
    return {image,w,h,x,y};
  }
  function put(c,p,x=0,y=0,a=0,sx=1,sy=sx){
    c.save();c.translate(x,y);if(a)c.rotate(a);if(sx!==1||sy!==1)c.scale(sx,sy);
    c.drawImage(p.image,p.x,p.y,p.w,p.h);c.restore();
  }
  // Stretch a cut between two joints. a and b are pins in fractions of the cut.
  function bone(c,image,ax,ay,bx,by,wide,[pu,pv,qu,qv]=[.5,.06,.5,.94],flip=1){
    const W=image.width,H=image.height,dx=bx-ax,dy=by-ay,d=max(.1,hypot(dx,dy));
    const vx=(qu-pu)*W*flip,vy=(qv-pv)*H,v=hypot(vx,vy);
    c.save();c.translate(ax,ay);c.rotate(atan2(dy,dx)-atan2(vy,vx));
    // Lengthwise scale follows the joints, girth stays its own.
    const turn=atan2(vy,vx);
    c.rotate(turn);c.scale(d/v,wide/W);c.rotate(-turn);
    c.scale(flip,1);c.drawImage(image,-pu*W,-pv*H);c.restore();
  }
  function knee(ax,ay,bx,by,u,l,bend){
    const dx=bx-ax,dy=by-ay,d=clamp(hypot(dx,dy),abs(u-l)+1,u+l-.6),r=atan2(dy,dx);
    const q=Math.acos(clamp((u*u+d*d-l*l)/(2*u*d),-1,1))*bend;
    return [ax+u*cos(r-q),ay+u*sin(r-q)];
  }
  function line(c,x,y,X,Y,color,w){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  function cord(c,color,w,x,y,...q){
    c.beginPath();c.moveTo(x,y);for(let i=0;i<q.length;i+=4)c.quadraticCurveTo(q[i],q[i+1],q[i+2],q[i+3]);
    c.strokeStyle=INK;c.lineWidth=w+2;c.stroke();c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  const halos=new Map();
  function glow(c,x,y,r,color,alpha=1){
    if(r<.5||alpha<=.01)return;
    let h=halos.get(color);
    if(!h){
      let g;[h,g]=board(96,96);
      const f=g.createRadialGradient(48,48,0,48,48,48);
      f.addColorStop(0,'#fffbe0');f.addColorStop(.16,color+'f2');f.addColorStop(.42,color+'66');f.addColorStop(1,color+'00');
      g.fillStyle=f;g.fillRect(0,0,96,96);halos.set(color,h);
    }
    const a=c.globalAlpha;c.globalAlpha=a*clamp(alpha);c.drawImage(h,x-r,y-r,2*r,2*r);c.globalAlpha=a;
  }
  // Per-figure springs: a pose is a set of named targets that ease in.
  const minds=new WeakMap();
  function springs(e,t){
    let m=minds.get(e);
    if(!m||t<m.t||t-m.t>.18)minds.set(e,m={t,v:{}});
    m.dt=min(.06,t-m.t);m.t=t;
    m.to=(name,goal,rate=14)=>{
      const v=m.v[name];
      // A second render of a frozen frame must not apply the attack weight again.
      if(m.dt===0&&v!==undefined)return v;
      // Do not let secondary easing pull a live hit away from its authored pose.
      const attack=e.action==='attack';
      const weight=attack?(name==='rodA'?1:ease((e.progress||0)/(e.move==='chain'?.10:.13))):0;
      const blend=v===undefined?goal:goal+(v-goal)*exp(-rate*m.dt);
      return m.v[name]=weight===1?goal:mix(blend,goal,weight);
    };
    return m;
  }
  const hitAge=(e,t)=>e.hitAt>0?max(0,t-e.hitAt):9;
  // Shared reaction numbers in the figure's own facing.
  function react(e,t){
    const face=e.action==='dead'?pivots.get(e)?.shown||e.face:e.face;
    const age=hitAge(e,t),dir=(e.hitDir||-face)*face;
    const hit=(age<.045?ease(age/.045):1-ease((age-.045)/.22))*(age<.27?1:0);
    const m=minds.get(e),fall=e.action==='dead'?window.RainFall?.pose(e):null;
    let jolt=hit*(e.hitCombo===3||e.hitSource==='parry'?1.35:1);
    let dizzy=e.action==='stunned'?1-ease((e.progress-.82)/.18):0;
    if(fall&&m){
      jolt+=(m.hitLean||0)*dir*(1-ease(fall.t/.079));
      dizzy=(m.dizzy||0)*(1-ease(fall.t/.121));
    }else if(m){m.hitLean=jolt*dir;m.dizzy=dizzy}
    return {dir,jolt,dead:e.action==='dead'?e.progress:0,fall,dizzy};
  }
  function stars(c,e,t,y,n=3){
    // Loose sparks orbit a dazed machine.
    for(let i=0;i<n;i++){
      const a=t*5.2+i*TAU/n,x=cos(a)*20,yy=y+sin(a)*5;
      glow(c,x,yy,5+2*sin(a),'#ffc65a',.9);
      line(c,x-3,yy,x+3,yy,'#fff3c4',1.1);line(c,x,yy-3,x,yy+3,'#fff3c4',1.1);
    }
  }
  const bake={},figures={},cues={},shots={};

  // 1. Kangal: sand enamel, black mask, spiked collar, curled blade of a tail.
  const SAND='#cf9a55',TAR='#2a2a3e';
  bake.kangal=()=>{
    const tan=['#f1cd8c','#c98f4d','#8b5832','#4a2f33'];
    parts.trunk=sculpt(122,66,-62,-34,(c,K)=>{
      // Belly and ribs first, then three back plates lapping to the tail.
      K.shape('M-46 -12Q-30 -22 8 -22Q38 -24 50 -8Q54 14 34 22Q14 24 -4 10Q-26 4 -44 12Q-54 4 -46 -12Z',K.ramp(0,-24,0,24,['#3a3f5e','#1d2138','#0f1124']),{skin:'plateB'});
      for(let i=0;i<5;i++)K.stroke(`M${2+i*7} ${8+i*2.4}Q${8+i*7} ${-2} ${4+i*7} -12`,'#070817',2.2),K.stroke(`M${3+i*7} ${7+i*2.4}Q${9+i*7} ${-2} ${5+i*7} -12`,'#5d6a94',.7);
      K.neon('M6 13L14 16M17 17L26 18','#ff8a2a',1.5);
      for(const [d,x] of [['M-54 -10Q-52 -24 -34 -25L-22 -24Q-18 -8 -26 4L-42 7Q-54 4 -54 -10Z',-40],['M-32 -25Q-16 -31 0 -28Q6 -12 -2 2L-22 4Q-18 -10 -32 -25Z',-14],['M-8 -28Q14 -34 34 -29Q50 -24 54 -8Q52 6 40 12Q22 10 6 2Q6 -14 -8 -28Z',22]]){
        K.shape(d,K.ramp(x,-32,x+6,12,tan),{skin:'plateA',tex:.42,box:[x-24,-34,48,48]});
      }
      K.trim('M-26 4L-42 7Q-54 4 -54 -8');K.trim('M-2 2L-21 4');K.trim('M6 2Q22 10 40 12Q51 7 54 -6',2);
      K.rivet(-47,1,-37,3.5,-15,.5,-7,.2,14,2.5,24,6,34,8.6,46,4);
      // Fur breaks through where the plates part.
      for(let i=0;i<7;i++)K.tuft(-33+i*1.6,-24+i*4,9+i%3*2,2.7+K.rnd()*.4,i%2?'#e8c081':'#b57e42');
      for(let i=0;i<7;i++)K.tuft(-7+i*1.7,-27+i*4.2,10+i%3*2,2.7+K.rnd()*.4,i%2?'#f1d196':'#b57e42');
      // Tulip damask on the shoulder.
      K.stroke('M26 -20Q22 -12 28 -6Q34 -12 30 -20Q29 -15 28 -21Q27 -15 26 -20M28 -6L28 2M28 0Q22 -1 20 -6M28 0Q34 -1 36 -6','#fff0bd',1.1);
      K.neon('M-46 -14L-38 -15M-24 -18L-12 -20','#33e6ee',1.2);
    });
    parts.neck=sculpt(62,56,-30,-30,(c,K)=>{
      K.shape('M-22 -18Q-4 -30 18 -20L22 6Q8 20 -10 16L-24 8Z',K.ramp(-10,-28,8,20,tan),{tex:.35});
      for(let i=0;i<11;i++)K.tuft(-20+i*3.4,-19+abs(i-5)*.8,11,-2.3+i*.11,i%2?'#eac88c':'#a87038',3.4);
      for(let i=0;i<8;i++)K.tuft(-18+i*4.4,12-abs(i-4)*.4,9,1.9-i*.1,i%2?'#d8a765':'#93602f',3.2);
      // The shepherd's iron: long spikes that keep wolves off the throat.
      K.shape('M2 -25L15 -22Q22 -4 13 17L0 17Q8 -4 2 -25Z',K.ramp(0,-24,16,16,['#8794ab','#38415c','#171b30']),{skin:'plateB',tex:.6,ink:1.5});
      K.trim('M2 -25Q8 -4 0 17',1.3);K.trim('M15 -22Q22 -4 13 17',1.3);
      for(const [x,y,a] of [[7,-26,-1.75],[13,-20,-1.1],[17.5,-10,-.5],[18.5,1,-.02],[16,11,.5],[8,18,1.35]]){
        c.save();c.translate(x,y);c.rotate(a);
        K.shape('M-1 -3.6L13 0L-1 3.6Z',K.ramp(0,-3,0,4,['#fffbe3','#a9b4c8','#414a64']),{ink:1.3,tex:0,wear:0,shade:.3});
        c.restore();K.rivet(x,y);
      }
    });
    parts.skull=sculpt(68,50,-22,-32,(c,K)=>{
      for(const [x,y,a] of [[-13,-12,2.7],[-13,-6,2.9],[-12,1,3.1],[-9,6,2.7]])K.tuft(x,y,13,a,'#c18d4e',5);
      K.shape('M-15 -14Q-12 -25 4 -25L14 -20L22 -12L38 -10Q43 -7 42 -1L38 3L14 4L4 9Q-12 9 -16 -2Z',K.ramp(0,-26,6,10,tan),{tex:.35});
      // Black mask over muzzle and brow.
      K.shape('M13 -16L22 -12L38 -10Q43 -7 42 -1L38 3L14 4Q8 -4 13 -16Z',K.ramp(16,-14,22,6,['#4b5070','#1d2036','#0a0b1a']),{skin:'plateB',tex:.6,ink:1.2});
      K.shape('M36 -12Q44 -12 44 -6L39 -4Z','#06060f',{ink:1,tex:0,wear:0,rim:'#8fb7ff'});
      K.trim('M14 4Q8 -4 13 -16L22 -12',1.3);K.trim('M16 3.6L38 2.6',1.2);
      // Fangs under the lip.
      for(const [x,l] of [[36,9],[31.5,5.6],[27,5],[22.5,5.6],[18.5,4]])K.shape(`M${x-1.8} 2.2L${x+1.8} 2.2L${x+.2} ${2.2+l}Z`,'#fdf4d6',{ink:.9,tex:0,wear:0,shade:.2});
      K.shape('M2 -21L13 -17L20 -11L9 -10L0 -14Z',K.ramp(0,-20,8,-8,['#6b7393','#252a45']),{ink:1.2,tex:.4,wear:2});
      K.lens(10.5,-10.5,3.4,'#ff8a1e');
      K.neon('M-9 -7L-3 -4L3 -5','#33e6ee',1.1);K.rivet(-10,1,-2,4.5,18,-1);
      K.stroke('M25 -8.6L34 -7.6M26 -5.6L34 -4.8','#7f8bb5',.8);
      // Folded ear, notched.
      K.shape('M-12 -21L-1 -30L5 -21L2 -10L-4 -14L-7 -9L-12 -14Z',K.ramp(-8,-30,0,-8,['#5a5674','#262640','#101122']),{ink:1.5,tex:.4,wear:2});
      K.trim('M-12 -21L-1 -30L5 -21',1.1);
    });
    parts.jaw=sculpt(48,22,-8,-5,(c,K)=>{
      K.fill('M0 -1L32 -2L30 3L4 4Z','#ff6a1c');K.fill('M4 0L28 -.5L24 2L6 2.6Z','#ffd36a');
      for(const [x,l] of [[32,8],[27.5,5],[23,4.6],[18.5,5]])K.shape(`M${x-1.7} 2L${x+1.7} 2L${x} ${2-l}Z`,'#fdf4d6',{ink:.9,tex:0,wear:0,shade:.2});
      K.shape('M-5 -2L4 3L32 1.6Q37 3 34 8L20 12L2 11Q-6 7 -5 -2Z',K.ramp(0,0,4,12,['#474c6c','#1a1d32','#090a18']),{skin:'plateB',ink:1.4});
      K.trim('M3 3.4L32 2.2',1.1);K.rivet(0,4,12,7,25,6);K.neon('M14 9.4L22 8.8','#ff8a2a',1);
    });
    parts.tail=[0,1,2,3,4].map(i=>sculpt(24,20,-4,-10,(c,K)=>{
      const w=7.4-i*1.05;
      K.shape(`M-2 ${-w*.8}L14 ${-w}L18 0L14 ${w}L-2 ${w*.8}Z`,K.ramp(0,-w,0,w,i>3?['#fff1cd','#cdb48a','#5a4650']:tan),{ink:1.4,tex:.3,wear:2});
      K.trim(`M13 ${-w+.4}L16.6 0L13 ${w-.4}`,1);
      for(let k=0;k<3;k++)K.tuft(3+k*4,-w+1,6,-.8,'#ecc98d',2.4);
    }));
  };
  function dogLeg(c,x,y,fx,fy,hind,far,curl,folded=false){
    const g=parts.paw?.80:1,U=(hind?32:34)*g,L=(hind?41:37)*g;
    let [kx,ky]=knee(x,y,fx,fy-(parts.paw?12:5),U,L,hind?-1:1);
    if(folded)ky=min(ky,-7);
    if(parts.paw){
      const q=parts.paw;
      // The original shaft includes the claws. Cut at the brass ankle
      // and pivot the pad about that socket, not about the knee.
      const ay=fy-12;
      bone(c,far?q.topFar:q.top,x,y-3,kx,ky,31,[.34,.19,.36,.89]);
      bone(c,far?q.lowFar:q.low,kx,ky,fx,ay,29,[.36,.13,.57,.90]);
      c.save();c.translate(fx,ay);c.rotate(-.26*curl);
      c.drawImage(far?q.padFar:q.pad,-6.5,-1.4,17.5,13.55);
      c.beginPath();c.arc(0,.15,2.6,0,TAU);c.fillStyle=far?'#4a3928':'#9f723d';c.fill();
      c.strokeStyle=INK;c.lineWidth=.9;c.stroke();
      line(c,-1.3,-.7,.9,-1.2,far?'#b78651':'#ffe293',1);
      c.restore();return;
    }
    c.save();if(far){c.globalAlpha*=1}
    const upper=cut('domeA',far?'#6d5238':SAND,.72,far?0:.18),lower=cut('fistA',far?'#23263a':TAR,.5);
    bone(c,lower,kx,ky,fx+(hind?-1:1),fy-3.5,far?20:23,[.5,.08,.5,.93]);
    bone(c,upper,x,y-9,kx,ky+3,far?26:30,[.5,.02,.45,.94]);
    // Claws spread as the pad loads.
    for(let i=0;i<3;i++){
      const a=.35+curl*.9+i*.1,X=fx+3+i*3.3-curl*2,Y=fy-4;
      c.beginPath();c.moveTo(X-1.8,Y-2);c.lineTo(X+5*cos(a),Y+5.5*sin(a));c.lineTo(X+1.5,Y-2.4);c.closePath();
      c.strokeStyle=INK;c.lineWidth=1.6;c.stroke();c.fillStyle=far?'#8d8b95':'#f4ecd2';c.fill();
    }
    c.restore();
  }
  function dogMouth(c,turn,gape,heat){
    const open=ease((gape-.13)/.78)*(1-ease(turn/.21));
    if(!parts.muzzle||!parts.chin||open<.012){frontMask(c,parts.hound,28,-9,turn);return}
    // A three-quarter cheek, with the chin cut from its own painting.
    // Its gold hinge stays on the collar while the upper jaw lunges.
    const a=.71*open,x=28.6,y=-13.8,dx=15*cos(a)+4*sin(a),dy=15*sin(a)-4*cos(a);
    c.save();c.translate(x,y);
    c.beginPath();c.moveTo(-1,-3);c.lineTo(15,-6);c.lineTo(dx,dy+1);
    c.lineTo(3,2);c.closePath();c.fillStyle='#180e17';c.fill();
    line(c,2,-.7,dx*.77,dy*.78-1,'#a1241d',2.5*open);
    glow(c,9,-1+dy*.36,6+5*open,'#ff3914',open*(.43+.28*heat));
    c.rotate(a);put(c,parts.chin);
    for(let j=0;j<3;j++){
      const px=9+j*2,py=-1.4-(j>0?1.4:0);
      c.beginPath();c.moveTo(px-1,py+.5);c.lineTo(px+.65,py-(j===2?4.2:2.5)*open);
      c.lineTo(px+1,py+.3);c.fillStyle='#eee0bd';c.fill();
    }
    c.restore();put(c,parts.muzzle);
  }
  figures.kangal=(c,e,t)=>{
    const m=springs(e,t),r=react(e,t),u=e.progress||0,A=e.action;
    const v=abs(e.vx),fast=ease((v-150)/220),moving=clamp(v/70);
    const turn=pivots.get(e)||resting;
    const strideLength=mix(88,144,fast),ph=footPhase(e,m,strideLength);
    const wind=A==='windup',leap=A==='attack'&&!!e.air&&!e.entry,snap=A==='attack'&&!e.air,rec=A==='recover';
    const flung=A==='launch'||A==='down'||A==='wall'||A==='dead',rise=A==='rise';
    const a=leap?e.air.t:0;
    if(!leap&&!snap)m.biteAt=null;
    else if(e.hit&&m.biteAt==null)m.biteAt=t;
    const clampJaw=m.biteAt==null?0:ease((t-m.biteAt+.01)/.051);
    const dive=leap&&e.air.bite?pulse(a,.18,.495,.84):0;
    // Body: height, pitch and stretch.
    const crouch=wind&&e.move!=='slash'?ease(u*2.2):0;
    const bob=moving*(1-crouch)*mix(2.2*sin(ph*2),5*sin(ph),fast);
    const sag=A==='stunned'?16:rec?9*(1-u):0;
    const lift=m.to('lift',crouch*19+sag+(rise?14*(1-u):0),18)-bob*.8;
    let pitch=m.to('pitch',leap?mix(-.42,.40,ease(a)):wind?(e.move==='slash'?-.12:.13+.05*u):rec?-.16*(1-u):A==='stunned'?-.32+.05*sin(t*6):0,leap?16:12)
      +fast*.1*sin(ph+.9)-r.jolt*r.dir*.24+.218*dive;
    const surge=m.to('surge',wind?-13*ease(u*1.6):snap?18*pulse(u,.05,.32,.95):0,20)-r.jolt*r.dir*-7;
    const gape=m.to('gape',leap?(1-ease((a-.66)/.22))*(1-clampJaw):wind?.24+.56*u+.037*sin(t*37):
      snap?(1-ease((u-.45)/.22))*(1-clampJaw):A==='stunned'?.5:rec?.18:.1+.07*sin(t*3.1),snap||leap?34:12);
    const head=m.to('head',crouch*.12+(A==='stunned'?.5+.12*sin(t*5):leap?-.1:snap?.12:0),14);
    const heat=wind?ease(u):leap?1:0;
    c.save();
    // Thrown, it rolls over its spine, lands on its back plates and runs
    // in the air until it finds the deck again. A plain kill folds the legs.
    if(A==='launch')m.over=r.dir||-1;
    const over=A==='launch'||A==='wall'||A==='down'||A==='dead'&&m.over;
    if(rise||!over&&!flung)m.over=rise?m.over:0;
    const fall=r.fall;
    const spin=m.to('spin',A==='launch'?(m.over||1)*(.5+2.4*u):over?(m.over||1)*PI:0,A==='launch'?20:rise?7:16);
    const fold=A==='dead'&&!over?ease(u/.34):0;
    if(fall){
      if(over){
        c.translate(0,-51+21*fall.roll-4*fall.bounce);c.rotate(spin);c.translate(0,51);
      }else{
        pitch=mix(pitch,.017,fall.roll)+.287*fall.hang-.09*fall.bounce;
      }
    }else if(abs(spin)>.01||over||fold){
      const low=m.to('low',over&&A!=='launch'?33:0,14)+fold*36-pulse(u,.3,.42,.6)*fold*5;
      c.translate(0,-64+low);c.rotate(spin+fold*.1*(r.dir||-1));c.translate(0,64);
    }else m.to('low',0,30);
    const low0=parts.paw?13:0,base=-64+low0+lift*(low0?.72:1)+5*turn.hip;
    const y0=fall&&!over?mix(base,-24,fall.buckle*.21+fall.drop*.79)-3.6*fall.bounce:base;
    c.translate(surge,0);
    // Joints in body space, feet in deck space.
    const cp=cos(pitch),sp=sin(pitch),at=(x,y)=>[x*cp-y*sp,y0+x*sp+y*cp];
    const [sx,sy]=at(31-6*turn.chest,3),[hx,hy]=at(-38+11*turn.hip,2);
    const legs=[];
    for(let i=0;i<4;i++){
      const hind=i>1,far=i%2===0,rootX=hind?hx:sx,rootY=hind?hy:sy;
      const shift=mix(i===0||i===3?PI:0,(hind?PI*.95:0)+(far?.55:0),fast);
      const pad=hind?-47:39,high=mix(11,21,fast);
      let [fx,fy]=stride(ph+shift,false,pad+(far?9:-2)*(1-moving),strideLength/4,high,moving);
      let curl=-fy/high;
      if(crouch){fx=mix(fx,rootX+(hind?-13:19)+(far?6:0),crouch);fy*=1-crouch}
      if(leap){
        const out=1-ease((a-.45)/.5);
        fx=rootX+(hind?mix(12,-37,out):mix(20,43,out))+(far?7:0);
        fy=hind?mix(-6,-16,out)+sp*-30:mix(4,-38,out);curl=out*.8;
        if(!hind){fx-=dive*(far?21:9);fy+=dive*(far?23:12);curl-=dive*.46}
        fy=clamp(fy,rootY-6,rootY+66);
      }else if(rec){const k=1-u;fx+=k*(hind?10:19);}
      else if(snap&&!hind)fx+=14*pulse(u,.05,.3,.9);
      else if(A==='stunned'){fx=rootX+(hind?18:17)+(far?9:0);fy=0}
      if(fall&&!over){
        const q=ease((fall.u-(hind?.31:.093)+(far?.046:0))/(hind?.76:.81));
        fx=mix(fx,(hind?-1:1)*(far?42:67),q);
        fy-=fall.snap*(hind?5:9)+fall.hang*(fall.thrown?11:4)+(hind?fall.trail:fall.bounce)*6;
        curl=mix(curl,hind?-1.16:.82,q);
      }else if(flung||rise&&u<.5){
        const k=sin(t*17+i*1.9)*(A==='down'?6:A==='dead'?7*(1-u):10);
        fx=rootX+(hind?-14:16)+k+(far?7:0);fy=rootY+(low0?44:56)+k*.4-(over?6:0);curl=.8;
        if(fold){fx=mix(fx,rootX+(hind?-46:47)+(far?8:0),fold);fy=mix(fy,rootY+26,fold)}
      }
      if(turn.step){
        // Both pairs exchange planted contacts as the body passes over them.
        fx=mix(fx,(hind?-1:1)*(far?35:23),turn.step);
        fy=mix(fy,far?0:-8,turn.step);
      }
      legs.push([rootX,rootY,fx,fy,hind,far,curl,!!fall&&!over]);
    }
    for(const i of [2,0])dogLeg(c,...legs[i]);
    // Tail: a hard curl over the rump, lashing when it means it.
    let tx,ty;[tx,ty]=at(-52+34*turn.hip,-10-6*turn.hip);
    let ta=pitch+PI+.62+.88*turn.hip+m.to('tail',wind?.45:leap?-.5:A==='stunned'?-1.1:.12,9)+.16*sin(t*(wind?17:4)+e.seed);
    for(let i=0;i<5;i++){
      if(fall&&!over)ta=mix(ta,PI-.53+.083*i,ease((fall.t-.05-i*.038)/.35));
      put(c,parts.tail[i],tx,ty,ta,.92);
      tx+=cos(ta)*13;ty+=sin(ta)*13;ta+=.72+(leap?-.42:0)+.08*sin(t*5-i);
    }
    c.save();c.translate(0,y0);c.rotate(pitch);
    const flex=1+fast*.05*sin(ph*1)+(leap?.09*sin(PI*a):0);
    c.scale(flex*(1-.109*turn.chest),1/flex+.012*sin(t*3.4));
    if(parts.hackles){c.save();c.translate(2,-24);c.scale(1,1+.55*heat+(rec?-.2:0));put(c,parts.hackles);c.restore()}
    put(c,parts.trunk);
    if(heat)glow(c,17,17,20+7*sin(t*38),'#ff7a26',heat*.85);
    c.restore();
    const [nx,ny]=at(45-45*turn.head,-13-6*turn.head);
    const nose=pitch*.55+head+m.to('nose',wind?.18:v>40?-.05:-.16+.07*sin(t*1.4+e.seed),8)-r.jolt*r.dir*.5+.754*dive;
    const na=fall?mix(nose,.068,fall.head)+.18*fall.hang-.213*fall.trail:nose;
    c.save();c.translate(nx,ny-5*crouch);c.rotate(na*(1-turn.head));
    if(parts.hound){
      // Tuck the neck to put the bite under the chest at the crest.
      const [ex,ey]=parts.hound.eye,[jx,jy]=parts.hound.jaw,eye=A==='dead'?1-ease(u*3):A==='stunned'?.25+.25*sin(t*23):.5+.5*heat;
      c.translate(8-36*turn.head-11*dive+(snap?8*pulse(u,.05,.28,.8):0),17+3*dive);c.rotate((.10-gape*.20)*(1-turn.head));
      const maw=clamp((gape-.2)/.6)*(r.dead?0:1);
      glow(c,jx-4,jy+7,11+11*maw,'#ff3418',maw*.73);
      dogMouth(c,turn.head,gape,heat);
      beacon(c,ex,ey,'#ff8a1e',heat,eye>.5?1:eye);
      if(turn.head>=.85)beacon(c,56-ex,ey,'#ff8a1e',heat,ease((turn.head-.85)/.15)*eye);
      if(!calm&&(fast>.4||leap)){c.globalAlpha*=.6*max(fast,leap?1:0);line(c,ex,ey,ex-40,ey-3,'#ff9a3a',1.6)}
      c.restore();
      for(const i of [3,1])dogLeg(c,...legs[i]);
      if(A==='stunned')stars(c,e,t,-88);
      c.restore();return;
    }
    put(c,parts.neck,7,0);
    c.translate(33+(snap?12*pulse(u,.05,.28,.8):0),-7);c.rotate(-na*.35+(snap?-.25*pulse(u,0,.15,.3):0));
    put(c,parts.jaw,-1,4,gape*.62);
    if(gape>.4){glow(c,16,6,15,'#ff6a1c',(gape-.4)*1.2)}
    put(c,parts.skull,0,0,-gape*.16);
    const eye=A==='dead'?1-ease(u*3):A==='stunned'?.25+.25*sin(t*23):.55+.45*heat;
    glow(c,10.5,-10.5,7+heat*8,'#ff8a1e',eye);
    if(!calm&&(fast>.4||leap)){
      // The eye smears a short line behind it at speed.
      c.globalAlpha*=.6*max(fast,leap?1:0);line(c,10,-10.5,-26,-13,'#ff9a3a',1.6);line(c,8,-10.5,-12,-12,'#fff0bd',.8);
    }
    c.restore();
    for(const i of [3,1])dogLeg(c,...legs[i]);
    if(A==='stunned')stars(c,e,t,-88);
    c.restore();
  };

  // Two legs, two arms, any proportions. All joints solve from the contact
  // points back, so feet stay planted and hands stay on what they hold.
  function biped(c,o){
    const [hx,hy]=o.hip,L=o.legs,R=o.arms,cl=cos(o.lean),sl=sin(o.lean);
    const at=(x,y)=>[hx+x*cl-y*sl,hy+x*sl+y*cl];
    const f=o.reaction?.fall,dir=o.reaction?.dir;
    if(f){
      for(let i=0;i<2;i++){
        const shoe=o.feet[i],wrist=o.hands[i],lead=(i?1:-1)===dir;
        const step=ease((f.u-(lead?.16:.34))/(lead?.77:.715));
        const span=(L.u+L.l)*(lead?.46:.86),reach=R.u+R.l;
        shoe[0]=mix(shoe[0],hx-dir*span,step);
        shoe[1]=mix(shoe[1],lead?-.4:-1.9,step)-f.hang*(lead?7:4)
          -(lead?f.bounce:f.trail)*6-f.snap*(f.thrown?12:2);
        shoe[2]=(shoe[2]||0)+dir*(.44*step-.41*f.hang);
        const letGo=ease((f.u-(i?.12:.21))/(i?.86:.93));
        const armX=hx+dir*(i?(f.lift?1.26:.22):.74)*reach;
        wrist[0]=mix(wrist[0],armX,letGo);
        wrist[1]=mix(wrist[1],-(i?9:14),letGo)-6*f.snap-9*(i?f.trail:f.bounce);
        const [ax,ay]=at(R.sx+(i?0:R.gap??9),R.sy);
        const spanArm=hypot(wrist[0]-ax,wrist[1]-ay);
        if(spanArm>reach*1.11){
          const q=reach*1.11/spanArm;
          wrist[0]=mix(ax,wrist[0],q);wrist[1]=mix(ay,wrist[1],q);
        }
      }
    }
    const leg=i=>{
      const [fx,fy,p=0]=o.feet[i],[x,y]=at(i?3:-3,0),far=!i;
      // On the change of lead, open the knees to opposite sides and
      // bring the toes towards the viewer without displacing either heel.
      const square=o.square||0;
      let angle=mix(L.bend??-1,far?-.26:.26,square);
      if(f)angle=mix(angle,-dir,f.roll);
      const [kx,ky]=knee(x,y,fx,fy-L.foot,L.u,L.l,angle);
      bone(c,far?L.topFar:L.top,x,y-4,kx,ky,L.w*(far?.92:1),[.5,.03,.5,.95]);
      const ax=fx-1,ay=fy-L.foot;
      bone(c,far?L.lowFar:L.low,kx,ky-2,ax,ay+2,L.w*.98,[.5,.04,.42,.97]);
      const im=far?L.bootFar:L.boot,w=L.w*1.16,h=w*im.height/im.width;
      c.save();c.translate(ax,ay);c.rotate(p);
      if(square)c.scale(1-.21*square,1);
      c.drawImage(im,-w*(.34+.16*square),L.foot-h+1.5,w,h);c.restore();
    };
    const arm=i=>{
      const yaw=o.square||0;
      const [X,Y,,b=1]=o.hands[i],[x,y]=at(i?R.sx:mix(R.sx+(R.gap??9),-R.sx,yaw),R.sy),far=!i;
      const bend=i&&yaw?mix(b,-1,yaw):b;
      const [ex,ey]=knee(x,y,X,Y,R.u,R.l,bend);
      bone(c,far?R.topFar:R.top,x,y-7,ex,ey+1,R.w*(far?.9:1),[.5,.02,.48,.9]);
      bone(c,far?R.lowFar:R.low,ex,ey,X,Y,R.w*(far?.74:.82),[.5,.07,.5,.86]);
    };
    o.behind?.(at);
    const squared=o.square>.48;
    if(!squared)arm(0);
    o.farHeld?.();leg(0);leg(1);
    c.save();c.translate(hx,hy);c.rotate(o.lean);o.torso(at);c.restore();
    if(squared)arm(0);
    o.held?.();arm(1);o.front?.(at);
    return at;
  }
  // Accumulate only distance travelled since the last pose. A new pace
  // must never re-time the entire distance covered before a sprint.
  function footPhase(e,m,span){
    const distance=e.stridePx||0,delta=distance-(m.distance??distance);
    m.distance=distance;
    const sign=e.vx*e.face<0?-1:1;
    if(m.phase===undefined||delta<0||delta>span)m.phase=distance/span%1*TAU*sign;
    else m.phase=(m.phase+delta/span*TAU*sign)%TAU;
    return m.phase;
  }
  // A planted boot slides backwards in body space at the exact speed of
  // the deck. The return arc meets that slope at both ends.
  function stride(ph,far,x,reach,high,on){
    const q=ph/TAU+(far?.5:0),u=(q-Math.floor(q))*2;
    const s=max(0,u-1),lift=sin(s*PI)**2;
    const step=u<1?1-2*u:-1+2*ease(s)-2*s*(1-s)*(1-2*s);
    return [x+step*reach*on,-lift*high*on,lift*(.56-.24*s)*on];
  }
  // The knees receive the load before the hip hits the deck. The actual
  // arm and boot targets are solved in biped(), outside this torso pivot.
  function crumple(r,x,y,angle,thick){
    const f=r.fall,d=r.dir;
    if(!f)return [x,y,angle];
    const weight=thick>35;
    x+=d*((weight?11:16)*f.roll+4*f.hang);
    y=mix(y,-thick,(weight?.49:.32)*f.buckle+(weight?.51:.68)*f.drop)
      -(weight?3:5)*f.bounce+(f.smash?6:-3)*f.snap;
    angle=mix(angle,d*1.558,f.roll)+d*(.16*f.shock-.101*f.bounce+.043*f.trail);
    return [x,y,angle];
  }
  // Knock-downs for upright figures: pivot at the belt, land on the back.
  function topple(c,e,m,r,mid,thick){
    if(r.fall){
      const a=m.v.fall||0;
      if(abs(a)>.002){
        const hold=1-ease(r.fall.t/(abs(a)>.69?.184:.095));
        c.translate(0,-mid+(m.lower||0)*hold);c.rotate(a*hold);c.translate(0,mid);
      }
      return r.fall.roll;
    }
    const A=e.action,u=e.progress||0;
    if(A==='launch'||A==='dead'&&!m.fell)m.fell=r.dir||-1;
    const down=A==='down'||A==='dead'||A==='launch'||A==='wall';
    if(!down&&A!=='rise')m.fell=0;
    const goal=A==='launch'?(m.fell||-1)*(.5+1.25*u):A==='wall'?-.25*(m.fell||-1):down?(m.fell||-1)*PI/2:0;
    const a=m.to('fall',A==='dead'&&!e.fling?(m.fell||-1)*PI/2*ease(u/.36):goal,A==='rise'?7:16);
    const lying=abs(sin(a)),hop=A==='dead'&&!e.fling?pulse(u,.0,.16,.34)*16+pulse(u,.36,.43,.52)*4:0;
    m.lower=(mid-thick)*lying*(A==='launch'||A==='wall'?.25:1)-hop;
    if(lying>.002){c.translate(0,-mid+m.lower);c.rotate(a);c.translate(0,mid)}
    return lying;
  }
  const limbs=(top,low,a,b,s=.75,boot)=>({top:cut(top,a,s),low:cut(low,b,s),topFar:cut(top,shadeOf(a),.9),lowFar:cut(low,shadeOf(b),.9),
    boot:boot&&cut(boot,b,s),bootFar:boot&&cut(boot,shadeOf(b),.9)});
  function shadeOf(v){
    if(!v)return '#23263c';
    const n=parseInt(v.slice(1),16),f=x=>Math.round(x*.55).toString(16).padStart(2,'0');
    return '#'+f(n>>16&255)+f(n>>8&255)+f((n&255)+18);
  }
  // Lay a painted bust into a sculpture, hip pin at the origin.
  function bust(c,name,h,dye,strength,lift,dx=0,face=0){
    const im=cut(name,dye,strength,lift),w=h*im.width/im.height;
    c.drawImage(im,-w/2+dx,-h+6,w,h);
    // Skin, beard and optics keep their own pigment.
    if(face){
      const raw=cut(name),q=face*raw.height;
      c.drawImage(raw,raw.width*.38,0,raw.width*.62,q,-w/2+dx+w*.38,-h+6,w*.62,h*face);
    }
    return w;
  }

  // Where to hit and when to move: always lit, wide and steady in a wind-up.
  function beacon(c,x,y,color,wind=0,live=1){
    if(live<=.02)return;
    glow(c,x,y,11+17*wind,color,live*(.72+.28*wind));glow(c,x,y,5+4*wind,'#ffe9b0',live);
    if(wind>.05){c.save();c.globalAlpha*=live*wind;line(c,x-19*wind,y,x+19*wind,y,'#fff3cf',1.5);line(c,x,y-7*wind,x,y+7*wind,'#fff3cf',1.2);c.restore()}
  }
  // 3. Angler: storm hat, creel full of light, a rod longer than the man.
  const OCHRE='#a8742c',WADER='#4d5b38';
  bake.angler=()=>{
    parts.anglerLeg=limbs('cuffA','shaftB',WADER,'#4a5a3c',.8,'bootB');
    parts.anglerArm=limbs('domeA','fistA',OCHRE,'#6d4a22',.85);
    parts.anglerBust=sculpt(110,122,-58,-100,(c,K)=>{
      // Creel strapped to the back, its catch still alight.
      K.shape('M-48 -62Q-52 -34 -44 -14Q-32 -6 -18 -10L-16 -62Q-32 -72 -48 -62Z',K.ramp(-50,-60,-16,-10,['#d09a55','#8a552c','#3d2430']),{tex:.35});
      for(let y=-58;y<-14;y+=6)K.stroke(`M-48 ${y}Q-34 ${y+7} -17 ${y+1}`,'#3a1f1c',1.6),K.stroke(`M-48 ${y-1.2}Q-34 ${y+5.6} -17 ${y-.3}`,'#edc27c',.7);
      for(let x=-44;x<-18;x+=6)K.stroke(`M${x} -64Q${x-3} -36 ${x+2} -11`,'#3a1f1c88',1.2);
      K.trim('M-49 -62Q-32 -72 -16 -62',2.4);
      for(const [x,y,a] of [[-41,-68,-.5],[-31,-73,.1],[-23,-69,.5]]){
        c.save();c.translate(x,y);c.rotate(a);
        K.shape('M-4 8Q-7 -4 0 -12Q7 -4 4 8Z',K.ramp(0,-12,0,8,['#c9ffff','#28c8dc','#0c4a66']),{ink:1.2,tex:0,wear:0});
        K.shape('M0 -11L-6 -19L0 -16L6 -19Z','#38d8e8',{ink:1,tex:0,wear:0});K.fill('M-1.6 -6h1.8v1.8h-1.8Z','#0a1024');c.restore();
      }
      bust(c,'hunterT',94,OCHRE,.86,.35,2,.335);
      // Oilskin cape over both shoulders.
      K.shape('M-20 -58Q-6 -60 8 -52L22 -38Q10 -33 2 -38L-6 -31L-14 -37L-27 -32Q-28 -50 -20 -58Z',K.ramp(-10,-66,4,-34,['#ffe07c','#e0a326','#8d5312']),{tex:.45});
      K.trim('M22 -38Q10 -33 2 -38L-6 -31L-14 -37L-27 -32',1.4);
      K.stroke('M-14 -56L-17 -40M0 -55L0 -41','#7a4712',1.2);
      K.neon('M-22 -44L-18 -57','#33e6ee',1.2);
      // Sou'wester: short in front, long behind.
      K.shape('M-34 -76Q-22 -86 -12 -86L16 -85Q27 -84 30 -78Q12 -79 -8 -76Q-22 -74 -37 -66Q-40 -70 -34 -76Z',K.ramp(0,-90,0,-68,['#ffe99a','#d99a1e','#74420f']),{tex:.4});
      K.shape('M-14 -84Q-13 -100 2 -100Q17 -99 17 -84Q2 -88 -14 -84Z',K.ramp(-6,-100,8,-84,['#fff1ad','#e5aa2c','#8d5312']),{tex:.4});
      K.trim('M-14 -85Q2 -89 17 -85',2.2,['#4b1717','#b5322c','#ff9b7c']);K.rivet(2,-92);
    });
    parts.rod=sculpt(40,18,-14,-9,(c,K)=>{
      K.shape('M-12 -2.6L22 -1.8L22 1.8L-12 2.6Z',K.ramp(0,-3,0,3,['#c98a4a','#6b3b22','#2c1720']),{ink:1.3,tex:.3,wear:3});
      K.trim('M-11 -2.6L-11 2.6M-3 -2.4L-3 2.4M20 -1.8L20 1.8',1.3);
      K.lens(7,5,4,'#23dcea');K.stroke('M7 5L12 8','#ffe6a2',1.4);
    });
    parts.lure=sculpt(26,24,-10,-8,(c,K)=>{
      K.shape('M-7 -3Q0 -7 6 -2L9 0L6 2Q0 6 -7 3L-9 0Z',K.ramp(0,-5,0,5,['#fff1b0','#e08f2c','#7a2c18']),{ink:1.2,tex:0,wear:0});
      K.lens(2,-.4,2,'#25e6f2',false);
      K.stroke('M8 1Q15 4 11 10Q7 14 3 10',INK,3.8);K.stroke('M8 1Q15 4 11 10Q7 14 3 10','#dbe8f2',1.8);K.stroke('M3 10L6.4 8.4','#dbe8f2',1.6);
    });
  };
  // World-free path of the rod: grip, bend, tip.
  function rodPose(e,t,m,u){
    const A=e.action,wind=A==='windup',chain=e.move==='chain';
    let a=-1.02+.05*sin(t*1.5+e.seed),bend=.10;
    if(wind&&chain){a=mix(-1.02,-2.55,ease(u/.6))+.10*sin(t*34)*ease((u-.55)/.4);bend=.18+.3*u}
    else if(wind){a=mix(-1,-1.9,ease(u*1.4));bend=.1}
    else if(A==='attack'&&chain&&!e.reel){a=mix(-2.55,-.18,ease(u/.16));bend=u<.2?-.75*(1-u/.2):.15}
    else if(e.reel){a=-1.25+.09*sin(t*13);bend=.62+.09*sin(t*21)}
    else if(A==='attack'){a=mix(-1.9,.42,ease(u/.3));bend=-.3*(1-u)}
    else if(A==='recover')a=mix(.1,-1,ease(u));
    else if(A==='stunned'){a=.55;bend=.05}
    return [m.to('rodA',a,A==='attack'?46:16),m.to('rodB',bend,22)];
  }
  function rodTip(hx,hy,a,b){return [hx+cos(a+b*.55)*104,hy+sin(a+b*.55)*104]}
  figures.angler=(c,e,t)=>{
    const B=parts.anglerBust,[ex,ey]=B.eye||[14,-72],[fx0,fy0]=B.creel||[-31,-64];
    const m=springs(e,t),r=react(e,t),u=e.progress||0,A=e.action;
    const on=clamp(abs(e.vx)/50),ph=footPhase(e,m,92);
    const turn=pivots.get(e)||resting;
    const [angle,bend]=rodPose(e,t,m,u);
    let ra=mix(angle,-PI/2,turn.arc),rb=bend*(1-turn.arc);
    const fall=r.fall,wind=A==='windup',chain=e.move==='chain';
    c.save();
    const lying=topple(c,e,m,r,70,27);
    const pull=e.reel?1:0;
    const pitch=(1-turn.chest)*m.to('lean',(wind?(chain?-.24:-.14)*ease(u*1.6):A==='attack'?(e.reel?-.30:.24):A==='recover'?.16*(1-u):A==='stunned'?.34+.05*sin(t*5):.08)+on*.05,15)-r.jolt*r.dir*-.26;
    const dip=m.to('dip',wind?8*ease(u*1.8):pull?13+3*sin(t*13):A==='stunned'?12:A==='recover'?6*(1-u):2,13)+1.2*sin(t*2.6)-on*1.8*abs(sin(ph));
    const [hx,hy,lean]=crumple(r,m.to('hx',pull?-10:wind&&chain?-9:A==='attack'?9:0,16)+r.jolt*r.dir*7,-60+dip+5*turn.hip,pitch,27);
    const wide=m.to('wide',pull||wind&&chain?25:A==='attack'?22:A==='stunned'?14:13,14);
    const f0=stride(ph,true,mix(-wide,-2,on),23,9,on),f1=stride(ph,false,mix(wide,2,on),23,9,on);
    if(!fall&&lying>.6){f0[0]=-10+7*sin(t*9);f1[0]=14;f1[1]=-7}
    if(turn.step){
      f0[0]=mix(f0[0],-14,turn.step);f1[0]=mix(f1[0],14,turn.step);
      f0[1]*=1-turn.step;f1[1]=mix(f1[1],-9,turn.step);
    }
    const hand=[hx+21*(1-turn.arc)+cos(ra)*15,hy-27+sin(ra)*13-7*turn.arc+(A==='stunned'?10:0)];
    const off=[hand[0]-cos(ra)*19,hand[1]-sin(ra)*19+2];
    if(pull){off[0]+=6*cos(t*21);off[1]+=6*sin(t*21)}
    const grip=hand.slice();
    if(fall){
      // Both hands release. Cork grip and flexible tip arrive on separate
      // beats. The line coils up on the boards instead of dangling in air.
      const q=window.RainFall.loose(fall.t,.104,max(.3,fall.touch+.011),13);
      grip[0]=mix(grip[0],-r.dir*36,q.x);
      grip[1]=mix(grip[1],-9,q.y)-q.lift;
      ra=mix(ra,r.dir<0?.014:-PI-.014,q.u)-.18*q.hop;
      rb=mix(rb,0,q.u)+.29*sin(PI*q.u)*r.dir;
    }
    const [tx,ty]=rodTip(grip[0],grip[1],ra,rb);
    m.tip=[tx,ty];
    const rod=()=>{
      const mx=grip[0]+cos(ra)*54,my=grip[1]+sin(ra)*54;
      c.beginPath();c.moveTo(grip[0],grip[1]);c.quadraticCurveTo(mx,my,tx,ty);
      for(const [w,ink] of [[5.4,INK],[3,'#7a4425'],[1.1,'#f2bd72']]){c.lineWidth=w;c.strokeStyle=ink;c.stroke()}
      for(let i=1;i<6;i++){
        const f=i/5.2,q=1-f,x=q*q*grip[0]+2*q*f*mx+f*f*tx,y=q*q*grip[1]+2*q*f*my+f*f*ty;
        c.beginPath();c.arc(x,y,2.2-.2*i,0,TAU);c.fillStyle=INK;c.fill();c.beginPath();c.arc(x,y,1.3,0,TAU);c.fillStyle='#ffd98a';c.fill();
      }
      put(c,parts.rod,grip[0],grip[1],ra);
      const hot=wind&&chain?ease(u):pull?1:0;
      glow(c,tx,ty,8+16*hot,'#25e6f2',(.35+.6*hot)*(fall?.dim??1));
    };
    biped(c,{hip:[hx,hy],lean,feet:[f0,f1],reaction:r,hands:[[...off,0,1],[...hand,0,1]],
      legs:{u:31,l:26,w:25,foot:9,...parts.anglerLeg},arms:{u:25,l:26,w:21,sx:B.arm?.[0]??-11,sy:B.arm?.[1]??-41,gap:B.arm?.[2],...parts.anglerArm},
      torso(){
        c.save();c.scale(1-.085*turn.chest,1);
        c.translate(-9*turn.head,-3*turn.chest);
        frontMask(c,parts.anglerBust,9,-68,turn.head);
        const eye=A==='dead'?1-u*2:.5+.5*(wind?u:0);if(B.eye)beacon(c,ex,ey,'#25e6f2',wind?u:0,A==='dead'?eye:1);else glow(c,ex,ey,6+7*(wind?u:0),'#25e6f2',eye);
        if(turn.head>.4)beacon(c,18-ex,ey,'#25e6f2',0,ease((turn.head-.4)/.6));
        glow(c,fx0,fy0,17,'#25e6f2',.28+.1*sin(t*3));c.restore();
      },
      held:rod});
    // The resting line droops from the tip with the lure swinging on it.
    if(!e.reel&&!(A==='attack'&&chain&&(e.lure||0)>6)){
      const l=wind&&chain?16+20*(1-u):30,sw=sin(t*2.4+e.seed)*.3+(wind&&chain?t*17:0);
      const lx=tx+sin(sw)*l-(fall?26*r.dir*fall.head:0),ly=min(fall?-5:Infinity,ty+cos(sw)*l*(wind&&chain?.75:1));
      line(c,tx,ty,lx,ly,INK,2.2);line(c,tx,ty,lx,ly,'#b9f7ff',.9);
      put(c,parts.lure,lx,ly,.4+sw*.4+(fall?1.12*fall.hand:0),.8);glow(c,lx,ly,wind&&chain?15:8,'#25e6f2',(wind&&chain?.9:.45)*(fall?.dim??1));
    }
    c.restore();
    if(A==='stunned')stars(c,e,t,-146);
  };
  cues.angler=(c,e,t)=>{
    // The live line is drawn in the street: it reaches past the figure.
    const m=minds.get(e),tip=m?.tip||[60,-120],f=pivots.get(e)?.shown??e.face,x0=tip[0]*f,y0=tip[1];
    const p=e.reel&&window.RainNewFoes.prey;
    let x,y;
    if(p){x=p.x-e.x;y=p.y-88-e.y}
    else if(e.action==='attack'&&e.move==='chain'&&(e.lure||0)>6){x=f*e.lure;y=mix(y0,-72,clamp(e.lure/e.range*1.1))}
    else{
      const age=t-(e.lineCutAt??-9);
      if(age<.3){
        // Severed ends whip back to both owners.
        c.globalAlpha*=1-age/.3;
        for(let i=0;i<2;i++){const l=70*(1-age/.3),d=i?1:-1;
          c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(x0+f*30,y0+30*d,x0+f*l,y0+20+44*d*sin(age*30));c.strokeStyle='#c9fbff';c.lineWidth=1.6;c.stroke()}
      }
      return;
    }
    const sag=p?4*sin(t*31):26*(1-abs(x)/600),mx=(x0+x)/2,my=(y0+y)/2+sag;
    for(const [w,ink] of [[4.6,'#071226'],[2.6,'#1692b4'],[1.1,'#eaffff']]){c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(mx,my,x,y);c.lineWidth=w;c.strokeStyle=ink;c.stroke()}
    if(p&&!calm)for(let k=0;k<4;k++){
      // Current crawls down the line towards the catch.
      const q=(t*2.6+k/4)%1,i=1-q,X=i*i*x0+2*i*q*mx+q*q*x,Y=i*i*y0+2*i*q*my+q*q*y;
      glow(c,X,Y,10,'#25e6f2',.9);
      line(c,X-7,Y+5*sin(t*70+k),X,Y-4,'#d8ffff',1.4);line(c,X,Y-4,X+7,Y+4*cos(t*63+k),'#d8ffff',1.4);
    }
    put(c,parts.lure,x,y,p?t*2:.3*f,f*1.05,1.05);glow(c,x,y,p?26:17,'#25e6f2',.9);
  };

  // 5b. Cirak: red fez, dust goggles, a quiver of rockets half his height.
  const CRIM='#b3232f';
  bake.cirak=()=>{
    parts.cirakLeg=limbs('cuffA','shaftA','#33406e','#7a4a26',.7,'bootA');
    parts.cirakArm=limbs('domeA','fistA','#8d2531','#6d4a2a',.8);
    parts.rocket=sculpt(46,18,-24,-9,(c,K)=>{
      K.shape('M-14 -4L10 -4L10 4L-14 4Z',K.ramp(0,-4,0,4,['#ff7a5a','#c3212c','#5a0f22']),{ink:1.3,tex:.3,wear:2});
      K.shape('M10 -5L20 0L10 5Z',K.ramp(10,-5,14,5,['#fff0b0','#e3a03a','#7d3a18']),{ink:1.2,tex:0,wear:0});
      K.shape('M-14 -4L-20 -8L-9 -4Z M-14 4L-20 8L-9 4Z','#2a7f94',{ink:1.1,tex:0,wear:0});
      K.trim('M-9 -4L-9 4M5 -4L5 4',1.2);K.stroke('M-3 -3.4Q0 0 -3 3.4','#ffd68a',1);
      K.stroke('M-14 0L-23 1',INK,2.6);K.stroke('M-14 0L-23 1','#d9c79a',1.2);
    });
    parts.cirakBust=sculpt(92,112,-50,-96,(c,K)=>{
      for(const [x,y,a] of [[-34,-46,-1.95],[-27,-54,-1.8],[-19,-58,-1.62]]){c.save();c.translate(x,y);c.rotate(a);c.drawImage(parts.rocket.image,-24,-9,46,18);c.restore()}
      K.shape('M-36 -46L-18 -52L-10 -12L-24 -4Z',K.ramp(-34,-50,-12,-6,['#9a5a30','#5d3322','#2a1620']),{tex:.45});K.trim('M-36 -45L-18 -51M-26 -7L-11 -13',1.6);
      bust(c,'guardT',80,CRIM,.8,.2,2,.34);
      // Over-sized fez with a tassel, pushed back on the helmet.
      K.shape('M-17 -70L-13 -91L10 -92L16 -72Q-2 -64 -17 -70Z',K.ramp(-14,-90,14,-70,['#f2503f','#b3161f','#5a0c1c']),{tex:.4,ink:1.5});
      K.trim('M-17 -69.5Q-2 -63.5 16 -71.5',2);K.stroke('M-2 -92Q-14 -98 -18 -86',INK,3);K.stroke('M-2 -92Q-14 -98 -18 -86','#f0b34a',1.4);K.tuft(-18,-86,9,1.7,'#f0b34a',3.6);
      K.shape('M-14 -65Q2 -60 20 -66L20 -58Q2 -52 -14 -58Z','#23191f',{ink:1,tex:.3,wear:0});
      K.lens(6,-60,4.6,'#ff9a2c');K.lens(16.5,-61,3.8,'#ff9a2c');
      K.neon('M-6 -27L4 -26','#33e6ee',1.1);
    });
  };
  // Small enough to be carried, so the pose is a function of the seat.
  function drawCirak(c,o){
    const {t,on=0,ph=0,seat=false,toss=0,wide=9,hy=-45,rocket=true,lying=0}=o;
    const back=clamp(toss),out=clamp(toss-1);
    const reach=ease((back-.62)/.36)*(1-ease(out/.57));
    const [rx,ry]=o.launch||[16,-98];
    const hx=(o.hx||0)+reach*(seat?clamp((rx-26)*.76,0,28):0);
    // Keep the fuse and its aim line clear of the goggle silhouette.
    const lean=mix(o.lean||0,clamp((rx-hx-34)/65,-.30,.12),reach);
    const blaze=back*(1-ease(out/.46));
    const B=parts.cirakBust,turn=o.turn||resting,face=turn.shown||1;
    const draw=turn.arc;
    const f0=seat?[hx+15,hy+30+2*sin(t*3)]:stride(ph,true,mix(-wide,0,on),24.5,12,on);
    const f1=seat?[hx+21,hy+31+2*sin(t*3+1)]:stride(ph,false,mix(wide,0,on),24.5,12,on);
    if(o.unseat){
      const {weight,kick,step}=o.unseat;
      for(let i=0;i<2;i++){
        const foot=i?f1:f0;
        foot[0]=mix(foot[0],hx+(i?12:-14)+kick*(i?9:-6),weight);
        foot[1]=mix(foot[1],-kick*(i?14:8)-step*(i?2:12),weight);
        foot[2]=weight*(i?.42:-.39)*kick;
      }
    }
    if(!o.r?.fall&&lying>.6){f0[0]=-9+8*sin(t*11);f0[1]=-4;f1[0]=11;f1[1]=-9}
    // Cock, reach the take-off point and follow through. A loaded
    // rocket belongs to the hand right up to the projectile's first tick.
    const a=mix(mix(.4,-2.42,ease(back/.64)),.4,ease(out/.56));
    const gripX=mix(4,seat?12:7,reach),gripY=mix(-3,seat?-14:-9,reach);
    const hand=[mix(hx+2+cos(a)*31,rx-gripX,reach),mix(hy-32+sin(a)*31,ry-gripY,reach)];
    const tuck=ease((back-.42)/.56)*(1-ease(out));
    const off=[hx+22-22*tuck,hy-30+14*tuck];
    if(o.unseat){
      const {weight,kick,step}=o.unseat;
      off[0]=mix(off[0],hx-14-16*step,weight);
      off[1]=mix(off[1],hy-34-33*kick,weight);
      hand[0]=mix(hand[0],hx+22+9*kick,weight);
      hand[1]=mix(hand[1],hy-28-29*kick,weight);
    }
    if(draw){
      // The rockets stay strapped to his back. Carry the one in his
      // hand across the belt, below both lenses, as he changes grip.
      const grip=face*turn.to;
      hand[0]=mix(hand[0],hx-6+2*grip,draw);hand[1]=mix(hand[1],hy-14,draw);
      off[0]=mix(off[0],hx+9,draw);off[1]=mix(off[1],hy-21,draw);
      f0[0]=mix(f0[0],-11,turn.hip);f1[0]=mix(f1[0],11,turn.hip);
      f1[1]-=5*turn.step;
    }
    biped(c,{hip:[hx,hy],lean,feet:[f0,f1],square:draw,reaction:o.r,hands:[[...off,0,1],[...hand,0,1-2*ease((-a-.94)/.91)*(1-reach)]],
      legs:{u:24,l:18,w:19,foot:7,...parts.cirakLeg},arms:{u:B.arm?22:19,l:B.arm?22:19,w:16,sx:B.arm?.[0]??-8,sy:B.arm?.[1]??-34,gap:B.arm?.[2]??12,...parts.cirakArm},
      torso(){
        if(parts.cirakFront&&turn.head>.56){
          put(c,parts.cirakFront,3*(1-turn.chest));
          const d=face*turn.to;
          c.save();c.scale(d,1);c.beginPath();c.moveTo(0,-98);c.quadraticCurveTo(18,-104,18,-82);
          c.strokeStyle=INK;c.lineWidth=3;c.stroke();c.strokeStyle='#efb755';c.lineWidth=1.45;c.stroke();
          line(c,18,-84,18+2*sin(t*27),-76,'#ffb441',3);c.restore();
          for(const k of [-1,1])beacon(c,k*7.4,-63.5,'#ff992b',back,1);
        }else if(B.eye){put(c,B);beacon(c,...B.eye,'#ff9a2c',blaze,o.r?.fall?.dim??(lying?.4:1))}
        else{put(c,B);glow(c,16,-61,7+6*back,'#ff9a2c',.5+.4*back)}
      },
      held(){
        if(rocket&&!out){
          const ra=mix(mix(-.7-.89*ease(back/.64),seat?-.82:-1.08,reach),-PI*.5-.22*face*(turn.to||1),draw);
          const centerX=hand[0]+gripX+2*draw,centerY=hand[1]+gripY;
          put(c,parts.rocket,centerX,centerY,ra,.95);
          if(back>.35){const fx=centerX-20*cos(ra),fy=centerY-20*sin(ra);glow(c,fx,fy,8+4*sin(t*40),'#ffb040',.9);for(let i=0;i<3;i++)line(c,fx,fy,fx-4-5*hash(i+Math.floor(t*40)),fy+6*(hash(i*3+Math.floor(t*40))-.4),'#fff1b0',1)}
        }
      }});
  }
  figures.cirak=(c,e,t)=>{
    const m=springs(e,t),r=react(e,t),u=e.progress||0,A=e.action;
    const on=clamp(abs(e.vx)/90),ph=footPhase(e,m,98);
    c.save();const lying=topple(c,e,m,r,52,24);
    const air=e.drop?1:0;
    const turn=pivots.get(e)||resting;
    const [hx,hy,lean]=crumple(r,r.jolt*r.dir*6,
      -42+m.to('dip',A==='stunned'?9:A==='recover'?5*(1-u):0,14)-on*3*abs(sin(ph))+1.4*sin(t*3.6)*(1-on),
      m.to('lean',(A==='windup'?-.25*u:A==='attack'?.3:A==='stunned'?.35+.1*sin(t*7):0)+on*.24,14)-r.jolt*r.dir*-.3+air*sin(t*14)*.4,20);
    drawCirak(c,{t,on,ph,lying,r,turn,
      toss:A==='windup'?u:A==='attack'?1+u:0,rocket:A!=='attack'&&A!=='recover'&&!r.dead,
      lean,hx,hy});
    if(r.fall&&r.dead){
      const f=r.fall,q=window.RainFall.loose(f.t,.044,max(.322,f.touch),14);
      put(c,parts.rocket,mix(32,-r.dir*62,q.x),mix(-61,-7,q.y)-q.lift,-.7+q.u*(.7-PI*2*r.dir)+.2*q.hop,.94);
    }
    c.restore();
    if(A==='stunned'&&!e.drop)stars(c,e,t,-110);
  };

  // 5. Hamal: a wall of a man. Tray in front, saddle and thrower on top.
  const RUST='#8d4a2c';
  bake.hamal=()=>{
    if(!parts.cirakBust)bake.cirak();
    parts.hamalLeg=limbs('skirtB','shaftB','#5a3a44','#6b4630',.72,'bootB');
    parts.hamalArm=limbs('domeB','fistB',RUST,'#7a5236',.7);
    parts.saddle=sculpt(98,70,-60,-44,(c,K)=>{
      // The semer: straw-stuffed leather on a brass-bound frame.
      K.shape('M-54 -10Q-50 -32 -22 -36L14 -36Q30 -30 32 -12L26 14Q-6 26 -44 18Q-58 8 -54 -10Z',K.ramp(-20,-38,-10,22,['#d8965a','#8f4e2c','#4a2424','#23141f']),{skin:'cloth',tex:.55});
      for(let i=0;i<5;i++)K.stroke(`M${-46+i*17} -${27+i%2*6}Q${-52+i*18} -4 ${-42+i*17} 17`,'#2a1419',2),K.stroke(`M${-45+i*17} -${27+i%2*6}Q${-51+i*18} -4 ${-41+i*17} 16`,'#f0bb7a',.7);
      K.shape('M-58 -20L-50 -40L26 -40L36 -20L30 -14L-52 -14Z',K.ramp(0,-42,0,-14,['#c3463e','#7c1a2a','#3a1022']),{skin:'cloth',tex:.4});
      K.trim('M-58 -20L-50 -40L26 -40L36 -20',2.4);K.trim('M-54 -13.5L31 -13.5',1.6);
      for(let i=0;i<6;i++){const x=-44+i*13;K.fill(`M${x} -24L${x+5} -31L${x+10} -24L${x+5} -18Z`,'#f0b451');K.fill(`M${x+2.6} -24L${x+5} -27.6L${x+7.4} -24L${x+5} -20.6Z`,'#1e7f92')}
      for(let i=0;i<7;i++)K.tuft(-50+i*13,-13,8,1.6,i%2?'#f0b451':'#c3342e',3);
      K.rivet(-50,-37,-20,-38,8,-38,24,-37);
    });
    parts.hamalBust=sculpt(112,118,-56,-104,(c,K)=>{
      bust(c,'ferryT',102,RUST,.72,.18,0,.3);
      // Red sash and a felt cap instead of the captain's cap.
      K.shape('M-34 -10Q0 -18 32 -11L31 1Q0 -4 -34 3Z',K.ramp(0,-14,0,2,['#ff5a48','#b81c2a','#5a0e20']),{skin:'cloth',tex:.5});
      K.trim('M-34 -10Q0 -18 32 -11',1.2);K.shape('M18 -4L30 -5L33 16L26 13L20 18Z',K.ramp(18,-4,32,16,['#e63b38','#7c1424']),{skin:'cloth',tex:.4,ink:1.3});K.trim('M20 17L26 12L33 15',1);
      K.shape('M-9 -82Q-10 -104 12 -104Q30 -102 29 -83Q10 -90 -9 -82Z',K.ramp(-4,-104,24,-84,['#f3e4bd','#c2a06a','#5d4334']),{skin:'cloth',tex:.5});
      K.trim('M-9 -82Q10 -90 29 -83',2.4,['#4b1717','#b5322c','#ff9b7c']);
    });
    parts.tray=sculpt(96,96,-48,-48,(c,K)=>{
      const R=43,ring=(q,col,w)=>{c.beginPath();c.arc(0,0,q,0,TAU);c.strokeStyle=col;c.lineWidth=w;c.stroke()};
      K.shape(`M${R} 0A${R} ${R} 0 1 1 ${-R} 0A${R} ${R} 0 1 1 ${R} 0Z`,K.ramp(-30,-34,30,36,['#ffc98a','#c76a35','#7a3222','#c0602f','#4d1d1f']),{tex:.6,wear:22});
      ring(R-2,INK,4.6);ring(R-2,'#8a4a1c',3);ring(R-2.4,'#ffdf94',1.1);ring(33,'#3a1518',1.7);ring(32,'#ffbe78',.8);ring(17,'#3a1518',2);
      for(let i=0;i<12;i++){
        c.save();c.rotate(i*TAU/12);
        K.stroke('M0 -31Q-5 -26 -3.6 -20Q0 -17 3.6 -20Q5 -26 0 -31M0 -29L0 -20','#3a1518',2.2);
        K.stroke('M0 -31Q-5 -26 -3.6 -20Q0 -17 3.6 -20Q5 -26 0 -31M0 -29L0 -20','#ffd394',.9);
        c.restore();K.rivet(cos(i*TAU/12+.26)*37.5,sin(i*TAU/12+.26)*37.5);
      }
      K.piece('disc',0,0,33,33);
      K.shape('M-31 14Q-22 10 -18 20L-26 26Z','#5a2620',{ink:.8,tex:0,wear:0,light:.2});
      K.stroke('M12 -34L24 -23M-37 -6L-27 -12M20 24L31 17','#2a0f14',1.5);K.stroke('M12.6 -35L24.6 -24M20.6 23L31.6 16','#ffe6b4',.7);
    });
  };
  figures.hamal=(c,e,t)=>{
    const B=parts.hamalBust,seat=B.seat,turn=pivots.get(e)||resting;
    const m=springs(e,t),r=react(e,t),u=e.progress||0,A=e.action,rush=e.move==='rush';
    const on=clamp(abs(e.vx)/46),run=A==='attack'&&rush,span=run?150:104;
    const ph=footPhase(e,m,span);
    const wind=A==='windup',bash=A==='attack'&&!rush,knock=clamp(1-(t-(e.trayHit??-9))/.22);
    c.save();const lying=topple(c,e,m,r,86,seat?38:57);
    // Take the weight of the tray on the rear shoulder. The hips move
    // first, the rim reaches the runner at .24, the wrist rocks back.
    const load=wind&&!rush?ease((u-.78)/.22):0;
    const drive=bash?ease((u+.08)/.32):0,release=bash?ease((u-.57)/.43):0;
    const rebound=bash?pulse(u,.241,.341,.584):0;
    const shove=-.126+.49*drive-.096*rebound-.144*release;
    const pitch=(1-turn.chest)*m.to('lean',wind?(rush?-.05-.1*u:-.24*ease(u*1.4)+.15*load):
      run?.34:bash?shove:A==='recover'?.22*(1-u):A==='stunned'?.26+.04*sin(t*4.4):.13,14)+on*.03*sin(ph)+r.jolt*r.dir*.1-knock*.09;
    const dip=m.to('dip',wind?9*ease(u*1.7):run?9:bash?9-5*drive+7*rebound+6*release:A==='stunned'?17:A==='recover'?11*(1-u):4,11)+1.5*sin(t*1.9)-on*3.4*abs(sin(ph));
    const [hx,hy,lean]=crumple(r,m.to('hx',wind?-10+7*load:bash?-6+24*drive-16*release:0,15)+r.jolt*r.dir*4-knock*7,-62+dip+7*turn.hip,pitch,seat?38:53);
    const wide=run||wind?28:22;
    const f0=stride(ph,true,mix(-wide,-3,on),span/4,run?15:9,on),f1=stride(ph,false,mix(wide-4,1,on),span/4,run?15:9,on);
    if(wind&&rush&&!calm){const k=max(0,sin(t*16));f1[0]-=10*k;f1[1]-=7*k}
    if(turn.step){
      f0[0]=mix(f0[0],-22,turn.step);f1[0]=mix(f1[0],22,turn.step);
      f0[1]*=1-turn.step;f1[1]=mix(f1[1],-11,turn.step);
    }
    // The tray hand leads everything he does.
    const reach=m.to('reach',wind?(rush?24:-6+19*load):run?47:bash?5+66*drive-5*rebound-37*release:A==='recover'?34:A==='stunned'?20:40,wind?15:26)-knock*11;
    const high=m.to('high',wind&&!rush?-62+4*load:run?-46:bash?-61+13*drive+10*rebound+27*release:A==='stunned'?-6:A==='recover'?-20:-27,14);
    const hand=[hx+mix(reach,-7,turn.arc),hy+high-9*turn.arc],off=[hand[0]-15,hand[1]+20];
    const trayTurn=mix(m.to('turn',wind&&!rush?.49+.09*load:bash?.53+.44*drive-.35*release-.1*rebound:.62,16),1,turn.arc);
    const tilt=lean*.4+m.to('tilt',wind&&!rush?-.31:bash?-.29+.54*drive-.16*rebound-.25*release:A==='stunned'?.4:0,16);
    const sx=seat?seat[0]+14+34*turn.chest:-21,sy=seat?seat[1]+37-3*turn.hip:-61+2*sin(t*2);
    const sway=m.to('sway',e.vx*e.face*-.0006,6)+.02*sin(ph)*on;
    biped(c,{hip:[hx,hy],lean,feet:[f0,f1],reaction:r,hands:[[...off,0,1],[...hand,0,1]],
      legs:{u:33,l:28,w:37,foot:11,...parts.hamalLeg},arms:{u:35,l:33,w:34,sx:B.arm?.[0]??-15,sy:B.arm?.[1]??-52,gap:B.arm?.[2]??17,...parts.hamalArm},
      behind(){
        // A hit from behind can finish the carrier before the actual
        // dismount. Keep the passenger on the saddle through the jolt,
        // then let him slip down the far side and duck out of sight.
        // The real, playable dismount clears e.rider and skips this.
        const f=r.fall;
        if(!e.rider||!f||f.t>.75)return;
        const bed=lean*.65-.10+sway;
        if(!f.seat||f.t<.052)f.seat={
          x:hx+sx*cos(lean)-sy*sin(lean)-14*cos(bed)+37*sin(bed),
          y:hy+sx*sin(lean)+sy*cos(lean)-14*sin(bed)-37*cos(bed),
          a:lean*.15+sway,rocket:!(e.releaseAt&&t-e.releaseAt<.34)
        };
        const q=f.seat,u=clamp((f.t-.052)/.467);
        const weight=ease(u/.58),kick=sin(u*PI),step=ease((f.t-.53)/.22);
        const scale=.84-.13*u-.12*step,press=pulse(f.t,.461,.545,.677);
        c.save();c.globalAlpha*=1-ease((f.t-.442)/.29);
        c.translate(mix(q.x,-88,u)-step*46,mix(q.y,0,u*u)-kick*22);
        c.rotate(mix(q.a,-.07,weight)-.23*kick);c.scale(scale,scale);
        drawCirak(c,{t:t+e.seed,seat:true,unseat:{weight,kick,step},
          lean:.06+.05*sin(t*2.3)+.23*kick+.47*press-.23*step,
          hy:-45+8*kick+14*press,rocket:q.rocket});
        c.restore();
      },
      torso(){
        if(seat){
          // Shift the load across the shoulders while the visor leads.
          c.save();c.scale(1-.09*turn.chest,1);c.translate(-13*turn.head,-3*turn.chest);
          frontMask(c,B,20,-80,turn.head);
          c.restore()
        }
        c.save();c.translate(sx,sy);c.rotate(-.10-lean*.35);
        c.rotate(sway);if(!seat)put(c,parts.saddle);
        if(e.rider&&!lying&&!r.fall){
          // The boy rides higher as the big man drops his shoulder.
          const throwing=e.tossAt?clamp((t-e.tossAt)/.46):0,out=clamp((t-(e.releaseAt??-9))/.34);
          c.translate(-14,-37);c.rotate(.10-lean*.5);c.scale(.84,.84);
          // Solve back through the saddle and the two torso rotations,
          // in world units. Canvas scale (including high-DPI) is irrelevant.
          const bed=lean*.65-.10+sway,angle=lean*.15+sway;
          const dx=18-hx-sx*cos(lean)+sy*sin(lean)+14*cos(bed)-37*sin(bed);
          const dy=-216-hy-sx*sin(lean)-sy*cos(lean)+14*sin(bed)+37*cos(bed);
          const launch=[(dx*cos(angle)+dy*sin(angle))/.84,(dy*cos(angle)-dx*sin(angle))/.84];
          drawCirak(c,{t:t+e.seed,seat:true,hx:0,hy:0,launch,toss:throwing&&e.tossAt?throwing:out<1&&e.releaseAt?1+out:0,
            lean:.06+.05*sin(t*2.3)+(run?.3:0)+r.jolt*.3-throwing*.2,rocket:!(out<1&&e.releaseAt)});
        }
        c.restore();
        if(!seat)put(c,B);
        const eye=A==='dead'?1-u*2:.45+.55*(wind?u:run?1:0);if(seat)beacon(c,B.eye[0]-13*turn.head,B.eye[1]-3*turn.chest,'#ff4a24',wind?u:run?1:0,A==='dead'?.45-u:wind||run?.45+.55*(wind?u:1):.45);else glow(c,20,-78,7+7*(wind||run?1:0),'#ff4a24',eye);
        if(e.rider===false&&A!=='dead')for(let i=0;i<3;i++){const q=(t*1.4+i/3)%1;glow(c,24+q*16,-70-q*12,3+6*q,'#e8dcd0',.35*(1-q))} // snorting, alone
      },
      held(){
        c.save();
        if(r.fall){
          // The brass tray rolls on its rim, then clatters flat. Its hand
          // is already free to reach the ground independently.
          const f=r.fall,q=window.RainFall.loose(f.t,.132,f.touch-.039,9);
          c.translate(mix(hand[0]+7,-r.dir*75,q.x),mix(hand[1]+4,-8,q.y)-q.lift);
          c.scale(1,1-.82*ease((q.u-.57)/.43));
          c.rotate(mix(tilt,-r.dir*PI*1.5,q.u)+r.dir*q.hop*.34);
        }else{
          c.translate(hand[0]+7,hand[1]+4);c.rotate(tilt);
        }
        c.scale(trayTurn,1);
        // Rolled edge gives the disc thickness at every turn.
        c.save();c.translate(-5*(1-turn.arc)/trayTurn,0);put(c,parts.tray,0,0,0,1.02);c.restore();
        put(c,parts.tray,0,0,knock*.3);
        if(bash||wind||run){
          const hot=wind?ease((u-.42)/.58):run?.77:pulse(u,.012,.225,.526);
          const angle=mix(-1.21,.37,bash?ease(u/.5):0);
          c.save();c.globalAlpha*=hot;
          c.beginPath();c.arc(0,0,42,angle-.39,angle+.53);c.lineWidth=1.85;c.strokeStyle='#ffe198';c.stroke();
          glow(c,42*cos(angle),42*sin(angle),17,'#fbaa34',.72);c.restore();
        }
        glow(c,0,0,19+13*(wind?u:run?1:0),'#ff6a2a',(.35+.5*(wind?u:run?1:knock))*(r.fall?.dim??1));
        c.restore();
      }});
    c.restore();
    if(A==='stunned')stars(c,e,t,-168,4);
  };

  // 4. Hezarfen: eight blades a side on a brass arm, flown like cloth.
  bake.hezarfen=()=>{
    parts.hezLeg=limbs('cuffA','shaftA','#7d1f2c','#8a5a2c',.72,'bootA');
    parts.hezArm=limbs('domeA','fistA','#9c2431','#a5702e',.78);
    const feather=(l,w,tones,tip)=>sculpt(l+14,w*2+8,-6,-w-4,(c,K)=>{
      K.shape(`M-3 -2.6Q${l*.4} ${-w*1.15} ${l*.86} ${-w*.62}L${l} 0Q${l*.72} ${w*.9} ${l*.3} ${w*.72}L-3 2.6Z`,K.ramp(0,-w,l,w*.4,tones),{ink:1.1,tex:.16,wear:4,skin:'plateB'});
      K.shape(`M${l*.74} ${-w*.80}L${l*.88} ${-w*.58}L${l} 0L${l*.80} ${w*.62}Q${l*.70} 0 ${l*.74} ${-w*.80}Z`,K.ramp(l*.7,-w,l,w,tip),{ink:.9,tex:.2,wear:0});
      for(let i=1;i<9;i++)K.stroke(`M${i*l*.08} 0L${i*l*.08+7} ${-w*.62}M${i*l*.08} .4L${i*l*.08+6} ${w*.5}`,'#1b081866',.8);
      K.trim(`M-3 0L${l*.94} ${-w*.05}`,1.3);
    });
    parts.quill=feather(92,8.6,['#ff6a58','#c0202f','#55122c','#1c1836'],['#fff0b4','#e0a03c','#8a4a1e']);
    parts.vane=feather(54,8,['#35538f','#1e2f60','#121a3c'],['#9ffcff','#2ab0c8','#17475e']);
    parts.covert=feather(30,7,['#ffd48a','#cf8a3c','#6b3420'],['#fff6cf','#e9b355','#9a5a26']);
    parts.wingArm=sculpt(76,24,-9,-12,(c,K)=>{
      K.shape('M-4 -6L28 -9L60 -4L64 0L58 5L26 8L-4 6Z',K.ramp(0,-9,0,8,['#ffe3a0','#c5813a','#6b3420','#2c1722']),{tex:.5});
      K.trim('M0 -4L58 -2',1.2);K.lens(0,0,6,'#ff7a2a');K.lens(29,0,4.6,'#25e6f2');K.rivet(12,-5,44,-4,54,2,16,5);
      K.neon('M37 1L52 .6','#ff8a2a',1.1);
    });
    parts.hezBust=sculpt(94,112,-46,-96,(c,K)=>{
      bust(c,'viperT',88,'#c23a34',.75,.12,0,0);
      // Harness and the furnace pack that drives the wings.
      K.shape('M-34 -52L-16 -56L-10 -22L-28 -16Z',K.ramp(-34,-54,-12,-18,['#ffd48a','#a8622c','#3a1c22']),{tex:.5});K.piece('fan',-22,-38,19,19);
      K.trim('M-14 -56Q2 -44 12 -26M10 -54Q0 -40 -12 -24',2.2,['#2a1018','#7a3a26','#e0a45c']);K.lens(0,-40,4,'#ff9a2c');
    });
    parts.falcon=sculpt(84,66,-36,-44,(c,K)=>{
      c.translate(0,54);
      // Falcon helm: hooked beak over a glowing slit.
      K.shape('M-17 -60Q-22 -82 -2 -90Q18 -92 24 -76L38 -66Q40 -58 33 -53Q31 -61 20 -61L14 -54L-8 -52Z',K.ramp(-12,-90,18,-54,['#fff0b8','#e2a544','#8d4f22','#3d1f22']),{tex:.5,wear:10});
      K.shape('M8 -76L25 -73L22 -65L10 -67Z','#170b18',{ink:1,tex:0,wear:0});K.neon('M12 -71L21 -69.6','#ff7a1c',2);
      K.trim('M-17 -60L-8 -66L14 -62L20 -61',1.4);K.stroke('M24 -76L38 -66','#fff6cf',1);
      for(let i=0;i<5;i++)K.tuft(-9-i*2.6,-85+i*4.6,19-i*1.5,-2.75-i*.10,i%2?'#d92f38':'#ff7a58',6);
      K.rivet(-6,-78,2,-84,-10,-66);
    });
  };
  // open 0 folded..1 spread, lift = arm angle, sweep = how far tips trail.
  function wing(c,x,y,open,lift,sweep,far,t,strain=0,fan=0){
    const q=far?parts.plumeFar:parts.plume;
    if(q){
      // One painted wing: it beats from the root and closes like a fan.
      c.save();c.translate(x,y);c.rotate(lift+.22+sweep*.25+.03*sin(t*23)*strain);
      c.scale(mix(.86,1,open),mix(.40,1,open)*(1+.05*sin(t*9)));const n=fan>.03?5:1;
      for(let i=0;i<n;i++){c.save();c.rotate(2.24+(n>1?(i-1.2)*.46*fan:0));put(c,q);c.restore()}
      c.restore();return;
    }
    c.save();c.translate(x,y);c.rotate(lift);
    if(far)c.globalAlpha*=1;
    const s=far?.93:1;c.scale(s,s);
    // The arm unfolds at the wrist; primaries fan from its far end.
    const wrist=mix(.95,.0,open),ex=30,ey=0,hx=ex+cos(wrist)*32,hy=ey+sin(wrist)*32;
    for(let i=0;i<8;i++){
      const f=i/7,rootX=mix(6,hx,f),rootY=mix(0,hy,f)+2;
      const a=mix(1.72,mix(1.95,.12,f**1.15),open)+sweep*(1-f*.3)+.05*sin(t*9+i*.8)*(1+strain*2);
      put(c,parts.quill,rootX,rootY,a,mix(.66,.98,f)*mix(.86,1,open),.98);
    }
    for(let i=0;i<7;i++){
      const f=i/6,a=mix(1.74,mix(1.9,.32,f),open)+sweep*.8;
      put(c,parts.vane,mix(4,hx-3,f),mix(0,hy,f)+1,a,mix(.86,.98,f),.95);
    }
    for(let i=0;i<7;i++){
      const f=i/6,a=mix(1.74,mix(1.85,.5,f),open)+sweep*.5;
      put(c,parts.covert,mix(2,hx-5,f),mix(-1,hy-1,f),a,.95);
    }
    c.save();c.scale(.52,.86);put(c,parts.wingArm);c.restore();
    c.save();c.translate(ex,ey);c.rotate(wrist);c.scale(.56,.78);put(c,parts.wingArm);c.restore();
    if(far){c.globalCompositeOperation='source-atop'}
    c.restore();
  }
  figures.hezarfen=(c,e,t)=>{
    const B=parts.hezBust,turn=pivots.get(e)||resting,bank=turn.chest;
    const m=springs(e,t),r=react(e,t),u=e.progress||0,A=e.action,M=e.mode;
    const dive=!!e.path,wind=A==='windup'&&M==='air',bomb=A==='attack'&&!dive&&M==='air',crash=M==='crash',ground=M==='ground';
    const air=M==='air'||crash;
    const fresh=clamp((t-(e.launchAt??-9))/.55);
    // The beat quickens on the climb and stops dead in a dive.
    const beat=dive?0:wind?.25:bomb?.35:1,rate=e.vy<-60||fresh<1?13:7.2;
    m.beat=(m.beat||e.seed||0)+rate*m.dt;
    const flap=sin(m.beat)*beat*1.05,vx=(e.vx||0)*e.face;
    const pitch=m.to('pitch',crash?0:dive?clamp(atan2(e.vy,max(60,vx)),-.9,.8)+.08:air?clamp(vx/900,-.2,.42)+(wind?-.42:.18):A==='stunned'?.36:ground?.12:.05,dive?26:9)-r.jolt*r.dir*-.35;
    if(crash){m.roll=(m.roll||0)+m.dt*9.5*(r.dir||-1)}else m.roll=0;
    const fall=r.fall,down=fall?fall.roll:r.dead?ease(u/.4):0;
    c.save();
    c.translate(0,air?-58:0);c.rotate(((m.roll||0)+(air?pitch*(1-bank):0))*(1-down));c.translate(0,air?58:0);
    const lying=!air&&M!=='perch'?topple(c,e,m,r,60,20):0;
    const [hx,hy,lean]=crumple(r,0,air?-46:-56+m.to('dip',A==='stunned'?14:M==='perch'?16:3,12),(air?.42:pitch)*(1-bank),23);
    const at=(x,y)=>[hx+x*cos(lean)-y*sin(lean),hy+x*sin(lean)+y*cos(lean)];
    const [bx,by]=at(-17,-42);
    let open=m.to('open',dive?.42:M==='perch'?.06:ground?(A==='windup'?.85:A==='attack'?1:.14):crash?.6+.3*sin(t*23):wind?1:.94,dive?20:12);
    let arm=m.to('arm',dive?-2.92:wind?-2.02-.10*sin(t*30)*u:M==='perch'?-2.35:ground?(A==='windup'?-2.5:A==='attack'?-.5:-2.3):-2.92,dive||ground?20:14)-flap*.62;
    if(fall){
      open=mix(open,.067,fall.buckle);
      arm=mix(arm,-3.12,ease((fall.u-.13)/.8))+.31*fall.hang-.18*fall.trail;
    }
    const fan=m.to('fan',A==='windup'?ease(u*1.8):0,A==='windup'?24:11);
    const sweep=dive?-.5:-.34+.2*cos(m.beat)*beat;
    // During a bank, the outer wing clears the rear shoulder and opens
    // opposite the other one. The two meet the same symmetric pose at noon.
    const turnArm=mix(arm,-2.53-.31*flap,bank);
    const rootX=mix(bx,-12,bank),rootY=mix(by,hy-46,bank);
    if(!r.dead||down<1){
      // Pivot a single far wing through its leading edge. No crossfade
      // or third wing in the silhouette as the shoulders open.
      const show=ease(bank/.86),past=show>=.5;
      const lift=past?turnArm:arm+.34+(dive?.1:0),edge=past?2*(1-show):show*2;
      const spine=lift+.22+sweep*.25+.025+PI*.5;
      c.save();c.translate(mix(bx+9,-rootX,show),mix(by+1,rootY,show));
      if(past)c.scale(-1,1);
      c.rotate(spine*(1-edge));c.scale(1-.81*edge*edge,1);c.rotate(-spine);
      if(fall)c.globalAlpha*=1-ease((fall.u-.58)/.42);
      wing(c,0,0,open*(.96+.04*show),lift,sweep,!past,t,crash?1:0,fan);
      c.restore();
    }
    const near=()=>{
      c.save();c.translate(rootX,rootY);
      if(fall)c.scale(1-.13*fall.hand,1-.22*fall.hand);
      wing(c,0,0,open,turnArm,sweep,false,t,crash?1:0,fan);c.restore();
    },back=B.painted&&(fan>.03||bank>.12||!!fall);
    if(back)near();
    const on=ground||M==='perch'?clamp(abs(e.vx)/70):0,ph=footPhase(e,m,90);
    const kick=.5+.5*sin(t*5+e.seed);
    const f0=air?[hx-30-(dive?14:4*kick),hy+(dive?15:31)]:stride(ph,true,mix(-12,0,on),22.5,10,on),f1=air?[hx-17-(dive?20:0),hy+(dive?24:43-4*kick)]:stride(ph,false,mix(13,0,on),22.5,10,on);
    if(M==='perch'){f0[0]=-7;f1[0]=9}
    if(bank){
      f0[0]=mix(f0[0],-13,turn.hip);f1[0]=mix(f1[0],13,turn.hip);
      if(air){f0[1]=mix(f0[1],-14,turn.hip);f1[1]=mix(f1[1],-14,turn.hip)}
      else f1[1]-=4*turn.step;
    }
    if(!fall&&lying>.6){f0[0]=-8+8*sin(t*10);f1[0]=12;f1[1]=-7}
    const grab=air?[hx+27+(dive?18:0),hy-22+(dive?-20:6)]:ground&&A==='attack'?[hx+38,hy-34]:[hx+19,hy-20];
    grab[0]=mix(grab[0],-17,turn.arc);
    biped(c,{hip:[hx,hy],lean,feet:[f0,f1],square:bank,reaction:r,hands:[[mix(grab[0]-5,17,turn.arc),grab[1]+5*(1-turn.arc),0,1],[...grab,0,1]],
      legs:{u:27,l:24,w:20,foot:air?2:8,...parts.hezLeg},arms:{u:B.arm?25:23,l:B.arm?25:23,w:17,sx:B.arm?.[0]??-9,sy:B.arm?.[1]??-41,gap:B.arm?.[2]??8,...parts.hezArm},
      torso(){
        // Long scarf reads the airspeed.
        const s=air?1:.35;
        if(!B.painted)for(const [k,ink] of [[0,'#6a1024'],[1,'#e23a40']]){
          c.beginPath();c.moveTo(-6,-58);
          for(let i=1;i<=7;i++)c.lineTo(-6-i*10.5*s-(1-s)*i*2,-58+k*2+(1-s)*i*9+sin(t*11-i*.95)*(1.2+i*1.1));
          for(let i=7;i>=0;i--)c.lineTo(-6-i*10.5*s-(1-s)*i*2,-52+k*-1+(1-s)*i*9+sin(t*11-i*.95)*(1.2+i*1.1)+3-i*.2);
          c.closePath();if(!k){c.strokeStyle=INK;c.lineWidth=2.4;c.stroke()}c.fillStyle=ink;c.fill();
        }
        if(parts.hezFront&&bank>.57)put(c,parts.hezFront);else put(c,B);
        const jet=air&&!crash&&(e.vy<-40||bomb||dive)?1:.35;
        glow(c,-24*(1-bank),-22,11+8*jet+3*sin(t*40),'#ff8a2a',(air?.8*jet:.2)*(1-bank));
      }});
    if(!back)near();
    c.save();c.translate(hx,hy);c.rotate(lean);if(!B.painted)put(c,parts.falcon,2,-53,air?-lean*.75+.12:0,.70);
    if(parts.hezFront&&bank>.57){
      for(const d of [-1,1])beacon(c,d*5.8,-80,'#ff9327',wind?u:0,.67);
    }else if(B.eye)beacon(c,...B.eye,'#ff7a1c',A==='windup'?u:dive?.8:0,A==='dead'?1-u*2:1);
    else glow(c,16,-66,7+9*(wind?u:0),'#ff7a1c',A==='dead'?1-u*2:.55+.45*(wind?u:0));c.restore();
    if(dive&&!calm&&!fall){
      c.globalAlpha*=.6;for(let i=0;i<4;i++)line(c,-52-i*17,-88+i*21,-128-i*15,-98+i*24,i%2?'#ffd9a0':'#ff5a48',1.8-i*.2);
    }
    c.restore();
    if(A==='stunned'&&ground)stars(c,e,t,-128);
  };
  cues.hezarfen=(c,e,t)=>{
    if(e.move!=='swoop'||e.action!=='windup'||!e.mark)return;
    // The dive line locks on the deck before the wings fold.
    const u=e.progress,x=e.mark.x-e.x,y=e.mark.y-e.y,k=ease(u*1.3);
    c.globalAlpha*=.6+.4*u;
    const way=[];for(let i=0;i<=16;i++){const v=i/16,a=2*v*(1-v),b=v*v;way.push(a*x*.5+b*x,(1-v)*(1-v)*-40+a*y*.96+b*(y-8))}
    window.RainFeel?.beamPath(c,way,'#ff7a4a',u,t);
    window.RainFeel?.beamRing(c,x,y-2,mix(64,30,k),mix(10,5,k),'#ff7a4a',u,t);
    for(const d of [-1,1])line(c,x+d*mix(74,36,k),y-9,x+d*mix(62,28,k),y-2,'#ffd08a',2.4);
  };

  // Shared marks: a lobbed arc with its landing ring.
  function arcMark(c,x0,y0,x1,y1,high,u,t,ink){
    c.save();c.globalAlpha*=.6+.4*u;
    const way=[];
    for(let i=0;i<=16;i++){const k=i/16*ease(.25+u*1.1);way.push(mix(x0,x1,k),mix(y0,y1,k)-4*high*k*(1-k))}
    window.RainFeel?.beamPath(c,way,ink,u,t);
    const R=mix(50,24,ease(u));
    window.RainFeel?.beamRing(c,x1,y1-2,R,R*.17,ink,u,t);
    line(c,x1-5,y1-12,x1,y1-6,ink,2);line(c,x1+5,y1-12,x1,y1-6,ink,2);c.restore();
  }
  cues.cirak=(c,e,t)=>{
    const p=window.RainNewFoes.prey;
    if(p&&e.action==='windup')arcMark(c,e.face*16,-98,p.x-e.x,p.y-e.y,150,e.progress,t,'#ff9a4a');
  };
  cues.hamal=(c,e,t)=>{
    const p=window.RainNewFoes.prey;
    if(p&&e.rider&&e.tossAt&&t-e.tossAt<.5)arcMark(c,e.face*18,-216,p.x-e.x,p.y-e.y,110,clamp((t-e.tossAt)/.46),t,'#ff9a4a');
  };

  // 2. Weaver: a copper boiler on eight hooked legs, tool arms at the mouth.
  bake.weaver=()=>{
    parts.weaverBody=sculpt(82,62,-46,-32,(c,K)=>{
      K.shape('M-42 2Q-44 -24 -14 -27Q14 -28 16 -4Q16 20 -10 23Q-38 24 -42 2Z',K.ramp(-20,-28,-4,24,['#ffc78a','#c4643a','#74302a','#2b1526']),{tex:.55,wear:16});
      K.trim('M-30 -21Q-38 0 -28 19M-8 -27Q-16 0 -6 23',2);
      K.rivet(-34,-14,-38,-2,-36,10,-20,-24,-19,20,2,-24,6,18);
      K.piece('furnace',-17,-2,25,31);K.neon('M-39 -4L-36 4','#33e6ee',1.2);
      K.shape('M10 -14Q26 -22 33 -8L32 7Q24 17 10 11Z',K.ramp(12,-18,28,12,['#6d7798','#2c3252','#12142a']),{skin:'plateB',tex:.6});
      K.trim('M10 -14Q18 -2 10 11',1.6);
      for(const [x,y,q] of [[25,-6,5],[17,-10,2.9],[31.5,-11,2.4],[20,2,3],[30,2.5,2.6]])K.lens(x,y,q,'#ff8a1e');
      // Tank, hoses and pouches for a working spider.
      K.shape('M-32 -27L-12 -31L-8 -25L-30 -20Z',K.ramp(0,-31,0,-20,['#66e6ee','#1b7d92','#0c3148']),{ink:1.3,tex:.3,wear:3});K.trim('M-26 -28.4L-24 -21.6M-16 -30L-14 -24',1.2);
      K.stroke('M-8 -27Q6 -36 14 -14',INK,4);K.stroke('M-8 -27Q6 -36 14 -14','#c9433c',2);
    });
    parts.femur=sculpt(44,20,-6,-10,(c,K)=>{
      K.shape('M-2 -5L10 -7L32 -4L34 0L32 4L10 6L-2 5Z',K.ramp(0,-7,0,6,['#7783a8','#2e3558','#12132a']),{skin:'plateB',tex:.7,wear:4,ink:1.5});
      K.trim('M4 -6.4L30 -3.8',1.2);K.lens(0,0,3.8,'#ff9a2c');K.rivet(14,0,22,0,30,0);
    });
    parts.tibia=sculpt(54,20,-5,-8,(c,K)=>{
      K.shape('M-2 -4L12 -5L30 -2.5L46 4L44 8L28 4L10 4L-2 4Z',K.ramp(0,-5,0,7,['#ffd796','#bb7236','#5a2a22']),{tex:.55,wear:5,ink:1.5});
      K.shape('M30 -2.5L46 4L47 9L42 7L28 4Z',K.ramp(30,-3,42,9,['#fbfdf6','#9dabc4','#3b4462']),{ink:1.2,tex:0,wear:0});
      K.lens(0,0,3.2,'#25e6f2');K.stroke('M8 -1L26 .6','#3a1a18',1.2);
    });
    parts.torch=sculpt(34,14,-4,-7,(c,K)=>{
      K.shape('M-2 -4L12 -4L15 -2L25 -2L25 2L15 2L12 4L-2 4Z',K.ramp(0,-4,0,4,['#d6e0ec','#5a6888','#1c223c']),{ink:1.3,tex:.4,wear:2});K.trim('M12 -4L12 4M24 -2L24 2',1.3);K.neon('M2 0L8 0','#ff8a2a',1);
    });
  };
  figures.weaver=(c,e,t)=>{
    const m=springs(e,t),r=react(e,t),u=e.progress||0,A=e.action,M=e.mode,H=e.stats.height;
    const back=M==='back',drop=M==='drop',hang=M==='hang',climb=M==='climb',strung=drop||hang||climb&&e.mount!=='wall'||e.mount==='line';
    const phi=back?(m.over??=r.dir||1)*PI:strung?m.v.phi??PI:e.mount==='wall'?-(e.wall<0?1:-1)*(e.face<0?-1:1)*PI/2:PI;
    if(!back)m.over=undefined;
    // Head down on a thread, belly to the ceiling, feet to the wall.
    const goal=back?PI:strung?(hang||drop?PI*.5:PI*.78):phi;
    const turn=m.to('phi',goal,drop?18:9);
    const wind=A==='windup',spit=A==='attack'&&e.move==='shot';
    const ph=e.stridePx/58*TAU;
    const deck=back&&abs(e.y-deckY(e.surface,e.x))<3;
    const shake=back?sin(t*24)*.09:0,fall=r.fall;
    c.save();
    const th=e.thread??(e.mount==='line'?e.anchor:null);
    const height=back?(parts.weaverBody.painted?-33:-19)+(deck?abs(sin(t*9))*-2:0):-H*.5;
    const body=fall?mix(height,-18.5,fall.roll)-5*fall.bounce:height;
    c.translate(fall?r.dir*(6*fall.shock+5*fall.roll):0,body);
    const mount=turn+shake+(strung&&!drop?.10*sin(t*2.7+e.seed):0);
    const rig=fall?mount+atan2(sin(PI-mount),cos(PI-mount))*fall.roll+r.dir*(.46*fall.snap-.22*fall.trail):mount;
    c.rotate(rig);
    const dead=fall?fall.drop:r.dead?ease(u/.4):0,curl=m.to('curl',fall?.83:dead?1:back?.55:drop?.12:hang?.35:strung?.45:wind&&e.move==='drop'?.62*ease(u):0,14);
    const squat=(wind?5*ease(u):0)+r.jolt*5+1.3*sin(t*3+e.seed);
    // The body hangs from its own feet: feet lie on y = +32 in this frame.
    const by=4+squat;
    const legs=[-1.35,-.45,.42,1.25];
    const leg=(i,far)=>{
      const k=legs[i],q=ph+(i%2^(far?1:0)?PI:0)+i*.35,going=A==='run'?1:0;
      let fx=k*42+cos(q)*11*going+(far?7:-3),fy=32-max(0,sin(q))*10*going;
      const rx=k*11-6,ry=by+4;
      if(curl){
        const a=k*.62+PI/2+(back?sin(t*(15+i*2)+i*2+far)*.35*(1-dead):hang?.18*sin(t*6+i):0);
        const l=mix(48,27,dead);
        fx=mix(fx,rx+cos(a-k*.9*(1-dead))*l*(k<0?-1:1)*(abs(k)>.5?1:.7)*(k<0?-1:1)*sign0(k),curl);
        fy=mix(fy,ry+sin(a*.6+.5)*l*.86,curl);
      }
      if(drop&&i>1&&!fall){fx=mix(fx,rx+36,.8);fy=mix(fy,(far?20:-9),.8)}
      if(fall){
        const fold=ease((fall.u-.08-i*.079)/.68);
        fx=mix(fx,k*(far?21:26)+4*fall.trail,fold);
        fy=mix(fy,14+6*i+12*fall.bounce,fold);
      }
      const [kx,ky]=knee(rx,ry,fx,fy,31,42,k<0?1:-1);
      const a=atan2(ky-ry,kx-rx),b=atan2(fy-ky,fx-kx);
      put(c,far&&parts.femurFar||parts.femur,rx,ry,a,.94,far?.8:.95);put(c,far&&parts.tibiaFar||parts.tibia,kx,ky,b-(parts.femurFar?0:.12),.93,(k<0?-1:1)*(far?.8:.95));
    };
    for(let i=0;i<4;i++)leg(i,true);
    c.save();c.translate(r.jolt*r.dir*5,by);c.rotate(r.jolt*.2*r.dir);
    // Torch arm unfolds under the lenses.
    const heat=wind&&e.move==='shot'?u:spit?1:0;
    const pivot=pivots.get(e)||resting,scan=pivot.arc;
    const align=spit?1:wind?ease((heat-.35)/.63):A==='recover'&&e.move==='shot'?1-ease(u*3):0;
    // The feet stay on their beam, but the boiler swivels independently.
    // Its three amber lenses lead the torch as it crosses under the belly.
    const pitch=m.to('optic',back||dead?PI:drop||hang?2.21:1.34-.27*heat,17);
    const aim=fall?mix(pitch,PI+.31*r.dir,fall.head)-.34*fall.trail*r.dir:mix(pitch,2.302,scan);
    const dx=r.jolt*r.dir*5,dy=by;
    c.rotate(-rig-r.jolt*.2*r.dir);
    c.save();c.rotate(aim);put(c,parts.weaverBody);c.restore();
    const ox=cos(rig)*dx-sin(rig)*dy,oy=sin(rig)*dx+cos(rig)*dy;
    const tx=mix(37,26-ox,align)*(1-scan),ty=mix(20+8*scan,H*.10-oy,align);
    const ta=mix(mix(.59+.06*sin(t*7),.06,align),PI*.5,scan);
    const x=tx-25*cos(ta),y=ty-25*sin(ta);
    if(!dead&&!back)put(c,parts.torch,x,y,ta,1);
    if(!back&&!dead&&(heat||hash(Math.floor(t*3)+e.seed)>.72)){
      const f=(heat||.35)*(.8+.4*hash(Math.floor(t*50)));
      glow(c,tx,ty,8+22*f,'#6fdcff',.95);line(c,tx,ty,tx+cos(ta)*15*f,ty+sin(ta)*15*f,'#f2ffff',2.4);
      for(let i=0;i<4;i++){const a=ta+(hash(i+Math.floor(t*40))-.5)*2.4,l=9+15*f*hash(i*7+Math.floor(t*40));line(c,tx+cos(a)*4,ty+sin(a)*4,tx+cos(a)*l,ty+sin(a)*l,'#ffd38a',1.1)}
    }
    const eye=dead?1-dead:back?.3+.3*sin(t*21):.5+.5*(wind?u:0);
    c.save();c.rotate(aim);
    const [X,Y]=parts.weaverBody.eye||[25,-6];
    if(parts.weaverBody.eye)beacon(c,X,Y,'#ff8a1e',wind?u:0,dead?1-dead:back?.45:1);
    else glow(c,X,Y,9+7*(wind?u:0),'#ff8a1e',eye);
    if(parts.weaverBody.port)glow(c,...parts.weaverBody.port,17,'#25e6f2',(dead?1-dead:1)*(.3+.1*sin(t*5)));
    else glow(c,-17,-2,17,'#ff7a26',(dead?1-dead:1)*(.35+.12*sin(t*5)));
    c.restore();c.restore();
    for(let i=0;i<4;i++)leg(i,false);
    c.restore();
    if(back&&!r.dead)stars(c,e,t,-54);
  };
  const sign0=v=>v<0?-1:1;
  bake.winch=()=>{
    parts.winch=sculpt(86,40,-43,-22,(c,K)=>{
      for(const d of [-1,1]){K.shape(`M${d*12} -4L${d*34} -10L${d*35} -5L${d*12} 4Z`,K.ramp(0,-10,0,4,['#7f8db0','#343d62','#14162c']),{skin:'plateB',tex:.5,ink:1.3});K.shape(`M${d*30} -14L${d*38} -14L${d*37} -3L${d*31} -3Z`,K.ramp(d*30,0,d*38,0,['#e0a552','#7a4424']),{tex:.3,ink:1.2,wear:1})}
      K.shape('M-17 -9L17 -9L20 2L10 11L-10 11L-20 2Z',K.ramp(0,-10,0,11,['#7888ae','#2f3960','#12142a']),{skin:'plateB',tex:.6});K.trim('M-17 -9L17 -9M-10 11L10 11',1.5);
      K.piece('disc',0,1,15,15);K.neon('M-15 -3L-10 -3M10 -3L15 -3','#25e6f2',1.1);K.lens(0,12,2.6,'#ff4a34');
    });
  };
  function winch(c,e,t){
    const y=e.anchor-e.y-12+2*sin(t*2.2+e.seed),sway=.05*sin(t*1.7);
    c.save();c.translate(0,y);c.rotate(sway);put(c,parts.winch);
    for(const d of [-1,1]){const w=21*abs(cos(t*46+d));c.globalAlpha=.32;c.fillStyle='#bfe9f5';c.beginPath();c.ellipse(d*34,-16,23,2.6,0,0,TAU);c.fill();c.globalAlpha=1;line(c,d*34-w,-16,d*34+w,-16,'#d5e6f2',1.5)}
    glow(c,0,13,9,'#ff4a34',.45+.35*sin(t*6));c.restore();
    return y+12;
  }
  cues.weaver=(c,e,t)=>{
    if(e.mount==='line'&&e.anchor!=null&&(e.hp>0||e.progress<.5)){
      const y=winch(c,e,t);
      if(e.thread==null&&e.mode!=='back'&&e.hp>0)for(const [w,ink] of [[4.4,'#130d1c'],[2.2,'#d8823c'],[.9,'#fff2c0']])line(c,0,y,0,-e.stats.height*.5,ink,w);
    }
    const th=e.thread,H=e.stats.height,p=window.RainNewFoes.prey;
    if(th!=null&&e.mode!=='back'&&e.hp>0){
      const top=th-e.y,low=-H*.5;
      // Silk with a live copper core. This is the thing to cut.
      const hum=e.mode==='hang'?1.6*sin(t*44):0;
      for(const [w,ink] of [[4.4,'#0a0d20'],[2.2,'#d8823c'],[.9,'#fff2c0']]){c.beginPath();c.moveTo(0,top);c.quadraticCurveTo(hum*2,(top+low)/2,0,low);c.lineWidth=w;c.strokeStyle=ink;c.stroke()}
    }
    if(e.action!=='windup')return;
    const u=e.progress;
    if(e.move==='drop'&&e.dropY<1e8){
      const y=e.dropY+12-e.y;
      c.save();c.globalAlpha*=.6+.4*u;
      window.RainFeel?.beam(c,0,0,0,y,'#ff7a4a',u,t);
      for(const d of [-1,1]){line(c,d*mix(62,30,u),y-10,d*mix(52,22,u),y-1,'#ffd08a',2.6)}
      window.RainFeel?.beamRing(c,0,y,mix(52,26,u),mix(8,4,u),'#ff7a4a',u,t);c.restore();
    }else if(e.move==='shot')for(let i=0;i<3;i++)arcMark(c,e.face*26,-H*.4,e.aimX+(i-1)*74-e.x,e.aimY+8-e.y,40+i*8,u,t,'#7fdcff');
  };

  // 6. Kestane: brass, stripes and hot coals. The grille only looks like a mouth.
  bake.kestane=()=>{
    parts.wheel=sculpt(60,60,-30,-30,(c,K)=>{
      const ring=(q,col,w)=>{c.beginPath();c.arc(0,0,q,0,TAU);c.strokeStyle=col;c.lineWidth=w;c.stroke()};
      ring(24,INK,9.5);ring(24,'#4b2a26',6.6);ring(24,'#9a5a34',4.2);ring(25.6,'#ffcf86',.9);ring(27,'#39405e',1.8);
      for(let i=0;i<8;i++){c.save();c.rotate(i*TAU/8);K.shape('M6 -2.4L22 -1.7L22 1.7L6 2.4Z',K.ramp(0,-2,0,2,['#ff6a4e','#a81f2c','#4e0e1c']),{ink:1.2,tex:.2,wear:1});c.restore();K.rivet(cos(i*TAU/8+.39)*24,sin(i*TAU/8+.39)*24)}
      K.piece('disc',0,0,20,20);
    });
    parts.cart=sculpt(140,116,-70,-108,(c,K)=>{
      // Boiler box.
      K.shape('M-46 -50L42 -50L50 -40L46 -14L-44 -14L-52 -30Z',K.ramp(0,-50,0,-14,['#ffcf8a','#c67a3a','#7a3a26','#33182a']),{tex:.6,wear:18});
      K.trim('M-46 -50L42 -50L50 -40L46 -14L-44 -14L-52 -30Z',2.2);
      K.shape('M-34 -44L30 -44L33 -38L30 -20L-32 -20L-36 -32Z','#1b0c16',{ink:1.2,tex:0,wear:0,rim:'#ffbe78'});
      for(let i=0;i<8;i++){const x=-28+i*8;K.shape(`M${x} -44L${x+3.4} -44L${x+3} -20L${x+.4} -20Z`,K.ramp(x,0,x+3,0,['#e6b06a','#7a4322']),{ink:.8,tex:0,wear:0})}
      K.shape('M-58 -14L54 -14L52 -7L-55 -7Z',K.ramp(0,-14,0,-7,['#a33a34','#5c1828','#28101e']),{skin:'cloth',tex:.5});K.trim('M-58 -14L54 -14',1.4);
      for(let i=0;i<9;i++)K.fill(`M${-50+i*12} -10.6l3 -2.6l3 2.6l-3 2.6Z`,'#f2ba56');
      // Pan of chestnuts, scales and a bag cone.
      K.shape('M-50 -57Q-6 -49 44 -57L42 -50L-46 -50Z',K.ramp(0,-58,0,-50,['#ffb274','#a65230','#4a2020']),{tex:.5,ink:1.5});
      for(let i=0;i<13;i++){const x=-41+i*6.6,y=-58-(i%3)*2.6;K.shape(`M${x-4} ${y+1}Q${x-3} ${y-5} ${x} ${y-6}Q${x+4} ${y-4} ${x+4} ${y+1}Q${x} ${y+3.4} ${x-4} ${y+1}Z`,K.ramp(x-3,y-5,x+3,y+3,['#c9743c','#6b2f1c','#2e1218']),{ink:1,tex:0,wear:0});K.stroke(`M${x-1.6} ${y-2}L${x+1.4} ${y-.6}`,'#ffe1a4',.8)}
      // Posts and canopy.
      for(const x of [-46,38]){K.shape(`M${x} -92L${x+4} -92L${x+4} -52L${x} -52Z`,K.ramp(x,0,x+4,0,['#ffe0a0','#8f5226']),{ink:1.2,tex:.2,wear:0});K.trim(`M${x-1} -72L${x+5} -72`,1.4)}
      const w=116/8;
      for(let i=0;i<8;i++){
        const x=-60+i*w,tone=i%2?['#ffe9b0','#dba953','#8f5a2c']:['#ff5a48','#b81f2c','#5a0f20'];
        K.shape(`M${x+6} -106L${x+w+6-(i>3?3:0)} -106L${x+w} -86Q${x+w/2} -78 ${x} -86Z`,K.ramp(0,-106,0,-80,tone),{skin:'cloth',tex:.45,wear:2,ink:1.3});
      }
      K.trim('M-54 -106L60 -106',2);K.trim('M-60 -86.6L56 -86.6',1.1);
      // Flue.
      K.shape('M26 -108L36 -108L35 -56L27 -56Z',K.ramp(26,0,36,0,['#8692ae','#343c5c','#12142a']),{skin:'plateB',tex:.6,ink:1.4});K.trim('M24.6 -107L37.6 -107M26 -76L36 -76',1.7);
      K.neon('M-20 -91L-14 -91M-8 -91L2 -91','#33e6ee',1.1);
      K.lens(-52,-66,3.8,'#ffb040');K.lens(48,-66,3.8,'#ffb040');K.stroke('M-52 -72L-48 -84M48 -72L46 -84','#e2a44a',1.2);
    });
    parts.shutter=sculpt(74,20,-37,-4,(c,K)=>{
      K.shape('M-34 -2L32 -2L34 4L31 13L-32 13L-36 6Z',K.ramp(0,-2,0,13,['#8f9ab6','#3a4264','#151831']),{skin:'plateB',tex:.6,ink:1.4});K.trim('M-34 -2L32 -2',1.6);
      for(let i=0;i<7;i++)K.shape(`M${-29+i*9} 12L${-23+i*9} 12L${-26+i*9} ${17+i%2*2}Z`,'#fdf4d6',{ink:.9,tex:0,wear:0,shade:.2});
      K.rivet(-28,4,-14,4,0,4,14,4,27,4);
    });
    parts.crab=sculpt(44,16,-5,-8,(c,K)=>{
      K.shape('M-2 -4L16 -5L34 0L36 5L30 4L14 4L-2 4Z',K.ramp(0,-5,0,5,['#ffcf8a','#a85a2c','#421c20']),{tex:.5,ink:1.4,wear:3});K.lens(0,0,3,'#ff7a2a');K.shape('M30 -1L38 4L37 9L30 4Z','#dfe6ee',{ink:1,tex:0,wear:0});
    });
  };
  // The ridge, poles, lamps and pans move on different depth planes.
  // Measurements below refer to the painted cart before atlas downsampling.
  function steerCart(c,p,w){
    if(!p.painted||w<.0001){put(c,p);return}
    const im=p.image,z=.204,px=im.width*z/p.w,py=im.height*z/p.h;
    c.save();c.scale(z,z);c.translate(-319,-652);
    const piece=(l,t,r,b,x,width=r-l,y=t)=>{
      if(width>.05)c.drawImage(im,l*px,t*py,(r-l)*px,(b-t)*py,x,y,width,b-t);
    };
    const post=(x,y)=>{line(c,x,y,x,442,'#170f1c',12);line(c,x,y,x,442,'#855728',8);line(c,x-2,y,x-2,442,'#fed98b',2.4)};
    const edge=mix(36,115,w),right=mix(603,523,w);
    post(mix(96,166,w),135);post(mix(422,472,w),135);
    const leftPole=mix(219,145,w),rightPole=mix(549,493,w);
    post(leftPole,116);post(rightPole,116);
    piece(0,449,640,605,edge-36*(1-.29*w),640*(1-.29*w));
    piece(35,433,605,453,edge,right-edge);
    // Kettle and pan pass behind the brass stove.
    piece(75,352,217,440,mix(75,242,w),142-36*w);
    piece(224,369,411,450,mix(224,206,w));
    const stove=mix(365,239,w);
    piece(365,287,527,369,stove);
    piece(413,369,527,442,stove+48);
    piece(378,369,414,409,stove+13);
    const lamp=mix(255,186,w);
    for(const x of [lamp,mix(528,452,w)]){
      line(c,x,117,x,189,'#29151b',7);
      piece(232,164,281,238,x-24.5);
    }
    // The visible end of the roof opens on its ridge as the long side recedes.
    const left=mix(0,93,w),hinge=mix(230,545,w),end=mix(643,545,w);
    const peak=left+(hinge-left)*.5;
    piece(0,0,116,175,left,peak-left);
    c.save();c.translate(peak+hinge,0);c.scale(-1,1);piece(0,0,116,175,peak,hinge-peak+.4);c.restore();
    if(w<.999){
      c.save();c.beginPath();c.moveTo(peak,-3);c.lineTo(hinge+1,10+71*w);
      c.lineTo(hinge+1,176);c.lineTo(peak,176);c.closePath();c.clip();
      c.globalAlpha*=1-ease((w-.85)/.15);piece(116,0,230,175,peak,hinge-peak);c.restore();
    }
    if(end-hinge>16){
      c.save();c.translate(hinge-1,71*w);c.scale(1,1-.43*w);piece(230,0,643,165,0,end-hinge+1);c.restore();
    }
    if(w<.97)piece(284,165,511,184,hinge+54*(1-w),227*(1-w));
    if(w<.97)piece(551,165,643,184,hinge+321*(1-w),92*(1-w));
    c.restore();
  }
  figures.kestane=(c,e,t)=>{
    const m=springs(e,t),r=react(e,t),u=e.progress||0,A=e.action,still=e.mode==='still';
    if(r.dead){blast(c,e,t);return}
    const wake=still?0:clamp((t-(e.wakeAt??t))/.45),fuse=e.fuse?clamp(1-(e.fuse-t)/(e.fuseSpan||.5)):0;
    const turn=pivots.get(e)||resting,f=turn.shown||e.face,w=turn.arc;
    const roll=e.roll||0,v=(e.vx||0)*f;
    const jump=pulse(wake,0,.4,1)*17+(still?0:abs(sin((e.roll||0)*1.5))*2.6*clamp(abs(v)/200));
    const lean=f*m.to('lean',clamp((e.vx||0)/2600,-.2,.2)+(A==='windup'?-.10*u*e.face:0),10)+f*r.jolt*r.dir*e.face*.16;
    const swell=1+fuse*.07+fuse*.05*sin(t*mix(24,75,fuse));
    c.save();c.translate(0,-jump);
    // The axle steers before the chassis. Wheel spin follows travelled distance.
    const axle=turn.head;
    for(const x of [-18,40]){
      c.save();c.translate(mix(x,Math.sign(x)*24,axle),-24);c.scale(f*(1-.57*axle),1);
      put(c,parts.wheel,0,0,roll+.3,.66);c.restore();
    }
    // Six little legs unfold under the skirt and scrabble for grip.
    if(wake>.02)for(let i=0;i<4;i++){
      const s=t*(6+abs(v)*.05)+i*1.7,x=-42+i*27,a=.95+.45*sin(s);
      put(c,parts.crab,x,-19,mix(.1,a*.72,wake),wake*.62,.7);
    }
    c.save();c.translate(0,-24);c.rotate(lean);c.scale(swell,swell);c.translate(0,14);
    steerCart(c,parts.cart,w);
    const hot=.3+.12*sin(t*3.1)+wake*.35+fuse*.5;
    const P=parts.cart.painted;
    glow(c,P?20*(1-w):-3,P?-44:-32,(P?34:46)+22*fuse,fuse>.5&&sin(t*70)>0?'#ffe08a':'#ff6a22',hot);
    if(!still){
      // Behind the bars two coals open, then the shutter drops into a jaw.
      const w=ease(wake*1.4),bite=clamp(.55+.45*sin(t*(A==='attack'?19:8)));
      c.fillStyle='#ffe9a0';
      for(const x of [2,24]){
        c.save();c.translate(x-(P?13:5),P?-34:-41);c.rotate(x<10?.32:-.22);c.scale(1.15,1.15*w);
        c.fillStyle='#1a0710';c.beginPath();c.ellipse(0,0,9,6.6,0,0,TAU);c.fill();
        c.fillStyle='#ffdf7a';c.beginPath();c.moveTo(-7.5,-4);c.lineTo(7.5,-1);c.quadraticCurveTo(4,5.6,-3,5);c.closePath();c.fill();
        c.fillStyle='#7a1010';c.beginPath();c.arc(2.4,.8,1.9,0,TAU);c.fill();c.restore();
        glow(c,x-(P?13:5),P?-34:-41,11*w,'#ffa42a',.8);
      }
      put(c,parts.shutter,-1,(P?-25:-30)+7*w*bite,.05*bite,P?.86:.92,P?.86:.92);
    }
    c.restore();
    for(const x of [-36,30]){
      c.save();c.translate(mix(x,Math.sign(x)*35,axle),-21);c.scale(f*(1-.53*axle),1);
      put(c,parts.wheel,0,0,roll,.75);c.restore();
    }
    // Chestnut smoke while it waits; a hissing cord once it is lit.
    const n=calm?2:5;
    for(let i=0;i<n;i++){
      const q=(t*(still?.33:.9)+i/n)%1,x=31*(1-w)+f*sin(q*5+i)*7*q-v*.09*q,y=-112-q*(still?58:44);
      glow(c,x,y,5+15*q,still?'#b9bdd8':'#ff9a5a',.30*(1-q)*min(1,q*6));
    }
    if(fuse){
      const x=mix(-58,-34,fuse)*(1-w),y=-112+4*sin(t*9);
      cord(c,'#d8b27a',2,-34*(1-w),-106,-50*(1-w),-124,x-6,y);
      glow(c,x-6,y,12+9*sin(t*60),'#ffd050',1);
      for(let i=0;i<6;i++){const a=hash(i+Math.floor(t*45))*TAU,l=6+15*hash(i*3+Math.floor(t*45));line(c,x-6+cos(a)*3,y+sin(a)*3,x-6+cos(a)*l,y+sin(a)*l,'#fff0a8',1.2)}
    }
    c.restore();
  };
  // Billow of fire or soot: lumps lit from the upper left, no bright core.
  const puffs=new Map();
  function puff(c,x,y,rad,color,alpha,seed=0){
    if(alpha<=.01||rad<1)return;
    const key=color+(seed%3);let im=puffs.get(key);
    if(!im){
      let g;[im,g]=board(128,128);
      for(let i=0;i<26;i++){
        const a=hash(i*3+seed%3*50)*TAU,l=34*sqrt(hash(i*7+seed%3*31)),q=13+13*hash(i+9),X=64+cos(a)*l,Y=64+sin(a)*l;
        const f=g.createRadialGradient(X-q*.35,Y-q*.45,q*.1,X,Y,q);
        f.addColorStop(0,color+'d8');f.addColorStop(.55,color+'88');f.addColorStop(1,color+'00');g.fillStyle=f;g.fillRect(X-q,Y-q,2*q,2*q);
      }
      g.globalCompositeOperation='source-atop';const f=g.createLinearGradient(30,20,90,112);
      f.addColorStop(0,'#ffe0a066');f.addColorStop(.45,'#00000000');f.addColorStop(1,'#0d0a24b0');g.fillStyle=f;g.fillRect(0,0,128,128);
      puffs.set(key,im);
    }
    const a=c.globalAlpha;c.globalAlpha=a*clamp(alpha);c.drawImage(im,x-rad,y-rad,2*rad,2*rad);c.globalAlpha=a;
  }
  // A jammed wheel stops the stove. The blast takes its striped roof off
  // the uprights; the two wheels roll free in opposite directions.
  function brokenCart(c,e,t){
    const cart=parts.cart,roof=cart.painted?-95:-80,dir=(e.hitDir||e.face)*e.face;
    const give=ease(t/.27),tap=pulse(t,.245,.313,.426);
    const roofTime=clamp((t-.027)/.566);
    const roofHop=pulse(t,.593,.644,.728);
    c.save();
    c.globalAlpha*=1-ease((t-.653)/.391);
    // The reinforced boiler is the first piece back on the ground.
    c.save();c.translate(dir*12*give,-10+10*give-18*sin(PI*give)-6*tap);
    c.rotate(dir*(.19*sin(PI*give)-.056*give+.1*tap));
    c.beginPath();c.rect(-80,roof+give*29,160,125);c.clip();put(c,cart);c.restore();
    for(const side of [-1,1]){
      const u=clamp(t/(side===dir?.45:.334));
      const settle=side*(54*u+17*ease((t-.392)/.29));
      const hop=pulse(t,side===dir?.45:.334,side===dir?.513:.398,side===dir?.61:.492);
      put(c,parts.wheel,(side>0?40:-18)+settle,-18.2-5.3*(1-u)-76*u*(1-u)-6*hop,(e.roll||0)+settle/18,.66);
    }
    // The canopy has no rigid connection to the kettle after ignition.
    const middle=roof-(cart.painted?18:13);
    c.save();c.translate(-dir*42*roofTime,mix(middle-10,-19.5,roofTime*roofTime)-125*roofTime*(1-roofTime)-7*roofHop);
    c.rotate(-dir*(.442*sin(PI*roofTime)+.143*roofTime-.088*roofHop));c.translate(0,-middle);
    c.beginPath();c.rect(-82,-165,164,165+roof);c.clip();put(c,cart);c.restore();
    c.restore();
  }
  // Coals, copper and chestnuts: one hard flash, then things that fall.
  function blast(c,e,t){
    const q=e.actionTime||(e.progress||0)*(e.duration||1.25),u=clamp(q/.78);
    brokenCart(c,e,q);
    c.save();c.translate(0,-52);
    const opacity=c.globalAlpha;
    const flash=1-ease(q/.13);
    if(flash>0){glow(c,0,0,177*(.55+.45*ease(q/.05)),'#ffb347',flash)}
    const R=150*(1-(1-clamp(q/.30))**3);
    for(let i=0;i<6;i++){
      const a=i*2.399,l=R*(.30+.55*hash(i*5+e.seed)),k=clamp(u*1.5-hash(i)*.25),s=(24+24*hash(i*9))*(1+k*.5);
      const x=cos(a)*l,y=sin(a)*l*.72-46*u*u;
      // Soot rolls in under the dying flame of the same billow.
      puff(c,x,y,s*1.5,'#3a2540',ease(k*2.4)*(1-k)*1.5,i);puff(c,x,y,s*1.25,'#c23a1c',ease(1.25-k*1.7)*.95,i+1);puff(c,x,y,s*.9,'#ffb040',1-k*2.6,i+2);
    }
    c.globalAlpha=opacity*clamp(1-q/.34);
    if(c.globalAlpha>0){c.beginPath();c.ellipse(0,0,R,R*.78,0,0,TAU);c.lineWidth=9*(1-q/.34)+1;c.strokeStyle='#ffe3a0';c.stroke();c.lineWidth=2;c.strokeStyle='#ff6a2a';c.stroke()}
    c.globalAlpha=opacity*(1-ease((u-.64)/.36));
    for(let i=3;i<11;i++){
      const a=-PI*hash(i*3+1),v=170+330*hash(i*7+2),x=cos(a)*v*q,y=min(50,sin(a)*v*1.25*q+620*q*q),spin=t*9*(hash(i)-.5)*2;
      c.save();c.translate(x,y);c.rotate(y<50?spin:i);
      if(i<5)put(c,parts.crab,0,0,0,.74);
      else if(i<6)put(c,parts.shutter,0,0,0,.36);
      else{c.fillStyle=INK;c.beginPath();c.ellipse(0,0,5.4,4.6,0,0,TAU);c.fill();c.fillStyle=i%2?'#a4522a':'#ff9a3a';c.beginPath();c.ellipse(0,0,4,3.3,0,0,TAU);c.fill();line(c,-1.6,-1,1.8,.4,'#ffe6b0',.9)}
      c.restore();
      if(!calm&&y<48)line(c,x,y,x-cos(a)*v*.03,y-(sin(a)*v*1.25+1240*q)*.03,'#ffb35a',1.6);
    }
    c.restore();
  }

  // 7. Topac: four tiers of curved steel round a clock heart.
  bake.topac=()=>{
    parts.sabre=sculpt(30,92,-15,-6,(c,K)=>{
      K.shape('M-7 -3L7 -3Q13 34 4 80Q0 84 -2 78Q2 44 -7 -3Z',K.ramp(-8,0,10,0,['#4a0d1c','#a3202c','#c98a5a','#aebbd0','#3f4c70']),{tex:.12,wear:6,ink:1.4});
      K.trim('M-7 -3Q2 44 -2 78',1.5);K.stroke('M5 6Q10 38 3 72','#dff6ff90',.7);K.neon('M0 14L1 40','#25e6f2',.6);K.rivet(0,3);
    });
    {
      // The far half of the skirt, in shade.
      const im=parts.sabre.image,[dark,d]=board(im.width,im.height);
      d.drawImage(im,0,0);d.globalCompositeOperation='source-atop';d.fillStyle='#0c0b20a0';d.fillRect(0,0,im.width,im.height);parts.sabreDark=dark;
    }
    parts.topacBust=sculpt(80,112,-40,-108,(c,K)=>{
      K.shape('M-19 -58Q0 -66 19 -58L22 -34Q14 -12 9 -2L-9 -2Q-14 -12 -22 -34Z',K.ramp(-20,-60,18,-4,['#5a78c8','#24407f','#121a40','#0b0c22']),{skin:'plateB',tex:.6});
      K.trim('M-19 -58Q0 -66 19 -58',2);K.trim('M-22 -34Q0 -26 22 -34',1.6);K.trim('M-12 -10Q0 -5 12 -10',1.6);
      K.piece('disc',0,-43,25,25);
      for(const s of [-1,1]){K.stroke(`M${s*12} -29Q${s*4} -22 ${s*9} -14Q${s*14} -20 ${s*12} -29`,'#ffd98a',1);K.lens(s*21,-55,5,'#ff9a2c')}
      // Porcelain face under a tall fluted helm.
      K.shape('M-11 -84Q0 -88 11 -84Q13 -70 7 -63Q0 -57 -7 -63Q-13 -70 -11 -84Z',K.ramp(-10,-86,10,-60,['#fffdf0','#efdcc0','#a77f72']),{tex:.15,wear:3});
      K.stroke('M0 -76L-1.6 -69L1.4 -68.6','#a4705f',.9);K.stroke('M-3.6 -64.6Q0 -63 3.6 -64.6','#b3202c',1.6);K.stroke('M8 -82L5 -75L9 -70','#7a4a48',.7);
      K.fill('M-9 -77L-2.4 -75L-3 -73L-8.4 -74Z','#0c1030');K.fill('M9 -77L2.4 -75L3 -73L8.4 -74Z','#0c1030');K.neon('M-7.6 -75.4L-3.8 -74.2M7.6 -75.4L3.8 -74.2','#25e6f2',.9);
      K.shape('M-14 -83L-9 -101L0 -108L9 -101L14 -83Q0 -89 -14 -83Z',K.ramp(-12,-106,12,-84,['#ffefb0','#d58f3a','#7c3b20','#2f1520']),{tex:.55});
      K.stroke('M-7 -86L-4 -102M0 -87L0 -106M7 -86L4 -102','#5a2418',1.2);K.trim('M-14 -83Q0 -89 14 -83',2);K.lens(0,-94,2.8,'#ff5a2a');
    });
    parts.spindle=sculpt(26,26,-13,-4,(c,K)=>{
      K.shape('M-9 -3L9 -3L6 8L1 20L-1 20L-6 8Z',K.ramp(-8,0,8,0,['#ffe9b0','#b0702f','#3a1a1c']),{tex:.4,ink:1.5});K.trim('M-8 1L8 1M-5 8L5 8',1.4);
    });
  };
  // Swing the key behind the neck. The porcelain mask turns first;
  // the two pauldrons close round a single, moving clock.
  function turnClock(c,p,head,chest){
    if(!p.painted||max(head,chest)<.0001){put(c,p);return}
    const z=.21,im=p.image,k=im.width*z/p.w,h=im.height*z/p.h;
    c.save();c.scale(z,z);c.translate(-187,-436);
    c.save();c.translate(85+104*chest,236);c.rotate(.23*chest);
    c.scale(1-.7*chest,1);c.drawImage(im,0,91*h,95*k,144*h,-85,-145,95,144);c.restore();
    // The far pauldron swings into view behind the ribcage. Both shoulders
    // retain their complete outer contour at every angle.
    const plate=(l,t,r,b,x,y=t,width=r-l)=>c.drawImage(im,l*k,t*h,(r-l)*k,(b-t)*h,x,y,width,b-t);
    if(chest>.001){
      c.save();c.translate(184+3*chest,0);c.scale(-mix(.43,1,chest),1);
      plate(0,226,184,452,-184);c.restore();
    }
    plate(0,226,184,452,3*chest);
    c.save();c.beginPath();c.rect(183+3*chest,226,180,226);c.clip();
    plate(183,226,337,452,183-63*chest);
    c.restore();
    // One helmet point and one mask. The narrow cheek gives way to its
    // front projection from the temple inwards.
    const axis=203-16*head;
    plate(102,0,203,227,axis-101);
    c.save();c.translate(axis-.45,0);c.scale(-mix(.57,1,head),1);
    plate(102,0,203,227,-101);c.restore();
    if(head<.999){
      c.save();c.beginPath();c.rect(axis,0,62*(1-head),227);c.clip();
      plate(203,0,265,227,axis);c.restore();
    }
    // The escapement rides over the breastplate rather than doubling in the turn.
    if(chest>0){
      const x=247-60*chest;
      c.save();c.translate(x,349);c.beginPath();c.ellipse(0,0,51,53,0,0,TAU);c.clip();
      c.drawImage(im,195*k,295*h,104*k,108*h,-52,-54,104,108);c.restore();
    }
    c.restore();
  }
  figures.topac=(c,e,t)=>{
    const m=springs(e,t),r=react(e,t),u=e.progress||0,A=e.action,whirl=A==='attack';
    const end=r.fall,until=end?clamp(end.t/.65):0;
    const spin=(e.spin||0)+(end?((e.rate||9)*.325)*until*(2-until):0);
    const rate=clamp((e.rate||0)/27)*(1-until),dizzy=A==='stunned'||A==='recover';
    const open=m.to('open',r.dead?.1:whirl?1:A==='windup'?mix(.18,1.05,ease(u)):A==='stunned'?.32:.2,whirl?20:9);
    const rise=m.to('rise',whirl?9:A==='windup'?13*ease(u):0,10);
    // A spinning top precesses: the slower, the wider the lean.
    const wob=(dizzy?.17+.16*(A==='stunned'?1-u*.6:u):.045)*(1-rate*.8);
    const turn=pivots.get(e)||resting,f=turn.shown||e.face;
    // Precession, sabres and hoops live in street space. A course correction
    // must not reverse the accumulated spin of the rotor.
    const lean=wob*sin(t*(dizzy?6.4:2.2)+e.seed)+m.to('lean',clamp((e.vx||0)/1500,-.24,.24),7)+r.jolt*r.dir*e.face*.2;
    const fall=end?end.roll:r.dead?ease(u/.42):0;
    c.save();c.scale(f,1);
    if(end){
      // A top loses speed in its own bearings. The skirt keeps turning
      // after the spindle strikes, then the last two blades tuck in.
      const d=r.dir*f;
      c.translate(d*(fall*28+4*end.snap),-68+46*end.drop-4*end.bounce);
      c.rotate(lean*(1-fall)+d*(1.523*fall-.169*end.bounce+.076*end.trail));
      c.translate(0,68-rise);
    }else{
      if(parts.bell)c.translate(0,-15*fall);c.rotate(lean+fall*1.42*(r.dir||-1)*f);c.translate(0,-rise);
      if(fall)c.translate(0,-6*pulse(u,.3,.44,.58));
    }
    const waist=-68;
    put(c,parts.spindle,0,-21,0,1);
    // Blades by depth: the far half is dark and drawn first.
    const n=14,blade=back=>{
      for(let k=0;k<2;k++)for(let i=0;i<n;i++){
        const a=i*TAU/n+k*.22+spin*(k?-.72:1),z=cos(a),x=sin(a);
        if(z<0!==back)continue;
        const R=k?.74:1,flare=(mix(.20,1.02,open)+(end?.424*end.hang-.159*end.hand:0))*R;
        c.save();c.translate(x*(k?11:14),waist+(k?-3:3)+z*2.4);
        c.rotate(-x*flare);c.scale(mix(.35,1,abs(z))*(k?.82:1),(k?.52:.68)*mix(1,.92,open));
        c.drawImage(back?parts.sabreDark:parts.sabre.image,parts.sabre.x,parts.sabre.y,parts.sabre.w,parts.sabre.h);c.restore();
      }
    };
    blade(true);
    if(parts.bell)blade(false);
    if(parts.bell){
      // The painted bell covers the hinges; loose sabres turn below its hem.
      c.save();c.translate(0,waist-5);c.scale(mix(.86,1.5,open)*(1+.03*sin(spin*7)*rate),mix(1.02,.84,open));put(c,parts.bell);c.restore();
    }
    c.save();c.translate(0,waist+2);
    // The bust turns against the skirt, always finding the runner.
    const look=whirl?cos(spin*.5):1;c.scale(whirl?mix(.72,1,abs(look)):1,1);
    c.scale(f,1);c.translate(0,2);c.rotate(-lean*.5*f);
    if(end)c.rotate(r.dir*(-.36*end.hang+.156*end.bounce-.063*end.trail));
    const T=parts.topacBust;
    turnClock(c,T,turn.head,turn.chest);
    c.translate(-(T.heart?.[0]||0)*turn.chest,0);
    glow(c,T.heart?.[0]??0,T.heart?.[1]??-43,13+15*(A==='windup'?u:rate),'#ff8a2a',r.dead?1-fall:.35+.5*rate);
    if(T.heart)beacon(c,...T.heart,'#ff8a2a',A==='windup'?u:whirl?.8:0,r.dead?1-fall:1);
    c.translate((T.heart?.[0]||0)*turn.chest-(T.eye?.[0]||0)*turn.head,0);
    glow(c,T.eye?.[0]??5,T.eye?.[1]??-75,7+6*(A==='windup'?u:0),'#25e6f2',r.dead?1-fall:dizzy?.25+.25*sin(t*19):.7);
    c.restore();
    if(!parts.bell)blade(false);
    if(rate>.3&&!r.dead){
      // At speed the edges close into bright hoops.
      c.save();c.translate(0,waist+36*mix(1.1,.74,open));c.lineCap='round';
      for(let i=0;i<5;i++){
        const a=spin*.6+i*1.3,w=mix(30,78,open)*(.72+.09*i)*(.9+.1*rate),y=-24+i*11;
        c.globalAlpha=(rate-.3)*(.75-.09*i);
        c.beginPath();c.ellipse(0,y,w,w*.17,0,a,a+2.1);c.lineWidth=4.6-i*.5;c.strokeStyle=i%2?'#ff5a48':'#ffd9a0';c.stroke();c.lineWidth=1.4;c.strokeStyle='#fffbe8';c.stroke();
        c.beginPath();c.ellipse(0,y,w,w*.17,0,a+PI,a+PI+1.2);c.lineWidth=2;c.strokeStyle='#9fe9f5';c.stroke();
      }
      c.restore();
      if(!calm)for(let i=0;i<7;i++){const q=(t*3.1+i*.143)%1,d=i%2?1:-1;c.globalAlpha=(1-q)*rate;line(c,d*(8+q*62),rise-2-22*q*(1-q)*(1+i%3),d*(2+q*58),rise-1-18*q*(1-q),'#ffd06a',1.6)}
      c.globalAlpha=1;
    }
    c.restore();
    if(A==='stunned')stars(c,e,t,-158);
  };

  // 8. Chainmaw: vertebrae of ship's chain, a mouth made of two anchors.
  bake.chainmaw=()=>{
    parts.vert=sculpt(74,40,-37,-20,(c,K)=>{
      K.shape('M-30 -4L-17 -15L16 -15L30 -4L25 10L12 15L-13 15L-26 10Z',K.ramp(-28,0,28,0,['#1a2342','#5f7ba0','#33456e','#121730']),{skin:'plateB',tex:.6,wear:9});
      for(const d of [-1,1])K.shape(`M${d*26} -9L${d*36} -15L${d*33} 1L${d*27} 6Z`,K.ramp(d*26,-12,d*36,4,['#e2a552','#7d4422','#2d1520']),{tex:.4,ink:1.3,wear:2});
      K.piece('disc',0,0,24,24);K.trim('M-19 -13L18 -13M-16 13L15 13',1.4);
      K.neon('M-23 0L-15 0M15 0L23 0','#25e6f2',1.1);K.rivet(-20,-7,20,-7,-18,8,18,8);
    });
    parts.link=sculpt(26,30,-13,-15,(c,K)=>{
      for(const [w,ink] of [[9,INK],[6.6,'#46536f'],[2.2,'#93a6bd']])K.stroke('M0 -10Q8 -10 8 0Q8 10 0 10Q-8 10 -8 0Q-8 -10 0 -10Z',ink,w);
      K.stroke('M-7 5Q-4 10 1 10','#a55a2a',2);
    });
    const jaw=(c,K)=>{
      K.shape('M-20 -17Q-4 -33 22 -29Q50 -25 67 -4L73 5L61 3Q42 -5 18 -3L-14 0Z',K.ramp(0,-32,0,4,['#8ba0bd','#40557f','#1d2748','#0e1228']),{skin:'plateB',tex:.6,wear:16});
      K.piece('plateB',12,-15,38,17,.1,'#4f6890',.7);
      K.trim('M-18 -16Q-3 -31 22 -27.5Q48 -23 66 -3',2.1);
      for(let i=0;i<7;i++){const x=4+i*9,y=-3+i*i*.13;K.shape(`M${x-3.6} ${y-2}L${x+3.8} ${y-1}L${x+1.5} ${y+10-i%2*3}Z`,K.ramp(x,y,x+2,y+10,['#e9dcc0','#a58f7c','#4a3a48']),{ink:1,tex:0,wear:0,light:.3})}
    };
    parts.mawTop=sculpt(112,64,-32,-46,(c,K)=>{
      for(let i=0;i<5;i++)K.shape(`M${-16+i*12} -22L${-24+i*12} ${-41+i*2}L${-6+i*12} -27Z`,K.ramp(0,-42,0,-22,['#ff6a3c','#8f1f2e','#2f1022']),{ink:1.2,tex:.3,wear:2});
      jaw(c,K);K.lens(22,-17,6.4,'#ff5a1e');K.stroke('M12 -25L33 -20',INK,3.4);K.stroke('M12 -25.6L33 -20.6','#d39448',1.3);
      K.neon('M36 -16L56 -7','#25e6f2',1.1);K.rivet(-8,-10,2,-7,44,-14);
    });
    parts.mawLow=sculpt(96,46,-28,-14,(c,K)=>{
      K.shape('M-18 -3L16 -2Q40 -2 60 -9Q56 9 32 16Q8 21 -14 13Z',K.ramp(0,-4,0,18,['#4d638c','#26325a','#0f1329']),{skin:'plateB',tex:.6,wear:10});
      for(let i=0;i<6;i++){const x=8+i*9;K.shape(`M${x-3.4} -1L${x+3.6} -2L${x} ${-10+i%2*3}Z`,K.ramp(x,-10,x,-1,['#e9dcc0','#a58f7c','#4a3a48']),{ink:1,tex:0,wear:0,light:.3})}
      K.trim('M-14 12Q8 19 32 14.5Q52 8 58 -4',1.7);K.piece('disc',-8,4,17,17);
    });
  };
  // Spine points from the head down to its hole.
  function spine(c,x0,y0,x1,y1,bow,t,n,fall){
    for(let i=n;i>0;i--){
      const u=i/n,v=u-.03;
      const x=mix(x0,x1,u)+bow*4*u*(1-u)+sin(t*3.2-u*5)*5*u*(1-u)*4*.5;
      const X=mix(x0,x1,v)+bow*4*v*(1-v);
      let y=mix(y0,y1,u),Y=mix(y0,y1,v);
      if(fall){
        const crush=q=>sin(PI*q)*(38*fall.hang+8*fall.roll+11*pulse(fall.since,q*.13,.07+q*.13,.16+q*.13));
        y-=crush(u);Y-=crush(v);
      }
      const a=atan2(y-Y,x-X)-PI/2;
      if(i%2)put(c,parts.link,x,y,a,1.05);
      else{put(c,parts.vert,x,y,a,mix(.86,1.12,u),1);if(parts.vert.painted)glow(c,x,y,15,'#ff7a22',.75*(fall?.dim??1))}
    }
  }
  figures.chainmaw=(c,e,t)=>{
    const m=springs(e,t),r=react(e,t),u=e.progress||0,A=e.action,H=e.stats.height,pool=!!e.pool;
    const out=pool?1:clamp(e.out||0);
    // Submerged links have no visible previous profile.
    if(!pool&&out<.02){pivots.delete(e);return}
    const pivot=pivots.get(e)||resting;
    const turn=pool||out<.98||A==='attack'?0:pivot.arc;
    if(pool||out<.98){
      if(pivot.shown&&pivot.shown!==e.face)c.scale(-1,1);
      pivots.delete(e);
    }
    const lunge=e.move==='lunge',wind=A==='windup'&&lunge,bite=A==='attack'&&lunge,burst=A==='attack'&&!lunge;
    const fall=r.fall,dead=fall?fall.drop:r.dead?ease(u/.5):0,sag=dead||(A==='stunned'?.6:0);
    const rawX=m.to('hx',wind?-52*ease(u):bite?mix(-52,142,ease(u/.23))*(1-.35*ease((u-.62)/.38)):sag?62*sag:pool?0:14*sin(t*1.7),bite?30:12)+r.jolt*r.dir*13;
    const top=m.to('hy',wind?-H-12*u:bite?-62:-H*(1-.62*sag)+7*sin(t*2.3),bite?26:12);
    let hy=pool?-H+24:mix(74,top,out)+turn*13;
    const pitch=m.to('ha',burst||pool?(e.vy>120?.95:-1.25):wind?-.5:bite?.16:sag?.75*sag:.10+.12*sin(t*2),16)+r.jolt*r.dir*-.3;
    let open=m.to('jaw',burst||pool?(u<.4||pool?.95:.1):wind?.3+.62*u+.05*sin(t*40):bite?(u<.3?1.05:.02):A==='stunned'?.5+.1*sin(t*6):dead?.35:.18+.1*sin(t*2.6),24);
    c.save();
    // The head rises between the two profiles. The throat sits on the
    // centre line while each link follows the nape into the new bearing.
    let a=mix(pitch,-PI/2+open*.24,turn);
    let hx=mix(rawX,0,turn);
    if(fall){
      hx=mix(hx,(pool?56:85)*r.dir,fall.buckle);
      hy=mix(hy,pool?59:-32,fall.roll)-fall.bounce*7;
      a=mix(a,pool?.78:-.06,fall.roll)+.22*r.dir*fall.snap+.13*fall.trail;
      open=mix(open,.02,fall.head)+.22*fall.hang;
    }
    // The hole keeps what has not come up yet.
    c.beginPath();c.rect(-320,-360,640,360+(pool?min(86,(e.pool.y??700)-e.y):2));c.clip();
    const bow=wind?-46:bite?-34:fall?-20*(1-sag)+6*r.dir*sag:-20*(1-sag)+30*sag;
    spine(c,hx-16*cos(a)*(1-turn),hy+6+turn*10,0,pool?96:16-25*dead,bow*(1-turn),t,pool?9:8,fall);
    c.save();c.translate(hx,hy);c.rotate(a);
    const hot=dead?1-dead:.55+.45*(wind?u:bite||burst||pool?1:0);
    if(parts.mawTop.painted){
      // The painted mouth hangs open: closing swings the lower jaw up.
      const M=parts.mawTop;c.save();c.rotate(-open*.24);
      // At the apex both rows of teeth frame the same open throat. Roll
      // the far cheek around the hinge; the near cheek stays full size.
      const face=ease((turn-.35)/.62);
      const upper=()=>{
        put(c,M);
        if(!face)glow(c,...M.throat,15+16*open,'#25e6f2',hot*(.2+open*.6));
        beacon(c,...M.eye,'#ff8a2a',wind?u:bite||burst||pool?.7:0,1-dead)
      };
      if(face<1){
        c.save();c.translate(31.3,5.6);c.rotate(-.40+open*.58+face*.36);
        c.scale(1,1-face);
        put(c,parts.mawLow);c.restore()
      }
      c.save();
      if(face){c.beginPath();c.rect(-96,-110,205,110+72*(1-face));c.clip()}
      upper();c.restore();
      if(face){
        c.save();c.beginPath();c.rect(-96,0,205,75);c.clip();c.translate(0,-50*(1-face));c.scale(1,-1);upper();c.restore();
      }
      if(face)glow(c,...M.throat,15+16*open,'#25e6f2',hot*(.2+open*.6));c.restore();
    }else{
    c.save();c.rotate(open*.62);put(c,parts.mawLow,-4,6);c.restore();
    glow(c,10,1,17+20*open,'#ff6a22',hot*(.3+open*.7));
    c.save();c.rotate(-open*.46);put(c,parts.mawTop,-4,0);glow(c,18,-17,9+8*hot,'#ff5a1e',hot);c.restore();
    }
    c.restore();
    if(!calm&&!dead)for(let i=0;i<7;i++){const q=(t*1.3+i/7)%1;c.globalAlpha=.55*(1-q);line(c,hx-12+i*7,hy+18+q*q*90,hx-12+i*7,hy+24+q*q*96,'#8fd9ee',1.2)}
    c.globalAlpha=1;c.restore();
    if(A==='stunned')stars(c,e,t,hy-46);
  };
  cues.chainmaw=(c,e,t)=>{
    const wind=e.action==='windup',u=e.progress||0;
    if(e.pool){
      const y=(e.pool.y??700)-e.y;
      if(e.mode==='pool'){
        const k=wind?ease(u):.25;c.globalAlpha*=.35+.6*k;
        for(let i=0;i<3;i++){const q=(t*(wind?2.2:.7)+i/3)%1;c.beginPath();c.ellipse(0,y-1,12+58*q,(12+58*q)*.15,0,0,TAU);c.lineWidth=2.2*(1-q)+.4;c.strokeStyle=wind?'#ffb066':'#7fd6ea';c.stroke()}
        glow(c,0,y+5,30+26*k,'#ff6a22',.3+.6*k);
      }else{
        // The rest of the chain, from the figure's lower edge to the water.
        c.save();c.beginPath();c.rect(-90,60,180,max(0,y-60));c.clip();if(y>70)spine(c,0,64,0,y+30,0,t,max(2,Math.ceil((y-40)/22)));c.restore();
        c.beginPath();c.ellipse(0,y-1,44,6,0,0,TAU);c.lineWidth=2;c.strokeStyle='#a9ecf7';c.stroke();
      }
      return;
    }
    const out=e.out||0,going=e.mode==='under';
    if(e.hp<=0&&out<.1)return;
    // Boards jump over it: a travelling hump of planks, then a glowing crack.
    const k=wind&&going?ease(u):0,w=going?34+20*k:46;
    c.save();
    glow(c,0,-1,30+34*k,'#ff6a22',.25+.6*k+(going?0:.2));
    c.beginPath();c.ellipse(0,0,w,4+3*k,0,0,TAU);c.fillStyle='#120b18';c.fill();
    c.lineWidth=1.6;c.strokeStyle=k>.55?'#ffd68a':'#c96a34';c.stroke();
    for(let i=0;i<7;i++){
      const f=(i-3)/3,j=going?abs(sin(t*(wind?31:15)+i*1.9))*(2+7*k)*(1-abs(f)*.6):6+2*sin(i*5);
      c.save();c.translate(f*w,-j);c.rotate(f*(.16+.4*(going?k:1))+.08*sin(t*22+i));
      c.fillStyle='#1a1018';c.fillRect(-8,-4,16,6);c.fillStyle=i%2?'#5f3d30':'#4a3030';c.fillRect(-7,-3.4,14,4.6);c.fillStyle='#b98352';c.fillRect(-7,-3.4,14,.9);c.restore();
    }
    if(k)for(const d of [-1,1])line(c,d*mix(78,40,k),-12,d*mix(66,32,k),-3,'#ffd08a',2.6);
    c.restore();
  };

  // 9. Tessera: a painted saint of the cisterns, cut into stones.
const CELL=3.6;
  function mosaic(p,cell=CELL){
    // The painting stays whole underneath: each stone averages a little of
    // it, catches the lamp on one edge and sits in dark grout. No pixel is
    // read back, file:// would refuse that.
    const nx=Math.ceil(p.w/cell),ny=Math.ceil(p.h/cell),[tiny,a]=board(nx,ny),[out,c]=board(p.w*S,p.h*S),q=cell*S;
    a.imageSmoothingQuality='high';a.drawImage(p.image,0,0,nx,ny);
    c.drawImage(p.image,0,0);c.globalCompositeOperation='source-atop';
    c.imageSmoothingEnabled=false;c.globalAlpha=.34;c.drawImage(tiny,0,0,nx*q,ny*q);c.imageSmoothingEnabled=true;
    c.lineCap='butt';
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const n=i*31+j*77,x=i*q,y=j*q,v=hash(n),w=(hash(n+7)-.5)*2.4;
      c.globalAlpha=.05+.17*hash(n+5);c.fillStyle=v<.5?'#0c0a24':v<.86?'#ffd894':'#3fc6d4';c.fillRect(x,y,q,q);
      c.globalAlpha=.26;c.strokeStyle='#ffe9b8';c.lineWidth=.8;c.beginPath();c.moveTo(x+1.5,y+q-2.5);c.lineTo(x+1.8,y+1.6);c.lineTo(x+q-2.5,y+1.6);c.stroke();
      c.globalAlpha=.44;c.strokeStyle='#150e1e';c.lineWidth=.95;c.beginPath();c.moveTo(x+w,y+q+w*.4);c.lineTo(x+q+w*.5,y+q-w*.6);c.lineTo(x+q-w*.4,y+w);c.stroke();
      if(v>.985){c.globalAlpha=.85;c.fillStyle='#140c1c';c.fillRect(x+1,y+1,q-1,q-1)}
    }
    return {...p,image:out};
  }
  bake.tessera=()=>{
    parts.saint=mosaic(sculpt(100,178,-50,-176,(c,K)=>{
      // Robe to the floor, in folds; painted cuirass and face above it.
      K.shape('M-20 -92Q-31 -44 -37 -3Q0 4 36 -3Q30 -46 20 -92Z',K.ramp(-34,-60,34,-20,['#101a44','#2f56a0','#1b2f6b','#7c1c30','#2a0f26']),{skin:'cloth',tex:.35,wear:0});
      for(let i=0;i<7;i++)K.stroke(`M${-14+i*5} -88Q${-20+i*7} -44 ${-30+i*10} -4`,i%2?'#0b1030':'#e0aa52',i%2?3:1.4);
      K.shape('M-7 -90L8 -90L12 -2L-11 -2Z',K.ramp(0,-90,0,0,['#f0c264','#a8662c','#5a2a20']),{tex:.3,wear:0});
      for(let i=0;i<6;i++)K.fill(`M0 ${-84+i*14}l6 6l-6 6l-6 -6Z`,i%2?'#23b8c8':'#b4242f');
      K.trim('M-37 -5Q0 2 36 -5',4);
            c.save();c.translate(0,-78);bust(c,'guardT',94,'#2f6cc4',.7,.35,2,.36);c.restore();
      K.shape('M-29 -140Q-38 -112 -30 -84L-20 -88Q-25 -114 -18 -138Z',K.ramp(-34,-130,-20,-84,['#e04a40','#8d1c2c','#3a0f20']),{skin:'cloth',tex:.35,ink:1.3,wear:0});K.trim('M-29 -140Q-38 -112 -30 -84',2);
      K.shape('M-23 -86Q2 -78 25 -86L25 -76Q2 -68 -23 -76Z',K.ramp(0,-86,0,-70,['#ffdc8c','#b87430','#4f2520']),{tex:.3,ink:1.2,wear:2});K.lens(2,-77,4,'#25e6f2');
      // Domed crown with hanging pearls over the painted head.
      K.shape('M-17 -157Q-19 -174 2 -177Q23 -174 22 -157Q3 -163 -17 -157Z',K.ramp(-14,-176,18,-157,['#ffe7a0','#cf8f36','#6f341f']),{tex:.4,ink:1.4});
      K.shape('M-20 -160Q3 -167 25 -160L24 -151Q3 -157 -19 -151Z',K.ramp(0,-166,0,-151,['#f2c260','#9a5828','#3f1a20']),{tex:.3,ink:1.3});
      for(const [x,ink] of [[-12,'#25e6f2'],[2,'#ff4a34'],[16,'#25e6f2']])K.lens(x,-158+abs(x-2)*.12,2.6,ink);
      for(const x of [-18,-14,20,24])for(let i=0;i<4;i++){c.fillStyle=INK;c.beginPath();c.arc(x,-149+i*4,1.9,0,TAU);c.fill();c.fillStyle='#ffe9b8';c.beginPath();c.arc(x,-149+i*4,1.2,0,TAU);c.fill()}
      K.trim('M2 -177L2 -166',2);
      K.neon('M-18 -62L-24 -22M18 -62L25 -22','#25e6f2',1.6);
    }));
    parts.halo=mosaic(sculpt(100,100,-50,-50,(c,K)=>{
      const ring=(q,col,w)=>{c.beginPath();c.arc(0,0,q,0,TAU);c.strokeStyle=col;c.lineWidth=w;c.stroke()};
      ring(37,INK,21);ring(37,'#a86a26',18);ring(41,'#f0bf5a',5);ring(32,'#1d6f86',5);ring(46,'#8e2430',3.4);
      for(let i=0;i<16;i++){const a=i*TAU/16;c.fillStyle=i%2?'#ffe2a0':'#b4242f';c.beginPath();c.arc(cos(a)*37,sin(a)*37,2.8,0,TAU);c.fill()}
    }));
    parts.spatha=mosaic(sculpt(132,30,-14,-15,(c,K)=>{
      K.shape('M4 -5L84 -8Q104 -8 116 1Q100 8 82 7L4 5Z',K.ramp(0,-8,0,8,['#ffeec0','#d69a45','#7a3a24','#331422']),{tex:.3});
      K.neon('M10 0L98 0','#25e6f2',1.7);K.trim('M4 -12L4 12',4);K.shape('M-12 -3L4 -3L4 3L-12 3Z','#7c1c30',{ink:1.2,tex:.2});
    }),3.4);
    parts.sleeve=mosaic(sculpt(48,26,-6,-13,(c,K)=>{
      K.shape('M-4 -7Q14 -12 36 -7L40 0L35 8Q14 13 -4 8Z',K.ramp(0,-10,0,10,['#4a78c4','#223a7c','#101638']),{skin:'cloth',tex:.4,wear:0});K.trim('M33 -8L36 8',4);
    }),3.4);
    parts.niche=sculpt(118,206,-59,-202,(c,K)=>{
      // The stele it steps out of: marble arch, gold ground, footed plinth.
      K.shape('M-56 -8L56 -8L58 2L-58 2Z',K.ramp(0,-8,0,2,['#8f8ba8','#4a4668','#252240']),{tex:.6});
      K.shape('M-52 -8L-52 -140Q-52 -198 0 -200Q52 -198 52 -140L52 -8Z',K.ramp(-50,-190,50,-10,['#9c96b0','#5f5a7c','#35325a','#1f1c3a']),{tex:.7,wear:26});
      K.shape('M-38 -10L-38 -138Q-38 -184 0 -185Q38 -184 38 -138L38 -10Z',K.ramp(0,-185,0,-10,['#9a6a2e','#5c3726','#241627']),{tex:.5,ink:1.5});
      K.trim('M-38 -10L-38 -138Q-38 -184 0 -185Q38 -184 38 -138L38 -10',2.4);K.neon('M-46 -16L-46 -132M46 -16L46 -132','#25e6f2',1.1);
      K.stroke('M-52 -60L-45 -72L-49 -88M50 -120L44 -108L48 -94','#120d20',1.3);
    });
    parts.niche=mosaic(parts.niche,5.4);
  };
  // Mortar gives way in courses, beginning at the feet. Leave the upper
  // coat intact long enough to read the hit. The loose sword hits flat.
  // Group the original mosaic into slabs, so a collapse costs fewer than
  // a hundred draws instead of drawing every individual tile each frame.
  function stoneArm(c,sx,sy,x,y,bend){
    const dx=x-sx,dy=y-sy,d=max(1,hypot(dx,dy));
    // The cuff overlaps the sleeve until the elbow opens in the cut.
    const k=min(17,d*.42)*bend;
    const X=sx+.47*dx-k*dy/d,Y=sy+.47*dy+k*dx/d;
    put(c,parts.sleeve,sx,sy,atan2(Y-sy,X-sx),max(.36,hypot(X-sx,Y-sy)/34),1);
    put(c,parts.sleeve,X,Y,atan2(y-Y,x-X),max(.38,hypot(x-X,y-Y)/35),.86);
    c.beginPath();c.arc(X,Y,4.75,0,TAU);c.fillStyle='#142744';c.fill();
    c.strokeStyle='#d6a566';c.lineWidth=1.6;c.stroke();
    line(c,X-1.5,Y-1.5,X+1.5,Y+1.5,'#9deafa',1.36);
  }
  function stoneWake(c,e,m,t,p){
    const path=m.path??=[],life=.117;
    const last=path[path.length-1];
    if(last&&(last.face!==e.face||t<last.t||t-last.t>.084))path.length=0;
    const ox=e.x*e.face,oy=e.y;
    if(!path.length||t-last.t>.004){
      const q=path.length>2&&t-path[1].t>life?path.shift():{};
      const a=p.angle+p.lean;
      q.t=t;q.face=e.face;q.dx=116*cos(a);q.dy=116*sin(a);
      q.x=ox+p.x*cos(p.lean)-p.y*sin(p.lean)+q.dx;
      q.y=oy+p.hover+p.y*cos(p.lean)+p.x*sin(p.lean)+q.dy;
      path.push(q);
      while(path.length>2&&t-path[1].t>life)path.shift();
    }
    if(e.action!=='attack'||path.length<2)return;
    const alpha=ease(e.progress/.105)*(1-ease((e.progress-.25)/.34));
    if(alpha<=0)return;
    c.save();c.rotate(-p.lean);c.translate(-ox,-oy-p.hover);c.globalAlpha*=alpha;
    const edge=(depth,reverse)=>{
      const N=path.length;
      let X,Y;
      for(let i=0;i<N;i++){
        const q=path[reverse?N-1-i:i],u=1-clamp((t-q.t)/life);
        const w=depth*u*(3.28-2.94*u),x=q.x-q.dx*w,y=q.y-q.dy*w;
        if(!i)reverse?c.lineTo(x,y):c.moveTo(x,y);
        else c.quadraticCurveTo(X,Y,(X+x)*.5,(Y+y)*.5);
        X=x;Y=y;
      }
      c.lineTo(X,Y);
    };
    for(const [depth,tint] of [[.35,'#ffa75445'],[.19,'#ffce727c'],[.047,'#fff6c6da']]){
      c.beginPath();edge(0,false);edge(depth,true);c.closePath();c.fillStyle=tint;c.fill();
    }
    c.beginPath();edge(.24,false);c.strokeStyle='#a6ffffa4';c.lineWidth=1;c.stroke();
    c.restore();
  }
  function brokenMosaic(c,p,r,m,whole){
    const f=r.fall,t=f.t,d=r.dir,cell=4*CELL;
    const n=Math.ceil(p.w/cell),rows=Math.ceil(p.h/cell);
    const pin=m.sword,hold=1-ease(t/.236),loose=1-whole;
    const lean=d*(.083*f.shock+.173*f.buckle)+(pin?.lean||0)*hold;
    const hover=(pin?.hover||0)*hold;
    const sweep=sin(lean),rise=cos(lean);
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const W=min(cell,p.w-i*cell),H=min(cell,p.h-j*cell);
      const X=p.x+i*cell+.5*W,Y=p.y+j*cell+.5*H;
      const k=hash(i*47+j*127),v=hash(j*29+i*61);
      const age=max(0,t-(.069+.096*k+.18*(1-j/rows)));
      const floor=-3-5*k,vy=-15-79*v;
      const start=mix(X*sweep+Y*rise+hover,-8-v*29,loose);
      const hit=(-vy+sqrt(vy*vy+2*1660*max(0,floor-start)))/1660;
      const sec=min(hit,age),atRest=max(0,age-hit);
      if(atRest>.295)continue;
      const x=X*rise-Y*sweep+d*(16+110*v)*sec+loose*(k-.5)*86;
      const y=min(floor,start+vy*sec+830*sec*sec)-6*sin(PI*clamp(atRest/.117))*(1-k);
      c.save();c.translate(x,y);c.rotate(lean+(v-.5)*sec*9);
      c.globalAlpha*=1-ease(atRest/.295);
      c.drawImage(p.image,i*cell*S,j*cell*S,W*S,H*S,-W/2,-H/2,W+.18,H+.18);
      c.restore();
    }
    const q=window.RainFall.loose(t,.109,.406,22);
    const [ax,ay]=p.arm||[9,-108],a=pin?.angle??m.v.arm??.35;
    const hx=pin?.x??ax+30*cos(a*.8+.2),hy=pin?.y??ay+30*sin(a*.8+.2);
    const x=mix(hx*rise-hy*sweep,-d*24,q.x);
    const y=mix(hx*sweep+hy*rise+hover,-9,q.y)-q.lift;
    c.save();c.globalAlpha*=whole*(1-ease((t-.602)/.301));
    if(t<.29){
      const sx=(pin?.sx??ax)*rise-(pin?.sy??ay)*sweep;
      const sy=(pin?.sy??ay)*rise+(pin?.sx??ax)*sweep+hover;
      c.save();c.globalAlpha*=1-ease((t-.132)/.158);
      stoneArm(c,sx,sy,x,y,(pin?.bend??.62)*(1-q.u));c.restore();
    }
    const start=a+lean,delta=(d>0?-PI:.01)-start;
    put(c,parts.spatha,x,y,start+atan2(sin(delta),cos(delta))*q.u-q.hop*.21);
    c.restore();
    glow(c,6+d*18*f.roll,-14-73*(1-f.roll),39,'#25e6f2',.53*(1-ease((t-.08)/.451)));
  }
  figures.tessera=(c,e,t)=>{
    const m=springs(e,t),r=react(e,t),u=e.progress||0,A=e.action,whole=clamp(e.whole??1);
    const wind=A==='windup',cast=e.move==='shot',hit=A==='attack'&&!cast;
    const on=clamp(abs(e.vx)/90);
    const lift=wind&&!cast?ease((u-.75)/.25):0;
    const slash=hit?ease((u+.041)/.201):0,through=hit?ease((u-.16)/.42):0,settle=hit?ease((u-.58)/.42):0;
    const drive=hit?mix(.074,.29,slash)+.048*through-.23*settle:0;
    const lean=m.to('lean',(wind?(cast?-.05:-.16*u+.24*lift):hit?drive:A==='stunned'?.24+.05*sin(t*5):0)+on*.05,22)+r.jolt*r.dir*.2;
    // When the monolith pitches forward it balances on its leading
    // corner. The gold bottom course must stay above the paving.
    const hover=whole>=1&&!r.dead?min(-4-2.5*sin(t*2.3+e.seed),-35*abs(sin(lean))):0;
    const p=parts.saint;
    const pivot=pivots.get(e)||resting;
    if(r.fall){brokenMosaic(c,p,r,m,whole);return}
    if(e.mode==='wall'||e.mode==='tiles'||whole<1||r.dead){
      if(pivot.shown&&pivot.shown!==e.face)c.scale(-1,1);
      pivots.delete(e);
    }
    if(e.mode==='wall'&&!r.dead)return;
    if(r.dead||whole<1){
      // Loose stones: each knows its place and its own way there.
      const nx=Math.ceil(p.w/CELL),ny=Math.ceil(p.h/CELL),q=CELL*S;
      const T=r.dead?u*(e.duration||1):0,moving=e.mode==='tiles',dir=e.drift?unitOf((e.drift.x1-e.drift.x0)*e.face):-1;
      for(let j=0;j<ny;j++)for(let i=(j&1);i<nx;i++){
        const n=i*17+j*59,X=p.x+(i+.5)*CELL,Y=p.y+(j+.5)*CELL;
        if(abs(X)>16+27*(1+Y/176))continue; // the empty corners
        const h=hash(n),g=hash(n+9);let x,y,a,s=1;
        if(r.dead){
          const d=h*.16+(1+Y/176)*.12,k=max(0,T-d),v=(r.dir*e.face)*(30+150*g);
          x=X+v*k;y=min(-2-g*5,Y-120*g*k+780*k*k);a=y<-8?k*9*(g-.5):g*3;
        }else{
          const k=ease(clamp(whole*1.7-h*.7));
          const fx=(g-.5)*(moving?150:92)+(moving?-dir*40*h:0),fy=-5-(moving?34*h*(1+sin(t*14+n)):9*h);
          x=mix(fx,X,k)+sin(k*PI)*30*(h-.5);y=mix(fy,Y,k)-sin(k*PI)*26*g;a=(1-k)*(moving?t*10*(g-.5)+n:n);s=1.12;
        }
        c.save();c.translate(x,y);c.rotate(a);c.drawImage(p.image,i*q,j*q,q,q,-CELL*s/2,-CELL*s/2,CELL*s,CELL*s);c.restore();
      }
      glow(c,0,-14-70*whole,44,'#25e6f2',r.dead?.6*(1-u):.35);
      return;
    }
    // A stone can retarget until .80 of its .70 s windup. Finish the
    // return half before the first shot, even on a last-moment turn.
    const finish=wind&&cast?1-ease((u-.94)/.06):1;
    const arc=pivot.arc*finish,twist=pivot.chest*finish,look=pivot.head*finish;
    c.save();c.translate(0,hover-5*twist);c.rotate(lean*(1-twist));
    const spin=t*.35+(cast?(wind?PI*ease(u):A==='attack'?PI*ease(u)*1.5:0):0);
    const threat=m.to('halo',wind?ease(u*1.7):A==='attack'?1-u*.6:0,wind?22:9);
    if(!p.painted||threat>.03){c.save();c.translate(p.painted?5:2,p.painted?-152:-146);if(p.painted){
        glow(c,0,0,96*threat,'#ffb040',.75*threat);
        c.globalAlpha*=clamp(threat*1.6);c.scale(mix(.55,1.22,threat),mix(.55,1.22,threat));
      }
      c.rotate(spin);put(c,parts.halo,0,0,0,1+(wind&&cast?.16*u:0));c.restore()}
    glow(c,2,-146,54,'#ffb040',.22+(wind?.4*u:0));
    // The first live edge is .16. Start the descending stroke during
    // the last quarter of the warning, then slide the point down across
    // a late arrival through .58.
    const thrust=hit?mix(-1.58,.08,slash)+.31*through+.43*settle-lean:0;
    const castGrip=wind?-1.84:mix(-1.84,-1.99,ease(u))-.096*sin(12*PI*u);
    const guard=m.to('arm',hit?thrust:wind&&!cast?-2.25*ease(u*1.5)+.76*lift:
      wind||A==='attack'?castGrip:A==='stunned'?1.0:.35,hit?46:wind?28:14);
    // Carry the sword through a low hanging guard. A blade that has
    // already been raised stays above the shoulder throughout the turn.
    if(!arc)delete m.overhead;
    else if(m.overhead==null)m.overhead=guard<-.15||wind&&cast;
    const vertical=m.overhead?-PI/2:PI/2;
    const swing=mix(guard,vertical,arc);
    const [ax,ay]=p.arm||[9,-108];
    const sx=mix(ax,-17,twist),sy=ay+4*twist;
    let hx=mix(ax+cos(guard*.8+.2)*30,0,arc),hy=mix(ay+sin(guard*.8+.2)*30,m.overhead?-151:-119,arc);
    const live=slash*(1-settle)*(1-arc);
    if(live){
      const X=169+5*sin(through*PI),Y=-91+43*through-hover;
      hx=mix(hx,X*cos(lean)+Y*sin(lean)-116*cos(swing),live);
      hy=mix(hy,Y*cos(lean)-X*sin(lean)-116*sin(swing),live);
    }
    // A cut at the crossing of shoulders retains the visible side, the
    // current wrist and the actual angle of a raised or lowering blade.
    const pin=m.sword??={};
    pin.x=hx;pin.y=hy;pin.sx=sx;pin.sy=sy;pin.angle=swing;
    pin.lean=lean*(1-twist);pin.hover=hover-5*twist;
    pin.bend=(.62-.32*live)*(1-arc);
    if(p.painted&&look>.78){
      // Preserve the original hem. Turn only the gold visor and its halo.
      c.save();c.beginPath();c.rect(-80,-140,160,150);c.clip();put(c,p);c.restore();
      c.save();c.beginPath();c.rect(-70,-200,140,60.5);c.clip();put(c,p,-4,0);c.restore();
      for(const side of [-1,1]){
        c.save();c.scale(side,1);c.beginPath();c.moveTo(.2,-171);c.lineTo(-9,-171);c.lineTo(-15,-155);c.lineTo(-13,-144);c.lineTo(-5,-141);c.lineTo(.2,-141);c.closePath();c.clip();
        put(c,p,-13,0);c.restore()
      }
    }else put(c,p);
    // The far hand supports the same grip at the crossover.
    if(arc>.52){
      const reach=ease((arc-.52)/.48),shoulder=-sx*reach;
      c.save();c.beginPath();c.rect(-2,-180,32*reach+2,114);c.clip();
      put(c,parts.sleeve,shoulder,sy,atan2(hy-sy,hx-shoulder),.83,1);c.restore()
    }
    if(!cast&&(wind&&u>.63||hit))stoneWake(c,e,m,t,pin);
    stoneArm(c,sx,sy,hx,hy,pin.bend);
    put(c,parts.spatha,hx,hy,swing,1);
    if(wind&&!cast)glow(c,hx+116*cos(swing),hy+116*sin(swing),12+9*lift,'#ffe598',ease(u));
    if(p.painted&&look>.78){for(const side of [-1,1])beacon(c,side*3,-146,'#25e6f2',wind?u:0)}
    else if(p.eye)beacon(c,...p.eye,'#25e6f2',wind?u:0);else glow(c,13,-143,6+9*(wind?u:0),'#25e6f2',.5+.5*(wind?u:0));
    c.restore();
    // The five lit tesserae are the five physical launch points.
    if(cast&&(wind||A==='attack')){
      const sent=wind?0:e.sent||0;
      for(let j=sent;j<5;j++){
        const a=-PI/2+(j-2)*.62,k=wind?ease((u-.09*j)/.48):1;
        if(!k)continue;
        const x=cos(a)*46,y=-134+sin(a)*46;
        c.save();c.translate(x,y+11*(1-k));c.scale(k,k);
        glow(c,0,0,j===sent?22:12,'#25e6f2',j===sent?.78:.34);
        c.rotate(t*1.56+j*.45);c.drawImage(parts.halo.image,18*S,18*S,40,40,-6,-6,12,12);
        c.strokeStyle=j===sent?'#fff5c7':'#ba935f';c.lineWidth=1.35;c.strokeRect(-6,-6,12,12);c.restore();
      }
    }
    // Stones that never quite hold: they orbit the hem.
    for(let i=0;i<9;i++){const a=t*1.3+i*.7,x=cos(a)*(36+i%3*5);c.save();c.translate(x,-5-3*sin(a*1.7+i));c.rotate(a);c.drawImage(parts.halo.image,(20+i*6)*S,18*S,13,13,-2,-2,4,4);c.restore()}
    if(A==='stunned')stars(c,e,t,-188);
  };
  const unitOf=v=>v<0?-1:1;
  cues.tessera=(c,e,t)=>{
    if(!e.stele)return;
    put(c,parts.niche,(e.originX??e.x)-e.x,(e.originY??e.y)-e.y+1);
    if(e.mode==='wall'){put(c,parts.saint,0,-8,0,.96);glow(c,0,-138,34,'#25e6f2',.18+.1*sin(t*2))}
  };

  // Things in the air. q sits at the origin of the current transform.
  const flame=(c,q,l,w,ink,t)=>{
    const a=atan2(q.vy,q.vx);c.save();c.rotate(a);
    c.beginPath();c.moveTo(-4,-w);c.quadraticCurveTo(-l*.6,-w*.6+2*sin(t*50),-l,0);c.quadraticCurveTo(-l*.6,w*.6+2*sin(t*43),-4,w);c.closePath();
    c.globalAlpha*=.8;c.fillStyle=ink;c.fill();c.scale(.6,.5);c.fillStyle='#fff0b8';c.fill();c.restore();
  };
  shots.weld=(c,q,t)=>{
    flame(c,q,26,3.4,'#ff9a3a',t);glow(c,0,0,17+3*sin(t*60),'#6fdcff',1);
    c.fillStyle='#f4ffff';c.beginPath();c.arc(0,0,3.6,0,TAU);c.fill();
    for(let i=0;i<3;i++){const a=hash(i+Math.floor(t*40))*TAU;line(c,0,0,cos(a)*11,sin(a)*11,'#ffe0a0',1)}
  };
  shots.rocket=(c,q,t)=>{flame(c,q,38,5,'#ff7a2a',t);glow(c,0,0,20,'#ff7a2a',.6);put(c,parts.rocket,0,0,atan2(q.vy,q.vx),1.05)};
  shots.tile=(c,q,t)=>{
    flame(c,q,34,3.6,'#e2a03a',t);glow(c,0,0,15,'#25e6f2',.6);
    c.save();c.rotate(t*13+(q.x0||0));c.drawImage(parts.halo.image,18*S,18*S,40,40,-7,-7,14,14);c.strokeStyle=INK;c.lineWidth=1;c.strokeRect(-7,-7,14,14);c.restore();
  };
  bake.tulip=()=>{parts.tulip=sculpt(34,40,-17,-20,(c,K)=>{
    K.shape('M-10 -2Q-13 -12 -8 -17L-3 -10L0 -18L3 -10L8 -17Q13 -12 10 -2Q8 9 0 11Q-8 9 -10 -2Z',K.ramp(-10,-14,9,10,['#ff7a5a','#b81f2c','#4e0c20']),{tex:.3,ink:1.4});
    K.trim('M-9 3Q0 8 9 3',1.8);K.lens(0,-1,3.2,'#ff9a2c');K.shape('M-3 10L3 10L6 18L0 15L-6 18Z','#1f6f86',{ink:1.1,tex:.2,wear:0});
  })};
  shots.tulip=(c,q,t)=>{glow(c,0,0,22,'#ff6a2a',.45+.3*sin(t*30));put(c,parts.tulip,0,0,PI+.25*sin(t*9),1.1)};
  shots.pop=(c,q,t)=>{
    const age=t-(q.popAt??t),weld=q.skin==='weld',u=clamp(age/(weld?.34:.42)),R=(q.r||24)*1.25,v=1-(1-u)**3;
    c.globalAlpha*=1-ease((u-.6)/.4);
    if(u<.35)glow(c,0,-8,R*1.7*(1-u),weld?'#6fdcff':'#ffb347',1-u/.35);
    for(let i=0;i<8;i++){const a=-PI*(i+.5)/8,l=R*(.5+.6*hash(i+(q.id||1)*3))*v;const z=(10+R*.30)*(1+u*.3),X=cos(a)*l,Y=sin(a)*l-4;puff(c,X,Y,z,'#3a2540',ease(u*2)*(1-u)*1.3,i);puff(c,X,Y,z*.85,weld?'#3f9fd0':'#c8421e',1.1-u*1.9,i+1);puff(c,X,Y,z*.6,weld?'#c9f6ff':'#ffb040',1-u*3,i+2)}
    for(let i=0;i<9;i++){const a=-PI*hash(i*3+7),l=R*1.5*v*(.6+.6*hash(i)),x=cos(a)*l,y=sin(a)*l+34*u*u;line(c,x,y,x*.86,y*.86,i%2?'#ffd98a':'#ff7a4a',1.7*(1-u))}
    c.beginPath();c.ellipse(0,0,R*v,R*.18*v,0,0,TAU);c.lineWidth=3*(1-u)+.3;c.strokeStyle='#ffd9a0';c.stroke();
  };

  // Painted parts. Each one replaces its collage; a missing file leaves the
  // collage in place. k is units per pixel, (px,py) the pixel at the origin.
  function painted(name,k,px,py,{crop,poly,shade}={}){
    const im=sheets['nf-'+name];if(!im)return null;
    const [cx,cy,cw,ch]=crop||[0,0,im.naturalWidth,im.naturalHeight],q=min(1,k*S*1.15);
    const [out,c]=board(cw*q,ch*q);c.imageSmoothingQuality='high';c.scale(q,q);c.translate(-cx,-cy);
    if(poly){c.beginPath();poly.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip()}
    c.drawImage(shade?im:rimmed(im,k),0,0);
    if(shade){c.globalCompositeOperation='source-atop';c.fillStyle=shade;c.fillRect(cx,cy,cw,ch)}
    return {image:out,w:cw*k,h:ch*k,x:(cx-px)*k,y:(cy-py)*k,dense:q,painted:true};
  }
  // A thin warm edge from the lamps above, a cold one from the wet street.
  const edges=new Map();
  function rimmed(im,k){
    if(edges.has(im))return edges.get(im);
    const w=im.naturalWidth,h=im.naturalHeight,[out,c]=board(w,h),[edge,g]=board(w,h),d=1.15/k;
    c.drawImage(im,0,0);
    for(const [x,y,ink,a] of [[d*.7,d,'#ffdca0',.85],[-d*.8,-d*.6,'#45d4ee',.6]]){
      g.globalCompositeOperation='source-over';g.clearRect(0,0,w,h);g.drawImage(im,0,0);
      g.globalCompositeOperation='destination-out';g.drawImage(im,x,y);
      g.globalCompositeOperation='source-in';g.fillStyle=ink;g.fillRect(0,0,w,h);
      c.globalCompositeOperation='source-atop';c.globalAlpha=a;c.drawImage(edge,0,0);
    }
    edges.set(im,out);return out;
  }
  const DIM='#0d0b2478';
  function tinted(part,dye,strength=.85){
    const [out,c]=board(part.image.width,part.image.height);
    c.drawImage(part.image,0,0);c.globalCompositeOperation='color';c.globalAlpha=strength;c.fillStyle=dye;c.fillRect(0,0,out.width,out.height);
    c.globalCompositeOperation='multiply';c.globalAlpha=.45;c.fillStyle='#8088b0';c.fillRect(0,0,out.width,out.height);
    c.globalCompositeOperation='destination-in';c.globalAlpha=1;c.drawImage(part.image,0,0);
    return {...part,image:out};
  }
  const dress={
    kangal(){
      const body=painted('kangal-body',.238,262,150),head=painted('kangal-head',.222,150,275);
      if(body){parts.trunk=body;parts.tail=parts.tail.map(q=>tinted(tinted(q,'#4a4438'),'#3a3a44'))}
      if(head){
        parts.hound=Object.assign(head,{eye:[20.6,-43.3],jaw:[36,-12]});
        parts.muzzle=painted('kangal-head',.222,150,275,{poly:[
          [0,0],[380,0],[380,208],[356,198],[356,173],[348,181],[336,181],
          [323,184],[317,194],[307,200],[290,211],[278,218],[280,390],[0,390]]});
        parts.chin=painted('kangal-head',.222,279,213,{crop:[272,181,90,49],poly:[
          [274,219],[290,208],[303,199],[321,192],[339,185],[352,189],[358,202],[359,230],[274,230]]});
      }
      // Hackles of blackened steel, hot at the root.
      parts.hackles=sculpt(116,36,-60,-32,(c,K)=>{
        for(let i=0;i<9;i++){
          const x=-50+i*11,h=16+9*sin(PI*(i+1)/10)+i*.6;
          K.shape(`M${x-6} 3L${x-8} ${-h}L${x+6} 3Z`,K.ramp(0,-h,0,3,['#ffedc0','#eab060','#a8622e','#3a2028']),{tex:.12,shade:.12,light:.7,ink:1.3,wear:2});
          K.stroke(`M${x-5} 1.4L${x+5} 1.4`,'#ff7a26',1.5);
        }
      });
      const leg=(crop,shade)=>painted('kangal-leg',.2,0,0,{crop,shade})?.image;
      const top=leg([0,0,114,196]);
      if(top)parts.paw={top,low:leg([0,150,114,187]),topFar:leg([0,0,114,196],DIM),lowFar:leg([0,150,114,187],DIM),
        pad:leg([37,331,77,57]),padFar:leg([37,331,77,57],DIM)};
    },
    weaver(){
      const body=painted('weaver-body',.172,185,262);
      if(body)parts.weaverBody=Object.assign(body,{eye:[27,-25],port:[-13,.5]});
      const femur=painted('weaver-leg',.18,16,35,{crop:[0,0,196,70]});
      if(femur){
        parts.femur=femur;parts.tibia=painted('weaver-leg',.225,186,35,{crop:[172,0,216,70]});
        parts.femurFar=painted('weaver-leg',.18,16,35,{crop:[0,0,196,70],shade:DIM});parts.tibiaFar=painted('weaver-leg',.225,186,35,{crop:[172,0,216,70],shade:DIM});
      }
    },
    angler(){
      const q=painted('angler-torso',.222,158,425);
      if(q)parts.anglerBust=Object.assign(q,{arm:[4,-62,6],eye:[6,-86],creel:[-15,-66]});
    },
    cirak(){
      const q=painted('cirak-torso',.208,127,359);
      if(!q)return;
      // Red keeps him apart from the big man he rides.
      const [red,c]=board(q.image.width,q.image.height);
      c.drawImage(q.image,0,0);c.globalCompositeOperation='color';c.globalAlpha=.78;c.fillStyle='#b3232f';c.fillRect(0,red.height*.29,red.width,red.height);
      c.globalCompositeOperation='multiply';c.globalAlpha=.55;c.fillStyle='#e0525a';c.fillRect(0,red.height*.29,red.width,red.height);
      c.globalCompositeOperation='destination-in';c.globalAlpha=1;c.drawImage(q.image,0,0);
parts.cirakBust=Object.assign(sculpt(104,120,-60,-106,(c,K)=>{
        for(const [x,y,a] of [[-40,-46,-1.95],[-32,-54,-1.8],[-23,-58,-1.62]]){c.save();c.translate(x,y);c.rotate(a);c.scale(1.12,1.12);c.drawImage(parts.rocket.image,-24,-9,46,18);c.restore()}
        K.shape('M-43 -47L-20 -53L-12 -10L-29 -1Z',K.ramp(-40,-50,-14,-6,['#b06c38','#6b3a24','#2a1620']),{tex:.5});K.trim('M-43 -46L-20 -52M-33 -4L-13 -11M-37 -26L-17 -31',1.7);K.rivet(-37,-41,-25,-45,-31,-9);
        c.drawImage(red,q.x,q.y,q.w,q.h);
        K.shape('M-14 -70L-11 -96L14 -98L21 -73Q4 -65 -14 -70Z',K.ramp(-12,-96,18,-72,['#ff6a50','#c21f28','#5a0c1c']),{tex:.4,ink:1.5,skin:'cloth'});
        K.trim('M-14 -69.5Q4 -64.5 21 -72.5',2.3);K.stroke('M1 -98Q-15 -104 -18 -88',INK,3.2);K.stroke('M1 -98Q-15 -104 -18 -88','#f0b34a',1.6);K.tuft(-18,-88,11,1.7,'#f0b34a',4.4);
        K.shape('M-10 -69Q6 -64 22 -70L22 -58Q6 -53 -10 -59Z','#23191f',{ink:1,tex:.3,wear:0});
        K.lens(5,-63,6.6,'#ff9a2c');K.lens(17.5,-64,5.4,'#ff9a2c');
      }),{painted:true,arm:[-10,-38,17],eye:[17,-64]});
      parts.cirakFront=sculpt(92,120,-46,-106,(c,K)=>{
        for(const d of [-1,1]){
          c.save();c.scale(d,1);
          for(const [x,y,a] of [[-31,-42,-1.89],[-24,-51,-1.69]])put(c,parts.rocket,x,y,a,1);
          K.shape('M-34 -46L-17 -50L-12 -8L-26 -6Z',K.ramp(-32,-44,-15,-6,['#ca8b48','#593326','#26151e']),{tex:.3});
          K.trim('M-34 -46L-16 -50M-30 -27L-17 -30',1.6);
          c.beginPath();c.rect(-28,-59,28.2,72);c.clip();
          c.drawImage(red,q.x+5,q.y,q.w,q.h);c.restore();
        }
        K.shape('M-13 -67Q0 -74 13 -67L12 -54L5 -49L0 -47L-5 -49L-12 -54Z','#301724',{tex:.38});
        K.shape('M-17 -71L-13 -97Q0 -99 13 -97L17 -71Q0 -67 -17 -71Z',K.ramp(-16,-87,17,-86,['#730f21','#e03f35','#9a1524','#420f1d']),{skin:'cloth',tex:.38,ink:1.5});
        K.trim('M-17 -71Q0 -67 17 -71',1.6);
        K.shape('M-6 -57L0 -60L6 -57L5 -51L0 -49L-5 -51Z','#454452',{tex:.3,wear:0});
        K.trim('M-3 -56L-3 -53M0 -57L0 -52M3 -56L3 -53',.85);
        K.lens(-7.4,-63.5,6.6,'#ff9a2c');K.lens(7.4,-63.5,6.6,'#ff9a2c');
      });
      parts.cirakArm=limbs('domeA','fistA','#8d2531','#6d4a2a',.8);parts.cirakLeg=limbs('cuffA','shaftA','#4a4656','#6b4a34',.7,'bootA');
    },
    hamal(){
      const q=painted('hamal-torso',.236,213,491);
if(q){
        const im=sheets['nf-hamal-torso'],c=q.image.getContext('2d'); // already in painting pixels
        // Lift his head out and set it back larger on the same scarf.
        const skull=()=>{c.beginPath();for(const [x,y] of [[253,112],[258,78],[284,68],[312,84],[313,112],[298,141],[287,143],[290,162],[262,166],[244,140]])c.lineTo(x,y);c.closePath()};
        c.save();c.save();c.globalCompositeOperation='destination-out';c.beginPath();c.rect(255,60,64,80);c.fill();c.restore();
        c.translate(272,164);c.scale(1.62,1.62);c.translate(-272,-158);skull();c.clip();c.drawImage(rimmed(im,.236),0,0);c.restore();
        // The chest he carries takes the lamp light.
        c.save();c.globalCompositeOperation='source-atop';
        c.beginPath();c.moveTo(20,120);c.lineTo(110,104);c.lineTo(134,150);c.lineTo(130,238);c.lineTo(46,256);c.lineTo(20,220);c.closePath();
        c.globalAlpha=.34;c.fillStyle='#ff7a3a';c.fill();c.globalAlpha=.95;c.strokeStyle='#130d1c';c.lineWidth=9;c.stroke();c.strokeStyle='#ffcf7a';c.lineWidth=3.4;c.stroke();c.restore();
        parts.hamalBust=Object.assign(q,{arm:[-10,-47,14],eye:[19.2,-97],seat:[-37,-93]});
      }
      parts.tray=painted('hamal-tray',.236,194,190)||parts.tray;
    },
    hezarfen(){
      const q=painted('hezarfen-torso',.214,171,424);
      if(q){
        parts.hezBust=Object.assign(q,{arm:[-20,-51,14],eye:[7,-82]});
        // A second painting of the falcon, for the moment when both
        // sides of the beak and both pauldrons catch the sky light.
        parts.hezFront=sculpt(68,104,-34,-95,(c,K)=>{
          for(const d of [-1,1]){
            c.save();c.scale(d,1);c.beginPath();c.rect(-32,-67,32.1,73);c.clip();
            put(c,q,2,0);c.restore();
          }
          K.shape('M-20 -64L-9 -72L11 -70L19 -64L4 -54L-4 -55Z',K.ramp(-13,-68,14,-58,['#8b1926','#d33132','#5f0e1b']),{skin:'cloth',tex:.4});
          K.shape('M-10 -80Q-10 -92 0 -92Q10 -92 10 -80L8 -70L0 -66L-8 -70Z',K.ramp(-10,-87,9,-75,['#4a6076','#182439','#344465','#101525']),{tex:.4,wear:1});
          K.trim('M-11 -82Q0 -90 11 -82M0 -91L0 -83',1.2);
          for(const d of [-1,1]){
            c.save();c.scale(d,1);
            K.shape('M-10 -83L-1 -81L-2 -77L-8 -78Z','#f5ae52',{tex:0,ink:1,wear:0});
            K.lens(-5.8,-80,1.65,'#ff702c');K.trim('M-10 -79L-7 -70L-4 -69',.8);c.restore();
          }
          K.shape('M-5 -78L0 -82L5 -78L0 -68Z',K.ramp(-4,-79,4,-76,['#ba6529','#ffe596','#9a5621']),{ink:1.3,tex:.17,wear:0});
          K.stroke('M0 -81L0 -71','#fff3aa',.85);
          K.trim('M-8 -50L0 -44L8 -50M-5 -42L0 -38L5 -42',1.15);
        });
      }
      parts.plume=painted('hezarfen-wing',.212,503,622);
      if(parts.plume)parts.plumeFar=painted('hezarfen-wing',.212,503,622,{shade:DIM});
    },
    kestane(){
      const q=painted('kestane-cart',.204,319,652);
      if(q){
        // The awning carries the street's light: a cyan tube and its spill.
        const c=q.image.getContext('2d'),f=q.dense;
        c.save();c.scale(f,f);c.lineCap='round';
        for(const [w,ink] of [[13,'#130d1c'],[17,'#25e6f244'],[6.5,'#25e6f2'],[2.4,'#eaffff']]){c.lineWidth=w;c.strokeStyle=ink;c.beginPath();c.moveTo(150,170);c.lineTo(228,170);c.moveTo(290,170);c.lineTo(400,170);c.moveTo(440,170);c.lineTo(505,170);c.stroke()}
        c.restore();parts.cart=q;
      }
      parts.wheel=painted('kestane-wheel',.222,130,130)||parts.wheel;
    },
    topac(){
      const q=painted('topac-torso',.21,187,436);
      if(q)parts.topacBust=Object.assign(q,{eye:[4,-56],heart:[12,-19]});
      parts.bell=painted('topac-skirt',.104,249,12);
    },
    chainmaw(){
      const k=.232,o=[165,222];
      const top=painted('maw-head',k,...o,{poly:[[0,0],[487,0],[487,182],[408,180],[406,254],[330,226],[300,262],[276,306],[252,312],[216,368],[0,372]]});
      if(top){
        parts.mawTop=Object.assign(top,{eye:[43.5,-32.5],throat:[42,-3]});
        parts.mawLow=painted('maw-head',k,300,246,{poly:[[286,246],[312,228],[345,214],[404,238],[487,262],[487,516],[424,516],[424,342],[388,332],[330,304],[292,276]]});
      }
      // Barrels lie along the chain, fin outward.
      const seg=sheets['nf-maw-segment'];
      if(seg){
        const [im,c]=board(194*.62,260*.62);c.scale(.62,.62);c.translate(0,260);c.rotate(-PI/2);c.drawImage(seg,0,0);
        const barrel=tinted({image:im,w:41,h:55,x:-27,y:-27},'#24446c',.42);
        parts.vert=Object.assign(sculpt(66,64,-34,-32,(c,K)=>{
          c.drawImage(barrel.image,-28,-27,43,55);
          c.globalCompositeOperation='source-atop';c.globalAlpha=.5;c.fillStyle='#14224a';c.fillRect(-34,-32,66,64);c.globalAlpha=1;c.globalCompositeOperation='source-over';
          K.trim('M-15 -22Q0 -19 14 -22M-15 22Q0 25 14 22',3);K.trim('M-14 -11L13 -11M-14 12L13 12',1.4);
          K.piece('disc',0,0,25,25);K.neon('M-13 -17L-7 -17M6 17L12 17','#25e6f2',1.2);
        }),{painted:true});
        parts.link=sculpt(30,30,-15,-15,(c,K)=>{
          K.shape('M-12 -8L12 -8L14 0L12 8L-12 8L-14 0Z',K.ramp(-14,0,14,0,['#1a1c30','#a8743a','#e8b45c','#6b3a24','#1a1428']),{tex:.5,ink:1.4,wear:4});K.trim('M-12 -8L12 -8M-12 8L12 8',1.4);
        });
      }
    },
    tessera(){
      const q=painted('tessera-body',.178,166,560);
      if(!q)return;
      // Painted stones above, laid stones below, one image to scatter.
      const s=parts.saint,[im,c]=board(s.image.width,s.image.height);
      c.scale(S,S);c.translate(-s.x,-s.y);
      c.save();c.beginPath();c.rect(-60,-81,120,85);c.clip();put(c,s);c.restore();
      put(c,q,0,-76);
      parts.saint={...s,image:im,painted:true,arm:[-15,-134],eye:[14,-146]};
      parts.sleeve=tinted(parts.sleeve,'#26365e',.5);
    }
  };

  // Joining the shared renderer ---------------------------------------------
  let loaded=false;
const PAINTED=['kangal-head','kangal-body','kangal-leg','weaver-body','weaver-leg','angler-torso','hezarfen-torso','hezarfen-wing',
    'kestane-cart','kestane-wheel','hamal-torso','hamal-tray','cirak-torso','topac-torso','topac-skirt','maw-head','maw-segment','tessera-body'];
  const ready=Promise.all([...['foe-body','foe-limbs','foe-relics'].map(n=>sheet(n)),...PAINTED.map(n=>sheet('nf-'+n,true))]).then(()=>{
    for(const k of Object.keys(bake))bake[k]();
    for(const k of Object.keys(dress))dress[k]();
    for(const n of PAINTED)delete sheets['nf-'+n];
    edges.clear();
    loaded=true;
  });
  // A single 3/4 turn: eyes lead the chest, the hips follow, the near
  // foot steps over. Never flatten a whole silhouette to reverse it.
  const pivots=new WeakMap(),resting={head:0,chest:0,hip:0,arc:0,step:0};
  function bearing(e,t){
    const face=e.face<0?-1:1;
    const interrupted=e.action==='dead'&&pivots.get(e);
    if(interrupted){
      const p=interrupted,q=p.stop??={head:p.head,chest:p.chest,hip:p.hip,arc:p.arc,step:p.step};
      const hold=1-ease((e.actionTime||0)/.109);
      p.head=q.head*hold;p.chest=q.chest*hold;p.hip=q.hip*hold;
      p.arc=q.arc*hold;p.step=q.step*hold;
      return p.shown;
    }
    // A bombing run may turn right on launch. Its first drop follows
    // at 1.05 / 3.6 s. All other aimed attacks lock on their first frame.
    const bombing=e.kind==='hezarfen'&&e.move==='shot';
    const bank=bombing&&e.action==='attack'&&e.progress<.24;
    const steering=e.kind==='kestane'||e.kind==='topac';
    if(steering?e.action==='dead':!['kangal','angler','cirak','hamal','hezarfen','weaver','tessera','chainmaw'].includes(e.kind)||e.air||e.reel||
       !bank&&!['idle','run','recover','windup'].includes(e.action)){
      pivots.delete(e);return face
    }
    let p=pivots.get(e);
    if(!p||t<p.time||t-p.time>.20)pivots.set(e,p={...resting,shown:face,to:face,start:t-1,time:t,span:.19});
    if(face!==p.to){
      // Reverse through the same stance when a target crosses twice.
      const u=clamp((t-p.start)/p.span);
      // Use the time left when the target crosses late. Keep the phase
      // continuous if it crosses again before the turn finishes.
      p.span=e.action==='windup'&&!bombing&&e.duration>0?clamp((1-(e.progress||0))*e.duration,.10,.19):.19;
      p.start=t-(1-u)*p.span;p.to=face;
    }
    p.time=t;
    const u=clamp((t-p.start)/p.span),s=sin(PI*u);
    p.shown=u<.5?-face:face;
    p.head=ease(u/.38)*(1-ease((u-.56)/.39));
    p.chest=ease(u/.47)*(1-ease((u-.54)/.46));
    p.hip=ease((u-.09)/.45)*(1-ease((u-.57)/.43));
    p.arc=ease(u/.46)*(1-ease((u-.54)/.46));
    p.step=u===1?0:s*s;
    return p.shown;
  }
  // Retain the painted neck and shoulders; only the brow and muzzle
  // borrow the reflected cheek while the helmet looks downstage.
  function frontMask(c,part,axis,bottom,weight){
    if(weight<=.28||!part.painted){put(c,part);return}
    c.save();c.beginPath();c.rect(-150,bottom,300,260);c.clip();put(c,part);c.restore();
    // Grow the opposite cheek from the nose bridge. A curved silhouette
    // keeps the lower collar out of the mirrored ear; no translucent copy.
    const dog=part===parts.hound,pack=part===parts.hamalBust;
    // A side silhouette has only one visible ear. Wait until the bridge
    // is centered before exposing the far cheek at its full width.
    if(dog&&weight<.85){put(c,part);return}
    const reveal=dog?.90+.10*ease((weight-.85)/.15):ease((weight-.28)/.72);
    if(reveal<.01){put(c,part);return}
    const split=mix(part.x+part.w,axis,reveal);
    c.save();c.beginPath();c.rect(-150,-200,split+150,200+bottom);c.clip();put(c,part);c.restore();
    c.save();c.translate(split,0);c.scale(-reveal,1);
    c.beginPath();c.moveTo(.24,-145);
    if(dog){
      c.lineTo(-53,-145);c.lineTo(-53,-46);
      c.quadraticCurveTo(-50,-17,-28,-13);c.lineTo(-20,bottom);
    }else if(pack){
      c.lineTo(-14,-145);c.quadraticCurveTo(-20,-93,-9,bottom);
    }else{
      c.lineTo(-16,-145);c.quadraticCurveTo(-22,-82,-15,bottom);
    }
    c.lineTo(.24,bottom);c.closePath();c.clip();
    c.translate(-split,0);put(c,part);c.restore();
  }
  function draw(c,e,time,clock=time){
    if(!loaded||!figures[e.kind])return;
    const A=e.action,u=e.progress||0;
    c.save();c.imageSmoothingQuality='medium';c.lineJoin=c.lineCap='round';
    const collapse=A==='dead'&&window.RainFall?.pose(e);
    if(collapse){
      if(e.kind==='chainmaw'||e.kind==='kestane'){
        c.globalAlpha*=collapse.fade;
        window.RainFall.align(c,e,collapse);
      }
      else window.RainFall.place(c,e,collapse);
      clock=window.RainFall.still(collapse,clock,.267);
    }else if(A==='dead')c.globalAlpha*=1-ease((u-.7)/.3);
    // Lying figures never sink through the boards.
    if((A==='dead'&&!collapse||A==='down'||A==='stunned'||A==='rise')&&e.role!=='drone'&&!e.overboard&&abs(e.y-(e.surface?deckY(e.surface,e.x):e.y))<4){c.beginPath();c.rect(-320,-360,640,363);c.clip()}
    const facing=bearing(e,clock);
    c.scale(facing,1);
    // Flying in over the curtain: one tucked turn, feet down for the deck.
    if(e.entry&&e.air&&A!=='dead'){const k=clamp(e.air.u||0),mid=e.stats.height*.5,flip=e.air.kind==='flip'?-TAU*ease(k*1.15)*(e.air.vx*e.face<0?-1:1)*-1:.08*sin(clock*9);c.translate(0,-mid);c.rotate(flip);c.translate(0,mid)}
    figures[e.kind](c,e,clock);
    c.restore();
    window.RainFoes?.glint?.(c,e,clock);
  }
  window.RainNewFoes.join=F=>{
    const old={...F};
    F.ready=Promise.all([old.ready,ready]);
    F.draw=(c,e,t,clock)=>kinds.has(e.kind)?draw(c,e,t,clock):old.draw(c,e,t,clock);
    F.tell=(c,e,t)=>{
      // Lobs and climbs paint their own marks instead of a straight sight line.
      const own=cues[e.kind],move=e.move;
      if(own&&(move==='shot'||move==='chain')&&e.kind!=='tessera')e.move='';
      old.tell(c,e,t);e.move=move;
      if(loaded&&cues[e.kind]){c.save();c.lineJoin=c.lineCap='round';cues[e.kind](c,e,t);c.restore()}};
    F.lift=(e,t)=>kinds.has(e.kind)?0:old.lift(e,t);
    F.pin=(e,t)=>kinds.has(e.kind)?e.pin:old.pin(e,t);
    F.projectile=(c,q,t)=>{
      const own=q.kind==='pop'?shots.pop:shots[q.skin];
      if(!loaded||!own)return old.projectile(c,q,t);
      c.save();c.lineJoin=c.lineCap='round';c.translate(q.x,q.y);own(c,q,t);c.restore();return true;
    };
  };
})();
