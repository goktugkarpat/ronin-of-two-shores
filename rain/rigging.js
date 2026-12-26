/* The traversal kit as it looks: lines, lanterns, wheels, birds and steam.
   Heavy ornament is painted once into small sheets, only the motion is live. */
(() => {
  'use strict';
  const {sin,cos,abs,min,max,PI,floor,ceil,hypot,atan2}=Math,TAU=2*PI;
  const P=window.RainParkour;
  const rnd=i=>{const a=sin(i*91.17+2.3)*43758.55;return a-floor(a)};
  const sat=v=>v<0?0:v>1?1:v,ease=u=>{u=sat(u);return u*u*(3-2*u)};
  const NIGHT='#0a1322',IRON='#1c2a3d',STEEL='#5c7186',BRASS='#d9a55a',GOLD='#ffd88c',RED='#b8303c',ICE='#7df3ff';
  const sheets=new Map();
  // The painted swatches decode after start. Until then a sheet is provisional.
  let inked=false;
  window.RainGround?.materials?.then?.(()=>{inked=true;sheets.clear()});
  const skins={
    ladder:['tahta',.5],ratline:['tahta',.55],pegs:['tahta',.5],knots:['tahta',.4],pipe:['kursun',.4],mast:['kursun',.4],stack:['tugla',.35],
    dervish:['tas',.3],tennure:['mermer',.34],disc:['mermer',.3],girder:['kursun',.5],portal:['tas',.55],slats:['kursun',.45],
    counter:['tahta',.35],wheel:['tahta',.6],post:['tahta',.6],cloth:['tas',.34],mosaic:['mermer',.16],waterbag:['tas',.22],
    lifter:['kursun',.4],wing:['kursun',.42],body:['kursun',.42],courier:['kursun',.4],frame:['kursun',.45],pane:['kiremit',.0]
  };
  // One last pass ties every sheet to the painted street: material grain, soot,
  // rain run-off, blue night from above and lamp light from below right.
  function season(a,w,h,density,key){
    const k=window.RainGround?.kit,[mat,power]=skins[/^[a-z]+/i.exec(key)[0].replace(/\d.*$/,'')]||[];
    if(!k||!mat)return;
    const c=a.getContext('2d'),mask=document.createElement('canvas');mask.width=a.width;mask.height=a.height;mask.getContext('2d').drawImage(a,0,0);
    c.save();c.setTransform(density,0,0,density,0,0);
    if(power){c.globalCompositeOperation='overlay';c.globalAlpha=power;k.tex(c,mat,0,0,w,h,mat==='tahta'?150:210,key.length,0)}
    c.globalAlpha=1;c.globalCompositeOperation='multiply';c.fillStyle=ramp(c,0,0,w*.25,h,'#d2d8ea','#e4dfe2','#b9b4c6');c.fillRect(0,0,w,h);
    c.globalCompositeOperation='source-over';c.fillStyle=ramp(c,0,0,w,h,'#8fc4ff24','#00000000','#00000000','#ff9d4a2e');c.fillRect(0,0,w,h);
    c.globalCompositeOperation='destination-in';c.setTransform(1,0,0,1,0,0);c.drawImage(mask,0,0);c.restore();
    c.save();c.setTransform(density,0,0,density,0,0);k.grit(c,0,0,w,h,key.length*31,.9);c.restore();
  }
  function bake(key,w,h,paint,density=2){
    let a=sheets.get(key);if(a)return a;
    a=document.createElement('canvas');a.width=ceil(w*density);a.height=ceil(h*density);
    const c=a.getContext('2d',window.RainPaintOptions);c.scale(density,density);c.lineCap=c.lineJoin='round';
    paint(c,w,h);if(inked)season(a,w,h,density,key);sheets.set(key,a);return a;
  }
  const tex=(c,...a)=>window.RainGround?.kit?.tex(c,...a);
  const path=d=>new Path2D(d);
  const fill=(c,col,d)=>{c.fillStyle=col;c.fill(typeof d==='string'?path(d):d)};
  const ink=(c,col,w,d)=>{c.strokeStyle=col;c.lineWidth=w;c.stroke(typeof d==='string'?path(d):d)};
  const line=(c,x,y,X,Y,w,col)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()};
  const disc=(c,x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
  function ramp(c,x,y,X,Y,...stops){const g=c.createLinearGradient(x,y,X,Y);stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g}
  // Halos are sheets as well, tinted once per colour.
  function glow(c,x,y,r,col,a=1){
    if(a<=0)return;
    const g=bake('halo'+col,64,64,k=>{
      const q=k.createRadialGradient(32,32,0,32,32,32);
      q.addColorStop(0,col);q.addColorStop(.35,col+'55');q.addColorStop(1,col+'00');k.fillStyle=q;k.fillRect(0,0,64,64);
    },1);
    const old=c.globalAlpha;c.globalAlpha=old*a;c.drawImage(g,x-r,y-r,r*2,r*2);c.globalAlpha=old;
  }
  function wire(c,x,y,X,Y,w=3,shine='#7f8ea0'){line(c,x,y,X,Y,w+1.6,NIGHT);line(c,x-.6,y,X-.6,Y,max(.8,w*.32),shine)}

  /* ---- lines ---- */
  const cloths=[
    ['#b9343e','#f0c987','kilim'],['#e9e0cc','#8fa3b5','shirt'],['#2f7f8d','#d7f0e6','towel'],['#d8903a','#6f2030','kilim'],
    ['#e6e8ee','#b03a48','sheet'],['#40538c','#cfe0ff','shirt'],['#7a2f56','#f3c6a0','salvar'],['#5a8a5c','#f1e7bd','towel']
  ];
  function cloth(i){
    const [a,b,type]=cloths[i%cloths.length];
    return bake('cloth'+i%cloths.length,58,78,c=>{
      const g=ramp(c,0,0,58,0,a,b==='#f0c987'?'#d14a4b':a,NIGHT+'');
      const shape=type==='shirt'?'M8 4L22 3Q29 9 36 3L50 4L56 24L46 28L45 62L13 62L12 28L2 24Z':
        type==='salvar'?'M11 4H47L51 40L45 70L33 70L30 40L26 70L13 70L7 40Z':'M6 4H52L50 70Q40 74 29 70Q18 66 8 71Z';
      fill(c,a,shape);
      c.save();c.clip(path(shape));
      if(type==='kilim'){
        for(let y=8;y<72;y+=16){box(c,0,y,58,3,b);for(let x=-2;x<60;x+=12)fill(c,b,`M${x} ${y+9.5}l6 -4l6 4l-6 4Z`)}
      }else if(type==='towel'||type==='sheet'){box(c,0,52,58,4,b);box(c,0,60,58,2,b)}
      else{c.globalAlpha=.6;ink(c,b,1.4,'M29 9V60M20 20Q22 40 17 60M40 20Q37 42 42 62');c.globalAlpha=1}
      c.fillStyle=ramp(c,0,0,58,0,'#ffffff30','#ffffff00','#00091a66');c.fillRect(0,0,58,78);
      c.fillStyle=ramp(c,0,0,0,74,'#00000000','#04102277');c.fillRect(0,0,58,78);
      c.restore();ink(c,NIGHT,2,shape);
      for(const x of [13,45]){fill(c,BRASS,`M${x-2.4} 0H${x+2.4}V10H${x-2.4}Z`);ink(c,NIGHT,1,`M${x-2.4} 0H${x+2.4}V10H${x-2.4}Z`)}
    });
  }
  const box=(c,x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const mast=()=>bake('mast',44,70,c=>{
    // Cast bracket and sheave where every line is made fast.
    fill(c,IRON,'M16 26H28V70H16Z');fill(c,'#31455c','M17 26H21V70H17Z');
    disc(c,22,20,16,NIGHT);disc(c,22,20,13.4,'#7a4c2c');disc(c,22,20,10.6,BRASS);disc(c,20,17,6,'#ffe2a0');disc(c,22,20,4.2,NIGHT);
    for(let i=0;i<6;i++)disc(c,22+7.6*cos(i*PI/3),20+7.6*sin(i*PI/3),1.1,'#6b3f22');
    ink(c,'#3f556d',1.4,'M27 34V68');
  });
  /* Everything that hangs is made fast to something: a pole on the roof below,
     the deck above, a vault, or a tethered lifting drone over open water. */
  const roots=new WeakMap();
  function rootOf(s,q,x,y){
    let m=roots.get(q);if(!m)roots.set(q,m={});
    const key=x|0;if(m[key])return m[key];
    let under=null,over=null;
    for(const b of s.level.platforms){
      if(x<b.x+4||x>b.x+b.w-4)continue;
      const top=P.deckY(b,x);
      if(top>y+30&&top<y+430&&(!under||top<under.y))under={b,y:top};
      const foot=b.y+(b.solid||(b.thin?34:0));
      if((b.solid||b.thin)&&foot<y-6&&foot>y-420&&(!over||foot>over.y))over={b,y:foot};
    }
    const i=+String(s.level.id).split('-')[1]||0,vault=i===10||i===12;
    return m[key]=over?{type:'deck',y:over.y}:under?{type:'post',y:under.y}:vault?{type:'vault',y:y-900}:{type:'drone',y};
  }
  const postTile=()=>bake('post',22,96,c=>{
    c.fillStyle=ramp(c,3,0,19,0,'#2a2030','#8a5c40','#cf9564','#6a4538','#1d1728');c.fillRect(3,0,16,96);
    fill(c,'#141d2c','M1 30H21V39H1Z');box(c,2,31,18,1.6,'#7f93a6');
    // A data line clipped along the timber.
    ink(c,'#0a1322',3.4,'M6 0Q4 24 7 48T6 96');ink(c,'#1d6f86',1.3,'M5.500 0Q3.500 24 6.500 48T5.500 96');
    ink(c,'#0d0b14aa',1,'M12 2V28M15 42V92M10 48V80');
  });
  const lifter=()=>bake('lifter',150,54,c=>{
    line(c,14,16,136,16,7,'#0a1322');line(c,16,15,134,15,3.4,'#7b93a9');
    for(const x of [15,135]){fill(c,'#0a1322',`M${x-8} 8h16v18h-16Z`);fill(c,'#6b2c3a',`M${x-6} 10h12v14h-12Z`);box(c,x-6,10,12,2,'#d98a5e')}
    fill(c,'#0a1322','M44 6H106L118 24L104 42H46L32 24Z');fill(c,ramp(c,0,6,0,42,'#a9bdcc','#566e88','#26364c'),'M46 9H104L114 24L102 39H48L36 24Z');
    fill(c,'#8c2f3d','M58 9H92L88 20H62Z');ink(c,'#d9a55a',1.4,'M40 30H110');
    fill(c,'#0a1322','M66 26H84V52H66Z');fill(c,'#8a5c38','M69 28H81V50H69Z');box(c,69,30,12,2,'#e8b980');
    for(const x of [50,100])disc(c,x,25,3,'#7df3ff');
  });
  function mount(c,s,q,x,y,t){
    const m=rootOf(s,q,x,y);
    if(m.type==='post'){
      const a=postTile();
      for(let v=y-26;v<m.y;v+=96){const h=min(96,m.y-v);c.drawImage(a,0,0,44,h*2,x-11,v,22,h)}
      // Iron shoe, wedge stones and a stay wire into the roof.
      fill(c,'#0a1322',`M${x-20} ${m.y+3}L${x-14} ${m.y-15}H${x+14}L${x+20} ${m.y+3}Z`);fill(c,'#3c4c60',`M${x-16} ${m.y+1}L${x-11} ${m.y-12}H${x+11}L${x+16} ${m.y+1}Z`);line(c,x-10,m.y-11,x+10,m.y-11,1.2,'#a4b9c8');
      line(c,x-8,y+6,x-46,m.y,2,'#0a1322');line(c,x-8,y+5,x-46,m.y-1,.8,'#71859a');
      disc(c,x+9,y+34,2.2,'#7df3ff');glow(c,x+9,y+34,15,'#6defff',.5+.4*sin(t*2.4+x));
    }else if(m.type==='drone'){
      const by=y-50+2*sin(t*1.9+x);
      wire(c,x,by+20,x,y-6,3);
      for(const d of [-60,60]){c.globalAlpha=.34;c.beginPath();c.ellipse(x+d,by-22,36*abs(sin(t*37+d))+9,3,0,0,TAU);c.fillStyle='#cfe8f6';c.fill();c.globalAlpha=1}
      c.drawImage(lifter(),x-75,by-28,150,54);
      glow(c,x-25,by-3,20,'#6defff',.7);glow(c,x+25,by-3,20,'#6defff',.7);glow(c,x+60,by-12,18,'#ff5a4d',max(0,sin(t*5+x)));
    }else wire(c,x,m.y-(m.type==='deck'?6:0),x,y-8,4);
  }

  /* ---- pendulums ---- */
  const lamp=()=>bake('mosaic',92,118,c=>{
    // A bazaar lamp: brass collar, coloured glass set in lead, and a grab ring.
    fill(c,BRASS,'M38 0H54L58 12H34Z');ink(c,NIGHT,1.6,'M38 0H54L58 12H34Z');
    const body='M34 12Q6 24 6 52Q8 84 46 94Q84 84 86 52Q86 24 58 12Z';
    fill(c,'#41150f',body);c.save();c.clip(path(body));
    const cols=['#ff8a3d','#ffcf5d','#3fd0d4','#ff5a4c','#ffe7a0','#2f8fc4'];
    for(let r=0;r<6;r++)for(let i=0;i<10;i++){
      const a=(i+(r%2)*.5)*TAU/10,cy=20+r*13.4,w=8+34*Math.sqrt(max(0,1-((cy-52)/46)**2));
      const x=46+cos(a)*w;if(sin(a)<-.1)continue;
      const q=5.6*(1-.4*abs(cos(a)));
      fill(c,cols[(i*2+r*3)%6],`M${x} ${cy-5.6}L${x+q} ${cy}L${x} ${cy+5.6}L${x-q} ${cy}Z`);
      ink(c,'#2a0c0a',1,`M${x} ${cy-5.6}L${x+q} ${cy}L${x} ${cy+5.6}L${x-q} ${cy}Z`);
    }
    const g=c.createRadialGradient(42,50,2,46,52,44);g.addColorStop(0,'#fff6c099');g.addColorStop(.3,'#ffb74a3c');g.addColorStop(1,'#5a100800');
    c.fillStyle=g;c.fillRect(0,0,92,118);c.restore();
    ink(c,NIGHT,2.4,body);ink(c,'#f3c67a',1.2,'M12 40Q46 50 80 40M10 64Q46 78 82 64');
    fill(c,BRASS,'M38 92H54L50 101H42Z');ink(c,NIGHT,1.3,'M38 92H54L50 101H42Z');
    ink(c,NIGHT,5,'M46 101V104M36 110A10 7 0 1 0 56 110A10 7 0 1 0 36 110');
    ink(c,GOLD,2.6,'M46 101V104M36 110A10 7 0 1 0 56 110A10 7 0 1 0 36 110');
  });
  const chainTile=()=>bake('chain',16,34,c=>{
    for(const y of [1,18]){ink(c,NIGHT,5,`M8 ${y}q5 0 5 7t-5 7t-5 -7t5 -7`);ink(c,'#8795a4',2.4,`M8 ${y}q5 0 5 7t-5 7t-5 -7t5 -7`);ink(c,'#dfe9f0',.9,`M5.4 ${y+3}q-1 3 0 7`)}
    ink(c,NIGHT,5,'M8 13V20M8 30V34');ink(c,'#6b7a8a',2.6,'M8 13V20M8 30V34M8 0V2');
  });
  function links(c,x,y,X,Y){
    const d=hypot(X-x,Y-y),a=atan2(Y-y,X-x)-PI/2;
    c.save();c.translate(x,y);c.rotate(a);
    for(let q=0;q<d;q+=34){const h=min(34,d-q);c.drawImage(chainTile(),0,0,32,h*2,-8,q,16,h)}
    c.restore();
  }
  function swing(c,q,s,t){
    const held=s.p.park?.item===q,r=held?s.p.park.r:q.len,[bx,by]=P.bob(q,q.len);
    if(q.kind==='bar'){
      // Brass trapeze seen end on, between two lines of rope.
      mount(c,s,q,q.x,q.y-64,t);
      for(const d of [-13,13])wire(c,q.x,q.y-66,q.x+d,q.y,3,'#c9ad7c');
      line(c,q.x-26,q.y,q.x+26,q.y,11,NIGHT);line(c,q.x-25,q.y,q.x+25,q.y,7,'#9b5e31');line(c,q.x-24,q.y-1.8,q.x+24,q.y-1.8,2,GOLD);
      for(const d of [-13,13]){disc(c,q.x+d,q.y,6.4,NIGHT);disc(c,q.x+d,q.y,4.3,RED)}
      glow(c,q.x,q.y,34,'#ffc46b',held?.7:.34+.12*sin(t*3+q.x));return;
    }
    mount(c,s,q,q.x,q.y,t);c.drawImage(mast(),q.x-15,q.y-14,30,48);
    if(q.kind==='silk'){
      // Two bolts of cloth twisted together. Weight pulls the top half taut;
      // the free tail trails behind the swing and ripples in the wind.
      const gx=held?s.p.poseGrip?.x??bx:bx,gy=held?s.p.poseGrip?.y??by:by,n=22,k=held?r/q.len:1;
      const spine=u=>{
        const m=min(1,u/k),tail=max(0,u-k)*q.len+(u>=1?0:0);
        const x=q.x+(gx-q.x)*m+(held?0:7*sin(PI*m)*sin(t*1.8+q.x)),y=q.y+(gy-q.y)*m;
        const w=min(1,max(0,u-(held?k:.72))*2.2);
        return[x-26*q.omega*w*w+10*w*sin(t*3.4-u*9),y+tail];
      };
      for(const [side,col,hi] of [[-1,'#7c1a2c','#a52f42'],[1,'#c0283a','#f0695f']]){
        const L=[],R=[];
        for(let i=0;i<=n;i++){
          const u=i/n*1.22,[x,y]=spine(u),pinch=held?.45+.55*min(1,abs(u-k)*7):1;
          const w=(4+6*min(1,u*u)*(u>1?1.6-u*.6:1))*pinch*(1+.24*sin(u*17+side*1.5+t*1.4)),off=side*(2.4+3.4*sin(u*13+t*.9))*pinch;
          L.push([x+off-w,y]);R.push([x+off+w,y]);
        }
        c.beginPath();L.forEach((v,i)=>i?c.lineTo(v[0],v[1]):c.moveTo(v[0],v[1]));
        c.lineTo((L[n][0]+R[n][0])/2,L[n][1]+15);for(let i=n;i>=0;i--)c.lineTo(R[i][0],R[i][1]);c.closePath();
        c.lineWidth=2.4;c.strokeStyle=NIGHT;c.stroke();c.fillStyle=col;c.fill();
        c.lineWidth=1.8;c.strokeStyle=hi;c.beginPath();L.forEach((v,i)=>{const x=v[0]+(R[i][0]-v[0])*(.34+.2*sin(i*.7));i?c.lineTo(x,v[1]):c.moveTo(x,v[1])});c.stroke();
        c.lineWidth=1.2;c.strokeStyle='#e5b35f';c.beginPath();R.forEach((v,i)=>i?c.lineTo(v[0]-1.4,v[1]):c.moveTo(v[0]-1.4,v[1]));c.stroke();
      }
      return;
    }
    if(q.kind==='rope'){
      line(c,q.x,q.y,bx,by,9,NIGHT);line(c,q.x,q.y,bx,by,6,'#b18f5b');
      // Laid strands: one lit ridge and the slant of the twist, no stitches.
      const L=hypot(bx-q.x,by-q.y);c.save();c.translate(q.x,q.y);c.rotate(atan2(by-q.y,bx-q.x));c.lineCap='round';
      c.beginPath();for(let v=5;v<L-6;v+=7){c.moveTo(v-3,2.2);c.lineTo(v+3,-2.2)}c.strokeStyle='#6e4f2c';c.lineWidth=1.5;c.stroke();
      c.restore();line(c,q.x-1.4,q.y,bx-1.4,by,1.1,'#f0d7a1');
      disc(c,bx,by,9,NIGHT);disc(c,bx,by,7,'#8c6a3d');line(c,bx,by,bx-14*q.omega,by+26,5,'#b18f5b');return;
    }
    links(c,q.x,q.y+18,bx,by-(q.kind==='lantern'?96*cos(q.theta):0));
    if(q.kind==='lantern'){
      c.save();c.translate(q.x,q.y);c.rotate(-q.theta);
      c.drawImage(lamp(),-46,q.len-112,92,118);c.restore();
      const [lx,ly]=P.bob(q,q.len-62),k=.85+.12*sin(t*5+q.x)+.05*sin(t*13);
      glow(c,lx,ly,140*k,'#ff9a3d',.42);glow(c,lx,ly,30,'#ffe3a0',.38);
    }else{
      ink(c,NIGHT,9,`M${bx} ${by-26}V${by-8}q0 14 -12 12q-9 -2 -7 -11`);ink(c,'#8b9cad',5,`M${bx} ${by-26}V${by-8}q0 14 -12 12q-9 -2 -7 -11`);
      ink(c,'#eef6fa',1.4,`M${bx-1.4} ${by-24}V${by-8}`);disc(c,bx,by-30,8,NIGHT);disc(c,bx,by-30,6,RED);
    }
  }

  /* ---- the light tether ----
     An anchor is a working part of the street: a sign arm, a lamp's neck, a
     crane block, a cargo drone, a ring in a vault. Its own small lamp sleeps
     until the cord can reach it, then takes the colour of the district. */
  const tint=s=>window.RainUnity?.palette?.(s.index)||{neon:'#5fe3f0',second:'#ff5a5f'};
  const armSheet=()=>bake('frame-arm',96,46,c=>{
    // Wrought bracket reaching right: scroll, conduit and a cast collar.
    ink(c,'#0a1322',8,'M2 10H86M4 40Q34 38 52 12');ink(c,'#6d879e',4.6,'M2 10H86M4 40Q34 38 52 12');
    ink(c,'#0a1322',4.4,'M22 12Q22 27 33 26Q41 24 38 17Q33 14 31 20');ink(c,'#4a6077',2.2,'M22 12Q22 27 33 26Q41 24 38 17Q33 14 31 20');
    ink(c,'#a8bcca',1,'M3 8.500H85');ink(c,'#0a1322',3.2,'M2 4Q40 0 84 5');ink(c,'#1f7f92',1.2,'M2 4Q40 0 84 5');
    box(c,0,3,8,40,'#0a1322');box(c,1.5,4.5,5,37,'#586d82');disc(c,4,10,1.4,BRASS);disc(c,4,36,1.4,BRASS);
    fill(c,'#0a1322','M80 3h14v14h-14Z');fill(c,'#7a4c2c','M82 5h10v10h-10Z');box(c,82,5,10,1.5,'#e3b071');
  });
  const eye=()=>bake('mast-eye',48,62,c=>{
    // Cast cage around a glass core, with the grab ring below.
    fill(c,'#0a1322','M17 2H31L34 11H14Z');fill(c,ramp(c,14,0,34,0,'#4b2d25','#c38a50','#4a2b25'),'M19 4H29L31 10H17Z');
    fill(c,'#0a1322','M13 11H35L38 32Q31 42 24 43Q17 42 10 32Z');fill(c,'#122c3e','M15.500 13.500H32.500L35 31Q30 39 24 40Q18 39 13 31Z');
    ink(c,'#0a1322',3.6,'M19 12Q15 28 22 42M29 12Q33 28 26 42M11.500 26H36.500');ink(c,'#dda163',1.8,'M19 12Q15 28 22 42M29 12Q33 28 26 42M11.500 26H36.500');
    ink(c,'#0a1322',6.4,'M24 43V46M16 52A8 7 0 1 0 32 52A8 7 0 1 0 16 52');ink(c,'#7f93a6',3,'M24 43V46M16 52A8 7 0 1 0 32 52A8 7 0 1 0 16 52');ink(c,'#e2edf2',1,'M18 48.500Q24 44 30 48.500');
  },3);
  const block=()=>bake('mast-block',56,78,c=>{
    fill(c,'#0a1322','M8 4H48L51 34Q40 44 28 44Q16 44 5 34Z');fill(c,ramp(c,6,0,50,0,'#5a2a1f','#c5793a','#7d4427','#351a1c'),'M11 7H45L48 33Q38 41 28 41Q18 41 8 33Z');
    c.save();c.clip(path('M11 7H45L48 33Q38 41 28 41Q18 41 8 33Z'));for(let i=-40;i<60;i+=17)fill(c,'#14161f',`M${i} 44l9 0l22 -14l-9 0Z`);c.restore();
    disc(c,28,20,9,'#0a1322');disc(c,28,20,6.6,'#6b7f92');disc(c,28,20,2.4,'#0a1322');
    ink(c,'#0a1322',9,'M28 43V52Q41 57 36 67Q29 76 20 68');ink(c,'#74899c',5,'M28 43V52Q41 57 36 67Q29 76 20 68');ink(c,'#dfeaf0',1.3,'M26.500 44V53Q38 58 34 66');
  },3);
  function styleOf(s,h){
    if(h.style)return h.style;
    const m=rootOf(s,h,h.x,h.y),n=floor(rnd(h.x*.37+s.index)*4);
    let k={neon:'arm',lamp:'arm',crane:'block',drone:'lift',beam:'ring'}[h.skin]||(m.type==='deck'||m.type==='vault'?'ring':['arm','lift','arm','block'][n]);
    if((k==='ring')&&m.type==='drone')k='lift';
    return h.style=k;
  }
  function anchor(c,s,h,t){
    const p=s.p,live=s.nearHook===h,held=p.hook?.anchor===h,near=sat(1.5-hypot(h.x-p.x,h.y-p.y+80)/640),k=styleOf(s,h),{neon}=tint(s),x=h.x,y=h.y;
    if(k==='arm'){
      // A pole planted in the roof or driven into the bed below carries the arm.
      const m=rootOf(s,h,x,y),side=rnd(x)>.5?1:-1,px=x-side*72,foot=m.type==='post'?m.y:900,a=postTile();
      let floorY=foot;for(const b of s.level.platforms)if(!b.thin&&px>b.x+6&&px<b.x+b.w-6){const v=P.deckY(b,px);if(v>y)floorY=min(floorY,v)}
      for(let v=y-64;v<floorY;v+=96){const q=min(96,floorY-v);c.drawImage(a,0,0,a.width,q*2,px-11,v,22,q)}
      if(floorY<900){fill(c,'#0a1322',`M${px-20} ${floorY+3}L${px-14} ${floorY-15}H${px+14}L${px+20} ${floorY+3}Z`);fill(c,'#3c4c60',`M${px-16} ${floorY+1}L${px-11} ${floorY-12}H${px+11}L${px+16} ${floorY+1}Z`)}
      c.save();c.translate(px,y-50);c.scale(side,1);c.drawImage(armSheet(),2,-9,96,46);c.restore();
      line(c,x,y-36,x,y-22,3.4,'#0a1322');line(c,x,y-36,x,y-22,1.4,'#7f93a6');
      sign(c,s,px,y,side,t,near);
    }else if(k==='lift'||k==='block'&&rootOf(s,h,x,y).type!=='deck')mount(c,s,h,x,y-24,t);
    else{const top=rootOf(s,h,x,y).type==='deck'?rootOf(s,h,x,y).y:y-900;links(c,x,max(top,y-640),x,y-22)}
    if(k==='block')c.drawImage(block(),x-28,y-50,56,78);else c.drawImage(eye(),x-33,y-34,66,85);
    // Asleep it is one more warm street light. In range the lamp and the metal
    // that carries it burn in the district's neon. No ring, no marker.
    const core=y+(k==='block'?-30:2);let w=h.wake??0;
    w=h.wake=w+((live||held?1:near*.3)-w)*min(1,max(0,t-(h.wokeAt??t))*14);h.wokeAt=t;
    c.save();c.globalCompositeOperation='lighter';
    glow(c,x,core,58,'#ffb45a',.85*(1-w));glow(c,x,core,60+70*w,neon,w);glow(c,x,core,30+22*w,neon,w);
    disc(c,x,core,5+4*w,w>.4?'#e4ffff':'#ffdf9e');
    if(w>.05){
      let d=k==='block'?`M${x-17} ${y-43}H${x+17}L${x+20} ${y-17}Q${x} ${y-3} ${x-20} ${y-17}ZM${x} ${y-7}V${y+2}Q${x+13} ${y+7} ${x+8} ${y+17}Q${x+1} ${y+26} ${x-8} ${y+18}`:
        `M${x-15} ${y-19}H${x+15}L${x+19} ${y+10}Q${x} ${y+30} ${x-19} ${y+10}ZM${x-11} ${y+37}A11 9 0 1 0 ${x+11} ${y+37}A11 9 0 1 0 ${x-11} ${y+37}`;
      if(k==='arm'){const e=rnd(x)>.5?1:-1,px=x-e*72;d+=`M${px+e*6} ${y-50}H${x+e*8}M${px+e*8} ${y-20}Q${px+e*38} ${y-22} ${px+e*54} ${y-47}M${px} ${y-58}V${y+34}M${x} ${y-44}V${y-22}`}
      else if(k==='lift')d+=`M${x-60} ${y-84}H${x+60}M${x} ${y-46}V${y-22}`;
      else d+=`M${x} ${y-150}V${y-22}`;
      const q=h.outline||(h.outline=new Path2D(d)),b=w*(.88+.12*sin(t*8));
      c.strokeStyle=neon;c.globalAlpha=b*.26;c.lineWidth=9;c.stroke(q);c.globalAlpha=b;c.lineWidth=2.6;c.stroke(q);c.strokeStyle='#e8ffff';c.lineWidth=1;c.stroke(q);
    }
    c.restore();
  }
  const glyphs=['M0 -30A13 13 0 1 0 9 -8A16 16 0 1 1 0 -30M4 -22h7','M0 -32Q-12 -20 -7 -9Q0 0 7 -9Q12 -20 0 -32M0 -6V8M-9 0Q-2 0 0 7Q2 0 9 0','M-10 -26H10M-10 -12H10M-6 -26V6M6 -26V6','M0 -30V6M-11 -19L0 -30L11 -19M-11 -5L0 -16L11 -5'];
  function sign(c,s,x,y,side,t,near){
    // The small blade sign the pole was put up for.
    const {neon,second}=tint(s),col=rnd(x+3)>.5?neon:second||neon,X=x-side*24,Y=y+26,q=glyphs[floor(rnd(x*.7)*4)];
    line(c,x,Y-34,X,Y-34,4,'#0a1322');line(c,x,Y+20,X,Y+20,4,'#0a1322');
    box(c,X-17,Y-42,34,68,'#0a1322');c.fillStyle='#18263a';c.fillRect(X-15,Y-40,30,64);box(c,X-15,Y-40,30,1.3,'#7b93a8');box(c,X-15,Y-40,1.3,64,'#51677e');
    const flick=sin(t*31+x)>.96?.45:1;
    c.save();c.globalCompositeOperation='lighter';c.translate(X,Y+4);c.globalAlpha=.85*flick;glow(c,0,-12,44,col,.5);ink(c,col,3.2,q);ink(c,'#ffffffb0',1,q);c.restore();
  }
  // A lantern, a messenger drone or a kite: cut it and the air is yours again.
  const kite=()=>bake('cloth-kite',60,70,c=>{
    const d='M30 2L56 26L30 62L4 26Z';fill(c,ramp(c,0,0,60,60,'#c8553f','#8a2438','#46162c'),d);fill(c,'#e2b35e','M30 2L56 26L30 26Z');fill(c,'#1d6f86','M30 62L4 26L30 26Z');
    ink(c,'#2b1526',1.8,'M30 2V62M4 26H56');ink(c,'#0a1322',1.6,d);disc(c,30,26,3,'#7df3ff');
  });
  const paperLamp=()=>bake('cloth-paper',56,78,c=>{
    const d='M16 10H40Q54 34 42 62H14Q2 34 16 10Z';fill(c,ramp(c,0,0,56,0,'#7d2417','#ef8a3b','#ffcf77','#d8602c','#5c1a1c'),d);
    c.save();c.clip(path(d));for(let y=14;y<62;y+=8)ink(c,'#7a2418aa',1.2,`M0 ${y}Q28 ${y+5} 56 ${y}`);ink(c,'#5a1420',2,'M28 24Q18 34 24 43Q28 48 32 43Q38 34 28 24M28 46V56');c.restore();
    ink(c,'#2a1018',1.6,d);fill(c,'#1a1420','M15 5H41V12H15Z');fill(c,'#1a1420','M14 60H42V66H14Z');box(c,16,6,24,1.5,BRASS);box(c,15,61,26,1.5,BRASS);ink(c,'#b8303c',2,'M22 66V76M28 66V78M34 66V75');
  });
  function paper(c,s,q,t){
    const {neon}=tint(s),bob=4*sin(t*1.8+q.x),x=q.x,y=q.y+bob,age=q.cut?t-q.cut:-1;
    if(q.cut){
      if(age>.7)return;
      c.save();const u=age/.7,d=q.dir||1;
      if(q.kind!=='drone')for(const e of [-1,1]){
        // Two clean halves, parted along the stroke.
        const im=q.kind==='kite'?kite():paperLamp(),w=im.width/2,h=im.height/2;
        c.save();c.globalAlpha=1-u*u;c.translate(x+d*(60+e*40)*u,y+e*18*u+240*u*u*(e>0?1:.6));c.rotate(e*1.7*u);c.beginPath();c.moveTo(-60,e*60);c.lineTo(60,e*60);c.lineTo(60,-10);c.lineTo(-60,10);c.closePath();c.clip();c.drawImage(im,-w/2,-h/2,w,h);c.restore();
      }else rubble(c,x-24,y-14,48,26,age,'ice',d,.4);
      c.globalCompositeOperation='lighter';glow(c,x,y,50+90*u,neon,.9*(1-u)**2);
      c.globalAlpha=(1-u)**2;c.strokeStyle='#eaffff';c.lineWidth=2.5*(1-u);c.beginPath();c.ellipse(x,y,18+70*ease(u*1.4),(18+70*ease(u*1.4))*.5,-.3*d,0,TAU);c.stroke();c.restore();return;
    }
    const k=q.bornAt?ease((t-q.bornAt)/.35):1,ready=!s.p.ground&&hypot(x-s.p.x,y-s.p.y+78)<230;
    c.save();c.translate(x,y);c.scale(k,k);
    if(q.kind==='drone'){
      for(const d of [-34,34]){c.globalAlpha=.36;c.beginPath();c.ellipse(d,-17,25*abs(sin(t*39+d))+7,2.6,0,0,TAU);c.fillStyle='#cfe8f6';c.fill();c.globalAlpha=1}
      c.drawImage(lifter(),-45,-19,90,32.4);glow(c,0,3,22,'#ff5a4d',.6+.4*sin(t*7));
    }else if(q.kind==='kite'){
      c.rotate(.16*sin(t*1.4+q.x));c.drawImage(kite(),-30,-32,60,70);
      ink(c,'#0a1322',3,`M0 30Q${12*sin(t*2)} 58 ${-14+8*sin(t*2.4)} 92`);ink(c,'#d9a55a',1.2,`M0 30Q${12*sin(t*2)} 58 ${-14+8*sin(t*2.4)} 92`);
    }else{
      c.rotate(.07*sin(t*1.5+q.x));c.drawImage(paperLamp(),-28,-38,56,78);
      c.globalCompositeOperation='lighter';glow(c,0,2,64,'#ff9a3d',.6+.1*sin(t*6+q.x));glow(c,0,6,24,'#ffe3a0',.5);
    }
    if(ready){c.globalCompositeOperation='lighter';glow(c,0,0,50,neon,.45+.2*sin(t*12))}
    c.restore();
  }

  /* ---- climbs ---- */
  const climbTile={
    ladder:()=>bake('ladder',44,48,c=>{
      for(const x of [6,38]){line(c,x,0,x,48,7,NIGHT);line(c,x,0,x,48,4.2,'#4d6277');line(c,x-1.2,0,x-1.2,48,1.2,'#a9bccb')}
      for(const y of [10,34]){line(c,5,y,39,y,7,NIGHT);line(c,6,y,38,y,4,'#8a5a34');line(c,7,y-1.3,37,y-1.3,1.3,'#e8b374')}
    }),
    mast:()=>bake('ratline',56,60,c=>{
      c.fillStyle=ramp(c,19,0,37,0,'#3a2217','#a8693b','#6d4024','#2a1710');c.fillRect(19,0,18,60);ink(c,NIGHT,1.6,'M19 0V60M37 0V60');
      ink(c,'#d9a56a55',1,'M24 0V60M29 0V60');
      for(const y of [14,44]){line(c,8,y,48,y,8,NIGHT);line(c,9,y,47,y,4.6,'#8d572f');line(c,10,y-1.4,46,y-1.4,1.2,'#f2c58d');line(c,18,y-6,38,y+6,2,'#d8bd8a');line(c,38,y-6,18,y+6,2,'#a98b5d')}
    }),
    pipe:()=>bake('pipe',36,64,c=>{
      c.fillStyle=ramp(c,9,0,27,0,'#43261b','#c9774a','#ffbf8c','#a1552f','#2d1712');c.fillRect(9,0,18,64);ink(c,NIGHT,1.8,'M9 0V64M27 0V64');
      fill(c,IRON,'M3 24H33V33H3Z');line(c,4,26,32,26,1.4,'#7990a5');disc(c,7,28.5,1.8,BRASS);disc(c,29,28.5,1.8,BRASS);
      ink(c,'#4fae9b88',2,'M12 40Q14 50 11 60M24 6Q22 14 25 20');
    }),
    ivy:()=>bake('ivy',58,72,c=>{
      ink(c,'#1c2b20',4,'M28 0Q20 20 30 38T27 72M36 0Q40 26 33 46T38 72');
      for(let i=0;i<26;i++){
        const x=10+rnd(i)*38,y=(i*2.8+rnd(i+9)*6)%72,r=5+4*rnd(i+3),a=rnd(i+5)*6;
        c.save();c.translate(x,y);c.rotate(a);fill(c,NIGHT,`M0 ${-r-1.3}Q${r+1.3} 0 0 ${r+1.3}Q${-r-1.3} 0 0 ${-r-1.3}Z`);
        fill(c,['#2f6b45','#3f8a56','#1f5138','#62a860'][i%4],`M0 ${-r}Q${r} 0 0 ${r}Q${-r} 0 0 ${-r}Z`);line(c,0,-r+2,0,r-2,.8,'#bfe6a055');c.restore();
      }
    }),
    minaret:()=>bake('pegs',44,56,c=>{
      for(const [x,y] of [[8,12],[36,40]]){line(c,x-6,y,x+6,y,8,NIGHT);line(c,x-5,y,x+5,y,4.4,'#a8763f');line(c,x-4,y-1.4,x+4,y-1.4,1.2,GOLD)}
    }),
    rope:()=>bake('knots',20,54,c=>{
      line(c,10,0,10,54,9,NIGHT);line(c,10,0,10,54,6,'#b18f5b');for(let y=2;y<54;y+=6)line(c,8,y+3,12,y,1.4,'#f1d8a2');
      disc(c,10,27,8.4,NIGHT);disc(c,10,27,6.4,'#8c6a3d');line(c,6,25,14,29,1.6,'#e6c98d');
    })
  };
  climbTile.chain=()=>bake('chain2',28,68,c=>{c.scale(1.75,2);c.drawImage(chainTile(),0,0,16,34)});
  function climb(c,q,s,t,cam,top,foot){
    const tile=climbTile[q.kind]||climbTile.ladder,a=tile(),w=a.width/2,h=a.height/2;
    const open=q.folded?(q.openAt?ease((t-q.openAt)/.45):0):1;
    const y0=q.yTop-(q.kind==='ladder'?6:q.auto?0:2),y1=q.yTop+(q.yBottom-q.yTop)*max(open,.0);
    if(q.auto&&!q.rigged){mount(c,s,q,q.x,q.yTop,t);if(q.kind!=='mast')c.drawImage(mast(),q.x-15,q.yTop-16,30,48)}
    const held=s.p.park?.item===q,sway=q.auto&&q.kind!=='mast'?(held?2:4)*sin(t*1.7+q.x):0;
    // Rungs beside a minaret stand on iron arms let into its slimmer shaft.
    if(q.kind==='minaret'){
      if(q.shaft===undefined){const b=s.level.platforms.find(b=>b.kind==='minaret'&&b.x<q.x+90&&b.x+b.w>q.x-90);q.shaft=b?b.x+b.w/2-(b.x+b.w/2>q.x?1:-1)*44:null}
      if(q.shaft!==null)for(let y=y0+max(0,floor((top-y0)/28))*28;y<min(y1,foot);y+=28){line(c,q.x,y+12,q.shaft,y+12,6,NIGHT);line(c,q.x,y+11.4,q.shaft,y+11.4,3,'#5d5148');line(c,q.x,y+10.5,q.shaft,y+10.5,.9,'#d9a86e')}
    }
    // A drainpipe runs on down past the last grip.
    if(q.kind==='pipe')for(let y=y1;y<foot;y+=h)c.drawImage(a,0,0,a.width,h*2,q.x-w/2,y,w,h);
    for(let y=y0+max(0,floor((top-y0)/h))*h;y<min(y1,foot);y+=h){
      const k=min(h,y1-y),u=(y-y0)/(q.yBottom-q.yTop);
      c.drawImage(a,0,0,a.width,k*2,q.x-w/2+sway*u,y,w,k);
    }
    if(q.kind==='ladder'){
      // Curved handrails over the edge make the way down obvious.
      const e='M-16 0V-30Q-16 -42 -26 -42M16 0V-30Q16 -42 26 -42';
      c.save();c.translate(q.x,q.yTop);ink(c,NIGHT,7,e);ink(c,'#8a5a34',4,e);ink(c,'#ffd79c',1.1,e);c.restore();
      if(open<1){
        c.save();c.translate(q.x,y1+10);disc(c,0,0,17,NIGHT);disc(c,0,0,14,'#8a5a34');disc(c,0,0,9,NIGHT);disc(c,0,0,6,'#4d6277');c.restore();
        if(!q.openAt)glow(c,q.x,q.yTop-10,46,'#ffd27a',.5+.25*sin(t*4));
      }
    }
  }

  /* ---- wheels, chains and the spinning dancer ---- */
  const dervish=()=>bake('dervish',110,150,c=>{
    // A music-box automaton: ivory wool over brass joints, in a tall felt hat.
    const wool=()=>ramp(c,26,0,86,0,'#6f7486','#cfc6b4','#f7eedb','#b7ac9f','#4d5268');
    const arms='M43 60Q20 44 25 13M67 60Q90 44 85 13';
    ink(c,NIGHT,14,arms);ink(c,'#77788a',10,arms);ink(c,'#d8cfbd',7,arms);ink(c,'#fff8e6',1.8,'M40 56Q22 40 26 16M70 56Q88 40 84 16');
    for(const x of [25,85]){disc(c,x,11,7,NIGHT);disc(c,x,11,5.2,'#9c5d2c');disc(c,x-1.4,9.6,2.6,GOLD);ink(c,BRASS,2.4,`M${x-6} 19Q${x} 22 ${x+6} 19`)}
    const body='M40 55Q55 46 70 55L74 90Q55 98 36 90Z';
    fill(c,wool(),body);ink(c,NIGHT,2.2,body);
    ink(c,'#6e6675',1.3,'M50 58Q53 74 49 88M60 58Q57 74 61 88M44 62Q46 76 42 88');
    fill(c,ramp(c,36,0,74,0,'#4a1220','#b23446','#5d1727'),'M36 81Q55 91 74 81L75 92Q55 101 35 92Z');ink(c,NIGHT,1.4,'M36 81Q55 91 74 81L75 92Q55 101 35 92Z');ink(c,GOLD,1.2,'M37 84Q55 93.500 73 84');
    ink(c,'#d9a55a',1.6,'M47 54L55 66L63 54');
    disc(c,55,41,11.4,NIGHT);c.fillStyle=ramp(c,46,34,64,48,'#f0b98a','#b3713f','#5b3020');c.beginPath();c.arc(55,41,9.4,0,TAU);c.fill();
    ink(c,NIGHT,1.4,'M49 41q2.500 1.600 4.600 0M57 41q2.500 1.600 4.600 0');
    fill(c,'#33211a','M46 43Q48 55 55 57Q62 55 64 43Q60 49 55 48Q50 49 46 43Z');
    fill(c,NIGHT,'M43 36L46.500 2Q55 -1 63.500 2L67 36Q55 41 43 36Z');fill(c,ramp(c,45,0,66,0,'#55331f','#c08a58','#7b4d2e','#331c14'),'M45.500 34L49 4.500Q55 2 61 4.500L64.500 34Q55 38 45.500 34Z');
    ink(c,'#f0c08c66',1.4,'M51 8L49.500 32');
  });
  const skirt=()=>bake('tennure',200,92,c=>{
    const d='M82 2Q62 38 3 74Q30 92 100 90Q170 92 197 74Q138 38 118 2Q100 8 82 2Z';
    fill(c,ramp(c,0,0,200,0,'#5e6680','#b7b2ad','#fbf3e2','#e2d8c6','#8d8c97','#4a5270'),d);
    c.save();c.clip(path(d));
    c.fillStyle=ramp(c,0,0,0,92,'#1a203a88','#00000000','#00000000','#2a304c77');c.fillRect(0,0,200,92);
    c.lineWidth=9;c.strokeStyle='#d6a65a';c.stroke(path('M3 74Q30 92 100 90Q170 92 197 74'));c.lineWidth=2;c.strokeStyle='#8d2436';c.stroke(path('M10 68Q36 85 100 83Q164 85 190 68'));
    ink(c,'#0a1322',3,'M20 62Q50 77 100 75Q150 77 180 62');ink(c,'#52d3e2',1.2,'M20 62Q50 77 100 75Q150 77 180 62M70 40V74M130 40V74');c.restore();ink(c,'#141a30',1.8,d);
  });
  const cloth3=()=>bake('disc',220,30,c=>{
    c.save();c.beginPath();c.ellipse(110,15,107,13,0,0,TAU);c.clip();
    c.fillStyle=ramp(c,0,0,220,0,'#7b8199','#d9d1c1','#fffaf0','#ece2cf','#9a99a4','#6a7190');c.fillRect(0,0,220,30);
    c.fillStyle=ramp(c,0,2,0,28,'#ffffff44','#00000000','#1b234a77');c.fillRect(0,0,220,30);c.restore();
  });
  function semazen(c,b,t){
    const m=b.move,x=m.cx,y=b.y,k=b.flare??1,w=b.w,spin=b.spin||0;
    // Turned brass column with a bearing under his feet.
    line(c,x,y+158,x,y+760,17,NIGHT);line(c,x,y+158,x,y+760,12,'#5a3922');line(c,x-3,y+158,x-3,y+760,3,'#d39a58');
    for(let v=186;v<760;v+=92){line(c,x-11,y+v,x+11,y+v,9,NIGHT);line(c,x-9,y+v,x+9,y+v,5,BRASS)}
    const r=30+60*k,h=74-14*k,sy=y+88;
    c.drawImage(skirt(),x-r,sy,r*2,h);
    for(let i=0;i<11;i++){
      const a=spin+i*TAU/11,q=sin(a);if(cos(a)<.1)continue;
      c.globalAlpha=.55*cos(a);c.beginPath();c.moveTo(x+14*q,sy+5);c.quadraticCurveTo(x+r*.36*q,sy+h*.5,x+r*.93*q,sy+h*(.96-.12*q*q));c.lineWidth=2.4;c.strokeStyle='#5c6580';c.stroke();
    }
    c.globalAlpha=1;
    c.drawImage(dervish(),x-55,y+4,110,150);
    // The cloth he keeps aloft is the deck: pleats sweep round a flat ellipse.
    const R=w/2,q=8+4*k,cy=y+q*.8;
    c.beginPath();c.ellipse(x,cy,R+1.5,q+1.5,0,0,TAU);c.fillStyle=NIGHT;c.fill();
    c.drawImage(cloth3(),x-R*1.028,cy-q*1.16,R*2.056,q*2.32);
    c.lineWidth=1.8;
    for(let i=0;i<18;i++){const a=spin+i*TAU/18;c.globalAlpha=.34+.2*cos(a);c.beginPath();c.moveTo(x+R*.12*sin(a),cy+q*.12*cos(a));c.lineTo(x+R*.97*sin(a),cy+q*.95*cos(a));c.strokeStyle='#59617c';c.stroke()}
    c.globalAlpha=1;
    c.beginPath();c.ellipse(x,cy,R-1.4,q-1.2,0,0,TAU);c.lineWidth=2.6;c.strokeStyle='#e0a14c';c.stroke();
    c.beginPath();c.ellipse(x,cy,R*.86,q*.84,0,0,TAU);c.lineWidth=1.5;c.strokeStyle='#9d2d40';c.stroke();
    for(let i=0;i<10;i++){const a=spin+i*TAU/10;if(cos(a)>-.2){disc(c,x+(R-1)*sin(a),cy+(q-1)*cos(a)+3,2.2,GOLD)}}
    glow(c,x,sy+20,96,'#ffb45a',.3);glow(c,x,y+66,20,'#ffb45a',.8);
    for(const d of [-1,1]){glow(c,x+d*30,y+15,16,'#6defff',.6);glow(c,x+d*r*.86,sy+h*.86,22,'#6defff',.45)}
    if(b.opening)glow(c,x,y+4,R+30,'#ffd98a',.5);
  }

  /* ---- air, water and beasts ---- */
  const puff=()=>bake('puff',96,96,c=>{
    for(let i=0;i<9;i++){
      const a=i*2.4,r=i?20:0,x=48+r*cos(a),y=48+r*sin(a);
      const g=c.createRadialGradient(x-5,y-6,2,x,y,26);g.addColorStop(0,'#f3fbff66');g.addColorStop(.6,'#b9d3e42e');g.addColorStop(1,'#8fb1cc00');
      c.fillStyle=g;c.fillRect(0,0,96,96);
    }
  },1);
  const stack=()=>bake('stack',150,46,c=>{
    fill(c,NIGHT,'M4 10H146V46H4Z');fill(c,'#7a4a2c','M7 13H143V46H7Z');fill(c,ramp(c,0,0,150,0,'#2b1a16','#c98048','#7a4527','#231512'),'M10 16H140V46H10Z');
    fill(c,NIGHT,'M0 4H150V16H0Z');fill(c,BRASS,'M3 6H147V13H3Z');line(c,5,7.4,145,7.4,1.5,'#fff0c0');
    for(let x=16;x<140;x+=14){fill(c,NIGHT,`M${x} 20h8v20h-8Z`);fill(c,'#ff7b35',`M${x+1.6} 33h4.8v6h-4.8Z`)}
  });
  function vent(c,v,s,t,front){
    const k=P.gust(v,t),x=v.x+v.w/2,h=v.yBottom-v.yTop+60;
    if(!front){
      if(v.kind!=='spout')c.drawImage(stack(),v.x-10,v.yBottom-12,v.w+20,26);
      const next=v.on?P.mod(t+v.phase*(v.on+v.off),v.on+v.off):0;
      const hint=v.on&&next>v.on+v.off-.6?(next-v.on-v.off+.6)/.6:0;
      glow(c,x,v.yBottom-4,v.w*.8,v.kind==='heat'?'#ff7a35':v.kind==='spout'?'#7fe9ff':'#ffc27a',.35+.5*max(k,hint));
    }
    if(k<=.01)return;
    if(v.kind==='spout'){
      if(front)return;
      const w=v.w*.42;
      c.globalAlpha=.5*k;c.fillStyle='#5cc3e4';c.beginPath();c.moveTo(x-w*.7,v.yBottom);
      for(let i=0;i<=8;i++)c.lineTo(x-w*(.62+.1*sin(t*13+i*1.7)),v.yBottom-h*k*i/8*.93);
      for(let i=8;i>=0;i--)c.lineTo(x+w*(.62+.1*sin(t*12+i*2.1+2)),v.yBottom-h*k*i/8*.93);
      c.fill();
      for(let i=0;i<16;i++){const u=(t*1.6+rnd(i))%1,xx=x+(rnd(i+7)-.5)*w*1.1;c.globalAlpha=.8*k;line(c,xx,v.yBottom-h*u*k,xx,v.yBottom-h*u*k-26,2,i%3?'#d5f8ff':'#ffffff')}
      const ty=v.yBottom-h*k*.93;
      for(let i=0;i<14;i++){const u=(t*1.3+rnd(i+30))%1,d=i%2?1:-1,r=d*(10+90*rnd(i)*u);c.globalAlpha=(1-u)*k;disc(c,x+r,ty-40*u*(1-u)*4*rnd(i+5)+120*u*u,3.4*(1-u)+1,'#d8f9ff')}
      c.globalAlpha=1;return;
    }
    const n=front?6:15,rise=v.kind==='heat'?.62:.5;
    for(let i=0;i<n;i++){
      const seed=i+(front?50:0),u=(t*rise*(1+.3*rnd(seed+2))+rnd(seed))%1;
      const r=(24+54*u)*(v.w/120),xx=x+(rnd(seed+4)-.5)*v.w*.5+14*sin(t*1.6+seed+u*4);
      c.globalAlpha=(front?.3:.62)*k*sin(PI*sat(u*.94+.05));
      c.drawImage(puff(),xx-r,v.yBottom-h*u-r,r*2,r*2);
    }
    if(!front)for(let i=0;i<8;i++){
      const u=(t*1.5+rnd(i+70))%1,xx=v.x+v.w*(.12+.76*rnd(i+80));
      c.globalAlpha=.5*k*sin(PI*u);line(c,xx,v.yBottom-h*u,xx,v.yBottom-h*u-34,1.8,v.kind==='heat'?'#ffb070':'#e8f8ff');
      if(v.kind==='heat')disc(c,xx+6*sin(t*5+i),v.yBottom-h*u,2,'#ffd08a');
    }
    c.globalAlpha=1;
  }
  function wind(c,w,s,t){
    const k=P.gust(w,t);
    if(k<.02)return;
    const v=hypot(w.vx,w.vy)||1,dx=w.vx/v,dy=w.vy/v,long=abs(w.vx)>abs(w.vy);
    c.save();c.beginPath();c.rect(w.x,w.y,w.w,w.h);c.clip();
    const span=(long?w.w:w.h)+260,n=ceil(w.w*w.h/13000);
    for(let i=0;i<min(34,n);i++){
      const u=((t*(v*2.1+240)*(1+.4*rnd(i))/span)+rnd(i+3))%1,side=rnd(i+11)*(long?w.h:w.w);
      const a=(u*span-130),x=long?(dx>0?w.x+a:w.x+w.w-a):w.x+side,y=long?w.y+side+8*sin(t*2+i+u*7):(dy>0?w.y+a:w.y+w.h-a);
      const l=60+90*rnd(i+5);
      c.globalAlpha=k*.42*sin(PI*sat(u));
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-dx*l*.5+dy*6,y-dy*l*.5-dx*6,x-dx*l,y-dy*l);c.lineWidth=1+1.5*rnd(i+8);c.strokeStyle='#d8f1ff';c.stroke();
      if(i%5===0){
        c.globalAlpha=k*.9;c.save();c.translate(x,y);c.rotate(t*7+i);
        fill(c,i%10?'#d8872e':'#e9e0cc',i%10?'M-6 0Q0 -5 7 0Q0 5 -6 0Z':'M-6 -4H6V4H-6Z');c.restore();
      }
    }
    c.restore();
  }
  const waterbag=()=>bake('waterbag',84,96,c=>{
    const b='M42 12Q74 14 76 50Q74 84 42 86Q10 84 8 50Q10 14 42 12Z';
    fill(c,'#0e4a76',b);c.save();c.clip(path(b));
    const g=c.createRadialGradient(30,36,3,42,50,42);g.addColorStop(0,'#c9fbff');g.addColorStop(.3,'#47c9e8');g.addColorStop(.75,'#1577ad');g.addColorStop(1,'#0a3763');c.fillStyle=g;c.fillRect(0,0,84,96);
    c.globalAlpha=.75;ink(c,'#e8495a',8,'M42 10Q20 48 42 88M42 10Q64 48 42 88');c.globalAlpha=.5;ink(c,'#ffd9a0',2,'M42 10Q13 48 42 88M42 10Q71 48 42 88');c.globalAlpha=1;
    ink(c,'#ffffff',4,'M20 32Q24 22 33 20');disc(c,19,42,2.4,'#ffffff');c.restore();
    ink(c,NIGHT,2.6,b);fill(c,'#e8495a','M36 13L42 4L48 13Z');ink(c,NIGHT,1.6,'M36 13L42 4L48 13Z');
  });
  function balloon(c,q,s,t){
    const y=P.balloonY(q,t),r=q.r;
    if(q.popped){
      const u=(t-q.popped)/.55;
      mount(c,s,q,q.x,q.y-r-46,t);wire(c,q.x,q.y-r-46,q.x,y-r*1.2,2,'#c9ad7c');
      if(u<1){
        glow(c,q.x,y,70*(1+u),'#7deaff',.7*(1-u));
        for(let i=0;i<22;i++){
          const a=i*TAU/22+rnd(i),v=60+130*rnd(i+4);
          c.globalAlpha=1-u;disc(c,q.x+cos(a)*v*u,y+sin(a)*v*u*.7+170*u*u,(5-3*u)*(.5+rnd(i+2)),i%5?'#8fe9ff':'#ff6b72');
        }
        c.globalAlpha=1;
      }
      return;
    }
    const born=q.bornAt?ease((t-q.bornAt)/.3):1,k=r/34*born,jig=.04*sin(t*3+q.x);
    mount(c,s,q,q.x,q.y-r-46,t);wire(c,q.x,q.y-r-46,q.x,y-r*1.2,2,'#c9ad7c');
    glow(c,q.x,y,r*2,'#46c6ec',.42);
    c.save();c.translate(q.x,y);c.scale(k*(1+jig),k*(1-jig));c.drawImage(waterbag(),-42,-50,84,96);c.restore();
  }
  /* ---- barriers and passages ---- */
  const masonry=(kind,w,h)=>bake('wall'+kind+w+'x'+h,w+8,h+8,c=>{
    c.translate(4,4);
    const wood=kind==='plank';
    if(kind==='ice'||kind==='glass'){
      c.fillStyle=ramp(c,0,0,w,h,'#9fd4e6b8','#3f93b8a0','#12466fbb');c.fillRect(0,0,w,h);
      for(let i=0;i<h/26;i++)ink(c,'#d9f6ff88',1,`M${rnd(i)*w} ${i*26}L${rnd(i+4)*w} ${i*26+24}L${rnd(i+8)*w} ${i*26+34}`);
    }else{
      if(!tex(c,wood?'tahta':'tugla',0,0,w,h,wood?120:170,w,.12))box(c,0,0,w,h,wood?'#5a3621':'#74332f');
      if(wood)for(const y of [h*.18,h*.8]){box(c,-3,y,w+6,14,'#2c1b1a');box(c,-3,y,w+6,2,'#b57d4c');for(let x=5;x<w;x+=13)disc(c,x,y+8,1.6,BRASS)}
      window.RainGround?.kit?.grit(c,0,0,w,h,w+h,1);window.RainGround?.kit?.streaks(c,0,0,w,h*.8,7);
      c.fillStyle=ramp(c,0,0,w,0,'#050b2077','#00000000','#ff9d4a33');c.fillRect(0,0,w,h);
    }
    // A forgotten sensor line still blinks across the plaster.
    ink(c,'#0a1322',3,`M${w*.24} 0V${h*.24}H${w*.76}V${h}`);ink(c,'#2a98ac',1.1,`M${w*.24} 0V${h*.24}H${w*.76}V${h}`);
    // Weathered cracks announce that this one gives way.
    ink(c,'#0a0b14',3.2,`M${w*.5} ${h*.1}L${w*.3} ${h*.3}L${w*.66} ${h*.46}L${w*.36} ${h*.66}L${w*.6} ${h*.92}M${w*.66} ${h*.46}L${w} ${h*.4}M${w*.36} ${h*.66}L0 ${h*.72}`);
    ink(c,'#ffd79a66',1,`M${w*.5+2} ${h*.1}L${w*.3+2} ${h*.3}L${w*.66+2} ${h*.46}L${w*.36+2} ${h*.66}`);
    c.strokeStyle=NIGHT;c.lineWidth=2;c.strokeRect(0,0,w,h);
  });
  const shardCols={brick:['#a04c39','#74332f','#c06c50'],plank:['#85532f','#5a3621','#c48a55'],ice:['#d9fbff','#79d4ee','#3f9cc6'],glass:['#c9f6ff','#5cc9e6','#ff9b72']};
  function rubble(c,x,y,w,h,age,kind,dir,push=1){
    const cols=shardCols[kind]||shardCols.brick,n=26;
    for(let i=0;i<n;i++){
      const u=rnd(i),v=rnd(i+31),xx=x+u*w+dir*push*(120+330*rnd(i+5))*age,yy=y+v*h-(90+200*rnd(i+9))*age*(push?1:.35)+900*age*age;
      c.save();c.globalAlpha=sat(2.2-age*2.2);c.translate(xx,yy);c.rotate((rnd(i+3)-.5)*18*age+u*6);
      const r=4+10*rnd(i+12);fill(c,cols[i%3],`M${-r} ${-r*.6}L${r*.7} ${-r*.8}L${r} ${r*.4}L${-r*.5} ${r*.8}Z`);
      ink(c,NIGHT,1.2,`M${-r} ${-r*.6}L${r*.7} ${-r*.8}L${r} ${r*.4}L${-r*.5} ${r*.8}Z`);c.restore();
    }
  }
  function wall(c,q,s,t){
    if(!q.broken){
      c.drawImage(masonry(q.kind,q.w,q.h),q.x-4,q.y-4,q.w+8,q.h+8);
      const near=sat(1-abs(s.p.x-q.x-q.w/2)/330);
      if(near)glow(c,q.x+q.w/2,q.y+q.h*.5,q.h*.5,'#ffc36b',.28*near*(.7+.3*sin(t*4)));
      return;
    }
    const age=t-q.broken;
    if(age<1.1)rubble(c,q.x,q.y,q.w,q.h,age,q.kind,q.dir);
    // Jagged stumps stay at the sill and lintel.
    c.fillStyle=q.kind==='brick'?'#74332f':q.kind==='plank'?'#5a3621':'#4fb2d4';
    c.beginPath();c.moveTo(q.x-3,q.y+q.h);c.lineTo(q.x-3,q.y+q.h-15);c.lineTo(q.x+q.w*.3,q.y+q.h-6);c.lineTo(q.x+q.w*.6,q.y+q.h-13);c.lineTo(q.x+q.w+3,q.y+q.h-5);c.lineTo(q.x+q.w+3,q.y+q.h);c.fill();
  }
  const slats=()=>bake('slats',60,60,c=>{
    for(let y=0;y<60;y+=12){
      c.fillStyle=ramp(c,0,y,0,y+12,'#8fa3b4','#54697e','#1d2b3d');c.fillRect(0,y,60,12);line(c,0,y,60,y,1.2,NIGHT);line(c,0,y+2,60,y+2,1,'#d2e2ec88');
    }
    c.fillStyle='#8a2a30';c.globalAlpha=.34;for(let i=-60;i<60;i+=24){c.beginPath();c.moveTo(i,60);c.lineTo(i+12,60);c.lineTo(i+72,0);c.lineTo(i+60,0);c.fill()}
  });
  const drum=()=>bake('drum',90,52,c=>{
    fill(c,NIGHT,'M3 12Q3 3 13 3H77Q87 3 87 12V44Q87 49 81 49H9Q3 49 3 44Z');
    fill(c,ramp(c,0,4,0,48,'#7c8797','#3b485b','#222c3e','#121828'),'M6 13Q6 6 14 6H76Q84 6 84 13V43Q84 46 80 46H10Q6 46 6 43Z');
    for(const y of [16,23,30])ink(c,'#070b18a0',1.3,`M7 ${y}H83`);
    ink(c,'#c9d6e180',1.1,'M14 8H76');for(const X of [12,78])for(const y of [12,40]){disc(c,X,y,2.3,NIGHT);disc(c,X-.4,y-.5,1.4,'#a07a55')}
    fill(c,'#0a0f1e','M26 33H64V44H26Z');fill(c,ramp(c,0,44,0,50,'#c98f4c','#5a3a24'),'M6 45H84V48H6Z');
  });
  function shutter(c,q,s,t){
    const foot=q.foot??q.yBottom,x=q.x-6,w=q.w+12,a=slats();
    line(c,q.x-9,q.yTop,q.x-9,q.yBottom,5,NIGHT);line(c,q.x+q.w+9,q.yTop,q.x+q.w+9,q.yBottom,5,NIGHT);
    c.save();c.beginPath();c.rect(x,q.yTop,w,foot-q.yTop);c.clip();
    for(let y=foot-60*ceil((foot-q.yTop)/60);y<foot;y+=60)c.drawImage(a,x,y,w,60);
    c.restore();
    box(c,x-3,foot-9,w+6,10,NIGHT);box(c,x-1,foot-7,w+2,5,'#d9a55a');
    // The drum the iron rolls up into, bolted to its two posts and fed by a cable.
    for(const X of [q.x-9,q.x+q.w+9]){line(c,X-1.6,q.yTop,X-1.6,q.yBottom,1.2,'#8ea4b866');box(c,X-7,q.yBottom-8,14,8,NIGHT);box(c,X-6,q.yBottom-8,12,1.5,'#7d90a3')}
    wire(c,q.x+q.w+15,q.yTop-14,q.x+q.w+12,q.yBottom-10,2.2);
    c.drawImage(drum(),x-16,q.yTop-44,w+32,52);
    const warn=q.warn||foot<q.yBottom-4&&foot>q.yTop+60,col=warn?'#ff5a3d':'#6ff0ff';
    box(c,q.x+q.w/2-12,q.yTop-7,24,3,col);glow(c,q.x+q.w/2,q.yTop-5,34,col,warn?.6+.4*sin(t*22):.45);
  }
  const girder=()=>bake('girder',110,84,c=>{
    fill(c,NIGHT,'M6 6H104L98 78H12Z');fill(c,ramp(c,0,6,0,78,'#53687d','#2b3c50','#17222f'),'M10 10H100L94 74H16Z');
    c.save();c.clip(path('M10 48H100L94 74H16Z'));c.fillStyle='#e8a53f';c.fillRect(0,48,110,30);c.fillStyle='#15171f';for(let i=-20;i<120;i+=26)fill(c,'#15171f',`M${i} 78L${i+13} 78L${i+30} 46L${i+17} 46Z`);c.restore();
    ink(c,'#a4bccd',1.6,'M12 12H98');for(const x of [20,40,70,90])disc(c,x,24,2.6,BRASS);disc(c,55,32,9,NIGHT);disc(c,55,32,6.6,'#ff5a3d');
  });
  function beam(c,q,s,t){
    line(c,q.x0-40,q.y-330,q.x1+40,q.y-330,13,NIGHT);line(c,q.x0-40,q.y-332,q.x1+40,q.y-332,3,'#50657b');
    const d=Math.sign(q.speed);
    for(const x of P.beamsAt(q,t)){
      for(const e of [-26,26])wire(c,x-d*14+e,q.y-326,x+e,q.y-76,3.4);
      for(let i=1;i<4;i++){c.globalAlpha=.16/i;c.drawImage(girder(),x-55-d*i*17,q.y-76,110,84)}
      c.globalAlpha=1;c.drawImage(girder(),x-55,q.y-76,110,84);glow(c,x,q.y-44,60,'#ff6a45',.6+.3*sin(t*16));
      for(const v of [0,1,2]){c.globalAlpha=.32;line(c,x-d*(62+v*9),q.y-62+v*20,x-d*(132+v*22),q.y-62+v*20,2,'#d9efff')}
      c.globalAlpha=1;
    }
  }
  const portal=()=>bake('portal',128,186,c=>{
    const arch='M20 186V72Q22 30 64 14Q106 30 108 72V186Z';
    fill(c,NIGHT,'M4 186V60Q8 14 64 0Q120 14 124 60V186Z');fill(c,ramp(c,0,0,128,0,'#8d7a63','#c8b28e','#6c5c4b'),'M8 186V62Q12 18 64 4Q116 18 120 62V186Z');
    for(let i=0;i<9;i++){const a=PI+(i+.5)*PI/9;ink(c,'#3c3129',1.6,`M${64+45*cos(a)} ${70+54*sin(a)}L${64+58*cos(a)} ${70+66*sin(a)}`)}
    for(let y=88;y<186;y+=22)ink(c,'#3c3129',1.4,`M9 ${y}H20M108 ${y}H119`);
    fill(c,'#050913',arch);fill(c,ramp(c,0,20,0,186,'#ffae4c55','#ff8a3522','#ffb45a77'),arch);
    fill(c,'#54301f','M20 186V72Q21 46 38 30V186Z');fill(c,'#54301f','M108 186V72Q107 46 90 30V186Z');
    ink(c,'#a56a3f',1.4,'M26 74V182M33 60V182M102 74V182M95 60V182');for(const y of [84,116,148]){disc(c,35,y,2,BRASS);disc(c,93,y,2,BRASS)}
    ink(c,NIGHT,2.2,arch);fill(c,'#1d6f86','M48 8Q64 0 80 8L76 16Q64 10 52 16Z');ink(c,GOLD,1.4,'M52 10Q64 4 76 10');
  });
  function door(c,q,s,t){
    for(const [x,y] of [[q.x1,q.y1],[q.x2,q.y2]]){
      const near=sat(1-abs(s.p.x-x)/210)*(abs(s.p.y-y)<60?1:0);
      c.drawImage(portal(),x-64,y-186,128,186);
      glow(c,x,y-70,86,'#ffa64d',.42+.12*sin(t*2+x));
      c.save();c.translate(x-64,y-186);ink(c,'#0a1322',4.5,'M27 186V74Q29 38 64 23Q99 38 101 74V186');c.globalAlpha=.8+.2*sin(t*3+x);ink(c,'#5fdcec',1.6,'M27 186V74Q29 38 64 23Q99 38 101 74V186');c.restore();glow(c,x,y-160,50,'#5fdcec',.4);
      if(near){
        const b=5*sin(t*5);c.globalAlpha=near;
        ink(c,NIGHT,9,`M${x-13} ${y-196+b}L${x} ${y-210+b}L${x+13} ${y-196+b}`);ink(c,GOLD,4.6,`M${x-13} ${y-196+b}L${x} ${y-210+b}L${x+13} ${y-196+b}`);c.globalAlpha=1;
      }
    }
  }
  const tilework=()=>bake('iznik',84,84,c=>{
    // Iznik: cobalt, turquoise and a single coral carnation per tile.
    box(c,0,0,84,84,'#d9e6e4');
    for(const [x,y] of [[0,0],[42,0],[0,42],[42,42]]){
      c.save();c.translate(x+21,y+21);
      for(let i=0;i<4;i++){c.rotate(PI/2);fill(c,'#1f4f9c','M0 -3Q7 -10 0 -19Q-7 -10 0 -3Z');fill(c,'#1fa3a8','M4 -4Q14 -6 15 -15Q6 -14 4 -4Z')}
      disc(c,0,0,4.4,'#d8503f');disc(c,0,0,1.8,'#ffe9b8');c.restore();
      c.strokeStyle='#73858f';c.lineWidth=1.2;c.strokeRect(x+.5,y+.5,41,41);
    }
    c.save();c.globalCompositeOperation='overlay';c.globalAlpha=.6;tex(c,'mermer',0,0,84,84,84,3,0);c.restore();c.fillStyle='#071a338c';c.fillRect(0,0,84,84);
    c.fillStyle=ramp(c,0,0,84,84,'#ffffff22','#ffffff00','#00000044');c.fillRect(0,0,84,84);
  });
  function panel(c,x,y,w,h){
    const a=tilework();
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    for(let v=y;v<y+h;v+=84)for(let u=x;u<x+w;u+=84)c.drawImage(a,u,v,84,84);
    c.restore();
  }
  const frame=(w,h)=>bake('frame'+w+'x'+h,w+28,h+40,c=>{
    box(c,0,0,w+28,h+28,'#0a1322');c.fillStyle=ramp(c,0,0,0,h,'#6d8093','#33445b','#1a2537');c.fillRect(2.5,2.5,w+23,h+23);
    box(c,2.5,2.5,w+23,1.5,'#c2d0d8');box(c,9,9,w+10,h+10,'#0a1322');
    box(c,0,h+27,w+28,9,'#0a1322');for(let x=3;x<w+24;x+=9)box(c,x,h+29,5,5,'#46586b');
    for(let x=14;x<w+20;x+=48){disc(c,x,5.5,1.5,BRASS);disc(c,x,h+22,1.5,BRASS)}
  });
  // The city's old screens: a dim tulip and two ferries behind scan lines, with
  // a row of dead cells. Painted once per size, so it costs one drawImage.
  const screen=(w,h,i)=>bake('screen'+w+'x'+h+'-'+i,w,h,c=>{
    const pal=window.RainUnity?.palette(i)||{neon:'#53e6ff',second:'#ff5d8a'},A=pal.neon,B=pal.second;
    c.fillStyle=ramp(c,0,0,0,h,'#152a48','#0c1730','#1a1430');c.fillRect(0,0,w,h);
    const m=min(w*.4,h*.46),cx=w*.5,cy=h*.46;
    c.save();c.translate(cx,cy);c.scale(m/60,m/60);
    for(const [col,lw,a] of [[A,9,.10],[A,4.5,.22],[A,1.8,.62]]){c.globalAlpha=a;ink(c,col,lw,'M0 52V14M0 14Q-34 8 -27 -36L-11 -16L0 -44L11 -16L27 -36Q34 8 0 14ZM0 42Q-28 40 -36 14M0 42Q28 40 36 14')}
    c.restore();
    for(const x of [w*.17,w*.83]){c.save();c.translate(x,h*.8);const k=min(1,w/360);c.scale(k,k);for(const [lw,a] of [[6,.12],[1.6,.6]]){c.globalAlpha=a;ink(c,B,lw,'M-34 0H34L27 9H-27ZM-20 0V-9H20V0M-4 -9V-17H5V-9M-40 15q7 -5 14 0t14 0t14 0t14 0t14 0t10 0')}c.restore()}
    c.globalAlpha=.5;c.fillStyle='#050a18';for(let y=0;y<h;y+=4)c.fillRect(0,y,w,1.5);
    c.globalAlpha=.32;for(let x=0;x<w;x+=48)c.fillRect(x,0,1.4,h);for(let y=0;y<h;y+=48)c.fillRect(0,y,w,1.4);
    for(let j=0;j<14;j++){c.globalAlpha=.5;c.fillStyle=j%4?'#060b1a':j%8?A:B;c.fillRect(floor(rnd(j*3+w)*w/12)*12,floor(rnd(j*5+h)*h/8)*8,12+rnd(j)*30,j%4?7:2)}
    c.globalAlpha=1;c.fillStyle=ramp(c,0,0,w,h,'#bfe6ff26','#bfe6ff05','#00000030');c.fillRect(0,0,w,h);
  },1.5);
  function wallrun(c,q,s,t){
    // A tiled advertising wall on lattice legs, its power line running up a leg.
    for(const x of [q.x+q.w*.16,q.x+q.w*.84]){
      for(const d of [-13,13]){line(c,x+d,q.y+q.h,x+d,q.y+q.h+900,7,'#0a1322');line(c,x+d,q.y+q.h,x+d,q.y+q.h+900,3.6,'#3c5068');line(c,x+d-1.2,q.y+q.h,x+d-1.2,q.y+q.h+900,.9,'#8fa8ba')}
      c.beginPath();for(let v=0;v<900;v+=52){c.moveTo(x-13,q.y+q.h+v);c.lineTo(x+13,q.y+q.h+v+26);c.lineTo(x-13,q.y+q.h+v+52)}c.lineWidth=2.4;c.strokeStyle='#2b3b50';c.stroke();
      ink(c,'#0a1322',4,`M${x+19} ${q.y+q.h}V${q.y+q.h+900}`);ink(c,'#1f8ea3',1.2,`M${x+19} ${q.y+q.h}V${q.y+q.h+900}`);
    }
    c.drawImage(frame(q.w,q.h),q.x-14,q.y-14,q.w+28,q.h+40);
    if(q.kind==='neon')c.drawImage(screen(q.w,q.h,s.index),q.x,q.y,q.w,q.h);else panel(c,q.x,q.y,q.w,q.h);
    for(let x=q.x+30;x<q.x+q.w;x+=96){glow(c,x,q.y+4,46,'#6defff',.34);glow(c,x+20,q.y+q.h-4,50,'#ff9d4a',.3)}
    ink(c,'#0a1322',4,`M${q.x+2} ${q.y+2}H${q.x+q.w-2}`);ink(c,'#6fe6f4',1.5,`M${q.x+2} ${q.y+2}H${q.x+q.w-2}`);
    // Running chevrons point the line to take; they flare under the boots.
    const on=s.p.park?.item===q,d=on?s.p.park.dir:s.p.x<q.x+q.w/2?1:-1,my=q.y+q.h*.55;
    for(let x=q.x+34,i=0;x<q.x+q.w-20;x+=46,i++){
      const k=.28+.5*max(0,sin(t*6-d*i*.8))**4+(on?max(0,1-abs(x-s.p.x)/90):0),y=my-34*sin(PI*(x-q.x)/q.w);
      c.globalAlpha=min(1,k);ink(c,on?'#ffffff':ICE,5,`M${x-d*8} ${y-12}L${x+d*7} ${y}L${x-d*8} ${y+12}`);
    }
    c.globalAlpha=1;
    if(on)for(let i=0;i<8;i++){const k=(t*4+i/8)%1;c.globalAlpha=(1-k)*.8;line(c,s.p.x-d*(10+80*k),s.p.y-20+rnd(i)*16+30*k*k,s.p.x-d*(24+90*k),s.p.y-20+rnd(i)*16+34*k*k,2,'#c9f7ff')}
    c.globalAlpha=1;
  }
  function cover(c,q,s,t){
    const a=1-.9*ease(q.open||0);
    if(a<=.02)return;
    c.save();c.globalAlpha=a;
    if(q.kind==='brick'||q.kind==='plank'){
      c.save();c.beginPath();c.rect(q.x,q.y,q.w,q.h);c.clip();
      const m=masonry(q.kind+'',150,130);for(let y=q.y;y<q.y+q.h;y+=130)for(let x=q.x;x<q.x+q.w;x+=150)c.drawImage(m,8,8,300,260,x,y,150,130);
      c.restore();
    }else panel(c,q.x,q.y,q.w,q.h);
    c.fillStyle='#04102455';c.fillRect(q.x,q.y,q.w,q.h);c.strokeStyle=NIGHT;c.lineWidth=5;c.strokeRect(q.x,q.y,q.w,q.h);
    c.restore();
  }

  /* ---- decks this file owns ---- */
  const counter=w=>bake('counter'+w,w,46,c=>{
    const n=max(4,Math.round(w/32)),q=w/n;
    fill(c,NIGHT,`M0 0H${w}V13H0Z`);c.fillStyle=ramp(c,0,0,0,12,'#e0a463','#8a5230','#4a2a1b');c.fillRect(2,2,w-4,9);line(c,4,3,w-4,3,1.4,'#ffe3b0');
    for(let i=0;i<n;i++){
      const x=i*q,d=`M${x} 12H${x+q}L${x+q} 30A${q/2} ${q/2.6} 0 0 1 ${x} 30Z`;
      fill(c,i%2?'#e9dfc8':'#a02b38',d);ink(c,NIGHT,1.8,d);
    }
    c.fillStyle=ramp(c,0,12,0,44,'#00000055','#00000000','#04102266');c.fillRect(0,12,w,18);
  });
  function stall(c,s,b,t){
    const k=b.fold||0,shake=b.warn?1.8*b.warn*sin(t*70):0,h=1-k;
    // Folds up flat against the hinge rail, then drops open again.
    for(const x of [b.x+14,b.x+b.w-14]){mount(c,s,b,x,b.y-54,t);line(c,x,b.y-54,x+shake,b.y+2-56*k*.9,3.4,'#7a5a38')}
    line(c,b.x+4,b.y-54,b.x+b.w-4,b.y-54,9,NIGHT);line(c,b.x+6,b.y-55.4,b.x+b.w-6,b.y-55.4,3,BRASS);
    c.save();c.translate(b.x+shake,b.y-50*k);c.globalAlpha=1-.35*k;c.transform(1,0,0,max(.16,h),0,0);c.drawImage(counter(b.w),0,0,b.w,46);c.restore();
    const col=k>.5?'#ff5a3d':b.warn?'#ffb03a':'#6ff0ff';
    for(const x of [b.x+14,b.x+b.w-14]){disc(c,x,b.y-54,5.4,NIGHT);disc(c,x,b.y-54,3.6,col);glow(c,x,b.y-54,26,col,.7)}
  }
  const pane=(w,kind)=>bake('pane'+kind+w,w,40,c=>{
    if(kind==='tiles'){
      for(let r=0;r<3;r++)for(let x=-10+r%2*9;x<w;x+=18){const y=2+r*11,d=`M${x} ${y}h17v9q-8.500 7 -17 0Z`;fill(c,['#a54836','#8a3a2f','#c25c43'][floor(rnd(x+r*7)*3)],d);ink(c,NIGHT,1.2,d)}
    }else{
      const n=max(3,Math.round(w/44)),q=w/n;
      for(let i=0;i<n;i++){c.fillStyle=ramp(c,i*q,0,i*q+q,34,['#7be9ff','#ffc56e','#ff7f6e','#8ff0c8'][i%4]+'c0','#134a6cbb');c.fillRect(i*q+2,5,q-4,26);ink(c,'#ffffffaa',1.4,`M${i*q+8} 9L${i*q+q*.5} 27`)}
      for(let i=0;i<=n;i++)line(c,min(w-2,max(2,i*q)),2,min(w-2,max(2,i*q)),34,4,NIGHT);
    }
    fill(c,NIGHT,`M0 0H${w}V6H0Z`);fill(c,BRASS,`M2 1.4H${w-2}V4H2Z`);if(kind!=='tiles')box(c,0,31,w,5,NIGHT);
    ink(c,'#0a0b14',2,`M${w*.5} 5L${w*.44} 16L${w*.53} 22L${w*.47} 34M${w*.44} 16L${w*.3} 20M${w*.53} 22L${w*.7} 15`);
  });
  function skylight(c,b,t){
    const kind=b.skin==='tiles'?'tiles':'glass';
    if(b.goneUntil){const age=t-b.fellAt;if(age<1.2)rubble(c,b.x,b.y,b.w,30,age,kind==='tiles'?'brick':'glass',1,0);return}
    for(const x of [b.x+10,b.x+b.w-10]){line(c,x,b.y+4,x,b.y+44,6,NIGHT);line(c,x,b.y+4,x,b.y+44,2.4,'#4d6277')}
    c.drawImage(pane(b.w,kind),b.x,b.y,b.w,40);
    if(kind==='glass')glow(c,b.x+b.w/2,b.y+22,b.w*.55,'#ffcf80',.3+.06*sin(t*2));
  }
  function debris(c,b,t){
    const age=t-b.fellAt;
    if(age<1)rubble(c,b.x,b.y,b.w,16,age,b.kind==='eave'||b.kind==='tiles'?'brick':'plank',1,0);
  }
  // Decks fully painted here. Everybody else asks before drawing a ride.
  const owns=b=>b.kind==='semazen'||b.move?.type==='stall'||b.kind==='skylight'&&!!b.brittle;
  const gone=b=>!!(b.move&&b.goneUntil);

  function draw(c,s,cam){
    const t=s.time,L=s.lanes;
    if(!L)return;
    const lift=s.p.frameLift||0,left=cam-60,right=cam+1340,top=-lift-60,foot=780-lift;
    const seen=(x0,x1,y0=-1e9,y1=1e9)=>x1>left&&x0<right&&y1>top&&y0<foot;
    c.save();c.lineCap='round';c.lineJoin='round';
    for(const q of L.wallrun||[])if(!q.boss&&seen(q.x,q.x+q.w,q.y,q.y+q.h))wallrun(c,q,s,t);
    for(const q of L.door||[])if(seen(min(q.x1,q.x2)-70,max(q.x1,q.x2)+70))door(c,q,s,t);
    for(const b of s.rides){
      const m=b.move;if(!m)continue;
      if(!seen(b.x-90,b.x+b.w+90,b.y-200,b.y+800))continue;
      if(b.kind==='semazen')semazen(c,b,t);
      else if(m.type==='stall')stall(c,s,b,t);
      else if(owns(b))skylight(c,b,t);
      else if(m.type==='crumble'&&b.goneUntil)debris(c,b,t);
    }
    for(const q of L.vent||[])if(seen(q.x-60,q.x+q.w+60,q.yTop-90,q.yBottom+40))vent(c,q,s,t,false);
    for(const q of L.climb||[])if(seen(q.x-40,q.x+40,q.yTop-60,q.yBottom))climb(c,q,s,t,cam,top,foot);
    for(const q of L.swing||[])if(seen(q.x-q.len-60,q.x+q.len+60,q.y-20,q.y+q.len+40))swing(c,q,s,t);
    for(const h of s.level.hooks)if(!h.mortal&&seen(h.x-150,h.x+150,h.y-160))anchor(c,s,h,t);
    for(const q of L.paper||[])if(seen(q.x-90,q.x+90,q.y-90,q.y+90))paper(c,s,q,t);
    for(const q of L.balloon||[])if(seen(q.x-130,q.x+130,q.y-120,q.y+260))balloon(c,q,s,t);
    for(const q of L.wall||[])if(seen(q.x-300,q.x+q.w+300,q.y,q.y+q.h+400))wall(c,q,s,t);
    for(const q of L.shutter||[])if(seen(q.x-40,q.x+q.w+40,q.yTop-50,q.yBottom))shutter(c,q,s,t);
    c.restore();
  }
  function front(c,s,cam){
    const t=s.time,L=s.lanes;
    if(!L)return;
    const left=cam-60,right=cam+1340;
    c.save();c.lineCap='round';c.lineJoin='round';
    for(const q of L.vent||[])if(q.x+q.w>left&&q.x<right)vent(c,q,s,t,true);
    for(const q of L.beam||[])if(q.x1>left&&q.x0<right)beam(c,q,s,t);
    for(const q of L.wind||[])if(q.x+q.w>left&&q.x<right)wind(c,q,s,t);
    for(const q of L.cover||[])if(q.x+q.w>left&&q.x<right)cover(c,q,s,t);
    if(!window.RainFeel?.cord)cord(c,s,t);
    const p=s.p;
    if(p.sliding&&abs(p.vx)>180){
      // Grit and sparks thrown back off the tiles.
      const d=Math.sign(p.vx),k=min(1,abs(p.vx)/620);
      glow(c,p.x-d*16,p.y-4,40*k,'#ffb45c',.7*k);
      for(let i=0;i<12;i++){const u=(t*3.6+i/12)%1,r=rnd(i+floor(t*3.6+i/12)*3);c.globalAlpha=(1-u)*k;line(c,p.x-d*(8+96*u),p.y-2-46*r*u+40*u*u,p.x-d*(20+106*u),p.y-2-50*r*u+44*u*u,2.2,i%3?'#ffcf82':'#fff7dc')}
      c.globalAlpha=1;
    }
    c.restore();
  }
  window.RainRigging={draw,front,owns,gone,anchors:true};
})();
