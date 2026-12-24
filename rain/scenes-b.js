/* One big moment for each of the middle streets. Glass Alley turns light into
   floors and drops its ceiling; the Last Pier breathes with the swell; the last
   ferry sails alongside while the ronin races her over the moored steamers. Data sits beside the layouts. */
(() => {
  'use strict';
  const sim=window.RainSim,simulate=sim.update;
  const {abs,min,max,sin,cos,atan2,hypot,floor,PI}=Math,TAU=PI*2;
  const clamp=(x,lo=0,hi=1)=>min(hi,max(lo,x)),mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const hash=n=>{const v=sin(n*127.1+31.7)*43758.5453;return v-floor(v)};
  function create(s){
    const d=s.level.sceneB;
    if(!d)return s.sceneB={none:true};
    const live=c=>s.rides[s.level.crossings.indexOf(c)];
    const q=s.sceneB={fx:[],beams:[],falls:[],swells:[],gusts:[],calm:0,push:0};
    for(const b of d.beams||[]){
      const decks=b.decks.map(live);
      // Test players ask a dark floor how it is lit.
      const opener=(o,i)=>{
        const m=q.beams.find(a=>a.decks===decks).mirrors.find(m=>!m.on),p=o.p;
        if(!m)return i;
        const d=m.x-p.x;
        if(abs(d)>112)i.move=d>0?1:-1;else if(abs(d)<34)i.move=-.5;else if(d*p.face<0)i.move=d>0?.3:-.3;else i.attack=!p.lastAttack;
        i.noFight=abs(d)<112;return i;
      };
      for(const r of decks){r.goneUntil=Infinity;r.lightAt=0;r.opener=opener}
      q.beams.push({...b,decks,mirrors:b.mirrors.map(m=>({...m,at:-9,on:false,swing:-1})),litAt:-1,reach:0,index:q.beams.length});
    }
    for(const f of d.falls||[]){
      const panes=f.panes.map(live);
      for(const r of panes)r.brittle=true;
      q.falls.push({...f,panes,active:false,front:f.y0,rest:0,done:false,topAt:-1});
    }
    for(const w of d.swells||[]){
      q.swells.push({...w,boats:s.rides.filter(r=>r.kind==='skiff'&&r.x>=w.x0-60&&r.x+r.w<=w.x1+60)});
    }
    for(const r of s.rides)if(r.kind==='skiff')r.keel=r.startY;
    q.gusts=(d.gusts||[]).map(g=>({...g,power:0}));
    if(d.beacon)q.beacon={...d.beacon,at:-1,swing:-1};
    q.sea=d.sea||[];
    q.steamers=(d.steamers||[]).map(f=>({deck:f.deck.moored?f.deck:live(f.deck),parts:f.parts.map(live)}));
    if(d.race)q.race={...d.race,x:d.race.x0,v:0,off:false};
    return q;
  }
  const spark=(s,q,kind,x,y,d={})=>{q.fx.push({kind,x,y,at:s.time,...d});if(q.fx.length>26)q.fx.shift()};
  /* ---------- 4. Light that can be walked on ---------- */
  function touched(s,x,y,o){
    const p=s.p;
    if(p.action==='attack'&&p.progress>=.2&&p.progress<=.8&&o.swing!==p.swingId){
      const dx=(x-p.x)*p.face;
      if(dx>-58&&dx<172&&y>p.y-232&&y<p.y+26){o.swing=p.swingId;return true}
    }
    for(const a of s.shots)if(a.friendly&&a.kind==='arrow'&&a.life>0&&hypot(a.x-x,a.y-y)<50){a.life=0;return true}
    return false;
  }
  function beamStep(s,q,b){
    const p=s.p;
    if(abs(p.x-b.mirrors[0].x)>2600)return;
    for(const m of b.mirrors)if(!m.on&&abs(m.x-p.x)<1300&&touched(s,m.x,m.y,m)){
      m.on=true;m.at=s.time;
      spark(s,q,'flare',m.x,m.y);
      s.emit('mirror',{x:m.x,y:m.y,face:p.face,left:b.mirrors.filter(o=>!o.on).length});
    }
    let reach=0;
    while(reach<b.mirrors.length&&b.mirrors[reach].on)reach++;
    b.reach=reach;
    if(reach===b.mirrors.length&&b.litAt<0){
      b.litAt=s.time;
      b.decks.forEach((r,i)=>r.lightAt=s.time+.26+i*(b.beat||.11));
    }
    for(const r of b.decks){
      if(r.lightAt&&r.goneUntil&&s.time>=r.lightAt){
        r.goneUntil=0;r.litAt=s.time;
        spark(s,q,'deck',r.x+r.w/2,r.y,{w:r.w});
        s.emit('lightdeck',{x:r.x+r.w/2,y:r.y,face:1,step:b.decks.indexOf(r)});
      }
      // A timed bridge fades once and its mirror swings home.
      if(b.hold&&b.litAt>=0&&s.time>r.lightAt+b.hold){r.goneUntil=Infinity;r.lightAt=0}
    }
    if(b.hold&&b.litAt>=0&&b.decks.every(r=>!r.lightAt)){
      b.litAt=-1;for(const m of b.mirrors){m.on=false;m.at=s.time}
    }
  }
  /* The skylights give way storey by storey, from the floor up. Solid iron
     landings never break: they catch a slip and let the glass be drawn again. */
  function fallStep(s,q,f,dt){
    const p=s.p,inside=p.x>f.x0-30&&p.x<f.x1+30;
    if(f.done)return;
    if(!f.active){
      if(inside&&p.ground&&p.y<f.y0-f.lead&&p.y>f.y1){
        f.active=true;f.front=f.y0+30;f.at=s.time;
        s.emit('collapse',{x:(f.x0+f.x1)/2,y:f.y0,face:1});
      }
      return;
    }
    if(inside&&p.ground&&p.y<=f.y1+4||p.y<=f.y1+4&&p.x>=f.x1){
      f.done=true;f.topAt=s.time;
      for(const r of f.panes)if(!r.goneUntil)shatter(s,q,r);
      s.emit('skybreak',{x:(f.x0+f.x1)/2,y:f.y1,face:1});
      return;
    }
    if(p.ground&&p.surface&&!p.surface.brittle&&!(p.surface.kind==='glass')){
      f.rest+=dt;
      if(f.rest>.55){
        f.front=min(f.y0+30,p.y+64);
        for(const r of f.panes)if(r.goneUntil&&r.y<p.y-30){r.goneUntil=0;r.stress=0;spark(s,q,'deck',r.x+r.w/2,r.y,{w:r.w})}
      }
      return;
    }
    f.rest=0;
    const lag=f.front-p.y;
    f.front-=f.speed*dt*(lag>560?2.1:lag>380?1.3:1);
    for(const r of f.panes)if(!r.goneUntil){
      if(!r.stress&&r.y>f.front-96){r.stress=s.time;r.contactX=r.x+r.w*(.25+.5*hash(r.x));s.emit('crack',{x:r.contactX,y:r.y,face:1})}
      if(r.y>f.front)shatter(s,q,r);
    }
  }
  function shatter(s,q,r){
    r.stress=0;r.goneUntil=Infinity;
    if(s.p.surface===r)s.p.coyote=.15;
    spark(s,q,'shards',r.x+r.w/2,r.y,{w:r.w});
    s.emit('shatter',{x:r.x+r.w/2,y:r.y});
  }
  /* ---------- 5. The swell ---------- */
  // One crest at a time crosses each open reach from the sea towards the
  // city. The bell buoy rings before it enters, and every hull rides it.
  function crest(w,t){
    const u=((t+w.phase)%w.period+w.period)%w.period;
    return {x:w.x1+260-u*w.speed,u};
  }
  const hump=d=>abs(d)<330?.5+.5*cos(PI*d/330):0;
  function swellStep(s,q,w,dt){
    const p=s.p,c=crest(w,s.time),size=w.height*(1-.45*q.calm);
    if(p.x>w.x0-1500&&p.x<w.x1+1500){
      if(c.u<w.last)s.emit('buoy',{x:w.x1,y:w.y,face:-1});
      w.last=c.u;
    }
    w.crest=c.x;w.size=c.x>w.x0-330?size:0;
    for(const b of w.boats){
      const lift=(w.size?w.lift??18:0)*hump(b.x+b.w/2-c.x);
      b.startY=b.keel-lift+(b.sunk||0);
    }
    if(!w.size||w.calmOnly||p.hook||p.machineMounted||p.hp<=0)return;
    const top=w.y-w.size*.86,dx=p.x-c.x;
    if(c.x>w.x0-40&&abs(dx)<46&&p.y>top&&p.y<w.y+150&&p.surface?.kind!=='skiff'&&s.time-(q.sweptAt??-9)>.9){
      if(p.action==='dash'){q.sweptAt=s.time;spark(s,q,'spray',p.x,p.y-40);return}
      q.sweptAt=s.time;
      p.vx=-300;p.vy=-430;p.liftScale=1;p.ground=false;p.surface=null;p.coyote=0;q.push=-430;
      p.energy=max(0,p.energy-12);p.regenWait=max(p.regenWait,.5);
      spark(s,q,'spray',p.x,p.y-30);
      s.emit('swept',{x:p.x,y:p.y-60,face:-1});
    }
    for(const e of s.enemies){
      if(e.boss||e.hp<=0||e.role==='drone'||sim.kit?.minds?.[e.kind]||e.sweptBy===floor((s.time+w.phase)/w.period)||abs(e.x-c.x)>40||e.y<top||e.y>w.y+90)continue;
      e.sweptBy=floor((s.time+w.phase)/w.period);
      Object.assign(e,{action:'stunned',duration:1.25,actionTime:0,progress:0,vx:0,hitAt:s.time,hitDir:-1,hitPower:150,
        hitCombo:0,hitSource:'cargo',flash:.06,push:-190,sentry:null});
      spark(s,q,'spray',e.x,e.y-30);
    }
  }
  // An abandoned tender takes on water while someone stands in it.
  function sinkStep(s,q,b,dt){
    const on=s.p.surface===b;
    b.wet=clamp((b.wet||0)+(on?dt/b.sink:-dt/3.4));
    b.sunk=b.wet>.45?((b.wet-.45)/.55)**2*150:0;
    if(on&&b.wet>.3&&!b.warned){b.warned=true;s.emit('sinking',{x:b.x+b.w/2,y:b.y,face:1})}
    if(!on&&b.wet<.1)b.warned=false;
    b.goneUntil=b.wet>=1||b.goneUntil&&b.wet>.32?Infinity:0;
    if(b.goneUntil&&s.p.surface===b)s.p.coyote=.14;
  }
  function gustStep(s,q,g,dt){
    const p=s.p,u=((s.time+g.phase)%g.period)/g.period;
    const want=u<g.on?sin(PI*clamp(u/g.on))**.6*(1-.85*q.calm):0;
    if(want>.05&&g.power<=.05&&abs(p.x-g.x0)<1700&&p.y<g.y1+300)s.emit('gust',{x:(g.x0+g.x1)/2,y:(g.y0+g.y1)/2,face:g.dir});
    g.power=want;
    if(want<.02||p.x<g.x0||p.x>g.x1||p.y<g.y0||p.y>g.y1||p.hook||p.machineMounted||p.action==='dash'||p.wall)return;
    // Standing still he plants his feet; only a moving or airborne hero drifts.
    if(!p.ground||abs(p.vx)>60)q.push+=g.dir*g.force*want*(p.ground?.55:1);
    if(p.ground)q.brace=g.dir;
  }
  function beaconStep(s,q,dt){
    const b=q.beacon;
    // Struck from afar, or simply reached: nobody climbs all this for nothing.
    if(b.at<0&&abs(s.p.x-b.x)<500&&(touched(s,b.x,b.y,b)||s.p.ground&&abs(s.p.x-b.x)<52&&abs(s.p.y-b.y-108)<30)){
      b.at=s.time;s.p.energy=s.p.maxEnergy;
      spark(s,q,'flare',b.x,b.y,{big:true});
      s.emit('beacon',{x:b.x,y:b.y,face:1,id:s.level.id+'-beacon'});
    }
    q.calm=b.at<0?0:ease((s.time-b.at)/2.6);
  }
  /* ---------- 6. The race ---------- */
  // The last ferry never carries anyone. She sails out on the strait, always
  // a little ahead of the ronin's own pace, and is waiting at the gate.
  function raceStep(s,q,dt){
    const r=q.race,p=s.p;
    if(!r.off){if(p.x<r.from)return;r.off=true;s.emit('castoff',{x:r.x,y:r.y,face:1})}
    const want=clamp((clamp(p.x+r.lead,r.x0,r.x1)-r.x)*1.1,0,640);
    r.v+=(want-r.v)*min(1,dt*1.4);r.x=min(r.x1,r.x+r.v*dt);
  }
  sim.update=function(s,input,dt){
    if(s.done||dt<=0)return simulate(s,input,dt);
    const q=s.sceneB||create(s),p=s.p;
    if(q.none)return simulate(s,input,dt);
    q.brace=0;
    q.push=abs(q.push)<8?0:q.push*Math.exp(-dt*4.2);
    for(const b of q.beams)beamStep(s,q,b);
    for(const f of q.falls)fallStep(s,q,f,dt);
    for(const b of s.rides)if(b.sink)sinkStep(s,q,b,dt);
    if(q.beacon)beaconStep(s,q,dt);
    for(const w of q.swells)swellStep(s,q,w,dt);
    if(q.race)raceStep(s,q,dt);
    const kept=q.push;
    for(const g of q.gusts)gustStep(s,q,g,dt);
    const wind=q.push-kept;q.push=kept;q.wind=wind;
    // Let the ordinary step resolve the shove, so a wall still stops it.
    const shove=p.hp>0&&!p.hook&&!p.machineMounted?kept+wind:0,own=p.drift||0;
    if(shove)p.drift=own+shove;
    simulate(s,input,dt);
    if(shove&&p.drift)p.drift=p.ground?0:own-clamp(own,-920*dt,920*dt);
  };
  /* ---------- Drawing ---------- */
  const ink='#0d0e20',navy='#13263f',steel='#2b4259',brass='#e0a050',copper='#a4573a',bone='#ffeec4',aqua='#7df4ea',rose='#ff5d6c',amber='#ffb24a';
  const shelf=new Map();
  function sprite(name,w,h,paint,k=2){
    let a=shelf.get(name);
    if(!a){
      a=document.createElement('canvas');a.width=Math.ceil(w*k);a.height=Math.ceil(h*k);
      const g=a.getContext('2d');g.scale(k,k);g.lineJoin=g.lineCap='round';paint(g,w,h);shelf.set(name,a);
    }
    return a;
  }
  function poly(c,fill,edge,w,...a){
    c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  }
  const rule=(c,col,w,...a)=>poly(c,null,col,w,...a);
  function disc(c,x,y,r,fill,edge,w=2){
    c.beginPath();c.arc(x,y,r,0,TAU);if(fill){c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  }
  function ramp(c,x0,y0,x1,y1,...cols){
    const g=c.createLinearGradient(x0,y0,x1,y1);cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g;
  }
  function bloomDot(name,color){
    return sprite('dot-'+name,128,128,(g)=>{
      const r=g.createRadialGradient(64,64,0,64,64,64);
      r.addColorStop(0,color+'ff');r.addColorStop(.18,color+'99');r.addColorStop(.5,color+'2c');r.addColorStop(1,color+'00');
      g.fillStyle=r;g.fillRect(0,0,128,128);
    },1);
  }
  const dots={gold:()=>bloomDot('gold','#ffc46a'),ice:()=>bloomDot('ice','#8ff6ff'),rose:()=>bloomDot('rose','#ff5268'),white:()=>bloomDot('white','#fff6dc')};
  function glow(c,x,y,r,tone,a=1){
    const old=c.globalAlpha;c.globalAlpha=old*clamp(a);c.globalCompositeOperation='lighter';
    c.drawImage(dots[tone](),x-r,y-r,r*2,r*2);c.globalCompositeOperation='source-over';c.globalAlpha=old;
  }
  const seen=(cam,x0,x1,pad=160)=>x1>cam-pad&&x0<cam+1280+pad;
  // A ray with a soft sheath and a hot core. One narrow gradient strip is
  // stretched along it, so a long beam costs the same as a short one.
  function ray(c,x0,y0,x1,y1,w,alpha,tone='gold'){
    const strip=sprite('ray-'+tone,8,64,g=>{
      const col=tone==='gold'?['#ffb45800','#ffc56e52','#fff2cdf2','#ffc56e52','#ffb45800']:['#50e6ff00','#7eefff4c','#f1fffff2','#7eefff4c','#50e6ff00'];
      g.fillStyle=ramp(g,0,0,0,64,...col);g.fillRect(0,0,8,64);
    },1);
    const a=atan2(y1-y0,x1-x0),l=hypot(x1-x0,y1-y0);
    c.save();c.translate(x0,y0);c.rotate(a);c.globalAlpha*=alpha;c.globalCompositeOperation='lighter';
    c.drawImage(strip,0,-w/2,l,w);c.restore();
  }
  function mirrorArt(){
    return sprite('mirror',150,150,g=>{
      g.translate(75,75);
      for(const d of [-1,1]){
        g.save();g.scale(d,1);
        poly(g,ramp(g,0,-60,0,60,'#f4c274','#8a4a2c','#3c1f2b'),ink,2,30,-46,52,-34,61,-6,56,28,36,48,44,20,46,-8,40,-30);
        rule(g,bone,1.2,38,-37,50,-27,55,-6);disc(g,50,0,4,brass,ink,1.5);g.restore();
      }
      disc(g,0,0,46,ramp(g,-40,-40,40,40,'#f9d38b','#9b5a35','#e7a65b','#4c2830'),ink,3);
      disc(g,0,0,37,ramp(g,-30,-34,30,34,'#e7fffd','#6fb9cf','#1d4a67','#0f2947'),ink,2);
      for(let i=0;i<16;i++){const a=i*TAU/16;disc(g,41.5*cos(a),41.5*sin(a),1.5,bone,null)}
      poly(g,'#ffffffb0',null,0,-24,-18,-8,-30,-3,-29,-20,-9);
      rule(g,'#ffffff70',1.6,-26,2,2,-28);
      // Three-leaf flower etched in the middle of the glass.
      poly(g,'#d9fff66e',null,0,0,18,-9,3,-15,-9,-5,-4,0,-17,5,-4,15,-9,9,3);
    });
  }
  /* Lamps and mirrors stand on the floor on a turned iron post. A mirror
     swivels between the arms of a yoke. */
  function stand(c,s,o,x,y,arm){
    if(o.floor===undefined){
      let f=Infinity;for(const b of s.level.platforms)if(!b.thin&&b.x<=x&&b.x+b.w>=x&&b.y>y&&b.y<f)f=b.y;
      o.floor=f<Infinity?f:y+120;
    }
    const f=o.floor,top=y+(arm?arm+6:52);
    c.fillStyle='#02061480';c.beginPath();c.ellipse(x+4,f+1,38,5,0,0,TAU);c.fill();
    if(arm){
      c.lineCap='round';
      for(const [col,w] of [[ink,9],['#39465c',5.4],['#b98452',1.4]]){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x-arm+8,y-4);c.quadraticCurveTo(x-arm+4,y+arm-6,x,y+arm+4);c.quadraticCurveTo(x+arm-4,y+arm-6,x+arm-8,y-4);c.stroke()}
      c.lineCap='butt';
    }
    if(f-top>6){
      c.fillStyle=ink;c.fillRect(x-6,top-4,12,f-top);c.fillStyle='#33425a';c.fillRect(x-4,top-4,8,f-top);c.fillStyle='#7f91a4';c.fillRect(x-3,top-4,1.5,f-top);
      poly(c,brass,ink,1.6,x-8,top,x+8,top,x+6,top+7,x-6,top+7);
    }
    poly(c,'#2a344a',ink,2,x-9,f-13,x+9,f-13,x+27,f-3,x+27,f,x-27,f,x-27,f-3);
    rule(c,'#c08c58',1.3,x-9,f-12,x+9,f-12);rule(c,'#53e6ff99',1.4,x-20,f-3.5,x+20,f-3.5);
  }
  function lampArt(){
    return sprite('lamp',120,150,g=>{
      g.translate(60,70);
      poly(g,navy,ink,3,-34,-34,34,-34,24,-56,-24,-56);poly(g,ramp(g,-40,0,40,0,'#4a2830','#f1b765','#6e3a30'),ink,2,-41,-34,41,-34,37,-25,-37,-25);
      poly(g,ramp(g,0,-25,0,34,'#ffeeb2','#ffb653','#c04f2a'),ink,2.5,-30,-25,30,-25,24,34,-24,34);
      for(const x of [-15,0,15])rule(g,'#5b2a28',2.4,x,-25,x*.8,34);
      poly(g,ramp(g,-40,0,40,0,'#4a2830','#f1b765','#6e3a30'),ink,2,-32,34,32,34,22,50,-22,50);
      poly(g,brass,ink,1.6,-5,-56,5,-56,0,-72);disc(g,0,58,5,brass,ink,1.6);
    });
  }
  function slabArt(w){
    return sprite('slab-'+Math.round(w),w,60,g=>{
      g.fillStyle=ramp(g,0,0,0,44,'#fff7d8f5','#ffcf7ec4','#ff9e4a50','#ff8a3a00');
      g.fillRect(0,4,w,44);
      for(let x=0;x<w;x+=34){
        poly(g,(x/34)%2?'#fff5d640':'#ffb65a3d',null,0,x,5,min(w,x+34),5,min(w,x+17),40);
        rule(g,'#fff6d6a0',1,x,5,min(w,x+17),40);
      }
      g.fillStyle='#fffdf0';g.fillRect(0,2,w,3.4);g.fillStyle=brass;g.fillRect(0,0,w,2);
      for(const x of [0,w-10]){poly(g,brass,ink,1.4,x,-1,x+10,-1,x+10,12,x+5,18,x,12)}
    });
  }
  function lightArt(c,s,q,b,cam,t){
    const xs=[b.lamp.x,...b.mirrors.map(m=>m.x),...b.decks.map(r=>r.x)],lo=min(...xs),hi=max(...xs,...b.decks.map(r=>r.x+r.w));
    if(!seen(cam,lo,hi))return;
    // Unlit floors stay legible as dust caught in a pale outline.
    for(const r of b.decks){
      if(!seen(cam,r.x,r.x+r.w,20))continue;
      if(r.goneUntil){
        const n=b.mirrors.length-b.reach,near=.34+.13*sin(t*2.4+r.x*.01);
        // The floor to come: its upper edge in soft light, a fainter one below.
        const ghost=n?'#ffd48d':aqua;c.globalAlpha=near*.34;c.fillStyle=ghost;c.fillRect(r.x+5,r.y+2,r.w-10,11);c.globalAlpha=.5+near;
        window.RainFeel?.beam(c,r.x,r.y+2,r.x+r.w,r.y+2,ghost,.7,t*.4,1,true);c.globalAlpha=near;
        window.RainFeel?.beam(c,r.x+4,r.y+13,r.x+r.w-4,r.y+13,ghost,.3,t*.4+.5,.7,true);
        for(let i=0;i<4;i++){const u=(t*.17+i*.27+r.x*.001)%1;c.fillStyle=bone;c.globalAlpha=near*sin(PI*u);c.fillRect(r.x+r.w*(.12+.25*i),r.y+12-u*42,2,2)}
        c.globalAlpha=1;
      }else{
        const age=t-(r.litAt??-9),k=ease(age/.24),left=b.hold?r.lightAt+b.hold-t:9;
        const fade=left<1.3?.5+.5*sin(t*(13+14*(1.3-left))):1;
        c.save();c.globalAlpha=k*(.72+.28*fade);
        c.beginPath();c.rect(r.x+r.w*.5*(1-k),r.y-4,r.w*k,70);c.clip();
        c.drawImage(slabArt(r.w),r.x,r.y-2,r.w,60);c.restore();
        glow(c,r.x+r.w*.5,r.y+8,r.w*.62,'gold',.30*k*fade+.7*clamp(1-age*2.6));
        if(s.p.surface===r)glow(c,s.p.x,r.y+2,86,'white',.55);
        for(let i=0;i<5;i++){const u=(t*.42+i*.21)%1;c.globalAlpha=sin(PI*u)*.8*k;c.fillStyle=i%2?bone:amber;c.fillRect(r.x+r.w*((i*.37+.1)%1),r.y+26+u*60,2,5)}
        c.globalAlpha=1;
      }
    }
    // Lamp, then each mirror hands the ray on.
    const L=b.lamp;
    let px=L.x,py=L.y;
    for(let i=0;i<b.mirrors.length;i++){
      const m=b.mirrors[i],hit=i<=b.reach;
      if(hit)ray(c,px,py,m.x,m.y,30+4*sin(t*7+i),.62+.1*sin(t*3+i));
      px=m.x;py=m.y;
    }
    if(b.litAt>=0){
      const age=t-b.litAt;
      b.decks.forEach((r,i)=>{if(!r.goneUntil&&r.lightAt){
        const x=r.x+r.w*.5,flash=clamp(1-(t-r.litAt)*2.2);
        ray(c,px,py,x,r.y+4,20+26*flash,.20+.6*flash);
      }});
      glow(c,px,py,120+50*clamp(1-age),'white',.7);
    }
    stand(c,s,L,L.x,L.y,0);
    c.drawImage(lampArt(),L.x-60,L.y-70,120,150);glow(c,L.x,L.y+2,150,'gold',.75+.1*sin(t*5));
    b.mirrors.forEach((m,i)=>{
      const target=i+1<b.mirrors.length?b.mirrors[i+1]:{x:b.decks[0].x+b.decks[0].w*.5,y:b.decks[0].y};
      const turn=ease((t-m.at)/.32),rest=.62,to=atan2(target.y-m.y,abs(target.x-m.x))*.45;
      const a=m.on?mix(rest,to,turn)+.16*sin((t-m.at)*22)*Math.exp(-(t-m.at)*6):rest+.05*sin(t*1.7+i);
      stand(c,s,m,m.x,m.y,54);
      c.save();c.translate(m.x,m.y);c.rotate(a);c.scale(.78,1);c.drawImage(mirrorArt(),-75,-75,150,150);c.restore();
      if(m.on)glow(c,m.x,m.y,92,'white',.62);
      else{
        const k=(t*.8+i*.4)%1,near=clamp(1-abs(s.p.x-m.x)/620);
        glow(c,m.x,m.y,64+8*sin(t*4),'ice',.42);
        c.globalAlpha=(1-k)*(.35+.6*near);disc(c,m.x,m.y,46+34*k,null,aqua,2.4);c.globalAlpha=1;
        // A blade glint across the glass: this wants to be struck.
        const g=((t*.55+i*.3)%1)*2.2-.6;
        if(g>-.2&&g<1.2){c.save();c.beginPath();c.ellipse(m.x,m.y,27,35,a,0,TAU);c.clip();c.globalAlpha=.85;rule(c,'#ffffff',6,m.x-50+g*90,m.y+44,m.x-18+g*90,m.y-44);c.restore()}
      }
    });
  }
  /* An iron column for decks that would otherwise hang from the sky. Decks
     stacked over one another share it; a cyan seam runs up its side. */
  function mast(c,a,to,t){
    const x=a.mast,y=a.y+12,h=to-y;
    if(h<8)return;
    const shaftArt=sprite('mast',64,240,g=>{
      g.fillStyle=ink;g.fillRect(19,0,26,240);g.fillStyle=ramp(g,20,0,44,0,'#131b30','#56667a','#33425a','#0d1428');g.fillRect(21,0,22,240);
      g.fillStyle='#0a1022';g.fillRect(29,0,6,240);
      for(let v=0;v<240;v+=60){g.fillStyle='#0d1428';g.fillRect(16,v+6,32,12);g.fillStyle=ramp(g,17,0,47,0,'#4b3a3a','#b07f55','#5a4038');g.fillRect(17,v+7,30,9);for(const u of [20,42])disc(g,u,v+11.5,1.7,'#e8c08a',null);
        rule(g,'#7b8b9c',1.3,29,v+22,35,v+38);rule(g,'#7b8b9c',1.3,35,v+38,29,v+54)}
      for(let i=0;i<34;i++){g.globalAlpha=.12+.3*hash(i*3.7);g.fillStyle=i%3?'#0a1022':'#8a4a30';g.fillRect(21+20*hash(i*5.1),240*hash(i*7.7),1.2+1.6*hash(i),7+26*hash(i*2.3))}
      g.globalAlpha=1;
    },1.5);
    for(let v=0;v<h;v+=240){const part=min(240,h-v);c.drawImage(shaftArt,0,0,96,part*1.5,x-32,y+v,64,part+.4)}
    c.globalAlpha=.62+.2*sin(t*1.7+x);c.fillStyle='#53e6ff';c.fillRect(x-.8,y+26,1.6,max(0,h-26));c.globalAlpha=1;
    // Raking struts take the deck; a cable droops along one of them.
    const l=max(20,min(a.w*.36,x-a.x-10)),r=max(20,min(a.w*.36,a.x+a.w-x-10));
    for(const [d,w] of [[-1,l],[1,r]]){
      c.lineWidth=9;c.strokeStyle=ink;c.beginPath();c.moveTo(x+d*9,y+62);c.quadraticCurveTo(x+d*w*.35,y+22,x+d*w,y+5);c.stroke();
      c.lineWidth=5;c.strokeStyle='#3c4b61';c.stroke();c.lineWidth=1.2;c.strokeStyle='#93a5b3';c.stroke();
    }
    c.lineWidth=2.4;c.strokeStyle='#101729';c.beginPath();c.moveTo(x+r,y+6);c.quadraticCurveTo(x+r*.6,y+58,x+12,y+92);c.stroke();
    glow(c,x,y+30,46,'ice',.32);
  }
  function shardArt(){
    return sprite('shards',256,64,g=>{
      for(let i=0;i<8;i++){
        const x=16+i*32,a=hash(i)*TAU;
        g.save();g.translate(x,32);g.rotate(a);
        poly(g,ramp(g,-12,-12,12,12,'#f1ffff','#77dbe8c0','#226a8e90'),'#eaffff',1.2,-13+6*hash(i+3),-9,4,-15+5*hash(i+7),13,3,2,14-5*hash(i+5),-9,7);
        g.restore();
      }
    });
  }
  /* The great glasshouse front: the wall beside the climb is one enormous
     tulip window, lit from inside until the roof comes down. */
  function atriumArt(n){
    return sprite('atrium'+n,560,370,g=>{
      g.fillStyle='#10182b';g.fillRect(0,0,560,370);
      const tones=[['#0d3b52','#1c7f8d','#0a2a45'],['#123a4a','#2b9a92','#0d2f49'],['#25204a','#7a4a9c','#151d3d']];
      const cols=4,rows=3,cw=132,ch=112;
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
        const x=18+i*cw,y=14+j*(ch+6),k=(i+j+n)%3;
        g.save();g.beginPath();g.rect(x,y,cw-6,ch);g.clip();
        g.fillStyle=ramp(g,x,y,x+cw,y+ch,...tones[k]);g.fillRect(x,y,cw,ch);
        for(let s=0;s<16;s++){
          const a=hash(s*3+i*7+j*13+n)*cw,b=hash(s*5+i*3+j*11)*ch;
          g.globalAlpha=.10+.2*hash(s+i+j);g.fillStyle=['#8ef4ea','#ffb857','#f06a78','#062036'][s%4];
          g.beginPath();g.moveTo(x+a,y+b);g.lineTo(x+a+46,y+b-20);g.lineTo(x+a+30,y+b+40);g.fill();
        }
        g.globalAlpha=1;g.restore();
      }
      // One tulip fills each storey, petals across the glazing bars.
      g.save();g.translate(276,216);
      for(const d of [-1,1]){
        g.save();g.scale(d,1);
        g.globalAlpha=.9;g.fillStyle=ramp(g,0,-150,0,60,'#ffb06a','#dc3f52','#6d1a37');
        g.beginPath();g.moveTo(0,64);g.bezierCurveTo(70,58,104,-10,66,-132);g.bezierCurveTo(52,-92,24,-70,0,-52);g.closePath();g.fill();
        g.lineWidth=5;g.strokeStyle='#141226';g.stroke();g.lineWidth=1.6;g.strokeStyle='#e7a65b';g.stroke();
        g.fillStyle=ramp(g,40,60,220,-20,'#1a6d68','#4fc7a6');
        g.beginPath();g.moveTo(6,130);g.bezierCurveTo(90,120,170,60,206,-40);g.bezierCurveTo(130,-6,60,50,6,96);g.closePath();g.fill();
        g.lineWidth=5;g.strokeStyle='#141226';g.stroke();g.lineWidth=1.4;g.strokeStyle='#e7a65b';g.stroke();g.restore();
      }
      g.fillStyle=ramp(g,0,-160,0,60,'#ffe1a0','#f2704f','#8d2140');
      g.beginPath();g.moveTo(0,-168);g.bezierCurveTo(48,-90,44,10,0,58);g.bezierCurveTo(-44,10,-48,-90,0,-168);g.closePath();g.fill();
      g.lineWidth=5;g.strokeStyle='#141226';g.stroke();g.lineWidth=1.6;g.strokeStyle='#ffd48d';g.stroke();
      rule(g,'#141226',9,0,60,0,154);rule(g,'#3fae92',4,0,60,0,154);g.restore();
      // Riveted iron over the glass.
      for(let i=0;i<=cols;i++){const x=15+i*cw;rule(g,'#0b0f20',9,x,0,x,370);rule(g,'#7a5a4a',2,x-2,0,x-2,370);for(let y=10;y<370;y+=30)disc(g,x,y,1.8,'#c89868',null)}
      for(let j=0;j<=rows;j++){const y=11+j*(ch+6);rule(g,'#0b0f20',j?6:14,0,y,560,y);rule(g,'#7a5a4a',1.6,0,y-2,560,y-2)}
      g.fillStyle='#0a123066';g.fillRect(0,0,560,370);g.fillStyle=ramp(g,0,0,560,0,'#050a1a00','#050a1a40','#050a1ae8');g.fillRect(0,0,560,370);
    },1.4);
  }
  function atriumFront(c,s,q,f,cam,t){
    if(!f.wall||!seen(cam,f.x0-60,f.x1+600))return;
    const lift=s.p.frameLift||0;
    for(let n=0,y=f.y1+96;y<f.y0+300;n++,y+=370){
      if(y+lift>740||y+370+lift<-20)continue;
      c.drawImage(atriumArt(n%2),f.x1,y,560,370);
      glow(c,f.x1+276,y+190,210,n%2?'rose':'gold',.26+.05*sin(t*.9+n));
    }
    // Slender ribs carry the panes on the open side.
    for(const x of [f.x0-26]){rule(c,ink,16,x,max(f.y1-40,-lift-20),x,min(f.y0,740-lift));rule(c,'#80584a',3,x-4,max(f.y1-40,-lift-20),x-4,min(f.y0,740-lift))}
  }
  function fallArt(c,s,q,f,cam,t){
    atriumFront(c,s,q,f,cam,t);
    if(!seen(cam,f.x0,f.x1))return;
    const lift=s.p.frameLift||0,w=f.x1-f.x0;
    if(f.active){
      const y=f.done?f.y1:f.front,age=f.done?t-f.topAt:0;
      if(!f.done){
        // The breaking front: dust and light boiling up the well.
        c.globalAlpha=.8;c.fillStyle=ramp(c,0,y-90,0,y+260,'#7ff2ff00','#8df3ff38','#2a7ea322','#08142a00');c.fillRect(f.x0,y-90,w,350);c.globalAlpha=1;
        for(let i=0;i<7;i++)glow(c,f.x0+w*((i*.618+.05)%1),y+20+22*sin(t*5+i*2),70+30*sin(t*3+i),'ice',.34);
      }
      if(age<2.6){
        const art=shardArt(),n=f.done?64:44,top=f.done?f.y1:y;
        for(let i=0;i<n;i++){
          const h=hash(i*3.1),v=560+420*hash(i*7.7),span=f.done?1500:900;
          const u=f.done?age*v-300*hash(i*1.9):((t*v+h*span*3)%span),yy=top+u-20;
          if(yy+lift<-40||yy+lift>760||f.done&&u<0)continue;
          const x=f.x0+w*hash(i*5.3)+18*sin(t*2+i),k=.45+.65*hash(i*2.2);
          c.save();c.translate(x,yy);c.rotate(t*(2+4*h)*(i%2?1:-1)+i);c.scale(k,k*(.35+.65*abs(cos(t*5+i))));
          c.globalAlpha=f.done?clamp(2.4-age):.85*clamp(1.15-u/span);
          c.drawImage(art,(i%8)*64,0,64,128,-16,-32,32,64);c.restore();
        }
        c.globalAlpha=1;
      }
    }
    if(f.done&&t-f.topAt<1.4){const k=(t-f.topAt)/1.4;glow(c,(f.x0+f.x1)/2,f.y1,300+700*ease(k),'white',.8*(1-k))}
  }
  // Water is painted three times over and cross-faded, so the crest churns
  // without costing more than two images a frame.
  const WAVE=[820,400,410,150];
  function waveLine(u){
    // Height of the crest, 0..1, for u from -1 (city side) to 1 (sea side).
    return u<-.26?Math.pow(clamp((u+1)/.74),3.4)*.42:u<.03?.42+.58*sin(PI/2*clamp((u+.26)/.29)):Math.pow(.5+.5*cos(PI*clamp((u-.03)/.97)),1.25);
  }
  function waveArt(n){
    return sprite('wave'+n,WAVE[0],WAVE[1],g=>{
      const [w,h,cx,rise]=WAVE,base=rise+14,at=u=>[cx+u*390,base-waveLine(u)*rise+3*sin(u*21+n*2.1)*(1-abs(u))];
      const trace=()=>{g.beginPath();g.moveTo(cx-390,h);for(let i=0;i<=90;i++)g.lineTo(...at(i/45-1));g.lineTo(cx+390,h);g.closePath()};
      trace();g.fillStyle=ramp(g,0,base-rise,0,h,'#3d8794ee','#1a4f6cee','#0c2b4be6','#0819349c','#07142b00');g.fill();
      g.save();trace();g.clip();
      // Long brush strokes follow the face of the water.
      for(let i=0;i<150;i++){
        const u=-.42+1.3*hash(i*3.7+n),d=Math.pow(hash(i*5.1),1.5)*190+5,[x,y]=at(u),l=40+110*hash(i*2.3);
        g.globalAlpha=(.1+.4*hash(i*9.7))*clamp(1.15-d/200);
        g.strokeStyle=['#a9dcdc','#3f98a6','#081f3a','#2a7088','#ffb765'][i%7===0?4:i%4];g.lineWidth=.8+2.4*hash(i*7.7);
        g.beginPath();g.moveTo(x-l*.5,y+d+l*.10);g.quadraticCurveTo(x,y+d-7-5*hash(i),x+l*.6,y+d+l*.26);g.stroke();
      }
      g.globalAlpha=.55;g.fillStyle=ramp(g,cx-130,0,cx+40,0,'#04162b00','#04162b99','#04162b00');g.fillRect(cx-130,base-rise*.72,170,210);
      g.restore();g.globalAlpha=1;
      // Torn foam: many soft flecks, thick along the lip and thinning behind.
      for(let i=0;i<900;i++){
        const v=Math.pow(hash(i*1.31+n*17),1.7),lip=i%5<3,u=lip?-.29+.34*hash(i*4.3+n):-.05+.85*v;
        const [x,y]=at(u),spread=lip?26*(hash(i*6.1)+hash(i*8.3)-.72):14*hash(i*6.1);
        const r=(lip?1+4.6*Math.pow(hash(i*2.9),3):.8+1.8*hash(i*2.9));
        g.globalAlpha=(lip?.45+.5*hash(i*7.1):.5*(1-v))*1;
        g.fillStyle=hash(i*3.3)>.9?'#ffdfb4':hash(i*3.9)>.5?'#dbe6e6':'#8fb9c2';
        g.beginPath();g.ellipse(x-(lip?14*hash(i*5.7):0),y+spread,r*1.5,r,.4,0,TAU);g.fill();
      }
      // Ribbons of foam pulled up the hollow face.
      g.lineCap='round';
      for(let i=0;i<26;i++){
        const u=-.33+.27*hash(i*2.7+n),[x,y]=at(u);
        g.globalAlpha=.25+.35*hash(i*4.4);g.strokeStyle='#e4fffb';g.lineWidth=1+1.6*hash(i);
        g.beginPath();g.moveTo(x-6,y+4);g.quadraticCurveTo(x-22,y+34+20*hash(i),x-14-30*hash(i*6),y+62+46*hash(i*3));g.stroke();
      }
      g.globalAlpha=1;
      // Both flanks melt into the harbour instead of ending on an edge.
      g.globalCompositeOperation='destination-in';g.fillStyle=ramp(g,0,0,w,0,'#0000','#000c','#000f','#000f','#000f','#000c','#0000');g.fillRect(0,0,w,h);
      g.fillStyle=ramp(g,0,0,0,h,'#000f','#000f','#000f','#000b','#0000');g.fillRect(0,0,w,h);
      g.globalCompositeOperation='source-over';
    },1.5);
  }
  function swellArt(c,s,q,w,cam,t,front){
    if(!w.size||!seen(cam,w.crest-420,w.crest+420))return;
    const x=w.crest,k=w.size*1.08/WAVE[3],beat=t*3.2,n=floor(beat),mixed=ease(beat-n);
    const draw=(i,a,dx,ky)=>{
      c.globalAlpha=a;const h=WAVE[1]*k*ky,top=w.y-(WAVE[3]+14)*k*ky+34*(1-k)*0;
      c.drawImage(waveArt(((i%3)+3)%3),x-WAVE[2]+dx,top,WAVE[0],h);
    };
    if(!front){draw(n+1,.55,64,1.1);c.globalAlpha=1;return}
    draw(n,1,0,1);draw(n+1,mixed,0,1);
    for(let i=0;i<34;i++){
      const u=(t*1.5+i*.237)%1,v=hash(i*3.3);
      c.globalAlpha=(1-u)*.9;c.fillStyle=i%4?'#e8fffb':'#9fe9e4';
      const r=1.2+2.4*v*(1-u*.5);
      c.beginPath();c.arc(x-84-170*u*(.3+v)+70*v,w.y-w.size*(.72+.45*v)-100*u+200*u*u,r,0,TAU);c.fill();
    }
    c.globalAlpha=1;
  }
  function buoyArt(c,w,t){
    // The bell buoy at the mouth of each reach swings before a wave enters.
    const c0=crest(w,t),warn=c0.u>w.period-1.1||c0.u<.5,a=(warn?.34:.1)*sin(t*(warn?9:2.2));
    c.save();c.translate(w.x1+26,w.y+30+6*sin(t*1.8));c.rotate(a*.5);
    poly(c,ramp(c,-30,0,30,0,'#4d1722','#e14a3b','#6b1e27'),ink,3,-32,0,32,0,22,30,-22,30);
    rule(c,ink,6,-22,0,-8,-74);rule(c,ink,6,22,0,8,-74);rule(c,brass,2,-22,0,-8,-74);rule(c,brass,2,22,0,8,-74);
    c.save();c.translate(0,-60);c.rotate(a*2);poly(c,brass,ink,2,-9,0,-14,24,14,24,9,0,0,-8);disc(c,0,27,4,copper,ink,1.5);c.restore();
    disc(c,0,-84,8,warn?'#ff5a41':'#8c3130',ink,2);if(warn)glow(c,0,-84,96,'rose',.6+.4*sin(t*18));
    c.restore();
  }
  function lighthouseArt(c,s,q,cam,t){
    const b=q.beacon;
    if(!seen(cam,b.x-1500,b.x+1500))return;
    const lit=q.calm,y=b.y;
    const dome=sprite('lantern-room',260,260,g=>{
      g.translate(130,150);
      poly(g,ramp(g,-100,0,100,0,'#3a2430','#c8a184','#5a4453'),ink,3,-104,70,104,70,92,92,-92,92);
      for(let x=-96;x<=96;x+=16){rule(g,ink,4,x,70,x,38);rule(g,brass,1.6,x,70,x,38)}
      rule(g,ink,6,-100,38,100,38);rule(g,brass,2.4,-100,38,100,38);
      poly(g,'#0f2238c0',ink,3,-58,70,58,70,58,-44,-58,-44);
      // The great lens: rings of cut glass around a cold wick.
      g.fillStyle=ramp(g,-40,0,40,0,'#12304a','#5fa9b4','#d7f6ee','#5fa9b4','#12304a');g.beginPath();g.ellipse(0,10,34,46,0,0,TAU);g.fill();g.lineWidth=3;g.strokeStyle=ink;g.stroke();
      for(let i=1;i<6;i++){g.lineWidth=1.6;g.strokeStyle=i%2?'#f2fffa':'#3a7d8e';g.beginPath();g.ellipse(0,10,34*sin(i*PI/6),46-i,0,0,TAU);g.stroke();rule(g,'#c98a4d',1.4,-33,10+(i-3)*15,33,10+(i-3)*15)}
      disc(g,0,10,8,'#ffb65a',ink,2);
      for(const x of [-58,-29,0,29,58])rule(g,ink,6,x,70,x,-44);for(const x of [-58,-29,0,29,58])rule(g,'#c98a4d',2,x,70,x,-44);
      rule(g,'#c98a4d',2,-58,12,58,12);
      poly(g,ramp(g,-60,-60,60,-60,'#5d1f28','#d75540','#742a30'),ink,3,-70,-44,-52,-74,-20,-96,20,-96,52,-74,70,-44);
      rule(g,'#ffc48a',2,-60,-50,-44,-74,-16,-90);disc(g,0,-104,8,brass,ink,2);rule(g,ink,4,0,-112,0,-138);rule(g,brass,1.6,0,-112,0,-138);
    });
    if(lit>.01)for(const d of [0,PI]){
      const a=t*.9+d,k=cos(a);
      ray(c,b.x,y,b.x+1500*k,y+46*sin(a)-30,60+170*abs(k),lit*(.25+.5*abs(k)));
    }
    c.drawImage(dome,b.x-130,y-150,260,260);
    if(lit>.01){glow(c,b.x,y,250,'white',lit);glow(c,b.x,y,520,'gold',lit*.5)}
    else{
      const near=clamp(1-abs(s.p.x-b.x)/420)*clamp(1-abs(s.p.y-y-80)/500),k=(t*.8)%1;
      glow(c,b.x,y,60,'gold',.3+.1*sin(t*9));
      c.globalAlpha=(1-k)*(.25+.7*near);disc(c,b.x,y,40+38*k,null,amber,2.6);c.globalAlpha=1;
    }
  }
  function gustArt(c,q,g,cam,t){
    if(g.power<.03||!seen(cam,g.x0,g.x1))return;
    c.lineCap='round';
    for(let i=0;i<26;i++){
      const v=900+500*hash(i),w=g.x1-g.x0,u=((t*v*g.dir+hash(i*3)*w)%w+w)%w;
      const x=g.x0+u,y=g.y0+(g.y1-g.y0)*hash(i*9.1)+18*sin(t*3+i),l=60+90*hash(i*2.7);
      if(x<cam-160||x>cam+1440)continue;
      c.globalAlpha=g.power*(.18+.4*hash(i*4.1));c.strokeStyle=i%4?'#c8f4ff':bone;c.lineWidth=1+2*hash(i);
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-g.dir*l*.5,y-7,x-g.dir*l,y+4);c.stroke();
    }
    c.globalAlpha=1;
  }
  // Night, rain and forty winters, brushed over anything already painted.
  function weather(g,x,y,w,h,seed){
    g.save();g.globalCompositeOperation='source-atop';
    g.fillStyle=ramp(g,0,y,0,y+h,'#2a214c70','#1c2a5480','#141d42a0');g.fillRect(x,y,w,h);
    for(let i=0;i<w*h/900;i++){
      const a=x+w*hash(i*1.7+seed),b=y+h*hash(i*2.9),l=8+46*hash(i*5.3)**2;
      g.globalAlpha=.05+.17*hash(i*3.3);g.strokeStyle=['#0a1024','#6b3a2c','#a9d2d6','#101a36'][i%4];g.lineWidth=.6+2.2*hash(i*7.1);
      g.beginPath();g.moveTo(a,b);
      if(i%3)g.lineTo(a+2*hash(i)-1,b+l);else g.quadraticCurveTo(a+l,b-2,a+l*2.2,b+2*hash(i*2));
      g.stroke();
    }
    // Rust blooms and lamplight caught on wet paint.
    for(let i=0;i<w/16;i++){
      const a=x+w*hash(i*9.1+seed),b=y+h*(.45+.5*hash(i*4.7)),r=5+17*hash(i*3.1),q=g.createRadialGradient(a,b,0,a,b,r);
      q.addColorStop(0,i%3?'#7a35226b':'#ffbf7048');q.addColorStop(1,i%3?'#7a352200':'#ffbf7000');g.globalAlpha=1;g.fillStyle=q;g.fillRect(a-r,b-r,r*2,r*2);
    }
    g.restore();g.globalAlpha=1;
  }
  /* A Bosphorus steamer, painted whole. Her waterline is let down a little so
     the sea can cover it; `HULL` maps the painting onto world units. */
  const portrait=typeof Image==='undefined'?null:new Image();
  if(portrait)portrait.src=window.RainTextures?.['last-ferry.webp']||'rain/art/last-ferry.webp';
  const HULL={w:1650,h:650,deck:484};
  function vesselArt(){
    if(!portrait?.complete||!portrait.naturalWidth)return null;
    return sprite('vessel',HULL.w,HULL.h,g=>{
      const k=HULL.w/portrait.naturalWidth,row=526;
      g.drawImage(portrait,0,0,portrait.naturalWidth,row,0,0,HULL.w,row*k);
      g.drawImage(portrait,0,row,portrait.naturalWidth,portrait.naturalHeight-row-4,0,row*k-.5,HULL.w,HULL.h-row*k);
      // The street's own dusk over the cream paint, deepest at the waterline.
      g.globalCompositeOperation='source-atop';
      g.fillStyle=ramp(g,0,0,0,HULL.h,'#1c1a4622','#1c1a4634','#090d24c8');g.fillRect(0,0,HULL.w,HULL.h);
      weather(g,0,150,HULL.w,HULL.h-150,HULL.w);
    },1.1);
  }
  /* The moored sister rides low: her saloon roof is the street. The lower
     cabin is folded away so hull and water still show under the deck, and the
     walking edge is wet timber from the painted ferry sheet. */
  const timber=typeof Image==='undefined'?null:new Image();
  if(timber)timber.src=window.RainTextures?.['z-ferrydeck.webp']||'rain/art/z-ferrydeck.webp';
  const LOW={w:1650,h:530,deck:272,x:44};
  function mooredArt(w){
    if(!portrait?.complete||!portrait.naturalWidth||!timber?.complete||!timber.naturalWidth)return null;
    return sprite('moored',LOW.w,LOW.h,g=>{
      const n=portrait.naturalWidth,k=LOW.w/n,y=LOW.deck,x=LOW.x;
      for(const [a,b,to,h] of [[483,567,393*k-.5,LOW.h-393*k],[0,393,0,393*k]])g.drawImage(portrait,0,a,n,b-a,0,to,LOW.w,h);
      g.globalCompositeOperation='source-atop';
      g.fillStyle=ramp(g,0,0,0,LOW.h,'#1c1a4630','#1c1a4626','#090d24b8');g.fillRect(0,0,LOW.w,LOW.h);
      g.globalCompositeOperation='source-over';
      // Guard rail along the far side, with a brass cap.
      for(let u=x+8;u<x+w-250;u+=62){rule(g,ink,5,u,y,u,y-45);rule(g,'#b9b7ae',2,u-.6,y,u-.6,y-45)}
      for(const [d,q,m] of [[45,5.5,'#c08a50'],[29,3.4,'#8f979d'],[14,3.4,'#8f979d']]){rule(g,ink,q,x+4,y-d,x+w-252,y-d);rule(g,m,q*.45,x+4,y-d-.5,x+w-252,y-d-.5)}
      // Deck edge: timber, a lit lip, then a steel gutter in its own shadow.
      const lip=30;
      for(let u=0;u<w;u+=1200){const q=min(1200,w-u);g.drawImage(timber,60,1,q,33,x+u,y-1,q+.4,lip)}
      g.fillStyle='#6a2a1866';g.fillRect(x,y,w,lip);g.fillStyle=ramp(g,0,y,0,y+lip,'#ffb46a30','#0a061400','#0a061488');g.fillRect(x,y,w,lip);
      for(let u=24,i=0;u<w;u+=58+30*hash(i*3.1),i++)rule(g,'#1b0f16b0',1.5,x+u,y+2,x+u-2,y+lip-4);
      g.fillStyle='#ffd9a0';g.fillRect(x,y-1,w,2.2);g.fillStyle='#ffe9c42e';g.fillRect(x,y+1.2,w,5);
      g.fillStyle=ink;g.fillRect(x-3,y+lip-2,w+6,9);g.fillStyle='#46566d';g.fillRect(x-1,y+lip-1,w+2,2);
      g.fillStyle=ramp(g,0,y+lip+7,0,y+lip+34,'#060918b8','#06091800');g.fillRect(x-8,y+lip+7,w+16,27);
      for(const u of [x-4,x+w-8]){g.fillStyle=ink;g.fillRect(u,y-3,12,lip+10);g.fillStyle='#a8713f';g.fillRect(u+2,y-1,8,lip+5)}
      for(let i=0;i<46;i++){const u=x+w*hash(i*7.3),l=5+17*hash(i*2.9);rule(g,'#a9d8dc66',1.1,u,y+lip+6,u,y+lip+6+l)}
    },1.2);
  }
  function steamerArt(c,s,f,cam,t){
    const b=f.deck,x=b.x,y=b.y,w=b.w;
    if(!seen(cam,x-80,x+1660))return;
    const art=mooredArt(w);if(!art)return;
    c.drawImage(art,x-LOW.x,y-LOW.deck,LOW.w,LOW.h);
    for(let i=0;i<7;i++)glow(c,x+90+i*142,y+62,78,'gold',.26+.04*sin(t*(1.1+i*.3)+i));
    glow(c,x+1026,y+20,64,'gold',.34);glow(c,x+1012,y-268,40,'rose',.5+.3*sin(t*3));
    // Neon tucked under the gutter: it draws the edge and wets the hull.
    const beat=.82+.1*sin(t*2.1);
    c.globalAlpha=beat;c.fillStyle='#8ffaf0';c.fillRect(x,y+36,w,3);c.globalAlpha=1;
    for(let i=0;i<11;i++)glow(c,x+50+i*(w-100)/10,y+40,86,'ice',.3*beat);
    // The timetable, bolted to the hull below the saloon.
    const u0=x+300,v=y+112;
    c.save();c.beginPath();c.rect(u0,v,330,24);c.clip();c.fillStyle='#050b1aee';c.fillRect(u0,v,330,24);
    c.font='bold 16px monospace';c.textBaseline='middle';c.fillStyle='#ffb24a';
    const line='SON VAPUR 05:47   \u2022   \u00DCSK\u00DCDAR   \u2022   ',step=c.measureText(line).width;
    for(let u=-((t*46)%step);u<340;u+=step)c.fillText(line,u0+4+u,v+13);
    c.globalAlpha=.35;c.fillStyle='#050b1a';for(let u=0;u<330;u+=3)c.fillRect(u0+u,v,1,24);c.restore();
    c.lineWidth=2;c.strokeStyle='#7a5a3c';c.strokeRect(u0,v,330,24);
    // Stern line to the quay, slack and dripping.
    for(const [a,d,h] of [[x-10,-70,40]]){c.lineWidth=6;c.strokeStyle=ink;c.beginPath();c.moveTo(a,y+h);c.quadraticCurveTo(a+d*.5,y+h+46+4*sin(t),a+d,y+h+24);c.stroke();c.lineWidth=2.6;c.strokeStyle='#b98a5c';c.stroke()}
  }
  // The race, seen between the city and the quay.
  function behind(c,s,cam,t,shift){
    const q=s.sceneB,r=q&&!q.none&&q.race;
    if(!r||typeof document==='undefined')return;
    t=s.time;
    const k=.46,w=1500,x=640+(r.x-cam-640)*.52-w*k*.5,y=r.y+(shift||0)*.5+3*sin(t*1.1),speed=clamp(r.v/430);
    if(x>1500||x+w*k<-260)return;
    c.save();c.lineCap=c.lineJoin='round';
    for(let i=0;i<13;i++){
      const u=(t*.2+i/13)%1;c.globalAlpha=.42*(1-u)*clamp(u*6);
      disc(c,x+620*k-u*(50+230*speed)+10*sin(i*2+t),y-446*k-u*90-12*sin(u*4+i),(13+54*u)*k,i%3?'#39445c':'#584352',null);
    }
    c.globalAlpha=1;
    const art=vesselArt();if(art)c.drawImage(art,x-55*k,y-HULL.deck*k,HULL.w*k,HULL.h*k);
    for(let i=0;i<6;i++)glow(c,x+(230+i*165)*k,y-48*k,64,'gold',.3);
    glow(c,x+1555*k,y-300*k,30,'rose',.7);
    const yy=y+140*k;
    c.globalAlpha=.85;tile(c,foamArt(),600*k,64*k,x-10,x+(w+30)*k,yy-16*k,-t*60);
    for(let i=0;i<46;i++){
      const u=(t*(.35+speed*.5)+hash(i*3.3))%1,v=hash(i*6.1);
      c.globalAlpha=(1-u)*(.25+.6*speed);c.fillStyle=i%6?'#dff9f6':'#ffdcae';
      c.beginPath();c.ellipse(x-6-u*300*(.3+v),yy+5+9*v,3+5*v,1+1.3*v,0,0,TAU);c.fill();
    }
    // Her lights, drawn out over the swell.
    for(let i=0;i<9;i++){c.globalAlpha=.2+.12*sin(t*3+i);c.fillStyle='#ffb765';c.fillRect(x+(120+i*105)*k+3*sin(t*2+i),yy+8,9,34+10*sin(t*1.7+i*2))}
    c.restore();c.globalAlpha=1;
  }
  function seaArt(){
    return sprite('sea',900,240,g=>{
      // Night water in the dusk's own violet-blue: the painted strait goes on under it.
      g.fillStyle=ramp(g,0,0,0,240,'#1c205000','#1a1d4ab8','#121640d0','#0b0f30e0','#070b24f0');g.fillRect(0,0,900,240);
      for(let i=0;i<330;i++){
        const d=Math.pow(hash(i*3.1),1.35),x=900*hash(i*7.3),l=16+80*hash(i*2.2)*(.4+d);
        g.globalAlpha=(.12+.36*hash(i*5.9))*(1-.5*d);g.strokeStyle=['#7f88c0','#3a4288','#060a20','#ffb48a'][i%4===0?3:i%3];g.lineWidth=.8+2*hash(i*4.7)*(.5+d);
        for(const o of [-900,0,900]){g.beginPath();g.moveTo(x+o,10+d*222);g.quadraticCurveTo(x+l/2+o,7+d*222,x+l+o,10+d*222);g.stroke()}
      }
      g.globalAlpha=1;
    },1.2);
  }
  function foamArt(){
    return sprite('foam',600,64,g=>{
      for(let i=0;i<430;i++){
        const x=600*hash(i*3.7),y=40-22*Math.pow(hash(i*5.3),2)*(.5+.5*sin(x*TAU/200))+12*hash(i*1.9),r=.8+3.6*Math.pow(hash(i*7.9),3);
        g.globalAlpha=.3+.6*hash(i*2.3);g.fillStyle=hash(i*4.1)>.88?'#e0b98c':hash(i*4.9)>.5?'#c9d6d8':'#6f9fae';
        for(const o of [-600,0,600]){g.beginPath();g.ellipse(x+o,y,r*1.6,r,0,0,TAU);g.fill()}
      }
      g.globalAlpha=1;
    },1.5);
  }
  // Repeats a strip across a span, scrolled by the water rather than the hull.
  function tile(c,art,w,h,x0,x1,y,scroll){
    const o=((scroll%w)+w)%w;
    c.save();c.beginPath();c.rect(x0,y,x1-x0,h);c.clip();
    for(let x=floor((x0-o)/w)*w+o;x<x1;x+=w)c.drawImage(art,x,y,w+.5,h);
    c.restore();
  }
  function seaFront(c,s,q,cam,t){
    // Open water between the moored hulls and the piers.
    for(const [a,b] of q.sea){
      const x0=max(cam-20,a),x1=min(cam+1300,b);
      if(x1>x0){c.globalAlpha=.92;const y=588+3*sin(t*1.3),l=min(90,(b-a)/3);tile(c,seaArt(),900,240,max(x0,a+l),min(x1,b-l),y,-t*26);
        // Both ends dissolve into the open strait.
        for(let i=0;i<9;i++){c.globalAlpha=.092*(i+.5)*1.1;for(const e of [a+l*i/9,b-l*(i+1)/9])if(e<x1&&e+l/9>x0)tile(c,seaArt(),900,240,e,e+l/9+.3,y,-t*26)}
        c.globalAlpha=1}
    }
    for(const f of q.steamers){
      const b=f.deck,x0=max(cam-20,b.x-22),x1=min(cam+1300,b.x+1560);
      // Saloon lamps and deck neon, broken up by the swell along her side.
      if(x1>x0)for(let i=0;i<34;i++){
        const u=b.x+20+i*44+9*hash(i*3.7),v=(i*5)%4;if(u<x0-30||u>x1)continue;
        c.globalAlpha=(.2+.12*sin(t*1.9+i*1.7))*(1-v*.16);c.fillStyle=i%5===2?'#6fe9e4':'#ffb76a';
        c.fillRect(u+4*sin(t*1.3+i),b.y+158+v*11+2*sin(t*1.3),16+22*hash(i),2);
      }
      c.globalAlpha=1;
    }
  }
  function effects(c,q,t){
    for(const f of q.fx){
      const u=t-f.at;
      if(f.kind==='flare'&&u<.6){const k=u/.6;glow(c,f.x,f.y,(f.big?260:120)+(f.big?700:200)*ease(k),'white',(1-k)*.95);
        c.globalAlpha=1-k;for(let i=0;i<12;i++){const a=i*TAU/12+f.x;rule(c,i%2?bone:amber,3*(1-k)+.5,f.x+cos(a)*(30+110*k),f.y+sin(a)*(30+110*k),f.x+cos(a)*(52+190*k),f.y+sin(a)*(52+190*k))}c.globalAlpha=1}
      if(f.kind==='deck'&&u<.45){const k=u/.45;c.globalAlpha=1-k;c.fillStyle='#fff6d2';c.fillRect(f.x-f.w/2*ease(k*1.6),f.y-3-10*(1-k),f.w*ease(k*1.6),4);c.globalAlpha=1}
      if(f.kind==='shards'&&u<.95){
        const art=shardArt();
        for(let i=0;i<16;i++){
          const h=hash(i+f.x),x=f.x+(i/15-.5)*f.w+(h-.5)*90*u,y=f.y+6-70*h*u+1050*u*u*(.6+.5*hash(i*2));
          c.save();c.translate(x,y);c.rotate(u*(6*h-3)*3+i);const k=.55+.75*h;c.scale(k,k);c.globalAlpha=clamp(2.6-2.9*u);
          c.drawImage(art,(i%8)*64,0,64,128,-16,-32,32,64);c.restore();
        }
        c.globalAlpha=1;
      }
      if(f.kind==='spray'&&u<.7){
        for(let i=0;i<24;i++){
          const h=hash(i*1.7+f.x),a=-PI*(.15+.75*hash(i*3.9)),v=170+330*h;
          c.globalAlpha=clamp(1.4-2*u);disc(c,f.x+cos(a)*v*u,f.y+sin(a)*v*u+620*u*u,1.4+2.8*h,i%5?'#e6fffb':'#9fe9e4',null);
        }
        c.globalAlpha=1;
      }
    }
  }
  function draw(c,s,cam,t,layer){
    const q=s.sceneB;
    if(!q||q.none)return;
    c.save();c.lineJoin=c.lineCap='round';t=s.time;
    if(layer==='back'){
      if(q.beacon)lighthouseArt(c,s,q,cam,t);
      for(const w of q.swells)if(seen(cam,w.x0,w.x1+100)){swellArt(c,s,q,w,cam,t,false);if(!w.calmOnly)buoyArt(c,w,t)}
      for(const f of q.steamers)steamerArt(c,s,f,cam,t);
      for(const b of q.beams)lightArt(c,s,q,b,cam,t);
      for(const b of s.rides)if(b.sink&&b.wet>.02&&seen(cam,b.x,b.x+b.w))leak(c,b,t);
    }else{
      for(const f of q.falls)fallArt(c,s,q,f,cam,t);
      for(const w of q.swells)swellArt(c,s,q,w,cam,t,true);
      if(q.sea.length)seaFront(c,s,q,cam,t);
      for(const g of q.gusts)gustArt(c,q,g,cam,t);
      effects(c,q,t);
    }
    c.restore();
  }
  function leak(c,b,t){
    for(let i=0;i<14;i++){
      const u=(t*(.7+.5*hash(i))+i*.31)%1;
      c.globalAlpha=b.wet*(1-u);disc(c,b.x+b.w*hash(i*2.3),b.y+34-u*(30+34*b.wet),3+7*u,null,'#c9fff7',2);
    }
    c.globalAlpha=1;
  }
  window.RainScenesB={draw,behind,mast,crest};
})();
