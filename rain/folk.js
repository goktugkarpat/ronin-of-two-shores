/* Lost passengers. The paper signal restores a person to the street.
   The same figure signs the carnet. Art only; no collision or saved state here. */
(() => {
 'use strict';
 const {sin,cos,max,min,abs,PI}=Math,ink='#100f20',paper='#fff2cc',gold='#eeb363',sea='#74ffec';
 // In order of appearance: dye, lit fold, binding, sash, hair, hat, tool.
 const coats=[
  ['#106074','#30a59f','#0a2d4d','#d95627','#9ba7ad','wrap','lantern'],
  ['#b91c32','#fa6261','#602044','#35c3be','#222139','knot','kite'],
  ['#2a435b','#6584a0','#111e35','#f0922a','#312436','rail','torch'],
  ['#77408c','#be71a8','#351d53','#e5a340','#b17246','visor','watch'],
  ['#216bbc','#439fe6','#113256','#ed4860','#23203b','shawl','glass'],
  ['#b9492b','#f38f36','#642234','#144561','#171729','wrap','rope'],
  ['#e6c899','#fff0d9','#714941','#9b182e','#e3dad2','knot','bell'],
  ['#22505b','#38a191','#112c38','#ca633a','#473f38','diver','torch'],
  ['#20625a','#46b686','#192538','#da4d32','#192038','guard','branch'],
  ['#9e294e','#ef6683','#4c1e42','#2db7ae','#38203a','shawl','spool'],
  ['#244798','#489ceb','#101c44','#dd7531','#e0d6cc','wrap','fish'],
  ['#293953','#536883','#0b182e','#d44938','#291d25','rail','lantern'],
  ['#a73920','#fb8229','#481725','#458aac','#442734','visor','hammer'],
  ['#dec570','#fff28e','#8e462b','#d72942','#221932','hood','boat']
 ];
 const pathCache=new Map();
 function shape(c,d,fill,line=ink,width=1.55){
   let p=pathCache.get(d);
   if(!p){p=new Path2D(d);pathCache.set(d,p)}
   if(fill){c.fillStyle=fill;c.fill(p)}
   if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke(p)}
 }
 function orb(c,x,y,r,col,line=ink,w=1.3){
    c.beginPath();c.arc(x,y,r,0,2*PI);
    if(col){c.fillStyle=col;c.fill()}
    if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke()}
 }
 function glow(c,x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col+'d0');g.addColorStop(.28,col+'60');g.addColorStop(1,col+'00');
    orb(c,x,y,r,g,null)
 }
 function trade(c,tool,t){
    const p=(...a)=>shape(c,...a),o=(...a)=>orb(c,...a);
    switch(tool){
    case 'lantern':case 'torch':
      p('M-6 9Q-6 -7 0 -5Q7 -5 6 9',null,gold);
      glow(c,0,16,23,tool==='torch'?'#ff7436':'#17f6ff');
      p('M-8 8L-5 5H5L8 8L5 25H-5Z',tool==='torch'?'#fb8136':'#21dedd');
      p('M-4 8L0 23L4 8Z',paper,null);
      p('M-8 9H8M-6 23H6M-7 16H7M0 25V31',null,ink,1.15);
      p('M-6 24H6',null,gold,1);
      break;
    case 'kite':
      c.rotate(-.25+sin(t*2)*.11);
      p('M1 0Q-28 -10 -12 -31M-10 -22Q-9 -8 -23 -16T-27 -4',null,paper,1);
      p('M-9 -57L9 -42L-12 -22L-29 -38Z','#c02635');
      p('M-9 -57L-11 -38L9 -42L-12 -22L-11 -38L-29 -38Z','#e59438',gold,.9);
      p('M-9 -49L-2 -42L-11 -32L-18 -40Z','#1f7978');
      break;
    case 'watch':
      p('M-8 8Q-9 -4 0 -4Q10 -4 8 8',null,gold);
      o(0,14,14,'#b66a35');o(0,14,10,paper);p('M0 5V14L6 17',null,ink,2);
      break;
    case 'glass':
      p('M0 -44L-14 -27L0 -8L14 -27Z','#1b9cb6',gold,1.3);
      p('M0 -40L-2 -28L-10 -34Q-8 -13 0 -12Q9 -16 10 -32L3 -28Z','#f4444e');
      p('M0 -12V4',null,gold,2.5);break;
    case 'rope':
      for(let i=0;i<4;i++)o(-i*2,14+i,15,null,i%2?'#b36c33':'#efbc78',2.2);
      p('M-1 4Q-14 36 9 37',null,gold,2);
      break;
    case 'bell':
      p('M0 5V12',null,gold,3);o(0,24,4,'#4f3132');
      p('M-13 24Q-9 22 -9 14Q0 -1 9 14L12 24Z','#c68028');p('M-10 20H11M-4 10L-6 18',null,paper,1.5);break;
    case 'branch':
      p('M0 4L-3 -35M-3 -22L9 -31M-2 -11L-14 -22',null,'#c27a49',2);
      p('M-3 -30Q-15 -45 0 -52ZM3 -25Q9 -39 19 -36Q16 -26 3 -25M-3 -13Q-20 -9 -24 -26Z','#7bb980');
      o(-4,-23,4,'#dc3134');o(-10,-27,3,'#f27945');break;
    case 'spool':
      p('M10 -14H-10L-7 -10V14L-10 17H10L7 13V-10Z','#e5a870');p('M-8 -9H9V13H-8Z','#17b3b1');
      p('M-7 -3L7 -8M-7 5L7 0M-7 10L7 5M-7 9Q-21 17 -14 29T-23 49',null,sea,1);break;
    case 'fish':
      p('M0 0L-5 9L-2 17L-15 28Q6 31 9 12L2 2Z','#ef8530');
      p('M-9 27L-19 18L-17 30L-25 36L-12 33Z','#e43c3c');
      p('M-2 11L6 16M-4 16L3 21',null,paper,2);o(2,8,1.3,ink);break;
    case 'hammer':
      p('M-2 13L-4 -18H1L2 13Z','#ac6f43');
      p('M-16 -28L10 -25L13 -13L-4 -14L-17 -18Z','#34334d');
      p('M-16 -28L-8 -27L-9 -16L-17 -18Z','#f67f32');
      p('M-7 -25L9 -23',null,paper,1);break;
    default:
      glow(c,-3,-6,22,'#94f0fe');
      p('M-24 -12L-12 0H7L17 -12L-3 -6Z',paper);
      p('M-13 -10L-1 -23L8 -9L-3 -6Z',sea);
      p('M-13 0L-3 -6L7 0',null,'#ca7f3b',1)
    }
 }
 function portrait(c,i,t,nod){
    const [dye,lit,dark,belt,hair,hat]=coats[i];
    const p=(...a)=>shape(c,...a),o=(...a)=>orb(c,...a);
    c.save();c.translate(-2,-107);c.rotate(nod);
    const tan=['#c8764e','#e39b66','#a96046','#ebb585'][i%4];
    if(hat==='diver'){
       o(1,-10,24,'#553731');o(-13,-9,15,'#bc7739');o(1,-10,21,'#ad6233');
       o(-5,-11,16,'#ecb360');o(-5,-11,13,'#0c2439');o(-8,-16,6,'#1e6778',null);
       p('M-14 -16Q-9 -22 -4 -22M-15 -4L-2 -12',null,sea,2);
       p('M-5 -24V2M-17 -12H7M10 -26L16 -17',null,'#b68448',2);
       p('M-10 5L-16 13H18L14 5Z',gold);c.restore();return
    }
    if(hat==='shawl'||hat==='hood'||hat==='knot'){
      p('M-20 10Q-27 -44 7 -34Q29 -29 21 8L26 25L11 21Z',hat==='knot'?hair:dye);
      if(hat==='knot'){o(12,-35,10,hair);p('M0 -31L23 -29M4 -27L20 -39',null,gold,2)}
    }
    p('M-13 -24L-17 -12L-21 -5L-17 -4L-14 5L-6 6L-7 14L9 17L10 -20Z',tan);
    p('M-16 -13L-20 -5L-17 -6L-12 -10L-8 -15Z','#ffc389',null);
    p('M-9 4L-3 -3L4 -7L1 7L-7 13Z','#924632',null);
    p('M-18 -19Q-24 -32 -5 -34C18 -39 25 -15 13 3L6 6L5 -6L-3 -7L-6 -21Q-9 -18 -18 -19',hair);
    o(3,-7,4.1,tan,ink,.9);o(3,-4,1.65,gold,null);
    p('M-16 -14L-8 -16M-16 -10L-12 -11M-17 1L-12 0',null,ink,1.55);
    if(i===0||i===2||i===10||i===11){
        p('M-17 -2L-10 -4L-8 0L3 -7L-1 4L-6 11L-15 12L-18 3L-12 1Z',hair);
        p('M-13 5L-12 10M-7 3L-8 8',null,'#e2ae7c',.65)
    }
    if(hat==='rail'||hat==='guard'){
      p('M-19 -22L-23 -31L-12 -36L18 -33L20 -21L8 -15Z',dye);
      p('M-15 -23L-32 -18L-30 -16L13 -18Z',dark);
      p('M-16 -24L12 -20',null,gold,2);o(-10,-28,3.4,gold);
      if(hat==='guard')p('M18 -26Q25 -3 17 4L9 2L7 -16Z',belt)
    }else if(hat==='wrap'||hat==='visor'){
      p('M-22 -19Q-21 -41 1 -36Q20 -34 19 -16L8 -15L4 -21Z',hat==='wrap'?dye:belt);
      p('M-18 -23L2 -30L15 -22M-12 -22L1 -26',null,hat==='wrap'?lit:gold,2.3);
      if(hat==='visor'){
        o(-16,-22,6.5,gold);o(-15,-22,4.6,'#22516b');o(-2,-20,6.5,gold);o(-2,-20,4.6,'#1a445c');
        p('M-18 -23L-14 -26M-4 -21L-1 -24',null,paper,1.4)
      }
    }else if(hat==='shawl'||hat==='hood'){
      p('M-23 7L-24 -19Q-15 -45 12 -33Q22 -25 18 -5L26 21L3 13L4 -11L-8 -24L-20 -16Z',dye);
      p('M-20 -18L-9 -26Q11 -15 5 6M-3 -30Q12 -21 10 -13',null,lit,2);
      p('M-7 -25L4 -11L4 -2',null,gold,1)
    }
    c.restore()
 }
 function costume(c,i,t){
    const [dye,lit,dark,belt,hair,hat]=coats[i];
    const p=(...a)=>shape(c,...a),o=(...a)=>orb(c,...a);
    if(i===5||i===7||i===12||i===3){
      // Hide apron, cross straps and reinforced stitching.
      const leather=i===7?'#0f423d':i===3?'#703648':'#753c30';
      p('M-14 -93L-9 -94L-8 -78L6 -77L14 -91L19 -88L10 -71L7 -60L24 -24L-2 -22L-8 -31L-10 -21L-26 -23L-17 -59Z',leather);
      p('M-18 -28L-9 -72L6 -70L18 -28L-4 -27Z',i===7?'#285459':'#a25335',null);
      p('M-22 -26L-14 -60L-11 -73M-5 -26L19 -27M-3 -29L16 -31M0 -48L8 -45L6 -42',null,'#ec995d',1);
      p('M-18 -63L11 -61L13 -54L-19 -54Z','#201831');
      for(const x of [-9,4])o(x,-74,1.8,gold,ink,.8);
      if(i===7){
        p('M-25 -81Q-15 -90 12 -83L23 -73L18 -52H-17L-22 -73Z','#a15b30');
        p('M-25 -80Q-3 -71 20 -79L16 -90L-18 -93Z','#d68748');
        p('M-22 -84Q2 -79 17 -84M13 -70L10 -56',null,'#f9cf8b',1.5);
        o(-6,-65,9,gold);o(-6,-65,6,'#1a263c');o(-6,-65,2,sea);
        p('M-15 -38L15 -38M-16 -35L16 -35',null,gold,2);
        p('M-17 -51L-25 -53L-28 -23H-18L-15 -34Z','#794a36');
      }else if(i===3){
        p('M-24 -48L-3 -47L-4 -36Q-9 -29 -25 -35Z','#4d2843');
        o(-5,-49,6,gold);o(-5,-49,4,ink);o(-5,-49,1.7,paper);
        p('M-2 -51Q8 -42 11 -56',null,gold,1);
      }else {
        p('M-21 -55L-6 -54L-10 -40L-22 -43ZM4 -55L21 -54L21 -41L5 -38Z','#3d2631');
        p('M-19 -51H-9M8 -52H19',null,gold,1);
        if(i===5)p('M-20 -86Q-28 -63 -9 -61T1 -83M-16 -88Q-25 -65 -10 -65T-2 -81',null,'#ffc272',2)
      }
    }else if(i===9||i===1||i===4||i===6){
      // Crossed silks catch the last light from the shop signs.
      p('M-19 -57L11 -54Q17 -34 35 -11L9 -6L-4 -14L-10 -8L-33 -10Q-25 -27 -19 -57Z',dye);
      p('M-14 -55L-4 -53L-21 -11L-29 -13ZM6 -53L20 -12L9 -10L4 -16L-1 -45Z',lit,null);
      p('M-9 -53L-15 -19L-4 -16L0 -13L6 -10L-1 -23L-7 -39L-5 -54Z',dark,null);
      p('M-30 -16L-12 -13L-5 -18L10 -11L29 -15M-2 -48L-8 -27L11 -13L26 -17',null,i===6?'#ac552e':gold,1.2);
      p('M-22 -64L19 -62L20 -50L-23 -53Z',belt);
      p('M-19 -61L11 -60M-22 -57L12 -55',null,'#ffe7af',1);
      o(-5,-59,5,'#803334');o(-5,-59,2,paper);
      if(i===9||i===4){
        p('M-14 -97Q-23 -94 -26 -79L-18 -60L-14 -57L-4 -83L8 -88L18 -84L10 -99Z',lit);
        p('M-22 -81L-16 -64L-12 -75L-19 -78Z',dark,null);
        p('M-22 -83L-16 -69L-12 -83L4 -91',null,gold,1);
      }
      for(const [x,y] of [[9,-24],[14,-19],[3,-29],[-21,-21]])o(x,y,1.4,i===6?'#ad4132':paper,null)
    }else if(i===8||i===2||i===11){
      p('M-21 -83L-7 -70L17 -88L14 -62L-19 -62Z',dark);
      p('M-20 -93L-12 -64L-3 -64L16 -91L-3 -84L-9 -72Z',lit);
      p('M-16 -85L-6 -78L-8 -63L-19 -66Z',belt);
      p('M-17 -55L-10 -49L2 -56L16 -51L27 -22L9 -17L-11 -34L-21 -23L-27 -26Z',dye);
      p('M-18 -53L-22 -32M-7 -50L-12 -37L3 -24L14 -22',null,lit,1.8);
      for(let j=0;j<3;j++)o(-6+j,-70+j*11,1.65,gold);
      p('M14 -86L-21 -57',null,ink,7);
      p('M14 -86L-21 -57',null,i===8?'#bf633d':'#99502d',4);
      p('M-17 -61L-9 -54L-17 -46L-26 -52Z',dark);
      o(-17,-54,1.6,gold);
      if(i===8)p('M-22 -90L-7 -88L-6 -73L-17 -78L-28 -74Z',gold)
    }else if(i===13){
      p('M-21 -92L11 -95L32 -31L14 -25L-16 -30L-30 -25Z',dye);
      p('M-18 -78L-12 -34L-24 -30ZM-4 -60L5 -73L10 -30L6 -30Z',lit,null);
      p('M-26 -38L-10 -32L21 -34M-20 -63L13 -66',null,dark,2);
      p('M-27 -92L13 -95L23 -84L-10 -75Z',belt);
      p('M-20 -89L-5 -81L13 -88',null,gold,1.5);
    }else{
      p('M-21 -85L-6 -91L-2 -77L21 -91L26 -67L-19 -64L-34 -72Z',dark);
      p('M-22 -81L-1 -73L17 -86L-10 -68L-29 -72Z',lit,null);
      p('M-20 -78L-6 -72L12 -80M-21 -73L-4 -69L10 -76',null,gold,1.2);
      p('M-18 -49H3L6 -39L-8 -30L-25 -37Z','#743a27');
      p('M-25 -41L-8 -39L3 -44',null,gold,1.4);o(-10,-39,2,gold);
    }
 }
 function painter(c,i,t=0,v=1,still=false){
    const [dye,lit,dark,belt,hair,hat,tool]=coats[i];
    const p=(...a)=>shape(c,...a),o=(...a)=>orb(c,...a);
    c.lineJoin=c.lineCap='round';
    p('M-20 -32L-23 -9L-32 -5L-32 0L-10 0L-8 -15L3 -32L4 0L27 0L27 -6L21 -10L21 -31Z','#31252e');
    p('M-19 -52L17 -48L21 -8L15 -8L7 -3H26V0H4L-1 -33L-8 -8L-15 -3L-15 0H-31Q-32 -6 -21 -8Z','#1b2236');
    p('M-14 -21L-17 -8L-28 -4L-12 -6M12 -19L16 -7L9 -4L21 -7',null,'#b87a49',1.4);
    c.save();c.translate(0,still?0:sin(2.6*t)*1.7);
    p('M-16 -89Q-28 -90 -35 -68L-45 -73L-52 -56L-33 -46L-11 -63Z',dye);
    p('M-38 -66L-46 -54L-40 -51L-32 -63Z',belt);
    c.save();c.translate(-46,-68);c.rotate(still?0:sin(2*t)*.11);trade(c,tool,t);o(0,0,5,'#d3946d');c.restore();
    p('M-35 -64L-45 -73L-50 -68L-41 -58Z','#995d48');
    p('M-23 -86L-7 -98L13 -95Q28 -88 23 -64L29 -23L5 -16L-5 -32L-12 -19L-28 -26L-18 -60Z',dark);
    p('M-13 -92L-4 -94L-15 -62L-24 -24L-29 -27L-20 -64L-24 -84Z',lit);
    p('M-15 -95L4 -84L15 -95L21 -75L9 -58L25 -27L8 -19L-5 -36L-13 -65Z',dye);
    p('M-11 -94L-4 -64L8 -92L-4 -83Z','#ffe1a5');
    p('M13 -95L-9 -57L-23 -26',null,lit,3);
    p('M12 -95L-11 -57L-24 -25M0 -32L9 -22L23 -27',null,gold,1.1);
    p('M-19 -65L19 -62L20 -52L-20 -56Z',belt);
    o(-9,-60,5,gold);o(-9,-60,2,ink);
    p('M5 -58L9 -33M11 -55L21 -33',null,ink,.9);
    p('M-6 -53L-7 -40L-16 -36L-21 -41L-19 -53Z','#67392e');o(-13,-47,1.4,gold);
    costume(c,i,t);
    portrait(c,i,t,still?-.03:.045*sin(t*3)-.14*sin(PI*v));
    p('M-20 -97L-4 -88L19 -95L20 -88L-8 -79Z',belt);
    p('M-16 -94L-5 -88L13 -91',null,gold,1.5);
    c.save();c.translate(15,-82);
    const wave=still?.15:v;
    c.rotate(-1.23*wave-.22*sin(3.7*i));
    p('M-11 3Q-7 -15 8 -5L16 25L-3 28Z',dye);
    p('M7 -1L11 21L5 16L-6 13',null,lit,2.5);
    c.translate(6,22);c.rotate(-.35+.56*cos(i*2.15)-wave*(1.63+.38*sin(t*7)));
    p('M-5 21L-6 30L-3 36L3 34L5 30L7 33L9 31L5 24L4 20Z','#f5b17e');
    p('M-9 0L-8 25L8 24L10 -1',dark);
    p('M-8 14H8V21H-8Z',belt);p('M-8 2L7 4M-7 21H8',null,gold,1.4);c.restore();
    c.restore()
 }
 function passenger(c,i,t,wave=0,poster=false){
    const mood=i===0||i===10;
    const [dye,lit,dark,belt,hair,hat]=coats[i];
    c.save();
    c.scale(i===13?.73:i===5||i===7?1.11:i===9||i===4||i===3?.9:1,
        i===13?.72:i===2||i===8?1.045:i===1||i===0||i===12?.94:1);
    if(mood)c.transform(1,0,.06,1,0,0);
    c.lineJoin=c.lineCap='round';
    const p=(...a)=>shape(c,...a);
    if(i===13||i===8||i===7||i===12||i===4||i===9){
      if(i===8||i===4||i===9||i===13){
        c.save();c.translate(13,-91);c.rotate(-.08+.06*sin(t*2.4));
        p('M-3 -3L10 4Q19 42 31 57L9 55L0 58Z',i===8||i===13?belt:dark);
        p('M6 4L13 44L24 55L17 44Z',i===13?'#ffe19a':lit,null);
        p('M13 33L25 52L14 50',null,gold,1);
        c.restore()
      }
      if(i===7||i===12){
        p('M10 -70L18 -95L31 -94L36 -89L33 -44L19 -39Z',dark);
        p('M25 -88L33 -89L31 -51L26 -57Z',lit,null);
        p('M21 -88L35 -85M27 -55L33 -54',null,gold,3);
        if(i===7)p('M28 -86Q36 -116 10 -113',null,ink,5)
      }
    }
    painter(c,i,t,wave,poster);
    c.restore()
 }
 function home(c,s,cam,t,reduce){
    const a=s.signal;
    if(!a?.done||!Number.isFinite(a.won))return;
    const age=s.time-a.won,x=max(a.x-26,min(a.x+a.w+32,a.litX+153)),y=a.y;
    if(abs(x-cam-640)>740)return;
    const v=min(1,max(0,(age-.13)*2.8));
    if(v<.001)return;
    const wave=min(1,max(0,(age-.68)*2.5))*min(1,max(0,(4.3-age)*1.3));
    c.save();c.translate(x,y-3);
    c.globalAlpha=v*.32;c.fillStyle=ink;c.beginPath();c.ellipse(0,0,31,5,0,0,PI*2);c.fill();
    glow(c,-4,-66,107,'#18b7cd');
    c.globalAlpha=v;
    if(v<1&&!reduce){c.beginPath();c.rect(-83,-202*v,157,208*v);c.clip()}
    c.scale(.88,.88);
    passenger(c,s.index,reduce?0:t,reduce?0:wave,false);
    if(!reduce&&age<2.8){
      c.globalAlpha*=Math.max(0,1-age*.355);
      for(let j=0;j<23;j++){
        const k=(age*.6+j*.1618)%1,x=sin(j*3.35+k)*53,y=-k*186;
        orb(c,x,y,1+sin(k*3),j%3?sea:gold,null)
      }
    }
    c.restore()
 }
 function stamp(page,i){
    const card=document.createElement('canvas');
    card.className='postmark';card.width=400;card.height=360;
    card.setAttribute('aria-hidden','true');
    const c=card.getContext('2d');
    const g=c.createLinearGradient(0,0,400,0);
    g.addColorStop(0,'#06132a00');g.addColorStop(.53,'#10152bcb');g.addColorStop(1,'#080e1efe');
    c.fillStyle=g;c.fillRect(0,0,400,360);c.translate(246,i===13?355:420);c.scale(2.55,2.55);
    passenger(c,i,0,0,true);page.append(card);
 }
 // The chapter's closing shot happens *on* its quay, before stepping
 // through the signal. Never hold back a player who is ready to leave.
 function depart(c,s,cam,t,reduce){
   if((s.index!==6&&s.index!==13)||!s.cleared||s.clearedAt==null)return;
   const u=s.time-s.clearedAt,night=s.index===13,gate=s.level.exit;
   if(u<.13||abs(gate.x-cam-640)>1300)return;
   const ramp=k=>{k=min(1,max(0,k));return k*k*(3-2*k)};
   const people=s.passengers||[],k=ramp((u-.15)/1.42);
   c.save();c.lineJoin='round';c.lineCap='round';
   if(night){
     // The sky is fixed to the camera, while the figures stand in world space.
     c.save();c.translate(cam+640,-(s.p.frameLift||0));
     const z=1/(s.p.frameScale||1);c.scale(z,z);c.translate(-640,0);
     const sx=603,sy=77;
     c.globalAlpha=k;
     const sky=c.createLinearGradient(0,0,0,474);
     sky.addColorStop(0,'#351e5f85');sky.addColorStop(.37,'#ffa14f61');sky.addColorStop(.77,'#ffbc540e');sky.addColorStop(1,'#ffa14400');
     c.fillStyle=sky;c.fillRect(0,0,1280,475);
     c.globalAlpha=k*.66;glow(c,sx,sy,412,'#ff8144');
     const sun=c.createLinearGradient(sx,-6,sx,165);
     sun.addColorStop(0,'#fffac2');sun.addColorStop(.56,'#ffdd76');sun.addColorStop(1,'#f78428');
     c.save();c.beginPath();c.arc(sx,sy,84,0,2*PI);c.clip();
     c.globalAlpha=k;c.fillStyle=sun;c.fillRect(sx-88,sy-87,176,178);
     c.fillStyle='#2c142a';c.beginPath();c.arc(sx+183*k,sy-26*k,84,0,2*PI);c.fill();
     for(let l=0;l<13;l++){
        c.fillStyle='#dd6a2259';c.fillRect(sx-90,sy+27+4.6*l,180,1+l*.13)
     }
     c.restore();
     c.globalAlpha=.8*k;glow(c,sx+70,sy-4,147,'#ffef9b');
     if(!reduce){
       c.globalAlpha=k*.2;orb(c,sx,sy,89+1.6*sin(2*t),null,paper,2);
       const g=c.createLinearGradient(125,0,1120,0);for(const [j,col] of [[0,'#fff4b000'],[.46,'#fff4b0'],[1,'#ff893000']])g.addColorStop(j,col);
       c.globalAlpha=k*.83;c.fillStyle=g;c.fillRect(125,sy-1,995,1.7)
     }
     c.restore()
   }
   c.translate(gate.x-1185,gate.y);
   const lights=s.manifestCount||0;
   if(!reduce){
     for(let i=0;i<47;i++){
       const t0=(((u-.28)*.27+i*.618)%1+1)%1,x=42+i*241%1157+t0*54,y=-16-t0*(180+120*sin(4.1*i));
       c.globalAlpha=sin(PI*t0)*k*.72;
       orb(c,x,y,1+i%3*.45,i%3?gold:paper,null)
     }
   }
   // Each separate red signal lights a lamp and sends up a paper wish.
   for(let i=0;i<lights;i++){
     const f=ramp((u-.21-i*.17)*1.06);
     if(f<=0)continue;
     const x=272+i*314+(reduce?0:sin(i*4+t)*7),y=-145-(139+(i===1?43:0))*f;
     c.save();c.globalAlpha=f;c.translate(x,y);
     glow(c,0,0,70,'#ff9434');c.rotate(reduce?0:.07*sin(t+i*3));
     shape(c,'M-17 -21Q-1 -27 17 -21L14 14Q13 22 0 24Q-13 22 -14 14Z','#ec6224','#ae3721',1.4);
     shape(c,'M-11 -21L-8 16L0 20L9 16L11 -21Z','#ffc66d',null);
     shape(c,'M-14 -18H13M-12 11L0 16L12 11M-3 -16V13M5 -17V11',null,'#d6512a',1);
     shape(c,'M0 7L-7 -4L-2 -1L0 -9L3 -1L7 -4Z','#ffefbe',null);
     orb(c,0,21,3,paper,null);
     c.restore()
   }
   if(people.length){
     for(let j=0;j<people.length;j++){
       const id=people[j],x=constantSpot(j),side=x<630?-1:1;
       const f=ramp((u-.19-.099*j)*1.79);
       if(!f)continue;
       c.save();c.translate(x,-8);
       const z=.69+cos(id*4.6)*.03;
       c.globalAlpha=f*.81;glow(c,0,-47,94,night?'#ffc569':'#63e8e0');
       c.globalAlpha=f*.53;orb(c,0,-24,24,'#071532',null);
       c.globalAlpha=f;
       if(f<1&&!reduce){c.beginPath();c.rect(-72,-119*f,144,140*f);c.clip()}
       c.scale(side*z,z);passenger(c,id,reduce?0:t+.5*id,reduce?0:ramp((u-.58-.116*j)*2)*(1-.5*ramp(u-3)),false);
       c.restore()
     }
   }
   c.restore()
 }
 function constantSpot(j){return [262,988,362,887,162,1088,462][j]}
 // The chapter's closing shot happens *on* its quay, before stepping
 // through the signal. Never hold back a player who is ready to leave.
 function depart(c,s,cam,t,reduce){
   if((s.index!==6&&s.index!==13)||!s.cleared||s.clearedAt==null)return;
   const u=s.time-s.clearedAt,night=s.index===13,gate=s.level.exit;
   if(u<.13||abs(gate.x-cam-640)>1300)return;
   const ramp=k=>{k=min(1,max(0,k));return k*k*(3-2*k)};
   const people=s.passengers||[],k=ramp((u-.15)/1.42);
   c.save();c.lineJoin='round';c.lineCap='round';
   if(night){
     // The sky is fixed to the camera, while the figures stand in world space.
     c.save();c.translate(cam+640,-(s.p.frameLift||0));
     const z=1/(s.p.frameScale||1);c.scale(z,z);c.translate(-640,0);
     const sx=603,sy=77;
     c.globalAlpha=k;
     const sky=c.createLinearGradient(0,0,0,474);
     sky.addColorStop(0,'#351e5f85');sky.addColorStop(.37,'#ffa14f61');sky.addColorStop(.77,'#ffbc540e');sky.addColorStop(1,'#ffa14400');
     c.fillStyle=sky;c.fillRect(0,0,1280,475);
     c.globalAlpha=k*.66;glow(c,sx,sy,412,'#ff8144');
     const sun=c.createLinearGradient(sx,-6,sx,165);
     sun.addColorStop(0,'#fffac2');sun.addColorStop(.56,'#ffdd76');sun.addColorStop(1,'#f78428');
     c.save();c.beginPath();c.arc(sx,sy,84,0,2*PI);c.clip();
     c.globalAlpha=k;c.fillStyle=sun;c.fillRect(sx-91,sy-91,182,182);
     c.fillStyle='#2c142a';c.beginPath();c.arc(sx+183*k,sy-26*k,84,0,2*PI);c.fill();
     for(let l=0;l<13;l++){
        c.fillStyle='#dd6a2259';c.fillRect(sx-90,sy+27+4.6*l,180,1+l*.13)
     }
     c.restore();
     c.globalAlpha=.8*k;glow(c,sx+70,sy-4,147,'#ffef9b');
     if(!reduce){
       c.globalAlpha=k*.2;orb(c,sx,sy,89+1.6*sin(2*t),null,paper,2);
       const g=c.createLinearGradient(125,0,1120,0);for(const [j,col] of [[0,'#fff4b000'],[.46,'#fff4b0'],[1,'#ff893000']])g.addColorStop(j,col);
       c.globalAlpha=k*.83;c.fillStyle=g;c.fillRect(125,sy-1,995,1.7)
     }
     c.restore()
   }
   c.translate(gate.x-1185,gate.y);
   const lights=s.manifestCount||0;
   if(!reduce){
     for(let i=0;i<47;i++){
       const t0=(((u-.28)*.27+i*.618)%1+1)%1,x=42+i*241%1157+t0*54,y=-16-t0*(180+120*sin(4.1*i));
       c.globalAlpha=sin(PI*t0)*k*.72;
       orb(c,x,y,1+i%3*.45,i%3?gold:paper,null)
     }
   }
   // Each separate red signal lights a lamp and sends up a paper wish.
   for(let i=0;i<lights;i++){
     const f=ramp((u-.21-i*.17)*1.06);
     if(f<=0)continue;
     const x=272+i*314+(reduce?0:sin(i*4+t)*7),y=-145-(139+(i===1?43:0))*f;
     c.save();c.globalAlpha=f;c.translate(x,y);
     glow(c,0,0,70,'#ff9434');c.rotate(reduce?0:.07*sin(t+i*3));
     shape(c,'M-17 -21Q-1 -27 17 -21L14 14Q13 22 0 24Q-13 22 -14 14Z','#ec6224','#ae3721',1.4);
     shape(c,'M-11 -21L-8 16L0 20L9 16L11 -21Z','#ffc66d',null);
     shape(c,'M-14 -18H13M-12 11L0 16L12 11M-3 -16V13M5 -17V11',null,'#d6512a',1);
     shape(c,'M0 7L-7 -4L-2 -1L0 -9L3 -1L7 -4Z','#ffefbe',null);
     orb(c,0,21,3,paper,null);
     c.restore()
   }
   if(people.length){
     for(let j=0;j<people.length;j++){
       const id=people[j],x=constantSpot(j),side=x<630?-1:1;
       const f=ramp((u-.19-.099*j)*1.79);
       if(!f)continue;
       c.save();c.translate(x,-8);
       const z=.69+cos(id*4.6)*.03;
       c.globalAlpha=f*.81;glow(c,0,-47,94,night?'#ffc569':'#63e8e0');
       c.globalAlpha=f*.53;orb(c,0,-24,24,'#071532',null);
       c.globalAlpha=f;
       if(f<1&&!reduce){c.beginPath();c.rect(-72,-119*f,144,140*f);c.clip()}
       c.scale(side*z,z);passenger(c,id,reduce?0:t+.5*id,reduce?0:ramp((u-.58-.116*j)*2)*(1-.5*ramp(u-3)),false);
       c.restore()
     }
   }
   c.restore()
 }
 function constantSpot(j){return [255,1019,355,925,155,1118,455][j]}
 window.RainFolk={painter:passenger,home,stamp,depart};
})();
