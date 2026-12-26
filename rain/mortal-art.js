window.RainMortalPoses={};
/* Balat, Golden Horn, Istiklal. Isolated portrait studies. */
(()=>{
'use strict';
const A=window.RainMortalPoses||(window.RainMortalPoses={}),{sin,cos,PI,hypot,atan2}=Math;
const step=(c,...v)=>window.RainMortalArt.foot(c,...v),motion=c=>window.RainMortalArt.motion(c);
const ink='#110e20',red='#ff174e',ice='#48f5ff',gold='#f9bf62',pearl='#fff4cb',pink='#ff268d';
const brass=['#68332b','#d7813c','#ffe399','#b05b32','#522337'];
const bone=['#8a6f88','#fff9dc','#e6e2d7','#a79cb7','#413450'];
const iron=['#1b1831','#59647b','#bec3ba','#49455b','#181328'];
const plum=['#291328','#79183f','#bf3556','#641238','#260e2a'];
const cobalt=['#161039','#243190','#487afa','#2738ad','#141136'];
const copper=['#572625','#cd6740','#ffb86b','#aa4e2f','#472333'];
const teal=['#12313c','#2c626d','#97b5ab','#385463','#16192c'];
const hot=['#680d48','#b60f60','#ff58ac','#b61a69','#5b1040'];
// The same stitch stays on the same piece of cloth between frames.
// Cache the engraved linework, never the moving silhouettes or gradients.
const grain=new Map(),outlines=new Map();
// Gear spokes and rigid link lengths also produce long fractional
// coordinates. Reuse only exact matches in a small rotating set so
// moving joints cannot fill the permanent engraving cache.
const recent=new Map(),slots=new Array(96);
let cursor=0;
function outline(d){
  let p=outlines.get(d)||recent.get(d);
  if(p)return p;
  p=new Path2D(d);
  if(d.length<800){
    if(!/\.\d{4}/.test(d)){
      if(outlines.size<1400)outlines.set(d,p);
    }else{
      recent.delete(slots[cursor]);
      slots[cursor]=d;recent.set(d,p);
      cursor=(cursor+1)%slots.length;
    }
  }
  return p;
}
function etching(width,height,metal){
 const key=[width,height,metal].join();
 if(grain.has(key))return grain.get(key);
 const shade=new Path2D(),glint=new Path2D(),seam=new Path2D();
 let seed=811+width*7+height;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let j=0;j<width*height/(metal?15:23);j++){
  const x=width*rand(),y=height*rand(),l=.4+rand()**2*(metal?5:3);
  const a=metal?-.35:-1.3,edge=rand()>.6?glint:shade;
  edge.moveTo(x,y);edge.lineTo(x+l,y+l*a);
  if(metal&&rand()>.55){
    seam.moveTo(x,y+1);seam.lineTo(x+l*.72,y+1+l*.72*a);
    shade.rect(x-.7,y-1,rand()*1.4,rand()*2.2);
  }
 }
 if(!metal){
  for(let i=0;i<height+width+4;i+=2.35){
    shade.moveTo(0,i);shade.lineTo(i,0);
  }
  for(let i=-height;i<width;i+=4){
    seam.moveTo(i,0);seam.lineTo(i+height,height);
  }
  for(let j=0;j<height;j+=9)for(let i=0;i<width;i+=9){
    glint.moveTo(i+2,j);glint.lineTo(i+4,j+2);glint.lineTo(i+2,j+4);glint.lineTo(i,j+2);glint.closePath();
  }
 }
 const layers=[[shade,'#160b21a0',metal?.9:.62],[seam,metal?'#f697475c':'#ffc98349',.65],[glint,metal?'#ffeac46d':'#ffbe954e',.7]];
 const tile=typeof OffscreenCanvas==='function'?new OffscreenCanvas(width*3,height*3):
   typeof document!=='undefined'?document.createElement('canvas'):null;
 if(tile){
   tile.width=width*3;tile.height=height*3;
   const g=tile.getContext('2d');
   if(g){
     g.scale(3,3);g.lineJoin=g.lineCap='round';
     for(const [path,tint,size] of layers){g.strokeStyle=tint;g.lineWidth=size;g.stroke(path)}
     grain.set(key,tile);return tile;
   }
 }
 grain.set(key,layers);return layers;
}
function art(id,paint){
 A[id]=function(c,t=0,p=0,lag=p){
  c.save();c.lineCap=c.lineJoin='round';
  const place=(x,y,a,draw,sx=1,sy=sx)=>{c.save();c.translate(x,y);if(a)c.rotate(a);if(sx!==1||sy!==1)c.scale(sx,sy);draw();c.restore()};
  const G=(x,y,X,Y,colors)=>{let g=c.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g};
  const H=(x,X,pal)=>G(x,0,X,0,pal),V=(y,Y,pal)=>G(0,y,0,Y,pal);
  function color(path,f,s=ink,w=2.1){if(f){c.fillStyle=f;c.fill(path)}if(s&&w){c.strokeStyle=s;c.lineWidth=w;c.stroke(path)}}
  function P(d,f,s=ink,w=2.1,grainRect=null){
    const path=outline(d);
    color(path,f,s,w);
    if(grainRect){
      const [x,y,width,height]=grainRect;
      c.save();c.clip(path);c.translate(x,y);
      const tile=etching(width,height,id===3||id==='3a'||id==='3b');
      if(Array.isArray(tile)){for(const [texture,tint,size] of tile)color(texture,null,tint,size)}
      else c.drawImage(tile,0,0,width,height);
      c.restore();if(s)color(path,null,s,w);
    }
  }
  const L=(d,s,w=1)=>P(d,null,s,w);
  function E(x,y,r,f,s=ink,w=1.7,ry=r){const d=new Path2D();d.ellipse(x,y,r,ry,0,0,PI*2);color(d,f,s,w)}
  const dot=(x,y,r,f)=>E(x,y,r,f,null);
  const trim=(d,w=2.6)=>{L(d,'#482033',w+1);L(d,'#bc7336',w);L(d,'#ffdc8c',w*.38)};
  function light(x,y,r,hue){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,hue+'ac');g.addColorStop(.45,hue+'40');g.addColorStop(1,hue+'00');dot(x,y,r,g)}
  function beam(d,hue=red,w=1.4){L(d,hue+'36',w*4);L(d,hue,w*1.6);L(d,'#fff4e0',w*.48)}
  function lens(x,y,r,hue=red){E(x,y,r,hue,ink,1.2);light(x,y,r*3.1,hue);dot(x-.22*r,y-.26*r,r*.56,'#fffadf')}
  function bolt(x,y,r=1.4){E(x,y,r,'#ac6c40',ink,.8);dot(x-.24*r,y-.3*r,r*.56,pearl)}
  function hub(x,y,r,hue=red){
   E(x,y,r,V(y-r,y+r,brass),ink,1.6);
   E(x,y,r*.75,'#241c32',pearl,.67);lens(x,y,r*.37,hue);
  }
  function segment(x,y,X,Y,w,pal=iron,edge=gold){
   const n=hypot(X-x,Y-y);
   place(x,y,atan2(Y-y,X-x),()=>{
    L('M0 0H'+n,ink,w*1.65);
    P(`M0 ${-w*.73}L${n*.38} ${-w}L${n*.85} ${-w*.6}L${n} 0L${n*.83} ${w*.66}L${n*.29} ${w*.9}L0 ${w*.62}Z`,V(-w,w,pal),ink,1.65,w>5?[0,-w,96,20]:null);
    L(`M${n*.13} ${-w*.48}L${n*.38} ${-w*.74}L${n*.74} ${-w*.42}`,pearl,.85);
    L(`M${n*.31} ${w*.43}L${n*.75} ${w*.29}`,ink,.85);
    L(`M${n*.28} ${-w*.86}v${w*1.66}`,ink,2.8);
    L(`M${n*.28} ${-w*.86}v${w*1.66}`,edge,1.2);
   });
  }
  function needle(x,y,a,len){
    place(x,y,a,()=>{
      P(`M-2 -1.6Q-6 0 -2 1.6L5 1.6L${len} 0L4 -1.8Z`,V(-1.8,2,bone),ink,1.1);
      L('M5 -.6H'+(len-5),pearl,.85);L('M-1 0H3',ink,1.3);
    });
  }
  function gear(x,y,r,a,pal=brass){
    place(x,y,a,()=>{
      E(0,0,r,H(-r,r,pal),ink,1.9);E(0,0,.78*r,'#281b30',pearl,.75);
      for(let i=0;i<10;i++)place(0,0,i*PI/5,()=>{
        L('M0 0V'+(-r*.82),'#b1623c',r*.15);L('M0 '+(-r*.48)+'V'+(-r*.8),gold,.9);
        bolt(0,-r*.89,r*.071);
      });
      hub(0,0,r*.35);
    });
  }
  function tulip(x,y,a,k=1){
    place(x,y,a,()=>{
      P('M0 0Q-6 -1 -6 -12L-2 -7L0 -15L2 -7L6 -12Q6 -1 0 0Z','#d1284f',gold,.97);
      L('M0 -6V9Q1 5 7 3M0 8Q-1 4 -6 3',pearl,.95);
    },k);
  }
  function legs(x,y,stance,pal=iron,r=4.8){
    for(let s of [1,-1]){
      const m=motion(c),f=step(c,s,14),k=s*stance*(.71-.4*m.walk)-4+f.knee,
        b=s*stance*(1-.69*m.walk)+f.x;
      segment(x+s*6,y,k,-21-f.up,r*1.28,pal);segment(k,-20-f.up,b,-7+f.y,r,iron);
      hub(k,-20-f.up,r,ice);
      place(b,-7+f.y,f.roll,()=>{
        P('M-5 -1L3 -3L6 3L5 5L-12 5L-12 2Z',H(-11,6,pal),ink,1.65);
        L('M-11 4H4M-5 0L1 -1',gold,1.1);
      });
    }
  }
  paint({t,p,lag,c,place,G,H,V,P,L,E,dot,trim,light,beam,lens,bolt,hub,segment,needle,gear,tulip,legs});
  c.restore();
 };
}

// Nermin. The loom is a brass wheel, each shuttle has its own two hinges.
art(2,({t,p,lag,c,place,G,H,V,P,L,E,dot,trim,light,beam,lens,bolt,hub,segment,needle,gear,tulip})=>{
 const last=motion(c).options.last;
 const {shock=0,sink=0,nod=0,bow=0,hem:trail=0,slip=0}=last||{};
 const y=1.55*sin(2.5*t)*(1-sink)+4*p+43*sink-3*shock;
 const x=-8*p+9*shock+7*sink-6*bow;
 const hands=[];
 place(x,y,0,()=>{
  gear(9,-112,44,.08*t+.6*p);
  for(let s of [-1,1])for(let i=0;i<3;i++){
   if(motion(c).options.limbs?.[hands.length]===false){
     hands.push(null);hub(6+s*25,-128+20*i,5,'#916b60');continue;
   }
   const f=sin(2.05*t+i*2+s),m=cos(t*1.6+i*3+s);
   const ax=6+s*25,ay=-128+20*i;
   const reach=p+(lag-p)*(.06+.38*i+(s>0?.09:0));
   const ex=s*([62,77,68][i]+5*f+10*reach),ey=[-165,-139,-63][i]+4*m;
   const hx=s*([90,105,89][i]+m*4+16*reach),hy=[-160,-106,-42][i]+f*5+[-11,0,10][i]*reach;
   const a=[-.47,.14,.72][i]+.13*m-.21*reach;
   const chain=`M${ax} ${ay}Q${ex} ${ey-19+24*slip} ${hx} ${hy}`;
   L(chain,ink,4);L(chain,'#db9748',1.1);
   segment(ax,ay,ex,ey,7.9,bone);segment(ex,ey,hx,hy,6.8,bone);
   hub(ex,ey,8.2);hub(hx,hy,5.5);
   const tx=hx+s*cos(a)*13,ty=hy+sin(a)*13;
   hands.push([tx,ty]);
   place(hx,hy,s*a,()=>{
    P('M3 -5L12 -4L17 -1L12 5L3 4Z',V(-5,6,bone),ink,1.45);
    L('M7 -1L13 -7L17 -4M8 2L16 4L20 1',ink,3.5);
    L('M7 -1L13 -7L17 -4M8 2L16 4L20 1',pearl,1.6);
    needle(14,0,0,i===1?13:19);
   },s,1);
  }
  for(const [i,j] of [[0,2],[1,5],[0,4],[3,5],[2,3],[1,3],[0,1],[4,5]]){
   if(!hands[i]||!hands[j])continue;
   const [a,b]=hands[i],[d,e]=hands[j];
   const w=(1-p)*(13+7*sin(i+t*2));
   beam(`M${a} ${b}Q${(a+d)*.5} ${(b+e)*.5+w} ${d} ${e}`,red,1+p*.47);light(a,b,6,red);
  }
 });
 // Hem stays on the boards as the bust rises.
 for(let s of [1,-1]){
    const f=step(c,s,18);
    place(s*18+f.x+(s>0?14:-10)*sink,-10+f.y-4*sink,f.roll+s*.24*sink,()=>{
    P('M-7 -12H6L8 6L-10 8L-18 6L-12 2L-4 2Z',V(-9,8,iron));trim('M-16 5L-10 6L7 5',1.6);
 });}
 place(x,y,0,()=>{
  // Heavy fabric pools around the knees. Fold only the skirt, leaving
  // the brass scissors, collar and unfurling thread at their natural size.
  c.save();
  c.translate(0,-97);c.scale(1+.09*sink+.05*trail,1-(43*sink-3*shock)/87);c.translate(0,97);
  const hem=-10-(y-43*sink+3*shock),sw=4*sin(t*2)+13*p+motion(c).weight*11+motion(c).walk*9+14*trail;
  const skirt=`M-18 -97Q-27 -52 -52 ${hem-5}L-28 ${hem}L-6 -42L3 ${hem}Q48 ${hem+7} ${76+sw} ${hem-6}Q41 -40 24 -96Z`;
  P(skirt,G(-49,-16,69,-49,['#180e26','#8d2750','#330b30','#781344','#351333','#952340','#371129']),ink,2.75,[-54,-99,146,100]);
  P(`M-5 -87Q8 -32 4 ${hem-1}L26 ${hem}Q12 -52 12 -90M17 -81Q40 -8 65 ${hem-6}L42 ${hem-6}Z`,'#180d29a6',null);
  trim(`M-16 -90Q-29 -48 -48 ${hem-7}L-30 ${hem-3}L-6 -49L5 ${hem-4}Q45 ${hem+2} ${71+sw} ${hem-7}Q43 -32 25 -86`);
  trim(`M-9 -81L10 ${hem-7}M-13 -82L-33 ${hem-9}`,1.4);
  for(let j=0;j<3;j++){
   tulip(20+13*j,hem-11-j,-.42-.18*j,.75);
   tulip(12-j*3,-32-17*j,-.32,.7);
   tulip(-34+j*6,-24-16*j,.38,.59);
  }
  L('M24 -26Q25 -43 17 -51Q10 -63 23 -58Q30 -53 23 -52Q19 -53 22 -55M25 -43Q31 -35 38 -32',gold,1.25);
  for(let j=0;j<9;j++)bolt(7+j*6,hem-3+sin(j*.5),.85);
  c.restore();
  // Nermin's human shoulder is independent of the six porcelain limbs.
  const pivot=.24*shock-.79*bow-.095*nod;
  c.save();c.translate(0,-94);c.rotate(pivot);c.translate(0,94);
  const gx=-31-29*p-6*slip+19*bow,gy=-86-9*p+2*sin(t*2)+20*slip-4*bow;
  const z=window.RainMortalSkins;
  if(z?.loaded){
    z.arm(c,-12,-123,gx+7,gy+1,29,1.39,0,-1);
    z.coat(c,'2',17,-125,130,-.064*p+.021*sin(1.9*t),-.056*p+.028*sin(2*t)-.19*nod,1.02,!!last);
    z.arm(c,17,-125,gx+18,gy+6,34,1.65);
    z.pin(c,17,-125,6.6,'#c73b83');
    tulip(10,-70,-.25,.64);
  }else{
    P('M-30 -132L0 -143L29 -132L20 -88L-20 -87Z',H(-26,26,plum));
    E(-5,-151,22,H(-21,15,bone),ink,1.9,29);hub(-16,-151,5);
    segment(17,-126,gx+10,gy+3,7,plum);
  }
  c.restore();
  // Unclasp, drop, strike the ground, bounce once. The tips close on
  // arrival. Until the release the hinge is exactly between both hands.
  const drop=last&&window.RainFall?.loose(last.time,.22,.53,18);
  const tx=gx*cos(pivot)-(gy+94)*sin(pivot),ty=-94+gx*sin(pivot)+(gy+94)*cos(pivot);
  const spread=drop?.u||0,finish=drop?.y||0;
  const ax=drop?tx+(-92-x-tx)*drop.x:tx;
  const ay=drop?ty+(-12-y-ty)*finish-drop.lift-26*Math.sin(PI*spread)**2:ty;
  place(ax,ay,(-.27+.19*p+pivot)*(1-spread)-PI*spread+(drop?.hop||0)*.22,()=>{
    for(let s of [1,-1])place(0,0,s*((.31-.275*p)*(1-finish)+.025*finish),()=>{
      P('M-61 0L-39 -5L0 -4L15 -1V2L-42 2Z',V(-5,2,bone),ink,1.45);
      L('M-54 0H-2',pearl,.95);
      E(17,0,8,null,ink,5,5.5);E(17,0,8,null,gold,2.4,5.5);
      E(20,0,4,V(-4,4,bone),ink,1.2,4.7);
    });
    hub(0,0,5);
  });
 });
});

