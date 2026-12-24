/* Set pieces of the last three streets. The Forgotten Line: a tunnel that comes
   down behind a running ronin. The Black Arsenal: iron rivers, rolling shot and
   the great gun. The Emperor's Tomb: seven beacons and the storm they call. */
(() => {
  'use strict';
  const sim=window.RainSim,park=window.RainParkour||{};
  const {abs,min,max,sin,cos,PI,floor,exp,sqrt}=Math;
  const TAU=PI*2,clamp=(x,a=0,b=1)=>min(b,max(a,x)),ease=t=>(t=clamp(t),t*t*(3-2*t));
  const noise=n=>{const v=sin(n*127.1+311.7)*43758.5453;return v-floor(v)};
  const kit=()=>sim.kit||{};

  /* ---------- Shared contact ---------- */
  // Knees under a girder: a held Down, a dash or a deliberate slide.
  const low=(p,input)=>p.action==='dash'||p.pose==='crouch'||p.pose==='slide'||
    p.ground&&input.down&&!p.duration;
  function strike(s,dir,shove=0){
    const p=s.p,hp=p.hp;
    kit().hurt?.(s,dir);
    if(p.hp<hp&&shove){p.drift=dir*shove;p.vy=min(p.vy,-190)}
    return p.hp<hp;
  }
  function stagger(s,e,dir,time,push=240){
    if(e.boss||e.hp<=0||e.shiftTo!=null)return false;
    if(e.action==='stunned'&&e.duration-e.actionTime>time)return false;
    Object.assign(e,{action:'stunned',duration:time,actionTime:0,progress:0,vx:0,hitCombo:0,
      hitCrossCut:false,hitPlunge:false,hitPassCut:false,hitRiposte:false,hitAir:false,hitHigh:false,
      flash:.08,hitDir:dir,hitPower:Math.abs(push),hitAt:s.time,hitSource:'cargo',push:dir*push,sentry:null});
    return true;
  }

  /* ---------- 11: the falling tunnel ---------- */
  // level.collapse={x0,x1,from,speed}: starts at x0, ends at x1. The front only
  // ever follows. It never carries anyone, and it waits for a fallen runner.
  function collapseStep(s,dt){
    const q=s.level.collapse,p=s.p,a=s.fall||(s.fall={x:q.from,mode:'sleep',at:-9,stones:[],next:0,n:0,lastX:p.x});
    if(a.mode==='sleep'){
      if(p.x>q.x0&&p.x<q.x1){
        a.mode='run';a.at=s.time;a.next=s.time+1.2;a.x=max(a.x,p.x-760);
        s.emit('tunnelfall',{x:p.x-620,y:p.y-120,face:1});
      }
      a.lastX=p.x;return;
    }
    if(a.mode==='run'){
      // A rescue sets the runner back, so the front gives the ground again.
      if(a.lastX-p.x>90)a.x=min(a.x,p.x-540);
      const lead=p.x-a.x;
      a.x+=q.speed*(lead>1000?2.4:lead>700?1.3:lead<330?s.enemies.some(e=>e.hp>0&&abs(e.x-p.x)<260&&abs(e.y-p.y)<150)?.45:.8:1)*dt;
      if(p.x<a.x+22&&p.hp>0){strike(s,1,430);a.x-=470}
      if(s.time>=a.next){
        a.n++;a.next=s.time+1.25+.5*noise(a.n);
        const x=p.x+clamp(p.vx,120,520)*1.05+80*(noise(a.n+7)-.4);
        let y=null;for(const b of s.surfaces)if(!b.goneUntil&&!b.thin&&x>b.x&&x<b.x+b.w){y=park.deckY?park.deckY(b,x):b.y;break}
        if(y!==null&&x<q.x1-200)a.stones.push({x,y,at:s.time+.95,made:s.time,n:a.n});
      }
      for(let i=s.enemies.length-1;i>=0;i--){const e=s.enemies[i];if(!e.boss&&e.x<a.x-120&&e.x>q.from)s.enemies.splice(i,1)}
      if(a.x>=q.x1){a.x=q.x1;a.mode='shut';a.at=s.time;s.emit('tunnelstop',{x:q.x1,y:p.y-60,face:1})}
    }else if(p.x<q.x1+30&&p.x>q.x1-400){p.x=q.x1+30;p.vx=max(0,p.vx)}
    for(let i=a.stones.length-1;i>=0;i--){
      const o=a.stones[i];
      if(!o.hit&&s.time>=o.at){
        o.hit=true;s.emit('rockfall',{x:o.x,y:o.y,face:1});
        if(abs(p.x-o.x)<58&&p.y>o.y-150&&p.y<o.y+40)strike(s,sign(p.x-o.x),240);
        for(const e of s.enemies)if(abs(e.x-o.x)<70&&abs(e.y-o.y)<70)stagger(s,e,sign(e.x-o.x),1.3);
      }
      if(s.time-o.at>1.4)a.stones.splice(i,1);
    }
    a.lastX=p.x;
  }

  /* ---------- 12: the foundry ---------- */
  // level.molten=[{x0,x1,y}] · level.pours=[{x,w,y0,y1,every,on,phase}]
  // level.guns=[{x,y,x0,every,speed,phase}] · level.cannon={x,y,tx,ty,apex,time}
  function moltenStep(s,dt){
    const p=s.p;
    for(const m of s.level.molten){
      if(p.x<m.x0||p.x>m.x1||p.y<m.y+14||p.hook)continue;
      // The heat throws a body clear; the second leap is back in hand.
      const burnt=strike(s,p.x<(m.x0+m.x1)/2?1:-1);
      Object.assign(p,{y:m.y+8,vy:-1120,liftScale:1,ground:false,surface:null,airJump:true,airDash:true,jumpTime:0,secondJump:false,wall:0});
      if(p.park)p.park=null;
      s.emit('scald',{x:p.x,y:m.y,face:p.face,hurt:burnt});
    }
  }
  const pourPhase=(q,t)=>{const u=((t+q.phase)%q.every+q.every)%q.every,off=q.every-q.on;return u<off?{on:false,warn:clamp(1-(off-u)/.95),u:0}:{on:true,warn:1,u:(u-off)/q.on}};
  function pourStep(s,dt){
    const p=s.p,a=s.foundry;
    s.level.pours.forEach((q,i)=>{
      if(abs(q.x-p.x)>1500)return;
      const k=pourPhase(q,s.time),was=a.pours[i];a.pours[i]=k.on;
      if(k.on&&was===false)s.emit('pour',{x:q.x,y:q.y0+130,face:1});
      if(!k.on)return;
      const reach=min(q.y1,q.y0+130+k.u*q.on*2100);
      for(const e of s.enemies)if(abs(e.x-q.x)<q.w/2+18&&e.y<=q.y1+8&&e.y>q.y0+100&&e.y-e.stats.height<reach)stagger(s,e,sign(e.x-q.x),1.2);
      if(abs(p.x-q.x)<q.w/2+13&&p.y>q.y0+110&&p.y-120<reach&&p.y<=q.y1+6)strike(s,sign(p.x-q.x),260);
    });
  }
  const sign=x=>x<0?-1:1;
  function gunStep(s,dt){
    const p=s.p,a=s.foundry;
    s.level.guns.forEach((g,i)=>{
      // The battery holds its fire while a ring is closed on the deck.
      const live=!s.arena&&p.x>g.x0-420&&p.x<g.x-60&&abs(p.y-g.y)<620;
      const t=((s.time+g.phase)%g.every+g.every)%g.every,was=a.guns[i]??t;a.guns[i]=t;
      g.live=live;g.fuse=live?clamp(1-(g.every-t)/1.05):0;
      if(live&&t<was){
        a.balls.push({x:g.x-70,y:g.y,v:-g.speed,x0:g.x0,spin:0,at:s.time});
        s.emit('gunfire',{x:g.x-80,y:g.y-52,face:-1});
      }
    });
    for(let i=a.balls.length-1;i>=0;i--){
      const b=a.balls[i],was=b.x;
      b.x+=b.v*dt;b.spin+=b.v*dt/27;
      if(b.x<b.x0||b.x>b.x0+6000||s.time-b.at>7){a.balls.splice(i,1);continue}
      const lo=min(b.x,was)-34,hi=max(b.x,was)+34;
      for(const e of s.enemies){
        if(e===b.struck||e.hp<=0||e.x<lo||e.x>hi||e.y<b.y-34||e.y-e.stats.height>b.y)continue;
        b.struck=e;
        if(b.back){sim.wound?.(s,e,4,sign(b.v),420,'parry')}else stagger(s,e,sign(b.v),1.25,330);
        s.emit('ballhit',{x:e.x,y:b.y-30,face:sign(b.v),foe:true});
      }
      if(b.back||b.spent||p.x<lo||p.x>hi||p.y<b.y-52||p.y-130>b.y)continue;
      if(p.action==='parry'){
        b.v=abs(b.v)*1.35;b.back=true;b.struck=null;b.x0-=400;
        p.energy=min(p.maxEnergy,p.energy+24);p.dashCd=0;p.parryCd=0;p.invulnerable=max(p.invulnerable,.35);
        s.emit('parry',{x:p.x+50,y:b.y-34,face:1,kind:'ball'});
      }else if(strike(s,sign(b.v),300)){b.spent=true;s.emit('ballhit',{x:p.x,y:b.y-30,face:sign(b.v)})}
    }
  }
  // The great gun fires as somebody leaves its lip. Noise and light only: the
  // leap, the cords and the landing belong to the runner.
  function cannonStep(s){
    const g=s.level.cannon,p=s.p,a=s.cannon||(s.cannon={at:-9,was:p.x});
    if(a.was<g.lip-26&&p.x>=g.lip-26&&p.y<g.top+70&&p.y>g.top-420&&s.time-a.at>5){
      a.at=s.time;s.emit('greatgun',{x:g.lip+30,y:g.top+40,face:1});
    }
    a.was=p.x;
  }

  /* ---------- 13: the storm over the towers ---------- */
  // level.storm={x0,x1,every} · level.beacons=[{x,y}] · level.dome=glass deck
  function stormStep(s,dt){
    const q=s.level.storm,p=s.p,a=s.storm||(s.storm={bolts:[],next:0,flash:-9,lit:0,power:0});
    const inside=p.x>q.x0&&p.x<q.x1&&s.lockX==null;
    // Under the broken crown the rain stays outside.
    const roofed=s.level.dome&&p.x>s.level.dome.x-40&&p.y>s.level.dome.y+260;
    a.power+=((roofed?0:inside?1:clamp((p.x-q.x0+5200)/5200)*.6)-a.power)*(1-exp(-dt*(roofed?3.2:1.3)));
    if(!inside)a.next=max(a.next,s.time+1.4);
    else if(s.time>=a.next&&p.y<(q.y??1e9)){
      a.next=s.time+q.every;
      a.bolts.push({x:p.x+clamp(p.vx,-260,260)*.55,y:p.y,at:s.time+.92,made:s.time});
      s.emit('stormcall',{x:p.x,y:p.y-200,face:1});
    }
    for(let i=a.bolts.length-1;i>=0;i--){
      const b=a.bolts[i];
      if(!b.hit&&s.time>=b.at){
        b.hit=true;a.flash=s.time;
        s.emit('lightning',{x:b.x,y:b.y,face:1});
        for(const e of s.enemies)if(abs(e.x-b.x)<74&&abs(e.y-b.y)<420)stagger(s,e,sign(e.x-b.x),1.4);
        if(abs(p.x-b.x)<46&&!b.show){
          if(p.action==='parry'){
            p.energy=p.maxEnergy;p.dashCd=0;p.riposteUntil=s.time+.9;p.counterAt=s.time;p.invulnerable=max(p.invulnerable,.4);
            s.emit('parry',{x:p.x,y:p.y-150,face:p.face,kind:'storm'});
          }else strike(s,sign(p.x-b.x),240);
        }
      }
      if(s.time-b.at>.5)a.bolts.splice(i,1);
    }
    // The crown of the last tower is glass, and the sky wants it.
    const d=s.dome||(s.dome=s.level.dome&&s.rides.find(r=>r.startX===s.level.dome.x&&r.startY===s.level.dome.y));
    if(d&&d.stress&&!a.crown){
      a.crown=s.time;a.bolts.push({x:d.x+d.w/2,y:d.y,at:s.time+.6,made:s.time,show:true});
    }
    if(d&&a.crown&&d.goneUntil)d.goneUntil=Infinity;
  }
  function beaconStep(s){
    const p=s.p,a=s.beacons||(s.beacons=s.level.beacons.map(b=>({...b,lit:-1})));
    a.forEach((b,i)=>{
      if(b.lit<0&&p.x>b.x-90&&p.y<b.y+330&&p.y>b.y-420){b.lit=s.time;s.emit('beacon',{x:b.x,y:b.y,face:1,n:i+1})}
    });
  }

  /* ---------- Simulation ---------- */
  const simulate=sim.update;
  sim.update=function(s,input,dt){
    if(s.done||dt<=0||s.index<11||s.index>13)return simulate(s,input,dt);
    simulate(s,input,dt);
    if(s.p.hp<=0)return;
    const l=s.level;
    if(l.collapse)collapseStep(s,dt);
    if(l.molten||l.pours||l.guns)s.foundry||(s.foundry={pours:[],guns:[],balls:[]});
    if(l.molten)moltenStep(s,dt);
    if(l.pours)pourStep(s,dt);
    if(l.guns)gunStep(s,dt);
    if(l.cannon)cannonStep(s);
    if(l.storm)stormStep(s,dt);
    if(l.beacons)beaconStep(s);
  };

  /* ---------- Drawing ---------- */
  const ink='#0c0d1c',tar='#161a2c',steel='#24405a',teal='#1b5566',brass='#c98a4a',gold='#ffc873',ivory='#ffeec4',aqua='#79f3ec',red='#ff5a4c';
  const store={};
  // Painted plates shared with the rest of the street. A sheet that wanted a
  // plate too early is simply painted again once it has arrived.
  const root=typeof document==='undefined'?'':document.currentScript?.src||'',plates={};
  function plate(name){
    let im=plates[name];
    if(!im){im=plates[name]=new Image();im.src=window.RainTextures?.[name+'.webp']||new URL('art/'+name+'.webp',root).href}
    return im.complete&&im.naturalWidth?im:null;
  }
  let short=false;
  function sheet(key,w,h,paint){
    let c=store[key];
    if(!c||c.short){
      if(c&&(c.tries=(c.tries||0)+1)%30)return c;
      const outer=short;short=false;
      c=document.createElement('canvas');c.width=w;c.height=h;
      const g=c.getContext('2d');g.lineJoin=g.lineCap='round';paint(g,w,h);
      c.short=short;c.tries=0;store[key]=c;short=outer||short;
    }
    return c;
  }
  // Lays a seamless painted plate into a rectangle.
  function tile(c,name,x,y,w,h,size,a=1){
    const im=plate(name);if(!im){short=true;return false}
    const k=size/im.naturalWidth,ph=im.naturalHeight*k;
    c.save();c.globalAlpha*=a;c.beginPath();c.rect(x,y,w,h);c.clip();
    for(let v=y;v<y+h;v+=ph)for(let u=x;u<x+w;u+=size)c.drawImage(im,u,v,size+.4,ph+.4);
    c.restore();return true;
  }
  // Ties a drawn shape to the painted street: worked metal, soot from below,
  // blue night from above, lamp light along the right edge.
  function weather(c,w,h,mat='z-demir',size=300,power=.5,tone=['#c9d6f2','#d8c4b4','#57506a']){
    const mask=document.createElement('canvas');mask.width=c.canvas.width;mask.height=c.canvas.height;mask.getContext('2d').drawImage(c.canvas,0,0);
    c.save();c.globalCompositeOperation='overlay';tile(c,mat,0,0,w,h,size,power);
    c.globalAlpha=1;c.globalCompositeOperation='multiply';let g=c.createLinearGradient(0,0,w*.3,h);tone.forEach((q,i)=>g.addColorStop(i/2,q));c.fillStyle=g;c.fillRect(0,0,w,h);
    c.globalCompositeOperation='source-atop';
    for(let i=0;i<w*h/1500;i++){c.globalAlpha=.05+.22*noise(i+3);c.fillStyle=i%5?'#04070f':'#d79a5c';c.fillRect(noise(i)*w,noise(i+91)*h,1+noise(i+7)*2,3+noise(i+11)*22)}
    c.globalAlpha=1;c.globalCompositeOperation='destination-in';c.drawImage(mask,0,0);c.restore();
  }
  function poly(c,fill,edge,w,...p){
    c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  }
  const line=(c,color,w,...p)=>poly(c,null,color,w,...p);
  function halo(c,x,y,r,color,a=1){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(.35,color+'66');g.addColorStop(1,color+'00');
    c.save();c.globalAlpha*=a;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
  }
  const glowSheet=(name,color)=>sheet('halo-'+name,128,128,c=>halo(c,64,64,64,color));
  function glow(c,name,color,x,y,r,a=1){
    c.save();c.globalAlpha*=a;c.globalCompositeOperation='lighter';
    c.drawImage(glowSheet(name,color),x-r,y-r,2*r,2*r);c.restore();
  }
  // One bay of the buried line: painted brick, open arches, conduits, signs.
  const bay=()=>sheet('bay',900,900,(c,w,h)=>{
    c.fillStyle='#0b1020';c.fillRect(0,0,w,h);tile(c,'z-tugla',0,0,w,h,450);
    c.globalCompositeOperation='multiply';let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#1a2140');g.addColorStop(.4,'#56607f');g.addColorStop(.75,'#3a4060');g.addColorStop(1,'#121730');c.fillStyle=g;c.fillRect(0,0,w,h);
    c.globalCompositeOperation='source-over';
    const arch=(x,q,top)=>{c.beginPath();c.moveTo(x-q,h);c.lineTo(x-q,360);c.bezierCurveTo(x-q,top,x+q,top,x+q,360);c.lineTo(x+q,h);c.closePath()};
    for(const [x,q] of [[230,150],[650,165]]){
      c.save();arch(x,q+30,140);c.clip();tile(c,'z-tas',x-q-30,120,q*2+60,h,260);c.fillStyle='#0a1030a8';c.fillRect(0,0,w,h);c.restore();
      c.globalCompositeOperation='destination-out';arch(x,q,184);c.fillStyle='#000000e8';c.fill();c.globalCompositeOperation='source-over';
      c.lineWidth=5;c.strokeStyle='#060914';arch(x,q,184);c.stroke();c.lineWidth=1.4;c.strokeStyle='#e0a4685c';arch(x,q+4,180);c.stroke();
    }
    for(const [y,q] of [[66,9],[84,6],[98,4]]){line(c,'#05070f',q+3,0,y,w,y);line(c,'#4a4450',q,0,y,w,y);line(c,'#ffc48a40',1.3,0,y-q*.3,w,y-q*.3)}
    // Enamel plate, a live circuit in the mortar and two sodium lamps.
    // The last lamp is painted on both edges so that the bays join unseen.
    for(const [x,y] of [[440,330],[880,360],[-20,360]]){
      halo(c,x,y-150,190,'#ff9a44',.75);
      g=c.createLinearGradient(x-24,0,x+24,0);g.addColorStop(0,'#141017');g.addColorStop(.5,'#7a5238');g.addColorStop(1,'#141017');c.fillStyle=g;c.fillRect(x-22,y-184,44,9);
      // Caged tunnel lamp: a cast collar, warm glass, iron ribs and a guard ring.
      c.fillStyle='#0a0c16';c.fillRect(x-5,y-196,10,14);
      g=c.createLinearGradient(0,y-174,0,y-126);g.addColorStop(0,'#a5521c');g.addColorStop(.4,'#ffb04e');g.addColorStop(.62,'#ffe0a0');g.addColorStop(1,'#8d3f18');
      c.fillStyle=g;c.beginPath();c.moveTo(x-13,y-175);c.lineTo(x+13,y-175);c.bezierCurveTo(x+17,y-150,x+13,y-130,x,y-126);c.bezierCurveTo(x-13,y-130,x-17,y-150,x-13,y-175);c.closePath();c.fill();
      c.lineWidth=2.6;c.strokeStyle='#0a0c16';c.stroke();
      for(const q of [-7,0,7]){c.beginPath();c.moveTo(x+q,y-175);c.quadraticCurveTo(x+q*1.5,y-146,x+q*.4,y-126);c.stroke()}
      line(c,'#0a0c16',3.4,x-16,y-153,x+16,y-153);line(c,'#c98a5a90',1,x-15,y-154,x+15,y-154);
      c.strokeStyle='#2ee6e055';c.lineWidth=5;c.beginPath();c.moveTo(x,y-90);c.lineTo(x,y+40);c.lineTo(x+18,y+58);c.lineTo(x+18,h);c.stroke();c.strokeStyle='#b8fffa';c.lineWidth=1.3;c.stroke();
    }
    g=c.createLinearGradient(0,h-240,0,h);g.addColorStop(0,'#05081400');g.addColorStop(1,'#050814ee');c.fillStyle=g;c.fillRect(0,h-240,w,240);
  });
  // Buckled rails, sleepers and ballast under the wreck.
  const bed=()=>sheet('bed',800,230,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0f1424');g.addColorStop(1,'#04060e');c.fillStyle=g;c.fillRect(0,18,w,h);
    c.save();c.globalAlpha=.55;tile(c,'z-tas',0,40,w,h,160);c.restore();c.fillStyle='#070b1ac0';c.fillRect(0,40,w,h);
    for(let x=0;x<w;x+=50){c.fillStyle='#2a1f22';c.fillRect(x,20,30,13);c.fillStyle='#8a5e3e66';c.fillRect(x,20,30,2)}
    for(const y of [8,30]){line(c,'#05070f',9,0,y,w,y);line(c,'#6f6a70',4.5,0,y-1,w,y-1);line(c,'#ffd9a0a0',1.2,0,y-3,w,y-3)}
  });
  const dust=()=>sheet('dust',256,256,c=>{
    for(let j=0;j<34;j++){
      const x=128+(noise(j)-.5)*130,y=128+(noise(j+40)-.5)*130,r=26+noise(j+80)*58,g=c.createRadialGradient(x-r*.2,y-r*.25,0,x,y,r);
      g.addColorStop(0,j%3?'#6c647270':'#a08a7868');g.addColorStop(.6,'#3d3b5030');g.addColorStop(1,'#1c203500');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    }
  });
  const rubble=i=>sheet('rubble'+i,120,110,c=>{
    const edge=new Path2D();for(let j=0;j<8;j++){const q=j*TAU/8,r=36+noise(j+i*17)*17;edge.lineTo(60+cos(q)*r*1.1,55+sin(q)*r)}edge.closePath();
    c.save();c.clip(edge);c.fillStyle='#3b3440';c.fillRect(0,0,120,110);tile(c,i%2?'z-tugla':'z-tas',0,0,120,110,i%2?230:170);
    const g=c.createLinearGradient(20,0,90,110);g.addColorStop(0,'#fff0d024');g.addColorStop(.45,'#0a102c70');g.addColorStop(1,'#04060ff0');c.fillStyle=g;c.fillRect(0,0,120,110);c.restore();
    c.lineWidth=2.4;c.strokeStyle='#05070f';c.stroke(edge);
  });
  // Riveted armour hung on the wrecked coaches. The slits are cut through, so
  // the lamps inside still burn behind them; a few plates were torn away.
  const armour=n=>sheet('armour'+n,236,122,(c,w,h)=>{
    c.save();c.beginPath();c.moveTo(3,8);c.lineTo(12,0);c.lineTo(w-12,0);c.lineTo(w-3,8);c.lineTo(w-3,h-10);c.lineTo(w-14,h);c.lineTo(14,h);c.lineTo(3,h-10);c.closePath();c.clip();
    let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#8c8a96');g.addColorStop(.2,'#4a4c60');g.addColorStop(.7,'#2a2c40');g.addColorStop(1,'#12131f');c.fillStyle=g;c.fillRect(0,0,w,h);c.restore();
    line(c,'#ffdcae',1.6,12,1,w-12,1);line(c,'#070911',2.6,3,9,3,h-10);line(c,'#070911',2.6,w-3,9,w-3,h-10);
    for(const y of [12,h-14])for(let x=16;x<w-10;x+=20){c.fillStyle='#07090f';c.beginPath();c.arc(x,y,3.4,0,TAU);c.fill();c.fillStyle='#d5a273';c.beginPath();c.arc(x-.6,y-.8,2.1,0,TAU);c.fill()}
    c.fillStyle='#8f2f2c';c.fillRect(5,h-30,w-10,7);c.fillStyle='#e8804c80';c.fillRect(5,h-30,w-10,1.4);
    if(n===1){for(const x of [70,166]){g=c.createRadialGradient(x-8,h/2-14,2,x,h/2-4,34);g.addColorStop(0,'#c0a08a');g.addColorStop(.5,'#5a4c50');g.addColorStop(1,'#141420');c.fillStyle=g;c.beginPath();c.arc(x,h/2-4,30,0,TAU);c.fill();c.lineWidth=2.6;c.strokeStyle='#080a12';c.stroke();c.fillStyle='#0a0b13';c.fillRect(x-46,h/2-9,38,10);c.fillStyle='#8a7468';c.fillRect(x-46,h/2-9,38,2)}}
    else{c.strokeStyle='#ffd0a070';c.lineWidth=2;c.beginPath();c.moveTo(w/2,28);c.bezierCurveTo(w/2-22,42,w/2-13,72,w/2,82);c.bezierCurveTo(w/2+13,72,w/2+22,42,w/2,28);c.stroke()}
    weather(c,w,h,'z-demir',210,.7,['#f4f2ff','#e6d2c4','#80708a']);
    c.globalCompositeOperation='destination-out';c.fillStyle='#000';
    if(n!==1)for(const x of [24,w-24-62]){c.fillRect(x,34,62,13);c.fillRect(x,54,62,6)}
    c.globalCompositeOperation='source-over';
    if(n!==1)for(const x of [24,w-86]){line(c,'#07090f',2,x-1,33,x+63,33);line(c,'#ffb45c90',1.4,x,47.6,x+62,47.6);line(c,'#ffb45c60',1.2,x,60.6,x+62,60.6)}
  });
  function armourDraw(c,s,cam){
    for(const p of s.level.platforms){
      if(p.kind!=='train'||p.x+p.w<cam-20||p.x>cam+1300)continue;
      const n=floor((p.w-84)/236),k=(p.w-84)/n/236,seed=floor(p.x/97);
      for(let i=0;i<n;i++){
        const q=noise(seed+i*5);if(n>1&&q>.8)continue;
        c.save();c.translate(p.x+70+(i+.5)*236*k,p.y+24+60);if(q<.16)c.rotate((q-.08)*.5);c.drawImage(armour(floor(q*7)%3),-118*k,-60,236*k,122);c.restore();
      }
    }
  }


  /* Backdrops of the three great climbs, cut from the painted plates. */
  const wallOf=(name,w,h,size,tone)=>c=>{
    c.fillStyle='#10162a';c.fillRect(0,0,w,h);tile(c,name,0,0,w,h,size);
    let g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#04071af0');g.addColorStop(.12,'#0a1030a0');g.addColorStop(.42,tone);g.addColorStop(.8,'#0a103080');g.addColorStop(1,'#03050fe8');c.fillStyle=g;c.fillRect(0,0,w,h);
  };
  const spires={
    signal:{w:760,h:569,tile:()=>sheet('spire-signal',760,569,c=>{wallOf('z-tower',760,569,380,'#0c143440')(c);
      for(const x of [8,376,744]){const g=c.createLinearGradient(x-15,0,x+15,0);g.addColorStop(0,'#070a16');g.addColorStop(.4,'#4b4650');g.addColorStop(1,'#080b18');c.fillStyle=g;c.fillRect(x-14,0,28,569);line(c,'#2ee6e04a',5,x,0,x,569);line(c,'#aefcf8',1.2,x,0,x,569)}
    })},
    hoist:{w:1080,h:360,tile:()=>sheet('spire-hoist',1080,360,(c,w,h)=>{
      c.fillStyle='#090d1a';c.fillRect(0,0,w,h);tile(c,'z-demir',0,0,w,h,360,.85);
      let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#060a1ab0');g.addColorStop(.75,'#1a0f1ea0');g.addColorStop(1,'#3a170fa8');c.fillStyle=g;c.fillRect(0,0,w,h);
      for(const x of [270,810]){
        halo(c,x,180,230,'#ff6a1f',.7);
        c.save();c.beginPath();c.moveTo(x-52,250);c.lineTo(x-52,150);c.quadraticCurveTo(x-52,96,x,90);c.quadraticCurveTo(x+52,96,x+52,150);c.lineTo(x+52,250);c.closePath();
        g=c.createLinearGradient(0,90,0,250);g.addColorStop(0,'#5a1a10');g.addColorStop(.6,'#f07a2a');g.addColorStop(1,'#ffd98a');c.fillStyle=g;c.fill();c.lineWidth=8;c.strokeStyle='#07070f';c.stroke();c.lineWidth=2;c.strokeStyle='#b8794a';c.stroke();c.clip();
        for(let q=-40;q<=40;q+=20)line(c,'#0a0810',5,x+q,80,x+q,260);for(const y of [140,196])line(c,'#0a0810',5,x-60,y,x+60,y);c.restore();
      }
      for(let x=0;x<=w;x+=270){g=c.createLinearGradient(x-20,0,x+20,0);g.addColorStop(0,'#05070f');g.addColorStop(.4,'#4a4048');g.addColorStop(1,'#07090f');c.fillStyle=g;c.fillRect(x-17,0,34,h);for(let y=14;y<h;y+=36){c.fillStyle='#a87448';c.fillRect(x-9,y,3,3);c.fillRect(x+6,y,3,3)}}
      g=c.createLinearGradient(0,h-30,0,h);g.addColorStop(0,'#3d3640');g.addColorStop(1,'#07090f');c.fillStyle=g;c.fillRect(0,h-28,w,24);line(c,'#ff9a4d70',1.6,0,h-28,w,h-28);
    })},
    keep:{w:640,h:479,tile:()=>sheet('spire-keep',640,479,c=>{wallOf('z-tower',640,479,320,'#2a123428')(c);
      for(const x of [6,320,634]){line(c,'#05070f',9,x,0,x,479);line(c,'#e8404a40',5,x,0,x,479);line(c,'#ffb0a0',1.1,x,0,x,479)}
    })}
  };
  function backdrops(c,s,cam,t,shift){
    for(const q of s.level.spires||[]){
      const x=q.x-cam;
      if(x>1300||x+q.w<-20)continue;
      const kind=spires[q.style],tile=kind.tile(),top=q.top+shift,base=q.base+shift+60;
      c.save();
      const k=q.w/kind.w;
      for(let y=base-kind.h;y>top-kind.h;y-=kind.h){
        if(y>740||y+kind.h<-10)continue;
        if(y<top){const part=top-y;c.drawImage(tile,0,part,kind.w,kind.h-part,x,top,kind.w*k,kind.h-part)}else c.drawImage(tile,x,y,kind.w*k,kind.h+.5);
      }
      if(top>-420&&top<760)roofOf[q.style](c,x,top,q.w,t,s);
      c.restore();
    }
  }
  const roofOf={
    signal(c,x,y,w,t,s){
      poly(c,'#1c2538',ink,6,x-30,y,x+w+30,y,x+w-20,y-46,x+20,y-46);line(c,gold,2.5,x-24,y-4,x+w+24,y-4);
      // The dispatcher's clock keeps the only honest time in the city.
      const cx=x+170,cy=y+150,r=92;
      glow(c,'amber','#ffb352',cx,cy,190,.75);c.fillStyle=ink;c.beginPath();c.arc(cx,cy,r+13,0,TAU);c.fill();
      c.fillStyle='#b8703f';c.beginPath();c.arc(cx,cy,r+8,0,TAU);c.fill();c.fillStyle='#ffe6b0';c.beginPath();c.arc(cx,cy,r,0,TAU);c.fill();
      for(let i=0;i<12;i++){const a=i*TAU/12;line(c,ink,i%3?3:7,cx+cos(a)*(r-6),cy+sin(a)*(r-6),cx+cos(a)*(r-(i%3?17:24)),cy+sin(a)*(r-(i%3?17:24)))}
      const m=t*.12,h=m/12-2;line(c,ink,8,cx,cy,cx+cos(h)*44,cy+sin(h)*44);line(c,'#8b1f2c',5,cx,cy,cx+cos(m)*72,cy+sin(m)*72);c.fillStyle=ink;c.beginPath();c.arc(cx,cy,9,0,TAU);c.fill();
    },
    hoist(c,x,y,w,t){
      poly(c,'#232b3d',ink,7,x-60,y-28,x+w+60,y-28,x+w+60,y+6,x-60,y+6);line(c,'#e58b4c',2.5,x-56,y-24,x+w+56,y-24);
      for(const u of [.18,.5,.82]){const cx=x+w*u;c.fillStyle=ink;c.beginPath();c.arc(cx,y-34,40,0,TAU);c.fill();c.fillStyle='#7d4a38';c.beginPath();c.arc(cx,y-34,32,0,TAU);c.fill();for(let i=0;i<6;i++){const a=t*.8+i*TAU/6;line(c,ink,6,cx,y-34,cx+cos(a)*30,y-34+sin(a)*30)}c.fillStyle=gold;c.beginPath();c.arc(cx,y-34,7,0,TAU);c.fill()}
    },
    keep(){}
  };
  function behind(c,s,cam,t,shift){
    if(s.level.spires)backdrops(c,s,cam,t,shift);
    if(s.level.storm)stormSky(c,s,cam,t);
    const a=s.level.tunnel;
    if(!a||cam>a.x1+900||cam<a.x0-2600)return;
    const enter=ease((cam-(a.x0-1500))/700)*ease((a.x1+700-cam)/600);
    if(enter<=0)return;
    c.save();c.globalAlpha=enter;
    const run=s.fall?.mode==='run'?s.fall:null,jolt=run?1.6*sin(t*31)*clamp(1-(s.p.x-run.x)/900):0;
    const off=cam*.6,y=min(20,shift*.55-120)+jolt;
    for(let n=floor(off/900);n*900-off<1280;n++)c.drawImage(bay(),n*900-off,y);
    const ground=a.rail+shift;
    if(ground<760)for(let n=floor(cam/800);n*800-cam<1280;n++)c.drawImage(bed(),n*800-cam,ground);
    c.restore();
  }
  /* ---------- Foundry art ---------- */
  const ladle=()=>sheet('ladle',300,250,(c,w,h)=>{
    for(const [x,q] of [[90,64],[210,236]]){line(c,'#05070f',13,x,0,q,96);line(c,'#4f4148',8,x,0,q,96);line(c,'#d59a6480',1.6,x-2,4,q-2,92)}
    let g=c.createLinearGradient(0,0,0,20);g.addColorStop(0,'#6c5b5a');g.addColorStop(1,'#17141f');c.fillStyle=g;c.fillRect(68,0,164,20);
    g=c.createLinearGradient(40,0,260,0);g.addColorStop(0,'#0d0b14');g.addColorStop(.28,'#4a3b40');g.addColorStop(.55,'#7b5748');g.addColorStop(.8,'#33262d');g.addColorStop(1,'#0b0911');
    c.fillStyle=g;c.beginPath();c.moveTo(42,92);c.lineTo(258,92);c.bezierCurveTo(254,190,226,232,150,236);c.bezierCurveTo(74,232,46,190,42,92);c.closePath();c.fill();
    for(const [y,k] of [[108,0],[150,5],[190,22]]){line(c,'#07060da0',9,48+k,y+3,252-k,y+3);line(c,'#8f6a52',6,48+k,y,252-k,y);line(c,'#ffc99060',1.4,48+k,y-2,252-k,y-2)}
    for(let x=66;x<240;x+=22){c.fillStyle='#05060c';c.beginPath();c.arc(x,151,4.4,0,TAU);c.fill();c.fillStyle='#c79062';c.beginPath();c.arc(x-.6,150,2.8,0,TAU);c.fill()}
    weather(c,w,h,'z-demir',230,.55,['#b9c4e4','#e0c0a4','#c07a50']);
    // Heat bleeds through the lower plates and boils over the rim.
    c.globalCompositeOperation='source-atop';halo(c,150,228,120,'#ff5a1c',.75);c.globalCompositeOperation='source-over';
    halo(c,150,92,125,'#ff7a22',.9);c.fillStyle='#ffb13e';c.beginPath();c.ellipse(150,94,104,13,0,0,TAU);c.fill();c.fillStyle='#fff3c0';c.beginPath();c.ellipse(150,92,92,8,0,0,TAU);c.fill();
    for(let j=0;j<9;j++){const x=62+j*22,l=10+34*noise(j+4);c.strokeStyle=j%2?'#ff9a2e':'#ffd873';c.lineWidth=3+3*noise(j);c.beginPath();c.moveTo(x,98);c.lineTo(x+1,98+l);c.stroke()}
  });
  // One wave of the iron river; drawn twice at different speeds.
  const melt=()=>sheet('melt',640,260,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#fff3b8');g.addColorStop(.035,'#ffc04a');g.addColorStop(.13,'#f4651c');g.addColorStop(.42,'#98230f');g.addColorStop(1,'#2c0b12');
    c.fillStyle=g;c.beginPath();c.moveTo(0,h);c.lineTo(0,12);for(let x=0;x<=w;x+=16)c.lineTo(x,12+5*sin(x/w*TAU*3)+3*sin(x/w*TAU*7+1));c.lineTo(w,h);c.closePath();c.fill();
    for(let j=0;j<60;j++){const x=noise(j)*w,y=30+noise(j+50)*170,l=20+noise(j+9)*80;c.globalAlpha=.75-y/360;c.fillStyle=j%3?'#3a1016':'#ffd873';c.beginPath();c.ellipse(x,y,l/2,2+noise(j+3)*6,0,0,TAU);c.fill();if(x+l/2>w){c.beginPath();c.ellipse(x-w,y,l/2,2+noise(j+3)*6,0,0,TAU);c.fill()}}
  });
  function foundryBack(c,s,cam,t){
    const l=s.level;
    for(const q of l.pours||[]){
      if(q.x<cam-260||q.x>cam+1540)continue;
      const k=pourPhase(q,s.time),shake=k.on?0:k.warn*sin(t*46)*1.6,tilt=(k.on?.1:.1*ease(k.warn))+.012*sin(t*1.7+q.x);
      line(c,ink,9,q.x-120,q.y0-900,q.x-60,q.y0);line(c,ink,9,q.x+120,q.y0-900,q.x+60,q.y0);line(c,'#7c4c3b',3.4,q.x-120,q.y0-900,q.x-60,q.y0);line(c,'#7c4c3b',3.4,q.x+120,q.y0-900,q.x+60,q.y0);
      if(k.on||k.warn>.05)glow(c,'forge','#ff7a26',q.x,q.y0+140,190,k.warn*.9);
      c.save();c.translate(q.x+shake,q.y0);c.rotate(tilt);c.drawImage(ladle(),-150,-10);c.restore();
      if(!k.on&&k.warn>0)for(let j=0;j<5;j++){const u=(t*1.8+j*.21)%1,y=q.y0+226+u*u*(q.y1-q.y0-240);c.globalAlpha=k.warn;c.fillStyle='#ffd36b';c.beginPath();c.ellipse(q.x+sin(j*4)*9,y,3,8+u*8,0,0,TAU);c.fill();c.globalAlpha=1}
      // The landing point glows before anything falls.
      if(k.warn>0){c.globalAlpha=k.on?.85:k.warn*(.55+.25*sin(t*18));c.fillStyle='#ffce62';c.fillRect(q.x-q.w/2,q.y1-5,q.w,5);c.globalAlpha=1}
    }
  }
  function foundryFront(c,s,cam,t){
    const l=s.level;
    for(const q of l.pours||[]){
      if(q.x<cam-260||q.x>cam+1540)continue;
      const k=pourPhase(q,s.time);if(!k.on)continue;
      const head=min(q.y1,q.y0+226+k.u*q.on*2100),thin=ease((1-k.u)*5),w=q.w*.5*thin,top=q.y0+216;
      glow(c,'forge','#ff7a26',q.x,(top+head)/2,min(420,(head-top)*.7+60),.75*thin);
      const g=c.createLinearGradient(q.x-w,0,q.x+w,0);g.addColorStop(0,'#c8330f');g.addColorStop(.22,'#ff9a2e');g.addColorStop(.5,'#fffbd8');g.addColorStop(.78,'#ff9a2e');g.addColorStop(1,'#c8330f');
      c.fillStyle=g;c.beginPath();c.moveTo(q.x-w*.5,top);
      for(let y=top;y<=head;y+=24)c.lineTo(q.x-w*(.72+.16*sin(y*.031-t*21)),y);
      for(let y=head;y>=top;y-=24)c.lineTo(q.x+w*(.72+.16*sin(y*.027-t*19+2)),y);
      c.closePath();c.fill();
      if(head>=q.y1-4)for(let j=0;j<16;j++){const u=(t*2.1+noise(j))%1,d=(noise(j+4)-.5)*2;c.globalAlpha=(1-u)*thin;c.fillStyle=j%3?'#ffb13e':'#fff3bd';c.fillRect(q.x+d*u*150,q.y1-sin(PI*u)*(50+80*noise(j+9)),4,4);c.globalAlpha=1}
    }
    for(const m of l.molten||[]){
      if(m.x1<cam-60||m.x0>cam+1340)continue;
      // Heat stands over the melt and lights whatever hangs above it.
      const hot=sheet('meltglow',4,300,q=>{const g=q.createLinearGradient(0,0,0,300);g.addColorStop(0,'#ff5a1400');g.addColorStop(.7,'#ff6a1e40');g.addColorStop(1,'#ffab4a96');q.fillStyle=g;q.fillRect(0,0,4,300)});
      const hx0=max(m.x0,cam-20),hx1=min(m.x1,cam+1300);
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.85+.1*sin(t*2.3);c.drawImage(hot,hx0,m.y-300,hx1-hx0,302);c.restore();
      c.save();c.beginPath();c.rect(m.x0,m.y-30,m.x1-m.x0,900);c.clip();
      c.globalAlpha=.95;const img=melt();
      for(let k=0;k<2;k++){
        const speed=k?64:26,y=m.y-10+k*22,off=((t*speed+k*210)%640+640)%640;
        for(let x=m.x0+floor((cam-m.x0-640)/640)*640+off-640;x<cam+1300;x+=640)if(x+640>cam)c.drawImage(img,x,y+3*sin(t*1.3+k));
        c.globalAlpha=.72;
      }
      c.restore();
      c.save();c.globalCompositeOperation='lighter';
      for(let j=0;j<26;j++){
        const px=m.x0+noise(j)*(m.x1-m.x0),u=(t*(.24+.2*noise(j+3))+noise(j+7))%1;if(px<cam-20||px>cam+1300)continue;
        c.globalAlpha=(1-u)*.9;c.fillStyle=j%3?'#ff9b3c':'#ffe293';const r=1.6+2.4*noise(j+11);c.fillRect(px+sin(t*2+j)*18,m.y-u*u*330-u*90,r,r);
      }
      c.restore();
    }
  }
  const gunArt=()=>sheet('gun',330,190,(c,w,h)=>{
    let g=c.createLinearGradient(0,110,0,172);g.addColorStop(0,'#77584a');g.addColorStop(.2,'#40303a');g.addColorStop(1,'#15111b');c.fillStyle=g;c.beginPath();c.moveTo(112,110);c.lineTo(292,110);c.lineTo(308,170);c.lineTo(96,170);c.closePath();c.fill();line(c,'#ffd9a080',1.6,113,111,291,111);
    g=c.createLinearGradient(0,34,0,112);g.addColorStop(0,'#ffdfae');g.addColorStop(.12,'#a37650');g.addColorStop(.5,'#5b4238');g.addColorStop(.85,'#1d1720');g.addColorStop(1,'#63402e');
    c.fillStyle=g;c.beginPath();c.moveTo(16,44);c.lineTo(214,34);c.bezierCurveTo(300,34,312,54,312,74);c.bezierCurveTo(312,96,298,112,214,112);c.lineTo(16,104);c.closePath();c.fill();
    for(const x of [34,96,206]){const u=x>200?28:37,v=x>200?118:111,k=c.createLinearGradient(0,u,0,v);k.addColorStop(0,'#ffe2ac');k.addColorStop(.14,'#b07f52');k.addColorStop(.6,'#54393a');k.addColorStop(1,'#17121a');c.fillStyle='#07070fa0';c.fillRect(x+15,u+4,6,v-u-6);c.fillStyle=k;c.fillRect(x,u,16,v-u)}
    c.lineWidth=1.8;c.strokeStyle='#ffce90a0';for(let q=0;q<3;q++){c.beginPath();c.moveTo(136+q*12,92);c.bezierCurveTo(130+q*12,70,140+q*12,58,146+q*12,52);c.stroke()}c.beginPath();c.ellipse(152,90,28,9,-.1,0,TAU);c.stroke();
    for(const x of [142,250]){
      c.fillStyle='#090910';c.beginPath();c.arc(x,154,33,0,TAU);c.fill();c.lineWidth=7;c.strokeStyle='#5e4640';c.beginPath();c.arc(x,154,27,0,TAU);c.stroke();c.lineWidth=1.4;c.strokeStyle='#ffcf9490';c.beginPath();c.arc(x,154,31,3.4,5.6);c.stroke();
      for(let i=0;i<8;i++){const a=i*TAU/8;line(c,'#6a4a3e',4.5,x,154,x+cos(a)*25,154+sin(a)*25)}c.fillStyle='#c08a5a';c.beginPath();c.arc(x,154,7,0,TAU);c.fill()
    }
    weather(c,w,h,'z-demir',240,.45,['#ffffff','#f2dcc8','#8a7488']);
    c.fillStyle='#05050b';c.beginPath();c.ellipse(17,74,9,28,0,0,TAU);c.fill();c.lineWidth=3;c.strokeStyle='#c08756';c.stroke();
  });
  function gunsDraw(c,s,cam,t){
    const a=s.foundry;if(!a)return;
    for(const g of s.level.guns||[]){
      if(g.x>cam-260&&g.x<cam+1700){
        c.drawImage(gunArt(),g.x-70,g.y-180);
        if(g.fuse>0){glow(c,'forge','#ff7a26',g.x-58,g.y-106,70+90*g.fuse,g.fuse*.9);const sx=g.x+214-40*g.fuse,sy=g.y-150;for(let j=0;j<7;j++){const q=noise(j+floor(t*30));line(c,j%2?'#ffd873':'#fff6d2',2,sx,sy,sx+(q-.5)*36,sy-10-noise(j+2+floor(t*30))*22)}}
      }
    }
    for(const b of a.balls){
      if(b.x<cam-120||b.x>cam+1450)continue;
      const y=b.y-29,back=-sign(b.v);
      c.save();c.globalCompositeOperation='lighter';
      for(let j=0;j<9;j++){c.globalAlpha=.34*(1-j/9);c.fillStyle=b.back?'#61e9ff':j<3?'#ffd26a':'#f45a1d';c.beginPath();c.ellipse(b.x+back*j*19,y+sin(j+t*14)*3,30-j*2.4,24-j*2.2,0,0,TAU);c.fill()}
      c.restore();
      c.save();c.translate(b.x,y);c.rotate(b.spin);
      c.fillStyle=ink;c.beginPath();c.arc(0,0,30,0,TAU);c.fill();c.fillStyle='#4e2a2b';c.beginPath();c.arc(0,0,25,0,TAU);c.fill();
      for(let i=0;i<5;i++){const q=i*TAU/5;line(c,'#ff9a3c',4,cos(q)*5,sin(q)*5,cos(q+.4)*17,sin(q+.4)*17,cos(q+.2)*24,sin(q+.2)*24)}
      c.restore();line(c,'#ffe1a0',3,b.x-12,y-23,b.x+8,y-25);
    }
  }
  // Şahi: the siege gun. Its back is the ramp: breech at (x,y), lip at (lip,top).
  const barrel=()=>sheet('barrel',620,240,(c,w,h)=>{
    const g=c.createLinearGradient(0,30,0,205);g.addColorStop(0,'#e0b27c');g.addColorStop(.1,'#8d6a4c');g.addColorStop(.45,'#4b3b38');g.addColorStop(.8,'#1f1a22');g.addColorStop(1,'#5a3a2c');
    c.fillStyle=g;c.beginPath();c.moveTo(60,34);c.bezierCurveTo(14,60,14,172,60,196);c.lineTo(210,204);c.lineTo(560,190);c.lineTo(560,34);c.closePath();c.fill();
    for(const [x,a,b,q] of [[74,26,206,22],[196,24,212,26],[330,26,206,18],[446,26,202,18],[540,22,202,30]]){
      const k=c.createLinearGradient(0,a,0,b);k.addColorStop(0,'#ffd9a0');k.addColorStop(.12,'#a8794e');k.addColorStop(.5,'#5b4338');k.addColorStop(1,'#17121a');c.fillStyle=k;c.fillRect(x,a,q,b-a);
      c.fillStyle='#05070fb0';c.fillRect(x+q,a+6,4,b-a-10);
    }
    // Cast relief: a tughra between tulips, green in the hollows.
    c.lineWidth=5;c.strokeStyle='#0a0a12a0';const relief=()=>{for(const x of [270,398,500]){c.beginPath();c.moveTo(x,150);c.bezierCurveTo(x-30,120,x-16,86,x,72);c.bezierCurveTo(x+16,86,x+30,120,x,150);c.moveTo(x,150);c.lineTo(x,174);c.stroke()}
      for(let q=0;q<3;q++){c.beginPath();c.moveTo(118+q*16,146);c.bezierCurveTo(112+q*16,96,124+q*16,70,130+q*16,62);c.stroke()}c.beginPath();c.ellipse(140,140,40,17,-.15,0,TAU);c.stroke()};relief();
    c.save();c.translate(-1.5,-1.5);c.lineWidth=2;c.strokeStyle='#ffcf90b0';relief();c.restore();
    weather(c,w,h,'z-demir',260,.42,['#ffffff','#f4dfca','#8c7890']);
    c.globalCompositeOperation='source-atop';for(let j=0;j<22;j++){const x=70+noise(j+2)*470,y=62+noise(j+5)*60,q=18+noise(j+6)*34,k=c.createRadialGradient(x,y,0,x,y,q);k.addColorStop(0,'#5a9c842a');k.addColorStop(1,'#4a9c8400');c.fillStyle=k;c.fillRect(x-q,y-q,q*2,q*2)}
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
    c.strokeStyle='#2ee6e060';c.lineWidth=7;c.beginPath();c.moveTo(100,180);c.lineTo(230,186);c.lineTo(250,168);c.lineTo(552,160);c.stroke();c.strokeStyle='#c4fffb';c.lineWidth=1.6;c.stroke();
    c.fillStyle='#04050b';c.beginPath();c.ellipse(566,112,13,66,0,0,TAU);c.fill();c.lineWidth=5;c.strokeStyle='#c78a56';c.stroke();
    halo(c,566,112,60,'#ff6a1f',.7);
  });
  const cradle=()=>sheet('cradle',150,120,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#1a1722');g.addColorStop(.4,'#6b5550');g.addColorStop(1,'#1a1520');
    for(const [a,b,q,k] of [[20,10,6,16],[130,140,6,16],[24,132,14,9],[126,18,14,9]]){c.strokeStyle='#07080f';c.lineWidth=k+3;c.beginPath();c.moveTo(a,q);c.lineTo(b,h);c.stroke();c.strokeStyle=g;c.lineWidth=k;c.stroke()}
    c.fillStyle=g;c.fillRect(6,0,138,14);line(c,'#ffd7a0a0',1.6,8,1,142,1);weather(c,w,h,'z-demir',160,.6);
  });
  function cannonDraw(c,s,cam,t,over){
    const g=s.level.cannon;
    if(!g||g.x<cam-1500||g.x>cam+1700)return;
    const a=s.cannon||{at:-9},age=s.time-a.at,live=a.at>0,dy=g.top-g.y,q=Math.hypot(g.lip-g.x,dy);
    if(!over){
      const near=clamp(1-abs(g.lip-s.p.x)/900);
      // An iron cradle carries the muzzle down to the quay.
      c.drawImage(cradle(),g.lip-190,g.top+110,150,g.y-g.top-106);
      c.save();c.translate(g.x,g.y);c.rotate(Math.atan2(dy,g.lip-g.x));c.scale(q/506,q/506);c.drawImage(barrel(),-60,-31);
      // The firing circuit wakes as the runner climbs the bronze.
      if(near>0&&!(live&&age<4)){const u=(t*1.5)%1;glow(c,'ice','#61efff',40+u*452,132-u*2,46,near);glow(c,'forge','#ff7a26',508,81,60+50*near,near*(.7+.3*sin(t*13)))}
      c.restore();return;
    }
    if(live&&age<1.5){
      const mx=g.lip+26,my=g.top+50,u=age/1.5,q=1-(1-u)**3;
      if(age<.2)glow(c,'flash','#fff2c0',mx+60,my-10,420*(1-age/.24),1);
      c.save();c.globalCompositeOperation='lighter';
      for(let j=0;j<18;j++){const d=-.4+(noise(j)-.5)*1.1,k=q*(260+520*noise(j+5));c.globalAlpha=(1-u)**2*.9;c.strokeStyle=j%3?'#ff9a3c':'#ffe8b0';c.lineWidth=3*(1-u)+.6;c.beginPath();c.moveTo(mx+cos(d)*k,my+sin(d)*k+u*u*260);c.lineTo(mx+cos(d)*(k-40),my+sin(d)*(k-40)+u*u*230);c.stroke()}
      c.restore();
      for(let j=0;j<18;j++){const d=-.4+(noise(j+30)-.5)*1.5,k=(50+300*noise(j+5))*q,r=50+130*q*noise(j+3);c.globalAlpha=(1-u)*.85;c.drawImage(dust(),mx+cos(d)*k-r,my+sin(d)*k*.8-u*60-r,r*2,r*2)}
      c.globalAlpha=1;
    }
  }

  /* ---------- Storm art ---------- */
  function stormSky(c,s,cam,t){
    const a=s.storm;if(!a||a.power<.02)return;
    const k=a.power,x=cam*.12;
    const shade=sheet('stormshade',8,360,q=>{const g=q.createLinearGradient(0,0,0,360);g.addColorStop(0,'#050818f2');g.addColorStop(.5,'#0b1430b0');g.addColorStop(1,'#0b143000');q.fillStyle=g;q.fillRect(0,0,8,360)});
    const cloud=sheet('stormcloud',900,300,q=>{for(let j=0;j<70;j++){const px=noise(j)*900,py=40+noise(j+9)*150,rr=50+noise(j+4)*90;for(const o of [-900,0,900]){const g=q.createRadialGradient(px+o,py,0,px+o,py,rr);g.addColorStop(0,j%4?'#1c2747a0':'#47507a78');g.addColorStop(1,'#1c274700');q.fillStyle=g;q.fillRect(px+o-rr,py-rr,rr*2,rr*2)}}});
    c.save();c.globalAlpha=k;c.drawImage(shade,0,0,1280,560);
    for(let n=0;n<2;n++){const off=((x*(1+n)+t*(22+30*n))%900+900)%900;c.globalAlpha=k*(.9-.25*n);for(let q=-off;q<1280;q+=900)c.drawImage(cloud,q,-60+n*46)}
    const f=s.time-a.flash;
    if(f<.4){c.globalAlpha=.3*exp(-f*9);c.fillStyle='#cfe4ff';c.fillRect(0,0,1280,720)}
    c.restore();
  }
  function bolt(c,x,y0,y1,seed,w,color){
    c.beginPath();c.moveTo(x+(noise(seed)-.5)*240,y0);
    for(let i=1;i<12;i++){const u=i/12;c.lineTo(x+(noise(seed+i*3)-.5)*150*(1-u)+(noise(seed)-.5)*240*(1-u),y0+(y1-y0)*u)}
    c.lineTo(x,y1);c.lineWidth=w;c.strokeStyle=color;c.stroke();
  }
  function stormDraw(c,s,cam,t){
    const a=s.storm;if(!a)return;
    const lift=s.p.frameLift||0;
    // Driven rain in the lens plane.
    if(a.power>.25){
      c.save();c.strokeStyle='#bcd8f2';c.lineWidth=1.3;c.globalAlpha=.32*a.power;c.beginPath();
      for(let j=0;j<90;j++){const sp=900+noise(j)*620,x=((noise(j+5)*1500-t*sp*.42)%1500+1500)%1500-100,y=(noise(j+9)*860+t*sp)%860-80;c.moveTo(cam+x,y-lift);c.lineTo(cam+x-14,y+31-lift)}
      c.stroke();c.restore();
    }
    for(const b of a.bolts){
      const left=b.at-s.time;
      if(left>0){
        const u=1-left/(b.at-b.made);
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.16+.4*u;
        const g=sheet('boltmark',100,20,q=>{const v=q.createLinearGradient(0,0,100,0);v.addColorStop(0,'#5fc7ff00');v.addColorStop(.5,'#a9e6ff');v.addColorStop(1,'#5fc7ff00');q.fillStyle=v;q.fillRect(0,0,100,20)});
        c.drawImage(g,b.x-56+30*u,-lift-10,112-60*u,b.y+lift+60);c.restore();
        c.strokeStyle=aqua;c.lineWidth=3;c.globalAlpha=.5+.5*sin(t*30)*u;c.beginPath();c.ellipse(b.x,b.y-2,54-24*u,11-4*u,0,0,TAU);c.stroke();
        for(let j=0;j<5;j++){const q=noise(j+floor(t*24)+b.x);line(c,'#bff3ff',1.6,b.x+(q-.5)*70,b.y-2,b.x+(q-.5)*70+(noise(j+floor(t*24))-.5)*20,b.y-20-30*u*q)}
        c.globalAlpha=1;
      }else if(left>-.42){
        const k=1+left/.42,seed=floor(b.x)+floor(-left*28);
        c.save();c.lineJoin='miter';c.globalAlpha=k;bolt(c,b.x,-lift-60,b.y,seed,17,'#5fb7ff66');bolt(c,b.x,-lift-60,b.y,seed,7,'#a9e6ff');bolt(c,b.x,-lift-60,b.y,seed,2.6,'#ffffff');
        glow(c,'ice','#9fe6ff',b.x,b.y-20,170*k,k);c.restore();
      }
    }
  }
  const brazier=()=>sheet('brazier',130,170,(c,w,h)=>{
    let g=c.createLinearGradient(50,0,80,0);g.addColorStop(0,'#0a0912');g.addColorStop(.45,'#7d5d4c');g.addColorStop(1,'#120f18');
    c.fillStyle=g;c.fillRect(57,74,16,84);for(const y of [92,130]){c.fillStyle='#0a0912';c.fillRect(51,y-1,28,10);c.fillStyle='#a37250';c.fillRect(51,y,28,5)}
    c.beginPath();c.moveTo(18,170);c.lineTo(34,156);c.lineTo(96,156);c.lineTo(112,170);c.closePath();c.fillStyle=g;c.fill();
    g=c.createLinearGradient(8,0,122,0);g.addColorStop(0,'#0b0a13');g.addColorStop(.35,'#63483f');g.addColorStop(.62,'#8e664d');g.addColorStop(1,'#110d16');c.fillStyle=g;
    c.beginPath();c.moveTo(10,34);c.lineTo(120,34);c.bezierCurveTo(116,62,96,80,65,82);c.bezierCurveTo(34,80,14,62,10,34);c.closePath();c.fill();
    c.strokeStyle='#07060c';c.lineWidth=3;for(let q=-3;q<=3;q++){c.beginPath();c.moveTo(65+q*15,40);c.quadraticCurveTo(65+q*13,64,65+q*6,80);c.stroke()}
    c.fillStyle='#07060c';c.fillRect(8,40,114,4);g=c.createLinearGradient(0,30,0,41);g.addColorStop(0,'#ffcf94');g.addColorStop(.3,'#9a6c4c');g.addColorStop(1,'#231820');c.fillStyle=g;c.fillRect(6,30,118,11);
    weather(c,w,h,'z-demir',170,.55);
    c.strokeStyle='#ff4a4a55';c.lineWidth=5;c.beginPath();c.moveTo(65,168);c.lineTo(65,86);c.stroke();c.strokeStyle='#ffc6b8';c.lineWidth=1.2;c.stroke();
  });
  // One tongue of fire: soft body, hot heart, no outline.
  const tongue=()=>sheet('tongue',96,192,c=>{
    for(let j=0;j<30;j++){const u=j/29,y=172-150*u,r=(1-u)**.75*36+3,g=c.createRadialGradient(48,y,0,48,y,r);g.addColorStop(0,u<.35?'#ffd98a5c':'#ff9a3c50');g.addColorStop(.55,'#ff5a1e2c');g.addColorStop(1,'#a81c1000');c.fillStyle=g;c.fillRect(48-r,y-r,r*2,r*2)}
  });
  function beaconsDraw(c,s,cam,t){
    for(const b of s.beacons||[]){
      if(b.x<cam-160||b.x>cam+1440)continue;
      c.drawImage(brazier(),b.x-65,b.y-168);
      if(b.lit<0){glow(c,'red','#ff3b2e',b.x,b.y-134,26,.35+.15*sin(t*2+b.x));continue}
      const u=ease((s.time-b.lit)/.5),y=b.y-130;
      glow(c,'flame','#ff8f2e',b.x,y-34,210*u,.6+.1*sin(t*9+b.x));
      c.save();c.globalCompositeOperation='lighter';
      for(let j=0;j<11;j++){
        const v=(t*(1.1+.5*noise(j))+noise(j+4))%1,w=(66-34*v)*u*(.7+.5*noise(j+8)),h=w*2.1,x=b.x+(noise(j+2)-.5)*70*(1-v*.6)+7*sin(t*7+j)*v;
        c.globalAlpha=sin(PI*min(1,v*1.25+.12))*.72;c.drawImage(tongue(),x-w/2,y+10-h*.9-v*58*u,w,h);
      }
      for(let j=0;j<8;j++){const v=(t*(.5+.4*noise(j+1))+noise(j+6))%1;c.globalAlpha=(1-v)*u;c.fillStyle=j%2?'#ffb35c':'#ffe9b4';c.fillRect(b.x+(noise(j+9)-.5)*60+16*sin(t*2+j*2)*v,y-20-v*170,2,2)}
      c.restore();
      const q=(s.time-b.lit)/.7;if(q<1){c.globalAlpha=1-q;c.strokeStyle=gold;c.lineWidth=5*(1-q)+1;c.beginPath();c.arc(b.x,y-20,30+220*q,0,TAU);c.stroke();c.globalAlpha=1}
    }
  }
  function draw(c,s,cam,t){
    if(s.index<11||s.index>13)return;
    c.save();c.lineCap=c.lineJoin='round';
    if(s.level.pours)foundryBack(c,s,cam,t);
    if(s.level.tunnel)armourDraw(c,s,cam);
    if(s.level.guns)gunsDraw(c,s,cam,t);
    cannonDraw(c,s,cam,t,false);
    if(s.beacons)beaconsDraw(c,s,cam,t);
    c.restore();
    const a=s.fall;
    if(a)for(const o of a.stones){
      if(o.x<cam-120||o.x>cam+1400)continue;
      const left=o.at-s.time,im=rubble(o.n%4);
      if(left>0){
        // Grit runs down first, exactly over the mark on the roof.
        const u=1-left/.95;
        c.fillStyle='#d9b48c';for(let j=0;j<9;j++){const v=(t*1.9+noise(j+o.n))%1;c.globalAlpha=(.35+.5*u)*(1-v*.5);c.fillRect(o.x+(noise(j+3)-.5)*46,o.y-430+v*430,1.6,5+v*9)}
        c.globalAlpha=.25+.55*u;c.strokeStyle=red;c.lineWidth=2.4;c.beginPath();c.ellipse(o.x,o.y-2,54-10*u,8,0,0,TAU);c.stroke();c.globalAlpha=1;
        if(left<.26){const v=1-left/.26;c.save();c.translate(o.x,o.y-560+510*v*v);c.rotate(v*2+o.n);c.drawImage(im,-58,-54);c.restore()}
      }else{
        const v=clamp(-left/1.4);
        c.save();c.globalAlpha=1-v*v;
        for(let j=0;j<5;j++){const d=(j-2)*.5+noise(j+o.n)-.5,q=min(1,-left*2.2),k=.22+.24*noise(j+o.n*3);c.save();c.translate(o.x+d*110*q,o.y-20*k-sin(PI*q)*(50+60*noise(j)));c.rotate(d*q*4);c.scale(k,k);c.drawImage(rubble((j+o.n)%4),-60,-55);c.restore()}
        c.globalAlpha=(1-v)*.8;const r=70+140*v;c.drawImage(dust(),o.x-r,o.y-r*.9,r*2,r*1.2);c.restore();
      }
    }
  }
  // Darkness, dust and tumbling brick. Nothing behind this line is left.
  function fallDraw(c,s,cam,t){
    const a=s.fall;
    if(!a||a.mode==='sleep')return;
    const x=a.x,lift=s.p.frameLift||0,top=-lift-20,shut=a.mode==='shut',calm=shut?exp(-(s.time-a.at)*1.1):1;
    if(x<cam-520||x>cam+1900)return;
    const wall=sheet('fallwall',420,8,q=>{const g=q.createLinearGradient(0,0,420,0);g.addColorStop(0,'#04060f');g.addColorStop(.5,'#070913f8');g.addColorStop(.78,'#14131fc8');g.addColorStop(1,'#2a263000');q.fillStyle=g;q.fillRect(0,0,420,8)});
    if(x-330>cam){c.fillStyle='#04060f';c.fillRect(cam-40,top,x-330-cam+41,780)}
    c.drawImage(wall,x-330,top,420,780);
    for(let j=0;j<26;j++){
      const u=shut?0:(t*(.5+.5*noise(j))+noise(j+9))%1,k=.4+.7*noise(j+5);
      const y=shut?s.level.tunnel.rail+20-(1-(j%13)/13)*(120+260*noise(j+3)):top+((noise(j+3)+u)%1)*800;
      c.save();c.translate(x-(shut?60:150)+(shut?170:130)*(noise(j+21)-(shut?.7:0))-40*u,y);c.rotate((shut?0:t*(1+noise(j))*2)+j);c.scale(k*(shut?1.5:1),k*(shut?1.5:1));c.drawImage(rubble(j%4),-60,-55);c.restore();
    }
    for(let j=0;j<20;j++){
      const u=(t*(.35+.3*noise(j+2))+noise(j+13))%1,r=(80+150*noise(j+6))*(.7+u*.6);
      c.globalAlpha=(.2+.8*calm)*sin(PI*u)*.85;c.drawImage(dust(),x-70+u*130+40*noise(j)-r,top+noise(j+17)*760-r,r*2,r*2);
    }
    c.globalAlpha=1;
  }
  // Passing iron belongs to the near plane: over the hero, under the HUD.
  function front(c,s,cam,t){
    if(s.index<11||s.index>13)return;
    c.save();c.lineCap=c.lineJoin='round';
    if(s.level.molten||s.level.pours)foundryFront(c,s,cam,t);
    cannonDraw(c,s,cam,t,true);
    if(s.level.storm)stormDraw(c,s,cam,t);
    c.restore();
    if(s.fall){c.save();fallDraw(c,s,cam,t);c.restore()}
  }
  window.RainActs={behind,draw,front,ease,noise,sheet,glow,poly,line,stagger,strike,low};
})();
