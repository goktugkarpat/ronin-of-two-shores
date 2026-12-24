/* Four wonders of the second shore. A ghost ship that steers herself, a palace
   asleep under moving lanterns, and a cistern that breathes, stares and fills.
   Data sits beside the layouts in levels-c.js as works.scene. */
(() => {
  'use strict';
  const sim=window.RainSim,simulate=sim.update;
  const {abs,min,max,sin,cos,atan2,hypot,floor,PI}=Math,TAU=PI*2;
  const clamp=(x,lo=0,hi=1)=>min(hi,max(lo,x)),mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const hash=n=>{const v=sin(n*127.1+31.7)*43758.5453;return v-floor(v)};
  const kit=()=>sim.kit||{};
  function create(s){
    const d=s.level.works?.scene;
    if(s.index<7||s.index>10||!d)return s.sceneC={none:true};
    const live=c=>s.rides[s.level.crossings.indexOf(c)];
    const q=s.sceneC={fx:[]};
    if(d.ghost){
      const g=q.ghost={...d.ghost,decks:s.rides.filter(b=>b.hull),off:d.ghost.from,at:-1,landed:false,crew:[],props:[]};
      g.home=g.decks.map(b=>[b.startX,b.startY]);
      for(const e of s.enemies){
        const own=s.level.crossings.indexOf(e.surface);
        if(own>=0&&e.surface.hull){e.surface=s.rides[own];g.crew.push(e)}
      }
      for(const r of d.ghost.rig||[]){
        const k=s.level.park.indexOf(r),o=s.park?.[k]||s.props?.[k]||null;
        if(o)g.props.push(o);
      }
      shiftShip(s,g,g.off,0);
    }
    if(d.lanterns){
      const l=q.lanterns={...d.lanterns,state:'calm',seen:0,at:-9,entered:false,paid:false};
      l.lamps=l.lamps.map(([x,y,amp,phase])=>({x,y,amp,phase,angle:0}));
      l.guards=s.enemies.filter(e=>e.doze);
      l.count=l.guards.length;
    }
    if(d.tide)q.tide={...d.tide,boats:d.tide.boats.map(live),y:d.tide.low};
    if(d.medusa)q.medusa={...d.medusa,phase:0,mode:'sleep',beam:0,dir:1,open:0,calm:false,at:-9,hit:-9};
    if(d.flood)q.flood={...d.flood,y:d.flood.from,state:'dry',hold:0,safe:null,at:-9};
    return q;
  }
  const spark=(s,kind,x,y,o={})=>{const f=s.sceneC.fx;f.push({kind,x,y,at:s.time,...o});if(f.length>24)f.shift()};

  /* ---------- 7. The ship nobody steers ---------- */
  function shiftShip(s,g,dx,dy){
    // One rigid body: decks, crew, rigging and whoever stands on her.
    const mx=dx-(g.dx||0),my=dy-(g.dy||0),p=s.p;
    if(!mx&&!my)return;
    g.dx=dx;g.dy=dy;
    g.decks.forEach((b,i)=>{
      const [x,y]=g.home[i];
      if(p.surface===b){p.x+=mx;p.y+=my}
      if(p.safe.surface===b){p.safe.x+=mx;p.safe.y+=my}
      b.x=b.startX=x+dx;b.y=b.startY=y+dy;
    });
    for(const e of g.crew)if(e.hp>0||!e.removed){e.x+=mx;e.y+=my;e.originX+=mx;e.originY+=my}
    for(const o of g.props)for(const k of ['x','x1','x2','cx'])if(typeof o[k]==='number')o[k]+=mx;
    for(const o of g.props)for(const k of ['y','y1','y2','yTop','yBottom','cy'])if(typeof o[k]==='number')o[k]+=my;
  }
  function shipStep(s,g,dt){
    const p=s.p;
    if(g.at<0){
      if(p.x<g.trigger||p.x>g.x1)return;
      g.at=s.time;
      s.emit('ghostship',{x:g.x0,y:300,face:-1});
    }
    if(!g.landed){
      // Her approach is paced by the runner: nobody waits for her, and she is
      // alongside before the end of the pier can be reached.
      const u=clamp((p.x-g.trigger)/(g.moor-g.trigger));
      g.near=Math.max(g.near||0,u);
      const goal=g.from*(1-g.near)**1.6;
      g.off=g.near>=1&&p.x>g.moor+400?0:g.off+(goal-g.off)*Math.min(1,dt*7);
      if(g.near>=1&&g.off<3){
        g.landed=true;g.off=0;g.landedAt=s.time;
        spark(s,'moor',g.x0+60,470);
        s.emit('moored',{x:g.x0+90,y:440,face:-1});
      }
    }
    const age=g.landed?s.time-g.landedAt:0;
    shiftShip(s,g,g.off,4.5*sin(age*.92)*clamp(age/3));
  }

  /* ---------- 8. Silence ---------- */
  function shaded(s,l,x,y){
    // A roof between the lantern and the head casts a true shadow.
    for(const b of s.rides){
      if(b.goneUntil||b.y<=l.y+10||b.y>=y-6)continue;
      const u=(b.y-l.y)/(y-l.y),at=l.x+(x-l.x)*u;
      if(at>b.x-6&&at<b.x+b.w+6)return true;
    }
    return false;
  }
  function rouse(s,e){
    if(!e.doze)return;
    e.doze=false;e.cooldown=max(e.cooldown||0,.35+.1*hash(e.originX));e.wokenAt=s.time;
    spark(s,'rouse',e.x,e.y-e.stats.height-18);
  }
  function lanternStep(s,l,dt){
    const p=s.p,inside=p.x>l.x0&&p.x<l.x1+60;
    for(const a of l.lamps)a.angle=a.amp*sin(s.time*.78+a.phase);
    for(const e of l.guards){
      if(!e.doze)continue;
      if(e.hp<e.maxHp&&e.hp>0){
        // An unseen blade needs only one stroke.
        const dir=e.x<p.x?-1:1;
        sim.wound(s,e,e.hp,dir,150,'blade');
        e.doze=false;l.taken=(l.taken||0)+1;
        s.emit('hush',{x:e.x,y:e.y-90,face:dir});
        continue;
      }
      // Running or a hard landing right beside a sleeper wakes only him.
      const near=abs(e.x-p.x)<74&&abs(e.y-p.y)<40;
      if(near&&p.ground&&abs(p.vx)>330&&!l.calmed)e.ear=(e.ear||0)+dt;else e.ear=max(0,(e.ear||0)-dt*.5);
      if(e.ear>.42)rouse(s,e);
    }
    if(!inside||p.hp<=0){l.seen=max(0,l.seen-dt);
      if(l.entered&&!l.paid&&p.x>=l.x1+60){
        l.paid=true;
        if(l.state==='calm'){
          s.emit('silent',{x:p.x,y:p.y-120,face:1});
          kit().take?.(s,2,s.level.id+'-way-silent',p.x,p.y-90);
        }
      }
      return;
    }
    l.entered=true;
    let lit=null;
    for(const a of l.lamps){
      const dx=p.x-a.x,dy=p.y-70-a.y;
      if(dy>0&&abs(atan2(dx,dy)-a.angle)<.155&&!shaded(s,a,p.x,p.y-84))lit=a;
    }
    l.lit=lit;
    l.seen=clamp(l.seen+(lit?dt/.42:-dt/.7));
    if(l.state==='calm'&&l.seen>=1){
      l.state='alarm';l.at=s.time;
      for(const e of l.guards)rouse(s,e);
      s.emit('alarm',{x:lit.x,y:lit.y,face:1});
    }
  }

  /* ---------- 10. Water, eyes, water again ---------- */
  function tideStep(s,w){
    const u=.5-.5*cos(s.time*TAU/w.period);
    // Linger a little at both ends so a leap can be read.
    const v=u+.09*sin(2*TAU*s.time/w.period)*-1;
    w.y=mix(w.low,w.high,clamp(v));w.v=v;
    for(const b of w.boats)b.startY=w.y-26;
    if(s.p.x>w.x0-300&&s.p.x<w.x1+300){
      const side=u>.5;
      if(w.side!=null&&side!==w.side)s.emit('tide',{x:s.p.x,y:w.y,face:side?1:-1});
      w.side=side;
    }
  }
  const cycle={sleep:2.5,wake:1.15,gaze:3.1,shut:.7};
  function gazeStep(s,m,dt){
    const p=s.p,inside=p.x>m.x0-260&&p.x<m.x1+260&&p.y>40;
    m.near=inside;
    if(m.calm){m.open=max(0,m.open-dt*1.6);return}
    if(!inside&&m.mode==='sleep'){m.phase=min(m.phase,cycle.sleep*.5);m.open=max(0,m.open-dt);return}
    m.phase+=dt;
    if(m.phase>=cycle[m.mode]){
      m.phase=0;
      m.mode={sleep:'wake',wake:'gaze',gaze:'shut',shut:'sleep'}[m.mode];
      if(m.mode==='wake'){m.dir=p.x<m.x?1:-1;s.emit('gazewake',{x:m.x,y:m.y,face:1})}
      if(m.mode==='gaze'){m.struck=false;s.emit('gaze',{x:m.x,y:m.y,face:m.dir})}
    }
    m.open=clamp(m.open+(m.mode==='wake'||m.mode==='gaze'?dt*1.5:-dt*2.2));
    if(m.mode!=='gaze')return;
    const u=ease(m.phase/cycle.gaze);
    m.beam=m.dir>0?mix(m.x0,m.x1,u):mix(m.x1,m.x0,u);
    const hidden=m.shade.some(([x,w])=>abs(p.x-x)<w/2);
    m.hidden=hidden;
    if(m.struck||hidden||abs(p.x-m.beam)>92||p.y<170||p.hp<=0)return;
    if(p.action==='parry'){
      // Her own stare, sent back along a clean blade.
      m.calm=true;m.at=s.time;m.struck=true;
      p.counterAt=s.time;p.energy=p.maxEnergy;p.dashCd=0;
      spark(s,'glare',p.x,p.y-90,{tx:m.x,ty:m.y});
      s.emit('gazebreak',{x:m.x,y:m.y,face:p.face});
      kit().take?.(s,2,s.level.id+'-way-medusa',p.x,p.y-120);
      for(const e of s.enemies)if(!e.boss&&e.hp>0&&e.x>m.x0&&e.x<m.x1)
        Object.assign(e,{action:'stunned',duration:2.2,actionTime:0,progress:0,vx:0,hitAt:s.time,hitSource:'glass',hitPower:90,hitDir:1,push:0});
      return;
    }
    if(p.invulnerable>0||p.action==='dash')return;
    m.struck=true;m.hit=s.time;
    kit().hurt?.(s,m.dir);
  }
  function floodStep(s,f,dt){
    const p=s.p,inside=p.x>f.x0&&p.x<f.x1;
    if(f.state==='dry'){
      if(!inside||p.x<f.trigger||p.y<260)return;
      f.state='rise';f.at=s.time;
      s.emit('flood',{x:p.x,y:f.y,face:1});
    }
    if(f.state==='full'){f.y=max(f.to,f.y-26*dt);return}
    if(p.ground&&p.surface&&p.y<f.y-40)f.safe={b:p.surface,x:p.x,y:p.y};
    if(!inside&&p.x>=f.x1||p.y<f.to-60){
      f.state='full';
      s.emit('floodtop',{x:p.x,y:f.y,face:1});
      return;
    }
    f.hold=max(0,f.hold-dt);
    if(!f.hold){
      // It gains on a quick climber and gives a slow one a breath.
      const lead=f.y-p.y;
      f.y=max(f.to,f.y-f.speed*dt*(lead>620?2.4:lead>430?1.5:lead<150?.62:1));
    }
    if(p.y-46>f.y&&p.hp>0&&inside){
      // Swept off, spat out on the last dry stone. The water draws breath.
      const b=f.safe?.b||s.level.platforms.find(b=>!b.thin&&b.x<=p.x&&b.x+b.w>=p.x);
      const x=clamp(f.safe?.x??p.x,b.x+30,b.x+b.w-30);
      spark(s,'swept',p.x,f.y);
      Object.assign(p,{x,y:b.y,surface:b,vx:0,vy:0,ground:true,airJump:true,airDash:true,extraDashUsed:false,
        wall:0,hook:null,drift:0,roll:1,canopy:false,invulnerable:1.2,dashCd:0,grip:0});
      if(p.park)p.park.hang=false;
      p.energy=max(0,p.energy-20);
      p.safe={x,y:b.y,surface:b};
      sim.action(p,'idle');
      f.y=max(f.y,b.y+230);f.hold=.9;f.sweeps=(f.sweeps||0)+1;
      s.emit('swept',{x,y:b.y,face:1});
      s.emit('rescue',{x,y:b.y,face:p.face});
    }
  }
  sim.update=function(s,input,dt){
    if(s.done||dt<=0||s.index<7||s.index>10)return simulate(s,input,dt);
    const q=s.sceneC||create(s);
    if(q.none)return simulate(s,input,dt);
    if(q.fx.length&&s.time-q.fx[0].at>2)q.fx.shift();
    if(q.ghost)shipStep(s,q.ghost,dt);
    if(q.tide)tideStep(s,q.tide);
    simulate(s,input,dt);
    if(q.lanterns)lanternStep(s,q.lanterns,dt);
    if(q.medusa)gazeStep(s,q.medusa,dt);
    if(q.flood)floodStep(s,q.flood,dt);
  };
  window.RainScenesC={create,cycle};
  if(typeof document==='undefined')return;

  /* ================= Drawing ================= */
  const ink='#0a0f1e',gold='#e5a854',bone='#ffe9bd',aqua='#7ff6ea',ruby='#c92f3c';
  const still=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const src=document.currentScript.src,art=new Map(),sheets=new Map();
  function picture(name){
    let a=art.get(name);
    if(!a){a=new Image();a.onload=()=>a.ok=true;a.onerror=()=>a.ok=false;a.src=window.RainTextures?.[name]||new URL('art/'+name,src).href;art.set(name,a)}
    return a.ok?a:null;
  }
  function bake(key,w,h,paint,k=1.5){
    let a=sheets.get(key);
    if(!a){
      a=document.createElement('canvas');a.width=Math.ceil(w*k);a.height=Math.ceil(h*k);
      const c=a.getContext('2d',window.RainPaintOptions);c.scale(k,k);c.lineCap=c.lineJoin='round';paint(c);sheets.set(key,a);
    }
    return a;
  }
  // Baked pieces wait for their paint, then settle into the street's light.
  const settled=(...names)=>{names.forEach(picture);return names.every(n=>art.get(n).ok!==undefined)};
  function grain(c,name,scale,turn=0,dx=0,dy=0){
    const a=picture(name);if(!a)return null;
    const q=c.createPattern(a,'repeat');q.setTransform(new DOMMatrix().translate(dx,dy).rotate(turn).scale(scale));return q;
  }
  const dress=(a,i,o)=>{if(!a.dressed){a.dressed=true;window.RainUnity?.tone?.(a,i,o)}return a};
  function tone(c,x0,y0,x1,y1,...stops){
    const g=c.createLinearGradient(x0,y0,x1,y1);
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
  }
  function poly(c,fill,edge,w,...p){
    c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke()}
  }
  const seg=(c,col,w,...p)=>poly(c,null,col,w,...p);
  function glow(c,x,y,r,rgb,a=1){
    const img=bake('glow'+rgb,128,128,g=>{
      const q=g.createRadialGradient(64,64,0,64,64,64);
      q.addColorStop(0,`rgba(${rgb},.95)`);q.addColorStop(.22,`rgba(${rgb},.42)`);q.addColorStop(.55,`rgba(${rgb},.12)`);q.addColorStop(1,`rgba(${rgb},0)`);
      g.fillStyle=q;g.fillRect(0,0,128,128);
    },1);
    const old=c.globalAlpha,mode=c.globalCompositeOperation;
    c.globalAlpha=old*a;c.globalCompositeOperation='lighter';c.drawImage(img,x-r,y-r,r*2,r*2);
    c.globalAlpha=old;c.globalCompositeOperation=mode;
  }
  const mist=()=>bake('mist',900,260,c=>{
    for(let i=0;i<64;i++){
      const x=80+740*hash(i),y=80+100*hash(i+90),r=40+90*hash(i+7),g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba(178,212,226,.13)');g.addColorStop(1,'rgba(178,212,226,0)');
      c.fillStyle=g;c.beginPath();c.ellipse(x,y,min(r,min(x,900-x)),min(r*.62,min(y,260-y)),0,0,TAU);c.fill();
    }
  },.6);
  function fogBank(c,cam,t,y,h,alpha,speed,scale){
    const w=900*scale,off=((t*speed+cam*.12)%w+w)%w;
    c.globalAlpha=alpha;
    for(let x=cam-off-w;x<cam+1280+w;x+=w*.72)c.drawImage(mist(),x,y+10*sin(t*.4+x*.002),w,h);
    c.globalAlpha=1;
  }

  /* ---- The houses that wall-jump shafts are cut into ---- */
  const houseArt=(i,w,h)=>bake('house'+i+'.'+w+'.'+h,w,h,c=>{
    c.fillStyle='#171722';c.fillRect(0,0,w,h);
    const brick=grain(c,i===8?'z-tas.webp':'z-tugla.webp',.36);
    if(brick){c.fillStyle=brick;c.globalAlpha=.9;c.fillRect(0,0,w,h);c.globalAlpha=1}
    c.globalCompositeOperation='multiply';c.fillStyle=tone(c,0,0,0,h,'#6d6a86','#4a4a66','#363a56');c.fillRect(0,0,w,h);c.globalCompositeOperation='source-over';
    // Bays of windows, half of them awake; ducts and risers between.
    const n=Math.max(1,Math.floor(w/112)),step=w/n;
    for(let y=54;y<h-120;y+=168)for(let k=0;k<n;k++){
      const x=step*(k+.5),q=hash(k*7+y+i),W=44,H=86;
      c.fillStyle='#07090f';c.fillRect(x-W/2-6,y-6,W+12,H+12);
      const lit=q>.42;
      c.fillStyle=lit?tone(c,0,y,0,y+H,q>.8?'#6be6dd':'#ffcf83',q>.8?'#1d5b70':'#a5532f'):tone(c,0,y,0,y+H,'#1c2a40','#0c1220');c.fillRect(x-W/2,y,W,H);
      if(lit){c.fillStyle='rgba(8,8,18,.8)';c.beginPath();c.arc(x+8-16*q,y+44,8,0,TAU);c.fill();c.fillRect(x-2-16*q,y+52,21,40)}
      c.fillStyle='#10131d';c.fillRect(x-1.5,y,3,H);c.fillRect(x-W/2,y+30,W,3);
      c.fillStyle='#8d7c6c';c.fillRect(x-W/2-9,y+H+6,W+18,6);c.fillStyle='#0a0c14';c.fillRect(x-W/2-9,y+H+12,W+18,4);
      if(q>.55&&q<.78){c.fillStyle='#33414e';c.fillRect(x-19,y+H-22,38,26);c.strokeStyle='#0a0e16';c.lineWidth=2;c.strokeRect(x-19,y+H-22,38,26);c.beginPath();c.arc(x-5,y+H-9,8,0,TAU);c.stroke()}
    }
    for(const x of [14,w-14]){seg(c,'#070a12',11,x,0,x,h);seg(c,'#54463e',7,x,0,x,h);seg(c,'#b98a5c',1.4,x-2,0,x-2,h);for(let y=40;y<h;y+=120)seg(c,'#0d1019',13,x,y,x,y+8)}
    c.fillStyle='#0c0f19';c.fillRect(0,0,w,12);c.fillStyle='#8b7d74';c.fillRect(0,0,w,4);
    c.fillStyle=tone(c,0,0,w,0,'rgba(4,5,14,.55)','rgba(4,5,14,0)','rgba(4,5,14,0)','rgba(4,5,14,.55)');c.fillRect(0,0,w,h);
  },1);
  function houses(c,s,data,cam,t){
    for(const [x,y,w,h,sign] of data.houses){
      if(x>cam+1500||x+w<cam-220||!settled('z-tugla.webp','z-tas.webp'))continue;
      c.drawImage(dress(houseArt(s.index,w,h),s.index,{power:.7,rim:.4}),x,y,w,h);
      if(sign){const a=.82+.18*(sin(t*13+x)>-.92);c.save();c.globalAlpha=a;glow(c,x+w/2,y+150,130,s.index===8?'255,120,70':'70,240,226',.5);c.restore()}
    }
  }

  /* ---- 7: the galleon ---- */
  // One long painting. Its three rails are the three walking lines.
  const HX=12161,HY=63,HK=1.437,HW=2476*HK,HH=606*HK;
  const sparks=[[525,184,0],[1042,184,0],[1360,213,0],[663,291,0],[907,291,0],[185,215,1],[307,222,1],[532,229,1],[690,229,1],[957,231,1],[1183,229,1],[770,276,1],[797,276,1],[460,300,1],[1110,300,1]];
  const spar=(c,x0,y0,x1,y1,w0,w1)=>{
    const a=atan2(y1-y0,x1-x0),nx=-sin(a),ny=cos(a);
    const p=[x0+nx*w0,y0+ny*w0,x1+nx*w1,y1+ny*w1,x1-nx*w1,y1-ny*w1,x0-nx*w0,y0-ny*w0];
    poly(c,'#2c2431',ink,4,...p);
    seg(c,'#7a4d36',max(1.5,w0*.55),x0-nx*w0*.3,y0-ny*w0*.3,x1-nx*w1*.3,y1-ny*w1*.3);
    seg(c,'#d29a62',1.4,x0-nx*w0*.72,y0-ny*w0*.72,x1-nx*w1*.72,y1-ny*w1*.72);
    const n=Math.round(hypot(x1-x0,y1-y0)/74);
    for(let i=1;i<n;i++){const u=i/n,x=mix(x0,x1,u),y=mix(y0,y1,u),w=mix(w0,w1,u)+2;
      seg(c,ink,8,x+nx*w,y+ny*w,x-nx*w,y-ny*w);seg(c,'#b87a45',4.6,x+nx*w,y+ny*w,x-nx*w,y-ny*w);seg(c,'#ffd999',1.2,x+nx*w-1.5,y+ny*w-1.5,x-nx*w-1.5,y-ny*w-1.5)}
  };
  function sailArt(w,h,seed){
    return bake('sail'+w+'x'+h,w,h,c=>{
      const s=new Path2D(`M6 4Q${w/2} 16 ${w-6} 4Q${w-22} ${h*.5} ${w-2} ${h-14}L${w*.86} ${h-26}L${w*.8} ${h-4}L${w*.62} ${h-22}L${w*.5} ${h-8}L${w*.33} ${h-30}L${w*.2} ${h-6}L2 ${h-20}Q22 ${h*.5} 6 4Z`);
      c.fillStyle=tone(c,0,0,0,h,'rgba(212,244,240,.62)','rgba(124,190,204,.46)','rgba(72,132,158,.24)','rgba(60,110,140,.10)');c.fill(s);
      c.save();c.clip(s);
      for(let i=1;i<8;i++){c.globalAlpha=.5;seg(c,'#dffcf6',1.1,w*i/8,0,w*i/8+6*sin(i+seed),h);c.globalAlpha=.3;seg(c,'#13243c',2,w*i/8+3,0,w*i/8+3+6*sin(i+seed),h)}
      // The old tulip of the fleet, almost washed away.
      c.globalAlpha=.42;c.fillStyle='#c33a48';c.translate(w/2,h*.46);const k=min(w,h)/170;c.scale(k,k);
      c.fill(new Path2D('M0 56C-46 44 -52 0 -40 -44C-26 -32 -18 -22 -15 -10C-12 -34 -6 -50 0 -62C6 -50 12 -34 15 -10C18 -22 26 -32 40 -44C52 0 46 44 0 56Z'));
      c.restore();
      for(let i=0;i<5;i++){const x=w*(.14+.72*hash(i+seed)),y=h*(.2+.55*hash(i*3+seed)),r=5+13*hash(i*5+seed);
        c.globalCompositeOperation='destination-out';c.beginPath();for(let q=0;q<8;q++){const a=q/8*TAU,z=r*(.5+hash(i*9+q));c.lineTo(x+cos(a)*z,y+sin(a)*z*1.5)}c.fill();c.globalCompositeOperation='source-over'}
      c.globalAlpha=.8;c.strokeStyle='#eafff8';c.lineWidth=1.4;c.stroke(s);
    },1.2);
  }
  function sail(c,x,y,w,h,t,seed){
    const img=sailArt(w,h,seed),n=14,k=img.width/w;
    c.save();c.globalAlpha=.86;
    for(let i=0;i<n;i++){
      const u=i/n,b=still?0:(7*sin(t*1.7+u*4.2+seed)+4*sin(t*2.9+u*9+seed));
      c.drawImage(img,u*img.width,0,img.width/n+1,img.height,x+w*u,y,w/n+1,h+b*2.2);
    }
    c.restore();
  }
  function lamp(c,x,y,t,rgb='120,255,232',core='#d9fff8',seed=0){
    const sway=still?0:3*sin(t*1.6+seed);
    seg(c,ink,2.4,x,y-18,x+sway,y);
    poly(c,'#6b4028',ink,2,x+sway-8,y,x+sway+8,y,x+sway+6,y-6,x+sway-6,y-6);
    poly(c,core,ink,2,x+sway-7,y+1,x+sway+7,y+1,x+sway+5,y+18,x+sway-5,y+18);
    poly(c,'#a86a39',ink,1.6,x+sway-6,y+18,x+sway+6,y+18,x+sway,y+25);
    glow(c,x+sway,y+9,54+5*sin(t*5.3+seed),rgb,.62);
  }
  function ghostBack(c,s,cam,t){
    const g=s.sceneC?.ghost;
    if(!g||cam>HX+HW+900)return;
    const seen=g.at<0?0:clamp((s.time-g.at)/2.6),far=clamp((s.p.x-9300)/1500)*(1-seen);
    // Long before she lands, a shape keeps pace with the runner in the fog.
    if(far>.01&&s.p.x<g.x1){
      const x=cam+640+520*sin(s.p.x*.0011),y=330;
      c.save();c.globalAlpha=far*.26;c.translate(x,y);c.scale(.17,.17);
      const hull=picture('ghost-hull.webp');if(hull)c.drawImage(hull,-HW/2,0,HW,HH);
      for(const [mx,my,top] of g.masts){const u=mx-HX-HW/2;seg(c,'#1d2a3e',26,u,my-HY,u,top-HY);seg(c,'#1d2a3e',18,u-210,top-HY+170,u+210,top-HY+170);seg(c,'#1d2a3e',18,u-280,top-HY+400,u+280,top-HY+400)}
      c.restore();
    }
    const own=picture('ghost-hull.webp');
    if(!seen||!own)return;
    const x0=HX+g.off,dy=g.dy||0;
    if(x0>cam+1500)return;
    c.save();c.translate(g.off,dy);c.globalAlpha=ease(seen);
    // Standing rigging behind the timber.
    for(const [mx,my,top] of g.masts){
      for(const d of [-1,1]){
        for(let k=0;k<4;k++)seg(c,'#141b2c',2.4,mx+d*(118+k*24),my,mx+d*6,top+110);
        for(let y=my-24;y>top+170;y-=30){const u=(my-y)/(my-top-110),a=mix(118,6,u),b=mix(190,6,u);seg(c,'#26304a',1.5,mx+d*a,y,mx+d*b,y)}
      }
    }
    const [m0,m1,m2]=g.masts;
    seg(c,'#1a2236',2.6,m0[0],m0[2]+40,m1[0],m1[2]+30);seg(c,'#1a2236',2.6,m1[0],m1[2]+30,m2[0],m2[2]+30,16130,170);seg(c,'#1a2236',2.6,m2[0],m2[2]+160,15860,220);
    for(const [w,h,x,y,k] of [[230,170,12515,-66,1],[540,200,13490,140,2],[384,186,13568,-70,3],[270,168,13625,-270,4],[440,190,14340,248,5],[326,178,14397,40,6],[210,166,14455,-160,7]])
      if(x+g.off<cam+1330&&x+w+g.off>cam-50)sail(c,x,y,w,h,t,k);
    for(const [mx,my,top] of g.masts){spar(c,mx,my+6,mx,top,15,6);
      // A long pennant that has no wind and flies anyway.
      const n=still?0:t;c.beginPath();c.moveTo(mx,top-2);
      for(let i=0;i<=12;i++)c.lineTo(mx-i*15,top+4+i*1.4+8*sin(n*3.1-i*.62)*i/12);
      for(let i=12;i>=0;i--)c.lineTo(mx-i*15,top+26-i*.6+8*sin(n*3.1-i*.62)*i/12);
      c.closePath();c.fillStyle='#a8263a';c.fill();c.strokeStyle=ink;c.lineWidth=2;c.stroke();
    }
    spar(c,15440,300,16150,172,13,5);
    c.drawImage(own,HX,HY,HW,HH);
    // Lamps and live seams: a slow pulse travels from stern to bow.
    for(const [sx,sy,cold] of sparks){
      const x=HX+sx*1.5475*HK,y=HY+sy*1.5475*HK;
      if(x+g.off>cam-90&&x+g.off<cam+1370)glow(c,x,y,cold?64:78,cold?'70,240,226':'255,180,92',.24+.30*(.5+.5*sin(t*1.8-x*.004)));
    }
    c.restore();
  }
  function yardArt(c,b,t){
    const y=b.y,x=b.x,w=b.w;
    spar(c,x-14,y+9,x+w+14,y+9,8,8);
    seg(c,'#ffdd9d',1.6,x-8,y+1.5,x+w+8,y+1.5);
    const n=Math.max(2,Math.round(w/92));
    // Furled canvas under the walkway, tied in soft bundles.
    c.fillStyle='#5f8fa0';c.beginPath();c.moveTo(x+6,y+16);
    for(let i=0;i<n;i++){const a=x+6+(w-12)*i/n,z=(w-12)/n;c.quadraticCurveTo(a+z/2,y+36+3*sin(t*1.4+i),a+z,y+16)}
    c.closePath();c.fill();c.strokeStyle=ink;c.lineWidth=2;c.stroke();
    for(let i=1;i<n;i++){const a=x+6+(w-12)*i/n;seg(c,'#d5a469',2.4,a,y+8,a+2,y+25)}
    for(const u of [.06,.94])lamp(c,x+w*u,y+36,t,'120,255,232','#d9fff8',x+u*9);
  }
  function ghostDecks(c,s,cam,t){
    const g=s.sceneC?.ghost;
    if(!g||g.at<0)return;
    const a=clamp((s.time-g.at)/2.6);
    c.save();c.globalAlpha=ease(a);
    for(const b of g.decks)if(b.x<cam+1330&&b.x+b.w>cam-60){
      if(b.kind==='yard')yardArt(c,b,t);
      if(b.kind==='hull'){
        // Wet boards catch the lanterns along the walking line.
        c.fillStyle='#1a1219';c.fillRect(b.x,b.y,b.w,8);c.fillStyle='#6d4836';c.fillRect(b.x,b.y,b.w,4.6);c.fillStyle='#e0a868';c.fillRect(b.x,b.y,b.w,1.5);
        for(let x=b.x+90;x<b.x+b.w-40;x+=330){
          seg(c,ink,7,x,b.y+2,x,b.y-86);seg(c,'#6f4a35',4,x,b.y+2,x,b.y-86);seg(c,'#d99c5c',1.2,x-1.4,b.y,x-1.4,b.y-84);
          seg(c,'#6f4a35',4,x,b.y-84,x+22,b.y-88);lamp(c,x+22,b.y-68,t,'120,255,232','#d9fff8',x);
        }
      }
    }
    c.restore();
  }
  function ghostFront(c,s,cam,t){
    const g=s.sceneC?.ghost,x=s.p.x;
    if(!g)return;
    const hold=g.at<0?0:1-clamp((s.time-g.at-5)/6);
    const amount=clamp((x-8600)/2200)*(1-clamp((x-15800)/1400));
    if(amount<=0)return;
    fogBank(c,cam,t,470,300,amount*(.62+.38*hold),21,1.25);
    if(hold>0)fogBank(c,cam,t*1.6,40,560,amount*hold*.85,-34,1.7);
    fogBank(c,cam*1.5,t,560,240,amount*.75,46,1.05);
    const age=g.landed?s.time-g.landedAt:9;
    if(age<1.1)for(let i=0;i<18;i++){
      const u=age/1.1,a=-PI*(.12+.76*hash(i)),v=190+230*hash(i+5);
      c.globalAlpha=(1-u)*.9;c.fillStyle=i%3?'#bfeef0':'#fff6d8';
      c.beginPath();c.arc(g.x0+90+cos(a)*v*u,470+sin(a)*v*u+320*u*u,2+4*hash(i+2),0,TAU);c.fill();
    }
    c.globalAlpha=1;
  }

  /* ---- 8: plane trees, sleepers and lanterns ---- */
  const leafInk=['#f0a13c','#d9632b','#b3352c','#e9c35a','#8d2a30'];
  const leafArt=i=>bake('leaf'+i,60,60,c=>{
    c.translate(30,34);c.rotate(-.2+i*.17);
    const leaf=new Path2D('M0 22L-3 6Q-14 14 -20 8L-17 2L-27 -4L-17 -8L-19 -18L-8 -13L0 -28L8 -13L19 -18L17 -8L27 -4L17 2L20 8Q14 14 3 6Z');
    c.fillStyle=leafInk[i%5];c.fill(leaf);c.strokeStyle='#2a121c';c.lineWidth=2;c.stroke(leaf);
    c.strokeStyle='#ffe2a2';c.globalAlpha=.55;c.lineWidth=1.2;c.stroke(new Path2D('M0 18V-20M0 -2L-18 -6M0 -2L18 -6M0 4L-13 8M0 4L13 8'));
  },1.6);
  const clump=(seed,w,h)=>bake('clump'+seed+w,w,h,c=>{
    // Shadowed leaves first, then the ones the lanterns reach.
    const n=Math.round(w*h/230);
    for(let i=0;i<n;i++){
      const v=i/n,a=hash(i*3+seed)*TAU,r=Math.sqrt(hash(i*7+seed)),x=w/2+cos(a)*r*(w/2-18),y=h/2+sin(a)*r*(h/2-16)-(v-.5)*h*.14,k=.26+.30*hash(i+seed);
      if(y<14||y>h-14)continue;
      c.save();c.translate(x,y);c.rotate(hash(i*11+seed)*TAU);c.scale(k*(.7+.3*hash(i)),k);c.drawImage(leafArt(Math.floor(hash(i*5+seed)*5)),-30,-30,60,60);c.restore();
      if(i===Math.floor(n*.5)||i===Math.floor(n*.78)){
        c.globalCompositeOperation='source-atop';c.fillStyle=i<n*.6?'rgba(38,10,34,.66)':'rgba(70,18,40,.34)';c.fillRect(0,0,w,h);c.globalCompositeOperation='source-over';
      }
    }
    c.globalCompositeOperation='source-atop';
    c.fillStyle=tone(c,0,0,0,h,'rgba(255,214,140,.16)','rgba(40,10,40,0)','rgba(26,8,40,.55)');c.fillRect(0,0,w,h);
  },1.3);
  // The boughs are cut from the painted trunk itself, so wood is one wood.
  const plane=()=>picture('plane-tree.webp');
  // Bark is laid along the limb: plates, moss, then the light of the lanterns.
  function bark(c,w,h,along){
    const wood=grain(c,'z-tahta.webp',.34,along?0:90);
    c.fillStyle='#4d423d';c.fillRect(0,0,w,h);
    if(wood){c.fillStyle=wood;c.globalAlpha=.8;c.fillRect(0,0,w,h);c.globalAlpha=1}
    for(let i=0;i<w*h/520;i++){
      const x=w*hash(i*3),y=h*hash(i*5+1),r=3+12*hash(i*7+2);
      c.globalAlpha=.10+.20*hash(i);c.fillStyle=['#c3b48c','#8f8c66','#2a2226','#5d6b48','#a5916c','#1d181f'][i%6];
      c.beginPath();for(let k=0;k<9;k++){const a=k/9*TAU,q=r*(.5+.8*hash(i*9+k));c.lineTo(x+cos(a)*q*(along?1.9:.6),y+sin(a)*q*(along?.5:1.9))}c.fill();
    }
    c.globalAlpha=1;
  }
  // A municipal cable wound round the wood, its lamps still answering.
  function wound(c,pts,seed){
    for(const [col,w] of [['rgba(6,9,18,.9)',5],['#33424f',2.6],['rgba(150,220,220,.35)',.8]]){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=col;c.lineWidth=w;c.stroke()}
    pts.forEach(([x,y],i)=>{if((i+seed)%4)return;c.fillStyle=(i+seed)%12?'#ffc46b':'#6ff5ea';c.beginPath();c.arc(x,y+3,2.3,0,TAU);c.fill()});
  }
  const trunkArt=(x,h,w)=>bake('trunk'+x,w*2.8,h+10,c=>{
    const m=w*1.4,at=y=>w*(.25+.20*(y/h))*(1+.05*sin(y*.021+x)+.03*sin(y*.057));
    const flare=y=>w*.85*Math.max(0,(y-h+150)/150)**2.4;
    c.beginPath();
    for(let y=0;y<=h;y+=10)c.lineTo(m-at(y)-flare(y),y);
    c.quadraticCurveTo(m-w*.5,h-22,m-w*.1,h+6);c.quadraticCurveTo(m+w*.5,h-20,m+at(h)+flare(h),h);
    for(let y=h;y>=0;y-=10)c.lineTo(m+at(y)+flare(y)*.95+4*sin(y*.03),y);
    c.closePath();c.save();c.clip();bark(c,w*2.8,h+10,false);
    c.fillStyle=tone(c,m-w*.5,0,m+w*.55,0,'rgba(255,186,104,.42)','rgba(255,196,120,.10)','rgba(18,10,30,.36)','rgba(8,6,20,.86)');c.fillRect(0,0,w*2.8,h+10);
    // Folds that run into the roots, and the old hollow.
    for(let i=0;i<7;i++){const u=(i-3)/3.4;c.globalAlpha=.5;c.strokeStyle='#130d18';c.lineWidth=2+2*hash(i);c.beginPath();c.moveTo(m+u*w*.24,h*.3+80*hash(i));c.quadraticCurveTo(m+u*w*.36,h-120,m+u*w*1.05,h);c.stroke()}
    c.globalAlpha=1;const hy=h-262;
    c.fillStyle='#0b0711';c.beginPath();c.ellipse(m-4,hy,13,27,.08,0,TAU);c.fill();
    c.strokeStyle='rgba(212,176,122,.5)';c.lineWidth=3;c.beginPath();c.ellipse(m-3,hy,16,31,.08,-2.4,1.2);c.stroke();
    c.restore();
    const p=[];for(let i=0;i<=74;i++){const u=i/74,y=30+u*(h-90),s=sin(u*PI*7);p.push([m+s*(at(y)+3),y+16*Math.cos(u*PI*7)])}
    // Only the turns in front of the trunk are visible.
    let run=[];p.forEach(([x,y],i)=>{const front=Math.cos(i/74*PI*7)>-.12;if(front)run.push([x,y]);if((!front||i===74)&&run.length>1){wound(c,run,i);run=[]}else if(!front)run=[]});
    // A sensor box nobody has serviced since the siege.
    poly(c,'#1c2735','#070b14',3,m+8,h-196,m+36,h-194,m+35,h-150,m+8,h-152);seg(c,'#3b5163',1.6,m+12,h-188,m+32,h-187);c.fillStyle='#ff5346';c.fillRect(m+13,h-180,5,4);c.fillStyle='#6ff5ea';c.fillRect(m+21,h-180,10,3);
  },1.3);
  function treeBack(c,b,boughs,p,cam,t){
    const [x,base,top,w=112]=b;
    if(x<cam-700||x>cam+1980)return;
    const wave=still?0:3*sin(t*.6+x),h=base-top+4;
    for(const [dx,dy,cw,ch,k] of [[-330,-170,430,300,1],[-60,-260,500,330,2],[190,-150,420,290,3],[-190,-20,380,240,4],[120,30,360,230,5]])
      c.drawImage(clump(k,cw,ch),x+dx-40+wave*(k%2?1:-1),top+dy,cw,ch);
    // Limbs leave from behind the trunk, so every joint is hidden.
    for(const q of boughs)if(abs(q.x+q.w/2-x)<420)bough(c,q,x,p,t);
    c.drawImage(dress(trunkArt(x,h,w),8,{power:.7,rim:.8}),x-w*1.4,top,w*2.8,h+10);
    window.RainUnity?.ground?.(c,8,x,base,w*2.2);
    for(let i=0;i<4;i++)glow(c,x+(i%2?18:-20),top+90+i*150,44,'255,186,96',.20+.08*sin(t*2+i));
  }
  // Knotted and tapering; near end left, walking line flat along the top.
  const limbArt=(seed,L,root)=>bake('limb'+seed+'.'+L,L+20,130,c=>{
    const T=u=>root*(1-u)**1.5+9+16*(1-u)+4*sin(u*17+seed)*(1-u);
    c.beginPath();c.moveTo(0,34);c.quadraticCurveTo(root*.5,8,root,7);c.lineTo(L,7);c.quadraticCurveTo(L+16,8,L+14,13);
    for(let i=40;i>=0;i--){const u=i/40;c.lineTo(u*L,10+T(u)*.92)}
    c.closePath();c.save();c.clip();bark(c,L+20,130,true);
    c.fillStyle=tone(c,0,4,0,70,'rgba(255,206,134,.46)','rgba(40,22,36,.14)','rgba(8,6,20,.86)');c.fillRect(0,0,L+20,130);c.restore();
    for(let i=0;i<3;i++){const x=L*(.3+.24*i),y=16+T(x/L)*.42;c.strokeStyle='rgba(10,6,16,.75)';c.lineWidth=2.4;c.beginPath();c.ellipse(x,y,9,5,.2,0,TAU);c.stroke();c.fillStyle='rgba(196,160,108,.35)';c.beginPath();c.ellipse(x-1,y-1,5,2.4,.2,0,TAU);c.fill()}
    // Side shoots, each thinner than the last.
    for(let i=0;i<5;i++){const u=.28+.15*i,x=u*L,y=8+T(u)*.86,l=26+22*hash(seed+i);c.lineCap='round';for(const [col,w] of [['#1b1218',4.4],['#6d5646',1.8]]){c.beginPath();c.moveTo(x,y-3);c.quadraticCurveTo(x+l*.5,y+3,x+l,y+l*.55);c.strokeStyle=col;c.lineWidth=w;c.stroke()}}
    c.strokeStyle='rgba(255,226,166,.85)';c.lineWidth=1.8;c.beginPath();c.moveTo(root,7.6);c.lineTo(L+4,7.6);c.stroke();
    const p=[];for(let i=0;i<=34;i++){const u=i/34;p.push([root*.6+u*(L-root*.6-14),14+T(u)*.9+7+9*Math.abs(sin(u*PI*4))])}wound(c,p,seed);
  },1.4);
  function bough(c,b,rx,p,t){
    const {x,y,w}=b,on=p.surface===b,dip=b.dip=(b.dip||0)+((on?5:0)-(b.dip||0))*.12;
    const from=rx<x+w/2?-1:1,near=from<0?x:x+w,tip=from<0?x+w:x;
    const seed=Math.round(x)%5+1,root=clamp(Math.abs(rx-near),18,110),L=Math.round(w+root),mid=mix(near,tip,.42);
    c.save();c.translate(0,dip);
    c.drawImage(clump(seed,220,130),tip-110-from*30,y+2,220,130);c.drawImage(clump(seed+2,170,96),(near+tip)/2-80,y+10,170,96);
    c.save();c.translate(near+from*root,y-7);c.scale(-from,1);c.drawImage(dress(limbArt(seed,L,root),8,{power:.6,rim:.7}),0,0,L+20,130);c.restore();
    for(let i=0;i<5;i++){const u=.2+i*.18,xx=mix(near,tip,u),k=11+5*hash(i+seed);c.save();c.translate(xx-from*30,y+38+10*hash(i));c.rotate(sin(t*1.3+i+x)*.25+i);c.drawImage(leafArt(i+seed),-k,-k,k*2,k*2);c.restore()}
    lamp(c,mid,y+50,t,'255,166,72','#ffe6a4',x);
    c.restore();
  }
  const coneArt=()=>bake('cone',420,640,c=>{
    const g=c.createRadialGradient(210,0,10,210,0,640);
    g.addColorStop(0,'rgba(255,226,150,.72)');g.addColorStop(.25,'rgba(255,196,96,.40)');g.addColorStop(1,'rgba(255,160,60,.16)');
    c.fillStyle=g;c.fillRect(0,0,420,640);
  },.6);
  const coneHot=()=>bake('coneHot',420,640,c=>{
    const g=c.createRadialGradient(210,0,10,210,0,640);
    g.addColorStop(0,'rgba(255,150,110,.85)');g.addColorStop(.3,'rgba(255,74,52,.5)');g.addColorStop(1,'rgba(230,30,40,.24)');
    c.fillStyle=g;c.fillRect(0,0,420,640);
  },.6);
  function lanterns(c,s,cam,t,front){
    const l=s.sceneC?.lanterns;
    if(!l||l.x1<cam-300||l.x0>cam+1580)return;
    const hot=l.state==='alarm';
    if(!front){
      for(const a of l.lamps){
        // The light stops at the first roof it meets, as it does in the rules.
        c.save();c.beginPath();c.moveTo(a.x,a.y+16);
        for(let k=0;k<=14;k++){
          const q=a.angle+(k/14-.5)*.31,dx=Math.tan(q);
          let y=l.floor;
          for(const b of s.rides){const at=a.x+dx*(b.y-a.y);if(!b.goneUntil&&b.y>a.y+10&&b.y<y&&at>b.x&&at<b.x+b.w)y=b.y}
          c.lineTo(a.x+dx*(y-a.y),y);
        }
        c.closePath();c.clip();c.globalCompositeOperation='lighter';
        c.translate(a.x,a.y);c.rotate(-a.angle);c.globalAlpha=hot?.55+.3*sin(t*9):.92;
        c.drawImage(hot?coneHot():coneArt(),-210,0,420,640);c.restore();
        const fx=a.x+Math.tan(a.angle)*(l.floor-a.y);
        c.save();c.translate(fx,l.floor);c.scale(1,.12);glow(c,0,0,96,hot?'255,70,50':'255,196,110',.55);c.restore();
        // Housing: a brass eye on a chain, turning with its beam.
        seg(c,ink,5,a.x,a.y-700,a.x,a.y-24);seg(c,'#a77743',1.6,a.x,a.y-700,a.x,a.y-24);
        c.save();c.translate(a.x,a.y);c.rotate(-a.angle);
        c.drawImage(bake('eye',96,104,g=>{
          g.translate(48,50);
          poly(g,tone(g,-30,0,30,0,'#7b4528','#f8cf83','#9a5a32'),ink,3,-14,-34,14,-34,30,-8,36,20,-36,20,-30,-8);
          for(const x of [-20,-7,7,20])seg(g,'#59301f',2,x*.6,-30,x*1.3,16);
          poly(g,'#4c2320',ink,2.4,-40,19,40,19,34,28,-34,28);seg(g,'#ffd88e',2,-36,21,36,21);
          g.fillStyle='#fff4c4';g.beginPath();g.ellipse(0,27,25,8,0,0,TAU);g.fill();
          g.fillStyle='#a62d35';g.beginPath();g.arc(0,-2,9,0,TAU);g.fill();g.strokeStyle='#ffd88e';g.lineWidth=2;g.stroke();
        },2),-48,-50,96,104);
        glow(c,0,28,70,hot?'255,80,60':'255,214,140',.9);c.restore();
      }
      return;
    }
    // Sleep signs drift up from the guards. Nothing to read, only to notice.
    for(const e of l.guards){
      if(e.hp<=0||!e.doze)continue;
      const y=e.y-e.stats.height-10;
      for(let k=0;k<3;k++){
        const u=((still?.4:t*.42)+k/3)%1,z=7+9*u,x=e.x+14+u*30+5*sin(t*2+k*2);
        c.globalAlpha=sin(PI*u)*.95;
        for(const [col,w] of [[ink,5.5],['#ffe9b8',2.4]])seg(c,col,w,x-z*.5,y-u*62-z*.5,x+z*.5,y-u*62-z*.5,x-z*.5,y-u*62+z*.5,x+z*.5,y-u*62+z*.5);
      }
      c.globalAlpha=1;
      if(e.ear>.05){c.beginPath();c.arc(e.x,y-6,15,-PI/2,-PI/2+TAU*clamp(e.ear/.42));c.strokeStyle='#ff9a4a';c.lineWidth=4;c.stroke()}
    }
    if(l.seen>.04&&l.state==='calm'){
      const p=s.p,x=p.x,y=p.y-186,k=clamp(l.seen);
      c.save();c.translate(x,y);
      const eye=new Path2D('M-24 0Q0 -20 24 0Q0 20 -24 0Z');
      c.fillStyle='#0a1020ee';c.fill(eye);c.save();c.clip(eye);c.fillStyle=k>.6?'#ff4d3a':'#ffb748';c.fillRect(-24,14-28*k,48,40);c.restore();
      c.strokeStyle=bone;c.lineWidth=2.4;c.stroke(eye);c.fillStyle=ink;c.beginPath();c.arc(0,0,5.5,0,TAU);c.fill();c.restore();
    }
  }

  /* ---- 9: words of light, and the crane that will not be caught ---- */
  const figures=[
    // Tulip, boat, star and crescent, threaded in oil lamps.
    'M0 -40C-22 -22 -30 6 -20 26C-10 40 10 40 20 26C30 6 22 -22 0 -40M-20 24C-8 10 -6 -8 0 -22C6 -8 8 10 20 24M0 36V62',
    'M-58 14C-40 44 40 44 58 14ZM0 12V-44C28 -30 34 -8 30 6H0M0 -30C-20 -20 -28 -4 -28 6H0',
    'M0 -42L12 -14L42 -12L19 8L27 38L0 21L-27 38L-19 8L-42 -12L-12 -14Z',
    'M22 -36A40 40 0 1 0 22 36A31 31 0 1 1 22 -36ZM34 -6L44 10L28 6'];
  const beads=figures.map((d,i)=>()=>bake('mahya'+i,150,140,c=>{
    c.translate(75,60);const q=new Path2D(d);
    c.strokeStyle='rgba(255,150,50,.24)';c.lineWidth=16;c.stroke(q);
    c.strokeStyle='#4b3340';c.lineWidth=1.4;c.stroke(q);
    c.setLineDash([.1,9.5]);c.strokeStyle='#ff9d3c';c.lineWidth=7;c.stroke(q);c.strokeStyle='#fff2bd';c.lineWidth=4;c.stroke(q);
  },1.6));
  function mahya(c,s,m,t){
    let i=0;
    const at=q=>{const u=clamp((q-m.x0)/(m.x1-m.x0));return mix(m.y0,m.y1,u)+62*4*u*(1-u)};
    // The great line, minaret to minaret.
    c.beginPath();for(let q=m.x0;q<=m.x1;q+=42)c.lineTo(q,at(q));
    c.strokeStyle=ink;c.lineWidth=4.4;c.stroke();c.strokeStyle='#c39a63';c.lineWidth=1.5;c.stroke();
    for(let q=m.x0+21,k=0;q<m.x1;q+=42,k++){
      const y=at(q);c.fillStyle=ink;c.fillRect(q-1,y,2,8);
      c.fillStyle='#ffe9ac';c.beginPath();c.arc(q,y+11,3.6,0,TAU);c.fill();
      if(k%3===0)glow(c,q,y+11,46,'255,176,84',.42+.08*sin(t*5+k));
    }
    for(const b of s.rides){
      if(b.kind!=='mahya')continue;
      const k=i++,x=b.x,w=b.w,on=s.p.surface===b,sag=b.sag=(b.sag||0)+((on?9:0)-(b.sag||0))*.14;
      // Hangers run up to the great line between the minarets.
      for(const q of [x+6,x+w-6]){seg(c,ink,3.4,q,b.y,q,at(q));seg(c,'#a98a63',1.2,q,b.y,q,at(q))}
      c.beginPath();c.moveTo(x,b.y+3);c.quadraticCurveTo(x+w/2,b.y+3+sag*2,x+w,b.y+3);
      c.strokeStyle=ink;c.lineWidth=9;c.stroke();c.strokeStyle='#8a5a37';c.lineWidth=5.5;c.stroke();c.strokeStyle='#ffd48c';c.lineWidth=1.6;c.stroke();
      for(let q=0;q<=w;q+=16){
        const u=q/w,y=b.y+4+sag*4*u*(1-u);
        c.fillStyle=ink;c.fillRect(x+q-1,y,2,9);
        c.fillStyle='#ffe9ac';c.beginPath();c.arc(x+q,y+11,3.2,0,TAU);c.fill();
      }
      glow(c,x+w/2,b.y+8,w*.55,'255,176,84',.36);
      c.save();c.translate(x+w/2,b.y+24+sag);c.rotate(still?0:.035*sin(t*1.2+k*2));
      seg(c,'#a98a63',1.2,-30,-12,-18,20);seg(c,'#a98a63',1.2,30,-12,18,20);
      c.globalAlpha=.93+.07*sin(t*7+k*3);c.drawImage(beads[k%4](),-75,0,150,140);c.restore();
      glow(c,x+w/2,b.y+84,120,'255,150,60',.42);
    }
  }
  function crane(c,s,cam,t){
    const m=s.level.works?.scene?.mahya;
    if(!m||s.p.x<m.x0-1500||s.p.x>m.x1+900)return;
    mahya(c,s,m,t);
    const u=clamp((s.p.x-m.x0+900)/(m.x1-m.x0+1500));
    const x=cam+mix(860,1080,sin(PI*u))+60*sin(t*.7),y=mix(m.y0-20,m.y1-190,u)+34*sin(t*1.1);
    const beat=still?.2:sin(t*4.2);
    // Always a rooftop ahead: a dark bird edged in red light.
    c.save();c.translate(x,y);c.scale(.62,.62);
    glow(c,0,0,230,'255,64,70',.42);
    for(const far of [1,0]){
      const lift=(far?.86:1)*beat,dark=far?'#4c1026':'#1b1022';
      for(let i=0;i<10;i++){
        const v=i/9,a=-1.05+v*1.25-lift*.62*(1-v*.35),L=236-120*v*v;
        const ex=-cos(a)*L*.62-10,ey=sin(a)*L,qx=ex*.45+26-v*24,qy=ey*.62-30*(1-v);
        c.beginPath();c.moveTo(16-i*6,2);c.quadraticCurveTo(qx,qy,ex,ey);c.quadraticCurveTo(qx-9,qy+20,2-i*6,9);c.closePath();
        c.fillStyle=i%3===1?'#a51f35':dark;c.fill();c.strokeStyle=far?'#7d2036':'#ff6a5c';c.lineWidth=1.5;c.stroke();
      }
    }
    const body=new Path2D('M-70 16Q-30 -14 18 -12Q50 -14 74 -40Q84 -50 98 -46L134 -36L100 -36Q92 -36 84 -26Q60 8 26 16Q-20 26 -70 16Z');
    c.fillStyle='#1b1022';c.fill(body);c.strokeStyle='#ff7a66';c.lineWidth=2;c.stroke(body);
    c.fillStyle='#ff3f4a';c.beginPath();c.ellipse(92,-47,9,5,-.2,0,TAU);c.fill();c.fillStyle='#ffe7b0';c.beginPath();c.arc(97,-42,2,0,TAU);c.fill();
    for(let j=0;j<2;j++){c.beginPath();c.moveTo(-60,12+j*3);for(let i=1;i<=14;i++)c.lineTo(-60-i*20,14+j*12+i*4+15*sin(t*3.6-i*.55+j)*i/9);for(let i=14;i>0;i--)c.lineTo(-60-i*20,14+j*12+i*4+15*sin(t*3.6-i*.55+j)*i/9+10*(1-i/15));c.closePath();c.fillStyle=j?'#7d1a30':'#d2303f';c.fill()}
    c.restore();
    for(let i=0;i<9;i++){
      const v=(t*.19+i/9)%1,fx=x-70-v*260+40*sin(t+i*2),fy=y+20+v*560;
      c.save();c.translate(fx,fy);c.rotate(sin(t*2+i)*.9);c.globalAlpha=sin(PI*v)*.9;
      const f=new Path2D('M-22 0Q-6 -9 22 0Q-6 8 -22 0Z');c.fillStyle=i%3?'#c22a3b':'#f4e9d6';c.fill(f);c.strokeStyle=ink;c.lineWidth=1.3;c.stroke(f);seg(c,'#ffdca0',1,-20,0,18,0);c.restore();
    }
    c.globalAlpha=1;
  }

  /* ---- 10: stone, water and a stare ---- */
  const rippleArt=()=>bake('ripple',640,150,c=>{
    for(let i=0;i<70;i++){
      const x=640*hash(i*3),y=6+140*hash(i*5)**1.5,w=20+80*hash(i*7);
      c.globalAlpha=.10+.30*(1-y/150);seg(c,i%4?'#7be6da':'#ffe2a0',1+1.4*hash(i),x,y,x+w*.5,y+2.4,x+w,y);
    }
  },1);
  const depthArt=()=>bake('depth',16,512,c=>{
    c.fillStyle=tone(c,0,0,0,512,'rgba(38,150,150,.60)','rgba(12,82,104,.72)','rgba(5,38,66,.86)','rgba(3,20,42,.95)','rgba(2,14,32,.97)');c.fillRect(0,0,16,512);
  },1);
  function water(c,x0,x1,y,bottom,cam,t,wild=0){
    const a=max(x0,cam-40),b=min(x1,cam+1320);
    if(b<=a||y>bottom)return;
    c.save();c.beginPath();c.rect(a,y-60,b-a,bottom-y+60);c.clip();
    const wave=x=>(3+7*wild)*sin(x*.021+t*2.2)+(2+4*wild)*sin(x*.047-t*3.1);
    c.beginPath();c.moveTo(a,bottom);for(let x=a;x<=b+14;x+=14)c.lineTo(x,y+wave(x));c.lineTo(b,bottom);c.closePath();
    c.save();c.clip();c.drawImage(depthArt(),a,y-12,b-a,max(512,bottom-y+12));
    c.globalCompositeOperation='lighter';
    for(let k=0;k<2;k++){const w=640,off=((t*(k?-26:18)+k*200)%w+w)%w;for(let x=Math.floor((a+off)/w)*w-off;x<b+w;x+=w)if(x<b)c.drawImage(rippleArt(),x,y+4+k*46,w,150)}
    c.restore();
    c.beginPath();for(let x=a;x<=b+14;x+=14)c.lineTo(x,y+wave(x));
    c.strokeStyle='#04283b';c.lineWidth=6;c.stroke();c.strokeStyle='#a8fff0';c.lineWidth=2.6;c.stroke();
    if(wild)for(let i=0;i<34;i++){
      const u=(t*(.8+hash(i))+hash(i*3))%1,x=x0+(x1-x0)*hash(i*7);
      if(x<a||x>b)continue;
      c.globalAlpha=(1-u)*.9;c.fillStyle=i%3?'#d6fff6':'#7be6da';c.beginPath();c.arc(x+30*u*sin(i),y+wave(x)-(70+60*hash(i))*4*u*(1-u)*.6,1.6+4*hash(i+1),0,TAU);c.fill();
    }
    c.restore();c.globalAlpha=1;
  }
  // The painted head hangs upside down; these are its eyes from its middle.
  const eyes=[[69,-40],[-67,-40]];
  const beamArt=()=>bake('gaze',300,620,c=>{
    const g=tone(c,0,0,300,0,'rgba(120,255,220,0)','rgba(150,255,214,.40)','rgba(236,255,226,.72)','rgba(150,255,214,.40)','rgba(120,255,220,0)');
    c.fillStyle=g;c.fillRect(0,0,300,620);
    c.globalCompositeOperation='destination-in';c.fillStyle=tone(c,0,0,0,620,'rgba(0,0,0,.35)','rgba(0,0,0,.8)','rgba(0,0,0,1)');c.fillRect(0,0,300,620);
  },.7);
  function medusa(c,s,cam,t,front){
    const m=s.sceneC?.medusa,head=picture('medusa-head.webp'),column=picture('c-pillar.webp');
    if(!m||!head||m.x1<cam-400||m.x0>cam+1700)return;
    if(!front){
      c.save();c.translate(m.x,m.y);
      // Column above, resting on her jaw.
      if(column)for(let y=-262;y>-1000;y-=290)c.drawImage(column,66,236,166,300,-83,y-290,166,291);
      c.fillStyle='#04141d';c.globalAlpha=.55;c.beginPath();c.ellipse(0,m.floor-m.y+3,290,13,0,0,TAU);c.fill();c.globalAlpha=1;
      // Her brow is sunk in the paving.
      c.save();c.beginPath();c.rect(-400,-400,800,400+m.floor-m.y+4);c.clip();c.drawImage(head,-293,-252,586,456);c.restore();
      const o=m.open,flick=still?1:.9+.1*sin(t*17);
      if(o>.01)for(const [ex,ey] of eyes){
        c.save();c.translate(ex,ey);c.scale(1,o);glow(c,0,0,74*flick,'150,255,220',1);c.fillStyle='#f1ffe8';c.beginPath();c.ellipse(0,0,31,13,0,0,TAU);c.fill();c.fillStyle='#0c4a48';c.beginPath();c.ellipse(m.mode==='gaze'?clamp((m.beam-m.x)/120,-9,9):0,0,4.5,10,0,0,TAU);c.fill();c.restore();
      }
      if(m.calm&&s.time-m.at<3)glow(c,0,20,260*(1-(s.time-m.at)/3),'255,238,190',.8);
      c.restore();
      for(const [x] of m.shade)if(x>cam-120&&x<cam+1400)if(column)c.drawImage(column,x-91,m.floor-562,182,566);
      return;
    }
    if(m.mode==='gaze'&&!m.calm){
      const k=clamp(m.phase/.25)*clamp((cycle.gaze-m.phase)/.3),x=m.beam;
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha=k*.95;
      // Two shafts leave the eyes and close on the moving column of light.
      for(const [ex,ey] of eyes){
        c.beginPath();c.moveTo(m.x+ex-9,m.y+ey);c.lineTo(x-88,m.floor);c.lineTo(x+88,m.floor);c.lineTo(m.x+ex+9,m.y+ey);c.closePath();
        c.save();c.clip();c.drawImage(beamArt(),x-150,m.y+10,300,m.floor-m.y-6);c.fillStyle='rgba(130,255,214,.16)';c.fillRect(min(x,m.x)-160,m.y,abs(x-m.x)+330,m.floor-m.y);c.restore();
      }
      c.drawImage(beamArt(),x-120,m.floor-240,240,240);
      c.translate(x,m.floor);c.scale(1,.13);glow(c,0,0,150,'190,255,224',1);c.restore();
      for(let i=0;i<8;i++){const u=(t*1.4+i/8)%1;c.globalAlpha=k*(1-u);c.fillStyle='#e8ffe9';c.fillRect(x-80+160*hash(i),m.floor-150*u,2.4,9)}
      c.globalAlpha=1;
    }
    const age=s.time-m.hit;
    if(age<.7){const p=s.p;c.save();c.globalAlpha=(1-age/.7)*.8;for(let i=0;i<9;i++){const a=i*.7,r=26+60*age;poly(c,'#cfcdb4',ink,1.4,p.x+cos(a)*r,p.y-80+sin(a)*r*1.3,p.x+cos(a+.2)*(r+13),p.y-80+sin(a+.2)*(r+13)*1.3,p.x+cos(a-.1)*(r+9),p.y-74+sin(a-.1)*(r+9)*1.3)}c.restore()}
  }
  // Water sheeting down the overflow under the runner's boots.
  function flume(c,s,cam,t){
    for(const b of s.level.works?.scene?.flume||[]){
      if(b.x>cam+1400||b.x+b.w<cam-100)continue;
      const a=atan2(b.slope,b.w),L=hypot(b.slope,b.w);
      c.save();c.translate(b.x,b.y);c.rotate(a);
      c.globalAlpha=.75;c.drawImage(bake('sheet',400,30,g=>{g.fillStyle=tone(g,0,0,0,30,'rgba(190,255,244,.95)','rgba(60,180,180,.7)','rgba(16,90,110,0)');g.fillRect(0,0,400,30)},1),0,-7,L,30);
      c.globalAlpha=1;
      for(let i=0;i<30;i++){const u=(t*(.9+.5*hash(i))+hash(i*7))%1,x=u*L,y=-6+10*hash(i*3);seg(c,i%3?'#e6fffa':'#74e6da',1.6+hash(i),x,y,min(L,x+30+60*hash(i+4)),y)}
      const p=s.p;
      if(p.surface===b&&abs(p.vx)>240){const x=(p.x-b.x)/cos(a);for(let i=0;i<12;i++){const u=(t*3+hash(i))%1;c.globalAlpha=1-u;c.fillStyle='#eafffa';c.beginPath();c.arc(x-10-u*90*hash(i+2),-6-u*(1-u)*130*hash(i+5),2+3*hash(i),0,TAU);c.fill()}}
      c.restore();
      // It leaves the lip as a curtain.
      const x=b.x+b.w,y=b.y+b.slope;
      c.save();c.globalAlpha=.7;for(let i=0;i<9;i++){const u=(t*1.7+i/9)%1;seg(c,i%2?'#c9fff6':'#62d6d0',3,x+u*90+i*1.5,y+230*u*u,x+(u+.09)*90+i*1.5,y+230*(u+.09)**2)}c.restore();
    }
  }
  let veil=null;
  function darkness(c,s,cam,t){
    const p=s.p;
    if(s.index!==10||s.lockX!=null)return;
    // Night lives in the first hall; the braziers and the runner push it back.
    const k=clamp((p.y+260)/420)*clamp((p.x-300)/500)*(1-clamp((p.x-4550)/420))*.66;
    if(k<.02)return;
    if(!veil){veil=document.createElement('canvas');veil.width=640;veil.height=380}
    const g=veil.getContext('2d'),lift=p.frameLift;
    g.globalCompositeOperation='source-over';g.globalAlpha=1;g.clearRect(0,0,640,380);
    g.fillStyle='#020914';g.fillRect(0,0,640,380);
    g.globalCompositeOperation='destination-out';
    const hole=bake('hole',256,256,q=>{const r=q.createRadialGradient(128,128,0,128,128,128);r.addColorStop(0,'rgba(0,0,0,1)');r.addColorStop(.42,'rgba(0,0,0,.86)');r.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=r;q.fillRect(0,0,256,256)},1);
    const open=(x,y,r)=>{const u=(x-cam)/2,v=(y+lift+20)/2;if(u>-r&&u<640+r)g.drawImage(hole,u-r/2,v-r/2,r,r)};
    open(p.x,p.y-90,330+8*sin(t*7));
    for(const q of s.lanes?.swing||[])if(q.kind==='lantern')open(q.x+q.len*sin(q.theta),q.y+q.len*cos(q.theta),260);
    for(const q of s.level.streetLamps)open(q.x,q.y-160,520);
    for(const q of s.level.pickups)if(!q.taken)open(q.x,q.y,130);
    for(const e of s.enemies)if(e.hp>0)open(e.x,e.y-e.stats.height*.6,190);
    for(const q of s.shots)open(q.x,q.y,130);
    c.save();c.globalAlpha=k;c.drawImage(veil,cam,-lift-20,1280,760);c.restore();
  }

  function draw(c,s,cam,t,layer){
    if(s.index<7||s.index>10)return;
    const q=s.sceneC,data=s.level.works?.scene;
    if(!data)return;
    c.save();c.lineCap=c.lineJoin='round';
    if(layer==='far'){if(data.houses)houses(c,s,data,cam,t)}
    else if(layer==='back'){
      if(data.ghost&&q){ghostBack(c,s,cam,t);ghostDecks(c,s,cam,t)}
      if(data.trees){
        if(!settled('z-tahta.webp')){c.restore();return}
        const boughs=s.rides.filter(b=>b.kind==='bough');
        for(const b of data.trees)treeBack(c,b,boughs,s.p,cam,t);
      }
      if(q?.lanterns)lanterns(c,s,cam,t,false);
      if(data.mahya)crane(c,s,cam,t);
      if(q?.medusa)medusa(c,s,cam,t,false);
      if(data.flume)flume(c,s,cam,t);
    }else{
      if(data.ghost&&q)ghostFront(c,s,cam,t);
      if(q?.lanterns)lanterns(c,s,cam,t,true);
      if(q?.medusa)medusa(c,s,cam,t,true);
      if(q?.tide)water(c,q.tide.x0,q.tide.x1,q.tide.y,900,cam,t,.15);
      if(q?.flood&&q.flood.state!=='dry')water(c,q.flood.x0,q.flood.x1,q.flood.y,1100,cam,t,q.flood.state==='rise'?1:.3);
      darkness(c,s,cam,t);
      for(const f of q?.fx||[]){
        const u=(s.time-f.at)/.9;
        if(u>1||u<0)continue;
        c.globalAlpha=1-u;
        if(f.kind==='rouse'){seg(c,ink,9,f.x,f.y-34,f.x,f.y-12);seg(c,'#ff5a40',5,f.x,f.y-34,f.x,f.y-12);seg(c,ink,9,f.x,f.y,f.x,f.y+.1);seg(c,'#ff5a40',6,f.x,f.y,f.x,f.y+.1)}
        if(f.kind==='glare'){seg(c,'#f4ffe6',16*(1-u),f.x,f.y,f.tx,f.ty);seg(c,'#7ff6d8',34*(1-u),f.x,f.y,f.tx,f.ty)}
        if(f.kind==='swept')for(let i=0;i<16;i++){const a=-PI*hash(i),v=260*hash(i+3)+80;c.fillStyle='#d6fff6';c.beginPath();c.arc(f.x+cos(a)*v*u,f.y+sin(a)*v*u+260*u*u,2+4*hash(i+7),0,TAU);c.fill()}
        c.globalAlpha=1;
      }
    }
    c.restore();
  }
  window.RainScenesC.draw=draw;
})();
