/* The Last Mortal • workshop mechanisms. Source rects are in the original
   1,254-pixel drawings. Every socket and actuator is in local stage units,
   measured from the ground under the body. Forward points to the left. */
(()=>{
  'use strict';
  const {sin,cos,PI,hypot,atan2,sqrt,max,min,abs}=Math,TAU=2*PI;
  const clamp=n=>min(1,max(0,n||0));
  const ease=n=>{n=clamp(n);return n*n*(3-2*n)};
  const mix=(a,b,q)=>a+(b-a)*q;
  const ink='#091423',bronze='#bc8346',gold='#ffdb83',mint='#55f5d0',blue='#70eaff',cherry='#fb306a';
  const rects={
    '1b':[[47,106,551,428],[706,81,489,460],[30,785,586,283],[711,655,404,533]],
    '2a':[[23,102,590,397],[722,101,456,425],[142,666,377,525],[647,807,569,224]],
    '4b':[[73,51,524,478],[703,64,473,483],[68,760,519,349],[858,645,167,552]],
    '5a':[[43,142,571,364],[867,43,146,526],[50,760,548,348],[845,649,217,572]],
    '6a':[[26,165,578,303],[653,131,576,394],[26,793,583,285],[762,669,359,541]],
    '6b':[[49,69,546,493],[645,127,583,360],[25,763,584,371],[673,653,542,546]],
    leg:[[204,10,292,601],[872,20,128,590],[30,748,577,382],[670,652,543,542]]
  };
  const source=Object.create(null);
  const root=typeof document==='undefined'?null:document.currentScript?.src;
  async function load(id){
    if(typeof Image==='undefined')return false;
    const im=new Image(),file='beast-'+id+'.webp';
    im.decoding='async';
    im.src=window.RainTextures?.[file]||new URL('art/'+file,root).href;
    await im.decode();
    const scale=im.width/1254;
    source[id]=rects[id].map(box=>[im,...box.map(n=>n*scale)]);
    return true;
  }
  // The earlier ink poses stay available while any individual atlas loads.
  const ready=Promise.all(Object.keys(rects).map(id=>load(id).catch(()=>false))).then(a=>a.every(Boolean));
  function sprite(c,id,n,x,y,w,h,r=0,u=.5,v=.5){
    const a=source[id][n];
    if(!r){
      c.drawImage(a[0],a[1],a[2],a[3],a[4],x-w*u,y-h*v,w,h);return;
    }
    c.save();c.translate(x,y);c.rotate(r);
    c.drawImage(a[0],a[1],a[2],a[3],a[4],-w*u,-h*v,w,h);c.restore();
  }
  function line(c,x,y,X,Y,color,w=1){
    c.strokeStyle=color;c.lineWidth=w;
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function oval(c,x,y,w,h,col,r=0){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,r,0,TAU);c.fill();
  }
  function path(c,d,color,stroke,w=1){
    const shape=new Path2D(d);
    if(color){c.fillStyle=color;c.fill(shape)}
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(shape)}
  }
  const halos=new Map();
  function lamp(c,x,y,size,col,a=1){
    if(a<.01)return;
    let mask=halos.get(col);
    if(!mask){
      mask=document.createElement('canvas');mask.width=mask.height=64;
      const g=mask.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
      r.addColorStop(0,'#ffffef');r.addColorStop(.15,col+'eb');r.addColorStop(.39,col+'70');r.addColorStop(1,col+'00');
      g.fillStyle=r;g.fillRect(0,0,64,64);halos.set(col,mask);
    }
    const prev=c.globalAlpha;c.globalAlpha*=clamp(a);
    c.drawImage(mask,x-size,y-size,size*2,size*2);c.globalAlpha=prev;
  }
  function gear(c,x,y,r,a=0){
    sprite(c,'leg',3,x,y,2*r,2*r,a);
  }
  // Two rigid links articulate in one plane. The metal ends conceal the
  // telescopic rods when the contact is beyond the resting reach.
  function bend(x,y,X,Y,a,b,side){
    const dx=X-x,dy=Y-y,len=max(.1,hypot(dx,dy));
    const reach=min(a+b-.08,max(abs(a-b)+.08,len));
    const q=(reach*reach+a*a-b*b)*.5/reach;
    const z=side*sqrt(max(0,a*a-q*q))/len;
    return {x:x+dx*q/reach+dy*z,y:y+dy*q/reach-dx*z};
  }
  function arm(c,id,n,x,y,X,Y,w,top,bottom,ax=.5,tx=ax){
    const len=max(.01,hypot(X-x,Y-y));
    const sx=(tx-ax)*w,h=sqrt(max(.1,len*len-sx*sx))/(bottom-top);
    const angle=atan2(x-X,Y-y)+atan2(sx,h*(bottom-top));
    line(c,x,y,X,Y,ink,w*.61);
    sprite(c,id,n,x,y,w,h,angle,ax,top);
  }
  const thigh=(c,x,y,X,Y,w)=>arm(c,'leg',0,x,y,X,Y,w,.176,.921,.654,.483);
  const rod=(c,x,y,X,Y,w)=>arm(c,'leg',1,x,y,X,Y,w,.092,.922,.613,.61);
  const pivot=(c,x,y,X,Y,w)=>arm(c,'5a',1,x,y,X,Y,w,.118,.87);
  const foot=(c,side,len,offset)=>window.RainMortalArt.foot(c,side,len,offset);
  function paw(c,x,y,r,width=14){
    // Local origin is the round bearing in the ankle. Soles are level in stance.
    sprite(c,'leg',2,x,y,width,width*.595,r,.867,.217);
  }
  function silk(c,x,y,tx,ty,X,Y,hue,thickness){
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(tx,ty,X,Y);
    c.strokeStyle=ink;c.lineWidth=thickness+1.5;c.stroke();
    c.strokeStyle=hue;c.lineWidth=thickness;c.stroke();
  }
  function beetle(c,t,p,lag,o,m){
    const coil=clamp(o.brace),dive=ease((p-.25)/.75);
    const f=o.fall,d=o.dir;
    let x=4-8*p,y=-55+1.6*sin(3.4*t)-5*p-5*coil;
    let pitch=.043*sin(t*2.5)-.092*p+.069*lag;
    if(f){
      x+=d*(4*f.shock+6*f.roll);
      y=mix(y,-18.9,f.drop)-f.bounce*4;
      pitch+=d*(.28*f.shock-.38*f.hang+.086*f.roll-.23*f.bounce);
    }
    const buzz=34*t+sin(3.9*t)*.45;
    // Far elytron, six legs, body and near elytron share fixed bearings.
    function wing(j){
      const a=buzz+.73*j;
      // The near wing stalls first. The far one keeps beating briefly
      // before its spar gives way and the membrane folds over the shell.
      const stall=f?ease((f.t-.022-.135*j)/.237):0;
      const angle=mix(-.42+.14*j+.39*sin(a)+.23*p,j?-.26:.48,stall)
        +(f?(.56-.87*j)*(f.hang+f.trail*.39):0);
      c.save();c.translate(x+1+9*j,y-11);
      c.rotate(angle);c.globalAlpha*=.83-.12*j;
      // Project the moving wing's chord as it turns edge-on.
      const chord=mix(.29+.65*abs(cos(a)),.83-.4*j,stall);
      sprite(c,'1b',2,0,0,50-6*j,24*chord,0,.095,.584);
      c.restore();
    }
    function legs(far){
      c.save();if(far)c.globalAlpha*=.8;
      for(let j=0;j<3;j++){
        const ax=x-15+j*13+(far?5:0),ay=y+9;
        const w=t*5+j*.92+(far?PI:0),stride=sin(w)*2.6;
        let kx=ax+7+stride+3*(j-1)*lag,ky=ay+7+1.9*cos(w)+3*coil;
        let tx=ax+3+3*stride+4*p,ty=ay+15+2*cos(w)-4*p;
        if(f){
          const q=ease((f.u-.18-.064*j)/.61),side=j===0?-1:1;
          kx=mix(kx,ax+side*(7+2*j),q);ky=mix(ky,ay-(far?6:4),q);
          tx=mix(tx,kx+side*(4+j),q);ty=mix(ty,-4-3*f.trail,q);
        }
        rod(c,ax,ay,kx,ky,4.2);rod(c,kx,ky,tx,ty,3.4);
        gear(c,kx,ky,3.2);
        paw(c,tx,ty,.67-2.2*p-.23*stride,6.2);
      }
      c.restore();
    }
    wing(1);legs(true);
    const x0=x-18,y0=y+11;
    // Slack pays out over the drum. The last link ends on the painted eye.
    let hx=-24+5*sin(t*3.3)-33*dive+3*coil-5*dive*sin(t*3.3);
    let hy=-29+1.72*cos(t*3)+7.5*dive-9*coil;
    let rake=.17*sin(t*3.3)*(1-dive)+.27*(p-lag);
    if(f){
      hx=mix(hx,-39+d*4,f.buckle)-10*d*f.snap;
      hy=mix(hy,-8.5,f.roll)-6*f.bounce;
      rake=mix(rake,1.31,f.roll)-.26*d*f.snap+.21*f.bounce;
    }
    const xx=(x0+hx)*.5+4*cos(t*2.7)*(1-dive);
    const yy=(y0+hy)*.5+6*(1-dive)+(f?6*f.drop:0);
    const count=max(4,Math.ceil(hypot(hx-x0,hy-y0)/4));
    for(let j=0;j<count;j++){
      const a=(j+.5)/count,b=1-a;
      const X=b*b*x0+2*a*b*xx+a*a*hx,Y=b*b*y0+2*a*b*yy+a*a*hy;
      const angle=atan2((yy-y0)*b+(hy-yy)*a,(xx-x0)*b+(hx-xx)*a);
      c.beginPath();c.ellipse(X,Y,3.25,j%2?.92:1.88,angle,0,TAU);
      c.lineWidth=2.35;c.strokeStyle=ink;c.stroke();c.lineWidth=1.15;
      c.strokeStyle=j%2?'#c08449':'#ffdfa3';c.stroke();
    }
    sprite(c,'1b',3,hx,hy,20,24,rake,.842,.1);
    lamp(c,hx-13,hy+11,11,'#ffb048',.83*p);
    sprite(c,'1b',0,x,y,64,41,pitch);
    legs(false);
    const nx=x-18,ny=y-1.2+sin(t*4.8)+(f?4*f.head-4*f.trail:0);
    c.save();c.translate(nx,ny);c.rotate(pitch+.14*coil-.18*p-(f?.21*f.head:0));
    for(let j=0;j<2;j++){
      const bx=-15+j*7,by=-10,tip=-27+15*j+1.7*cos(t*5+j)+3*lag;
      const end=-20-j*6+sin(t*6+j)*1.9+(f?18*f.hand-4*f.trail:0);
      silk(c,bx,by,bx+3,by-10,tip,end,bronze,1.4);
      oval(c,tip,end,2.35,2.35,ink);oval(c,tip,end,1.4,1.4,blue);
      lamp(c,tip,end,5,blue,.63*(f?.dim??1));
    }
    sprite(c,'1b',1,0,0,31,30,0,.86,.51);
    lamp(c,-18,2.3,7.2,blue,(.49+.42*coil)*(f?.dim??1));
    c.restore();
    wing(0);
    gear(c,x+1,y-11,4.2,t*6);
    gear(c,x0,y0,5,-2*t-4*p);
  }

  function spool(c,t,p,lag,o,m){
    const brace=clamp(o.brace),land=clamp(o.land),air=clamp(o.air);
    const f=o.fall,d=o.dir;
    let x=-3.7*p+1.2*m.weight,y=-42+sin(t*3.2)*1.2+4*brace+3*land-2*m.lift;
    let lean=-.39+.044*sin(t*2.63)-.135*(p-lag)+.06*brace;
    if(f){
      x+=d*(3*f.shock+7*f.roll);
      y=mix(y,-16.4,f.buckle*.45+f.drop*.55)-f.bounce*4;
      // A heavy reel turns on its journal after the chitin hits the deck.
      lean=mix(lean,1.634,ease((f.u-.34)/.82))-.43*f.snap-.21*f.trail;
    }
    const seatX=x+14,seatY=y-6;
    function legs(far){
      c.save();if(far)c.globalAlpha*=.81;
      for(const side of [-1,1]){
        const gait=foot(c,side,12,far?.5:0);
        const bx=x+(side<0?-11:19),by=y+6;
        let tx=(far?19:33)*side+gait.x+(far?3:0)+6*side*brace;
        let ty=-4.9+gait.y-air*(side>0?9:6);
        if(f){
          const q=ease((f.u-(side===d?.22:.37))/.62);
          tx=mix(tx,x+(far?33:46)*side,q);
          ty+=-(far?3:5)*f.snap*(side===d?1:.25)-3*f.bounce;
        }
        const a=bend(bx,by,tx,ty,20,23,side);
        thigh(c,bx,by,a.x,a.y,10.6);
        rod(c,a.x,a.y,tx,ty,6.5);
        gear(c,a.x,a.y,4.7,side*m.weight);
        paw(c,tx,ty,gait.roll,11);
      }
      c.restore();
    }
    legs(true);
    sprite(c,'2a',0,x+5,y+2,61,36,.025*m.weight+(f?d*(.24*f.shock-.13*f.hang+.12*f.bounce):0));
    // Individual silk windings catch the light as the spindle feeds them.
    c.save();c.translate(seatX,seatY);c.rotate(lean);
    sprite(c,'2a',2,0,0,39,53,0,.5,.873);
    c.save();c.beginPath();c.rect(-14.6,-33,29,29);c.clip();
    for(let j=0;j<8;j++){
      const f=t*1.3+lag*.25+j*.125;
      const h=-34+32*(f-Math.floor(f));
      line(c,-14,h,13,h-3,j%2?'#ffce7b55':'#ffb8a343',.61);
    }
    c.restore();
    gear(c,.4,-43,3.5,t*5);c.restore();
    const sx=seatX+12*cos(lean)+21*sin(lean);
    const sy=seatY+12*sin(lean)-21*cos(lean);
    legs(false);
    const head=-11+x,top=y-7+(f?5*f.head-3*f.trail:0);
    sprite(c,'2a',1,head,top,32,30,-.035*sin(3*t)-.115*p-(f?.23*f.roll:0),.762,.627);
    lamp(c,head-19.6,top-1,10,'#ff4526',(.52+.47*brace)*(f?.dim??1));
    // The two pinchers meet at the simulation's thread socket (-22,-40).
    const jawX=-7+(f?x-7*f.buckle:0),jawY=mix(-39+.6*sin(t*4)*(1-p),-7.4,f?.roll||0);
    rod(c,x+3,y+4,jawX,jawY,6.5);
    for(const side of [1,-1]){
      c.save();c.translate(jawX,jawY);c.scale(1,side);
      sprite(c,'2a',3,0,0,19,7.3,.17+.17*(1-p)+(f?.39*f.snap-.16*f.rest:0),.85,.49);
      c.restore();
    }
    gear(c,jawX,jawY,3.2);
    const sag=17+6*sin(3*t)-16*p;
    const hookX=f?jawX-15:-22,hookY=f?jawY-1:-40;
    const kink=mix(sx+25+lag*4,8,f?.hand||0),depth=min(11,y+16+sag);
    silk(c,sx,sy,kink,depth,hookX,hookY,'#b31440',1.96);
    silk(c,sx,sy,kink,depth-1,hookX,hookY,'#ff686c',1.05);
    gear(c,sx,sy,2.55,t*3);
    lamp(c,hookX,hookY,8,cherry,(.25+.66*max(brace,p))*(f?.dim??1));
  }

  function projector(c,t,p,lag,o,m){
    const brace=clamp(o.brace),air=clamp(o.air),land=clamp(o.land);
    const f=o.fall,d=o.dir;
    let x=4-1.7*p,y=-55+1.2*sin(t*2.84)+3*land+2*brace-1.3*m.lift;
    let tilt=.04*sin(2*t)*(1-p)-.064*(p-lag);
    if(f){
      x+=d*(4*f.shock+12*f.buckle);
      y=mix(y,-19,f.buckle*.46+f.drop*.54)-4*f.bounce;
      tilt+=d*(.18*f.shock-.29*f.hang+.12*f.drop-.14*f.bounce);
    }
    for(const j of [0,1,-1]){
      const a=foot(c,1,11.5,(j+1)/3);
      let tx=j*(27+5*brace)+a.x,ty=-4.6+a.y-7*air;
      if(f){
        const s=ease((f.u-.18-.11*j*d)/.69);
        tx=mix(tx,x+(j?j*45:-d*23),s);
        ty-=f.snap*(j===d?2:8)+3*s*f.bounce;
      }
      const rx=x+6*j,ry=y+11;
      const k=bend(rx,ry,tx,ty,23,23,j||-1);
      if(f)k.y=min(-5,k.y);
      arm(c,'4b',3,rx,ry,k.x,k.y,9.8,.115,.94,.408,.449);
      rod(c,k.x,k.y,tx,ty,5.7);
      gear(c,k.x,k.y,4.6,m.weight*.35);
      paw(c,tx,ty,a.roll,10.2);
    }
    gear(c,x,y+13,8,m.turn);
    // A fixed lens socket joins a sprung case. The drive belts connect
    // tangentially to both reels. Their rim speeds are identical.
    c.save();c.translate(x,y);c.rotate(tilt);
    const a=3.31*t+6*p,one=-14,two=17,dy=-26;
    const release=f&&f.t>.098;
    for(const xx of [one,two]){
      const broken=release&&xx*d>0;
      rod(c,0,-6,broken?xx*.61:xx,broken?-15:dy,5.4);
    }
    if(!release){
      line(c,one,dy-12.4,two,dy-15.3,ink,2);line(c,one,dy-12.4,two,dy-15.3,'#eeb885',.77);
    }else{
      const limp=ease((f.t-.096)/.31);
      const rim=d>0?one:two;
      silk(c,rim,dy-12,rim+d*24,dy-14+28*limp,d*17,dy-13+42*limp,'#eeb885',.82);
    }
    for(const j of [0,1]){
      const r=j?15.2:12.4,X=j?two:one;
      if(release&&X*d>0)continue;
      sprite(c,'4b',1,X,dy,r*2,r*2,a*15.2/r);
      oval(c,X,dy,1.4,1.4,cherry);lamp(c,X,dy,5,cherry,(.4+.38*brace)*(f?.dim??1));
    }
    sprite(c,'4b',0,0,0,50,42,0,.5,.595);
    lamp(c,.2,5.9,7,cherry,(.53+.46*brace)*(f?.dim??1));c.restore();
    if(release){
      const q=window.RainFall.loose(f.t,.098,.483,12),r=d>0?15.2:12.4;
      const X=mix(d>0?25:-15,d*62,q.x)+12*d*ease((f.t-.57)/.34);
      sprite(c,'4b',1,X,mix(-80,-r+.5,q.y)-q.lift,r*2,r*2,a*15.2/r+d*q.u*5);
    }
    // The beam goes out with the lamp. The powerless barrel then folds
    // down on the hinge rather than pointing upward through the collapse.
    if(f){
      c.save();c.translate(x-17,y+1);
      c.rotate(tilt-.48*f.hang-.13*f.head+.12*f.trail);c.translate(13,54);
    }
    sprite(c,'4b',2,-35,-55,29,22,.071*sin(2*t)*(1-p),.099,.501);
    if(f)c.globalAlpha*=1-ease((f.t-.041)/.104);
    const spread=10+8*p+4*brace;
    const g=c.createLinearGradient(-64,0,-35,0);
    g.addColorStop(0,'#ff267000');g.addColorStop(.7,'#fe3f956e');g.addColorStop(1,'#ffd3dbcc');
    path(c,'M-35 -61L-64 '+(-55-spread)+'V'+(-55+spread)+'L-35 -49Z',g);
    for(let j=-1;j<2;j++)line(c,-35,-55+j*5,-63,-55+j*spread,'#ffbcdb64',.5+p);
    lamp(c,-35,-55,11+7*p,cherry,.48+.39*brace);
    if(f)c.restore();
  }
  function crawler(c,t,p,lag,o,m){
    const on=o.glass!==false,phase=t*3.6+m.stride*.61,beat=sin(phase);
    const fall=o.fall,d=o.dir;
    let x=-3.4-5*p,y=-52+2.3*beat-2.7*(p-lag)+5*(+!on)+3*clamp(o.land);
    if(fall){
      x+=d*(6*fall.shock+7*fall.roll);
      y=mix(y,-16,fall.drop)-5*fall.bounce;
    }
    if(on){
      if(fall){
        c.save();
        c.globalAlpha*=1-ease((fall.t-.048)/.258);
        c.translate(0,31*fall.roll);c.rotate(d*fall.buckle*.14);
      }
      const g=c.createLinearGradient(-45,-104,43,-9);
      g.addColorStop(0,'#adeaff2b');g.addColorStop(.5,'#5ab9e15e');g.addColorStop(1,'#899dff13');
      path(c,'M-50 -101L54 -95L50 -8L-54 -5Z',g,'#8edaff93',1.05);
      path(c,'M-50 -71L-16 -98L-4 -98L-50 -52ZM-37 -6L51 -76L51 -63L-16 -7Z','#cff7ff29');
      path(c,'M-50 -101L52 -95M-53 -29L-53 -7L-29 -8',null,'#bcf6fc',1);
      if(fall){
        path(c,'M-53 -17L-30 -31L-39 -36L-34 -68L-28 -78L-16 -99M-28 -78L8 -66L4 -58L42 -39L50 -40M4 -58L-1 -26L17 -5',null,'#cbfbff',1.1);
        c.restore();
      }
    }
    // Opposite pads lift in pairs while the other two seal to the pane.
    // After shattering the pane the lower pair become feet on the deck.
    for(let j=0;j<4;j++){
      const sx=j%2?1:-1,sy=j<2?-1:1,up=sy<0;
      const f=phase+(sx===sy?0:PI),lift=max(0,sin(f))**2;
      const s=foot(c,sx,10,0),walk=on?0:m.walk;
      let tx=sx*(39-4*lift)+(on?0:s.x+up*4*lag);
      let ty=on?-52+sy*(35-3*lift)+4*cos(f):up?y-13+3*sin(f):-10+s.y;
      if(fall){
        const seal=ease((fall.u-(up?.16:.29)-.09*sx*d)/.64);
        tx=mix(tx,x+sx*(up?34:51),seal);
        ty=mix(ty,up?-15:-8,seal)-3*fall.trail;
      }
      const ax=x+sx*14,ay=y+sy*5;
      const mid=bend(ax,ay,tx,ty,23,23,sx*sy);
      if(fall)mid.y=min(-6,mid.y);
      pivot(c,ax,ay,mid.x,mid.y,10.3);
      pivot(c,mid.x,mid.y,tx,ty,7.9);
      gear(c,mid.x,mid.y,3.1,lift*.43);
      c.save();c.translate(tx,ty);
      if(up)c.scale(1,-1);
      c.rotate((on?sx*(lift*.34+.065):up?.7*sx:s.roll*walk)+(fall?sx*(up?.84:-.44)*fall.hand:0));
      sprite(c,'5a',2,0,0,19,11,0,.52,.155);
      lamp(c,0,8.6,4.6,blue,(.56-.27*lift)*(fall?.dim??1));
      c.restore();
    }
    c.save();c.translate(x,y);c.rotate(.053*beat+.091*p+(fall?d*(.32*fall.shock-.38*fall.hang+.13*fall.bounce):0));
    sprite(c,'5a',0,0,0,53,35);
    lamp(c,-21,4.4,11,blue,(.61+.33*p)*(fall?.dim??1));
    for(let j=0;j<3;j++)lamp(c,19-j*1.8,-1+j*3.9,3.5,blue,(.47+.26*sin(j+t*4))*(fall?.dim??1));
    // A sprung, parallel wiping head remains flush against the glass.
    const ax=-1,ay=9;
    const w=mix(-.7+.78*sin(t*3.1)*(1-p)+1.24*p,.034,fall?.roll||0);
    const fx=ax-25*cos(w),fy=ay-25*sin(w);
    pivot(c,ax,ay,fx,fy,6.6);
    sprite(c,'5a',3,fx,fy,12.2,34,.055*beat-.09*lag+(fall?1.49*fall.roll-.11*fall.trail:0),.804,.485);
    gear(c,ax,ay,4.3,w);c.restore();
    if(!on||fall)return;
    // No camera or idle offset on this warning. The strike originates at
    // the star in the pane, even while the cleaning arm is in midstroke.
    c.save();c.translate(-28,-78);
    lamp(c,0,0,9+11*p,blue,.74);
    c.save();c.globalAlpha*=.38+.62*max(p,lag);
    path(c,'M0 0L5 -4L6 -9L17 -17M0 0L-8 -5L-10 -9M0 0L-4 6L-12 7L-18 14M0 0L11 3L14 9L22 13',null,'#b4efff',.95);
    if(lag>.02){
      c.globalAlpha*=lag;
      path(c,'M6 -9L14 -10L19 -14M-12 7L-16 4L-21 4M14 9L11 13L15 21M0 0L4 10L2 13L4 19',null,'#e4faff',.9);
    }
    c.restore();c.rotate(.08*sin(t*4));
    const flash=.72+.095*sin(t*5)+.31*p;c.scale(flash,flash);
    path(c,'M0 -12L2 -2L10 0L2 2L0 11L-2 2L-10 0L-2 -2Z','#f5ffff','#459fc9',.86);
    oval(c,0,0,2.15,2.15,'#fffdee');c.restore();
  }

  function hound(c,t,p,lag,o,m){
    const air=clamp(o.air),land=clamp(o.land),brace=clamp(o.brace),run=clamp(o.sprint);
    const bite=clamp(o.bite),reach=p*air,coil=brace*(1-air);
    const r=sin(3.6*t),bob=1.12*r+m.lift*(1.7+2.1*run);
    const f=o.fall,d=o.dir;
    let x=6-3*p-1.7*air+1.6*m.weight+2.6*coil-2.5*reach;
    let y=-47+bob+7.3*brace+4*land+1.9*clamp(o.recover)+bite*1.6;
    let angle=-.17*brace+.073*m.weight-.062*(p-lag)-.122*reach+.11*bite;
    if(f){
      // The forelegs fold, the sternum meets the floor, then the haunch
      // drops. A hound cannot balance vertically on one pair of hocks.
      x+=d*(5*f.shock+9*f.roll);
      y=mix(y,-17.5,f.buckle*.44+f.drop*.56)-3.3*f.bounce;
      angle+=d*.16*f.shock-.35*f.hang+.078*f.bounce-.057*f.trail;
    }
    function legs(far){
      c.save();if(far)c.globalAlpha*=.84;
      for(const hind of [1,0]){
        // The hock travels behind the knee of the hind leg. The elbow
        // folds in the opposite direction, with each wrist free to roll.
        const phase=(far===!!hind?0:.5);
        const gait=foot(c,1,14+3.4*run,phase);
        const dx=hind?23:-20;
        const ax=x+dx+(far?-3:1),ay=y+7+dx*angle+(hind?3:1);
        const rest=hind?(far?16:39):(far?-9:-27);
        const spread=rest*(1-.16*m.walk)+(hind?5:-5)*brace;
        let tx=spread+gait.x+(hind?10:-10)*air+(hind?0:-4*p)+reach*(hind?6:far?-11:-3);
        let ty=-6.55+gait.y-air*(hind?13:6)-reach*(far===!!hind?4:0);
        let flex=0;
        if(f){
          flex=ease((f.u-(hind?.35:.086)+(far?.065:0))/.71);
          tx=mix(tx,x+(hind?(far?23:43):(far?-34:-49)),flex);
          ty=mix(ty,-5,flex)-f.snap*(hind?4:7)-f.bounce*(hind?2:4);
        }
        const wx=tx+(hind?3.7:1.2)-3*gait.roll+(hind?-14:9)*flex;
        const wy=ty-(hind?12:8)*(1-.67*flex)-.82*gait.up;
        const elbow=bend(ax,ay,wx,wy,hind?16:18,hind?19:17,hind?-1:1);
        if(f)elbow.y=min(-6,elbow.y);
        const light=hind?.4:.8;
        thigh(c,ax,ay,elbow.x,elbow.y,hind?14:12);
        rod(c,elbow.x,elbow.y,wx,wy,7.4);
        gear(c,elbow.x,elbow.y,4.4,gait.roll-.3*m.weight);
        rod(c,wx,wy,tx,ty,5.4);
        paw(c,tx,ty,gait.roll*(.9+.16*run)+(hind?.49:-.21)*air+flex*(hind?.61:-.13),14);
        lamp(c,wx,wy,3.6,mint,light*(f?.dim??1));
      }
      c.restore();
    }
    legs(true);
    // Lag reaches each successive vertebra later. The tail stays attached
    // through the entire sprint, jump, landing and recovery.
    let X=x+25,Y=y-5+(f?angle*24:0);
    for(let j=0;j<8;j++){
      const a=(j+.5)/8;
      let th=-.07-a*1.95+sin(t*4.9-a*2.31)*(.16+.22*a)+.72*air+.47*lag;
      if(f){
        const limp=ease((f.t-.078-a*.165)/.32);
        th=mix(th,.57-.24*a,limp)-.54*sin(PI*limp)+.27*f.trail;
      }
      const nx=X+6.4*cos(th),ny=f?min(-2.5,Y+6.4*sin(th)):Y+6.4*sin(th),w=9-a*5;
      line(c,X,Y,nx,ny,ink,w);
      line(c,X,Y,nx,ny,'#145045',w*.71);
      line(c,X,Y-1,nx,ny-1,mint,.87);
      gear(c,X,Y,w*.6,th);X=nx;Y=ny;
    }
    lamp(c,X,Y,6,mint,.51*(f?.dim??1));
    sprite(c,'6a',0,x,y,69,37,angle);
    legs(false);
    let hx=-20-2.8*p+.6*m.weight+4*coil-6*reach-2*bite;
    let hy=-58+1.32*r+9.1*brace+2.1*land+6.7*reach+1.7*bite;
    if(f){
      hx=mix(hx,x-27,f.buckle)+d*5*f.snap;
      hy=mix(hy,-15,ease((f.u-.15)/.748))-3*f.bounce-4.3*f.snap;
    }
    c.save();c.translate(hx,hy);
    c.rotate(-.048*r+.145*brace-.051*p-.205*reach+.135*bite+(f?.24*d*f.shock-.21*f.hang+.09*f.trail:0));
    for(let j=0;j<2;j++){
      const tilt=(j?.32:-.23)+.123*sin(t*5.84+j*3.2)+.75*lag+.33*brace+(f?.86*f.head-.3*f.trail:0);
      sprite(c,'6a',3,-12+10*j,-8-j,13.6,24,tilt,.63,.82);
    }
    const gape=.08+.052*(1+r)+.29*brace+.48*ease((p-.16)/.65)-.17*ease((lag-.7)/.3)+(f?.28*f.snap:0);
    const open=mix(gape,.037,max(f?.roll||0,bite));
    sprite(c,'6a',2,.3,4.4,39.6,15,-open,.871,.355);
    sprite(c,'6a',1,0,0,46.5,32,0,.756,.588);
    lamp(c,-10.4,-5.6,8.5,'#ffb925',(.58+.4*max(p,brace))*(f?.dim??1));
    gear(c,0,0,4.8,t*.81+p*.76);
    lamp(c,0,0,4.5,mint,.57*(f?.dim??1));c.restore();
  }

  function burrower(c,t,p,lag,o,m){
    const recoil=.9*clamp(o.recover),r=sin(t*3.1);
    const f=o.fall,d=o.dir;
    // Eight linked plates follow a travelling bend from the dirt to the
    // collar. Its final pivot is shared by the illuminated weak bearing.
    const anchorX=-17,anchorY=-66;
    let X=43,Y=-5;
    if(f){X+=d*3*f.rest;Y-=6*f.roll}
    for(let j=0;j<8;j++){
      const u=(j+1)/8,belly=sin(PI*u),th=3.3*t-u*4.9;
      const bend=lag+(p-lag)*u;
      let x=anchorX+60*(1-u)+belly*(8+4.2*sin(th)-13*bend);
      let y=anchorY+59*(1-u)-belly*(12+3.6*cos(th)-17*bend-3*recoil);
      if(f){
        // The worm uncoils tail first. A last compression travels back
        // from the dropped jaw; each plate remains pinned to its neighbour.
        const slump=ease((f.u-.05-.239*u)/.72);
        const ripple=ease((f.since+.04-(1-u)*.126)/.18);
        x=mix(x,43-86*u+3*d,slump)+11*d*f.shock*u;
        y=mix(y,-13-3*u-5*belly,slump)-sin(PI*ripple)*5;
      }
      const a=atan2(x-X,Y-y),w=28+17*u+2*cos(th);
      const dx=x-X,dy=y-Y;
      rod(c,X,Y,x,y,w*.47);
      for(const side of [-1,1]){
        const hinge=side*w*.29,reach=side*w*(.45+.056*cos(th)-(f?.14*f.buckle:0));
        c.save();c.translate(x,y);c.rotate(a);
        rod(c,hinge,0,reach,8+sin(th)*2,5.3);
        c.translate(reach,8+sin(th)*2);
        c.scale(-side,1);
        sprite(c,'6b',2,0,0,10.8,6.1,-.59+.49*cos(th),.85,.57);
        c.restore();
      }
      sprite(c,'6b',1,x-.23*dx,y-.23*dy,w,18+7*u,a);
      X=x;Y=y;
    }
    c.save();c.translate(X,Y);
    const pitch=-.18+.057*r-.32*p-.09*(p-lag)+(f?d*.25*f.shock-.3*f.hang+.15*f.head:0);
    c.rotate(pitch);
    const spread=mix(.25+.036*sin(5*t)+.33*clamp(o.brace)+.44*ease((p-.15)/.52)-.37*ease((lag-.45)/.55)+(f?.32*f.snap:0),.04,f?.head||0);
    for(const side of [-1,1]){
      c.save();c.scale(1,side);
      sprite(c,'6b',2,-4,-4,38,23,spread,.854,.566);
      c.restore();
    }
    sprite(c,'6b',0,0,0,47,39,0,.48,.816);
    lamp(c,-10.2,-7,10,mint,.79*(f?.dim??1));
    sprite(c,'6b',3,0,0,19.5,19.5,3.4*t+3*p+lag);
    lamp(c,0,0,11,'#ff992d',(.41+.32*p+.11*cos(t*4.5))*(f?.dim??1));c.restore();
  }

  const poses={'1b':beetle,'2a':spool,'4b':projector,'5a':crawler,'6a':hound,'6b':burrower};
  function draw(c,id,t,pose=0,lag=pose,opts={}){
    const paint=poses[id];
    if(!paint||!source[id]||!source.leg)return false;
    c.save();
    try{
      c.lineCap=c.lineJoin='round';
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
      paint(c,t,clamp(pose),clamp(lag),opts,window.RainMortalArt.motion(c));
    }finally{c.restore()}
    return true;
  }
  window.RainMortalBeasts={draw,ready};
})();
