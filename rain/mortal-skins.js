/* The Last Mortal • costuming. The body, boot, sleeve, armoured glove, gear
   and weapons are independent parts. Stage coordinates point to the left.
   The first district's sabatons and sleeve fittings still fit the same pins. */
(()=>{
  'use strict';
  const {PI,sin,cos,atan2,hypot,sqrt,abs,min,max}=Math;
  const mix=(a,b,q)=>a+(b-a)*q;
  const ease=u=>{u=max(0,min(1,u));return u*u*(3-2*u)};
  const root=document.currentScript.src,source={},TAU=2*PI;
  let loaded=false;
  const ready=Promise.all(['foe-limbs','mortal-guilds','mortal-regents','mortal-implements','mortal-foundry'].map(async key=>{
    const file=key+'.webp',embedded=window.RainTextures?.[file];
    // An HTML decode can leave the first visible costume waiting on a
    // synchronous WebP upload. Decode the painted atlas once, off the
    // drawing path. Inline art stays local and uses no network request.
    if(key!=='foe-limbs'&&window.createImageBitmap){
      try{
        if(embedded?.startsWith('data:image/webp;base64,')&&Uint8Array.fromBase64){
          const bytes=Uint8Array.fromBase64(embedded.slice(23));
          source[key]=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));return;
        }
        if(!embedded&&/^https?:/.test(root)&&window.fetch){
          const response=await fetch(new URL('art/'+file,root));
          if(response.ok){source[key]=await createImageBitmap(await response.blob());return}
        }
      }catch{} // Browser decoder interrupted or unavailable. Use the original file.
    }
    const im=source[key]=new Image();
    im.src=embedded||(root?new URL('art/'+file,root).href:'rain/art/'+file);
    await im.decode();
  })).then(()=>{loaded=true});
  // Pixel rectangles plus the shoulder socket and neck in the source frame.
  const clothes={
    '2b':[151,7,269,491,213,224,169],
    '3a':[618,5,302,490,661,225,151],
    '4a':[1121,3,291,495,1172,222,144],
    '5b':[139,517,297,502,199,732,660],
    '7a':[616,508,328,509,685,735,660],
    '7b':[1127,516,293,502,1176,735,646],
    2:[134,1,306,505,209,265,175],4:[630,5,292,503,699,265,180],
    5:[1089,4,357,504,1210,265,162],7:[117,515,328,508,171,760,675],
    '7bare':[629,543,293,480,675,760,676],
    '1a':[1066,514,403,508,1144,760,688]
  };
  const limbs=[[99,16,252,414],[560,14,259,419],[963,15,264,412],[1434,14,224,416],
     [80,458,285,417],[508,454,318,422],[939,460,316,416],[1414,455,273,419]];
  const tools=[[77,4,371,464],[574,3,374,495],[1004,38,500,385],
     [144,498,233,523],[416,616,576,298],[1043,515,486,436]];
  const line=(c,x,y,u,v,r,col)=>{c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=r;c.stroke()};
  function disc(c,x,y,r,col){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  }
  function pin(c,x,y,r,light='#e7b370'){
    disc(c,x,y,r,'#090e1a');disc(c,x,y,r*.8,'#926443');disc(c,x,y,r*.63,'#13182e');
    disc(c,x-.12*r,y-.12*r,r*.3,light);
  }
  const castings=[[59,39,333,434],[511,148,511,300],[1094,55,411,382],
    [13,570,489,370],[522,622,498,302],[1057,533,472,403]];
  function foundry(c,i,x,y,w,h,a=0){
    c.save();c.translate(x,y);c.rotate(a);
    c.drawImage(source['mortal-foundry'],...castings[i],-w*.5,-h*.5,w,h);c.restore();
  }
  function tool(c,i,x,y,w,h,a=0){
    c.save();c.translate(x,y);c.rotate(a);
    c.drawImage(source['mortal-implements'],...tools[i],-w*.5,-h*.5,w,h);c.restore();
  }
  function bone(c,i,x,y,u,v,w,lead=.16,tail=.08){
    const len=hypot(u-x,v-y)||.001;
    c.save();c.translate(x,y);c.rotate(atan2(x-u,v-y));c.scale(-1,1);
    c.drawImage(source['foe-limbs'],...limbs[i],-.5*w,-lead*len,w,(1+lead+tail)*len);
    c.restore();
  }
  function arm(c,x,y,u,v,d,th=1,bulk=0,bend=1){
    const dx=u-x,dy=v-y,len=max(.1,hypot(dx,dy));
    const h=min(len*.9,sqrt(max(3,d*d-len*len*.25)))*bend;
    const ex=x+.47*dx+h*dy/len,ey=y+.47*dy-h*dx/len;
    line(c,x,y,ex,ey,6*th,'#0b1021');line(c,ex,ey,u,v,5.4*th,'#0b1021');
    bone(c,2+bulk,x,y,ex,ey,13*th,.24,.17);
    pin(c,ex,ey,4.1*th);
    bone(c,3+bulk,ex,ey,u,v,10.6*th,.16,.17);
  }
  function legs(c,x,y,z,w,a,o,heavy=0){
    const rig=RainMortalArt.motion(c);
    const stride=.166*z*(o.sprint?1+.4*o.sprint:1),loading=rig.walk;
    for(const k of [1,-1]){
      const q=RainMortalArt.foot(c,k,stride),hip=x+k*w*.21,hy=y+k*z*.007*rig.weight;
      let fx=k*(w*(1-.82*loading))+(k<0?-5:a*-1.3)*a+q.x;
      let fy=q.y-z*(.048+.081*(o.air||0)*(k>0?1:.43));
      let bend=1,roll=q.roll*.85;
      if(o.step){
        // A slash is a single advancing step. The back boot holds the
        // starting mark until the front has a new patch of dry ground.
        const p=o.step,u=k<0?ease(p.u/.59):ease((p.u-.49)/.51);
        const rise=sin(PI*u)*p.strength;
        fx+=(p.at-p.span*u)*z/o.height;
        fy-=rise*(k<0?9:7);
        roll+=rise*(k<0?.25-.56*u:-.32);
      }
      if(o.fall){
        // The boot under the impulse buckles first. Its partner holds the
        // last step, then skids out with a single heel tap after contact.
        const f=o.fall,d=o.dir,near=k===d;
        const s=ease((f.u-(near?.19:.37))/(near?.72:.69));
        const lift=near?f.hang:sin(PI*s);
        const toe=(near?f.bounce:f.trail)*(heavy?3:5);
        fx=mix(fx,x-d*(near?24:39),s)-d*lift*(near?4:6);
        fy=mix(fy,near?-5.5:-7.5,s)-toe-lift*(near?5:f.thrown?19:9);
        if(f.thrown||f.lift)fy-=f.snap*(near?5:10);
        bend=mix(1,d,s);
        roll+=d*((near?.37:1.02)*s-.39*lift+.06*toe);
      }
      const dx=fx-hip,dy=fy-hy,r=max(1,hypot(dx,dy));
      const h=sqrt(max(.7,(.221*z)**2-r*r*.25))*.85*bend;
      const X=hip+dx*.5-h*dy/r,Y=hy+dy*.5+h*dx/r;
      const sz=z/100;
      if(k>0)c.globalAlpha*=.92;
      line(c,hip,hy,X,Y,11*sz,'#101326');
      bone(c,heavy,hip,hy,X,Y,(heavy?19:14)*sz,.26,.2);
      pin(c,X,Y,5*sz);
      // Greave is jointed at the knee. Use the ankle for pitch so the sole
      // does not rotate into the pavement on the weight-bearing half step.
      const tilt=atan2(fx-X,fy-Y);
      const i=1+heavy,b=limbs[i],width=(heavy?19:16)*sz;
      c.save();c.translate(fx,fy);c.rotate(roll);
      const bootHeight=.067*z,ratio=.755;
      const atlas=source['foe-limbs'];
      c.save();c.rotate(-tilt-roll);c.scale(-1,1);
      const len=hypot(X-fx,Y-fy);
      c.drawImage(atlas,b[0],b[1],b[2],b[3]*(ratio+.06),-width*.35,-len-5*sz,width,len+6*sz);
      c.restore();c.scale(-1,1);
      c.drawImage(atlas,b[0],b[1]+b[3]*ratio,b[2],b[3]*(1-ratio),-width*.35,-bootHeight*.49,width,bootHeight*1.2);
      c.restore();
      if(k>0)c.globalAlpha/=.92;
    }
  }
  function coat(c,id,x,y,height,rot,nod=0,scaleX=1,loose=false){
    const [u,v,w,h,sx,sy,neck]=clothes[id],im=source[['2','4','5','7','7bare','1a'].includes(id)?'mortal-regents':'mortal-guilds'];
    const z=height/h;
    c.save();c.translate(x,y);c.rotate(rot);c.scale(-z*scaleX,z);c.translate(-sx,-sy);
    const limit=loose?.199:.11,nr=min(limit,max(-limit,nod));
    c.drawImage(im,u,neck,w,v+h-neck,u,neck,w,v+h-neck);
    c.translate(u+w*.54,neck);c.rotate(nr);c.translate(-u-w*.54,-neck);
    c.drawImage(im,u,v,w,neck-v+5,u,v,w,neck-v+5);
    c.restore();
  }
  const index={'2b':99,'3a':96,'4a':101,'5b':100,'7a':101,'7b':102,'1a':104};
  // Impact frames are relative to the shoulder, wrist and boot sockets of
  // the same paintings as the walk. The free hand catches the fall while
  // the tool pulls out of the other grip and turns about its own centre.
  function looseTool(c,o,x,y,angle,endX,endY,endAngle,loft,delay=.093,late=.07,flat=1){
    const f=o.fall;
    if(!f)return;
    const q=window.RainFall.loose(f.t,delay,max(.21,f.touch+late-delay),loft);
    c.save();
    c.translate(mix(x,endX,q.x),mix(y,endY,q.y)-q.lift);
    c.scale(1,mix(1,flat,ease((q.u-.62)/.38)));
    c.rotate((endAngle-angle)*q.u+o.dir*(q.hop*.19-.53*sin(q.u*PI)));
    c.translate(-x,-y);
  }

  // The steel loop stays with the punch. Three loose stubs flip face up
  // in succession, then settle in the gutter beside it.
  function stubs(c,o,t,x,y,sway){
    const f=o.fall,d=o.dir;
    let X=x+10,Y=y-2,a=-.5+.1*sway;
    for(let j=0;j<3;j++){
      X+=6*cos(a)-2*sin(a);Y+=6*sin(a)+2*cos(a);a+=.14+.14*sin(t*4.5+j);
      c.save();
      if(f){
        const q=window.RainFall.loose(f.t,.096+.027*j,.48+.04*j,14+7*j);
        c.translate(mix(X,d*(38+j*11)-5,q.x),mix(Y,-6,q.y)-q.lift);
        c.rotate(mix(a,d*TAU*(j===1?2:1),q.u)+d*q.hop*.6);
        c.globalAlpha*=1-ease((f.t-.7-j*.045)/.26);
      }else{c.translate(X,Y);c.rotate(a)}
      c.fillStyle='#231b1c';c.fillRect(0,0,10,7);c.fillStyle='#f5dfac';c.fillRect(.65,.65,9,5.7);
      c.fillStyle='#864130';c.fillRect(2,2,6,.8);c.fillRect(2,3.6,3,.8);
      c.restore();
    }
  }
  // The edge, its wake and the final loose prop use identical coordinates.
  // Lag rolls the wrist after the elbow has stopped. The incomplete blade
  // grows out of its ferrule a section at a time as the print fills in.
  function bladeGrip(print,t,a,lag,half){
    if(print){
      const s=max(0,(a-.25)/.75);
      return {x:-22-10.4*s-.94*sin(PI*lag),y:-46+1.2*sin(t*2.4)-11*a-8*sin(PI*a),
        angle:1.34-1.38*s+.03*sin(t*3)-.52*lag,len:15+32*half};
    }
    return {x:-11-16*a-3*lag,y:-51+1.2*sin(t*3.5)-15*sin(PI*a)-7*a-6*lag,
      angle:.72+.06*sin(3.5*t)-1.02*a-.49*lag,len:49};
  }
  function blade(c,d,print,t){
    const tint=print?'#56e9ff':'#c491fb',dark=print?'#225c7a':'#542e67';
    const shirt=print?'#7db6bf':'#daa76c',n=d-7;
    c.beginPath();c.moveTo(-5,-3.3);
    c.quadraticCurveTo(-7-n*.61,-2.1,-d+min(n*.38,7),-3.1);
    c.lineTo(-d,0);c.lineTo(-d+min(n*.32,5),2.1);
    c.quadraticCurveTo(-7-n*.61,4.2,-5,3);c.closePath();
    c.lineWidth=2.25;c.strokeStyle='#090f21';c.stroke();
    c.fillStyle=dark;c.fill();
    c.beginPath();c.moveTo(-6,-.64);c.quadraticCurveTo(-7-n*.72,.44,-d,0);
    c.lineTo(-d+min(n*.32,5),1.92);c.quadraticCurveTo(-7-n*.64,4.02,-6,2.9);
    c.fillStyle=print?'#8dd9e8':'#b3a5d4';c.fill();
    c.beginPath();c.moveTo(-6,2.36);c.quadraticCurveTo(-7-n*.76,3.44,-d+.15,.12);
    c.lineWidth=1.09;c.strokeStyle='#fffced';c.stroke();
    line(c,-7,-1.91,-d+min(6,n*.44),-2,.82,tint);
    if(print){
      for(let j=11;j<d-3;j+=5.4){
        line(c,-j,-2,-j-2,1.42,.67,'#193149');
        if(cos(j*.94-t*9)>.33)line(c,-j+1,-2,-j-1,1.04,.96,tint);
      }
    }else{
      line(c,-9,-1.1,-14,.35,.86,shirt);
      line(c,-12,-1.1,-17,.35,.86,shirt);
    }
    line(c,-5,0,12,0,5.6,'#0b0f20');line(c,-5,0,12,0,3.5,dark);
    for(let j=-2;j<12;j+=2.4)line(c,j,-1.9,j-1.7,1.8,.86,shirt);
    line(c,-5.6,-7.7,-5.6,7.4,4.3,'#0b0f20');
    line(c,-5.6,-7.7,-5.6,7.4,2.5,shirt);line(c,-6.2,-7.4,-6.2,3,.83,'#ffedc4');
    pin(c,-5.6,0,3.94,tint);pin(c,11.55,0,2.65);
  }
  // Two forged jaws driven by one knuckle. The heel stays in the fist,
  // the punch descends into its slot and the spring reopens on recovery.
  function punch(c,x,y,t,a,lag,o){
    const b=.23*(1-a)+.08*sin(PI*a)-.047*lag+.018*sin(3.5*t);
    const loose=o.fall?ease((o.fall.t-.08)/.32):0;
    const open=mix(.022+.204*(1-a)+.23*(o.brace||0)+.126*sin(PI*a),.04,loose);
    if(o.fall)looseTool(c,o,x,y,b,-o.dir*42,-6.9,o.dir>0?-TAU:PI,21,.086,.112);
    c.save();c.translate(x,y);c.rotate(b);c.translate(-7,0);
    line(c,0,0,15,1,7,'#100f1d');line(c,2,0,15,1,4.2,'#8a4b2a');
    for(let j=6;j<15;j+=2.3)line(c,j,-1,j+1,2,.86,'#ecbd6f');
    for(const sign of [1,-1]){
      c.save();c.rotate(sign*open);c.scale(1,sign);
      c.beginPath();c.moveTo(2,.3);c.lineTo(-3,-3.97);c.lineTo(-19,-3.6);
      c.lineTo(-24,-5.1);c.lineTo(-27,-1.4);c.lineTo(-24,-.1);
      c.lineTo(-19,-1);c.lineTo(-10,-.67);c.lineTo(-4,1.7);c.closePath();
      c.lineWidth=1.67;c.strokeStyle='#160e19';c.stroke();
      c.fillStyle=sign>0?'#af6633':'#6b432e';c.fill();
      line(c,-3,-3.5,-20,-3.1,1.03,sign>0?'#ffe59e':'#d79559');
      line(c,-20,-3.1,-24,-4.36,1.36,'#ffda91');
      line(c,-22,-.32,-25,-.55,1.61,sign>0?'#fff3d2':'#f8b46b');
      line(c,-7,-1.7,-15,-1.9,.99,'#301929');
      if(sign>0)line(c,-21,-2,-21,.17,2.3,'#fbe8cd');
      c.restore();
    }
    pin(c,0,0,5.2,'#fce197');
    line(c,-1.3,-1,1.3,1,1,'#ffcb73');
    c.restore();if(o.fall)c.restore();
  }
  function patrol(c,id,t,a,lag,o,ghost=false){
    const z=index[id],rig=RainMortalArt.motion(c),pulse=sin(t*2.7),sway=sin(t*3.5);
    const stock=id==='3a',arrow=id==='2b',ticket=id==='4a',lamp=id==='7a',ram=id==='1a',echo=id==='5b',print=id==='7b';
    const bulky=ram||stock,bulk=bulky?4:0,width=ram?1.3:stock?1.14:1;
    const jolt=o.wince||0,fold=o.fold||0;
    const drive=(ticket||echo||print)?sin(PI*a):0;
    const lean=(arrow?-.16:stock?-.07:echo?-.16:-.1)*a+rig.weight*.022-.036*rig.walk-.06*(o.brace||0)+.105*jolt;
    const bounce=.7*pulse+rig.lift*1.7+3*(o.land||0)+4*a+3*(o.brace||0)+4.5*fold+2*drive;
    const f=o.fall,d=o.dir;
    let x=-a*(ram?5:7)+1.7*rig.weight-2.2*rig.walk+4*jolt+2*drive,y=-.46*z+bounce;
    let bow=0,nod=.055*sin(t*2.1)-.061*a-.035*rig.weight+.107*jolt-.044*drive;
    if(f){
      const shock=f.shock*(ram?.65:1),roll=f.roll,sink=ram?.6:lamp?.44:.31;
      const depth=ram?(d>0?24:29):stock?(d>0?17.5:21):d>0?14.5:18;
      const rock=(ram?.18:.26)*shock+(f.bow?.087:.043)*f.snap;
      const slump=(ram?.19:lamp?.14:.06)*f.hang;
      const kneel=ram||lamp?f.buckle*(1-roll):0;
      x+=d*(shock*3.6+roll*(ram?11:14)+f.bounce*1.8+f.hang*3.2);
      y=mix(y,-depth,sink*f.buckle+(1-sink)*f.drop);
      y+=kneel*9-f.bounce*(ram?2.8:4.5)-((f.lift||f.thrown)?4.6*f.snap:0);
      bow=d*(rock+1.532*roll-slump-.116*f.bounce+.049*f.trail);
      nod=nod*(1-f.buckle)+d*(.131*shock-.17*f.hang+.19*(f.head-roll)+.152*f.trail);
    }
    const sx=(ram?14:9)+6*rig.turn,sy=-z*.24;
    const socket=x+sx*cos(bow)-sy*sin(bow),neck=y+sx*sin(bow)+sy*cos(bow);
    const half=(o.print??1)*(f?1-ease((f.t-.23)/.41):1);
    const scan=half*28+(f?d*33*f.roll:0);
    if(print){
      const v=3+scan;
      c.save();c.beginPath();c.rect(-74,-120,74+v,122);
      for(let i=0;i<31;i++)c.rect(v,-110+3.8*i,34,1.6+.9*sin(i*1.7+t*1.8));
      c.clip();
    }
    legs(c,x,y,z,bulky?15:11,a,o,bulk);
    const front=x-8*cos(bow)-sy*sin(bow),farY=y-8*sin(bow)+sy*cos(bow);
    let hand=front-13-rig.weight*10*a+6*rig.weight,palm=y+6-9*a;
    if(ticket||echo||print){
      hand+=20*a-12*drive;
      palm+=6*a-9*drive;
    }
    hand+=5*jolt;palm-=7*fold;
    if(f){
      hand=mix(hand,x+d*(d<0?45:26),f.buckle)-d*(f.shock*6+f.hang*5);
      palm=mix(palm,-5-f.bounce*3.5,f.roll)-f.snap*(f.bow?3:10);
    }
    if(!ram)arm(c,front,farY+1,hand,palm,17,.77*width,bulk);
    if(ram){
      const ma=.22+.49*lag+.035*sin(t*2.3);
      let X=29-5*a,Y=-40+7*a;
      if(f){
        X=mix(X,x+d*28,f.buckle);Y=mix(Y,-9,f.drop)-6*f.snap;
        looseTool(c,o,29-5*a,-52+6*a,ma,d*62,-18,d*1.56,11,.082,.024);
      }
      if(!f)arm(c,socket,neck+4,X,Y,18,1.1,4);
      tool(c,1,29-5*a,-52+6*a,35,53,ma);
      if(f)c.restore();
      if(f)arm(c,socket,neck+4,X,Y,18,1.1,4);
    }
    coat(c,id,socket,neck,z*(ram?.71:.64),lean+bow,nod,1+.06*rig.turn,!!f);
    if(print){
      c.restore();
      const v=4+scan;
      c.save();if(f)c.globalAlpha*=1-ease((f.t-.27)/.366);
      for(let i=0;i<17;i++){
        c.fillStyle=i%3?'#74e8f6':'#f9faff';
        c.fillRect(v+6*sin(i*27+t*2.5),(-88+5*i)*(f?1-.43*f.drop:1),1+5*sin(i*8+t*3)**2,1.2);
      }
      c.restore();
    }
    let hx,hy,b,length;
    if(arrow||stock){
      const rx=arrow?-8*a:-4*a,ry=arrow?-45+1.7*pulse+5*a:-39+1.4*sin(4*t)+2*a;
      const theta=-(arrow?.16:.07)*a,wx=arrow?-10-9*a:-11-8*a,wy=arrow?-7:-5;
      hx=rx+wx*cos(theta)-wy*sin(theta);hy=ry+wx*sin(theta)+wy*cos(theta);
      b=o.aim??(arrow?.6+.13*pulse-.63*a:.1*sin(4*t)-.24*a);
      if(o.bash){
        hx-=o.bash*(arrow?4:6);hy-=o.bash*10;
        b=mix(b,.78-1.09*a,o.bash);
      }
      if(f)looseTool(c,o,hx,hy,b,-d*(arrow?32:43),arrow?-9.5:-18.5,d>0?-.08:PI+.04,arrow?18:10);
      c.save();c.translate(hx,hy);c.rotate(b);
      if(arrow)tool(c,4,-10.5,1.6,43,20);else tool(c,2,-6,4.4,60,36);
      c.restore();
      if(f)c.restore();
    }else if(ticket){
      hx=-15-24*a;hy=-58+4*a-8*sin(a*PI)+sin(t*3)*1.65;
      stubs(c,o,t,x,y,sway);
      punch(c,hx,hy,t,a,lag,o);
    }else if(lamp){
      const sw=sin(t*2.1),sl=.052*sw-.205*(a-lag)+.022*lag;
      hx=-30-10*a;hy=-80+1.6*sw-16*a;
      if(f)looseTool(c,o,hx,hy,sl,-d*29,-10.5,d*PI*.5,7,.13,.055);
      line(c,hx,hy,hx-25*sin(sl),hy+25*cos(sl),2.3,'#111016');
      line(c,hx,hy,hx-25*sin(sl),hy+25*cos(sl),1,'#eead56');
      tool(c,3,hx-35*sin(sl),hy+35*cos(sl),23,49,sl);
      if(f){
        const lit=1-ease((f.since-.045)/.149);
        disc(c,hx-35*sin(sl),hy+35*cos(sl),6.8,lit>.48?'#ff912b42':'#1b1114b8');
        c.restore();
      }
    }else if(ram){
      hx=-16-10*a;hy=f?-52:y-6;
    }else{
      const q=bladeGrip(print,t,a,lag,half);
      hx=q.x;hy=q.y;b=q.angle;length=q.len;
    }
    if(print||echo){
      if(f)looseTool(c,o,hx,hy,b,-o.dir*31,-6,o.dir>0?-.04:PI+.04,17,.081,.148);
      c.save();c.translate(hx,hy);c.rotate(b);
      if(print&&f)c.globalAlpha*=1-ease((f.since-.13)/.27);
      blade(c,length,print,t);
      c.restore();
      if(f)c.restore();
    }
    let wx=hx,wy=hy;
    if(f){
      const drift=ease((f.u-.13)/.91);
      wx=mix(hx,x+d*(d>0?-4:8),drift)-d*(5*f.hang+3*f.snap);
      wy=mix(hy,-8.4,drift)-8*f.hang-4*f.trail-7*f.shock;
      // A wrist cannot draw the arm across the entire fallen figure.
      const reach=38*width,span=hypot(wx-socket,wy-neck);
      if(span>reach){wx=mix(socket,wx,reach/span);wy=mix(neck,wy,reach/span)}
    }
    arm(c,socket,neck,wx,wy,19*width,width,bulk);
    if(ram&&o.shield!==false){
      if(f)looseTool(c,o,hx-7,hy,-.1+.17*a,-d*55,-6.8,-d*PI*1.26,8,.123,.167,.24);
      tool(c,0,hx-7,hy,47,61,-.1+.17*a);
      if(f)c.restore();
    }
    if(ghost||echo){
      c.save();if(f)c.globalAlpha*=f.dim;
      c.fillStyle=ghost?'#cc99ff':'#91dbfb';
      for(let j=0;j<9;j++){
        const y=-87+j*9+2*sin(t*3+j);
        c.fillRect(14+sin(j*8)*6,y,3+9*cos(7*j+t)**2,.7);
      }
      c.restore();
    }
  }
  function draw(c,id,t,a,lag,o){
    if(!loaded||!index[id])return false;
    if(id==='5b'&&(!o.fall||o.fall.t<.36)){
      c.save();c.translate(28+sin(t*2)+(o.fall?34*o.fall.buckle:0),-2);c.scale(.96,.96);c.globalAlpha*=.28*(o.fall?.dim??1);
      patrol(c,id,t-.14,lag,lag,o,true);c.restore();
    }
    c.save();patrol(c,id,t,a,lag,o);c.restore();
    return true;
  }
  window.RainMortalSkins={ready,get loaded(){return loaded},draw,arm,coat,legs,tool,foundry,bone,pin,bladeGrip};
})();
