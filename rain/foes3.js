/* The Last Mortal. Street machines and the small pieces of street they
   change. Positions are at the feet. Distances and velocities use world px. */
(() => {
  'use strict';
  const sim=window.RainSim;
  const {action,advance,hurt,counter,shot,approach,tick,clamp,unit,disrupt,flair}=sim.kit;
  const {abs,min,max,sin,cos,atan2,hypot,PI}=Math,TAU=2*PI;
  const sat=x=>clamp(x,0,1),ease=x=>{x=sat(x);return x*x*(3-2*x)};
  const mix=(a,b,u)=>a+(b-a)*u;
  const deckY=(b,x)=>window.RainParkour?.deckY?.(b,x)??b.y;
  const kinds=new Set(),cards={};
  function define(kind,id,hp,height,r,speed,reach,wind,duration,wait,material,voice,role,anchored=false){
    kinds.add(kind);cards[kind]={id,material,voice};
    sim.foe(kind,{hp,height,r,speed,reach,wind,duration,wait,anchored},material,{step:think,struck},role);
  }
  define('ram',        '1a',13,183,47,111,595,.83,1.03,.91,'armor',  'heavy','heavy',true);
  define('beetle',     '1b', 5, 98,38,170,375,.68,.58,1.1,'machine','drone','drone',true);
  define('spool',      '2a', 8,122,39,135,390,.98,.59,.83,'machine','reaper',null,true);
  define('needle',     '2b', 7,144,27,132,608,.89,.32,1.2,'armor',  'hunter');
  define('riveter',    '3a', 9,152,35,106,632,.97,.62,1.4,'machine','engineer');
  define('scrapper',   '3b',12,149,49,126,500,1.2,.64,1.1,'machine','kestane','heavy',true);
  define('ticket',     '4a', 8,150,29,207,189,.59,.37,.68,'armor',  'ronin');
  define('projector',  '4b', 8,136,38,111,334,.86,.46,.92,'machine','peacock',null,true);
  define('facade',     '5a', 8,131,39,235,365,.73,.49,.91,'machine','weaver',null,true);
  define('echo',       '5b',10,154,31,182,179,.67,.39,.75,'armor',  'silk');
  define('soundhound', '6a', 8,115,41,279,390,.58,.49,.67,'machine','kangal');
  define('burrower',   '6b', 9,137,41,182,450,.89,.63,.97,'machine','tessera',null,true);
  define('lamplighter','7a', 9,158,34,141,497,1.1,.81,.93,'armor',  'leech');
  define('halfprint',  '7b',11,161,32,204,183,.61,.39,.66,'machine','mantis');

  function setup(s){
    if(s.foes3)return s.foes3;
    if(s.index<14&&!s.enemies.some(e=>kinds.has(e.kind)))return;
    // Unlike the definition, these lists belong to just this attempted run.
    const d=s.foes3={walls:[],pipes:(s.level.pipes||[]).map(o=>({...o})),
      shadows:(s.level.shadows||[]).map(o=>({w:175,...o})),pins:[],ties:[],scrap:[],
      stride:s.p.stridePx,land:s.p.landTime,lastDash:false};
    s.level.hooks=s.level.hooks.map(h=>({...h}));
    for(const q of d.pipes){
      const b=s.surfaces.find(b=>!b.thin&&q.x>=b.x&&q.x<=b.x+b.w&&b.y>q.y);
      q.depth=b?clamp(deckY(b,q.x)-q.y,68,230):126;
    }
    for(const o of s.level.breakwalls||[]){
      const w=o.w??45,h=o.h??154;
      // Sink the footing into the deck. Standing boots on the seam are
      // otherwise exactly level with the open bottom of a short solid.
      const b={kind:'rampart',thin:false,block:true,unsafe:true,noLedge:true,solid:h+6,w,h,x:o.x-w/2,y:o.y-h};
      d.walls.push({x:o.x,y:o.y,w,h,body:b,hp:3});
      s.surfaces.push(b);
    }
    return d;
  }
  function remove(list,value){
    const i=list.indexOf(value);
    if(i>=0)list.splice(i,1);
  }
  function unhook(s,q){
    remove(s.level.hooks,q);
    if(s.nearHook===q)s.nearHook=null;
  }
  function retire(s,b){
    if(!b)return;
    remove(s.surfaces,b);
    b.goneUntil=Infinity;
    const p=s.p;
    if(p.surface===b){p.surface=null;p.ground=false;p.coyote=max(p.coyote,.13)}
    if(p.park?.hang&&p.park.item===b)p.park=null;
    // A juggled guard can land on a newly cooled rivet.
    for(const e of s.enemies)if(e.surface===b&&!e.boss){
      let floor,near=Infinity;
      for(const o of s.surfaces){
        if(o.goneUntil||o.unsafe||e.x<o.x||e.x>o.x+o.w)continue;
        const dy=deckY(o,e.x)-e.y;
        if(dy>=-5&&dy<near){near=dy;floor=o}
      }
      if(floor){
        e.surface=floor;e.baseX=floor.x;e.originY=floor.y;e.drop3=!e.fling;e.vy=0;
      }else if(!e.fling){
        e.fling={vx:0,vy:0,at:s.time,from:e.y};e.vx=e.push=0;
        if(e.hp>0)action(e,'launch',.42);
      }
    }
  }
  // Each tell has an audible identity, even with the lights switched off.
  function emit(s,e,name,x=e.x,y=e.y,props){
    if(abs(x-s.p.x)>1000)return;
    const card=cards[e.kind];
    s.emit(name,{x,y,kind:e.kind,face:e.face,role:card?.voice,material:card?.material,...props});
  }
  function settle(s,e){
    if(!s.surfaces.includes(e.surface)){
      const b=e.surface;
      e.surface=s.rides.find(o=>o.startX===b.x&&o.startY===b.y)||b;
    }
    e.baseX=e.surface.x;e.bodyHeight=e.stats.height;
    e.travel3=e.walk3=0;e.initial3=true;
    if(e.kind==='beetle'){
      e.hover=true;e.altitude=clamp(e.surface.y-e.originY||120,72,255);
      e.y=deckY(e.surface,e.x)-e.altitude;
    }
    if(e.kind==='burrower')e.buried=0;
    if(e.kind==='halfprint')e.print=0;
    if(e.kind==='ram'&&e.shield==null)e.shield=true;
  }
  function bounds(s,e){
    const b=e.surface,edge=min(e.stats.r,b.w/2);
    let l=b.x+edge,r=b.x+b.w-edge;
    if(s.arena&&s.arena.n===e.fight){
      l=max(l,s.arena.x0+edge);r=min(r,s.arena.x1-edge);
    }
    e.left=min(l,r);e.right=max(l,r);
  }
  function gait(e,x,dt){
    const prev=e.x;
    e.x=clamp(x,e.left,e.right);
    const delta=e.x-prev;
    if(x!==e.x)e.vx=e.push=0;
    e.stridePx+=abs(delta);e.travel3+=delta*e.face;
    const going=abs(delta)>dt*10;
    const walking=going&&!e.hover&&!e.leaping&&!e.buried;
    e.walk3=approach(e.walk3,walking?sat(abs(delta)/(dt*110)):0,dt*11);
    if((e.action==='run'||e.action==='idle')&&going!==(e.action==='run'))action(e,going?'run':'idle');
    if(!e.hover&&!e.leaping)e.y=deckY(e.surface,e.x);
  }
  function tread(e,dt,want,accel=1220){
    e.vx=approach(e.vx,want,dt*accel);
    gait(e,e.x+(e.vx+e.push)*dt,dt);
  }
  function turn(s,e){
    if(s.turnBy&&s.turnBy!==e&&s.turnBy.hp>0&&s.time-s.turnAt<.34)return false;
    for(const o of s.enemies){
      if(e===o||o.boss||o.hp<=0||o.action!=='windup'||o.move==='shot')continue;
      if(abs(o.x-s.p.x)<410&&o.duration-o.actionTime>.1)return false;
    }
    return true;
  }
  function warn(s,e,move,plan,wind=e.stats.wind){
    e.move=move;e.plan=plan;e.range=plan.reach??e.stats.reach;
    e.hit=e.launched=e.connected=false;e.attackNumber++;e.vx=0;e.push=0;
    e.tellTime=wind;e.tellAt=s.time;
    if(move!=='shot'){s.turnBy=e;s.turnAt=s.time}
    action(e,'windup',wind);
    emit(s,e,'windup',e.x,e.y,{move,span:wind});
  }
  function recover(e,span){
    e.vx=0;e.leaping=false;e.cooldown=0;e.recovery=span;
    action(e,'recover',span);
  }
  // A single damaging contact per stroke, including dash and parry contacts.
  function touch(s,e,dir=e.face){
    if(e.hit||s.lockX!=null||s.arena&&s.arena.n!==e.fight)return;
    const p=s.p;
    e.hit=true;
    if(p.action==='parry'){
      counter(s,e,unit(e.x-p.x,p.braceFace));
      sim.wound(s,e,2,unit(e.x-p.x,-dir),258,'parry');
      return;
    }
    const hp=p.hp;
    hurt(s,dir);e.connected=p.hp<hp;
    if(!e.connected&&p.action==='dash')e.openBack=s.time+.86;
  }
  function coast(s,e,dt){
    advance(e,dt);
    e.x+=e.push*dt;e.push=approach(e.push,0,dt*1350);
    const b=e.surface,floor=b.goneUntil||e.x<b.x-12||e.x>b.x+b.w+12?1040:deckY(b,e.x);
    e.vy=min(1000,max(0,e.vy)+1880*dt);
    e.y=min(floor,e.y+e.vy*dt);
    if(e.progress>=1)e.removed=true;
  }
  function available(s,e){
    return s.lockX==null&&(!s.arena||s.arena.n===e.fight)&&abs(s.p.x-e.x)<986&&abs(s.p.y-e.y)<740;
  }
  function think(s,e,dt){
    if(!s.foes3)setup(s);
    if(!e.initial3)settle(s,e);
    e.flash=tick(e.flash,dt);
    if(e.hp<=0){coast(s,e,dt);return}
    if(!available(s,e)&&!e.leaping&&!e.drop3){
      e.vx=0;e.walk3=0;
      if(e.action!=='idle')action(e,'idle');
      return;
    }
    bounds(s,e);
    if(e.surface.ride&&e.lastSurface===e.surface)e.x+=e.surface.x-e.baseX;
    e.lastSurface=e.surface;
    e.baseX=e.surface.x;
    advance(e,dt);
    e.cooldown=tick(e.cooldown,dt);
    e.push=approach(e.push,0,dt*950);
    if(e.drop3){
      e.vy=min(1250,e.vy+1880*dt);
      const floor=deckY(e.surface,e.x);
      e.y=min(floor,e.y+e.vy*dt);
      if(e.y>=floor){e.vy=0;e.drop3=false;e.landAt=s.time;emit(s,e,'foeLand')}
      return;
    }
    const a=e.action;
    if(a==='recover'||a==='stunned'||a==='hurt'){
      if(e.leaping){e.leaping=false;e.drop3=!e.hover;e.vy=0}
      if(e.hover)e.y=approach(e.y,deckY(e.surface,e.x)-e.altitude,210*dt);
      if(e.buried)bury(e,0);
      if(!e.drop3)tread(e,dt,0,1800);
      if(e.progress>=1){
        e.cooldown=max(e.cooldown,a==='recover'?e.stats.wait*.63:.18);
        action(e,'idle');
      }
      return;
    }
    if(a!=='attack')e.leaping=false;
    if(a==='windup')prepare(s,e,dt);
    else if(a==='attack')attack(s,e,dt);
    else pursue(s,e,dt);
  }

  // Kara Surları. The walls are solids for boots, ropes and flying bodies.
  // Two different walls must be crossed by the very same charge.
  function batter(s,q,face,force,owner){
    if(!q.hp)return;
    q.hp=max(0,q.hp-force);q.face=face;q.at=s.time;
    if(q.hp){s.emit('crack',{x:q.x,y:q.y-q.h*.52,face});return}
    retire(s,q.body);
    s.emit('crash',{x:q.x,y:q.y-q.h*.48,face,wall:true,power:.89,kind:'ram',surface:'stone'});
    if(owner&&++owner.plan.walls===2)flair(s,'ram');
  }
  function unshield(s,e){
    if(e.shield===false)return;
    e.shield=false;e.shellAt=s.time;e.shellX=e.x+e.face*66;e.shellY=e.y-76;e.shellDir=e.face;
    emit(s,e,'crash',e.shellX,e.shellY,{power:.9,wall:true,surface:'stone'});
  }
  function shell(s,x,y,r=140){
    const d=s.foes3||setup(s);
    if(!d)return 0;
    let n=0;
    for(const q of d.walls)if(q.hp&&abs(q.x-x)<r+q.w*.5&&y>=q.y-q.h-r&&y<=q.y+r)
      batter(s,q,unit(q.x-x),3);
    for(const e of s.enemies){
      if(e.kind!=='ram'||e.hp<=0||e.hidden||e.shield===false)continue;
      const dy=max(0,e.y-e.stats.height-y,y-e.y);
      if(hypot(max(0,abs(e.x-x)-e.stats.r),dy)>r)continue;
      unshield(s,e);disrupt(s,e,1.42);n++;
    }
    return n;
  }

  // Balat. Two independent, moving balcony decks pulled by a red thread.
  // Only stationary perches may be borrowed. If the encounter has no such
  // pair the spool unfolds its own two narrow laundry racks.
  function cinch(s,e){
    const d=s.foes3,b=e.surface;
    const pairs=[];
    for(const side of [-1,1]){
      let near=null,cost=Infinity;
      for(const o of s.rides){
        if(o===b||o.move||o.travel||o.lift||o.unsafe||o.niche||o.heldBy3||!o.thin||o.goneUntil)continue;
        if(o.kind==='skiff'||o.kind==='glass'||o.kind==='awning'||o.kind==='sling')continue;
        const end=side<0?o.x+o.w:o.x,dist=(end-e.x)*side,rise=e.y-o.y;
        if(dist<36||dist>370||rise<68||rise>216)continue;
        const c=abs(dist-130)+abs(rise-145)*.6;
        if(c<cost){near=o;cost=c}
      }
      if(near){pairs.push({o:near,side,x0:near.x,picked:true});continue}
      const w=104,x=e.x+side*204-w/2;
      const o={x,y:e.y-133,w,h:17,thin:true,unsafe:true,kind:'balcony'};
      s.surfaces.push(o);pairs.push({o,side,x0:x});
    }
    const [a,z]=pairs,gap=z.x0-a.x0-a.o.w;
    const tip={x:s.p.x+e.face*45,y:e.y-78};
    const q={owner:e,at:s.time,pairs,a,z,tip,knots:[a,z,tip],drawIn:clamp((gap-60)*.46,0,115),weight:0};
    for(const item of pairs)item.o.heldBy3=true;
    d.ties.push(q);e.plan.tie=q;
    placeThread(s,q,0);
  }
  function placeThread(s,q,weight){
    q.weight=weight;
    for(const item of q.pairs){
      const {o,x0,side}=item;
      const x=x0-side*weight*q.drawIn,dx=x-o.x;
      o.x=x;
      if(abs(dx)>.0001){
        if(s.p.surface===o)s.p.x+=dx;
        if(s.p.safe.surface===o)s.p.safe.x+=dx;
      }
      item.x=x+(side<0?o.w:0);item.y=o.y+clamp(q.owner.y-o.y-76,12,94);
    }
    q.sag=(1-weight)*62;
  }
  function freeThread(s,q){
    if(q.freeAt!=null)return;
    q.freeAt=s.time;q.from=q.weight;
  }
  function cutThread(s,q,tip){
    if(q.freeAt!=null)return;
    const e=q.owner;
    freeThread(s,q);emit(s,e,'snap',tip.x,tip.y);
    sim.wound(s,e,2,-e.face,90,'parry');
    if(e.hp>0)disrupt(s,e,.97);
  }
  function threads(s,d){
    for(let i=d.ties.length-1;i>=0;i--){
      const q=d.ties[i],e=q.owner;
      const closed=s.lockX!=null||e.fight!==d.fight;
      if(closed||e.hp<=0||e.plan?.tie!==q||!['windup','attack'].includes(e.action)||!available(s,e))freeThread(s,q);
      if(q.freeAt==null){
        const w=e.action==='attack'?1:ease((e.progress-.05)/.95);
        placeThread(s,q,w);
      }else{
        const u=closed?1:sat((s.time-q.freeAt)/.41);
        placeThread(s,q,q.from*(1-ease(u)));
        if(u===1){
          for(const item of q.pairs){
            delete item.o.heldBy3;
            if(!item.picked)retire(s,item.o);
          }
          d.ties.splice(i,1);
        }
      }
    }
  }

  // A missed needle stays where it hit. A missed rivet sets in the metal,
  // cools to blue, then carries a runner. Both have short, local lifetimes.
  function plant(s,q,x,y,wall){
    const d=s.foes3,dir=unit(q.vx);
    const pin={x:x-dir*(wall?34:0),y,hitY:y,dir,wall,kind:q.mortal,at:s.time,until:s.time+4.8,
      fight:q.source.fight,skin:'beam',mortal:true,anchor:true};
    // The sleeve lifts the eye clear of the ground for a tether swing,
    // or raises the step a boot's length above a low impact.
    const rise=pin.kind==='needle'?118:35;
    for(const b of s.surfaces){
      if(b.goneUntil||b.thin||pin.x<b.x||pin.x>b.x+b.w)continue;
      const top=deckY(b,pin.x);
      if(top>=y-8&&top<pin.y+rise)pin.y=top-rise;
    }
    if(pin.kind==='needle')s.level.hooks.push(pin);
    d.pins.push(pin);
    emit(s,q.source,'snap',pin.x,pin.y);
  }
  function fastener(s,q,dt){
    if(q.friendly||q.life<=0)return;
    const dir=unit(q.vx),dx=q.vx*dt,dy=q.vy*dt;
    let time=Infinity,wall=false;
    if((q.stopX-q.x)*dir<=abs(dx))time=sat((q.stopX-q.x)/dx);
    for(const b of s.surfaces){
      if(b.thin||b.goneUntil||max(q.x,q.x+dx)<b.x||min(q.x,q.x+dx)>b.x+b.w)continue;
      const gap=deckY(b,q.x)-q.y,next=deckY(b,q.x+dx)-q.y-dy;
      if(gap>=0&&next<0){
        const f=gap/(gap-next),x=q.x+f*dx;
        if(x>=b.x&&x<=b.x+b.w&&f<time){time=f;wall=false}
      }
      const edge=dir>0?b.x:b.x+b.w,t=(edge-q.x)/dx;
      if(t<0||t>1||t>time)continue;
      const y=q.y+dy*t;
      if(y<deckY(b,edge)-6||y>b.y+(b.solid??b.h))continue;
      wall=true;time=t;
    }
    if(time<=1){
      q.x+=dx*time;q.y+=dy*time;
      plant(s,q,q.x,q.y,wall);
      q.life=0;q.vx=q.vy=0;
    }
  }
  function pinStep(s,d){
    for(let i=d.pins.length-1;i>=0;i--){
      const a=d.pins[i];
      if(s.lockX!=null||s.time>=a.until||abs(a.x-s.p.x)>1320||a.fight!==d.fight){
        retire(s,a.b);unhook(s,a);d.pins.splice(i,1);continue;
      }
      if(a.kind==='rivet'&&!a.b&&s.time-a.at>=.44){
        const w=116;
        a.b={kind:'steel',x:a.x-w/2-(a.wall?a.dir*24:0),y:a.y-4,w,h:12,thin:true,unsafe:true};
        s.surfaces.push(a.b);
      }
    }
  }
  function fire(s,e,x,y,X,Y,speed,kind){
    e.aim=atan2(Y-y,X-x);
    shot(s,x,y,e.aim,speed,false,e);
    const q=s.shots.at(-1);
    q.mortal=kind;q.r=kind==='needle'?6:kind==='rivet'?8:11;
    if(kind==='needle'||kind==='rivet'){
      q.tick=fastener;
      q.stopX=x+unit(q.vx)*clamp(abs(X-x)+156,205,775);
    }
    emit(s,e,'fire',x,y,{aim:e.aim});
    return q;
  }

  // The Golden Horn. The magnet can carry cold armour as a second round.
  // Unhook the incandescent plate to send it up the same path instead.
  function magnet(s,e){
    const p=s.p,dir=e.face,d=s.foes3;
    const distance=clamp(abs(p.x-e.x)*.50,84,244);
    const q={x:e.x+dir*distance,y:e.y-185,at:s.time,hot:true,owner:e,fight:e.fight,
      skin:'beam',mortal:true,anchor:true};
    e.plan.hot=q;d.scrap.push(q);s.level.hooks.push(q);
  }
  function scrapStep(s,d){
    for(let i=d.scrap.length-1;i>=0;i--){
      const q=d.scrap[i];
      if(s.lockX!=null||q.fight!==d.fight||s.time-q.at>4.2){
        unhook(s,q);d.scrap.splice(i,1);continue;
      }
      if(!q.owner&&!q.hot){
        q.owner=s.enemies.find(o=>o.kind==='scrapper'&&o.hp>0&&o.action==='windup'&&
          o.fight===q.fight&&abs(o.x-q.x)<480&&abs(o.y-q.y)<214&&!o.plan.cold);
        if(q.owner){q.owner.plan.cold=true;q.reel=s.time;q.X=q.x;q.Y=q.y}
      }
      const e=q.owner;
      if(e&&(e.hp<=0||!available(s,e)||
        e.action!=='windup'&&e.action!=='attack'||q.hot&&q!==e.plan.hot)){
        unhook(s,q);d.scrap.splice(i,1);continue;
      }
      if(!e)continue;
      if(q.hot&&q.reel==null&&s.p.hook?.anchor===q&&s.p.hook.t>=s.p.hook.slack){
        q.reel=s.time;q.X=q.x;q.Y=q.y;
        unhook(s,q);emit(s,e,'zip',q.x,q.y);
      }
      if(q.reel!=null){
        const u=sat((s.time-q.reel)/(q.hot?.36:.54)),k=ease(u);
        const jaw=barrel(e,s.time);
        q.x=mix(q.X,jaw.x,k);q.y=mix(q.Y,jaw.y,k)-sin(u*PI)*96;
        if(u===1){
          if(q.hot){
            e.overheat=s.time;
            sim.wound(s,e,5,-e.face,110,'parry');
            if(e.hp>0)disrupt(s,e,1.7);
            emit(s,e,'pop',q.x,q.y,{skin:'weld'});
          }
          d.scrap.splice(i,1);
        }
      }
    }
  }

  // Body armour and the opening left by each attack
  function breakGlass(s,e){
    if(e.glass===false)return;
    e.glass=false;e.cracks={x:e.x+e.face*35,y:e.y-e.stats.height*.75,face:e.face,at:s.time};
    emit(s,e,'shatter',e.cracks.x,e.cracks.y);
  }
  function bury(e,depth){
    e.buried=depth;
    // The blade and bow collide with exactly the amount of armour above soil.
    e.stats.height=e.bodyHeight*(1-.78*depth);
  }
  function struck(s,e,amount,dir,push,source){
    const p=s.p,d=s.foes3||setup(s);
    if(e.kind==='ram'&&e.shield!==false){
      const exposed=source==='parry'||e.action==='stunned'||e.action==='recover'||
        dir===e.face||e.pin?.precise&&source==='bow'||source==='blade'&&
        (!p.ground||p.passSwing===p.swingId||p.riposteSwing===p.swingId);
      if(!exposed){
        // A player who misses the artillery can also chip it off by hand.
        e.chips=(e.chips||0)+amount;
        e.pin=null;e.guardAt=s.time;
        emit(s,e,'guard',e.x+e.face*41,e.y,{height:e.stats.height,blocked:true});
        if(e.chips<5)return 0;
        unshield(s,e);amount=max(1,amount-1);
      }else if(source==='parry'||e.pin?.precise&&source==='bow')unshield(s,e);
    }else if(e.kind==='facade'&&e.glass!==false){
      breakGlass(s,e);
      if(e.action==='windup')disrupt(s,e,.7);
    }else if(e.kind==='burrower'){
      if(e.openUntil>s.time||e.action==='recover')amount+=2;
      else if(e.buried>.45)amount=max(1,amount-1);
    }else if(e.kind==='halfprint'&&(e.print||0)<.57){
      e.jointAt=s.time;
      e.print=max(0,(e.print||0)-.22);amount+=2;
      emit(s,e,'snap',e.x+e.face*18,e.y-62);
    }else if(e.kind==='projector'&&dir===-e.face&&e.action==='windup'){
      amount++;e.fizzle=s.time;
    }else if(e.kind==='scrapper'&&source==='parry'){
      amount++;
    }
    if(e.kind==='riveter'&&!e.shed){
      e.shed=true;
      d.scrap.push({x:e.x+dir*42,y:deckY(e.surface,e.x)-12,at:s.time,hot:false,fight:e.fight});
    }
    return amount;
  }
  function shaded(s,p){
    return s.foes3.shadows.some(b=>abs(p.x-b.x)<b.w/2&&abs(p.y-b.y)<54);
  }
  function sound(s,x,y,kind,pipe){
    const d=s.foes3;
    if(!d||s.lockX!=null)return;
    if(!pipe&&d.noise?.pipe&&s.time-d.noise.at<1.06)return;
    d.noise={x,y,at:s.time,kind,pipe};
  }
  function ringPipe(s,q){
    if(s.time-(q.rang??-8)<.16)return;
    q.rang=s.time;
    sound(s,q.x,q.y,'pipe',q);
    s.emit('bell',{x:q.x,y:q.y,face:s.p.face,street:true});
  }
  function heard(s,e){
    const q=s.foes3.noise;
    if(!q||s.time-q.at>2.1||abs(q.x-e.x)>(q.pipe?830:660)||abs(q.y-e.y)>308)return null;
    return q;
  }
  function listen(s,e,dt){
    const q=heard(s,e);
    if(q&&q!==e.lastNoise){e.hears=q;e.earAt=s.time}
    if(!e.hears||s.time-e.hears.at>2.1){tread(e,dt,0);return}
    const target=e.hears,dx=target.x-e.x;
    e.face=unit(dx,e.face);
    if(abs(dx)<e.stats.reach&&!e.cooldown&&turn(s,e)){
      e.lastNoise=target;e.hears=null;
      warn(s,e,'lunge',{sound:target,reach:abs(dx)+50});
      locate(s,e,target.x+e.face*44);
    }else tread(e,dt,unit(dx)*min(e.stats.speed,max(0,abs(dx)-92)*3));
  }
  function locate(s,e,x){
    const k=e.plan;
    k.to=clamp(x,e.left,e.right);k.floor=deckY(e.surface,k.to);
    if(e.kind==='soundhound')e.range=abs(k.to-e.x)+44;
  }
  function marksman(e){
    return e.kind==='needle'||e.kind==='riveter';
  }
  function sight(s,e){
    const p=s.p,k=e.plan,sign=unit(p.x-e.x,e.face);
    e.face=sign;
    k.X=p.x;k.Y=p.y-80;
    e.aim=atan2(k.Y-e.y+80,k.X-e.x);
  }
  // The U magnet turns around its centre. Its two poles are 18 units apart,
  // exactly nine below that axis. Both the plate and the shot meet there.
  function magnetHead(t,a){
    const z=sin(t*3),angle=.19*z-.39*a;
    const x=-27+4*z-16*a,y=-68+1.7*z+23*a;
    return {x,y,angle,mouthX:x-9*sin(angle),mouthY:y+9*cos(angle)};
  }
  // Work from the hinge, then move out along the barrel. The same point
  // feeds the aim ray, flash and actual projectile, including the upward
  // adjustment of the riveter's wrist between its two shots.
  function barrel(e,time){
    const k=e.plan,u=e.progress,t=artTime(e,time),a=pose(e),dir=e.face;
    const h=e.bodyHeight||e.stats.height,needle=e.kind==='needle';
    let x,y,aim;
    const lift=e.kind==='riveter'&&e.action==='attack'?49*ease((u-.28)/.3):0;
    let X=k.X,Y=k.Y-lift;
    if(e.kind==='scrapper'){
      const m=magnetHead(t,a);
      x=e.x-dir*m.mouthX*h/95;y=e.y+m.mouthY*h/95;
      X=x+dir*max(70,dir*(X-x));
    }else{
      const scale=h/(needle?99:96),rot=-(needle?.16:.07)*a;
      const wave=sin((needle?2.7:4)*t),wx=needle?-10-9*a:-11-8*a,wy=needle?-7:-5;
      const shoulder=needle?-8*a:-4*a,hip=needle?-45+1.7*wave+5*a:-39+1.4*wave+2*a;
      const dx=shoulder+wx*cos(rot)-wy*sin(rot),dy=hip+wx*sin(rot)+wy*cos(rot);
      const len=(needle?32:36)*scale;
      // The back of the stock rises after each discharge. A close pass
      // never flips the muzzle backwards through its owner's chest.
      const kick=kickback(e,time),swing=kick*dir;
      const gx=e.x+scale*(-dir*dx*cos(swing)+dy*sin(swing));
      const gy=e.y+scale*(dy*cos(swing)+dir*dx*sin(swing));
      const distance=max((X-gx)*dir,len+25),angle=clamp(atan2(gy-Y,distance),-1.23,1.23);
      const native=needle?.6+.13*wave-.63*a:.1*wave-.24*a;
      const weight=e.action==='windup'?ease(u/.58):e.action==='attack'?1:1-ease(u/.8);
      aim=mix(native,angle,weight);
      x=gx+dir*len*cos(aim+kick);y=gy-len*sin(aim+kick);
      X=gx+dir*distance;Y=gy-distance*Math.tan(angle);
    }
    return {x,y,X,Y,aim};
  }
  function chase(e,dx,dt,space=70){
    const h=e.stats.speed;
    let want=clamp((abs(dx)-space)*4,0,h);
    if(abs(dx)<36&&e.right-e.left>205)want=-min(h*.74,(36-abs(dx))*5);
    tread(e,dt,unit(dx,e.face)*want);
  }
  function pursue(s,e,dt){
    const a=e.stats,p=s.p,dx=p.x-e.x,dy=p.y-e.y,d=abs(dx);
    const level=dy>-125&&dy<109;
    const k=e.kind;
    if(k==='soundhound'){listen(s,e,dt);return}
    if(abs(dx)>7)e.face=unit(dx,e.face);
    if(k==='beetle'){
      const floor=deckY(e.surface,e.x),want=floor-e.altitude+13*sin(s.time*2.8+e.seed);
      e.y=approach(e.y,want,dt*195);
      // Give the runner a clean landing at the far end of a long jump.
      // The beetle still offers its hook and can be cut on the approach.
      if(e.arrivedAt==null&&p.x>=e.surface.x&&p.x<=e.surface.x+e.surface.w&&
        d<a.reach+80&&(p.ground||p.vy<0))e.arrivedAt=s.time;
      if(d<a.reach&&dy>-55&&dy<317&&!e.cooldown&&s.time-e.arrivedAt>.32&&turn(s,e)){
        warn(s,e,'hook',{reach:d+57});
        locate(s,e,p.x+e.face*32);return;
      }
      const goal=e.arrivedAt==null?e.originX+30*sin(s.time*2+e.seed):clamp(p.x-e.face*211,e.originX-283,e.originX+283);
      tread(e,dt,clamp((goal-e.x)*2.1,-a.speed,a.speed));
      return;
    }
    if(k==='echo'){
      const r=s.foes3.record;
      if(r&&r!==e.copied&&s.time-r.at<2.35&&abs(r.x-e.x)<573&&abs(r.y-e.y)<235&&
         !e.cooldown&&turn(s,e)){
        e.copied=r;e.face=r.face;
        warn(s,e,'repeat',{record:r,reach:r.reach},.67);
        return;
      }
    }
    if(marksman(e)){
      if(!e.cooldown&&d<a.reach&&abs(dy)<255&&d>107){
        warn(s,e,'shot',{fired:0});sight(s,e);return;
      }
      if(d<119&&level&&!e.cooldown&&turn(s,e)){
        warn(s,e,'slash',{step:22,blade:97,reach:119},.43);return;
      }
      chase(e,dx,dt,270);return;
    }
    if(k==='lamplighter'&&s.time<(e.darkUntil||0)){
      if(d<144&&level&&!e.cooldown&&turn(s,e))
        warn(s,e,'slash',{step:39,blade:103,reach:142},.55);
      else chase(e,dx,dt);
      return;
    }
    if(k==='facade'&&!e.glass&&s.time-(e.cracks?.at??-4)>1.7)e.glass=true;
    const blade=k==='halfprint'?76+e.print*48:k==='echo'?111:116;
    const step=k==='halfprint'?39+e.print*22:k==='echo'?68:74;
    const range=k==='halfprint'?blade+step:a.reach;
    if(d<range&&!e.cooldown&&(level||k==='lamplighter'&&abs(dy)<174||k==='spool'&&dy>-210&&dy<60)&&turn(s,e)){
      switch(k){
        case 'ram':{
          const end=clamp(e.x+e.face*760,e.left,e.right);
          warn(s,e,'rush',{to:end,walls:0,reach:abs(end-e.x)+79});
          break;
        }
        case 'spool':
          warn(s,e,'stitch',{});cinch(s,e);break;
        case 'scrapper':
          warn(s,e,'magnet',{fired:0});magnet(s,e);sight(s,e);break;
        case 'projector':
          warn(s,e,'screen',{reach:326});break;
        case 'facade':
          warn(s,e,'glass',{});locate(s,e,p.x+e.face*58);break;
        case 'burrower':
          warn(s,e,'root',{});locate(s,e,p.x);break;
        case 'lamplighter':
          warn(s,e,'light',{X:p.x,Y:p.y,bright:!shaded(s,p)});break;
        default:
          warn(s,e,'slash',{step,blade,reach:step+blade});
      }
      return;
    }
    if(k==='burrower'){
      bury(e,approach(e.buried,d>range||e.cooldown<=0?.76:0,dt*2.3));
    }
    if(k==='ram'){
      // Stay beyond the breach until the runner is close enough to bait it.
      for(const q of s.foes3.walls)if(q.hp&&abs(q.y-e.y)<65&&
        (q.x-e.x)*e.face>0&&(q.x-e.x)*e.face<127){tread(e,dt,0);return}
    }
    chase(e,dx,dt,k==='spool'?203:k==='lamplighter'?267:k==='projector'?225:79);
  }
  function prepare(s,e,dt){
    const t=e.progress,k=e.plan,p=s.p;
    e.walk3=approach(e.walk3,0,dt*9);
    if(e.move==='hook'&&t<.51){
      locate(s,e,p.x+e.face*32);
    }else if(e.move==='glass'&&t<.45){
      locate(s,e,p.x+e.face*58);
    }else if(e.move==='root'){
      if(t<.55)locate(s,e,p.x);
      bury(e,approach(e.buried,.90,dt*3.6));
      const dest=approach(e.x,k.to,dt*max(525,abs(k.to-e.x)/max(.09,e.duration-e.actionTime)));
      gait(e,dest,dt);
    }else if(e.move==='lunge'&&t<.55){
      const q=heard(s,e);
      if(q&&q!==k.sound){
        k.sound=q;e.lastNoise=q;e.face=unit(q.x-e.x,e.face);
        locate(s,e,q.x+e.face*44);
      }
    }else if((e.move==='shot'||e.move==='magnet')&&t<.54){
      sight(s,e);
    }else if(e.move==='stitch'&&t<.45){
      k.tie.tip.x=p.x+e.face*45;
    }else if(e.move==='light'){
      if(t<.48){k.X=p.x;k.Y=p.y}
      k.bright=p.ground&&!shaded(s,p)&&abs(p.x-k.X)<49&&abs(p.y-k.Y)<40;
    }
    if(t<1)return;
    k.x=e.x;k.y=e.y;
    let span=e.stats.duration;
    switch(e.move){
      case 'rush':span=max(.43,abs(k.to-e.x)/708);emit(s,e,'bound');break;
      case 'glass':breakGlass(s,e);e.leaping=true;emit(s,e,'bound');break;
      case 'hook':case 'lunge':e.leaping=true;emit(s,e,'bound');break;
      case 'root':e.leaping=true;emit(s,e,'foeLand',e.x,e.y,{power:.9,surface:e.surface.kind});break;
      case 'stitch':emit(s,e,'snap',e.x,e.y-70);break;
      case 'screen':emit(s,e,'fire',e.x+e.face*53,e.y-80);break;
      case 'repeat':case 'slash':emit(s,e,'swipe',e.x,e.y-88,{move:e.move});break;
    }
    e.swingTime=span;
    action(e,'attack',span);
  }
  function attack(s,e,dt){
    const k=e.plan,p=s.p,u=e.progress,face=e.face;
    let rest=.52;
    switch(e.move){
      case 'rush':{
        const old=e.x,run=u<.25?u*u*2:(u-.125);
        gait(e,mix(k.x,k.to,run/.875),dt);
        e.vx=(e.x-old)/dt;
        for(const q of s.foes3.walls){
          if(!q.hp||abs(q.y-e.y)>76||(q.x-old)*face< -q.w*.5||(q.x-e.x)*face>84+q.w*.5)continue;
          batter(s,q,face,3,e);
        }
        const f=(p.x-e.x)*face;
        if(u>.09&&f>-22&&f<(e.shield===false?84:115)&&p.y>e.y-121&&p.y<e.y+85)touch(s,e);
        if(u===1){
          emit(s,e,'paws',e.x,e.y,{hard:true});
          e.landAt=s.time;
          if(!e.connected)e.openBack=s.time+1.21;
        }
        rest=.92;
        break;
      }
      case 'lunge':case 'hook':case 'glass':{
        const fly=e.move==='hook',hound=e.move==='lunge';
        gait(e,mix(k.x,k.to,ease(u/.92)),dt);
        const height=hound?51:fly?28:37;
        e.y=mix(k.y,k.floor-(fly?29:0),ease(u/.82))-height*sin(PI*u);
        e.vx=(k.to-k.x)/e.duration;
        const f=(p.x-e.x)*face,dy=p.y-e.y;
        // Only the hanging claw reaches the far end of the dive. Let
        // boots clear it before the beetle's higher shell passes under.
        const top=fly?65-max(0,f-50):80;
        if(u>.14&&u<.91&&f>-22&&f<(hound?84:79)&&dy>-top&&dy<105)touch(s,e);
        if(u===1&&e.action==='attack'){
          if(!e.connected)e.openBack=s.time+.94;
          if(!fly)e.landAt=s.time;
          if(hound&&k.sound.pipe&&abs(k.sound.x-e.x)<96){
            emit(s,e,'bell',e.x,e.y,{street:true});
            e.leaping=false;disrupt(s,e,1.35);return;
          }
          if(!fly)emit(s,e,'paws');
        }
        rest=fly?.56:.69;break;
      }
      case 'stitch':{
        const {a,z,tip}=k.tie;
        const f=sat((p.x-a.x)/max(1,z.x-a.x)),y=mix(a.y,z.y,f);
        if(u<.57&&p.x>min(a.x,tip.x)-17&&p.x<max(z.x,tip.x)+17&&p.y>y-5&&p.y<y+129)touch(s,e,unit(p.x-e.x,face));
        rest=.63;break;
      }
      case 'shot':case 'magnet':{
        const riv=e.kind==='riveter',mag=e.move==='magnet',again=riv||mag&&k.cold;
        if(!k.fired&&u>=.16||again&&k.fired===1&&u>=.68){
          const {x,y,X,Y}=barrel(e,s.time);
          const kind=riv?'rivet':mag?'slag':'needle';
          fire(s,e,x,y,X,Y,riv?488:mag?445:583,kind);
          e.firedAt=s.time;k.fired++;e.launched=!again||k.fired===2;
        }
        rest=mag?.84:.55;break;
      }
      case 'screen':{
        const dx=(p.x-e.x)*face,dy=p.y-e.y;
        if(u>.15&&u<.54&&dx>24&&dx<k.reach&&dy>-102&&dy<60)touch(s,e);
        rest=.64;break;
      }
      case 'repeat':{
        const r=k.record,dy=p.y-r.y,dx=(p.x-r.x)*r.face;
        if(r.bow&&!e.launched&&u>.2){
          e.launched=true;
          fire(s,e,r.x,r.y-114,r.x+cos(r.aim)*500,r.y-114+sin(r.aim)*500,475,'memory');
        }else if(!r.bow&&u>.18&&u<.61&&dx>-26&&dx<r.reach+18&&dy>-131&&dy<78)touch(s,e,r.face);
        rest=.8;break;
      }
      case 'root':{
        const rise=ease(u/.25);
        bury(e,.9*(1-rise));
        e.y=k.y-54*sin(u*PI);
        if(u>.18&&u<.68&&abs(p.x-e.x)<79&&p.y>e.y-108&&p.y<e.y+83)touch(s,e,unit(p.x-e.x,face));
        if(u===1){e.openUntil=s.time+1.18;e.landAt=s.time}
        rest=1.01;break;
      }
      case 'light':{
        const can=p.ground&&!p.hook&&p.action!=='dash'&&abs(p.x-k.X)<49&&abs(p.y-k.Y)<40&&!shaded(s,p);
        if(!can)k.bright=false;
        if(k.bright&&u<.70){
          if(!k.tied){k.tied=s.time;emit(s,e,'snare',k.X,k.Y-8)}
          p.vx=0;p.x=clamp(p.x,k.X-32,k.X+32);
          if(u>=.47)touch(s,e);
        }
        rest=.81;break;
      }
      case 'slash':{
        gait(e,k.x+face*k.step*ease(u/.57),dt);
        const dx=(p.x-e.x)*face,dy=p.y-e.y;
        if(u>.22&&u<.58&&dx> -15&&dx<k.blade&&dy> -105&&dy<59)touch(s,e);
        break;
      }
    }
    if(u===1&&e.action==='attack')recover(e,rest);
  }

  // Blade, bow and hook interactions
  // A cut is recorded at the instant its steel is live. A miss is still
  // a memory. Only a subsequent swing may replace it.
  function cut(s,p,c){
    const d=s.foes3;
    if(!d||s.lockX!=null)return;
    if(p.swingId!==d.swing){
      d.swing=p.swingId;
      if(s.index===18)d.record={x:p.x,y:p.y,face:p.face,at:s.time,reach:c.reach,type:c.type||'cut'+p.combo};
      sound(s,p.x,p.y-66,'blade');
    }
    const reaches=(o,r=23)=>{
      const gap=(o.x-p.x)*p.face,high=p.y-o.y;
      return gap>=-r&&gap<=c.reach+r&&high>-r&&high<164+r;
    };
    for(const q of d.walls){
      if(!q.hp||q.swing===p.swingId||!reaches({x:q.x,y:q.y-q.h*.52},q.w*.53))continue;
      q.swing=p.swingId;
      batter(s,q,p.face,c.charged||p.combo===3?3:1);
    }
    for(const q of d.ties)if(q.freeAt==null&&q.weight>.54){
      const tip=q.knots.find(o=>reaches(o));
      if(tip)cutThread(s,q,tip);
    }
    for(const q of d.pipes)if(q.swing!==p.swingId&&reaches(q,29)){
      q.swing=p.swingId;ringPipe(s,q);
    }
  }
  function lamp(e,time){
    const a=pose(e),lag=pose(e,.165),s=e.stats.height/101,t=artTime(e,time);
    const sway=sin(t*2.1),swing=.052*sway-.205*(a-lag)+.022*lag;
    return {x:e.x+e.face*s*(30+10*a+35*sin(swing)),y:e.y+s*(-80+1.6*sway-16*a+35*cos(swing))};
  }
  function snuff(s,e,tip,q){
    emit(s,e,'snap',tip.x,tip.y);
    e.pin=null;e.darkUntil=s.time+2.15;
    sim.wound(s,e,q.heavy?6:3,unit(q.vx),165,'bow');
    if(e.hp>0)disrupt(s,e,1.04);
  }
  function targets(s,visit){
    const d=s.foes3;
    for(const a of d.ties)if(a.freeAt==null&&a.weight>.35)
      for(const tip of a.knots)visit(tip,24,'thread',a);
    for(const pipe of d.pipes)visit(pipe,29,'pipe');
    if(s.index===20)for(const e of s.enemies)if(e.kind==='lamplighter'&&!e.hidden&&
      e.hp>0&&s.time>=(e.darkUntil??0)&&abs(e.x-s.p.x)<948)visit(lamp(e,s.time),32,'lamp',e);
    for(const q of d.walls)if(q.hp)visit({x:q.x,y:q.y-q.h*.5},q.w*.55,'wall',q);
  }
  function aim(s){
    if(!s.foes3||s.lockX!=null)return null;
    const p=s.p;
    let result=null,best=Infinity;
    targets(s,(o,r,kind)=>{
      const dx=(o.x-p.x)*p.face,dy=abs(o.y-p.y+114);
      if(dx<10||dx>740||dy>360)return;
      const cost=dx+dy*.55+(kind==='wall'?160:0);
      if(cost<best){best=cost;result=o}
    });
    return result;
  }
  function arrow(s,q,span,near){
    if(!s.foes3||s.lockX!=null)return false;
    const speed2=q.vx*q.vx+q.vy*q.vy;
    if(!speed2)return false;
    let hit=null;
    targets(s,(tip,r,type,owner)=>{
      const dx=tip.x-q.x,dy=tip.y-q.y;
      const back=clamp(-(dx*q.vx+dy*q.vy)/speed2,0,span);
      const y=dy+q.vy*back;
      if(type==='wall'){
        if(abs(dx+q.vx*back)>r||abs(y)>owner.h*.5)return;
      }else if((dx+q.vx*back)**2+y*y>r*r)return;
      if(back<span-near&&!q.fixture)return;
      if(!hit||hit.back<back)hit={tip,back,type,owner};
    });
    if(!hit)return false;
    const {tip,type,owner}=hit;
    if(type==='thread')cutThread(s,owner,tip);
    else if(type==='lamp')snuff(s,owner,tip,q);
    else if(type==='pipe')ringPipe(s,tip);
    else batter(s,owner,unit(q.vx),q.heavy?3:1);
    return true;
  }
  function step(s,dt){
    const d=s.foes3;
    if(!d)return;
    // The arena opens immediately after this step. Retire the last volley
    // before the projectile pass, even when the last guard fell this tick.
    const a=s.arena;
    d.fight=a?.n;
    if(a&&a.wave===a.plan.length-1&&!s.enemies.some(e=>e.fight===a.n&&e.hp>0&&!e.removed))d.fight=undefined;
    for(let i=s.shots.length-1;i>=0;i--){
      const q=s.shots[i];
      if(q.mortal&&(s.lockX!=null||q.source.fight!==d.fight))s.shots.splice(i,1);
    }
    threads(s,d);pinStep(s,d);scrapStep(s,d);
    if(s.lockX!=null)return;
    const p=s.p;
    if(s.index===18||s.index===19){
      const dash=p.action==='dash';
      if(!p.hook&&p.ground&&(p.stridePx-d.stride>101||p.landTime<d.land||dash&&!d.lastDash)){
        sound(s,p.x,p.y,'step');d.stride=p.stridePx;
      }
      d.land=p.landTime;d.lastDash=dash;
      for(const q of s.shots)if(q.kind==='arrow'&&q.trail===0){
        if(s.index===18)d.record={x:q.x-cos(q.a)*63,y:q.y-sin(q.a)*63+114,face:p.face,
          at:s.time,bow:true,aim:q.a,reach:396};
        else sound(s,p.x,p.y-80,'bow');
      }
    }
    if(s.index===20)for(const e of s.enemies)if(e.kind==='halfprint'&&e.hp>0&&!e.hidden&&
      abs(p.x-e.x)<664&&abs(p.y-e.y)<310&&s.time-(e.jointAt??-5)>.47)
        e.print=min(1,(e.print||0)+dt/4.3);
  }

  // Rendering and street furniture
  // The lacquer, brass edges and cold highlights follow the portrait plates.
  // Effects are local paths, with no filters or per-frame bitmap allocation.
  const ink='#100f22',brass='#cf7a36',gold='#ffcd76',ivory='#fff4d5',
    ice='#7dfaff',red='#ff4568',orchid='#da98ff',jade='#87ffd4',firelight='#ff8642';
  const muted=!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  function pen(c,x,y,X,Y,h,w=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.strokeStyle=h;c.stroke();
  }
  function link(c,x,y,X,Y,h=gold,w=2){
    pen(c,x,y,X,Y,ink,w+2.5);pen(c,x,y,X,Y,h,w);
    if(w>2)pen(c,x,y-.5,X,Y-.5,ivory,.85);
  }
  function oval(c,x,y,r,h,fill,edge,w=1,rotation=0){
    c.beginPath();c.ellipse(x,y,max(.01,r),max(.01,h),rotation,0,TAU);
    if(fill){c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  }
  function poly(c,h,edge,w,...xy){
    c.beginPath();c.moveTo(xy[0],xy[1]);
    for(let j=2;j<xy.length;j+=2)c.lineTo(xy[j],xy[j+1]);
    c.closePath();
    if(h){c.fillStyle=h;c.fill()}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  }
  function wet(c,x,y,X,Y,...swatches){
    const g=c.createLinearGradient(x,y,X,Y);
    swatches.forEach((color,n)=>g.addColorStop(n/(swatches.length-1),color));
    return g;
  }
  function halo(c,x,y,r,h,power=.7){
    if(!(r>.1&&power>.001))return;
    const g=c.createRadialGradient(x,y,.1,x,y,r);
    g.addColorStop(0,h+'cb');g.addColorStop(.42,h+'5b');g.addColorStop(1,h+'00');
    const a=c.globalAlpha;c.globalAlpha=a*sat(power);c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=a;
  }
  function stud(c,x,y,r,h=gold){
    oval(c,x,y,r,r,ink,brass,1.15);
    oval(c,x,y,r*.62,r*.62,h);
    oval(c,x-r*.2,y-r*.25,r*.25,r*.25,ivory);
  }
  function flare(c,x,y,r,h){
    halo(c,x,y,2*r,h);
    poly(c,ivory,h,1,x-r,y,x-2,y-2,x,y-r*1.3,x+2,y-2,x+r,y,x+2,y+2,x,y+r*1.3,x-2,y+2);
  }
  function wave(c,x,y,r,flat,h,weight=1){
    c.save();c.globalAlpha*=sat(weight);
    oval(c,x,y,r,r*flat,null,ink,4);oval(c,x,y,r,r*flat,null,h,1.85);c.restore();
  }
  function wheel(c,x,y,r,tint,u){
    c.save();c.translate(x,y);c.rotate(u);
    for(let j=0;j<8;j++){
      c.rotate(PI/4);
      poly(c,brass,ink,1,-r*.23,-r*.5,-r*.17,-r*1.09,r*.17,-r*1.09,r*.23,-r*.5);
    }
    oval(c,0,0,r*.8,r*.8,ink,gold,1.42);stud(c,0,0,r*.45,tint);c.restore();
  }
  function lightLine(c,x,y,X,Y,h,w=1.7){
    pen(c,x,y,X,Y,ink,w+3);pen(c,x,y,X,Y,h+'52',w+7);
    pen(c,x,y,X,Y,h,w+1.2);pen(c,x,y,X,Y,ivory,w*.58);
  }
  function arcs(c,x,y,r,h,t){
    c.save();c.translate(x,y);
    for(const dir of [-1,1]){
      c.scale(-1,1);
      for(let j=0;j<2;j++){
        const u=(t+j*.5)%1,R=r*(.42+.58*u);
        c.globalAlpha=.82*(1-u);
        c.beginPath();c.arc(0,0,R,-.78,.78);c.lineWidth=4;c.strokeStyle=ink;c.stroke();
        c.lineWidth=1.8;c.strokeStyle=h;c.stroke();
      }
    }
    c.restore();
  }
  // Rubble follows a ballistic arc and skids to a stop at the foot of the wall.
  function chips(c,x,y,deck,h,w,age,dir,glass=false){
    if(!(age>=0&&age<1.02))return;
    c.save();
    c.globalAlpha*=1-ease((age-.59)/.42);
    const n=muted?6:glass?17:23;
    for(let i=0;i<n;i++){
      const ax=sin(i*143.2),k=i%7/7,oy=y-h*(.2+.8*k);
      const t=max(0,age-(i%4)*.019),v=118+144*(.5+.5*cos(i*2));
      const tx=x+ax*w*.43+dir*t*(106+ax*168)*(muted?.42:1);
      const ty=oy-v*t+876*t*t;
      const dy=ty>deck?deck-max(0,16*sin((ty-deck)/29))*sat(1-(ty-deck)/130):ty;
      const r=(glass?4:7)*(1+.51*ax);
      c.save();c.translate(tx,dy-r*.36);c.rotate(i+.5*dir*t*(3+ax*12));
      if(glass){
        poly(c,'#70d5f18c','#daffff',1,-1,-2*r,r,.4*r,-r,1.8*r);
      }else{
        poly(c,i%2?'#644157':'#986359',ink,1.4,-r,-r*.5,r*.6,-r*.85,r,0,r*.72,r*.72,-r*.93,r*.53);
        pen(c,-r,-r*.5,r*.6,-r*.85,'#e5ab84',1.2);
      }
      c.restore();
    }
    c.restore();
  }
  function barrier(c,q,t){
    const w=q.w/2,h=q.h,age=t-(q.at??-5);
    if(!q.hp){chips(c,q.x,q.y,q.y,h,w*2,age,q.face);return}
    c.save();c.translate(q.x+sin(age*62)*sat(1-age/.2)*2,q.y);
    oval(c,0,2,w+20,5,'#110d29a0');
    const rows=Math.ceil(h/22),rh=h/rows;
    const brick=wet(c,-w,0,w,0,'#985657','#cf9172','#83505b','#533246','#342239');
    for(let j=0;j<rows;j++){
      const y=-j*rh,a=j%3,b=4*sin(j*23.2);
      const offset=a===0?1:a===1?-2:0;
      poly(c,brick,ink,2.4,-w+offset,y,-w-1,y-rh+1,-w+4,y-rh,w+offset,y-rh,w+2,y-3,w-1,y);
      pen(c,-w+3,y-rh+2,w-1,y-rh+2,'#ffd59b',1.33);
      if(a!==1)pen(c,b*2,y-rh+2,b*2-2,y,ink,2.1);
      for(let i=0;i<8;i++){
        const x=w*.83*sin(i*1.66+j),yy=y-rh*(.24+.51*(.5+.5*cos(i*3+j)));
        pen(c,x,yy,x+2.2,yy-.55,i%2?'#ffda942e':'#270f2370',1.2);
      }
    }
    for(const side of [-1,1]){
      const x=side*(w-5);
      pen(c,x,0,x,-h,ink,6);pen(c,x,0,x,-h,'#685068',3.5);
      pen(c,x-1,0,x-1,-h,'#f1ac66',.95);
    }
    for(const y of [-h+9,-h*.52,-12]){
      poly(c,wet(c,0,y-7,0,y+7,'#efb86d','#82402e','#482639','#ea9548'),ink,2,
        -w-4,y+6,-w-4,y-6,w+4,y-6,w+4,y+6);
      for(const side of [-1,1])stud(c,side*(w-4),y,3.3);
    }
    // The same forked fracture opens on both blocks as on the ram's shield.
    const X=[-6,1,-4,7,-3,5,-5,2],Y=[-h,-h*.85,-h*.74,-h*.66,-h*.48,-h*.39,-h*.27,-4];
    for(let i=1;i<X.length;i++)link(c,X[i-1],Y[i-1],X[i],Y[i],q.hp===3?gold:ivory,1.38+(3-q.hp)*.51);
    for(const dir of [-1,1]){
      link(c,-3,-h*.48,dir*13,-h*(.5+dir*.08),brass,1.48);
      link(c,dir*13,-h*(.5+dir*.08),dir*w,-h*(.51+dir*.1),gold,1.4);
    }
    wheel(c,0,-h*.51,11,firelight,.19);
    halo(c,0,-h*.51,23+sin(t*4)*4,firelight,.53);
    c.restore();
  }
  function pipe(c,o,t){
    const age=t-(o.rang??-4),swing=sin(47*age)*sat(1-age/.95);
    const foot=o.depth;
    c.save();c.translate(o.x,o.y+foot);
    oval(c,8,0,52,5,'#080d22ac');
    c.rotate(.018*swing);c.translate(0,-foot);
    const bronze=wet(c,-14,0,14,0,'#442432','#a59260','#c29f6c','#7c4738','#302137');
    // Smaller return pipe with a pair of elbows and a buried flange.
    for(const [h,w] of [[ink,16],['#754532',12],['#b67849',6],['#50434b',3]]){
      c.beginPath();c.moveTo(12,-28);c.lineTo(21,-28);
      c.quadraticCurveTo(33,-28,33,-17);c.lineTo(33,foot-4);
      c.strokeStyle=h;c.lineWidth=w;c.stroke();
    }
    link(c,9,27,33,27,'#64565d',7);
    for(const y of [-13,27,foot-40,foot-6]){
      link(c,25,y,41,y,'#975f49',5);stud(c,33,y,3.4);
    }
    c.fillStyle=ink;c.fillRect(-15,-45,30,foot+44);
    c.fillStyle=bronze;c.fillRect(-13,-45,26,foot+42);
    for(let i=0;i<23;i++){
      const y=-35+((i*134.73)%(foot+21)),x=sin(i*159)*9;
      pen(c,x,y,x-3,y+2,i%2?'#2b12246b':'#e9de8157',1.3);
    }
    for(const y of [-42,-29,26,foot-39,foot-7]){
      poly(c,bronze,ink,1.9,-17,y,-17,y-8,17,y-8,17,y);
      pen(c,-16,y-7,16,y-7,gold,1);
    }
    link(c,-21,foot-4,24,foot-4,'#80513f',7);
    for(const side of [-1,1])stud(c,side*17,foot-6,3);
    oval(c,0,-50,17,6,ink,brass,2.2);
    for(let i=0;i<6;i++){
      const x=(i%2?-1:1)*(16+5*sin(i*3)),y=foot-7;
      pen(c,x,y,x+7*sin(i*6.6),y-5-i*1.75,'#475f32',2.1);
    }
    oval(c,0,0,22,22,'#242036',ink,3);
    wheel(c,0,0,20,jade,age>1?.41:.41+swing*.15);
    halo(c,0,0,40,jade,.45);
    for(const side of [-1,1]){
      const f=side*25;
      link(c,f,0,f+6*side,-6,jade,1.5);link(c,f,0,f+6*side,6,jade,1.5);
    }
    if(age<1.4){
      for(let j=0;j<3;j++){
        const u=sat((age-j*.15)/1.08);if(u>0)wave(c,0,0,22+u*83,.82,jade,1-u);
      }
    }
    c.restore();
  }
  function boat(c,o,p,t){
    const w=o.w/2,inside=abs(p.x-o.x)<w&&abs(p.y-o.y)<54;
    c.save();c.translate(o.x,o.y);
    // Fishing skiff in its cradle. A pennant over the folded sail catches
    // the sea breeze and the illuminated line marks the shelter exactly.
    const hull=wet(c,0,-122,0,-48,'#f5c079','#9e5040','#ad3536','#501f39','#171830');
    poly(c,'#091426ca',null,0,-w+8,-85,w*.64,-86,w,2,-w,2);
    const post=w*.68;
    for(const x of [-post,post]){
      link(c,x,-3,x,-91,'#774540',9);
      link(c,x,-4,x*.53,-55,'#55323f',7);
      for(let j=0;j<3;j++)link(c,x-9,-6-j*4,x+9,-5-j*4,'#98694b',2);
      stud(c,x,-30,3.1);
    }
    link(c,-w-15,-74,-w-14,-124,'#85463a',5);
    poly(c,hull,ink,2,-w-18,-87,-w-10,-83,-w-13,-45,-w-30,-42,-w-29,-68);
    const m=-w*.28,flutter=sin(4*t)*2;
    link(c,m,-92,m+4,-175,'#694837',4);
    pen(c,m+3,-162,w+19,-108,ink,1.5);pen(c,m+3,-162,-w-10,-102,ink,1.4);
    poly(c,'#bd3546',ink,1.4,m+3,-172,m-15,-171,m-37,-167+flutter,m-25,-162,m-36,-155+flutter,m+3,-159);
    poly(c,'#827b71',ink,1.7,m-6,-154,m+17,-119,m+54,-101,m+5,-93,m-8,-102);
    pen(c,m-2,-147,m+10,-99,'#dec493',2.2);
    for(let j=0;j<4;j++)link(c,m-8,-119+j*5,m+13+j*4,-123+j*5,'#663b37',1.2);
    link(c,26,-94,w+5,-135,'#915643',3);
    poly(c,'#bd8255',ink,1.6,w-11,-130,w+15,-146,w+23,-136,w-7,-124);
    c.beginPath();c.moveTo(-w-12,-106);c.quadraticCurveTo(14,-85,w+38,-119);
    c.quadraticCurveTo(w+3,-54,w*.54,-52);c.quadraticCurveTo(0,-45,-w+13,-55);
    c.closePath();c.fillStyle=hull;c.fill();c.strokeStyle=ink;c.lineWidth=3;c.stroke();
    for(let j=0;j<5;j++){
      const y=-106+j*10;
      c.beginPath();c.moveTo(-w-12+j*5,y);
      c.quadraticCurveTo(12,y+18-j*2,w+36-j*(10+j*.7),y-11+j*2);
      c.strokeStyle=j===1?'#d6caa9':j===0?'#ffc07c':j===3?'#181e32':'#431c2c';
      c.lineWidth=j===1?5:j===3?6:1.8;c.stroke();
    }
    for(let j=-3;j<=3;j++)stud(c,w*j*.28,-68-j*j*.34,2.02);
    for(const x of [-post,post]){
      link(c,x,-99,x+2,-52,'#c59062',2.1);
      const X=x+8,Y=-80;
      oval(c,X,Y,13,13,'#28223a',ink,2);oval(c,X,Y,6,6,'#6e2634',ink,1.35);
      pen(c,X-10,Y+2,X-8,Y+6,'#997873',1.42);stud(c,x,-96,2.6);
    }
    const water=wet(c,-w,0,w,0,'#5ac2c755','#060b20','#030b20','#071427','#70ccdc55');
    oval(c,0,0,w,12,water,inside?ivory:ice,1.6);
    for(const sign of [-1,1]){
      link(c,sign*w,-4,sign*w,-19,ice,1.9);
      link(c,sign*w,-18,sign*(w-6),-12,ice,1.9);
    }
    if(inside)wave(c,0,0,w*(.84+sin(t*3)*.06),.11,ivory,.6);
    c.restore();
  }

  // The moving plates
  const artTime=(e,time)=>time+(e.seed||0)*.31;
  function kickback(e,t){
    if(e.move!=='shot'||e.action!=='attack'||e.firedAt==null)return 0;
    const u=sat((t-e.firedAt)/.24);
    return (e.kind==='riveter'?.088:.052)*sin(PI*u)*(1-u)*1.64;
  }
  // Pairs of seconds and joint displacement from the seven machine studies.
  // A raised guard can stretch the anticipation, never the contact frame.
  const motion={
    ram:[0,0,.18,.13,.32,1,.54,.95,1.06,0],beetle:[0,0,.11,.1,.27,1,.36,.93,.59,.26,.8,0],
    spool:[0,0,.36,.62,.66,1,.93,.51,1.44,0],needle:[0,0,.26,.19,.35,1,.44,.88,.81,0],
    riveter:[0,0,.22,.36,.33,1,.54,.22,.66,.92,1.23,0],scrapper:[0,0,.39,.56,.77,1,1.03,.96,1.4,0],
    ticket:[0,0,.2,.23,.34,1,.49,.88,1,0],projector:[0,0,.32,.65,.47,1,.9,.9,1.22,0],
    facade:[0,0,.24,.29,.4,1,.61,.83,1.1,0],echo:[0,0,.3,.16,.41,1,.53,.98,.94,0],
    soundhound:[0,0,.18,.17,.38,1,.55,.85,.97,0],burrower:[0,0,.31,.29,.47,.81,.66,1,1.31,0],
    lamplighter:[0,0,.3,.67,.5,1,.98,.86,1.55,0],halfprint:[0,0,.26,.22,.35,.28,.51,1,.64,.83,1.14,0]
  };
  function pose(e,lag=0){
    if(e.action!=='attack'&&e.action!=='windup'&&e.action!=='recover')return 0;
    const curve=motion[e.kind],peak=curve.indexOf(1)-1;
    const first=curve[peak],hold=curve[curve.length-4],end=curve[curve.length-2];
    const wind=e.tellTime||e.stats.wind||.65,span=e.swingTime||e.stats.duration||.39;
    const ant=curve[peak-2]+(first-curve[peak-2])*(e.move==='slash'?.09:.37);
    let u=e.actionTime-lag;
    if(e.action==='windup')u-=wind;
    else if(e.action==='recover')u+=span;
    let v=0;
    const hit=e.move==='slash'?.30:e.move==='hook'?.64:e.move==='root'?.53:.16;
    if(u<0)v=sat(1+u/wind)*ant;
    else if(u<span*hit)v=mix(ant,first,u/(span*hit));
    else if(u<span){
      // Match the second wrist extension to the second rivet coming out.
      const finish=e.kind==='riveter'&&e.move==='shot'?.68:1;
      v=mix(first,hold,sat((u/span-hit)/(finish-hit)));
    }
    else v=mix(hold,end,sat((u-span)/(e.recovery||.55)));
    for(let i=2;i<curve.length;i+=2)if(v<=curve[i]){
      return mix(curve[i-1],curve[i+1],ease((v-curve[i-2])/(curve[i]-curve[i-2])));
    }
    return 0;
  }
  // The turn has a front view, including when the runner reverses twice.
  // Only the renderer needs this state. The direction of a live attack
  // is fixed by the simulation before the first active frame.
  const pivots=new WeakMap();
  function facing(e,t){
    let s=pivots.get(e);
    if(s&&e.action==='dead'){
      // A cut can cross the feet in the middle of a turn. Keep the side
      // the player actually struck while the chest rolls out of frontal.
      if(s.stop==null)s.stop=s.turn;
      s.turn=s.stop*(1-ease((e.actionTime||0)/.116));s.at=t;
      return s;
    }
    if(!s||t-s.at>.25||t<s.at){
      s={to:e.face,shown:e.face,at:t,start:t-1,span:.183,turn:0};pivots.set(e,s);
    }
    if(e.face!==s.to){
      const prev=sat((t-s.start)/s.span);
      s.span=e.action==='windup'?clamp(e.duration-e.actionTime,.08,.183):.183;
      s.start=t-(1-prev)*s.span;s.to=e.face;
    }
    if(e.action==='attack'||e.action==='dead'||e.fling)s.start=t-1;
    const u=sat((t-s.start)/s.span);
    s.at=t;s.shown=u<.5?-s.to:s.to;s.turn=ease(1-abs(2*u-1));
    return s;
  }
  function options(e,f,time){
    const a=e.action,u=e.progress||0;
    const brace=a==='windup'?ease(u/.92):a==='attack'?1-ease(u/.30):0;
    const air=e.air?sin(PI*sat(e.air.u)):e.fling||e.drop3?1:e.leaping?sin(PI*u):0;
    // Foot contact, compression, then a slower return to a standing guard.
    const age=time-(e.landAt??-2);
    const land=ease(age/.059)*(1-ease((age-.059)/.218));
    const sprint=ease((abs(e.vx)-192)/340);
    const recover=a==='recover'?sin(PI*u):0;
    const slash=e.move==='slash';
    let step,walk=e.walk3||0;
    if(slash&&a==='attack'&&e.plan?.step){
      const at=abs(e.x-e.plan.x),bound=e.face>0?e.right:e.left;
      const span=min(e.plan.step,abs((bound??e.x)-e.plan.x));
      step={at,span,u:sat(u/.57),strength:sat(span/31)};
      walk=0;
    }
    const bash=slash&&marksman(e)?(a==='windup'?ease(u/.6):a==='attack'?1:a==='recover'?1-ease(u/.71):0):0;
    let bite=0;
    if(a==='attack'&&e.move==='lunge'){
      if(e.hit&&f.snapAt==null)f.snapAt=time;
      const snap=time-(f.snapAt??Infinity);
      bite=max(ease((u-.68)/.22),ease((snap+.013)/.045)*(1-ease((snap-.061)/.176)));
    }else f.snapAt=null;
    return {face:f.shown,height:e.bodyHeight??e.stats.height,travel:e.travel3||0,walk,step,bash,bite,
      turn:f.turn,shield:e.shield!==false,print:e.print||0,glass:e.glass!==false,
      action:a,move:e.move,brace,air,land,sprint,recover};
  }
  // Weight shifts on the supporting boot. In the air the body pitches about
  // its centre of mass instead. Weapon tracks share this transform.
  function recoil(c,e,u,h,t,opts){
    const dir=unit(e.hitDir||0,-e.face),a=e.action,f=pivots.get(e);
    const shift=(angle,x=0,y=0,lift=0)=>{
      c.translate(x,y+lift);c.rotate(angle);c.translate(-x,-y);
      if(f&&!opts.fall){f.roll=angle;f.px=x;f.py=y;f.lift=lift}
    };
    const balance=angle=>shift(angle,unit(angle)*h*.185);
    if(opts.fall){
      window.RainFall.place(c,e,opts.fall);
      // The incoming pose may be pitched over a toe or hanging from a
      // wall. Release that support into the collapse without one frame
      // of upright guard between the stagger and the finishing stroke.
      if(f?.roll||f?.lift){
        const stay=1-ease(opts.fall.t/(abs(f.roll)>.52?.178:.107));
        if(stay)shift(f.roll*stay,f.px,f.py,f.lift*stay);
      }
      if(e.buried)c.translate(0,(h-e.stats.height)*(1-opts.fall.buckle));
      return;
    }
    if(f)f.roll=f.lift=0;
    const dead=a==='dead',lying=a==='down'||a==='rise';
    if(dead||lying||e.fling||a==='wall'){
      const rest=dead?ease((u-.04)/.42):a==='rise'?1-ease(u):a==='down'?.71+.29*ease(u/.4):0;
      const angle=e.fling?dir*(.38+clamp(e.fling.vy/1100,-.46,.9)):dir*rest*1.41;
      const mid=h*.5;
      if(dead)c.globalAlpha*=1-ease((u-.63)/.37);
      if(!e.fling){
        c.beginPath();c.rect(-308,-334,616,337);c.clip();
      }
      shift(angle,0,-mid,(mid-e.stats.r*.8)*rest);
    }else if(a==='hurt'||a==='stunned'){
      const hit=t-e.hitAt,lean=sat(1-hit/.27),bend=a==='stunned'?sin(PI*u)**.65:0;
      const shock=dir*(.22*lean-.048*lean*sin(46*hit))+e.face*.14*bend;
      if(e.hover||e.drop3)shift(shock*1.4,0,-h*.5);
      else balance(shock);
    }else if(e.entry&&e.air){
      const k=sat(e.air.u||0);
      shift(e.air.kind==='flip'?e.face*TAU*(ease(k)-(k>.5?1:0)):e.face*.11*sin(k*PI),0,-h*.52);
    }else if(a==='attack'&&e.move==='shot'){
      shift(-e.face*kickback(e,t));
    }else if(e.leaping||e.hover){
      const dive=e.move==='hook',pulse=sin(PI*u);
      let tilt=0;
      if(a==='attack'){
        // A beetle brakes before its hook reaches the runner. The hound
        // tucks its nose on takeoff and reaches forward before landing.
        tilt=dive?pulse*(.19-.17*cos(2*PI*u)):-sin(2*PI*u)*(e.move==='lunge'?.21:.136);
      }else if(a==='windup')tilt=-.12*pulse;
      else if(e.hover)tilt=.054*clamp(e.vx*e.face/210,-1,1);
      shift(e.face*tilt,0,-h*.53);
    }else if(a==='windup'&&!['shot','magnet','light','screen','root','glass'].includes(e.move)){
      const lean=e.move==='rush'?.078:e.move==='lunge'?.091:e.move==='slash'?.062:.026;
      balance(-e.face*lean*sin(u*PI));
    }else if(a==='attack'&&(e.move==='rush'||e.move==='slash')){
      const lean=e.move==='rush'?ease(u/.23)*(1-ease((u-.81)/.19))*.099:
        ease(u/.29)*(1-ease((u-.32)/.68))*.081;
      balance(e.face*lean);
    }else if(opts.land&&a!=='windup'&&a!=='attack'){
      balance(e.face*.061*opts.land);
    }
  }
  // Trace along the painted point, including the distance the leading
  // foot has travelled since each sample. A planted tip leaves no fan.
  function swordWake(c,e,t,tint){
    const u=e.progress;
    const grip=window.RainMortalSkins?.bladeGrip;
    if(u>.63||u<.06||!grip)return;
    const print=e.kind==='halfprint',scale=(e.bodyHeight??e.stats.height)/(print?102:100);
    const strength=ease(u/.21)*(1-ease((u-.33)/.3)),tip=[],base=[];
    const moved=abs(e.x-(e.plan?.x??e.x)),step=e.plan?.step||0;
    for(let n=0;n<=9;n++){
      const f=n/9,d=.123*(1-f),a=pose(e,d),lag=pose(e,d+.165);
      const g=grip(print,t-d,a,lag,e.print||0);
      const back=max(0,moved-step*ease((u-d/e.duration)/.57));
      const x=-g.x*scale-back,y=g.y*scale,w=cos(g.angle)*scale,h=-sin(g.angle)*scale;
      const under=mix(7,g.len,.38);
      tip.push([e.face*(x+g.len*w),y+g.len*h]);base.push([e.face*(x+under*w),y+under*h]);
    }
    c.save();c.globalAlpha*=strength;
    c.beginPath();c.moveTo(...tip[0]);
    for(const p of tip)c.lineTo(...p);
    for(let i=9;i>=0;i--)c.lineTo(...base[i]);
    c.closePath();
    const g=wet(c,...tip[0],...tip[9],tint+'08',tint+'55',tint+'d2');c.fillStyle=g;c.fill();
    for(let i=1;i<10;i++){
      pen(c,...tip[i-1],...tip[i],tint,4*i/9);
      pen(c,...tip[i-1],...tip[i],ivory,1.3*i/9);
    }
    c.restore();
  }
  function fittings(c,e,t,a,lag,h,opts){
    const k=e.kind;
    const clock=artTime(e,t);
    if(k==='ram'&&e.shield!==false&&e.chips){
      c.save();c.scale(-opts.face*h/104,h/104);
      const lift=1.36*sin(clock*2.21)+6*(.76*a+.24*lag);
      c.translate(-29-14*a,-45+lift+5*a);c.rotate(-.14+.17*a);
      link(c,-18,-29,-4,-19,firelight,1.2);link(c,-4,-19,-13,-10,firelight,1.1);
      if(e.chips>2){
        link(c,-15,20,-5,13,ivory,1.1);link(c,-5,13,2,23,firelight,1.2);
        link(c,-13,-10,-7,-5,ivory,1.25);
      }
      c.restore();
    }else if(k==='halfprint'){
      const q=e.print||0,sc=h/102;
      c.save();c.scale(-opts.face*sc,sc);
      const x=-11-5*a,y=-37+1.2*sin(clock*2.4)+4*a-17*max(0,(a-.25)/.75);
      if(q<.57){
        const r=10+1.7*sin(t*6);
        halo(c,x,y,14,firelight,.68);
        for(let j=0;j<3;j++){
          c.beginPath();c.arc(x,y,r,j*TAU/3+t*2,j*TAU/3+1.46+t*2);
          c.strokeStyle=ink;c.lineWidth=2.9;c.stroke();
          c.strokeStyle=ivory;c.lineWidth=1.27;c.stroke();
        }
        stud(c,x,y,4.6,firelight);
      }
      c.restore();
    }else if(k==='lamplighter'&&t<(e.darkUntil||0)){
      const p=lamp(e,t);
      oval(c,p.x-e.x,p.y-e.y,24,32,'#130e28b5','#47273b',2);
      pen(c,p.x-e.x-11,p.y-e.y-13,p.x-e.x+9,p.y-e.y+19,'#421929',3.2);
    }else if(k==='burrower'&&e.openUntil>t){
      const x=23*e.face,y=-.67*h;
      wave(c,x,y,14+2*sin(t*8),.87,ivory,sat((e.openUntil-t)*4));stud(c,x,y,6,firelight);
    }else if(k==='scrapper'&&t-e.overheat<1.8){
      const u=sat((t-e.overheat)/1.8);
      halo(c,0,-58,77,firelight,1-u);
      for(let j=0;j<5;j++){
        const a=(u*3.1+j*.131)%1,x=-e.face*(43+j*4+10*sin(a*3));
        oval(c,x,-92-57*a,3+8*a,4+14*a,'#f6cabe44');
      }
    }
  }
  function draw(c,e,time,clock=time){
    if(!window.RainMortalArt)return;
    const u=e.progress||0,f=facing(e,clock),h=e.bodyHeight??e.stats.height,k=e.kind;
    let t=artTime(e,clock),a=pose(e),lag=pose(e,.165);
    c.save();c.lineJoin=c.lineCap='round';
    const opts=options(e,f,clock);
    if(e.move==='shot'&&e.plan&&['attack','windup','recover'].includes(e.action))opts.aim=barrel(e,clock).aim;
    const fall=e.action==='dead'&&window.RainFall?.pose(e);
    if(fall){
      // A cut through a sprint, a thrust or a raised crossbow starts in
      // that pose. The shoulder yields first, then the wrists and weapon.
      const hold=1-ease(fall.t/.133),tail=1-ease(fall.t/.205);
      opts.fall=fall;opts.dir=-fall.dir*opts.face;
      a=(f.lastPose||0)*hold;lag=(f.lastLag||0)*tail;
      opts.aim=f.lastAim;
      opts.air=(f.lastAir||0)*hold;opts.walk=(f.lastWalk??opts.walk)*hold;opts.land=(f.lastLand||0)*hold;
      opts.brace=(f.lastBrace||0)*hold;
      opts.bash=(f.lastBash||0)*hold;opts.bite=(f.lastBite||0)*hold;
      opts.wince=(f.lastWince||0)*hold;opts.fold=(f.lastFold||0)*hold;
      if(f.lastStep&&hold){
        const s=f.lastStep;
        opts.step={at:s.at*hold,span:s.span*hold,u:s.u,strength:s.strength*hold};
      }
      // Once down, the walking motor and idle breath have stopped.
      t=artTime(e,window.RainFall.still(fall,clock,.176));
    }else{
      if(e.action==='hurt'||e.action==='stunned'||e.action==='launch'||e.action==='wall'){
        if(!f.hurt)f.hurt={at:clock,pose:f.lastPose||0,lag:f.lastLag||0,aim:f.lastAim,brace:f.lastBrace||0};
        const q=f.hurt,elapsed=clock-q.at;
        const shoulder=1-ease(elapsed/.097),wrist=1-ease(elapsed/.147);
        a=q.pose*shoulder;lag=q.lag*wrist;opts.brace=q.brace*shoulder;
        if(q.aim!=null&&wrist)opts.aim=q.aim*wrist;
        const dt=clock-(e.hitAt??-10);
        const flinch=ease(dt/.051)*(1-ease((dt-.051)/.181));
        const curl=e.action==='stunned'?sin(PI*u):0;
        opts.wince=-f.shown*unit(e.hitDir||0,-e.face)*(flinch+.53*curl);
        opts.fold=flinch*(e.hitZone==='legs'?1.52:e.hitZone==='head'?.46:1)+.64*curl;
      }else f.hurt=null;
      f.lastPose=a;f.lastLag=lag;f.lastAim=opts.aim;f.lastAir=opts.air;f.lastBrace=opts.brace;
      f.lastWalk=opts.walk;f.lastLand=opts.land;f.lastBash=opts.bash;f.lastBite=opts.bite;
      f.lastStep=opts.step;f.lastWince=opts.wince;f.lastFold=opts.fold;
    }
    recoil(c,e,u,h,clock,opts);
    if(e.action==='attack'&&e.move==='slash'&&(k==='echo'||k==='halfprint'))swordWake(c,e,t,k==='echo'?orchid:ice);
    if(e.buried&&e.hp>0){
      c.beginPath();c.rect(-187,-245,374,247);c.clip();c.translate(0,h-e.stats.height);
    }
    window.RainMortalArt.draw(c,cards[k].id,t,a,lag,opts);
    if(e.hp>0&&!e.fling)fittings(c,e,clock,a,lag,h,opts);
    c.restore();
    window.RainFoes?.glint?.(c,e,clock);
  }

  function reticle(c,x,y,u,h,locked){
    const r=6+14*(1-u);
    c.save();c.translate(x,y);
    if(!locked)c.rotate(PI*.5*u);
    for(let j=0;j<4;j++){
      c.rotate(PI/2);
      link(c,r,-4,r,4,locked?ivory:h,1.48);
      if(locked)link(c,r+4,0,r+8,0,h,1.4);
    }
    stud(c,0,0,3.7,h);
    c.restore();
  }
  function aimLine(c,x,y,X,Y,u,h){
    c.save();
    const locked=u>=.54;
    c.globalAlpha*=.52+.4*u;
    if(!locked)c.setLineDash([12,7]);
    pen(c,x,y,X,Y,ink,3.4);pen(c,x,y,X,Y,h,1.44);
    c.setLineDash([]);
    if(locked)pen(c,x,y,mix(x,X,(u-.54)/.46),mix(y,Y,(u-.54)/.46),ivory,1.4);
    reticle(c,X,Y,u,h,locked);
    c.restore();
  }
  function pressure(c,e,t){
    // No ghost ever makes a puddle or depresses the tram. The brass
    // underfoot and the droplets are both legible with the rain hidden.
    const speed=abs(e.vx),walk=speed>21?e.stridePx/104:t*1.7;
    const push=e.action==='windup'?.4+e.progress:e.action==='attack'?1:.41;
    oval(c,0,2,43+push*5,4,'#080f21ab');
    for(let j=0;j<2;j++){
      const u=(walk+j*.5)%1,x=(j?1:-1)*15;
      wave(c,x,1,12+u*37,.11,ice,(1-u)*.86);
      for(let i=0;i<5;i++){
        const k=(u*.92+i*.31)%1,side=i%2?-1:1;
        const x0=x+side*(4+k*36),y=-4*k*(1-k)*(7+push*8+i*3);
        pen(c,x0,y,x0-1.6*side,y+(1-2*k)*4,i%2?ivory:'#95e4fa',1.64);
      }
    }
  }
  // Projected bodies are drawn in the scene, separate from the physical
  // silhouette used to compute the contact shadow and deck reflection.
  function imageOf(c,e,t,id,x,y,weight,face=e.face,still=false){
    if(!window.RainMortalArt||weight<.03)return;
    c.save();c.translate(x,y);c.globalAlpha*=weight;
    const a=pose(e),lag=pose(e,.165);
    // The ticket doubles turn over the same shoulder and shift their
    // weight with the real inspector. The recorded stroke, by contrast,
    // stays planted and keeps its original direction even during a turn.
    const opts=options(e,facing(e,t),t);
    if(still)opts.walk=0;
    if(e.kind==='projector')opts.height=150;
    if(id==='5b'){opts.face=face;opts.turn=0}
    c.save();
    if(e.kind==='ticket')recoil(c,e,e.progress||0,opts.height,t,opts);
    window.RainMortalArt.draw(c,id,artTime(e,t),a,lag,opts);
    c.restore();
    const color=id==='4a'?'#ffc1db':orchid;
    for(let j=0;j<9;j++){
      const Y=-135+(j*16+t*29)%131;
      const left=16+11*sin(j*3+t*4);
      pen(c,-left,Y,left+14,Y,color+'9c',j%3?1.02:1.62);
      if(j%3===1)pen(c,left+18,Y,left+29,Y,color,1.44);
    }
    c.restore();
  }
  function fraud(c,e,t){
    const k=e.kind,a=e.action,act=a==='attack',u=e.progress,prep=a==='windup';
    const dir=e.face;
    if(a==='hurt'||a==='stunned'||e.fling||e.entry||a==='down'||a==='rise')return;
    const w=a==='recover'?1-ease(u/.64):.88;
    if(k==='ticket'){
      const distance=131+sin(2*t+e.seed)*14-(act?u*25:0);
      for(const s of [-1,1]){
        const dx=distance*s;
        if(e.x+dx<e.surface.x+24||e.x+dx>e.surface.x+e.surface.w-24)continue;
        imageOf(c,e,t,'4a',dx,-8-2*sin(4*t+s),w*.83,dir);
      }
      pressure(c,e,t);
    }else{
      const shown=facing(e,t).shown;
      const h=prep?u:act?1:0,dx=shown*(159+sin(t*3)*6),Y=-77;
      const cone=wet(c,shown*46,Y,dx,Y,'#ffdcf088','#ff458742','#ff56970d');
      poly(c,cone,null,0,shown*45,Y-12,dx,-159,dx,-8,shown*45,Y+10);
      imageOf(c,e,t,'4a',dx,-10-3*sin(3*t),w*.91,shown,true);
      if((prep||act)&&e.plan){
        const range=e.plan.reach*dir;
        if(prep){
          aimLine(c,dir*48,Y,range,Y,h,'#ff7cb9');
          const r=14+h*14;
          for(const s of [-1,1])pen(c,dir*54,Y+s*11,range,Y+s*r,'#ffc4e5a4',1.34);
        }else if(u<.71){
          const span=ease(u/.15)*(1-ease((u-.52)/.18));
          c.save();c.globalAlpha*=span;
          poly(c,wet(c,0,Y-24,0,Y+24,'#ff4ba822','#ff6096b1','#ff85ac22'),null,0,
            dir*47,Y-9,range,Y-25,range,Y+25,dir*47,Y+9);
          lightLine(c,dir*47,Y,range,Y,'#ff52a2',5);
          for(const s of [-1,1])pen(c,dir*47,Y+8*s,range,Y+23*s,'#fff4ec',1.6);
          flare(c,range,Y,13,'#ff3c89');c.restore();
        }
      }
    }
  }
  function memory(c,e,t){
    const r=e.plan.record,w=e.action==='windup',u=e.progress;
    const x=r.x-e.x,y=r.y-e.y;
    const end=r.reach*r.face,load=w?u:1;
    c.save();c.translate(x,y);
    const fade=w?1:1-ease((u-.59)/.39);
    c.globalAlpha*=fade;
    // The original contact and its direction stay marked even if both
    // combatants cross to the other side during the delay.
    link(c,-10*r.face,0,end,0,gold,2.62);
    for(let j=0;j<4;j++){
      const dx=end*(.25+j*.25);
      for(const s of [-1,1])link(c,dx-8*r.face,s*5,dx,0,ivory,1.2);
    }
    if(r.bow&&w)aimLine(c,0,-114,cos(r.aim)*320,-114+sin(r.aim)*320,u,orchid);
    imageOf(c,e,t,'5b',0,-2,.17+.5*load,r.face,true);
    if(!w&&!r.bow){
      const q=ease(u/.49),h=-131+119*q,dx=r.face*r.reach;
      const tint=wet(c,0,h-42,0,h,orchid+'00',orchid+'b2');
      poly(c,tint,null,0,19*r.face,h-16,dx*.8,h-51,dx,h,28*r.face,h);
      lightLine(c,18*r.face,h,dx,h,orchid,2.36);flare(c,dx,h,9,orchid);
    }
    c.restore();
  }
  function soil(c,e,t){
    const u=e.progress,wind=e.action==='windup',burst=e.action==='attack';
    const h=e.buried||0,dir=e.face;
    const y=deckY(e.surface,e.x)-e.y;
    if(wind&&e.plan){
      const x=e.plan.to-e.x;
      for(const s of [-1,1]){
        const end=x+74*s;
        link(c,end,y-2,end-s*7,y-17,gold,1.7);link(c,end,y-2,end+s*7,y-17,gold,1.7);
      }
      wave(c,x,y,86+30*(1-u),.126,firelight,.89);
      link(c,0,y-4,x,y-4,brass,1.74);
    }
    if(burst)wave(c,0,y,18+u*138,.17,jade,1-u);
    if(h<.03&&!burst)return;
    c.save();c.translate(0,y);
    for(let i=0;i<14;i++){
      const z=sin(i*379),x=(i/13-.5)*141*dir,w=9+4*z;
      const height=(2+sin(i+t*8)*4+19*sin(PI*i/14))*h;
      const Y=burst?-max(0,4*u*(1-u)*(30+z*29)):0;
      const X=x*(burst?1+u*1.11:1);
      if(burst)c.globalAlpha=sat(1-u*1.32);
      poly(c,i%3?'#60414a':'#433244',ink,1.35,X-w,2+Y,X-3,Y-height-5,X+w,Y-3,X+w+1,Y+3);
      pen(c,X-4,Y-height-5,X+w,Y-4,i%2?'#b39667':'#6d8875',1.16);
    }
    c.restore();
  }
  function lampBeam(c,e,t){
    const k=e.plan,u=e.progress,live=e.action==='attack';
    const from=lamp(e,t),x=from.x-e.x,y=from.y-e.y,X=k.X-e.x,Y=k.Y-e.y;
    const hue=k.bright?firelight:ice;
    const w=live?40:44+35*(1-u),locked=live||u>=.48;
    c.save();c.globalAlpha*=live?1-ease((u-.66)/.31):.68+.32*u;
    const g=wet(c,x,y,X,Y,hue+'8e',hue+'3e',hue+'70');
    poly(c,g,null,0,x,y-10,X+w,Y,X-w,Y,x,y+11);
    if(!locked)c.setLineDash([7,8]);
    for(const dir of [-1,1])pen(c,x,y+dir*9,X+dir*w,Y,locked?ivory:hue,locked?1.42:1.1);
    c.setLineDash([]);
    oval(c,X,Y+1,w,9,'#090b19c7',hue,2.2);
    for(const side of [-1,1]){
      const z=X+side*(live?32:w);
      link(c,z,Y,z-side*7,Y-9,locked?ivory:hue,2.02);
    }
    if(!live&&locked)wave(c,X,Y,41+(1-u)*56,.20,hue,1);
    if(k.tied&&k.bright)lightLine(c,X-w,Y-2,X+w,Y-2,firelight);
    c.restore();
  }
  function glints(c,e,t){
    const u=e.progress,w=e.action==='windup',k=e.plan,dir=e.face;
    if(e.move==='glass'||e.move==='hook'){
      const X=k.to-e.x,Y=k.floor-e.y;
      if(w){
        const h=e.move==='hook'?gold:ice;
        wave(c,X,Y,29+37*(1-u),.21,h,.9);
        c.save();
        c.globalAlpha*=.47+.24*u;
        if(u<.51)c.setLineDash([5,8]);
        pen(c,dir*25,-42,X,Y-9,ink,3.4);pen(c,dir*25,-42,X,Y-9,h,1.45);
        c.restore();
        if(e.move==='glass'){
          flare(c,dir*.273*e.stats.height,-.77*e.stats.height,7+8*u,ice);
          if(u>.48)flare(c,X,Y-12,9,h);
        }else{
          link(c,X-7,Y-18,X,Y-9,ivory,1.7);link(c,X+7,Y-18,X,Y-9,ivory,1.7);
        }
      }
    }else if(e.move==='shot'||e.move==='magnet'){
      const tip=barrel(e,t),x=tip.x-e.x,y=tip.y-e.y;
      const h=e.kind==='needle'?red:e.kind==='riveter'?firelight:ice;
      if(w)aimLine(c,x,y,tip.X-e.x,tip.Y-e.y,u,h);
      if(!w&&t-e.firedAt<.117)flare(c,x,y,16*sat(1-(t-e.firedAt)/.12),h);
      if(e.move==='magnet'&&k.hot){
        const dx=k.hot.x-e.x,dy=k.hot.y-e.y;
        for(let j=0;j<3;j++){
          const q=(t*1.7+j*.33)%1;
          oval(c,mix(dx,x,q),mix(dy,y,q)-sin(PI*q)*90,3,1.7,j%2?ice:ivory);
        }
      }
    }else if(e.move==='light')lampBeam(c,e,t);
    else if(e.move==='repeat')memory(c,e,t);
    else if(e.move==='rush'||e.move==='lunge'){
      if(w){
        const x=k.to-e.x;
        wave(c,x,0,29+36*(1-u),.18,gold,.73);
      }else{
        const p=sin(PI*u),length=e.kind==='ram'?134:89;
        for(let j=0;j<6;j++){
          const x=-dir*(32+sin(t*22+j)*13),y=-9-j*13;
          pen(c,x,y,x-dir*p*length*(.5+.5*cos(j)),y+3,j%2?'#ffcc6a8e':'#a6f6ff84',1.46);
        }
      }
    }else if(e.move==='slash'&&!w&&u>.14&&u<.55&&e.kind==='ticket'){
      const v=sat((u-.14)/.41);
      c.save();c.globalAlpha*=sin(v*PI);
      const x=dir*(e.stats.height*.69),y=-86;
      for(let i=0;i<4;i++){
        const f=i*.25,a=(f-.37)*2;
        const dx=dir*33*v*cos(a),dy=35*sin(a)*v;
        pen(c,x+dx*.58,y+dy*.58,x+dx,y+dy,i%2?gold:ivory,1.97);
      }
      c.restore();
    }
  }
  function tell(c,e,t){
    c.save();c.lineJoin=c.lineCap='round';
    if(t-e.shellAt<1.02)chips(c,e.shellX-e.x,e.shellY-e.y+34,deckY(e.surface,e.x)-e.y,
      92,49,t-e.shellAt,e.shellDir);
    if(e.cracks&&t-e.cracks.at<1.02)chips(c,e.cracks.x-e.x,e.cracks.y-e.y+51,deckY(e.surface,e.x)-e.y,
      112,119,t-e.cracks.at,e.cracks.face,true);
    if(e.hp>0){
      const active=e.action==='windup'||e.action==='attack';
      if(e.kind==='ticket'||e.kind==='projector')fraud(c,e,t);
      if(e.kind==='burrower'&&!e.fling)soil(c,e,t);
      if(e.kind==='soundhound'&&t-e.earAt<1.2)arcs(c,e.face*33,-81,48,jade,t*1.34);
      if(active&&e.plan)glints(c,e,t);
    }
    c.restore();
  }

  // Temporary hooks, balconies, steps and ammunition
  function knot(c,o,t,w){
    c.save();c.translate(o.x,o.y);
    halo(c,0,0,27,red,.52+w*.42);
    for(const side of [-1,1]){
      oval(c,5*side,0,7,4,ink,red,2.6,.61*side);
      pen(c,side*2,4,side*7,12,ink,4);
      pen(c,side*2,4,side*7,12,red,2.2);
    }
    stud(c,0,0,5,w>.45?ivory:brass);
    if(w>.35){
      c.rotate(PI/4);
      const r=12+2.3*cos(t*7);
      for(let j=0;j<4;j++){
        c.rotate(PI/2);
        link(c,r,r,r-6,r,ivory,1.2);link(c,r,r,r,r-6,ivory,1.2);
      }
    }
    c.restore();
  }
  function laundry(c,q,t){
    const {owner:e,a,z,tip,weight:w}=q;
    c.save();
    if(q.freeAt!=null)c.globalAlpha*=1-ease((t-q.freeAt)/.41);
    for(const item of q.pairs){
      const b=item.o;
      if(!item.picked){
        c.fillStyle=wet(c,0,b.y,0,b.y+b.h,'#ffa764','#803547','#1c1831');c.fillRect(b.x,b.y,b.w,b.h);
        link(c,b.x,b.y,b.x+b.w,b.y,gold,1.86);
        for(let j=6;j<b.w;j+=24)stud(c,b.x+j,b.y+9,2.5);
      }
      link(c,item.x,b.y,item.x,item.y,brass,3);
      stud(c,item.x,b.y+5,5.4);
    }
    // Soft catenaries straighten before contact. The third pin travels
    // out along a separate lead to include the lower footpath.
    const taut=e.action==='attack'&&q.freeAt==null;
    const from=tip.x<e.x?a:z;
    for(const [A,B] of [[a,z],[from,tip]]){
      const dx=B.x-A.x,dy=B.y-A.y;
      c.beginPath();c.moveTo(A.x,A.y);c.quadraticCurveTo(A.x+dx*.5,A.y+dy*.5+q.sag,B.x,B.y);
      c.strokeStyle=ink;c.lineWidth=5;c.stroke();
      c.strokeStyle=taut?'#ff285d':red;c.lineWidth=taut?3.4:2.05;c.stroke();
      if(taut){c.strokeStyle=ivory;c.lineWidth=1.45;c.stroke()}
      const n=(t*1.73)%1;
      const X=A.x+n*dx,Y=A.y+dy*n+2*n*(1-n)*q.sag;
      oval(c,X,Y,3.4,2.1,ivory,red,1.4);
    }
    for(const pin of [a,z]){
      const x=e.x+e.face*28,y=e.y-51;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((pin.x+x)*.5,pin.y-29-w*27,pin.x,pin.y);
      c.lineWidth=3.3;c.strokeStyle=ink;c.stroke();c.lineWidth=1.4;c.strokeStyle='#ff5167';c.stroke();
    }
    for(const o of q.knots)knot(c,o,t,w);
    c.restore();
  }
  function plate(c,o,s){
    const t=s.time,a=t-o.at,cooling=o.kind==='rivet',ready=!!o.b,exp=sat((o.until-t)/.48);
    c.save();c.translate(o.x,o.y);
    c.globalAlpha*=exp;
    const rise=o.hitY-o.y;
    if(rise>5){
      const x=o.dir*15;
      link(c,0,0,x,rise*.48,brass,4);
      link(c,x,rise*.48,0,rise,'#697995',5);
      stud(c,x,rise*.48,4.2);stud(c,0,rise,6,firelight);
    }
    if(!o.wall){
      // The visible bearing in the wall behind an embedded fastener.
      oval(c,0,0,17,18,'#18172b',ink,2);
      for(let i=0;i<6;i++){
        const angle=TAU*i/6;
        pen(c,8*cos(angle),8*sin(angle),23*cos(angle),23*sin(angle),'#170f22',3);
        pen(c,13*cos(angle),13*sin(angle),20*cos(angle),20*sin(angle),brass,1.1);
      }
    }
    if(cooling){
      const w=ready?58:14+44*ease(a/.44),x=o.wall?-o.dir*24:0;
      const h=ready?ice:firelight;
      c.translate(x,0);
      const metal=wet(c,0,-6,0,14,h,'#33495b','#0c1527','#877368');
      poly(c,metal,ink,2.6,-w,-4,w,-4,w-5,8,-w+5,8);
      pen(c,-w+1,-4,w-1,-4,ivory,1.95);
      for(let n=-w+10;n<w-4;n+=14)pen(c,n,4,n+4,1,h,1.34);
      for(const side of [-1,1])stud(c,side*(w-6),2,2.86,h);
      c.translate(-x,0);
      wheel(c,0,5,9,h,sat(a/.51)*PI);
      halo(c,0,1,ready?21:48,h,ready?.41:.86);
      if(!ready)for(let j=0;j<5;j++){
        const f=(a*4.3+j*.38)%1;
        pen(c,-6+j*3,-6-f*23,-5+j*3,-3-f*20,ivory,1.17);
      }
    }else{
      const held=o===s.nearHook||o===s.p.hook?.anchor;
      c.scale(o.dir,1);c.rotate(-.15);
      link(c,-20,0,30,0,ivory,3.3);
      const q=sin(t*5+o.x);
      c.beginPath();c.moveTo(-17,0);c.bezierCurveTo(-31,3,-28,30,-47+6*q,28);
      c.strokeStyle=ink;c.lineWidth=4.7;c.stroke();c.lineWidth=2.1;c.strokeStyle=red;c.stroke();
      oval(c,-5,0,13,13,ink,gold,2);oval(c,-5,0,7,7,null,held?ivory:ice,3);
      halo(c,-5,0,held?43:23,ice,held?.82:.45);
      if(held)flare(c,-5,0,8,ice);
    }
    c.restore();
  }
  function scrapPiece(c,q,s){
    const t=s.time,a=t-q.at;
    c.save();c.translate(q.x,q.y);
    if(q.hot&&q.reel==null){
      // The chain runs back up to the overhead gantry.
      const sway=2*sin(t*5);
      link(c,sway,-58,0,-868,'#3e4256',2);
      for(let j=0;j<51;j++){
        const x=sway*(1-j/51),y=-65-j*16;
        oval(c,x,y,3.1,6.3,null,ink,2.7);
        oval(c,x,y,3.1,6.3,null,'#898088',1.04);
        pen(c,x,y-5,x,y-11,'#c19066',1.15);
      }
      link(c,0,-7,sway,-59,'#776074',3.6);
      for(let j=0;j<5;j++)oval(c,j*.18*sway,-13-j*10,j%2?2:4,6,null,j%2?brass:gold,1.28);
      oval(c,0,-58,9,5,ink,brass,1.43);
    }
    if(q.reel!=null)c.rotate((t-q.reel)*16);
    const col=q.hot?firelight:ice;
    const h=wet(c,0,-13,0,18,'#f3c687',q.hot?'#e15126':'#536974','#431826');
    poly(c,h,ink,2.4,-15,-10,-3,-13,15,-6,12,9,0,14,-13,7);
    pen(c,-12,4,10,4,ink,2.5);stud(c,-9,0,2.9,col);stud(c,9,0,2.9,col);
    if(q.hot){
      const sticky=q===s.nearHook||q===s.p.hook?.anchor;
      halo(c,0,0,42,firelight,.7+.17*sin(t*12));
      oval(c,0,-10,8.4,8.4,ink,sticky?ice:ivory,2.2);
      if(sticky)flare(c,0,-10,6,ice);
      for(let j=0;j<4;j++){
        const u=(a*2.53+j*.27)%1,x=10*sin(j*73);
        c.globalAlpha=1-u;pen(c,x,10+u*u*47,x+1,14+u*u*47,gold,2.3);
      }
    }
    c.restore();
  }
  function back(c,s,cam){
    const d=s.foes3;
    if(!d||s.lockX!=null)return;
    const seen=x=>abs(x-(cam+640))<921,t=s.time;
    c.save();c.lineJoin=c.lineCap='round';
    for(const q of d.walls)if(seen(q.x))barrier(c,q,t);
    for(const q of d.pipes)if(seen(q.x))pipe(c,q,t);
    for(const q of d.shadows)if(seen(q.x))boat(c,q,s.p,t);
    for(const q of d.ties)if(seen(q.owner.x))laundry(c,q,t);
    for(const o of d.pins)if(seen(o.x))plate(c,o,s);
    for(const q of d.scrap)if(seen(q.x))scrapPiece(c,q,s);
    if(s.index===19&&d.noise&&!d.noise.pipe){
      const q=d.noise,u=sat((t-q.at)/.57);
      if(u<1&&seen(q.x))wave(c,q.x,q.y,18+u*80,q.kind==='step'?.22:.69,jade,(1-u)*.75);
    }
    c.restore();
  }
  function front(c,s,cam){
    if(!s.foes3||s.lockX!=null)return;
    const p=s.p;
    c.save();c.lineJoin=c.lineCap='round';
    for(const e of s.enemies){
      if(e.kind!=='lamplighter'||e.hp<=0||e.action!=='attack'||e.move!=='light'||!e.plan?.tied||!e.plan.bright)continue;
      const f=sat((s.time-e.plan.tied)/.21)*(1-ease((e.progress-.48)/.31));
      c.globalAlpha=f;
      for(const sign of [-1,1]){
        const x=e.plan.X+sign*39;
        stud(c,x,e.plan.Y-3,4,firelight);
        for(let i=0;i<6;i++){
          const u=i/5,X=mix(x,p.x+sign*5,u*f),Y=mix(e.plan.Y-5,p.y-37,u*f)+6*sin(u*PI);
          oval(c,X,Y,5,i%2?3:1.8,ink,ivory,1.1,sign*.77);
        }
      }
    }
    c.restore();
  }
  function projectile(c,q,t){
    const h=q.friendly?ice:q.mortal==='memory'?orchid:q.mortal==='needle'?red:firelight;
    c.save();c.translate(q.x,q.y);c.rotate(atan2(q.vy,q.vx));c.lineJoin=c.lineCap='round';
    const trail=wet(c,-68,0,0,0,h+'00',h+'66',h);
    poly(c,trail,null,0,-68,0,-15,-3,2,0,-12,3);halo(c,0,0,19,h,.51);
    if(q.mortal==='needle'){
      const u=sin(t*22);
      c.beginPath();c.moveTo(-22,0);c.bezierCurveTo(-31,14*u,-51,-15*u,-72,5*u);
      c.strokeStyle=ink;c.lineWidth=3;c.stroke();c.lineWidth=1.65;c.strokeStyle=h;c.stroke();
      poly(c,ivory,ink,1.7,-22,-3,5,-1,17,0,4,2,-22,3);
      oval(c,-22,0,7,3,ink,gold,2);
    }else if(q.mortal==='rivet'){
      poly(c,wet(c,0,-6,0,5,ivory,h,'#ac3a38'),ink,1.7,-13,-5,7,-5,13,0,7,5,-13,5);
      link(c,-11,-8,-11,8,brass,4);
      pen(c,-9,-3,9,-2,ivory,1.37);
    }else if(q.mortal==='slag'){
      c.rotate(t*9);
      poly(c,'#b63731',ink,2,-11,-2,-4,-9,4,-8,12,3,2,10,-6,8);
      wheel(c,0,0,8,h,t*2);
    }else{
      poly(c,orchid,ink,1.46,-15,-5,14,0,-15,5,-8,0);pen(c,-24,0,10,0,ivory,1.58);
    }
    c.restore();return true;
  }

  // The breaker's truck. A suspended body, visible crank throws and three
  // driven wheels. One radian at the axle advances one radius on the deck.
  const bronze=['#492632','#eaa15c','#fff1b3','#885133','#422538'];
  const blued=['#0c1320','#415e70','#cdd6cc','#455568','#111a2c'];
  function bearing(c,x,y,r,angle=0){
    c.save();c.translate(x,y);
    oval(c,0,0,r,r,wet(c,-r,-r,r,r,...bronze),ink,1.17);
    oval(c,0,0,.74*r,.74*r,'#371e25','#fbb66d',.53);
    c.rotate(angle);
    const w=.54*r;
    poly(c,wet(c,-w,-w,w,w,...blued),ink,.65,-w,0,-w*.5,-w*.9,w*.5,-w*.9,w,0,w*.5,w*.9,-w*.5,w*.9);
    pen(c,-w*.6,0,w*.61,0,'#171627',.8);
    c.restore();
  }
  function bogie(c,x,angle){
    c.save();c.translate(x,-10.9);
    oval(c,0,0,10.65,10.65,wet(c,-10,-9,9,9,...blued),ink,.85);
    oval(c,0,0,8.7,8.7,'#211624','#b77845',.82);
    c.save();c.rotate(angle);
    for(let j=0;j<12;j++){
      c.rotate(TAU/12);
      pen(c,-1.35,-10.07,1.46,-10.07,'#211928',1.38);
      pen(c,-1.26,-10.53,.81,-10.53,'#8296a6',.42);
      if(j%2)continue;
      poly(c,'#854532','#200f1d',.7,-1.19,-2,-1.51,-8.31,1.41,-8.31,1.18,-2);
      pen(c,-.8,-6.9,-.7,-3.1,'#fdb771',.62);
    }
    c.restore();
    c.beginPath();c.arc(0,0,9.21,PI,PI*1.77);c.strokeStyle='#fff0b0';c.lineWidth=.58;c.stroke();
    bearing(c,0,0,4.7,angle);
    c.restore();
  }
  // Crop the cart's own painted jib between its two bearings. The hydraulic
  // link and the outboard arm are independent jointed pieces.
  function jib(c,x,y,X,Y,width){
    const length=hypot(X-x,Y-y);
    c.save();c.translate(x,y);c.rotate(atan2(Y-y,X-x));
    c.scale(length/171,width/39);
    c.beginPath();c.moveTo(-9,-21);c.lineTo(167,-22);c.lineTo(174,17);
    c.lineTo(112,20);c.lineTo(37,35);c.lineTo(-9,25);c.closePath();c.clip();
    c.rotate(.322);c.translate(25,133);
    window.RainMortalSkins.tool(c,5,0,0,486,436);
    c.restore();
  }
  function electromagnet(c,m,t,a,current=1){
    c.save();c.translate(m.x,m.y);c.rotate(m.angle);
    c.lineCap='butt';
    c.beginPath();c.moveTo(-8.5,7);c.lineTo(-8.5,-1.2);
    c.bezierCurveTo(-8.5,-13.4,8.5,-13.4,8.5,-1.2);c.lineTo(8.5,7);
    const enamel=wet(c,-12,-3,11,1,'#4b1228','#b7372d','#fb7752','#a61525','#76122a','#350e23');
    c.strokeStyle=ink;c.lineWidth=9.4;c.stroke();
    c.strokeStyle=wet(c,0,-14,0,8,...bronze);c.lineWidth=8;c.stroke();
    c.strokeStyle=enamel;c.lineWidth=6.25;c.stroke();
    c.lineCap='round';
    c.beginPath();c.arc(0,-1.3,9.7,3.42,5.04);
    c.strokeStyle='#fff3bd';c.lineWidth=.84;c.stroke();
    bearing(c,0,-10.3,3.61);
    for(const sign of [-1,1]){
      const x=8.5*sign;
      for(let i=0;i<4;i++)pen(c,x-2.6,-3.8+i*.93,x+2.6,-3.3+i*.93,i%2?'#da683b':'#682230',.69);
      poly(c,wet(c,x-4,0,x+4,0,...blued),ink,.87,x-4.2,.7,x+4.2,.7,x+4.2,7.3,x+2.9,9,x-3,9,x-4.2,7.3);
      pen(c,x-4,2.8,x+4,2.8,ink,1.59);
      pen(c,x-4,2.4,x+4,2.4,gold,.74);
      pen(c,x-2.7,8,x+2.7,8,current>.39?ice:'#37444e',1.52);
      halo(c,x,8.1,7.1+5*a,ice,current*(.45+.46*a));
    }
    if(a>.3){
      const k=sin(61*t);
      c.globalAlpha*=sat((a-.3)*1.7);
      c.beginPath();c.moveTo(-8,8);c.lineTo(-4,10+k);c.lineTo(-.6,6-k);
      c.lineTo(2.6,9+k);c.lineTo(8,8);
      c.strokeStyle='#16dcff8d';c.lineWidth=2.24;c.stroke();
      c.strokeStyle='#d9ffff';c.lineWidth=.82;c.stroke();
    }
    c.restore();
  }
  function cart(c,t,a,lag){
    const rt=window.RainMortalArt.motion(c),o=rt.options;
    const f=o.fall,d=o.dir;
    const turn=-rt.travel/10.65+(f?d*1.65*f.roll:0),vibration=sin(t*8.1)*.23+sin(turn*4)*rt.walk*.47;
    const bump=1.61*(o.land||0)+1.53*(a-lag)+vibration;
    let x=13.5+1.61*(a-lag)-1.15*a,y=-54.2+bump;
    let pitch=.015*sin(t*3)-.036*(a-lag);
    const m=magnetHead(t,a);
    let ex=x-16-4*lag,ey=y-35+lag*3;
    if(f){
      // One short kick against the suspension. The drive rod shears off
      // an axle. The heavy magnet lags behind the descending jib.
      x+=d*(4.4*f.shock+12*f.roll);
      y=mix(y,-35.8,f.drop)-3*f.bounce;
      pitch+=d*(.18*f.shock-.19*f.hang+.31*f.drop-.16*f.bounce);
      ex=mix(ex,-22+5*d,f.buckle)+d*9*f.snap;
      ey=mix(ey,-51,f.roll)+f.hang*4-f.bounce*4;
      m.x=mix(m.x,-53+4*d,f.roll)-d*8*f.snap;
      m.y=mix(m.y,-10.8,ease((f.u-.36)/.78))-5*f.trail;
      m.angle=mix(m.angle,.02,f.hand)+.41*f.hang+.31*f.trail;
    }
    const lugX=m.x+10*sin(m.angle),lugY=m.y-10*cos(m.angle);
    const endX=lugX+2.5*sin(t*3.1)+3.3*(lag-a),endY=lugY-10-4.6*lag;
    c.save();c.lineJoin=c.lineCap='round';
    // The body rides on two sprung struts; the axles stay on the rails.
    for(const d of [-14,33]){
      link(c,d,-11,d,-31+bump,'#74616a',4);
      for(let j=0;j<5;j++)pen(c,d-4.6,-15-j*2.18,d+4.6,-16.5-j*2.18,j%2?gold:brass,.91);
    }
    poly(c,wet(c,0,-25,0,-8,...blued),ink,1.24,-25,-13,-18,-22,26,-27,42,-23,45,-13,29,-8,-16,-8);
    poly(c,wet(c,0,-24,0,-16,...bronze),ink,1.28,-23,-19,3,-24,44,-24,46,-17,-23,-15);
    const wheel=f?window.RainFall.loose(f.t,.173,.362,13):null;
    for(const q of [-15.5,7.5,30.5]){
      if(wheel&&q===7.5+23*d){
        const roll=44*wheel.u+12*ease((f.t-.535)/.31);
        c.save();c.translate(d*roll,-wheel.lift);bogie(c,q,turn+d*roll/10.65);c.restore();
      }else bogie(c,q,turn);
    }
    const crankX=5.6*cos(turn),crankY=-10.9+5.6*sin(turn);
    const slip=wheel?4*wheel.x:0;
    link(c,crankX-15.5,crankY+(d<0?slip:0),crankX+30.5,crankY+(d>0?slip:0),'#794032',2.46);
    for(const q of [-15.5,7.5,30.5])bearing(c,q+crankX,crankY+(wheel&&q===7.5+23*d?slip:0),2.07,turn);
    // From the turntable to the elbow, ram and over-the-top cable.
    jib(c,x+3,y-4,ex,ey,6);
    c.beginPath();c.moveTo(x+4,y-9);c.quadraticCurveTo(ex+12,ey-7,ex,ey-3);c.lineTo(endX,endY-3);
    c.strokeStyle=ink;c.lineWidth=2.2;c.stroke();c.strokeStyle='#a47b53';c.lineWidth=.71;c.stroke();
    jib(c,ex,ey,endX,endY,5.96);
    const h=mix(ex,endX,.52),v=mix(ey,endY,.52);
    link(c,ex+1,ey+7,h,v+3,'#aa8059',2.23);
    pen(c,h,v+3,endX,endY,'#bdc9c7',1.34);
    bearing(c,ex,ey,5.16,-.35+lag);bearing(c,endX,endY,3.57,1.48*a);
    link(c,endX,endY+2,lugX,lugY,'#77606a',1.24);
    for(let j=0;j<4;j++){
      const u=(j+.7)/4;
      oval(c,mix(endX,lugX,u),mix(endY+2,lugY,u),j%2?1.36:.72,1.89,null,brass,.82);
    }
    electromagnet(c,m,t,a,f?.dim??1);
    // Painted lens, cab, hard hat and scrap basket share a suspended plate.
    c.save();c.translate(x,y);c.rotate(pitch);
    window.RainMortalSkins.tool(c,5,0,0,84,75.36);
    const lit=(.47+.32*a+.1*sin(6*t))*(f?.dim??1);
    halo(c,-34.9,4.87,11.3,ice,lit);
    if(f)oval(c,-34.9,4.87,3.5,6.6,'rgba(6,21,34,'+(.78*(1-f.dim))+')',null,0,.11);
    if(lit>.1)oval(c,-34.22,4.58,1.29,2.5,'#efffff',null,0,.11);
    for(let j=0;j<3;j++)pen(c,-19.3+j*1.87,17.6,-19.4+j*1.87,21.23,firelight,.63);
    if(!muted&&(!f||f.t<.72))for(let j=0;j<4;j++){
      const u=(t*1.55+j*.25)%1;
      const xx=-29.55+sin(t*3-j)*1.87*u,yy=-20.8-u*16;
      oval(c,xx,yy,1.23+2.5*u,2.6+3.2*u,'#96a8b01c');
    }
    c.restore();
    c.restore();
  }
  // The same rig must appear in the gallery and on deck. Keep the vector
  // study available until its local painted replacement has decoded.
  if(window.RainMortalSkins?.ready&&window.RainMortalPoses){
    window.RainMortalSkins.ready.then(()=>{window.RainMortalPoses['3b']=cart},()=>{});
  }

  // Integration
  function join(F){
    const old={...F};
    F.draw=(c,e,t,clock)=>kinds.has(e.kind)?draw(c,e,t,clock):old.draw(c,e,t,clock);
    F.tell=(c,e,t)=>{
      if(!kinds.has(e.kind))return old.tell(c,e,t);
      if(e.move!=='shot')old.tell?.(c,e,t);
      tell(c,e,t);
    };
    F.lift=(e,t)=>kinds.has(e.kind)?0:old.lift(e,t);
    F.pin=(e,t)=>kinds.has(e.kind)?e.pin:old.pin(e,t);
    F.projectile=(c,q,t)=>q.mortal?projectile(c,q,t):old.projectile(c,q,t);
  }
  window.RainFoes3={kinds,setup,join,step,draw,aim,arrow,cut,shell};
  window.RainBoss.layers.push({back,front});
})();
