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
    const yaw=face<0?PI:0;
    return {yaw,headYaw:yaw,tailYaw:yaw,b,x,home:x,lift:0,face,turn:face,role,mode:role==='walk'?'walk':'sit',tm:0,
      wait:2+next()*5,seed:seedv>>>0,eye:next()<.55?AMBER:GREEN,size:size||.94+next()*.14,kit:0,
      stand:role==='walk'?1:0,loaf:role==='loaf'?1:0,arch:0,tail:0,groom:0,stretch:0,yawn:0,
      step:next()*6,pace:0,gait:0,look:0,blink:0,blinkIn:1+next()*4,ear:0,earIn:2+next()*5,
      bat:0,gaze:0,sniff:0,sleep:0,peek:0,dip:0,shine:0,faceWas:face,lookHi:false,follow:0,goal:0,
      from:0,to:0,calm:0,still:0,rubIn:1+next()*2,cool:0,danger:0,phase:next()*6};
  }
  function build(s){
    cats=[];street=s.level;last=s.time||0;friend=null;spot.on=false;
    const L=s.level,index=s.index|0;
    const wheel=window.RainMachines?.at?.(index);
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
        const randomX=b.x+36+next()*(hi-b.x-36);
        const x=first&&k===0&&wheel&&abs(wheel.x-L.spawn.x)<390
          ?clamp(L.spawn.x+114,b.x+36,hi):randomX;
        let room=1e4;
        // Don't seat the welcoming cat under a machine's large brass wheel.
        if(wheel&&wheel.x>=b.x&&wheel.x<=b.x+b.w)room=min(room,abs(x-wheel.x)-55);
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
    c.face=d<0?-1:1;
    const v=min(speed*dt*max(0,c.face*cos(c.yaw)),abs(d))*c.face;
    const pos=c.x;
    c.x=clamp(c.x+v,b.x+20,b.x+b.w-20);c.pace=abs(c.x-pos)>0?1:0;c.step+=abs(c.x-pos)*.2/c.size;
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
        if(t<=.17){dip=1;c.face=c.to<c.from?-1:1}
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
      pivot(c,dt);
      c.bat=ease(c.bat,bat,1-exp(-dt*9));c.gaze=ease(c.gaze,gaze,slow);c.sniff=ease(c.sniff,sniff,slow);c.sleep=ease(c.sleep,sleep,1-exp(-dt*1.6));
      c.peek=ease(c.peek,peek,1-exp(-dt*3));c.dip=ease(c.dip,dip,1-exp(-dt*22));c.gait=ease(c.gait,c.pace,1-exp(-dt*11));
      const hi=look>.4||look<-.4;
      if(c.face!==c.faceWas||hi&&!c.lookHi)c.shine=1;
      c.faceWas=c.face;c.lookHi=hi;c.shine=max(0,c.shine-dt*2.2);
      if(c.mode!=='hop')c.lift=ease(c.lift,0,k);
    }
  }

  // Yaw lives on a circle. Complete the chosen half-turn by pivoting the
  // shoulders and finally the tail, or retrace that arc if startled again.
  function pivot(c,dt){
    const a=c.yaw,goal=c.face>0?0:PI,d=goal-a;
    let arc=Math.atan2(sin(d),cos(d));
    if(abs(arc)>PI-.0001){
      const toward=c.mode==='rub'||c.mode==='beside'||c.mode==='wary';
      arc=PI*(toward?(cos(a)>0?1:-1):1);
    }
    const rate=c.mode==='hop'?19:c.kit?10.9:c.stand>.45?8.6:6.7;
    const turn=clamp(arc,-dt*rate,dt*rate);
    c.yaw=a+turn;
    c.turn=cos(c.yaw);
    const look=clamp(arc-turn,-.62,.62)*.86;
    c.headYaw=ease(c.headYaw,c.yaw+look,1-exp(-dt*30));
    c.tailYaw=ease(c.tailYaw,c.yaw,1-exp(-dt*10));
  }

  // A small articulated volume, in local cat units. Shoulder, pelvis and
  // head keep their width end-on. Projection changes the depth ordering
  // of the limbs and the tail, never the scale of the entire silhouette.
  function rig(c,t){
    const st=c.stand,lo=c.loaf*(1-st),sit=1-st-lo,hop=min(1,c.lift/16);
    const stretch=c.stretch,arch=c.arch,sniff=c.sniff*st,g=c.gait*st;
    const f=cos(c.yaw),z=sin(c.yaw),tz=sin(c.tailYaw),tf=cos(c.tailYaw);
    const nod=sin(2*c.step)*g,breath=sin(t*(1.7-c.sleep*.8)+c.phase)*(.35+c.sleep*.36);
    const hx=-5*sit-11*st-7*lo,hy=-8*sit-15*st-7.5*lo-stretch*4+arch+c.dip*1.5-.53*nod;
    const sx=6*sit+11.5*st+8*lo+stretch*2,sy=-15*sit-15*st-7*lo+stretch*8+nod*.5+c.dip;
    const neck=sx+st*2,ny=sy-7*sit-3*st-4*lo+sniff*6;
    const h=c.headYaw+.24*c.look,headX=neck*f+cos(h)*(1.5*sit+6*st+5*lo+stretch*5-arch*4+sniff*4-c.groom*2-c.gaze);
    const headY=-31*sit-23*st-14.5*lo+stretch*10+arch*5+c.groom*(6+1.3*sin(t*8.5))
      -c.yawn*1.6+breath*.6+sniff*(13.5+.6*sin(t*11))+c.dip*3+.8*nod-c.bat*2.2+c.sleep*lo*1.6-c.gaze*2.6+z*2;
    const legs=[];
    for(const front of [true,false])for(const side of [-1,1]){
      const x=front?sx:hx,depth=x*z-side*f*3.6;
      // In stance the toe travels backwards at the exact ground speed.
      // During swing it accelerates through the return and the wrist folds.
      const phase=(c.step/(2*PI)+(side>0?.5:0)+(front?0:.43))%1;
      const u=clamp((phase-.57)/.43,0,1);
      const stride=(phase<.57?.285-phase:-.285+.57*u*u*(3-2*u))*2*PI/.2;
      const shift=sin(PI*u)*g,pivot=abs(z)*st;
      const twist=sin(c.yaw*2+side*PI/2+(front?0:PI));
      const toe=x+(front?stretch*11+hop*6:-hop*5)+stride*g+twist*pivot*2;
      const projected=toe*f+side*4.2*z-side*f*1.3;
      const base=-1.52-.12*(abs(z)*13+abs(f)*4-clamp(toe*z-side*f*4,-17,abs(z)*13+abs(f)*4));
      let px=projected,py=base-3.7*shift-2.1*pivot*max(0,twist)-hop*3;
      if(front&&side===1){
        const paw=c.bat*sit,gr=c.groom*sit;
        px=ease(px,headX+cos(h)*(9+3.4*sin(t*9+c.phase))+z*3,paw);
        py=ease(py,headY-5.5-abs(sin(t*4.5+c.phase))*5,paw);
        px=ease(px,headX+cos(h)*4+z*2,gr);py=ease(py,headY+4.6,gr);
      }
      const ax=x*f+side*3.6*z,ay=(front?sy:hy)+depth*.105;
      legs.push({front,side,depth,ax,ay,px,py,shift});
    }
    // At least one stance paw stays at deck height, including when the
    // newly visible forepaw swings around the planted diagonal pair.
    if(!c.lift&&!lo){
      const adjustment=-1.52-max(legs[0].py,legs[1].py,legs[2].py,legs[3].py);
      for(const l of legs)l.py+=adjustment;
    }
    legs.sort((a,b)=>a.depth-b.depth);
    const root=hx*f-4*f,rootY=hy+4*(1-st)-2*st+z*hx*.13;
    const up=c.tail,swish=sin(t*1.3+c.phase)*(1+abs(c.look)*1.6);
    const tx=root-(21-20*up+arch*6)*tf+tz*(10+swish*2)-sin(c.step)*g*2;
    const ty=ease((-6-swish*1.6)*(1-st)+(rootY+9+swish)*st,rootY-27-arch*2,up);
    const tail=[root,rootY,root-10*tf+tz*5,ease((1-st)*-1.7+st*(rootY-1),rootY-14,up),
      root-(18-15*up)*tf+tz*(14+swish),ease(-.8,rootY-25,up),tx,ty,
      tx+tf*(6*up-1)+tz*2,ty-4+up*3];
    return {c,t,st,lo,sit,g,f,z,h,hx:hx*f,hy:hy+z*hx*.12,sx:sx*f,sy:sy+z*sx*.12,
      nx:neck*f,ny:ny+z*2,headX,headY,tail,legs,cy:-15*sit-16*st-8*lo-arch*5+stretch*2+2.5*c.dip+.55*nod,
      rx:Math.hypot((9*sit+17*st+16*lo)*f,8.5*z),ry:12*sit+7.5*st+8*lo+arch*3+breath};
  }

  function body(ctx,q,detail){
    const {c,t,f,z,h,hx,hy,sx,sy,nx,ny,st,sit,lo,cy,rx,ry,headX:X,headY:Y,tail:b}=q;
    const ink=ctx.fillStyle;
    const oval=(x,y,w,r,rot=0)=>{ctx.beginPath();ctx.ellipse(x,y,w,r,rot,0,2*PI);ctx.fill()};
    const line=(color,w,x,y,a,b,d,e)=>{
      ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(a,b,d,e);ctx.stroke()
    };
    const triangle=(x,y,a,b,d,e)=>{
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.lineTo(d,e);ctx.closePath();ctx.fill();
    };
    ctx.lineCap='round';ctx.lineJoin='round';
    function tail(){
      ctx.lineWidth=3.5+c.arch*2.5;ctx.strokeStyle=ink;
      ctx.beginPath();ctx.moveTo(b[0],b[1]);ctx.bezierCurveTo(b[2],b[3],b[4],b[5],b[6],b[7]);ctx.stroke();
      line(ink,2.7+c.arch*2,b[6],b[7],b[6]-f*2+z,b[7]-4,b[8],b[9]);
      if(detail){
        line('#7b97b596',.74,b[6]+.9,b[7],b[6]-f*2+z+1,b[7]-4,b[8],b[9]-.4);
        if(z<-.2)line('#486485',.65,b[0]+1,b[1],b[2]+1,b[3],(b[2]+b[4])*.5,(b[3]+b[5])*.5);
      }
    }
    function leg(l){
      const {front,ax,ay,px,py,shift,depth}=l;
      const col=detail&&depth<-1?'#111829':ink;
      const bend=front?-1.35-shift*2:3;
      const kx=ease(ax,px,.39)+bend*f,ky=ease(ay,py,.44);
      const ankle=ease(kx,px,.7)-f*(front?.38:2.9),heel=ease(ky,py,.59);
      ctx.fillStyle=col;
      oval(ax,ay+1.4,front?3.8:5.3,front?4.8:6.4,front?-.18*f:.32*f);
      line(col,front?3.2:4,ax,ay,kx+f*bend,ky,ankle,heel);
      line(col,3,ankle,heel,px-f*.8,py,px,py);
      oval(px+f*.74,py,2.48,1.52);
      if(detail&&depth>=-1)line('#8caad17f',.62,px-1.2,py-.85,px,py-1.6,px+1.35,py-.87);
      ctx.fillStyle=ink;
    }
    function head(){
      const hs=c.kit?1.19:1,dx=cos(h),dz=sin(h),front=max(0,dz);
      const open=max(.045,1-max(1-abs(1-2*c.blink),.92*c.groom,c.yawn))*(1-c.loaf*.42*(1-st));
      const eyeY=Y-.74-c.gaze*.9;
      ctx.fillStyle=ink;
      for(const side of [-1,1]){
        const a=X+side*4.35*hs;
        const tip=a+side*(1.22+c.ear*1.85)-dx*(c.arch*2+c.sleep*.8);
        triangle(a-side*4.4*hs,Y-4.4*hs,tip,Y-12.2*hs+c.arch*2,a+side*2.5*hs,Y-1*hs);
        if(detail&&dz>-.5){
          ctx.fillStyle='#54404a';
          triangle(a-side*2*hs,Y-5*hs,tip-side*.47,Y-9.7*hs+c.arch*2,a+side*1.5,Y-3);
          ctx.fillStyle=ink;
        }
      }
      oval(X,Y,7.25*hs,6.52*hs);
      for(const side of [-1,1]){
        triangle(X+side*4,Y-2,X+side*8.65*hs,Y+3.42,X+side*4,Y+3.6*hs);
        triangle(X+side*5,Y+1,X+side*7.6*hs,Y+5.37,X+side*2,Y+5.5*hs);
      }
      const mx=X+dx*5.65*hs,my=Y+2.25;
      if(dz>-.38)oval(mx,my,3.26*hs,2.52*hs);
      if(!detail)return;
      line('#9dbbd9a4',.83,X-3.36*hs,Y-4.76,X,Y-6.76*hs,X+3.5*hs,Y-4.8);
      if(dz<-.56)return;
      for(const side of [-1,1]){
        const visible=clamp((dz*.88-side*dx*.49+.37)*2.6,0,1);
        if(!visible)continue;
        const ex=X+(dx*4.3+side*(2.14+front*1.45))*hs;
        const lid=max(.065,open*(1-c.sleep*(1-c.peek)));
        ctx.fillStyle=c.eye;oval(ex,eyeY,1.6*hs*visible,1.56*hs*lid);
        if(lid>.34){
          ctx.fillStyle=ink;oval(ex+.2*dx,eyeY,.36*visible,1.3*hs*lid);
          ctx.fillStyle='#fff6dc';oval(ex-.53,eyeY-.61,.4*visible,.41);
          if(c.shine>.01){
            ctx.save();ctx.globalAlpha*=c.shine*.44;ctx.fillStyle='#fff5b7';
            oval(ex,eyeY,visible*3,2.8);ctx.restore();
          }
        }
      }
      if(dz>-.26){
        ctx.fillStyle='#b4887c';triangle(mx-1,my-.62,mx+1,my-.62,mx,my+.17);
        for(const side of [-1,1])if(front>.14||side*dx>0){
          const wx=mx+side*1.8;
          for(let j=-1;j<=1;j++)line('#d6ebffc4',.52,wx,my+j*.55,wx+side*3,my+j*.83,wx+side*6.5,my+j*2+c.ear*.9);
        }
        if(c.yawn>.12){ctx.fillStyle='#bf596e';oval(mx,my+1.5,1.5*c.yawn,2*c.yawn)}
      }
      ctx.fillStyle=ink;
    }
    if(z>=0)tail();
    for(const l of q.legs)if(l.depth<=0)leg(l);
    line(ink,9,nx,ny,nx,ny-2,X,Y+1);
    if(z<-.2)head();
    oval(sit*f,cy,rx,ry,(sit*.3+c.stretch*.4+c.sniff*.12)*f);
    oval(hx,hy,8+2*(sit+lo),7.68);
    oval(sx,sy,6.4,6.96);
    if(c.arch>.08){
      triangle(-5,cy-ry+2,-3,cy-ry-3*c.arch,0,cy-ry+2);
      triangle(-2,cy-ry+1,1,cy-ry-2*c.arch,4,cy-ry+2);
    }
    if(detail){
      line('#b8daff81',.82,-rx*.61,cy-ry*.59,-f*3,cy-ry*1.23,rx*.62,cy-ry*.68);
      line('#91b6df6a',.75,hx-5.4,hy-4.3,hx,hy-9.2,hx+5.4,hy-4.5);
    }
    for(const l of q.legs)if(l.depth>0)leg(l);
    if(z<0)tail();
    if(z>=-.2)head();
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
      const q=rig(c,t);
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
      ctx.transform(c.size,0,ray*c.size,.15*c.size,0,0);
      ctx.globalAlpha=.45+.39*near;ctx.fillStyle=ctx.strokeStyle='#03081a';
      body(ctx,q,0);ctx.restore();
      if(reflections){
        ctx.translate(c.x,b.y+1+c.lift);ctx.scale(c.size,-.62*c.size);
        ctx.globalAlpha=.34;ctx.fillStyle=ctx.strokeStyle='#02050b';
        body(ctx,q,0);
      }
      ctx.restore();
      ctx.save();
      ctx.translate(c.x,b.y-c.lift);ctx.scale(c.size,c.size);
      ctx.save();ctx.translate(-.95,-1.15);ctx.globalAlpha=.86;
      ctx.fillStyle=ctx.strokeStyle=RIM;body(ctx,q,0);ctx.restore();
      if(warm>.06){
        ctx.save();ctx.translate(side*1.15,-.25);ctx.globalAlpha=min(.8,warm*1.1);
        ctx.fillStyle=ctx.strokeStyle=WARM;body(ctx,q,0);ctx.restore();
      }
      ctx.fillStyle=ctx.strokeStyle=INK;body(ctx,q,1);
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

  // The conservatory and covered passages use the street rig too. Their
  // paths are absolute in time, so leaving and returning does not teleport
  // a leg or depend on how many frames that block was visible.
  function passing(ctx,x,y,t,size,id,range,frequency,offset,pose,green){
    const role=pose===2?'walk':pose===1?'loaf':'sit';
    if(reduced)t=0;
    const c=make(null,0,id%2?-1:1,role,id,()=>.5,size);
    c.phase=id*1.72;c.eye=green?GREEN:AMBER;
    c.blink=max(0,1-abs(((t*.24+id*.39)%1)-.86)*30);
    c.ear=max(0,1-abs(((t*.17+id*.52)%1)-.8)*19);
    if(pose===2&&!reduced){
      const phase=t*frequency+offset,k=floor(phase/PI),leg=floor(phase/PI+.5);
      const d=(phase-PI*(k+.5))/frequency;
      const swivel=lead=>{
        const a=clamp(.5+(d+lead)/.54,0,1);
        return (k+a*a*(3-2*a))*PI;
      };
      x+=range*sin(phase);
      c.step=(2*leg+1+sin(phase)*cos(leg*PI))*range*.2/size;
      c.yaw=swivel(0);c.headYaw=swivel(.066);c.tailYaw=swivel(-.085);
      c.gait=min(1,abs(cos(phase))*6);c.tail=.68+.18*sin(t*1.7);
    }else if(pose===1){
      c.sleep=.96;c.peek=max(0,sin(t*.54+id))**14;
    }
    const q=rig(c,t);
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);
    ctx.save();ctx.translate(-.85,-1.22);ctx.globalAlpha*=.75;
    ctx.fillStyle=ctx.strokeStyle=RIM;body(ctx,q,0);ctx.restore();
    ctx.fillStyle=ctx.strokeStyle=INK;body(ctx,q,1);ctx.restore();
  }
  window.RainCats={draw,event,passing,clear(){cats=[];street=null;friend=null},get count(){return cats.length},list:()=>cats};
})();
