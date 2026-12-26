/* The Last Mortal • costuming. The body, boot, sleeve, armoured glove, gear
   and weapons are independent parts. Stage coordinates point to the left.
   The first district's sabatons and sleeve fittings still fit the same pins. */
(()=>{
  'use strict';
  const {PI,sin,cos,atan2,hypot,sqrt,abs,min,max}=Math;
  const root=document.currentScript.src,source={},TAU=2*PI;
  let loaded=false;
  const ready=Promise.all(['foe-limbs','mortal-guilds','mortal-regents','mortal-implements','mortal-foundry'].map(async key=>{
    const im=source[key]=new Image(),file=key+'.webp';
    im.src=window.RainTextures?.[file]||new URL('art/'+file,root).href;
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
      const fx=k*(w*(1-.82*loading))+(k<0?-5:a*-1.3)*a+q.x;
      const fy=q.y-z*(.048+.081*(o.air||0)*(k>0?1:.43));
      const dx=fx-hip,dy=fy-hy,r=max(1,hypot(dx,dy));
      const h=sqrt(max(.7,(.221*z)**2-r*r*.25))*.85;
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
      c.save();c.translate(fx,fy);c.rotate(q.roll*.85);
      const bootHeight=.067*z,ratio=.755;
      const atlas=source['foe-limbs'];
      c.save();c.rotate(-tilt-q.roll*.85);c.scale(-1,1);
      const len=hypot(X-fx,Y-fy);
      c.drawImage(atlas,b[0],b[1],b[2],b[3]*(ratio+.06),-width*.35,-len-5*sz,width,len+6*sz);
      c.restore();c.scale(-1,1);
      c.drawImage(atlas,b[0],b[1]+b[3]*ratio,b[2],b[3]*(1-ratio),-width*.35,-bootHeight*.49,width,bootHeight*1.2);
      c.restore();
      if(k>0)c.globalAlpha/=.92;
    }
  }
  function coat(c,id,x,y,height,rot,nod=0,scaleX=1){
    const [u,v,w,h,sx,sy,neck]=clothes[id],im=source[['2','4','5','7','7bare','1a'].includes(id)?'mortal-regents':'mortal-guilds'];
    const z=height/h;
    c.save();c.translate(x,y);c.rotate(rot);c.scale(-z*scaleX,z);c.translate(-sx,-sy);
    const nr=min(.11,max(-.11,nod));
    c.drawImage(im,u,neck,w,v+h-neck,u,neck,w,v+h-neck);
    c.translate(u+w*.54,neck);c.rotate(nr);c.translate(-u-w*.54,-neck);
    c.drawImage(im,u,v,w,neck-v+5,u,v,w,neck-v+5);
    c.restore();
  }
  const index={'2b':99,'3a':96,'4a':101,'5b':100,'7a':101,'7b':102,'1a':104};
  function patrol(c,id,t,a,lag,o,ghost=false){
    const z=index[id],rig=RainMortalArt.motion(c),pulse=sin(t*2.7),sway=sin(t*3.5);
    const stock=id==='3a',arrow=id==='2b',ticket=id==='4a',lamp=id==='7a',ram=id==='1a',echo=id==='5b',print=id==='7b';
    const bulky=ram||stock,bulk=bulky?4:0,width=ram?1.3:stock?1.14:1;
    const lean=(arrow?-.16:stock?-.07:echo?-.16:-.1)*a+rig.weight*.022-.036*rig.walk-.06*(o.brace||0);
    const bounce=.7*pulse+rig.lift*1.7+3*(o.land||0)+4*a+3*(o.brace||0);
    const x=-a*(ram?5:7)+1.7*rig.weight-2.2*rig.walk,y=-.46*z+bounce;
    const socket=x+(ram?14:9)+6*rig.turn,neck=y-z*.24;
    const half=o.print??1;
    if(print){
      const v=3+half*28;
      c.save();c.beginPath();c.rect(-74,-120,74+v,122);
      for(let i=0;i<31;i++)c.rect(v,-110+3.8*i,34,1.6+.9*sin(i*1.7+t*1.8));
      c.clip();
    }
    legs(c,x,y,z,bulky?15:11,a,o,bulk);
    const front=x-8;
    const hand=front-13-rig.weight*10*a-3*rig.weight;
    if(!ram)arm(c,front,neck+1,hand+9*rig.weight,y+6-9*a,17,.77*width,bulk);
    if(ram){
      const ma=.22+.49*lag+.035*sin(t*2.3);
      arm(c,x+9,neck+4,29-5*a,-40+7*a,18,1.1,4);
      tool(c,1,29-5*a,-52+6*a,35,53,ma);
    }
    coat(c,id,socket,neck,z*(ram?.71:.64),lean,.055*sin(t*2.1)-.061*a-.035*rig.weight,1+.06*rig.turn);
    if(print){
      c.restore();
      const v=4+half*28;
      for(let i=0;i<17;i++){
        c.fillStyle=i%3?'#74e8f6':'#f9faff';
        c.fillRect(v+6*sin(i*27+t*2.5),-88+5*i,1+5*sin(i*8+t*3)**2,1.2);
      }
    }
    let hx,hy,b;
    if(arrow||stock){
      const rx=arrow?-8*a:-4*a,ry=arrow?-45+1.7*pulse+5*a:-39+1.4*sin(4*t)+2*a;
      const theta=-(arrow?.16:.07)*a,wx=arrow?-10-9*a:-11-8*a,wy=arrow?-7:-5;
      hx=rx+wx*cos(theta)-wy*sin(theta);hy=ry+wx*sin(theta)+wy*cos(theta);
      b=o.aim??(arrow?.6+.13*pulse-.63*a:.1*sin(4*t)-.24*a);
      c.save();c.translate(hx,hy);c.rotate(b);
      if(arrow)tool(c,4,-10.5,1.6,43,20);else tool(c,2,-6,4.4,60,36);
      c.restore();
    }else if(ticket){
      hx=-17-24*a;hy=-60+3*a+sin(t*3)*1.65;
      c.save();c.translate(x+10,y-2);c.rotate(-.5+.1*sway);
      for(let j=0;j<3;j++){
        c.translate(6,2);c.rotate(.14+.14*sin(t*4.5+j));
        c.fillStyle='#231b1c';c.fillRect(0,0,10,7);c.fillStyle='#f5dfac';c.fillRect(.65,.65,9,5.7);
        c.fillStyle='#864130';c.fillRect(2,2,6,.8);c.fillRect(2,3.6,3,.8);
      }c.restore();
      for(let side of [-1,1]){
        const r=.25-.25*a+side*(.38-.34*a);
        line(c,hx,hy,hx-17*cos(r),hy-17*sin(r),4.5,'#131529');
        line(c,hx,hy,hx-17*cos(r),hy-17*sin(r),2.8,'#cd8348');
        line(c,hx,hy-.5,hx-17*cos(r),hy-.5-17*sin(r),.8,'#fadd85');
      }
    }else if(echo){
      const f=.065*sway-a*.16;
      const cut=.63-1.38*a,ux=-10-9*a,uy=-5-10*sin(a*PI)+3*a;
      hx=-5*a+cos(f)*ux-sin(f)*uy;hy=-45+sway*1.2+sin(f)*ux+cos(f)*uy;b=f+cut;
    }else if(lamp){
      const sw=sin(t*2.1),sl=.052*sw-.205*(a-lag)+.022*lag;
      hx=-30-10*a;hy=-80+1.6*sw-16*a;
      line(c,hx,hy,hx-25*sin(sl),hy+25*cos(sl),2.3,'#111016');
      line(c,hx,hy,hx-25*sin(sl),hy+25*cos(sl),1,'#eead56');
      tool(c,3,hx-35*sin(sl),hy+35*cos(sl),23,49,sl);
    }else if(ram){
      hx=-16-10*a;hy=y-6;
    }else{
      const sweep=max(0,(a-.25)/.75),bob=1+1.2*sin(t*2.4)+4*a;
      hx=-22-9.2*sweep-.94*sin(PI*lag);hy=-47+bob-15*a-8*sin(PI*a);
      b=1.24-1.72*sweep+.03*sin(t*3)+.23*(a-lag);
    }
    if(print||echo){
      const d=print?8+26*half:44;
      c.save();c.translate(hx,hy);c.rotate(b);
      line(c,-d,0,12,0,6,'#0a1225');
      line(c,-d,0,-6,0,3.7,'#aadcea');
      line(c,-d,1,-6,1,1.1,'#f9fcfe');
      line(c,-6,-8,-6,7,3.2,'#a97841');
      for(let j=-2;j<12;j+=2)line(c,j,-2,j-2,1.8,.7,'#ffd485');
      c.restore();
    }
    arm(c,socket,neck,hx,hy,19*width,width,bulk);
    if(ram&&o.shield!==false)tool(c,0,hx-7,hy,47,61,-.1+.17*a);
    if(ghost||echo){
      c.fillStyle=ghost?'#cc99ff':'#91dbfb';
      for(let j=0;j<9;j++){
        const y=-87+j*9+2*sin(t*3+j);
        c.fillRect(14+sin(j*8)*6,y,3+9*cos(7*j+t)**2,.7);
      }
    }
  }
  function draw(c,id,t,a,lag,o){
    if(!loaded||!index[id])return false;
    if(id==='5b'){
      c.save();c.translate(28+sin(t*2),-2);c.scale(.96,.96);c.globalAlpha*=.28;
      patrol(c,id,t-.14,lag,lag,o,true);c.restore();
    }
    c.save();patrol(c,id,t,a,lag,o);c.restore();
    return true;
  }
  window.RainMortalSkins={ready,get loaded(){return loaded},draw,arm,coat,legs,tool,foundry,bone,pin};
})();
