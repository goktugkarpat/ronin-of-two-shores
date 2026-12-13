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
    const gold=e.kind==='collector';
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
      const count=e.phase>=2?2:1;
      c.rotate((1-open)*-.97);
      // Fan wide first, then settle on the exact .17 radian spread.
      const spread=.018+open*(.152+(attack?0:.124*(1-ease((p-.73)/.27))));
      for(let i=-count;i<=count;i++){
        c.save();c.rotate(i*spread);
        c.drawImage(fanLeaf.image,fanLeaf.x,fanLeaf.y,fanLeaf.w,fanLeaf.h);
        if(charge>.25){c.fillStyle='#fff7c4';c.fillRect(31,-1.2,3,2.4)}
        c.restore();
      }
      // The hubs use the Collector's own gilt pocket watch.
      c.drawImage(tools,907,165,76,80,-6,-6,12,12);
      gleam(c,30,0,8+charge*13,'#ff9223');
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
    c.drawImage(limbs,x,y,w,h,x-ax,y-ay,w,h);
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
    const swivel=ease((turning-.11)/.77);
    const foot=ankle(sole,rig);
    const knee=joint(hip,foot,33,30,mix(1,far?.28:-.28,swivel));
    knee.y=min(knee.y,rig.heavy?-10.5:-8);
    const bulk=rig===crew.viper ? .87 : rig.heavy ? 1.1 : 1.04;
    c.save();
    if(far)c.globalAlpha*=.86;
    segment(c,atlas[0],hip,knee,31*bulk);
    segment(c,atlas[1],knee,foot,27*bulk);
    if(!far&&window.Nocturne?.active)weather(c,knee,foot);
    // A planted foot stays flat as the ankle rolls through the stride.
    c.translate(foot.x,foot.y);
    c.rotate(foot.pitch);
    // The back foot swivels first and the planted toe leaves last.
    const forward=far?phase>.363&&phase<.593:phase>.219&&phase<.796;
    if(forward){
      c.scale(1,rig.heavy?.92:.77);
      wear(c,rig.boot,0,0,far?.072:-.072);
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
    const width=rig===crew.viper ? .78 : rig.heavy ? 1.06 : 1;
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
    if(rig===crew.viper)low=45*up+12.3*sin(angle+lean)+1;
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
  const edgeByTrade={
    ronin:[-13,-79,'#90eeff'],heavy:[0,-84,'#ff8d42'],
    ferryman:[0,-81,'#ff993e'],collector:[0,-63,'#fdd674'],reaper:[0,-69,'#ff476c']
  };
  const baton=[0,-64,'#ffb15e'];
  // Keep a short, time-limited trace in stage coordinates. A circular
  // swipe around today's wrist lost the tip when the shoulder travelled.
  function traceEdge(c,e,pose,hip,lean,hand,angle,viewFace,time,spanX,spanY){
    const [tx,ty,ink]=edgeByTrade[e.kind]||baton;
    const scale=150/e.stats.height,ox=(e.x||0)*viewFace*scale,oy=(e.y||0)*scale;
    const ca=cos(lean),sa=sin(lean),a=angle+lean;
    const dx=spanX??(tx*cos(a)-ty*sin(a)),dy=spanY??(tx*sin(a)+ty*cos(a));
    const x=hip.x+hand.x*ca-hand.y*sa+dx,y=hip.y+hand.x*sa+hand.y*ca+dy;
    const points=pose.edgetrace||(pose.edgetrace=[]);
    const last=points[points.length-1];
    const life=e.move==='slam'?.097:e.kind==='ronin'?.072:.082;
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
    const alpha=ease(e.progress/.095)*(1-ease((e.progress-.23)/.25));
    if(!alpha)return true;
    const pathLength=hypot(points[0].x-ox-x,points[0].y-oy-y);
    const weight=alpha*ease((pathLength-7)/59);
    if(weight<.025)return true;
    c.save();c.rotate(-lean);c.translate(-hip.x-ox,-hip.y-oy);
    c.globalAlpha*=weight;
    const trace=(depth,backwards)=>{
      for(let i=0;i<n;i++){
        const q=points[backwards?n-1-i:i],u=clamp((time-q.t)/life);
        const inset=depth*(1-u)*(.19+3.9*u);
        const px=q.x-q.dx*inset,py=min(oy,q.y-q.dy*inset);
        if(!i&&!backwards)c.moveTo(px,py);
        else c.lineTo(px,py);
      }
    };
    for(const [depth,color] of [[.216,ink+'45'],[.097,ink+'70'],[.031,'#fff4c8be']]){
      c.beginPath();trace(0,false);trace(depth,true);c.closePath();c.fillStyle=color;c.fill();
    }
    c.beginPath();trace(.28,false);c.lineWidth=.74;c.strokeStyle=ink+'9e';c.stroke();
    glint(c,x+ox,min(-1,y)+oy,weight*.51,ink);
    c.restore();
    return true;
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
  function torso(c,rig,spine,neck,nod,phase,charge,facing,look,coat) {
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
    c.drawImage(image,x,y+skirt,w,h-skirt,left,-78+skirt*scale,w*scale,(h-skirt)*scale);
    c.save();ribcage(c,spine);
    const pivot=look?w*.5:rig.neck[0],chin=rig.neck[1];
    const seam=chin+10;
    c.drawImage(image,x,y+seam,w,belt-seam,left,-78+seam*scale,w*scale,(belt-seam)*scale);
    c.translate(left+pivot*scale,-78+chin*scale+6);
    c.rotate(neck);c.translate(0,-6);
    c.drawImage(image,x,y+chin-18,w,55,-pivot*scale,-18*scale,w*scale,55*scale);
    c.rotate(nod);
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
  function drone(c,e,t,charge,kick,recoil,roll,offsetX,offsetY,viewFace,yaw) {
    const [x,y,w,h]=crew.drone.chest;
    const thrust=clamp(abs(e.vx||0)/110);
    const bank=(e.vx*viewFace<0?-1:1)*thrust;
    const age=ageOfHit(e,t-(e.seed||0));
    const gyro=sin(age*38)*pulse(age,0,.071,.31)*(roll?.46:1);
    const servo=e.action==='recover'?pulse(e.progress,0,.074,.235):0;
    const settle=roll?ease(((e.progress||0)-.55)/.13):0;
    const outage=e.action==='stunned'?e.progress:0;
    const droop=ease(outage/.135)*(1-ease((outage-.56)/.39));
    const fault=droop*(.55+.45*cos(outage*PI*14));
    const pitch=droop*(.49+.18*sin(PI*6*outage))-.105*pulse(outage,.55,.84,1);
    const tilt=(.05*sin(t*2.6)+.27*bank-.36*kick+recoil*.72-.112*gyro+.081*servo-.052*charge)*(1-settle)*(1-yaw)+roll+pitch;
    // Both tumbles settle on the rim and aerial. The paper vane at the
    // back cannot carry the lantern's weight.
    const side=sin(tilt),up=cos(tilt);
    const support=roll?max(side*29-up*5,-side*41+abs(up)*25,-up*37+side*4,22):38;
    const tx=(10*recoil-12*kick-4*droop+1.8*servo-1.8*charge)*(1-yaw);
    const ty=mix(-38+sin(t*2.6+1.1)*3.4-3*thrust-abs(recoil)*8+gyro*3.5+3*charge-3*kick,-support,settle)
      +droop*(18+5*sin(outage*PI*6))-7*pulse(outage,.61,.84,1);
    if(e.pin&&t-(e.seed||0)-e.pin.at<.24){
      bindPin(e,tx*viewFace+offsetX,ty+offsetY,tilt*viewFace,1);
    }
    c.translate(tx,ty);
    c.rotate(tilt);
    c.save();c.translate(2.8*(1-yaw),16);
    const tassel=-tilt*.56+.17*sin(t*6)-.24*recoil+.48*bank+.16*kick+.22*gyro;
    c.rotate(mix(tassel,roll>0?-1.39:turn-1.39,settle)*(1-yaw));
    c.drawImage(bodies,x,y+354,w,h-354,-31.8,-.1,58,22.1);
    c.restore();
    const trim=crew.drone.fin,splay=.085*sin(t*5)*(1-settle)+charge*.52-thrust*.14-.48*droop+.25*gyro-.17*servo;
    const motor=t*7+charge*3.8+2*thrust-turn*ease(outage);
    const front=yaw>.42, lens=front?(1-yaw)*23.3:23.3;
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
    if(e.boss||e.hitPassCut||e.hitPlunge)return 0;
    const arc=e.action==='dead'?(e.hitRiposte?.264:e.hitHigh?.29:e.hitAir?0:e.hitCombo===1?.29:.151):
      e.hitRiposte?.137:e.hitHigh?.122:e.hitAir?0:e.hitCombo===1?.122:0;
    return arc*(suspension[e.kind]?.[1]??1);
  }
  const hop=e=>(suspension[e.kind]?.[0]??1)*(e.action==='dead'?(e.hitRiposte?37:e.hitHigh||e.hitCombo===1?46:10):e.hitRiposte?26:19);
  function lift(e,t){
    if(e.kind==='drone'||e.action!=='hurt'&&e.action!=='dead')return 0;
    const duration=airTime(e);
    if(!duration)return 0;
    const u=clamp((ageOfHit(e,t)-.012)/duration);
    // Smooth the first acceleration and absorb the last few percent
    // into the landing. Both endpoints meet the deck at zero velocity.
    const arc=4*u*(1-u);
    return hop(e)*arc*sqrt(arc);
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
      const w=(e.boss?14:e.kind==='viper'?8:11)*scale;
      const height=ca*dy-sa*dx;
      b={source:raw,u:max(-w,min(w,ca*dx+sa*dy)),v:e.kind==='drone'?max(-21,min(8,height)):height,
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
    const interrupted=e.action==='hurt'||e.action==='dead'||e.action==='stunned';
    // A follow-up can replace the original impulse without restarting
    // the stagger clock. Absorb it from the pose actually on screen.
    const again=!changed&&(e.action==='hurt'||e.action==='stunned')&&
      e.hitAt!==m.lastHit&&e.hitAt>=0&&time>=e.hitAt;
    m.lastHit=e.hitAt;
    const age=again?time-e.hitAt:!changed&&m.from?.again?time-m.from.at:e.actionTime;
    if(time<m.time||time-m.time>.096||(m.face!==target&&time!==m.turnAt&&!m.brake)||!(age<.14)){
      m.from=null;
    }else if(again||changed&&!(m.from&&m.action==='idle'&&!interrupted&&e.action!=='attack')){
      const settle=interrupted||m.action==='run'||m.action==='hurt'||m.action==='stunned'||e.action==='run'||e.action==='windup';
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
    m.time=time;m.face=target;m.action=e.action;m.actionTime=e.actionTime;
    return m;
  }
  function blendPin(pin,start,t){
    pin.x=mix(start.x,pin.x,t);
    pin.y=mix(start.y,pin.y,t);
    if(pin.pitch!==undefined)pin.pitch=mix(start.pitch,pin.pitch,t);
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
    const broken=e.action==='hurt'||e.action==='stunned'||e.action==='dead';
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
      if(!reverse&&m.lead&&e.shiftTo==null&&(e.action==='run'||e.action==='idle')){
        // Remember the two soles on the floor before swapping the sides
        // of the rig. A pivot may begin with either shoe in mid-stride.
        const swapped=m.viewFace!==target;
        const lead=swapped?m.rear:m.lead,rear=swapped?m.lead:m.rear;
        const moving=e.action==='run'&&m.action==='run';
        if(swapped&&moving){
          // The quintic stride is symmetric about mid-stance. Mirror
          // its phase as the legs exchange, keeping their old contacts
          // while the head and chest turn towards the new destination.
          const walk=walks[e.kind];
          m.distance=(walk.stance-.5)*walk.span*e.stats.height/150-m.distance;
        }
        m.pivot={lead,rear,distance:m.distance,mirror:swapped?-1:1,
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
    const load=src.load,span=.49+.184*load;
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
  function finishEnamel(){
    function glaze(piece,image,x,y,w,h,opacity){
      const c=piece.image.getContext('2d',window.RainPaintOptions);
      c.save();c.globalCompositeOperation='source-atop';c.globalAlpha=opacity;
      c.drawImage(image,x,y,w,h,piece.x,piece.y,piece.w,piece.h);
      c.restore();
    }
    function etch(piece,brass,ink){
      const c=piece.image.getContext('2d',window.RainPaintOptions);
      c.save();c.globalCompositeOperation='source-atop';c.lineWidth=.76;
      c.strokeStyle='#150f1ad9';c.stroke(new Path2D(ink));
      c.strokeStyle='#ffedb6d4';c.stroke(new Path2D(brass));
      c.restore();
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
    guard:    {span:112,stance:.54, toe:14,swing:15,lean:.128,rise:2.38,roll:.46},
    warden:   {span:101,stance:.59, toe:11,swing: 7,lean:.143,rise:2.91,roll:.37},
    reaper:   {span:117,stance:.52, toe:15,swing:19,lean:.154,rise:2.62,roll:.51},
    ronin:    {span:131,stance:.46, toe:19,swing:13,lean:.187,rise:2.36,roll:.57},
    viper:    {span:143,stance:.42, toe:23,swing:21,lean:.174,rise:3.17,roll:.68},
    shade:    {span:151,stance:.39, toe:21,swing:23,lean:.213,rise:2.53,roll:.67},
    hunter:   {span: 97,stance:.61, toe:13,swing: 6,lean:.112,rise:1.99,roll:.38},
    engineer: {span:102,stance:.58, toe:15,swing: 8,lean:.108,rise:2.45,roll:.42},
    heavy:    {span: 94,stance:.63, toe:12,swing: 8,lean:.087,rise:3.05,roll:.37},
    collector:{span:119,stance:.52, toe:15,swing:13,lean:.091,rise:2.07,roll:.44},
    ferryman: {span:102,stance:.59, toe:14,swing: 9,lean:.116,rise:3.37,roll:.41}
  };
  // A defeated fighter lets go. The weapon (or shield) leaves the hand,
  // tumbles in stage space, lands with one small bounce and then lies still
  // on the deck until the body fades. Scratch objects: nothing is allocated.
  const loose={x:0,y:0,angle:0,u:0},looseShield={x:0,y:0,angle:0,u:0},loose2={x:0,y:0,angle:0,u:0};
  function letGo(out,p,from,to,hip,lean,x,y,angle,restX,restY,restAngle,loft,turns){
    const u=clamp((p-from)/(to-from)),s=sin(lean),k=cos(lean);
    const wx=hip.x+x*k-y*s,wy=hip.y+x*s+y*k;
    const v=clamp((p-to)/.15),skip=sin(PI*v)*(1-v);
    const sx=mix(wx,restX,u*(2-u))+skip*(restX>wx?5:-5);
    const sy=mix(wy,restY,u*u)-loft*4*u*(1-u)-skip*7;
    const a=mix(angle+lean,restAngle+turn*turns,u)+skip*(turns<0?.2:-.2);
    out.x=(sx-hip.x)*k+(sy-hip.y)*s;out.y=(sy-hip.y)*k-(sx-hip.x)*s;
    out.angle=a-lean;out.u=u;
    return out;
  }
  function drawFighter(c,e,rig,time,charge,kick,recoil,direction,age,air,turning,viewFace,turnAt,target,ledge) {
    const pose=transition(e,time,target),walk=walks[e.kind];
    const p=clamp(e.progress||0);
    const strike=e.action==='attack', windup=e.action==='windup';
    const run=e.action==='run', recovering=e.action==='recover';
    const slam=e.move==='slam', rush=e.move==='rush'||e.move==='lunge';
    const shot=e.move==='shot'||e.move==='volley';
    const pressSwipe=e.kind==='heavy'&&e.move==='slash';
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
    const holdUntil=rush?(e.move==='lunge'?.74:.84):shot?.38:slam?.49:slash?.39:release;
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
    const sealed=cargo&&e.kind==='collector'&&Number.isFinite(e.sealAt);
    const sealBreak=sealed?pulse(p,.005,.066,.197)-pulse(p,.108,.235,.92):0;
    const echo=e.kind==='ferryman'&&e.echo?ease(1-(e.echo.at-time)/(e.phase===2?.86:.76)):0;
    const shaken=cargo&&e.hitSource!=='cargo'?pulse(age,0,.052,.178):0;
    const sinkToKnee=cargo?ease((p-.018)/.164)*(1-ease((p-.589)/.38)):0;
    const braceHead=cargo?ease((p-.047)/.166)*(1-ease((p-.54)/.29))*(1-shaken*.41):0;
    const buckleKnee=cargo?pulse(p,.119,.201,.319):0;
    const uncoil=cargo?pulse(p,.512,.685,.882):0;
    const headShake=cargo?pulse(p,.282,.422,.714)*sin(p*PI*9):0;
    const braced=stunned&&e.duration>.4 ? ease((p-.1)/.24)*(1-ease((p-.62)/.38)) : 0;
    const heavy=!cargo&&(e.hitCombo===3||e.hitAir)&&!e.hitHigh&&!e.hitRiposte;
    const uppercut=!cargo&&!e.hitPassCut&&(e.hitHigh||e.hitCombo===1&&!e.hitAir)&&!e.hitRiposte;
    const mobility=suspension[e.kind][0];
    const runner=e.kind==='viper'||e.kind==='shade';
    const armored=e.kind==='heavy'||e.kind==='warden';
    const airborne=air?air/hop(e)*(.35+mobility*.65):0;
    // A rising cut takes the feet out. A downward blow buckles a knee;
    // the shoulders follow the hip over the planted leg. The captain's
    // mass keeps his boots planted until the support finally gives way.
    const buckle=e.boss||e.kind==='heavy'||heavy||e.hitPassCut;
    const groundMark=e.boss?.621:armored?.594:buckle?.53:uppercut?.565:runner?.487:.506;
    const fold=dying?ease((p-groundMark+.226)/.351):0;
    const fall=dying ? ease((p-(e.boss?.17:buckle?.09:.161))/(groundMark-(e.boss?.17:buckle?.09:.161))) : 0;
    const down=dying ? ease((p-(e.boss?.3:buckle?.237:.105))/(groundMark-(e.boss?.3:buckle?.237:.105))) : 0;
    const onBack=direction<0?down:0;
    // At the end of a pier the belt catches on the lip. Keep the boots
    // on the timber and let only the unsupported upper body roll over.
    const overhang=ledge?direction*ledge*(rig.heavy?.573:.64)*ease((p-groundMark+.106)/.258):0;
    const rebound=dying ? pulse(p,groundMark,groundMark+.077,groundMark+.185)*(.39+.61*mobility) : 0;
    const folding=dying ? pulse(p,.061,buckle?.263:.34,groundMark) : 0;
    const landing=age-(dying ? groundMark*(e.duration||.79) : airTime(e)+.012);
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
    const block=dying?0:pulse(blockTime,0,.051,e.kind==='warden'?.3:.199);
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
    const duellist=e.kind==='ronin',shielded=e.kind==='warden',harrier=e.kind==='reaper';
    const shade=e.kind==='shade';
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
    const coat=uniforms[e.kind];
    const uniform=coat||rig;
    // A low stalking gait and a raised sight line read before the tell.
    // Both give the contact pose back to the authored windup early.
    const poise=(e.action==='idle'||run?1:windup?1-ease(p/.61):recovering?ease((p-.29)/.71):0)*(1-turning);
    const stalk=shade?poise:0;
    const serviceCoat=e.kind==='engineer'?poise:0;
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
    const service=e.kind==='engineer'&&e.patient?.hp>0&&Number.isFinite(e.repairAt)&&(e.action==='idle'||run)?
      pulse(time-e.repairAt,0,.197,.65):0;
    // Settle into a quiet guard once the feet stop. Keep this below
    // the shoulders so it can't be mistaken for a new windup.
    const settled=e.action==='idle'?ease((e.actionTime||0)/.31)*ease((age-.21)/.16):0;
    const cadence=rig.heavy?1.97:collector?2.34:hunter?2.67:viper?4.65:duellist?2.85:3.5;
    const restPhase=time*cadence+(e.seed||0);
    const intake=settled*sin(restPhase),exhale=settled*sin(restPhase-.79);
    const watch=e.watch&&e.kind==='ronin';
    const watchStance=watch?settled:0;
    // Even attacks use the opposite stance. The second edge shares the
    // original lunge and its single contact window, including a parry.
    const alternate=(e.attackNumber||0)>0 && !(e.attackNumber&1);
    const backhand=alternate&&guard, twin=alternate&&viper;
    // A successful counter leaves the guardian staggered for the entire
    // window, including a follow-up hit that replaces hitSource.
    const deflect=lord&&stunned&&e.duration>.4;
    const staggerBack=deflect?pulse(p,.01,.145,.38):0;
    // A beaten boss goes down in beats: the weapon sinks, a knee drops,
    // he hangs there a moment, and only then does the body go over.
    const lastStand=e.boss&&e.action==='dead';
    const kneel=deflect?ease((p-.105)/.273)*(1-ease((p-.614)/.386)):
      lastStand?ease((p-.06)/.15)*(1-ease((p-.31)/.22)):0;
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
      hip.y+=gait*(e.kind==='heavy'?2.9:rig.heavy?2.3:viper?.8:1.5)*pulse(beat,0,.14,.5);
    }
    if(surge){
      hip.y+=plant*5-slide*(collector?14:6);
      hip.x+=slide*(collector?1.5:-2.4);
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
    lean+=.185*liftSight-.329*lowerSight;
    lean+=direction*catchLanding*(armored?.112:.067);
    if(cargo)lean=mix(lean,.52+.145*buckleKnee-.165*uncoil+.028*headShake+direction*.26*shaken,sinkToKnee);
    lean=mix(lean,direction*1.574,down)-direction*rebound*.091+overhang;
    const shoulderY=-35-force*(uppercut?7:4)+braced*3+compression*4+dive*9;
    const width=rig.shoulder*(1-.38*turning);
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
    const facing=turning>.68;
    const look=turnAt>.213&&turnAt<.61;
    const bothHands=turnAt>.34&&turnAt<.734;
    const near={x:-width,y:shoulderY};
    const far={x:width-3,y:shoulderY};
    const beat=step+(.5-walk.stance)*2;
    const pump=run?gait*cos(beat-.12)*walk.swing:0;
    const advance=run?gait*sin(beat-.43):0;
    const front={x:27-pump+16*prep+follow*9,y:-4-(.56+.32*gait)*pump*pump/walk.swing-18*prep-5*follow+advance*3};
    const hand={x:5+pump,y:5-.63*pump*pump/walk.swing+breath*.5-advance*3};
    let angle=rig.tool===0?1.08:viper?1.86:rig.heavy?2.55:3.05;
    let barrel=0,second=1.32-lean-.63*prep-2.92*follow-.45*fall;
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
    } else if(twin&&rush){
      // Cross the paired blades in front of the shoulder before opening the
      // arms in opposite arcs. Lead tip meets the same x=88 mark as lunge I.
      const a=.963-.16*after,ca=cos(a),sa=sin(a);
      const dx=88*local-44.89*sa-12.22*ca-hip.x;
      const dy=-66*local+44.89*ca-12.22*sa-hip.y;
      const spread=4*prep*follow;
      angle+=prep*(2.17-lean-angle)+follow*(a-lean-angle);
      const b=.84-.13*after;
      const ax=89*local-44.89*sin(b)-12.22*cos(b)-hip.x;
      const ay=(-96-5*after)*local+44.89*cos(b)-12.22*sin(b)-hip.y;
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
      const reachAngle=(viper?1.24:duellist?(alternate?1.18:2.161):collector?1.535:1.694)-lean;
      angle=follow&&prep?mix(rear,viper?reachAngle:turn+reachAngle,follow):mix(readyAngle,reachAngle,follow);
      front.x-=12*follow;front.y-=34*follow;
      if(viper){
        hand.x-=9*prep;hand.y-=18*prep+13*follow;
        // The curved point is offset 12.2 from the hilt. Lead the
        // simulation's 80px reach by a half-step into the player's coat.
        const dx=88*local-46.43-hip.x;
        const dy=-66*local+3.04-hip.y;
        hand.x=mix(hand.x,dx*cos(lean)+dy*sin(lean),follow);
        hand.y=mix(hand.y,dy*cos(lean)-dx*sin(lean),follow)-45*prep*follow;
        front.y+=13*prep+23*follow;
        front.x-=52*follow;
      }else if(duellist){
        // The curved edge ends at (-13,-79). Both cuts meet the same
        // short lunge marker as a runner, never a captain's long rush.
        const a=reachAngle+lean;
        const dx=88*local+13*cos(a)-79*sin(a)-hip.x;
        const dy=(alternate?-84:-66)*local+13*sin(a)+79*cos(a)-hip.y;
        hand.x=mix(hand.x,dx*cos(lean)+dy*sin(lean),follow);
        hand.y=mix(hand.y,dy*cos(lean)-dx*sin(lean),follow);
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
        const press=e.kind==='heavy';
        const restLength=press?84:collector?63.5:81;
        const rim=press?19:0;
        const tilt=press?turn+2.635:endAngle+.558;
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
    if(hitRegion&&hitRegion.at===e.hitAt&&age<.25){
      const high=clamp((hitRegion.height-.64)*5),low=clamp((.44-hitRegion.height)*5);
      const strainAtHit=turnOut*(1-down)*(hard?.6:1)*transfer;
      const loadHit=pulse(age,0,.046,.214)*strainAtHit;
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
    if(pose.from){
      const src=pose.from,dt=src.again?time-src.at:max(e.actionTime,time-src.at);
      const hit=dying||stunned||cargo;
      const knocked=hit&&(e.hitSource==='parry'||cargo);
      const shoulder=ease(dt/(shifting?.099:knocked?(lord?.094:.078):hit?(lord?.059:.052):.08));
      const feet=ease(dt/(hit&&lord?.081:hit?.068:.103));
      const wrist=ease(dt/(shifting?.126:knocked?(lord?.117:.101):hit&&lord?.083:hit?.073:.092));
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
      const pivot=turning;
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
      const open=viper?15*abs(cos(PI*turnAt)):0;
      // Hold an upright guard below the visor. If the arm has already
      // wound up, keep its lift instead of dropping it in mid-turn.
      const waist=guard&&!harrier&&!pose.turnDown?mix(duellist?16:8,-12,prep):-12;
      hand.x=mix(hand.x,-open,pivot);hand.y=mix(hand.y,lord?-18:viper?-19:waist,pivot);
      front.x=mix(front.x,open,pivot);front.y=mix(front.y,lord?-18:viper?-7:-12,pivot);
      // Bring the tip onto the centre line via the nearer vertical.
      // Ronin's curved point lies at (-13,-79) from the hilt. Ignoring
      // that offset produced a 26-unit snap when the profile flipped.
      const axis=(guard||lord||viper)&&pose.turnDown?PI:0;
      const turnAngle=duellist?axis+.1631:viper?axis-.266:axis;
      if(pose.turnFace!==viewFace){
        pose.turnFace=viewFace;
        pose.turnWrist=undefined;
      }
      pose.turnWrist=blendAngle(pose.turnWrist??turnAngle,angle+lean,1);
      angle=mix(pose.turnWrist,turnAngle,pivot)-lean;
      if(viper)second=blendAngle(second,PI-axis-.266-lean,pivot);
      // Pitch lives in one half-turn. The short arc would swap sides
      // mid-pivot when looking almost straight up.
      barrel=mix(barrel,1.637-lean,pivot);
      clothSwing=mix(clothSwing,-.53,pivot);
    }
    if((viper||duellist)&&recovering&&e.move==='lunge'&&e.backstep>=0&&e.backstepPx>0){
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
    if(rig.tool>=2||backhand||e.kind==='ronin'||(guard||viper)&&(stunned||dying||cargo))
      carry(rig,hand,angle,hip,lean,e.kind,slam&&strike?1-pulse(p,.17,release,.67):1);
    // The second wrist may relax over the lip. The other hand stays on
    // the deck alongside the trailing boot.
    if(viper&&dying)carry(rig,front,second,hip,lean,e.kind,1-83*abs(overhang));
    pose.hip=hip;pose.lean=lean;pose.hand=hand;pose.front=front;
    pose.angle=angle;pose.barrel=barrel;pose.second=second;pose.cloth=clothSwing;pose.viewFace=viewFace;
    pose.spine=spine;pose.neck=neck;pose.nod=nod;pose.near=near;pose.far=far;
    pose.bend=bend;pose.grip=grip;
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
    if(duellist||rig.mantle){
      const shoulder=duellist?31:22,collar=duellist?11:13;
      const backX=hip.x+16*sin(lean)-collar*cos(lean+spine)+shoulder*sin(lean+spine);
      const backY=hip.y-16*cos(lean)-collar*sin(lean+spine)-shoulder*cos(lean+spine);
      const stream=duellist?.16*gait+.45*clothSwing+.33*follow-.2*prep+fall*direction*.74:
        clothSwing*.73+gather*.1+stepIn*(rush?.78:.49)+fall*direction*1.13+kneel*.53;
      const tilt=mix(stream,collector?-.269:duellist?0:-.59,turning);
      drape(c,duellist?indigo:rig.mantle,backX+turning*12,backY,mix(tilt,1.408*direction,fold),fold);
    }
    if(uniform.tail){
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
    if(turning){
      // Tuck the landing harness, court fan or silk tails behind the body.
      c.translate((collector?2:15)*turning,-43);
      // Swinging the entire court costume like the fan flung the long
      // hem across the chest. Fold the silk behind the body in depth.
      if(collector)c.scale(1-.84*turning,1);
      else if(viper)c.rotate(-1.44*turning);
      else c.scale(1-.56*turning,1);
      c.translate(0,43);
    }
    // A back landing rolls the harness into depth under the near shoulder.
    if(onBack)c.scale(1-.55*onBack,1);
    if(e.kind==='engineer'){
      wear(c,cells,-24,-25,-.13+.08*gait);
      line(c,-24,-50,-36,-74,'#08101c',3);
      line(c,-24,-50,-36,-74,'#80eaca',1);
      gleam(c,-36,-74,(6+2*sin(time*6))*(1-fall),'#3dffe4');
    }
    else if(e.kind==='heavy')wear(c,cells,-17,-30,-.28);
    else if(lord)backRig(c,collector,pressure,lean+spine,time,surge,(e.phase||1)-1,sealBreak,echo,fold);
    else if(!shade)equipment(c,rig,time+seed,gait,charge,force);
    if(viper&&!shade)scarf(c,-11,-50,time,gait+follow+force*.65+airborne,fold);
    c.restore();
    const split=viper&&turning?ease((turning-.54)/.43):0;
    // The off-hand blade is let go too: it lands on the other side of the
    // body from the main blade and lies flat.
    let off=front,offAngle=second;
    if(viper&&dying&&!e.boss){
      const side=uppercut?direction:-direction;
      off=letGo(loose2,p,.12,min(.7,groundMark+.09),hip,lean,front.x,front.y,second,
        mix(side*min(46+((e.seed||0)%1)*10,side===direction?frontRoom:rearRoom),side*min(20,side===direction?frontRoom:rearRoom),ledge),-3,side*(.5*PI-.04),24,-side);
      offAngle=off.angle;
    }
    const secondCharge=charge*mix(twin?.58:0,.5,split);
    if(!bothHands){
      arm(c,rig,atlas,far,front,true,undefined,turning,bend);
      if(viper)prop(c,1,off,offAngle,secondCharge);
    }
    // As the press operator turns front-on, its armoured shoulders
    // foreshorten on either side of the exposed furnace. In profile the
    // rear cap recedes behind the ribcage instead of masking the visor.
    const spread=e.kind==='heavy'?ease((turning-.13)/.58):0;
    if(spread){
      c.save();ribcage(c,spine);
      c.translate(11+18*spread,-36);
      c.scale(-.55*spread,.87);
      wear(c,pauldron,0,0,.04);c.restore();
    }
    torso(c,rig,spine,neck,nod,time+seed,charge,facing,look,coat);
    if(tradeRig[e.kind]){
      c.save();ribcage(c,spine);
      if(e.kind==='reaper'){
        // The collar opens around the visor as the chest turns. Keep
        // the middle barb short enough for the face to stay readable.
        for(let j=0;j<5;j++){
          const d=j-2;
          line(c,mix(-18+j*6,d*9,turning),-46+4*turning,
            mix(-26+j*7,d*13,turning),mix(-56-5*sin(j*.9),-46-5*abs(d),turning),'#fc4462',2.3);
        }
      }
      const x=look?0:rig.neck[0]*88/rig.chest[3]-44*rig.chest[2]/rig.chest[3];
      c.translate(x,-78+rig.neck[1]*88/rig.chest[3]+6);c.rotate(neck);
      c.translate(0,-6);c.rotate(nod);
      if(shade){
        c.globalAlpha=opacity;
        wear(c,mask,0,1,0);
      }
      if(e.kind==='ronin'){
        c.save();
        if(fold)c.rotate(-direction*.555*fold);
        if(watch){
          const angle=-.34+.095*sin(time*5.9+seed)+.39*gait+.31*clothSwing+.32*lag+.46*follow;
          wear(c,watchCord,-16,-12,angle-.32);
          wear(c,watchCord,-19,-13,angle);
        }
        wear(c,kettle,-2,-9,.03);
        if(watch){
          line(c,-25,-17,26,-17,'#6e1929',3.8);
          line(c,-26,-18,26,-18,'#f99559',.92);
          line(c,0,-16,10,-16,'#fdb855',1.6);
          if(e.marked)gleam(c,1,-25,(5.5+2*charge)*(1-fall),'#ff992f');
        }
        c.restore();
        line(c,-10,1,9,2,'#164463',8);line(c,-10,0,8,2,'#77eaff',1);
      }
      if(e.kind==='reaper'){
        c.translate(-7*turning,0);
        line(c,2,-9,12,-10,'#56162b',7);
        line(c,1,-11,14,-12,'#ff5776',2);
        for(let j=0;j<3;j++)line(c,5+j*3,-6,6+j*3,0,'#ff8391',1.4);
        c.translate(7*turning,0);
      }
      if(e.elite)wear(c,crest,-3,-14,-.1);
      c.restore();
    }
    if(bothHands){
      if(viper)prop(c,1,off,offAngle,secondCharge);
      arm(c,rig,atlas,far,front,true,undefined,turning,bend);
    }
    if(uniform.flap){
      const x=-9*(1-turning),swing=-lean*(1-fall)+.45*clothSwing+.24*gait*cos(step);
      if(uniform.flap.hem&&hip.y>-49){
        // The apron hangs from the turning waist. Unroll the belt
        // transform before testing its lower corners against the deck.
        const a=cos(lean),b=sin(lean);
        c.save();c.rotate(-lean);c.translate(0,-hip.y);
        drape(c,uniform.flap,x*a+4*b,hip.y+x*b-4*a,swing+lean,0);c.restore();
      }else wear(c,uniform.flap,x,-4,swing);
    }
    if(rig.heavy){
      const heat=(e.phase||1)-1;
      c.save();ribcage(c,spine);
      const reveal=ease((turning-.16)/.73),lamp=23.3*(1-reveal);
      c.save();c.translate(lamp,-31.5);c.scale(mix(.774,1,reveal),1);
      // The engine winds up for the second wave. Keep its bearing after
      // an interrupted return so a parry doesn't snap the rotor backward.
      pose.spin=(pose.spin||0)+echo*10*min(.06,max(0,time-(pose.spinAt??time)));
      pose.spinAt=time;
      spin(c,iris,0,0,11.1,time*.71+pressure*2.61+pose.spin);c.restore();
      gleam(c,lamp,-31.5,(7+heat*3+pressure*6+echo*8+sin(time*6)*1.5)*(1-fall),'#ff7520');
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
          mix(-direction*min(direction<0?66:80,rearRoom),direction*min(24,frontRoom),ledge),-14,(direction<0?1:-1)*(.5*PI-.05),26,0);
        lie=s.u;x=s.x;y=s.y;shieldTilt=s.angle;
      }
      if(lie<.06){
        line(c,front.x,front.y,x,y,'#192033',10);
        line(c,front.x,front.y,x,y,'#849d9f',3);
      }
      if(lie){
        c.save();c.translate(x,y);c.rotate(shieldTilt);c.scale(1-.5*ease((lie-.55)/.45),1);
        c.drawImage(shield.image,shield.x,shield.y,shield.w,shield.h);c.restore();
      }else wear(c,shield,x,y,tilt);
      if(!broken&&lie<.06)gleam(c,x,y-4,(13+charge*9)*(1-fall),'#69ffeb');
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
          mix(direction*min(direction<0?86:96,frontRoom),direction*min(28,frontRoom),ledge),-5,.04,18,0);
        projector(c,g,g.angle,0,0);
      }else projector(c,hand,mix(barrel+recoil*.35+tremble-.25*snap,-.5*PI*direction,fall),charge,kick+1.3*snap);
    } else {
      if((strike||windup&&p>.61)&&!shot&&!rush&&!harrier){
        if(!traceEdge(c,e,pose,hip,lean,hand,angle,viewFace,time))sweep(c,rig,hand,angle,p,backhand,e.kind);
      }
      if(harrier)chain(c,e,hand,hip,lean,time,charge,pose,viewFace,pass,backhand,turning,dying?ease((p-.1)/(groundMark-.04)):0,
        mix(uppercut?-direction*min(56,rearRoom):direction*min(direction<0?106:116,frontRoom),direction*min(30,frontRoom),ledge));
      else{
        let held=hand,heldAngle=angle;
        if(dying&&!e.boss){
          // Each kind of defeat throws the weapon differently: a rising cut
          // spins it high and back over the feet, a level cut sends it
          // skidding past the head, a heavy tool simply topples.
          const weighty=e.kind==='heavy',fling=((e.seed||0)%1)*14;
          const restX=mix(uppercut?-direction*min(52+fling,rearRoom):direction*min(direction<0?112+fling:122+fling,frontRoom),direction*min(30,frontRoom),ledge);
          const spinSide=uppercut?-direction:direction;
          held=letGo(loose,p,weighty?.16:.09,min(.7,groundMark+(uppercut?.12:.03)),hip,lean,hand.x,hand.y,angle,
            restX,weighty?-5:-3,spinSide*(.5*PI-.03),uppercut?(weighty?46:88):weighty?12:30,
            weighty?0:uppercut?-2*direction:direction);
          heldAngle=held.angle;
        }
        if(e.kind==='heavy'){
          wear(c,press,held.x,held.y,heldAngle);
          gleam(c,held.x+61*sin(heldAngle),held.y-61*cos(heldAngle),(10+13*charge)*(1-fall),'#ff551e');
        }
        else if(e.kind==='ronin')wear(c,duellingEdge,held.x,held.y,heldAngle);
        else prop(c,rig.tool,held,heldAngle,shot?0:charge*(1-.5*split),time);
      }
    }
    arm(c,rig,atlas,near,hand,false,rig.heavy?time*3.5-pressure*1.8:undefined,turning,grip);
    const badge=crestsByTrade[e.kind];
    if(badge){
      c.save();c.translate(near.x,near.y+2);
      c.scale(viper?.54:rig.heavy?.85:.69,viper?.54:rig.heavy?.85:.69);
      wear(c,badge,0,0,lean*.3-.2);c.restore();
    }
    if(e.kind==='heavy'){
      c.save();c.translate(mix(near.x,-29,spread),mix(near.y,-36,spread));
      c.scale(1-.45*spread-.25*onBack,1-.13*spread);
      wear(c,pauldron,0,0,mix(.12+lean*.3,.04,spread));c.restore();
    }
    if(braceHead){
      c.save();c.globalAlpha*=braceHead;
      arm(c,rig,atlas,far,front,false,undefined,turning,bend);
      c.restore();
    }
    if(e.move==='volley')volleyTell(c,e,front,lean,charge,kick,prep+follow,aim,turning);
    c.restore();
    if(strike&&rush) {
      c.save();c.globalAlpha*=sin(p*PI)*.49;
      const trail=c.createLinearGradient(-134,0,-24,0);
      trail.addColorStop(0,rig.color+'00');trail.addColorStop(.7,rig.color);
      trail.addColorStop(1,rig.color+'00');c.fillStyle=trail;
      for(let i=0;i<3;i++){
        const y=hip.y-8-12*i,d=sin(time*19+i)*6;
        c.beginPath();c.moveTo(-131+i*9,y+d);
        c.quadraticCurveTo(-89,y-d*.35,-24,y-4);
        c.quadraticCurveTo(-67,y-d*.35+4-i,-131+i*9,y+d);c.fill();
      }
      c.restore();
    }
  }

  function draw(c,e,time,clock=time) {
    const rig=crew[tradeRig[e.kind]||e.kind];
    if(!loaded||!rig)return;
    const p=clamp(e.progress||0);
    const dying=e.action==='dead';
    // The direction stays fixed even if the victim turns during recovery.
    // A boss shrugs off normal blows but fully reels on a successful counter.
    const flyer=e.kind==='drone';
    const scale=flyer?1:(e.stats?.height||rig.height)/150;
    const target=heading(e,time);
    const turnAt=turnPhase(e,time,target);
    const turning=turnAt<1?pulse(turnAt,0,.5,1):0;
    const viewFace=(turnAt<.5?-1:1)*target;
    const direction=e.hitDir ? e.hitDir*viewFace : -1;
    const reeling=e.action==='hurt'||e.action==='stunned'||dying;
    const age=ageOfHit(e,clock);
    const strength=.86+.23*clamp(((e.hitPower||180)-136)/159);
    const peak=e.boss&&!reeling ? (e.hitCombo===3 ? .57 : .38) : reeling ? 1 : .6;
    const recovery=dying ? .262 : e.hitCombo===3||e.hitSource==='parry' ? .234 : .19;
    const recoil=direction*strength*peak*(.07+.93*ease(age/.041))*(1-ease((age-.054)/(recovery-.054)));
    const release=e.move==='slam'||e.move==='volley' ? .28 : .18;
    const kick=e.action==='attack'?pulse(p,release,release+.095,release+.43):0;
    const charge=e.action==='windup'?ease((p-.12)/.88):e.action==='attack'?1-ease(p/release):0;
    const air=lift(e,clock);
    c.save();
    c.imageSmoothingQuality='medium';
    if(time-e.guardAt<.22){
      const u=clamp((time-e.guardAt)/.22);
      c.save();c.translate(viewFace*39,-e.stats.height*.58);
      c.globalAlpha*=1-u;
      gleam(c,0,0,(1-u)*32,'#62ffef');
      for(let j=0;j<7;j++){
        const a=j*2.41,span=4+u*(17+j*3);
        line(c,cos(a)*span,sin(a)*span,cos(a)*span*.68,sin(a)*span*.68,'#bef9ff',1.45);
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
    c.scale(viewFace*scale,scale);
    if(!flyer&&!dying&&(e.action==='stunned'||e.action==='hurt')){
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
        loom=soft*(e.action==='windup'?.03*ease((p-.45)/.55)-.04*pulse(p,0,.3,.62):
          e.action==='attack'?.03*charge:0);
      }
      if(e.boss&&!reeling){
        const big=e.move==='slam'||e.move==='volley'||e.move==='rush'?1:.6;
        loom=soft*big*(e.action==='windup'?.05*ease((p-.3)/.7)-.03*pulse(p,0,.26,.62):.05*charge);
      }
      if(press||loom||sag){
        c.transform(1+press*.55-loom*.35+sag*.4,0,-direction*press*.5-sag*.45,1-press+loom-sag,0,0);
      }
    }
    let offsetX=0,offsetY=0,ledge=0,spill=0;
    rearRoom=frontRoom=999;
    if(dying) {
      c.globalAlpha*=1-ease((p-.71)/.29);
      if(flyer) {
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
        c.beginPath();c.rect(-270,-288,540,290);
        if(deck&&!e.boss&&!deck.ride&&abs(e.y-deck.y)<3){
          const rim=(direction*viewFace>0?deck.x+deck.w-e.x:e.x-deck.x)/scale;
          rearRoom=max(6,deck.w/scale-rim-12);frontRoom=max(0,rim-14);
          if(rim>=0&&rim<82){
            ledge=ease((82-rim)/54);
            c.rect(direction>0?rim:-270,0,270-rim,65);
          }
        }
        c.clip();
        // A stronger or finishing cut throws the body further along the
        // deck; near a rim the original short slide keeps the ledge drape.
        const slide=mix(15*(.55+1.5*clamp(((e.hitPower||180)-136)/159))+(e.hitCombo===3?10:0)
          +((e.seed||0)%1)*7,15,ledge);
        if(frontRoom<999)frontRoom=max(0,frontRoom-slide);
        c.translate(direction*ease(p/.54)*slide,0);
      }
    }
    if(flyer){
      const pose=transition(e,time,target);
      pose.angle=pose.lean=0;
      pose.viewFace=viewFace;
      const roll=dying?(direction>0?2.253:2.253-turn)*ease(p/.693)+direction*(
        .151*pulse(p,.678,.754,.864)*(1-spill)+.89*spill*ease((p-.647)/.353)):0;
      drone(c,e,time+(e.seed||0),charge,kick,recoil,roll,
        offsetX*viewFace,offsetY,viewFace,turning);
    }
    else drawFighter(c,e,rig,time,charge,kick,recoil,direction,age,air,turning,viewFace,turnAt,target,ledge);
    c.restore();
  }
  window.RainFoes={ready,draw,lift,pin};
})();
