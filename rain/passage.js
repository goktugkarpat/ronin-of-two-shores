/* Working machinery in the Rain District. Live decks share collision coordinates. */
(() => {
  'use strict';
  const transit=new Image(),eaves=new Image(),wharf=new Image(),keeper=new Image(),hardware=new Image(),root=document.currentScript.src;
  const ready=Promise.all([[transit,'transit.webp'],[eaves,'eaves.webp'],[wharf,'wharf.webp'],[keeper,'keeper.webp'],[hardware,'lantern.webp']].map(([art,name])=>{
    art.src=window.RainTextures?.[name]||new URL('art/'+name,root).href;
    return art.decode();
  }));
  const {min,max,sin,cos,PI}=Math;
  const glow=RainCity.glow;
  // Three trusses per sheet. Brushwork stays fixed to the viaduct rather
  // than sliding beneath the carriage as the camera follows it.
  function viaduct(){
    return plate('viaduct',249,46,c=>{
      c.fillStyle=enamel(c,21,'#93abbb','#293a4b','#122235','#070e20');
      c.fillRect(0,0,249,21);
      c.fillStyle='#091322';c.fillRect(0,36,249,9);
      beam(c,0,38,249,38,1.4,'#395265');beam(c,0,17,249,17,1.2,'#824d36');
      for(let n=0;n<3;n++){
        const x=83*n;
        beam(c,x,6,x+83,6,1,'#5d6a75');
        beam(c,x+9,1,x+44+n*7,1,1.12,'#ffe5be');
        for(const edge of [x,x+83]){
          beam(c,edge,17,x+41.5,39,6.8,'#080d21');
          beam(c,edge,16,x+41.5,38,3.5,'#233243');
          beam(c,edge,15,x+41.5,37,.83,edge===x?'#7a594d':'#6b8b9b');
        }
        c.fillStyle='#162131';c.fillRect(x+36,34,11,9);
        pivot(c,x+41.5,38,3.1);
        for(const u of [x+5,x+78])pivot(c,u,10,2.5);
        beam(c,x+12,11,x+29,11,1.15,'#884e37');
        beam(c,x+49,11,x+70,11,1.15,'#995432');
      }
      for(let i=0;i<126;i++){
        const x=124+121*sin(i*541.31),y=10+9*sin(713.2*i);
        beam(c,x,y,x+4*sin(i*53),y+2.7*cos(i*33),.6+i%3*.4,i%3?'#1710246e':'#95daff36');
      }
    });
  }
  function pierCap(){
    return plate('viaduct-pier',132,264,c=>{
      c.translate(66,6);
      const pillar=c.createLinearGradient(-25,0,25,0);
      ['#0b1224','#364558','#131d33','#081224','#273347','#090f1e'].forEach((v,i)=>pillar.addColorStop(i/5,v));
      c.fillStyle=pillar;c.fillRect(-25,5,50,250);
      for(const d of [-1,1]){
        c.save();c.scale(d,1);
        c.fillStyle=iron;c.fill(new Path2D('M21 58Q26 26 57 19V11H19Z'));
        c.strokeStyle='#63544e';c.lineWidth=1.4;c.stroke(new Path2D('M23 45Q31 25 55 19'));
        beam(c,19,13,19,255,1.4,d<0?'#6e747a':'#6d4a36');
        beam(c,10,17,10,255,3,'#0c1123');
        for(let j=0;j<6;j++)pivot(c,15,33+j*37,2.6);
        c.restore();
      }
      for(let i=0;i<58;i++){
        const x=22*sin(i*8.31),y=22+i*3.6;
        beam(c,x,y,x-2,y+5+sin(i)*4,i%3+.5,i%4?'#0613278f':'#a277553e');
      }
      c.fillStyle=enamel(c,22,'#37495a','#12172b','#162337','#060e21');
      c.fill(new Path2D('M-62 -1H62V13L40 19H-40L-62 13Z'));
      beam(c,-61,1,61,1,1.6,'#ab7756');beam(c,-39,18,40,18,.92,'#885239');
      for(const u of [-53,-30,30,53])pivot(c,u,8,3.7);
      beam(c,-20,8,20,8,9,iron);beam(c,-18,7,18,7,5,'#b96435');
      glow(c,0,12,36,'#ff9b314c');
      beam(c,-14,7,14,7,2.3,'#ffe6a4');
      for(const u of [-10,10])beam(c,u,4,u,10,1.6,'#301b1b');
    });
  }
  function rails(c,a,x0,x1,y){
    const left=a.startX-38,length=a.travel+a.w+76;
    const count=Math.max(1,Math.round(length/249)),stride=length/count;
    for(let i=0;i<count;i++){
      const x=left+stride*i;
      if(x+stride>=x0&&x<=x1)c.drawImage(viaduct(),x,y,stride+.24,46);
    }
    // Symmetric bookends keep both heads seated under the beam on the
    // short approach. Nothing changes on the playable transit deck.
    const gaps=Math.max(1,Math.round((length-158)/498));
    for(let i=0;i<=gaps;i++){
      const x=left+79+(length-158)*i/gaps;
      if(x+66>=x0&&x-66<=x1)c.drawImage(pierCap(),x-66,y+30,132,264);
    }
  }
  function beam(c,x,y,X,Y,w,col){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function suspended(c,a,t,light){
    const {x,y,w,kind}=a,sign=kind==='sign',lift=kind==='crane';
    const h=sign?w*.126:w*.113;
    for(const dir of [-1,1]){
      const u=x+w*(.5+dir*.41),v=u+dir*(sign?15:-12);
      beam(c,u,y+7,v,-355,4,'#040e1c');
      beam(c,u+1,y+5,v+1,-355,1,sign?'#8e8167':'#64788c');
      c.fillStyle='#1e293b';c.fillRect(u-5,y-18,10,21);
      c.fillStyle='#b79667';c.fillRect(u-4,y-15,8,2);c.fillRect(u-4,y-7,8,3);
    }
    if(sign)c.drawImage(eaves,16,36,2140,220,x,y,w,h);
    else if(lift)c.drawImage(transit,2,383,2168,158,x,y,w,h);
    for(const dir of [-1,1]){
      const u=x+w*(.5+dir*(lift?.299:.303));
      if(light)glow(c,u,y+h*.42,25,sign?'#ffac3a72':'#4af6ff54');
    }
  }
  function gallery(c,a,p,t,light){
    const {x,y,w,kind,startY}=a,cloth=kind==='awning',glass=kind==='glass';
    const h=w*(cloth?.134:glass?.096:.13),col=glass?'#58dbe7':'#ffc865';
    if(!cloth){
      const r=glass?[11,303,2150,123]:[3,496,2167,211];
      c.drawImage(eaves,...r,x,y,w,h);
      if(light)for(const u of [.27,.73])glow(c,x+w*u,y+h*.66,34,col+'49');
    }else{
      // Deflect just the cloth. The two bolted ends and their stays stay put.
      const load=y-startY,centre=p.surface===a?max(.16,min(.84,(p.x-x)/w)):.5;
      const panels=Math.abs(load)<.35?1:22;
      for(let i=0;i<panels;i++){
        const f=(i+.5)/panels,k=f<centre?f/centre:(1-f)/(1-centre);
        const offset=load*(1-(1-k)**2);
        c.drawImage(transit,44+2084*i/panels,560,2084/panels,164,
          x+w*i/panels,startY+offset,w/panels+.51,h-offset*.34);
      }
      // Cloth targets are marked with a pair of stitched chevrons.
      const bx=x+w*.5,by=y+12+sin(t*3);
      if(light)glow(c,bx,by,40,'#ffb25259');
      for(const off of [0,7]){
        for(const dx of [-8,8]){
          beam(c,bx+dx,by+off+6,bx,by+off,4,'#65240e');
          beam(c,bx+dx,by+off+6,bx,by+off,2,'#fff3ab');
        }
      }
    }
    for(const u of [.05,.95]){
      const edge=x+w*u;
      beam(c,edge,startY+8,edge,-355,3.7,'#08172b');
      beam(c,edge+1,startY+8,edge+1,-355,.88,'#697385');
      c.fillStyle='#0d1626';c.fillRect(edge-4,startY-12,8,13);
      c.fillStyle=col;c.fillRect(edge-3,startY-9,6,2);
    }
  }
  function vitrage(c,a,p,t,light){
    const {x,y,w}=a,offset=a.contactX-x;
    if(a.goneUntil){
      const u=t+2.18-a.goneUntil;
      c.save();
      if(u<.72){
        // Strips of the actual patterned pane separate around the first footstep.
        for(let j=0;j<13;j++){
          const mid=(j+.5)/13,s=(mid*w-offset)/w;
          const time=max(0,u-Math.abs(s)*.13);
          c.save();
          c.translate(x+mid*w+s*112*time,y+11+time*(705*time-47-53*sin(j*7)));
          c.rotate((j%2?-1:1)*(2.3+3*cos(j*3.2))*time);
          c.globalAlpha=max(0,min(1,1.66-2.49*time));
          c.drawImage(eaves,11+j*2150/13,303,2150/13,123,-w/26,-11,w/13+1,w*.096);
          if(light&&j%3===0)glow(c,0,0,18,'#72eaff9a');
          c.restore();
        }
      }
      if(u>1.66){
        c.globalAlpha=(u-1.66)/.52;
        c.beginPath();c.rect(x,y-6,w*(u-1.66)/.52,60);c.clip();
        gallery(c,a,p,t,false);
      }
      c.restore();return;
    }
    gallery(c,a,p,t,light);
    if(!a.stress)return;
    const age=min(1,(t-a.stress)/.69);
    const blink=.55+.34*sin(age*age*20);
    c.save();c.beginPath();c.rect(x,y-3,w,w*.096+3);c.clip();
    c.globalAlpha=.7+.3*blink;
    c.fillStyle='rgba(255,101,30,'+age*blink*.65+')';
    c.fillRect(x,y,w,45);
    for(const side of [-1,1]){
      const edge=min(Math.abs((side===1?w:0)-offset),15+1.42*w*age);
      for(let at=0;at<edge;at+=21){
        const dx=x+offset+side*at,dy=y+6+9*sin(at*4.6)*side;
        const end=dx+side*19;
        beam(c,dx,dy+7,dx+side*8,y+18,3,'#182239');
        beam(c,dx,dy+7,dx+side*8,y+18,1.2,'#ffffff');
        beam(c,dx+side*8,y+18,end,y+9,1.3,'#feffff');
        if(at%42===0)beam(c,end,y+9,end+side*13,y+34,1.4,'#a2fffc');
        else beam(c,end,y+9,end-side*6,y-3,1.4,'#fff9d6');
      }
    }
    c.restore();
  }
  function winch(c,b,t,light){
    const {x,y,w}=b,centre=x+w*.5;
    const strike=t-(b.rungAt??-10),kick=sin(strike*18.8)*Math.exp(-strike*2.7);
    for(const u of [x+42,x+w-42]){
      for(const dx of [-7,7]){
        beam(c,u+dx,y+35,u+dx,-365,5,'#050c18');
        beam(c,u+dx+1,y+29,u+dx+1,-365,1.35,'#6f6760');
      }
      c.fillStyle='#132438';c.fillRect(u-16,y-16,32,27);
      c.fillStyle='#9d6529';c.fillRect(u-13,y-13,26,6);
      c.fillStyle='#1e1e2d';c.fillRect(u-18,y-9,36,2);
    }
    c.drawImage(transit,1,382,2170,158,x,y,w,68);
    for(const u of [x+42,x+w-42]){
      c.save();c.translate(u,y+31);c.rotate((b.y-b.startY)/19);
      c.drawImage(carriageWheel(),-23,-23,46,46);
      beam(c,-2,-18,2,-18,3.8,'#cf6e32');
      beam(c,-1.5,-19,1.5,-19,1.35,'#fff1c9');
      c.restore();
    }
    // Split the artwork at its knuckle so the bell has a moving clapper
    // and swings freely while the arch stays attached to the lift.
    c.save();c.translate(centre,y);c.scale(.217,.217);c.translate(-723,-993);
    c.drawImage(hardware,596,2,517,343,596,2,517,343);
    c.drawImage(hardware,865,345,248,650,865,345,248,650);
    c.save();c.translate(723,345);c.rotate(.34*kick*b.dir);
    c.drawImage(hardware,597,345,268,309,-126,0,268,309);
    c.restore();c.restore();
    if(light){
      if(b.waiting)glow(c,centre,y-103,67+6*sin(6*t),'#ffd56865');
      if(strike<.7)glow(c,centre,y-103,93,'#ffb71d93',1-strike/.7);
      if(b.active&&!b.docked)for(const u of [x+.2*w,x+.8*w])glow(c,u,y+26,33,'#5bfdeb81');
    }
    if(b.waiting){
      const mark=y-164-4*sin(t*5);
      for(const dx of [-8,8]){
        beam(c,centre+dx,mark-6,centre,mark,5.5,'#18162c');beam(c,centre+dx,mark-6,centre,mark,2,'#ffedb3');
      }
    }
  }
  function harbor(c,b,t,light){
    const {x,y,w,phase,startX}=b,at=t-(b.splash??-10);
    const ship=b.kind==='skiff';
    if(!ship){
      for(const r of [.044,.956]){
        const u=x+r*w,v=startX+w*r;
        beam(c,v,-308,u,y+17,5,'#070e24');
        beam(c,v+1,-308,u+1,y+17,1.4,'#8c7670');
        c.fillStyle='#050e20';c.fillRect(u-4,y-14,9,21);
        c.fillStyle='#aa6937';c.fillRect(u-3,y-12,7,8);
        c.fillStyle='#fff2ae';c.fillRect(u-2,y-11,4,3);
        if(light)glow(c,u,y-7,16,'#ffb2448a');
      }
      c.drawImage(wharf,3,304,2166,166,x,y-2,w,39);
      beam(c,x+8,y+1,x+w-9,y+1,1.3,'#ffda8b');
      return;
    }
    const h=w*.104,line=y+h*.68;
    const swell=t*2.9+phase;
    if(light){
      // Short moving reflections under the bow. No extra render target.
      for(let j=0;j<6;j++){
        const u=5*sin(t*3+j*1.4+phase);
        c.globalAlpha=.38-.056*j;
        c.drawImage(wharf,6,215-j*20,2160,20,x+u+w*.045,line+j*3.8,w*.91,4);
      }
      c.globalAlpha=1;
      for(const u of [.225,.77]){
        const dx=x+u*w;
        glow(c,dx,line+3,44,'#ffad4033');
        for(let j=0;j<8;j++){
          const sx=dx+sin(j*6+t*2.6)*14;
          beam(c,sx-19+j,line+5*j,sx+16-j,line+5*j,1.7,'#ffae4561');
        }
      }
    }
    c.drawImage(wharf,5,16,2164,231,x,y-h*.271,w,h);
    for(const r of [.191,.224,.261,.742,.773,.808]){
      if(light)glow(c,x+w*r,y+h*.282,15,'#ffa8325b');
    }
    for(let j=0;j<15;j++){
      const dx=x+.057*w+j*w*.061+12*sin(swell+j*1.1);
      const hY=line+sin(swell*1.65+j*1.21)*2.7;
      beam(c,dx,hY,dx+24+14*cos(j+swell),hY-1,2,j%2?'#9edfea83':'#98bfe765');
      if(j%3===0)beam(c,dx+16,hY+4,dx+36,hY+5,1,'#fff3cb5c');
    }
    if(at>=0&&at<.52){
      c.save();c.globalAlpha=1-at/.52;
      for(let i=0;i<15;i++){
        const dir=i%2?1:-1;
        const dx=x+w*(dir>0?.92:.08)+dir*(44+72*sin(i*6.11))*at;
        const dy=line+at*(420*at-170-42*sin(i*5.73));
        if(dy<line+3)beam(c,dx,dy,dx-dir*2,dy+4,1.5,'#acfaff');
      }
      c.restore();
    }
  }
  // These ornaments are reusable baked pieces. Their motion, collision points and
  // silhouettes stay independent of the display scale and of the room camera.
  const brass='#ffca77', gleam='#fff4c1', iron='#0a1120', teal='#75fff0';
  const sat=v=>min(1,max(0,v));
  const cache=new Map();
  function plate(id,w,h,paint,scale=2) {
    if(cache.has(id))return cache.get(id);
    const atlas=document.createElement('canvas');
    atlas.width=Math.ceil(w*scale);atlas.height=Math.ceil(h*scale);
    const c=atlas.getContext('2d',window.RainPaintOptions);c.scale(scale,scale);paint(c);
    cache.set(id,atlas);return atlas;
  }
  function disk(c,x,y,r,col){
    c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=col;c.fill();
  }
  function enamel(c,h,...colors){
    const g=c.createLinearGradient(0,0,0,h);
    colors.forEach((clr,i)=>g.addColorStop(i/(colors.length-1),clr));
    return g;
  }
  function pivot(c,x,y,r){
    disk(c,x,y,r,iron);disk(c,x,y,r*.82,'#986131');
    disk(c,x,y,r*.54,'#2d2631');disk(c,x-r*.1,y-r*.19,r*.29,brass);
    beam(c,x-r*.61,y-r*.61,x+r*.22,y-r*.75,.85,gleam);
  }
  function carriageWheel(){
    return plate('roller',40,40,c=>{
      c.translate(20,20);
      for(const [r,color] of [[19,iron],[17,'#85634c'],[16,'#f5cea0'],[14,'#422f2b'],[12,iron]])disk(c,0,0,r,color);
      for(let i=0;i<8;i++){
        c.rotate(PI/4);
        beam(c,-2,4,1,13,3.1,'#a66d40');beam(c,-3,4,0,12,.96,brass);
      }
      pivot(c,0,0,6);
    },3);
  }
  function railSkin(span){
    // The top of the gantry is a catenary cable rather than a walkable deck.
    return plate('line-'+span,span+184,155,c=>{
      c.translate(92,92);
      const n=Math.ceil((span+128)/164),step=(span+128)/n;
      for(let i=0;i<n;i++){
        const x=-64+i*step;
        for(let j=0;j<2;j++){
          c.strokeStyle=j?'#7c7065':iron;c.lineWidth=j?1.2:4;
          c.beginPath();c.moveTo(x,-25-j);
          c.quadraticCurveTo(x+step*.5,-4-j,x+step,-25-j);c.stroke();
        }
        for(let j=1;j<6;j++){
          const p=j/6,u=x+p*step;
          beam(c,u,-25+42*p*(1-p),u,-5,1.1,'#182032');
        }
      }
      beam(c,-65,6,span+65,6,14,iron);
      beam(c,-65,4,span+65,4,7,'#394353');
      beam(c,-65,1,span+65,1,2,'#e4bb82');
      beam(c,-65,5,span+65,5,1,'#8296a2');
      beam(c,-65,10,span+65,10,1.7,'#7e4f32');
      for(let i=0;i<=n;i++){
        const u=-64+i*step;
        c.fillStyle=iron;c.fillRect(u-4,-35,8,49);
        beam(c,u-2,-32,u-2,-6,1,'#b59164');
        for(let j=0;j<3;j++){
          beam(c,u-7,-31+j*4,u+7,-31+j*4,3,iron);
          beam(c,u-6,-32+j*4,u+6,-32+j*4,1,'#7fa2a7');
        }
        c.fillStyle='#50392b';c.fillRect(u-5,0,10,14);
        pivot(c,u,5,4);
        if(i===0||i===n){
          c.save();c.translate(u,0);c.scale(i?-1:1,1);
          c.drawImage(hardware,848,1,265,192,-25,-51,51,37);
          c.drawImage(hardware,939,194,96,730,-11,-15,22,56);
          c.drawImage(transit,0,385,160,149,-18,0,40,35);
          c.restore();
        }else{
          c.fillStyle=iron;c.fillRect(u-12,12,24,7);
          c.fillStyle=brass;c.fillRect(u-8,14,16,1.6);
        }
      }
    });
  }
  function shuttleBody(){
    return plate('shuttle',122,80,c=>{
      c.translate(61,11);c.lineJoin='round';
      const rim=new Path2D('M-49 -5L-23 -5L-12 4H12L23 -5H49L42 18L29 22L18 39H-18L-29 22L-42 18Z');
      c.lineWidth=6;c.strokeStyle=iron;c.stroke(rim);
      c.fillStyle=enamel(c,39,'#be9158','#332834','#655137','#16131f');
      c.fill(rim);c.lineWidth=1.8;c.strokeStyle='#deb06d';c.stroke(rim);
      for(const d of [-1,1]){
        c.save();c.scale(d,1);pivot(c,29,1,5.7);
        beam(c,15,8,39,8,1.7,'#ffdf9a');
        beam(c,22,14,35,14,2.5,'#121b26');
        c.fillStyle=iron;c.fillRect(47,-2,7,15);
        c.fillStyle='#ffd07a';c.fillRect(48,0,4,11);
        c.restore();
      }
      // The same tulip chassis as the fixed grapple, shortened for the rail.
      c.drawImage(keeper,161,174,230,408,-18,-6,36,50);
      pivot(c,0,32,9);
    });
  }
  // Broken bands of reflected light on moving decks. Keep the brightest seam
  // inside the traffic surface, so a passing light never looks like a pickup.
  function wetMark(tone){
    return plate('skate-'+tone,180,38,g=>{
      const tint=tone==='amber'?'#ffc063':'#6cfbff';
      g.save();g.translate(90,19);g.scale(1,.212);
      glow(g,0,0,87,tint,.55);g.restore();
      for(let j=0;j<119;j++){
        const u=sin(j*1.59),v=sin(j*17.2);
        const d=89+u*u*u*67;
        g.globalAlpha=(.2+.7*Math.abs(cos(j*34)))*(1-Math.abs(d-89)*.01);
        g.fillStyle=j%6?tint:'#fbfffb';
        g.fillRect(d,18+v*16,1.3+8*cos(j*3.4)**2,1.1);
      }
    },1.5);
  }
  function shimmer(c,deck,x,t,tone,size,strength){
    if(x+size<deck.x||x-size>deck.x+deck.w||strength<=0)return;
    const a=wetMark(tone);
    c.save();c.beginPath();
    const thin=deck.kind==='train'||deck.thin,h=thin?23:38;
    c.rect(deck.x,deck.y-(thin?14:18),deck.w,h);c.clip();
    c.globalCompositeOperation='lighter';
    for(let j=0;j<3;j++){
      c.globalAlpha=strength*(.77+.22*cos(5*t+j*1.4));
      const u=sin(1.7*j+3*t)*3;
      c.drawImage(a,0,j*19,a.width,19,x-size+u,deck.y+(j-1.52)*h/3,size*2,h/3+.55);
    }
    c.restore();
  }
  function trolley(c,s,r,t,light){
    const p=s.p,h=p.hook?.rail===r?p.hook:null,lit=s.nearRail===r;
    const dx=r.x2-r.x,dy=r.y2-r.y,angle=Math.atan2(dy,dx),span=Math.hypot(dx,dy);
    const x=h?h.x:(r.carX??((r.endSide===1||(r.endSide==null&&p.x>r.x+dx*.5))?r.x2:r.x));
    const u=sat((x-r.x)/dx),v=u*span;
    // A recalled carriage keeps pointing toward the calling platform up
    // to the stop. The arrows then show the available outbound direction.
    const empty=!h&&x>r.x+1&&x<r.x2-1;
    const dir=h?p.face:empty?r.endSide:x>r.x+dx*.5?-1:1;
    const speed=h?sat(Math.abs(p.vx)/740):empty?.28:0;
    if(light){
      const tint=h?'ice':'amber',power=h?.65:lit?.48:.27;
      shimmer(c,r.left,x,t,tint,77,power);
      shimmer(c,r.right,x,t,tint,77,power);
    }
    c.save();c.translate(r.x,r.y-89);c.rotate(angle);
    const n=Math.ceil((span+128)/164),step=(span+128)/n;
    for(let i=0;i<=n;i+=2){
      const a=-64+i*step;
      beam(c,a,-21,a-14,-432,4,iron);beam(c,a-1,-21,a-15,-432,.9,'#827d73');
    }
    if(n%2){
      beam(c,span+64,-21,span+78,-432,4,iron);beam(c,span+65,-21,span+79,-432,.9,'#827d73');
    }
    c.drawImage(railSkin(span),-92,-92,span+184,155);
    for(let i=0;i<n;i++){
      const mid=-64+step*(i+.5),wave=.5+.5*cos(mid*.012-dir*t*4.8);
      if(light&&wave>.48)glow(c,mid,7,30,h?'#51f4ff74':'#ffc24b66',wave);
      for(let j=0;j<3;j++){
        const a=mid+dir*(j-1)*10;
        const color=h?teal:'rgb(255 '+(155+Math.floor(70*wave))+' 115)';
        beam(c,a-dir*3,1,a+dir*2,6,2.2,color);
        beam(c,a-dir*3,11,a+dir*2,6,2.2,color);
      }
    }
    c.translate(v,0);
    for(const d of [-1,1]){
      c.save();c.translate(d*29,-13);c.rotate(v/16);
      c.drawImage(carriageWheel(),-20,-20,40,40);c.restore();
    }
    c.drawImage(shuttleBody(),-61,-25,122,80);
    if(light){
      for(const d of [-1,1])glow(c,50*d,-8,24,h?'#57eaffbd':'#ffc3489a');
      if(speed>.25){
        for(let j=0;j<12;j++){
          const k=(t*(5.5+.64*sin(j*4))+j*.618034)%1;
          const a=-dir*(30+k*107*speed),b=2+k*(9+22*sin(j*17))+k*k*26;
          beam(c,a,b,a+dir*(3+5*sin(j)),b-2,.88+(1-k)*1.7,j%2?'#ffbc5ab9':'#fff6bfbf');
        }
        glow(c,-dir*33,1,57,'#ff842c94',speed);
      }
    }
    c.rotate(-angle);
    const off=h?0:sin(t*2.3)*3.6;
    for(const d of [-1,1]){
      beam(c,d*8,30,off+d*8,54,5,iron);beam(c,d*8,30,off+d*8,54,2,'#d09956');
    }
    c.drawImage(keeper,52,570,434,378,off-28,46,56,54);
    const shine=h?teal:lit?gleam:brass;
    if(light)glow(c,off,84,lit?75:39,h?'#69efff66':'#ff922c71',.85+sin(t*5)*.15);
    beam(c,off-17,96,off+17,96,2.45,shine);
    c.restore();
    if(h){
      const q=window.Ronin.hookHand(p);
      beam(c,q.x,q.y,h.x,h.y+8,5.1,iron);
      beam(c,q.x,q.y,h.x,h.y+8,2.25,brass);
    }
  }
  // The lacquered hitch is the common target for a cargo sling and the
  // bridge winch. Its vermilion loops visibly come apart on contact.
  function hitchLoop(){
    return plate('hitch-loop',62,78,c=>{
      c.translate(7,33);
      const knot=new Path2D('M-2 3C22 -32 46 -29 44 -9C42 10 19 5 -1 1C6 11 14 15 27 17Q39 19 39 32');
      const twist=new Path2D('M0 3C23 -23 36 -33 43 -11C44 3 24 8 2 0C8 9 12 11 23 14');
      c.lineCap='round';
      for(const [w,color] of [[13,iron],[10,'#880c23'],[7,'#fb3126'],[2.6,'#ff984f']]){
        c.strokeStyle=color;c.lineWidth=w;c.stroke(w===2.6?twist:knot);
      }
      for(const [x,y,a] of [[19,-15,1],[40,-18,-.6],[27,3,-.14],[32,18,.37]]){
        c.save();c.translate(x,y);c.rotate(-a);
        beam(c,0,-4.4,0,4.4,2.6,'#892324');beam(c,-1,-4.5,-1,4.5,1.3,'#ffc96d');
        c.restore();
      }
      c.translate(39,30);c.rotate(-.35);
      c.fillStyle='#583331';c.fillRect(-5,-3,10,7);
      c.fillStyle=brass;c.fillRect(-4,-3,8,3);
    },3);
  }
  function hitchStamp(){
    return plate('hitch-seal',46,46,c=>{
      c.translate(23,23);c.rotate(PI*.25);c.lineJoin='round';
      c.strokeStyle=iron;c.lineWidth=4.5;c.strokeRect(-14,-14,28,28);
      c.fillStyle='#9e1b2a';c.fillRect(-14,-14,28,28);
      c.lineWidth=2.1;c.strokeStyle=brass;c.strokeRect(-13,-13,26,26);
      c.rotate(-PI*.25);disk(c,0,0,11,'#fd382f');
      c.drawImage(keeper,716,392,111,114,-9,-9,18,18);
    },3);
  }
  // Pay out the two bights as soon as the pin breaks. The loose braid
  // catches the air while its brass ferrule leads, then drops out of focus.
  function looseCord(c,u,dir,floor){
    const air=sat(u/.78);
    if(air===1)return;
    const q=sat(u/(dir<0?.19:.23)),release=q*q*(3-2*q),loop=1-release;
    const wave=dir*1.61+air*14,tail=sin(wave)*release,bow=cos(wave)*release;
    const x=28*loop+release*(59+7*cos(wave*.51)),y=23*loop+9*bow;
    const dy=261*air*air-(121+21*dir)*air;
    c.globalAlpha=(1-air*air)*sat((1-air)*2.3);
    c.translate(101*air,min(floor-19,dy));
    c.rotate(min(.73*air-.42*sin(PI*air)+.08*tail,max(0,floor-dy-18)/x));
    c.beginPath();c.moveTo(-1,2);
    c.bezierCurveTo(16*loop+4*release,-24*loop-7*tail,34*loop+11*release,-21*loop+8*bow,32*loop+19*release,-7*loop+8*bow);
    c.bezierCurveTo(31*loop+28*release,8*loop+7*bow,14*loop+34*release,4*loop-12*tail,40*release,-8*tail);
    c.bezierCurveTo(4*loop+48*release,8*loop-5*tail,28*loop+.88*x*release,12*loop+8*bow,x,y);
    c.lineCap='round';
    c.lineWidth=8-loop;c.strokeStyle='#421222';c.stroke();
    c.lineWidth=5.3;c.strokeStyle='#dc2724';c.stroke();
    c.lineWidth=1.4;c.strokeStyle='#ffb368';c.stroke();
    for(let i=-1;i<=1;i++)
      beam(c,0,2,-3-(9-i*3)*release,2+(5*i+2*bow)*release,1.2,i?'#d13d1e':gleam);
    beam(c,x-3,y-1,x+1,y+1,6,'#452022');
    beam(c,x-3,y-2,x+1,y,3,brass);
  }
  function hitch(c,x,y,t,age,call,light,floor=Infinity){
    if(age>.81)return;
    const live=age<0, u=sat(age/.81),pulse=sin(t*5.7);
    c.save();c.translate(x,y);
    if(light){
      glow(c,0,0,live?60+4*pulse:57+76*u,live?'#ff523a91':'#ffad479a',live?.86+.14*pulse:(1-u)**4);
    }
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1);
      if(live){
        c.rotate(.03*sin(t*2+dir*.55));
        c.drawImage(hitchLoop(),-5,-24,45,57);
      }else looseCord(c,u,dir,floor);
      c.restore();
    }
    if(live){
      c.drawImage(hitchStamp(),-21,-21,42,42);
      if(call){
        const r=41+2*pulse;
        for(const d of [-1,1]){
          c.save();c.scale(d,1);
          for(const q of [-1,1]){
            beam(c,r,q*7,r-7,0,5,iron);beam(c,r,q*7,r-7,0,2.5,gleam);
          }
          c.restore();
        }
      }
    }else{
      if(u<.23){
        c.globalAlpha=1-u/.23;
        beam(c,-34-u*102,21+39*u,34+u*102,-21-39*u,3,'#ffecae');
        if(light)glow(c,0,0,55,'#ffeba1cc');
      }
      c.globalAlpha=1-u*u;
      // Catch the detached brass seal on the planks. Its first bounce is
      // earlier on the bridge support than under a hanging sling.
      const drop=350*u*u-46*u;
      const rebound=sat((drop-floor+18)/101);
      const dy=min(drop,floor-18)-16*sin(PI*rebound);
      c.save();c.translate(26*u,dy);c.rotate(7*u);c.drawImage(hitchStamp(),-20,-20,40,40);c.restore();
      for(let i=0;i<16;i++){
        const a=i*2.38,r=(63+45*sin(i*2.3))*u;
        const dx=cos(a)*r*2.7,dy=sin(a)*r+211*u*u-92*u;
        beam(c,dx,dy,dx+5*cos(a),dy+4*sin(a),2,i%2?gleam:'#ff4524');
      }
    }
    c.restore();
  }
  function serviceLeaf(){
    return plate('service-leaf',324,104,c=>{
      c.translate(12,22);
      // Copper seam strips and wet slate footway, seen slightly from above.
      const deck=c.createLinearGradient(0,-19,0,9);
      for(const [offset,color] of [[0,'#5b666b'],[.15,'#192f45'],[.7,'#10263d'],[1,'#546981']])deck.addColorStop(offset,color);
      c.fillStyle=deck;c.fillRect(0,-17,305,27);
      for(let i=0;i<17;i++){
        const u=i*18,v=sin(i*311);
        beam(c,u,-16,u+2,9,2,iron);beam(c,u+1,-14,u+3,9,.8,'#7d837e');
        beam(c,u+4,-15,u+16,-15,1.8,brass);
        for(let j=0;j<5;j++){
          const x=u+3+3.7*(1+sin(4.142*i+3*j));
          const y=-13+4.2*j+1.61*v;
          beam(c,x,y,x+3.4+3.2*sin(i+j),y-.6,.86,j%2?'#bdd9e479':'#ebe1b367');
        }
      }
      // Pool a little water along the recessed tread. The streaks and
      // bolt heads are baked once, so even a lowered bridge is one blit.
      const slick=c.createLinearGradient(0,0,304,0);
      for(const [u,tone] of [[0,'#8460471c'],[.16,'#dd944960'],[.21,'#ffe4b35e'],[.32,'#38495768'],[.74,'#02091863'],[.93,'#3ccfd058'],[1,'#cdfafa63']])slick.addColorStop(u,tone);
      c.fillStyle=slick;c.fillRect(1,-12,303,17);
      for(let i=0;i<52;i++){
        const x=141+136*sin(13*i+.24),y=-3+8.5*cos(7.84*i);
        const width=1+5*(1+cos(i*11));
        beam(c,x,y,x+width,y,.86,i%4?'#050c2059':'#b2f9fe81');
        beam(c,x+width+2,y,x+width+4,y,.7,'#d7efeca4');
      }
      beam(c,1,5,303,5,1.95,'#081523');
      beam(c,2,5,302,5,.95,'#d8a369');
      for(let n=8;n<304;n+=36){
        disk(c,n,-10,1.95,iron);disk(c,n,-10.4,1.12,'#cc9e71');
      }
      // The steel struts sit behind the footway, out of the contact band.
      c.drawImage(wharf,3,304,2166,166,0,8,305,42);
      c.drawImage(transit,1,382,2170,30,0,7,305,8);
      for(let j=0;j<2;j++){
        const x=38+j*118;
        c.fillStyle='#0a0d17';c.fillRect(x,39,89,9);
        c.fillStyle='#33232c';c.fillRect(x+4,42,81,4);
        for(const r of [2,86])pivot(c,x+r,43,3);
      }
      beam(c,0,-17,304,-17,1.65,'#ddb173');
      for(const x of [12,131,262]){
        beam(c,x,-18,x+18,-18,1.5,'#ffdec0');beam(c,x,9,x+18,9,1,'#dafaff');
      }
      c.drawImage(keeper,1260,58,54,868,21,16,10,50);
    });
  }
  function abutment(){
    return plate('bridge-bracket',98,248,c=>{
      c.drawImage(keeper,1073,95,406,915,0,0,79,239);
      c.drawImage(wharf,8,304,128,158,12,5,58,93);
      c.drawImage(hardware,901,947,159,44,2,123,84,22);
      c.fillStyle=iron;c.fillRect(0,156,83,12);
      c.fillStyle='#916139';c.fillRect(5,158,76,2);
      for(const x of [11,73])pivot(c,x,162,4.8);
    });
  }
  function drawPiston(c,x,y,x2,y2) {
    const length=Math.hypot(x2-x,y2-y);
    c.save();c.translate(x,y);c.rotate(Math.atan2(y2-y,x2-x));
    beam(c,0,0,length,0,17,iron);beam(c,0,0,length,0,10,'#65757d');
    beam(c,0,-2,length,-2,2.3,'#c2dcdc');beam(c,0,4,length,4,2,'#4e6567');
    const jacket=min(94,length*.86);
    c.fillStyle=enamel(c,16,'#132031','#546477',iron);c.fillRect(3,-13,jacket,26);
    for(const dx of [4,9,17,jacket-14,jacket-9,jacket-2]){
      beam(c,dx,-14,dx,14,4.2,'#291e22');beam(c,dx,-12,dx,10,2.2,'#bb844d');
    }
    beam(c,20,-7,jacket-18,-7,1.3,'#afbacd');
    c.restore();pivot(c,x,y,17);pivot(c,x2,y2,12);
  }
  function counterweight(c,x,y,amount){
    c.save();c.translate(x,y);c.rotate(amount);
    for(const r of [35,31,28]){
      disk(c,0,0,r,r===31?'#956640':iron);
    }
    for(let i=0;i<18;i++){
      c.rotate(PI/9);
      c.fillStyle=iron;c.fillRect(-3.5,30,7,8.8);
      c.fillStyle='#9a734c';c.fillRect(-2.5,33,5,3);
    }
    c.drawImage(carriageWheel(),-28,-28,56,56);
    c.restore();pivot(c,x,y,12.4);
  }
  function bridgeBrake(c,b,t,age,part,lit,light){
    const x=b.switchX,y=b.switchY;
    c.save();c.translate(x,y);
    c.drawImage(keeper,1070,515,422,495,-33,4,66,b.y-y-4);
    c.drawImage(hardware,853,14,258,198,-45,-59,90,55);
    // A thick outboard brake and its toothed ratchet are physically tied
    // to the drum hidden behind the projecting boardwalk.
    beam(c,26,5,48,141,10,iron);beam(c,27,7,48,141,3,'#b07f52');
    counterweight(c,0,0,part*7.4);
    if(age<.04){
      for(let i=0;i<3;i++){
        beam(c,9+i*4,13,39+i*4,131,3,'#942428');
        beam(c,9+i*4,13,39+i*4,131,.8,'#ffac69');
      }
    }else{
      const done=part>=1, color=done?teal:brass;
      disk(c,0,0,8,color);
      if(light)glow(c,0,0,43,done?'#34ddff74':'#ff894679');
      if(done){
        beam(c,-5,0,-1,4,2.5,iron);beam(c,-1,4,5,-4,2.5,iron);
      }
    }
    hitch(c,0,0,t,age,lit,light,b.y-b.switchY);c.restore();
  }
  function serviceBridge(c,b,s,light){
    const age=b.openAt==null?-1:s.time-b.openAt;
    const u=sat((age-.082)/.658), part=u*u*(3-2*u),t=s.time;
    const angle=.805*(1-part),span=b.w*.5;
    for(const side of [1,-1]){
      c.save();c.translate(side===1?b.x:b.x+b.w,b.y);
      c.scale(side,1);
      c.drawImage(abutment(),-54,8,89,210);
      const xp=139*cos(angle)-43*sin(angle),yp=139*sin(angle)+43*cos(angle);
      drawPiston(c,-4,194,xp,yp);
      c.save();c.rotate(angle);
      c.drawImage(serviceLeaf(),-12,-22,span+20,104);
      for(let i=0;i<2;i++){
        const x=38+i*118;
        const current=age<0?.3+.1*cos(t*3):sat((age-.08)*5);
        const complete=sat((u*2-i*.5-.61)*3);
        beam(c,x,44,x+81,44,2,age<0?'#a94433':'#cd8b49');
        if(complete)beam(c,x,44,x+81*complete,44,2.7,teal);
        if(light)glow(c,x+40,44,39,complete?'#36fafb6b':'#ff6222a5',current);
      }
      if(light&&age>0){
        const sweep=age*559;
        for(let j=0;j<12;j++){
          const u=23+j*24,wave=sat(1-Math.abs(sweep-u)/144);
          if(wave>0){
            c.globalAlpha=.66*wave;
            beam(c,u,-14,u+18,-14,1.5,'#f4fff9');
            beam(c,u-3,4,u+9,4,1.3,'#71fff4');
          }
        }
        c.globalAlpha=1;
      }
      c.restore();
      counterweight(c,0,37,part*4.2);
      c.restore();
    }
    if(light&&part>.9){
      const strength=sat((part-.90)*10);
      shimmer(c,b,b.x+63,t,'amber',81,.56*strength);
      shimmer(c,b,b.x+span,t,'ice',117,(.36+.37*sat(2-age*1.5))*strength);
      shimmer(c,b,b.x+b.w-64,t,'ice',68,.5*strength);
    }
    const near=s.knots?s.nearKnot?.load===b:Math.abs(s.p.x-b.switchX)<576;
    bridgeBrake(c,b,t,age,part,near,light);
    if(age>.68&&age<1.21){
      const u=sat((age-.68)/.53);
      c.save();c.translate(b.x+span,b.y+14);
      if(light)glow(c,0,10,69,'#cdfbea8c',(1-u)**4);
      for(let j=0;j<24;j++){
        const dx=((j%2)*2-1)*u*(31+114*Math.abs(cos(j*6.95)));
        const dy=38+u*(14+93*sin(j*17.1))+163*u*u;
        c.globalAlpha=sat((1-u)*1.6);
        beam(c,dx,dy,dx*.959,dy-4-u*4,1.5,j%3?'#94dfeb':'#fff4c1');
      }
      c.restore();
    }
  }
  // Street-specific freight. Each cloth bolt, jar and cask can leave the sling
  // on its own trajectory; their painted ornament is cached once at high DPI.
  function silkRoll(j){
    return plate('silk-'+j,168,43,c=>{
      c.translate(12,5);
      const colors=[
        ['#551026','#ed4c4c','#9e0d22','#4b0a19'],['#192f43','#67cccc','#147d90','#0c2535'],
        ['#44202b','#ffd67a','#c47a2e','#7a301a']
      ][j];
      const length=137;
      c.lineJoin='round';c.fillStyle=iron;c.fillRect(-4,-1,length+11,35);
      c.fillStyle=enamel(c,32,...colors);c.fillRect(0,0,length+5,32);
      c.save();c.beginPath();c.rect(4,1,length-5,30);c.clip();
      const tx=j===1?eaves:transit;
      if(j===1)c.drawImage(tx,535,78,1070,136,8,5,125,22);
      else c.drawImage(tx,j?574:206,581,298,126,4,-4,133,40);
      for(const y of [1,3,28,30])beam(c,0,y,length,y,1,'#ffc171');
      // The silk picks up tiny threads of the cold overhead light.
      c.globalAlpha=.19;
      for(let i=0;i<137;i+=1.74)beam(c,i,1,i+2,28,.48,i%2>1?'#151225':'#ffdfb5');
      c.globalAlpha=1;
      c.fillStyle=enamel(c,32,'#07142928','#ffffff42','#10071f27','#16051380');
      c.fillRect(0,0,length,31);c.restore();
      for(const x of [12,length-18]){
        beam(c,x,0,x,32,7,iron);beam(c,x,0,x,31,4,'#b88349');
        beam(c,x-1,0,x-1,27,.94,'#ffe397');
        for(let y=3;y<=30;y+=6)beam(c,x-2,y,x+3,y+1,.92,'#ffc269');
        pivot(c,x,17,3.7);
      }
      for(const x of [0,length]){
        c.save();c.translate(x,16);c.scale(.63,1);
        for(const [r,cl] of [[17.7,iron],[15.8,brass],[14.5,colors[0]],[11,colors[1]],[9,colors[3]],[6,brass],[4,iron]])disk(c,0,0,r,cl);
        c.restore();
      }
    },2.5);
  }
  function cask(j){
    return plate('cask-'+j,77,91,c=>{
      c.translate(39,46);
      const body=new Path2D('M-27 -36Q-39 0 -27 36Q0 49 27 36Q39 0 27 -36Z');
      c.lineWidth=4;c.lineJoin='round';c.strokeStyle=iron;c.stroke(body);
      c.save();c.clip(body);
      const tint=[['#3a1a16','#b56021','#512221'],['#2a1323','#ae2b2c','#521524'],['#311b18','#885827','#46241c']][j];
      const oiled=c.createLinearGradient(-32,0,33,0);
      for(const [at,col] of [[0,iron],[.08,tint[0]],[.25,tint[1]],[.49,tint[2]],[.81,tint[0]],[1,'#0c1322']])oiled.addColorStop(at,col);
      c.fillStyle=oiled;c.fillRect(-34,-38,68,81);
      for(let i=-3;i<=3;i++){
        const x=i*7.8;
        c.lineWidth=1.15;c.strokeStyle='#231115b8';c.beginPath();
        c.moveTo(x,-40);c.quadraticCurveTo(x*1.48,0,x,42);c.stroke();
        for(let k=0;k<11;k++){
          const u=33*sin(i*7+k*19);
          const v=x*(1.18-.16*Math.abs(u)/34)+3*cos(k+i*3);
          beam(c,v,u,v-i*.21,u+2+5*cos(k),.86,k%2?'#f9ac624f':'#160d2099');
        }
      }
      for(const y of [-36,-24,17,30]){
        c.beginPath();c.moveTo(-34,y);c.quadraticCurveTo(0,y+10,34,y);
        c.strokeStyle=iron;c.lineWidth=8;c.stroke();
        c.strokeStyle='#6c7483';c.lineWidth=4;c.stroke();
        for(let x=-25;x<=25;x+=10){
          const v=y+5-5*(x/34)**2;
          beam(c,x-3,v-1,x+3,v-1,x<0?1.4:.85,x<0?'#ffd693':'#a5bdcb');
          disk(c,x,v+.82,1.2,'#2b1c24');
        }
      }
      disk(c,0,2,14,iron);disk(c,0,2,12,brass);
      c.beginPath();c.arc(0,2,10.5,0,2*PI);c.clip();
      c.drawImage(keeper,710,389,112,126,-12,-10,24,25);
      c.restore();
      for(const [h,color] of [[7.8,iron],[5.3,'#d7a05e'],[3.6,'#2c1b1f']]){
        c.beginPath();c.ellipse(0,-35,22+h*.88,h,0,0,PI*2);c.fillStyle=color;c.fill();
      }
      beam(c,-19,-38,10,-37,1.1,brass);disk(c,14,-35,1.9,'#cd9145');
    },2.5);
  }
  function flask(j){
    return plate('glass-'+j,70,92,c=>{
      c.translate(35,0);
      const palette=[['#75fafa','#399dcc','#164769'],['#f8aaff','#9659d5','#552071'],['#a1ffdf','#2ecabf','#245575']][j];
      const bowl=new Path2D('M-9 12L-9 26C-44 44 -26 79 -12 82H12C26 79 44 44 9 26V12Z');
      c.strokeStyle=iron;c.lineWidth=5;c.stroke(bowl);
      c.save();c.clip(bowl);
      c.fillStyle=enamel(c,84,iron,palette[1],palette[2],palette[0],palette[2]);c.fillRect(-32,10,64,74);
      c.drawImage(eaves,442+417*j,312,385,96,-33,35,66,26);
      for(const y of [31,61]){
        c.beginPath();c.moveTo(-32,y);c.quadraticCurveTo(0,y+6,32,y);
        c.lineWidth=3;c.strokeStyle='#653d31';c.stroke();
        c.lineWidth=1;c.strokeStyle=brass;c.stroke();
      }
      const shine=c.createLinearGradient(-31,0,31,0);
      for(const [pos,color] of [[0,'#112435ba'],[.22,'#00b5ff18'],[.3,'#ddfbff8c'],[.4,'#ddfbff08'],[.81,'#1d0a28a0'],[1,'#aff9ff6a']])shine.addColorStop(pos,color);
      c.fillStyle=shine;c.fillRect(-31,10,62,75);
      c.restore();c.strokeStyle=palette[0];c.lineWidth=1.15;c.stroke(bowl);
      disk(c,-16,42,2,'#edffff');disk(c,-13,37,1.2,'#e8fcff');
      c.drawImage(hardware,101,60,120,82,-15,0,30,20);
      for(const y of [15,82]){
        beam(c,-14,y,14,y,7,iron);beam(c,-13,y,13,y,4,'#9f6930');
        beam(c,-12,y-1,12,y-1,1.5,brass);
      }
    },2.5);
  }
  const lading={
    silk:[[-2,46,143,32,-.065],[5,72,157,37,.049],[-5,97,150,35,-.04]],
    glass:[[-51,79,54,72,-.17],[51,79,54,72,.17],[0,74,65,86,0]],
    port:[[-48,76,59,76,-.18],[47,76,59,76,.14],[0,70,70,84,.04]]
  };
  // Stable fracture lines separate the neck and hand-painted facets rather
  // than fading an intact glass bottle underneath a second pile of shards.
  const facets=[
    [-.5,-.5,.5,-.5,.5,-.27,0,-.15,-.5,-.3],
    [-.5,-.3,0,-.15,-.18,.23,-.5,.29],
    [.5,-.27,.5,.14,.17,.24,0,-.15],
    [0,-.15,.17,.24,-.18,.23],
    [-.5,.29,-.18,.23,.17,.24,.5,.14,.5,.5,-.5,.5]
  ];
  function shatterJar(c,j,x,y,w,h,a,sec){
    for(let f=0;f<facets.length;f++){
      const seed=11*f+j*52,poly=facets[f];
      let mx=0,my=0;
      for(let k=0;k<poly.length;k+=2){mx+=poly[k];my+=poly[k+1]}
      mx*=2*w/poly.length;my*=2*h/poly.length;
      const d=j===0?-1:j===1?1:f%2?-1:1;
      // A turning shard must meet the boards at its low corner, not at
      // its centre. The short bounce follows the same point of contact.
      const spin=a+sec*(4+9*cos(seed)),sn=sin(spin),cs=cos(spin);
      let foot=0;
      for(let k=0;k<poly.length;k+=2)
        foot=max(foot,(w*poly[k]-mx)*sn+(h*poly[k+1]-my)*cs);
      const origin=y+my*cos(a)+mx*sin(a),elevation=120-origin-foot;
      const fall=sec*(920*sec-174-126*sin(seed));
      const rebound=sat((fall-elevation)/84);
      if(rebound===1)continue;
      c.save();c.globalAlpha*=1-rebound;
      const dx=x+(mx*cos(a)-my*sin(a))+d*sec*(158+197*sin(seed*13));
      const dy=origin+min(elevation,fall)-5*sin(PI*rebound);
      c.translate(dx,dy);c.rotate(spin);
      c.translate(-mx,-my);c.beginPath();
      for(let k=0;k<poly.length;k+=2)c.lineTo(w*poly[k],h*poly[k+1]);
      c.closePath();c.clip();c.drawImage(flask(j),-w*.5,-h*.5,w,h);c.restore();
    }
  }
  function unfurl(c,j,d,x,y,sec){
    const width=sat(sec*3.3)*(j===2?68:125);
    const drop=min(114-y,sec*(sec*610+233));
    if(width<1)return;
    c.save();c.translate(x,y);c.scale(-d,1);
    const bend=width*.26,fold=sin(PI*sat(sec/.53)),edge=drop-6+3*fold;
    c.beginPath();c.moveTo(0,-7);
    c.bezierCurveTo(bend,-35*fold,bend*2,drop-6,width,edge-5);
    c.lineTo(width,edge+5);
    c.bezierCurveTo(bend*2,drop+5,bend,9-25*fold,0,6);c.closePath();
    c.fillStyle=j===1?'#0f677a':j===2?'#966938':'#9a1c33';
    c.fill();c.lineWidth=1.3;c.strokeStyle='#c08b48';c.stroke();
    for(let k=-2;k<4;k++)beam(c,width,edge+1.85*k,width+7+1.8*sin(k*5),edge+k-1,1.2,'#ffe1a5');
    c.restore();
  }
  function freightBed(c,silk,u){
    for(const d of [-1,1]){
      c.save();c.translate(0,112);
      if(u>0){
        const tilt=.31*sin(PI*sat(u/.44));
        c.translate(d*53*u,-5*sin(PI*sat(u/.26)));c.rotate(-d*tilt);
      }
      c.scale(d,1);
      if(silk)c.drawImage(transit,62,602,428,116,-2,-3,91,17);
      else c.drawImage(wharf,8,310,718,132,-2,-6,93,17);
      beam(c,1,1,79,1,1.5,brass);pivot(c,76,2,4.7);
      c.restore();
    }
  }
  function freightSet(c,variant,u,light){
    const silk=variant==='silk',glass=variant==='glass';
    const pile=lading[variant];
    c.save();
    if(u<=0){
      // Curved netting behind the load. The upper line is taut, not fixed
      // to the moving crate underneath it.
      for(const d of [-1,1]){
        for(let i=0;i<3;i++){
          const end=d*(33+i*25);
          beam(c,d*7,3,end,68,5,iron);beam(c,d*7,3,end,68,2.4,'#a77d54');
          beam(c,d*6-1,3,end-1,68,.8,'#fff3cd');
        }
      }
    }
    if(u>0)freightBed(c,silk,u);
    for(let j=0;j<pile.length;j++){
      const [x,y,w,h,a]=pile[j];
      const d=j===0?-1:1;
      if(glass&&u>0){shatterJar(c,j,x,y,w,h,a,u);continue}
      const fall=sat(u/.36), bounce=sin(PI*fall);
      const angle=a+d*(j===2?.43:silk?.83:1.34)*u;
      // A silk bolt turns on its short axis. Keep its leading rolled edge
      // on the boards instead of tunnelling through the deck as it tilts.
      const radius=silk?.5*(h*cos(angle)+w*Math.abs(sin(angle))):
        .47*Math.hypot(h*cos(angle),w*sin(angle))+.063*w*Math.abs(sin(2*angle));
      const cx=x+d*(u*(j===2?15:189)),cy=y+(120-radius-y)*fall-bounce*(j===2?13:58);
      if(u>0){
        c.fillStyle='#070c1f84';
        c.beginPath();c.ellipse(cx,118,w*.46,5,0,0,PI*2);c.fill();
        if(silk)unfurl(c,j,d,cx+d*35*cos(angle),cy+d*35*sin(angle),u);
      }
      c.save();
      c.translate(cx,cy);
      c.rotate(angle);
      if(glass&&light)glow(c,0,14,53,'#86f4ff65');
      c.drawImage(silk?silkRoll(j):glass?flask(j):cask(j),-w*.5,-h*.5,w,h);
      c.restore();
    }
    if(u<=0){
      for(const d of [-1,1]){
        c.save();c.scale(d,1);
        for(const [x,y,u,v] of [[82,67,72,112],[78,45,72,112],[82,63,14,117],[40,34,49,116]]){
          beam(c,x,y,u,v,4,iron);beam(c,x,y,u,v,2.18,'#a27d59');beam(c,x-.5,y,u-.5,v,.82,'#ffdf99');
        }
        c.restore();
      }
    }
    if(u<=0)freightBed(c,silk,0);
    c.restore();
  }
  function impactMark(c,x,y,t,armed,toFloor,spent){
    const pulse=.76+.21*cos(t*4.2);
    c.save();c.translate(x,y);
    c.globalAlpha=(spent<0?1:sat(1-spent/.35));
    c.fillStyle='#05142aca';c.beginPath();c.ellipse(0,-1,142,8,0,0,PI*2);c.fill();
    c.fillStyle=armed?'#ffaa484a':'#9a704024';c.beginPath();c.ellipse(0,-2,155,8,0,0,PI*2);c.fill();
    const ink=armed?gleam:brass;
    if(spent<0){
      c.globalAlpha=sat((armed?pulse:.46)+.05);
      for(const d of [-1,1]){
        c.save();c.scale(d,1);
        beam(c,8,2,144,2,1.5,ink);
        const px=144-101*toFloor;
        for(let j=0;j<2;j++){
          const a=px+j*9;
          beam(c,a,1,a+7,-4,2.4,ink);beam(c,a,1,a+7,5,2.4,ink);
        }
        c.restore();
      }
    }
    c.restore();
  }
  function flurry(c,kind,x,y,sec,light){
    const silk=kind==='silk',glass=kind==='glass',n=glass?32:20;
    if(sec>.96)return;
    c.save();c.translate(x,y);
    if(light&&sec<.26){
      c.save();c.scale(1,.29);glow(c,0,0,192,glass?'#82fbff8a':'#ffb45785',(1-sec/.26)**2);c.restore();
    }
    if(sec<.35){
      c.globalAlpha=(1-sec/.35)**2;
      c.strokeStyle=glass?'#befdff':'#ffe2b1';c.lineWidth=1.8;
      c.beginPath();c.ellipse(0,0,81+301*sec,6+18*sec,0,0,PI*2);c.stroke();
    }
    for(let j=0;j<n;j++){
      const dir=j%2?1:-1;
      const g=silk?524:926,fall=sec*(g*sec-241-164*Math.abs(sin(j*4.7)));
      const dx=dir*(38+38*sin(j*4.35)+sec*(157+104*cos(j*2.046)));
      c.save();c.translate(dx,-8-max(-4,-fall));c.rotate(14*sec*dir+.78*j);
      c.globalAlpha=(fall>0?sat(1-fall/72):1)*sat(1.7-sec*2);
      if(silk){
        c.scale(.2+.8*Math.abs(sin(j+sec*6)),1);
        c.fillStyle=j%3===0?'#fc5130':j%3===1?'#ffcf87':'#33cbd5';
        c.beginPath();c.moveTo(-6,-8);c.quadraticCurveTo(4,-1,-3,6);
        c.lineTo(3,5);c.quadraticCurveTo(8,-2,1,-7);c.fill();beam(c,-4,-7,1,-7,1,gleam);
      }else if(glass){
        c.fillStyle=j%2===0?'#5bd7e9':'#e183d8';c.beginPath();
        c.moveTo(-5,5);c.lineTo(4,-10);c.lineTo(3,6);c.closePath();c.fill();
        beam(c,-5,5,4,-10,1.4,'#dbffff');
      }else{
        beam(c,-7,0,7,1,4.3,'#84462b');beam(c,-6,-2,7,0,1.3,'#efa35c');
      }
      c.restore();
    }
    c.restore();
  }
  function cargo(c,a,s,light){
    const {x,y,baseY,variant}=a,t=s.time;
    const age=a.openAt==null?-1:t-a.openAt;
    const spent=age-.44,progress=sat(age/.44),u=sat(spent);
    const near=s.knots?s.nearKnot?.load===a:Math.abs(s.p.x-x)<667;
    if(spent>1)return;
    // Only light the footprint at full strength while the patrol is beneath
    // the sling. No aiming marks remain after the load has fallen.
    const armed=age>=0||s.enemies.some(e=>e.hp>0&&Math.abs(e.x-x)<=155&&Math.abs(e.y-baseY)<34);
    impactMark(c,x,baseY,t,near&&armed,progress,spent);
    const bottom=baseY-121,drop=(bottom-y)*progress*progress;
    const sway=.045*sin(1.78*t+x*.007)*(1-progress);
    if(spent<.72){
      c.save();c.translate(x,y+drop);c.rotate(sway);
      if(spent>=0)c.globalAlpha=sat((.72-spent)/.31);
      freightSet(c,variant,u,light);c.restore();
    }
    if(spent>=0)flurry(c,variant,x,baseY,spent,light);
    if(age<.43){
      const foot=y-7-459*progress*progress,ceiling=variant==='silk'?y-101:-353;
      if(foot>ceiling){
        beam(c,x,foot,x,ceiling,8,iron);beam(c,x-1,foot,x-1,ceiling,3,'#916c50');
        beam(c,x-2,foot,x-2,ceiling,1,brass);
        pivot(c,x,foot-15,9);beam(c,x-6,foot-5,x+6,foot-5,2,brass);
      }
    }
    hitch(c,x,y,t,age,near,light,baseY-y);
    if(age<0&&near&&armed){
      // Only the moving downward glint indicates a viable environmental hit.
      const phase=(t*1.44)%1;
      c.save();c.translate(x,y+139+18*phase);c.globalAlpha=sin(phase*PI);
      for(const d of [-1,1]){
        beam(c,d*10,0,0,7,5.6,iron);beam(c,d*10,0,0,7,2.65,gleam);
      }
      c.restore();
    }
  }
  // A loop of reflected shop windows and rain, masked to the eight panes.
  // Its displacement follows the vehicle along the viaduct in either direction.
  function travellers(){
    // Keep the painted faces in the source windows. Pick out the eight
    // separate profiles in lamplight and break up the uniform dark coats.
    return plate('tram-travellers',1264,100,c=>{
      c.translate(-465,-75);
      const line=(color,w,d)=>{c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(d))};
      const fill=(color,d)=>{c.fillStyle=color;c.fill(new Path2D(d))};
      const coats=['#224058','#783234','#173234','#593551','#284053','#773925','#034c54','#37384c'];
      [524,707,859,1021,1183,1338,1485,1652].forEach((x,i)=>{
        c.save();c.translate(x,107);c.globalAlpha=.79;
        const long=i===1||i===3||i===6;
        fill(coats[i],'M-24 63L-15 48L-10 45L-9 38L3 41L19 48L25 64Z');
        fill('#131124ad','M-23 63L-14 48L-13 55L-5 46L2 56L-5 54L3 64Z M9 47L14 63L20 63Z');
        fill('#ba633f','M8 17L13 15L15 21L19 24L14 25L13 31L9 32L4 27L4 22Z');
        line('#ffbc66',1.8,'M9 15L14 17L14 20L19 23L15 24M13 27L12 31L8 32M11 45L18 48L22 54');
        line('#301828',2.3,'M7 20L13 19M11 27L14 27');
        if(long){
          fill('#270f24','M-16 14Q-8 -4 10 9L15 16L8 18L3 14L5 22L-6 31L-11 22L-22 26Z');
          line('#d8783d',1.5,'M-14 11L-7 6L3 6L12 11M-9 19L-6 12M-5 13L1 9L8 12M-18 23L-14 19');
          fill(i===6?'#a32a27':'#d48742','M-13 38L2 42L11 41L18 47L6 49L0 56L-2 46L-9 43Z');
          line('#ffcd77',1.5,'M-11 38L-4 42L9 44M-11 47L1 60');
        }else{
          fill(i===4?'#152c46':'#4a2828','M-12 4L0 1L13 4L13 13L-11 15Z');
          line('#e59042',2.2,'M-13 10L7 9L13 11M-9 4L-1 2L11 4');
          line('#cc9253',1.7,'M-10 43L-1 52L1 63M-18 52L-9 49M6 46L11 55L15 52');
          if(i===2||i===7)line('#ffdba2',1.5,'M-4 19L7 20L10 25L14 23L14 19L7 20');
          if(i===4)line('#ffdc92',3,'M-5 8L0 13L5 7M10 14L22 12');
        }
        c.restore();
      });
    },1);
  }
  function tramSheen(){
    return plate('tram-sheen',1152,40,c=>{
      for(const dx of [0,576]){
        c.save();c.translate(dx,0);c.transform(1,0,-.47,1,0,0);
        for(let i=0;i<8;i++){
          const x=40+71*i+9*sin(i*5.6);
          const g=c.createLinearGradient(x-24,0,x+24,0);
          const hue=i%3?'#94dfff':'#ffce80';
          g.addColorStop(0,hue+'00');g.addColorStop(.66,hue+'ab');g.addColorStop(1,hue+'00');
          c.fillStyle=g;c.fillRect(x-24,0,48,40);
          c.fillStyle=hue;c.fillRect(x-4,0,2,40);
          for(let j=0;j<4;j++)c.fillRect(x-19,8*j+4,12+3*sin(i+j),1.2);
        }
        c.restore();
        c.fillStyle='#d6f4ffb6';
        for(let i=0;i<92;i++)c.fillRect(dx+288+283*sin(91*i),19+18*cos(i*74.6),1,1+2*sin(i*.88));
      }
    },1.5);
  }
  function tram(c,a,cam,t,light){
    const {x,y,w}=a,h=w*.192;
    rails(c,a,cam-266,cam+1546,y+h);
    // The viaduct spans the full crossing, even when the moving tram and
    // its headlamp are around the bend. Do not paint its offscreen panes.
    const spill=238*w/790;
    if(x+w+spill<cam-152||x-spill>cam+1432)return;
    c.save();c.translate(x,y);c.scale(w/790,(h+2)/154);
    // A two-ended tram reverses its lamps, not its body or passengers.
    c.drawImage(transit,165,8,1863,367,0,0,790,154);
    c.drawImage(travellers(),300*790/1863,67*154/367,1264*790/1863,100*154/367);
    c.save();c.translate(790,0);c.scale(-1,1);
    c.drawImage(transit,1952,163,76,102,758,65,32,43);c.restore();
    const speed=sat(Math.abs(a.vx||0)/610);
    if(light){
      const offset=((t*16+x*.68-cam*.22)%576+576)%576;
      const glass=tramSheen();
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.15+.165*speed;
      for(const pane of [131,202,271,340,408,475,541,608]){
        c.drawImage(glass,(pane-115+offset)*1.5,0,81,57,pane,31,54,38);
      }
      c.restore();
    }
    if(a.dir<0){c.translate(790,0);c.scale(-1,1)}
    glow(c,11,87,27,'#ff491377',.46+.47*speed);
    c.save();c.globalAlpha=speed*.8;disk(c,11,87,7,'#c43120');c.restore();
    glow(c,779,87,56,'#ffab477f',.77+.23*speed);
    if(light){
      const end=888+116*speed,beam=c.createLinearGradient(779,87,end,87);
      beam.addColorStop(0,'#fff1b37b');beam.addColorStop(1,'#fcc06600');
      c.fillStyle=beam;c.beginPath();c.moveTo(779,83);c.lineTo(end,62);
      c.lineTo(end,124);c.lineTo(779,94);c.fill();
    }
    c.restore();
  }
  // Six old ticket presses. The exposed token is drawn by the usual pickup
  // layer. The empty stamped socket stays behind on revisits.
  function pressPlate(empty){
    return plate('ticket-press-'+empty,96,112,c=>{
      const rim=empty?'#799497':brass;
      c.translate(48,48);
      c.fillStyle=iron;c.fillRect(-23,21,46,43);
      for(const d of [-1,1]){
        beam(c,d*20,14,d*20,60,3,rim);
        beam(c,d*14,26,d*14,54,2,'#556a76');
        beam(c,d*6,43,d*6,51,2,'#926546');
      }
      for(const [r,tone] of [[39,iron],[36,rim],[34,'#503425'],[31,iron],[25,rim],[23,'#142031']])disk(c,0,0,r,tone);
      c.save();
      for(let k=0;k<12;k++){
        if(k%3===0)pivot(c,0,-31,3.6);
        else beam(c,0,-32,0,-29,1.2,rim);
        c.rotate(PI/6);
      }
      c.restore();
      if(empty){
        beam(c,-9,0,-3,6,2,teal);
        beam(c,-3,6,10,-7,2,teal);
      }
      beam(c,-29,56,29,56,4,rim);
      beam(c,-34,61,34,61,6,iron);
    });
  }
  const cargoPad=196;
  function draw(c,s,cam,t,light){
    if(staged!==s.index)stageMachinery(s);
    if(s.cargo)for(const a of s.cargo){
      // A closed load's widest part is its 160px warning mark. Only loose
      // freight needs the full margin for flying fragments and cloth.
      const pad=(a.openAt==null?cargoPad:510)+Math.max(0,640/(s.p?.frameScale||1)-640);
      if(a.x>cam-pad&&a.x<cam+1280+pad)cargo(c,a,s,light);
    }
    if(s.rails)for(const r of s.rails)if(r.x2>cam-335&&r.x<cam+1615)trolley(c,s,r,s.time,light);
    for(const a of s.rides||[]){
      if(a.startX+a.travel+a.w<cam-320||a.startX>cam+1610)continue;
      if(a.kind==='skiff'||a.kind==='sling')harbor(c,a,s.time,light);
      if(a.kind==='sign'||a.kind==='crane')suspended(c,a,t,light);
      if(a.kind==='awning'||a.kind==='balcony')gallery(c,a,s.p,t,light);
      if(a.kind==='glass')vitrage(c,a,s.p,s.time,light);
      if(a.kind==='winch'){
        // The lift's lights and lines move with its cabin. Its old
        // arrival and departure points don't need a winch pass.
        const pad=Math.max(24,640/(s.p.frameScale||1)-616);
        if(a.x+a.w>=cam-pad&&a.x<=cam+1280+pad)winch(c,a,s.time,light);
      }
      if(a.kind==='bridge')serviceBridge(c,a,s,light);
      if(a.kind==='tram')tram(c,a,cam,t,light);
      if(a===s.rides[s.level.niche]&&!a.goneUntil){
        const token=s.level.pickups[s.level.nicheToken];
        c.drawImage(pressPlate(token.taken),token.x-48,a.y-112,96,112);
        if(light&&!token.taken)glow(c,token.x,a.y-64,52+5*sin(t*3),'#ffb33045');
      }
    }
    const link=s.level.link;
    if(link&&s.cleared){
      const cx=link.start+820;
      if(cx>cam-320&&cx<cam+1600)alleyCat(c,cx,link.floor,t,s.index);
    }
  }
  // A black street cat keeps each covered passage: three poses, mirrored and
  // re-eyed so no two of the six passages share one. Drawn with direct path
  // calls only (no per-frame objects).
  function alleyCat(c,x,y,t,i){
    const pose=i%3,S=Math.sin,C=Math.cos,PI2=Math.PI*2;
    let px=x,face=i%2?-1:1;
    if(pose===2){const ph=t*.2+i;px=x+150*S(ph);face=C(ph)>=0?1:-1}
    const blink=((t*.21+i*.37)%1)>.955?.12:1,ear=((t*.13+i*.61)%1)>.93?1.6:0,sway=S(t*1.25+i*2.1);
    c.save();c.translate(px,y);c.scale(face*1.8,1.8);c.lineJoin='round';c.lineCap='round';
    for(let pass=0;pass<2;pass++){
      const col=pass?'#03070d':'#9ccbdc8c',w=pass?0:1.5;
      c.fillStyle=col;c.strokeStyle=col;
      if(pose===0){
        c.lineWidth=2.6+w;c.beginPath();c.moveTo(-6,-1.6);c.quadraticCurveTo(-13,-1.5,-14-sway*2.2,-7+sway);c.stroke();
        c.lineWidth=w||.01;
        c.beginPath();c.moveTo(-7,0);c.bezierCurveTo(-9,-7,-5,-13,0,-14);c.bezierCurveTo(5,-13,8,-7,7,0);c.closePath();c.fill();if(!pass)c.stroke();
        c.beginPath();c.arc(1.5,-17.5,5,0,PI2);c.fill();if(!pass)c.stroke();
        c.beginPath();c.moveTo(-3,-19.6);c.lineTo(-2.6-ear,-25.6);c.lineTo(.6,-21.8);c.closePath();c.moveTo(6,-19.6);c.lineTo(5.8,-25.6);c.lineTo(2.6,-21.8);c.closePath();c.fill();if(!pass)c.stroke();
      }else if(pose===1){
        const br=1+.06*S(t*1.5+i);
        c.lineWidth=w||.01;
        c.beginPath();c.ellipse(0,-5.2*br,11.5,5.4*br,0,0,PI2);c.fill();if(!pass)c.stroke();
        c.beginPath();c.arc(8.4,-6.2,4.6,0,PI2);c.fill();if(!pass)c.stroke();
        c.beginPath();c.moveTo(4.9,-9);c.lineTo(5.2-ear*.6,-14.6);c.lineTo(8.6,-10.6);c.closePath();c.moveTo(9,-10.6);c.lineTo(11.8,-14.2);c.lineTo(12.6,-8.6);c.closePath();c.fill();if(!pass)c.stroke();
        c.lineWidth=2.5+w;c.beginPath();c.moveTo(-10.5,-3);c.quadraticCurveTo(-4,2.2,5.5+sway*.6,-.9);c.stroke();
      }else{
        const step=S(px*.16)*3.2;
        c.lineWidth=2.1+w;c.beginPath();
        c.moveTo(7,-9);c.lineTo(7+step,0);c.moveTo(5,-9);c.lineTo(5-step,0);c.moveTo(-6,-9);c.lineTo(-6-step,0);c.moveTo(-8,-9);c.lineTo(-8+step,0);c.stroke();
        c.lineWidth=2.5+w;c.beginPath();c.moveTo(-10,-12);c.quadraticCurveTo(-15,-19,-12.5+sway*1.6,-27);c.stroke();
        c.lineWidth=w||.01;
        c.beginPath();c.ellipse(0,-11.5,11.5,4.7,0,0,PI2);c.fill();if(!pass)c.stroke();
        c.beginPath();c.arc(12,-15,4.3,0,PI2);c.fill();if(!pass)c.stroke();
        c.beginPath();c.moveTo(8.6,-17.6);c.lineTo(8.8-ear*.6,-22.6);c.lineTo(11.6,-19);c.closePath();c.moveTo(12.4,-19);c.lineTo(14.4,-22.4);c.lineTo(15.4,-17.6);c.closePath();c.fill();if(!pass)c.stroke();
      }
    }
    c.fillStyle=i%2?'#a6ea7c':'#ffb94d';
    if(pose===0){c.beginPath();c.ellipse(-.4,-17.8,1.05,1.35*blink,0,0,PI2);c.ellipse(3.6,-17.8,1.05,1.35*blink,0,0,PI2);c.fill()}
    else if(pose===2){c.beginPath();c.ellipse(13.6,-15.4,.95,1.2*blink,0,0,PI2);c.fill()}
    else{
      // Sleeping: a lit line where the tail wraps the paws, and one eye that half-opens now and then.
      c.strokeStyle='#9ccbdc70';c.lineWidth=.8;c.beginPath();c.moveTo(-9.5,-3.4);c.quadraticCurveTo(-3,1,5,-1.6);c.moveTo(4.4,-4.4);c.quadraticCurveTo(5.6,-8.6,9,-10.6);c.stroke();
      if(blink<1){c.beginPath();c.ellipse(10,-6.4,1,.55,0,0,PI2);c.fill()}
    }
    c.restore();
  }
  function lantern(c,x,y,lit,t){
    const pulse=1+sin(t*3.1+x)*.055,color=lit?'#50f5ff':'#ffa52f';
    glow(c,x,y-165,79*pulse,color+'64');
    c.drawImage(hardware,lit?330:54,3,226,996,x-24,y-213,48,214);
    // Gilded support around the lamp, anchored at the two existing collars.
    c.drawImage(plate('lantern-wings',88,100,g=>{
      g.translate(44,50);
      const brass=enamel(g,40,'#f8c47d','#ac6536','#573130');
      for(let i=0;i<2;i++){
        g.scale(-1,1);
        const shape=new Path2D('M2 -33Q18 -15 39 -19Q34 -10 23 -8Q33 14 7 34L5 28Q22 12 17 -9Q8 -12 2 -22Z');
        g.fillStyle='#142435';g.fill(shape);g.strokeStyle=brass;g.lineWidth=1.6;g.stroke(shape);
        g.strokeStyle='#d28d4d';g.lineWidth=1;g.stroke(new Path2D('M9 -23Q20 -14 31 -16M21 -5Q25 9 14 22'));
      }
    },3),x-44,y-215,88,100);
    glow(c,x,y-165,37*pulse,color+'5a');
    c.save();c.translate(x,y-1);c.scale(1,.14);
    glow(c,0,0,52,color+'65');c.restore();
    for(let i=0;i<(lit?6:3);i++){
      const u=(t*.4+i*.618)%1;
      c.fillStyle=color;c.globalAlpha=sin(u*PI)*.79;
      c.fillRect(x+sin(i*9+u*4)*24,y-136-u*87,2.2,2.2);
    }
    c.globalAlpha=1;
  }
  function signal(c,x,y,open,t,age=1){
    const color=open?'#72faff':'#ff4b2c',h=221;
    // The painted chevrons share a sprite with the signal. Fold the
    // sign to the hinge while the street is locked, then swing it out.
    const u=open?min(1,max(0,age/.38)):0,span=sin(.5*PI*u*u*(3-2*u));
    const hinge=x-12+168*84/378;
    if(u===1)c.drawImage(hardware,1152,7,378,990,x-12,y-h,84,h);
    else {
      c.drawImage(hardware,1152,7,168,990,x-12,y-h,hinge-x+12,h);
      if(span>.02)c.drawImage(hardware,1320,7,210,990,hinge-.25,y-h,46.67*span+.25,h);
      c.fillStyle='#9c6a3e';c.fillRect(hinge-.7,y-179,1.4,21);
      c.fillStyle='#edca7f';c.fillRect(hinge-.4,y-178,.8,2);
    }
    const yy=y-h+(open?55:35),xx=x+3;
    glow(c,xx,yy,43+3*sin(t*4),color+'7e');
    c.fillStyle=color;c.beginPath();c.arc(xx,yy,6,0,2*PI);c.fill();
    c.fillStyle='#fffdeb';c.beginPath();c.arc(xx-1.5,yy-2,2.1,0,2*PI);c.fill();
    if(open){
      for(let i=0;i<2;i++){
        const dx=x+35+i*14,alpha=.53+.44*cos(t*4-i*1.9);
        c.globalAlpha=alpha*max(0,(span-.88)/.12);
        beam(c,dx,y-178,dx+9,y-168,3.1,color);
        beam(c,dx,y-158,dx+9,y-168,3.1,color);
      }
      c.globalAlpha=1;
    }
  }
  function pulley(c,x,y,live,t,pulling){
    // A heavy fixed bearing and the handle at the end of the cable.
    c.save();
    beam(c,x,-350,x,y-73,6,'#050f23');
    beam(c,x-1,-350,x-1,y-73,1.6,'#a99786');
    beam(c,x-4,y-82,x+4,y-82,4,'#b9814e');
    c.globalAlpha=live||pulling?1:.82;
    c.drawImage(keeper,54,192,432,756,x-30,y-89,60,105);
    // Wrapped grip keeps the open triangular silhouette on both states.
    beam(c,x-11,y+7,x+11,y+7,5,'#711f2c');
    beam(c,x-10,y+5.7,x+10,y+5.7,1.2,'#e58a58');
    for(let i=-9;i<11;i+=6)beam(c,x+i-1,y+5,x+i+1,y+9,1.3,'#e5b470');
    if(live||pulling){
      glow(c,x,y-51,65,'#ff8e2b91',.8+.15*cos(6*t));
      beam(c,x-15,y+8,x+15,y+8,2.5,'#fff9bb');
    }
    c.restore();
  }
  function lock(c,b,cam,age){
    const {x,y}=b;
    if(x<cam-280||x>cam+1540||age>.54)return;
    c.save();
    const lift=age?Math.max(0,age-.07)/.47:0;
    c.beginPath();c.rect(x-62,y-263,124,268);c.clip();
    c.translate(x+5,y+lift*lift*249);
    c.drawImage(keeper,1084,2,391,1008,-39,-231,78,233);
    glow(c,0,-120,48,age?'#3be7efb7':'#fb462b61');
    if(age){
      c.globalAlpha=max(0,1-3*age);
      beam(c,-37,-119,40,-119,1.8,'#fffece');
    }
    c.restore();
  }
  const hull=new Path2D('M-19 -4L-10 6L11 5L19 -5L0 0Z');
  const fold=new Path2D('M-10 -2L1 -14L9 -2L0 1Z');
  function paperBoat(c,x,y,angle,k){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(k,k);
    c.fillStyle='#ffc280';c.strokeStyle='#623529';c.lineWidth=1.7;
    c.stroke(fold);c.stroke(hull);c.fill(fold);c.fillStyle='#fff5cc';c.fill(hull);
    beam(c,1,-11,1,-2,.9,'#db8145');beam(c,-9,3,10,2,1.5,'#d35134');
    c.restore();
  }
  function manifest(c,m,t,cam,light){
    if(!m||m.x<cam-610||m.x>cam+1520)return;
    const {x,y}=m;
    const age=t-m.unsealed;
    const awake=m.near&&!m.open;
    c.save();
    c.translate(x,y-61);
    c.rotate(.052*sin(t*2.14)+(m.open?.22*sin(9*age)*Math.exp(-age*2):0));
    beam(c,0,-360,0,6,3.2,'#051123');beam(c,1,-360,1,6,1,'#978966');
    if(awake||light)glow(c,0,61,awake?95:68,m.open?'#66eaff6a':'#ffac325d',.85+.15*cos(8*t));
    // The two paper tickets detach once. The paid lantern no longer offers a target.
    if(m.open){
      c.globalAlpha=.61;
      c.drawImage(keeper,581,85,380,620,-29,0,58,94);
      c.globalAlpha=1;glow(c,0,55,37,'#49ffffb1');
      beam(c,-7,55,-2,61,4,'#163041');beam(c,-2,61,9,47,4,'#163041');
      beam(c,-7,55,-2,61,2.4,'#deffff');beam(c,-2,61,9,47,2.4,'#deffff');
    }else{
      c.drawImage(keeper,581,85,380,873,-29,0,58,133);
      if(awake){
        const r=36+3*cos(t*5);
        for(const side of [-1,1]){
          beam(c,side*r,51,side*(r-8),59,5,'#1c1223');beam(c,side*(r-8),59,side*r,67,5,'#1c1223');
          beam(c,side*r,51,side*(r-8),59,2.3,'#ffda81');beam(c,side*(r-8),59,side*r,67,2.3,'#ffda81');
        }
      }
    }
    c.restore();
    if(m.open&&age<1.6){
      c.save();c.globalAlpha=min(1,(1.6-age)*2.6);
      for(let j=0;j<3;j++){
        const q=age*1.9+j*2;
        paperBoat(c,x+age*(92+j*72)+29*age*sin(q),y+40+38*sin(q)*age+45*age-93*age*age,.18*sin(q*2),min(1,.26+age*3));
      }
      c.restore();
    }
  }
  // The same little lacquered dart on the string, in the air and at the contact point.
  const dart=new Path2D('M0 0 L-14 -5.1 -11 -1.75 -16 -1.75 -16 1.75 -11 1.75 -14 5.1Z');
  const vanes=new Path2D('M-48 0 Q-52 -6.3 -65 -5.2 L-61 -1.5 -65 5.2 Q-52 6.3 -48 0Z');
  function arrow(c,x,y,angle,length=69){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(length/69,length/69);
    c.lineJoin='round';c.lineCap='butt';
    const ink='#08101f';
    c.strokeStyle=ink;c.lineWidth=2.3;c.stroke(vanes);c.fillStyle='#eb3f36';c.fill(vanes);
    for(let n=0;n<3;n++){
      const dx=-62+n*3.4;
      beam(c,dx,-4.6+.74*n,dx+3,-.2,1,n?'#731828':'#ffcf8c');
      beam(c,dx,4.6-.74*n,dx+3,.2,1,n?'#731828':'#ffcf8c');
    }
    beam(c,-69,0,-9,0,4.3,ink);beam(c,-69,0,-9,0,2.35,'#ae693d');
    beam(c,-67,-.52,-16,-.52,1,'#ffe4a9');
    for(const a of [-68,-49,-46,-19,-16]){
      c.fillStyle='#ffcf77';c.fillRect(a,-1.7,1.6,3.4);
    }
    c.lineWidth=2;c.strokeStyle=ink;c.stroke(dart);c.fillStyle='#59aec3';c.fill(dart);
    c.fillStyle='#e7ffff';c.beginPath();c.moveTo(-14,-5);c.lineTo(.65,0);c.lineTo(-11,.3);c.fill();
    beam(c,-10,1,-.5,.2,1,'#a5fcff');c.restore();
  }
  // Stage only the current street's machinery. In particular the large
  // rail plates are never needed on the ferry or on the first tram ride.
  let staged=-1;
  // After resuming a save, the first sling can already be in the opening
  // frame. The city adds these three small plates to its cancellable queue.
  const cargoArtist=v=>v==='silk'?silkRoll:v==='glass'?flask:cask;
  function openingCargo(index){
    const parts=[];
    for(const a of window.RainLevels?.[index]?.cargo||[]){
      if(a.x>=1280+cargoPad)continue;
      const paint=cargoArtist(a.variant);
      for(let j=0;j<3;j++)parts.push(()=>paint(j));
    }
    return parts;
  }
