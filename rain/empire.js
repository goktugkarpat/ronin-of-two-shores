/* The Sunken Empire, streets 7-13: sky, far city, painted shore, monuments,
   interiors and near silhouettes scroll and climb at their own depth. */
(() => {
  'use strict';
  const {sin,cos,min,max,abs,floor,ceil,sign,PI}=Math;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const wrap=(x,n)=>((x%n)+n)%n;
  const mix=(a,b,u)=>a+(b-a)*u;
  const rnd=i=>{const a=sin(i*151.31+4.7)*4871.13;return a-floor(a)};
  // Vertical depth of each layer: how far it sinks per pixel climbed.
  const DEEP={sky:.05,cloud:.085,far:.12,town:.17,plate:.25,mid:.46,wall:.5,front:1.12};
  // One colour identity per street. `hours` runs from its first step to its
  // last: [upper light, horizon, foot] painted over the finished backdrop.
  const streets={
    7:{sky:'sky7',far:'#4a5690',town:'#2a3565',haze:'#8d8fd0',win:'#ffd79a',neon:'#74e9ff',tone:'ice',
      hours:[['#0a1a3c8a','#1a2c5a3a','#0a162e66'],['#6b4a8a3a','#f59ac424','#141a3a52']],
      rooms:[[.23,.46,'emp7b',0],[.7,.86,'emp7b',1]]},
    8:{sky:'sky8',far:'#84447c',town:'#4b2256',haze:'#ff9a78',win:'#ffbf6a',neon:'#59f0e0',tone:'opal',
      hours:[['#ff7a3c1e','#ff9a5a14','#1c0f2a40'],['#140a3a58','#2a145044','#0c0a2464']],
      rooms:[[.2,.4,'emp8b',0],[.64,.82,'emp8b',1]]},
    9:{sky:'sky9',far:'#37317a',town:'#1f1b4c',haze:'#7a58c4',win:'#ffd79a',neon:'#ff62d4',tone:'opal',
      hours:[['#0b0a2c5c','#24164a30','#0a0a2050'],['#2a0f4a34','#8a2a7a1c','#120a2a4c']],
      rooms:[[.16,.42,'emp9c',0],[.55,.76,'emp9b',0]]},
    10:{far:'#0d4a4e',town:'#083438',haze:'#2fd0b8',win:'#ffc46a',neon:'#4dffe0',tone:'ice',
      hours:[['#04202a4a','#06363a22','#021a2050'],['#02121e94','#06483a30','#00141c80']],
      rooms:[[.22,.42,'emp10b',0],[.62,.8,'emp10b',1]]},
    11:{far:'#1d3d5a',town:'#10253c',haze:'#5fa8d8',win:'#ffb35c',neon:'#54d8ff',tone:'ice',
      hours:[['#06142a5a','#0c22402a','#060f2050'],['#1a0a1a7a','#2a182a3a','#0a0a1870']],
      rooms:[[.2,.38,'emp11b',0],[.6,.78,'emp11b',1]]},
    12:{sky:'sky12',far:'#1d3a5c',town:'#0e2039',haze:'#b4522c',win:'#ff9d4c',neon:'#4fe2ff',tone:'ice',
      hours:[['#050f2466','#0a1a3428','#080c1e58'],['#2a0c1460','#8a2c0c2c','#1c0a1266']],
      rooms:[[.34,.52,'emp12b',0],[.72,.89,'emp12b',1]]},
    13:{sky:'sky13',far:'#6a141a',town:'#360b14',haze:'#e0391f',win:'#ffba52',neon:'#ff4a34',tone:'gold',
      hours:[['#2a040c40','#3a08081a','#10060e58'],['#0c02088c','#5a08102e','#0a040c80']],
      rooms:[[.28,.48,'emp13b',0],[.64,.81,'emp13b',1]]}
  };
  // Artwork is loaded a street ahead and released two streets behind.
  const pics={};
  const wanted=i=>{
    const k=i-7,a=streets[i];if(!a)return [];
    const list=[...new Set(a.rooms.map(r=>r[2]))];
    if(a.sky)list.unshift(a.sky,'empire'+k+'-cut');
    list.push(...({7:'z-tugla z-tas z-demir z-tower z-skylight z-cini empire5-cut',8:'z-tas z-kursun z-tower z-cini',9:'z-tas z-kursun z-tower z-cini',10:'z-tugla z-tas z-tower z-cistern c-pillar',
      11:'z-demir z-tas z-cini z-foundry',12:'z-demir z-kursun z-foundry z-tas empire5-cut',13:'z-rampart z-kursun z-tower z-demir z-tas z-cini'}[i]).split(' '));
    return list.concat({7:['lay-gemi','lay-vinc'],8:['lay-dal','lay-kubbe'],9:['lay-minare','lay-kubbe','lay-kandil','lay-dal'],
      10:['lay-sutun'],11:['lay-loko'],12:['lay-vinc','lay-loko'],13:['lay-kule','lay-sanduka','lay-kandil','lay-kubbe']}[i]);
  };
  // Only what is really in rain/art, so a missing sheet never asks the disk.
  const have=new Set(('lay-minare lay-kubbe lay-sutun lay-dal lay-kule lay-vinc lay-loko lay-kandil lay-sanduka lay-gemi c-pillar z-tas z-tugla z-kursun z-mermer z-demir z-cini z-tower z-rampart z-cistern z-skylight z-foundry emp7b emp8b emp9b emp9c emp10b emp11b emp12b emp13b sky7 sky8 sky9 sky12 sky13 empire0-cut empire1-cut empire2-cut empire5-cut empire6-cut').split(' '));
  const panorama=name=>/^(?:sky\d+|empire\d+-cut)$/.test(name);
  function forget(name){
    if(panorama(name))RainCity.forgetImage(pics,name);
    else delete pics[name]; // Masonry is borrowed from RainGround.
  }
  function pic(name){
    let im=pics[name];
    if((!im||im.retryAt&&performance.now()>=im.retryAt)&&have.has(name)){
      if(panorama(name)){
        const layer=RainCity.paintedImage(pics,name);
        return layer.painted?layer:null;
      }
      const masonry=window.RainGround?.elevation?.(name);
      if(masonry){masonry.painted=true;return pics[name]=masonry}
      im=pics[name]=RainCity.picture(name);
      RainCity.decode(im).then(()=>im.painted=true,()=>{im.retryAt=performance.now()+12000});
    }
    return im&&im.painted?im:null;
  }
  let stocked=-1,generation=0;
  function release(){
    stocked=-1;generation++;
    for(const name in pics)forget(name);
  }
  function retain(i){
    const keep=new Set([...wanted(i-1),...wanted(i),...wanted(i+1)]);
    for(const n in pics)if(!keep.has(n))forget(n);
  }
  function preload(i){
    if(stocked!==-1&&stocked!==i){generation++;stocked=-1}
    retain(i);
    const tasks=[];
    for(const n of wanted(i)){
      if(!have.has(n)||pic(n))continue;
      const plate=pics[n];
      if(plate?.retryAt)tasks.push(false);
      else if(plate)tasks.push(plate.task||RainCity.decode(plate));
    }
    return Promise.all(tasks).then(list=>list.every(Boolean),()=>false);
  }
  function stock(i){
    if(i===stocked)return;stocked=i;
    const visit=++generation;
    retain(i);
    for(const n of wanted(i))pic(n);
    setTimeout(()=>{if(generation===visit)for(const n of wanted(i+1))pic(n)},2500);
    bakeAhead(i,visit);
  }
  // Big pieces are painted one by one in the quiet between frames, so walking
  // into a hall or up to a monument never has to stop and paint it.
  function bakeAhead(i,visit){
    // A first draw also unpacks the picture itself; do that here as well.
    const unpack=n=>()=>{const im=pic(n);if(im){const a=document.createElement('canvas');a.width=a.height=32;a.getContext('2d').drawImage(im,-im.width/2,-im.height/2)}};
    const jobs=[...new Set(streets[i].rooms.map(r=>r[2]))].map(unpack);
    jobs.push(eye,()=>pier(i,0),()=>pier(i,1),()=>pier(i,2),()=>eaves(i),()=>islet(i),
      ...nearSet[i].map(n=>()=>shade(n,i)),
      ...[...new Set((stands[i]||[]).map(q=>q[1]))].map(n=>()=>n.startsWith('lay-')?piece(n,i):stone(n,i)),
      ...({9:['lay-kubbe'],11:['lay-loko'],12:['lay-loko'],13:['lay-kubbe','lay-sanduka']}[i]||[]).map(n=>()=>piece(n,i)));
    if(i===9||i===13)jobs.push(()=>pic('lay-kandil')&&hall('lay-kandil',i));
    if(i===10||i===11)jobs.push(()=>overhead(i));
    const idle=f=>window.requestIdleCallback?requestIdleCallback(f,{timeout:400}):setTimeout(f,60);
    const until=performance.now()+6000;
    const step=()=>{
      if(generation!==visit||!jobs.length)return;
      if(performance.now()<until&&!wanted(i).every(n=>!have.has(n)||pics[n]?.painted||pics[n]?.retryAt))return void setTimeout(step,150);
      try{jobs.shift()()}catch(error){console.warn('Palace preview deferred',error)}
      idle(step);
    };
    setTimeout(step,80);
  }
  let kit,bg;
  const cut=(...a)=>kit.cutout(...a);

  /* ---------- Sky ---------- */
  function hour(i,j){
    return cut('hour-'+i+j,8,256,c=>{
      const g=c.createLinearGradient(0,0,0,256),a=streets[i].hours[j];
      g.addColorStop(0,a[0]);g.addColorStop(.5,a[1]);g.addColorStop(1,a[2]);
      c.fillStyle=g;c.fillRect(0,0,8,256);
    },1);
  }
  function cloudBank(i,v){
    const a=streets[i];
    return cut('bank-'+i+v,900,210,c=>{
      for(let n=0;n<26;n++){
        const u=rnd(n+v*40+i),x=90+u*720,y=118+34*sin(u*9+v)-rnd(n*3+v)*44,r=36+58*rnd(n*7+v+i);
        const g=c.createRadialGradient(x-r*.2,y-r*.35,0,x,y,r);
        g.addColorStop(0,a.haze+'30');g.addColorStop(.5,a.far+'2a');g.addColorStop(1,a.far+'00');
        c.save();c.translate(0,y*.42);c.scale(1,.58);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
      }
    },.6);
  }
  function sky(i,t,q,rise){
    const im=pic(streets[i].sky);if(!im)return false;
    const w=1500,h=w*im.height/im.width;
    bg.drawImage(im,-(w-1280)*(i===9||i===13?.5+.3*(q-.5):q),-40+min(40,rise*DEEP.sky),w,max(h,790));
    for(let j=0;j<5;j++){
      const s=1+.35*j,x=wrap(j*610+t*(5+4*j)-q*180*s,2240)-930;
      bg.globalAlpha=.75;
      bg.drawImage(cloudBank(i,j%3),x,30+38*j+rise*DEEP.cloud*s,900*s*.9,180*s*.9);
    }
    bg.globalAlpha=1;
    if(i===12)storm(t,q);
    if(i===13)corona(t,q,rise,im);
    return true;
  }
  // Lightning: two irregular strikes in a long cycle. A slow afterglow, no strobe.
  function bolt(v){
    return cut('bolt-'+v,240,420,(c,p,l)=>{
      let x=120,y=0,d='M120 0';const twigs=[];
      for(let j=0;j<17;j++){
        x+=(rnd(j*5+v*31)-.5)*46;y+=16+rnd(j+v*9)*16;d+='L'+x.toFixed(1)+' '+y.toFixed(1);
        if(j%4===2){
          let a=x,b=y,e='M'+a+' '+b;
          for(let k=0;k<5;k++){a+=(rnd(j+v)>.5?1:-1)*(6+15*rnd(k+j*3));b+=10+rnd(k*3+v)*15;e+='L'+a.toFixed(1)+' '+b.toFixed(1)}
          twigs.push(e);
        }
      }
      for(const [w,a] of [[17,'#3f7dff12'],[9,'#5f9cff28'],[4,'#a5d0ffa0'],[1.6,'#ffffff']])l(a,w,d);
      for(const e of twigs){l('#5f9cff30',5,e);l('#cfe4ff',1,e)}
    },1);
  }
  function storm(t,q){
    const n=floor(t/5.3),u=wrap(t,5.3)-rnd(n)*2.6;
    if(u<0||u>1.1)return;
    const a=(u<.05?u/.05:Math.exp(-4.6*(u-.05)))*(.75+.25*q);
    const x=140+rnd(n*3)*1000;
    bg.save();bg.globalCompositeOperation='lighter';
    bg.globalAlpha=a;bg.drawImage(bolt(n%3),x-120,-26,240,390);
    bg.save();bg.translate(x,60);bg.scale(3.4,1.25);kit.glow(bg,0,0,170,'#6aa4ff66',a);bg.restore();
    bg.restore();
  }
  function corona(t,q,rise,im){
    // The ring burns hotter towards the tomb.
    bg.save();bg.globalCompositeOperation='lighter';
    const x=640-(1500-1280)*.3*(q-.5),y=130+min(40,rise*DEEP.sky);
    bg.translate(x,y);
    for(let j=0;j<2;j++){
      bg.save();bg.rotate(t*(j?-.021:.03)+j);bg.scale(1,.86+j*.2);
      bg.globalAlpha=(.2+.34*q)*(.8+.2*sin(t*1.3+j*2));bg.drawImage(flareRing(),-300,-300,600,600);bg.restore();
    }
    bg.restore();
  }
  function flareRing(){
    return cut('flare-ring',300,300,c=>{
      c.translate(150,150);
      for(let j=0;j<90;j++){
        const a=j/90*2*PI,r=52+6*rnd(j),n=16+72*rnd(j*3)*rnd(j*7);
        const g=c.createLinearGradient(cos(a)*r,sin(a)*r,cos(a)*(r+n),sin(a)*(r+n));
        g.addColorStop(0,'#ff8a3c66');g.addColorStop(1,'#ff2a1000');
        c.strokeStyle=g;c.lineWidth=2+5*rnd(j*11);c.beginPath();c.moveTo(cos(a)*r,sin(a)*r);
        c.quadraticCurveTo(cos(a+.05)*(r+n*.5),sin(a+.05)*(r+n*.5),cos(a+.11)*(r+n),sin(a+.11)*(r+n));c.stroke();
      }
    },1);
  }

  /* ---------- The far city: New Bosphorus behind the old one ---------- */
  function town(i,near){
    const a=streets[i];
    return cut('town-'+i+near,1500,430,(c,p,l)=>{
      const g=c.createLinearGradient(0,40,0,430),body=near?a.town:a.far;
      g.addColorStop(0,body+(near?'ff':'d0'));g.addColorStop(.55,body+(near?'f0':'a8'));g.addColorStop(.86,a.haze+(near?'70':'38'));g.addColorStop(1,a.haze+'00');
      const salt=i*100+near*37;let x=-30,j=0;
      const box=(x,y,w,h,z,al=1)=>{c.globalAlpha=al;c.fillStyle=z;c.fillRect(x,y,w,h);c.globalAlpha=1};
      // Lit rows come in clusters: whole floors, stairwells, a few late desks.
      const panes=(x,y,w,h,n)=>{
        const px=near?4:3.4,py=near?6:5;
        for(let r=0;r*py<h-6;r++){
          const floorLit=rnd(n*3.1+r*7.7);
          for(let q=0;q*px<w-3;q++){
            const z=rnd(q*7.3+r*3.1+n*1.7);
            if(floorLit<.72?z<.8:z<.24)continue;
            const cool=rnd(n+r*2.3)>.86;
            box(x+2+q*px,y+3+r*py,px-1.5,py-3,cool?a.neon:a.win,(near?.82:.5)*(.35+.65*rnd(q+r*9+n))*(1-r*py/420));
          }
        }
      };
      while(x<1500){
        const r=rnd(salt+j),old=rnd(salt+j*5+1)<(i===9||i===13?.4:.24);
        const w=old?52+60*r:22+40*r,h=near?70+150*rnd(salt+j*3)*rnd(salt+j*7+2):100+250*rnd(salt+j*3)*rnd(salt+j*9);
        const y=340-h;
        c.fillStyle=g;c.beginPath();
        if(old){
          const m=x+w/2,d=310-h*.35;
          c.rect(x,d,w,430);c.moveTo(m-w*.4,d);c.bezierCurveTo(m-w*.38,d-w*.5,m+w*.38,d-w*.5,m+w*.4,d);
          c.rect(m-.7,d-w*.52,1.4,w*.2);
          for(const e of [x-5,x+w+2]){c.rect(e,d-w*.8,3.4,430);c.rect(e-1.3,d-w*.5,6,3);c.rect(e-1.3,d-w*.22,6,3);c.moveTo(e-.4,d-w*.8);c.lineTo(e+1.7,d-w*.8-22);c.lineTo(e+3.8,d-w*.8)}
          c.fill();
          l(a.haze+'8c',1.1,'M'+(m-w*.34)+' '+(d-w*.12)+'C'+(m-w*.2)+' '+(d-w*.4)+' '+m+' '+(d-w*.38)+' '+(m+w*.1)+' '+(d-w*.35));
          for(let e=x+5;e<x+w-6;e+=6)box(e,d+5,2.2,5,a.win,.5+.5*rnd(e));
          for(const e of [x-5,x+w+2])for(const z of [.5,.22])box(e-1.3,d-w*z-1.6,6,1.4,a.win,.9);
        }else{
          const step=6+22*rnd(salt+j*13),in1=w*(.12+.2*rnd(salt+j*19)),kind=rnd(j*31+salt);
          c.rect(x,y+step,w,430);c.rect(x+in1,y,w-2*in1,step+2);
          if(kind>.78){c.moveTo(x+in1,y);c.quadraticCurveTo(x+w/2,y-w*.2,x+w/2,y-w*.75);c.quadraticCurveTo(x+w/2,y-w*.2,x+w-in1,y)}
          else if(kind>.55)c.rect(x+w*.5-.8,y-34-20*r,1.6,60);
          else if(kind>.35){c.rect(x+in1+2,y-7,w*.2,8);c.rect(x+w-in1-w*.2,y-11,w*.14,12)}
          c.fill();
          // Moon side, shadow side, floor courses.
          box(x,y+step,1.4,330-y,a.haze,near?.5:.35);box(x+in1,y,1.2,step,a.haze,near?.5:.35);
          const sh=c.createLinearGradient(x,0,x+w,0);sh.addColorStop(.35,'#04061200');sh.addColorStop(1,near?'#04061280':'#0406123c');c.fillStyle=sh;c.fillRect(x,y+step,w,330-y);
          for(let e=y+step+18;e<330;e+=24)box(x,e,w,1,'#040612',.35);
          panes(x+in1,y,w-2*in1,step,j+salt);panes(x,y+step,w,330-y-step,j*3+salt);
          if(rnd(j*11+salt)>.7){
            // A lit sign down one face: strokes, not letters.
            const sx=x+w-6,sy=y+step+12,sh2=46+40*r;
            box(sx-1,sy-3,7,sh2+6,'#060814',.85);
            for(let e=0;e<sh2;e+=8){box(sx+.6,sy+e,4,1.4,a.neon,.95);box(sx+(e%16?3:.8),sy+e+1,1.3,5,a.neon,.95)}
            kit.glow(c,sx+3,sy+sh2/2,sh2*.7,a.neon+'60',near?.8:.5);
          }
          if(kind>.55&&kind<=.78)kit.glow(c,x+w*.5,y-34-20*r,9,'#ff5048',.9);
        }
        x+=w+(near?rnd(j*17+salt)*46:rnd(j*17+salt)*14);j++;
      }
      if(!near){
        // The strait bridge, hung between two needle towers.
        c.globalAlpha=.85;
        l(body,4,'M930 330H1400');l(body,2,'M930 322Q960 210 1010 204Q1165 372 1320 204Q1370 210 1400 322');
        for(const e of [1010,1320]){l(body,7,'M'+e+' 200V380');kit.glow(c,e,199,15,'#ff4a4a',1)}
        for(let e=936;e<1400;e+=13){c.fillStyle=a.win;c.fillRect(e,328,2,1.6)}
        c.globalAlpha=1;
      }
    },1.5);
  }
  function farCity(s,i,t,q,rise){
    const a=streets[i],y={7:-118,8:14,9:-40,12:-40,13:26}[i];
    bg.drawImage(town(i,0),-(1700-1280)*q*.7,y+rise*DEEP.far,1700,440);
    lanes(i,t,q,rise);
    bg.drawImage(town(i,1),-(2000-1280)*q*.8,y+54+rise*DEEP.town,2000,420);
  }
  // Two lanes of courier skiffs and one patrol ship carrying the imperial seal.
  function lanes(i,t,q,rise){
    const a=streets[i];
    bg.save();bg.globalCompositeOperation='lighter';
    for(let j=0;j<22;j++){
      const d=j%2?1:-1,v=16+16*rnd(j),x=wrap(rnd(j*3)*1500+d*t*v-q*200,1400)-60;
      const y=(i===7?20:118)+(j%2?0:30)+9*sin(j*2.1)+rise*(DEEP.far+.02);
      bg.globalAlpha=.35+.5*rnd(j*7);bg.fillStyle=j%5?a.win:a.neon;bg.fillRect(x,y,d*9,1.5);
      bg.globalAlpha*=.4;bg.fillRect(x-d*16,y+.3,d*16,.9);
    }
    bg.restore();
    const x=wrap((i===13?1620:1180)-t*9-q*420,1900)-300,y=(i===7?-6:70)+7*sin(t*.4)+rise*.15;
    bg.save();bg.translate(x,y);bg.drawImage(airship(i),-120,-34,240,84);
    kit.glint(-96,8,9,'red',.4+.4*sin(t*2.2)**8);
    hologram(i,0,96,118,t,.62);
    bg.restore();
  }
  function airship(i){
    const a=streets[i];
    return cut('airship-'+i,240,84,(c,p,l)=>{
      const g=c.createLinearGradient(0,4,0,60);g.addColorStop(0,a.haze);g.addColorStop(.4,a.far);g.addColorStop(1,'#0a0c1c');
      p(g,'M6 30Q40 4 130 5Q210 7 236 29Q206 54 130 55Q42 54 6 30Z');
      p('#0a0c1c','M8 30L-2 12H22L40 24ZM8 31L-2 50H24L42 38Z M92 54H164L154 68H104Z');
      l(a.haze,1,'M10 28Q60 10 130 10Q200 12 230 28');
      l('#0a0c1c80',1,'M60 12Q52 30 60 48M100 6Q94 30 100 55M150 6Q156 30 150 55M190 12Q198 30 190 48');
      c.fillStyle=a.win;for(let x=106;x<152;x+=7)c.fillRect(x,58,4,4);
      c.fillStyle=a.neon;c.fillRect(112,68,32,1.6);
    },1.4);
  }
  // A tughra: three standards, two loops and the long arms, traced in light.
  function seal(i){
    const a=streets[i];
    return cut('tughra-'+i,280,230,(c,p,l)=>{
      const lines=[
        'M118 176L112 44Q104 62 88 76M142 172L138 30Q129 50 112 66M166 170L164 48Q156 64 142 78',
        'M168 138C120 60 36 58 22 104C12 142 84 170 168 152',
        'M164 134C126 86 62 84 50 110C44 134 98 150 164 144',
        'M112 150Q170 118 268 142M118 162Q180 132 262 158Q226 156 206 170',
        'M84 196C70 176 104 162 142 170C188 178 206 196 176 206C142 216 98 212 84 196Z',
        'M100 194Q132 176 176 196M112 204Q140 188 164 204M128 170V206M150 170V208'];
      c.lineCap='round';c.lineJoin='round';
      for(const [w,al] of [[15,'14'],[9,'26'],[5,'66']])for(const d of lines)l(a.neon+al,w,d);
      for(const d of lines)l('#f2ffff',1.7,d);
      c.globalCompositeOperation='destination-out';
      for(let y=0;y<230;y+=3){c.fillStyle='#0006';c.fillRect(0,y,280,1)}
    },1.3);
  }
  function hologram(i,x,y,size,t,alpha){
    const im=seal(i),h=size*230/280,k=im.height/6;
    bg.save();bg.globalCompositeOperation='lighter';
    const base=alpha*(.82+.12*sin(t*1.7+x)+.06*sin(t*7.3));
    for(let j=0;j<6;j++){
      const slip=max(0,sin(t*1.1+j*1.9+x*.01)-.93)*90*(j%2?1:-1);
      bg.globalAlpha=base*(j%2?.94:1);
      bg.drawImage(im,0,j*k,im.width,k,x-size/2+slip,y-h/2+j*h/6,size,h/6+.4);
    }
    bg.restore();
    kit.glow(bg,x,y,size*.7,streets[i].neon+'2e',alpha);
  }

  /* ---------- The painted shore and what lies above and below it ---------- */
  function crown(k){
    // Trees cut by the plate's own top edge grow on, then thin into sky.
    const im=pic('empire'+k+'-cut');
    return im&&cut('crown-'+k,1640,190,c=>{
      c.save();c.translate(0,190);c.scale(1,-1);c.drawImage(im,0,0,im.width,220,0,0,1640,190);c.restore();
      // Whole finials are not mirrored, only the trees grow on.
      if(k===1)for(const x of [635,1006])c.clearRect(x-16,0,32,190);
      c.globalCompositeOperation='destination-out';
      for(let j=0;j<150;j++){
        const x=rnd(j)*1640,y=rnd(j*3)**1.6*150-20,r=26+44*rnd(j*7);
        kit.glow(c,x,y,r,'#000000',1);
      }
      const g=c.createLinearGradient(0,0,0,190);g.addColorStop(0,'#000');g.addColorStop(.3,'#000');g.addColorStop(1,'#0000');
      c.fillStyle=g;c.fillRect(0,0,1640,190);
    },1);
  }
  // The same for a single cut-out whose top meets the edge of the view.
  function fringe(im,x,y,w,h){
    const f=cut('fringe-'+im.width+'-'+im.height,w,h,c=>{
      const d=im.width/w;c.save();c.translate(0,h);c.scale(1,-1);c.drawImage(im,0,0,im.width,h*d,0,0,w,h);c.restore();
      c.globalCompositeOperation='destination-out';
      for(let j=0;j<60;j++)kit.glow(c,rnd(j)*w,rnd(j*3)**1.5*h*.8-12,20+40*rnd(j*7),'#000000',1);
      const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#000');g.addColorStop(.3,'#000');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,w,h);
    },1);
    bg.drawImage(f,x,y-h+1,w,h);
  }
  // The city above the cistern: brick drum, a blind gallery and street
  // grates with neon falling through. For the old line, the cavern roof.
  function overhead(i){
    const k=i-7,im=kit.plate(i),kin=pic(i===10?'z-cistern':'z-foundry'),lip=pic('z-tas');
    return cut('overhead-'+i+!!im.painted+!!kin+!!lip,1640,640,(c,p,l)=>{
      const a=streets[i];c.imageSmoothingQuality='high';
      if(i===10){
        // An older, drier gallery stands on the vaults.
        lay(c,'tugla',0,0,1640,170,330,40,90);
        if(kin)for(let j=0;j<2;j++){c.save();if(j){c.translate(1640,0);c.scale(-1,1)}c.drawImage(kin,0,0,1536,850,0,130,820.5,454);c.restore()}
      }else for(let y=0,r=0;y<640;y+=150,r++)for(let x=0,n=0;x<1640;x+=330,n++){
        c.save();c.translate(x+(n%2?330:0),y+(r%2?150:0));c.scale(n%2?-1:1,r%2?-1:1);
        c.drawImage(im,70,4,330,150,0,0,330.6,150.6);c.restore();
      }
      if(i===11&&kin){
        // Ironwork of the closed upper line, half lost in the rock.
        c.save();c.globalAlpha=.9;c.drawImage(kin,0,0,1536,280,0,420,1640,130);c.restore();
      }
      const y=i===10?574:548;
      lay(c,'tas',0,y,1640,640-y,260,70,30);
      const v=c.createLinearGradient(0,y,0,640);v.addColorStop(0,'#ffd8a040');v.addColorStop(.1,'#04101a30');v.addColorStop(.5,'#04101ab0');v.addColorStop(.58,'#04101a40');v.addColorStop(1,'#02080eee');c.fillStyle=v;c.fillRect(0,y,1640,640-y);
      const g=c.createLinearGradient(0,0,0,640);
      g.addColorStop(0,i===10?'#02100fd8':'#030a14e8');g.addColorStop(.5,i===10?'#042422a0':'#06182890');g.addColorStop(1,i===10?'#04242240':'#06182840');
      c.fillStyle=g;c.fillRect(0,0,1640,640);
      if(i===10)for(let j=0;j<8;j++)kit.glow(c,120+j*200,430,120,j%3?'#ffa85a2e':a.neon+'2c',1);
      for(let j=0;j<5;j++){
        const x=120+j*330+60*rnd(j),h=180+260*rnd(j*3);
        loom(c,[[x,0],[x+14,h*.3],[x-8,h*.6],[x+30,h]],a.neon,3+j%3,j);kit.glow(c,x+30,h,44,a.neon+'70',1);
        c.fillStyle='#0a1420';c.fillRect(x+20,h-7,20,14);c.fillStyle=a.neon;c.fillRect(x+24,h-2,9,2);
      }
      loom(c,[[-10,y+20],[300,y+34],[700,y+18],[1100,y+36],[1650,y+20]].map(([x,q])=>[x,q]),a.neon,1,2);
      for(let j=0;j<(i===10?60:18);j++){
        const x=rnd(j)*1640,q=y+8,h=20+60*rnd(j*5);
        l(j%3?'#14261c':'#29452a',1+1.6*rnd(j),'M'+x+' '+q+'q'+(8*sin(j))+' '+h*.5+' '+(5*cos(j*3))+' '+h);
        for(let n=0;n<7;n++){c.fillStyle=n%2?'#33572f':'#1a3622';c.beginPath();c.ellipse(x+7*sin(n*2+j),q+h*n/7,3+3*rnd(n+j),2,n,0,7);c.fill()}
      }
      // Ragged foot: stones hang into the painting below instead of a ruled line.
      c.globalCompositeOperation='destination-out';
      for(let x=0;x<1640;x+=15){c.fillStyle='#000';const q=16*rnd(x)**1.5;c.fillRect(x,640-q,15.5,q)}
    },.9);
  }
  // Called by city.js inside the camera move that frames the painting.
  // Until the cut skyline has loaded the whole painting stands in: its own sky
  // dissolves upward through cloud, so no ruled edge shows when the camera climbs.
  function dissolved(i,plate){
    return cut('dissolved'+i+(plate.src||'').slice(-14),1640,720,c=>{
      c.drawImage(plate,0,0,1640,720);
      c.globalCompositeOperation='destination-out';
      const g=c.createLinearGradient(0,0,0,250);g.addColorStop(0,'#000');g.addColorStop(.3,'#000000d8');g.addColorStop(.7,'#00000048');g.addColorStop(1,'#0000');
      c.fillStyle=g;c.fillRect(0,0,1640,250);
      for(let n=0;n<34;n++){
        const x=1640*rnd(n*3+i),y=30+150*rnd(n*5+i),d=60+80*rnd(n*7+i),q=c.createRadialGradient(0,0,0,0,0,d);
        q.addColorStop(0,'#0000009a');q.addColorStop(.5,'#00000048');q.addColorStop(1,'#0000');
        c.save();c.translate(x,y);c.scale(2.3,.62);c.fillStyle=q;c.fillRect(-d,-d,d*2,d*2);c.restore();
      }
    },1);
  }
  function shore(i,plate,x,y,w,h,rise){
    const k=i-7,a=streets[i],im=a.sky&&pic(a.sky)&&pic('empire'+k+'-cut');
    if(a.sky){
      bg.drawImage(im||(plate.width?dissolved(i,plate):plate),x,y,w,h);
      if(im&&(k===1||k===2)&&rise>0)bg.drawImage(crown(k),x,y-189,w,190);
    }else{
      bg.drawImage(plate,x,y,w,h);
      if(rise>4){bg.drawImage(overhead(i),x,y-622,w,640)}
    }
    // The opaque lower bank is already on the cut skyline. Sample its
    // own pixels so a ripple never forces a second full plate to upload.
    const bank=im||plate,wet={8:563,10:512,12:510}[i];
    const m=bg.getTransform(),floorY=(bg.canvas.height-m.f)/m.d;
    if(wet&&!kit.still){
      // The painted reflections bend with the swell; the banks stay put.
      const t=performance.now()/1000,sy=bank.height/h,sx=bank.width;
      for(let v=wet;v<h-8&&y+v<floorY;v+=9){
        const d=(v-wet)/(h-wet),o=sin(t*1.7+v*.21)*(1.2+5*d)+cos(t*.9+v*.07)*(1+3*d);
        bg.globalAlpha=.34+.34*d;bg.drawImage(bank,0,v*sy,sx,9*sy,x+o,y+v,w,9.4);
      }
      bg.globalAlpha=1;
    }
    if(y+h<floorY){
      bg.save();bg.translate(0,2*(y+h)-.8);bg.scale(1,-1);
      bg.drawImage(bank,0,bank.height*.76,bank.width,bank.height*.24,x,y+h-h*.24,w,h*.24);bg.restore();
    }
  }
  function behind(s,cam,t,q,rise){
    const i=s.index;stock(i);
    const a=streets[i];
    if(!a.sky||!pic(a.sky)){
      // The alpha-cut upper city is drawn before the sky may have decoded.
      // Paint its own complete dawn first, never last frame's skyline.
      if(a.sky||Math.abs(rise)>180){
        const plate=kit.plate(i);
        bg.drawImage(plate,-360*q,-8,1640,736);
      }
      return false;
    }
    sky(i,t,q,rise);farCity(s,i,t,q,rise);
    return true;
  }

  /* ---------- Rooms: the street passes through its monuments ---------- */
  // Painted materials (rain/art/z-*), laid at `px` screen pixels per swatch.
  const inked=(...n)=>n.every(q=>pic('z-'+q));
  function lay(c,name,x,y,w,h,px,ox=0,oy=0){
    const im=pic('z-'+name);if(!im)return false;
    const ph=px*im.height/im.width;
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.imageSmoothingQuality='high';
    for(let v=y-wrap(oy,ph);v<y+h;v+=ph)for(let u=x-wrap(ox,px);u<x+w;u+=px)c.drawImage(im,u,v,px+.4,ph+.4);
    c.restore();return true;
  }
  // Night of the street over everything painted on the canvas so far.
  function dusk(c,w,h,i,amt=.42){
    const a=streets[i];c.save();c.globalCompositeOperation='source-atop';
    c.globalAlpha=amt;c.fillStyle=['#0b1238','#1c0f32','#110d38','#04201f','#071a2c','#0a1022','#23070e'][i-7];c.fillRect(0,0,w,h);
    c.globalAlpha=.05;c.fillStyle=a.haze;c.fillRect(0,0,w,h);c.restore();
  }
  // A clamped cable run with a live thread in it.
  function loom(c,pts,neon,n=4,seed=0){
    c.save();c.lineCap='round';
    for(let j=0;j<n;j++){
      const o=(j-(n-1)/2)*3.4;
      for(const [col,w] of [['#04060e',4.2],[j===1?neon+'c0':['#2b2436','#3a2430','#1f2b3c'][(j+seed)%3],j===1?1.3:2]]){
        c.strokeStyle=col;c.lineWidth=w;c.beginPath();
        pts.forEach(([x,y],k)=>{const q=x+o+2.2*sin(k*2.1+j+seed);k?c.quadraticCurveTo(q+3*sin(k+j),(y+pts[k-1][1])/2,q,y):c.moveTo(q,y)});c.stroke();
      }
    }
    c.restore();
  }
  const skins={7:['tugla',360],8:['tas',330],9:['tas',300],10:['tugla',300],11:['demir',300],12:['demir',300],13:['rampart',620]};
  // Three faces, so a hall never shows the same pier twice in a row.
  function pier(i,v=0){
    const [name,px]=skins[i],a={...streets[i],neon:window.RainUnity?.palette(i).neon||streets[i].neon};
    if(!inked(name,'tas'))return null;
    // 40 px of soft shadow on both sides lets it stand in front of the room.
    return cut('pier-'+i+'-'+v,270,1024,(c,p,l)=>{
      const X=48,W=174;
      for(const d of [0,1]){
        const g=c.createLinearGradient(d?X+W-8:X+8,0,d?270:0,0);g.addColorStop(0,'#02040cd8');g.addColorStop(1,'#02040c00');
        c.fillStyle=g;c.fillRect(d?X+W-8:0,0,56,1024);
      }
      lay(c,name,X,0,W,1024,px,name==='rampart'?250:60,name==='rampart'?0:40);
      const bay=(y,h)=>{
        const im=pic('z-tower');
        if(im&&i!==11&&i!==12){
          // A lit window with its own painted reveal and sill.
          c.save();const m=c.createLinearGradient(0,0,0,1);c.beginPath();c.rect(X+22,y,W-44,h);c.clip();
          c.drawImage(im,172,0,430,600,X+22,y,W-44,h);c.restore();
        }else if(pic('z-foundry')){
          c.save();const d='M'+(X+44)+' '+(y+h)+'V'+(y+44)+'Q'+(X+46)+' '+(y+6)+' '+(X+W/2)+' '+(y+2)+'Q'+(X+W-46)+' '+(y+6)+' '+(X+W-44)+' '+(y+44)+'V'+(y+h)+'Z';
          l('#03050c',9,d);c.clip(new Path2D(d));
          if(i===12)c.drawImage(pic('z-foundry'),600,340,330,430,X+40,y,W-80,h);
          else{p('#04101a',d);kit.glow(c,X+W/2,y+h*.7,80,'#ffa24e90',1);lay(c,'demir',X+40,y+h*.62,W-80,h,150)}
          c.restore();l('#8a5a3a',1.4,d);
        }
      };
      const plaque=(y,h)=>{
        const x=X+34,w=W-68;
        c.fillStyle='#04060e';c.fillRect(x-7,y-7,w+14,h+14);
        lay(c,'tas',x-5,y-5,w+10,h+10,200,30*i,20);
        c.fillStyle='#03050cc0';c.fillRect(x-1,y-1,w+2,h+2);
        if(i===10||i===12||!lay(c,'cini',x+2,y+2,w-4,h-4,(w-4)*2,0,0))lay(c,'demir',x+2,y+2,w-4,h-4,(w-4)*4);
        c.fillStyle=['#0a184a70','#20103a58','#1c0f4a78','#042a2878','#062436a0','#0c102050','#4a081080'][i-7];c.fillRect(x+2,y+2,w-4,h-4);
        // A live circuit has been let into the glaze.
        const d='M'+(x+8)+' '+(y+h-10)+'V'+(y+30)+'L'+(x+28)+' '+(y+9)+'H'+(x+w-26)+'L'+(x+w-9)+' '+(y+26)+'V'+(y+h-34)+'L'+(x+w-30)+' '+(y+h-10)+'H'+(x+w*.52);
        for(const [q,al] of [[7,'14'],[3,'38'],[1.2,'b8']])l(a.neon+al,q,d);
        for(const [u,v] of [[8,h-10],[w*.52,h-10]]){c.fillStyle='#eaffff';c.beginPath();c.arc(x+u,y+v,2,0,7);c.fill()}
        kit.glow(c,x+w/2,y+h/2,60,a.neon+'18',1);
      };
      // A blind arch in the masonry with a small sign hung inside it.
      const blind=(y,sign)=>{
        const x=X+W/2,d=`M${x-46} ${y+190}V${y+58}Q${x-44} ${y+18} ${x} ${y}Q${x+44} ${y+18} ${x+46} ${y+58}V${y+190}Z`;
        l('#03050c',8,d);c.save();c.clip(new Path2D(d));lay(c,'tas',x-46,y,92,190,210,50*i,90);
        const g=c.createLinearGradient(x-46,0,x+46,0);g.addColorStop(0,'#02040cf0');g.addColorStop(.5,'#02040c90');g.addColorStop(1,'#02040cc0');c.fillStyle=g;c.fillRect(x-46,y,92,190);c.restore();
        l('#c9b69a50',1.6,d);p('#05070f',`M${x-56} ${y+190}h112v9h-112Z`);p('#9a8b7a70',`M${x-56} ${y+190}h112v2h-112Z`);
        if(!sign)return;
        l('#05070f',3,`M${x} ${y+14}V${y+56}`);p('#070a14',`M${x-24} ${y+56}h48v74h-48Z`);l('#6d5a4a',1.4,`M${x-24} ${y+56}h48v74h-48Z`);
        const m=[`M${x} ${y+70}q-15 14 -9 27q9 9 18 0q6 -13 -9 -27M${x} ${y+101}v16`,`M${x+9} ${y+74}a20 20 0 1 0 0 36a15 15 0 1 1 0 -36`][(i+v)%2];
        for(const [q,al] of [[6,'18'],[2.6,'48'],[1.2,'d0']])l(a.neon+al,q,m);kit.glow(c,x,y+93,66,a.neon+'2c',1);
      };
      // The service side of the wall: a meter box, its pipe and one live lamp.
      const meter=y=>{
        const x=X+44;l('#04060e',9,`M${x+22} ${y+58}V${y+128}`);l('#5a6472',4,`M${x+22} ${y+58}V${y+128}`);
        p('#04060e',`M${x-2} ${y-2}h50v64h-50Z`);lay(c,'demir',x,y,46,60,170,30,20);p('#0a0e18',`M${x+8} ${y+10}h30v16h-30Z`);p(a.neon+'c0',`M${x+12} ${y+16}h18v3h-18Z`);
        for(let n=0;n<4;n++)p('#04060ec0',`M${x+8} ${y+34+n*5}h30v2h-30Z`);kit.glow(c,x+21,y+18,30,a.neon+'30',1);
      };
      for(let n=0;n<4;n++){
        const y=20+n*256;
        if(v===1){bay(y,150);if(n%2)plaque(y+166,68);else meter(y+168)}
        else if(v===2)n%2?bay(y+20,150):blind(y,n===(i%2?0:2));
        else{bay(y,150);plaque(y+166,68)}
      }
      dusk(c,270,1024,i,i===10?.3:.2);
      for(let n=0;n<4;n++){const y=20+n*256;kit.glow(c,135,y+176,60,'#ffae5a40',1);kit.glow(c,135,y+200,54,a.neon+'24',1)}
      // Round it: dark flanks, a warm edge from the lamps and a cold one from the neon.
      const g=c.createLinearGradient(X,0,X+W,0);
      g.addColorStop(0,'#03050ee8');g.addColorStop(.12,'#03050e88');g.addColorStop(.32,'#03050e08');g.addColorStop(.7,'#03050e30');g.addColorStop(1,'#03050ef0');
      c.fillStyle=g;c.fillRect(X,0,W,1024);
      for(let j=0;j<60;j++){
        const y=rnd(j)*1024,h=8+30*rnd(j*3),e=rnd(j*7)>.5;
        c.globalAlpha=.25+.4*rnd(j*11);c.fillStyle=e?a.neon:'#ffb878';c.fillRect(e?X+W-2.4:X+.8,y,1.5,h);
        c.globalAlpha=.8;c.fillStyle='#03050e';c.fillRect(e?X+W-1-rnd(j*5)*3:X-1,y+h,4,3+6*rnd(j*9));
      }
      c.globalAlpha=1;
      loom(c,[0,1,2,3,4,5,6,7,8].map(n=>[X+W-15,n*128]),a.neon,4,i);
      for(let y=64;y<1024;y+=256){c.fillStyle='#070a14';c.fillRect(X+W-28,y,27,9);c.fillStyle='#b9824e80';c.fillRect(X+W-28,y,27,1.4)}
      if(i===10||i===8||i===13)for(let j=0;j<70;j++){
        c.globalAlpha=.7;c.fillStyle=i===10?(j%3?'#1d3a26':'#3c6536'):j%3?'#2a1c22':'#4c3a2c';
        c.beginPath();c.ellipse(X+rnd(j*3)**2*40,rnd(j)*1024,3+7*rnd(j*5),2+4*rnd(j*7),rnd(j)*3,0,7);c.fill();
      }
      c.globalAlpha=1;
    },1.4);
  }
  // A leaded dome: the flat painted sheet wrapped round a half sphere.
  function dome(c,p,l,x,b,r,a,tall=1.16){
    const im=pic('z-kursun'),t=b-r*tall;
    const half=y=>{const u=(b-y)/(r*tall);return r*Math.sqrt(max(0,1-u*u))*(1-.1*u*u)};
    c.save();c.beginPath();
    for(let j=0;j<=40;j++){const y=b-(b-t)*sin(j/40*PI/2);c.lineTo(x-half(y),y)}
    for(let j=40;j>=0;j--){const y=b-(b-t)*sin(j/40*PI/2);c.lineTo(x+half(y),y)}
    c.closePath();c.clip();
    for(let y=t;y<b;y+=1.6){
      const w=half(y+.8),n=18;
      for(let j=0;j<n;j++){
        const u0=j/n,u1=(j+1)/n,x0=x-cos(u0*PI)*w,x1=x-cos(u1*PI)*w;
        c.drawImage(im,u0*1020,(y-t)/(b-t)*1000,1020/n,12,x0,y,x1-x0+.5,2.1);
      }
    }
    const g=c.createRadialGradient(x-r*.45,b-r*.95,r*.1,x,b-r*.2,r*1.25);
    g.addColorStop(0,a.haze+'70');g.addColorStop(.35,a.far+'60');g.addColorStop(.8,'#070922c8');g.addColorStop(1,'#04061af0');
    c.fillStyle=g;c.fillRect(x-r,t,2*r,b-t);
    // One course of the lead carries light.
    for(const [q,al] of [[6,'20'],[1.3,'b0']]){c.strokeStyle=a.neon+al;c.lineWidth=q;c.beginPath();c.ellipse(x,b-r*.36,half(b-r*.36),r*.1,0,.15,1.9);c.stroke()}
    c.restore();
    l('#0a0b18',2.6,'M'+x+' '+(t+3)+'V'+(t-r*.4));l('#c99658',1.2,'M'+(x-.6)+' '+(t+2)+'V'+(t-r*.4));
    for(const [e,q] of [[.07,.06],[.17,.042],[.25,.03]]){c.fillStyle='#8a5c36';c.beginPath();c.arc(x,t-e*r,q*r+.6,0,7);c.fill();c.fillStyle='#f0c07c';c.beginPath();c.arc(x-q*r*.3,t-e*r-q*r*.3,q*r*.5,0,7);c.fill()}
    c.strokeStyle='#d9a868';c.lineWidth=max(1.2,r*.028);c.beginPath();c.arc(x,t-r*.46,r*.075,-PI*.25,PI*1.25);c.stroke();
  }
  // What lies on top of the walls, seen once the runner is above them.
  function eaves(i){
    if(!inked('tas',i===7?'skylight':i===12?'demir':'kursun'))return null;
    return cut('eaves-'+i,900,190,(c,p,l)=>{
      const a=streets[i];
      if(i===7){
        const im=pic('z-skylight');
        for(let j=0;j<2;j++){
          const x=j*450;c.save();if(j){c.translate(900,0);c.scale(-1,1)}
          c.beginPath();c.moveTo(6,152);c.quadraticCurveTo(16,48,225,38);c.quadraticCurveTo(434,48,444,152);c.closePath();
          c.save();c.clip();c.drawImage(im,0,8,1536,250,0,34,450,120);c.restore();
          l('#0a0d1c',5,'M6 152Q16 48 225 38Q434 48 444 152');l('#b98a5a90',1.3,'M9 146Q22 48 225 36Q428 48 441 146');c.restore();
          const g=c.createLinearGradient(0,40,0,152);g.addColorStop(0,'#2a3a7ac0');g.addColorStop(.6,'#1a245860');g.addColorStop(1,'#141a4030');c.fillStyle=g;c.save();c.beginPath();c.moveTo(x+6,152);c.quadraticCurveTo(x+16,48,x+225,38);c.quadraticCurveTo(x+434,48,x+444,152);c.fill();c.restore();
          for(const [w,al] of [[5,'24'],[1.2,'b0']])l(a.neon+al,w,'M'+(x+70)+' 84Q'+(x+130)+' 48 '+(x+225)+' 45');
        }
      }else if(i===12){
        const im=pic('z-foundry');
        for(let j=0;j<5;j++){
          const x=j*180,d='M'+x+' 152V58L'+(x+172)+' 128V152Z';
          c.save();c.clip(new Path2D(d));lay(c,'kursun',x,50,180,110,260,j*70,30);c.fillStyle='#070c1ea0';c.fillRect(x,50,180,110);c.restore();
          c.drawImage(im,620,470,160,280,x+3,66,20,84);l('#05070f',3,'M'+x+' 58V152M'+(x+24)+' 68V152');l('#5a7a9a80',1.4,'M'+x+' 57L'+(x+172)+' 127');
          kit.glow(c,x+12,108,60,'#ff7a2a70',1);
          if(j%2){lay(c,'demir',x+92,18,26,104,90,j*30,0);const g=c.createLinearGradient(x+92,0,x+118,0);g.addColorStop(0,'#04060ec0');g.addColorStop(.35,'#04060e20');g.addColorStop(1,'#04060ee0');c.fillStyle=g;c.fillRect(x+92,18,26,104);
            l('#0a0d18',4,'M'+(x+88)+' 18h34');l('#ff9a4c80',1.2,'M'+(x+88)+' 16h34');kit.glow(c,x+105,12,34,'#ff8a4a80',1)}
        }
      }else for(const [x,r] of [[84,70],[196,34],[330,92],[466,40],[560,40],[694,78],[820,56]]){
        dome(c,p,l,x,142,r,a);
        lay(c,'tas',x-r+2,136,2*r-4,18,110,x,r);
        for(let n=0;n*15<2*r-22;n++){const lit=rnd(x+n*3);c.globalAlpha=.35+.65*lit;c.fillStyle=lit>.25?a.win:'#1a1428';c.beginPath();c.arc(x-r+16+n*15,143,3,PI,0);c.rect(x-r+13+n*15,143,6,8);c.fill()}
        c.globalAlpha=1;
      }
      // One worn stone cornice for all of them.
      lay(c,'tas',0,152,900,38,210,90*i,12);
      dusk(c,900,190,i,i===7?.42:.26);
      const g=c.createLinearGradient(0,150,0,190);g.addColorStop(0,'#ffcf9430');g.addColorStop(.12,'#04061400');g.addColorStop(.55,'#040614a0');g.addColorStop(.62,'#04061430');g.addColorStop(1,'#040614f4');
      c.fillStyle=g;c.fillRect(0,150,900,40);
      for(let j=0;j<40;j++){const x=rnd(j)*900;c.globalAlpha=.5*rnd(j*3);c.fillStyle='#03050f';c.fillRect(x,154,1+2*rnd(j*7),10+22*rnd(j*5))}
      c.globalAlpha=1;
      // A light strip under the lip, dead in places.
      for(let j=0;j<18;j++)if(rnd(j*3+i)>.24){const x=j*50+4;l(a.neon+'30',5,'M'+x+' 184h42');l(a.neon+'c8',1.2,'M'+x+' 184h42')}
    },1.4);
  }
  const span=s=>max(1,(s.level.link?.start??s.level.width)-1280);
  // A street can name its own rooms: level.vistas=[[x0,x1,'emp8b'],...]
  const roomsOf=s=>s.level.vistas?s.level.vistas.map((r,j)=>[(r[0]-640)/span(s),(r[1]-640)/span(s),r[2],j%2]):streets[s.index].rooms;
  function rooms(s,cam,t,rise){
    const i=s.index,L=span(s),f=.52;
    let face=-1;
    for(const [a,b,name,turn] of roomsOf(s)){
      face++;
      const xa=640+(a*L-cam)*f,xb=640+(b*L-cam)*f;
      if(xa>1380||xb<-100)continue;
      const im=pic(name);if(!im)continue;
      const open=name==='emp9c',deepRoof=i===10||i===11||open;
      const top=deepRoof?-900:-96+rise*DEEP.wall;
      const l=max(0,xa),r=min(1280,xb);
      if(r>l){
        bg.save();bg.beginPath();bg.rect(l,top,r-l,820-top+400);bg.clip();
        const z=turn?1.24:1.1,w=1640*z,h=w*im.height/im.width;
        const p=(1280-xa)/(xb-xa+1280);
        const x=-(w-1280)*(turn?1-p:p)+(turn?0:0),y=(720-h)*.55+rise*DEEP.plate;
        bg.save();if(turn){bg.translate(1280,0);bg.scale(-1,1)}
        bg.drawImage(im,x,y,w,h);
        if(y>0){
          if(open)bg.drawImage(im,0,2,im.width,9,x,-2,w,y+4);
          else if(deepRoof)bg.drawImage(overhead(i),x,y-622,w,640);
          else{bg.save();bg.translate(0,2*y+.8);bg.scale(1,-1);bg.drawImage(im,0,0,im.width,im.height*.55,x,y,w,h*.55);bg.restore()}
        }
        if(y+h<720){bg.save();bg.translate(0,2*(y+h)-.8);bg.scale(1,-1);bg.drawImage(im,0,im.height*.7,im.width,im.height*.3,x,y+h*.7,w,h*.3);bg.restore()}
        bg.restore();
        if(open)pigeons(i,cam,t+9,rise,18);else roomLife(i,s,cam,t,rise,l,r,xa,xb);
        bg.restore();
        if(top>-110)for(let x=xa;x<xb;x+=900){
          const n=min(900,xb-x);if(x+n<0||x>1280)continue;
          const e=eaves(i);if(e)bg.drawImage(e,0,0,n*1.4,266,x,top-152,n,190);
        }
        // The great dome of the hall itself rises behind that roofline.
        if(top>-110&&(i===9||i===13)){
          const d=piece('lay-kubbe',i),own=pic('lay-kubbe');
          if(d){const w=i===9?980:760,h=w*own.height/own.width,x=(xa+xb)/2;if(x+w/2>0&&x-w/2<1280){bg.save();bg.beginPath();bg.rect(x-w/2,top-900,w,900-34);bg.clip();bg.globalCompositeOperation='source-over';bg.drawImage(d,0,0,d.width,d.height*own.height/(own.height+300),x-w/2,top-30-h,w,h);bg.restore();
            const e=eaves(i);if(e){const n0=max(0,x-w/2-xa);for(let u=xa;u<xb;u+=900){const n=min(900,xb-u);bg.drawImage(e,0,0,n*1.4,266,u,top-152,n,190)}}
            hologram(i,x,top-h-90,190,t,.8)}}
        }
      }
      for(const x of [xa,xb]){
        if(x<-110||x>1390)continue;
        const y=deepRoof?-160+wrap(rise*DEEP.wall,256):top-30;
        const im=pier(i,(face+(x===xb?1:0))%3);if(!im)continue;
        if(deepRoof)bg.drawImage(im,x-135,y-100,270,1024);
        else{
          // Seen from far below its head, the shaft still runs on to the floor.
          for(let v=y+22;v<720;v+=1024)if(v>-1024)bg.drawImage(im,x-135,v,270,1024);
          // Capital: the cornice returns round the head of the pier.
          const e=eaves(i);if(e)bg.drawImage(e,0,152*1.4,230*1.4,38*1.4,x-108,y-4,216,38);
        }
        const near=ease(1-abs((s.p?.x??cam)-cam-x)/420);
        for(let n=0;n<4;n++)kit.glow(bg,x,y+(deepRoof?100:222)+256*n,76,streets[i].neon+'48',(.1+.6*near)*(.6+.4*sin(t*2-n*.8)));
        for(let n=0;n<4;n++)kit.glow(bg,x,y+(deepRoof?0:122)+256*n,84,'#ffa24e60',.42+.1*sin(t*7+n*3)+.08*sin(t*11+n));
      }
    }
  }
  // Pale captains need a darker court: the painting sinks a little for the duel.
  let hush=0,hushAt=0;
  function duel(s){
    const i=s.index;hush+=((i===8&&s.boss&&s.lockX!=null?1:0)-hush)*(1-Math.exp(-1.6*clamp(abs(s.time-hushAt),0,3)));hushAt=s.time;
    if(hush<.02)return;
    bg.save();bg.globalAlpha=hush;
    bg.drawImage(cut('hush-'+i,8,256,c=>{
      const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,'#0b072400');g.addColorStop(.32,'#0b072438');g.addColorStop(.62,'#0b07247a');g.addColorStop(1,'#0b072458');c.fillStyle=g;c.fillRect(0,0,8,256);
    },1),0,0,1280,720);bg.restore();
  }
  function roomLife(i,s,cam,t,rise,l,r,xa,xb){
    const y=rise*DEEP.mid;
    // The palace machines patrol indoors too, under a projected seal.
    const mid=(xa+xb)/2,hx=640+(mid-640)*1.12;
    if(i!==12)hologram(i,hx+(i===13?250:-210),170+y*.7,i===10?150:190,t,.62);
    for(let j=0;j<2;j++){
      const x=mix(xa,xb,.5+.36*sin(t*(.16+.05*j)+j*2.6)),h=130+70*j+14*sin(t*.9+j)+y*.8;
      if(x<l-60||x>r+60)continue;
      const sweep=.32*sin(t*.7+j*2);
      kit.shaft(x,h+8,sweep,420,150,i===13?'#ff5a40':'#8feaff',.16);
      bg.drawImage(eye(),x-28,h-18,56,35);kit.glint(x,h+1,16,'red',.5+.3*sin(t*3+j));
    }
    if(i===9||i===13){
      const lamp=pic('lay-kandil')&&hall('lay-kandil',i);
      if(lamp)for(let j=0;j<2;j++){
        const x=mix(xa,xb,j?.8:.2)+((xa+xb)/2-640)*.36,w=j?300:350,h=w*615/706,yy=(j?-20:-64)+y;
        if(x+w/2<l||x-w/2>r)continue;
        bg.save();bg.translate(x,yy-600);bg.rotate(.006*sin(t*.6+j*2));bg.strokeStyle='#080910';bg.lineWidth=2.6;bg.beginPath();for(const d of [-.13,-.05,0,.05,.13]){bg.moveTo(d*w,602);bg.lineTo(d*w*.4,-300)}bg.stroke();
        bg.drawImage(lamp,-w/2,600,w,h);bg.save();bg.translate(0,600+h*.62);bg.scale(2,1);kit.glow(bg,0,0,w*.36,i===13?'#ff9a4c4c':'#ffb45c48',.8+.1*sin(t*2.3+j));bg.restore();bg.restore();
      }
    }
    if(i===13&&pic('lay-sanduka')){
      const box=piece('lay-sanduka',13);
      for(let j=0;j<2;j++){
        const x=mix(xa,xb,j?.86:.14)+((xa+xb)/2-640)*.2,w=j?300:330,h=w*555/798,foot=652+rise*DEEP.plate*1.2;
        if(x+w/2<l||x-w/2>r)continue;
        bg.save();bg.translate(x,foot);if(j)bg.scale(-1,1);bg.save();bg.scale(1,.12);kit.glow(bg,0,-40,w*.62,'#020208ff',.9);bg.restore();bg.drawImage(box,-w/2,-h,w,box.height/box.width*w);bg.restore();
      }
    }
    if(i===7||i===12){
      for(let j=0;j<7;j++){
        const u=wrap(t*(.06+.03*rnd(j))+rnd(j*3),1),x=mix(l,r,rnd(j*7))+30*sin(t*.5+j);
        kit.glow(bg,x,660-430*u+y*.5,90+110*u,i===7?'#c9d6ff40':'#ff8a4a3a',ease(u*5)*(1-u));
      }
      if(i===12)sparks(t,l,r,y);
    }
    if(i===10)shimmer(t,l,r,rise);
    if(i===11&&wrap(t*.31,1)<.5)for(let j=0;j<3;j++){
      const x=mix(l,r,.2+.3*j);kit.glint(x,150+60*j+y*.6,24,'ice',.4*sin(wrap(t*.31,1)*2*PI)*abs(sin(t*9+j)));
    }
  }
  // A piece without a foot of its own, only taken into the hall's half light.
  function hall(name,i){
    const im=pic(name);
    return cut('hall-'+name+i,im.width,im.height,c=>{c.drawImage(im,0,0);dusk(c,im.width,im.height,i,.2)},.75);
  }
  function sparks(t,l,r,y){
    bg.save();bg.globalCompositeOperation='lighter';
    for(let j=0;j<40;j++){
      const u=wrap(t*(.12+.2*rnd(j))+rnd(j*3),1),x=mix(l,r,rnd(j*7))+sin(t*1.4+j)*22*u;
      bg.globalAlpha=(1-u)*.9;bg.fillStyle=j%3?'#ff9a3c':'#ffe09a';bg.fillRect(x,700-560*u+y*.6,1.6,3.4);
    }
    bg.restore();
  }
  // Bent light from the water plays on the vaults.
  function shimmer(t,l,r,rise){
    bg.save();bg.globalCompositeOperation='lighter';bg.strokeStyle='#7dffe4';bg.lineWidth=1.3;
    for(let k=0;k<2;k++){
      bg.globalAlpha=k?.13:.2;bg.beginPath();
      for(let j=0;j<26;j++){
        const x=wrap(rnd(j+k*50)*1500+t*(8-14*k),1500)-100;if(x<l-60||x>r)continue;
        const y=18+190*rnd(j*3+k)+rise*DEEP.plate,w=26+50*rnd(j*7),d=5*sin(t*1.7+j);
        bg.moveTo(x,y);bg.bezierCurveTo(x+w*.3,y-9-d,x+w*.6,y+9+d,x+w,y+d);
      }
      bg.stroke();
    }
    bg.restore();
  }

  /* ---------- Monuments: approached, passed and left behind ---------- */
  // Silhouettes measured on the cut plates: [source box, outline].
  const cutStones={
    tower:['empire1-cut',655,24,146,590,'M69 0H78L83 62L146 221L140 276L136 590H12L9 276L2 221L66 62Z'],
    obelisk:['empire2-cut',150,58,200,600,'M92 0L125 45L140 440L148 470L156 600H40L46 470L54 440L62 70Z'],
    minaret:['empire2-cut',1050,44,50,390,'M20 0H26L33 96L36 148H44V170L40 178V208H45V236L40 242V276H46V302L41 308L42 390H9L10 308L4 302V276H10V242L5 236V208H10V178L5 170V148H13L15 96Z'],
    turret:['empire6-cut',98,66,232,545,'M108 0H122L120 34L228 132L224 545H10L6 132L106 34Z'],
    crane:['empire5-cut',1395,92,305,560,'M0 122L14 98L32 36L56 26L262 2L302 6L300 44L294 192H260V46L112 122L114 214H8Z'],
    ruin:['empire6-cut',405,158,60,430,'M22 0H42L48 60L54 72V96L42 104L56 430H4L14 104L6 96V72L14 60Z']
  };
  // Towers and cranes that stand in the harbour rather than on the far bank.
  const wading={tower:1,crane:1};
  function stone(name,i){
    const b=cutStones[name],im=pic(b[0]),wet=wading[name];
    return im&&cut('stone-'+name+(name==='crane'?i:''),b[3],b[4]+340,(c,p)=>{
      c.save();c.clip(new Path2D(b[5]));c.drawImage(im,b[1],b[2],b[3],b[4],0,0,b[3],b[4]);c.restore();
      if(name==='crane'){
        // The painted cab rides on a drawn iron mast.
        const l=(col,w,d)=>{c.strokeStyle=col;c.lineWidth=w;c.stroke(new Path2D(d))};
        l('#0b0e1a',9,'M16 206L4 560M106 206L118 560M61 210V560');l('#8a5a3c',1.6,'M13 206L1 560M103 206L115 560');l('#4a6a86',1,'M20 206L8 560M110 206L122 560');
        for(let y=212,n=0;y<560;y+=44,n++){
          const e=(y-206)/354*12;
          l('#0d111f',5,'M'+(16-e)+' '+y+'H'+(106+e)+'M'+(16-e)+' '+y+'L'+(106+e)+' '+(y+44)+'M'+(106+e)+' '+y+'L'+(16-e)+' '+(y+44));
          l('#7d5038',1.1,'M'+(16-e)+' '+(y-2)+'H'+(106+e));l('#3c5672',.9,'M'+(17-e)+' '+(y-1)+'L'+(106+e)+' '+(y+42));
          if(n%3===1){c.fillStyle='#ff9a4c';c.fillRect(56,y+4,10,7);kit.glow(c,61,y+8,34,'#ff8a3c80',1)}
        }
      }
      // Its foot goes on far below the street.
      c.save();c.translate(0,b[4]*2);c.scale(1,-1);c.drawImage(c.canvas,0,(b[4]-340)*1.6,b[3]*1.6,340*1.6,0,b[4]-340,b[3],340);c.restore();
      c.globalCompositeOperation='source-atop';
      const g=c.createLinearGradient(0,0,b[3],0);g.addColorStop(0,'#05081690');g.addColorStop(.5,'#05081618');g.addColorStop(1,'#050816a0');
      c.fillStyle=g;c.fillRect(0,0,b[3],b[4]+340);
      const v=c.createLinearGradient(0,b[4]*.5,0,b[4]+340);v.addColorStop(0,'#05081600');v.addColorStop(1,'#050816d0');c.fillStyle=v;c.fillRect(0,0,b[3],b[4]+340);
      if(name==='crane'&&i===7){c.fillStyle='#38447a55';c.fillRect(0,0,b[3],b[4]+340)}
      if(!wet)return;
      // Below the plinth only a broken reflection is left.
      c.globalCompositeOperation='destination-out';
      for(let y=0;y<340;y+=5){
        const u=y/340,e=b[3]*(.05+.12*u);
        c.globalAlpha=Math.min(1,.52+.5*u);c.fillStyle='#000';c.fillRect(0,b[4]+y,b[3],5);
        c.globalAlpha=.85;c.fillRect(0,b[4]+y,e*(1+sin(y*.9)*.8),5);c.fillRect(b[3]-e*(1+cos(y*.7)*.8),b[4]+y,b[3],5);
        if(rnd(y)>.62){c.globalAlpha=.6;c.fillRect(0,b[4]+y,b[3],2)}
      }
      c.globalAlpha=1;
    },1.6);
  }
  // The small stone island under them, with a lapping waterline.
  function islet(i){
    if(!inked('tas'))return null;
    return cut('islet-'+i,420,110,(c,p,l)=>{
      const a=streets[i];
      c.save();c.beginPath();c.moveTo(30,16);c.lineTo(392,13);c.lineTo(404,32);c.lineTo(400,50);c.lineTo(412,68);
      for(let x=412;x>8;x-=16)c.lineTo(x,68+5*rnd(x));c.lineTo(20,48);c.lineTo(16,30);c.closePath();c.clip();
      lay(c,'tas',0,10,420,70,250,i*50,30);
      const g=c.createLinearGradient(0,10,0,74);g.addColorStop(0,a.haze+'50');g.addColorStop(.3,'#05081640');g.addColorStop(1,'#050816e8');c.fillStyle=g;c.fillRect(0,0,420,90);
      const e=c.createLinearGradient(0,0,420,0);e.addColorStop(0,'#050816a0');e.addColorStop(.35,'#05081600');e.addColorStop(1,'#050816b0');c.fillStyle=e;c.fillRect(0,0,420,90);
      for(let j=0;j<40;j++){c.globalAlpha=.6;c.fillStyle=j%3?'#14281f':'#2f4a34';c.beginPath();c.ellipse(rnd(j)*420,62+8*rnd(j*3),6+9*rnd(j*5),2+3*rnd(j*7),0,0,7);c.fill()}
      c.restore();c.globalAlpha=1;
      dusk(c,420,110,i,.3);
      for(const x of [58,140,290,362]){l('#070914',3,'M'+x+' 16V2');kit.glow(c,x,3,30,a.win+'a0',1);c.fillStyle=a.win;c.beginPath();c.ellipse(x,3,2,3,0,0,7);c.fill();kit.glow(c,x,84,26,a.win+'38',1)}
      l(a.neon+'30',5,'M40 58H190M236 58H380');l(a.neon+'b0',1.1,'M40 58H190M236 58H380');
      for(let n=0;n<16;n++)l(a.haze+(n%2?'48':'80'),1.2,'M'+(4+rnd(n)*330)+' '+(70+n*2.1)+'h'+(18+64*rnd(n*3)));
    },1.4);
  }
  // A whole painted piece, given the street's night and something to stand on:
  // a reflection in water or on wet paving, a shadow in grass, a brick pier
  // carrying the vault above a cistern column. Its foot is at h of h+190.
  function piece(name,i){
    const im=pic(name);if(!im)return null;
    const wet={7:.42,8:.4,9:.3,10:.5,11:.3,12:.42,13:.12}[i],w=im.width,h=im.height,k=.62,up=name==='lay-sutun'?1500:0,low=min(300,h*.4);
    return cut('piece-'+name+i,w,h+up+low,(c,p,l)=>{
      c.imageSmoothingQuality='high';
      if(up){
        // The brick impost flares off the capital and climbs to the next vault.
        c.save();c.beginPath();c.moveTo(62,0);c.lineTo(w-62,0);c.lineTo(w-62,up-150);c.quadraticCurveTo(w-58,up-40,w-6,up+16);c.lineTo(6,up+16);c.quadraticCurveTo(58,up-40,62,up-150);c.closePath();c.clip();
        lay(c,'tugla',0,0,w,up+16,300,20,0);
        const g=c.createLinearGradient(40,0,w-40,0);g.addColorStop(0,'#05070ae8');g.addColorStop(.3,'#4a1c0c40');g.addColorStop(.52,'#8a4a1830');g.addColorStop(1,'#05070aee');c.fillStyle=g;c.fillRect(0,0,w,up+16);
        c.save();c.globalCompositeOperation='multiply';c.fillStyle='#ffa27c';c.fillRect(0,0,w,up+16);c.globalCompositeOperation='lighter';c.fillStyle='#38140a';c.fillRect(0,0,w,up+16);c.restore();
        for(let y=up-190;y>0;y-=330){const q=c.createLinearGradient(0,y-12,0,y+34);q.addColorStop(0,'#c98a4a50');q.addColorStop(.2,'#0a0608d0');q.addColorStop(1,'#0a060800');c.fillStyle=q;c.fillRect(0,y-12,w,46)}
        for(let j=0;j<5;j++)kit.glow(c,60+rnd(j)*w*.6,up*rnd(j*3+1),70,'#2f5a2a90',.7);
        c.restore();
      }
      c.drawImage(im,0,up);dusk(c,w,h+up,i,i===10?.2:.24);
      if(name!=='lay-gemi'){
        const g=c.createLinearGradient(0,up+h*.6,0,up+h);g.addColorStop(0,'#04081a00');g.addColorStop(1,'#04081a90');
        c.save();c.globalCompositeOperation='source-atop';c.fillStyle=g;c.fillRect(0,up+h*.6,w,h*.4);c.restore();
      }
      // Reflection, sliced by the swell.
      // Keep the source immutable while cutting the water. Repeated
      // self-copies would snapshot the entire tower for every ripple.
      const src=document.createElement('canvas'),q=c.canvas.width/w;
      const top=max(0,floor((up+h-7-low*1.15)*q)-2);
      src.width=c.canvas.width;src.height=ceil((up+h)*q)-top+2;
      src.getContext('2d',window.RainPaintOptions).drawImage(c.canvas,0,-top);
      for(let y=0;y<low;y+=5){
        const u=y/low,o=(sin(y*.31)*3+sin(y*.11)*4)*u*(h/900);
        c.globalAlpha=wet*(1-u)**1.3;c.drawImage(src,0,(up+h-6-y*1.15)*q-top,src.width,6*q,o,up+h-3+y,w,5.4);
      }
      c.globalAlpha=1;
    },k);
  }
  // [street fraction, art, height on screen, foot (lay-*) or top at rest, depth, mirrored]
  const stands={
    7:[[.12,'lay-vinc',690,604,.44],[.55,'lay-vinc',560,590,.38,1],[.94,'lay-vinc',760,612,.48]],
    8:[[.1,'tower',980,40,.42],[.5,'tower',1180,-70,.5,1],[.9,'tower',860,90,.36]],
    9:[[.1,'lay-minare',820,668,.44],[.44,'lay-minare',960,690,.5],[.5,'lay-minare',700,640,.38],[.8,'lay-minare',930,686,.48,1],[.9,'lay-minare',680,636,.36]],
    10:[[.1,'lay-sutun',800,662,.6],[.17,'lay-sutun',760,640,.56,1],[.48,'lay-sutun',860,684,.64],[.56,'lay-sutun',800,662,.6,1],[.85,'lay-sutun',760,644,.57]],
    12:[[.13,'lay-vinc',760,606,.46],[.58,'lay-vinc',600,588,.4,1],[.95,'lay-vinc',700,600,.42]],
    13:[[.1,'ruin',900,120,.4],[.55,'lay-kule',760,676,.5],[.6,'ruin',1000,60,.46,1],[.88,'lay-kule',610,640,.4,1]]
  };
  const standIn={'lay-kule':'turret','lay-minare':'minaret'};
  function monuments(s,cam,t,q,rise){
    const i=s.index,L=span(s);
    for(const [at,name,h,seat,f,flip] of stands[i]||[]){
      const x0=640+(at*L-cam)*f;if(x0<-600||x0>1880||hidden(s,cam,x0-h*.35,x0+h*.35))continue;
      const own=pic(name),im=own?piece(name,i):standIn[name]?stone(standIn[name],i):name.startsWith('lay-')?null:stone(name,i);
      if(!im)continue;
      let w,tall,y;
      if(own&&name.startsWith('lay-')){
        const k=h/own.height,up=name==='lay-sutun'?1500*k:0;w=own.width*k;tall=im.height/im.width*w;y=seat-h-up+rise*f*.92;
      }else{w=h*im.width/im.height;tall=h;y=(own||!name.startsWith('lay-')?seat:seat-h*.7)+rise*f*.92}
      if(x0+w/2<0||x0-w/2>1280||y>720)continue;
      bg.save();bg.translate(x0,y);if(flip)bg.scale(-1,1);
      if(name==='lay-kule'){
        // Trodden grass shade under the tower.
        bg.save();bg.translate(0,seat-y+rise*f*.92-6);bg.scale(1,.1);kit.glow(bg,0,0,w*.8,'#02030aff',.9);bg.restore();
      }
      bg.drawImage(im,-w/2,0,w,tall);
      if(name==='tower'){
        const b=cutStones.tower,fy=h*b[4]/(b[4]+340),bw=w*1.7,rock=islet(i);if(rock)bg.drawImage(rock,-bw/2,fy-bw*.05,bw,bw*110/420);
      }
      if(name==='lay-vinc'){
        const bw=w*.56,rock=islet(i);if(rock)bg.drawImage(rock,w*-.055-bw/2+w*.02,h-bw*.06,bw,bw*110/420);
      }
      bg.restore();
      if(i===8||i===9)hologram(i,x0,y+(i===9?-56:-86),i===9?130:210,t+at*9,.8);
      if(name==='lay-vinc'){kit.glint(x0+(flip?.09:-.09)*w*-1,y+h*.36,30,'ice',.4+.25*sin(t*2+at*9));kit.glow(bg,x0+(flip?-1:1)*w*.25,y+4,16,'#ff4a3aff',.35+.35*sin(t*2.6+at*7))}
    }
  }
  // Wholly behind the wall of a hall: nothing to draw there.
  function hidden(s,cam,a,b){
    const L=span(s);
    for(const r of roomsOf(s)){const xa=640+(r[0]*L-cam)*.52,xb=640+(r[1]*L-cam)*.52;if(a>=xa&&b<=xb&&pic(r[2]))return true}
    return false;
  }
  // The armoured express of the closed line, crossing at the water's edge.
  function express(i,t,rise,y,w,every){
    const im=piece('lay-loko',i),own=pic('lay-loko');if(!im)return;
    const u=wrap(t/every+.35,1)*2.6;if(u>1)return;
    const x=mix(-1.3*w,1500,u);
    const h=w*own.height/own.width,k=w/own.width,top=y-h+rise*DEEP.plate;
    bg.drawImage(im,x,top,w,im.height/im.width*w);
    kit.shaft(x+w*.9,top+h*.18,-1.53,520*k*2.4,150*k*2,'#bff4ff',.5);kit.glint(x+w*.9,top+h*.16,40*k*2.4,'ice',.9);
    for(let j=0;j<9;j++){const v=wrap(t*.8+j/9,1);kit.glow(bg,x+w*.83-v*w*.9,top-v*70*k*2.4,(16+60*v)*k*2.4,'#c9d2ee50',(1-v)*.9)}
  }

  /* ---------- Living air ---------- */
  function wing(k){
    return cut('pigeon-'+k,36,26,(c,p)=>{
      c.translate(18,14);
      p('#0b0d1c','M-11 1Q-4 -4 6 -2L12 -1L8 2Q0 6 -11 3L-16 4Z');
      p('#272b45',['M-4 -1Q-9 -13 -2 -14Q3 -9 4 -1Z','M-4 0Q-12 -5 -13 -2Q-5 3 4 1Z','M-3 1Q-8 11 -1 12Q3 7 4 1Z','M-4 0Q-12 -5 -13 -2Q-5 3 4 1Z'][k]);
      p('#8a8fb8','M4 -2L9 -2 6 0Z');
    },1.5);
  }
  function pigeons(i,cam,t,rise,n=22){
    for(let g=0;g<2;g++){
      const life=wrap(t*.045+g*.5,1),d=g?-1:1;
      const cx=d>0?mix(-260,1560,life):mix(1540,-260,life),cy=(g?210:150)-90*sin(life*PI)+rise*.32;
      for(let j=0;j<n;j++){
        const a=t*(.8+.4*rnd(j))+j*2.4,r=30+92*rnd(j*3);
        const x=cx+cos(a)*r*1.7,y=cy+sin(a*1.3)*r*.5;
        if(x<-20||x>1300)continue;
        const k=.5+.5*rnd(j*7);
        bg.save();bg.translate(x,y);bg.scale(d*k,k);bg.drawImage(wing(floor(t*9+j*1.7)%4),-18,-14,36,26);bg.restore();
      }
    }
  }
  function leaf(v){
    // Five lobes, toothed, with a long stalk. The near ones are out of focus.
    return cut('maple-'+v,48,48,(c,p,l)=>{
      c.translate(24,25);const near=v>3,a=['#d8232f','#f0602a','#f5a03a','#8f1430','#5c1020','#7a2a14','#3c0a1c','#8a4a1c'][v];
      const half=[[0,-20],[2.4,-14],[5,-15],[4.4,-9],[8,-11.5],[14.5,-13],[12.4,-8.4],[17,-6],[11,-2.6],[12.4,.4],[7,1],[9.6,6.5],[4.4,5.4],[1.2,7]];
      const d='M'+half.map(q=>q.join(' ')).join('L')+'L'+half.slice().reverse().map(q=>-q[0]+' '+q[1]).join('L')+'Z';
      if(near)for(const [w,z] of [[7,'30'],[4,'50'],[1.5,'90']])l(a+z,w,d);
      p(a,d);if(near)return;
      l('#2c0a18',1.1,'M0 21Q1 12 0 6V-17M0 3L-13 -11M0 3L13 -11M0 5L-10 0M0 5L10 0');
      l('#ffe0a070',.7,'M-1 -17L-3 -13M-14 -12L-9 -9M13 -12L10 -9');
    },2);
  }
  function leaves(cam,t,rise,ctx,near,gain=1){
    const n=near?7:34,gust=1+.8*ease(sin(t*.33)*1.4);
    for(let j=0;j<n;j++){
      const k=near?1.5+1.1*rnd(j):.3+.42*rnd(j),v=(near?120:46)*gust*(.6+.7*rnd(j*3));
      const x=wrap(rnd(j*5)*1500-t*v-cam*(near?1.25:.3+.3*k),1500)-110;
      const y=wrap(rnd(j*7)*860+t*(near?64:34)*(.6+rnd(j))+rise*(near?1:.4),860)-70;
      ctx.save();ctx.translate(x,y+16*sin(t*1.8+j));ctx.rotate(t*(.6+rnd(j))+j);ctx.scale(k*cos(t*1.9+j),k);
      if(near)ctx.globalAlpha=.8*gain;ctx.drawImage(leaf(j%4+(near?4:0)),-24,-25,48,48);ctx.restore();
    }
  }
  // Watch drones comb the middle distance. Their cones never touch the lane.
  function eye(){
    return cut('watch-eye',74,46,(c,p,l)=>{
      p('#0a0d18','M8 18Q20 4 37 4Q54 4 66 18L72 14V26L58 30Q48 42 37 42Q26 42 16 30L2 26V14Z');
      p('#2c3850','M14 18Q24 8 37 8Q50 8 60 18Q48 14 37 14Q26 14 14 18Z');
      l('#c98f52',1.6,'M12 22Q37 12 62 22M20 32Q37 40 54 32');
      p('#3a0a10','M37 18a9 9 0 1 0 .1 0Z');p('#ff4a3a','M37 22a5 5 0 1 0 .1 0Z');p('#fff','M36 23h3v3h-3Z');
      l('#0a0d18',3,'M2 12H18M56 12H72');
    },1.6);
  }
  function watch(i,s,cam,t,rise,n=2){
    const p=(s.p?.x??cam+500)-cam;
    for(let j=0;j<n;j++){
      const x=wrap(300+j*760-cam*.3+90*sin(t*.31+j*2),1700)-210,y=88+44*j+12*sin(t*1.1+j)+rise*.36;
      if(x<-120||x>1400)continue;
      const a=.5*sin(t*.42+j*2.2)+clamp((x-p)/2600,-.2,.2);
      kit.shaft(x,y+12,a,330,54,i>11?'#ffb070':'#9fdcff',.3);
      bg.drawImage(eye(),x-28,y-18,56,35);kit.glint(x,y+1,16,'red',.5+.3*sin(t*3+j));
    }
  }
  // A lit suburban set crossing the far sea wall.
  function farTrain(cam,t,rise,y,scale=.5){
    const u=wrap(t*62-cam*.1,4200);if(u>2300)return;
    const x=1480-u;
    bg.save();bg.translate(x,y+rise*DEEP.plate);bg.scale(scale,scale);
    for(let j=0;j<5;j++)bg.drawImage(coach(),j*214,0,212,52);
    kit.glint(-4,30,46,'gold',.9);bg.restore();
  }
  function coach(){
    return cut('far-coach',212,52,(c,p,l)=>{
      p('#0a1020','M3 12Q4 4 14 4H198Q208 4 209 12V44H3Z');p('#33405e','M8 9Q10 6 16 6H196L204 9Z');
      for(let x=12;x<196;x+=24){c.fillStyle='#ffce7e';c.fillRect(x,15,17,13);kit.glow(c,x+8,22,20,'#ffae4c50',1)}
      c.fillStyle='#b23b2c';c.fillRect(3,32,206,3);c.fillStyle='#05070f';for(const x of [28,58,150,180]){c.beginPath();c.arc(x,46,6,0,7);c.fill()}
    },1.5);
  }
  function embers(i,cam,t,rise){
    bg.save();bg.globalCompositeOperation='lighter';
    for(let j=0;j<54;j++){
      const k=.4+rnd(j),x=wrap(rnd(j*5)*1400-cam*.4*k+t*(18+20*rnd(j))+14*sin(t+j),1400)-60;
      const y=wrap(rnd(j*7)*820-t*(26+40*rnd(j*3))+rise*.4*k,820)-50;
      bg.globalAlpha=.35+.5*abs(sin(t*2+j));bg.fillStyle=j%4?(i===13?'#ff5a2a':'#ff9a3c'):'#ffe0a0';bg.fillRect(x,y,1.4+k,1.4+k);
    }
    bg.restore();
  }
  function drift(s,cam,t,q,rise){
    const i=s.index;
    monuments(s,cam,t,q,rise);
    if(i===7){watch(i,s,cam,t,rise);farTrain(cam,t,rise,318,.42)}
    if(i===11)express(i,t,rise,622,560,34);
    if(i===8){leaves(cam,t,rise,bg,false);watch(i,s,cam,t,rise,1)}
    if(i===9){pigeons(i,cam,t,rise);watch(i,s,cam,t,rise)}
    if(i===12){embers(i,cam,t,rise);watch(i,s,cam,t,rise);express(i,t,rise,522,300,30)}
    if(i===13){pigeons(i,cam,t,rise,16);embers(i,cam,t,rise);watch(i,s,cam,t,rise)}
  }
  function light(i,q,s){
    if(s)duel(s);
    bg.globalAlpha=1-ease(q);bg.drawImage(hour(i,0),0,0,1280,720);
    bg.globalAlpha=ease(q);bg.drawImage(hour(i,1),0,0,1280,720);bg.globalAlpha=1;
  }

  /* ---------- Near silhouettes, in front of the runner ---------- */
  // Kept to the top and bottom margins so no fighter is ever covered.
  // Each is a shape filled with painted material, sunk in the street's night
  // and edged on one side by its lamps, on the other by its neon.
  const matter={net:'tahta',mooring:'demir',bough:'tahta',signal:'demir',rail:'demir',chain:'demir',gear:'demir',banner:'kursun',spears:'demir'};
  function shade(name,i){
    const need=matter[name]==='tahta'?'demir':matter[name];
    if(need?!pic('z-'+need):name==='stump'?!pic('c-pillar'):name==='finial'?!inked('kursun','tas'):false)return null;
    return cut('shade-'+name+i+(name==='bough'&&!!pic('lay-dal')),name==='rail'?700:420,300,(c,p,l)=>{
      const a=streets[i],W=name==='rail'?700:420,ink='#0b0f1f';c.lineCap='round';c.lineJoin='round';
      const disc=(x,y,q,col=ink)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,q,0,7);c.fill()};
      const lights=[];
      if(name==='mooring'){
        for(const x of [80,310]){
          p(ink,'M'+(x-30)+' 300L'+(x-24)+' 206Q'+(x-22)+' 196 '+(x-34)+' 188Q'+(x-36)+' 170 '+x+' 168Q'+(x+36)+' 170 '+(x+34)+' 188Q'+(x+22)+' 196 '+(x+24)+' 206L'+(x+30)+' 300Z');lights.push([x+6,214,a.neon,26]);
        }
        for(const [w,col] of [[12,'#0a0c18'],[8,'#2b2636'],[2,'#5a4a4a']])l(col,w,'M80 208Q195 290 310 208M310 216Q370 258 430 240M80 216Q34 256 -10 246');
        for(let j=0;j<26;j++){const u=j/25,x=80+230*u,y=208+4*41*u*(1-u);l('#0a0c1890',2.4,'M'+(x-4)+' '+(y-5)+'l8 10')}
      }else if(name==='net'){
        for(let j=0;j<13;j++){l('#141628',2,'M'+(j*34)+' 0Q'+(j*34+30)+' 70 '+(j*34+8)+' '+(150+30*sin(j)));l('#1d2036',1.6,'M'+(j*34+30)+' 0Q'+(j*34-10)+' 80 '+(j*34+20)+' '+(140+30*cos(j)))}
        for(let q=1;q<6;q++)l('#171a2e',1.3,'M0 '+q*24+'Q210 '+(q*24+26)+' 420 '+q*24);
        for(let j=0;j<7;j++){const x=30+j*60,y=158+18*sin(j*2);disc(x,y,10,j%2?'#5a2a2c':'#3a2c3a');disc(x-3,y-3,4,j%2?'#9a4a3c80':'#7a6a7a70');if(j%3===1)lights.push([x,y+2,a.win,30])}
      }else if(name==='bough'&&pic('lay-dal')){
        // Two sprays of the painted maple leave one limb above the frame.
        const im=pic('lay-dal');c.save();c.translate(205,-34);c.imageSmoothingQuality='high';
        c.drawImage(im,0,0,215,186);c.scale(-1,1);c.drawImage(im,0,0,205,186);c.restore();
        dusk(c,420,300,i,i===8?.3:.52);
        c.save();c.globalCompositeOperation='source-atop';const g=c.createLinearGradient(0,0,0,150);g.addColorStop(0,'#070512f0');g.addColorStop(.5,'#0a071890');g.addColorStop(1,'#0a071810');c.fillStyle=g;c.fillRect(0,0,420,300);c.restore();
      }else if(name==='bough'){
        for(const [w,o,col] of [[1,0,'#0c0912'],[.72,-2,'#2a1a20'],[.2,-5,'#6a4432']]){
          c.save();c.translate(0,o);l(col,22*w,'M-10 16Q70 40 130 36');l(col,15*w,'M130 36Q240 30 330 60');l(col,8*w,'M320 57Q380 74 430 110M120 38Q170 100 236 124M236 34Q290 84 340 104');c.restore();
        }
        for(let j=0;j<150;j++){
          const u=rnd(j),x=40+u*370,y=26+30*u+rnd(j*3)**1.4*120*(1-abs(u-.5)),q=15+17*rnd(j*7);
          c.save();c.translate(x,y);c.rotate(rnd(j*11)*6.3);c.globalAlpha=.96;c.drawImage(leaf(j%5),-q,-q,2*q,2*q);
          c.restore();
        }
        c.save();c.globalCompositeOperation='source-atop';const g=c.createLinearGradient(0,0,0,190);g.addColorStop(0,'#0a0614e0');g.addColorStop(.6,'#120818a8');g.addColorStop(1,'#1a0c1c70');c.fillStyle=g;c.fillRect(0,0,420,300);c.restore();
        loom(c,[[-5,10],[120,52],[260,46],[425,88]],a.neon,2,i);lights.push([186,54,a.win,46],[336,82,a.win,40]);
      }else if(name==='finial'){
        dome(c,p,l,170,262,148,{...a,haze:a.far,far:'#141236'},.92);dome(c,p,l,366,292,50,{...a,haze:a.far,far:'#141236'});
        lay(c,'tas',18,256,304,44,200,40,20);lay(c,'tas',314,288,104,12,200,90,60);
        for(let n=0;n<11;n++)if(rnd(n*3)>.35)lights.push([42+n*25,274,a.win,16]);
      }else if(name==='roots'){
        for(let j=0;j<26;j++){
          const x=rnd(j)*420,h=60+170*rnd(j*3),d='M'+x+' -5q'+(40*sin(j))+' '+h*.4+' '+(18*cos(j*2))+' '+h,w=2+7*rnd(j*7);
          l('#0a0f12',w+2,d);l(j%3?'#2a2622':'#1f3a2a',w*.7,d);l('#6a5a4060',w*.2,d);
          if(j%2===0)for(let n=0;n<9;n++){c.fillStyle=n%3?'#16352a':'#2c5a3a';c.beginPath();c.ellipse(x+20*sin(j)*n/9+9*sin(n*2),h*n/9,8,3.4,n*1.7,0,7);c.fill()}
        }
        loom(c,[[210,0],[226,70],[204,150]],a.neon,3,1);lights.push([204,152,a.neon,34]);
      }else if(name==='stump'){
        // A fallen capital of the cistern's own order, half sunk.
        const im=pic('c-pillar');
        c.save();c.translate(150,190);c.rotate(-.3);c.drawImage(im,0,0,293,236,-120,-110,240,193);c.restore();
        c.save();c.translate(330,262);c.rotate(1.2);c.drawImage(im,60,240,180,250,-52,-70,104,144);c.restore();
      }else if(name==='signal'){
        l(ink,14,'M210 0V100');p(ink,'M176 96Q210 84 244 96V214Q210 236 176 214Z');
        for(const [y,q] of [[124,'#ff4a3a'],[160,'#2a1512'],[194,'#12281f']]){disc(210,y,14,'#05070f');disc(210,y,10,q);l('#05070f',4,'M192 '+(y-6)+'Q210 '+(y-24)+' 228 '+(y-6))}
        lights.push([210,124,'#ff4a3a',60]);
        loom(c,[[-5,24],[210,58],[425,20]],a.neon,4,1);
      }else if(name==='rail'){
        p(ink,'M0 252H700V300H0Z');for(let x=8;x<700;x+=58)p(ink,'M'+x+' 254l9 -40h12l9 40Z');p(ink,'M0 200H700V206L696 209V213H0Z');
        for(let x=37;x<700;x+=174)lights.push([x,232,a.neon,22]);
      }else if(name==='chain'){
        for(const x of [90,310]){
          const n=x<200?9:6;
          for(let j=0;j<n;j++){c.strokeStyle=ink;c.lineWidth=6.4;c.beginPath();c.ellipse(x,12+j*24,j%2?3:9,16,0,0,7);c.stroke()}
          l(ink,15,'M'+x+' '+(n*24)+'v20q34 4 30 34q-10 28 -38 10');p(ink,'M'+(x-15)+' '+(n*24-6)+'h30l-5 26h-20Z');lights.push([x,n*24+6,'#ff9a4a',30]);
        }
      }else if(name==='gear'){
        for(const [x,y,q] of [[150,300,132],[326,318,84]]){
          c.fillStyle=ink;c.beginPath();for(let j=0;j<72;j++){const u=j/72*2*PI,e=q*(j%4===1||j%4===2?1:.89);c.lineTo(x+cos(u)*e,y+sin(u)*e)}
          for(let j=0;j<6;j++){const u=-PI/2+j*PI/3;c.moveTo(x+cos(u)*q*.52+q*.17,y+sin(u)*q*.52);c.arc(x+cos(u)*q*.52,y+sin(u)*q*.52,q*.17,0,2*PI,true)}
          c.fill('evenodd');
        }
        lights.push([150,214,'#ff8a3c',40]);
      }else if(name==='spears'){
        for(let j=0;j<7;j++){const x=30+j*60,y=90+50*rnd(j*3),q=x+8*sin(j);l(ink,6,'M'+x+' 300L'+q+' '+y);p(ink,'M'+(x-8)+' '+(y+8)+'Q'+(q-7)+' '+(y-18)+' '+q+' '+(y-54)+'Q'+(q+9)+' '+(y-18)+' '+(x+10)+' '+(y+8)+'L'+q+' '+(y+16)+'Z');l(ink,3,'M'+(q-10)+' '+(y+20)+'h20')}
        p('#4a1018','M95 150Q140 170 160 140V250L138 236L118 262L95 244Z');
      }else if(name==='banner'){
        l(ink,11,'M0 10H420');
        for(const x of [70,250]){
          const g=c.createLinearGradient(x,0,x+100,0);['#2a0710','#6a1420','#30080f','#701822','#22060c'].forEach((q,n)=>g.addColorStop(n/4,q));
          p(g,'M'+x+' 12H'+(x+100)+'V168L'+(x+84)+' 160L'+(x+50)+' 140L'+(x+22)+' 158L'+x+' 172Z');
          l('#c08a4860',2,'M'+(x+6)+' 14V160M'+(x+94)+' 14V160');
          for(const [w,q] of [[6,a.neon+'30'],[2,'#e8a860b0']])l(q,w,'M'+(x+50)+' 112V74M'+(x+50)+' 82C'+(x+24)+' 72 '+(x+30)+' 48 '+(x+36)+' 44L'+(x+50)+' 60L'+(x+64)+' 44C'+(x+70)+' 48 '+(x+76)+' 72 '+(x+50)+' 82');
        }
      }
      // Material, night and two-sided light.
      const hard=pic('z-'+need);
      if(hard){
        c.save();c.globalCompositeOperation='source-atop';c.globalAlpha=name==='banner'?.16:name==='net'?.25:.8;
        for(let x=0;x<W;x+=230)c.drawImage(hard,x,0,230.5,230);for(let x=0;x<W;x+=230)c.drawImage(hard,x,229.5,230.5,230);c.restore();
      }
      if(name==='bough'&&pic('lay-dal'))return;
      if(name!=='bough')dusk(c,W,300,i,name==='finial'?.55:name==='banner'?.3:name==='spears'?.72:.55);
      const up=/net|bough|roots|signal|chain|banner/.test(name),v=c.createLinearGradient(0,0,0,300);
      v.addColorStop(0,up?'#030510d8':'#03051000');v.addColorStop(up?.7:.4,up?'#03051030':'#03051038');v.addColorStop(1,up?'#03051000':'#030510e0');
      c.save();c.globalCompositeOperation='source-atop';c.fillStyle=v;c.fillRect(0,0,W,300);c.restore();
      if(!/net|bough|finial|roots/.test(name)){
        // The shape, slipped sideways out of itself, leaves a thin lit rim.
        const im=c.canvas,k=im.width/W;
        for(const [o,col] of [[1.3,'#ffb06a'],[-1.3,a.neon]]){
          const e=document.createElement('canvas');e.width=im.width;e.height=im.height;const q=e.getContext('2d');
          q.drawImage(im,0,0);q.globalCompositeOperation='destination-out';q.drawImage(im,o*k,k*.9);
          q.globalCompositeOperation='source-in';q.fillStyle=col;q.fillRect(0,0,e.width,e.height);
          c.save();c.globalAlpha=.42;c.drawImage(e,0,0,W,300);c.restore();
        }
      }
      for(const [x,y,q,w] of lights){kit.glow(c,x,y,w,q+'90',1);disc(x,y,2,'#fff4dc')}
    },1.2);
  }
  function fogBank(i){
    return cut('fog-bank-'+i,750,115,c=>{
      const a=streets[i].haze;
      for(let n=0;n<34;n++){
        const x=rnd(n+i)*750,y=62+30*rnd(n*3),r=34+44*rnd(n*7);
        for(const o of [-750,0,750]){
          c.save();c.translate(x+o,y);c.scale(1.9,.62);const g=c.createRadialGradient(0,0,0,0,0,r);
          g.addColorStop(0,a+'26');g.addColorStop(1,a+'00');c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
        }
      }
    },.7);
  }
  // Roofs, boughs and moorings belong outdoors: 0 inside a closed hall.
  function outdoors(s,cam,x){
    if(s.index>9)return 1;
    const L=span(s);let v=1;
    for(const [a,b,name] of roomsOf(s))if(name!=='emp9c'){
      const xa=640+(a*L-cam)*.52,xb=640+(b*L-cam)*.52;
      v=min(v,1-clamp((x-xa+230)/160)*clamp((xb-x+230)/160));
    }
    return v;
  }
  const nearSet={7:['net','mooring'],8:['bough','bough'],9:['bough','finial'],10:['roots','stump'],11:['signal','rail'],12:['chain','gear'],13:['banner','spears']};
  function front(ctx,s,cam,t){
    const i=s.index;if(i<7||!kit||s.level.link&&cam>s.level.link.start-1400)return;
    const p=s.p,rise=(p.frameLift||0)-(p.baseLift??p.frameLift??0),still=kit.still;
    const [top,foot]=nearSet[i],f=1.42,L=1180;
    // The next street's foreground approaches only after the last arch.
    // Keep both coordinate systems bare where they exchange the player.
    const rim=ease((cam+630)/630)*(s.level.link?ease((s.level.link.start-1400-cam)/520):1);
    if(rim<.001)return;
    const fade=rim*(s.boss&&s.lockX!=null?.35:1);
    ctx.save();
    for(let j=floor((cam*f-700)/L);j*L-cam*f<1300;j++){
      const r=rnd(j*3+i),x=j*L+r*420-cam*f;
      // Upper pieces sink out of the way as the runner climbs, then new ones enter.
      const y=wrap(rise*DEEP.front+160,1100)-160;
      if(x>-460&&x<1300&&r>.22){
        const sway=still?0:.018*sin(t*.9+j);
        ctx.save();ctx.translate(x+210,y-26-40*r);ctx.rotate(sway);ctx.globalAlpha=.94*fade*clamp(1-(y-8)/90)*outdoors(s,cam,x+210);
        if(j%2&&top==='bough')ctx.scale(-1,1);
        const im=shade(top,i);if(im)ctx.drawImage(im,-210,0,420,300*.72);ctx.restore();
      }
      const n=x+640,low=rise*DEEP.front;
      if(foot!==top&&n>-720&&n<1300&&low<330&&low>-420){
        const w=foot==='rail'?700:420;
        ctx.globalAlpha=.97*fade*outdoors(s,cam,n+210);const im=shade(foot,i);if(im)ctx.drawImage(im,n,(foot==='finial'?506:560)+34*r+max(low,-60),w,300);
      }
    }
    if(i===7||i===10){
      const im=fogBank(i),w=1500;
      for(let j=0;j<2;j++){
        const x=-wrap(cam*(.9+.4*j)+(still?0:t*(16+12*j))+j*700,w);
        ctx.globalAlpha=rim*(i===7?.62:.4)*(1-.25*j);
        for(let e=x;e<1280;e+=w)ctx.drawImage(im,e,560+44*j+max(-60,min(300,rise*.8)),w,230);
      }
    }
    ctx.globalAlpha=1;
    if(i===8)leaves(cam,still?0:t,rise,ctx,true,rim);
    ctx.restore();
  }
  function approach(i,unfold){
    const a=streets[i],jobs=[];
    if(!a)return jobs;
    // If a run has resumed just before a passage, the source can still
    // be in flight during its first idle slice. Rejoin the same queue.
    const after=(name,draw)=>jobs.push(()=>{
      const im=pic(name);
      if(im)draw(im);
      else if(!pics[name]?.retryAt)return false;
    });
    if(a.sky)for(const n of [a.sky,'empire'+(i-7)+'-cut'])after(n,unfold);
    if(i===11||i===12)after('lay-loko',()=>kit&&piece('lay-loko',i));
    return jobs;
  }
  function open(k){kit=k;bg=k.bg}
  window.RainEmpire={open,release,preload,approach,piece,behind,shore,fringe,rooms,drift,light,front,hologram,streets,DEEP,
    ready:i=>wanted(i).every(n=>!have.has(n)||pics[n]?.painted||pics[n]?.retryAt),
    prime:i=>{if(i>=7)for(const n of wanted(i))pic(n)}};
})();