// Rauf. He carries his own dry dock. A tug's wheelhouse forms the brow.
art(3,({t,p,lag,c,place,G,H,V,P,L,E,dot,trim,light,beam,lens,bolt,hub,segment,gear})=>{
 const last=motion(c).options.last;
 const {age=0,shock=0,sink=0,bow=0,nod=0,settle=0,slip=0,hem:drag=0}=last||{};
 const fire=age>1.4?'#6c3735':age>1.18?'#ac482b':'#ff671c',foam=age>1.42?'#26505b':'#47efd2';
 const roll=sin(1.8*t)*(1-sink),lift=-1.7*roll-4*p+21*sink+6*bow;
 const list=.072*shock-.116*sink+.055*settle-.058*bow;
 const surge=-7*p-11*sink+6*shock;
 const clock=t-Math.max(0,age-.64)*.8;
 function chain(x,y,X,Y,n){
   const a=atan2(Y-y,X-x);
   for(let j=0;j<n;j++)place(x+(X-x)*j/n,y+(Y-y)*j/n,a,()=>{
     E(0,0,5,null,ink,3,j%2?2.5:1);E(0,0,5,null,j%2?gold:'#af7551',1.3,j%2?2.5:1);
   });
 }
 function anchor(x,y,a,s){
   place(x,y,a,()=>{
     P('M-4 -5H4L3 25L12 20L9 17L21 13L19 26L16 24L0 35L-16 24L-19 26L-21 13L-9 17L-12 20L-3 25Z',H(-16,15,iron),ink,2.6,[-22,-7,44,44]);
     L('M-17 16L-15 21L0 31L14 21L18 16M0 3V25',gold,1.45);
     segment(-12,6,12,6,3.4,copper);E(0,-3,5,null,ink,5);E(0,-3,5,null,gold,2);
   },s);
 }
 // Feet are riveted pontoons wrapped around independent paddle wheels.
 for(let s of [-1,1]){
   place(s*(58+17*sink+8*drag),-25+4*sink-.8*settle,s*.068*sink,()=>{
     P('M-48 -9L-36 -21H29L45 -6L52 14L43 22H-49L-56 14Z',V(-19,21,teal),ink,3,[-56,-23,110,48]);
     for(let k=-3;k<4;k++){
       const a=k*13;
       P(`M${a-6} 11l2 -3h10l2 12h-14Z`,V(6,20,iron),ink,1.25);
       L('M'+(a-3)+' 17h7','#ad8c77',1.3);
     }
     gear(-24,-3,16,clock*.28+p-motion(c).travel/16+s*(1.32*sink+.33*drag),copper);gear(24,-3,16,clock*.28+p-motion(c).travel/16+s*(1.32*sink+.33*drag),copper);
     segment(-22,-3,21,-3,5.6,copper);
   });
 }
 place(surge,lift,list,()=>{
   // The crane breaks at its bearing. The hook stays vertical under its
   // own weight; the chain pays out until its flukes hit the board.
   const hinge=.62*bow+.2*nod-.105*shock+.05*settle;
   const ax=127+7*roll+11*p,ay=-108-11*p;
   c.save();c.translate(54,-98);c.rotate(hinge);c.translate(-54,98);
   const drop=52*lag*lag;
   const hookX=ax-6*roll-10*(p-lag),hookY=ay+25+drop;
   L(`M18 -121L72 -186L${ax} ${ay-26}L47 -111M72 -181L51 -97`,ink,4);
   L(`M18 -121L72 -186L${ax} ${ay-26}L47 -111M72 -181L51 -97`,'#b67c55',1.4);
   P('M39 -84L46 -140L71 -186L83 -177L70 -80Z',H(40,80,copper),ink,2.6,[38,-186,52,115]);
   P('M51 -98L54 -140L71 -172L65 -97Z','#291d31',ink,1.5);
   L('M49 -109L65 -120L54 -135L68 -143L62 -153L71 -164',gold,1.7);
   segment(69,-179,ax,ay-26,6,copper);hub(71,-179,7,fire);hub(ax,ay-26,7,fire);
   c.restore();
   const cableX=54+(ax-54)*cos(hinge)-(ay+78)*sin(hinge);
   const cableY=-98+(ax-54)*sin(hinge)+(ay+78)*cos(hinge);
   const hookSwing=sin(age*9)*Math.exp(-1.4*age);
   const ux=hookX+18*hookSwing+18*slip;
   const stop=(-44-lift-ux*sin(list))/cos(list);
   const uy=hookY+(stop-hookY)*sink-4*settle;
   chain(cableX,cableY,ux,uy,Math.max(5,Math.round(hypot(ux-cableX,uy-cableY)/6.65)));
   anchor(ux,uy,.25*roll+.21*(lag-p)+.36*hookSwing-list,1.19);
   if(lag>.89){const w=(lag-.89)/.11;light(hookX,hookY+38,23*w,foam);
     for(let k=-2;k<=2;k++){const q=(t*2+k*1.52+8)%1;
     dot(hookX+12*k*q,hookY+37-12*q*Math.abs(k),w*(1-q)*2.4,foam)}}
   // Two stacks, with soot and free sparks.
   for(let j=1;j>=0;j--)place(j*26-3,-135+13*j,(.13+.1*shock)+(j?.98:-.84)*(j?nod:bow),()=>{
     for(let k=0;k<8;k++){
       const u=(t*.52+k/8)%1,dx=8*u+u*18*sin(k*.9+t)+slip*u*12;
       const pressure=1+2*sink-2.7*drag;
       E(dx,-43-(11+15*pressure*slip)*u,3+(4+5*slip)*u,'rgba(19,16,37,'+((.42-.4*u)*(1-.73*drag))+')',null);
       if(age<1.3)dot(dx+3,-43-u*13,.95,fire);
     }
     P('M-10 18L-11 -43H10L12 18Z',H(-11,11,iron),ink,2.1,[-12,-44,24,64]);
     P('M-11 -32H10V-14H-11Z',H(-11,10,['#731b28','#df282b','#7e1723']));
     trim('M-13 -42H12M-10 -31H10M-10 -15H11');
     for(let m=-6;m<=6;m+=4)L('M'+m+' -28l-1 9',ink,1.65);
   });
   // Ferry bridge and running light.
   L('M-67 -145V-188',ink,4);L('M-67 -145V-188',gold,1.7);
   segment(-80,-176,-49,-176,3.1,iron);lens(-80,-176,2.6,foam);lens(-49,-176,2.6,fire);
   L('M-117 -126L-67 -186L-31 -147',ink,3);L('M-117 -126L-67 -186L-31 -147',gold,.85);
   lens(-67,-189,3,fire);
   P('M-110 -151L-91 -161H-49L-24 -144L-17 -105L-108 -106Z',V(-162,-105,bone),ink,3,[-114,-163,110,64]);
   P('M-115 -148L-108 -155L-35 -153L-26 -147L-26 -142L-115 -143Z',V(-155,-142,copper),ink,2);
   P('M-109 -141L-28 -140L-23 -124L-110 -120Z',H(-107,-23,['#142337','#247c83','#112738']),ink,2);
   for(let k=0;k<6;k++)place(-106+13.4*k,-139,-.035,()=>{
      L('M1 0V15',ink,3.4);L('M2 0V15','#ecb97a',1.1);
      L('M5 6L9 2M5 11L11 5',k===1||k===3?foam:'#609c9c',1.2);
   });
   L('M-111 -150H-78M-73 -150H-37M-103 -117L-34 -119','#f3cea2',1.3);
   for(let j=0;j<7;j++)bolt(-112+12*j,-146,1.05);
   trim('M-114 -116L-18 -121');hub(-95,-153,7,foam);
   // Aged pressure hull, copper bands and a hatch.
   P('M-114 -98Q-87 -119 -26 -118L20 -134L58 -127L87 -96L113 -91L98 -42L83 -30H-60Z',G(0,-135,15,-31,teal),ink,3.1,[-114,-136,230,110]);
   P('M-24 -114L12 -127L50 -121L70 -110L19 -117L-6 -104Z','#122134b7',null);
   L('M-22 -113L17 -129L54 -124L77 -103M-10 -113L19 -125L46 -122','#ffc48eab',1.01);
   for(let j=0;j<8;j++)bolt(-14+10*j,-112-12*sin(j*.45),1.5);
   P('M-7 -104L31 -116L89 -93L106 -88L90 -58L15 -57Z',H(-4,103,iron),ink,2.6,[-10,-118,120,66]);
   P('M-6 -77L31 -92L108 -82L93 -43L80 -40H-26Z',V(-91,-39,copper),ink,2.7,[-30,-95,140,62]);
   for(let j=0;j<5;j++){
     const m=26+15*j;
     P(`M${m} -81l10 1l-6 14h-9Z`,ink,'#e69554',1.2);
     L('M'+(m+2)+' -78l-3 9',j%2?fire:gold,1.6);
     bolt(m-4,-55,2);
   }
   for(let j=0;j<3;j++)hub(23+j*16,-110+j*5,6.9,foam);
   if(window.RainMortalSkins?.loaded){
     c.save();
     c.clip(outline('M-26 -114Q14 -130 55 -118L88 -96L111 -89L99 -46L83 -31H-33Z'));
     RainMortalSkins.foundry(c,4,41,-77,147,91,.035*roll);
     c.restore();
   }
   gear(3,-68,29,-.21*clock-p-3.35*sink-.6*drag,copper);E(3,-68,17,H(-14,20,teal),ink,2);
   hub(3,-68,10,fire);light(3,-68,16,fire);
   segment(7,-43,77,-38,6,iron);
   chain(13,-63,83,-56,10);
   anchor(68,-72,-.17+.09*roll,.94);
   // Articulated furnace jaws.
   const yaw=-10*p-5*sink+5*settle;
   place(-11+yaw,-64,-.02-.03*roll-.198*p-.19*slip+.31*bow,()=>{
     P('M-110 -6L-33 -10L-11 -27L9 2L-22 25L-103 20L-119 7Z',V(-13,22,teal),ink,3.2,[-120,-30,130,60]);
     for(let i=0;i<7;i++){
      const x=-107+i*12;
      P(`M${x} 4l4 ${-13-(i%3)*3}l8 14Z`,H(x,x+11,bone),ink,1.35);
      bolt(x+6,12,1.35);
     }
     trim('M-116 8L-101 17L-27 21L-9 11');
     L('M-103 7L-29 10','#8b472c',3);
   });
   place(yaw,-2*p+6*bow,0,()=>{
    P('M-126 -93L-107 -116L-46 -123L-18 -108L-5 -79L-31 -65L-119 -67L-136 -75Z',V(-119,-67,copper),ink,3.2,[-137,-125,135,62]);
    for(let j=0;j<8;j++){
     const b=-128+j*11.7;
     P(`M${b} -72l5 ${13+5*(j%3===0)}l8 -14Z`,H(b,b+12,bone),ink,1.5);
    }
    P('M-122 -95L-89 -105L-39 -105L-77 -79L-127 -84Z',H(-122,-37,iron),ink,2);
    P('M-111 -99L-82 -101L-55 -100L-91 -86L-113 -89Z',ink,'#ea9357',1.05);
    beam('M-106 -95L-90 -93L-71 -98',fire,3.2);lens(-97,-94,4.9,fire);
    light(-95,-93,15+p*8,fire);
    P('M-135 -84L-112 -79L-32 -81L-42 -66L-127 -69L-137 -75Z',V(-85,-67,teal),ink,2.4,[-138,-85,110,20]);
    for(let k=0;k<7;k++)bolt(-118+11*k,-74,1.8);
    trim('M-124 -104L-84 -111L-40 -108');
    L('M-107 -111L-63 -118L-27 -109L-19 -95','#ffd5a0',.91);
    for(let j=0;j<5;j++)bolt(-96+12*j,-112-3*sin(j*.7),1.3);
    for(let j=0;j<3;j++)L('M'+(-59+j*6)+' -94l-6 8',ink,2.2);
   });
   hub(-28+yaw,-75,13,fire);
   segment(-25+yaw,-70,-14,-39,6.2,copper);hub(-15,-39,6);
   chain(69,-92,68,-74,3);
   // Steam bleeds from the stripped pressure wheel, then fades.
   if(last&&age>.4&&age<2.2){
     c.save();
     const fade=Math.min(1,(age-.4)*6,(2.2-age)*2.6);
     for(let j=0;j<7;j++){
       const u=((age-.4)*.86+j/7)%1;
       c.globalAlpha=fade*(1-u)*.21;
       E(10-58*u-9*u*sin(j*2+age*5),-69-52*u*u-6*sin(j),3+15*u,'#bcece5',null);
     }
     c.restore();
   }
   if(p>.05){
    light(-118,-61,21*p,fire);
    for(let i=0;i<7;i++)dot(-127-21*((i/7+2*t)%1),-58+sin(7*i+4*t)*7,1.25*p,gold);
   }
 });
});

// Leyla. The host's voice animates the faceplate and the folds of her speaker cape.
art(4,({t,p,lag,c,place,G,H,V,P,L,E,dot,trim,light,beam,lens,bolt,hub,segment,gear})=>{
 const last=motion(c).options.last;
 const {shock=0,sink=0,nod=0,bow=0,slip=0,age=0,hem:train=0}=last||{};
 const quiet=last?Math.min(1,age*2.7):0;
 const talk=(.5+.31*sin(t*10)+.19*cos(t*17))*(1-quiet),w=sin(t*2.3),v=cos(t*2.3),blue='#457cff';
 const x=-8*p+1.5*v+12*shock+14*sink-3*bow,y=2*w+4*p+42*sink;
 const drift=.18*shock-.64*bow-.06*nod;
 // Her last note cracks. The stage hand loses the beat, the three
 // horns fold one after the next, then the microphone rolls clear.
 const micDrop=last&&window.RainFall?.loose(last.time,.11,.62,24);
 const fall=micDrop?.u||0;
 const mx0=-68-27*p+2*v+9*shock,my0=-134+3*w-6*p+15*quiet;
 const mx=mx0+(-103-mx0)*(micDrop?.x||0),my=my0+(-17-my0)*(micDrop?.y||0)-(micDrop?.lift||0);
 const hip=(dx,dy)=>[x+dx*cos(drift)-(dy+79)*sin(drift),y-79+dx*sin(drift)+(dy+79)*cos(drift)];
 // Mirrored brass heels.
 for(let s of [1,-1]){
   const f=step(c,s,24),w=motion(c).walk;
   const k=(s===1?10+7*p:-19-8*p)*(1-.54*w)+f.knee-(s===1?-5:11)*sink;
   const b=(s===1?30+5*p:-14-7*p)*(1-.66*w)+f.x+(s===1?26:-21)*sink;
   const knee=-44-f.up+sink*(s===1?34:4),toe=-5+f.y-(s===1?7:0)*shock;
   if(window.RainMortalSkins?.loaded){
     RainMortalSkins.bone(c,0,x+s*9,-79+y,k,knee,22,.2,.15);
   }else segment(x+s*9,-79+y,k,knee,8,s===1?hot:cobalt);
   place(b,toe,f.roll+(s===1?.59:.04)*sink,()=>{
     P('M-7 -9L3 -10L6 3H3L0 -2L-8 3H-21L-20 0Z',V(-9,3,cobalt),ink,1.9);
     trim('M-19 2H-8L1 -3L4 2',1.5);
   });
   if(window.RainMortalSkins?.loaded){
     RainMortalSkins.bone(c,1,k,knee+1,b-2,toe-5,21,.14,.18);
   }else segment(k,knee+1,b-3,toe-6,7.5,cobalt);
   hub(k,knee,6,pink);
   beam(`M${k-4} ${knee+5}L${b-6} ${toe-9}`,s===1?pink:ice,1.15);
 }
 // The vintage loudspeakers pivot on their arms and face the audience.
 function horn(x,y,a,scale){
   place(x,y,a,()=>{
     if(window.RainMortalSkins?.loaded){
       RainMortalSkins.foundry(c,2,0,0,64,59);
       E(21,0,8,V(-16,16,cobalt),blue,1.25,17);
       E(20,0,5,V(-11,10,hot),ink,1.35,11);
       lens(19,0,2.7+1.4*talk,pink);
     }else{
     P('M-29 -5L-10 -9L12 -24V24L-10 9L-29 5Z',V(-19,19,cobalt));
     trim('M-26 -6L-12 -9L6 -20M-26 6L-11 9L6 19',2);
     E(12,0,16,H(-4,28,hot),ink,2.5,25);
     E(12,0,13,'#130f2c',gold,1.3,21);
     E(12,0,10,V(-16,16,cobalt),blue,1.3,16);
     E(11,0,6,V(-11,10,hot),ink,1.5,11);
     lens(11,0,2.7+1.4*talk,pink);
     }
     if(p>.05)beam(`M27 -15Q${29+12*p} 0 27 15`,pink,p*1.45);
   },scale);
 }
 place(x,y,0,()=>{
   c.translate(0,-79);c.rotate(drift);c.translate(0,79);
   for(let j=0;j<3;j++){
     const echo=p+(lag-p)*j*.5;
     const u=Math.max(0,Math.min(1,(age-j*.115)/.63)),tip=u*u*(3-2*u);
     const xx=78+24*echo-12*Math.abs(j-1)+6*sin(t*2+j)+22*tip;
     const yy=-167+j*43+3*w+tip*(35-j*14);
     const q=(j-1)*(.65+.22*echo)+1.26*tip-.11*shock;
     const d=`M17 -121Q${xx-55} ${yy-20*(j-1)} ${xx-12} ${yy}`;
     L(d,ink,10);L(d,'#3744b4',7);L(d,'#f46da6',1.2);
     horn(xx,yy,q,j===1?1.08:.81);
   }
   // Tuxedo train in interleaved fuchsia satin, wired with a graphic equalizer.
   place(14,-95,-.08*w-.37*p-.29*slip+.36*train,()=>{
    P('M-19 -5Q8 -30 25 -16L44 28L76 61L44 58L50 73Q6 59 -19 -5Z',G(-12,6,68,51,cobalt),ink,2.7,[-21,-22,100,100]);
    P('M-8 3Q30 26 66 56L41 49L46 67Q5 39 -8 3Z',G(-4,5,51,60,hot),ink,1.4,[-10,3,82,69]);
    trim('M-9 3Q12 50 47 70L42 54L71 59L43 31L22 -13');
    for(let i=0;i<11;i++){
      const m=12+i*3.2,b=25+2.4*i;
      beam(`M${m} ${b}l-3 ${-5-10*(.5+.5*cos(t*6+i))}`,i%3?pink:ice,1.05);
    }
   });
   // Right hand cues the broadcast.
   const u=54+21*p-12*quiet-11*bow,r=-93+24*p+4*w-20*shock+24*quiet;
   if(window.RainMortalSkins?.loaded){
     RainMortalSkins.arm(c,15,-123,u,r,33,1.58,0,-1);
   }else{
     segment(18,-126,41,-100,7.1,cobalt);hub(41,-100,6,pink);
     segment(41,-100,u,r,5.4,hot);
   }
   place(u,r,-.4+.83*p+1.3*slip,()=>{
    // A fan of fingers and a velvet cuff. The hand conducts, leading
    // the elbow for the held note and relaxing after the broadcast.
    P('M-6 -5L3 -7L9 -6L12 -2L10 4L4 6L-5 4Z',V(-7,6,cobalt),ink,1.6);
    P('M-7 -6L-3 -8L0 5L-5 6Z',V(-7,6,brass),ink,1.2);
    L('M-4 -6L-2 3',pink,1);
    place(3,-4,-.62-.31*p,()=>{
      P('M-2 -1L3 -4L9 -4L10 -2L6 -1L3 2Z',V(-4,2,hot),ink,1.06);
      L('M2 -3L8 -3',pearl,.64);
    });
    for(let j=3;j>=0;j--){
      const n=[1,1.06,.9,.68][j];
      place(8+j*.28,-5+2.67*j,-.31+.18*j+.21*sin(.6*j+2*t)-.27*p*(1-j*.35),()=>{
        P('M-1 -1L4 -1.8L9 -1.7L12 -1L13 0L11 1L5 1.2L1 2Z',V(-2,2,j%2?brass:bone),ink,.95);
        L('M4 -1L5 1M8 -1L9 .75','#713944',.73);
        L('M1 -1L3 -1.3M6 -1.2H8',pearl,.6);
      },n);
    }
    hub(4,-.8,3.4,pink);
   });
   const z=window.RainMortalSkins;
   if(z?.loaded){
     z.coat(c,'4',19,-123,123,-.085*p+.022*w,.035*w-.08*p-.19*nod,1,!!last);
     // Receiver on her collar, and a pair of indicator needles that
     // articulate with the voice even with particles switched off.
     for(let k=0;k<6;k++){
       const x=-7+2.7*k,y=-94;
       L('M'+x+' '+y+' v'+(-1-talk*(3+2*sin(5*t+k))),k===3?pink:ice,1.24);
     }
     L('M18 -134L27 -165M22 -133L37 -154',ink,2);
     lens(27,-165,2.6,pink);lens(37,-154,2.6,ice);
     hub(17,-123,5.8,pink);
   }else{
     P('M-21 -133H23L16 -91L24 -78H-19Z',H(-21,23,cobalt));
     E(-5,-151,21,H(-21,15,hot),ink,1.9,27);hub(-16,-151,4);
   }
 });
 // Braided signal cable and the singer's arm.
 const tilt=-.17+.24*p-1.35*fall+.24*(micDrop?.hop||0);
 const [sx,sy]=hip(18,-123);
 const held=last?Math.min(1,fall*2.7):0;
 const open=held*held*(3-2*held);
 const gx=(mx-31*sin(tilt))*(1-open)+(sx-46+13*bow)*open;
 const gy=(my+31*cos(tilt))*(1-open)+(sy+48+5*nod)*open;
 const cable=`M${mx-40*sin(tilt)} ${my+40*cos(tilt)}C-79 14 -36 -1 11 -28Q42 -47 21 -83`;
 if(!motion(c).options.taut){L(cable,ink,4.2);L(cable,'#ee5da7',1.2)}
 if(window.RainMortalSkins?.loaded){
   RainMortalSkins.arm(c,sx,sy,gx,gy,48,1.78);
   RainMortalSkins.pin(c,sx+1,sy+1,5.5,pink);
 }else segment(sx,sy,gx,gy,6,hot);
 place(mx,my,tilt,()=>{
   P('M-4 8V42H4V8Z',H(-4,4,brass));
   P('M-13 -8Q-13 -19 0 -19Q13 -19 13 -8V7Q12 18 0 18Q-13 18 -13 7Z',H(-13,13,bone),ink,2.35);
   for(let k=0;k<7;k++){
    const r=9.8-Math.abs(k-3)*.7;L(`M${-r} ${-12+k*4}H${r}`,ink,2.3);
   }
   trim('M-15 -4V11Q-14 21 0 21Q14 21 15 11V-4M0 -16V15',2.7);
   lens(0,0,3,pink);hub(14,1,4,ice);
   c.save();c.globalAlpha*=1-quiet;
   for(let k=0;k<3;k++){
    const a=19+9*k+talk*2;
    beam(`M${-a} ${-7-k*5}Q${-a-8-k*3} 0 ${-a} ${7+k*5}`,k===1?ice:pink,1+talk*.6+p*.5);
   }
   c.restore();
 });
 place(gx,gy,tilt*(1-open)-.7*open,()=>{
   c.translate(0,-31);
   P('M-6 26L2 23L11 27L12 33L7 39L-4 38L-8 32Z',H(-7,9,cobalt),ink,1.65);
   trim('M9 26L11 32L7 37',1.4);
   for(let j=0;j<4;j++)place(-.4,26.8+3*j,-.12+.07*j,()=>{
     P('M-5 -1.6L2 -1.8L4 -1L4 .8L1 1.7L-5 1.4L-6 .6L-6 -1Z',H(-6,4,brass),ink,1.04);
     L('M-4 -1H1',pearl,.84);
   },1-.05*j);
   P('M6 33L2 31L-1 27L2 25L7 27L9 30Z',V(25,32,hot),ink,1.07);
   L('M2 26L6 28L7 30',pearl,.86);
   lens(6,34,1.42,pink);
 });
});