// The join between districts moves under a bank of maritime mist. The
  // same lights and cables stay attached to both coordinate systems.
  function straitMist(east){
    return plate('mist-'+east,2320,960,g=>{
      const hue=east?'#ed779157':'#eeb1765c';
      g.fillStyle=enamel(g,960,'#051021','#142b48','#284263','#152638','#061325');
      g.fillRect(0,0,2320,960);
      for(let j=0;j<34;j++){
        g.save();g.translate(j*77,390+100*sin(j*43));
        g.scale(1,.24);glow(g,0,0,310,'#578fcc36');g.restore()
      }
      const sea=606;
      for(let j=0;j<3;j++){
        const shore=x=>sea-(29-j*9)*(1.8+sin(x*.005+j*2)+.5*cos(x*.011))*max(0,1-Math.exp(-((x-1160)**2)/116000));
        for(let x=0;x<2320;x+=7){
          const y=shore(x)-3*cos(x*8.21);
          g.fillStyle=['#243d59','#1d3049','#122337'][j];g.fillRect(x,y,8,sea-y+1);
          for(let k=y+4;k<sea;k+=7)if(sin(x*52+k*5)>.52){
            g.fillStyle=cos(x*k)>0?'#ffc77899':'#c5d6ed8b';g.fillRect(x,k,3,1.8)
          }
        }
      }
      g.fillStyle=enamel(g,720,'#284671','#102238','#2c4864');g.fillRect(0,sea,2320,354);
      for(let j=0;j<93;j++){
        const x=25*j,y=sea-Math.abs(4*sin(j*8));
        const color=j%3===0?'#ffe6b4':'#90d7ff';
        glow(g,x,y,17,j%3===0?'#ffa44364':'#6092eb35');
        g.fillStyle=color;g.fillRect(x,y,3,1.4);
        for(let i=0;i<40;i++){
          const u=i/40,z=y+5+u*u*250;
          g.fillStyle=j%3===0?'#e6ab6159':'#9ed7ff32';
          g.fillRect(x+12*cos(i*53+j)-6,z,4+u*17,1+u);
        }
      }
      for(let i=0;i<5;i++)glow(g,530*i,sea,214,hue,.56);
      for(let i=0;i<6200;i++){
        let x=1160+1160*cos(52.1*i),y=480+480*sin(i*2.58);
        beam(g,x,y,x-2,y+10,.53,'#bfdfff29')
      }
      g.globalCompositeOperation='destination-in';
      const a=g.createLinearGradient(0,0,2320,0);
      for(const [u,v] of [[0,'transparent'],[.19,'#fff'],[.81,'#fff'],[1,'transparent']])a.addColorStop(u,v);
      g.fillStyle=a;g.fillRect(0,0,2320,960);
    },1)
  }
  // Anglers on the outer walk in storm capes. The rods dip out over
  // the water; the silhouettes sit behind the railing, never on the path.
  function angler(amber){
    return plate('angler-'+amber,212,218,g=>{
      const coat=amber?'#96562c':'#205467',trim=amber?'#ffbd69':'#6bc5c9';
      function paint(path,color,edge=iron,w=1.6){
        const p=new Path2D(path);if(color){g.fillStyle=color;g.fill(p)}
        g.strokeStyle=edge;g.lineWidth=w;g.stroke(p)
      }
      paint('M27 148L64 144L70 206L53 206L46 170L39 205H22Z','#111827');
      paint('M28 114Q18 123 19 153L10 171Q24 178 65 168L62 137L69 129L55 110Z',coat);
      paint('M22 154L31 128L37 135L33 149L38 167L30 154L21 168 M60 132L51 145L56 169L63 159Z','#152239ad','#0d1b28',1);
      paint('M29 114Q29 93 45 91Q58 90 58 103L63 105L56 108L55 118L48 122L26 121Z',coat);
      paint('M42 100L57 101L65 106L49 106L53 115L32 121L46 109Z','#101827');
      paint('M51 107L58 106L59 111L61 112L57 114L56 119L52 118Z','#945138','#171822',1);
      paint('M24 122L33 116L36 110 M34 99L41 94L52 95 M17 162L24 149 M44 102L61 104 M53 107L57 107L58 110',null,trim,1.25);
      paint('M49 130L58 141L79 123L85 128L64 153L48 148Z',coat);
      paint('M39 130L53 147L73 134L77 143L56 160L45 158L33 140Z',coat);
      paint('M40 135L51 148L64 141 M57 140L79 123',null,trim,1.35);
      beam(g,61,157,122,75,4,iron);
      beam(g,69,148,113,88,1.4,'#a26b3c');
      paint('M120 76 Q150 29 198 13',null,iron,2.1);
      paint('M120 74 Q165 15 198 12',null,'#dfbea0',.75);
      beam(g,198,13,203,203,.63,'#cfefff96');
      pivot(g,82,143,5);
      for(const x of [75,83]){disk(g,x,x===75?137:126,4,iron);disk(g,x,x===75?136:125,2,'#ad7247')}
      for(let i=0;i<15;i++)disk(g,29+9*cos(i*19),127+sin(4.1*i)*21,.51,'#aad5d586');
    },1.5)
  }

  function spanRail(east){
    return plate('span-rail-'+east,384,110,g=>{
      for(let k=0;k<16;k++){
        const x=k*24;
        beam(g,x,31,x,100,6,iron);
        beam(g,x-1,31,x-1,100,1.3,east?'#a64853':'#38798a');
        if(!east){
          g.strokeStyle='#2a5461';g.lineWidth=3;g.beginPath();g.arc(x+12,57,11,PI,2*PI);g.stroke();
          disk(g,x+12,40,2,brass)
        }
      }
      for(const y of [30,92,100]){
        beam(g,0,y,384,y,10,iron);
        beam(g,0,y-2,384,y-2,3,east?'#7f3040':'#3d7881');
        beam(g,0,y-4,384,y-4,1,east?'#ff8595':'#e9c283');
        for(let i=0;i<20;i++)beam(g,i*21,y-4,i*21+5,y-4,.86,'#d5e7ff9e')
      }
      for(const x of [48,240]){
        g.fillStyle=iron;g.fillRect(x-8,18,16,92);
        g.fillStyle=east?'#9d4545':'#436675';g.fillRect(x-7,17,4,88);
        pivot(g,x,37,4);
        for(const y of [18,86])beam(g,x-10,y,x+10,y,5,'#97684a');
        if(east){beam(g,x-5,16,x+5,16,4,'#ff8c91');glow(g,x,15,23,'#ff182882')}
        else disk(g,x,13,5,'#95805e')
      }
    },1.5)
  }
  function straitTower(){
    return plate('strait-pylon',180,700,g=>{
      const paint=g.createLinearGradient(32,0,148,0);
      ['#210e21','#c42337','#781128','#f83a42','#2a1427','#6d1730','#240d24'].forEach((v,i)=>paint.addColorStop(i/6,v));
      g.fillStyle=paint;g.fillRect(32,0,116,700);
      for(const x of [37,63,99,145]){
        beam(g,x,0,x,700,4,'#270f20');
        beam(g,x+3,0,x+3,700,1.5,'#ff7561');
        for(let y=4;y<700;y+=13)disk(g,x+6,y,1.1,'#ffb998a6')
      }
      for(let y=0;y<700;y+=140){
        beam(g,30,y,150,y,9,iron);beam(g,30,y+5,150,y+5,2,'#ec6677');
        glow(g,69,y,83,'#ff203686')
      }
      for(const x of [33,98])beam(g,x,0,x,700,3,'#ff7371');
    },1.25)
  }
  function bridgeLamp(east){
    return plate('span-lamp-'+east,220,382,g=>{
      const col=east?'#a64c58':'#387387';
      g.translate(110,0);
      beam(g,0,84,0,382,12,iron);beam(g,-3,84,-3,382,3,col);
      beam(g,-5,88,-5,382,1,'#fcbe7e');
      for(const y of [83,124,130,260,304,354]){
        beam(g,-9,y,9,y,8,iron);beam(g,-8,y-2,8,y-2,2,brass)
      }
      for(const d of [-1,1]){
        g.save();g.scale(d,1);
        beam(g,0,123,48,85,6,iron);beam(g,0,120,48,82,1,brass);
        beam(g,0,84,56,84,9,iron);beam(g,0,80,56,80,1,col);
        glow(g,53,70,57,east?'#ceecff9d':'#ffb24dba');
        if(east)beam(g,30,79,69,79,5,'#d9fbff');
        else{
          disk(g,53,65,15,'#b1692c');disk(g,53,65,14,'#ffb448');disk(g,51,63,10,'#fff8c9');
          beam(g,41,52,65,52,4,iron);beam(g,49,50,56,50,6,iron)
        }
        g.restore()
      }
      if(!east){
        beam(g,0,71,0,46,6,iron);disk(g,0,46,6,brass);
        pivot(g,0,84,8)
      }
    },1.5)
  }
  function crossing(c,left,t,floor,route){
    const east=route===3;
    c.save();c.translate(left,floor);
    if(left+1840<1280&&left+4160>0)c.drawImage(straitMist(east),1840,-710,2320,960);
    if(east){
      // Two towers, two anchorages, and a parabolic centre span.
      const y=x=>-180-420*((x-3000)/1920)**2;
      for(let i=0;i<2;i++){
        c.save();if(i){c.translate(6000,0);c.scale(-1,1)}
        for(let x=312;x<3000;x+=96){
          const xx=min(x+96,3000),a=x<1080?-66-(x-312)*534/768:y(x),b=xx<1080?-66-(xx-312)*534/768:y(xx);
          const sx=left+(i?6000-x:x);
          if(sx< -118||sx>1398)continue;
          beam(c,x,a,x,-74,5,iron);beam(c,x+1,a,x+1,-74,1.8,'#ea5d6a');
          beam(c,x,a,xx,b,15,iron);beam(c,x,a,xx,b,9,'#ad2542');beam(c,x,a-3,xx,b-3,2,'#ff7464');
          disk(c,x,a,4,'#ffe3c8');glow(c,x,a,20,'#ff585a95')
        }
        c.drawImage(straitTower(),990,-700,180,700);
        c.restore()
      }
    }else{
      for(const x of [440,1350,1431,2160,3865,3970,4780,5481]){
        if(left+x>1280||left+x< -215)continue;
        c.drawImage(angler(x%3===0),x,-225,212,218);
      }
      // Tram contact wire and support brackets flank the Golden Horn.
      beam(c,120,-291,5880,-291,2,'#09142b');beam(c,120,-289,5880,-289,1,'#72809f');
      for(let i=0;i<8;i++){
        const x=120+i*720;
        if(left+x>1280||left+x+720<0)continue;
        c.beginPath();c.moveTo(x,-339);c.quadraticCurveTo(x+360,-252,x+720,-339);c.lineWidth=2;c.strokeStyle=iron;c.stroke();
        for(let j=0;j<8;j++){const u=j/8;beam(c,x+90*j,-339+174*u*(1-u),x+90*j,-291,1.3,iron)}
      }
    }
    for(let x=120;x<=5880;x+=720){
      if(left+x< -120||left+x>1400)continue;
      c.drawImage(bridgeLamp(east),x-110,-382,220,382)
    }
    for(let x=120;x<5880;x+=384)if(left+x> -390&&left+x<1280)c.drawImage(spanRail(east),x,-110,384,110);
    c.restore()
  }

  function stageMachinery(s){
    const index=staged=s.index;
    const parts=[hitchLoop,hitchStamp,carriageWheel,()=>wetMark('amber'),()=>wetMark('ice')];
    if(index===0||index===3)parts.push(()=>spanRail(index===3),()=>bridgeLamp(index===3),()=>straitMist(index===3));
    if(index===3)parts.push(straitTower);
    if(index===0)parts.push(()=>angler(false),()=>angler(true));
    const rides=new Set((s.rides||[]).map(r=>r.kind));
    if(rides.has('tram'))parts.unshift(tramSheen,travellers,viaduct,pierCap);
    if(rides.has('bridge'))parts.push(serviceLeaf,abutment);
    if(s.level?.niche!=null)parts.push(()=>pressPlate(false),()=>pressPlate(true));
    for(const v of new Set((s.cargo||[]).map(a=>a.variant))){
      const factory=cargoArtist(v);
      for(let i=0;i<3;i++)parts.push(()=>factory(i));
    }
    if(s.rails?.length){
      parts.push(shuttleBody);
      for(const r of s.rails){
        const span=Math.hypot(r.x2-r.x,r.y2-r.y);
        parts.push(()=>railSkin(span));
      }
    }
    let next=0;
    function wait(){
      if(window.requestIdleCallback)window.requestIdleCallback(paint,{timeout:350});
      else setTimeout(paint,46);
    }
    function paint(deadline){
      if(staged!==index)return;
      const start=performance.now();
      do{parts[next++]()}
      while(next<parts.length&&deadline&&deadline.timeRemaining()>3&&performance.now()-start<1);
      if(next<parts.length)wait();
    }
    wait();
  }
  window.RainPassage={ready,crossing,draw,lantern,signal,arrow,lock,pulley,manifest,openingCargo};
})();
