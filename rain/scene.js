// All logical coordinates refer to a 1280 x 720 stage. World-space effects follow the camera.
(() => {
  'use strict';
  const ctx=document.querySelector('#world').getContext('2d',window.RainPaintOptions);
  const sky=document.querySelector('#weather').getContext('2d');
  const {sin,cos,PI,abs,min,max,round,random}=Math;
  const clamp=(x,a,b)=>min(b,max(a,x));
  const gold='#ffd58b',ice='#7fe9ef',ink='#061322',paper='#fff1d9',red='#ff4a46';
  const glow=RainCity.glow;
  const sparks=[],ripples=[],accents=[];
  const dyes={boost:'#f4ba59',canopy:'#ed5368',rail:'#81eafa',seal:'#ff84ab',glass:'#86fff5',sling:'#ffc980',echo:'#ff7441'};
  function accent({x,y,kind,face,count}){
    const tint=dyes[kind];
    if(!tint)return;
    if(accents.length>=8)accents.shift();
    accents.push({x,y,kind,face:face<0?-1:1,tint,age:0,span:kind==='echo'?.42:.29});
    if(!reduce)burst(x,y-6,tint,kind==='echo'?4:count?13:6,kind==='glass'?248:136,face||1);
  }
  function drawAccents(){
    for(const q of accents){
      const u=q.age/q.span,open=1-(1-u)**3,r=reduce?33:13+open*62;
      ctx.save();ctx.translate(q.x,q.y);ctx.scale(q.face,1);ctx.globalAlpha=1-u*u;
      if(q.kind==='echo'||q.kind==='canopy'){
        // Only a ground trace. The travelling front itself draws its hit area.
        for(const dir of [-1,1]){
          ctx.save();ctx.scale(dir,1);
          path([6,-1,r*.55,-5,r*.46,-10,r,-3,r*.78,-1],q.tint);
          line(12,-1,r,-3,'#fff5d3',1.4);ctx.restore();
        }
      }else if(q.kind==='seal'||q.kind==='glass'){
        for(let j=0;j<6;j++){
          ctx.rotate(PI/3);const spread=r*(j%2?.65:.95);
          path([spread,0,spread*.72,-4,spread*.45,0,spread*.72,2],q.tint,'#132031',.85);
          line(spread,0,spread*.7,-2,'#fff6cc',1);
        }
      }else{
        ctx.rotate(q.kind==='sling'?-.73:q.kind==='rail'?.22:0);
        for(let j=0;j<3;j++){
          const x=r*(.86-j*.5),y=-8-3*j;
          path([x-22,y-10,x,y,x-26,y+1,x-9,y-2],q.tint);
          line(x-14,y-6,x,y,'#fff9e5',1.15);
        }
      }
      ctx.restore();
    }
  }
  // Three depths of rain: a fine far veil, the middle fall and a few
  // long, fast streaks close to the lens. Half of the drops are far away.
  const shower=Array.from({length:232},(_,i)=>{
    const layer=i%6<3?0:i%6<5?1:2;
    return {x:random()*1480,y:random()*860,layer,s:[.4,.78,1.34][layer]+random()*[.2,.3,.5][layer]};
  });
  const veils=[0,1,2].map(k=>shower.filter(d=>d.layer===k));
  const veilWidth=[.5,.86,1.5],veilTint=['#9cc6e23c','#d3e4fb42','#f4efff4d'];
  // Soft, prepainted air: ground mist, a distant storm glow.
  // The ferry gate's plum dusk is pale already; its mist is thinned.
  let mistSheet=null,stormSheet=null,airThin=1;
  function airSheets(){
    mistSheet=document.createElement('canvas');mistSheet.width=512;mistSheet.height=96;
    const g=mistSheet.getContext('2d',window.RainPaintOptions);
    // Blobs repeat across the seam, so the band tiles without an edge.
    for(let k=0;k<9;k++){
      const x=(k*61.8+17)%512,y=30+(k*37)%36,r=58+(k*29)%44;
      for(const shift of [-512,0,512]){
        g.save();g.translate(x+shift,y);g.scale(1,.4);
        const q=g.createRadialGradient(0,0,0,0,0,r);
        q.addColorStop(0,'#a9cbe25c');q.addColorStop(.55,'#9dc0da26');q.addColorStop(1,'#9dc0da00');
        g.fillStyle=q;g.fillRect(-r,-r,r*2,r*2);g.restore();
      }
    }
    stormSheet=document.createElement('canvas');stormSheet.width=256;stormSheet.height=128;
    const h=stormSheet.getContext('2d',window.RainPaintOptions);
    h.translate(128,0);h.scale(1,.5);
    const q=h.createRadialGradient(0,0,0,0,0,128);
    q.addColorStop(0,'#cfe2ffd0');q.addColorStop(.35,'#9fbdf268');q.addColorStop(1,'#7fa2e000');
    h.fillStyle=q;h.fillRect(-128,0,256,256);
  }
  const fract=v=>v-Math.floor(v);
  function air(t,cam,shelter,amount){
    if(!mistSheet)airSheets();
    const open=1-.62*shelter;
    // Three bands at different depths. The nearest drifts and slides most.
    for(let k=0;k<3;k++){
      const w=[1500,1900,2400][k],hgt=[150,200,250][k],y=[352,470,566][k];
      const drift=reduce?0:(t+(1.355*sin(t*.31)+.241*sin(t*.83+1))*[1.2,1.4,1.6][k])*[7,13,22][k];
      const x=-((((drift+cam*[.05,.11,.2][k]+k*430)%w)+w)%w);
      sky.globalAlpha=[.26,.31,.36][k]*airThin*open*amount*(reduce?1:.86+.14*sin(t*.37+k*2.1));
      sky.drawImage(mistSheet,x,y,w,hgt);
      if(x+w<1280)sky.drawImage(mistSheet,x+w,y,w,hgt);
    }
    sky.globalAlpha=1;
    if(reduce||amount<1)return;
    // A far storm: about every twenty seconds the clouds brighten over a
    // full second and fade for three. Never a flash.
    const turn=Math.floor(t/21),u=t-turn*21-2-fract(sin(turn*12.9898)*43758.5)*12;
    if(u<=0||u>=4.4)return;
    const rise=min(1,u/1.2),fall=min(1,(4.4-u)/3.2);
    const swell=rise*rise*(3-2*rise)*fall*fall*(.88+.12*sin(u*2.6));
    sky.globalCompositeOperation='lighter';
    sky.globalAlpha=.58*swell*(1-.7*shelter);
    const x=140+fract(sin(turn*78.233)*12543.1)*1000;
    sky.drawImage(stormSheet,x-560,-6,1120,330);
    sky.globalCompositeOperation='source-over';sky.globalAlpha=1;
  }
  const heart=new Path2D('M0 10 C-2 7 -12 1 -12 -5 C-12 -12 -4 -14 0 -8 C4 -14 12 -12 12 -5 C12 1 2 7 0 10Z');
  const tulip=new Path2D('M0 10 Q-11 8 -10 -7 L-4 -2 L0 -12 L4 -2 L10 -7 Q11 8 0 10 M0 9 L0 15');
  let pain=0,painDir=1,notice=null,award=null;
  const technique={boost:'TRAM SURGE',canopy:'SILK DIVE',rail:'FLYING CUT',seal:'RETURN TO SENDER',
    glass:'SHATTER',sling:'HIGH TIDE',echo:'BREAKWATER'};
  const kick={x:0,y:0,age:1,duration:.15};
  function recoil(x,y,duration){
    if(reduce)return;
    if(kick.age<.035&&Math.hypot(x,y)<Math.hypot(kick.x,kick.y))return;
    kick.x=x;kick.y=y;kick.duration=duration;kick.age=0;
  }
  function impulse(){
    const u=min(1,kick.age/kick.duration);
    // One short directional push and a smaller return, always reaching zero.
    return sin(u*PI*2.45)*(1-u)**2*1.56;
  }
  const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Keep the hero's source independent of enemies drawn into the same
  // frame. Rewriting an already sampled canvas forces texture snapshots.
  const layers=Array.from({length:3},()=>document.createElement('canvas').getContext('2d',window.RainPaintOptions));
  let scale=1,foeLayer=0;
  function size(w,h){
    scale=w/1280;
    for(const paint of layers){
      const mirror=paint.canvas;
      mirror.width=Math.ceil(640*scale);mirror.height=Math.ceil(446*scale);
      paint.setTransform(scale,0,0,scale,320*scale,360*scale);
      paint.lineJoin='round';paint.lineCap='round';
    }
    RainCity.resize(w,h);
    for(const c of [ctx,sky]){
      c.canvas.width=w;c.canvas.height=h;c.setTransform(w/1280,0,0,h/720,0,0);
      c.lineJoin='round';c.lineCap='round';
    }
  }
  function line(x,y,u,v,color,w=1){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
  }
  function path(coords,fill,stroke,w=1){
    ctx.beginPath();ctx.moveTo(coords[0],coords[1]);
    for(let i=2;i<coords.length;i+=2)ctx.lineTo(coords[i],coords[i+1]);
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke()}
  }
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  function text(str,x,y,size,color=paper,align='left',weight=680,face='system-ui'){
    ctx.font=weight+' '+size+'px '+face;ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(str,x,y);
  }
  function diamond(x,y,r,color){
    path([x-r,y,x,y-r,x+r,y,x,y+r],color,ink,2);
    path([x-r*.65,y,x,y-r*.65,x+r*.65,y,x,y+r*.65],null,'#fff2be',1);
  }
  function toast(title,sub='',sec=2.7,color=gold){notice={title,sub,sec,full:sec,color}}
  function burst(x,y,color,count,speed,face=0){
    for(let i=0;i<count&&sparks.length<156;i++){
      const a=random()*PI*2,v=(.25+random())*speed;
      sparks.push({x,y,vx:(cos(a)+face*.6)*v,vy:sin(a)*v-84,color,life:random()*.32+.14});
    }
  }
  function effect(type,d){
    const {x,y,face}=d;
    if(type==='trick')accent(d);
    if(type==='step'||type==='land'||type==='jump'||type==='dash'){
      const walking=type==='step',landing=type==='land';
      const amount=walking?clamp(d.speed/710,.19,.58):landing?(d.plunge?1.48:clamp(d.velocity/810,.3,1.22)):.94;
      const where=walking?x+face*(d.speed*.056):x;
      if(!d.release&&!d.second&&!d.wall&&!(type==='dash'&&d.air)){
        ripples.push({x:where,y,life:.26,amount});
        for(let i=0;i<Math.ceil(amount*12)&&sparks.length<150;i++){
          const side=landing?(i%2?1:-1):-face;
          sparks.push({x:where+random()*13-7,y:y-2,vx:side*(46+random()*175)*amount,
            vy:-45-random()*160*amount,life:.07+random()*.14,color:i%3?'#c2ebffb5':'#fff6e5cf',drop:true});
        }
        if(landing&&d.plunge){
          ripples.push({x:where+face*14,y,life:.215,amount:1.17});
          recoil(face*2.2,1.4,.13);
        }else if(landing&&d.velocity>470)recoil(0,amount*3.8,.16);
      }
    }
    if(type==='rope'||type==='bridge')burst(x,y,'#ffce88',7,112,face);
    if(type==='cargo'&&d.count)recoil(1.6,1.3,.14);
    if(type==='manifest')burst(d.x,d.y,'#fdd68d',21,169,d.face);
    if(type==='bell'){
      burst(d.x,d.y,'#ffd886',16,244,d.face);
      if(!reduce)recoil(d.face*3,0,.16);
    }
    if(type==='spring'){
      burst(d.x,d.y-8,'#ffd681',12,165,d.face);
      ripples.push({x:d.x,y:d.y,life:.25,amount:1});
      if(!reduce)recoil(0,2.2,.17);
    }
    if(type==='hit'){
      if(d.source==='blade'){
        const force=(d.lethal?1.2:1)*(d.boss?1.14:1);
        const strength=d.combo===3?7.6:d.combo===2?4.6:3.6;
        // The grounded foot must stay at the same height through contact.
        // Send the shock along the cut, without a vertical camera bounce.
        recoil(face*force*strength,0,d.combo===3?.224:.138);
      }else if(d.source==='parry')recoil(face*5.6,-1.4,.156);
      else recoil(face*1.8,.48,.1);
    }
    if(type==='parry')recoil(-face*4.3,1.6,.127);
    if(type==='slam'){burst(x,y,gold,25,330,face);recoil(face*1.6,7.2,.23)}
    if(type==='hurt'){pain=.38;painDir=face;recoil(face*8.4,-4.5,.21)}
    if(type==='coin'&&d.flair){
      // The stamp lives by the wallet so it never hides a grapple or parry cue.
      award={name:technique[d.flair]||'TECHNIQUE',age:0};
    }else if(['coin','heal','relic'].includes(type))burst(x,y,type==='heal'?red:gold,12,110);
  }
  function advance(dt){
    if(award&&(award.age+=dt)>2.15)award=null;
    for(let i=accents.length-1;i>=0;i--)if((accents[i].age+=dt)>=accents[i].span)accents.splice(i,1);
    if(notice&&(notice.sec-=dt)<0)notice=null;
    pain=max(0,pain-dt);kick.age+=dt;
    for(let i=sparks.length-1;i>=0;i--){
      const q=sparks[i];q.life-=dt;
      if(q.life<0){sparks.splice(i,1);continue}
      q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=(q.drop?1320:700)*dt;
    }
    for(let i=ripples.length-1;i>=0;i--)if((ripples[i].life-=dt)<=0)ripples.splice(i,1);
  }
  function weather(t,cam,light=false,shelter=0,haze=0){
    sky.clearRect(0,0,1280,720);
    if(haze)air(t,cam,shelter,haze);
    // The street's wash is a style on the weather layer: no per-frame fill.
    const wash=haze&&grade||'';
    if(wash!==washed){washed=wash;sky.canvas.style.backgroundImage=wash}
    const share=(reduce?24:light?98:shower.length)*(1-.64*shelter)/shower.length;
    sky.globalAlpha=1-.38*shelter;
    const depth=1-.44*shelter;
    // Gusts lean the whole fall together. The sideways travel is the
    // integral of the same wind, so no streak ever jumps.
    const lean=reduce?1:1+.42*cos(t*.31)+.2*cos(t*.83+1);
    const blown=reduce?t:t+1.355*sin(t*.31)+.241*sin(t*.83+1);
    for(let band=0;band<3;band++){
      const veil=veils[band],n=round(veil.length*share);
      sky.beginPath();
      for(let i=0;i<n;i++){
        const d=veil[i],y=(d.y+t*780*d.s)%860-50;
        const x=((d.x-blown*114*d.s-cam*d.s*.18)%1480+1480)%1480-80;
        sky.moveTo(x,y);sky.lineTo(x-2.6*d.s*depth*lean,y+18*d.s*depth);
      }
      sky.lineWidth=veilWidth[band];
      sky.strokeStyle=light?'#e2f6ff38':veilTint[band];sky.stroke();
    }
    sky.globalAlpha=1;
  }
  // Under the three glass roofs, rain reads as streaks on the far panes.
  // Keep existing drops in phase as we cross the connecting arcade.
  function roof(s,cam){
    const i=s.index,covered=i>=2&&i<=4?1:0;
    if(!s.level.link||(i!==1&&i!==4))return covered;
    const f=clamp((cam-s.level.link.origin+4800)/2320,0,1);
    return i===1?f:1-f;
  }
  function hook(h,p,lit,t){
    const x=h.x,y=h.y;
    RainPassage.pulley(ctx,x,y,lit,t,p.hook?.x===h.x);
    if(p.hook?.x===h.x&&p.hook.y===h.y){
      const hand=Ronin.hookHand?.(p)||{x:p.x,y:p.y-112};
      line(hand.x,hand.y,x,y+8,ink,5);line(hand.x,hand.y,x,y+8,gold,2.4);
    }
  }
  function onRaisedSpan(s,h){
    return s.p.ground&&s.bridge?.openAt!=null&&h.x>s.bridge.x&&h.x<s.bridge.x+s.bridge.w;
  }
  // A single stamped tulip die serves both the wallet and the world.
  const ticket=document.createElement('canvas');
  ticket.width=ticket.height=80;
  {
    const g=ticket.getContext('2d',window.RainPaintOptions);
    g.translate(40,40);
    const metal=g.createLinearGradient(-20,-35,20,35);
    for(const [t,c] of [[0,'#fff7cc'],[.36,'#ffcd70'],[.6,'#d37a29'],[1,'#ffdb82']])metal.addColorStop(t,c);
    g.fillStyle=metal;g.strokeStyle='#411e1d';g.lineWidth=4;
    g.beginPath();g.arc(0,0,37,0,2*PI);g.fill();g.stroke();
    g.lineWidth=2;g.beginPath();g.arc(0,0,29,0,2*PI);g.stroke();
    g.scale(1.75,1.75);g.translate(0,-1);g.fillStyle='#662b22';g.fill(tulip);g.stroke(tulip);
  }
  let bloom=true;
  // The lantern passes keep their own few sprites: the shared light cache
  // can be full on a busy street, and an uncached glow is a fresh gradient.
  const lampSprites=new Map();
  function stamp(x,y,r,tint,alpha){
    let a=lampSprites.get(tint);
    if(!a){
      a=document.createElement('canvas');a.width=a.height=256;
      glow(a.getContext('2d',window.RainPaintOptions),128,128,128,tint);
      lampSprites.set(tint,a);
    }
    const old=ctx.globalAlpha;ctx.globalAlpha=old*alpha;
    ctx.drawImage(a,x-r,y-r,r*2,r*2);ctx.globalAlpha=old;
  }
  function items(s,cam,t){
    const margin=640/(s.p.frameScale||1)-640;
    for(const h of s.level.hooks){
      if(h.track!=null && !(s.nearHook===h&&!s.nearRail) && s.p.hook?.x!==h.x)continue;
      if(abs(h.x-cam-640)<815+margin)hook(h,s.p,h===s.nearHook&&!onRaisedSpan(s,h),t);
    }
    for(const k of s.level.streetLamps){
      if(abs(k.x-cam-640)>750+margin)continue;
      if(bloom){
        // The shaft in the rain and the smeared streaks on the wet deck sit
        // behind the post and the cast, so neither is ever washed by them.
        const breath=reduce?.8:.74+.1*sin(t*1.3+k.x*.01);
        const shimmer=reduce?1:.78+.22*sin(t*4.7+k.x*.07);
        ctx.globalCompositeOperation='lighter';
        ctx.save();ctx.translate(k.x,k.y-76);ctx.scale(.62,1);
        stamp(0,0,104,'#ffb66a26',breath);ctx.restore();
        ctx.save();ctx.translate(k.x,k.y+5);ctx.scale(1,.055);
        stamp(0,0,170,'#ffa2487a',breath*shimmer);ctx.restore();
        ctx.save();ctx.translate(k.x+(reduce?0:3*sin(t*2.3+k.x)),k.y+13);ctx.scale(.5,.05);
        stamp(0,0,150,'#ffc27a5c',breath*(1.56-shimmer));ctx.restore();
        ctx.globalCompositeOperation='source-over';
      }
      RainPassage.lantern(ctx,k.x,k.y,false,t);
      if(bloom){
        // A wide breath of warm light in the wet air, behind the cast.
        ctx.globalCompositeOperation='lighter';
        glow(ctx,k.x,k.y-165,168,'#ff9d3a2b',reduce?.8:.74+.1*sin(t*1.3+k.x*.01));
        ctx.globalCompositeOperation='source-over';
      }
    }
    for(const item of s.level.pickups){
      if(item.taken||item.x<cam-50-margin||item.x>cam+1330+margin)continue;
      const x=item.x,y=item.y+sin(t*3+x*.016)*5;
      if(item.kind==='coin'){
        glow(ctx,x,y,30,'#ffd26c77');ctx.drawImage(ticket,x-12,y-12,24,24);
      }else{
        const rose=item.kind==='heart',c=rose?red:ice;
        glow(ctx,x,y,44,c+'a8');ctx.save();ctx.translate(x,y);
        ctx.fillStyle=c;ctx.strokeStyle=ink;ctx.lineWidth=4;
        const shape=rose?heart:tulip;ctx.stroke(shape);ctx.fill(shape);ctx.restore();
      }
    }
    if(s.gate)RainPassage.lock(ctx,s.gate,cam,0);
    if(s.oldGate)RainPassage.lock(ctx,s.oldGate,cam,s.time-s.oldGate.at);
    RainPassage.manifest(ctx,s.post,s.time,cam,!reduce);
    const {x,y}=s.level.exit;
    if(!s.level.link&&x-cam<1380+margin){
      const age=s.clearedAt!=null?s.time-s.clearedAt-.48:
        s.oldGate?s.time-s.oldGate.at:1;
      RainPassage.signal(ctx,x,y,s.cleared,t,reduce?1:age);
    }
  }
  // Lantern light lands on whatever stands near it: a warm kiss on the
  // cast and the boards (masked to what is already painted), a soft shaft
  // in the rain and a smeared streak on the wet deck. Three cached sprite
  // draws per lamp on screen; away from the lamps this costs nothing.
  function lampLight(s,cam,t,p){
    const margin=640/(s.p.frameScale||1)-640;
    const wetRoof=roof(s,cam)>.5;
    for(const k of s.level.streetLamps){
      if(abs(k.x-cam-640)>830+margin)continue;
      const breath=reduce?.8:.74+.1*sin(t*1.3+k.x*.01);
      // Two lobes, one to each side: whoever stands beside the lamp takes
      // the warmth, while the post between them keeps its own colours.
      // Only when somebody is there to take it; the masked pass is the
      // one costly draw here.
      let west=abs(p.x-k.x+84)<190,east=abs(p.x-k.x-84)<190;
      for(const e of s.enemies){
        if((e.role||e.kind)==='drone'||abs(e.y-k.y)>230)continue;
        if(abs(e.x-k.x+84)<190)west=true;
        if(abs(e.x-k.x-84)<190)east=true;
      }
      ctx.globalCompositeOperation='source-atop';
      if(west)stamp(k.x-84,k.y-112,140,'#ff8f2e22',breath);
      if(east)stamp(k.x+84,k.y-112,140,'#ff8f2e22',breath);
      ctx.globalCompositeOperation='lighter';
      if(!reduce&&!wetRoof){
        // Near drops turn gold for the instant they cross the lamp's breath.
        ctx.beginPath();
        for(let i=0;i<9;i++){
          const u=fract(sin(i*12.9898+k.x)*43758.5),v=fract(sin(i*78.233+k.x)*12543.1);
          const x=k.x+(u-.5)*230,y=k.y-262+(v*250+t*(470+260*u))%250;
          if(abs(x-k.x)+abs(y-k.y+165)*.8>150)continue;
          ctx.moveTo(x,y);ctx.lineTo(x-2.4,y+15);
        }
        ctx.lineWidth=1.3;ctx.strokeStyle='#ffd9a06e';ctx.stroke();
      }
    }
    ctx.globalCompositeOperation='source-over';
  }
  // Each street keeps its own night: a thin wash, strongest in the sky.
  const grades=['#3f6fd8','#ff4a2a','#4f8fd4','#ff8a3c','#2fd4e6','#e0705c','#b04fc0'].map((c,i)=>{
    const a=['0c','14','12','0b','11','0c','0f'][i];
    return `linear-gradient(${c+a},${c}07 30%,${c}00 50%)`;
  });
  let grade=null,washed='';
  function figure(actor,render,t,reflections){
    const surface=Nocturne.receiver(actor);
    if(!surface)return render(ctx,actor,t,t);
    const standing=abs(surface.y-actor.y)<4&&(actor.role||actor.kind)!=='drone';
    const depth=surface.kind==='train'?8:surface.thin?10:RainCity.three?23:16;
    const x=surface.x-actor.x;
    const paint=layers[actor.kind?1+(foeLayer++%2):0],mirror=paint.canvas;
    paint.clearRect(-320,-360,641,448);
    paint.save();const lead=render(paint,actor,t,t);paint.restore();
    Nocturne.shade(ctx,actor,surface,mirror,scale);
    if(standing&&reflections){
    ctx.save();ctx.beginPath();ctx.rect(x,0,surface.w,depth);ctx.clip();
    const rows=depth<12?4:8;
    const column=actor.stats?.height||148;
    ctx.scale(1,-depth/(column+11));
    const row=(column+11)/rows;
    for(let i=0;i<rows;i++){
      const r=i/rows;
      ctx.globalAlpha=(.83-.48*r)*(actor.kind ? (actor.kind==='viper' ? .80 : .9) : 1);
      const shift=sin(t*3.3+i*1.16+actor.x*.053)*(.43+r*2.94)+r*2.2*cos(i+t*5.2);
      ctx.drawImage(mirror,72*scale,(360-row*(i+1))*scale,496*scale,row*scale,
        -248+shift,-row*(i+1),496,row+.63);
    }
    ctx.restore();
    }
    ctx.drawImage(mirror,-320,-360,mirror.width/scale,mirror.height/scale);

    return lead;
  }
  // The foot, not the hit event, presses water out of the boards. Keep a
  // single short wake in deck coordinates so it rides the skiff or tram.
  const plant={id:-1,deck:null};
  function wetStep(p,sole,time){
    if(reduce)return;
    if(p.ground&&p.surface&&sole&&sole.lift<.3&&p.action==='attack'&&
       p.swingId!==plant.id&&p.progress>.155&&p.progress<.365&&p.aerialSwing!==p.swingId){
      const x=p.x-p.surface.x+p.face*(sole.x+6);
      if(x>4&&x<p.surface.w-4){
        plant.id=p.swingId;plant.at=time;plant.deck=p.surface;plant.x=x;
        plant.face=p.face;plant.weight=p.combo===3?1:p.combo===2?.78:.62;
      }
    }
    if(!plant.deck)return;
    const age=time-plant.at;
    if(age>.182||age<0||plant.deck.goneUntil){plant.deck=null;return}
    const deck=plant.deck,u=age/.182,w=plant.weight;
    const x=deck.x+plant.x,y=deck.y;
    ctx.save();ctx.translate(x,y);ctx.scale(plant.face,1);
    ctx.globalAlpha=.55*w*(1-u)*(1-u);
    ctx.strokeStyle='#b7def3';ctx.lineWidth=1.17;
    ctx.beginPath();ctx.ellipse(0,.8,11+26*w*u,1+2.4*u,0,0,PI);ctx.stroke();
    for(let j=0;j<7;j++){
      const v=u*(1.11+(j%4)*.17);
      if(v>=1)continue;
      const side=j%3?1:-1;
      const dx=side*(8+v*w*(23+(j%5)*6));
      if(plant.x+dx*plant.face<0||plant.x+dx*plant.face>deck.w)continue;
      const dy=-v*(1-v)*w*(15+(j*23)%37);
      ctx.globalAlpha=(1-v)*w*.85;
      line(dx,dy,dx-side*1.65,dy+(1-2*v)*2.46,j%2?'#a0cbe8':'#fff3da',1.15);
    }
    ctx.restore();
  }
  function bar(x,y,width,height,enemy,now,tint){
    const health=max(0,enemy.hp/enemy.maxHp);
    const lag=clamp(1-(now-enemy.hitAt-.07)/.35,0,1);
    const previous=(enemy.hpBefore||0)/enemy.maxHp;
    if(lag>0&&previous>health){
      rect(x+width*health,y,(previous-health)*width*lag,height,lag>.84?'#fff1c1':'#f0885e');
    }
    rect(x,y,width*health,height,tint);
  }
  // Paint warnings on the wet boards. A row of arrows shows the range
  // of a dash, while a narrowing ripple pinpoints the origin of two waves.
  function warning(e){
    const u=e.progress, slam=e.move==='slam';
    if(!slam && e.move!=='rush' && e.move!=='lunge')return;
    const tint=e.kind==='collector'?'#ff4a86':e.kind==='viper'?'#ff5552':'#ff7638';
    ctx.save();ctx.scale(e.face,1);ctx.translate(0,-3);
    ctx.globalCompositeOperation='lighter';
    if(slam){
      ctx.translate(98,0);
      const radius=17+91*(1-u);
      ctx.fillStyle=tint;ctx.strokeStyle=tint;
      ctx.globalAlpha=.13+.18*u;
      ctx.beginPath();ctx.ellipse(0,0,radius,4+radius*.078,0,0,PI*2);ctx.fill();
      ctx.lineWidth=1.8;ctx.globalAlpha=.58+.28*u;ctx.stroke();
      for(let j=0;j<2;j++){
        ctx.scale(-1,1);
        const x=27+u*59;
        line(0,0,x,0,tint,1.6);
        path([x-8,-4,x+1,0,x-8,4],null,'#ffd086',2);
      }
      ctx.globalAlpha=.33+.54*u;
      path([-7,-22+u*9,0,-14+u*9,7,-22+u*9],null,'#ffecc4',2);
    }else{
      const w=e.range;
      ctx.globalAlpha=.12+.1*u;line(0,0,w,0,tint,9);
      ctx.globalAlpha=.38;line(0,0,w,0,tint,1.5);
      ctx.globalAlpha=.7;line(0,0,w*u,0,'#ffc385',2);
      for(let x=w;x>36;x-=36){
        const v=clamp((u*w-x+22)/22,0,1);
        ctx.globalAlpha=.47+v*.37;
        path([x-8,-5,x,0,x-8,5],null,v>.4?'#ffda97':tint,2.3);
      }
    }
    ctx.restore();
  }
  function enemy(e,t,reflections){
    const h=e.stats.height+(RainFoes.lift?.(e,t)||0)+(e.elite?25:e.kind==='ronin'?10:0);
    if(e.echo&&e.hp>0){
      // The return tide stays where the first wave broke, even if the
      // Ferryman has turned away. Two notches meet just as it rebounds.
      const a=e.echo,remain=clamp((a.at-t)/.76,0,1);
      ctx.save();ctx.translate(a.x-e.x,a.y+21-e.y);
      for(const dir of [-1,1]){
        const x=dir*(10+76*remain);
        line(0,0,x,0,'#60111c',5);
        line(0,0,x,0,'#ff884a',2);
        path([x+dir*9,-11,x,-5,x+dir*9,1],null,'#ffdf9d',2.5);
      }
      path([0,-8,-5,-15,0,-23,5,-15],'#f75829','#fff3cc',1.5);
      ctx.restore();
    }
    if(e.action==='windup')warning(e);
    RainFoes.tell?.(ctx,e,t);
    figure(e,RainFoes.draw,t,reflections);
    const pin=e.pin&&(RainFoes.pin?.(e,t)||e.pin);
    if(pin&&t-pin.at<(e.hp<=0?.1:.38)){
      const age=t-pin.at,metal=!!e.pin?.metal;
      const kick=metal?age*age*460:0;
      ctx.save();
      ctx.globalAlpha=clamp(1-(age-(metal?.09:.22))/.14,0,1);
      RainPassage.arrow(ctx,pin.x-Math.cos(pin.angle)*kick,pin.y+kick*.74,
        pin.angle+sin(age*117)*.14*Math.exp(-age*15)+kick*.033,metal?62:54);
      ctx.restore();
    }
    if(e.boss||e.hp<=0)return;
    if(e.marked)diamond(0,-h-31,10,gold);
    if(e.hp!==e.maxHp||e.marked){
      rect(-27,-h-15,54,7,ink);bar(-25,-h-13,50,3,e,t,e.marked?gold:red);
    }
  }
  function motion(p,t){
    if(p.action==='dash'){
      const u=p.progress;
      ctx.save();ctx.scale(p.face,1);ctx.globalAlpha=sin(u*PI)*.83;
      const span=min(184,p.actionTime*1190);
      // Silk and gold leaf follow the cape. The lower wake stays on the
      // deck and disappears entirely when the dash leaves the ground.
      if(!reduce)for(let j=0;j<4;j++){
        const y=-104+j*9+sin(u*PI)*12;
        const x=-span*(1.22-j*.139);
        const crest=sin(PI*(u-.17*j))*14;
        ctx.beginPath();ctx.moveTo(x,y-crest);
        ctx.bezierCurveTo(x*.76,y-crest+14,x*.46,y-9,-9,y);
        ctx.quadraticCurveTo(x*.49,y+9-j,x,y-crest);
        ctx.fillStyle=['#fecc82d6','#c50d38a6','#f32f4a93','#ffae6966'][j];ctx.fill();
      }
      if(p.ground&&!reduce){
        path([-span,-1,-span*.35,-4,29,-3,-23,-1],'#8ef2f6ab');
        for(let j=0;j<6;j++){
          const x=-span*(.13+.14*j),y=-1-(4+j*2)*sin(PI*u);
          line(x,y,x+4+j,y+2,'#ddfffeca',1.4);
        }
      }
      glow(ctx,-37,-69,57,'#ff322364');
      ctx.restore();
    }
    if(p.action==='parry'){
      const u=p.progress, caught=p.deflected&&p.counterAt<=t;
      ctx.save();ctx.scale(p.face,1);ctx.translate(9,-80);
      ctx.globalAlpha=sin(PI*u)*.87;
      glow(ctx,58,-16,68,caught?'#ffbd53a8':'#82fffe9a');
      // Tapered brush marks follow the brace, then give way to the
      // counter glint on the guard. Leave the opponent's tell visible.
      const rise=reduce?0:10*(1-u);
      ctx.translate(0,rise);
      ctx.beginPath();ctx.moveTo(27,-72);ctx.bezierCurveTo(66,-48,92,5,46,54);
      ctx.bezierCurveTo(77,9,74,-30,27,-72);ctx.fillStyle=caught?'#ffe190':'#a1faff';ctx.fill();
      ctx.beginPath();ctx.moveTo(57,-49);ctx.quadraticCurveTo(92,-4,64,39);
      ctx.lineWidth=1.25;ctx.strokeStyle='#f4fffe';ctx.stroke();
      path([66,-36,72,-30,78,-14,73,-22],caught?'#ffc55c':'#78e6ff');
      ctx.restore();
    }
    if(p.action==='bow'&&!p.fired){
      ctx.save();ctx.translate(0,-114);ctx.rotate(p.aim);
      ctx.globalAlpha=min(.85,p.progress*6);
      line(88,0,138,0,'#affcfd65',1);
      line(142,-3,151,0,'#c4ffffb5',1.4);line(142,3,151,0,'#c4ffffb5',1.4);
      ctx.restore();
    }
  }
  // Brass seals from the Collector, cinders from the engine room. The broad
  // stroke ends at the damaging core. Reflected shots all share a cyan wake.
  const petals=new Path2D('M-17 0Q-22 -6 -10 -6L-7 -3Q-9 -9 -3 -10L7 0L-3 10Q-9 9 -7 3L-10 6Q-22 6 -17 0Z');
  const pressure=new Path2D('M-50 20 Q-29 15 -25 1 L-22 8 Q-10 0 -9 -17 L-5 -11 Q-1 -13 -1 -24 Q11 -13 9 6 L15 14 L17 21Z');
  const rune=new Path2D('M-19 -2L-7 -7 L8 0 L-7 7 L-19 2Z');
  function breaker(q,t,metal){
    // Glancing wake, lit from within. It stays upright in both directions.
    const c=metal?'#ff792b':'#ff5186';
    ctx.save();ctx.translate(q.x,q.y);ctx.scale(q.vx>0?1:-1,1);
    glow(ctx,-2,7,54,c+'97');
    const f=sin(t*29)*.13;
    ctx.translate(0,23);ctx.scale(1,1+f);ctx.translate(0,-23);
    ctx.fillStyle=metal?'#b03616':'#ad1849';ctx.fill(pressure);
    ctx.lineWidth=1.6;ctx.strokeStyle='#ffcd83';ctx.stroke(pressure);
    path([-32,18,-15,11,-12,-3,-9,5,1,-14,3,7,11,18],c,'#fff6c8',1.45);
    path([-22,20,-4,9,-1,1,6,19],'#fff4c1');
    line(-74,21,14,21,c+'af',3.5);
    for(let j=0;j<8;j++){
      const age=(j*.13+t*2.4)%1,h=24-age*(1-age)*(75+59*sin(j*3.1+1.72));
      line(-22-age*97,h,-16-age*97,h+1,age<.65?'#fff0c6':c,2-age);
    }
    ctx.restore();
  }
  function signalShot(q,t){
    const who=q.source?.kind,seal=who==='collector',boiler=who==='ferryman',back=q.friendly;
    if(q.kind==='wave'){breaker(q,t,boiler);return}
    const tint=back?'#60fff4':seal?'#ff4e9b':boiler?'#ff7628':who==='hunter'?'#ff725a':'#ffa132';
    const edge=back?'#b4ffff':'#ffe1a2';
    ctx.save();ctx.translate(q.x,q.y);ctx.rotate(Math.atan2(q.vy,q.vx));
    glow(ctx,-1,0,back?43:33,tint+'a6');
    line(-44,0,-3,0,tint+'70',5.7);
    line(-29,0,-2,0,tint,2);
    if(reduce===false){
      for(let j=0;j<3;j++){
        const life=(t*4.4+j/3)%1,u=-20-40*life,v=(6+life*4)*sin(t*17+4*j);
        line(u,v,u+8,v*.72,edge+'c1',1.6-life);
      }
    }
    if(seal&&!back){
      ctx.scale(1,.86+.14*cos(t*21));
      ctx.fillStyle='#591b3f';ctx.fill(petals);
      ctx.lineWidth=1.3;ctx.strokeStyle='#ffb961';ctx.stroke(petals);
      path([-11,-6,6,0,-11,6,-8,0],tint,'#ffc798',1);
      line(-10,0,6,0,'#fff8ca',2.5);
    }else if(boiler&&!back){
      ctx.fillStyle='#64180e';ctx.beginPath();ctx.arc(-2,0,9.4,0,PI*2);ctx.fill();
      ctx.strokeStyle='#fea44e';ctx.lineWidth=1.5;ctx.stroke();
      ctx.rotate(t*23);
      for(let j=0;j<4;j++){
        ctx.rotate(PI*.5);
        line(-8,0,-2,3,tint,2.6);
      }
      ctx.fillStyle='#fff8bd';ctx.beginPath();ctx.arc(0,0,4.4,0,PI*2);ctx.fill();
    }else{
      ctx.fillStyle=tint;ctx.fill(rune);ctx.strokeStyle=ink;ctx.lineWidth=1.7;ctx.stroke(rune);
      line(-15,0,6,0,edge,2.6);line(-8,0,5,0,'#fcffff',1.4);
      if(back){line(-34,-4,-13,-7,ice,1.2);line(-34,4,-13,7,ice,1.2)}
    }
    ctx.restore();
  }
  function projectiles(s){
    for(const q of s.shots){
      if(q.kind==='ember')continue;
      if(q.kind==='arrow'){
        ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.a);
        const wake=q.trail;
        line(-55-98*wake,0,-30,0,'#3cccfd37',4);
        line(-47-61*wake,.4,-22,.4,'#85f7ff76',1.3);
        line(-64-32*wake,2,-60,2,'#ff8a5b8e',1.4);
        glow(ctx,-7,0,17,'#5ff6ff88');
        RainPassage.arrow(ctx,0,0,0,69);
        ctx.restore();continue;
      }
      if(window.RainFoes?.projectile?.(ctx,q,s.time))continue;
      signalShot(q,s.time);
    }
    for(const q of sparks){
      ctx.globalAlpha=min(1,q.life*8);
      const span=q.drop?.018:.035;
      line(q.x,q.y,q.x-q.vx*span,q.y-q.vy*span,q.color,q.drop?1.25:2);
    }
    for(const r of ripples){
      ctx.globalAlpha=r.life*2*r.amount;ctx.beginPath();ctx.ellipse(r.x,r.y,6+(.26-r.life)*180*r.amount,3*r.amount,0,0,2*PI);
      ctx.strokeStyle=ice;ctx.lineWidth=1.5;ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  function prompt(action,label,x,y,timing){
    const key=RainInput.label(action);
    if(!key)return;
    ctx.font='750 15px monospace';
    const kw=max(30,Math.ceil(ctx.measureText(key).width)+15);
    ctx.font='620 16px system-ui';
    const timed=typeof timing==='boolean';
    const w=ctx.measureText(label).width+kw+38+(timed?56:0);
    y=clamp(y,126,690);
    const left=clamp(x-w/2,20,1260-w);
    rect(left,y-28,w,43,'#061020f5');
    const muted=timed&&!timing;
    rect(left+6,y-22,kw,31,timing?gold:muted?'#26364a':paper);
    text(key,left+6+kw/2,y,15,muted?'#cfdfef':ink,'center',750,'monospace');
    text(label,left+kw+18,y,16,paper,'left',620);
    if(timed){
      // Hold the text still. Shape and wording convey the change too.
      const r=left+w;
      line(r-61,y-19,r-61,y+6,timing?gold:'#516178');
      if(timing){
        line(left,y-28,r,y-28,gold,2);
        for(const side of [-1,1]){
          const x=side===1?r:left;
          path([x+side*13,y-15,x+side*5,y-6,x+side*13,y+3],null,gold,3);
        }
      }
      text(timing?'READY':'WAIT',r-31,y-1,15,timing?gold:'#bccce1','center',800,'monospace');
    }
  }
  // Small enamel hearts: dark lip, ruby body and a single reflected window.
  const enamelHeart=document.createElement('canvas');enamelHeart.width=120;enamelHeart.height=112;
  {
    const c=enamelHeart.getContext('2d',window.RainPaintOptions);c.scale(4,4);c.translate(15,14);
    const ruby=c.createRadialGradient(-5,-6,1,1,0,13);
    ['#ffafa0','#ff5456','#e52b43','#8a122b'].forEach((col,i)=>ruby.addColorStop(i/3,col));
    c.strokeStyle='#370f22';c.lineWidth=3;c.stroke(heart);c.strokeStyle='#e8996b';c.lineWidth=1.3;c.stroke(heart);
    c.fillStyle=ruby;c.fill(heart);
    c.fillStyle='#fff4da';c.beginPath();c.ellipse(-5.8,-6.5,2.5,1.19,-.42,0,Math.PI*2);c.fill();
    c.beginPath();c.moveTo(1,8);c.quadraticCurveTo(9,1,9,-3);c.strokeStyle='#ff8c62';c.lineWidth=.9;c.stroke();
  }
  function hud(s,cam,t,save,fps){
    const p=s.p;
    if(pain){
      const gradient=ctx.createRadialGradient(640+painDir*94,360,168,640+painDir*145,360,808);
      gradient.addColorStop(0,'#ee222200');gradient.addColorStop(1,'#ed2424cb');
      ctx.globalAlpha=min(1,pain*3);rect(0,0,1280,720,gradient);ctx.globalAlpha=1;
    }
    const w=max(213,50+p.maxHp*32);
    const z=p.frameScale||1,shift=p.frameLift||0;
    const headY=(p.y+shift-164)*z,px=640+(p.x-cam-640)*z;
    const lower=680;
    const half=640/z;
    const fade=clamp((headY-45)/68,.27,1);
    if(px<w+95)ctx.globalAlpha=fade;
    path([30,26,w+30,26,w+16,104,30,104],'#040e1eea','#8297aa60');
    rect(30,26,3,78,red);
    for(let i=0;i<p.maxHp;i++){
      ctx.save();ctx.translate(64+32*i,55);
      const lost=i===p.hp?clamp(1-(s.time-p.hitAt)/.38,0,1):0;
      if(lost>0)ctx.scale(1+.28*lost,1+.28*lost);
      if(i<p.hp)ctx.drawImage(enamelHeart,-15,-14,30,28);else{ctx.fillStyle=lost>.77?'#ffede1':'#344457';ctx.fill(heart)}
      if(lost>0){ctx.globalAlpha*=lost;ctx.strokeStyle=red;ctx.lineWidth=2;ctx.stroke(heart)}
      ctx.restore();
    }
    rect(51,79,w-51,7,'#2a4555');rect(51,79,(w-51)*p.energy/p.maxEnergy,7,ice);
    rect(51,79,(w-51)*p.energy/p.maxEnergy,1.65,'#c9fff3');
    rect(51,84,(w-51)*p.energy/p.maxEnergy,2,'#248a9c');
    if(s.signal?.claimed)RainSignal.ward(ctx,w+51,65,reduce?0:s.time);
    ctx.globalAlpha=px>920?fade:1;
    path([978,26,1250,26,1250,103,964,103],'#040e1eea','#8297aa60');
    text('0'+(s.index%7+1),1006,56,16,gold,'center',700,'monospace');
    line(1023,40,1017,59,'#8593a1',1.2);
    text(s.level.name.toUpperCase(),1035,56,s.level.name.length>17?13:17);
    const progress=clamp(p.x/s.level.width,0,1);
    rect(986,69,231,3,'#324357');rect(986,69,231*progress,3,ice);
    ctx.drawImage(ticket,1205,78,20,20);text(save.cash+' TOKENS',1199,93,14,gold,'right',670,'monospace');
    if(award){
      const a=clamp(min(award.age/.09,(2.15-award.age)/.34),0,1);
      ctx.save();ctx.globalAlpha*=a;
      ctx.translate(0,reduce?0:-7*(1-a));
      path([985,107,1250,107,1250,139,975,139],'#051522f2','#ffd58b96');
      text(award.name,997,128,15,paper,'left',750,'monospace');
      text('+1',1196,129,17,gold,'right',720,'monospace');
      ctx.drawImage(ticket,1204,112,22,22);
      ctx.restore();
    }
    if(!s.level.bossKind||s.targetsLeft){
      text(s.nextTarget?.patrol?'PATROL':s.targetsLeft?'MARKED   '+s.targetsLeft:'PATH CLEAR',987,93,12,s.targetsLeft?gold:ice,'left',650,'monospace');
      const target=s.nextTarget;
      if(target&&!(s.signal?.visible&&s.signal.kind==='order')&&!s.machine?.active&&abs(target.x-cam-640)>half+18){
        const dir=target.x<cam?-1:1,x=dir===1?1249:31,y=clamp((target.y+shift-90)*z,160,560);
        path([x-dir*15,y-11,x+dir*6,y,x-dir*15,y+11],gold,ink,3);
      }
    }
    ctx.globalAlpha=1;
    if(s.boss){
      if(px>352&&px<910)ctx.globalAlpha=fade;
      const e=s.boss;
      rect(391,32,498,50,'#030e1ef0');
      text(({collector:'THE COLLECTOR',janissary:'THE IVORY JANISSARY',cranequeen:'THE CRIMSON CRANE',basilisk:'THE BASILISK',emperor:'THE IMMORTAL EMPEROR'})[e.kind]||'THE IRON FERRYMAN',640,56,17,paper,'center');
      rect(403,66,474,6,'#3f2834');bar(403,66,474,6,e,s.time,red);
      ctx.globalAlpha=1;
    }
    if(fps)text(fps+' FPS',35,s.journey?.gift?156:130,16,ice,'left',700,'monospace');
    // Keep notices off the landing area. A memory can last four seconds
    // and must not displace cable, dive or guard prompts during that time.
    if(notice&&!(s.cleared&&s.level.link&&p.x>=s.level.link.start)){
      const n=notice,top=s.boss?85:29;
      ctx.font='720 16px system-ui';
      const titleWidth=ctx.measureText(n.title).width;
      ctx.font='500 16px system-ui';
      const span=max(222,titleWidth+42,ctx.measureText(n.sub).width+42);
      const x=640-span/2,h=n.sub?61:37;
      const near=abs(px-640)<span/2+57;
      const opacity=clamp(min(n.sec,n.full-n.sec)*6,0,1);
      ctx.globalAlpha=opacity*(near?clamp((headY-top-h+22)/56,.26,1):1);
      const y=top-(reduce?0:6*(1-opacity));
      path([x+6,y,x+span,y,x+span-6,y+h,x,y+h],'#030e1ef2','#8297aa65');
      line(x+span*.31,y,x+span*.69,y,n.color,1.5);
      text(n.title,640,y+24,16,n.color,'center',720);
      if(n.sub)text(n.sub,640,y+47,16,paper,'center',500);
      ctx.globalAlpha=1;
    }
    if(s.machine?.active||s.machine?.near||s.journey?.active||s.signal?.visible||s.streetWorks?.until>s.time)return;
    if(!p.ground&&p.action==='fall'&&p.airJump&&p.vy>460&&p.y>520){
      if(s.nearHook)prompt('grapple','Grapple',px,(p.y+shift-180)*z);
      else prompt('jump','Jump again',px,(p.y+shift-180)*z);
      return;
    }
    if(p.hook?.rail&&p.progress>.16&&p.progress<.94){
      if(p.hook.armed){
        rect(541,lower-28,198,36,'#061020ed');
        text('FLYING CUT READY',640,lower-4,15,ice,'center',700,'monospace');
      }else prompt('attack','Prepare a flying cut',640,lower);
    }else if(p.surface?.waiting){
      const distance=p.surface.x+p.surface.w*.5-p.x;
      if(abs(distance)<168)prompt('attack','Ring the lift bell',640,lower);
      else prompt(distance<0?'left':'right','Move to the bell',640,lower);
    }else if(p.hp>0&&p.action!=='grapple'){
      const hint=s.level.hints.find(h=>abs(p.x-h.x)<222&&abs(p.y-h.y)<135);
      if(typeof s.trick?.ready==='boolean')prompt(s.trick.action,s.trick.text,640,lower,s.trick.ready);
      else if(s.post?.near&&p.energy>=21&&!p.hook&&!p.duration)prompt(s.bowMark?'bow':'knot','Shoot the red lantern',640,lower);
      else if(s.nearKnot&&p.ground&&p.action!=='attack'&&p.energy>=21){
        const bridge=s.nearKnot.load===s.bridge;
        if(bridge&&abs(p.x-s.nearKnot.x)<159)prompt('attack','Cut the knot to raise the bridge',640,lower);
        else prompt(s.bowMark?'bow':'knot',bridge?'Shoot the knot to raise the bridge':'Drop the load onto the patrol',640,lower);
      }
      else if(s.nearRail)prompt('grapple','Ride, then tap '+RainInput.label('attack'),640,lower);
      else if(s.trick)prompt(s.trick.action,s.trick.text,640,lower);
      else if(p.surface?.kind==='awning')prompt('jump','Spring to the gallery',640,lower);
      else if(s.nearHook&&p.x<s.nearHook.x&&!onRaisedSpan(s,s.nearHook))prompt('grapple',s.index===0&&p.x<900?'Ride the cable to the train':'Grapple',640+(s.nearHook.x-cam-640)*z,(s.nearHook.y+68+shift)*z);
      else if(hint)prompt(hint.action,hint.text,640,lower);
    }
  }
  // Backpedalling changes locomotion, but a guard faces the incoming blow.
  // Keep one presentation object per hero so pose history survives a parry,
  // and never write the visual direction into the simulation.
  const portraits=new WeakMap();
  function drawnHero(player){
    let pose=portraits.get(player);
    if(!pose){pose=Object.create(player);portraits.set(player,pose)}
    pose.face=player.action==='parry'&&player.braceFace||player.face;
    return pose;
  }
  function draw(s,cam,t,save,fps,showHUD=true){
    const impact=save.steady?0:impulse();
    const worldX=cam-kick.x*impact,shift=s.p.frameLift||0,z=s.p.frameScale||1;
    const reflections=!save.simpleLight;
    foeLayer=0;bloom=reflections;
    Nocturne.begin(s,t);
    RainCity.draw(s,worldX,t,reflections,shift);
    ctx.clearRect(0,0,1280,720);ctx.save();
    ctx.translate(640,0);ctx.scale(z,z);ctx.translate(-worldX-640,shift);
    Nocturne.trim(ctx,s,worldX-80,worldX+1360);
    RainPassage.draw(ctx,s,worldX,t,reflections);
    Nocturne.pools(ctx,s,worldX-200,worldX+1480);
    if(Nocturne.active)RainImpact.ground?.(ctx,s);
    items(s,worldX,t);drawAccents();if(s.index!==10&&s.index!==11)window.RainCats?.draw(ctx,s,worldX,t,reflections);
    window.RainFinale?.draw(ctx,s,worldX,t,reduce);
    window.RainPatrol?.light(ctx,s,worldX,reduce?0:t);
    window.RainFolk?.depart(ctx,s,worldX,t,reduce);
    window.RainFolk?.home(ctx,s,worldX,t,reduce);
    window.RainSignal?.draw(ctx,s,worldX);
    window.RainMachines?.draw(ctx,s,worldX,t);
    const mark=s.bowMark;
    if(mark&&s.p.energy>=21&&RainInput.device!=='mouse'){
      const r=31+2*sin(t*4);
      ctx.save();ctx.translate(mark.x,mark.y);
      for(let i=0;i<4;i++){
        line(-r,-r,-r+11,-r,'#ffe39c',2.4);
        line(-r,-r,-r,-r+11,'#ffe39c',2.4);
        ctx.rotate(PI/2);
      }
      ctx.restore();
    }
    for(const e of s.enemies)if(abs(e.x-worldX-640)<640/z+340){
      ctx.save();ctx.translate(e.x,e.y);enemy(e,s.time,reflections);ctx.restore();
    }
    window.RainJourney?.tailwind?.(ctx,s,reduce);
    const p=drawnHero(s.p);
    ctx.save();ctx.translate(p.x,p.y);
    motion(p,s.time);
    const lead=figure(p,Ronin.draw,s.time,reflections);
    ctx.restore();wetStep(p,lead,s.time);projectiles(s);window.RainFinale?.front(ctx,s,worldX,t,reduce);RainBloom.draw(ctx,s,reduce);window.RainMachines?.front?.(ctx,s,worldX,t);window.RainJourney?.world?.(ctx,s);if(s.index>=7)window.RainTech?.draw(ctx,s);RainImpact.draw(ctx);
    if(bloom)lampLight(s,worldX,t,p);grade=grades[s.index]||null;
    ctx.restore();if(showHUD){hud(s,cam,t,save,fps);window.RainJourney?.hud(ctx,s);RainBloom.hud(ctx,s,fps);window.RainSignal?.hud(ctx,s)}airThin=s.index===6?.4:1;if(s.index<7||s.index===12)weather(t,cam,false,roof(s,cam),reflections?1:.6);else{sky.clearRect(0,0,1280,720);if(washed)sky.canvas.style.backgroundImage=washed='';}
  }
  function clear(){grade=null;notice=award=null;kick.age=1;pain=0;sparks.length=0;ripples.length=0;accents.length=0;plant.deck=null;plant.id=-1}
  window.RainScene={size,draw,advance,weather,effect,clear,toast};
})();
