/* Last-seal street set pieces. All anchors live in world coordinates;
   the same jump, dash, sword, bow and parry as the road leading up to them.
   Missing a flourish costs nothing and never blocks a crossing. */
(() => {
  'use strict';
  const {sin,cos,min,max,abs,PI}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v));
  const TAU=2*PI;
  // Local offsets from the point where the last street fight ends.
  // Keep the illustrated crossings themselves and their approach clear.
  const scenes={
    0:['rod',4330,373,'DASH','boost'],
    1:['silk',4020,401,'CATCH 2','canopy'],
    2:['express',5090,347,'RACE','rail'],
    4:['rose',6440,507,'DROP','glass'],
    5:['wake',8120,419,'LEAP','sling'],
    7:['gong',2520,460,'PARRY','seal'],
    11:['dynamo',1050,505,'RUN','boost'],
    12:['kiln',1230,459,'CUT','glass']
  };
  function create(s){
    const config=scenes[s.index];
    s.finale=null;
    if(!config||!s.level.link)return;
    const last=s.arenas?.at(-1);
    if(!last)return;
    const [kind,offset,groundY,call,tone]=config,at=s.level.works?.finale;
    const x=at?at.x:last.x1-430+offset,y=at?at.y:groundY;
    s.finale={kind,x,y,call,tone,armed:!!s.cleared,last:s.p.x,start:null,won:null,
      miss:false,dash:-10,guard:-10,cut:-10,drop:-10,bits:0,charge:0,trip:0,
      pulse:null,trigger:null,hit:0,angle:0,victims:[]};
  }
  function event(s,type,d){
    const f=s.finale;
    if(!f)return;
    if(type==='arenaclear'&&!d.left){f.armed=true;return}
    if(!f.armed||f.won!==null||f.miss)return;
    if(type==='dash')f.dash=s.time;
    if(type==='parry'||type==='guard'&&!d?.kind)f.guard=s.time;
    if(type==='swing'){
      f.cut=s.time;
      if(d.plunge||!s.p.ground)f.drop=s.time;
    }
  }
  // Pause only a regular guard, on a real electrical or pressure strike.
  // No damage, hit credit, counters, currency or edits to collision geometry.
  function discharge(s,f,x,y,r,stun){
    for(let i=s.shots.length-1;i>=0;i--){
      const q=s.shots[i];
      if(!q.friendly&&q.life>0&&abs(q.x-x)<r&&abs(q.y-y)<300)s.shots.splice(i,1);
    }
    for(const e of s.enemies){
      if(e.boss||e.hp<=0||abs(e.x-x)>r||abs(e.y-y)>190||e.shiftTo!=null)continue;
      if(e.action==='stunned'&&e.duration-e.actionTime>stun)continue;
      Object.assign(e,{action:'stunned',progress:0,actionTime:0,duration:stun,
        hitAt:s.time,hitSource:'glass',hitPower:110,hitDir:e.x<x?-1:1,
        hitCombo:0,flash:.064,push:0,vx:0,backstep:0,backstepPx:0});
      f.victims.push([e.x-x,e.y-y-e.stats.height*.53]);
      f.hit++;
    }
  }
  function reward(s,f,x,y,r,seconds){
    if(f.won!==null||f.miss)return;
    f.won=s.time;
    const p=s.p;
    p.energy=min(p.maxEnergy,p.energy+24);
    p.dashCd=0;
    if(!p.ground)p.airDash=true;
    discharge(s,f,x,y,r,seconds);
    f.pulse={x,y,fromX:p.x-x,fromY:p.y-y-79};
    s.emit('finale',{x,y:y-82,kind:f.tone,face:1,street:s.index});
  }
  const silk=[[ -372,-163 ],[ -142,-249 ],[ 110,-161 ]];
  const wake=age=>520-age*404;
  const expressNose=age=>-256+age*383;
  const starts={express:0,wake:-463,silk:-637};
  function step(s,dt){
    const f=s.finale,p=s.p;
    if(!f||s.done||p.hp<=0)return;
    if(!f.armed&&!s.cleared){f.last=p.x;return}
    f.armed=true;
    const u=p.x-f.x,h=f.y-p.y,previous=f.last-f.x;
    f.last=p.x;
    if(f.kind==='dynamo'&&abs(u)<1700)f.angle=(f.angle+dt*(.33+f.charge*3.6))%TAU;
    if(f.won!==null||s.machine?.active||p.machineMounted)return;
    // A cautious player may double back after seeing a missed opportunity.
    if(f.start!==null&&u<(starts[f.kind]??-420)-160){
      f.start=null;f.miss=false;f.trigger=null;f.bits=f.charge=0;
    }
    if(u< -1450)return;
    if(f.miss||u>(f.kind==='express'?1600:1050)){
      f.miss=true;return;
    }
    const t=s.time;
    // Waiting at the start cannot waste the race or the ferry wake.
    if(f.start===null&&u>=(starts[f.kind]??-420))f.start=t;
    if(f.start===null)return;
    const age=t-f.start;
    switch(f.kind){
      case 'rod':
        // Pass through the charged fork. Either regular or aerial dash.
        if(u>=-56&&previous<64&&h>=-50&&h<290&&(p.action==='dash'||t-f.dash<.206)){
          reward(s,f,f.x+84,f.y,468,1.28);
        }
        break;
      case 'silk':
        // Brush two silk tails in one leap. A silk fan descends on the roof.
        for(let i=0;i<silk.length;i++){
          const [x,y]=silk[i];
          if(!p.ground&&abs(u-x)<68&&abs(h+79+y)<96)f.bits|=1<<i;
        }
        if((f.bits&(f.bits-1))!==0)reward(s,f,f.x+173,f.y,505,1.42);
        break;
      case 'express':
        // Outrun the headlight to the chequered post, before the far cable.
        if(u>=1358&&expressNose(age)<1358)reward(s,f,f.x+1358,f.y+118,590,1);
        else if(expressNose(age)>1410)f.miss=true;
        break;
      case 'rose':
        // A landing with momentum or an aerial cut shatters the rosette.
        if(abs(u)<124&&h>=-14&&h<180&&
           (t-f.drop<.34||p.vy>520&&h<54||p.landTime<.09&&p.landingSpeed>520)){
          reward(s,f,f.x,f.y,482,1.36);
        }
        break;
      case 'wake':{
        // Clear a whitecap while the horn carries across the wharf.
        const x=wake(age);
        if(abs(u-x)<82&&h>89&&!p.ground&&!p.hook)reward(s,f,f.x+386,f.y,498,1.4);
        else if(u>x+88)f.miss=true;
        break;
      }
      case 'gong':
        // Deflect the archers' shot or brace next to the bell.
        if(abs(u)<215&&h<213&&h>=-44&&(t-f.guard<.186||p.action==='parry'&&p.actionTime<.2)){
          reward(s,f,f.x+141,f.y,582,1.55);
        }
        break;
      case 'dynamo':
        // Sustained traction spins the flywheel. No direction or speed edits.
        if(u>=-464&&u<397&&p.ground&&p.vx>=317){
          f.charge=min(1,f.charge+clamp(u-previous,0,dt*650)/346);
        }else if(f.trigger===null)f.charge=max(0,f.charge-dt*.56);
        if(f.charge>=1&&f.trigger===null)f.trigger=t;
        if(f.trigger!==null&&u>=870)reward(s,f,f.x+1410,f.y-42,495,1.32);
        break;
      case 'kiln':{
        // Cut or shoot the hanging fuse, then follow it to the iron press.
        if(f.trigger===null){
          const sword=t-f.cut<.207&&abs(u+p.face*77)<116&&h>=-17&&h<193;
          const bow=s.shots.some(q=>q.friendly&&q.life>0&&abs(q.x-f.x)<38&&abs(q.y-f.y+113)<78);
          if(sword||bow)f.trigger=t;
        }
        if(f.trigger!==null&&t-f.trigger>=1.04)reward(s,f,f.x+824,f.y+57,565,1.62);
        break;
      }
    }
  }
  // Keep the same hand-inked edges, warm rim light and enamel as the
  // crossing machinery. Glows are small gradients, with no blur passes.
  const ink='#100e21',tar='#271f30',deep='#143047',brass='#df9652',wine='#9c3540',
    coral='#fc6555',pearl='#fff2c3',jade='#5bf7de',ocean='#177b8a',sun='#ffc468';
  function path(c,fill,edge,w,...a){
    c.beginPath();c.moveTo(a[0],a[1]);
    for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  }
  function stroke(c,color,w,...a){path(c,null,color,w,...a)}
  function oval(c,x,y,w,h,fill,edge,l=2){
    c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);
    if(fill){c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=l;c.strokeStyle=edge;c.stroke()}
  }
  function light(c,x,y,r,color,opacity){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color+'00');
    const alpha=c.globalAlpha;
    c.globalAlpha=alpha*opacity;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    c.globalAlpha=alpha;
  }
  function finish(c,y,h,top,mid,base){
    const g=c.createLinearGradient(0,y,0,y+h);
    g.addColorStop(0,top);g.addColorStop(.42,mid);g.addColorStop(1,base);return g;
  }
  function bead(c,x,y,r,col=brass){
    oval(c,x,y,r,r,col,ink,1.5);oval(c,x-1,y-1,r*.36,r*.36,pearl);
  }
  function beam(c,x,y,x2,y2,size=7,col=brass){
    stroke(c,ink,size+4,x,y,x2,y2);stroke(c,col,size,x,y,x2,y2);
    stroke(c,pearl,.72,x,y-1.5,x2,y2-1.5);
  }
  function gem(c,x,y,r,col){
    path(c,col,ink,1.6,x-r,y,x,y-r*1.4,x+r,y,x,y+r*1.4);
    path(c,pearl,null,0,x-r*.62,y,x,y-r*.95,x+r*.16,y,x,y+r*.52);
  }
  function caption(c,text,x,y,col){
    c.save();c.translate(x,y);c.font='900 14px system-ui,sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    const w=c.measureText(text).width/2+15;
    path(c,ink,col,1,-w+5,-12,w-3,-12,w,4,w-6,12,-w+4,12,-w,-4);
    c.fillStyle=col;c.fillText(text,0,0);
    stroke(c,brass,1,-w+4,-6,-w+6,6);stroke(c,brass,1,w-6,-6,w-4,6);
    c.restore();
  }
  function streak(c,x,y,t,color,count=8){
    for(let i=0;i<count;i++){
      const u=(t*1.5+i*.618)%1;
      const a=2.4*i+t*.3,r=11+u*36,X=x+cos(a)*r,Y=y+sin(a)*r;
      stroke(c,i%2?color:pearl,1.6-u,X,Y,X-5*cos(a),Y-5*sin(a));
    }
  }
  function chevrons(c,x,y,n,t,col){
    for(let i=0;i<n;i++){
      c.save();c.globalAlpha*=.54+.46*sin(t*5-i*1.1)**2;
      const q=x+19*i;
      path(c,col,ink,1.7,q,y-12,q+9,y-12,q+18,y,q+9,y+12,q,y+12,q+8,y);
      c.restore();
    }
  }
  function turbine(c,r,t,power){
    const glow=power?jade:sun;
    oval(c,0,0,r+5,r+5,tar,ink,4);
    oval(c,0,0,r,r,deep,brass,3);
    c.save();c.rotate(t);
    for(let i=0;i<8;i++){
      c.rotate(PI/4);
      path(c,finish(c,-r*.91,r*.72,i%2?brass:'#b3d6df',i%2?'#9a5e3c':'#415168',tar),ink,1.5,3,-r*.24,-r*.17,-r*.59,-r*.06,-r*.89,7,-r*.82,9,-r*.54);
      stroke(c,'#fff4d574',1.3,-r*.02,-r*.48,-r*.11,-r*.64,-r*.04,-r*.85);
      stroke(c,power?jade:brass,1.8,8,-r*.91,15,-r*.87,21,-r*.82);
      bead(c,1,-r*.68,2.7);
      oval(c,0,-r-1,2,2,pearl);
    }
    c.restore();
    oval(c,0,0,r*.41,r*.41,tar,glow,1.5);
    gem(c,0,0,r*.2,glow);
    light(c,0,0,r*.88,glow,.36);
  }
  function base(c,w,col=brass){
    oval(c,0,2,w*1.3,5,'#12142595');
    path(c,finish(c,-19,20,col,'#59434a',ink),ink,2,-w,0,-w+6,-16,w-5,-18,w,0);
    stroke(c,col,1,-w+5,-6,w-5,-6);
    bead(c,6-w,-10,3);bead(c,w-7,-10,3);
  }
  function cable(c,x,y){
    stroke(c,ink,5,x,-700,x,y);stroke(c,brass,1,x-1,-700,x-1,y);
    for(let j=1;j<=6;j++)stroke(c,tar,6,x-3,y-j*45,x+3,y-j*45+1);
  }
  function fork(c,f,t,guide){
    const active=f.won!==null;
    base(c,41);
    beam(c,-15,-17,-17,-127,13,deep);
    for(let j=0;j<5;j++)beam(c,-29,-29-j*16,-6,-32-j*16,4,j%2?brass:wine);
    const col=active?jade:sun;
    stroke(c,ink,7,0,-91,30,-71,28,-39,10,-9);
    stroke(c,ocean,2,0,-91,30,-71,28,-39,10,-9);
    beam(c,0,-15,1,-94,5,brass);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      beam(c,0,-111,41,-151,9,brass);
      path(c,finish(c,-225,80,pearl,brass,wine),ink,3,32,-141,34,-188,52,-232,48,-152);
      for(let i=0;i<3;i++)beam(c,34,-161-i*8,47,-160-i*8,2.5,tar);
      stroke(c,pearl,1.4,39,-186,48,-218);
      bead(c,41,-154,6);c.restore();
    }
    light(c,0,-177,112,jade,.32);
    const y=-184+5*sin(t*5);
    stroke(c,ocean,6,-37,-176,-20,y-4,-11,y+2,9,y-5,18,y+4,37,-177);
    stroke(c,jade,2,-37,-176,-20,y-4,-11,y+2,9,y-5,18,y+4,37,-177);
    oval(c,0,-120,21,21,deep,ink,2.6);oval(c,0,-120,18,18,null,brass,2);
    gem(c,0,-120,10,col);
    streak(c,0,-180,t,jade,6);
    chevrons(c,-97,-77,3,t,col);
    if(guide)caption(c,f.call,0,-258,sun);
  }
  function silks(c,f,t,guide,age,reduce){
    const col=[coral,jade,sun];
    for(let j=0;j<3;j++){
      const [x,y]=silk[j],caught=f.bits&(1<<j);
      if(caught)continue;
      c.save();c.translate(x,y+sin(t*3+j)*(reduce?1:6));c.rotate(-.22+cos(t*3+j)*(reduce?.02:.1));
      const tone=col[j];
      for(let i=0;i<2;i++){
        const pts=[];
        for(let k=0;k<=12;k++){
          pts.push(i*8-k*9,24+sin(k*.61+t*4+i)*k*1.3+k*(2+i*1.4));
        }
        stroke(c,ink,6,...pts);stroke(c,i===1?brass:tone,3.3,...pts);
      }
      path(c,finish(c,-47,84,tone,iShade(j),tar),ink,3,0,-44,34,-13,20,15,0,36,-27,6,-34,-12);
      path(c,tone,ink,1.2,0,-44,-34,-12,-3,-5,34,-13);
      for(let k=-1;k<=1;k+=2){
        c.save();c.scale(k,1);
        path(c,iShade(j),ink,1,0,-41,29,-14,13,-16,6,-24);
        path(c,brass,ink,1,0,-38,11,-22,6,-21);
        path(c,tone,tar,1.3,10,-4,28,-9,18,8,1,28);
        stroke(c,pearl,1.2,12,4,20,0,6,17);
        bead(c,29,-12,2.7);c.restore();
      }
      stroke(c,brass,1.7,0,-40,0,32);stroke(c,pearl,1,-28,-11,0,-6,29,-12);
      gem(c,0,-6,9,brass);light(c,0,-8,62,tone,.28);
      for(let i=-1;i<=1;i++)stroke(c,tone,2.2,i*4,31,i*7-4,42+sin(t+i)*6);
      c.restore();
    }
    if(guide){
      const tx=f.bits?(f.bits===1?-142:110):-373;
      caption(c,f.bits?'ONE MORE':f.call,tx,tx===-142?-316:-232,sun);
    }
  }
  function iShade(i){return [wine,ocean,'#b4602e'][i]}
  function signal(c,x,y,go,checker){
    c.save();c.translate(x,y);
    base(c,23);beam(c,0,-15,0,-193,6,deep);
    path(c,tar,ink,2,-15,-198,16,-198,19,-145,-16,-145);
    for(let j=0;j<2;j++){
      const col=go===!!j?j?jade:coral:'#472a36';
      oval(c,0,-184+j*25,10,10,col,ink,2);
      if(go===!!j)light(c,0,-184+j*25,34,col,.6);
    }
    if(checker){
      c.fillStyle=ink;c.fillRect(2,-141,68,36);c.fillStyle=pearl;
      for(let i=0;i<6;i++)for(let j=0;j<3;j++)if((i+j)%2)c.fillRect(4+i*11,-139+j*11,11,11);
    }
    c.restore();
  }
  function express(c,f,t,guide,age){
    const x=expressNose(age);
    signal(c,0,0,f.start!==null&&!f.miss,false);signal(c,1358,118,f.won!==null,true);
    if(guide)caption(c,f.call,0,-225,sun);
    if(f.start!==null&&age>8)return;
    c.save();c.translate(0,-249);c.globalAlpha*=.79;
    stroke(c,ink,12,-1890,0,3210,0);stroke(c,brass,2,-1890,-4,3210,-4);
    for(let j=-2;j<=4;j++){
      const z=j*476+171;
      stroke(c,ink,7,z-60,0,z,54,z+55,0);
      stroke(c,'#916947',1.3,z-60,0,z,54,z+55,0);
      stroke(c,ink,8,z,54,z,-580);
      stroke(c,brass,1,z-2,54,z-2,-580);
      bead(c,z,44,4);
    }
    c.translate(x,0);
    for(let i=0;i<4;i++){
      c.save();c.translate(-i*301,0);
      const hue=i?deep:wine;
      path(c,finish(c,-111,98,'#ba8365',hue,tar),ink,3,-293,-27,-290,-99,-258,-113,-54,-113,-13,-85,6,-40,-7,-19,-258,-19);
      path(c,deep,ink,2,-288,-97,-265,-118,-56,-118,-40,-107,-269,-105);
      path(c,ink,brass,1.7,-60,-102,-25,-85,-14,-64,-62,-64);
      path(c,jade,null,0,-49,-94,-33,-85,-24,-69,-32,-70);
      for(let j=0;j<6;j++){
        const k=-266+j*34;
        path(c,finish(c,-95,38,'#ffdb8a','#c97749','#43425a'),ink,3,k,-96,k+24,-96,k+25,-61,k,-61);
        stroke(c,tar,2,k,-81,k+24,-80);
        stroke(c,pearl,1,k+2,-95,k+21,-95);
        stroke(c,ink,1.4,k,-47,k+19,-47);
      }
      stroke(c,brass,3,-291,-38,-58,-38,-48,-47,0,-47);
      stroke(c,'#c8d4de86',1.6,-284,-101,-58,-101,-33,-91);
      stroke(c,'#101528a1',3,-255,-26,-31,-26);
      for(let k=0;k<10;k++)bead(c,-264+k*23,-30,1.9);
      oval(c,-42,-39,10,10,tar,brass,1.3);gem(c,-42,-39,4,jade);
      for(const x of [-240,-60]){
        oval(c,x,-11,10,10,deep,ink,3);bead(c,x,-11,4);
      }
      if(i)beam(c,-6,-37,12,-37,4,deep);
      if(!i){
        light(c,-5,-46,97,pearl,.66);
        oval(c,-7,-46,8,6,pearl);
        path(c,'#ffdd8d34',null,0,0,-50,197,-82,198,-13,0,-41);
        for(let j=0;j<5;j++)stroke(c,'#bffdf562',1,-283,-31-j*14,-363-j*4,-32-j*14);
      }
      c.restore();
    }
    c.restore();
  }
  function rose(c,f,t,guide){
    const on=f.won===null;
    base(c,58,coral);
    if(!on){
      for(let i=0;i<9;i++){
        const x=sin(i*7.43)*92;
        path(c,i%2?coral:jade,ink,1,x,-2,x+9,-12-i%4*2,x+22,-3);
      }
      return;
    }
    c.save();c.translate(0,-68);
    for(let j=0;j<2;j++){
      c.save();c.scale(j?-1:1,1);
      path(c,finish(c,-110,160,jade,ocean,tar),ink,2,12,-38,61,-86,74,-115,81,-49,53,6,61,40,27,35);
      path(c,finish(c,-73,121,pearl,brass,wine),ink,2,45,13,92,-25,116,-54,97,2,49,46);
      stroke(c,pearl,1.5,13,-31,69,-77,73,-100);
      stroke(c,brass,3,72,-80,57,-33,43,-18);bead(c,72,-79,4);
      stroke(c,tar,1.2,95,0,86,-6,64,24);
      c.restore();
    }
    oval(c,0,0,54,54,deep,ink,4);
    oval(c,0,0,50,50,null,sun,1.5);
    for(let j=0;j<12;j++){
      c.rotate(PI/6);
      const color=[jade,'#87b6ff',coral][j%3];
      path(c,finish(c,-49,33,color,j%2?ocean:wine,deep),ink,1.7,0,-49,10,-36,5,-21,0,-12,-8,-32);
      stroke(c,pearl,1,0,-46,5,-36,4,-31);bead(c,0,-47,2.2);
      stroke(c,color,1.4,0,-37,-1,-24,3,-29);
    }
    oval(c,0,0,16,16,tar,brass,1.6);
    gem(c,0,0,9,coral);light(c,0,0,94,coral,.33);
    c.restore();
    if(guide){
      c.save();c.translate(0,-182);c.rotate(PI/2);chevrons(c,0,0,2,t,sun);c.restore();
      caption(c,f.call,0,-213,sun);
    }
  }
  function surf(c,f,t,guide,age,reduce){
    if(age>3.1)return;
    const start=wake(age);
    c.save();c.translate(start,0);
    // A curling crest off the ferry. Lighter foam echoes the brush stroke.
    c.globalAlpha*=clamp((3.1-age)*1.5)*.82;
    const body=finish(c,-127,214,'#b5ffed','#197a8ec7','#10304b00');
    for(let j=0;j<(reduce?1:2);j++){
      c.save();c.translate(j*62,j*28);c.scale(1-j*.46,1-j*.5);
      c.beginPath();
      c.moveTo(-144,93);c.bezierCurveTo(30,27,24,-127,-71,-68);
      c.bezierCurveTo(-34,-140,38,-152,102,-94);
      c.bezierCurveTo(140,-52,170,4,315,42);
      c.lineTo(288,114);c.closePath();
      c.fillStyle=body;c.fill();
      c.lineWidth=2;c.strokeStyle=finish(c,-127,155,pearl,ocean,'#10304b00');c.stroke();
      c.beginPath();c.moveTo(-67,-73);
      c.bezierCurveTo(-18,-137,48,-159,118,-67);
      c.strokeStyle=pearl;c.lineWidth=3;c.stroke();
      const lightFoam=finish(c,-122,173,'#ecfffabd','#73e5fe88','#d3efed00');
      const deepFoam=finish(c,-122,173,'#1d4686b3','#73e5fe88','#d3efed00');
      for(let i=0;i<19;i++){
        const x=i*8-51,y=-127+(x-13)**2*.011+sin(i*1.7+t)*4;
        c.beginPath();c.moveTo(x,y);
        c.bezierCurveTo(x+78,y+26,x+13,6,x*1.25+sin(i)*54,68);
        c.lineWidth=i%2?2.8:1.3;
        c.strokeStyle=i%3?lightFoam:deepFoam;
        c.stroke();
        oval(c,x,y,4+i%3*2.4,4+i%4*1.9,i%3?'#f3fff7':'#92ddd9');
        stroke(c,pearl,1.6,x,y+6,x+3,y+16+i%3*6);
      }
      for(let i=0;i<(reduce?6:18);i++){
        const u=(i*.61+t*.9)%1;
        oval(c,116-i*11-41*u,-96-i*2-sin(u*PI)*33+cos(i*.85)*18,2+i%4,1+i%3,i%3?pearl:jade);
        stroke(c,i%2?'#bdfff7ab':'#173d68ba',1.5,-63+i*17,10+sin(i+t)*12,-36+i*17,10+sin(i+t)*12);
      }
      c.restore();
    }
    c.restore();
    if(guide&&f.start!==null)caption(c,f.call,start-45,-186,sun);
  }
  function bell(c,f,t,guide,age,reduce){
    const hit=f.won!==null;
    base(c,85);
    for(const j of [-1,1]){
      beam(c,j*65,-13,j*65,-224,10,wine);
      beam(c,j*66,-177,j*28,-214,5,brass);
      beam(c,j*28,-209,j*19,-167,3);
    }
    beam(c,-85,-211,85,-211,13,deep);
    path(c,finish(c,-260,52,brass,wine,tar),ink,3,-113,-239,-88,-230,0,-254,82,-232,113,-240,97,-215,-96,-215);
    stroke(c,brass,2.4,-105,-235,-83,-227,-4,-248,86,-227,107,-235);
    for(let i=-3;i<=3;i++)stroke(c,ink,2,i*25,-216,i*21,-223-(3-abs(i))*8);
    gem(c,0,-234,8,brass);
    for(const j of [-1,1]){
      bead(c,j*64,-211,5);gem(c,j*65,-92,7,jade);
    }
    const decay=hit?Math.exp(-2*(t-f.won)):0;
    c.save();c.translate(0,-170);
    c.rotate(reduce?0:sin(t*1.65)*.036+sin((t-f.won)*10)*.32*decay);
    path(c,finish(c,0,110,pearl,brass,'#4b2631'),ink,3,-12,0,-29,12,-39,81,-56,94,-53,104,52,104,55,93,38,80,30,13,11,0);
    path(c,deep,ink,2,-30,26,32,27,38,69,-35,69);
    for(let i=-2;i<=2;i++){
      gem(c,i*13,48,5,i%2?brass:jade);
      bead(c,i*10,16,3);
      stroke(c,tar,1.8,i*15-5,79,i*15,74,i*15+5,79);
    }
    stroke(c,brass,2,-34,34,32,34);stroke(c,brass,2,-36,60,35,60);
    stroke(c,pearl,2,-24,20,-29,66);stroke(c,sun,2,-43,90,43,90);
    oval(c,0,103,53,7,tar,brass,2);
    oval(c,0,110,8,10,sun,ink,2);
    light(c,0,50,82,hit?jade:sun,.36);
    c.restore();
    if(guide){
      caption(c,f.call,0,-274,sun);
      const r=31+29*(1-(t*1.25)%1);
      oval(c,0,-124,r,r,null,'#fff6b68c',2);
    }
  }
  function dynamo(c,f,t,guide,age,reduce){
    const q=f.charge;
    c.save();c.translate(258,0);
    base(c,68);
    beam(c,0,-15,0,-87,14);
    c.translate(0,-85);turbine(c,56,reduce?0:f.angle,q>=1);
    c.restore();
    // Low induction plates run above the track edge. Each active plate feeds
    // the next one and the last one closes the circuit to the far shore.
    for(let i=0;i<8;i++){
      const x=-409+i*104,hot=q>=(i+1)/8;
      path(c,hot?jade:tar,ink,2,x,-15,x+94,-15,x+80,-2,x-6,-2);
      stroke(c,hot?pearl:brass,1.8,x+5,-11,x+76,-11);
      if(hot)light(c,x+42,-12,49,jade,.29);
    }
    chevrons(c,-265,-58,4,t,q>=1?jade:sun);
    if(guide)caption(c,f.call,-224,-99,sun);
    const pulse=f.trigger===null?-1:clamp((t-f.trigger)*.68);
    if(pulse>=0){
      const x=258+1120*pulse,y=-88-185*sin(PI*pulse)-46*pulse;
      light(c,x,y,72,jade,.57);gem(c,x,y,12,jade);streak(c,x,y,t,jade);
    }
  }
  function fuse(c,f,t,guide){
    const u=f.trigger===null?0:clamp((t-f.trigger)/1.04);
    const x=824*u,y=-107-152*sin(u*PI)+99*u;
    if(u<1){
      const cablePts=[];
      for(let j=0;j<=16;j++){
        const p=u+(1-u)*j/16;
        cablePts.push(824*p,-107-152*sin(p*PI)+99*p);
      }
      stroke(c,ink,6,...cablePts);stroke(c,brass,2,...cablePts);
      if(u>0){
        streak(c,x,y,t,sun,12);light(c,x,y,96,coral,.65);gem(c,x,y,11,sun);
      }
    }
    c.save();c.translate(824,57);base(c,65);
    {
      cable(c,0,-219);
      const hit=-244+157*u*u*(f.won===null?1:1-clamp((t-f.won-.21)/.8));
      beam(c,0,-234,0,hit+24,15,deep);
      const shade=finish(c,hit,102,'#658ca0',deep,ink);
      path(c,shade,ink,4,-39,hit,39,hit,42,hit+38,69,hit+56,66,hit+95,-66,hit+95,-69,hit+56,-42,hit+38);
      for(let i=0;i<4;i++)beam(c,-34,hit+4+i*10,34,hit+4+i*10,3,brass);
      beam(c,-68,hit+89,68,hit+89,8,coral);
      for(let j=-2;j<=2;j++)stroke(c,brass,4,j*21-5,hit+76,j*21+4,hit+58);
      light(c,0,hit+93,112,coral,.43);
    }
    c.restore();
    if(u>0)return;
    cable(c,0,-125);
    path(c,finish(c,-146,88,brass,wine,tar),ink,3,-23,-144,27,-144,32,-77,21,-62,-24,-63,-32,-83);
    for(let j=-2;j<=2;j++){
      stroke(c,'#520f25',2.1,j*11,-130,j*12,-83);
      stroke(c,'#ffd38e85',1,j*11+2,-130,j*12+2,-83);
      bead(c,j*11,-67,2.7);
    }
    beam(c,-30,-134,30,-134,5);beam(c,-30,-79,30,-79,5);
    oval(c,0,-106,18,18,deep,brass,2);
    gem(c,0,-106,10,sun);light(c,0,-105,61,coral,.4);
    stroke(c,pearl,2,-25,-90,24,-126);
    if(guide)caption(c,f.call,0,-181,sun);
  }
  const paint={rod:fork,silk:silks,express,rose,wake:surf,gong:bell,dynamo,kiln:fuse};
  function draw(c,s,cam,t,reduce){
    const f=s.finale;
    if(!f||!f.armed||f.x<cam-2020||f.x>cam+1810)return;
    const focus=s.p.x-f.x;
    const guide=!f.miss&&f.won===null&&focus>=-820&&focus<165&&
      !s.signal?.visible&&!(s.streetWorks?.until>s.time)&&!s.machine?.active;
    c.save();c.lineJoin=c.lineCap='round';c.translate(f.x,f.y);
    const age=f.start===null?0:max(0,s.time-f.start);
    paint[f.kind](c,f,s.time,guide,age,reduce);
    c.restore();
  }
  // Follow the actual impact, even when a patrol has walked away from its
  // initial mark. Never draw an arc through a foe who wasn't affected.
  function reaction(c,f,age){
    if(age>.64)return;
    const {kind,victims,pulse}=f;
    const speed=clamp(age*3.3);
    c.save();c.globalAlpha*=clamp((.64-age)*2.4);
    if(kind==='silk'){
      for(let i=0;i<3;i++){
        const col=[coral,jade,sun][i],offset=(i-1)*21;
        c.beginPath();c.moveTo(pulse.fromX,pulse.fromY+offset);
        c.bezierCurveTo(pulse.fromX*.6,pulse.fromY-72+offset*2,-131,-36+offset,8,-115+offset);
        c.lineWidth=2.6-speed;c.strokeStyle=col;c.stroke();
      }
    }
    if(kind==='kiln'){
      for(let i=-1;i<=1;i+=2){
        const w=i*(80+age*430);
        path(c,'#fa5e323f',null,0,i*28,-12,w,-46,w*.74,-21,w*1.26,-19,i*42,-4);
        stroke(c,sun,2,i*27,-10,w*.68,-17,w,-19);
      }
    }
    if(kind==='express'){
      // The finish pennant snaps out of its socket.
      for(const dir of [-1,1]){
        const w=dir*(51+speed*39);
        stroke(c,sun,2.6,0,-161,w,-190);
        path(c,coral,ink,1.6,w,-190,w*1.67,-182,w*1.34,-161,w*1.69,-148,w,-154);
        gem(c,w*1.22,-170,6,sun);
      }
    }
    for(const [x,y] of victims){
      if(kind==='rod'||kind==='dynamo'){
        const from=kind==='rod'?f.x-pulse.x:0,py=kind==='rod'?-180:-91;
        const pts=[from,py];
        for(let j=1;j<9;j++){
          const u=j/9;
          pts.push(from+(x-from)*u+sin(j*16+age*14)*9,py+(y-py)*u+cos(j*4+age*21)*15);
        }
        pts.push(x,y);
        stroke(c,'#197589b5',7,...pts);stroke(c,jade,3,...pts);stroke(c,pearl,1.2,...pts);
      }
      if(kind==='gong'||kind==='wake'||kind==='rose'){
        for(let i=0;i<3;i++){
          const px=kind==='gong'?f.x-pulse.x:0,r=clamp(age*3.2-i*.12);
          const cx=px+(x-px)*r,cy=-87+(y+87)*r;
          if(kind==='gong')oval(c,cx,cy,14+21*r,27+34*r,null,i===1?sun:jade,1.73);
          else if(kind==='wake'){
            c.beginPath();c.moveTo(cx-107,-3);
            c.bezierCurveTo(cx-65,-5,cx-19,-103-i*24,cx+21,-53-i*16);
            c.lineWidth=3;c.strokeStyle=i===0?pearl:jade;c.stroke();
          }else{
            const col=[coral,jade,sun][i];
            stroke(c,col,2,cx-63,-5,cx-29,-98-i*25,cx+22,-22);
          }
        }
      }
      if(speed<.92)light(c,x,y,84,kind==='kiln'?coral:jade,.28);
      streak(c,x,y,age,sun,6);
    }
    c.restore();
  }
  function front(c,s,cam,t,reduce){
    const f=s.finale;
    if(!f||f.won===null)return;
    const age=s.time-f.won;
    if(age<0||age>1.13)return;
    const x=f.pulse.x,y=f.pulse.y;
    if(x<cam-520||x>cam+1750)return;
    const col=['kiln','express','rose'].includes(f.kind)?coral:f.kind==='silk'?sun:jade;
    c.save();c.translate(x,y);c.lineCap='round';c.lineJoin='round';
    c.globalAlpha*=clamp(1-age/.98);
    if(f.kind==='rod'&&age<.29){
      const a=f.x-x;
      const pts=[a,-185,a+12,-220,a+34,-262,a-11,-246,a+41,-319,a+53,-318,
        a+86,-390,a+23,-373,a+69,-462,a+52,-474,a+93,-558,a+86,-563,a+121,-635];
      stroke(c,ocean,reduce?4:13,...pts);stroke(c,jade,reduce?2:6,...pts);stroke(c,pearl,2,...pts);
      if(!reduce){
        stroke(c,jade,2,a+41,-319,a+4,-336,a-11,-379,a-36,-386,a-51,-444);
        stroke(c,jade,1.5,a+69,-462,a+104,-474,a+118,-518,a+132,-501,a+166,-581);
      }
    }
    if(!reduce){light(c,0,-84,158,col,.33);reaction(c,f,age)}
    const n=reduce?9:28;
    for(let i=0;i<n;i++){
      const u=age*(.77+(i%5)*.095);
      if(u>=1)continue;
      const angle=i*2.4,r=(.56+.44*sin(i*4)**2);
      const px=cos(angle)*(32+u*(reduce?123:288))*r,py=-63+sin(angle)*(31+u*112)*r-u*215*r+u*u*232*r;
      c.save();c.translate(px,py);c.rotate(angle+u*(reduce?1:7));
      if(f.kind==='rose'||f.kind==='kiln'){
        const hue=f.kind==='rose'?[coral,jade,sun,pearl][i%4]:i%2?col:pearl;
        path(c,hue,ink,1,-12,0,4,-6,9,0,0,3);
      }else if(f.kind==='silk'){
        path(c,[coral,sun,jade][i%3],ink,1,-6,0,0,-11,6,0,0,13);
        stroke(c,pearl,1,0,13,-4,24);
      }else{
        stroke(c,i%2?col:pearl,2,-8,0,8,0);
      }
      c.restore();
    }
    if(f.kind==='gong'){
      c.translate(f.x-x,0);
      const r=61+age*225;
      oval(c,0,-110,r,r*.46,null,col,2);
      oval(c,0,-110,r*.86,r*.36,null,pearl,1);
    }
    c.restore();
  }
  window.RainFinale={create,event,step,draw,front};
})();

