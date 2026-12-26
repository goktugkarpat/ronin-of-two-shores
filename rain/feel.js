/* Impact feel: light, sparks, debris, rings, the hit pause and the wet air.
   Everything is baked once into one atlas; a frame only copies small sprites.
   World-space passes: under (wet deck), back (behind the cast), front (over it).
   skin() works on a single actor's own layer: hit glint and dissolve.
   stop() holds only the fighters. Sparks, rain, camera and sound keep running. */
(() => {
  'use strict';
  const {min,max,abs,sin,cos,PI,floor,exp,hypot,atan2}=Math,TAU=PI*2;
  const reduce=!!window.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const fract=v=>v-floor(v);
  let seed=90187;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const span=(a,b)=>a+(b-a)*rnd();
  const pick=list=>list[(rnd()*list.length)|0];
  // ---------------------------------------------------------------- atlas
  const W=2048,H=1400,atlas=document.createElement('canvas');
  atlas.width=W;atlas.height=H;
  const A=atlas.getContext('2d'),S={};
  let cx=2,cy=2,row=0;
  function cell(name,w,h){
    if(cx+w+2>W){cx=2;cy+=row+3;row=0}
    const s=S[name]={x:cx,y:cy,w,h};
    cx+=w+3;row=max(row,h);return s;
  }
  // Per-pixel sprite. fn(u,v) in -1..1 returns [r,g,b,a] with a in 0..1.
  function bake(name,w,h,fn){
    const s=cell(name,w,h),img=A.createImageData(w,h),d=img.data;
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      const c=fn((x+.5)/w*2-1,(y+.5)/h*2-1);
      d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=clamp(c[3])*255;
    }
    A.putImageData(img,s.x,s.y);
  }
  // Drawn sprite, centred, in its own logical units.
  function paint(name,w,h,k,draw){
    const s=cell(name,w*k,h*k);
    A.save();A.beginPath();A.rect(s.x,s.y,s.w,s.h);A.clip();
    A.translate(s.x+s.w/2,s.y+s.h/2);A.scale(k,k);A.lineJoin=A.lineCap='round';draw(A);A.restore();
    s.lw=w;s.lh=h;
  }
  const hash=(x,y)=>fract(sin(x*127.1+y*311.7)*43758.5453);
  function noise(x,y){
    const i=floor(x),j=floor(y),f=x-i,g=y-j,a=f*f*(3-2*f),b=g*g*(3-2*g);
    const p=hash(i,j),q=hash(i+1,j),r=hash(i,j+1),t=hash(i+1,j+1);
    return p+(q-p)*a+(r-p)*b+(p-q-r+t)*a*b;
  }
  const fbm=(x,y)=>noise(x,y)*.55+noise(x*2.1+7,y*2.1)*.3+noise(x*4.3,y*4.3+3)*.15;
  const tints={white:[232,244,255],gold:[255,196,92],amber:[255,128,40],red:[255,52,40],
    cyan:[70,222,255],jade:[62,244,196],rose:[255,120,190],water:[170,220,246]};
  const hot=(c,k)=>c.map(v=>v+(255-v)*clamp(k));
  function build(){
    const names=Object.keys(tints);
    // Two layers of the parry seal: an Iznik tulip border and a star.
    paint('seal',256,256,2,g=>{
      const gold='#ffd98a',teal='#35e3dc',blue='#2f7fe0',coral='#ff5d45';
      g.strokeStyle='#0d3a6e8c';g.lineWidth=28;g.beginPath();g.arc(0,0,107,0,TAU);g.stroke();
      g.strokeStyle=gold;g.lineWidth=2.1;g.beginPath();g.arc(0,0,122,0,TAU);g.stroke();
      g.lineWidth=1.2;g.beginPath();g.arc(0,0,92,0,TAU);g.stroke();
      g.strokeStyle=teal;g.lineWidth=.9;g.beginPath();g.arc(0,0,118,0,TAU);g.moveTo(88,0);g.arc(0,0,88,0,TAU);g.stroke();
      for(let i=0;i<12;i++){
        g.save();g.rotate(i*TAU/12);g.translate(0,-104);
        g.fillStyle=teal;g.strokeStyle='#ffe9bd';g.lineWidth=1;g.scale(.86,.92);
        g.beginPath();g.moveTo(0,8);g.bezierCurveTo(-11,6,-10,-5,-8,-12);g.bezierCurveTo(-5,-8,-3,-6,-2.5,-4);
        g.bezierCurveTo(-1.5,-8,-1,-11,0,-14);g.bezierCurveTo(1,-11,1.5,-8,2.5,-4);
        g.bezierCurveTo(3,-6,5,-8,8,-12);g.bezierCurveTo(10,-5,11,6,0,8);g.fill();g.stroke();
        g.fillStyle=i%2?coral:gold;g.beginPath();g.moveTo(0,5);g.quadraticCurveTo(-4,-1,0,-9);g.quadraticCurveTo(4,-1,0,5);g.fill();
        g.restore();
        g.save();g.rotate((i+.5)*TAU/12);g.translate(0,-104);
        for(const k of [-1,1]){
          g.save();g.scale(k,1);g.fillStyle=blue;g.strokeStyle=gold;g.lineWidth=.7;
          g.beginPath();g.moveTo(0,8);g.bezierCurveTo(6,6,9,-1,5,-10);g.bezierCurveTo(4,-3,1,0,0,8);g.fill();g.stroke();g.restore();
        }
        g.fillStyle=gold;g.beginPath();g.arc(0,-11,1.9,0,TAU);g.fill();g.restore();
      }
    });
    paint('star',256,256,2,g=>{
      for(let k=0;k<2;k++){
        g.lineWidth=k?1:2.4;g.strokeStyle=k?'#4df0ea':'#ffdf9c';
        const r=k?104:112;
        g.beginPath();
        for(let i=0;i<=16;i++){const a=i*TAU/16-PI/2,q=i%2?r*.765:r;g[i?'lineTo':'moveTo'](cos(a)*q,sin(a)*q)}
        g.closePath();g.stroke();
      }
      for(let i=0;i<8;i++){
        g.save();g.rotate(i*TAU/8);
        g.strokeStyle='#64f3ee';g.lineWidth=1.5;g.beginPath();
        g.moveTo(0,-74);g.bezierCurveTo(12,-70,17,-82,8,-88);g.bezierCurveTo(3,-90,1,-84,5,-82);
        g.moveTo(0,-74);g.bezierCurveTo(-12,-70,-17,-82,-8,-88);g.bezierCurveTo(-3,-90,-1,-84,-5,-82);g.stroke();
        g.fillStyle='#ff6a4c';g.beginPath();g.arc(0,-97,2.6,0,TAU);g.fill();
        g.fillStyle='#ffe6ae';g.beginPath();g.moveTo(0,-70);g.lineTo(2.4,-65);g.lineTo(0,-57);g.lineTo(-2.4,-65);g.fill();
        g.restore();
      }
    });
    // Shock ring: a hard leading lip with a torn, fading wake inside it.
    for(const n of ['gold','cyan','white'])bake('ring-'+n,256,256,(u,v)=>{
      // The lip swells and breaks around the circle, like foam, never a drawn line.
      const r=hypot(u,v),a=atan2(v,u),torn=smooth((fbm(cos(a)*2.6+5,sin(a)*2.6+5)-.3)*3.2)*.92+.08;
      const at=.92-.05*noise(cos(a)*4+2,sin(a)*4+9),lip=exp(-(((r-at)/(.016+.034*torn))**2));
      const wake=r<at?exp(-(at-r)/.17)*.62*noise(cos(a)*15+20+r*3,sin(a)*15+20):0;
      const c=hot(tints[n],lip*.85);return [c[0],c[1],c[2],(lip+wake)*torn];
    });
    // Four-point glint with an anamorphic streak.
    for(const n of ['gold','cyan','white'])bake('flare-'+n,192,192,(u,v)=>{
      const r=hypot(u,v),edge=clamp((1-r)*3);
      const h=exp(-abs(v)*46)*exp(-abs(u)*3.1),w=exp(-abs(u)*46)*exp(-abs(v)*5.4);
      const p=abs(u+v)/1.414,q=abs(u-v)/1.414,d=(exp(-p*60)*exp(-q*8)+exp(-q*60)*exp(-p*8))*.5;
      // The energy sits in the needles; the core stays a point.
      const k=exp(-r*r*190),i=h+w*.85+d+k+exp(-r*7)*.12;
      const c=hot(tints[n],k*1.3+(h+w)*.8);return [c[0],c[1],c[2],i*edge];
    });
    for(let n=0;n<3;n++)bake('smoke'+n,128,128,(u,v)=>{
      const r=hypot(u,v),f=fbm(u*2.4+n*9+4,v*2.4+n*5+9),a=clamp((1-r)*1.7)*clamp((f-.28-r*.25)*2.6);
      const l=200+45*clamp(.5-v*.6+f*.3);return [l*.86,l*.95,l,a*.8];
    });
    for(const n of names)bake('glow-'+n,96,96,(u,v)=>{
      const r=hypot(u,v),k=clamp((exp(-r*r*5.2)-.0055)*1.02);
      const c=hot(tints[n],exp(-r*r*34)*.9);return [c[0],c[1],c[2],k];
    });
    // Spark: thin tail on the left, hot head on the right.
    for(const n of names)bake('spark-'+n,96,18,(u,v)=>{
      const x=(u+1)/2,head=.84,along=x<head?(x/head)**1.9:exp(-(((x-head)/.07)**2));
      const w=.16+.42*(x/head),body=exp(-((v/w)**2)*2.4),core=exp(-((v/(w*.42))**2)*2.4);
      const c=hot(tints[n],core*along*1.15);return [c[0],c[1],c[2],along*(body*.72+core*.6)];
    });
    // A blade of light: needle ends, swollen a little past the middle.
    for(const n of ['white','red','cyan','gold','amber'])bake('cut-'+n,256,40,(u,v)=>{
      const x=(u+1)/2,belly=sin(PI*x**.8)**1.35,w=.035+.44*belly;
      const y=v+.12*(1-u*u)-.06,edge=exp(-((y/w)**2)*3.1),core=exp(-((y/(w*.34+.012))**2)*2.5);
      const ends=clamp(x*9)*clamp((1-x)*9);
      const c=hot(tints[n],core*1.2);return [c[0],c[1],c[2],(edge*.68+core)*ends*(.35+.65*belly)];
    });
    // Rain crown, four ages.
    for(let k=0;k<4;k++)paint('crown'+k,24,18,3,g=>{
      const u=(k+.6)/4,sp=3+8*u,hgt=8.6*sin(PI*min(1,u*1.05))+.8;
      g.strokeStyle='rgba(214,240,255,'+(.95-.62*u)+')';g.lineWidth=1.15-.5*u;
      g.beginPath();g.ellipse(0,6.4,sp,1.6+u*.9,0,0,TAU);g.stroke();
      g.fillStyle='rgba(236,250,255,'+(1-.55*u)+')';
      for(let i=0;i<5;i++){
        const a=(i-2)/2,x=a*sp*1.02,y=6.2-hgt*(1-.36*a*a);
        g.lineWidth=.9-.4*u;g.beginPath();g.moveTo(a*sp*.55,6);g.quadraticCurveTo(a*sp*.8,6-hgt*.4,x,y);g.stroke();
        g.beginPath();g.arc(x,y,.95-.35*u,0,TAU);g.fill();
      }
    });
    parts();
  }
  // ------------------------------------------------------- broken pieces
  // Same ink lip, enamel body and gilt edge as the cast they fall from.
  function parts(){
    const dark='#0a0d1b';
    const metal=(g,a,b,c)=>{const q=g.createLinearGradient(-9,-10,8,11);q.addColorStop(0,a);q.addColorStop(.45,b);q.addColorStop(1,c);return q};
    const shape=(g,d,fill,edge,w=1.1)=>{const p=new Path2D(d);g.lineWidth=w+2.2;g.strokeStyle=dark;g.stroke(p);g.fillStyle=fill;g.fill(p);if(edge){g.lineWidth=w;g.strokeStyle=edge;g.stroke(p)}};
    const lit=(g,d,c,w=1)=>{g.strokeStyle=c;g.lineWidth=w;g.stroke(new Path2D(d))};
    const gear=(name,fill,edge,teeth,hub)=>paint(name,30,30,3,g=>{
      let d='';
      for(let i=0;i<teeth*4;i++){const a=i*TAU/(teeth*4),r=i%4<2?12.4:9.4;d+=(i?'L':'M')+(cos(a)*r).toFixed(2)+' '+(sin(a)*r).toFixed(2)}
      shape(g,d+'Z',fill(g),edge,.9);
      g.fillStyle=dark;for(let i=0;i<5;i++){const a=i*TAU/5;g.beginPath();g.arc(cos(a)*5.7,sin(a)*5.7,2,0,TAU);g.fill()}
      g.fillStyle=hub;g.beginPath();g.arc(0,0,3,0,TAU);g.fill();g.fillStyle='#fffbe0';g.beginPath();g.arc(-.8,-.8,1,0,TAU);g.fill();
      lit(g,'M-7 -5A8.6 8.6 0 0 1 3 -8','#fff2c4',1.2);
    });
    gear('gear0',g=>metal(g,'#ffdf9a','#c07a34','#5e2f1c'),'#ffd489',10,'#ff9a3c');
    gear('gear1',g=>metal(g,'#c9e3ee','#4f7488','#152a3c'),'#a9e4f4',8,'#4fe9ff');
    paint('spring',30,14,3,g=>{
      const coil='M-13 3L-10 -5L-7 5L-4 -5L-1 5L2 -5L5 5L8 -5L11 4';
      lit(g,coil,dark,4.4);lit(g,coil,'#d9a055',2.2);
      lit(g,'M-13 2L-10 -5.6M-7 4L-4 -5.6M-1 4L2 -5.6M5 4L8 -5.6','#fff0bd',.9);
    });
    paint('pipe',30,16,3,g=>{
      shape(g,'M-12 -3H4L8 -7L12 -3L7 3H-12Z',metal(g,'#88b6c4','#2e4c60','#0d1b2b'),'#76c7d6',1);
      lit(g,'M-10 -1.4H4','#dffbff',1);shape(g,'M-12 -5H-8V5H-12Z','#c98440','#ffd58d',.8);
    });
    paint('lens',22,22,3,g=>{
      shape(g,'M-8 0A8 8 0 1 1 8 0A8 8 0 1 1 -8 0Z','#1a2c40','#9ccbd8',1.2);
      const q=g.createRadialGradient(-2,-2,0,0,0,6);q.addColorStop(0,'#f4ffff');q.addColorStop(.35,'#5cecff');q.addColorStop(1,'#0a5e92');
      g.fillStyle=q;g.beginPath();g.arc(0,0,5.6,0,TAU);g.fill();lit(g,'M-4 4L1 -1L-1 -3L4 -5','#0b2038',1);
    });
    const plate=(name,a,b,c,edge,lace)=>paint(name,34,26,3,g=>{
      shape(g,'M-14 -6Q-2 -11 13 -8L15 1Q6 9 -8 9L-15 4Z',metal(g,a,b,c),edge,1.2);
      lit(g,'M-12 -4Q-1 -8 12 -6','#fff5d2',1.1);lit(g,'M-12 1Q0 -2 13 -1',dark,1.6);
      for(let i=0;i<5;i++)lit(g,'M'+(-9+i*5)+' '+(-4-i*.3)+'l1.5 4.6l-1.5 4',lace,1.7);
      g.fillStyle='#ffeab0';for(const x of [-11.5,11])for(const y of [-3,3]){g.beginPath();g.arc(x,y,1.05,0,TAU);g.fill()}
    });
    plate('plate0','#f7b867','#99481f','#3b1418','#ffc36e','#e2283d');
    plate('plate1','#fffaf0','#cdbfa6','#5b5061','#ffe5a8','#c22a48');
    plate('plate2','#74a4b8','#27465c','#0b1828','#7fd9e8','#ff7a3c');
    plate('plate3','#ffe9a0','#c98a2b','#5b2a14','#fff0b6','#8f1734');
    paint('chip',20,18,3,g=>{shape(g,'M-7 -4L1 -7L8 -1L3 6L-6 4Z',metal(g,'#ffd790','#a45d2b','#401c1c'),'#ffd894',1);lit(g,'M-5 -3L1 -5L5 -1','#fff8d9',1)});
    paint('stone',20,18,3,g=>{shape(g,'M-7 -3L0 -7L7 -3L6 4L-2 7L-8 2Z',metal(g,'#a7b4c4','#56647a','#1f2a3e'),'#93a6bd',.9);lit(g,'M-5 -3L0 -5L5 -2','#e4eef8',1)});
    // The mask splits down the brow: two halves and a jaw.
    const half=(name,flip,face,mark)=>paint(name,26,34,3,g=>{
      g.scale(flip,1);
      shape(g,'M6 -14Q-6 -15 -9 -6L-10 3Q-7 11 1 14L-1 8L4 4L0 -1L5 -6Z',face,'#ffe2a6',1);
      shape(g,'M-7 -3L0 -5L-1 0L-6 1Z','#150a18',null,.4);
      lit(g,'M-8 -7Q-4 -10 2 -9',mark,2);lit(g,'M-6 5Q-3 7 0 6',mark,1.6);
      shape(g,'M-1 -14L-5 -16.5L-6 -13Z','#ffcf74',null,.2);
      lit(g,'M4 -13Q-5 -13 -8 -5','#fffdf2',.9);
    });
    half('maskL',1,'#efe3cf','#d0203a');half('maskR',-1,'#efe3cf','#d0203a');
    half('oniL',1,'#b3182f','#ffcc6a');half('oniR',-1,'#b3182f','#ffcc6a');
    paint('jaw',24,16,3,g=>{shape(g,'M-9 -5Q0 1 9 -5L7 3Q0 8 -7 3Z','#e2d2ba','#ffdf9f',1);for(let i=-2;i<3;i++)lit(g,'M'+i*2.8+' '+(-1.4+abs(i)*-.7)+'v2.4','#30131f',1)});
    const feather=(name,a,b,eye)=>paint(name,40,16,3,g=>{
      const q=g.createLinearGradient(-18,0,18,0);q.addColorStop(0,a);q.addColorStop(1,b);
      shape(g,'M-17 1Q-8 -6 6 -6Q15 -5 18 0Q12 6 2 5Q-9 6 -17 1Z',q,null,.4);
      lit(g,'M-19 1Q0 -1 17 0','#fff4cf',1);
      for(let i=0;i<7;i++){const x=-11+i*3.6;lit(g,'M'+x+' 0l3 -4M'+x+' 0l3 4','#ffffff55',.6)}
      if(eye){g.fillStyle='#ffc651';g.beginPath();g.ellipse(10,0,5,3.4,0,0,TAU);g.fill();g.fillStyle='#142a9c';g.beginPath();g.ellipse(11,0,2.8,2.1,0,0,TAU);g.fill()}
    });
    feather('featherP','#0a5160','#2ce0b8',true);feather('featherC','#fff8ee','#e02c4c',false);
    paint('scale',20,18,3,g=>{shape(g,'M-8 0Q-4 -8 4 -7L8 0Q3 7 -4 6Z',metal(g,'#b4ffe2','#18a793','#07434e'),'#a8ffe0',1);lit(g,'M-5 -1Q0 -5 5 -4','#f4fff8',1)});
    paint('petal',22,16,3,g=>{const q=g.createLinearGradient(-9,0,9,0);q.addColorStop(0,'#7c0f2c');q.addColorStop(.6,'#ef3045');q.addColorStop(1,'#ffb27c');
      g.fillStyle=q;g.beginPath();g.moveTo(-9,1);g.bezierCurveTo(-4,-8,6,-7,9,-1);g.bezierCurveTo(5,7,-4,6,-9,1);g.fill();lit(g,'M-8 1Q0 -3 7 -1','#ffd9b2',.8)});
    paint('leaf',18,14,3,g=>{g.fillStyle=metal(g,'#fffbd4','#ffc64f','#b0641c');g.beginPath();g.moveTo(-7,-2);g.lineTo(-1,-5);g.lineTo(6,-3);g.lineTo(7,2);g.lineTo(1,5);g.lineTo(-5,3);g.fill();lit(g,'M-5 -1L4 -2','#ffffff',.8)});
    paint('ticket',26,16,3,g=>{shape(g,'M-11 -6H11V-2Q8 0 11 2V6H-11V2Q-8 0 -11 -2Z','#ffe3b0','#d8893a',1);lit(g,'M-7 -2H5M-7 1.5H2','#8a3a30',1.2);g.fillStyle='#d42743';g.beginPath();g.arc(7,1,2.2,0,TAU);g.fill()});
  }
  // The dead come apart into light: ten stages of one noise field, each
  // with a glowing rim in the colour of what the fighter was made of.
  const melt=document.createElement('canvas'),MW=200,MH=130,STAGES=10;
  const rims=['gold','cyan','jade','rose','red'];
  function dissolves(){
    melt.width=MW*STAGES;melt.height=MH*(rims.length+1);
    const g=melt.getContext('2d'),field=new Float32Array(MW*MH);
    for(let y=0,i=0;y<MH;y++)for(let x=0;x<MW;x++,i++)field[i]=clamp((fbm(x*.085,y*.11)-.2)*1.55)*.8+.2*(1-y/MH);
    for(let r=0;r<=rims.length;r++){
      const img=g.createImageData(MW*STAGES,MH),d=img.data,c=r?tints[rims[r-1]]:null;
      for(let k=0;k<STAGES;k++)for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){
        const i=(y*MW*STAGES+k*MW+x)*4,gap=(k+1)/STAGES*1.08-field[y*MW+x];
        if(!r)d[i+3]=clamp(gap*22+.5)*255;
        else{const e=clamp(1-abs(gap+.02)/.085),h=hot(c,e*e);d[i]=h[0];d[i+1]=h[1];d[i+2]=h[2];d[i+3]=e*255}
      }
      g.putImageData(img,0,r*MH);
    }
  }
  // What each opponent is made of. New kinds fall back on their material.
  const makeup={
    guard:{bits:['plate0','plate0','chip','maskL','maskR','chip'],silk:['#d92a3f'],tint:'gold'},
    warden:{bits:['plate2','plate2','plate0','chip','chip','oniL','oniR'],silk:['#2f86b8'],tint:'gold'},
    viper:{bits:['oniL','oniR','jaw','petal','petal'],silk:['#e8243f','#7d1238','#ff8a5a'],tint:'red'},
    shade:{bits:['maskL','maskR','jaw','petal'],silk:['#3a2f6e','#7b51c4','#e2437a'],tint:'rose'},
    reaper:{bits:['maskL','maskR','jaw','chip','petal'],silk:['#1c2038','#c12b3e','#4b3d74'],tint:'red'},
    ronin:{bits:['plate2','maskL','maskR','chip','plate2'],silk:['#e9d9b6','#b52238'],tint:'gold'},
    hunter:{bits:['lens','gear1','pipe','spring','chip'],silk:[],tint:'cyan'},
    engineer:{bits:['gear0','gear1','lens','spring','pipe','gear0'],silk:[],tint:'cyan'},
    heavy:{bits:['plate2','gear0','gear1','pipe','spring','plate2','gear0','chip'],silk:[],tint:'amber'},
    drone:{bits:['lens','gear1','pipe','spring','chip'],silk:[],tint:'cyan'},
    collector:{bits:['ticket','ticket','ticket','plate3','gear0','ticket','ticket'],silk:['#c2245a','#ffcf75'],tint:'gold'},
    ferryman:{bits:['plate2','gear0','pipe','gear1','plate2','spring','gear0'],silk:[],tint:'amber'},
    palace:{bits:['plate1','plate1','plate3','chip','plate1'],silk:['#c22a48'],tint:'gold'},
    silk:{bits:['maskL','maskR','petal','petal','petal'],silk:['#ff5d8c','#ffd0c0','#c4204c','#ff9b76'],tint:'rose'},
    bronze:{bits:['plate3','plate3','gear0','chip','chip'],silk:['#177f86'],tint:'gold'},
    peacock:{bits:['featherP','featherP','featherP','lens','gear0','featherP'],silk:[],tint:'jade'},
    sentinel:{bits:['plate1','plate1','plate1','plate3','gear0','chip'],silk:['#b42343'],tint:'gold'},
    leech:{bits:['scale','scale','lens','scale','gear1'],silk:[],tint:'jade'},
    drowned:{bits:['scale','pipe','lens','gear1','scale'],silk:[],tint:'jade'},
    railhunter:{bits:['pipe','gear1','plate2','spring','lens'],silk:['#ff7a3c'],tint:'cyan'},
    brute:{bits:['gear0','plate2','gear0','pipe','spring','gear1','plate2'],silk:[],tint:'amber'},
    duelist:{bits:['plate1','maskL','maskR','chip','plate3'],silk:['#f0e2c4','#c12645'],tint:'gold'},
    mantis:{bits:['scale','scale','gear1','pipe','scale'],silk:[],tint:'jade'},
    immortal:{bits:['leaf','leaf','plate3','oniL','oniR','gear0','leaf'],silk:['#e8b24c'],tint:'gold'},
    janissary:{bits:['plate1','plate1','plate3','plate1','chip','gear0'],silk:['#c8283f','#fff0d4'],tint:'gold'},
    cranequeen:{bits:['featherC','featherC','featherC','featherC','maskL','maskR'],silk:['#e02444','#ff5a6a','#fff0e4'],tint:'red'},
    basilisk:{bits:['scale','scale','scale','scale','gear0','gear1'],silk:[],tint:'jade'},
    emperor:{bits:['leaf','plate3','leaf','plate3','oniL','oniR','gear0','leaf'],silk:['#a81e3e','#ffcf62'],tint:'gold'}
  };
  Object.assign(makeup,{
    kangal:{bits:['plate2','chip','gear1','spring'],silk:['#c8472f'],tint:'amber'},
    kestane:{bits:['chip','stone','pipe','gear0','stone'],silk:[],tint:'amber'},
    hamal:{bits:['ticket','plate0','chip','ticket'],silk:['#b98a4a','#d6382f'],tint:'gold'},
    weaver:{bits:['petal','maskL','maskR','petal'],silk:['#e8405f','#ffb06a','#3fb5c9','#f3e0be'],tint:'rose'},
    hezarfen:{bits:['featherC','gear0','pipe','featherC','spring'],silk:['#e9d6b0'],tint:'gold'},
    topac:{bits:['gear0','chip','plate3','spring','gear1'],silk:['#d92a3f'],tint:'gold'},
    angler:{bits:['scale','lens','scale','pipe'],silk:[],tint:'jade'},
    tessera:{bits:['leaf','stone','scale','leaf','chip'],silk:[],tint:'gold'},
    cirak:{bits:['ticket','leaf','chip'],silk:['#6eabb5'],tint:'gold'},
    chainmaw:{bits:['gear1','pipe','plate2','gear0'],silk:[],tint:'cyan'},
    // The Last Mortal. Match each piece to the rig it came from: a bolt
    // on the ram, a red thread in Balat, punched paper on the last tram.
    ram:{bits:['plate3','plate2','chip','gear0'],silk:['#b92e36'],tint:'amber'},
    beetle:{bits:['lens','gear0','pipe','plate3'],silk:[],tint:'gold'},
    spool:{bits:['spring','gear0','pipe','chip'],silk:['#d72940','#ed6244'],tint:'rose'},
    needle:{bits:['pipe','plate2','chip','petal'],silk:['#ce2449','#ffd38c'],tint:'red'},
    riveter:{bits:['pipe','chip','gear1','spring'],silk:[],tint:'cyan'},
    scrapper:{bits:['gear0','plate3','plate2','pipe'],silk:[],tint:'amber'},
    ticket:{bits:['ticket','ticket','chip','ticket'],silk:['#d93641'],tint:'gold'},
    projector:{bits:['lens','spring','ticket','gear0'],silk:[],tint:'rose'},
    facade:{bits:['plate2','lens','scale','plate2'],silk:[],tint:'cyan'},
    echo:{bits:['plate2','leaf','petal','plate2'],silk:['#dc394b'],tint:'rose'},
    soundhound:{bits:['gear0','gear1','spring','lens'],silk:[],tint:'amber'},
    burrower:{bits:['stone','chip','gear0','stone'],silk:[],tint:'jade'},
    lamplighter:{bits:['plate0','lens','gear0','chip'],silk:['#5bafbf'],tint:'gold'},
    halfprint:{bits:['plate2','scale','leaf','gear1'],silk:[],tint:'cyan'},
    siege:{bits:['plate0','gear0','plate3','leaf'],silk:['#96393b'],tint:'amber'},
    nermin:{bits:['gear0','petal','plate0','spring'],silk:['#b5293f','#e95470'],tint:'rose'},
    rauf:{bits:['pipe','plate0','gear0','plate3'],silk:[],tint:'amber'},
    leyla:{bits:['ticket','plate0','ticket','lens'],silk:['#36a3a7'],tint:'gold'},
    kenji:{bits:['plate2','scale','leaf','lens'],silk:[],tint:'cyan'},
    suna:{bits:['leaf','leaf','chip','spring'],silk:[],tint:'jade'},
    sinan:{bits:['ticket','leaf','plate0','petal'],silk:['#934840'],tint:'gold'}
  });
  const byStuff={machine:{bits:['gear1','spring','pipe','gear0','plate2','chip'],silk:[],tint:'cyan'},
    armor:{bits:['plate0','chip','plate0','chip'],silk:['#cf2b40'],tint:'gold'},
    flesh:{bits:['maskL','maskR','petal','petal'],silk:['#d8263f','#6d1740'],tint:'red'}};
  const madeOf=(kind,material)=>makeup[kind]||byStuff[material]||byStuff.armor;
  // ------------------------------------------------------------- pools
  function pool(cap){
    const list=Array.from({length:cap},()=>({}));
    return {list,n:0,at:0,take(){const q=list[this.n<cap?this.n++:this.at++%cap];q.age=0;return q},
      drop(i){const q=list[i];list[i]=list[--this.n];list[this.n]=q}};
  }
  const sparks=pool(300),bits=pool(72),silks=pool(12),rings=pool(18),lights=pool(30),cuts=pool(14),
    puffs=pool(46),wets=pool(14),seals=pool(3),ghosts=pool(6);
  const all=[sparks,bits,silks,rings,lights,cuts,puffs,wets,seals,ghosts];
  let street=null,chain=0,chainAt=-9,clock=0;
  const heat=()=>clamp((chain-2)/10);
  // ---------------------------------------------------------- hit pause
  // One short hold, never two in a row: a fast chain must not stutter.
  // Two blows on the same beat share the longer hold instead of adding up.
  const REST=.35,LONGEST=110;
  let left=0,asked=-9,ended=-9;
  function stop(ms){
    if(feel.noStop||!(ms>0))return 0;
    ms=min(ms,LONGEST);
    if(clock===asked&&left>0){left=max(left,ms/1000);return left*1000}
    if(left>0||clock-ended<REST)return 0;
    left=ms/1000;asked=clock;return ms;
  }
  // main.js asks before every fighter step; true means "hold this one".
  function hold(dt){
    if(left<=1e-6)return false;
    left-=dt;
    if(left<=1e-6){left=0;ended=clock+dt}
    return true;
  }
  // How long a contact deserves. Light cuts and plain arrows never hold.
  function weigh(type,d){
    if(type==='victory'||type==='bossFall')return 110;
    if(type==='phase')return 90;
    // The last one falls and the barrier breaks on the same beat.
    if(type==='arenaclear')return 45;
    if(type==='bossOpen')return 45+30*clamp(((d.power||.55)-.5)/.5);
    if(type==='quake')return 55+15*clamp(d.power??.6);
    if(type==='parry')return d.perfect?62:0;
    if(type!=='hit')return 0;
    if(d.boss&&d.lethal)return 110;
    const p=d.power??(d.combo===3?.65:.3);
    if(d.stroke==='charged'||d.charged||d.plunge||d.slam||d.finisher||d.perfect)return 55+15*clamp((p-.7)/.3);
    if(d.last||d.launch||d.stroke==='heavyArrow'||(d.last==null&&d.source==='blade'&&d.combo===3))return 35+10*clamp((p-.6)/.3);
    return d.lethal&&d.source!=='bow'?35:0;
  }
  // Only the struck body shivers while it is held, and only on screen.
  function tremble(e){
    if(!(left>0)||reduce||!street||e.hitAt!==street.time)return 0;
    return sin(clock*230)*2.6*clamp(left/.03);
  }
  // Curved roofs and domes keep their own surface line.
  const top=(b,x)=>(b.slope||b.dome)&&window.RainParkour?.deckY?.(b,x)||b.y;
  const lean=(b,x)=>b.slope||b.dome?atan2(top(b,min(b.x+b.w,x+12))-top(b,max(b.x,x-12)),24):0;
  function deckAt(s,x,y){
    let best=null,at=0;
    for(const b of s?.surfaces||s?.level?.platforms||[]){
      if(b.goneUntil||x<b.x||x>b.x+b.w)continue;
      const h=top(b,x);if(h>=y-8&&(!best||h<at)){best=b;at=h}
    }
    return best&&at-y<420?best:null;
  }
  // ----------------------------------------------------------- emitters
  function spark(x,y,vx,vy,life,w,tint,b,g=1500,drag=1.3){
    const q=sparks.take();
    q.x=x;q.y=y;q.vx=vx;q.vy=vy;q.life=life;q.w=w;q.tint=tint;q.b=b;q.g=g;q.drag=drag;q.hop=0;return q;
  }
  function cone(x,y,a,wide,n,v0,v1,tint,b,life=.42,w=3.2){
    if(reduce)n*=.2;
    for(let i=0;i<n;i++){
      // Dense and fast along the cut, sparse and slow at its margins.
      const k=(rnd()+rnd()+rnd())/1.5-1,f=1-abs(k)*.62,v=span(v0,v1)*f,t=a+k*wide;
      const off=span(4,34);
      spark(x+cos(t)*off,y+sin(t)*off,cos(t)*v,sin(t)*v,life*span(.45,1.15),w*span(.55,1.25),tint,b);
    }
  }
  function spray(x,y,dir,n,v,b,up=1){
    if(reduce)n*=.25;
    for(let i=0;i<n;i++){
      const side=dir||(i%2?1:-1);
      spark(x+span(-9,9),y-2,side*span(.12,1)*v,-span(.25,1)*v*.95*up,span(.22,.5),span(1.6,3),'water',b,1500,.7);
    }
  }
  function light(x,y,r,tint,life,power=1,sx=1,sy=1,rot=0,flare=false){
    const q=lights.take();
    q.x=x;q.y=y;q.r=r;q.tint=tint;q.life=life;q.power=power;q.sx=sx;q.sy=sy;q.rot=rot;q.flare=flare;return q;
  }
  function ring(x,y,r0,r1,tint,life,power=1,sy=1,rot=0,b=null){
    if(reduce)return null;
    const q=rings.take();
    q.x=x;q.y=y;q.r0=r0;q.r1=r1;q.tint=tint;q.life=life;q.power=power;q.sy=sy;q.rot=rot;q.b=b;q.sx=0;q.spin=rnd()*TAU;return q;
  }
  function wet(b,x,r,tint,life,power=1){
    if(!b)return;
    const q=wets.take();q.b=b;q.rel=x-b.x;q.r=r;q.tint=tint;q.life=life;q.power=power;
  }
  function puff(x,y,vx,vy,r0,r1,life,alpha){
    if(reduce)return;
    const q=puffs.take();
    q.x=x;q.y=y;q.vx=vx;q.vy=vy;q.r0=r0;q.r1=r1;q.life=life;q.alpha=alpha;q.k=(rnd()*3)|0;q.rot=rnd()*TAU;q.spin=span(-1,1);
  }
  function bit(name,x,y,vx,vy,b,size=1,life=1.5){
    const q=bits.take();
    q.s=S[name]||S.chip;q.x=x;q.y=y;q.vx=vx;q.vy=vy;q.b=b;q.size=size;q.life=life*span(.8,1.2);
    q.airy=/feather|petal|leaf|ticket/.test(name);q.rot=rnd()*TAU;q.spin=span(6,17)*(vx<0?-1:1);
    q.tilt=rnd()*TAU;q.roll=span(5,13);q.rest=false;q.hop=0;q.rel=0;
  }
  function silk(color,x,y,vx,vy,b,size=1){
    if(reduce)return;
    const q=silks.take();
    q.color=color;q.x=x;q.y=y;q.vx=vx;q.vy=vy;q.b=b;q.size=size*.8;q.life=span(.5,.85);q.phase=rnd()*TAU;q.rot=atan2(vy,vx);
  }
  function cut(x,y,a,len,w,tint,life,power=1){
    const q=cuts.take();q.x=x;q.y=y;q.a=a;q.len=len;q.w=w;q.tint=tint;q.life=life;q.power=power;
  }
  function shed(kind,material,x,y,a,n,b,force=1){
    // Pieces always leave away from the blade, clear of the hero's face.
    const m=madeOf(kind,material),from=(rnd()*m.bits.length)|0,c=cos(a),way=abs(c)<.05?0:c<0?-1:1;
    if(reduce)n=min(n,2);
    for(let i=0;i<n;i++){
      const t=a+span(-.85,.85),v=span(150,430)*force;
      const name=m.bits[(i+from)%m.bits.length],fabric=/feather|ticket|petal/.test(name);
      bit(name,x+way*span(4,24),y+span(-17,17),cos(t)*v*.78+way*span(24,107),sin(t)*v*.58-span(95,248)*force,b,
        (fabric?.88:.66)*(i===0?1:span(.56,.88)),fabric?1.42:1.02);
    }
  }
  // -------------------------------------------------------------- strike
  // Called by impact.js once the contact point and the angle of the edge
  // are resolved. o: x y face angle power group heavy plunge player clash machine d s
  function strike(o){
    const {x,y,face,d,s}=o;if(s)street=s;
    const a=d.angle===d.angle&&d.angle!=null?d.angle:face>0?o.angle:PI-o.angle,b=deckAt(s,x,y-6);
    if(o.player)return wounded(o,a,b);
    if(o.clash)return clash(o,b);
    // Thrown against the street: crash already raised the dust.
    if(d.source!=='blade'&&d.source!=='bow'&&d.source!=='parry'){
      cone(x,y,a,.9,o.machine?9:6,180,560,madeOf(d.kind,d.material).tint==='cyan'?'cyan':'gold',b,.32,2.6);
      if(d.lethal)finish(o,a,b,madeOf(d.kind,d.material),'gold','gold');
      return;
    }
    const blade=d.source==='blade',bow=d.source==='bow',parry=d.source==='parry';
    if(s&&(blade||bow)){chain=s.time-chainAt<2.4?chain+1:1;chainAt=s.time}
    const m=madeOf(d.kind,d.material),flesh=d.material==='flesh',machine=o.machine;
    const h=heat(),lead=!o.group,crowd=o.group>1?.35:o.group?.6:1;
    const big=(d.power??0)>=.6||o.heavy||o.plunge||d.riposte||d.passCut,k=(big?1.35:1)*(bow?.7:1)*(d.lethal?1.15:1)*(d.charged||d.finisher?1.2:1);
    const tint=parry||d.perfect?'cyan':flesh||m.tint==='red'||m.tint==='rose'?'gold':m.tint;
    const cool=tint==='cyan'||tint==='jade'?'cyan':'gold';
    // 1 the cut itself: one white-hot needle along the edge, its colour under it
    if(bow)cut(x+cos(a)*8,y+sin(a)*8,a,150,12,'cyan',.13,.9);
    else{
      const len=(big?178:119)*o.power*(d.lethal?1.07:1);
      cut(x,y,a,len*1.12,(big?31:22)*(1+.18*h),h>.6||cool==='cyan'?'cyan':flesh||m.tint==='red'?'red':'amber',.17+(big?.05:0),.8*crowd);
      cut(x,y,a,len*.85,big?12:8,'white',.11+(big?.02:0),crowd*.7);
    }
    // 2 the light it throws, on the air and on the wet boards
    light(x,y,(big?52:40)*k,tint,.11,.3*crowd,1.5,.6,a);
    if(lead&&!d.lethal)light(x,y,(big?56:44)*k,parry?'cyan':tint,.065,.58,1.25,.55,a,true);
    if(!d.lethal)wet(b,x,(big?172:108)*k,tint,.26,big?.82:.64);
    // 3 sparks: a cone along the blow and a thin backscatter
    // Leave a corridor for the hand and guard. The release already throws
    // its own, wider fan on a lethal blow. Never stack two bright cores.
    const n=(machine?12:flesh?5:9)*k*crowd*(1+.25*h)*(d.lethal?.56:1);
    cone(x,y,a,flesh?.42:.55,n,260,big?1150:860,tint,b,.42,3.3);
    cone(x,y,a+PI,.8,n*.22,120,420,tint,b,.3,2.4);
    if(h>.3&&lead)cone(x,y,a,.24,5+9*h,700,1300,h>.6?'white':'gold',b,.34,2.6);
    // 4 what breaks off
    if(!d.lethal&&!bow&&lead||d.broken)shed(d.kind,d.material,x,y,a,flesh?0:d.broken?3:big?2:machine?0:1,b,big?1:.7);
    if(blade&&lead&&m.silk.length&&(flesh||big))silk(pick(m.silk),x,y,cos(a)*span(130,320),sin(a)*120-span(60,240),b);
    // 5 weight: a pressure ring for the blows that deserve one
    if(lead&&(o.heavy||o.plunge||d.launch||d.charged||d.finisher)){
      ring(x,y,12,o.plunge?92:112,cool,.24,.85,.62,a+PI/2);
      const g=b?top(b,x):0;
      if(b&&g-y<150){
        ring(x,g+2,20,o.plunge?170:130,'white',.32,.62,.13,0,b);
        spray(x,g,0,o.plunge?18:12,o.plunge?420:330,b,1.1);
        puff(x-24,g-8,-70,-22,12,44,.5,.26);puff(x+24,g-8,70,-22,12,44,.5,.26);
      }
    }else if(lead&&(d.riposte||d.passCut))ring(x,y,10,86,cool,.2,.7,.5,a+PI/2);
    if(d.precise){ring(x,y,6,58,'cyan',.2,.9);light(x,y,120,'cyan',.16,1,1,1,0,true)}
    if(d.broken){ring(x,y,14,104,'gold',.28,.95);cone(x,y,-PI/2,1.5,14,240,700,'gold',b)}
    if(d.lethal)finish(o,a,b,m,tint,cool);
  }
  // The last blow: large, bright, and gone in a quarter of a second.
  function finish(o,a,b,m,tint,cool){
    const {x,y,d}=o,boss=d.boss,k=boss?1.46:o.group?.65:1;
    // The drawn steel already carries a long stroke. Let the last contact
    // flare at its edge, with the broken material following through.
    const sparkColor=o.machine?m.tint:cool==='cyan'?'cyan':'amber';
    light(x,y,56*k,tint,.15,.22,1.25,.55,a);light(x,y,62*k,sparkColor,.09,.55,1.15,.53,a,true);
    if(!o.group)ring(x+cos(a)*13,y+sin(a)*13,14,78*k,cool,.19,.68,.52,a+PI/2);
    wet(b,x,199*k,tint,.35,.7);
    cone(x,y,a,.53,(o.machine?12:7)*k,370,1060,sparkColor,b,.46,2.6);
    if(!o.group)cone(x,y,-PI/2,1.27,6*k,195,510,'gold',b,.46,2.3);
    shed(d.kind,d.material,x,y,a,boss?7:o.group?1:d.material==='flesh'?1:o.machine?3:2,b,boss?1.18:1);
    for(let i=0;i<(m.silk.length?boss?3:o.group?0:1:0);i++)silk(m.silk[i%m.silk.length],x+span(-14,14),y+span(-24,24),cos(a)*span(40,420)+span(-120,120),-span(60,420),b,span(.8,1.35));
    if(b){const g=top(b,x);ring(x,g+2,30,190*k,'white',.4,.5,.12,0,b);spray(x,g,0,10*k,340,b)}
    puff(x,y,cos(a)*50,-30,20,78,.5,.2);
  }
  // The signature: an Iznik seal opens on the point where two edges meet.
  function clash(o,b){
    const {x,y,face,d}=o,perfect=!!d.perfect||d.perfect==null,k=perfect?1:.62;
    const q=seals.take();
    q.x=x;q.y=y;q.face=face;q.k=k;q.life=perfect?.56:.34;q.turn=rnd()*.5;
    light(x,y,96*k,'cyan',.2,.3);light(x,y,(perfect?190:110)*k,'cyan',.12,.9,1.25,.8,-.5*face,true);
    if(perfect){light(x,y,110,'white',.06,.7,.7,1.4,-.5*face,true);wet(b,x,330,'cyan',.5,1.1);if(b)ring(x,top(b,x)+2,30,220,'cyan',.42,.6,.12,0,b)}
    else wet(b,x,170,'cyan',.3,.8);
    const n=reduce?6:perfect?34:16;
    for(let i=0;i<n;i++){
      const a=i/n*TAU+span(-.08,.08),v=span(280,620)*k;
      spark(x+cos(a)*22,y+sin(a)*22,cos(a)*v,sin(a)*v,span(.26,.55),span(2.2,4),i%3?'cyan':'gold',b,760,3.4);
    }
    cone(x,y,face>0?-.5:PI+.5,.5,perfect?16:9,500,1150,'gold',b,.5,3.2);
    if(perfect)for(let i=0;i<6;i++){const a=i/6*TAU;bit(i%2?'leaf':'petal',x+cos(a)*60,y+sin(a)*60,cos(a)*150-sin(a)*90,sin(a)*150+cos(a)*90-60,b,.8,1.1)}
  }
  function wounded(o,a,b){
    const {x,y,face}=o;
    cut(x,y,a,190,26,'red',.18,.9);cut(x,y,a,160,9,'white',.11,.9);
    light(x,y,92,'red',.16,.9);ring(x,y,10,84,'white',.2,.5);
    cone(x,y,face>0?-.35:PI+.35,.7,12,240,720,'gold',b,.36,2.8);
    for(let i=0;i<2;i++)silk(pick(['#c3182f','#ff5a42']),x,y,face*span(120,300),-span(90,260),b,.8);
    chain=0;
  }
  // -------------------------------------------------------- other events
  function boom(x,y,b,tint,k){
    light(x,y,150*k,tint,.24,1);light(x,y,170*k,'gold',.16,1,1.3,.9,0,true);
    ring(x,y,16,140*k,tint==='cyan'||tint==='jade'?'cyan':'gold',.3,.9);
    wet(b,x,280*k,tint,.4,1);cone(x,y,-PI/2,1.4,28*k,260,900,tint,b,.6,3.4);
  }
  // Everything that shakes a deck: k is its weight, 0..1.
  function pound(x,y,b,k,tint='gold'){
    ring(x,y+2,24,150+170*k,tint==='cyan'?'cyan':'gold',.3+.1*k,1,.15,0,b);ring(x,y+2,16,110+110*k,'white',.28,.8,.16,0,b);
    wet(b,x,200+190*k,'amber',.46,1.15);light(x,y-8,60+50*k,'amber',.16,.34,2.2,.4);light(x,y-10,80+90*k,'gold',.07,.85,1.9,.5,0,true);
    cone(x,y-6,-PI/2,1.42,10+18*k,260,700+400*k,'amber',b,.62,3.6);spray(x,y,0,8+15*k,300+240*k,b,1.05);
    for(let i=0;i<2+4*k;i++)bit('stone',x+span(-40,40),y-6,span(-330,330),-span(220,520)*(.6+.4*k),b,span(.7,1.1),1);
    for(const side of [-1,1])for(let i=0;i<3;i++)puff(x+side*(20+i*22),y-12,side*(120+i*70)*(.6+.4*k),-26,16,40+32*k,.62,.27);
  }
  // The final knee or shoulder is a smaller echo of the lethal strike.
  // Hit the surface once, leaving the face and weapon readable above it.
  function landing(d,b,x,y){
    if(reduce)return;
    const k=clamp(d.power??.34,.16,.87),m=madeOf(d.kind);
    const water=d.kind==='suna'||d.kind==='cranequeen'||
      street&&(street.index<7||street.index===12||street.index>=15&&street.index<=17);
    const human=d.kind==='sinan'||d.kind==='janissary';
    const h=b&&abs(top(b,x)-y)<15?top(b,x):y;
    if(water){
      spray(x,h,0,6+13*k,154+230*k,b,.72);
      ring(x,h+1,11,71+97*k,'water',.37,.53,.078,0,b);
    }
    for(const side of [-1,1]){
      if(!water||k>.45)puff(x+side*18,h-8,side*(97+94*k),-23,7,23+38*k,.56,.17);
      if(!human)for(let j=0;j<2+3*k;j++){
        spark(x+side*span(2,18),h-3,side*span(95,246+165*k),-span(39,94+126*k),span(.14,.33),span(1.36,2.65),m.tint,b);
      }
    }
    if(d.kind==='suna'||d.kind==='leyla'||d.kind==='nermin'||d.kind==='rauf'){
      for(let i=0;i<3;i++)bit(m.bits[i],x+span(-11,11),h-8,(i%2?1:-1)*span(80,219),-span(114,221),b,.69,.93);
    }
    if(!human)wet(b,x,77+71*k,m.tint,.33,.43);
  }
  function trigger(type,d,s){
    if(s)street=s;
    if(!d)return;
    stop(weigh(type,d));
    if(d.x!==d.x||d.x==null)return;
    const {x,y}=d,face=d.face<0?-1:1,b=()=>deckAt(s,x,y-4),drop=q=>q?top(q,x):y;
    if(type==='land'){
      const v=d.velocity||0,hard=d.plunge?1.5:clamp(v/820,.25,1.25),deck=b();
      if(hard<.34||!deck)return;
      // The surface answers for itself in ground.js. Here: air, dust, light.
      ring(x,y+2,8,56+(d.plunge?90:44)*hard,'white',.24+.1*hard,d.plunge?.9:.2+.2*hard,.13,0,deck);
      for(const side of [-1,1])puff(x+side*14,y-7,side*(50+90*hard),-14-16*hard,8,24+26*hard,.38+.16*hard,.1+.16*hard);
      if(d.plunge||v>1150){
        ring(x,y+2,14,230,'gold',.36,.7,.12,0,deck);wet(deck,x,250,'gold',.34,1);spray(x,y,0,10,360,deck);
        light(x,y-10,110,'gold',.15,.8,1.6,.6);cone(x,y-5,-PI/2,1.35,18,220,760,'gold',deck,.5,3);
      }
    }else if(type==='jump'){
      if(d.second){
        // A pushed-off ring of rain under the soles.
        ring(x,y+4,14,86,'cyan',.3,1,.26);ring(x,y+4,8,52,'white',.22,.9,.26);light(x,y,58,'cyan',.16,.7,1.6,.45);
        for(let i=0;i<(reduce?2:9);i++)spark(x+span(-16,16),y,span(-190,190),span(60,330),span(.2,.4),span(1.8,3),'water',null,900,1.2);
      }else if(d.wall){
        cone(x-face*20,y-46,face>0?-.7:PI+.7,.7,10,140,420,'gold',null,.3,2.4);
        puff(x-face*18,y-40,face*46,-24,7,26,.34,.22);
      }else if(!d.release)puff(x,y-5,-face*36,-8,7,24,.3,.13);
    }else if(type==='dash'||type==='evade'){
      const q=b();
      if(type==='evade'){ring(x,y-76,20,130,'cyan',.3,.9);light(x,y-76,130,'cyan',.22,.9);light(x,y-90,120,'cyan',.16,.9,1,1,.3,true);return}
      light(x-face*8,y-72,80,'red',.18,.6,1.4,.8);
      if(!d.air&&q){spray(x-face*10,y,-face,14,430,q,.62);puff(x-face*18,y-9,-face*120,-14,10,42,.42,.24);wet(q,x,170,'red',.3,.6)}
    }else if(type==='slam')pound(x,y,b(),clamp((d.power??.8)+.2));
    else if(type==='quake'){const k=clamp(d.power??.6);pound(x,y,b(),k)}
    else if(type==='crash'){
      // A launched body meets the street: into a wall, or along the deck.
      const k=clamp(d.power??.5),q=b();
      if(d.wall){
        const shock=ring(x,y,10,96+60*k,'white',.26,.9,1.5);if(shock)shock.sx=.5;
        light(x,y,96,'amber',.16,.9);cone(x,y,face>0?PI:0,1,16+12*k,220,720,'gold',q,.5,3);
        for(let i=0;i<3+3*k;i++)bit('stone',x,y+span(-30,30),-face*span(80,330),-span(80,330),q,span(.7,1.1),1.1);
        for(let i=0;i<3;i++)puff(x-face*8,y+span(-34,34),-face*span(40,130),-span(0,40),14,54,.6,.3);
      }else if(q){
        // The blow already spoke. The body only knocks up dust and a few chips.
        const h=drop(q);
        ring(x,h+2,14,80+50*k,'white',.28,.34,.14,0,q);
        for(const side of [-1,1])for(let i=0;i<2;i++)puff(x+side*(14+i*20),h-9,side*(70+i*60)*(.6+k*.6),-18,12,34+26*k,.55,.26);
        cone(x,h-4,-PI/2,1.3,5,160,420,'gold',q,.3,2.2);
        for(let i=0;i<2;i++)bit('stone',x+span(-24,24),h-5,span(-190,190),-span(120,300),q,span(.55,.85),.9);
      }
    }else if(type==='bossImpact'){
      if((d.name||d.what)==='fallen')landing(d,b(),x,y);
      else pound(x,y,b(),clamp(d.power??.4)*.8);
    }
    else if(type==='bossOpen'){boom(x,y,b(),madeOf(d.kind).tint,1);cone(x,y,-PI/2,1.5,18,300,900,'gold',b(),.6,3.2);shed(d.kind,null,x,y,-PI/2,5,b(),1.1)}
    else if(type==='phase'||type==='victory'){
      const hgt=d.height||s?.boss?.stats?.height||170,m=madeOf(d.kind),q=b(),oy=y-hgt*.55,win=type==='victory';
      // A victory follows a lethal cut on this same beat. Keep the face
      // and weapon visible. The floor answers later when the body lands.
      if(win){
        const dir=d.face||1;
        for(const side of [-1,1])cone(x+side*29,oy,side<0?-2.56:-.58,.42,reduce?4:9,265,595,m.tint,q,.66,2.8);
        for(let i=0;i<(reduce?2:7);i++)bit(pick(m.bits),x+span(-49,49),oy+span(-40,42),span(-238,238)-dir*46,-span(85,300),q,span(.53,.89),1.85);
        if(q){ring(x,top(q,x)+2,30,246,'gold',.52,.56,.11,0,q);spray(x,top(q,x),0,12,360,q)}
      }else{
        boom(x,oy,q,m.tint,.86);
        if(q){ring(x,y+2,40,256,'gold',.48,.62,.12,0,q);spray(x,y,0,15,390,q)}
        shed(d.kind,null,x,oy,-PI/2,6,q,1.1);
        for(const c of m.silk)silk(c,x,oy,span(-290,290),-span(160,375),q,1.25);
      }
    }else if(type==='charge'){light(x,y-80,60,d.bow?'cyan':'gold',.3,.5)}
    else if(type==='charged'){
      const t=d.bow?'cyan':'gold';light(x+face*20,y-92,150,t,.24,1,1,1,.4,true);ring(x,y-80,70,14,t,.22,.9);ring(x,y-80,14,96,t,.32,.8);wet(b(),x,190,t,.34,.8);
    }else if(type==='unleash'){
      const q=b(),k=.6+.4*(d.level??1);light(x+face*40,y-80,150*k,'gold',.18,1,1.7,.7);
      const flash=ring(x+face*20,y-80,16,150*k,'white',.26,.8,1.5);if(flash)flash.sx=.5;
      if(q){spray(x,y,-face,16*k,470,q,.7);wet(q,x+face*60,260*k,'gold',.34,1);puff(x-face*24,y-10,-face*150,-18,14,56,.5,.28)}
    }else if(type==='through'||type==='finisher'){
      light(x,y-84,96,type==='finisher'?'gold':'cyan',.16,.85,1.8,.6);
      if(d.x2!=null)cut((x+d.x2)/2,y-82,d.x2>x?0:PI,abs(d.x2-x)+120,13,'white',.18,.85);
    }else if(type==='bow'){
      const a=d.aim===d.aim&&d.aim!=null?d.aim:face>0?0:PI,c=cos(a),n=sin(a);
      const q=ring(x+c*34,y+n*34,8,46,'cyan',.18,.85,1.6,a);if(q)q.sx=.4;
      light(x+c*30,y+n*30,56,'cyan',.13,.9,1.7,.5,a);
      for(let i=0;i<(reduce?2:9);i++)spark(x+c*26,y+n*26,c*span(200,620)+span(-90,90),n*span(200,620)+span(-110,110),span(.13,.26),span(1.4,2.4),i%2?'water':'cyan',null,600,2);
    }else if(type==='fire'){
      const m=madeOf(d.kind),t=m.tint==='gold'?'amber':m.tint;
      light(x,y,64,t,.14,.95,1.6,.7);light(x,y,70,'gold',.1,.8,1.3,.8,0,true);
      cone(x,y,face>0?0:PI,.5,9,260,760,t,b(),.26,2.4);puff(x+face*16,y-3,face*70,-24,8,30,.45,.2);
    }else if(type==='guard'){
      if(d.puncture||d.broken||!d.kind)return;
      const px=d.rite?x:x+face*26,py=d.rite?y:y-(d.height||120)*.6,t=d.rite?'cyan':'gold';
      light(px,py,74,t,.12,.95,1,1,.5,true);ring(px,py,8,56,t,.18,.75);
      cone(px,py,face>0?-PI*.72:-PI*.28,.75,15,260,760,t,deckAt(s,px,py),.36,2.9);
    }else if(type==='break'&&/drone|peacock|leech/.test(d.kind)){
      boom(x,y-38,b(),madeOf(d.kind).tint,.95);
      for(let i=0;i<4;i++)puff(x+span(-14,14),y-38+span(-12,12),span(-60,60),-span(20,80),12,46,.6,.28);
    }else if(type==='spring'||type==='balloon'){
      ring(x,y,12,96,type==='balloon'?'cyan':'gold',.28,.8,.2);spray(x,y,0,12,300,null);light(x,y-6,80,type==='balloon'?'cyan':'gold',.16,.7,1.6,.5);
    }else if(type==='bell'){
      ring(x,y,10,96,'gold',.36,.8);ring(x,y,6,58,'gold',.26,.9);light(x,y,90,'gold',.24,.8);
    }else if(type==='tether'){
      // The throw: a cold wink in the palm; the anchor answers in cord().
      const h=window.Ronin?.tetherHand?.(s.p)||{x:x+face*30,y:y-128};
      light(h.x,h.y,44,'cyan',.12,.95,1,1,.3,true);cone(h.x,h.y,atan2((d.targetY??y-300)-h.y,(d.targetX??x+face*200)-h.x),.3,6,260,760,'cyan',null,.2,2);
    }else if(type==='tetherpull'){
      // Taken off the deck: the wet floor lifts after the heels.
      const q=deckAt(s,x,y-20),near=q?1-clamp((top(q,x)-y-10)/150):0,a=atan2((d.targetY??y-200)-y+100,(d.targetX??x+face*200)-x);
      if(near>.05){
        const h=top(q,x);spray(x,h,-face,30*near,560*near,q,1.25);spray(x,h,0,14*near,380,q,1.2);
        ring(x,h+2,12,150*near,'white',.3,.6*near,.13,0,q);wet(q,x,210,'cyan',.4,.8*near);puff(x-face*22,h-9,-face*130,-22,10,52,.45,.26*near);
      }
      rush(x,y-76,a,7,1);light(x,y-80,86,'cyan',.12,.55,1.5,.7,a);
    }else if(type==='tetherdrop'){
      rush(x,y-76,atan2(d.vy||-300,d.vx||face*600),5,.8);
      const q=ring(x,y-76,14,92,'cyan',.24,.6,1.5,atan2(d.vy||-300,d.vx||face*600));if(q)q.sx=.42;
    }else if(type==='airslash'){
      light(x,y,84,'cyan',.12,.9,1,1,.2,true);ring(x,y,12,104,'cyan',.26,.8);cone(x,y,face>0?-.5:PI+.5,1.1,11,220,760,'cyan',null,.3,2.5);
    }else if(type==='arenastart'){
      if(d.x0!=null)for(const side of [-1,1]){
        const e=edge(d,side,s);if(!e)continue;
        light(e.x,e.h-14,120,e.tint,.3,.6,1.2,.6);wet(e.b,e.x,220,e.tint,.6,.8);
        for(const k of [-1,1])puff(e.x+k*16,e.h-8,k*90,-14,10,48,.5,.26);
        if(e.b)spray(e.x,e.h,0,9,260,e.b);cone(e.x,e.h-6,-PI/2,1.2,d.kind==='shutter'?14:7,160,520,'gold',e.b,.4,2.4);
      }
    }else if(type==='arenawave'){light(x,y-70,120,'red',.3,.45,1.4,.8)}
    else if(type==='arenaedge'){
      // Touched: the sheet rings like water and pushes back.
      const t=d.kind==='steam'?'white':'red',q=ring(x,y-78,10,96,'white',.3,.7,1);if(q)q.sx=.34;
      light(x,y-78,92,t,.18,.75,.5,1.2);cone(x,y-78,face>0?PI:0,.9,8,160,520,t,b(),.32,2.4);
    }else if(type==='arenaclear'){
      if(d.x0!=null)for(const side of [-1,1])shatter(d,side,s);
    }else if(/^(swinggrab|parkgrab|ledge)$/.test(type)){
      cone(x,y-150,PI/2,1.1,6,90,360,'gold',null,.32,2.3);light(x,y-150,46,'gold',.14,.7,1,1,.3,true);
    }else if(type==='wallrun'||type==='slide'){
      cone(x-face*10,y-6,face>0?-2.6:-.5,.4,6,120,420,'gold',null,.26,2.2);puff(x-face*12,y-8,-face*60,-16,7,28,.34,.2);
    }else if(type==='crumble'||type==='crumbled'||type==='wallbreak'||type==='skylight'||type==='shutter'){
      const n=type==='crumble'?3:type==='shutter'?0:9,q=b();
      for(let i=0;i<n;i++)bit('stone',x+span(-50,50),y+span(-20,20),span(-200,200)+face*90,-span(20,360),q,span(.6,1.15),1.2);
      for(let i=0;i<(n?4:2);i++)puff(x+span(-44,44),y-8,span(-80,80),-span(8,50),14,54,.6,.27);
      if(n>5){light(x,y,90,'amber',.14,.7);cone(x,y,face>0?0:PI,1.2,12,160,560,'gold',q,.4,2.6)}
    }else if(type==='heal'){
      light(x,y,84,'red',.32,.7);ring(x,y,8,64,'gold',.34,.7);
      for(let i=0;i<7;i++)bit('petal',x+span(-14,14),y,span(-90,90),-span(110,260),null,.7,1);
    }else if(type==='coin'){
      if(reduce)return;light(x,y,44,'gold',.16,.75,1,1,.3,true);
      for(let i=0;i<5;i++)spark(x,y,span(-150,150),-span(40,210),span(.2,.36),span(1.6,2.4),'gold',null,700,2);
    }else if(type==='relic'||type==='manifest'){
      const t=type==='relic'?'cyan':'gold';light(x,y,130,t,.4,.85);light(x,y,120,t,.26,1,1,1,0,true);
      ring(x,y,10,110,t,.45,.85);ring(x,y,6,64,'white',.34,.6);
      for(let i=0;i<14;i++){const a=i/14*TAU;spark(x,y,cos(a)*span(120,280),sin(a)*span(120,280)-60,span(.4,.7),span(2,3),t,null,240,2.4)}
    }else if(type==='shatter'||type==='crack'){
      cone(x,y-4,-PI/2,1.3,type==='crack'?5:16,120,420,'white',null,.36,2.2);puff(x,y-8,0,-20,10,44,.5,.22);
    }else if(type==='paws'){for(const side of [-1,1])puff(x+side*16,y-6,side*(d.hard?90:44),-12,8,d.hard?44:26,.4,d.hard?.26:.15)}
    else if(type==='splash'||type==='maw'){
      const k=d.small?.5:1;spray(x,y,0,22*k,470*k,b());ring(x,y+2,8,120*k,'cyan',.34,.6,.2);
      if(type==='maw')for(let i=0;i<4;i++)bit('chip',x+span(-24,24),y-6,span(-220,220),-span(160,420),b(),span(.6,1),1.2);
    }else if(type==='shards'||type==='assemble'){
      const out=type==='shards';ring(x,y-60,out?14:120,out?120:14,'gold',.3,.7);
      if(out)for(let i=0;i<6;i++)bit(i%2?'leaf':'stone',x+span(-16,16),y-60+span(-30,30),span(-260,260),-span(60,360),b(),span(.6,1),1.1);
      else light(x,y-60,90,'gold',.2,.7,1,1,0,true);
    }else if(type==='foeLand'){const k=clamp(d.power??.4),q=b();for(const side of [-1,1])puff(x+side*18,y-7,side*(60+90*k),-14,10,34+26*k,.42,.2);if(k>.5)ring(x,y+2,12,70+60*k,'white',.26,.3,.13,0,q)}
    else if(type==='vanish'||type==='appear'){for(let i=0;i<4;i++)puff(x+span(-20,20),y-span(10,100),span(-40,40),-span(10,50),14,52,.5,.28);light(x,y-60,80,'rose',.16,.6)}
    else if(type==='bash'){light(x+face*30,y-70,80,'gold',.12,.8,1,1,0,true);cone(x+face*30,y-70,face>0?0:PI,.8,10,200,620,'gold',b(),.32,2.6)}
    else if(type==='gantryhit'||type==='blast'||type==='mineBlast'||type==='turretBreak')boom(x,y,b(),'amber',.8);
    else if(type==='pop'||type==='snap'||type==='snare'){const t=type==='snare'?'cyan':'gold';light(x,y,74,t,.1,.8,1.2,.8,0,true);cone(x,y,-PI/2,2.4,11,180,560,t,b(),.36,2.4)}
    else if(type==='beacon'||type==='skybreak'||type==='swept'){light(x,y,170,'gold',.3,.7,1.6,.7,0,true);ring(x,y,20,220,'white',.5,.6)}
  }
  // --------------------------------------------------------------- step
  function fall(q,dt,bounce,slip){
    q.vy+=q.g*dt;q.vx-=q.vx*min(1,q.drag*dt);q.x+=q.vx*dt;q.y+=q.vy*dt;
    const b=q.b;
    if(!b||q.vy<=0)return false;
    const h=top(b,q.x);
    if(q.y<h-1)return false;
    if(b.goneUntil||q.x<b.x||q.x>b.x+b.w||q.y>h+34){q.b=null;return false}
    q.y=h-1;q.vy*=-bounce*span(.7,1.1);q.vx*=slip;q.hop++;return true;
  }
  function advance(dt){
    if(!(dt>0))return;
    clock+=dt;
    for(const p of all)for(let i=p.n-1;i>=0;i--)if((p.list[i].age+=dt)>=p.list[i].life)p.drop(i);
    for(let i=sparks.n-1;i>=0;i--){
      const q=sparks.list[i];
      if(fall(q,dt,.44,.66)&&(q.hop>2||q.tint==='water'))sparks.drop(i);
    }
    const air=wind(clock),p=street?.p;
    // Contact that lasts: air torn past a flying body, soles on wet tiles.
    if(p&&!reduce&&left<=0&&clock-rubAt>.03){
      const go=p.vx<0?-1:1,fast=abs(p.vx||0);
      if(p.hook&&!p.hook.rail&&hypot(p.vx,p.vy)>420){
        rubAt=clock;rush(p.x,p.y-76,atan2(p.vy,p.vx),1,.7);
        if(rnd()<.6)spark(p.x-go*20,p.y-span(10,120),-p.vx*.2,-p.vy*.2,span(.2,.4),span(1.6,2.6),rnd()<.6?'cyan':'water',null,500,1);
      }else if(p.sliding&&fast>120){
        rubAt=clock;spark(p.x-go*12,p.y-3,-go*span(40,.6*fast),-span(40,230),span(.18,.4),span(1.8,2.8),rnd()<.5?'gold':'water',p.surface);
        if(rnd()<.4)puff(p.x-go*16,p.y-7,-go*70,-16,7,28,.36,.18);
      }
    }
    for(let i=0;i<puffs.n;i++){const q=puffs.list[i];q.x+=(q.vx-air*16)*dt;q.y+=q.vy*dt;q.vx*=1-min(1,2.8*dt);q.vy*=1-min(1,1.4*dt);q.rot+=q.spin*dt}
    for(let i=0;i<bits.n;i++){
      const q=bits.list[i];
      if(q.rest){if(!q.b||q.b.goneUntil)q.life=min(q.life,q.age+.05);else{q.x=q.b.x+q.rel;q.y=top(q.b,q.x)-1}continue}
      if(q.airy){
        // Paper, petals and feathers brake at once, then swing down.
        q.g=q.age<.12?700:330;q.drag=2.6;if(q.vy>74)q.vy=74;
        q.x+=(sin(q.age*5.2+q.tilt)*46-air*14)*dt;q.rot+=sin(q.age*4+q.tilt)*2.4*dt;q.tilt+=q.roll*.35*dt;
      }else{q.g=1650;q.drag=.35;q.rot+=q.spin*dt;q.tilt+=q.roll*dt}
      if(fall(q,dt,q.airy?0:.38,q.airy?.2:.58)){
        q.spin*=.55;q.roll*=.5;
        if(!q.airy&&q.hop===1&&abs(q.vx)>60)for(let j=0;j<2;j++)spark(q.x,q.y-1,q.vx*span(.2,.9),-span(40,190),span(.12,.24),2,'gold',null);
        if(q.airy||q.hop>2||abs(q.vy)<70){q.rest=true;q.rel=q.x-q.b.x}
      }
    }
    for(let i=0;i<silks.n;i++){
      const q=silks.list[i];q.vy+=760*dt;q.vx*=1-min(1,1.5*dt);if(q.vy>190)q.vy=190;
      q.x+=(q.vx-air*40+sin(q.age*6+q.phase)*50)*dt;q.y+=q.vy*dt;
      const b=q.b;if(b&&q.x>b.x&&q.x<b.x+b.w){const h=top(b,q.x);if(q.y>h-3&&q.y<h+20){q.y=h-3;q.vy=0;q.vx*=.9}}
      let turn=atan2(q.vy,q.vx)-q.rot;turn=atan2(sin(turn),cos(turn));q.rot+=turn*min(1,3*dt);
    }
  }
  // The wind every drop, wisp and ribbon shares. Positive leans the rain left.
  const wind=t=>reduce?1:1+.62*sin(t*.31+.6)+.34*sin(t*.83+1)+.14*sin(t*2.1);
  // How far it has carried them: the integral, so no streak ever jumps.
  const blown=t=>reduce?t:t-2*cos(t*.31+.6)-.41*cos(t*.83+1)-.067*cos(t*2.1);
  // Distant lightning as one slow breath, about every twenty seconds.
  function storm(t){
    const turn=floor(t/21),u=t-turn*21-2-fract(sin(turn*12.9898)*43758.5)*12;
    if(u<=0||u>=4.4||reduce)return 0;
    const fade=min(1,(4.4-u)/3.2);
    return smooth(u/1.2)*fade*fade*(.88+.12*sin(u*2.6));
  }
  // ------------------------------------------------------------- drawing
  let m=null,L=0,R=1280;
  function begin(c){m=c.getTransform();if(m.a){L=-m.e/m.a;R=L+c.canvas.width/m.a}}
  // One textured quad: centre x,y; size w,h; angle a.
  function quad(c,s,x,y,w,h,a){
    const p=cos(a),q=sin(a);
    c.setTransform(m.a*p+m.c*q,m.b*p+m.d*q,m.c*p-m.a*q,m.d*p-m.b*q,m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f);
    c.drawImage(atlas,s.x,s.y,s.w,s.h,-w/2,-h/2,w,h);
  }
  const seen=(x,pad)=>x>L-pad&&x<R+pad;
  // rain 0..1: how much of the shower reaches this street's boards.
  function under(c,s,t,rain=0){
    street=s;
    if(!wets.n&&!rings.n&&!rain)return;
    c.save();begin(c);c.globalCompositeOperation='lighter';
    const far=rain>.05?storm(t):0;
    if(far>.02)for(const b of s.surfaces||s.level.platforms){
      if(b.goneUntil||b.slope||b.dome||b.x>R||b.x+b.w<L)continue;
      // Cold light runs along every wet edge while the clouds glow.
      const l=max(L-60,b.x),r=min(R+60,b.x+b.w),g=S['glow-water'];
      c.globalAlpha=.5*far*rain;quad(c,g,(l+r)/2,b.y+2,(r-l)*1.25,b.thin?16:34,0);
    }
    for(let i=0;i<wets.n;i++){
      const q=wets.list[i],b=q.b,u=q.age/q.life,v=(1-u)*(1-u),x=b.x+q.rel;
      if(b.goneUntil||!seen(x,q.r))continue;
      const h=top(b,x);
      c.save();c.setTransform(m);c.beginPath();c.rect(b.x,h-46,b.w,b.thin?56:74);c.clip();
      const g=S['glow-'+q.tint];
      c.globalAlpha=min(1,.8*v*q.power);quad(c,g,x,h+1,q.r*2,min(84,q.r*.3),0);
      // The smear below the light, broken by the ripples it stands on.
      for(let k=0;k<3;k++){
        c.globalAlpha=min(1,(.5-.12*k)*v*q.power);
        quad(c,g,x+3*sin(q.age*31+k*2.1),h+7+k*8,q.r*(.5-.1*k),9,0);
      }
      c.restore();
    }
    for(let i=0;i<rings.n;i++)if(rings.list[i].b)drawRing(c,rings.list[i]);
    c.globalCompositeOperation='source-over';
    if(rain>.05&&!reduce)rainfall(c,s,t,rain);
    c.restore();
  }
  // A near raindrop on the weather layer, already leaning with the wind.
  function streak(c,x,y,len,slant,alpha){
    const k=c.canvas.width/1280,s=S['spark-water'],a=atan2(1,-.143*slant),p=cos(a)*k,q=sin(a)*k;
    if(x<-60||x>1340||y<-70||y>724)return;
    c.globalAlpha=alpha;c.setTransform(p,q,-q,p,x*k,y*k);c.drawImage(atlas,s.x,s.y,s.w,s.h,0,-1.7,len,3.4);
  }
  // An arrow in flight, in its own frame: a cold needle, two threads of
  // rain wound around it and, on a drawn-out shot, a gilt sheath.
  function comet(c,q){
    const w=clamp(q.trail??1),big=q.heavy?1.5:1,age=clock*34+(q.y||0)*.1;
    c.save();c.globalCompositeOperation='lighter';
    const put=(n,x,y,l,h,a)=>{const s=S[n];c.globalAlpha=a;c.drawImage(atlas,s.x,s.y,s.w,s.h,x-l,y-h/2,l,h)};
    put('spark-cyan',10,0,(70+190*w)*big,17*big,.8);put('spark-white',6,0,(50+110*w)*big,6*big,.9);
    if(q.heavy)put('spark-gold',14,0,310*w+60,30,.8);
    c.globalAlpha=.6*w;c.lineWidth=1.2;
    for(const side of [-1,1]){
      c.strokeStyle=side>0?'#c8fbff':q.heavy?'#ffd58a':'#58dcff';c.beginPath();
      for(let i=0;i<=14;i++){const x=-20-i*9*big*w,y=side*sin(i*.62-age)*(1+i*.42)*big;c[i?'lineTo':'moveTo'](x,y)}
      c.stroke();
    }
    const g=S['glow-cyan'];c.globalAlpha=.55;c.drawImage(atlas,g.x,g.y,g.w,g.h,-26*big,-26*big,52*big,52*big);
    c.restore();
    if(!reduce&&rnd()<.5)spark(q.x-cos(q.a)*40,q.y-sin(q.a)*40,-cos(q.a)*60+span(-50,50),-sin(q.a)*60+span(-60,40),span(.16,.32),span(1.4,2.2),rnd()<.5?'water':'cyan',null,700,1);
  }
  // Lines of torn air, always behind the body and along its flight.
  function rush(x,y,a,n,power){
    if(reduce)return;
    const u=cos(a),v=sin(a);
    for(let i=0;i<n;i++){
      const off=span(-74,74),len=span(110,250),back=len*.5+span(10,90);
      cut(x-u*back-v*off,y-v*back+u*off,a,len,span(5,11),i%3?'cyan':'white',span(.14,.26),span(.4,.75)*power);
    }
  }
  // ------------------------------------------------------- the light cord
  // Leaves the palm, snaps to the anchor, sings while it is taut and burns
  // away towards the anchor when it is let go.
  const line={h:null,at:0,hit:false,gone:-9,x:0,y:0,tx:0,ty:0};
  function strand(c,x,y,tx,ty,wave,phase,alpha){
    const dx=tx-x,dy=ty-y,d=hypot(dx,dy);if(d<4)return;
    const nx=-dy/d,ny=dx/d;
    c.beginPath();c.moveTo(x,y);
    for(let i=1;i<18;i++){
      const u=i/18,o=sin(u*PI)*(wave*sin(u*15-phase)+wave*.4*sin(u*31+phase*1.7));
      c.lineTo(x+dx*u+nx*o,y+dy*u+ny*o);
    }
    c.lineTo(tx,ty);
    c.strokeStyle='#19b9e8';c.globalAlpha=.2*alpha;c.lineWidth=9;c.stroke();
    c.strokeStyle='#4fefff';c.globalAlpha=.62*alpha;c.lineWidth=3;c.stroke();
    c.strokeStyle='#f1ffff';c.globalAlpha=.95*alpha;c.lineWidth=1.2;c.stroke();
  }
  function cord(c,s){
    const p=s.p,h=p.hook&&!p.hook.rail?p.hook:null,q=line;street=s;
    if(h){
      if(q.h!==h){q.h=h;q.at=s.time-(h.t||0);q.hit=false}
      const e=h.foe,tx=q.tx=e?e.x:h.x,ty=q.ty=e?e.y-(e.stats?.height||120)*.55:h.y;
      const a=window.Ronin?.tetherHand?.(p)||{x:p.x+p.face*30,y:p.y-128},slack=max(.03,(h.slack||.08)*.7);
      const age=max(0,s.time-q.at),k=clamp(age/slack),u=1-(1-k)*(1-k);q.x=a.x;q.y=a.y;
      c.save();begin(c);c.globalCompositeOperation='lighter';c.lineCap='round';
      const x=a.x+(tx-a.x)*u,y=a.y+(ty-a.y)*u,taut=max(0,age-slack);
      strand(c,a.x,a.y,x,y,reduce?0:k<1?15*(1-k*.7):4.6*exp(-taut*13)+.7,clock*52,1);
      quad(c,S['glow-cyan'],a.x,a.y,42,42,0);
      if(k<1)quad(c,S['flare-cyan'],x,y,70,70,.4);
      else{
        c.globalAlpha=e?.7:.3;quad(c,S['glow-cyan'],tx,ty,64,64,0);
        // Power runs back down the line into the arm.
        const f=fract(taut*5.5),r=atan2(a.y-ty,a.x-tx);
        c.globalAlpha=.9;quad(c,S['spark-cyan'],tx+(a.x-tx)*f,ty+(a.y-ty)*f,84,13,r);
        if(!q.hit){
          q.hit=true;light(tx,ty,72,'cyan',.14,.9,1,1,.4,true);light(tx,ty,70,'cyan',.24,.45);
          ring(tx,ty,6,66,'cyan',.28,.9);cone(tx,ty,PI/2,1.5,10,120,430,'cyan',null,.4,2.3);
        }
      }
      c.restore();return;
    }
    if(q.h){
      q.h=null;q.gone=clock;
      if(!reduce)for(let i=0;i<9;i++){const u=rnd();spark(q.x+(q.tx-q.x)*u,q.y+(q.ty-q.y)*u,span(-60,60),span(-70,50),span(.2,.46),span(1.5,2.5),'cyan',null,420,1.4)}
    }
    const u=(clock-q.gone)/.2;
    if(u<0||u>=1)return;
    c.save();begin(c);c.globalCompositeOperation='lighter';
    const e=smooth(u);strand(c,q.x+(q.tx-q.x)*e,q.y+(q.ty-q.y)*e,q.tx,q.ty,reduce?0:7*u,clock*40,(1-u)*(1-u));c.restore();
  }
  // ---------------------------------------------------- the arena's edges
  const veilTint={steam:'white',shutter:'amber'};
  function edge(d,side,s){
    const x=side<0?d.x0:d.x1;if(!s||abs(x-s.p.x)>1100)return null;
    const y=d.floor??d.y??s.p.y,b=deckAt(s,x-side*8,y-90),h=b&&abs(b.y-y)<90?top(b,clamp(x,b.x,b.x+b.w)):y;
    // encounters.js knows where this end hangs and where it stands.
    const a=s.arena||s.lastArena,own=a&&a.n===d.n?a:null,foot=own?.foot?.[side<0?0:1];
    return {x,b,h:foot??h,y0:own?.top??d.y0??h-470,tint:veilTint[d.kind]||'red'};
  }
  // The sheet lets go from the floor up and leaves as sparks.
  const leaving=[];
  function shatter(d,side,s){
    const e=edge(d,side,s);if(!e)return;
    const steam=d.kind==='steam',iron=d.kind==='shutter',hgt=iron?TALL:e.h-e.y0,n=reduce?8:steam?16:iron?26:72;
    if(!steam)leaving.push({x:e.x,y0:e.y0,y1:e.h,side,kind:d.kind,at:clock,near:1});
    for(let i=0;i<n;i++){
      // Iron grinds sparks out of its box; light comes apart cell by cell.
      const u=iron?.9+.1*rnd():rnd(),x=e.x+side*span(0,iron?104:96);
      spark(x,e.h-u*hgt,side*span(-120,360),iron?span(-60,220):-span(20,300)-90*u,span(.4,1.05),span(2.4,4.4),steam?'water':i%6===0?'white':i%3?iron?'gold':e.tint:'amber',e.b,iron?1100:620,1.3);
    }
    if(steam)for(let i=0;i<9;i++)puff(e.x+side*span(0,60),e.h-hgt*i/9,side*span(60,240),-span(10,70),40,140,span(.6,1),.34);
    if(iron)for(const k of [-1,1])puff(e.x+side*52+k*40,e.h-8,k*80,-20,12,60,.55,.3);
    else light(e.x+side*24,e.h-hgt*.45,hgt*.42,e.tint,.26,.55,.4,1.1);
    ring(e.x+side*30,e.h+2,20,240,'gold',.5,.7,.12,0,e.b);wet(e.b,e.x,280,e.tint,.6,1);
  }
  function parting(c,t){
    for(let i=leaving.length-1;i>=0;i--){
      const q=leaving[i],u=(clock-q.at)/(q.kind==='shutter'?.42:.3);
      if(u>=1){leaving.splice(i,1);continue}
      q.down=1-u;q.t=t;veil(c,q);
    }
  }
  // One edge of the arena. Hung from a source above, broken up like a bad
  // signal, brightest where it meets the wet floor; a whisper from afar.
  const sheet=document.createElement('canvas');sheet.width=128;sheet.height=512;
  {
    const g=sheet.getContext('2d'),img=g.createImageData(128,512),d=img.data;
    for(let y=0,i=0;y<512;y++)for(let x=0;x<128;x++,i+=4){
      // x=0 is the line itself; the lattice frays away from the fight.
      const u=x/128,row=y%8<2?1:y%8<4?.3:.1,cellx=floor(x/8),celly=floor(y/8),drop=hash(cellx+3,celly*1.7);
      const lost=drop>.3+.75*u*u?1:.08,hair=x<2?1:exp(-x/5)*.7,col=x%16<1?.5:0;
      const a=clamp(hair+(row*.5+col*.35)*exp(-u*2.6)*lost+(drop>.965?.55*(1-u):0)),w=x<2?.75:drop>.965?.4:0;
      d[i]=255;d[i+1]=44+170*w;d[i+2]=52+150*w;d[i+3]=255*a*(1-smooth((u-.72)/.28));
    }
    g.putImageData(img,0,0);
  }
  // A market shutter: ribbed iron with a sprayed tulip, its box and its rails.
  const TALL=236,slats=document.createElement('canvas');slats.width=208;slats.height=TALL*2;
  const casing=document.createElement('canvas');casing.width=256;casing.height=(TALL+34)*2;
  {
    let g=slats.getContext('2d');g.scale(2,2);
    for(let y=0;y<TALL;y+=9){
      const f=g.createLinearGradient(0,y,0,y+9);f.addColorStop(0,'#69748c');f.addColorStop(.22,'#3b435a');f.addColorStop(.75,'#20253a');f.addColorStop(1,'#080b16');
      g.fillStyle=f;g.fillRect(0,y,104,9);
      for(let i=0;i<14;i++){g.globalAlpha=.08+.2*hash(i,y);g.fillStyle=hash(i+9,y)>.55?'#a4552e':'#0b0c14';g.fillRect(hash(i,y+1)*100,y+hash(i+3,y)*8,2+hash(i,y+5)*13,1)}
      g.globalAlpha=1;
    }
    g.save();g.globalCompositeOperation='source-atop';g.translate(52,TALL*.52);g.lineCap=g.lineJoin='round';
    for(const [w,col,a] of [[9,'#ff3d5e',.16],[4,'#ff5470',.62],[1.2,'#ffd0c8',.5]]){
      g.lineWidth=w;g.strokeStyle=col;g.globalAlpha=a;g.beginPath();
      g.moveTo(0,46);g.lineTo(0,14);g.bezierCurveTo(-30,10,-28,-18,-22,-40);g.lineTo(-9,-22);g.lineTo(0,-46);g.lineTo(9,-22);g.lineTo(22,-40);g.bezierCurveTo(28,-18,30,10,0,14);g.stroke();
    }
    g.restore();g.fillStyle='#0a0d18';g.fillRect(0,TALL-8,104,8);g.fillStyle='#8d98ab';g.fillRect(0,TALL-8,104,1.4);
    g=casing.getContext('2d');g.scale(2,2);
    for(const x of [4,116]){g.fillStyle='#080b16';g.fillRect(x,20,8,TALL+14);g.fillStyle='#4a556c';g.fillRect(x+1.5,20,3,TALL+14)}
    g.fillStyle='#080b16';g.fillRect(0,0,128,30);
    const f=g.createLinearGradient(0,2,0,28);f.addColorStop(0,'#76839a');f.addColorStop(.25,'#404a62');f.addColorStop(1,'#1a1f33');g.fillStyle=f;g.fillRect(2,2,124,26);
    for(let i=0;i<26;i++){g.globalAlpha=.25*hash(i,3);g.fillStyle=i%2?'#a4552e':'#0a0d18';g.fillRect(hash(i,1)*118,3+hash(i,2)*22,3+hash(i,4)*12,1.4)}
    g.globalAlpha=1;g.fillStyle='#ffb052';for(let i=0;i<7;i++){g.beginPath();const x=8+i*17;g.moveTo(x,24);g.lineTo(x+8,24);g.lineTo(x+12,28);g.lineTo(x+4,28);g.fill()}
  }
  function veil(c,o){
    const down=smooth(clamp(o.down??1)),near=clamp(o.near??0),side=o.side<0?-1:1,full=o.y1-o.y0,x=o.x,t=o.t||0;
    if(!(down>.01)||!(full>0))return;
    c.save();begin(c);if(!seen(x,240)){c.restore();return}
    const foot=o.y0+full*down,a=.11+.75*near*near+.5*(1-smooth(clamp((o.down??1)*1.02-.3)/.7))*(o.down<1?1:0);
    if(o.kind==='steam'){
      for(let i=0;i<11;i++){
        const f=fract(i/11+t*.16),r=70+60*hash(i,2),y=o.y1-full*f*down;
        c.globalAlpha=min(.78,a*.95)*sin(PI*min(1,f*1.05+.03));quad(c,S['smoke'+i%3],x+side*(34+22*sin(i*2.4+t*.7)),y,r*2,r*1.7,i+t*.22);
      }
      // Pressed out of the street in one hard jet before it billows.
      if(down<1){c.globalAlpha=.7*(1-down);quad(c,S['cut-white'],x+side*16,o.y1-90*down,180*down+1,20,-PI/2+side*.05)}
      c.globalCompositeOperation='lighter';c.globalAlpha=a*.4;quad(c,S['glow-red'],x+side*20,o.y1-50,190,160,0);
    }else if(o.kind==='shutter'){
      // Iron does not fade; it only rolls out of its box and back.
      const h=TALL*down,X=x+side*52,up=o.y1-TALL;c.setTransform(m);c.globalAlpha=min(1,(o.down??1)*5);
      c.drawImage(slats,0,(TALL-h)*2,208,h*2,X-52,up,104,h);c.drawImage(casing,X-64,up-24,128,TALL+34);
      c.globalCompositeOperation='lighter';c.globalAlpha=.3+.4*near;quad(c,S['glow-amber'],X,up+h,150,34,0);
      const blink=reduce?.6:.5+.5*sin(t*3.2);c.globalAlpha=.4+.5*blink;quad(c,S['glow-red'],X,up-26,54,40,0);quad(c,S['flare-gold'],X,up-26,18,18,0);
    }else{
      c.globalCompositeOperation='lighter';
      const roll=floor(t*26)%8,h=full*down;
      c.setTransform(m);c.translate(x,0);c.scale(side,1);
      // A slipped row now and then: signal, not glass.
      for(let y=0;y<h;y+=128){
        const k=min(128,h-y),n=floor(t*7)+y,slip=!reduce&&hash(n,4)>.9?span(3,9):0,from=(y*3)%376+roll;
        c.globalAlpha=min(.95,a)*(.72+.28*(y/h));c.drawImage(sheet,0,from,128,k,slip,o.y0+y,128,k);
      }
      // The scanning bar climbs and falls between the lamp and the floor.
      const bar=o.y0+h*(.5-.5*cos(t*1.9));
      c.setTransform(m);c.globalAlpha=min(1,a*.9);quad(c,S['cut-red'],x+side*42,bar,120,12,0);
      c.globalAlpha=min(1,.2+a);quad(c,S['glow-red'],x+side*20,o.y0+8,130,70,0);
    }
    // It drips onto the wet floor, whatever it is made of.
    if(down>.97){c.globalCompositeOperation='lighter';c.globalAlpha=min(.9,a*.9);const g=S['glow-'+(veilTint[o.kind]||'red')];quad(c,g,x+side*26,o.y1+3,170,20,0);quad(c,g,x+side*14,o.y1+13,80,9,0)}
    c.restore();
  }
  function drawRing(c,q){
    const u=q.age/q.life,e=1-(1-u)**3,r=max(1,q.r0+(q.r1-q.r0)*e);
    if(!seen(q.x,r))return;
    c.globalAlpha=clamp(q.power*(1-u)**1.4);
    const s=S['ring-'+q.tint]||S['ring-white'],flat=q.b||q.sy!==1||q.sx;
    quad(c,s,q.x,q.y,r*2*(q.sx||1),r*2*q.sy,flat?q.rot+(q.b?lean(q.b,q.x):0):q.spin);
  }
  // Every drop that lands throws a small crown, somewhere new each time.
  function rainfall(c,s,t,rain){
    for(const b of s.surfaces||s.level.platforms){
      if(b.goneUntil||b.x>R+20||b.x+b.w<L-20)continue;
      const step=22/rain,first=max(0,floor((L-20-b.x)/step)),last=min(b.w/step,(R+20-b.x)/step);
      const deep=b.thin||b.slope||b.dome?2:13,home=b.startX??b.x;
      for(let j=first;j<last;j++){
        const id=j+home*.37,cyc=t*(1.7+.9*hash(id,1))+hash(id,2)*9,k=floor(cyc),f=cyc-k;
        if(f>=.3)continue;
        const x=b.x+(j+hash(id,k%997))*step;if(x>b.x+b.w-6||x<b.x+6)continue;
        const v=hash(id+3,k%991),z=.42+.42*v,sp=S['crown'+min(3,floor(f/.3*4))];
        c.globalAlpha=.34+.34*v;quad(c,sp,x,top(b,x)+deep*(v-.35)-6.4*z,24*z,18*z,0);
      }
    }
  }
  // A cached glow for painters that hold their own transform.
  function glow(c,x,y,r,tint,alpha=1){
    const s=S['glow-'+tint],old=c.globalAlpha;c.globalAlpha=old*alpha;c.drawImage(atlas,s.x,s.y,s.w,s.h,x-r,y-r,r*2,r*2);c.globalAlpha=old;
  }
  // Tulip cut: petals and a gilt ring open on every foe it passes.
  function flower(x,y,dir,s){
    const b=deckAt(s,x,y);street=s;
    light(x,y,120,'rose',.16,.4,1.6,.6);light(x,y,150,'gold',.08,.9,1.6,.7,-.2*dir,true);ring(x,y,18,132,'gold',.3,.95,.8,-.3*dir);
    cone(x,y,dir>0?-.2:PI+.2,.6,18,420,1250,'rose',b,.5,3.2);wet(b,x,220,'rose',.36,1);
    for(let i=0;i<7;i++)bit(i%4?'petal':'leaf',x+span(-14,14),y+span(-20,20),dir*span(60,420),-span(60,420),b,span(.8,1.2),1.6);
  }
  // Behind the cast, so the seal frames the two fighters and hides neither.
  function back(c){
    if(!seals.n&&!ghosts.n)return;
    c.save();begin(c);
    for(let i=0;i<seals.n;i++){
      const q=seals.list[i],u=q.age/q.life,open=1-(1-clamp(q.age/.15))**4,k=q.k*(.4+.6*open+.16*u);
      const fade=(1-smooth((u-.22)/.78))*min(1,q.age*40),r=126*k,turn=q.turn+q.face*(.9*open+.5*u);
      c.globalCompositeOperation='source-over';
      c.globalAlpha=fade*.78;quad(c,S.seal,q.x,q.y,r*2,r*2,turn);
      c.globalAlpha=fade*.85;quad(c,S.star,q.x,q.y,r*1.46,r*1.46,-q.turn-q.face*(1.3*open+.7*u));
      c.globalCompositeOperation='lighter';
      // Lit from the point of contact, then only gilt and glaze remain.
      c.globalAlpha=fade*(1-clamp(u*3.4))*.8;quad(c,S.seal,q.x,q.y,r*2,r*2,turn);
      c.globalAlpha=fade*.26;quad(c,S['glow-cyan'],q.x,q.y,r*2.7,r*2.7,0);
    }
    c.globalCompositeOperation='lighter';c.setTransform(m);
    for(let i=0;i<ghosts.n;i++){
      const q=ghosts.list[i],u=q.age/q.life;
      c.globalAlpha=.12+.38*(1-u)-.12*smooth((u-.75)*4);c.drawImage(q.board,q.x-320,q.y-360,640,q.board.height/q.scale);
    }
    c.restore();
  }
  // The dash leaves its own silhouettes in cold light; the cape brings the red.
  let ghostAt=-9,rubAt=-9;
  function trail(mirror,p,scale){
    if(reduce||p.action!=='dash'){ghostAt=-9;return}
    if(clock-ghostAt<.028)return;
    ghostAt=clock;
    const q=ghosts.take(),b=q.board||(q.board=document.createElement('canvas'));
    if(b.width!==mirror.width||b.height!==mirror.height){b.width=mirror.width;b.height=mirror.height}
    const g=b.getContext('2d');
    g.globalCompositeOperation='copy';g.globalAlpha=1;g.drawImage(mirror,0,0);
    g.globalCompositeOperation='source-atop';g.globalAlpha=.82;g.fillStyle='#35c9ee';g.fillRect(0,0,b.width,b.height);
    q.x=p.x;q.y=p.y;q.scale=scale;q.life=.17;
  }
  // One actor's own layer: origin at the feet, before it reaches the street.
  const struck=new WeakMap(),rimBoard=document.createElement('canvas');
  // Light catches only the edge that faces the blow, so the figure stays legible.
  function edgeLight(c,dir,alpha){
    const src=c.canvas,k=c.getTransform().a||1,g=rimBoard.getContext('2d');
    if(rimBoard.width!==src.width||rimBoard.height!==src.height){rimBoard.width=src.width;rimBoard.height=src.height}
    g.globalCompositeOperation='copy';g.drawImage(src,0,0);
    g.globalCompositeOperation='destination-out';g.drawImage(src,dir*2.4*k,1.45*k);
    g.globalCompositeOperation='source-in';g.fillStyle='#fff0bf';g.fillRect(0,0,src.width,src.height);
    c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-atop';c.globalAlpha=alpha;c.drawImage(rimBoard,0,0);c.restore();
  }
  // The second beat belongs to the body, not the blade. The fall director
  // tells us when weight first reaches the roof. Sample this at most once
  // per defeat, even if a paused or restored picture is painted again.
  function settle(e,q){
    if(!q||q.settled||e.boss||e.fling||!e.surface||e.surface.goneUntil||e.overboard||reduce)return;
    const f=window.RainFall?.pose(e);
    if(!f||f.since<0)return;
    q.settled=true;
    if(f.since>.14||f.thrown||abs(f.floor)>175)return;
    const b=e.surface,metal=e.material==='machine',gear=e.material==='armor';
    const k=clamp((e.stats.height||140)/158,.64,1.24)*(.83+.29*f.force);
    const side=f.dir,x=clamp(e.x+side*29*k,b.x,b.x+b.w),y=top(b,x);
    const wetDeck=street&&(street.index<7||street.index===12||street.index>=15&&street.index<=17);
    const tint=metal?madeOf(e.kind,e.material).tint:'gold';
    if(wetDeck){
      spray(x,y,side,9*k,254*k,b,.71);
      ring(x,y+1,7,77*k,'water',.34,.55,.079,0,b);
    }else{
      puff(x-15,y-4,-73*k,-29,5,31*k,.37,.22);
      puff(x+12,y-3,93*k,-19,5,37*k,.43,.24);
    }
    if(metal||gear){
      for(let i=0,n=metal?8:4;i<n;i++){
        const d=i%3===1?-side:side;
        spark(x+d*span(1,13),y-3,d*span(60,352)*k,-span(38,196)*k,span(.14,.36),span(1.45,2.7),tint,b);
      }
      wet(b,x,116*k,tint,.27,.43);
      if(metal)light(x,y-6,28*k,tint,.092,.5,1.6,.48,lean(b,x));
    }
  }
  function skin(c,e){
    if(!e.stats)return;
    let q=struck.get(e);
    if(e.hitAt>=0&&(!q||q.hit!==e.hitAt)){
      if(!q)struck.set(e,q={});
      q.hit=e.hitAt;q.settled=false;q.at=clock-(street?max(0,street.time-e.hitAt):0);q.heavy=e.hitCombo===3||e.hitPlunge||e.hp<=0;
    }
    // A gilt edge and a short warm breath over the body, never a white cut-out.
    const k=q?1-(clock-q.at)/(q.heavy?.15:.1):0;
    // A cut that lands inside the last breath only grazes the rim: no strobe.
    const fresh=k>0?window.RainFoes?.glint?.(c,e,0,clock-q.at):true;
    if(k>0){
      c.save();c.globalCompositeOperation='source-atop';
      c.globalAlpha=(q.heavy?.086:.055)*k;c.fillStyle='#ffc068';c.fillRect(-320,-360,640,448);
      c.restore();edgeLight(c,e.hitDir<0?-1:1,min(.74,k*1.05)*(fresh===false?.3:reduce?.55:1));
    }
    if(e.action==='dead')settle(e,q);
    const p=e.progress||0,flyer=(e.role||e.kind)==='drone';
    // Keep the full silhouette until the fall lands and the equipment settles.
    // Directors own the timing of boss exits and the chain carry.
    const fallAt=e.boss?.42:.62;
    if(e.action!=='dead'||flyer||e.whole||e.fling||p<fallAt)return;
    const u=clamp((p-fallAt)/(e.boss?.5:.34))*STAGES,stage=floor(u),mix=u-stage;
    const tint=madeOf(e.kind,e.material).tint;
    const rim=1+max(0,rims.indexOf(tint==='amber'?'gold':tint)),big=e.boss?1.5:1,w=400*big,h=260*big,x=-w/2,y=36-h;
    // Paint the two neighbouring cached masks. No frame-rate quantisation
    // and no pixel readback even when several bodies settle at once.
    c.save();
    if(!reduce){
      c.globalCompositeOperation='source-atop';
      if(stage>0){c.globalAlpha=1-mix;c.drawImage(melt,(stage-1)*MW,rim*MH,MW,MH,x,y,w,h)}
      if(mix>0){c.globalAlpha=mix;c.drawImage(melt,stage*MW,rim*MH,MW,MH,x,y,w,h)}
    }
    c.globalCompositeOperation='destination-out';
    if(stage>0){c.globalAlpha=1;c.drawImage(melt,(stage-1)*MW,0,MW,MH,x,y,w,h)}
    if(mix>0){c.globalAlpha=mix;c.drawImage(melt,stage*MW,0,MW,MH,x,y,w,h)}
    c.restore();
    // Its embers climb out of the shape at a steady rate, not per frame.
    if(reduce||clock-(q?.ember??-9)<.017)return;
    if(q)q.ember=clock;
    const m=madeOf(e.kind,e.material),at=e.x+span(-58,58)*big,hgt=e.y-span(4,e.boss?90:44);
    spark(at,hgt,span(-40,40)-wind(clock)*24,-span(60,210),span(.4,.8),span(1.8,3.2),tint==='rose'?'rose':tint==='red'?'amber':tint,null,-120,1.2);
    if(rnd()<.16)bit(m.silk.length&&tint!=='cyan'?tint==='gold'?'leaf':'petal':tint==='jade'?'scale':'leaf',at,hgt,span(-50,50),-span(90,190),null,.62,1);
  }
  function front(c){
    if(leaving.length)parting(c,street?.time||0);
    if(!sparks.n&&!bits.n&&!silks.n&&!rings.n&&!lights.n&&!cuts.n&&!puffs.n)return;
    c.save();begin(c);
    for(let i=0;i<puffs.n;i++){
      const q=puffs.list[i],u=q.age/q.life,r=q.r0+(q.r1-q.r0)*(1-(1-u)**2);
      if(!seen(q.x,r))continue;
      c.globalAlpha=q.alpha*(1-u)*min(1,q.age*24);quad(c,S['smoke'+q.k],q.x,q.y,r*2.3,r*1.8,q.rot);
    }
    for(let i=0;i<silks.n;i++)ribbon(c,silks.list[i]);
    for(let i=0;i<bits.n;i++){
      const q=bits.list[i],p=q.s;if(!seen(q.x,40))continue;
      const turn=q.rest?.34:.28+.72*abs(cos(q.tilt));
      c.globalAlpha=min(1,(q.life-q.age)*4);
      quad(c,p,q.x,q.y-(q.rest?p.lh*q.size*.12:q.hop?2:0),p.lw*q.size,p.lh*q.size*turn,q.rest?0:q.rot);
    }
    c.globalCompositeOperation='lighter';
    for(let i=0;i<rings.n;i++)if(!rings.list[i].b)drawRing(c,rings.list[i]);
    for(let i=0;i<lights.n;i++){
      const q=lights.list[i],u=q.age/q.life,v=1-u;
      if(!seen(q.x,q.r*2))continue;
      const g=q.flare?S['flare-'+q.tint]||S['flare-gold']:S['glow-'+q.tint],r=q.r*(q.flare?1.25-.45*u:.82+.3*u);
      c.globalAlpha=clamp(q.power*v*(q.flare?1:v));quad(c,g,q.x,q.y,r*2*q.sx,r*2*q.sy,q.rot);
    }
    for(let i=0;i<cuts.n;i++){
      const q=cuts.list[i],u=q.age/q.life,v=1-u;
      // It is born long and thick, then closes into a hair.
      c.globalAlpha=clamp(q.power*(u<.45?1:1-((u-.45)/.55)**2));
      quad(c,S['cut-'+q.tint],q.x+cos(q.a)*q.len*.1*u,q.y+sin(q.a)*q.len*.1*u,q.len*(.72+.38*(1-v**3)),q.w*(.12+.88*v*v),q.a);
    }
    for(let i=0;i<sparks.n;i++){
      const q=sparks.list[i];if(!seen(q.x,30))continue;
      const u=q.age/q.life,v=hypot(q.vx,q.vy),water=q.tint==='water',warm=q.tint==='gold'||q.tint==='amber';
      // Metal cools: white, its own colour, ember.
      const s=S['spark-'+(water?'water':u<.1&&(i&3)===0?'white':warm&&u>.72?'red':q.tint==='gold'&&u>.48?'amber':q.tint)];
      // A young trail cannot extend back past the point of impact.
      const len=clamp(v*(water?.022:min(.038,q.age+.007)),3,44),w=q.w*(water?1.25:1.42)*(1-.55*u),a=atan2(q.vy,q.vx);
      c.globalAlpha=(water?.62:.54+.4*min(1,u*6))*min(1,(1-u)*2.6);
      quad(c,s,q.x-cos(a)*len*.4,q.y-sin(a)*len*.4,len,w*1.5,a);
      // Its reflection on the wet lip of the deck.
      if(q.b&&!water){const h=top(q.b,q.x),dy=h-q.y;if(dy<26&&dy>=0){c.globalAlpha*=.34;quad(c,s,q.x-cos(a)*len*.4,h+dy*.5+3,len*.8,w,-a*.5)}}
    }
    c.restore();
  }
  function ribbon(c,q){
    if(!seen(q.x,60))return;
    // A torn sash: broad at the knot, forked at the tail, turning as it falls.
    const u=q.age/q.life,len=(30+34*min(1,q.age*5))*q.size,amp=(7+4*sin(q.age*3+q.phase))*q.size;
    c.setTransform(m);c.translate(q.x,q.y);c.rotate(q.rot);
    c.globalAlpha=min(1,(1-u)*3.2);
    const N=10,at=k=>amp*(.2+k)*sin(q.phase+q.age*11-k*6.6);
    const wide=k=>q.size*(.5+3*(1-k*.7)*(.35+.65*abs(cos(q.phase+q.age*7-k*4.2))));
    c.beginPath();c.moveTo(3*q.size,at(0));
    for(let i=0;i<=N;i++)c.lineTo(-len*i/N,at(i/N)-wide(i/N));
    c.lineTo(-len*.9,at(1));
    for(let i=N;i>=0;i--)c.lineTo(-len*i/N,at(i/N)+wide(i/N));
    c.closePath();c.lineJoin='round';
    c.strokeStyle='#140a1c';c.lineWidth=1.8;c.stroke();c.fillStyle=q.color;c.fill();
    c.beginPath();for(let i=0;i<=N;i++)c[i?'lineTo':'moveTo'](-len*i/N,at(i/N)-wide(i/N)*.55);
    c.strokeStyle='#ffe2b4b0';c.lineWidth=.8;c.stroke();
  }
  function clear(){for(const p of all)p.n=0;leaving.length=0;line.h=null;line.gone=-9;chain=0;chainAt=-9;left=0;asked=ended=ghostAt=rubAt=-9}
  build();dissolves();
  // --------------------------------------------------------- warning light
  // One language for every announced attack: a soft shaft that thins out to
  // nothing at its ends, a fine bright core and a pulse of light running the
  // way the blow will travel. u is how close it is, 0..1. The caller's
  // transform and alpha are kept, so it works in anybody's own space.
  const shafts=new Map(),BW=256,BH=48;
  function shaft(tint){
    let a=shafts.get(tint);if(a)return a;
    const n=parseInt(tint.slice(1,7).padEnd(6,tint.slice(1)),16),R=n>>16,G=n>>8&255,B=n&255;
    // Rows: tapered shaft, even shaft, running pulse, and the dark they sit on.
    a=document.createElement('canvas');a.width=BW;a.height=BH*4;
    const g=a.getContext('2d'),img=g.createImageData(BW,BH*4),d=img.data;
    for(let y=0,i=0;y<BH*4;y++)for(let x=0;x<BW;x++,i+=4){
      const row=y/BH|0,v=abs(y%BH+.5-BH/2),p=(x+.5)/BW,side=smooth((BH/2-v)/6);
      if(row===2){
        // Long tail, round bright head.
        const k=p<.8?(p/.8)**2.2:exp(-(((p-.8)/.08)**2)),s=exp(-((v/(2+6*k))**2))*k,hot=exp(-((v/2.6)**2))*k*k;
        d[i]=R+(255-R)*hot;d[i+1]=G+(255-G)*hot;d[i+2]=B+(255-B)*hot;d[i+3]=255*clamp(s)*side;continue;
      }
      const s=row===1?smooth(min(p,1-p)/.05):row===3?smooth(min(p,1-p)/.07):sin(PI*p)**.5;
      if(row===3){d[i]=8;d[i+1]=6;d[i+2]=20;d[i+3]=255*.5*exp(-((v/7)**2))*s*side;continue}
      const core=exp(-((v/(.6+2.3*s))**2))*s,halo=exp(-((v/(1+8.5*s))**2))*s*.58;
      d[i]=R+(255-R)*core*.5;d[i+1]=G+(255-G)*core*.5;d[i+2]=B+(255-B)*core*.5;d[i+3]=255*clamp(core+halo)*side;
    }
    // The bright core of a bent or round light keeps its colour too.
    a.core=`rgb(${[R,G,B].map(v=>Math.round(v+(255-v)*.5))})`;
    g.putImageData(img,0,0);shafts.set(tint,a);return a;
  }
  const near=u=>.42+.58*smooth(u);
  function beam(c,x0,y0,x1,y1,tint,u=1,t=0,w=1,even=false){
    const dx=x1-x0,dy=y1-y0,len=hypot(dx,dy);if(!(len>2))return;
    const a=shaft(tint),k=near(u),h=31*w*(.8+.35*clamp(u)),old=c.globalAlpha;
    c.save();c.translate(x0,y0);c.rotate(atan2(dy,dx));
    c.globalAlpha=old*k;c.drawImage(a,0,BH*3,BW,BH,0,-h/2,len,h);
    c.globalCompositeOperation='lighter';
    c.drawImage(a,0,even?BH:0,BW,BH,0,-h/2,len,h);
    // Even spacing on any length; each pulse is born and dies on the shaft.
    const n=max(1,Math.round(len/420)),tail=min(150,len*.5);
    for(let i=0;i<n;i++){
      const f=reduce?.6:fract(t*430/len+i/n),x=f*len,l=min(tail,x);
      if(l<6)continue;
      c.globalAlpha=old*(.35+.65*clamp(u))*min(1,(1-f)*7);c.drawImage(a,BW*.86*(1-l/tail),BH*2,BW*.86*l/tail,BH,x-l,-h*.62,l,h*1.24);
    }
    c.restore();
  }
  // The same light along a bent way: pts is [x,y,x,y,...], `head` lights only
  // the first part of it.
  function beamPath(c,pts,tint,u=1,t=0,w=1){
    const n=pts.length/2;if(n<3)return;
    const old=c.globalAlpha,k=near(u);
    c.save();c.lineJoin='round';
    const ribbon=half=>{
      c.beginPath();
      for(let pass=0;pass<2;pass++)for(let j=0;j<n;j++){
        const i=pass?n-1-j:j,p=max(0,i-1)*2,q=min(n-1,i+1)*2,dx=pts[q]-pts[p],dy=pts[q+1]-pts[p+1],d=hypot(dx,dy)||1;
        const s=half*sin(PI*(.02+.96*i/(n-1)))**.5*(pass?-1:1);
        c.lineTo(pts[i*2]-dy/d*s,pts[i*2+1]+dx/d*s);
      }
      c.closePath();c.fill();
    };
    c.fillStyle='#080614';c.globalAlpha=old*k*.3;ribbon(5.5*w);
    c.globalCompositeOperation='lighter';c.fillStyle=tint;
    for(const [half,a] of [[8,.09],[5.4,.14],[3.2,.26],[1.7,.6]]){c.globalAlpha=old*k*a;ribbon(half*w*(.8+.35*clamp(u)))}
    c.fillStyle=shaft(tint).core;c.globalAlpha=old*k*.8;ribbon(.8*w);
    let len=0;for(let i=2;i<pts.length;i+=2)len+=hypot(pts[i]-pts[i-2],pts[i+1]-pts[i-1]);
    let go=(reduce?.6:fract(t*430/max(60,len)))*len;const f=go/len;
    for(let i=2;i<pts.length;i+=2){
      const dx=pts[i]-pts[i-2],dy=pts[i+1]-pts[i-1],d=hypot(dx,dy);
      if(go>d){go-=d;continue}
      const a=shaft(tint),l=min(80,len*.4,f*len+1),h=26*w;c.translate(pts[i-2]+dx*go/d,pts[i-1]+dy*go/d);c.rotate(atan2(dy,dx));
      c.globalAlpha=old*(.35+.65*clamp(u))*min(1,(1-f)*7);c.drawImage(a,0,BH*2,BW*.86,BH,-l,-h/2,l,h);break;
    }
    c.restore();
  }
  // Where it lands: a ring of the same light, with two glints running round.
  function beamRing(c,x,y,rx,ry,tint,u=1,t=0,w=1){
    if(!(rx>1))return;
    const old=c.globalAlpha,k=near(u),g=shaft(tint);
    ry=max(1,ry);c.save();
    const lap=(width,style,a,from=0,to=TAU)=>{c.lineWidth=width*w;c.strokeStyle=style;c.globalAlpha=old*a;c.beginPath();c.ellipse(x,y,rx,ry,0,from,to);c.stroke()};
    lap(5.5,'#080614',.42*k);c.globalCompositeOperation='lighter';
    lap(11,tint,.12*k);lap(6,tint,.22*k);lap(2.8,tint,.72*k);lap(1,g.core,.6*k);
    c.lineCap='round';
    const turn=reduce?.6:t*3.1;
    for(const o of [0,PI]){
      lap(3,'#fff8ec',.55*(.35+.65*clamp(u)),turn+o,turn+o+.5);
      const X=x+cos(turn+o+.5)*rx,Y=y+sin(turn+o+.5)*ry;
      c.globalAlpha=old*(.4+.6*clamp(u));c.drawImage(g,BW*.6,BH*2,BW*.4,BH,X-17*w,Y-9*w,34*w,18*w);
    }
    c.restore();
  }
  // The attack colours in use, so nothing is baked in the middle of a fight.
  for(const tint of ['#ffe2a0','#61e8ff','#ff5a35','#ff7a34','#6de9ff','#ff3f68','#ff2738','#d9b9c4','#ff7a4a','#ff9a4a','#7fdcff','#ff3b46','#ff4e93','#ff9538','#ffb36a','#ffd48d','#7df4ea'])shaft(tint);
  function cross(dx,dy,next,tile){
    street=next;
    for(const group of all)for(let i=0;i<group.n;i++){
      const q=group.list[i];
      if(group!==wets){q.x+=dx;q.y+=dy}
      if(q.b)q.b=tile(q.b);
    }
    line.x+=dx;line.tx+=dx;line.y+=dy;line.ty+=dy;
    for(const q of leaving){q.x+=dx;q.y0+=dy;q.y1+=dy}
  }
  const feel=window.RainFeel={noStop:false,stop,hold,weigh,tremble,trigger,strike,advance,clear,cross,under,back,front,skin,trail,
    wind,blown,storm,streak,comet,cord,rush,veil,beam,beamPath,beamRing,ring,light,spray,puff,bit,silk,cone,boom,pound,glow,flower,heat,atlas,sprites:S,
    get frozen(){return left>0},get chain(){return street&&street.time-chainAt<2.4?chain:0}};
})();
