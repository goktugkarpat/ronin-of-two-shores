/* Everything underfoot. Each deck kind is its own piece of Istanbul: painted
   once into small sheets, then laid along the platform with loose parts live.
   The collision line is always p.y; `up` is what may stand proud of it. */
(() => {
  'use strict';
  const {sin,cos,abs,min,max,PI,floor,ceil,round,hypot}=Math;
  const rnd=i=>{const a=sin(i*127.31+4.7)*43758.55;return a-floor(a)};
  const sat=v=>v<0?0:v>1?1:v,mix=(a,b,u)=>a+(b-a)*u;
  const still=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root=typeof document!=='undefined'?document.currentScript.src:'';
  // The walking material, shared by footsteps, dust and falling chips.
  const stuff={
    tiles:'tile',eave:'tile',lead:'lead',dome:'lead',arch:'stone',rampart:'stone',tower:'stone',minaret:'stone',serefe:'stone',
    ledge:'stone',capital:'stone',cistern:'stone',timber:'wood',jetty:'wood',plank:'wood',bazaar:'wood',scaffold:'wood',ferrydeck:'wood',
    skylight:'glass',glass:'glass',foundry:'metal',grate:'metal',wagon:'metal',neon:'metal',train:'metal',tram:'metal',steel:'metal',
    sign:'metal',crane:'metal',winch:'metal',sling:'metal',bridge:'metal',balcony:'stone',awning:'cloth',cable:'cloth',
    roof:'tile',laundry:'tile',market:'wood',dock:'wood',skiff:'wood'
  };
  const solids=new Set(['tiles','lead','arch','rampart','timber','jetty','ferrydeck','skylight','bazaar','foundry','cistern','wagon','tower','minaret']);
  const slims=new Set(['balcony','eave','plank','neon','capital','grate','ledge','serefe','scaffold','cable']);
  // Older streets name a role rather than a look. Deal them out by district.
  const dealt={
    roof:['tiles','timber','tiles','rampart','timber','ferrydeck','lead','lead','lead','lead','cistern','rampart','foundry','rampart'],
    laundry:['timber','timber','tiles','tiles','timber','tiles','tiles','timber','lead','tiles','cistern','tiles','foundry','lead'],
    market:['bazaar','bazaar','bazaar','bazaar','bazaar','bazaar','bazaar','bazaar','timber','arch','arch','bazaar','foundry','cistern'],
    steel:['rampart','arch','foundry','rampart','arch','jetty','jetty','ferrydeck','arch','rampart','cistern','foundry','foundry','cistern'],
    glass:Array(14).fill('skylight'),dock:Array(14).fill('jetty')
  };
  const turns={tiles:'timber',timber:'tiles',rampart:'arch',arch:'rampart',bazaar:'tiles',foundry:'wagon',lead:'arch',cistern:'arch',jetty:'ferrydeck',ferrydeck:'jetty',skylight:'skylight'};
  const thin={steel:'grate',glass:'eave',market:'balcony',roof:'eave',laundry:'cable',dock:'plank'};
  const skins=new WeakMap();
  function dress(level){
    let last='';
    const index=+String(level.id).split('-')[1]||0;
    for(const p of level.platforms){
      if(skins.has(p)){last=skins.get(p)||last;continue}
      let name=p.skin||(solids.has(p.kind)||slims.has(p.kind)||p.kind==='dome'?p.kind:null);
      const slot=window.RainCity?.gallerySlot?.(level,p.x)??-1;
      if(slot>=0)name=null;
      else if(!name&&p.thin)name=thin[p.kind]||'ledge';
      else if(!name){
        name=dealt[p.kind]?.[index]||null;
        // Two neighbours never share a face, and narrow bodies become towers.
        if(name&&name===last)name=turns[name];
        if(name&&p.w<230)name='tower';
      }
      skins.set(p,name);if(name&&!p.thin)last=name;
    }
  }
  function skin(level,p){
    if(!skins.has(p))dress(level);
    return skins.get(p)||null;
  }
  // ---- paint box
  const sheets=new Map();
  let budget=0;
  // The air of each street: its night tone fills the shadows, its light tints
  // the rest, and one neon belongs to it alone.
  const air={k:0,neon:'#46e6ff'};
  const nights=['#0b1638','#1c1140','#0a1c38','#2a0f3c','#0b1a3a','#08232e','#20123a','#0c1a3a','#2a1332','#19113e','#05282b','#0a1a32','#0b1838','#2e0a14'];
  const casts=['#d8e2ff','#f0d6ff','#d4ecf4','#f8d0f4','#dce4ff','#d2f2ec','#f6d6ea','#d6e0fa','#ffdcd0','#e4d8ff','#c4f4e2','#dce6f4','#dce4fa','#ffc4b4'];
  const neons=['#46e6ff','#ff62d0','#43ffd0','#ff58d6','#52d8ff','#3df0d8','#ff74b4','#4cc8ff','#ff8ac8','#b478ff','#3dffc0','#46e6ff','#58dcff','#ff5a44'];
  const streetOf=level=>+String(level?.id).split('-')[1]||0;
  function breathe(k){air.k=k;air.neon=window.RainUnity?.palette?.(k)?.neon||neons[k]||neons[0]}
  const raw=/^(halo|tex|veil|edge|eaveshade|hang|glyph|ivy|wash|water)/;
  function season(a){
    const q=document.createElement('canvas');q.width=a.width;q.height=a.height;const g=q.getContext('2d');
    g.drawImage(a,0,0);g.globalCompositeOperation='lighten';g.globalAlpha=.22;g.fillStyle=nights[air.k]||nights[0];g.fillRect(0,0,q.width,q.height);
    g.globalCompositeOperation='multiply';g.globalAlpha=.4;g.fillStyle=casts[air.k]||casts[0];g.fillRect(0,0,q.width,q.height);
    g.globalAlpha=1;g.globalCompositeOperation='destination-in';g.drawImage(a,0,0);
    const c=a.getContext('2d');c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='copy';c.globalAlpha=1;c.drawImage(q,0,0);c.restore();
  }
  function bake(key,w,h,paint,density=2){
    const own=!raw.test(key);if(own)key+='@'+air.k;
    let a=sheets.get(key);if(a)return a;
    a=document.createElement('canvas');a.width=ceil(w*density);a.height=ceil(h*density);
    const c=a.getContext('2d',window.RainPaintOptions);c.scale(density,density);
    paint(c,w,h);if(own)season(a);sheets.set(key,a);return a;
  }
  function illustration(file){
    if(window.RainCity?.picture)return window.RainCity.picture(file);
    const im=new Image();
    im.src=window.RainTextures?.[file+'.webp']||new URL('art/'+file+'.webp',root).href;
    return im;
  }
  const arts={};
  function art(name,file=name){
    const shared=window.RainCity?.images?.[name];if(shared)return shared;
    if(!arts[name]){
      const im=arts[name]=illustration(file);
      (window.RainCity?.decode?.(im)||im.decode()).then(()=>{im.ok=true},()=>{});
    }
    return arts[name];
  }
  const P=d=>new Path2D(d);
  function fill(c,color,d){c.fillStyle=color;c.fill(typeof d==='string'?P(d):d)}
  function ink(c,color,w,d){c.strokeStyle=color;c.lineWidth=w;c.stroke(typeof d==='string'?P(d):d)}
  function box(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function bar(c,x,y,X,Y,w,color){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
  function ramp(c,x,y,X,Y,...stops){
    const g=c.createLinearGradient(x,y,X,Y);stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
  }
  function halo(c,x,y,r,tint,a=1){
    const key='halo'+tint;
    const im=bake(key,64,64,g=>{
      const q=g.createRadialGradient(32,32,0,32,32,32);
      q.addColorStop(0,tint+'ff');q.addColorStop(.14,tint+'8c');q.addColorStop(.42,tint+'2f');q.addColorStop(1,tint+'00');
      g.fillStyle=q;g.fillRect(0,0,64,64);
    });
    const old=c.globalAlpha;c.globalAlpha=old*min(1,a);c.drawImage(im,x-r,y-r,r*2,r*2);c.globalAlpha=old;
  }
  // Dry brush over finished work: grime, scrapes, cold sky and warm window.
  function grit(c,x,y,w,h,seed,power=1){
    c.save();c.globalCompositeOperation='source-atop';
    // Keep tiny brush strokes close to their neighbours. One enormous
    // non-zero winding path across a complete dome makes some drivers
    // tessellate thousands of unrelated flecks against one another.
    const n=ceil(w*h/150),cols=ceil(w/128);
    for(let k=0;k<4;k++){
      c.fillStyle=['#0208163c','#0a10264a','#ffc58a1f','#bfe4ff1c'][k];c.globalAlpha=power;
      const areas=[];
      for(let i=0;i<n;i++){
        const q=seed+k*911+i*4,u=x+w*rnd(q),v=y+h*rnd(q+1),l=1.5+rnd(q+2)*7,s=.4+rnd(q+3)*1.3,d=(rnd(q+5)-.6)*l*.6;
        const id=floor((u-x)/128)+cols*floor((v-y)/128),path=areas[id]??=new Path2D();
        path.moveTo(u,v);path.lineTo(u+l*.7,v+d*.7-s);path.lineTo(u+l,v+d);path.lineTo(u+l*.3,v+d*.3+s*.8);path.closePath();
      }
      for(const path of areas)if(path)c.fill(path);
    }
    c.restore();
  }
  // Rain run-off below a sill or a lip.
  function streaks(c,x,y,w,h,seed,tone='#04091b'){
    for(let i=0;i<w/9;i++){
      const u=x+rnd(seed+i*3)*w,l=h*(.2+.8*rnd(seed+i*3+1));
      c.fillStyle=ramp(c,0,y,0,y+l,tone+'88',tone+'00');c.fillRect(u,y,.8+2.6*rnd(seed+i*3+2),l);
    }
  }
  const rocks=['#3c4357','#454a5b','#333b50','#4d4c56','#3a3f55','#524d52'];
  // Painted, seamless materials. px: size of one whole swatch on screen.
  const swatches={};
  const materials=Promise.all(['tas','tugla','kursun','kiremit','tahta','mermer','demir'].map(name=>{
    const im=illustration('z-'+name);
    return (window.RainCity?.decode?.(im)||im.decode()).then(()=>{swatches[name]=im},()=>{});
  }));
  function tex(c,name,x,y,w,h,px,seed=0,night=.34){
    const im=swatches[name];if(!im)return false;
    const n=round(px*2),a=bake('tex-'+name+n,n,n,q=>{q.imageSmoothingQuality='high';q.drawImage(im,0,0,n,n)},1);
    // Swatches are reusable at full resolution, but a large tower or
    // factory may ask for a size no later street needs.
    a.street=air.k;
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    const ox=x-floor(rnd(seed*3+1)*n)/2,oy=y-floor(rnd(seed*7+2)*12)*n/24;
    for(let v=oy;v<y+h;v+=n/2)for(let u=ox;u<x+w;u+=n/2)if(u+n/2>x&&v+n/2>y)c.drawImage(a,u,v,n/2+.3,n/2+.3);
    c.globalAlpha=night;c.fillStyle='#0a1232';c.fillRect(x,y,w,h);c.restore();return true;
  }
  function stones(c,x,y,w,h,row,seed,set=rocks,joint='#0a0f20'){
    if(tex(c,'tas',x,y,w,h,row*12,seed)){
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();for(let i=0;i<w*h/2600;i++){const u=x+rnd(seed+i*3)*w,v=y+rnd(seed+i*5)*h;box(c,u,v,1+rnd(i)*2.4,8+rnd(seed+i)*26,i%3?'#050a1c4a':'#3f6b4442')}c.restore();return;
    }
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    box(c,x,y,w,h,joint);
    for(let v=0,j=0;v<h;v+=row,j++){
      let u=x-row*rnd(seed+j*7);
      for(let i=0;u<x+w;i++){
        const q=seed+j*53+i*3,l=row*(1.15+1.5*rnd(q)),rh=row-1.6,yy=y+v+.8;
        c.fillStyle=set[floor(rnd(q+1)*set.length)];
        c.beginPath();
        const a=1+2.2*rnd(q+2);
        c.moveTo(u+a,yy);c.lineTo(u+l-1.5-a*.6,yy+rnd(q)*1.1);c.lineTo(u+l-1.2,yy+rh-a);c.lineTo(u+l-3,yy+rh);
        c.lineTo(u+a*.6,yy+rh-.5*a);c.lineTo(u+.4,yy+a);c.closePath();c.fill();
        box(c,u+a+1,yy+.4,l-a*2-4,1.15,'#9fb0c43d');box(c,u+1.4,yy+2,1,rh-5,'#b8c3cf20');
        box(c,u+2,yy+rh-2.4,l-5,2,'#03071866');
        if(rnd(q+9)>.62)bar(c,u+l*.3,yy+2,u+l*(.42+.2*rnd(q+4)),yy+rh*.8,.7,'#060b1a8c');
        u+=l;
      }
    }
    c.restore();
  }
  function bricks(c,x,y,w,h,seed,row=5.4,tones=['#6d3434','#7c3d36','#5b2c36','#84463a','#4d2833']){
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();box(c,x,y,w,h,'#1c1526');
    for(let v=0,j=0;v<h;v+=row,j++)for(let u=x-(j%2)*row*1.4,i=0;u<x+w;u+=row*2.8,i++){
      const q=seed+j*37+i;
      box(c,u+.5,y+v+.5,row*2.8-1.1,row-1.1,tones[floor(rnd(q)*tones.length)]);
      box(c,u+1,y+v+.6,row*2.3,.7,'#ffbd9526');
    }
    c.restore();
  }
  // Lit bay between dark jambs. A tenant's shadow now and then.
  function pane(c,x,y,w,h,seed,style='square',lit=true){
    const d=style==='arch'?`M${x} ${y+h}V${y+w*.5}A${w*.5} ${w*.5} 0 0 1 ${x+w} ${y+w*.5}V${y+h}Z`:
      style==='ogee'?`M${x} ${y+h}V${y+w*.55}Q${x} ${y+w*.18} ${x+w*.5} ${y}Q${x+w} ${y+w*.18} ${x+w} ${y+w*.55}V${y+h}Z`:`M${x} ${y}H${x+w}V${y+h}H${x}Z`;
    const p=P(d);
    ink(c,'#070b19',5,p);ink(c,'#6d5a4f',2.4,p);
    c.fillStyle=lit?ramp(c,0,y,0,y+h,'#c86f26','#ffc566','#ffdf96','#c4672b'):ramp(c,0,y,0,y+h,'#182844','#22405c','#101a30');c.fill(p);
    c.save();c.clip(p);
    if(lit){
      const k=floor(rnd(seed)*4);
      if(k===0){box(c,x+w*.1,y+h*.45,w*.24,h*.6,'#5a2a1f');box(c,x+w*.66,y+h*.3,w*.2,h*.7,'#73351f')}
      if(k===1){fill(c,'#8f3d2e99',`M${x} ${y}h${w*.34}q${-w*.04} ${h*.6} ${-w*.24} ${h}h${-w*.2}Z`);fill(c,'#8f3d2e99',`M${x+w} ${y}h${-w*.34}q${w*.04} ${h*.6} ${w*.24} ${h}h${w*.2}Z`)}
      if(k===2){c.fillStyle='#4b2126';c.beginPath();c.arc(x+w*.55,y+h*.5,w*.12,0,7);c.fill();box(c,x+w*.38,y+h*.62,w*.35,h*.5,'#4b2126')}
      if(k===3){for(let i=0;i<4;i++)box(c,x+w*.1,y+h*(.25+i*.19),w*.8,1.4,'#7c4123');for(let i=0;i<11;i++)box(c,x+w*(.12+rnd(seed+i)*.7),y+h*(.12+.19*(i%4)),w*.05,h*.12,i%2?'#7f2f2c':'#305a5e')}
      box(c,x,y,w,h*.14,'#4319225c');
    }else fill(c,'#90c4e035',`M${x} ${y+h*.8}L${x+w*.7} ${y}H${x+w}L${x} ${y+h}Z`);
    c.restore();
    bar(c,x+w*.5,y+1,x+w*.5,y+h,1.7,'#1a1523');bar(c,x,y+h*.36,x+w,y+h*.36,1.5,'#1a1523');
    ink(c,'#ffd79a55',.7,p);
  }
  function rail(c,x,y,w,h,tone='#0d1424',shine='#8d9aa7'){
    const n=max(1,round(w/19)),q=w/n;
    for(let i=0;i<=n;i++){bar(c,x+i*q,y,x+i*q,y+h,2.2,tone);bar(c,x+i*q-.5,y+1,x+i*q-.5,y+h,.6,shine)}
    for(let i=0;i<n;i++){
      const a=x+(i+.5)*q,b=y+h*.5;
      const d=`M${a} ${y+h-2}V${b}M${a} ${b+3}q${-q*.38} 0 ${-q*.34} ${-h*.24}q${q*.2} ${-h*.05} ${q*.17} ${h*.1}M${a} ${b+3}q${q*.38} 0 ${q*.34} ${-h*.24}q${-q*.2} ${-h*.05} ${-q*.17} ${h*.1}M${a} ${b}l${-q*.12} ${-h*.2}l${q*.12} ${-h*.14}l${q*.12} ${h*.14}Z`;
      ink(c,tone,2.3,d);ink(c,'#c08a4a',.8,d);
    }
    for(const v of [y,y+h])bar(c,x-1,v,x+w+1,v,2.8,tone);
    bar(c,x-1,y-.9,x+w+1,y-.9,.9,shine);
  }
  function rivets(c,x,y,w,gap=12){for(let u=x+gap*.5;u<x+w;u+=gap){box(c,u-1.2,y-1,2.6,2.6,'#070c1a');box(c,u-1,y-1.1,1.4,1.2,'#b3aa94')}}
  // One barrel tile, seen from the street: lit crown, dark channel.
  const clay=[['#e07a50','#a63f33','#4f1d2b'],['#d2694a','#96362f','#471a2a'],['#e88f5d','#b04a35','#55202c'],['#bb5743','#822e30','#3d1728'],['#c98a62','#8d4a3a','#43202c']];
  function shingle(){
    return bake('shingles',150,30,c=>{
      clay.forEach(([hi,mid,lo],k)=>{
        c.save();c.translate(k*30+1,1);
        const d='M1 0H25V21Q25 27 13 27.5Q1 27 1 21Z';
        c.fillStyle=ramp(c,1,0,25,0,lo,mid,hi,mid,lo);c.fill(P(d));
        c.fillStyle=ramp(c,0,0,0,27,'#050a1ea0','#050a1e00','#050a1e00','#02061690');c.fill(P(d));
        ink(c,'#12081ad0',1,'M1 20Q1 27 13 27.5Q25 27 25 20');
        ink(c,'#ffd6ac',1,'M7 24.5Q13 26 19 24.5');ink(c,'#dff0ff70',1.2,'M10 5V20');
        for(let i=0;i<9;i++)box(c,3+rnd(k*31+i)*20,3+rnd(k*17+i*3)*20,1.6,.8,i%3?'#1a081c70':'#ffcfa066');
        c.restore();
      });
    },3);
  }
  function slope(c,x,y,w,rows,tw,th,seed,gaps=.03){
    if(swatches.kiremit){
      tex(c,'kiremit',x,y,w,rows*th,tw*16,0,.26);
      for(let i=0;i<w/80;i++){const u=x+rnd(seed+i*3)*(w-20),v=y+rnd(seed+i*5)*(rows*th-12);for(let k=0;k<8;k++)fill(c,['#2d5138','#47704a','#6d9152'][k%3],`M${u+rnd(i+k)*16} ${v+rnd(i*3+k)*9}q3 -3 6 1q-3 3 -6 -1`)}
      c.fillStyle=ramp(c,0,y,0,y+rows*th,'#a7c4ea24','#00000000','#02061677');c.fillRect(x,y,w,rows*th);return;
    }
    const im=shingle();
    for(let j=rows-1;j>=0;j--){
      const yy=y+j*th;
      box(c,x,yy,w,th+3,'#1b0d1f');
      for(let u=x+(j%2?-tw*.5:0),i=0;u<x+w-1;u+=tw,i++){
        const q=seed+j*61+i*2;if(rnd(q)<gaps&&j>0)continue;
        const k=floor(rnd(q+1)*5),sag=(rnd(q+7)-.5)*2.2,left=max(x,u),cut=min(x+w,u+tw)-left;
        c.drawImage(im,(k*30+1+(left-u)/tw*26)*3,3,cut/tw*26*3,28.5*3,left,yy+sag,cut,th*1.34);
      }
    }
    c.fillStyle=ramp(c,0,y,0,y+rows*th,'#a7c4ea1f','#00000000','#02061866');c.fillRect(x,y,w,rows*th);
  }
  // Moss and creepers.
  function leafage(k){
    return bake('ivy'+k,64,170,c=>{
      const tones=['#17332c','#23493a','#2f6142','#477a46','#6f9447'];
      for(let s=0;s<3;s++){
        const l=70+80*rnd(k*9+s),x0=16+s*15;
        let d=`M${x0} 0`;
        const at=u=>[x0+8*sin(u*5+k+s)*u,u*l];
        for(let i=1;i<9;i++){const [x,y]=at(i/8);d+=`L${x.toFixed(1)} ${y.toFixed(1)}`}
        ink(c,'#0d1c1c',1.6,d);
        for(let i=0;i<l/3.4;i++){
          const u=i*3.4/l,[x,y]=at(u),q=k*97+s*31+i,r=(5.6-3*u)*(.7+.6*rnd(q)),a=rnd(q+1)*6;
          c.save();c.translate(x+(rnd(q+2)-.5)*11*(1-u*.5),y);c.rotate(a);
          fill(c,'#07141a',`M0 ${-r-1}Q${r+1} ${-r*.3} ${r*.5} ${r*.8}L0 ${r*.4+1}L${-r*.5} ${r*.8}Q${-r-1} ${-r*.3} 0 ${-r-1}`);
          fill(c,tones[min(4,floor(rnd(q+3)*4+(u<.2?1:0)))],`M0 ${-r}Q${r} ${-r*.3} ${r*.5} ${r*.6}L0 ${r*.3}L${-r*.5} ${r*.6}Q${-r} ${-r*.3} 0 ${-r}`);
          ink(c,'#c5e08a55',.5,`M0 ${-r*.8}L0 ${r*.2}`);c.restore();
        }
      }
    });
  }
  function water(){
    return bake('water',256,96,c=>{
      // The city's own sea carries on underneath; this is only its skin.
      c.fillStyle=ramp(c,0,0,0,96,'#0a1a30b0','#07132a70','#040b1a00');c.fillRect(0,0,256,96);
      for(let i=0;i<190;i++){
        const y=rnd(i)*rnd(i+90)*96,l=(6+rnd(i+300)*30)*(.4+y/96),x=rnd(i+700)*256;
        for(const o of [0,-256])box(c,x+o,y,l,.7+y/110,i%5===0?'#ffb96a5c':i%3?'#5fa3b83a':'#02081888');
      }
    },1.5);
  }

  // ---- loose dressing (all baked, placed by seed)
  const props={
    chimney(c){ // w46 h74, foot at y=74
      const im=swatches.tugla;
      if(im){for(let y=20,i=0;y<74;y+=11,i++)c.drawImage(im,120+rnd(i)*620,i%2?592:246,190,80,8,y,30,min(11.4,74-y));c.drawImage(swatches.tas,90,84,330,82,4,13,38,9)}
      else{bricks(c,8,20,30,54,3);box(c,4,13,38,9,'#5b5a66')}
      box(c,8,22,30,5,'#040817a0');box(c,4,13,38,1.2,'#e8cfae');box(c,4,21,38,1.2,'#070c1b');
      c.fillStyle=ramp(c,8,0,38,0,'#ffb87a2c','#0a123210','#050a1cc0');c.fillRect(8,20,30,54);streaks(c,9,22,28,40,3);streaks(c,9,22,28,46,9,'#c8d6e0');
      for(const x of [11,25]){c.fillStyle=ramp(c,x,0,x+10,0,'#b0573a','#7a3226','#2c131c');c.fill(P(`M${x} 13.4l1 -10h8l1 10Z`));box(c,x+.6,2.6,8.8,2,'#4a1f20');box(c,x+.6,2.4,8.8,.8,'#f0b088');box(c,x+2,4.4,6,1.4,'#12070f')}
      for(let i=0;i<16;i++)fill(c,['#2d5138','#47704a','#5f8050'][i%3],`M${8+rnd(i)*28} ${70+rnd(i+3)*4}q3 -3 6 0q-3 3 -6 0`);
      // A meter and its cable, clamped on long after the bricks were laid.
      ink(c,'#070c1b',2.2,'M33 74V52q0 -5 -5 -5');ink(c,air.neon+'b0',.7,'M33 74V52q0 -5 -5 -5');box(c,19,41,10,12,'#0a1120');c.fillStyle=ramp(c,20,42,28,52,'#5b6e82','#1c2838');c.fillRect(20,42,8,10);box(c,21.4,43.6,5,3,air.neon);box(c,21.4,43.6,5,.8,'#f2ffff');box(c,21.4,49,2,1.4,'#ffb04a');halo(c,24,45,10,air.neon,.55);
    },
    dish(c){
      bar(c,20,74,24,44,3.2,'#0a1120');bar(c,19.6,73,23.6,44,1,'#8fa0ac');bar(c,10,74,24,58,2,'#0a1120');bar(c,9.6,73.4,23.6,57.6,.7,'#6d7f8e');fill(c,'#0d1526','M13 74l2 -4h10l2 4Z');
      c.save();c.translate(26,34);c.rotate(-.55);
      const rim=P('M-21 0A21 15 0 1 0 21 0A21 15 0 1 0 -21 0');c.save();c.clip(rim);box(c,-22,-16,44,32,'#56687a');tex(c,'kursun',-22,-16,44,32,150,6,0);
      const s=c.createRadialGradient(6,5,2,0,0,24);s.addColorStop(0,'#050a1cb8');s.addColorStop(.6,'#0a12325c');s.addColorStop(1,'#c9dbe242');c.fillStyle=s;c.fillRect(-22,-16,44,32);
      for(let i=0;i<9;i++)bar(c,-18+rnd(i)*34,-12+rnd(i+4)*10,-19+rnd(i)*34,-2+rnd(i+7)*14,.8,i%3?'#6b3a2a90':'#dff0f655');for(const r of [.72,.42])ink(c,'#0a11204a',.7,`M${-21*r} 0A${21*r} ${15*r} 0 1 0 ${21*r} 0A${21*r} ${15*r} 0 1 0 ${-21*r} 0`);c.restore();
      ink(c,'#0c1426',1,rim);ink(c,'#d9e8ee90',.9,'M-20 -4Q-12 -14.4 2 -14.6Q12 -14 18 -7');bar(c,0,2,7,-21,1.5,'#0d1526');bar(c,-15,8,7,-20,.8,'#0d1526');bar(c,15,8,7,-20,.8,'#0d1526');c.fillStyle='#1a2436';c.fillRect(3.4,-26,7.4,6);box(c,3.4,-26,7.4,1,'#9fb0b8');box(c,5,-23.6,2.4,2,air.neon);halo(c,6,-22.6,9,air.neon,.7);c.restore();
    },
    aerial(c){
      box(c,20.6,0,2.8,3.4,'#ff4a3a');halo(c,22,2,8,'#ff4a3a',.7);bar(c,22,74,22,3,2.2,'#0a1120');bar(c,21.5,74,21.5,4,.7,'#7f90a0');
      for(const [y,l] of [[8,17],[14,14],[20,11]]){bar(c,22-l,y+l*.12,22+l,y-l*.12,1.6,'#0a1120');bar(c,22-l,y-.5+l*.12,22+l,y-.5-l*.12,.6,'#8b9ba8');for(const d of [-1,-.5,.5,1])bar(c,22+d*l,y-d*l*.12-2,22+d*l,y-d*l*.12+2,1,'#26344a')}
      bar(c,22,24,4,74,.6,'#0a1120');bar(c,22,24,40,74,.6,'#0a1120');
      box(c,15,52,12,14,'#0a1120');c.fillStyle=ramp(c,16,53,26,65,'#4c5f72','#182234');c.fillRect(16,53,10,12);box(c,17,54.4,4,2.4,air.neon);halo(c,19,55,9,air.neon,.5);for(const y of [59,62])box(c,17,y,8,1,'#0a1120');ink(c,'#0a1120',1.4,'M20 66q-4 4 0 8');
    },
    nest(c){ // gulls keep house on the chimney pots
      for(let i=0;i<34;i++){const a=rnd(i)*6.28;ink(c,i%3?'#5b4432':'#a5835a',1.2,`M${23+15*cos(a)} ${68+5*sin(a)}l${8*cos(a+1.4)} ${4*sin(a+1.4)-1}`)}
      fill(c,'#e9edee','M10 63Q9 50 20 48Q22 40 29 42Q32 43 31 48Q38 54 40 62Q26 70 10 63Z');
      fill(c,'#8b9cab','M9 63Q12 51 24 53Q21 61 3 66Z');fill(c,'#1b2234','M3 66l8 -3l-3 3Z');
      fill(c,'#f0a33c','M31 45l7 1.6l-7 1.6Z');box(c,27.4,44,1.8,1.8,'#111624');ink(c,'#ffffff',.9,'M21 49Q23 43 28 43');
    },
    tank(c){
      for(const x of [8,38])bar(c,x,74,x+(x<20?3:-3),52,2.4,'#0a1120');bar(c,8,72,38,56,1,'#435064');bar(c,38,72,8,56,1,'#2a3648');
      box(c,6,20,34,34,'#4a5a6a');tex(c,'kursun',6,20,34,34,170,5,0);c.fillStyle=ramp(c,6,0,40,0,'#050a1cc8','#0a123220','#ffe0b42c','#0a123258','#050a1ce0');c.fillRect(6,20,34,34);
      fill(c,'#1d2a3c','M5 21Q23 9 41 21Z');ink(c,'#b8c8cc90',.9,'M6 20.4Q23 9.4 40 20.4');for(const y of [30,42]){box(c,6,y,34,1.6,'#0c1424c0');box(c,6,y-.6,34,.7,'#c8d8dc50')}
      streaks(c,8,24,30,28,5,'#6a3222');streaks(c,8,21,30,30,8);ink(c,'#0a1120',2.2,'M34 54v10q0 4 5 4v6');box(c,18,33,7,5,'#0a1120');box(c,19,34,5,2,air.neon);halo(c,21.5,35,9,air.neon,.5);
    },
    pots(c){
      for(const [x,s,k] of [[10,1,0],[30,.8,1]]){
        for(let i=0;i<20;i++){const a=rnd(k*40+i)*PI,r=16*s*rnd(i+k*7+3);const X=x+cos(a)*r,Y=52-sin(a)*r;fill(c,i%3?'#2c6242':'#5a8a4a',`M${X} ${Y}q4 -4 6 1q-3 4 -6 -1`);if(i%4===0){c.fillStyle=k?'#ff6b7e':'#ff4438';c.beginPath();c.arc(X+2,Y-1,2.3,0,7);c.fill()}}
        fill(c,'#1a0d18',`M${x-10*s} 52h${20*s}l${-3*s} 22h${-14*s}Z`);c.fillStyle=ramp(c,x-9*s,0,x+9*s,0,'#6b2d28','#d3704a','#5a2329');c.fill(P(`M${x-9*s} 53h${18*s}l${-3*s} 20h${-12*s}Z`));box(c,x-10*s,52,20*s,3,'#e08a5c');
      }
    },
    crates(c){
      for(const [x,y,w,h,k] of [[2,48,26,26,1],[26,54,18,20,2],[8,28,20,20,3]]){
        box(c,x,y,w,h,'#120c16');box(c,x+.8,y+.8,w-1.6,h-1.6,'#6a4632');
        for(let i=0;i<4;i++){const q=y+1+i*(h-2)/4;box(c,x+1,q,w-2,(h-2)/4-.8,['#6f4a34','#5c3b2c','#7a5239','#513327'][(i+k)%4]);for(let j=0;j<5;j++)box(c,x+2+rnd(k*9+i*5+j)*(w-10),q+1+rnd(j+i)*3,3+rnd(j+k)*5,.5,j%2?'#2a1620':'#c08a5c70')}
        for(const u of [x+1,x+w-4]){box(c,u,y+1,3,h-2,'#4a2f26');box(c,u,y+1,.8,h-2,'#b9845a90')}box(c,x+1,y+.8,w-2,1,'#e0ac7c90');c.fillStyle=ramp(c,x,y,x+w,y+h,'#ffb06a14','#050a1c90');c.fillRect(x,y,w,h);
      }
      box(c,30,60,8,5,'#0a1120');box(c,31,61,6,1.2,air.neon);box(c,31,63,4,.8,'#ffb04a');halo(c,34,62,8,air.neon,.45);
    },
    bollard(c){
      fill(c,'#080d1a','M10 74V56Q4 52 6 45Q22 38 38 45Q40 52 34 56V74Z');c.fillStyle=ramp(c,8,0,36,0,'#1c2435','#6d7f8b','#222b3c');c.fill(P('M12 73V56Q7 51 9 47Q22 41 35 47Q37 51 32 56V73Z'));
      for(let i=0;i<4;i++){ink(c,'#1b1318',4.6,`M10 ${60+i*3.4}q12 5 24 0`);ink(c,'#b08a5c',2.8,`M10 ${60+i*3.4}q12 5 24 0`)}
      ink(c,'#d9e4e488',1.2,'M13 46Q22 42 31 46');
    },
    dome(c){ // w150 h92, foot at y=92
      c.fillStyle=ramp(c,10,0,140,0,'#141f34','#5b6f86','#8ea3b2','#46596f','#111a2d');c.fill(P('M14 78Q16 26 75 20Q134 26 136 78Z'));
      const lead=tex(c,'kursun',150,92,0,0,300);if(lead!==false){c.save();c.clip(P('M14 78Q16 26 75 20Q134 26 136 78Z'));tex(c,'kursun',10,16,130,66,300,4,.3);c.fillStyle=ramp(c,14,0,136,0,'#050a1cd0','#050a1c30','#ffffff12','#050a1c40','#050a1ce0');c.fillRect(0,0,150,92);c.restore();ink(c,air.neon+'38',4,'M17 66Q75 55 133 66');ink(c,air.neon,1.1,'M17 66Q75 55 133 66M44 61V46l8 -8M106 61V46l-8 -8M75 58V40');for(const [u,v] of [[52,38],[98,38],[75,40]])box(c,u-1.6,v-1.6,3.2,3.2,'#eaffff')}for(const u of [-.86,-.6,-.32,0,.32,.6,.86])ink(c,'#0d172a',1.5,`M75 20Q${75+u*52} 34 ${75+u*61} 78`),ink(c,'#d5e6ee44',.7,`M76 20Q${77+u*52} 34 ${77+u*61} 78`);
      ink(c,'#d8edf5a0',1.6,'M36 38Q52 23 75 21');
      box(c,8,76,134,16,'#0c1324');stones(c,10,78,130,14,7,8);
      for(let i=0;i<7;i++){const x=18+i*17;fill(c,'#ffb45a',`M${x} 91V84a4 4 0 0 1 8 0V91Z`);ink(c,'#0a0f1c',1.3,`M${x} 91V84a4 4 0 0 1 8 0V91Z`)}
      bar(c,75,21,75,3,2.4,'#6d4218');for(const [y,r] of [[17,3.4],[11,2.5]]){c.fillStyle='#e9ab4e';c.beginPath();c.arc(75,y,r,0,7);c.fill()}
      ink(c,'#ffd987',2,'M71 -1A5 5 0 1 0 79 -1');grit(c,0,0,150,92,77,.8);
    },
    hatch(c){
      box(c,3,50,40,24,'#0a1120');box(c,4,51,38,23,'#4a5a6c');tex(c,'kursun',4,51,38,23,190,9,.1);c.fillStyle=ramp(c,0,50,0,74,'#ffe0b41c','#050a1ca8');c.fillRect(4,51,38,23);box(c,1,46,44,5,'#1a2536');box(c,1,46,44,1,'#a7b6bc');streaks(c,5,51,36,18,4,'#6a3222');
      for(let i=0;i<4;i++){box(c,8,56+i*4,22,1.8,'#050914');box(c,8,55.6+i*4,22,.5,'#90a3b0')}box(c,33,56,6,8,'#0a1120');box(c,34,57,4,2,air.neon);box(c,34,61,2,1.4,'#ffb04a');halo(c,36,58,9,air.neon,.55);
    },
    lamp(c){ // the quay's cast-iron lantern: fluted post, scrolls, wet glass
      const iron=(d,l=0,r=46)=>{fill(c,'#070b16',d);c.save();c.clip(P(d));c.fillStyle=ramp(c,l,0,r,0,'#4b5668','#242e40','#0e1523');c.fillRect(l,0,r-l,76);if(swatches.demir){c.globalAlpha=.4;tex(c,'demir',l,0,r-l,76,120,3,0)}c.restore()};
      iron('M13 76V72Q16 71 17 67L18.6 60H27.4L29 67Q30 71 33 72V76Z',13,33);iron('M20.6 61L21.4 27H24.6L25.4 61Z',20,26);
      for(const [y,r] of [[60,5],[46,3.4],[28,4]]){iron(`M${23-r} ${y}h${r*2}v2.6h${-r*2}Z`,23-r,23+r);box(c,23-r,y,r*2,.7,'#a9b6c0')}
      for(const d of [-1,1]){ink(c,'#0a101d',2,`M23 33q${d*3} 0 ${d*6} -3t${d*3} -5q${-d*4} -1 ${-d*4} 3`);ink(c,'#5c6a7c',.6,`M23 32.4q${d*3} 0 ${d*6} -3t${d*3} -5`)}
      // Lantern: warm panes between iron ribs, under a small ogee roof.
      halo(c,23,16,24,'#ffa23c',.85);c.fillStyle=ramp(c,0,8,0,25,'#f0a040','#ffdf98','#c86a26');c.fill(P('M15.4 9H30.6L28 25H18Z'));box(c,21.6,12,2.8,9,'#fff4cf');c.fillStyle='#5a2c1870';c.fillRect(15,22,16,3);
      for(const [u,v] of [[15.4,18],[20,20.8],[26,25.2],[30.6,28]])bar(c,u,9,v,25,1.1,'#0a101d');iron('M17 25H29L27 28.4H19Z',17,29);
      iron('M13 9.6Q17 8 18 5Q20 3.4 22.2 3V.6H23.8V3Q26 3.4 28 5Q29 8 33 9.6Z',13,33);ink(c,'#c8d4da90',.7,'M13.6 9Q17.4 7.6 18.6 5');
      ink(c,air.neon+'c0',.8,'M23 58V49M23 44V32');box(c,21.8,51,2.4,3.4,'#e8ffff');halo(c,23,53,8,air.neon,.7);
    }
  };
  const propSize={dome:[150,92]};
  function prop(name){const [w,h]=propSize[name]||[46,76];return bake('prop-'+name,w,h,c=>{props[name](c);
    // Street light only: cool shade, damp speckle, one warm side.
    c.save();c.globalCompositeOperation='source-atop';c.fillStyle=ramp(c,0,0,w,0,'#0a123266','#0a123230','#ffb06a18');if(name!=='lamp')c.fillRect(0,0,w,h);c.restore();if(name!=='lamp')grit(c,0,0,w,h,w+h,.7)})}

  window.RainGround={skin,material:k=>stuff[k]||'tile',solids,slims,stuff,
    materials,air,breathe,streetOf,kit:{tex,sin,cos,abs,min,max,PI,floor,ceil,round,hypot,rnd,sat,mix,still,bake,art,arts,P,fill,ink,box,bar,ramp,halo,grit,streaks,stones,bricks,pane,rail,rivets,slope,shingle,leafage,water,prop,sheets,rocks}};
})();