// Balat patrol: the spool carrier runs low; the needle fencer stands tall.
art('2a',({t,p,c,place,H,V,P,L,E,dot,trim,light,beam,lens,bolt,hub,segment,gear,tulip})=>{
 const f=sin(4*t),x=-6*p,y=-41+1.3*f+4*p;
 for(let i=0;i<4;i++){
   const s=i%2?1:-1,leg=step(c,s,11,i>1?.5:0),a=s*(22+9*(i>1))+leg.knee,b=-31+(i>1?6:0)+sin(i+t*3)*2-leg.up,z=s*(18+17*(i>1)+8*p)+leg.x;
   segment(x+s*8,y,a,b,4.3,plum);segment(a,b,z,-5+leg.y,3.5,bone);hub(a,b,4.3);
   P(`M${z-3} ${-8+leg.y}l7 1l${5*s} 5h-12Z`,gold,ink,1.6);
 }
 place(x,y,0,()=>{
   P('M-21 -17Q-8 -23 23 -14L24 4L10 14H-17L-27 1Z',H(-27,24,plum),ink,2.1,[-30,-22,60,36]);trim('M-21 5L-14 10H13L21 4',1.6);
   place(12,-24,-.41+.13*f-.17*p,()=>{
     P('M-15 -22H16V18H-15Z',H(-15,16,['#631336','#ef1b41','#ff796f','#b81343','#550f29']));
     for(let j=0;j<17;j++)L(`M-15 ${-19+2*j}l30 ${j%2?2:-1}`,j%3?'#830b36':'#ffd289',.68);
     for(let s of [-1,1])place(0,s*20,0,()=>{
       P('M-20 -3H20V3H-20Z',H(-20,20,brass),ink,1.75);
       L('M-16 -1H16',pearl,.87);
     });
     E(0,-23,18,H(-19,19,iron),ink,1.85,5);E(0,-24,6,gold,ink,1.45,2);
     for(let j=0;j<3;j++)bolt(14*cos(j*2.1+t*4),-23+3*sin(j*2.1+t*4),1.3);
   });
   const h=-35-p*15;
   beam(`M23 -20Q39 33 ${h} 9Q-49 -17 -15 -25`,red,1.4);
   P('M-34 -10L-23 -28L-9 -23L-4 -9L-14 1L-29 -1Z',H(-34,-5,bone));
   P('M-33 -15L-14 -14L-18 -7L-34 -6Z',ink,ink,1);lens(-27,-11,3);hub(-10,-13,5);
   segment(-6,2,h,7,5,plum);hub(h,7,5);
   L(`M${h} 6l-7 -7M${h} 7l-9 4`,gold,1.6);tulip(6,5,-.15,.6);
 });
});
art('2b',({t,p,c,place,H,V,P,L,E,dot,trim,beam,lens,bolt,hub,segment,needle,legs})=>{
 const f=sin(2.7*t),x=-8*p,y=-45+1.7*f+5*p;
 legs(x,y,13+7*p,plum,3.9);
 place(x,y,-p*.16,()=>{
   P(`M4 -23L22 -6L${36+5*f} 21L14 13L18 20L-9 6Z`,V(-26,21,plum),ink,2.1,[-13,-25,65,50]);
   trim(`M9 -19L${33+5*f} 18L14 10`,1.45);
   for(let i=0;i<4;i++)needle(9,-16,-1.11+i*.26,37);
   P('M-20 -19L-12 -27L9 -25L11 -12L6 -4L14 5L-17 7L-12 -4Z',H(-17,13,plum),ink,2.1,[-24,-32,42,41]);
   trim('M-15 -19L4 -5M6 -20L-10 -5M-14 4L9 2',1.6);
   place(-7,-33,.1*f,()=>{
    P('M-13 -5L-8 -14L7 -13L13 -5L4 5L-11 11L-16 1Z',H(-16,12,bone));
    L('M-15 -2L-2 -3L-9 3H-14Z',ink,2.2);
    beam('M-13 0L-7 -1',red,1.4);
    P('M-18 -8L5 -22L13 -6Z',H(-18,13,plum));trim('M-17 -8L11 -6',1.45);hub(8,0,4);
   });
   segment(6,-17,10,-4,4.6,plum);hub(10,-4,4);
   const h=-10-9*p;
   segment(9,-4,h,-7,4.2,bone);
   place(h,-7,motion(c).options.aim==null?.6+.13*f-.47*p:motion(c).options.aim+.16*p,()=>{
     needle(-3,0,PI,29);
     beam('M15 -14Q29 -3 1 0',red,1.07);
     E(-3,0,3,V(-7,7,brass),ink,1.6,8);hub(2,0,4);
   });
 });
});

// Golden Horn: pneumatic riveter and the breaker with a salvage magnet.
art('3a',({t,p,c,place,H,V,P,L,E,dot,trim,light,beam,lens,bolt,hub,segment,gear,legs})=>{
 const flame='#ff631f',x=-4*p,z=-39+1.4*sin(4*t)+2*p;
 legs(x,z,18+4*p,copper,6.4);
 place(x,z,-p*.07,()=>{
   place(20,-16,.22,()=>{
    P('M-8 -22Q0 -32 8 -22L10 15L-8 18Z',H(-8,10,teal));
    trim('M-9 -16H9M-8 8H9',1.5);
    E(1,-28,4,H(-2,4,brass));L('M2 -28Q17 -33 13 -7',ink,3.4);
   });
   P('M-22 -19L-10 -29L17 -23L23 1L14 12H-18Z',H(-21,22,copper),ink,2.1,[-25,-31,53,45]);
   P('M-16 -4L17 -10L17 7H-15Z',V(-10,7,iron));
   for(let j=0;j<4;j++)bolt(-13+9*j,4,1.6);
   place(-12,-33,-.08-.13*p,()=>{
    P('M-15 -10L-8 -19L7 -19L15 -14L16 8L7 20L-12 14Z',H(-15,14,copper),ink,2.1,[-25,-31,53,55]);
    P('M-18 -9L-3 -12L9 -6L6 14L-13 11Z',H(-18,9,teal));
    P('M-17 -6H3V2H-16Z',ink,gold,1);
    beam('M-15 -2H0',flame,1.9);
    for(let j=0;j<4;j++)L(`M${-10+j*3} 5v4`,ink,1.45);
    hub(12,-1,5.2,flame);
    P('M-20 -10L-13 -19L6 -22L18 -13L18 -9Z',V(-23,-9,copper));
    trim('M-20 -10H17',1.6);
   });
   segment(15,-19,7,-5,8,teal);hub(14,-19,8,flame);
   place(-11-8*p,-5,motion(c).options.aim==null?.1*sin(t*4)-p*.17:motion(c).options.aim+.07*p,()=>{
     P('M-26 -7H4L19 -2L16 10H-26Z',V(-8,10,iron));
     P('M-33 -5H-17V6H-33Z',V(-5,6,copper));
     L('M-36 0H-28',ink,5.6);L('M-36 0H-28',gold,2.1);
     if(p>.04){light(-36,0,9*p,flame);beam('M-36 0l-6 -4M-36 0l-5 5',flame,1.3*p)}
     gear(5,2,9,t*2+p,copper);trim('M-15 -6V9M-10 -6V9',1.35);
   });
 });
});
art('3b',({t,p,c,place,H,V,P,L,E,dot,trim,light,beam,lens,bolt,hub,segment,gear})=>{
 const w=sin(t*3),x=-8*p,y=-39+w*1.7;
 for(let j=0;j<3;j++){
   const z=-27+j*23;
   gear(z,-13,j===1?11:12,t*.6+1.3*p-motion(c).travel/11.5,copper);
 }
 P('M-39 -16L-24 -30L16 -34L35 -15H-38Z',V(-34,-15,teal));
 trim('M-36 -16H33',1.7);
 place(x,y,0,()=>{
   gear(25,-17,14,-t*.6,iron);
   for(let j=0;j<3;j++)place(19+6*j,-8+j*2,.1+.35*j,()=>{
      segment(0,0,0,-34+j*4,4.4,j%2?teal:copper);bolt(0,-24,1.7);
   });
   P('M-15 -15H22L45 -26L34 9L8 18L-16 10Z',H(-15,43,copper),ink,2.1,[-16,-31,65,55]);
   for(let j=0;j<4;j++)L(`M${9*j+7} -10l-4 17`,ink,3.5);
   P('M-26 -10L-11 -27L5 -19L3 0L-20 3Z',H(-24,4,teal));
   E(-15,-12,9,H(-24,-6,brass));lens(-17,-12,5,ice);
   const h=-27+4*w-8*p,q=-50+23*p;
   segment(11,-3,4,-50,6,teal);hub(4,-50,6,ice);
   segment(4,-50,h,q,5,copper);hub(h,q,5.2,ice);
   gear(10,-2,10,-t+p*2,teal);
   L(`M${h} ${q+4}v13`,ink,5);L(`M${h} ${q+4}v13`,gold,1.3);
   place(h,q+21,.19*w-.39*p,()=>{
     P('M-12 8V-4Q0 -18 12 -4V8H5V-2Q0 -9 -5 -2V8Z',H(-12,12,['#932531','#fa5f43','#b6362d']));
     for(let s of [-1,1]){
       L('M'+(s*9)+' 5v4',ice,5.8);
       light(9*s,9,6+4*p,ice);
       place(10*s,17+3*w-4*p,s*t,()=>bolt(0,0,3));
     }
   });
 });
});

// Istiklal: the last tram's inspector and a travelling film projector.
art('4a',({t,p,place,H,V,P,L,E,dot,trim,beam,lens,bolt,hub,segment,legs})=>{
 const x=-6*p,y=-44+1.6*sin(3*t)+3*p;
 legs(x,y,11+7*p,cobalt,4.2);
 place(x,y,-.1*p,()=>{
   P('M-14 -26L13 -27L16 -19L9 -5L20 12L-17 7L-11 -4L-20 -19Z',H(-19,19,cobalt),ink,2.1,[-24,-30,48,42]);
   trim('M-14 -23L6 -8L1 -1L-16 -20M-12 -6L11 -5M-13 5L17 10',1.5);
   L('M10 -24L-10 -3',ink,6);L('M10 -24L-10 -3','#b35b47',3.7);
   for(let i=0;i<3;i++)bolt(-2+i*4,-17,1.3);
   // Ticket chute and strip of stiff punched stock.
   place(11,-6,-.42+.06*sin(t*3),()=>{
    P('M-10 -5L8 -8L12 6L-8 8Z',V(-8,8,brass));L('M-2 -1H9',ink,2.8);
    for(let i=0;i<3;i++)place(5+i*9,-.7+i*5,i*.28+.15*sin(t*5+i),()=>{
      P('M-1 0H11V8H-1Z',pearl,ink,1);
      L('M1 2H9M1 4H6','#a14543',.8);dot(8,6,1.1,'#4b2138');
    });
   });
   place(-7,-34,-.055*sin(t*3),()=>{
     P('M-12 -8H10L8 8L-8 12L-14 4Z',H(-14,9,iron));
     P('M-15 -3L4 -6L0 1L-13 4Z',ink);beam('M-12 1L-2 -2',pink,1.5);
     L('M-9 5L-1 3M-8 8L-2 6',gold,1.1);hub(8,-1,4);
     P('M-14 -7L-21 -17L-14 -23L14 -22L17 -14L11 -8L-11 -3L-23 -5Z',V(-23,-3,cobalt));
     trim('M-17 -11L11 -14M-22 -5L-14 -8L10 -11',1.55);
     P('M-8 -18L-4 -21L0 -18L-4 -14Z',gold,ink,1.1);
   });
   const h=-21-16*p;
   segment(9,-21,8,-8,5.3,cobalt);hub(10,-21,5,pink);
   segment(9,-8,h,-14,5.2,cobalt);
   place(h,-14,.28-.25*p,()=>{
     for(let s of [1,-1])place(0,0,s*(.45-.35*p),()=>{
       P('M3 -3H-18V5L-14 0H2Z',V(-3,2,brass),ink,1.5);
     });
     hub(0,0,5.4,pink);
   });
 });
});
art('4b',({t,p,c,place,H,V,P,L,E,dot,trim,light,beam,lens,bolt,hub,segment})=>{
 const x=-2*p,y=-55+sin(3*t)*1.6+3*p;
 for(let i of [0,1,-1]){
    const f=step(c,1,11.5,(i+1)/3),h=i*(26+6*p)+f.x;
    segment(x+4,y+10,h*.62+2,-20-f.up,3.8,i?cobalt:iron);
    segment(h*.62+2,-20-f.up,h,-5+f.y,3.25,i?cobalt:iron);
    segment(h-6,-4+f.y,h+5,-4+f.y,2.65,brass);
    hub(h*.62+2,-20-f.up,3.6,pink);
 }
 place(x,y,.065*sin(t*2)-.14*p,()=>{
   function reel(x,y,r,a){
     place(x,y,a,()=>{
       E(0,0,r,H(-r,r,brass),ink,2);E(0,0,r*.84,V(-r,r,iron),gold,.92);
       for(let i=0;i<5;i++){
         let u=i*2*PI/5;E(cos(u)*r*.55,sin(u)*r*.55,r*.19,ink,'#db9857',.64);
       }
       hub(0,0,r*.24,pink);
     });
   }
   reel(19,-27,16,t*2.9);reel(-10,-24,13,t*3.6);
   L('M16 -39L-12 -34',ink,2);L('M16 -39L-12 -34','#ffddbc',.73);
   P('M-21 -10L22 -15L32 -8L28 12L4 18L-18 11Z',V(-15,16,cobalt),ink,2.1,[-24,-16,60,36]);
   trim('M-15 9L8 14L26 10M-16 -9L22 -12',1.7);
   for(let i=0;i<4;i++)L(`M${12+4*i} -6l-2 10`,ink,2.4);
   hub(0,1,9,pink);
   P('M-14 -6L-33 -13V12L-14 6Z',V(-12,12,brass));
   E(-33,0,6,H(-39,-28,iron),ink,2,14);E(-35,0,3,pink,ink,1,10);
   light(-36,0,12+7*p,pink);
   const h=12+13*p;
   P(`M-36 -6L-60 ${-h}V${h}L-36 6Z`,H(-60,-36,['#ff217800','#fa4a9185','#fff3ddab']),null);
   for(let j=-1;j<2;j++)L(`M-37 ${j*6}L-59 ${h*j}`,'#ffcce176',.65+1.3*p);
 });
});

})();

