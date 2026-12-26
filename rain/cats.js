// Street cats of New Bosphorus. Presentation only: the simulation never
// reads anything from here, attacks pass through and no cat can be harmed.
(()=>{
  'use strict';
  const {abs,min,max,sin,cos,PI,floor,exp,hypot,atan2,acos,sqrt}=Math;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const INK='#0c0f22',WARM='#ffb566';let RIM='#a9cdf2',NEON='#5fe9ee';
  const AMBER='#ffb92e',GREEN='#9be872',BLUE='#6fd6ff',COPPER='#ff8b3a';
  const LOUD=/^(hit|hurt|parry|slam|death|break|shatter|crack|dash|boss|phase|fire)$/;
  // Scenery that slides, sinks, breaks or curves is no place for a cat.
  const UNSTEADY=/^(train|glass|wagon|tram|bridge|winch|skiff|sling|crane|dome|cable|minaret|serefe|plank|awning)$/;
  const SCALE=1.42,GAIT=.23,BOUND=.105;
  // base, shade, light, belly, mark, eye, second eye. The pattern decides where they fall.
  const COATS={
    tekir:{base:'#94795a',shade:'#5b4638',lite:'#c9a77c',belly:'#ead6b4',mark:'#3a2821',eye:GREEN,nose:'#c9786a',ear:'#8c5a55',stripes:1,muzzle:1,socks:1},
    sarman:{base:'#ee9237',shade:'#a94f1c',lite:'#ffc570',belly:'#ffe9c4',mark:'#b8541a',eye:GREEN,nose:'#e98a78',ear:'#c86a4e',stripes:1,muzzle:1},
    calico:{base:'#f3ebe0',shade:'#9d9bb4',lite:'#ffffff',belly:'#ffffff',mark:'#e08430',mark2:'#2b2430',eye:AMBER,nose:'#e59a94',ear:'#d08a83',patches:1,muzzle:1},
    smokin:{base:'#2c3348',shade:'#171c2c',lite:'#5d6d92',belly:'#f4f1ea',mark:'#2c3348',eye:AMBER,nose:'#d08d88',ear:'#7c525d',bib:1,muzzle:1,socks:1},
    van:{base:'#f6f0e4',shade:'#a5a9c8',lite:'#ffffff',belly:'#ffffff',mark:'#e8a864',eye:BLUE,eye2:AMBER,nose:'#f0a09a',ear:'#e5a8a0',crown:1,ringed:1},
    duman:{base:'#7486a6',shade:'#46536f',lite:'#aabbd8',belly:'#98aac8',mark:'#5a6a88',eye:COPPER,nose:'#5b6078',ear:'#6b6880'},
    emektar:{base:'#7d746e',shade:'#4a4346',lite:'#a99f95',belly:'#c9bdae',mark:'#39323a',eye:AMBER,nose:'#a9736a',ear:'#7a5956',stripes:1,scar:1,nick:1,muzzle:1},
    kupeli:{base:'#f0e2c8',shade:'#a38f8a',lite:'#fff8e6',belly:'#fff8ea',mark:'#c98240',eye:GREEN,nose:'#dd8f84',ear:'#cf8d7c',patches:1,tag:1,muzzle:1},
    zeytin:{base:'#1e2436',shade:'#0f1320',lite:'#54678c',belly:'#2a3148',mark:'#141928',eye:'#7dffb0',nose:'#4a4358',ear:'#5a4152'},
    kaplumbaga:{base:'#3a2b2e',shade:'#1f181f',lite:'#6d5652',belly:'#8b5b3c',mark:'#cf7a2f',mark2:'#e8b878',eye:AMBER,nose:'#8d5c56',ear:'#7a4f4c',patches:1,flecks:1}
  };
  // Half the street wears a tag: a lit band the municipality forgot to bill.
  const BANDS={sarman:1,smokin:1,duman:1,van:1,zeytin:1,kupeli:1};
  const NAMES=Object.keys(COATS);
  // One shy stray to find on every street.
  const STRAYS=[['PASHA','sarman'],['OLIVE','zeytin'],['SMOKE','duman'],['BEAD','van'],['BUTTON','smokin'],['CAPTAIN','emektar'],['PATCH','calico'],
    ['BARNACLE','kupeli'],['SULTAN','van'],['BIBER','kaplumbaga'],['MEDUSA','zeytin'],['SWITCH','tekir'],['EMBER','sarman'],['MOONLIGHT','duman'],
    ['FIG','tekir'],['THIMBLE','calico'],['RIVET','duman'],['TANGO','smokin'],['PIXEL','van'],['MOSS','kaplumbaga'],['BEACON','sarman']];
  let cats=[],street=null,last=0,friend=null,planters=[],box=null,hearts=[],thief=null,theftAt=0,sayAt=-9;
  const spot={on:false,x:0,y:0,at:0,any:false};

  function rnd(c){c.seed=(c.seed*1664525+1013904223)>>>0;return c.seed/4294967296}
  const clamp=(v,a,b)=>v<a?a:v>b?b:v;
  const ease=(v,to,k)=>v+(to-v)*k;
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
  const alive=()=>window.RainAlive;
  function say(name,c,gap=1.2){
    if(last<sayAt+gap&&last>=sayAt)return;
    sayAt=last;window.Sound?.play?.(name,{x:c.x,y:c.b?c.b.y:0,kit:!!c.kit});
  }

  function make(b,x,face,role,seedv,next,size,coat){
    const yaw=face<0?PI:0;
    const name=coat||NAMES[(seedv>>>5)%NAMES.length];
    return {yaw,headYaw:yaw,tailYaw:yaw,b,bx:b?b.x:0,x,home:x,lift:0,face,turn:face,role,mode:role==='walk'?'walk':'sit',tm:0,
      wait:2+next()*5,seed:seedv>>>0,name,coat:COATS[name],eye:COATS[name].eye,size:size||.94+next()*.14,kit:0,row:0,
      stand:role==='walk'?1:0,loaf:role==='loaf'?1:0,curl:0,flop:0,rise:0,crouch:0,run:0,hang:0,arch:0,tail:0,groom:0,lick:0,stretch:0,yawn:0,
      step:next()*6,pace:0,gait:0,look:0,front:.7,tilt:0,purr:0,blink:0,blinkIn:1+next()*4,ear:0,earIn:2+next()*5,flat:0,
      bat:0,gaze:0,sniff:0,sleep:0,peek:0,dip:0,wag:0,shine:0,fish:0,faceWas:face,lookHi:false,follow:0,goal:0,
      from:0,to:0,high:21,calm:0,still:0,rubIn:1+next()*2,cool:0,danger:0,phase:next()*6,hunger:3+next()*14,spots:floor(next()*3)};
  }
  const steady=b=>!(b.goneUntil||b.travel||b.move||b.lift||b.belt||b.slope||b.dome||b.press||b.sink||b.buoy||b.hull||b.sail||b.unsafe||b.opening||b.carrier||b.warn!==undefined||b.angle!==undefined||b.spin!==undefined||b.vx||b.vy||UNSTEADY.test(b.kind));
  function build(s){
    cats=[];street=s.level;last=s.time||0;friend=null;spot.on=false;planters=[];box=null;hearts=[];thief=null;theftAt=last+5;
    const L=s.level,index=s.index|0;
    const wheel=window.RainMachines?.at?.(index);
    let seed=(index*2654435761+0x5ca7)>>>0;
    const next=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
    const ok=[],ledges=[],end=L.link&&typeof L.link.start==='number'?L.link.start-30:L.exit?L.exit.x-70:(L.width||1e9);
    for(const b of L.platforms){
      if(b.x+96>=end||b.x<0||!steady(b))continue;
      if(index>=14){
        if(b.x>=L.arenaX||b.block||b.solid||L.arenas?.some(a=>a.x0>=b.x&&a.x0<b.x+b.w))continue;
        // No animals on the express lift, shell range or beside the hounds.
        if(!b.thin&&((index===14||index===18)&&b.x===0||index===19&&(b.x<5100||b.kind==='cistern')))continue;
      }
      // Passages past the exit keep their own cat (rain/passage.js).
      if(b.thin){if(b.w>=130)ledges.push(b)}else if(b.w>=150)ok.push(b);
    }
    for(const b of s.rides||[])if(b.thin&&b.w>=130&&b.x+96<end&&b.x>0&&steady(b))ledges.push(b);
    if(!ok.length)return;
    // Deal the coats like cards so neighbours never match.
    const deal=NAMES.slice();for(let i=deal.length-1;i>0;i--){const j=floor(next()*(i+1));[deal[i],deal[j]]=[deal[j],deal[i]]}
    let dealt=0;const coat=()=>deal[dealt++%deal.length];
    let span=0;for(const q of ok)span=max(span,q.x+q.w);
    const want=[4,7,4,5,3,3,5][index-14]??max(min(6,max(4,2+floor(ok.length/3))),min(13,floor(span/1500+.5)));
    const roles=['sit','walk','groom','sleep','stretch','bat','loaf'];
    const turn=floor(next()*7);
    const taken=alive()?.spots?.(s)||[];
    function room(b,x,first){
      let r=1e4;
      if(wheel&&wheel.x>=b.x&&wheel.x<=b.x+b.w)r=min(r,abs(x-wheel.x)-55);
      if(L.spawn&&abs(L.spawn.y-b.y)<90)r=min(r,abs(x-L.spawn.x)-(first?16:110));
      for(const e of L.encounters||[])if(abs(e.y-b.y)<90)r=min(r,abs(e.x-x)-30);
      if(L.pickups)for(const q of L.pickups)if(abs(q.y-b.y)<120)r=min(r,abs(q.x-x)+18);
      if(L.exit&&abs(L.exit.y-b.y)<120)r=min(r,abs(L.exit.x-x)-70);
      if(L.streetLamps)for(const q of L.streetLamps)r=min(r,abs(q.x-x)+4);
      for(const c of cats)if(c.b===b)r=min(r,abs(c.x-x)-26);
      for(const q of planters)if(q.b===b)r=min(r,abs(q.x-x)-10);
      for(const a of taken)if(a.b===b)r=min(r,abs(a.x-x)-a.w);
      return r;
    }
    for(let i=0;i<want;i++){
      const tx=span*(i+.2+next()*.6)/want;
      let b=ok[0],first=false,near=1e9;
      for(const q of ok){let d=abs(q.x+q.w/2-tx);for(const c of cats)if(c.b===q)d+=900;if(d<near){near=d;b=q}}
      // The first cat waits where the street begins, inside the opening screen.
      if(i===0&&L.spawn&&index<14)for(const q of ok)if(L.spawn.x>=q.x&&L.spawn.x<=q.x+q.w&&abs(q.y-L.spawn.y)<6){b=q;first=true;break}
      const hi=min(b.x+b.w-36,end-60);
      if(hi<b.x+40)continue;
      let best=0,score=-1;
      for(let k=0;k<14;k++){
        const x=first&&k===0&&wheel&&abs(wheel.x-L.spawn.x)<390?clamp(L.spawn.x+114,b.x+36,hi):b.x+36+next()*(hi-b.x-36);
        let r=room(b,x,first);
        if(first&&r>=54){const d=x-L.spawn.x;if(d>70&&d<520)r+=2e3;else if(d<-70&&d>-190&&x>b.x+90)r+=1e3}
        if(r>score){score=r;best=x}
      }
      if(score<50)continue;
      let role=first?'sit':roles[(i+turn)%7];
      if(role==='walk'&&b.w<280)role='sit';
      cats.push(make(b,best,next()<.5?-1:1,role,seed^(i*7919+13),next,0,coat()));
    }
    // Three is the promise: relax spacing on the tiny last arena.
    for(let i=0;cats.length<3&&i<12;i++){
      const b=ok[i%ok.length],x=b.x+40+next()*(min(b.w,max(90,end-60-b.x))-80);
      let far=true;for(const c of cats)if(c.b===b&&abs(c.x-x)<70)far=false;
      if(!far)continue;
      cats.push(make(b,x,next()<.5?-1:1,'sit',seed^(i*104729),next,0,coat()));
    }
    // A planter to dive behind on most decks that have a cat.
    const potted=new Set();
    for(const c of cats){
      const b=c.b;if(potted.has(b)||b.w<240)continue;
      if(index>=14&&(![14,15,17].includes(index)||b.x===0&&index!==15))continue;
      let best=0,score=-1;
      for(let k=0;k<12;k++){
        const x=b.x+62+next()*(min(b.w-124,end-60-b.x-62));
        let r=room(b,x,false);const d=abs(x-c.x);r=min(r,90)-abs(d-190)*.12;
        if(r>score){score=r;best=x}
      }
      if(score<24||planters.length>=4||planters.some(q=>abs(q.x-best)<1500))continue;
      potted.add(b);planters.push({b,x:best,bx:b.x,kind:floor(planters.length+turn)%3,sway:0});
    }
    // A mother and her box of kittens.
    let mom=null;
    for(let i=1;i<cats.length&&!mom;i++)if(cats[i].role!=='walk'&&cats[i].b.w>=220)mom=cats[i];
    if(!mom&&cats.length>1)mom=cats[1];
    if(mom&&(index<14||[15,17,20].includes(index))){
      mom.size=1.1;mom.mom=1;if(mom.role==='sleep')mom.role='groom';
      const b=mom.b,side=mom.x+92<min(b.x+b.w-40,end-40)?1:-1,x=clamp(mom.x+side*72,b.x+40,b.x+b.w-40);
      box={b,bx:b.x,x,kits:[],peep:0,seed:floor(next()*999)};
      mom.face=side;mom.yaw=mom.headYaw=mom.tailYaw=side<0?PI:0;
      for(let i=0;i<3;i++){
        const k=make(b,x-15+i*15,i===2?-1:1,'nest',seed^(i*31337+77),next,.56+next()*.05,i===0?mom.name:coat());
        k.kit=1;k.mode='nest';k.curl=1;k.sleep=1;box.kits.push(k);
      }
      // One bold kitten is always out and about.
      const k=make(b,clamp(x+side*46,b.x+24,b.x+b.w-24),-side,'kit',seed^990077,next,.6,coat());
      k.kit=1;k.wait=1+next()*2;cats.push(k);
    }
    // Leave the high token and the memory clear. A hidden stray can still sit
    // at the left end of the memory shelf, out of the shortcut's doorway.
    const memory=index>=14&&L.pickups?.find(q=>q.kind==='relic');
    const shelf=memory&&ledges.find(b=>memory.x>b.x&&memory.x<b.x+b.w&&abs(memory.y+49-b.y)<3);
    const sign=index>=14&&s.rides?.[L.niche];
    // Roof walkers: ledges, signs and galleries above the street.
    let walkers=0;
    for(let i=0;i<ledges.length&&walkers<6;i++){
      const b=ledges[floor((i+.5)*max(1,ledges.length/6))%ledges.length];
      if(b===shelf||b===sign||cats.some(c=>c.b===b))continue;
      const c=make(b,b.x+30+next()*(b.w-60),next()<.5?-1:1,b.w>=200&&next()<.6?'walk':'ledge',seed^(i*6151+5),next,0,coat());
      c.high1=1;cats.push(c);walkers++;
    }
    // The stray of this street hides on the loneliest high perch.
    const [title,fur]=STRAYS[index]||STRAYS[0];
    let den=null,score=-1e9;
    for(const b of ledges.concat(ok)){
      if(b===shelf&&L.park?.some(q=>q.type==='door'&&q.y2===b.y))continue;
      if(b===sign||cats.some(c=>c.b===b&&(b.w<300||c.role==='ledge')))continue;
      if(L.spawn&&abs(b.x+b.w/2-L.spawn.x)<900)continue;
      let below=0;for(const q of ok)if(q.x<b.x+b.w&&q.x+q.w>b.x)below=max(below,q.y-b.y);
      const v=(b.thin?160:0)+min(420,below)+next()*170;
      if(v>score){score=v;den=b}
    }
    if(den&&index<STRAYS.length&&index!==999){
      const x=den===shelf?den.x+53+next()*(memory.x-den.x-185):den.thin?den.x+den.w*(.3+next()*.4):min(den.x+den.w-46,end-60);
      const c=make(den,x,-1,'stray',seed^424243,next,1.04,fur);
      c.stray='stray-'+index;c.title=title;c.found=!!s.strays?.includes(c.stray);cats.push(c);
    }
    // Reduced motion: every cat simply sits and blinks.
    if(reduced)for(const c of cats){c.stand=0;c.loaf=0;c.mode='sit';if(c.stray)c.front=1}
    else for(const c of cats)if(c.role==='sleep'){c.curl=1;c.sleep=1}
  }

  function flee(c,fromX){
    if(reduced||c.bolt||c.mode==='hop'||c.mode==='hide'||c.mode==='nest'||c.cool>0)return;
    const b=c.b,dir=c.x>=fromX?1:-1;
    let to=clamp(c.x+dir*(74+rnd(c)*46),b.x+24,b.x+b.w-24);
    // Cornered at a roof edge: slip past rather than leap into the street.
    if(abs(to-c.x)<34)to=clamp(c.x-dir*(60+rnd(c)*30),b.x+24,b.x+b.w-24);
    if(friend===c)friend=null;
    if(c.mode!=='wary')say('hiss',c,2.5);
    c.mode='hop';c.tm=0;c.from=c.x;c.to=to;c.high=21;c.danger=fromX;c.cool=2.2;c.calm=0;c.still=0;c.fish=0;
  }
  function rest(c){
    if(friend===c)friend=null;
    c.mode=c.role==='walk'?'walk':'sit';c.tm=0;c.wait=3+rnd(c)*5;
    if(c.role==='walk'&&c.pace===0)c.face=c.x<c.b.x+c.b.w/2?1:-1;
  }
  function walkTo(c,x,speed,dt,facing=0){
    const d=x-c.x,b=c.b;
    if(abs(d)<1.5){c.pace=0;return true}
    const dir=d<0?-1:1;
    c.face=facing||dir;
    const v=min(speed*dt*max(0,c.face*cos(c.yaw)),abs(d))*dir;
    const pos=c.x;
    c.x=clamp(c.x+v,b.x+20,b.x+b.w-20);c.pace=abs(c.x-pos)>0?1:0;c.step+=(c.x-pos)*c.face*(c.run>.5?BOUND:GAIT)/(c.size*SCALE);
    return abs(x-c.x)<1.5;
  }
  function love(c,n=1){
    for(let i=0;i<n;i++)hearts.push({x:c.x+c.face*14+(rnd(c)-.5)*22,y:c.b.y-52*c.size-rnd(c)*12,t:-i*.13,s:.8+rnd(c)*.5,p:rnd(c)*6});
    if(hearts.length>28)hearts.splice(0,hearts.length-28);
  }
  // Nearest cover on the same deck, away from the danger if possible.
  function cover(c){
    let best=null,near=460;
    for(const q of planters)if(q.b===c.b){
      const d=abs(q.x-c.x)+((q.x-c.x)*(c.danger-c.x)>0?160:0);
      if(d<near){near=d;best=q}
    }
    return best;
  }

  // The reward is independent of the animation preference.
  function meetStray(s,c,level,dist,foe){
    if(c.found||!level||dist>=74||foe||c.b.goneUntil)return false;
    c.found=true;
    if(!reduced){c.tm=0;love(c,7);c.shine=1}
    say('meow',c,0);
    s.emit?.('stray',{id:c.stray,name:c.title,amount:s.index>=14?1:2,x:c.x,y:c.b.y-40});
    return true;
  }

  function advance(dt,s){
    const p=s.p,world=reduced?null:alive();
    const birds=world?.landed?.(s)||null,lights=world?.lights?.(s)||null,stall=world?.stall?.(s)||null;
    for(const h of hearts)h.t+=dt;
    while(hearts.length&&hearts[0].t>1.7)hearts.shift();
    for(const c of cats){
      const b=c.b;
      if(b&&b.x!==c.bx){c.x+=b.x-c.bx;c.from+=b.x-c.bx;c.to+=b.x-c.bx;c.bx=b.x}
      c.blinkIn-=dt;
      if(c.blinkIn<0){c.blinkIn=reduced?4+rnd(c)*3:2.2+rnd(c)*4.5;c.blink=1}
      c.blink=max(0,c.blink-dt*(reduced?2.4:5.5));
      if(reduced){
        if(c.stray&&!c.found){
          const level=abs(p.y-b.y)<74&&p.hp>0,dist=abs(p.x-c.x);
          if(level&&dist<74)meetStray(s,c,level,dist,s.enemies.some(e=>
            e.hp>0&&!e.dead&&abs(e.y-b.y)<=150&&abs(e.x-c.x)<300));
        }
        continue;
      }
      c.earIn-=dt;if(c.earIn<0){c.earIn=2.5+rnd(c)*6;c.ear=1}
      c.ear=max(0,c.ear-dt*5);
      c.cool=max(0,c.cool-dt);c.rubIn=max(0,c.rubIn-dt);c.hunger-=dt;c.tm+=dt;c.phase+=dt;
      // A captain on the stage: the cat is off it at once, and strolls back after.
      const e0=s.boss,duel=!!(e0&&e0.awake&&e0.hp>0),x0=s.lockX;
      if(duel&&x0!=null&&!c.bolt&&c.x>x0-30&&c.x<x0+1310){c.bolt=c.x<x0+640?-1:1;c.end=c.bolt<0?x0-90:x0+1370;c.lift=0;if(friend===c)friend=null}
      if(c.away){if(duel)continue;c.x=clamp(c.end-c.bolt*130,b.x+24,b.x+b.w-24);c.away=false;c.bolt=0;c.mode='back';c.tm=0}
      const dx=p.x-c.x,dist=abs(dx),level=abs(p.y-b.y)<74&&p.hp>0;
      const speed=abs(p.vx||0);
      // Trouble: a dash brushing past, or a guard squaring up beside the cat.
      let foe=0,foeX=0;
      for(const e of s.enemies){
        if(e.hp<=0||e.dead||abs(e.y-b.y)>150)continue;
        const d=abs(e.x-c.x);
        if(d<300)foe=max(foe,1);
        if(d<118&&abs(e.x-p.x)<460){foe=2;foeX=e.x}
      }
      if(c.mode!=='hop'){
        if(foe===2)flee(c,foeX);
        else if(level&&dist<118&&speed>590&&c.mode!=='nest')flee(c,p.x);
      }
      let stand=0,loaf=0,curl=0,flop=0,rise=0,crouch=0,run=0,hang=0,arch=0,tail=0,groom=0,lick=0,stretch=0,yawn=0,look=0,front=.7,tilt=0;
      let bat=0,sniff=0,sleep=0,peek=0,dip=0,gaze=0,purr=0,flat=0,wag=0;
      c.pace=0;
      let petting=false;
      const kneel=level&&p.ground&&speed<40&&(p.kneel||p.pose==='crouch');
      // The crouching hand reaches forward. Leave enough room on the same roof.
      const side=p.face||(dx<0?1:-1),petX=kneel?clamp(p.x+60*side,b.x+20,b.x+b.w-20):p.x;
      const canPet=kneel&&(petX-p.x)*side>=36&&abs(p.y-b.y)<24;
      if(c.bolt){
        stand=1;run=1;flat=.8;tail=.25;c.face=c.bolt;c.x+=c.bolt*430*dt;c.pace=1;c.step+=430*dt*BOUND/(c.size*SCALE);c.tm=0;
        if((c.end-c.x)*c.bolt<=0)c.away=true;
      }else if(c.mode==='hop'){
        const t=c.tm,far=abs(c.to-c.from)>150;stand=1;arch=c.goal===1?0:1;tail=.9;flat=arch;run=1-arch;
        if(t<=.17){dip=1;c.face=c.to<c.from?-1:1}
        if(t>.17){
          const u=min(1,(t-.17)/(far?.52:.4)),e=u*u*(3-2*u);
          c.x=c.from+(c.to-c.from)*e;c.lift=sin(u*PI)*c.high;
          c.face=c.to<c.from?-1:1;
          if(u>=1){c.lift=0;
            if(c.goal===1){c.goal=0;c.mode='miss';c.tm=0}
            else{c.mode='wary';c.tm=0;c.face=c.danger<c.x?-1:1}}
        }
      }else if(c.mode==='wary'){
        stand=1;arch=max(0,1-c.tm*.45);tail=.6;flat=1;if(c.tm<.2)dip=1;look=clamp((c.danger-c.x)*c.face/160,-1,1);
        if(c.tm>.95){
          const q=cover(c);
          if(q){c.mode='hide';c.tm=0;c.goal=q.x+(rnd(c)-.5)*14;c.den=q}
          else if(c.tm>1.7&&foe<2)rest(c);
        }
      }else if(c.mode==='hide'){
        // Flat out to the planter, then nothing but ears and two eyes.
        if(!walkTo(c,c.goal,235,dt)&&abs(c.goal-c.x)>2){stand=1;run=1;tail=.25;flat=.8;c.tm=0}
        else{
          stand=1;crouch=1;tail=0;
          c.face=(p.x<c.x)?-1:1;
          if(c.tm>1.5){const u=(c.tm*.37+c.phase*.1)%1;peek=u>.35?1:0;if(peek){stand=0;crouch=0;rise=.92}look=.6*sin(c.tm*1.7);front=1.1}
          if(c.den)c.den.rustle=1;
          if(foe)c.tm=min(c.tm,2.4);
          if(c.tm>5.2&&!foe&&(speed<420||dist>300)){c.mode='back';c.tm=0}
        }
      }else if(c.mode==='back'){
        // Out again, one careful paw at a time.
        stand=1;crouch=max(0,.7-c.tm*.3);tail=.35;look=.5*sin(c.tm*2.2);
        if(foe===2){flee(c,foeX)}
        else if(walkTo(c,clamp(c.home,b.x+24,b.x+b.w-24),34,dt)||c.tm>9)rest(c);
      }else if(c.mode==='miss'){
        // Nothing here. That was on purpose. A lick to restore dignity.
        if(c.tm<.7){stand=1;crouch=.5;front=1;look=.4}
        else{lick=1;groom=1;if(c.tm>3.4)rest(c)}
      }else if(c.mode==='stalk'){
        const g=c.prey,gx=g?.x??c.x;
        stand=1;crouch=1;tail=0;wag=1;flat=.25;front=.25;
        if(!g||g.gone||foe){rest(c)}
        else{
          const d=abs(gx-c.x);c.face=gx<c.x?-1:1;
          if(d>96){const go=sin(c.tm*2.1)>-.45;if(go)walkTo(c,gx,26,dt);else c.pace=0;c.wind=0}
          else{c.wind=(c.wind||0)+dt;dip=.35+.25*sin(c.wind*21);
            if(c.wind>.85){c.mode='hop';c.goal=1;c.high=30;c.tm=0;c.from=c.x;c.to=clamp(gx-c.face*8,b.x+22,b.x+b.w-22);c.cool=1;c.wind=0;g.scare?.(c.x)}}
          if(c.tm>14)rest(c);
        }
      }else if(c.mode==='chase'){
        // The one red-blooded pursuit: a spot of light on wet stone.
        const l=lights&&lights.find(l=>l.b===b);
        stand=1;front=.3;tail=.3;wag=1;
        if(!l||foe||c.tm>16){rest(c);c.hunger=16+rnd(c)*14}
        else{
          const d=l.x-c.x;c.face=d<0?-1:1;
          if(abs(d)>74){run=abs(d)>120?1:0;crouch=run?0:.5;walkTo(c,l.x-c.face*20,run?190:70,dt);c.wind=0}
          else{crouch=.9;c.wind=(c.wind||0)+dt;dip=.3+.22*sin(c.wind*22);
            if(c.wind>.42){c.mode='hop';c.goal=1;c.high=24;c.tm=.08;c.from=c.x;c.to=clamp(l.x,b.x+22,b.x+b.w-22);c.cool=.8;c.wind=0;c.hunger=3+rnd(c)*4}}
        }
      }else if(c.mode==='steal'){
        // Creep to the stall, one quick reach, and away with the bonito.
        stand=1;
        // A frightened vendor can make stall() return a cart on a different roof.
        if(foe||!c.fish&&(!stall||stall.b!==b||stall.x!==c.stallX)){c.fish=0;rest(c)}
        else if(!c.fish){
          crouch=.85;wag=.5;front=.4;
          if(walkTo(c,stall.x-c.sideOf*stall.reach,38,dt)){
            c.face=c.sideOf;stand=1;crouch=0;rise=smooth((c.wind=(c.wind||0)+dt)/.35);
            if(c.wind>.75){c.fish=1;c.wind=0;stall.take?.(c);say('meow',c)}
          }else c.wind=0;
        }else{
          run=1;tail=.8;
          if(walkTo(c,c.goal,225,dt)||abs(c.goal-c.x)<4){c.mode='eat';c.tm=0}
        }
      }else if(c.mode==='eat'){
        stand=1;crouch=.8;sniff=1;tail=.15;if(c.tm>6.5||foe){c.fish=0;c.mode='sit';c.tm=0;c.wait=.6;c.role2=1;rest(c);if(!foe){c.mode='groom';c.wait=4}}
      }else if(c.mode==='pet'){
        // Leaning into the hand; if it goes on long enough, over it goes.
        stand=1;tail=1;front=.55;
        if(!canPet||dist>100||foe){
          c.rubIn=4;rest(c);if(c.flop>.5){c.mode='sit';c.wait=3}
        }else{
          // Come round the shins, then back into reach without turning away.
          const crossing=(c.x-p.x)*side<18;
          c.face=crossing?side:-side;
          if(abs(petX-c.x)>2)walkTo(c,petX,crossing?92:54,dt,c.face);
          if((c.x-p.x)*side<34||cos(c.yaw)*side>-.75)c.tm=0;
          else{
            const roll=c.tm>3.1&&!c.stray;
            purr=1;stand=roll?0:1;flop=roll?1:0;tilt=.16*sin(c.tm*3.1);look=.2;
            petting=true;
            if((c.beat=(c.beat||0)-dt)<0){c.beat=.95;love(c)}
            if(sin(c.tm*2)>.97)say('purr',c,1.6);
          }
        }
      }else{
        const calm=level&&dist<104&&speed<340&&!foe;
        const onDeck=p.hp>0&&abs(p.y-b.y)<210&&p.x>b.x-34&&p.x<b.x+b.w+34;
        c.calm=calm?c.calm+dt:0;
        c.still=level&&dist<190&&speed<14&&p.ground&&!foe?c.still+dt:0;
        const idle=c.mode==='sit'||c.mode==='walk'||c.mode==='groom'||c.mode==='gaze';
        // After a fight, one cat pads back and sniffs where it ended.
        if(spot.on&&last>spot.at+3.2){
          if(last>spot.at+24)spot.on=false;
          else if(!c.kit&&!foe&&c.cool<=0&&idle&&c.role!=='loaf'&&c.role!=='sleep'
            &&abs(spot.x-c.x)<460&&(spot.any||abs(spot.y-b.y)<130)&&spot.x>b.x+26&&spot.x<b.x+b.w-26){c.mode='sniff';c.tm=0;c.goal=spot.x;spot.on=false}
        }
        if(canPet&&dist<100&&!foe&&!c.stray&&c.cool<=0&&(!friend||friend===c)){c.mode='pet';c.tm=0;friend=c;say(c.kit?'meow':'purr',c)}
        else if(c.mode!=='rub'&&c.mode!=='beside'&&c.mode!=='sniff'&&c.role!=='loaf'&&c.role!=='sleep'&&!c.kit&&!c.stray&&(!friend||friend===c)){
          if(c.still>1.4||c.calm>.55&&c.rubIn<=0){c.mode='rub';c.tm=0;friend=c;say('meow',c,3)}
        }
        // Appetites, while the street is quiet.
        if(idle&&!foe&&!c.stray&&c.hunger<0&&c.role!=='sleep'&&c.role!=='loaf'){
          c.hunger=2.5+rnd(c)*4;
          const l=lights&&lights.find(l=>l.b===b&&abs(l.x-c.x)<420);
          const g=!c.kit&&birds&&birds.find(g=>g.b===b&&!g.taken&&abs(g.x-c.x)<360&&abs(g.x-c.x)>60);
          if(l){c.mode='chase';c.tm=0}
          else if(g){c.mode='stalk';c.tm=0;c.prey=g;g.taken=1;c.hunger=24+rnd(c)*20}
          else if(stall&&stall.b===b&&!c.kit&&!thief&&last>theftAt&&stall.fish>0&&abs(stall.x-c.x)<620&&abs(p.x-stall.x)<900){
            c.mode='steal';c.stallX=stall.x;c.tm=0;c.wind=0;c.fish=0;c.sideOf=c.x<stall.x?1:-1;thief=c;theftAt=last+34;
            const out=c.sideOf<0?min(b.x+b.w-40,stall.x+300+rnd(c)*120):max(b.x+40,stall.x-300-rnd(c)*120);c.goal=out;
          }
        }
        if(c.mode==='rub'){
          stand=1;tail=1;
          // Figure of eight around his shins, shoulder and cheek pressed in.
          const at=p.x+27*sin(c.tm*1.25+c.phase);
          walkTo(c,at,abs(at-c.x)>60?92:50,dt);
          look=.35;purr=dist<40?.8:0;tilt=dist<34?.24:0;
          if(dist<40&&(c.beat=(c.beat||0)-dt)<0){c.beat=1.5;love(c);say('purr',c,2)}
          if(c.still>2&&c.tm>5.5){c.mode='beside';c.tm=0}
          else if(dist>210||c.tm>9||!level){c.rubIn=9+rnd(c)*5;rest(c)}
        }else if(c.mode==='beside'){
          const at=clamp(p.x-(p.face||1)*52,b.x+20,b.x+b.w-20);
          if(c.tm<8&&abs(at-c.x)>2.5&&c.stand>.5||abs(at-c.x)>9){
            stand=1;tail=.8;walkTo(c,at,52,dt);c.tm=min(c.tm,1);
          }else{c.face=p.face||1;tail=.1;look=c.tm%7>4?.9:.1;front=c.tm%7>4?.9:.6}
          if(dist>132||!level||foe){c.rubIn=6;rest(c)}
        }else if(c.mode==='sniff'){
          stand=1;tail=.45;front=.3;
          const d=c.goal-c.x;
          if(abs(d)>15){walkTo(c,c.goal-(d<0?-1:1)*13,50,dt);c.tm=0}
          else{sniff=1;crouch=.35;if(c.tm>2.8)rest(c)}
          if(foe)rest(c);
        }else if(c.mode==='watch'){
          // Left behind at the roof edge: sit and watch him go.
          look=clamp(dx*c.face/130,-1,1);tail=.12;hang=b.thin?1:0;
          if(c.tm>7||onDeck&&dist<260)rest(c);
        }else if(c.mode==='walk'){
          stand=1;tail=.35;front=.4;
          if(onDeck&&!b.thin&&dist<380&&c.cool<=0&&!foe){
            // Trail the hero along this roof, tail up.
            c.follow=1;tail=.95;look=.45;
            const pace=clamp(speed*.55,44,190);run=pace>135&&dist>110?1:0;
            if(dist>74)walkTo(c,clamp(p.x-(dx>0?1:-1)*64,b.x+24,b.x+b.w-24),pace,dt);
            else c.face=dx<0?-1:1;
          }else if(c.follow){
            const edge=dx>0?b.x+b.w-24:b.x+24;tail=.5;
            if(foe||dist>1100){c.follow=0}
            else if(walkTo(c,edge,78,dt)){c.mode='watch';c.tm=0;c.follow=0;c.face=dx>0?1:-1}
          }else{
            const end=c.face>0?b.x+b.w-28:b.x+28;
            if(walkTo(c,end,b.thin?26:31,dt)){c.mode='sit';c.tm=0;c.wait=3+rnd(c)*4.5;if(!b.thin)c.face=-c.face}
            else look=level&&dist<300?clamp(dx*c.face/150,-1,1)*.7:.25*sin(c.tm*.8);
          }
        }else{
          // Seated life: each cat has its own habit and its own clock.
          if(c.mode==='sit'){
            if(b.thin&&!c.stray)hang=1;
            if(c.role==='loaf'){loaf=1;sleep=1;peek=level&&dist<240?1:0}
            if(c.role==='sleep'){curl=1;sleep=1;peek=level&&dist<150?1:0;
              if(c.tm>c.wait*2.6&&!reduced){c.mode='stretch';c.tm=0}}
            else if(c.stray){
              if(!c.found){loaf=1;sleep=0;peek=1;front=1;
                if(!meetStray(s,c,level,dist,foe)&&dist<330&&abs(p.y-b.y)<330&&sin(c.tm*1.1)>.985)say('meow',c,5);
              }else{
                front=.9;purr=dist<110&&level?1:0;tail=.2;
                if(kneel&&dist<80){stand=1;tail=1;tilt=.14*sin(c.tm*3);c.face=dx<0?-1:1;if((c.beat=(c.beat||0)-dt)<0){c.beat=.95;love(c)}}
              }
            }else if(c.tm>c.wait){
              if(c.role==='bat'||c.role==='kit'&&rnd(c)<.7){c.mode='bat';c.tm=0;c.wait=2.4+rnd(c)*2.2}else
              if(c.role==='walk'){c.mode='walk';c.tm=0;c.face=c.x<b.x+b.w/2?1:-1}
              else if(c.role==='groom'||(c.role==='sit'||c.role==='ledge')&&rnd(c)<.5){c.mode='groom';c.tm=0;c.wait=3+rnd(c)*2;c.licks=rnd(c)<.5?1:0}
              else if(c.role==='stretch'){c.mode='stretch';c.tm=0}
              else if((c.role==='sit'||c.role==='ledge')&&!c.kit){c.mode='gaze';c.tm=0;c.wait=3.2+rnd(c)*2}
              else{c.tm=0;c.wait=4+rnd(c)*6}
            }
          }else if(c.mode==='groom'){
            groom=1;lick=c.licks?1:0;hang=b.thin?1:0;if(c.tm>c.wait){c.mode='sit';c.tm=0;c.wait=5+rnd(c)*6}
          }else if(c.mode==='gaze'){
            // Head up, following a gull across the sky.
            gaze=1;hang=b.thin?1:0;if(c.tm>c.wait){c.mode='sit';c.tm=0;c.wait=5+rnd(c)*6}
          }else if(c.mode==='bat'){
            // A paw at the falling rain; kittens rear right up for it.
            bat=min(1,c.tm/.3)*min(1,(c.wait-c.tm)/.3);if(c.kit)rise=bat;if(c.tm>c.wait){c.mode='sit';c.tm=0;c.wait=(c.kit?1.5:3.5)+rnd(c)*4}
          }else if(c.mode==='stretch'){
            const t=c.tm;
            if(t<2.3){stand=1;stretch=min(1,t/.7)*min(1,(2.3-t)/.5);tail=.7}
            else if(t<3.7){yawn=sin((t-2.3)/1.4*PI)}
            else{c.mode='sit';c.tm=0;c.wait=8+rnd(c)*7}
          }
          if(level&&dist<430){
            look=sleep&&!peek?0:gaze&&dist>150?sin(c.tm*.9+c.phase)*.75:clamp(dx*c.face/130,-1,1);
            // Between glances at the ronin, a long stare straight out at us.
            if(!sleep&&!gaze&&sin(c.phase*.6)>.72){front=1.35;look*=.4}
            if(dx*c.face<-46&&c.mode==='sit'&&dist<330&&!sleep)c.face=dx<0?-1:1;
          }
        }
      }
      if(thief===c&&c.mode!=='steal'&&c.mode!=='eat'&&c.mode!=='hop')thief=null;
      const k=1-exp(-dt*7),slow=1-exp(-dt*4.2),quick=1-exp(-dt*12);
      c.stand=ease(c.stand,stand,k);c.loaf=ease(c.loaf,loaf,slow);c.curl=ease(c.curl,curl,1-exp(-dt*3));c.flop=ease(c.flop,flop,slow);
      c.rise=ease(c.rise,rise,k);c.crouch=ease(c.crouch,crouch,k);c.run=ease(c.run,run,quick);c.hang=ease(c.hang,hang,slow);
      c.arch=ease(c.arch,arch,1-exp(-dt*16));c.tail=ease(c.tail,tail,slow);
      c.groom=ease(c.groom,groom,slow);c.lick=ease(c.lick,lick,slow);c.stretch=ease(c.stretch,stretch,k);
      c.yawn=ease(c.yawn,yawn,k);c.look=ease(c.look,look,1-exp(-dt*5));c.front=ease(c.front,front,1-exp(-dt*5));c.tilt=ease(c.tilt,tilt,1-exp(-dt*6));
      pivot(c,dt);
      c.bat=ease(c.bat,bat,1-exp(-dt*9));c.gaze=ease(c.gaze,gaze,slow);c.sniff=ease(c.sniff,sniff,slow);c.sleep=ease(c.sleep,sleep,1-exp(-dt*1.6));
      c.peek=ease(c.peek,peek,1-exp(-dt*3));c.dip=ease(c.dip,dip,1-exp(-dt*22));c.gait=ease(c.gait,c.pace,1-exp(-dt*11));
      c.purr=ease(c.purr,purr,1-exp(-dt*3));c.flat=ease(c.flat,flat,1-exp(-dt*14));c.wag=ease(c.wag,wag,k);
      const hi=look>.4||look<-.4;
      if(c.face!==c.faceWas||hi&&!c.lookHi)c.shine=1;
      c.faceWas=c.face;c.lookHi=hi;c.shine=max(0,c.shine-dt*2.2);
      if(c.mode!=='hop')c.lift=ease(c.lift,0,k);
      if(petting){
        // The same two spine sections that carry the painted coat, after
        // the turn, breathing and roll have settled for this frame.
        const a=rig(c,last).spine,z=c.size*SCALE,y=b.y+c.row-c.lift;
        p.petCat={x:c.x+z*a[6],y:y+z*(a[7]-a[8]),backX:c.x+z*a[3],backY:y+z*(a[4]-a[5]),at:last};
      }
    }
    if(box&&!reduced){
      const dx=abs(p.x-box.x),near=dx<260&&abs(p.y-box.b.y)<90&&!s.enemies.some(e=>e.hp>0&&!e.dead&&abs(e.x-box.x)<320&&abs(e.y-box.b.y)<160);
      if(box.b.x!==box.bx){box.x+=box.b.x-box.bx;box.bx=box.b.x}
      box.kits.forEach((k,i)=>{
        k.phase+=dt;k.blinkIn-=dt;if(k.blinkIn<0){k.blinkIn=1.6+rnd(k)*4;k.blink=1}k.blink=max(0,k.blink-dt*5.5);
        const up=near&&dx<250-i*62&&sin(k.phase*.7+i*2)>-.75||!near&&i===1&&sin(k.phase*.3)>.93;
        k.peek=ease(k.peek,up?1:0,1-exp(-dt*(5+i)));k.sleep=1-k.peek;k.front=ease(k.front,up?1.2:.6,1-exp(-dt*4));
        k.face=p.x<box.x?-1:1;pivot(k,dt);
      });
      if(near&&dx<180){if(!box.met){box.met=1;say('meow',box.kits[0],0)}}else if(dx>700)box.met=0;
    }
    for(const q of planters){if(q.b.x!==q.bx){q.x+=q.b.x-q.bx;q.bx=q.b.x}
      const brush=abs(p.x-q.x)<46&&abs(p.y-q.b.y)<60?clamp((p.vx||0)/430,-1,1):0;
      q.sway=ease(q.sway,brush||(q.rustle?.35*sin(last*23):0),1-exp(-dt*9));q.rustle=0}
  }

  // Yaw lives on a circle. Complete the chosen half-turn by pivoting the
  // shoulders and finally the tail, or retrace that arc if startled again.
  function pivot(c,dt){
    const a=c.yaw,goal=c.face>0?0:PI,d=goal-a;
    let arc=atan2(sin(d),cos(d));
    if(abs(arc)>PI-.0001){
      const toward=c.mode==='rub'||c.mode==='beside'||c.mode==='wary'||c.mode==='pet'||c.mode==='nest';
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

  // Each pose is one side view of the same skeleton: hip, loin, ribs, neck
  // (x forward, y up, radius), the skull, then where fore and hind paws fall.
  const POSE={
    stand:[-9.6,-15.2,5.3, -1,-14.5,4.9, 8,-14.7,5.8, 11.8,-19,3.9, 16.4,-24, 8.8,-10.6, 4.9],
    sit:[-5.4,-7,6.8, -2.6,-12.4,6.2, 2,-17.3,5.3, 4.2,-22.8,3.9, 6.4,-29.2, 6,3.2, 6.6],
    loaf:[-7.4,-6.9,6.6, 0,-7.7,7.2, 6.4,-7.4,6.3, 9,-11.6,4.7, 11.2,-17, 7,-5, 6],
    curl:[-7.4,-6.2,6.2, -.4,-7.7,7.2, 6,-6.4,6.2, 8.8,-6,4.6, 9.4,-5.6, 5,-2, 6],
    stretch:[-9.4,-17.2,5.4, -2,-13.4,4.9, 6.4,-7.8,5.3, 11.2,-8,3.9, 16.2,-10.6, 17.5,-10.4, 4.9],
    crouch:[-9.2,-10.6,5.5, -1,-9.2,5.1, 8,-8.6,5.4, 12.4,-10.6,3.9, 17.4,-13, 9.8,-9, 5.3],
    arch:[-6.4,-16.4,5.3, 0,-20.6,5.4, 6,-15.8,5.5, 8.8,-18,4, 12.6,-20.6, 6.6,-7, 4.9],
    rise:[-4,-9.8,6.2, -1.8,-17,5.5, 1.4,-23.8,5.1, 3.6,-29,3.9, 6.4,-35, 6,-.6, 5.6],
    flop:[-9.4,-5.8,5.9, 0,-6.3,6.3, 8.6,-5.7,5.7, 12.8,-5.6,4.3, 17.6,-6.6, 6,-6, 5]
  };
  function rig(c,t){
    const st=c.stand,low=max(c.loaf,c.curl||0,c.flop||0),lo=low*(1-st),sit=max(0,1-st-lo),hop=min(1,c.lift/16);
    const g=c.gait*st,run=(c.run||0)*st,stretch=c.stretch,arch=c.arch,sniff=c.sniff*st;
    const f=cos(c.yaw),z=sin(c.yaw),tz=sin(c.tailYaw),tf=cos(c.tailYaw);
    const o=POSE.sit.slice();
    const mix=(name,w)=>{if(w>.002){const q=POSE[name];for(let i=0;i<17;i++)o[i]+=(q[i]-o[i])*w}};
    mix('stand',st);mix('loaf',c.loaf*(1-st));mix('curl',(c.curl||0)*(1-st)*(1-.35*c.peek));mix('flop',(c.flop||0)*(1-st));
    mix('crouch',(c.crouch||0)*st);mix('stretch',stretch);mix('arch',arch*st);mix('rise',(c.rise||0)*(1-low));
    const u=c.step,breath=sin(t*(2.1-c.sleep*1.1)+c.phase)*(.3+c.sleep*.4);
    // Walk: the ribcage rides low between the blades. Run: the whole back coils and opens.
    const nod=sin(2*u)*g*(1-run),coil=sin(u)*g*run;
    o[0]+=coil*2.4-hop*1.4;o[1]+=nod*.45-coil*1.1+c.dip*1.6;o[3]+=0;o[4]+=-abs(coil)*.6-coil*2.1+c.dip*1.4;o[5]+=breath*.5;
    o[6]-=coil*2.2-hop*1.8;o[7]-=nod*.5-coil*1.2-c.dip*1.2;o[8]+=breath*.35;o[9]-=coil*1.6;o[10]+=coil*.8+c.dip+sniff*4;
    o[12]+=-coil*1.2+stretch*0+sniff*1.6+hop*1.5+c.look*.6;o[13]+=.55*nod+breath*.5+sniff*(9.5+.5*sin(t*11))+c.dip*2.4-c.gaze*1.8-c.yawn*1.2+(c.purr||0)*(-1.6+.8*sin(t*2.9))*(1-low);
    const gr=c.groom*(1-lo),paw=c.bat*sit;
    if(gr>.01){o[12]-=gr*1.2;o[13]+=gr*((c.lick?9.5:5.4)+1.2*sin(t*8.2))}
    if(c.wag&&st>.5)o[1]+=0;
    const wig=(c.dip>.1&&c.crouch>.5?sin(t*21)*1.1*c.dip:0);
    const legs=[];
    for(const front of [true,false])for(const side of [-1,1]){
      const ax=front?o[6]+.6:o[0]-.2,ay=front?o[7]+1.4:o[1]+.8;
      const lat=side*(front?2.7:3.3);
      // Lateral-sequence walk: hind, fore on one side, then the other. At a
      // run the pairs gather under the belly and reach out together.
      const phase=((c.step/(2*PI)+(side>0?.5:0)+(front?.25:0))%1+1)%1;
      const duty=.64,sw=clamp((phase-duty)/(1-duty),0,1),ss=sw*sw*(3-2*sw);
      const half=duty*PI/GAIT;
      let stride=phase<duty?half*(1-2*phase/duty):half*(2*ss-1);
      let lift=sin(PI*sw);
      if(run>.01){
        const r=c.step+(front?PI:0)+side*.32,reach=front?-cos(r)*13+3:-cos(r)*13+1;
        stride=ease(stride,reach,run);lift=ease(lift,max(0,sin(r))*1.6,run);
      }
      const still=(1-g)*st*(front?side*1.1:-side*1.5);
      let toe=(front?o[14]:o[15])+stride*g*(1-stretch)+still+(front?hop*8:-hop*8);
      let up=lift*g*3.6+hop*3.4;
      const twist=sin(c.yaw*2+side*PI/2+(front?0:PI)),piv=abs(z)*st;
      up+=2*piv*max(0,twist)*(1-g);
      let fx=toe,fy=-up;
      if(front){
        if(lo>.02){fx=ease(fx,o[6]+1.5,lo);fy=ease(fy,-3.4+(c.flop||0)*(-7.5-side*1.5+1.4*sin(t*2.6+side)),lo)}
        const rear=(c.rise||0)*(1-low);
        if(rear>.01){fx=ease(fx,o[12]+5+side*1.2,rear);fy=ease(fy,o[13]+9+2.6*sin(t*9+side*1.4),rear)}
        if(side===1){
          fx=ease(fx,o[12]+8+3.2*sin(t*9+c.phase),paw*(1-rear));fy=ease(fy,o[13]+4.5-abs(sin(t*4.5+c.phase))*6.5,paw*(1-rear));
          const lap=c.lick?0:gr;
          fx=ease(fx,o[12]+5.2,lap);fy=ease(fy,o[13]+5.6,lap);
        }
      }else if(lo>.02){fx=ease(fx,o[0]+4,lo);fy=ease(fy,-3.2+(c.flop||0)*(-5.5+side*1.4+sin(t*2.1+side*2)),lo)}
      if(c.lick&&!front&&side===1){fx=ease(fx,o[12]+2.5,gr);fy=ease(fy,o[13]+5.5,gr)}
      const depth=fx*z+lat*f;
      legs.push({front,side,depth:ax*z+lat*f,ax:ax*f-lat*z,ay:ay+(front?sin(2*PI*phase)*g*.8:0),
        px:fx*f-lat*z*1.15+twist*piv*1.5,py:fy+depth*.115,fold:lift*g*(1-run)+hop*.4,free:fy<-4?1:0,
        r:front?3.3:ease(o[16],4.7,c.lift?1:0)});
    }
    // At least one stance paw stays at deck height, including when the
    // newly visible forepaw swings around the planted diagonal pair.
    const adjustment=-1.52-max(legs[0].py,legs[1].py,legs[2].py,legs[3].py);
    if(!lo)for(const l of legs)l.py+=adjustment;
    else for(const l of legs)l.py=min(-1.4,l.py-1.52);
    for(const l of legs)bones(l,f,sit,lo);
    legs.sort((a,b)=>a.depth-b.depth);
    const P=(x,y,lat=0)=>[x*f-lat*z,y+(x*z+lat*f)*.115+z*0];
    const spine=[];
    for(let i=0;i<4;i++){const q=P(o[i*3]+(i?0:wig*.3),o[i*3+1]);spine.push(q[0]+(i<2?wig*z:0),q[1],o[i*3+2]*(1+arch*.07))}
    const h=c.headYaw+.34*c.look,hx=cos(h),hz=sin(h)+c.front*(1-.7*abs(sin(c.yaw)));
    const len=hypot(hx,hz)||1,dx=hx/len,dz=hz/len;
    const neckX=o[9]*f,headX=neckX+cos(h)*(o[12]-o[9]);
    const headY=o[13]+z*1.6;
    return {c,t,st,lo,sit,g,f,z,h,dx,dz,o,spine,headX,headY,legs,tail:tailLine(c,o,t,f,tf,tz,st,lo,run),
      nx:spine[9],ny:spine[10],rx:hypot((9*sit+17*st+16*lo)*f,8.5*z),ry:12*sit+7.5*st+8*lo+arch*3+breath};
  }
  // Knees point forward, hocks and elbows back. Folded on the swing only.
  function bones(l,f,sit,lo){
    const {ax,ay,px,py,front,fold}=l,rest=max(sit,lo);
    if(front){
      const d=hypot(px-ax,py-ay),slack=max(0,13.2-d)*.34;
      l.kx=ease(ax,px,.46)-(1.1+slack)*f;l.ky=ease(ay,py,.44);
      l.wx=ease(l.kx,px,.68)+(.5+fold*1.7)*f;l.wy=ease(l.ky,py,.7)-fold*.8;
    }else{
      const back=ease(3.2+fold*1.6,l.free?1:6.4,rest);
      l.wx=px-back*f;l.wy=py-ease(4.9-fold*.8,l.free?2:.7,rest);
      const d=hypot(l.wx-ax,l.wy-ay),slack=max(0,11-d)*.3;
      l.kx=ease(ax,l.wx,.45)+(2.5+slack)*f;l.ky=ease(ay,l.wy,.5);
    }
  }
  // Nine vertebrae. A tail says most of what a cat is thinking.
  function tailLine(c,o,t,f,tf,tz,st,lo,run){
    const pts=[],up=c.tail*(1-lo),wrap=(1-st)*(1-c.hang)*(1-(c.rise||0))*(1-.0*c.groom),puff=c.arch;
    let x=o[0]-o[2]*.78,y=o[1]-o[2]*.28+(1-st)*3.4;
    const swish=sin(t*1.35+c.phase)*(.5+abs(c.look)*.5)+c.wag*1.2*sin(t*6.5);
    let a=ease(ease(.62-run*.55,-1.42,up),-1.5,puff),bend=ease(ease(-.2+run*.03,.05,up),.02,puff);
    a=ease(a,1.25,c.hang*(1-st));bend=ease(bend,.04,c.hang*(1-st));
    const L=2.85-puff*.5;
    for(let i=0;i<9;i++){
      // Free tail in the side plane; a resting tail sweeps round to the toes.
      const k=i/8,w=k*PI*.93,ring=o[0]-o[2]*.8;
      const gx=ease(ring-2.6*sin(k*PI)*1.4,o[14]+3.2,smooth(k)*.94),gl=5.6*sin(min(1,k*1.25)*PI*.5),gy=-1.75-(k>.82?(k-.82)*(7+5*max(0,swish)):0);
      const X=ease(x,gx,wrap),Y=ease(y,ease(y,gy,min(1,k*3)),wrap),lat=ease(0,gl,wrap);
      const limit=c.hang>.4&&st<.5?30:-1.3;
      pts.push(X*tf+tz*swish*k*2.4-lat*tz,min(limit,Y+(lat*tf+X*tz)*.1),(2.05-k*.62)*(1+puff*1.05*(1-k*.3)));
      const s=a+swish*.17*k*(i>4?1.6:1)+c.step*0;
      x-=cos(s)*L;y+=sin(s)*L;a+=bend+(up>.5&&i>5?-.28*up*(1-puff):0);
    }
    return pts;
  }

  // Tapered links, all wound the same way, so overlapping parts fuse into
  // one outline when filled, stroked or clipped together.
  function link(ctx,x,y,r,a,b,q){
    const d=hypot(a-x,b-y);
    if(d<=abs(r-q)+.01){const big=r>q;ctx.moveTo((big?x:a)+max(r,q),big?y:b);ctx.arc(big?x:a,big?y:b,max(r,q),0,2*PI);return}
    const n=atan2(b-y,a-x),k=acos((r-q)/d);
    ctx.moveTo(x+cos(n+k)*r,y+sin(n+k)*r);ctx.arc(x,y,r,n+k,n-k+2*PI);
    ctx.lineTo(a+cos(n-k)*q,b+sin(n-k)*q);ctx.arc(a,b,q,n-k,n+k);ctx.closePath();
  }
  function blob(ctx,x,y,w,h,r=0){ctx.moveTo(x+cos(r)*w,y+sin(r)*w);ctx.ellipse(x,y,w,h,r,0,2*PI)}
  function wedge(ctx,x,y,a,b,d,e,sag=.12){
    if((a-x)*(e-y)-(b-y)*(d-x)<0){[x,d]=[d,x];[y,e]=[e,y]}
    const mx=(x+d)/2,my=(y+e)/2;
    ctx.moveTo(x,y);ctx.quadraticCurveTo((x+a)/2+(mx-(x+a)/2)*-sag,(y+b)/2+(my-(y+b)/2)*-sag,a,b);
    ctx.quadraticCurveTo((d+a)/2-(mx-(d+a)/2)*sag,(e+b)/2-(my-(e+b)/2)*sag,d,e);ctx.closePath();
  }
  function torso(ctx,q){
    const s=q.spine;
    for(let i=0;i<9;i+=3)link(ctx,s[i],s[i+1],s[i+2],s[i+3],s[i+4],s[i+5]);
    // Never thinner than a cat, even seen square from the front.
    blob(ctx,s[6],s[7],max(5.4,s[8]*.96),s[8]);blob(ctx,s[0],s[1],max(5.6,s[2]*.98),s[2]);
    link(ctx,s[9],s[10],s[11],q.headX,q.headY+.8,3.9);
    if(q.c.arch>.12)for(let i=0;i<9;i+=3)for(let k=0;k<4;k++){
      const u=k/4,x=ease(s[i],s[i+3],u),y=ease(s[i+1],s[i+4],u),r=ease(s[i+2],s[i+5],u);
      wedge(ctx,x-1.7,y-r+1.4,x-1.3*q.f,y-r-2.9*q.c.arch,x+1.7,y-r+1.4,0);
    }
  }
  function leg(ctx,l){
    link(ctx,l.ax,l.ay,l.r,l.kx,l.ky,l.front?2.15:l.r*.62);
    link(ctx,l.kx,l.ky,l.front?2.15:l.r*.62,l.wx,l.wy,l.front?1.55:1.5);
    link(ctx,l.wx,l.wy,l.front?1.55:1.5,l.px,l.py,1.5);
  }
  function paw(ctx,l,f){blob(ctx,l.px+.9*f,l.py,2.15,1.5)}
  function tail(ctx,q,from=0){const p=q.tail;for(let i=from*3;i<24;i+=3)link(ctx,p[i],p[i+1],p[i+2],p[i+3],p[i+4],p[i+5])}
  function ears(ctx,q,hs,inner){
    const {c,dx,dz}=q,flat=max(c.flat,c.arch*.8);
    for(const side of [-1,1]){
      const x=(-side*3.75*dz-dx*.7)*hs,w=(1.75+.95*abs(dz))*hs*(inner?.55:1);
      if(inner&&(dz<-.1||-side*dx*.4+dz<.05))continue;
      const twitch=(side>0?c.ear:0)*1.5;
      let tx=x-side*(1.15+flat*2.4)*dz*hs-flat*dx*3.4+twitch*dx-c.sleep*(1-c.peek)*side*.5*dz,ty=(-10.6+flat*4.3+twitch*.4+(c.kit?.9:0))*hs;
      if(inner){tx=ease(x,tx,.8);ty=ease(-4.6*hs,ty,.78)}
      wedge(ctx,x-w,-3.7*hs,tx,ty,x+w,-3.7*hs+(inner?-.3:0),.16);
    }
  }
  function skull(ctx,q,hs){
    const {dx,dz}=q;
    blob(ctx,-dx*.5*hs,-.5*hs,6.1*hs,5.35*hs);blob(ctx,dx*.9*hs,1.5*hs,(5.5+.5*abs(dz))*hs,3.75*hs);
    if(dz>-.4)blob(ctx,dx*4.3*hs,2.15*hs,(2.55+.4*max(0,dz))*hs,2.25*hs);
    ears(ctx,q,hs,false);
  }
  const headSize=c=>c.kit?1.24:1;
  function headFrame(ctx,q){
    const {c,f}=q,s=f<0?-1:1;
    ctx.save();ctx.translate(q.headX,q.headY);
    ctx.rotate(s*(c.tilt+c.sniff*.4*c.stand+c.groom*(c.lick?.55:.3)-c.gaze*.32-c.yawn*.25+(c.curl*(1-c.peek)+c.flop*.4)*(1-c.stand)*.35-(c.purr||0)*.12));
  }
  function silhouette(ctx,q){
    ctx.beginPath();torso(ctx,q);tail(ctx,q);
    for(const l of q.legs){leg(ctx,l);paw(ctx,l,q.f)}
    headFrame(ctx,q);skull(ctx,q,headSize(q.c));ctx.restore();
  }
  function shape(ctx,q){silhouette(ctx,q);ctx.fill()}

  // Colour: flat gouache planes under one clip, as on the painted houses.
  function markings(ctx,q){
    const {c,spine:s,f}=q,k=c.coat;
    const at=(u,off)=>{const i=min(2,floor(u*3))*3,v=u*3-i/3;return [ease(s[i],s[i+3],v),ease(s[i+1],s[i+4],v)+ease(s[i+2],s[i+5],v)*off,ease(s[i+2],s[i+5],v)]};
    ctx.lineCap='round';ctx.lineJoin='round';
    // Belly and bib, the lit back, the shadow side.
    ctx.strokeStyle=k.shade;ctx.globalAlpha*=.55;ctx.lineWidth=5.6;
    ctx.beginPath();for(let i=0;i<=6;i++){const p=at(i/7,.82);i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])}ctx.stroke();ctx.globalAlpha/=.55;
    if(k.belly!==k.lite||c.flop>.1){
      ctx.strokeStyle=k.belly;ctx.lineWidth=2.4+c.flop*(1-c.stand)*5;
      ctx.beginPath();for(let i=2;i<=6;i++){const p=at(i/7,.98-c.flop*.5);i>2?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])}ctx.stroke();
    }
    if(k.bib||k.muzzle){
      const w=k.bib?1.35:.85;
      ctx.fillStyle=k.belly;ctx.beginPath();blob(ctx,s[6]+(3.7+q.z*0)*f+0,s[7]+1.2,3.5*w,5.4*w,-.35*f);blob(ctx,s[9]+2.7*f,s[10]+2.2,2.7*w,3.6*w,-.3*f);ctx.fill();
    }
    if(k.stripes){
      ctx.strokeStyle=k.mark;
      for(let i=0;i<8;i++){
        const u=.05+i*.108,a=at(u,-1.05),b=at(min(1,u+.035),-.1),d=at(min(1,u-.01),.45);
        ctx.lineWidth=i%2?1.25:1.6;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(b[0]+1.1*f,b[1],d[0],d[1]-(i%3)*1.3);ctx.stroke();
      }
      ctx.lineWidth=1.7;ctx.beginPath();const a=at(.02,-.98);ctx.moveTo(a[0],a[1]);for(let i=1;i<7;i++){const p=at(i*.125,-.98);ctx.lineTo(p[0],p[1])}ctx.stroke();
    }
    if(k.patches){
      const j=c.spots;
      const P=[[.06,-.5,5.2,4.4],[.42+j*.05,-.75,5,3.9],[.74,-.35+j*.1,3.7,4.3]];
      P.forEach(([u,o,w,h],i)=>{const p=at(u,o);ctx.fillStyle=i===1&&k.mark2?k.mark2:k.mark;ctx.beginPath();blob(ctx,p[0],p[1],w*max(.6,abs(f)),h,.4*f+i);blob(ctx,p[0]+2.6*f,p[1]+1.6,w*.6*max(.6,abs(f)),h*.66,i);ctx.fill()});
      if(k.flecks)for(let i=0;i<11;i++){const p=at((i*.381)%1,sin(i*4.7)*.8);ctx.fillStyle=i%3?k.mark:k.mark2;ctx.beginPath();blob(ctx,p[0],p[1],1+i%3*.6,.8,i);ctx.fill()}
    }
    ctx.strokeStyle=k.lite;ctx.lineWidth=1.9;const ga=ctx.globalAlpha;ctx.globalAlpha=ga*.72;
    ctx.beginPath();for(let i=0;i<=7;i++){const p=at(i/7,-1);i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])}ctx.stroke();ctx.globalAlpha=ga;
  }
  function paintLeg(ctx,q,l,near){
    const k=q.c.coat;
    ctx.fillStyle=near?k.base:k.shade;ctx.beginPath();leg(ctx,l);paw(ctx,l,q.f);ctx.fill();
    ctx.lineCap='round';
    if(k.stripes&&near&&!q.lo){
      ctx.strokeStyle=k.mark;ctx.lineWidth=1.05;ctx.beginPath();
      for(let i=0;i<2;i++){const u=.3+i*.42,x=ease(l.kx,l.wx,u),y=ease(l.ky,l.wy,u);ctx.moveTo(x-1.6,y-.25);ctx.lineTo(x+1.7,y+.2)}
      if(!l.front)for(let i=0;i<2;i++){ctx.moveTo(l.ax-2.6+i*2.6,l.ay-1+i);ctx.lineTo(l.ax-1.6+i*2.8,l.ay+2.6+i)}
      ctx.stroke();
    }
    if(k.patches&&!l.front&&l.side>0&&near){ctx.fillStyle=k.mark;ctx.beginPath();blob(ctx,l.ax-.6,l.ay,3,3.6);ctx.fill()}
    if(k.socks||k.muzzle||k.bib){
      ctx.fillStyle=near?k.belly:k.shade;if(!near)ctx.globalAlpha*=.6;ctx.beginPath();
      if(k.socks)link(ctx,ease(l.kx,l.wx,l.front?.7:1),ease(l.ky,l.wy,l.front?.7:1),1.5,l.px,l.py,1.5);paw(ctx,l,q.f);ctx.fill();if(!near)ctx.globalAlpha/=.6;
    }
    if(near){
      ctx.strokeStyle=INK;const ga=ctx.globalAlpha;ctx.globalAlpha=ga*.75;ctx.lineWidth=.62;ctx.beginPath();
      ctx.moveTo(l.px+1.1*q.f,l.py+.9);ctx.lineTo(l.px+1.3*q.f,l.py-.1);ctx.moveTo(l.px+2.1*q.f,l.py+.8);ctx.lineTo(l.px+2.2*q.f,l.py);
      // The crease of the thigh or shoulder where it meets the flank.
      if(!q.lo){const r=l.r*.92;ctx.moveTo(l.ax+(l.front?-r:r)*q.f,l.ay-(l.front?0:r*.25));ctx.quadraticCurveTo(l.ax+(l.front?-r:r*1.05)*q.f,l.ay+r*.75,l.kx+(l.front?-1.7:2.2)*q.f,l.ky+.4)}
      ctx.stroke();ctx.globalAlpha=ga;
    }
  }
  function paintTail(ctx,q){
    const k=q.c.coat,p=q.tail;
    ctx.fillStyle=k.base;ctx.beginPath();tail(ctx,q);ctx.fill();
    if(k.stripes||k.ringed||k.patches){
      ctx.strokeStyle=k.mark;ctx.lineCap='butt';
      for(let i=2;i<8;i++){
        const x=p[i*3],y=p[i*3+1],a=atan2(p[i*3+4]-y,p[i*3+3]-x)||0,r=p[i*3+2]*.94;
        ctx.lineWidth=k.ringed||k.patches?2.9:1.25;ctx.beginPath();ctx.moveTo(x+sin(a)*r,y-cos(a)*r);ctx.lineTo(x-sin(a)*r,y+cos(a)*r);ctx.stroke();
      }
      ctx.lineCap='round';
    }
    if(k.stripes||k.bib||k.nick){ctx.fillStyle=k.bib?k.belly:k.mark;ctx.beginPath();link(ctx,p[21],p[22],p[23],p[24],p[25],p[26]);ctx.fill()}
    ctx.strokeStyle=k.lite;ctx.lineWidth=.8;const ga=ctx.globalAlpha;ctx.globalAlpha=ga*.6;ctx.beginPath();
    for(let i=0;i<9;i++){const x=p[i*3]-p[i*3+2]*.3,y=p[i*3+1]-p[i*3+2]*.55;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();ctx.globalAlpha=ga;
  }
  function face(ctx,q){
    const {c,dx,dz,f}=q,k=c.coat,hs=headSize(c),side0=dx<0?-1:1,ga=ctx.globalAlpha;
    const line=(w,col,...p)=>{ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(p[0],p[1]);if(p.length>4)ctx.quadraticCurveTo(p[2],p[3],p[4],p[5]);else ctx.lineTo(p[2],p[3]);ctx.stroke()};
    headFrame(ctx,q);ctx.lineCap='round';ctx.lineJoin='round';
    ctx.fillStyle=k.base;ctx.beginPath();skull(ctx,q,hs);ctx.fill();
    ctx.fillStyle=k.ear;ctx.beginPath();ears(ctx,q,hs,true);ctx.fill();
    // Patches and mask, inside the skull only.
    ctx.save();ctx.beginPath();skull(ctx,q,hs);ctx.clip();
    if(k.patches||k.crown){
      const near=-side0;
      ctx.fillStyle=k.mark;ctx.beginPath();blob(ctx,(near*3.4*dz+dx*.6)*hs,-4.6*hs,3.9*hs,4.3*hs,.3);ctx.fill();
      ctx.fillStyle=k.mark2||k.mark;ctx.beginPath();blob(ctx,(-near*4*dz-dx*2.2)*hs,-5.2*hs,3.3*hs,3.9*hs,-.3);ctx.fill();
    }
    if(k.stripes&&dz>-.45){
      ctx.globalAlpha=ga*.95;
      for(let i=-1;i<=1;i++)line(1.05*hs,k.mark,(i*1.7*max(.4,dz)+dx*1.9)*hs,-5.7*hs,(i*1.25*max(.4,dz)+dx*2.6)*hs,-3.1*hs);
      for(const s of [-1,1])if(-s*dx+dz*1.2>.1){const x=(-s*4.7*dz-dx*.4)*hs;line(.95*hs,k.mark,x,.1*hs,x-s*2.6*dz-dx*2.6,1.1*hs);line(.85*hs,k.mark,x,1.9*hs,x-s*2.2*dz-dx*2.3,3*hs)}
      ctx.globalAlpha=ga;
    }
    if((k.muzzle||k.bib)&&dz>-.3){
      ctx.fillStyle=k.belly;ctx.beginPath();blob(ctx,dx*4.3*hs,3*hs,3.5*hs,2.5*hs);
      if(k.bib||k.muzzle)wedge(ctx,(dx*4.4-1.5)*hs,2.4*hs,dx*4.6*hs,-3.6*hs,(dx*4.4+1.5)*hs,2.4*hs,0);ctx.fill();
    }
    ctx.globalAlpha=ga*.4;ctx.fillStyle=k.shade;ctx.beginPath();blob(ctx,-dx*3*hs,5.3*hs,6*hs,2.2*hs);ctx.fill();ctx.globalAlpha=ga;
    line(1.5*hs,k.lite,-4.4*hs,-4.6*hs,0,-7*hs,4.4*hs,-4.6*hs);
    ctx.restore();
    if(dz<-.42){ctx.restore();return}
    // Eyes. Round and black with night in the middle, a slit when he is close.
    const shut=max(1-abs(1-2*c.blink)>.5?1:0,c.sleep*(1-c.peek),c.purr>.5?1:0,c.groom*.9,c.yawn,c.sniff*.4);
    const open=clamp(1-shut,0,1)*(1-.25*c.crouch-.3*c.loaf*(1-c.stand));
    for(const s of [-1,1]){
      const vis=clamp((.78*dz-.62*s*dx+.24)*1.75,0,1);if(vis<.12)continue;
      const x=(dx*3.75-s*2.75*dz)*hs,y=-.7*hs-c.gaze*.7,w=1.42*hs*(.36+.64*vis),blind=k.scar&&s<0,slant=(.34*s*dz-.2*dx);
      if(blind||open<.22){
        const up=c.purr>.5||c.yawn>.4?-1.15:.9;
        line(.85*hs,INK,x-w,y+.2,x,y+up,x+w,y+.2);
        if(blind)line(.7,'#e3b9a4',x-1.1,y-3.4,x+.3,y,x-.3,y+2.6);
        continue;
      }
      const lid=max(.3,open),col=s>0&&c.coat.eye2?c.coat.eye2:c.eye;
      ctx.fillStyle=INK;ctx.beginPath();blob(ctx,x,y,w+.42,1.28*hs*lid+.42,-slant);ctx.fill();
      ctx.fillStyle=col;ctx.beginPath();blob(ctx,x,y,w,1.26*hs*lid,-slant);ctx.fill();
      const wide=clamp(.5+.35*c.crouch+.3*c.flat+.2*c.kit,.4,1);
      ctx.fillStyle='#05070d';ctx.beginPath();blob(ctx,x+dx*.25,y,w*(.26+.36*wide),1.16*hs*lid);ctx.fill();
      ctx.fillStyle='#fffbe8';ctx.beginPath();blob(ctx,x-.42*hs,y-.5*hs*lid,.32*hs,.3*hs);ctx.fill();
      if(c.shine>.01){ctx.globalAlpha=ga*c.shine*.42;ctx.fillStyle=col;ctx.beginPath();blob(ctx,x,y,3.4*hs,3.2*hs);ctx.fill();ctx.globalAlpha=ga}
    }
    const nx=(dx*6.25+0)*hs,ny=1.05*hs;
    ctx.fillStyle=k.nose;ctx.beginPath();wedge(ctx,nx-1.05*hs,ny-.55*hs,nx,ny+.75*hs,nx+1.05*hs,ny-.55*hs,0);ctx.fill();
    const open2=max(c.yawn,c.arch*.75*(1-c.fish));
    if(open2>.12){
      ctx.fillStyle='#4a1526';ctx.beginPath();blob(ctx,nx-dx*.7,ny+2.3*hs+open2,1.75*hs*(.5+.5*open2),2.3*open2*hs);ctx.fill();
      ctx.fillStyle='#ef7f8c';ctx.beginPath();blob(ctx,nx-dx*.7,ny+2.9*hs+open2*1.6,1.1*hs,.9*open2);ctx.fill();
      ctx.fillStyle='#fff8ea';ctx.beginPath();wedge(ctx,nx-dx*.7-1.2,ny+1.5,nx-dx*.7-.9,ny+3.2,nx-dx*.7-.4,ny+1.5,0);wedge(ctx,nx-dx*.7+.4,ny+1.5,nx-dx*.7+.9,ny+3.2,nx-dx*.7+1.2,ny+1.5,0);ctx.fill();
    }else{
      line(.6*hs,INK,nx,ny+.7*hs,nx-dx*.3,ny+1.5*hs);
      line(.6*hs,INK,nx-dx*.3,ny+1.5*hs,nx-1.2*hs-dx*.4,ny+2.5*hs,nx-2.1*hs-dx*.4,ny+1.6*hs);
      if(dz>.25)line(.6*hs,INK,nx-dx*.3,ny+1.5*hs,nx+1.1*hs,ny+2.4*hs,nx+1.8*hs,ny+1.6*hs);
      if(c.groom>.5&&sin(q.t*8.2)>.1){ctx.fillStyle='#ff8f9b';ctx.beginPath();blob(ctx,nx+dx*.3,ny+2.7*hs,.9*hs,1.4*hs);ctx.fill()}
    }
    ctx.globalAlpha=ga*.78;
    for(const s of [-1,1])if(dz>.3||-s*dx>0)for(let j=-1;j<=1;j++){
      const out=dz>.3?-s:side0*(j<0?.8:1);
      line(.42,'#f4f8ff',nx-dx*1.6-s*1.3*dz,ny+.9+j*.5,nx-dx*1.6+out*4.2,ny+.4+j*1.1,nx-dx*2.4+out*8.2,ny+1.2+j*2+c.ear*.8);
    }
    ctx.globalAlpha=ga;
    if(k.nick){ctx.fillStyle=INK;ctx.beginPath();const x=(3.75*dz-dx*.7)*hs;wedge(ctx,x-.4,-8.9*hs,x+1.2,-6.9*hs,x+2.6,-9.4*hs,0);ctx.fill()}
    if(k.tag){
      // The municipal ear tag: chipped, vaccinated, entirely ungoverned.
      const x=(-side0*3.75*dz*-1-dx*.7)*hs,on=sin(q.t*2.4)>.2;
      ctx.fillStyle=INK;ctx.beginPath();blob(ctx,x,-6.2*hs,1.75,1.75);ctx.fill();ctx.fillStyle=on?'#4bf5ff':'#1f9fb4';ctx.beginPath();blob(ctx,x,-6.2*hs,1.2,1.2);ctx.fill();
      if(on){ctx.globalAlpha=ga*.25;ctx.beginPath();blob(ctx,x,-6.2*hs,3.6,3.6);ctx.fill();ctx.globalAlpha=ga}
    }
    if(c.fish){ctx.save();ctx.translate(nx-dx*.6,ny+2.2*hs);ctx.rotate(.5*side0);ctx.scale(.8,.8);bonito(ctx,0,0,side0,q.t);ctx.restore()};
    ctx.restore();
  }
  function bonito(ctx,x,y,s,t){
    const wag=sin(t*9)*.7;
    ctx.fillStyle=INK;ctx.beginPath();blob(ctx,x,y,8.2,3.1,.12*s);wedge(ctx,x-s*6,y,x-s*11.6,y-3.6+wag,x-s*11.2,y+3.8+wag,0);ctx.fill();
    ctx.fillStyle='#8fb8d8';ctx.beginPath();blob(ctx,x,y,7.4,2.3,.12*s);wedge(ctx,x-s*6,y,x-s*10.8,y-2.7+wag,x-s*10.5,y+2.9+wag,0);ctx.fill();
    ctx.fillStyle='#2f5b86';ctx.beginPath();blob(ctx,x-s*.4,y-1,6.4,1.1,.12*s);ctx.fill();
    ctx.fillStyle='#f4fbff';ctx.beginPath();blob(ctx,x+s*.4,y+1.1,5.4,.8,.12*s);ctx.fill();
    ctx.fillStyle='#0a0c14';ctx.beginPath();blob(ctx,x+s*5.4,y-.1,.65,.65);ctx.fill();
  }

  function band(ctx,q){
    const s=q.spine,u=.42,x=ease(s[9],q.headX,u),y=ease(s[10],q.headY,u),dx=q.headX-s[9],dy=q.headY-s[10],n=max(1,hypot(dx,dy)),r=4.3,ax=-dy/n*r,ay=dx/n*r,ga=ctx.globalAlpha;
    const arc=(w,col,a)=>{ctx.globalAlpha=ga*a;ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x-ax,y-ay);ctx.quadraticCurveTo(x-dx/n*2.4,y-dy/n*2.4,x+ax,y+ay);ctx.stroke()};
    ctx.lineCap='round';arc(2.5,'#0c1222',1);arc(1.2,NEON,1);arc(.45,'#ffffff',.85);ctx.globalAlpha=ga;
  }
  function body(ctx,q,rim,warm,side){
    const {c,z}=q,ga=ctx.globalAlpha,cool=c.name==='zeytin'||c.name==='smokin'?1:.62;
    // Sky light from behind, then the nearest lantern, then one ink contour.
    if(rim){
      ctx.save();ctx.translate(-1.1,-1.35);ctx.globalAlpha=ga*cool;ctx.fillStyle=RIM;shape(ctx,q);ctx.restore();
      if(warm>.06){ctx.save();ctx.translate(side*1.45,-.55);ctx.globalAlpha=ga*min(.95,warm*1.25);ctx.fillStyle=WARM;shape(ctx,q);ctx.restore()}
    }
    ctx.fillStyle=ctx.strokeStyle=INK;ctx.lineWidth=1.25;ctx.lineJoin='round';silhouette(ctx,q);ctx.stroke();ctx.fill();
    const wrap=c.stand<.5&&c.hang<.5&&c.rise<.5;
    if(z>=-.2&&!wrap&&c.hang<.5)paintTail(ctx,q);
    const near=q.legs.length>>1;
    q.legs.forEach((l,i)=>{if(i<near)paintLeg(ctx,q,l,false)});
    if(z<-.35)face(ctx,q);
    ctx.fillStyle=c.coat.base;ctx.beginPath();torso(ctx,q);ctx.fill();
    ctx.save();ctx.beginPath();torso(ctx,q);ctx.clip();markings(ctx,q);ctx.restore();
    if(q.lo<.55)q.legs.forEach((l,i)=>{if(i>=near)paintLeg(ctx,q,l,true)});
    else{
      // Tucked in: only the haunch and the tips of two paws give it away.
      const s=q.spine,k=c.coat;ctx.strokeStyle=INK;ctx.lineWidth=.7;ctx.globalAlpha=ga*.6;ctx.beginPath();
      ctx.moveTo(s[0]+4.6*q.f,s[1]-3.4);ctx.quadraticCurveTo(s[0]+7.4*q.f,s[1]+1,s[0]+3.4*q.f,s[1]+5);ctx.stroke();ctx.globalAlpha=ga;
      if(c.flop>.5)q.legs.forEach((l,i)=>{if(i>=near)paintLeg(ctx,q,l,true)});
      else if(c.curl<.5){ctx.fillStyle=k.muzzle||k.bib?k.belly:k.base;ctx.beginPath();blob(ctx,s[6]+4.4*q.f,-1.9,2.5,1.5);blob(ctx,s[6]+1.2*q.f,-1.7,2.4,1.4);ctx.fill();ctx.stroke()}
    }
    if(z<-.2||wrap||c.hang>=.5)paintTail(ctx,q);
    if(BANDS[c.name]&&!c.kit&&q.lo<.55)band(ctx,q);
    if(z>=-.35)face(ctx,q);
  }

  // Geraniums, basil in an oil tin, hydrangea on blue tile: cover for one cat.
  // Painted once at three times size; the foliage leans as its own layer.
  const LEAF=[['#102a2c','#1c463c','#2e6446','#5f9464'],['#12302c','#225438','#417a42','#7fa863'],['#102b34','#1b4844','#2d6a58','#659c86']];
  const BLOOM=[['#5e162c','#a82e3a','#cf5f52','#e8a88c'],['#46603a','#93a878','#bcc8a0','#d8dcc4'],['#2c2c6e','#5157a8','#7c86c6','#b4bcdc']];
  const POT=[['#4d2f33','#7a4d46','#261724','#96695a'],['#3a4148','#5f6a72','#1c2230','#6b2f30'],['#33405f','#55688c','#182138','#5b86b4']];
  const pots=[];
  function potArt(i){
    if(pots[i]||typeof document==='undefined')return pots[i];
    const kind=i%3,sheet=(w,h)=>{const n=document.createElement('canvas');n.width=w*3;n.height=h*3;const x=n.getContext('2d',window.RainPaintOptions);x.scale(3,3);x.lineCap=x.lineJoin='round';return [n,x]};
    let r=(i*7919+421)>>>0;const n=()=>{r=(r*1664525+1013904223)>>>0;return r/4294967296};
    const [green,g]=sheet(112,70),[pot,x]=sheet(96,36);
    g.translate(56,64);
    const col=LEAF[kind],bloom=BLOOM[kind],leaf=(X,Y,w,h,a,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(X,Y,w,h,a,0,2*PI);g.fill()};
    // A mound of leaves, darkest behind; each layer sits a little lower and nearer.
    const dome=u=>(kind===1?25:28)*sqrt(max(0,1-u*u*.93))+3+n()*7;
    for(let layer=0;layer<4;layer++){
      const count=layer?46:54;
      for(let j=0;j<count;j++){
        const u=n()*2-1,X=u*39,top=dome(u),Y=-(layer?n():1)*top*(1-layer*.07)-1,R=(kind===1?2.7:3.5)*(1.25-layer*.13)*(.75+n()*.5),a=n()*PI;
        if(!layer){leaf(X,Y*.86,R+1.7,R+1.4,a,'#0b1c20');continue}
        leaf(X,Y,R*1.18,R*.8,a,col[layer-1]);
        if(layer===3&&n()<.6)leaf(X-.8,Y-.8,R*.6,R*.3,a,col[3]);
      }
      if(layer===1){g.strokeStyle='#5b7a48';g.lineWidth=1;for(let j=0;j<9;j++){const X=-30+j*7.5;g.beginPath();g.moveTo(X,0);g.quadraticCurveTo(X+n()*4-2,-12,X+n()*12-6,-18-n()*10);g.stroke()}}
    }
    for(let j=0;j<(kind===1?6:kind===2?4:7);j++){
      const u=(j+.5)/(kind===1?6:kind===2?4:7)*2-1,X=u*37+n()*4-2,Y=-dome(u)*(.55+n()*.55),R=kind===2?6.2:kind===0?4.2:2.2;
      leaf(X,Y,R+1.2,R+.9,0,bloom[0]);
      for(let k=0;k<(kind===1?4:15);k++){const a=k*2.4,d=R*.92*sqrt(k/15);leaf(X+cos(a)*d,Y+sin(a)*d*.86,R*.33,R*.28,a,bloom[k%5===0?3:k%2?1:2])}
    }
    const [mid,lit,dark,trim]=POT[kind];x.translate(48,30);
    const quad=(c,...p)=>{x.fillStyle=c;x.beginPath();x.moveTo(p[0],p[1]);for(let k=2;k<p.length;k+=2)x.lineTo(p[k],p[k+1]);x.closePath();x.fill()};
    quad(INK,-42.5,-25.5,42.5,-25.5,42,-18,37,1.6,-37,1.6,-42,-18);
    const w=x.createLinearGradient(-38,0,38,0);w.addColorStop(0,dark);w.addColorStop(.18,mid);w.addColorStop(.62,mid);w.addColorStop(.82,lit);w.addColorStop(1,dark);
    x.fillStyle=w;x.beginPath();x.moveTo(-38,-18);x.lineTo(38,-18);x.lineTo(35.4,.2);x.lineTo(-35.4,.2);x.closePath();x.fill();
    if(kind===2)for(let k=-3;k<=3;k++){
      x.strokeStyle=trim;x.lineWidth=1.1;x.beginPath();x.moveTo(k*10.4-5,-9);x.lineTo(k*10.4,-15);x.lineTo(k*10.4+5,-9);x.lineTo(k*10.4,-3);x.closePath();x.stroke();
      x.fillStyle='#d2483f';x.beginPath();x.ellipse(k*10.4,-9,1.7,2.6,0,0,2*PI);x.fill();
    }else if(kind===1){quad(trim,-37.6,-14,37.6,-14,37,-10,-37,-10);quad('#8a2a26',-36.4,-4.5,36.4,-4.5,36,-2.6,-36,-2.6);x.fillStyle='#8f8a72';x.beginPath();x.ellipse(0,-9.4,8.4,6.4,0,0,2*PI);x.fill();x.fillStyle='#49733a';x.beginPath();x.ellipse(-1.5,-9,3.6,2.3,.6,0,2*PI);x.ellipse(3,-10.4,2.2,1.5,-.5,0,2*PI);x.fill()}
    else{x.strokeStyle=trim;x.lineWidth=1.1;for(let k=0;k<9;k++){x.beginPath();x.moveTo(-36+k*8,-8);x.quadraticCurveTo(-32+k*8,-14.5,-28+k*8,-8);x.stroke()}x.strokeStyle=dark;x.beginPath();x.moveTo(-36,-5);x.lineTo(36,-5);x.stroke()}
    quad(dark,-36,-2.4,36,-2.4,35.4,.2,-35.4,.2);
    quad(mid,-41,-24.2,41,-24.2,40.4,-18.6,-40.4,-18.6);quad(lit,-41,-24.2,41,-24.2,40.8,-22.6,-40.8,-22.6);quad(dark,-40.6,-19.4,40.6,-19.4,40.4,-17.6,-40.4,-17.6);
    // Weather, chips and splash, then the drip line somebody wired in.
    const kit=window.RainGround?.kit;if(kit?.grit){kit.grit(x,-44,-28,88,31,i*53+7,1.5);g.setTransform(3,0,0,3,0,0);kit.grit(g,0,0,112,70,i*31+3,.8)}
    x.globalCompositeOperation='source-atop';const d=x.createLinearGradient(0,-26,0,2);d.addColorStop(0,'#0b103000');d.addColorStop(1,'#080c26b0');x.fillStyle=d;x.fillRect(-48,-30,96,36);x.globalCompositeOperation='source-over';
    x.strokeStyle='#0c1222';x.lineWidth=2.6;x.beginPath();x.moveTo(-39,-17);x.lineTo(39,-17);x.stroke();quad('#101a30',26,-14,35,-14,34,-7,26.4,-7);x.fillStyle='#ff6a5a';x.fillRect(28,-11.5,1.6,1.6);
    return pots[i]=[green,pot];
  }
  function planter(ctx,q){
    const art=potArt(q.kind),y=q.b.y+7;
    ctx.save();ctx.translate(q.x,y);ctx.scale(.66,.66);
    ctx.globalAlpha=.45;ctx.fillStyle='#03081a';ctx.beginPath();blob(ctx,2,1,44,4.5);ctx.fill();ctx.globalAlpha=1;
    if(art){
      ctx.save();ctx.translate(0,-20);ctx.transform(1,0,-q.sway*.24-.018*sin(last*1.3+q.x),1,0,0);ctx.drawImage(art[0],-56,-64,112,70);ctx.restore();
      ctx.drawImage(art[1],-48,-30,96,36);
      // Lit irrigation line: soft halo, tube, a pulse of water running through.
      const A=alive();if(A?.glow){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.34;ctx.save();ctx.scale(1,.24);A.glow(ctx,0,-29,54,NEON);ctx.restore();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1}
      const u=(last*.35+q.x*.01)%1,px=-38+76*u;ctx.lineCap='round';ctx.strokeStyle=NEON;ctx.lineWidth=1.1;ctx.globalAlpha=.85;ctx.beginPath();ctx.moveTo(-38.5,7.1-24);ctx.lineTo(38.5,7.1-24);ctx.stroke();
      ctx.globalAlpha=1;ctx.strokeStyle='#ffffff';ctx.beginPath();ctx.moveTo(px-4,-16.9);ctx.lineTo(px+4,-16.9);ctx.stroke();
      ctx.globalAlpha=1;
    }
    ctx.restore();
  }
  function nest(ctx,t){const F=alive()?.finish;if(F&&typeof document!=='undefined')F(ctx,'fur',box.x-85,box.b.y-92,q=>crib(q,t),-1,box,18);else crib(ctx,t)}
  function crib(ctx,t){
    const {b,x,kits}=box,y=b.y+1;
    ctx.save();ctx.translate(x,y);ctx.lineJoin='round';
    ctx.globalAlpha=.5;ctx.fillStyle='#03081a';ctx.beginPath();blob(ctx,3,2,47,5.5);ctx.fill();ctx.globalAlpha=1;
    const poly=(col,...p)=>{ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.closePath();ctx.fillStyle=col;ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=1.6;ctx.stroke()};
    poly('#6e4427',-36,-27,36,-27,40,-3,-40,-3);poly('#c98d50',-36,-27,-53,-37,-46,-41,-33,-29);poly('#d8a063',36,-27,50,-39,56,-34,39,-24);
    ctx.fillStyle='#a63d52';ctx.beginPath();blob(ctx,0,-14,34,7);ctx.fill();ctx.strokeStyle='#e8788a';ctx.lineWidth=1.2;for(let i=-3;i<4;i++){ctx.beginPath();ctx.moveTo(i*9-4,-18);ctx.lineTo(i*9+3,-9);ctx.stroke()}
    ctx.restore();
    for(const k of kits){
      const q=rig(k,t);ctx.save();ctx.translate(k.x+(x-box.x),y-10-k.peek*5);ctx.scale(k.size*SCALE,k.size*SCALE);body(ctx,q,0,0,1);ctx.restore();
    }
    ctx.save();ctx.translate(x,y);ctx.lineJoin='round';
    poly('#b97b42',-41,-16,41,-16,37,4,-37,4);
    ctx.fillStyle='#dba566';ctx.fillRect(-39.5,-15.2,79,3);ctx.fillStyle='#8a5730';ctx.fillRect(-37,-1.5,74,4.4);
    ctx.strokeStyle='#7a3b2c';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-10,-10);ctx.lineTo(-10,-3);ctx.moveTo(-14,-7);ctx.lineTo(-10,-11);ctx.lineTo(-6,-7);ctx.moveTo(3,-10);ctx.lineTo(3,-3);ctx.moveTo(-1,-7);ctx.lineTo(3,-11);ctx.lineTo(7,-7);ctx.stroke();
    ctx.fillStyle='#ead9b0';ctx.fillRect(18,-11,13,8);ctx.fillStyle='#c1485a';ctx.beginPath();blob(ctx,23,-7.6,1.9,1.8);blob(ctx,26,-7.6,1.9,1.8);ctx.fill();
    ctx.restore();
  }
  // Soft gold hearts, painted once.
  let glint=null;
  function heartArt(){
    if(glint||typeof document==='undefined')return glint;
    glint=document.createElement('canvas');glint.width=glint.height=72;const x=glint.getContext('2d',window.RainPaintOptions);
    const g=x.createRadialGradient(36,36,1,36,36,35);g.addColorStop(0,'#ffcf8ccc');g.addColorStop(.35,'#ff7d6055');g.addColorStop(1,'#ff705000');x.fillStyle=g;x.fillRect(0,0,72,72);
    x.translate(36,38);x.beginPath();x.moveTo(0,12);x.bezierCurveTo(-17,0,-14,-14,-6,-13);x.bezierCurveTo(-2,-13,0,-9,0,-7);x.bezierCurveTo(0,-9,2,-13,6,-13);x.bezierCurveTo(14,-14,17,0,0,12);
    x.fillStyle='#ff6b62';x.fill();x.lineWidth=1.8;x.strokeStyle='#ffe3b0';x.stroke();x.fillStyle='#fff3dc';x.beginPath();x.ellipse(-5.5,-7,2.6,1.8,-.5,0,2*PI);x.fill();
    return glint;
  }

  function drawCat(ctx,c,t,reflections,lamps){
    const b=c.b,depth=b.kind==='train'?8:b.thin?10:16,size=c.size*SCALE,y=b.y+c.row;
    const q=rig(c,reduced?0:t),near=1-min(1,c.lift/40);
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
    ctx.translate(c.x-ray*c.lift,y-.15*c.lift);
    ctx.transform(size,0,ray*size,.15*size,0,0);
    ctx.globalAlpha=.4+.34*near;ctx.fillStyle='#03081a';shape(ctx,q);ctx.restore();
    if(reflections){
      // Only the wet lip of the walk mirrors the coat; the wall below is dry.
      ctx.beginPath();ctx.rect(b.x,b.y-7,b.w,min(depth,9)+7);ctx.clip();
      ctx.translate(c.x,y+1+c.lift);ctx.transform(size,0,0,-.26*size,0,0);
      ctx.globalAlpha=.17;ctx.fillStyle=c.coat.base;shape(ctx,q);
    }
    ctx.restore();
    // Weight on wet stone: a tight dark seam right under it.
    if(c.lift<30){ctx.globalAlpha=.5*near;ctx.fillStyle='#050817';ctx.beginPath();blob(ctx,c.x,y+1,(c.curl>.5||c.loaf>.5?15:13)*size,1.7*size);ctx.fill();ctx.globalAlpha=1}
    const paint=g=>{g.save();g.translate(c.x,y-c.lift);g.scale(size,size);body(g,q,1,warm,side);g.restore()},F=alive()?.finish;
    if(F&&typeof document!=='undefined')F(ctx,'fur',c.x-85,y-c.lift-96,paint,warm>.1?side:-1,c,c.lift>0||abs(c.run)>.1||c.mode==='hop'||c.face!==c.faceWas?60:/^(sleep|loaf|sit|gaze)$/.test(c.mode)?18:30);else paint(ctx);
  }
  const seen=(x,worldX)=>abs(x-worldX-640)<780;
  function draw(ctx,s,worldX,t,reflections){
    if(!s||!s.level||!s.p)return;
    if(s.level!==street)build(s);
    const now=s.time||0,dt=now-last;last=now;
    for(let d=min(dt,1);d>1e-6;d-=1/30)advance(min(d,1/30),s);
    const tones=alive()?.tones?.(s);if(tones){NEON=tones[1];RIM=tones[1]}
    const lamps=street.streetLamps;
    if(box&&seen(box.x,worldX))nest(ctx,t);
    for(let i=0;i<cats.length;i++){
      const c=cats[i];
      if(c.away||!seen(c.x,worldX)||c.b.goneUntil)continue;
      c.over=c.mode==='pet'||c.stray&&c.purr>.5||c.mode==='rub'&&cos(c.tm*1.25+c.phase)>0;
      if(!c.over)drawCat(ctx,c,t,reflections,lamps);
    }
    for(const q of planters)if(seen(q.x,worldX)&&!q.b.goneUntil)planter(ctx,q);
    lit=reflections;
  }
  // Whoever is at the ronin's shins or under his hand comes round in front.
  let lit=true;
  function front(ctx,s,worldX,t){
    if(s.level!==street)return;
    for(const c of cats)if(c.over&&seen(c.x,worldX))drawCat(ctx,c,t,lit,street.streetLamps);
    const art=hearts.length?heartArt():null;
    if(art)for(const h of hearts){
      if(h.t<0)continue;
      const u=h.t/1.7,z=(8+7*min(1,h.t*5))*h.s*(1+.1*sin(h.t*12));
      ctx.globalAlpha=min(1,(1-u)*2.2);ctx.drawImage(art,h.x+sin(h.t*3+h.p)*7-z,h.y-46*u-z,z*2,z*2);
    }
    ctx.globalAlpha=1;
  }

  // Loud things near a cat send it a few steps off; it comes to no harm.
  function event(type,d){
    alive()?.event?.(type,d);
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
    const c=make(null,0,id%2?-1:1,role,id,()=>.5,size,NAMES[(id*3+1)%NAMES.length]);
    c.phase=id*1.72;
    c.blink=max(0,1-abs(((t*.24+id*.39)%1)-.86)*30);
    c.ear=max(0,1-abs(((t*.17+id*.52)%1)-.8)*19);
    if(pose===2&&!reduced){
      const phase=t*frequency+offset,k=floor(phase/PI),half=floor(phase/PI+.5);
      const d=(phase-PI*(k+.5))/frequency;
      const swivel=lead=>{
        const a=clamp(.5+(d+lead)/.54,0,1);
        return (k+a*a*(3-2*a))*PI;
      };
      x+=range*sin(phase);
      c.step=(2*half+1+sin(phase)*cos(half*PI))*range*GAIT/size;
      c.yaw=swivel(0);c.headYaw=swivel(.066);c.tailYaw=swivel(-.085);
      c.gait=min(1,abs(cos(phase))*6);c.tail=.68+.18*sin(t*1.7);c.front=.4;
    }else if(pose===1){
      c.sleep=.96;c.peek=max(0,sin(t*.54+id))**14;
    }
    const q=rig(c,t);
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);body(ctx,q,1,0,1);ctx.restore();
  }
  // Portrait for menus and tests: one named coat in one pose.
  function portrait(ctx,x,y,size,name,set={},t=0){
    const c=make(null,0,set.face||1,'sit',7,()=>.5,1,name);Object.assign(c,set);
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);body(ctx,rig(c,t),1,set.warm||0,1);ctx.restore();
  }
  window.RainCats={draw,front,event,passing,portrait,coats:NAMES,strays:STRAYS,clear(){cats=[];street=null;friend=null;planters=[];box=null;hearts=[];thief=null},
    get count(){return cats.length},get planters(){return planters},get box(){return box},list:()=>cats};
})();
