/* The living title. One painting split into depth layers: the far shore and
   its lights, moving water, the last ferry, the roof with the cat, the ronin.
   Coordinates are those of the 1672 x 941 painting. Draws nothing in play. */
(() => {
  'use strict';
  if(typeof document==='undefined')return;
  const {sin,cos,PI,min,max,abs,exp}=Math,W=1672,H=941;
  const base=new URL('art/',document.currentScript?.src||location.href).href;
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const load=name=>{
    const image=new Image();image.decoding='async';
    image.src=window.RainTextures?.[name]||base+name;return image;
  };
  const back=load('title-back.webp'),hero=load('title-hero.webp'),ribbon=load('title-ribbon.webp'),
    circuit=load('title-glow.webp'),eaves=load('eaves.webp'),puss=load('title-cat.webp'),brush=load('title-tail.webp');
  const usable=image=>image.complete&&image.naturalWidth>0;
  const canvas=document.createElement('canvas');canvas.id='living';canvas.setAttribute('aria-hidden','true');
  document.querySelector('#cover').append(canvas);
  const c=canvas.getContext('2d',window.RainPaintOptions);
  const ease=u=>u<=0?0:u>=1?1:u*u*u*(u*(u*6-15)+10);
  const mix=(a,b,u)=>a+(b-a)*u;
  // Lit windows on the far hill, measured once from the painting.
  const windows=[[819,637],[741,547],[783,553],[765,679],[873,595],[849,595],[927,661],[879,685],[585,565],[669,529],[891,577],[483,685],[501,673],[771,631],[543,685],[699,559],[597,637],[819,553],[555,541],[699,619],[717,601],[771,583],[555,565],[519,697],[525,673],[627,535],[387,655],[549,661],[819,601],[651,553],[477,667],[597,601],[801,547],[603,673],[531,547],[573,637],[219,805],[261,799],[201,793],[297,835],[231,841],[597,883],[669,901],[465,871]];
  function sprite(size,paint){
    const a=document.createElement('canvas');a.width=a.height=size;paint(a.getContext('2d'),size);return a;
  }
  const orb=color=>sprite(128,(g,n)=>{
    const r=g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
    r.addColorStop(0,color+'ff');r.addColorStop(.18,color+'8c');r.addColorStop(.5,color+'26');r.addColorStop(1,color+'00');
    g.fillStyle=r;g.fillRect(0,0,n,n);
  });
  const amber=orb('#ffb255'),ruby=orb('#ff3b3f'),moon=orb('#a9d4ff');
  // Two banks of low cloud, each a loose row of soft lobes that tiles.
  function bank(seed,tint){
    const a=document.createElement('canvas');a.width=1400;a.height=260;const g=a.getContext('2d');
    let s=seed;const rnd=()=>(s=s*16807%2147483647)/2147483647;
    for(let i=0;i<64;i++){
      const x=rnd()*1400,y=90+rnd()*90,r=50+rnd()*95,k=.12+rnd()*.2;
      for(const off of [-1400,0,1400]){
        g.save();g.translate(x+off,y);g.scale(1.9,.52);
        const q=g.createRadialGradient(0,0,0,0,0,r);
        q.addColorStop(0,tint+Math.round(k*255).toString(16).padStart(2,'0'));q.addColorStop(1,tint+'00');
        g.fillStyle=q;g.fillRect(-r,-r,2*r,2*r);g.restore();
      }
    }
    return a;
  }
  const clouds=[bank(71,'#6f8fb5'),bank(913,'#d09a78')];
  // The strait, without the roofs in front of it.
  const strait=new Path2D('M300 690L980 676L1010 760L960 820L900 880L790 900L716 884L690 838L640 828L590 832L552 838L500 846L488 818L440 762L402 812L380 790L342 745L300 740Z');
  // The ferry is lifted out of the painting once and then sails on its own.
  let ferry=null,sea=null;
  function prepare(){
    ferry=document.createElement('canvas');ferry.width=196;ferry.height=104;
    let g=ferry.getContext('2d');
    g.beginPath();
    for(const [i,[x,y]] of [[0,92],[46,83],[64,80],[70,58],[96,54],[98,8],[104,8],[108,50],[132,40],[150,56],[172,60],[170,82],[186,88],[150,92],[74,92],[34,96]].entries())i?g.lineTo(x,y):g.moveTo(x,y);
    g.closePath();g.save();g.clip();g.drawImage(back,638,626,196,104,0,0,196,104);g.restore();
    // Quiet water and shoreline from either side cover the empty berth.
    sea=document.createElement('canvas');sea.width=W;sea.height=H;g=sea.getContext('2d');
    g.drawImage(back,0,0);
    const patch=(sx,sy,w,h,dx,dy)=>{
      const a=document.createElement('canvas');a.width=w;a.height=h;const q=a.getContext('2d');
      q.drawImage(back,sx,sy,w,h,0,0,w,h);q.globalCompositeOperation='destination-in';
      const r=q.createLinearGradient(0,0,w,0);r.addColorStop(0,'#0000');r.addColorStop(.12,'#000');r.addColorStop(.88,'#000');r.addColorStop(1,'#0000');
      q.fillStyle=r;q.fillRect(0,0,w,h);
      const v=q.createLinearGradient(0,0,0,h);v.addColorStop(0,'#0000');v.addColorStop(.14,'#000');v.addColorStop(.86,'#000');v.addColorStop(1,'#0000');
      q.fillStyle=v;q.fillRect(0,0,w,h);g.drawImage(a,dx,dy);
    };
    patch(556,680,170,48,614,680);patch(556,680,170,48,690,682);patch(610,690,64,190,686,694);patch(610,690,64,190,744,694);
    patch(640,636,80,48,716,636);
  }
  let width=0;
  function fit(w,h){
    if(canvas.width===w&&canvas.height===h)return;
    canvas.width=w;canvas.height=h;width=w;
  }
  const shade=document.createElement('canvas');shade.width=128;shade.height=32;
  {const g=shade.getContext('2d');g.scale(1,.25);const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'#01030a');r.addColorStop(1,'#01030a00');g.fillStyle=r;g.fillRect(0,0,128,128)}
  const glow=(image,x,y,r,a)=>{c.globalAlpha=max(0,min(1,a));c.drawImage(image,x-r,y-r,r*2,r*2)};
  function gull(x,y,k,t){
    const f=sin(t*5.2+k*9)*.55+.2;
    c.save();c.translate(x,y);c.scale(k,k);c.lineWidth=2.4;c.lineCap='round';c.strokeStyle='#d8e6f1';
    c.beginPath();c.moveTo(-17,-f*13);c.quadraticCurveTo(-8,-5-f*3,0,0);c.quadraticCurveTo(8,-5-f*3,17,-f*13);c.stroke();
    c.restore();
  }
  // The painted rooftop cat. Her picture is still; ear, eyelids, breath and
  // tail are not. Coordinates are those of the picture, 472 x 589.
  let kitty=null,ear=null;
  const earShape='M168 78L240 6L252 20L246 82L228 104Z';
  function groom(){
    const cut=paint=>{const a=document.createElement('canvas');a.width=puss.naturalWidth;a.height=puss.naturalHeight;paint(a.getContext('2d'));return a};
    const shape=new Path2D(earShape);
    kitty=cut(g=>{g.drawImage(puss,0,0);g.globalCompositeOperation='destination-out';g.fill(shape)});
    ear=cut(g=>{g.lineWidth=3;g.fill(shape);g.stroke(shape);g.globalCompositeOperation='source-in';g.drawImage(puss,0,0)});
  }
  function cat(x,y,k,t){
    if(!usable(puss))return;
    if(!kitty)groom();
    const still=calm?0:1,sway=still*(sin(t*1.15)*.6+sin(t*.43)*.4),flick=still*max(0,sin(t*.71)-.86)*7;
    const blink=still&&(t%5.3)<.2?sin((t%5.3)/.2*PI):0,q=t%7.1,twitch=still&&q<.34?sin(q/.34*2*PI)*(1-q/.34):0;
    c.save();c.translate(x,y);c.scale(k,k);c.lineCap='round';c.lineJoin='round';
    // Contact shadow on the wet tiles.
    c.globalAlpha=.6;c.drawImage(shade,60,548,420,60);c.globalAlpha=1;
    // The tail hangs over the edge and curls at the tip.
    if(usable(brush)){
      // The painted tail, bent strip by strip from a still root;
      // it lifts behind her, clear of the ronin's cloak.
      c.save();c.translate(400,528);c.rotate(-.5+.04*sway);c.scale(.4,.4);const n=28,w=brush.naturalWidth/n,h=brush.naturalHeight;
      for(let i=0;i<n;i++){const u=i/(n-1);c.drawImage(brush,i*w,0,w,h,i*w-34,-h*.86+(30*sway-34*flick)*u*u,w+.8,h)}
      c.restore();
    }else{
    const pts=[];
    for(let i=0;i<=22;i++){
      const u=i/22,w=sway*u*u;
      const bx=(1-u)**3*408+3*(1-u)**2*u*520+3*(1-u)*u*u*(512+26*w)+u**3*(566+46*w+30*flick);
      const by=(1-u)**3*540+3*(1-u)**2*u*560+3*(1-u)*u*u*(716+10*w)+u**3*(668-26*w-34*flick);
      pts.push([bx,by,17-5.5*u]);
    }
    c.fillStyle='#0b0d13';for(const [px,py,r] of pts){c.beginPath();c.arc(px,py,r,0,2*PI);c.fill()}
    c.lineWidth=2.1;
    for(let i=1;i<pts.length;i++){
      const [ax,ay]=pts[i-1],[px,py,r]=pts[i],l=Math.hypot(px-ax,py-ay)||1,nx=(py-ay)/l,ny=-(px-ax)/l;
      // Wet fur both ways, and the lantern's light along the upper edge.
      for(const d of [-1,-.45,.2,1]){
        c.strokeStyle=d===1?'#e2ab5c':d===-1?'#07080d':'#2b2f3a';c.globalAlpha=d===1?.85:.8;
        c.beginPath();c.moveTo(ax+nx*r*d*.86,ay+ny*r*d*.86);c.lineTo(px+nx*r*d*1.08,py+ny*r*d*1.08);c.stroke();
      }
    }
    c.globalAlpha=1;}
    const breath=1+.006*still*sin(t*1.7);
    c.translate(0,584);c.scale(1,breath);c.translate(0,-584);
    c.save();c.translate(212,92);c.rotate(.16*twitch);c.translate(-212,-92);c.drawImage(ear,0,0);c.restore();
    c.drawImage(kitty,0,0);
    if(blink>.05)for(const [ex,ey] of [[104.5,119.5],[173.5,124]]){
      c.save();c.beginPath();c.ellipse(ex,ey,16.5,14.5,0,0,2*PI);c.clip();
      c.fillStyle='#14161c';c.fillRect(ex-18,ey-16,36,32*blink);
      c.strokeStyle='#3a3d47';c.lineWidth=1.6;c.beginPath();c.moveTo(ex-15,ey-15+30*blink);c.quadraticCurveTo(ex,ey-10+30*blink,ex+15,ey-15+30*blink);c.stroke();c.restore();
    }
    else{c.globalCompositeOperation='lighter';glow(amber,104,120,34,.2);glow(amber,173,124,34,.2);c.globalCompositeOperation='source-over';c.globalAlpha=1}
    c.restore();
  }
  let began=null,px=0,py=0,tx=0,ty=0,focus=0,last=0;
  function restart(t){began=t}
  addEventListener('pointermove',e=>{tx=e.clientX/innerWidth-.5;ty=e.clientY/innerHeight-.5},{passive:true});
  function draw(t,mode,w,h){
    if(!usable(back)||!usable(hero))return false;
    fit(w,h);
    if(!sea)prepare();
    if(began==null)began=t;
    const dt=min(.1,max(0,t-last));last=t;
    const k=1-exp(-dt*2.6);px+=(tx-px)*k;py+=(ty-py)*k;
    const front=mode==='title';focus+=((front?0:1)-focus)*(1-exp(-dt*3.4));
    // The first shot begins on the tower and pulls back over the ronin's shoulder.
    const intro=calm?1:ease((t-began)/3.6),drift=calm?0:1;
    const zoom=(mix(2.15,1.035,intro)+drift*.012*sin(t*.11))*(1+.055*focus);
    const cx=mix(610,W/2,intro)+focus*36,cy=mix(440,H/2,intro)-focus*8;
    const s=w/W;
    const layer=(depth,rise=0)=>{
      const z=1+(zoom-1)*(.94+depth*.1);
      const ox=-px*(6+22*depth*depth),oy=-py*(4+11*depth*depth)+rise;
      let x=W/2-cx*z+ox,y=H/2-cy*z+oy;
      // Never uncover an edge of the painting.
      if(depth<.6){x=min(0,max(W-W*z,x));y=min(0,max(H-H*z,y))}
      c.setTransform(s*z,0,0,s*z,s*x,s*y);
    };
    c.imageSmoothingQuality='high';
    layer(.25);
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
    c.drawImage(sea,0,0);
    // Water: thin rows of the painting slide against each other.
    if(!calm){
      c.save();c.clip(strait);
      for(let y=678;y<900;y+=4){
        const near=(y-678)/222,a=(1.1+4.2*near);
        const dx=a*sin(t*1.9+y*.19)+a*.6*sin(t*1.13-y*.071);
        c.drawImage(sea,290,y,740,4.6,290+dx,y,740,4.6);
      }
      c.globalCompositeOperation='lighter';
      for(let i=0;i<26;i++){
        const u=(i*.61803)%1,y=704+u*u*170,phase=t*(1.2+u)+i*2.4,x=350+((i*137.5+t*6*(i%2?1:-1))%640+640)%640;
        c.globalAlpha=max(0,sin(phase))**3*.5;c.fillStyle=i%3?'#ffc27c':'#8fd6ee';c.fillRect(x,y,12+30*u,1.3+u);
      }
      c.restore();c.globalCompositeOperation='source-over';
    }
    // The ferry comes out from behind the ronin and is lost behind the roofs.
    const lap=calm?.42:((t-began)/92+.3)%1,fx=mix(1010,250,lap),fy=626+1.3*sin(t*.9);
    c.save();c.globalAlpha=min(1,lap*14,(1-lap)*14);
    c.translate(fx+98,0);c.rotate(calm?0:.006*sin(t*.7));c.drawImage(ferry,-98,fy);
    c.globalCompositeOperation='lighter';
    for(let i=0;i<6;i++){
      const y=732+i*17;c.globalAlpha=min(1,lap*14,(1-lap)*14)*(.36-.05*i)*(.75+.25*sin(t*3+i*2));
      c.drawImage(amber,-58+5*sin(t*2.1+i*1.3),y-8,112-i*7,15);
    }
    c.restore();
    c.globalCompositeOperation='lighter';
    // Lived-in windows: most only breathe, a few go dark and return.
    for(const [i,[x,y]] of windows.entries()){
      const slow=sin(t*(.23+i%5*.07)+i*1.9),flick=sin(t*(1.7+i%7*.31)+i);
      glow(amber,x,y,(y>780?30:15)*(1+.08*flick),.2+.2*slow+.06*flick);
    }
    glow(amber,698,470,150,.26+.07*sin(t*.8));glow(amber,288,808,96,.34+.1*sin(t*2.3)+.05*sin(t*7.1));
    // Beacon and headlights on the bridge.
    for(const [x,y] of [[1018,503],[1043,503]])glow(ruby,x,y,26,.35+.55*max(0,sin(t*1.5))**4);
    for(let i=0;i<11;i++){
      const u=((t*.021*(i%2?1:.8)+i/11)%1),x=i%2?mix(818,1108,u):mix(1108,818,u);
      glow(i%2?amber:ruby,x,597-2*sin(u*PI),8,.85*sin(u*PI)**.4);
    }
    // Weather far out: clouds over the hill, now and then a silent bolt behind.
    const turn=Math.floor(t/13),v=t-turn*13-3-abs(sin(turn*12.9)*5);
    if(!calm&&v>0&&v<1.5){const f=exp(-v*3.4)*(v<.09?v/.09:1)*(1+.5*max(0,sin(v*26))*exp(-v*6));glow(moon,430+abs(sin(turn*7.3))*520,250,460,.6*f)}
    c.globalCompositeOperation='screen';
    for(let i=0;i<2;i++){
      const x=-((t*(calm?0:i?11:6)+i*500)%1400),y=i?392:60;
      c.globalAlpha=i?.2:.26;c.drawImage(clouds[i],x,y,1400,i?210:340);c.drawImage(clouds[i],x+1400,y,1400,i?210:340);
    }
    c.globalCompositeOperation='source-over';c.globalAlpha=.8;
    if(!calm)for(let i=0;i<4;i++){
      const u=(t*(.012+i*.002)+i*.29)%1;gull(mix(1120,260,u),430+i*26+36*sin(u*7+i*2),.42+i*.07,t+i);
    }
    c.globalAlpha=1;
    // A lower eave closes the foreground; its lanterns light the cat.
    if(usable(eaves)){
      layer(.62,6);
      c.drawImage(eaves,0,492,2172,214,380,838,868,112);
      c.globalCompositeOperation='lighter';
      glow(amber,612,896,80,.5+.09*sin(t*2.1));glow(amber,1010,896,80,.35);
      c.globalCompositeOperation='source-over';c.globalAlpha=1;
      cat(668,850-584*.4,.4,t);
    }
    layer(1);
    const breathe=calm?0:sin(t*1.25);
    // Ribbon tails: vertical strips on a wave that grows away from the knot.
    if(usable(ribbon)){
      const n=ribbon.naturalWidth,m=ribbon.naturalHeight,gust=.7+.3*sin(t*.31)+.25*sin(t*.83);
      for(let x=0;x<n;x+=3){
        const u=max(0,x-30)/(n-30),a=calm?0:u*gust;
        const dy=a*(13*sin(u*5.2-t*4.6)+6*sin(u*9-t*7.3)-5),stretch=1+a*.05*sin(u*4-t*3.7);
        c.drawImage(ribbon,x,0,3.4,m,1446+x,180-breathe*1.1+dy,3.4,m*stretch);
      }
    }
    c.save();c.translate(1216,H);c.scale(1,1+.0026*breathe);c.translate(-1216,-H);
    c.drawImage(hero,760,0);
    if(usable(circuit)){
      c.globalCompositeOperation='lighter';
      const beat=max(0,sin(t*1.25))**6;
      c.globalAlpha=calm?.35:.18+.12*sin(t*2.2)+.62*beat;c.drawImage(circuit,760,0);
    }
    c.restore();
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
    return true;
  }
  const ready=Promise.all([back,hero,ribbon,circuit].map(i=>i.decode?.().catch(()=>{})));
  window.RainTitle={draw,restart,ready,get intro(){return began==null?0:min(1,(last-began)/3.6)}};
})();
