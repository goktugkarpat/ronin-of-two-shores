/* Painted elevations for the decks. A sheet is laid mirrored end to end, so
   neither side ever shows a seam; night and window light are added when baked. */
(() => {
  'use strict';
  const G=window.RainGround,D=G.decks,S=D.S;
  const {min,max,round,floor,rnd,bake,art,fill,ink,box,bar,ramp,halo,grit,streaks,tex,stones,sin,still,sheets}=G.kit;
  const root=document.currentScript.src,navy='#070c1b',pics={};
  // file, source crop of the crown storey, source crop of the storeys below.
  const plan={
    tiles:{w:520,top:[0,0,1536,1024],low:[0,400,1536,624],night:.26,lift:.2,lip:'ridge'},
    lead:{w:520,top:[0,0,1536,1024],low:[0,300,1536,724],night:.42,lip:'lead',tone:'#141a2a'},
    rampart:{w:540,top:[0,0,1536,1024],low:[0,130,1536,894],night:.5,lip:'coping'},
    timber:{w:500,top:[0,0,1536,1024],low:[0,560,1536,464],night:.1,lift:.55,lip:'board'},
    arch:{w:560,top:[0,0,1536,890],low:[0,520,1536,370],night:.36,lip:'coping'},
    cistern:{w:520,top:[0,60,1536,964],low:[0,110,1536,700],night:.1,lip:'marble',shut:1},
    foundry:{w:540,top:[0,0,1536,1024],low:[0,300,1536,724],night:.06,lip:'grate'},
    skylight:{w:520,top:[0,0,1536,1024],low:[0,330,1536,694],night:.34,lip:'iron'},
    tower:{w:300,top:[0,660,768,489],low:[0,0,768,1149],night:.12,lift:.4,lip:'coping'}
  };
  Object.assign(plan,{ferrydeck:{w:560,top:[0,0,1536,640],low:null,night:.14,lift:.12,lip:'board'}});
  const missing=new Set();
  // These large elevations otherwise decode synchronously when their first
  // floor is baked, which can be halfway across a neighbouring street.
  // Reuse the decoded masonry in the second chapter as well.
  G.elevation=file=>file.startsWith('z-')&&pics[file.slice(2)]?.ok?pics[file.slice(2)]:null;
  async function load(name,file){
    const embedded=window.RainTextures?.[file+'.webp'];
    if(plan[name]&&window.RainCity?.panoramaSource){
      try{
        const im=await RainCity.panoramaSource(file);
        im.ok=true;pics[name]=im;return;
      }catch{} // The procedural roof still works with a missing elevation.
    }
    const im=pics[name]=window.RainCity?.picture?.(file)||new Image();
    if(!im.src)im.src=embedded||new URL('art/'+file+'.webp',root).href;
    try{await (window.RainCity?.decode?.(im)||im.decode());im.ok=true}catch{}
  }
  const jetty=load('jetty','z-jetty');
  G.ready=Promise.all([G.materials,jetty,load('bazaar','z-bazaar'),load('ince1','z-ince1'),load('ince2','z-ince2'),load('ince3','z-ince3'),...Object.keys(plan).filter(k=>!missing.has(k)).map(k=>load(k,'z-'+k))]);
  // Night first, then only what was already burning: the plate multiplied by
  // itself keeps windows, lamps and wet highlights and drops the masonry.
  function lay(c,im,[sx,sy,sw,sh],w,h,night,tone='#0a1236',lift=0){
    c.drawImage(im,sx,sy,sw,sh,0,0,w,h);if(lift){c.save();c.globalCompositeOperation='screen';c.globalAlpha=lift;c.drawImage(im,sx,sy,sw,sh,0,0,w,h);c.restore()}
    c.save();c.globalCompositeOperation='source-atop';
    c.globalAlpha=night;c.fillStyle=tone;c.fillRect(0,0,w,h);
    c.globalAlpha=1;c.fillStyle=ramp(c,0,0,0,h,'#060c2600','#060c2614','#060c2650');if(im!==pics.tower)c.fillRect(0,0,w,h);c.restore();
    const q=document.createElement('canvas');q.width=round(w);q.height=round(h);const g=q.getContext('2d');
    g.drawImage(im,sx,sy,sw,sh,0,0,w,h);g.globalCompositeOperation='multiply';for(let i=0;i<3;i++)g.drawImage(im,sx,sy,sw,sh,0,0,w,h);
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=max(.5,min(1,night*2.2));c.drawImage(q,0,0,w,h);
    // Spill: the same light, spread wide over the wall around it.
    const b=document.createElement('canvas');b.width=round(w/14);b.height=round(h/14);const e=b.getContext('2d');e.drawImage(q,0,0,b.width,b.height);
    c.globalAlpha=.42;c.imageSmoothingQuality='high';c.drawImage(b,0,0,w,h);c.restore();
  }
  // The walked edge, in the material of the roof it closes.
  const lips={
    ridge(c,w){for(let x=-6,i=0;x<w;x+=36,i++){const l=(rnd(i*5)-.5)*1.8;c.save();c.beginPath();c.rect(0,-9,w,24);c.clip();
      fill(c,navy,`M${x-1} ${14+l}V${-3+l}Q${x+2} ${-7+l} ${x+8} ${-7+l}H${x+33}Q${x+39} ${-6+l} ${x+39} ${l}V${14+l}Z`);
      fill(c,ramp(c,0,-6,0,13,'#b5502f','#7d2a22','#331118'),`M${x+.6} ${12+l}V${-2+l}Q${x+3} ${-5.6+l} ${x+8} ${-5.6+l}H${x+32}Q${x+37} ${-5+l} ${x+37} ${1+l}V${12+l}Z`);
      bar(c,x+6,-4.6+l,x+32,-4.6+l,1.3,'#f5b884');box(c,x+9+rnd(i)*12,-1+l,5+rnd(i*3)*9,1,'#4a7a48');for(let k=0;k<4;k++)box(c,x+4+rnd(i*9+k)*28,1+l+rnd(i+k*5)*9,2+rnd(k+i)*4,.9,k%2?'#2a0d14':'#f0a070aa');c.restore()}},
    lead(c,w){D.tread(c,w,10,'#4c6176','#e3f3fb',0,9);for(let x=20;x<w;x+=36)bar(c,x,3,x,13,1.3,'#0d182c')},
    coping(c,w,im){D.tread(c,w,10,'#575460','#ffe6bd',52,6);const r=pics.rampart;if(r?.ok){c.drawImage(r,0,288,1536,190,0,2,w,17);c.save();c.globalAlpha=.42;box(c,0,2,w,17,'#0a1236');c.restore()}box(c,0,-.6,w,2.2,'#ffecc8');box(c,0,18,w,4,'#050a18b0');for(let i=0;i<w/38;i++){const x=rnd(i*7)*w;box(c,x,2,6+rnd(i)*16,1.5+rnd(i*3)*1.6,i%2?'#4d7a45':'#2f5838')}},
    board(c,w){D.tread(c,w,10,'#3a2a2c','#ffd29a',0,4);for(let x=0;x<w;x+=21)bar(c,x+2,-10,x,0,1,'#080b18');box(c,0,2,w,8,'#4a241f');box(c,0,2.4,w,1.4,'#e09a68');box(c,0,9.6,w,3,'#050a18b0')},
    marble(c,w){D.tread(c,w,10,'#4f5a5e','#e3fbef',42,8);box(c,0,2,w,11,'#66706c');for(let i=0;i<w/26;i++)ink(c,i%2?'#aab4a666':'#2b3a40aa',1,`M${rnd(i)*w} 3q6 4 3 9`);box(c,0,1,w,1.5,'#f2fff4');box(c,0,12,w,4,'#050a18b0')},
    grate(c,w){D.tread(c,w,10,'#343a48','#ffcf98',0,3);for(let x=0;x<w;x+=9)bar(c,x+2,-9,x,0,1.6,'#070b16');box(c,0,1,w,9,'#0a0e1a');for(let x=0;x<w;x+=11){box(c,x+6.6,2,4.4,7,'#d4561f');box(c,x,1,6.6,9,'#26304285')}box(c,0,.4,w,2,'#ffe0b2');box(c,0,9.6,w,2,'#8d6b58')},
    iron(c,w){box(c,0,-9,w,16,navy);c.fillStyle=ramp(c,0,-9,0,8,'#20343c','#5b8b86','#152a32');c.fillRect(0,-7,w,13);box(c,0,-1,w,2.2,'#ddfff2');for(let x=21;x<w;x+=43){c.fillStyle='#c99550';c.beginPath();c.arc(x,3.4,2.4,0,7);c.fill()}},
    plank(c,w){D.tread(c,w,11,'#5a463f','#ffdcab',23,5)}
  };
  function mural(name,part){
    const q=plan[name],im=pics[name];if(!q||!im?.ok)return null;
    const src=q[part];if(!src)return null;
    const k=S[name],h=src[3]*q.w/src[2];
    return bake('mural-'+name+'-'+part,q.w,(part==='top'?k.up:0)+h,c=>{
      if(part==='top')c.translate(0,k.up);
      lay(c,im,src,q.w,h,q.night+(part==='low'?.12:0),q.tone,q.lift);
      if(part==='low'){box(c,0,0,q.w,8,name==='tower'?'#0000':'#2c2b3a');if(name!=='tower'){box(c,0,0,q.w,1.4,'#4d4652');c.fillStyle=ramp(c,0,8,0,34,'#040817b8','#04081700');c.fillRect(0,8,q.w,26)}}
      else{wire(name,c,q.w,0);lips[q.lip](c,q.w)}
    });
  }
  // ---- the wired city: every old wall carries this street's conduit and light
  const over=(c,name,x,y,w,h,px,a,mode='multiply')=>{c.save();c.globalAlpha=a;c.globalCompositeOperation=mode;tex(c,name,x,y,w,h,px,3,0);c.restore()};
  function led(c,x,y,w,spill=16){
    const n=G.air.neon;c.save();c.globalCompositeOperation='source-atop';c.fillStyle=ramp(c,0,y,0,y+spill,n+'30',n+'00');c.fillRect(x,y,w,spill);c.restore();
    box(c,x-1,y-1.4,w+2,3.6,'#0a1120');box(c,x,y-.7,w,1.7,n);box(c,x,y-.4,w,.6,'#f2ffff');
  }
  // Each roof wears its own wiring: height, cables, box and what sort of light.
  const conduit={tiles:104,lead:88,arch:27,rampart:30,timber:30,cistern:18,foundry:45,skylight:85,tower:30,jetty:44,ferrydeck:84,bazaar:18,wagon:147};
  const rig={tiles:['cable','box','lamps'],lead:['strip'],arch:['cable','lamps'],rampart:['cable','eye'],timber:['cable','box'],cistern:['strip'],foundry:['cable','eye'],skylight:['dash'],tower:['cable','box'],jetty:['cable'],ferrydeck:['strip'],bazaar:['dash'],wagon:['strip']};
  function wire(name,c,w,v){
    const y=conduit[name];if(!y)return;const n=G.air.neon,k=4,g=w/k;
    const has=q=>rig[name].includes(q);
    if(has('cable')){
      // Three cables slung between clamps, a junction box, and one line down the wall.
      for(const [o,sag,tone] of [[5,9,'#6b7f92'],[8,15,'#8a5a48'],[3,5,'#54687c']]){let d=`M0 ${y+o}`;for(let i=0;i<k;i++)d+=`Q${(i+.5)*g} ${y+o+sag*2*(.6+.4*rnd(i+o))} ${(i+1)*g} ${y+o}`;ink(c,'#070c1b',3.2,d);ink(c,tone,.9,d)}
      for(let i=1;i<k;i++){box(c,i*g-4,y-1,8,12,'#070c1b');box(c,i*g-2.6,y+.4,5.2,9,'#4d5f73');box(c,i*g-2.6,y+.4,5.2,1.2,'#b9c9d0')}
    }
    if(has('lamps'))for(let i=0;i<k*3;i++){const u=(i+.5)*g/3,Y=y+12+7*sin((i%3+.5)/3*Math.PI);halo(c,u,Y,11,i%3===1?'#ffb04a':n,.8);box(c,u-1.5,Y-2,3,4.4,i%3===1?'#fff0c4':'#eaffff')}
    if(has('eye')){const X=g*2.5,Y=y+30;ink(c,'#070c1b',3,`M${X} ${y+10}V${Y}`);c.fillStyle='#070c1b';c.beginPath();c.arc(X,Y+7,10,0,7);c.fill();c.fillStyle=ramp(c,X-8,Y,X+8,Y+14,'#6b7f92','#1c2838');c.beginPath();c.arc(X,Y+7,8,0,7);c.fill();halo(c,X-2,Y+8,17,n,.9);box(c,X-4,Y+6,4,4,'#f2ffff');box(c,X-12,Y-3,24,3,'#4d5f73')}
    if(has('box')){
      const X=g*(v%2?2.62:1.38),Y=y+22;ink(c,'#070c1b',3,`M${X+5} ${y+12}V${Y}M${X+16} ${Y+30}q2 18 -5 34t2 40`);ink(c,n+'90',.9,`M${X+16} ${Y+30}q2 18 -5 34t2 40`);
      box(c,X,Y,24,31,'#070c1b');c.fillStyle=ramp(c,X,Y,X+24,Y+31,'#4c5f72','#1c2838');c.fillRect(X+1.4,Y+1.4,21,28);box(c,X+4,Y+5,9,6,n);box(c,X+4,Y+5,9,1.4,'#f2ffff');for(let i=0;i<4;i++)box(c,X+4,Y+15+i*3,16,1.2,'#0a1120');box(c,X+16.6,Y+6,2.4,2.4,'#ffb04a');halo(c,X+9,Y+8,20,n,.5);
    }
    if(has('strip'))for(let i=0;i<k;i++)if((i+v)%4!==3)led(c,i*g+10,y,g-20,14);
    if(has('dash'))for(let i=0;i<14;i++)if(rnd(v*20+i)>.42)led(c,i*w/14+6,y,w/14-12,12);
  }
  // Data runs along the conduit; long walls hang out a sign.
  G.wired=(c,s,p,name,view,t,seed)=>{
    const y0=conduit[name],{x,y,w}=p,n=G.air.neon;if(!y0||name==='tower'||name==='arch')return;
    c.save();c.globalCompositeOperation='lighter';
    if(!still)for(let i=0;i<w/300;i++){const u=(t*(90+60*rnd(seed+i))+rnd(seed+i*3)*w)%w,X=x+u;if(X>view.left-30&&X<view.right+30){bar(c,X-18,y+y0,X,y+y0,2,n);halo(c,X,y+y0,13,n,.8)}}
    c.restore();
    if(name==='jetty'||name==='wagon'||name==='ferrydeck'||name==='tower'||w<420||p.indoor)return;
    for(let i=0;i<Math.floor(w/620);i++){
      const X=x+w*(i+.3+.4*rnd(seed+i))/Math.floor(w/620)-58,Y=y+y0+(name==='lead'||name==='tiles'?14:26);if(X>view.right||X+120<view.left)continue;
      const g=(seed+i)%G.glyphs.length,on=still||!((t*.7+rnd(seed+i))%6<.12);
      c.drawImage(bake('blade',124,48,q=>{for(const u of [18,104]){box(q,u,0,4,8,navy);box(q,u+1,0,1,8,'#8fa3b1')}box(q,0,6,124,40,navy);q.fillStyle=ramp(q,0,8,0,46,'#231a36','#0c1226');q.fillRect(2,8,120,36);for(let v=12;v<44;v+=4)box(q,2,v,120,1,'#ffffff0a');ink(q,'#8a6440',1.2,'M4 10H120V42H4Z');grit(q,0,6,124,40,5,.7)}),X,Y,124,48);
      c.drawImage(G.neonFace(g,on?1:0),X+7,Y+11,110,30);if(on){c.save();c.globalCompositeOperation='lighter';halo(c,X+62,Y+26,95,G.glyphs[g][0][0],.3);c.restore()}
    }
  };
  // Painted interiors behind the ferry's glass; weather on its plates.
  function dress(k){
    const old=S[k].paint;
    S[k].paint=(c,w,v)=>{
      old(c,w,v);const f=art('facades');
      if(k==='ferrydeck'){
        over(c,'kursun',0,12,w,176,360,.8);
        if(f?.naturalWidth)for(let i=0;i<6;i++){const x=16+i*80;c.save();c.beginPath();c.rect(x,28,50,38);c.clip();c.drawImage(f,150+((i*2+v)%5)*88,664,150,114,x,28,50,38);c.fillStyle=ramp(c,0,28,0,66,'#ffb85a30','#ffb85a08');c.fillRect(x,28,50,38);c.restore();box(c,x+24,28,2,38,'#2a1c1e')}
      }else{c.save();c.beginPath();c.rect(10,36,w-20,100);c.clip();over(c,'kursun',0,8,w,140,300,.75);c.restore()}
    };
  }
  // ---- jetty: planks on tarred piles, put together from the sound parts of the plate
  const pier=S.jetty.paint;
  S.jetty.paint=(c,w,v)=>{
    const im=pics.jetty;if(!im?.ok)return pier(c,w,v);
    const k=.44,part=(sx,sy,sw,sh,x,y,q=sw*k)=>c.drawImage(im,sx,sy,sw,sh,x,y,q,sh*k),n=4,gap=w/n;
    for(let i=0;i<n;i++)part(700,60,112,232,i*gap-1,22,gap+2);
    for(let i=0;i<n;i++){
      const a=(i+v)%2,x=i*gap+gap*.5+(rnd(v*9+i)-.5)*8;
      if(a)part(604,62,108,514,x-25,23);else part(818,62,112,514,x-24,23);
      for(let y=242;y<330;y+=62)part(a?630:846,430,62,146,x-14,y);
    }
    c.save();c.globalCompositeOperation='source-atop';c.fillStyle='#0a123633';c.fillRect(0,0,w,330);c.fillStyle=ramp(c,0,20,0,70,'#040817c8','#04081700');c.fillRect(0,20,w,50);c.fillStyle=ramp(c,0,150,0,330,'#0a1a2c00','#0a1a2cc0');c.fillRect(0,150,w,180);c.restore();
    for(let u=0;u<w;u+=w/2)part(floor(v*300),2,round(w/2/k),60,u,0);
    lips.plank(c,w);box(c,0,26,w,2.4,navy);
  };
  // ---- the market: no two stalls keep the same cloth, height or trade
  const dyes=['#a3262e','#1c6d69','#c47a22','#2d467e','#5f2a4e','#7a8230','#d3b483','#b5492c'];
  const shade=(c,x,y,w,h)=>{c.save();c.globalCompositeOperation='source-atop';c.fillStyle=ramp(c,0,y,0,y+h,'#050a1ca8','#ffce8a26','#0a0f2670');c.fillRect(x,y,w,h);c.restore()};
  // An awning is one cloth: folds, sag and hem all follow the same curve.
  function awning(c,{x,w,kind,a,b,drop,sag=10,lean=0,seed=1}){
    const im=bake(`awn-${kind}-${a}-${b}-${w}-${drop}-${sag}`,w+20,drop+sag+34,q=>{
      q.translate(10,2);const n=max(3,round(w/(kind==='thin'?13:kind==='stripe'?25:40))),k=w/n,hem=u=>drop+sag*4*u*(1-u);
      const strip=(i,tone)=>{const u0=i/n,u1=(i+1)/n;q.fillStyle=tone;q.beginPath();q.moveTo(8+u0*(w-16),0);q.lineTo(8+u1*(w-16)+.6,0);q.lineTo(u1*w+.6,hem(u1));
        if(kind==='torn'){for(let j=4;j>=0;j--)q.lineTo((u0+(u1-u0)*j/4)*w,hem(u0)+4+rnd(seed+i*9+j)*15)}
        else if(kind==='fringe')q.lineTo(u0*w,hem(u0));
        else q.quadraticCurveTo((u0+u1)/2*w,hem((u0+u1)/2)+k*.75,u0*w,hem(u0));
        q.closePath();q.fill()};
      for(let i=0;i<n;i++)strip(i,kind==='stripe'||kind==='thin'?(i%2?b:a):a);
      q.save();q.globalCompositeOperation='source-atop';
      if(kind==='tulip')for(let j=0;j<3;j++)for(let i=0;i<n;i++){const u=(i+.5+(j%2)*.5)/n;if(u>1)continue;const X=u*w,Y=hem(u)*(.24+j*.3);fill(q,b,`M${X} ${Y+9}q-9 -4 -7 -15l4 5l3 -7l3 7l4 -5q2 11 -7 15Z`);bar(q,X,Y+8,X,Y+14,1.2,b)}
      if(kind==='fringe'){for(const o of [16,23])ink(q,b,o===16?4:1.4,`M0 ${drop-o}Q${w/2} ${drop-o+sag*2} ${w} ${drop-o}`);for(let i=0;i<w/20;i++){const X=(i+.5)*20,u=X/w;fill(q,b,`M${X} ${hem(u)*.42-7}l6 7l-6 7l-6 -7Z`)}}
      if(kind==='torn'){for(let i=0;i<7;i++){const X=rnd(seed+i*3)*w*.8,Y=8+rnd(seed+i*5)*(drop-26),W=18+rnd(seed+i)*30;box(q,X,Y,W,16+rnd(i)*14,[b,'#6b5a4a','#8a5f3f'][i%3]);q.setLineDash([3,3]);ink(q,'#f1dcb288',1,`M${X+2} ${Y+2}h${W-4}v13h${4-W}Z`);q.setLineDash([])}}
      // Folds, damp and the lamp underneath.
      for(let i=0;i<=n;i++){const u=i/n,X=8+u*(w-16);q.fillStyle='#050a1c30';q.beginPath();q.moveTo(X-1,0);q.lineTo(X+1,0);q.lineTo(u*w+4,drop+sag+14);q.lineTo(u*w-5,drop+sag+14);q.fill();bar(q,X+3,0,u*w+7,drop+sag,1.2,'#fff1d022')}
      for(let i=0;i<w/16;i++){const X=rnd(seed*5+i)*w,Y=rnd(seed+i*7)*drop;q.globalAlpha=.16;q.fillStyle=i%2?'#050a1c':'#fff0c8';q.beginPath();q.ellipse(X,Y,5+rnd(i)*15,3+rnd(i*3)*9,rnd(i)*3,0,7);q.fill()}q.globalAlpha=1;
      q.fillStyle=ramp(q,0,0,0,drop+sag+14,'#060b20b0','#060b2030','#ffb86024','#ffb8604c');q.fillRect(-10,0,w+20,drop+sag+34);q.restore();
      ink(q,'#0a0f1c',1.6,`M0 ${drop}Q${w/2} ${drop+sag*2} ${w} ${drop}`);ink(q,'#ffe2b04a',1,`M0 ${drop-1.6}Q${w/2} ${drop+sag*2-1.6} ${w} ${drop-1.6}`);
      if(kind==='fringe')for(let u=2;u<w;u+=5)bar(q,u,hem(u/w),u+rnd(u)*1.6-.8,hem(u/w)+9,1.5,b);
    });
    c.save();c.translate(x-10,14);if(lean)c.transform(1,lean,0,1,0,0);c.drawImage(im,0,0,w+20,drop+sag+34);c.restore();
  }
  const kilim=(c,x,y,w,h,k)=>c.drawImage(bake('kilim'+k,60,110,q=>{
    const [a,b,d]=[['#8f2430','#e0b45c','#1f3d5c'],['#23555a','#d8c19a','#8c2f2c'],['#5a2745','#d58a3a','#d9ceb0'],['#a34a22','#1d2b4a','#e2c48c']][k%4];box(q,0,0,60,110,a);
    box(q,4,4,52,102,d);box(q,7,7,46,96,a);for(let j=0;j<4;j++){const Y=20+j*23;fill(q,b,`M30 ${Y-11}L49 ${Y}L30 ${Y+11}L11 ${Y}Z`);fill(q,d,`M30 ${Y-7}L42 ${Y}L30 ${Y+7}L18 ${Y}Z`);fill(q,a,`M30 ${Y-3}l5 3l-5 3l-5 -3Z`)}
    for(let j=0;j<26;j++)for(const u of [4.6,52.6])box(q,u,6+j*4,2.4,2,j%2?b:a);for(let u=1;u<60;u+=3.4)box(q,u,107,1.3,3,b);
    for(let i=0;i<110;i+=2)box(q,0,i,60,.8,'#050a1c26');q.fillStyle=ramp(q,0,0,60,0,'#ffd8a01c','#050a1c40');q.fillRect(0,0,60,110)}),x,y,w,h);
  const glass=(c,x,y,r,k)=>{const [a,b]=[['#ffe39a','#e0782c'],['#a8f7e4','#1c8f96'],['#ffb7a0','#b8262f'],['#cfc0ff','#5a3fa6']][k%4];bar(c,x,16,x,y-r,1.2,'#0a0f1c');fill(c,navy,`M${x-r*.4} ${y-r*1.25}h${r*.8}Q${x+r*1.5} ${y} ${x} ${y+r*1.35}Q${x-r*1.5} ${y} ${x-r*.4} ${y-r*1.25}Z`);const g=c.createRadialGradient(x,y,1,x,y,r*1.15);g.addColorStop(0,'#fff6d2');g.addColorStop(.4,a);g.addColorStop(1,b);c.fillStyle=g;c.beginPath();c.ellipse(x,y,r*.92,r*1.08,0,0,7);c.fill();for(let i=-1;i<2;i++)ink(c,'#3a1a2088',.9,`M${x} ${y-r}Q${x+i*r*1.2} ${y} ${x} ${y+r}`);box(c,x-r*.4,y-r*1.25,r*.8,3,'#c99550');halo(c,x,y,r*3.6,a,.5)};
  const goods={
    spice(c,x,w,s){for(let i=0,n=floor(w/40);i<n;i++){const X=x+(i+.5)*w/n,t=['#cf4a26','#dd9426','#c9b235','#6e2527','#5d7d34','#b65326'][floor(rnd(s+i)*6)],h=20+rnd(s+i*3)*14;fill(c,'#38231f',`M${X-19} 238h38l-4 -11h-30Z`);box(c,X-17,227,34,1.6,'#c58d55');fill(c,ramp(c,X-15,0,X+15,0,t,t,'#1a0c14'),`M${X-15} 227Q${X-4} ${227-h*.7} ${X} ${227-h}Q${X+4} ${227-h*.7} ${X+15} 227Z`);ink(c,'#ffe9b05c',1.6,`M${X-1} ${229-h}Q${X-8} ${227-h*.4} ${X-11} 226`);for(let k=0;k<7;k++)box(c,X-10+rnd(k+i)*20,226-rnd(k*3+i)*7,1.4,1,'#ffe3a066')}},
    fruit(c,x,w,s){for(let i=0,n=floor(w/46);i<n;i++){const X=x+(i+.5)*w/n,t=['#b52a2a','#d8801f','#8a9a34','#6b2b52'][floor(rnd(s+i*2)*4)];for(let j=3;j>=0;j--)for(let k=0;k<7-j;k++){const u=X-18+j*3+k*6,y=233-j*5.4;c.fillStyle='#12091a';c.beginPath();c.arc(u,y,3.9,0,7);c.fill();c.fillStyle=t;c.beginPath();c.arc(u,y,3.3,0,7);c.fill();box(c,u-1.7,y-2.2,1.6,1.3,'#ffe9bb')}box(c,X-22,234,44,7,'#5a3b2c');box(c,X-22,234,44,1.3,'#d59c66')}},
    copper(c,x,w,s){for(let i=0,n=floor(w/30);i<n;i++){const X=x+(i+.5)*w/n,h=17+rnd(s+i)*19,r=8+rnd(s+i*5)*4;fill(c,navy,`M${X-r-1} 239Q${X-r-4} ${239-h*.5} ${X-4} ${238-h}h8Q${X+r+4} ${239-h*.5} ${X+r+1} 239Z`);fill(c,ramp(c,X-r,0,X+r,0,'#5b2519','#f0a05c','#a34c29','#3b1a1c'),`M${X-r} 238Q${X-r-2.6} ${239-h*.5} ${X-3} ${239-h}h6Q${X+r+2.6} ${239-h*.5} ${X+r} 238Z`);box(c,X-4,237-h,8,2,'#ffd9a0')}},
    rolls(c,x,w,s){for(let i=0,n=floor(w/17);i<n;i++)for(let j=0;j<2+(rnd(s+i)>.5?1:0);j++){const X=x+(i+.5+(j%2)*.5)*w/n,y=230-j*13;if(X>x+w-8)continue;const t=dyes[floor(rnd(s+i*3+j)*8)];c.fillStyle='#0d0816';c.beginPath();c.arc(X,y,7.8,0,7);c.fill();c.fillStyle=t;c.beginPath();c.arc(X,y,6.8,0,7);c.fill();ink(c,'#fff0cf77',1,`M${X+4} ${y}a4 4 0 1 1 -4 -4M${X+1.6} ${y}a1.8 1.8 0 1 1 -1.8 -1.8`)}},
    fish(c,x,w,s){box(c,x+4,222,w-8,16,'#5d7583');box(c,x+4,222,w-8,1.6,'#d9f4ff');for(let i=0;i<w/11;i++){const X=x+10+rnd(s+i)*(w-24),y=224+rnd(s+i*3)*8;fill(c,i%3?'#93abb7':'#c5d7dc',`M${X} ${y}q8 -5 15 0l5 -3v7l-5 -3q-8 5 -15 -1Z`)}for(let i=0;i<w/6;i++)box(c,x+6+rnd(s+i*9)*(w-14),221+rnd(i)*4,2.6,1.6,'#eaffff99')}
  };
  const stalls=[
    [{w:210,kind:'stripe',a:'#a3262e',b:'#dcc49a',drop:62,sag:13,sell:'spice'},{w:120,gap:'lanterns',sell:'copper'},{w:190,kind:'tulip',a:'#1c6d69',b:'#e0c07c',drop:50,sag:6,sell:'fruit'}],
    [{w:150,kind:'torn',a:'#8b7653',b:'#5e6d62',drop:74,sag:7,lean:.05,sell:'fish'},{w:250,gap:'kilims',sell:'rolls'},{w:120,kind:'thin',a:'#2d467e',b:'#d6c6a2',drop:44,sag:8,sell:'spice'}],
    [{w:290,kind:'fringe',a:'#7c1f2b',b:'#d9a24c',drop:58,sag:20,sell:'copper'},{w:92,gap:'arch'},{w:138,kind:'stripe',a:'#c47a22',b:'#4a1f30',drop:80,sag:5,lean:-.04,sell:'fruit'}],
    [{w:175,gap:'lanterns',sell:'rolls'},{w:200,kind:'fringe',a:'#5f2a4e',b:'#d2b578',drop:46,sag:12,sell:'spice'},{w:145,kind:'torn',a:'#77412c',b:'#a98a52',drop:66,sag:12,sell:'copper'}],
    [{w:125,kind:'thin',a:'#7a8230',b:'#e0d0a4',drop:70,sag:9,sell:'fruit'},{w:110,gap:'arch'},{w:170,gap:'kilims',sell:'rolls'},{w:115,kind:'tulip',a:'#2d467e',b:'#d6b26c',drop:56,sag:9,sell:'fish'}]
  ];
  const shops=[[0,528,836,413],[836,520,836,421],[0,528,836,413],[836,62,836,408],[0,528,836,413]];
  Object.assign(S.bazaar,{w:520,vars:5});
  S.bazaar.paint=(c,w,v)=>{
    const face=art('facades'),[sx,sy,sw,sh]=shops[v%5];
    box(c,0,0,w,318,'#140f1c');if(face?.naturalWidth)c.drawImage(face,sx,sy,sw,sh,0,40,w,w*sh/sw);
    c.fillStyle=ramp(c,0,40,0,232,'#050a1cd0','#050a1c30','#050a1c50');c.fillRect(0,40,w,192);
    let x=0;stalls[v%5].forEach((q,i)=>{
      const s=v*17+i*5,X=x;x+=q.w;c.save();c.beginPath();c.rect(X-(q.gap?0:7),0,q.w+(q.gap?0:14),318);c.clip();
      if(q.gap==='arch'){
        stones(c,X,14,q.w,304,14,s);const r=q.w*.34,m=X+q.w/2;fill(c,'#0b0a18',`M${m-r} 318V120Q${m-r} 78 ${m} 58Q${m+r} 78 ${m+r} 120V318Z`);
        c.save();c.beginPath();c.rect(m-r+2,60,r*2-4,258);c.clip();c.fillStyle=ramp(c,0,70,0,318,'#3a1d1c','#d9893a','#5a2c22');c.globalAlpha=.8;fill(c,c.fillStyle,`M${m-r+3} 318V122Q${m-r+3} 82 ${m} 64Q${m+r-3} 82 ${m+r-3} 122V318Z`);c.globalAlpha=1;
        for(let k=0;k<3;k++){const R=r*(.8-k*.2);ink(c,'#2a1418aa',3,`M${m-R} 318V${140+k*8}Q${m-R} ${108+k*8} ${m} ${92+k*8}Q${m+R} ${108+k*8} ${m+R} ${140+k*8}V318`)}c.restore();
        ink(c,'#d8b98a',2,`M${m-r} 318V120Q${m-r} 78 ${m} 58Q${m+r} 78 ${m+r} 120V318`);glass(c,m,104,8,s);
        c.fillStyle=ramp(c,0,14,0,120,'#050a1c99','#050a1c00');c.fillRect(X,14,q.w,110);
      }
      if(q.gap==='lanterns'){const n=floor(q.w/27);for(let k=0;k<n;k++)glass(c,X+(k+.5)*q.w/n,48+rnd(s+k*3)*78,8+rnd(s+k)*7,floor(rnd(s+k*7)*4));box(c,X,14,q.w,7,'#3b2726');box(c,X,20,q.w,1.4,'#d79c66')}
      if(q.gap==='kilims'){box(c,X,22,q.w,4,'#9a6a42');box(c,X,26,q.w,2,navy);const n=floor(q.w/54);for(let k=0;k<n;k++){const u=X+4+k*(q.w-4)/n;kilim(c,u,26,46,96+rnd(s+k)*56,floor(rnd(s+k*5)*4))}}
      if(q.sell){box(c,X,238,q.w,80,'#1c1220');for(let u=0;u<q.w;u+=20){box(c,X+u,240,18,78,floor(u/20)%3?'#472c28':'#573931');box(c,X+u,240,18,1.2,'#ffcf9a55')}box(c,X,236,q.w,4,'#8a5b3c');box(c,X,236,q.w,1.4,'#f2bb80');goods[q.sell](c,X+4,q.w-8,s);
        if(q.sell!=='rolls'&&q.w>140){const u=X+q.w*(.2+.5*rnd(s));kilim(c,u,240,52,52,s)}}
      c.restore();
      if(q.gap!=='arch'){for(const u of [X+3,X+q.w-3]){box(c,u-3,14,6,224,navy);box(c,u-1.6,14,3.2,224,'#5b3a2c');box(c,u-1.6,14,1,224,'#c98f5c')}}
      if(q.kind){c.save();c.globalAlpha=.55;c.fillStyle=ramp(c,0,q.drop+20,0,q.drop+80,'#040817','#04081700');c.fillRect(X,q.drop+20,q.w,60);c.restore();awning(c,{...q,x:X,seed:s});halo(c,X+q.w/2,q.drop+70,q.w*.4,'#ffae4e',.26)}
    });
    c.fillStyle=ramp(c,0,0,w,0,'#050a1c30','#050a1c00','#050a1c30');c.fillRect(0,14,w,304);
    lips.board(c,w);grit(c,0,14,w,304,v+61,.5);
  };
  // ---- the painted market: the plate is cut into stalls and dealt again,
  // each with its own dye and height, with alleys and hangings between.
  const rows=[
    [['A',166,0,1],['B',190,0,1],['C',164,0,1]],
    [['C',164,205,.86],['kilims',176],['B',180,-150,1.12]],
    [['B',196,120,.9],['arch',104],['A',150,230,1.14],['lanterns',70]],
    [['lanterns',120],['A',190,85,1.06],['C',210,-60,.82]],
    [['A',150,-32,1.16],['arch',96],['C',150,150,1],['kilims',124]]
  ];
  const cuts={A:[0,490],B:[490,560],C:[1050,486]};
  function stallRow(c,w,v){
    const im=pics.bazaar,k=w/1536,H=1024*k;let x=0;
    for(const [kind,q,hue,f] of rows[v%5]){
      const X=x,s=v*17+X;x+=q;c.save();c.beginPath();c.rect(X,0,q+.4,H);c.clip();
      const cut=cuts[kind];
      if(cut){
        c.drawImage(im,cut[0],0,cut[1],1024,X,0,q,H);
        if(hue||f!==1){c.drawImage(im,cut[0],412,cut[1],70,X,H*.104,q,H*.31);c.fillStyle='#0a0c1cb0';c.fillRect(X,H*.104,q,H*.2);c.filter='hue-rotate('+hue+'deg) saturate(.92)';c.drawImage(im,cut[0],106,cut[1],302,X,H*.104,q,H*.295*f);c.filter='none'}
      }else{
        // An alley or a hanging stock between two stalls, under the same beam.
        c.drawImage(im,520,240,400,330,X-20,H*.1,q+40,H*.62);c.fillStyle='#0a0f2699';c.fillRect(X,0,q,H);
        if(kind==='arch'){
          tex(c,'tugla',X,H*.09,q,H,230,s,.2);const r=q*.33,m=X+q/2,d=`M${m-r} ${H}V130Q${m-r} 88 ${m} 66Q${m+r} 88 ${m+r} 130V${H}Z`;fill(c,'#080a18',d);c.save();c.clip(new Path2D(d));
          c.drawImage(im,560,300,330,600,m-r,96,r*2,H-96);c.fillStyle=ramp(c,0,60,0,H,'#05081899','#ff9a3a22','#05081866');c.fillRect(m-r,60,r*2,H);c.restore();ink(c,'#070c1b',3,d);ink(c,'#a88a6c88',1,d);glassAt(c,m,112,8,s);
        }
        if(kind==='kilims'){box(c,X,44,q,4,'#5b3a2a');box(c,X,44,q,1,'#c98f5c');const n=Math.floor(q/52);for(let i=0;i<n;i++){const u=X+5+i*(q-6)/n;c.drawImage(im,456,440,102,268,u,47,44,104+44*rnd(s+i));if(i%2){c.save();c.globalCompositeOperation='hue';c.globalAlpha=.6;c.fillStyle=dyes[Math.floor(rnd(s+i*3)*6)];c.fillRect(u,47,44,150);c.restore()}}c.drawImage(im,cuts.A[0]+20,660,440,364,X,H*.645,q,H*.355)}
        if(kind==='lanterns'){for(let i=0,n=Math.max(2,Math.floor(q/26));i<n;i++)glassAt(c,X+(i+.5)*q/n,74+rnd(s+i*3)*84,8+rnd(s+i)*6,Math.floor(rnd(s+i*7)*4));c.drawImage(im,1050,660,486*Math.min(1,q/170),364,X,H*.645,q,H*.355)}
        c.drawImage(im,cuts.B[0],0,Math.min(560,q/k),104,X,0,q,H*.1016);
      }
      c.restore();
    }
    c.save();c.globalCompositeOperation='source-atop';c.fillStyle=ramp(c,0,0,0,H,'#060c2628','#060c2600','#060c2638');c.fillRect(0,0,w,H);c.restore();burn(c,w,H,.55);lips.board(c,w);
  }
  // Keep only what already glows, and give it back once more.
  function burn(c,w,h,a){
    const src=c.canvas,q=document.createElement('canvas');q.width=src.width;q.height=src.height;const g=q.getContext('2d');g.drawImage(src,0,0);g.globalCompositeOperation='multiply';g.drawImage(src,0,0);g.drawImage(src,0,0);
    c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='lighter';c.globalAlpha=a;c.drawImage(q,0,0);c.restore();
  }
  const glassAt=(...a)=>glass(...a);
  // ---- painted strips for the small footholds
  // file, first and last source row, the row that is walked, scale, usable width
  const cutsOf={balcony:['ince1',24,238,146,.34,1400],eave:['ince1',243,470,249,.34,2172],plank:['ince1',484,720,515,.32,2172],
    neon:['ince2',4,206,9,.36,2172],ledge:['ince2',243,462,257,.34,2172],grate:['ince2',484,671,509,.36,2172]};
  function strips(){
    const slab=G.slab;if(!slab)return;
    for(const name in cutsOf){
      const [file,y0,y1,line,k,W]=cutsOf[name],im=pics[file];if(!im?.ok)continue;
      slab[name]={up:(line-y0)*k,h:(y1-line)*k,painted:true,paint(c,w,v){
        const top=(y0-line)*k,need=w/k,from=need<W?floor((W-need)*[.02,.97,.34,.66][v%4]):0;
        c.save();c.beginPath();c.rect(0,top,w,(y1-y0)*k);c.clip();
        for(let u=0,q=from;u<w;){const l=min(W-q,(w-u)/k+2);c.drawImage(im,q,y0,l,y1-y0,u,top,l*k,(y1-y0)*k);u+=l*k-.5;q=0}
        c.restore();
        if(name==='balcony'){c.save();c.globalCompositeOperation='destination-out';c.fillStyle='#000';for(const [a,b] of [[0,100],[196,314],[411,494],[586,694],[791,834],[921,1069],[1171,1274],[1366,1400]])for(let o=-from;o<need;o+=W){c.fillRect((a+o)*k,top-1,(b-a)*k,(56-y0)*k+1)}c.restore()}
        // Cut ends are closed with an iron plate; the walked line stays clean.
        const e=name==='balcony'?0:-1;for(const u of [0,w-3]){box(c,u,e,3,(name==='neon'?70:name==='grate'?33:name==='ledge'?52:name==='eave'?37:name==='plank'?23:14),navy);box(c,u+(u?0:2),e,1,(name==='plank'?22:12),'#8c7a66')}
        c.fillStyle=ramp(c,0,0,w,0,'#050a1c80','#050a1c00','#050a1c00','#050a1c80');c.globalCompositeOperation='source-atop';c.fillRect(0,top,w,(y1-y0)*k);c.globalCompositeOperation='source-over';
        box(c,0,-.7,w,2,{plank:'#ffe0b0',neon:'#d8f0f4',grate:'#ffd9a8'}[name]||'#ffecc8');
      }};
    }
    const im=pics.ince3;if(!im?.ok)return;
    D.column=(c,a,to,kind)=>{
      const {x,y,w}=a,cap=kind==='capital',ox=cap?512:0,l=cap?80:84,r=cap?424:428,k=(w+8)/(r-l),X=x-4-l*k,line=cap?8:14,A=cap?470:430,B=cap?1080:980;
      const put=(s0,s1,yy)=>c.drawImage(im,ox,s0,512,s1-s0,X,yy,512*k,(s1-s0)*k+.6);
      c.save();c.beginPath();c.rect(x-w,y-20,w*3,to-y+20);c.clip();
      put(0,A,y-line*k);for(let q=y+(A-line)*k;q<to;q+=(B-A)*k)put(A,B,q);
      if(cap&&to-y>(A+250)*k)put(1180,1410,to-226*k);
      c.restore();box(c,x,y-.7,w,2,'#ffecc8');return true;
    };
    S.minaret.paint=(c,w,v)=>{const k=(w+2)/344;c.drawImage(im,84,0,344,(270+14*k)/k,-1,-14*k,w+2,270+14*k);D.tread(c,w,7,'#6d6964','#fff0cd',0,3);box(c,0,-.6,w,2.2,'#ffecc8')};
    S.minaret.floor={h:240,paint(c,w){const k=(w+2)/344;c.drawImage(im,84,470,344,240/k,-1,0,w+2,240)}};
  }
  // ---- minaret: fluted marble, stalactites under a pierced gallery
  function flute(c,w,y,h,v=0){
    const r=w*.27,x=w/2;box(c,x-r,y,r*2,h,'#6f7670');if(!tex(c,'tas',x-r,y,r*2,h,250,v+3,.2)){}
    c.save();c.globalCompositeOperation='source-atop';c.fillStyle='#b9b2a466';c.fillRect(x-r,y,r*2,h);
    for(let i=0;i<8;i++){const a=-1+i/4,u=x+r*Math.sin(a*1.45)/Math.sin(1.45),U=x+r*Math.sin((a+.25)*1.45)/Math.sin(1.45);c.fillStyle=ramp(c,u,0,U,0,'#050a1c70','#fff0d02c','#050a1c14');c.fillRect(u,y,U-u,h)}
    c.fillStyle=ramp(c,x-r,0,x+r,0,'#050a1ce0','#050a1c40','#ffd8a024','#050a1c30','#050a1ce8');c.fillRect(x-r,y,r*2,h);c.restore();
    bar(c,x-r,y,x-r,y+h,2,navy);bar(c,x+r,y,x+r,y+h,2,navy);bar(c,x+r-2,y,x+r-2,y+h,1,'#ffc98a66');
    const t=pics.tower;if(t?.ok){c.save();fill(c,navy,`M${x-12} ${y+h*.72}v-40q12 -20 24 0v40Z`);c.beginPath();c.rect(x-10,y+h*.72-52,20,51);c.clip();c.drawImage(t,296,30,190,450,x-10,y+h*.72-52,20,51);c.restore();halo(c,x,y+h*.72-24,52,'#ffa43f',.5)}
  }
  const oldHead=S.minaret.paint;
  S.minaret.paint=(c,w,v)=>{
    if(!pics.tower?.ok)return oldHead(c,w,v);
    const x=w/2,shadeTo=(l,y,h)=>{c.save();c.globalCompositeOperation='source-atop';c.fillStyle=ramp(c,x-l,0,x+l,0,'#050a1cd0','#050a1c20','#ffe0b026','#050a1cd8');c.fillRect(x-l,y,l*2,h);c.restore()};
    flute(c,w,60,200,v);
    for(let j=4;j>=0;j--){const l=w*(.46-.045*j),y=24+j*10,n=11-j;for(let i=0;i<n;i++){const u=x-l+i*2*l/n,q=2*l/n;fill(c,navy,`M${u} ${y}h${q}v5q${-q*.1} 9 ${-q*.5} 11q${-q*.4} -2 ${-q*.5} -11Z`);fill(c,['#a9a093','#958d88','#827b7b','#716c70','#625f68'][j],`M${u+1} ${y}h${q-2}v4q${-q*.1} 8 ${-q*.5+1} 9q${-q*.4} -2 ${-q*.5+1} -9Z`);fill(c,'#050a1c66',`M${u+q*.5} ${y+13}q${q*.4} -2 ${q*.5} -9v-4h${-q*.3}Z`);bar(c,u+2,y+1,u+q-2,y+1,1.2,'#fff0cc99')}}
    shadeTo(w*.47,24,56);
    box(c,1,1,w-2,25,navy);stones(c,3,2,w-6,23,12,v+9);box(c,3,2,w-6,23,'#d9cdb544');
    for(let u=9;u<w-14;u+=18){fill(c,'#190f1c',`M${u} 23v-10q6 -9 12 0v10Z`);fill(c,ramp(c,0,8,0,23,'#ffce78','#b95a22'),`M${u+1.6} 22v-8q4.4 -7 8.8 0v8Z`);ink(c,'#190f1c',1.3,`M${u+6} 7v16M${u+1} 16h10`)}
    shadeTo(w*.5,2,24);D.tread(c,w,10,'#6d6964','#fff0cd',0,3);box(c,0,-.6,w,2.2,'#ffecc8');grit(c,0,0,w,260,41,.4);
  };
  S.minaret.floor={h:240,paint:(c,w)=>flute(c,w,0,240)};
  // ---- a slice of a painted house, cut to stand behind a balcony or a lift
  const slices=[['timber',80,150,420,390,560,464],['tiles',120,440,500,560,470,554],['tower',30,10,708,620,10,820]];
  function house(v,part){
    const [name,sx,sy,sw,sh,ly,lh]=slices[v%3],im=pics[name];if(!im?.ok)return null;
    const y=part==='top'?sy:ly,h=(part==='top'?sh:lh)*240/sw;
    return bake('house-'+part+v%3,240,h,c=>{
      lay(c,im,[sx,y,sw,h*sw/240],240,h,0,plan[name].tone,.34);
      c.fillStyle=ramp(c,0,0,240,0,'#050a1c90','#050a1c00','#050a1c00','#050a1c98');c.fillRect(0,0,240,h);
      if(part==='low'){c.fillStyle='#070d2420';c.fillRect(0,0,240,h);box(c,0,0,240,6,'#2c2b3a');box(c,0,0,240,1.2,'#4a4350')}
      else{G.kit.slope(c,-2,0,244,1,16,16,v);box(c,0,16,240,5,'#1a1018');box(c,0,16,240,1.3,'#b58860')}
    });
  }
  const oldSheet=D.sheet,oldBelow=D.below;
  // Geometry follows the plate once it exists.
  G.ready=G.ready.then(()=>{
    // Whatever was drawn before the paint arrived is drawn again with it.
    const deck=S.minaret.paint;D.minaretHead=(c,w,y)=>{c.save();c.translate(0,y);deck(c,w,0);c.restore()};D.shaft=flute;
    dress('wagon');if(!pics.ferrydeck?.ok)dress('ferrydeck');if(pics.bazaar?.ok){S.bazaar.h=347;S.bazaar.paint=stallRow}
    for(const k of ['bazaar','jetty','ferrydeck','wagon']){const p=S[k].paint;S[k].paint=(c,w,v)=>{p(c,w,v);wire(k,c,w,v)}}
    if(pics.jetty?.ok)Object.assign(S.jetty,{h:318,floor:{h:73,paint(c,w){const k=.44,gap=w/4;for(let i=0;i<4;i++)c.drawImage(pics.jetty,630+i%2*216,430,62,146,i*gap+gap*.5-14,0,62*k,73.6);c.save();c.globalCompositeOperation='source-atop';c.fillStyle='#0a1a2cd0';c.fillRect(0,0,w,74);c.restore()}}});
    const slab=G.slab;
    if(slab){
      const cap=slab.capital.paint;slab.capital.paint=(c,w,v)=>{cap(c,w,v);over(c,'mermer',0,-2,w,80,230,.62,'source-atop');c.save();c.globalCompositeOperation='source-atop';c.fillStyle=ramp(c,0,0,w,0,'#050a1cc0','#050a1c20','#ffd8a01c','#050a1cc0');c.fillRect(0,2,w,78);c.restore();box(c,0,-.6,w,2,'#ffecc8')};
      const pl=slab.plank.paint;slab.plank.paint=(c,w,v)=>{pl(c,w,v);const im=pics.jetty;if(im?.ok){c.save();c.beginPath();c.rect(0,1,w,12);c.clip();for(let u=0;u<w;u+=300)c.drawImage(im,60+v*500,4,770,56,u,-1,300,18);c.restore();box(c,0,-.6,w,2,'#ffe2b4')}};
      const bal=slab.balcony.paint;slab.balcony.paint=(c,w,v)=>{bal(c,w,v);c.save();c.beginPath();c.rect(0,2,w,9);c.clip();tex(c,'mermer',0,0,w,12,160,v,.1);c.fillStyle=ramp(c,0,0,0,12,'#ffe0b050','#050a1c70');c.fillRect(0,0,w,12);c.restore();led(c,8,13,w-16)};
      for(const [k,y] of [['ledge',17],['scaffold',17],['eave',53]]){const p=slab[k].paint;slab[k].paint=(c,w,v)=>{p(c,w,v);led(c,10,y,w-20)}}
    }
    strips();
    sheets.clear();
    for(const name in plan){
      const q=plan[name];if(!pics[name]?.ok)continue;
      const k=S[name];k.w=q.w;k.h=q.top[3]*q.w/q.top[2];k.mural=true;if(q.shut)k.open=0;
      if(q.low)k.floor={h:q.low[3]*q.w/q.low[2],paint:true};
    }
  });
  // A missing plate must never hold the title screen.
  G.ready=G.ready.catch(e=>console.error(e));
  D.sheet=(name,v)=>mural(name,'top')||oldSheet(name,v);
  D.below=name=>mural(name,'low')||oldBelow(name);
  Object.assign(D,{house,mural,lips,lay,pics,plan});
})();
