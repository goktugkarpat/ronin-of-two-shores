// Rain District • articulated patrols, rail automata and dock guardians.
// Coordinates below are in 150-unit figure space, facing right, origin at the feet.
(() => {
  'use strict';
  const {sin,cos,abs,max,min,hypot,atan2,sqrt,PI} = Math;
  const turn = 2 * PI;
  const clamp = x => max(0,min(1,x));
  const mix = (a,b,t) => a+(b-a)*t;
  const reducedMotion=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function ease(t) {
    t = clamp(t);
    return t*t*(3-2*t);
  }

  const src = document.currentScript.src;
  const bodies = new Image(), limbs = new Image(), tools = new Image();
  let loaded = false;
  // 0..1, set per figure in draw(): eye, visor and lens glow sinks while
  // stunned or falling and swells slowly with the wind-up charge.
  let eyeDim = 0, eyeBoss = 0;
  // Deck left behind a falling figure (figure units), set in draw(): dropped
  // weapons and shields never come to rest past that rim.
  let rearRoom = 999, frontRoom = 999;
  function load(image,file) {
    return new Promise((resolve,reject)=>{
      image.onload = resolve;
      image.onerror = ()=>reject(new Error('Missing Rain District artwork: '+file));
      image.src = window.RainTextures?.['foe-'+file+'.webp']||new URL('art/foe-'+file+'.webp',src).href;
    });
  }
  const ready = Promise.all([load(bodies,'body'),load(limbs,'limbs'),load(tools,'relics')])
    .then(()=>{
      prepareHunter();prepareMachinery();prepareModules();finishCloth();finishEnamel();
      const patrolBoot=bootFront(false),dockBoot=bootFront(true);
      for(const rig of Object.values(crew))if(rig.neck){
        rig.faceOn=turnPlate(rig);
        rig.boot=rig.heavy?dockBoot:patrolBoot;
      }
      prepareUniforms();
      loaded=true;
    });

  const crew = {
    guard: {height:140, chest:[132,1,289,497], neck:[167,145], shoulder:17, color:'#ff9f29', tool:0},
    viper: {height:136, chest:[632,4,270,495], neck:[157,153], shoulder:13, color:'#ff57da', tool:1},
    hunter: {height:144, chest:[1143,0,282,501], neck:[153,153], shoulder:16, color:'#73f9ff'},
    collector: {height:190, chest:[99,505,338,516], neck:[185,146], shoulder:17, color:'#ffc554', tool:2},
    ferryman: {height:238, chest:[557,505,417,515], neck:[218,148], shoulder:21.5, color:'#ff8233', tool:3, heavy:true},
    drone: {height:76, chest:[1090,515,367,501], color:'#ffb234'}
  };

  // Paint each garment once at atlas resolution. The pinned back seam and
  // the shorter front split travel independently with the hips and stride.
  function patch(w,h,x,y,paint){
    const image=document.createElement('canvas');
    image.width=w*4;image.height=h*4;
    const c=image.getContext('2d',window.RainPaintOptions);c.scale(4,4);c.translate(-x,-y);
    c.lineJoin='round';c.lineCap='round';
    const panel=(d,fill,stroke,lw=.75)=>{
      const p=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(p)}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke(p)}
    };
    const satin=(a,b,colors)=>{
      const g=c.createLinearGradient(a,0,b,0);
      colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
      return g;
    };
    paint(c,panel,satin);
    return {image,w,h,x,y};
  }
  function wear(c,p,x,y,angle){
    c.save();c.translate(x,y);c.rotate(angle);
    c.drawImage(p.image,p.x,p.y,p.w,p.h);c.restore();
  }
  // Keep a cloth pin on the moving shoulder and let the free end drape
  // over the floor a beat after impact. This compression is in stage space.
  function drape(c,p,x,y,angle,fold){
    // A long sash also touches down in a deep turn or a back fall.
    // Fold its free end in screen space, keeping its pin on the belt.
    const hem=p.hem;
    let tuck=1;
    if(hem&&y>-hem[0]){
      const s=sin(angle),a=cos(angle);
      const dx=(1-.68*fold)*s-.22*fold*a,dy=(1-.68*fold)*a+.22*fold*s;
      let depth=1;
      for(let i=1;i<hem.length;i+=2)depth=max(depth,hem[i]*dx+hem[i+1]*dy);
      tuck=clamp((-y-1)/depth);
    }
    if(!fold&&tuck===1){wear(c,p,x,y,angle);return}
    c.save();c.translate(x,y);
    c.transform(1,-.22*fold*tuck,0,(1-.68*fold)*tuck,0,0);
    c.rotate(angle);
    c.drawImage(p.image,p.x,p.y,p.w,p.h);c.restore();
  }
  // Bevels and chipped lacquer are baked once in the limb's local space.
  const wornPlate=patch(14,16,-7,-8,(_,panel,satin)=>{
    panel('M-5 -6 L3 -7 6 -4 4 5 0 7 -5 4Z',satin(-5,6,['#323643','#182333','#475465','#222431']),'#111524');
    panel('M-5 -4 L2 -6 5 -4 M-4 3 L0 5 3 4',null,'#af8661',1);
    panel('M-4 -4 L0 -5 M4 -3 L3 1 M-2 1 L2 -2 M1 1 L2 0',null,'#b0bfca',.53);
    panel('M-4 -2 h1.6 v1.6 h-1.6Z','#d1a977');
  });
  function weather(c,a,b){
    const dx=b.x-a.x,dy=b.y-a.y;
    if(dx*dx+dy*dy>135)wear(c,wornPlate,a.x+.48*dx,a.y+.48*dy,atan2(dy,dx)-PI/2);
  }
  function finishCloth(){
    for(const rig of [...Object.values(crew),...Object.values(uniforms)]){
      const [x,y,w,h]=rig.chest;
      for(const piece of [rig.tail,rig.flap,rig.mantle]){
        if(!piece)continue;
        const c=piece.image.getContext('2d',window.RainPaintOptions);
        c.setTransform(1,0,0,1,0,0);
        c.globalCompositeOperation='source-atop';
        // The woven texture is sampled from this character's actual uniform.
        c.globalAlpha=piece===rig.mantle?.225:.36;
        c.drawImage(bodies,x+w*.18,y+h*.43,w*.58,h*.44,0,0,piece.w*4,piece.h*4);
        c.globalAlpha=.29;
        for(let i=2;i<piece.w*4;i+=6)
          line(c,i+4,0,i-13,piece.h*4,i%4?'#071123':'#ac895a',.8);
      }
    }
  }
  crew.guard.tail=patch(48,43,-43,-9,(c,p,g)=>{
    const blue=g(-39,-5,['#112139','#415274','#0a1328','#182741','#071124']);
    p('M-14 -8 Q-23 6 -27 18 L-41 24 L-27 30 L-8 32 L4 15 L2 -6Z',blue,'#070c1b',1.6);
    for(let i=0;i<4;i++){
      c.save();c.translate(-i*3.5,i*6.5);
      p('M-21 -7 Q-16 -4 -3 -3 L-4 10 L-26 5Z',blue,'#121420',1.7);
      p('M-22 -5 L-18 -4 L-22 5 L-25 4Z','#c94714');
      p('M-25 4 L-8 8 M-22 -5 L-25 2',null,'#edb960',.83);
      line(c,-21,-3,-23,1,'#ff9020',1.25);
      c.restore();
    }
  });
  crew.guard.flap=patch(23,31,-12,-4,(c,p,g)=>{
    p('M-8 -3 H6 L10 19 L1 26 L-11 19Z',g(-10,7,['#7f2614','#bc4713','#54231b','#261624']),'#151324',1.3);
    p('M-6 1 L-9 18 L1 24 L8 18 L5 2 M-7 15 L1 20 L7 15',null,'#f2b052');
    p('M-5 5 L1 9 L5 5 L3 11 L1 15 L-3 11Z','#ffd37d','#572f1a');
    p('M-3 5 L1 7 L4 4 M-6 18 L1 22 L6 18',null,'#fff1ba',.61);
    for(const x of [-5,4])line(c,x,1,x,2,'#ffda8c',1.7);
  });
  crew.viper.tail=patch(63,55,-59,-9,(c,p,g)=>{
    p('M-11 -7 C-14 2 -26 26 -57 39 Q-41 41 -25 33 L-32 44 Q-9 35 2 12 L2 -5Z',g(-55,-4,['#5d1748','#a02e58','#3a1239','#261535','#501337']),'#180d21',1.4);
    p('M-12 1 Q-28 36 -54 39 Q-22 34 -12 1Z','#d42d73');
    p('M-16 8 Q-32 33 -56 39 M-32 43 Q-13 35 -6 16',null,'#fd9a96',.86);
  });
  crew.viper.flap=patch(24,40,-16,-4,(c,p,g)=>{
    p('M-7 -3 H7 Q7 19 -14 34 Q-8 14 -7 -3Z',g(-14,5,['#b1205a','#681943','#241335','#811844']),'#160e2a',1.2);
    p('M4 -1 Q3 17 -12 32 M-6 4 L-3 10 L1 4 L-3 16Z',null,'#ffad88',.8);
    p('M-9 25 L-8 10 L-5 15Z','#ff3e98');
  });
  crew.hunter.tail=patch(57,58,-52,-9,(c,p,g)=>{
    p('M-15 -8 Q-29 9 -49 41 L-36 35 L-39 47 Q-16 45 1 32 L4 -4Z',g(-45,0,['#183d4f','#10162e','#295570','#11243a','#030b1e']),'#070b18',1.5);
    p('M-13 2 Q-27 17 -38 46 Q-25 37 -13 2Z','#093149');
    p('M-20 2 L-46 38 L-37 33 M-16 4 L-37 45 Q-13 41 -6 35',null,'#d6994d',1.1);
    p('M-24 20 L-31 32 L-29 37 L-20 24 M-25 37 L-19 35 L-15 29',null,'#4ae5ff',1.35);
  });
  crew.hunter.flap=patch(23,32,-15,-4,(c,p,g)=>{
    p('M-9 -2 L6 1 L2 23 L-14 27Z',g(-12,3,['#061023','#244b59','#0b1c3a']),'#ac743a');
    p('M-5 2 L-9 21 L0 19 L3 9 M-3 15 L-1 5',null,'#74e8ff',.93);
    p('M-4 5 L0 8 L-3 14 L-6 10Z','#efbe6b','#25152a');
    p('M-11 22 L-1 21 M-7 2 H3',null,'#f7e2b1');
  });
  // Keep the same painted fabric under the ink. A split satin hem slips
  // over the assassin's back knee, while the service coat hangs square.
  const uniforms={
    shade:{
      chest:crew.viper.chest,
      tail:patch(49,41,-43,-8,(_,p,g)=>{
        p('M-13 -7 Q-16 5 -41 17 L-29 18 L-34 25 Q-20 24 -15 20 L-21 31 Q-5 23 3 10 L1 -6Z',
          g(-41,-4,['#7960b3','#251943','#54447f','#13132a','#39325a']),'#120d22',1.5);
        p('M-9 -3 C-16 13 -28 10 -38 17 L-25 15 L-31 23 Q-16 20 -9 -3Z','#453278');
        p('M-38 17 L-25 15 L-31 23 Q-20 22 -13 17 L-18 27 L-11 21',null,'#c7afff',.91);
        p('M-31 17 L-19 10 L-24 16Z M-23 20 L-16 13 L-19 18Z','#efcdcf');
      }),
      flap:patch(21,31,-14,-4,(_,p,g)=>{
        p('M-7 -3 H6 L3 17 L-3 24 L-6 19 L-13 21Z',
          g(-12,4,['#7655b2','#252148','#5c3c7b','#15112a']),'#130f26',1.3);
        p('M-10 18 L-6 16 L-3 21 L1 16 M-6 5 L-3 9 L1 4 L-3 15Z',null,'#e0c7fa',.96);
      })
    },
    engineer:{
      chest:crew.hunter.chest,
      tail:patch(40,44,-34,-8,(_,p,g)=>{
        p('M-16 -6 L-24 7 L-32 30 L-21 33 L-17 27 L-17 34 Q-8 36 3 29 L4 -6Z',
          g(-32,1,['#1d6c68','#25343a','#174d46','#112532','#0d171f']),'#09141f',1.56);
        p('M-18 0 L-27 26 L-22 28 L-20 19 L-11 6Z','#11212c');
        p('M-30 25 L-22 27 L-19 22 M-15 27 L-7 27 L1 24 M-31 28 L-23 31 M-15 31 L-7 31',null,'#efad5e',1.3);
        p('M-24 11 L-14 13 L-13 9 L-23 6Z','#8e4b26','#151b1d',1);
        p('M-23 8 L-17 10 M-28 24 L-26 18 M-16 28 L-13 28',null,'#efe1ad',.81);
      }),
      flap:patch(25,34,-15,-4,(_,p,g)=>{
        p('M-9 -2 L8 0 L9 21 L5 26 L-12 28Z',g(-11,8,['#503328','#944a27','#53342b','#352229']),'#0b101e',1.3);
        p('M-8 6 L5 6 L4 17 L-9 19Z','#63351f','#dda25b');
        p('M-9 7 H6 L5 12 L-3 14 L-9 11Z','#a66238','#241826',1);
        p('M-5 10 L-1 10 L-1 15 H-5Z','#efc779','#412119');
        p('M-10 24 L5 22 M-8 2 L3 3 M-9 7 L0 7',null,'#ffcf80',.94);
      })
    }
  };
  // Dye only the coat. Blend by luminosity so the ink, seams, bright
  // plating and the depth in the existing drawing survive every turn.
  // Imperial foundry. Re-dye the inked figure at atlas resolution, leaving
  // black outlines and painted highlights intact. The two halves of a turn
  // need identical pigments. Each kind only allocates its plates once.
  const dyes={
    drowned:['#127687','#70ffdd','#113854','fin'],
    palace:['#881b38','#ffb354','#344365','plume'],
    silk:['#aa1c55','#ffa6ad','#591330','silk'],
    bronze:['#a75f24','#ffe4ac','#484275','bow'],
    sentinel:['#49546b','#91fff3','#39554e','stone'],
    railhunter:['#e18926','#ffed94','#162c4c','fin'],
    brute:['#98321d','#ffad33','#5d2e2d','smelter'],
    duelist:['#244797','#a1d7ff','#252041','silk'],
    mantis:['#19665d','#95ffbc','#291636','scythe'],
    immortal:['#ad7016','#ffea88','#663180','sun'],
    janissary:['#c9bd99','#ffdb88','#861e37','plume'],
    cranequeen:['#bc1432','#ffbd98','#8c102a','wing'],
    basilisk:['#00836f','#b3ffec','#163661','serpent'],
    emperor:['#b67b26','#ffcf55','#702847','sun']
  };
  const regalia={};
  function outfit(e,rig){
    if(!dyes[e.kind])return uniforms[e.role||e.kind]||(e.boss?undefined:cloakOf(e.kind,rig));
    if(regalia[e.kind])return regalia[e.kind];
    const [paint,light,hem,style]=dyes[e.kind];
    const [x,y,w,h]=rig.chest, gear={};
    for(const view of ['side','front']){
      const sheet=gear[view]=document.createElement('canvas');
      sheet.width=w;sheet.height=h;
      const c=sheet.getContext('2d',window.RainPaintOptions);
      const copy=()=>view==='front'?c.drawImage(rig.faceOn,0,0,w,h):
        rig===crew.hunter?c.drawImage(conductor,0,0,w,h):c.drawImage(bodies,x,y,w,h,0,0,w,h);
      copy();
      const dye=c.createLinearGradient(0,0,0,h);
      for(const [n,v] of [[0,hem],[.22,paint],[.43,paint],[.68,hem],[1,paint]])dye.addColorStop(n,v);
      c.globalCompositeOperation='color';c.globalAlpha=.84;c.fillStyle=dye;c.fillRect(0,0,w,h);
      c.globalCompositeOperation='destination-in';c.globalAlpha=1;copy();
    }
    const ink='#0b0e20';
    gear.crown=patch(98,76,-52,-57,(c,p,g)=>{
      const enamel=g(-23,21,[ink,hem,paint,light,paint,hem]);
      const brass=g(-19,18,['#643b2a','#efa45c','#fff0af','#97411e','#ffc676']);
      if(style==='plume'){
        p('M-17 -11L-24 -36Q-9 -48 13 -39L13 -16L-1 -11Z','#e7d6af',ink,1.8);
        p('M-21 -34L-13 -37L-8 -16L-15 -15Z M-3 -41L1 -16L4 -16L3 -41Z',paint);
        p('M-7 -15Q-10 -42 -34 -51Q-11 -53 -3 -36L-4 -46Q4 -40 0 -15Z','#cd3740',ink,1.4);
      }else if(style==='sun'){
        for(let k=-2;k<=2;k++){
          c.save();c.rotate(k*.47);
          p('M-5 -14L0 -42L5 -14Z',brass,ink,1.6);
          p('M-2 -20L0 -35L2 -20Z',hem);c.restore();
        }
      }else if(style==='stone'||style==='smelter'){
        p('M-21 -10L-22 -25L-15 -29L14 -27L19 -19L15 -5L-7 2Z',enamel,ink,2);
        for(let k=-2;k<=2;k++)line(c,k*6,-25,k*6+2,-18,light,1.15);
      }else if(style==='fin'||style==='scythe'){
        p('M-16 -5L-35 -39L-5 -21L-12 -34L9 -18L19 -9Z',enamel,ink,1.7);
        p('M-28 -32L-9 -12L-6 -17Z',light);
      }else if(style==='serpent'){
        p('M-14 -13Q-24 -30 -6 -39L0 -30L13 -36L12 -24L34 -9L30 1L19 -3L8 5L-6 -1Z',enamel,ink,2);
        p('M17 -4L19 10L23 -6M26 -4L28 7L31 -5','#ffedcd',ink,1);
        p('M4 -24L26 -10L11 -12Z',light);
      }else{
        p('M-19 -9L-40 -21L-23 -19L-31 -30L-4 -21L-5 -28L21 -11L12 -7Z',enamel,ink,1.6);
        p('M-29 -24L-6 -17L-15 -17Z',light);
      }
      p('M-17 -15L-3 -20L15 -16L20 -9L9 -4L6 3L-9 -1Z',enamel,ink,1.4);
      p('M-14 -13L-2 -15L11 -12L18 -13L11 -4L-8 -6Z',ink);
      p('M-6 -11L5 -10L14 -12L9 -8L3 -7Z',light);
      p('M-14 -15L-3 -19L11 -16L5 -14Z',brass);
    });
    gear.plate=patch(52,52,-26,-24,(c,p,g)=>{
      const enamel=g(-19,17,[ink,hem,paint,hem,ink]);
      for(let j=2;j>=0;j--){
        c.save();c.translate(0,j*6);
        p('M-20 -6L-14 -14L6 -17L17 -10L18 3L2 10L-17 6Z',enamel,ink,1.7);
        p('M-16 3L1 7L16 1L2 10Z',light);c.restore();
      }
      p('M-13 -8L1 -14L13 -10L4 0L-2 3Z',ink,light,.9);
      p('M-6 -8L0 -12L6 -9L0 -3Z',light);
    });
    glaze(gear.crown,limbs,165,62,144,74,.23);
    glaze(gear.crown,tools,470,132,129,122,.15);
    glaze(gear.plate,limbs,649,487,61,48,.36);
    return regalia[e.kind]=gear;
  }
  const quill=patch(84,32,-80,-16,(c,p,g)=>{
    p('M0 -2Q-37 -18 -77 -7Q-50 13 -20 6L-26 2L-4 3Z',g(-78,0,['#0c1833','#2ac4a9','#205575','#102345']),'#080c1e',2);
    p('M-71 -6Q-57 -13 -44 -3Q-57 8 -71 -6Z','#f9be62','#13101b');
    p('M-66 -5Q-57 -10 -49 -3Q-57 3 -66 -5Z','#1b2352');
    line(c,-47,-3,-1,0,'#86fce9',1.2);
  });
  function flightRig(c,e,t,charge,settle,yaw,rest){
    if(e.kind==='peacock'){
      if(yaw>.24){
        // The closed vanes uncurl as two distinct banks behind the eye.
        const pull=ease((yaw-.24)/.76);
        for(let j=0;j<7;j++){
          const k=(j-3)/3;
          const start=.30+k*(.63+.66*charge-.39*settle);
          const dx=mix(-cos(start),k*.86,pull);
          const dy=mix(-sin(start),-.95+abs(k)*1.16,pull);
          c.save();c.translate(-8*(1-pull)+k*11*pull,1);
          c.rotate(atan2(-dy,-dx));
          c.scale(max(.22,hypot(dx,dy)),.92);
          wear(c,quill,0,0,0);c.restore();
        }
        return;
      }
      // The split tail frames a centre opening, the full seven feathers
      // mean a live central dart. Open gradually through the sighting beat.
      const split=e.parted&&(e.action==='windup'||e.action==='attack');
      for(let i=-3;i<=3;i++){
        if(!i&&split&&charge>.13)continue;
        const flare=split?Math.sign(i)*charge*.31:0;
        const fold=ease((settle-.093*abs(i))/.72);
        wear(c,quill,-8,0,.3+i*(.21+.22*charge-.162*fold)+.11*sin(t*4+i*.6)*(1-fold)+flare-.17*fold);
      }
    }else if(e.kind==='leech'){
      for(let i=-1;i<=1;i++){
        let x=-13*(1-yaw),y=7*i;
        for(let j=0;j<8;j++){
          const a=.34*i+.55*sin(5*t+.7*j+i)*(1-settle)+.3*charge+settle*(.17*j+.22*i);
          let nx=x-8*cos(a)*(1-yaw)+i*yaw*5.8,ny=y-8*sin(a)*(1-yaw)+(i?3:6)*yaw;
          if(rest&&settle>.01){
            // The three feelers go slack successively. Constrain each
            // eight-unit link to the roof and turn the free tip upward.
            const {s,k,height,tilt}=rest;
            const sag=.75-.087*j+.17*i-.23*max(0,j-5);
            const wish=k<0?sag:PI-sag,from=a+tilt+PI;
            const bend=from+atan2(sin(wish-from),cos(wish-from))*ease((settle-.033*j)/.8);
            const dy=min(8*sin(bend),max(0,height-2-x*s-y*k));
            const dx=(cos(bend)<0?-1:1)*sqrt(max(0,64-dy*dy));
            nx=x+dx*k+dy*s;ny=y-dx*s+dy*k;
          }
          line(c,x,y,nx,ny,'#06081e',7-j*.5);
          line(c,x,y,nx,ny,j%2?'#b43d82':'#fe96bd',3-j*.24);
          x=nx;y=ny;
        }
        gleam(c,x,y,(4+charge*6)*(1-settle),'#fc468c');
      }
    }
  }
  function prepareUniforms(){
    for(const [name,garment] of Object.entries(uniforms)){
      const shade=name==='shade',rig=shade?crew.viper:crew.hunter;
      const [x,y,w,h]=garment.chest;
      for(const view of ['side','front']){
        const img=garment[view]=document.createElement('canvas');
        img.width=w;img.height=h;
        const c=img.getContext('2d',window.RainPaintOptions),side=view==='side';
        const art=side?(shade?bodies:conductor):rig.faceOn;
        const copy=()=>c.drawImage(art,side&&shade?x:0,side&&shade?y:0,w,h,0,0,w,h);
        copy();
        const dye=c.createLinearGradient(0,0,0,h);
        dye.addColorStop(0,shade?'#36275a':'#2e735e');
        dye.addColorStop(.28,shade?'#5b3c98':'#277362');
        dye.addColorStop(.38,shade?'#6c4ca6':'#517163');
        dye.addColorStop(.66,shade?'#33265e':'#1c594d');
        dye.addColorStop(.8,shade?'#54325b':'#875532');
        dye.addColorStop(1,shade?'#36254c':'#513224');
        c.globalCompositeOperation='color';c.globalAlpha=shade?.83:.68;
        c.fillStyle=dye;c.fillRect(0,0,w,h);
        c.globalCompositeOperation='destination-in';c.globalAlpha=1;copy();
      }
    }
  }
  // Counter-rotating feather vanes fold out while the lantern locks on.
  crew.drone.fin=patch(30,18,-27,-14,(c,p,g)=>{
    p('M1 -3 Q-6 -4 -16 -10 L-26 -13 L-21 -5 L-17 -2 L-21 -1 L-15 1 L-8 2 L1 2Z',
      g(-25,0,['#261327','#513e3e','#132437','#293545','#111526']),'#150e19',1.15);
    p('M0 -3 L-14 -8 L-25 -12 L-21 -6 L-13 -3 M-18 -1 L-8 1',null,'#eea33e');
    p('M-21 -10 L-8 -5 L-14 -5Z','#c93b0b');
    p('M-19 -8 L-13 -5.5 M-12 -3 L-8 -2',null,'#ffca73');
    p('M-17 -7 L-14 -6 M-9 -4 L-7 -3',null,'#fff5ce',.6);
  });
  // The Collector wears a long, embroidered mourning coat. Its paired
  // swallow tails swing on separate pins at the shoulder and waist.
  crew.collector.mantle=patch(72,101,-57,-7,(c,p,g)=>{
    const silk=g(-53,11,['#3a1025','#962a39','#310f20','#731c39','#280e2e','#110c20']);
    p('M-9 -5 Q-15 27 -27 55 Q-37 72 -55 78 Q-41 79 -37 76 L-45 89 Q-15 92 13 74 L11 17 L6 0Z',silk,'#100b18',1.4);
    p('M-8 8 C-18 50 -11 54 -35 83 Q-13 77 -8 54 L-15 79 L2 74 L-4 15Z','#130e24a8');
    p('M-12 10 Q-18 60 -53 78 M-37 76 L-44 89 Q-24 90 10 75 M-30 75 L-37 85 Q-17 83 10 70',null,'#d39853',1.25);
    p('M-10 16 Q-12 58 -42 84 M-37 84 Q-18 83 6 72 M-24 77 L-18 78 L-16 73 L-22 74Z',null,'#ffdc9c',.53);
    p('M-25 79 Q-10 58 -10 38 C-10 29 -21 59 -11 59 Q-5 60 -4 51 M-18 74 Q-21 65 -18 60 M-20 72 C-13 72 -6 61 -5 58',null,'#e1ad55',.9);
    for(let i=0;i<3;i++){
      c.save();c.translate(-15+i*3,72-i*8);c.rotate(.46);
      p('M-1 1 Q1 -3 6 -5 Q4 0 -1 1 M-4 -2 Q-9 -6 -6 -8 L-4 -2','#fac765');
      c.restore();
    }
    p('M-22 71 Q-15 49 -11 24 M-22 63 Q-30 72 -44 76',null,'#b33c4a',.87);
  });
  crew.collector.tail=patch(45,53,-38,-4,(c,p,g)=>{
    p('M-14 0 Q-19 26 -37 45 Q-8 44 6 21 L1 -3Z',g(-36,5,['#531021','#ce3b43','#4d0d14','#1b0f1b']),'#381223');
    p('M-17 15 L-36 44 Q-19 41 -4 31 L0 20 M-10 11 L-20 35 L-10 30',null,'#daa256',1.2);
    p('M-31 42 L-17 37 M-27 37 L-21 28',null,'#ffe6b2');
  });
  // Radius for early rejection followed by the silhouette's low points.
  crew.guard.tail.hem=[50,-41,24,-27,30,-8,32,-34,24,-16,29];
  crew.viper.tail.hem=[71,-57,39,-32,44,-25,33];
  crew.hunter.tail.hem=[66,-49,41,-39,47,-36,35];
  crew.collector.tail.hem=[60,-37,45,-13,40,6,21];
  uniforms.shade.tail.hem=[46,-41,17,-34,25,-21,31];
  uniforms.engineer.tail.hem=[46,-32,30,-21,33,-17,34];
  crew.viper.flap.hem=[39,-14,34,-3,20,4,5];
  crew.hunter.flap.hem=[32,-14,27,2,23];
  uniforms.shade.flap.hem=[27,-13,21,-3,24,4,16];
  uniforms.engineer.flap.hem=[32,-12,28,5,26,9,21];
  // A weather-beaten captain's cape, cut short at the back to keep the
  // articulated greaves and the much heavier anchor easy to read.
  crew.ferryman.mantle=patch(73,86,-58,-10,(c,p,g)=>{
    const weather=g(-55,10,['#0d2032','#14717a','#123947','#193348','#0a1e2f','#050f1e']);
    p('M-14 -8 Q-18 24 -28 33 Q-35 48 -55 60 L-47 59 L-54 68 L-40 63 L-38 68 L-32 65 L-29 72 L-19 65 L-15 69 L10 54 L13 -4Z',weather,'#040c1c',1.8);
    p('M-16 7 Q-27 48 -49 62 L-24 48 L-29 56 Q-8 44 -7 20 L-11 54 L0 37 L-5 12Z','#08162b9d');
    p('M-15 -4 L-19 25 Q-33 51 -52 60 M-48 63 L-23 51 L-11 59 L5 48 M-45 64 L-25 55 L-12 62 L1 54',null,'#ac7a44',1.4);
    p('M-30 43 L-19 39 L-22 46 M-7 18 L-15 46 L-13 54 L-2 40 M-41 58 L-30 53',null,'#2d9d98',1.8);
    p('M-24 37 L-15 18 L-19 37 L-26 49 L-36 53Z','#176d70');
    // Worn waves and a brass selvage echo the harbour livery.
    for(let i=0;i<4;i++){
      c.save();c.translate(-29+i*5,51-i*2.2);c.rotate(-.4);
      p('M-2 0 Q0 -4 2 0 M-2 -2 Q0 -6 2 -2 M-1.8 1 H1.8',null,'#d6b575',.47);
      c.restore();
    }
    p('M-12 4 Q-12 33 -28 47 Q-9 33 -7 10 M-21 54 L-16 49 L-14 55 L-11 54 L-15 58Z','#142a39');
    p('M-30 45 L-40 55 M-7 15 L-8 33 M-32 53 L-39 56 M-40 62 L-25 55 L-23 56 M-12 61 L-5 57',null,'#d7ba81',.62);
    for(let i=0;i<6;i++){
      const t=i/5,x=-15-13*t*t,y=2+35*t;
      c.beginPath();c.ellipse(x,y,2,4.7,.11+.72*t,0,turn);
      c.strokeStyle='#17141a';c.lineWidth=3.3;c.stroke();
      c.strokeStyle='#93542f';c.lineWidth=1.85;c.stroke();
      c.strokeStyle='#cd9154';c.lineWidth=.9;c.stroke();
      line(c,x+.56,y-3,x+1.5,y-2,'#ffedbd',1);
      line(c,x-2.2,y+1,x-1,y-2,'#edab69',.85);
    }
  });
  crew.ferryman.flap=patch(29,35,-16,-4,(c,p,g)=>{
    const brass=g(-13,12,['#061021','#1a434a','#386060','#0b1522','#233649']);
    for(let i=0;i<3;i++){
      c.save();c.translate(-2*i,8*i);
      p('M-8 -2 L11 1 L9 13 L-11 9Z',brass,'#10131c',1.6);
      p('M-8 -1 L-10 8 L8 11 M-7 1 L7 3',null,'#c08a4a',1);
      p('M-6 4 L-6 5 M5 6 L5 7',null,'#ffdb89',1.8);
      c.restore();
    }
  });
  // One lacquered leaf for each projectile. The outer pair stays folded
  // in phase one. Each hinge opens around the same pin in the palm.
  const fanLeaf=patch(46,18,-4,-9,(c,p,g)=>{
    const silk=g(0,41,['#532125','#dba046','#752132','#d44131','#68121e']);
    p('M-1 -2 L16 -3 L31 -6 L38 -4 L41 0 L38 5 L32 6 L16 3 L-2 2Z',silk,'#160e1a',1.6);
    p('M1 0 L32 -5 L38 -4 L40 0 L37 4 L31 5 L9 2 M22 -3 L20 0 L22 3',null,'#ffca71',1.1);
    p('M15 0 L29 -2 L24 0 L29 2Z M37 0 L32 3 L29 0 L32 -3Z','#fdbe55');
    p('M4 0 H19 M31 -4 H37 M31 0 H34',null,'#fff2c5',.8);
    p('M23 2 Q27 0 30 4 M36 -2 L38 0 L36 2',null,'#681528');
  });
  const shutter=patch(22,15,-4,-8,(c,p,g)=>{
    const metal=g(-3,16,['#081223','#305359','#926035','#25535c','#122332']);
    p('M-2 -2 L8 -6 L15 -3 L16 1 L9 5 H2 L-3 1Z',metal,'#100d13',1.4);
    p('M0 -2 L8 -5 L14 -3 L16 1 L10 4 H3 M5 -3 L7 3',null,'#d89040',1.1);
    p('M3 -2 L8 -4 L13 -3 M7 2 L14 0',null,'#ffe1a3',.75);
    p('M9 -2 L13 -1 L10 2Z','#ff620e');
    p('M9 -1 L12 -1',null,'#fffbb4');
  });
  const turbine=patch(53,53,-26,-26,(c,p,g)=>{
    const brass=g(-23,20,['#74452b','#ffcf70','#553628','#be7d33','#fff7b6']);
    for(const [r,w,color] of [[21,8,'#07101c'],[21,5,brass],[21,2,'#2b4251'],[16,1.7,'#bf7130']]){
      c.beginPath();c.arc(0,0,r,0,turn);c.strokeStyle=color;c.lineWidth=w;c.stroke();
    }
    for(let i=0;i<8;i++){
      c.rotate(PI/4);
      p('M16 -2 L23 -3 L25 0 L23 3 L16 2Z','#344959','#060f15');
      p('M18 -1 L21 -2 L23 0 L21 2 L18 1Z','#b27b39','#ffdc95',.72);
      p('M14 2 L18 4 L15 7 L12 6Z','#132633','#82512c');
    }
  });
  const mooringLink=patch(14,11,-7,-5,(c,p,g)=>{
    c.beginPath();c.ellipse(0,0,4.35,2.42,0,0,turn);
    c.lineWidth=3.2;c.strokeStyle='#101222';c.stroke();
    c.lineWidth=1.91;c.strokeStyle=g(-6,6,['#58362b','#a86732','#f7bf6b','#704128','#4e3631']);c.stroke();
    p('M-4 -1 Q-2 -3 1 -2 L3 -2 M4 1 L3 2',null,'#ffe7a3',.63);
  });
  // The two guilds have different hardware. The Collector's family seal
  // folds into a stack of claret leaves. The captain carries a pair of
  // counter-rotating dock motors and a telescoping dorsal pressure rack.
  const seal=patch(50,14,-47,-7,(c,p,g)=>{
    const lacquer=g(-46,0,['#38132a','#93233e','#4e1129','#220d24','#c2823d']);
    p('M0 -2 L-12 -2 L-35 -6 L-45 -3 L-39 4 L-34 5 L-17 3 L0 2Z',lacquer,'#080818',1.6);
    p('M-2 -1 L-34 -5.5 L-45 -3 L-39 4 L-8 1 M-38 -4 L-33 3 M-13 -2 L-12 2',null,'#cb914e',1);
    p('M-42 -2 L-33 -4 L-37 -1 M-34 1 L-30 -2 L-23 0 L-30 3Z','#f5b44c');
    p('M-34 -3 L-22 -2 M-38 2 L-42 -1 M-31 2 L-25 0',null,'#fff3c3',.78);
    p('M-39 0 L-30 -1 L-28 1 L-11 0',null,'#ef3751',1.4);
    p('M-38 0 L-32 0 M-25 0 L-18 0',null,'#ffe0ad',.7);
  });
  const eyepiece=patch(29,18,-11,-8,(c,p,g)=>{
    const edge=g(-9,15,['#421b1d','#fce18a','#8b5425','#ac6e31','#ffd78a']);
    p('M-10 -4 L-5 -5 L-1 -3 L7 -4 L15 -1 L16 3 L11 4 L5 3 L1 8 L-3 6 L-8 5Z','#141529',edge,1.2);
    p('M-5 -1 L-2 -4 L3 -3 L-2 2 L-1 6Z M3 2 L9 3 L5 3 L1 7Z',edge);
    p('M1 1 L4 -2 L13 0 L15 2 L5 1Z','#f62a63','#d83748');
    p('M4 0 L12 1 M-8 -2 L-6 2',null,'#ffe4c5',1.15);
    p('M-9 -1 L-9 4 L-6 7 L-4 4 L-4 0 L-7 -2Z','#10162e','#cb9656',1);
    p('M-7 0 L-6 3',null,'#e64049',2.4);
    p('M-7 0 L-6 2',null,'#ffd295',.7);
  });
  // Bake transparent circular cutouts from the same hand-painted hardware.
  // Their recessed blades can turn while the surrounding housing stays still.
  let pump, iris, hub, port, rotor, coil, dockPack;
  function bearing(atlas,x,y,r,ry=r){
    const tile=document.createElement('canvas');tile.width=tile.height=112;
    const c=tile.getContext('2d',window.RainPaintOptions);
    c.beginPath();c.arc(56,56,55.5,0,turn);c.clip();
    c.drawImage(atlas,x-r,y-ry,r*2,ry*2,0,0,112,112);
    return tile;
  }
  function spin(c,tile,x,y,r,angle){
    c.save();c.translate(x,y);c.rotate(angle);
    c.drawImage(tile,-r,-r,2*r,2*r);c.restore();
  }
  function prepareMachinery(){
    pump=bearing(tools,1449,760,44);
    iris=bearing(bodies,902,777,49,65);
    hub=bearing(limbs,1517,687,30);
    port=bearing(limbs,581,752,31);
    rotor=bearing(bodies,1187,654,28,36);
    coil=bearing(tools,244,472,22);
    dockPack=patch(33,64,-33,-23,(c,p,g)=>{
      const oil=g(-32,-8,['#080e16','#15283d','#5f4b3d','#090c19']);
      p('M-23 -13 L-12 -22 L-3 -13 L-3 32 L-19 40 L-26 28Z',oil,'#0d0c14',1.3);
      // Heavy braided cables, pressure struts and bronze fittings. Exposing
      // them in three tiers preserves the shoulder line during a high lift.
      c.save();c.translate(-25,4);c.rotate(-.07);
      for(let n=0;n<3;n++){
        c.save();c.translate(n===1?-5.3:0,n*13-14);c.rotate(.03+(1-n)*-.19);
        c.beginPath();c.moveTo(0,2);c.lineTo(7,-4);c.lineTo(22,-1);
        c.lineTo(22,14);c.lineTo(5,14);c.lineTo(-1,10);c.closePath();c.clip();
        c.drawImage(limbs,139,516,221,100,-1.5,-4,25,19);
        c.drawImage(limbs,553,568,108,136,3.4,-3.5,14,17);
        c.restore();
      }
      c.restore();
      c.drawImage(bodies,744,548,100,51,-23.5,-19,22,10);
      p('M-21 32 L-17 35 L-11 32 M-28 -1 L-25 -5 M-26 26 L-25 28',null,'#f6be7e',.54);
    });
    // The raised seal and the three folded silk leaves inherit the printed
    // patterns of the Collector's own collar instead of flat red panels.
    for(const patch of [seal,fanLeaf,eyepiece,shutter,turbine]){
      const c=patch.image.getContext('2d',window.RainPaintOptions);c.save();
      c.resetTransform();c.globalCompositeOperation='source-atop';
      c.globalAlpha=patch===eyepiece?.31:.48;
      if(patch===seal||patch===fanLeaf)c.drawImage(bodies,167,638,84,26,0,0,patch.image.width,patch.image.height);
      else c.drawImage(limbs,1412,469,185,228,0,0,patch.image.width,patch.image.height);
      c.restore();
    }
  }
  function backRig(c,collector,pressure,angle,time,surge,heat,sealBreak,echo,fold){
    if(collector){
      // Returning a seal knocks the display apart. The leaves flare,
      // fold against the ribs and reopen as the Collector recovers.
      const folded=max(0,-sealBreak);
      const sweep=(.32+.12*sin(time*2.3)+pressure*.31+.19*surge-.42*folded)*(1-fold);
      if(fold){
        c.save();c.translate(-5,-35);c.rotate(-angle);
        drape(c,craneTrain,0,0,angle+sweep,fold);c.restore();
      }else wear(c,craneTrain,-5,-35,sweep);
      const center=.39-angle*.45+.055*sin(time*2.4)-.21*surge+.31*sealBreak;
      const span=.097+.22*pressure+.164*surge+.42*max(0,sealBreak)-.071*folded;
      const fan=pressure*.23+.68+.12*surge+.26*sealBreak;
      c.save();c.translate(-10,-42);c.scale(fan,fan);
      for(let i=-2;i<=2;i++){
        const tilt=center+i*span+.052*surge*sin(i*.85-time*15);
        wear(c,seal,0,0,tilt);
        if(surge>.05)gleam(c,-42*cos(tilt),-42*sin(tilt),surge*(5+heat),'#ffca63');
      }
      c.restore();
    }else{
      // Paired return pipes on a hinged backplate. The hoses tuck into
      // the leather shoulder and stay clear of the captain's beard.
      wear(c,fins,-3,-40,.13+.08*pressure+.097*surge+.22*echo);
      wear(c,dockPack,-9-7*pressure-4*echo,-31,.02+.109*pressure-.112*surge+.074*echo);
      if(surge>.04){
        c.save();c.globalAlpha*=surge;
        for(let i=0;i<3;i++){
          const jet=(time*5.7+i/3)%1;
          const x=-31-42*jet,y=-31+4*i+4*jet*sin(time*16+i*3);
          line(c,x,y,x-14*(1-jet),y+1,'#273d63',3.1);
          line(c,x,y,x-12*(1-jet),y+1,'#ffd986',1.2);
        }
        gleam(c,-34,-28,14+3*heat,'#ff6318');
        c.restore();
      }
    }
  }
  // Low-profile utility packs; the plate shapes are different for the
  // patrol and rail corps. Bake cropped fittings and the printed wear once.
  let radio,receiver,plume,droneLens;
  function prepareModules(){
    radio=patch(28,48,-24,-19,(c,p,g)=>{
      const trim=g(-22,0,['#14121c','#df914d','#533121','#ffc670']);
      p('M-8 -15 L2 -10 L1 28 L-13 22 L-20 10 L-20 -5Z','#111426',trim,.97);
      c.save();c.beginPath();c.moveTo(-3,-15);c.lineTo(2,-10);c.lineTo(0,24);c.lineTo(-17,15);c.lineTo(-20,-6);c.closePath();c.clip();
      c.drawImage(limbs,88,625,203,216,-22,-17,32,42);
      c.drawImage(bodies,330,260,65,85,-20,-8,13,21);
      c.restore();
      p('M-21 -4 L-16 -11 L-11 -13 M-19 9 L-14 17 M-2 19 L-9 17',null,trim,1.45);
      p('M-14 -7 L-17 -3 M-16 10 L-13 14 M-16 0 H-12',null,'#ffb15b',1.3);
    });
    receiver=patch(36,55,-35,-29,(c,p,g)=>{
      const edge=g(-30,-3,['#52332c','#b99361','#ffa85b','#214257']);
      p('M-13 -14 C-30 -41 -37 -9 -24 6 L-7 22',null,'#050e1b',5);
      p('M-14 -14 C-30 -41 -37 -9 -24 6 L-7 22',null,'#27636b',2);
      p('M-14 -16 C-28 -37 -34 -13 -29 -3',null,'#87fbe2',.73);
      p('M-10 -21 L-25 -9 L-24 11 L-6 22 L-2 10Z','#102431',edge,1.1);
      c.drawImage(bodies,1328,365,67,85,-25,-7,11,18);
      c.drawImage(bodies,1188,133,65,142,-18,-17,11,30);
      p('M-25 4 L-20 7 L-10 4 L-11 15 L-24 11Z','#081824',edge);
      p('M-23 7 L-17 9 L-13 8',null,'#51f3ed',1.52);
    });
    plume=patch(32,15,-30,-8,(c,p,g)=>{
      const edge=g(-30,1,['#c84869','#ecb472','#3c152c']);
      p('M-1 0 L-7 -5 L-14 -4 L-28 -6 L-21 -1 L-15 3 L-7 5Z','#371429',edge);
      c.save();c.beginPath();c.moveTo(-4,2);c.lineTo(-8,-5);c.lineTo(-24,-5);c.lineTo(-13,4);c.closePath();c.clip();
      c.drawImage(tools,464,192,172,195,-25,-6,23,12);c.restore();
      p('M-27 -6 L-21 -2 L-15 1 L-8 1',null,'#ff55a8',1.1);
      p('M-24 -5 L-19 -3',null,'#ffd4e2',.85);
    });
    droneLens=bearing(bodies,1422,734,16,23);
    // The blue projector shares the cap's hammered metal and gilt trim.
    // Cache the texture and mechanical seams to avoid a per-frame clip.
    const c=railBody.image.getContext('2d',window.RainPaintOptions);
    c.save();c.clip(shell);
    c.drawImage(limbs,999,596,239,135,-16,-10,54,20);
    c.drawImage(limbs,1015,521,157,79,-9,-9,21,10.5);
    c.drawImage(bodies,1168,175,139,66,20,-9,17,16);
    c.drawImage(limbs,609,610,126,67,11,-7,11,16);
    line(c,3,-2,35,-2,'#071821',3.25);line(c,3,-2,35,-2,'#23d3f9',1.62);
    line(c,12,-2,32,-2,'#d3ffff',.66);line(c,31,-6,31,6,'#050d24',2.4);
    line(c,31,-6,31,6,'#ebb97a',1);
    c.restore();
    gleam(c,34,-2,5,'#72fbff');
  }
  function equipment(c,rig,t,run,charge,force){
    if(rig===crew.guard){
      const angle=-.13+.066*sin(t*4)-.12*run-.22*charge;
      wear(c,radio,-12,-35,angle);
      // A sheathed power lead from the battery to the upper-arm port.
      c.save();c.translate(-19,-36);c.rotate(angle);
      c.beginPath();c.moveTo(-6,-9);c.bezierCurveTo(-23,3,-13,15+run*3,6,17);
      c.lineWidth=3.4;c.strokeStyle='#0b0f1e';c.stroke();
      c.lineWidth=1.2;c.strokeStyle='#cd5828';c.stroke();
      line(c,-14,3,-14,6,'#ffd27e',1);c.restore();
    }else if(rig===crew.hunter){
      wear(c,receiver,-7,-35,.05+.044*sin(t*3)-.29*charge);
      const mx=-33-4*charge,my=-38+force*2;
      line(c,-20,-25,mx,my,'#1a1520',3.1);
      line(c,-20,-25,mx,my,'#46caca',1.13);
      spin(c,rotor,mx,my,3.9,3.4*t);
    }else if(rig===crew.viper){
      const flex=.14*sin(t*4)+run*.21+.23*charge;
      for(let j=0;j<3;j++)wear(c,plume,-16,-46,.03+.24*j+flex);
    }
  }
  // The visor is attached to the skull, not to the shoulder harness.
  // A soft dark lid over the lit eye while stunned or falling (no flash).
  function dimEye(c,x,y,rx,ry){
    if(eyeDim<.02)return;
    c.save();c.globalAlpha*=.66*eyeDim;c.fillStyle='#141824';
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,PI*2);c.fill();
    if(eyeBoss){
      // Bosses: a heavy upper lid sinks over the eye, half-closed and dull.
      c.globalAlpha*=1.35;
      c.beginPath();c.ellipse(x,y-ry*.2,rx*1.3,ry*1.35,0,PI,PI*2);c.fill();
      c.fillRect(x-rx*1.3,y-ry*.22,rx*2.6,ry*.5*eyeDim);
    }
    c.restore();
  }
  // Bosses: a wide soft halo around the eye that swells slowly through the
  // wind-up so the tell reads at game scale. It never flashes.
  function eyeHalo(c,x,y,r,charge,color){
    if(!eyeBoss)return;
    c.save();c.globalAlpha*=(.2+.42*charge)*(1-.9*eyeDim);gleam(c,x,y,r*(1+1.5*charge),color);c.restore();
  }
  function scanner(c,rig,phase,charge){
    if(rig===crew.collector){
      c.translate(4.1,-5.9);c.scale(.52,.51);c.rotate(.24);
      c.drawImage(eyepiece.image,eyepiece.x,eyepiece.y,eyepiece.w,eyepiece.h);
      const lens=8+3.1*sin(phase*3);
      line(c,lens,-.6,lens+.9,1.55,'#ffedb4',1.24);
      eyeHalo(c,lens,.26,22,charge,'#ff3864');
      dimEye(c,lens,.26,eyeBoss?8:5,eyeBoss?6:4);
      gleam(c,lens,.26,(eyeBoss?7+charge*13:4+charge*7)*(1-.8*eyeDim),'#ff3864');
    }else if(rig.heavy){
      const x=9.6+sin(phase*2)*.98;
      line(c,x-.84,-10.23,x+.9,-9.76,'#fff6bd',.86);
      eyeHalo(c,x,-10,12,charge,'#f73416');
      dimEye(c,x,-10,eyeBoss?5:3.2,eyeBoss?3.3:2.1);
      gleam(c,x,-10,(eyeBoss?4.6+charge*8:2.5+charge*5)*(1-.8*eyeDim),'#f73416');
    }else if(rig===crew.guard){
      const u=sin(phase*3.93),x=9.8+u*2.8;
      line(c,x-.5,-11-u*.08,x+.62,-9.1+u*.54,'#fff3ce',1.45);
      dimEye(c,x-.6,-10.2,5,2.6);
      gleam(c,x,-10.2,(3.9+charge*6)*(1-.8*eyeDim),'#fb8414');
    }else if(rig===crew.viper){
      line(c,8.5,-11.5,10.1,-10.9,'#ffd2ee',.7);
      dimEye(c,9.2,-11,2.8,1.7);
      gleam(c,9.2,-11,(2.6+charge*5.5)*(1-.8*eyeDim),'#eb02a1');
    }else if(rig===crew.hunter){
      const shift=.95*sin(phase*3.17)*(1-charge);
      c.translate(9,-11.6);c.scale(.56,.88);spin(c,rotor,0,0,3.34,phase*3.4);
      dimEye(c,0,0,5.5,3.6);
      gleam(c,shift,0,(5.6+6*charge)*(1-.8*eyeDim),'#16e7ff');
      line(c,shift,-1.4,shift+.12,1,'#eafcff',.83);
    }
  }
  function tether(c,hand,angle,lean,hip,drag){
    // Chain in torso space, with its slack always hanging in world gravity.
    // The ends are pinned to the belt clasp and forged ring on the anchor.
    const ax=-22,ay=-11,bx=hand.x-18.4*sin(angle),by=hand.y+18.4*cos(angle);
    const vx=bx-ax,vy=by-ay,dist=hypot(vx,vy);
    const u=sin(lean),v=cos(lean);
    const sag=min(max(4,29-dist*.34),max(0,-hip.y-10-((ax+bx)*u+(ay+by)*v)*.5));
    const mx=u*sag-v*drag,my=v*sag+u*drag;
    let x=ax,y=ay;
    for(let i=1;i<=8;i++){
      const t=i*.125,f=4*t*(1-t);
      const X=ax+vx*t+mx*f,Y=ay+vy*t+my*f;
      const dx=X-x,dy=Y-y,L=max(1,sqrt(dx*dx+dy*dy));
      const cross=(i%2?.82:.4)/L;
      c.save();c.transform(dx/8,dy/8,-dy*cross,dx*cross,.5*(X+x),.5*(Y+y));
      c.drawImage(mooringLink.image,-7,-5,14,11);
      c.restore();x=X;y=Y;
    }
  }
  function volleyTell(c,e,front,lean,charge,kick,ready,aim,turning){
    if(ready<.005||e.action==='recover')return;
    const gold=(e.role||e.kind)==='collector';
    const attack=e.action==='attack',p=e.progress;
    const open=attack?1-ease((p-.28)/.24):ease((p-.24)/.53);
    const pose=attack?1-ease((p-.38)/.35):ease((p-.03)/.34);
    if(pose<.005)return;
    c.save();c.translate(front.x,front.y);
    // Show the edge of the fan as the captain pivots. The engraved
    // spokes cannot jump across the palm at the central turn frame.
    if(gold&&turning){
      c.rotate(-lean);c.scale(1-.88*turning,1);c.rotate(aim);
    }else c.rotate(aim-lean);
    c.scale(pose,pose);
    if(gold){
      const count=e.lanes??(e.phase>=2?2:1);
      c.rotate((1-open)*-.97);
      // Fan wide first, then settle on the exact .17 radian spread.
      const spread=.018+open*((e.spread??.17)-.018+(attack?0:.124*(1-ease((p-.73)/.27))));
      for(let i=-count;i<=count;i++){
        c.save();c.rotate(i*spread);
        if(e.kind==='cranequeen'){
          c.scale(-.6,.5);wear(c,royalPlume,0,0,-.11);
        }else c.drawImage(fanLeaf.image,fanLeaf.x,fanLeaf.y,fanLeaf.w,fanLeaf.h);
        if(charge>.25){c.fillStyle='#fff7c4';c.fillRect(31,-1.2,3,2.4)}
        c.restore();
      }
      // The hubs use the Collector's own gilt pocket watch.
      c.drawImage(tools,907,165,76,80,-6,-6,12,12);
      gleam(c,30,0,8+charge*13,'#ff9223');
    }else if(e.kind==='janissary'){
      wear(c,siegeTube,-kick*9,0,0);gleam(c,43-kick*9,0,7+32*charge,'#ff9e44');
    }else if(e.kind==='emperor'){
      c.save();c.translate(12,0);c.rotate(p*.7);c.scale(.5,.5);wear(c,sunMane,0,0,0);c.restore();
      const n=e.lanes??2;
      for(let i=-n;i<=n;i++){
        c.save();c.rotate(i*open*(e.spread??.17));c.scale(-.5,.39);
        wear(c,goldenSpine,-28+kick*18,0,0);c.restore();
      }
      gleam(c,35,0,11+14*charge,'#ffcc39');
    }else{
      // The captain's forearm iris opens under pressure. Each bronze
      // shutter rides the same spring during the brief after-kick.
      const r=3.9*open;
      c.translate(4,0);
      c.scale(.79,1);
      for(let j=0;j<6;j++){
        c.save();c.rotate(j*PI/3+.34*open);
        wear(c,shutter,r,0,.54-.35*open-.43*kick);
        c.restore();
      }
      c.drawImage(turbine.image,turbine.x,turbine.y,turbine.w,turbine.h);
      gleam(c,0,0,9+charge*9,'#ff6d13');
    }
    glint(c,0,0,charge*.67,gold?'#ffc64e':'#ff7b29');
    c.restore();
  }

  // The rail automaton wears a retired conductor's uniform. Composite its
  // metal head once, in atlas pixels, so the visor also pivots with the neck.
  const conductor=document.createElement('canvas');
  function prepareHunter(){
    const [x,y,w,h]=crew.hunter.chest;
    conductor.width=w;conductor.height=h;
    const c=conductor.getContext('2d',window.RainPaintOptions);
    c.drawImage(bodies,x,y,w,h,0,0,w,h);
    const panel=(d,fill,stroke,lw=2)=>{
      const p=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(p)}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke(p)}
    };
    // Keep the brass monocle, hairline filaments and cyan striping from
    // the painted atlas. Only replace the human jaw with a segmented respirator.
    const shell=c.createLinearGradient(151,93,210,169);
    shell.addColorStop(0,'#55371d');shell.addColorStop(.34,'#102632');
    shell.addColorStop(.55,'#3c6270');shell.addColorStop(.77,'#092339');shell.addColorStop(1,'#111a23');
    panel('M164 118 L185 100 L220 99 L227 116 L224 144 L210 157 L184 149 L171 135Z',shell,'#100f19',4);
    panel('M174 123 L192 110 L222 110 L223 131 L201 144 L183 137Z','#092033','#cca063',3);
    for(let j=0;j<4;j++)line(c,189+j*8,119,194+j*8,135-j*2,'#46d1cd',3);
    panel('M165 116 L174 126 L187 112 L175 113Z','#1bc7c5');
  }
  // Atlas rectangle followed by proximal and distal pin coordinates, in source pixels.
  const leather = [
    [95,10,265,426,233,52,230,385], [553,9,184,327,654,71,644,323],
    [953,12,282,422,1098,100,1086,385], [1428,10,237,293,1523,58,1559,284],
    [1428,265,237,170,1559,284,1576,361]
  ];
  const bronze = [
    [74,448,299,431,221,503,230,834], [509,445,227,323,645,506,619,748],
    [928,451,335,428,1090,562,1075,829], [1400,441,297,298,1516,515,1572,717],
    [1400,697,297,185,1572,717,1595,808]
  ];
  // [crop, grip X, grip Y, length]. Each relic rotates independently about the hand.
  const relics = [
    [[149,1,181,879],242,680,83], [[450,32,285,847],564,635,64],
    [[774,0,339,885],945,205,84], [[1118,0,655,885],1449,240,112]
  ];
  function segment(c,map,a,b,thickness,roll) {
    const [x,y,w,h,ax,ay,bx,by] = map;
    const dx=b.x-a.x,dy=b.y-a.y,sx=bx-ax,sy=by-ay;
    // Dot and cross products align both pins in a single transform. The
    // transverse scale remains independent, so a bent arm keeps its girth.
    const inv=1/(sx*sx+sy*sy),aspect=thickness/max(.01,sqrt(dx*dx+dy*dy));
    c.save();
    c.transform((dx*sx+dy*sy*aspect)*inv,(dy*sx-dx*sy*aspect)*inv,
      (dx*sy-dy*sx*aspect)*inv,(dy*sy+dx*sx*aspect)*inv,a.x,a.y);
    if(skin)c.drawImage(skin,x*skinK,y*skinK,w*skinK,h*skinK,x-ax,y-ay,w,h);
    else c.drawImage(limbs,x,y,w,h,x-ax,y-ay,w,h);
    if(roll!==undefined){
      if(map===bronze[2])spin(c,port,983-ax,644-ay,31.5,-roll*.38);
      else spin(c,hub,1517-ax,687-ay,30,roll);
    }
    c.restore();
  }
  function joint(a,b,upper,lower,bend) {
    const dx=b.x-a.x, dy=b.y-a.y, d=max(0.01,hypot(dx,dy));
    // A hard reach limit snaps the knee straight on heel strike. Let
    // projected bone lengths share a little stretch near full extension
    // without pulling either ankle away from its actual contact point.
    const limit=upper+lower,soft=limit*.0625,left=limit-d;
    const reach=left>=soft?d:limit-soft*Math.exp(left/soft-1);
    const along=.5+(upper*upper-lower*lower)/(2*max(196,reach*reach));
    const offset=reach*along;
    const flex=bend*sqrt(max(0,upper*upper-offset*offset))*ease(d/14)/d;
    return {x:a.x+dx*along+dy*flex,y:a.y+dy*along-dx*flex};
  }
  // Sampled from the painted soles, including their rounded toe boxes.
  // Rolling the ankle must keep the heel or toe touching the same place.
  // Airborne shoes release this pin progressively, independent of stance.
  function ankle(sole,rig){
    const r=sole.pitch,flat=rig.heavy?12:10;
    const press=1-ease((-sole.y-flat)/17);
    if(!press||!r)return sole;
    const c=cos(r),s=sin(r);
    const ox=r>0?(rig.heavy?19.6:16.4):(rig.heavy?-9.5:-5.6);
    const oy=r>0?(rig.heavy?11.2:9.0):(rig.heavy?11.76:9.33);
    const rise=ox*s-oy*(1-c)+(oy-flat)*ease(abs(r)/.16);
    return {x:sole.x+press*(ox*(1-c)+oy*s),y:sole.y-press*rise,pitch:r};
  }
  function leg(c,rig,atlas,hip,sole,far,turning,phase) {
    const swivel=ease((turning-.32)/.63);
    const foot=ankle(sole,rig);
    const knee=joint(hip,foot,33,30,mix(1,far?.28:-.28,swivel));
    knee.y=min(knee.y,rig.heavy?-10.5:-8);
    const bulk=(rig===crew.viper ? .87 : rig.heavy ? 1.1 : 1.04)*limbGirth;
    c.save();
    if(far)c.globalAlpha*=.86+.14*swivel;
    segment(c,atlas[0],hip,knee,31*bulk);
    segment(c,atlas[1],knee,foot,27*bulk);
    if(!far&&window.Nocturne?.active)weather(c,knee,foot);
    // A planted foot stays flat as the ankle rolls through the stride.
    c.translate(foot.x,foot.y);
    c.rotate(foot.pitch);
    // The back foot swivels first and the planted toe leaves last.
    const forward=far?phase>.326&&phase<.697:phase>.231&&phase<.769;
    if(swivel>.03){
      // A receding boot lifts its heel; the foreground sole stays
      // planted and the knee opens outward around the bearing leg.
      c.translate((far?1:-1)*swivel*1.6,far?-1.6*swivel:0);
      c.rotate((far?.067:-.055)*sin(phase*turn));
    }
    if(forward){
      c.scale(1,rig.heavy?.92:.77);
      wear(c,rig.boot,0,0,far?.072:-.072);
    }
    else if(skin){
      if(rig.heavy)c.drawImage(skin,502*skinK,714*skinK,330*skinK,164*skinK,-12,-4,34,16.9);
      else c.drawImage(skin,558*skinK,295*skinK,267*skinK,144*skinK,-8,-3,26*bulk,13.9);
    }
    else if (rig.heavy) c.drawImage(limbs,502,714,330,164,-12,-4,34,16.9);
    else c.drawImage(limbs,558,295,267,144,-8,-3,26*bulk,13.9);
    c.restore();
  }
  function arm(c,rig,atlas,socket,hand,far,roll,turning,flex) {
    // The grip is authoritative. Solve the arm backwards so bending a
    // wrist cannot move a contact, even during a two-handed dock attack.
    // Fold the leading socket in front of the sternum through a pivot.
    // This is the pose where the character exchanges left and right.
    const tucked=(far?1:-1)*rig.shoulder*.92;
    let ax=mix(socket.x,tucked,turning),ay=socket.y;
    let dx=hand.x-ax,dy=hand.y-ay,length=sqrt(dx*dx+dy*dy);
    if(length>46){
      // Let the shoulder protract on long reaches rather than stretching
      // the glove and sleeve. Never alter the solved hand position.
      const reach=min(10,(length-46)*.38)/length;
      ax+=dx*reach;ay+=dy*reach;
      dx*=1-reach;dy*=1-reach;length*=1-reach;
    }
    const shoulder={x:ax,y:ay};
    const folded=1-ease(far?(length+2)/56:(length+14)/65);
    const bend=1-length*length*.0004;
    // Cushion extension over the last few degrees. The projected elbow
    // passes behind the chest at mid-turn instead of flipping at lockout.
    const reach=26*sqrt((sqrt(bend*bend+.012)+bend)*.5)*(1-.39*turning);
    // Bias a tightly bent elbow towards the ribs. An unrestricted two-pin
    // solver snaps 180 degrees when a hand passes its own shoulder.
    const k=(1-folded)/max(12,length);
    const straight=ease((turning-.16)/.8);
    const ex=mix(-dy*k-folded,far?1:-1,straight);
    const ey=mix(dx*k+(far?.5:.8)*folded,.56,straight);
    const radius=reach/sqrt(ex*ex+ey*ey+(far?.011:.106));
    const elbow={x:ax+dx*.52+ex*radius,y:ay+dy*.52+ey*radius};
    const x=hand.x-elbow.x,y=hand.y-elbow.y;
    const portion=rig.heavy?.31:.256;
    const glove=min(.426,max(.16,portion*24/max(.01,sqrt(x*x+y*y))));
    const u=1-glove+glove*cos(flex),v=glove*sin(flex);
    const scale=(1-glove)/(u*u+v*v);
    const wrist={x:elbow.x+(x*u+y*v)*scale,y:elbow.y+(y*u-x*v)*scale};
    const width=(rig===crew.viper ? .78 : rig.heavy ? 1.06 : 1)*
      (1+(far?-.13:.055)*sin(PI*turning))*limbGirth;
    c.save();
    if(far)c.globalAlpha*=.87+.13*turning;
    segment(c,atlas[2],shoulder,elbow,26*width,roll);
    segment(c,atlas[3],elbow,wrist,24*width*(1-portion),roll);
    if(!far&&window.Nocturne?.active)weather(c,elbow,wrist);
    segment(c,atlas[4],wrist,hand,24*width*portion);
    c.restore();
  }
  function line(c,x,y,xx,yy,stroke,width) {
    c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);
    c.lineWidth=width;c.strokeStyle=stroke;c.stroke();
  }
  const lights=new Map();
  function gleam(c,x,y,r,color) {
    if(r<.1)return;
    let image=lights.get(color);
    if(!image){
      image=document.createElement('canvas');image.width=image.height=96;
      const g=image.getContext('2d',window.RainPaintOptions);
      const light=g.createRadialGradient(48,48,0,48,48,48);
      light.addColorStop(0,'#fffbd8');
      light.addColorStop(.17,color+'fb');
      light.addColorStop(.4,color+'75');
      light.addColorStop(1,color+'00');
      g.fillStyle=light;g.fillRect(0,0,96,96);
      lights.set(color,image);
    }
    c.drawImage(image,x-r,y-r,r*2,r*2);
  }
  const flare=new Path2D('M-19 .6 L-4 -1 Q-1 -1 -1 -10 L1 -2 L13 -.7 L3 1 L2 3 L.9 6 L-2 1Z');
  function glint(c,x,y,charge,color) {
    if(charge<=0)return;
    const r=9+charge*17;
    c.save();c.globalAlpha*=charge;
    gleam(c,x,y,r,color);
    c.translate(x,y);c.rotate(-.31);c.scale(.3+charge,.4+.8*charge);
    c.fillStyle='#fffaea';c.fill(flare);
    c.restore();
  }
  // The muzzle follows the locked firing direction, including elevated targets.
  const shell=new Path2D('M-15 -5 L-3 -8 H19 L25 -5 H33 L36 -2 V4 L18 7 H-7 L-15 2Z');
  const railBody=patch(59,23,-18,-12,c=>{
    const casing=c.createLinearGradient(0,-8,0,8);
    casing.addColorStop(0,'#efdc9e');casing.addColorStop(.21,'#496e79');
    casing.addColorStop(.57,'#123144');casing.addColorStop(1,'#060d16');
    c.fillStyle=casing;c.fill(shell);c.strokeStyle='#090f1b';c.lineWidth=1.4;c.stroke(shell);
    line(c,-5,-7,18,-7,'#e2c178',1.4);
    line(c,3,-2,34,-2,'#49effd',1.7);
    for(let i=0;i<3;i++)line(c,16+i*3,0,14+i*3,5,'#a88e5a',1.3);
    line(c,31,-5,31,5,'#ffe59b',1.4);
    line(c,-4,-9,8,-9,'#162e40',4);
    gleam(c,34,-2,5,'#72fbff');
  });
  function projector(c,hand,aim,charge,kick) {
    c.save();c.translate(hand.x,hand.y);c.rotate(aim);c.translate(-kick*6,0);
    c.drawImage(railBody.image,railBody.x,railBody.y,railBody.w,railBody.h);
    glint(c,36,-2,charge,'#56eeff');
    c.restore();
  }
  function prop(c,id,hand,angle,charge,time) {
    const [[x,y,w,h],gripX,gripY,size]=relics[id];
    const up=id===0||id===1;
    c.save();c.translate(hand.x,hand.y);c.rotate(up?angle:angle-PI);
    const scale=size/h;
    c.drawImage(tools,x,y,w,h,(x-gripX)*scale,(y-gripY)*scale,w*scale,size);
    if(id===3){
      // All three flukes share a drive shaft. Counter-rotation is
      // in world time so the anchor still ticks between attacks.
      const speed=time*3+charge*1.82;
      spin(c,pump,0,520*scale,44*scale,speed);
      spin(c,pump,-174*scale,500*scale,21*scale,-speed);
      spin(c,pump,175*scale,500*scale,21*scale,-speed);
    }
    if(id===0)spin(c,coil,0,-208*scale,2.19,-time*4-charge*2);
    glint(c,0,(up?y-gripY+63:y+h-gripY-45)*scale,charge,id===1?'#f355ff':'#ffad3b');
    c.restore();
  }
  // Support points of the anchor's lower flukes around the grip. Raise the
  // wrist just enough to carry the metal above the deck through its swing.
  const anchorHull=[[0,81],[16,75],[29,65],[37,53],[39,46],[27,29]];
  const pressHull=[[-34,-75],[-21,-84],[19,-84],[30,-77],[30,-48],[18,-40],[-16,-40],[-31,-44],[-34,-48]];
  function carry(rig,hand,angle,hip,lean,kind,clearance) {
    const up=-cos(angle+lean), side=abs(sin(angle+lean));
    let low=63*up+2*side;
    if(longarm[kind])low=max(longarm[kind]*up+7*side,-22*up+4*side)+1;else
    if(kind==='drowned')low=max(80*up,62*up+16*side,-35*up)+1;
    else if(kind==='kilij'||kind==='eclipse'||kind==='crane'){
      // A backswept tip projects behind its hilt. Use the signed sine,
      // not a symmetrical anchor footprint, and keep the pommel clear.
      const s=sin(angle+lean);
      low=kind==='eclipse'?max(94*up-23*s,62*up-12*s,38*up+6*s):
        kind==='kilij'?max(82*up-27*s,67*up-17*s,51*up-2*s):
        max(80*up-14*s,63*up-2*s,29*up+3*s);
      low=max(low,16*up+17*side,-21*up)+1;
    }
    else if(kind==='silk')low=max(75*up,63*up+21*side,-17*up)+1;
    else if(rig===crew.viper)low=45*up+12.3*sin(angle+lean)+1;
    else if(kind==='heavy'){
      low=0;
      const dir=sin(angle+lean);
      for(const [x,y] of pressHull)low=max(low,x*dir-y*up);
    }else if(kind==='ronin')low=max(79*up+14*side,62*up+7*side);
    else if(rig.heavy){
      low=0;
      for(const [x,y] of anchorHull)low=max(low,x*side+y*up);
    }
    const deck=-(hip.y+hand.x*sin(lean)+hand.y*cos(lean));
    // Project world-up into the tilted torso. This stays well-conditioned
    // even when the Ferryman falls fully onto one side.
    const rise=max(0,low-deck+clearance);
    hand.x-=sin(lean)*rise;hand.y-=cos(lean)*rise;
  }
  const longarm={warden:72,palace:79,immortal:77};
  const edgeByTrade={
    warden:[0,-70,'#6bf5ff'],palace:[4,-78,'#ffdf9a'],immortal:[0,-76,'#ffd65c'],duelist:[-13,-79,'#9fd0ff'],
    drowned:[0,-85.12,'#5ff5e4'],silk:[0,-74,'#ff7d9a'],viper:[12.2,-44.9,'#ff57da'],shade:[12.2,-44.9,'#b78dff'],
    railhunter:[12.2,-45,'#ffa02e'],brute:[-8,-84,'#ff5a1c'],sentinel:[0,-86,'#6dffe0'],
    janissary:[-27,-82,'#ffa344'],cranequeen:[-14,-80,'#ff638a'],emperor:[-23,-94,'#ffc340'],
    quicksilver:[-14,-80,'#ff5645'],
    ronin:[-13,-79,'#90eeff'],heavy:[0,-84,'#ff8d42'],
    ferryman:[0,-81,'#ff993e'],collector:[0,-63,'#fdd674'],reaper:[0,-69,'#ff476c']
  };
  const baton=[0,-64,'#ffb15e'];
  // Every weapon cuts its own mark: a razor line, a fat smear of slag, a
  // sheet of water, a ribbon. Depth is a share of the weapon's length.
  const streaks={
    edge:[[.34,'3a'],[.17,'70'],[.05,'#fffbe6e0']],
    ronin:[[.22,'40'],[.08,'a0'],[.026,'#ffffffff']],duelist:[[.17,'46'],[.06,'b0'],[.022,'#ffffffff']],
    shade:[[.44,'38'],[.19,'7d'],[.056,'#f1e4ffeb']],viper:[[.43,'46'],[.21,'84'],[.07,'#ffe3f0ef']],
    railhunter:[[.43,'40'],[.26,'91'],[.1,'#fff4bde0']],
    heavy:[[.62,'#1c18206e'],[.46,'55'],[.24,'95'],[.08,'#ffe6b0e0']],brute:[[.70,'#24100c80'],[.52,'70'],[.30,'b8'],[.10,'#fff0a0f0']],
    sentinel:[[.60,'#2a303a78'],[.40,'48'],[.14,'88'],[.05,'#eafff8e0']],warden:[[.40,'44'],[.20,'78'],[.07,'#f0ffffe0']],
    palace:[[.36,'40'],[.13,'98'],[.04,'#fffdf0f8']],immortal:[[.50,'48'],[.30,'80'],[.10,'#fffbd0f0']],
    drowned:[[.46,'40'],[.26,'62'],[.09,'#e6ffffcc']],silk:[[.52,'38'],[.36,'#ffd1a058'],[.12,'98'],[.04,'#fff6ecf0']]
  };
  // What the edge throws off along the way.
  function wakeOf(c,e,points,n,time,life,ox,oy,ink){
    const k=e.kind,hot=k==='heavy'||k==='brute',wet=k==='drowned';
    for(let i=1;i<n;i+=2){
      const q=points[i],u=clamp((time-q.t)/(life*1.15)),r=abs(sin(q.t*913+i)),s=sin(q.t*517);
      const x=q.x-q.dx*(.05+.3*r),y=min(oy-1,q.y-q.dy*(.05+.3*r)+(wet?26*u:-10*u));
      if(k==='guard'||k==='engineer'){if(r>.45)arc(c,q.x,min(oy,q.y),q.x-q.dx*.3+14*s,min(oy,q.y-q.dy*.3+12*s),i,time,ink,1.1*(1-u))}
      else if(hot||k==='immortal'){gleam(c,x,y,(hot?11:8)*(1-u),hot?'#ff6a1c':'#ffd65c');if(k==='brute')puff(c,x-6*s,y-8*u,15*(.5+u),.35*(1-u),'#2c2630')}
      else if(wet){c.beginPath();c.arc(x+8*s,y,1+2.6*(1-u)*r,0,turn);c.fillStyle='#d6fffb';c.fill()}
      else if(k==='silk'||k==='shade'||k==='viper'){c.save();c.translate(x+6*s,y);c.rotate(i+time*7);c.globalAlpha*=1-u;c.fillStyle=ink;c.fillRect(-4,-1.2,8,2.4);c.restore()}
      else if(r>.55)line(c,x,y,x+q.dy*.09,y-q.dx*.09,'#fff6d8',1.5*(1-u));
    }
  }
  // Keep a short, time-limited trace in stage coordinates. A circular
  // swipe around today's wrist lost the tip when the shoulder travelled.
  // Three in-between samples per frame turn the edge's corners into an arc.
  const curve=[];
  function rounded(p){
    const n=p.length;let m=0;
    for(let i=0;i<n;i++)for(let k=0;k<(i<n-1?4:1);k++){
      const q=curve[m]||(curve[m]={}),u=k/4,a=p[max(0,i-1)],b=p[i],c=p[min(n-1,i+1)],d=p[min(n-1,i+2)];
      const f=(a,b,c,d)=>b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)));
      q.x=f(a.x,b.x,c.x,d.x);q.y=f(a.y,b.y,c.y,d.y);q.dx=f(a.dx,b.dx,c.dx,d.dx);q.dy=f(a.dy,b.dy,c.dy,d.dy);q.t=mix(b.t,c.t,u);++m;
    }
    rounded.count=m;return curve;
  }
  function traceEdge(c,e,pose,hip,lean,hand,angle,viewFace,time,spanX,spanY){
    const [tx,ty,ink]=edgeByTrade[e.kind==='emperor'&&e.phase===3?'quicksilver':e.kind]||edgeByTrade[e.role]||baton;
    const scale=150/e.stats.height,ox=(e.x||0)*viewFace*scale,oy=(e.y||0)*scale;
    const ca=cos(lean),sa=sin(lean),a=angle+lean;
    const dx=spanX??(tx*cos(a)-ty*sin(a)),dy=spanY??(tx*sin(a)+ty*cos(a));
    const x=hip.x+hand.x*ca-hand.y*sa+dx,y=hip.y+hand.x*sa+hand.y*ca+dy;
    const points=pose.edgetrace||(pose.edgetrace=[]);
    const last=points[points.length-1];
    const mine=!e.boss&&glow[e.kind],life=mine?(e.move==='slam'?.15:.125):e.move==='slam'?.097:(e.role||e.kind)==='ronin'?.072:.082;
    if(last&&(last.face!==viewFace||time<last.t||time-last.t>.065||e.attackNumber!==last.swing))
      points.length=0;
    if(!points.length||time-last.t>.003){
      let point=points.length>1&&time-points[1].t>life?points.shift():{};
      point.x=x+ox;point.y=y+oy;point.dx=dx;point.dy=dy;point.t=time;
      point.swing=e.attackNumber;point.face=viewFace;
      points.push(point);
      while(points.length>2&&time-points[1].t>life)points.shift();
    }
    if(e.action!=='attack')return true;
    const n=points.length;
    if(n<2)return false;
    // Release puts the weapon in reach. A runner may travel a further
    // 200 px before actually connecting. Keep a narrowing wake on the
    // moving point until the catch, and lose it when the body brakes.
    const rush=mine&&e.move==='lunge'&&!e.air&&!e.evaded;
    const alpha=rush?ease(e.progress/.055)*(1-.34*ease((e.progress-.23)/.25))*(1-ease((e.progress-.69)/.21)):
      ease(e.progress/(mine?.05:.095))*(1-ease((e.progress-(mine?.34:.23))/(mine?.3:.25)));
    if(!alpha)return true;
    const pathLength=hypot(points[0].x-ox-x,points[0].y-oy-y);
    const weight=alpha*ease((pathLength-7)/(rush?51:59));
    if(weight<.025)return true;
    c.save();c.rotate(-lean);c.translate(-hip.x-ox,-hip.y-oy);
    c.globalAlpha*=weight;
    const path=mine?rounded(points):points,m=mine?rounded.count:n;
    const trace=(depth,backwards)=>{
      for(let i=0;i<m;i++){
        const q=path[backwards?m-1-i:i],u=clamp((time-q.t)/life);
        const inset=depth*(1-u)*(.19+3.9*u);
        const px=q.x-q.dx*inset,py=min(oy,q.y-q.dy*inset);
        if(!i&&!backwards)c.moveTo(px,py);
        else c.lineTo(px,py);
      }
    };
    const hue=mine&&e.peril?'#ff3038':ink;
    for(const [depth,color] of mine?(streaks[e.kind]||streaks.edge).map(([d,a])=>[d,a[0]==='#'?a:hue+a]):[[.216,ink+'45'],[.097,ink+'70'],[.031,'#fff4c8be']]){
      c.beginPath();trace(0,false);trace(depth,true);c.closePath();c.fillStyle=color;c.fill();
    }
    if(mine)wakeOf(c,e,points,n,time,life,ox,oy,hue);
    c.beginPath();trace(.28,false);c.lineWidth=.74;c.strokeStyle=ink+'9e';c.stroke();
    glint(c,x+ox,min(-1,y)+oy,weight*.51,ink);
    c.restore();
    return true;
  }
  const f0=e=>falls.get(e);
  // Glint where the edge will come from; a blow that cannot be parried
  // burns red instead of the trade's own light.
  function tipGlint(c,e,hand,angle,charge){
    if(charge<.03)return;
    const [x,y]=edgeByTrade[e.kind]||edgeByTrade[e.role]||baton,a=cos(angle),b=sin(angle),ink=e.peril?'#ff2430':glow[e.kind]||'#ffd27a';
    gleam(c,hand.x+(x*a-y*b)*.6,hand.y+(x*b+y*a)*.6,15*charge,ink);
    glint(c,hand.x+x*a-y*b,hand.y+x*b+y*a,charge,ink);
  }
  function offhand(c,e,hand,angle,charge,dying){
    if(e.boss){if(crew[tradeRig[e.role||e.kind]||e.role||e.kind]===crew.viper)prop(c,1,hand,angle,charge);return}
    if(e.kind==='viper'||e.kind==='shade')prop(c,1,hand,angle,charge);
    else if(e.kind==='railhunter')wear(c,hardware.railhunter,hand.x,hand.y,angle);
    else if(e.kind==='silk'){c.save();c.translate(hand.x,hand.y);c.rotate(angle);c.scale(.82,.72);wear(c,wingBlade,0,0,0);c.restore()}
    else if(e.role==='viper'&&e.kind!=='drowned')prop(c,1,hand,angle,charge);
  }
  // Boots, wrenches and mines are not gunfire: the muzzle stays dark.
  const handwork={kick:1,mine:1,turret:1,mend:1};
  function rifle(c,e,hand,aim,charge,kick){
    if(handwork[e.tech])charge=kick=0;
    const short=e.kind==='engineer',p=short?hardware.tesla:hardware.rifle;
    c.save();c.translate(hand.x,hand.y);c.rotate(aim);c.translate(-kick*(short?5:8),-1);
    wear(c,p,0,0,0);
    const ink=e.peril?'#ff2430':glow[e.kind],tip=short?36:55;
    if(charge>.02){
      gleam(c,tip,-1,(short?17:13)*charge,ink);glint(c,tip,-1,charge,ink);
      if(!short)line(c,17,-12,17+26*charge,-12,ink,1.2*charge);
      else for(let i=0;i<3;i++)c.globalAlpha*=.96,line(c,16+i*6,-9,17+i*6,7,'#d6fff0',2*charge);
    }
    if(kick>.12){
      gleam(c,tip+6,-1,44*kick,ink);
      for(let i=-1;i<=1;i++)line(c,tip,-1,tip+(44-13*abs(i))*kick,-1+i*17*kick,i?ink:'#fbffff',i?3:4.4);
    }
    c.restore();
  }
  // Eyes and lamps under each helm, where the art puts them.
  const eyes={guard:[9,-13],warden:[13,-14],ronin:[8,-13],reaper:[13,-12],viper:[9,-12],hunter:[8,-14],engineer:[16,-4],heavy:[17,-8],
    drowned:[12,-13],palace:[8,-10],silk:[7,-9],bronze:[9,-7],sentinel:[8,-10],railhunter:[14,-14],brute:[16,-16],duelist:[11,-12],mantis:[8,-18],immortal:[7,-10]};
  // A helmet lamp's beam, baked soft at the rim and gone before it lands.
  const lampBeam=patch(130,90,0,-40,c=>{
    for(let i=0;i<7;i++){
      const w=6+i*5.4,g=c.createLinearGradient(0,0,124,0);
      g.addColorStop(0,'#fff3c238');g.addColorStop(.45,'#ffeeb014');g.addColorStop(1,'#ffeeb000');
      c.fillStyle=g;c.beginPath();c.moveTo(0,-1.5);c.lineTo(126,4-w);c.lineTo(126,4+w);c.lineTo(0,1.5);c.closePath();c.fill();
    }
  });
  function visor(c,e,time,charge,fall){
    const b=busts[e.kind],at=b?[(b.eye[0]-b.neck[0])*b.s,(b.eye[1]-b.neck[1])*b.s]:eyes[e.kind];
    if(!at)return;
    const rage=e.rageUntil>time||e.peril&&(e.action==='windup'||e.action==='attack'),ink=rage?'#ff2430':glow[e.kind];
    const lit=(1-fall)*(1-.85*eyeDim)*(e.action==='dead'?.5+.5*sin(time*53)*sin(time*31):1);
    if(lit<.03||e.doze)return;
    const blink=(time*.37+(e.seed||0)*.7)%1<.028&&!charge?.25:1;
    gleam(c,at[0],at[1],(6+charge*12+(rage?5:0))*lit*blink,ink);
    if(charge>.3||rage)line(c,at[0]-3-9*charge,at[1]+.6,at[0]+7+16*charge,at[1]-.4,rage?'#ffd0c8':'#ffffff',1.5*max(charge,.4)*lit);
    if(e.kind==='engineer'){const x=b?9:21,y=b?-15:-21;gleam(c,x,y,9*lit,'#fff2b0');c.save();c.globalAlpha*=.5*lit;wear(c,lampBeam,x+1,y+1,0);c.restore()}
    if(e.kind==='guard'){const s=sin(time*7+(e.seed||0));gleam(c,b?(b.siren[0]-b.neck[0])*b.s:-6,b?(b.siren[1]-b.neck[1])*b.s:-27,(s>0?9:4)*lit,s>0?'#ff3b2a':'#3a86ff')}
    if(!b&&(e.kind==='heavy'||e.kind==='brute'))gleam(c,at[0],at[1]+(e.kind==='brute'?14:4),(9+6*sin(time*5)+16*charge)*lit,'#ff5a18');
  }
  function sweep(c,rig,hand,angle,p,rising,kind) {
    const span=ease(p/.15), fade=1-ease((p-.22)/.29);
    if(!span||!fade)return;
    const [x,y,ink]=edgeByTrade[kind]||baton;
    const radius=hypot(x,y);
    const end=angle+atan2(y,x), start=end+(rising?1:-1)*1.62*span;
    c.save();c.translate(hand.x,hand.y);
    c.globalAlpha*=fade*span;
    const edge=c.createRadialGradient(0,0,radius-16,0,0,radius+1);
    edge.addColorStop(0,ink+'00');edge.addColorStop(.77,ink+'68');
    edge.addColorStop(.94,'#ffe7a693');edge.addColorStop(1,'#fff9d16a');
    c.beginPath();c.arc(0,0,radius,start,end,rising);
    for(let i=0;i<=8;i++){
      const t=i/8,a=mix(end,start,t),r=radius-16*(1-t*t);
      c.lineTo(cos(a)*r,sin(a)*r);
    }
    c.closePath();
    c.fillStyle=edge;c.fill();
    c.beginPath();c.arc(0,0,radius+2.1,mix(start,end,.4),mix(start,end,.93),rising);
    c.lineWidth=1;c.strokeStyle='#ffe29d8a';c.stroke();
    glint(c,cos(end)*radius,sin(end)*radius,fade*.59,ink);
    c.restore();
  }
  const silk=(()=>{
    const grad=document.createElement('canvas').getContext('2d',window.RainPaintOptions).createLinearGradient(-72,0,-3,0);
    grad.addColorStop(0,'#c82562');grad.addColorStop(.16,'#712044');
    grad.addColorStop(.31,'#af2751');grad.addColorStop(.46,'#481334');
    grad.addColorStop(.7,'#b82452');grad.addColorStop(.83,'#ca2657');grad.addColorStop(1,'#590b3c');
    return grad;
  })();
  function scarf(c,x,y,t,lean,fold) {
    c.save();c.translate(x,y);
    if(fold)c.rotate(-1.76*fold);
    const wave=sin(t*7)*(1-fold),flutter=sin(t*10+.4)*(1-fold);
    const tail=-53-13*lean, rise=3+wave*7-lean*12;
    c.fillStyle='#7a165a';c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-20,17,-40,-7,tail-5,rise+15);
    c.quadraticCurveTo(-38,5+wave*5,-21,13);c.lineTo(0,9);c.fill();
    c.fillStyle=silk;c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-23,5,-21,-12+flutter*6,tail,rise);
    c.lineTo(tail+7,rise+1);c.lineTo(tail+2,rise+7);
    c.bezierCurveTo(-26,-6+flutter*7,-18,17,0,6);c.fill();
    c.strokeStyle='#ff74bc';c.lineWidth=.8;c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-23,5,-21,-12+flutter*6,tail,rise);c.stroke();
    c.beginPath();c.moveTo(0,4);c.bezierCurveTo(-22,8,-24,-9+flutter*6,tail+9,rise+2);
    c.lineWidth=.65;c.strokeStyle='#cd8359';c.stroke();c.restore();
  }
  // A brief face-on key pose between the two profile views. Cloth, cast
  // metal and embossing come from the same uniform; the helmets, masks
  // and centre closures are drawn for the new viewpoint at load time.
  function bootFront(heavy){
    return patch(28,19,-14,-5,(c,p,g)=>{
      const trim=g(-11,10,['#5f3627','#ffd788','#754431','#e9a553','#553128']);
      const boot='M-8 -4 Q-11 0 -10 7 L-11 9 L-10 12 L9 12 L11 10 L10 5 L8 -4Z';
      p(boot,'#111523','#080b14',1.3);
      c.save();c.clip(new Path2D(boot));
      if(heavy)c.drawImage(limbs,625,729,153,133,-10,-4,20,17);
      else c.drawImage(limbs,583,275,116,144,-10,-4,20,18);
      c.restore();
      const tip='M-10 8 Q-9 1 0 2 Q9 1 10 8 L8 10 H-8Z';
      p(tip,'#1d2532','#070b15');
      c.save();c.clip(new Path2D(tip));
      if(heavy)c.drawImage(limbs,666,769,139,82,-10,1,20,10);
      else c.drawImage(limbs,637,334,158,88,-10,1,20,10);
      c.restore();
      p('M-9 9 Q0 11 9 9 M-8 5 Q0 1 8 5',null,trim,.89);
      p('M-10 11 L9 11 M-3 11 L-3 12 M4 11 L4 12',null,'#090b14',1);
      p('M-4 3 L2 3',null,'#fff5c7',.51);
    });
  }
  function turnPlate(rig){
    const [bx,by,w,h]=rig.chest,s=h/88,W=w/s*.5;
    const guard=rig===crew.guard,viper=rig===crew.viper;
    const hunter=rig===crew.hunter,lord=rig===crew.collector,ship=rig.heavy;
    const tile=document.createElement('canvas');
    tile.width=w;tile.height=h;
    const c=tile.getContext('2d',window.RainPaintOptions);
    c.translate(w*.5,0);c.scale(s,s);
    c.lineCap='round';c.lineJoin='round';
    const paint=(d,fill,stroke,width=.65)=>{
      const path=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(path)}
      if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(path)}
    };
    const fade=(a,b,list)=>{
      const g=c.createLinearGradient(a,0,b,0);
      list.forEach((value,i)=>g.addColorStop(i/(list.length-1),value));
      return g;
    };
    const pair=fn=>{fn();c.save();c.scale(-1,1);fn();c.restore()};
    const plate=(x,y,a,b,u=x,v=y,m=a,n=b)=>{
      c.drawImage(bodies,bx+w*.5+x*s,by+y*s,a*s,b*s,u,v,m,n);
    };
    const black='#100d17',edge='#c08440',light='#ffe6a9',foil='#563727';
    const gold=fade(-10,10,['#60391e','#edac53','#6a3924','#edbc64','#482932']);
    const gun=fade(-14,14,['#040915','#3a4863','#101525','#4e5971','#141628']);
    const dark=fade(-11,11,['#091422','#473b43','#1a1820','#433a36','#0a1220']);
    // Recessed plates behind the sternum, paired lapels and hip guards.
    pair(()=>{
      c.save();c.scale(-1,1);
      plate(-W,22,W+.12,66);
      c.restore();
    });
    c.globalCompositeOperation='source-atop';
    paint('M-13 29 H13 L10 59 L4 71 H-4 L-10 58Z',gun,black);
    pair(()=>{
      c.save();
      const p=new Path2D('M0 33 L13 28 L14 47 L9 60 L0 63Z');
      c.clip();plate(7,31,13,33,-.2,29,16,35);c.restore();
      paint('M12 32 L14 45 L8 60 L2 62',null,black,1.7);
      paint('M12 32 L13 45 L7 60 L2 61',null,edge,.6);
    });
    if(ship){
      // The turbine faces the camera between its two pressure tanks.
      for(const [r,k] of [[20,black],[18.8,gold],[17.6,gun],[15.7,edge],[14.6,black]]){
        c.fillStyle=k;c.beginPath();c.arc(0,46.5,r,0,turn);c.fill();
      }
      c.save();c.beginPath();c.arc(0,46.5,13.9,0,turn);c.clip();
      c.drawImage(bodies,853,712,98,130,-14,32.5,28,28);
      c.restore();
    }else if(guard){
      for(let i=0;i<3;i++){
        c.save();c.translate(0,i*6-2);
        paint('M-8 41 L-6 39 H6 L8 41 L6 44 H-6Z',dark,black,1.2);
        paint('M-5 41 H5 L4 43 H-4Z','#fb540f','#af470d',.8);
        line(c,-4,41.6,4,41.6,'#fff48f',.74);
        c.restore();
      }
    }else{
      pair(()=>{
        const collar=lord?'#9b194a':hunter?'#1d6d73':'#9d1557';
        paint('M0 51 L9 34 L14 31 L9 50 L2 58 L0 57Z',collar,black,1);
        plate(3,42,5,12,3,40,4,12);
        paint('M0 52 L10 35 L13 35 M9 49 L1 57',null,gold,.94);
        for(let j=0;j<4;j++)line(c,8-j*1.5,39+j*3.1,10-j*1.5,39+j*3.1,light,.43);
      });
      paint('M0 48 L4 53 L0 58 L-4 53Z',foil,gold,1);
      paint('M0 50 L2 53 L0 56 L-2 53Z',rig.color,black,.43);
      if(viper)plate(-4,59,13,14,-7,60,14,14);
    }
    // Match the woven surface of each collar to the profile artwork.
    pair(()=>{
      c.save();
      const linework='M0 22 L8 19 L14 28 L8 37 L0 40Z';
      c.clip(new Path2D(linework));
      plate(-12,22,22,17,-1,22,18,17);
      c.restore();
      if(viper){
        paint('M0 34 L14 28 L9 35 L0 38Z','#461130','#1c1121');
        paint('M1 36 L12 30 M0 33 L8 30',null,'#f05591',.81);
        line(c,2,36.5,8,33.5,'#f4b184',.45);
      }else if(lord){
        paint('M0 35 L8 25 L14 24 L6 36 L0 40Z','#6c2040',gold,.76);
        paint('M1 37 L7 30 L6 34 M8 27 L10 26',null,light,.63);
      }else if(guard){
        paint('M0 30 L10 26 L11 30 L7 35 L0 35Z',gun,black,1.03);
        plate(-18,17,9,9,1,27,8,8);
        line(c,1,35,8,34,'#e7913a',.8);
      }else if(hunter){
        paint('M0 33 L8 23 L11 26 L4 37 L0 39Z','#194452',edge,.72);
        paint('M2 34 L8 26 M1 36 L6 34',null,'#71d1ce',.64);
      }
    });
    if(lord){
      paint('M-4 37 L0 32 L4 37 L0 43Z',gold,black,.91);
      paint('M-2 37 L0 34 L2 37 L0 40Z','#c7134a',light,.64);
    }
    if(!viper){
      paint('M-6 62 H6 V72 H-6 Z',black,gold);
      plate(W*(ship?.36:.35),62,10,10,-5,62,10,10);
    }
    c.globalCompositeOperation='source-over';
    // Preserve the stitched cap and hood texture in the crown of the hat.
    pair(()=>{
      c.save();c.scale(-1,1);plate(-W,0,W+.08,24);c.restore();
    });
    if(viper){
      pair(()=>{
        paint('M0 7 L5 9 L11 2 L10 13 L12 19 L8 21 L3 25 L0 24Z','#f5daba',black,1.15);
        paint('M1 15 L7 13 L10 10 L7 17 L3 18Z','#330c2e','#a12155');
        paint('M2 15 L8 14 L5 16Z','#ffa6e4');
        paint('M6 9 L10 4 L8 11 L2 12 M10 18 L4 22 L3 20',null,'#a6274f',1.09);
        paint('M1 23 L6 20 L3 24 L0 24Z','#bb7956');
        plate(-17,25,17,8,0,24,15,9);
      });
      paint('M0 7 L2 10 L0 14 L-2 10Z M-2 19 H2 L0 21Z','#bb1e54','#711129');
      paint('M-11 25 Q1 31 12 25 M-7 29 L2 32',null,'#f46198');
    }else if(lord){
      paint('M-10 11 H10 L9 22 L3 27 H-3 L-9 22Z',gold,black,1.5);
      pair(()=>{
        paint('M1 14 L9 13 L7 17 L2 17Z M3 18 L8 20 L4 25Z','#311824',foil);
        line(c,2,15.2,7,14.5,'#ff5371',.9);
        line(c,2,19,6,21,light,.53);
      });
      paint('M0 14 L2 20 L0 21 L-2 20Z M-3 23 H3 L0 26Z',foil);
      c.save();
      c.clip(new Path2D('M-10 2 Q0 -1 10 2 L9 10 H-9Z'));
      plate(-11,1,19,9,-10,1,21,10);c.restore();
      paint('M-9 2 L-8 9 M9 2 L8 9',null,edge,.58);
      paint('M-17 11 L0 8 L17 11 L9 13 H-9Z',dark,gold,.86);
      plate(-10,8,8,5,-5,6,10,5);
      line(c,-10,10,10,10,edge,.7);
    }else if(guard){
      paint('M-12 10 Q0 8 12 10 L10 19 L6 24 L0 26 L-6 24 L-10 19Z',gun,black,1);
      paint('M-10 11 H10 L8 16 L0 15 L-8 16Z','#f76513','#471618',1.35);
      for(let i=-4;i<=4;i++)line(c,i*1.94,12.1,i*1.95-.85,14.35,'#fff591',.82);
      paint('M-6 18 L0 16 L6 18 L5 23 L0 25 L-5 23Z',dark,black,.9);
      for(let i=-2;i<=2;i++)line(c,i*1.71,18.9,i*1.65,22.1,'#8a775e',.68);
      paint('M-14 10 L0 7 L14 10 L6 11 H-6Z',gun,black);
    }else{
      paint('M-12 11 L-9 21 L0 29 L9 21 L12 11Z',ship?'#b46747':dark,black,1);
      if(ship){
        c.save();c.clip(new Path2D('M-14 8 Q-10 0 8 1 L14 9Z'));
        plate(-8,1,20,11,-14,1,28,10);c.restore();
        pair(()=>{
          paint('M0 16 L3 13 L11 11 L9 17 L2 18Z','#351614','#422322');
          line(c,3,15,8,14,'#f4453a',1.11);line(c,4,14.9,6,14.6,'#ffe8b5',.51);
          const fur='M0 20 L10 16 L11 21 L10 28 L9 27 L7 32 L6 31 L3 35 L1 34 L0 36Z';
          paint(fur,dark,black,1.6);
          c.save();c.clip(new Path2D(fur));
          // Sample the white beard of the side view under its brass visor.
          plate(7,17,14,17,-1,17,14,18);
          c.restore();
          paint('M1 25 Q4 28 1 33 M5 24 Q8 26 5 30 M9 20 L8 24',null,'#e1d9ca',.65);
          paint('M0 24 L2 25 L4 24 M4 27 L2 32 M6 23 L8 25',null,'#1d1521',.81);
          paint('M0 20 Q6 17 10 23 L8 24 L7 23 L5 23 L1 22Z','#ada59d','#231c27',.75);
          paint('M1 20 Q5 19 8 22 M2 21 L6 22',null,'#faf1db',.62);
        });
        paint('M-2 19 L0 15 L2 19 L0 20Z','#c9805b');
      }else{
        pair(()=>{
          c.save();c.translate(5.7,15.5);c.scale(.87,1);
          for(const [r,k] of [[5,black],[4,gold],[3.1,'#1b686c'],[1.6,'#68ffff']]){
            c.fillStyle=k;c.beginPath();c.arc(0,0,r,0,turn);c.fill();
          }
          line(c,-1.3,-1.5,-.3,-1.6,'#fff',.9);c.restore();
          paint('M0 18 L5 20 L6 24 L0 27Z','#1b3039',gold,.85);
          line(c,1.8,20.5,1.8,24,'#4afbe7',.72);
        });
      }
      paint('M-17 10 L-7 7 H7 L17 10 L10 13 H-10Z',gun,black,1);
      paint('M-15 10 L0 8 L15 10 M-9 12 H9',null,ship?edge:'#79cdca',.77);
      paint('M-4 6 L0 4 L4 6 L0 10Z',gold,black,.75);
      line(c,0,6,0,8,light,.86);
    }
    c.save();c.globalAlpha=.28;c.globalCompositeOperation='source-atop';
    c.clip(new Path2D('M-10 10 H10 L9 24 H-9Z'));
    plate(-15,19,22,16,-11,9,22,16);c.restore();
    return tile;
  }
  function ribcage(c,spine){
    // The armoured belt is anchored to the pelvis. The upper plates,
    // pack, shoulder attachments and collar pivot together just above it.
    const a=cos(spine),b=sin(spine);
    c.transform(a,b,-b,a,-16*b,16*(a-1));
  }
  // Articulated head in local depth coordinates. Cheek guards travel
  // around the visor, the far temple hides behind the brow. The neck
  // leads the chest, and the face has already turned as the feet exchange.
  function helmTurn(c,e,phase,tilt){
    const paint=dyes[e.kind]||['#214053','#8affff','#74503a','dive'];
    const [coat,light,shadow,style]=paint;
    const yaw=PI*clamp(phase+.067*sin(PI*phase)),flank=phase<.5?1:-1;
    const x=cos(yaw)*flank,z=sin(yaw),ink='#100f21',edge='#d9a868';
    c.save();c.rotate(tilt);c.lineJoin='round';
    const proj=(a,h,b)=>[x*a+z*b,h+(z*a-x*b)*.135];
    const poly=(base,trim,w,...verts)=>{
      c.beginPath();
      for(let j=0;j<verts.length;j++){
        const [u,v]=proj(...verts[j]);
        if(!j)c.moveTo(u,v);else c.lineTo(u,v);
      }
      c.closePath();c.fillStyle=base;c.fill();if(w){c.strokeStyle=trim;c.lineWidth=w;c.stroke()}
    };
    const steel=c.createLinearGradient(-18,-4,16,-10);
    [ink,shadow,coat,light,coat,shadow].forEach((v,k)=>steel.addColorStop(k/5,v));
    const trim=style==='fin'||style==='scythe'||style==='wing'?light:edge;
    if(style==='plume'){
      poly('#e4cba8',ink,1.5,[-18,-13,-11],[-21,-36,-12],[-12,-43,0],[4,-40,13],[4,-14,10]);
      poly(shadow,edge,1,[-11,-13,-4],[-12,-41,-5],[-5,-43,3],[-4,-11,4]);
      poly('#c82836',ink,1,[4,-15,0],[2,-39,-3],[-9,-53,-9],[-24,-51,-12],[-8,-43,2],[1,-33,3]);
    }else if(style==='sun'&&e.phase!==3){
      for(let i=-2;i<=2;i++){
        const b=i*6;
        poly(steel,ink,1.3,[-12,-15,b-4],[-13-4*i,-44+abs(i)*6,b*1.95],[-9,-14,b+4]);
        poly(trim,ink,0,[-10,-17,b-2],[-12-4*i,-39+abs(i)*6,b*1.89],[-10,-23,b+1]);
      }
    }else if(style==='silk'&&e.kind==='duelist'){
      wear(c,kettle,0,-12,0);
    }else if(style==='dive'||style==='stone'||style==='smelter'){
      poly(steel,ink,1.65,[-16,-6,-12],[-18,-22,-14],[-9,-28,-11],[6,-28,10],[16,-20,13],[13,-7,11]);
      for(let i=-2;i<=2;i++)line(c,...proj(8,-25,i*5),...proj(14,-17,i*5),trim,.9);
    }else{
      for(const s of [1,-1]){
        const long=style==='wing'||style==='silk'?41:32;
        poly(steel,ink,1.5,[-13,-5,8*s],[-long,-32,23*s],[-12,-20,15*s],[-14,-36,13*s],[11,-14,7*s]);
        poly(light,ink,0,[-11,-11,8*s],[-long+6,-27,20*s],[-6,-15,10*s]);
      }
    }
    poly(steel,ink,1.6,[-16,-7,-10],[-15,-17,-10],[-4,-22,-9],[11,-18,9],[16,-9,11],[3,1,11],[-8,-1,-11]);
    const order=x>0?[1,-1]:[-1,1];
    for(const s of order){
      const near=s*x<0;
      poly(near?steel:shadow,ink,1.2,[-15,-16,11*s],[5,-19,14*s],[12,-8,13*s],[5,1,10*s],[-12,-2,14*s]);
      poly(trim,ink,0,[-13,-15,13*s],[1,-17,15*s],[4,-15,14*s],[-11,-12,15*s]);
      if(s*x>.58)continue;
      poly(steel,ink,1.2,[6,-18,14*s],[15,-17,0],[20,-10,0],[17,0,0],[5,-3,12*s]);
      poly(ink,ink,1,[8,-14,14*s],[18,-12,0],[18,-6,0],[11,-7,12*s]);
      poly(light,ink,0,[10,-12,12*s],[18,-10,1*s],[16,-8,3*s],[13,-9,9*s]);
      line(c,...proj(8,-6,10*s),...proj(16,-3,1*s),trim,1);
    }
    poly(shadow,trim,.85,[19,-12,-1],[22,-5,0],[17,1,0],[19,-8,2]);
    if(style==='wing')poly('#f7d4ad',ink,1,[17,-9,-2],[29,-5,0],[18,-3,2]);
    if(style==='dive'){
      for(const s of order){
        if(s*x>.56)continue;
        const [u,v]=proj(15,-11,s*7);
        c.beginPath();c.arc(u,v,3.8,0,turn);c.strokeStyle=edge;c.lineWidth=1.35;c.stroke();
      }
    }
    const mark=proj(16,-10,0);
    gleam(c,mark[0],mark[1],5,light);
    c.restore();
  }
  // A folding rack pivots individual feathers out from its shoulder pin.
  // The far half is seated deeper and paints first, then the near half.
  function turnRack(c,e,t,phase,amount){
    const gold=e.kind==='emperor';
    const item=gold?goldenSpine:royalPlume;
    const n=gold?e.phase===1?4:2:3;
    const rot=PI*phase,side=abs(cos(rot)),depth=sin(rot);
    c.save();c.translate(-12*side,gold?-35:-40);
    for(let j=n;j>=-n;j--){
      const k=j/n,angle=gold?.39+k*n*(.245+.07*(e.action==='windup'?e.progress:0))+.057*sin(t*3.5+j*.45):
        -.67+.10*sin(t*3.4)+j*.115+.05*sin(t*6-j*.8);
      const dx=-cos(angle)*side+k*depth*(gold?.86:.72);
      const dy=-sin(angle)*side+depth*(gold?.82*abs(k)-.88:.29+.53*(1-abs(k)));
      const span=hypot(dx,dy);
      const a=atan2(-dy,-dx);
      c.save();c.translate(14*k*depth,10*abs(k)*depth);
      const size=gold?1-.18*abs(j/4):1-.069*abs(j);
      c.rotate(a);c.scale(max(.08,size*span),size*(1-.19*abs(k)*amount));
      wear(c,!gold&&j%2?nightPinion:item,0,0,0);
      if(gold)gleam(c,-67,0,5,'#ffac48');
      c.restore();
    }
    c.restore();
  }
  function sleeve(c,e,rig,coat,time,follow,charge,lean,side,arm,depth){
    // A painted bust brings its own shoulder; the arm starts in its socket.
    if(!e.boss&&busts[e.kind])return;
    c.save();c.translate(arm.x,arm.y);
    // The far shoulder emerges from behind the breastplate on an arc;
    // both shoulder guards meet the same span at the face-on pose.
    c.scale(side,1);
    if(e.kind==='sentinel'){
      c.translate(-2,-3+5*(1-depth));c.rotate(-.22*depth);
      c.scale(1-.49*depth,1-.28*depth);
      wear(c,armoury.tablet,0,0,.13*lean);
    }else if(e.kind==='cranequeen'){
      c.scale(.69,.69);
      wear(c,royalWing,0,0,-.17+.34*follow-.33*charge);
    }else if(e.kind==='janissary'){
      c.translate(0,3);c.scale(.9,.9);
      wear(c,palaceArm,0,0,-.21+.21*follow);
    }else if(e.kind==='emperor'&&e.phase!==3){
      c.translate(0,2);c.scale(.68,.68);
      wear(c,sunMane,0,0,-.13+.16*follow);
    }else if(coat?.plate){
      c.scale(rig.heavy?.89:.62,rig.heavy?.89:.65);
      wear(c,coat.plate,0,0,.18*lean-.15);
    }
    c.restore();
  }
  function torso(c,rig,spine,neck,nod,phase,charge,facing,look,coat,step) {
    const [, ,w,h]=rig.chest;
    const cropped=rig===crew.hunter||coat;
    const profile=coat?.side||(cropped?conductor:bodies);
    const front=coat?.front||rig.faceOn;
    const image=facing?front:profile;
    const skull=look?front:profile;
    const x=facing||cropped?0:rig.chest[0],y=facing||cropped?0:rig.chest[1];
    const scale=88/h,left=-w*scale*.5;
    // Overlap only under the collar and belt. Each rigid section keeps
    // its original detail through the stride and the second head recoil.
    const belt=Math.round(h*.703),skirt=belt-42;
    // Pelvis follows the planted foot. The breastplate pivots sooner,
    // and the neck looks into the next step before either of them.
    const hips=step>.33&&step<.82,waist=hips?front:profile;
    const dx=hips||cropped?0:rig.chest[0],dy=hips||cropped?0:rig.chest[1];
    const side=step<.5?1:-1;
    const cross=step<1?sin(PI*step):0;
    const hipAngle=cos(PI*clamp(step-.074*cross))*side;
    const breast=cos(PI*step)*side;
    const glance=cos(PI*clamp(step+.067*cross))*side;
    c.drawImage(waist,dx,dy+skirt,w,h-skirt,left+(hips?hipAngle*4:0),-78+skirt*scale,w*scale,(h-skirt)*scale);
    c.save();ribcage(c,spine);
    const pivot=look?w*.5:rig.neck[0],chin=rig.neck[1];
    const seam=chin+10;
    c.drawImage(image,x,y+seam,w,belt-seam,left+(facing?breast*6:0),-78+seam*scale,w*scale,(belt-seam)*scale);
    if(cross>.33){
      const a=12*breast,span=16*cross;
      // Set the two lapels at different distances from the breastbone.
      // The near collar passes over the far closure as the chest unwinds.
      for(const d of [1,-1]){
        const u=a+span*d,y=-42+3*d*breast;
        line(c,u,y,a,-35,'#130e21',3.1);
        line(c,u,y,a,-35,rig.color,1.05);
        line(c,u-3*d,y+3,a,-32,'#dfb16f',.8);
      }
      line(c,a,-35,hipAngle*8,-17,'#100d1b',2.2);
      line(c,a,-35,hipAngle*8,-17,'#c69352',.8);
    }
    c.translate(left+pivot*scale,-78+chin*scale+6);
    c.rotate(neck);c.translate(0,-6);
    c.drawImage(image,x,y+chin-18,w,55,-pivot*scale,-18*scale,w*scale,55*scale);
    c.rotate(nod);
    if(girth!==1||headSize!==1)c.scale(headSize/girth,headSize);
    if(look)c.translate(glance*5.7,-.8*cross);
    c.drawImage(skull,look||cropped?0:rig.chest[0],look||cropped?0:rig.chest[1],w,chin,
      -pivot*scale,-chin*scale,w*scale,chin*scale);
    if(!look)scanner(c,rig,phase,charge);
    if(rig===crew.collector)wear(c,capBadge,4,-12,-.09);
    c.restore();
  }
  // Assemble the frontal lantern from the same worn paper, propellers and
  // brass rim. The optic swings across the paper as both fans come into
  // view. No horizontal flip of a lit eye across the width of the body.
  function lanternFront(c,x,y,motor,lens,splay){
    c.drawImage(bodies,x+139,y,62,103,-4.8,-38,9.6,16);
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1);
      wear(c,crew.drone.fin,-16,-14,splay+.19);
      c.drawImage(bodies,x,y+84,205,271,-31.3,-25.2,31.4,41.3);
      c.save();c.scale(.83,1);
      spin(c,rotor,-19.7,-16.9,5.47,motor);
      spin(c,rotor,-20.1,6.2,5.47,-motor);
      c.restore();c.restore();
    }
    c.save();c.translate(lens,-4.6);
    c.beginPath();c.arc(0,0,7.6,0,turn);c.clip();
    // The lamp faces us here; keep the worn dark ring around its lens.
    c.drawImage(bodies,x+270,y+164,62,111,-7.7,-7.7,7.8,15.4);
    c.scale(-1,1);
    c.drawImage(bodies,x+270,y+164,62,111,-7.7,-7.7,7.8,15.4);
    c.restore();
  }
  // Serpent and hover rigs have no human wrist or hip pins. Preserve the
  // last painted hinge when a deflection interrupts the attack, including
  // its jaw angle and curve. Repeated shadow draws sample the same pose.
  const hinges=new WeakMap();
  function hinge(e,time,x,y,a,arc,face,span){
    let h=hinges.get(e);
    if(!h){h={at:-99,action:e.action};hinges.set(e,h)}
    if(time<h.time||time-h.time>.106||face!==h.face)h.at=-99;
    else if(e.action!==h.action){
      const interrupt=e.action==='stunned'||e.action==='hurt'||e.action==='dead'||e.shiftTo!=null;
      h.at=interrupt?time-(e.actionTime||0):-99;
      h.ax=h.x;h.ay=h.y;h.aa=h.a;h.arc0=h.arc;
    }
    h.time=time;h.face=face;h.action=e.action;
    const elapsed=time-h.at;
    if(elapsed<span){
      const u=ease(elapsed/span);
      h.x=mix(h.ax,x,u);h.y=mix(h.ay,y,u);
      h.a=mix(h.aa,a,u);h.arc=mix(h.arc0,arc,u);
    }else{h.x=x;h.y=y;h.a=a;h.arc=arc}
    return h;
  }
  function drone(c,e,t,charge,kick,recoil,roll,offsetX,offsetY,viewFace,yaw,flight) {
    const [x,y,w,h]=crew.drone.chest;
    const thrust=clamp(abs(e.vx||0)/110);
    const bank=(e.vx*viewFace<0?-1:1)*thrust;
    const age=ageOfHit(e,t-(e.seed||0));
    const gyro=sin(age*38)*pulse(age,0,.071,.31)*(roll?.46:1)*(reducedMotion?.32:1);
    const servo=e.action==='recover'?pulse(e.progress,0,.074,.235):0;
    const settle=flight?ease((flight.u-.47)/.53):roll?ease(((e.progress||0)-.55)/.13):0;
    const outage=e.action==='stunned'?e.progress:0;
    const droop=ease(outage/.135)*(1-ease((outage-.56)/.39));
    const fault=droop*(.55+.45*cos(outage*PI*14));
    const pitch=droop*(.49+.18*sin(PI*6*outage))-.105*pulse(outage,.55,.84,1);
    let tilt=(.05*sin(t*2.6)+.27*bank-.36*kick+recoil*.72-.112*gyro+.081*servo-.052*charge)*(1-settle)*(1-yaw)+roll+pitch;
    // Both tumbles settle on the rim and aerial. The paper vane at the
    // back cannot carry the lantern's weight.
    const side=sin(tilt),up=cos(tilt);
    const rim=roll?max(side*29-up*5,-side*41+abs(up)*25,-up*37+side*4,22):38;
    // Under the landing load the thin aerial folds flat. The stamped
    // motor casing, rather than the tip of its wire, supports the wreck.
    const support=flight?mix(rim,e.kind==='leech'?23.8:24.5,settle):rim;
    let tx=(10*recoil-12*kick-4*droop+1.8*servo-1.8*charge)*(1-yaw);
    let ty=mix(-38+sin(t*2.6+1.1)*3.4-3*thrust-abs(recoil)*8+gyro*3.5+3*charge-3*kick,-support,settle)
      +droop*(18+5*sin(outage*PI*6))-7*pulse(outage,.61,.84,1);
    const swivel=hinge(e,t,tx,ty,tilt,0,viewFace,.069);
    tx=swivel.x;ty=swivel.y;tilt=swivel.a;
    if(e.pin&&t-(e.seed||0)-e.pin.at<.24){
      bindPin(e,tx*viewFace+offsetX,ty+offsetY,tilt*viewFace,1);
    }
    c.translate(tx,ty);
    c.rotate(tilt);
    flightRig(c,e,t,charge,settle,yaw,flight&&e.kind==='leech'?
      {s:sin(tilt),k:cos(tilt),height:-ty-offsetY,tilt}:null);
    if(e.kind==='leech'){
      if(yaw>.36){
        const v=ease((yaw-.36)/.64),focus=16*(1-v);
        // Staggered gill plates roll away from the iris on their own
        // centres. The far gill is revealed as the nearer one recedes.
        for(let j=4;j>=0;j--){
          const x=(-4-j*5)*(1-v),r=21-j*1.1;
          c.beginPath();c.moveTo(x-r,0);
          for(let n=1;n<8;n++){
            const a=PI+n*PI/4+.12*v;
            c.lineTo(x+r*cos(a),r*sin(a));
          }
          c.closePath();c.fillStyle=j%2?'#351f40':'#6b3454';c.strokeStyle='#0a0f22';c.lineWidth=1.3;c.fill();c.stroke();
          c.beginPath();c.arc(x,0,r-1,PI*.82,PI*1.22);c.strokeStyle='#de98c6';c.lineWidth=1.6;c.stroke();
        }
        c.save();c.translate(focus,0);
        for(const d of [-1,1]){
          c.save();c.scale(d,1);
          for(let j=0;j<3;j++){
            c.save();c.rotate(-.86+.92*j);
            line(c,7,0,22+6*charge,0,'#1a1028',9);
            line(c,7,0,22+6*charge,0,'#c36a92',4);
            c.translate(21+4*charge,1);c.scale(.32,.34);wear(c,chainHook,1,1,.9+.33*charge);
            c.restore();
          }
          c.restore();
        }
        for(const [r,col] of [[18,'#100c21'],[16,'#863868'],[12,'#1c0c27'],[8,'#f54f9a'],[4,'#ffdad4']]){
          c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,turn);c.fill();
        }
        for(let j=0;j<8;j++){
          c.rotate(PI/4);
          line(c,-3,12,2,16,'#240e25',2);
          line(c,-3,11,1,14,'#ffafc1',.9);
        }
        line(c,-1,5,0,-4,'#481127',2);gleam(c,0,0,12,'#ff549d');c.restore();return;
      }
      c.scale(1-.16*charge,1+.23*charge);
      wear(c,armoury.leech,0,0,.05*sin(4*t)*(1-settle));
      const flex=sin(5*t)*.13*(1-settle)+.45*charge-.57*settle;
      for(const sign of [-1,1]){
        c.save();c.translate(20,sign*9);c.scale(sign*.35,.32);
        wear(c,chainHook,13*sign,12,sign*(.5+flex));c.restore();
      }
      gleam(c,15,0,(8+charge*14)*(1-settle),'#ff6399');return;
    }
    c.save();c.translate(2.8*(1-yaw),16);
    const tassel=-tilt*.56+.17*sin(t*6)-.24*recoil+.48*bank+.16*kick+.22*gyro;
    c.rotate(mix(tassel,roll>0?-1.39:turn-1.39,settle)*(1-yaw));
    c.drawImage(bodies,x,y+354,w,h-354,-31.8,-.1,58,22.1);
    c.restore();
    const trim=crew.drone.fin,splay=.085*sin(t*5)*(1-settle)+charge*.52-thrust*.14-.48*droop+.25*gyro-.17*servo-.46*settle;
    const motor=(t-(flight?min(.203,max(0,flight.since)):0))*7+charge*3.8+2*thrust-turn*ease(outage);
    const front=yaw>.42, lens=23.3*(1-ease((yaw-.34)/.66));
    if(front)lanternFront(c,x,y,motor,lens,splay);
    else{
      wear(c,trim,-17,-15,splay);
      c.save();c.scale(1,-1);wear(c,trim,-17,-7,splay-.12);c.restore();
      wear(c,koi,-19,-9,(.18*sin(t*5)-.12*bank+.18*kick)*(1-settle));
      c.drawImage(bodies,x,y,w,355,-29,-38,58,54.1);
      c.save();c.translate(-14,-16.9);c.scale(.81,1);spin(c,rotor,0,0,5.38,motor);c.restore();
      c.save();c.translate(-14.5,6.2);c.scale(.81,1);spin(c,rotor,0,0,5.38,-motor);c.restore();
    }
    c.save();c.translate(lens,-4.6);c.scale(.72+.23*yaw,1);
    spin(c,droneLens,.37*sin(t*4),0,3.42,t*2.9+charge*1.32);c.restore();
    gleam(c,lens,-5,(7+6*charge+3*kick)*(1-settle)*(1-droop*.8)*(1-.54*abs(gyro)),'#ff9617');
    if(fault>.05){
      c.save();c.globalAlpha*=fault;
      const d=3*sin(t*57);
      line(c,-19,-18,-27+d,-25,'#55dfea',1.45);
      line(c,-27+d,-25,-24,-29+d,'#d6fbff',1.05);
      line(c,-24,-29+d,-32,-31,'#87ebfa',.72);
      c.restore();
    }
    if(e.action==='windup'||e.action==='attack'){
      const p=e.progress||0,focus=e.action==='windup'?ease((p-.34)/.56):1-ease((p-.18)/.19);
      const dx=29-tx,dy=-crew.drone.height*.58-ty;
      const px=mix(lens,dx*up+dy*side,focus),py=mix(-5,dy*up-dx*side,focus);
      if(focus>.015){
        line(c,lens,-5,px,py,'#ffaf23',3*focus);
        line(c,lens,-5,px,py,'#fff3bf',1.4*focus);
      }
      glint(c,px,py,charge,crew.drone.color);
    }
  }

  // Separate windows for the initial shoulder impulse, the following hip,
  // and the much slower transfer of weight into the landing leg.
  const reels=a=>a==='hurt'||a==='stunned'||a==='dead'||a==='launch'||a==='down'||a==='wall'||a==='rise';
  function pulse(t,start,peak,end) {
    if(t<=start||t>=end)return 0;
    return t<peak?ease((t-start)/(peak-start)):1-ease((t-peak)/(end-peak));
  }
  function ageOfHit(e,t){
    if(Number.isFinite(e.hitAt)&&e.hitAt>=0)return max(0,t-e.hitAt);
    if(e.action==='hurt'||e.action==='dead'||e.action==='stunned')return (e.progress||0)*(e.duration||(e.action==='dead' ? .79 : .165));
    return e.flash>0 ? .098-e.flash : 1;
  }
  // Arc height and airtime in silhouette space. Against a given hit a
  // rail guard barely leaves the roof; light runners tuck and roll over.
  // The heavy & shielded patrols settle later, without changing hit stun.
  const suspension={
    guard:[.96,.98],warden:[.56,.78],ronin:[1,1],reaper:[.86,.93],
    hunter:[.78,.89],engineer:[.72,.85],heavy:[.27,.64],
    viper:[1.12,1.05],shade:[1.18,1.08],collector:[0,0],ferryman:[0,0]
  };
  function airTime(e){
    if(e.boss||e.hitPassCut||e.hitPlunge||e.fling||e.juggle)return 0;
    const arc=e.action==='dead'?(e.hitRiposte?.264:e.hitHigh?.29:e.hitAir?0:e.hitCombo===1?.29:.151):
      e.hitRiposte?.137:e.hitHigh?.122:e.hitAir?0:e.hitCombo===1?.122:0;
    return arc*(suspension[(e.role||e.kind)]?.[1]??1);
  }
  const hop=e=>(suspension[(e.role||e.kind)]?.[0]??1)*(e.action==='dead'?(e.hitRiposte?37:e.hitHigh||e.hitCombo===1?46:10):e.hitRiposte?26:19);
  function lift(e,t){
    if((e.role||e.kind)==='drone'||e.action!=='hurt'&&e.action!=='dead')return 0;
    const duration=airTime(e);
    if(!duration)return 0;
    const u=clamp((ageOfHit(e,t)-.012)/duration);
    // Smooth the first acceleration and absorb the last few percent
    // into the landing. Both endpoints meet the deck at zero velocity.
    const arc=4*u*(1-u);
    const hit=e.action==='dead'&&!e.boss&&window.RainFall?.pose(e);
    return hop(e)*arc*sqrt(arc)*(hit?(hit.bow?.22:.41+.46*hit.force):1);
  }
  function scuff(c,side,t,strength){
    if(t<=0||t>=.24)return;
    const u=t/.24,w=1-u;
    c.save();c.scale(side,1);
    c.globalAlpha*=strength*w;
    for(let i=0;i<8;i++){
      const v=(i%3===0?-1:1)*(28+i*8);
      const x=v*(u+.24),y=-2-4*u*w*(5+(i*11)%19);
      line(c,x,y,x-v*.078,y+1.6-3*u,i%2?'#afd4e6':'#effdff',i%3?1:1.9);
    }
    c.restore();
  }
  // Preserve the last visible pose when a strike interrupts a run or a
  // telegraph. Interpolate the joint pins, not two translucent pictures.
  // Driven by elapsed action time, so drawing a reflection cannot advance it.
  const poses=new WeakMap();
  // A lodged shaft rides the same local frame as the struck plate.
  // Leave collision data and the arrival bearing untouched. The shaft
  // starts at the exact impact point, settles inside the silhouette and
  // is released as it fades. The scene handles metal ricochet separately.
  const links=new WeakMap();
  function bindPin(e,x,y,angle,scale){
    const raw=e.pin, ca=cos(angle),sa=sin(angle);
    let b=links.get(e);
    if(!b||b.source!==raw){
      const dx=raw.x-x,dy=raw.y-y;
      const w=(e.boss?14:(e.role||e.kind)==='viper'?8:11)*scale;
      const height=ca*dy-sa*dx;
      b={source:raw,u:max(-w,min(w,ca*dx+sa*dy)),v:(e.role||e.kind)==='drone'?max(-21,min(8,height)):height,
        result:{x:raw.x,y:raw.y,at:raw.at,angle:raw.angle}};
      links.set(e,b);
    }
    b.x=x+b.u*ca-b.v*sa;
    b.y=y+b.u*sa+b.v*ca;
  }
  function pin(e,t){
    const raw=e.pin,age=raw&&t-raw.at;
    if(!raw||age<=0||age>=.38)return raw;
    const b=links.get(e);
    if(!b||raw!==b.source)return raw;
    const factor=ease(age/.031)*(1-ease((age-.29)/.09));
    b.result.x=mix(raw.x,b.x,factor);
    b.result.y=mix(raw.y,b.y,factor);
    return b.result;
  }
  // Only an uncommitted patrol may hesitate when the target repeatedly
  // crosses its centre. Attacks, impact reactions, forward steps and a
  // shield catch use the simulation's actual bearing without delay.
  const attention=new WeakMap();
  function heading(e,time){
    const dir=e.face<0?-1:1;
    let gaze=attention.get(e);
    if(!gaze||time<gaze.time||time-gaze.time>.096){
      gaze={time,dir,pending:null,at:time};
      attention.set(e,gaze);
    }
    gaze.time=time;
    if(dir===gaze.dir){
      gaze.pending=null;
    }else{
      if(gaze.pending!==dir){gaze.pending=dir;gaze.at=time}
      const waiting=e.action==='idle'||e.action==='run'&&dir*e.vx<=8;
      if(!waiting||e.shiftTo!=null||time-e.guardAt<.20||time-e.repairAt<.06||time-gaze.at>=.099){
        gaze.dir=dir;
        gaze.pending=null;
      }
    }
    return gaze.dir;
  }
  function transition(e,time,target){
    let m=poses.get(e);
    if(!m){
      m={time,action:e.action,face:target,from:null};
      poses.set(e,m);
    }
    const changed=m.action!==e.action || (m.actionTime||0)>(e.actionTime||0)+.00001;
    const interrupted=reels(e.action);
    // A follow-up can replace the original impulse without restarting
    // the stagger clock. Absorb it from the pose actually on screen.
    const again=!changed&&(e.action==='hurt'||e.action==='stunned')&&
      e.hitAt!==m.lastHit&&e.hitAt>=0&&time>=e.hitAt;
    m.lastHit=e.hitAt;
    const age=again?time-e.hitAt:!changed&&m.from?.again?time-m.from.at:e.actionTime;
    if(time<m.time||time-m.time>.096||(m.face!==target&&time!==m.turnAt&&!m.brake)||!(age<.14)){
      m.from=null;
    }else if(again||changed&&!(m.from&&m.action==='idle'&&!interrupted&&e.action!=='attack')){
      const settle=interrupted||m.action==='run'||m.action==='hurt'||m.action==='stunned'||e.action==='run'||e.action==='windup'||
        e.action==='recover'&&m.action!=='attack'; // a phase break can cut any pose short
      m.from=settle&&m.hip&&e.action!=='attack'?{
        hip:m.hip,lean:m.lean,hand:m.hand,front:m.front,angle:m.angle,hook:m.hook,
        barrel:m.barrel,second:m.second,lead:m.lead,rear:m.rear,cloth:m.cloth,at:time-age,again,
        spine:m.spine,neck:m.neck,nod:m.nod,near:m.near,far:m.far,bend:m.bend,grip:m.grip,splay:m.splay
      }:null;
      // The foot already farthest forward takes the lead when coming
      // to rest. Never slide two planted boots through one another.
      if(m.from&&m.action==='run'&&e.action!=='run'&&m.viewFace===target&&m.lead.x<m.rear.x){
        m.from.lead=m.rear;m.from.rear=m.lead;
        // Exchange the hip sockets with the soles. Otherwise the knees
        // jump to the opposing socket on the first frame after braking.
        m.from.splay=-m.splay;
      }
      if(m.from&&e.action==='run'&&m.action!=='run'&&m.viewFace===target)m.distance=0;
    }
    m.step=time-m.time;m.time=time;m.face=target;m.action=e.action;m.actionTime=e.actionTime;
    return m;
  }
  function blendPin(pin,start,t){
    pin.x=mix(start.x,pin.x,t);
    pin.y=mix(start.y,pin.y,t);
    if(pin.pitch!==undefined)pin.pitch=mix(start.pitch,pin.pitch,t);
  }
  // A blow may throw a joint anywhere, but never faster than a body moves.
  function pace(pin,last,most){
    const x=pin.x-last.x,y=pin.y-last.y,d=hypot(x,y);
    // At the end of a fall a resting joint can have zero speed on two
    // identical frames. Rewinding the clock never divides by that zero.
    if(most>=0&&d>most){pin.x=last.x+x*most/d;pin.y=last.y+y*most/d}
  }
  function blendAngle(start,end,t){
    const delta=end-start;
    return start+atan2(sin(delta),cos(delta))*t;
  }
  // Unwrap a moving destination against its last sample, not the fixed
  // start angle. Otherwise a recoil crossing the opposite bearing can send
  // a half-drawn blade through an entire turn in a single frame.
  function blendJoint(src,name,end,t){
    const start=src[name],key=name==='angle'?'wristAim':name==='second'?'otherAim':'gunAim';
    const target=blendAngle(src[key]??start,end,1);
    src[key]=target;
    return mix(start,target,t);
  }
  // A dash can carry a patrol straight past the player. Turn on the
  // planted boot, bringing the blade inside the shoulder line before
  // changing sides. AI and hit direction are never delayed by the pivot.
  function turnPhase(e,time,target) {
    const m=poses.get(e);
    if(!m)return 1;
    if(time<m.time||time-m.time>.096||e.action==='attack'||(e.action==='windup'&&e.progress>.84)){
      m.turnAt=m.brake=undefined;
      return 1;
    }
    // A cut can land during the brief exchange of feet. Do not mirror
    // the torso on the impact frame. Brace on the nearer foot, keep the
    // physical impulse in world space and finish facing after recovery.
    const broken=reels(e.action);
    if(broken){
      if(!m.brake){
        const last=m.turnAt==null?1:clamp((m.time-m.turnAt)/m.turnSpan);
        const u=m.face===target?last:1-last;
        if(u===1&&target===m.viewFace)return 1;
        m.brake={face:m.viewFace,u,at:time};
        m.turnAt=undefined;
      }
      const {face,u,at}=m.brake;
      return mix(u,face===target?1:0,ease((time-at)/.05));
    }
    const from=m.brake?.face??m.face;
    m.brake=undefined;
    if(from!==target){
      // An immediate second crossover unwinds from the last visible
      // footfall, rather than starting a second turn from profile.
      const reverse=m.turnAt==null?0:1-clamp((m.time-m.turnAt)/m.turnSpan);
      const available=e.action==='windup'?max(.065,(.84-e.progress)*(e.duration||.48)):1;
      m.turnSpan=min(available,e.boss?.206:.152);
      m.turnAt=time-reverse*m.turnSpan;
      m.pivot=null;
      if(m.lead&&e.shiftTo==null&&(e.action==='run'||e.action==='idle')){
        // Remember the two soles on the floor before swapping the sides
        // of the rig. A pivot may begin with either shoe in mid-stride.
        const swapped=m.viewFace!==target;
        const lead=swapped?m.rear:m.lead,rear=swapped?m.lead:m.rear;
        const moving=e.action==='run'&&m.action==='run';
        if(swapped&&moving){
          // The quintic stride is symmetric about mid-stance. Mirror
          // its phase as the legs exchange, keeping their old contacts
          // while the head and chest turn towards the new destination.
          const walk=walks[e.kind]||walks[e.role];
          m.distance=(walk.stance-.5)*walk.span*e.stats.height/150-m.distance;
        }
        m.pivot={lead,rear,restart:reverse,distance:m.distance,mirror:swapped?-1:1,
          leadFirst:lead.y<rear.y-.5,load:moving?ease(abs(e.vx||0)/min(82,e.stats.speed)):0};
      }
      if(!reverse)m.turnDown=cos(m.angle+m.lean)<0;
      m.turnWrist=undefined;
      m.turnFace=m.viewFace;
    }
    return m.turnAt==null?1:clamp((time-m.turnAt)/m.turnSpan);
  }
  function plantTurn(e,pose,lead,rear,phase,side){
    const src=pose.pivot;
    const travel=(pose.distance-src.distance)*150/e.stats.height;
    if(src.restart)phase=clamp((phase-src.restart)/max(.001,1-src.restart));
    const load=src.load*(src.restart?ease(phase/.45):1),span=.49+.184*load;
    // The lighter foot leads, the one carrying the weight follows.
    // Interpolate in floor space, never across the mirrored screen X.
    const move=(from,to,first)=>{
      const u=clamp((phase-(first?0:1-span))/span);
      const v=ease(u),rise=max(0,sin(PI*u))**1.5*(1-load);
      const lift=mix(v,ease(phase/.28),load);
      return {
        x:side*mix(src.mirror*from.x-travel,to.x,mix(v,1,load)),
        y:mix(from.y,to.y,lift)-rise*4,
        pitch:side*(mix(src.mirror*from.pitch,to.pitch,lift)+(first?.11:-.083)*rise)*
          (1-.94*pulse(phase,0,.5,1))
      };
    };
    const a=move(src.lead,lead,src.leadFirst),b=move(src.rear,rear,!src.leadFirst);
    Object.assign(lead,side>0?a:b);
    Object.assign(rear,side>0?b:a);
  }
  // The six patrol trades borrow a skeleton, but their trade equipment is
  // fitted to live hand, collar and hip pivots. Bake the engraving once.
  // House insignia. The tabs are sewn into the near sleeve at its hinge.
  const crestsByTrade={};
  for(const [job,edge,cloth,crest] of [
    ['guard','#ffd287','#85371e','M-5 -3L0 0L5 -3M-5 1L0 4L5 1'],
    ['viper','#ffa6be','#791447','M-5 -4Q3 -7 4 -2C5 2 -6 -2 -3 3Q-2 6 4 3M-4 -3L-6 -1'],
    ['warden','#7af0e2','#144354','M-4 3L-4 -2L0 -5L4 -2V3L0 5Z M0 -4V3'],
    ['shade','#f9b6ff','#482255','M-5 -4L-2 -1L0 -3L2 -1L5 -4L3 2L0 5L-3 2Z'],
    ['engineer','#8bece0','#1c5064','M-5 1L-1 -5L-1 0L4 -2L1 5M4 2V4'],
    ['reaper','#ffa292','#771932','M-5 -4Q6 -5 2 5L-2 6Q5 -2 -5 -4ZM-2 -1L-5 4'],
    ['hunter','#8feaff','#16405c','M-5 3L0 -5L5 3M-3 0L0 4L3 0'],
    ['ronin','#96e2ed','#153453','M-5 -2L0 5L5 -2L2 0L0 -5L-2 0Z'],
    ['heavy','#ff995a','#6d2b23','M-6 -2H6M-4 -4L-1 4M0 -4L3 4'],
    ['ferryman','#ffcf70','#0f4e4a','M0 -6V5M-4 -3H4M-6 0Q0 9 6 0M-6 0V3M6 0V3'],
    ['collector','#ffe09e','#702138','M-5 0Q0 -6 5 0Q0 6 -5 0ZM0 -2V2']
  ]){
    crestsByTrade[job]=patch(34,38,-17,-17,(c,p,g)=>{
      const edgeMetal=g(-15,15,['#7c4722','#fad796','#916039','#514338','#f3ba71']);
      const armor=g(-13,12,['#0e1321','#214359','#172134','#080d1b']);
      p('M-14 -6Q-13 -16 1 -14Q12 -14 14 -5L12 6L2 12L-11 8Z',armor,'#070b17',1.6);
      p('M-15 -5Q-13 -15 0 -15Q11 -14 14 -7L12 -4Q6 -10 -2 -9L-14 -2Z',armor,edgeMetal,1);
      p('M-13 4Q-9 7 0 8L12 4L11 11L1 15L-10 12Z M-10 12L0 15L10 11L9 15L2 19L-8 16Z',armor,edgeMetal,.85);
      p('M-10 -3Q-2 -10 9 -5L8 4L1 10L-8 6Z',cloth,edgeMetal,1.04);
      p('M-8 -2L-6 4L1 8L6 4M-13 -6Q-9 -12 0 -13',null,edge,.64);
      p(crest,null,'#150f21',2.6);p(crest,null,edge,1.28);
      for(const x of [-10,10]){
        p('M'+x+' -4v5',null,edgeMetal,1.24);
        for(let n=0;n<3;n++)line(c,x*.62-1,10+n*2,x*.62+1,9+n*2,n===0?edge:cloth,1.3);
      }
      p('M-10 1L-11 -2M-8 -10L-6 -11 M5 -8L8 -6M-7 8L0 11M-6 13L1 16',null,'#b46638',.64);
      p('M-4 -7L-1 -8L6 -6 L1 -5Z','#fcdb9140');
      p('M-8 -9L-4 -11M4 -10L7 -9M-5 13L0 15 M2 16L5 15',null,'#f4e4c5',.56);
    });
  }
  const craneTrain=patch(61,100,-60,-12,(c,p,g)=>{
    p('M-3 -9Q-48 -1 -53 16Q-48 31 -51 51L-57 81L-38 71L-26 83Q-21 35 0 0Z',g(-55,0,['#220d26','#731538','#340d26','#9b2749','#371a36']),'#120d22',1.7);
    p('M-47 12Q-33 26 -39 71L-29 77Q-22 34 -8 5M-49 30L-48 61L-54 76L-39 66',null,'#d99444',1.2);
    p('M-46 18Q-41 33 -44 52M-35 66Q-29 20 -23 18M-44 59L-45 64',null,'#ed6680',.9);
    c.save();
    c.clip(new Path2D('M-3 -9Q-48 -1 -53 16Q-48 31 -51 51L-57 81L-38 71L-26 83Q-21 35 0 0Z'));
    for(let j=-54;j<-6;j+=4){
      const lift=Math.sin(j*.39)*2;
      c.beginPath();c.moveTo(j+11,-3);c.quadraticCurveTo(j-2,28,j+lift-5,85);
      c.strokeStyle=j%8===-2?'#f9995726':'#130c2790';c.lineWidth=j%8===-2?1:2.2;c.stroke();
    }
    for(let j=2;j<4;j++){
      c.save();c.translate(-41,55+j*5);
      p('M-14 0Q-10 -8 -5 0Q0 -8 5 0Q10 -8 15 0M-13 1Q-10 -4 -6 1M-4 1Q0 -4 4 1M6 1Q10 -4 14 1',null,j%2?'#b1514c':'#ebae5d',.63);
      c.restore();
    }
    p('M-52 15Q-35 -1 -16 3M-52 20Q-35 3 -21 7M-51 61L-49 32M-29 51L-25 35',null,'#f2ae5a',1);
    c.restore();
    p('M-37 41Q-53 21 -42 11L-40 20L-36 12Q-37 24 -33 27Q-23 13 -19 17L-25 22L-21 23L-29 28L-25 30L-36 36Q-43 43 -31 40L-26 43L-33 43L-38 47Z','#f3c777','#5e2d2d',.78);
    p('M-38 29L-41 18L-37 25L-35 29L-30 24L-26 23L-31 28L-30 29L-35 33L-39 37Z','#91472d');
    p('M-41 15L-39 25 M-29 28L-34 31M-29 42L-33 41',null,'#b25922',.85);
    p('M-39 31L-43 19 M-33 32L-26 24M-40 42Q-44 45 -41 55 M-37 46L-38 57',null,'#fff0af',.96);
  });
  const capBadge=patch(40,34,-20,-29,(c,p,g)=>{
    p('M-1 0L-17 -18L-6 -14L-5 -24L0 -18L6 -25L5 -14L16 -18L2 0Z',g(-19,18,['#542232','#f0af55','#8b3a2b','#ffdb84']),'#2b1322',1.14);
    p('M-11 -14L-1 -2L-4 -17L0 -12L4 -17L1 -2L10 -14L6 -11L1 1L-4 -2Z','#491329');
    p('M-3 -7L0 -13L3 -7L0 -2Z','#ffb333','#ffe4a9',.7);
  });
  const fins=patch(66,50,-62,-31,(c,p,g)=>{
    const rim=g(-8,6,['#341e22','#b6713a','#fcca73','#976135','#301c22']);
    for(let i=0;i<4;i++){
      c.save();c.translate(-14-i*6,2+i*3.9);c.rotate(-.21-i*.13);
      p('M-5 7L-5 -20L-8 -22L-8 -26L6 -26L6 -22L4 -20L5 7Z',g(-6,6,['#0c161e','#306962','#142536','#0b131c']),rim,1.03);
      p('M-7 -24H5 M-5 -19H4 M-5 -10H4 M-5 -7H4',null,rim,1.25);
      p('M-3 -17H2V-12H-3Z','#411a1e','#ae572d',.62);
      p('M-7 -25L-4 -27H4L6 -25L0 -23Z','#0a141e','#a56b38',.75);
      p('M-4 -5H3M-4 -2H3M-3 1H3 M-2 -20V-18',null,'#5c8b88',.63);
      p('M-2 -15V-13M1 -15V-13',null,'#ff873a',.99);
      c.restore();
    }
  });
  const koi=patch(49,40,-49,-19,(c,p,g)=>{
    p('M0 -6Q-19 -15 -42 -13L-33 -6L-44 2L-33 2L-38 12Q-11 10 0 4Z',g(-40,0,['#831e22','#ef6322','#a6312c','#572330']),'#341729',1.5);
    p('M-39 -12L-5 -3M-33 -6L-4 -2M-37 0L-9 -1M-34 9L-6 3M-31 4L-13 3',null,'#f7b96c',.84);
    for(let i=0;i<5;i++)line(c,-32+i*2,-7+i*3,-12,-1,'#f6bc6b',.62);
    p('M-25 -8Q-19 0 -23 9L-16 7L-13 -7Z','#312c49','#de9641',1);
    p('M-14 -6L-20 5M-18 -6L-17 4',null,'#78dacf',.92);
  });
  const tradeRig={warden:'guard',shade:'viper',reaper:'guard',ronin:'guard',engineer:'hunter',heavy:'ferryman'};
  const shield=patch(48,110,-24,-55,(c,path,satin)=>{
    const plate=satin(-19,21,['#142136','#1d5460','#172641','#475461','#102637']);
    path('M-19 -40 L-8 -50 H9 L20 -39 L17 28 L1 51 L-15 31Z',plate,'#060f1c',3);
    path('M-16 -38 L-6 -46 H7 L16 -38 L13 27 L0 44 L-12 29Z',null,'#eeb177',1.3);
    for(let k=-2;k<=2;k++){
      const y=k*13;
      path('M-10 '+y+'l8 5 14 -5 -2 8 -11 4 -9 -5Z','#0a182c','#749299',.7);
    }
    path('M1 -24 L11 -4 L0 14 L-10 -4Z','#0a2e41','#5cffff',2);
    path('M1 -15 L5 -4 L0 5 L-4 -4Z','#b3ffff');
    line(c,17,-35,14,22,'#91fff0',2);
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      path('M0 -44L8 -43L15 -35L11 -15L7 -26L9 -32L0 -37Z M2 19L11 11L9 26L1 39L2 30Z','#153444','#d89852',1.2);
      path('M1 -41L10 -34L9 -28 M3 21L8 18L6 24L3 28 M12 -10L15 -4L12 4',null,'#69dacc',1.21);
      for(let j=0;j<6;j++)line(c,14-j*.34,2+j*4,16-j*.4,2+j*4,'#efb768',1);
      c.restore();
    }
  });
  const crest=patch(84,54,-42,-45,(c,path,satin)=>{
    path('M-13 -9 L-8 -12 H9 L15 -7 L12 4 H-9Z','#42252a','#0c1022',2);
    line(c,-10,-2,11,-2,'#ebba65',2);
    path('M-3 -8 Q-23 -12 -31 -32 Q-32 -5 0 1 Q24 -5 31 -34 Q15 -11 -3 -8Z',
      satin(-28,25,['#fee4ab','#9c4a22','#fcdc84','#c37134','#ffe5ae']),'#201125',1.2);
    for(const d of [-1,1]){
      for(let j=0;j<4;j++)line(c,d*(8+j*3),-9-j*1.4,d*(11+j*3),-4-j*2,'#58332c',.9);
      line(c,23*d,-13,29*d,-26,'#fff1c8',.8);
    }
    path('M-6 -6 L-2 -24 L6 -7 L0 2Z','#ef473a','#ffdb91',1);
    line(c,-1,-18,0,-5,'#fff1ca',1.4);
  });
  const mask=patch(64,47,-32,-37,(c,path,satin)=>{
    path('M-26 -31 Q-9 -18 12 -22 L23 -29 L19 -14 L10 -1 L1 4 L-11 -8Z',
      satin(-15,16,['#251736','#712c83','#f0b2ec','#423883','#ebfcff']),'#160f26',1.3);
    path('M-11 -18 L8 -11 L18 -17 L10 -7 L4 -6Z','#230623');
    line(c,-4,-14,7,-10,'#ff428f',1.8);
    line(c,13,-11,17,-15,'#ffbdfa',1.4);
    path('M-20 -25L-8 -19L-15 -18L-5 -8L-12 -12L-15 -10 M17 -20L13 -17 M-5 -22L5 -14L10 -21',null,'#f9c17f',1.26);
    path('M-7 -8L-3 -7L2 0L-3 -3Z M-17 -23L-13 -21L-14 -19Z','#680a46');
  });
  const kettle=patch(84,44,-42,-34,(c,path,satin)=>{
    path('M-37 -8 Q-21 -14 -5 -28 L6 -28 Q22 -14 37 -8 L29 -5 L-28 -5Z',
      satin(-27,29,['#1b152d','#573238','#976441','#332238','#12122a']),'#080f1c',2);
    for(let i=-3;i<=3;i++)line(c,i*2,-25,i*9,-9,'#e4b26d',.64);
    line(c,-30,-7,34,-7,'#ffc080',1.4);
    line(c,4,-3,17,-4,'#f5332d',2);
    for(let j=0;j<3;j++)path('M-'+(16+j*6)+' '+(-18+j*4)+' Q0 '+(-13+j*4)+' '+(16+j*6)+' '+(-18+j*4),null,'#c76a3e',1.34);
    path('M-4 -25L1 -32L6 -25L1 -19Z','#83132a','#f0b46d',1.3);
  });
  // Scarlet watch cord and enamel clasp. The two lengths of braid move
  // independently of the hat, catching up with the skull after a turn.
  const watchCord=patch(44,18,-41,-8,(c,path,satin)=>{
    const red=satin(-38,4,['#6d142c','#cd3343','#7c1824','#ee614f']);
    path('M1 0Q-8 8 -18 3Q-27 1 -39 8L-34 0L-39 -3Q-30 -1 -19 -3Q-8 0 1 -5Z',red,'#1d1021',1.05);
    path('M-2 -3Q-11 2 -21 0Q-27 1 -35 6M-30 2L-33 -2',null,'#fda858',.97);
    path('M-9 -2L-13 0L-9 3L-5 0Z','#ffcf75','#5e251a',.8);
    line(c,-21,-2,-21,3,'#ffe49e',1.2);
  });
  function repairCurrent(c,e,time,origin,viewFace){
    const u=(time-e.repairAt)/.65;
    if(!(u>0&&u<1)||!(e.patient?.hp>0))return;
    const scale=150/e.stats.height;
    const x=(e.patient.x-e.x)*viewFace*scale;
    const y=(e.patient.y-e.y-e.patient.stats.height*.52)*scale;
    const bend=sin(PI*u);
    const mid=(origin.y+y)*.5-11*bend;
    c.save();c.globalAlpha*=bend;
    c.beginPath();c.moveTo(origin.x,origin.y);
    c.quadraticCurveTo((origin.x+x)*.5,mid,x,y);
    c.lineWidth=3.6;c.strokeStyle='#042f35';c.stroke();
    c.lineWidth=1.2;c.strokeStyle='#59fddb';c.stroke();
    for(let i=0;i<2;i++){
      const p=clamp((u*1.26-i*.26));
      const py=mix(origin.y,y,p)-22*bend*p*(1-p);
      gleam(c,mix(origin.x,x,p),py,12+5*i,'#37ffcd');
    }
    gleam(c,x,y,24,'#37ffcd');
    gleam(c,origin.x,origin.y,12,'#acfdea');
    c.restore();
  }
  const cells=patch(50,85,-25,-47,(c,path,satin)=>{
    for(let i=0;i<2;i++){
      c.save();c.translate(i*15-11,i*7);
      path('M-9 -29 L-5 -37 H6 L9 -27 V19 L5 24 H-6 L-9 19Z',
        satin(-9,9,['#091f28','#638791','#12283a','#0b1627']),'#091320',2);
      path('M-5 -25 H4 V13 H-5Z','#188574','#74f7e7',1.3);
      for(const y of [-34,-29,17]){
        path('M-8 '+y+'h16v4H-8Z',satin(-8,8,['#111625','#bb7349','#ffda80','#844629','#191926']),'#0d141e',.77);
        line(c,-6,y+2,5,y+2,'#452a2c',.66);
      }
      path('M-7 -26V11M6 -26V10',null,'#eeb774',.84);
      line(c,-1,-21,-1,10,'#cdfff4',2.5);
      for(let y=-18;y<14;y+=8)line(c,-6,y,6,y,'#18343e',1.4);
      c.restore();
    }
  });
  const pauldron=patch(65,50,-34,-25,(c,path,satin)=>{
    path('M-31 4 L-23 -17 L4 -22 L26 -12 L30 9 L7 20 L-22 13Z',
      satin(-28,30,['#361421','#903622','#de9a5b','#412238','#160f25']),'#100e1c',2);
    path('M-28 1 L-21 -14 L3 -18 L24 -10 L26 -4 L5 6 L-13 3Z','#2b2631','#f5936a',1);
    for(let j=-2;j<=2;j++)line(c,6*j,-12,6*j-5,-2,'#ff623a',2);
    path('M-29 1L-11 5L6 8L28 -2L29 7L7 18L-19 12Z',satin(-19,6,['#191522','#713222','#0e1a26']),'#110e1e',1);
    path('M-19 6L4 11L26 1 M-20 10L3 15L25 6',null,'#d1935e',1.16);
    for(let j=-2;j<=2;j++){
      line(c,6*j+1,-12,6*j-3.5,-3,'#fca265',.64);
      line(c,6*j-1,-12,6*j-6.5,-2,'#0e1520',1.14);
    }
    path('M-19 -9L-25 0L-17 2L-11 -11Z M9 10L20 5L20 8L10 14Z','#151521','#fcbe6a',1);
    path('M-22 -1L-19 -5L-18 -2M13 11L17 8M1 -18L14 -13',null,'#ffbb6b',1.24);
  });
  const indigo=patch(74,108,-57,-18,(c,path,satin)=>{
    const dye=satin(-50,0,['#11112d','#234169','#317c8a','#0c1c40','#6ba0a9','#101629']);
    path('M9 -11 Q-13 -16 -20 6 Q-26 39 -54 65 L-32 73 L-24 84 L-9 72 L-1 79 Q-6 37 10 12Z',dye,'#101322',2);
    path('M-19 9 Q-22 42 -47 64 L-31 66 L-23 74 L-9 65',null,'#e0b469',1.6);
    path('M-20 28 L-13 41 L-24 55 L-28 44Z',null,'#70e8ec',1.4);
    line(c,-24,48,-20,36,'#e0fcff',1);
    for(let k=0;k<4;k++)line(c,-26+4*k,62,-23+4*k,58,'#e0b469',1);
  });
  const press=patch(76,120,-40,-87,(c,path,satin)=>{
    const steel=satin(-29,29,['#342b3c','#8c6745','#1e1e2e','#415773','#0a1226','#794339']);
    path('M-4 27 V-60 H4 V27Z',steel,'#130d20',1);
    path('M-29 -77 L-21 -84 H19 L30 -77 V-48 L18 -40 H-16 L-29 -48Z',steel,'#0e1222',2);
    for(let j=0;j<5;j++)line(c,-22+j*10,-75,-22+j*10,-51,'#f18b49',1.4);
    path('M-31 -79 H-18 L-12 -67 V-49 L-16 -44 H-31Z',steel,'#ffc36e',1.4);
    path('M-34 -75 H-28 V-48 H-34Z','#fe623c','#331126',1.4);
    for(let j=0;j<3;j++)line(c,-22,-68+j*7,-16,-65+j*7,'#ffbb5d',2);
    path('M-8 -44 L-6 -54 H9 L13 -40 L6 -33 H-5Z','#29192c','#d29263',1);
    line(c,-3,-45,8,-45,'#fe8139',3);
    for(let j=0;j<7;j++)line(c,-4,23-j*5,4,20-j*5,'#a86f45',1.6);
  });
  // The second shore is built out of the same enamel, worn steel and tin
  // as the Rain District. Composite punched plates only at load time.
  const armoury={
    // Porcelain shrine slab: a heavy shoulder frieze, not a metal boiler.
    tablet:patch(74,84,-37,-44,(c,p,g)=>{
      const stone=g(-34,29,['#1c2234','#636979','#e7d7b4','#889492','#65545b','#21263a']);
      p('M-26 -33L-14 -40L23 -35L32 -21L28 16L0 36L-28 17L-34 -20Z',stone,'#161429',2.5);
      p('M-25 -24L-9 -33L19 -29L24 -18L19 12L1 25L-21 11Z','#22303e','#d5ba85',1.8);
      p('M-15 -19L2 -25L17 -16L12 5L1 17L-12 5Z',stone,'#101e28',2);
      p('M-11 -12L0 -19L13 -10L2 9Z','#151b2b','#ffdea6',1);
      p('M-7 -10L1 -13L9 -8L1 3Z','#50e9ca','#b4fff4');
      p('M-26 -14L-30 -1L-22 3 M13 -35L11 -29L21 -20L19 -13 M16 24L9 16L6 20L12 26',null,'#131426',1.6);
      for(let n=0;n<5;n++)line(c,-19+n*8,-26,-16+n*8,-30,'#ffda8b',1.3);
    }),
    pillar:patch(62,124,-31,-93,(c,p,g)=>{
      p('M-5 -59H5L4 23L0 28L-5 23Z','#2b2335','#c19e60',1.8);
      const s=g(-22,22,['#353445','#b8b39a','#89898a','#e9dab4','#303744']);
      p('M-24 -84L15 -88L23 -77L19 -32L10 -24L-18 -28L-27 -36Z',s,'#0a1223',2.8);
      p('M-20 -84L14 -86L8 -78L-25 -75 M-21 -35H18L10 -26L-16 -30Z','#454158','#211d31',1);
      p('M-12 -76L7 -78L9 -44L0 -36L-13 -43Z','#394453','#1b182c',1.4);
      p('M-10 -72L3 -74L5 -45L-1 -40L-5 -59L1 -64L-9 -62Z','#5ff6cb','#d2ffe8',1);
      p('M-25 -67L-16 -60L-20 -53L-12 -46 M23 -65L9 -57L16 -53L12 -35',null,'#302738',1.8);
      for(let y=-22;y<24;y+=6)line(c,-4,y,4,y-3,'#c49c63',1.28);
    }),
    stack:patch(68,102,-51,-74,(c,p,g)=>{
      for(let j=0;j<2;j++){
        c.save();c.translate(-j*20,j*17);c.rotate(-.23);
        const metal=g(-10,10,['#0b1a27','#934231','#d48747','#492634','#1c2335']);
        p('M-12 -45L-8 -59H9L12 -45L9 10L-11 15Z',metal,'#161225',2);
        for(let n=0;n<6;n++){
          line(c,-7,-35+5*n,7,-35+5*n,'#2a1931',4);
          line(c,-5,-35+5*n,6,-35+5*n,'#ff783d',1.6);
        }
        p('M-12 -55L-5 -59H9L14 -52L9 -48H-9Z','#340f25','#ffa64a',1.7);
        p('M-7 -53L3 -56L10 -53L2 -50Z','#ffeb84');
        c.restore();
      }
    }),
    jet:patch(68,52,-52,-24,(c,p,g)=>{
      p('M-43 -13L-22 -9L-12 -17L14 -7L10 8L-13 13L-26 10L-37 14Z',
        g(-38,9,['#bf651e','#3c1625','#ea863d','#773924','#37223e']),'#141224',2);
      p('M-28 -9L-10 -12L11 -6L-3 1L-19 6Z','#152033','#ffd899',1);
      p('M-23 -6L-10 -10L-4 -7L-16 -3Z M-18 1L2 -5L-11 2Z','#ffbd49');
      p('M-44 -10L-32 -4L-34 9L-44 12Z','#0b1936','#ffbd41',1.7);
      line(c,-41,-6,-40,7,'#fff492',2.6);
    }),
    tank:patch(48,87,-24,-68,(c,p,g)=>{
      p('M-17 -51Q-13 -65 2 -62L18 -54L20 -7L12 10L-9 14L-19 5Z',
        g(-17,18,['#131326','#175163','#72c5c2','#176071','#13232d']),'#09132a',2.4);
      p('M-9 -50Q0 -55 10 -48V-8L-1 1L-10 -5Z','#0e1424','#ce8941',1.4);
      p('M-6 -34L7 -39L6 -9L-3 -5Z','#00c1be','#9dfff3');
      for(const y of [-48,-5])line(c,-19,y,18,y-3,'#f6b25d',2.2);
      for(let j=0;j<7;j++)line(c,6,-45+j*5,10,-45+j*5,'#ffefac',.8);
    }),
    wheel:patch(76,76,-38,-38,(c,p,g)=>{
      const metal=g(-32,33,['#8e4525','#dc8445','#fff6bd','#b47932','#f8e299']);
      p('M0 -36L24 -24L35 0L25 23L0 35L-25 24L-35 0L-24 -24Z',metal,'#161127',2.5);
      p('M0 -30L20 -20L30 0L20 20L0 30L-20 20L-30 0L-20 -20Z','#37203c','#521928',1.8);
      for(let i=0;i<8;i++){
        c.rotate(PI*.25);
        p('M-7 -22L0 -29L7 -22L0 -6Z',metal,'#17102b',1.25);
        line(c,0,-25,0,-20,'#fffcd9',1.3);
      }
      p('M0 -10L10 0L0 10L-10 0Z','#ffab45','#fff7bd',1.7);
    }),
    // Lamellar leaves fold around the drain's centre as it charges.
    leech:patch(88,72,-44,-36,(c,p,g)=>{
      const flesh=g(-33,36,['#101938','#451d54','#b55491','#192240','#451334']);
      p('M-39 -9L-15 -23L4 -22L28 -10L39 1L20 16L-1 24L-24 13Z',flesh,'#070c20',2);
      for(let j=0;j<3;j++){
        c.save();c.translate(j*12,0);
        p('M-30 -15Q-14 -2 -30 13L-21 17Q-5 -4 -19 -20Z',flesh,'#0c1027',1.7);
        p('M-25 -14Q-14 0 -25 12',null,'#ffacc4',1.3);
        c.restore();
      }
      p('M13 -15L35 -23L21 -9L38 0L22 7L36 24L12 15Z','#4c1a44','#e4a0ae',1.5);
      p('M5 -6L17 -12L25 0L13 11L4 5Z','#200b22','#fb7398',2);
      p('M10 -3L14 -6L19 0L14 5Z','#ffc9ba','#ff7292');
    })
  };
  // Lacquered hardware fits the linked wrists. The archer draws from the
  // forward hand to the firing thumb and rolls both recurve tips as it fires.
  const quiver=patch(45,97,-27,-76,(c,p,g)=>{
    for(let j=0;j<4;j++){
      const x=6*j-15,y=-71+6*sin(j*2);
      line(c,x,y,x,-7,'#100f20',4);
      line(c,x,y,x,-7,'#e7c689',1.5);
      p('M'+x+' '+y+'l-4 -2 0 12 4 5 4 -8v-7Z','#f66c46','#3d1328',1);
    }
    p('M-21 -44L10 -46L10 7L-15 12Z',g(-21,8,['#451d29','#c6703a','#35202b']),'#171021',2);
    for(let j=0;j<3;j++)line(c,-18,-42+j*18,10,-43+j*18,'#ffbc61',3);
    p('M-14 -37L5 -33L-4 -19Z','#3f1837','#fceda4',1);
  });
  const bowTip=patch(37,56,-21,-51,(c,p,g)=>{
    p('M-5 1L-2 -13Q5 -28 -16 -35L-10 -49L-9 -40Q17 -30 6 -9L3 2Z',
      g(-12,9,['#731e21','#edb953','#683323','#f8c574','#8f652c']),'#0b1220',2);
    p('M-14 -36L-1 -34L6 -23L2 -19Q3 -30 -14 -36Z','#fd7842','#ffda8f');
    for(let j=0;j<3;j++)line(c,-2,-5-j*4,7,-6-j*4,'#7f2630',2);
  });
  const spear=patch(39,120,-20,-83,(c,p,g)=>{
    p('M-2 30L-3 -52H3L2 30L-1 35Z','#1b2033','#9c9f97',1.4);
    p('M-4 -46L-16 -62L-8 -60L0 -80L8 -61L16 -63L6 -46Z',g(-12,12,['#101627','#a3fcff','#397c86','#173a4b','#ffcc94']),'#111228',2);
    p('M0 -73L3 -55L0 -52L-3 -55Z','#c3fff5');
    for(let j=0;j<4;j++)line(c,-4,j*3-47,4,j*3-48,'#e79863',1.8);
    for(let j=0;j<5;j++)line(c,-3,j*5-7,3,j*5-9,'#65efdd',1.4);
  });
  const wingBlade=patch(38,97,-27,-77,(c,p,g)=>{
    p('M-3 17V-17H3V17Z','#361d30','#f3c280',1.3);
    p('M-8 -12L-21 -63L-8 -51L0 -74L6 -11Z',g(-14,8,['#4c0e3a','#9e2555','#eb799f','#aa164a','#fee6a7']),'#210d26',1.4);
    p('M-16 -52L-6 -33L0 -68L1 -33L-6 -15Z','#f7ddab');
    for(let j=0;j<3;j++)line(c,-8,-11-j*4,6,-10-j*4,'#ffd994',1);
  });
  const silkFan=patch(89,77,-80,-46,(c,p,g)=>{
    for(let j=-3;j<=3;j++){
      c.save();c.rotate(.175*j);
      p('M0 0L-54 -8L-70 -2L-58 10Z',g(-61,0,['#ab194e','#f96c89','#831544','#471c33']),'#120c21',1.9);
      p('M-68 -1L-56 -6L-46 -1L-55 5Z','#f9ab6a','#351127');
      line(c,-57,-2,-7,-1,'#f9db94',1.4);
      c.restore();
    }
  });
  function recurve(c,hand,aim,charge,kick){
    c.save();c.translate(hand.x,hand.y);c.rotate(aim);c.translate(23-kick*4,0);
    const draw=7+charge*19, nock=-draw+kick*14;
    for(const dir of [-1,1]){
      c.save();c.scale(1,dir);
      const a=-.18*charge+.16*kick;
      wear(c,bowTip,0,0,a);
      const tip=-10*cos(a)+48*sin(a);
      line(c,tip,-10*sin(a)-48*cos(a),nock,0,'#fae5c4',1.2);
      c.restore();
    }
    line(c,-21,0,5,0,'#271025',6);
    line(c,-20,-2,4,-2,'#ca8640',2);
    if(kick<.66){
      c.save();c.globalAlpha*=1-clamp(kick*1.4);
      line(c,nock,-1,nock+46,-1,'#fff6d1',1.5);
      line(c,nock+43,-5,nock+52,-1,'#ffaf4d',2.6);
      line(c,nock+43,3,nock+52,-1,'#ffaf4d',2.6);
      glint(c,nock+48,-1,charge,'#ffac55');c.restore();
    }
    c.restore();
  }
  // District insignia are attached to the shoulder pivot, not the screen.
  // The harbour pennant, cable spools and bell clapper keep their inertia
  // when a turn or block interrupts a running stride.
  const pennant=patch(56,48,-47,-8,(c,p,g)=>{
    p('M2 -3L-26 -6L-35 -3L-44 -5L-37 5L-46 16L-19 12L-9 17L3 15Z',
      g(-44,2,['#101b38','#23407a','#1d3566','#0d1730']),'#0b1022',2);
    // Two plain watch bars. No emblem: at street size any curl on a flag
    // that flies on its side turns into somebody's badge.
    p('M-7 -3L-14 -4.4L-14 13L-7 15.6Z M-20 -5.2L-27 -5.6L-27 11.8L-20 12.2Z','#ff8a2e');
    p('M0 -1L-25 -4L-33 0L-39 -2',null,'#8fc4ff',1);
  });
  const ballast=patch(49,69,-24,-40,(c,p,g)=>{
    const edge=g(-19,19,['#9a4225','#f3ae5e','#86462e','#d69b51','#513126']);
    p('M-19 -24L-8 -37H7L18 -24L13 15L0 23L-16 12Z',edge,'#11172c',2);
    p('M-14 -22L0 -31L14 -20L9 9L-1 16L-10 8Z','#101a28','#ffca73',1);
    p('M-10 -16L5 -21L8 -9L-9 -6Z M-6 0L7 -3L0 9Z','#35aba8','#adfff2',1);
    for(let j=0;j<3;j++)line(c,-16,10*j-20,14,10*j-23,'#de8b42',1.2);
  });
  const tokenLeaf=patch(48,26,-24,-13,(c,p,g)=>{
    p('M-22 -8H19L22 -3L18 1L22 5L18 10H-20L-17 3L-22 0Z',
      g(-22,19,['#a2512e','#f5d082','#af6630','#e88835']),'#2a1324',1.8);
    p('M-16 -5H15L17 -2L13 1L16 6H-15L-12 1Z','#8d2922','#f9d98e',1);
    for(let j=0;j<5;j++)line(c,-8+j*4,-4,-9+j*4,5,'#ffe2ab',1.4);
  });
  const crescent=patch(44,46,-22,-23,(c,p,g)=>{
    p('M20 -11Q0 -33 -18 -10L-18 7Q-4 30 18 9Q-2 15 -6 -1Q-2 -14 20 -11Z',
      g(-17,20,['#a75a31','#ffcf84','#9e452a','#ffedc6']),'#142438',1.5);
    p('M2 -3L11 -8L18 -1L12 8Z','#bb313a','#ffdeb2',1);
  });
  function guild(c,e,time,charge,run,fold,lean){
    const k=e.kind;
    if(k==='guard'){
      const tilt=-.17-.21*charge-.11*run+.08*sin(time*4+(e.seed??0));
      c.save();c.translate(-19,-37);c.rotate(tilt);
      line(c,3,13,-4,-39,'#151326',4);line(c,3,13,-4,-39,'#bf7c33',1.6);
      c.translate(-4,-39);c.scale(1-.53*fold,1);
      wear(c,pennant,0,0,-.09-.16*sin(time*4.4)-.15*run);
      c.restore();
    }else if(k==='hunter'){
      c.save();c.translate(-13,-42);c.rotate(.3*charge-.25-.05*run);
      line(c,-9,-1,-24,-36,'#081529',4);
      line(c,-9,-1,-24,-36,'#f4c68b',1.4);
      c.scale(.54,.54);wear(c,ballast,-41,-54,1.17-.52*charge);
      gleam(c,-48,-52,12+22*charge,'#78f9fc');c.restore();
    }else if(k==='reaper'){
      c.save();c.translate(-18,-18);
      c.rotate(-.27+.11*sin(7*time));
      for(let j=0;j<3;j++){
        wear(c,mooringLink,-8-j*5,-10+j*7,j*.6+.7);
      }
      c.scale(.62,.62);wear(c,chainHook,-33,15,run*.6-.25);c.restore();
    }else if(k==='heavy'){
      c.save();c.translate(-18,-43);c.rotate(-.14);
      line(c,0,17,-14,1,'#151126',13);line(c,0,17,-14,1,'#a15c47',7);
      c.scale(.69,.69);wear(c,ballast,-22,-14,.18);
      c.restore();
    }else if(k==='collector'){
      const volley=e.move==='volley'&&e.action==='windup';
      for(let i=0;i<3;i++){
        const angle=time*2.9+i*.91;
        const open=volley?charge:0;
        c.save();c.translate(-19-i*(8+11*open),-54+10*i-22*open+sin(angle)*4);
        c.scale(.72,.72*(.84+.16*sin(angle*2)));
        wear(c,tokenLeaf,0,0,-.48+i*.27+.2*sin(angle));c.restore();
      }
    }else if(k==='ferryman'){
      c.save();c.scale(1-.62*fold,1-.28*fold);
      const lift=run*.12+.16*charge+.04*sin(time*4);
      wear(c,ironMantle,1,-33,lift);
      spin(c,pump,-29,-32,10,time*1.5+charge*2.5);
      if(e.phase>1)gleam(c,-29,-32,9+7*charge,'#48f8ff');
      c.restore();
      c.save();c.translate(-27,-27);c.rotate(-.23);
      c.scale(.68,.68);wear(c,ballast,-10,6,.25*sin(time*2.8));
      c.restore();
      if(charge>.05||e.echo){
        c.save();c.globalAlpha*=e.echo?.88:charge;
        for(let j=0;j<7;j++){
          const u=(time*1.49+j*.39)%1;
          const x=-32-u*26+sin(j+u*5)*6;
          const y=-19-u*64;
          line(c,x,y,x+1,y-6,'#acffff',.9+u);
          gleam(c,x,y,6*(1-u),'#6eedfa');
        }
        c.restore();
      }
    }
  }
  const kilij=patch(56,108,-34,-86,(c,p,g)=>{
    p('M-4 17L-3 -16L3 -16L4 15L0 20Z','#34202b','#ecc778',1.4);
    p('M-4 -12Q-4 -48 -16 -61L-17 -67L-27 -82Q6 -67 6 -11Z',
      g(-26,7,['#fff5cf','#7790a2','#10213c','#66868f','#272130','#ffe897']),'#111225',1.6);
    p('M-26 -81Q5 -64 5 -12L2 -14Q2 -58 -26 -81Z','#f9f5c2','#fba947',1);
    p('M-4 -14L-5 -38L-1 -28L1 -14Z','#986028','#ffcd6b');
    p('M-17 -15L-3 -13L0 -20L4 -14L16 -17L14 -11L2 -7L-2 -7L-17 -10Z',
      g(-16,14,['#814633','#ffefae','#a96734','#ffd88b']),'#241224',1.5);
    for(let j=0;j<5;j++)line(c,-3,4*j-3,3,4*j-5,'#ce845c',1.5);
    line(c,0,-17,0,-11,'#fff7d4',2.1);
  });
  const goldenSpine=patch(96,30,-92,-15,(c,p,g)=>{
    p('M-88 0L-68 -11L-56 -7L-47 -11L0 -5L0 6L-47 11L-55 6L-68 9Z',
      g(-88,2,['#f8b347','#6d381d','#ab6d38','#713825','#f6d18e']),'#130c21',2);
    p('M-80 0L-57 -3L-44 -8L-3 0L-43 7L-59 3Z','#271129','#fee496',1.2);
    p('M-77 0L-50 -2L-40 0L-50 3Z','#ffbe42');
    for(let j=0;j<4;j++)line(c,-19-6*j,-3,-15-6*j,3,'#f9ca83',1.1);
  });
  function newHarness(c,e,t,charge,gait,fold){
    if(e.kind==='emperor'&&(e.phase<3||e.shiftTo!=null)){
      const n=e.phase===1||e.phase===2&&e.shiftTo!=null?4:2;
      for(let j=-n;j<=n;j++){
        const a=.39+j*(.245+.07*charge)+.057*sin(t*3.5+j*.45);
        const shed=e.shiftTo!=null&&(e.phase===3||abs(j)>2)?ease(e.progress):0;
        const k=(1-.15*abs(j/4))*(1-.69*fold)*(1-shed);
        if(k<.01)continue;
        c.save();c.translate(-13-shed*65,-38+40*shed*shed);c.scale(k,k);
        wear(c,goldenSpine,0,0,a);
        gleam(c,-69*cos(a),-69*sin(a),6+9*charge,'#ffb334');c.restore();
      }
    }else if(e.kind==='mantis'){
      for(let j=0;j<2;j++){
        const a=-.48+j*1.2+sin(t*5+j*PI)*.18+charge*.44;
        c.save();c.translate(-10,-33);c.rotate(a);
        line(c,0,0,-31,0,'#080924',12);line(c,0,-2,-31,-2,'#338278',6);
        line(c,-31,0,-43,-22,'#122034',9);line(c,-31,0,-43,-22,'#8be6b4',2);
        wear(c,chainHook,-42,-22,.66-a-1.2*charge);c.restore();
      }
    }else if(e.kind==='janissary'){
      c.save();c.translate(-9,-45);c.rotate(-.17+gait*.19-.28*charge);
      c.scale(.67,.67);wear(c,press,-8,9,-.22);c.restore();
    }
  }
  const duellingEdge=patch(42,105,-20,-83,(c,path,satin)=>{
    path('M-3 18 V-8 H3 V18Z','#221b2b','#c29657',1);
    path('M-3 -11 Q-3 -58 -14 -80 Q-5 -75 -2 -63 Q4 -34 3 -11Z',
      satin(-4,4,['#102738','#5585a6','#c4eaff','#fff5d4']),'#112736',1);
    path('M3 -10 Q3 -64 -13 -79',null,'#89f7ff',1.4);
    line(c,-8,-10,8,-10,'#fbd182',3);
    for(let i=0;i<4;i++)line(c,-2,2+i*4,2,i*4,'#7bc6c8',1);
  });
  const chainHook=patch(54,47,-27,-22,(c,path,satin)=>{
    path('M-22 -5 L2 -7 L21 -16 Q16 17 -13 19 L-2 9 Q9 6 10 -1 L-22 4Z',
      satin(-18,21,['#130d24','#b34057','#fcd9bb','#7f6a95','#ec6080']),'#27122a',1.7);
    path('M-17 -2 L14 -5 Q13 9 -5 14',null,'#ff607e',2);
  });
  // Sample real painted brass, peened steel and lacquer from these crews'
  // own plates. Bake once in the local frame. The high-contrast inlays,
  // lamp cores and the silhouette of every moving part stay intact.
  function glaze(piece,image,x,y,w,h,opacity){
      const c=piece.image.getContext('2d',window.RainPaintOptions);
      c.save();c.globalCompositeOperation='source-atop';c.globalAlpha=opacity;
      c.drawImage(image,x,y,w,h,piece.x,piece.y,piece.w,piece.h);
      c.restore();
    }
  function finishEnamel(){
    function etch(piece,brass,ink){
      const c=piece.image.getContext('2d',window.RainPaintOptions);
      c.save();c.globalCompositeOperation='source-atop';c.lineWidth=.76;
      c.strokeStyle='#150f1ad9';c.stroke(new Path2D(ink));
      c.strokeStyle='#ffedb6d4';c.stroke(new Path2D(brass));
      c.restore();
    }
    for(const piece of [ironMantle,divingCap,imperialVeil,bladeRibbon,cobraHood,tideMask,siegeTube,palaceArm,sunMane,shroud,eclipseBlade,royalPlume,nightPinion,craneHelm,royalWing,coronation,palaceCoat,tideIron,diadem,vertebra,jaw,quill,goldenSpine,kilij,quiver,bowTip,spear,wingBlade,silkFan,pennant,crescent,ballast,tokenLeaf,...Object.values(armoury)]){
      glaze(piece,limbs,649,487,61,48,.23);
      glaze(piece,tools,470,132,129,122,.11);
    }
    glaze(shield,limbs,1485,66,93,165,.24);
    glaze(shield,tools,1414,328,66,184,.13);
    etch(shield,'M-7 -47L0 -47 M12 -43L16 -39 M-13 -35L-9 -39 M-16 21L-16 25 M4 36L7 32 M-9 -1L-7 3',
      'M-10 -42L-13 -38 M11 -37L13 -35 M-17 9L-16 17 M5 29L9 22 M-13 -15L-11 -12');
    glaze(mask,tools,470,132,129,122,.18);
    etch(mask,'M2 2L9 -3L11 -6 M-8 -20L-4 -19 M18 -17L19 -21','M1 0L8 -4 M-15 -14L-13 -11');
    glaze(kettle,limbs,165,62,144,74,.21);
    glaze(indigo,limbs,178,182,140,206,.17);
    glaze(cells,limbs,620,575,73,144,.17);
    glaze(pauldron,limbs,649,487,61,48,.36);
    glaze(pauldron,limbs,1004,509,190,164,.13);
    etch(pauldron,'M-21 -16L-7 -19 M1 -17L5 -16 M20 -8L17 -6 M-14 5L-8 6 M23 9L17 13',
      'M-28 1L-17 4 M-14 2L-4 4 M11 -17L17 -14 M16 -7L10 0 M19 13L23 10');
    glaze(press,limbs,1512,53,78,152,.34);
    glaze(press,limbs,610,489,73,200,.14);
    etch(press,'M-30 -77L-23 -77 M-16 -52L-14 -57 M-8 -81L4 -82 M9 -82L18 -82L24 -77 M26 -71L27 -67 M26 -53L26 -50L16 -44',
      'M-29 -46L-16 -47 M-9 -78L5 -79 M24 -75L25 -55L20 -49 M19 -47L9 -45 M-13 -62L-16 -71');
    glaze(chainHook,tools,1185,506,70,82,.23);
    for(const piece of [...Object.values(helms),...Object.values(hardware),palaceShield]){
      glaze(piece,limbs,649,487,61,48,.26);glaze(piece,tools,470,132,129,122,.12);
    }
  }
  function chain(c,e,hand,hip,lean,time,charge,pose,viewFace,pass,backhand,turning,drop=0,rest=0) {
    const u=e.move==='chain'&&e.action==='attack'?
      ease(e.progress/.18)*(1-ease((e.progress-.58)/.42)):0;
    const len=e.stats.reach*150/e.stats.height;
    const a=cos(lean),b=sin(lean),x=hand.x*a-hand.y*b,y=hand.y*a+hand.x*b;
    const casting=e.move==='chain'&&e.action==='attack';
    const recoilWave=casting?pulse(e.progress,.60,.84,1):0;
    const spiral=e.move==='chain'&&e.action==='windup'?pulse(e.progress,.08,.7,1):0;
    let tipX=mix(x+(18+sin(time*4)*6)*(1-turning)-18*spiral,len-hip.x-12,u);
    let tipY=mix(min(y+45,-hip.y-22)-charge*20-12*spiral,-hip.y-76,u)-19*recoilWave;
    let twist=(1-u)*1.07+.66*recoilWave-.49*spiral;
    // Short attack: the loose hook rolls up with the wrist, snaps out at
    // contact, then falls back in a pendulum. Trace the actual hook, not
    // the guard's straight baton that shares this character's skeleton.
    const close=e.move==='slash'&&(e.action==='attack'||e.action==='windup');
    const pull=close?(e.action==='windup'?ease((e.progress-.21)/.49):
      1-ease((e.progress-.49)/.51)):0;
    if(close){
      const arc=sin(PI*pass),away=backhand?1:-1;
      const follow=e.action==='attack'?pulse(e.progress,.18,.49,1):0;
      const reach=min(e.stats.reach,155)*150/e.stats.height-18-hip.x;
      tipX=mix(tipX,mix(x+6,reach,pass)+23*arc-9*follow,pull);
      tipY=mix(tipY,mix(y+away*30,-hip.y-78,pass)+away*(arc*28-follow*40),pull);
      twist=mix(twist,away*(1.39*(1-pass)-.79*follow),pull);
      if(e.action==='attack'||e.progress>.61)
        traceEdge(c,e,pose,hip,lean,hand,0,viewFace,time,tipX-x,tipY-y);
    }
    // When interrupted, the chain recoils over a few frames rather than
    // teleporting from its farthest extension to the hand.
    if(pose.from&&pose.from.hook){
      const src=pose.from.hook, t=ease((time-pose.from.at)/.109);
      tipX=mix(src.x-hip.x,tipX,t);tipY=mix(src.y-hip.y,tipY,t);
      twist=mix(src.twist,twist,t);
    }
    pose.hook={x:tipX+hip.x,y:tipY+hip.y,twist};
    // Defeated: the hook leaves the hand, drops to the deck with one small
    // hop and the chain goes slack along the ground beside the body.
    const floor=-hip.y-3;
    if(drop){
      tipX=mix(tipX,rest-hip.x,drop*(2-drop));
      tipY=mix(tipY,floor-4,drop*drop)-sin(PI*drop)*12*(1-drop);
      twist=mix(twist,.06,drop);
    }
    c.save();c.rotate(-lean);
    const n=7+Math.round(u*18+pull*3);
    let lx=x,ly=y;
    for(let j=1;j<=n;j++){
      const k=j/n,px=mix(x,tipX,k);
      let py=mix(y,tipY,k)+sin(k*PI)*(13-u*10-pull*10+recoilWave*11*sin(k*turn-8*(e.progress||0)))*(1-drop);
      if(drop&&py>floor)py=mix(py,floor,drop);
      line(c,lx,ly,px,py,'#210c23',4.4);
      line(c,lx,ly,px,py,j%2?'#be394c':'#ffd0bc',j%2?2:1.3);
      lx=px;ly=py;
    }
    wear(c,chainHook,tipX,tipY,twist);
    gleam(c,tipX,tipY,(6+charge*10)*(1-drop),'#ff2846');
    c.restore();
  }
  // Strides are authored in joint space (150 tall). A heavy has longer
  // double support, a runner has a brief aerial phase. Even trades sharing
  // a cloth atlas can have different timing and weight.
  const walks={
    guard:    {span:112,stance:.54, toe:19,swing:20,lean:.075,rise:2.70,roll:.46},
    warden:   {span:101,stance:.59, toe:12,swing: 7,lean:.143,rise:3.50,roll:.37},
    reaper:   {span:117,stance:.52, toe:15,swing:16,lean:.154,rise:2.62,roll:.51,limp:4.5},
    ronin:    {span:131,stance:.46, toe:19,swing:13,lean:.187,rise:2.36,roll:.57},
    viper:    {span:143,stance:.42, toe:23,swing:21,lean:.174,rise:3.17,roll:.68},
    shade:    {span:151,stance:.39, toe:21,swing:23,lean:.213,rise:2.53,roll:.67},
    hunter:   {span: 97,stance:.61, toe:13,swing: 6,lean:.112,rise:1.99,roll:.38},
    engineer: {span:102,stance:.58, toe:15,swing: 8,lean:.108,rise:2.45,roll:.42},
    heavy:    {span: 94,stance:.63, toe:12,swing: 8,lean:.087,rise:3.05,roll:.37},
    collector:{span:119,stance:.52, toe:15,swing:13,lean:.091,rise:2.07,roll:.44},
    ferryman: {span:102,stance:.59, toe:14,swing: 9,lean:.116,rise:3.37,roll:.41},
    // The second shore walks to its own drums: a parade step, a wade, a
    // glide, a stalk on long shins, the slow tread of marble.
    drowned:   {span: 98,stance:.62, toe:19,swing: 9,lean:.135,rise:4.10,roll:.40,limp:3.2},
    palace:    {span:112,stance:.55, toe:25,swing: 9,lean:.02 ,rise:2.10,roll:.30},
    silk:      {span:166,stance:.40, toe:12,swing: 9,lean:.09 ,rise: .80,roll:.62},
    bronze:    {span:104,stance:.58, toe:14,swing: 6,lean:.08 ,rise:2.20,roll:.42},
    sentinel:  {span: 82,stance:.68, toe:10,swing: 5,lean:.03 ,rise:4.40,roll:.26,limp:2.2},
    railhunter:{span:158,stance:.41, toe:22,swing:12,lean:.25 ,rise:2.90,roll:.68},
    brute:     {span:108,stance:.60, toe:17,swing:19,lean:.17 ,rise:4.90,roll:.42,limp:3},
    duelist:   {span:138,stance:.47, toe:12,swing: 7,lean:.02 ,rise:1.30,roll:.50},
    mantis:    {span:156,stance:.43, toe:31,swing: 9,lean:.16 ,rise:4.30,roll:.60},
    immortal:  {span:110,stance:.56, toe:17,swing: 8,lean:.06 ,rise:2.50,roll:.36}
  };
  // ---- Street guilds ------------------------------------------------
  // Twenty trades share one solver. Everything that tells them apart at a
  // glance lives here: girth, dyed cloth and leather, the way they carry
  // a weapon, how they walk, what they do when nobody is looking, and how
  // they go down. Contact frames stay authored in drawFighter.
  // grip/free: resting palm and off hand in torso space. aim: weapon
  // angle, second: off-hand blade. They fade out before a blow is thrown.
  const guilds={
    guard:   {girth:1.13,limb:1.06,head:.98,leather:['#33405c',.35],lean:-.035,grip:[8,-4],aim:.62,free:[13,6],fall:'topple'},
    warden:  {girth:1.24,limb:1.22,head:.94,leather:['#3d5f7e',.75],cloth:['#33506f','#54809b','#31506b','#20364f','#456f8c'],lean:.05,hip:4,grip:[-7,-21],aim:-.62,fall:'kneel'},
    ronin:   {girth:.93,limb:.92,head:1,leather:['#3a4668',.8],cloth:['#40507c','#3a4d7e','#27304f','#5b2230','#2a3152'],lean:.10,hip:5,grip:[-12,-1],aim:4.08,free:[15,-6],fall:'kneel'},
    reaper:  {girth:.9,limb:.8,head:1,leather:['#5d1f31',.85],dark:.35,cloth:['#6d1830','#571327','#3f1021','#2d0c1a','#6a1a2c'],lean:.31,hip:9,grip:[12,13],free:[27,7],fall:'topple'},
    viper:   {girth:1,limb:.98,head:1,leather:['#6b2350',.7],fall:'spin'},
    shade:   {girth:.93,limb:.86,head:1,leather:['#44307a',.85],fall:'veil'},
    hunter:  {girth:.97,limb:.95,head:1,leather:['#23525f',.6],fall:'machine'},
    engineer:{girth:1.06,limb:1.14,head:1,leather:['#7a7434',.75],lean:.13,hip:4,fall:'machine'},
    heavy:   {girth:1.08,limb:1.12,head:1,leather:['#6b4030',.5],lean:.04,grip:[10,-14],aim:5.42,free:[24,4],fall:'machine'},
    drowned: {girth:1.12,limb:1.12,head:1,leather:['#1d6068',.9],lean:.10,hip:3,grip:[-3,1],aim:1.44,free:[25,-6],fall:'drown'},
    palace:  {girth:1.12,limb:1.04,head:1,leather:['#8c2838',.85],lean:-.07,grip:[11,-1],aim:.04,fall:'kneel'},
    silk:    {girth:.86,limb:.78,head:1,leather:['#a83461',.8],lean:-.05,grip:[-17,-22],aim:-1.02,free:[33,-21],second:.72,fall:'veil'},
    bronze:  {girth:1.02,limb:1,head:1,leather:['#8a5a2a',.8],fall:'topple'},
    peacock: {fall:'machine'},leech:{fall:'machine'},drone:{fall:'machine'},
    sentinel:{girth:1.16,limb:1.3,head:1,leather:['#6e7c8c',.9],lean:-.02,grip:[20,-6],aim:6.34,free:[20,10],fall:'crumble'},
    railhunter:{girth:.98,limb:.95,head:1,leather:['#a15c1d',.75],lean:.21,hip:3,grip:[-19,2],aim:3.5,free:[-6,7],second:3.25,fall:'rocket'},
    brute:   {girth:1.2,limb:1.32,head:1,leather:['#8a2f1c',.85],dark:.2,lean:.17,hip:5,grip:[-20,8],aim:4.02,free:[29,9],fall:'machine'},
    duelist: {girth:.9,limb:.9,head:1,leather:['#2b4a9e',.8],lean:-.10,grip:[25,-15],aim:1.18,free:[-20,-31],fall:'kneel'},
    mantis:  {girth:.84,limb:.74,head:1,leather:['#1f7a55',.9],lean:.17,hip:-3,grip:[17,-22],free:[28,-31],fall:'machine'},
    immortal:{girth:1.1,limb:1.08,head:1,leather:['#a87a26',.9],lean:-.05,grip:[7,-7],aim:.30,fall:'sun'}
  };
  // Leather, boots and gloves are dyed once per trade at a third of the
  // atlas size, which is still three times the size of a boot on screen.
  const skinK=.36,skins={};
  let skin=null,girth=1,limbGirth=1,headSize=1;
  function skinOf(kind){
    const g=guilds[kind];
    if(!g?.leather)return null;
    if(skins[kind])return skins[kind];
    const w=Math.round(limbs.width*skinK)||8,h=Math.round(limbs.height*skinK)||8;
    const image=document.createElement('canvas');image.width=w;image.height=h;
    const c=image.getContext('2d',window.RainPaintOptions);
    c.imageSmoothingQuality='high';c.drawImage(limbs,0,0,w,h);
    c.globalCompositeOperation='color';c.globalAlpha=g.leather[1];c.fillStyle=g.leather[0];c.fillRect(0,0,w,h);
    if(g.dark){c.globalCompositeOperation='multiply';c.globalAlpha=g.dark;c.fillStyle='#20202c';c.fillRect(0,0,w,h)}
    c.globalCompositeOperation='destination-in';c.globalAlpha=1;c.drawImage(limbs,0,0,w,h);
    return skins[kind]=image;
  }
  const wardrobe={};
  function cloakOf(kind,rig){
    const g=guilds[kind];
    if(!g?.cloth)return null;
    if(wardrobe[kind])return wardrobe[kind];
    const [x,y,w,h]=rig.chest,out=wardrobe[kind]={chest:rig.chest,tail:rig.tail,flap:rig.flap};
    const tint=(c,paint,w,h)=>{
      const dye=c.createLinearGradient(0,0,0,h);
      g.cloth.forEach((v,i)=>dye.addColorStop([0,.26,.5,.72,1][i],v));
      c.globalCompositeOperation='color';c.globalAlpha=.88;c.fillStyle=dye;c.fillRect(0,0,w,h);
      if(g.dark){c.globalCompositeOperation='multiply';c.globalAlpha=g.dark;c.fillStyle='#1c1824';c.fillRect(0,0,w,h)}
      c.globalCompositeOperation='destination-in';c.globalAlpha=1;paint();
    };
    for(const view of ['side','front']){
      const sheet=out[view]=document.createElement('canvas');sheet.width=w;sheet.height=h;
      const c=sheet.getContext('2d',window.RainPaintOptions);
      const paint=()=>view==='front'?c.drawImage(rig.faceOn,0,0,w,h):c.drawImage(bodies,x,y,w,h,0,0,w,h);
      paint();tint(c,paint,w,h);
    }
    for(const part of ['tail','flap'])if(rig[part]){
      const p=rig[part],sheet=document.createElement('canvas');sheet.width=p.image.width;sheet.height=p.image.height;
      const c=sheet.getContext('2d',window.RainPaintOptions),paint=()=>c.drawImage(p.image,0,0);
      paint();tint(c,paint,sheet.width,sheet.height);
      out[part]={...p,image:sheet};
    }
    return out;
  }
  // Headgear, one silhouette per trade. Drawn in skull space: the neck pin
  // is the origin, the brow sits near y -14 and the face looks along +x.
  const helms={
    warden:patch(70,78,-34,-66,(c,p,g)=>{
      const steel=g(-20,20,['#0d1a2c','#3f617d','#9fc4d4','#33566f','#101c30']);
      const gilt=g(-22,22,['#8a4a22','#ffdf97','#b86f2c','#fff0bd','#8d4a24']);
      p('M-4 -28Q-22 -34 -20 -60Q-9 -46 0 -46Q9 -46 20 -60Q22 -34 4 -28Z',gilt,'#160f22',2);
      p('M-3 -33Q-14 -38 -16 -50M3 -33Q14 -38 16 -50',null,'#fff6d2',1);
      p('M-19 -4L-20 -20Q-14 -31 1 -31Q15 -30 19 -20L21 -6L15 7L3 12L-14 8Z',steel,'#070d1a',2.2);
      p('M0 -30L4 -30L6 10L2 11Z',gilt,'#1b1422',1);
      p('M1 -15L20 -17L20 -11L2 -9Z','#04131f','#0a1420',1.4);
      p('M4 -13.6L20 -15.4V-12.6L4 -11Z','#7dfff4');
      for(let i=0;i<4;i++)line(c,9+i*2.6,-4,8+i*2.4,4,'#061320',1.5);
      p('M-18 -18L-3 -20M-18 -8L-2 -8M-14 5L-2 7',null,'#c8e6ee',.8);
      for(const [x,y] of [[-15,-13],[-6,-14],[-13,-2],[-5,-2]])line(c,x,y,x+1,y,'#ffe6a8',2);
    }),
    reaper:patch(82,74,-52,-52,(c,p,g)=>{
      const hide=g(-40,16,['#0a0712','#3a1326','#170a18','#4c1a2d','#0d0814']);
      p('M-44 -34Q-22 -46 0 -35Q16 -28 20 -12L15 -9L17 4L6 14L-12 16L-24 8Q-20 -10 -30 -20Q-36 -28 -44 -34Z',hide,'#05030a',2.2);
      p('M0 -30Q15 -24 17 -11L13 5L3 9Q-4 -8 0 -30Z','#030106','#7a2036',1.3);
      p('M2 -15L19 -14L18 -9L2 -9Z','#ff2e4e','#38060f',1);
      line(c,5,-12,18,-12,'#ffe0d4',1.5);
      p('M-38 -33Q-18 -38 -4 -29 M-24 -22Q-14 -16 -16 0 M-27 -30Q-12 -28 -9 -10',null,'#a13450',1.1);
      for(let i=0;i<3;i++)p('M'+(-14-i*8)+' '+(-34+i*3)+'l-7 -11 10 6Z','#d13a55','#1c0712',1.1);
      line(c,6,0,12,-1,'#8c2a3e',1.4);line(c,5,4,10,3,'#8c2a3e',1.3);
    }),
    engineer:patch(64,56,-32,-40,(c,p,g)=>{
      const hat=g(-20,20,['#6a4d12','#f2c53d','#ffe889','#c88f1e','#5a3b12']);
      p('M-20 -13Q-21 -33 0 -34Q19 -33 20 -16L28 -12L27 -9L-23 -10Z',hat,'#141019',2);
      p('M-3 -34L4 -34L6 -13H-4Z','#fff0a8','#7a5516',1);
      p('M-18 -16L19 -16',null,'#7a5516',1.4);
      p('M10 -27L20 -25L21 -17L10 -18Z','#2a2530','#f7d27a',1.2);
      p('M18 -24L22 -23V-18L18 -19Z','#fffbe0');
      p('M-14 -9L20 -8L20 1L10 4L-12 2Z','#1b2a2c','#0b1216',1.5);
      for(const x of [6,15]){c.beginPath();c.arc(x,-4,5.2,0,turn);c.fillStyle='#0c1a1f';c.fill();c.lineWidth=1.8;c.strokeStyle='#c98f3e';c.stroke();
        c.beginPath();c.arc(x,-4,3.2,0,turn);c.fillStyle='#4dffd8';c.fill()}
      p('M5 3L18 2L20 9L13 14L5 10Z','#34424a','#0b1118',1.4);
      for(let i=0;i<3;i++)line(c,9+i*3,5,9+i*3,10,'#8bb0a8',1);
    }),
    heavy:patch(74,78,-32,-52,(c,p,g)=>{
      const iron=g(-20,26,['#12141f','#3f4654','#8b8d90','#383c49','#141420']);
      p('M-15 -26L-11 -38L18 -40L26 -28L29 -6L25 12L6 17L-14 10L-18 -8Z',iron,'#07080f',2.6);
      p('M-13 -26L25 -29L26 -23L-15 -20Z','#f2a22d','#1a1118',1.2);
      for(let i=0;i<5;i++)p('M'+(-9+i*8)+' -27l5 -.6 -4 6 -5 .4Z','#17131b');
      p('M3 -18L28 -19L28 -1L22 6L4 5Z','#1c0b0a','#c97b38',1.6);
      for(let i=0;i<4;i++)p('M5 '+(-15+i*5)+'L27 '+(-16+i*5)+'V'+(-13.6+i*5)+'L5 '+(-12.6+i*5)+'Z',i%2?'#ff8b2a':'#ffd36b');
      p('M-12 -34L14 -37M-13 5L4 11L22 8',null,'#c6c9c8',1.1);
      for(const [x,y] of [[-13,-13],[-14,-2],[-9,6],[-4,-14],[-4,4]])line(c,x,y,x+1,y,'#e6b26a',2.2);
    }),
    brute:patch(98,82,-46,-58,(c,p,g)=>{
      const iron=g(-24,26,['#1a0d12','#6b2a1e','#b04a2a','#43181a','#160c12']);
      const horn=g(-40,40,['#2c1a1c','#e9c99a','#8a5a3c','#fff0cf','#6d412c']);
      p('M-8 -26Q-30 -28 -36 -52Q-16 -40 -2 -36Z',horn,'#12090d',2);
      p('M14 -30Q32 -34 36 -56Q46 -34 24 -20Z',horn,'#12090d',2);
      p('M-17 -8L-14 -28L2 -35L20 -31L28 -16L26 6L12 16L-10 12Z',iron,'#0c060a',2.6);
      p('M4 -20L27 -21L25 -13L6 -12Z','#ffcf4a','#3a0f0c',1.4);
      p('M4 -6L27 -7L25 6L12 13L4 7Z','#ff5a1c','#1d0807',1.6);
      for(let i=0;i<4;i++)p('M'+(6+i*5)+' -7l3 9 2 -9Z M'+(8+i*4)+' 11l2 -8 2 7Z','#1d0a0a','#7a2b1a',.7);
      p('M8 -1L24 -2L20 3L10 5Z','#ffe37a');
      p('M-13 -20L2 -28L18 -26M-14 -4L0 -2',null,'#e98253',1.1);
    }),
    drowned:patch(74,74,-36,-50,(c,p,g)=>{
      const brass=g(-24,24,['#4a2a1c','#c98a4a','#ffe3a0','#a8662f','#3c2420']);
      p('M-22 2Q-26 -20 -12 -32Q4 -42 18 -30Q28 -19 23 0L16 9H-16Z',brass,'#0a0d16',2.4);
      p('M-24 2L24 0L26 8L18 14H-20L-26 9Z','#6d4425','#0d0e16',1.8);
      for(let i=0;i<6;i++)line(c,-18+i*7,6,-17+i*7,7,'#ffe9b5',2.6);
      c.beginPath();c.arc(12,-13,12,0,turn);c.fillStyle='#2b1a18';c.fill();c.lineWidth=3;c.strokeStyle='#e4ad62';c.stroke();
      c.beginPath();c.arc(12,-13,8.6,0,turn);c.fillStyle='#18d8c4';c.fill();
      p('M6 -17Q11 -22 17 -19Q12 -19 7 -13Z','#eafff8');
      p('M4 -13H20 M12 -21V-5',null,'#3c2a22',1.6);
      c.beginPath();c.arc(-10,-15,6,0,turn);c.fillStyle='#123a44';c.fill();c.lineWidth=2;c.strokeStyle='#d79a52';c.stroke();
      p('M-2 -36L4 -44L10 -36Z',brass,'#0a0d16',1.4);
      p('M-20 -8Q-26 4 -21 16Q-17 6 -16 -4Z M-12 9Q-14 20 -8 24Q-7 14 -6 9Z','#1f7a58','#08251f',1);
    }),
    duelist:patch(64,64,-34,-46,(c,p,g)=>{
      p('M-17 2Q-23 -20 -7 -29Q10 -34 17 -20L14 -14L-4 -12L-7 4Z',g(-20,14,['#06060f','#2b2a44','#0d0c1a']),'#05050c',1.8);
      p('M-9 -27Q-14 -40 -5 -42Q2 -40 -1 -29Z','#141226','#05050c',1.6);
      p('M-10 -30L0 -32L1 -28L-9 -26Z','#ffd07a','#3b2413',1);
      p('M-4 -16L16 -19L21 -9L14 -6L18 -1L6 1L-3 -6Z',g(-4,20,['#5f7bb0','#f2f7ff','#a8bfe0','#ffffff']),'#0c1228',1.6);
      p('M4 -13L17 -15L15 -11L6 -10Z','#071022');line(c,8,-12,15,-13,'#7fe0ff',1.5);
      p('M-3 -8L5 -3L14 -4 M10 -17L12 -8',null,'#5a78ad',.9);
    }),
    mantis:patch(76,62,-32,-42,(c,p,g)=>{
      const shell=g(-22,28,['#06231c','#1f9a68','#9cf5b8','#14714c','#072a22']);
      p('M-22 -22Q-8 -36 12 -28L36 -8L30 -1L12 6L-4 6L-18 -4Z',shell,'#03130f',2.2);
      p('M-6 -22Q8 -34 20 -20Q18 -6 4 -7Q-6 -10 -6 -22Z','#0b2d10','#bfffb0',1.4);
      p('M-3 -20Q8 -29 16 -19Q13 -10 4 -11Q-2 -13 -3 -20Z','#a7ff3e');
      p('M1 -20Q7 -25 11 -20Q7 -18 3 -15Z','#f6ffd2');
      p('M26 -6L42 -2L31 3L38 9L24 6Z',shell,'#03130f',1.5);
      p('M-19 -20L-6 -28 M-12 -2L8 3L24 -1',null,'#d6ffcf',1);
    }),
    railhunter:patch(80,58,-46,-42,(c,p,g)=>{
      const lac=g(-34,22,['#5d2410','#ff9a2e','#ffe09a','#c4520f','#2a1420']);
      p('M-42 -34L-14 -28Q2 -36 15 -27L23 -15L20 -7L4 -4L-14 2L-22 -10L-40 -15L-26 -19L-43 -24L-25 -27Z',lac,'#130b18',2.2);
      p('M-36 -31L-10 -23L-30 -22 M-34 -16L-14 -13',null,'#2a1420',1.6);
      p('M1 -21L22 -21L25 -13L18 -6L3 -7Z','#15202c','#ffd27a',1.8);
      p('M4 -18L20 -18L22 -13L17 -9L5 -10Z','#ffb21c');p('M7 -17L16 -17L10 -12Z','#fff6c0');
      p('M-2 -4L17 -3L19 5L8 10L-3 6Z','#2b2f3c','#0b0d16',1.5);
      for(let i=0;i<3;i++)line(c,6+i*4,-1,6+i*4,4,'#d98a3a',1.2);
    }),
    bronze:patch(58,86,-30,-70,(c,p,g)=>{
      const steel=g(-18,18,['#3b2417','#c98a3e','#ffeab0','#a5682a','#3b2417']);
      p('M0 -46Q-10 -52 -20 -66Q0 -64 6 -44Z','#d8433a','#1b0a12',1.4);
      p('M-18 -10Q-17 -28 0 -50Q17 -28 19 -10L-18 -8Z',steel,'#120c14',2.2);
      p('M-7 -14Q-6 -30 0 -44M7 -14Q8 -28 2 -44M-13 -13Q-12 -24 -6 -34',null,'#7a4a20',1);
      p('M-20 -13H21V-8H-20Z','#2d4a8c','#ffd98b',1.1);
      p('M15 -20L19 -20L20 2L17 5L14 1Z',steel,'#120c14',1.3);
      p('M-19 -8L2 -8L2 -3L6 10L-6 16L-22 10Z','#5d6472','#0f121c',1.6);
      for(let j=0;j<5;j++)for(let i=0;i<5;i++)line(c,-18+i*4.4+j%2*2,-5+j*4,-16+i*4.4+j%2*2,-4+j*4,'#c5ccd4',1);
    })
  };
  // Hand weapons with their own outline. Tips keep the measured reach of
  // the tool they replace, so every contact point still holds.
  const hardware={
    warden:patch(40,100,-20,-76,(c,p,g)=>{
      const steel=g(-14,14,['#14253a','#7fa8bd','#e8fbff','#486d86','#0f1c2e']);
      p('M-3 20V-40H3V20L0 24Z','#2b2432','#b98a55',1.3);
      for(let i=0;i<5;i++)line(c,-3,17-i*5,3,14-i*5,'#59d8d2',1.4);
      for(const d of [-1,1])p('M0 -36L'+d*15+' -44L'+d*17+' -55L'+d*13+' -66L0 -72Z',steel,'#0a1220',2);
      p('M-5 -38L-6 -68L0 -75L6 -68L5 -38Z',steel,'#0a1220',1.6);
      p('M-3 -44L0 -66L3 -44Z','#6bfff0','#0c3a44',1);
      p('M-7 -40H7V-34H-7Z','#e4b066','#241624',1.2);
    }),
    palace:patch(44,102,-20,-82,(c,p,g)=>{
      const blade=g(-10,14,['#7d8aa0','#ffffff','#b9c9dc','#fff0cf']);
      p('M-3 -8Q-8 -34 2 -52Q10 -66 2 -80Q18 -66 14 -48Q6 -30 5 -8Z',blade,'#1a1222',1.7);
      p('M1 -12Q-2 -34 6 -50Q12 -62 8 -70',null,'#c8923c',1.4);
      p('M-8 -8L8 -9L7 -4L-7 -3Z','#ffcf73','#2a1420',1.2);
      p('M-3 -3H3L4 14Q10 18 7 23Q-1 24 -4 17Z','#a01f38','#ffd38a',1.2);
      p('M4 -11l5 -4 2 5Z','#ffcf73');
    }),
    immortal:patch(54,100,-27,-80,(c,p,g)=>{
      const gilt=g(-20,20,['#7c3d1c','#ffd06a','#fff6c8','#c27a28','#ffe29a']);
      p('M-3 22V-44H3V22L0 26Z','#4d2a66','#f3c069',1.3);
      for(let k=0;k<8;k++){c.save();c.translate(0,-58);c.rotate(k*turn/8);p('M-4 -9L0 -21L4 -9Z',gilt,'#1d1020',1.4);c.restore()}
      c.beginPath();c.arc(0,-58,11,0,turn);c.fillStyle=gilt;c.fill();c.lineWidth=1.8;c.strokeStyle='#1d1020';c.stroke();
      c.beginPath();c.arc(0,-58,6,0,turn);c.fillStyle='#ff8a2a';c.fill();
      c.beginPath();c.arc(0,-58,3.2,0,turn);c.fillStyle='#fff7c9';c.fill();
      p('M-6 -44H6L5 -37H-5Z',gilt,'#1d1020',1.2);
    }),
    duelist:patch(46,108,-22,-86,(c,p,g)=>{
      p('M-2 -10Q-3 -54 -13.5 -80Q-1 -62 2 -34L2.6 -10Z',g(-12,3,['#3c62b0','#ffffff','#a9d6ff','#eaf6ff']),'#0b1430',1.5);
      p('M-1 -14Q-3 -52 -11 -74',null,'#5fb8ff',1.1);
      p('M-9 -7Q0 -16 10 -8Q14 4 5 14L3 11Q9 3 5 -4L-8 -3Z',g(-9,12,['#a86a24','#ffeab0','#c98a35']),'#1c1020',1.3);
      p('M-3 -5H3V16L0 19L-3 16Z','#1d2c63','#ffd68a',1);
    }),
    railhunter:patch(48,88,-22,-60,(c,p,g)=>{
      p('M-5 -6L-9 -28Q-6 -44 12.2 -46Q18 -40 9 -30L7 -6Z',g(-8,14,['#331a20','#d2601a','#ffc35a','#fff3c0']),'#170c16',1.8);
      p('M2 -10L3 -27Q6 -37 13 -43Q12 -34 8 -27L6 -10Z','#fff2b0');
      for(let i=0;i<4;i++)p('M'+(-8+i*.6)+' '+(-12-i*7)+'l-6 -3 6 -4Z','#ffb03a','#2a1318',1);
      p('M-7 -8H8L7 -2H-6Z','#2b2f3c','#ffb65a',1.2);p('M-4 -2H4V20L0 23L-4 20Z','#352030','#d98a3a',1.2);
    }),
    brute:patch(84,120,-44,-87,(c,p,g)=>{
      const iron=g(-34,34,['#170d12','#6b2c20','#2a141a','#92422a','#170d12']);
      p('M-4 27V-52H4V27L0 31Z','#2a1a1c','#a45b34',1.6);
      for(let i=0;i<6;i++)line(c,-4,24-i*6,4,20-i*6,'#e0803c',2);
      p('M-36 -74L-30 -83H18L31 -76V-46L18 -38H-24L-38 -50Z',iron,'#090609',2.8);
      p('M-34 -72L-28 -79L-30 -62L-22 -56L-32 -50Z M-18 -80L-8 -66L-16 -54L-6 -41H-12L-22 -54L-14 -66L-24 -80Z M10 -81L4 -66L14 -58L8 -40H14L20 -58L10 -66L17 -80Z','#ff6a1f','#3a0f0c',1);
      p('M-13 -78L-5 -66L-12 -55 M11 -78L8 -66L16 -58',null,'#ffe27c',1.5);
      p('M22 -74L31 -70V-52L22 -47Z','#ffb13d','#2b0d0c',1.4);
    }),
    rifle:patch(112,40,-54,-20,(c,p,g)=>{
      const metal=c.createLinearGradient(0,-9,0,9);
      ['#f0dca4','#4f7a86','#16323f','#050c14'].forEach((v,i)=>metal.addColorStop(i/3,v));
      p('M-50 -3L-33 -7L-14 -6V7L-24 8L-36 14L-49 15Z','#5b3a26','#0a0d16',1.8);
      p('M-47 1L-34 -3L-20 -2 M-46 9L-36 8',null,'#d39a5c',1.2);
      p('M-18 -8H14L20 -5H34L52 -4V2L34 3L20 6H-6L-18 4Z',metal,'#0a0f1a',1.8);
      line(c,-12,-6,16,-6,'#e2c178',1.3);line(c,2,-1.5,50,-1.5,'#49effd',1.7);
      p('M-9 6L4 6L1 16L-9 15Z',metal,'#0a0f1a',1.4);
      p('M-11 -13H12L15 -11V-8L-11 -8Z','#1c2e3c','#d6a95e',1.2);p('M12 -13.4L18 -14.6V-6.6L12 -7.8Z','#0d1a24','#ffe0a0',1.1);
      line(c,17,-13,17,-8,'#84fff6',1.6);line(c,-4,-8,-4,-6,'#0a0f1a',2);line(c,7,-8,7,-6,'#0a0f1a',2);
      for(let i=0;i<4;i++)p('M'+(24+i*6)+' -7h3v11h-3Z','#c79a54','#0a0f1a',.8);
      p('M49 -7L56 -6V3L49 4Z','#10202c','#7dfff6',1.2);
    }),
    tesla:patch(64,40,-22,-20,(c,p,g)=>{
      p('M-16 -7H8L12 -9V8L-2 8L-4 15H-13L-12 6L-16 3Z',g(-16,12,['#7d5a16','#f0c542','#a87620','#ffe28a']),'#12101a',1.8);
      p('M12 -6H20V5H12Z','#23313a','#0a1016',1.2);
      for(let i=0;i<3;i++){c.beginPath();c.ellipse(17+i*6,-1,2.6,9-i*1.6,0,0,turn);c.lineWidth=2.4;c.strokeStyle='#0b1a1c';c.stroke();c.lineWidth=1.2;c.strokeStyle='#e8a35a';c.stroke()}
      line(c,14,-1,35,-1,'#143033',4);line(c,14,-1,35,-1,'#6dffd9',1.6);
      p('M-8 -5H4V-1H-8Z','#0f2c2e','#6dffd9',.9);
    })
  };
  // Welding arm folded over the mechanic's pack, seen against the sky.
  const torch=patch(30,18,-6,-9,(c,p,g)=>{
    p('M-4 -5H10L13 -3H20V3H13L10 5H-4Z',g(-4,20,['#c48a2a','#ffe08a','#3a3440','#8f98a0']),'#12101a',1.5);
    line(c,20,-2,20,2,'#8bffe9',2);
  });
  const palaceShield=patch(56,108,-28,-54,(c,p,g)=>{
    p('M0 -50Q23 -44 23 -22Q22 20 0 50Q-22 20 -23 -22Q-23 -44 0 -50Z',g(-23,23,['#3f0d20','#a41e38','#e24a45','#8c1630','#34091a']),'#14080f',3);
    p('M0 -45Q18 -40 18 -21Q18 16 0 43Q-18 16 -18 -21Q-18 -40 0 -45Z',null,'#ffd27c',1.8);
    // An upright palace tulip: three petals, a stem, two leaves.
    p('M0 26Q-1 10 0 -4M0 20Q-12 18 -13 4Q-3 8 0 20Q3 8 13 4Q12 18 0 20Z','#2fae92','#0c2a2c',1.2);
    p('M0 -2Q-13 -4 -12 -17L-14 -31Q-7 -27 -5 -21Q-4 -30 0 -36Q4 -30 5 -21Q7 -27 14 -31L12 -17Q13 -4 0 -2Z','#ffe0a0','#5a1c18',1.3);
    p('M0 -5Q-5 -14 0 -30Q5 -14 0 -5Z','#e0703c');
    for(const [x,y] of [[-20,-24],[20,-24],[-17,4],[17,4],[0,-47]])line(c,x,y,x+.6,y,'#fff2c4',2.6);
  });

  // ---- Loose cloth ---------------------------------------------------
  // A strand is a short verlet rope pinned to the body and simulated in
  // street space, so a dash, a blow or a stop drags it for real. Time only
  // moves forward once per frame: a reflection redraws the same rope.
  const wardrobes=new WeakMap();
  const sash={n:0,x:0,y:0,flip:1,scale:1,time:0};
  const nodeX=new Float64Array(16),nodeY=new Float64Array(16);
  function strand(c,e,key,fx,fy,o){
    const {time,flip,scale,air}=sash,n=o.n||7,seg=(o.len||48)/(n-1)*scale;
    let all=wardrobes.get(e);
    if(!all)wardrobes.set(e,all={});
    const rx=(e.x||0)+fx*flip*scale,ry=(e.y||0)-air+fy*scale,floor=o.free||abs(air)>1?1e9:(e.y||0)-1.5;
    let q=all[key];
    if(!q||time<q.time||time-q.time>.25||hypot(rx-q.px[0],ry-q.py[0])>190){
      q=all[key]={time,px:[],py:[],ox:[],oy:[]};
      for(let i=0;i<n;i++){
        q.px[i]=q.ox[i]=rx-flip*i*seg*(o.trail??.45);q.py[i]=q.oy[i]=min(floor,ry+i*seg*(1-(o.trail??.45)));
      }
    }
    // Sewn to a body on the deck, cloth topples over and lies down
    // instead of balancing on its own hem.
    const laid=floor<1e8&&floor-ry<38*scale,topple=laid?-flip*.9:0;
    const span=time-q.time,steps=min(4,Math.ceil(span/.0168)),dt=steps?span/steps:0;
    const {px,py,ox,oy}=q,fromX=px[0],fromY=py[0],g=(laid?1500:o.g??620)*scale,keep=o.keep??.93;
    for(let k=1;k<=steps;k++){
      const u=k/steps;px[0]=fromX+(rx-fromX)*u;py[0]=fromY+(ry-fromY)*u;
      const damp=Math.pow(keep,dt*60);
      for(let i=1;i<n;i++){
        const w=i/(n-1),wind=(o.wind??90)*(sin(time*2.3+i*.8+(e.seed||0)+(o.phase||0))*.7-.35*flip-.25+.6*sin(time*7.1+i*1.3))*w;
        const vx=(px[i]-ox[i])*damp,vy=(py[i]-oy[i])*damp;
        ox[i]=px[i];oy[i]=py[i];
        px[i]+=max(-26,min(26,vx+wind*dt*dt*10))+(topple&&py[i]<floor-9?topple:0);py[i]+=max(-26,min(26,vy+g*dt*dt));
      }
      for(let r=0;r<3;r++)for(let i=1;i<n;i++){
        const dx=px[i]-px[i-1],dy=py[i]-py[i-1],d=max(.01,hypot(dx,dy)),m=(d-seg)/d;
        if(i===1){px[1]-=dx*m;py[1]-=dy*m}
        else{px[i]-=dx*m*.5;py[i]-=dy*m*.5;px[i-1]+=dx*m*.5;py[i-1]+=dy*m*.5}
        // Cloth resists a sharp fold: each joint leans on the one before.
        if(i>1&&!o.chain){const h=o.bend??.045;px[i]=mix(px[i],2*px[i-1]-px[i-2],h);py[i]=mix(py[i],2*py[i-1]-py[i-2],h)}
        if(o.stiff&&i<4){px[i]=mix(px[i],rx+(o.sx*flip)*i*seg,o.stiff);py[i]=mix(py[i],ry+o.sy*i*seg,o.stiff)}
        if(py[i]>floor)py[i]=floor;
      }
    }
    if(!steps){px[0]=rx;py[0]=ry}
    q.time=time;
    // One pass into figure space; everything below only reads it.
    const ex=e.x||0,ey=(e.y||0)-air,ks=flip/scale;
    for(let i=0;i<n;i++){
      const raw=o.chain||i<1||i>n-2;
      nodeX[i]=((raw?px[i]:px[i]*.5+(px[i-1]+px[i+1])*.25)-ex)*ks;
      nodeY[i]=((raw?py[i]:py[i]*.5+(py[i-1]+py[i+1])*.25)-ey)/scale;
    }
    const X=i=>nodeX[i],Y=i=>nodeY[i];
    if(o.chain){
      for(let i=1;i<n;i++){
        const a=X(i-1),b=Y(i-1),dx=X(i)-a,dy=Y(i)-b;
        c.save();c.translate(a+dx*.5,b+dy*.5);c.rotate(atan2(dy,dx));c.scale(hypot(dx,dy)/12,i%2?.75:.4);
        c.drawImage(mooringLink.image,-7,-5,14,11);c.restore();
      }
      return [X(n-1),Y(n-1)];
    }
    if(o.wire){
      c.beginPath();c.moveTo(X(0),Y(0));for(let i=1;i<n;i++)c.lineTo(X(i),Y(i));
      c.lineWidth=(o.w||2)+1.6;c.strokeStyle='#090b16';c.stroke();c.lineWidth=o.w||2;c.strokeStyle=o.fill;c.stroke();
      return [X(n-1),Y(n-1)];
    }
    const w0=o.w||8,taper=o.taper??.55;
    const side=(i,s)=>{
      const a=max(0,i-1),b=min(n-1,i+1),dx=X(b)-X(a),dy=Y(b)-Y(a),d=max(.01,hypot(dx,dy));
      const w=w0*.5*(1-taper*i/(n-1))*(.86+.14*sin(i*1.9+(o.phase||0)))*s;
      return [X(i)-dy/d*w,Y(i)+dx/d*w];
    };
    c.beginPath();
    let p=side(0,1);c.moveTo(p[0],p[1]);
    for(let i=1;i<n;i++){const v=side(i,1);c.quadraticCurveTo(p[0],p[1],(p[0]+v[0])/2,(p[1]+v[1])/2);p=v}
    c.lineTo(p[0],p[1]);
    if(o.fork){const l=n-1;c.lineTo(X(l)*.6+X(l-1)*.4,Y(l)*.6+Y(l-1)*.4)}
    p=side(n-1,-1);c.lineTo(p[0],p[1]);
    for(let i=n-2;i>=0;i--){const v=side(i,-1);c.quadraticCurveTo(p[0],p[1],(p[0]+v[0])/2,(p[1]+v[1])/2);p=v}
    c.lineTo(p[0],p[1]);c.closePath();
    c.lineWidth=2.4;c.strokeStyle=o.ink||'#0c0815';c.stroke();c.fillStyle=o.fill;c.fill();
    c.beginPath();c.moveTo(X(0),Y(0));
    for(let i=1;i<n-1;i++){const a=X(i),b=Y(i);c.quadraticCurveTo(a,b,(a+X(i+1))/2,(b+Y(i+1))/2)}
    c.lineTo(X(n-1),Y(n-1));
    c.lineWidth=o.lw||1.1;c.strokeStyle=o.edge;c.stroke();
    return [X(n-1),Y(n-1)];
  }
  // ---- Authored techniques -------------------------------------------
  // Key poses laid over the shared solver: a loaded frame, the contact and
  // where the body ends up. Palms are in torso space, boots and hips are
  // offsets on the deck, blade angles are in the world. A pose may leave
  // out any joint, the solver then keeps its own.
  const acts={
    bash:   {wind:{lean:-.20,hip:[-13,7],hand:[-20,-12],front:[13,-19],ang:-.5,nod:.16},
             hit:{lean:.46,hip:[25,9],hand:[-17,-6],front:[47,-22],ang:-.9,lead:[40,0,-.1],rear:[-40,-3,.5],nod:-.2},end:{lean:.26,hip:[17,8],front:[36,-16]},plate:20},
    elbow:  {wind:{lean:.24,hip:[7,7],hand:[24,-20],front:[20,-26],nod:-.2},
             hit:{lean:-.42,hip:[-13,8],hand:[-33,-33],front:[8,-20],ang:.4,nod:-.34,rear:[-33,0,0]},end:{lean:-.12,hip:[-6,6]}},
    sweep:  {wind:{lean:.30,hip:[-10,21],hand:[-31,2],front:[20,-19],ang:4.42,nod:-.18,lead:[30,0,0],rear:[-34,0,0]},
             hit:{lean:.50,hip:[12,29],hand:[33,14],front:[-18,-20],ang:7.93,lead:[46,0,-.1],rear:[-31,0,.2],nod:-.3},end:{lean:.30,hip:[9,24],hand:[-8,-12],ang:9.1,front:[-6,-10]}},
    whirl:  {wind:{lean:.2,hip:[-6,17],hand:[-26,-20],front:[22,-30],nod:-.1},
             hit:{lean:.36,hip:[8,20],hand:[33,3],front:[-22,-24]},end:{lean:.1,hip:[3,14],hand:[-20,-26]}},
    kick:   {wind:{lean:-.14,hip:[-5,2],lead:[13,-38,.35],rear:[-5,0,0],front:[17,-20],nod:.1},
             hit:{lean:-.50,hip:[-5,-5],lead:[66,-66,-1.05],rear:[-7,-2,.12],front:[-12,-30],hand:[-20,-20],nod:.36},end:{lean:-.16,hip:[2,0],lead:[36,-22,-.3]}},
    mine:   {wind:{lean:.44,hip:[2,24],front:[30,-2],hand:[-15,-12],lead:[24,0,0],rear:[-31,-3,.6],nod:-.12},
             hit:{lean:.66,hip:[8,33],front:[33,26],hand:[-20,-14],lead:[27,0,0],rear:[-34,-4,.7]},end:{lean:.4,hip:[4,24],front:[30,10]}},
    star:   {wind:{lean:-.28,hip:[-10,6],hand:[-29,-41],front:[25,-30],ang:-1.5,nod:.2},
             hit:{lean:.38,hip:[17,8],hand:[42,-30],front:[-24,-15],ang:1.5,lead:[35,0,0],rear:[-34,-3,.5]},end:{lean:.3,hip:[11,8],hand:[28,2],ang:2.4}},
    coil:   {wind:{lean:.38,hip:[-5,17],hand:[-3,-1],front:[-12,3],ang:4.36,lead:[33,0,0],rear:[-34,0,0],nod:-.27},
             hit:{lean:.46,hip:[27,13],hand:[45,-23],front:[-30,-9],ang:7.86,lead:[50,0,-.05],rear:[-50,-3,.6],nod:-.2},end:{lean:.34,hip:[20,15],hand:[38,-38],ang:7.2,front:[-28,-4],lead:[43,0,0],rear:[-42,-2,.4]}},
    iai:    {wind:{lean:.52,hip:[-10,26],hand:[-7,1],front:[-16,3],ang:4.28,lead:[39,0,0],rear:[-44,0,.1],nod:-.42},
             hit:{lean:.58,hip:[34,21],hand:[47,-19],front:[-33,-13],ang:7.87,lead:[59,0,-.05],rear:[-60,-4,.7],nod:-.36},end:{lean:.40,hip:[25,20],hand:[42,-31],ang:7.5,front:[-31,-8],lead:[53,0,0],rear:[-51,-3,.5]}},
    flurry: {wind:{lean:-.14,hip:[-6,5],hand:[-16,-41],front:[-22,-24],ang:-.75,nod:.08},
             hit:{lean:.36,hip:[18,8],hand:[42,-11],front:[-26,-22],ang:1.95,lead:[38,0,0],rear:[-36,-3,.4]},end:{lean:.24,hip:[12,7],hand:[26,8],ang:2.7}},
    flurry2:{wind:{lean:.3,hip:[2,12],hand:[-14,10],front:[-22,-24],ang:3.6,nod:-.12},
             hit:{lean:.12,hip:[19,2],hand:[41,-34],front:[-26,-16],ang:1.02,lead:[36,0,0],rear:[-34,-5,.5]},end:{lean:-.06,hip:[12,0],hand:[22,-56],ang:.1}},
    flurry3:{wind:{lean:-.2,hip:[-14,9],hand:[-31,-19],front:[24,-27],ang:1.5,nod:.12},
             hit:{lean:.5,hip:[34,13],hand:[47,-20],front:[-33,-24],ang:1.55,lead:[56,0,-.08],rear:[-55,-4,.7],nod:-.28},end:{lean:.36,hip:[24,11],hand:[38,-18],ang:1.6,lead:[50,0,0],rear:[-46,-2,.4]}},
    thrust: {wind:{lean:-.20,hip:[-17,9],hand:[-34,-15],front:[14,-17],ang:1.52,nod:.12,lead:[24,-3,-.15]},
             hit:{lean:.44,hip:[30,12],hand:[46,-20],front:[22,-14],ang:1.56,lead:[52,0,-.05],rear:[-50,-4,.6],nod:-.22},end:{lean:.28,hip:[20,10],hand:[30,-16],ang:1.5},plate:-22},
    crescent:{wind:{lean:-.26,hip:[-10,6],hand:[-26,-47],front:[20,-20],ang:-1.05,nod:.2},
             hit:{lean:.42,hip:[20,10],hand:[41,-9],front:[-14,-18],ang:2.05,lead:[40,0,0],rear:[-38,-3,.5]},end:{lean:.3,hip:[14,10],hand:[22,14],ang:3.0},plate:-14},
    tide:   {wind:{lean:-.16,hip:[-7,3],hand:[2,-55],front:[14,-58],ang:2.9,nod:.24,lead:[24,-10,-.2]},
             hit:{lean:.5,hip:[13,28],hand:[31,-2],front:[34,-20],ang:2.86,lead:[34,0,0],rear:[-36,-3,.6],nod:-.3},end:{lean:.4,hip:[10,24],hand:[28,-3],front:[30,-20],ang:2.88}},
    stomp:  {wind:{lean:.34,hip:[-2,25],hand:[-24,-10],front:[18,4],nod:-.26},
             hit:{lean:.52,hip:[5,36],hand:[20,6],front:[26,18],lead:[36,0,0],rear:[-36,0,0],nod:-.34},end:{lean:.3,hip:[3,22],hand:[8,2],front:[20,10]}},
    charge: {wind:{lean:.42,hip:[-9,18],hand:[-30,2],front:[30,-15],nod:-.36,lead:[30,0,0],rear:[-39,-3,.5]},
             hit:{lean:.68,hip:[13,17],hand:[-29,-8],front:[36,-27],nod:-.42},end:{lean:.4,hip:[8,14]}},
    fan:    {wind:{lean:-.30,hip:[-11,5],hand:[-34,-38],front:[27,-36],ang:-1.7,nod:.2},
             hit:{lean:.34,hip:[16,5],hand:[45,-32],front:[-31,-31],ang:1.35,lead:[34,0,0],rear:[-37,-10,.8]},end:{lean:.1,hip:[8,2],hand:[34,-46],front:[-30,-40],ang:.8}},
    lob:    {wind:{lean:-.3,hip:[-9,9],nod:.3,rear:[-33,0,0]},hit:{lean:-.38,hip:[-12,12],nod:.32,rear:[-34,0,0]},end:{lean:-.14,hip:[-5,6]}},
    reap:   {wind:{lean:-.24,hip:[-9,3],hand:[-10,-58],front:[20,-24],nod:.18},
             hit:{lean:.56,hip:[17,16],hand:[36,6],front:[-18,-16],nod:-.24},end:{lean:.4,hip:[11,14],hand:[10,18]}},
    backstab:{wind:{lean:.1,hip:[-4,12],nod:-.1},hit:{lean:.42,hip:[18,10]},end:{lean:.24,hip:[10,8]}}
  };
  Object.assign(acts,{reply:acts.coil,mend:acts.mine,jetback:undefined,emerge:acts.flurry});
  const joints=['lean','hipX','hipY','handX','handY','frontX','frontY','ang','leadX','leadY','leadP','rearX','rearY','rearP','nod'];
  Object.assign(acts,{
    // A weight picked off the belt and thrown with the whole back.
    hurl:  {wind:{lean:-.34,hip:[-13,8],front:[-24,-44],hand:[14,-6],nod:.26,lead:[31,-9,-.25]},
            hit:{lean:.52,hip:[20,9],front:[49,-26],hand:[-24,-8],nod:-.26,lead:[40,0,0],rear:[-39,-4,.6]},end:{lean:.3,hip:[12,8],front:[30,4],hand:[-10,-6]}},
    // Fold inward behind the sleeves, then be gone.
    vanish:{wind:{lean:.30,hip:[-3,19],hand:[13,-37],front:[17,-40],nod:-.30},
            hit:{lean:.42,hip:[-6,30],hand:[8,-30],front:[11,-32],nod:-.4},end:{lean:.2,hip:[0,12]}},
    // Kneel, plant the tripod with both hands, stamp it home.
    turret:{wind:{lean:.36,hip:[2,25],front:[31,-8],hand:[22,-8],lead:[25,0,0],rear:[-31,-3,.6],nod:-.16},
            hit:{lean:.60,hip:[8,31],front:[37,22],hand:[29,20],lead:[27,0,0],rear:[-34,-4,.7],nod:-.1},end:{lean:.28,hip:[3,14],front:[26,-4]}},
    fury:acts.flurry,fury2:acts.flurry2,fury3:acts.flurry3,double2:acts.flurry2
  });
  const keyed={},held={};
  function readKey(out,k){
    for(const j of joints)out[j]=undefined;
    if(!k)return out;
    out.lean=k.lean;out.nod=k.nod;out.ang=k.ang;
    for(const [n,a] of [['hip',k.hip],['hand',k.hand],['front',k.front]])if(a){out[n+'X']=a[0];out[n+'Y']=a[1]}
    for(const [n,a] of [['lead',k.lead],['rear',k.rear]])if(a){out[n+'X']=a[0];out[n+'Y']=a[1];out[n+'P']=a[2]}
    return out;
  }
  const kA={},kB={},kC={};
  // Returns the weight of the overlay; the pose itself lands in keyed.
  function keyPose(e,p){
    const a=acts[e.tech];
    if(!a||e.boss)return 0;
    const wind=e.action==='windup',hit=e.action==='attack',rest=e.action==='recover';
    if(!wind&&!hit&&!rest)return 0;
    const contact=e.move==='slam'?.28:.18;
    // Load early, hold it, then the last tenth already travels.
    const go=wind?.24*ease((p-.86)/.14)**2:hit?min(1,.24+.76*ease(p/contact)):1;
    const past=hit?ease((p-contact-.16)/.5):rest?1:0;
    readKey(kA,a.wind);readKey(kB,a.hit);readKey(kC,a.end);
    for(const j of joints){
      const u=kA[j],v=kB[j]??u,w=kC[j]??v;
      keyed[j]=v===undefined?undefined:mix(mix(u??v,v,go),w,past);
      held[j]=u!==undefined&&v!==undefined?1:u===undefined?go:1;
    }
    // A slow breath in and a tremor while the blow is held.
    if(wind&&!reducedMotion&&keyed.handX!==undefined){
      const t=ease((p-.4)/.3)*(1-go);keyed.handX+=t*1.1*sin(p*96);keyed.handY-=t*2.4;
    }
    return wind?ease(p/.3):hit?1:1-ease(p/.44);
  }
  // Small lives between fights: what a patrol does while nobody comes.
  function pastime(e,time,k,P){
    const bit=e.bit,t=time-(e.bitAt??0),d=e.bitFor||3,w=k*ease(t/.35)*(1-ease((t-d+.35)/.35));
    if(!bit||w<.01)return;
    const to=(x,y,a=1)=>{P.front.x=mix(P.front.x,x,w*a);P.front.y=mix(P.front.y,y,w*a)};
    const grip=(x,y,a)=>{P.hand.x=mix(P.hand.x,x,w);P.hand.y=mix(P.hand.y,y,w);if(a!=null)P.angle=blendAngle(P.angle,a-P.lean,w)};
    if(bit==='smoke'){const u=(t%2.6)/2.6,m=pulse(u,.05,.22,.62);to(mix(21,18,m),mix(-6,-57,m));P.nod+=w*(.12*m-.10*pulse(u,.62,.75,1))}
    else if(bit==='phone'){to(20,-37);P.nod-=w*.26;P.lean+=w*.06}
    else if(bit==='look'){P.nod+=w*.30*sin(t*1.6);P.neck+=w*.12*sin(t*1.6);to(17,-64,.8*(sin(t*1.6)>.2?1:.5))}
    else if(bit==='stretch'){const u=pulse(t/d,.05,.45,.95);to(mix(10,6,u),mix(-10,-76,u));grip(mix(4,-8,u),mix(2,-74,u),mix(1.1,-.2,u));P.lean-=w*.2*u;P.nod+=w*.3*u;P.hip.y-=w*3*u}
    else if(bit==='tea'){const m=pulse((t%2.2)/2.2,.1,.32,.7);to(mix(24,19,m),mix(-24,-55,m));P.nod+=w*.1*m}
    else if(bit==='kata'){const u=(t%2.4)/2.4,s=ease(u/.45)-ease((u-.55)/.4);grip(mix(-14,34,s),mix(-40,-8,s),mix(-.8,1.75,s));to(mix(8,-20,s),-18);P.lean+=w*(.26*s-.06);P.hip.x+=w*9*s;P.hip.y+=w*(4+5*s)}
    else if(bit==='sharpen'){const s=.5+.5*sin(t*6);grip(9,-7,1.42);to(16+15*s,-15);P.nod-=w*.24;P.lean+=w*.1;P.spark=w*(cos(t*6)>0?1:0)}
    else if(bit==='fix'){to(30,2+2*sin(t*17));P.lean+=w*.42;P.hip.y+=w*19;P.nod-=w*.1;P.spark=w*(sin(t*9)>.2?1:0)}
    else if(bit==='chat'){to(22+5*sin(t*3.1),-20-13*abs(sin(t*2.3)));P.nod+=w*.09*sin(t*5.2);P.lean+=w*.03*sin(t*1.7)}
    else if(bit==='handover'){const u=pulse(t/d,.1,.4,.9);P.lean+=w*.42*u;P.nod-=w*.2*u;to(6,-22);P.hip.y+=w*3*u}
    else if(bit==='radio'){to(3,-61);P.nod+=w*.10;P.neck+=w*.06}
  }
  // One gesture per trade, played while the feet are still.
  function habit(k,g,w,P){
    const {hand,front,hip}=P,tap=abs(sin(g*PI*4)),grip=(x,y,a)=>{hand.x=mix(hand.x,x,w);hand.y=mix(hand.y,y,w);if(a!=null)P.angle+=a*w};
    const free=(x,y)=>{front.x=mix(front.x,x,w);front.y=mix(front.y,y,w)};
    if(k==='guard'){free(25,-9);grip(3,-13,.55+.5*tap);P.nod+=.05*w*tap}
    else if(k==='warden'){grip(4,-16,1.35*tap);hip.y+=2*w;P.nod-=.06*w}
    else if(k==='ronin'){free(17,-66);P.nod-=.16*w}
    else if(k==='reaper'){hand.x+=w*(10+13*cos(g*PI*4));hand.y+=w*(-13+13*sin(g*PI*4));P.nod-=.12*w}
    else if(k==='viper'){P.angle+=turn*ease(g);P.nod+=.1*w}
    else if(k==='shade'){P.nod+=.34*w;P.neck+=.1*w}
    else if(k==='engineer'){free(17,-59);P.nod-=.08*w}
    else if(k==='hunter'||k==='bronze')P.nod+=.17*w*sin(g*PI*2)
    else if(k==='heavy'){hip.y+=5*w;P.lean+=.1*w;P.nod+=.15*w*sin(g*PI*3)}
    else if(k==='brute'){P.lean-=.26*w;free(31,-47);P.nod+=.3*w;hip.y-=2*w}
    else if(k==='drowned'){free(9,-33);P.nod-=.18*w;P.lean+=.05*w}
    else if(k==='palace'){grip(17,-37,0);P.lean-=.03*w;P.nod+=.06*w}
    else if(k==='silk'){P.angle+=turn*ease(g);hip.y-=3*w;free(20,-58);P.nod+=.14*w}
    else if(k==='duelist'){P.angle-=turn*ease(g);grip(26,-28);P.nod+=.08*w}
    else if(k==='mantis'){hand.x+=w*7*sin(g*PI*6);front.x-=w*7*sin(g*PI*6);P.nod+=.28*w*(sin(g*PI*2)>0?1:-1)}
    else if(k==='immortal'){grip(15,-16+16*tap,-.25);P.nod+=.04*w}
    else if(k==='railhunter'){hip.y-=6*w*tap;P.lean+=.07*w}
    else if(k==='sentinel')P.nod+=.2*w*sin(g*PI);
  }
  // Props for those lives: ember, screen, a tulip glass of tea.
  function trinket(c,e,time,hand,lean){
    const bit=e.bit,t=time-(e.bitAt??0),d=e.bitFor||3,w=ease(t/.3)*(1-ease((t-d+.3)/.3));
    if(!bit||w<.02||e.action!=='idle')return;
    c.save();c.globalAlpha*=w;c.translate(hand.x,hand.y);c.rotate(-lean);
    if(bit==='smoke'){
      line(c,2,-1,9,-3,'#efe6d2',1.7);const pull=pulse((t%2.6)/2.6,.05,.22,.62);
      gleam(c,9.5,-3,3+4*pull,'#ff6a22');
      for(let i=0;i<5;i++){const u=(t*.42+i*.2)%1;puff(c,10+6*sin(u*5+i)+u*9,-6-u*46,3+9*u,.30*(1-u)*min(1,u*6),'#aab4c8')}
    }else if(bit==='phone'){
      c.rotate(.35);c.fillStyle='#0a1020';c.fillRect(1,-9,5,11);c.fillStyle='#8fe9ff';c.fillRect(.4,-8,1.6,9);
      gleam(c,-4,-14,17,'#4cc8ff');
    }else if(bit==='tea'){
      c.beginPath();c.moveTo(2,-8);c.quadraticCurveTo(5,-4,3,0);c.lineTo(8,0);c.quadraticCurveTo(6,-4,9,-8);c.closePath();
      c.fillStyle='#c9421a';c.fill();c.strokeStyle='#ffe2b0';c.lineWidth=.9;c.stroke();line(c,1,1,10,1,'#f7d9a0',1.6);
      for(let i=0;i<3;i++){const u=(t*.6+i*.33)%1;puff(c,5+3*sin(u*6+i),-9-u*18,2+4*u,.3*(1-u),'#dfe8f2')}
    }else if(bit==='radio'){
      c.fillStyle='#131826';c.fillRect(-1,-9,5,12);line(c,1,-9,1,-19,'#c8d0da',1.1);
      if(sin(t*12)>0)gleam(c,1,-19,6,'#ff3434');
    }
    c.restore();
  }
  // Smoke, dust and spray are one soft dab in a few colours.
  const dabs=new Map();
  function puff(c,x,y,r,a,color){
    if(a<.01||r<.3)return;
    let image=dabs.get(color);
    if(!image){
      image=document.createElement('canvas');image.width=image.height=64;
      const g=image.getContext('2d',window.RainPaintOptions),s=g.createRadialGradient(32,32,2,32,32,32);
      s.addColorStop(0,color+'ff');s.addColorStop(.45,color+'aa');s.addColorStop(1,color+'00');
      g.fillStyle=s;g.fillRect(0,0,64,64);dabs.set(color,image);
    }
    const o=c.globalAlpha;c.globalAlpha=o*a;c.drawImage(image,x-r,y-r,r*2,r*2);c.globalAlpha=o;
  }
  // A forked current between two points; it takes a new path 24 times a second.
  function arc(c,x,y,xx,yy,seed,time,color,w=1.6){
    const k=Math.floor(time*24)+seed*7.3,n=6;
    for(const [ink,lw] of [[color,w*2.6],['#f6ffff',w*.8]]){
      c.beginPath();c.moveTo(x,y);
      for(let i=1;i<n;i++){const u=i/n,j=9*sin(k*12.9898+i*78.233);c.lineTo(mix(x,xx,u)+j*.55,mix(y,yy,u)+9*sin(k*4.898+i*37.7)*.8)}
      c.lineTo(xx,yy);const o=c.globalAlpha;if(ink===color)c.globalAlpha=o*.55;
      c.lineWidth=lw;c.strokeStyle=ink;c.stroke();c.globalAlpha=o;
    }
  }
  // ---- Going down ------------------------------------------------------
  // The fall itself plays at one speed whatever time the simulation grants;
  // the rest of it is spent lying there, breaking up or drifting away.
  const falls=new WeakMap();
  function contactMark(armored,buckle,uppercut,runner){
    return armored?.594:buckle?.53:uppercut?.565:runner?.487:.506;
  }
  function fallOf(e,time){
    let f=falls.get(e);
    if(!f)falls.set(e,f={});
    const motion=f.motion=window.RainFall?.pose(e);
    const D=e.duration||.79,T=motion?.t??(e.actionTime||(e.progress||0)*D);
    const style=guilds[e.kind]?.fall||'topple',role=e.role||e.kind;
    const weight=role==='heavy'||role==='warden',runner=role==='viper'||role==='shade';
    const heavy=(e.hitCombo===3||e.hitAir)&&!e.hitHigh&&!e.hitRiposte;
    const high=!e.hitPassCut&&(e.hitHigh||e.hitCombo===1&&!e.hitAir)&&!e.hitRiposte;
    const mark=contactMark(weight,role==='heavy'||heavy||e.hitPassCut,high,runner);
    f.flown=motion?.thrown??!!e.fling;
    f.land=e.fling?null:motion?.landed||0;
    f.T=T;f.D=D;f.style=style;
    f.contact=motion?.touch??mark*.79;
    // Map the independent limb beats to actual deck contact. A kneeling
    // fighter used to exhaust the knee bend, return to standing, then tip.
    // Let the bent knee flow into the fall without a second upright pose.
    const u=T/f.contact;
    f.p=clamp(u<1?mark*u:mark+(T-f.contact)/.79);
    const knee=style==='kneel'?.86:style==='drown'?.58:style==='machine'?.37:style==='crumble'?.53:0;
    f.kneel=motion&&!f.flown?knee*pulse(u,.047,.439,.94):0;
    f.broke=-1;
    if(D>.85&&(style==='crumble'||style==='veil'||style==='sun')){
      const start=f.contact*(style==='veil'?.52:style==='sun'?.58:.63);
      f.broke=T-start;
    }
    f.late=motion?1-motion.fade:ease((T-D+.229)/.229);
    return f;
  }
  // One frozen drawing of the figure, cut into bands or masonry.
  let shardSheet=null,shardPen=null;
  const SW=420,SH=300,SK=2;
  function sheetFor(){
    if(!shardSheet){
      shardSheet=document.createElement('canvas');shardSheet.width=SW*SK;shardSheet.height=SH*SK;
      shardPen=shardSheet.getContext('2d',window.RainPaintOptions);
    }
    shardPen.setTransform?.(1,0,0,1,0,0);shardPen.globalAlpha=1;
    shardPen.clearRect(0,0,SW*SK,SH*SK);shardPen.save();
    shardPen.scale(SK,SK);shardPen.translate(SW/2,SH-24);
    return shardPen;
  }
  const crumbs=(()=>{
    // A jittered brick bond: big blocks at the feet, rubble at the crown.
    const out=[],rows=[0,34,66,97,126,152,190,250],r=n=>{const s=sin(n*127.1)*43758.5;return s-Math.floor(s)};
    for(let j=0;j<rows.length-1;j++){
      const cols=j<2?3:4,w=230/cols;
      for(let i=0;i<cols;i++){
        const x=-115+(i+(j%2)*.32)*w,y=-rows[j],h=rows[j+1]-rows[j],k=j*9+i;
        out.push({v:[x-3,y+4,x+w*(.4+.2*r(k)),y+7*r(k+1),x+w+3,y+3,x+w+5*r(k+2),y-h*.6,x+w*.6,y-h-5*r(k+3),x-4*r(k),y-h-3],
          x:x+w/2,y:y-h/2,j,r:r(k+5),s:r(k+7)-.5});
      }
    }
    return out;
  })();
  function shatter(c,e,style,t,dir,time){
    const paint=(dx,dy)=>c.drawImage(shardSheet,-SW/2+dx,-SH+24+dy,SW,SH);
    if(style==='veil'){
      // Unravelled from the hem upward, each band drifting on its own breath.
      const bands=16,u=clamp(t/.95);
      for(let i=0;i<bands;i++){
        const y0=-i*13+4,v=clamp((u*1.5-i/bands*.5));
        const a=1-ease(v);if(a<.01)continue;
        const sway=sin(i*1.7+time*5)*v*20+dir*v*v*(40+i*4),rise=v*v*(26+i*3);
        c.save();c.globalAlpha*=a;c.beginPath();c.rect(-SW/2,y0-13.6-rise,SW,13.9);c.clip();paint(sway,-rise);c.restore();
      }
      return;
    }
    const gold=style==='sun';
    if(t<.5){
      // Light runs along the cracks, on the body only.
      shardPen.save();shardPen.scale(SK,SK);shardPen.translate(SW/2,SH-24);shardPen.globalCompositeOperation='source-atop';
      shardPen.beginPath();for(const {v} of crumbs){shardPen.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)shardPen.lineTo(v[i],v[i+1]);shardPen.closePath()}
      shardPen.globalAlpha=.8*(1-t*2);shardPen.lineWidth=1.5;shardPen.strokeStyle=gold?'#fff0b0':'#7dffe0';shardPen.stroke();shardPen.restore();
    }
    for(const q of crumbs){
      const wait=gold?q.r*.09:(6-q.j)*.045+q.r*.07,s=max(0,t-wait);
      const vx=gold?(q.x*2.1+q.s*120+dir*70):(q.x*.55+q.s*70+dir*46),vy=gold?-(150+q.r*190):-(28+q.r*50);
      let y=vy*s+.5*(gold?460:1350)*s*s;const rest=max(0,-q.y-9*q.r-7);
      let roll=q.s*(gold?9:6)*s;
      if(!gold&&y>rest){y=rest-abs(sin((s)*21))*7*Math.exp(-s*7);roll=q.s*2.4}
      const x=vx*min(s,gold?9:.42);
      c.save();c.globalAlpha*=1-ease(gold?(t-.28)/.6:(t-.72)/.3);
      c.translate(q.x+x,q.y+y);c.rotate(roll);c.translate(-q.x,-q.y);
      c.beginPath();const v=q.v;c.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);c.closePath();
      c.save();c.clip();paint(0,0);c.restore();
      c.restore();
    }
    if(!gold)for(let i=0;i<9;i++){const u=clamp((t-.12-i*.03)/.75);puff(c,(i-4)*24+dir*20,-6-u*(16+i%3*10),12+26*u,.36*(1-u)*min(1,u*8),'#8d95a4')}
    else{gleam(c,0,-78,90*(1-ease(t/.5)),'#ffc84a');for(let i=0;i<14;i++){const u=clamp(t/.9),a=i*2.4;line(c,cos(a)*(20+120*u),-80+sin(a)*(20+100*u)+50*u*u,cos(a)*(30+130*u),-80+sin(a)*(30+108*u)+50*u*u,'#ffe08a',2.4*(1-u))}}
  }
  // Loose parts, sparks and what leaks out, in deck space with +x away
  // from the blow. All of it is a function of time, nothing is stored.
  const bolts=['#ffd27a','#ff9b3c','#7defff'];
  function throwParts(c,e,t,dir,n,from,color,size=5,power=1){
    for(let i=0;i<n;i++){
      const r=abs(sin(i*51.7+(e.seed||0)*3.1)),q=abs(sin(i*17.3+2)),T=t-i*.006;
      if(T<=0)continue;
      const vx=dir*(60+190*r)*power*(i%4===3?-.7:1),vy=-(150+230*q)*power,G=1150;
      const land=(-vy+sqrt(vy*vy+2*G*max(0,from)))/G,s=min(T,land),roll=s*(7+9*r)*(i%2?1:-1);
      const x=vx*s*.8+(T>land?dir*10*(1-Math.exp(-(T-land)*8)):0),y=-from+vy*s+.5*G*s*s;
      c.save();c.translate(x,min(-2,y));c.rotate(roll);
      const k=size*(.6+.8*q);
      c.beginPath();if(i%3===0){c.arc(0,0,k*.7,0,turn)}else{c.moveTo(-k,-k*.4);c.lineTo(k*.5,-k*.6);c.lineTo(k,k*.3);c.lineTo(-k*.5,k*.5);c.closePath()}
      c.fillStyle=color[i%color.length];c.fill();c.lineWidth=1.1;c.strokeStyle='#0a0a14';c.stroke();
      if(i%3===0){c.beginPath();c.arc(0,0,k*.28,0,turn);c.fillStyle='#0a0a14';c.fill()}
      c.restore();
    }
  }
  function sparksFrom(c,x,y,t,dir,n,color,seed=0,g=700){
    for(let i=0;i<n;i++){
      const r=abs(sin(i*33.1+seed)),q=abs(sin(i*71.9+seed*2)),life=.22+.4*r,u=t/life;
      if(u<=0||u>=1)continue;
      const vx=(dir*(.3+r)+(q-.5)*1.1)*250,vy=-(60+280*q);
      const px=x+vx*t,py=min(-1,y+vy*t+.5*g*t*t),w=.026;
      line(c,px,py,px-vx*w,py-(vy+g*t)*w,color,2.2*(1-u));
    }
  }
  function lastWords(c,e,f,time,dir,scale){
    const T=f.T,S=f.land??0,k=e.kind,seed=e.seed||0,h=e.stats?.height||140,fade=1-(f.late||0),down=f.land==null?-1:T-S;
    // dir points away from the attacker, on the screen.
    c.save();
    if(f.style==='machine'||f.style==='rocket'){
      const body=dir*min(70,34+T*60),bodyY=mix(-h*.55,-26,f.motion?.drop??ease(f.p/.5));
      for(let i=0;i<3;i++){const on=sin(time*31+i*2.1+seed)>.1+T*.5;if(on&&fade>.3)arc(c,body*.6+sin(i*4+seed)*34,bodyY-20*cos(i*3),body*.6+sin(i*7+1)*52,bodyY+18*sin(i*5+T*9),i+seed,time,k==='engineer'?'#4dffd8':'#58c8ff',1.5)}
      for(let i=0;i<2;i++){const t=T-.09-i*.21;sparksFrom(c,body*.5+i*9*dir,bodyY,t,dir*(i%2?-1:1),5,bolts[i],seed+i*9)}
      const boom=T-f.contact;
      if(f.land!=null&&boom>0){
        if(boom<.23){gleam(c,body*.7,-24,(k==='brute'||k==='heavy'?57:38)*(1-ease(boom/.23)),k==='engineer'?'#3dffcf':'#ff8a2c')}
        throwParts(c,e,boom,dir,k==='heavy'||k==='brute'?5:3,26,k==='engineer'?['#c89a34','#3c8f80','#8a96a0']:k==='mantis'?['#2ca06e','#a6ffb4','#20303a']:['#8d6a45','#4a5870','#c98a3c'],h>170?5:4);
        for(let i=0;i<4;i++){const u=clamp((boom-i*.053)/.65);puff(c,body*.7+(i-1.5)*12*(1+u)+dir*u*18,-14-u*(46+i%4*16),9+24*u,.36*(1-u)*min(1,u*9)*fade,i%3?'#2a2c38':'#4e5260')}
        if(k==='brute')for(let i=0;i<7;i++){const u=clamp((boom-i*.03)/.67);const x=body*.6+dir*(i-3)*11*u+(i%5-2)*6;gleam(c,x,-8-90*u*(1-u)*(1+i%3*.6),7*(1-u),'#ff6a1c')}
      }
    }else if(f.style==='drown'){
      const body=dir*(20+T*30),y=mix(-h*.6,-20,f.motion?.drop??ease(f.p/.5));
      for(let i=0;i<14;i++){
        const u=((T*1.7+i*.077)%1),a=dir>0?PI-.2-(i%6)*.13:.2+(i%6)*.13,v=(150+(i%5)*30)*(1-T*.5);
        const s=u*.62,x=body+cos(a)*v*s,yy=y-sin(a)*v*s*1.2+430*s*s;
        if(yy<-1&&T<.95)line(c,x,yy,x-cos(a)*6,yy+sin(a)*6-3,i%3?'#7ff2ee':'#e4ffff',2.4*(1-u));
      }
      const pool=f.land==null?0:ease((T-f.contact+.057)/.4);c.save();c.globalAlpha*=.55*fade;c.scale(1,.042);c.beginPath();c.arc(body,-4,86*pool,0,turn);c.fillStyle='#12606c';c.fill();
      // Rings still running outward on the spill, and the sky in it.
      c.strokeStyle='#8ff5ea';for(let i=0;i<3;i++){const u=(T*.9+i/3)%1;c.globalAlpha=fade*pool*.5*(1-u);c.lineWidth=2;c.beginPath();c.arc(body,-4,86*pool*u+.1,0,turn);c.stroke()}
      c.globalAlpha=fade*pool*.35;c.fillStyle='#bffcf3';c.beginPath();c.arc(body-22,-26,30*pool,0,turn);c.fill();c.restore();
      for(let i=0;i<7;i++){const u=(T*.9+i*.17)%1;c.beginPath();c.arc(body+sin(i*9+T*4)*26,y-u*70,(2+i%3)*(1-u*.4),0,turn);c.globalAlpha=fade*(1-u)*.8;c.strokeStyle='#b9fff6';c.lineWidth=1.1;c.stroke()}
    }else if(f.style==='veil'){
      const mist=k==='silk'?'#d13b63':'#6a43b8',t=max(0,T-.1);
      for(let i=0;i<10;i++){const u=clamp((t-i*.035)/.95);puff(c,(i%5-2)*17+dir*u*34,-20-i*12-u*46,10+20*u,.34*(1-u)*min(1,u*7),mist)}
      for(let i=0;i<(k==='silk'?12:8);i++){
        const u=clamp((t-i*.02)/1.05);if(u<=0||u>=1)continue;
        const x=sin(i*3.7+T*4+seed)*(18+34*u)+dir*u*60,y=-24-(i*29%120)-u*62+90*u*u;
        c.save();c.translate(x,y);c.rotate(i+T*(3+i%4));c.scale(1,.35+.65*abs(sin(T*8+i)));
        c.beginPath();c.moveTo(-5,0);c.quadraticCurveTo(0,-5,6,-1);c.quadraticCurveTo(1,4,-5,0);
        c.globalAlpha*=1-u*u;c.fillStyle=k==='silk'?(i%3?'#ff6f8f':'#ffd3a0'):(i%3?'#8a63e0':'#e6d8ff');c.fill();c.restore();
      }
      // The painted face unravels on its collar. Only the early vector
      // costume has a detachable porcelain mask to drop on the boards.
      if(busts[k]){c.restore();return}
      const s=min(T,.46),y=min(-7,-h*.86+max(0,s-.08)**2*1100),hit=max(0,T-.47),a=1-ease((T-f.D+.2)/.2);
      for(const d of [-1,1]){
        c.save();c.globalAlpha*=a;c.translate(10+d*hit*26*(hit<.3?1:.3/hit),y-(hit?max(0,sin(min(1,hit/.24)*PI))*12:0));
        c.rotate(hit?d*min(.9,hit*4):T*1.8*dir);c.beginPath();
        if(d<0)c.rect(-40,-50,40+(hit?0:3),90);else c.rect(0,-50,40,90);c.clip();
        c.scale(.8,.8);wear(c,mask,0,8,0);
        c.restore();
      }
      if(hit>0&&hit<.35)sparksFrom(c,10,-6,hit,0,9,'#f6e6ff',seed);
    }else if(f.style==='kneel'||f.style==='topple'||f.style==='spin'){
      const tint=k==='viper'?'#ff5fb0':k==='reaper'?'#ff3d5c':'#ffc46a';
      if(down>=0){
        const t=T-(f.flown?S:.05);
        sparksFrom(c,dir*20,f.flown?-8:-h*.55,t,dir,f.flown?6:4,tint,seed);
        const thud=T-f.contact;
        for(let i=0;i<8;i++){const u=clamp((thud-i*.012)/.6),d=i%2?1:-1;puff(c,dir*34+d*(16+i*9+34*u),-4-u*(7+i*2),7+15*u,.32*(1-u)*min(1,u*9),'#7f8ba0')}
      }
      if(k==='viper'||k==='reaper')for(let i=0;i<9;i++){const u=clamp((T-i*.03)/.9);if(u<=0||u>=1)continue;const x=dir*(10+70*u)+sin(i*5+T*5)*16,y=-h*.6-30*u+70*u*u+(i%4)*8;c.save();c.translate(x,min(-3,y));c.rotate(i+T*6);c.globalAlpha*=1-u;c.fillStyle=i%2?tint:'#5e1538';c.fillRect(-5,-1.6,10,3.2);c.restore()}
      if(k==='bronze')throwParts(c,e,T-.08,dir,3,h*.6,['#ffcf7a','#ff7a4a'],4,.72);
    }
    c.restore();
  }
  // A hat, a crown: whatever sat on the head goes its own way.
  const droppedHat={ronin:()=>kettle,palace:e=>regalia[e.kind]?.crown,warden:()=>helms.warden};
  function dropHat(c,e,f,dir){
    const p=busts[e.kind]?null:droppedHat[e.kind]?.(e);if(!p)return;
    // Straw sails on the air; a steel helm simply falls off and rings.
    const straw=e.kind==='ronin',G=straw?900:1700,vy=straw?-190:-110;
    const T=max(0,f.T-(f.flown?0:.40*clamp((f.D-.79)/.4))),from=122,land=(-vy+sqrt(vy*vy+2*G*(from-(straw?10:22))))/G,s=min(T,land),u=s/land;
    c.save();c.globalAlpha*=1-(f.late||0);
    c.translate(-dir*(6+96*u),-from+vy*s+.5*G*s*s);
    c.rotate(-dir*u*turn*(e.kind==='ronin'?1:.75)+(T>land?.24*sin((T-land)*16)*Math.exp(-(T-land)*6):0)+(e.kind==='ronin'?0:-dir*PI*.5*u+dir*0));
    c.scale(.95,.95);wear(c,p,2,e.kind==='ronin'?9:14,0);c.restore();
  }
  // Painted busts, one per trade: an open shoulder socket, a head that can
  // be lifted off its collar, a skirt that rests on the hips. Measured in
  // pixels of the art; `arm` is pinned to the shoulder joint of the rig.
  // Until a picture has loaded, the coded coat and helm stand in for it.
  const bustPlan={
    guard:{big:1.2,w:353,h:640,arm:[57,304],box:[145,336,195],jaw:[236,203],neck:[212,200],eye:[284,150],siren:[298,30]},
    viper:{big:1.26,tone:[1.34,1.34],w:334,h:640,arm:[80,293],box:[104,334,200],neck:[226,204],eye:[259,101]},
    shade:{big:1.24,tone:[1.46,1.12],w:319,h:640,arm:[72,307],box:[94,319,197],neck:[192,209],eye:[238,124]},
    hunter:{big:1.2,tone:[1.5,1.24],w:355,h:640,arm:[52,301],box:[102,355,180],jaw:[166,208],neck:[209,204],eye:[334,128]},
    bronze:{w:309,big:1.55,h:640,arm:[51,327],box:[157,282,221],neck:[208,224],eye:[243,157]},
    brute:{w:528,h:640,arm:[124,262],box:[278,432,208],neck:[344,205],eye:[355,147],lamp:[435,328],width:24},
    drowned:{w:375,h:640,arm:[62,298],box:[131,330,179],neck:[232,179],eye:[285,102]},
    duelist:{w:347,h:640,arm:[52,290],box:[128,291,166],neck:[232,157],eye:[259,86]},
    engineer:{w:368,h:640,arm:[65,295],box:[138,307,184],neck:[216,184],eye:[243,115]},
    heavy:{w:536,h:626,arm:[120,261],box:[263,419,191],neck:[329,180],eye:[388,117],lamp:[446,305]},
    immortal:{w:408,h:640,arm:[95,301],box:[165,352,216],neck:[288,208],eye:[296,152]},
    mantis:{w:350,big:2.05,h:640,arm:[88,301],box:[157,336,163],neck:[192,168],eye:[197,109]},
    palace:{tone:[1.36,1.02],w:362,h:640,arm:[92,331],box:[163,286,259],neck:[248,256],eye:[264,213],width:15},
    railhunter:{w:396,big:1.5,h:640,arm:[65,290],box:[152,323,160],neck:[240,160],eye:[272,91]},
    reaper:{w:335,big:1.6,h:640,arm:[72,271],box:[149,299,160],neck:[224,168],eye:[248,101]},
    ronin:{w:382,h:640,arm:[59,282],box:[77,378,136],neck:[240,152],eye:[259,131]},
    sentinel:{tone:[1.24,1.01],w:366,h:640,arm:[70,300],box:[149,310,184],neck:[232,184],eye:[280,104],width:18},
    silk:{w:319,h:640,arm:[72,298],box:[117,283,176],neck:[224,192],eye:[240,104]},
    warden:{w:495,h:640,arm:[92,274],box:[262,406,192],neck:[328,192],eye:[355,131]}
  };
  const busts={},BK=4.2,BS=.142;
  function bakeBust(kind,image){
    const b=bustPlan[kind],s=b.s||BS,q=BK*s,[x0,x1,cut]=b.box;
    const sheet=paint=>{
      const o=document.createElement('canvas');o.width=Math.ceil(b.w*q);o.height=Math.ceil(b.h*q);
      const c=o.getContext('2d',window.RainPaintOptions);c.imageSmoothingQuality='high';c.scale(q,q);paint(c);return o;
    };
    const body=sheet(c=>{c.drawImage(image,0,0,b.w,b.h);c.clearRect(x0,-2,x1-x0,cut+2);if(b.jaw)c.clearRect(b.jaw[0],-2,x1-b.jaw[0],b.jaw[1]+2)});
    // The head keeps a little of the neck below its cut, inside the collar.
    // The street is darker than the easel and a foe stands 130 px tall:
    // lift the paint, and carry the head a size larger so the face reads.
    const lift=(o,k)=>{const c=o.getContext('2d',window.RainPaintOptions);
      c.setTransform(1,0,0,1,0,0);
      const copy=document.createElement('canvas');copy.width=o.width;copy.height=o.height;
      copy.getContext('2d').drawImage(o,0,0);
      c.clearRect(0,0,o.width,o.height);
      if('filter' in c){c.filter=`brightness(${k}) saturate(1.3) contrast(${k>1.3?.94:1.04})`;c.drawImage(copy,0,0);c.filter='none'}
      else{
        // Safari has no canvas filters: add the light, then trim the edge.
        c.drawImage(copy,0,0);c.globalCompositeOperation='lighter';c.globalAlpha=(k-1)*.9;c.drawImage(copy,0,0);
        c.globalAlpha=1;c.globalCompositeOperation='destination-in';c.drawImage(copy,0,0);c.globalCompositeOperation='source-over';
      }
      return o};
    const head=sheet(c=>{c.beginPath();c.rect(x0,0,x1-x0,cut);if(b.jaw)c.rect(b.jaw[0],0,x1-b.jaw[0],b.jaw[1]);c.moveTo(b.neck[0],cut);c.arc(b.neck[0],cut,max(4,min(30,b.neck[0]-x0,x1-b.neck[0])),0,PI);c.clip();c.drawImage(image,0,0,b.w,b.h)});
    busts[kind]={...b,s,body:lift(body,b.tone?.[0]||1.42),head:lift(head,b.tone?.[1]||1.42),big:b.big||1.34,W:Math.ceil(b.w*q),H:Math.ceil(b.h*q),foot:b.h-8,rise:max(-5,min(2,(b.arm[1]-b.h+8)*s+45))};
  }
  const painted=Promise.all(Object.keys(bustPlan).map(async kind=>{
    const image=new Image();
    await load(image,'bust-'+kind);
    bakeBust(kind,image);
  }));
  const bustX=(b,x,width)=>(x-b.arm[0])*b.s-width,bustY=(b,y)=>(y-b.foot)*b.s+10;
  function bustNeck(c,b,width,neck,nod){c.translate(bustX(b,b.neck[0],width),bustY(b,b.neck[1]));c.rotate(neck+nod);c.scale(b.big,b.big)}
  // Keep the collar on the turn axis without flattening a painted chest.
  // The visor and detachable headgear share the exact same transform.
  function bustTurn(c,b,width,turning){
    if(!turning)return;
    c.scale(1-.13*turning,1);
    c.translate(-bustX(b,b.neck[0],width)*turning*turning,0);
  }
  function bustTorso(c,b,width,spine,neck,nod,turning){
    const s=b.s,q=BK*s,left=bustX(b,0,width),top=bustY(b,0),belt=b.h*.70;
    c.save();
    bustTurn(c,b,width,turning);
    const row=Math.round((belt-14)*q),waist=Math.round(belt*q);
    c.drawImage(b.body,0,row,b.W,b.H-row,left,top+row/BK,b.W/BK,(b.H-row)/BK);
    ribcage(c,spine);
    c.drawImage(b.body,0,0,b.W,waist,left,top,b.W/BK,waist/BK);
    bustNeck(c,b,width,neck,nod);
    c.drawImage(b.head,-b.neck[0]*s,-b.neck[1]*s,b.W/BK,b.H/BK);
    c.restore();
  }
  // Where a strand is sewn on: torso points follow the lean, the crown
  // follows the skull. Back cloth is drawn first, the rest over the coat.
  const glow={guard:'#ff9f29',warden:'#6bf5ff',ronin:'#8fe6ff',reaper:'#ff3d5c',viper:'#ff57da',shade:'#a77bff',hunter:'#73f9ff',
    engineer:'#6dffd9',heavy:'#ff8d42',drowned:'#4ff2e0',palace:'#ffcf73',silk:'#ff7d9a',bronze:'#ffb75c',sentinel:'#6dffe0',
    railhunter:'#ffa02e',brute:'#ff5a1c',duelist:'#8fbcff',mantis:'#b4ff5c',immortal:'#ffd65c'};
  const ribbons={
    guard:[['ant',-15,-57,{n:5,len:30,w:1.4,wire:1,fill:'#c9d3de',stiff:.55,sx:-.25,sy:-.96,g:60,free:1}]],
    warden:[0,1,2].map(i=>['cape'+i,-15+i*5,-45+i*2,{n:7,len:80-i*7,w:17,taper:.12,trail:.3,g:760,wind:70,phase:i*1.3,fill:['#142945','#1c3a5e','#25507a'][i],edge:'#e2b565',keep:.9}]),
    ronin:[['sashA',-9,-3,{n:7,len:62,w:9,fill:'#b51f3c',edge:'#ff8a7c',g:430,wind:120}],['sashB',-7,0,{n:6,len:46,w:7,fill:'#7c1330',edge:'#e0605e',g:470,wind:120,phase:2}]],
    reaper:[0,1,2,3].map(i=>['rag'+i,-17+i*4,-46+i*5,{n:7,len:[92,80,86,64][i],w:[15,13,12,11][i],taper:.62,trail:.32,g:560,wind:120,phase:i*2.1,fill:i%2?'#26101d':'#170a15',edge:i%2?'#a83450':'#5a1e34',fork:1}]),
    viper:[['scarfA',-9,-49,{n:9,len:92,w:10,taper:.3,trail:.95,g:210,wind:170,fill:'#d92a63',edge:'#ff9fcb',fork:1}],['scarfB',-9,-46,{n:8,len:70,w:8,taper:.3,trail:.95,g:260,wind:180,phase:2.4,fill:'#8a184d',edge:'#e8659c',fork:1}]],
    shade:[0,1,2].map(i=>['wisp'+i,-7+i*3,-7-i*15,{n:8,len:[78,66,84][i],w:[13,11,9][i],taper:.85,trail:.9,g:120,wind:220,phase:i*2,fill:['#3c2674d0','#55369ed0','#7a55d0c0'][i],edge:'#cbb2ff',ink:'#120a24b0'}]),
    hunter:[['ant',-17,-55,{n:6,len:44,w:1.4,wire:1,fill:'#9ff6ff',stiff:.5,sx:-.35,sy:-.92,g:60,free:1}],['coat',-13,1,{n:6,len:50,w:15,taper:.1,fill:'#123243',edge:'#d6994d',g:760,wind:60}]],
    engineer:[['cabA',-27,-22,{n:7,len:52,w:2.6,wire:1,fill:'#e0a63a',g:640}],['cabB',-24,-8,{n:6,len:40,w:2.2,wire:1,fill:'#4fbfa6',g:640,phase:2}]],
    heavy:[['chain',-24,-18,{n:8,len:66,chain:1,g:900,wind:20}]],
    brute:[['chainA',-27,-34,{n:9,len:84,chain:1,g:900,wind:20}],['chainB',-16,-4,{n:6,len:48,chain:1,g:900,wind:20,phase:2}]],
    drowned:[['weedA',-20,-50,{n:7,len:52,w:7,taper:.7,fill:'#1d6b4c',edge:'#6fd6a0',g:260,wind:130}],['weedB',-12,-54,{coded:1,n:6,len:40,w:5,taper:.7,fill:'#2f8f5c',edge:'#a2f0bc',g:260,wind:140,phase:3}],['hose',-16,-20,{n:7,len:48,w:4,wire:1,fill:'#c07a3c',g:620,phase:1}]],
    palace:[0,1].map(i=>['skirt'+i,-12+i*7,-4,{n:6,len:58-i*5,w:18,taper:0,trail:.2,fill:['#7a1530','#a8223c'][i],edge:'#ffd27c',g:800,wind:50,phase:i*2,keep:.9}]),
    silk:[0,1,2,3].map(i=>['silk'+i,[-8,-6,-12,-3][i],[-42,-6,-30,2][i],{n:9,len:[104,96,88,70][i],w:[10,9,8,8][i],taper:.35,trail:.85,g:150,wind:210,phase:i*1.7,fill:['#e8557c','#ffb98a','#b9234f','#ff8fa8'][i],edge:'#fff0d0',ink:'#3a0c22'}]),
    bronze:[['cloth',-11,0,{n:6,len:48,w:13,taper:.1,fill:'#1f3f86',edge:'#ffd98b',g:700,wind:70}]],
    duelist:[['tail',-8,-77,{coded:1,n:7,len:50,w:8,taper:.8,fill:'#15132c',edge:'#5b74c8',g:420,wind:140}],['coatA',-13,-2,{n:7,len:64,w:14,taper:.15,fill:'#1d3685',edge:'#e9f1ff',g:640,wind:90}],['coatB',-7,-1,{n:6,len:54,w:12,taper:.15,fill:'#2f52b8',edge:'#ffd68a',g:640,wind:90,phase:2}]],
    railhunter:[['scarf',-9,-48,{n:9,len:88,w:10,taper:.25,trail:1,g:150,wind:230,fill:'#e4502a',edge:'#ffd59a',fork:1}]],
    mantis:[['wingA',-13,-42,{n:7,len:80,w:15,taper:.6,trail:.55,fill:'#15614acc',edge:'#b8ffb0',g:380,wind:120}],['wingB',-10,-38,{n:7,len:66,w:12,taper:.6,trail:.55,fill:'#2c9a68b8',edge:'#e2ffd0',g:380,wind:130,phase:2}]],
    immortal:[0,1].map(i=>['robe'+i,-13+i*6,-2,{n:7,len:66-i*8,w:17,taper:.05,trail:.25,fill:['#4a2570','#6d39a0'][i],edge:'#ffd65c',g:720,wind:60,phase:i*2,keep:.9}])
  };
  function trappings(c,e,time,hip,lean,air,viewFace,turning){
    const list=ribbons[e.kind];
    if(!list||e.boss)return;
    // Integrate cloth in world coordinates using the visible facing.
    // A turn moves the attachment across the back, never the free end.
    sash.time=time;sash.air=air;sash.flip=viewFace;sash.scale=(e.stats?.height||150)/150;
    const a=cos(lean),b=sin(lean);
    for(const [key,x,y,o] of list)if(!(o.coded&&busts[e.kind]))strand(c,e,key,hip.x+x*a*(1-turning)-y*b,hip.y+y*a+x*b,o);
    if(e.kind==='hunter'||e.kind==='guard')return;
    if(e.kind==='engineer')welder(c,e,time,hip,lean);
    if(e.kind==='heavy'||e.kind==='brute'){
      // Breath of the furnace: a puff for every step and every threat.
      const hot=e.action==='windup'?1:e.action==='run'?.6:.35,x=hip.x-24*a+74*b,y=hip.y-74*a-24*b;
      for(let i=0;i<4;i++){const u=(time*(.45+.35*hot)+i*.25+(e.seed||0))%1;puff(c,x-u*22-5*sin(i*3),y-u*(38+26*hot),5+15*u,(.22+.24*hot)*(1-u)*min(1,u*7),i%2?'#3a3a46':'#565a68')}
    }
  }
  // A crane arm unfolds from the pack: it works while its owner thinks.
  function welder(c,e,time,hip,lean){
    if(e.action==='dead')return;
    const a=cos(lean),b=sin(lean),seed=e.seed||0,busy=e.action==='windup'?1:e.bit==='fix'||e.tech==='mend'?1:0;
    const ox=hip.x-22*a+58*b,oy=hip.y-58*a-22*b;
    const u=-1.05+.12*sin(time*1.7+seed)-.25*busy,v=.55+.32*sin(time*1.1+seed*2)+.35*busy;
    const x=ox+30*cos(u),y=oy+30*sin(u),xx=x+30*cos(v),yy=y+30*sin(v);
    for(const [p,q,r,s,w] of [[ox,oy,x,y,6],[x,y,xx,yy,4.6]]){line(c,p,q,r,s,'#0b0d16',w+2.4);line(c,p,q,r,s,'#d79c2c',w);line(c,p,q-1.2,r,s-1.2,'#ffe79a',1.2)}
    for(const [p,q] of [[ox,oy],[x,y]]){c.beginPath();c.arc(p,q,4.2,0,turn);c.fillStyle='#2b2f3a';c.fill();c.lineWidth=1.4;c.strokeStyle='#8be6d2';c.stroke()}
    c.save();c.translate(xx,yy);c.rotate(v+.5);wear(c,torch,0,0,0);
    const lit=busy||sin(time*2.3+seed)>.82;
    if(lit){gleam(c,22,0,11+4*sin(time*51),'#4dffd8');for(let i=0;i<4;i++)line(c,21,0,28+8*abs(sin(time*39+i*2)),(i-1.5)*5,'#d8fff4',1.1)}
    c.restore();
  }
  // A defeated fighter lets go. The weapon (or shield) leaves the hand,
  // tumbles in stage space, lands with one small bounce and then lies still
  // on the deck until the body fades. Cache the release pin once so that
  // the falling wrist can no longer pull an airborne blade back towards it.
  const loose={x:0,y:0,angle:0,u:0},looseShield={x:0,y:0,angle:0,u:0},loose2={x:0,y:0,angle:0,u:0};
  function letGo(out,p,from,to,hip,lean,x,y,angle,restX,restY,restAngle,loft,turns,f){
    const u=clamp((p-from)/(to-from)),s=sin(lean),k=cos(lean);
    let wx=hip.x+x*k-y*s,wy=hip.y+x*s+y*k,bearing=angle+lean;
    if(f){
      const key=out===loose?'tool':out===looseShield?'plate':'other';
      if(!f[key]||!u)f[key]={x:wx,y:wy,a:bearing};
      wx=f[key].x;wy=f[key].y;bearing=f[key].a;
      if(key==='tool'&&abs(restX)>26){
        const dir=restX>0?1:-1,room=dir===f.impactSide?frontRoom:rearRoom;
        // The hilt stays inboard when there isn't a full blade of room
        // beyond the head. A long point can hang a little over a lip.
        restX=dir*min(abs(restX),max(14,room-51));
      }
      if(f.arc&&u){
        // On a drum roof the hilt and point land on different tangents.
        // Use the chord of the steel, in the same plane as the boots.
        const k=f.figureScale,span=key==='tool'?68:38;
        const x=(f.skid+restX)*k,l=span*(sin(restAngle)<0?-1:1);
        const h=window.RainFall.bed(f,x)/abs(k);
        const tip=window.RainFall.bed(f,x+l*k)/abs(k);
        restY+=h;
        restAngle+=atan2((tip-h)*(l>0?1:-1),span);
      }
      const delta=atan2(sin(restAngle-bearing),cos(restAngle-bearing));
      if(turns&&(turns*delta>.25||f.touch<.34&&abs(delta)>1.5))turns=0;
      restAngle=bearing+delta;
    }
    const v=clamp((p-to)/.15),skip=sin(PI*v)*(1-v);
    const sx=mix(wx,restX,u*(2-u))+skip*(restX>wx?5:-5);
    const sy=mix(wy,restY,u*u)-loft*4*u*(1-u)-skip*7;
    const a=mix(bearing,restAngle+turn*turns,u)+skip*(turns<0?.2:-.2);
    out.x=(sx-hip.x)*k+(sy-hip.y)*s;out.y=(sy-hip.y)*k-(sx-hip.x)*s;
    out.angle=a-lean;out.u=u;
    return out;
  }
  function drawFighter(c,e,rig,time,charge,kick,recoil,direction,age,air,turning,viewFace,turnAt,target,ledge) {
    const pose=transition(e,time,target),walk=walks[e.kind]||walks[e.role];
    const trade=e.boss?null:guilds[e.kind],bust=trade&&busts[e.kind];
    skin=trade?skinOf(e.kind):null;girth=trade?.girth||1;limbGirth=trade?.limb||1;headSize=trade?.head||1;
    // Fields owned by the simulation's flight step: thrown, down, up again.
    const thrown=e.action==='launch'||e.action==='dead'&&!!e.fling&&!e.boss,walled=e.action==='wall',rising=e.action==='rise',laid=e.action==='down';
    const ruin=e.action==='dead'&&!e.boss?falls.get(e):null;
    const last=ruin?.motion;
    const p=clamp(ruin?.p??(e.progress||0));
    const strike=e.action==='attack', windup=e.action==='windup';
    const run=e.action==='run', recovering=e.action==='recover';
    const slam=e.move==='slam', rush=e.move==='rush'||e.move==='lunge';
    const shot=e.move==='shot'||e.move==='volley'||e.tech==='lob'&&!e.boss;
    const pressSwipe=(e.role||e.kind)==='heavy'&&e.move==='slash';
    const release=slam||e.move==='volley' ? .28 : .18;
    // Anticipation, contact and recovery form one motion across the state
    // boundaries. Let the hand travel a little after the body has planted.
    // A single arc spans windup and attack. Easing twice here left a
    // pause at the boundary followed by a jump on the captain's rush.
    // Capture the actual phase-specific windup so both sides agree.
    if(windup)pose.wind=e.duration||e.stats?.wind;
    const drawAt=shot?.84:e.boss?(rush?.872:.815):rush?.729:slam?.795:pressSwipe?.826:.755;
    const wind=(1-drawAt)*(pose.wind||e.stats?.wind||.55);
    const cut=release*(e.stats?.duration||.28);
    const swing=windup?clamp((p-drawAt)*wind/((1-drawAt)*(wind+cut))):
      strike?clamp((wind+cut*p/release)/(wind+cut)):0;
    // A ground strike accelerates right into contact. Easing out at the
    // bottom used to leave the press parked on the deck before the wave.
    const pass=slam?swing*swing:shot?(strike?ease(p/release):0):
      mix(ease(swing),swing**3*(4-3*swing),e.boss?.53:.35);
    const anticipation=rig.heavy&&slam?ease((p-.13)/(drawAt-.13)):rush?ease(p/.714):ease(p/drawAt);
    const prep=windup?anticipation*(1-pass):strike?1-pass:0;
    const slash=e.move==='slash';
    const pairCut=!e.boss&&(e.tech==='twin'||e.tech==='twin2');
    const holdUntil=rush?(e.move==='lunge'?.74:.84):shot?.38:slam?.49:pairCut?.55:slash?.39:release;
    const releaseHand=q=>1-ease((q-holdUntil)/(1.25-holdUntil));
    const follow=windup?pass:strike?pass*releaseHand(p):recovering?releaseHand(1)*(1-ease(p*1.42)):0;
    const after=strike?pulse(p,release,release+.155,.8):0;
    // Once a strike commits, absorb a glancing hit in the collar and
    // cloth rather than dragging the marked contact away from the hero.
    // A late arrival can still be caught through 59% of a swing and 90%
    // of a charge. Release the grip progressively as those windows close.
    // A full parry enters hurt and keeps the entire recoil.
    const unlock=rush?.77:slash?.56:release+.025;
    const harden=windup?ease((p-drawAt+.225)/.225):
      strike?1-ease((p-unlock)/(rush?.23:.31)):0;
    const transfer=1-harden*(slam||shot?.992:slash?.956:rush?.884:.72);
    const glance=direction*(1-transfer)*pulse(age,0,.054,.144);
    recoil*=transfer;
    const dying=e.action==='dead', stunned=e.action==='hurt';
    // A dropped crate is non-lethal. Absorb the shock, sink onto one knee,
    // cover the temple, then push up before returning to the patrol stance.
    const cargo=e.action==='stunned';
    const sealed=cargo&&(e.role||e.kind)==='collector'&&Number.isFinite(e.sealAt);
    const sealBreak=sealed?pulse(p,.005,.066,.197)-pulse(p,.108,.235,.92):0;
    const echo=(e.role||e.kind)==='ferryman'&&e.echo?ease(1-(e.echo.at-time)/(e.phase===2?.86:.76)):0;
    const shaken=cargo&&e.hitSource!=='cargo'?pulse(age,0,.052,.178):0;
    const burnout=recovering&&e.exhaustAt!=null&&time-e.exhaustAt<e.duration;
    const sinkToKnee=cargo?ease((p-.018)/.164)*(1-ease((p-.589)/.38)):
      burnout?.63*pulse(p,0,.28,.87):0;
    const braceHead=cargo?ease((p-.047)/.166)*(1-ease((p-.54)/.29))*(1-shaken*.41):0;
    const buckleKnee=cargo?pulse(p,.119,.201,.319):0;
    const uncoil=cargo?pulse(p,.512,.685,.882):0;
    const headShake=cargo?pulse(p,.282,.422,.714)*sin(p*PI*9):0;
    const braced=stunned&&e.duration>.4 ? ease((p-.1)/.24)*(1-ease((p-.62)/.38)) : 0;
    const heavy=!cargo&&(e.hitCombo===3||e.hitAir)&&!e.hitHigh&&!e.hitRiposte;
    const uppercut=!cargo&&!e.hitPassCut&&(e.hitHigh||e.hitCombo===1&&!e.hitAir)&&!e.hitRiposte;
    const mobility=suspension[(e.role||e.kind)][0];
    const runner=(e.role||e.kind)==='viper'||(e.role||e.kind)==='shade';
    const armored=(e.role||e.kind)==='heavy'||(e.role||e.kind)==='warden';
    const airborne=air?air/hop(e)*(.35+mobility*.65):0;
    // A rising cut takes the feet out. A downward blow buckles a knee;
    // the shoulders follow the hip over the planted leg. The captain's
    // mass keeps his boots planted until the support finally gives way.
    const buckle=e.boss||(e.role||e.kind)==='heavy'||heavy||e.hitPassCut;
    const groundMark=e.boss?.621:contactMark(armored,buckle,uppercut,runner);
    const prone=laid?1:rising?1-ease((p-.1)/.6):0,backUp=rising?pulse(p,.12,.48,.96):0;
    const fold=dying?ease((p-groundMark+.226)/.351):prone;
    const fall=dying ? ease((p-(e.boss?.17:buckle?.09:.161))/(groundMark-(e.boss?.17:buckle?.09:.161))) : prone;
    const down=dying ? ease((p-(e.boss?.3:buckle?.237:.105))/(groundMark-(e.boss?.3:buckle?.237:.105))) : rising?1-ease((p-.04)/.5):prone;
    const onBack=direction<0?down:0;
    // At the end of a pier the belt catches on the lip. Keep the boots
    // on the timber and let only the unsupported upper body roll over.
    const overhang=ledge?direction*ledge*(rig.heavy?.573:.64)*ease((p-groundMark+.106)/.258):0;
    const rebound=dying ? pulse(p,groundMark,groundMark+.077,groundMark+.185)*(.39+.61*mobility) : laid?pulse(p,0,.14,.38)*.8:0;
    const folding=dying ? pulse(p,.061,buckle?.263:.34,groundMark) : 0;
    const landing=ruin?ruin.T-ruin.contact:age-(dying ? groundMark*(e.duration||.79) : airTime(e)+.012);
    // If hit late in a committed strike, yield into the remaining weight
    // transfer instead of falling a whole step on the first recovery cel.
    const compression=dying||cargo||e.boss||strike||windup?0:
      pulse(landing,-.008,.041,.147)*(recovering?ease((e.actionTime||0)/.081):1);
    const gatherHeel=dying?pulse(p,groundMark-.205,groundMark-.054,groundMark+.104):0;
    const heelTap=dying?pulse(p,groundMark+.024,groundMark+.092,groundMark+.18):0;
    const catchLanding=!stunned&&e.action!=='idle'||!airTime(e)?0:
      pulse(landing,-.024,.015,.099);
    const shock=abs(recoil);
    const force=shock*(uppercut ? .84 : heavy ? 1.16 : 1);
    const throwArm=shock*pulse(age,-.015,.067,.24);
    const drift=direction*airborne;
    const dive=heavy?force*(e.hitAir?1.15:1):0;
    const stagger=dying||stunned||age<.27;
    const catchStep=stagger?pulse(age,.055,e.boss?.13:.099,e.boss?.275:.225):0;
    const staggerWeight=(e.boss&&!stunned&&!dying?.23:1)*transfer;
    // A diagonal impact travels through the clavicles in reverse order
    // on a return cut. The feet remain on the same side as the impulse.
    const across=e.hitCrossCut?(e.hitCombo===1?-1:1)*staggerWeight:0;
    const shear=across*direction*pulse(age,0,.048,.165)*(1-fall);
    const twistBack=across*direction*pulse(age,.038,.117,.249)*(1-fall);
    const damp=staggerWeight*(1-fall)*pulse(age,.075,.145,.275);
    const blockTime=time-(e.guardAt??-1);
    // The shield bearer holds the brace a beat longer so it reads at game scale.
    const block=dying?0:pulse(blockTime,0,.051,(e.role||e.kind)==='warden'?.3:.199);
    const spring=dying?0:pulse(blockTime,.071,.142,.249);
    const lag=stagger?pulse(age,.027,armored?.092:.081,e.hitAir?.21:.159)*staggerWeight:0;
    // A passing cut takes the shoulder across the stance without launching
    // the body. A vertical blow travels down the spine into the back knee.
    const skid=e.hitPassCut?pulse(age,.004,.069,.186)*staggerWeight:0;
    const check=e.hitPassCut?pulse(age,.051,.112,.218)*staggerWeight:0;
    const pressureHit=heavy&&e.hitCombo===3;
    const crush=pressureHit?pulse(age,.011,.086,.249)*(e.hitPlunge?1:.64)*staggerWeight:0;
    const snap=pressureHit?pulse(age,0,.041,.129)*(e.hitPlunge?1:.75)*staggerWeight:0;
    const atlas=rig.heavy?bronze:leather;
    const viper=rig===crew.viper, hunter=rig===crew.hunter,guard=rig===crew.guard;
    const collector=rig===crew.collector,lord=collector||rig.heavy;
    const duellist=(e.role||e.kind)==='ronin',shielded=(e.role||e.kind)==='warden',harrier=(e.role||e.kind)==='reaper';
    const shade=(e.role||e.kind)==='shade';
    // Only the cloth and body dissolve. Keep the silver mask legible
    // against wet signs and let the silhouette come back before release.
    const opacity=c.globalAlpha;
    if(shade){
      const hidden=run?.33:windup?.33*(1-ease(p/.712)):0;
      const elapsed=time-pose.veilAt;
      pose.veil=elapsed>=0&&elapsed<.096?mix(pose.veil,hidden,1-Math.exp(-elapsed*27)):hidden;
      pose.veilAt=time;
      if(strike||dying||stunned||cargo)pose.veil=0;
      c.globalAlpha*=1-pose.veil;
    }
    const coat=outfit(e,rig);
    const uniform=coat?.crown?(uniforms[e.role]||rig):coat||rig;
    // A low stalking gait and a raised sight line read before the tell.
    // Both give the contact pose back to the authored windup early.
    const poise=(e.action==='idle'||run?1:windup?1-ease(p/.61):recovering?ease((p-.29)/.71):0)*(1-turning);
    const stalk=shade?poise:0;
    const serviceCoat=(e.role||e.kind)==='engineer'?poise:0;
    // The rail machines follow a player on a different roof. Drop the
    // hips for a steep overhead track, open the shoulder looking down.
    // Both wrists are still solved from the exact spark origin below.
    let aim=shot?atan2(sin(e.aim||0),cos(e.aim||0)*e.face):0;
    if(shot&&windup){
      // Passing through the sight line can reverse its pitch in a tick.
      // Follow that change over the remaining windup, reaching the frozen
      // target by 84% even on a point-blank jump. Never delay the shot.
      const elapsed=time-pose.sightAt;
      if(p<.84&&elapsed>=0&&elapsed<.096){
        const travel=aim-pose.sight;
        const available=(.84-p)*(e.duration||.74)+elapsed;
        const stride=elapsed*max(15,abs(travel)/available);
        aim=pose.sight+max(-stride,min(stride,travel));
      }
      pose.sight=aim;pose.sightAt=time;
    }
    const focus=hunter&&shot?clamp(prep+follow)*(1-turning):0;
    const liftSight=focus*ease((-aim-.48)/1.03);
    const lowerSight=focus*ease((aim-.22)/.7)*(1-.78*ease((aim-.96)/.6));
    const braceSight=focus*pulse(aim,.08,.49,.87);
    const service=(e.role||e.kind)==='engineer'&&e.patient?.hp>0&&Number.isFinite(e.repairAt)&&(e.action==='idle'||run)?
      pulse(time-e.repairAt,0,.197,.65):0;
    // Settle into a quiet guard once the feet stop. Keep this below
    // the shoulders so it can't be mistaken for a new windup.
    const settled=e.action==='idle'?ease((e.actionTime||0)/.31)*ease((age-.21)/.16):0;
    const cadence=rig.heavy?1.97:collector?2.34:hunter?2.67:viper?4.65:duellist?2.85:3.5;
    const restPhase=time*cadence+(e.seed||0);
    const intake=settled*sin(restPhase),exhale=settled*sin(restPhase-.79);
    const watch=e.watch&&(e.role||e.kind)==='ronin';
    const watchStance=watch?settled:0;
    // Even attacks use the opposite stance. The second edge shares the
    // original lunge and its single contact window, including a parry.
    const alternate=(e.attackNumber||0)>0 && !(e.attackNumber&1);
    const diver=e.kind==='drowned',fan=e.kind==='silk';
    const backhand=alternate&&guard, twin=alternate&&viper&&!diver&&!fan&&!pairCut;
    // A successful counter leaves the guardian staggered for the entire
    // window, including a follow-up hit that replaces hitSource.
    const deflect=lord&&stunned&&e.duration>.4;
    const staggerBack=deflect?pulse(p,.01,.145,.38):0;
    // A beaten boss goes down in beats: the weapon sinks, a knee drops,
    // he hangs there a moment, and only then does the body go over.
    const lastStand=e.boss&&e.action==='dead';
    const kneel=deflect?ease((p-.105)/.273)*(1-ease((p-.614)/.386)):
      lastStand?ease((p-.06)/.15)*(1-ease((p-.31)/.22)):dying&&!e.boss?falls.get(e)?.kneel||0:0;
    const strain=deflect?pulse(p,.376,.49,.69):0;
    const ready=windup?pulse(p,0,.33,drawAt):0;
    // Recover in two beats. The captain has to pull the anchor out of its
    // resting position, while the Collector snaps his cane back to his side.
    const reset=lord&&recovering&&!shot?pulse(p,.01,.246,.64):0;
    const fatigue=lord?((e.phase||1)-1)*.5*(1-prep-follow)*(1-fall):0;
    // Advance the weight before the arm, keep the leading foot planted
    // through the blow, then let the rear shoe catch up on recovery.
    const drive=guard||viper?follow:0;
    const stepIn=lord&&!shot?follow:0;
    const setHeel=lord&&windup&&!shot?pulse(p,.08,.44,.76):0;
    const chamber=windup&&!shot?pulse(p,.05,drawAt*.63,drawAt):0;
    const pivotStep=windup||strike?4*pass*(1-pass):0;
    const retreat=recovering?pulse(p,0,.36,.75):0;
    const gather=lord&&!shot?prep:0;
    const haul=rig.heavy&&slam&&windup?pulse(p,0,.225,.71):0;
    const pull=lord&&rush&&windup?pulse(p,.356,.715,1):0;
    const sink=slam&&strike?pulse(p,.28,.412,.735):0;
    const load=prep*(guard?1:viper?1.18:hunter?.56:0);
    const brace=ready;
    const seed=e.seed||0;
    const travel=e.stridePx??((e.actionTime??time)*abs(e.vx||0));
    const shifting=e.shiftTo!=null&&run;
    const surge=shifting?sin(p*PI):0;
    const slide=surge?pulse(p,.087,.48,.921):0;
    const plant=surge?pulse(p,.03,.155,.36)+pulse(p,.682,.859,1):0;
    const strideLength=walk.span;
    const dashStep=strike&&rush?ease(p/.24)*(1-ease((p-.75)/.22)):0;
    // Integrate the lunge's sine-shaped speed, so the lead foot plants
    // when the body reaches it, even for the captain's faster final phase.
    // stridePx accumulates unsigned travel. Only reverse the fresh delta
    // during a retreat. Reversing the whole odometer swaps both legs.
    const delta=travel-(pose.mileage??0);
    pose.mileage=travel;
    // Start from a heel strike. Preserve which foot was in
    // front before braking, including the mirrored stance after a turn.
    if(run&&!shifting&&turnAt===1&&pose.pace===0&&e.vx&&time-pose.walkAt<.096)
      pose.distance=pose.stanceSide<0?walk.span*e.stats.height/300:0;
    pose.distance=(delta<0?0:pose.distance||0)+(delta<0?travel:delta)*(e.vx*target<0?-1:1);
    let distance=pose.distance;
    if(dashStep){
      const speed=e.move==='lunge'?681:885+46*(e.phase||1);
      const arc=PI*1.1;
      distance=speed*(e.stats?.duration||e.duration||.41)*1.37*(1-cos(min(PI,arc*p)))/arc;
    }
    const local=150/(e.stats?.height||rig.height);
    const step=distance*local/strideLength*turn;
    // A lunge has a single push and a catch. Do not run another pair of
    // steps after the simulation brakes against a successful hit.
    const launch=viper&&strike&&rush?pulse(p,.04,.36,.91):0;
    const catchFoot=viper&&strike&&rush?pulse(p,.49,.79,1):0;
    // An AI stop at an obstacle can clamp speed to zero in a single
    // tick before the run state changes. Settle the weight over a few
    // frames without advancing the gait during the pause.
    let loadStep=clamp(abs(e.vx||0)/min(82,e.stats?.speed||82));
    if(run&&!shifting){
      const elapsed=time-pose.walkAt;
      if(elapsed>=0&&elapsed<.096){
        const range=elapsed*(rig.heavy?10:12);
        loadStep=max(pose.pace-range,min(pose.pace+range,loadStep));
        if(pose.pace===1&&loadStep<1)pose.stanceSide=pose.lead.x<pose.rear.x?-1:1;
      }else pose.stanceSide=1;
      pose.walkAt=time;
      pose.pace=loadStep;
    }else{pose.walkAt=undefined;pose.stanceSide=1}
    const gait=shifting?0:run?ease(loadStep):
      dashStep*(viper?.13:duellist?.23:collector?.62:.71);
    const breath=sin(time*3.4+seed)*1.45*(1-settled)+intake*(hunter?.84:rig.heavy?1.84:1.46);
    const loadPhase=step*2-(walk.stance<.5?1.21:.46);
    const settle=cos(loadPhase);
    const bounce=gait*(walk.rise*settle+.41*cos(2*loadPhase-.3)+1.28);
    const crouch=prep*(rush?16:shot?4:8)+follow*(slam?15:rush?10:3)+compression*(heavy?16:9)
      +brace*5+load*(viper?6:1.5)+drive*(viper?4:6)+haul*14+sink*8+pull*6+surge*17
      +reset*(rig.heavy?7:2)+fatigue*2.4;
    const idleHip=viper?-66:-71;
    const hip={
      x:(2+1.44*sin(step-.41))*gait-(rush?11:5)*prep+follow*(rush?lord?5:12:6)+recoil*6+drift*6+direction*(fall*29+folding*6+lag*6)
        -load*5+drive*(guard?16:-4)-5*gather+(rush?(rig.heavy?0:4):7)*stepIn-staggerBack*9-kneel*8+haul*6-pull*7,
      y:mix(idleHip+bounce+breath+crouch+braced*17+force*(uppercut?-3:3)+dive*11+folding*(buckle?11:4)
          +kneel*(rig.heavy?11:16)+staggerBack*12-strain*2,
        rig.heavy?-30:duellist?-24:collector?-26:-20,fall)-rebound*(rig.heavy?2:4.5)
    };
    if(backhand){
      hip.y+=7*prep-4*follow-5*after;
      hip.x-=4*prep;
    }else if(twin){
      hip.y-=7*prep+4*follow;
      hip.x+=8*prep;
    }
    hip.y-=launch*(twin?10:8)-catchFoot*5;
    if(pairCut){
      hip.x+=(diver?9:18)*follow;
      hip.y+=(e.tech==='twin2'?10*prep-4*follow:5*follow);
    }
    // The two bosses land every step: a short, heavy dip as each boot takes the weight.
    if(e.boss&&gait&&!reducedMotion){
      const tread=max(0,cos(2*loadPhase-.3));
      hip.y+=gait*3.4*tread*tread*tread;
    }
    hip.x+=exhale*(viper?1.96:shielded?1.34:.78);
    hip.y+=settled*(viper?4.5:duellist?1.5:0);
    hip.y+=stalk*(10.6-6.37*gait)+serviceCoat*2;
    hip.x+=7*liftSight-9*lowerSight;
    hip.y+=14*liftSight-2*lowerSight;
    hip.y+=catchLanding*(armored?5.9:runner?4.7:3.2);
    hip.x+=direction*(8*skid-4*check-6*crush);
    hip.x-=direction*25*ledge*fall;
    if(rig.heavy)hip.y-=abs(overhang)*16;
    hip.y+=6*check+crush*10;
    // Struck on the shield: the whole frame is shoved back behind it,
    // sinking over a sliding rear boot, quite unlike a cut that lands.
    const shove=shielded?block:0,shieldSkid=shielded&&!dying?ease(blockTime/.1)*(1-ease((blockTime-.24)/.24)):0;
    hip.x+=4*shear-2*twistBack-5*block+1.5*spring-8*shove-5*shieldSkid;
    hip.y+=2.2*damp+3.2*block+service*5+8*shove+3*shieldSkid;
    // Weight in the walk: the pelvis drops just after each heel lands and
    // recovers before the next one; heavier frames drop further.
    if(gait&&!dying){
      const beat=step/PI-Math.floor(step/PI);
      hip.y+=gait*((e.role||e.kind)==='heavy'?2.9:rig.heavy?2.3:viper?.8:1.5)*pulse(beat,0,.14,.5);
    }
    if(gait&&walk.limp){
      // Uneven weight: one step falls harder than the other.
      const drop=max(0,sin(step))**2;
      hip.y+=gait*walk.limp*drop;hip.x+=gait*walk.limp*.5*drop;
    }
    if(surge){
      hip.y+=plant*5-slide*(collector?14:6);
      hip.x+=slide*(collector?1.5:-2.4);
    }
    if(burnout){
      // Carry the missed jet thrust through the hips, settle into the
      // landing knee and gather before the engine can reignite.
      hip.x+=8*sinkToKnee;
      hip.y=mix(hip.y,-49,sinkToKnee);
    }
    if(cargo){
      hip.x+=direction*(12*sinkToKnee-6*uncoil);
      hip.y=mix(hip.y,-39+4*buckleKnee+sin(p*PI*7)*1.05-4*uncoil,sinkToKnee);
    }
    let lean=(viper ? .135 : .028)+gait*(walk.lean+.022*sin(loadPhase))+surge*.41+prep*(rush ? .24 : shot ? .015 : -.19)+
      follow*(rush ? rig.heavy?.206:collector?.32:.214 : slam ? .49 : shot ? .03 : .3)+recoil*(uppercut?.48:heavy?.24:.31)+
      braced*.38-direction*compression*.13+direction*(lag*.18-dive*.28-(buckle?.31:-.12)*folding)
      +brace*.1+drive*(viper?.048:.112)+after*(shot?-.033:slam?.088:.057)+stepIn*(rush?.108:.04)
      -staggerBack*.2+kneel*(rig.heavy?.245:.274)-strain*.09+haul*.31+pull*(rig.heavy?.22:.146)
      +fatigue*(rig.heavy?.044:.082)-reset*(rig.heavy?.098:.134);
    if(backhand)lean+=.37*prep-.081*follow-.094*after;
    else if(twin)lean-=.24*prep+.084*follow;
    lean+=direction*(.16*skid-.29*check)-direction*(.18*snap+.093*crush);
    lean+=.081*shear-.064*twistBack-.103*block+.04*spring+.118*service+.09*shove;
    lean+=settled*(viper?.045:shielded?.035:collector?-.038:0)+.011*exhale;
    lean+=stalk*.19+serviceCoat*.062;
    if(trade){
      // How this trade carries itself, and a deeper gather before a blow:
      // weight rolls onto the back foot and is gone again at the drop.
      const held=e.action==='idle'||run?1:windup?1-ease(p/.61):recovering?ease((p-.29)/.71):0;
      const bear=held*(1-(e.stance==='shield'?.4:0));
      lean+=bear*(trade.lean||0);hip.y+=bear*(trade.hip||0);
      if(windup&&!acts[e.tech]){
        const deep=pulse(p,.05,.52,drawAt),weighty=(e.role||e.kind)==='heavy';
        lean-=deep*(shot?.05:rush?.09:weighty?.15:.17);
        hip.x-=deep*(shot?1:weighty?10:9);hip.y+=deep*(rush?9:weighty?9:6);
      }else if(strike&&!shot)lean+=pulse(p,release,release+.17,.86)*(slam?.05:.07);
      if(e.stance==='shield'&&poise){lean+=.09*poise;hip.y+=7*poise}
      const mode=e.mode,since=time-(e.modeAt??-9);
      if(mode==='notice'){const s=pulse(since,0,.09,.42);hip.y-=7*s;lean-=.19*s}
      if(e.landAt!=null){const s=(e.landPow||.5)*pulse(time-e.landAt,-.01,.06,.3)*(1-fall);hip.y+=21*s;lean+=.2*s}
      const squat=e.crouchAt!=null?pulse(time-e.crouchAt,0,.12,.19):0;hip.y+=19*squat;lean+=.22*squat;
    }
    lean+=.185*liftSight-.329*lowerSight;
    lean+=direction*catchLanding*(armored?.112:.067);
    if(burnout)lean=mix(lean,.48,sinkToKnee);
    if(cargo)lean=mix(lean,.52+.145*buckleKnee-.165*uncoil+.028*headShake+direction*.26*shaken,sinkToKnee);
    lean=mix(lean,direction*1.574,down)-direction*rebound*.091+overhang;
    if(last){
      // A nonfatal reel springs back to guard. On the final cut the blow
      // passes into a sustained roll rather than resetting the shoulders
      // as the foot comes down. Retain the leading knee's slower buckle.
      const impact=(armored?.17:last.bow?.22:.29)*ease(last.t/.059);
      const tip=ruin.style==='kneel'||armored?last.drop:last.roll;
      const roll=1.569*tip+impact*(1-tip)-last.bounce*(armored?.08:.137)+last.trail*.026;
      lean=mix(lean,direction*roll+overhang,ease(last.t/.119));
    }
    const shoulderY=-35+(bust?bust.rise:0)-force*(uppercut?7:4)+braced*3+compression*4+dive*9;
    const width=bust?.width?bust.width*(1+.13*turning):rig.shoulder*(1+.13*turning)*girth;
    const start=rig.heavy?23:viper?24:19;
    const stride=(sign)=>{
      // During the stance phase the shoe moves backwards by precisely the
      // actor's travel. Return it in an arc once the other foot takes over.
      const raw=step/turn+(sign<0?.5:0);
      const phase=raw-Math.floor(raw),u=clamp((phase-walk.stance)/(1-walk.stance));
      // In stance the heel's velocity exactly cancels world travel. A
      // quintic return preserves that speed on either side of lift-off.
      const cycle=strideLength*(.5*walk.stance-phase+u*u*u*(10+u*(6*u-15)));
      const carry=sin(u*PI)**2;
      const swing=gait*carry*(1.24-.55*u);
      // Heavy footwear rolls off late and low. Runners drive through a
      // longer toe lever. A retreat traverses this curve in reverse.
      const heel=rig.heavy?.096:viper?.163:.123;
      const toe=walk.roll*(rig.heavy?.35:viper?.41:.43);
      const stance=phase/walk.stance;
      const tip=gait*(u===0
        ?toe*ease((stance-.51)/.49)-heel*(1-ease(stance/.27))
        :toe*(1-ease(u/.61))+walk.roll*.75*pulse(u,0,.34,.71)-heel*ease((u-.57)/.31));
      const stepBack=sign===direction;
      // A parried captain folds onto a planted leg. Only the unloaded
      // boot leaves the floor as the pelvis gives under the armour.
      const lift=stepBack ? lag*11+airborne*9+dive*3 : (deflect?0:shock*3)+folding*(buckle?2:16)+airborne*15;
      const push=stepBack ? lag*12+compression*8+catchStep*8*staggerWeight : -shock*2-airborne*10;
      const footX=sign>0?13*load+25*drive+gather*8+stepIn*18+kneel*8+surge*18:-6*load+drive*6-gather*7-kneel*24-staggerBack*10-surge*23;
      return {
        x:mix(mix(sign*pose.stanceSide*(start+crouch*.32),cycle,gait)+direction*push+footX,
          hip.x-direction*((stepBack?36:57)-rebound*8),fall),
        y:-(rig.heavy?12:10)-swing*walk.toe-lift-rebound*(stepBack?3:11)-(sign>0?setHeel*11:stepIn*3+surge*5),
        pitch:tip+(stepBack ? -.17 : .27)*shock-fall*.93+drift*.38+(sign>0?-.18*setHeel:.18*stepIn+.18*kneel+.35*surge)
      };
    };
    if(cargo)scuff(c,direction,(p-.167)*(e.duration||1.3),.75);
    else if(!e.boss||dying)scuff(c,direction,landing,dying ? 1 : heavy ? .78 : .42);
    else if(deflect)scuff(c,-1,(p-.354)*e.duration,.68);
    else if(surge)scuff(c,-1,(p*.66)%.24,surge*.86);
    const leadFoot=stride(1),rearFoot=stride(-1);
    if(shieldSkid){
      rearFoot.x-=15*shieldSkid;leadFoot.x-=3*shieldSkid;
      if(blockTime<.3)scuff(c,-1,blockTime-.03,.5);
    }
    if(surge){
      // Change of phase is a single push and a catch, not ten tiny
      // running steps at the peak speed of the ease. Silk rises into a
      // glide; the engine plate braces in a low, deliberate skid.
      const kickOff=pulse(p,.13,.365,.722);
      const drawIn=pulse(p,.26,.597,.902);
      leadFoot.x+=11*drawIn-15*kickOff;
      rearFoot.x+=18*drawIn-5*kickOff;
      leadFoot.y-=kickOff*(collector?21:11);
      rearFoot.y-=drawIn*(collector?15:10);
      leadFoot.pitch+=.27*kickOff-.28*drawIn;
      rearFoot.pitch+=.25*drawIn-.24*plant;
    }
    if(!shot&&!dying&&!cargo&&!stunned){
      // Lift, stride, then catch the load. The lead boot meets the deck
      // before the damage frame. The rear heel follows on the return.
      const driveStep=pivotStep*(rush?9:lord?12:8);
      const unload=recovering?pulse(p,0,.183,.374):0;
      const gatherBack=recovering?pulse(p,.374,.496,.72):0;
      leadFoot.y-=driveStep+unload*(lord?8:5);
      leadFoot.pitch+=pivotStep*(.28-.56*pass)-.17*unload;
      rearFoot.y-=chamber*(lord?3:6)+gatherBack*2;
      rearFoot.pitch+=.21*chamber+.12*gatherBack;
      if(!rush){
        const press=after*(lord?3:1.8);
        hip.y+=press;
        rearFoot.y-=press*1.24;
        rearFoot.pitch+=press*.061;
      }
    }
    if(duellist&&strike&&rush){
      const thrust=pulse(p,.03,.29,.703),land=pulse(p,.401,.686,.978);
      leadFoot.x+=14*thrust-6*land;
      leadFoot.y-=14*thrust;
      leadFoot.pitch+=.13*thrust-.24*land;
      rearFoot.x-=13*thrust;
      rearFoot.y-=11*land;
      rearFoot.pitch+=.29*land;
      hip.y+=3*land-4*thrust;
    }
    if(launch||catchFoot){
      const reach=pulse(p,.15,.62,.91);
      leadFoot.x+=reach*12-catchFoot*3;
      leadFoot.y-=launch*(twin?21:13);
      leadFoot.pitch+=launch*.33-reach*.42;
      rearFoot.x-=launch*(twin?18:24);
      rearFoot.y-=launch*14+catchFoot*9;
      rearFoot.pitch+=launch*.62+catchFoot*.28;
    }
    if(catchLanding||gatherHeel||heelTap){
      // The trailing heel follows the hip. Let one boot hit first and
      // the other come to rest a few frames after the body.
      const behind=direction<0?leadFoot:rearFoot;
      behind.y-=catchLanding*(armored?2.1:runner?7.1:4.5);
      behind.pitch+=catchLanding*(armored?.091:.218);
      behind.x-=direction*(gatherHeel*mobility*7+heelTap*4);
      behind.y-=(13*gatherHeel+6*heelTap)*(.26+.74*mobility);
      behind.pitch+=.4*gatherHeel-.084*heelTap;
    }
    if(skid||check||crush){
      const caught=direction<0?rearFoot:leadFoot,drive=direction<0?leadFoot:rearFoot;
      caught.x+=direction*(crush*11+skid*13);
      caught.pitch-=.106*crush;
      drive.x+=direction*(check*7-crush*6);
      drive.y-=7*skid;
      drive.pitch+=.32*skid;
    }
    if(burnout)rearFoot.pitch-=.21*sinkToKnee;
    if(cargo){
      const tuck=pulse(p,.03,.107,.183);
      leadFoot.x=mix(leadFoot.x,27+7*uncoil,sinkToKnee);
      rearFoot.x=mix(rearFoot.x,-52+9*uncoil,sinkToKnee);
      rearFoot.y-=tuck*8+uncoil*4;
      rearFoot.pitch-=.235*sinkToKnee;
    }
    let clothSwing=.065*sin(time*4.2+seed)+gait*(.34+.13*cos(step-.37))+
      .34*drive-.08*load+.23*lag+airborne*.37+surge*.82+.36*skid+.55*crush+
      .26*twistBack-.09*shear+.154*block+.1*chamber;
    clothSwing+=.21*catchLanding-.31*gatherHeel+.2*heelTap+.18*glance;
    // Overlap: skirts, tails and mantles swing on past the body after a halt
    // or a blow, then settle. Heavier cloth on the bosses swings slower.
    {
      if(run)pose.ranAt=time;
      const since=time-pose.ranAt,soft=reducedMotion?.3:1,slow=e.boss?.72:1;
      if(since>0&&since<1.5)clothSwing-=soft*(e.boss?.2:.15)*sin(since*11.5*slow)*Math.exp(-since*3.6);
      if(age>0&&age<1.1&&!dying)
        clothSwing+=soft*staggerWeight*direction*(.17+.1*clamp(((e.hitPower||180)-136)/159))
          *sin(age*15*slow)*Math.exp(-age*4.4);
    }

    // Arms work in the torso's coordinate system. The shooting arm compensates
    // for the lean so its barrel stays aimed at the sampled world target.
    // Stage the turn: eyes first, chest a beat later, then the grip.
    // The central cel replaces the profile for 3–5 frames at 60 Hz.
    const facing=turning>.707;
    const look=turnAt>.182&&turnAt<.712;
    const bothHands=turnAt>.29&&turnAt<.71;
    const near={x:-width,y:shoulderY};
    const far={x:width-3,y:shoulderY};
    const beat=step+(.5-walk.stance)*2;
    const pump=run?gait*cos(beat-.12)*walk.swing:0;
    const advance=run?gait*sin(beat-.43):0;
    const front={x:27-pump+16*prep+follow*9,y:-4-(.56+.32*gait)*pump*pump/walk.swing-18*prep-5*follow+advance*3};
    const hand={x:5+pump,y:5-.63*pump*pump/walk.swing+breath*.5-advance*3};
    let angle=rig.tool===0?1.08:viper?1.86:rig.heavy?2.55:3.05;
    let barrel=0,second=1.32-lean-.63*prep-2.92*follow-.45*fall;
    // The travelling attacks keep cutting across the target's body
    // after they have reached it. Solve the wrist backwards from the
    // painted point, including the curve of each different weapon.
    const through=strike?ease((p-.18)/(rush?.54:.4)):recovering?1:0;
    const rake=4*through*(1-through);
    const reachPoint=(x,y,a)=>{
      const [u,v]=edgeByTrade[e.kind]||edgeByTrade[e.role]||baton;
      const dx=x*local-u*cos(a)+v*sin(a)-hip.x;
      const dy=y*local-u*sin(a)-v*cos(a)-hip.y;
      hand.x=mix(hand.x,dx*cos(lean)+dy*sin(lean),follow);
      hand.y=mix(hand.y,dy*cos(lean)-dx*sin(lean),follow);
    };
    if(hunter){
      const hold=prep+follow;
      barrel=mix(.38,aim,hold)-lean-kick*.095;
      const dx=29*local-hip.x,dy=-87-hip.y;
      const ca=cos(barrel),sa=sin(barrel);
      hand.x=mix(12,dx*cos(lean)+dy*sin(lean)-36*ca-2*sa,hold)-kick*3;
      hand.y=mix(-14,dy*cos(lean)-dx*sin(lean)-36*sa+2*ca,hold)-kick*2;
      front.x=hand.x+23*ca-6*sa;front.y=hand.y+23*sa+6*ca;
    } else if(shot){
      // Expose the leading palm and align it to the projectile fan's origin.
      const ready=prep+follow,dx=32*local-hip.x,dy=-87-hip.y;
      front.x=mix(front.x,dx*cos(lean)+dy*sin(lean),ready)-kick*8;
      front.y=mix(front.y,dy*cos(lean)-dx*sin(lean),ready)-kick*4;
      hand.x-=ready*(collector?19:27);
      hand.y-=ready*(collector?14:8);
      angle=mix(angle,PI+(collector?.19:.39)-lean,ready);
    } else if(pairCut){
      // Slash from the shoulder, then scoop back up off the low carry.
      // The two beats have a 112 px contact. A short knife needs the
      // whole arm there, a long harpoon slides through the guide palm.
      const low=e.tech==='twin2',s=low?1-through:through;
      const a=(diver||fan?1.38:1.046)+(diver?.48:.68)*s;
      const drawn=low?4.11:-.78,coil=prep+follow;
      angle=angle*(1-coil)+(drawn-lean)*prep+(a-lean)*follow;
      hand.x=mix(hand.x,low?-28:-16,prep);
      hand.y=mix(hand.y,low?3:-58,prep);
      reachPoint(111+3*rake,-94+43*s,a);
      hand.y+=pivotStep*(low?10:-15);
      front.x-=follow*(low?44:58);
      front.y-=prep*(low?32:2)+follow*(low?9:34);
      second+=follow*(low?1.64:.55);
      clothSwing+=(low?-.19:.23)*pivotStep;
    } else if(twin&&rush){
      // Cross the paired blades in front of the shoulder before opening the
      // arms in opposite arcs. Lead tip meets the same x=88 mark as lunge I.
      const a=1.02+.59*through,ca=cos(a),sa=sin(a);
      const dx=(88+4*rake)*local-44.89*sa-12.22*ca-hip.x;
      const dy=(-76+28*through)*local+44.89*ca-12.22*sa-hip.y;
      const spread=4*prep*follow;
      angle+=prep*(2.17-lean-angle)+follow*(a-lean-angle);
      const b=1.19-.45*through;
      const ax=(85+3*rake)*local-44.89*sin(b)-12.22*cos(b)-hip.x;
      const ay=(-82-19*through)*local+44.89*cos(b)-12.22*sin(b)-hip.y;
      second+=prep*(.398-1.32+.63)+follow*(b-1.32+2.92);
      hand.x+=prep*(13-hand.x)+follow*(dx*cos(lean)+dy*sin(lean)-hand.x)+spread*8;
      hand.y+=prep*(-36-hand.y)+follow*(dy*cos(lean)-dx*sin(lean)-hand.y)+spread*9;
      front.x+=prep*(20-front.x)+follow*(ax*cos(lean)+ay*sin(lean)-front.x)-spread*7;
      front.y+=prep*(-4-front.y)+follow*(ay*cos(lean)-ax*sin(lean)-front.y)-spread*9;
    } else if(rush){
      hand.x+=-40*prep+24*follow;
      hand.y+=-26*prep-43*follow;
      const rear=viper?-1.26:turn-(duellist?.89:1.93)-lean;
      const readyAngle=mix(angle,rear,prep);
      const reachAngle=(diver?1.83-.33*through:fan?1.89+.55*through:
        viper?(shade?1.41-.56*through:1.01+.73*through):
        duellist?(alternate?1.39-.48*through:2.26+.47*through):collector?1.535:1.694)-lean;
      angle=follow&&prep?mix(rear,viper?reachAngle:turn+reachAngle,follow):mix(readyAngle,reachAngle,follow);
      front.x-=12*follow;front.y-=34*follow;
      if(viper){
        hand.x-=9*prep;hand.y-=18*prep+13*follow;
        // The dancer vaults on the actual attack, cutting down from
        // above. The diver drives the trident up beneath the guard.
        const y=fan?-63+36*through:diver?-62-24*through:shade?-62-36*through:-85+34*through;
        reachPoint(88+(diver?9:5)*rake,y,reachAngle+lean);
        hand.y-=45*prep*follow;
        front.y+=13*prep+23*follow;
        front.x-=(52+11*rake)*follow;
        second+=(shade?-.48:.67)*rake*follow;
      }else if(duellist){
        // The curved edge ends at (-13,-79). Both cuts meet the same
        // short lunge marker as a runner, never a captain's long rush.
        reachPoint(88+6*rake,alternate?-68-35*through:-78+36*through,reachAngle+lean);
        hand.y-=prep*(alternate?3:21);
        front.x-=17*prep+25*follow;
        front.y+=11*prep+23*follow;
      }else{
        // Pull the anchor back *behind* the cap, never across the face.
        hand.y+=26*prep-8*pull;
        const dx=113*local-(collector?63.5:81)*sin(reachAngle+lean)-hip.x;
        const dy=(collector?-82:-67)-hip.y;
        hand.x=mix(hand.x,dx*cos(lean)+dy*sin(lean),follow);
        hand.y=mix(hand.y,dy*cos(lean)-dx*sin(lean),follow);
        front.y-=12*prep-5*pull;
        front.x+=3*prep-16*follow;
      }
    } else if(slash&&e.finish){
      // Independent finishing arcs. The pose at release is solved backwards
      // from the actual reach and the tip of the weapon, in stage pixels.
      const style=e.finish.style;
      const hook=style==='trawl',cross=style==='cross',draw=style==='draw',cane=style==='cane';
      const back=(hook?2.95:draw?3.88:cross?3.93:cane?4.55:4.07)-lean;
      const thrust=(hook?1.99:draw?1.51:cross?1.63:cane?1.89:1.73)+after*(hook?.13:draw?-.19:.14);
      const tip=hook?81:cane?63.5:draw||cross?80:82;
      const curve=hook||cane?0:draw||cross?-14:-27;
      const dx=e.range*local-tip*sin(thrust)-curve*cos(thrust)-hip.x;
      const dy=-e.finish.high*local*.68+tip*cos(thrust)-curve*sin(thrust)-hip.y;
      const targetX=dx*cos(lean)+dy*sin(lean),targetY=dy*cos(lean)-dx*sin(lean);
      const bend=hook?14:draw?20:cross?11:5;
      hand.x+=(hook?-21:draw?-14:cross?-23:-12)*prep+follow*(targetX-hand.x);
      hand.y+=-bend*prep+follow*(targetY-hand.y)-pivotStep*(hook?0:12);
      angle+=prep*(back-angle)+follow*(thrust-lean-angle);
      front.x+=prep*(hook?17:8)+follow*(cross?11:-16);
      front.y-=prep*(cross?36:14)+follow*(hook?23:32);
      clothSwing+=follow*(cross?.29:.12);
      if(cross){
        front.x+=13*pivotStep;front.y-=12*pivotStep;
      }
    } else if(backhand){
      // Sweep from a guarded low carry. The arm clears the deck before
      // driving up through the same reach as the overhand cut.
      const a=1.31-after*.36;
      const dx=118*150/rig.height-63.5*sin(a)-hip.x;
      const dy=-78*150/rig.height+63.5*cos(a)-hip.y;
      const reachX=dx*cos(lean)+dy*sin(lean);
      const reachY=dy*cos(lean)-dx*sin(lean);
      const scoop=4*prep*follow;
      angle+=prep*(4.23-lean-angle)+follow*(a-lean-angle);
      hand.x+=prep*(-26-hand.x)+follow*(reachX-hand.x-6*after)+scoop*3;
      hand.y+=prep*(-3-hand.y)+follow*(reachY-hand.y-24*after)+scoop*9;
      front.x+=prep*12-follow*36;
      front.y-=15+prep*13-follow*6;
      clothSwing+=prep*.36-follow*.31;
    } else {
      hand.x+=-21*prep+23*follow;
      hand.y+=-72*prep-(slam?12:44)*follow;
      const startAngle=guard?-.52:turn-.89;
      // The second press attack travels across the body at waist height.
      // Keep its leading corner in reach through the late contact window.
      const endAngle=guard?1.526:turn+(collector?1.985:pressSwipe?2.12:2.37);
      const rest=angle;
      if(windup&&p<=drawAt) angle=mix(rest,startAngle,prep);
      else if(windup||strike&&p<release) angle=mix(startAngle,endAngle,pass);
      else if(strike||recovering) angle=mix(rest,guard?endAngle:endAngle-turn,follow)+after*(guard?.29:pressSwipe?.095:.17);
      if(guard){
        front.y-=15+3*prep-6*follow;
        front.x+=8*prep-27*follow;
        hand.y-=13*prep+9*follow;
      } else if(slam&&lord) {
        // Offset the wrist from the collision point (x+98). The steel
        // flukes project further than the Collector's gilded cane.
        const press=(e.role||e.kind)==='heavy';
        const sickle=e.kind==='janissary';
        const crown=e.kind==='emperor'&&e.phase!==3;
        const rapier=e.kind==='cranequeen'||e.kind==='emperor'&&!crown;
        const restLength=press?84:sickle?82:rapier?80:crown?94:collector?63.5:81;
        const rim=press?19:sickle?-27:rapier?-14:crown?-23:0;
        // A hooked tip reaches further than the shaft. An upright
        // wrist at contact lets the elbow stay clear of the shoulder.
        const tilt=press?turn+2.635:endAngle+.558+(crown?.30:sickle?.23:0);
        const planted=strike?ease((p-.08)/(release-.08))*(1-ease((p-.49)/.19)):0;
        const dx=98*local-restLength*sin(tilt)-rim*cos(tilt)-hip.x;
        const dy=restLength*cos(tilt)-rim*sin(tilt)-hip.y;
        if(windup&&p>drawAt||strike&&p<release)angle=mix(startAngle,tilt-lean,pass);
        else if(planted)angle=blendAngle(angle,tilt-lean,planted);
        hand.x=mix(hand.x,dx*cos(lean)+dy*sin(lean),follow);
        hand.y=mix(hand.y,dy*cos(lean)-dx*sin(lean),follow);
        hand.y-=14*prep;
        front.y-=22*prep+25*follow;
        front.x-=18*prep+5*follow;
      }
    }
    if(surge){
      hand.x=mix(hand.x,-26,surge);hand.y=mix(hand.y,-9,surge);
      angle=mix(angle,4.22-lean,surge);
      front.x+=15*surge;front.y-=18*surge;
      hand.y-=slide*(collector?19:8);
      angle+=(collector?.37:.13)*slide;
      front.x+=7*plant-6*slide;
      front.y-=12*plant;
    }
    if(reset){
      hand.x-=reset*(collector?12:7);
      hand.y-=reset*(collector?15:5);
      front.x-=reset*6;front.y-=reset*12;
      angle+=reset*(collector?.62:.25);
    }
    // The free arm is the silhouette cue on a shared rig. Each gesture
    // clears before its strike. Recoil then drags both grips off axis.
    if(shielded){
      front.x+=7*chamber-6*block+3*spring;
      front.y-=8*chamber+5*block;
      hand.x-=7*chamber+5*block;
      hand.y-=4*spring;
      angle+=.23*chamber-.18*block;
    }else if(duellist){
      const flourish=recovering?pulse(p,.045,.308,.716):0;
      const set=watchStance*(.88+.12*sin(3*time+seed));
      front.x+=6*flourish+7*set-9*block;
      front.y-=11*flourish+5*set+16*block;
      hand.x+=10*flourish+6*set+9*block;
      hand.y-=17*flourish+15*set+16*block;
      angle+=.31*set-.45*flourish-.51*block;
    }else if(harrier&&e.move==='chain'){
      front.x+=15*chamber-6*retreat;
      front.y-=14*chamber+16*retreat;
      hand.x-=10*chamber-6*retreat;
      hand.y+=15*chamber-6*retreat;
      if(!backhand){
        // Load the hook behind the elbow. The release travels below
        // the visor, keeping both the hand and the chain legible.
        hand.x-=16*prep+5*chamber;
        hand.y+=30*prep+11*follow;
      }
    }else if(viper){
      const scissor=chamber*(shade?1:.66);
      hand.y-=10*scissor-4*retreat;
      angle+=.39*scissor-.28*retreat;
      front.x+=7*scissor;
      second-=.34*scissor-.4*retreat;
      hand.x-=stalk*25;
      hand.y-=stalk*10;
      angle+=stalk*.49;
      front.x+=stalk*8;
      front.y-=stalk*22;
      second-=stalk*.31;
    }else if(hunter){
      const track=run?gait*(.6*sin(step*2-.25)+.4*cos(step)):0;
      const settle=recovering?pulse(p,0,.12,.42):0;
      barrel+=.046*track+.226*service+.088*settle+.061*exhale;
      hand.x+=2*track-3*settle;
      hand.y-=2*track+service*11-3*settle;
      const tracking=poise-serviceCoat;
      barrel+=.235*serviceCoat-.456*tracking;
      hand.x+=3*tracking-4*serviceCoat;
      hand.y+=serviceCoat*1.5-tracking*11;
      front.x=hand.x+23*cos(barrel)-6*sin(barrel);
      front.y=hand.y+23*sin(barrel)+6*cos(barrel);
    }
    if(settled&&!hunter){
      front.y+=exhale*(shielded?2.25:1.31)-settled*(viper?5.2:duellist?3:1.6);
      hand.y+=intake*(rig.heavy?.91:1.75)-settled*(viper?4.1:0);
      if(viper){
        angle+=.104*exhale+.11*settled;
        second-=.085*intake+.135*settled;
      }else if(guard)angle+=.052*exhale;
    }
    const life={hand,front,hip,angle,lean,nod:0,neck:0,spark:0},leanWas=lean;
    if(trade&&!dying){
      // At rest the weapon hangs where this trade has always carried it.
      // The grip is kept through an about-face; the feet do the turning.
      const bear=e.action==='idle'||run?1:windup?1-ease(p/.61):recovering?ease((p-.29)/.71):0;
      if(bear&&!hunter){
        const swing=run?pump*gait:0;
        if(trade.grip){hand.x=mix(hand.x,trade.grip[0]+swing*.45,bear);hand.y=mix(hand.y,trade.grip[1]-abs(swing)*.12,bear)}
        if(trade.free&&!shielded){front.x=mix(front.x,trade.free[0]-swing*.7,bear);front.y=mix(front.y,trade.free[1]-abs(swing)*.2,bear)}
        if(trade.aim!=null)life.angle=angle+=bear*(trade.aim-(rig.tool===0?1.08:viper?1.86:2.55)+.05*sin(restPhase)*settled+(run?.04*sin(step*2):0));
        if(trade.second!=null)second+=bear*(trade.second-1.32);
      }
      if(e.bit&&e.action==='idle')pastime(e,time,settled,life);
      else if(settled||e.action==='taunt'){
        // Every few seconds, one small habit.
        const span=4.6+((e.seed||0)*1.37%1)*2.6,g=e.action==='taunt'?p:((time+(e.seed||0)*3.1)%span)/1.25;
        const w=g<1?(e.action==='taunt'?1-turning:settled)*pulse(g,0,.26,1):0;
        if(w)habit(e.kind,g,w,life);
      }
      if(e.doze&&settled){
        // Asleep on the feet: chin down, weight on the weapon, slow breath.
        const b=sin(time*1.15+(e.seed||0));
        life.lean+=settled*(.19+.022*b);life.nod+=settled*(.40+.05*b);life.neck+=settled*.12;
        hip.y+=settled*(7-1.1*b);front.x=mix(front.x,13,settled);front.y=mix(front.y,3-1.5*b,settled);hand.y=mix(hand.y,4-1.5*b,settled*.8);
      }else if(e.wokenAt!=null&&time-e.wokenAt<.45){
        const s=pulse(time-e.wokenAt,0,.07,.45);life.lean-=.24*s;life.nod+=.2*s;hip.y-=6*s;front.y-=17*s;
      }
      if(e.mode==='search'&&!windup&&!strike){life.nod+=.26*sin(time*2.1+(e.seed||0));front.x=mix(front.x,15,.8*(1-turning));front.y=mix(front.y,-63,.8*(1-turning))}
      if(e.mode==='flee'&&run){front.y-=34;front.x+=8*sin(time*17);life.lean+=.14}
      angle=life.angle;lean+=life.lean-leanWas;
    }
    // The struck shoulder moves first. Forearms lag, then brace as weight
    // transfers to the back foot. A defeated guard folds at the knees.
    hand.x+=recoil*13-braced*8-direction*throwArm*16+compression*7-dive*14;
    hand.y-=force*8+throwArm*6+braced*8-compression*4+dive*14;
    front.x-=recoil*12+drift*12-lag*9;
    front.y-=force*15+airborne*8+lag*7-dive*17;
    angle+=(lord?recoil*.35:-recoil*.46)+braced*.28+.19*drift+lag*.31;
    hand.x+=shear*8-twistBack*6;
    hand.y-=shear*8+twistBack*3;
    front.x-=shear*9-twistBack*3;
    front.y+=shear*9-twistBack*4;
    angle+=.23*shear-.29*twistBack;
    if(skid||check||crush||snap){
      hand.x-=direction*(18*skid-6*check);
      hand.y+=12*check+crush*18;
      front.x-=direction*(skid*9-12*check+6*crush);
      front.y+=skid*7+crush*8-snap*18;
      angle+=.48*skid-.7*check+.41*crush;
    }
    // The diver carries a long harpoon. Roll it across the chest as the
    // knees buckle, then feed the point forward. Driving it straight down
    // would force the whole wrist up when the spear touched the deck.
    if(e.kind==='drowned'&&(stunned||cargo)){
      const brace=(1-ease((age-.085)/.114))*.86;
      angle=blendAngle(angle,1.51-lean,brace);
      hand.x+=brace*8;hand.y-=brace*6;
    }
    if(deflect){
      // Catch the fall on the cane or anchor. Invert the torso transform
      // to keep its tip planted as the shoulder dips and struggles back up.
      const tilt=collector?2.72:2.686;
      const dx=(collector?49:56)-(collector?63:81)*sin(tilt)-hip.x;
      const dy=(collector?63:81)*cos(tilt)-hip.y-1;
      hand.x=mix(hand.x-staggerBack*12,dx*cos(lean)+dy*sin(lean),kneel);
      hand.y=mix(hand.y-staggerBack*15,dy*cos(lean)-dx*sin(lean),kneel);
      angle=mix(angle-staggerBack*.49,tilt-lean,kneel);
      front.x+=staggerBack*10+kneel*2;
      front.y+=staggerBack*8+kneel*(collector?13:7);
    }
    if(dying){
      if(e.boss){
        const lower=ease(p/.12)*(1-fall);
        hand.y+=17*lower;hand.x-=5*lower;angle+=.62*lower;front.y+=9*lower;
      }
      hand.x=mix(hand.x,direction*8,fall);
      hand.y=mix(hand.y,4-rebound*7,fall);
      front.x=mix(front.x,direction*(viper?5:shielded?1:-14),fall);
      front.y=mix(front.y,(viper?-48:shielded?-32:-57)+rebound*7,fall);
      angle=mix(angle,PI-direction*.07-rebound*.14,down)-overhang;
      if(shielded)front.x-=38*overhang;
      if(!e.boss){
        // Three resting poses. Thrown by a rising cut: sprawled, one arm
        // flung past the head and a knee left up. Felled by a heavy blow:
        // curled, the arm folded under the chest. Otherwise laid out flat.
        const sprawl=uppercut?down*(1-abs(overhang)):0,curl=!uppercut&&heavy?down:0;
        hand.x=mix(hand.x,direction*5,sprawl);hand.y=mix(hand.y,-116+rebound*6,sprawl);
        // The twin-blade runners keep their second blade flat on the deck.
        if(!viper){front.x=mix(front.x,-direction*20,sprawl);front.y=mix(front.y,-22,sprawl)}
        const knee=direction<0?leadFoot:rearFoot;
        knee.x=mix(knee.x,hip.x-direction*24,sprawl);knee.pitch*=1-.6*sprawl;
        hand.x=mix(hand.x,-direction*10,curl);hand.y=mix(hand.y,-30,curl);
        const tuck=direction<0?rearFoot:leadFoot;
        tuck.x=mix(tuck.x,hip.x-direction*26,curl);
      }
      if(rig.heavy)hand.x+=12*overhang;
      if(viper)second=mix(second,-.27+direction*.214,down);
    }
    if(cargo){
      const drop=ease((p-.042)/.134)*(1-ease((p-.672)/.288));
      const drag=guard?PI+.79:PI+1.22;
      const reach=guard?63.5:44.89;
      const dx=(guard?-57:-48)-reach*sin(drag)-hip.x;
      const dy=(guard?-1:-9)+reach*cos(drag)-hip.y;
      hand.x=mix(hand.x,hunter?-7:dx*cos(lean)+dy*sin(lean),drop);
      hand.y=mix(hand.y,hunter?-1:dy*cos(lean)-dx*sin(lean),drop);
      angle=mix(angle,drag-lean,drop);
      front.x=mix(front.x,sealed?5+6*sealBreak:16-3*headShake,braceHead);
      front.y=mix(front.y,sealed?-31+4*sealBreak:-57+2*headShake,braceHead);
      second=mix(second,.582-lean,braceHead);
      barrel=mix(barrel,.64-lean,drop);
      clothSwing+=.47*sinkToKnee;
    }
    if(burnout){
      front.x=mix(front.x,15,sinkToKnee);
      front.y=mix(front.y,-14,sinkToKnee);
      clothSwing+=.33*sinkToKnee;
    }
    if(diver&&(rush||pairCut)){
      const grip=follow*(1-turning);
      front.x=mix(front.x,hand.x+23*sin(angle),grip);
      front.y=mix(front.y,hand.y-23*cos(angle),grip);
    }
    if(rig.heavy&&!shot){
      const grip=follow;
      const along=rush?31:22;
      front.x=mix(front.x,hand.x+along*sin(angle),grip);
      front.y=mix(front.y,hand.y-along*cos(angle),grip);
    }
    // Weight passes from the belt through the ribs, collarbones, then the
    // head. A rising strike and a downstroke load opposite shoulder lines.
    const counter=gait*sin(step+.48);
    const breathIn=breath*(1-fall)*(1-.7*(prep+follow));
    const rollIn=guard&&backhand?1:slam||guard?-1:0;
    const hard=rig.heavy;
    const chestHit=force*(uppercut?.168:.096)+lag*.072;
    const turnOut=1-turning;
    const curl=direction*(chestHit-.102*dive-.218*crush+.082*skid-.099*check);
    const hold=clamp(prep+follow);
    let spine=breathIn*.011+counter*.043+ready*.062+prep*(.119*rollIn+(rush?.081:shot?-.064:0))
      +follow*(slam?.171:backhand?-.141:shot?.044:viper?.072:.122)-kick*.093+after*.034
      +curl+compression*.087+sinkToKnee*.107-.138*uncoil+headShake*.041
      +.166*kneel-.109*strain+.069*haul-.095*reset+.118*surge;
    spine=mix(spine*(hard?.77:1),direction*(.019-.064*rebound),down)+.078*onBack;
    const hitRegion=window.Nocturne?.active&&window.RainImpact?.region?.(e);
    let chin=0;
    const marked=hitRegion&&hitRegion.at===e.hitAt;
    if(marked&&age<.25||trade&&age<.34&&!prone){
      const zone=trade&&(e.hitZone||(e.hitHigh?'head':e.hitPassCut?'legs':marked?'':e.hitCombo===1?'body':''));
      const high=zone==='head'?1:zone?.25:marked?clamp((hitRegion.height-.64)*5):0,low=zone==='legs'?1:zone||!marked?0:clamp((.44-hitRegion.height)*5);
      const strainAtHit=turnOut*(1-down)*(hard?.6:1)*transfer*(trade?1.75:1);
      const loadHit=pulse(age,0,.046,trade?.3:.214)*strainAtHit;
      if(trade){
        // Three different bodies: the head whips, the belly folds, a leg goes.
        const body=zone==='body'?1:0;
        lean+=direction*loadHit*(.12*high-.13*body-.06*low);hip.x+=direction*loadHit*(3*high+8*body);
        const leg=direction<0?leadFoot:rearFoot;leg.x+=direction*loadHit*20*low;leg.y-=loadHit*15*low;leg.pitch-=loadHit*.5*low;
        hip.y+=loadHit*low*7;hand.y+=loadHit*body*6;front.y+=loadHit*body*10;
      }
      hip.y+=(6*low+2*(1-high))*loadHit;
      spine+=direction*loadHit*(high*.091-low*.11+.036);
      chin=direction*(.22*high-.092*(1-high))*strainAtHit*pulse(age,.018,.081,.25);
      hand.y-=loadHit*(2+5*high);
      front.x+=low*loadHit*5;
    }
    spine+=.126*shear-.087*twistBack-.068*block+.043*spring+.078*service+.038*glance;
    spine=max(-.226,min(.226,spine))*turnOut;
    const gaze=gait*(.034*cos(2*step-.5)-.065)-.12*stepIn+.07*ready-.11*drive;
    let neck=(-.44*spine+.007*breathIn+.083*ready-.063*load+.076*after
      +direction*(lag*.137-throwArm*.102+.079*rebound)+.096*braceHead+.11*strain
      +.041*headShake-.086*uncoil+.086*folding)*turnOut;
    let nod=(gaze+recoil*.085+direction*lag*.155+braced*.21-direction*dive*.22+compression*.125
      +direction*rebound*.17+.211*braceHead+.14*headShake-.29*uncoil+.134*crush-.094*skid
      -neck*.58-spine*(shot?.39+.42*hold:.39)-.106*kick-.142*staggerBack)*turnOut;
    neck+=chin*.46+.077*glance; nod+=chin*.54+.082*glance;
    neck+=turnOut*(.117*twistBack+.067*block-.072*service+.12*shove);
    nod+=turnOut*(.071*twistBack+.05*block-.04*spring-.129*service+.36*shove);
    nod+=turnOut*(.031*exhale-(viper?.047:collector?.038:0)*settled);
    nod-=stalk*.148+serviceCoat*.047;
    nod+=.153*lowerSight-.21*liftSight;
    // Head and collar life layered over the authored poses. Limbs, hips
    // and every contact frame are untouched, so reach and timing hold.
    {
      const mass=e.boss?1.55:hard?1.25:1,seed=e.seed||0;
      // Idle: an unhurried look along the street and a slow shift of
      // weight. The captains keep the brow low and heave when they breathe.
      const calm=settled*turnOut*(reducedMotion?.35:1);
      const scan=sin(time*.71+seed*2.3),scanHold=scan*scan*scan;
      nod+=calm*(.052*scanHold-.018*sin(time*1.37+seed)+(e.boss?.046+.021*intake:0));
      neck+=calm*(.034*scanHold+(e.boss?.016*exhale:0));
      spine+=calm*.012*mass*sin(time*.53+seed*1.7);
      // Wind-up: the chin tucks behind the lead shoulder while the blow
      // loads, then the head drives out along the cut and follows through.
      const tuck=shot?0:prep*turnOut*mass;
      const thrust=shot?0:follow*turnOut*mass;
      nod+=.078*tuck-.066*thrust;
      neck+=.047*tuck-.058*thrust;
      // A held heavy blow trembles with the strain just before release.
      if(lord&&!reducedMotion)nod+=.011*prep*charge*turnOut*sin(time*37);
      // The big men roll their heads with each planted boot.
      if(lord)nod+=turnOut*gait*(.031+.027*cos(2*step+.9));
      // Long stagger and cargo stun: a dazed sway that decays as he recovers.
      const daze=(cargo?pulse(p,.3,.52,.9)*.6:braced)*turnOut*(reducedMotion?.3:1);
      if(daze){
        spine+=daze*.026*sin(age*7.3);
        neck+=daze*.062*sin(age*7.3-.9);
        nod+=daze*.055*sin(age*5.1+.4);
      }
      // Defeat: the head trails the falling body, then lolls once on the deck.
      if(dying){
        const trail=fall*(1-down),loll=pulse(p,groundMark+.03,groundMark+.12,groundMark+.3);
        neck-=direction*turnOut*(.11*trail-.07*loll);
        nod-=direction*turnOut*(.09*trail-.1*loll);
      }
    }
    // The moving clavicles carry the sockets towards the grips. Shoulders
    // advance independently, while the mechanical captain braces both.
    // Carry a rising cut on the turning shoulder rather than stretching
    // the forearm beyond its resting length as the wrist comes up.
    const twist=turnOut*(3.4*counter+prep*(backhand?-5:-3)+follow*(backhand?8+9*after:6)
      +4*skid-6*check+2.9*staggerBack+3.2*launch);
    const rise=turnOut*(.56*breathIn+2.75*counter+prep*(shot?2:backhand?-2:6)+5*shear-4*twistBack
      -3*follow+4*lag-3*compression-3*kneel+4*snap-5*crush);
    const cx=cos(spine),sx=sin(spine);
    let mx=near.x+twist,my=near.y-rise;
    near.x=mx*cx-(my+16)*sx;
    near.y=mx*sx+(my+16)*cx-16;
    near.x+=onBack*(hard?9:5);
    if(hard)near.x-=overhang*(direction>0?9:22);
    near.y+=4*liftSight-3*lowerSight-9*braceSight;
    near.x+=6*liftSight+9*lowerSight-5*braceSight;
    mx=far.x-twist*.59;my=far.y+rise*.57-turnOut*(6*braceHead+8*hold*(shot?1:0)+5*lag);
    far.x=mx*cx-(my+16)*sx;
    far.y=mx*sx+(my+16)*cx-16;
    let grip=(.106*counter+.17*ready+(backhand?.38:-.345)*prep+(backhand?-.29:.26)*follow
      -.37*after-.27*reset+.215*recoil-.211*lag+.225*folding+.239*kneel+.2*skid)*turnOut;
    let bend=(-.148*counter-.261*prep+.197*follow+.34*kick-.403*braceHead
      -.14*recoil+.247*check-.231*lag+.195*rebound)*turnOut;
    if(hunter){grip=-.132+.14*kick+barrel*.113;bend=-.29+.125*kick}
    if(hard){grip*=.73;bend-=.251*follow}
    let splay=8;
    nod+=life.nod;neck+=life.neck;
    if(trade&&!dying){
      const over=keyPose(e,p)*(1-turning);
      if(over>.001){
        const k=keyed,to=(v,j,o=0)=>k[j]===undefined?v:mix(v,k[j]+o,over*held[j]);
        const stand=viper?-66:-71;
        hip.x=to(hip.x,'hipX');hip.y=to(hip.y,'hipY',stand);
        const was=lean;lean=to(lean,'lean');
        hand.x=to(hand.x,'handX');hand.y=to(hand.y,'handY');front.x=to(front.x,'frontX');front.y=to(front.y,'frontY');
        if(k.ang!==undefined&&!hunter)angle=blendAngle(angle+was-lean,k.ang-lean,over*held.ang);
        leadFoot.x=to(leadFoot.x,'leadX');leadFoot.y=to(leadFoot.y,'leadY',rig.heavy?-12:-10);leadFoot.pitch=to(leadFoot.pitch,'leadP');
        rearFoot.x=to(rearFoot.x,'rearX');rearFoot.y=to(rearFoot.y,'rearY',rig.heavy?-12:-10);rearFoot.pitch=to(rearFoot.pitch,'rearP');
        nod=to(nod,'nod');clothSwing+=.4*over*(strike?1:-.3);
      }
      // Off the deck: stretch on the way up, tuck at the top, reach for it.
      const dt=time-(pose.aloftAt??time);pose.aloftAt=time;
      pose.aloft=mix(pose.aloft||0,e.air?1:0,dt>.1?1:1-Math.exp(-max(0,dt)*24));
      if(pose.aloft>.01){
        const w=pose.aloft,vy=e.air?.vy??0,up=clamp(-vy/620),low=clamp(vy/620),mid=1-max(up,low),cower=e.air?.kind==='cower'?1:0;
        const tucked=e.air?.kind==='flip'||e.air?.kind==='cross'?1:mid*.7;
        leadFoot.x=mix(leadFoot.x,hip.x+20+10*low-4*up,w);leadFoot.y=mix(leadFoot.y,hip.y+46-26*tucked+12*low,w);leadFoot.pitch=mix(leadFoot.pitch,.2*up-.25*low,w);
        rearFoot.x=mix(rearFoot.x,hip.x-24*up-6*mid+8*tucked,w);rearFoot.y=mix(rearFoot.y,hip.y+56-27*tucked+4*low,w);rearFoot.pitch=mix(rearFoot.pitch,.75*up+.3*mid,w);
        lean+=w*(.10*up+.24*tucked-.06*low);
        if(cower){front.x=mix(front.x,12,w);front.y=mix(front.y,-70,w);hip.y+=20*w}
      }
    }
    if(trade){
      if(thrown){pose.flew=time;pose.toss=mix(pose.toss||0,1,ease((e.actionTime||0)/.07))}
      const w=last?.thrown?ease(last.t/.069)*(1-ease((last.u-.48)/.51)):
        (thrown?pose.toss:(pose.toss||0)*(1-ease((time-(pose.flew??-9))/.09)))*(1-prone*.6);
      if(!thrown&&time-(pose.flew??-9)>.1)pose.toss=0;
      if(w>.001){
        // Limbs trail behind the body, the chest leads, the head falls back.
        const vy=e.fling?.vy??e.vy??0,up=clamp(-vy/620),dn=clamp(vy/760),s=sin(time*13+(e.seed||0)),k=cos(time*11+(e.seed||0));
        lean=mix(lean,direction*(1.02-.34*up+.44*dn),w);
        hip.x=mix(hip.x,-direction*4,w);hip.y=mix(hip.y,-57+9*dn,w);
        leadFoot.x=mix(leadFoot.x,hip.x-direction*(33+5*s),w);leadFoot.y=mix(leadFoot.y,hip.y+(34-34*dn)+7*k,w);leadFoot.pitch=mix(leadFoot.pitch,-direction*.5+.3*s,w);
        rearFoot.x=mix(rearFoot.x,hip.x-direction*(47-6*k),w);rearFoot.y=mix(rearFoot.y,hip.y+(46-26*dn)-6*s,w);rearFoot.pitch=mix(rearFoot.pitch,.35-direction*.3,w);
        hand.x=mix(hand.x,-direction*(28+6*s),w);hand.y=mix(hand.y,-37-7*k,w);front.x=mix(front.x,-direction*(33-5*k),w);front.y=mix(front.y,-24-9*s,w);
        angle=mix(angle,-direction*1.0+.5*s+lean*-.3,w*.8);second=mix(second,.6*k,w*.7);
        spine=mix(spine,direction*.2,w);neck+=direction*.13*w;nod+=direction*(.32+.12*s)*w;clothSwing-=direction*.5*w;
      }
      if(prone>0){
        const q=prone;
        hand.x=mix(hand.x,direction*8,q);hand.y=mix(hand.y,4-rebound*8,q);front.x=mix(front.x,-direction*15,q);front.y=mix(front.y,-55+rebound*8,q);
        angle=mix(angle,PI-direction*.07-rebound*.14,q);if(viper)second=mix(second,-.27+direction*.214,q);
      }
      if(backUp){
        // One palm on the deck, a knee under the body, then the legs drive.
        hip.y=mix(hip.y,-37,backUp*.8);lean=mix(lean,.62,backUp*.8);nod=mix(nod,-.3,backUp*.7);
        front.x=mix(front.x,31,backUp);front.y=mix(front.y,24,backUp);
        rearFoot.x=mix(rearFoot.x,-34,backUp*.8);rearFoot.pitch+=.5*backUp;leadFoot.x=mix(leadFoot.x,21,backUp*.8);
      }
      if(walled){
        // Flat against the wall, then the knees go and the back slides down.
        const slide=ease((p-.22)/.62),jar=pulse(p,0,.07,.3);
        lean=-direction*.05+direction*.14*slide;hip.x=direction*(16+3*jar);hip.y=-66+33*slide;
        spine=-direction*.05;nod=direction*(.34*jar-.36*slide)+.1*slide;neck=direction*.1*jar;
        front.x=-direction*(34-12*slide);front.y=-34+34*slide-8*jar;hand.x=direction*(12-24*slide);hand.y=-26+30*slide-10*jar;
        leadFoot.x=hip.x-direction*(12+26*slide);rearFoot.x=hip.x-direction*(2+13*slide);
        leadFoot.y=rearFoot.y=(rig.heavy?-12:-10)-13*jar;leadFoot.pitch=rearFoot.pitch=direction*.16*jar;
        angle=1.2+direction*.5+1.2*slide-lean;
      }
      const ward=e.action==='block'?ease(p/.12)*(1-ease((p-.74)/.26)):0,leap=e.action==='dodge'?sin(PI*p):0;
      if(ward){lean-=.12*ward;hip.x-=6*ward;hip.y+=9*ward;hand.x=mix(hand.x,20,ward);hand.y=mix(hand.y,-37,ward);front.x=mix(front.x,25,ward);front.y=mix(front.y,-47,ward);if(!hunter)angle=blendAngle(angle,-.62-lean,ward);nod+=.12*ward}
      if(leap){lean+=.27*leap;hip.y-=8*leap;leadFoot.y-=17*leap;rearFoot.y-=9*leap;leadFoot.x+=8*leap;rearFoot.x+=10*leap;rearFoot.pitch+=.5*leap;leadFoot.pitch-=.25*leap;front.x+=8*leap;front.y-=20*leap;clothSwing-=.5*leap}
    }
    const posture=e.boss&&window.RainBoss?.[e.kind]?.posture;
    if(posture){
      const body={hip,lead:leadFoot,rear:rearFoot,near,far,hand,front,lean,angle,second,
        spine,neck,nod,cloth:clothSwing,grip,bend,direction,turning,viewFace,pose};
      posture(e,time,body);
      ({lean,angle,second,spine,neck,nod,cloth:clothSwing,grip,bend}=body);
    }
    if(pose.from){
      const src=pose.from,dt=src.again?time-src.at:max(e.actionTime,time-src.at);
      const hit=dying||stunned||cargo;
      const knocked=hit&&(e.hitSource==='parry'||cargo);
      const shoulder=ease(dt/(shifting?.099:knocked?(lord?.094:.078):hit?(lord?.068:pressureHit?.084:.068):.08));
      const feet=ease(dt/(hit&&lord?.081:hit?.068:.103));
      const wrist=ease(dt/(shifting?.126:knocked?(lord?.117:.101):hit&&lord?.093:hit?(viper?.099:.084):.092));
      blendPin(hip,src.hip,shoulder);
      lean=mix(src.lean,lean,shoulder);
      blendPin(leadFoot,src.lead,feet);blendPin(rearFoot,src.rear,feet);
      splay=mix(src.splay,8,feet);
      blendPin(hand,src.hand,wrist);blendPin(front,src.front,wrist);
      angle=blendJoint(src,'angle',angle,wrist);
      barrel=blendJoint(src,'barrel',barrel,wrist);
      if(viper)second=blendJoint(src,'second',second,wrist);
      clothSwing=mix(src.cloth,clothSwing,feet);
      blendPin(near,src.near,shoulder);blendPin(far,src.far,shoulder);
      spine=mix(src.spine,spine,shoulder);
      neck=mix(src.neck,neck,wrist);nod=mix(src.nod,nod,wrist);
      grip=mix(src.grip,grip,wrist);bend=mix(src.bend,bend,wrist);
    }
    // An interruption already inherited the partially turned joint pins.
    // Only the cloth, harness and front-facing layers continue their pivot.
    if(turnAt<1&&!pose.brake){
      const pivot=ease(1-abs(turnAt*2-1));
      // Tuck the elbows through the turn. At mid-turn the leading foot
      // has become the trailing one, so the contact points exchange sides.
      lean=mix(lean,lord?-.158:-.126,pivot)*(1-ease((pivot-.28)/.72));
      hip.x=mix(hip.x,0,pivot);hip.y=mix(hip.y,lord?-66:-60,pivot);
      if(pose.pivot)plantTurn(e,pose,leadFoot,rearFoot,turnAt,viewFace===target?1:-1);
      else{
        leadFoot.x=mix(leadFoot.x,13,pivot);rearFoot.x=mix(rearFoot.x,-13,pivot);
        leadFoot.y=mix(leadFoot.y,rig.heavy?-12:-10,pivot);rearFoot.y=mix(rearFoot.y,rig.heavy?-12:-10,pivot);
        leadFoot.pitch*=1-pivot;rearFoot.pitch*=1-pivot;
      }
      // On a twin-blade turn the profile flip used to teleport each
      // palm 30 units. Cross in depth and keep both tips on the axis
      // when the camera sees the actor head-on.
      const open=(viper?20:lord?12:8)*abs(cos(PI*turnAt));
      // The shoulders lead their sockets round the ribcage. Move the
      // buckle to the near edge, then plant the blade on the centreline.
      const sweepSide=sin(PI*turnAt*2)*(turnAt<.5?1:-1);
      near.x-=5*sweepSide;far.x+=3*sweepSide;
      near.y+=sweepSide*3;far.y-=sweepSide*3;
      hip.y+=3*turning*turning;
      hip.x-=sweepSide*3;
      // Hold an upright guard below the visor. If the arm has already
      // wound up, keep its lift instead of dropping it in mid-turn.
      const waist=guard&&!harrier&&!pose.turnDown?mix(duellist?16:8,-12,prep):-12;
      const tuck=trade?.grip&&!viper?.88+.12*ease((pivot-.68)/.32):1;
      hand.x=mix(hand.x,-open,pivot*tuck);hand.y=mix(hand.y,lord?-18:viper?-19:waist,pivot*tuck);
      front.x=mix(front.x,open,pivot);front.y=mix(front.y,lord?-18:viper?-7:-12,pivot);
      // Bring the tip onto the centre line via the nearer vertical.
      // Ronin's curved point lies at (-13,-79) from the hilt. Ignoring
      // that offset produced a 26-unit snap when the profile flipped.
      const axis=(guard||lord||viper)&&pose.turnDown?PI:0;
      const curve=e.kind==='emperor'&&e.phase<3?.117:e.kind==='janissary'?.297:
        duellist||e.kind==='cranequeen'||e.kind==='emperor'?.1631:0;
      // A shared arm rig can carry a straight spear, a fan blade, or
      // an offset hook. Align the actual tip with the axis at the swap.
      const offset=e.kind==='silk'||e.kind==='drowned'?0:e.kind==='palace'?-atan2(2,80):
        e.kind==='brute'?atan2(8,84):curve||(viper?-.266:0);
      const turnAngle=axis+offset;
      if(pose.turnFace!==viewFace){
        pose.turnFace=viewFace;
        pose.turnWrist=undefined;
      }
      pose.turnWrist=blendAngle(pose.turnWrist??turnAngle,angle+lean,1);
      angle=mix(pose.turnWrist,turnAngle,pivot)-lean;
      if(viper)second=blendAngle(second,PI-axis+offset-lean,pivot);
      // Pitch lives in one half-turn. The short arc would swap sides
      // mid-pivot when looking almost straight up.
      barrel=mix(barrel,1.637-lean,pivot);
      clothSwing=mix(clothSwing,-.53,pivot);
      // Settle a long hammer over its centre before the profile changes.
      angle+=.13*sweepSide*(e.kind==='brute'?1-pivot:1);
    }
    if(recovering&&(e.role==='heavy'||((viper||duellist)&&e.move==='lunge'))&&e.backstep>=0&&e.backstepPx>0){
      // The simulation reports distance, not time. Undo its cubic ease
      // once to articulate the rear step and the trailing toe separately.
      const u=.5-sin(Math.asin(1-2*e.backstep)/3);
      const distance=e.backstepPx*150/(e.stats?.height||rig.height);
      const power=clamp(distance/28);
      const push=sin(u*PI)*power;
      const span=.5+power*(viper?.108:.082);
      const retreat=clamp(u/span),gather=clamp((u+span-1)/span);
      // Capture the last lunge frame in the new facing. At a crossover
      // the former lead foot moves first. Express both contacts relative
      // to the original landing so a simultaneous pivot cannot slide them.
      if(!pose.withdraw){
        const reverse=pose.viewFace&&pose.viewFace!==e.face;
        const rear=pose.rear?(reverse?-pose.lead.x:pose.rear.x):-start;
        const lead=pose.lead?(reverse?-pose.rear.x:pose.lead.x):start;
        pose.withdraw={rear,lead};
      }
      const src=pose.withdraw;
      const rear=max(0,sin(PI*retreat))**1.5*clamp((distance+abs(src.rear+start))/28);
      const lead=max(0,sin(PI*gather))**1.5*clamp((distance+abs(src.lead-start))/28);
      const side=viewFace===e.face?1:-1;
      const first=side>0?rearFoot:leadFoot,second=side>0?leadFoot:rearFoot;
      first.x=side*(mix(src.rear,-start-distance,ease(retreat))+distance*e.backstep);
      second.x=side*(mix(src.lead,start-distance,ease(gather))+distance*e.backstep);
      first.y=-10-rear*(viper?14:10);second.y=-10-lead*(viper?11:8);
      first.pitch=-side*rear*.27*(1-turning);second.pitch=side*lead*.22*(1-turning);
      hip.y+=push*(3+cos(u*turn)*(viper?5:3));
      lean+=push*.11;clothSwing-=push*.32;
      front.x+=push*6;front.y-=push*14;
      hand.y-=push*8;angle-=push*.35;
    }else pose.withdraw=null;
    const swordType=e.kind==='emperor'?(e.phase===3?'crane':'eclipse'):
      e.kind==='janissary'?'kilij':e.kind==='cranequeen'?'crane':null;
    if(rig.tool>=2||backhand||trade&&!hunter&&!thrown||(e.role||e.kind)==='ronin'||(guard||viper)&&(stunned||dying||cargo))
      carry(rig,hand,angle,hip,lean,swordType||(e.kind==='silk'||e.kind==='drowned'||longarm[e.kind]?e.kind:e.role||e.kind),slam&&strike?1-pulse(p,.17,release,.67):1);
    // The second wrist may relax over the lip. The other hand stays on
    // the deck alongside the trailing boot.
    if(viper&&(dying||prone))carry(rig,front,second,hip,lean,(e.role||e.kind),1-83*abs(overhang));
    if(last){
      // Release the constraint that held the point off the ground. The
      // elbows follow the chest, then the loose forearm lands under its
      // own weight. A low cut catches a boot, a high one throws it clear.
      const free=ease((p-.16)/.23),heavy=ruin.style==='machine';
      const tilt=last.hang*(heavy?.061:.113);
      const step=direction<0?leadFoot:rearFoot,other=direction<0?rearFoot:leadFoot;
      step.y-=last.hang*(last.smash?3:last.lift?13:8);
      other.y-=last.trail*(heavy?2:6);
      step.pitch+=direction*tilt*2.8;
      // A shin hit opens the stance just before the supporting knee
      // folds. An arrow draws the elbows in. A high impact snaps the
      // chin around before the shoulders carry the weight to the floor.
      if(last.legs){
        step.x-=direction*(12*last.snap+7*last.hang);
        step.y-=7*last.snap;
        other.pitch+=.24*last.hang;
      }
      if(last.high)nod+=direction*(.093*last.shock-.07*last.snap);
      if(last.bow){front.y+=14*last.hang;hand.y+=9*last.snap}
      const settle=last.rest*(1-ledge);
      other.x+=direction*settle*(last.seed*4+(last.bow?7:last.smash?4:0));
      step.pitch+=settle*(last.bow?.23:.097)*last.seed;
      const splay=last.lift&&!last.smash;
      const reach=splay?-82:last.smash?-29:heavy?-21:-8;
      const limp=last.hand*(1-.9*ledge);
      hand.x=mix(hand.x,direction*(splay?9:6),limp);
      hand.y=mix(hand.y,reach+last.trail*8,limp);
      front.y-=6*last.hang+5*last.trail;
      neck+=direction*(.13*last.snap-tilt-.07*last.bounce);
      nod+=direction*(last.trail*.102-.086*last.hang);
      for(let i=0;i<2;i++){
        const socket=i?far:near,wrist=i?front:hand;
        const dx=wrist.x-socket.x,dy=wrist.y-socket.y,r=hypot(dx,dy);
        if(r>58){
          const release=free*(1-58/r);
          wrist.x-=dx*release;wrist.y-=dy*release;
        }
      }
    }
    if(trade&&pose.hip&&pose.viewFace===viewFace&&pose.step<.096&&(pose.from||reels(e.action))){
      pace(hip,pose.hip,870*pose.step);pace(hand,pose.hand,1500*pose.step);
    }
    pose.hip=hip;pose.lean=lean;pose.hand=hand;pose.front=front;
    pose.angle=angle;pose.barrel=barrel;pose.second=second;pose.cloth=clothSwing;pose.viewFace=viewFace;
    pose.spine=spine;pose.neck=neck;pose.nod=nod;pose.near=near;pose.far=far;
    pose.bend=bend;pose.grip=grip;pose.width=width;
    pose.lead=leadFoot;pose.rear=rearFoot;
    if(e.pin&&time-e.pin.at<.38){
      const scale=(e.stats?.height||rig.height)/150,a=lean+spine;
      const x=hip.x+16*sin(lean)+(dying?direction*ease(p/.54)*15:0);
      const y=hip.y-16*cos(lean);
      bindPin(e,x*viewFace*scale,y*scale-air,a*viewFace,scale);
    }

    // Resolve the pose before drawing so all layers share the same pivots.
    if(service){
      repairCurrent(c,e,time,{
        x:hip.x+front.x*cos(lean)-front.y*sin(lean),
        y:hip.y+front.x*sin(lean)+front.y*cos(lean)
      },viewFace);
    }
    if(trade)trappings(c,e,time,hip,lean+spine*.6,thrown||e.air?999:air,viewFace,turning);
    if((duellist||rig.mantle)&&!bust&&e.role!=='heavy'&&e.kind!=='duelist'){
      const shoulder=duellist?31:22,collar=duellist?11:13;
      const backX=hip.x+16*sin(lean)-collar*cos(lean+spine)+shoulder*sin(lean+spine);
      const backY=hip.y-16*cos(lean)-collar*sin(lean+spine)-shoulder*cos(lean+spine);
      const stream=duellist?.16*gait+.45*clothSwing+.33*follow-.2*prep+fall*direction*.74:
        clothSwing*.73+gather*.1+stepIn*(rush?.78:.49)+fall*direction*1.13+kneel*.53;
      const tilt=mix(stream,collector?-.269:duellist?0:-.59,turning);
      drape(c,e.kind==='emperor'?shroud:duellist?indigo:rig.mantle,backX+turning*12,backY,mix(tilt,1.408*direction,fold),fold);
    }
    if(uniform.tail&&!bust){
      const trail=clothSwing+fall*direction*.78+(viper?.27*prep:stepIn*.67);
      const tilt=mix(trail,collector?-.43:-.95,turning);
      drape(c,uniform.tail,hip.x+turning*(collector?0:7),hip.y,mix(tilt,1.42*direction,fold),fold);
    }
    pose.splay=splay;
    leg(c,rig,atlas,{x:hip.x+splay,y:hip.y},leadFoot,true,turning,turnAt);
    leg(c,rig,atlas,{x:hip.x-splay,y:hip.y},rearFoot,false,turning,turnAt);
    c.save();c.translate(hip.x,hip.y);c.rotate(lean);
    const pressure=lord?clamp(.65*prep+.82*follow+.28*charge+.22*surge+.21*fatigue):0;
    c.save();ribcage(c,spine);
    const rack=e.kind==='cranequeen'||(e.kind==='emperor'&&e.phase!==3);
    if(turning&&!rack){
      // The pennant and fan turn edge-on behind the shoulder, not across
      // the whole silhouette when the body changes its visible side.
      if(trade&&(e.kind==='silk'||e.kind==='guard'))c.scale(max(.04,abs(cos(PI*turnAt))),1);
      // Tuck the landing harness, court fan or silk tails behind the body.
      c.translate((collector?2:15)*turning,-43);
      // Swinging the entire court costume like the fan flung the long
      // hem across the chest. Fold the silk behind the body in depth.
      if(e.kind==='janissary')c.translate(-12*turning,31*turning);
      if(collector)c.rotate(-.12*turning);
      else if(viper)c.rotate(-.41*turning);
      else c.rotate(-.22*turning);
      c.translate(0,43);
    }
    // A back landing rolls the harness into depth under the near shoulder.
    if(onBack)c.scale(1-.55*onBack,1);
    if(e.kind==='bronze'){
      wear(c,quiver,-19,-11,-.25-.07*gait);
    }else if(e.kind==='silk'){
      wear(c,silkFan,-9,-44,.19+.32*charge-.19*gait+.12*sin(4*time));
    }else if(e.kind==='brute'){
      wear(c,armoury.stack,-22,-26,-.1);
      for(let i=0;i<8;i++){
        const u=(time*1.7+i*.19)%1;
        const x=-39+8*sin(i*4+time)-24*u,y=-77+15*(i%2)-u*(14+33*charge);
        line(c,x,y,x+2,y+3,'#ffc570',1.7*(1-u));
        gleam(c,x,y,(1-u)*7,'#ff4217');
      }
    }else if(e.kind==='drowned'){
      wear(c,armoury.tank,-17,-9,-.22);
      const spent=e.ventAt!=null;
      line(c,-33,-56,-30,-45,'#0b1624',7);
      line(c,-33,-56,-30,-45,spent?'#344759':'#87ffe7',3);
      for(let j=0;!spent&&j<4;j++){
        const u=(time*.8+j*.25)%1;
        const x=-38-8*sin(j+time*3)-u*9,y=-60-39*u;
        c.beginPath();c.arc(x,y,2.8*(1-u),0,turn);c.strokeStyle='#87e5dd';c.lineWidth=1;c.stroke();
      }
    }else if(e.kind==='railhunter'){
      wear(c,armoury.jet,-15,-30,-.64);
      const blast=burnout?0:max(gait*.56,charge,.93*follow);
      if(blast>.01){
        c.save();c.translate(-44,-9);c.rotate(-.64);
        for(let d=-1;d<=1;d++){
          line(c,-8,d*3,-8-(27+11*sin(time*44+d))*blast,d*3,d?'#ff7e29':'#fff999',3);
        }
        gleam(c,-7,0,16*blast,'#ff830a');c.restore();
      }
    }else if(e.kind==='sentinel'){
      if(!bust)wear(c,armoury.tablet,-17,-35,.09);
    }else if((e.role||e.kind)==='engineer'){
      wear(c,cells,-24,-25,-.13+.08*gait);
      line(c,-24,-50,-36,-74,'#08101c',3);
      line(c,-24,-50,-36,-74,'#80eaca',1);
      gleam(c,-36,-74,(6+2*sin(time*6))*(1-fall),'#3dffe4');
    }
    else if((e.role||e.kind)==='heavy'){if(!bust)wear(c,cells,-17,-30,-.28)}
    else if(rack&&turning>.015)turnRack(c,e,time,turnAt,turning);
    else if(e.kind==='cranequeen')courtWing(c,e,time,charge,fold,gait,follow);
    else if(['janissary','emperor','mantis'].includes(e.kind))newHarness(c,e,time,charge,gait,fold);
    else if(lord)backRig(c,collector,pressure,lean+spine,time,surge,(e.phase||1)-1,sealBreak,echo,fold);
    else if(!shade&&!bust)equipment(c,rig,time+seed,gait,charge,force);
    if(!coat?.crown)guild(c,e,time,charge,gait,fold,lean);
    if(viper&&!shade&&!coat?.crown)scarf(c,-11,-50,time,gait+follow+force*.65+airborne,fold);
    c.restore();
    const split=viper&&turning?ease((turning-.54)/.43):0;
    // The off-hand blade is let go too: it lands on the other side of the
    // body from the main blade and lies flat.
    let off=front,offAngle=second;
    if(viper&&dying&&!e.boss){
      const side=uppercut?direction:-direction;
      off=letGo(loose2,p,.12,min(.7,groundMark+.09),hip,lean,front.x,front.y,second,
        mix(side*min(46+((e.seed||0)%1)*10,side===direction?frontRoom:rearRoom),side*min(20,side===direction?frontRoom:rearRoom),ledge),-4,side*(.5*PI-.04),17,-side,last);
      offAngle=off.angle;
    }
    const secondCharge=charge*mix(twin?.58:0,.5,split);
    if(!bothHands){
      arm(c,rig,atlas,far,front,true,undefined,turning,bend);
      offhand(c,e,off,offAngle,secondCharge,dying);
    }
    // As the press operator turns front-on, its armoured shoulders
    // foreshorten on either side of the exposed furnace. In profile the
    // rear cap recedes behind the ribcage instead of masking the visor.
    const spread=(e.role||e.kind)==='heavy'?ease((turning-.13)/.76):0;
    if(spread&&!bust){
      c.save();ribcage(c,spine);
      c.translate(11+18*spread,-36);
      c.scale(-.55*spread,.87);
      wear(c,pauldron,0,0,.04);c.restore();
    }
    const flank=ease((turning-.14)/.795);
    if(flank>0&&!bothHands){
      const joint={x:mix(-8,far.x,flank),y:far.y-4*(1-flank)};
      sleeve(c,e,rig,coat,time,follow,charge,lean,-1,joint,turning);
    }
    if(bust){
      bustTorso(c,bust,width,spine,neck,nod,turning);
      if(!tradeRig[e.role||e.kind]){
        c.save();ribcage(c,spine);bustTurn(c,bust,width,turning);bustNeck(c,bust,width,neck,nod);
        visor(c,e,time,charge,fall);c.restore();
      }
    }else{
      c.save();if(girth!==1)c.scale(girth,1);
      torso(c,rig,spine,neck,nod,time+seed,charge,facing,look,coat,turnAt);
      c.restore();
    }
    if(e.kind==='emperor'||e.kind==='janissary'){
      c.save();ribcage(c,spine);c.translate(14*(1-turning),-30);
      c.scale(.79+.09*turning,.81);
      wear(c,e.kind==='janissary'?palaceCoat:coronation,0,0,0);
      if(e.kind==='emperor')gleam(c,-1,-1,6+13*charge,'#ffb045');
      c.restore();
    }
    if(tradeRig[(e.role||e.kind)]){
      c.save();ribcage(c,spine);
      if(e.kind==='reaper'&&!bust){
        // The collar opens around the visor as the chest turns. Keep
        // the middle barb short enough for the face to stay readable.
        for(let j=0;j<5;j++){
          const d=j-2;
          line(c,mix(-18+j*6,d*9,turning),-46+4*turning,
            mix(-26+j*7,d*13,turning),mix(-56-5*sin(j*.9),-46-5*abs(d),turning),'#fc4462',2.3);
        }
      }
      const x=look?5.7*cos(PI*clamp(turnAt+.067*turning))*(turnAt<.5?1:-1):rig.neck[0]*88/rig.chest[3]-44*rig.chest[2]/rig.chest[3];
      if(bust){bustTurn(c,bust,width,turning);bustNeck(c,bust,width,neck,nod)}
      else{
        c.translate(x*girth,-78+rig.neck[1]*88/rig.chest[3]+6);c.rotate(neck);
        c.translate(0,-6);c.rotate(nod);
        if(headSize!==1)c.scale(headSize,headSize);
      }
      if(helms[e.kind]&&!bust&&!coat?.crown&&!(dying&&droppedHat[e.kind])){
        c.save();c.scale(1-.24*turning,1);wear(c,helms[e.kind],0,0,0);visor(c,e,time,charge,fall);c.restore();
      }else if(trade&&!coat?.crown)visor(c,e,time,charge,fall);
      if(shade&&!(dying&&falls.get(e)?.broke>0)){
        c.globalAlpha=opacity;
        if(!bust)wear(c,mask,0,1,0);
      }
      if(e.kind==='ronin'){
        c.save();
        if(dying&&!bust)c.globalAlpha=0;
        if(fold)c.rotate(-direction*.555*fold);
        if(watch){
          const angle=-.34+.095*sin(time*5.9+seed)+.39*gait+.31*clothSwing+.32*lag+.46*follow;
          wear(c,watchCord,-16,-12,angle-.32);
          wear(c,watchCord,-19,-13,angle);
        }
        if(!bust)wear(c,kettle,-2,-9,.03);
        if(watch){
          line(c,-25,-17,26,-17,'#6e1929',3.8);
          line(c,-26,-18,26,-18,'#f99559',.92);
          line(c,0,-16,10,-16,'#fdb855',1.6);
          gleam(c,1,-25,(5.5+2*charge)*(1-fall),'#ff992f');
        }
        c.restore();
        if(!bust){line(c,-10,1,9,2,'#164463',8);line(c,-10,0,8,2,'#77eaff',1)}
      }
      if(e.elite)wear(c,crest,-3,-14,-.1);
      c.restore();
    }
    if(bothHands){
      offhand(c,e,off,offAngle,secondCharge,dying);
      arm(c,rig,atlas,far,front,true,undefined,turning,bend);
      sleeve(c,e,rig,coat,time,follow,charge,lean,-1,far,turning);
    }
    if(e.kind==='cranequeen'&&!shot){
      const angle=e.finish&&slash?-1.59-.17*sin(time*3)+prep*1.03+follow*2.73:
        -1.59-.17*sin(time*3)+charge*.89-follow*.37;
      wear(c,duellingEdge,front.x,front.y,blendAngle(angle,-PI+.1631,ease(turning)));
    }
    const quarterHelm=(coat?.crown||e.kind==='ferryman')&&turning>.315&&!helms[e.kind]&&!bust;
    if(quarterHelm){
      c.save();ribcage(c,spine);
      c.translate((1-turning)*(rig.neck[0]-rig.chest[2]*.5)*88/rig.chest[3],-72+rig.neck[1]*88/rig.chest[3]);
      c.rotate(neck);c.translate(0,-6);
      helmTurn(c,e,turnAt,nod);c.restore();
    }
    if(!quarterHelm&&e.kind==='ferryman'){
      c.save();ribcage(c,spine);
      c.translate(look?0:(rig.neck[0]-rig.chest[2]*.5)*88/rig.chest[3],-72+rig.neck[1]*88/rig.chest[3]);
      c.rotate(neck);c.translate(0,-6);c.rotate(nod);
      c.scale(1-.29*turning,1);
      wear(c,divingCap,0,0,0);gleam(c,11,-10,(4+charge*5)*(1-fall),'#4beaff');
      c.restore();
    }
    if(coat?.crown&&!quarterHelm){
      c.save();ribcage(c,spine);
      if(bust){bustTurn(c,bust,width,turning);bustNeck(c,bust,width,neck,nod)}
      else{
        c.translate(look?0:(rig.neck[0]-rig.chest[2]*.5)*88/rig.chest[3],-72+rig.neck[1]*88/rig.chest[3]);
        c.rotate(neck);c.translate(0,-6);c.rotate(nod);
        c.scale(1-.27*turning,1);
      }
      if(e.kind==='emperor'&&e.phase===3){
        const emergence=e.shiftTo!=null?ease(e.progress):1;
        c.save();c.globalAlpha*=emergence;
        wear(c,bladeRibbon,-8,-18,.07+.13*sin(time*5)-.47*fold+charge*.18);
        wear(c,bladeRibbon,-8,-18,.29+.18*cos(time*7)+follow*.31);
        wear(c,imperialVeil,0,0,-.03);c.restore();
        if(emergence<1){
          c.save();c.globalAlpha*=1-emergence;
          wear(c,coat.crown,0,-22*emergence,.2*emergence);c.restore();
        }
      }else if(!bust&&!(dying&&droppedHat[e.kind]))wear(c,e.kind==='cranequeen'?craneHelm:helms[e.kind]||coat.crown,0,0,0);
      const inert=e.kind==='sentinel'&&!e.woken;
      if(trade&&!inert)visor(c,e,time,charge,fall);
      else if(!inert)gleam(c,7,-10,(5+charge*10)*(1-fall),dyes[e.kind][1]);
      if(e.restarted&&time-e.relitAt<1){
        for(let j=0;j<10;j++){
          const u=((time-e.relitAt)*1.6+j*.1)%1;
          const x=sin(j*17)*(9+13*u),y=24-u*66;
          line(c,x,y,x-2,y-8,'#ffd87b',2*(1-u));gleam(c,x,y,6*(1-u),'#ffbd4b');
        }
      }
      c.restore();
    }
    if(uniform.flap&&!bust){
      const x=-9*(1-turning),swing=-lean*(1-fall)+.45*clothSwing+.24*gait*cos(step);
      if(uniform.flap.hem&&hip.y>-49){
        // The apron hangs from the turning waist. Unroll the belt
        // transform before testing its lower corners against the deck.
        const a=cos(lean),b=sin(lean);
        c.save();c.rotate(-lean);c.translate(0,-hip.y);
        drape(c,uniform.flap,x*a+4*b,hip.y+x*b-4*a,swing+lean,0);c.restore();
      }else wear(c,uniform.flap,x,-4,swing);
    }
    if(rig.heavy&&e.kind!=='emperor'&&e.kind!=='janissary'){
      const heat=(e.phase||1)-1;
      c.save();ribcage(c,spine);
      const reveal=ease((turning-.16)/.73),lamp=23.3*(1-reveal);
      c.save();c.translate(lamp,-31.5);c.scale(mix(.774,1,reveal),1);
      // The engine winds up for the second wave. Keep its bearing after
      // an interrupted return so a parry doesn't snap the rotor backward.
      pose.spin=(pose.spin||0)+echo*10*min(.06,max(0,time-(pose.spinAt??time)));
      pose.spinAt=time;
      if(!bust)spin(c,iris,0,0,11.1,time*.71+pressure*2.61+pose.spin);
      c.restore();
      if(!bust||bust.lamp)gleam(c,bust?bustX(bust,bust.lamp[0],width):lamp,bust?bustY(bust,bust.lamp[1]):-31.5,(7+heat*3+pressure*6+echo*8+sin(time*6)*1.5)*(1-fall),'#ff7520');
      c.restore();
      const tug=2.7*sin(time*4+seed)+4.2*lag+8*stepIn+6*surge-3*reset;
      if(!bothHands)tether(c,hand,angle,lean,hip,tug);
    }
    // The shield belongs to the far arm. Keep the near sleeve and hand
    // visible as they cross the face of the shield.
    if(shielded){
      const broken=clamp(((e.guardUntil||0)-time)*4)*ease((time-(e.guardAt??-1))/.19);
      const brace=(1-fall)*(1-.59*follow)*(1-.8*turning);
      const square=ease((turning-.13)/.87);
      let x=mix(front.x,35+6*chamber-21*block+5*spring,brace)*(1-square);
      let y=mix(front.y,-10+broken*10-6*chamber-11*block,brace)+7*square;
      {
        // A shoulder rush throws the plate forward; a thrust clears it.
        const plate=acts[e.tech]?.plate,go=windup?-.35*ease((p-.1)/.5)*(1-ease((p-.86)/.14)):strike?ease(p/.16)*(1-ease((p-.5)/.5)):0;
        if(plate)x+=plate*go;
        if(e.stance==='shield'&&!turning){x+=5*poise;y-=5*poise}
        if(thrown||prone||walled){x=mix(x,front.x,.8);y=mix(y,front.y,.8)}
      }
      const tilt=(.13+.82*broken-.42*prep-.24*block+.1*spring)*(1-square)*(1-fall)-.89*overhang;
      // Project the seven corners of the rim against the deck. A low
      // stagger can roll a bottom corner lower than the central point.
      const a=sin(lean+tilt),b=cos(lean+tilt);
      const edge=max(-19*a-40*b,-8*a-50*b,9*a-50*b,20*a-39*b,17*a+28*b,a+51*b,-15*a+31*b);
      const rise=max(0,hip.y+x*sin(lean)+y*cos(lean)+edge+1);
      x-=sin(lean)*rise;y-=cos(lean)*rise;
      let lie=0,shieldTilt=tilt;
      if(dying){
        // The strap slips: the shield drops off the arm, rocks once and
        // settles flat on the deck beside the body.
        const s=letGo(looseShield,p,.17,min(.7,groundMark+.08),hip,lean,x,y,tilt,
          mix(-direction*min(direction<0?66:80,rearRoom),direction*min(24,frontRoom),ledge),-14,(direction<0?1:-1)*(.5*PI-.05),14,0,last);
        lie=s.u;x=s.x;y=s.y;shieldTilt=s.angle;
      }
      if(lie<.06){
        line(c,front.x,front.y,x,y,'#192033',10);
        line(c,front.x,front.y,x,y,'#849d9f',3);
      }
      const buckler=e.kind==='palace'?palaceShield:shield;
      if(e.kind==='immortal'){
        // The sun disc leaves on its rim and rolls away from its bearer.
        const away=lie&&f0(e)?.T||0;
        c.save();c.translate(x-(lie?direction*0:0),y-(lie?16*ease(lie*2):0));c.scale(.98,.98);wear(c,armoury.wheel,0,0,(lie?-direction*away*6:tilt)+.4*time*(1-lie));c.restore();
      }else if(lie){
        c.save();c.translate(x,y);c.rotate(shieldTilt);c.scale(1-.5*ease((lie-.55)/.45),1);
        c.drawImage(buckler.image,buckler.x,buckler.y,buckler.w,buckler.h);c.restore();
      }else{
        c.save();c.translate(x,y);c.rotate(tilt);if(e.kind==='warden')c.scale(1.14,1.12);
        c.drawImage(buckler.image,buckler.x,buckler.y,buckler.w,buckler.h);c.restore();
      }
      if(!broken&&lie<.06&&e.kind!=='palace')gleam(c,x,y-4,(13+charge*9)*(1-fall),e.kind==='immortal'?'#ffbb57':'#69ffeb');
      if(shove>.05){gleam(c,x+8,y-6,34*shove,glow[e.kind]||'#69ffeb');for(let i=0;i<5;i++){const a=-1.1+i*.55;line(c,x+10+cos(a)*(8+20*(1-shove)),y-6+sin(a)*(12+26*(1-shove)),x+10+cos(a)*(20+26*(1-shove)),y-6+sin(a)*(26+30*(1-shove)),'#e9ffff',2.4*shove)}}
    }
    if(hunter) {
      // Aim, hold, loose: the muzzle steadies on its anchor with a faint
      // tremble as the charge peaks, then snaps up on release and the
      // leading arm follows the shot through before settling.
      const anchor=windup?ease((p-.52)/.3):0;
      const tremble=reducedMotion?0:anchor*(.034*sin(time*47)+.019*sin(time*71+1.3));
      const snap=strike?pulse(p,release-.02,release+.05,release+.52):0;
      if(dying&&!e.boss){
        // The rail gun slips from the grip, turns once in the air and lies
        // flat on the deck beside the body.
        const g=letGo(loose2,p,.11,min(.7,groundMark+.06),hip,lean,hand.x,hand.y,barrel+recoil*.35,
          mix(direction*min(direction<0?73:80,frontRoom),direction*min(28,frontRoom),ledge),-7,.04,13,0,last);
        if(e.kind==='bronze'){
          c.save();c.translate(g.x,g.y);c.scale(1,1-.93*g.u);recurve(c,{x:0,y:0},g.angle,0,0);c.restore();
        }else rifle(c,e,g,g.angle,0,0);
      }else if(e.kind==='bronze')recurve(c,hand,barrel+recoil*.35+tremble-.25*snap,handwork[e.tech]?0:charge,handwork[e.tech]?0:kick);
      else rifle(c,e,hand,mix(barrel+recoil*.35+tremble-.25*snap,-.5*PI*direction,fall),charge,kick+1.3*snap);
    } else {
      if((strike||windup&&p>.61)&&!shot&&(!rush||trade)&&!harrier&&e.tech!=='hurl'){
        if(!traceEdge(c,e,pose,hip,lean,hand,angle,viewFace,time)&&!rush)sweep(c,rig,hand,angle,p,backhand,e.kind==='emperor'&&e.phase===3?'quicksilver':edgeByTrade[e.kind]?e.kind:(e.role||e.kind));
      }
      if(harrier)chain(c,e,hand,hip,lean,time,charge,pose,viewFace,pass,backhand,turning,dying?ease((p-.1)/(groundMark-.04)):0,
        mix(uppercut?-direction*min(56,rearRoom):direction*min(direction<0?106:116,frontRoom),direction*min(30,frontRoom),ledge));
      else{
        let held=hand,heldAngle=angle;
        if(dying&&e.boss&&pose.dropped){held=pose.dropped;heldAngle=held.angle}
        if(dying&&!e.boss){
          // Each kind of defeat throws the weapon differently: a rising cut
          // spins it high and back over the feet, a level cut sends it
          // skidding past the head, a heavy tool simply topples.
          const weighty=(e.role||e.kind)==='heavy',fling=((e.seed||0)%1)*14;
          const restX=mix(uppercut?-direction*min(47+fling,rearRoom):direction*min(direction<0?94+fling:101+fling,frontRoom),direction*min(30,frontRoom),ledge);
          const spinSide=uppercut?-direction:direction;
          held=letGo(loose,p,weighty?.16:.09,min(.7,groundMark+(uppercut?.12:.03)),hip,lean,hand.x,hand.y,angle,
            restX,weighty?-20:-4,spinSide*(.5*PI-.03),uppercut?(weighty?15:34):weighty?9:18,
            weighty?0:uppercut?-direction:direction,last);
          heldAngle=held.angle;
        }
        if(dying&&e.boss&&pose.dropped?.hidden){
          // The captain's own sequence has already broken the weapon.
        }else if(e.kind==='sentinel'){
          wear(c,armoury.pillar,held.x,held.y,heldAngle);
          if(e.woken)gleam(c,held.x+61*sin(heldAngle),held.y-61*cos(heldAngle),10+24*charge,'#41decc');
        }
        else if((e.role||e.kind)==='heavy'){
          wear(c,e.kind==='brute'?hardware.brute:press,held.x,held.y,heldAngle);
          gleam(c,held.x+61*sin(heldAngle),held.y-61*cos(heldAngle),(10+13*charge+(e.kind==='brute'?9:0))*(1-fall),'#ff551e');
        }
        else if(trade&&hardware[e.kind]){
          wear(c,hardware[e.kind],held.x,held.y,heldAngle);
          tipGlint(c,e,held,heldAngle,charge*(1-fall));
        }
        else if((e.role||e.kind)==='ronin'){wear(c,duellingEdge,held.x,held.y,heldAngle);tipGlint(c,e,held,heldAngle,charge*(1-fall))}
        else if(e.kind==='drowned'){c.save();c.translate(held.x,held.y);c.rotate(heldAngle);c.scale(1.12,1.12);wear(c,spear,0,4,0);c.restore();tipGlint(c,e,held,heldAngle,charge*(1-fall))}
        else if(e.kind==='silk'){wear(c,wingBlade,held.x,held.y,heldAngle);tipGlint(c,e,held,heldAngle,charge*(1-fall))}
        else if(e.kind==='janissary'||e.kind==='emperor'||e.kind==='cranequeen'){
          const sword=e.kind==='cranequeen'||e.phase===3&&e.kind==='emperor'?duellingEdge:e.kind==='emperor'?eclipseBlade:kilij;
          wear(c,sword,held.x,held.y,heldAngle);
          gleam(c,held.x+58*sin(heldAngle),held.y-58*cos(heldAngle),18*charge*(1-fall),'#ffba53');
        }
        else if(!e.unarmed)prop(c,rig.tool,held,heldAngle,shot?0:charge*(1-.5*split),time);
      }
    }
    arm(c,rig,atlas,near,hand,false,rig.heavy?time*3.5-pressure*1.8:undefined,turning,grip);
    const badge=crestsByTrade[(e.role||e.kind)];
    if(badge&&bothHands&&!coat?.plate&&!bust){
      c.save();c.translate(far.x,far.y+2);
      c.scale(viper?-.54:rig.heavy?-.85:-.69,viper?.54:rig.heavy?.85:.69);
      wear(c,badge,0,0,lean*.3-.2);c.restore();
    }
    if(badge&&!bust&&(!coat?.plate||turning<.45)){
      c.save();c.translate(near.x,near.y+2);
      c.scale(viper?.54:rig.heavy?.85:.69,viper?.54:rig.heavy?.85:.69);
      wear(c,badge,0,0,lean*.3-.2);c.restore();
    }
    if((e.role||e.kind)==='heavy'&&!bust){
      c.save();c.translate(mix(near.x,-29,spread),mix(near.y,-36,spread));
      c.scale(1-.45*spread-.25*onBack,1-.13*spread);
      wear(c,pauldron,0,0,mix(.12+lean*.3,.04,spread));c.restore();
    }
    sleeve(c,e,rig,coat,time,follow,charge,lean,1,near,turning);
    if(braceHead){
      c.save();c.globalAlpha*=braceHead;
      arm(c,rig,atlas,far,front,false,undefined,turning,bend);
      c.restore();
    }
    if(e.move==='volley')volleyTell(c,e,front,lean,charge,kick,prep+follow,aim,turning);
    if(trade&&e.bit)trinket(c,e,time,front,lean);
    if(life.spark>.3){const x=(front.x+hand.x)*.5+8,y=min(front.y,hand.y)-2;gleam(c,x,y,8,'#ffc36a');sparksFrom(c,x,y,(time*3)%.4,1,5,'#ffdf9a',Math.floor(time*2.5)*7,500)}
    c.restore();
    if(strike&&rush&&(e.kind==='silk'||e.kind==='cranequeen')){
      const clearance=((e.originY??e.y)-e.y)/max(.6,e.stats.height/150);
      c.save();c.globalAlpha*=sin(p*PI);
      for(let j=0;j<3;j++){
        const sx=-24-j*13;
        c.beginPath();c.moveTo(-13,-81+j*7);
        c.bezierCurveTo(sx-30,-121+sin(time*9)*8,sx-91,clearance-66,sx-102,clearance-20+j*7);
        c.strokeStyle=j===1?'#ffce8f':'#b12352';c.lineWidth=j===1?2:5;c.stroke();
      }
      c.restore();
    }
    if(strike&&rush) {
      c.save();c.globalAlpha*=sin(p*PI)*.49;
      const trail=c.createLinearGradient(-134,0,-24,0);
      const wake=trade?glow[e.kind]:rig.color;
      trail.addColorStop(0,wake+'00');trail.addColorStop(.7,wake);
      trail.addColorStop(1,wake+'00');c.fillStyle=trail;
      for(let i=0;i<3;i++){
        const y=hip.y-8-12*i,d=sin(time*19+i)*6;
        c.beginPath();c.moveTo(-131+i*9,y+d);
        c.quadraticCurveTo(-89,y-d*.35,-24,y-4);
        c.quadraticCurveTo(-67,y-d*.35+4-i,-131+i*9,y+d);c.fill();
      }
      c.restore();
    }
  }

  // The cistern guardian is an articulated bronze spine. Its jaw meets the
  // exact simulation point (98, -24) at the ground strike's 28% release.
  const vertebra=patch(52,76,-26,-42,(c,p,g)=>{
    const edge=g(-20,21,['#1d1625','#985323','#ffce81','#b5733a','#3d1b18']);
    p('M-18 -9L-22 -23L-10 -15L-4 -39L5 -17L13 -20L21 -6L19 12L12 22L-4 25L-21 12Z',edge,'#0b0d23',2);
    p('M-19 -10Q-13 -19 6 -16L19 -8L15 14L-3 22L-21 11Z',g(-20,17,['#0f1627','#104842','#549285','#183845','#111329']),'#071429',1.4);
    p('M-13 -7L1 -13L14 -7L4 8L-7 8Z','#091828','#d19854',1.3);
    p('M-9 -5L0 -9L9 -5L0 3Z','#2acdb6','#9fffea',1);
    p('M-13 11L-2 16L12 9 M-16 -12L-4 -16L8 -14 M-4 -31L-3 -20',null,'#ffca8d',1.1);
    for(let i=0;i<6;i++)line(c,-17+i*5,11+sin(i*.65)*5,-16+i*5,14+sin(i*.65)*5,'#08151c',.8);
  });
  const jaw=patch(80,44,-28,-26,(c,p,g)=>{
    p('M-18 -12L-9 -20L12 -19L29 -12L43 -11L37 2L5 8L-18 1Z',g(-17,42,['#35262e','#96855c','#32504c','#c0904b','#245355']),'#070d1f',2);
    p('M-15 -6L-2 -12L15 -9L35 -12L27 -5L6 -1L-4 2Z','#091627','#e59750',1.5);
    for(let i=0;i<5;i++)p('M'+(8+6*i)+' -9l4 -10 2 11Z','#e9e1ba','#221629',1);
    line(c,2,4,32,-2,'#5ce4c6',1);
  });
  const cobraHood=patch(80,49,-76,-22,(c,p,g)=>{
    const silk=g(-72,0,['#0b2433','#28605f','#152433','#8cb68e','#144343']);
    const edge=g(-70,-4,['#7c3f2b','#ffd783','#894e2c','#fcc583','#463330']);
    p('M-72 2L-54 -9L-58 -17L-29 -8L-15 -15L-1 1L-22 11L-23 20L-42 10L-62 17L-51 8Z',silk,'#091528',2);
    p('M-68 2L-47 -3L-54 -14L-31 -5L-16 -12L-4 1L-21 -3L-31 1L-20 6L-46 6L-54 12L-48 5Z',edge,'#210f1e',1.3);
    p('M-52 1L-35 -4L-14 0L-35 5Z','#082238','#d38d50',1.3);
    p('M-44 1L-36 -2L-32 1L-37 3Z','#7afed7');
    for(let i=0;i<6;i++){
      const x=i*5-46;
      line(c,x,8,x+3,5,'#c78f55',.8);
      line(c,x,-5,x-3,-8,'#071624',.9);
    }
  });
  const tideMask=patch(71,48,-29,-32,(c,p,g)=>{
    const enamel=g(-26,37,['#0d1e38','#126762','#eebd6e','#1e635d','#a05430','#151327']);
    const gilt=g(-26,37,['#381b21','#ffce6f','#ac592b','#5d3117','#ffe5a8']);
    p('M-23 -9L-27 -21L-9 -13L-21 -25L-3 -20L5 -12L20 -17L38 -8L19 -9L7 -1L-2 -8L-10 1Z',enamel,'#111121',1.7);
    p('M-25 -19L-1 -9L-8 -3L4 -8L17 -13L28 -11L11 -11L6 -5L8 -1L-1 2L-16 -7Z',gilt,'#101927',1.2);
    p('M-9 -10L2 -11L10 -7L0 -4Z M13 -10L23 -8L15 -7Z','#091727');
    p('M-6 -9L6 -8L1 -6Z','#dafedc');
    p('M-21 -2L-10 -3L-6 1L6 0L2 5L-14 5L-24 1Z',enamel,'#100e1a',1.3);
    for(let j=0;j<4;j++)line(c,-18+5*j,-1,-16+5*j,3,'#ffc675',.91);
  });
  function unveil(c,e,t,charge,slam,fall,stun){
    const shed=e.phase===3&&e.shiftTo!=null?1-ease(e.progress):e.phase===3?0:1;
    const flare=clamp(.22+.33*(e.phase-1)+charge*.77+.08*sin(t*5)-.23*stun);
    c.save();c.scale(1-fall*.7,1-fall*.7);
    for(let j=-2;j<=2;j++){
      const size=(1-.18*abs(j))*(abs(j)===2?shed:1);
      if(size<.01)continue;
      const a=.04+j*(.11+.155*flare)+.055*sin(t*5+j*.5)-.71*slam;
      c.save();c.rotate(a);
      c.scale((.50+.42*flare)*size,.42+.09*flare);
      wear(c,cobraHood,0,0,0);
      gleam(c,-37,0,6+4*charge,'#1fd9e0');
      c.restore();
    }
    c.restore();
  }
  function streamers(c,t,charge,open,fall){
    const angle=.18+.27*charge+.76*open;
    for(let j=0;j<2;j++){
      c.save();c.translate(19,1+j*1.8);
      c.scale(1-.65*fall,1-.83*fall);
      const drift=sin(t*4+j*3.2)*4;
      c.beginPath();c.moveTo(0,0);
      c.bezierCurveTo(17,10+j*5,12,19+drift,4-20*charge,14+j*4+drift);
      c.bezierCurveTo(-11-20*charge,9+j*8+drift,-14-8*charge,23+j*8+drift,-23-19*charge,20+j*6+drift);
      c.strokeStyle='#131124';c.lineWidth=2.34;c.stroke();
      c.strokeStyle=j?'#f2b663':'#68ffe5';c.lineWidth=.97;c.stroke();c.restore();
    }
    if(open>.12&&fall<.5){
      const span=15*open+6*sin(8*t);
      const x=23+span,y=1+angle*9;
      line(c,14,0,x,y,'#521327',1.96);
      for(const side of [-1,1])line(c,x,y,x+6,y+side*3,'#fb4067',.99);
    }
  }
  // The hood, mandible, eyes and fangs have separate facing planes.
  // A side jaw vanishes behind the near nostril on exit from the turn.
  function snakeMask(c,e,t,aperture,depth,charge){
    const edge='#f2bf70',ink='#0c1023',glow=e.phase===3?'#ff6951':'#8bffe0';
    const px=25*(1-depth),angle=1-depth;
    for(const d of [1,-1]){
      c.save();c.scale(d,1);c.translate(4,-6);
      const part=d<0?1:depth;
      for(let i=2;i>=0;i--){
        c.save();c.rotate((i-1)*.19+.03*sin(t*4+i));
        c.scale(-part*(.5+.07*e.phase),.31+.09*depth);
        wear(c,cobraHood,0,0,0);c.restore();
      }
      c.restore();
    }
    c.save();c.translate(px,0);
    const plate=c.createLinearGradient(-23,-13,20,3);
    ['#172742','#196863','#9ecaaa','#287972','#11243d'].forEach((col,i)=>plate.addColorStop(i/4,col));
    const shape=(fill,stroke,width,...v)=>{
      c.beginPath();c.moveTo(v[0],v[1]);for(let j=2;j<v.length;j+=2)c.lineTo(v[j],v[j+1]);
      c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=width;c.stroke();
    };
    const drop=4+aperture*16;
    shape('#361321',ink,2,-18,-3,16,-3,12,drop+4,-9,drop+5);
    shape(plate,edge,1,-17,drop,0,drop+2,12,drop-2,9,drop+5,0,drop+7,-11,drop+4);
    shape(plate,ink,2,-23,-8,-19,-21,-9,-29,4,-23,16,-28,21,-15,16,-1,0,4,-14,1);
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      const rim=20-6*angle*d;
      shape(plate,ink,1.5,2,-14,rim+7,-25,rim,-10,10,-3,3,-4);
      shape(edge,ink,1,0,-15,rim+6,-19,rim-6,-11,0,-6);
      shape(ink,ink,1,2,-11,rim-2,-14,9,-6);
      line(c,6,-9,rim-5,-12,glow,1.8);
      gleam(c,9,-10,6+charge*6,glow);
      shape('#fff6c5',ink,1,8,0,14,-2,10,10+aperture*4);
      line(c,5,1,8,-1,edge,1.4);
      c.beginPath();c.moveTo(12,2);c.bezierCurveTo(23,10,10,24,31+sin(t*5)*3,19);
      c.strokeStyle=glow;c.lineWidth=1;c.stroke();
      c.restore();
    }
    shape(plate,ink,1.5,-8,-8,0,-16,9,-5,8,2,0,4,-10,1);
    line(c,-6,-2,-3,0,ink,1.7);line(c,4,0,7,-2,ink,1.7);
    c.restore();
  }
  function drawSerpent(c,e,t,charge,kick,recoil,turning,viewFace,phase){
    const fire=e.action==='attack',p=e.progress,dist=e.stats.height/150;
    const fall=e.action==='dead'?ease(p/.69):0;
    const stun=e.action==='stunned'||e.action==='hurt'?pulse(p,0,.25,1):0;
    let slam=fire&&e.move==='slam'?pulse(p,0,.28,.98):0;
    const rush=fire&&e.move==='rush'?pulse(p,0,.35,1):0;
    const spit=e.move==='volley'?(fire?1-ease((p-.32)/.59):e.action==='windup'?ease(p/.74):0):0;
    const reach=abs(cos(phase*PI)),spin=phase<.5?1:-1;
    const uncoil=sin(t*3.7+e.stridePx*.015);
    const bite=e.finish&&e.move==='slash'?
      (fire?.66+.34*ease(p/.18)-ease((p-.60)/.4):e.action==='windup'?.66*ease((p-.74)/.26):0):0;
    let x=reach*mix(mix(mix(6+uncoil*5-22*charge+24*rush+19*recoil+kick*10,98/dist-22,slam),146/dist-47,bite),36,fall);
    let y=mix(mix(mix(-117+sin(t*4)*5-7*charge+19*recoil+34*stun+48*rush+25*spit,-24/dist-4,slam),-51/dist,bite),-14,fall);
    const gape=e.finish&&e.move==='slash'?(fire?1:e.action==='windup'?ease((p-.53)/.39):0):0;
    let aperture=.10+.08*uncoil+(.26+.29*spit+.52*gape)*charge+(.46-.4*bite)*kick+.28*stun;
    const head=hinge(e,t,x,y,aperture,slam,viewFace,.13);
    x=head.x;y=head.y;aperture=head.a;slam=head.arc;
    if(e.pin)bindPin(e,x*viewFace*dist,y*dist,0,dist);
    c.save();c.beginPath();c.rect(-220,-235,440,237);c.clip();
    // A tapering tail trails the main coil. No separate collision volume.
    for(let i=11;i>=0;i--){
      // A wave travels from the neck to the end of the coil. A
      // physical section keeps its side until the turn reaches it.
      const bearing=spin*cos(PI*clamp((phase-i*.012)/(1-i*.012)));
      c.save();c.translate((-8*i-23)*bearing+spin*turning*18*sin(i*.45),-12+sin(t*4-i*.52)*min(9,i)-turning*i*.95);
      const k=.76-.048*i;c.scale(k,k);wear(c,vertebra,0,0,.1*sin(i+t*3));c.restore();
    }
    for(let i=0;i<=10;i++){
      const u=i/10,v=1-u;
      const a=reach*(-18*v+sin(2*PI*u+uncoil*.46)*26*sin(PI*u)-26*sin(PI*u)+uncoil*7*v)+x*u+turning*spin*20*sin(PI*2*u)*sin(PI*u);
      const b=-17*v+y*u-34*sin(PI*u)*(slam+fall*.24);
      const k=1.17-.42*u;
      c.save();c.translate(a,b);c.scale(k,k);wear(c,vertebra,0,0,(-1.23+.63*sin(u*PI*2)+u*1.21)*reach+turning*.22*spin*cos(u*PI*2));
      if((i+e.phase)%3===0)gleam(c,-4,-2,(6+12*charge)*(1-fall),'#4effdf');
      c.restore();
    }
    c.translate(x,y);c.rotate(-.12*charge+.31*slam+.42*fall);
    if(turning>.38){
      c.scale(1.32,1.33);snakeMask(c,e,t,aperture,ease((turning-.22)/.78),charge);
      c.restore();return;
    }
    c.scale(1.42,1.42);
    unveil(c,e,t,charge,slam,fall,stun);
    wear(c,jaw,-3,6,aperture);
    wear(c,outfit(e,crew.ferryman).crown,0,0,0);
    wear(c,tideMask,0,0,0);
    streamers(c,t,charge,aperture,fall);
    gleam(c,8,-10,(9+10*charge)*(1-fall),e.phase===3?'#ff462a':'#97ffec');
    if(spit)gleam(c,26,1,(5+13*charge)*(1-fall)*spit,'#ff814d');
    c.restore();
  }
  function draw(c,e,time,clock=time) {
    if(e.hidden)return;
    // A street foe's fall runs on its own clock (see fallOf).
    if(e.action==='dead'&&!e.boss&&guilds[e.kind]&&(e.role||e.kind)!=='drone'){
      figure(c,e,time,clock,fallOf(e,time));
      return;
    }
    // Between here and there: silk and shadow thin out in bands.
    const gone=max(e.fadeOut||0,e.fadeIn!=null?1-e.fadeIn:0);
    if(gone>.99)return;
    if(gone>.01&&!e.boss&&guilds[e.kind]){
      const flip=e.face<0?-1:1,pen=sheetFor();
      figure(pen,e,time,clock);pen.restore();
      shatter(c,e,'veil',gone*.95,-flip,time);
      for(let i=0;i<7;i++){const u=clamp(gone*1.2-i*.05);puff(c,sin(i*5)*30-flip*u*24,-18-i*17-u*18,12+20*u,.4*sin(PI*u),e.kind==='silk'?'#d13b63':'#6a43b8')}
      return;
    }
    figure(c,e,time,clock);
  }
  function figure(c,e,time,clock,ruin) {
    const rig=crew[tradeRig[(e.role||e.kind)]||(e.role||e.kind)];
    if(!loaded||!rig)return;
    skin=null;girth=limbGirth=headSize=1;
    const p=clamp(ruin?.p??(e.progress||0));
    const dying=e.action==='dead';
    // The direction stays fixed even if the victim turns during recovery.
    // A boss shrugs off normal blows but fully reels on a successful counter.
    const flyer=(e.role||e.kind)==='drone';
    const flight=dying&&flyer&&!e.boss?window.RainFall?.pose(e):null;
    const scale=flyer?1:(e.stats?.height||rig.height)/150;
    const poseFall=flight||ruin?.motion;
    const at=poseFall?window.RainFall.still(poseFall,time,flight?.203:.269):time;
    const target=heading(e,at);
    const turnAt=turnPhase(e,at,target);
    // Orthographic bearing of the ribcage. Unlike the old two-profile
    // pivot, a three-quarter view occupies the majority of a step.
    const turning=turnAt<1?sin(PI*turnAt):0;
    const viewFace=(turnAt<.5?-1:1)*target;
    const direction=e.hitDir ? e.hitDir*viewFace : -1;
    const reeling=e.action==='hurt'||e.action==='stunned'||dying;
    const age=ageOfHit(e,clock);
    const strength=.86+.23*clamp(((e.hitPower||180)-136)/159);
    const peak=e.boss&&!reeling ? (e.hitCombo===3 ? .57 : .38) : reeling ? 1 : .6;
    const recovery=dying ? .262 : e.hitCombo===3||e.hitSource==='parry' ? .234 : .19;
    const recoil=direction*strength*peak*(.07+.93*ease(age/.041))*(1-ease((age-.054)/(recovery-.054)));
    const release=e.move==='slam'||e.move==='volley' ? .28 : .18;
    const kick=e.action==='attack'?pulse(p,release,release+(flyer?.145:.095),release+.43):0;
    const charge=e.action==='windup'?ease((p-.12)/.88):e.action==='attack'?1-ease(p/release):0;
    const air=lift(e,clock);
    let stretch=1;
    c.save();
    c.imageSmoothingQuality='medium';
    if(time-e.guardAt<.22){
      const u=clamp((time-e.guardAt)/.22);
      c.save();c.translate(viewFace*24,-e.stats.height*.59);
      c.globalAlpha*=1-u;
      gleam(c,0,0,(1-u)*(reducedMotion?15:25),'#ffba57');
      for(let j=0;j<(reducedMotion?0:4);j++){
        const a=j*2.41,span=4+u*(17+j*3);
        line(c,cos(a)*span,sin(a)*span,cos(a)*span*.68,sin(a)*span*.68,'#ffe5ad',1.45);
      }
      c.restore();
    }
    if(e.move==='chain'&&e.action==='windup'){
      c.save();c.scale(viewFace,1);
      c.globalAlpha*=.22+.58*charge;
      line(c,32,-4,e.range,-4,'#ff4265',2);
      for(let i=0;i<4;i++){
        const x=36+((i+1-e.progress)%4)*60;
        line(c,x+8,-9,x,-4,'#ffa4af',1.8);
        line(c,x+8,1,x,-4,'#ffa4af',1.8);
      }
      c.restore();
    }
    c.translate(0,-air);
    if(poseFall)window.RainFall.align(c,e,poseFall);
    c.scale(viewFace*scale,scale);
    if(!flyer&&!dying&&(e.action==='stunned'||e.action==='hurt'||e.action==='down'||e.action==='rise')){
      c.beginPath();c.rect(-240,-290,480,292);c.clip();
    }
    if(!flyer){
      // Weight, drawn only: the figure compresses over planted feet as a cut
      // lands and springs back once; heavy cuts press harder. A boss gathers
      // low, then rises slowly to full height before a big attack.
      const soft=reducedMotion?.3:1;
      const heavyCut=e.hitCombo===3||e.hitPlunge||e.hitSource==='parry'?1.45:1;
      const press=dying?0:soft*peak*heavyCut*(strength-.62)*
        (pulse(age,0,.045,.2)*.13-pulse(age,.17,.26,.42)*.035);
      let loom=0,sag=0;
      eyeBoss=e.boss?1:0;
      eyeDim=dying?ease(p/.34):e.action==='stunned'?ease(p/.1)*(1-ease((p-.74)/.26))*(.82+.18*sin(time*4.3)):
        e.action==='hurt'?.55*pulse(p,0,.25,1):0;
      // The breath out after a committed blow: a slow sink and rise.
      if(e.action==='recover')sag=soft*(e.boss?.062:rig.heavy?.052:.04)*pulse(p,0,.22,.92);
      else if(!e.boss&&!reeling){
        // Smaller fighters also gather low, then reach up into the cut.
        // Deep squash while loading, a long stretch into the contact.
        const big=(e.role||e.kind)==='heavy'?1.25:1;
        loom=soft*big*(e.action==='windup'?.055*ease((p-.6)/.4)-.075*pulse(p,.02,.42,.86):
          e.action==='attack'?.055*(1-ease(p/.2))-.05*pulse(p,.14,.27,.62):0);
      }
      if(e.boss&&!reeling){
        const big=e.move==='slam'||e.move==='volley'||e.move==='rush'?1:.6;
        loom=soft*big*(e.action==='windup'?.05*ease((p-.3)/.7)-.03*pulse(p,0,.26,.62):.05*charge);
      }
      if(press||loom||sag){
        stretch=1-press+loom-sag;
        c.transform(1+press*.55-loom*.35+sag*.4,0,-direction*press*.5-sag*.45,1-press+loom-sag,0,0);
      }
    }
    let offsetX=0,offsetY=0,ledge=0,spill=0;
    rearRoom=frontRoom=999;
    if(dying) {
      c.globalAlpha*=ruin?1-ruin.late:flight?flight.fade:1-ease((p-.71)/.29);
      if(flyer&&(flight?.descending||flight?.thrown)){
        const down=flight.receiver||flight.landed!=null;
        spill=down?0:1;
        offsetX=flight.thrown?0:direction*(16+23*flight.force)*ease(flight.u);
        offsetY=down?-flight.bounce*8:0;
        if(down){
          scuff(c,direction,flight.since,.58);
          c.beginPath();c.rect(-184,-228,368,231);c.clip();
        }
        c.translate(offsetX,offsetY);
      }else if(flyer) {
        const deck=e.surface,ground=deck?deck.y-e.y:136;
        // A lantern can drift beyond its patrol deck. Keep falling when
        // the complete rim misses it. An artificial flight corridor above
        // the tram or skiffs has no fixed physical edge of its own.
        if(deck?.h&&!deck.thin){
          const end=e.x+viewFace*direction*78;
          spill=ease((max(deck.x-end,end-deck.x-deck.w)-26)/20);
        }
        const t=min(1,p/.68)+spill*max(0,p/.68-1);
        offsetX=direction*ease(p/.75)*78;
        c.translate(offsetX,ground);
        if(p>.65&&spill<1)scuff(c,direction,(p-.68)*(e.duration||.79),.71*(1-spill));
        if(!spill){c.beginPath();c.rect(-120,-550,240,552);c.clip()}
        offsetY=ground*t*t-sin(PI*t)*46-pulse(p,.68,.76,.85)*11*(1-spill);
        c.translate(0,offsetY-ground);
      } else {
        const deck=e.surface;
        c.beginPath();
        if(poseFall?.arc&&!e.fling)window.RainFall.outline(c,poseFall,viewFace*scale);
        else c.rect(-270,-288,540,e.fling?600:290);
        if(deck&&!e.boss&&!deck.ride&&abs(poseFall?.floor??e.y-deck.y)<3){
          const rim=(direction*viewFace>0?deck.x+deck.w-e.x:e.x-deck.x)/scale;
          rearRoom=max(6,deck.w/scale-rim-12);frontRoom=max(0,rim-14);
          if(rim>=0&&rim<235){
            if(rim<82)ledge=ease((82-rim)/54);
            c.rect(direction>0?rim:-270,0,270-rim,65);
          }
        }
        c.clip();
        // A stronger or finishing cut throws the body further along the
        // deck; near a rim the original short slide keeps the ledge drape.
        const slide=mix(15*(.55+1.5*clamp(((e.hitPower||180)-136)/159))+(e.hitCombo===3?10:0)
          +((e.seed||0)%1)*7,15,ledge);
        if(frontRoom<999)frontRoom=max(0,frontRoom-slide);
        const skid=direction*ease(p/.54)*slide*(ruin?.flown?.4:1);
        if(!e.boss||!window.RainBoss?.[e.kind]?.posture)c.translate(skid,0);
        if(poseFall){
          poseFall.impactSide=direction;
          poseFall.figureScale=scale*viewFace;
          poseFall.skid=skid;
        }
        if(ruin?.style==='rocket'&&!ruin.flown){
          // The leaking pack skids its owner across the last footstep.
          // Keep the jet, elbow and boots moving in the same direction.
          const u=clamp(ruin.T/ruin.contact);
          c.translate(direction*min(frontRoom,16)*ease(u),-19*4*u*(1-u));
        }
      }
    }
    if(flyer){
      const pose=transition(e,at,target);
      pose.angle=pose.lean=0;
      pose.viewFace=viewFace;
      const roll=flight?direction*((e.kind==='leech'?(direction>0?3.072:.138):2.974)*flight.roll
        +(e.kind==='leech'&&direction<0?.58*flight.hang:0)
        +.19*flight.shock-.229*flight.bounce+.086*flight.trail):dying?
        (direction>0?2.253:2.253-turn)*ease(p/.693)+direction*(.151*pulse(p,.678,.754,.864)*(1-spill)+.89*spill*ease((p-.647)/.353)):0;
      const wild=!e.boss&&guilds[e.kind],stoop=wild&&!dying&&(e.tech==='dive'||e.tech==='latch');
      c.save();
      if(stoop&&(e.action==='windup'||e.action==='attack')){
        // Rears back on its tail, folds, and falls nose first down its arc.
        const up=e.action==='windup'?ease(p/.5):1-ease(p/.1),w=e.action==='attack'?ease(p/.12)*(1-ease((p-.74)/.26)):0;
        const nose=atan2(e.vy||0,max(90,abs(e.vx||0)))*w;
        c.translate(-15*up,-38-9*up);
        if(w)for(let i=0;i<5;i++){const y=(i-2)*13,l=46+38*abs(sin(time*31+i*2.3));c.save();c.rotate(nose);c.globalAlpha*=.55*w;line(c,-26,y*.6,-26-l,y,glow[e.kind]||(e.kind==='leech'?'#ff4e93':'#ffa24a'),3-abs(i-2)*.7);c.restore()}
        c.rotate(-.62*up+nose);c.scale(1+.13*w,1-.11*w);c.translate(0,38);
      }
      drone(c,e,at+(e.seed||0),charge,kick,recoil,roll,
        offsetX*viewFace,offsetY,viewFace,turning,flight);
      c.restore();
      if(wild&&dying){
        // Rotor gone: smoke on the way down, a burst of vanes on the deck.
        const T=p*(e.duration||.79),hitAt=flight?.touch??.68*(e.duration||.79),flesh=e.kind==='leech';
        const parts=e.kind==='peacock'?['#1fa39a','#ffc36a','#23406a']:flesh?['#7a3f78','#ff6aa8','#3a2348']:['#ff6a2c','#3b4650','#c23a24'];
        for(let i=0;i<3;i++){const u=clamp((T-i*.084)/.45);if(u>0&&u<1)puff(c,-direction*u*30,-44-u*52,8+17*u,.38*(1-u),flesh?'#5a2a55':'#2f323c')}
        c.save();c.translate(0,-38);
        for(let k=0;k<2;k++)sparksFrom(c,0,-2,T-k*.13,direction*(k%2?-1:1),4,flesh?'#ff8fc0':'#ffd27a',k*19+3,500);
        c.restore();
        if(T>hitAt&&!spill){gleam(c,0,-14,49*(1-ease((T-hitAt)/.2)),flesh?'#ff4e93':'#ff8a2c');throwParts(c,e,T-hitAt,direction,4,16,parts,4,.7)}
      }
    }
    else if(e.kind==='basilisk'){
      const pose=transition(e,time,target);
      pose.angle=pose.lean=0;pose.viewFace=viewFace;
      drawSerpent(c,e,time,charge,kick,recoil,turning,viewFace,turnAt);
    }
    else{
      if(!e.boss&&!dying&&e.air&&(e.air.kind==='flip'||e.air.kind==='cross')){
        // Over the shoulder: one tucked revolution about the belt.
        const u=clamp(e.air.u||0);
        c.translate(0,-70);c.rotate(turn*ease(u)*.999*(e.air.kind==='flip'&&(e.air.vx||0)*e.face<0?-1:1));c.translate(0,70);
      }
      // Let the last tremor travel through the pennant or collar. Once
      // it settles, the rig stops while the loose motes continue moving.
      if(ruin?.broke>0){
        const pen=sheetFor();pen.globalAlpha=1;
        drawFighter(pen,e,rig,at,charge,kick,recoil,direction,age,air,turning,viewFace,turnAt,target,ledge);pen.restore();
        shatter(c,e,ruin.style,ruin.broke,direction,time);
      }else drawFighter(c,e,rig,at,charge,kick,recoil,direction,age,air,turning,viewFace,turnAt,target,ledge);
      if(!e.boss&&e.tech==='burst'&&e.action==='attack')for(const at of [.42,.66]){const k=pulse(p,at-.01,at+.03,at+.17);if(k)gleam(c,72,-88,36*k,glow[e.kind]||'#fff')}
    }
    c.restore();
    if(ruin){
      const dir=(e.hitDir||-target)*1;
      c.save();
      if(ruin.motion)window.RainFall.align(c,e,ruin.motion);
      c.globalAlpha*=1-ruin.late;
      dropHat(c,e,ruin,dir);lastWords(c,e,ruin,time,dir,scale);
      c.restore();
    }
    if(!dying&&(e.action==='windup'||e.action==='idle'||e.action==='run'))sight(c,e,time,viewFace,turning,scale,air,stretch);
  }
  // Telegraph at world scale. Marks on the deck stay crisp and do not cast
  // shadows. The solid tip only closes after a ranged weapon has locked.
  // A captain's deep-sea regulator and the lapis-glass gauge on his
  // breathing helmet stay tied to the ribs and neck, even in recoil.
  const ironMantle=patch(79,88,-67,-45,(c,p,g)=>{
    const ink='#080d1f';
    const copper=g(-51,-2,['#592a2b','#faac6c','#875332','#331725','#fcce81']);
    const iron=g(-59,0,['#011426','#41536a','#142441','#205061','#0e1124']);
    p('M-4 -31L-37 -22L-56 -26L-52 -14L-62 -4L-44 3L-40 18L-19 36L-14 27L-3 30L5 4Z',iron,ink,2);
    p('M-12 -28L-31 -23L-54 -24L-44 -4L-34 -10L-10 -14Z M-49 -1L-41 8L-28 33L-22 28L-38 -2Z',copper,ink,1.5);
    p('M-48 -17L-33 -14L-23 -19L-14 -18L-33 -12L-44 -9Z','#62e7df');
    for(let j=0;j<3;j++){
      const x=-49+j*11,y=-24-j*4;
      c.save();c.translate(x,y);c.rotate(-.32);
      p('M-4 -6H4V20H-4Z',copper,ink,1.4);
      p('M-6 -6V-9H6V-6L2 -4H-3Z','#061426',copper,1.1);
      line(c,-3,1,4,1,'#ace1be',1);c.restore();
    }
    for(let j=0;j<5;j++)line(c,-23+j*3,-9,-15+j*3,7,'#925637',1);
  });
  const divingCap=patch(60,47,-32,-34,(c,p,g)=>{
    const iron=g(-28,19,['#100f23','#132f45','#63a6a8','#1c3f51','#070d23']);
    const brass=g(-31,22,['#b46936','#63232a','#e59b57','#ffeec5','#5e1b16']);
    p('M-18 -4L-30 -12L-23 -21L-16 -21L-10 -29L7 -30L18 -22L20 -13L13 -10L-4 -8Z',iron,'#0b0e20',1.8);
    p('M-25 -13L-16 -20L4 -23L17 -20L24 -14L8 -14L-18 -8Z',brass,'#11101a',1.5);
    p('M-23 -11L-11 -16L11 -20L20 -15L-12 -11L-16 0L-23 -1Z','#132638');
    p('M-9 -19L-7 -27Q5 -34 16 -21L12 -19L6 -24Z',brass,'#091428',1.1);
    p('M-2 -13L14 -15L19 -10L16 -6L-1 -5Z','#0c1224',brass,1.4);
    p('M2 -11L16 -12L11 -8Z','#6cfff3');
    p('M-19 -3L-8 -12L0 -5L-3 3L-13 5Z',iron,brass,1.6);
    line(c,-11,-8,-8,2,'#ffb263',1.2);
  });
  const imperialVeil=patch(83,68,-46,-43,(c,p,g)=>{
    const wine=g(-40,23,['#150f28','#913634','#de6834','#742544','#1e122c']);
    const gilt=g(-31,22,['#6e221b','#f59d43','#ffed99','#a24921','#ffd395']);
    p('M-19 1L-22 -24L-5 -31L8 -29L22 -21L13 -4L7 2L2 17L-8 11L-11 19Z',wine,'#100c24',2);
    p('M-18 -20L-11 -30L-4 -32L12 -30L17 -26L6 -27L4 -19L-3 -17Z',gilt,'#281322',1);
    p('M-23 -24L-9 -21L4 -24L22 -20L8 -13L6 -6L-9 -4L-18 -10Z','#110e23',gilt,1.3);
    p('M-13 -17L4 -14L17 -17L5 -10L-6 -11Z','#a6282c');
    line(c,-7,-16,10,-14,'#fff4ae',1.9);
    p('M18 -10L9 -6L6 2L-4 -3L-11 0L-19 -8L2 -6L4 -10Z',gilt);
    p('M-8 1L1 5L8 0L3 9L-1 15L-3 9Z','#1c1026',gilt,1);
    for(let i=0;i<4;i++)line(c,-14+i*4,-6,-12+i*4,-3,gilt,.9);
  });
  const bladeRibbon=patch(93,32,-87,-18,(c,p,g)=>{
    const silk=g(-82,2,['#66122d','#c82b34','#741433','#ff4632','#5c1131']);
    p('M-85 -6Q-47 -23 -26 -7L-6 -9L0 0L-18 5Q-43 -12 -67 -1L-80 7L-65 -5Z',silk,'#120924',1.3);
    p('M-76 -6Q-44 -16 -31 -5L-7 -5M-43 -1L-21 2',null,'#ffb745',1.3);
    line(c,-54,-7,-42,-5,'#f8ebcc',1.2);
  });
  const siegeTube=patch(75,47,-23,-24,(c,p,g)=>{
    const dark='#0c1220';
    const brass=g(-20,47,['#3d2a32','#dcaf6f','#422f2b','#f0c991','#604437','#d59c5a']);
    const metal=c.createLinearGradient(0,-13,0,13);
    ['#290b22','#be5652','#ffe9c6','#6d1f35','#241322'].forEach((v,i)=>metal.addColorStop(i/4,v));
    p('M-18 -6L-8 -17L10 -15L15 -9L42 -10L42 10L17 9L8 16L-10 15L-18 7Z',metal,dark,2);
    p('M-17 -3L-3 -15L7 -13L6 -8L0 -7L-2 -1L-11 4L-17 2Z M-5 6L8 -2L9 12L0 15Z',brass,dark,1.1);
    for(const x of [14,24,32]){
      p('M'+x+' -11l4 -1v23l-4 -1Z',brass,dark,1.2);
      line(c,x,-6,x+3,-6,'#fff1cb',1.4);
    }
    p('M37 -13L45 -16L49 -10L49 9L45 14L37 12Z',brass,dark,1.7);
    p('M45 -11Q51 -4 46 11Q40 5 45 -11Z','#471021',dark,1.2);
    p('M-7 -16L0 -21L6 -21L6 -15Z M-17 8L-9 9L-5 20L-15 19Z',brass,dark,1.4);
    line(c,45,-7,46,7,'#f75c2d',1.65);
  });
  const palaceArm=patch(63,58,-34,-27,(c,p,g)=>{
    const ivory=g(-30,21,['#773a3c','#c2a265','#f4e2bd','#ac8056','#fff3d4','#966441']);
    for(let j=2;j>=0;j--){
      c.save();c.translate(-j*3,j*7);c.rotate(-.15*j);
      p('M-19 0Q-17 -23 0 -20Q17 -18 19 -2L10 8L-11 10Z',ivory,'#1b1121',1.9);
      p('M-19 -3L-6 2L9 0L17 -6L9 4L-6 7L-19 1Z','#510e2a','#cf9248',1);
      c.restore();
    }
    p('M-9 -15Q0 -20 7 -13Q-4 -16 -3 -9Q-2 -3 8 -6Q1 -1 -5 -3Q-13 -8 -9 -15Z','#61102c','#a66c31',1.1);
    p('M3 -10L9 -14L11 -8Z','#5e1836');
    for(const x of [-13,10])line(c,x,-11,x,-9,'#fff0bd',2);
  });
  const sunMane=patch(79,79,-44,-40,(c,p,g)=>{
    const ink='#150c1f';
    const gilt=g(-32,24,['#602520','#f7a542','#562126','#ffdfa3','#ac431b','#ffe2a8']);
    for(let j=0;j<10;j++){
      c.save();c.rotate(j*turn/10+.1);
      p('M-10 -14Q-12 -24 -4 -31L1 -36L2 -25L11 -13L-2 -9Z',gilt,ink,2);
      p('M-6 -21L-1 -28L0 -18Z','#fff2ca');c.restore();
    }
    p('M-23 -12L-20 -22L-10 -17L-1 -23L10 -18L21 -23L21 -10L13 -8L18 -1L14 9L9 5L5 14L9 19L-4 25L-14 15L-15 4L-22 9L-20 -6Z',gilt,ink,2);
    p('M-20 -13L-4 -10L-1 -3L3 -11L17 -13L7 -4L4 3L9 7L8 14L1 11L-5 15L-12 10L-8 3L-5 -4L-13 2Z','#491431',ink,1.4);
    p('M-14 -10L-7 -8L-5 -4Z M6 -7L13 -11L9 -4Z','#ffdf8f');
    p('M-5 7L-1 -12L3 5L-2 10Z',gilt);
  });
  const shroud=patch(93,97,-78,-9,(c,p,g)=>{
    const wine=g(-68,8,['#260e29','#811521','#ed4934','#63082e','#a41633','#361125']);
    p('M-26 -6L4 -5L7 31L-2 43L-5 79L-12 69L-21 85L-24 73L-51 82L-43 65L-72 70L-49 43L-59 40L-35 24Z',wine,'#160d22',1.8);
    p('M-26 -5L-36 23L-56 40L-45 40L-64 64L-33 49L-45 73L-21 66L-19 75L-11 62L-5 68L-5 52',null,'#c59751',1.8);
    p('M-25 0L-34 35L-48 54L-30 39L-39 66Q-20 42 -20 15L-16 55Q-1 27 -8 2Z','#470c24');
    for(let j=0;j<6;j++)line(c,-49+7*j,55-4*j,-44+7*j,52-4*j,'#faaf63',1);
  });
  shroud.hem=[83,-72,70,-51,82,-21,85,-5,79];
  const eclipseBlade=patch(54,122,-31,-98,(c,p,g)=>{
    const edge=g(-23,8,['#5e293c','#ffebac','#f7a235','#7c3a22','#f3f1c5']);
    p('M-4 21L-4 -15L-13 -47L-12 -62L-23 -94Q3 -75 6 -38L2 19Z',edge,'#0d0920',1.8);
    p('M-10 -45L-8 -68L-18 -87Q3 -65 2 -16L-4 -16Z','#2f112d');
    p('M-10 -62L-6 -50L-1 -31L-2 -17L-5 -32Z','#ff5523');
    p('M-17 -19L-9 -17L1 -22L9 -16L17 -21L10 -9L-3 -7L-14 -12Z',edge,'#170d1e',1.4);
    p('M-6 -16L0 -20L5 -15L1 -10Z','#7e1328');
    for(let y=-5;y<18;y+=4)line(c,-4,y,3,y+3,'#612332',2.4);
  });
  const royalPlume=patch(88,45,-85,-22,(c,p,g)=>{
    const silk=g(-83,0,['#671731','#e72645','#ff807f','#b40d28','#ffbf81']);
    p('M-82 -14Q-57 -25 -24 -14L-34 -11L-19 -12L-2 -2L-16 6L-22 5L-18 9L-43 10L-52 4L-48 10Q-64 8 -82 -14Z',silk,'#190f27',1.8);
    p('M-77 -14L-44 -8L-55 -3L-33 -6L-28 -11L-17 -7L-7 -2L-53 -2Z','#fff1cf');
    p('M-64 -14L-40 -12L-45 -9Z M-38 -3L-30 1L-19 -1Z','#8a1532');
    p('M-81 -15Q-68 -10 -54 -8 M-47 -7L-4 -2L2 0 M-53 -8L-42 0M-43 -5L-34 2 M-42 7L-19 4',null,'#ffcf85',1.6);
    line(c,-12,-6,-7,2,'#751338',4);line(c,-12,-6,-7,2,'#fedb96',1.6);
  });
  const tideIron=patch(78,94,-39,-46,(c,p,g)=>{
    const metal=g(-36,36,['#aafff9','#253450','#101426','#81c1ca','#2e5771','#080922','#d4d2b4']);
    p('M-7 -37L0 -43L9 -37L10 -26L4 -20L5 21Q22 18 23 6L18 8L32 -9L36 12L31 9Q29 25 0 41Q-28 25 -31 9L-36 12L-33 -9L-18 8L-23 6Q-17 19 -5 21L-4 -20L-10 -26Z',metal,'#0a1320',2.6);
    p('M-4 -34L0 -37L5 -34V-28L0 -25L-4 -28ZM-19 -20H19L21 -12H-21Z','#112133','#da9652',2);
    p('M-1 -12L1 20 M-30 0Q-23 23 -1 27Q21 25 31 1',null,'#8efcff',1.8);
    p('M-9 25L0 18L10 25L0 36Z','#102428','#ebb979',1.5);
  });
  const diadem=patch(80,68,-40,-34,(c,p,g)=>{
    const enamel=g(-34,34,['#592438','#ee923f','#ffe6a2','#95183d','#efbb54','#803022']);
    p('M-26 19L-37 -17L-19 -5L-16 -24L-7 -8L0 -31L10 -8L16 -24L19 -5L37 -17L26 19L0 29Z',enamel,'#210f26',2.6);
    p('M-28 -6L-18 5L-11 0L0 9L12 0L19 5L28 -6L22 14L0 21L-22 14Z','#4b1231','#ffc971',1.7);
    p('M-10 5L0 -15L11 5L0 21Z','#790d25','#ffedac',1.8);
    p('M-5 4L0 -7L6 4L0 13Z','#ffd77e');
    p('M-18 15L-19 10L-10 13 M19 15L20 10L10 13',null,'#ffefbb',1.5);
  });
  // Court uniforms are assembled on the same shoulder and collar pivots
  // as the Rain District guilds. Their engraving borrows the painted atlas.
  const nightPinion=patch(93,40,-89,-22,(c,p,g)=>{
    const silk=g(-84,-3,['#051529','#180920','#315268','#fbccb1','#642344']);
    p('M-85 5Q-69 -6 -48 -13L-53 -8L-36 -15Q-17 -20 -2 -3L-17 4L-27 3L-22 8L-50 5L-41 9L-67 7Z',silk,'#1e112d',1.8);
    p('M-82 5L-54 1L-39 -9L-43 -4L-15 -8L-27 -4L0 -1L-34 1L-46 -2Z','#ffe9da');
    p('M-51 1L-46 -2L-8 -4L-12 0Z','#dc2556');
    p('M-37 3L-25 5 M-23 2L-12 2 M-69 1L-56 -5',null,'#cdb690',1);
  });
  const craneHelm=patch(84,57,-42,-43,(c,p,g)=>{
    const bone=g(-32,28,['#41102b','#805362','#fff6dd','#baa58d','#ffeec4']);
    p('M-16 -6L-37 -22L-27 -21L-37 -30L-13 -26L-21 -38Q3 -37 16 -18L21 -8L36 0L17 -1L7 7L0 0L-18 -1Z',bone,'#0c1026',1.9);
    p('M-29 -28L-7 -24L-13 -35Q-1 -35 10 -24L-4 -25L-1 -21Z M17 -7L32 -1L17 -4Z','#ad1031');
    p('M-25 -19L4 -19L17 -12L13 -4L0 0L-8 -8Z','#0f132a','#b27c5e',1.6);
    p('M-14 -16L8 -14L14 -12L2 -8L-7 -10Z','#aa112b');
    p('M-8 -13L11 -12L4 -10Z','#ffe6be');
    p('M-11 -18L1 -22L15 -16L7 -16Z','#f2c07d');
    line(c,-10,-4,-15,8,'#481429',3);
    line(c,-10,-4,-15,8,'#ffc375',1.6);
  });
  const royalWing=patch(60,54,-37,-23,(c,p,g)=>{
    const bone=g(-31,13,['#430e29','#d6998f','#ffefce','#e2a48d','#a21439']);
    p('M-35 -16L-17 -9L-24 -18L7 -11L15 -3L10 12L-1 26L-8 15H-16L-13 11L-24 6L-16 3Z',bone,'#180c23',1.9);
    p('M-29 -10L-8 -4L4 -7L10 -2L-2 10L-16 5L-9 3Z M-19 -14L-10 -11L-6 -9Z','#a9092e');
    p('M-12 -6L1 -4L8 -1L-1 6Z','#251628','#efbd71',1.4);
    p('M-6 9L-1 13L8 8L0 20Z','#8d1538');
  });
  const coronation=patch(68,80,-35,-36,(c,p,g)=>{
    const lacquer=g(-22,23,['#170f22','#731235','#d02f48','#430d28','#2f1323']);
    const gilt=g(-27,21,['#5f2724','#ffca77','#85441b','#fff0b0','#a26530']);
    p('M-25 -22L-10 -28L0 -23L14 -29L26 -22L23 3L15 13L20 29L5 38L-8 28L-20 34L-25 17L-21 -1Z',lacquer,'#150d22',2);
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1);
      p('M-26 -25L-13 -30L-19 -20L0 -6V1L-16 -9L-18 4L-23 2Z M-21 8L-6 15L-4 22L-20 16Z',gilt,'#29111f',1);
      p('M-15 24L-10 19L-2 25L-5 34Z M-25 -23L-20 -28L-18 -26L-19 -22Z',gilt,'#130d27',1);
      c.restore();
    }
    p('M-14 -4L-3 -21L13 -9L10 7L-2 19L-14 8Z','#121529',gilt,2.3);
    p('M-11 1L-7 -6L-4 -5L-1 -15L3 -6L9 -9L5 2L-1 11Z',gilt);
    p('M-4 -2L-1 -7L3 -1L-1 6Z','#ff6638');
  });
  const palaceCoat=patch(66,78,-34,-37,(c,p,g)=>{
    const ivory=g(-28,26,['#4c2631','#efe1b5','#bd8852','#fff5d8','#67373a']);
    p('M-26 -23L-18 -32L11 -27L24 -31L27 -3L20 10L22 32L-8 37L-26 23L-18 6Z',ivory,'#190f24',2.2);
    p('M-23 -26L-15 -31L8 -25L5 5L-4 15L-11 1L0 -15Z M13 -26L21 -27L13 7L5 14L6 -4Z','#5b142a','#36121c',1.4);
    for(let j=0;j<5;j++){
      const y=-17+5*j;
      line(c,0,y,18-j,y-1,'#100f22',3.2);line(c,1,y,16-j,y-1,'#ffcc7f',1.35);
    }
    p('M-9 7L20 5L22 12L-11 18Z M-20 14L-5 19L-4 31L-18 23Z','#471b32','#d4994e',1.5);
    p('M3 10L8 8L13 11L8 16Z','#85cfd0');
  });
  function courtWing(c,e,t,charge,fold,gait,follow){
    const shift=e.shiftTo!=null?sin(e.progress*PI):0;
    const fan=ease(clamp(.08+.83*charge+.63*follow+shift));
    const rise=e.action==='attack'&&e.move==='rush'?sin(e.progress*PI):0;
    const size=(1-fold*.86);
    c.save();c.translate(-12,-40);
    c.rotate(-.68+.83*fan+.30*rise+.13*gait+.10*sin(t*3.4));
    const spread=.11+.125*fan;
    c.scale(size,size);
    for(let j=-3;j<=3;j++){
      c.save();c.rotate(j*spread+.05*sin(t*6-j*.8));
      const k=1-.069*abs(j)+.21*fan;
      c.scale(k,.91*k);
      wear(c,j%2?nightPinion:royalPlume,0,0,0);c.restore();
    }
    c.restore();
  }
  const riteInk={watch:'#ffd26a',anchor:'#75e3e6',powder:'#fdb564',
    pearl:'#55f8e0',plume:'#ff8caa',diadem:'#ffd963'};
  // The break point is rendered at the simulation position, independently
  // of the master's turning, recoil, air lift and arena camera follow.
  function ritual(c,e,time){
    const r=e.rite,age=time-r.at,z=r.type,ink=riteInk[z];
    const x=r.x-e.x,y=r.y-e.y;
    const broke=r.hit!=null,fade=clamp((time-(r.hit??(r.at+r.limit)))/.38);
    const bright=r.prompt.ready;
    const u=clamp(age/r.limit);
    c.save();c.translate(x,y);c.scale(r.dir,1);c.globalAlpha*=1-fade;
    c.lineCap='round';
    if(broke){
      for(let i=0;i<(reducedMotion?4:10);i++){
        const a=2.399*i,dx=cos(a)*(reducedMotion?27:66),dy=sin(a)*(reducedMotion?27:66);
        const d=1-(1-fade)**3;
        line(c,dx*d,dy*d,dx*(d+.22),dy*(d+.22),i%2?ink:'#fefce3',3*(1-fade));
      }
      gleam(c,0,0,(reducedMotion?30:82)*(1-fade),ink);
      c.restore();return;
    }
    const gx=(e.x-r.x)*r.dir,gy=e.y-r.y-e.stats.height*.6;
    if(z==='anchor'){
      const pieces=min(60,max(1,Math.ceil(hypot(gx,gy)/14)));
      for(let i=0;i<pieces;i++){
        const f=i/pieces;
        const xx=gx*f,yy=gy*f*f+3*sin(7*f+time*7);
        const x2=gx*(i+1)/pieces,y2=gy*((i+1)/pieces)**2+3*sin(7*(i+1)/pieces+time*7);
        const dx=x2-xx,dy=y2-yy,len=max(1,hypot(dx,dy));
        const half=i%2?.88:1.38;
        c.save();c.transform(dx/9,dy/9,-half*dy/len,half*dx/len,(x2+xx)/2,(y2+yy)/2);
        c.drawImage(mooringLink.image,-7,-5,14,11);c.restore();
      }
      for(let i=0;i<7;i++){
        const z=(i*.17+time*2)%1;
        line(c,21+64*z,19-43*z*(1-z),23+72*z,19-59*z*(1-z),ink,2*(1-z));
      }
    }else{
      c.save();c.globalAlpha*=.58;
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(gx*.4,62, gx*.77,gy+61,gx,gy);
      c.strokeStyle='#17172a';c.lineWidth=3;c.stroke();
      c.strokeStyle=ink;c.lineWidth=1;c.stroke();c.restore();
    }
    gleam(c,0,0,bright?64:40,ink);
    if(z==='watch'){
      spin(c,coil,0,0,26,age*4);
      for(let i=0;i<12;i++){
        const a=i*turn/12;line(c,cos(a)*21,sin(a)*21,cos(a)*24,sin(a)*24,'#ffeda6',2);
      }
      const a=-PI*.5+age/r.impact*turn;
      line(c,0,0,cos(a)*21,sin(a)*21,'#2a112d',6);
      line(c,0,0,cos(a)*21,sin(a)*21,'#fff9e7',2.4);
    }else if(z==='anchor'){
      c.save();c.scale(.7,.7);wear(c,tideIron,0,0,1.42+.10*sin(age*9));c.restore();
      wear(c,mooringLink,24,-2,-.13);
    }else if(z==='powder'){
      wear(c,ballast,0,8,.06*sin(age*9));
      const a=1-u;
      line(c,0,-24,23*a,-24-25*a,'#1a1019',5);
      line(c,0,-24,23*a,-24-25*a,'#eb932f',2);
      gleam(c,23*a,-24-25*a,reducedMotion?14:19+5*sin(time*15),'#ffe16c');
      for(let j=0;j<6;j++){
        const f=(age*4+j*.168)%1;
        line(c,23*a+f*j*3,-24-25*a-f*15,23*a+f*j*4,-24-25*a-f*20,'#fff6c0',2*(1-f));
      }
    }else if(z==='plume'){
      const angle=.77+(reducedMotion?.09:.33)*sin(age*6.3);
      wear(c,royalPlume,36*cos(angle),36*sin(angle),angle);
    }else if(z==='pearl'){
      spin(c,iris,0,0,23,-age*3);
      gleam(c,0,0,23,'#56fbdf');
      line(c,0,-11,0,9,'#081736',5);line(c,-2,-8,-2,-4,'#ffebd3',2);
    }else{
      wear(c,diadem,0,0,.14*sin(time*6));
      for(let j=0;j<2;j++){
        line(c,-60+j*12,-8,-52+j*12,0,'#fff4c1',3);
        line(c,-60+j*12,8,-52+j*12,0,'#fff4c1',3);
      }
    }
    if(z!=='anchor'){
      // The disappearing brass rim is a countdown, not a hit radius.
      c.beginPath();c.arc(0,0,35,-PI*.5,-PI*.5+(1-u)*turn);
      c.strokeStyle='#181125';c.lineWidth=5;c.stroke();
      c.strokeStyle=bright?'#fff5c7':ink;c.lineWidth=2.5;c.stroke();
    }
    c.restore();
  }
  const trapColours={mortar:'#ffab47',feather:'#ff5383',gusher:'#58f9e4',edict:'#ffdf79'};
  function trapTell(c,e,t){
    const f=e.trap;
    const age=t-f.at, u=clamp(age/f.duration), post=clamp((age-f.duration)/.4);
    const rise=f.spent?1-(1-clamp(post*5))**3:0;
    const hue=f.returned?'#baffef':trapColours[f.style], dark='#1b101e',flash='#fff3cc';
    for(const x of f.centres){
      c.save();c.translate(x-e.x,f.y-e.y-3);
      c.globalAlpha*=1-ease(post);
      const r=f.width;
      // Height posts mark jump clearance. The painted lips are also the
      // exact boundaries used by the simulation, including at arena edges.
      c.save();c.globalAlpha*=.14+.09*u;
      const aura=c.createLinearGradient(0,-f.top,0,2);
      aura.addColorStop(0,hue+'00');aura.addColorStop(.66,hue+'88');aura.addColorStop(1,hue);
      c.fillStyle=aura;c.fillRect(-r,-f.top,r*2,f.top);
      c.restore();
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        line(c,0,0,r,0,dark,8);line(c,0,0,r,0,hue,2);
        line(c,r,0,r,-18,dark,8);line(c,r,0,r,-18,hue,4);
        line(c,r,-f.top,r-11,-f.top,dark,5);
        line(c,r,-f.top,r-11,-f.top,flash,2);
        for(let y=19;y<f.top;y+=16){
          const end=min(f.top,y+9);
          line(c,r,-y,r,-end,dark,5.5);
          line(c,r,-y,r,-end,hue,2.7);
        }
        if(!f.spent){
          const tip=-17-7*sin((age*2.4)*PI);
          for(let j=0;j<6;j++){
            const z=(age*1.8+j*.31)%1;
            const px=r-10-j*2+sin(6*z+j)*4,py=-5-z*min(93,f.top);
            line(c,px,py,px+1,py-9,hue,2.1*(1-z));
            gleam(c,px,py,(1-z)*8,hue);
          }
          // Escape points face away from the hit area. Anchor them just
          // outside the collision interval so feet and coat cannot hide both.
          for(const w of [6,2.5]){
            const color=w===6?dark:flash;
            line(c,r+6,tip-7,r+16,tip,color,w);
            line(c,r+6,tip+7,r+16,tip,color,w);
          }
          gleam(c,r,-3,19+u*11,hue);
        }
        c.restore();
      }
      // Nested pointers meet at the impact time, even with camera shake.
      const left=(1-u)*r;
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        line(c,r,-3,left,-3,hue,4);line(c,r,-3,left,-3,flash,1.25);
        line(c,left+6,-17,left,-12,flash,2);line(c,left,-12,left+6,-7,flash,2);
        c.restore();
      }
      if(f.style==='mortar'){
        const py=-16-341*(1-u*u*u);
        c.save();c.translate(0,py);
        if(!f.spent){
          gleam(c,0,-12,65,hue);
          for(let j=-2;j<=2;j++){
            const y=-92+abs(j)*22-8*sin(j+t*22);
            line(c,j*5,0,j*9,y,hue,4);
            line(c,j*5,0,j*9,y*.8,flash,2);
          }
          wear(c,gearBall,0,0,t*3.1);gleam(c,0,0,19+u*7,hue);
        }else for(let i=-4;i<=4;i++){
          const a=i*.31;
          line(c,0,8,sin(a)*r*rise,8-cos(a)*53*rise,hue,6);
          line(c,0,6,sin(a)*r*rise,6-cos(a)*53*rise,flash,2.2);
        }
        c.restore();
      }else if(f.style==='feather'){
        c.save();c.translate(0,-55-49*(1-rise));c.scale(e.face,1);
        c.globalAlpha*=.52+.47*u;
        for(const d of [-1,1]){
          c.save();c.scale(d,1);
          wear(c,duellingEdge,4,6,.29+u*.44-rise*2.9);
          if(rise)line(c,-59,43,49,-49,hue,4.2);
          c.restore();
        }
        c.restore();
      }else if(f.style==='gusher'){
        for(let i=-4;i<=4;i++){
          const phase=sin(i*4+t*9);
          const y=-(44+17*phase)*u-(123+8*phase)*rise;
          const xx=i*11;
          line(c,xx,0,xx+5*phase,y,hue,2+rise*6);
          line(c,xx,0,xx+5*phase,y,flash,1.1+rise);
          gleam(c,xx+5*phase,y-6,3+5*u,hue);
        }
      }else{
        const y=(-f.top+11+u*52)*(1-rise)-rise*5;
        c.save();c.translate(0,y);c.rotate(-PI*.5);
        wear(c,goldenSpine,0,0,0);
        c.restore();
        if(!rise){
          line(c,0,y,0,-23,hue,.9);
          for(let i=-1;i<=1;i+=2)line(c,i*7,y+13,0,y+22,flash,2.2);
        }else{
          line(c,0,-f.top,0,0,hue,r*1.6);line(c,0,-f.top,0,0,flash,11);
        }
      }
      gleam(c,0,-3,11+u*15+rise*32,hue);c.restore();
    }
  }
  const gearBall=patch(36,36,-18,-18,(c,p,g)=>{
    p('M-14 -5L-7 -14H5L14 -6V6L6 14H-7L-14 6Z',g(-12,12,['#3b1c27','#be4e21','#f8d992','#522a28']),'#180f22',2);
    p('M-8 0L0 -10L9 0L0 9Z','#4c1129','#ffb736',1.8);
    p('M-4 0L0 -5L4 0L0 5Z','#fff4bf');
  });
  function cueOpening(c,e,t){
    const age=t-(e.crackAt??-9);
    const pose=window.RainSim?.opening?.(e);
    if(!pose&&age>.36)return;
    c.save();c.translate(0,-e.stats.height*.63);
    c.lineCap='round';
    if(pose){
      c.translate((e.setFeet?e.stats.r+14:21)*e.face,0);c.scale(e.face,1);
      // Brass blade marks: cut down, pass through, or leap into the air.
      c.rotate(pose==='crown'?PI*.5:pose==='air'?-PI*.5:0);
      const slide=6*(1-clamp(e.progress));
      for(const d of [-1,1]){
        line(c,-6-slide,7*d,2-slide,0,'#26101a',5);
        line(c,-6-slide,7*d,2-slide,0,'#ffdd80',2);
      }
      line(c,6,0,13,0,'#2e0915',6);
      line(c,6,0,13,0,'#fff5cf',2.5);
    }else{
      const u=clamp(age/.36);
      c.globalAlpha*=1-u;
      for(let k=0;k<9;k++){
        c.rotate(2.39996);
        const r=16+u*(k*7+22);
        line(c,r,0,r+7*(1-u),0,k%2?'#87fff1':'#fffae3',2.25);
      }
      gleam(c,0,0,54*(1-u),'#51ffda');
    }
    c.restore();
  }
  function pulseWire(c,e,t,contact,drain){
    const u=clamp((t-contact.at)/(drain?.52:.33));
    if(u>=1)return;
    const x=contact.x-e.x,y=contact.y-e.y,z=-.58*e.stats.height;
    const ink=drain?'#ff4d9c':'#37ffe2';
    c.save();c.globalAlpha*=1-u*u;
    let ax=0,ay=z;
    for(let i=1;i<=9;i++){
      const f=i/9;
      const bend=drain?19*sin(f*9+t*7):11*sin(f*123+t*46);
      const bx=x*f,by=mix(z,y,f)+bend*sin(f*PI);
      line(c,ax,ay,bx,by,'#27142d',4);
      line(c,ax,ay,bx,by,ink,2);
      if(i%2===0)gleam(c,bx,by,6,ink);
      ax=bx;ay=by;
    }
    const v=drain?1-u:u;
    gleam(c,x*v,mix(z,y,v),17,ink);c.restore();
  }
  function sight(c,e,t,face,turning,scale,air,stretch){
    const mark=window.RainSim?.weakPoint?.(e);
    if(mark==null)return;
    // Free aim tests a fixed band of +/-15 world units. Follow the drawn
    // profile through its turn, keeping the reticle centre in that band.
    const mid=-mark*e.stats.height, limit=e.stats.r-2;
    let x=face*e.stats.r*(e.kind==='drowned'?-.97:e.role==='heavy'?.57:e.role==='warden'?.32:.47)*(1-turning*turning),y=mid;
    const b=!e.boss&&busts[e.kind],q=b&&poses.get(e);
    if(q&&q.hip&&(e.role==='warden'||e.role==='heavy'||e.kind==='drowned')){
      const nx=bustX(b,b.neck[0],q.width);
      let px,py;
      if(e.role==='warden'){
        // The Palace guard's face is screened by the blade. Its black
        // helmet band stays visible, even when the shield rises.
        const dx=(b.eye[0]-b.neck[0])*b.s*b.big-(e.kind==='warden'?5:4);
        const dy=(b.eye[1]-b.neck[1])*b.s*b.big-(e.kind==='palace'?10:3);
        const a=q.neck+q.nod;
        px=nx+dx*cos(a)-dy*sin(a);
        py=bustY(b,b.neck[1])+dx*sin(a)+dy*cos(a);
      }else if(b.lamp){
        px=bustX(b,b.lamp[0],q.width);py=bustY(b,b.lamp[1]);
      }else{
        px=e.kind==='drowned'?-23:12;py=-28;
      }
      // Match bustTorso: upper plate, narrowing shoulders, pelvis.
      const u=cos(q.spine),v=sin(q.spine),k=turning*turning;
      const rx=(px*u-(py+16)*v-nx*k)*(1-.13*turning);
      const ry=px*v+(py+16)*u-16;
      const cx=q.hip.x+rx*cos(q.lean)-ry*sin(q.lean);
      const cy=q.hip.y+rx*sin(q.lean)+ry*cos(q.lean);
      x=face*max(-limit,min(limit,cx*scale))*(1-ease((turning-.78)/.22));
      y=max(mid-12,min(mid+13,cy*scale*stretch-air));
    }
    c.save();c.translate(x,y);
    const spin=t*.51, radius=8+sin(t*4.4);
    c.lineCap='round';
    for(let i=0;i<4;i++){
      const a=i*1.570796+spin;
      c.beginPath();c.arc(0,0,radius,a,a+.92);
      c.lineWidth=3;c.strokeStyle='#101531';c.stroke();
      c.strokeStyle='#83ffe2';c.lineWidth=1.35;c.stroke();
    }
    line(c,-1,0,1,0,'#eaffdd',2);c.restore();
  }
  function exhaust(c,e,t){
    const diving=e.kind==='drowned';
    const leak=diving&&e.ventAt==null;
    const when=diving?(e.ventAt??e.leakAt):e.exhaustAt;
    if(when==null)return;
    const age=t-when,u=age/(leak?.68:diving?.47:.64);
    if(u<0||u>=1)return;
    const d=diving?(e.ventFace||e.face):e.face;
    c.save();c.scale(d,1);c.translate(-29,diving?-89:-68);
    c.globalAlpha*=1-u*u;
    const strength=leak?.44:1,edge=diving?'#cafef1':'#ffe1b3';
    const n=reducedMotion?3:diving&&!leak?10:6;
    const tint=diving?'#2198b2':'#ad6744';
    c.lineCap='round';
    for(let k=0;k<n;k++){
      const f=(k+.5)/n,z=leak?((k*.33+age*2.4)%1):clamp(u*(1.10+.23*sin(k*3)));
      const lift=diving?.24+.97*f:.19+.42*f;
      const len=3+(reducedMotion?39:81+29*sin(k*1.73))*strength;
      const x=-len*z*cos(lift),y=-len*z*sin(lift)+(diving?67:-42)*z*z*strength;
      const tail=(leak?.34:.21)*(1-z);
      const tx=x+len*tail*cos(lift),ty=y+len*tail*sin(lift)-(diving?99:-43)*tail*z*strength;
      line(c,x,y,min(0,tx),ty,tint,3.9-2*z);
      line(c,x,y,min(0,tx),ty,edge,1.8-z);
      if(k%2===1&&!reducedMotion){
        c.beginPath();c.arc(x-4,y-4,1.1+2.5*z,0,turn);
        c.strokeStyle=diving?'#a5fdf7':'#ffba62';c.lineWidth=1;c.stroke();
      }
    }
    gleam(c,-8,-1,14*strength,diving?'#33fff5':'#ff7a2c');
    c.restore();
  }
  function tell(c,e,t){
    if(e.kind==='drowned'||e.kind==='railhunter')exhaust(c,e,t);
    if(e.hp<=0)return;
    if(e.openBack>t){
      // The exposing stroke renders behind the actor. Place it clear of
      // the jet nozzle, trailing sash, plate stack or tank silhouette.
      const tail=e.kind==='railhunter'?65:e.kind==='silk'?61:e.boss?75:e.kind==='drowned'?45:34;
      c.save();c.scale(e.face,1);c.translate(-e.stats.r-tail,-.53*e.stats.height);
      c.globalAlpha*=clamp((e.openBack-t)*4);
      for(let d of [-1,1]){
        line(c,-12,d*9,0,0,'#16142a',7);
        line(c,-12,d*9,0,0,'#fff4cf',2.3);
      }
      gleam(c,0,0,22,'#ff673c');c.restore();
    }
    if(e.arcFrom)pulseWire(c,e,t,e.arcFrom,false);
    if(e.siphon)pulseWire(c,e,t,e.siphon,true);
    if(e.rite)ritual(c,e,t);
    if(e.trap)trapTell(c,e,t);
    if(e.action==='windup'||t-e.crackAt<.36)cueOpening(c,e,t);
    const prep=e.action==='windup', u=clamp(e.progress||0);
    const firing=e.action==='attack'&&!e.launched;
    const defending=e.role==='warden'||e.role==='ronin';
    const shield=defending&&t>=(e.guardUntil||0)&&
      (prep||e.action==='run'||e.action==='idle');
    if(!prep&&!firing&&!shield)return;
    c.save();c.lineCap='round';c.lineJoin='round';
    if(prep&&e.setFeet){
      // The fighter has planted their feet after one lost windup. The
      // boot locks close from outside, so the counter-mark stays legible.
      const click=1-clamp(u*5);
      for(const d of [-1,1]){
        const x=d*(e.stats.r+7+13*click),y=-4-12*click;
        for(const w of [5,2]){
          const ink=w>2?'#1d0b21':'#ffe279';
          line(c,x-10*d,y,x,y,ink,w);
          line(c,x,y,x+6*d,y-13,ink,w);
        }
        if(u<.46)gleam(c,x,y,clamp(u*6)*(1-u/.46)*32,'#ff9d3b');
      }
    }
    if(shield){
      // A single break in the copper rim indicates the unprotected back.
      const x=e.face*(e.stats.r+3), y=-e.stats.height*.48;
      c.save();c.translate(x,y);c.scale(e.face,1);c.globalAlpha*=.77;
      c.beginPath();c.moveTo(-5,-26);c.lineTo(1,-18);
      c.quadraticCurveTo(6,0,1,18);c.lineTo(-5,26);
      c.strokeStyle='#092032';c.lineWidth=4;c.stroke();
      c.strokeStyle=e.kind==='immortal'?'#ffe19a':'#75e7f4';c.lineWidth=1.5;c.stroke();
      c.restore();
    }
    if((prep||firing)&&(e.move==='shot'||e.move==='volley')){
      const a=prep?u:1,n=e.lanes||0,origin=e.move==='shot'?29:32;
      const locked=a>=.63, speed=clamp((a-.63)/.37);
      c.translate(origin*e.face,-.58*e.stats.height);
      c.rotate(e.aim);
      const glow=e.kind==='leech'?'#ff71ad':e.kind==='peacock'?'#91f0cd':'#ffb45c';
      for(let i=-n;i<=n;i++){
        if(!i&&e.parted)continue;
        c.save();c.rotate(i*(e.spread||.17));
        // Short electric filaments expose spread without filling the scene
        // with crosshairs. Central guide stays the longest.
        const r=(i&&!e.parted?86:119)+42*a;
        c.globalAlpha*=(.34+.53*a)*(i?.85:1);
        line(c,9,0,r,0,'#190c26',3);
        line(c,9,0,r,0,glow,1.25);
        const tip=locked?r:r-30+15*a;
        for(const sign of [-1,1]){
          const half=(locked?5:9)-2*speed;
          line(c,tip-7,half*sign,tip,0,locked?'#fff7ca':glow,1.75);
        }
        if(locked)line(c,12,0,14+(tip-23)*speed,0,'#fffae5',1.6);
        c.restore();
      }
    }else if((prep||firing)&&e.move==='slash'&&e.finish){
      const high=e.finish.high,r=e.finish.reach;
      const q=prep?u*.9:.9+.1*clamp(u/.18),ink=boltTints[e.kind];
      c.scale(e.face,1);c.translate(0,-2);
      const fill=c.createLinearGradient(0,-high,0,0);
      fill.addColorStop(0,ink+'09');fill.addColorStop(1,ink+'55');
      c.fillStyle=fill;c.fillRect(0,-high,r,high);
      line(c,0,0,r,0,'#130f22',6);
      line(c,0,0,r*q,0,ink,3);
      for(let j=0;j<high;j+=15){
        line(c,r,-j,r,-min(high,j+8),'#160e22',5);
        line(c,r,-j,r,-min(high,j+8),'#fff1ab',2);
      }
      line(c,r,-high,r-16,-high,'#140b24',4);line(c,r,-high,r-16,-high,ink,2);
      const y=-high-7-8*q;
      for(const d of [-1,1]){
        line(c,r+d*7,y,r,y-8,'#151124',5);
        line(c,r+d*7,y,r,y-8,'#fff8cc',2);
      }
      gleam(c,r*q,0,13+9*q,ink);
    }else if((prep||firing)&&(e.move==='slash'||e.move==='chain')){
      // A moving bead travels to the dangerous tip exactly at release.
      c.scale(e.face,1);c.translate(0,-6);
      const prog=prep?u*.9:.9+.1*clamp(u/.18);
      const length=e.range;
      c.globalAlpha*=.46+.39*prog;
      line(c,5,0,length,0,'#1f1027',4.2);
      line(c,5,0,length,0,'#ed5e46',1.8);
      line(c,length,-4,length,4,'#ffca7a',2);
      const x=6+(length-6)*prog;
      line(c,x-5,-4,x,0,'#ffe7ae',2);
      line(c,x-5,4,x,0,'#ffe7ae',2);
    }
    c.restore();
  }
  // The guilds carry their equipment into the actual impact. Keep the
  // aqua return and all hero-owned projectile states in the shared layer.
  const boltTints={collector:'#ff4177',ferryman:'#ff792c',janissary:'#ff9f38',
    cranequeen:'#ff3974',basilisk:'#94f245',emperor:'#ffc448'};
  const waveCrest=patch(82,55,-62,-28,(c,p,g)=>{
    p('M-59 22L-34 15L-22 -1L-21 6L-11 -14L-10 -9L0 -25L12 -6L10 1L17 15L13 22Z',
      g(-44,12,['#11092520','#2c1036','#451832','#351127']),'#1e0c20',1.6);
    p('M-52 21L-29 10L-24 6L-25 13L-15 5L-17 13L-2 4L2 -14L11 3L7 3L13 21Z',
      '#f35435','#ffd394',1.5);
    p('M-29 21L-15 17L-2 8L-3 15L3 8L10 20Z','#fff9d8');
  });
  const fangs=patch(47,24,-35,-12,(c,p,g)=>{
    p('M-32 -6Q-11 -9 10 0Q-4 9 -32 6L-15 0Z',
      g(-32,8,['#5d251d','#e8964b','#322021','#b4d97e']),'#19142d',1.3);
    p('M-26 -6L-10 -5L7 0L-8 5L-20 6L-5 0Z','#f7ffb8');
    p('M-15 -3L-3 -2L4 0L-5 3L-16 4L-9 0Z','#9aff45');
  });
  const imperialDart=patch(54,26,-39,-13,(c,p,g)=>{
    p('M-36 0L-27 -5L-20 -2L-22 -10L-6 -7L10 0L-6 7L-22 10L-20 2L-27 5Z',
      g(-37,8,['#802635','#ffc758','#773128','#fff391']),'#221326',1.6);
    p('M-17 -5L4 0L-17 5L-12 0Z','#7f122a','#ffe985',1.2);
    line(c,-20,0,2,0,'#fff2ad',1.7);
  });
  // A warm leading edge is always hostile. Keep the coloured inset on
  // the trailing fletching so it can't be mistaken for a returned bolt.
  const guildDarts={
    peacock:patch(50,24,-39,-12,(c,p,g)=>{
      p('M9 0L-5 -6L-12 -3Q-24 -12 -37 -6Q-31 -2 -26 0Q-31 2 -37 6Q-24 12 -12 3L-5 6Z',
        g(-36,7,['#131734','#299883','#125273','#f37835','#fffac3']),'#180e20',1.7);
      for(const d of [-1,1]){
        line(c,-30,d*5,-24,d*4,'#ffb536',3);
        line(c,-10,d*4,-2,d*3,'#ffb65a',2);
      }
      line(c,-19,0,6,0,'#fffad4',1.7);
    }),
    bronze:patch(56,22,-45,-11,(c,p,g)=>{
      p('M10 0L-9 -8L-6 -3H-33L-42 -6L-38 0L-42 6L-33 3H-6L-9 8Z',
        g(-30,9,['#c04435','#673233','#ec9239','#fff8bc']),'#210d20',1.9);
      p('M-4 -6L8 0L-4 6L-1 0Z','#ffe6a9','#ff8548',1);
      line(c,-35,0,3,0,'#fff2cb',1.6);
    }),
    leech:patch(36,26,-24,-13,(c,p,g)=>{
      p('M9 0Q-2 -18 -20 -6L-13 0L-20 6Q-2 18 9 0Z',
        g(-18,8,['#651645','#d83055','#ff8b39','#fffad3']),'#1c0523',1.8);
      p('M-11 0L-4 -6L2 0L-4 6Z','#39122c','#ff99dd',1.2);
      line(c,-4,-3,-4,3,'#fff4c4',2.3);
    }),
    engineer:patch(38,26,-26,-13,(c,p,g)=>{
      p('M10 0L2 -7H-14L-22 0L-14 7H2Z',g(-20,10,['#8e372b','#302036','#ff783e','#ffdc47']),'#150b21',1.9);
      p('M-12 -5L-1 -5L-7 0H0L-15 6L-11 1H-16Z','#fff4ac');
      line(c,-18,-4,-18,4,'#ff501c',2);
    })
  };
  const guildTints={peacock:'#ff9138',leech:'#f74879',bronze:'#ff713c',engineer:'#ff9538',sentinel:'#ffb844',brute:'#ff5132'};
  function patrolShot(c,q,kind,t){
    const ink=guildTints[kind];
    if(!ink)return false;
    if(q.kind==='wave'){
      if(kind!=='sentinel'&&kind!=='brute')return false;
      c.save();c.translate(q.x,q.y);c.scale(q.vx>0?1:-1,1);
      gleam(c,-3,6,29,ink);
      line(c,-60,21,12,21,ink+'b7',2);
      if(kind==='sentinel'){
        // The stone plates rise in sequence rather than sliding as a wall.
        for(let j=2;j>=0;j--){
          const u=1-j*.21;
          c.save();c.translate(-j*14,21);c.scale(.45,u*.57);
          wear(c,armoury.tablet,0,-28,.31+.13*sin(t*18-j*.77));c.restore();
          line(c,9-j*14,21,4-j*14,21-32*u,'#210c1e',5);
          line(c,9-j*14,21,4-j*14,21-32*u,ink,2);
        }
      }else{
        c.save();c.scale(.87,.82);wear(c,waveCrest,1,3,0);c.restore();
        for(let j=0;j<4;j++){
          const u=(t*3+j*.25)%1,x=-8-u*43,y=15-128*u*(1-u);
          line(c,x,y,x+7,y+4,'#ff9b41',2*(1-u));
        }
      }
      line(c,8,17,5,-7,'#fff8c8',2);c.restore();return true;
    }
    const dart=guildDarts[kind];
    if(!dart||q.kind!=='bolt')return false;
    c.save();c.translate(q.x,q.y);c.rotate(atan2(q.vy,q.vx));
    gleam(c,-3,0,26,ink);line(c,-48,0,-2,0,ink+'85',4);
    if(kind==='leech'){
      for(const d of [-1,1]){
        c.beginPath();c.moveTo(-12,d*4);
        c.quadraticCurveTo(-26,d*(8+4*sin(t*12)),-43,d*(3+2*cos(t*12)));
        c.strokeStyle='#ff7fb5';c.lineWidth=1.45;c.stroke();
      }
    }
    wear(c,dart,0,0,0);c.restore();return true;
  }
  function projectile(c,q,t){
    const kind=q.source?.kind, ink=boltTints[kind];
    if(!loaded||q.friendly)return false;
    const motion=reducedMotion?0:t;
    if(!ink)return patrolShot(c,q,kind,motion);
    if(q.kind==='wave'){
      if(kind==='collector'||kind==='ferryman')return false;
      c.save();c.translate(q.x,q.y);c.scale(q.vx>=0?1:-1,1);
      gleam(c,-6,8,35,ink);
      line(c,-65,21,14,21,ink+'ac',3);
      wear(c,waveCrest,0,0,0);
      if(kind==='basilisk'){
        for(let i=0;i<4;i++){
          const z=(motion*2.21+i*.25)%1;
          const x=-11-z*56,y=20-164*z*(1-z);
          line(c,x,y,x+7,y-2,ink,3*(1-z));
        }
        line(c,-6,2,0,-20,ink,4);line(c,0,-20,9,1,'#e2ffae',2);
      }else if(kind==='cranequeen'){
        c.save();c.scale(.71,.74);wear(c,royalPlume,9,2,-.31);c.restore();
      }else if(kind==='emperor'){
        wear(c,imperialDart,1,-10,-1.71);
      }else{
        c.save();c.scale(.74,.74);wear(c,gearBall,0,-1,motion*8);c.restore();
      }
      c.restore();return true;
    }
    if(q.kind!=='bolt')return false;
    c.save();c.translate(q.x,q.y);c.rotate(atan2(q.vy,q.vx));
    gleam(c,-1,0,31,ink);
    line(c,-54,0,-4,0,ink+'73',5);line(c,-37,0,-3,0,'#fff5bd',1.75);
    if(kind==='janissary'){
      c.scale(.66,.66);wear(c,gearBall,0,0,motion*12);
    }else if(kind==='cranequeen'){
      c.scale(.49,.53+.06*sin(motion*15));
      wear(c,royalPlume,8,2,-.14);
    }else if(kind==='basilisk')wear(c,fangs,0,0,0);
    else if(kind==='emperor')wear(c,imperialDart,0,0,0);
    else if(kind==='ferryman'){
      c.scale(.37,.39);wear(c,tideIron,-5,0,-PI*.5+.08*cos(motion*19));
    }else{
      c.scale(.56,.56);wear(c,tokenLeaf,-7,0,.23*sin(motion*17));
    }
    c.restore();gleam(c,q.x,q.y,9,ink);
    return true;
  }
  // The struck body catches the light of the blow: one warm breath, brightest
  // where the blade went in, laid over the paint so the drawing stays legible.
  // Rapid cuts share a breath, so a long chain never turns into a strobe.
  const breaths=new WeakMap();let ember=null;
  // In the game one caller times it for everybody: feel.js skin, on the
  // actor's own layer. A figure that asks from inside its own draw is lit
  // there too, so it only paints here when that pass does not exist.
  function struck(c,e,t,age){
    if(e.boss)return;
    if(age===undefined){if(window.RainFeel?.skin||!(e.hitAt>=0))return;age=t-e.hitAt}
    let f=breaths.get(e);if(!f)breaths.set(e,f={hit:null,last:-9,on:false});
    if(f.hit!==e.hitAt){
      f.hit=e.hitAt;f.heavy=e.hitCombo===3||e.hitPlunge||e.hitSource==='parry'||e.hp<=0;
      f.on=e.hitAt<f.last||e.hitAt-f.last>=.205;if(f.on)f.last=e.hitAt;
    }
    const u=age/(f.heavy?.085:.07);
    // The caller's rim light keeps the same rhythm (see feel.js skin).
    if(!f.on||!(u>=0&&u<1))return f.on;
    if(!ember){
      ember=document.createElement('canvas');ember.width=ember.height=128;
      const g=ember.getContext('2d'),r=g.createRadialGradient(64,64,4,64,64,64);
      r.addColorStop(0,'rgba(255,250,232,1)');r.addColorStop(.45,'rgba(255,238,200,.62)');r.addColorStop(1,'rgba(255,226,170,0)');
      g.fillStyle=r;g.fillRect(0,0,128,128);
    }
    // The edge heats only the place it reached. Washing the entire actor
    // here as well as in the rim pass hid the painted joints on contact.
    const a=(f.heavy?1:.76)*(reducedMotion?.5:1)*(1-ease((u-.25)/.75)),h=e.stats.height,r=h*.33;
    const wound=window.RainImpact?.region?.(e);
    const level=wound&&wound.at===e.hitAt?wound.height:.58;
    c.save();c.globalCompositeOperation='source-atop';
    c.globalAlpha=.3*a;c.drawImage(ember,-r-(e.hitDir||0)*h*.09,-h*level-r,2*r,2*r);
    c.restore();return true;
  }
  // Unarmed reserve bodies share the very same baked coat, split neck and
  // shoulder axes as the patrols. Never create an enemy or advance its AI.
  function reserve(c,kind,t){
    const b=busts[kind],kit=window.RainMortalSkins;
    if(!b||!kit?.loaded)return false;
    const x=b.width||16,sway=sin(t*1.52),wrist=sin(t*1.71+.7);
    c.save();c.translate(0,-38);
    for(const side of [1,-1]){
      const x0=side*9,ankle=side*13+3*sway;
      kit.bone(c,0,x0,-2,x0+4,24,22,.19,.21);
      kit.bone(c,1,x0+4,24,ankle,60,25,.23,.08);
    }
    const sy=bustY(b,b.arm[1]),a=.04*sway;
    kit.arm(c,12,sy,24+2*wrist,16,32,1.22,0,-.55);
    bustTorso(c,b,x,a,.15+.052*sin(t*1.3),.03*wrist,0);
    // Move the shoulder with the ribcage, fastening its pin to the sleeve.
    const u=-x*cos(a)-(sy+16)*sin(a),v=-x*sin(a)+(sy+16)*cos(a)-16;
    kit.arm(c,u,v,-21+wrist*4,13+sway*1.6,33,1.48,0,-.52);
    kit.pin(c,u,v,9,glow[kind]);
    c.restore();return true;
  }
  window.RainFoes={ready:Promise.all([ready,painted]),draw,lift,pin,tell,projectile,reserve,glint:struck};
  window.RainNewFoes?.join?.(window.RainFoes);
  window.RainFoes3?.join?.(window.RainFoes);
})();
