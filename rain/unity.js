/* One night over everything. A small light table per street, a painted glaze
   laid over all drawn scenery (never the fighters), and small wired fittings
   fixed to the decks. Everything is baked once; a frame only copies. */
(() => {
  'use strict';
  const {sin,abs,min,max,floor,ceil,round,PI}=Math;
  const rnd=i=>{const a=sin(i*91.73+2.31)*43758.55;return a-floor(a)};
  const still=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  // night: shadow colour. key/dir: main light, -1 from the left. neon: accent.
  // fog: far air. cover: how strongly the glaze settles on drawn pieces.
  const table=[
    {night:'#0a1a3c',key:'#ffb45e',dir:1,neon:'#3fd9ee',second:'#ff4f86',fog:'#5f7fae',sat:1,cover:.2},
    {night:'#1f1440',key:'#ffb266',dir:-1,neon:'#ff62c0',second:'#46dfe8',fog:'#8a6aa6',sat:1,cover:.2},
    {night:'#071d33',key:'#ffc070',dir:-1,neon:'#36e0b8',second:'#ff8a3c',fog:'#54809a',sat:.95,cover:.2},
    {night:'#24103c',key:'#ff8a52',dir:1,neon:'#ff4fa0',second:'#54dcec',fog:'#8b5a90',sat:1,cover:.2},
    {night:'#08203c',key:'#ffc777',dir:-1,neon:'#3fd6ff',second:'#b983ff',fog:'#5a86a8',sat:1,cover:.19},
    {night:'#08202f',key:'#ffbd6c',dir:-1,neon:'#35e0c4',second:'#ff5a72',fog:'#5d8a96',sat:.95,cover:.2},
    {night:'#231a40',key:'#ff9c62',dir:1,neon:'#5fd0e8',second:'#ff7a5c',fog:'#8f6a84',sat:.92,cover:.22},
    {night:'#151a42',key:'#ffbe74',dir:1,neon:'#5fc8ff',second:'#d879ff',fog:'#7280a8',sat:.92,cover:.22},
    {night:'#26143a',key:'#ff9d4a',dir:-1,neon:'#3fe6cf',second:'#ff5a8c',fog:'#9a6a78',sat:1,cover:.21},
    {night:'#1a1244',key:'#ffb65e',dir:-1,neon:'#c45cff',second:'#49dcf0',fog:'#6f5aa8',sat:1,cover:.21},
    {night:'#05232a',key:'#ffb04a',dir:-1,neon:'#2fe6c8',second:'#ffa33c',fog:'#3f8484',sat:.9,cover:.26},
    {night:'#0a1630',key:'#ffa650',dir:1,neon:'#43d8f0',second:'#ff6a3a',fog:'#40587c',sat:.9,cover:.24},
    {night:'#141430',key:'#ff8a3a',dir:-1,neon:'#45d4ea',second:'#ff5a2e',fog:'#5a5670',sat:.9,cover:.23},
    {night:'#280c1c',key:'#ff7a3c',dir:-1,neon:'#ff4a4a',second:'#4fe0e6',fog:'#7a3340',sat:.95,cover:.23}
  ];
  const palette=i=>window.RainMortalCity?.palette?.(i)||table[((i|0)%14+14)%14];
  const sheets=new Map();
  function sheet(key,w,h,paint,density=1){
    let a=sheets.get(key);if(a)return a;
    a=document.createElement('canvas');a.width=max(1,ceil(w*density));a.height=max(1,ceil(h*density));
    const c=a.getContext('2d',window.RainPaintOptions);c.scale(density,density);c.lineCap=c.lineJoin='round';
    paint(c,w,h);sheets.set(key,a);return a;
  }
  // Dry brush and damp blotches. Tiles both ways, so it can lie on the world.
  const TILE=640;
  function brush(i){
    const p=palette(i),deep=deepen(p.night);
    return sheet('brush'+i%21,TILE,TILE,(c,w,h)=>{
      const wrap=(x,y,r,f)=>{for(const u of [0,-w,w])for(const v of [0,-h,h])if(x+u>-r&&x+u<w+r&&y+v>-r&&y+v<h+r)f(x+u,y+v)};
      for(let k=0;k<44;k++){
        const x=rnd(k)*w,y=rnd(k+50)*h,r=34+rnd(k+99)*80,tone=k%3===0?p.key:deep,a=k%3===0?'10':'30';
        wrap(x,y,r,(u,v)=>{const g=c.createRadialGradient(u,v,0,u,v,r);g.addColorStop(0,tone+a);g.addColorStop(1,tone+'00');c.fillStyle=g;c.fillRect(u-r,v-r,r*2,r*2)});
      }
      for(let k=0;k<5200;k++){
        const x=rnd(k*3+7)*w,y=rnd(k*3+8)*h,l=1.5+rnd(k+4000)*6,dark=rnd(k+900)<.62,a=rnd(k+5000)*PI;
        c.globalAlpha=dark?.03+.07*rnd(k+31):.015+.035*rnd(k+31);c.strokeStyle=dark?deep:p.key;c.lineWidth=.8+2.4*rnd(k+77);
        wrap(x,y,l,(u,v)=>{c.beginPath();c.moveTo(u,v);c.lineTo(u+l*Math.cos(a),v+l*sin(a)*.6);c.stroke()});
      }
      c.globalAlpha=1;
    });
  }
  // Shadow must darken: mixing in a mid violet would lift the blacks.
  const deepen=h=>'#'+[1,3,5].map(k=>round(parseInt(h.slice(k,k+2),16)*.5).toString(16).padStart(2,'0')).join('');
  // Screen light: cool shadow gathers low and away from the key light.
  function wash(i){
    const p=palette(i),hex=v=>round(255*v).toString(16).padStart(2,'0'),deep=deepen(p.night);
    return sheet('wash'+i%21,320,180,(c,w,h)=>{
      c.fillStyle=deep+hex(p.cover*.36);c.fillRect(0,0,w,h);
      let g=c.createLinearGradient(0,h*.55,0,h);g.addColorStop(0,deep+'00');g.addColorStop(1,deep+hex(p.cover*.6));c.fillStyle=g;c.fillRect(0,0,w,h);
      const x=p.dir<0?0:w;g=c.createRadialGradient(x,h*.3,0,x,h*.3,w*.95);g.addColorStop(0,p.key+'20');g.addColorStop(.6,p.key+'0b');g.addColorStop(1,p.key+'00');c.fillStyle=g;c.fillRect(0,0,w,h);
    });
  }
  // Lay the street's night over whatever is already painted on this layer.
  function glaze(ctx,s,worldX,shift=0,scale=1){
    if(!s||s.index>13)return;
    const old=ctx.globalCompositeOperation,half=640/scale,y0=-shift,y1=720/scale-shift;
    const left=worldX+640-half,right=worldX+640+half;
    ctx.globalCompositeOperation='source-atop';
    ctx.drawImage(wash(s.index),left-2,y0-2,right-left+4,y1-y0+4);
    const im=brush(s.index);
    for(let x=floor(left/TILE)*TILE;x<right;x+=TILE)for(let y=floor(y0/TILE)*TILE;y<y1;y+=TILE)ctx.drawImage(im,x,y,TILE+.5,TILE+.5);
    ctx.globalCompositeOperation=old;
  }
  // For owners: settle one finished sheet into its street. Call it once,
  // while the sheet is baked. power 1 suits a flat vector piece.
  function tone(canvas,i,{power=1,rim=true,low=true}={}){
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,p=palette(i);
    if(!w||!h)return canvas;
    c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;
    let edge=null;
    if(rim){
      // The lit side of the silhouette, a couple of pixels wide.
      edge=document.createElement('canvas');edge.width=w;edge.height=h;const e=edge.getContext('2d');
      e.drawImage(canvas,0,0);e.globalCompositeOperation='destination-out';const d=max(1,round(min(w,h)*.014));
      e.drawImage(canvas,-p.dir*d,d*.8);e.globalCompositeOperation='source-in';e.fillStyle=p.key;e.fillRect(0,0,w,h);
    }
    c.globalCompositeOperation='source-atop';
    c.globalAlpha=min(.6,.26*power);c.fillStyle=p.night;c.fillRect(0,0,w,h);
    if(low){const g=c.createLinearGradient(0,h*.35,0,h);g.addColorStop(0,p.night+'00');g.addColorStop(1,p.night+'8c');c.globalAlpha=min(1,.8*power);c.fillStyle=g;c.fillRect(0,0,w,h)}
    c.globalAlpha=min(1,.85*power);const im=brush(i);for(let x=0;x<w;x+=TILE)for(let y=0;y<h;y+=TILE)c.drawImage(im,x,y);
    if(edge){c.globalAlpha=.5*min(1,power);c.drawImage(edge,0,0)}
    c.restore();return canvas;
  }
  // Contact: a soft shadow where a thing meets the deck, and its light
  // dragged down the wet lip. x is the middle of the foot, y the deck.
  function ground(ctx,i,x,y,w,{light=null,alpha=1,depth=12}={}){
    const p=palette(i),old=ctx.globalAlpha;
    const im=sheet('foot'+i%21,128,32,c=>{c.translate(64,16);c.scale(1,.25);const g=c.createRadialGradient(0,0,8,0,0,62);g.addColorStop(0,'#02040ed0');g.addColorStop(.55,p.night+'90');g.addColorStop(1,p.night+'00');c.fillStyle=g;c.fillRect(-64,-64,128,128)});
    ctx.globalAlpha=old*alpha;ctx.drawImage(im,x-w*.68,y-5,w*1.36,11);
    if(light){
      const g=sheet('drip'+light,32,32,c=>{const q=c.createLinearGradient(0,0,0,32);q.addColorStop(0,light+'99');q.addColorStop(1,light+'00');for(let k=0;k<9;k++){c.globalAlpha=.3+.6*rnd(k+3);c.fillStyle=q;c.fillRect(rnd(k)*28,0,1.4+rnd(k+8)*3,32*(.4+.6*rnd(k+5)))}});
      ctx.globalAlpha=old*alpha*.5;ctx.drawImage(g,x-w*.4,y+1,w*.8,depth);
    }
    ctx.globalAlpha=old;
  }
  function halo(ctx,x,y,r,tint,a){
    const im=sheet('halo'+tint,64,64,c=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,tint+'cc');g.addColorStop(.2,tint+'66');g.addColorStop(.5,tint+'1c');g.addColorStop(1,tint+'00');c.fillStyle=g;c.fillRect(0,0,64,64)});
    const old=ctx.globalAlpha;ctx.globalAlpha=old*min(1,a);ctx.drawImage(im,x-r,y-r,r*2,r*2);ctx.globalAlpha=old;
  }
  // Broad blind walls are the only screens without a live sign of their own.
  // A blade sign on iron arms, fed by a cable that runs down the masonry.
  const motifs=[
    'M0 40V10M0 10Q-24 6 -19 -26L-8 -12L0 -32L8 -12L19 -26Q24 6 0 10ZM0 32Q-20 30 -26 12M0 32Q20 30 26 12',
    // A folded paper crane for the crossings.
    'M-29 -27L-5 -4L17 -26L10 -4L24 -9L31 -4L23 -3L14 10L-5 18L-21 33L-12 10L-29 -27ZM-5 -4L-12 10L14 10L10 -4L-5 -4ZM-12 10L-5 18',
    'M-18 -22H18Q22 0 9 10Q22 18 17 38H-17Q-22 18 -9 10Q-22 0 -18 -22ZM-28 44H28M-6 -30q-6 -8 0 -14t0 -12M8 -30q-6 -8 0 -14t0 -12'
  ];
  // Local trades and transport give the connecting streets their own signs.
  const signMark=(i,m)=>m!==1?motifs[m]:i===2?
    'M-22 9V-17Q-22 -29 0 -29Q22 -29 22 -17V9Q22 17 14 17H-14Q-22 17 -22 9ZM-16 -15H16V-2H-16ZM-16 8H-9M9 8H16M-5 -22H5M-11 17L-23 34M11 17L23 34M-17 26H17M-24 34H24':
    i===4?'M-29 3Q-17 -10 -8 -14L-3 -23L10 -22L14 -16Q22 -14 30 -5Q17 11 2 11L-15 6L-29 18L-26 6L-31 -8L-16 0M16 -14Q9 -2 16 5M20 -7L22 -7M-20 24Q-11 20 -2 24T19 24M-5 31Q3 28 12 31':motifs[m];
  const blade=(i,m)=>sheet('blade'+i+'-'+m,150,620,c=>{
    const p=palette(i),d=new Path2D(signMark(i,m)),col=m%2?p.second:p.neon,ink='#070b18';
    // Cable and clamps first, the full height of the sheet.
    for(const [w,k] of [[7,ink],[3,'#39465e']]){c.lineWidth=w;c.strokeStyle=k;c.beginPath();c.moveTo(18,0);c.lineTo(18,250);c.quadraticCurveTo(20,286,30,300);c.lineTo(30,620);c.stroke()}
    for(let y=24;y<620;y+=74){c.fillStyle=ink;c.fillRect((y<270?18:30)-8,y,16,8);c.fillStyle='#8d7358';c.fillRect((y<270?18:30)-6,y+1.5,12,2)}
    for(const y of [62,226]){c.fillStyle=ink;c.fillRect(8,y,56,9);c.fillStyle='#5a677c';c.fillRect(9,y+1.5,54,2.4)}
    c.fillStyle=ink;c.fillRect(46,44,88,212);
    let g=c.createLinearGradient(46,0,134,0);g.addColorStop(0,'#26304a');g.addColorStop(.4,'#141b31');g.addColorStop(1,'#0c1122');c.fillStyle=g;c.fillRect(50,48,80,204);
    c.strokeStyle='#8d735890';c.lineWidth=1.4;c.strokeRect(53,51,74,198);
    c.globalCompositeOperation='lighter';g=c.createRadialGradient(90,132,4,90,132,59);g.addColorStop(0,col+'70');g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(0,30,150,220);c.globalCompositeOperation='source-over';
    c.save();c.translate(90,130);for(const [w,a] of [[10,.16],[5,.4],[2.3,1]]){c.globalAlpha=a;c.lineWidth=w;c.strokeStyle=col;c.stroke(d)}c.globalAlpha=.85;c.lineWidth=.9;c.strokeStyle='#ffffff';c.stroke(d);c.restore();
    for(let k=0;k<5;k++){c.fillStyle=k%2?p.second:p.neon;c.globalAlpha=.75;c.fillRect(64,204+k*7,16+rnd(k+m*7)*34,2.4)}c.globalAlpha=1;
    // Both ends of the cable go into the wall through a box.
    for(const [x,y] of [[6,0],[18,592]]){c.fillStyle=ink;c.fillRect(x,y,24,28);c.fillStyle='#27324a';c.fillRect(x+2,y+2,20,24);c.fillStyle='#8d7358';c.fillRect(x+2,y+2,20,1.6);c.fillStyle=p.neon;c.fillRect(x+7,y+10,10,2.4)}
    // Damp streaks under the frame keep it from looking new.
    for(let k=0;k<7;k++){c.globalAlpha=.3;c.fillStyle='#05081a';c.fillRect(50+rnd(k+m)*78,256,2+rnd(k)*3,20+rnd(k+3)*60)}c.globalAlpha=1;
  },1.5);
  // Things a blind wall has collected over the centuries. Each is one baked
  // picture, set into the painted masonry behind ivy, lamps and fighters.
  const INK='#060a16',R=(c,x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)};
  const grime=(c,x,y,w,h,k,n=14)=>{for(let i=0;i<n;i++){c.globalAlpha=.1+.22*rnd(k+i);R(c,x+rnd(k+i*3)*w,y+rnd(k+i*5)*h*.7,1+rnd(i)*4,14+rnd(k+i*7)*h*.35,i%4?'#04070f':'#3f6b44')}c.globalAlpha=1};
  const pool=(c,x,y,r,col,a='70')=>{c.save();c.globalCompositeOperation='lighter';const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,col+a);g.addColorStop(.45,col+'22');g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore()};
  const kit=()=>window.RainGround.kit;
  const finds={
    // A doorway walled up long ago, with a lamp still burning over it.
    door:[190,270,(c,i,v)=>{
      const k=kit(),A=new Path2D('M38 262V108Q38 44 95 30Q152 44 152 108V262Z'),B=new Path2D('M54 262V112Q54 62 95 50Q136 62 136 112V262Z');
      c.fillStyle=INK;c.save();c.translate(-2,-2);c.scale(1.021,1.01);c.fill(A);c.restore();
      c.save();c.clip(A);k.tex(c,'tas',30,20,130,250,170,v+3,.34);
      c.strokeStyle='#050914a0';c.lineWidth=1.6;for(let a=0;a<11;a++){const q=PI+a*PI/10;c.beginPath();c.moveTo(95+38*Math.cos(q),112+58*sin(q));c.lineTo(95+66*Math.cos(q),112+92*sin(q));c.stroke()}
      for(let y=130;y<262;y+=26){R(c,36,y,20,1.6,'#050914a0');R(c,134,y,20,1.6,'#050914a0')}c.restore();
      c.save();c.clip(B);k.tex(c,v%2?'tahta':'tugla',50,40,90,230,v%2?200:150,v+8,.5)||k.tex(c,'tugla',50,40,90,230,150,v+8,.5);
      if(v%2){for(let x=66;x<136;x+=17)R(c,x,48,1.8,214,'#04070fc0');for(const y of [120,214]){R(c,52,y,86,9,INK);R(c,52,y+1.5,86,2,'#7e6a55');for(let x=58;x<136;x+=17)R(c,x,y+4,3,3,'#a38a6a')}}
      let g=c.createLinearGradient(0,46,0,150);g.addColorStop(0,'#03060fe0');g.addColorStop(1,'#03060f20');R(c,50,40,90,230,g);g=c.createLinearGradient(54,0,84,0);g.addColorStop(0,'#03060fd0');g.addColorStop(1,'#03060f00');R(c,54,40,34,230,g);c.restore();
      R(c,30,258,130,8,INK);R(c,31,259,128,2,'#8b8178');grime(c,38,100,114,160,v+20);
      R(c,92,8,6,12,INK);R(c,85,18,20,7,INK);R(c,87,24,16,10,'#ffcf86');pool(c,95,34,92,'#ffab4a','90');pool(c,95,120,95,'#ffab4a','30');
    }],
    // A panel of faded Iznik tiles, some of them gone.
    tile:[210,250,(c,i,v)=>{
      const k=kit();R(c,18,16,174,214,INK);k.tex(c,'tas',20,18,170,210,190,v+5,.3);R(c,21,19,168,1.8,'#c9b89a70');
      R(c,32,30,146,186,INK);c.drawImage(k.art('z-cini'),(v%2)*256,0,768,1024,34,32,142,182);c.globalAlpha=.42;R(c,34,32,142,182,'#0a1a3a');c.globalAlpha=1;
      c.save();c.beginPath();c.rect(34,32,142,182);c.clip();
            for(let a=0;a<12;a++){const x=34+(a%3)*47.3,y=32+floor(a/3)*45.5;if(rnd(a+v*61)>.27)continue;c.save();c.beginPath();c.rect(x,y,47.5,45.7);c.clip();k.tex(c,'tugla',x,y,48,46,150,v+a,.5);R(c,x,y,48,4,'#03060fb0');R(c,x,y,4,46,'#03060f80');c.restore()}
      const g=c.createLinearGradient(34,32,176,214);g.addColorStop(0,'#ffffff16');g.addColorStop(.4,'#0a123200');g.addColorStop(1,'#060a2070');R(c,34,32,142,182,g);c.restore();grime(c,34,32,142,190,v+40,18);
    }],
    // Risers, cable and a breaker box, clamped to the wall.
    pipe:[110,560,(c,i,v)=>{
      const p=palette(i),run=[[22,13],[44,20],[74,8],[88,5]];
      for(const [x,w] of run){R(c,x-w/2-1.5,0,w+3,560,INK);const g=c.createLinearGradient(x-w/2,0,x+w/2,0);g.addColorStop(0,'#2a3444');g.addColorStop(.3,w>15?'#7b5c4a':'#5d6a7a');g.addColorStop(1,'#10172a');R(c,x-w/2,0,w,560,g)}
      for(let y=34;y<560;y+=92){R(c,8,y,90,9,INK);R(c,9,y+1.5,88,2,'#76828f');for(const x of [11,58,92])R(c,x,y+3.5,3,3,'#b9a68a');R(c,32,y+44,24,12,INK);R(c,33,y+45,22,9,'#6a5145');R(c,33,y+45,22,1.6,'#c79c74')}
      R(c,56,196,46,72,INK);R(c,58,198,42,68,'#27324a');R(c,58,198,42,2,'#8d9ab0');R(c,64,206,30,20,'#0a1122');R(c,67,211,24,3,p.neon);R(c,67,217,14,3,p.second);R(c,64,234,30,2,INK);R(c,64,240,30,2,INK);pool(c,79,214,44,p.neon,'50');
      c.fillStyle=INK;c.beginPath();c.arc(44,390,17,0,7);c.fill();c.strokeStyle='#a3423a';c.lineWidth=4;c.beginPath();c.arc(44,390,12.5,0,7);c.stroke();c.lineWidth=2.4;c.beginPath();c.moveTo(32,390);c.lineTo(56,390);c.moveTo(44,378);c.lineTo(44,402);c.stroke();
      // Both ends turn into the masonry behind a collar plate.
      for(const y of [0,538]){R(c,2,y,102,22,INK);R(c,4,y+2,98,18,'#3a4356');R(c,4,y+2,98,2,'#8d9ab0');for(const x of [9,50,93])R(c,x,y+9,4,4,'#b9a68a')}
      grime(c,12,0,84,540,v+70,26);
    }],
    // A large sign on a frame, wired from above.
    sign:[250,250,(c,i,v)=>{
      const p=palette(i),col=v%2?p.second:p.neon,d=new Path2D(signMark(i,v%3));
      for(const x of [62,188]){R(c,x-3,0,6,40,INK);R(c,x-2,0,1.6,40,'#6f7d90')}
      R(c,40,34,170,182,INK);let g=c.createLinearGradient(0,36,0,214);g.addColorStop(0,'#1d2540');g.addColorStop(1,'#0a0f20');R(c,43,37,164,176,g);for(let y=42;y<212;y+=6)R(c,43,y,164,1,'#ffffff07');c.strokeStyle='#8d735890';c.lineWidth=1.6;c.strokeRect(47,41,156,168);
      pool(c,125,122,118,col,'60');c.save();c.translate(125,118);c.scale(1.75,1.75);for(const [w,a] of [[8,.16],[4,.42],[1.9,1]]){c.globalAlpha=a;c.lineWidth=w;c.strokeStyle=col;c.stroke(d)}c.globalAlpha=.9;c.lineWidth=.7;c.strokeStyle='#fff';c.stroke(d);c.restore();
      for(let a=0;a<4;a++)R(c,60+a*34,200,14+rnd(a+v)*16,2.6,(a%2?p.second:p.neon)+'c0');grime(c,42,214,166,40,v+90,9);
    }],
    // Old ivy that has taken a whole bay.
    vine:[230,430,(c,i,v)=>{
      const k=kit();for(let a=0;a<15;a++){const x=10+rnd(a+v*9)*150,l=150+250*rnd(a*3+v)*(1-abs(x-85)/170);c.globalAlpha=.72+.28*rnd(a);c.save();c.translate(x+32,8+64*abs(x-85)/85*rnd(a+v)+26*rnd(a*7+v));if(a%2)c.scale(-1,1);c.drawImage(k.leafage(a%4),-32-8*rnd(a),-4,64+16*rnd(a),l);c.restore()}
      c.globalAlpha=1;c.save();c.globalCompositeOperation='source-atop';const g=c.createLinearGradient(0,0,0,430);g.addColorStop(0,'#04101a10');g.addColorStop(1,'#04101a90');R(c,0,0,230,430,g);c.restore();
    }]
  };
  const find=(n,i,v)=>sheet('find-'+n+i+'-'+v,finds[n][0],finds[n][1],c=>finds[n][2](c,i,v),1.5);
  let ready=false;
  const decoded=()=>ready||=kit().art('z-cini').naturalWidth>0&&['tas','tugla','tahta'].every(n=>kit().tex(document.createElement('canvas').getContext('2d'),n,0,0,2,2,300,0,0));
  // roof(x) is the underside of the deck, so nothing sits across an eave.
  function wall(c,s,p,name,view,end,roof=()=>p.y){
    const deep=p.solid?p.y+p.h:Infinity;if(p.indoor||p.w<300||deep-p.y<330||end<p.y+110||!/^(rampart|timber|tiles|lead)$/.test(name)||!decoded())return;
    const seed=floor(abs(p.x)*.13+abs(p.y)*.07),i=s.index,put=(n,x,y,v,z=1)=>{
      const w=finds[n][0]*z,h=finds[n][1]*z;if(view&&(x>view.right||x+w<view.left||y>view.bottom||y+h<view.top)||y+h>deep-16||max(roof(x),roof(x+w))+96>y)return;
      if(!view){c.add(n+'.'+v);return}c.drawImage(find(n,i,v),x,y,w,h);
    };
    if(name==='rampart'){
      // A different order in every bay; never the same neighbour twice.
      const order=['door','pipe','tile','sign','vine'],n=max(1,floor((p.w-30)/235)),gap=(p.w-30)/n;
      for(let r=0,y=p.y+112;y<end;y+=330,r++)for(let j=0;j<n;j++){
        const q=seed+j+r*2,kind=order[q%5];if(rnd(q*7+r)<.14)continue;
        put(kind,p.x+15+j*gap+(gap-finds[kind][0])*(.25+.5*rnd(q)),y+34*rnd(q+4),q%3);
      }
      return;
    }
    // House fronts keep their windows: services climb one edge, ivy the other.
    const left=seed%2;
    for(let y=p.slope?max(p.y,p.y+p.slope)+130:p.y+112,r=0;y<end;y+=640,r++){
      put('pipe',left?p.x+6:p.x+p.w-72,y,r,.6);put('vine',left?p.x+p.w-226:p.x-4,y+40+60*rnd(seed+r),r%3);
      put('sign',p.x+p.w*(.42+.16*rnd(seed+r))-125,y+76,(seed+r)%3);
    }
  }
  // What a deck will need, painted in idle slices before the runner gets there.
  function chores(i,p,name){
    const need=new Set();wall(need,{index:i},p,name,null,p.y+760,p.slope?x=>p.y+p.slope*(x-p.x)/p.w+20:undefined);
    return [...need].map(q=>{const [n,v]=q.split('.');return ['find'+q,()=>find(n,i,+v)]});
  }
  // Pictures of streets left behind are dropped.
  const keep=list=>{for(const k of [...sheets.keys()]){const m=/^(?:find-[a-z]+|blade)(\d+)-/.exec(k);if(m&&!list.includes(+m[1]))sheets.delete(k)}};
  function fit(ctx,s,worldX,shift,scale=1,t=0){
    for(const p of s.level.platforms){
      if(p.kind!=='tower'||p.w<300||p.x>worldX+1500/scale||p.x+p.w<worldX-60)continue;
      const top=-shift-60,end=top+840/scale;
      for(let j=max(0,floor((top-p.y-760)/620)),y;(y=p.y+140+j*620)<end;j++){
        const left=j%2===0,x=left?p.x+14:p.x+p.w-160,m=(j+floor(p.x/100))%3;
        ctx.globalAlpha=still||(t*.7+j*2.3)%7>.12?1:.72;
        ctx.drawImage(blade(s.index,m),x,y,150,620);ctx.globalAlpha=1;
      }
    }
  }
  window.RainUnity={palette,tone,glaze,fit,wall,chores,keep,ground,halo,brush,sheet,still,rnd};
})();
