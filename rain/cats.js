// Street cats of New Bosphorus. Presentation only: the simulation never
// reads anything from here, attacks pass through and no cat can be harmed.
(()=>{
  'use strict';
  const {abs,min,max,sin,cos,PI,floor,exp}=Math;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const INK='#04060b',RIM='#9cc0e4',WARM='#ffae5e';
  const AMBER='#ffb640',GREEN='#9be872';
  const LOUD=/^(hit|hurt|parry|slam|death|break|shatter|crack|dash|boss|phase|fire)$/;
  let cats=[],street=null,last=0,friend=null;
  const spot={on:false,x:0,y:0,at:0,any:false};

  function rnd(c){c.seed=(c.seed*1664525+1013904223)>>>0;return c.seed/4294967296}
  const clamp=(v,a,b)=>v<a?a:v>b?b:v;
  const ease=(v,to,k)=>v+(to-v)*k;

  function make(b,x,face,role,seedv,next,size){
    return {b,x,home:x,lift:0,face,turn:face,role,mode:role==='walk'?'walk':'sit',tm:0,
      wait:2+next()*5,seed:seedv>>>0,eye:next()<.55?AMBER:GREEN,size:size||.94+next()*.14,kit:0,
      stand:role==='walk'?1:0,loaf:role==='loaf'?1:0,arch:0,tail:0,groom:0,stretch:0,yawn:0,
      step:next()*6,pace:0,gait:0,look:0,blink:0,blinkIn:1+next()*4,ear:0,earIn:2+next()*5,
      bat:0,gaze:0,sniff:0,sleep:0,peek:0,dip:0,shine:0,faceWas:face,lookHi:false,follow:0,goal:0,
      from:0,to:0,calm:0,still:0,rubIn:1+next()*2,cool:0,danger:0,phase:next()*6};
  }
  function build(s){
    cats=[];street=s.level;last=s.time||0;friend=null;spot.on=false;
    const L=s.level,index=s.index|0;
    let seed=(index*2654435761+0x5ca7)>>>0;
    const next=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
    const ok=[],end=L.link&&typeof L.link.start==='number'?L.link.start-30:L.exit?L.exit.x-70:(L.width||1e9);
    for(const b of L.platforms){
      if(b.thin||b.w<150||b.kind==='train'||b.kind==='glass'||b.ride||b.goneUntil)continue;
      // Passages past the exit keep their own cat (rain/passage.js).
      if(b.x+96>=end)continue;
      ok.push(b);
    }
    if(!ok.length)return;
    // Long streets get a cat about every two screens, spread by distance rather than by deck count.
    let span=0;for(const q of ok)span=max(span,q.x+q.w);
    const want=max(min(6,max(4,2+floor(ok.length/3))),min(9,floor(span/2600+.5)));
    const roles=['sit','walk','groom','loaf','stretch','bat'];
    const turn=floor(next()*6);
    for(let i=0;i<want;i++){
      const tx=span*(i+.2+next()*.6)/want;
      let b=ok[0],first=false,near=1e9;
      for(const q of ok){let d=abs(q.x+q.w/2-tx);for(const c of cats)if(c.b===q)d+=900;if(d<near){near=d;b=q}}
      // The first cat waits where the street begins, inside the opening screen.
      if(i===0&&L.spawn)for(const q of ok)if(L.spawn.x>=q.x&&L.spawn.x<=q.x+q.w&&abs(q.y-L.spawn.y)<6){b=q;first=true;break}
      const hi=min(b.x+b.w-36,end-60);
      if(hi<b.x+40)continue;
      let best=0,score=-1;
      for(let k=0;k<12;k++){
        const x=b.x+36+next()*(hi-b.x-36);
        let room=1e4;
        if(L.spawn&&abs(L.spawn.y-b.y)<90)room=min(room,abs(x-L.spawn.x)-(first?16:110));
        for(const e of L.encounters)if(abs(e.y-b.y)<90)room=min(room,abs(e.x-x)-30);
        if(L.pickups)for(const q of L.pickups)if(abs(q.y-b.y)<120)room=min(room,abs(q.x-x)+18);
        if(L.exit&&abs(L.exit.y-b.y)<120)room=min(room,abs(L.exit.x-x)-70);
        if(L.streetLamps)for(const q of L.streetLamps)room=min(room,abs(q.x-x)+4);
        for(const c of cats)if(c.b===b)room=min(room,abs(c.x-x)-20);
        if(first&&room>=54){const d=x-L.spawn.x;if(d>70&&d<520)room+=2e3;else if(d<-70&&d>-190&&x>b.x+90)room+=1e3}
        if(room>score){score=room;best=x}
      }
      if(score<54)continue;
      let role=roles[(i+turn)%6];
      if(role==='walk'&&b.w<280)role='sit';
      cats.push(make(b,best,next()<.5?-1:1,role,seed^(i*7919+13),next));
    }
    // Three is the promise: relax spacing on the tiny last arena.
    for(let i=0;cats.length<3&&i<12;i++){
      const b=ok[i%ok.length],x=b.x+40+next()*(min(b.w,max(90,end-60-b.x))-80);
      let far=true;for(const c of cats)if(c.b===b&&abs(c.x-x)<70)far=false;
      if(!far)continue;
      cats.push(make(b,x,next()<.5?-1:1,'sit',seed^(i*104729),next));
    }
    // One mother on every street keeps a kitten or two at her side.
    let mom=null;
    for(let i=1;i<cats.length&&!mom;i++)if((cats[i].role==='sit'||cats[i].role==='groom')&&cats[i].b.w>=220)mom=cats[i];
    if(!mom)for(let i=cats.length-1;i>0&&!mom;i--)if(cats[i].role!=='walk')mom=cats[i];
    if(mom){
      mom.size=1.1;mom.mom=1;
      const n=next()<.4?1:2,b=mom.b;
      for(let i=0;i<n;i++){
        const x=clamp(mom.x+(i?-1:1)*mom.face*(24+i*9+next()*6),b.x+22,b.x+b.w-22);
        const k=make(b,x,x<mom.x?1:-1,'kit',seed^(i*31337+77),next,.56+next()*.07);
        k.kit=1;k.eye=i?GREEN:AMBER;k.wait=1+next()*2;cats.push(k);
      }
    }
    // Reduced motion: every cat simply sits and blinks.
    if(reduced)for(const c of cats){c.stand=0;c.loaf=0;c.mode='sit'}
  }

  function flee(c,fromX){
    if(reduced||c.mode==='hop'||c.cool>0)return;
    const b=c.b,dir=c.x>=fromX?1:-1;
    let to=clamp(c.x+dir*(74+rnd(c)*46),b.x+24,b.x+b.w-24);
    // Cornered at a roof edge: slip past rather than leap into the street.
    if(abs(to-c.x)<34)to=clamp(c.x-dir*(60+rnd(c)*30),b.x+24,b.x+b.w-24);
    if(friend===c)friend=null;
    c.mode='hop';c.tm=0;c.from=c.x;c.to=to;c.danger=fromX;c.cool=2.2;c.calm=0;c.still=0;
  }
  function rest(c){
    if(friend===c)friend=null;
    c.mode=c.role==='walk'?'walk':'sit';c.tm=0;c.wait=3+rnd(c)*5;
    if(c.role==='walk'&&c.pace===0)c.face=c.x<c.b.x+c.b.w/2?1:-1;
  }
  function walkTo(c,x,speed,dt){
    const d=x-c.x,b=c.b;
    if(abs(d)<1.5){c.pace=0;return true}
    const v=min(speed*dt,abs(d))*(d<0?-1:1);
    c.x=clamp(c.x+v,b.x+20,b.x+b.w-20);c.face=d<0?-1:1;c.pace=1;c.step+=abs(v)*.2;
    return false;
  }

  function advance(dt,s){
    const p=s.p;
    for(const c of cats){
      const b=c.b;
      c.blinkIn-=dt;
      if(c.blinkIn<0){c.blinkIn=reduced?4+rnd(c)*3:2.2+rnd(c)*4.5;c.blink=1}
      c.blink=max(0,c.blink-dt*(reduced?2.4:5.5));
      if(reduced)continue;
      c.earIn-=dt;if(c.earIn<0){c.earIn=2.5+rnd(c)*6;c.ear=1}
      c.ear=max(0,c.ear-dt*5);
      c.cool=max(0,c.cool-dt);c.rubIn=max(0,c.rubIn-dt);c.tm+=dt;c.phase+=dt;
      const dx=p.x-c.x,dist=abs(dx),level=abs(p.y-b.y)<74&&p.hp>0;
      const speed=abs(p.vx||0);
      // Trouble: a dash brushing past, or a guard squaring up beside the cat.
      let foe=0,foeX=0;
      for(const e of s.enemies){
        if(e.hp<=0||e.dead||abs(e.y-b.y)>150)continue;
        const d=abs(e.x-c.x);
        if(d<300)foe=1;
        if(d<118&&abs(e.x-p.x)<460){foe=2;foeX=e.x}
      }
      if(c.mode!=='hop'){
        if(foe===2)flee(c,foeX);
        else if(level&&dist<118&&speed>590)flee(c,p.x);
      }
      let stand=0,loaf=0,arch=0,tail=0,groom=0,stretch=0,yawn=0,look=0,bat=0,sniff=0,sleep=0,peek=0,dip=0,gaze=0;
      c.pace=0;
      if(c.mode==='hop'){
        const t=c.tm;stand=1;arch=1;tail=.9;
        if(t<=.17)dip=1;
        if(t>.17){
          const u=min(1,(t-.17)/.4),e=u*u*(3-2*u);
          c.x=c.from+(c.to-c.from)*e;c.lift=sin(u*PI)*21;
          c.face=c.to<c.from?-1:1;
          if(u>=1){c.mode='wary';c.tm=0;c.lift=0;c.face=c.danger<c.x?-1:1}
        }
      }else if(c.mode==='wary'){
        stand=1;arch=max(0,.75-c.tm*.7);tail=.55;if(c.tm<.2)dip=1;look=clamp((c.danger-c.x)*c.face/160,-1,1);
        if(c.tm>1.5&&foe<2)rest(c);
      }else{
        const calm=level&&dist<104&&speed<340&&!foe;
        const onDeck=p.hp>0&&abs(p.y-b.y)<210&&p.x>b.x-34&&p.x<b.x+b.w+34;
        c.calm=calm?c.calm+dt:0;
        c.still=level&&dist<150&&speed<14&&p.ground&&!foe?c.still+dt:0;
        // After a fight, one cat pads back and sniffs where it ended.
        if(spot.on&&last>spot.at+3.2){
          if(last>spot.at+24)spot.on=false;
          else if(!c.kit&&!foe&&c.cool<=0&&(c.mode==='sit'||c.mode==='walk'||c.mode==='groom')&&c.role!=='loaf'
            &&abs(spot.x-c.x)<460&&(spot.any||abs(spot.y-b.y)<130)&&spot.x>b.x+26&&spot.x<b.x+b.w-26){c.mode='sniff';c.tm=0;c.goal=spot.x;spot.on=false}
        }
        if(c.mode!=='rub'&&c.mode!=='beside'&&c.mode!=='sniff'&&c.role!=='loaf'&&!c.kit&&(!friend||friend===c)){
          if(c.still>2){c.mode='beside';c.tm=0;friend=c}
          else if(c.calm>.55&&c.rubIn<=0){c.mode='rub';c.tm=0;friend=c}
        }
        if(c.mode==='rub'){
          stand=1;tail=1;
          walkTo(c,p.x+24*sin(c.tm*1.25+c.phase),46,dt);
          look=.35;
          if(c.still>2){c.mode='beside';c.tm=0}
          else if(dist>170||c.tm>5.5||!level){c.rubIn=9+rnd(c)*5;rest(c)}
        }else if(c.mode==='beside'){
          const spot=clamp(p.x-(p.face||1)*48,b.x+20,b.x+b.w-20);
          if(c.tm<8&&abs(spot-c.x)>2.5&&c.stand>.5||abs(spot-c.x)>9){
            stand=1;tail=.8;walkTo(c,spot,52,dt);c.tm=min(c.tm,1);
          }else{c.face=p.face||1;tail=.1}
          if(dist>132||!level||foe){c.rubIn=6;rest(c)}
        }else if(c.mode==='sniff'){
          stand=1;tail=.45;
          const d=c.goal-c.x;
          if(abs(d)>15){walkTo(c,c.goal-(d<0?-1:1)*13,50,dt);c.tm=0}
          else{sniff=1;if(c.tm>2.8)rest(c)}
          if(foe)rest(c);
        }else if(c.mode==='watch'){
          // Left behind at the roof edge: sit and watch him go.
          look=clamp(dx*c.face/130,-1,1);tail=.12;
          if(c.tm>7||onDeck&&dist<260)rest(c);
        }else if(c.mode==='walk'){
          stand=1;tail=.3;
          if(onDeck&&dist<380&&c.cool<=0&&!foe){
            // Trail the hero along this roof, tail up.
            c.follow=1;tail=.9;look=.45;
            if(dist>74)walkTo(c,clamp(p.x-(dx>0?1:-1)*64,b.x+24,b.x+b.w-24),clamp(speed*.55,44,104),dt);
            else c.face=dx<0?-1:1;
          }else if(c.follow){
            const edge=dx>0?b.x+b.w-24:b.x+24;tail=.5;
            if(foe||dist>1100){c.follow=0}
            else if(walkTo(c,edge,78,dt)){c.mode='watch';c.tm=0;c.follow=0;c.face=dx>0?1:-1}
          }else{
            const end=c.face>0?b.x+b.w-28:b.x+28;
            if(walkTo(c,end,31,dt)){c.mode='sit';c.tm=0;c.wait=2.5+rnd(c)*3.5;c.face=-c.face}
            else look=level&&dist<300?clamp(dx*c.face/150,-1,1)*.7:0;
          }
        }else{
          // Seated life: each cat has its own habit and its own clock.
          if(c.mode==='sit'){
            if(c.role==='loaf'){loaf=1;sleep=1;peek=level&&dist<240?1:0}
            if(c.tm>c.wait){
              if(c.role==='bat'||c.role==='kit'&&rnd(c)<.7){c.mode='bat';c.tm=0;c.wait=2.4+rnd(c)*2.2}else
              if(c.role==='walk'){c.mode='walk';c.tm=0}
              else if(c.role==='groom'||c.role==='sit'&&rnd(c)<.5){c.mode='groom';c.tm=0;c.wait=3+rnd(c)*2}
              else if(c.role==='stretch'){c.mode='stretch';c.tm=0}
              else if(c.role==='sit'&&!c.kit){c.mode='gaze';c.tm=0;c.wait=3.2+rnd(c)*2}
              else{c.tm=0;c.wait=4+rnd(c)*6}
            }
          }else if(c.mode==='groom'){
            groom=1;if(c.tm>c.wait){c.mode='sit';c.tm=0;c.wait=5+rnd(c)*6}
          }else if(c.mode==='gaze'){
            // Head up, following a gull across the sky.
            gaze=1;if(c.tm>c.wait){c.mode='sit';c.tm=0;c.wait=5+rnd(c)*6}
          }else if(c.mode==='bat'){
            // A paw at the falling rain.
            bat=min(1,c.tm/.3)*min(1,(c.wait-c.tm)/.3);if(c.tm>c.wait){c.mode='sit';c.tm=0;c.wait=(c.kit?1.5:3.5)+rnd(c)*4}
          }else if(c.mode==='stretch'){
            const t=c.tm;
            if(t<2.3){stand=1;stretch=min(1,t/.7)*min(1,(2.3-t)/.5);tail=.7}
            else if(t<3.7){yawn=sin((t-2.3)/1.4*PI)}
            else{c.mode='sit';c.tm=0;c.wait=8+rnd(c)*7}
          }
          if(level&&dist<430){
            look=sleep?0:gaze&&dist>150?sin(c.tm*.9+c.phase)*.75:clamp(dx*c.face/130,-1,1);
            if(dx*c.face<-46&&c.mode==='sit'&&dist<330&&!sleep)c.face=dx<0?-1:1;
          }
        }
      }
      const k=1-exp(-dt*7),slow=1-exp(-dt*4.2);
      c.stand=ease(c.stand,stand,k);c.loaf=ease(c.loaf,loaf,slow);
      c.arch=ease(c.arch,arch,1-exp(-dt*16));c.tail=ease(c.tail,tail,slow);
      c.groom=ease(c.groom,groom,slow);c.stretch=ease(c.stretch,stretch,k);
      c.yawn=ease(c.yawn,yawn,k);c.look=ease(c.look,look,1-exp(-dt*5));
      c.turn=ease(c.turn,c.face,1-exp(-dt*13));
      c.bat=ease(c.bat,bat,1-exp(-dt*9));c.gaze=ease(c.gaze,gaze,slow);c.sniff=ease(c.sniff,sniff,slow);c.sleep=ease(c.sleep,sleep,1-exp(-dt*1.6));
      c.peek=ease(c.peek,peek,1-exp(-dt*3));c.dip=ease(c.dip,dip,1-exp(-dt*22));c.gait=ease(c.gait,c.pace,1-exp(-dt*11));
      const hi=look>.4||look<-.4;
      if(c.face!==c.faceWas||hi&&!c.lookHi)c.shine=1;
      c.faceWas=c.face;c.lookHi=hi;c.shine=max(0,c.shine-dt*2.2);
      if(c.mode!=='hop')c.lift=ease(c.lift,0,k);
    }
  }

  // One silhouette, blended between seated, standing and loafing.
  // detail: 0 = flat shape (rim / reflection passes), 1 = ink pass with sheen, whiskers and eyes.
  // Each ellipse starts its own subpath, so no stray joins fill between the legs.
  function el(ctx,x,y,rx,ry,rot){ctx.moveTo(x+rx*cos(rot),y+rx*sin(rot));ctx.ellipse(x,y,rx,ry,rot,0,PI*2)}
  function body(ctx,c,t,detail){
    const ws=c.stand,wl=c.loaf*(1-ws),w0=1-ws-wl;
    const st=c.stretch,ar=c.arch,gr=c.groom,g=c.gait*ws,bt=c.bat*(1-ws),sn=c.sniff*ws,dp=c.dip;
    const air=min(1,c.lift/16),hs=c.kit?1.2:1;
    const breath=sin(t*(1.7-c.sleep*.8)+c.phase)*(.35+c.sleep*.35);
    const s1=sin(c.step),c1=cos(c.step),s2=sin(c.step+PI+.4),c2=cos(c.step+PI+.4);
    const bobY=sin(c.step*2+.6)*.6*g;
    const cx=w0*1+sn*1.5,cy=w0*-15+ws*-16+wl*-8-ar*5+st*2+dp*2.6+bobY+sn*1.2;
    const rx=w0*9+ws*17+wl*16,ry=w0*12+ws*7.4+wl*8+ar*3+breath;
    const rot=w0*.3+st*.4+sn*.12;
    const hipX=w0*-5+ws*-11+wl*-7,hipY=w0*-8+ws*-15+wl*-7.5-st*4+ar*1+dp*1.5-bobY*.7;
    const hipRx=w0*10+ws*8+wl*10,hipRy=w0*8+ws*7.6+wl*7.5;
    const bob=sin(t*8.5)*1.3*gr;
    const hx=w0*7+ws*20+wl*15+c.look*1.5+st*7-ar*4-gr*2.5+sn*4+cos(c.step*2)*.5*g-bt*.6-c.gaze*1.2;
    const hy=w0*-31+ws*-23+wl*-14.5+st*10+ar*5+gr*6+bob-c.yawn*1.6+breath*.6+sn*(13.5+sin(t*11)*.6)
      +dp*3+sin(c.step*2)*.8*g-bt*(2.2+sin(t*4.5+c.phase)*.8)+c.sleep*wl*1.6-c.gaze*2.6;
    const nx=w0*4+ws*13+wl*10+st*3+sn*2,ny=w0*-23+ws*-18+wl*-11+st*7+sn*5+dp*2;
    // Tail: on the stones when seated, low when walking, a raised hook in greeting,
    // a slow swish while watching, thick and bristled when startled.
    const watch=min(1,abs(c.look))*(1-ws);
    const curl=sin(t*(1.15+watch*.5)+c.phase)*(1+watch*1.5),flick=sin(t*2.3+c.phase*2);
    const up=c.tail,low=1-up,sitW=w0+wl,sway=-s1*2*g;
    const rX=hipX-hipRx*.72,rY=hipY+(sitW*4+ws*-3);
    const aX=low*(sitW*(rX-9)+ws*(rX-9))+up*(rX-4-ar*5),aY=low*(sitW*-1.5+ws*(rY-1))+up*(rY-13);
    const bX=low*(sitW*(rX-15)+ws*(rX-13))+up*(rX-2-ar*7)+sway*.5,bY=low*(sitW*-1.5+ws*(rY+7))+up*(rY-23);
    const eX=low*(sitW*(rX-19+curl)+ws*(rX-16))+up*(rX+3+flick*2.4-ar*5)+sway,
      eY=low*(sitW*(-5.5-curl*2.2)+ws*(rY+10+curl*1.5))+up*(rY-28-ar*2);
    const tipX=eX-1+5.2*up-ar*3,tipY=eY-4.2+2*up;
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.lineWidth=3.5+ar*2.6;
    ctx.beginPath();ctx.moveTo(rX,rY);ctx.bezierCurveTo(aX,aY,bX,bY,eX,eY);ctx.stroke();
    ctx.lineWidth=2.5+ar*2.8;
    ctx.beginPath();ctx.moveTo(eX,eY);ctx.quadraticCurveTo(eX-2.4+3.4*up,eY-2.6-1.4*up,tipX,tipY);ctx.stroke();
    // Legs: diagonal pairs, each paw lifting on its forward swing.
    const shX=w0*6+ws*11.5+wl*8+st*2,shY=w0*-14+ws*-13+wl*-5+st*8;
    const reach=st*11,fy=-1.6;
    const f1x=w0*6.5+ws*11.5+wl*9+s1*5.2*g+reach+air*5,f1y=fy-max(0,c1)*2.7*g;
    const f2x=w0*9.5+ws*13.5+wl*11-s1*5.2*g+reach+air*7,f2y=fy-max(0,-c1)*2.7*g;
    const h1x=hipX-2+s2*5.2*g-air*6,h1y=fy-max(0,c2)*2.7*g;
    const h2x=hipX+1.5-s2*5.2*g-air*4,h2y=fy-max(0,-c2)*2.7*g;
    ctx.lineWidth=3.3;
    ctx.beginPath();
    ctx.moveTo(shX,shY);ctx.quadraticCurveTo((shX+f1x)*.5-.8*ws,(shY+f1y)*.5,f1x,f1y);
    if(gr>.04){ctx.moveTo(shX+2,shY);ctx.quadraticCurveTo(shX+7,shY-2-gr*4,hx+3.5,hy+4.5+(1-gr)*14)}
    else if(bt>.03){
      const px=f2x+(hx+8.5+sin(t*9+c.phase)*3.4-f2x)*bt,py=f2y+(hy-6-abs(sin(t*4.5+c.phase))*5.5-f2y)*bt;
      ctx.moveTo(shX+2.5,shY);ctx.quadraticCurveTo(shX+8+bt*2,shY+2-bt*3,px,py);
      ctx.moveTo(px,py);ctx.lineTo(px+1.4,py-1);
    }else{ctx.moveTo(shX+2.5,shY);ctx.quadraticCurveTo((shX+2.5+f2x)*.5-.8*ws,(shY+f2y)*.5,f2x,f2y)}
    if(ws>.05){
      ctx.moveTo(hipX-1,hipY+3);ctx.quadraticCurveTo(hipX-5.5+(h1x-hipX)*.25,hipY+9,h1x,h1y);
      ctx.moveTo(hipX+2,hipY+3);ctx.quadraticCurveTo(hipX-2.5+(h2x-hipX)*.25,hipY+9,h2x,h2y);
    }
    ctx.stroke();
    ctx.beginPath();
    el(ctx,hipX,hipY,hipRx,hipRy,0,0,PI*2);
    el(ctx,cx,cy,rx,ry,rot,0,PI*2);
    if(w0>.05)el(ctx,3.5,-2.1,6.5*w0,2.1,0,0,PI*2);
    if(ws>.05){
      // Haunch, shoulder, the working shoulder blade and four paws.
      el(ctx,hipX-2,hipY+3.6,5.4*ws,7*ws,.38,0,PI*2);
      el(ctx,shX+.4,shY+.8,4.3*ws,6*ws,-.15,0,PI*2);
      el(ctx,shX-2.5,cy-ry+1.6-s1*1.1*g-st*1.5,4.2*ws,2.3*ws*(g+st+ar*.6+.15),0,0,PI*2);
      el(ctx,f1x+1,f1y+.5,2.5*ws,1.5*ws,0,0,PI*2);el(ctx,h1x+1,h1y+.5,2.5*ws,1.5*ws,0,0,PI*2);
      el(ctx,h2x+1,h2y+.5,2.5*ws,1.5*ws,0,0,PI*2);
      if(gr<.05&&bt<.05)el(ctx,f2x+1,f2y+.5,2.5*ws,1.5*ws,0,0,PI*2);
    }
    // Fur breaking the outline: chest ruff and tail tip (bristling when startled).
    const qx=cx+rx*(.86-w0*.08),qy=cy+ry*(.3+w0*.12);
    ctx.moveTo(qx-2,qy-3);ctx.lineTo(qx+2.9,qy+.6);ctx.lineTo(qx-.4,qy+1.2);ctx.lineTo(qx+1.8,qy+3.8);ctx.lineTo(qx-3,qy+3.4);
    ctx.moveTo(tipX-1.8,tipY+1);ctx.lineTo(tipX+.4-up*.2,tipY-2.9);ctx.lineTo(tipX+1.9,tipY+1.2);
    if(ar>.2){
      const mx=(aX+bX)*.5,my=(aY+bY)*.5;
      ctx.moveTo(mx-3,my);ctx.lineTo(mx-6.5*ar,my-2.5);ctx.lineTo(mx-2,my-3);ctx.lineTo(mx-5*ar,my-7);ctx.lineTo(mx+1,my-4);
      ctx.moveTo(cx-6,cy-ry+1);ctx.lineTo(cx-4,cy-ry-3.2*ar);ctx.lineTo(cx-1,cy-ry+.6);ctx.lineTo(cx+1.5,cy-ry-3*ar);ctx.lineTo(cx+4,cy-ry+1);
    }
    ctx.fill();
    ctx.lineWidth=8.6;ctx.beginPath();ctx.moveTo(nx,ny);ctx.lineTo(hx-1,hy+1.5);ctx.stroke();
    // Head, muzzle, cheek tuft and ears.
    const tw=c.ear*1.9,back=ar*2.2+c.sleep*.8;
    ctx.beginPath();
    el(ctx,hx,hy,7.1*hs,6.2*hs,0,0,PI*2);
    el(ctx,hx+5.3*hs+c.look*.8,hy+2.3,3*hs,2.5*hs,0,0,PI*2);
    ctx.moveTo(hx-6.4*hs,hy-2.2);ctx.lineTo(hx-5.2*hs-tw-back,hy-12.2*hs+back);ctx.lineTo(hx-.2,hy-5.6*hs);
    ctx.moveTo(hx+.6,hy-5.6*hs);ctx.lineTo(hx+4.6*hs+tw*.4-back,hy-12.4*hs+back*.6);ctx.lineTo(hx+6.6*hs,hy-2.6);
    ctx.moveTo(hx-5.4*hs,hy+.6);ctx.lineTo(hx-9.3*hs,hy+3.6);ctx.lineTo(hx-6.2*hs,hy+3.9);ctx.lineTo(hx-7.6*hs,hy+6.3);ctx.lineTo(hx-2.6*hs,hy+5.6*hs);
    ctx.fill();
    if(!detail)return;
    // Wet fur: thin cold highlights that ride the back and slide as the pose changes.
    const wet=.42+.15*sin(t*1.3+c.phase),sl=sin(t*.8+c.phase)*1.3;
    ctx.strokeStyle='#b9d6f2';ctx.lineWidth=.8;ctx.globalAlpha*=wet;
    ctx.beginPath();
    ctx.moveTo(cx+rx*.5+sl,cy-ry*.66);ctx.quadraticCurveTo(cx+sl*.5-rot*4,cy-ry+1.1,cx-rx*.56+sl,cy-ry*.6+rot*5);
    ctx.moveTo(hipX+hipRx*.2+sl,hipY-hipRy+1.3);ctx.quadraticCurveTo(hipX-hipRx*.5,hipY-hipRy+1.4,hipX-hipRx*.8,hipY-hipRy*.3+sl*.4);
    ctx.moveTo(hx-2.6*hs,hy-4.6*hs);ctx.quadraticCurveTo(hx,hy-5.7*hs,hx+2.4*hs,hy-4.7*hs);
    ctx.moveTo((rX+aX)*.5,(rY+aY)*.5-1.1);ctx.quadraticCurveTo((aX+bX)*.5-.5,(aY+bY)*.5-1.2,(bX+eX)*.5-.4,(bY+eY)*.5-.9);
    ctx.stroke();
    ctx.globalAlpha/=wet;
    // Whiskers catch the light.
    const wx=hx+6.4*hs+c.look*.8,wy=hy+2.7,wq=c.ear*.8+c.bat*sin(t*9)*.5;
    ctx.strokeStyle='#dbe9f8';ctx.lineWidth=.6;ctx.globalAlpha*=.75;
    ctx.beginPath();
    ctx.moveTo(wx,wy-.3);ctx.lineTo(wx+6.4,wy-2.2-wq);ctx.moveTo(wx,wy);ctx.lineTo(wx+7.2,wy+.3);ctx.moveTo(wx,wy+.3);ctx.lineTo(wx+5.8,wy+2.5+wq);
    ctx.moveTo(wx-3.2,wy+.2);ctx.lineTo(wx-5.2,wy+3.2+wq);
    ctx.stroke();
    ctx.globalAlpha/=.75;
    // Eyes catch the lanterns; a turn of the head flashes them back at you.
    const shut=max(c.blink>.5?(1-c.blink)*2:c.blink*2,gr*.9,c.yawn);
    const open=max(.06,(1-min(1,shut))*(1-c.loaf*.42*(1-ws)));
    const o1=max(.05,open*(1-c.sleep)),o2=max(.05,open*(1-c.sleep*(1-c.peek)));
    const ex=hx+1.1*hs+c.look*1.7,ey=hy-.7-c.gaze*.9,gap=4.1*hs,er=1.55*hs;
    ctx.fillStyle=c.eye;
    ctx.globalAlpha*=.1;ctx.beginPath();el(ctx,ex+2,ey,4.6*hs,2.6*max(o1,o2),0,0,PI*2);ctx.fill();ctx.globalAlpha/=.1;
    ctx.beginPath();el(ctx,ex,ey,er,1.5*hs*o1,0,0,PI*2);el(ctx,ex+gap,ey,er*.94,1.5*hs*o2,0,0,PI*2);ctx.fill();
    if(o2>.5){
      ctx.fillStyle='#050608';
      if(o1>.5)ctx.fillRect(ex-.3+c.look*.3,ey-1.3,.6,2.6);
      ctx.fillRect(ex+gap-.3+c.look*.3,ey-1.3,.6,2.6);
      ctx.fillStyle='#fff6dc';ctx.globalAlpha*=.8;
      if(o1>.5)ctx.fillRect(ex-.95,ey-1,.55,.55);
      ctx.fillRect(ex+gap-.95,ey-1,.55,.55);
      ctx.globalAlpha/=.8;
    }
    if(c.shine>.04&&o2>.3){
      const sh=c.shine*c.shine,r=er+.6+sh*1.5;
      ctx.globalCompositeOperation='lighter';ctx.fillStyle='#fff3c4';ctx.globalAlpha*=sh*.85;
      ctx.beginPath();
      if(o1>.3)el(ctx,ex,ey,r,r*.9,0,0,PI*2);
      el(ctx,ex+gap,ey,r,r*.9,0,0,PI*2);ctx.fill();
      ctx.fillRect(ex+gap-r*2.2,ey-.2,r*4.4,.4);ctx.fillRect(ex+gap-.2,ey-r*1.7,.4,r*3.4);
      ctx.globalAlpha/=sh*.85;ctx.globalCompositeOperation='source-over';
    }
    if(c.yawn>.2){
      ctx.fillStyle='#c0586a';ctx.beginPath();
      el(ctx,hx+5.6*hs,hy+3.4,1.5*c.yawn,2*c.yawn,0,0,PI*2);ctx.fill();
    }
  }

  function draw(ctx,s,worldX,t,reflections){
    if(!s||!s.level||!s.p)return;
    if(s.level!==street)build(s);
    const now=s.time||0,dt=now-last;last=now;
    if(dt>0)advance(min(dt,.05),s);
    const lamps=street.streetLamps;
    for(let i=0;i<cats.length;i++){
      const c=cats[i];
      if(abs(c.x-worldX-640)>760||c.b.goneUntil)continue;
      const b=c.b,depth=b.kind==='train'?8:b.thin?10:16;
      const flip=(abs(c.turn)<.2?.2:abs(c.turn))*(c.turn<0?-1:1)*c.size,sg=flip<0?-1:1;
      const near=1-min(1,c.lift/40);
      // A lantern close by warms the side that faces it.
      let warm=0,side=1;
      if(lamps)for(let j=0;j<lamps.length;j++){
        const d=lamps[j].x-c.x,a=abs(d);
        if(a<330&&abs(lamps[j].y-b.y)<280){const w=1-a/330;if(w>warm){warm=w;side=d<0?-1:1}}
      }
      ctx.save();
      ctx.beginPath();ctx.rect(b.x,b.y-7,b.w,depth+7);ctx.clip();
      ctx.save();
      const ray=warm*side*.98+(1-warm)*.78;
      ctx.translate(c.x-ray*c.lift,b.y-.15*c.lift);
      ctx.transform(flip,0,ray*c.size,.15*c.size,0,0);
      ctx.globalAlpha=.45+.39*near;ctx.fillStyle=ctx.strokeStyle='#03081a';
      body(ctx,c,t,0);ctx.restore();
      if(reflections){
        ctx.translate(c.x,b.y+1+c.lift);ctx.scale(flip,-.62*c.size);
        ctx.globalAlpha=.34;ctx.fillStyle=ctx.strokeStyle='#02050b';
        body(ctx,c,t,0);
      }
      ctx.restore();
      ctx.save();
      ctx.translate(c.x,b.y-c.lift);ctx.scale(flip,c.size);
      ctx.save();ctx.translate(-.95*sg,-1.15);ctx.globalAlpha=.86;
      ctx.fillStyle=ctx.strokeStyle=RIM;body(ctx,c,t,0);ctx.restore();
      if(warm>.06){
        ctx.save();ctx.translate(side*1.15*sg,-.25);ctx.globalAlpha=min(.8,warm*1.1);
        ctx.fillStyle=ctx.strokeStyle=WARM;body(ctx,c,t,0);ctx.restore();
      }
      ctx.fillStyle=ctx.strokeStyle=INK;body(ctx,c,t,1);
      ctx.restore();
    }
  }

  // Loud things near a cat send it a few steps off; it comes to no harm.
  function event(type,d){
    if(reduced||!d||typeof d.x!=='number'||!LOUD.test(type))return;
    if(type==='death'){spot.on=true;spot.x=d.x;spot.y=typeof d.y==='number'?d.y:0;spot.at=last;spot.any=typeof d.y!=='number'}
    for(const c of cats){
      if(abs(d.x-c.x)<230&&(typeof d.y!=='number'||abs(d.y-c.b.y)<190))flee(c,d.x);
    }
  }

  window.RainCats={draw,event,clear(){cats=[];street=null;friend=null},get count(){return cats.length},list:()=>cats};
})();
