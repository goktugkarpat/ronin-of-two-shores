/* The Last Mortal. All parallax comes from the camera. Moving details use
   the same local coordinates as their building, even on the highest route. */
(()=>{
  'use strict';
  const {abs,cos,sin,PI,floor,max,min,tanh}=Math;
  const still=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const root=typeof document!=='undefined'?document.currentScript?.src:'';
  const sat=u=>max(0,min(1,u));
  const ease=u=>{u=sat(u);return u*u*(3-2*u)};
  const fract=n=>n-floor(n);
  const rand=n=>fract(sin(7.9+n*382.42)*9933.11);
  const wrap=(n,w)=>n-w*floor(n/w);
  const tones=[
    {night:'#18253a',key:'#ffba71',dir:-1,neon:'#56ede6',second:'#ff754a',fog:'#976050',sat:.95,cover:.19},
    {night:'#211936',key:'#ffbb6c',dir:-1,neon:'#fc66a8',second:'#4bebe8',fog:'#805c85',sat:1,cover:.21},
    {night:'#072332',key:'#ffb958',dir:1,neon:'#4ce2ec',second:'#ff7134',fog:'#4a8387',sat:.98,cover:.23},
    {night:'#241338',key:'#ff9b52',dir:1,neon:'#ff4088',second:'#4ddbfa',fog:'#805587',sat:1,cover:.2},
    {night:'#111e48',key:'#ffe1ac',dir:1,neon:'#55cbff',second:'#ffa63e',fog:'#496ab4',sat:.98,cover:.22},
    {night:'#05232a',key:'#ffcc75',dir:1,neon:'#5bffbe',second:'#ffaa31',fog:'#59877c',sat:.97,cover:.2},
    {night:'#152339',key:'#ffcc86',dir:-1,neon:'#51e7ec',second:'#ff8765',fog:'#837686',sat:.95,cover:.21}
  ];
  const palette=i=>tones[i-14];
  const extras=[
    ['mortal-gate','lay-kule'],['mortal-tailor','houses'],['lay-vinc','lay-gemi'],
    ['mortal-tram'],['mortal-glass','railcar'],['mortal-oak'],['mortal-boat']
  ];
  const names=extras.map((pieces,k)=>['mortal-'+(k+14),'mortal-court-'+(k+14),...pieces]);
  // Only this street and its immediate neighbours retain decoded pictures.
  const images=new Map();
  async function artwork(name){
    // Decode large skies off the animation thread. Actors also use
    // the small props and rely on the HTML image interface for those.
    if(/^mortal-(court-)?\d+$/.test(name)&&window.RainCity?.panoramaSource)
      return RainCity.panoramaSource(name);
    const file=name+'.webp',embedded=window.RainTextures?.[file];
    const im=window.RainCity?.picture?.(name)||new Image();
    if(!im.src){im.decoding='async';im.src=embedded||new URL('art/'+file,root).href}
    await (window.RainCity?.decode?.(im)||im.decode());
    return im;
  }
  function forget(name){
    images.get(name)?.im?.close?.();
    images.delete(name);
  }
  function request(name){
    let a=images.get(name);
    if(a&&(!a.retryAt||a.retryAt>performance.now()))return a.wait;
    a={loaded:false};images.set(name,a);
    a.wait=artwork(name).then(im=>{
      if(images.get(name)!==a){im.close?.();return false}
      a.im=im;return a.loaded=true;
    },()=>{
      a.retryAt=performance.now()+12000;
      return false;
    });
    return a.wait;
  }
  const pic=name=>{const a=images.get(name);return a?.loaded?a.im:null};
  const ready=i=>!!names[i-14]?.every(n=>pic(n));
  let district=-1,loading,preview;
  const retry=list=>list.some(name=>{
    const a=images.get(name);
    return !a||a.retryAt&&a.retryAt<=performance.now();
  });
  function release(){
    district=-1;loading=preview=null;
    for(const n of images.keys())forget(n);
  }
  // In practice the player may jump to a district directly. During a cold
  // fetch show a painted view of the same shore and dissolve to the full
  // plate when it arrives. Keep the playable street above both paintings.
  const backup=['shore0','shore1','harbor','station','glass','shore4','shore5'];
  const reserve=i=>window.RainCity?.images?.[backup[i-14]];
  const backdrop=i=>pic('mortal-'+i)||reserve(i);
  function prime(i){
    const list=names[i-14];
    if(!list)return Promise.resolve(false);
    if(i===district&&!retry(list))return loading;
    district=i;
    const keep=new Set(names.slice(max(0,i-15),i-12).flat());
    for(const n of images.keys())if(!keep.has(n))forget(n);
    const work=Promise.all(list.map(request)).then(loaded=>loaded.every(Boolean));
    if(!window.setTimeout)return loading=work;
    // A restored save may open directly on this street. If a suspended
    // decoder stays pending, let the fully painted reserve shore carry
    // the scene. The original request still owns the later dissolve.
    let delayed=false;
    const gate=new Promise(resolve=>{
      const id=window.setTimeout(()=>{delayed=true;resolve(false)},1500);
      work.then(complete=>{
        window.clearTimeout(id);
        if(delayed&&loading===gate)loading=work;
        resolve(complete);
      });
    });
    return loading=gate;
  }
  function approach(i,unfold){
    const set=names[i-14]||[];
    return set.map(name=>{
      request(name);
      return ()=>{
        const a=images.get(name);
        if(!a||a.retryAt)return;
        if(!a.loaded)return false;
        if(!a.im.close)unfold(a.im);
      };
    });
  }
  function plate(c,im,q,rise){
    const h=768,w=max(1282,h*im.width/im.height);
    const x=-1-(w-1282)*q,y=-16+15*tanh(rise/170);
    c.drawImage(im,x,y,w,h);
    return {x,y,w,h};
  }
  function draw(c,s,cam,t,rise=0){
    const i=s.index,p=palette(i);
    if(!p)return;
    if(district!==i||(!ready(i)&&retry(names[i-14])))prime(i);
    const span=distance(s);
    const q=sat(cam/span);
    // The arcade runs past each end of the street. Reserve a sliver of
    // the painted horizon for that slow approach and departure. The
    // middle city keeps its own world position through the origin change.
    const enter=i===14?0:.11*ease((cam+3640)/3640)*(1-ease(q/.24));
    const leave=s.level.link?.start??s.level.width;
    const exit=i<20?.11*ease((q-.76)/.24)*(1-ease((cam-span)/max(1,leave+2360-span))):0;
    const travel=sat(q+enter-exit);
    if(q>.55&&i<20&&retry(names[i-13]))names[i-13].forEach(request);
    const im=pic(names[i-14][0]);
    c.save();
    const standIn=!im||preview?.i===i?reserve(i):null;
    if(!im)preview={i,fade:null};
    if(standIn&&standIn.width){
      if(im&&(preview.fade==null||t<preview.fade))preview.fade=t;
      const gain=im?(still?1:ease((t-preview.fade)/.38)):0;
      if(gain<1)plate(c,standIn,travel,rise);
      else preview=null;
      c.globalAlpha=gain;
    }else if(!im){
      const dawn=c.createLinearGradient(0,0,0,720);
      dawn.addColorStop(0,p.night);dawn.addColorStop(.63,p.fog);dawn.addColorStop(1,p.night);
      rect(c,0,0,1280,720,dawn);
    }
    if(still)t=2.65;
    if(im){
      const view=plate(c,im,travel,rise);c.globalAlpha=1;
      scenery(c,s,cam,t,rise,q,view);
    }
    c.globalAlpha=1;
    // The last wash belongs on the distant scenery alone. Action, floor
    // ornaments, silhouettes and warning strokes are rendered afterwards.
    const g=c.createLinearGradient(0,0,0,720),ink=p.night;
    g.addColorStop(0,ink+'22');g.addColorStop(.2,ink+'0b');
    g.addColorStop(.55,ink+'42');g.addColorStop(1,ink+'85');
    c.fillStyle=g;c.fillRect(0,0,1280,720);
    c.restore();
  }
  function line(c,x,y,u,v,color,w=1){
    c.strokeStyle=color;c.lineWidth=w;
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  // Leaves and cut-out ornaments repeat under different transforms. Keep
  // the local outlines, never a world position or phase of the lighthouse.
  const ornaments=new Map();
  function path(c,d,color,edge,w=1){
    let q=ornaments.get(d);
    if(!q){
      q=new Path2D(d);
      if(ornaments.size<96&&!d.includes('.'))ornaments.set(d,q);
    }
    if(color){c.fillStyle=color;c.fill(q)}
    if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(q)}
  }
  function ellipse(c,x,y,w,h,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.fill();
  }
  // Small light sprites are shared by all the districts. Their origin is
  // always transformed with its source, e.g. lamp or weld, never the clock.
  const lights=new Map();
  function glow(c,x,y,r,color,alpha=1,aspect=1){
    if(alpha<.01)return;
    let a=lights.get(color);
    if(!a){
      a=document.createElement('canvas');a.width=a.height=112;
      const g=a.getContext('2d'),f=g.createRadialGradient(56,56,0,56,56,56);
      f.addColorStop(0,color);f.addColorStop(.15,color+'ac');
      f.addColorStop(.47,color+'49');f.addColorStop(1,color+'00');
      g.fillStyle=f;g.fillRect(0,0,112,112);
      lights.set(color,a);
    }
    const prev=c.globalAlpha;c.globalAlpha*=sat(alpha);
    c.drawImage(a,x-r,y-r*aspect,2*r,2*r*aspect);
    c.globalAlpha=prev;
  }
  function bulb(c,x,y,r,color,alpha){
    glow(c,x,y,r,color,alpha);
    glow(c,x,y,r*.23,'#fff4c2',alpha*.86);
  }
  function lamp(c,v,x,y,r,color,gain){
    bulb(c,v.x+x*v.w,v.y+y*v.h,r,color,gain);
  }
  const amber='#ff9e44',aqua='#56eeff',fuchsia='#fa487d',ink='#0a1226';
  // Straight, anchored cables carry a load. The catenary lines between poles
  // and the lamps and pegs hung from them share exactly the same sag.
  function wire(c,x,y,w,fall,sag,tint,stroke=1.5){
    c.strokeStyle=tint;c.lineWidth=stroke;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w*.5,y+fall*.5+sag*2,x+w,y+fall);c.stroke();
  }
  const drop=(u,fall,sag)=>u*fall+4*u*(1-u)*sag;
  function piece(c,n,x,y,w,flip=false,h){
    const a=pic(n);
    if(!a||x-w/2>1280||x+w/2<0)return;
    const height=h??w*a.height/a.width;
    if(y<0||y-height>720)return;
    if(flip){c.save();c.translate(2*x,0);c.scale(-1,1)}
    c.drawImage(a,x-w/2,y-height,w,height);
    if(flip)c.restore();
  }
  // A thin mirror of the morning. The wavelets disperse away from the
  // vertical reflection of each window, thinning in the distance.
  function glitter(c,v,left,right,y,bottom,t,color='#ffe2ae',count=35){
    if(v.y+v.h*y>720)return;
    c.save();c.fillStyle=color;
    for(let k=0;k<count;k++){
      const a=rand(9*k+14),z=rand(2*k+30);
      const x=v.x+v.w*(left+a*(right-left))+4*cos(t*1.5+k*2.36);
      if(x< -35||x>1310)continue;
      const phase=t*(1.25+rand(k+68)*1.5)+k*2.14;
      const h=.55+z*1.3,w=(4+6*z+7*rand(5*k))*(.8+.25*cos(phase));
      const yy=v.y+v.h*(y+(bottom-y)*z)+1.3*sin(phase*.75);
      c.globalAlpha=.13+.12*sin(phase);
      c.fillRect(x,yy,w,h);
      if(k%3===0)c.fillRect(x+w*.3-2,yy+2.9,w*.52,h*.73);
    }
    c.restore();
  }
  function smoke(c,x,y,t,scale,dir=1,color='#c4d2ea'){
    if(x< -140||x>1420)return;
    for(let k=0;k<8;k++){
      const u=fract(t*.24+k*.125);
      const xx=x+dir*scale*(u*40+u*u*49+5*sin(k+u*7));
      const yy=y-scale*(106*u-39*u*u);
      glow(c,xx,yy,scale*(12+67*u),color,.23*sin(PI*u)*(1.1-u),.85);
    }
  }
  // Gulls bank as a group, alternating glides with two articulated strokes.
  function flock(c,t,cam,y,pale,seed=0){
    const x0=wrap(t*57+cam*(-.11)+seed*233,2340)-442;
    if(x0< -275||x0>1550)return;
    c.save();c.globalAlpha=.86;c.lineJoin='round';
    for(let k=0;k<7;k++){
      const a=k*1.71+seed,scale=.5+rand(k+44)*.67;
      const x=x0-39*k+21*sin(t*.54+a),h=y+sin(t*.68+a)*16+rand(k+2)*46;
      if(x< -20||x>1300)continue;
      const beat=t*(3.1+rand(k)*.4)+a;
      const wing=sin(beat*2)*(.7+.3*cos(beat*.4))+.15;
      c.save();c.translate(x,h);c.scale(scale,scale);
      c.rotate(.12*sin(a+t*.74));
      c.fillStyle=pale?'#f7f0dd':'#261f35';c.beginPath();
      c.moveTo(-3,0);c.quadraticCurveTo(-7,-3-3*wing,-12,-2-9*wing);
      c.quadraticCurveTo(-4,-3*wing,-1,-.5);c.lineTo(2,-.4);
      c.quadraticCurveTo(4,-2-5*wing,11,-6*wing);
      c.quadraticCurveTo(6,1-1*wing,3,.65);c.lineTo(4,1.6);c.lineTo(-5,1);c.closePath();c.fill();
      if(pale)line(c,-5,1.2,2,1.7,'#7988a5',.85);
      c.restore();
    }
    c.restore();
  }
  const distance=s=>max(1,s.level.arenaX??(s.level.link?.start??s.level.width)-1280);
  function shelter(s,cam){
    if(!palette(s.index))return 0;
    const q=cam/distance(s);
    const walk=s.arriving&&cam<0?cam+6000:s.level.link?cam-s.level.link.start:-Infinity;
    if(walk>-720)return ease((walk+610)/920)*ease((5370-walk)/900);
    return ease((q-.365)/.095)*ease((.655-q)/.095);
  }
  // Old brick bulkheads and the rail of a service lift make natural cuts
  // into a room. Their shadows straddle the seam so no light leaks through.
  function jamb(c,x,i,rise,t,side){
    if(x< -140||x>1420)return;
    const p=palette(i),a=p.key,k=i===15||i===17;
    c.save();c.translate(x,0);c.scale(side,1);
    const haze=c.createLinearGradient(-90,0,128,0);
    haze.addColorStop(0,'#080e1c00');haze.addColorStop(.37,'#060b1b91');
    haze.addColorStop(.55,'#060b1bc8');haze.addColorStop(1,'#060b1b00');
    rect(c,-90,0,218,720,haze);
    const shade=c.createLinearGradient(-26,0,26,0);
    for(const [u,color] of [[0,'#080f21'],[.12,'#3d3a43'],[.2,'#736051'],[.28,'#382d35'],[.7,p.night],[.83,'#403a44'],[.91,'#26202a'],[1,'#100f20']])shade.addColorStop(u,color);
    rect(c,-30,0,60,720,'#070e1d');rect(c,-26,0,52,720,shade);
    rect(c,-19,0,2,720,a+'60');rect(c,-13,0,3,720,'#190f1aa0');
    rect(c,12,0,2,720,p.neon+'58');
    for(let n=-2;n<5;n++){
      const y=42+n*215+rise;
      if(y< -130||y>810)continue;
      rect(c,-32,y,64,21,ink);rect(c,-30,y+2,60,16,shade);
      rect(c,-28,y+3,56,1,a+'56');rect(c,-31,y+21,61,6,'#040d2054');
      for(const off of [-20,19]){
        ellipse(c,off,y+10,3.8,3.8,ink);ellipse(c,off-1,y+9,2,2,'#ae8655');
      }
      if(n%2===0){
        path(c,'M-14 '+(y+40)+'l14 -9 14 9v49l-14 11-14-11z',ink,'#7d5e47',2);
        rect(c,-5,y+45,10,40,k?'#c58248':'#186171');
        rect(c,-3,y+46,6,38,k?'#f7d18b':p.neon);
        glow(c,0,y+66,40,k?amber:p.neon,.54+.08*sin(t*1.2+x*.01),1.7);
      }
    }
    c.restore();
  }
  function courtDetail(c,i,t,v,rise){
    const {x,y,w,h}=v;
    const at=(a,b,r,col,f=.46)=>lamp(c,v,a,b,r,col,f);
    switch(i){
      case 14:
        at(.66,.395,115,'#ffcc6b',.36);
        at(.14,.46,60,amber,.47+.08*sin(t*2.4));
        for(const a of [.35,.50,.69,.884])glow(c,x+w*a,y+.58*h,98,amber,.3,.48);
        for(const a of [.20,.423,.971])at(a,.553,17,aqua,.42+.19*cos(t*2+a*21));
        break;
      case 15:
        for(const [a,b] of [[.235,.197],[.257,.14],[.29,.198],[.354,.244],[.415,.121],[.466,.185],[.548,.102],[.80,.23]]){
          at(a,b,45,a>.32?fuchsia:amber,.32+.13*sin(t*1.7+23*a));
        }
        at(.486,.53,74,amber,.6);
        // The motor moves a thread through the loom, one shuttle per return.
        for(let j=0;j<3;j++){
          const u=fract(t*.24+j/3);
          const a=.813+.108*(.5-.50*cos(PI*2*u));
          glow(c,x+w*a,y+h*(.40+.043*j),26,fuchsia,.55,.22);
        }
        break;
      case 16:
        smoke(c,x+w*.265,y+h*.4,t,1,-1);
        for(let j=0;j<2;j++){
          const z=t*3.3+j;
          at(.814+.12*j,.599,118,amber,.59+.11*cos(z)+.1*sin(z*.34));
          at(.815+.12*j,.704,52,amber,.24+.04*sin(z));
        }
        for(const a of [.17,.74,.98])at(a,.103,37,amber,.44);
        break;
      case 17:
        for(let n=0;n<5;n++){
          const a=.125+n*.19;
          for(let k=0;k<7;k++){
            const u=k/6;
            at(a+.072*(u*2-1),.494+.06*(1-sin(u*PI)),16,amber,.62*sat(1.5-abs(k-7*fract(t*.48-n*.15))));
          }
        }
        for(const a of [.047,.228,.420,.587,.779,.965])at(a,.581,35,amber,.48);
        glitter(c,v,.05,.96,.817,.975,t,amber,43);
        break;
      case 18:
        // The server aisles come online in the order in which they were built.
        for(let j=0;j<16;j++){
          const u=fract(t*.27-j/16);
          const a=.35+j*.025;
          glow(c,x+w*a,y+h*.143,20,amber,.7*ease(1-u*3),2.05);
        }
        at(.149,.385,76,'#ffcf7f',.38+.11*sin(t*2.8));
        break;
      case 19:
        for(const a of [.108,.907,.86])at(a,.38,80,'#adff7b',.37+.12*sin(11*a+t));
        for(const [a,b,d] of [[.329,.673,.044],[.498,.64,.096],[.673,.675,.046]]){
          const q=x+w*a;
          for(let k=0;k<15;k++){
            const u=fract(1.45*t+rand(k+9)),dx=(rand(k+21)-.5)*w*d,dy=.78-b;
            const xx=q+dx*(1+u*.22),yy=y+h*(b+dy*u*u);
            line(c,xx,yy,xx+dx*.016,yy+4+14*u,'#9de0ee56',.8+rand(k));
          }
          glow(c,q,y+h*.78,102,'#84f6eb',.38+.06*sin(t*5+a*10),.2);
        }
        glitter(c,v,.05,.94,.807,.96,t,'#abffe1');
        break;
      case 20:
        at(.505,.26,169,'#ffdf95',.41+.21*cos(t*1.53));
        for(const a of [.148,.874])at(a,.16,40,amber,.45);
        for(let j=0;j<2;j++){
          const a=j?.76:.254;
          glow(c,x+w*a,y+h*.285,55,'#fff4a7',.32+.3*sin(t*1.55+j*PI),1.42);
        }
        break;
    }
    const dust=i===19?'#effdaa':'#ffe5b0';
    for(let j=0;j<26;j++){
      const u=fract(rand(j*3+2)+t*(.018+.024*rand(j)));
      const dx=wrap(1967*rand(j+76)-t*8+sin(j+t*.45)*13-x*.28,1310)-15;
      const dy=602-u*562+rise*.16;
      c.globalAlpha=(.12+rand(j+43)*.46)*sin(u*PI);
      rect(c,dx,dy,1.15+rand(j*3),1.35,dust);
    }
    c.globalAlpha=1;
  }
  function interior(c,s,q,rise,t){
    const i=s.index,im=pic('mortal-court-'+i);
    const width=max(8130,distance(s)*.81);
    const a=640+(.42-q)*width,b=640+(.6-q)*width;
    if(!im||a>1420||b< -140)return;
    const shift=104*tanh(rise/280);
    if(b>0&&a<1280){
      c.save();c.beginPath();c.rect(a,0,b-a,720);c.clip();
      const v=plate(c,im,sat((q-.33)/.36),rise*1.8);
      courtDetail(c,i,t,v,shift);
      c.restore();
    }
    jamb(c,a,i,shift,t,1);jamb(c,b,i,shift,t,-1);
  }
  // The lit points are the antenna tips, windows, welding stations, etc.,
  // in the seven individual paintings. None of these points drift.
  function skyline(c,s,v,t,cam){
    const {x,y,w,h}=v,i=s.index;
    const pulse=(a,b,r,color,speed=2,base=.52)=>lamp(c,v,a,b,r,color,base+.12*cos(a*35+speed*t));
    const mast=(a,b,color)=>lamp(c,v,a,b,13,color,.12+.72*sat(1-abs(fract(a*11+t*.48)-.5)*9));
    switch(i){
      case 14:
        for(const [a,b] of [[.05,.095],[.072,.095],[.38,.333],[.534,.345],[.569,.091],[.651,.051],[.674,.034],[.738,.381]])mast(a,b,aqua);
        flock(c,t,cam,53,false,2);
        break;
      case 15:
        for(const [a,b] of [[.07,.65],[.325,.55],[.76,.70],[.918,.686]])pulse(a,b,41,amber);
        pulse(.54,.179,25,aqua);pulse(.491,.246,34,aqua);
        glitter(c,v,.78,.886,.69,.82,t,amber,13);
        smoke(c,x+w*.64,y+h*.247,t,.58);
        break;
      case 16:
        smoke(c,x+w*.607,y+h*.407,t,1.23,-1,'#869faf');
        smoke(c,x+w*.731,y+h*.274,t,.89,-1,'#b8c8cf');
        for(const [a,b] of [[.035,.506],[.507,.502],[.647,.459],[.748,.444],[.97,.393]])pulse(a,b,20,amber,2.3);
        weld(c,x+.556*w,y+.679*h,t);
        weld(c,x+.918*w,y+.65*h,t*.75+3);
        mast(.075,.04,'#ff8052');mast(.618,.074,'#ff8052');
        glitter(c,v,.02,.965,.775,.987,t,amber,80);
        flock(c,t,cam,49,true,2);
        break;
      case 17:
        for(const [a,b] of [[.482,.654],[.561,.576],[.643,.654],[.277,.226],[.277,.39],[.277,.54]])pulse(a,b,43,amber);
        for(const a of [.238,.324,.477,.643,.928]){
          const b=a===.238?.401:.545;
          glow(c,x+w*a,y+h*b,20,a<.4||a>.9?fuchsia:aqua,.51+.12*sin(t*2+a*14),3.4);
        }
        glitter(c,v,.01,.94,.862,.976,t,fuchsia,51);
        break;
      case 18:
        for(const [a,b] of [[.095,.084],[.247,.194],[.49,.337],[.947,.06],[.549,.42]])mast(a,b,'#fd6a4a');
        glow(c,x+.765*w,y+.132*h,76,'#e6f8ff',.14);
        for(let j=0;j<10;j++){
          const a=fract(t*(.025+rand(j)*.02)+rand(j+9));
          const b=.038+rand(j+15)*.39;
          const dx=x+w*(.25+a*.6),dy=y+h*b+6*sin(a*4);
          if(dx<0||dx>1290||b>.23&&a<.51)continue;
          line(c,dx-8,dy+.1,dx+1,dy,'#b8e8ff8a',.86);
          bulb(c,dx+1,dy,5,j%3?aqua:amber,.55+.3*cos(j+t*3));
        }
        break;
      case 19:
        pulse(.293,.59,18,aqua);pulse(.533,.698,19,aqua);pulse(.749,.68,16,aqua);
        glitter(c,v,.03,.98,.837,.976,t,'#c2f0c6',56);
        // Soft shafts between the pines; never laid over a playable layer.
        for(let j=0;j<4;j++){
          const dx=x+w*(.39+j*.204),dy=y+81;
          if(dx< -30||dx>1600)continue;
          c.save();c.translate(dx,dy);c.rotate(.55);
          const g=c.createLinearGradient(0,-120,0,525);
          g.addColorStop(0,'#faf9b200');g.addColorStop(.25,'#fff9ca24');g.addColorStop(1,'#fcf7b500');
          c.globalAlpha=.63+.2*sin(j+t*.53);
          path(c,'M0 -120L50 -120 94 499-46 505Z',g);c.restore();
        }
        break;
      case 20:
        beacon(c,s,x+.648*w,y+.132*h,t);
        glitter(c,v,.005,.127,.643,.824,t,'#b7e5ed',18);
        glitter(c,v,.7,.962,.889,.985,t,amber,22);
        flock(c,t,cam,135,false,2);
        for(let k=0;k<5;k++){
          const dx=x+(.158+k*.078)*w,dy=y+h*(.783+.031*k);
          const u=fract(t*.37+k*.32);
          glow(c,dx,dy-14*sin(u*PI),82,'#d7faff',.19*sin(u*PI),.4);
          for(let n=0;n<11;n++){
            const a=sin(PI*sat(u*1.4-rand(n)*.24));
            const px=dx+(rand(n+37)-.46)*124*u;
            const py=dy-a*(23+rand(n)*45)+rand(n+4)*16;
            if(a>.09)rect(c,px,py,1+a*1.1,1+a*1.6,'#daf5ff87');
          }
        }
        break;
    }
  }
  function weld(c,x,y,t){
    if(x< -90||x>1340)return;
    const wave=ease(.3+.8*sin(t*2.24))*(.71+.2*cos(t*7));
    glow(c,x,y,46,'#6dcfff',wave);glow(c,x,y,61,'#cbfaff',wave*.77,.085);
    c.save();
    for(let j=0;j<20;j++){
      const u=fract(t*2+j*.31);
      const v=28+rand(j+83)*83,py=y+u*(u*126-12-rand(j)*96);
      const px=x+v*u;
      c.globalAlpha=wave*(1-u);
      line(c,px,py,px+v*.09,py+(u-.28)*17,j%3?'#ffd38e':'#fff2c7',.77+rand(j));
    }
    c.restore();
  }
  function beacon(c,s,x,y,t){
    const a=t*.82-.61,dir=cos(a),near=.5+.5*sin(a),cleared=s.cleared;
    if(s.boss?.bare&&!cleared)return;
    const intensity=s.lockX!=null&&!cleared?.18:1;
    const k=abs(dir),glint=.25+.73*Math.pow(near,12);
    if(k>.04){
      c.save();c.translate(x,y);c.scale(dir,1);
      const g=c.createLinearGradient(0,0,1320,0);
      g.addColorStop(0,'#fff8c4ca');g.addColorStop(.34,'#ffe4ad6e');g.addColorStop(1,'#ffe7b200');
      c.globalAlpha=intensity*(.45+.36*near)*ease(k*3);
      const v=146*near-26;
      path(c,'M0 -9L1330 '+(v-64)+'V'+(v+64)+'L0 9Z',g);
      line(c,7,0,1240,v,g,2.4);c.restore();
    }
    bulb(c,x,y,94,'#ffd45e',glint*intensity);
    glow(c,x,y,156,'#ffedbb',.55*glint*intensity,.094);
  }
  function scenery(c,s,cam,t,rise,q,view){
    const full=abs(q-.51)<.09-640/max(8130,distance(s)*.81);
    if(!full){
      skyline(c,s,view,t,cam);
      street(c,s,cam,t,rise,cam/distance(s),view);
    }
    interior(c,s,q,rise,t);
  }
  // Each strip of a flag rotates by the phase of the gust that has reached
  // it. It is still pinned at the two pegs on the line above.
  function cloth(c,x,y,w,h,t,style){
    const colors=[['#751932','#cb3944'],['#c0806a','#f3ca9f'],['#284763','#50a39e'],['#57355f','#936186']][style];
    c.save();c.translate(x,y);
    const f=sin(t),u=.16*h*f,v=.12*h*cos(t*.8);
    const g=c.createLinearGradient(-w*.5,0,w*.5,0);
    g.addColorStop(0,colors[0]);g.addColorStop(.19,colors[1]);
    g.addColorStop(.4,colors[0]);g.addColorStop(.77,colors[1]);g.addColorStop(1,colors[0]);
    const a=-w*.5,b=w*.5;
    c.beginPath();c.moveTo(a,0);c.quadraticCurveTo(0,3,b,0);
    c.bezierCurveTo(b+v,h*.27,b-v,h*.63,b+u,h+4*f);
    c.lineTo(b+u-2,h+f*4-3);
    if(style===0){
      c.lineTo(u+w*.22,.87*h);c.lineTo(u+w*.09,h*.94);
      c.lineTo(u-w*.22,h*.8);c.lineTo(u-w*.25,h*.89);
    }else c.quadraticCurveTo(u-4,h-5*f,u+a+3,h-2*f);
    c.lineTo(a+u,h-2*f);c.bezierCurveTo(a-v,h*.55,a+v,h*.41,a,0);
    c.fillStyle=g;c.fill();c.strokeStyle='#181530';c.lineWidth=1.45;c.stroke();
    c.save();c.clip();
    for(let j=0;j<5;j++){
      const xx=w*(j/5-.48);
      c.beginPath();c.moveTo(xx,-3);
      c.bezierCurveTo(xx+v,h*.32,xx-v,h*.5,xx+u,h);
      c.strokeStyle=j%2?'#130f255e':'#f2be8a51';c.lineWidth=j%2?3:1;c.stroke();
    }
    if(!style&&w>32){
      c.translate(.23*v,h*.36);c.scale(w/49,w/49);c.rotate(u*.003);
      path(c,'M-11 -11Q-12 4 0 8Q13 3 10 -11L4 -6L0 -16L-4 -6ZM0 8L0 21M0 17L-8 12M0 14L8 9',null,'#ebb270b5',1.7);
    }
    c.restore();
    rect(c,a+2,-4,3,8,'#d9a379');rect(c,b-5,-4,3,8,'#bc8e6a');
    c.restore();
  }
  function engine(c,x,y,t,dir){
    if(x< -74||x>1354)return;
    c.save();c.translate(x,y);
    // A pair of outriggers fixes the spool to the nearest projecting room.
    const back=dir*59;
    rect(c,back-5,37,10,76,'#171327');rect(c,back-2,38,2,74,'#80614e');
    for(const h of [45,103]){
      line(c,0,4,back,h,'#12162b',6);
      line(c,2,4,back+2,h,'#a37b59',1.15);
      ellipse(c,back,h,5,5,'#201426');ellipse(c,back-1,h-1,2,2,'#d6966e');
    }
    rect(c,-21,-16,33,30,'#201b2b');rect(c,-20,-13,28,20,'#514144');
    ellipse(c,0,0,14,14,'#171426');ellipse(c,0,0,10,10,'#c69c6c');
    ellipse(c,0,0,7,7,'#231d2f');
    c.rotate(t);line(c,-8,0,8,0,'#ad6753',2);line(c,0,-8,0,8,'#ad6753',2);
    ellipse(c,0,0,3,3,'#ffd597');c.restore();
    bulb(c,x-14,y-9,10,aqua,.72);
  }
  function laundry(c,x,y,w,fall,sag,t,seed){
    if(x>1360||x+w< -80)return;
    // The return line and the washing travel at the rim speed of the motors.
    const turn=.81*t+seed,step=13.2*turn;
    wire(c,x,y+10,w,fall,sag,'#17192b',3.6);
    wire(c,x,y+9,w,fall,sag,'#877067',1.14);
    wire(c,x,y-10,w,fall,sag*.78,'#150f21',3.1);
    wire(c,x,y-10,w,fall,sag*.78,'#c24955',1.16);
    const n=floor(w/81);
    for(let k=0;k<n;k++){
      const z=rand(71*k+seed),u=fract((k+.22)/n+step/w);
      const xx=x+w*u;
      if(xx< -61||xx>1341)continue;
      const yy=y+9+drop(u,fall,sag),size=ease(min(u,1-u)*18);
      c.save();c.translate(xx,yy);c.rotate(Math.atan((fall+4*sag*(1-2*u))/w)*.63);
      c.globalAlpha=size;
      if(z>.21)cloth(c,0,0,24+32*rand(k+13),31+44*z,t*2.15+u*7,1+k%3);
      else{
        line(c,0,-2,0,18,ink,1.6);ellipse(c,0,18,4.1,5.9,'#fbd48c');
        bulb(c,0,18,23,amber,.78);
      }
      c.restore();
    }
    engine(c,x,y,turn,-1);engine(c,x+w,y+fall,turn,1);
  }
  function walls(c,q,d,t,rise){
    const h=108*tanh(rise/257);
    // Small, different windows onto the walls before and after the greenhouse.
    for(const [pos,a,b,flip] of [[.121,856,780,false],[.8,698,763,true]]){
      const x=640+(pos-q)*d*.413,y=b+h;
      if(x< -a*.6||x>1280+a*.6)continue;
      piece(c,'mortal-gate',x,y,a,flip);
      for(const dir of [-1,1])bulb(c,x+dir*.259*a,y-.293*a,39,amber,.5+.08*cos(t*2.13+dir));
    }
    for(const [pos,w,y] of [[.318,328,759],[.68,257,742]]){
      const x=640+(pos-q)*d*.286;
      piece(c,'lay-kule',x,y+h*.65,w,false,w*1.92);
    }
    for(const [pos,w] of [[.202,496],[.719,625]]){
      const x=640+(pos-q)*d*.62;
      if(x>1305||x+w< -25)continue;
      const b=19+h;
      wire(c,x,b,w,-37,49,'#090d1b',2.8);
      for(let k=0;k<6;k++){
        const u=(k+.45)/6;
        cloth(c,x+w*u,b+drop(u,-37,49),41,88+17*cos(k),t*2.25-k*.83,0);
      }
      for(const xx of [x,x+w]){
        rect(c,xx-4,-120,8,930,'#152137');
        rect(c,xx+2,-120,2,930,'#705147');rect(c,xx-8,b-(xx===x?17:54),16,9,'#512b29');
      }
    }
  }
  function balat(c,q,d,t,rise){
    const h=130*tanh(rise/302);
    for(const [pos,w,y,flip,n] of [[.037,428,747,false,0],[.245,483,777,true,1],[.388,401,769,false,0],[.65,531,776,true,0],[.83,413,760,false,1],[1.1,449,766,false,0]]){
      const x=640+(pos-q)*d*.385;
      if(x< -334||x>1614)continue;
      const ht=w*(n?1.5:1.58);
      piece(c,n?'houses':'mortal-tailor',x,y+h,w,flip,ht);
      if(!n){
        for(const [a,b] of [[.69,.234],[.419,.469],[.435,.741]])bulb(c,x+(a-.5)*w*(flip?-1:1),y+h+ht*(b-1),36,amber,.45+.1*cos(t*2+b*23));
        smoke(c,x+(flip?.26:-.26)*w,y+h-ht,t,.78,-1);
      }
    }
    const z=d*.385;
    for(const [a,b,y,fall,id] of [[.037,.245,187,-53,2],[.245,.388,203,33,1],[.65,.83,164,56,8],[.83,1.1,222,-72,14]]){
      laundry(c,640+(a-q)*z+138,y+h,(b-a)*z-257,fall,61,t,id);
    }
  }
  function harbour(c,q,d,t,rise){
    const h=101*tanh(rise/315);
    for(const [pos,w,flip] of [[.185,414,true],[.341,346,false],[.741,449,false],[.885,388,true]]){
      const x=640+(pos-q)*d*.365;
      if(x< -290||x>1570)continue;
      const y=770+h;
      piece(c,'lay-vinc',x,y,w,flip);
      const dir=flip?-1:1;
      bulb(c,x-.225*w*dir,y-w*1.09,22,aqua,.45+.04*cos(t*2));
    }
    // The service ferry is tied up in the basin. Only its waterline,
    // running lights and funnel move, on the same gentle swell.
    const x=640+(.128-q)*d*.228,u=t*1.62;
    if(x> -450&&x<1750){
      const y=653+h*.63+2.7*sin(u),w=689;
      c.save();c.translate(x,y);c.rotate(.008*sin(u*.74));
      piece(c,'lay-gemi',0,0,w);
      c.restore();
      smoke(c,x-56,y-254,t,1.08,-1,'#bed4dc');
      glow(c,x+217,y-111,31,aqua,.43);
      glow(c,x,y-12,351,'#122f42',.3,.068);
    }
    for(const pos of [.267,.792]){
      const xx=640+(pos-q)*d*.611,yy=226+h+26*cos(t*.74+pos);
      if(xx< -130||xx>1410)continue;
      c.save();c.translate(xx,yy);c.rotate(.031*sin(t*.59+pos*7));
      for(const k of [-1,1]){
        line(c,11*k,-640,11*k,7,ink,4.4);
        line(c,11*k+1,-640,11*k+1,7,'#ac7958',1.2);
      }
      path(c,'M-19 -19L17 -19L21 9L8 25H-9L-21 9Z','#8c5938',ink,3);
      ellipse(c,0,0,14,14,'#1b2737');ellipse(c,0,0,10,10,'#544a42');
      line(c,-8,0,8,0,'#ebaa6e',2);
      path(c,'M-5 23H6L3 34Q-14 51 5 55Q13 56 17 42Q21 62 7 66C-13 71-25 48-6 33Z','#5c6170',ink,3);
      path(c,'M-2 31Q-25 58 0 63',null,'#9b9391',1.6);
      c.restore();
    }
  }
  function avenue(c,q,d,t,rise){
    const dy=93*tanh(rise/335),rail=616+dy;
    const cable=rail-394;
    // The trolley pole pivots at the roof and slides along the contact wire.
    line(c,0,cable,1280,cable,'#121327',2.9);
    line(c,0,cable-1,1280,cable-1,'#a49abb',.7);
    line(c,0,rail,1280,rail,ink,9);line(c,0,rail-3,1280,rail-3,'#bd9a98',1.5);
    const speed=q*d*.381;
    for(let j=floor(speed/890)-1;j*890-speed<1510;j++){
      const x=j*890-speed+174;
      wire(c,x,cable-130,890,0,92,'#151629',2.1);
      for(let k=0;k<5;k++){
        const f=k/5;
        line(c,x+f*890,cable-130+drop(f,0,92),x+f*890,cable,'#23283a',1.4);
      }
      if(x>1320||x< -50)continue;
      rect(c,x-5,cable-166,11,685,'#111325');rect(c,x-2,cable-166,2,685,'#786968');
      for(const yy of [cable-150,cable+1,cable+29,rail-89]){
        rect(c,x-10,yy,21,8,ink);rect(c,x-8,yy+2,18,3,'#876254');
      }
      line(c,x,cable-107,x+85,cable-9,ink,3.2);
      line(c,x,cable-6,x+105,cable-6,ink,4);
      for(const off of [13,70,92])rect(c,x+off,cable-16,6,18,'#65565d');
    }
    const alpha=ease((.962-q)/.077);
    if(alpha<=0)return;
    const pos=wrap(1572+t*93-d*q*.302,3340)-510;
    if(pos< -500||pos>1780)return;
    c.save();c.globalAlpha=alpha;
    const bounce=sin(t*14)*.46,height=277;
    // Both wheels stay at rail level. Only the trolley pole takes up the
    // small movements as its slipper follows the wire.
    line(c,pos-35,rail-height+23,pos+124,cable+bounce,ink,7);
    line(c,pos-35,rail-height+22,pos+124,cable+bounce-1,'#bfb2a3',2);
    line(c,pos+109,cable,pos+138,cable,ink,7);
    line(c,pos-114,rail-height+24,pos+51,rail-height+24,'#170f22',12);
    piece(c,'mortal-tram',pos,rail+2,height*2);
    for(const f of [-1,1]){
      bulb(c,pos+f*height*.96,rail-height*.395,44,amber,.75);
      glow(c,pos+f*height*.92,rail-height*.89,37,fuchsia,.64);
    }
    glow(c,pos+37,rail-14,243,'#ef6d50',.25,.063);
    c.restore();
  }
  function levent(c,q,d,t,rise){
    const h=125*tanh(rise/286);
    // Elevated metro line. Bridge parapets are in front of the windows.
    const e=576+h*.63;
    const train=wrap(t*146-d*q*.15+130,3540)-1050;
    for(let j=0;j<3;j++)piece(c,'railcar',train+j*425,e+9,432,false,144);
    const track=d*q*.15;
    for(let j=floor(track/250)-1;j*250-track<1340;j++){
      const x=j*250-track;
      rect(c,x,e+7,13,308,'#1c2f4d');
      line(c,x+7,e+88,x+83,e+16,'#142741',9);
      line(c,x+7,e+88,x-69,e+16,'#142741',9);
      rect(c,x+4,e-18,3,34,'#11213d');rect(c,x+127,e-18,3,34,'#11213d');
      rect(c,x+7,e,20,4,aqua);
    }
    rect(c,0,e-16,1280,2,'#142135');
    rect(c,0,e-2,1280,16,'#101933');rect(c,0,e,1280,2,'#597f9d');
    rect(c,0,e+5,1280,3,'#263d5e');
    for(const [pos,k] of [[.000,1],[.182,.7],[.292,1.12],[.683,.92],[.86,1.05],[1.129,1]]){
      const x=640+(pos-q)*d*.345;
      if(x< -185||x>1465)continue;
      // The glass lift accelerates between landings and pauses at either
      // end. Counterweights use the opposite run of the same cable.
      const w=165*k,z=t*.48+pos*28;
      const travel=ease((.5+.5*sin(z)-.048)/.904);
      const yy=60+h*.47+762*travel,counter=691+h*.47-589*travel;
      c.save();c.translate(x,0);c.scale(k,1);
      const g=c.createLinearGradient(-87,0,87,0);
      g.addColorStop(0,'#0b1a3190');g.addColorStop(.34,'#23427068');
      g.addColorStop(.76,'#84bae62f');g.addColorStop(1,'#112549ad');
      rect(c,-89,-1,178,723,g);
      for(const f of [-1,1]){
        rect(c,f*83-5,0,11,720,'#102035');
        rect(c,f*83-3,0,2,720,'#7ba8cb');
        rect(c,f*83+2,0,1.6,720,'#c5e1eb');
        rect(c,f*23-1,0,2,720,'#1e293e');
      }
      for(const f of [-1,1]){
        const off=f*71;
        rect(c,off-4,counter-19,8,48,'#0c192c');
        rect(c,off-2,counter-18,3,45,'#56667b');
        for(let n=0;n<4;n++)rect(c,off-4,counter-16+12*n,8,2,'#b69359');
        line(c,off,-8,off,counter-16,'#263044',1.4);
      }
      for(let j=-1;j<7;j++){
        const y=j*157+wrap(h,157);
        rect(c,-86,y,173,6,'#15243b');rect(c,-86,y+6,173,1.3,'#6484a6');
        for(const f of [-1,1])rect(c,f*75-2,y-12,6,27,'#0a1831');
        const active=ease(1-abs(y-yy)/97);
        rect(c,-64,y-2,15,3,'#293951');
        if(active>.02){
          rect(c,-64,y-2,15,3,'#d49a5e');
          glow(c,-57,y-1,24,amber,.51*active,.26);
        }
      }
      c.restore();
      piece(c,'mortal-glass',x,yy,w);
      glow(c,x,yy-w*1.12,41,amber,.39,.28);
    }
    // Reflected traffic high on the glass. Running lights at the head of
    // each trace make its direction legible even near a bright cloud.
    for(let j=0;j<5;j++){
      const dir=j%2?-1:1,v=t*(118+j*17);
      const x=wrap(v*dir+rand(j+76)*1680-d*q*.267,1740)-220;
      const y=108+rand(j+12)*296+h*.4+12*cos(t*.79+j);
      if(x<-115||x>1395)continue;
      c.save();c.translate(x,y);c.scale(dir,1);c.rotate(-.041+.023*cos(t*.79+j));
      const tail=54+rand(j+22)*43,g=c.createLinearGradient(-tail,0,0,0);
      g.addColorStop(0,'#8ec6fb00');g.addColorStop(1,'#80dcea8c');
      path(c,'M-3 -1L-'+tail+' 0L-3 1Z',g);
      path(c,'M-8 -2L3 -2L9 1L6 3H-6Z','#16233d','#1f3245',.75);
      rect(c,-2,-1,6,1.35,'#d4edff');rect(c,-8,0,2,1.8,'#e57b63');
      glow(c,6,0,8,'#8eddfd',.49,.51);c.restore();
    }
  }
  function grove(c,q,d,t,rise){
    const h=tanh(rise/322)*102;
    for(const [pos,w,flip] of [[-.132,604,false],[.167,516,false],[.311,638,true],[.666,645,false],[.856,540,true],[1.128,660,false]]){
      const x=640+(pos-q)*d*.367;
      piece(c,'mortal-oak',x,801+h,w,flip,1012);
    }
    // Two depths of wind-borne leaves. Their visible side changes on each
    // revolution about the stem, and they slow on the upstroke.
    for(let j=0;j<24;j++){
      const u=fract(.053*t+rand(j+7)),a=3.1*t+j*3.1;
      const y=902*u-82+12*sin(a)+h*.24;
      if(y<0||y>720)continue;
      const x=wrap(1847*rand(j*2+8)-q*d*.445+33*sin(a*.64)+u*135,1430)-75;
      const r=3.1+3.4*rand(j+63);
      c.save();c.translate(x,y);c.rotate(a*.76);
      c.scale(.24+abs(sin(a))*.74,.75);
      c.globalAlpha=.78;
      path(c,'M-8 0Q-2 -7 8 -2Q4 6 -8 0Z',j%3?'#a9a63b':'#d18039','#4b591c',.8);
      line(c,-r,0,5,-1,'#f1bd57',.67);c.restore();
    }
    for(let j=0;j<34;j++){
      const u=rand(j*13+19);
      const x=wrap(u*1933-d*q*.244+23*sin(t*.87+j),1390)-55;
      const y=102+rand(j+87)*493+h*.44+19*sin(t*1.38+j);
      const a=.22+.69*sat(sin(t*(1+u*.54)+j));
      bulb(c,x,y,6+4*u,'#dff44f',a);rect(c,x-1,y-1,1.7,1.7,'#f8fd92');
    }
  }
  function cape(c,q,d,t,rise,v){
    // Boats are moored to the old harbour. The larger hull rolls on the
    // swell; each little crest reaches its mooring at a different time.
    const h=95*tanh(rise/300);
    for(const [pos,size,dir] of [[.02,528,-1],[.315,361,1],[.718,429,-1],[.862,327,1]]){
      const x=640+(pos-q)*d*.374;
      if(x< -size*.5-80||x>1360+size*.5)continue;
      const a=t*1.44+pos*12,y=(pos<.45?625:664)+h+3.1*sin(a);
      const ht=size*474/710;
      c.save();c.translate(x,y);c.rotate(.017*sin(a+1.44));c.scale(dir,1);
      c.drawImage(pic('mortal-boat'),-size/2,-ht*.875,size,ht);
      c.restore();
      const dx=x+.445*dir*size;
      bulb(c,dx,y-ht*.48+dir*sin(a+1.44)*size*.008,26,amber,.55);
      glow(c,x,y-1,size*.54,'#06172b',.46,.055);
      for(let k=0;k<21;k++){
        const u=fract(rand(k)+t*.31);
        const xx=x+size*(rand(k*7)-.5)*.88;
        const yy=y+3+u*19+sin(a+k)*3;
        line(c,xx,yy,xx+6+17*rand(k*31),yy+sin(a+k),k%4?'#a6e7ec63':'#febd7269',1.3);
      }
    }
    for(const pos of [.174,.282,.681,.817]){
      const x=640+(pos-q)*d*.538;
      if(x< -259||x>1539)continue;
      const w=67+29*cos(pos*12);
      const top=193+h+98*cos(pos*24);
      line(c,x,top,x-12,740,ink,5);
      line(c,x+2,top+2,x-10,740,'#967259',1.6);
      line(c,x-w,top+84,x+w,top+84,'#142037',5);
      line(c,x-w,top+84,x,top,'#192336',1.6);
      line(c,x+w,top+84,x,top,'#192336',1.6);
      wire(c,x-w-92,750,92,top+84-750,59,ink);
      wire(c,x+w,top+84,144,750-top-84,54,ink);
      for(let j=0;j<6;j++){
        const u=(j+.5)/6,y=top+85+12*sin(u*PI);
        line(c,x+w*(2*u-1),top+84,x+w*(2*u-1),y,ink,.88);
        bulb(c,x+w*(2*u-1),y,8,amber,.67);
      }
    }
  }
  function street(c,s,cam,t,rise,q,view){
    const d=distance(s);
    switch(s.index){
      case 14:return walls(c,q,d,t,rise);
      case 15:return balat(c,q,d,t,rise);
      case 16:return harbour(c,q,d,t,rise);
      case 17:return avenue(c,q,d,t,rise);
      case 18:return levent(c,q,d,t,rise);
      case 19:return grove(c,q,d,t,rise);
      case 20:if(pic('mortal-boat'))cape(c,q,d,t,rise,view);break;
    }
  }
  let branch;
  // One painted sheet holds a fixed limb and six small sections of ivy.
  // Stems join at the same point. Air reaches the lower leaves a beat later.
  function ivySheet(){
    const a=document.createElement('canvas');a.width=888;a.height=272;
    const c=a.getContext('2d',window.RainPaintOptions);c.scale(2,2);
    path(c,'M21 -3Q130 48 259 35L401 46L263 47Q112 64 8 0Z','#101e1c','#081617',2);
    path(c,'M58 10Q160 49 237 37L170 43L113 34Z','#334529');
    path(c,'M278 37L319 28L298 39L370 43L344 45Z','#233126');
    const leaf='M0 0Q8 2 8 7L12 8L8 13L9 14L3 16L0 23L-4 14L-11 11L-7 7Q-9 2 0 0Z';
    for(let j=0;j<6;j++){
      c.save();c.translate(j*74+37,59);
      path(c,'M0 -2Q-2 10 2 22T0 44',null,'#14211e',2.7);
      for(let k=0;k<4;k++){
        const n=j*4+k,d=k%2?1:-1,f=rand(n*13+8);
        c.save();c.translate(k<2?-1:2,4+k*10);c.rotate(d*(.66+.62*rand(n*21)));
        c.scale(.8+f*.42,.84+f*.36);
        path(c,leaf,f>.81?'#486233':f>.45?'#1b392a':'#0d2520','#08191c',1);
        path(c,'M0 0Q8 2 8 7L12 8L8 13L3 16L0 23Z','#0a1b2398');
        path(c,'M0 0L-.5 17M0 7L-5 4M0 12L-6 10M0 10L5 7',null,f>.81?'#94a55b':'#627343',.66);
        if(f>.66)ellipse(c,-3,7,1.1,1.4,'#b5de9eaf');
        c.restore();
      }
      c.restore();
    }
    return a;
  }
  function canopy(c,x,y,t){
    branch??=ivySheet();
    c.save();c.translate(x-52,y-59);
    c.drawImage(branch,0,0,804,106,0,0,402,53);
    const gust=.45+.55*cos(t*.61);
    for(let j=0;j<12;j++){
      const u=48+j*27,n=j%3?3:2,k=.76+.35*rand(j*8+7);
      c.save();c.translate(u,11+31*ease((u-34)/158));
      c.scale(k,k);c.rotate(.12*sin(j*7.9));
      for(let b=0;b<n;b++){
        const phase=t*1.55-j*.42-b*.69;
        c.rotate((.059+.039*b)*gust*sin(phase)+.026*cos(phase*1.76));
        c.drawImage(branch,148*((j*5+b)%6),108,148,164,-37,-5,74,82);
        c.translate(0,43);
      }
      c.restore();
    }
    c.restore();
  }
  // Very near details enter at the edges. They never occlude the body or
  // a windup, even on the high path or while backing through an entrance.
  function front(c,s,cam,t){
    const i=s.index,p=s.p;
    if(!p||!palette(i)||s.lockX!=null||s.boss||cam<=-440||cam>=distance(s))return;
    const h=p.frameLift??0,rise=h-(p.baseLift??h);
    if(still)t=2.65;
    const cover=1-shelter(s,cam);
    if(cover<.012)return;
    c.save();
    const d=distance(s),q=cam/d;
    const clear=i===14?ease((abs(q-.23)-.077)/.035)*ease((abs(q-.75)-.085)/.035):1;
    const safe=ease((p.y+h-194)/118)*cover*ease((d-cam)/620)*clear*ease((cam+440)/440);
    const stride=1920,x0=wrap(264+i*571-cam*1.21,stride)-367;
    if(x0<1375&&safe>.02){
      const y=-34-26*cos(i*3)+min(36,max(-55,rise*.47));
      c.globalAlpha=safe*.95;
      if(i===19){
        canopy(c,x0,y,t);
      }else{
        const w=i===18?148:256;
        line(c,x0-93,y-65,x0+w+84,y-65,'#090d16',8);
        for(let j=0;j<3;j++)wire(c,x0-85,y+j*6-21,w+152,-22,84-8*j,'#090e1e',3.9-j*.8);
        if(i===15||i===14){
          for(let j=0;j<4;j++){
            const dx=x0+36+j*63;
            const a=(dx-x0+85)/(w+152);
            const yy=y-21+drop(a,-22,84);
            cloth(c,dx,yy,37,61+sin(j)*19,t*2+j,i===14?0:j%3+1);
          }
        }else if(i===16||i===20){
          for(let j=0;j<3;j++){
            const xx=x0+70+j*63,yy=y-21+drop((xx-x0+85)/(w+152),-22,84);
            c.save();c.translate(xx,yy);c.rotate(.047*sin(t*.83+j));
            for(let k=0;k<5-j;k++){
              c.beginPath();c.ellipse(0,7+k*11,k%2?2:5,8,0,0,2*PI);
              c.strokeStyle='#0a0d19';c.lineWidth=4;c.stroke();
              c.strokeStyle='#3d3842';c.lineWidth=1;c.stroke();
            }
            c.restore();
          }
        }else{
          for(let j=0;j<3;j++){
            const x=x0+j*37,y0=y+50;
            rect(c,x,y0-132,6,137,'#10101f');
            rect(c,x-3,y0-5,12,7,'#29243a');
          }
        }
      }
    }
    c.restore();
  }

  // A narrow glimpse of the coming district. The ribs follow each trade's
  // construction and share their centre line with the light fixtures.
  const vaults=[
    'M25 650V283Q27 233 62 229Q67 193 109 197Q124 162 156 175Q180 144 200 144Q220 144 244 175Q276 162 291 197Q333 193 338 229Q373 233 375 283V650',
    'M25 650V228L110 145H290L375 228V650',
    'M24 650V320C24 92 376 92 376 320V650',
    'M22 650V263L56 228V196L83 169H135L160 144H240L265 169H317L344 196V228L378 263V650',
    'M30 650V364Q36 199 200 136Q364 199 370 364V650',
    'M25 650V308Q25 285 60 254L180 148Q200 134 220 148L340 254Q375 285 375 308V650'
  ];
  function arcadeBay(c,route,p,l){
    const k=route-14,v=vaults[k],a=palette(route+1);
    const trim=['#99385d','#48646a','#843248','#27678b','#466647','#945541'][k];
    const metal=['#e59c71','#ffad58','#ffcc85','#ade1ef','#c4985c','#ffc778'][k];
    const shade=c.createLinearGradient(0,104,0,475);
    [a.night,trim,'#263543',a.night].forEach((v,i)=>shade.addColorStop(i/3,v));
    p('#091324',v+'H400V0H0V650Z');
    l(shade,36,v);l('#0b1120',23,v);l(trim,20,v);l('#120e20a9',13,v);
    l(metal,8,v);l('#262234',6.5,v);l(trim,2.4,v);
    for(const dir of [1,-1]){
      c.save();c.translate(dir>0?0:400,0);c.scale(dir,1);
      if(k===0){
        // Thread runners set into the wooden frame.
        p('#54233b','M0 123H158L110 158L73 165L57 201L25 215L0 241Z');
        l('#c87d58',2,'M3 223L33 205L44 174L78 155L98 149M5 135V213L26 200L32 167L57 146H78');
        for(let j=0;j<5;j++){
          c.save();c.translate(15+13*j,157+5*(j%2));c.rotate(.4);
          p('#d66171','M0 10Q-9 1 -4 -6L-1 -3L0 -12L3 -4L6 -8Q7 3 0 10');
          l('#ffbe76',1,'M0 10V-2');c.restore();
        }
      }else if(k===1){
        p('#193947','M0 90H188L85 143L0 253Z');
        l('#426371',10,'M6 198L91 136H36L13 173ZM61 140L22 183M33 130H194');
        l(metal,2,'M8 201L92 137M12 155H40M18 128H199');
        l('#0a1827',8,'M22 216L108 130H200');
        l('#f08a42',3,'M37 196L92 142M110 130H200');
        for(let j=0;j<7;j++){
          ellipse(c,35+11*j,196-10.7*j,3,3,ink);
          ellipse(c,34+11*j,195-10.7*j,1.6,1.6,metal);
        }
      }else if(k===2){
        // Ruby velvet swags splay from the corner of every proscenium.
        const f=c.createLinearGradient(5,0,97,15);
        ['#1d1429','#6a1d35','#350f28','#bb425c','#51122a','#160e20'].forEach((s,j)=>f.addColorStop(j/5,s));
        p(f,'M0 116H207Q195 186 127 207Q44 271 44 347Q18 342 0 367Z');
        l('#cc7c54',3,'M34 317Q51 241 121 200Q182 184 196 142M4 278Q15 196 74 139');
        l('#5b1832',11,'M39 268Q57 178 142 143');
        l('#bd574d',2,'M36 288Q64 181 154 145');
        for(let j=0;j<11;j++){
          const r=j*.138,dx=200-159*cos(r),y=292-142*sin(r);
          ellipse(c,dx,y,6,6,'#442430');ellipse(c,dx,y,3.5,3.5,'#ffe9a8');
          glow(c,dx,y,12,amber,.6);
        }
      }else if(k===3){
        p('#1d395d','M6 106H157L130 148H65L25 201V231L0 269Z');
        l('#132138',10,'M8 218V179L53 135H138');
        l('#4e8eb2',6,'M4 230V189L53 136H138M16 241V198L58 148H131');
        l('#a2deed',1.7,'M7 230V189L53 136H138M18 241V198L58 148H131');
        l('#53f4ff',3,'M14 148H37L45 140H29L29 171');
        for(let j=0;j<7;j++)rect(c,52+j*17,122,2,10,'#aac3e0');
      }else if(k===4){
        p('#213035','M0 94H198L152 128Q50 169 0 287Z');
        for(let j=0;j<21;j++){
          const x=(j%6)*31,y=124+floor(j/6)*28;
          if(x+y>254)continue;
          rect(c,x,y,30,26,j%2?'#3a4845':'#2b423e');
          rect(c,x+2,y+2,27,2,'#71816a');
        }
        for(let j=0;j<9;j++){
          const u=(j+.2)/9,x=35+4*u*(1-u)+165*u*u,y=352-324*u+108*u*u;
          line(c,x-2,y-7,x-24,y-20,'#122025',2.8);
          line(c,x-2,y-9,x-24,y-22,'#7a7752',1.2);
        }
        // Vines wrap the jamb at three different depths.
        for(let j=0;j<11;j++){
          const x=3+j*13,height=337-1.2*x+rand(j*29)*97;
          const curl=y=>x+14*sin(y*.031+j)+3*sin(.114*y);
          for(let y=126;y<height;y+=9){
            const xx=curl(y),dir=y%2?1:-1;
            line(c,xx,y,curl(y+9),y+9,'#172a20',1.5);
            c.save();c.translate(xx,y);c.rotate(.8*dir);
            const a=rand(y+47*j);
            path(c,'M0 0Q-10 5 -2 11L0 16L5 7Q7 1 0 0',a>.7?'#668442':a>.27?'#2f523d':'#183728');
            line(c,0,0,0,10,a>.7?'#a8a253':'#43684c',.8);c.restore();
          }
        }
      }else{
        l('#a66643',7,'M12 235L129 139M0 210L78 144');
        l('#d69057',1.6,'M15 230L130 135M4 208L77 142');
        for(let j=0;j<5;j++){
          const x=19+j*26,y=198-j*15;
          ellipse(c,x,y,5,5,'#172532');ellipse(c,x-1,y-1,2,2,metal);
        }
        l('#13273b',6,'M30 264Q92 288 178 141');
        l('#ae7657',2,'M30 264Q92 288 178 141');
      }
      const w=k===4?35:24;
      const col=c.createLinearGradient(0,0,w,0);
      ['#0b1525',a.night,trim,'#172434',trim,'#131220'].forEach((s,i)=>col.addColorStop(i/5,s));
      rect(c,0,273,w,383,col);
      rect(c,w-4,274,1,364,metal+'94');
      for(const y of [270,277,316,564,608,641]){
        rect(c,0,y,w+6,10,'#0c1424');rect(c,0,y+1,w+5,6,col);
        rect(c,1,y+1,w+2,1.35,metal+'ca');ellipse(c,w-7,y+5,1.6,1.6,metal);
      }
      if(k===3){
        rect(c,8,289,6,245,'#3b92b7');rect(c,10,290,2,243,'#94efff');
        glow(c,10,390,17,aqua,.42,9);
      }
      c.restore();
    }
    rect(c,0,0,400,123,'#11192a');
    for(let y=57;y<116;y+=13){
      rect(c,0,y,400,11,trim+'55');
      for(let j=y%2*28-59;j<400;j+=58){
        rect(c,j,y,2,12,'#0f1825');
        rect(c,j+5,y+1,40,1,metal+'30');
      }
    }
    rect(c,0,100,400,30,trim);rect(c,0,102,400,2,metal);
    rect(c,0,106,400,19,a.night);rect(c,0,127,400,1.5,metal);
    // The motifs on the lintel repeat only as far as the corner.
    for(let j=0;j<10;j++){
      c.save();c.translate(20+j*40,115);
      if(k===0)l('#db7778',2,'M-20 6L-10 -6L0 6L10 -6L20 6M-20 -6L-10 6L0 -6L10 6L20 -6');
      if(k===1)p('#d78b4d','M-17 7L-6 -7H9L-2 7Z');
      if(k===2)p('#bd7a4c','M-18 4Q-7 7 -5 -4L-2 1L0 -8L2 1L5 -4Q7 7 18 4Q0 12 -18 4');
      if(k===3){rect(c,-18,-4,31,6,'#233e60');rect(c,-17,-3,j%3?17:29,2.5,'#75cfec')}
      if(k===4)l('#657e55',2,'M-20 0Q-10 -14 0 0T20 0M-9 0L0 -6L9 0L0 6Z');
      if(k===5)l('#db9764',1.8,'M-20 0Q-10 -12 0 0T20 0M-20 4Q-10 -8 0 4T20 4');
      c.restore();
    }
  }
  // The fixtures in the four outer apertures face the passing traveller.
  // Unloaded pulley wheels, a blinking aerial, leaves over a waterway.
  function fixture(c,route,i,mid,t,player,hue){
    const k=route-14,near=ease(1-abs(mid-player)/520);
    const n=i<4?i:i-8;
    c.save();c.translate(mid,0);
    if(k===0){
      // Returning threads behind the winding spools.
      for(let j=0;j<4;j++){
        const a=j%2?1:-1,color=['#d95c60','#3097a6','#bf8651','#ec96ae'][j];
        const h=255+37*sin(i*4+j*2.6),r=24+5*cos(i+2*j);
        const x=a*(38+floor(j/2)*75);
        wire(c,-178,347+j*10,356,0,55+7*j,color,1.6);
        line(c,x,h,-178*a,347+10*j,color,1.2);
        line(c,x,156,x,h,'#15142b',3.5);
        c.save();c.translate(x,h);c.rotate(t*(j%2?.61:-.5)+near);
        ellipse(c,0,0,r,r,ink);ellipse(c,0,0,r-3,r-3,'#986243');
        ellipse(c,0,0,r-6,r-6,'#241726');
        for(let b=0;b<7;b++){
          c.rotate(2*PI/7);
          line(c,0,0,0,-r+6,'#cc8653',3);
          line(c,1,1,1,-r+7,'#f8cb8f',1);
        }
        ellipse(c,0,0,9,9,color);ellipse(c,0,0,4,4,'#fad89b');
        c.restore();bulb(c,x,h,28,hue,.42+.33*near);
      }
    }else if(k===1){
      const y=256+70*cos(t*.49+i*3.1)-near*17;
      const pendulum=.064*sin(t*1.56+i*2.4)+.026*cos(t*.82+i);
      c.save();c.translate(0,137);c.rotate(pendulum);c.translate(0,-137);
      for(const x of [-18,18]){
        line(c,x,137,x,y,'#071322',5);
        line(c,x+1,137,x+1,y,'#d6ae7c',1);
      }
      c.save();c.translate(0,y);
      path(c,'M-23 -12L-17 17L0 36L17 17L23 -12Z','#302738','#9a6a40',3);
      ellipse(c,0,0,16,16,'#111a2a');ellipse(c,0,0,11,11,'#714639');
      ellipse(c,0,0,7,7,'#d79357');ellipse(c,0,0,4,4,'#2a2938');
      c.save();c.rotate(1.44*cos(t*.49+i*3.1));
      for(let j=0;j<4;j++){
        c.rotate(PI*.5);line(c,0,7,0,13,'#deb069',1.7);
      }
      c.restore();
      c.translate(0,26);c.rotate(-pendulum+.09*sin(t*1.3+i));c.translate(0,-26);
      path(c,'M-4 26V37Q-28 48 -13 68Q18 92 23 44Q16 71 0 61Q-10 53 4 43L6 26Z','#132337','#9e7e5c',2.8);
      c.restore();
      glow(c,0,y,40,hue,.17+.44*near);
      c.restore();
      if(n===2||n===3){
        for(let j=0;j<4;j++){
          const x=-138+j*94;
          rect(c,x-11,555,44,97,'#0b1525');rect(c,x-8,559,38,5,'#997956');
          line(c,x,576,x+76,636,'#2f434e',7);
        }
        rect(c,-161,527,322,28,'#0d1520');rect(c,-157,530,316,3,'#bc8550');
        for(let j=0;j<13;j++)rect(c,-151+j*24,537,13,10,'#99663b');
        weld(c,40,521,t+i*1.15);
      }
    }else if(k===2){
      // A row of footlights chases the bulbs around the arch above.
      for(let j=0;j<13;j++){
        const x=-145+j*24,y=209+41*cos(x*.011);
        line(c,x,y-5,x+2,y+6,'#261528',5);
        const on=.16+.73*ease(1-abs(j-17*fract(t*.35+i*.16))/3);
        ellipse(c,x,y,3,4,'#ffd995');bulb(c,x,y,24,amber,on);
        if(j<12)line(c,x,y-3,x+24,206+41*cos((x+24)*.011),'#141320',2);
      }
      for(const f of [-1,1])line(c,f*145,206+41*cos(145*.011),f*137,194,ink,3);
      for(let j=0;j<9;j++){
        const y=584+5*(j%2),x=j*37-148;
        rect(c,x-16,y+13,32,89,'#130f1e');
        path(c,'M'+(x-16)+' '+y+'l3 17h25l4 -17-4 -9h-25Z','#291928','#a76545',1.4);
        ellipse(c,x,y-5,12,4,'#dc985c');bulb(c,x,y-5,47,hue,.26+.14*sin(t*2+i+j)+.26*near);
      }
    }else if(k===3){
      // Aerial tuning bars run one sequence into the next aperture.
      rect(c,-126,177,252,5,'#122335');
      for(let j=0;j<17;j++){
        const x=14*j-112;
        const y=223+54*(1+cos(t*1.47+j*.42+i*17))*(.5+.5*sin(t*1.21+j*.53))+
          near*(61+cos(t*5+j*.79)*39);
        rect(c,x-2,158,4,y-156,'#0b1a32');rect(c,x,160,1,y-157,'#89b8e4');
        rect(c,x-4,y-28,8,32,'#183356');rect(c,x-2,y-26,4,28,hue);
        glow(c,x,y-13,13,hue,.59,2.3);
      }
    }else if(k===4){
      for(let j=0;j<17;j++){
        const a=rand(i*70+j+6)*2*PI;
        const x=128*sin(a)+25*cos(t*.75+a*12);
        const y=388+137*sin(j*2.74)+22*cos(j+t*.88);
        const f=ease(.45+.4*cos(a*3+t*2.2)+near*.19);
        ellipse(c,x,y,1.7,1.7,'#dfec8d');
        glow(c,x,y,14,'#cfeb47',f);
      }
      if(i===0||i===3||i===9){
        for(let j=0;j<8;j++){
          const u=fract(t*.52+j*.17);
          const x=j*5-120;
          line(c,x,252+u*u*360,x,257+u*u*360+11*u,'#c7ece597',1.1);
        }
        glow(c,-96,604,73,hue,.23,.15);
      }
    }else{
      const x=n%2?-75:79,width=n%2?48:63,h=277+i%3*30;
      const swing=.079*sin(t*1.44+i*2.4)+.031*cos(t*.71+i);
      c.save();c.translate(x,171);c.rotate(swing);
      line(c,0,0,0,h-171,'#0a1925',5);line(c,-1,1,-1,h-171,'#cf9050',1);
      ellipse(c,0,1,5,5,'#171820','#b68053',2);
      c.translate(0,h-171);c.rotate(-swing*.3);
      ellipse(c,0,0,width,width,'#172738');ellipse(c,0,0,width-3,width-3,'#b88354');
      ellipse(c,0,0,width-7,width-7,'#15283b');
      for(let j=0;j<8;j++){
        c.rotate(PI*.25);
        if(j%2===0){
          line(c,0,-width+7,0,0,'#dda35f',4);
          line(c,2,-width+7,2,0,'#774e39',1.6);
        }
        const r=width-(j%2?17:10);
        path(c,'M-6 0L0 '+(-r)+'L6 0Z',j%2?'#886147':'#f0bb72');
        path(c,'M0 0L0 '+(-r)+'L6 0Z',j%2?'#46363a':'#775048');
      }
      for(let j=0;j<24;j++){
        c.rotate(PI/12);line(c,0,9-width,0,(j%3?12:14)-width,'#d4a36d',.85);
      }
      c.rotate(i*1.4+sin(t*.4)*1.2-near*.4);
      path(c,'M-5 0L0 -35L5 0L0 35Z','#8e252a','#c8854a',1);
      ellipse(c,0,0,6,6,'#ead091');bulb(c,0,0,27,hue,.55);c.restore();
      wire(c,-173,355,346,-38,103,'#251922',7);
      wire(c,-173,353,346,-38,103,'#a47553',2.2);
    }
    c.restore();
  }
  // The next interior slides more slowly than the arcade. The origin of
  // every lamp remains in the coordinate system of that painting.
  function passage(c,route,left,t,im){
    const i=route+1,h=752,w=h*im.width/im.height;
    const x=left+3000-w/2+max(-129,min(129,(left+2360)*.103)),y=-26;
    c.save();c.translate(-left,0);
    c.drawImage(im,x,y,w,h);
    if(im===pic('mortal-court-'+i))courtDetail(c,i,t,{x,y,w,h},0);
    rect(c,left+2300,0,1400,650,palette(i).night+'4c');
    c.restore();
  }
  window.RainMortalCity={draw,front,ready,prime,approach,release,invalidate:()=>{lights.clear();branch=null},palette,shelter,pic,plate:backdrop,arcadeBay,fixture,passage,room:i=>pic('mortal-court-'+i)};
})();