// Personal studies for the northern shore. Local paths, no atlas dependencies.
(()=>{
'use strict';
const draft=window.RainMortalPoses||(window.RainMortalPoses={}), {sin,cos,PI,hypot,atan2}=Math;
const step=(c,...v)=>window.RainMortalArt.foot(c,...v),motion=c=>window.RainMortalArt.motion(c);
const ink='#0a1121',navy='#15243d',steel='#617898',frost='#d5f4ff',ice='#6dedff',
 gold='#df9a4c',sun='#ffe096',coal='#08131d',sea='#0c625f',jade='#3ef9c5';
const paths=new Map();
function pen(c){
 c.save();c.lineJoin='round';c.lineCap='round';
 function p(d){let shape=paths.get(d);if(!shape){shape=new Path2D(d);if(paths.size<900&&!/\.\d{4}/.test(d))paths.set(d,shape)}return shape}
 function l(d,h=ink,w=1.3){c.strokeStyle=h;c.lineWidth=w;c.stroke(p(d))}
 function f(d,h,b=ink,w=2.5){c.fillStyle=h;c.fill(p(d));if(b)l(d,b,w)}
 function at(x,y,a,fn,s=1,v=s){c.save();c.translate(x,y);c.rotate(a);c.scale(s,v);fn();c.restore()}
 function dot(x,y,r,h,b=null,w=1){c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=h;c.fill();if(b){c.strokeStyle=b;c.lineWidth=w;c.stroke()}}
 function g(x,y,a,b,...colors){let h=c.createLinearGradient(x,y,a,b);colors.forEach((col,i)=>h.addColorStop(i/(colors.length-1),col));return h}
 function halo(x,y,r,col){let h=c.createRadialGradient(x,y,0,x,y,r);h.addColorStop(0,col+'aa');h.addColorStop(1,col+'00');dot(x,y,r,h)}
 function pin(x,y,r,h=ice){dot(x,y,r,navy,ink,1.8);dot(x,y,r*.72,steel,frost,.7);dot(x,y,r*.51,ink);dot(x,y,r*.31,h);dot(x-r*.23,y-r*.3,.7,'white')}
 function line(x,y,u,v,h,w){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=h;c.stroke()}
 function limb(x,y,u,v,r,h,trim){
  let z=hypot(u-x,v-y);at(x,y,atan2(v-y,u-x),()=>{
   const a=z*.68;
   line(0,0,z,0,ink,r*1.8+3);line(0,0,z,0,h,r*1.8);
   line(1,-r*.55,a,-r*.55,trim,1.5);line(a,-r*.8,a,r*.8,ink,2);
   line(a+2,-r*.76,a+2,r*.76,trim,1);line(a+4,0,z,0,steel,2);
  })
 }
 return {l,f,at,dot,g,halo,pin,line,limb}
}
draft[5]=function(c,t,pose=0,lag=pose){
 const {l,f,at,dot,g,halo,pin,line,limb}=pen(c);
 const a=pose,r=sin(t*2.65),q=sin(t*4),sil=g(-23,-12,35,6,'#ffffff','#bcdbef','#7899bd','#eefcff','#5c7193');
 // The last recorded guard runs out of film from the feet up.
 const last=motion(c).options.last;
 const {shock=0,sink=0,slip=0,nod=0,bow=0,hem=0,settle=0}=last||{};
 if(slip<1)at(75+6*r+12*Math.abs(a-lag)-34*slip,-8+2*q-13*slip,-.065-.038*lag,()=>{
   if(slip){
     c.beginPath();c.rect(-195,-193,290,210-204*slip);c.clip();
   }
   c.globalAlpha*=(.40+.06*r+.25*Math.abs(a-lag))*(1-.82*slip);
   f('M-8 -146L-23 -154L-18 -137L-11 -125L-30 -113L-45 -88L-24 -75L-12 -83L-23 -54L-36 -17L-49 -9L-21 -11L2 -49L21 -27L26 -11L19 -4L44 -6L32 -32L48 -24L27 -73L48 -69L36 -112L14 -126L19 -147L38 -173L9 -155L-2 -164Z','#15405f',ice,1.5);
   // The stored guard crosses a beat after the host; stencil and steel
   // meet at one wrist even when the viewer jumps straight to impact.
   const wx=-26-13*lag,wy=-97+18*lag;
   limb(-7,-119,-17,-102+8*lag,5,'#29567f',ice);
   limb(-17,-102+8*lag,wx,wy,4,navy,ice);
   at(wx,wy,1.21-1.75*lag,()=>{
     f('M-7 -3Q-67 -2 -91 -10Q-79 0 -7 3L13 3L13 -3Z','#6cd3f0',ice,1.1);
     l('M-10 -8L-9 8M-87 -8L-67 -4L-12 -2',frost,1.6);
     pin(0,0,5)
   });
   l('M-19 -140L3 -140L13 -146M-8 -133L10 -129L32 -111L16 -85L41 -42L17 -61L25 -32M-12 -109L-22 -94L-37 -91',frost);
   for(let j=0;j<14;j++){const y=-148+j*9+3*r;line(-12,y,35+12*sin(j*77+t),y,ice,j%3===0?2:.7)}
   for(let i=0;i<9;i++){const y=-156+i*14+5*q;line(47,y,51+14*sin(i*39+t),y,frost,2)}
 },.96);
 // Sabatons and two separate greaves; the blade arm lunges above the lead knee.
 function boot(x,y,dir){
   at(x,y,0,()=>{
    at(0,-8,dir,()=>{c.translate(0,8);
     f('M-9 -33L9 -34L6 -10L6 -6L-6 -6L-10 -11Z',navy);
     f('M-10 -33L0 -38L9 -32L5 -14L-5 -11Z',sil,ink,1.8);
     f('M-10 -31L-2 -32L3 -15L-3 -14Z','#305079',null);
     l('M-7 -26L6 -29M-5 -20L5 -23',ice,1.4);
     l('M-10 -12L-1 -10L7 -12',gold,1.4);
     pin(-2,-32,4);
     l('M-8 -29L-4 -29L0 -17L-3 -18M6 -31L4 -26L2 -26',frost,.85);
     f('M-5 -22L-2 -25L2 -23L-1 -19Z',navy,gold,.8);
     });
     f('M-9 -12L5 -12L8 -5L8 -1L-22 -1L-23 -5L-16 -8Z',g(0,-12,0,0,steel,navy,ink),ink,2);
     l('M-21 -3L7 -3M-16 -7L-13 -4M-13 -8L-10 -5M-10 -9L-7 -6',gold,1.4);
     l('M-7 -10L-1 -8L6 -10M-20 -6L-16 -7',frost,1.2);
   })
 }
 const rig=motion(c),weight=rig.weight,move=rig.walk;
 const drop=a*8+2.3*rig.lift-1.35*r*(1-sink),hx=-a*16+weight*2.6+10*shock+14*slip-9*bow,hy=-82+drop+31*sink;
 const brace=-a*.18+.034*weight+.196*shock-.18*sink-.22*bow+.076*settle;
 // Each armoured boot rolls around the ball as that leg comes through.
 // Keep a long back leg in guard; drive from it when lunging.
 for(const dir of [1,-1]){
   const q=step(c,dir,27),load=dir<0?a:lag;
   const x=(dir>0?47+13*slip:-39-8*sink)*(1-.77*move)+q.x-(dir<0?load*13:2*load);
   const y=-1+q.y-(dir>0?2*sink:0);
   const hip=hx+dir*10,dx=x-hip,dy=y-9-hy;
   const len=Math.max(1,hypot(dx,dy)),bend=Math.sqrt(Math.max(0,40*40-len*len*.25));
   const kx=hip+dx*.62-bend*dy/len,ky=Math.min(-16,hy+dy*.62+bend*dx/len);
   const rot=atan2(kx-x,y-8-ky);
   at(hip,hy,atan2(ky-hy,kx-hip),()=>{
     const d=hypot(ky-hy,kx-hip);
     c.scale(d/47,1);
     f('M-7 -13L31 -16L43 -10L50 -5L50 10L18 14L-9 10Z',g(0,-15,0,13,steel,navy,ink,'#416183',navy));
     f('M24 -15L43 -12L48 -6L31 -6Z',sil,ink,1.3);
     l('M-1 -10L20 -12L28 6L40 6M3 8L18 6L24 3',steel,1.55);
     l('M6 -10L12 11M10 -10L16 10M14 -11L20 10',gold,.9);
   });
   at(x,y,q.roll*.57,()=>boot(0,0,rot-q.roll*.57));
 }
 at(hx,hy,brace,()=>{
   // Wind-borne archive leaves and paired blue silk tails.
   at(8,-50,.075*q+.13*lag-.14*shock-.18*sink+.96*hem,()=>{
     f('M0 3C27 -20 53 9 99 -17L82 1L103 -3C75 20 32 0 4 16Z',g(0,0,73,0,navy,'#248ead',ice,'#5080b4'));
     l('M16 2Q54 5 84 -8M22 10Q46 5 83 4',frost,1.4)
   });
   for(let i=2;i>=0;i--)at(11,-27,-.68+i*.36+sin(t*3+i)*.07,()=>{
     f('M-7 0L9 -3L12 54L6 77L2 68L-6 83L-8 31Z',sil,ink,2);
     l('M-3 6L-2 67L7 55L6 15',steel);
     for(let j=0;j<6;j++){line(-1,23+5*j,4-(j%3),23+5*j,navy,1.7)}
     f('M-3 14L2 9L7 14L2 19Z',ice,navy,1);
     line(-1,59,5,54,gold,2)
   });
   // Lamellar haidate over folded hakama.
   f('M-17 -8L18 -7L47 41L20 36L9 26L6 48L-15 41L-16 15L-32 34L-42 24Z',sil);
   f('M-3 2L8 7L6 42L-2 31L-12 34Z',navy,ink,1.5);
   l('M6 0L22 29L39 36M-17 2L-34 26L-39 23M-7 9L0 14L5 10M-8 16L0 21L5 17',steel,1.6);
   // Narrow indigo sewn hems and descending frost seals.
   f('M-21 5L-18 11L-33 29L-39 24ZM13 14L26 24L32 32L21 28Z','#849dc0',null);
   l('M-22 4L-37 23M12 30L21 33M-10 38L2 42',frost,1.2);
   l('M-17 9L-32 28L-37 25M3 35L-7 30L-12 35',gold,1.25);
   for(let k=0;k<3;k++)at(-32+4*k,23-5*k,-.9,()=>{
    f('M-2 0L0 -2L2 0L0 2Z',navy,ice,.7)
   });
   at(0,26,.08,()=>{
    f('M-7 -3L0 -7L5 -2L0 6Z',navy,gold,.9);
    l('M-4 -2L0 -4L3 -2L-1 2Z',ice,.95)
   });
   for(let j=0;j<4;j++)at(10+4*j,1+6*j,-.36,()=>{
     f('M-8 -4L10 -4L13 3L-8 4Z',sil,navy,1.6);dot(8,0,1.1,gold);line(-5,1,3,1,ice,1.3)
   });
   // The scabbard rotates with the pelvis under the blue breastplate.
   at(9,-6,-.25-.13*a,()=>{
     f('M-4 -4L75 -5L83 -2L80 4L-5 3Z',navy,gold,1.5);
     l('M7 -2L70 -3L80 -5',ice);for(const x of [10,14,70,75])line(x,-4,x,2,gold,2);
   });
   if(window.RainMortalSkins?.loaded){
     RainMortalSkins.coat(c,'5',17,-36,112,.027*r-.06*bow,-.078*a+.028*r+.11*shock-.31*nod);
   }else{
     f('M-21 -45H17L24 -5L0 5L-22 -8Z',sil);
     pin(-4,-62,15);
   }
   // Sword hand, elbow and sleeve follow the cut.
   // His left hand drives the point into the deck. The second hand
   // stays nineteen units back along the hilt as his rear knee folds.
   const hx=-41-7*a-4*sink+6*nod,hy=-6-9*a-8*sink-7*nod;
   const height=-82+drop+31*sink+hx*sin(brace)+hy*cos(brace);
   const planted=Math.asin(Math.max(-1,Math.min(0,(height+1.2)/hypot(100,14))))-atan2(14,100)-brace;
   const blade=(.49-a*1.09+.19*shock)*(1-slip)+planted*slip;
   const gx=hx+19*cos(blade),gy=hy+19*sin(blade);
   function glove(x,y){
    at(x,y,blade,()=>{
     f('M-6 -4L-4 -7L4 -6L7 -2L6 5L-4 6L-7 2Z',g(0,-7,0,6,steel,navy,ink),ink,1.7);
     for(let i=-4;i<6;i+=3)at(i,-1,.07,()=>{
      f('M-1 -3L1 -4L2 1L1 4L-1 4Z',sil,ink,.85);line(-1,1,1,1,steel,.8)
     });
     f('M-4 -4L-1 -7L6 -5L5 -2L1 -3Z',navy,gold,.9)
    })
   }
   if(window.RainMortalSkins?.loaded){
     RainMortalSkins.arm(c,16,-36,hx,hy,36,1.49);
     RainMortalSkins.pin(c,17,-36,6,ice);
   }else limb(11,-37,hx,hy,7,navy,ice);
   at(hx,hy,blade,()=>{
    motion(c).options.edge?.(c,-100,-14);
     // The descending edge leaves its light above it. Fade it at rest.
     const sweep=Math.max(0,a-lag)*.67;
     if(sweep>.005){
       c.save();c.globalAlpha*=Math.min(.64,sweep*2.5);
       const trail=g(-93,-10,-93,-10-96*sweep,ice,'#2588be00');
       c.beginPath();c.moveTo(-100,-14);
       for(let i=1;i<=6;i++){
         const u=sweep*i/6,r=100-18*u;
         c.lineTo(-r*cos(u)+14*sin(u),-r*sin(u)-14*cos(u))
       }
       c.strokeStyle=trail;c.lineWidth=1.6;c.stroke();
       c.quadraticCurveTo(-78,-8-44*sweep,-32,-3);
       c.quadraticCurveTo(-77,-5,-100,-14);c.fillStyle=trail;c.fill();
       c.restore()
     }
     f('M-11 -4Q-77 -5 -100 -14Q-97 -7 -90 -5Q-63 2 -11 3Z',g(0,-9,0,3,'#ffffff',ice,steel,'#ffffff'),ink,2);
     l('M-98 -12Q-85 -5 -12 -3','white',1.7);l('M-90 -5Q-64 2 -12 3',ice,1.2);
     f('M-12 -4L23 -4L23 4L-12 4Z',navy,ink,2);
     for(let j=0;j<6;j++)line(-7+j*5,-3,-4+j*5,3,frost,1.6);
     f('M-15 -12L-9 -9L-9 8L-15 11Z',gold,ink,1.7);
     line(23,-3,23,3,gold,3);halo(-15,0,11,ice)
   });
   glove(hx,hy);
   const elbowX=12-13*a-7*sink,elbowY=-12-2*a-7*nod;
   limb(13,-36,elbowX,elbowY,9,navy,ice);
   limb(elbowX,elbowY,gx,gy,7,steel,frost);
   at(gx,gy,atan2(elbowY-gy,elbowX-gx),()=>{
    f('M4 -6L21 -8L29 -4L27 4L17 7L4 5Z',g(0,-8,0,7,'#ffffff','#7ca3c2','#2c4865',ink),ink,1.7);
    f('M10 -2L20 -5L26 -3L18 2Z',navy,null);
    l('M9 -5L21 -7L24 -5M10 0L22 -3M8 3L20 2',ice,1.1);
    l('M7 -5L7 4M9 -6L9 4',gold,1.1);
    for(let i=0;i<3;i++)dot(13+i*4,4-i,1,sun)
   });
   pin(elbowX,elbowY,6);glove(gx,gy);
   for(let i=2;i>=0;i--)at(14+3*i,-42+6*i,.16,()=>{
     f('M-12 -6L6 -11L16 -6L19 3L3 0L-10 5Z',sil,ink,2);
     l('M-8 1L3 -3L16 0',steel);dot(9,-4,1.4,gold);
   });
   pin(12,-47,6);
   at(12,-47,0,()=>{
    l('M-7 -3L-4 -7L3 -8M-4 6L2 7L6 4',gold,1.3);
    f('M-1 -2L2 0L-1 2Z',frost,null)
   });
 });
 c.restore()
};
draft[6]=function(c,t,pose=0,lag=pose){
 const last=motion(c).options.last;
 const {shock=0,sink=0,nod=0,bow=0,slip=0,hem=0,settle=0,time=0}=last||{};
 const {l,f,at,dot,g,halo,pin,line,limb}=pen(c),a=pose,b=sin(t*1.92)*(1-sink),pulse=(.5+.5*sin(t*3))*(1-hem);
 // Pair the front knees first. The haunches take a second, slower
 // load while the crown swings freely on its own brass collar.
 const front=44*sink+4*bow,back=9*sink+22*hem;
 const pitch=-Math.atan2(front-back,118),sway=6*shock-9*sink+5*hem;
 const lacquer=g(-12,-28,17,16,'#6b9596','#1c4e55','#132836','#070f20','#275059');
 const brass=g(-25,-25,6,29,'#bf6b27',sun,'#b06630','#865025','#f7c96f');
 function tulip(x,y,angle,size=1){
  at(x,y,angle,()=>{
   f('M0 6Q-8 2 -8 -9L-3 -3L0 -14L3 -3L8 -9Q7 4 0 6Z',sea,sun,1.35);
   f('M0 4L-2 -2L0 -10L2 -2Z',jade,null);
   l('M0 6L0 14M0 13Q-4 6 -10 6M0 13Q5 7 9 8',gold,1.3);
   dot(0,-14,1.3,sun)
  },size)
 }
 function scalePlate(x,y,s,angle){
  at(x,y,angle,()=>{
   f('M-19 -10L-4 -21L12 -17L20 -8L17 7Q9 16 0 20L-16 10Z',lacquer);
   // Lacquer catches a broad, broken reflection on its upper facets.
   f('M-18 -10L-5 -20L11 -16L18 -9L10 -11L8 -7L-1 -11L-12 -4L-14 5Z',g(-12,-18,6,-4,'#afddb9','#386666','#172739'),null);
   f('M-13 6L-5 11L5 10L17 -3L16 7L0 19L-14 9Z','#050c18',null);
   l('M-16 -8L-4 -18L10 -15L17 -7L14 6L0 16L-13 8Z',gold,1.4);
   l('M-15 -9L-5 -18L6 -16M13 7L1 16',sun,1.1);
   l('M-17 -8L-14 4M-10 -13L-3 -17M12 -13L17 -8','#c9fff8',.9);
   for(const side of [-1,1])at(0,0,0,()=>{
    l('M7 0Q15 -5 12 2L10 3L10 1L12 1M6 4Q10 3 9 8L6 10','#ce9650',.9);
    l('M10 -9L13 -7M-1 14L5 11','#f5e7b4',.75)
   },side,1);
   l('M-11 -10L-4 -15L8 -13M-11 6L-1 12',jade,.9);
   tulip(0,-1,.04,.86);
   dot(-13,-6,1.1,sun);dot(13,-6,1.1,sun);dot(0,17,1.1,sun)
  },s)
 }
 function leg(hip,knee,hock,foot,far=false){
  const [x,y]=hip;
  const d=step(c,x>0?1:-1,23,far?.5:0),kx=knee[0]+d.knee*.7,ky=knee[1]-d.up,
    ax=hock[0]+d.x*.84,ay=hock[1]+d.y*.7,fx=foot[0]+d.x,fy=foot[1]+d.y;
  c.save();if(far)c.globalAlpha*=.86;
  limb(x,y,kx,ky,11,coal,gold);
  limb(kx,ky,ax,ay,6,'#254956',sun);
  line(kx+5,ky+1,ax+6,ay,ink,4.5);line(kx+5,ky+1,ax+6,ay,gold,1.8);
  limb(ax,ay,fx,fy,5,coal,jade);
  at(kx,ky,atan2(x-kx,ky-y),()=>{
   f('M-9 -27L1 -33L11 -24L9 -2L0 6L-11 -3Z',lacquer,ink,2);
   f('M-8 -26L1 -31L8 -24L1 -26L-7 -11Z','#456d72',null);
   f('M10 -19L8 -3L0 4L-6 0L4 -8Z','#070e16',null);
   l('M-7 -26L-6 -8L0 -3L6 -9L8 -23',gold,1.5);tulip(0,-17,0,.62);
   l('M-7 -24L-6 -15M-5 -27L0 -30L4 -27',frost,.95)
  });
  pin(kx,ky,7,sun);pin(ax,ay,5,gold);
  at(ax,ay,atan2(ax-fx,fy-ay),()=>{
   f('M-6 4L-2 6L6 3L4 14L-2 17L-5 12Z',lacquer,ink,1.45);
   l('M-4 6L-2 13L3 11M3 6L2 8',gold,1.1);
   l('M-1 7L0 10',jade,1)
  });
  at(fx,fy,0,()=>{
   f('M-6 -6L6 -5L9 4L6 7L-12 7L-10 2Z',coal);
   f('M-9 4L-3 -3L3 -4L6 4Z',g(-4,0,5,0,steel,coal),null);
   l('M-10 5L6 4M-5 1L5 0',gold,1.4);line(-4,2,-5,6,ink,1.5)
  });
  c.restore()
 }
 leg([-18+sway,-83+front+6*a],[-7+3*a-34*sink,-50+33*sink],[-15+3*sink,-29+17*sink],[-20+23*sink,-9],true);
 leg([59+sway,-85+back],[48-19*hem,-52+.67*back],[68,-38+.79*back],[55+14*hem,-9],true);
 at(83+sway,-99+b+back,-.16-.21*a+.1*sin(4*t)+.30*sink+.60*nod-.22*settle,()=>{
  f('M-4 -3Q16 -21 40 -20L29 -10L41 -12Q27 2 8 4L-5 10Z',lacquer);
  l('M1 0L32 -16M5 2L30 -7',gold,1.5);l('M3 2L29 -11',jade,1.1)
 });
 at(17+sway,-90+b*1.7+5*a+(front+back)*.5,-.117*a+pitch,()=>{
   f('M-73 -9Q-61 -32 -35 -27Q-3 -18 31 -25Q70 -38 80 -9Q85 4 68 23L43 24L34 13Q6 23 -15 21L-36 31L-60 25Q-75 17 -73 -9Z',g(-23,-30,-14,28,'#809492','#18363f',coal,'#143544',coal));
   l('M-56 -17Q-41 -26 -17 -20Q12 -16 36 -22Q61 -29 72 -14',gold,2.4);
   for(let i=0;i<6;i++)at(-22+9*i,10,-.18,()=>{
     f('M-4 -14L5 -10L1 6L-6 9Z','#204551',ink,1.7);line(-3,3,-1,-8,jade,1)
   });
   f('M-31 -19Q7 -12 41 -23L34 -10L8 -1L-18 -2Z',sea);
   l('M-27 -16Q7 -10 39 -20M-19 -5L9 -4L31 -11',sun,1.4);
   for(let i=0;i<7;i++)at(-20+8*i,-10-(i-2)**2*.31,.7,()=>f('M-2 -2H2V2H-2Z',i%2?jade:sun,ink,.7));
   if(window.RainMortalSkins?.loaded)RainMortalSkins.foundry(c,1,6,-1,159,79,-.013*a);
   // A single brass bell catches each step.
   at(2,15,.17*sin(t*3.7)+.32*(lag-a)-pitch+.52*sink*sin(time*16)*Math.exp(-1.8*Math.max(0,time-.86)),()=>{
    line(0,0,0,12,gold,2);dot(0,17,3,ink,gold);
    f('M-6 15L-3 8Q0 5 3 8L6 15Z',brass,ink,1.5);line(-4,13,4,13,sun,1)
   });
   scalePlate(55,-1,1.18,.2);scalePlate(35,-9,.68,-.16);
   scalePlate(-29,-9,.86,-.36);scalePlate(-55,-1,1.25,-.3);
 });
 leg([75+sway,-82+2*b+back],[62-7*a-16*hem,-54+2*b+.7*back],[95,-36+.67*back],[88+15*hem,-9]);
 leg([-39+sway,-81+7*a+front],[-54-7*a-15*sink,-53+5*a+40*sink],[-51-3*a+10*sink,-31+19*sink],[-63+37*sink,-9]);
 scalePlate(74+sway,-84+2*b+back,.87,.3+pitch);scalePlate(-42+sway,-83+5*a+front,.9,-.2+pitch);
 // Flexible linkage, with overlapping throat panels between skull and shoulders.
 const hx=-62-9*a+8*shock-10*sink-19*bow,hy=-123+46*a+b*1.5-11*shock+front+3*bow+2*nod;
 const neckX=-32+sway,neckY=-95+front;
 limb(neckX,neckY,hx,hy,16,coal,sun);
 for(let i=0;i<5;i++){
  let u=i/5;
  at(neckX+(hx-neckX)*u,neckY+(hy-neckY)*u,-.68-1.28*a-.59*bow,()=>{
   f('M-18 -11L1 -8L21 -13L17 2L-8 7L-19 1Z',lacquer,ink,2);
   f('M-16 -8L-4 -5L14 -9L5 -5L7 -3L-7 -1L-14 -4Z',g(-17,0,14,-6,'#477178','#253f4b','#12303a'),null);
   l('M-16 -2L-8 4L15 0L18 -7',gold,1.6);line(-8,0,6,-3,jade,1.3);
   l('M-15 -5L-9 -1L-2 -2M6 2L12 1','#ffe3a1',.9);
   dot(12,-5,1,gold);dot(-13,-2,.85,sun);
  })
 }
 at(hx,hy,-.76*a+.02*sin(2*t)+.25*shock-.19*sink-.20*bow+.098*settle,()=>{
   function bud(x,y,s,k){
    at(x,y,.26*sin(k*11),()=>{
     halo(0,0,(8+pulse*4)*s,'#ffac31');
     f('M-3 0L0 -6L3 0L0 5Z','#ffc040','#85311b',1);
     line(0,-3,0,1,'#fff5b1',1.7)
    },s)
   }
   // Gilded branches run out to individual buds, with flecks of trapped sunlight.
   function branch(d,w,h=true){
    l(d,ink,w+2.6);l(d,h?'#a9652b':'#176257',w);
    c.save();c.translate(-.55,-.8);l(d,h?'#ffda79':'#7adea4',w*.31);c.restore()
   }
   // The crown tilts on a collar as the Keeper bows.
   at(0,0,.48*a+.02*lag-.21*shock+.12*sink+.26*nod-.11*settle,()=>{
   branch('M0 -6Q-24 -21 -31 -43L-28 -62',7,false);
   branch('M-30 -39L-46 -39L-59 -53M-46 -39L-52 -29L-71 -31',3.5,false);
   branch('M-31 -48L-42 -54L-46 -68M-59 -53L-58 -63M-52 -29L-55 -21M-33 -45L-17 -50L-12 -60',2.4,false);
   for(const [i,[x,y]] of [[-71,-31],[-46,-68],[-58,-63],[-28,-62],[-12,-60],[-55,-21]].entries())bud(x,y,.78,i);
   branch('M3 -3Q5 -22 29 -32Q48 -39 47 -64',8);
   branch('M24 -30Q8 -43 13 -57L21 -68M14 -45L2 -55L-2 -67',4);
   branch('M31 -34Q53 -26 83 -39L100 -58',6);
   branch('M44 -46L64 -55L73 -70M57 -52L52 -67M22 -31L29 -51L35 -58',3.4);
   branch('M72 -35L78 -52L87 -57L90 -69M88 -44L107 -41L118 -48M107 -41L121 -29L144 -31',3.8);
   branch('M113 -36L120 -58L137 -69M120 -58L114 -69M59 -34L72 -22L94 -21L103 -32',3);
   branch('M7 -16L27 -12L40 -19M121 -29L132 -16L153 -20M132 -16L147 -7',2.8);
   // Branch collars and polished copper channels.
   for(const [x,y,rot] of [[9,-20,.4],[28,-32,.1],[44,-46,.3],[59,-34,.3],[78,-38,.7],[108,-41,.6],[-31,-40,.4],[-49,-38,.5]]){
    at(x,y,rot,()=>{
     dot(0,0,3.7,'#754022',ink,1);
     l('M-3 0L-1 -3L2 -3L3 -1M-2 2L1 3',sun,1);
     dot(0,0,1.35,jade)
    })
   }
   l('M7 -18Q14 -27 28 -31M34 -34L42 -41M53 -32L67 -34M93 -44L100 -55','#fff2ad',.95);
   for(const [x,y,u] of [[-39,-55,.48],[8,-45,.52],[35,-49,-.6],[72,-32,.29],[98,-41,-.85],[120,-31,.9],[134,-18,.45]]){
    at(x,y,u,()=>{
     f('M0 1Q-8 -2 -10 -9Q0 -8 0 1Z',sea,gold,1);
     l('M-7 -6L-1 0',jade,.85)
    })
   }
   for(const [i,[x,y]] of [[21,-68],[-2,-67],[47,-64],[73,-70],[52,-67],[35,-58],[100,-58],[90,-69],[118,-48],[144,-31],[137,-69],[114,-69],[103,-32],[40,-19],[153,-20],[147,-7]].entries()){
    bud(x,y,.76+(i%3)*.14,i);
    if(i%2===0){
     let u=(t*.36+i*.27)%1;
     c.save();c.globalAlpha*=sin(PI*u);dot(x+6*sin(5*u+i),y+4+17*u,1.6,sun);c.restore()
    }
   }
   },.96-.07*a);
   if(window.RainMortalSkins?.loaded){
     RainMortalSkins.foundry(c,0,-18,1,78,96,.028*sin(t*4)-.115*a);
     pin(1,0,5,sun);
   }else{
   // Ear vanes fold back while the blind visor remains shut.
   at(0,0,.06*sin(t*4)-.34*a,()=>{
    f('M-9 -6Q8 -25 30 -22Q20 -4 1 0Z',lacquer);l('M-3 -6L23 -19L12 -8',gold,1.8)
   });
   f('M-27 -8L-10 -16L5 -11L10 1L-3 19L-19 24L-41 43L-53 40L-54 29L-39 17Z',g(-35,-11,-17,29,'#79bdb3','#163c43',coal,'#1d4148'));
   f('M-51 26L-38 29L-30 37L-42 46L-54 42L-57 34Z',coal,ink,2);
   f('M-50 26L-38 29L-32 36L-43 32L-47 36Z',g(-48,28,-40,34,steel,navy),null);
   l('M-52 30L-47 30L-45 35M-52 40L-42 41L-32 33',gold,1.8);
   l('M-47 36L-44 38L-36 35M-40 30L-39 32',steel,1);
   dot(-50,33,1.2,ink,sun,.7);
   f('M-32 3L-17 -12L-4 -10L3 1L-7 9L-26 18L-39 15Z',brass,ink,2);
   f('M-33 4L-15 1L-4 4L-27 13L-36 12Z',coal,ink,1.2);
   l('M-33 8Q-26 12 -12 5',sun,1.4);
   l('M-34 3L-17 -10L-9 -9M-36 15L-26 17L-16 12','#fff1bc',1);
   f('M-28 19L-17 14L-6 16L-17 21L-30 28Z','#254752',null);
   l('M-27 20L-20 16L-15 17L-19 19L-22 18',gold,1.1);
   for(let i=0;i<4;i++)line(-29+i*4,7-i*.5,-27+i*4,11-i,gold,.9);
   f('M-11 -16L4 -12L11 1L-1 16L-12 14L-5 1Z',lacquer,ink,2);
   pin(1,0,7,sun);halo(1,0,9,'#ffa028');
   tulip(-15,-5,-.7,.62);
   l('M-40 24L-29 18L-22 21L-38 32',jade,1.6);
   }
   at(-32,32,.4*a+.08*sin(t*4)+.18*(lag-a),()=>{
    line(0,0,0,12,gold,1.4);dot(0,13,3,sun,ink,1.3);
    f('M-2 16L2 16L5 28L-4 28Z',sea,ink,1.4);line(0,17,1,27,jade,1)
   })
 });
 c.restore()
};
// A facade crawler hangs from four independent suction shoes. The quiet
// rectangle behind it is the pane, not part of the machine's hit area.
draft['5a']=function(c,t,pose=0,lag=pose){
 const {l,f,at,pin,dot,halo,line,g,limb}=pen(c),a=pose,r=sin(4*t);
 const x=-4-8*a,y=-53+4*r-3*(a-lag);
 if(motion(c).options.glass!==false){
 f('M-50 -101L54 -95L50 -8L-54 -5Z',g(-40,-90,44,-20,'#93ddff1e','#84eeff4a','#718ddd13'),'#85d5ff88',1.1);
 f('M-48 -72L-16 -98L-3 -98L-50 -52ZM-37 -5L52 -76L52 -62L-17 -6Z','#debfff26',null);
 l('M-50 -101L52 -95M-53 -23L-53 -7L-29 -8',frost,1.1);
 }
 for(let i=0;i<4;i++){
  const sx=i%2?1:-1,sy=i>1?1:-1,w=sin(t*4+(i===1||i===2?PI:0)),k=Math.max(0,w);
  const u=39*sx-5*k,v=-52+38*sy+5*w;
  const mx=x+sx*(35+4*k),my=y+sy*(16-5*k);
  limb(x,y,mx,my,4,navy,ice);limb(mx,my,u,v,3,steel,frost);pin(mx,my,4.5);
  at(u,v,.16*w,()=>{
    f('M-9 -3L-5 -6L5 -6L9 -3L9 3L-8 4Z',steel);
    l('M-8 1L8 0',ice,2);dot(0,-2,2,navy)
  },1-k*.14)
 }
 at(x,y,.08*r+.15*a,()=>{
  f('M-23 -9L-12 -22L12 -19L24 -7L23 14L9 18L-11 14L-24 4Z',g(-10,-21,5,20,frost,steel,navy,ink));
  f('M-23 -8L-11 -15L8 -10L4 5L-21 8L-26 1Z',ink);
  l('M-21 -6L-11 -11L1 -9M-17 11L5 8L12 1',ice,1.5);
  pin(-14,-2,8);halo(-14,-2,14,ice);
  f('M8 -13L17 -9L21 -5L17 10L8 13Z',navy,ink,1.6);
  for(let i=0;i<4;i++)line(11,-9+i*5,17,-6+i*4,i===0?gold:frost,1.2);
  at(1,8,-.55+.8*sin(3.1*t)*(1-a)+1.25*a,()=>{
    limb(0,0,-26,-5,3,navy,gold);
    at(-29,-4,.18*r,()=>{
      f('M-5 -18L1 -20L4 -7L5 16L-2 19Z',steel,ink,2);
      l('M-4 -17L-1 17',ice,2);pin(1,0,4)
    })
  });
  pin(1,8,4,gold)
 });
 // A fixed point in the glass: first a glint, then branching fractures.
 const shine=.32+.19*sin(5*t)+.54*a;
 if(motion(c).options.glass!==false)at(-28,-78,0,()=>{
  halo(0,0,8+8*a,ice);
  c.save();c.globalAlpha*=.38+.62*Math.max(a,lag);
  l('M0 0L5 -4L6 -9L17 -17M0 0L-8 -5L-10 -9M0 0L-4 6L-12 7L-18 14M0 0L11 3L14 9L22 13','#9ce9ff',.95);
  if(lag>.02){
   c.globalAlpha*=lag;
   l('M6 -9L14 -10L19 -14M-12 7L-16 4L-21 4M14 9L11 13L15 21M0 0L4 10L2 13L4 19',frost,.9)
  }
  c.restore();
  at(0,0,.09*sin(4*t),()=>{
    f('M0 -12L2 -2L10 0L2 2L0 11L-2 2L-10 0L-2 -2Z','#f8ffff','#3f9cce',1);
    dot(0,0,2.4,'#fffdee')
  },.55+.52*shine)
 });
 c.restore()
};
// A sword drill, replayed in interlaced strips on a cracked glass cuirass.
draft['5b']=function(c,t,pose=0,lag=pose){
 const {l,f,at,pin,dot,halo,line,g,limb}=pen(c),a=pose,r=sin(t*3.5),violet='#c999ff';
 function patrol(ghost,a,t){
  const col=ghost?violet:ice;
  c.save();c.globalAlpha*=ghost?.39+.32*Math.abs(pose-lag):.92;
  const h=g(-19,-45,17,8,ghost?'#553d85':'#517e9c',navy,'#1a3359',col);
  const m=motion(c),walk=m.walk,X=-6*a+m.weight;
  const Y=-45+sin(3.5*t)*1.2+m.lift*2+5*a;
  for(const d of [1,-1]){
   const stepper=step(c,d,16,ghost?-.18:0),x=d*(19-15*walk)+stepper.x-(d<0?6*a:0),y=-5+stepper.y;
   const hx=X+d*5,dx=x-hx,dy=y-Y,z=Math.max(1,hypot(dx,dy));
   const bend=Math.sqrt(Math.max(0,23*23-z*z*.25));
   const kx=hx+dx*.48-dy*bend/z,ky=Y+dy*.48+dx*bend/z;
   limb(hx,Y,kx,ky,6,navy,col);limb(kx,ky,x,y,4.5,steel,col);
   pin(kx,ky,4,col);
   at(x,y,stepper.roll,()=>{
    f('M-6 -4L5 -5L7 4L-12 4L-13 2Z',h,ink,1.6);
    l('M-11 2H5M-5 -1L0 -2',col,1.2);
   });
  }
  at(X,Y,.065*sin(3.5*t)-a*.16,()=>{
   const h=g(-20,-41,16,-4,ghost?'#69529a':'#517494',navy,'#24385b','#7197ae');
   f('M-12 -24L-24 -33L-17 -49L-5 -54L8 -49L15 -36L10 -26L20 -16L15 -1L28 19L8 14L0 4L-14 15L-23 13L-13 -7L-21 -18Z',h,ink,2);
   f('M-28 -39L-12 -44L5 -43L15 -39L-1 -36L-20 -33Z',ink,col,1.5);
   line(-19,-37,-7,-39,col,2);halo(-13,-38,9,col);
   l('M-13 -31L-4 -28L7 -32M-15 -23L-4 -13L9 -23M-16 9L-6 2M5 1L18 11',col,1.3);
   f('M-7 -26L3 -20L-7 -16Z',col,ink,1);
   // Shoulder, elbow and wrist. The steel and knuckles share the wrist.
   const cut=.63-1.38*a,hx=-10-9*a,hy=-5-10*sin(a*PI)+3*a;
   const ex=12-12*a,ey=-5-5*sin(a*PI);
   limb(7,-20,ex,ey,5,steel,col);
   limb(ex,ey,hx,hy,4,navy,col);
   pin(ex,ey,4,col);
   f('M-1 -21L5 -27L13 -24L17 -17L7 -14L2 -17Z','#263454',col,1.2);
   l('M2 -21L8 -19L14 -21M-16 2L-9 -2L-3 5',col,1);
   at(hx,hy,cut,()=>{
    f('M10 2L-35 3L-44 -1L-8 -3L-7 -9L-4 -7L-4 -3L10 -3Z',h,ink,1.9);
    l('M-41 0L-8 -1M-6 -7L-7 6',col,1.8);
    f('M-3 -4L1 -5L5 -2L4 3L0 5L-4 2Z',navy,ink,1.5);
    l('M-2 -2L-2 2M1 -3L1 3M3 -1L3 2',col,1.1)
   });
   for(let j=0;j<12;j++){
    const y=-47+j*5+sin(3*t);
    line(-10,y,12+9*sin(7*j+t),y,col,.6)
   }
  });
  c.restore()
 }
 at(30+2*r,-4,.02,()=>patrol(true,lag,t-.165),.94);
 patrol(false,a,t);
 for(let i=0;i<5;i++){const y=-97+(t*42+i*19)%91;line(20,y,31+5*sin(2*t+i),y,i%2?ice:violet,1.3)}
 c.restore()
};
// Horn ears turn independently of the hound's jaw.
draft['6a']=function(c,t,pose=0,lag=pose){
 const {l,f,at,pin,dot,halo,line,g,limb}=pen(c),r=sin(3.6*t),a=pose;
 const coat=g(-6,-15,16,7,'#79c8af','#185756',coal,'#426271');
 let pair=0;
 function paw(x,y,k,u,j,b){
   const f0=step(c,1,13,[0,.5,.5,0][pair++]);k+=f0.knee;u-=f0.up;j+=f0.x;b+=f0.y;
   limb(x,y,k,u,5,navy,gold);limb(k,u,j,b,3,sea,jade);
   pin(k,u,4,gold);
   at(j,b,0,()=>{
     f('M-5 -4L3 -4L5 3L-10 4L-8 0Z',coat);
     l('M-8 2L-1 1M-5 0L-5 3',sun,1.1)
   })
 }
 paw(22,-44,11+2*lag,-26,17,-6);paw(0,-45,-5,-19,-9,-6);
 at(29,-53,-.08*r+.3*lag,()=>{
  f('M0 6Q23 -5 16 -26L12 -34L21 -28L22 -37Q34 -24 29 -13L34 -16Q30 -1 17 4L20 7L3 9Z',coat);
  l('M10 5Q34 -7 24 -27M20 -4L28 -8',jade,1.4)
 });
 at(5,-47+r*2+6*a,-a*.16,()=>{
  f('M-28 -6L-17 -22L-4 -13Q6 -7 23 -13L39 -2L34 13L23 15L9 8L-13 17L-26 10Z',coat);
  f('M-5 -12L12 -6L24 -10L15 0L-3 4Z',coal,ink,1.5);
  for(let j=0;j<4;j++)line(-1+4*j,-7,1+4*j,2-j*.8,jade,1.3);
  f('M16 -5L26 -11L37 -3L30 6L23 7Z',sea,ink,1.7);
  l('M19 -5L28 -7L33 -3L29 3',gold,1.4);pin(25,-2,4)
 });
 paw(28,-43+4*a,36-5*a,-25,43,-6);paw(-16,-43+7*a,-22-6*a,-23,-28-8*a,-6);
 at(-24-4*a,-58+8*a+2*r,-.07*r+.15*a,()=>{
  // Short triangular listening vanes fold against the skull before a bite.
  for(let j=0;j<2;j++)at(-8+12*j,-6+j,.09*sin(5*t+j)+(j?.25:.04)+.54*lag,()=>{
    f('M-7 1L-6 -12L2 -22L9 -24L7 -9L10 -4L5 3Z',coat,ink,2);
    f('M-3 -7L-1 -13L6 -20L4 -10L1 -6Z',sea,gold,1.35);
    l('M-2 -7L3 -13',jade,1.2)
  });
  f('M10 -7L25 -17L22 -11L32 -12L18 0L29 -1L14 10L5 5Z',coat,ink,2);
  l('M12 -4L21 -10M15 0L22 -2',gold,1.2);
  at(0,3,-a*.4,()=>{
   f('M-31 12L-26 9L-27 3L-22 8L-17 3L-12 6L-9 2L-1 1L-5 13L-26 17Z',sun,ink,1.6);
   f('M-30 12L-6 8L0 3L2 11L-24 18Z',sea,ink,1.8)
  });
  f('M-31 1L-23 -2L-16 -13L1 -16L15 -10L21 -15L17 -3L25 1L12 7L16 12L3 15L-9 6L-29 11Z',coat);
  f('M-33 0L-25 -1L-24 5L-30 7Z',ink,ink,1.2);
  l('M-23 -2L-16 -8L-4 -8L-11 -2L-21 0',gold,1.6);
  line(-17,-4,-10,-6,sun,2.6);halo(-14,-5,9,'#ffc142');
  pin(4,-3,10,gold);
  for(let k=0;k<3;k++)at(4,-3,t*1.6+k*2.094,()=>l('M0 -7L4 -6L6 -3',jade,1.2));
  l('M-6 6L4 11L11 8',gold,1.3)
 });
 c.restore()
};
draft['6b']=function(c,t,pose=0,lag=pose){
 const {l,f,at,pin,dot,halo,g,line}=pen(c),a=pose,r=sin(3.1*t);
 const plate=g(-14,-9,12,7,'#75b799','#195158','#09242d','#031427','#2d6665');
 for(let i=0;i<8;i++){
  const u=i/7,bend=a*u+lag*(1-u),x=38-57*u+7*sin(u*PI+t*3)*u-7*bend*u,y=-14-58*u-10*sin(u*PI)+r*4*u+21*bend*u;
  at(x,y,-.25-.63*u+sin(t*3+i*.7)*.08,()=>{
   f('M-15 -2L-22 7L-14 5L-19 12L-4 4L9 6L17 12L15 4L23 6L12 -5Z',gold,ink,2);
   f('M-17 -7L-6 -12L12 -11L18 -3L13 5L4 8L-13 6Z',plate);
   l('M-15 -5L-8 1L7 4L15 -1',gold,1.5);
   l('M-12 -7L-3 -8L-9 -3L-2 -1M2 -8L8 -5L3 -1',jade,1.2);
   dot(11,-4,2,sun,ink,1);
   f('M12 -7L26 -14L18 -3Z',sea,ink,1.6)
  },.67+.043*i)
 }
 at(-19-6*a+5*sin(t*3),-70+r*4+21*a,-.3-.41*a+.06*r,()=>{
  f('M-11 -18L9 -24L22 -18L16 -14L26 -9L20 -6L23 4L12 16L-8 19Z',plate);
  l('M1 -15L11 -18L13 -13M3 14L14 9L16 4',gold,1.5);
  for(const dir of [-1,1])at(-8,dir*7,-dir*a*.43,()=>{
    f('M0 -2Q-6 -18 -26 -9L-22 -5L-28 -1L-12 -4L-11 2L-5 -1L-3 6Z',g(-16,-16,-13,4,sun,gold,'#a4471e','#48262a'),ink,2);
    l('M-23 -8Q-9 -13 -4 -3',sun,1.5)
  },1,-dir);
  pin(-4,0,10,gold);halo(-4,0,13,'#ff9426');
  at(-4,0,t*4+a*4,()=>{
    for(let j=0;j<4;j++)at(0,0,j*PI/2,()=>f('M0 -9L5 -7L5 -3L2 -4Z',sun,ink,.7))
  });
  line(8,-5,15,-9,jade,2.3);dot(11,-6,1,'white')
 });
 c.restore()
};

})();
/* The seven walls and the broken lens. Portraits in local stage units. */
(() => {
 'use strict';
 const D=window.RainMortalPoses||(window.RainMortalPoses={});
 const {PI,cos,sin,hypot,atan2,max,min}=Math,TAU=2*PI;
 const step=(c,...v)=>window.RainMortalArt.foot(c,...v),motion=c=>window.RainMortalArt.motion(c);
 const ink='#0b0a18',gold='#d49645',sun='#fff2b3',dim='#693735',cyan='#54fff0',cool='#79bdd0';
 const paths=new Map();
 function contour(d){
  let a=paths.get(d);
  if(!a){a=new Path2D(d);if(paths.size<840&&!/\.\d{4}/.test(d))paths.set(d,a)}
  return a;
 }
 function brush(c){
  function shape(d,f,s=ink,w=2.35){
   const a=contour(d);
   if(f){c.fillStyle=f;c.fill(a)}
   if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke(a)}
  }
  const p=shape,l=(d,f,w=1.2)=>p(d,null,f,w),v=(d,f)=>p(d,f,null);
  function e(x,y,rx,ry,f,s=ink,w=1.8){
   c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);
   if(f){c.fillStyle=f;c.fill()}
   if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke()}
  }
  const g=(x,y,X,Y,...tones)=>{
   const grad=c.createLinearGradient(x,y,X,Y);
   tones.forEach((a,i)=>grad.addColorStop(i/(tones.length-1),a));return grad;
  };
  function glow(x,y,r,hue,k=1){
   if(k<=0)return;
   c.save();c.globalAlpha*=min(1,k);
   const h=c.createRadialGradient(x,y,0,x,y,r);
   h.addColorStop(0,hue);h.addColorStop(.35,hue+'71');h.addColorStop(1,hue+'00');
   c.fillStyle=h;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
  }
  function at(x,y,a,s,f,r=s){
   c.save();c.translate(x,y);if(a)c.rotate(a);c.scale(s,r);f();c.restore()
  }
  const bolt=(x,y,r=2.1)=>{e(x,y,r,r,gold,ink,1.1);e(x-.4*r,y-.4*r,r*.38,r*.29,sun,null)};
  const brass=(y,Y)=>g(0,y,0,Y,'#fff8b8','#c78338','#6b3230','#d19245','#422135');
  const red=(y,Y)=>g(0,y,0,Y,'#fa6a46','#ba2431','#74142b','#35132a');
  const steel=(y,Y)=>g(0,y,0,Y,'#94a9bd','#374459','#1a1a38','#44516b','#131227');
  function gear(x,y,r,t=0,light=false){
   at(x,y,0,r/20,()=>{
    e(0,0,20,20,brass(-22,23),ink,2.7);
    e(0,0,16.8,16.8,'#231a29',sun,.8);
    at(0,0,t,1,()=>{
     for(let i=0;i<12;i++){
      c.rotate(TAU/12);v('M-2 -16H2L3 -11H-3Z',i%3?'#9d623b':gold);
      l('M-1 -15H1',sun,.9)
     }
    });
    e(0,0,11.7,11.7,steel(-12,12),ink,1.5);
    p('M-7 -4L0 -8L7 -4V4L0 8L-7 4Z',brass(-8,8),ink,1.4);
    e(0,0,3.7,3.7,light?cyan:ink,'#331d26',1);
    if(light){glow(0,0,10,cyan,.55);e(-1,-1,1.6,1.6,'#fff',null)}
   })
  }
  // Draw a ram between two articulated pivots. Its chrome piston stays
  // embedded in the moving sleeve while the foot remains planted.
  function ram(x,y,X,Y,r,clad=true){
   const a=atan2(Y-y,X-x),n=hypot(X-x,Y-y);
   at(x,y,a,n/68,()=>{
    p('M0 -9H67V9H0Z',steel(-9,9));
    p('M18 -6H66V6H18Z',g(0,-6,0,6,'#42445b','#e7f6f9','#506077','#402539','#e3a16a'),ink,1.4);
    p('M2 -11H36L40 -6V8L35 12H2Z',brass(-11,11));
    for(let i=0;i<6;i++)at(6+i*5,0,0,1,()=>l('M0 -9V10','#261426',1.65));
    if(clad){
     p('M-2 -17L10 -21L43 -15L49 -7L44 10L25 15L5 12L-4 4Z',red(-21,14));
     v('M0 -15L9 -18L40 -13L43 -9L11 -12L2 -8Z','#ffab5c');
     v('M4 4L16 7L40 2L46 -6L42 9L24 14L9 10Z','#431533');
     l('M1 -10L10 -15L40 -10M9 9L24 12L42 7L46 -5',gold,1.75);
     l('M18 -9L27 -4L20 2M26 -8L35 -3L28 3','#f5b155',1.4);bolt(9,-3);
     v('M7 -8L11 -11L16 -11L13 6L7 5Z','#411b2a80');
     l('M12 6L17 3M16 7L20 5M19 8L23 6M23 9L27 6M27 9L31 6M31 8L35 5M35 7L39 4M39 6L43 2','#e09858',.8);
     l('M-1 -9L8 -17L21 -15M38 -8L42 -5L41 -2','#ffce8a',.8);
    }
    p('M51 -10H58L60 10H52Z',brass(-10,11),ink,1.55);
   },r)
  }
  function rosette(x,y,scale,phase=0){
   at(x,y,phase,scale,()=>{
    for(let i=0;i<8;i++){c.rotate(PI/4);p('M0 -15L3 -7L0 -2L-3 -7Z','#d8a44b','#613125',.8);l('M0 -12V-8',sun,.9)}
    e(0,0,3,3,sun,ink,1.3)
   })
  }
  c.lineCap='round';c.lineJoin='round';
  return {p,l,v,e,g,glow,at,bolt,brass,red,steel,gear,ram,rosette};
 }
 D[1]=function(c,t,a=0,lag=a){
  c.save();
  const {p,l,v,e,g,glow,at,bolt,brass,red,steel,gear,ram,rosette}=brush(c);
  const {buckle=0,roll=0,dip=0,flag=0,power=1,shock=0,echo=0}=motion(c).options.wreck||{};
  const kick=max(0,a-lag),pressure=.43*a+.57*lag;
  const bob=sin(t*2.1)*2.5*power+11*pressure+13*buckle,shunt=8*pressure+sin(t*1.3)*1.3+5*shock;
  function leg(x,y,k,h,f,dir,r,near){
   const slot=f<0?0:f>80?2:1,foot=step(c,1,20,slot/3);
   const dx=k+sin(t*2.1+x)*2+pressure*dir*12+foot.knee,dy=h+bob*.64-foot.up;
   if(motion(c).options.limbs?.[slot]===false){
     ram(x+shunt,y+bob,(x+dx)/2,y+bob+23,r*.79,false);
     gear((x+dx)/2,y+bob+23,10,-.4+(slot+1)*buckle);
     l('M'+((x+dx)/2)+' '+(y+bob+24)+'l-5 9 2 7',gold,1.6);
     return;
   }
   f+=foot.x;
   ram(x+shunt,y+bob,dx,dy,r,near);
   ram(dx,dy,f,-15.17*r+foot.y,r*.8);
   at(f,-15.17*r+foot.y,foot.roll,r*dir,()=>{
    p('M-15 0L-5 -8L12 -6L24 2L33 7L35 14H12L6 11L1 14H-22L-18 5Z',brass(-6,15));
    p('M-18 3L1 -1L12 4L8 11H-20Z',red(0,12),ink,1.7);
    l('M-20 12H-2L5 8M13 12H32M14 2L22 7L24 13',ink,1.9);
    l('M15 1L28 7M-14 4H-1',sun,1.3);
    gear(0,-2,10,-t*.36)
   },r);
   gear(dx,dy,16*r,dir*(t*.32+a*.6),true);
   if(near)gear(x+shunt,y+bob,15*r,t*.2)
  }
  leg(63,-88,110,-64,117,1,.94,false);
  leg(-12,-84,-83,-63,-99,-1,.96,true);
  at(shunt,bob,0,1,()=>{
   // A pair of split standards, above the crenellated powder magazine.
   at(87,-145+17*flag,.074*sin(t*3)-.115*a+.19*lag+.93*flag-.16*shock,.79,()=>{
    p('M-2 37V-30L0 -37L3 -29V37Z',brass(-34,32),ink,1.65);
    p('M3 -29Q21 -35 42 -24L75 -27L58 -17L76 -12Q56 -3 38 -10L4 -8Z',red(-28,-7),ink,1.6);
    l('M5 -27Q22 -32 40 -22L65 -24M5 -11Q25 -16 43 -12',gold,1.4);
    p('M13 -24L21 -28L29 -24L29 -17L21 -13L13 -17Z','#3a1b31',sun,1.2);
    l('M13 -24L21 -20L29 -24M21 -20V-13',gold,1.1);
    v('M16 -24L21 -26L26 -24L21 -22Z',sun);
    l('M35 -20L48 -17L61 -18M30 -16L44 -13M6 -27V-12','#ff9160',.9);
    e(0,-34,3.7,3.7,sun)
   });
   for(let j=0;j<3;j++)at(60+16*j,-149+j*9,.27+j*.14+.09*lag+flag*(.29+.15*j),.93,()=>{
    p('M-7 25V-14H7V25Z',brass(-14,23));p('M-10 -12V-18H10V-12Z',gold,ink,1.6);
    e(0,-18,9,2.8,'#320f24',gold,1);
    for(let b=0;b<3;b++){
     const u=(b*.37+t*.47+j*.25)%1;
     glow(2*sin(t*4+b)+u*(4+6*lag),-22-(17+15*lag)*u,(4+3*lag)*(1-u),'#ff6a25',(.76+.24*a)*power)
    }
   });
   p('M-48 -114L-32 -155L12 -176L46 -168L75 -154L103 -125L108 -102L81 -68L20 -56L-17 -64Z',steel(-170,-64));
   p('M-28 -135L-25 -160L20 -174L51 -165L84 -141L95 -114L79 -102L11 -105Z',red(-175,-98));
   // Seven brass merlons, with small arched firing ports.
   for(let j=0;j<7;j++){
    const x=-21+16*j,y=-157-16*sin(PI*j/6)+j*2;
    at(x,y,.108*(j-2),1,()=>{
     p('M-8 27V-4H-5V-10H5V-4H9V26Z',brass(-11,30),ink,1.6);
     v('M-4 18V6Q0 -1 4 6V18Z',ink);
     v('M-1.5 15V7Q0 4 1.5 7V15Z','#ff8240');
     glow(0,11,12,'#ff8b2b',lag*.8);l('M-4 -8H4',sun)
    })
   }
   p('M-41 -124Q16 -174 80 -132L104 -123L114 -108L97 -77Q53 -51 -22 -66Z',red(-144,-65));
   p('M27 -144Q62 -150 85 -134L107 -126L113 -115L88 -117L77 -126L28 -130Z',brass(-143,-118),ink,1.8);
   p('M26 -105L91 -106L110 -116L97 -94L75 -84L53 -85L35 -91Z',red(-109,-83));
   l('M44 -110L83 -111L100 -116M51 -90L73 -88L92 -96',gold,2);
   for(let j=0;j<5;j++)bolt(46+11*j,-134+j*j*.75,1.65);
   for(let j=0;j<4;j++)at(58+9*j,-102,-.2,1,()=>v('M0 0L5 -1L2 7L-3 8Z',ink));
   p('M-28 -95L20 -75L74 -81L99 -93L91 -73L62 -62L16 -57L-26 -72Z',brass(-96,-58));
   l('M41 -128L46 -123M48 -128L53 -123M55 -128L60 -123M62 -128L67 -123M69 -127L74 -122M76 -123L81 -120M84 -120L88 -118','#eb8854',.9);
   l('M17 -64L41 -68L47 -72H63M21 -61L48 -65L52 -69H68M88 -116L102 -119','#f3bd73',.8);
   for(let j=0;j<10;j++)at(27+3.9*j,-68-j*.47,-.2,1,()=>l('M0 -4L2 0','#53263a',.85));
   if(window.RainMortalSkins?.loaded){
     RainMortalSkins.foundry(c,3,33,-123,162,133);
     for(let j=0;j<6;j++)glow(17+j*11.1,-78,6,'#68e9ff',(.28+.23*sin(j-t*2))*power);
   }
   gear(79,-80,15,-t*.4,true);
   // Dragon cannon. Recoil moves the whole barrel in the bronze breech.
   at(15*a+9*kick+8*shock+12*buckle,-117+5*roll,
     -.035+.032*sin(t*1.8)+a*.156+.081*kick-.45*dip+.14*shock-.03*echo,1,()=>{
    p('M-52 -22L6 -25L17 -10L13 20L-47 25Z',brass(-26,25));
    for(let j=0;j<4;j++)at(-39+10*j,0,0,1,()=>p('M-6 -23H2Q10 0 3 22H-5Q2 0 -6 -23Z',red(-27,23),ink,1.4));
    p('M-105 -5L-115 -29L-86 -41L-66 -40L-31 -26L-20 -11L-32 18L-74 29L-111 23Z',brass(-42,29));
    // Swept antlers with brass ridges.
    p('M-96 -26L-81 -49L-50 -57L-27 -73L-36 -54L-53 -46L-38 -44L-21 -52L-33 -36L-70 -24Z',brass(-65,-24));
    l('M-91 -30L-76 -45L-46 -54L-30 -68M-62 -40L-35 -40L-25 -49',sun,1.4);
    v('M-76 -36L-56 -46L-48 -43L-63 -35Z','#4f1931');
    l('M-73 -44L-70 -41M-69 -46L-66 -43M-65 -47L-62 -44M-61 -48L-58 -45M-57 -50L-54 -47M-53 -51L-50 -48','#8a4b34',.9);
    p('M-137 -10H-74L-60 14L-130 19Z','#1c1324');
    for(let j=0;j<4;j++)at(-125+j*12,0,0,1,()=>v('M-4 -6L2 -5V10L-4 12Z','#903327'));
    e(-134,3,11,21,brass(-20,24),ink,2.7);
    e(-136,3,7.5,16.5,ink,gold,1.4);
    e(-137,3,4+2*a,11+3*a,'#ff471e',null);
    glow(-137,3,15+9*a,'#ff7923',(.67+a*.3)*power);
    e(-138,3,2.6+1.4*a,7,power>.26?sun:'#60304a',null);
    at(-77,14,-.09-.08*sin(t*2.1)-.33*a-.1*lag-.34*buckle+.36*dip,1,()=>{
     p('M-59 -1L-50 6L-42 3L-27 9L-8 3L14 -8L9 9L-6 20L-49 18L-62 7Z',brass(-2,20));
     p('M-51 6L-50 -8L-43 6M-36 7L-31 -3L-28 8M-19 6L-14 -5L-12 5',sun,ink,1.35);
     l('M-54 9L-46 14L-9 15L5 8','#fee294',1.6);
     l('M-42 13L-40 9M-37 14L-35 10M-27 13L-25 9M-18 14L-17 11M-8 13L-6 9','#82432a',.95);
     for(let j=0;j<3;j++)bolt(-39+j*11,12,1.55)
    });
    p('M-151 -19L-141 -27L-130 -23L-118 -18L-112 -33L-86 -44L-61 -35L-33 -32L-49 -21L-36 -17L-52 -6L-43 3L-67 17L-95 8L-103 -3L-130 -8L-149 -6Z',red(-43,17));
    p('M-149 -20L-141 -25L-112 -14L-100 -26L-77 -36L-55 -32L-68 -24L-97 -18L-106 -8L-123 -8L-149 -7Z',brass(-32,-5),ink,1.7);
    p('M-135 -8L-131 5L-125 -7M-111 -8L-105 6L-100 -5',sun,ink,1.6);
    v('M-142 -19L-131 -16L-137 -12L-144 -14Z',ink);
    l('M-128 -13L-113 -10L-100 -24L-80 -33L-60 -32',sun,1.35);
    for(let j=0;j<3;j++)at(-97+j*15,-14-j*4,-.23,1,()=>{
     for(const y of [0,10]){
      e(0,y,6,4.8,ink,gold,1.15);glow(0,y,8,cyan,.5+.3*sin(t*4+j));
      e(0,y,4,2.45,cyan,null);e(-1,y,1.2,2.25,'#fff',null)
     }
    });
    l('M-118 -21Q-106 -43 -78 -42L-49 -34',gold,1.7);
    p('M-57 -15L-29 -26L-35 -17L-21 -11L-42 -2L-60 6L-53 -6Z',brass(-26,5),ink,1.8);
    l('M-55 -9L-37 -16M-52 -6L-33 -14M-48 -3L-35 -10M-97 3Q-88 13 -75 11M-92 10L-89 14M-87 11L-84 15M-82 13L-79 16',gold,1);
    l('M-134 -20L-132 -17M-130 -18L-128 -15M-126 -16L-124 -13M-122 -15L-120 -12M-114 -9L-111 -13','#743335',.96);
    if(window.RainMortalSkins?.loaded){
      c.save();
      // Fix the mask to the upper jaw. Leave the muzzle and the lower
      // mandible clear so they recoil independently with the blast.
      c.clip(contour('M-151 -77H4V22L-68 18L-86 6L-108 -2L-122 -9L-141 -8Z'));
      RainMortalSkins.foundry(c,5,-90,-22,143,103,-.04);
      c.restore();
    }
    gear(-60,12,11,t*.45);
    l('M-113 -9C-90 19 -91 47 -128 38Q-137 35 -126 27',ink,4.8);
    l('M-113 -9C-90 19 -91 47 -128 38Q-137 35 -126 27',gold,2.3);
    if(a>.01){
     // The outer flame leads the blast. The gun slide absorbs the recoil.
     glow(-143,2,20+14*a,'#ff7722',a);
     at(-139,3,0,.38+.62*a+.06*kick,()=>{
      c.save();c.globalAlpha*=a;
      v('M-1 -9L-27 -25L-22 -11L-39 -14L-31 -4L-45 0L-28 5L-37 16L-20 11L-24 25L-2 9Z','#ff792b');
      v('M-1 -7L-23 -18L-15 -6L-34 -9L-23 -1L-40 0L-21 5L-29 12L-13 7L-18 17L1 6Z','#ffe384');
      v('M1 -5L-14 -7L-8 -3L-30 0L-13 3L-18 9L1 4Z','#fffde5');
      c.restore()
     })
    }
   });
   gear(13,-111,32,-t*.13-.68*a-1.17*buckle);rosette(13,-111,.94,t*.27+.62*lag+roll);
   e(13,-111,4.6,4.6,power>.2?cyan:ink,ink,1.6);glow(13,-111,14,cyan,.36*power)
  });
  leg(22,-79,-14,-53,8,-1,1,true);
  c.restore()
 };
 // A six-part Fresnel lens held in a brass gimbal. Each broken segment
 // opens out when the Founder draws the beam into the edge of his blade.
 function sinan(c,t,a,lag,bare){
  c.save();
  const {p,l,v,e,g,glow,at,bolt,brass,red,steel,gear,ram,rosette}=brush(c);
  const follow=a-lag, bend=sin(PI*a);
  const last=motion(c).options.last;
  const {time=0,shock=0,sink=0,nod=0,bow=0,slip=0,hem=0,settle=0}=last||{};
  // With the lens gone the Founder has no mechanical supports left.
  // His weight rolls down onto the rear boot; cloth and chin arrive late.
  const b=sin(t*1.6)*1.7*(1-sink)+(bare?8+9*a-5*bend:3*lag)+39*sink-3*shock;
  const lean=(bare?-4-8*a:-6*a)+9*shock+16*slip+7*bow;
  const tilt=.021*sin(t*1.9)-(bare?.10+.13*a:.064*a)+.16*shock-.15*sink-.26*bow+.048*settle;
  const cloth=sin(t*2.1)*.042-(bare?.14+.22*lag+.29*follow:.09*lag+.19*follow)-.09*shock+.088*hem;
  const hx=(bare?-47-19*a-3*bend:-47-15*a)-17*slip+23*nod;
  const hy=b+(bare?-96+15*a-12*bend:-84-18*a)+19*slip+6*nod;
  const release=last&&window.RainFall?.loose(time,.37,.54,11);
  const hand=(bare?1.09-1.70*a:.54-.52*a)+.026*sin(t*2)-.92*slip-.38*sink;
  const blade=release?hand*(1-release.u)-.123*release.u+.48*sin(PI*release.u)-.07*release.hop:hand;
  const swordX=release?hx+(-100-hx)*release.x:hx;
  const swordY=release?hy+(-16-hy)*release.y-release.lift:hy;
  const jet=g(-24,-107,49,-61,'#4e4156','#242338','#0a0d1f','#282439','#16172a');
  const warm=g(-21,-125,-3,-51,'#fde599','#d5983c','#9e501d','#ffdc7e');
  const silk=g(0,-115,40,-33,'#383444','#231e33','#131325','#343346','#171527');
  function leaf(x,y,s,r=0){
   at(x,y,r,s,()=>{
    p('M0 -9Q11 4 0 10Q-10 4 0 -9Z','#382330',gold,1.15);
    v('M0 -6L3 1L0 6L-3 1Z',sun);
   })
  }
  function band(x,y,n,step,theta,scale=1){
   at(x,y,theta,scale,()=>{
    for(let j=0;j<n;j++)at(j*step,0,0,1,()=>{
     l('M-4 0Q-2 -7 0 0T4 0M-3 2L0 5L3 2',gold,.95);e(0,-2,1.1,1.05,sun,null)
    })
   })
  }
  function lens(){
   const open=.7*a+.3*lag;
   at(44+sin(t*1.6)*2+10*open,-106+b+2*open,.025*sin(t*1.9),1,()=>{
    const glass=g(-10,-84,6,-42,'#fffef1','#77b3c0','#29556b','#82dddc','#e9d49c','#1b243a');
    glow(0,0,87,'#ffd569',.28+.32*a);
    e(0,0,57,57,'#15213b82',ink,6.5);e(0,0,57,57,null,gold,2.7);
    e(0,0,49,49,null,sun,1);e(0,0,43,43,null,'#569095',1.3);
    for(let j=0;j<6;j++)at(0,0,j*PI/3+.19+sin(t*.42)*.17+open*1.27+.17*follow,1,()=>{
     if(motion(c).options.limbs?.[j]===false){bolt(0,-44,3);return}
     p('M-7 -62L-5 -39L0 -24L6 -39L7 -62Z',brass(-63,-24),ink,1.5);
     at(0,-open*10-sin(t*2.25+j*1.8)*2.6,-.21*a,.98,()=>{
      p('M-32 -69L-25 -77L-7 -81L9 -79L17 -81L31 -72L27 -61L22 -47L10 -52L3 -48L-1 -53L-23 -48Z',glass,ink,2.3);
      v('M-32 -69L-25 -77L-18 -60L-23 -48Z','#a7e8e3');
      v('M-25 -77L-7 -81L9 -79L-7 -71L-18 -60Z','#f8ffffa6');
      v('M12 -76L30 -71L24 -57L8 -56Z','#2f537a');
      v('M-13 -77L-2 -79L-9 -54L-15 -51Z','#aaffff90');
      l('M-31 -69L-25 -77L-7 -81L9 -79L17 -81L31 -72L22 -47L10 -52L3 -48L-1 -53L-23 -48Z',sun,1.25);
      l('M-27 -67Q-6 -78 27 -66M-25 -62Q0 -72 26 -61M-23 -57Q0 -66 24 -55','#efffff',.8);
      l('M4 -80L-1 -68L6 -63L3 -49M-1 -68L-15 -62','#d7ffff',1.12);
      p('M-6 -82L0 -86L6 -82L2 -70L0 -66L-3 -70Z',brass(-85,-66),ink,1.5);
      if(a>0){
       c.save();c.globalAlpha*=a;
       v('M-26 -67L-10 -76L-18 -55L-22 -52ZM9 -76L18 -78L6 -49L1 -54Z','#f6fffeac');
       l('M-6 -78L10 -78M0 -85V-68',sun,1.4);c.restore()
      }
      e(0,-78,2,2,sun,null);glow(0,-76,15,'#ffdf7d',.41+.2*cos(t*2+j));
      p('M-10 -51L-2 -55L7 -52L5 -46L-6 -46Z',brass(-56,-45),ink,1.2);bolt(-1,-50,1.6)
     })
    });
    at(0,0,-t*.23-lag*1.55,1,()=>{
     for(let j=0;j<24;j++){
      c.rotate(TAU/24);
      l(j%3?'M0 -45V-39':'M0 -47V-35',j%3?gold:sun,j%3?1.05:1.95)
     }
    });
    gear(0,0,29,t*.09,true);
    e(0,0,17,17,g(0,-18,0,18,'#ffe78c','#fffef1','#ffb951'),gold,1.5);
    glow(0,0,44,'#ffce52',.52+.44*a);e(0,0,9,9,'#fffdf2',null)
   })
  }
  if(!bare){
   lens();
   // Slivers of refracted light converge on the spine of the sword.
   if(a>.01){
    c.save();c.globalAlpha*=a*a;
    const lx=44+sin(t*1.6)*2+7*a+3*lag,ly=-106+b+1.4*a+.6*lag;
    const tx=hx-78*cos(blade),ty=hy-78*sin(blade);
    for(let i=-1;i<=1;i++){
     c.beginPath();c.moveTo(lx,ly+i*41-12);c.lineTo(tx,ty);c.lineTo(lx,ly+i*41+12);
     c.fillStyle=i===0?'#ffdd846b':'#7bffed48';c.fill();
     c.beginPath();c.moveTo(lx,ly+i*41);c.lineTo(tx,ty);
     c.strokeStyle=i===0?sun:cyan;c.lineWidth=i===0?2:1;c.stroke();
    }
    c.restore()
   }
  }
  // A split back hem, a stiff brocade lining and two planted riding boots.
  at(10+lean*.5,-75+b*.45-6*hem,cloth,1,()=>{
   // A worn silk hem catches the late light independently of the waist.
   c.transform(1,.026*sin(3*t+.7)-.075*follow,0,1+.052*sin(t*2.1),0,0);
   p('M8 -18Q48 -12 60 15Q72 33 105 43L88 48L101 54Q68 62 23 46L0 25Z',bare?g(48,8,29,44,'#956772','#392d46','#170f23','#5f4860','#2c243e'):red(-14,57));
   if(bare){
    v('M14 -15Q43 -9 60 17Q67 29 88 39L64 30Q32 3 14 0Z','#302338ab');
    v('M16 15Q48 44 88 47Q57 50 26 39Z','#92657973');
    v('M46 25Q61 43 86 47L70 44L59 43Z','#130f20');
    l('M23 42Q54 55 92 54L85 49M40 42Q61 51 75 50M47 5Q58 13 60 20Q72 34 96 43','#dc9873',1.05);
    l('M43 46l3 3m1 -2l3 3m1 -2l3 3m1 -2l3 3m1 -2l3 3M78 52h6m-14 -1h4','#e8c093',.73);
    v('M12 -4Q46 -4 57 19Q70 37 93 42Q54 40 27 20Z','#211d30');
    l('M13 -13Q48 -8 58 17Q72 36 97 43M42 39L68 48L89 51M30 5L43 12M42 8L49 16','#665470',1.2)
   }else{
    v('M5 -7Q47 0 44 23Q66 41 87 41Q53 45 24 21Z','#46102a91');
    l('M29 8Q48 21 52 29M34 15L49 25M47 17Q63 37 87 43','#ed875f',.8);
    l('M13 -11Q47 -8 57 15Q69 36 96 43Q74 47 54 37M20 38Q56 56 91 54',gold,2);
    band(48,39,6,8,.28,.82)
   }
  });
  c.save();c.translate(lean*.6*slip,0);c.scale(1,1-.43*sink);
  p('M-17 -67L32 -68L49 -17L20 -9L-20 -15L-42 -18Z','#15101d');
  c.restore();
  for(const [x,d] of [[bare?40:33,1],[bare?-41:-32,-1]]){
   const m=motion(c),f=step(c,d,23);
   // The toe stays planted while each greave turns on its own ankle.
   const tucked=d>0?sink:0;
   at(x*(1-.59*m.walk)+f.x+(d>0?23*slip:-5*sink),-1.17+f.y-10*tucked,-1.43*tucked,d,()=>{
    c.transform(1,0,(f.x*.68-f.knee)*d/61-(d<0?.11*sink:0),1+f.y/62-(d<0?.36*sink:0),0,0);
    p('M-16 -63L8 -62L13 -37L6 -13L9 -8L22 -4L22 0H-10L-13 -7L-8 -18L-12 -37Z',steel(-60,0));
    p('M-10 -32L10 -34L7 -12L-9 -10Z',bare?'#47333b':jet,ink,1.7);
    l('M-9 -29L6 -30L4 -15L-5 -13M-10 -7L7 -8L16 -4M-10 -2H20',bare?'#9d805e':gold,1.45);
    if(!bare){leaf(0,-23,.57);bolt(-4,-7,1.8)}
    else{
     p('M-14 -54L5 -55L11 -49L10 -36L-10 -34Z',jet,ink,1.65);
     l('M-6 -52L4 -52L8 -48L7 -39M-7 -40L6 -43M-3 -38L5 -40','#796068',1.3)
    }
   },1)
  }
  // Left arm passes behind the sash; claw tips articulate separately.
  at(21+lean+114*sin(tilt),-114+b,(bare?-.43-.88*a+.22*lag:-.21-.43*a)+.15*bow-.16*shock,1,()=>{
   p('M-13 0L6 -10L21 -4L30 21L40 33L29 51L12 34L-2 28Z',silk);
   p('M18 39L32 26L42 37L34 52Z',steel(27,51),bare?ink:gold,1.8);
   p('M32 52L37 41L45 48L52 56L46 59L41 55L37 63L33 62Z','#905d4d');
   for(let j=0;j<3;j++)at(37+j*3,54,.19-.16*j+.05*sin(t*2+j),1,()=>{
    p('M-1 -2L2 0L1 8L-2 11L-3 4Z',brass(0,10),ink,1.1)
   });
   if(!bare){rosette(16,15,.8);l('M3 27L15 32L27 22',gold,1.3)}
  });
  at(lean*.55,0,-.06*follow,1,()=>{
  p('M-20 -80L22 -89Q39 -47 67 -23L49 -12L26 -20L5 -14L-21 -18L-44 -12L-53 -18Z',jet);
  v('M-17 -71L-6 -63L-28 -20L-44 -17Z','#413852');
  v('M13 -65L28 -53L53 -20L35 -25Z','#070c1b');
  if(!bare){
   p('M-16 -76Q-7 -47 -26 -10L-47 -16L-31 -67Z',silk,gold,1.75);
   p('M1 -71L21 -77L36 -40L58 -16L35 -8L9 -20Z',silk,gold,1.8);
   l('M-28 -62L-41 -21L-29 -17L-15 -51M8 -60L15 -25L34 -15L50 -19L32 -40L20 -68',warm,2);
   for(let j=0;j<4;j++){leaf(-23-j*3,-53+j*9,.53,.34);leaf(19+4*j,-54+j*11,.62,-.4)}
   rosette(0,-34,.75,t*.1);band(-18,-19,4,8,.056);band(37,-18,3,8,-.26,.73)
   l('M14 -45Q27 -36 25 -21M28 -43Q35 -31 44 -24M-27 -59Q-35 -41 -36 -25','#b97848',1.05);
   l('M15 -41L20 -36M16 -38L21 -33M17 -35L21 -30M18 -32L22 -27M35 -30L33 -28M38 -28L36 -26M41 -26L39 -24M-36 -32L-32 -35M-36 -28L-32 -31M-36 -24L-32 -27','#ffd894',.8);
  }else{
   v('M-8 -63L-14 -38L-20 -20L-2 -30L5 -62L4 -25L30 -18L16 -51Z','#0a0d1c88');
   l('M-43 -19L-20 -25L-2 -20L20 -25L40 -22L53 -19M-10 -67L-23 -25M2 -55L-2 -23M12 -55L25 -26M34 -45L52 -25','#746579',1.5);
   l('M-42 -17L-23 -22L-12 -20M20 -22L36 -19M46 -18l8 2','#c3886e',1.05);
  }
  },1-b/88);
  at(lean,b,tilt,1,()=>{
   if(window.RainMortalSkins?.loaded){
     RainMortalSkins.coat(c,bare?'7bare':'7',21,-118,bare?123:135,.008*sin(t*2),-.05-.46*tilt+.027*a-.52*nod,1,!!last);
     if(!bare)glow(-20,-154,5,cyan,.18);
   }else{
     p('M-17 -144L7 -144L32 -124L25 -68L-32 -68L-31 -105L-41 -122Z',silk);
     e(-8,-150,20,27,'#ae8773',ink,2);
   }
  });
  // Sword arm. The hand leads the draw and the sleeve follows it.
  if(bare&&follow>.015){
   // The afterimage travels down with the cutting edge only, never on recovery.
   c.save();c.translate(hx,hy);c.rotate(blade);c.globalAlpha*=min(.78,follow);
   const sweep=min(1,1.5*follow);
   c.beginPath();c.arc(0,0,96,PI,PI+sweep);
   c.quadraticCurveTo(-76,-37*sweep,-38,0);c.fillStyle='#d8e8f565';c.fill();
   c.beginPath();c.arc(0,0,96,PI,PI+sweep*.79);c.strokeStyle='#fef2db';c.lineWidth=1.6;c.stroke();
   c.restore()
  }
  at(swordX,swordY,blade,1,()=>{
   if(bare)motion(c).options.edge?.(c,-97,1);
   p('M16 -3L20 1L14 4L-15 3L-15 -3Z','#674334',ink,1.7);
   for(let j=-10;j<=13;j+=4)at(j,0,0,1,()=>l('M-1 -2L1.5 2',gold,1.1));
   p('M-11 -5L-43 -4L-81 -3L-97 1L-76 5L-10 5Z','#fffced',ink,2.6);
   v('M-11 1L-93 1L-75 4L-12 4Z',bare?'#c1c0bf':'#ffca55');
   l('M-16 -4L-56 -3L-82 -2L-94 1',sun,1.7);
   if(!bare){
    l('M-21 -1H-61L-76 1H-43','#ffca53',.95);
    if(a>.01){
     c.save();c.globalAlpha*=a*a;
     v('M-90 1L-79 -2L-78 -17L-76 -3L-42 0L-76 3L-78 17L-80 3Z','#fffecb');
     l('M-89 0L-45 0',cyan,1.45);c.restore()
    }
    glow(-85,1,11,'#fff3a2',.44+a*.54);glow(-29,0,12,'#ffcd46',.65)
   }
   p('M-13 -15L-8 -6L-9 9L-14 14L-12 3L-17 -1Z',brass(-14,14),ink,1.7);
   e(-12,0,3.5,3.5,sun,ink,1)
  });
  const sx=lean+21*cos(tilt)+118*sin(tilt),sy=b+21*sin(tilt)-118*cos(tilt);
  if(window.RainMortalSkins?.loaded){
    RainMortalSkins.arm(c,sx,sy,hx,hy,43,bare?1.53:1.86,0);
    if(!bare)rosette(sx,sy,.77);else bolt(sx,sy,2.9);
  }else l('M'+sx+' '+sy+'L'+hx+' '+hy,silk,14);
  at(hx,hy,hand*.53-.69*nod,1,()=>{
   p('M-9 -4L0 -9L7 -5L7 6L-3 7L-8 4Z','#c28058',ink,1.7);
   l('M-5 -5L-5 3M-1 -6V4M3 -5V3','#663d42',1.3)
  });
  c.restore()
 };
 D[7]=(c,t,a=0,lag=a)=>sinan(c,t,a,lag,false);
 D['7bare']=(c,t,a=0,lag=a)=>sinan(c,t,a,lag,true);
 // Two heavy foot soldiers reuse a boot and a segmented cuisse. Their
 // armour, weapons, insignia and attack silhouettes are all individual.
 function greaves(c,B,metal,trim,load){
  const {at,p,e,v,l,brass,steel,bolt}=B;
  for(const [x,k] of [[23,1],[-15,-1]]){
   const f=step(c,k,13),w=motion(c).walk;
   at(x*(1-.67*w)+f.x,-1+f.y,0,k,()=>{
    // A slight knee bend without sliding the sole or toe.
    c.transform(1,0,.18*k*load+(f.x*.7-f.knee)*k/44,1-.105*load+f.y/46,0,0);
    p('M-15 -44L0 -47L7 -27L3 -12L7 -7L18 -4L19 0H-9L-8 -8L-11 -24Z',steel(-46,0),ink,2);
    p('M-10 -26L4 -30L8 -23L5 -9L-7 -7Z',metal,ink,1.55);
    l('M-7 -25L5 -25L3 -12L-4 -11M-7 -8L4 -9L10 -5M-6 -2H15',trim,1.3);
    l('M-3 -22L2 -20L-2 -17M-6 -16L0 -14','#f7ddb9',.8);
    e(0,-28,6,5,brass(-30,-23),ink,1.5);bolt(0,-28,2.1);
    v('M3 -6L10 -4L13 -2H9Z','#ffd693')
   },1)
  }
 }
 D['1a']=function(c,t,a=0,lag=a){
  c.save();
  const B=brush(c),{p,l,v,e,g,glow,at,bolt,brass,red,steel,gear,rosette}=B;
  const load=.76*a+.24*lag,lift=1.36*sin(t*2.21)+load*6;
  greaves(c,B,red(-28,-8),gold,load);
  // Mason's mallet rises behind a sloped shoulder.
  const mx=29-5*load,my=-44+lift+4*a,mallet=.22+.49*lag+.035*sin(t*2.3);
  at(mx,my,mallet,.97,()=>{
   p('M-3 -31H3V24H-3Z',brass(-30,20),ink,1.85);
   for(let j=0;j<4;j++)at(0,-20+j*4,0,1,()=>l('M-3 0L3 1',ink,1));
   p('M-17 -42H11L17 -38L18 -25L8 -22H-18L-21 -32Z',steel(-42,-22),ink,2);
   p('M-22 -43H-15V-22H-22L-25 -31ZM8 -42H14V-23H8Z',brass(-42,-22),ink,1.45);
   l('M-12 -39H6M-12 -25H6','#d4d4d7',.9);rosette(-3,-32,.52)
  });
  at(-load*3,lift,-.126*a,1,()=>{
   p('M-19 -73L-7 -83L13 -78Q32 -75 33 -55L20 -45L29 -27L11 -27L0 -34L-14 -26L-23 -31L-18 -47Z',steel(-90,-27));
   for(let j=0;j<3;j++)at(1,-57+j*9,0,1,()=>{
    p('M-19 -4Q0 3 23 -6L26 5L4 9L-20 5Z',red(-4,9),ink,1.7);
    l('M-17 3L4 7L22 3',gold,1.1);
    for(let j=0;j<4;j++)bolt(-9+j*8,2,1.35)
   });
   p('M12 -74L24 -78L39 -68L42 -56L29 -58L16 -55L9 -64Z',red(-79,-54));
   l('M14 -68L24 -75L36 -67L39 -59L30 -62L16 -59',gold,1.5);
   rosette(25,-66,.58);
   const armX=mx+load*3,armY=my-lift,turn=.126*a;
   const wx=armX*cos(turn)-armY*sin(turn),wy=armX*sin(turn)+armY*cos(turn);
   at(28,-58,atan2(wy+58,wx-28)-PI*.5,1,()=>{
    p('M-7 0L7 -2L10 15L4 21L-8 17Z',steel(-1,21),ink,1.7);
    l('M-5 2L6 1M-6 6L7 5M-6 10L8 9',gold,1.5)
   },hypot(wx-28,wy+58)/16);
   gear(wx,wy,7,t*.27+mallet);
   // Fluted helm and the copper ram's curled horn.
   p('M-22 -76L-19 -92L-7 -98L1 -104L8 -97L16 -88L14 -72L4 -62L-14 -67Z',brass(-103,-65));
   p('M-22 -84L4 -87L0 -75L-15 -72Z',ink,ink,1);
   v('M-19 -81L-5 -83L-10 -79L-18 -78Z',cyan);glow(-14,-80,7,cyan,.6);
   l('M-19 -87L-1 -90L2 -98M-14 -86L-9 -95L0 -99M-18 -77L-10 -70L-5 -71',sun,1.12);
   e(6,-80,12,13,red(-93,-67),ink,1.8);
   l('M3 -69Q21 -79 9 -87Q-2 -93 -4 -81Q-4 -75 4 -76Q11 -79 4 -82',ink,5.7);
   l('M3 -69Q21 -79 9 -87Q-2 -93 -4 -81Q-4 -75 4 -76Q11 -79 4 -82',gold,3.3);
   l('M-2 -86Q4 -93 11 -86M5 -77L7 -80',sun,1.1)
  });
  if(motion(c).options.shield===false){
    at(-19-6*load,-54+lift,.35-.45*a,1,()=>{
      p('M-6 -9L3 -7L6 9L1 16L-8 12Z',steel(-6,13));
      gear(-1,7,7,t*.5);l('M-5 8L-12 14L-11 18M0 12L-6 20',gold,1.6)
    });
  }else at(-29-14*a,-45+lift+5*a,-.14+.17*a,1,()=>{
   p('M-20 -27L-11 -34H12L21 -23L18 22L9 30H-13L-22 20Z',steel(-34,31));
   p('M-21 -25L-13 -32L3 -31L12 -24L10 21L2 29H-14L-23 20Z',g(-12,-31,2,26,'#bcb6a8','#696678','#2a3046','#80796f'),ink,2);
   l('M-19 -24L-12 -29L1 -28L8 -22L6 18L1 25H-12L-20 18Z','#f5c589',1.35);
   l('M-19 -14L-13 -11L-15 -4L-6 0M5 -25L-1 -14L4 -9M-17 19L-8 12L-12 7M-3 23L-1 16L4 14','#2b2032',1.5);
   for(let y of [-20,15])at(0,y,0,1,()=>{
    p('M-23 -3L12 -3L19 -6V2L10 4H-23Z',brass(-5,5),ink,1.35);
    bolt(-17,0,1.65);bolt(4,0,1.65)
   });
   gear(-6,-2,12,-t*.12-1.14*a);e(-6,-2,5,5,cyan,gold,1.35);glow(-6,-2,10+8*a,cyan,.52+.4*a);
   if(a>.01){
    c.save();c.globalAlpha*=a;
    l('M-20 -17L-21 -3M-21 3L-21 12M-21 19L-13 26H1',cyan,1.4);
    v('M-6 -10L-4 -4L3 -2L-4 0L-6 6L-8 0L-15 -2L-8 -4Z','#ffffe3');c.restore()
   }
  });
  c.restore()
 };
 D['1b']=function(c,t,a=0,lag=a){
  c.save();
  const {p,l,v,e,g,glow,at,bolt,brass,steel,gear}=brush(c);
  const violet=g(0,-24,0,19,'#ff95c5','#ba286f','#5a184e','#1b193d');
  const y=-58+sin(3.5*t)*2.7-8*a;
  const tilt=.071*sin(t*2.6)-.11*a+.085*lag;
  at(-6*a,y,tilt,1,()=>{
   // Veined wings pivot on independent bearings.
   for(let j=0;j<2;j++)at(7+j*5,-10,-.36+.26*j+.18*sin(t*23+j)+(.236+.23*j)*a,.87+.13*j,()=>{
    p('M0 0Q19 -27 48 -11L40 -1L18 7Z','#d8a4f496','#311942',1.7);
    l('M2 0Q21 -20 44 -11L22 -3L13 4M21 -11L22 -3M33 -14L30 -6','#ffe0ff',1);
    l('M2 3L39 -1L48 -11','#c45bd9',1.3)
   });
   for(let i=0;i<3;i++)at(-11+13*i,9,.12*sin(t*4+i)+.13*i+.38*(1-i)*a-.29*lag,.88,()=>{
    p('M0 -2L12 8L6 16L13 24L3 20L0 14L5 9L-4 2Z',steel(-1,23),ink,1.7);
    bolt(8,9);l('M4 17L9 21',gold)
   });
   // A thrown hook on a slipping brass chain.
   at(-17,10,-.35+.09*sin(t*3)+.09*a+.12*lag-tilt,1,()=>{
    const reach=15+10*a+1.5*lag;
    for(let j=0;j<6;j++)at(-reach*j/7,reach*j/6,-.85,1,()=>{
     e(0,0,3.9,1.8,ink,gold,1.25)
    });
    at(-reach*6/7,reach,.13+.10*sin(t*4)+.15*(a-lag),1,()=>{
     glow(-10,6,12,'#ffab46',.77*a);
     p('M0 -4L5 -3L2 8Q-3 20 -15 11L-18 0L-9 5L-12 8Q-8 12 -4 7Z',brass(-4,14),ink,1.75);
     l('M-16 4Q-12 16 -4 10L2 1',sun,1.1)
    })
   });
   p('M-27 -3Q-22 -20 3 -20Q29 -22 39 -2L42 8L24 16L-15 15L-29 6Z',violet);
   for(let i=0;i<3;i++)at(11+i*9+i*2*a,-6+i*3-i*2*a,.13-.14*i*a,.88,()=>{
    p('M-6 -11L1 -10Q13 0 5 20L-2 23Q4 6 -6 -11Z',violet,ink,1.6);
    l('M-3 -9Q7 0 3 16','#ff97a3',1.35);bolt(4,9,1.4)
   });
   p('M-22 -6L-16 -21L-1 -26L15 -18L17 1L4 12L-9 10Z',violet);
   l('M-18 -6L-13 -18L0 -23L12 -16L13 -2L3 9L-5 8',gold,1.45);
   l('M-5 -16L0 -13L0 0Q-1 6 -8 1L-9 -5L-5 -3','#fff3c4',2.35);
   e(0,-14,3.1,3.1,null,'#fff3c4',1.4);
   gear(-20,-4,8,t*1.23);
   p('M-38 -7L-27 -15L-20 -8L-21 7L-32 12L-43 6L-37 2Z',violet);
   p('M-47 0L-41 -9L-27 -6L-31 3L-41 5Z',ink,gold,1.4);
   v('M-45 0L-40 -6L-31 -4L-34 1Z',cyan);glow(-39,-2,10,cyan,.63);
   l('M-34 -11L-40 -21L-50 -22M-31 -12L-29 -24L-34 -31',ink,3);
   l('M-34 -11L-40 -21L-50 -22M-31 -12L-29 -24L-34 -31',gold,1.05);
   for(const [x,y] of [[-50,-22],[-34,-31]])e(x,y,2.25,2.25,cyan,ink,1.2)
  });
  c.restore()
 };
 D['7a']=function(c,t,a=0,lag=a){
  c.save();const B=brush(c),{p,l,v,e,g,glow,at,bolt,brass,red,steel,gear,rosette}=B;
  const up=1.6*sin(t*2.1),jet=g(-15,-47,29,-18,'#483048','#211e30','#543244');
  greaves(c,B,jet,'#f37d58',a*.5);
  at(3-4*a,up,0,1,()=>{
   // Wick keeper, wrapped in a salt-stained leather coat.
   p('M-7 -76L5 -82L22 -74L29 -52L20 -44L36 -19L15 -16L3 -22L-15 -18L-20 -23L-11 -48Z',jet);
   p('M3 -74L15 -72L21 -42L5 -23L-11 -21L-5 -44Z',red(-71,-27),ink,1.6);
   l('M2 -70L5 -45L-7 -25M9 -26L18 -21L30 -23M-15 -22L-9 -42',gold,1.5);
   p('M-13 -51L21 -55L22 -47L-13 -43Z',brass(-55,-44),ink,1.6);
   gear(4,-48,6,t*.3);
   p('M23 -65L32 -57L33 -44L40 -42L39 -35L26 -35L17 -50Z',steel(-64,-33),ink,2);
   for(let j=0;j<3;j++)at(27+j*2,-48+j*4,-.25,1,()=>l('M-5 0H6',gold,1.3));
   p('M2 -80L19 -77L34 -66L25 -55L12 -62Z',red(-80,-56));rosette(22,-68,.53);
   p('M-13 -85L-8 -96L8 -95L16 -84L10 -69L-9 -69Z',steel(-93,-69));
   v('M-15 -86L5 -85L-3 -78L-15 -80Z',ink);
   l('M-13 -83L-5 -82','#fff5a6',2.5);glow(-10,-82,10,'#ff5127',.65);
   l('M-10 -78L-2 -76L2 -79M-10 -74L-2 -72L2 -75',gold,1.25);
   p('M-21 -88L-9 -94L-6 -100L6 -102L15 -94L23 -90L13 -86L-6 -85Z',brass(-102,-85));
   l('M-14 -89L2 -93L15 -90M-5 -97L5 -99',sun,1.15);
   gear(10,-81,5.7,-t*.36);
   at(-12,-63,-.24+a*.24,1,()=>{
    p('M-13 3L-6 -13L7 -14L15 2L2 8Z',red(-14,8));
    l('M-11 2L-3 -11L6 -12L11 1L1 5',gold,1.45)
   })
  });
  const x=-30-10*a,y=-45+up-16*a;
  const swing=.052*sin(t*2.1)-.205*(a-lag)+.022*lag;
  const arm=(x,y,X,Y)=>{
   at(x,y,atan2(Y-y,X-x),hypot(X-x,Y-y)/24,()=>{
    p('M-3 -8L22 -6L27 4L4 9Z',steel(-8,9),ink,1.7);
    l('M6 -6L8 6M11 -5L13 5M16 -5L18 4',gold,1.45)
   },1)
  };
  arm(-15,-61+up,-25,-61-6*a+up);
  arm(-25,-61-6*a+up,x,y-35);
  gear(-25,-61-6*a+up,6,.25*t);
  at(x-35*sin(swing),y-35+35*cos(swing),swing,1,()=>{
   // Coral beacon. Brass cage, moving filament and a faceted halo.
   const heat=.78+.12*sin(t*8)+.24*a;
   glow(0,0,24+2*lag,'#ff6437',heat*.79);
   l('M-9 -22V-32Q0 -42 9 -32V-21',ink,4);
   l('M-9 -22V-32Q0 -42 9 -32V-21',gold,2.2);
   p('M-11 -23L9 -23L20 -10L18 12L8 24L-8 24L-18 13L-20 -10Z',g(-19,0,19,0,'#910c3a','#fe4b4f','#ffce72','#ff4c43','#7c1435'));
   l('M-17 -10L-12 -16L-8 -14L-5 -18L0 -14L5 -18L9 -14L13 -16L17 -10M-16 13L-11 17L-7 13L-3 17L1 13L6 17L10 13L13 15','#ffe796',1.05);
   for(let j=0;j<5;j++)at(0,-10+5*j,0,1,()=>l('M-18 -1Q0 4 18 -1','#8e233392',.9));
   for(let k of [-1,1])at(0,0,0,k,()=>{
    l('M5 -21Q14 1 5 22',ink,3.5);l('M5 -21Q14 1 5 22',gold,1.5);
    p('M8 -22L21 -10L20 12L8 23L17 10L17 -8Z',gold,ink,1.1)
   },1);
   at(0,0,0,.85+.1*sin(t*7),()=>v('M0 -15C1 -4 -9 1 -3 7Q1 14 5 5Q8 -1 0 -15Z',sun));
   glow(0,0,13+6*a,'#fff394',heat);
   if(a>.01){
    c.save();c.globalAlpha*=a;
    v('M-1 -20L2 -4L15 0L2 3L0 17L-2 3L-16 0L-2 -4Z','#ffffce');c.restore()
   }
   for(const sign of [-1,1])at(0,0,0,1,()=>{
    p('M-14 -23L-8 -27H8L14 -23L16 -19H-16Z',brass(-27,-19),ink,1.6);l('M-12 -21H12',sun)
   },sign);
   e(0,27,4,3,gold,ink,1);
   p('M-3 29L-3 36L1 40L3 29Z',red(29,40),ink,1.2);
   p('M-6 -38L-1 -41L6 -39L7 -34L2 -30L-5 -32Z',brass(-41,-32),ink,1.5);
   l('M-3 -37L-2 -32M1 -38L2 -33',dim,1.25)
  });
  c.restore()
 };
 D['7b']=function(c,t,a=0,lag=a){
  c.save();const B=brush(c),{p,l,v,e,g,glow,at,bolt,brass,steel,gear}=B;
  const bob=1+1.2*sin(t*2.4)+4*a,shift=-5*a;
  const fill=motion(c).options.print??min(1,.28+a*1.65+.27*lag),sweep=max(0,(a-.25)/.75);
  const elbowX=-11+shift,elbowY=-38+bob-17*sweep;
  const handX=-22-9.2*sweep-.94*sin(PI*lag),handY=-47+bob-15*a-8*sin(PI*a);
  const angle=1.24-1.72*sweep+.03*sin(t*3)+.23*(a-lag);
  const chalk=g(-16,-82,24,-43,'#fff8df','#ccdbe6','#778aa3','#e9f6ff','#73849b');
  // The lost right half is reconstructed by a travelling type bar.
  function print(){
   greaves(c,B,chalk,'#fff8de',a);
   at(shift,bob,0,1,()=>{
    p('M-18 -73L-4 -85L17 -79L25 -54L11 -42L26 -26L11 -21L-3 -30L-23 -27L-26 -34L-16 -45Z',steel(-77,-27));
    for(let i=0;i<4;i++)at(-2,-65+8*i,0,1,()=>{
     p('M-17 -5L-4 0L17 -6L20 2L-4 7L-18 2Z',chalk,ink,1.6);
     l('M-15 -2L-4 2L16 -3','#fffff6',1);
     l('M-9 2L-5 4M3 1L10 -1','#49617c',1)
    });
    p('M10 -77L24 -74L33 -55L21 -48L13 -58Z',chalk,ink,1.8);
    p('M22 -53L31 -55L37 -34L31 -27L24 -31Z',steel(-53,-25),ink,1.8);
    l('M25 -48L31 -49M26 -43L33 -44M27 -38L34 -39','#fff',1.4);
    p('M-17 -76L-19 -91L-8 -101L10 -98L18 -87L10 -71L0 -68Z',chalk);
    v('M-20 -86L1 -89L-3 -81L-17 -80Z',ink);
    l('M-18 -84L-6 -85',cyan,2);glow(-13,-84,6,cyan,.55);
    p('M-23 -89L-12 -95L-3 -104L4 -97L14 -96L20 -87L8 -91L-6 -89Z','#f5f3e9',ink,1.6);
    l('M-14 -79L-10 -73M-8 -80L-5 -73M-2 -82L0 -75','#303655',1.25);
    gear(8,-82,6,t*.29);
    at(-12,-62,.17-.36*a,1,()=>{
     p('M-13 -5L-2 -15L6 -12L12 2L-4 9L-17 6Z',chalk,ink,1.8);
     l('M-12 -3L-2 -12L6 -9M-11 3L-4 5L5 2','#f8ffff',1.3)
    })
   })
  }
  // A contour of isolated scan lines leaves real transparent gaps.
  const cut=5+shift+sin(t*4)*3+26*fill;
  c.save();c.beginPath();c.rect(-70,-108,70+cut,108);
  for(let j=0;j<24;j++)c.rect(cut,-104+j*4.4,6+28*(.5+.5*sin(j*13.2+t*2)),1.4+(j%3)*.55);
  // Preserve a sparse connection to the ground in the unprinted heel.
  for(let j=0;j<6;j++)c.rect(cut,-17+j*3,42,1.25);
  c.rect(cut,-2,42,2);
  c.clip();print();c.restore();
  for(let j=0;j<21;j++){
   const x=cut+4+18*(.5+.5*sin(j*8+t*3.2)),y=-97+j*4.4;
   c.fillStyle=[cyan,'#fefae8','#93a3c7'][j%3];c.fillRect(x,y,1+(j*7%10),j%3?1:2.5)
  }
  const line=-96+(t*.53%1)*87;
  glow(cut+10,line,min(12,-line),cyan,.65);c.fillStyle=cyan;c.fillRect(cut-5,line,32,1);
  // The elbow stays exposed while a scan reconstructs its bracer and blade.
  at(-13+shift,-60+bob,-.09+.29*sweep,1,()=>{
   p('M-5 1L5 0L4 18H-6Z',steel(0,18),ink,1.6);
   l('M-4 3H3M-4 8H3M-4 13H3M-4 16H3','#c7deed',1.35)
  },1.21-.90*sweep);
  gear(elbowX,elbowY,6,t*.4+lag,true);
  at(elbowX,elbowY,atan2(handY-elbowY,handX-elbowX),hypot(handX-elbowX,handY-elbowY)/17,()=>{
   p('M-1 -3H17V3H-1Z',steel(-3,3),ink,1.3);
   c.save();c.globalAlpha*=fill;
   p('M0 -6L14 -8L18 6L1 7Z',chalk,ink,1.6);l('M3 -5L5 5M8 -6L10 4M13 -6L15 5','#465271',1.25);
   c.restore()
  },1);
  at(handX,handY,angle,1,()=>{
   c.save();c.beginPath();c.rect(-9-26*fill,-8,27*fill+1,16);
   for(let j=0;j<4;j++)c.rect(-9-26*fill,-3+j*1.8,26*fill+2,1);
   c.clip();
   p('M-8 -3L-26 -3L-34.5 0L-29 2L-8 3Z','#e8f6fe',ink,1.8);
   v('M-9 0L-34 0L-26 2H-9Z','#3ad3e8');l('M-10 -2L-25 -2L-31 0','#ffffff',1.2);
   c.restore();
   glow(-8-25*fill,0,5,cyan,.4+.14*sin(t*4));
   c.fillStyle=cyan;c.fillRect(-9-23*fill,-2.33,1.1,4.66);
   p('M-10 0L-8 -3L11 -3L13 3L-8 3Z',chalk,ink,1.6);
   p('M-10 -9L-6 -5V5L-10 10L-10 2L-13 -3Z',steel(-7,6),ink,1.4);
   p('M-6 -4L-2 -7L5 -5L6 3L-2 6Z',steel(-7,5),ink,1.6);
   for(let j=0;j<3;j++){c.fillStyle='#eee8d6';c.fillRect(-4+j*3,-4,1.6,6)}
   l('M7 -2L10 2',ink,1.5);l('M10 -2L12 1',gold,1.2)
  });
  c.restore()
 };
})();
