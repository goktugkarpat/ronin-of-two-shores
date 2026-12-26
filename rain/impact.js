// Rain District • fleeting ink cuts, ballistic spray, and hot metal filings.
// All coordinates are in world space. The effects do not advance the simulation.
(() => {
  'use strict';
  const { min,max,abs,sqrt,sin,cos } = Math;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const gravity=1470;
  const blood=['#d9122b','#ff3e33','#8c0c24','#f02033','#b50625'];
  const bronze=['#ffd26e','#ffd799','#ff9b42','#fffbe2','#ff6340'];
  const ice=['#c1f8ff','#fffbea','#86ecff','#fffbee','#68c4ff'];
  // Each construction sheds its own metal and enamel. Avoid full-scene
  // flashes; the hot filament and the broken fragment carry the colour.
  const arcSteel={flashes:ice,ink:'#13739e',glow:'#11c9ff6b'};
  const boiler={flashes:bronze,ink:'#bf4313',glow:'#ff7b368a',warm:true};
  const jade={flashes:['#7dffe6','#f9fffc','#7eecc5','#eaffbb','#26d6d0'],ink:'#006b72',glow:'#16dcbb70'};
  const sun={flashes:['#ffcf5f','#fffeed','#ffba4f','#ffffbe','#ff7b4f'],ink:'#a53526',glow:'#f377298a',warm:true};
  const silk={flashes:['#ffc7f0','#fffaf2','#f68bb6','#fff0ed','#c788ed'],ink:'#893973',glow:'#e57bcc65'};
  const alloy={heavy:arcSteel,engineer:arcSteel,hunter:arcSteel,drone:arcSteel,ferryman:boiler,
    peacock:silk,leech:jade,drowned:jade,railhunter:arcSteel,brute:boiler,mantis:jade,immortal:sun,basilisk:jade,emperor:sun,
    beetle:sun,spool:silk,riveter:arcSteel,scrapper:boiler,projector:silk,facade:arcSteel,soundhound:boiler,burrower:jade,
    halfprint:arcSteel,siege:boiler,nermin:silk,rauf:boiler,leyla:sun,kenji:arcSteel};
  const scaleChip=new Path2D('M-11 -4L-2 -8L10 -3L7 4L2 8L-4 5Z');
  const scaleLine=new Path2D('M-9 -4L-2 -7L8 -3L-2 -4Z M-6 -1L1 3L7 -1L2 6Z');
  // One directional shape at the point of contact. The core tears away
  // into a sharp crest, leaving the defender's face visible.
  const ink=new Path2D('M-48 1 L-16 -3 L-24 -8 L-7 -5 L-1 -12 L5 -6 L24 -13 L17 -6 Q48 -10 97 -4 Q55 -3 21 5 L51 7 L12 8 L-2 14 L-6 6 L-22 7 L-13 3 Z');
  const dry=new Path2D('M-33 -8 L-4 -6 L-7 -4Z M24 -11 L62 -17 L42 -11Z M16 11 L52 12 L24 14Z M61 3 L89 -2 L76 2Z M-18 5 L-35 9 L-31 6Z');
  const core=new Path2D('M-37 0 L-4 -3 L2 -8 L6 -4 L78 -5 L12 1 L6 5 L-2 3 L-9 6 L-7 3Z');
  const reflection=new Path2D('M0 0 Q.2 -.9 .52 -.45 L.43 -.23 L1 .04 L.82 .22 L.46 .11 Q.25 .54 .09 .28Z');
  const chipGlare=new Path2D('M-11 0 Q-3 -2 0 -6 Q2 -1 17 0 Q4 1 1 3 L0 6 Q-1 2 -11 0Z');
  // The contact accent follows the edge. A cut, an overhead impact and
  // a counter have distinct silhouettes even before the sparks separate.
  const nick=new Path2D('M-18 1 Q-9 -1 -3 -1 L-6 -4 L2 -2 Q11 -2 23 -5 Q12 0 5 0 L8 2 L2 1 L-1 3 L-1 1Z M14 -1 L26 -3 L16 0Z');
  const split=new Path2D('M-20 -1 L-5 -2 L-12 -5 L1 -2 Q9 -1 17 -4 L6 1 L12 4 L1 2 L-6 6 L-3 1Z M-11 1 L-15 4 L-9 3Z');
  const thread=new Path2D('M-29 1 L-5 -1 L-1 -3 L5 -1 L38 -2 L4 1 L-1 3 L-4 1Z M9 1 L19 2 L25 1Z');
  const drawCut=new Path2D('M-102 4 Q-61 -1 -25 -1 L-44 -3 L-6 -2 L6 -5 L11 -2 Q54 1 83 -4 Q60 2 23 2 L37 4 L4 3 L-6 6 L-4 3 Q-52 1 -102 4Z');
  const drawEdge=new Path2D('M-85 2 L-8 -.6 L-2 -2 L8 -.9 L71 -2 Q41 1 -4 1 L-9 2 Z M23 -3 L51 -4 L29 -3 Z');
  // Fixed pools keep rapid hits and clustered targets cheap. Compact by swapping
  // retired objects. Only overwrite an existing effect in a saturated pool.
  function pool(cap) {
    const list=Array.from({length:cap},()=>({}));
    return {
      list, count:0, cursor:0,
      take() {
        const i=this.count<cap?this.count++:this.cursor++%cap;
        const q=list[i];q.age=0;if(this===marks)q.foe=null;return q;
      },
      tick(dt) {
        for(let i=this.count-1;i>=0;i--) {
          const q=list[i];q.age+=dt;
          if(q.age>=q.life) {
            if(this===marks)q.foe=null;
            list[i]=list[--this.count];
            list[this.count]=q;
          }
        }
      },
      reset(){
        if(this===marks)for(let i=0;i<this.count;i++)list[i].foe=null;
        this.count=this.cursor=0;
      }
    };
  }
  const cuts=pool(9), spray=pool(208), scrap=pool(16), streams=pool(24);
  // Lingering marks: 0 afterimage of a cut, 1 pressure arc of a heavy blow,
  // 2 ink bloom of a finishing cut, 3 star glint of a clean deflection.
  const marks=pool(20);
  let seed=645079;
  function rand(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  // A broken controller and a torn brass cooling fin, baked once at 4x.
  function part(board) {
    const canvas=document.createElement('canvas');
    canvas.width=80;canvas.height=56;
    const g=canvas.getContext('2d',window.RainPaintOptions);
    g.scale(4,4);g.translate(10,7);
    const path=new Path2D(board
      ? 'M-8 -5 H6 L8 -3 V3 L5 2 L4 5 H-7 L-5 2 L-8 1Z'
      : 'M-8 0 L-6 -4 H4 L5 -2 L8 -1 L5 4 H-8 L-6 2Z');
    g.fillStyle=board?'#004455':'#382b22';
    g.strokeStyle='#03162b';g.lineWidth=2;
    g.stroke(path);g.fill(path);
    g.strokeStyle=board?'#5afff6':'#ffcd83';g.lineWidth=.75;
    g.stroke(path);
    if(board) {
      g.strokeStyle='#ffc453';g.lineWidth=.94;
      g.stroke(new Path2D('M-7 -1 H-4 L-2 -3 H5 M-4 4 L-1 1 V-2 M5 0 L3 2 H1 M6 -4 V-2 H3'));
      g.fillStyle='#020e20';g.fillRect(-3.4,-2.5,5.7,4.7);
      g.fillStyle='#9cf8ff';g.fillRect(-2.2,-1.4,1.6,1.6);
      g.fillRect(-7,-4,2,1.3);
      g.fillStyle='#ffba4b';for(let i=0;i<4;i++)g.fillRect(-3+i*1.8,3,1.25,2.6);
    } else {
      g.fillStyle='#a47547';g.fillRect(-6,-2.9,10,3);
      g.strokeStyle='#ffe4a4';g.lineWidth=1.1;
      for(let i=0;i<4;i++)g.stroke(new Path2D('M'+(-5+2.5*i)+' 2 l2 -4'));
    }
    return canvas;
  }
  const circuit=part(true), fin=part(false);
  // Bake each flash once. Bright focal light falls off over a narrow
  // oblique axis, never covering the whole combatant.
  function light(color){
    const surface=document.createElement('canvas');
    surface.width=192;surface.height=96;
    const c=surface.getContext('2d',window.RainPaintOptions);
    c.scale(2,1);
    const g=c.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'#fffff8');
    g.addColorStop(.09,'#fff5d7');
    g.addColorStop(.21,color+'e6');
    g.addColorStop(.48,color+'65');
    g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(0,0,96,96);
    return surface;
  }
  const hot=light('#ff4821'), coldGlow=light('#41d6ff'), brass=light('#ff982d');
  // Impact marks share the exact profile under the characters' soles.
  const grade=(b,x)=>(b.slope||b.dome)?(window.RainParkour?.grade?.(b,x)??0):0;
  const level=(b,x)=>(b.slope||b.dome)?(window.RainParkour?.deckY?.(b,x)??b.y):b.y;
  function atLip(ctx,b,x,offset=0){
    ctx.translate(x,level(b,x)+offset);
    if(b.slope||b.dome)ctx.transform(1,grade(b,x),0,1,0,0);
  }
  // Solve once, when the droplet is emitted. Work in the moving platform's
  // own frame of reference. The common flat and pitched cases are analytic.
  function crossing(b,x,y,vx,vy,limit){
    if(!b.dome){
      let rise=b.y-y;
      if(b.slope){
        const g=b.slope/b.w;
        vy-=vx*g;rise+=g*(x-b.x);
      }else if(rise<-60)return Infinity;
      const disc=vy*vy+2*gravity*rise;
      if(disc<=0)return Infinity;
      const t=(sqrt(disc)-vy)/gravity;
      return t>=0?t:Infinity;
    }
    // Only sample the portion of the arc above the dome, then refine
    // the first downward crossing. A rising drop may start below a lip.
    let start=0,end=limit;
    if(vx){
      const a=(b.x-x)/vx,d=(b.x+b.w-x)/vx;
      start=max(0,min(a,d));end=min(limit,max(a,d));
    }else if(x<b.x||x>b.x+b.w)return Infinity;
    if(end<=start)return Infinity;
    const gap=t=>y+t*(vy+.5*gravity*t)-level(b,x+vx*t);
    let from=start,delta=gap(start);
    for(let i=1;i<=8;i++){
      const to=start+(end-start)*i/8,next=gap(to);
      if(delta<=0&&next>=0){
        let hi=to;
        for(let j=0;j<11;j++){
          const mid=.5*(from+hi);
          if(gap(mid)<0)from=mid;else hi=mid;
        }
        return hi;
      }
      from=to;delta=next;
    }
    return Infinity;
  }
  function contact(q,platforms) {
    q.floor=Infinity;q.ride=q.platform=null;
    if(!platforms)return;
    // Leads can snag on a lip, while spray has to cross the deck itself.
    const reach=q.part ? 19*q.size : 0;
    for(let i=0;i<platforms.length;i++) {
      const b=platforms[i];
      if(b.goneUntil)continue;
      const dx=b.ride?b.vx||0:0,dy=b.ride?b.vy||0:0;
      const limit=min(q.floor,q.life),vx=q.vx-dx;
      if(b.x-reach>q.x+max(0,vx*limit)||b.x+b.w+reach<q.x+min(0,vx*limit))continue;
      const t=crossing(b,q.x,q.y,vx,q.vy-dy,limit);
      if(t>=limit)continue;
      const local=q.x-b.x+vx*t;
      if(local<-reach||local>b.w+reach)continue;
      q.floor=t;q.platform=b;q.local=min(b.w,max(0,local));
      q.fx=b.x+dx*t+q.local;q.fy=level(b,b.x+q.local)+dy*t;
      q.edge=vx>0?b.w-q.local:q.local;
      q.ride=b.ride?b:null;
    }
    if(q.floor<Infinity){
      if(q.part&&q.floor>0)q.vx=(q.fx-q.x)/q.floor;
      q.life=q.floor+(q.part ? (window.Nocturne?.active&&!reduced ? .62 : .34) : q.stream ? 1.28 : q.metal ? .068 : .55+rand()*.65);
    }
  }
  function debris(x,y,face,platforms,count,drop,kind,quiet) {
    for(let i=0;i<count;i++){
      const b=scrap.take();
      const dir=i===1?-face:face;
      b.part=i===1||i===3 ? fin : circuit;
      b.primary=i===0&&!quiet;
      b.coil=i===0&&(kind==='heavy'||kind==='ferryman'||kind==='brute'||kind==='drowned');
      b.lens=i===0&&(kind==='drone'||kind==='hunter'||kind==='leech'||kind==='peacock');
      b.enamel=i===0&&!b.coil&&!b.lens?alloy[kind]:null;
      b.x=x+dir*(6+i);b.y=y-5+i*6;
      b.vx=dir*((i===0?323:135)+rand()*147);b.vy=-153-rand()*163-(i===0?51:0);
      if(drop&&i===0){b.vx*=.6;b.vy=218}
      b.size=i===0 ? .97 : .52+rand()*.2;
      b.spin=(11+8*rand())*dir;
      b.life=1.12;b.phase=rand()*6.28;
      contact(b,platforms);
    }
  }
  // Directional fans. Each row is a different gesture. The long,
  // concentrated stream establishes the direction, droplets break off.
  // Entries contain velocity x, velocity y and thickness in logical pixels.
  const fan={
    rise:  [[362,-473,7],[432,-317,4],[211,-385,3],[-171,-239,2.5]],
    cross: [[581,261,8],[499,123,4],[364,-178,4],[-207,-173,3]],
    cleave:[[232,532,10],[406,359,6],[198,203,5],[495,61,4],[-269,-144,3]],
    plunge:[[84,666,10],[-102,508,6],[197,456,5],[-228,199,3],[333,182,3]],
    pass:  [[789,32,7],[673,-58,5],[541,122,4],[-367,53,3]],
    air:   [[314,486,8],[402,267,4],[83,280,5],[-236,83,2]],
    reply: [[672,-83,7],[466,-165,5],[504,51,3],[-167,-85,2]],
    hero:  [[488,-313,7],[465,-170,4],[243,-350,4],[-224,-94,3]],
    arrow: [[422,-150,4],[260,-222,2]],
    counter:[[309,-267,4],[-168,-235,2]]
  };
  function launchStreams(model,x,y,face,platforms,power,angle,limit){
    for(let i=0;i<model.length&&i<limit;i++){
      const [vx,vy,width]=model[i];
      const q=streams.take();
      const off=(rand()-.5)*19;
      q.x=x+face*cos(angle)*off;q.y=y+sin(angle)*off;
      q.vx=face*vx*(.91+rand()*.18);
      q.vy=vy-21+rand()*42;
      q.width=min(6.6,width*power*.63);q.stream=true;
      q.life=.84;q.phase=rand()*6.28;
      q.tail=i===0 ? .144 : .109;
      q.length=i===0 ? .34 : .278;
      q.split=(i===0 ? .082 : .051)+rand()*.017;
      contact(q,platforms);
    }
  }
  // Small secondary gestures: rain thrown off the wet deck, dull metal
  // knocks and a gilt glint. Never blood; that belongs to cuts on flesh.
  const water=['#d5f1fbb4','#a9d9eea0','#e8fbffc0'];
  const splash=['#e3f6ffe6','#bfe6f7d8','#f4fdff'];
  const dull=['#c98a3c','#e0a85a','#8f5a26','#ffd799'];
  const wax=['#fb462b','#b3261a','#ff7a55','#7d1414','#fffece'];
  const hemp=['#f6e7c4','#d9b98a','#fff6dc'];
  function puff(x,y,face,n,colors,speed,up,spread,platforms,life,width){
    for(let i=0;i<n;i++){
      const q=spray.take();
      q.x=x+(rand()-.5)*spread;q.y=y-1-rand()*3;
      q.metal=true;q.bright=false;q.color=colors[(rand()*colors.length)|0];
      q.width=width*(.7+rand()*.6);
      q.vx=face*(rand()<.2?-.4:1)*speed*(.35+rand()*.65);q.vy=-up*(.35+rand()*.65);
      q.trail=.03;q.life=life*(.7+rand()*.5);
      contact(q,platforms);
    }
  }
  function ring(x,y,power,reach,edge,life){
    const m=marks.take();m.kind=4;
    m.x=x;m.y=y;m.face=1;m.power=power;m.reach=reach;m.edge=edge;m.life=life;
  }
  // A stopped blade makes a square bite on the plate. A returned blade
  // makes two escaping hooks. Each shape leaves the owner's head clear.
  const notch=new Path2D('M-14 -39 Q-5 -26 0 -12 L2 -25 L7 -11 L5 7 L-2 25 L-4 14 L-13 38 L-8 12 L-11 15 L-6 -3 Z M-26 -24 L-8 -8 L-14 -10 Z M12 -13 L16 -20 L11 -1Z');
  const notchLight=new Path2D('M-9 -28 L0 -7 L3 -18 L2 5 L-4 15 L-2 3 L-8 6 L-3 -2 Z M-6 19 L-9 27 L-6 12Z');
  const answer=new Path2D('M7 1 Q18 -4 26 -20 L25 -11 Q42 -35 65 -39 Q53 -35 41 -20 L56 -26 Q40 -11 20 -6 L24 -10 Q17 -3 7 1Z M24 -25 L29 -39 L30 -31 Z M44 -8 L69 -14 L53 -7Z');
  const answerLight=new Path2D('M9 0 Q18 -4 29 -16 L27 -11 L52 -32 Q30 -9 9 0 Z M40 -18 L49 -20 L32 -13Z');
  const snap=new Path2D('M-22 13 L-16 3 L-23 6 L-17 -12 L-4 -16 L-13 -8 L-11 -1 Z M14 -18 L27 -6 L20 0 L24 12 L15 7 L19 -4 Z M27 -11 L47 -21 L31 -8Z M-18 -17 L-32 -24 L-23 -13Z');
  const fracture=new Path2D('M-33 6 L-17 -3 L-20 4 L-8 -4 L-5 3 L16 -9 L10 0 L38 -4 L8 5 L10 0 L-7 9 L-8 3 L-24 10 L-22 5Z');
  function answerMark(ctx,m,opacity) {
    const u=m.age/m.life,v=1-u,out=1-v*v*v;
    ctx.scale(m.face*m.power,m.power);
    ctx.globalAlpha=opacity*(1-u*u)*min(1,v*3)*(window.Nocturne?.active?.82:1);
    if(m.kind===5){
      ctx.translate(-3*sin(6*u),0);
      ctx.scale(.58+v*.46,.6+.55*out);
      ctx.lineWidth=2;ctx.strokeStyle='#351624';ctx.stroke(notch);
      ctx.fillStyle='#f7a139';ctx.fill(notch);ctx.fillStyle='#ffefbc';ctx.fill(notchLight);
    }else if(m.kind===6){
      ctx.rotate(.12-.18*out);ctx.scale(.46+out*.62,.6+out*.7);
      ctx.translate(16*out,0);
      for(let side=0;side<2;side++){
        ctx.lineWidth=1.35;ctx.strokeStyle='#092938';ctx.stroke(answer);
        ctx.fillStyle=side?'#ffc665':'#65f5ff';ctx.fill(answer);
        ctx.fillStyle='#fffeed';ctx.fill(answerLight);
        ctx.scale(-.83,-.88);
      }
    }else{
      ctx.rotate(m.angle);ctx.scale(.58+.78*out,.58+.78*out);
      ctx.fillStyle=m.edge;ctx.strokeStyle=m.color;ctx.lineWidth=2.2;
      ctx.stroke(snap);ctx.fill(snap);
      ctx.scale(1.34+out*.25,v*.75+.29);
      ctx.fillStyle='#fffbea';ctx.fill(fracture);
    }
  }
  function accent(kind,x,y,face,power,life,edge,color,angle=0){
    const m=marks.take();
    m.kind=kind;m.x=x;m.y=y;m.face=face;m.power=power;m.life=life;
    m.edge=edge;m.color=color;m.angle=angle;
  }
  // The plating that breaks loose during a stance change borrows a
  // shape from each opponent. No extra particles, no floor danger circle.
  // A feather, a timing pin, a sliver of jade all leave the playing lane.
  function relief(body,inlay,edge,fill,bend){
    return {body:new Path2D(body),inlay:new Path2D(inlay),edge,fill,bend};
  }
  const reliefs={
    collector:relief('M-10 0L-5 -5L-1 -3L7 -4L7 -8L13 -7L12 5L5 6L5 3L-4 3Z','M-8 0L-4 -3L0 -1L10 -3L11 1L-3 1Z M9 -6L12 -6L11 -4Z','#ffd78e','#76294c',1.6),
    ferryman:relief('M-15 -3Q-2 -7 9 -5L14 -2L10 4L-7 5Z','M-10 -2L10 -4L-4 0Z M-4 4L-2 1L12 -1L9 1Z','#ffae68','#235268',2.1),
    janissary:relief('M-10 -7L9 -4L13 2L5 6L-12 2Z','M-9 -6L9 -3L10 -1L-5 -3Z M-9 1L4 1L11 0L5 4Z','#ffde9c','#97393c',2.7),
    cranequeen:relief('M-20 5Q-9 -5 -3 -5L-6 -1L0 -5L17 -4L7 -1L12 0L3 3L-5 2L-13 5Z','M-17 4L-8 0L9 -3L-6 1Z M0 3L13 -2L7 1Z','#ffe2bd','#c53e68',.83),
    basilisk:relief('M-13 -2L-9 -8L7 -5L13 2L0 7Z','M-10 -1L-7 -5L7 -4L-3 -2L0 4Z M2 4L9 -1L11 2Z','#79fff0','#136573',1.84),
    emperor:relief('M-18 2L-5 -6L-6 -2L7 -7L5 -1L15 0L6 7L-3 4Z','M-13 1L-4 -4L-5 0L5 -5L-2 2Z M2 2L12 1L7 4Z','#ffdb73','#a12143',1.28)
  };
  function shedding(ctx,m,opacity){
    const u=m.age/m.life,v=1-u,travel=1-v*v*v;
    const c=m.crest;
    ctx.scale(m.face,1);
    for(let i=0;i<m.count;i++){
      const odd=i&1, a=i*.26+.14, dir=odd?-1:1;
      const r=(i===1||i===2?1.07:.74);
      const dx=dir*(20+travel*(64+19*i)), dy=-(12+28*i)*travel+v*14+u*u*37;
      ctx.save();
      ctx.translate(dx,dy);
      ctx.rotate(dir*(u*c.bend+a));ctx.scale(r,r*(.45+.55*abs(cos(7*u+a))));
      ctx.globalAlpha=opacity*v*min(1,m.age*42);
      ctx.strokeStyle='#170e25';ctx.lineWidth=2.8;ctx.stroke(c.body);
      ctx.fillStyle=c.fill;ctx.fill(c.body);
      ctx.lineWidth=1;ctx.strokeStyle=c.edge;ctx.stroke(c.body);
      ctx.fillStyle=c.edge;ctx.fill(c.inlay);
      ctx.restore();
    }
  }
  function extra(type,d,s){
    if(d&&(type==='phase'||type==='victory')&&reliefs[d.kind]&&!reduced){
      // Switch at the origin of the step. The moving silhouette and the
      // optional challenge target remain clean as the armour comes apart.
      const m=marks.take();
      m.kind=8;m.crest=reliefs[d.kind];
      m.x=d.x;m.y=d.y-(d.height||s?.boss?.stats.height||160)*.58;
      m.face=d.face<0?-1:1;m.life=type==='victory'?.85:.51;
      m.count=type==='victory'?5:d.phase===3?4:3;
      return;
    }
    if(!d||!(d.x===d.x))return;
    const platforms=s?.surfaces||s?.level?.platforms;
    const face=d.face<0?-1:1;
    if(type==='land'){
      const hard=d.plunge||d.velocity>700;
      if(!hard)return;
      const n=reduced?3:d.plunge?13:7,v=d.plunge?1.3:1;
      puff(d.x,d.y,1,n,water,250*v,300*v,16,platforms,.5,1.1);
      puff(d.x,d.y,-1,n,water,250*v,300*v,16,platforms,.5,1.1);
      if(!reduced)ring(d.x,d.y,d.plunge?1.5:1,3.4,'#cfefff',d.plunge?.3:.22);
    }else if(type==='dash'){
      if(!d.air&&!reduced)puff(d.x-face*8,d.y,-face,7,splash,300,170,12,platforms,.4,1.2);
    }else if(type==='step'){
      if(!reduced&&d.speed>150)puff(d.x,d.y,-face,2,water,80,120,6,platforms,.26,.8);
    }else if(type==='guard'&&d.kind){
      // A broken defence has an exact contact in the hit that follows.
      // Avoid a second impact at the defender's feet.
      if(d.puncture||d.broken)return;
      const x=d.x+(d.rite?0:face*24),y=d.y-(d.rite?0:(d.height||120)*.59);
      puff(x,y,face,reduced?2:6,d.rite?ice:dull,190,150,10,platforms,.32,1.5);
      if(!reduced){
        if(d.rite)accent(7,x,y,face,.8,.24,'#8ffaff','#215771',-.37);
        else accent(5,x,y,face,1,.17);
      }
    }else if(type==='slam'){
      const n=reduced?3:10;
      puff(d.x,d.y,1,n,water,360,330,20,platforms,.55,1.2);
      puff(d.x,d.y,-1,n,water,360,330,20,platforms,.55,1.2);
      if(!reduced)ring(d.x,d.y,1.7,3.6,'#eafcff',.3);
    }else if(type==='coin'||type==='relic'){
      if(reduced)return;
      const m=marks.take();m.kind=3;
      m.x=d.x;m.y=d.y;m.face=1;m.power=type==='relic'?.62:.4;m.color='#fffbe2';m.edge='#ffd26e';m.life=.24;
      const count=type==='coin'&&spray.count>42?1:3;
      puff(d.x,d.y,1,count,bronze,70,170,10,null,.3,.8);
      puff(d.x,d.y,-1,count,bronze,70,170,10,null,.3,.8);
    }else if(type==='splashdown'){
      for(const dir of [-1,1])puff(d.x,d.y,dir,reduced?3:10,splash,188,308,25,null,.37,1.7);
      ring(d.x,d.y,1.12,2.5,'#cdfff6',.44);
    }else if(type==='cargo'){
      if(!d.count)return;
      puff(d.x,d.y,1,reduced?2:7,splash,210,300,26,platforms,.5,1.35);
      puff(d.x,d.y,-1,reduced?2:7,splash,210,300,26,platforms,.5,1.35);
    }else if(type==='bow'){
      // Rain shaken off the string at release.
      if(!reduced)puff(d.x,d.y,face,3,water,230,70,6,platforms,.2,.7);
    }else if(type==='rope'||type==='bridge'){
      // A cut knot: a few pale hemp fibres drift down. No sparks, no blood.
      if(!reduced)puff(d.x,d.y,face,6,hemp,90,130,10,null,.6,2.3);
    }
  }
  let sinceParry=9;
  function trigger(type,d,s) {
    window.RainFeel?.trigger(type,d,s);
    const clash=type==='parry';
    if(type!=='hit'&&type!=='hurt'&&!clash){extra(type,d,s);return}
    const player=type==='hurt', parry=clash||d.source==='parry', bow=d.source==='bow';
    const blade=d.source==='blade', reply=blade&&d.riposte;
    const passing=blade&&d.passCut,plunge=blade&&d.plunge;
    const high=blade&&d.air&&(d.high??s?.p?.aerialHigh??(s?.p?.contactHeight>115));
    const air=blade&&d.air&&!high&&!reply;
    const heavy=blade&&!reply&&!high&&d.combo===3;
    const rising=blade&&!air&&!reply&&!passing&&(high||d.combo===1);
    // Hits already know the victim's material. Matching a short list of
    // original actor names here made the later automata bleed like humans.
    const machine=!player&&!clash&&(d.material==='machine'||(!d.material&&!!alloy[d.kind]));
    const metal=machine?alloy[d.kind]||arcSteel:null;
    const cold=parry||machine&&!metal.warm;
    const face=d.face<0?-1:1;
    // An arrow on plate glances: filings and a small ring, never blood.
    const glance=bow&&!machine&&d.material==='armor';
    // The cut that answers a deflection stays lean: one stroke, few filings.
    if(clash)sinceParry=0;
    const lean=reply||blade&&sinceParry<1.1;
    // In a crowd every new blow throws less, so silhouettes stay readable.
    // One stroke can connect with several bodies. Reserve the long spark
    // trails and electrical arc for its leading contact. A glancing contact
    // still gets a small burst at its own joint with its own material.
    // Bloom paints a ribbon and petals over the same stroke. Keep the
    // inlay but thin the extra scratches from the secondary parry hit.
    const bloom=parry&&!clash&&!!s?.bloom?.strike;
    let group=bloom?1:0;
    if(!player&&!clash)for(let i=0;i<cuts.count;i++){
      const before=cuts.list[i];
      if(before.age<.082&&!before.clash&&abs(before.x-d.x)<480)group++;
    }
    const load=min(group>2?.26:group>1?.38:group?.56:1,spray.count>104?.42:spray.count>60?.68:1);
    const crowded=marks.count>7||load<1;
    // The short low draw lifts, the second travels diagonally down, and the
    // overhead finisher drives the spray towards the wet deck.
    let angle=(player ? -.41 : bow ? -.09 : clash ? -1.16 : parry ? -.68 : reply ? -.05 : passing ? -.067 : plunge ? 1.406 : air ? 1.05 : d.crossCut?(rising?-1.19:.84):rising ? -.88 : heavy ? 1.226 : .59)+rand()*.12-.06;
    const aimed=!player&&!clash&&!parry&&Number.isFinite(d.angle);
    if(aimed)angle=face>0?d.angle:Math.PI-d.angle;
    const power=(group>1?.7:group?.83:1)*(reduced ? .73 : 1)*(player ? 1.07 : bow ? .72 : reply ? 1.13 : heavy ? 1.2 : parry ? 1.06 : rising ? .9 : 1)*(d.lethal?1.12:1);
    // Arrow contacts already carry their local entry point from the sim.
    // An extra silhouette offset would start the impact in empty air.
    let x=d.x-face*(clash||bow?0:player?6:machine?10:7), y=d.y;
    // Sample the same curved edge used by the attack pose. Resolve it only
    // once at contact, so the cut stays in world space as the victim recoils.
    if(blade&&s?.p&&s.enemies){
      const p=s.p, edge=window.Ronin?.contact?.(p);
      for(const e of s.enemies){
        if(e.kind!==d.kind||e.x!==d.x)continue;
        const top=e.y-e.stats.height+9,bottom=e.y-10;
        if(edge){
          const a=cos(edge.angle),b=sin(edge.angle);
          const length=86*edge.projection;
          const along=(x-p.x)*face-edge.x-9*a;
          // The last eight pixels curve up toward the tip. Refine the hit
          // along the local horizontal axis while it is nearly parallel to
          // the screen, then constrain the result to the enemy silhouette.
          let u=max(0,min(1,along/max(1,a*length)));
          if(a>.18) u=max(0,min(1,(along-8*b*u*u)/(a*length)));
          // A steep rising cut can meet a drone at its far edge. Slide the
          // contact along the blade to that height before clamping in X.
          const sample=p.y+edge.y+(9+length*u)*b-8*u*u*a;
          const slope=length*b-16*a*u;
          if((sample<top||sample>bottom)&&abs(slope)>8)
            u=max(0,min(1,u+(max(top,min(bottom,sample))-sample)/slope));
          const shaft=9+length*u, bend=8*u*u;
          const reach=p.x+face*(edge.x+shaft*a+bend*b);
          const span=e.stats.r*.81;
          x=max(e.x-span,min(e.x+span,reach));
          y=p.y+edge.y+shaft*b-bend*a;
        }
        y=max(top,min(bottom,y));
        break;
      }
    }
    if(window.Nocturne?.active&&!reduced&&type==='hit'&&s?.enemies){
      for(const e of s.enemies)if(e.kind===d.kind&&e.x+(bow&&e.pin?e.pin.x:0)===d.x){
        regions.set(e,{at:e.hitAt,height:max(0,min(1,(e.y-y)/e.stats.height))});
        break;
      }
    }
    const c=cuts.take();
    c.x=x;c.y=y;c.face=face;c.angle=angle;c.power=power;
    window.RainFeel?.strike({x,y,face,angle,power,group,heavy,plunge,player,clash,machine,d,s});
    c.quiet=!!group;c.clash=clash;c.soft=parry&&!clash;c.machine=machine;c.heavy=heavy;c.passing=passing||reply;c.plunge=plunge;
    c.accent=clash||player?chipGlare:passing||reply||bow?thread:air||heavy?split:nick;
    c.life=c.stroke=player ? .204 : bow ? .148 : heavy||clash ? .23 : passing ? .141 : rising ? .162 : .192;
    c.edge=cold?'#7beeff':machine?'#ffb64e':player?'#ff305d':'#ff4025';
    c.ink=cold?'#13739e':machine?'#bf4313':player?'#711436':'#8b1024';
    if(glance){c.edge='#ffb64e';c.ink='#8f5a26'}
    c.shine=cold?'#e7ffff':'#fffbd8';
    c.glow=cold?coldGlow:machine?brass:hot;
    const armor=machine||parry||glance ? 1 : bow ? 0 : d.material==='armor' ? .47 : player ? .18 : .06;
    c.plate=!reduced&&blade&&!clash&&d.material==='armor';
    c.deck=Infinity;c.surface=null;c.scrape=Infinity;
    const platforms=s?.surfaces||s?.level?.platforms;
    if(platforms)for(const b of platforms){
      if(b.goneUntil||x<b.x||x>b.x+b.w)continue;
      const floor=level(b,x);
      if(y<=floor&&floor<c.deck){c.deck=floor;c.surface=b}
    }
    if(machine&&!parry){
      c.edge=metal.flashes[0];c.ink=metal.ink;c.shine=metal.flashes[1];
    }
    const sparks=machine&&!parry?metal.flashes:cold?ice:bronze;
    const glint=machine?metal.glow:cold?'#11c9ff6b':'#ff7b368a';
    const weighty=heavy||plunge||reply;
    if(!parry&&!glance&&group<2&&!(crowded&&!weighty&&!d.lethal)){
      const m=marks.take();m.kind=0;
      m.x=x;m.y=y;m.face=face;m.angle=angle;m.power=power*(lean?.9:weighty?1.22:bow?.62:1);
      m.color=c.ink;m.edge=c.edge;m.reach=passing?1.45:1;
      m.delay=c.stroke*.5;m.life=m.delay+(lean?.26:weighty?.52:.34);
    }
    if(glance&&!reduced)ring(x,y,.5,1,'#ffd26e',.14);
    // The counter is one clean line; the hero's own ribbon carries the arc.
    if(weighty&&!group&&!lean&&!reduced&&marks.count<12){
      const m=marks.take();m.kind=1;
      m.x=x;m.y=y;m.face=face;m.angle=angle;m.power=power;
      m.color=c.ink;m.edge=c.edge;m.reach=reply?.8:1;m.phase=rand()*6.28;m.life=.3;
    }
    if(!reduced&&!player&&!clash&&!bloom){
      if(d.restart)accent(7,x,y,face,1.04,.41,'#ffb752','#9d3f28',.1);
      else if(d.lethal&&machine)accent(7,x,y,face,d.boss?1.44:1.12,.31,c.edge,c.ink,angle*.65);
      else if(d.precise||d.broken)accent(7,x,y,face,d.precise?.73:.94,.258,'#ffe680','#84372d',angle);
    }
    if(d.lethal&&!machine&&!player&&!parry&&!glance){
      const m=marks.take();m.kind=2;
      m.x=x;m.y=y;m.face=face;m.power=power*(weighty?1.18:1);
      m.color=c.ink;m.edge=c.edge;m.life=.46;
      m.foe=null;m.drop=13;
      if(s?.enemies)for(const e of s.enemies)if(e.kind===d.kind&&e.x+(bow&&e.pin?e.pin.x:0)===d.x){
        m.foe=e;m.ox=x-e.x;m.oy=y-e.y;m.drop=e.kind==='drone'?13:max(13,min(84,e.y-y-6));break;
      }
      const lobes=m.lobes||(m.lobes=new Float32Array(24));
      for(let i=0;i<8;i++){
        const a=i*.785+rand()*.6;
        lobes[i*3]=a;lobes[i*3+1]=i?7+rand()*19:0;lobes[i*3+2]=i?6+rand()*8:15;
      }
    }
    if(clash&&!reduced){
      const m=marks.take();m.kind=3;
      m.x=x;m.y=y;m.face=face;m.power=power;m.color=c.shine;m.edge=c.edge;m.life=.19;
      accent(6,x,y,face,.85,.202);
    }
    const model=player?fan.hero:bow?fan.arrow:parry?fan.counter:reply?fan.reply:passing?fan.pass:plunge?fan.plunge:air?fan.air:heavy?fan.cleave:rising?fan.rise:fan.cross;
    // Follow the front of the cut all the way to the roof. Only show a
    // ground response if the projected streak actually meets a solid deck.
    if(heavy&&group<2&&!reduced&&c.deck-y<149){
      const [vx,vy]=model[0];
      const b=c.surface,dx=face*vx-(b.ride?b.vx||0:0);
      const flight=crossing(b,x,y,dx,vy-(b.ride?b.vy||0:0),1);
      const offset=x-b.x+dx*flight;
      if(flight<1&&offset>=0&&offset<=b.w){
        c.offset=offset;c.scrape=flight;c.life=max(c.life,flight+.178);
      }
    }
    if(machine)debris(x,y,face,platforms,reduced||group?1:heavy||d.lethal?2:1,air||heavy,d.kind,!!group);
    else if(!parry&&!glance&&!reduced)launchStreams(model,x,y,face,platforms,power,angle,lean||streams.count>12?2:load<1?3:9);
    const n=Math.ceil((reduced?(parry?4:8):clash?10:parry?5:player?18:lean?9:heavy?26:bow?(machine?10:glance?8:7):passing?19:rising&&!machine?16:machine?28:24)*load);
    const dx=cos(angle)*face,dy=sin(angle);
    for(let i=0;i<n;i++){
      const q=spray.take(), metal=machine||clash||i===0&&!bow||rand()<armor;
      const origin=(rand()-.5)*32*power;
      q.x=x+dx*origin;q.y=y+dy*origin;
      q.metal=metal;
      const tone=(rand()*5)|0;
      const fine=rand()<.45;
      q.color=(metal?sparks:blood)[tone];
      q.bright=metal&&!fine&&(!group||i<4);
      q.width=(fine ? .66+rand()*.86 : 1.24+rand()*1.31)*(metal ? .84 : 1.24);
      // A forward fan of tapering strokes with a little backscatter.
      if(parry){
        // One clean clash: short filings thrown up and down the deflecting
        // edge, clear of both faces.
        const a=-1.571+(rand()-.5)*.7, speed=(190+rand()*250)*power*(i%3===2?-.7:1);
        q.vx=face*cos(a)*speed;q.vy=sin(a)*speed-30;
        q.glow='#11c9ff6b';
      }else if(metal){
        const dir=(rand()<(clash ? .48 : lean ? .1 : .27)?-1:1)*face;
        const a=(rand()-.57)*(clash?3.36:passing||lean?.94:rising?1.7:2.6)+angle*(blade ? .73 : .36);
        const speed=(361+rand()*529)*power;
        q.vx=dir*cos(a)*speed;q.vy=sin(a)*speed-46;
        q.glow=glint;
      }else{
        const lane=model[i%model.length];
        q.vx=face*(lane[0]*(.52+.67*rand())+rand()*168-77);
        q.vy=lane[1]*(.43+.65*rand())+rand()*237-121;
      }
      q.trail=parry ? .02 : metal ? .044 : .009+rand()*.015;
      q.life=parry ? .12+rand()*.1 : metal ? .22+rand()*.18 : .96;
      contact(q,platforms);
    }
    if(reduced)return;
    // Rain standing on cloth and steel is thrown clear by the blow. After a
    // deflection a few hot filings hang for a moment, then drop.
    const drops=group>1?0:load<1?2:parry?2:bow?3:lean?4:weighty?10:6, filings=clash?3:0;
    for(let i=0;i<drops+filings;i++){
      const q=spray.take(), filing=i>=drops;
      q.x=x+(rand()-.5)*(filing?10:34);q.y=y+(rand()-.5)*(filing?10:40);
      q.metal=true;q.bright=false;
      if(filing){
        q.color=sparks[(rand()*5)|0];
        q.width=.7+rand()*.6;
        q.vx=(rand()-.5)*130;q.vy=-90-rand()*250;
        q.trail=.028;q.life=.46+rand()*.3;
      }else{
        q.color=i&1?'#d5f1fbb4':'#a9d9eea0';
        q.width=.6+rand()*.55;
        q.vx=face*(rand()<.28?-.5:1)*(110+rand()*390)*power;q.vy=-130-rand()*310;
        q.trail=.03;q.life=.42+rand()*.3;
      }
      contact(q,platforms);
    }
  }
  function advance(dt){
    if(dt<=0)return;
    window.RainFeel?.advance(dt);
    sinceParry+=dt;
    cuts.tick(dt);spray.tick(dt);scrap.tick(dt);streams.tick(dt);wakes.tick(dt);marks.tick(dt);
  }
  function brush(ctx,c,opacity) {
    const t=c.age/c.stroke;
    if(t>=1)return;
    const light=(1-t)*(1-t), span=.32+.98*(1-(1-t)**4);
    ctx.save();
    if(c.deck-c.y<170*c.power){
      ctx.beginPath();ctx.rect(c.x-255,c.deck-420,510,420);ctx.clip();
    }
    ctx.translate(c.x,c.y);ctx.scale(c.face*c.power,c.power);
    ctx.rotate(c.angle);
    ctx.globalAlpha=opacity*min(1,light*1.55);
    if(!window.Nocturne?.active&&!reduced&&!c.quiet)ctx.drawImage(c.glow,-89,-32,178,64);
    // The contact light peaks immediately. The trailing shards separate as
    // the blade passes. A counter has one narrow, upright deflection.
    ctx.save();
    ctx.scale((c.clash ? .36 : c.soft ? .42 : 1)*span,.10+light*(c.heavy?1.14:.89));
    ctx.translate(t*42,0);
    ctx.globalAlpha=opacity*(1-t)*.84;
    ctx.fillStyle=c.ink;ctx.fill(c.passing?drawCut:ink);
    if(c.plate){
      ctx.save();ctx.rotate(-.72);ctx.scale(.47,.68);
      ctx.fillStyle='#f29440';ctx.fill(split);
      ctx.scale(.85,.52);ctx.fillStyle='#ffefba';ctx.fill(split);ctx.restore();
    }
    ctx.fillStyle=c.edge;ctx.fill(c.passing?drawEdge:dry);
    ctx.scale(.92,.68);
    ctx.fill(c.passing?drawCut:ink);ctx.fillStyle=c.shine;ctx.fill(c.passing?drawEdge:core);
    ctx.restore();
    if(t<.48){
      ctx.globalAlpha=opacity*(1-t/.48)**2*(window.Nocturne?.active?.4:1);
      if(c.clash)ctx.rotate(-.46);
      ctx.scale(.53+light*.72,.56+.88*light);
      ctx.fillStyle=c.shine;ctx.fill(c.accent);
    }
    ctx.restore();
  }
  function mark(ctx,m,opacity) {
    const dim=window.Nocturne?.active?.6:1;
    const foe=m.kind===2?m.foe:null;
    ctx.save();ctx.translate(foe?foe.x+m.ox:m.x,foe?foe.y+m.oy:m.y);
    if(m.kind===8)shedding(ctx,m,opacity);
    else if(m.kind>=5)answerMark(ctx,m,opacity);
    else if(m.kind===0){
      // The stroke stays on the air for a moment and dries from both ends.
      const u=(m.age-m.delay)/(m.life-m.delay);
      if(u>=0){
        const v=1-u,th=4.2*v+.5,a=-52+30*u,b=(108-34*u)*m.reach;
        ctx.scale(m.face*m.power,m.power);ctx.rotate(m.angle);
        ctx.beginPath();ctx.moveTo(a,1.5);
        ctx.quadraticCurveTo(24,-7-th,b,-3.5);
        ctx.quadraticCurveTo(28,-7+th*.7,a,1.5);
        ctx.globalAlpha=opacity*.4*v*v*dim;ctx.fillStyle=m.color;ctx.fill();
        ctx.beginPath();ctx.moveTo(a+16,-1.2);ctx.quadraticCurveTo(26,-7.4-th*.5,b-10,-4);
        ctx.globalAlpha=opacity*.42*v*v*v*dim;ctx.strokeStyle=m.edge;ctx.lineWidth=.9;ctx.stroke();
      }
    }else if(m.kind===1){
      // A broken brush arc pushed ahead of the heavy edge.
      const u=m.age/m.life,v=1-u,e=1-v*v*v,r=(16+58*e)*m.reach;
      ctx.scale(m.face*m.power,m.power);ctx.rotate(m.angle);
      ctx.translate(26*e,0);ctx.scale(.46,1);
      ctx.globalAlpha=opacity*.62*v*dim;ctx.strokeStyle=m.color;ctx.lineWidth=5.5*v+.6;
      ctx.beginPath();ctx.arc(0,0,r,-1.25+m.phase*.03,1.05);
      ctx.moveTo(-r*.94,r*.34);ctx.arc(0,0,r,2.8,3.6);ctx.stroke();
      ctx.globalAlpha=opacity*.7*v*v*dim;ctx.strokeStyle=m.edge;ctx.lineWidth=1.3;
      ctx.beginPath();ctx.arc(0,0,r+3,-.85,.7);ctx.stroke();
    }else if(m.kind===2){
      // The finishing cut blooms like ink on wet paper, runs, and dries.
      const u=m.age/m.life,v=1-u,g0=1-min(1,m.age/.17),grow=1-g0*g0*g0;
      const lobes=m.lobes,sag=m.drop*u*u/m.power;
      ctx.translate(m.face*(m.drop>13?26:0)*u,0);ctx.scale(m.power,m.power);
      ctx.beginPath();
      for(let i=0;i<24;i+=3){
        const cx=cos(lobes[i])*lobes[i+1]*grow,cy=sin(lobes[i])*lobes[i+1]*grow*.78+sag;
        const r=lobes[i+2]*(.3+.7*grow)*(1-.3*u);
        ctx.moveTo(cx+r,cy);ctx.arc(cx,cy,r,0,6.284);
      }
      ctx.globalAlpha=opacity*.4*v*v*dim;ctx.fillStyle=m.color;ctx.fill();
      for(let i=3;i<12;i+=3){
        const dx=cos(lobes[i])*lobes[i+1]*.8,len=min(m.drop>13?16:44,(70+lobes[i+2]*5)*u);
        ctx.fillRect(dx-.8,sag,1.6,len);
        ctx.fillRect(dx-1.4,sag+len-2,2.8,3);
      }
      if(u<.4){
        ctx.globalAlpha=opacity*.42*(1-u/.4)**2*dim;ctx.fillStyle=m.edge;
        ctx.beginPath();ctx.ellipse(0,sag*.5,11*grow,8*grow,0,0,6.284);ctx.fill();
      }
    }else if(m.kind===4){
      // A brief thin ring: a clash, a knock on bronze, or a flattened splash.
      const u=m.age/m.life,v=1-u,r=(8+30*(1-v*v))*m.power;
      ctx.globalAlpha=opacity*.85*v*dim;ctx.strokeStyle=m.edge;ctx.lineWidth=1.7*v+.4;
      ctx.beginPath();ctx.ellipse(0,0,r*m.reach,m.reach>1.5?r*.22:r,0,0,6.284);ctx.stroke();
    }else{
      // One sharp four-point glint, local to the two edges.
      const u=m.age/m.life,v=1-u,R=(34+30*u)*m.power,w=2.4*v+.3,h=R*.52;
      ctx.rotate(-.38*m.face);
      ctx.beginPath();
      ctx.moveTo(R,0);ctx.lineTo(w,w);ctx.lineTo(0,h);ctx.lineTo(-w,w);
      ctx.lineTo(-R,0);ctx.lineTo(-w,-w);ctx.lineTo(0,-h);ctx.lineTo(w,-w);ctx.closePath();
      ctx.globalAlpha=opacity*.4*v*dim;ctx.strokeStyle=m.edge;ctx.lineWidth=3;ctx.stroke();
      ctx.globalAlpha=opacity*v*v*dim;ctx.fillStyle=m.color;ctx.fill();
    }
    ctx.restore();
  }
  function scrape(ctx,c,opacity) {
    const u=(c.age-c.scrape)/.178;
    if(u<0||u>=1||c.surface.goneUntil)return;
    const b=c.surface,x=b.x+c.offset,t=1-(1-u)*(1-u),fade=opacity*(1-u);
    ctx.save();
    atLip(ctx,b,x);
    ctx.beginPath();ctx.rect(b.x-x,-54,b.w,58);ctx.clip();
    ctx.scale(c.face,1);
    // A short skid reflected in the wet metal, not a second impact flash.
    const end=(c.plunge?21:37)*t;
    ctx.globalAlpha=fade*.8;ctx.fillStyle=c.ink;
    ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(1,-2.2);ctx.lineTo(end,0);
    ctx.lineTo(11,1.5);ctx.lineTo(17,3);ctx.lineTo(-8,2);ctx.fill();
    ctx.fillStyle=c.edge;ctx.fillRect(-3,-1.2,end+5,.92);
    // Hot filings on a hard hit, a low split of red spray on cloth.
    const speed=c.machine?48:c.plunge?42:33;
    for(let i=0;i<5;i++){
      const side=(i&1)?-1:1;
      const v=min(1,u*(1+(i%3)*.31));
      const dx=side*(speed-3*i)*(side<0&&!c.plunge?.61:1);
      const h=(c.machine?29:c.plunge?21:15)*(1-.14*i);
      const k=max(0,v-(c.machine?.16:.099));
      ctx.globalAlpha=fade*(1-v);
      ctx.strokeStyle=c.machine&&i<2?c.shine:c.edge;
      ctx.lineWidth=c.machine?1.07:1.88;
      ctx.beginPath();ctx.moveTo(dx*k,-4*k*(1-k)*h);
      ctx.lineTo(dx*v,-4*v*(1-v)*h);ctx.stroke();
    }
    ctx.restore();
  }
  // Trace the ballistic path from a thinning tail to the leading edge.
  // The trajectory is a true parabola. The ribbon pinches off and breaks
  // into its accompanying drops, rather than rotating as a fixed decal.
  function stream(ctx,q,opacity) {
    const t=q.age;
    if(t>=q.floor){
      const age=t-q.floor, wet=(q.life-t)/(q.life-q.floor);
      const span=min(q.edge,(q.width*5+6)*(.4+.6*min(1,age*10)));
      if(q.platform.goneUntil)return;
      ctx.save();atLip(ctx,q.platform,q.platform.x+q.local);
      ctx.scale(q.vx>0?1:-1,1);
      if(age<.165){
        const f=age/.165, rise=sin(f*Math.PI);
        ctx.globalAlpha=opacity*(1-f);
        ctx.strokeStyle='#ff5244';ctx.lineWidth=1.25;
        ctx.beginPath();
        ctx.moveTo(0,-1);
        ctx.quadraticCurveTo(span*.25,-rise*16,span*.6*f,-rise*6);
        ctx.moveTo(2,-2);ctx.lineTo(5+f*11,-rise*15);ctx.stroke();
      }
      ctx.globalAlpha=opacity*wet;
      ctx.scale(span,min(5,q.width)*(.32+.68*wet));
      ctx.fillStyle='#430b1d';ctx.fill(reflection);
      ctx.scale(.78,.73);ctx.fillStyle='#d61629';ctx.fill(reflection);
      ctx.restore();
      return;
    }
    if(t>=q.length)return;
    const k=t/q.length, fade=1-k*k;
    const head=t,tail=max(0,t-q.tail*fade);
    const dt=head-tail;
    const sx=q.x+q.vx*tail,sy=q.y+tail*(q.vy+.5*gravity*tail);
    const hx=q.x+q.vx*head,hy=q.y+head*(q.vy+.5*gravity*head);
    const length=sqrt((hx-sx)**2+(hy-sy)**2);
    if(length<1)return;
    // Surface tension tears the sheet from the leading edge inwards. Use
    // the same curved centreline before and after each strand pinches off.
    const split=max(0,min(1,(t-q.split)/.10));
    const width=q.width*fade*min(1,.44+t*10);
    const nx=(hy-sy)/length,ny=-(hx-sx)/length;
    const bend=(sin(q.phase+head*17)*7+4)*min(1,length/60);
    const mx=(sx+hx)*.5+nx*bend,my=sy+.5*dt*(q.vy+gravity*tail)+ny*bend;
    const nearDeck=q.floor<Infinity&&q.fy-hy<24;
    if(nearDeck){
      ctx.save();ctx.beginPath();ctx.rect(hx-180,q.fy-275,360,275);ctx.clip();
    }
    ctx.globalAlpha=opacity*min(1,fade*1.55);
    if(split<1){
      const u=1-split*.91, v=1-u;
      const x=v*v*sx+2*u*v*mx+u*u*hx,y=v*v*sy+2*u*v*my+u*u*hy;
      const cx=v*sx+u*mx,cy=v*sy+u*my;
      const rx=width*nx*u,ry=width*ny*u;
      ctx.beginPath();ctx.moveTo(sx,sy);
      ctx.quadraticCurveTo(cx+rx,cy+ry,x+rx*.34,y+ry*.34);
      ctx.quadraticCurveTo(x-ry,y+rx,x-rx*.43,y-ry*.43);
      ctx.quadraticCurveTo(cx-rx,cy-ry,sx,sy);
      ctx.fillStyle='#950b20';ctx.fill();
      ctx.beginPath();ctx.moveTo(sx,sy);
      ctx.quadraticCurveTo(cx+rx*.62,cy+ry*.62,x,y);
      ctx.lineWidth=max(.7,width*.45*u);
      ctx.strokeStyle='#fd2e32';ctx.stroke();
    }
    if(split>0){
      ctx.beginPath();
      for(let i=0;i<4;i++){
        const u=1-split*(i*.23+.046*sin(q.phase+i*27)),v=1-u;
        const r=(1-i*.22)*width*(.4+split*.38);
        const drift=split*sin(q.phase+i*11)*7;
        const x=sx*v*v+2*u*v*mx+hx*u*u+drift*nx;
        const y=sy*v*v+2*u*v*my+hy*u*u+drift*ny;
        const a=r*(1.6+.72*sin(q.phase+i*9));
        ctx.moveTo(x+ny*a,y-nx*a);
        ctx.quadraticCurveTo(x+nx*r*1.5,y+ny*r*1.5,x-ny*r,y+nx*r);
        ctx.quadraticCurveTo(x-nx*r*1.15,y-ny*r*1.15,x+ny*a,y-nx*a);
      }
      ctx.fillStyle='#d50a28';ctx.fill();
    }
    if(nearDeck)ctx.restore();
  }
  function drawPart(ctx,b,alpha){
    const t=b.age;
    // A board only becomes readable once it has separated from the flash.
    if(t===0)return;
    alpha*=min(1,t*42);
    let x=b.x+b.vx*t,y=b.y+t*(b.vy+.5*gravity*t);
    let spin=b.phase+t*b.spin, bank=.54+.46*abs(cos(t*b.spin*.68+b.phase));
    let deck=b.fy;
    if(t>b.floor){
      if(b.platform.goneUntil)return;
      // On wet stone the second rebound sheds most of its energy.
      const wet=window.Nocturne?.active&&!reduced;
      const dt=t-b.floor, duration=wet?min(.208,max(.112,(b.vy+b.floor*gravity)*.0004)):.132;
      const u=dt/duration, bounce=min(1,u), second=wet?min(1,max(0,(u-1)*2)):0;
      const slide=min(b.edge,abs(b.vx)*.035*(bounce+.27*second));
      x=(b.ride?b.ride.x+b.local:b.fx)+(b.vx>0?slide:-slide);
      deck=level(b.platform,x);
      y=deck-2-(wet?gravity*duration*duration*.5*(bounce*(1-bounce)+.25*second*(1-second)):sin(bounce*Math.PI)*6);

      const landed=b.phase+b.floor*b.spin;
      spin=Math.atan2(sin(landed),cos(landed))*(1-bounce);
      if(wet)spin+=sin(u*Math.PI*2)*.32*(1-second)*bounce;
      spin+=Math.atan(grade(b.platform,x))*bounce;
      bank*=1-.68*bounce;
    }
    ctx.save();
    ctx.globalAlpha=alpha*min(1,(b.life-t)*5.5);
    if(b.floor<Infinity&&deck-y<20){
      ctx.beginPath();ctx.rect(x-28,deck-58,56,58);ctx.clip();
    }
    const chip=b.part===circuit;
    if(b.primary&&chip&&t<.26&&t<b.floor&&!reduced){
      // A transient filament bridges the broken connector and the impact.
      const d=x-b.x,h=y-b.y;
      ctx.beginPath();ctx.moveTo(b.x,b.y);
      for(let j=1;j<=5;j++){
        const u=j*.2,k=j===5?0:sin(b.phase+j*15+t*84)*.19;
        ctx.lineTo(b.x+u*d-h*k,b.y+u*h+d*k);
      }
      ctx.moveTo(b.x+d*.46,b.y+h*.46);
      ctx.lineTo(b.x+d*.49-h*.22,b.y+h*.49+d*.22);
      ctx.lineTo(b.x+d*.68-h*.28,b.y+h*.68+d*.28);
      ctx.globalAlpha*=1-(t/.26)**2;
      ctx.lineWidth=6;ctx.strokeStyle='#0872ff57';ctx.stroke();
      ctx.lineWidth=3;ctx.strokeStyle='#00dfff99';ctx.stroke();
      ctx.lineWidth=1.28;ctx.strokeStyle='#d9ffff';ctx.stroke();
      ctx.globalAlpha=alpha;
    }
    ctx.translate(x,y);ctx.rotate(spin);ctx.scale(b.size,b.size*bank);
    if(chip&&t<b.floor&&!reduced){
      const wave=4*sin(b.phase+t*41);
      ctx.lineWidth=1.13;
      ctx.beginPath();ctx.moveTo(6,-1);ctx.bezierCurveTo(10,-4,13,5+wave,17,-1+wave);
      ctx.strokeStyle='#78f3ff';ctx.stroke();
      ctx.beginPath();ctx.moveTo(6,1);ctx.quadraticCurveTo(13,3,14,7-wave);
      ctx.strokeStyle='#ff9258';ctx.stroke();
      if(t<.27){
        ctx.fillStyle='#e0ffff';
        ctx.fillRect(16,-2+wave,1.7,1.7);
      }
    }
    ctx.drawImage(b.part,-10,-7,20,14);
    if(b.coil){
      ctx.fillStyle='#27172a';ctx.fillRect(-6,-4,11,8);
      for(let k=-5;k<=3;k+=2){
        ctx.fillStyle='#df6026';ctx.fillRect(k,-4,1.55,8);
        ctx.fillStyle='#ffe498';ctx.fillRect(k,-3,1.55,2);
      }
    }else if(b.lens){
      ctx.beginPath();ctx.arc(0,0,4.6,0,6.284);ctx.fillStyle='#101221';ctx.fill();
      ctx.lineWidth=1;ctx.strokeStyle='#96c2d1';ctx.stroke();
      ctx.beginPath();ctx.arc(-.6,-.6,2.65,0,6.284);
      ctx.fillStyle=t<.25?'#89ffff':'#1c85b3';ctx.fill();
      ctx.fillStyle='#fff';ctx.fillRect(-2,-2,1.6,1.6);
    }else if(b.enamel){
      ctx.fillStyle=b.enamel.ink;ctx.fill(scaleChip);ctx.strokeStyle='#141425';ctx.lineWidth=1.6;ctx.stroke(scaleChip);
      ctx.fillStyle=b.enamel.flashes[0];ctx.fill(scaleLine);
    }
    ctx.restore();
  }
  function draw(ctx){
    if(!cuts.count&&!spray.count&&!scrap.count&&!streams.count&&!marks.count)return;
    ctx.save();
    const alpha=ctx.globalAlpha;
    const list=spray.list;
    // After landing, ink wicks into the deck and is washed away by the rain.
    // Spent filings leave only a short, horizontal glint.
    for(let i=0;i<spray.count;i++){
      const q=list[i],t=q.age;
      if(t<q.floor||q.platform?.goneUntil)continue;
      const wet=(q.life-t)/(q.life-q.floor);
      const length=min(q.edge,q.width*(3+3*(1-wet)));
      ctx.globalAlpha=alpha*wet*(q.metal ? .95 : .72);
      ctx.fillStyle=q.color;
      const b=q.platform,x=b.x+q.local;
      if(b.slope||b.dome){
        ctx.save();atLip(ctx,b,x);ctx.fillRect(0,-q.width*.5,q.vx>0?length:-length,q.width);ctx.restore();
      }else ctx.fillRect(x,b.y-q.width*.5,q.vx>0?length:-length,q.width);
    }
    for(let i=0;i<marks.count;i++)if(marks.list[i].kind<3)mark(ctx,marks.list[i],alpha);
    for(let i=0;i<cuts.count;i++)if(cuts.list[i].age>=cuts.list[i].scrape)scrape(ctx,cuts.list[i],alpha);
    for(let i=0;i<streams.count;i++)stream(ctx,streams.list[i],alpha);
    for(let i=0;i<cuts.count;i++)brush(ctx,cuts.list[i],alpha);
    for(let i=0;i<marks.count;i++)if(marks.list[i].kind>=3)mark(ctx,marks.list[i],alpha);
    for(let i=0;i<scrap.count;i++)drawPart(ctx,scrap.list[i],alpha);
    for(let i=0;i<spray.count;i++){
      const q=list[i],t=q.age;
      if(t>=q.floor||t===0)continue;
      const remaining=min(1,(q.life-t)*7);
      const x=q.x+t*q.vx;
      let y=q.y+t*(q.vy+.5*gravity*t);
      const trail=min(t+.005,q.trail);
      const dx=q.vx*trail,dy=(q.vy+gravity*(t-.5*trail))*trail;
      const r=q.width*remaining;
      if(q.floor<Infinity)y=min(y,q.fy-r);
      const width=r/max(1,sqrt(dx*dx+dy*dy));
      const wx=dy*width,wy=-dx*width;
      // The light lands first. Separate the spray into moving streaks
      // before it becomes fully visible, without a dotted row on the core.
      ctx.globalAlpha=alpha*remaining*min(1,t*78);
      ctx.fillStyle=q.color;
      ctx.beginPath();
      ctx.moveTo(x-dx,y-dy);
      ctx.lineTo(x+wx,y+wy);
      ctx.quadraticCurveTo(x+dx*width*1.75,y+dy*width*1.75,x-wx,y-wy);
      ctx.fill();
      if(q.bright){
        ctx.strokeStyle=q.glow;ctx.lineWidth=2.9;ctx.stroke();
        ctx.fillStyle=q.color;ctx.fill();
        ctx.fillStyle='#fffbeb';
        ctx.fillRect(x-r*.62,y-r*.62,r*1.24,r*1.24);
      }
    }
    ctx.restore();
  }
  const regions=new WeakMap(),wakes=pool(9);
  const wash=new Path2D('M-5 1 Q-4 -3 6 -2 L14 -1 24 0 11 1 Q13 3 5 3 L3 7 2 3Z M16 2 l5 1 -4 1Z M-7 0 l-4 -1 2 2Z');
  let lastDash=null,lastSwing=-1;
  function wake(b,x,face,blade){
    if(!b||b.goneUntil||x<b.x||x>b.x+b.w)return;
    const q=wakes.take();
    q.b=b;q.local=x-b.x;q.face=face;q.blade=blade;q.life=blade?.33:.26;
  }
  function ground(ctx,s){
    if(!window.Nocturne?.active||reduced||!s?.p)return;
    const p=s.p,b=p.surface;
    if(p.ground&&p.action==='dash'){
      if(lastDash===null||abs(lastDash-p.x)>32){
        wake(b,p.x,-p.face,false);lastDash=p.x;
      }
    }else lastDash=null;
    if(b&&p.ground&&p.action==='attack'&&lastSwing!==p.swingId&&p.progress>.18&&p.progress<.56){
      const edge=window.Ronin?.contact?.(p);
      if(edge){
        const a=cos(edge.angle),h=sin(edge.angle),reach=9+86*edge.projection;
        const x=p.x+p.face*(edge.x+reach*a+8*h);
        if(abs(p.y+edge.y+reach*h-8*a-level(b,x))<30&&x>=b.x&&x<=b.x+b.w){
          wake(b,x,p.face,true);lastSwing=p.swingId;
        }
      }
    }
    // The stain follows the actual tile even on moving roofs. Clip at lips.
    for(const items of [streams,scrap,cuts])for(let i=0;i<items.count;i++){
      const q=items.list[i],cut=items===cuts,dt=q.age-(cut?q.scrape:q.floor);
      if(!(dt>=0))continue;
      const floor=cut?q.surface:q.platform;
      if(!floor||floor.goneUntil)continue;
      const local=cut?q.offset:q.local;
      ctx.save();atLip(ctx,floor,floor.x+local,2);
      ctx.beginPath();ctx.rect(-local,-4,floor.w,floor.thin?9:15);ctx.clip();
      ctx.scale(cut?q.face:q.vx<0?-1:1,1);
      if(items===streams){
        ctx.globalAlpha*=.76*(1-dt/1.28);
        ctx.scale(.48+.5*min(1,dt*9)+.38*dt,1+dt*.7);
        ctx.fillStyle='#81142d';ctx.fill(wash);
        ctx.fillStyle='#ed3857';ctx.fillRect(0,-1,8,1);
        ctx.strokeStyle='#e2cdd692';ctx.lineWidth=.68;
        ctx.beginPath();ctx.ellipse(5,0,2+dt*24,1+dt*3,0,0,Math.PI*2);ctx.stroke();
      }else{
        ctx.globalAlpha*=min(1,(q.life-q.age)*6);
        const len=min(cut?36:q.edge,dt*(cut?470:abs(q.vx)*.31));
        ctx.fillStyle='#160f1b';ctx.fillRect(0,0,len,2);
        ctx.fillStyle=dt<.095?'#ffc790':'#a3b9cd';ctx.fillRect(0,0,len,.85);
      }
      ctx.restore();
    }
    for(let i=0;i<wakes.count;i++){
      const q=wakes.list[i],t=q.age/q.life;
      if(q.b.goneUntil)continue;
      ctx.save();atLip(ctx,q.b,q.b.x+q.local);ctx.scale(q.face,1);
      ctx.globalAlpha*=.75*(1-t);ctx.strokeStyle='#9adbf1';ctx.lineWidth=1.2;
      ctx.beginPath();ctx.ellipse(0,0,5+31*t,1+3*t,0,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();
      for(let n=0;n<11;n++){
        const f=t*(1+.24*sin(n*17));
        if(f>=1)continue;
        const x=(n%4===0?-1:1)*(14+n*6)*f,y=-(q.blade?106:66)*f*(1-f)*(.71+.29*cos(n*7));
        ctx.moveTo(x,y);ctx.lineTo(x*.91,y+2-4*f);
      }
      ctx.strokeStyle='#dcf6ff';ctx.stroke();ctx.restore();
    }
  }
  function clear(){window.RainFeel?.clear();sinceParry=9;marks.reset();cuts.reset();spray.reset();scrap.reset();streams.reset();wakes.reset();lastDash=null;lastSwing=-1}
  // Particles can straddle a street boundary for a few hundred ms.
  // Rebase each support once, never mutate the level or its saved sprites.
  function cross(dx,dy,next){
    const supports=new Map();
    const tile=b=>{
      if(!b)return b;
      if(!supports.has(b))supports.set(b,{...b,x:b.x+dx,y:b.y+dy});
      return supports.get(b);
    };
    for(const group of [marks,cuts,spray,scrap,streams,wakes])for(let i=0;i<group.count;i++){
      const q=group.list[i];
      if(group===wakes){q.b=tile(q.b);continue}
      q.x+=dx;q.y+=dy;
      if(group===marks){
        if(q.kind===2&&q.foe){q.x=q.foe.x+q.ox+dx;q.y=q.foe.y+q.oy+dy;q.foe=null}
      }else if(group===cuts){
        q.deck+=dy;q.surface=tile(q.surface);
      }else if(q.platform){
        q.platform=tile(q.platform);q.ride=tile(q.ride);q.fx+=dx;q.fy+=dy;
      }
    }
    if(lastDash!=null)lastDash+=dx;
    window.RainFeel?.cross?.(dx,dy,next,tile);
  }
  window.RainImpact={trigger,advance,draw,clear,cross,ground,region:e=>regions.get(e)};
})();
