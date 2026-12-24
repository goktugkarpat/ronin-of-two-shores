/* Built interiors for the first district: the rooms behind the floors.
   A room is a painted back wall with real openings, so the city still moves
   outside the windows. Level data: works({rooms:[{x,y,w,h,style}]}), where
   (x,y) is the ceiling corner and h reaches down to the walking surface. */
(() => {
  'use strict';
  if(typeof document==='undefined'){window.RainScenesA={back(){}};return}
  const {PI,sin,cos,floor,ceil,min,max,abs}=Math,TAU=PI*2;
  const rnd=n=>{const v=sin(n*127.1+31.7)*43758.5453;return v-floor(v)};
  const INK='#070a14',GOLD='#d79a48',PALE='#ffe0a0',BRASS='#8d5b2c',RED='#a32b35',AQUA='#6fe9e2';
  const D=1.5,sheets=new Map();

  function box(c,x,y,w,h,fill,edge=INK,lw=2){
    if(fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
    if(edge){c.strokeStyle=edge;c.lineWidth=lw;c.strokeRect(x,y,w,h)}
  }
  function path(c,d,fill,edge=INK,lw=2){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(edge){c.strokeStyle=edge;c.lineWidth=lw;c.stroke(p)}
  }
  function line(c,color,lw,...p){
    c.strokeStyle=color;c.lineWidth=lw;c.beginPath();c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke();
  }
  function disc(c,x,y,r,fill,edge=INK,lw=2){
    c.beginPath();c.arc(x,y,r,0,TAU);
    if(fill){c.fillStyle=fill;c.fill()}
    if(edge){c.strokeStyle=edge;c.lineWidth=lw;c.stroke()}
  }
  function fade(c,x,y,w,h,a,b,side=false){
    const g=side?c.createLinearGradient(x,0,x+w,0):c.createLinearGradient(0,y,0,y+h);
    g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(x,y,w,h);
  }
  function glow(c,x,y,r,rgb,a=.5){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(.4,`rgba(${rgb},${a*.36})`);g.addColorStop(1,`rgba(${rgb},0)`);
    c.save();c.globalCompositeOperation='lighter';c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
  }
  const arch=(x,y,w,h)=>`M${x} ${y+h}V${y+w*.5}Q${x} ${y} ${x+w*.5} ${y}Q${x+w} ${y} ${x+w} ${y+w*.5}V${y+h}Z`;

  // An opening in the wall. The frame is painted, the glass is mostly air.
  function pane(c,x,y,w,h,seed){
    const d=arch(x,y,w,h);
    c.save();c.globalCompositeOperation='destination-out';c.fill(new Path2D(d));c.restore();
    c.save();c.clip(new Path2D(d));
    fade(c,x,y,w,h,'#1a1c4a88','#3b1b3f44');
    c.globalAlpha=.2;c.fillStyle='#d9e8ff';
    for(let i=0;i<3;i++){const u=x+w*(.1+.32*i+.1*rnd(seed+i));c.beginPath();c.moveTo(u,y);c.lineTo(u+16,y);c.lineTo(u-22,y+h);c.lineTo(u-38,y+h);c.fill()}
    c.restore();
    path(c,d,null,'#150f16',9);path(c,d,null,BRASS,4.4);path(c,d,null,'#e8b266',1.1);
    line(c,'#1a1218',4,x+w/2,y+2,x+w/2,y+h);line(c,BRASS,1.6,x+w/2,y+2,x+w/2,y+h);
    for(let u=.42;u<.95;u+=.27){line(c,'#1a1218',3.6,x+2,y+h*u,x+w-2,y+h*u);line(c,BRASS,1.2,x+2,y+h*u,x+w-2,y+h*u)}
    box(c,x-9,y+h-2,w+18,8,'#5b3a26');line(c,'#c98b4c',1.2,x-8,y+h-1,x+w+8,y+h-1);
  }
  function lamp(c,x,y,drop,rgb='255,176,84',shade='#2b5a4d'){
    line(c,INK,4,x,y,x,y+drop);line(c,BRASS,1.6,x,y,x,y+drop);
    path(c,`M${x-23} ${y+drop+15}Q${x-17} ${y+drop-3} ${x} ${y+drop-5}Q${x+17} ${y+drop-3} ${x+23} ${y+drop+15}Z`,shade);
    line(c,PALE,2.4,x-20,y+drop+16,x+20,y+drop+16);
    c.save();c.globalCompositeOperation='lighter';
    const g=c.createLinearGradient(0,y+drop+14,0,y+drop+150);g.addColorStop(0,`rgba(${rgb},.34)`);g.addColorStop(1,`rgba(${rgb},0)`);
    c.fillStyle=g;c.beginPath();c.moveTo(x-19,y+drop+15);c.lineTo(x+19,y+drop+15);c.lineTo(x+88,y+drop+150);c.lineTo(x-88,y+drop+150);c.fill();c.restore();
    glow(c,x,y+drop+14,64,rgb,.5);
  }
  function cabinet(c,x,y,w,h,seed){
    box(c,x,y,w,h,'#1d2a31');fade(c,x+2,y+2,w-4,h-4,'#35505088','#0f1a2300');
    const cols=max(2,floor(w/42)),rows=max(3,floor(h/25)),cw=(w-10)/cols,rh=(h-10)/rows;
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const k=seed+i*17+j*5,out=rnd(k)>.93?5:0,u=x+5+i*cw,v=y+5+j*rh;
      box(c,u+1-out*.3,v+1,cw-3+out*.6,rh-3,rnd(k+1)>.86?'#4b3a30':rnd(k+2)>.5?'#28424a':'#22383f','#0b131a',1.4);
      line(c,'#5d8584',.9,u+3,v+3,u+cw-5,v+3);
      box(c,u+cw*.27,v+rh*.22,cw*.42,rh*.25,'#d9c08a','#1a1710',.8);
      line(c,GOLD,1.8,u+cw*.36,v+rh*.7,u+cw*.6,v+rh*.7);
      if(rnd(k+3)>.88){c.fillStyle='#e8d9b0';c.fillRect(u+cw*.3,v-3,cw*.36,6)}
    }
    box(c,x-4,y-7,w+8,8,'#6a4327');line(c,'#d99a55',1.2,x-3,y-6,x+w+3,y-6);
  }
  function tube(c,y,w,tone,seed){
    line(c,INK,13,0,y,w,y);line(c,tone,9,0,y,w,y);line(c,'#f0c680',1.6,0,y-2.6,w,y-2.6);line(c,'#0008',2,0,y+3,w,y+3);
    for(let x=70+rnd(seed)*70;x<w;x+=150){box(c,x-6,y-8,12,16,'#5a3a24',INK,1.6);disc(c,x,y-5,1.4,PALE,null);disc(c,x,y+5,1.4,PALE,null)}
  }
  function wood(c,w,h,at,tone='#34201f',lip='#a86c3f'){
    box(c,0,at,w,h-at,tone);fade(c,0,at,w,h-at,'#00000000','#04050dcc');
    for(let x=0;x<w;x+=64){
      box(c,x+7,at+12,50,h-at-22,'#40282500','#130c12',2);
      line(c,lip+'77',1,x+9,at+14,x+55,at+14);
      if((x/64)%3===1)path(c,`M${x+32} ${at+18}l7 9l-7 9l-7 -9Z`,null,GOLD+'88',1.1);
    }
    box(c,-4,at-6,w+8,9,'#5e3a28');line(c,lip,1.3,0,at-5,w,at-5);
  }
  function edges(c,w,h){
    // Dark where the ceiling meets the wall, and in both corners.
    fade(c,0,0,w,min(70,h*.4),'#03040cdd','#03040c00');
    fade(c,0,0,90,h,'#03040cdd','#03040c00',true);fade(c,w-90,0,90,h,'#03040c00','#03040cdd',true);
    box(c,0,0,w,9,'#3d2a2b');line(c,'#b77a45',1.2,0,8,w,8);
    for(let x=18;x<w;x+=36)box(c,x,9,14,7,'#54383055',INK,1.2);
  }
  const styles={
    // Raw masonry, seen where a floor stops short.
    shell(c,w,h){
      fade(c,0,0,w,h,'#231c26','#15131d');
      for(let y=0;y<h;y+=17)for(let x=-(y/17%2)*22;x<w;x+=44){const t=rnd(x*.7+y*3.1);box(c,x,y,44,17,t>.8?'#4a2f2f':t>.45?'#38262b':'#2d2128','#120e16',1.3)}
    },
    files(c,w,h){
      fade(c,0,0,w,h,'#1c2c3b','#122029');
      c.globalAlpha=.16;for(let x=0;x<w;x+=26){c.fillStyle=x%52?'#6f9d99':'#3b6f73';c.fillRect(x,0,1.4,h)}
      for(let x=13;x<w;x+=52)for(let y=20;y<h;y+=34)path(c,`M${x} ${y-7}q6 5 0 14q-6 -9 0 -14Z`,'#c9a05c',null);
      c.globalAlpha=1;wood(c,w,h,h-54);
      let i=0;
      for(let x=60;x<w-190;i++){
        const k=i%4;
        if(k===1||k===3){pane(c,x+10,24,86,h-88,i);x+=132}
        else{
          const cw=k?210:166,ch=h-40-(k?26:0);
          cabinet(c,x,h-ch,cw,ch,i*41);
          if(k){ // a rolling ladder leans on every second stack
            for(const o of [0,22])line(c,INK,5,x+cw*.4+o,18,x+cw*.4+o-26,h);
            for(const o of [0,22])line(c,'#b1723c',2.4,x+cw*.4+o,18,x+cw*.4+o-26,h);
            for(let y=36;y<h;y+=22){const q=(y-18)/(h-18)*26;line(c,'#b1723c',2.4,x+cw*.4-q,y,x+cw*.4+22-q,y)}
          }else for(let j=0;j<4;j++){const u=x+18+j*36;box(c,u,h-ch-22+rnd(j+i)*6,25,16,j%2?'#7a3530':'#4b5b3f',INK,1.4);line(c,'#e6cfa0',1,u+4,h-ch-14,u+20,h-ch-14)}
          x+=cw+34;
        }
        if(k!==2)lamp(c,x-18,10,24,'255,176,84','#2b5a4d');
      }
    },
    count(c,w,h){
      fade(c,0,0,w,h,'#33222f','#1c1624');
      for(let x=0;x<w;x+=88){fade(c,x,0,44,h,'#5a2f3a55','#2a182766');line(c,'#7b454755',1,x,0,x,h)}
      wood(c,w,h,h-46,'#2a1c22','#b47944');
      tube(c,30,w,'#8c5a33',3);tube(c,50,w,'#5f6d5a',9);
      let i=0;
      for(let x=74;x<w-170;i++){
        if(i%3===1){pane(c,x,66,120,h-116,i);x+=172;continue}
        if(i%3===2){ // coin hopper with its brass throat
          path(c,`M${x} 66H${x+120}L${x+84} 116V${h-40}H${x+36}V116Z`,'#6b4426');
          path(c,`M${x+8} 71H${x+112}L${x+92} 98H${x+28}Z`,'#2a1a18','#e0a050',1.4);
          for(let j=0;j<26;j++)disc(c,x+24+rnd(j+i*9)*72,78+rnd(j*3+i)*15,4.2,j%3?'#e8ac4c':'#ffe19a','#51300f',1);
          for(const y of [124,h-54]){box(c,x+31,y,58,8,'#b9793a');line(c,PALE,1,x+33,y+2,x+87,y+2)}
          disc(c,x+60,h-70,11,'#1b2a2c',GOLD,2.4);line(c,RED,2,x+60,h-70,x+66,h-76);x+=164;continue;
        }
        // clerk's desk, ledger, green lamp
        box(c,x,h-62,150,62,'#4a2c23');box(c,x-7,h-70,164,10,'#7c4c2c');line(c,'#e2a45c',1.4,x-6,h-69,x+156,h-69);
        for(let j=0;j<3;j++){box(c,x+9+j*47,h-52,39,20,'#3a2220','#120b10',1.4);disc(c,x+28+j*47,h-42,2.3,GOLD,null)}
        path(c,`M${x+20} ${h-71}l34 -9l4 9ZM${x+58} ${h-71}l4 -9l34 9Z`,'#efe0b7',INK,1.4);
        line(c,INK,4,x+122,h-70,x+122,h-94);line(c,GOLD,2,x+122,h-70,x+122,h-94);
        path(c,`M${x+103} ${h-90}Q${x+106} ${h-104} ${x+122} ${h-104}Q${x+138} ${h-104} ${x+141} ${h-90}Z`,'#1f8063',INK,1.8);
        glow(c,x+122,h-84,70,'150,255,190',.34);
        for(let j=0;j<4;j++){const u=x+8+j*37;box(c,u,h-160+j%2*6,28,44,'#e2cf9f','#22181a',1.5);for(let q=0;q<5;q++)line(c,'#7a5a3f',.9,u+5,h-151+j%2*6+q*7,u+20+rnd(q+j)*4,h-151+j%2*6+q*7);disc(c,u+14,h-162+j%2*6,2.4,RED,null)}
        x+=196;
      }
    },
    vault(c,w,h){
      fade(c,0,0,w,h,'#263543','#131b28');
      for(let x=0;x<w;x+=112)for(let y=0;y<h;y+=62){
        const t=rnd(x*.013+y);
        box(c,x+(y/62%2?56:0),y,112,62,t>.6?'#2b3d4b':t>.3?'#243441':'#202d3a','#0b111b',2.2);
        const u=x+(y/62%2?56:0);
        line(c,'#62818d55',1.1,u+4,y+3,u+108,y+3);
        for(const [a,b] of [[7,7],[105,7],[7,55],[105,55]])disc(c,u+a,y+b,2.4,'#6d8790','#0b111b',1);
      }
      let i=0;
      for(let x=90;x<w-190;i++){
        if(i%3===0){ // round door
          const r=min(76,h*.44),q=x+r+6,y=h-r-6;
          disc(c,q,y,r+11,'#151d29',INK,3);disc(c,q,y,r,'#4a5f69');disc(c,q,y,r-12,'#33464f','#0e151f',2.4);
          for(let j=0;j<12;j++){const a=j*TAU/12;disc(c,q+cos(a)*(r-6),y+sin(a)*(r-6),3.6,GOLD,INK,1.2)}
          for(let j=0;j<5;j++){const a=j*TAU/5+.4;line(c,INK,8,q,y,q+cos(a)*(r-24),y+sin(a)*(r-24));line(c,'#c78f4c',4,q,y,q+cos(a)*(r-24),y+sin(a)*(r-24));disc(c,q+cos(a)*(r-24),y+sin(a)*(r-24),6,GOLD,INK,1.6)}
          disc(c,q,y,14,'#7c4c2a');disc(c,q-3,y-4,5,PALE,null);
          c.strokeStyle='#b8d3d655';c.lineWidth=2;c.beginPath();c.arc(q,y,r-3,-2.6,-1.1);c.stroke();
          x+=r*2+74;continue;
        }
        if(i%3===1){ // deposit boxes
          const cw=230;box(c,x,26,cw,h-34,'#141c27');
          for(let a=0;a<9;a++)for(let b=0;b<floor((h-46)/24);b++){
            const u=x+7+a*24.4,v=32+b*24,open=rnd(a*7+b*3+i)>.93;
            box(c,u,v,21,20,open?'#090d15':rnd(a+b*9+i)>.5?'#5e4a34':'#6d573b','#0a0e16',1.3);
            if(!open){line(c,'#caa066',.9,u+2,v+2,u+19,v+2);disc(c,u+10.5,v+11,2.2,PALE,'#3a2a16',.8)}
          }
          x+=cw+46;continue;
        }
        path(c,arch(x,26,104,h-26),'#0b0f19');glow(c,x+52,h-46,80,'255,58,66',.3);
        for(let j=0;j<=6;j++){line(c,INK,6,x+6+j*15.3,34,x+6+j*15.3,h);line(c,'#6c8791',2.6,x+6+j*15.3,34,x+6+j*15.3,h)}
        for(const y of [70,h-46]){line(c,INK,7,x+2,y,x+102,y);line(c,'#8aa3a8',2.6,x+2,y,x+102,y)}
        box(c,x+34,10,36,13,RED,INK,1.6);glow(c,x+52,17,44,'255,60,50',.55);
        x+=160;
      }
    },
    hall(c,w,h){
      fade(c,0,0,w,h,'#46302f','#241a28');
      c.globalAlpha=.4;for(let y=0;y<h-52;y+=26)for(let x=-(y/26%2)*32;x<w;x+=64)box(c,x,y,64,26,rnd(x+y)>.6?'#5b3f37':null,'#1e1420',1);c.globalAlpha=1;
      box(c,0,h-34,w,34,'#2c3346');for(let x=0;x<w;x+=52)path(c,`M${x} ${h-17}l26 -13l26 13l-26 13Z`,x/52%2?'#7a2e37':'#24566066','#10121f',1.2);
      line(c,'#d99c58',1.6,0,h-35,w,h-35);
      let i=0;
      for(let x=86;x<w-150;i++){
        if(i%4===1){ // ticket windows, one still lit
          for(let j=0;j<2;j++){
            const u=x+j*92,lit=(i+j)%3!==0;
            box(c,u,34,82,h-34,'#5a3427');path(c,arch(u+10,46,62,h-104),lit?'#e8a24e':'#1d1c2b','#1a0f14',2.4);
            if(lit){glow(c,u+41,92,72,'255,170,80',.5);path(c,`M${u+30} ${h-58}q2 -26 11 -28q-9 -3 -8 -13q8 -8 16 0q1 10 -8 13q9 2 11 28Z`,'#3a1d22',null)}
            for(let q=0;q<4;q++)line(c,'#8d5b2c',1.8,u+18+q*15,56,u+18+q*15,h-58);
            box(c,u-3,h-60,88,10,'#a26a37');line(c,PALE,1.1,u-2,h-59,u+84,h-59);
            box(c,u+18,36,46,11,'#132029',GOLD,1.1);line(c,lit?AQUA:'#53646b',2.2,u+25,42,u+57,42);
          }
          x+=222;continue;
        }
        if(i%4===3){ // the board of debts
          box(c,x,30,250,h-104,'#0d141d');box(c,x+5,35,240,h-114,'#12202a',GOLD,1.6);
          c.font='700 13px Georgia, serif';c.textAlign='left';c.fillStyle='#ffc979';c.fillText('OWED',x+18,53);c.fillText('PAID',x+182,53);
          for(let q=0;q<floor((h-140)/13);q++){
            const y=65+q*13;
            for(let u=0;u<13;u++){c.fillStyle=rnd(q*13+u+i)>.25?'#e9a23f':'#6b4a26';c.fillRect(x+18+u*10,y,7,7)}
            c.fillStyle=q===2?AQUA:'#4a2c2c';c.fillRect(x+182,y,q===2?42:20,7);
          }
          glow(c,x+90,h*.42,130,'255,160,60',.18);x+=296;continue;
        }
        pane(c,x,24,104,h-68,i);x+=150;
      }
      // Marble columns over everything, in front of the windows.
      for(let x=0;x<w;x+=372){
        fade(c,x-19,0,38,h,'#a78f84','#5d4a55',true);line(c,INK,2.4,x-19,0,x-19,h);line(c,INK,2.4,x+19,0,x+19,h);
        line(c,'#f3dcc4',2,x-13,20,x-13,h-22);for(const o of [-5,3,11])line(c,'#4a3946',1.2,x+o,24,x+o,h-24);
        path(c,`M${x-31} 9H${x+31}L${x+21} 34H${x-21}Z`,'#c08d56');line(c,PALE,1.2,x-28,11,x+28,11);
        path(c,`M${x-21} ${h-24}H${x+21}L${x+29} ${h}H${x-29}Z`,'#8c5f43');
      }
      for(let x=186;x<w;x+=372)lamp(c,x,8,18,'255,186,100','#8a2f37');
    }
  };
  // The drawn room is finished in the street's own paint: real brick, stone and
  // iron over the flat fills, night in the corners, one live conduit. Baked once.
  const skins={files:['tugla','demir'],count:['tugla','tas'],vault:['demir','demir'],hall:['tas','tugla']};
  function finish(c,r,i){
    const kit=window.RainGround?.kit,skin=skins[r.style],w=r.w,h=r.h;
    if(!skin)return true;
    if(!kit?.tex||!swatchReady(kit))return false;
    const hold=document.createElement('canvas');hold.width=c.canvas.width;hold.height=c.canvas.height;hold.getContext('2d').drawImage(c.canvas,0,0);
    for(const [name,mode,a,px] of [[skin[0],'overlay',.62,300],[skin[1],'multiply',.3,420],[skin[0],'soft-light',.5,170]]){
      c.save();c.globalCompositeOperation=mode;c.globalAlpha=a;kit.tex(c,name,0,0,w,h,px,i+3,0);c.restore();
    }
    c.save();
    fade(c,0,0,w,h,'#0a0c2a66','#0a0c2a00');fade(c,0,h*.55,w,h*.45,'#080a2000','#080a2099');
    // Soot and damp run down from the ceiling.
    for(let j=0;j<w/34;j++){const x=rnd(j*3+i)*w,l=h*(.18+.6*rnd(j*7+i));c.globalAlpha=.10+.16*rnd(j);fade(c,x,8,3+rnd(j*5)*16,l,'#05071a','#05071a00')}
    c.globalAlpha=1;
    // One live conduit under the ceiling, tapping down to a junction here and there.
    const n=window.RainUnity?.palette(3).neon||AQUA,y=22;
    line(c,'#070a16',7,0,y,w,y);line(c,'#3a4258',3.4,0,y,w,y);line(c,'#93a3b8',.9,0,y-1.5,w,y-1.5);
    for(let x=70+rnd(i)*60,j=0;x<w-40;x+=150+rnd(j+i)*170,j++){
      const d=26+rnd(j*3+i)*h*.34,s=j%2?16:-16;
      c.strokeStyle='#070a16';c.lineWidth=5;c.beginPath();c.moveTo(x,y);c.lineTo(x,y+d);c.lineTo(x+s,y+d+16);c.stroke();
      c.strokeStyle=n;c.globalAlpha=.8;c.lineWidth=1.3;c.stroke();c.globalAlpha=1;
      box(c,x+s-9,y+d+14,18,24,'#1b2234',INK,1.8);box(c,x+s-5,y+d+19,10,3,n,null);box(c,x+s-5,y+d+25,6,2,'#ffb45e',null);
    }
    c.restore();
    // Windows and doorways stay open: keep only what the room itself covered.
    c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='destination-in';c.drawImage(hold,0,0);c.restore();
    return true;
  }
  // The swatches decode after start: a room painted before that is redone once.
  let probe=null;
  function swatchReady(kit){
    if(!probe){probe=document.createElement('canvas').getContext('2d');probe.canvas.width=probe.canvas.height=4}
    return ['tas','tugla','demir'].every(k=>kit.tex(probe,k,0,0,2,2,300,0,0));
  }
  function sheet(level,r,i){
    const key=level.id+i;
    let a=sheets.get(key);
    if(a&&!(a.raw&&swatchReady(window.RainGround.kit)))return a;
    if(sheets.size>24)sheets.clear();
    a=document.createElement('canvas');const d=r.style==='shell'?.75:D;a.d=d;a.width=ceil(r.w*d);a.height=ceil(r.h*d);
    const c=a.getContext('2d');c.scale(d,d);c.lineJoin='round';c.lineCap='round';
    c.beginPath();c.rect(0,0,r.w,r.h);c.clip();
    styles[r.style](c,r.w,r.h);if(r.style!=='shell'){a.raw=!finish(c,r,i)&&!!window.RainGround?.kit?.tex;edges(c,r.w,r.h)}
    sheets.set(key,a);return a;
  }
  // Dead sidings on riveted trestles: rail, girder, cross-braced legs down to
  // the yard, and the depot's own cable and marker lamps.
  function trestle(level,b,foot){
    const key=level.id+'t'+b.startX+b.y;
    let a=sheets.get(key);
    if(a)return a;
    const h=foot-b.y+12;
    a=document.createElement('canvas');a.width=ceil((b.w+24)*D);a.height=ceil(h*D);
    const c=a.getContext('2d');c.scale(D,D);c.translate(12,8);c.lineJoin=c.lineCap='round';
    const w=b.w,n=max(2,Math.round(w/190)),H=h-12;
    for(let i=0;i<n;i++){
      const x=w*(i+.5)/n;
      for(const o of [-26,26]){
        line(c,INK,13,x+o*.62,30,x+o,H);line(c,'#2b3448',8.6,x+o*.62,30,x+o,H);line(c,'#7a6a63',1.4,x+o*.62-3,32,x+o-3,H-3);
      }
      for(let y=48;y<H-20;y+=58){
        const u=y/H,k=26*(.62+.38*u),m=min(H-6,y+58),q=26*(.62+.38*m/H);
        line(c,INK,6,x-k,y,x+q,m);line(c,INK,6,x+k,y,x-q,m);
        line(c,'#3b465c',3,x-k,y,x+q,m);line(c,'#3b465c',3,x+k,y,x-q,m);
        line(c,INK,7,x-k,y,x+k,y);line(c,'#4b566b',3.6,x-k,y,x+k,y);
      }
      box(c,x-37,H-8,74,10,'#3a3036');
    }
    // Girder. Rust below, wet steel above, one lamp for every panel.
    box(c,-6,8,w+12,25,'#262f42',INK,2.4);fade(c,-5,9,w+10,23,'#4a566e','#1a2030');
    for(let x=0;x<w-20;x+=46){line(c,'#141a28',3,x,30,x+23,11);line(c,'#141a28',3,x+23,11,x+46,30);disc(c,x+23,13,1.7,'#c08d5c',null)}
    line(c,'#8a5535',2.2,-4,32,w+4,32);
    for(let x=4;x<w-10;x+=25)box(c,x,3,15,7,'#4a3229',INK,1.2);
    line(c,INK,7,-8,1.5,w+8,1.5);line(c,'#9fb0bf',3.6,-7,1,w+7,1);line(c,'#fff2d8',1,-6,-.4,w+6,-.4);
    c.strokeStyle='#0a0d18';c.lineWidth=2.6;c.beginPath();c.moveTo(0,35);
    for(let x=0;x<w;x+=95)c.quadraticCurveTo(min(w,x+47),51,min(w,x+95),35);c.stroke();
    for(let x=47;x<w-8;x+=95){const warm=rnd(x+b.startX)>.5;box(c,x-7,20,14,5,warm?'#ffb65e':AQUA,INK,1.2);glow(c,x,23,30,warm?'255,170,80':'90,235,225',.34)}
    for(const x of [2,w-2]){box(c,x-6,7,12,27,'#c98a35',INK,1.6);line(c,'#221a1a',3.4,x-5,15,x+5,10);line(c,'#221a1a',3.4,x-5,25,x+5,20)}
    sheets.set(key,a);return a;
  }
  function sidings(c,s,cam){
    const foot=s.level.works?.sidings;
    if(foot==null)return;
    const top=-(s.p.frameLift||0);
    for(const pass of [1,0])for(const b of s.rides){
      if(b.kind!=='train'||(b.y<430)!=!!pass||b.x>cam+1320||b.x+b.w<cam-40||b.y>top+760)continue;
      const a=trestle(s.level,b,foot);c.drawImage(a,b.x-12,b.y-8,a.width/D,a.height/D);
    }
  }
  function back(c,s,cam){
    sidings(c,s,cam);
    const rooms=s.level.works?.rooms;
    if(!rooms)return;
    const top=-(s.p.frameLift||0);
    rooms.forEach((r,i)=>{
      if(r.x>cam+1700||r.x+r.w<cam-420)return;
      const a=sheet(s.level,r,i);
      if(r.y>top+760||r.y+r.h<top-40)return;
      const x0=max(r.x,cam-30),x1=min(r.x+r.w,cam+1310);
      if(x1>x0)c.drawImage(a,(x0-r.x)*a.d,0,(x1-x0)*a.d,a.height,x0,r.y,x1-x0,r.h);
    });
  }
  window.RainScenesA={back,styles};
})();
