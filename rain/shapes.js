/* Decks that are not flat boxes: pitched roofs, domes, free-standing blocks and
   shafts, moving belts and presses. Also routes every ride to its painter. */
(() => {
  'use strict';
  const G=window.RainGround,D=G.decks;
  const {sin,cos,abs,min,max,PI,floor,ceil,round,rnd,sat,still,bake,fill,ink,box,bar,ramp,halo,grit,streaks,stones,bricks,pane,rivets,slope,tex}=G.kit;
  const navy='#070c1b',DOME=.88;
  const topY=(b,x)=>window.RainParkour?.deckY?.(b,x)??b.y;
  const veil=()=>bake('veil',4,256,c=>{c.fillStyle=ramp(c,0,0,0,256,'#050b2000','#050b201c','#07102a58','#08123096');c.fillRect(0,0,4,256)},1);
  // ---- pitched roofs: the crown shears with the grade, the house stays upright
  const crown={tiles:103,timber:30,lead:79,bazaar:16,rampart:50,arch:24,tower:34,cistern:16,skylight:98,foundry:27,jetty:27,wagon:27,ferrydeck:12,minaret:24};
  const bodyOf={arch:'lead',cistern:'lead',jetty:'timber',wagon:'foundry',ferrydeck:'timber',minaret:'tower',dome:'lead'};
  function pitched(c,s,p,name,view,t){
    const key=D.S[name]?name:'tiles',k=D.S[key],{x,y,w}=p,dy=p.slope,ch=crown[key]||40;
    const base=min(y,y+dy),end=min(view.bottom,p.solid?base+p.h:Infinity),n=max(1,round(w/k.w)),mw=w/n,under=bodyOf[key]||key,low=D.below(under),im=D.sheet(key,0),sc=im.height/(k.up+k.h);
    c.save();c.beginPath();c.moveTo(x,y+ch-6);c.lineTo(x+w,y+dy+ch-6);c.lineTo(x+w,max(end,y+dy+ch));c.lineTo(x,max(end,y+ch));c.closePath();c.clip();
    const lh=D.S[under].floor.h;
    for(let i=0;i<n;i++){const mx=x+i*mw;if(mx>view.right||mx+mw<view.left)continue;for(let yy=base+40;yy<end;yy+=lh)if(yy+lh>view.top)c.drawImage(low,mx,yy,mw+.4,lh+.5)}
    if(base+140<end)c.drawImage(veil(),x,base+140,w,max(500,end-base-140));
    window.RainUnity?.wall?.(c,s,p,under,view,end,X=>y+dy*(X-x)/w+20);
    // Shadow the eave throws on the wall, following the pitch.
    c.save();c.transform(1,dy/w,0,1,0,-x*dy/w);c.drawImage(bake('eaveshade',4,64,q=>{q.fillStyle=ramp(q,0,0,0,64,'#030716d8','#03071600');q.fillRect(0,0,4,64)},1),x,y+ch-6,w,60);c.restore();
    c.restore();
    c.save();c.transform(1,dy/w,0,1,0,-x*dy/w);
    for(let i=0;i<n;i++){const mx=x+i*mw;if(mx>view.right||mx+mw<view.left)continue;c.drawImage(D.sheet(key,(i+floor(abs(x)))%2),0,0,im.width,(k.up+ch)*sc,mx,y-k.up,mw+.4,k.up+ch)}
    c.restore();
    // Barge boards close both verges.
    for(const d of [0,1]){const X=x+d*w,Y=y+d*dy;
      // Where the next roof carries straight on there is no open gable to close.
      if(s.level.platforms.some(q=>q!==p&&!q.thin&&abs((d?q.x:q.x+q.w)-X)<8&&abs(topY(q,X)-Y)<8))continue;
      fill(c,navy,`M${X-6} ${Y-8}h12v${ch+2}h-12Z`);fill(c,'#7a4a36',`M${X-4} ${Y-6}h8v${ch-3}h-8Z`);box(c,X-4,Y-6,1.6,ch-3,'#e3a772')}
    // Run-off races down the channel tiles.
    if(!still)for(let i=0;i<w/34;i++){const u=(t*(.5+.5*rnd(i))*340/w+rnd(i*3))%1,q=dy>0?u:1-u,X=x+q*w,Y=y+q*dy+6+rnd(i*7)*(ch-30);c.globalAlpha=.5*sin(u*PI);bar(c,X,Y,X-16*(dy>0?1:-1),Y-16*abs(dy)/w,1.3,'#cdeeff')}
    c.globalAlpha=1;
    for(let i=0;i<3;i++)D.ivy(c,x+w*(.12+.38*i),y+dy*(.12+.38*i)+ch-12,floor(abs(x))+i,110,p,t);
    slid(c,s,p,t);
  }
  // Spray and sparks under a sliding runner.
  function slid(c,s,p,t){
    const q=s.p;if(q.surface!==p||abs(q.vx)<470)return;
    const d=q.vx>0?-1:1;for(let i=0;i<9;i++){const u=(t*3.4+rnd(i*5))%1,X=q.x+d*(8+u*(60+60*rnd(i))),Y=topY(p,X)-u*(1-u)*(30+60*rnd(i*3));c.globalAlpha=1-u;bar(c,X,Y,X+d*8,Y+4,1.6,i%3?'#c9f2ff':'#ffd08a')}
    c.globalAlpha=1;
  }
  // ---- leaded domes
  function dome(c,s,p,view,t){
    const {x,y,w,dome:r}=p,H=r+34,seed=floor(abs(x)*.31);
    const im=bake('dome'+round(w)+'x'+round(r),w+20,H+92,c=>{
      c.translate(10,H-10);// spring line at y=0
      const f=u=>-r*Math.sqrt(1-(DOME*u)**2),pts=[];for(let i=0;i<=60;i++)pts.push([w*i/60,f(i/30-1)]);
      const line=o=>'M'+pts.map(q=>q[0].toFixed(1)+' '+(q[1]+o).toFixed(1)).join('L'),shell=new Path2D(line(0)+`L${w} 20H0Z`);
      c.fillStyle=ramp(c,0,0,w,0,'#17233a','#4d6278','#91a7b5','#62788d','#33455e','#121c31');c.fill(shell);
      c.save();c.clip(shell);
      c.fillStyle=ramp(c,0,-r,0,20,'#d7ecf53d','#0a142a00','#050b1fb0');c.fillRect(0,-r-4,w,r+30);
      if(tex(c,'kursun',-4,-r-6,w+8,r+30,420,seed,.18)){c.fillStyle=ramp(c,0,0,w,0,'#050a1cb0','#050a1c20','#ffffff1c','#050a1c30','#050a1ccc');c.fillRect(0,-r-6,w,r+40)}
      // Each lead sheet weathered on its own.
      const ribs=max(6,round(w/46));
      for(let i=1;i<=ribs;i++){const a=PI*(i-.5)/ribs,e=w/2-w/2*cos(a);for(let j=0;j<5;j++){c.fillStyle=['#9fb8c622','#0a122a2e','#6d8f8a22','#c9a27c14'][floor(rnd(i*7+j)*4)];c.beginPath();c.ellipse(e+(rnd(i+j*3)-.5)*20,-r*.9+j*r*.24,18+rnd(j*5+i)*16,r*.13,0,0,7);c.fill()}}
      for(let i=1;i<ribs;i++){const a=PI*i/ribs,e=w/2-w/2*cos(a)*1.02,q=o=>`M${w/2+o} ${-r-14}Q${w/2+(e-w/2)*.92+o} ${-r*.86} ${e+o} 24`;ink(c,'#0b1529',2.6,q(0));ink(c,'#dbeef775',1,q(1.6))}
      for(let j=1;j<4;j++)ink(c,'#0b152988',1.3,`M0 ${-r*.18*j+8}Q${w/2} ${-r*.28*j-r*.1} ${w} ${-r*.18*j+8}`);
      for(let i=0;i<w/7;i++)box(c,rnd(i)*w,-r+rnd(i*3)*r*1.1,1+rnd(i*5)*2,7+rnd(i*7)*20,i%3?'#d7ecf62c':'#0a142a55');
      streaks(c,0,-r*.5,w,r*.6,3);c.restore();
      ink(c,'#050a18',5,line(.8));ink(c,'#f1fbff',2.2,line(.4));
      // Drum: lit lunettes between stubby buttresses.
      box(c,-8,8,w+16,64,navy);stones(c,-6,10,w+12,60,15,9,['#565563','#605c65','#4a4a5b']);box(c,-8,8,w+16,7,'#75727b');box(c,-8,8,w+16,1.7,'#ecdcc4');
      const n=max(3,round(w/58)),q=w/n;for(let i=0;i<n;i++){const X=i*q+q/2,g=D.pics?.lead;if(g?.ok){fill(c,navy,`M${X-13} 60V34Q${X-13} 20 ${X} 16Q${X+13} 20 ${X+13} 34V60Z`);c.save();c.clip(new Path2D(`M${X-10} 59V34Q${X-10} 23 ${X} 19Q${X+10} 23 ${X+10} 34V59Z`));c.drawImage(g,150,735,112,200,X-11,18,22,42);c.restore();halo(c,X,42,30,'#ffa64a',.5)}else pane(c,i*q+q/2-9,24,18,34,i+n,'arch',i%4!==2);stones(c,i*q-6,20,12,50,12,i,['#6b6770','#5b5966'])}
      stones(c,w-6,20,12,50,12,n,['#6b6770','#5b5966']);
      box(c,-10,68,w+20,10,'#6d6a75');box(c,-10,68,w+20,1.7,'#ecdcc4');box(c,-10,77,w+20,4,navy);grit(c,-10,-r,w+20,r+90,51,.6);
    });
    const k=D.S.lead,end=min(view.bottom,p.solid?y+p.h:Infinity),low=D.below('lead'),n=max(1,round(w/k.w)),mw=w/n;
    for(let i=0;i<n;i++)for(let yy=y+66;yy<end;yy+=k.floor.h)if(yy+k.floor.h>view.top)c.drawImage(low,x+i*mw,yy,mw+.4,k.floor.h+.5);
    if(y+70<end)c.drawImage(veil(),x,y+70,w,max(560,end-y-70));
    c.drawImage(im,x-10,y-H+10,w+20,H+92);
    if(!still)for(let i=0;i<w/40;i++){const u=(t*.45+rnd(i*3+seed))%1,d=i%2?1:-1,X=x+w/2+d*u*w*.48,Y=topY(p,X)+5;c.globalAlpha=.55*(1-u);bar(c,X,Y,X-d*7,topY(p,X-d*7)+5,1.4,'#d8f3ff')}
    c.globalAlpha=1;
    // The dome is an aerial now: circuit traced over the lead, pulses climbing it.
    const neon=G.air.neon;
    c.drawImage(bake('circuit'+round(w)+'x'+round(r),w,H+20,q=>{q.translate(0,H);const f=(u,o)=>-r*Math.sqrt(1-(DOME*u)**2)*o+22*(1-o);
      for(const o of [.36,.7]){let d='';for(let i=2;i<=58;i++){const u=i/30-1;d+=(i===2?'M':'L')+(w*i/60).toFixed(1)+' '+f(u,o).toFixed(1)}ink(q,neon+'2c',5,d);ink(q,neon+'c0',1.2,d)}
      for(let i=0;i<9;i++){const u=-.8+i*.2,X=w*(u+1)/2,a=f(u,.36),b=f(u,.7),m=(a+b)/2,z=(i%2?9:-9);const d=`M${X} ${a}V${m+6}l${z} -8V${b+4}`;ink(q,neon+'26',4,d);ink(q,neon+'a8',1,d);box(q,X-2,a-2,4,4,'#eaffff');halo(q,X+z,b+3,8,neon,.7)}}),x,y-H,w,H+20);
    if(!still)for(let i=0;i<4;i++){const u=((t*.09+i/4)%1)*1.86-.93,o=i%2?.36:.7,Y=y-r*Math.sqrt(1-(DOME*u)**2)*o+22*(1-o);halo(c,x+w*(u+1)/2,Y,14,neon,.9)}
    slid(c,s,p,t);D.reaction(c,p,k,t,s.p.surface===p?s.p.y:y-r);
  }
  // ---- slim walls of a given height: shafts, turrets, ship's sides
  const veneer={tiles:'brick',bazaar:'brick',timber:'wood',jetty:'wood',ferrydeck:'steel',foundry:'steel',wagon:'steel',skylight:'steel',cistern:'marble',lead:'stone',arch:'stone',rampart:'stone',tower:'stone',minaret:'marble'};
  function pillar(c,s,p,name,view,t){
    const {x,y,w}=p,h=p.solid||p.h,type=veneer[name]||'stone',W=round(w),seed=floor(abs(x)*.37);
    const im=bake('pil-'+type+W,W,240,c=>{
      const mat={stone:['tugla',240,.3],marble:['mermer',240,.12],brick:['tugla',240,.34],wood:['tahta',240,.2]}[type];
      const painted=mat&&tex(c,mat[0],0,0,W,240,mat[1],0,mat[2]);
      if(painted){if(type==='wood')for(const u of [0,W-8]){box(c,u,0,8,240,'#2c1e22');box(c,u,0,1.4,240,'#b67e52')}}
      else if(type==='stone'){stones(c,0,0,W,240,20,W);bricks(c,0,160,W,20,3)}
      if(!painted&&type==='marble'){c.fillStyle='#8c938f';c.fillRect(0,0,W,240);for(let y=0;y<240;y+=40){box(c,0,y,W,2,'#26313c');box(c,0,y+2,W,1.4,'#f0fbee88')}for(let i=0;i<9;i++)ink(c,'#3d4a5277',1,`M${rnd(i)*W} ${rnd(i*3)*240}q9 14 2 26t7 22`)}
      if(!painted&&type==='brick')bricks(c,0,0,W,240,W,7);
      if(!painted&&type==='wood'){for(let y=0,j=0;y<240;y+=12,j++){box(c,0,y,W,11,j%2?'#5d4034':'#4f372f');box(c,0,y,W,1,'#d9a06a55')}for(const u of [0,W-8]){box(c,u,0,8,240,'#33222a');box(c,u,0,1.4,240,'#b67e52')}}
      if(type==='steel'){box(c,0,0,W,240,'#33425a');for(let y=0;y<240;y+=60){box(c,0,y,W,4,'#1a2436');box(c,0,y+4,W,1.2,'#8fa3b1');ink(c,'#1a2436',5,`M4 ${y+8}L${W-4} ${y+56}`);ink(c,'#54687e',2,`M4 ${y+8}L${W-4} ${y+56}`)}rivets(c,2,30,W,9)}
      c.fillStyle=ramp(c,0,0,W,0,'#050a1cc8','#ffdcb01c','#00000000','#050a1ce0');c.fillRect(0,0,W,240);grit(c,0,0,W,240,W+2);
    });
    const end=min(view.bottom,y+h),a=max(y,view.top);
    if(end>a){
      c.save();c.beginPath();c.rect(x-1,a,w+2,end-a);c.clip();
      for(let q=y;q<end;q+=240)if(q+240>view.top)c.drawImage(im,x,q,w,240.5);
      c.restore();
      for(let q=y+100,i=0;q<end-50;q+=230,i++){
        if(q<view.top-60||w<40||type==='wood')continue;const v=(seed+i)%3;
        if(v===0){c.drawImage(bake('slit',30,56,g=>pane(g,6,4,18,46,seed,'arch')),x+w/2-15,q,30,56);halo(c,x+w/2,q+28,46,'#ffa43f',.42)}
        else if(v===1){box(c,x-2,q,w+4,6,navy);box(c,x-2,q+1,w+4,3.4,'#7d8a96')}
      }
      // Grab-friendly edges read as one pale line down each side.
      bar(c,x+1,a,x+1,end,1.8,'#d8c7b08c');bar(c,x+w-1,a,x+w-1,end,1.8,'#d8c7b08c');
    }
    box(c,x-5,y,w+10,13,navy);box(c,x-4,y+1,w+8,10,'#8a8087');box(c,x-5,y-.8,w+10,2.6,'#fff0cd');
    if(y+h<view.bottom&&!s.level.platforms.some(q=>q!==p&&abs(q.y-y-h)<14&&q.x<x+w&&q.x+q.w>x)){const b=y+h;box(c,x-4,b-12,w+8,12,navy);box(c,x-3,b-11,w+6,9,'#655e69');box(c,x-3,b-11,w+6,1.4,'#e6d2b6');for(let i=0,n=max(2,round(w/17));i<n;i++){const u=x+(i+.5)*w/n,l=5+12*rnd(seed+i);fill(c,navy,`M${u-7} ${b}h14l-4 ${l}l-3 -2l-3 3Z`);fill(c,'#4e4955',`M${u-5.4} ${b}h10.8l-4 ${l-3}l-2 -1l-2 1Z`)}}
    for(const d of [0,1])if(rnd(seed+d*7)<.7)D.ivy(c,x+(d?w-6:6),y+10,seed+d,120+60*rnd(seed+d),p,t,.8);
    D.reaction(c,p,{chips:{stone:'stone',marble:'stone',brick:'stone',wood:'wood',steel:'metal'}[type]},t,y);
  }
  // Wide free blocks keep their painted face; only the underside is new.
  function belly(c,p,view,seed){
    const b=p.y+p.h;if(b>view.bottom+30)return;
    box(c,p.x,b-14,p.w,14,navy);box(c,p.x,b-13,p.w,10,'#2f2d3b');box(c,p.x,b-13,p.w,1.4,'#8f806f');
    const n=max(2,round(p.w/86));for(let i=0;i<n;i++){const x=p.x+(i+.5)*p.w/n,l=17+rnd(seed+i)*5;fill(c,navy,`M${x-19} ${b}h38l-8 ${l*.6}l-6 ${l*.4}h-10l-7 ${-l*.5}Z`);fill(c,'#36323f',`M${x-16} ${b}h32l-7 ${l*.55}l-6 ${l*.3}h-7l-6 ${-l*.4}Z`);box(c,x-15,b,30,1.2,'#7f7264')}
  }
  // ---- belt and press
  function belt(c,b,t,y=b.y){
    const v=b.belt,d=v>0?1:-1,{x,w}=b,run=still?0:t*v;
    box(c,x,y-1,w,16,navy);box(c,x+2,y,w-4,12,'#232c3d');box(c,x,y-1,w,2.2,'#ffe2ad');
    c.save();c.beginPath();c.rect(x+3,y+1,w-6,11);c.clip();
    const q=34,off=((run%q)+q)%q;for(let u=x-q+off;u<x+w+q;u+=q)fill(c,'#ffb23f',`M${u} ${y+2}h9l${d*8} 4.5l${-d*8} 4.5h-9l${d*8} -4.5Z`);
    c.restore();
    for(let u=x+14;u<x+w-6;u+=46){c.save();c.translate(u,y+19);c.rotate(run/9);c.fillStyle=navy;c.beginPath();c.arc(0,0,9,0,7);c.fill();c.fillStyle='#6d7d8c';c.beginPath();c.arc(0,0,6.6,0,7);c.fill();bar(c,-6,0,6,0,2,navy);bar(c,0,-6,0,6,2,navy);c.restore()}
  }
  function press(c,s,a,view,t){
    const {x,y,w}=a,m=a.press,h=m.h,hot=a.warn||0,b=y+h,top=min(m.top,y)-150;
    // Guide columns stand behind; the piston runs up to its yoke.
    const foot=m.bottom+h;for(const u of [x-13,x+w-1]){box(c,u-1,top,16,foot-top,navy);box(c,u+1,top,12,foot-top,'#2f2c38');box(c,u+2,top,1.6,foot-top,'#c08d64');for(let v=top+10;v<foot;v+=26)box(c,u+6,v,4,12,'#141c2d')}
    box(c,x-22,top-16,w+44,24,navy);box(c,x-20,top-14,w+40,19,'#3a3440');box(c,x-20,top-14,w+40,2,'#e3b68a');rivets(c,x-14,top-3,w+28,18);
    const cx=x+w/2;box(c,cx-15,top+6,30,y-top-6,navy);box(c,cx-11,top+6,22,y-top-6,'#7d6c66');box(c,cx-8,top+6,4,y-top-6,'#ffdcb0');box(c,cx+6,top+6,5,y-top-6,'#332c38');
    const im=bake('press'+round(w)+'x'+h,w,h+14,c=>{
      box(c,0,0,w,h,navy);c.fillStyle=ramp(c,0,0,0,h,'#6c7b8a','#3b485c','#1c2638');c.fillRect(2,2,w-4,h-4);box(c,0,0,w,2.4,'#fff0cd');
      c.save();c.beginPath();c.rect(4,h*.52,w-8,h*.24);c.clip();for(let u=-h;u<w;u+=30)fill(c,'#e2a02f',`M${u} ${h*.8}l${h*.3} ${-h*.32}h15l${-h*.3} ${h*.32}Z`);c.restore();
      box(c,4,h*.52,w-8,1.4,'#0a0f1c');box(c,4,h*.76,w-8,1.4,'#0a0f1c');rivets(c,4,12,w-8,20);rivets(c,4,h-9,w-8,20);
      for(let u=3;u<w-12;u+=18){fill(c,navy,`M${u} ${h}h17l-5 13h-7Z`);fill(c,'#8b97a2',`M${u+2} ${h}h13l-4 10h-5Z`)}grit(c,0,0,w,h,h+w);
      // Forged plate, oil and furnace light, like the works behind it.
      c.save();c.globalCompositeOperation='overlay';c.globalAlpha=.8;tex(c,'demir',0,0,w,h,190,3,0);c.restore();
      c.save();c.globalCompositeOperation='source-atop';c.fillStyle=ramp(c,0,0,0,h,'#0b0f2030','#1a0f1870','#b2481c50');c.fillRect(0,0,w,h+14);for(let i=0;i<w/5;i++){c.globalAlpha=.1+.3*rnd(i+3);c.fillStyle=i%4?'#05070f':'#b87a4a';c.fillRect(rnd(i)*w,rnd(i+40)*h*.7,1.5+rnd(i+9)*2,10+rnd(i+20)*h*.4)}c.restore();
    });
    c.drawImage(im,x,y,w,h+14);
    if(hot>0||a.fall){const g=a.fall?1:hot*(.6+.4*sin(t*38));c.save();c.globalCompositeOperation='lighter';for(let u=x+20;u<x+w;u+=48)halo(c,u,b+8,44,'#ff3d22',g*.7);c.restore();c.globalAlpha=g*.5;box(c,x,b+10,w,3,'#ff5a33');c.globalAlpha=1}
    if(abs(y-m.bottom)<4)for(let i=0;i<8;i++){const d=i%2?1:-1;halo(c,cx+d*(w/2+10+i*7),foot-6,22,'#c9c2bd',.2)}
    D.reaction(c,a,{chips:'metal'},t,y);
  }
  // ---- rides
  const theirs=new Set(['light','ferry','hull','yard','bough','silkbar','flatcar','gunwagon','engine']);
  function bare(c,s,a,name,view,t){
    const k=G.slab[name]?name:'plank',q=G.slab[k];
    // A loose capital takes a broken stump of its column along.
    if((k==='capital'||name==='serefe')&&D.column){
      const h=a.w*1.05;D.column(c,a,a.y+h,name);const n=5,l=a.x+a.w*.2,g=a.w*.6/n;
      for(let i=0;i<n;i++){const d=6+14*rnd(i+floor(a.w));fill(c,navy,`M${l+i*g-1} ${a.y+h-1}h${g+2}l${-g*.3} ${d}l${-g*.3} ${-d*.3}Z`);fill(c,'#4d4540',`M${l+i*g} ${a.y+h-1}h${g}l${-g*.3} ${d-2}l${-g*.3} ${-d*.3}Z`)}
      return;
    }
    c.drawImage(G.plate(k,a.w,floor(abs(a.startX??a.x))%(q.painted?4:2)),a.x,a.y-q.up,a.w,q.up+q.h);
  }
  // Returns true when the deck needs nothing more from passage.js.
  function ride(c,s,a,t,light){
    const view=G.view;if(theirs.has(a.kind))return true;if(!view)return false;
    if(a.goneUntil&&a.kind!=='glass')return false;
    if(a.x+a.w<view.left-80||a.x>view.right+80)return G.slimKinds.has(a.kind)||!!a.press;
    if(a.press){press(c,s,a,view,t);if(a.belt)belt(c,a,t);return true}
    const name=a.skin&&G.slimKinds.has(a.skin)?a.skin:a.kind;
    if(a.move&&a.move.type!=='still'){
      if(window.RainRigging?.deck?.(c,s,a,t))return true;
      // A deck about to give way still hangs from something until it does.
      if(a.move.type==='crumble'&&!a.goneUntil&&s.index!==6)G.carry(c,s,a,view,t,name==='plank'||name==='eave'?'rope':'chain');
      if(G.slimKinds.has(name)){
        // Loose or travelling decks hang from their own pair of drones.
        if(!a.goneUntil&&!a.mast&&!/wheel|semazen|sink|press|stall/.test(a.move.type)&&(a.move.type!=='crumble'||s.index===6))G.lifters(c,a,t);
        bare(c,s,a,name,view,t);return true;
      }
      return false;
    }
    const seed=floor(abs(a.startX??a.x)*.71);
    if(name==='balcony'&&seed%3===0){G.carry(c,s,a,view,t,'wall');return false}
    if(G.slimKinds.has(name)){G.slim(c,s,a,name,view,t);if(a.mahya)mahya(c,a,t);if(a.belt)belt(c,a,t);return true}
    if(name==='sign'){if(seed%2){G.slim(c,s,a,'neon',view,t);return true}G.carry(c,s,a,view,t,'steel');return false}
    if(name==='crane')G.carry(c,s,a,view,t,a.lift||seed%3?'chain':'steel');
    if(name==='awning')G.carry(c,s,a,view,t,'wood');
    if(name==='glass'&&!a.goneUntil)G.carry(c,s,a,view,t,seed%2?'steel':'chain');
    return false;
  }
  function mahya(c,a,t){
    c.save();c.globalCompositeOperation='lighter';const n=floor(a.w/15);
    for(let i=0;i<=n;i++){const x=a.x+i*a.w/n,y=a.y+12+6*sin(i*.9);halo(c,x,y,11,'#ffc35a',.6+.3*sin(t*3+i*1.7));box(c,x-1.2,y-1.2,2.4,2.4,'#fff3cf')}c.restore();
  }
  const flat=D.solid;
  D.solid=(c,s,p,name,view,t)=>{
    if(p.dome)return dome(c,s,p,view,t);
    if(p.slope)return pitched(c,s,p,name,view,t);
    if(p.solid&&p.w<150)return pillar(c,s,p,name,view,t);
    flat(c,s,p,name,view,t);
    if(p.solid&&!s.level.platforms.some(q=>q!==p&&abs(q.y-p.y-p.h)<14&&q.x<p.x+p.w&&q.x+q.w>p.x))belly(c,p,view,floor(abs(p.x)));
    if(p.belt)belt(c,p,t);
  };
  Object.assign(G,{ride,belt,pressHead:press,bare,topY});
})();
