/* The Last Mortal. The clock, the paint and the collisions read the same
   committed targets. Each encounter owns a copy of its hooks and platforms.
   No stage changes the source street or awards a required purchase. */
(() => {
  'use strict';
  const B=window.RainBoss,S=window.RainSim;
  const {action,advance,unit,clamp,approach,hurt,counter,flair}=S.kit;
  const {abs,min,max,sin,cos,atan2,hypot,PI,floor,round}=Math, T=2*PI;
  const sat=u=>clamp(u,0,1),mix=(a,b,u)=>a+(b-a)*u,ease=u=>(u=sat(u),u*u*(3-2*u));
  const age=(s,e)=>s.time-e.at, progress=(s,e)=>sat(age(s,e)/e.span);
  const over=(s,e)=>s.time+1e-8>=e.until, left=(s,e)=>max(0,e.until-s.time);
  const plan=(s,e,move,seconds,act='idle')=>{
    e.move=move;e.at=s.time;e.until=s.time+seconds;e.span=seconds;
    e.hit=false;e.launched=act==='attack';e.vx=0;e.push=0;
    action(e,act,seconds);
    if(act==='windup')s.emit('windup',{x:e.x,y:e.y,face:e.face,kind:e.kind,move,attack:move});
  };
  const pos=(s,e,x,y)=>({x:x??e.x,y:y??e.y-e.stats.height*.54,kind:e.kind,face:e.face});
  const cue=(s,e,name,x,y,power=.6)=>s.emit('bossCue',{...pos(s,e,x,y),name,power});
  function impact(s,e,name,x,y,power=.65){
    s.emit('bossImpact',{...pos(s,e,x,y),name,power});
  }
  function turn(s,e,d){
    if(!d||d===e.face)return;
    if(s.time-e.turnAt<.107&&e.facingFrom===d){
      e.turnAt=-9;e.face=d;return;
    }
    e.turnAt=s.time;e.facingFrom=e.face;e.face=d;
  }
  function stride(e,x,dt,pace){
    const old=e.x;e.x=approach(e.x,x,dt*pace);
    e.vx=(e.x-old)/dt;e.stridePx+=abs(e.x-old);
    // Treading backwards reverses the weight transfer, independently of time.
    e.travel+=(e.x-old)*e.face;
  }
  function fx(s,e,kind,x,y,hue,span=.65,opts={}){
    e.fx.push({kind,x,y,hue,span,at:s.time,...opts});
  }
  function mark(s,e,x,y,hue='#fff1aa',name='lock'){
    cue(s,e,name,x,y);fx(s,e,'burst',x,y,hue);
  }
  function lift(s,e,sec){
    e.openAt=s.time;e.openUntil=s.time+sec;
    s.emit('bossOpen',{...pos(s,e,e.x,e.y),height:e.stats.height,span:sec,power:.7});
  }
  function supply(s,minEnergy){
    const p=s.p;
    p.energy=max(p.energy,minEnergy);p.regenWait=0;
  }
  function anchors(s,e,coords,skin='beam'){
    s.level.hooks=s.level.hooks.filter(h=>!h.boss);
    e.anchors=coords.map(([x,y])=>({x,y,skin,anchor:true,boss:e.kind}));
    s.level.hooks.push(...e.anchors);
  }
  function ledge(s,e,x,y,w,kind='steel',extras={}){
    const b={x:x-w*.5,y,w,h:26,thin:true,unsafe:true,kind,arena:true,...extras};
    e.decks.push(b);s.surfaces.push(b);return b;
  }
  function removeDecks(s,e){
    for(const b of e.decks){
      const i=s.surfaces.indexOf(b);
      if(i>=0)s.surfaces.splice(i,1);
      if(s.p.surface===b){s.p.surface=null;s.p.ground=false;s.p.coyote=.12}
    }
    e.decks.length=0;
  }
  function fixture(e,type,x,y,r=30,extra={}){
    const f={type,x,y,r,live:true,...extra};
    e.nodes.push(f);return f;
  }
  const exposed=f=>f.live&&!f.broken;
  const waiting=(s,f)=>s.shots.some(q=>q.life>0&&q.fixture===f);
  function aim(s,e){
    if(!e?.mortal||e.hp<=0)return null;
    const p=s.p;let best=null,cost=Infinity;
    // Priority still respects direction when there is a real choice.
    for(const f of e.nodes){
      if(!exposed(f)||f.manual||waiting(s,f))continue;
      const dx=f.x-p.x,dy=f.y-p.y+114;
      let d=hypot(dx,dy);
      if(d>1190)continue;
      if(dx*p.face< -24)d+=550;
      if(d<cost){best=f;cost=d}
    }
    return best;
  }
  function slashNear(p,f,c){
    const dx=(f.x-p.x)*p.face,dy=p.y-f.y;
    return dx>=-(c.type==='through'?72:f.r)&&dx<=c.reach+f.r&&
      dy>=-f.r-6&&dy<=(p.combo===3?179:155)+f.r;
  }
  function cut(s,e,c){
    if(!e?.mortal||e.hp<=0)return;
    const p=s.p;
    if(e.kind==='kenji'&&e.move==='record'&&e.inkSwing!==p.swingId){
      e.inkSwing=p.swingId;
      saveCut(s,e,c.reach,p.face,!!c.charged);
    }
    if(e.cutId===p.swingId)return;
    let best=null,d=Infinity;
    for(const f of e.nodes){
      if(!exposed(f)||!slashNear(p,f,c))continue;
      const dist=abs(f.x-p.x);
      if(dist<d){d=dist;best=f}
    }
    if(!best)return;
    e.cutId=p.swingId;p.contactAt=s.time;p.contactSwing=p.swingId;p.contactPhase=p.progress;
    p.contactDistance=d;p.contactHeight=clamp(p.y-best.y,10,163);p.contactMetal=true;
    acts[e.kind].hit(s,e,best,'blade',c);
  }
  // Test the whole arrow movement, including the first 63 pixels from the bow.
  function arrow(s,e,q,span,near){
    if(!e?.mortal||e.hp<=0||q.life<=0)return false;
    let first=null,best=span-near;
    for(const f of e.nodes){
      if(!exposed(f)||(q.fixture&&q.fixture!==f))continue;
      const dx=f.x-q.x,dy=f.y-q.y;
      const back=clamp(-(dx*q.vx+dy*q.vy)/(q.vx*q.vx+q.vy*q.vy),0,span);
      if(back+1e-8<best&&!f.front)continue;
      if((dx+q.vx*back)**2+(dy+q.vy*back)**2>(f.r+6)**2)continue;
      if(!first||back>best){first=f;best=back}
    }
    if(!first)return false;
    acts[e.kind].hit(s,e,first,'bow',q);
    return true;
  }
  function spend(s,e,n,at){
    if(e.hp<=0||!n)return;
    // Transfer hardware takes a known share of health. Go through the usual
    // wound, phase and reward path so a broken seal pays only once.
    e.payment=true;
    S.wound(s,e,n,unit(e.x-(at?.x??s.p.x),s.p.face),0,'cargo',{type:'sever',power:.7,angle:-.45});
    e.payment=false;
  }
  function armor(s,e,n,dir,source){
    if(e.payment)return n;
    if(!e.mortal)return null;
    if(e.move==='intro'){e.hurry=true;return null}
    if(e.duel){
      const open=s.time<e.openUntil;
      if(e.kind==='sinan'&&source!=='blade'&&e.hp<=1)return null;
      if(source==='parry')return 4;
      if(source==='blade'&&dir===e.face&&e.move!=='close')return min(10,n+3);
      if(open)return min(10,n+2);
      if(e.move==='recover')return min(7,n+1);
      return source==='blade'?min(3,n):1;
    }
    if(e.kind==='leyla'&&e.move==='onair'&&(source==='blade'||source==='bow')){
      // The first contact on a high carriage may be a boot or a shoulder.
      // A direct body hit counts even before the arrow reaches the microphone.
      leyla.hit(s,e,e.cars[e.real],source);return null;
    }
    if(e.kind==='leyla'&&e.move==='exit')return min(8,n+2);
    if(e.kind==='nermin'&&e.move==='snag'){
      const f=e.nodes.find(exposed);
      if(f)unpick(s,e,f,'snag');
      return null;
    }
    if(e.kind==='siege'&&e.nodes.some(f=>f.hitAt===s.time)||e.cutId===s.p.swingId&&source==='blade')return null;
    // A glancing blow on an armoured body rings once, never once per frame.
    if(!e.sealed&&s.time-e.clink>.35&&source!=='cargo'){
      e.clink=s.time;
      s.emit('guard',{...pos(s,e,e.x,e.y),blocked:true,height:e.stats.height});
    }
    return null;
  }
  function limit(s,e,n,dir,source){
    if(e.payment)return min(e.hp,n);
    if(e.kind==='leyla')return min(n,max(0,e.hp-e.floorHP));
    if(e.kind==='sinan'&&source!=='blade')return min(n,max(0,e.hp-1));
    return min(e.hp,n);
  }
  function phase(s,e,n){
    if(n===2||n===3&&e.kind==='sinan'){
      const x=e.C+(e.kind==='sinan'?(n===2?-601:535):s.p.x<e.C?266:-266);
      s.level.pickups.push({kind:'heart',x,y:e.G-54,id:e.id+'-seal-'+n,taken:false});
    }
    supply(s,52);
  }
  function contact(s,e,area,forward,deflect=false){
    if(area.hit||s.p.hp<=0)return '';
    const p=s.p;
    if(deflect&&p.action==='parry'){
      area.hit=true;counter(s,e,-forward);return 'parry';
    }
    if(p.action==='dash'||p.hook||p.invulnerable>0)return 'evade';
    area.hit=true;hurt(s,forward);return 'hurt';
  }
  const inLane=(p,x,X)=>p.x+19>=min(x,X)&&p.x-19<=max(x,X);
  const prompt=(action,text,ready)=>({action,text,ready});
  const guide=(s,x,text)=>prompt(s.p.x<x?'right':'left',text);
  const danger=(s,e,act,msg,t=left(s,e))=>prompt(act,msg,t<=(act==='parry'?.22:.27));
  function hint(s,e){
    if(e.hp<=0||!e.mortal||e.move==='intro'||s.p.hp<=0)return null;
    return e.duel?duelHint(s,e):acts[e.kind].hint(s,e);
  }
  let loadScenery;
  function wake(s,e){
    if(e.mortal)return;
    const def=acts[e.kind];
    Object.assign(e,{mortal:true,L:s.level.arenaX,R:s.level.arenaX+1280,C:s.level.arenaX+640,G:e.surface.y,
      nodes:[],anchors:[],decks:[],fx:[],limbs:Array(6).fill(true),sealed:true,
      clink:-9,openUntil:-1,turnAt:-9,born:s.time,clock:0,walk:0,travel:0,cutId:-1,card:s.time,
      skin:def.id,round:0,poseAt:-9,inkSwing:-1});
    s.level.hooks=s.level.hooks.slice();
    s.mortal=e;
    plan(s,e,'intro',1.74);
    loadScenery?.(e.kind);
    e.introSwing=s.p.swingId;
    def.setup?.(s,e);
  }
  const lastBeat={nermin:.81,rauf:.98,leyla:.64,kenji:.86,suna:.94,sinan:1.14};
  const retreat={nermin:13,leyla:32,kenji:54,suna:62,sinan:49};
  function step(s,e,dt){
    if(!e.mortal)wake(s,e);
    const def=acts[e.kind],p=s.p;
    advance(e,dt);
    e.clock=dt;e.push=0;
    for(let i=e.fx.length-1;i>=0;i--)if(s.time-e.fx[i].at>e.fx[i].span)e.fx.splice(i,1);
    if(e.hp<=0){
      if(e.fell==null){
        e.fell=s.time;e.deathX=e.x;e.deathY=e.y;e.nodes.length=0;
        e.openUntil=-1;e.vx=0;e.duelOver=!!e.duel;
        // Use the same local clock for the portrait, the loose tools and
        // the contact sound. In the air the knees cannot meet the boards
        // before the original ballistic return has finished.
        e.groundBeat=Math.sqrt(max(0,(e.G-e.deathY)/600));
        e.whole=!!lastBeat[e.kind];
        anchors(s,e,[]);removeDecks(s,e);def.fall?.(s,e);
        if(e.kind!=='sinan')s.emit('bossFall',{...pos(s,e,e.x,e.y),name:def.fallCue||'fallen',power:.82});
        else cue(s,e,'cloth',e.x,e.G);
      }
      if(e.kind==='siege')bridge(s,e);
      else if(e.y<e.G)e.y=min(e.G,e.deathY+600*(s.time-e.fell)**2);
      if(e.kind==='sinan'&&!e.dropped&&s.time-e.fell>=e.groundBeat+.91){
        e.dropped=true;
        cue(s,e,'steel',e.x+e.face*101,e.G,.29);
      }
      if(e.whole&&!e.rested&&s.time-e.fell>=e.groundBeat+lastBeat[e.kind]){
        e.rested=true;
        const heavy=e.kind==='suna'||e.kind==='rauf';
        const spot=e.x+e.face*((e.kind==='suna'?85:heavy?55:26)-(retreat[e.kind]||0));
        impact(s,e,'fallen',spot,e.G,e.kind==='sinan'?.22:heavy?.7:.32);
        if(e.kind==='suna'){
          fx(s,e,'spray',spot,e.G,'#85ead2',.72);
        }
        if(e.kind==='rauf'){
          fx(s,e,'dust',spot,e.G,'#99dfda',.74);
          cue(s,e,'gear',e.x-e.face*156,e.G-60,.38);
        }
      }
      if(e.progress>=1)e.removed=true;
      return;
    }
    if(e.move==='intro'){
      if(!over(s,e)&&!e.hurry&&p.swingId===e.introSwing&&p.action!=='bow'&&p.action!=='parry')return;
      e.sealed=false;
      s.emit('bossCue',{...pos(s,e),name:'name',card:true,power:.55});
      def.start(s,e);
    }
    if(e.duel)duelStep(s,e,dt);
    else def.step(s,e,dt);
    e.walk=approach(e.walk,e.y>=e.G-2?sat(abs(e.vx)/190):0,dt*9);
  }

  // Atlas actions are sampled on a time curve. Move the crest, never the
  // direction, to the instant the shot leaves or the edge becomes live.
  const poses={
    1:[.46,.37,.27,.46,1,.54,.79,.67,.94,.84,.66,1.52,0],
    2:[.46,.29,.24,.46,1,.61,.61,.77,.91,.92,.7,1.5,0],
    3:[.69,.52,.28,.69,1,.9,.88,1.19,.72,1.8,0],
    4:[.59,.28,.54,.44,.43,.59,1,.74,.92,1.33,0],
    5:[.42,.27,.15,.42,1,.49,.97,.82,.28,1.18,0],
    6:[.57,.33,.26,.57,1,.73,.92,.9,.95,1.68,0],
    7:[.63,.42,.37,.63,1,.88,.9,1.57,0],
    '7bare':[.43,.31,.14,.43,1,.55,.91,1.05,0]
  };
  function gesture(s,e,toPeak=.45,rate=1,hold=0,weight=1){
    const start=pose(e,s.time),lag=pose(e,s.time-.155);
    e.poseAt=s.time;e.toPeak=toPeak;e.poseRate=rate;e.poseHold=hold;
    e.poseBase=start;e.poseLag=lag;e.poseWeight=weight;
  }
  function pose(e,t){
    const a=poses[e.skin],dt=t-e.poseAt;
    if(!e.toPeak)return 0;
    if(dt<0)return mix(e.poseLag,e.poseBase,sat((dt+.155)/.155));
    const r=dt<e.toPeak?dt*a[0]/e.toPeak:a[0]+max(0,dt-e.toPeak-e.poseHold)*e.poseRate;
    let x=0,y=e.poseBase;
    for(let i=1;i<a.length;i+=2){
      const z=a[i+1]*e.poseWeight;
      if(r<=a[i])return mix(y,z,ease((r-x)/(a[i]-x)));
      x=a[i];y=z;
    }
    return 0;
  }

  // I. The powder magazine. The enemy shell and the sword use the same
  // three ankle pins. Half a leg per accurate shell, no damage to the hull.
  const foot=[-99,8,117];
  function layFoot(s,e){
    const x=e.x-e.face*foot[e.round]*e.stats.height/194;
    e.nodes.length=0;
    e.pinion=fixture(e,'ankle',x,e.G-35,35,{hp:24,front:true});
    e.salvos=0;e.sealed=false;
    sight(s,e);
  }
  function sight(s,e){
    e.salvos++;
    e.shotX=s.p.x;e.heat=[];
    plan(s,e,'sight',1.12-.09*e.round,'windup');
    cue(s,e,'gear');
  }
  function crack(s,e,f,n,shell){
    if(!exposed(f)||e.pinionDown)return;
    const damage=min(f.hp,n);
    f.hp-=damage;f.hitAt=s.time;
    fx(s,e,'burst',f.x,f.y,shell?'#ff963b':'#ffdf7a',.44);
    if(!f.hp){
      f.broken=true;e.limbs[e.round]=false;e.pinionDown=true;
      e.sunkAt=s.time;
      fx(s,e,'gear',f.x,f.y,'#efaa45',1,{dir:unit(f.x-e.x)});
      impact(s,e,'crack',f.x,f.y,.78);
    }else cue(s,e,shell?'clang':'tick',f.x,f.y,.42);
    spend(s,e,damage,f);
  }
  function bridge(s,e){
    const t=s.time-e.fell,u=ease(t/1.26);
    e.x=mix(e.deathX,e.L+905,u);e.y=e.G;
    if(t>=.64&&!e.vented){
      e.vented=true;
      const x=e.x+145;
      fx(s,e,'dust',x,e.G-102,'#c79172',.81);
      cue(s,e,'gear',x,e.G-74,.37);
    }
    if(t>=1.26&&!e.drawbridge){
      e.drawbridge=true;
      impact(s,e,'collapse',e.x,e.y,.9);
      fx(s,e,'dust',e.x,e.G,'#efa768',.86);
      // A continuous approach lets a player simply keep running.
      const start=e.x-325;
      ledge(s,e,start+80,e.G,160,'steel',{slope:-1});
      ledge(s,e,start+325,e.G-1,330,'steel');
      ledge(s,e,start+570,e.G-1,160,'steel',{slope:1});
    }
    if(e.drawbridge&&e.rise!==74){
      const [a,b,d]=e.decks,p=s.p,old=e.rise||0;
      // Slopes meet the central plate exactly, entirely inside the arena.
      // Carry a runner already standing where the plate unfolds.
      e.rise=1+73*ease((t-1.26)/.46);
      a.slope=-e.rise;b.y=d.y=e.G-e.rise;d.slope=e.rise;
      if(p.ground&&p.x>=a.x&&p.x<=d.x+d.w&&p.y>=e.G-old-1){
        p.surface=p.x<b.x?a:p.x<d.x?b:d;
        p.y=window.RainParkour.deckY(p.surface,p.x);
      }
    }
  }
  const siege={
    id:'1',title:'The Siege Engine',epithet:'Six pairs of eyes behind the breach',
    hp:72,height:294,r:99,phases:[2/3,1/3],fallCue:'keel',death:2.5,
    start:layFoot,
    hit(s,e,f,by,q){crack(s,e,f,by==='bow'?(q.heavy?5:3):q.charged?7:q.damage+2,false)},
    step(s,e,dt){
      const p=s.p,t=age(s,e);
      if(e.pinionDown){
        e.pinionDown=false;e.round++;e.sealed=true;e.heat=[];
        plan(s,e,'sink',.72,'recover');return;
      }
      switch(e.move){
        case 'sight':
          e.shotX=clamp(p.x,e.L+36,e.R-36);
          if(over(s,e)){
            // The shutters close. Additional shells have independent marks.
            e.heat=[e.shotX];
            if(e.round>0&&e.salvos%2===0){
              const sign=e.shotX<e.C?1:-1;
              e.heat.push(e.shotX+sign*286);
              if(e.round===2&&abs(e.shotX-e.C)<340)e.heat.push(e.shotX-sign*286);
            }
            plan(s,e,'lock',.67-.045*e.round,'windup');
            gesture(s,e,e.span,1.22);
            cue(s,e,'lock',e.shotX,e.G-20);
          }
          break;
        case 'lock':
          if(t>=.125&&e.boltAt!==e.at){e.boltAt=e.at;cue(s,e,'tick',e.shotX,e.G-20)}
          if(over(s,e)){
            plan(s,e,'lob',.31,'attack');cue(s,e,'mortar');
          }
          break;
        case 'lob':
          if(over(s,e)){
            plan(s,e,'barrage',.16,'attack');
            impact(s,e,'land',e.shotX,e.G,.72);
            for(const x of e.heat){
              fx(s,e,'fire',x,e.G,'#ff7d31',.72);
              if(abs(e.pinion.x-x)<124)crack(s,e,e.pinion,14,true);
            }
          }
          break;
        case 'barrage':
          if(p.y>e.G-126&&e.heat.some(x=>abs(p.x-x)<95))contact(s,e,e,unit(p.x-e.shotX));
          if(over(s,e)){
            e.heat=[];
            plan(s,e,'reload',.8,'recover');
          }
          break;
        case 'reload':
          if(over(s,e)){
            if(e.salvos%2===0){
              plan(s,e,'piston',.83,'windup');
              cue(s,e,'plant',e.pinion.x,e.G);
            }else sight(s,e);
          }
          break;
        case 'piston':
          if(over(s,e)){
            plan(s,e,'shock',1.65,'attack');
            impact(s,e,'land',e.pinion.x,e.G);
          }
          break;
        case 'shock':{
          const dx=p.x-e.pinion.x;
          if(abs(abs(dx)-t*705)<53&&p.y>e.G-59)contact(s,e,e,unit(dx));
          if(over(s,e))sight(s,e);
          break;
        }
        case 'sink':
          if(over(s,e)){
            e.toX=e.L+(e.round===1?447:808);e.fromX=e.x;
            turn(s,e,unit(e.toX-e.x));
            plan(s,e,'trudge',1.04,'run');cue(s,e,'march');
          }
          break;
        case 'trudge':
          stride(e,mix(e.fromX,e.toX,ease(progress(s,e))),dt,810);
          if(over(s,e)){
            e.x=e.toX;turn(s,e,-1);
            plan(s,e,'brace',.42);
          }
          break;
        case 'brace':if(over(s,e))layFoot(s,e);break;
      }
    },
    hint(s,e){
      if(e.move==='sight'&&e.pinion)return guide(s,e.pinion.x,'Lure the shell to the gold ankle');
      if(e.move==='lock'||e.move==='lob')return danger(s,e,'dash','Solid line • leave the blast');
      if(e.move==='piston'||e.move==='shock')return danger(s,e,'jump','Leap over the shock wave',
        abs(s.p.x-e.pinion.x)/705+(e.move==='piston'?left(s,e):-age(s,e)));
      if(e.move==='reload')return prompt('attack','Break the ankle pin');
    }
  };

  // II. The loom. Two shuttles share a lane for a Wake Cut. Loose thread
  // bows under its own weight. Only the short snap of a tight line bites.
  const shuttle=[2,5,1,4,0,3];
  function weave(s,e){
    e.sealed=false;e.nodes.length=0;e.threads=[];
    const side=e.x>e.C?-1:1;
    e.side=side;turn(s,e,side);
    for(let i=0;i<2;i++){
      const j=2*e.round+i;
      if(!e.limbs[shuttle[j]])continue;
      const x=e.C+side*(i?-120:120),y=e.G-(i?157:136);
      const f=fixture(e,'knot',x,y,31,{live:false,arm:shuttle[j],from:i?e.C-side*548:e.C+side*548,
        tie:s.time+.86+.46*i,snap:s.time+2.14+.79*i,front:true});
      e.threads.push(f);
    }
    cue(s,e,'tick',e.threads[0].from,e.G-118);
    plan(s,e,'stitch',3.42,'windup');
    gesture(s,e,.82,.85,.16);
  }
  function unpick(s,e,f,by){
    if(f.broken||!f.live)return;
    f.broken=true;f.cut=s.time;e.limbs[f.arm]=false;
    mark(s,e,f.x,f.y,'#ff758e','castoff');
    fx(s,e,'porcelain',e.x+(f.arm>2?1:-1)*85,e.G-115,'#ffc1b7',.84,{dir:f.arm>2?1:-1});
    spend(s,e,12,f);
    if(by==='snag')e.snagged=true;
    if(!e.threads.some(k=>!k.broken))e.unravel=true;
  }
  function wakeKnot(s,e,f,w){
    // A close knot can catch the physical edge a few frames before the
    // wake reaches it. Both contacts belong to the same released swing.
    w.flash.push({x:f.x,y:f.y,t:s.time});
    unpick(s,e,f,'wake');
    w.arms=(w.arms||0)+1;
    if(w.arms===2){flair(s,'unpick');w.done=s.time;return}
    const other=e.threads.find(exposed);
    if(other&&(other.x-w.x)*w.dir>0){
      const slope=clamp((other.y-w.y)/max(1,abs(other.x-w.x)),-.8,.8);
      w.dx=1380*w.dir/hypot(1,slope);w.dy=slope*abs(w.dx);
      w.woven=true;
    }
  }
  function balcony(s,e){
    const side=e.x<e.C?1:-1;
    const wall=e.wallPanel={id:'court',boss:'nermin',type:'wallrun',kind:'tiles',x:e.C+side*365-166,y:e.G-306,w:332,h:202};
    (s.lanes.wallrun||(s.lanes.wallrun=[])).push(wall);
    ledge(s,e,wall.x+166,wall.y+100,wall.w,'ledge');
    impact(s,e,'gallery',wall.x+166,wall.y+100);
  }
  const nermin={
    id:'2',title:'Nermin',epithet:'The Seamstress  •  Immortal I',
    hp:72,height:226,r:49,phases:[2/3,1/3],fallCue:'castoff',death:2.45,
    setup(s,e){anchors(s,e,[[e.L+265,e.G-195],[e.R-265,e.G-195]])},
    start:weave,
    hit(s,e,f,by){
      const w=by==='blade'&&s.wakes?.find(q=>q.swing===s.p.swingId&&!q.done);
      if(w)wakeKnot(s,e,f,w);
      else unpick(s,e,f,by);
    },
    wakeHit(s,e,w){
      if(e.hp<=0||!e.threads?.length)return;
      // The wave bends toward the pair of live knots only on release.
      if(!w.woven){
        w.woven=true;
        const aim=e.threads.filter(f=>exposed(f)&&(f.x-w.x)*w.dir>24).sort((a,b)=>abs(a.x-w.x)-abs(b.x-w.x))[0];
        if(aim){
          const slope=clamp((aim.y-w.y)/abs(aim.x-w.x),-.63,1.05),speed=1380/hypot(1,slope);
          w.dx=speed*w.dir;w.dy=speed*slope;
        }
      }
      for(const f of e.threads){
        if(!exposed(f)||abs(f.x-w.x)>41||abs(f.y-w.y)>70)continue;
        wakeKnot(s,e,f,w);
        if(w.done)break;
      }
    },
    step(s,e){
      const p=s.p,t=age(s,e),u=progress(s,e);
      if(e.unravel){
        e.unravel=false;e.round++;e.sealed=true;e.snagged=false;
        e.landFrom=e.y;e.fromX=e.x;
        plan(s,e,'fray',1.1,'recover');
        if(e.round===1)e.balconyAt=s.time;
        return;
      }
      if(e.balconyAt!=null&&!e.wallPanel&&s.time-e.balconyAt>=.94)balcony(s,e);
      switch(e.move){
        case 'fray':
          e.y=mix(e.landFrom,e.G,ease(u*1.5));
          if(over(s,e)){
            e.threads=[];e.fromX=e.x;
            e.toX=e.C+unit(e.C-e.x,1)*362;
            plan(s,e,'cross',.84,'run');gesture(s,e,.42,2.36,0,.86);cue(s,e,'leap');
          }
          break;
        case 'cross':
          e.x=mix(e.fromX,e.toX,ease(u));e.y=e.G-162*sin(u*PI);
          if(over(s,e)){
            e.y=e.G;e.landed=s.time;
            fx(s,e,'dust',e.x,e.G,'#d6aa91',.45);
            weave(s,e);
          }
          break;
        case 'stitch':
          for(const f of e.threads){
            if(f.broken)continue;
            if(s.time>=f.tie-.42&&!f.clicked){f.clicked=true;cue(s,e,'tick',f.x,f.y)}
            if(s.time>=f.tie&&!f.live){f.live=true;mark(s,e,f.x,f.y,'#ffb093','taut')}
            // Wind up to the snap. Starting the arm on the damaging frame
            // makes the line cut visibly before her fingers close.
            if(!f.pulled&&s.time>=f.snap-.38){
              f.pulled=true;gesture(s,e,max(.05,f.snap-s.time),2.3,0,.76);
            }
            if(s.time<f.snap||s.time>f.snap+.16)continue;
            if(!f.twang){f.twang=true;cue(s,e,'whirl',f.x,f.y)}
            if(inLane(p,f.x,f.from)&&p.y>e.G-92&&abs(p.x-f.x)>42)contact(s,e,f,unit(f.x-f.from),true);
          }
          if(over(s,e)){
            const f=e.threads.find(exposed);
            if(!f)break;
            e.fromX=e.x;e.toX=f.x;e.needle=clamp(p.x,e.L+56,e.R-56);
            plan(s,e,'vault',.92,'windup');gesture(s,e,.91);
            cue(s,e,'throw');
          }
          break;
        case 'vault':
          e.x=mix(e.fromX,e.toX,ease(u));e.y=e.G-151*sin(PI*u);
          if(over(s,e)){
            e.y=e.G;
            if(abs(p.x-e.needle)<79&&p.y>e.G-143)contact(s,e,e,unit(p.x-e.needle),true);
            fx(s,e,'thorn',e.needle,e.G,'#ff527e',.5);
            e.snagged=false;plan(s,e,'snag',2.56,'stunned');lift(s,e,e.span);
          }
          break;
        case 'snag':
          if(over(s,e)){
            e.fromX=e.x;e.toX=e.C+e.side*367;
            e.nodes=[];e.threads=[];
            plan(s,e,'cross',.78,'run');gesture(s,e,.39,2.56,0,.89);cue(s,e,'leap');
          }
          break;
      }
    },
    fall(s,e){
      if(e.wallPanel)s.lanes.wallrun=s.lanes.wallrun.filter(w=>w!==e.wallPanel);
      e.threads=[];e.wallPanel=null;
    },
    hint(s,e){
      if(e.move==='snag')return prompt('attack','She’s tangled • cut the arms');
      if(e.move==='vault')return danger(s,e,'dash','Evade the falling needle');
      if(e.move==='stitch'){
        const f=e.threads.find(k=>!k.broken&&s.time<k.snap+.1&&s.time>k.snap-.65&&inLane(s.p,k.x,k.from));
        if(f)return danger(s,e,'jump','Jump the taut thread',f.snap-s.time);
        if(s.wake&&!s.wake.spent)return prompt('attack','Wake Cut through both knots');
        if(e.threads.some(exposed))return prompt('bow','Sever the glowing knots');
        if(s.nearHook)return prompt('grapple','Swing into a Wake Cut');
        return prompt('attack','Wait for the knots to tighten',false);
      }
    }
  };

  // III. Two short whistles open the ports. A sustained whistle sends the
  // whole deck sideways. In the engine room the hook winds the same capstan
  // that a close cut or arrow can turn.
  function whistles(s,e){
    e.salvo=(e.salvo||0)+1;e.double=false;e.guns=[];e.nodes=[];
    plan(s,e,'ports',1.16,'windup');cue(s,e,'horn');
    const dir=e.round?-1:1;
    for(let i=0;i<2;i++){
      const gx=e.C+dir*(i?14:-322);
      const g=fixture(e,'port',gx,e.G-119,36,{live:false,broken:e.shut[e.round*2+i],id:e.round*2+i});
      e.guns.push(g);
    }
    supply(s,62);
  }
  function listDeck(s,e){
    e.nodes=[];e.rollDir=e.round?1:-1;
    e.craneX=clamp(s.p.x+e.rollDir*96,e.L+80,e.R-80);
    e.slid=false;cue(s,e,'horn');
    plan(s,e,'heel',1.12,'windup');gesture(s,e,1.25,1.2,.12,.54);
  }
  function cabin(s,e){
    e.cabinAt=s.time;e.sealed=true;e.fromX=e.x;e.dive=1;
    e.nodes=[];e.guns=[];e.rollDir=0;anchors(s,e,[]);
    plan(s,e,'aboard',1.6,'run');cue(s,e,'gate');
  }
  function hoist(s,e){
    const x=e.L+(e.turns===1?1087:191);
    const release=e.turns===2;
    e.nodes=[];e.sealed=false;e.crank=null;e.lampAt=s.time;
    e.crank=fixture(e,release?'brake':'capstan',x,e.G-112,40);
    anchors(s,e,release?[]:[[x,e.G-242]]);
    plan(s,e,'wind',2.28);
    supply(s,37);
  }
  function windAnchor(s,e,f){
    if(!exposed(f))return;
    f.broken=true;
    e.woundAt=s.time;mark(s,e,f.x,f.y,'#91ffe3','gear');
    if(e.turns<2){
      ++e.turns;
      spend(s,e,12,f);
      plan(s,e,'ratchet',1.02,'recover');gesture(s,e,.43,1.85,0,.33);
      cue(s,e,'catch',e.C,e.G-224);
    }else{
      anchors(s,e,[]);e.nodes=[];
      plan(s,e,'castoff',1.12,'attack');
      cue(s,e,'castoff',e.C,e.G-292);
    }
  }
  const rauf={
    id:'3',title:'Rauf',epithet:'Leviathan  •  Immortal II',hp:96,height:283,r:112,phases:[.5,.25],
    fallCue:'keel',death:3.2,
    setup(s,e){e.shut=[false,false,false,false];e.turns=e.rollDir=0},
    start:whistles,
    hit(s,e,f,by){
      if(f.type==='board'){f.broken=true;return}
      if(f.type!=='port')return windAnchor(s,e,f);
      f.broken=e.shut[f.id]=true;
      mark(s,e,f.x,f.y,'#9cffdd','stile');
      if(e.salvo===1&&by==='bow'&&++e.bowLocks===2)flair(s,'salvo');
      spend(s,e,12,f);
    },
    step(s,e,dt){
      const p=s.p,t=age(s,e),u=progress(s,e);
      if(e.bowLocks==null)e.bowLocks=0;
      if(e.move==='wind'||e.move==='engine'){
        if(e.turns<2&&p.cordAt===e.anchors[0]&&p.cordEnd>e.lampAt){
          windAnchor(s,e,e.crank);return;
        }
      }
      switch(e.move){
        case 'ports':
          if(t>.43&&!e.double){e.double=true;cue(s,e,'horn',e.x,e.G-200,.5)}
          if(over(s,e)){
            for(const g of e.guns)g.live=!g.broken;
            plan(s,e,'salvo',3.36,'windup');
            cue(s,e,'gallery',e.C,e.G-112);
            gesture(s,e,3.36,1.1);
          }
          break;
        case 'salvo':
          if(!e.guns.some(exposed)&&t>.5){
            plan(s,e,'jam',.58,'recover');cue(s,e,'dud');break;
          }
          if(t>=e.span-.89&&e.bracketAt!==e.at){
            e.bracketAt=e.at;e.target=clamp(p.x,e.L+40,e.R-40);
            cue(s,e,'lock',e.target,e.G);
          }
          if(over(s,e)){
            const open=e.guns.filter(exposed);
            plan(s,e,'fire',.6,'attack');
            cue(s,e,'mortar');
            open.forEach((f,i)=>{f.live=false;f.shell=e.target+(i?unit(e.C-e.target)*208:0)});
          }
          break;
        case 'fire':
          if(t>.36){
            for(const g of e.guns){
              if(g.shell==null)continue;
              if(!g.hitAt){
                g.hitAt=s.time;impact(s,e,'anchor',g.shell,e.G);
                fx(s,e,'fire',g.shell,e.G,'#ffa43a');
              }
              if(abs(p.x-g.shell)<94&&p.y>e.G-131)contact(s,e,g,unit(p.x-g.shell));
            }
          }
          if(over(s,e))listDeck(s,e);
          break;
        case 'jam':
          if(over(s,e))listDeck(s,e);
          break;
        case 'heel':
          if(over(s,e)){
            e.rollStart=s.time;plan(s,e,'roll',1.25,'attack');cue(s,e,'rumble');
          }
          break;
        case 'roll':{
          if(p.ground&&p.action!=='dash'){
            p.x=clamp(p.x+e.rollDir*dt*258*sin(PI*u),e.L+27,e.R-27);
          }
          // Dropping a shoulder under the travelling jib buys the whole pass.
          const crane=e.craneX-e.rollDir*(u-.47)*1200;
          if(abs(crane-p.x)<139&&p.action==='dash')e.slid=true;
          if(abs(crane-p.x)<76&&p.y>e.G-259&&!e.slid)contact(s,e,e,-e.rollDir);
          if(over(s,e)){
            e.rollDir=0;
            if(e.guns.some(g=>!g.broken)){whistles(s,e);break}
            if(!e.round){
              e.round=1;e.fromX=e.x;turn(s,e,-1);
              plan(s,e,'steam',1.42,'run');cue(s,e,'swell');break;
            }
            e.guns=[];
            e.board=fixture(e,'board',e.C,e.G-109,41);
            anchors(s,e,[[e.C,e.G-244]]);plan(s,e,'board',4.5);cue(s,e,'anchor',e.C,e.G-239);
          }
          break;
        }
        case 'steam':
          stride(e,mix(e.fromX,e.L+301,ease(u)),dt,740);
          if(over(s,e)){turn(s,e,1);whistles(s,e)}
          break;
        case 'board':
          if(e.board.broken||p.cordAt===e.anchors[0]&&p.cordEnd>=e.at)cabin(s,e);
          else if(over(s,e))listDeck(s,e);
          break;
        case 'aboard':
          e.x=mix(e.fromX,e.C,ease(u));e.y=e.G+sin(PI*u)*max(0,170*(1-u));
          if(over(s,e)){
            e.y=e.G;e.dive=0;e.stats.height=247;hoist(s,e);
          }
          break;
        case 'wind':
          if(over(s,e)){
            e.target=clamp(p.x,e.L+38,e.R-38);
            plan(s,e,'engine',1.19,'windup');
            gesture(s,e,.96);cue(s,e,'torch',e.target,e.G);
          }
          break;
        case 'engine':
          if(t>=.96){
            if(!e.steamAt||e.steamAt<e.at){
              e.steamAt=s.time;fx(s,e,'steam',e.target,e.G,'#8ceccf',.76);
              impact(s,e,'coal',e.target,e.G);
            }
            if(abs(p.x-e.target)<87&&p.y>e.G-237)contact(s,e,e,unit(p.x-e.target));
          }
          if(over(s,e))plan(s,e,'wind',1.77);
          break;
        case 'ratchet':if(over(s,e))hoist(s,e);break;
        case 'castoff':
          if(t>.86&&!e.breached){
            e.breached=true;impact(s,e,'anchor',e.C,e.G-122,1);
            fx(s,e,'fire',e.C,e.G,'#ffbb5b',1.5);
            spend(s,e,e.hp,{x:e.C});
          }
          break;
      }
    },
    hint(s,e){
      if(e.move==='ports')return prompt('bow','Two whistles • wait for the ports',false);
      if(e.move==='salvo')return prompt('bow','Jam the open gunports',true);
      if(e.move==='fire')return danger(s,e,'dash','Clear the shell marks',.36-age(s,e));
      if(e.move==='heel'||e.move==='roll')return danger(s,e,'dash','Slide under the crane',
        e.move==='roll'?.59-age(s,e):.59+left(s,e));
      if(e.move==='board')return s.nearHook?prompt('grapple','Catch the anchor'):guide(s,e.C,'Reach the boarding chain');
      if(e.move==='engine'&&abs(s.p.x-e.target)<126)return danger(s,e,'dash','Dodge the steam jet',.96-age(s,e));
      if(e.move==='wind'||e.move==='engine')return prompt('bow',e.turns<2?'Turn the ship’s capstan':'Release the anchor');
    }
  };

  // IV. Three moving carriages. On the air, the copies are valid targets
  // as far as the bow is concerned. Weight, a wet wheel and the cable reveal
  // which one stops the train. Every stop opens its doors independently.
  function simulcast(s,e){
    const trip=e.broadcast++,place=[2,0,1,0,2,1,2,1,0][trip%9];
    e.nodes=[];e.cars=[];e.real=place;e.stationAt=s.time;e.shutter=null;
    e.floorHP=48-24*e.round;
    e.call=['bass','spot','bass','spot'][trip%4];
    for(let i=0;i<3;i++){
      const x=e.L+234+406*i;
      const roof=e.round>0&&i===(trip+2)%3;
      const base=e.G-(roof?155:0);
      const f=fixture(e,'channel',x,base-90,43,{id:i,live:false,roof,base,front:true});
      if(roof)ledge(s,e,x,base,285,'steel');
      e.cars.push(f);
    }
    const f=e.cars[place];e.x=f.x;e.y=f.base;
    e.sinking=0;e.signalHit=false;e.wordsAt=-1;
    turn(s,e,unit(s.p.x-e.x,-1));
    plan(s,e,'tune',.72);
    cue(s,e,'eyes',e.x,e.y-147);s.emit('trambell',pos(s,e));
  }
  function onAir(s,e){
    e.castTime=s.time;e.channel=true;
    for(const f of e.cars)f.live=true;
    plan(s,e,'onair',3.7-.27*e.round,'windup');gesture(s,e,.44,.77,.12,.78);
    cue(s,e,'clang',e.x,e.y);
    fx(s,e,'spray',e.x,e.y,'#9ff6fa',.83);
    e.speaker=e.x;e.callX=clamp(s.p.x,e.L+80,e.R-80);
  }
  function call(s,e){
    e.channel=false;e.overAt=s.time;
    for(const f of e.cars)f.live=false;
    const x=clamp(s.p.x,e.L+40,e.R-40);
    e.callX=x;e.spots=[x];
    if(e.round>=1)e.spots.push(x+unit(e.C-x)*302);
    turn(s,e,unit(s.p.x-e.x,e.face));
    plan(s,e,'broadcast',.94,'windup');
    gesture(s,e,.94);cue(s,e,'charge',e.x,e.y-100);
  }
  const leyla={
    id:'4',title:'Leyla',epithet:'The Prompter  •  Immortal III',hp:72,height:190,r:38,phases:[2/3,1/3],death:2.5,fallCue:'silent',
    setup(s,e){e.broadcast=0;e.clean=true;e.sinking=0;e.evacuated=[]},
    start:simulcast,
    hit(s,e,f,by){
      if(f.id!==e.real){
        e.clean=false;f.broken=true;f.lost=s.time;
        mark(s,e,f.x,f.y,'#ff9de6','shade');
        return;
      }
      e.signalHit=true;e.channel=false;e.shutter=f.id;e.opened=s.time;
      for(const k of e.cars){k.live=false;if(k!==f)k.lost=s.time}
      if(e.clean&&e.broadcast===3)flair(s,'live');
      e.evacuated[e.round]=f.id;
      s.emit('trambell',pos(s,e));
      lift(s,e,3.26);
      plan(s,e,'exit',3.26,'stunned');gesture(s,e,.18,.81,.06);
      // The hit that identifies her and the finishing cut share one swing.
      if(by==='blade')e.lastSwing=s.p.swingId;
      spend(s,e,min(9,e.hp-e.floorHP),f);
    },
    step(s,e){
      const p=s.p,t=age(s,e),u=progress(s,e);
      switch(e.move){
        case 'tune':
          if(over(s,e))onAir(s,e);break;
        case 'onair':
          e.sinking=ease(t*5)*(1+.13*sin(20*t)*Math.exp(-2*t));
          if(over(s,e)){
            e.clean=false;call(s,e);
          }
          break;
        case 'exit':
          if(over(s,e)||t>=1.5&&e.hp===e.floorHP){
            if(e.hp===e.floorHP)e.round++;
            plan(s,e,'depart',.84,'run');
            cue(s,e,'gate',e.x,e.y);
          }
          break;
        case 'broadcast':
          if(over(s,e)){
            plan(s,e,'signal',e.call==='bass'?1.53:.18,'attack');
            impact(s,e,'beam',e.x,e.y-97);
            if(e.call==='spot')for(const x of e.spots)fx(s,e,'spray',x,e.G,'#ff53af',.5);
          }
          break;
        case 'signal':
          if(e.call==='spot'){
            if(e.spots.some(x=>abs(x-p.x)<75))contact(s,e,e,unit(p.x-e.callX));
          }else if(abs(abs(p.x-e.speaker)-t*816)<64&&p.y>e.G-71){
            contact(s,e,e,unit(p.x-e.speaker),true);
          }
          if(over(s,e)){
            plan(s,e,'depart',.66,'run');cue(s,e,'gate',e.x,e.y);
          }
          break;
        case 'depart':
          e.sinking=1-ease(u);
          if(over(s,e)){removeDecks(s,e);simulcast(s,e)}
          break;
      }
    },
    fall(s,e){e.lightsOut=s.time;e.sinking=0},
    hint(s,e){
      if(e.move==='tune'||e.move==='onair')return prompt('attack','Find the taut microphone cable');
      if(e.move==='exit')return prompt('attack','Doors open • cut the signal');
      if(e.move==='broadcast'||e.move==='signal'){
        return e.call==='bass'?danger(s,e,'jump','Jump the sound wave',abs(s.p.x-e.speaker)/816+(e.move==='broadcast'?left(s,e):-age(s,e))):
          danger(s,e,'dash','Leave the spotlight');
      }
    }
  };

  // V. Record positions, not a prediction. Sample motion at 40 Hz, but
  // collect the exact contact instant, origin and vector of each cut or arrow.
  // The replay cannot read live inputs or turn after its golden preview.
  function saveCut(s,e,reach,dir,heavy){
    const p=s.p;
    e.cuts.push({at:age(s,e),x:p.x,y:p.y-82,X:p.x+dir*reach,Y:p.y-82,dir,heavy});
  }
  function tracePose(p){
    // Keep the recorded hands, gait and timing without retaining any live
    // targets. The echo will still finish its old cut if the player turns.
    const copy={};
    for(const k in p)if(typeof p[k]!=='object')copy[k]=p[k];
    if(p.stroke)copy.stroke={...p.stroke};
    if(p.hook)copy.hook={x:p.hook.x,y:p.hook.y,tether:true};
    return copy;
  }
  function copyMoves(s,e){
    const p=s.p,t=age(s,e);
    if(!e.recording.length||e.recording.at(-1).time<=t-.02499){
      e.recording.push({time:t,x:p.x,y:p.y,face:p.face,stride:p.stridePx,trace:tracePose(p),
        run:p.action==='run',swing:p.action==='attack'?sin(p.progress*PI):0,
        bow:p.action==='bow',aim:p.aim,air:!p.ground});
    }
    for(const q of s.shots){
      if(q.kind!=='arrow'||e.written.has(q))continue;
      e.written.add(q);
      const x=q.x-q.vx*.06,y=q.y-q.vy*.06;
      e.cuts.push({at:t,x,y,X:x+q.vx*1.05,Y:y+q.vy*1.05,dir:unit(q.vx),arrow:true,heavy:q.heavy});
    }
  }
  function record(s,e){
    e.round++;e.recording=[];e.cuts=[];e.written=new WeakSet(s.shots);e.broke=0;
    e.sealed=true;e.image=null;e.cursor=0;e.echoAt=-1;e.inkSwing=s.p.swingId-1;
    plan(s,e,'record',4,'windup');gesture(s,e,.71,.51,.4,.36);cue(s,e,'tick');
    supply(s,50);copyMoves(s,e);
  }
  function beside(x,y,a,b,pad){
    const dx=b.x-a.x,dy=b.y-a.y,u=sat(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1));
    return hypot(x-a.x-u*dx,y-a.y-u*dy)<pad;
  }
  function replay(s,e,t){
    const frames=e.recording;
    while(e.cursor+1<frames.length&&frames[e.cursor+1].time<=t)e.cursor++;
    const a=frames[e.cursor],b=frames[e.cursor+1]||a,u=sat((t-a.time)/(b.time-a.time||1));
    e.image={...a,x:mix(a.x,b.x,u),y:mix(a.y,b.y,u),stride:mix(a.stride,b.stride,u),swing:mix(a.swing,b.swing,u)};
    for(const k of e.cuts){
      const since=t-k.at;
      if(since<-.48||since>.13)continue;
      if(!k.told){cue(s,e,'steel',k.x,k.y,.32);k.told=true}
      if(since<0)continue;
      const end={x:k.X,y:k.Y};
      if(!k.played){
        k.played=true;cue(s,e,k.arrow?'throw':'whoosh',k.x,k.y,.52);
        for(const spire of e.columns){
          if(spire.broken||!beside(spire.x,spire.y,k,end,97))continue;
          spire.broken=true;spire.shatter=s.time;e.broke++;
          mark(s,e,spire.x,spire.y,'#afedff','crack');
          fx(s,e,'glass',spire.x,spire.y,'#97e2ff',1.06);
          spend(s,e,24,spire);
          if(e.broke===2)flair(s,'record');
        }
      }
      if(beside(s.p.x,s.p.y-72,k,end,57))contact(s,e,k,k.dir,true);
    }
  }
  const kenji={
    id:'5',title:'Kenji',epithet:'The Archivist  •  Immortal IV',hp:116,height:180,r:33,phases:[92/116,68/116],
    material:'armor',fallCue:'shade',death:2.6,
    setup(s,e){
      e.columns=[-1,1].map(side=>({x:e.C+side*214,y:e.G-104}));
    },
    start:record,
    hit(){},
    step(s,e,dt){
      const p=s.p,t=age(s,e),u=progress(s,e);
      switch(e.move){
        case 'record':
          copyMoves(s,e);
          if(t>=3.35&&!e.chimed){cue(s,e,'eyes',p.x,p.y-93);e.chimed=true}
          if(over(s,e)){
            e.chimed=false;plan(s,e,'rewind',.83,'recover');gesture(s,e,.86,.9);
            cue(s,e,'shade',e.recording[0].x,e.G);
          }
          break;
        case 'rewind':
          if(over(s,e)){
            e.echoAt=s.time;plan(s,e,'playback',4.2,'attack');
          }
          break;
        case 'playback':
          replay(s,e,t);
          if(e.hp===68){
            e.dropAt=s.time;e.fromX=e.x;e.image=null;plan(s,e,'drop',1.63,'recover');
            impact(s,e,'crack',e.C,e.G,.92);
            for(let j=0;j<5;j++)fx(s,e,'glass',e.L+140+j*249,e.G-23,'#bdedff',1.34);
          }else if(over(s,e)){
            e.image=null;
            // An empty recording is harmless. Its owner still has a blade.
            e.lane=clamp(p.x,e.L+48,e.R-48);
            turn(s,e,unit(e.lane-e.x,e.face));
            plan(s,e,'split',.93,'windup');gesture(s,e,.93);cue(s,e,'steel');
          }
          break;
        case 'split':
          if(over(s,e)){
            plan(s,e,'slash',.18,'attack');
            fx(s,e,'thorn',e.lane,e.G,'#83daff');
            impact(s,e,'steel',e.lane,e.G);
          }
          break;
        case 'slash':
          if(abs(p.x-e.lane)<108&&p.y>e.G-188)contact(s,e,e,e.face,true);
          if(over(s,e))record(s,e);
          break;
        case 'drop':
          stride(e,mix(e.fromX,e.L+963,ease(u)),dt,500);
          if(over(s,e))drawSwords(s,e);
          break;
      }
    },
    hint(s,e){
      if(e.move==='record')return prompt('attack','Record a strike through the glass pillars');
      if(e.move==='playback'||e.move==='rewind'){
        const t=s.time-e.echoAt;
        const hit=e.move==='playback'&&e.cuts.find(k=>k.at>t-.13&&k.at<t+.74&&beside(s.p.x,s.p.y-72,k,{x:k.X,y:k.Y},64));
        return hit?danger(s,e,'parry','Parry your recorded strike',hit.at-t):prompt('dash','Step clear of the golden trail');
      }
      if(e.move==='split')return danger(s,e,'dash','Dodge the glass cut');
    }
  };

  // VI. The stag is blind. Footfall, a bowstring and a struck pipe leave
  // distinct rings. Once her head dips, even a new sound cannot turn her.
  function listen(s,e){
    e.sealed=false;e.nodes=[];e.caught=false;e.redirect=null;e.stamped=false;
    e.gallop=0;e.endNoise=-1;
    e.pipes.forEach(f=>{f.live=true;f.broken=false;f.manual=abs(f.x-e.x)<210;e.nodes.push(f)});
    // Airborne and submerged feet give her no new position. A previous
    // dry footfall still counts after she frees herself from the last gate.
    const p=s.p,quiet=!p.ground||p.hook||e.round&&abs(p.x-e.C)<385;
    e.heard=clamp(quiet?(e.trail??e.C):p.x,e.L+48,e.R-48);
    e.lastStep=p.stridePx;e.soundAt=s.time;
    plan(s,e,'listen',2.4-.22*e.round,'windup');gesture(s,e,.37,1.97,0,.18);
    cue(s,e,'hiss',e.x,e.G-210);
    supply(s,47);
  }
  function charge(s,e){
    e.nodes=[];
    for(const f of e.pipes)f.live=false;
    const dir=unit(e.heard-e.x,e.face);
    turn(s,e,dir);
    e.fromX=e.x;e.toX=dir>0?e.R-173:e.L+173;e.nearGate=abs(e.fromX-e.toX)<55;
    e.runTime=.23+abs(e.toX-e.fromX)/(e.round?1080:915);
    e.heels=false;e.reached=false;
    plan(s,e,'lower',.9-.05*e.round,'windup');
    gesture(s,e,e.span,1.5,e.runTime+2.6);
    cue(s,e,'lock',e.heard,e.G);
  }
  function stopStag(s,e){
    if(!e.redirect)e.lastPipe=-1;
    else{
      // Repeating a pipe starts a new pair on that same side.
      if(e.lastPipe>=0&&e.redirect.id!==e.lastPipe)flair(s,'pipes');
      e.lastPipe=e.redirect.id;
    }
    if(e.hit&&!e.redirect||e.nearGate){
      e.fromX=e.x;e.toX=clamp(e.x-e.face*305,e.L+209,e.R-209);
      plan(s,e,'back',1.28,'run');e.poseHold=0;
      return;
    }
    e.caught=true;e.crash=s.time;e.pinned=e.face;
    e.roundLost=0;
    impact(s,e,'crack',e.x+e.face*145,e.G-96,.88);
    fx(s,e,'dust',e.x+e.face*137,e.G,'#efc084');
    const back=e.x-e.face*18;
    e.back=ledge(s,e,back,e.G-135,209,'steel');
    for(let i=0;i<2;i++)if(e.limbs[e.round*2+i]){
      fixture(e,'latch',e.x+e.face*(i?40:-78),e.G-151,28,{latch:e.round*2+i,front:true});
    }
    plan(s,e,'pinned',4.2,'stunned');lift(s,e,e.span);
    e.poseHold=s.time+e.span-e.poseAt-e.toPeak;
  }
  const suna={
    id:'6',title:'Suna',epithet:'The Keeper  •  Immortal V',hp:84,height:258,r:87,phases:[2/3,1/3],death:2.94,fallCue:'fallen',
    setup(s,e){
      e.lastPipe=-1;
      anchors(s,e,[[e.L+340,e.G-301],[e.R-340,e.G-301]]);
      e.pipes=[0,1].map(id=>({id,type:'pipe',x:id?e.R-87:e.L+87,y:e.G-113,r:38,ringAt:-9,front:true}));
    },
    start:listen,
    hit(s,e,f,by,q){
      if(f.type==='pipe'){
        if(e.move!=='listen')return;
        e.redirect=f;e.heard=f.x;e.soundAt=f.ringAt=s.time;f.live=false;
        e.nodes=[];
        turn(s,e,unit(e.heard-e.x,e.face));
        gesture(s,e,.22,2.3,0,.21);cue(s,e,'clang',f.x,f.y,.75);
        s.emit('bell',{...pos(s,e,f.x,f.y)});
        return;
      }
      f.live=false;f.broken=true;e.limbs[f.latch]=false;e.roundLost++;
      mark(s,e,f.x,f.y,'#ffe597','stile');
      spend(s,e,14,f);
    },
    step(s,e,dt){
      const p=s.p,t=age(s,e),u=progress(s,e);
      const water=e.round>0&&abs(p.x-e.C)<385;
      const step=!water&&p.ground&&(!e.grounded||p.stridePx-e.lastStep>115);
      const sword=p.action==='attack'&&p.swingId!==e.lastSwingNoise;
      const arrow=p.action==='bow'&&p.fired&&!e.lastShot;
      e.lastShot=p.action==='bow'&&p.fired;
      e.grounded=p.ground;
      if(step||sword||arrow){
        if(step)e.lastStep=p.stridePx;
        if(sword)e.lastSwingNoise=p.swingId;
        e.trail=p.x;
        if(e.move==='listen'&&!e.redirect){
          e.heard=p.x;
          if(sword||arrow||s.time-e.soundAt>.23)e.soundAt=s.time;
        }
      }
      switch(e.move){
        case 'listen':{
          if(!e.redirect&&abs(e.x-e.heard)>80)turn(s,e,unit(e.heard-e.x,e.face));
          if(over(s,e)||e.redirect&&s.time-e.soundAt>.67)charge(s,e);
          break;
        }
        case 'lower':
          if(over(s,e)){plan(s,e,'gallop',e.runTime,'attack');cue(s,e,'roar')}
          break;
        case 'gallop':{
          const prev=e.x;
          stride(e,mix(e.fromX,e.toX,u),dt,1140);
          const head=e.x+e.face*92,from=prev+e.face*92;
          if((p.x-e.fromX)*e.face>=-43&&inLane(p,from-e.face*75,head+e.face*46)&&p.y>e.G-128){
            const v=contact(s,e,e,e.face);
            if(v==='evade')e.heels=true;
          }
          if(t>e.gallop){e.gallop+=.145;fx(s,e,e.round?'spray':'dust',e.x-e.face*71,e.G,e.round?'#acdedd':'#e3bd72',.45)}
          if(over(s,e)){
            e.x=e.toX;stopStag(s,e);
          }
          break;
        }
        case 'pinned':
          if(over(s,e)||t>=.92&&!e.nodes.some(exposed)){
            if(!e.nodes.some(exposed)){
              e.round++;if(e.round===1){e.floodAt=s.time;cue(s,e,'swell',e.C,e.G)}
            }
            e.caught=false;e.nodes=[];removeDecks(s,e);
            e.poseHold=s.time-e.poseAt-e.toPeak;
            e.fromX=e.x;e.toX=e.x-e.face*99;plan(s,e,'back',1.14,'run');
          }
          break;
        case 'back':
          stride(e,mix(e.fromX,e.toX,ease(u)),dt,490);
          if(over(s,e)){
            turn(s,e,unit(e.C-e.x));
            if(e.round){
              e.surgeAt=s.time;
              plan(s,e,'water',.85,'windup');cue(s,e,'splash',e.x,e.G);
            }else listen(s,e);
          }
          break;
        case 'water':
          if(over(s,e)){plan(s,e,'bore',1.55,'attack');gesture(s,e,.21,1.47,0,.49);impact(s,e,'swell',e.x,e.G)}
          break;
        case 'bore':
          if(abs(abs(p.x-e.x)-t*760)<58&&p.y>e.G-67)contact(s,e,e,unit(p.x-e.x));
          if(over(s,e))listen(s,e);
          break;
      }
    },
    hint(s,e){
      if(e.move==='listen')return e.redirect?prompt('jump','Stay clear of the ringing pipe'):prompt('bow','Ring a pipe to turn her charge');
      if(e.move==='lower'||e.move==='gallop')return danger(s,e,'dash','Dash through the antlers',
        ((s.p.x-e.x)*e.face-145)/(abs(e.toX-e.fromX)/e.runTime||1)+(e.move==='lower'?left(s,e):0));
      if(e.move==='pinned')return prompt('attack','Break the latches on her back');
      if(e.move==='water'||e.move==='bore')return danger(s,e,'jump','Jump the flood surge',
        abs(s.p.x-e.x)/760+(e.move==='water'?left(s,e):-age(s,e)));
    }
  };

  // VII. A pair and a triplet share two junctions. The shadow of the
  // bollard is a refuge from a flash, never a compulsory mastery check.
  const seats=17;
  function focus(s,e){
    e.nodes=[];e.spares=[];e.lines=e.round?3:2;
    const d=e.round?1:-1;
    const x=e.C+d*188;
    e.shadow=x-d*26;e.safe=e.round?88:114;
    for(let j=0;j<e.lines;j++){
      const sx=e.round?[128,596,1130][j]:[118,681][j];
      const body=fixture(e,'spare',e.L+sx,e.G-107,40,{manual:true,number:j,front:true});
      e.spares.push(body);
    }
    e.joint=fixture(e,'link',x,e.G-92,31,{live:false,front:true});
    e.lightFrom=e.x+e.face*94;
    e.spread=e.round?691:1021;
    e.lightTo=e.lightFrom+e.face*e.spread;
    plan(s,e,'focus',2.27-e.round*.22,'windup');
    gesture(s,e,e.span,.95,.24);cue(s,e,'charge',e.x,e.G-159);
    supply(s,39);
  }
  function breakLens(s,e,f){
    if(e.move!=='flash'&&e.move!=='junction'&&e.move!=='lastlink')return;
    const final=e.move==='lastlink';
    mark(s,e,f.x,f.y,'#77ffff','crack');
    const count=final?1:e.lines;
    for(let i=0;i<count;i++){
      e.limbs[e.lost++]=false;
      fx(s,e,'prism',e.x-e.face*64,e.G-135,'#9afff2',1.1,{dir:i%2?-1:1,j:i});
    }
    e.nodes=[];e.discharge=s.time;e.oldHeight=e.stats.height;
    for(const q of e.spares){
      fx(s,e,'glass',q.x,e.G-24,'#88cefc',.96);
      if(final)fx(s,e,'glass',q.x,e.G-79,'#e0f4ff',1.04);
    }
    e.stats.height=239-e.lost*9;e.stats.r=56-e.lost*3;
    spend(s,e,12*count,f);
    if(final){
      if(!e.tainted)flair(s,'spare');
      e.bare=true;e.skin='7bare';e.toPeak=0;
      e.lastGlass=e.spares[0];
      e.stats.height=174;e.stats.r=33;
      e.spares=[];e.lines=0;e.joint=null;
      e.rail=fixture(e,'grip',e.railX,e.G-57,34,{manual:true});
      plan(s,e,'retrieve',1e5);
      cue(s,e,'overdue',e.railX,e.G);
    }else{
      e.round++;
      e.fromX=e.x;e.toX=e.L+(e.round===1?246:1035);
      plan(s,e,'refraction',1.68,'recover');
    }
  }
  function gates(s,e){
    e.nodes=[];e.spares=[];e.lines=0;e.joint=null;
    e.railX=e.C-92;
    e.rail=fixture(e,'rail',e.railX,e.G-43,51,{manual:true});
    e.people=0;e.gateAt=s.time;
    plan(s,e,'plant',1e5);
    cue(s,e,'gate',e.railX,e.G);
  }
  const sinan={
    id:'7',title:'Sinan',epithet:'The Founder  •  Immortal VI',hp:168,height:239,r:56,
    material:'armor',phases:[144/168,108/168,96/168],death:3.46,
    setup(s,e){e.lost=0;e.tainted=false;e.people=0;e.flashes=0},
    start:focus,
    hit(s,e,f,by){
      switch(f.type){
        case 'spare':
          if(f.broken)break;
          f.broken=true;e.tainted=true;f.struck=s.time;
          mark(s,e,f.x,f.y,'#ff9089','stile');break;
        case 'link':breakLens(s,e,f);break;
        case 'rail':
          if(by!=='blade'||!s.p.ground)return;
          e.nodes=[];e.planted=s.time;s.p.railSword=true;s.p.plantSwing=s.p.swingId;
          e.catch=fixture(e,'lock',e.C+239,e.G-128,38,{front:true});
          mark(s,e,f.x,f.y,'#ffcd76','plant');
          plan(s,e,'unlock',1e5);supply(s,54);break;
        case 'lock':
          // The same brass stop has a hand lever at close range.
          e.nodes=[];e.crossAt=s.time;
          mark(s,e,f.x,f.y,'#a2ffe7','gate');
          plan(s,e,'crossing',5.38);break;
        case 'grip':
          if(by!=='blade'||!s.p.ground)return;
          e.nodes=[];s.p.railSword=false;s.p.plantSwing=-1;e.drawAt=s.time;
          e.lastSwing=s.p.swingId;
          mark(s,e,e.railX,e.G-48,'#faf1dc','steel');
          plan(s,e,'unsheathe',1.24,'recover');break;
      }
    },
    step(s,e,dt){
      const p=s.p,t=age(s,e),u=progress(s,e);
      switch(e.move){
        case 'focus':
          if(t>e.span-.58&&e.click!==e.at){
            e.click=e.at;e.joint.gleam=s.time;
            cue(s,e,'lock',e.joint.x,e.G);
          }
          if(over(s,e)){
            e.flashes++;e.joint.live=true;e.flashTime=s.time;
            plan(s,e,'flash',.22,'attack');
            impact(s,e,'beam',e.joint.x,e.G-55);
          }
          break;
        case 'flash':
          if(inLane(p,e.lightFrom,e.lightTo)&&abs(p.x-e.shadow)>e.safe)contact(s,e,e,e.face);
          if(over(s,e)){
            plan(s,e,'junction',2.91,'recover');e.joint.live=true;
          }
          break;
        case 'junction':
          if(over(s,e)){
            e.joint.live=false;e.target=clamp(p.x,e.L+65,e.R-65);
            plan(s,e,'shadow',1.05,'windup');gesture(s,e,1);cue(s,e,'eyes',e.target,e.G);
          }
          break;
        case 'shadow':
          if(over(s,e)){
            if(abs(p.x-e.target)<102&&p.y>e.G-181)contact(s,e,e,unit(p.x-e.target),true);
            fx(s,e,'thorn',e.target,e.G,'#ffc449',.56);
            focus(s,e);
          }
          break;
        case 'refraction':
          if(t<.4)break;
          turn(s,e,unit(e.toX-e.fromX));
          stride(e,mix(e.fromX,e.toX,ease((u-.25)/.75)),dt,1080);
          e.y=e.G-69*sin(PI*sat((u-.25)/.75));
          if(over(s,e)){
            e.x=e.toX;e.y=e.G;turn(s,e,unit(e.C-e.x));
            if(e.round===2)gates(s,e);else focus(s,e);
          }
          break;
        case 'unlock':case 'lastlink':supply(s,30);break;
        case 'crossing':{
          const count=clamp(floor((t-.17)/.23),0,seats);
          if(count!==e.people){
            e.people=count;
            // Reveal the last passenger as soon as the 17th clears the gate.
            // His face remains in the glass while the final transfer warms.
            if(count===seats){
              e.lastAt=s.time;e.lines=1;
              e.spares=[fixture(e,'spare',e.C-230,e.G-99,46,{manual:true,number:5,front:true,live:false})];
              e.joint=fixture(e,'link',e.C+102,e.G-100,33,{front:true,live:false});
              cue(s,e,'eyes',e.spares[0].x,e.G-148);
            }
            if(count%4===0)cue(s,e,'deck',e.railX,e.G,.24);
          }
          if(over(s,e)){
            e.spares[0].live=true;e.joint.live=true;
            plan(s,e,'lastlink',1e5);cue(s,e,'eyes',e.joint.x,e.joint.y);
          }
          break;
        }
        case 'unsheathe':
          if(over(s,e))drawSwords(s,e);break;
      }
    },
    hint(s,e){
      switch(e.move){
        case 'focus':return abs(s.p.x-e.shadow)<e.safe?prompt('attack','Hold the shadow • wait for the flash',false):
          guide(s,e.shadow,'Shelter in the bollard’s shadow');
        case 'shadow':return danger(s,e,'dash','Break away from your shadow');
        case 'flash':case 'junction':return prompt('attack',e.lines===2?'Cut the twin cables':'Sever all three at the junction',true);
        case 'plant':return prompt('attack','Wedge your sword in the rail');
        case 'unlock':return prompt('bow','Shoot the pier lock');
        case 'lastlink':return prompt('bow','Sever the final transfer');
        case 'retrieve':return prompt('attack','Pull your sword from the rail');
      }
    }
  };

  // One footwork system, two fencing schools. The Archivist crosses the
  // lifts with long gliding cuts. Sinan has three short steps followed by
  // an independent return. A parry always cancels the rest of a phrase.
  // Last value is the point in each painted draw where the descending
  // blade crosses the top of its attack lane. Feet move from that frame.
  const glass=[
    ['draw',.68,.30,127,143,101,.326],['countercut',.52,.34,86,148,109,.32],
    ['bridge',.87,.41,245,163,96,.33]
  ],mortal=[
    ['first',.64,.24,89,139,102,.368],['second',.45,.23,75,147,111,.364],
    ['third',.43,.24,83,143,119,.361],['return',.91,.44,169,165,131,.357]
  ];
  function drawSwords(s,e){
    e.duel=true;e.sealed=false;e.duelAt=s.time;e.phrase=0;e.turns=0;e.finished=false;
    e.form=e.bare?'mortal':'glass';
    cue(s,e,e.bare?'cloth':'steel');
    approachDuel(s,e);
  }
  function approachDuel(s,e){
    e.swing=null;e.openUntil=-1;e.attack=null;
    turn(s,e,unit(s.p.x-e.x,e.face));
    plan(s,e,'close',e.bare?2.45:1.94,'run');
  }
  function prepareEdge(s,e){
    const seq=e.bare?mortal:glass,index=e.phrase;
    const [style,tell,dur,advanceBy,reach,high,entry]=seq[index],heavy=index===seq.length-1;
    turn(s,e,unit(s.p.x-e.x,e.face));
    const origin=e.x;
    const landing=clamp(origin+e.face*advanceBy,e.L+56,e.R-56);
    const last=mix(origin,landing,ease(.74/.93));
    e.swing={style,index,heavy,origin,dir:e.face,landing,reach,high,
      far:clamp(last+e.face*reach,e.L+8,e.R-8),due:s.time+tell,dur,tell,hit:false};
    plan(s,e,'shoulder',tell,'windup');
    gesture(s,e,tell*poses[e.skin][0]/entry,heavy?1.31:1.92);
    cue(s,e,heavy?'sweepLow':'steel');
  }
  function openGuard(s,e,sec){
    e.finished=false;e.swing=null;
    plan(s,e,'opening',sec,'stunned');
    lift(s,e,sec);
  }
  function duelStep(s,e,dt){
    const p=s.p,t=age(s,e),u=progress(s,e);
    const a=e.swing;
    switch(e.move){
      case 'close':{
        const d=p.x-e.x,first=e.turns===0;
        if(abs(d)>48)turn(s,e,unit(d,e.face));
        const speed=e.bare?306:368;
        const target=clamp(p.x-e.face*135,e.L+55,e.R-55);
        stride(e,target,dt,speed);
        const ready=e.phrase===(e.bare?3:2)?277:e.bare?195:227;
        if((abs(d)<=ready&&t>=(first?.42:.18))||over(s,e))prepareEdge(s,e);
        break;
      }
      case 'shoulder':
        if(over(s,e)){
          plan(s,e,'edge',a.dur,'attack');
          s.emit('swipe',{...pos(s,e,e.x,e.y),move:'slash'});
          a.offered=false;
        }
        break;
      case 'edge':{
        stride(e,mix(a.origin,a.landing,ease(u/.93)),dt,1550);
        const gap=(p.x-e.x)*a.dir;
        // The tip drops from shoulder level as the foot comes forward.
        // Sinan's high return only reaches full extension after the draw.
        const height=mix(a.high,e.bare?79:86,ease(u/(e.bare?.23:.42)));
        const reach=e.bare&&a.heavy?mix(153,a.reach,ease(u/.18)):a.reach;
        if(!a.hit&&u<=.74&&gap>=-24&&gap<=reach&&p.y>e.G-height){
          const result=contact(s,e,a,a.dir,true);
          if(result==='parry'){
            e.turns++;e.phrase=a.heavy?0:e.bare?3:2;
            fx(s,e,'burst',p.x-a.dir*53,e.G-104,'#fff5ca',.51);
            S.wound(s,e,4,-a.dir,176,'parry');
            if(e.hp>0)openGuard(s,e,a.heavy?1.76:1.37);
            return;
          }
          if(result==='evade'&&p.action==='dash')a.offered=true;
        }
        if(over(s,e)){
          e.turns++;
          e.phrase=a.heavy?0:a.index+1;
          const flank=gap< -8&&(a.offered||!a.hit);
          if(flank){openGuard(s,e,a.heavy?1.41:.96);return}
          plan(s,e,'recover',a.heavy?1.08:e.phrase===(e.bare?3:2)?.54:.17,'recover');
        }
        break;
      }
      case 'recover':
        if(over(s,e)){
          if(e.phrase===0||e.phrase===(e.bare?3:2)||abs(p.x-e.x)>302)approachDuel(s,e);
          else prepareEdge(s,e);
        }
        break;
      case 'opening':if(over(s,e))approachDuel(s,e);break;
    }
  }
  function duelHint(s,e){
    if(e.kind==='sinan'&&e.hp<=1)return prompt('attack','Finish with your own blade');
    if(e.move==='opening'||e.move==='recover'&&e.swing?.heavy)return prompt('attack','His guard is open');
    if(e.swing&&(e.move==='shoulder'||e.move==='edge'&&!e.swing.hit&&progress(s,e)<=.74)){
      const a=e.swing;
      if((s.p.x-e.x)*a.dir< -18)return prompt('attack','Strike from behind');
      // Shoulder release starts the step. At a distance the edge arrives
      // later, so light the guard key only once the step can reach us.
      const ahead=.20-(a.due-s.time),u=clamp(ahead/a.dur,0,.74);
      const x=mix(a.origin,a.landing,ease(u/.93));
      const reach=e.bare&&a.heavy?mix(153,a.reach,ease(u/.18)):a.reach;
      const ready=ahead>=0&&(s.p.x-x)*a.dir<=reach&&
        (!s.p.parryCd||s.p.action==='parry'&&s.trick?.ready===true);
      return prompt('parry',a.heavy?'Catch the heavy return':'Parry as the shoulder turns',ready);
    }
    return null;
  }






  const acts={siege,nermin,rauf,leyla,kenji,suna,sinan};
  for(const [kind,a] of Object.entries(acts)){
    const {hp,height,r,phases,title,epithet,death}=a;
    S.foe(kind,{hp,height,r,speed:224,reach:166,wind:.64,duration:.36,wait:.72,anchored:true},
      a.material||'machine',{},'ferryman');
    B[kind]={title,epithet,phases,ownTell:true,opening:()=>'',deathTime:death,linger:death-.05,
      farewell:death+.35,weak:a.weak??.74,wake,step,armor,limit,phase,cut,aim,arrow,hint,
      wakeHit:a.wakeHit,draw:body};
  }
  // The paint is read-only. Headless combat needs no document, images or timeouts.
  if(typeof document==='undefined')return;

  // Only the props used by the current arena stay decoded. The wire,
  // doors, passengers, dials and valves move independently of the paint.
  const artRoot=document.currentScript?.src;
  const kits={
    siege:['foundry'],nermin:['tailor','implements'],rauf:['foundry','implements'],
    leyla:['tram'],kenji:['glass'],suna:['gate','oak','foundry'],sinan:['tailor','foundry','implements']
  };
  const pieces=new Map();
  loadScenery=kind=>{
    const list=kits[kind]||[];
    for(const key of pieces.keys())if(!list.includes(key))pieces.delete(key);
    for(const key of list){
      if(pieces.has(key))continue;
      const id='mortal-'+key,im=window.RainMortalCity?.pic?.(id);
      if(im){pieces.set(key,im);continue}
      if(!artRoot||typeof Image!=='function')continue;
      const a=new Image(),file=id+'.webp';
      a.decoding='async';
      a.src=window.RainTextures?.[file]||new URL('art/'+file,artRoot).href;
      pieces.set(key,a);
      a.decode().catch(()=>{if(pieces.get(key)===a)pieces.delete(key)});
    }
  };
  function chip(c,key,sx,sy,sw,sh,x,y,w,h,opacity=1){
    const im=pieces.get(key);
    if(!im?.complete||!im.naturalWidth)return false;
    const a=c.globalAlpha;
    if(opacity<1)c.globalAlpha*=opacity;
    c.drawImage(im,sx,sy,sw,sh,x,y,w,h);
    c.globalAlpha=a;
    return true;
  }
  function roundel(c,key,sx,sy,sr,x,y,r,opacity=1){
    c.save();c.beginPath();c.arc(x,y,r,0,T);c.clip();
    chip(c,key,sx-sr,sy-sr,sr*2,sr*2,x-r,y-r,r*2,r*2,opacity);
    c.restore();
  }

  // Direct the visible shoulder first, then move the planted leg. The
  // simulation has already locked its direction throughout this small turn.
  function pivot(e,t){
    // A long approach can bring a sleeping guardian into the reflection
    // buffer before wake() has established an arena or a turn clock.
    if(e.turnAt==null)return {face:e.face,turn:0};
    const duration=e.kind==='suna'?.322:e.kind==='rauf'||e.kind==='siege'?.296:.214;
    const u=sat((t-e.turnAt)/duration);
    return {face:u<.5?(e.facingFrom||e.face):e.face,turn:sin(PI*u)**2};
  }
  function art(c,e,t,id=e.skin||acts[e.kind].id,opts={}){
    const {face,turn}=pivot(e,t);
    const height=e.kind==='sinan'&&e.discharge!=null?
      mix(e.oldHeight,e.stats.height,ease((t-e.discharge)/.58)):e.stats.height;
    // Time is in seconds. The hold on a successful parry freezes the
    // entire chain, including its delayed cloth and the detached tools.
    const last=e.whole&&e.hp<=0?lastMotion(e,t):null;
    const force=last?1-ease(last.age/.34):1;
    const sample=last?e.fell+min(last.age,e.kind==='rauf'?2.24:.52):t;
    window.RainMortalArt?.draw(c,id,sample,pose(e,t)*force,pose(e,t-.155)*force,{
      face,height,travel:e.travel??0,walk:(e.walk||0)*force,air:e.G==null?0:sat((e.G-e.y)/98),
      turn,limbs:e.limbs,taut:e.kind==='leyla',last,...opts});
  }
  // One heel arrests the backward recoil. The pelvis buckles next, then
  // the head follows the shoulders and finally the coat catches up.
  function lastMotion(e,t){
    const age=max(0,t-e.fell),time=max(0,age-e.groundBeat),beat=lastBeat[e.kind];
    const after=max(0,time-beat),phase=time/beat;
    const shock=sin(PI*sat(age/.44))*(e.hitDir?-e.face*e.hitDir:1);
    const settle=sin(min(PI,after*15))*Math.exp(-after*8);
    const sink=ease((phase-.24)/.76)-.126*settle;
    const nod=ease((phase-.86)/.62),bow=ease((phase-.6)/.77);
    const slip=ease((phase-.02)/.55),hem=ease((phase-.68)/.97);
    return {age,time,phase,shock,sink,nod,bow,slip,hem,settle};
  }
  const sole={siege:.85,nermin:2.26,rauf:2.1,leyla:1.7,kenji:1.65,suna:2.9,sinan:1.34};
  const swords=new WeakMap();
  function body(c,e,t){
    if(e.removed||e.kind==='siege'&&e.hp<=0)return;
    const blade=e.duel&&e.swing&&e.hp>0&&(e.move==='shoulder'||e.move==='edge');
    const origin=blade?c.getTransform().inverse():null;
    local(c,0,sole[e.kind]);c.lineCap=c.lineJoin='round';
    const down=e.hp<=0,u=e.progress||0;
    if(down&&e.whole){
      // The silhouette is intact until it has come to rest. The painted
      // reflection uses this same fade, including while the game is paused.
      c.globalAlpha*=1-ease((u-.73)/.26);
      // Only the soles or a folded hem may compress at the contact plane.
      // Keep falling tools, including their steel guards, above the lip.
      c.beginPath();c.rect(-400,-420,800,422);c.clip();
      if(retreat[e.kind]){
        const distance=min(retreat[e.kind],e.face<0?e.R-e.x-34:e.x-e.L-34);
        c.translate(-e.face*max(0,distance)*ease((t-e.fell)/.48),0);
      }
    }else if(down){
      // A lethal projectile may land between the body and boss steps.
      art(c,e,t);c.restore();return;
    }else if(e.kind==='siege'){
      const v=e.sunkAt==null?0:sat((t-e.sunkAt)/.52);
      const piston=e.move==='piston'?.038*sin(PI*u):e.move==='shock'?-.043*sin(PI*sat(u*6)):0;
      c.scale(1,1-.05*(e.round??0)-.06*sin(PI*v)+piston);
    }else if(e.kind==='rauf'){
      if(e.dive){
        c.beginPath();c.rect(-310,-392,620,396+e.G-e.y);c.clip();
      }
      if(e.move==='heel'||e.move==='roll'){
        const v=e.move==='heel'?ease(u):cos(u*PI)*ease(1-u);
        c.transform(1,0,-e.rollDir*.117*v,1,0,0);
      }
    }else if(e.kind==='leyla'){
      if(e.move==='tune')c.globalAlpha*=ease(u*2.2);
      if(e.move==='depart')c.globalAlpha*=1-ease(u);
    }else if(e.kind==='nermin'&&(e.move==='cross'||e.move==='vault')){
      const rise=sin(PI*u),d=unit(e.toX-e.fromX);
      c.translate(0,-rise*6);
      c.rotate(d*rise*(.13+.2*cos(PI*u)));
    }else if(e.kind==='nermin'&&e.move==='stitch'&&e.landed!=null){
      const land=sin(PI*sat((t-e.landed)/.26));
      c.scale(1,1-.072*land);
    }else if(e.move==='opening'||e.move==='snag'){
      const k=sin(PI*u)**.6;
      c.transform(1,0,e.face*.127*k,1-.081*k,0,0);
    }else if(e.move==='shoulder'){
      const v=ease(u);
      c.transform(1,0,e.face*(e.swing.heavy?.109:.063)*v,1-.022*v,0,0);
    }else if(e.move==='edge'){
      const k=ease(u/.48),swing=sin(PI*u);
      c.transform(1,0,e.face*((1-k)*(e.swing.heavy?.109:.063)-.061*swing),1-.046*swing,0,0);
    }else if(e.kind==='suna'&&e.move==='pinned'){
      const wobble=sin(30*(t-e.crash))*Math.exp(-6*(t-e.crash));
      c.transform(1,0,-e.face*wobble*.075,1-.029*wobble,0,0);
    }else if(e.kind==='sinan'&&e.move==='refraction'){
      c.rotate(.09*e.face*sin(PI*sat((u-.25)/.75)));
    }
    if(t-e.hitAt<.23&&!down){
      const a=sat((t-e.hitAt)/.23);c.transform(1,0,-e.hitDir*.029*sin(PI*a),1,0,0);
    }
    if(blade){
      // The fighter is painted into a separate reflection canvas. Return
      // the blade to world space so the warning stays visible at close range.
      art(c,e,t,e.skin,{edge:(g,x,y)=>swords.set(e,{x,y,t,m:origin.multiply(g.getTransform())})});
    }else art(c,e,t);
    c.restore();
  }

  const ink='#0c1020',paint='#172538',paper='#fff0cc',brass='#d99b48',
    red='#fa4261',bright='#ffd478',mint='#86ffdf',cyan='#75e5ff';
  const rand=q=>{const a=sin(q*97.31+11.17)*2831.03;return a-floor(a)};
  const paths=new Map();
  function outline(d){
    if(typeof d!=='string')return d;
    if(d.includes('.'))return new Path2D(d);
    let a=paths.get(d);
    if(!a){a=new Path2D(d);if(paths.size<768)paths.set(d,a)}
    return a;
  }
  function path(c,d,fill,stroke=ink,w=2){
    const a=outline(d);
    if(fill){c.fillStyle=fill;c.fill(a)}
    if(stroke&&w>0){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(a)}
  }
  function oval(c,x,y,w,h,f,b,n=1.6){
    if(!(w>0&&h>0))return;
    c.beginPath();c.ellipse(x,y,w,h,0,0,T);
    if(f){c.fillStyle=f;c.fill()}
    if(b){c.strokeStyle=b;c.lineWidth=n;c.stroke()}
  }
  function line(c,x,y,X,Y,col=ink,w=1.6){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=w;c.stroke();
  }
  function box(c,x,y,w,h,f,b,n=1.4){
    if(f){c.fillStyle=f;c.fillRect(x,y,w,h)}
    if(b){c.strokeStyle=b;c.lineWidth=n;c.strokeRect(x,y,w,h)}
  }
  function stops(g,cols){cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
  const grad=(c,x,y,X,Y,...cols)=>stops(c.createLinearGradient(x,y,X,Y),cols);
  const bronze=(c,a,b)=>grad(c,0,a,0,b,'#532638','#be7238','#ffd486','#985338','#462538');
  const iron=(c,a,b)=>grad(c,0,a,0,b,'#10162a','#5d7180','#b6a999','#4b566b','#1b1b30');
  function glow(c,x,y,r,col,a=1){
    if(!(r>0&&a>0))return;
    c.save();c.globalAlpha*=sat(a);
    const g=stops(c.createRadialGradient(x,y,0,x,y,r),[col+'b0',col+'41',col+'00']);
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
  }
  function local(c,x,y,rad=0,sc=1,sy=sc){
    c.save();c.translate(x,y);if(rad)c.rotate(rad);if(sc!==1||sy!==1)c.scale(sc,sy);
  }
  function diamond(c,x,y,r,col=bright,b=ink){
    local(c,x,y,0,r/10);
    path(c,'M0 -13L9 0L0 13L-9 0Z',col,b,1.7);
    path(c,'M-5 0L0 -8V7Z','#fffde1',null);c.restore();
  }
  function pin(c,x,y,r=2){
    oval(c,x,y,r,r,'#a36435',ink,.9);
    oval(c,x-r*.28,y-r*.25,r*.47,r*.39,'#ffe9a0');
  }
  function cog(c,x,y,r,a=0,lit=false){
    local(c,x,y,a,r/24);
    for(let i=0;i<12;i++){
      c.rotate(T/12);path(c,'M-4 -18L-3 -24H3L4 -18Z','#af6e40',ink,1.7);
    }
    oval(c,0,0,20.5,20.5,bronze(c,-20,20),ink,2);
    oval(c,0,0,16,16,'#201b30','#ffcd76',1);
    for(let i=0;i<6;i++){
      c.rotate(T/6);path(c,'M-3 -6L-2 -16H2L4 -6Z','#ad7448',ink,1.2);
      pin(c,0,-12,1.45);
    }
    oval(c,0,0,8.3,8.3,iron(c,-8,8),ink,2);
    oval(c,0,0,5,5,lit?bright:'#322539',ink,1.4);
    if(lit)glow(c,0,0,19,'#ff9440');c.restore();
  }
  function chain(c,x,y,X,Y,w=6){
    const d=hypot(X-x,Y-y),steps=max(1,round(d/(w*1.63)));
    local(c,x,y,atan2(y-Y,x-X)-PI/2);
    for(let i=0;i<steps;i++){
      const a=-(i+.5)*d/steps,b=w*(i%2?.29:.72);
      oval(c,0,a,b,w*1.14,null,ink,w*.71);
      oval(c,0,a,b,w*1.14,null,i%2?'#6c7381':'#bb9662',w*.36);
      if(i%2===0)line(c,-b,a-w*.4,-b,a+w*.45,'#fbd088',w*.16);
    }
    c.restore();
  }
  function glint(c,x,y,r,col=paper){
    local(c,x,y,0,r/20);
    path(c,'M0 -25L2 -4L18 0L2 3L0 23L-2 4L-17 0L-3 -3Z',col,null);c.restore();
  }
  function ring(c,x,y,r,t,col=bright){
    const b=sin(t*4)*2;
    local(c,x,y,t*.36,r/29);
    glow(c,0,0,55,col,.46);
    for(let i=0;i<4;i++){
      c.rotate(PI*.5);
      c.beginPath();c.arc(0,0,29+b,-.43,.43);
      c.lineWidth=4;c.strokeStyle='#200d21cd';c.stroke();
      c.strokeStyle=col;c.lineWidth=2;c.stroke();
      path(c,'M22 -4L17 0L22 4',null,paper,1.8);
    }
    c.restore();
  }
  function beam(c,x,y,X,Y,col,w=2,open=false,t=0){
    c.save();
    if(open){c.setLineDash([9,8]);c.lineDashOffset=-t*70}
    line(c,x,y,X,Y,'#18091b9d',w+3.6);
    line(c,x,y,X,Y,col+'53',w*5.2);
    line(c,x,y,X,Y,col,w*1.9);
    line(c,x,y,X,Y,paper,w*.45);
    c.restore();
  }
  function ribbon(c,x,y,X,Y,qx,qy,col,w=2){
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(qx,qy,X,Y);
    c.lineWidth=w+3.2;c.strokeStyle='#0a071db9';c.stroke();
    c.lineWidth=w;c.strokeStyle=col;c.stroke();
  }
  function stripe(c,x,y,X,h,col,u,high=false){
    const d=unit(X-x),span=abs(X-x);
    if(span<14)return;
    local(c,x,y,0,d,1);
    if(high){
      box(c,0,-h,span,h,grad(c,0,-h,0,0,col+'01',col+'12',col+'3a'));
      line(c,span,-h,span,0,col+'95',1.1);
    }
    // The same ground register on every rushing attack. A lit sliver moves
    // from the attacker to the end stop. Leave gaps to see the footing.
    const edge=span*sat(u);
    box(c,0,-19,span,18,grad(c,0,-19,0,-1,col+'00',col+'22',col+'64'));
    line(c,0,-3,span,-3,ink,5.2);line(c,0,-3,span,-3,col+'bd',2.9);
    if(edge>.5)line(c,0,-3,edge,-3,paper,1.8);
    const n=Math.ceil(span/86);
    for(let j=0;j<n;j++){
      const dx=span*(j+.62)/n,lit=dx<=edge;
      local(c,dx,-11,0,min(1,span/44));
      path(c,'M-19 -6Q-8 -5 4 0L-14 5L-9 0Z',lit?paper:col,ink,2.3);
      path(c,'M-16 -5L-2 -1L-10 -1Z',lit?bright:paper,null);
      c.restore();
    }
    if(edge>3&&edge<span-3)glow(c,edge,-5,22,col,.7);
    local(c,span,-4);
    path(c,'M-6 1L0 -14L6 1L0 -1Z',edge>=span?paper:col,ink,1.8);c.restore();
    c.restore();
  }
  function impactZone(c,x,y,r,u,col=red,h=110){
    local(c,x,y);
    const a=1-sat(u);
    box(c,-r,-h,r*2,h,grad(c,0,-h,0,0,col+'00',col+'20',col+'55'));
    oval(c,0,-2,r,10,'#45102967',ink,4);oval(c,0,-2,r,10,null,col,2.4);
    oval(c,0,-2,r*(.15+.85*a),9*(.2+.8*a),null,paper,1.8);
    for(const side of [-1,1]){
      local(c,side*r,-5,0,side,1);
      path(c,'M-13 -7L0 0L-13 7',null,paper,2.3);
      c.restore();
    }
    local(c,0,-37-a*28);
    path(c,'M-12 -6L0 3L12 -6L0 12Z',col,ink,1.6);
    path(c,'M-9 -7L0 0L9 -7',null,paper,1.8);
    c.restore();c.restore();
  }
  function wave(c,x,Y,dx,col,t,bore=false){
    for(const side of [-1,1]){
      local(c,x+side*dx,Y,0,side,1);
      // The bright leading edge stays on the actual damage front. Everything
      // behind it dissipates towards the source of the wave.
      const flutter=sin(17*t+side*1.2);
      glow(c,0,-18,51,col,.47);
      if(bore){
        local(c,0,0,0,1,.969+.031*flutter);
        path(c,'M-173 1C-96 -4 -73 -8 -55 -29C-38 -52 -26 -67 -6 -65Q17 -65 24 -38Q11 -52 -3 -44C-10 -39 -11 -21 3 -15Q30 -3 51 1Z',
          grad(c,0,-65,0,3,'#c2fff9','#30b7bbf5','#0d5467f2','#0a344c92'),'#0b2941',2);
        path(c,'M-55 -17Q-32 -45 -21 -45Q-44 -17 -7 -7Q-29 -19 -23 -34Q-13 -6 16 -4Q-7 -5 -41 -10L-80 -7Z',
          grad(c,-34,-42,-51,-4,'#c5fbe3d0','#61efd0ad','#0f657a32'),null);
        path(c,'M-85 -9Q-61 -14 -43 -46Q-36 -58 -28 -55Q-20 -68 -9 -64Q-1 -73 8 -63Q21 -64 24 -39Q16 -52 8 -47Q-4 -52 -9 -37Q-8 -52 4 -55Q-25 -58 -43 -33Q-63 -11 -85 -9Z',
          grad(c,0,-68,0,-18,paper,'#b1ffff','#cfffff6c'),null);
        path(c,'M-3 -43C-29 -26 0 -7 28 -5M-80 -4Q-52 -12 -33 -39M-47 -47Q-37 -61 -25 -61M-13 -55Q-2 -60 9 -53',
          null,'#c4fffa',1.8);
        c.restore();
      }else{
        // A hot seam lifts the floor in overlapping iron scales. Each
        // plate turns away from the leading crack, trailing a short ember.
        path(c,'M-130 1Q-63 -4 -23 -33L-9 -51Q11 -20 44 0Z',
          grad(c,0,-55,0,0,'#db421a32','#e26428b0','#ffb12cd8'),null);
        for(let j=0;j<4;j++){
          const k=(j*.25+t*3.8)%1,x=19-105*k,z=sin(k*PI);
          local(c,x,-2-24*z,.21-.76*k,.48+.4*z,.26+.45*z);
          path(c,'M-21 -2L-16 -15L4 -19L18 -9L15 3L-11 6Z',grad(c,-11,-17,8,3,'#d78e44','#642e32','#292535'),ink,1.9);
          path(c,'M-18 -11L-14 -16L5 -19L18 -9M-6 -11L3 -11L8 -5',null,'#ffd184',2.7);
          c.restore();
        }
        local(c,0,0,0,1,.96+.04*flutter);
        path(c,'M-82 -4Q-49 -10 -26 -45L-13 -40L-6 -60L7 -29L18 -26L29 -9L43 -2L15 -4Q5 -20 -8 -27Q-28 -9 -82 -4Z',
          grad(c,0,-57,0,0,'#ffe5a3','#ffc34d','#ff6c14aa'),null);
        path(c,'M-53 -10L-26 -31L-20 -29L-6 -54L2 -30L8 -31L14 -16L35 -5',null,paper,2.4);
        c.restore();
      }
      for(let i=0;i<17;i++){
        const k=(i*.61+t*(2.28+rand(i)*1.63))%1;
        const x=(bore?13:23)-k*(92+rand(i)*67),h=4*k*(1-k)*(24+57*rand(i+8));
        if(bore)oval(c,x,-h,.6+rand(i)*1.7,1.25+rand(i)*2.5,i%3?paper:'#b7ffff');
        else line(c,x,-h,x-4-k*7,-h+(k-.5)*14,i%2?paper:col,1.13+rand(i)*1.38);
      }
      c.restore();
    }
  }
  // People already seen along the route, now wearing the same trade dress.
  // The street painter owns the face, hands and clothing. At the gate the
  // lower legs step in phase with the passage of each individual traveller.
  const portraits=new WeakMap();
  function figure(c,e,x,y,i,t,scale,direction=1,distance=0){
    const folk=window.RainFolk;if(!folk?.traveller||c.globalAlpha<=.002)return;
    const z=.51*scale,moving=distance>0,free=e.kind==='sinan';
    local(c,x,y,0,-z*direction,z);
    oval(c,0,0,32,3.7,'#0c092b77');
    // Seated passengers move only a few pixels per second. Stagger these
    // small portraits over the frame and keep footsteps at full frame rate.
    if(!moving&&folk.painted){
      let group=portraits.get(e);
      if(!group)portraits.set(e,group=[]);
      let q=group[i];
      if(!q){
        const pic=document.createElement('canvas');
        pic.width=240;pic.height=336;
        const g=pic.getContext('2d',window.RainPaintOptions);
        g.setTransform(1.5,0,0,1.5,120,324);g.lineJoin=g.lineCap='round';
        group[i]=q={pic,g};
      }
      const frame=floor(t*16+i*.618);
      if(q.frame!==frame){
        q.frame=frame;q.g.clearRect(-80,-216,160,224);
        folk.traveller(q.g,i,t+i*.83,.06,false,0,false,free);
      }
      c.drawImage(q.pic,-80,-216,160,224);
    }else{
      const phase=distance/(13.5*z)+i*3.21;
      folk.traveller(c,i,t+i*.83,moving?.17+.15*sin(phase):.06,moving,phase,false,free);
    }
    c.restore();
  }

  function scatter(c,q,t){
    const u=sat((t-q.at)/q.span),k=q.kind;
    local(c,q.x,q.y);c.globalAlpha*=sat((1-u)*2.25);
    if(k==='burst'){
      glow(c,0,0,98,q.hue,.95*(1-u));glint(c,0,0,45*(1-u),paper);
      oval(c,0,0,u*55,u*50,null,paper+'bd',1.5);
    }
    if(k==='steam'){
      const h=252+102*ease(u),r=69+27*u;
      c.save();c.globalAlpha*=1-ease((u-.3)/.58);
      box(c,-r,-h,r*2,h,grad(c,0,-h,0,0,q.hue+'0a',q.hue+'8e',paper+'af'));
      const plume=grad(c,0,-h-15,0,0,'#adf9ff00','#c2fff4b3','#ffffdb');
      for(let i=-3;i<=3;i++){
        const x=i*19,dx=sin(26*u+1.71*i)*14;
        c.beginPath();c.moveTo(x,0);
        c.bezierCurveTo(x+dx,-.26*h,x+9*i-dx,-.62*h,x*1.32,-h);
        c.lineWidth=7+3*cos(i+14*u);c.strokeStyle=plume;c.stroke();
      }
      glow(c,0,-18,113,paper,.66);c.restore();
    }
    if(k==='thorn'){
      const y=u<.24?-261*ease(u/.24):-261;
      box(c,-47,y,94,-y,grad(c,0,y,0,0,q.hue+'02',q.hue+'a2',paper+'65'));
      path(c,'M-32 0L-7 -53L0 -234L6 -61L35 0Z',q.hue,paper,1.7);
      line(c,0,0,0,y,paper,4);
    }
    if(k==='gear'||k==='prism'||k==='porcelain'){
      const dx=q.dir*u*(119+(q.j||0)*46),dy=u*(76-430*(1-u));
      local(c,dx,dy,q.dir*u*7);
      if(k==='gear')cog(c,0,0,26,.4);
      else if(k==='prism')path(c,'M-32 6L-38 -12L-29 -19L-4 -17L8 -20L27 -13L36 -4L24 18L6 12L-10 14Z',
        grad(c,-35,-13,24,15,paper,'#7bb6ba','#8af8f9','#286888'),brass);
      else{
        path(c,'M-24 -8L24 -5L32 -1L21 6L-21 8Z',grad(c,0,-8,0,8,paper,'#b7a7bd','#51425a'));
        cog(c,-22,0,10,.5);
      }
      c.restore();
    }
    if(k==='fire'){
      // A pressure leak, followed by individually curling jets of flame.
      // The hottest colour stays at the ruptured seam.
      const pressure=(1-u)**.72,spread=38+42*ease(u*3);
      glow(c,0,-29,130,'#ff6923',.62*pressure);
      const ember=grad(c,0,-127,0,0,'#d7373009','#dc301e99','#fa641ee9','#f69029','#ffd876');
      const white=grad(c,0,-82,0,0,'#f58e2700','#ffb12fab','#fff1ae');
      for(let j=-3;j<=3;j++){
        const r=rand(j*7+3),a=sin(23*u+8*r),z=sin(18*u+j);
        const h=pressure*(.64+r*.53)*(1+.17*a);
        if(h<.025)continue;
        local(c,j*spread/3,-2,j*.109+.095*z,(.88+.12*z)*pressure,h);
        c.transform(1,0,.1*a,1,0,0);
        path(c,'M-21 0Q-36 -18 -15 -43C-1 -61 -23 -68 -7 -112Q-10 -81 6 -70Q1 -99 25 -132Q8 -104 21 -71C34 -39 11 -39 22 -19Q27 -13 19 0Z',ember,null);
        c.scale(.85+.14*a,.84+.13*z);
        path(c,'M-11 0Q-20 -11 -4 -42Q0 -50 -6 -73Q13 -60 4 -25Q16 -30 18 -46Q22 -18 11 0Z',white,null);
        c.restore();
      }
      oval(c,0,0,spread*1.13*pressure,4*pressure,'#ffb561a8','#ffd68290',1.3);
    }
    const shards=k==='glass',water=k==='spray',mist=k==='dust'||k==='steam',n=mist?10:shards?23:water?15:18;
    for(let j=0;j<n;j++){
      const a=rand(j*3+7),b=rand(j*3+8),d=rand(j*3+9);
      const x=(a-.5)*(u*2.4+.14)*(shards?156:85),
            y=k==='burst'?sin(j*2.4)*u*(20+70*b):
              k==='steam'?-u*225-b*84:shards?u*(-218*b+180*u):
              -4*u*(1-u)*(29+b*(water?46:119));
      if(mist){
        glow(c,x,y*(k==='dust'?.42:1),23+d*53,q.hue,.43*(1-u));continue;
      }
      if(shards){
        local(c,x,y,T*u+j,.46+d);
        path(c,'M-5 -17L8 -5L-2 15Z',j%2?'#52bee2ae':'#a1e9fdcc',paper,1.1);c.restore();
      }else{
        line(c,x,y,x+(a-.5)*(water?5:14),y+(u-.5)*13,j%2?paper:q.hue,1.2+d*2.1);
      }
    }
    c.restore();
  }
  // Drawn in the weapon's own transform, including the wrist, the turn
  // and the lean. The final highlight stays on the tip through the lunge.
  function swordLight(c,e,x,y,t){
    const a=e.swing,u=sat((t-e.at)/e.span),hot=e.bare?'#f6954b':'#72defe';
    if(e.move==='shoulder'){
      local(c,-16,-1);
      const r=29*(1-u)+12;
      oval(c,0,0,r,r,null,ink,3.2);oval(c,0,0,r,r,null,hot,1.7);
      for(let j=0;j<4;j++){c.rotate(PI/2);line(c,r-5,0,r+3,0,paper,2)}
      glow(c,0,0,41,hot,.42+u*.5);
      c.restore();
      if(u>.52){
        const v=ease((u-.52)*2.45),X=mix(-16,x,v),Y=mix(-1,y,v);
        glow(c,X,Y,23,hot,.68*v);glint(c,X,Y,16*v);
      }
      return;
    }
    const strength=1-ease((u-.35)/.39);
    if(strength<=0)return;
    const progress=sat((t-a.due)/(e.toPeak-a.tell)),r=hypot(x,y);
    const sweep=(e.bare?1.43:1.14)*(.33+.67*ease(progress));
    local(c,0,0,atan2(-y,-x));
    c.globalAlpha*=strength;
    const m=grad(c,-r,0,-r,-r*sin(sweep),hot+'e8',hot+'6e',hot+'00');
    c.beginPath();c.arc(0,0,r,PI,PI+sweep);
    c.lineWidth=a.heavy?2:1.4;c.strokeStyle=paper;c.stroke();
    c.quadraticCurveTo(-r*.8,-r*.32*sweep,-r,0);c.fillStyle=m;c.fill();
    glow(c,-r,0,a.heavy?29:19,hot,.85);
    glint(c,-r,0,(a.heavy?19:14)*(1-.43*progress));
    c.restore();
  }
  const paints={};
  function stage(c,s,cam,front){
    const e=s.mortal;
    if(!e||e.R<cam-190||e.L>cam+1570)return;
    if(e.removed&&e.kind!=='siege')return;
    const t=s.time;
    c.save();c.lineCap=c.lineJoin='round';
    if(!front){
      const inView=ease((t-e.born)/.55)*(e.fell==null?1:1-ease((t-e.fell)/1.9));
      if(inView>0){
        c.save();c.globalAlpha*=inView;
        box(c,cam-160,e.G-620,1630,634,grad(c,0,e.G-578,0,e.G+12,
          '#08102600','#08122824','#03091e63','#060b1862','#1711241c'));
        c.restore();
      }
      paints[e.kind]?.back?.(c,s,e,t);
    }else{
      paints[e.kind]?.front?.(c,s,e,t);
      if(e.hp>0&&e.duel&&e.swing){
        const a=e.swing,q=swords.get(e);
        if(e.move==='shoulder')
          stripe(c,a.origin,e.G,a.far,a.high,e.bare?'#f6954b':'#72defe',progress(s,e),true);
        if(q?.t===t){
          const m=q.m;
          local(c,e.x+(window.RainFeel?.tremble?.(e)||0),e.y);
          c.transform(m.a,m.b,m.c,m.d,m.e,m.f);
          swordLight(c,e,q.x,q.y,t);
          c.restore();
        }
      }
      if(e.hp>0&&e.openUntil>t){
        const v=sat((t-e.openAt)/(e.openUntil-e.openAt));
        const r=min(113,e.stats.r+44);
        oval(c,e.x,e.y-2,r,10,'#ffd4841c','#080a1b',3.7);
        oval(c,e.x,e.y-2,r,10,null,'#ffa257',2.1);
        for(const d of [-1,1])diamond(c,e.x+(1-v)*r*d,e.y-3,5,paper);
      }
      for(const q of e.fx)scatter(c,q,t);
    }
    c.restore();
  }
  B.layers.push({back:(c,s,x)=>stage(c,s,x,false),front:(c,s,x)=>stage(c,s,x,true)});

  // Six portrait lenses bloom from the dragon's eyes on entry. Cache the
  // small insets, never the moving cannon or its ground contact.
  const heads=new Map();
  function portrait(id){
    if(heads.has(id))return heads.get(id);
    const a=document.createElement('canvas');a.width=a.height=168;
    const c=a.getContext('2d');
    c.translate(84,84);c.beginPath();c.arc(0,0,79,0,T);c.clip();
    box(c,-82,-82,164,164,grad(c,0,-82,0,82,'#050e22','#114252','#67d6da'));
    const frame=[[0,0],[0,0],[14,236],[96,188],[8,218],[14,241],[122,189],[15,247]][+id];
    c.translate(frame[0],frame[1]);window.RainMortalArt.draw(c,''+id,1,.02,.02,{height:310,face:-1});
    c.setTransform(1,0,0,1,0,0);
    for(let v=0;v<168;v+=5)box(c,0,v,168,1.2,'#44eaef72');
    heads.set(id,a);return a;
  }
  function muzzle(e,t){
    const q=pose(e,t),k=e.stats.height/194;
    return [e.x+e.face*(136-22*q)*k,e.G-(112+11*q)*k*(1-.05*e.round)];
  }
  function photoEyes(c,e,t){
    const a=t-e.born;if(a>4.2||!window.RainMortalArt)return;
    const [x,y]=muzzle(e,t);
    for(let i=0;i<6;i++){
      const u=ease((a-i*.105)/.44)*(1-ease((a-3.22-i*.08)/.54));
      if(u<.01)continue;
      const X=e.L+173+170*i,Y=e.G-411+23*cos(i*1.3+t*.9);
      c.save();c.globalAlpha*=u*.84;
      line(c,x-65*e.face,y-29,X,Y,'#65f7ff59',1.55);
      local(c,X,Y,0,u);
      glow(c,0,0,79,'#4be5ff',.63);
      oval(c,0,0,41,41,'#0b2533',ink,4);
      oval(c,0,0,39,39,null,'#d09e67',2.25);
      c.drawImage(portrait(i+2),-38,-38,76,76);
      oval(c,0,0,36,36,null,'#6ef2ed',1.5);
      for(const d of [-1,1])diamond(c,d*40,0,4.5,'#83ffff');
      c.restore();c.restore();
    }
  }
  function ruin(c,s,e,t){
    const a=max(0,t-(e.fell??t)),u=ease(a/1.23),h=e.rise||0;
    // The seized pinion folds first. The boiler tips into the trench,
    // followed by the weight of the barrel, then the deck latch catches.
    const buckle=ease((a-.14)/.57),roll=ease((a-.19)/1.07),dip=ease((a-.46)/.84);
    const shock=sin(PI*sat(a/.39)),after=sat((a-1.21)/.37);
    const echo=sin(after*2*PI)*(1-after)*(1-after);
    const flag=ease((a-.19)/.68),power=1-ease((a-.11)/.93);
    const wreck={buckle,roll,dip,flag,power,shock,echo};
    // The side armour falls into the trench. The deck is the actual walk
    // profile, including both slopes, so the sole follows its brass lip.
    c.save();c.beginPath();c.rect(e.L-60,e.G-560,1420,597);c.clip();
    local(c,e.x+58*u+9*shock,e.G+74*roll+28*buckle-7*shock+8*echo,
      .56*roll-.049*shock+.031*echo,1,.90+.10*buckle);
    art(c,e,min(t,(e.fell??t)+1.56),e.skin,{wreck,walk:0});
    c.restore();c.restore();
    if(!e.drawbridge)return;
    const x=e.x-325,y=e.G;
    local(c,x,y);
    for(let j=0;j<3;j++){
      const a=e.decks[j],dh=a.slope||0;
      local(c,a.x-x,a.y-y,atan2(dh,a.w));
      const w=hypot(dh,a.w),n=round(w/39);
      box(c,0,0,w,28,bronze(c,0,28),ink,3.2);
      for(let k=0;k<n;k++){
        const p=w*k/n,q=w/n;
        box(c,p+1,3,q-2,19,iron(c,3,26),ink,1.35);
        line(c,p+5,20,p+q-5,5,'#64383e',2);
        chip(c,'foundry',641,672,61,37,p+2,4,q-4,17,.86);
        pin(c,p+6,8,2.4);pin(c,p+q-6,18,2.4);
      }
      line(c,0,-1,w,-1,paper,2);line(c,0,27,w,27,ink,2.5);
      cog(c,0,14,13,.4*h,true);
      if(j===2)cog(c,w,14,13,-.4*h,true);
      c.restore();
    }
    c.restore();
  }
  paints.siege={
    back(c,s,e,t){
      if(e.hp<=0){ruin(c,s,e,t);return}
      photoEyes(c,e,t);
      if(e.move==='piston'){
        for(let i=0;i<3;i++){
          const v=1-(i/3+e.progress)%1;
          oval(c,e.pinion.x,e.G,156*v,19*v,null,'#ff9152',1.4+v);
        }
      }
      if(e.move==='shock')wave(c,e.pinion.x,e.G,age(s,e)*705,'#ffa14a',t);
    },
    front(c,s,e,t){
      if(e.hp<=0)return;
      const f=e.pinion;
      if(f&&exposed(f)){
        const [x,y]=[f.x,f.y],u=e.progress;
        local(c,x,y);cog(c,0,0,23,t*.72,true);
        ring(c,0,0,31,t);
        c.beginPath();c.arc(0,0,25,-PI/2,-PI/2+T*f.hp/24);
        c.strokeStyle='#fff5b0';c.lineWidth=3.5;c.stroke();
        diamond(c,0,-46+sin(t*5)*3,6,bright);
        c.restore();
        if(e.move==='sight'||e.move==='lock'||e.move==='lob'){
          const [X,Y]=muzzle(e,t),soft=e.move==='sight',fire=e.move==='lob';
          for(const spot of soft?[e.shotX]:e.heat){
            const col=soft?'#ff9864':'#ff4050';
            c.save();c.globalAlpha*=soft?.88:1;
            if(!fire)beam(c,X,Y,spot,e.G-4,col,1.52,soft,t);
            else{
              const x=mix(X,spot,u),y=mix(Y,e.G-4,u)-146*4*u*(1-u);
              glow(c,x,y,47,'#ff8222');oval(c,x,y,14,14,bronze(c,y-14,y+14),ink,3);
              glint(c,x,y,12,bright);
            }
            impactZone(c,spot,e.G,94,soft?0:fire?.7+.3*u:.7*u,col,86);
            c.restore();
          }
          if(!soft)glow(c,X,Y,41,'#ff6221');
        }
      }
    }
  };

  function petal(c,x,y,r,col=bright){
    local(c,x,y,0,r/12);
    path(c,'M0 14Q-12 10 -12 -9L-5 -3L0 -16L5 -3L12 -9Q11 9 0 14Z',col,ink,1.6);
    path(c,'M-8 -3L0 8L8 -3M0 8V-8',null,paper,1.2);c.restore();
  }
  function gallery(c,x,y,t,drop){
    const jolt=sin(12*drop)*Math.exp(-2*drop),shift=-335*(1-ease(drop/.94));
    const tilt=drop<.94?.07*sin(drop*7):.018*sin(16*(drop-.94))*Math.exp(-4*(drop-.94));
    local(c,x,y+shift,tilt);
    for(const dir of [-1,1]){
      chain(c,dir*130,-46,dir*153,-320,4.5);
      local(c,dir*133,0,0,dir,1);
      path(c,'M-32 0H31L34 101L15 141L6 134L6 89L-26 70Z',grad(c,0,9,0,121,'#743c38','#281624','#522b37'));
      path(c,'M-18 30Q3 54 25 35V85M21 66Q-30 46 -12 84',null,brass,2.1);
      c.restore();
    }
    box(c,-162,-78,324,79,grad(c,0,-78,0,2,'#2e1723c2','#7c3440cd','#210f27f5'),ink,2.2);
    if(!chip(c,'tailor',112,514,254,122,-162,-80,324,90)){
      for(let i=-5;i<=5;i++){
      local(c,i*28,-34);
      path(c,'M0 23Q-3 4 -12 0Q-20 -24 0 -34Q21 -24 12 0Q4 3 0 23',null,'#121325',3.6);
      path(c,'M0 23Q-3 4 -12 0Q-20 -24 0 -34Q21 -24 12 0Q4 3 0 23',null,brass,1.1);
      if(i%2===0)petal(c,0,-5,7.2,'#db5764');
      c.restore();
      }
    }
    for(const dy of [-80,-8,13]){
      local(c,0,dy);box(c,-169,0,338,10,bronze(c,0,10),ink,1.9);
      chip(c,'tailor',115,895,284,24,-168,1,336,8,.77);
      for(let k=-6;k<=6;k++)pin(c,k*26,5,1.7);
      c.restore();
    }
    box(c,-162,4,324,9,'#38182f',ink,1.9);
    line(c,-164,0,164,0,'#ffe4a2',2.4);
    for(let k=0;k<7;k++){
      const x=k*46-138;
      local(c,x,24,.052*sin(t*3+k)+.11*jolt);
      const f=k%2?'#be2949':'#9a7042';
      path(c,'M-18 0H18L14 68L0 86L-16 66Z',grad(c,-18,0,18,0,'#28162c',f,'#4b2139'),ink,1.7);
      c.save();c.clip(outline('M-17 1H17L13 67L0 84L-15 65Z'));
      chip(c,'implements',k%2?111:321,99,96,109,-17,2,34,74,k%2?.92:.69);
      box(c,-18,1,36,84,grad(c,-18,3,22,-3,'#29132ea1','#ffa34e16','#300d2dc4'));
      c.restore();
      path(c,'M-15 7L-11 66L0 78L11 63L14 9M-8 12L0 20L8 12',null,'#e9ac62b8',1.45);
      chip(c,'implements',212,902,95,110,-7,83,14,23);c.restore();
    }
    c.restore();
  }
  function seam(c,e,f,t){
    const x=f.x,y=f.y,d=unit(f.from-x),k=t-f.tie,broken=f.cut!=null;
    if(t<f.tie-.81||broken&&t-f.cut>.53)return;
    c.save();
    const drop=broken?ease((t-f.cut)/.53):0,soft=k<0;
    c.globalAlpha*=sat((k+.81)*6)*(1-drop);
    const a=ease((k+.45)/.45);
    const X=mix(f.from,x,a),Y=mix(y-64,y,a)+106*drop;
    const slack=soft?89*(1-a):sin((t-f.snap)*17)*sat((f.snap-t)*3)*3;
    const sx=f.from,sy=e.G-55;
    const taut=!broken&&t>f.snap-.72&&t<=f.snap+.16;
    const col=taut?'#ff315c':soft?'#ffaf89':'#f35786';
    const pull=taut?sat((t-f.snap+.72)/.72):0;
    const bowX=(sx+X)*.5,bowY=(sy+Y)*.5+slack+143*drop;
    ribbon(c,sx,sy,X,Y,bowX,bowY,col,taut?4.2:2.2);
    ribbon(c,sx,sy-1,X,Y-1,bowX,bowY,paper,taut?1.6:.7);
    if(taut){
      const angle=atan2(y-sy,x-sx);
      for(let j=0;j<8;j++){
        const u=(j/8+t*.84)%1;
        local(c,mix(sx,x,u),mix(sy,y,u),angle);
        path(c,'M-5 -5L2 0L-5 5',null,paper,2);c.restore();
      }
      const stop=x+d*42;
      stripe(c,sx,e.G,stop,92,red,pull,true);
      if(t>=f.snap){
        const q=(t-f.snap)/.16;
        c.save();c.globalAlpha*=1-.66*q;
        beam(c,sx,sy,stop,e.G-87,red,2.5);
        glint(c,mix(sx,stop,q),mix(sy,e.G-87,q),18);
        c.restore();
      }
    }
    local(c,sx,sy,.15*d);
    path(c,'M-4 -31L3 -31L2 5L0 15L-2 5Z',iron(c,-34,3),ink,1.4);
    oval(c,0,-30,4,7,'#802440',bright,1.5);c.restore();
    if(t>f.tie-.42){
      glow(c,x,y,43,'#ff245f',.88);
      local(c,x,y,-.26*d);
      path(c,'M0 0C-33 -24 -27 24 1 2C32 -19 25 21 0 0M-8 1L-14 19M7 0L18 16',null,ink,8);
      path(c,'M0 0C-33 -24 -27 24 1 2C32 -19 25 21 0 0M-8 1L-14 19M7 0L18 16',null,'#f42b50',5);
      path(c,'M-17 -6Q-26 1 -17 8M8 -4Q26 -12 17 4',null,paper,1.6);
      diamond(c,0,0,8,bright);c.restore();
      if(!soft)ring(c,x,y,28,t,bright);
    }
    if(e.move==='snag'&&!broken){
      for(let j=-1;j<=1;j++)ribbon(c,x,y,e.x+j*59,e.y-162,(x+e.x)*.5-j*63,e.y-44,'#ff5181',2.1);
    }
    c.restore();
  }
  paints.nermin={
    back(c,s,e,t){
      if(e.balconyAt!=null&&e.hp>0){
        const x=e.wallPanel?e.wallPanel.x+166:e.C+unit(e.C-e.x)*365;
        gallery(c,x,e.G-206,t,t-e.balconyAt);
      }
      if(e.move==='vault'&&e.hp>0){
        beam(c,e.needle-24,e.G-320,e.needle,e.G,red,1.65,e.progress<.53,t);
        impactZone(c,e.needle,e.G,79,e.progress,red,143);
        const u=e.progress,h=48+260*(1-.22*u-.78*u**4);
        local(c,e.needle-h*.075,e.G-h,-Math.atan(.075));
        path(c,'M-4 -72L3 -71L1 18L0 48L-2 18Z',bronze(c,-68,40),ink,1.6);
        line(c,1,-67,0,41,'#ffe1ba',1.4);
        oval(c,0,-72,6,11,'#812044',bright,2);
        if(u>.57)glint(c,0,45,14*ease((u-.57)/.43));
        c.restore();
      }
    },
    front(c,s,e,t){for(const f of e.threads||[])seam(c,e,f,t)}
  };

  function chainAnchor(c,x,y,angle,sc,hot){
    local(c,x,y,angle,sc);
    const met=iron(c,-43,82);
    oval(c,0,-64,16,17,'#101a26',ink,7);
    oval(c,0,-64,15,16,null,bronze(c,-81,-48),5);
    path(c,'M-9 -50L10 -50L8 37L39 20L38 6L72 -13L67 23L58 19Q42 58 8 64L0 78L-8 64Q-42 58 -58 19L-67 23L-72 -13L-38 6L-39 20L-8 37Z',
      met,ink,4);
    path(c,'M-6 -41L-2 -36V44L-47 25L-60 1M-65 -7L-42 7M65 -7L42 7M4 45L45 25L58 10',null,'#ffdea4',2.35);
    path(c,'M-47 -35L-41 -42H39L47 -36L42 -24H-43Z',bronze(c,-43,-24),ink,3);
    for(const d of [-1,1]){pin(c,d*36,-33,3.3);pin(c,d*22,-33,2.7)}
    cog(c,0,-34,17,.1,hot);
    diamond(c,0,47,8,hot?bright:'#91492d');
    c.restore();
  }
  function port(c,f,e,t){
    const x=f.x,y=f.y;
    const open=e.move==='ports'?ease((e.progress-.37)/.63):1;
    local(c,x,y);
    const shell=e.move==='fire'&&f.shell!=null;
    const blast=shell?sin(.97*PI*e.progress)*5:0;
    const tarnish=grad(c,0,-64,0,64,'#0a2332','#465967','#18303e','#0f1b2e');
    path(c,'M-65 -40L-41 -64H41L65 -40L65 36L42 58H-42L-65 36Z',tarnish,ink,4);
    c.save();
    c.clip(outline('M-64 -40L-41 -63H41L64 -40L64 36L42 57H-42L-64 36Z'));
    chip(c,'foundry',702,674,124,132,-64,-63,128,125,.9);
    c.restore();
    path(c,'M-61 -37L-38 -60H37L61 -39V35L39 54H-40L-61 35Z',null,'#9a7653',1.4);
    for(let k=0;k<8;k++){
      const a=T*k/8+.39;pin(c,cos(a)*59,sin(a)*54,2.4);
    }
    oval(c,0,0,48,46,'#0d1421',ink,4);
    oval(c,0,0,47,44,null,brass,3);
    const r=33+blast;
    oval(c,0,0,r,r,bronze(c,-26,29),ink,3);
    roundel(c,'foundry',767,740,46,0,0,r+5);
    oval(c,0,0,24,24,'#180e23',ink,3);
    if(!f.broken&&open>.3){
      glow(c,0,0,52,'#fe5b32',.76);oval(c,0,0,21,21,'#f55123',bright,1.85);
      oval(c,-2,-1,12,12,bright);glint(c,-5,-4,14,paper);
    }
    if(open<1||f.broken){
      const sy=1-(f.broken?0:open);
      local(c,0,-47,0,1,sy);
      path(c,'M-44 -3H44L48 8V77L33 91H-34L-48 77V9Z',
        grad(c,-48,0,48,0,'#143443','#406471','#253645','#0a2332'),ink,3);
      chip(c,'foundry',602,670,99,108,-42,4,84,73,.78);
      path(c,'M-39 6H40V74L28 84H-29L-40 74Z',null,'#a47847',1.6);
      for(let j=0;j<4;j++){
        line(c,-37,21+j*15,38,21+j*15,'#102337',1.4);
        pin(c,-30,16+j*15,2);pin(c,30,16+j*15,2);
      }
      if(f.broken){
        cog(c,0,44,25,.2);
        roundel(c,'foundry',951,855,39,0,44,23);
        path(c,'M-15 44L-3 55L17 31',null,mint,3.8);
      }else diamond(c,0,42,13,'#d56736');
      c.restore();
    }
    box(c,-53,-56,106,11,bronze(c,-56,-45),ink,2);
    for(let i=-3;i<=3;i++)pin(c,i*14,-51,2.3);
    c.restore();
    if(exposed(f))ring(c,x,y,38,t);
  }
  function riveted(c,x,y,w,h){
    local(c,x,y);
    box(c,0,0,w,h,grad(c,0,0,0,h,'#122938','#233e4c','#162c3b','#0e1f32','#111421'),ink,3);
    for(const d of [-1,1]){
      local(c,w*.5,0,0,d,1);
      chip(c,'foundry',596,664,118,132,0,4,w*.49,h*.68,.39);
      chip(c,'foundry',768,805,124,86,0,h*.69,w*.49,h*.3,.44);
      c.restore();
    }
    box(c,3,5,w-6,h-12,null,'#b3814666',1.2);
    for(let i=0;i<w/17;i++){
      const a=rand(i+w);
      line(c,6+i*17,2,i*17-3,h*(.09+.55*a),'#d79a5533',1.6);
    }
    for(let i=0;i<w/27;i++){
      pin(c,i*27+9,10,2.3);pin(c,i*27+9,h-11,2.1);
    }
    c.restore();
  }
  function bulkhead(c,t,phase){
    const outer=grad(c,0,-419,0,-20,'#132637fa','#183748f0','#253347f4','#151b29fd','#08101dfc');
    path(c,'M-646 5V-444H646V5H-646ZM-266 -92H266V-326L232 -372H-232L-266 -326Z',outer,ink,3.3);
    box(c,-266,-372,532,280,grad(c,0,-370,0,-88,'#adcfe137','#17313451','#031126bd'));
    for(let k=-2;k<=2;k++){
      const x=k*91;
      line(c,x,-361,x,-91,ink,9);line(c,x,-361,x,-91,'#76624c',2);
      line(c,x+6,-275,x+69,-352,'#e7fff531',2.7);
      line(c,x+6,-261,x+69,-338,'#e6fffb21',1.6);
    }
    line(c,-261,-314,261,-314,'#a47036',2.4);
    for(const dir of [-1,1]){
      local(c,0,0,0,dir,1);
      chip(c,'foundry',589,675,129,136,270,-409,326,270,.23);
      chip(c,'foundry',761,804,127,104,273,-137,324,132,.31);
      chip(c,'foundry',675,666,271,21,275,-140,322,19,.74);
      chip(c,'foundry',658,661,313,35,0,-100,273,32,.87);
      chip(c,'foundry',764,801,125,101,0,-68,273,67,.27);
      box(c,265,-91,17,94,iron(c,-90,3),ink,1.8);
      chip(c,'foundry',578,668,18,136,266,-90,15,90);
      path(c,'M0 -378H229L272 -326V-88H0M0 -366H223L259 -319V-99H0',null,ink,5.2);
      path(c,'M0 -374H224L267 -323V-91H0',null,'#ac7951',3.1);
      for(let j=0;j<8;j++){
        const y=-102-j*32;
        box(c,274,y,319,1.4,'#8f745226');
        pin(c,265,y,2.3);
        pin(c,588,y,2.5);
      }
      const pipe='M332 -409V-197Q332 -163 363 -163H502Q532 -163 532 -189V-418';
      path(c,pipe,null,ink,22);
      path(c,pipe,null,'#683733',17);
      path(c,pipe,null,'#a2633f',11);
      path(c,'M330 -399V-199Q330 -166 360 -166H501Q530 -166 530 -192V-418',null,'#f3bd76',2.1);
      chip(c,'foundry',713,822,18,88,323,-407,18,201,.89);
      chip(c,'foundry',734,822,19,88,523,-407,18,198,.89);
      for(let j=0;j<5;j++){
        const y=-203-j*43;
        box(c,317,y,30,8,bronze(c,y,y+8),ink,2);
        box(c,516,y,31,8,bronze(c,y,y+8),ink,2);
      }
      path(c,'M368 -411H492V-187H368Z',grad(c,373,0,487,0,'#152835','#244050','#132331'),ink,2.6);
      chip(c,'foundry',597,666,115,130,369,-408,122,217,.67);
      path(c,'M374 -403V-194H486V-403',null,'#715850',1.6);
      for(const Y of [-379,-204]){
        for(let i=0;i<5;i++)pin(c,385+i*22,Y,2);
      }
      // The pressure needle rises once per successful turn of the capstan.
      local(c,330,-126);
      oval(c,0,0,31,31,bronze(c,-31,31),ink,3.6);
      roundel(c,'implements',1405,84,40,0,0,31);
      oval(c,0,0,25,25,grad(c,0,-24,0,23,'#e6bd73','#a17850','#493a3b'),ink,2.1);
      local(c,0,3,-1.11);
      for(let i=0;i<=10;i++){
        line(c,0,-23,0,i%2?-20:-16,i>7?'#a53129':ink,1.5);c.rotate(.222);
      }
      c.restore();
      local(c,0,3,-.91+phase*.75+.087*sin(t*3));
      path(c,'M-3 0L0 -22L3 0Z','#ce262b',ink,1.2);c.restore();pin(c,0,4,4.5);
      c.restore();
      path(c,'M301 -63H558L572 -78M565 -384V-169L536 -136H384L366 -120V-63',null,'#090d22',5);
      path(c,'M301 -65H558L570 -78M565 -384V-169L536 -136H384L366 -120V-63',null,'#927655',1.5);
      for(let j=0;j<7;j++)line(c,345+j*36,-31,359+j*36,-51,'#58605164',7);
      c.restore();
    }
  }

  function ship(c,s,e,t){
    const r=e.move==='roll'?sin(e.progress*PI):0,slant=e.move==='heel'?ease(e.progress)*.018:r*.06;
    const d=e.cabinAt==null?0:ease((t-e.cabinAt)/1.4);
    const span=e.G-202+187*d;
    local(c,e.C,span,e.rollDir*slant);
    for(let k=-3;k<=3;k++){
      local(c,k*253,0);
      riveted(c,-126,-3,252,209);
      path(c,'M-126 140H126V175H-126Z','#742b29b8',null);
      line(c,-126,140,126,140,'#b28142',1.8);
      for(let i=0;i<4;i++){
        const x=-89+i*61;
        oval(c,x,158,10,10,'#161928','#c4844b',2.2);
        oval(c,x,158,6,6,'#194052',ink,1.5);
        line(c,x-3,160,x+2,155,'#b5c7bb',1.3);
      }
      if(k%2){
        for(let i=0;i<6;i++){
          const x=-120.5+i*39.8;
          line(c,x,5,x+20,131,'#0c1726',1.2);
        }
      }
      for(const x of [-126,0]){
        box(c,x-5,-48,9,53,iron(c,-48,1),ink,1.8);
        pin(c,x,-45,2);
      }
      for(const v of [-47,-21])line(c,-126,v,126,v,'#58373b',3.2);
      box(c,-127,-7,254,11,bronze(c,-7,4),ink,1.8);
      c.restore();
    }
    c.restore();
    if(d>0){
      local(c,e.C,e.G-(1-d)*339);
      c.save();c.globalAlpha*=d;bulkhead(c,t,e.turns||0);c.restore();
      for(const side of [-1,1]){
        local(c,0,0,0,side,1);
        path(c,'M690 12V-412L626 -456H181Q44 -456 -13 -407V-379Q103 -433 170 -404H538L601 -343V12Z',
          grad(c,501,0,639,0,'#162936','#987044','#85472b','#173546','#101b2e'),ink,3);
        path(c,'M642 -5V-368L589 -432H162Q74 -448 -21 -393',null,'#cca05f',2.1);
        path(c,'M622 -6V-355L562 -413H173',null,'#070e22',8);
        chip(c,'foundry',566,683,29,98,609,-344,31,346,.7);
        for(let j=0;j<3;j++)chip(c,'foundry',532,633,110,28,174+132*j,-444,131,26,.92);
        for(let j=0;j<15;j++)pin(c,657,-13-j*26,3);
        for(let j=0;j<14;j++)pin(c,595-j*41,-443,3);
        const x=431;
        local(c,x,-265);
        oval(c,0,0,67,67,bronze(c,-67,67),ink,4);
        roundel(c,'foundry',767,740,51,0,0,67);
        oval(c,0,0,55,55,'#0b1833',ink,3);
        oval(c,0,0,49,49,grad(c,0,-47,0,47,'#1e4d60','#809998','#123b48'));
        roundel(c,'foundry',768,740,29,0,0,49,.78);
        glow(c,0,0,78,'#ffa94a',.4+.12*sin(2.1*t+side));
        for(let j=0;j<12;j++){
          const a=j*PI/6;
          pin(c,cos(a)*60,sin(a)*60,2.8);
        }
        path(c,'M-29 37L14 -43M-19 40L21 -40M-15 44L30 -37',null,'#b4ebda55',1.7);
        c.restore();
        c.restore();
      }
      c.restore();
    }
    if(e.move==='ports'){
      for(let n=0;n<2;n++){
        const w=clamp((age(s,e)-n*.43)/.73,0,1);
        if(!w||w>=1)continue;
        const x=e.x-46+n*54,y=e.G-244;
        oval(c,x,y,26+70*w,12+61*w,null,'#fed99988',2.3);
        for(let j=0;j<3;j++)glow(c,x+16*sin(j*3+t*7),y-110*w-j*10,24+18*w,'#d4fff3',.37*(1-w));
      }
    }
    if(e.move==='heel'||e.move==='roll'){
      const u=e.move==='heel'?-1:e.progress;
      const x=e.craneX-e.rollDir*(u<0?-.47:u-.47)*1200;
      stripe(c,e.L+640+e.rollDir*572,e.G,e.L+640-e.rollDir*572,104,'#f5983a',e.progress,false);
      local(c,x,e.G-122-(u<0?(1-e.progress)*131:0));
      for(const d of [-1,1]){
        line(c,d*61,-31,d*90,-511,ink,8);line(c,d*61,-31,d*90,-511,'#a99878',2.8);
        oval(c,d*61,-44,14,14,iron(c,-59,-31),ink,2);
      }
      riveted(c,-91,-44,182,51);
      for(let j=-3;j<=3;j++){
        local(c,j*23,-8);path(c,'M-11 3L2 -31H14L1 3Z','#cc7e33',ink,1);c.restore();
      }
      chainAnchor(c,0,-59,0,.43,false);
      line(c,-81,7,81,7,red,2.6);
      c.restore();
    }
    if(e.move==='board'){
      chain(c,e.C,e.G-240,e.C,e.G-147);
      chainAnchor(c,e.C,e.G-103,sin(t*2.3)*.11,.94,true);
      ring(c,e.C,e.G-105,48,t);
    }
  }
  function capstan(c,e,t){
    const k=e.crank;if(!k)return;
    const x=k.x,y=k.y,r=e.turns===2;
    local(c,x,y);
    path(c,'M-41 113L-34 92L-22 87L-19 25H19L22 87L36 94L46 113Z',
      grad(c,-42,0,38,0,'#251e24','#976842','#c3803a','#462a35'),ink,3);
    chip(c,'foundry',713,821,41,95,-18,25,36,62);
    box(c,-36,72,72,11,iron(c,72,83),ink,2.6);
    pin(c,-21,100,3);pin(c,21,100,3);
    if(r){
      path(c,'M-24 30L-16 -17L15 -17L25 29Z',iron(c,-17,29),ink,2.8);
      local(c,0,10,-.67);
      box(c,-5,-62,10,68,bronze(c,-62,6),ink,2);
      oval(c,0,-62,14,14,'#bb3842',ink,2.5);oval(c,-3,-66,7,4,'#ffc186');
      c.restore();
      cog(c,0,8,19,.5,true);
    }else{
      oval(c,0,0,51,51,iron(c,-52,51),ink,4);
      oval(c,0,0,43,43,'#17263a',brass,2);
      local(c,0,0,t*.16+ease((t-(e.woundAt??-9))/.89)*4.2);
      roundel(c,'foundry',952,854,46,0,0,49,.94);
      for(let j=0;j<8;j++){c.rotate(PI/4);box(c,-4,-62,8,52,'#ad743e',ink,1.8);pin(c,0,-60,4.6)}
      cog(c,0,0,25,.7,true);c.restore();
    }
    c.restore();
    if(!k.broken)ring(c,x,y,62,t);
  }
  paints.rauf={
    back(c,s,e,t){
      ship(c,s,e,t);
      if(e.cabinAt!=null&&e.hp>0){
        const k=e.turns||0,wind=e.move==='ratchet'?1-ease(e.progress):0;
        const y=e.G-264-60*(k-wind)+(e.move==='castoff'?232*e.progress**2:0);
        chain(c,e.C,e.G-648,e.C,y-71,7);
        chainAnchor(c,e.C,y,.082*sin(t*2),1.19,k>0);
      }
    },
    front(c,s,e,t){
      if(e.hp<=0)return;
      for(const f of e.guns||[]){
        port(c,f,e,t);
        if(e.move==='fire'&&f.shell!=null){
          const u=sat(age(s,e)/.36);
          if(u<1){
            const x=mix(f.x,f.shell,u),y=mix(f.y,e.G,u)-498*u*(1-u);
            glow(c,x,y,36,'#ff8942');
            oval(c,x,y,14,14,iron(c,y-14,y+14),ink,2.5);
            impactZone(c,f.shell,e.G,89,u);
          }
        }
      }
      if(e.move==='salvo'&&e.bracketAt===e.at){
        e.guns.filter(exposed).forEach((f,i)=>{
          const x=e.target+(i?unit(e.C-e.target)*208:0);
          impactZone(c,x,e.G,94,1-left(s,e)/.89);
          beam(c,f.x,f.y,x,e.G-16,'#ff7e52',1.35,true,t);
        });
      }
      if(e.crank&&e.move!=='castoff')capstan(c,e,t);
      if(e.move==='engine'&&age(s,e)<.96)impactZone(c,e.target,e.G,87,age(s,e)/.96,'#ef6932',237);
    }
  };

  // The Prompter. The destination boards show the actual coming hazard.
  // The weighted car compresses its spring and pulls a real wire taut.
  function ad(c,x,y,e,t){
    const col=e.call==='spot'?bright:'#fc8fcf';
    local(c,x,y);
    path(c,'M-104 -16L-94 -26H94L104 -16V16L94 26H-94L-104 16Z',bronze(c,-27,26),ink,3);
    box(c,-97,-19,194,38,'#140f28',ink,2.1);
    for(let k=-6;k<=6;k++){
      const h=4+11*(.5+.5*sin(t*6+k*.7));
      if(abs(k)>2)line(c,k*14,-h,k*14,h,col+'ac',2.8);
    }
    if(e.call==='spot'){
      path(c,'M-12 -14H12L29 13H-29Z',grad(c,0,-14,0,14,bright+'28',bright+'a6'),bright,1.35);
      path(c,'M0 -15V6M-6 -1L0 6L6 -1',null,paper,2);
      oval(c,0,13,29,2,null,paper,1.2);
    }else{
      path(c,'M-25 -12Q4 -11 14 11L26 12Q30 12 30 4M-25 -12V-3H-12M-25 -12Q-4 9 -26 12',
        null,col,2);
      path(c,'M-18 10Q-4 3 9 9M-27 15H29',null,paper,1.5);
    }
    for(let k=-4;k<=4;k++)line(c,-96,k*4,96,k*4,'#a4e7ff25',.82);
    glow(c,0,0,36,col,.46);c.restore();
  }
  function tram(c,e,f,t){
    const real=e.real===f.id,loaded=real?e.sinking:0;
    const door=e.shutter===f.id?ease((t-e.opened)/.58):0;
    const coast=e.move==='depart'?sin(e.progress*PI):0;
    const sink=9*loaded,top=f.roof?-161:-235,wire=-443-sink;
    local(c,f.x,e.G-5+sink);
    // The contact shoe slides against the line as the suspension sinks.
    for(const d of [-1,1]){
      const X=78*d;
      for(const s of [0,1]){
        const col=s?'#a1735b':ink,w=s?2:6;
        line(c,X,top+32,X+40,(wire+top)*.5,col,w);
        line(c,X+40,(wire+top)*.5,X-18,wire,col,w);
        line(c,X-39,wire,X+3,wire,col,w);
      }
      pin(c,X+40,(wire+top)*.5,3);
    }
    const W=398,H=top*-1+21-sink*.42;
    local(c,0,top,0,W/1024,H/512);
    if(!chip(c,'tram',0,0,1024,512,-512,0,1024,512)){
      box(c,-493,70,986,331,grad(c,0,70,0,401,'#ac8348','#472333','#781c36'),ink,9);
      box(c,-478,111,956,150,'#482934',brass,6);
    }
    // The vestibules stay outside the singer's silhouette. The people on
    // the steps are the first ones seen leaving when the latch opens.
    const boarding=[[7,4,5],[11,2,8],[6,15,1]][f.id];
    for(const j of [-1,0,1]){
      const x=j*193+5;
      c.save();c.beginPath();c.rect(x-85,157,168,92);c.clip();
      box(c,x-84,158,168,91,'#1a273465');
      figure(c,e,x+j*35,316,j?12+f.id*2+(j>0?1:0):boarding[2],t,2.07,j===1?-1:1);
      box(c,x-86,157,170,94,grad(c,x-91,156,x+93,240,'#ffc06915','#732a170d','#090b2139'));
      line(c,x-34,158,x+27,232,'#fff3d72e',3.5);
      line(c,x-24,158,x+37,232,'#ffdfc532',1.7);
      c.restore();
      for(const i of [-1,1]){
        local(c,x+40*i,154,.08*sin(t*3.2+i+j+f.id)+coast*.36);
        chip(c,'tram',x+40*i+497,155,30,44,-15,1,30,44);c.restore();
      }
    }
    for(const side of [-1,1]){
      const dx=side===1?380:-376;
      c.save();c.beginPath();c.rect(dx-44,139,88,206);c.clip();
      box(c,dx-44,138,88,209,grad(c,dx,129,dx,337,'#6b3f31','#16293a','#0e1121','#35242b'));
      glow(c,dx,150,103,'#ffc869',.66);
      const person=side===1?0:1;
      const u=door?sat((t-e.opened-.21-person*.29)/1.69):0;
      c.save();c.globalAlpha*=1-ease(u*6.5);
      figure(c,e,dx+side*3,342,boarding[person],t,2.53,-side);
      c.restore();
      for(const k of [-1,1]){
        const X=dx+(k<0?-44:0);
        const X2=X+door*k*44;
        chip(c,'tram',512+X,300,44,46,X2,307,44,39);
        line(c,X2,306,X2+44,306,'#d7a060',2.5);
        box(c,X2,139,44,166,grad(c,X2,144,X2+31,306,'#fdd5730a','#4596be13','#01233e20'));
        line(c,X2+2,152,X2+17,141,'#fcefca45',2.8);
        if(door)line(c,dx+door*k*44,139,dx+door*k*44,346,brass,2);
      }
      c.restore();
      for(const d of [-1,1])line(c,dx+43*d,145,dx+43*d,345,'#a56831',2.9);
      glow(c,side*463,51,46,real?'#ff492b':'#ff3a62',.34+.23*sin(4*t+side));
      glow(c,side*493,310,58,'#ff8721',.45+.53*loaded);
      if(loaded>.34)glint(c,side*493,310,23*loaded);
    }
    box(c,-300,92,600,288,grad(c,0,92,0,384,'#0a013106','#0a043113','#090a2b44'));
    c.restore();
    for(const side of [-1,1]){
      local(c,side*89,12-sink,0,side*.78,1-.49*loaded);
      box(c,-9,-30,18,27,grad(c,-9,0,9,0,'#130c1a','#806251','#151523'),ink,1.8);
      for(let j=0;j<4;j++){
        const y=-6-7*j;
        oval(c,0,y,17,4.5,null,ink,4.7);
        oval(c,0,y,17,4.5,null,loaded>.5?bright:'#a27042',2.5);
        path(c,'M-12 '+y+'q3 4 15 4',null,'#ffdf90',1.2);
      }
      for(const y of [0,-35])chip(c,'tram',252,440,69,20,-22,y-3,44,7);
      c.restore();
    }
    if(door){
      for(let j=0;j<3;j++){
        const u=sat((t-e.opened-.21-j*.29)/1.69);if(u<=0)continue;
        const d=j%2?-1:1;
        c.save();c.globalAlpha*=min(1,u*6)*min(1,(1-u)*3);
        const z=1.24+(.5*H/256)*sat(.2-u);
        figure(c,e,d*(146+101*u),4-sink-.29*H*(1-ease(u*3)),boarding[j],t,z,d,101*u);
        c.restore();
      }
    }
    for(const d of [-1,1]){
      line(c,84*d,-385,84*d,wire,ink,2.8);
      line(c,84*d,-385,84*d,wire,brass,1.1);
    }
    ad(c,0,-366,e,t);
    c.restore();
    if(f.roof){
      box(c,f.x-144,f.base-3,288,10,iron(c,f.base-3,f.base+7),ink,2);
      chip(c,'tram',208,71,601,32,f.x-142,f.base-2,284,8,.86);
      line(c,f.x-142,f.base-3,f.x+142,f.base-3,paper,1.4);
    }
  }
  function vocal(c,e,f,t){
    const real=e.real===f.id,dir=real?pivot(e,t).face:f.id===0?1:-1;
    if(!real){
      const z=f.lost==null?1:1-ease((t-f.lost)/.38);
      if(z<=.001||e.hp<=0)return;
      local(c,f.x,f.base-7-2.7*sin(t*5+f.id));
      c.globalAlpha*=.9*z*(e.move==='tune'?ease(e.progress*2.2):1);
      art(c,e,t,'4',{face:dir,turn:0,taut:false});
      for(let k=0;k<4;k++){
        const y=-8-((t*45+k*67)%177);
        line(c,-66,y,69,y,'#ffa6d754',1);
      }
      c.restore();
    }else if(e.hp>0){
      c.save();
      if(e.move==='tune')c.globalAlpha*=ease(e.progress*2.2);
      if(e.move==='depart')c.globalAlpha*=1-ease(e.progress);
      const a=pose(e,t),x=e.x+dir*(68+27*a-2*cos(t*2.3)),y=e.y-98+3*sin(t*2.3)-6*a;
      const gx=e.x+dir*165;
      line(c,x,y,gx,e.G-49,ink,6.8);
      line(c,x,y,gx,e.G-49,'#f6a966',3.8);
      line(c,x,y+1,gx,e.G-48,paper,1);
      for(let k=0;k<5;k++){
        const v=(k/5+t*.56)%1;
        oval(c,mix(x,gx,v),mix(y,e.G-49,v),2.5,2.5,paper);
      }
      cog(c,gx,e.G-49,13,.28,true);
      if(e.move==='onair'||e.move==='broadcast'){
        const w=(t*1.35)%1;
        oval(c,e.x,e.y,w*89,3+7*w,null,'#aff8ff9e',1.3);
      }
      c.restore();
    }
  }
  function spotlamp(c,x,y,power){
    local(c,x,y-448);
    for(const d of [-1,1]){
      line(c,19*d,-1,13*d,21,ink,7);
      line(c,19*d,-1,13*d,21,brass,2.3);
      roundel(c,'tram',287,447,25,19*d,-3,8);
    }
    chip(c,'tram',156,5,110,68,-23,3,46,28);
    box(c,-25,27,50,9,bronze(c,26,37),ink,1.7);
    local(c,0,33,PI*.5);
    chip(c,'tram',985,284,38,53,-9,-30,19,60);
    c.restore();
    oval(c,0,40,24,5,'#fc77b4',ink,2.4);
    oval(c,0,40,10+13*power,3,paper);
    glow(c,0,40,58,'#ff4782',power*.95);
    c.restore();
  }
  paints.leyla={
    back(c,s,e,t){
      if(!e.cars)return;
      c.save();
      if(e.hp<=0)c.globalAlpha*=1-ease(e.progress);
      const y=e.G;
      for(const v of [22,31])line(c,e.L-40,y+v,e.R+40,y+v,'#080d1c',3.4);
      line(c,e.L-41,y-448,e.R+41,y-448,ink,3.4);
      for(let j=0;j<3;j++){
        const x=e.L+((j*550+5500-t*168)%1650)-152;
        line(c,x,y-465,x,y-192,'#14101fc7',9);
        line(c,x,y-465,x,y-192,'#99827296',2);
        line(c,x,y-415,x+64,y-448,ink,4);
      }
      // With the cable cut the brakes release. The carriages roll
      // behind the falling singer rather than fading while stationary.
      const roll=e.fell==null?0:sat((t-e.fell)/2.15);
      const coast=(e.real===0?-1:1)*(roll*416+roll*roll*1030);
      if(roll){
        c.save();c.beginPath();c.rect(e.L-36,e.G-465,1352,522);c.clip();
        c.translate(coast,0);
      }
      for(const f of e.cars)tram(c,e,f,t);
      if(roll)c.restore();
      for(const f of e.cars)vocal(c,e,f,t);
      c.restore();
    },
    front(c,s,e,t){
      if(e.hp<=0)return;
      if(e.move==='broadcast'){
        if(e.call==='bass'){
          for(const x of [e.L+22,e.R-22])stripe(c,e.x,e.G,x,80,'#ff4a94',e.progress,true);
        }else for(const x of e.spots){
          impactZone(c,x,e.G,75,e.progress,'#ff636a',365);
          beam(c,x,e.G-408,x,e.G-38,'#f6438d',1.4,e.progress<.45,t);
          spotlamp(c,x,e.G,e.progress);
        }
      }
      if(e.move==='signal'&&e.call==='spot'){
        // The spotlight catches the whole jump. Keep its column lit until
        // the last dangerous frame, even when the hero has left the floor.
        for(const x of e.spots){
          local(c,x,e.G);
          const u=e.progress;
          const ray=grad(c,-58,0,58,0,'#fc459420','#ff4d99a9','#fff6dafa','#ff4d99a9','#fc459420');
          path(c,'M-22 -408L-58 0H58L22 -408Z',ray);
          for(const d of [-1,1]){
            const r=d*(52+4*sin(PI*u));
            line(c,d*21,-408,r,0,'#fff1d6b5',2.5);
            line(c,d*15,-408,r*.62,0,'#ffdcff86',5);
          }
          for(let i=0;i<8;i++){
            const v=(u*.54+i/8)%1,y=v*408-408,w=15+v*19;
            line(c,-w,y,w,y,'#fffcdb84',1.7);
          }
          spotlamp(c,0,0,1);
          oval(c,0,-3,73,8,'#ffc8cff0',paper,2);
          glow(c,0,-12,94,'#f3498f',.78);c.restore();
        }
      }
      if(e.move==='signal'&&e.call==='bass'){
        const r=age(s,e)*816;
        for(const d of [-1,1]){
          local(c,e.speaker+d*r,e.G-28,0,d,1);
          glow(c,0,-5,58,'#ff56ac',.43);
          for(let k=0;k<4;k++){
            const x=k*21-40;
            local(c,x,0);path(c,'M0 -40Q36 -18 0 23',null,ink,6.3);
            path(c,'M0 -40Q36 -18 0 23',null,k%2?cyan:'#ff56ac',3.7);c.restore();
          }
          c.restore();
        }
      }
    }
  };

  function spire(c,p,t,armed){
    if(p.broken)return;
    local(c,p.x,p.y+104);
    const col=armed?bright:cyan;
    const ice=grad(c,-29,-194,28,-33,'#0c4c7788','#86d8e890','#1c527cb4','#577ca2cf','#b0fdff88');
    path(c,'M-34 -24L-34 -200L-14 -228H15L34 -199V-24Z',ice,ink,3.2);
    chip(c,'glass',110,141,66,254,-33,-199,66,175,.84);
    chip(c,'glass',40,134,65,270,-31,-197,62,170,.59);
    box(c,-31,-198,62,174,grad(c,-31,-198,30,-24,'#016c9377','#649aa511','#2593ae69'));
    path(c,'M-28 -24V-196L-10 -223H10L27 -197V-25M-34 -197H34M-20 -27L-19 -196L0 -227L18 -196V-27',
      null,'#9af5ffad',1.25);
    path(c,'M-27 -186L21 -120L-26 -133L23 -69L15 -117ZM-15 -85L12 -44L-25 -35Z','#d6ffff36',null);
    for(let j=0;j<7;j++)line(c,-30,-45-j*22,-23,-47-j*22,col,1.2);
    for(let i=0;i<5;i++){
      const a=(i/5+t*.32)%1;
      line(c,-19,-27-158*a,19,-27-158*a,col+'85',.96);
    }
    for(let j=0;j<3;j++){
      const w=46-6*j,y=-11-j*10;
      box(c,-w,y,w*2,11,iron(c,y,y+11),ink,2);
      chip(c,'glass',39,394+12*j,279,22,-w+1,y+1,w*2-2,9);
      pin(c,-w+7,y+5);pin(c,w-7,y+5);
    }
    for(const d of [-1,1]){
      local(c,33*d,-199,0,d,1);
      chip(c,'glass',143,8,14,75,-3,0,7,168);
      chip(c,'glass',112,2,38,74,-6,141,13,39);
      c.restore();
    }
    local(c,0,-200);
    path(c,'M-46 1L-25 -9L0 -39L26 -9L46 1L6 5L0 14L-7 5Z',iron(c,-32,9),ink,2.8);
    chip(c,'glass',42,89,276,46,-32,-9,64,11);
    diamond(c,0,-14,11,col);c.restore();
    glow(c,0,-104,70,col,.58);
    ring(c,0,-104,32,t,col);
    diamond(c,0,-104,17,col);
    if(armed)glint(c,0,-105,17+4*sin(t*9));
    c.restore();
  }
  function glassLift(c,e,t){
    const a=t-e.dropAt,v=ease(a/1.25),base=e.G;
    c.save();c.globalAlpha*=v;
    // The cars share the same two rails. Window frames rise past them
    // with increasing separation as the broken counterweight falls away.
    const speed=clamp(330*a,0,835),dist=a<835/330?165*a*a:835*a-835*835/660;
    box(c,e.L-120,base-610,1520,621,grad(c,0,base-540,0,base,
      '#08244d35','#0c203a5a','#102659a3','#181933a3'));
    c.save();c.globalAlpha*=.44;
    for(let j=0;j<5;j++){
      const depth=j*186+(dist%186);
      const y=base+120-depth;
      box(c,e.L-160,y,1600,16,iron(c,y,y+16),ink,2.5);
      for(let k=-1;k<14;k++){
        const x=e.L+k*109;
        line(c,x,y,x,y-173,ink,4);
        box(c,x+4,y-143,97,17,k%4?cyan+'20':'#fac16a3d');
        line(c,x+5,y-19,x+50,y-13,'#a2eaff59',2.1);
      }
    }
    c.restore();
    for(let j=0;j<44;j++){
      const x=e.L+1270*rand(j),y=base+133-((204*j+dist*1.38)%816);
      line(c,x,y,x,y-12-rand(j+5)*speed*.18,j%3?'#ccffff8c':'#77b4ff96',.7+rand(j)*1.6);
    }
    for(let i=0;i<2;i++){
      local(c,e.C+(i?314:-314),base);
      // Independently travelling service lifts. Keep the rails in front of
      // the glazing, and let the real skyline show through its reflection.
      const sway=sin(t*5+i*PI)*1.8*v;
      local(c,sway,0);
      for(const side of [-1,1]){
        local(c,side*156,-414,0,side,1);
        line(c,0,8,0,-273,ink,17);line(c,-2,8,-2,-280,'#b4c2c3',3.3);
        chip(c,'glass',61,0,98,86,-66,-129,105,136);
        chip(c,'glass',38,132,70,263,8,52,115,313,.71);
        chip(c,'glass',108,132,6,278,4,46,9,312);
        c.restore();
      }
      chip(c,'glass',37,88,286,359,-163,-417,326,419,.63);
      chip(c,'glass',38,86,283,52,-267,-419,534,61);
      chip(c,'glass',40,396,281,46,-267,-47,534,46);
      for(const side of [-1,1]){
        local(c,0,0,0,side,1);
        chip(c,'glass',103,90,13,350,157,-415,15,411);
        chip(c,'glass',107,0,51,87,88,-527,69,111);
        glow(c,102,-372,44,'#ffb355',.5+.37*sin(t*3+side));
        line(c,28,-358,229,-358,'#cfebff32',2);
        line(c,24,-222,233,-317,'#b2eaff2d',2.7);
        c.restore();
      }
      box(c,-269,-361,538,310,grad(c,-269,-361,269,-51,'#1950904b','#0b1e3e53','#06112e76'));
      glow(c,0,-376,68,'#ffb940',.33+.21*sin(t*3.2+4*i));
      c.restore();
      box(c,-310,-3,620,52,grad(c,0,-5,0,52,'#5d7694','#162542','#0b1326','#203456'),ink,3);
      chip(c,'glass',39,396,282,47,-304,-1,608,47,.72);
      box(c,-311,26,622,14,'#0c2237',ink,1.8);line(c,-309,0,309,0,cyan,2.1);
      for(let j=0;j<12;j++){
        box(c,-304+j*51,9,46,6,j%4===i?'#f5c363':'#6ea1c1');
        pin(c,-290+j*51,35,2.5);
      }
      for(const side of [-1,1]){
        local(c,side*289,0,0,side,1);
        box(c,-5,-782,16,782,grad(c,-5,0,11,0,'#172738','#526f94','#192442'),ink,2.3);
        for(let j=0;j<6;j++)chip(c,'glass',109,3,18,82,-4,-129*(j+1),14,131);
        line(c,3,0,3,-794,'#8fbbcd',1.2);
        path(c,'M-61 0L-10 -40L-10 -63H15V4Z',iron(c,-61,2),ink,2.4);
        cog(c,0,-29,24,t*3,true);
        for(let j=0;j<9;j++){
          const r=(t*2.9+j*.38)%1;
          line(c,12-r*2,-24-121*r,17+6*rand(j),-21-122*r,bright+'c6',1.75);
        }
        c.restore();
      }
      c.restore();
    }
    c.restore();
  }
  let tracePlate;
  const ghosts=new WeakMap();
  function double(c,e,t){
    const f=e.image;if(!f||!window.Ronin?.draw)return;
    if(!tracePlate){tracePlate=document.createElement('canvas');tracePlate.width=614;tracePlate.height=392}
    let ghost=ghosts.get(e);
    if(!ghost){ghost={};ghosts.set(e,ghost)}
    Object.assign(ghost,f.trace,{x:f.x,y:f.y,stridePx:f.stride});
    const a=tracePlate.getContext('2d');
    a.clearRect(0,0,614,392);
    a.save();a.translate(302,311);window.Ronin.draw(a,ghost,t);a.restore();
    a.save();a.globalCompositeOperation='source-atop';
    box(a,0,0,614,392,grad(a,0,96,0,312,'#fff3b777','#f6b44085','#559dd38c'));
    for(let j=0;j<75;j++){
      const v=311-j*4;
      line(a,48,v,574,v,'#ffe5a05c',1.04);
    }
    a.restore();
    c.save();c.globalAlpha*=.78;
    glow(c,f.x,f.y-82,112,'#ffb761',.52);
    c.drawImage(tracePlate,f.x-302,f.y-311);
    c.restore();
  }
  function inkTrail(c,e,t){
    const tape=e.recording;
    if(!tape?.length||e.dropAt!=null)return;
    const on=e.move==='record';
    const age=e.move==='playback'?t-e.echoAt:e.move==='rewind'?e.progress*.83-.83:-2;
    c.save();
    c.beginPath();c.moveTo(tape[0].x,tape[0].y-4);
    for(const f of tape)c.lineTo(f.x,f.y-4);
    c.lineWidth=5.3;c.strokeStyle='#874620c2';c.stroke();
    c.lineWidth=2.3;c.strokeStyle='#ffce6d';c.stroke();
    for(const f of e.cuts){
      const dt=age-f.at;
      if(dt>.25)continue;
      const flash=dt>-.48&&dt<.15;
      const end=clamp(f.X,e.L+20,e.R-20);
      const dy=(end-f.x)/(f.X-f.x||1);
      if(flash){
        beam(c,f.x,f.y,end,mix(f.y,f.Y,dy),red,2.9,dt<-.22,t);
        if(dt>-.15)glint(c,end,mix(f.y,f.Y,dy),19);
      }else{
        line(c,f.x,f.y,end,mix(f.y,f.Y,dy),'#ffc96d94',1.76);
        diamond(c,f.x,f.y,6,bright);
      }
    }
    // A four-second reel. Recorded contacts are punched through its rim.
    local(c,e.C,e.G-364);
    const width=139,bar=on?e.progress:e.move==='rewind'?0:sat(age*.25);
    path(c,'M-160 0L-147 -11H147L160 0L147 11H-147Z','#0f1e38e7',ink,2);
    line(c,-width,0,width,0,'#4b596d',3.2);
    line(c,-width,0,mix(-width,width,bar),0,on?bright:cyan,3.6);
    for(let i=0;i<=4;i++)line(c,(i-2)*width*.5,-6,(i-2)*width*.5,6,paper,1.35);
    for(const f of e.cuts)diamond(c,mix(-width,width,sat(f.at/4)),0,4.5,bright);
    for(let i=0;i<2;i++){
      const x=i?158:-158;
      cog(c,x,0,17,(on?t:-t)*1.48,on);
    }
    c.restore();c.restore();
  }
  paints.kenji={
    back(c,s,e,t){
      if(e.dropAt!=null){glassLift(c,e,t);return}
      for(const f of e.columns){
        const armed=e.cuts?.some(q=>beside(f.x,f.y,q,{x:q.X,y:q.Y},97));
        spire(c,f,t,armed);
      }
      inkTrail(c,e,t);double(c,e,t);
    },
    front(c,s,e,t){
      if(e.move==='split'){
        impactZone(c,e.lane,e.G,107,e.progress,'#e76a53',187);
        beam(c,e.lane+42,e.G-219,e.lane,e.G,'#f46052',1.7,e.progress<.5,t);
      }
    }
  };

  function dam(c,e,f,t){
    const d=f.id?1:-1,x=f.x,y=e.G;
    const k=e.floodAt==null?0:ease((t-e.floodAt)/1.63);
    local(c,x,y,0,d,1);
    path(c,'M-21 2L-21 -211L10 -233L18 -291L30 -310L85 -310L94 -280V8Z',
      grad(c,-20,0,111,0,'#122831','#3b534a','#52594d','#1b3737'),ink,3);
    for(let j=0;j<8;j++){
      const w=j<5?93:58,h=37,Y=-j*38-35;
      local(c,79-w,Y);
      box(c,1,1,w-2,h,grad(c,0,0,w,h,'#566559','#2a4942','#113137'),ink,1.3);
      line(c,4,4,w-5,4,'#9daa77',1.4);
      for(let i=0;i<9;i++){
        const x=5+(w-14)*rand(j*19+i);
        line(c,x,11+13*rand(i),x+2,19+14*rand(j+i),'#aac08834',.9);
      }
      c.restore();
    }
    c.save();
    c.clip(outline('M-20 1L-20 -210L11 -231L19 -290L31 -309L84 -309L93 -280V6Z'));
    chip(c,'gate',760,29,233,710,-22,-312,119,320,.92);
    chip(c,'oak',249,531,284,383,-18,-306,136,140,.51);
    box(c,-23,-312,122,326,grad(c,-16,-271,87,5,'#06312673','#0d2e2b40','#0a292880'));
    c.restore();
    for(let i=0;i<7;i++){
      const a=rand(i*3+7),u=rand(i*3+8);
      local(c,17+51*a,-306+66*u,sin(i+t*.44)*.135,.75+rand(i)*.75);
      chip(c,'oak',18,305,143,160,-13,0,41,58,.91);c.restore();
    }
    // The sluice rides in two stone cheeks, exposing the race beneath it.
    local(c,53,-4-62*k);
    box(c,-23,-199,47,192,grad(c,-24,0,25,0,'#20393a','#486454','#113038'),ink,2.6);
    chip(c,'gate',878,504,54,87,-22,-197,45,186,.97);
    for(let j=0;j<6;j++){
      const Y=-183+j*31;
      line(c,-16,Y,17,Y,'#132433',5.6);
      line(c,-17,Y-3,17,Y-3,'#929865',1.25);
    }
    for(let j=-1;j<=1;j+=2){
      box(c,j*16-4,-192,7,184,bronze(c,-191,-8),ink,1.6);
      chip(c,'oak',569,653,33,241,j*16-4,-191,7,182);
    }
    c.restore();
    if(k>0){
      c.save();c.globalAlpha*=k;
      for(let j=0;j<16;j++){
        const v=(j/16+t*.95)%1;
        const x=54-93*v,y=-46+v*v*51+sin(43*j)*6;
        line(c,x,y,x-20,y+v*16,j%2?'#a8e5e6':'#529da5',1.7+2*rand(j));
      }
      c.restore();
    }
    const tube='M-29 -4V-95Q-31 -114 -9 -114H17Q32 -112 32 -139V-185Q32 -204 6 -204H-11';
    path(c,tube,null,ink,27);path(c,tube,null,'#513026',22);path(c,tube,null,'#996137',16);
    path(c,'M-31 -9V-95Q-30 -119 -9 -119H13Q27 -119 26 -144V-189Q27 -200 8 -199H-11',
      null,'#e2b86c',2.6);
    chip(c,'oak',570,651,33,199,-40,-97,22,93);
    chip(c,'oak',570,692,33,146,21,-191,22,57);
    for(const y of [-23,-73]){
      box(c,-44,y,29,8,bronze(c,y,y+8),ink,1.7);
      chip(c,'oak',562,784,46,30,-44,y,29,9);
    }
    local(c,-11,-204);
    const flare='M28 -8Q10 -8 -17 -22Q-36 -3 -17 22Q9 9 28 9Z';
    path(c,flare,bronze(c,-16,18),ink,2.5);
    local(c,0,0,0,-1,1);
    c.clip(outline('M-28 -8Q-10 -8 17 -22Q36 -3 17 22Q-9 9 -28 9Z'));
    chip(c,'foundry',1220,62,278,367,-28,-22,55,44);
    c.restore();
    oval(c,-16,0,9,21,'#341e1f',ink,2.4);
    c.save();c.beginPath();c.ellipse(-16,0,8,20,0,0,T);c.clip();
    chip(c,'foundry',1404,68,85,347,-24,-20,16,40);c.restore();
    oval(c,-16,0,8,20,null,brass,1.6);c.restore();
    cog(c,0,-113,29,t*.12,f.live);
    local(c,0,-113,t*.12);roundel(c,'foundry',308,285,40,0,0,23);
    c.restore();petal(c,0,-114,8,'#6fbd90');
    c.restore();
    if(f.live&&!f.manual)ring(c,x,f.y,33,t,'#f7b653');
    const r=t-f.ringAt;
    if(r>=0&&r<2.4){
      local(c,x-d*27,y-204,0,-d,1);
      for(let i=0;i<4;i++){
        const a=(r*1.6+i*.22)%1;
        c.save();c.globalAlpha*=1-a;
        c.beginPath();c.arc(0,0,22+a*98,-.84,.84);
        c.lineWidth=2.9;c.strokeStyle=bright;c.stroke();c.restore();
      }
      c.restore();
    }
  }
  function forestWater(c,s,e,t){
    const f=ease((t-e.floodAt)/1.66);
    if(!f)return;
    const y=e.G,lo=e.C-401,hi=e.C+401;
    // A ragged bank instead of a vertical cut through the flooded stones.
    const depth=x=>sat(Math.min(x-lo,hi-x)/82);
    const crest=x=>y-f*(29+5*sin(x*.044+t*4)+2.5*sin(x*.081-t*3))*depth(x);
    const a=new Path2D();a.moveTo(lo,y);
    for(let x=lo+8;x<hi;x+=8)a.lineTo(x,crest(x));
    a.lineTo(hi,y);a.lineTo(hi-43,y+22);a.lineTo(hi-117,y+61);
    a.lineTo(lo+92,y+61);a.lineTo(lo+35,y+28);a.closePath();
    c.save();c.globalAlpha*=f;
    path(c,a,grad(c,0,y-36,0,y+58,'#a3e9d489','#12687d9a','#033954ad','#14314200'),null);
    c.clip(a);
    for(let j=0;j<34;j++){
      const off=t*2.18+j*47;
      const x=lo+rand(j+4)*792+7*sin(off*.69),h=crest(x)+2;
      const w=8+rand(j+15)*19;
      ribbon(c,x,h,x+w,h+1,x+w/2,h+sin(off)*4,'#a5fff135',.9);
    }
    for(let j=0;j<119;j++){
      const x=lo+rand(j*3)*754,yy=y+17-36*rand(j*3+1);
      const w=5+rand(j+2)*34;
      line(c,x+9*sin(t*3+j),yy,x+w,yy+sin(j+t*2),j%2?'#c5f2e272':'#6bbac575',.74+rand(j));
    }
    if(abs(s.p.x-e.C)<389&&s.p.ground){
      for(let i=0;i<3;i++){
        const k=(t*1.6+i/3)%1;
        c.save();c.globalAlpha*=1-k;
        oval(c,s.p.x,s.p.y-13,13+69*k,k*9,null,'#d7fff6cb',1.5);c.restore();
      }
    }
    c.restore();
  }
  paints.suna={
    back(c,s,e,t){
      for(const f of e.pipes)dam(c,e,f,t);
      if(e.move==='listen'||e.move==='lower'){
        const k=t-e.soundAt;
        for(let j=0;j<3;j++){
          const u=(k*.84+j/3)%1;
          c.save();c.globalAlpha*=1-u;
          oval(c,e.heard,e.G-2,42+u*213,7+u*29,null,e.redirect?bright:mint,1.7+3*(1-u));
          c.restore();
        }
        if(e.move==='listen'){
          const x=e.x+e.face*94,y=e.y-166;
          for(let j=0;j<3;j++){
            const v=(t*.74+j/3)%1;
            c.save();c.globalAlpha*=.68*(1-v);
            oval(c,x,y,76+v*129,53+v*96,null,'#ffdb6d',1.8);
            c.restore();
          }
        }
      }
      if(e.move==='bore')wave(c,e.x,e.G,age(s,e)*760,'#b9f6f3',t,true);
      if(e.move==='water')for(let j=0;j<2;j++){
        const w=40+sin(t*7+j)*24;
        oval(c,e.x,e.G,2*w,11,null,mint,2.3);
      }
    },
    front(c,s,e,t){
      if(e.floodAt!=null)forestWater(c,s,e,t);
      if(e.hp<=0)return;
      if(e.move==='lower'||e.move==='gallop'){
        const d=e.face;
        stripe(c,e.x+d*73,e.G,e.toX+d*140,114,'#ff7545',e.move==='lower'?e.progress:1,true);
        if(e.move==='lower')glow(c,e.x+d*108,e.G-160,68,'#ff8d32',.66);
      }
      if(e.move==='pinned'){
        const gx=e.x+e.face*139,y=e.G-112;
        local(c,gx,y,0,e.face,1);
        path(c,'M-35 -12L-4 -7L4 -20L10 -17L14 -44M5 3L25 14L24 26L48 34M1 0L42 -15L51 -27M0 0L-15 26L-13 37L-24 42',null,ink,4.2);
        path(c,'M-35 -12L-4 -7L4 -20L10 -17L14 -44M5 3L25 14L24 26L48 34M1 0L42 -15L51 -27M0 0L-15 26L-13 37L-24 42',null,'#eee2a6',1.45);
        c.restore();
        for(const f of e.nodes){
          if(!exposed(f))continue;
          local(c,f.x,f.y);
          path(c,'M-13 -12L-7 -20H7L13 -12V14L4 20H-5L-13 14Z',bronze(c,-20,20),ink,2.4);
          line(c,-9,1,10,1,ink,5);diamond(c,0,-2,7,bright);c.restore();
          ring(c,f.x,f.y,26,t);
        }
      }
    }
  };


  // The optical bench at Rumeli Feneri. Brass hardware survives the
  // transfer. The colour drains out of each separate glass housing.
  const vessels=['guard','silk','hunter','palace','immortal'];
  function vessel(c,e,f,t){
    const j=(e.round?2:0)+f.number,side=f.number%2?1:-1,
      phase=t*.77+j*1.81,sway=sin(phase);
    // Suspended on paired umbilicals, never a standing guard. Five designs
    // carry over from the earlier districts. The sixth case is the Ronin.
    for(const sign of [-1,1]){
      const x=sign*46;
      const hose='M'+x+' -161 C'+sign*53+' '+(-117-8*sway)+' '+sign*23+' -129 '+sign*11+' '+(-171+3*sway);
      path(c,hose,null,ink,5);
      path(c,hose,null,sign===1?'#6389a2':'#6497ab',1.65);
      box(c,x-5,-169,10,13,bronze(c,-169,-156),ink,1.8);
      pin(c,x,-162,2.66);
      line(c,x-3,-161,x+3,-161,cyan,1);
    }
    local(c,0,-75+3*sway,.018*sin(phase*1.4),side*1.075,1.074);
    window.RainFoes?.reserve?.(c,vessels[j],phase);
    c.restore();
  }
  const finalTwins=new WeakMap();
  function prismCase(c,s,e,f,t,k){
    const last=f.number===5,w=last?90:52;
    local(c,f.x,e.G,0,1,.26+.74*ease(k));c.globalAlpha*=sat(k*1.85);
    const h=last?253:224;
    const d='M-'+w+' -20L-'+w+' -'+(h-33)+'L-24 -'+h+'H24L'+w+' -'+(h-33)+'V-20Z';
    path(c,d,grad(c,-w,-h,w,0,'#354d61d6','#112337e6','#316184e9','#14324cfa','#4f8890d9'),ink,4.2);
    c.save();c.clip(outline(d));
    if(!f.broken){
      glow(c,0,-113,146,cyan,.31);
      if(last&&window.Ronin?.draw){
        let copy=finalTwins.get(e);
        if(!copy){
          copy={...tracePose(s.p),x:f.x,y:e.G,action:'idle',duration:0,actionTime:7,
            progress:0,face:1,vx:0,vy:0,ground:true,hook:null,turnAt:-10,hold:false,
            blink:0,air:0,invulnerable:0,railSword:true,drawn:0,heavyShot:false};
          finalTwins.set(e,copy);
        }
        local(c,2,-26+sin(t)*2,0,1.12);
        window.Ronin.draw(c,copy,t*.64);c.restore();
      }else vessel(c,e,f,t);
      for(let i=0;i<9;i++){
        const x=rand(i*2+4)*w*1.75-w*.95,b=(rand(i*3)+t*(.13+.04*rand(i*7)))%1;
        oval(c,x,-24-b*(h-28),1+i%2,2,'#caffff8a');
      }
    }else{
      path(c,'M-65 -157L-22 -124L-42 -115L8 -106L-8 -75L22 -92L57 -60M-21 -123L-12 -177L18 -221M-22 -122L-39 -72L-3 -31M-1 -106L53 -154',
        null,'#e97f77',2.3);
    }
    box(c,-w,-h,2*w,h,grad(c,-w,0,w,0,'#e9ffff42','#1d527121','#3dbfd61c','#52cfda19','#7bf3fc54'));
    for(let j=0;j<5;j++){
      const y=-20-((j/5+t*.29)%1)*(h-25);
      line(c,-w,y,w,y,'#b8fcff26',1.2);
    }
    path(c,'M-102 -92L84 -233L90 -207L-99 -84ZM-102 -79L90 -202L90 -196L-102 -68Z','#dffaff1f',null);
    c.restore();
    path(c,d,null,'#95d1dc',1.24);
    for(const side of [-1,1]){
      local(c,side*w,-20,0,side,1);
      line(c,-7,-3,-7,-h+58,'#caffff9e',1.5);
      path(c,'M-17 -4L-16 -27L-9 -30L-13 -37L-2 -43V-8Z',iron(c,-43,-8),ink,1.55);
      pin(c,-8,-22,2.65);
      box(c,0,46-h,7,h-43,grad(c,0,0,7,0,'#232735','#ce965c','#3d3032'),ink,1.7);
      for(let n=0;n<4;n++){
        box(c,-2,-17-n*48,11,5,'#90785d',ink,1.3);pin(c,2,-14-n*48,1.25);
      }
      c.restore();
    }
    local(c,0,-h,0,w/52,1);
    path(c,'M-58 37L-28 -1L-9 -7L-5 -12H5L9 -7L28 -1L58 37L43 36L21 11H-21L-43 36Z',bronze(c,-12,37),ink,2.3);
    path(c,'M-45 26L-21 3H21L45 26',null,bright,1.15);
    diamond(c,0,3,9,f.broken?red:cyan);
    path(c,'M-40 14L-24 2L-13 1M13 1L24 2L40 14M-6 -7V-13H6V-7',null,paper,1.1);
    for(const side of [-1,1]){
      pin(c,side*22,5,2.4);
      pin(c,side*45,26,2);
    }
    c.restore();
    for(let i=0;i<2;i++){
      const r=w+12-5*i,y=-12-12*i;
      box(c,-r,y,r*2,12,i?bronze(c,y,y+12):iron(c,y,y+12),ink,2.3);
      pin(c,-r+6,y+6);pin(c,r-6,y+6);
    }
    if(last){
      path(c,'M-43 -25L-37 -34H37L43 -25L37 -10H-37Z','#312233','#e1b466',1.5);
      // The needle holes in the torn piece match the cut in the seal.
      path(c,'M-32 -26L-29 -17L-25 -25L-23 -16L-19 -27L-19 -16L-29 -14Z','#d4303c','#ffd069',1.4);
      for(let j=0;j<13;j++)line(c,-10+j*3.2,-28,-10+j*3.2,-18+(j%3),paper,j%3===0?2:1);
    }
    c.restore();
  }
  function fibre(c,x,y,X,Y,j,a,t){
    // Two bright packets travel in opposite directions down the same cord.
    const cx=(x+X)*.5,cy=min(y,Y)-34-21*j;
    ribbon(c,x,y,X,Y,cx,cy,ink,6.8);
    ribbon(c,x,y,X,Y,cx,cy,'#73b6c4',3.7);
    c.save();c.lineWidth=2.2;c.strokeStyle='#effffe';c.setLineDash([8,4]);
    c.lineDashOffset=(j%2?-1:1)*34*t;c.stroke();c.restore();
    for(const b of [1,-1]){
      const k=(t*.63+j*.28)%1,u=b>0?k:1-k;
      const gx=mix(x,X,u),gy=mix(mix(y,cy,u),mix(cy,Y,u),u);
      glow(c,gx,gy,19,a,.76);diamond(c,gx,gy,4.4,a);
    }
  }
  function junction(c,s,e,t,inFront=false){
    const f=e.joint;
    if(!f)return;
    const ready=f.live,tone=ready?bright:cyan;
    const end=e.move==='refraction'?1-ease((t-e.discharge)/.44):1;
    const k=(e.lastAt!=null?ease((t-e.lastAt)/.67):ease((t-e.at)/.43));
    if(inFront){
      if(ready||f.gleam>t-.75){
        ring(c,f.x,f.y,36,t,tone);
        if(ready)glint(c,f.x,f.y,18+4*sin(t*10));
      }
      return;
    }
    c.save();c.globalAlpha*=end;
    const last=e.lastAt!=null,enter=e.move==='focus'||last?k:1;
    c.save();c.globalAlpha*=enter;
    const rx=e.x-e.face*51,ry=e.y-e.stats.height*.53;
    for(let j=0;j<e.spares.length;j++){
      const q=e.spares[j];
      fibre(c,q.x,e.G-(last?250:220),f.x,f.y,j,cyan,t);
      fibre(c,f.x,f.y,rx,ry+(j-(e.lines-1)*.5)*19,j,bright,t);
    }
    c.restore();
    for(const q of e.spares)prismCase(c,s,e,q,t,enter);
    local(c,f.x,f.y,0,enter);
    glow(c,0,0,54,tone,.76);cog(c,0,0,24,t*.51,true);
    diamond(c,0,0,10,tone);
    c.restore();c.restore();
  }


  function lighthouse(c,e,t){
    const y=e.G,d=unit(e.lightTo-e.lightFrom),u=e.progress;
    const near=e.shadow-e.safe*d,far=e.shadow+e.safe*d;
    const hot=e.move==='flash',v=hot?1:u;
    const x=e.lightFrom,X=e.lightTo,beamY=y-121;
    // One Fresnel lens, one fan of light. Split it where the shelter
    // occludes the beam. The cutout uses the exact bounds of contact().
    const show=ease(v),burn=hot?1-ease((u-.28)/.72):0;
    for(const [a,b] of [[x,near],[far,X]]){
      const w=(b-a)*d;
      if(w<.5)continue;
      local(c,a,y,0,d,1);
      const base=(a-x)*d,lo=base/e.spread,hi=(base+w)/e.spread;
      c.globalAlpha*=hot?.94:.46+.52*show;
      box(c,0,-213,w,213,grad(c,0,-213,0,0,'#ffa34400','#ffb24316',hot?'#fda23861':'#f45f2429',hot?'#ffd889a4':'#ff7e334f'));
      // Concentric facets trace the curved ribs in the lighthouse lens.
      // The arcs stay behind the fighters. Never tint the playable shadow.
      const spread=hot?1:.24+.64*show;
      const height=r=>(19+88*r)*spread;
      const H0=height(lo),H1=height(hi);
      const tint=grad(c,0,-121-H1,0,-121+H1,'#ffb14000','#dc65264a',hot?'#fff7c2ba':'#ffcf6939','#fea25847','#ffc26100');
      c.beginPath();c.moveTo(0,-121-H0);c.lineTo(w,-121-H1);
      c.lineTo(w,-121+H1);c.lineTo(0,-121+H0);c.closePath();
      c.fillStyle=tint;c.fill();
      for(let j=-2;j<=2;j++){
        const f=j*.46,q=hot?.024:.035;
        const l=-121+H0*f,r=-121+H1*f;
        c.beginPath();c.moveTo(0,l-q*H0);c.lineTo(w,r-q*H1);
        c.lineTo(w,r+q*H1);c.lineTo(0,l+q*H0);c.closePath();
        c.fillStyle=hot?'#ffe49392':'#ffba5535';c.fill();
        if(hot||j===0)line(c,0,l,w,r,j===0?paper:'#ffdd89b0',j===0?1.2+burn*2.7:1);
      }
      // Tiny amber shutters fan open in travel order. They do not blink
      // on and off when the flash ends, so the refuge stays easy to read.
      const count=max(1,Math.ceil(w/56));
      for(let j=0;j<count;j++){
        const off=w*(j+.5)/count;
        const on=ease(1+(v*e.spread-base-off)/52);
        local(c,off,-6,0,min(1,w/44),.5+.5*on);
        path(c,'M-17 1L-13 -7L-5 -11L11 -9L17 -1L14 2Z',on>.5?'#db7433':'#713641',ink,2.4);
        path(c,'M-13 -5L-5 -10L11 -8L6 -4Z',on>.5?paper:'#ffb455',null);
        if(on>0){
          line(c,-11,-5,8,-5,'#fffbcb',1.4);
          const r=(t*.92+rand(j))%1;
          c.globalAlpha*=on*(1-r);
          oval(c,-5+r*17,-16-r*48,1.1,3,bright);
        }
        c.restore();
      }
      line(c,0,-2,w,-2,hot?paper:'#ff9447',2.3);
      c.restore();
    }
    glow(c,x,beamY,hot?157:48+v*43,'#ff8b32',.5+.35*v);
    if(hot)glint(c,x,beamY,55);
    local(c,near,y,0,d,1);
    const W=e.safe*2;
    box(c,0,-194,W,193,grad(c,0,-194,0,0,'#031b3600','#07133796','#053039d9'));
    path(c,'M-21 -5L-27 -41L-15 -56L-18 -141L-27 -147L-30 -162L-17 -172L12 -172L28 -159L25 -143L13 -138L11 -51L22 -38L26 -4Z',
      grad(c,-25,0,29,0,'#0b1022','#675454','#233443','#0e1325','#472e30'),ink,3);
    chip(c,'foundry',579,668,53,126,-13,-163,24,128,.94);
    chip(c,'implements',172,801,168,38,-21,-40,42,26,.94);
    chip(c,'implements',167,707,178,104,-21,-162,42,20,.84);
    for(let n=0;n<4;n++){
      const v=[-171,-148,-51,-19][n],r=n<2?29:24;
      box(c,-r,v,r*2,10,bronze(c,v,v+10),ink,2);
      pin(c,-r+6,v+5);pin(c,r-6,v+5);
    }
    for(let j=0;j<6;j++)oval(c,-1,-122+j*4.5,23,7,null,j%2?ink:'#917357',3.9);
    cog(c,0,-71,16,0,false);
    roundel(c,'foundry',951,854,43,0,-71,14);
    line(c,-22,-149,-13,-136,paper,2);
    local(c,0,-174);path(c,'M-14 -1Q-10 -17 0 -15Q13 -16 15 0Z',bronze(c,-14,0),ink,2.3);
    c.clip(outline('M-14 -1Q-10 -17 0 -15Q13 -16 15 0Z'));
    chip(c,'implements',212,565,93,48,-14,-14,29,14);c.restore();
    c.restore();
  }
  function refuge(c,e,t){
    const X=e.shadow,Y=e.G;
    oval(c,X,Y-2,e.safe,11,'#01132151',ink,4.5);
    oval(c,X,Y-2,e.safe,11,null,mint,2.2);
    for(const side of [-1,1]){
      local(c,X+side*(e.safe-5),Y-8,-.02,side,1);
      glow(c,0,-17,40,mint,.34);
      path(c,'M-4 3L-30 -7L-5 -13L-9 -7Z',mint,ink,2);
      path(c,'M0 0Q-4 -81 0 -151',null,'#8affde73',1.9);
      c.restore();
    }
    for(let i=0;i<8;i++){
      const v=(i*.23+t*.52)%1;
      oval(c,X+(rand(i)-.5)*e.safe*1.9,Y-6-65*v,1.35,2.35,'#afffe9a5');
    }
  }
  function gateWood(c,x,y,i,u){
    local(c,x,y,0,i,1);
    const offset=52+u*89;
    c.translate(offset,0);
    box(c,-46,-137,93,122,grad(c,-46,0,47,0,'#1e2631e6','#703934fa','#241b2cf9'),ink,3);
    for(let j=0;j<5;j++){
      const dx=-43+j*18;
      box(c,dx,-130,15,107,j%2?'#191d2a80':'#422c368d','#81523c',1.1);
      path(c,'M'+(dx+1)+' -123L'+(dx+9)+' -132L'+(dx+13)+' -122',null,brass,1.2);
    }
    chip(c,'tailor',407,776,109,193,-44,-136,88,120,.95);
    chip(c,'implements',323,305,77,109,-40,-129,80,101,.36);
    for(const h of [-138,-91,-34]){
      box(c,-48,h,96,12,bronze(c,h,h+12),ink,1.8);
      for(let j=0;j<5;j++)pin(c,j*21-43,h+6);
    }
    box(c,-51,-138,8,124,grad(c,-51,0,-43,0,'#633b40','#e7b572','#773839'),ink,2);
    local(c,0,-77);
    oval(c,0,0,29,29,bronze(c,-31,30),ink,2.8);
    roundel(c,'foundry',1343,788,42,0,0,28);
    oval(c,0,0,27,27,null,'#edb067',1.3);
    c.restore();
    c.restore();
  }
  function pier(c,s,e,t){
    const x=e.railX,y=e.G,j=e.catch;
    const elapsed=e.crossAt==null?-1:t-e.crossAt,u=ease((elapsed+.06)/.59);
    const appear=ease((t-e.gateAt)/.45),gone=e.drawAt==null?1:1-ease((t-e.drawAt)/.96);
    const withdraw=e.lastAt==null?1:1-ease((t-e.lastAt)/.91);
    c.save();c.globalAlpha*=appear*gone;
    c.save();c.globalAlpha*=withdraw;
    // A single row. Each traveller passes the stop .23s after the last.
    local(c,x,y-20);
    box(c,-562,-13,1150,23,iron(c,-13,12),ink,2.2);
    for(let n=0;n<6;n++)chip(c,'tailor',118,892,284,25,-561+n*191,-11,191,19,.86);
    line(c,-554,-16,574,-16,'#f6b551',2);
    for(let n=0;n<23;n++)pin(c,-544+n*50,-4,3);
    for(const i of [-1,1]){
      gateWood(c,0,0,i,u);
      local(c,i*168,0,0,i,1);
      box(c,-11,-206,22,213,grad(c,-11,0,11,0,'#39263b','#82523f','#1b2235'),ink,2.4);
      chip(c,'tailor',397,690,28,272,-10,-205,20,207);
      for(let j=0;j<3;j++){
        const b=[-205,-149,-22][j];
        box(c,-19,b,38,18,bronze(c,b,b+18),ink,2.1);
        pin(c,-13,b+9);pin(c,13,b+9);
      }
      path(c,'M-93 -187Q-31 -177 -11 -105V-172Z',bronze(c,-190,-124),ink,2.2);
      c.save();
      c.clip(outline('M-93 -187Q-31 -177 -11 -105V-172Z'));
      chip(c,'implements',1222,559,137,102,-92,-186,80,83,.93);c.restore();
      cog(c,-5,-167,23,i*u*3);
      local(c,-5,-167,i*u*3);roundel(c,'foundry',951,854,41,0,0,19);c.restore();
      c.restore();
    }
    for(let n=0;n<seats;n++){
      const back=max(0,elapsed-.13),offset=.27+.23*n,v=max(0,back-offset);
      const distance=117*back+24*(v-1+Math.exp(-v));
      const X=distance-117*offset;
      if(X>605)continue;
      const z=.91+.2*rand(82+n);
      figure(c,e,X,-17,n,t,z,1,distance);
    }
    path(c,'M-205 -171L-185 -209L-38 -218L-14 -228H14L38 -218L185 -209L205 -171Z',
      grad(c,0,-225,0,-173,'#94735e','#573042','#182434','#29384e'),ink,3.2);
    c.save();c.clip(outline('M-203 -172L-184 -208L-38 -217L-14 -227H14L38 -217L184 -208L203 -172Z'));
    chip(c,'tailor',103,653,322,54,-205,-231,410,59,.95);
    for(let j=0;j<3;j++)chip(c,'foundry',532,631,108,33,-193+128*j,-193,128,20,.9);
    box(c,-168,-204,336,22,'#0c1023a7',ink,1.7);
    c.restore();
    path(c,'M-198 -172L-181 -204L-38 -213L-14 -224H14L38 -213L181 -204L198 -172M-191 -178H191',
      null,brass,2);
    for(let j=0;j<seats;j++){
      const X=(j-8)*19,lit=j<e.people;
      oval(c,X,-193,7,7,lit?mint:'#392633',lit?'#c0fff0':'#cb8e46',1.4);
      if(lit)glow(c,X,-193,22,mint,.46);
    }
    c.restore();
    const X=e.C+239,Y=y-128;
    ribbon(c,x+167,y-51,X,Y,X+11,y-43,'#d09959',4);
    local(c,X,Y);
    box(c,-15,-39,32,166,grad(c,-15,0,15,0,'#3c2c39','#7c4b39','#24293b'),ink,2.6);
    chip(c,'implements',754,166,52,240,-14,-38,30,162,.97);
    for(let i=0;i<4;i++)box(c,-21,43+22*i,42,8,bronze(c,43+22*i,51+22*i),ink,2);
    cog(c,0,0,41,u*2.5,j&&elapsed<0);
    local(c,0,0,u*2.5);roundel(c,'foundry',950,854,43,0,0,34);c.restore();
    local(c,0,0,-u*PI*.69);
    path(c,'M-9 -1V-19Q-10 -30 0 -30Q10 -30 10 -19V-2',null,ink,8);
    path(c,'M-9 -1V-19Q-10 -30 0 -30Q10 -30 10 -19V-2',null,paper,3.5);
    box(c,-17,-12,34,29,bronze(c,-12,19),ink,2);
    chip(c,'implements',753,425,50,45,-16,-11,32,27,.72);
    path(c,'M-2 3Q-10 -6 0 -7Q10 -6 2 3L4 10H-4Z',ink,ink);
    c.restore();c.restore();
    if(e.move==='unlock')ring(c,X,Y,44,t,bright);
    c.restore();
    local(c,x,y);
    for(let j=0;j<2;j++){
      box(c,-192,-21+j*10,384,8,bronze(c,-23+j*10,-13+j*10),ink,1.8);
      chip(c,'foundry',593,744,115,10,-191,-20+j*10,382,6,.75);
      for(let i=0;i<7;i++)pin(c,-164+i*54,-18+j*10,1.9);
    }
    path(c,'M-49 1L-40 -39L-28 -48H-11L-4 -34L6 -34L12 -48H32L43 -36L51 1Z',iron(c,-52,0),ink,3);
    line(c,-37,-18,37,-18,ink,5.4);line(c,-34,-18,34,-18,bright,1.2);
    for(const i of [-1,1])cog(c,28*i,-20,14,-i*u);
    c.restore();c.restore();
  }


  function railBlade(c,e,t){
    const x=e.railX,y=e.G;
    if(e.planted&&e.drawAt==null){
      const v=sat((t-e.planted)/.24);
      local(c,x,y-15-21*(1-ease(v)),.12+.17*sin(PI*v));
      glow(c,0,-44,55,cyan,.31);
      path(c,'M0 -1Q-6 -17 -5 -75L1 -86L4 -75Q2 -26 0 -1Z',
        grad(c,-5,0,4,0,'#102d4c','#3cbed9','#d9ffff','#1b6778'),ink,1.7);
      path(c,'M-4 -71L-4 -38L0 -4',null,'#bcffff',1.2);
      box(c,-5,-127,9,47,'#332139',ink,2);
      for(let j=0;j<6;j++){
        const y=-119+j*6;
        line(c,-5,y,4,y-4,brass,1.55);line(c,-5,y-4,4,y,brass,1.5);
      }
      box(c,-6,-129,12,6,bright,ink,1.5);
      oval(c,0,-81,17,4,bronze(c,-86,-76),ink,1.8);
      diamond(c,0,-81,6,cyan);c.restore();
    }
    if(e.move==='plant'||e.move==='retrieve'){
      const wait=e.move==='plant';
      ring(c,x+(wait?0:14),y-(wait?42:115),32,t,bright);
      local(c,x+(wait?0:14),y-(wait?74:152)+sin(t*6)*4,wait?0:PI);
      path(c,'M-15 -7L0 2L15 -7L0 12Z',bright,ink,2.3);
      line(c,-7,-6,0,-1,paper,2);c.restore();
    }
  }
  paints.sinan={
    back(c,s,e,t){
      if(e.duel)return;
      if(e.gateAt!=null)pier(c,s,e,t);
      if(e.lastGlass&&t-e.discharge<.58){
        c.save();c.globalAlpha*=1-ease((t-e.discharge)/.58);
        prismCase(c,s,e,e.lastGlass,t,1);
        c.restore();
      }
      if(e.move==='focus'||e.move==='flash')lighthouse(c,e,t);
      junction(c,s,e,t);
    },
    front(c,s,e,t){
      if(e.duel)return;
      if(e.move==='focus'||e.move==='flash')refuge(c,e,t);
      if(e.gateAt!=null)railBlade(c,e,t);
      junction(c,s,e,t,true);
      if(e.move==='shadow'){
        impactZone(c,e.target,e.G,102,e.progress,'#f1644a',182);
        beam(c,e.x+e.face*85,e.G-132,e.target,e.G-20,'#ffc74e',2.25,e.progress<.6,t);
      }
    }
  };

})();
