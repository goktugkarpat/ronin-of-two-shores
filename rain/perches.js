/* Small footholds. None of them floats: a wall, a post, a shaft, a chain or a
   pair of lifter drones visibly carries every one. Uses ground.js and decks.js. */
(() => {
  'use strict';
  const G=window.RainGround,D=G.decks;
  const {sin,cos,abs,min,max,PI,floor,ceil,round,rnd,sat,still,bake,fill,ink,box,bar,ramp,halo,grit,streaks,stones,bricks,pane,rail,rivets,slope,leafage}=G.kit;
  const navy='#070c1b',seedOf=a=>floor(abs(a.startX??a.x)*.71+abs(a.startY??a.y)*.13);
  // What is beneath a fixed perch? Cached: platforms never move.
  const under=new WeakMap();
  function footing(s,a){
    if(under.has(a))return under.get(a);
    let y=Infinity;const x=a.x+a.w/2,top=a.startY??a.y;
    if(!a.lift&&!a.travel&&a.kind!=='sling')for(const p of s.level.platforms)if(!p.thin&&p.y>top+40&&p.x<x-8&&p.x+p.w>x+8)y=min(y,p.y);
    const v=y<Infinity?y:null;under.set(a,v);return v;
  }
  // ---- carriers
  function drone(c,x,y,t,b){
    const bob=still?0:sin(t*3+x)*2;
    const im=bake('lifter',72,40,q=>{
      fill(q,navy,'M8 12L24 7H48L64 12L60 24L46 31H26L12 24Z');q.fillStyle=ramp(q,0,7,0,30,'#8a9aa8','#3a495c','#141d2f');q.fill(new Path2D('M11 13L25 9H47L61 13L57 22L45 28H27L15 22Z'));
      fill(q,'#b3262f','M29 9h14l-3 19h-8Z');ink(q,'#ffd08a',1.2,'M36 24V18M31 12q0 7 5 7t5 -7l-3 3l-2 -5l-2 5Z');
      for(const x of [12,60]){q.fillStyle=navy;q.beginPath();q.ellipse(x,8,12,3.4,0,0,7);q.fill();q.fillStyle='#4e6274';q.beginPath();q.ellipse(x,7.4,10,2.2,0,0,7);q.fill();bar(q,x,8,x,14,3,navy)}
      box(q,33,28,6,8,'#c08b50');box(q,34,34,4,4,navy);
    });
    c.save();c.globalCompositeOperation='lighter';halo(c,x-24,y+bob+24,24,'#4fdcff',.5+.12*sin(t*21+x));halo(c,x+24,y+bob+24,24,'#4fdcff',.5+.12*sin(t*21+x+2));c.restore();
    c.drawImage(im,x-36,y+bob-10,72,40);
    if(!still){c.globalAlpha=.5;const r=sin(t*47)*13;for(const d of [-24,24])bar(c,x+d-r,y+bob-3,x+d+r,y+bob-3,1.4,'#d9f4ff');c.globalAlpha=1}
    if((t*1.4+x*.01)%1<.18)halo(c,x,y+bob+4,14,'#ff4438',1);
    return y+bob+24;
  }
  function lifters(c,a,t,y=a.y){
    for(const u of [.14,.86]){const x=a.x+a.w*u,h=drone(c,x+(u<.5?6:-6),y-128,t,a);for(const d of [-12,12]){bar(c,x+(u<.5?6:-6),h+3,x+d,y+4,3,navy);bar(c,x+(u<.5?6:-6),h+3,x+d,y+4,1,'#9fb0b8')}}
  }
  function chains(c,a,top,t,y=a.y,rope=false){
    for(const u of [.07,.93]){
      const x=a.x+a.w*u,X=(a.startX??a.x)+a.w*u;
      if(rope){ink(c,'#120d14',5,`M${X} ${top}L${x} ${y+4}`);ink(c,'#a57f55',2.8,`M${X} ${top}L${x} ${y+4}`);for(let v=y;v>top;v-=9)bar(c,x-1.4+(X-x)*(y-v)/(y-top),v,x+1.6+(X-x)*(y-v)/(y-top),v-4,.8,'#5a3c2a')}
      else{const im=bake('chain',10,36,q=>{for(let i=0;i<2;i++){const v=i*18;q.strokeStyle=navy;q.lineWidth=4;q.beginPath();q.ellipse(5,v+6,2.8,6,0,0,7);q.stroke();q.strokeStyle='#8493a0';q.lineWidth=1.7;q.stroke();bar(q,5,v+11,5,v+19,4,navy);bar(q,5,v+11,5,v+19,1.6,'#b9a27e')}},3);
        for(let v=y-32;v>top-36;v-=36)c.drawImage(im,x-5,v,10,36.4)}
      box(c,x-6,y-4,12,9,navy);box(c,x-5,y-3,10,2,'#b98a52');
    }
  }
  function posts(c,a,to,style,y=a.y+10){
    const n=a.w>250?3:2;
    for(let i=0;i<n;i++){
      const x=a.x+14+(a.w-28)*i/(n-1);
      if(style==='wood'){box(c,x-6,y,12,to-y,navy);c.fillStyle='#5b3c30';c.fillRect(x-4,y,8,to-y);box(c,x-4,y,1.6,to-y,'#b67e52');box(c,x-9,to-9,18,9,'#4b4755');box(c,x-9,to-9,18,1.4,'#b5ada2')}
      else{box(c,x-4,y,8,to-y,navy);box(c,x-2.6,y,5.2,to-y,'#3c4b5e');box(c,x-2.6,y,1.2,to-y,'#a9bac4');box(c,x-10,to-5,20,5,navy);box(c,x-9,to-5,18,1.3,'#9fb0b8')}
      if(i<n-1){const X=a.x+14+(a.w-28)*(i+1)/(n-1),tone=style==='wood'?'#4a3029':'#33425a';for(let v=y+30;v<to-60;v+=130){const V=min(v+110,to-12);bar(c,x+4,v,X-4,V,5,navy);bar(c,x+4,v,X-4,V,2.6,tone);if(style!=='wood'){bar(c,x+4,V,X-4,v,5,navy);bar(c,x+4,V,X-4,v,2.6,tone)}}}
      if(style==='wood')for(const d of [-1,1]){if(i===0&&d<0||i===n-1&&d>0)continue;ink(c,navy,8,`M${x} ${y+46}Q${x+d*6} ${y+16} ${x+d*36} ${y+2}`);ink(c,'#6d4a38',4.4,`M${x} ${y+46}Q${x+d*6} ${y+16} ${x+d*36} ${y+2}`)}
    }
  }
  // A slice of house behind a balcony: lit door above, neighbours below.
  function wall(c,a,view,to,seed,y){
    const w=a.w*.84,x=a.x+a.w*.08,v=seed%3,H=196;
    const plaster=[['#4a3038','#5b3a3f'],['#2a4148','#344f55'],['#4b4338','#5b5142']][v];
    const skin=(q,h)=>{q.fillStyle=ramp(q,0,0,0,h,plaster[1],plaster[0]);q.fillRect(0,0,240,h);for(let i=0;i<5;i++){const u=rnd(v*9+i)*200,z=rnd(v*5+i*3)*h*.8;bricks(q,u,z,26+rnd(i)*20,14+rnd(i+2)*12,i+v)}};
    const dim=(q,h)=>{q.save();q.globalCompositeOperation='source-atop';q.fillStyle='#0a12305c';q.fillRect(0,0,240,h);q.fillStyle=ramp(q,0,0,240,0,'#050a1cb0','#050a1c00','#050a1c00','#050a1cc0');q.fillRect(0,0,240,h);q.restore()};
    const paint=D.house?.(v,'top');
    if(paint){
      const cooler=bake('cooler',46,40,q=>{box(q,0,2,46,34,navy);q.fillStyle=ramp(q,0,2,0,36,'#7f8f9b','#3a475a');q.fillRect(1.6,3.6,43,30);box(q,1.6,3.6,43,1.2,'#d3dde0');q.fillStyle='#0d1526';q.beginPath();q.arc(16,19,12,0,7);q.fill();for(let i=0;i<8;i++){const u=i*PI/4;bar(q,16,19,16+11*cos(u),19+11*sin(u),2,'#46566a')}for(let i=0;i<5;i++)box(q,32,9+i*4,10,1.6,'#131c2c');box(q,33,30,3,2,'#ffb04a');box(q,4,35,4,5,navy);box(q,38,35,4,5,navy)});
      const below=D.house(v,'low'),h0=paint.height/paint.width*w,h1=below.height/below.width*w,top=y-min(h0*.62,150);
      c.save();c.beginPath();c.rect(x-4,top-6,w+8,to-top+6);c.clip();c.drawImage(paint,x,top,w,h0);
      for(let q=top+h0;q<to;q+=h1)if(q+h1>view.top)c.drawImage(below,x,q,w,h1+.4);
      for(const [o,tone] of [[0,'#5d7186'],[4,'#7c5145'],[8,'#4a5d73']]){ink(c,navy,3.4,`M${x+w-14-o} ${top+18}V${to}`);ink(c,tone,1,`M${x+w-14.6-o} ${top+18}V${to}`)}for(let q=top+60;q<to;q+=90){box(c,x+w-26,q,16,5,navy);box(c,x+w-25,q+1,14,1.2,'#9fb0b8')}
      c.drawImage(cooler,x+12,y+58,46,40);ink(c,navy,2.4,`M${x+56} ${y+84}Q${x+w*.5} ${y+112} ${x+w-18} ${y+78}`);
      c.restore();return;
    }
    const head=bake('wall-top'+v,240,H,q=>{
      q.save();q.beginPath();q.rect(6,30,228,H);q.clip();skin(q,H);q.restore();
      slope(q,0,4,240,2,16,14,v*7+1,.04);box(q,2,32,236,5,'#1a1018');box(q,2,32,236,1.2,'#a87850');
      pane(q,93,86,54,110,v*4+1,'arch');bar(q,120,100,120,196,3,'#2a1a1e');
      for(const u of [32,176])pane(q,u,98,32,56,v+u,'square',u<100||v!==1),box(q,u-6,156,44,5,'#6a5a58');
      dim(q,H);
    });
    const low=bake('wall-low'+v,240,150,q=>{skin(q,150);for(const u of [30,104,178])pane(q,u,40,32,58,v*11+u,v===2?'arch':'square',(u+v)%3!==0),box(q,u-6,100,44,5,'#5d5058');bar(q,232,0,232,150,6,navy);bar(q,231,0,231,150,1.4,'#8696a0');dim(q,150);q.fillStyle='#070d2455';q.fillRect(0,0,240,150)});
    c.drawImage(head,x,y-H+10,w,H);
    const h=150*w/240;for(let q=y+10;q<to;q+=h)if(q+h>view.top){const cut=min(1,(to-q)/h);c.drawImage(low,0,0,low.width,low.height*cut,x,q,w,h*cut+.4)}
  }
  function carry(c,s,a,view,t,style){
    const f=footing(s,a),y=a.y,seed=seedOf(a),to=min(f??view.bottom+10,view.bottom+10);
    if(a.mast){window.RainScenesB?.mast(c,a,to,t);return}
    if(style==='wall'){if(f!=null)wall(c,a,view,to,seed,y);else lifters(c,a,t);return}
    if(style==='wood'||style==='steel'){if(f!=null&&f-y<700)posts(c,a,to,style);else if(seed%2)lifters(c,a,t);else chains(c,a,view.top-10,t);return}
    if(style==='chain'||style==='rope'){if(seed%3===0&&!a.kind.startsWith('gr')&&!a.lift)lifters(c,a,t);else chains(c,a,view.top-10,t,y,style==='rope')}
  }
  // ---- painted slabs. Every top edge is a bright unbroken line at y=0.
  const slab={
    balcony:{up:4,h:46,paint(c,w,v){
      box(c,0,0,w,13,navy);c.fillStyle=ramp(c,0,0,0,13,'#cabfb1','#87808a','#3d3a4c');c.fillRect(0,0,w,11);box(c,0,-.6,w,2.2,'#fff3d8');box(c,5,11,w-10,4,'#3f3a48');
      for(const x of [w*.08,w*.36,w*.64,w*.92-22]){fill(c,navy,`M${x-1} 13h24v6q-2 16 -10 20q0 -9 -6 -13q-7 -4 -8 -13Z`);fill(c,'#7c7580',`M${x+1} 14h20v4q-2 11 -8 15q-1 -7 -6 -11q-5 -3 -6 -8Z`);box(c,x+1,14,20,1.3,'#f0dcc0')}
      // Low scroll-iron skirt: tulips hang below the slab, never above it.
      const n=round((w-20)/26),q=(w-20)/n;for(let i=0;i<n;i++){const x=10+i*q+q/2;ink(c,navy,3,`M${x-q/2} 15v12M${x} 15v18M${x} 30q${-q*.42} -1 ${-q*.36} -11M${x} 30q${q*.42} -1 ${q*.36} -11`);ink(c,'#c08b4c',1.2,`M${x-q/2} 15v12M${x} 15v18M${x} 30q${-q*.42} -1 ${-q*.36} -11M${x} 30q${q*.42} -1 ${q*.36} -11`);c.fillStyle='#e9b465';c.beginPath();c.arc(x,34,2,0,7);c.fill()}
      grit(c,0,-2,w,46,v+3,.6)}},
    eave:{up:7,h:62,paint(c,w,v){
      box(c,6,40,w-12,12,'#130c16');box(c,6,41,w-12,8,'#5a392d');box(c,6,41,w-12,1.4,'#d79c66');
      slope(c,0,4,w,2,24,19,v+21,.03);for(let x=-6,i=0;x<w;x+=34,i++){const l=(rnd(v+i)-.5)*1.4;c.save();c.beginPath();c.rect(0,-7,w,20);c.clip();fill(c,ramp(c,0,-5,0,10,'#f2a071','#b34d39','#4a1c2a'),`M${x} ${10+l}V${-1+l}Q${x+3} ${-4.4+l} ${x+8} ${-4.4+l}H${x+31}Q${x+38} ${-4+l} ${x+38} ${1+l}V${10+l}Z`);bar(c,x+5,-3.4+l,x+34,-3.4+l,1.5,'#ffdcb0');bar(c,x+1,l,x+1,10+l,1.5,'#1b0c1a');c.restore()}
      for(let x=16;x<w-10;x+=(w-42)/round(w/70)){fill(c,navy,`M${x-1} 50h10v2q-1 9 -10 10Z`);fill(c,'#7a5040',`M${x} 50h8q-1 8 -8 10Z`)}}},
    plank:{up:5,h:34,paint(c,w,v){
      for(let x=0,i=0;x<w;i++){const l=min(w-x,17+rnd(v+i)*7),d=(rnd(v+i*3)-.5)*1.5;c.fillStyle=ramp(c,0,0,0,13,'#c28b5e','#74503d','#33222a');c.fillRect(x,d,l-1.6,12+rnd(i+v)*3);box(c,x,d-.6,l-1.6,2,'#ffdfae');box(c,x,-4+d,l-2,4,'#4a3835');box(c,x+l*.4,4,2,2,navy);x+=l}
      for(const x of [6,w-14]){box(c,x-1,13,10,11,navy);box(c,x,14,8,8,'#4f3732')}box(c,4,14,w-8,7,navy);box(c,4,15,w-8,4,'#5b3f35');
      for(let i=0;i<5;i++){const x=w*(.12+.19*i),l=9+rnd(v+i)*12;ink(c,'#a57f55',1.8,`M${x} 20q3 ${l*.5} -1 ${l}`);ink(c,'#d9b27c',.8,`M${x-2} ${20+l}l-2 4M${x} ${20+l}l1 5`)}}},
    grate:{up:4,h:36,paint(c,w){
      box(c,0,0,w,24,navy);c.fillStyle=ramp(c,0,3,0,22,'#ff9a35','#8f2c1e');c.fillRect(4,4,w-8,15);for(let x=4;x<w-4;x+=10){box(c,x,2,6.2,19,'#1a2232');box(c,x+.7,2,1.1,19,'#a77c5e')}
      box(c,0,-.6,w,5,'#7a8896');box(c,0,-.6,w,1.7,'#fff0cf');box(c,0,19,w,6,'#2c3850');box(c,0,19,w,1.2,'#c58e63');rivets(c,4,22,w-8,18);
      for(const x of [0,w-20]){box(c,x,-1,20,26,navy);c.fillStyle='#d79a3a';c.fillRect(x+2,1,16,21);for(let i=0;i<3;i++)fill(c,'#1a1a26',`M${x+2} ${9+i*8}l16 -8v4l-16 8Z`)}}},
    ledge:{up:5,h:64,paint(c,w,v){
      box(c,0,0,w,17,navy);stones(c,0,0,w,16,16,v+4,['#7d7780','#8b8284','#6c6978']);box(c,0,-.6,w,2.4,'#fff0d2');box(c,6,16,w-12,8,'#504c5a');box(c,6,16,w-12,1.3,'#d9c7ae');
      const n=max(2,round(w/90)),q=w/n;for(let i=0;i<n;i++){const x=(i+.5)*q;for(let j=0;j<3;j++){const l=(26-j*8);fill(c,navy,`M${x-l-1} ${23+j*12}h${l*2+2}v5q${-l*.3} 9 ${-l-1} 9t${-l-1} -9Z`);fill(c,['#7b757f','#68646f','#565363'][j],`M${x-l} ${24+j*12}h${l*2}v4q${-l*.3} 7 ${-l} 7t${-l} -7Z`);box(c,x-l,24+j*12,l*2,1.2,'#f3dfc2aa')}}
      grit(c,0,0,w,64,v+6,.6)}},
    neon:{up:4,h:70,paint(c,w,v){
      box(c,0,0,w,8,navy);box(c,0,1,w,5,'#52616f');box(c,0,-.6,w,2,'#e6fbff');rivets(c,0,4,w,20);
      box(c,6,7,w-12,57,navy);c.fillStyle=ramp(c,0,8,0,62,'#26213c','#141a33','#0d1226');c.fillRect(9,10,w-18,50);ink(c,'#7a5a3c',1.6,`M9 10H${w-9}V60H9Z`);for(let y=18;y<60;y+=9)box(c,10,y,w-20,1,'#ffffff0c');
      for(const x of [18,w-22])box(c,x,62,5,8,'#2c3850')}},
    capital:{up:5,h:74,paint(c,w){
      const x=w/2;box(c,0,0,w,15,navy);c.fillStyle=ramp(c,0,0,w,0,'#5d6b70','#d5d8c6','#77858a');c.fillRect(1,0,w-2,13);box(c,0,-.6,w,2.4,'#f7ffee');
      c.fillStyle=ramp(c,0,0,w,0,'#33424c','#b9bfae','#53626a','#1d2a38');fill(c,c.fillStyle,`M${w*.06} 14H${w*.94}Q${w*.9} 32 ${x+30} 42L${x+24} 74H${x-24}L${x-30} 42Q${w*.1} 32 ${w*.06} 14Z`);
      const n=5;for(let i=0;i<n;i++){const u=x+(i-2)*13;ink(c,'#22303c',2.2,`M${u} 72Q${u+(i-2)*2} 48 ${u+(i-2)*(w*.055)} 26q-6 2 -5 9`);ink(c,'#f2f6dc77',.9,`M${u+1.5} 72Q${u+(i-2)*2+1.5} 48 ${u+(i-2)*(w*.055)+1.5} 28`)}
      for(const d of [-1,1]){c.strokeStyle=navy;c.lineWidth=3;c.beginPath();c.arc(x+d*w*.38,24,8,0,7);c.stroke();c.fillStyle='#a7afa2';c.beginPath();c.arc(x+d*w*.38,24,6.4,0,7);c.fill();ink(c,'#26343e',1.4,`M${x+d*w*.38-3} 24a3 3 0 1 1 3 3`)}
      grit(c,0,0,w,74,5,.6)}},
    scaffold:{up:5,h:28,paint(c,w,v){for(let i=0;i<3;i++){const x=i*w/3;c.fillStyle=ramp(c,0,0,0,10,'#d59f63','#8a5f42','#3f2a2a');c.fillRect(x+1,i%2*1.2,w/3-2,9);box(c,x+1,-.5+i%2*1.2,w/3-2,2,'#ffe6b4');box(c,x+3,2,3,7,'#7d8c99');box(c,x+w/3-7,2,3,7,'#7d8c99')}box(c,0,10,w,7,navy);box(c,0,11,w,4,'#5c7084');box(c,0,11,w,1.2,'#d2e2ea')}},
    cable:{up:5,h:20,paint(c,w){box(c,0,-1,w,7,navy);box(c,0,0,w,4,'#8b98a0');box(c,0,-.6,w,1.6,'#fdf6e2');for(let x=6;x<w;x+=12)bar(c,x,0,x+5,4,1,'#2a3648')}}
  };
  const glyphs=[
    [['#ff4b5c','M-46 8Q-20 -20 0 2Q20 -20 46 8Q22 -6 8 8L0 14L-8 8Q-22 -6 -46 8Z'],['#ffd27a','M58 12q10 -8 20 0t20 0M-98 12q10 -8 20 0t20 0']],
    [['#ffc64f','M10 -18A20 20 0 1 0 10 18A15 15 0 1 1 10 -18Z'],['#53e6ff','M30 -9l3 6l7 1l-5 5l1 7l-6 -4l-6 4l1 -7l-5 -5l7 -1Z'],['#ff5d6c','M-86 0h48M62 0h38M-78 9h34M70 9h24']],
    [['#53e6ff','M-10 -18H10Q12 -6 6 2Q12 12 9 19H-9Q-12 12 -6 2Q-12 -6 -10 -18ZM-20 22H20'],['#ff7b42','M-5 -6H5M-7 8H7M-6 14H6'],['#ffd27a','M-56 -14q8 8 0 15t0 15M-70 -14q8 8 0 15t0 15M56 -14q8 8 0 15t0 15M70 -14q8 8 0 15t0 15']],
    [['#ff4b5c','M0 18V0M0 0Q-18 -2 -14 -20L-6 -10L0 -22L6 -10L14 -20Q18 -2 0 0Z'],['#5affb0','M0 14Q-16 12 -22 -2M0 14Q16 12 22 -2'],['#53e6ff','M-92 -12H-46L-38 0L-46 12H-92M92 -12H46L38 0L46 12H92']],
    [['#53e6ff','M-60 10H60L48 20H-48ZM-38 10V-2H34V10M-6 -2V-14H8V-2'],['#ffd27a','M-28 4h6M-14 4h6M2 4h6M18 4h6M-90 22q8 -6 16 0M74 22q8 -6 16 0']]
  ];
  function neonFace(v,on){
    return bake('glyph'+v+on,220,60,c=>{c.translate(110,30);for(const [tone,d] of glyphs[v]){ink(c,navy,5,d);if(on){ink(c,tone+'2c',11,d);ink(c,tone+'77',5.5,d);ink(c,tone,2.8,d);ink(c,'#ffffffd8',1,d)}else ink(c,tone+'55',2.4,d)}});
  }
  function plate(kind,w,v){
    const k=slab[kind],q=ceil(w/20)*20;
    return bake('slab-'+kind+q+'-'+v,q,k.up+k.h,c=>{c.translate(0,k.up);k.paint(c,q,v)});
  }
  const carriers={balcony:'wall',eave:'wood',plank:'rope',grate:'chain',neon:'steel'};
  function slim(c,s,a,name,view,t){
    const k=slab[name==='serefe'?'ledge':name];if(!k)return false;
    const {x,y,w}=a,seed=seedOf(a),v=seed%2,f=footing(s,a),to=min(f??view.bottom+10,view.bottom+10);
    if(name==='serefe'){
      if(D.column?.(c,a,to,'serefe')){if(f==null&&a.lift)chains(c,a,view.top-10,t);halo(c,x+w/2,y+26,w*.5,'#ffb04a',.34);D.reaction(c,a,{chips:'stone'},t,y);return true}
      const im=bake('serefe',200,270,q=>{q.translate(0,10);D.minaretHead(q,200,0)}),low=bake('serefe-low',200,240,q=>D.shaft(q,200,0,240)),r=w/200;
      if(f==null&&a.lift)chains(c,a,view.top-10,t);
      c.save();c.beginPath();c.rect(x-20,y-20,w+40,to-y+20);c.clip();for(let q=y+260*r;q<to;q+=240*r)c.drawImage(low,x,q,w,240*r+.5);c.drawImage(im,x,y-10*r,w,270*r);c.restore();
      box(c,x,y-.6,w,2,'#fff4d8');halo(c,x+w/2,y+14,w*.4,'#ffb04a',.3);return true;
    }
    if(name==='capital'&&D.column?.(c,a,to,'capital')){D.ivy(c,x+w*.16,y+16,seed,90+40*rnd(seed),a,t,.7);for(let i=0;i<2;i++)D.drops(c,x+w*(.3+.4*i),y+60,160,seed+i,t);D.reaction(c,a,{chips:'stone'},t,y);return true}
    if(carriers[name])carry(c,s,a,view,t,carriers[name]);
    if(name==='capital'){const cx=x+w/2,low=bake('drum',56,240,q=>{q.fillStyle=ramp(q,2,0,54,0,'#1c2836','#93a09a','#c2c6b4','#53626a','#17222f');q.fillRect(2,0,52,240);if(G.kit.tex(q,'mermer',2,0,52,240,240,2,.1)){q.fillStyle=ramp(q,2,0,54,0,'#050a1cd8','#fff0d020','#ffffff14','#050a1cd0');q.fillRect(2,0,52,240)}for(let i=0;i<5;i++)bar(q,8+i*10,0,8+i*10,240,1.4,'#22303c66');grit(q,0,0,56,240,12,.8);box(q,2,0,52,2,'#0c162699')});for(let q=y+66;q<to;q+=240){const h=min(240,to-q);c.drawImage(low,0,0,112,h*2,cx-28,q,56,h)}}
    if(name==='ledge'){const n=max(1,round(w/200));for(let i=0;i<n;i++){const cx=x+(i+.5)*w/n,im=bake('pier',44,200,q=>{stones(q,2,0,40,200,20,31,['#4a4858','#56525e','#3f3f52']);q.fillStyle=ramp(q,0,0,44,0,'#050a1cb0','#ffdcb018','#050a1cc0');q.fillRect(2,0,40,200)});if(f!=null&&f-y<760)for(let q=y+46;q<to;q+=200){const h=min(200,to-q);c.drawImage(im,0,0,88,h*2,cx-22,q,44,h)}else if(!i)carry(c,s,a,view,t,'chain')}}
    if(name==='scaffold'){
      const h=112;for(let q=y+14,j=0;q<to;q+=h,j++){const e=min(to,q+h);for(const u of [6,w/2,w-6]){bar(c,x+u,q,x+u,e,5,navy);bar(c,x+u-.6,q,x+u-.6,e,2,'#8798a5')}if(e===q+h){bar(c,x,e,x+w,e,5,navy);bar(c,x,e-.7,x+w,e-.7,2,'#8798a5');box(c,x+4,e-5,w-8,4,'#6d4a34')}const d=j%2;bar(c,x+(d?w-6:6),q,x+(d?6:w-6),e,3.4,navy);bar(c,x+(d?w-6:6),q,x+(d?6:w-6),e,1.4,'#66798a')}
      if(to>y+60){const im=bake('tarp'+v,120,90,q=>{fill(q,navy,'M0 0H120V84Q100 92 80 82T40 84T0 80Z');q.fillStyle=ramp(q,0,0,120,60,['#1e6a70','#9a3a2e'][v],['#114049','#5a2029'][v]);q.fill(new Path2D('M2 2H118V80Q100 88 80 78T40 80T2 76Z'));for(let i=1;i<6;i++)ink(q,'#ffffff1c',2,`M${i*20} 3q-6 40 2 76`);grit(q,0,0,120,90,3)});const sw=still?0:sin(t*1.7+x)*.03+D.shove(a,x+w/2)*.1;c.save();c.translate(x+8,y+18);c.transform(1,0,sw,1,0,0);c.drawImage(im,0,0,w*.48,min(78,to-y-20));c.restore()}
    }
    if(name==='cable'){for(const u of [6,w-6]){bar(c,x+u,y-14,x+u,to,9,navy);bar(c,x+u-1,y-14,x+u-1,to,3.4,'#6c4a38');box(c,x+u-7,y-16,14,5,'#3a4658')}}
    // The slab bows a hair beneath a landing. It returns before the next step.
    const dip=name==='cable'||name==='plank'?0:0,im=plate(name,w,k.painted?seed%4:v),e=k.up+k.h;
    if(name==='plank'||name==='cable'){
      const m=ceil(w/20);for(let j=0;j<m;j++){const u=x+(j+.5)*w/m;let dy=0;for(const q of D.press)if(q.b===a){const d=abs(q.x-u);if(d<130)dy+=q.power*8*(1-d/130)*Math.exp(-(s.time-q.at)*5)*cos((s.time-q.at)*16)}c.drawImage(im,j*im.width/m,0,im.width/m,im.height,x+j*w/m,y-k.up+max(-1.5,dy),w/m+.4,e)}
    }else c.drawImage(im,x,y-k.up+dip,w,e);
    if(name==='balcony'){
      if(!k.painted){const pot=G.kit.prop('pots');c.drawImage(pot,x+(v?w-52:6),y-34,24,40)}
      if(w>230)D.laundry(c,x+w*.2,y+22,x+w*.8,a,t,seed,12);
      if(f==null||seed%3===0)D.ivy(c,x+(v?20:w-20),y+10,seed,90,a,t,.7);
    }
    if(name==='ledge')for(const u of [.1,.52,.9])if(rnd(seed+u*9)<.8)D.ivy(c,x+w*u,y+12,seed+floor(u*9),60+70*rnd(seed+u),a,t,.8);
    if(name==='eave'){if(!k.painted)D.lamp(c,x+w*.5,y+48,14,a,t,'#ffab4a',seed%3);for(let i=0;i<w/60;i++)D.drops(c,x+10+rnd(seed+i)*(w-20),y+44,120,seed+i,t)}
    if(name==='cable')D.laundry(c,x+18,y+3,x+w-18,a,t,seed,5);
    if(name==='grate'){c.save();c.globalCompositeOperation='lighter';halo(c,x+w/2,y+18,w*.42,'#ff7a26',.3+.07*sin(t*7+x));c.restore();if(!still)for(let i=0;i<5;i++){const u=(t*.5+rnd(seed+i))%1;c.globalAlpha=1-u;box(c,x+w*rnd(seed+i*3),y+24+u*90*u,1.5,3,'#ffb050')}c.globalAlpha=1}
    if(name==='neon'){neonLight(c,a,t,seed)}
    D.reaction(c,a,{chips:G.material(name==='serefe'?'ledge':name),embers:name==='grate'},t,y);
    return true;
  }
  function neonLight(c,a,t,seed){
    if(slab.neon.painted){
      const {x,y,w}=a,on=still?1:((t*.7+rnd(seed))%5<.12?.2:.8+.2*sin(t*9+seed));c.save();c.globalCompositeOperation='lighter';
      ['#ffb45a','#ff4a62','#46e6ff'].forEach((q,i)=>halo(c,x+w*(.2+.3*i),y+36,w*.3,q,.3*on));c.restore();
      const n=floor((w-20)/22);for(let i=0;i<n;i++)if((floor(t*6)+i)%4<2||still)box(c,x+12+i*22,y+3,5,1.8,'#ffd27a');return;
    }
    const {x,y,w}=a,g=seed%glyphs.length,beat=still?1:((t*.7+rnd(seed))%5<.16||(t*11+seed)%53<1.2)?0:1,W=min(w-24,220),H=W*60/220;
    c.drawImage(neonFace(g,beat),x+(w-W)/2,y+35-H/2,W,H);
    if(beat){c.save();c.globalCompositeOperation='lighter';halo(c,x+w/2,y+35,w*.5,glyphs[g][0][0],.32+.05*sin(t*8));halo(c,x+w/2,y+4,w*.4,glyphs[g][0][0],.16);c.restore()}
    const tone=glyphs[g][1][0],n=floor((w-20)/22);for(let i=0;i<n;i++){const on=(floor(t*6)+i)%4<2;box(c,x+12+i*22,y+9.5,5,2.4,on||still?tone:'#4a3a3a')}
  }
  G.plate=plate;G.neonFace=neonFace;G.glyphs=glyphs;G.slim=slim;G.slab=slab;G.footing=footing;G.lifters=lifters;G.chains=chains;G.posts=posts;G.carry=carry;G.neonLight=neonLight;
  G.slimKinds=new Set([...Object.keys(slab),'serefe']);
  // The short masonry walls of a climbing shaft have an open route beneath
  // them. Hang them from a fixed ledge or set an iron trestle in the rear
  // plane. These fittings never enter the surface or grapple lists.
  const shaftMounts=new WeakMap();
  function shaftSupports(c,list,view,t){
    let mounts=shaftMounts.get(list);
    if(!mounts){
      mounts=[];shaftMounts.set(list,mounts);
      for(const p of list){
        if(p.kind!=='tower'||!p.solid||p.w>=150)continue;
        const foot=p.y+p.solid,mid=p.x+p.w/2;
        let roof=-Infinity,base=Infinity;
        for(const b of list){
          if(b===p||b.x>=mid||b.x+b.w<=mid)continue;
          if(!b.thin&&b.y>p.y)base=min(base,b.y);
          // Both suspension eyes must be under the same permanent slab.
          if(b.thin&&b.y<p.y-70&&b.x<=p.x+7&&b.x+b.w>=p.x+p.w-7)roof=max(roof,b.y);
        }
        if(base<foot+14)continue;
        const hang=Number.isFinite(roof);
        if(!hang&&!Number.isFinite(base))continue;
        mounts.push({x:p.x+6,w:p.w-12,y:hang?p.y:foot,top:hang?roof:foot,bottom:hang?p.y:base,hang});
      }
    }
    for(const m of mounts){
      const {x,w,y,top,bottom,hang}=m;
      if(x+w<view.left-22||x>view.right+22||bottom<view.top-8||top>view.bottom+8)continue;
      c.save();
      if(hang){
        c.beginPath();c.rect(x-8,top+4,w+16,y-top);c.clip();
        chains(c,m,max(top,view.top)-6,t);
        for(const u of [.07,.93]){
          const a=x+w*u;
          box(c,a-7,y-13,14,15,navy);box(c,a-5,y-11,10,11,'#775437');
          box(c,a-5,y-11,10,1.4,'#e8b576');
          c.fillStyle=navy;c.beginPath();c.arc(a,y-6,3.8,0,7);c.fill();
          box(c,a-1.5,y-8,3,3,'#eac288');
        }
      }else{
        // Keep the passage legible through an open, recessed lattice.
        c.globalAlpha*=.78;
        posts(c,{x:x-4,w:w+8},bottom,'steel',y-3);
        box(c,x-3,y-2,w+6,10,navy);box(c,x-2,y+1,w+4,4,'#795642');
        rivets(c,x+2,y+3,w-4,12);
      }
      c.restore();
    }
  }
  // One pass for every fixed deck. Bodies first, so perches sit in front.
  G.draw=(c,s,cam,shift,z,t)=>{
    const street=G.streetOf(s.level);if(street!==G.air.k)G.breathe(street);
    D.tick(s);
    const view={left:cam+640-640/z,right:cam+640+640/z,top:-shift,bottom:720/z-shift};G.view=view;
    const list=s.level.platforms;
    shaftSupports(c,list,view,t);
    for(const p of list){if(p.thin||p.x+p.w<view.left-60||p.x>view.right+60||p.y>view.bottom+140)continue;const k=G.skin(s.level,p);if(k&&(D.S[k]||p.dome))D.solid(c,s,p,k,view,t)}
    for(const p of list){if(!p.thin||p.x+p.w<view.left-60||p.x>view.right+60||p.y>view.bottom+200)continue;const k=G.skin(s.level,p);if(k)slim(c,s,p,G.slimKinds.has(k)?k:'ledge',view,t)}
  };
})();
