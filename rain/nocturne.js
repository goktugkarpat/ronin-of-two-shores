// Wet streets. Shared coordinates for the street, the cast and the wet deck.
window.Nocturne=(()=>{
  const {sin,cos,abs,min,max,PI}=Math;

  const sprites=new Map();
  function cached(key,w,h,draw){
    if(sprites.has(key))return sprites.get(key);
    const a=document.createElement('canvas');a.width=w;a.height=h;
    draw(a.getContext('2d',window.RainPaintOptions));sprites.set(key,a);return a
  }
  function halo(c,x,y,w,h,color,power){
    if(power<=.002)return;
    const tex=cached(color,160,160,g=>{
      const q=g.createRadialGradient(80,80,0,80,80,80);
      for(const [r,a] of [[0,'ff'],[.1,'9a'],[.29,'54'],[.58,'1c'],[1,'00']])q.addColorStop(r,color+a);
      g.fillStyle=q;g.fillRect(0,0,160,160)
    });
    const a=c.globalAlpha;c.globalAlpha=min(1,a*power);c.drawImage(tex,x-w,y-h,w*2,h*2);c.globalAlpha=a;
  }

  let now=0,street;
  const rnd=i=>{let v=sin(i*35.48)*8943.73;return v-Math.floor(v)};
  function begin(s,t){now=t;street=s}
  const roofDrops=new WeakMap();
  function ripplePoints(p,level){
    const found=roofDrops.get(p);
    if(found)return found;
    const at=p.startX??p.x;
    const slot=window.RainCity?.gallerySlot?.(level,at)??-1;
    const seed=slot<0?at:slot*587+33;
    const span=p.kind==='train'||p.kind==='tram'?8:20;
    const drops=[];
    for(let k=0;k<min(24,p.w/42);k++){
      const n=seed+3*k;
      drops.push({phase:rnd(n),x:10+(p.w-20)*rnd(n+1),y:span*rnd(n+2)-2});
    }
    roofDrops.set(p,drops);return drops;
  }
  function pools(c,s,left,right){
    c.save();
    for(const p of s.surfaces){
      if(p.thin||p.goneUntil||p.x>right||p.x+p.w<left||!p.ride&&window.RainGround?.skin(s.level,p))continue;
      c.save();c.beginPath();c.rect(p.x,p.y-15,p.w,67);c.clip();
      c.globalCompositeOperation='lighter';
      c.strokeStyle='#bdfaff59';c.beginPath();
      for(const drop of ripplePoints(p,s.level)){
        const u=((still?0:now)*1.8+drop.phase)%1;
        if(u>.67)continue;
        const x=p.x+drop.x,y=p.y+drop.y;
        if(x+18<left||x-18>right)continue;
        c.moveTo(x+18*u,y);c.ellipse(x,y,18*u,3*u,0,0,PI*1.7);
        // Each drop throws a small crown before its ring spreads.
        if(!still&&u<.2){
          const v=u*5,h=2+13*v*(1.25-v),w=1.5+6*v;
          c.moveTo(x-w*.5,y-h*.45);c.lineTo(x-w,y-h);
          c.moveTo(x+w*.5,y-h*.45);c.lineTo(x+w,y-h);
          c.moveTo(x,y-h*.6);c.lineTo(x,y-h*1.15)
        }
      }
      c.stroke();c.restore()
    }
    c.restore()
  }

  // Intersect rays through the live pose with the receiver plane. For
  // a source H above the deck, a point at h projects at H/(H-h).
  // Project adjacent height bands into one alpha mask, then tint once.
  const mask=document.createElement('canvas'),g=mask.getContext('2d',window.RainPaintOptions);
  mask.width=800;mask.height=36;
  const dye=g.createLinearGradient(0,0,0,36);
  dye.addColorStop(0,'#040515ff');dye.addColorStop(.68,'#06091ee0');dye.addColorStop(1,'#10173552');
  function receiver(a){
    let b=null,h=310;
    for(const p of street.surfaces){
      if(p.goneUntil||a.x<p.x||a.x>p.x+p.w)continue;
      const d=(p.slope||p.dome?window.RainGround?.topY(p,a.x)??p.y:p.y)-a.y;
      if(d>=-4&&d<h){h=d;b=p}
    }
    return b
  }
  function shade(c,a,b,pose,scale){
    const deck=b.slope||b.dome?window.RainGround?.topY(b,a.x)??b.y:b.y;
    const lift=max(0,deck-a.y),fade=1-lift/310;
    if(fade<=0)return;
    const depth=b.kind==='train'?8:b.thin||window.RainGround?.skin(street.level,b)?9:RainCity.three?22:15;
    const left=b.x-a.x;
    c.save();c.translate(0,deck-a.y);
    if(b.slope||b.dome)c.transform(1,window.RainParkour?.grade?.(b,a.x)||0,0,1,0,0);
    c.beginPath();c.rect(left,-depth,b.w,depth+1);c.clip();
    function cast(dx,H,strength){
      if(strength<.015)return;
      g.clearRect(0,0,800,36);
      const slope=H===Infinity?dx:0;
      const bands=H===Infinity?1:10;
      const limit=min(350,320-lift);
      for(let i=0;i<bands;i++){
        const lo=lift+i*limit/bands,hi=lift+(i+1)*limit/bands;
        const u=slope?1:H/(H-lo),v=slope?1:H/(H-hi);
        const x=slope?lo*dx:dx*(u-1),end=slope?hi*dx:dx*(v-1);
        const y=lo*u*.138,dy=hi*v*.138-y;
        if(y>=36)break;
        g.setTransform((u+v)*.5,0,(x-end)/dy,-1,400+end,y+dy);
        g.drawImage(pose,0,(360+lift-hi)*scale,640*scale,(hi-lo)*scale,-320,0,640,dy+.24);
      }
      g.resetTransform();g.globalCompositeOperation='source-in';g.fillStyle=dye;g.fillRect(0,0,800,36);g.globalCompositeOperation='source-over';
      c.save();c.scale(1,-1);
      c.globalAlpha*=strength*fade;
      // The projections coincide at contact and spread with ray distance.
      const alpha=c.globalAlpha,spread=.125+lift*.0006;
      for(const side of [-1,1]){
        c.save();c.transform(1,0,side*spread,1+side*.064,side*(.38+lift*.019),0);
        c.globalAlpha=alpha*.28;c.drawImage(mask,-400,0);c.restore();
      }
      c.globalAlpha=alpha*.61;c.drawImage(mask,-400,0);c.restore()
    }
    let sum=0;
    for(const l of street.level.streetLamps){
      const dx=a.x-l.x,H=285+b.y-l.y;
      if(H<120||H>540)continue;
      const influence=max(0,1-(dx/490)**2)*max(0,1-abs(H-285)/260);
      if(influence>.015){cast(dx,H+185,.92*influence);sum+=influence}
    }
    // Distant skyline key persists across gaps between practical lamps.
    cast(-.93,Infinity,.9-.62*min(1,sum));
    c.restore()
  }
  // Hardware is baked in roof coordinates. Only rain, loose fabric and steam move.
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fascia(rail){
    return cached(rail?'transit':'eaves',576,88,g=>{
      g.scale(2,2);
      const shadow=g.createLinearGradient(0,10,0,44);
      shadow.addColorStop(0,'#020715e0');shadow.addColorStop(1,'#02081900');
      g.fillStyle=shadow;g.fillRect(0,10,288,34);
      const lip=g.createLinearGradient(0,0,0,17);
      for(const [n,c] of [[0,'#b5c8ce'],[.1,'#456174'],[.24,'#101a2b'],[.55,rail?'#135058':'#293448'],[.8,'#0f1726'],[1,'#0a1321']])lip.addColorStop(n,c);
      g.fillStyle=lip;g.fillRect(0,0,288,18);
      g.fillStyle=rail?'#d1974b':'#8e7256';g.fillRect(0,14,288,1.25);
      for(let x=0;x<288;x+=72){
        g.fillStyle='#080e1e';g.fillRect(x,1,2,15);
        g.fillStyle='#627581';g.fillRect(x+2,2,.7,12);
        for(const d of [7,65]){
          g.fillStyle='#060c16';g.fillRect(x+d-2,6,5,5);
          g.fillStyle='#a09981';g.fillRect(x+d-1,6,3,3);
          g.fillStyle='#e3d0a6';g.fillRect(x+d-1,6,2,1);
        }
        if(!rail){
          g.save();g.translate(x+36,8);g.strokeStyle='#ab8150';g.lineWidth=.92;
          g.stroke(new Path2D('M-24 1H-13L-8-2L0 4L8-2L13 1H24M-5-3L0 0L5-3L3 1L0 4L-3 1Z'));g.restore()
        }else for(let j=0;j<6;j++){
          g.fillStyle=x===144?'#b2864c':'#041a26';
          g.beginPath();g.moveTo(x+15+j*7,11);g.lineTo(x+18+j*7,5);g.lineTo(x+22+j*7,5);g.lineTo(x+19+j*7,11);g.fill()
        }
      }
      for(let k=0;k<143;k++){
        g.fillStyle=k%3?'#0b0f205e':'#ffd7a955';g.fillRect(rnd(k*55)*288,rnd(22+k)*16,rnd(11+k)*6+.5,.66)
      }
    })
  }
  function drip(c,x,y,t,scale,seed){
    const u=(t*1.8+rnd(seed))%1;
    c.fillStyle='#081322';c.fillRect(x-7,y-4,15,8);
    c.fillStyle='#8f7561';c.fillRect(x-7,y-5,15,1.6);
    c.fillStyle='#20303c';c.fillRect(x-6,y+2,13,3);
    c.fillStyle='#7b9da8';c.fillRect(x-5,y+1,11,1);
    c.fillStyle='#081423';c.fillRect(x-4,y,9,2);
    c.fillStyle='#91c5d599';c.fillRect(x,y,1.2,7+u*4);
    c.strokeStyle='#c6efff80';c.lineWidth=1.2;c.beginPath();
    for(let k=0;k<4;k++){
      const q=(u+k*.25)%1,r=q*q*scale;
      c.moveTo(x-r*.073,y+8+r);c.lineTo(x-r*.073-q,y+9+r+q*9);
    }
    c.stroke()
  }
  function grille(){
    return cached('vent',152,102,g=>{
      g.scale(2,2);
      const front=g.createLinearGradient(5,0,68,0);
      ['#141f2b','#627787','#182639','#324151','#101628'].forEach((color,k)=>front.addColorStop(k/4,color));
      g.fillStyle=front;g.fillRect(6,12,61,32);
      g.fillStyle='#101c29';g.fillRect(2,4,69,9);g.fillRect(0,41,75,8);
      g.fillStyle='#a8bbb9';g.fillRect(3,4,67,1.5);g.fillRect(1,41,72,1);
      g.fillStyle='#a37350';g.fillRect(6,33,61,2);
      for(let j=0;j<5;j++){
        g.fillStyle='#030c17';g.fillRect(14,14+j*3.6,44,2);
        g.fillStyle='#667281';g.fillRect(14,13+j*3.6,44,.8)
      }
      const line=(col,w,d)=>{g.strokeStyle=col;g.lineWidth=w;g.stroke(new Path2D(d))};
      line('#9fc5d0',1.15,'M8 28V13L13 11M20 9H42M51 8L55 8 M52 41H67');
      line('#ed9960',.96,'M64 15V23M65 25V39M46 33H59M12 7H30');
      line('#110f22a0',2.2,'M18 6L13 11 M39 4L33 10 M48 4L42 10 M66 5L59 10 M43 35L38 40');
      for(let k=0;k<48;k++){
        g.fillStyle=k%4?'#080b236d':'#e7d7969e';
        g.fillRect(7+rnd(61*k)*56,5+rnd(23*k)*37,1+rnd(7*k)*4,.58)
      }
      for(const x of [10,62])for(const y of [8,38]){
        g.fillStyle='#090e21';g.fillRect(x-2,y-1.6,4,3.8);
        g.fillStyle='#e5b86a';g.fillRect(x-1,y-1.6,1.8,1.35);
      }
    });
  }
  function vent(c,x,y,t){
    c.save();c.translate(x,y);
    c.drawImage(grille(),-31,-40,62,42);
    for(let i=0;i<8;i++){
      const u=(t*.44+i*.125)%1,r=9+u*28;
      halo(c,-u*(44+21*sin(t+i)),-36-113*u,r*1.36,r*1.8,'#d7ebf6',.25*(1-u)*min(1,u*9))
    }
    c.restore()
  }
  // Dark ink seams and a small embroidered blossom. Skew the whole
  // cloth below the hanging cord so every stitch follows the wind.
  function storefrontCloth(color){
    return cached('cloth'+color,78,108,g=>{
      g.scale(3,3);g.translate(13,1);
      const line=(col,w,d)=>{g.strokeStyle=col;g.lineWidth=w;g.stroke(new Path2D(d))};
      const shape=(col,d)=>{g.fillStyle=col;g.fill(new Path2D(d))};
      const cut='M-11 0L11 0Q8 20 11 31L0 26L-10 33Q-9 21 -11 0Z';
      shape(color,cut);line('#150d20',1.35,cut);
      shape('#190d2c61','M-10 1L11 0L9 6L4 5L-4 14L-6 28L-7 12L-10 8Z');
      shape('#fdb05e4a','M-4 5L-6 2L1 3L2 10L-2 22L-1 11ZM6 6L7 26L3 24L6 11Z');
      shape('#22112c8b','M5 4L7 1L10 2L8 20L5 13L6 22L3 25L4 13Z');
      line('#eeb981',.64,'M-10 1L10 1 M-8 7L-7 28L0 23L9 28M9 2L7 11');
      line('#c5814c',.54,'M-10 4L8 4M-9 31L-2 26M5 27L10 30');
      const tulip='M-6 8L-2 11L0 6L2 11L6 8Q6 15 1 16V21H-1V16Q-6 15 -6 8Z';
      line('#261623',1.87,tulip);shape('#e3b173',tulip);
      line('#fff1c2',.79,'M-5 10L-4 13L-2 14M0 8V11 M2 14L4 13M0 17V19');
      line('#ffd891',1.31,'M-8 -1V4 M7 -1V4');
      line('#030f2748',.76,'M-10 19L-5 11M3 9L5 2M5 26L8 19M-8 27L-3 21');
    });
  }
  function trim(c,s,left,right){
    const t=still?0:now;
    c.save();
    for(const p of s.level.platforms){
      if(p.thin||p.x>right+80||p.x+p.w<left-80||window.RainGround?.skin(s.level,p))continue;
      const rail=p.kind==='train'||p.kind==='steel',y=p.y+(p.kind==='train'?9:24);
      const sheet=fascia(rail);
      for(let x=p.x+14;x<p.x+p.w-14&&x<right;x+=288){
        if(x+288<left)continue;
        const width=min(288,p.x+p.w-14-x);
        c.drawImage(sheet,0,0,width*2,88,x,y,width,44)
      }
      const x=p.x+15,slot=window.RainCity?.gallerySlot?.(s.level,p.x)??-1;
      // A shared gallery is re-based into the incoming street. Keep the
      // spout and sparking rail phases tied to its bay across that cut.
      const seed=slot<0?p.x:slot*587+33;
      if(x>=left-10&&x<=right+20)drip(c,x+1,y+10,t,121,seed+16);
      if(x+p.w-31>=left-10&&x+p.w-31<=right+20)drip(c,x+p.w-31,y+11,t+.41,92,seed+p.w-16);
      if(!rail){
        // Leave the family and the recovered ticket-holders in full view
        // through the two open bays beneath the final arena.
        if(s.index===6&&p.x===s.level.arenaX)continue;
        // Alternate on the outer sides of each pair of bays. Otherwise
        // the vents crowd together above the seam in the next roof.
        const vx=p.x+(p.x===0?84:p.kind==='laundry'||slot%3===2?p.w-75:68);
        if(slot%3!==0&&vx+52>=left&&vx-118<=right)vent(c,vx,p.y,t);
        if(slot>=0&&slot%5!==0&&slot%5!==3)continue;
        const len=min(310,p.w*.58),ax=p.x+42;
        if(ax+len<left||ax>right)continue;
        // Age the canvas differently on each storefront.
        const fabric=p.kind==='market'?['#bb653c','#2d5264']:p.kind==='roof'?['#2c4957','#b49963']:['#912834','#2c4c5e'];
        c.save();c.translate(ax,y+13);
        // The slack wire runs behind the fabric. Draw that wire first
        // so it does not cut a dark line through the stitched flowers.
        for(let j=1;j>=0;j--){
          const sag=44+j*24+sin(t*1.7+(slot<0?p.x:slot)+j)*3;
          c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(len*.5,sag,len,0);c.strokeStyle='#050d19';c.lineWidth=j?2:4;c.stroke();
          if(!j){
            c.strokeStyle='#798598';c.lineWidth=.66;c.stroke();
            for(let k=0;k<(p.kind==='market'?5:3);k++){
              const a=(p.kind==='market'?.23:.35)+k*.13;
              c.save();c.translate(len*a,2*a*(1-a)*sag);c.rotate(.17+.1*sin(t*2+k));
              const flutter=sin(t*4+k)*3;
              c.transform(1,0,flutter/33,1,0,0);
              c.drawImage(storefrontCloth(fabric[k%2]),-13,-1,26,36);c.restore()
            }
          }
        }
        c.restore()
      }else if(!still){
        const age=(t*.92+rnd(seed))%1;
        if(age<.135){
          const x=p.x+min(168,p.w*.37),f=age/.135;
          if(x+64<left||x-64>right)continue;
          c.save();c.globalAlpha=1-f;c.strokeStyle='#bbefff';c.lineWidth=1.35;c.beginPath();
          for(let i=0;i<8;i++){
            const dx=cos(i*5)*53,dy=-abs(sin(i*5))*35;
            c.moveTo(x+dx*f,y+dy*f);c.lineTo(x+dx*(f+.18),y+dy*(f+.18))
          }
          c.stroke();c.restore()
        }
      }
    }
    c.restore()
  }
  function prime(){
    fascia(false);fascia(true);grille();
  }
  return {trim,begin,pools,shade,receiver,prime,active:true};
})();
