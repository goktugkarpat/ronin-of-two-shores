// Rain District — the ronin is articulated in local screen units with the origin at his feet.
(() => {
  'use strict';
  // No pixel readbacks here. Let the browser accelerate the entire pose,
  // shadow and world pipeline together, including on Windows Chromium.
  window.RainPaintOptions={willReadFrequently:false};
  const head = new Image(), cloth = new Image();
  const ready = Promise.all([head,cloth].map((part,i) => new Promise((resolve,reject) => {
    part.onload = resolve;
    part.onerror = () => reject(new Error('Could not load the ronin artwork.'));
    const file='hero-'+(i?'cloth':'head')+'.webp';
    part.src = window.RainTextures?.[file] || new URL('art/'+file,document.currentScript.src).href;
  })));
  const {sin, cos, abs, min, max, hypot, atan2, PI} = Math;
  const TAU = 2 * PI;
  const clamp = n => min(1, max(0, n));
  const mix = (a,b,k) => a + (b-a)*k;
  function smooth(t) {
    t = clamp(t);
    return t*t*(3-2*t);
  }
  const ink = '#0b0f1e';
  const gold = '#edac55';
  const paths = new Map();
  // A broad crosswind with a shorter crest. Different pieces sample the
  // same gust with a delay proportional to their distance from the knot.
  const gust = t => .45+.31*sin(1.83*t+.47*sin(.94*t))+.17*sin(3.7*t-.71)+.07*cos(6.1*t);

  // Only the fixed local silhouettes are cached. The cloth is rebuilt for the current pose.
  function shape(ctx, description, fill, stroke, width=1) {
    let path = paths.get(description);
    if (!path) {
      path = new Path2D(description);
      paths.set(description,path);
    }
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(path); }
  }
  function line(ctx,x,y,u,v,color,width=1) {
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v);
    ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
  }
  function dot(ctx,x,y,r,color) {
    ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fillStyle=color; ctx.fill();
  }
  function segment(ctx,from,to,length) {
    const x=to.x-from.x, y=to.y-from.y;
    ctx.save();
    ctx.translate(from.x,from.y);
    ctx.rotate(atan2(-x,y));
    ctx.scale(1,hypot(x,y)/length);
  }
  // Soften elbow and knee extension over the last few units of reach.
  // A straight chain otherwise hits a square-root cusp and snaps backwards.
  function joint(root,end,a,b,side) {
    const dx=end.x-root.x, dy=end.y-root.y;
    const d=max(.01,hypot(dx,dy)), total=a+b, soft=total*.067;
    const reach=d<=total-soft ? d : total-soft*Math.exp(-(d-total+soft)/soft);
    const fraction=.5+(a*a-b*b)/(2*max(13*13,reach*reach));
    const flex=side*Math.sqrt(max(0,a*a-(reach*fraction)**2))*smooth(d/14)/d;
    return {x:root.x+dx*fraction+dy*flex, y:root.y+dy*fraction-dx*flex};
  }
  // The planted toe is the pivot as the heel leaves the street. Flex the
  // front of the shoe independently, keeping its last contact in deck space.
  function ankle(sole){
    const r=sole.rot, lift=floorOf(r)-sole.y;
    const press=1-smooth(lift/15);
    const bend=r>0?r*(.085+.712*press):r*(.139-.087*press);
    const tip=r-bend, c=cos(r),s=sin(r),tc=cos(tip),ts=sin(tip);
    const dx=10*c-4.2*s+6.6*tc-3.5*ts;
    const dy=10*s+4.2*c+6.6*ts+3.5*tc;
    const x=sole.x+press*(r>0?16.6-dx:-6.1*(1-c)+7.7*s);
    const y=sole.y+(r>0?press*(16.6*s+7.7*c-dy):0);
    return {x,y,rot:r,ball:{x:x+10*c-4.2*s,y:y+10*s+4.2*c},toe:{x:x+dx,y:y+dy},tip};
  }
  // The divided skirt is baked with its embroidery at the resolution of the
  // painting, so each leg is one stamp however rich the silk is.
  let skirtCache=null;
  const skirts={
    get near(){return (skirtCache||=bakeSkirts()).near},
    get far(){return (skirtCache||=bakeSkirts()).far}
  };
  function bakeSkirts(){
    const base=c=>c.drawImage(cloth,263,123,273,396,-20.7,-7,40.6,62);
    return {near:embroidery(-22,-8,44,64,c=>{
      base(c);
      c.save();c.globalAlpha*=.75;tide(c);c.restore();
      // Indigo pleats are silk on the outer edge and matte on the inside.
      shape(c,'M-9 1 L-15 46 -10 48 -5 6Z M1 12 L-3 50 1 51Z','#3e4d749e');
      shape(c,'M0 10 L3 49 6 47 4 28Z M7 22 L10 32 17 31Z','#080d21aa');
      shape(c,'M-15 47 Q-12 29 -5 1 M-9 49 L-6 35 M11 32 L16 30',null,'#d6a570ad',.73);
      shape(c,'M-16 44 Q-5 51 7 46 M-15 42 Q-11 45 -7 45',null,'#c88245b3',.85);
      shape(c,'M-12 46 L-9 44 -7 48 -6 45 -3 49 M6 46 L8 43 L11 43',null,'#f7c573c4',.77);
      shape(c,'M11 31 Q13 28 17 30 M6 34 Q8 38 11 39',null,'#839fcdd9',.77);
    },8),far:embroidery(-22,-8,44,64,c=>{
      base(c);
      shape(c,'M-8 0 L7 0 L17 30 10 45 Q7 53 -18 46Z','#03091c62');
      shape(c,'M-16 44 Q-8 49 5 47 M12 30 L16 29',null,'#b6936ea0',.9);
    },8)};
  }
  // Lay the baked skirt along the thigh, over the knee and down the shin.
  // Slices fan out on the cap and crowd in the hollow, as real pleats do.
  function drape(ctx,tile,hip,thigh,stretch,bend,slack){
    const k=tile.height/64,from=26,to=47,n=12,dv=(to-from)/n;
    let x=hip.x,y=hip.y,a=thigh;
    const go=d=>{x-=sin(a)*d;y+=cos(a)*d};
    const strip=(v,h,grow,wide)=>{
      ctx.save();ctx.translate(x,y);ctx.rotate(a);
      ctx.drawImage(tile,0,(v+8)*k,tile.width,h*k,-22*wide,-grow,44*wide,h*stretch+2*grow);ctx.restore();
    };
    x+=sin(a)*8*stretch;y-=cos(a)*8*stretch;strip(-8,from+8+.5,0,1);go((from+8)*stretch);
    for(let i=0;i<n;i++){
      const u=(i+.5)/n,turn=bend/n;a+=turn;
      strip(from+i*dv,dv,.35+abs(turn)*11,1-.2*slack*u);go(dv*stretch);
    }
    strip(to,56-to,.3,1-.2*slack);
  }
  function leg(ctx,hip,sole,near,ground,turn,stance) {
    const foot=ankle(sole);
    // The loaded boot pivots around the same deck point. Foreshorten the
    // instep as it turns towards camera. The knee follows the plane swept by
    // the thigh, rather than snapping when the side profile swaps.
    const front=turn, side=1-.985*front;
    if(front){
      foot.x=mix(sole.x,foot.x,side);
      foot.ball.x=mix(sole.x,foot.ball.x,side);
      foot.toe.x=mix(sole.x,foot.toe.x,side);
    }
    const knee=joint(hip,foot,42,39,side);
    if(front){
      knee.x+=(near?-6.4:6.4)*front*stance;
      knee.y-=4.5*front;
    }
    // On the low moving stance the knee and the cloth fold toward
    // the surface. Keep a soft clearance for the knee pad, then gather
    // the hem along the thigh without moving the planted foot.
    if(ground&&knee.y>-19)knee.y=-12.5-6.5*Math.exp(-(knee.y+19)/6.5);
    // Overlap the shoe, shin and divided skirt at their sewn cuffs.
    segment(ctx,knee,foot,39);
    ctx.drawImage(cloth,544,121,157,306,-9.6,-6,19.7,48);
    if(near){
      shape(ctx,'M-6 11 Q-2 15 6 15 M-6 22 Q0 20 5 17 M-5 28 L5 24',null,'#ad7144',.74);
      shape(ctx,'M6 15 L5 22 M5 26 L5 32',null,'#88b8ddab',.77);
    }else shape(ctx,'M-7 3 L6 0 4 38 -5 38Z','#04071b4d');
    ctx.globalAlpha*=near?1:.84;greave(ctx);
    ctx.restore();
    ctx.save();ctx.translate(foot.x,foot.y);if(front)ctx.scale(side,1);ctx.rotate(foot.rot);
    ctx.drawImage(cloth,548,366,164,171,-8.2,-10.1,19.44,20.3);
    shape(ctx,'M-6 6.7 L4 7 L10.2 6.4',null,near?'#c58c57':'#936c56',1);
    ctx.restore();
    ctx.save();ctx.translate(foot.ball.x,foot.ball.y);if(front)ctx.scale(side,1);ctx.rotate(foot.tip);
    ctx.drawImage(cloth,690,366,101,171,-1.37,-14.3,11.97,20.3);
    shape(ctx,'M-.7 2.2 L4 2.2 Q9 1.9 9 -1',null,near?'#ce9764':'#936c56',1);
    shape(ctx,'M-1 -3.2 Q3 -4.3 6 -2.2',null,'#81bde9ac',.78);
    ctx.restore();
    if(front){
      ctx.save();ctx.translate(foot.x,Math.max(foot.toe.y,foot.y+7.7*cos(foot.rot)-6.1*sin(foot.rot)));
      ctx.scale(front,1);
      shape(ctx,'M-6 -14 Q-8 -7 -7 -3 Q-6 0 0 0 Q6 0 7 -3 Q7 -8 5 -14Z',near?'#192338':'#101528','#090d19',1);
      shape(ctx,'M-6 -6 Q-5 -9 3 -8 L6 -5 Q3 -3 -5 -4Z',near?'#283655':'#1c243f');
      shape(ctx,'M-6 -10 Q-4 -9 -4 -8 L-5 -4 L-3 -2 L-6 -2Z M6 -10 L5 -4 4 -2 6 -3Z','#976442');
      shape(ctx,'M-5 -7 Q-3 -9 2 -8 M-4 -12 L5 -10 M-3 -4 Q0 -3 4 -5',null,'#7194bc',.76);
      shape(ctx,'M-5 -14 L4 -12 M-5 -12 L5 -14 M-4 -10 L4 -11',null,near?'#cb9c73':'#735047',.86);
      shape(ctx,'M-6 -3 Q-1 -1 6 -3 M-4 -11 L3 -12',null,near?'#c99364':'#966947',1);
      ctx.restore();
    }
    if(ground&&floorOf(sole.rot)-sole.y<.1){
      // A fine dark welt keeps the contact readable on bright roof tiles.
      const a=smooth(max(0,-sole.rot)/.18),d=smooth(max(0,sole.rot)/.61);
      line(ctx,sole.x+mix(-5.7+19*d,-5.7,front),-.56,sole.x+mix(16.67-18*a,5.7,front),-.56,'#120b18dc',1.16);
      line(ctx,sole.x+mix(-4+18*d,-4,front),-1.39,sole.x+mix(16.2-18*a,4,front),-1.39,'#cc87577a',.76);
    }
    let hemScale=1;
    if(ground&&knee.y>-25&&knee.y>hip.y+3) {
      const rx=knee.x-hip.x,ry=knee.y-hip.y;
      const room=-hip.y-1.88-18.5*abs(rx)/hypot(rx,ry);
      const hem=ry*53/42;
      if(room<hem+3)hemScale=max(.68,1-(hem+3-room)*smooth((hem+3-room)/3)/hem);
    }
    const shade=near?0:smooth((front-.12)/.72),skirt=near||shade>=1?skirts.near:skirts.far;
    // Past a right angle the silk can no longer stand off the knee like a
    // pipe. It breaks over the cap, slides down the shin and gathers there.
    const thigh=atan2(hip.x-knee.x,knee.y-hip.y),shin=atan2(knee.x-foot.x,foot.y-knee.y);
    const bend=atan2(sin(shin-thigh),cos(shin-thigh)),slack=smooth((abs(bend)-.7)/.8)*side;
    if(slack>.02&&hemScale===1&&skirt.tile&&!(shade>0&&shade<1))drape(ctx,skirt.tile,hip,thigh,hypot(knee.x-hip.x,knee.y-hip.y)/42,bend*.86*slack,slack);
    else {
      segment(ctx,hip,knee,42);
      if(hemScale<1)ctx.scale(1,hemScale);
      if(shade>0&&shade<1){
        skirts.far(ctx);
        ctx.save();ctx.globalAlpha*=shade;skirts.near(ctx);ctx.restore();
      }else skirt(ctx);
      ctx.restore();
    }
    return {hip,knee,ankle:foot,ball:foot.ball,toe:foot.toe,hemScale};
  }
  // Lacquered saya. The mouth, the guard, and the two hands share an anchor.
  function sheath(ctx,m,turn=0,coil=0) {
    ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.a);
    if(turn>0)ctx.scale(m.profile||(1-.66*turn-.246*smooth((turn-.67)/.32)),1);
    shape(ctx,'M.8 -3.6 Q-45 -4 -90 3 L-91 9 Q-46 2 1 3.5Z','#141529','#040712',1.25);
    shape(ctx,'M-2 -2.1 Q-43 -3.8 -88 4 M-75 4 L-82 5',null,'#5d607e',1.05);
    shape(ctx,'M-36 -1.7 Q-57 -1.3 -81 2.1 M-23 -2.6 L-6 -2.1',null,'#8fbee5cb',.75);
    shape(ctx,'M-90 3 L-90 8 M-85 2.7 L-84.5 8 M-32 -3 L-32 3 M-28 -3 L-28 3',null,'#bd8a4e',1.44);
    shape(ctx,'M-83 5 Q-67 7 -58 1.1 L-63 4 Q-60 4.5 -57 3 L-60 5 M-79 4 L-74 6',null,'#d79e5e',.72);
    shape(ctx,'M-48 1 L-44 -.6 -39 1 -44 2.5Z','#7f4829','#f0bb70',.65);
    dot(ctx,-44,.9,.79,'#ffdb8b');
    shape(ctx,'M-26 -2.6 L-17 -3 L-18 3 L-26 3Z','#6c1522','#110f20',.6);
    shape(ctx,'M-25 -2.2 L-22 2 L-20 -2.3 L-18 2 M-82 4 L-73 3',null,'#eca554',.9);

    shape(ctx,'M-51 -1L-50 4M-48 -1L-47 4M-13 -3L-13 3M-8 -3L-8 3',null,'#99222a',1.58);
    shape(ctx,'M-3 -4.4 L.9 -4.1 L1 4 L-3 4.4Z','#996037','#180e19',1.2);
    conduit(ctx);
    if(coil>.005){
      ctx.save();ctx.globalAlpha*=coil;
      shape(ctx,'M-79 3Q-41 -1 -9 -.2 L-12 .7Q-57 2 -79 3Z','#fff6cc');
      shape(ctx,'M-12 0L-2 -2 0 -10 2 -2 13 0 2 2 0 10 -2 2Z','#48ffff74');
      shape(ctx,'M-7 0L-1.2 -1 0 -7 1 -1 8 0 1 1 0 7 -1.2 1Z','#ecffff');
      ctx.restore();
    }
    line(ctx,-.4,-3.4,-.4,3.3,'#ffd887',1.3);
    if(m.profile&&m.profile<.86){
      ctx.scale(1/m.profile,1);
      // The round throat end and lashing show as the saya points away.
      const rim=smooth((.86-m.profile)/.55);
      dot(ctx,-.9,0,4.4*rim,'#361d24');dot(ctx,-.9,0,3.7*rim,'#d39a52');
      dot(ctx,-.9,0,2.6*rim,'#0c1a2d');
      dot(ctx,-1.81,-1.6,1.18*rim,'#ffe1a0');
    }
    ctx.restore();
  }
  // Keep each part of the chest piece on its own bony attachment. The
  // overlapping seams open on extension and close into the bend.
  function torso(ctx,b,t,spine) {
    const {turn,run,air,torque,peel}=b;
    const {lumbar,ribs,sternum,baseAngle,beltAngle,ribAngle,chestAngle}=spine;
    const spin=turn*.41+b.twist*.58;
    const width=48+6.3*abs(spin)-4.1*peel;
    const wrap=7.7*spin;
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(baseAngle-.07*torque);
    ctx.drawImage(cloth,12,301,248,179,-24,-19.42,48,33.42);
    ctx.restore();
    ctx.save();ctx.translate(lumbar.x,lumbar.y);ctx.rotate(beltAngle);
    ctx.drawImage(cloth,12,239,248,91,-24,-19.2,48,17);
    ctx.restore();
    ctx.save();ctx.translate(ribs.x,ribs.y);ctx.rotate(ribAngle);
    ctx.drawImage(cloth,12,211,248,118,-width*.5,-14.3,width,22.1);
    ctx.restore();
    ctx.save();ctx.translate(sternum.x,sternum.y);ctx.rotate(chestAngle);
    shape(ctx,'M-8 -12 L-8 -21 L7 -21 L10 -7 L0 0Z','#8b4630','#251221',1.1);
    ctx.drawImage(cloth,12,106,248,143,-width*.5,-20.4,width,26.8);
    ctx.translate(0,18.6);
    // Only the cloth that faces the street catches the cold reflection.
    // As the arm crosses the sternum the glint follows the rolled seam.
    ctx.save();ctx.translate(-.32*wrap,0);
    shape(ctx,'M0 -28 Q10 -18 13 -8 L16 -18 9 -28Z','#778bb23d');
    shape(ctx,'M12 -21 Q9 -9 -6 1 M12 -15 Q15 -12 12 -8 M18 -6 Q10 -5 7 -2',null,'#deb26fbb',.88);
    ctx.restore();
    if(peel>.001){
      ctx.save();ctx.globalAlpha*=peel;
      ctx.beginPath();ctx.moveTo(10-wrap,-31);
      ctx.quadraticCurveTo(11-wrap*.17,-19,-12+wrap*.36,1.4);
      ctx.lineTo(-5+wrap*.36,2);
      ctx.quadraticCurveTo(16,-19,15-wrap,-26);
      ctx.fillStyle='#101a38df';ctx.fill();
      ctx.beginPath();ctx.moveTo(10-wrap,-30);
      ctx.quadraticCurveTo(11-wrap*.17,-19,-12+wrap*.36,1.4);
      ctx.strokeStyle='#e4a867';ctx.lineWidth=1.41;ctx.stroke();
      ctx.beginPath();ctx.moveTo(12-wrap,-28);
      ctx.quadraticCurveTo(13-wrap*.17,-18,-8+wrap*.36,.62);
      ctx.strokeStyle='#6680a8';ctx.lineWidth=.86;ctx.stroke();
      ctx.translate(1.9+wrap*.72,-7.4);
      ctx.rotate(.36*spin);
      shape(ctx,'M-11 4 Q1 2 8 -4 L6 2 Q-2 5 -11 4 M-5 4 L8 1 7 4Z','#040a2673');
      shape(ctx,'M-11 5 Q-3 4 6 0 M-4 6 L5 4',null,'#8aafdeca',.82);
      ctx.restore();
    }
    ctx.restore();
    ctx.save();ctx.translate(ribs.x,ribs.y);ctx.rotate(ribAngle);ctx.scale(width/48,1);
    cuirass(ctx);ctx.restore();

    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(baseAngle*.48+b.hipRoll-.038*torque);
    shape(ctx,'M-12 -13 Q-.5 -17 13 -12 M-4 -15 L-1 -11 2 -15 5 -11 8 -14',null,'#e4b66c8c',.8);
    ctx.drawImage(cloth,44,346,204,77,-21.5,-12,43,16);
    shape(ctx,'M-18 -9 Q1 -5 18 -9 L17 -4 Q2 0 -18 -4Z','#811333','#330e1c',.8);
    shape(ctx,'M-16 -8 Q1 -4 16 -8',null,'#f24c42',1);
    ctx.translate(4+2*turn-5.6*torque,-.8);
    ctx.rotate(.12*sin(t*5)+run*(.69+.16*sin(11*t))+air*.28+b.tie);
    ctx.drawImage(cloth,117,418,97,158,-9.4,-5,19.8,31);
    tassel(ctx);
    ctx.restore();
  }
  // Silk moves every frame, but the individual embroidered motifs do not.
  // Rasterize those small local designs once at sixfold resolution.
  function embroidery(x,y,w,h,paint,fine=6){
    if(typeof document==='undefined')return paint;
    const tile=document.createElement('canvas');
    tile.width=w*fine;tile.height=h*fine;
    const ink=tile.getContext('2d',window.RainPaintOptions);
    if(!ink)return paint;
    ink.lineJoin=ink.lineCap='round';
    ink.scale(fine,fine);ink.translate(-x,-y);paint(ink);
    return Object.assign(ctx=>ctx.drawImage(tile,x,y,w,h),{tile});
  }
  // Each embroidered patch moves with a specific fold. Matte shadows separate the threads.
  // Baked in bone-local coordinates so the etched details follow the rig.
  const cuirass=embroidery(-20,-14,42,26,c=>{
    for(let j=0;j<3;j++){
      c.save();c.translate(0,-11+j*6.3);c.scale(1-j*.04,1);
      shape(c,'M-17 0 Q1 4 19 -1 L18 6 Q4 11 -17 7Z','#111b2d','#030918',1.4);
      shape(c,'M-16 1 Q0 6 18 0 L17 2 Q0 7 -16 3Z','#425578');
      shape(c,'M-16 0 Q0 4 18 -1 M14 1 L14 6',null,'#d69b4d',.96);
      for(const x of [-12,-7,3,9,16]){
        const y=4.8-x*x*.008;
        line(c,x,y-1,x,y+1,'#bd693a',1.6);dot(c,x,y-.7,.67,'#ffe1a0')
      }
      c.restore();
    }
  });
  const greave=embroidery(-11,-5,22,45,c=>{
    shape(c,'M-7 1 L-1 -3 8 2 6 15 4 32 -5 34 -7 21Z','#090e1d','#050819',1.2);
    shape(c,'M-6 4 L0 9 6 4 4 14 0 20 -6 16Z','#36415a','#aa7548',.85);
    shape(c,'M-5 17 L0 21 4 16 3 26 0 30 -4 28Z','#1c2538','#62718a',.8);
    const trace='M5 6 L3 13 0 18 M-4 11 L-2 15 M0 22 L-1 27 M-4 32 L3 30';
    shape(c,trace,null,'#ff172e66',3.6);shape(c,trace,null,'#ff3426',1.85);
    shape(c,'M4 7 L3 12 M0 22 L-.6 25 M0 31 L3 30',null,'#ffbe72',.85);
  });
  const gauntlet=embroidery(-9,-5,18,31,c=>{
    shape(c,'M-6 -1 L1 -3 7 1 6 9 4 21 -4 22 -7 7Z','#101725','#050715',1.2);
    shape(c,'M-6 0 L-1 -1 -2 8 0 17 -4 13Z M1 -1 L6 1 4 11 2 14Z','#52697b','#ca9053',.7);
    shape(c,'M-6 15 L-1 18 5 15 4 21 -4 22Z','#203549','#c38a55',.85);
    const trace='M-4 3 L-4 8 -1 15 M3 3 L2 10 1 13 M-3 19 L2 18';
    shape(c,trace,null,'#00d7ff66',3.8);shape(c,trace,null,'#01e7ff',1.8);
    shape(c,'M-4 4 L-4 8 -2 12 M3 4 L2 9',null,'#c9ffff',.86);
    dot(c,0,1,2.2,'#192333');dot(c,0,1,1.25,'#8affff');
  });
  const conduit=embroidery(-91,-6,88,17,c=>{
    shape(c,'M-84 3 Q-63 .4 -52 -.6 L-52 3 Q-66 4 -84 7Z M-41 -1 L-33 -2 -33 2 -41 3Z','#02405a');
    const rail='M-84 5 L-74 4 -70 2 -66 4 -61 1 -56 2 -53 1 M-78 4 L-74 6 -67 2 -63 4 -57 1 M-41 1 L-34 0 M-17 0 L-4 0';
    shape(c,rail,null,'#00bedd73',3.3);shape(c,rail,null,'#49ffff',1.12);
    for(const x of [-71,-62,-54])dot(c,x,1+(-54-x)*.15,1.03,'#d5ffff');
  });
  const temple=embroidery(-8,-16,19,15,c=>{
    shape(c,'M-4 -12 L1 -13 3 -10 1 -7 5 -4 1 -5 -3 -8Z','#17263a','#884434',.56);
    const circuit='M-2 -11 L1 -10 0 -7 3 -5 M4 -9.7 L8 -9.2';
    shape(c,circuit,null,'#14eaff66',3.2);shape(c,circuit,null,'#3deaff',1.1);
    dot(c,6.8,-9.35,.92,'#e2ffff');dot(c,-2,-11,.94,'#75ffff');
  });
  const tide=embroidery(-17,11,32,38,c=>{
    shape(c,'M-14 42Q-6 41 -6 32C-4 23 6 24 7 30Q4 27 2 31Q9 26 11 36Q6 33 5 37Q0 45 -4 46Z','#10223f');
    const strokes='M-15 41Q-9 42 -7 34Q-4 22 4 26Q7 27 7 30L4 28L4 30Q-1 28 -1 35Q1 32 4 32Q10 31 11 36L7 34L8 36Q4 34 2 39Q1 42 7 40 M-11 44Q-5 41 -5 35Q-4 30 -2 29M-6 44Q-1 42 0 38Q2 34 4 35M-13 38Q-10 37 -9 31';
    shape(c,strokes,null,'#0a1121',1.85);shape(c,strokes,null,'#81adbe',.87);
    shape(c,'M-8 40 C-3 36 -7 29 2 26 M-3 44 Q1 42 2 39 Q3 36 6 35 M-12 44L-9 45 M-7 27Q-5 25 -5 22',null,'#edbe78',.94);
    shape(c,'M-6 18Q-1 21 0 24Q2 17 9 15L4 20L0 25L-4 21Z','#e7bc75');
    for(const [x,y,r] of [[-10,29,.9],[-3,22,.62],[4,23,.9],[8,27,.74],[1,31,.6],[-10,40,.55],[6,38,.68]])dot(c,x,y,r,'#ffe4af');
    shape(c,'M-14 41L-9 12M-11 31L-8 19M9 28L7 14',null,'#d18b5299',.64);
  });
  const tassel=embroidery(-9,-4,18,31,c=>{
    shape(c,'M-5 0L5 0L5 8L-5 8Z','#331926','#cd9046',1);
    shape(c,'M-4 1L4 7 M4 1L-4 7 M-4 4H4',null,'#edb95d',.8);
    shape(c,'M-6 9Q0 6 6 9L4 14L1 12L0 22L-2 12L-6 16Z','#af2425','#4e0e22',.9);
    shape(c,'M-4 10L-3 13M-1 10L0 17M2 10L3 12',null,'#ff7841',.84);
    dot(c,0,4,2.2,'#c18a42');dot(c,0,4,1.25,'#156476');dot(c,-.35,3.6,.51,'#b4f7db');
  });
  const lacquer=embroidery(-8,0,16,21,c=>{
    for(let i=0;i<3;i++){
      c.save();c.translate(0,4.5+i*4.3);
      shape(c,'M-6 -1Q0 2 6 -2L5 3Q0 6 -6 3Z',i===1?'#273855':'#182339','#080e1c',.98);
      shape(c,'M-6 2Q-1 5 5 2M-4 0L-3 3M3 0V3',null,'#dc944b',.88);
      shape(c,'M-2 1L1 2M-4 2L-2 3',null,'#ffe4a6',.61);
      dot(c,0,2,1,'#b2352e');c.restore();
    }
  });
  const flower=embroidery(-12,-11,24,31,ctx=>{
    shape(ctx,'M0 7 Q-1 12 4 17 M2 14 Q-5 5 -10 8 Q-6 9 2 14 M1 13 Q1 6 8 5 Q3 9 1 13','#163268',gold,.85);
    shape(ctx,'M0 7 C-6 5 -3 2 -7 -5 L-3 -2 Q-2 -6 0 -9 Q2 -6 3 -2 L7 -6 C4 -1 6 4 0 7Z','#f7d292','#8c381a',1);
    shape(ctx,'M0 6 Q-5 2 0 -8 Q4 2 0 6Z','#fff0c2',gold,.65);
    shape(ctx,'M-5 -3 Q-3 1 0 6 L2 5 M1 6 L5 -3',null,'#da8a39',.75);
  });
  // Hem stitching and lacquer accents are baked once in local space.
  // Two fine brass threads run around a hollow oval of dark red silk.
  const damask=embroidery(-12,-12,24,29,c=>{
    shape(c,'M-9 -9 C-2 -6 -4 -1 0 7 C4 -1 2 -6 9 -9 Q7 5 0 8 Q-7 5 -9 -9Z','#b55d26','#551329',1);
    shape(c,'M-8 -7 C-5 -2 -4 4 0 7 C-4 6 -7 1 -8 -7 M8 -7 C5 -2 4 4 0 7 C4 6 7 1 8 -7','#ffd67a');
    shape(c,'M0 -11 C-5 -6 -4 1 0 6 C4 1 5 -6 0 -11Z','#ffd378','#9e4725',.9);
    shape(c,'M0 -9 Q-2 -3 0 3 Q2 -3 0 -9Z','#fff5c1');
    shape(c,'M0 7 Q0 10 2 14 M1 12 Q-5 4 -10 5 Q-7 10 1 12 M1 11 Q5 4 10 4 Q8 8 1 11',null,'#ffbf57',1);
    shape(c,'M-9 -1 Q-6 5 -2 7 M9 -1 Q6 5 2 7 M-2 -6 Q-3 -1 -1 2',null,'#ffedb3',.63);
    dot(c,0,8,1.1,'#fff1b6');
  });
  const plateWear=embroidery(-13,-12,26,26,c=>{
    shape(c,'M-10 3 Q-5 5 10 4 L8 7 Q-4 9 -10 3Z','#050b21b7');
    shape(c,'M-11 2 Q-11 -7 -3 -9 Q-8 -4 -8 1Z','#aed7ee83');
    shape(c,'M-8 2 L-5 -2 M5 2 L8 -3 M6 3 L8 0 M-7 0 L-6 -1',null,'#bcdbf58c',.61);
    for(const x of [-8.4,7.9]){
      dot(c,x,1.9,1.45,'#0b1021');dot(c,x,1.55,.97,'#ca8145');dot(c,x-.25,1.1,.55,'#fff2be');
    }
  });
  function tulip(ctx,x,y,angle,size) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size);
    flower(ctx);
    ctx.restore();
  }
  // The lining lags the brocade. All folds, braid and embroidery follow the
  // same moving envelope, including the doubled-back, darker end of the hem.
  const silkCount=24,upperHem=new Float32Array(silkCount+1),lowerHem=new Float32Array(silkCount+1);
  // Silk hangs from a short chain of weights that lives in street space.
  // Air drag, gravity, the body and the deck shape it, so a sprint streams
  // it out, a fall opens it overhead and a stop swings it past the knees.
  function strand(joints,length,drag,weight,flap,stiff){
    return {n:joints,seg:length/(joints-1),drag,weight,flap,stiff,give:.45,beat:0,live:false,
      x:new Float64Array(joints),y:new Float64Array(joints),u:new Float64Array(joints),v:new Float64Array(joints)};
  }
  // q.toWorld/q.toBody carry the turn and the somersault, so the same chain
  // is seen upside down by a tumbling body without being told about it.
  function flutterStrand(k,q,ax,ay,dt,lift,back,ground,firm){
    const {x,y,u,v,n,seg}=k,a=q.toWorld(ax,ay);
    const leapt=k.live?hypot(a.x-x[0],a.y-y[0]):1e9;
    if(leapt>150){
      const dx=a.x-x[0],dy=a.y-y[0];
      for(let i=0;i<n;i++){
        if(k.live){x[i]+=dx;y[i]+=dy}
        else {const r=q.toWorld(ax-seg*i*.42,ay+seg*i*.9);x[i]=r.x;y[i]=r.y;u[i]=v[i]=0}
      }
      k.live=true;
    }
    if(dt<=0){x[0]=a.x;y[0]=a.y;return}
    const steps=max(1,Math.ceil(dt*190)),h=dt/steps,sx=x[0],sy=y[0];
    for(let s=1;s<=steps;s++){
      const px=x[0],py=y[0];
      x[0]=mix(sx,a.x,s/steps);y[0]=mix(sy,a.y,s/steps);
      u[0]=(x[0]-px)/h;v[0]=(y[0]-py)/h;
      const speed=min(900,hypot(q.wind-u[0],v[0]));
      k.beat+=h*(4.2+speed*.041);
      for(let i=1;i<n;i++){
        const ox=x[i],oy=y[i],rx=q.wind-u[i],ry=-v[i]*(v[i]>0?.5:1);
        const r=min(760,hypot(rx,ry)),tail=i/(n-1);
        const tx=(x[i]-x[i-1])/seg,ty=(y[i]-y[i-1])/seg;
        // Travelling fold: strongest in fast air, always larger at the hem.
        const fold=k.flap*(34+r)*tail*sin(k.beat-i*1.16)+k.flap*.42*r*tail*sin(k.beat*1.73-i*.7);
        // Silk spills air on the way down: it lifts, but never inverts.
        const damp=Math.exp(-k.drag*h),sink=v[i]>0?Math.exp(-k.drag*h*.5):damp;
        u[i]=q.wind+(u[i]-q.wind)*damp-ty*fold*h;
        v[i]=v[i]*sink+(k.weight-lift*(.4+.6*tail))*h+tx*fold*h;
        x[i]+=u[i]*h;y[i]+=v[i]*h;
        if(i>1){
          // Free to roll, but a heavy weave never folds flat on itself.
          const gx=x[i-1]-x[i-2],gy=y[i-1]-y[i-2],ax=x[i]-x[i-1],ay=y[i]-y[i-1];
          const dot=(gx*ax+gy*ay)/(seg*seg);
          const s=k.wide?k.stiff*clamp((.92-dot)/.54):k.stiff*clamp((.62-dot)/.7);
          x[i]+=(x[i-1]+gx-x[i])*s;y[i]+=(y[i-1]+gy-y[i])*s;
        }
        let dx=x[i]-x[i-1],dy=y[i]-y[i-1],d=max(.01,hypot(dx,dy));
        if(k.wide&&i>1){
          // A strip of heavy brocade has a minimum bend radius. Carry a
          // broad fold down the seam when the shoulder suddenly reverses.
          const ax=x[i-1]-x[i-2],ay=y[i-1]-y[i-2],l=max(.01,hypot(ax,ay));
          if(ax*dx+ay*dy<.848*d*l){
            const side=ax*dy>ay*dx?.530:-.530;
            dx=.848*ax-side*ay;dy=.848*ay+side*ax;d=l;
          }
        }
        x[i]=x[i-1]+dx/d*seg;y[i]=y[i-1]+dy/d*seg;
        // The spine and the calves push the cloth back out behind him.
        const p=q.toBody(x[i],y[i]),wall=back(p.y);
        // Lying cloth is as deep as it is wide, so the chain stops higher.
        const flat=abs(x[i]-x[i-1])/seg,floor=ground-(k.wide||0)*tail*flat;
        let moved=false;
        if(p.x>wall){p.x=mix(p.x,wall,firm);moved=true}
        // Its own weight caps the stream: nearly level in a sprint, half
        // way up in a fall. Only a somersault may carry it further.
        const roof=ay-q.rise*max(0,ax-p.x)-4;
        if(q.rise<9&&p.y<roof){p.y=mix(p.y,roof,.5);moved=true}
        if(p.y>floor){p.x-=(p.y-floor)*.55;p.y=floor;moved=true}
        if(moved){
          const w=q.toWorld(p.x,p.y);
          dx=w.x-x[i-1];dy=w.y-y[i-1];d=max(.01,hypot(dx,dy));
          const l=d>seg||d<seg*.62?seg/d:1;
          x[i]=x[i-1]+dx*l;y[i]=y[i-1]+dy*l;
        }
        // Threads rub against each other: neighbours share their speed, so
        // the chain follows through once instead of cracking like a whip.
        const rub=1-Math.exp(-(i>1?14:5)*h),nu=mix(u[i],(x[i]-ox)/h,k.give),nv=mix(v[i],(y[i]-oy)/h,k.give);
        u[i]=max(-1100,min(1100,mix(nu,u[i-1],rub)));v[i]=max(-1100,min(1100,mix(nv,v[i-1],rub)));
      }
    }
  }
  // The headband's loose ends: two narrow chains, the lighter one later.
  // Each roll of the ribbon shows its darker back for part of the length.
  const tape=new Float64Array(34);
  function headband(ctx,k,q,ax,ay,wide,face,back,edge){
    readStrand(k,q,tape,16,ax,ay);
    const L=[],R=[];
    for(let i=0;i<=16;i++){
      const a=max(0,i-1)*2,b=min(16,i+1)*2,dx=tape[b]-tape[a],dy=tape[b+1]-tape[a+1],d=max(.01,hypot(dx,dy)),u=i/16;
      const roll=cos(k.beat*.5-u*5.2),w=wide*(.5+.62*sin(PI*min(1,.16+u*.8)))*(.42+.58*abs(roll));
      L.push(ax+tape[i*2]-dy/d*w,ay+tape[i*2+1]+dx/d*w);R.push(ax+tape[i*2]+dy/d*w,ay+tape[i*2+1]-dx/d*w);
    }
    const x=ax+tape[32],y=ay+tape[33],nx=ax+tape[30],ny=ay+tape[31];
    ctx.beginPath();ctx.moveTo(ax,ay);
    for(let i=2;i<34;i+=2)ctx.lineTo(L[i],L[i+1]);
    ctx.lineTo(mix(x,nx,.75),mix(y,ny,.75));
    for(let i=32;i>1;i-=2)ctx.lineTo(R[i],R[i+1]);
    ctx.closePath();ctx.strokeStyle='#3b0c20';ctx.lineWidth=1.5;ctx.stroke();ctx.fillStyle=face;ctx.fill();
    for(let i=1;i<16;i++)if(cos(k.beat*.5-i/16*5.2)<0){
      ctx.beginPath();ctx.moveTo(L[i*2],L[i*2+1]);ctx.lineTo(L[i*2+2],L[i*2+3]);ctx.lineTo(R[i*2+2],R[i*2+3]);ctx.lineTo(R[i*2],R[i*2+1]);
      ctx.closePath();ctx.fillStyle=back;ctx.fill();
    }
    ctx.beginPath();ctx.moveTo(L[0],L[1]);
    for(let i=2;i<30;i+=2)ctx.lineTo(L[i],L[i+1]);
    ctx.strokeStyle=edge;ctx.lineWidth=.7;ctx.stroke();
  }
  // Read a chain back in the coordinates of the body that wears it.
  function readStrand(k,q,out,count,ax,ay){
    for(let i=0;i<k.n;i++){const p=q.toBody(k.x[i],k.y[i]);k.bx??=new Float64Array(k.n);k.by??=new Float64Array(k.n);k.bx[i]=p.x-ax;k.by[i]=p.y-ay}
    const {bx,by,n}=k;
    for(let i=0;i<=count;i++){
      const s=i/count*(n-1),j=min(n-2,Math.floor(s)),f=s-j;
      const a=max(0,j-1),d=min(n-1,j+2);
      const c=(p)=>{
        const m=(p[j+1]-p[a])*.5,w=(p[d]-p[j])*.5,g=f*f,e=g*f;
        return (2*e-3*g+1)*p[j]+(e-2*g+f)*m+(3*g-2*e)*p[j+1]+(e-g)*w;
      };
      out[i*2]=c(bx);out[i*2+1]=c(by);
    }
  }
  const spineOfSilk=new Float64Array((silkCount+1)*2),acrossSilk=new Float64Array((silkCount+1)*2);
  function cape(ctx,t,wind,billow,lean,front,chain,turn,clothWave) {
    const wet=window.Nocturne?.active;
    const h=front?38:40, f=t*4.2+chain.beat*.35+(front?.13:-.63);
    const C=spineOfSilk,N=acrossSilk;
    for(let i=0;i<=silkCount;i++){
      const a=max(0,i-1)*2,b=min(silkCount,i+1)*2;
      const dx=C[b]-C[a],dy=C[b+1]-C[a+1],d=max(.01,hypot(dx,dy));
      N[i*2]=-dy/d;N[i*2+1]=dx/d;
    }
    // A sharp fold in the chain must not splay the hem like a fan.
    for(let k=0;k<2;k++)for(let i=1;i<silkCount;i++){
      const x=N[i*2-2]+2*N[i*2]+N[i*2+2],y=N[i*2-1]+2*N[i*2+1]+N[i*2+3],d=max(.01,hypot(x,y));
      N[i*2]=x/d;N[i*2+1]=y/d;
    }
    const mouthX=.42*(1-turn),mouthY=-.9;
    for(let i=0;i<=silkCount;i++){
      const u=i/silkCount;
      // The collar edge leaves the shoulder flat, whatever the hem does.
      const k=1-smooth(u/.24);
      if(k>0){
        const x=mix(N[i*2],mouthX-.35,k*.6),y=mix(N[i*2+1],mouthY,k*.6),d=max(.01,hypot(x,y));
        N[i*2]=x/d;N[i*2+1]=y/d;
      }
      const ripple=sin(f-6.47*u), fine=sin(f*1.19-10.4*u);
      const sample=u*3+(front?0:1),j=min(3,Math.floor(sample));
      const carry=mix(clothWave[j],clothWave[j+1],sample-j);
      const wave=u*(.5+.3*u)*carry;
      const top=-6-6*sin(u*PI*.8)+u*((1.7+2.1*wind)*ripple+1.3*fine)+wave*.6;
      upperHem[i]=top;
      lowerHem[i]=top+h*(.4+.69*sin(u*1.62))+u*(3*sin(f*.8-4.2*u)+2.4*cos(f*.56-7*u))-wave*.2;
    }
    const deck=chain.deck??400,X=(i,v)=>C[i*2]-N[i*2]*v,Y=(i,v)=>min(deck,C[i*2+1]-N[i*2+1]*v);
    const to=(i,v)=>ctx.lineTo(X(i,v),Y(i,v));
    // Hem corners, drawn along the last joint of the chain.
    const e=silkCount,top=upperHem[e],bottom=lowerHem[e];
    const tx=N[e*2+1],ty=-N[e*2];
    const hx=(l,v)=>C[e*2]+tx*l-N[e*2]*v,hy=(l,v)=>min(deck,C[e*2+1]+ty*l-N[e*2+1]*v);
    ctx.save();
    ctx.beginPath();ctx.moveTo(2,1);
    for(let i=0;i<=silkCount;i++)to(i,upperHem[i]);
    ctx.bezierCurveTo(hx(-6,top+4),hy(-6,top+4),hx(-13,top+9),hy(-13,top+9),hx(-7,top+17),hy(-7,top+17));
    ctx.quadraticCurveTo(hx(-12,bottom-10),hy(-12,bottom-10),hx(3,bottom),hy(3,bottom));
    for(let i=silkCount-1;i>=0;i--)to(i,lowerHem[i]);
    ctx.closePath();ctx.fillStyle=front?'#910f24':'#400c22';ctx.fill();
    ctx.strokeStyle='#200f24';ctx.lineWidth=1.5;ctx.stroke();
    ctx.clip();
    const layer=(a,b,offset,taper,tint)=>{
      ctx.beginPath();
      for(let i=0;i<=silkCount;i++){
        const k=i/silkCount;
        to(i,mix(upperHem[i],lowerHem[i],a+offset*k));
      }
      for(let i=silkCount;i>=0;i--){
        const k=i/silkCount;
        to(i,mix(upperHem[i],lowerHem[i],b+taper*k));
      }
      ctx.closePath();ctx.fillStyle=tint;ctx.fill();
    };
    // Broad velvet shade, scarlet facing, and a thread of blue from the sky.
    if(!front){
      layer(.13,.85,.37,-.14,'#701332');
      layer(.6,1,.16,0,'#270d23');
      layer(.84,.98,-.05,.02,'#5f1733');
      // A cold edge to the undersilk, separated from the gold face of the cloak.
      layer(.82,.91,-.01,.034,'#140f28');
      layer(.845,.9,.013,.012,wet?'#488698':'#5f5272');
      layer(.93,1,-.046,-.061,'#de4545');
      ctx.restore();return;
    }
    layer(.0,.28,0,.21,'#6c0a27');
    layer(.07,.24,.19,.15,'#ca1931');
    layer(.13,.61,.29,.07,'#a90924');
    layer(.8,.98,-.05,0,'#61091e');
    layer(-.02,.15,0,.035,'#d82031');
    layer(.16,.23,.015,.08,'#3d0c2499');
    layer(.43,.63,-.32,-.21,'#f43b384b');
    layer(.08,.13,.02,.1,'#ff917f5c');
    layer(.03,.071,-.01,.017,'#ffb17f9c');
    const hem=(edge,off,amp,color,w)=>{
      ctx.beginPath();
      for(let i=0;i<=silkCount;i++)to(i,edge[i]+off+amp*abs(sin(i*.79)));
      ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
    };
    hem(upperHem,.7,0,'#ff9476',1.1);
    hem(upperHem,1.9,0,'#ffdfae93',.54);
    hem(lowerHem,-1.1,0,'#e69048',1.1);
    hem(lowerHem,-3.2,-1.4,'#ffe196',1.02);
    hem(lowerHem,-6.4,0,'#a96237',.75);
    if(wet){
      // Broken reflections, not a solid band. Beads slide along the same
      // fold as the thread, so even a fast turn keeps them on the cloth.
      const catchLight=.5+.5*sin(t*2.17+lean*3.2+wind);
      layer(.23,.35,-.06,.014,'#29092456');
      layer(.635,.704,-.14,-.11,'#ff7d5d3e');
      layer(.68,.81,-.03,-.13,'#290d304e');
      const ridge=.13+.06*catchLight;
      layer(ridge,ridge+.027,.18,.15,'#ffd1a370');
      layer(.29,.37,.11,.016,'#cabbff31');
      ctx.save();
      ctx.globalAlpha*=.51+.4*catchLight;
      for(let i=3;i<23;i+=2){
        const k=.5+.5*cos(2.74*t-i*.53),v=upperHem[i]+3.3+1.55*sin(i*3.8);
        line(ctx,X(i,v),Y(i,v),mix(X(i,v),X(i+1,v),.4),mix(Y(i,v),Y(i+1,v),.4),'#fff5ea',.48+.54*k);
        dot(ctx,X(i,lowerHem[i]-2.3),Y(i,lowerHem[i]-2.3),.67,'#fff5af');
      }
      for(let i=0;i<5;i++){
        const j=7+3*i,phase=(t*(.41+.026*i)+.64*i)%1;
        const v=mix(upperHem[j],lowerHem[j],.1+phase*.58);
        const x=X(j,v),y=Y(j,v)+phase*4;
        const a=sin(phase*PI);
        line(ctx,x,y-1.1*a,x-.5,y+.84*a,'#8c3449',a*1.55+.01);
        dot(ctx,x-.29,y-.51,.77*a,'#ffe9cd');
      }
      ctx.restore();
    }
    hem(upperHem,4.2,0,'#bf643aca',.83);
    // Anchor each tulip to the woven border. The central bloom is larger
    // and framed by two small buds with stems that fold with the fabric.
    for(let j=0;j<3;j++){
      const i=j===0?9:j===1?15:20;
      const l=lowerHem[i-2],r=lowerHem[i+2];
      const rot=atan2(Y(i-2,l)-Y(i+2,r),X(i-2,l)-X(i+2,r));
      const size=j===1?1.12:j===2?.59:.54;
      const dx=X(i,lowerHem[i]-5.6), dy=Y(i,lowerHem[i]-5.6);
      ctx.save();ctx.translate(dx,dy);ctx.rotate(rot);ctx.scale(.91,.94);
      shape(ctx,'M-15 -1 Q-5 -5 0 -1 Q6 -6 11 -3 M0 -1 Q4 -7 7 -6 M0 -1 Q-3 -6 -8 -6',null,'#e2a355',.81);
      shape(ctx,'M-1 -2 Q5 -10 10 -9 Q7 -5 -1 -2 M-4 -3 Q-8 -7 -12 -7 L-9 -4Z','#f2bc64');
      if(wet&&j!==1){
        ctx.translate(0,-14.5*size);ctx.rotate(.17-.38*wind+.07*sin(f-j));
        ctx.scale(size,size);damask(ctx);
      }else tulip(ctx,0,-14*size,.17-.38*wind+.07*sin(f-j),size);
      ctx.restore();
    }
    // The double edge wraps into the lining instead of hanging below it.
    ctx.beginPath();ctx.moveTo(hx(0,top),hy(0,top));
    ctx.bezierCurveTo(hx(-9,top+6),hy(-9,top+6),hx(-14,top+10),hy(-14,top+10),hx(-9,top+16),hy(-9,top+16));
    ctx.quadraticCurveTo(hx(-14,bottom-12),hy(-14,bottom-12),hx(1,bottom),hy(1,bottom));
    ctx.strokeStyle='#e7a25e';ctx.lineWidth=1.35;ctx.stroke();
    ctx.restore();
  }
  const mantle=embroidery(-36,-14,57,38,ctx=>{
    shape(ctx,'M-7 -9 Q-19 -8 -27 -4 Q-21 7 -34 21 Q-2 22 14 3 L8 -7Z','#990e1d','#490c20',1.1);
    shape(ctx,'M-8 -11 Q0 -6 14 -3 Q10 6 -13 3 L-26 7 L-13 0 L-23 1Z','#ec2c32');
    shape(ctx,'M-14 -8 L13 0 L0 0 L-13 -4 M-28 14 Q-10 5 11 3 L-8 14Z','#630c21');
    shape(ctx,'M-31 20 Q-3 19 10 3 M-29 17 Q-12 18 2 9',null,'#eb994b',1.05);
    tulip(ctx,-16,8,-.84,.74);
    shape(ctx,'M-20 -3 L-10 -8 L2 -6',null,'#ff9a6a',1.4);
    shape(ctx,'M-26 14Q-18 18 -7 10Q-2 7 2 7 M-20 3Q-14 1 -9 4M-21 -2L-9 -5L0 -3',null,'#ffba68',.91);
    dot(ctx,-24,13,.92,'#ffdb8a');
    // The tulip clasp sits on folded silk, with two short braided fasteners.
    shape(ctx,'M8 2 Q0 4 -8 1 M9 3 Q3 8 -7 8',null,'#661424',2.7);
    shape(ctx,'M8 2 Q0 4 -8 1 M9 3 Q3 8 -7 8',null,'#f1a153',.8);
    shape(ctx,'M12 -7 L15 -5 18 -5 18 -2 20 1 18 4 18 7 15 7 12 9 9 7 6 7 6 4 4 1 6 -2 6 -5 9 -5Z','#094553','#ffcb6b',1.25);
    dot(ctx,12,1,5.8,'#390e20');dot(ctx,12,1,4.9,'#cf812f');dot(ctx,12,1,3.7,'#006572');
    shape(ctx,'M11 3 Q9 2 9 -1 L11 0 12 -2 13 0 15 -1 Q15 1 13 3 L12 4Z','#ffc66b');
    shape(ctx,'M8 0 Q9 -4 13 -3 M11 -1 L12 2',null,'#fff0bf',.91);
  });
  // The two embroidered side gores become visible behind the hips as
  // the ronin turns towards the viewer. Their free edges lag the collar.
  const returnFold=embroidery(-5,-4,56,107,ctx=>{
    shape(ctx,'M0 0 Q23 -2 24 9 C33 39 29 64 48 94 Q33 87 7 98Z','#590e24','#210f24',1.25);
    shape(ctx,'M11 3 Q26 6 27 31 C33 58 29 64 46 92 L38 90 Q21 67 11 3Z','#b51b2c');
    shape(ctx,'M17 7 Q23 72 35 91 L19 92 Q25 73 7 15Z','#730f25');
    shape(ctx,'M22 10 C34 40 26 61 46 92 Q33 87 14 94 M36 89 Q28 71 24 55',null,'#e5a455',1.02);
    shape(ctx,'M18 8 C27 36 29 78 42 92 M44 90 Q39 86 29 88',null,'#d5663d',.78);
    tulip(ctx,31,78,-.32,.59);
  });
  const yoke=embroidery(-28,-13,56,35,ctx=>{
    shape(ctx,'M-25 10 Q-24 -8 -12 -7 Q0 -4 12 -7 Q24 -8 25 10 Q11 10 0 19 Q-11 10 -25 10Z','#7f1025','#2a0c1b',1.2);
    shape(ctx,'M-24 4 Q-22 -9 -10 -7 Q0 -4 10 -7 Q22 -9 24 4 L0 7Z','#cf2130');
    shape(ctx,'M-15 -6 Q0 1 15 -6 M-24 9 Q-12 9 0 17 Q12 9 24 9',null,'#edaa58',1.1);
    shape(ctx,'M-21 -1 Q-14 3 -5 3 M21 -1 Q14 3 5 3 M-13 7 Q0 18 13 7',null,'#f27a47',1.02);
    dot(ctx,0,4,6,'#350d22');dot(ctx,0,4,5,'#d68e3b');dot(ctx,0,4,4,'#500e27');
    shape(ctx,'M-1.4 6 Q-3 6 -3 2 L-1 3 0 1 1 3 3 2 Q3 6 1.4 6 L0 7Z','#ffd587');
  });
  function collar(shoulder,hand){
    // A small shoulder slide provides the final reach on a high strike.
    const vx=hand.x-shoulder.x,vy=hand.y-shoulder.y,span=hypot(vx,vy);
    if(span>51){
      const travel=min(10,span-51)*smooth((span-51)/8)/span;
      shoulder.x+=vx*travel;shoulder.y+=vy*travel;
    }
  }
  function shoulderPlate(ctx,b,anchor,elbow) {
    // The plate is corded at the shoulder. The lower slats follow the
    // sleeve over the deltoid, with a shorter range than the whole arm.
    const ax=elbow.x-anchor.x,ay=elbow.y-anchor.y;
    const swivel=clamp((ax+4)/24), raised=clamp((14-ay)/21);
    const depth=b.turn*.46+b.twist*.51;
    ctx.save();ctx.translate(anchor.x,anchor.y);
    ctx.rotate(.14-.73*swivel-.34*raised+.08*depth);
    ctx.scale(.786+.064*b.peel-.039*abs(depth),.784+.092*raised);
    shape(ctx,'M-11 2 Q-12 -10 -2 -11 Q9 -12 11 -2 L10 9 -2 13 -13 9Z','#0f1930','#060b1a',1.16);
    shape(ctx,'M-11 3 Q-11 -10 -1 -10 L6 -9 Q-4 -9 -11 3Z','#728693');
    shape(ctx,'M-9 1 Q-5 -9 6 -7 L10 -3 Q5 -5 3 -3 L-9 3Z','#293759');
    shape(ctx,'M-10 2 Q-9 -1 -5 -4 M-9 -2 Q-2 -10 7 -6 M2 -7 L7 -4',null,'#65708c',.84);
    ctx.save();ctx.translate(2.1*depth,.1);
    shape(ctx,'M-5 0 Q-6 -2 -6 -4 L-3 -2 -1 -6 2 -2 4 -4 Q4 2 -1 3 Q-4 2 -5 0Z','#8c3c24','#d89a55',.87);
    shape(ctx,'M-1 -4 L1 -1 -1 2 -3 -1Z','#f0bc69');
    shape(ctx,'M-1 2 Q-4 1 -4 -2 M-5 -3 L-4 -2 M-3 -7 L0 -8',null,'#ffe3ae',.87);
    ctx.restore();
    shape(ctx,'M-10 -3 Q-6 -11 3 -10 M10 -2 L9 3',null,'#ffcd88',.88);
    if(window.Nocturne?.active){
      plateWear(ctx);
      const reach=clamp(.35+.52*raised+.56*swivel);
      ctx.save();ctx.globalAlpha*=.35+.65*reach;
      line(ctx,-9+8*reach,-6-3*reach,-6+9*reach,-8-2*reach,'#e3faff',1.2);
      ctx.restore();
    }
    ctx.rotate(.13-.21*swivel+.092*depth);
    shape(ctx,'M-12 3 Q-1 8 10 4 L11 11 Q-2 16 -13 10Z','#2c3557','#100e1c',1.01);
    shape(ctx,'M-12 4 Q-1 9 10 5 M-12 9 Q-1 14 10 10',null,'#b17e50',1.03);
    shape(ctx,'M-8 6 L-8 10 M-5 7 L-5 11 M4 7 L4 11 M7 6 L7 10',null,'#d23227',1.45);
    shape(ctx,'M-12 3 L-7 5 M6 6 L10 5',null,'#ffd392',.91);
    ctx.restore();
  }
  // Scapular glide starts behind the ribs. The clavicle elevates on reach,
  // then carries the upper-arm socket through its shorter, faster arc.
  function shoulderRig(sp,b,near,coupled,high,advance){
    const {sternum,girdle}=sp, side=near?1:-1;
    const twist=7*b.turn+5.5*b.twist;
    const tilt=2*b.turn+b.slope;
    const reach=near?advance*.676:coupled?advance:0;
    const lateral=near?twist:-twist*(coupled?.616:1);
    const lift=(near?-6.3:-10.6)*high;
    const shrug=side*sp.shrug-.87*sp.breath;
    const scapula={
      x:sternum.x-5.6+lateral*.42+reach*.44-side*sp.retract,
      y:sternum.y-1.7+tilt*side*.32+lift*.54+shrug
    };
    const clavicle={
      x:mix(girdle.x,scapula.x+6.4,.25)+lateral*.39+reach*.42,
      y:mix(girdle.y,scapula.y-7.7,.21)+tilt*side*.34+lift*.55+shrug*.64
    };
    const shoulder={
      x:clavicle.x+lateral*.507+reach*.479+.92*side*sp.retract,
      y:clavicle.y+tilt*side*(near?.59:.329)+lift*.34+1.13*shrug
    };
    return {scapula,clavicle,shoulder};
  }
  function harness(ctx,l,b){
    const a=l.scapula,c=l.clavicle,h=l.shoulder;
    segment(ctx,a,c,13);
    shape(ctx,'M-4.1 -1 L-5.5 7 -3.8 15 3.4 15 4.4 8 4.1 -1Z','#501f2e','#140f22',1.1);
    shape(ctx,'M-2 0 L-3 6 -2 13 M2 -1 L1 6 2 13',null,'#ebb46d',.92);
    ctx.restore();
    const forward=5+4.1*b.peel;
    ctx.save();ctx.translate(c.x,c.y);
    ctx.rotate(atan2(h.y-c.y,h.x-c.x+forward));
    shape(ctx,'M-8 -3 Q-.3 -5 8 -1 L8 3 Q0 1 -7 4Z','#3d476a','#0d1321',.88);
    shape(ctx,'M-7 -1.6 Q0 -3.9 7 0',null,'#e5b673',1);
    ctx.restore();
  }
  // The palm stays on its authored target. The radius and ulna turn under
  // the cuff, splitting the wrist bend between the sleeve and the fingers.
  // At the apex the hands can align with the shoulders in projection.
  // A geometric elbow solver alone would reverse bend in the crossing.
  // Guide both elbows through the foreground, then return to the reach
  // solution. The off elbow opens first on the lift, last on the descent.
  const crownElbows=curve([
    [0,-7,28,-17,21],[.054,16,23,-24,13],
    [.082,23,16,-13,14],[.103,26,11,-4,9],
    [.123,27,1,2,-4],[.144,23,-15,-8,-18],
    [.167,15,-23,-16,-21],[.189,10,-26,-19,-19],
    [.206,9,-26,-21,-16],[.222,10,-21,-21,-12],
    [.238,13,-14,-15,-7],[.254,12,-1,-8,4],
    [.278,6,18,1,19],[.31,3,26,7,25],[.38,6,25,10,25]
  ]);
  const elbows=new Float64Array(5);
  function projectElbow(elbow,shoulder,hand,x,y,k) {
    // First carry the pole around the torso. A small amount of shortening
    // is possible toward camera but neither arm piece can overextend.
    let ex=mix(elbow.x,shoulder.x+x,k),ey=mix(elbow.y,shoulder.y+y,k);
    const dx=ex-hand.x,dy=ey-hand.y,d=hypot(dx,dy);
    if(d>24.5) {
      const u=(24.5+2.5*(1-Math.exp((24.5-d)/2.5)))/d;
      ex=hand.x+dx*u;ey=hand.y+dy*u;
    }
    const ox=ex-shoulder.x,oy=ey-shoulder.y,r=hypot(ox,oy);
    const limit=r>27?(27+2*(1-Math.exp((27-r)/2)))/r:1;
    elbow.x=shoulder.x+ox*limit;elbow.y=shoulder.y+oy*limit;
  }
  function armPose(limb,hand,side,roll,pose,guide=0,start=1){
    const shoulder=limb.shoulder;
    const r=hypot(shoulder.x-hand.x,shoulder.y-hand.y);
    const scale=.62+.38*smooth((r-12)/27);
    const base=pose||joint(shoulder,hand,29*scale,27*scale,side);
    if(guide)projectElbow(base,shoulder,hand,elbows[start],elbows[start+1],guide);
    const dx=hand.x-base.x,dy=hand.y-base.y;
    const span=max(.01,hypot(dx,dy)), flex=clamp(span/16);
    const curl=flex*(.285*sin(roll-atan2(dy,dx))+.093*roll);
    const c=cos(curl),s=sin(curl);
    const radius=min(6.17*scale,.38*span)/span;
    const wrist={x:hand.x-(dx*c-dy*s)*radius,y:hand.y-(dx*s+dy*c)*radius};
    const elbow=pose||joint(shoulder,wrist,29*scale,21.25*scale,side);
    if(guide){
      elbow.x=mix(elbow.x,base.x,guide);
      elbow.y=mix(elbow.y,base.y,guide);
    }
    limb.elbow=elbow;limb.wrist=wrist;limb.palm=hand;limb.curl=curl;
    return limb;
  }
  function arm(ctx,limb,body=null,upperOnly=false) {
    const {shoulder,elbow}=limb;
    if(body)harness(ctx,limb,body);
    segment(ctx,shoulder,elbow,29);
    ctx.drawImage(cloth,804,122,212,392,-11.5,-6,23.5,41);
    shape(ctx,'M-8 11 Q-3 2 5 7 M-8 23 Q-2 18 5 20',null,'#dba86094',.84);
    shape(ctx,'M-9 26 Q-3 19 8 21 M3 7 L6 11',null,'#85bce3ab',.94);
    ctx.restore();
    if(body)shoulderPlate(ctx,body,shoulder,elbow);
    if(!upperOnly)forearm(ctx,limb);
  }
  // A lacquer splint bound with red silk, opposite the powered arm.
  // Paint once at sprite resolution so turns do not alias the cord.
  const wristLace=embroidery(-8,3,16,19,c=>{
    shape(c,'M-6 7L-2 9 3 7 5 11 4 16 0 18 -5 16Z','#19132a',ink,.86);
    shape(c,'M-5 8L1 11 5 8 5 10 -3 15 4 15 4 17 -5 16 -5 14 0 12 -5 10Z','#ae1832');
    shape(c,'M-4 8L1 11 4 9 M-4 15L1 12M-3 17L1 18 4 17',null,'#ff8352',.91);
    shape(c,'M1 10L3 12 1 14 -1 12Z','#ffe3a5','#603327',.51);
  });
  function forearm(ctx,{elbow,wrist,palm,cyber}) {
    segment(ctx,elbow,wrist,21.25);
    ctx.drawImage(cloth,1090,109,156,290,-7.3,-4,14.4,27.41);
    shape(ctx,'M-5 5 Q-2 6 5 3 L5 9 Q2 12 -4 12Z','#1c253e','#ad7540',.73);
    shape(ctx,'M-4 8 L0 10 3 6 M-4 18 Q0 19 5 16 M-4 20 Q1 21 5 18',null,'#e8b477',.95);
    lacquer(ctx);
    shape(ctx,'M4 5 L4 10 M4 13 L5 18',null,'#7cb9e4d2',.78);
    if(cyber)gauntlet(ctx);else wristLace(ctx);
    ctx.restore();
    segment(ctx,wrist,palm,6.17);
    shape(ctx,'M-5 -2 Q-2 .1 5 -2 L4 5 -4 6Z','#392538','#10142a',.93);
    shape(ctx,'M-5 -.9 Q-1 1.6 5 -.9 M-4 1 Q-1 3.8 4 1',null,'#f6af5e',1.05);
    ctx.restore();
  }
  function gripRotation(angle) {
    // Opposing hands keep their knuckles on the visible side of the handle
    // even when the edge rolls through the depth axis on the way home.
    return atan2(.664*sin(angle),max(.57,abs(cos(angle))));
  }
  const knuckles=embroidery(-9,-7,18,15,c=>{
    shape(c,'M-7 -2 L-4 -5 3 -5 6 -3 6 2 3 5 -2 5 -7 2Z','#101725','#050917',1);
    shape(c,'M-6 -2 L-3 -4 3 -4 5 -2 0 0 -5 1Z','#435775','#c38649',.72);
    for(const x of [-3,-.5,2,4.5]){
      line(c,x,0,x-.56,3.5,'#758797',1.35);dot(c,x,-.4,.7,'#58faff')
    }
    line(c,-4,-2,-.5,-3,'#64ffff',1);
  });
  function fist(ctx,hand,rot,cyber=false) {
    ctx.save();ctx.translate(hand.x,hand.y);ctx.rotate(rot);
    if(cyber){knuckles(ctx);ctx.restore();return}
    ctx.drawImage(cloth,1127,428,124,99,-7.25,-5.5,14.5,11.5);
    shape(ctx,'M-5 -2 Q-4 -3 -1 -3 L3 -4 M-3 0 L-2 2 M1 -1 L2 2',null,'#ffdaaa83',.71);
    ctx.restore();
  }
  // Spread the fingers over the rising knee. The palm remains the same
  // size, with the fingers gradually curling as the shoulder falls back.
  function flyingHand(ctx,hand,roll,reach){
    if(reach>.031){
      ctx.save();ctx.translate(hand.x,hand.y);ctx.rotate(roll);
      ctx.translate(2,0);ctx.scale(reach,1);
      shape(ctx,'M-2 -4L3 -4 7 -8 9 -8 7 -4 15 -3 16 -2 15 -.5 12 0 14 1 14 3 11 3 12 4 11 5 8 5 4 4 -1 4Z','#a75b42',ink,1.24);
      shape(ctx,'M4 -3L13 -2 M7 1L12 2 M5 3L9 4 M5 -5L7 -7',null,'#ffca8a',1.23);
      ctx.restore();
    }
    fist(ctx,hand,roll);
  }
  // A counterbalancing hand has a different outline from a sword fist.
  // The thumb stays above the knuckle guard as the fingers unfurl.
  function balanceHand(ctx,hand,roll,spread){
    ctx.save();ctx.translate(hand.x,hand.y);ctx.rotate(roll);
    ctx.scale(1,.65+.35*spread);
    shape(ctx,'M-7 -3 Q-1 -7 4 -5 L9 -4 L14 -2 L15 -.4 L11 0 L15 2 L14 3.6 L9 3 L11 6 L8 6 L3 4 L-1 5 L-7 3Z','#a75c41',ink,1.7);
    shape(ctx,'M-6 -3L2 -5L5 -1L2 4L-6 3Z','#24374c','#100f21',.8);
    shape(ctx,'M-3 -3Q3 -4 7 -9 L9 -8 Q7 -4 3 -2Z','#e49d62',ink,1);
    shape(ctx,'M6 -3L13 -1M6 .5L13 2M4 3L8 5M-5 0L-1 -2L1 0',null,'#ffd19a',1);
    ctx.restore();
  }
  function katana(ctx,blade,parry,wet,coat,arc,answer) {
    const {grip:hand,angle,projection,out}=blade;
    ctx.save();ctx.translate(hand.x,hand.y);ctx.rotate(angle);
    if(blade.yaw)ctx.scale(blade.aspect,1);
    shape(ctx,'M-20 -2 L10 -2 L11 2 L-21 2Z','#151225','#070a12',1);
    for(let i=-19;i<8;i+=4) {
      line(ctx,i,-1.5,i+2,1.7,'#df9c55',1.2);
    }
    line(ctx,-21,-2,-21,2,gold,2.6);
    // Steel emerges progressively from the throat, including any coating.
    if(out>.00001){
    ctx.save();ctx.translate(9,0);ctx.scale(projection,1);ctx.translate(-9,0);
    if(out<1){ctx.beginPath();ctx.rect(8,-12,1+86*out,22);ctx.clip()}
    shape(ctx,'M9 -2 Q63 -1 95 -8 Q91 -3 86 -2 Q54 3 9 2Z','#63788e','#111627',1.3);
    shape(ctx,'M10 1 Q69 0 95 -8 Q89 -3 80 -2 L36 2 L10 2Z',parry?'#9bfbff':'#fff6d5');
    shape(ctx,'M10 -2 Q70 -1 94 -8',null,parry?'#95fffd':'#d2e7ff',1);
    shape(ctx,'M11 -1.6 L16 -1.5 16 1.5 11 1.5Z','#f3bf70');
    shape(ctx,'M19 -.5 Q25 .7 29 -.5 T42 -.6 T57 -1.7 T76 -4',null,'#afe0e778',.85);
    if(window.Nocturne?.active&&projection>.21){
      // Reflected window moves with blade orientation and draw length.
      // The existing reveal clip also masks this flash while sheathing.
      const k=.5+.45*sin(2.12*angle+.88*out);
      const x=14+74*k,y=.21-4.8*k*k;
      ctx.save();ctx.translate(x,y);ctx.rotate(-.148*k);
      ctx.globalAlpha*=projection*(.6+.4*abs(cos(angle)));
      shape(ctx,'M-19 .7L-4 -1.2L-.4 -1.7L13 .2L0 1.8Z',parry?'#68f6ffb8':'#ffdc8fb7');
      shape(ctx,'M-9 0L-1 -.7L.9 -2L1 -.3L9 0L1 1L-.4 2L-1 .6Z','#fffbe4');
      ctx.restore();
    }
    const flash=(blade.flash||0)*projection;
    if(flash>.014){
      ctx.save();
      const base=ctx.globalAlpha;
      ctx.globalAlpha=base*flash*.3;
      shape(ctx,'M14 1.4 Q66 .6 95 -8',null,parry?'#7ff4ff':'#ffd98a',4.2);
      ctx.globalAlpha=base*flash*.9;
      shape(ctx,'M14 1.2 Q66 .4 95 -8',null,parry?'#f2ffff':'#fffdf0',1.5);
      ctx.restore();
    }
    const shine=(blade.glint||0)*projection;
    if(shine>.014){
      ctx.save();
      const k=blade.shineAt,base=ctx.globalAlpha;
      ctx.translate(15+75*k,-.35-5.35*k*k);
      // Soft bloom behind the travelling star.
      ctx.globalAlpha=base*shine*.3;
      shape(ctx,'M-19 .6 L-3 -2 0 -9 3 -2 13 -.4 3 1.4 0 8 -3 1.6Z',parry?'#8df6ff':'#ffd58a');
      ctx.globalAlpha=base*shine;
      shape(ctx,'M-11 1 L-2 -.9 0 -5 1 -.8 6 -1 1 .3 0 4 -1 .6Z','#fffee3');
      ctx.restore();
    }
    if(coat>0 && !arc) {
      ctx.save();ctx.globalAlpha*=Math.sqrt(clamp(coat))*.95;
      shape(ctx,'M26 1 L45 .6 L39 1.6 L57 .4 L55 -.3 L61 -.7 L69 -1 Q86 -4 94 -7 Q83 -1.5 59 .7 L65 .3 L53 1.4 L22 2Z','#7d1020');
      shape(ctx,'M28 1L39 -.4L36 1L54 -1L49 -1.6L64 -2L70 -3.4L69 -1.7L87 -5L77 -1.5L60 .6L36 2Z','#bb1230');
      shape(ctx,'M46 .2L58 -.9M73 -2.4L81 -3.6',null,'#ff6650',.84);
      ctx.restore();
    }
    if(wet>0 && !arc) {
      // The fine wet edge withdraws towards the tip over the simulator's decay time.
      ctx.save();ctx.globalAlpha*=smooth(wet/.44);
      ctx.beginPath();ctx.rect(92-74*Math.sqrt(wet),-10,84,16);ctx.clip();
      shape(ctx,'M20 1.5 Q48 1 63 -.7 L59 -2 L72 -2 L77 -3.8 L75 -2.8 Q85 -4.6 95 -8 Q90 -3 83 -1 Q60 3 20 2Z','#900019');
      shape(ctx,'M27 1 Q61 .1 76 -2.7 Q83 -3 95 -7.2 Q86 -1.7 79 -.9 L78 -.4 L75 -.9 Q60 2.1 27 1.5Z','#ff2c38');
      shape(ctx,'M67 -.9 L74 -1.9 M83 -3.5 L91 -5.7',null,'#ff917b',.7);
      ctx.restore();
    }
    if(arc>0) {
      ctx.save();ctx.globalAlpha*=arc;
      shape(ctx,'M22 1 Q63 1 94 -7 M47 -1 L57 -4 L65 -3 L70 -5 L75 -3 L82 -6',null,'#299afc',3.2);
      shape(ctx,'M22 1 Q63 1 94 -7 M47 -1 L57 -4 L65 -3 L70 -5 L75 -3 L82 -6',null,'#cdffff',1.2);
      shape(ctx,'M74 -7 L78 -2 L68 2 L82 -1 L86 4 L84 -3 L92 -9 L81 -5Z','#f0ffff');
      ctx.restore();
    }
    ctx.restore();
    }
    shape(ctx,'M6 -5 L9 -7 L11 -5 L10 5 L8 7 L6 5Z','#9d471d','#2b1722',1.2);
    line(ctx,9,-5,9,5,'#ffe491',1.6);
    if(answer>0){
      // The point can already be sheathed when a counter is still
      // available. The guard travels with the hand in either pose.
      ctx.save();ctx.translate(9,0);ctx.rotate(-angle);
      ctx.globalAlpha*=smooth(answer/.16);
      const reach=8+10*answer;
      shape(ctx,'M-19 1L-5 -2L-2 -11L1 -4L12 -9L5 -2L20 0L6 2L2 13L-2 4L-8 9L-5 2Z','#ff73234e');
      ctx.scale(reach/16,reach/16);
      shape(ctx,'M-17 0L-3 -2L0 -13L2 -3L20 0L3 2L0 13L-2 2Z','#ffb634');
      shape(ctx,'M-11 0L-2 -1L0 -8L1 -1L12 0L2 1L0 8L-1 1Z','#ffffea');
      ctx.restore();
    }
    ctx.restore();
  }
  // Arrow and string share a single contact until the simulator releases
  // the arrow. From that instant on, the wrist, cord and horn tips settle at
  // different rates. The bow never carries a duplicate flying arrow.
  function bowPose(p,state,aim,u) {
    // Continuous volleys carry the current grip and pitch into the next
    // lift. Each new shot is still allowed a different world-space aim.
    const previous=state.last?.bow;
    if(previous&&previous.u-u>.5) state.volley=previous;
    else if(!previous||u>.243) state.volley=null;
    const start=state.volley;
    const repeat=p.energy>=21&&(p.lastBow||p.inputBow>0)&&!p.lastAttack;
    const hold=mix(previous?.hold||0,repeat?1:0,1-Math.exp(-40*state.dt));
    const lift=smooth(u/.259), draw=smooth((u-.014)/.243);
    const age=max(0,u-.30);
    const snap=sin(PI*smooth(age/.182)), recoil=smooth(age/.143);
    const fall=smooth((u-.541)/.394), rest=smooth((u-.535)/.446);
    const pitch=mix(start?.pitch??.59,aim,lift)-.096*snap+
      fall*(mix(.47,.141+.45*aim,hold)-aim);
    const c=cos(pitch),s=sin(pitch);
    const reach=47+3.6*snap-5.5*fall;
    // The torso's interruption blend can finish before the lifted hand.
    // Retain its incoming palm for the last centimetres of the draw.
    const from=state.bowOrigin||state.from;
    const fx=mix(start?.fx??from?.fx??24,reach*c-4*s,lift)-fall*(13-5*hold);
    const fy=mix(start?.fy??from?.fy??-80,-114+reach*s+4*c,lift)+fall*(9-4*hold);
    const tail=-15-38*draw;
    const free=!!p.fired||u>=.3;
    const wave=sin(age*128-1.08)*Math.exp(-age*21);
    const release=smooth(age/.056);
    const bend=draw*(1-smooth(age/.066))+.52*wave*release;
    const nock=mix(tail,-15.5+11*wave+.5*hold*rest,release);
    const notch=-4+4*release*(1-rest*hold);
    const reloadX=mix(21,fx-15*c+4*s,hold),reloadY=mix(-89,fy-15*s-4*c,hold);
    const grip=smooth(u/.135);
    const gx=mix(start?.gx??from?.gx??21,
      mix(fx+(tail-17*recoil)*c+(4+3*recoil)*s,reloadX,rest)-12*sin(PI*rest),grip);
    const gy=mix(start?.gy??from?.gy??-89,
      mix(fy+(tail-17*recoil)*s-(4+3*recoil)*c,reloadY,rest)-4*sin(PI*rest),grip);
    const wide=smooth((u-.01)/.186)*(1-rest);
    const open=smooth(age/.067)*(1-smooth((u-.533)/.299));
    const visible=mix(start?.visible||0,1,smooth(u/.097))*mix(1,hold,smooth((u-.746)/.18));
    return {pitch,c,s,snap,wide,open,fx,fy,gx,gy,nock,notch,free,bend,visible,u,hold};
  }
  function bowLimb(ctx,scale,bend,nock,notch) {
    const a=.078+.176*bend,b=.153+.262*bend;
    const x=-4*cos(a)-32*sin(a)-3*cos(a+b)-20*sin(a+b);
    const y=(14-4*sin(a)+32*cos(a)-3*sin(a+b)+20*cos(a+b))*scale;
    line(ctx,x,y,nock,notch,'#101627d9',2.2);
    line(ctx,x,y,nock,notch,'#d4ffff',.93);
    ctx.save();ctx.scale(1,scale);
    shape(ctx,'M-3 1 Q-3 12 -6 18 L1 16 4 10 3 1Z','#442338',ink,1.4);
    shape(ctx,'M-2 5 L2 5 3 9 0 13 -3 10Z','#e33726','#ffb058',1);
    ctx.translate(0,14);ctx.rotate(a);
    shape(ctx,'M-4 -2 L3 -3 Q5 13 -2 34 L-6 33 Q-2 13 -4 -2Z','#75202a',ink,2);
    shape(ctx,'M-3 0 L1 1 Q3 12 -4 32 Q0 12 -3 0Z','#df342a');
    shape(ctx,'M2 -2 Q4 14 -3 32 M-3 0 L-2 8',null,'#ffcc72',1.3);
    shape(ctx,'M-4 -1 L-1 2 3 -1 2 6 -1 9 -4 6Z','#111e34','#e9964e',1.1);
    shape(ctx,'M-1 1 L1 4 -1 7 -2 4Z','#a8fbfc');
    shape(ctx,'M-4 24 L-1 26 M-4.6 27 L-1 29 M-2 13 L-2 20',null,'#71d3d1',1.15);
    ctx.translate(-4,32);ctx.rotate(b);
    shape(ctx,'M-2 -2 Q-7 12 -5 22 L-3 25 1 18 -2 19 Q-3 12 2 -.5Z','#132437',ink,1.5);
    shape(ctx,'M-2 0 Q-7 16 -3 23 L0 18 M2 0 Q-2 9 -1 13',null,'#ffb149',1.5);
    shape(ctx,'M-2 4 L-4 13 M-4 17 L-2 17',null,'#a8fcff',1.2);
    ctx.restore();
  }
  function bow(ctx,q) {
    if(q.visible<.001)return;
    ctx.save();ctx.globalAlpha*=q.visible;
    ctx.translate(q.fx,q.fy);ctx.rotate(q.pitch);
    bowLimb(ctx,-1.09,q.bend,q.nock,q.notch);
    bowLimb(ctx,.85,q.bend,q.nock,q.notch);
    shape(ctx,'M-3 -6 L3 -6 3 6 -3 6Z','#5c2925',ink,1.1);
    shape(ctx,'M-3 -5 L3 -5 M-3 5 L3 5',null,gold,1.7);
    if(!q.free){
      ctx.globalAlpha*=smooth((q.u-.074)/.078);
      window.RainPassage?.arrow?.(ctx,q.nock+69,q.notch,0,69);
    }
    ctx.restore();
  }
  function drawElbow(q,near,grip) {
    const elbow=joint(near,grip,29,27,-1);
    const extend=smooth((q.wide-.056)/.86);
    // Projected elbow stays behind the wrist, even as the hand slides past
    // the shoulder on an aerial shot. Soft limits avoid a pop at full reach.
    elbow.x=mix(elbow.x,near.x-26*q.c-3-.9*q.snap,extend);
    elbow.y=mix(elbow.y,near.y-21*q.s+7-8*q.snap,extend);
    const cross=elbow.x-grip.x+13;
    elbow.x-=.5*(cross+Math.sqrt(cross*cross+23));
    const dx=elbow.x-grip.x,dy=elbow.y-grip.y;
    const over=hypot(dx,dy)-27;
    const scale=27/(27+.5*(over+Math.sqrt(over*over+12)));
    elbow.x=grip.x+dx*scale;elbow.y=grip.y+dy*scale;
    const drift=hypot(elbow.x-near.x,elbow.y-near.y)-29;
    const limit=29/(29+.5*(drift+Math.sqrt(drift*drift+9)));
    elbow.x=mix(near.x,elbow.x,limit);
    elbow.y=mix(near.y,elbow.y,limit);
    return elbow;
  }
  function bowHand(ctx,q,grip) {
    const a=q.pitch-.24*q.open;
    if(q.open<.015){fist(ctx,grip,a,true);return}
    ctx.save();ctx.translate(grip.x,grip.y);ctx.rotate(a);
    const spread=q.open;
    for(let i=0;i<3;i++){
      const k=i-1;
      line(ctx,0,k*2,4+spread*(4-k),k*(2+spread)-1,ink,3.8);
      line(ctx,0,k*2,4+spread*(4-k),k*(2+spread)-1,i===0?'#80d3dc':'#546880',1.72);
    }
    ctx.restore();fist(ctx,grip,a,true);
  }

  // Key poses are in actor space. Each track ends in the guard that opens the
  // next cut. The simulation owns the contact window, we do not quantise poses.
  // time | pelvis x,y | spine | leading wrist x,y | edge | feet x | head | shoulders
  function curve(keys){
    const slopes=keys.map((b,i)=>{
      const a=keys[i-1], c=keys[i+1];
      return b.map((_,j)=>{
        if(!a||!c)return 0;
        const before=(b[j]-a[j])/(b[0]-a[0]);
        const after=(c[j]-b[j])/(c[0]-b[0]);
        return before*after<=0?0:2*before*after/(before+after);
      });
    });
    return {keys,slopes};
  }
  const rest=[-1,-81,.058,24,-84,.0,22,-23,.015,-.38];
  const cuts=[
    // Quick inside draw. A low lead knee and the elbow drive a short rising cut.
    curve([
      [0,...rest],
      [.073,-6,-70,.178,26,-72,2.64,22,-25,.106,-.67],
      [.134,-3,-59,.374,43,-63,2.19,28,-27,.164,-.54],
      [.174,1,-55,.46,48,-62,1.44,34,-29,.178,-.23],
      [.209,6,-54,.553,58,-57,.813,38,-31,.145,.22],
      [.231,8,-58,.533,65,-59,.615,39,-31,.092,.47],
      [.275,13,-67,.335,74,-69,-.062,39,-30,.018,.95],
      [.349,15,-77,.147,67,-105,-.492,38,-28,-.096,.92],
      [.431,10,-81,.038,52,-123,-.757,38,-25,-.124,.61],
      [.515,4,-80,.033,34,-125,-.822,34,-21,-.096,.27],
      [.644,-4,-74,.052,46,-108,-2.11,28,-22,.016,-.22],
      [.79,-4,-74,.108,32,-89,-3.11,22,-24,.061,-.46],
      [.90,-2,-77,.095,26,-81,-3.34,21,-24,.044,-.44],
      [1,...rest]
    ]),
    // Shoulder-height backhand. The hips twist open before the arm crosses down.
    curve([
      [0,...rest],
      [.074,-8,-74,-.141,20,-95,-2.945,22,-26,-.036,-.97],
      [.136,-7,-73,.055,36,-103,-2.26,27,-30,-.103,-.77],
      [.172,-3,-75,.156,44,-127,-1.70,36,-33,-.126,-.38],
      [.196,0,-75,.192,49,-138,-1.37,44,-35,-.112,.06],
      [.224,5,-72,.258,60,-129,-.922,48,-36,-.072,.43],
      [.275,16,-68,.433,78,-93,.31,50,-34,.116,.98],
      [.369,22,-59,.644,76,-66,.75,50,-29,.215,1],
      [.462,17,-59,.565,62,-63,.797,49,-24,.209,.79],
      [.544,9,-68,.342,50,-78,.606,47,-23,.128,.29],
      [.66,-1,-72,.116,47,-95,1.53,35,-23,.044,-.36],
      [.809,-5,-75,-.033,33,-88,2.84,24,-25,.069,-.63],
      [.91,-3,-78,.016,25,-85,2.86,22,-24,.066,-.53],
      [1,...rest]
    ]),
    // Heavy overhead. Both hands lift beyond the crown, then the whole body
    // carries the edge down. The hips settle into the stop before recovering.
    curve([
      [0,...rest],
      [.045,-3,-74,.094,22,-83,-3.13,20,-24,.059,-.71],
      [.077,-7,-75,.103,33,-118,-2.72,15,-25,.032,-.72],
      [.106,-11,-77,.04,15,-153,-2.59,11,-25,-.087,-.48],
      // Keep the grip travelling over the crown even while the blade is
      // reversing. The elbow rolls out first, without a held peak pose.
      [.131,-14,-79,-.107,-9,-173,-2.82,16,-26,-.173,-.21],
      [.146,-15,-80,-.22,-17,-179,-2.92,21,-27,-.228,-.019],
      [.165,-13,-80,-.247,-14,-182,-2.79,30,-27,-.19,.04],
      [.19,-8,-79,-.172,4,-176,-2.26,38,-29,-.144,.082],
      [.22,2,-75,.058,34,-160,-1.34,45,-31,-.079,.199],
      [.241,12,-70,.32,57,-144,-.62,56,-32,.026,.466],
      [.262,18,-65,.508,77,-123,.101,65,-33,.128,.721],
      [.28,20,-63,.592,91,-103,.49,70,-33,.216,.93],
      [.32,25,-55,.798,104,-68,.679,67,-31,.368,1],
      [.451,29,-48,.968,114,-37,.594,66,-28,.494,.98],
      [.51,28,-49,.892,108,-37,.53,62,-26,.436,.86],
      [.585,22,-59,.69,73,-54,.69,51,-24,.321,.62],
      [.654,1,-69,.21,46,-94,1.51,41,-27,.136,-.16],
      [.812,-7,-74,.038,34,-91,2.86,27,-25,.11,-.79],
      [.91,-5,-75,.123,30,-85,2.88,22,-25,.079,-.62],
      [1,...rest]
    ])
  ];
  // The pelvis leads the shoulder and the sleeve follows. The lower body
  // runs on its own broad beats, not the blade's much faster angle samples.
  // phase | pelvis x,y | lean | shoulder turn | gaze | belt rotation
  const bracePose=[0,-77.9,.085,-.38,.025,.012];
  const inside=curve([
    [0,...bracePose],
    [.062,-4.7,-76.86,.141,-.82,.076,-.085],
    [.126,4.81,-75.88,.263,-.484,.093,-.163],
    [.182,13.31,-74.91,.387,-.132,.118,-.154],
    [.225,16.85,-74.82,.407,.35,.083,-.081],
    [.275,14.5,-74.9,.35,.83,.05,-.039],
    [.365,12.26,-74.59,.084,1.063,-.056,.053],
    [.473,6.12,-75.92,-.116,.76,-.137,.105],
    [.61,2.37,-76.23,.031,.074,-.046,.041],
    [.783,-1.67,-77.18,.149,-.594,.048,-.023],
    [1,...bracePose]
  ]);
  const across=curve([
    [0,...bracePose],
    [.072,-3.24,-76.37,-.061,-.724,-.049,.085],
    [.137,3.32,-76.24,-.025,-.577,-.063,.064],
    [.211,14.14,-76.48,.153,.023,-.048,-.067],
    [.274,20.19,-75.79,.31,.674,.067,-.149],
    [.36,22.68,-73.45,.507,1.067,.132,-.156],
    [.451,20.54,-72.71,.498,1.117,.147,-.093],
    [.566,9.04,-74.39,.344,.624,.089,-.036],
    [.734,1.68,-76.71,.072,-.24,.021,.046],
    [.871,-2.96,-77.36,.034,-.59,-.011,.051],
    [1,...bracePose]
  ]);
  const crown=curve([
    [0,...bracePose],
    [.052,-5.3,-76.36,.121,-.585,.068,.066],
    [.103,-10.7,-76.85,.031,-.65,-.084,.091],
    [.132,-14.43,-78.24,-.137,-.655,-.114,.174],
    [.15,-13.1,-78.72,-.182,-.546,-.126,.142],
    [.184,-3.33,-77.82,-.061,-.274,-.062,.044],
    [.231,15.28,-73.96,.224,.191,.047,-.092],
    [.276,27.62,-70.43,.459,.634,.177,-.13],
    [.354,33.3,-65.66,.653,.971,.253,-.179],
    [.454,31.98,-62.12,.758,1.034,.289,-.147],
    [.506,30.1,-62.28,.741,1.028,.29,-.109],
    [.601,22.83,-66.98,.581,.87,.24,-.052],
    [.698,10.08,-72.08,.369,.373,.153,.006],
    [.78,1.06,-75.89,.152,-.183,.038,.069],
    [.879,-2.3,-76.92,.049,-.593,-.004,.044],
    [1,...bracePose]
  ]);
  // In the falling cut the chest folds over the knees in mid-air, before
  // the legs meet the roof. Enter the same landing from every jump height.
  const plungeMass=curve([
    [0,...bracePose],
    [.078,-5.21,-75.1,.135,-.51,.106,.156],
    [.123,-11.72,-76.34,-.064,-.58,.033,.172],
    [.16,-12.26,-77.41,-.15,-.379,-.031,.16],
    [.185,-8.3,-77.92,-.133,-.272,-.047,.125],
    [.212,2.72,-76.9,.074,.04,.071,.034],
    [.245,17.98,-74.16,.354,.411,.199,-.125],
    [.286,24.48,-71.16,.598,.849,.287,-.176],
    [.374,25.45,-67.73,.759,.991,.311,-.251],
    [.48,26.95,-62.38,.828,1.02,.352,-.199],
    [.541,24.37,-62.66,.78,.952,.347,-.138],
    [.631,16.51,-67.89,.499,.692,.282,-.087],
    [.737,3.96,-74.06,.238,.237,.107,.02],
    [.842,-1.69,-77.2,.077,-.41,.006,.063],
    [1,...bracePose]
  ]);
  const plunging=p=>!!p.swingId&&p.plungeSwing===p.swingId;
  const answer=curve([
    [0,...bracePose],
    [.074,-4.28,-75.16,.014,-.637,-.013,.11],
    [.146,3.8,-73.44,.139,-.478,-.019,.164],
    [.209,14.86,-72.08,.211,.03,.022,-.031],
    [.289,21.9,-70.8,.287,.652,.041,-.173],
    [.377,23.4,-70.74,.416,1.07,.123,-.146],
    [.446,22.18,-71.37,.435,1.119,.14,-.08],
    [.617,9,-75.4,.214,.187,.044,-.013],
    [.871,-.7,-77.7,.084,-.48,.014,.026],
    [1,...bracePose]
  ]);
  const body=new Float64Array(7);

  // A moving rib cage above a planted pelvis. Roll of the shoulder line is
  // independent of the spine flexion and of the rotation around the spine.
  // phase | thoracic flexion | upper twist | shoulder tilt | hips | gaze | drape
  const restRibs=[0,0,0,0,0,0];
  const ascend=curve([
    [0,...restRibs],
    [.103,.144,-.45,2.7,-.15,.03,.11],
    [.194,.158,-.22,5.2,.61,.076,.48],
    [.267,.153,.59,5.7,.91,.023,.84],
    [.365,-.117,1.121,-5.9,.67,-.078,1],
    [.477,-.126,.761,-8.89,.108,-.084,.866],
    [.61,-.038,.27,-2,-.18,-.024,.47],
    [.772,.128,-.42,2.2,-.16,.074,.17],
    [1,...restRibs]
  ]);
  const diagonal=curve([
    [0,...restRibs],
    [.116,-.118,-.65,-3.2,.04,-.01,.23],
    [.177,-.126,-.583,-9.4,.61,-.041,.51],
    [.283,.04,.49,-1.3,1,.007,.93],
    [.403,.123,1.191,8.4,.708,.076,1],
    [.522,.102,.947,6.7,.249,.036,.904],
    [.684,-.061,-.16,-.9,-.25,-.034,.47],
    [.84,.047,-.3,1.4,-.04,.039,.136],
    [1,...restRibs]
  ]);
  const descend=curve([
    [0,...restRibs],
    [.06,.076,-.37,.3,-.41,.032,.14],
    [.123,-.102,-.427,-2.3,-.63,-.078,.36],
    [.16,-.082,-.698,-4.25,-.536,-.036,.872],
    [.198,-.072,-.483,-1.13,.197,-.037,.938],
    [.247,-.016,-.108,-.156,.818,.018,.93],
    [.329,.072,.393,2.6,1.215,.106,.988],
    [.47,.16,.68,7.6,1.028,.154,1],
    [.526,.166,.82,8.9,.883,.134,.992],
    [.619,.104,.58,5.32,.396,.073,.881],
    [.777,-.014,-.274,.48,-.242,-.021,.398],
    [.868,.079,-.247,2.62,-.073,.046,.118],
    [1,...restRibs]
  ]);
  const pierce=curve([
    [0,...restRibs],
    [.144,-.061,-.36,-3.4,.16,.056,.29],
    [.273,.089,.91,-.33,1.16,.029,.9],
    [.429,.136,1.24,1.3,.726,.034,1],
    [.635,-.064,.341,-.63,.11,-.014,.66],
    [.781,.074,-.3,2,-.13,.03,.197],
    [1,...restRibs]
  ]);
  const ribs=new Float64Array(7);
  // A successful guard opens one narrow reply, leading with the shoulder
  // rather than repeating the usual inside cut. The return rolls over the arm.
  const reply=curve([
    [0,...rest],
    [.084,-9,-72,.013,19,-87,-2.96,22,-27,-.026,-.87],
    [.134,-8,-67,.148,34,-85,-2.44,30,-31,.036,-.64],
    [.186,-3,-64,.273,41,-96,-.964,41,-34,.065,-.22],
    [.218,6,-63,.389,46,-87,-.277,47,-35,.039,.22],
    [.275,21,-65,.479,80,-78,.067,54,-35,.103,.978],
    [.36,28,-62,.571,99,-81,.047,55,-27,.137,1],
    [.425,25,-64,.556,93,-85,-.112,55,-25,.124,.82],
    [.531,13,-70,.273,59,-95,-.398,51,-22,.018,.34],
    [.666,0,-73,.038,47,-99,-1.764,29,-24,.042,-.27],
    [.82,-5,-75,.142,30,-86,-3.226,22,-25,.049,-.71],
    [1,...rest]
  ]);
  // The opening aerial attack has its own folded preparation and steep
  // follow-through. A target already above the shoulder gets a rising cut.
  const dive=curve([
    [0,...rest],
    [.069,-6,-72,.046,22,-95,-3.11,22,-24,-.057,-.73],
    [.119,-8,-75,-.018,32,-119,-2.865,27,-30,-.138,-.62],
    [.172,-3,-78,.04,32,-141,-1.794,33,-30,-.069,-.38],
    [.209,3,-76,.159,48,-125,-1.09,39,-33,.048,.01],
    [.245,9,-71,.323,64,-104,-.432,41,-32,.123,.49],
    [.275,12,-67,.467,74,-93,.257,42,-31,.237,.89],
    [.371,16,-61,.924,78,-59,.948,44,-31,.462,.99],
    [.457,14,-59,.926,62,-58,1.083,42,-27,.542,.86],
    [.54,7,-65,.693,54,-72,.954,34,-23,.338,.47],
    [.667,-2,-71,.21,42,-87,1.809,29,-24,.127,-.29],
    [.81,-4,-75,.085,31,-85,2.84,24,-24,.076,-.54],
    [1,...rest]
  ]);
  // A running cut starts in the dash's low silhouette. The hips travel
  // under the passing step. The chest sweeps across before rising out.
  const glide=curve([
    [0,16,-50,.997,.43,.32,-.098],
    [.092,12.2,-49,.86,-.32,.253,-.151],
    [.186,14.7,-50,.629,-.743,.216,-.196],
    [.248,20.86,-51.78,.623,.262,.173,-.155],
    [.275,23.92,-52.75,.661,.803,.155,-.093],
    [.336,26.11,-53.1,.767,1.076,.186,-.024],
    [.428,24.31,-53.84,.839,.994,.205,.036],
    [.532,18.89,-56.93,.681,.716,.108,.108],
    [.686,8.34,-64.65,.266,-.143,-.034,.161],
    [.856,-.74,-75.02,.027,-.682,-.047,.074],
    [1,...bracePose]
  ]);
  const glideRibs=curve([
    [0,.017,.042,2.5,.21,-.021,.23],
    [.102,-.035,-.318,-1.7,-.16,-.066,.458],
    [.179,-.124,-.582,-4.39,-.39,-.017,.74],
    [.237,-.065,-.227,-6.88,-.56,.016,.85],
    [.293,.003,.496,-5.38,-.27,.029,1.27],
    [.382,.098,.738,1.11,.376,.059,1.11],
    [.506,.11,.397,4.32,.65,.002,.756],
    [.637,-.046,-.127,2.84,.136,-.048,.425],
    [.795,-.082,-.358,-2.34,-.316,-.021,.279],
    [1,...restRibs]
  ]);
  const passage=curve([
    [0,16,-50,1,71,-67,-3.07,33,-55,.327,.43],
    [.089,12,-49,.85,55,-71,-2.91,16,-16,.245,-.36],
    [.142,12,-49,.78,53,-66,-2.48,9,0,.221,-.664],
    [.182,15,-50,.632,60,-63,-1.529,18,1,.206,-.729],
    [.211,17,-51,.62,68,-65,-.72,31,-2,.156,-.33],
    [.249,21,-52,.63,73,-68,-.257,45,-12,.15,.266],
    [.275,24,-53,.66,81,-75,-.067,51,-15,.155,.793],
    [.323,27,-53,.74,99,-66,.021,62,-20,.181,1.061],
    [.379,26,-54,.81,108,-64,.046,66,-28,.201,1.028],
    [.469,23,-56,.81,97,-72,-.026,63,-32,.17,.908],
    [.552,15,-56,.62,73,-91,-.291,54,-23,.088,.611],
    [.616,11,-61,.402,56,-103,-.996,47,-18,.011,.174],
    [.71,5,-68,.16,36,-99,-2.633,32,-17,-.021,-.26],
    [.85,-2,-75,.01,25,-88,-3.24,22,-21,-.057,-.664],
    [1,...rest]
  ]);
  // Keep the original footwork and hit frame. The inside return crosses
  // back over the shoulder, the outside cut opens across the waist.
  function crossTrack(base,points){
    return curve(base.keys.map((key,i)=>{
      const row=key.slice();
      if(points[i])row.splice(4,3,...points[i]);
      return row;
    }));
  }
  const insideReturn=crossTrack(cuts[0],[null,[24,-79,2.73],[34,-80,2.41],
    [43,-78,1.84],[53,-70,1.08],[64,-65,.68],null,
    [61,-101,-.92],[35,-125,-1.63],[9,-127,-2.24],
    [6,-111,-2.69],[23,-93,-3.02]]);
  const outsideDrop=crossTrack(cuts[1],[null,[16,-104,-2.8],[21,-123,-2.34],
    [31,-127,-2.19],[42,-124,-1.74],[56,-116,-.98],null,
    [81,-75,.47],[75,-70,.51],[62,-73,.46],[49,-86,1.32]]);
  // ---------- Strokes outside the grounded chain ----------
  // From a coil under his own knee the edge scoops up past the crown. The
  // legs do the lifting; the free shoulder opens to the sky.
  const rising=curve([
    [0,...rest],
    [.066,-8,-69,.3,8,-72,2.55,24,-28,.1,-.75],
    [.13,-9,-61,.46,2,-57,2.86,31,-31,.13,-.9],
    [.19,-1,-57,.46,24,-45,1.92,38,-31,.09,-.45],
    [.235,8,-60,.34,52,-50,.86,42,-32,.01,.25],
    [.275,17,-71,.04,71,-98,-.66,45,-31,-.14,.9],
    [.32,17,-81,-.08,62,-136,-1.3,41,-30,-.23,1.02],
    [.385,14,-87,-.2,38,-172,-1.92,38,-27,-.3,.96],
    [.49,9,-86,-.18,22,-178,-2.25,35,-25,-.27,.72],
    [.62,3,-82,-.05,20,-156,-2.52,31,-24,-.12,.25],
    [.78,-3,-76,.06,30,-108,-3.02,25,-24,.02,-.35],
    [.9,-2,-77,.08,26,-84,-3.3,21,-24,.04,-.44],
    [1,...rest]
  ]);
  rising.mass=curve([
    [0,...bracePose],
    [.066,-7,-69,.27,-.78,.1,.1],
    [.13,-11,-59,.51,-.98,.13,.19],
    [.19,-1,-56,.49,-.52,.08,.07],
    [.235,10,-60,.32,.22,0,-.05],
    [.275,19,-71,.05,.92,-.15,-.11],
    [.32,19,-80,-.09,1.04,-.23,-.09],
    [.39,17,-86,-.27,1.08,-.33,-.04],
    [.49,11,-84,-.18,.76,-.27,.02],
    [.62,4,-81,-.05,.22,-.12,.04],
    [.8,-2,-77,.1,-.45,.04,-.01],
    [1,...bracePose]
  ]);
  // The answer on the way back up: a reverse edge drawn across the sky.
  const soar=curve([
    [0,...rest],
    [.07,-6,-74,.2,14,-66,2.6,22,-24,.08,-.8],
    [.14,-4,-72,.3,30,-56,2.35,30,-30,.1,-.62],
    [.2,2,-71,.3,52,-62,1.3,36,-32,.05,-.1],
    [.245,8,-72,.2,70,-80,.42,40,-32,-.02,.5],
    [.275,12,-74,.08,78,-96,-.22,42,-31,-.1,.95],
    [.34,14,-78,-.16,64,-138,-1.12,42,-28,-.2,1.05],
    [.43,10,-80,-.2,40,-158,-1.8,38,-25,-.2,.8],
    [.56,3,-78,-.06,28,-140,-2.3,30,-24,-.1,.2],
    [.76,-3,-76,.06,30,-104,-2.95,25,-24,.03,-.4],
    [.9,-2,-77,.08,26,-84,-3.3,21,-24,.04,-.44],
    [1,...rest]
  ]);
  // Both heels to the sky, blade down his own spine, then everything falls.
  const hammer=curve([
    [0,...rest],
    [.05,-4,-76,.02,20,-104,-2.75,22,-26,-.05,-.7],
    [.1,-9,-80,-.16,2,-158,-2.62,18,-28,-.2,-.55],
    [.15,-13,-83,-.32,-14,-176,-3.02,16,-30,-.28,-.3],
    [.19,-11,-83,-.3,-10,-180,-2.85,20,-31,-.24,-.1],
    [.225,2,-78,.06,36,-164,-1.5,34,-32,-.08,.2],
    [.255,14,-70,.5,72,-126,-.36,46,-33,.16,.62],
    [.28,20,-64,.78,88,-92,.5,52,-32,.3,.95],
    [.33,24,-58,1.02,86,-52,1.16,54,-30,.44,1.05],
    [.45,24,-55,1.08,78,-42,1.3,50,-28,.5,1],
    [.58,16,-62,.72,60,-56,1.25,42,-26,.34,.6],
    [.72,2,-70,.22,42,-88,2,32,-26,.12,-.2],
    [.86,-5,-75,.1,31,-88,2.86,24,-25,.08,-.6],
    [1,...rest]
  ]);
  hammer.heavy=true;
  // Drawn flat from the hip with the whole gathered weight behind it. He
  // finishes low and long, arm open, and stays there for a breath.
  const sunder=curve([
    [0,-16,-57,.52,18,-66,3.05,40,-46,-.05,-.98],
    [.08,-14,-55,.56,22,-62,2.96,42,-47,-.04,-1.05],
    [.16,-4,-52,.6,36,-60,2.5,46,-47,-.02,-.8],
    [.22,14,-52,.58,62,-64,1.2,56,-48,0,-.05],
    [.275,31,-55,.5,92,-78,-.05,64,-48,.02,.92],
    [.33,36,-56,.42,92,-92,-.62,66,-47,0,1.14],
    [.42,35,-56,.36,76,-108,-1.12,66,-46,-.04,1.16],
    [.56,30,-58,.3,62,-114,-1.42,62,-44,-.06,1.05],
    [.7,18,-64,.2,44,-108,-2.2,48,-36,-.02,.5],
    [.85,2,-73,.1,30,-90,-3.1,30,-27,.03,-.3],
    [1,...rest]
  ]);
  Object.assign(sunder,{draw:.113,late:.1,stance:66,mass:curve([
    [0,-15,-57,.5,-.96,-.06,.12],
    [.09,-15,-54,.55,-1.04,-.05,.18],
    [.17,-3,-51,.58,-.72,-.02,.1],
    [.225,16,-51,.55,.05,.02,-.06],
    [.275,31,-54,.47,.9,.03,-.17],
    [.34,37,-55,.4,1.14,0,-.2],
    [.45,36,-56,.34,1.16,-.05,-.15],
    [.58,30,-58,.28,1,-.06,-.06],
    [.72,17,-65,.18,.4,-.02,.03],
    [.87,1,-74,.1,-.32,.02,.03],
    [1,...bracePose]
  ])});
  // Two cuts on one breath: down across the collar, then he is past his man
  // with the second edge already rising behind him.
  const crossing=curve([
    [0,...rest],
    [.07,-8,-75,-.1,14,-106,-2.9,22,-27,-.05,-.95],
    [.15,-7,-76,.06,30,-140,-2.05,32,-32,-.12,-.6],
    [.22,6,-71,.3,60,-124,-.86,44,-35,-.02,.35],
    [.275,17,-64,.52,82,-82,.36,50,-35,.13,.98],
    [.33,20,-59,.64,68,-50,1.25,50,-34,.21,1],
    [.41,10,-57,.56,24,-46,2.2,40,-38,.12,.05],
    [.465,10,-53,.62,14,-56,2.72,38,-44,.06,-.65],
    [.51,24,-51,.68,54,-62,1.2,50,-47,.02,.2],
    [.55,33,-52,.56,88,-84,-.18,60,-48,-.06,.95],
    [.61,32,-54,.44,74,-126,-1.06,62,-47,-.12,1.12],
    [.74,27,-55,.38,60,-140,-1.4,60,-45,-.08,1.05],
    [.86,10,-66,.2,38,-112,-2.5,42,-34,0,.2],
    [.94,0,-75,.1,28,-88,-3.2,26,-26,.03,-.4],
    [1,...rest]
  ]);
  Object.assign(crossing,{late:.21,stance:50,mass:curve([
    [0,...bracePose],
    [.07,-9,-75,-.1,-.86,-.06,.1],
    [.15,-5,-76,.02,-.62,-.1,.1],
    [.22,10,-71,.28,.3,-.02,-.06],
    [.275,20,-65,.48,.95,.1,-.16],
    [.33,22,-60,.58,1,.16,-.14],
    [.41,10,-57,.52,.05,.1,.02],
    [.465,8,-53,.58,-.65,.05,.14],
    [.51,22,-51,.62,.2,.02,0],
    [.55,34,-52,.52,.95,-.04,-.17],
    [.61,35,-54,.42,1.12,-.1,-.2],
    [.75,29,-56,.35,1.02,-.07,-.1],
    [.87,10,-66,.18,.2,0,.03],
    [1,...bracePose]
  ])});
  rising.rise=soar.rise=cuts[0].rise=true;cuts[2].heavy=true;
  function edgeTrack(p,track){
    if(!p.crossCut)return track;
    return track===cuts[0]?insideReturn:track===cuts[1]?outsideDrop:track;
  }
  function moveFor(p){
    if(p.swingId&&p.passSwing===p.swingId)return passage;
    if(p.swingId&&p.strokeId===p.swingId){
      const type=p.stroke.type;
      if(type==='rise')return rising;
      if(type==='charged')return sunder;
      if(type==='finisher')return crossing;
      if(type==='air2')return soar;
      if(type==='air3')return hammer;
    }
    if(p.swingId&&p.riposteSwing===p.swingId)return reply;
    if(p.swingId&&p.aerialSwing===p.swingId){
      if(p.aerialHigh??p.contactHeight>115)return cuts[0];
      if(p.combo===1)return dive;
    }
    return cuts[p.combo-1]||cuts[0];
  }
  function sample(track,u,out) {
    const {keys,slopes}=track;
    let i=0;
    while(i<keys.length-2&&u>keys[i+1][0])i++;
    const a=keys[i], b=keys[i+1], next=slopes[i+1], prev=slopes[i];
    const dt=b[0]-a[0], f=clamp((u-a[0])/dt), w=smooth(f);
    const df=f*(1-f)*dt;
    for(let j=1;j<a.length;j++)
      out[j]=mix(a[j],b[j],w)+df*((1-f)*prev[j]-f*next[j]);
    return out;
  }
  const pose=new Float64Array(11), previous=new Float64Array(11);
  // Turn the edge into the picture plane just as the hand passes below the waist.
  function floorRoom(p) {
    if(p.ground)return 0;
    const floor=p.safe?.surface?.y;
    if(!Number.isFinite(floor)||!Number.isFinite(p.y))return 0;
    return min(79,max(0,floor-p.y));
  }
  function depth(y,angle,room=0) {
    return sin(angle)>.01?max(.12,min(1,((room-y-5+8*cos(angle))/sin(angle)-9)/86)):1;
  }
  // The brush follows the actual point of the katana. Capture the moving
  // guard, the projected length and camber, including a roll or a change of
  // facing. An old mark stays on the street while its owner moves on.
  const warm={halo:'#9c1737',body:'#f13926',mid:'#ffa348',light:'#ffdf95',core:'#fffbe0',rim:'#95efff'};
  const cold={halo:'#2447a8',body:'#008aca',mid:'#57eaff',light:'#adf6ff',core:'#f2ffff',rim:'#ffd58d'};
  // First and last moving phases, width at full load, and time to disperse.
  const strokes={
    cut1:[.179,.485,14,.093],cut2:[.147,.453,16,.105],cut3:[.159,.369,23,.132],
    rise:[.202,.439,19,.126],air1:[.169,.457,14,.098],air2:[.171,.458,16,.11],
    air3:[.163,.398,21,.139],plunge:[.162,.414,23,.132],charged:[.174,.411,26,.15],
    finisher:[.153,.35,17,.111],finisher2:[.477,.637,21,.135],
    through:[.166,.407,13,.109],reply:[.167,.38,13,.115]
  };
  function brushTip(p,blade,u,face,spin){
    const out=blade.out??1,aspect=blade.yaw?blade.aspect:1;
    const gx=blade.grip?.x??blade.x,gy=blade.grip?.y??blade.y;
    const root=spin*TAU,c=cos(root),z=sin(root);
    const axis=9+86*blade.projection*out,camber=-8*out*out;
    return {u,x:(p.x||0)+(p.travelOrigin||0)+face*(gx*c-(gy+85)*z),
      y:travelHeight(p)+gx*z+(gy+85)*c-85,angle:blade.angle+root,
      reach:axis*aspect,camber,face};
  }
  function dab(q,tip){
    const path=q.path,a=tip.angle;
    const dx=tip.face*(cos(a)*tip.reach-sin(a)*tip.camber);
    const dy=sin(a)*tip.reach+cos(a)*tip.camber;
    const x=tip.x+dx,y=tip.y+dy,prev=path[path.length-1];
    const distance=prev?hypot(x-prev.x,y-prev.y):0;
    if(prev&&distance<.24)return;
    path.push({x,y,d:(prev?.d||0)+distance,dx,dy});
  }
  function sweep(q,A,B){
    const [enter,finish]=q.profile;
    if(B.u<enter||A.u>=finish||B.u<=A.u)return;
    const d=B.angle-A.angle,arc=atan2(sin(d),cos(d));
    const low=max(enter,A.u),high=min(finish,B.u);
    // Resolve even a half-turn between two slow frames as a moving wrist
    // and a rotating edge. A straight chord cuts across the face.
    const n=max(1,Math.ceil(abs(arc)*8),Math.ceil((high-low)*72));
    for(let i=q.path.length?1:0;i<=n;i++){
      const u=mix(low,high,i/n),k=(u-A.u)/(B.u-A.u);
      dab(q,{x:mix(A.x,B.x,k),y:mix(A.y,B.y,k),angle:A.angle+arc*k,
        reach:mix(A.reach,B.reach,k),camber:mix(A.camber,B.camber,k),face:B.face});
    }
  }
  function stroke(s,p,t,u,type,tip,metal,second){
    const list=s.slashes,id=p.swingId;
    let q=list.find(z=>z.id===id&&z.second===second);
    if(!q){
      const profile=strokes[type]||strokes.cut1;
      if(u>profile[1]+.052)return;
      q={id,second,profile,type,path:[],seed:id*3.71+(second?4:0),last:t,
        scale:type==='charged'?.72+.28*(p.charge||0):p.perfectReply?1.17:1,
        cold:type==='reply'||second};
      list.push(q);
    }
    if(metal&&type!=='charged')q.cold=true;
    const [enter,finish]=q.profile;
    if(!q.prev&&u>=enter){
      // Direct entry into a preview or a slow first frame. Recover the
      // earlier contact path from the same wrist track as the simulation.
      const at=min(finish,u);
      for(let v=enter;v<at-.001;v+=.015){
        const pr={...p,progress:v},before=brushTip(pr,contact(pr),v,tip.face,0);
        if(q.prev)sweep(q,q.prev,before);
        q.prev=before;
      }
    }
    if(q.prev&&q.prev.u<u&&q.prev.u<finish){
      sweep(q,q.prev,tip);
      if(u>=finish)q.last=t-(t-q.last)*(u-finish)/(u-q.prev.u);
    }
    if(u<finish)q.last=t;
    q.prev=tip;
  }
  function trackSlash(s,p,t,a,u,metal,blade,spin){
    const list=s.slashes||(s.slashes=[]),id=p.swingId;
    if(a==='attack'&&id&&(!p.railSword||id===p.plantSwing)){
      const type=p.passSwing===id?'through':p.strokeId===id?p.stroke.type:'cut'+p.combo;
      const tip=brushTip(p,blade,u,s.visibleFace,spin);
      stroke(s,p,t,u,type,tip,metal,false);
      if(type==='finisher'&&u>.41)stroke(s,p,t,u,'finisher2',tip,false,true);
    }
    for(let i=list.length-1;i>=0;i--){
      const q=list[i];
      if(t-q.last>q.profile[3]||q.id!==id||a!=='attack'||p.railSword&&id!==p.plantSwing)list.splice(i,1);
    }
  }
  // Lay the wash, pigment and scattered hairs down at equal distances along
  // the sword path. The split in the brush stays where it was painted as
  // the wet edge thins. The blue glints are reflections in the rain.
  const N=40,paintX=new Float64Array(N+1),paintY=new Float64Array(N+1);
  const widthX=new Float64Array(N+1),widthY=new Float64Array(N+1);
  const grain=new Float64Array(N+1);
  // Smooth across the arclength samples, keeping both ends pinned. The
  // foremost bristle must meet the point of the blade even during a stop.
  function soften(values){
    let prev=values[0];
    for(let i=1;i<N;i++){
      const v=values[i];
      values[i]=(prev+2*v+values[i+1])*.25;
      prev=v;
    }
  }
  function strokeBand(c,from,to,offset,rake,wide,color,alpha,ragged=0){
    if(alpha<.006||from+1>=to)return;
    c.beginPath();
    for(const side of [-1,1]){
      let x=0,y=0;
      for(let j=from;j<=to;j++){
        const i=side<0?j:from+to-j,k=(i-from)/(to-from);
        const fall=4*k*(1-k),a=offset+rake*k+ragged*grain[i];
        const d=a+side*wide*fall*(1+.24*grain[i]);
        const px=paintX[i]+widthX[i]*d,py=paintY[i]+widthY[i]*d;
        if(j===from)c.lineTo(px,py);
        else if(j===to)c.quadraticCurveTo(x,y,px,py);
        else c.quadraticCurveTo(x,y,(x+px)*.5,(y+py)*.5);
        x=px;y=py;
      }
    }
    c.closePath();c.fillStyle=color;c.globalAlpha=alpha;c.fill();
  }
  function brush(c,q,p,t,base,face){
    const path=q.path,all=path.length;
    if(all<2)return;
    const distance=path[all-1].d;
    if(distance<4)return;
    const age=clamp((t-q.last)/q.profile[3]),fade=1-smooth(age);
    const color=q.cold?cold:warm,seed=q.seed,heavy=q.profile[2]>=19;
    // Keep the wet point attached through the instant of recoil. The
    // pigment at the tail stays put. Let it go dark before it can fold
    // back on itself as the guard returns to the shoulder.
    const tip=q.prev,end=path[all-1],c0=cos(tip.angle),s0=sin(tip.angle);
    const pullX=tip.x+tip.face*(c0*tip.reach-s0*tip.camber)-end.x;
    const pullY=tip.y+s0*tip.reach+c0*tip.camber-end.y;
    const lift=1-smooth((hypot(pullX,pullY)-6)/(heavy?31:25));
    const opacity=base*fade*lift*smooth(distance/50);
    const length=min(distance,heavy?414:302)*(1-.88*age**1.61);
    if(opacity<.01||length<4)return;
    const start=distance-length;
    const world=(p.x||0)+(p.travelOrigin||0),y=travelHeight(p);
    const weight=q.profile[2]*q.scale*(1-.54*age)*(.58+.42*smooth(length/130));
    let j=1;
    for(let i=0;i<=N;i++){
      const k=i/N,d=start+k*length;
      while(j<all-1&&path[j].d<d)j++;
      const a=path[j-1],b=path[j],h=clamp((d-a.d)/(b.d-a.d));
      const dx=mix(a.dx,b.dx,h),dy=mix(a.dy,b.dy,h);
      const tx=b.x-a.x,ty=b.y-a.y;
      const L=max(1,hypot(dx,dy)),Q=max(.1,hypot(tx,ty));
      const motion=abs(dx*ty-dy*tx)/(L*Q);
      const s=sin(.054*d+seed),r=sin(.097*d-seed*2.38);
      const hairs=.086*s+.06*r+.041*sin(.151*d+seed);
      grain[i]=hairs;
      const shape=Math.sqrt(max(0,k*(1-k)))*(.91+1.99*k);
      const w=shape*weight*(.81+.19*motion)*(1+.18*hairs+.062*sin(.036*d+seed));
      // The blade supplies the paint direction for a slash. On a
      // straight thrust the flat of the brush is across the travelling tip.
      const flat=q.type==='through'||q.type==='reply';
      const nx=flat?-ty/Q:-dx/L,ny=flat?tx/Q:-dy/L;
      widthX[i]=face*nx*w;widthY[i]=ny*w;
      const finish=smooth((k-.58)/.42);
      paintX[i]=(mix(a.x,b.x,h)-world+pullX*finish)*face+widthX[i]*(flat?-.42:.05*hairs);
      paintY[i]=mix(a.y,b.y,h)-y+pullY*finish+widthY[i]*(flat?-.42:.05*hairs);
    }
    soften(paintX);soften(paintY);soften(widthX);soften(widthY);soften(grain);
    soften(widthX);soften(widthY);
    const entry=age*.15,alpha=opacity*(1-age*.12);
    c.save();
    c.globalCompositeOperation='lighter';
    strokeBand(c,1,N,.44,0,1.32,color.halo,.19*alpha);
    strokeBand(c,5,N,.21,0,.70,color.mid,.18*alpha);
    c.globalCompositeOperation='source-over';
    strokeBand(c,0,N,.49,.02,.67,color.halo,.54*alpha,.15);
    strokeBand(c,4,N,.48,-.11,.51,color.body,.85*alpha,.12);
    strokeBand(c,0,N-1,.29,-.08,.34,color.mid,.94*alpha,.12);
    strokeBand(c,1,N,.06,.09,.16,color.light,alpha,.045);
    strokeBand(c,8,N,.16,-.07,.092,color.core,alpha,.024);
    strokeBand(c,23,N,.57,-.37,.088,color.core,.85*alpha,.039);
    // Broken, independently tapered splinters. Keep a little of the
    // street visible between them, especially over a dark night sky.
    strokeBand(c,0,20,.82,.06,.119,color.mid,.91*alpha,.11);
    strokeBand(c,5,24,-.02,-.12,.079,color.light,.88*alpha,.063);
    strokeBand(c,13,37,-.19+entry,.23,.057,color.rim,.83*alpha,.036);
    strokeBand(c,6,24,.82,.44,.104,color.body,.86*alpha,.064);
    strokeBand(c,14,34,1.19,-.29,.073,color.light,.86*alpha,.053);
    if(heavy){
      strokeBand(c,2,29,.76,.61,.119,color.mid,.82*alpha,.097);
      strokeBand(c,20,N,1.37,-.98,.068,color.core,.63*alpha,.045);
      strokeBand(c,4,23,-.21,.22,.056,color.rim,.81*alpha,.056);
      if(q.type==='charged'){
        // A held cut releases the same blue light as the charged saya.
        strokeBand(c,5,33,2.63,-1.25,.43,cold.body,.46*alpha,.12);
        strokeBand(c,8,37,2.73,-1.64,.19,cold.mid,.93*alpha,.09);
        strokeBand(c,14,33,2.49,-1.33,.092,cold.core,.88*alpha,.034);
        strokeBand(c,10,24,3.03,-.95,.073,cold.mid,.8*alpha,.067);
      }
    }
    if(!calm()&&opacity>.09){
      // The reflected glint lies on the steel itself. Keep it there
      // during hit-stop, even if the player is on a moving deck.
      const x=paintX[N],y=paintY[N],r=2.7*opacity;
      c.globalCompositeOperation='lighter';
      c.beginPath();c.arc(x,y,r,0,TAU);
      c.globalAlpha=.59*alpha;c.fillStyle=color.light;c.fill();
    }
    c.restore();
  }
  function slashes(ctx,s,p,t){
    const list=s.slashes;
    if(!list?.length)return;
    const alpha=ctx.globalAlpha*(calm()?.64:1);
    for(const q of list)brush(ctx,q,p,t,alpha,s.visibleFace||p.face);
  }
  // The point of the blade catches the light for a frame or two.
  function flare(ctx,x,y,r,ink,alpha){
    ctx.save();ctx.translate(x,y);
    ctx.globalCompositeOperation='lighter';
    for(const [k,col,al] of [[1,ink.mid,.55],[.6,ink.core,1]]){
      const a=r*k,b=a*.11;
      ctx.beginPath();
      ctx.moveTo(-1.7*a,0);ctx.lineTo(-b,-b);ctx.lineTo(0,-a);ctx.lineTo(b,-b);
      ctx.lineTo(1.7*a,0);ctx.lineTo(b,b);ctx.lineTo(0,a);ctx.lineTo(-b,b);
      ctx.closePath();ctx.fillStyle=col;ctx.globalAlpha=alpha*al;ctx.fill();
    }
    ctx.restore();
  }
  // The scabbard fills with light from its tip to its throat. Reaching the
  // guard is the signal: the cut is ready.
  function kindle(ctx,mouth,level,t,full){
    if(level<=.02)return;
    ctx.save();ctx.translate(mouth.x,mouth.y);ctx.rotate(mouth.a);
    const base=ctx.globalAlpha,ink=full?cold:warm,L=88,at=-L*(1-level),hum=full?1+.22*sin(t*38):1;
    ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(const [w,col,al] of [[17,ink.halo,.5],[9,ink.body,.6],[4.6,ink.mid,.85],[1.9,ink.core,1]]){
      ctx.beginPath();ctx.moveTo(-L,0);ctx.lineTo(at,0);
      ctx.strokeStyle=col;ctx.lineWidth=w*hum;ctx.globalAlpha=base*al*(.35+.65*level);ctx.stroke();
    }
    ctx.restore();
    ember(ctx,mouth.x+at*cos(mouth.a),mouth.y+at*sin(mouth.a),level,t,full);
  }
  // Light drawn into the throat of the scabbard, or onto a bent arrow.
  function ember(ctx,x,y,level,t,full){
    if(level<=.02)return;
    ctx.save();ctx.translate(x,y);
    const base=ctx.globalAlpha,beat=full?1+.16*sin(t*38):1;
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<9;i++){
      // Rain and sparks lean in towards the steel.
      const z=(t*(1.7+.9*level)+i*.137)%1,a=i*2.39996+sin(i*7)*.4,r=(1-z)*(46+34*level)+7;
      const l=5+15*z*level;
      ctx.beginPath();ctx.moveTo(r*cos(a),r*.8*sin(a));ctx.lineTo((r+l)*cos(a),(r+l)*.8*sin(a));
      ctx.strokeStyle=i%3?'#ffb45c':'#76f1ff';ctx.lineWidth=1.1+1.1*level;ctx.globalAlpha=base*level*z*.95;ctx.stroke();
    }
    ctx.restore();
    flare(ctx,x,y,(13+24*level)*beat,full?cold:warm,base*(.6+.4*level));
  }
  const states=new WeakMap();
  const baseFoot=(x,y,rot=0)=>({x,y,rot});
  const floorOf = rot => -(7.7*cos(rot)+(rot>0?16.6:-6.1)*sin(rot));
  const foot=(x,lift=0,rot=0)=>baseFoot(x,floorOf(rot)-lift,rot);
  function applyFoot(dest,src,k) {
    dest.x=mix(dest.x,src.x,k);dest.y=mix(dest.y,src.y,k);dest.rot=mix(dest.rot,src.rot,k);
  }
  // Heel touch, compression, toe push, heel drive, passing, and forward reach.
  // Contact X is linear in world distance. It shares the footstep clock with audio.
  // Ankle paths are fitted to the roll from heel to toe. The heel begins
  // travelling backwards before it touches down, easing into the planted leg.
  const swingWalk=curve([[0,0,0,.47],[.114,-.041,3.8,.61],[.273,.053,7.9,.51],[.49,.441,9.5,.24],
    [.687,.812,6.9,-.032],[.86,1.002,3.9,-.184],[.949,1.024,1.02,-.192],[1,1,0,-.146]]);
  const swingRun=curve([[0,0,0,.74],[.098,-.185,14,1.11],[.221,-.228,31,1.28],[.348,-.07,37,1.10],
    [.498,.328,36,.71],[.645,.774,28,.182],[.776,1.079,15.7,-.119],[.877,1.142,5.5,-.213],[1,1,0,-.109]]);
  // Match the horizontal velocity at toe-off and heel strike. A zero
  // endpoint tangent here makes the boot skid just before it plants.
  for(const [track,stance] of [[swingWalk,.60],[swingRun,.318]]){
    track.slopes[0][1]=track.slopes.at(-1)[1]=-(1-stance)/stance;
  }
  const walkFoot=new Float64Array(4),runFoot=new Float64Array(4);
  function stride(phase,speed) {
    const q=phase%1, distance=clamp((speed-110)/320);
    const gait=smooth((speed-131)/291);
    // A walking step takes weight before the other toe leaves the deck.
    // Keep the distance of one cycle in sync with the gameplay footfalls.
    const stance=mix(.60,.318,gait),span=stance*mix(126,224,distance);
    if(q<stance){
      const t=q/stance;
      const pitch=mix(-.146,-.109,gait)*(1-smooth(t/.25))+mix(.47,.74,gait)*smooth((t-mix(.64,.51,gait))/mix(.36,.49,gait));
      return foot((.5-t)*span,0,pitch);
    }
    const v=(q-stance)/(1-stance);
    const a=sample(swingWalk,v,walkFoot), b=sample(swingRun,v,runFoot);
    return foot(span*(mix(a[1],b[1],gait)-.5),mix(a[2],b[2],gait),mix(a[3],b[3],gait));
  }
  // A command can interrupt the flip halfway through. Route the remaining
  // turn through the closer upright pose early in a tuck. Late into a flip,
  // keep its momentum. Resolve before the first active contact in all cases.
  // The cord of light is a pose on top of free flight, not the old pulley.
  const acting=p=>p.hook?.tether?(p.ground?'idle':'fall'):p.action||'idle';
  function releaseRoll(p,s,t) {
    const raw=p.roll??1;
    if(p.hook?.tether){
      // A new line caught him mid-somersault: close it the short way.
      if(!s.catchRoll)s.catchRoll={from:s.spin>.02&&s.spin<.98?s.spin:0,at:t};
      const q=smooth((t-s.catchRoll.at)/.09),{from}=s.catchRoll;
      s.release=null;
      if(!from||q>=1){s.spin=1;return 1}
      s.spin=mix(from,from<.42?0:1,q);return .999;
    }
    s.catchRoll=null;
    if(!p.rollExit||p.ground||p.hook){
      s.release=null;s.spin=p.hook?1:smooth(raw);
      return p.hook?1:raw;
    }
    if(!s.release&&raw<1){
      const from=s.roll??raw;
      const falling=p.action==='attack'&&plunging(p);
      const target=from<(falling?.296:.396)?0:1;
      const distance=abs(smooth(from)-target);
      // Recoil has no early hit frame to reach. A tucked body can keep
      // tumbling through the blow, then open into the protective fold.
      const span=p.action==='hurt'||p.action==='dead'?.101+.052*smooth((distance-.08)/.47):
        falling?.077+.058*smooth((distance-.105)/.515):
        p.action==='attack'?.074:p.action==='parry'?.061:p.action==='bow'?.086:.083;
      s.release={from,target,span,start:t-max(s.dt,p.actionTime||0)};
    }
    if(!s.release){s.spin=smooth(raw);return raw}
    const {from,target,span,start}=s.release;
    const phase=clamp((t-start)/span);
    if(phase===1){s.spin=1;return 1}
    // Start with the angular speed inherited from the unbroken roll, then
    // let the shoulders and feet open progressively, without a final snap.
    const q=smooth(phase),carry=phase*(1-phase)**2*span/.397;
    s.spin=mix(smooth(from),target,q)+carry*6*from*(1-from);
    return mix(from,target,q)+carry;
  }
  // Pins, recovery steps and the landing toe all refer to the same frame,
  // including when the origin changes halfway through a planted step.
  // History survives a district seam. Saved coordinates must stay in
  // the same frame as the original takeoff, cape and tip of the blade.
  function travelHeight(p){return (p.y||0)+(p.travelOriginY||0)}
  function deckX(p){
    return (p.x||0)+(p.travelOrigin||0)-(p.surface?.ride?p.surface.x:0);
  }
  function prepare(p,time) {
    const a=acting(p),speed=abs(p.vx||0);
    let s=states.get(p);
    if(!s||time<s.time||time-s.time>.35) {
      s={time,phase:p.gait||0,run:a==='run'?1:0,air:p.ground?0:1,wall:0,ground:p.ground,
        wind:clamp(speed/425),pace:speed,fast:clamp(speed/430),inertia:0,drive:smooth((speed-141)/287),landAge:10,jumpAge:10,impact:0,turn:0,face:p.face,
        lastSwing:-1,action:a,last:null,enter:0,turnStart:-2,turnSpeed:0,
        drape:null,lining:null,armLag:0,dt:0};
      states.set(p,s);
    }
    const dt=min(.05,max(0,time-s.time));
    const tuckStart=a==='jump'&&p.secondJump&&!s.second;
    s.second=p.secondJump;
    if(a!==s.action||a==='attack'&&p.swingId!==s.lastSwing||tuckStart) {
      // Do not exchange the thighs in the first two frames of a dash.
      // Whichever boot is already ahead carries the reach to the end.
      if(a==='dash')s.backFootFirst=p.ground&&s.last&&s.last.lead.x<s.last.back.x;
      s.from=s.last;
      s.edgeFrom=s.lastEdge;
      s.linkTurn=null;
      s.lowerBow=s.action==='bow'&&s.last?.bow?.visible>.008?
        {...s.last.bow,face:s.visibleFace||p.face,at:time}:null;
      // An airborne stride can begin on either support leg. Split off
      // the launch soles before the fast trunk blend. Otherwise the two
      // boots scissor through each other over only two video frames.
      if(a==='jump'&&s.ground&&s.last&&!p.secondJump&&!s.turn){
        const {lead,back}=s.last;
        s.launchFeet=lead.x>=back.x?{lead,back}:{lead:back,back:lead};
      }else s.launchFeet=null;
      // Save both palms in the aimed profile, even on a reverse shot.
      const side=(s.visibleFace||p.face)*p.face;
      s.bowOrigin=a==='bow'&&s.last?{fx:side*s.last.fx,fy:s.last.fy,gx:side*s.last.gx,gy:s.last.gy}:null;
      s.returnHand=s.last&&(a==='run'||a==='idle'||a==='jump'||a==='fall')&&
        (s.action==='dash'||s.action==='bow'||s.action==='grapple'||s.action==='hurt'||
          s.ground!==p.ground||a==='idle'&&s.action==='run'||a==='run'&&s.action==='idle')?
        {x:s.last.fx*(s.visibleFace||p.face),y:s.last.fy,from:s.last.elbow,landing:!s.ground&&p.ground}:null;
      const cutting=a==='attack'||a==='parry';
      // A buffered cut can arrive while the line hand is still extended.
      // Begin from the palm in the last visible frame, even when a single
      // free-flight step has already passed since the line went slack.
      const line=s.action!=='bow'&&time-(s.gripAt??-1)<.138&&!(s.lastEdge?.out>.001);
      s.grasp=cutting&&s.last&&(s.action==='bow'||line)?{
        x:s.last.gx*(s.visibleFace||p.face),y:s.last.gy,
        elbow:s.last.leadElbow,pitch:(line?s.gripWas?.rot:s.last.bow?.pitch)||0,line}:null;
      const drawing=cutting||a==='bow';
      const swivel=drawing&&s.visibleFace&&p.face!==s.visibleFace&&p.progress<.195;
      const remaining=s.turn>0&&s.turn<1?(swivel?max(s.turn,1-s.turn):min(s.turn,1-s.turn)):swivel?1:0;
      // A change of course on the first beat has to carry the scabbard
      // through the viewer's line of sight before showing the new profile.
      s.pivot=drawing&&remaining>0?{old:s.visibleFace,sign:p.face,start:remaining,
        end:(a==='bow'?.227:a==='attack'?.192:.176)*(.58+.42*remaining)}:null;
      if(swivel&&s.from){
        const {lead,back}=s.from;
        s.from.lead=baseFoot(-back.x,back.y,back.rot);
        s.from.back=baseFoot(-lead.x,lead.y,lead.rot);
      }
      s.foldIn=null;
      if(cutting&&s.from){
        const prev=s.from;
        const gap=hypot(prev.fx-prev.x-5,prev.fy-prev.y+3);
        if(gap>7.5){
          // In the air the hand may be a full arm's length above
          // the hip. Give that longer path a little more travel time.
          const airborne=!p.ground&&a==='attack';
          s.foldIn={x:prev.fx*(s.visibleFace||1),y:prev.fy,
            span:airborne?.234:s.grasp?.198:.078+.133*clamp(gap/76),airborne};
        }
      }
      // Whichever boot finished the run in front becomes the leading boot
      // in the resting stance. Avoid crossing both feet behind the hips.
      const crossing=a==='idle'||(cutting&&(swivel||s.from?.back.x>13));
      if(crossing&&s.from&&s.pins&&(!s.turn||swivel)&&s.from.lead.x<s.from.back.x){
        const rear=s.from.back,anchor=s.pins.back;
        s.from.back=s.from.lead;s.from.lead=rear;
        s.pins.back=s.pins.lead;s.pins.lead=anchor;
      }
      s.enter=time-min(dt*.52,max(0,p.actionTime??dt));
      s.span=a==='attack'?(s.action==='parry'?.049:s.run>.35?.047:.033):a==='dash'?.041:a==='hurt'||a==='dead'?
        (!p.ground&&s.action==='attack'?.074:s.action==='jump'||s.action==='fall'?.069:.047):a==='parry'?.04:
        tuckStart?.068:a==='jump'?.055:s.action==='parry'?.076:s.action==='dash'?.126:a==='idle'?.136:.08;
      if(a==='hurt'||a==='dead')s.impact=(p.hitDir||Math.sign(p.vx)||-1)*p.face;
      if(a==='dead'){s.fellInAir=!s.ground;s.deckAt=null}
      s.action=a;s.lastSwing=p.swingId;
    }
    const pose=p.hp>0&&(p.hook?.tether?p.hook.light?'reel':'tether':p.pose)||'';
    if(pose!==(s.pose||'')){
      // Reeling in a light opponent keeps the idle action throughout.
      // Recover the counterbalancing hand even on a pose-only transition.
      if(!pose&&s.last?.gripTo&&
          (a==='idle'||a==='run'||a==='jump'||a==='fall')){
        s.returnHand={x:s.gripWas.fx,y:s.gripWas.fy,from:s.last.elbow,landing:!s.ground&&p.ground};
      }
      s.from=s.last;s.launchFeet=null;s.enter=s.poseAt=time;
      s.span=pose?.1:a==='attack'||a==='parry'?.052:.13;s.pose=pose;
    }
    if(p.face!==s.face){
      if(!s.turn||s.turn<.05)s.arcPolarity=p.face;
      s.face=p.face;
      const prior=s.visibleFace||-p.face;
      const pivot=(a==='run'||a==='idle')&&p.ground||a==='jump'||a==='fall';
      s.turnSpeed=pivot?smooth((-p.vx*p.face-22)/305):0;
      s.turnSpan=p.ground?.094+.099*s.turnSpeed:.104+.039*s.turnSpeed;
      s.oldFace=prior;
      const ratio=(s.turn||0);
      const spent=!ratio?0:prior===p.face?max(ratio,1-ratio):min(ratio,1-ratio);
      s.turnStart=pivot?time-spent*s.turnSpan:-2;
    }
    s.dt=dt;
    s.roll=releaseRoll(p,s,time);
    if(dt>0) {
      if(!s.ground&&p.ground){
        s.landX=deckX(p);
        s.landToe=max(11,min(34,s.last?.lead.x??20));
        s.landAge=0;
        s.slideIn=smooth((speed-455)/130);
      }else s.landAge+=dt;
      if(!p.ground&&(s.ground||(p.vy<0&&s.lastVy>0)))s.jumpAge=0;
      else s.jumpAge+=dt;
      s.lastVy=p.vy||0;
      const sync=(n,target,k)=>mix(n,target,1-Math.exp(-k*dt));
      // A runner tips forward as speed builds, then brakes on the front
      // heel. Filter a velocity difference, not a per-frame displacement.
      const moving=a==='run'||a==='idle'||a==='bow';
      const lag=speed-s.pace;
      s.pace=sync(s.pace,speed,11);
      s.inertia=sync(s.inertia,moving&&p.ground?max(-1,min(1,lag/219)):0,23);
      // Drive-off and skid outlive the eighth of a second in which the
      // body actually gains or sheds its speed.
      const shed=(speed-(s.lastSpeed??speed))/dt;
      s.lastSpeed=speed;
      if(a==='run'&&p.ground&&shed>900&&speed<330){if(!s.launching)s.runAt=time;s.launching=true}
      else if(shed<200)s.launching=false;
      const braking=p.ground&&(a==='run'||a==='idle')&&shed<-900&&s.fast>.55&&!s.turn;
      if(braking){s.brakeAt=time;s.brakePower=min(1,s.fast)}
      if(s.brakeAt!==undefined&&(a!=='run'&&a!=='idle'||!p.ground||speed>60&&shed>600))s.brakeAt=undefined;
      const since=s.brakeAt===undefined?9:time-s.brakeAt;
      // A change of course borrows only a trace of it: the pivot has its own.
      s.skid=sync(s.skid||0,since<.11&&!s.turn?s.brakePower*smooth(since/.05+.2):0,since<.11&&!s.turn?26:s.turn?30:6);
      s.fast=max(clamp(speed/430),(s.fast||0)*Math.exp(-6*dt));
      // Contact with a wall, then the kick off it.
      if(p.wall)s.lastWall=time;
      if(p.jumpTime<.05&&time-(s.lastWall??-9)<.07&&!p.secondJump)s.wallAt=time-p.jumpTime;
      if(s.jumpAge===0)s.leapY=travelHeight(p)-(p.vy||0)*min(dt,p.jumpTime??dt);
      s.drive=sync(s.drive,smooth((speed-141)/287),16);
      const runTarget=p.ground&&(a==='run'||a==='bow')?smooth((speed-14)/86):0;
      s.run=sync(s.run,runTarget,runTarget?19:23);
      // Stay loaded on a held or buffered cut. A released key gradually
      // settles onto the same foot instead of stepping back for one frame.
      const queued=a==='attack'&&p.ground&&(p.lastAttack||p.inputStrike>0);
      s.link=sync(s.link||0,queued?1:0,queued?31:15);
      const active=a==='attack'||a==='parry';
      s.guard=sync(s.guard||0,active?1:0,active?17.4:3.48);
      s.air=sync(s.air,!p.ground&&a!=='dead'?1:0,34);
      s.wall=sync(s.wall,p.wall===p.face&&a==='fall'?1:0,33);
      s.wind=sync(s.wind,clamp(speed/430),speed>400?9:6.8);
      s.turn=(a==='run'||a==='idle'||a==='jump'||a==='fall')?clamp(1-(time-s.turnStart)/(s.turnSpan||.19)):0;
      if(s.pivot){
        const {old,sign,start,end}=s.pivot;
        const mid=.079*clamp((start-.5)*2);
        if(p.face!==sign||p.progress>=end)s.pivot=null;
        else {
          s.oldFace=old;
          s.turn=p.progress<mid?mix(start,.5,p.progress/mid):
            min(start,.5)*(1-(p.progress-mid)/(end-mid));
        }
      }
      if(Number.isFinite(p.gait))s.phase=p.gait;
      else s.phase=(s.phase+dt*min(500,speed)/mix(126,224,clamp((speed-110)/320)))%1;
      s.time=time;s.ground=p.ground;
    }
    return s;
  }
  // One animated anchor determines the cable end and both the elbow and
  // wrist. Derive it from the swing progress, even when the camera paints
  // the rope before the actor. Never use a previous frame's hand position.
  // The moving carriage takes 1.136 s across the Switchyard. Each
  // support change leads the dangling legs by part of a beat. The elbow
  // catches first, the far knee trails, then the heels swing past the hips.
  // phase | pelvis | lumbar | turn | gaze | belt | free arm | arm pitch
  const trolley=curve([
    [0,-1,-81,.063,-.385,.015,.013,22,-84,-.32],
    [.063,-4,-76,.184,-.602,-.165,-.083,9,-83,-.179],
    [.134,-11,-76,.302,-.692,-.191,-.179,16,-98,-.397],
    [.219,-15,-83,.353,-.539,-.078,-.264,25,-115,-.624],
    [.298,-11,-81,.251,-.334,-.018,-.117,33,-136,-.883],
    [.401,-5,-78,.106,-.121,.072,.088,28,-145,-.998],
    [.523,3,-76,-.037,-.301,.081,.209,31,-144,-1.14],
    [.644,1,-79,.095,-.548,-.061,.136,31,-138,-.864],
    [.735,-4,-81,.183,-.438,-.023,-.014,40,-115,-.552],
    [.829,-1,-77,.05,-.216,.043,.135,39,-95,-.152],
    [.931,7,-78,-.139,.086,.138,.116,51,-94,.031],
    [1,4,-80,-.049,.22,.19,.048,47,-89,-.042]
  ]);
  // phase | back ankle X, lift, rotation | leading ankle X, lift, rotation
  const suspended=curve([
    [0,-23,0,0,22,0,0],
    [.054,-35,4,.487,13,2,.19],
    [.121,-46,11,.721,18,18,.153],
    [.217,-61,26,1.17,20,29,.129],
    [.285,-66,35,1.236,15,20,.29],
    [.381,-54,25,.993,20,11,.361],
    [.459,-31,18,.81,38,19,-.073],
    [.572,-13,15,.49,50,29,-.372],
    [.648,-21,11,.586,43,22,-.242],
    [.738,-42,15,.832,16,16,.056],
    [.829,-43,28,1.019,22,29,-.138],
    [.921,-22,22,.777,45,21,-.37],
    [1,-21,13,.579,37,5,-.214]
  ]);
  const rider=new Float64Array(10),heels=new Float64Array(7);
  function hookPose(p,aim){
    const u=clamp(p.progress||0), lift=sin(u*PI), follow=cos(PI*u);
    const gather=smooth((u-.15)/.33)*(1-smooth((u-.60)/.34));
    const rail=!!p.hook?.rail;
    const pose=rail?sample(trolley,u,rider):null;
    const x=rail?pose[1]:-5+4*follow, y=rail?pose[2]:-81+5*gather;
    const lean=rail?pose[3]:.24*follow-.08-.13*lift;
    const turn=rail?pose[4]:-.34+.52*lift;
    const shoulderX=x+44*sin(lean)-7*turn, shoulderY=y-44*cos(lean)-2*turn;
    const tx=p.hook?(p.hook.x-p.x)*p.face:shoulderX+120*cos(aim);
    const ty=p.hook?p.hook.y+8-p.y:shoulderY+120*sin(aim);
    const dx=tx-shoulderX,dy=ty-shoulderY;
    const span=rail?49+3.41*sin(u*PI*3)-1.83*gather:47+6*lift-9*gather;
    const distance=max(.01,hypot(dx,dy));
    const bias=rail?10.2+5.9*gather:0;
    const k=min(span,max(5,distance-2))/(rail?max(.01,hypot(dx+bias,dy)):distance);
    let gx=shoulderX+(dx+bias)*k,gy=shoulderY+dy*k;
    // A launch used to move the hand straight from the belt to above the
    // brow, in a single frame. The same short catch drives the rope *and*
    // the fingers, regardless of which layer the scene paints first.
    const catchUp=smooth((p.actionTime??u*(p.duration||.6))/(rail?.121:.081));
    if(catchUp<1){
      const s=states.get(p);
      if(s&&s.latch?.hook!==p.hook){
        const source=s.last;
        s.latch={hook:p.hook,x:(source?.fx??5)*(s.visibleFace||p.face)*p.face,y:source?.fy??-85};
      }
      gx=mix(s?.latch?.x??5,gx,catchUp)+sin(PI*catchUp)*24;
      gy=mix(s?.latch?.y??-85,gy,catchUp);
    }
    const a=atan2(ty-gy,tx-gx);
    return {x,y,lean,turn,lift,follow,gather,a,gx,gy,rail,pose};
  }
  function swingRail(b,q,u){
    const body=q.pose,shoe=sample(suspended,u,heels);
    const grip=smooth((u-.128)/.218)*(1-smooth((u-.592)/.172));
    const tug=sin(PI*smooth((u-.043)/.247));
    const flight=sin(u*PI);
    const shift=sin((u-.304)*TAU*1.484);
    // The hanging boots reverse a little after the hips. Keep the
    // calculated cable attachment unchanged through catch and release.
    const lag=flight*sin(TAU*(u-.12)), lead=flight*sin(TAU*(u-.04));
    lower(b,q.x,q.y,q.lean,body[6]-.04*lag,
      foot(shoe[1]-5*lag,shoe[2]-3*tug,shoe[3]+.09*lag),
      foot(shoe[4]-3*lead,shoe[5]-2*grip,shoe[6]+.055*lead),1);
    const handX=mix(body[7],q.gx-14.5*cos(q.a),grip);
    const handY=mix(body[8],q.gy-14.5*sin(q.a),grip);
    upper(b,handX,handY,mix(body[9],q.a+.34,grip),q.gx,q.gy,0,q.turn,body[5],1);
    b.flex=.063*shift-.064*tug+.103*grip;
    b.twist=.272*shift-.366*tug-.237*grip;
    b.slope=2.86*flight+2.68*tug-1.17*shift;
    b.torque=.413*sin((u-.197)*TAU*1.36);
    b.peel=.462*flight+.296*tug;
    b.sash=.726*flight-.315*shift;
    b.billow=.223*tug-.73*flight+.326*shift;
    b.riding=true;
  }
  // Where the line of light leaves the steel hand, as last drawn.
  // The scene draws a stand-in that inherits from the simulated hero, so the
  // hand is filed under both.
  const palms=new WeakMap();
  function tetherHand(p){
    const q=palms.get(p);
    return q?{x:p.x+q.x,y:p.y+q.y}:{x:p.x+(p.face||1)*30,y:p.y-128};
  }
  function hookHand(p) {
    if(p.hook?.tether)return tetherHand(p);
    const face=p.face===-1?-1:1;
    const reach=hookPose(p,atan2(sin(p.aim||0),cos(p.aim||0)*face));
    return {x:p.x+face*reach.gx,y:p.y+reach.gy};
  }
  const blendKeys=['x','y','lean','head','turn','gx','gy','angle','fx','fy','hands','hipRoll','sash','billow','run','flex','twist','slope','torque','peel','advance'];
  function blendBody(b,from,ratio,launch){
    for(const k of blendKeys)b[k]=mix(b[k],from[k],ratio);
    if(launch)return;
    applyFoot(b.back,from.back,ratio);
    applyFoot(b.lead,from.lead,ratio);
  }
  function lower(b,x,y,lean,roll,back,front,k) {
    b.x=mix(b.x,x,k);b.y=mix(b.y,y,k);
    b.lean=mix(b.lean,lean,k);b.hipRoll=mix(b.hipRoll,roll,k);
    applyFoot(b.back,back,k);applyFoot(b.lead,front,k);
  }
  function upper(b,gx,gy,angle,fx,fy,hands,turn,head,k){
    b.gx=mix(b.gx,gx,k);b.gy=mix(b.gy,gy,k);b.angle=mix(b.angle,angle,k);
    b.fx=mix(b.fx,fx,k);b.fy=mix(b.fy,fy,k);b.hands=mix(b.hands,hands,k);
    b.turn=mix(b.turn,turn,k);b.head=mix(b.head,head,k);
  }
  function locomotion(p,t,s){
    const beat=TAU*s.phase, gait=s.drive;
    const air=s.air, run=s.run;
    const breath=sin(t*2.33+.16*sin(.71*t)), shift=sin(.88*t)-.21*cos(1.72*t);
    const glance=smooth((sin(t*.84-1.25)-.78)/.22);
    const b={
      x:-1+2.24*shift,y:-80+1.7*breath+.52*shift,lean:.07+.026*shift+.014*breath,
      head:.013+.025*sin(t*2.03)-.113*glance,turn:-.38+.108*shift,
      gx:25+breath,gy:-86+breath*.88,angle:-.34+.026*breath,fx:12,fy:-81,hands:.97,
      run,air,flex:0,twist:0,slope:0,torque:0,peel:0,advance:0,hipRoll:.024*sin(t*2.44)-.025*shift,sash:0,billow:0,back:foot(-24),lead:foot(22)
    };
    // Relaxed guard. Breath lifts the front ribs and the shoulder strap
    // a moment before the belt shifts. The boots stay planted.
    if(p.action==='idle'){
      const ease=sin(t*.81+.31),look=sin(t*1.47-.79);
      b.x+=2.68*ease;
      b.lean+=.036*breath-.054*ease;
      b.hipRoll+=.058*ease;
      b.flex-=.067*breath+.026*look;
      b.turn+=.163*look;
      b.twist=.28*ease+.083*breath;
      b.slope=1.56*look-1.1*breath;
      b.torque=-.32*ease;
      b.peel=.163+.087*breath;
      b.head+=.05*look-.068*breath;
      b.sash+=.125*ease+.059*look;
      if(window.Nocturne?.active){
        const quiet=(1-run)*(1-air)*(1-(s.guard||0));
        const load=quiet*sin(t*.91+.69*sin(.66*t));
        const inhale=quiet*(.65*breath+.35*sin(t*2.33-.77));
        b.x+=1.33*load;b.gx+=.8*load;b.fx+=.76*load;
        b.y+=.49*inhale;b.lean-=.023*load;
        b.hipRoll+=.021*load;b.twist+=.075*load;
        b.slope+=.71*inhale;b.head+=.028*load+.017*inhale;
      }
      // The heel settles before the chest. Keep a guarded silhouette
      // briefly after a single cut rather than popping back to idle.
      // A quiet breath and a small check over the shoulder. The head
      // turns first, the belt follows without shuffling the feet.
      const watch=glance*(1-(s.guard||0))*(1-run);
      const breathe=sin(t*2.33-.68);
      b.advance+=watch*2.9+1.14*breathe;
      b.turn-=.351*watch;b.twist-=.26*watch;
      b.lean-=.077*watch;b.torque+=.26*watch;
      b.peel+=.148*watch;b.head-=.044*watch;
      b.slope+=watch*2.28+1.21*breathe;
      b.hipRoll+=.034*breathe;
      b.sash+=.105*watch;
      const guard=s.guard||0;
      b.x+=3.8*guard;b.y+=4.22*guard;
      b.flex+=.094*guard;b.lean+=.087*guard;
      b.turn+=.426*guard;b.peel+=.26*guard;
      b.torque+=.298*guard;b.head+=.038*guard;
    }
    if(run>.001){
      const swing=cos(beat-.29), load=cos(beat*2-PI*.455);
      const heel=cos(beat*2-.46),passing=sin(beat-.25);
      const commit=.2+.8*smooth((s.pace-105)/198);
      const rush=max(0,s.inertia)*commit,brake=max(0,-s.inertia)*(.43+.57*s.fast);
      const push=sin(beat*2-.74);
      // A walk passes over a straight supporting leg. At a sprint the
      // lowest point instead follows contact, between the flight phases.
      const bounce=mix(2.35*heel,5.38*load+.41*cos(4*beat-.72),gait);
      const first=s.runAt===undefined?0:commit*smooth((t-s.runAt)/.107)*(1-smooth((t-s.runAt-.117)/.257));
      const incline=.046+.317*gait+.115*rush-.184*brake+.124*first;
      const strideSpeed=mix(s.pace,abs(p.vx||0),.31);
      // The chest counter-rotates above the hips. The free arm drives up
      // ahead of the passing leg, dropping low on the way back.
      lower(b,-2.2+(1.64+1.62*gait)*swing+2*rush-4*brake+3*first,-80.3+6.2*gait+bounce+5.1*brake+2.2*rush+5.2*first,
        incline+(.016+.038*gait)*push,(.093+.042*gait)*swing+.041*passing,
        stride(s.phase+.5,strideSpeed),stride(s.phase,strideSpeed),run);
      const timing=beat+mix(-.31,.45,gait),arm=cos(timing);
      const drive=smooth((.36-arm)/1.36),trail=smooth(arm);
      const elbow=sin(timing-.31),arc=1-arm*arm;
      upper(b,30+13*swing,-91+6*gait-5*swing+bounce*.52,
        .145+.13*gait-.1*swing+.035*load,10+2*gait-arm*(22+16*gait)+4*elbow+3*rush,
        -81+bounce*.36-(7+7*gait)*trail-(11+17*gait)*drive+arc*3-3*elbow,
        0,(.36+.31*gait)*swing,.011+.062*gait+.016*sin(beat*2-.98)-.054*rush,run);
      // Shoulder and hip lead on opposite feet. Cloth catches up as the
      // elbow climbs to the front of the silhouette.
      const shoulder=cos(timing-.29),side=sin(timing-.51);
      const pump=run*(1-.74*air);
      b.flex=mix(b.flex,(.018+.037*gait)*push+.029*side,pump);
      b.twist=mix(b.twist,(.422+.27*gait)*shoulder+.11*side,pump);
      b.advance+=pump*(1.95*arm+1.47*rush-1.61*brake);
      b.lean+=pump*.023*passing;
      b.torque=mix(b.torque,-(.59+.68*gait)*cos(beat-.02),pump);
      b.head+=pump*(-.13*first-.02*load*gait);
      b.hipRoll+=pump*.05*gait*sin(beat-.4);
      b.slope=mix(b.slope,(2.22+1.18*gait)*side-.66*push,pump);
      b.peel=mix(b.peel,.463+.238*side,pump);
      b.sash=run*(.33*swing+.191*push+.3*rush-.42*brake);
      b.billow=run*(.135*load+.106*push+.33*rush+.55*brake);
    }
    const skid=(s.skid||0)*(1-air);
    if(skid>.01){
      // Heel out in front, seat dropped behind it, trailing toe dragging.
      // The chin stays level while everything below it tries to stop.
      const jolt=skid*skid;
      lower(b,-15,-63,-.4,-.14,foot(-27,0,.66),foot(50,0,-.22*jolt),skid);
      upper(b,b.gx-4,b.gy+6,b.angle-.1,-26-12*jolt,-118-8*jolt,0,-.2,.2,skid);
      b.flex+=.1*skid;b.twist-=.34*skid;b.slope+=3*skid;b.run*=1-.8*skid;
      b.armOut=skid;
    }
    if(air>.001){
      const age=p.jumpTime??s.jumpAge;
      const v=p.vy||0;
      const airborne=smooth(age/.079);
      const rise=smooth(-v/660), high=smooth((v+590)/470)*(1-smooth((v-34)/490));
      const drop=smooth((v+24)/628);
      const r=s.roll;
      const tuck=smooth(r/.239)*(1-smooth((r-.647)/.349));
      const drive=sin(PI*clamp(age/.133));
      const reach=sin(PI*clamp(age/.38));
      // Horizontal velocity can go to zero the instant a wall is hit.
      // The lifted knee and counterbalancing hand keep their momentum.
      const airSpeed=max(0,s.pace*.92+abs(p.vx||0)*.08);
      const still=1-smooth((airSpeed-60)/250);
      // Leave the roof from the toes. Lead with knee and elbow, settle
      // into a hang at the top, then present a heel for the landing.
      // Let the trailing heel lag the rising thigh. Extend the leading
      // boot on descent without relying on the previous platform height.
      const float=high*(1-tuck),travel=smooth(airSpeed/380);
      const catchHeel=smooth((v-230)/535);
      const kneeDrive=rise*reach+.57*float;
      // A standing leap gathers both knees under the chest; a running one
      // splits. A long fall treads the air, then reaches for the ground.
      const plummet=smooth((v-520)/420),tread=plummet*sin(age*7.2-.41)*.64;
      const back=baseFoot(-35+drop*11-10*reach-13*travel+still*(9+4*float)+5*tread,
        -37+rise*18+drop*13+7*drive-15*float-still*7*float,
        1.14-.52*drop+.13*reach+.2*float);
      const front=baseFoot(23+rise*6+12*travel-5*drop+3*catchHeel-still*(8*float)-6*tread,
        -34+rise*8+drop*24-14*float-15*kneeDrive+5*catchHeel+still*2*rise,
        -.06+.14*kneeDrive-.18*catchHeel+.16*float*still);
      const spread=still*high+plummet;
      const amount=air*(p.secondJump?1:airborne);
      const lean=.195-.276*drop+.162*tuck+.132*rise+.102*travel+.045*reach;
      lower(b,-3+6*drop,-78+7*rise+9*tuck,lean,-.132+drop*.25,back,front,amount);
      upper(b,38+9*drop,-105+15*drop+4*rise,.18-.47*drop,
        mix(52-30*still*rise-14*high,-40-13*plummet,drop)+4*tread,
        mix(-122-13*rise-6*reach+17*high,-104-24*plummet,drop)-5*tread,0,-.38+.82*drop,
        -.158+.393*drop+.14*tuck,amount);
      b.armOut=max(b.armOut||0,amount*(1-tuck)*max(drop,.6*spread));
      b.sash+=air*(rise*.42-drop*.51);
      b.billow=air*(-.36*rise+.79*drop+.41*tuck);
      b.flex+=air*(.062*drive-.132*high+.098*drop+.147*tuck);
      b.torque+=air*(-.423*rise+.264*drop-.337*tuck);
      b.twist+=air*(.221*drop-.401*high-.138*reach);
      b.slope+=air*(3.72*reach-2.23*drop);
      b.peel+=air*(.217+.352*high+.126*drop);
      b.y+=drive*4.25;
      b.lean+=amount*(.087*kneeDrive-.045*float);
      b.hipRoll+=amount*(-.064*kneeDrive+.083*catchHeel);
      b.fx+=amount*(-7*float+8*travel*reach);
      b.fy+=amount*(8*float-8*drive);
      b.twist+=amount*(.23*kneeDrive-.266*catchHeel);
      b.advance+=amount*(3*drive-2*float);
      b.billow+=amount*(.36*float+.22*catchHeel);
      b.head-=.117*drive;
      if(s.floating>.02){
        // Carried by warm air: limbs open, belly up into the draught.
        const z=s.floating,w=sin(t*3.1);
        lower(b,-2,-84+3*w,.62+.05*w,-.1,baseFoot(-52,-44+4*w,1.3),baseFoot(-16,-26-4*w,1.0),z*.9);
        upper(b,b.gx,b.gy,b.angle,34+3*w,-112-6*w,0,.1,-.42,z);b.armOut=max(b.armOut||0,z);
      }
      if(!p.secondJump&&age<.24&&s.leapY!==undefined){
        // Two frames of loaded thighs, then one long line from the toe that
        // is still on the roof to the crown, before the knee comes up.
        const sunk=1-smooth(age/.045),long=smooth(age/.05)*(1-smooth((age-.085)/.13));
        const gone=max(0,s.leapY-travelHeight(p)),reachDown=min(9,gone);
        const toe=baseFoot(-15-19*travel-6*long,floorOf(.86)+reachDown,.86+.2*long);
        const lead=baseFoot(mix(17+9*travel,9,still),mix(-24-19*long,floorOf(.7)+reachDown-3*long,still),.2+.5*still);
        const hold=max(sunk,long);
        applyFoot(b.back,toe,hold);applyFoot(b.lead,lead,hold*(.8+.14*still));
        b.y+=15*sunk-7*long;b.lean+=.2*sunk*(1-.4*travel)-.05*long*still;
        b.flex-=.1*long;b.head-=.16*long;b.x+=4*sunk;
        b.fx=mix(b.fx,-22,sunk);b.fy=mix(b.fy,-74,sunk);
      }
      const kick=s.wallAt===undefined?9:t-s.wallAt;
      if(kick<.34&&!p.wall){
        // Driven off the bricks: one leg still points at them, the whole
        // trunk is thrown across the shaft behind the leading fist.
        const k=smooth(kick/.02)*(1-smooth((kick-.13)/.2));
        lower(b,3,-80,.5,-.2,baseFoot(-55,-27,1.36),baseFoot(24,-50,.24),k);
        upper(b,34,-98,-.1,58,-126,0,-.4,-.3,k);
        b.flex-=.13*k;b.twist+=.4*k;
      }
      if(tuck>0){
        // The shoulders drive the spin, followed by the knees. Open
        // the trailing shin first so the silhouette unfurls in sequence.
        const open=smooth((r-.552)/.346), trail=sin(PI*r);
        const gather=smooth((r-.087)/.287)*(1-smooth((r-.57)/.253));
        const unwind=sin(PI*open);
        lower(b,-15+7*open,-72+4*trail,1.073+.112*gather-.22*open,-.183+.31*open,
          baseFoot(-37-6*open,-42-5*gather+20*open,1.36-.62*open),
          baseFoot(-15+34*open,-33-9*gather-1*open,.86-1.0*open),tuck);
        upper(b,8,-76,-.22,8+18*unwind,-52-17*open,0,-.458,1.05-.39*open,tuck);
        b.twist+=tuck*(.34*unwind-.23*gather);
        b.flex+=tuck*(.058*gather-.123*unwind);
        b.slope-=tuck*3.14*unwind;
        b.billow=mix(b.billow,.2+.45*sin(r*TAU),tuck);
      }
      if(s.wall>.001){
        // Brace against the wall. Drive the trailing boot from descent
        // distance, keeping the forward boot and palm against the wall.
        const slide=travelHeight(p)*.048, settle=sin(slide), drag=cos(slide);
        lower(b,-15+1.6*settle,-76+1.8*drag,-.33+.04*drag,.21-.06*settle,
          baseFoot(-28+5*drag,-13-4*settle,.9+.13*drag),
          baseFoot(12,-36+2*drag,-1.37+.045*drag),s.wall);
        upper(b,-16-2*settle,-89+3*drag,-1.78,13,-121-3*settle,0,.42+.07*drag,.14-.045*settle,s.wall);
      }
    }
    if(p.ground){
      const age=p.landTime??s.landAge;
      const load=.42+.58*clamp(((p.landingSpeed??600)-260)/620);
      const moving=smooth(abs(p.vx||0)/380);
      const absorb=.073-.016*moving;
      const crouch=smooth(age/absorb)*(1-smooth((age-absorb)/(.202-.056*moving)))*load;
      const chest=smooth((age-.014)/absorb)*(1-smooth((age-absorb-.02)/(.203-.059*moving)))*load;
      const chin=smooth((age-.03)/absorb)*(1-smooth((age-absorb-.03)/(.189-.041*moving)))*load;
      const rebound=sin(PI*clamp((age-.18)/.194))*load;
      if(age<.38){
        b.y+=crouch*(20-7*moving)-rebound*2.2;b.x+=crouch*(6-3*moving);
        b.lean+=chest*(.337-.167*moving)-rebound*.052;
        b.head+=chin*(.218-.098*moving)-.055*chest;
        b.gy+=crouch*20;b.gx+=crouch*9;b.angle+=crouch*.43;
        b.fx+=12*crouch;b.fy+=crouch*14;b.sash+=crouch*.4;
        b.billow+=.74*crouch-.07*rebound;
        b.flex+=.103*chest-.033*rebound;
        b.torque-=.374*crouch;
        b.twist+=.531*crouch;
        b.peel+=.38*crouch;
        b.slope+=crouch*4.52;
        applyFoot(b.back,foot(-35,0,.31),(.82-.57*moving)*crouch);
      }
      // From a great height the knees are not enough: a fist meets the
      // roof, the chin comes up first, and only then does he stand.
      const heavy=smooth(((p.landingSpeed??0)-930)/170)*(p.action==='idle'||p.action==='run'?1:0);
      if(heavy>0&&age<.72){
        const calm=1-moving,span=mix(.13,.27,calm);
        const down=smooth(age/.05)*(1-smooth((age-span)/(.16+.14*calm)))*heavy;
        const rise=smooth((age-.12)/.16);
        const k=down*(1-.45*moving);
        lower(b,2+5*moving,-42-9*moving,.72-.16*rise,-.1,foot(-44,0,.72),foot(33),k);
        upper(b,b.gx+7*calm,-52,-.5,mix(b.fx,38,calm),mix(b.fy,-9,calm),0,.24,-.42-.34*rise,k);
        b.flex+=.12*k;b.slope+=5*k;b.handGround=k*calm;
      }
    }
    // Faster than legs can turn over: sit into it and let the soles plane
    // on the wet deck until the run can take the speed back.
    if(s.slideIn>.02&&p.ground&&!s.turn&&(p.action==='run'||p.action==='idle')){
      const k=s.slideIn*smooth(s.landAge/.04)*(1-smooth((s.landAge-.15)/.15));
      if(k>.01){
        lower(b,-7,-48+.7*sin(t*37),-.2,-.12,foot(-27,0,.46),foot(47,0,-.12),k);
        upper(b,b.gx,b.gy,b.angle,mix(b.fx,-36,k),mix(b.fy,-88,k),0,-.3,.18,k);
        s.skid=max(s.skid||0,k);b.slope+=3*k;b.billow+=.1*k;
      }
    }
    if(s.turn>0&&!s.pivot){
      // Brake on the leading heel. Face the new direction as the shoulders
      // cross the hips, before the simulation has reversed all momentum.
      const u=1-s.turn, k=sin(PI*u)*s.turnSpeed, squat=smooth(k)*(1-air);
      const lookAhead=sin(PI*smooth(u/.63))*s.turnSpeed;
      b.head-=.15*lookAhead;b.slope+=3*lookAhead;b.twist-=.23*lookAhead;
      const drive=sin(PI*clamp((u-.5)*2))*s.turnSpeed;
      lower(b,0,-65,.016,-.018,foot(-28),foot(30),squat);
      b.lean+=.147*drive-.072*k;
      b.turn*=1-.92*squat;
      b.head+=k*.08;
      b.fx=mix(b.fx,8,squat);b.fy=mix(b.fy,-74,squat);
      b.billow+=.26*k+.21*drive;
      b.sash+=.59*k;
    }
    return b;
  }
  // Hang the whole body from a hand: shoulder, hip and heels each lag the
  // one above, so the grip never leaves the rope whatever the feet do.
  function hangFrom(b,gx,gy,lean,trail,reach,back,front,bend=0){
    const sx=gx-reach*sin(lean)+5,sy=gy+reach*cos(lean);
    const x=sx-46*sin(lean),y=sy+46*cos(lean);
    lower(b,x,y,lean,-.1*sin(trail),
      baseFoot(x-back*sin(trail+.16)-6,y+back*cos(trail+.16)-bend,.75+trail*.7),
      baseFoot(x-front*sin(trail-.2)+7,y+front*cos(trail-.2)-bend*1.5,.35+trail*.6),1);
  }
  // Street furniture. The sim names the hold and where the hand is; every
  // pose below is solved from that point, not from the collision body.
  function parkour(p,s,b,t){
    const kind=s.pose;
    if(!kind)return;
    const face=s.visibleFace||p.face||1,age=t-(s.poseAt??t),take=smooth(age/.07);
    const hold=p.poseGrip,gx=hold?(hold.x-p.x)*face:16,gy=hold?hold.y-p.y:-158;
    const vx=(p.vx||0)*face,vy=p.vy||0,jolt=sin(PI*clamp(age/.3))*(1-clamp(age/.3));
    const air=()=>{b.run=0;b.air=1;b.flex=b.twist=b.torque=b.slope=0;b.peel=.3};
    if(kind==='tether'){
      // Light thrown from the steel hand. Three beats, read from the clock
      // of the rope: whip the arm out, fold against the pull, then fly long
      // and flat behind the hand with the boots last.
      const q=p.hook||{x:p.x+face*200,y:p.y-240,t:age,slack:.1};
      const cast=q.t,since=q.t-q.slack,speed=hypot(vx,vy);
      const whip=smooth(cast/.075),fold=since<0?0:smooth(since/.045)*(1-smooth((since-.055)/.1));
      const fly=since<0?0:smooth((since-.05)/.12),cock=sin(PI*clamp(cast/.07))*(1-fly);
      const climb=atan2(-vy,max(60,vx)),long=max(.3,min(1.3,(PI/2-climb)*.95));
      air();
      const lean=mix(mix(.1-.24*cock+.16*whip,-.12,fold),long,fly*clamp(speed/420));
      const x=mix(-5+5*whip,-9,fold),y=mix(-80,-77,fold)+5*fly;
      const trail=mix(.5,lean+.42,fly)+.05*sin(t*23)*fly,far=trail-.24-.05*sin(t*19+1)*fly;
      const back=mix(57,63,fly),front=mix(48,61,fly);
      const l=baseFoot(x+mix(24,-front*sin(far)+5,fly),y+mix(47,front*cos(far),fly),.3+far*.75*fly),
          r=baseFoot(x-back*sin(trail),y+back*cos(trail),.7+trail*.55);
      // Knees jump to the chest as the line bites.
      applyFoot(l,baseFoot(x+27,y+36,.24),fold);applyFoot(r,baseFoot(x+5,y+43,.75),fold);
      lower(b,x,y,lean,-.16*fold-.1*fly,l,r,1);
      const sx=x+46*sin(lean)+4,sy=y-46*cos(lean),ax=(q.x-p.x)*face-sx,ay=q.y-p.y-sy;
      let aim=atan2(ay,ax);
      // Past the anchor the arm lets the line go by over the shoulder.
      if(ax<0)aim=-PI/2-.55*clamp(-ax/70);
      const wind=mix(aim+2.5,aim,whip),span=mix(mix(32,53,whip),33,fold);
      const hx=sx+span*cos(wind),hy=sy+span*sin(wind);
      upper(b,b.gx,b.gy,.2,sx-mix(30,40,fly),sy+mix(8,27,fly)-16*cock,0,mix(.46,-.4,whip)+.2*fold,mix(-.18,-.52,fly),1);
      b.flex=.16*fold-.06*cock-.05*fly;b.twist=mix(-.45,.5,whip)-.2*fold;b.slope=-7*whip+5*cock;b.torque=.4*cock-.3*fold;
      b.peel=.5+.3*fly;b.head-=.3*fly*clamp((lean-.35)/.8);b.draft=.55*fly;b.billow+=.12*fold;
      b.armOut=1;b.gripTo={x:hx,y:hy,k:smooth(cast/.03),rot:wind};b.tether=fly;
    }else if(kind==='reel'){
      // Someone light on the other end: throw, bite, then haul the line
      // back past the hip with the whole trunk and let them come.
      const q=p.hook||{x:p.x+face*200,y:p.y-80,t:age,slack:.055};
      const whip=smooth(q.t/.045),yank=smooth((q.t-q.slack)/.085),settle=smooth((q.t-q.slack-.09)/.1);
      const low=yank*(1-.4*settle);
      if(p.ground){b.run=0;lower(b,mix(5,-13,yank),-68+8*low,mix(.2,-.26,yank),.1*yank,foot(-34,0,.2*(1-yank)),foot(mix(37,31,yank),0,-.16*low),1)}
      else{air();lower(b,-4,-79,mix(.12,-.3,yank),-.12*yank,baseFoot(-27,-24,.8),baseFoot(22+8*yank,-34-9*yank,.1),1)}
      const sx=b.x+46*sin(b.lean)+4,sy=b.y-46*cos(b.lean),aim=atan2(q.y-p.y-sy,max(20,(q.x-p.x)*face-sx));
      const wind=mix(aim+2.2,aim,whip),span=mix(34,53,whip);
      const hx=mix(sx+span*cos(wind),sx-13,yank),hy=mix(sy+span*sin(wind),sy+29,yank);
      upper(b,b.gx,b.gy,.2,sx+mix(-32,33,yank),sy+mix(14,-4,yank),0,mix(.5,-.55,yank),-.12+.1*yank,1);
      b.twist=mix(.45,-.65,yank)*(1-.35*settle);b.torque=-.5*yank*(1-settle);b.flex=-.1*yank;b.slope=mix(-4,5,yank);
      b.billow+=.3*yank*(1-settle);b.armOut=1;b.gripTo={x:hx,y:hy,k:smooth(q.t/.025),rot:mix(wind,-.5,yank)};
    }else if(kind==='zip'){
      // Loaded shoulder, long body, ankles crossed; the hips lag the pulley
      // and the free arm rides the wind for balance.
      const rush=clamp(abs(p.vx||vx)/760),sway=sin(t*5.1)*.05*(1-rush*.4);
      const lean=.16+.5*rush+sway+.34*jolt;air();
      hangFrom(b,gx,gy,lean,lean+.3*rush+1.4*sway,49-5*jolt,60,63,9+9*jolt);
      const breeze=sin(t*9.3);
      upper(b,b.gx,b.gy,.2,b.x-26-18*rush,b.y-42+4*breeze,0,-.35,-.34-.28*rush,1);
      b.flex=-.07-.08*rush+.03*sin(t*5.1-.7);b.twist=-.3;b.slope=-5;b.peel=.6;
      b.gripTo={x:gx,y:gy,k:take,rot:-1.3+lean*.4};b.armOut=take;b.draft=.35*rush;
    }else if(kind==='swing'){
      const tilt=-(p.poseAngle||0)*face,rate=(p.poseRate||0)*face;air();
      // Pump: heels shoot forward on the way up in front, tuck behind.
      const pump=max(-.75,min(.75,rate*.24)),up=smooth(abs(tilt)/.8);
      hangFrom(b,gx,gy,tilt-pump*.16,tilt-pump+.3*jolt,46-4*jolt,58,63,7+10*up);
      upper(b,b.gx,b.gy,.2,gx-3,gy+17,0,-.2+.4*pump,-.25-.2*tilt-.12*pump,1);
      b.flex=-.14*pump-.05;b.hipRoll=-.15*pump;b.twist=.25*pump;b.slope=-4;b.peel=.55;
      const rope=-tilt;
      b.gripTo={x:gx,y:gy,k:take,rot:-1.5+rope*.6};
      b.handTo={x:gx-sin(rope)*17,y:gy+17*cos(rope),k:take};
      b.billow+=.2*abs(pump);
    }else if(kind==='climb'){
      // Opposite hand and foot travel together; the hip swings away from
      // the reaching arm and the chest is pulled in as the elbow closes.
      const q=(p.poseDist||0)/62*PI,a=sin(q),c=cos(q),moving=clamp(abs(vy)/90);air();
      const wall=17,pull=abs(c)*moving;
      lower(b,-9-3*pull,-76+3*abs(a)*moving,.17-.05*pull,.13*a,
        baseFoot(wall-7,-15+17*a,.12+.3*max(0,-a)),baseFoot(wall-3,-15-17*a,.12+.3*max(0,a)),1);
      upper(b,b.gx,b.gy,.2,wall+3,-142+23*a,0,.32*a,-.3-.05*moving,1);
      b.twist=.5*a;b.slope=6*a;b.torque=-.4*a;b.peel=.3;b.flex=-.04+.05*pull;
      b.gripTo={x:wall+3,y:-142-23*a,k:take,rot:-1.35};
      b.handTo={x:wall+3,y:-142+23*a,k:take};
    }else if(kind==='wallrun'){
      // Nearly level sprint: soles on the plaster, body falling uphill.
      const q=(p.poseDist||0)/150*TAU,a=sin(q),c=cos(q);air();
      const x=-4,y=-74+3*cos(q*2);
      lower(b,x,y,.44,.12*a,baseFoot(x-6+38*a,-20-15*max(0,c),.5-.5*a),baseFoot(x+6-38*a,-20-15*max(0,-c),.5+.5*a),1);
      upper(b,b.gx,b.gy,b.angle,34+8*a,-132+4*c,0,.5,-.2,1);
      b.twist=.35*a;b.slope=7+3*c;b.peel=.6;b.armOut=take;b.run=0;
    }else if(kind==='hang'||kind==='gull'||kind==='ledge'){
      const ledge=kind==='ledge',sway=sin(t*2.7)*.045+jolt*.22;air();
      const lean=ledge?-.05:max(-.6,min(.6,vx/1300))+sway;
      hangFrom(b,gx-(ledge?9:0),gy,lean,ledge?-.1:lean*1.5+sway,48-7*jolt,60,62,ledge?0:6);
      if(ledge){
        // Toes find the brick and take a little of the weight.
        applyFoot(b.lead,baseFoot(gx-2,b.y+34+2*sin(t*2.7),-1.2),take);
        applyFoot(b.back,baseFoot(gx-9,b.y+52,-.95),take);
      }
      upper(b,b.gx,b.gy,.2,gx-7,gy,0,.1,ledge?-.42:-.24,1);
      b.slope=-2;b.peel=.5;b.flex=-.06-.1*jolt;b.twist=.1*sin(t*2.7);
      b.gripTo={x:gx+5,y:gy,k:take,rot:ledge?-.2:-1.4};b.handTo={x:gx-8,y:gy,k:take};
    }else if(kind==='mantle'){
      // Pull, chest over the edge, knee up, stand. The palms stay planted
      // until the hip has passed them.
      const u=clamp(p.poseU??age/.34),pull=smooth(u/.42),over=smooth((u-.3)/.36),stand=smooth((u-.72)/.28);air();
      const low=mix(gy+94-52*pull,-38,over);
      lower(b,mix(gx-26+8*pull,-6,over),mix(low,-78,stand),mix(.06+.62*pull,.1,stand)+.3*over*(1-stand),.2*over*(1-stand),
        baseFoot(mix(gx-18,-34,over),mix(low+58-14*pull,floorOf(.6)-6*(1-stand),over),mix(.9,.6*(1-stand),over)),
        baseFoot(mix(gx-6,20,over),mix(low+40-30*pull,floorOf(0)-9*sin(PI*over),over),.1),1);
      const free=1-smooth((u-.6)/.25);
      upper(b,b.gx,b.gy,.2,gx-3,gy,0,.1,-.3*(1-stand),1);
      b.flex=.12*pull*(1-stand);b.slope=-4*pull*(1-stand);
      b.gripTo={x:gx+9,y:gy-1,k:take*free,rot:.1};b.handTo={x:gx-2,y:gy,k:take*free};
    }else if(kind==='slide'){
      // Sit back on the rear heel and steer with the front one.
      const down=(p.poseAngle||0)*face,rush=clamp(abs(p.vx||0)/600),chatter=sin(t*31)*.7*rush;
      b.air=0;b.run=0;
      lower(b,-9,-45+chatter,-.3-.12*rush+.45*max(0,down),-.14,foot(-20,0,.52),foot(49,0,-.12),1);
      upper(b,16,-52,-.3,-38+3*sin(t*7),-94+5*sin(t*5.3),0,-.34,.24-.3*max(0,down),1);
      b.flex=.13;b.twist=-.3;b.slope=4;b.peel=.5;b.armOut=take;b.draft=.3*rush;
    }else if(kind==='crouch'){
      const breath=sin(t*2.33);
      b.run=0;
      lower(b,-5,-46+1.1*breath,.42+.02*breath,.03,foot(-33,0,.6),foot(27),1);
      upper(b,20,-52,-.3,b.fx,b.fy,b.hands,-.1,-.3,1);
      b.flex=.17;b.slope=2;
      const cat=p.petCat&&t-p.petCat.at<.15?p.petCat:null;
      s.petting=mix(s.petting||0,cat?1:0,1-Math.exp(-9*s.dt));
      if(cat){
        const stroke=.5+.44*sin(t*8.8);
        s.petAt={x:(mix(cat.x,cat.backX??cat.x,stroke)-p.x)*face,y:mix(cat.y,cat.backY??cat.y,stroke)-p.y};
      }
      if(s.petting>.02&&s.petAt){
        // Let the palm brush the fur, settling lower for a kitten or a roll.
        const z=s.petting,lower=clamp((s.petAt.y+31)/17);
        b.handTo={x:max(20,min(69,s.petAt.x)),y:min(-9,s.petAt.y-3.8+.6*cos(t*8.8)),k:z};
        b.head+=.3*z;b.lean+=(.3+.08*lower)*z;b.x+=5*z;b.y+=(5+6*lower)*z;b.slope+=3*z;b.twist+=.3*z;
      }
    }else if(kind==='brace'){
      lower(b,3,-63+1.5*sin(t*11),.5,.05,foot(-41,0,.42),foot(29),1);
      upper(b,b.gx,b.gy,b.angle,31,-118+2*sin(t*13),0,.2,.2,1);
      b.flex=.1;b.armOut=take;b.draft=.7;
    }
  }
  // Long waits. One small habit at a time, chosen by the clock, dropped the
  // moment anything happens. Returns the pose offsets through b.
  function habits(p,s,b,t){
    s.idleAge=p.action==='idle'&&p.ground&&!s.pose&&!p.machineMounted?(s.idleAge||0)+s.dt:0;
    const foe=p.tracked&&p.tracked.hp>0&&abs(p.tracked.x-p.x)<520;
    const ease=s.idleAge>2.3&&!foe&&!calm()?1:0;
    s.relax=s.idleAge?clamp((s.relax||0)+(ease?1:-2.2)*s.dt/.62):0;
    if(s.relax>0){
      // Off guard: one boot steps in, then the other, and he stands to his
      // full height. From a distance this alone says that nothing is wrong.
      const q=smooth(s.relax),one=smooth(s.relax*2),two=smooth(s.relax*2-1),fx=b.lead.x,bx=b.back.x;
      const breath=sin(t*2.33);
      lower(b,1.5,-86.5+1.1*breath,.035,.02,b.back,b.lead,q);
      applyFoot(b.lead,foot(mix(fx,17,one),7*sin(PI*one),-.1*sin(PI*one)),1);
      applyFoot(b.back,foot(mix(bx,-15,two),7*sin(PI*two),.3*sin(PI*two)),1);
      b.flex*=1-.6*q;b.twist*=1-.5*q;b.head-=.05*q;
    }
    if(s.idleAge<3.2||calm()||foe)return;
    const n=Math.floor((s.idleAge-3.2)/4.6),u=(s.idleAge-3.2)%4.6;
    const env=(a,z,e=.35)=>smooth((u-a)/e)*(1-smooth((u-z)/e));
    // A cat in reach always wins his attention.
    const cat=window.RainCats?.list?.().find(c=>abs(c.x-p.x)<150&&abs((c.b?c.b.y:p.y)-p.y)<30&&(c.x-p.x)*p.face>-20);
    const act=cat&&n%2===0?4:[0,1,2,3][(n+(p.landSeed||0))%4];
    if(act===0){
      // Clear the rain: half the blade comes free, the whole hip snaps the
      // scabbard down, and the steel goes home with a nod.
      const open=env(.3,2,.22),snap=sin(PI*clamp((u-.95)/.24)),after=sin(PI*clamp((u-1.17)/.3)),wind=smooth((u-.6)/.3)*(1-smooth((u-.95)/.08));
      b.click=open*(.5+.06*snap);b.clickGlow=open*(.5+.5*sin(PI*clamp((u-.4)/.6)));
      b.sayaTilt=.3*wind-.62*snap+.16*after;
      b.hipRoll-=.2*snap;b.torque+=.7*snap-.3*wind;b.y+=3*open+6*snap;b.x+=3*open;b.lean+=.1*open+.09*snap-.06*wind;b.head+=.24*open;b.twist+=.3*open;
      b.billow+=.5*snap;
      const home=sin(PI*clamp((u-2.2)/.35));b.head+=.16*home;b.y+=1.6*home;
      if(snap>.5&&s.shakeN!==n){s.shakeN=n;s.shake=true}
    }else if(act===1){
      // Settle the collar, then throw the cape clear of the shoulder with a
      // sweep of the whole arm so that it fills and falls again.
      const up=env(.3,1.75,.3),tug=sin(PI*clamp((u-.85)/.28))+sin(PI*clamp((u-1.25)/.28));
      const fling=smooth((u-1.75)/.2)*(1-smooth((u-2.5)/.4)),gust=sin(PI*clamp((u-1.75)/.75));
      b.head-=.12*up-.09*tug;b.lean-=.05*up+.07*fling;b.slope-=3.4*tug+4*fling;b.twist+=.14*up-.5*fling;b.y-=1.4*tug;
      b.collarHand=fling>.01?{k:1-smooth((u-2.6)/.35),low:{x:mix(17,-47,fling),y:mix(-124,-112,fling)-16*sin(PI*fling)}}:{k:up,tug};
      b.toss=gust;b.peel+=.35*gust;
    }else if(act===2){
      // Arm out at full stretch, palm to the sky, face turned up after it.
      const up=env(.3,3,.5),palm=env(.55,2.7,.4);
      b.head-=.46*up;b.lean-=.1*up;b.flex-=.09*up;b.y-=1.6*up;b.slope-=3*up;b.twist+=.3*palm;
      b.collarHand={k:palm,low:{x:53,y:-117+2.2*sin(t*2.6)}};b.palmRain=palm;
    }else if(act===3){
      // Weight onto the other hip and a long look back down the street.
      const back=env(.3,3,.4);
      b.x-=4*back;b.hipRoll+=.13*back;b.y+=2.6*back;b.lean-=.08*back;b.turn-=.4*back;b.twist-=.7*back;
      b.slope+=3*back;b.head+=.03*back;b.glance=smooth((u-.35)/.3)*(1-smooth((u-3)/.3));
    }else{
      const near=env(.3,3.6,.45),d=(cat.x-p.x)*p.face;
      b.head+=(.4+.06*sin(t*1.9))*near;b.lean+=.34*near;b.y+=12*near;b.flex+=.08*near;b.x+=2*near;
      b.collarHand={k:near,low:{x:max(26,min(54,d*.7)),y:-52+4*sin(t*3.4)}};
    }
  }
  // The sim owns time. Pressure, release and the overswing on a miss
  // are continuous changes of pose, independent of the display frequency.
  // Stance on a moving board. The deck, rather than p.vx, supplies wind
  // and vertical load. Keep both ankles pinned in deck space; only the
  // initial step to a wider stance can lift a heel.
  function balance(p,s,b,t){
    const deck=p.ground&&p.machineMounted?p.surface:null;
    const kind=deck?.machineKind;
    let q=s.mount;
    if(!kind&&!q)return;
    if(kind&&kind!==q?.kind)q=s.mount={kind,amount:0,tilt:0,drop:0,rush:0,surge:0,air:0};
    if(!kind&&p.action!=='idle'){s.mount=null;return}
    const dt=s.dt;
    const fast=1-Math.exp(-21*dt),slow=1-Math.exp(-10*dt);
    q.amount=mix(q.amount,kind?1:0,kind?fast:slow);
    if(!kind&&q.amount<.003){s.mount=null;return}
    const velocity=max(-1,min(1,(deck?.vx||0)/680));
    q.rush=mix(q.rush,velocity,fast);
    q.drop=mix(q.drop,max(-1,min(1,(deck?.vy||0)/385)),fast);
    q.tilt=mix(q.tilt,deck?.pitch||0,fast);
    q.surge=mix(q.surge,deck?.pulse||0,fast);
    q.air=mix(q.air,abs(q.rush),slow);
    const w=q.amount,bank=q.tilt,load=q.drop,air=q.rush,pulse=q.surge;
    const kite=q.kind==='kite',boat=q.kind==='skiff',wheel=q.kind==='rail';
    const pendulum=q.kind==='swing',lift=q.kind==='hoist';
    const lens=q.kind==='prism',bell=q.kind==='reflect';
    // Lean into rail brakes, drive the swing with the hips, and absorb the
    // water with a deeper stance than on a winch carriage.
    const bob=sin(t*(boat?5.4:kite?5:wheel?13:2.4));
    const response=pendulum?-bank:wheel?load:bank;
    const lean=pendulum?.19*air-.22*bank:kite?.104+.106*load:
      wheel?.226+.091*air+.094*load:boat?.148+.073*air+.103*bank:
      lift?.026-.067*load:lens?-.055+.076*bank:.04;
    const bend=boat?12+3.4*bob+4*load:wheel?14+2*bob+2.7*load:
      pendulum?14-8*abs(bank)+5*abs(air):kite?6+2*bob-3*bank:lift?4+3*load:lens?3:6;
    const arm=p.action==='idle'?(s.returnHand?smooth((t-s.enter)/.15):1):0;
    const stand=w*(p.action==='parry'||p.action==='bow'?.26:1);
    b.x+=stand*(3.7*air+5.4*response+1.9*bob);
    b.y+=stand*(bend-2.27*pulse);
    b.lean+=stand*lean;
    b.head+=stand*((lens?-.282:lift?-.19:pendulum?-.12:0)+.093*response-.09*pulse-lean*.48);
    b.slope+=stand*(2.8*response-2.3*air);
    b.hipRoll+=stand*(.112*response-.024*bob);
    b.twist+=stand*(.33*response+.082*bob);
    b.torque-=stand*(.36*response+.126*bob);
    b.turn+=stand*(.26*response+.18*air);
    b.billow+=w*(.29*q.air+.23*load+.134*pulse);
    b.peel+=w*(.39*q.air+.19*abs(load));
    b.sash+=stand*(.31*response+.21*pulse);
    if(!lens&&!bell){
      const spread=(kite||lift?5:9)*w;
      b.lead.x+=spread;b.back.x-=spread;
    }
    // The inner line of the glider runs from (69,-8) to (33,-181).
    // Derive the wrist from that line, even as the wing changes pitch.
    if(arm&&(!bell&&!lift)){
      const z=arm*w;
      const y=kite?-114-7*bank:lens?-140+14*bank:pendulum?-106-21*bank:
        boat?-91+16*load+7*bob:-101+15*response;
      const x=kite?69+36*(y+8)/173:lens?40+4*bank:pendulum?41+12*air:
        boat?54-5*load:46+2*load;
      b.bridle={x,y,z,open:boat||pendulum||wheel,angle:kite?-.97:lens?-.62+.24*bank:-.09+.29*response,lens,pulse};
    }
    b.draft=w*(.63*q.air+.17*abs(load)+.066*bob);
  }
  function impulse(p,u){
    if(p.swingId&&p.contactSwing===p.swingId){
      const age=max(0,u-max(.275,p.contactPhase||0));
      const metal=p.contactMetal, heavy=p.combo===3;
      const stop=heavy?.072:p.combo===2?.087:.103;
      const pressure=sin(PI*smooth(age/stop))*(metal?1.19:.93);
      const follow=sin(PI*smooth((age-stop*.467)/.172));
      return {pressure,follow,over:0};
    }
    // The last valid contact happens at .332. Do not anticipate a miss.
    const over=smooth((u-.332)/.104)*(1-smooth((u-.476)/.18));
    return {pressure:0,follow:0,over};
  }
  // The wrist, the visible edge and the exterior spark share one pose.
  function cutWrist(p,f,u,air,close){
    const normal=77;
    const plunge=plunging(p);
    const lowTarget=plunge&&!p.tracked&&p.contactSwing!==p.swingId;
    const height=lowTarget?max(14,normal-floorRoom(p)):
      Number.isFinite(p.contactHeight)?p.contactHeight:normal;
    const loft=smooth((height-122)/42);
    const track=moveFor(p),heavy=!!track.heavy,rise=!!track.rise,straight=track===reply||track===passage;
    const delay=heavy?loft*.063:loft*.028;
    const reach=smooth((u-.17-delay)/(.103-delay))*(1-smooth((u-.394)/.14));
    const offset=max(-88,min(82,height-normal))*reach;
    const {pressure,follow,over}=impulse(p,u);
    const sign=rise?-1:straight?.22:1;
    const drive=follow*.69+over;
    const fall=plunge?smooth((u-.259)/.102)*(1-smooth((u-.451)/.137)):0;
    const drawAcross=plunge?sin(PI*smooth((u-.206)/.067)):0;
    const under=plunge?(1-smooth((height-14)/37))*(1-smooth(((p.contactDistance??167)-50)/60))*reach:0;
    const compress=track===passage?(1-smooth(((p.contactDistance??167)-50)/24))*reach:0;
    const above=(track===passage?1-smooth(((p.contactDistance??167)-22)/31):
      track===reply?.62*(1-smooth(((p.contactDistance??167)-41)/31)):0)*smooth((height-129)/32)*reach;
    const x=f[4]-24.8*above-9*compress+8.2*drawAcross-4.36*fall-15*under-close*20-tight(p,u)*(heavy?29:17)+drive*(rise?3:6)-pressure*(heavy?6.4:4.8);
    const lift=rise?0:smooth((height-134)/26)*reach;
    const y=f[5]-10.2*above+air*5-6.1*drawAcross-7.58*fall-3*close-offset*.36-(heavy?18:13)*lift+
      sign*(drive*(rise?8.6:heavy?2.5:4.6)-pressure*(heavy?6.1:3.7));
    const a=f[6]-.187*above+.217*fall+.337*under*(1-fall)-offset*.0076-(heavy?.19:.123)*lift+
      sign*(over*(rise?.201:heavy?.111:.158)+follow*.037-pressure*(heavy?.091:.079));
    return {x,y,angle:a,projection:depth(y,a,floorRoom(p)),pressure,follow,over};
  }
  function proximity(p,u){
    return (1-smooth(((p.contactDistance??167)-72)/60))*smooth((u-.12)/.147)*(1-smooth((u-.51)/.20));
  }
  function tight(p,u){
    // A point-blank opponent needs a short wrist line and a withdrawn hip.
    return (1-smooth(((p.contactDistance??167)-34)/25))*
      smooth((u-.185)/.085)*(1-smooth((u-.46)/.22));
  }
  function actionPath(p,track,u,f,close) {
    const heavy=!!track.heavy,rise=!!track.rise;
    const plunge=plunging(p);
    const mass=sample(plunge?plungeMass:track.mass?track.mass:rise?inside:heavy?crown:track===reply?answer:track===passage?glide:across,u,body);
    const high=max(-1,min(1,((p.contactHeight??77)-77)/76));
    const load=smooth((u-.054)/.239)*(1-smooth((u-.457)/.31));
    const lift=high*load;
    const distance=(1-smooth(((p.contactDistance??167)-43)/96))*load;
    const wrist=cutWrist(p,f,u,plunge?0:p.ground?0:1,close);
    const {pressure,follow,over}=wrist, spill=over+.45*follow;
    // The shoulder glides forward before contact. No reactive vertical
    // translation of the pelvis when the farthest wrist changes height.
    const shoulder=smooth((u-.098)/.162)*(1-smooth((u-.506)/.245));
    const rewind=heavy?smooth((u-.074)/.069)*(1-smooth((u-.149)/.121)):0;
    const advance=(heavy?8.7:7.3)*shoulder-7.2*rewind;
    const x=mass[1]-10.3*distance+spill*(heavy?1.72:1.18)-pressure*(heavy?1.3:.78);
    const lean=mass[3]-.119*distance-.108*lift+.028*spill-.016*pressure;
    const contactAge=p.ground&&plunge?p.landTime??1:1;
    const cushion=sin(PI*smooth(contactAge/.143))*clamp((p.landingSpeed||0)/825);
    const y=mass[2]-lift*2.15+4.48*cushion;
    const turn=mass[4]-.044*distance-.142*pressure+.097*spill;
    const look=mass[5]-.046*lift-.025*pressure+.026*spill;
    const roll=mass[6]+pressure*.018-over*.016;
    if(p.ground||plunge){
      // Foreshorten projected reach around the moving shoulder. This is used
      // in the impact query too, so the blade and contact always coincide.
      const cx=x+44*sin(lean)+7*turn+advance,cy=y-44*cos(lean)+2*turn;
      const dx=wrist.x-cx,dy=wrist.y-cy;
      const span=hypot(dx,dy);
      if(span>53){
        const cap=53+4.5*(1-Math.exp(-(span-53)/4.5));
        wrist.x=cx+dx*cap/span;
        wrist.y=cy+dy*cap/span;
        wrist.projection=depth(wrist.y,wrist.angle,floorRoom(p));
      }
    }
    wrist.poseX=x;wrist.poseY=y;wrist.lean=lean;wrist.roll=roll;
    wrist.turn=turn;wrist.look=look;wrist.advance=advance;
    wrist.lift=lift;wrist.load=load;
    return wrist;
  }
  function contact(p){
    const u=clamp(p.progress??.275);
    const track=moveFor(p),f=sample(edgeTrack(p,track),u,previous);
    return actionPath(p,track,u,f,proximity(p,u));
  }
  // Track the two supporting feet in world space. The rear boot pushes
  // first, then the front boot plants through contact, and the rear catches
  // the weight while the front pulls back. Preserves a moving roof's drift.
  function footwork(p,s,b,f,track,u,pivot){
    const heavy=!!track.heavy,rise=!!track.rise;
    const x=deckX(p);
    if(!s.step||s.step.id!==p.swingId||u<s.step.phase){
      const rear=min(s.from?.lead.x??-24,s.from?.back.x??-24);
      const carry=smooth(((p.vx||0)*p.face-84)/170);
      s.step={id:p.swingId,x,rear:max(-34,min(-14+15*carry,rear)),front:null,phase:u,carry};
    }
    const q=s.step;q.phase=u;
    if(track===passage){
      // Lead heel checks the dash. Pass behind it, drive the closer knee
      // out, then touch down wide and bring the rear foot under the belt.
      if(!q.anchor)q.anchor={front:s.from?.lead.x??33,rear:s.from?.back.x??-54};
      if(u>=.113&&q.replant==null)q.replant=x;
      if(u>=.271&&q.front==null)q.front=x;
      const advance=min(46,max(0,(x-q.x)*p.face));
      const leadX=q.anchor.front-advance;
      const toward=q.replant==null?0:min(49,max(0,(x-q.replant)*p.face));
      const width=q.front==null?0:min(48,max(0,(x-q.front)*p.face));
      const draw=smooth(u/.113);
      const knee=smooth((u-.116)/.151);
      const catchUp=smooth((u-.376)/.159);
      const close=smooth((u-.559)/.231);
      const gather=smooth((u-.823)/.142);
      const stride=sin(PI*clamp((u-.116)/.151));
      const roll=sin(PI*clamp((u-.41)/.206));
      const heel=mix(q.anchor.rear,-9.5-toward,draw);
      const rearX=mix(heel,-24,catchUp)+q.carry*(18*roll)+2*gather;
      const foreX=mix(leadX,64-width,knee);
      const rearLift=8.2*(1-draw)+9.4*sin(draw*PI)+11.72*sin(PI*catchUp)+5.6*sin(PI*gather);
      const lean=.68*(1-draw)+pivot*draw*(1-catchUp)+.51*sin(PI*catchUp)+.26*roll;
      const toeLift=11.8*stride+6.34*sin(PI*close);
      const front=foot(mix(foreX,23,close),toeLift,-.21*stride+.209*sin(PI*close));
      return {root:foot(rearX,rearLift,lean),front};
    }
    const plant=heavy?(q.carry>.145?.264:.203):rise?.203:.228;
    if(u>=plant&&q.front==null)q.front=x;
    const push=sin(PI*clamp((u-.029)/(plant-.029)));
    const slide=sin(PI*clamp(heavy?(u-.565)/.257:(u-.536)/.268));
    // A moving cut is a passing step, not a standing pose on a sliding
    // platform. Bring the rear shoe underneath the travelling hip while the
    // leading boot bears the weight, then gather it once more for the chain.
    const carry=q.carry;
    const gather=.306-carry*(.306-plant-.012);
    const pull=sin(PI*clamp((u-gather)/(.491-gather)));
    const advance=max(-10,min(27,(x-q.x)*p.face));
    const settle=sin(PI*clamp((u-.808)/.163));
    const nextHeel=mix(f[8],-23,smooth((u-.393)/.116))+carry*(26-5*smooth((u-.792)/.173));
    const heel=mix(q.rear-advance,nextHeel,smooth((u-gather)/(.483-gather)));
    const root=foot(heel,pull*((heavy?5.2:rise?2.85:4.1)+9*carry)+settle*carry*6,pivot+.188*carry*pull);
    const shift=q.front==null?0:max(-14,min(29,(x-q.front)*p.face));
    const planted=track.stance||(rise?39:heavy?(carry>.145?65:45.65):track===reply?54:track===dive?42:50);
    const step=mix(mix(f[7],planted-shift,smooth((u-plant+.031)/.031)),22+carry*9,smooth(heavy?(u-.559)/.264:(u-.531)/.265));
    const front=foot(step,(heavy?9.6:rise?3.89:6.6)*push+(heavy?5.84:rise?3.4:4.8)*slide,
      -push*(heavy?.237:.154)+.223*slide);
    if(heavy&&carry>.145){
      // On a running overhead cut the preparation lasts almost a full
      // stride. Catch up on the back foot first, then reach with the
      // other. Without this half-step a planted boot can lag a metre back.
      const mid=.115;
      if(q.replant==null&&u>=mid)q.replant=x;
      if(q.frontAt==null)q.frontAt=s.from?.lead.x??22;
      const pad=q.replant==null?0:max(-14,min(45,(x-q.replant)*p.face));
      const catchUp=smooth(u/mid);
      const leg=smooth((u-mid)/(plant-mid));
      if(u<.476) {
        const forward=mix(q.rear,5+carry*8.2,catchUp);
        const toe=foot(forward-pad,12.2*sin(PI*clamp(u/mid)),.31*sin(PI*catchUp));
        const settle=smooth((u-.248)/.205);
        toe.y-=12*sin(PI*settle);
        applyFoot(root,toe,1-settle);
      }
      const leadX=mix(q.frontAt-min(36,advance),min(55,planted-shift),leg);
      const leadR=sin(PI*clamp((u-mid)/(plant-mid)));
      applyFoot(front,foot(leadX,16*leadR,-.214*leadR),1-smooth((u-plant)/.112));
    }
    return {root,front};
  }
  // The same input can be a standing opener, a running step, or a return
  // from another cut. Vary the loading and recovery, never the contact
  // timing. The blade path is independent of these torso channels.
  function counterweight(p,s,b,track,u,ground){
    const rear=smooth((u-.018)/.119)*(1-smooth((u-.16)/.108));
    const cross=smooth((u-.21)/.155)*(1-smooth((u-.453)/.178));
    const close=smooth((u-.494)/.172)*(1-smooth((u-.735)/.231));
    const cycle=Math.floor(((p.swingId||1)-1)/3)%3;
    const run=s.step?.carry||0;
    const load=cycle===1?.67:cycle===2?1.16:1;
    const weight=ground*load*(1-.31*run);
    if(track===cuts[0]){
      // Rise from the near leg. The trailing shoulder stays behind the
      // hilt, then turns open as the empty sleeve falls toward the ribs.
      const rollIn=smooth((u-.038)/.153)*(1-smooth((u-.224)/.083));
      b.x+=weight*(1.8*rear-2.86*cross-1.53*close);
      b.y-=weight*(1.67*rear-.86*cross);
      b.lean+=weight*(.064*rollIn-.084*cross+.075*close);
      b.flex+=weight*(.082*rollIn-.068*cross+.044*close);
      b.twist+=weight*(.213*rear+.132*cross-.259*close);
      b.slope+=weight*(2.78*rear-3.31*cross+2.1*close);
      b.torque+=weight*(.273*rear-.43*cross+.117*close);
      b.hipRoll+=weight*(-.069*rear+.115*cross-.087*close);
      b.peel+=weight*(.22*rear+.07*cross+.183*close);
      b.head+=weight*(.056*rear-.066*cross+.054*close);
    }else if(track===cuts[1]){
      // A wide, high reverse draw. The rib cage crosses the belt, then
      // the elbow catches underneath it and lowers into the next guard.
      b.x+=weight*(-1.76*rear+3.54*cross+1.19*close);
      b.advance+=weight*5.1*rear;
      b.y+=weight*(.75*rear-1.19*cross+.43*close);
      b.lean+=weight*(.023*rear+.072*cross-.032*close);
      b.flex+=weight*(-.031*rear+.041*cross-.088*close);
      b.twist+=weight*(-.168*rear+.123*cross+.192*close);
      b.slope+=weight*(-2.47*rear+2.82*cross-.37*close);
      b.torque+=weight*(-.315*rear+.307*cross-.19*close);
      b.hipRoll+=weight*(.09*rear-.13*cross+.086*close);
      b.peel+=weight*(.184*rear+.078*cross+.145*close);
      b.head+=weight*(-.037*rear+.043*cross-.05*close);
    }else if(track===reply){
      const stretch=ground*smooth((u-.091)/.212)*(1-smooth((u-.403)/.239));
      b.x+=4.63*stretch-2.03*rear;
      b.lean+=.149*stretch-.072*rear;
      b.flex+=.083*stretch-.067*rear;
      b.twist+=.239*stretch-.304*rear;
      b.hipRoll+=.13*rear-.176*stretch;
      b.slope+=-1.68*stretch+3.36*rear;
      b.torque+=.33*stretch-.43*rear;
      b.head+=.024*stretch-.075*rear;
      b.peel+=.242*rear+.134*stretch;
    }
  }
  function cutPose(p,s,b,track,u){
    const f=sample(edgeTrack(p,track),u,pose), heavy=!!track.heavy,rise=!!track.rise;
    const reach=(heavy?smooth((u-.193)/.129):smooth((u-.091)/.177))*(1-smooth((u-.496)/.278));
    const close=proximity(p,u), point=tight(p,u);
    const pivot=reach*(heavy?.607:rise?.287:.465);
    const plunge=plunging(p);
    const air=plunge?0:b.air;
    const recover=sin(PI*clamp((u-.542)/.347));
    const {root,front}=footwork(p,s,b,f,track,u,pivot);
    const wrist=actionPath(p,track,u,f,close);
    const {turn,look,advance,pressure,follow,over,lift,load}=wrist;
    lower(b,wrist.poseX,wrist.poseY,wrist.lean,wrist.roll,root,front,1-air);
    const bone=sample(track.ribs?track.ribs:rise?ascend:heavy?descend:track===reply?pierce:track===passage?glideRibs:diagonal,u,ribs);
    const engage=1-air*.53;
    b.flex=engage*(bone[1]-.014*pressure);
    b.twist=engage*(bone[2]-.073*pressure+.064*over);
    b.slope=engage*(bone[3]-1.9*lift);
    b.torque=engage*bone[4];
    b.peel=engage*bone[6];
    if(edgeTrack(p,track)!==track){
      const across=rise?smooth((u-.285)/.22)*(1-smooth((u-.51)/.29)):
        smooth((u-.04)/.13)*(1-smooth((u-.17)/.11));
      b.twist-=.32*across;
      b.slope-=3.4*across;
      b.torque+=.36*across;
    }
    b.advance=advance*(1-air);
    if(air>0){
      b.lean=mix(b.lean,f[3]-.14*close-.087*lift+.07,air);
      b.x=mix(b.x,(f[1]-8*close-9*point)*.89,air);
      b.y=mix(b.y,f[2]-lift*9,mix(.29,.82,load)*air);
      if(p.aerialSwing===p.swingId){
        const coil=smooth(u/.157)*(1-smooth((u-.174)/.157));
        const diveThrough=smooth((u-.181)/.191)*(1-smooth((u-.488)/.291));
        const trail=sin(PI*clamp((u-.269)/.445));
        const prep=air*coil;
        applyFoot(b.back,baseFoot(-39,-27,1.17),prep);
        applyFoot(b.lead,baseFoot(23,-46,.09),prep);
        // The rear knee and sleeve trail the hand as the trunk unfolds.
        const rear=baseFoot(-54+trail*9,-21-trail*22,.97+.18*trail);
        const front=baseFoot(rise?31:15,-12-(rise?19:7)*trail,rise?-.16:.28*trail);
        applyFoot(b.back,rear,air*diveThrough);
        applyFoot(b.lead,front,air*diveThrough);
        b.hipRoll+=air*(coil*.157-diveThrough*.091);
      }
    }
    if(plunge){
      // One knee folds under the rising elbow, then the leading heel
      // reaches for the roof while the rear foot trails the falling cloak.
      const spring=smooth(u/.127)*(1-smooth((u-.181)/.139));
      const fall=smooth((u-.154)/.181)*(1-smooth((u-.484)/.211));
      const shoulder=smooth((u-.232)/.141)*(1-smooth((u-.544)/.236));
      const loft=smooth(floorRoom(p)/78);
      const fly=b.air*loft;
      const load=p.ground?sin(PI*smooth((p.landTime??1)/.145)):0;
      const skirt=sin(PI*clamp(u/.629));
      const knee=foot(33-17*spring+14*fall,16+28*spring-7*fall,-.128-.197*spring+.204*fall);
      const shin=foot(-39-14*fall,18+19*spring+11*fall,.941+.192*spring-.11*fall);
      applyFoot(b.lead,knee,fly);
      applyFoot(b.back,shin,b.air*(.47+.53*loft));
      b.flex+=.039*load-.037*spring+.018*fall;
      b.twist+=.098*shoulder-.141*spring;
      b.hipRoll+=fly*(.088*spring-.162*fall);
      b.slope+=fly*(2.68*fall-2.63*spring);
      b.sash+=.523*fly*skirt-.161*load;
      b.billow+=.55*shoulder*fly+.68*load;
    }
    if(track===passage) {
      const tail=sin(PI*smooth((u-.107)/.573));
      b.sash+=.43*(1-smooth(u/.654))-.384*tail;
      b.billow+=.531*(1-smooth(u/.537))+.047*tail;
    }
    if(heavy&&!plunge){
      const coil=sin(PI*smooth((u-.041)/.176));
      const settle=smooth((u-.288)/.16)*(1-smooth((u-.49)/.198));
      const unload=sin(PI*smooth((u-.493)/.356));
      b.hipRoll+=(.058*coil-.068*settle+.047*unload)*engage;
      b.torque+=engage*(.27*coil+.32*settle-.23*unload);
      b.slope+=engage*(-1.68*coil+2.4*settle-2.23*unload);
      b.twist+=engage*(-.154*coil+.263*settle-.24*unload);
      b.advance+=engage*(2.8*settle-2.1*unload);
      b.peel+=engage*(.063*settle+.16*unload);
      b.sash+=.42*settle-.29*unload;
      // Shift back on the heel to lift, then let the hips follow the
      // blade. Avoid adding vertical displacement to the planted stance.
      const wind=engage*smooth(u/.146)*(1-smooth((u-.154)/.163));
      const push=engage*smooth((u-.196)/.202)*(1-smooth((u-.447)/.323));
      b.x+=4.6*push-4.3*wind;
      b.lean+=.026*push-.057*wind;
      b.flex+=.011*push-.024*wind;
      b.head+=.041*wind-.025*push;
      b.hipRoll+=.045*wind-.039*push;
    }
    const open=mix(turn,f[10],air);
    // An airborne slash unfolds the empty arm behind the moving chest.
    // Keep the wrist in the shoulder's frame as the spine rotates. Blending
    // toward the actor's origin here put the hand between his boots.
    const arc=sin(PI*smooth((u-.095)/.56));
    const catchUp=smooth((u-.31)/.29);
    const sling=air*(1-smooth((u-.61)/.29));
    const farX=b.x+43*sin(b.lean)-19-14*arc-8*catchUp;
    const farY=b.y-43*cos(b.lean)+31-21*arc+7*catchUp;
    upper(b,wrist.x,wrist.y,wrist.angle,farX,farY,0,open,mix(look+bone[5],f[9]-.086*lift,air),1);
    b.armOut=sling*(.55+.45*arc);
    if(air>0){
      // Airborne silhouettes can turn more freely. Keep the old edge track
      // and distribute any exceptional extension along that flight only.
      const dx=wrist.x-b.x-44*sin(b.lean)-7*open, dy=wrist.y-b.y+44*cos(b.lean)-2*open;
      const span=hypot(dx,dy),leanIn=smooth((u-.12)/.076)*(1-smooth((u-.505)/.084));
      const extend=max(0,span-50)*smooth((span-50)/7)*leanIn*air;
      if(extend>0){b.x+=dx*extend*.92/span;b.y+=dy*extend*.88/span}
    }
    if(air<1&&(rise||track===cuts[1]||track===reply))counterweight(p,s,b,track,u,1-air);
    // The cut recovers into the next stance rather than passing through
    // a neutral guard on each link. Keep the spine, hips and shoulder line
    // moving on independent beats through the last 130 ms.
    // Transfer the contact through the shoulder first. A blocked cut
    // loads the elbow more than a clean hit. A miss simply carries on.
    const resistance=pressure*(p.contactMetal?1:.64)*engage;
    const rebound=follow*engage;
    b.advance+=-4.1*resistance+1.54*rebound;
    b.twist+=resistance*(rise?-.33:.26)-.124*rebound;
    b.slope+=resistance*(rise?2.95:-3.18)+1.03*rebound;
    b.torque+=.29*rebound-.13*resistance;
    b.hipRoll+=.043*rebound-.032*resistance;
    b.sash+=.38*rebound;
    const link=(s.link||0)*(1-air)*smooth((u-.601)/.366);
    if(link>0) {
      const open=rise||track===reply||track===passage;
      b.x+=link*(open?-5.63:heavy?1.67:-4.12);
      b.y+=link*(open?.69:heavy?2.38:1.71);
      b.lean+=link*(open?-.111:heavy?.131:.079);
      b.flex+=link*(open?-.082:heavy?.082:.097);
      b.twist+=link*(open?-.42:heavy?-.196:-.365);
      b.turn+=link*(open?-.218:heavy?.105:-.183);
      b.head+=link*(open?-.053:heavy?.032:.054);
      b.hipRoll+=link*(open?.074:heavy?-.083:.062);
      b.torque-=.24*link;b.peel+=.178*link;
      b.slope+=link*(open?-3:heavy?2:1.43);
    }
    b.sash+=(rise?-.36:heavy?.75:.528)*reach-.4*recover+.48*pressure;
    b.billow+=reach*(heavy?1.42:rise?.52:.98)+.49*pressure-.27*follow+.22*over;
  }
  function sweepGuard(blade,x,y,angle,out,projection,k,unwrapped=false){
    if(k<=0)return;
    const delta=angle-blade.angle;
    blade.grip.x=mix(blade.grip.x,x,k);
    blade.grip.y=mix(blade.grip.y,y,k);
    blade.angle+=(unwrapped?delta:atan2(sin(delta),cos(delta)))*k;
    blade.out=mix(blade.out,out,k);
    blade.projection=min(depth(blade.grip.y,blade.angle,blade.room),mix(blade.projection,projection,k));
    blade.glint*=1-k;
  }
  function mount(b,u,track,parry){
    const active=!!track||parry;
    const release=parry?.106:track?.heavy?.073:track?.draw?track.draw:track===cuts[0]?.126:.114;
    const late=track?.late||0;
    const start=parry?.01:track?.heavy?.012:.026;
    const draw=active?smooth((u-start)/(release-start)):0;
    const out=draw*(1-smooth((u-.72-late*.6)/(.24-late*.4)));
    const haul=active?(1-smooth((u-.17)/.166))*smooth(u/(release*1.016))+
      smooth((u-.515-late)/(.205-late*.3))*(1-smooth((u-.72-late*.6)/(.238-late*.4))):0;
    const ride=active?0:.111*b.twist-.061*b.torque+.0067*b.slope;
    const pitch=-.318+.172*b.lean-.145*b.run-.065*b.air+.43*b.hipRoll-.048*haul+ride;
    const yaw=b.yaw||0;
    // The scabbard rotates on the belt loops. Its vertical projection
    // remains visible when it points into depth, including the brass toe.
    const side=b.side==null?1:abs(b.side);
    const planeX=side*cos(pitch),planeY=mix(sin(pitch),-.31,b.depth||0);
    const axis=yaw?atan2(planeY,planeX):pitch;
    const aspect=yaw?hypot(planeX,planeY):1;
    // As the off shoulder rolls back, the free hand draws the fitting
    // closer to the hip. This gives the wrist room to remain bent.
    const tuck=track===cuts[1]?7.73*smooth((u-.036)/.067)*(1-smooth((u-.166)/.079)):0;
    const loop=16*(b.guardSide||0)*(b.depth||0);
    const mouth={x:b.x+(13.2-(parry?16:24)*haul-tuck+ride*18)*side+loop,
      y:b.y-5-4*haul-ride*11,a:axis,profile:yaw?aspect:0};
    const c=cos(axis),s=sin(axis);
    // Guard and sheath share the same split point, even when the edge is
    // partially withdrawn. Correct the angle for the curved, cambered point.
    const clear=9+86*.63*out;
    const camber=8*out*out;
    const radius=hypot(clear*aspect,camber);
    const locked={x:mouth.x+radius*c,y:mouth.y+radius*s};
    const turnOut=smooth((u-release)/(parry?.102:track?.heavy?.048:.087));
    const turnIn=smooth((u-(parry?.614:.516+late))/(parry?.106:.204-late*.3));
    const plane=active?turnOut*(1-turnIn):0;
    const grip={x:mix(locked.x,b.gx,plane),y:mix(locked.y,b.gy,plane)};
    const keys=track?.keys;
    const flip=!keys?-PI:(turnIn>0?keys[keys.length-2][6]:keys[1][6])>0?PI:-PI;
    const angle=mix(flip+axis+atan2(camber,clear*aspect),b.angle,plane);
    const room=b.room||0;
    const projection=min(depth(grip.y,angle,room),mix(.63,1,plane)-.472*sin(PI*plane));
    const shineAt=1-smooth((u-.501-late)/.287);
    const glint=active?sin(PI*shineAt)*.74:0;
    // Light runs down the edge as the plane of the blade turns through
    // the stroke. Drawing only; the hit frame is not involved.
    const flash=active?plane*smooth((u-(parry?.07:.19))/.07)*(1-smooth((u-(parry?.2:.31))/.17)):0;
    return {grip,angle,out,projection,mouth,plane,glint,shineAt,room,yaw,aspect,flash};
  }
  // The distance-based stride already plants at a constant speed. Lock a
  // contacting sole in deck space as well when the speed, stance or facing
  // changes. A recovery step lifts before moving to the next support point.
  function shoe(t) {
    return {x:0,down:false,off:t-.5,pace:0,arc:0,pose:baseFoot(0,0)};
  }
  function plantFoot(sole,pin,other,origin,face,t,action,lead,pelvis,quiet,turning){
    const floor=floorOf(sole.rot), lift=max(0,floor-sole.y);
    const x=(pin.x-origin)*face;
    const drift=abs(sole.x-x);
    const attack=action==='attack';
    if(pin.down){
      const bound=x-pelvis;
      const free=lift>.57&&(!attack||other.down||abs(bound)>61);
      const over=bound<-(attack?50:43)||bound>(attack?60:42);
      const recover=quiet&&drift>2.7&&(lead?sole.x>0:sole.x<0);
      // A sprint has a flight phase. If an interrupted stride carries
      // the supporting foot behind the hip, let it roll off the toe
      // before the other foot lands, instead of stretching the shin.
      const sprint=action==='run'&&bound < -37&&drift>8;
      const release=sprint||other.down&&(recover||drift>(attack?27:18)||over);
      if(free||release||abs(bound)>65){
        pin.down=false;pin.off=t;
        pin.turnLift=turning?0:-1;pin.turnRot=pin.pose.rot;
        pin.pace=sprint?.076:free?(attack?.036:turning?.068:.052):quiet?.103:attack?.067:.077;
        pin.arc=sprint?15:free?0:min(10,3+drift*.16);
      }
    }
    if(!pin.down&&t-pin.off<pin.pace){
      const u=(t-pin.off)/pin.pace;
      // Release the extended leg without moving the sliding anchor
      // farther backwards for the whole recovery.
      const from=action==='run'&&x<pelvis-38?pelvis-38-9*(1-Math.exp((x-pelvis+38)/9)):x;
      sole.x=mix(from,sole.x,smooth(u));
      const arc=pin.arc*sin(PI*u);
      if(pin.turnLift>=0){
        const k=smooth(u*(pin.turnLift?1:2.1));
        sole.rot=mix(pin.turnRot,sole.rot,k);
        sole.y=floorOf(sole.rot)-max(arc,mix(pin.turnLift,lift,k));
      }else sole.y=floor-max(lift,arc);
    }else if(pin.down||lift<.45){
      if(pin.down)sole.x=x;
      else {pin.x=origin+face*sole.x;pin.down=true}
      sole.y=floor;
    }else sole.y=floor-lift;
    pin.pose.x=sole.x;pin.pose.y=sole.y;pin.pose.rot=sole.rot;
  }
  function support(p,s,b,t,a,face){
    if(!p.ground||a==='dash'||a==='hurt'||a==='dead'||a==='grapple'){
      s.pins=null;return;
    }
    const origin=deckX(p);
    let pins=s.pins;
    if(!pins||abs(pins.origin-origin)>53){
      pins=s.pins={lead:shoe(t),back:shoe(t),face,t:-1,origin};
    }
    if(pins.t===t){
      applyFoot(b.lead,pins.lead.pose,1);applyFoot(b.back,pins.back.pose,1);
      return;
    }
    // The physical boots keep their places through a profile reversal.
    const reversed=pins.face!==face;
    if(reversed){
      const temp=pins.lead;pins.lead=pins.back;pins.back=temp;
    }
    // A raised boot needs a fresh anchor when its profile flips, or the
    // brief stop between two strides would blend its old release twice.
    if((reversed||s.turn&&pins.action!==a)&&(a==='run'||a==='idle')){
      for(const pin of [pins.lead,pins.back]){
        if(pin.down||!reversed&&t-pin.off>=pin.pace)continue;
        pin.x=pins.origin+pins.face*pin.pose.x;
        pin.off=t;pin.pace=.068;pin.arc=5;
        pin.turnLift=max(0,floorOf(pin.pose.rot)-pin.pose.y);
        pin.turnRot=pin.pose.rot;
      }
    }
    pins.action=a;pins.face=face;pins.t=t;pins.origin=origin;
    const speed=abs(p.vx||0);
    if((s.skid||0)>.3&&speed>46){
      // The soles really do slide here; let them travel with the body.
      s.pins=null;return;
    }
    if(s.relax>0&&s.relax<1){s.pins=null;return}
    const quiet=a==='idle'&&speed<22&&s.turn<=0&&s.landAge>.116&&(s.skid||0)<.5;
    plantFoot(b.lead,pins.lead,pins.back,origin,face,t,a,true,b.x,quiet,!!s.turn);
    plantFoot(b.back,pins.back,pins.lead,origin,face,t,a,false,b.x,quiet,!!s.turn);
    if(a==='attack'||a==='parry'){
      // If a cut interrupts the floating phase of a run, settle onto the
      // nearer sole. There is no instant support switch half way through.
      const f=floorOf(b.lead.rot)-b.lead.y,r=floorOf(b.back.rot)-b.back.y;
      if(f>0&&r>0){
        const lead=f<r,hold=lead?pins.lead:pins.back,sole=lead?b.lead:b.back;
        hold.down=true;hold.x=origin+face*sole.x;
        hold.pose.y=sole.y=floorOf(sole.rot);
      }
    }
  }

  // Separate the immediate recoil from the slower protective response.
  // Keep the shoulders turning after the pelvis has stopped. The support
  // foot is already under the body on the last airborne frame.
  function recoil(p,s,b,a,t,u){
    const dead=a==='dead',hurt=a==='hurt';
    const age=Number.isFinite(p.hitAt)&&p.hitAt>=0?t-p.hitAt:u*(dead?.8:.185);
    const hold=dead||hurt?1:1-smooth((age-.209)/.192);
    if(hold<=0)return;
    const kick=p.hitDir?p.hitDir*p.face:(s.impact||-1);
    const shock=smooth(age/.057)*(1-smooth((age-.067)/.097));
    const push=smooth(age/.046)*(1-smooth((age-.052)/.107));
    const spill=smooth((age-.008)/.061)*(1-smooth((age-.091)/.106));
    const lag=smooth((age-.019)/.064)*(1-smooth((age-.101)/.096));
    const gather=smooth((age-.083)/.114)*hold;
    const settle=sin(PI*smooth((age-.172)/.142));
    const fold=gather*(1-.73*clamp(b.run));
    const rise=sin(PI*smooth((age-.009)/.163));
    const root=foot(-28-10*kick*push-5*fold,5+6*rise,.21+.38*rise);
    const lead=foot(21-13*kick*push+6*fold,23*rise+1.2*(1-gather),-.318*rise-.084*fold);
    const dip=7.53*fold+4.17*settle;
    lower(b,kick*10.3*push-3.9*fold,-78+2.91*shock+dip,.605*kick*shock+.333*fold,
      .239*kick*push-.117*fold,root,lead,hurt||dead?1:gather);
    upper(b,15+14*kick*shock-7*spill,-90-11*lag,-.46,
      14-8*kick*push+7*spill,-92-23*spill,0,-.443-.311*push+.233*fold,
      .633*kick*lag+.274*fold,hurt||dead?1:gather);
    // A late protective fold follows the initial impact. As the
    // falling foot reaches down the other knee stays bent.
    const brace=sin(PI*smooth((age-.076)/.197))*hold;
    b.head+=.084*settle-.07*kick*brace;
    b.hipRoll+=.073*kick*brace;
    b.advance-=3.9*lag;
    b.slope-=3.1*brace;
    if(!dead){
      applyFoot(b.back,foot(-31+7*kick,0,.29),brace);
      applyFoot(b.lead,foot(16-7*kick,11,.15),brace*.64);
      b.lean+=.12*brace;
      b.flex+=.054*brace;
      b.fx+=7*brace;b.fy-=6*brace;
    }
    b.billow+=.92*lag-.316*gather;
    b.sash+=.79*spill-.54*fold;
    b.flex+=kick*(.176*shock-.233*lag)+.117*fold;
    b.torque+=.77*kick*push-.53*fold;
    b.twist+=kick*(.302*shock+.57*spill)-.498*fold;
    b.slope+=kick*(4.13*push+2.73*spill)+3.24*fold;
    b.peel+=.55*spill+.211*fold;
    b.cover=dead?1:1-smooth((age-.114)/.069);
    if(dead){
      // A lethal hit during a leap can leave half a second of free fall.
      // Let the legs trail the pelvis, then lower one boot for the landing.
      // Reserve the knee collapse and the palm plant for actual support.
      if(s.fellInAir){
        if(p.ground&&s.deckAt==null)s.deckAt=u;
        const settle=s.deckAt==null?0:clamp((u-s.deckAt)/max(.174,1-s.deckAt));
        const drop=smooth((age-.11)/.21);
        const catchToe=smooth((age-.254)/.215);
        const reach=smooth((age-.068)/.127),air=reach*(1-smooth(settle/.49));
        lower(b,-9+6*drop,-77+7*drop,-.23+.62*drop,-.074+.14*drop,
          foot(-32-12*drop,19+12*drop-8*catchToe,.69+.27*drop),
          foot(19+12*drop,17*(1-catchToe),.35-.51*catchToe),air);
        // Keep reaching toward the paving as the front knee yields.
        upper(b,13+31*drop,-89+25*drop,-.6,12+8*drop,-104+22*drop,0,
          -.53+.29*drop,.073+.166*drop,reach);
        b.billow+=.65*air*drop;
        b.slope+=3.2*air*drop;
        u=.187+.813*settle;
      }
      // The knee takes the fall, then the sword hand catches the
      // shoulders. The palm stays on the street as the elbow gives.
      const kneel=smooth((u-.187)/.347),sink=smooth((u-.47)/.345);
      const catchHand=smooth((u-.354)/.335),rest=smooth((u-.681)/.319);
      const load=sin(PI*smooth((u-.449)/.244));
      const brace=sin(PI*smooth((u-.614)/.247));
      lower(b,-5+7*sink+2.1*load,-39+4*sink+4.7*load,
        .364+.84*sink+.144*load+.13*brace,.163+.074*sink,
        foot(-53,0,.49),foot(22),kneel);
      upper(b,56,-7,-.237,25,-39,0,.452,.303,catchHand);
      b.gx+=13*sin(PI*catchHand);
      b.head+=.51*sink+.17*load+.213*brace+.271*rest;
      b.billow+=.59*kneel+.83*sink-.89*rest;
      b.sash-=.61*rest;b.slope+=2.56*rest+2.21*brace;
      b.twist-=.36*rest+.172*load;b.advance+=2.9*rest+2.48*brace;
    }
  }

  // Second pass over the solved pose: where the weight sits, which part
  // leads and how long an extended pose is held. Root and trunk angles
  // only. Hands, blade and planted soles keep the targets set above, so
  // contact frames and the cable or arrow attachment are unchanged.
  const calmQuery=typeof window.matchMedia==='function'?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
  const calm=()=>!!(calmQuery&&calmQuery.matches);
  function accent(p,s,b,u,a,track,t){
    const g=1-b.air;
    // A blow drives the hips away from its source and buckles the knees
    // for a moment, whatever he was doing. The sim sets the direction.
    const since=Number.isFinite(p.hitAt)&&p.hitAt>=0?t-p.hitAt:a==='hurt'?u*.3:9;
    if(since>=0&&since<.3&&a!=='dead'){
      const jar=sin(PI*smooth(since/.3));
      const kickDir=p.hitDir?p.hitDir*p.face:(s.impact||-1);
      b.y+=3.4*jar*g;b.x+=3*kickDir*jar;
      b.hipRoll+=.045*kickDir*jar;b.flex+=.05*jar*b.air;
    }
    if(track){
      const heavy=!!track.heavy,plunge=plunging(p);
      if(plunge){
        // Dive: one committed line from rear heel to blade, then a low,
        // wide finish with the chin up once the roof is underfoot.
        const fall=smooth((u-.15)/.16)*(1-smooth((u-.5)/.2))*b.air;
        const land=p.ground?sin(PI*smooth(clamp((p.landTime??1)/.3))):0;
        b.lean+=.13*fall+.07*land;b.flex-=.08*fall-.04*land;
        b.head-=.07*fall+.085*land;
        b.y+=7*land;b.x+=3.4*land;
        b.hipRoll-=.03*land;b.billow+=.3*land;
      }else if(g>0){
        // Coil onto the rear heel, drive the hips ahead of the shoulders,
        // hold the open chest for a beat, then let the knees take it back.
        const ant=heavy?smooth((u-.02)/.09)*(1-smooth((u-.17)/.09)):
          track===passage||track.mass?0:smooth(u/.07)*(1-smooth((u-.1)/.12));
        const fol=smooth((u-.345)/(heavy?.08:.09))*(1-smooth((u-.66+.06*(s.link||0))/.22));
        const rest=sin(PI*smooth((u-.68)/.32))*(1-(s.link||0));
        const dash=track===passage?1:0,answer=track===reply?1:0;
        const k=g*(heavy?.5:1);
        b.x+=k*(-5*ant+(4.6+3.4*answer+1.6*dash)*fol);
        b.y+=k*((3.8+2.4*answer)*ant+(4.4+2.2*dash)*fol-1.1*rest);
        b.lean+=k*(-.1*ant+(.075+.035*dash+.055*answer)*fol-.028*rest);
        b.flex+=k*(.05*ant-(.075+.025*answer)*fol+.02*rest);
        b.head+=k*(.085*ant-(.075+.03*dash)*fol+.025*rest);
        b.hipRoll+=k*(.045*ant-.05*fol);
        b.billow+=k*.26*fol;b.sash+=k*.2*fol;
        // Sword shoulder drawn back in the coil, then carried past the
        // hips so the chest finishes open to the target.
        b.twist+=g*(-.2*ant+.19*fol-.05*rest);
        b.advance+=g*(-1.6*ant+2.1*fol);
        b.torque+=g*(.12*ant-.1*fol);
      }
      if(!plunge&&b.air>0){
        // In the air there is no floor to push from: the trunk arches
        // behind the blade, then folds over the finished cut.
        const arch=smooth((u-.05)/.12)*(1-smooth((u-.24)/.1))*b.air;
        const over=smooth((u-.34)/.12)*(1-smooth((u-.62)/.25))*b.air;
        b.flex+=-.06*arch+.07*over;b.head+=.05*arch-.06*over;
        b.lean+=-.04*arch+.05*over;
      }
      return;
    }
    if(a==='parry'){
      // A lower, wider brace. A blow on the guard drops the hips and
      // rocks the chest back before the wrists answer.
      const hold=smooth(u/.2)*(1-smooth((u-.66)/.34))*g;
      const age=t-(p.counterAt??-3);
      const jolt=age>=0&&age<.2?sin(PI*smooth(age/.2)):0;
      const dir=(p.counterFace||p.face)*p.face;
      b.y+=hold*(4+3.4*jolt);
      b.x-=hold*3.6*jolt*dir;
      b.lean-=hold*.08*jolt*dir;
      b.head+=hold*(.03-.05*jolt*dir);
      b.flex+=hold*.03*jolt;
      return;
    }
    if(a==='bow'&&p.ground){
      // Anchor: ribs lifted on a held breath. Release: the chest settles
      // and the weight rocks off the front foot behind the arrow.
      const anchor=smooth((u-.15)/.09)*(1-smooth((u-.3)/.035));
      const kick=sin(PI*smooth((u-.3)/.22));
      const quiet=1-b.run;
      b.flex-=quiet*(.06*anchor-.045*kick);
      b.y+=quiet*(-1.2*anchor+2.6*kick);
      b.x-=quiet*3.2*kick;
      b.lean-=quiet*.06*kick;
      b.head-=quiet*.02*anchor;
      return;
    }
    if(a==='dash'){
      // A flatter line through the middle of the dash, eyes on the exit.
      const low=sin(PI*u);
      b.y+=2.6*low*g;b.lean+=.05*low;b.head-=.07*low;b.flex-=.03*low;
      return;
    }
    if(a==='grapple'&&p.hook&&!p.hook.rail){
      // Chest leads into the swing with the legs trailing, then the
      // hips fold through underneath the hand on the way out.
      const lead=cos(PI*u)*smooth(u/.16)*(1-smooth((u-.84)/.16));
      b.flex-=.075*lead;b.head-=.06*lead;b.hipRoll+=.05*lead;
      b.billow+=.2*max(0,lead);
      return;
    }
    if(b.air>.001&&(a==='jump'||a==='fall')){
      const v=p.vy||0,r=s.roll;
      const tuck=r<1?smooth(r/.239)*(1-smooth((r-.647)/.349)):0;
      const rise=smooth(-v/620)*(1-tuck),drop=smooth((v-60)/520)*(1-tuck);
      // Long rise with the chest lifted and the arms trailing, a tight
      // chin-to-knee tuck, then a braced fall looking at the landing.
      const k=b.air;
      const push=sin(PI*clamp((p.jumpTime??s.jumpAge)/.13))*(1-tuck);
      b.y-=4*push*k;
      b.flex+=k*(-.16*rise+.13*tuck+.09*drop);
      b.head+=k*(-.12*rise+.15*tuck+.1*drop);
      b.lean+=k*(-.09*rise+.08*drop);
      b.billow+=k*.2*drop;
      // Rear leg trails long on the way up. Coming down the leading boot
      // reaches for the roof while the rear knee stays folded and ready.
      b.back.x-=k*4.5*rise;b.back.y+=k*3.5*rise;
      b.lead.x+=k*4*drop;b.back.y-=k*3.5*drop;
      return;
    }
    if(p.ground&&(a==='idle'||a==='run')){
      // Landing: after the knees absorb, the chest and chin come up past
      // rest and settle. Run: lean into the start, sit back on the stop.
      const age=p.landTime??s.landAge;
      if(age<.46){
        const load=clamp((p.landingSpeed??600)/745);
        const sink=smooth(age/.07)*(1-smooth((age-.08)/.16))*load;
        const pop=sin(PI*clamp((age-.19)/.26))*load;
        b.y+=4.6*sink;b.head-=.06*sink+.07*pop;
        b.flex-=.065*pop;b.lean-=.035*pop;b.y-=1.2*pop;
        b.billow+=.22*pop;
      }
      const rush=max(0,s.inertia),brake=max(0,-s.inertia);
      b.lean+=.085*rush-.1*brake;
      b.y+=2*rush+3.6*brake;
      b.head-=.06*rush-.05*brake;
      b.flex+=.03*brake;
    }
  }
  // Hand on the hilt, thumb on the guard. Everything he has sinks into the
  // rear leg while the blade waits in its throat.
  function gather(p,s,b,u,t){
    const k=smooth(p.actionTime/.13),deep=smooth(u/.9),hum=.83*deep*sin(t*4.5);
    lower(b,-13-4*deep,-64+9*deep+hum*.5,.40+.16*deep,.16,foot(-43-5*deep,0,.16),foot(37+7*deep),k);
    b.turn=mix(b.turn,-.98,k);b.head=mix(b.head,-.13-.1*deep,k);
    b.twist-=.46*k;b.torque-=.34*k;b.flex+=.09*k;b.slope+=3.6*k;b.advance-=3*k;
    b.x+=hum*.7;
    b.click=.19*k*deep;b.clickGlow=.44*k;
    b.billow+=k*(.35+.75*deep+.12*sin(t*13));b.sash+=k*(.3+.5*deep);b.peel+=.3*k;
  }
  function gesture(p,s,b,u,a,aim,track,t){
    const parry=a==='parry',archer=a==='bow',hook=a==='grapple';
    if(track)cutPose(p,s,b,track,u);
    else s.step=null;
    if(a==='charge')gather(p,s,b,u,t);
    if(a==='dash'){
      // Still low at the end of the dash. The next action blends out
      // the remaining weight instead of standing up in the final 40 ms.
      const check=smooth((u-.53)/.47);
      const zip=smooth(u/.508)*(1-.24*check);
      const low=sin(PI*u), lead=smooth((u-.10)/.71), air=s.air;
      // Transfer weight to the leading heel before the cape catches up.
      // The trailing knee folds underneath during an aerial dash.
      const release=smooth((u-.289)/.264),plant=smooth((u-.655)/.257);
      const rear=foot(-34-21*low+3*check,release*(9+6*lead)+air*(9+12*low),.4+.62*lead);
      const front=foot(23+31*lead-14*plant,13*(1-plant)+air*14,.34-.58*lead+.24*plant);
      lower(b,4+10*low+6*check,-68+13*low-air*6,.48+.37*low,-.168+.25*lead,
        s.backFootFirst?front:rear,s.backFootFirst?rear:front,zip);
      if(p.ground){
        // Peel off the toe and land on the extended heel. The boot retracts
        // under the body while the torso is still inclined into the run.
        const toe=s.backFootFirst?b.lead:b.back;
        const heel=s.backFootFirst?b.back:b.lead;
        // 's.from' already blends the previous frame's contact. Sampling
        // the decaying run here as well would briefly pull both shoes back
        // to the idle stance before the push.
        applyFoot(toe,rear,1);applyFoot(heel,front,1);
      }
      upper(b,68,-65,.16,23-43*lead+9*check,-94+10*low-6*check,0,.68-.64*lead,.15+.109*low,zip);
      b.twist+=zip*(.64-.95*lead);b.torque-=.45*zip*(1-check);
      b.advance+=zip*(3-6*lead);b.slope+=zip*(5*lead-2);
      b.flex+=zip*(.063*low-.069*check);b.head-=.111*low;
      b.billow+=zip*(.18+.54*lead-.21*check);b.sash+=zip*(.39+.45*lead);
    }
    if(parry){
      const strength=smooth(u/.228)*(1-smooth((u-.663)/.337));
      const set=smooth(u/.292), step=sin(PI*clamp(u/.263));
      const press=sin(PI*clamp((u-.056)/.695));
      // A successful deflection loads the front arm, then the trunk. An
      // empty guard still shifts stance, without inventing a collision.
      const age=t-(p.counterAt??-3);
      const clash=age>=0&&age<.158;
      const force=clash?sin(PI*smooth(age/.088)):0;
      const snap=clash?sin(PI*smooth((age-.049)/.108)):0;
      const direction=(p.counterFace||p.face)*p.face;
      const recoil=(force-.82*snap)*direction;
      lower(b,-8+11*set-5.1*recoil,-71+3.4*press+4.23*force,-.26+.364*set-.198*recoil,
        -.168+.072*press,foot(-32,0,.17*set),foot(41,step*7.47,-step*.173),strength*(1-s.air));
      upper(b,36+6*set-6*recoil,-77-5*press-5.68*force,
        -1.331+.218*press-.222*force+.385*snap,24,-69,1,
        .13+.506*press-.371*force,.043-.167*recoil,strength);
      const space=sin(PI*clamp((u-.101)/.704));
      b.lean+=strength*(.062*press-.082*force+.096*snap);
      b.torque+=strength*(-.772+1.175*space-.369*force);
      b.twist+=strength*(.176+.64*space-.29*force+.28*snap);
      b.flex+=strength*(.066-.125*press-.131*force+.184*snap);
      b.slope+=strength*(-6.08*press-.6*force+4.26*snap);
      b.advance+=strength*(5.51+2.29*press-4.18*force+2.85*snap);
      b.peel+=strength*(.723+.324*space+.186*snap);
      // Before the wrists reverse, ease the weight from the forward leg
      // onto the back leg. Only actual deflections drive the shoulder back.
      b.hipRoll+=strength*(.12*press-.19*force);
      b.x+=strength*(2.9*press-3.7*force);
      b.flex+=strength*(.064*step-.07*force);
      b.head+=strength*(.064*press-.09*force+.049*snap);
      b.sash+=strength*(.38+.48*force);
      b.billow+=strength*(.128+.77*force+.38*snap);
      // The scored guard rolls into the next shoulder, while the off hand
      // slides back toward the hip. A late answer has a smaller windup.
      const poised=clash||t<(p.riposteUntil||0);
      if(poised){
        const hold=smooth((u-.57)/.329);
        const check=sin(PI*smooth((age-.039)/.138));
        const pivot=smooth((age-.014)/.093)*(1-smooth((age-.119)/.093));
        b.x-=6.69*hold+1.2*check;
        b.y+=5.97*pivot+3.78*hold;
        b.flex-=.12*pivot;
        b.twist-=.29*pivot;
        b.head-=.094*pivot;
        b.sash+=.67*pivot;
        b.billow+=.42*pivot;
        b.lean-=.187*hold+.136*pivot;
        b.turn-=.311*hold+.114*check;
        b.twist-=.381*hold+.113*check;
        b.hipRoll+=.134*hold;
        b.flex-=.081*hold;
        b.head-=.088*hold;
        b.peel+=.217*check;
        if(p.ground){
          applyFoot(b.back,foot(-27,0,.23*check),check);
          applyFoot(b.lead,foot(34),hold);
        }
      }
    }
    if(hook&&p.hook?.rail){
      swingRail(b,b.hookPose=hookPose(p,aim),u);
      if(p.hook.armed){
        if(s.pullHook!==p.hook){s.pullHook=p.hook;s.pullAt=u}
        // Ease the sword hand off the pulley for an armed dismount.
        // The cable palm remains attached; leave time for a late command.
        const z=smooth((u-max(.446,s.pullAt))/.181);
        b.preDraw=z;
        b.twist+=.31*z;b.peel-=.19*z;b.torque-=.18*z;
        b.billow+=.38*z;b.head+=.07*z;
        const tuck=smooth((u-.553)/.19)*(1-smooth((u-.824)/.176))*z;
        b.back.x-=16*tuck;b.back.y-=13*tuck;
        b.lead.x+=8*tuck;b.lead.y-=4*tuck;
      }
    }
    else if(hook){
      const q=b.hookPose=hookPose(p,aim);
      lower(b,q.x,q.y,q.lean,-.12*q.follow,
        baseFoot(-38-11*q.follow,-19-24*q.gather,.64+.37*q.lift),
        baseFoot(21-9*q.follow,-31-15*q.follow-5*q.gather,-.13+.28*q.lift),1);
      upper(b,4,-88,.28,q.gx,q.gy,0,q.turn,-.139-.18*q.follow+.073*q.lift,1);
      b.billow+=.4*q.lift;b.sash+=.31*q.follow;
      const arc=q.lift*q.follow;
      b.twist+=.51*arc;b.torque-=.36*arc;
      b.flex+=.107*q.gather-.083*arc;b.slope-=6.14*q.lift;
      b.peel+=.43*q.lift;b.advance-=4.21*arc;
      b.head+=.157*q.lift-.08*arc;
    }
    if(archer){
      const q=b.bow=bowPose(p,s,aim,u);
      const plant=smooth(u/.215)*(1-smooth((u-.633)/.328));
      const load=sin(PI*clamp(u/.313)),lift=sin(PI*clamp(u/.245));
      const moving=clamp(abs(p.vx||0)/145);
      lower(b,-1.6+3*load-2*q.snap,-74+3.3*load,-.058+.123*load-.066*q.snap+.174*aim,
        -.05-.018*q.snap,foot(-29,0,.073*plant),foot(28,3*lift,-.147*lift),plant*(1-s.air)*(1-moving));
      b.lean=mix(b.lean,-.058+.186*aim-.052*q.snap,q.wide);
      upper(b,q.gx,q.gy,q.pitch,q.fx,q.fy,0,-.85-.12*q.snap,.46*aim+.03-.072*q.snap,q.wide);
      // The sternum opens before the release, and closes behind the
      // returning arm. Both palms stay on the animated bow anchors.
      const tension=q.wide*(1-.43*q.open), release=q.open*(1-.6*moving);
      b.x-=2.6*tension*(1-moving)*(1-b.air);
      b.twist-=.57*tension-.19*release;
      b.torque+=.34*tension-.29*release;
      b.slope-=4.9*tension+2.1*q.snap;
      b.advance-=3.8*tension+1.9*q.snap;
      b.flex+=.044*load-.068*tension+.039*release;
      b.peel+=.37*tension+.19*release;
      b.hipRoll+=.069*plant*(1-moving);
      b.billow+=.18*load+.36*q.snap+.126*q.wide;b.sash+=.31*q.snap+.16*plant;
    }
    if(a==='hurt'||a==='dead'||((a==='idle'||a==='run'||a==='fall')&&p.hitAt>=0&&t-p.hitAt<.403))
      recoil(p,s,b,a,t,u);
    parkour(p,s,b,t);
    if(s.from){
      const fade=1-smooth((t-s.enter)/s.span);
      if(fade>0)blendBody(b,s.from,fade,s.launchFeet);
      else s.from=null;
    }
    if(hook){
      const q=b.hookPose;
      b.fx=q.gx;b.fy=q.gy;b.cableAngle=q.a;b.hands=0;
    }
    if(archer){
      // Interruption blends may soften the body, never separate either
      // hand from the animated grip or its arrow.
      const q=b.bow;
      b.gx=q.gx;b.gy=q.gy;b.fx=q.fx;b.fy=q.fy;
    }
    if(s.launchFeet){
      const k=1-smooth((t-s.enter)/.104);
      if(k){
        applyFoot(b.lead,s.launchFeet.lead,k);
        applyFoot(b.back,s.launchFeet.back,k);
      }else s.launchFeet=null;
    }
    if(a==='dash'&&p.ground&&u<.29){
      const shoe=s.backFootFirst?b.lead:b.back;
      const floor=floorOf(shoe.rot);
      if(floor-shoe.y<8)shoe.y=mix(shoe.y,floor,smooth(u/.226)*smooth(1-(floor-shoe.y)/8));
    }
    if(p.ground&&(a==='idle'||a==='run')&&s.landAge<.17){
      // The leading foot touches first and remains at its world contact
      // until the next drive. The chest can keep dropping above that foot.
      const d=(deckX(p)-s.landX)*p.face;
      const release=smooth((s.landAge-.045)/.114);
      const contact=max(-43,min(40,s.landToe-d));
      applyFoot(b.lead,foot(contact,0,-.104*(1-smooth(s.landAge/.05))),1-release);
    }
  }
  // The knot is attached to the skull. The two loose ends react more quickly
  // than the heavy cape, with a slight lag as the body settles after a leap.
  function headArt(ctx,b,t,flow,fall){
    const wind=clamp(flow*.9+b.billow*.39);
    ctx.save();ctx.rotate(b.head);
    const wet=window.Nocturne?.active;
    const breeze=wet?gust(t-.078):0;
    const height=26.2,width=height*head.naturalWidth/head.naturalHeight;
    if(wet){
      // The knot and nape remain attached to the painted head. Individual
      // locks respond slightly later than the narrow headband ends.
      ctx.save();ctx.translate(-8.1,-7);ctx.rotate(.31*wind+.2*breeze+.09*sin(t*5.7)+.016*(b.whip||0));
      shape(ctx,'M3 -3 C-1 -1 -4 -3 -9 1 Q-4 -.5 -4 1 L-10 4 Q-5 4 -3 3 Q-2 5 -6 7 Q1 6 3 2Z','#1c1420','#150f17',.55);
      shape(ctx,'M-1 -1 Q-3 1 -8 1 M0 1 Q-4 4 -7 4 M-1 3 L-3 5',null,'#9b8b88',.71);
      ctx.restore();
    }
    ctx.drawImage(head,-width*.53,-22.2,width,height);
    temple(ctx);
    if(wet){
      shape(ctx,'M-10 -13Q-6 -22 3 -21M-8 -15Q-5 -20 -1 -20M-10 -8L-7 -3M-8 -8L-6 -6',null,'#d0a280b0',.55);

      shape(ctx,'M-10 -10 Q-1 -15 9 -15',null,'#ffab678c',.7);
      shape(ctx,'M-10 -12 Q-5 -20 1 -19 M-8 -9 Q-7 -7 -5 -8',null,'#fff1db70',.75);
    }
    ctx.restore();
  }
  // Articulated midline. The lumbar pivot follows the hips, the ribs
  // counter-rotate, and the neck keeps the eyeline near its target as
  // the shoulders accelerate. Secondary motion is clocked in seconds.
  function spinePose(b,s,p,t){
    const relax=1-clamp(b.peel+.73*b.run+b.air);
    const beat=TAU*s.phase;
    const breath=sin(t*2.36-.43)*relax;
    const gait=sin(beat-.61)*b.run;
    const recoil=sin(beat*2-1.21)*b.run;
    const sway=1-b.yaw;
    const pressure=clamp(b.peel+.42*b.run);
    if(s.pitch==null){s.pitch=b.lean;s.twisting=b.twist;s.nod=b.head}
    s.pitch=mix(s.pitch,b.lean,1-Math.exp(-27*s.dt));
    s.twisting=mix(s.twisting,b.twist,1-Math.exp(-23*s.dt));
    s.nod=mix(s.nod,b.head,1-Math.exp(-34*s.dt));
    const load=sway*max(-.49,min(.49,b.lean-s.pitch));
    const twist=sway*max(-.65,min(.65,b.twist-s.twisting));
    const baseAngle=b.lean-.32*b.flex-.101*b.torque-.211*load+.061*gait;
    const beltAngle=b.lean+.102*b.flex-.037*b.torque-.082*load+.031*gait;
    const ribAngle=b.lean+.764*b.flex+.099*load-.048*gait-.018*breath;
    const chestAngle=b.lean+1.267*b.flex+.173*load-.083*gait-.028*breath+.024*recoil;
    const neckAngle=.59*chestAngle+.26*b.head+.15*s.pitch-.085*load-.04*gait;
    const pelvis={x:b.x,y:b.y};
    const lumbar={x:b.x+11.8*sin(baseAngle),y:b.y-11.8*cos(baseAngle)};
    const ribs={x:lumbar.x+10.2*sin(beltAngle),y:lumbar.y-10.2*cos(beltAngle)};
    const sternum={x:ribs.x+13.6*sin(ribAngle),y:ribs.y-13.6*cos(ribAngle)};
    const girdle={x:sternum.x+8.4*sin(chestAngle),y:sternum.y-8.4*cos(chestAngle)-.39*breath};
    const neck={x:girdle.x+8.04*sin(neckAngle)+b.peel*1.17,y:girdle.y-8.04*cos(neckAngle)-b.peel*.67};
    const retract=2.72*twist-1.18*gait+.32*breath;
    const shrug=-1.24*gait+.44*recoil-.72*twist+.49*load;
    // The skull turns a fraction later than the sternum. Do not let a
    // lagging chin turn into a snap at the end of a rising stroke.
    const gaze=mix(b.head,s.nod,.32+.11*pressure)-.119*load+.033*twist+.018*gait;
    b.head=gaze;
    return {pelvis,lumbar,ribs,sternum,girdle,neck,baseAngle,beltAngle,ribAngle,chestAngle,neckAngle,retract,shrug,breath};
  }
  // A short brush of ink torn off the back of a dash. Drawing only.
  function speedSmear(ctx,b,neckX,neckY,u,time){
    const e=smooth(u/.1)*(1-smooth((u-.5)/.42));
    if(e<.02)return;
    ctx.save();
    // Split the scarlet lacquer into a dry-brush wake just behind the
    // cloak. These strokes signal travel, not a damaging sword arc.
    const low=sin(PI*u);
    ctx.save();
    ctx.translate(neckX-42-11*low,neckY+24+6*low+3*sin(time*17));
    ctx.scale(.29+.57*e,.55+.45*low);
    ctx.rotate(-.13+.083*low);
    ctx.globalAlpha*=e*.86;
    shape(ctx,'M3 -7 Q-51 -1 -138 -11 L-95 -3 L-118 -2 Q-74 6 -18 3 L-42 8 Q-20 8 2 5Z','#640f25');
    shape(ctx,'M1 -6 Q-45 -2 -113 -7 L-80 -3 L-91 -2 Q-59 1 -41 .8 L-48 3 L-8 2Z','#df2539');
    shape(ctx,'M-14 -4 Q-44 -4 -80 -5 M-78 -5L-93 -6 M-62 4L-35 5 M-99 -10L-112 -12',null,'#ff9b5d',1.36);
    shape(ctx,'M-41 -4L-72 -5 M-34 1L-58 1',null,'#fff1a6',.96);
    ctx.restore();
    for(let i=0;i<6;i++){
      const f=i/5,ice=i===2;
      const y=mix(neckY-4,b.y+34,f)+1.6*sin(time*29+i*2.4);
      const x=mix(neckX,b.x,f)-30-12*sin(i*1.9);
      const wide=sin(i*2.7+1);
      const len=(74+62*wide*wide)*e;
      const w=(ice?1.5:6-3*abs(f-.45))*e;
      ctx.globalAlpha=(ice?.5:i&1?.38:.56)*e;
      ctx.fillStyle=ice?'#9fd8ee':'#080b16';
      ctx.beginPath();ctx.moveTo(x,y-w);
      ctx.quadraticCurveTo(x-len*.5,y-w*.55,x-len,y+.7*sin(i));
      ctx.quadraticCurveTo(x-len*.5,y+w*.6,x,y+w);
      ctx.closePath();ctx.fill();
    }
    ctx.restore();
  }
  // Water and grit thrown by the pose itself. Every drop is a function of
  // the clock, so nothing is stored and a paused frame stays paused.
  function spray(ctx,p,s,b,t,face,mouth){
    const drops=(n,rate,alpha,place,a,z)=>{
      for(let i=0;i<n;i++){
        const g=t*rate+i*.618,u=g-Math.floor(g),h=sin((Math.floor(g)*7.3+i*3.1))*.5+.5,q=place(u,h,i);
        ctx.globalAlpha=alpha*(1-u)*(.55+.45*h);ctx.strokeStyle=i%3?a:z;ctx.lineWidth=1+.9*h*(1-u);
        ctx.beginPath();ctx.moveTo(face*q[0],q[1]);ctx.lineTo(face*(q[0]-q[2]),q[1]-q[3]);ctx.stroke();
      }
    };
    ctx.save();ctx.lineCap='round';
    const pace=clamp(abs(p.vx||0)/260);
    if((s.skid||0)>.12&&p.ground&&pace>.05){
      const heel=max(b.lead.x,b.back.x)+9;
      drops(13,4.6,.85*s.skid*pace,(u,h)=>[heel+u*(26+44*h),-2-(14+34*h)*4*u*(1-u)*.55,5+5*h,-(1-2*u)*5],'#bfe6ff','#fff4dc');
    }
    if(s.pose==='slide'&&p.ground){
      drops(15,4.2,.8*clamp(abs(p.vx||0)/420),(u,h)=>[46-u*(70+90*h),-2-(10+26*h)*4*u*(1-u)*.6,-(7+6*h),(1-2*u)*4],'#bfe6ff','#ffd9a0');
    }
    if(s.wall>.3&&(p.vy||0)>40){
      drops(9,3.4,.7*s.wall,(u,h)=>[13-u*(4+16*h),-34-u*(46+50*h)+u*u*30,2*h,-5],'#d9c7b4','#fff0d0');
      drops(6,3.9,.6*s.wall,(u,h)=>[14-u*(3+11*h),-118-u*(30+36*h)+u*u*24,2*h,-4],'#d9c7b4','#9fd8ee');
    }
    if(s.shake){s.shake=false;s.shakeAt=t}
    const since=s.shakeAt===undefined?9:t-s.shakeAt;
    if(b.palmRain>.5)for(let i=0;i<5;i++){
      // The rain he is measuring: tiny crowns on the open hand.
      const g=t*(3.4+i*.4)+i*.41,n=Math.floor(g),u=(g-n)*2.6,h=sin(n*9.1+i*3.3);
      if(u>1)continue;
      const x=57+5*h,y=-124;ctx.globalAlpha=.95*(1-u)*b.palmRain;ctx.strokeStyle='#d9f4ff';ctx.lineWidth=1.1;ctx.beginPath();
      for(const d of [-1.6,-.6,.6,1.6]){ctx.moveTo(face*(x+d*1.4),y);ctx.lineTo(face*(x+d*(2+4*u)),y-(9-2*abs(d))*u*(1.7-u))}
      ctx.stroke();
    }
    if(since<.62)for(let i=0;i<30;i++){
      const h=abs(sin(i*127.1)*43758.5)%1,along=14+76*(abs(sin(i*311.7)*9631.3)%1),u=since/(.38+.24*h);
      if(u>=1)continue;
      const x=mouth.x-along*cos(mouth.a)-(24+52*h)*u,y=mouth.y-along*sin(mouth.a)+(8-40*h)*u+92*u*u;
      if(y>-1)continue;
      ctx.globalAlpha=.95*(1-u);dot(ctx,face*x,y,1.2+1.1*h*(1-.5*u),i%3?'#bfe6ff':'#f4fbff');
    }
    if(window.Nocturne?.active&&!(b.yaw>.3)&&!s.pose&&(p.roll??1)>=1){
      // Rain bursting on the crown, the pauldron and the lacquered saya.
      for(let i=0;i<6;i++){
        const g=t*(3.1+i*.23)+i*.37,n=Math.floor(g),u=(g-n)*3.4;
        if(u>1)continue;
        const h=sin(n*12.9+i*4.1)*.5+.5,on=i<2?[b.skull.x-6+13*h,b.skull.y-22+3*abs(h-.5)]:i<4?[b.skull.x-16+22*h,b.skull.y+7+4*h]:[mouth.x-(8+70*h)*cos(mouth.a),mouth.y-3-(8+70*h)*sin(mouth.a)];
        ctx.globalAlpha=.75*(1-u);ctx.strokeStyle='#d6efff';ctx.lineWidth=.8;ctx.beginPath();
        for(const d of [-1,1]){ctx.moveTo(face*(on[0]+d*1.2),on[1]-1);ctx.lineTo(face*(on[0]+d*(2+5*u)),on[1]-1-5*u*(1-.5*u)-h)}
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // Street light on the figure's own layer, before it is laid on the night:
  // a cold wet edge from the sky and one coloured edge from the nearest sign
  // or lantern, changing side as he runs past it.
  const rimA=typeof document==='undefined'?null:document.createElement('canvas');
  const ramps=new Map(),signs=['#ff3f86','#28dcff','#ffb04a','#a46bff','#39ffb4','#ff5a3c'];
  let district=null;
  function ramp(color){
    let c=ramps.get(color);
    if(!c){
      c=document.createElement('canvas');c.width=64;c.height=4;const g=c.getContext('2d'),f=g.createLinearGradient(0,0,64,0);
      f.addColorStop(0,color+'00');f.addColorStop(.5,color+'00');f.addColorStop(.7,color+'c0');f.addColorStop(1,color);g.fillStyle=f;g.fillRect(0,0,64,4);ramps.set(color,c);
    }
    return c;
  }
  function brightest(p,t){
    let best={k:0,dir:1,color:signs[2],high:.6};
    const street=district?.level;
    for(const l of street?.streetLamps||[]){
      const dx=l.x-p.x,dy=l.y-112-(p.y-90),d=hypot(dx,dy*.8);
      const k=1.05*(1-smooth((d-60)/300));
      if(k>best.k)best={k,dir:max(-1,min(1,dx/46)),color:'#ffb04a',high:.5};
    }
    // Signs, shop windows and traffic: one colour per stretch of street.
    const cell=460,at=((p.x||0)+(p.travelOrigin||0))/cell,n=Math.round(at),f=at-n;
    const hash=abs(sin(n*91.7+(district?.index||0)*17.3)*43758.5)%1,tone=signs[Math.floor(hash*6)];
    const buzz=hash>.72?.84+.16*(sin(t*31+n)>-.55?1:-.6):1;
    const k=(.5+.5*cos(TAU*f))*.92*buzz;
    if(k>best.k)best={k,dir:max(-1,min(1,-f*7)),color:tone,high:.25};
    return best;
  }
  function light(c,p,t,full=true){
    const fade=p.fade>0?p.fade:0;
    if(!rimA||!full&&!fade)return;
    c.save();
    if(full){
      const src=c.canvas,m=c.getTransform(),k=m.a||1,g=rimA.getContext('2d'),q=brightest(p,t);
      const x=-190,y=-250,w=380,h=280,sx=Math.round(m.e+x*k),sy=Math.round(m.f+y*k),sw=Math.ceil(w*k),sh=Math.ceil(h*k);
      if(rimA.width!==sw*2||rimA.height!==sh){rimA.width=sw*2;rimA.height=sh}
      // Both edges are cut side by side before the figure is touched again:
      // the layer is read once per frame instead of once per light.
      const cut=(at,dx,dy,color)=>{
        g.globalCompositeOperation='source-over';g.drawImage(src,sx,sy,sw,sh,at,0,sw,sh);
        // Twice, so soft outline pixels do not survive as a ring all round.
        g.globalCompositeOperation='destination-out';
        g.save();g.beginPath();g.rect(at,0,sw,sh);g.clip();
        for(let i=0;i<2;i++)g.drawImage(src,sx,sy,sw,sh,at+dx*k,dy*k,sw,sh);
        g.restore();
        g.globalCompositeOperation='source-atop';g.fillStyle=color;g.fillRect(at,0,sw,sh);
      };
      const lit=q.k>.06;
      g.globalCompositeOperation='source-over';g.clearRect(0,0,sw*2,sh);
      cut(0,0,1.6,'#7fb4e8');
      if(lit)cut(sw,-2.3*(abs(q.dir)<.25?.25*Math.sign(q.dir||1):q.dir),1.1*q.high+.3,q.color);
      c.globalCompositeOperation='source-atop';c.globalAlpha=.17*q.k*Math.min(1,abs(q.dir)*1.4);
      if(q.dir>=0)c.drawImage(ramp(q.color),-200,-250,400,290);
      else {c.save();c.scale(-1,1);c.drawImage(ramp(q.color),-200,-250,400,290);c.restore()}
      const X=(sx-m.e)/k,Y=(sy-m.f)/k;
      c.globalCompositeOperation='lighter';
      c.globalAlpha=.42;c.drawImage(rimA,0,0,sw,sh,X,Y,sw/k,sh/k);
      if(lit){c.globalAlpha=.72*q.k;c.drawImage(rimA,sw,0,sw,sh,X,Y,sw/k,sh/k)}
    }
    if(fade){
      c.globalCompositeOperation='source-atop';c.globalAlpha=clamp(fade*1.7);c.fillStyle='#04060d';c.fillRect(-320,-360,641,448);
      c.globalCompositeOperation='destination-out';c.globalAlpha=smooth((fade-.45)/.55);c.fillRect(-320,-360,641,448);
    }
    c.restore();
  }
  function oval(ctx,x,y,rx,ry){
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);ctx.arc(0,0,1,0,TAU);ctx.restore();
  }
  function drip(ctx,x,y,phase,k){
    if(phase<.55){
      const g=phase/.55;
      ctx.globalAlpha=.85*k*g;ctx.beginPath();
      oval(ctx,x,y+1.6*g,1.3+.8*g,1.4+1.9*g);ctx.fill();return;
    }
    const f=(phase-.55)/.45,d=f*f*1.35;
    if(d<1){
      ctx.globalAlpha=.88*k;ctx.beginPath();
      oval(ctx,x,y-y*d,1.35,3.4+4.5*f);ctx.fill();
    }else{
      const q=(d-1)/.35;
      ctx.globalAlpha=.7*k*(1-q);ctx.lineWidth=1.3;ctx.beginPath();
      oval(ctx,x,-.5,3+9*q,.9+2*q);ctx.stroke();
    }
  }
  // A different view of the skull, rather than the side portrait in a narrow
  // rectangle. The brow leads the cuirass. The temple plates disappear around
  // the cheekbones independently while the headband stays tied to the nape.
  function pivotFace(ctx,b,t,wind){
    const d=b.gaze,x=6.3*d;
    ctx.save();
    ctx.scale(b.view,1);
    ctx.rotate(b.head*b.view*(1-b.depth)+.061*d);

    shape(ctx,'M-9 -7Q-12 -13 -9 -17L-12 -15L-8 -20L-9 -21L-4 -21L-5 -23L0 -22L3 -24L3 -22L8 -22L7 -20Q12 -18 10 -9L13 -6L9 -7L11 -3L5 -4L0 1L-6 -4L-12 -4L-9 -7Z','#231b27','#0f101b',1);
    shape(ctx,'M-10 -16L-6 -21L-7 -18L-1 -22L-3 -18L3 -22L2 -19L6 -21L6 -18L9 -17L8 -14Z','#564448');
    shape(ctx,'M-8 -18L-5 -20M-4 -19L-1 -21M0 -20L2 -21M5 -19L7 -19',null,'#e2aa77',.85);
    for(const i of [-1,1]){
      ctx.save();ctx.scale(i,1);
      shape(ctx,'M6 -12L10 -13L10 -6L6 -5Z','#7c4336','#151327',.86);
      line(ctx,8,-11,9,-9,'#ffbd83',1.2);
      ctx.restore();
    }
    ctx.beginPath();ctx.moveTo(-8.3,-14);ctx.lineTo(8.3,-14);
    ctx.lineTo(8.3+x*.25,-6);ctx.lineTo(x+3.4,-.4);
    ctx.lineTo(x-2.7,.1);ctx.lineTo(-8.4+x*.28,-5.7);ctx.closePath();
    ctx.fillStyle='#bd704b';ctx.strokeStyle='#261823';ctx.lineWidth=1;ctx.fill();ctx.stroke();
    ctx.save();ctx.clip();ctx.translate(x,0);
    shape(ctx,'M-10 -14L8 -13L2 -10L8 -8L2 -5L-1 -6L-3 -9L-11 -10Z','#efa464');
    shape(ctx,'M-11 -8L-4 -6L-1 -4L0 -5L2 -4L7 -8L8 0L-10 3Z','#382331');
    shape(ctx,'M0 -11L-2 -6L.7 -5L2 -6Z','#743537');
    shape(ctx,'M0 -10L1 -6L-.5 -6.4Z','#ffda8e');
    shape(ctx,'M-2 -3L1 -3.4L3 -3M-2 -1L1 -.7',null,'#d3885e',.75);
    for(const i of [-1,1]){
      ctx.save();ctx.scale(i,1);
      shape(ctx,'M.6 -10L7 -13L7 -8L3 -7L2 -5L1 -8Z','#162237','#17101b',.7);
      shape(ctx,'M1.5 -9.6L6 -11L5 -9L3 -8.7L3 -7Z','#1bfdff');
      line(ctx,2,-9.2,4.58,-9.9,'#edffff',1.02);
      ctx.restore();
    }
    ctx.restore();
    for(const i of [-1,1]){
      ctx.save();ctx.scale(i,1);ctx.translate(8+.52*i*d,-10);
      const span=2.1-1.49*i*d;
      line(ctx,0,0,-span,4,'#102236',span+1.9);line(ctx,0,0,-span,4,'#00bcd6',1.49);
      line(ctx,-span,4,-span-1.21,5,'#9fffff',.86);
      dot(ctx,0,-.5,1.26,'#68faff');ctx.restore();
    }
    shape(ctx,'M-10 -12L-10 -16Q-3 -19 10 -16L10 -12Q4 -14 -2 -12L-10 -12Z','#b5162d','#470e21',.86);
    shape(ctx,'M-9 -15Q0 -18 9 -15M-8 -13.3L-1 -15',null,'#fc5240',1.18);
    ctx.translate(x,0);
    shape(ctx,'M-2 -15L-.6 -14.3L0 -16L.7 -14.3L2 -15L0 -12.7Z','#ffd47a');
    ctx.restore();
  }
  function turnPose(p){
    const s=states.get(p), b=s?.last;
    const face=s?.visibleFace||(p.face===-1?-1:1);
    return {face,side:b?.side??face,depth:b?.depth||0,yaw:b?.yaw||0};
  }
  function draw(ctx,p,time,extra,observe) {
    const s=prepare(p,time);
    const r=s.roll, fold=smooth(r/.239)*(1-smooth((r-.647)/.349));
    const a=acting(p),u=clamp(p.progress||0);
    const turn=s.turn>0&&s.turn<1?sin(PI*s.turn):0;
    const face=s.turn>.5?s.oldFace:(p.face===-1?-1:1);
    // An aerial turn reverses the side profile, not the angular momentum.
    // Keep the spin in world space as the shoulders cross underneath it.
    const spin=r<1?(p.rollFace||face)===face?s.spin:1-s.spin:0;
    s.visibleFace=face;
    const aim=atan2(sin(p.aim||0),cos(p.aim||0)*(a==='bow'?p.face:face));
    const track=a==='attack'?moveFor(p):null;
    const contact=track&&p.contactSwing===p.swingId&&!!p.swingId;
    const metal=contact&&p.contactMetal;
    const archer=a==='bow',hook=a==='grapple';
    const b=locomotion(p,time,s);
    b.room=floorRoom(p);
    balance(p,s,b,time);
    gesture(p,s,b,u,a,aim,track,time);
    accent(p,s,b,u,a,track,time);
    habits(p,s,b,time);
    if(s.pose)s.pins=null;else support(p,s,b,time,a,s.pivot?p.face:face);
    if(s.pivot&&face!==p.face){
      const {lead,back}=b;
      b.lead=baseFoot(-back.x,back.y,back.rot);
      b.back=baseFoot(-lead.x,lead.y,lead.rot);
    }
    // All joints project from the same unit arc, with a faster gaze and
    // slower belt. World-space wind and hand balance survive the side change.
    b.view=face;
    b.depth=turn*turn;
    b.side=turn?face*abs(cos(PI*s.turn)):face;
    // Hold momentum if a second input interrupts this turn. Facing may
    // change twice while the same fold is still travelling down the coat.
    b.orbit=(s.pivot?p.face:s.arcPolarity)||p.face;
    const crest=b.orbit===p.face?s.turn:1-s.turn;
    b.drag=b.orbit*turn*(crest-.32)*2.7;
    b.guardSide=-b.orbit*face;
    b.gaze=cos(PI*smooth((1-crest)/.83))*(-b.orbit);
    b.yaw=smooth(turn);
    if(b.yaw){
      // Center the sternum in the actual rendered pose, including an
      // interrupted idle blend, so the half-turn has no lateral jump.
      b.lean*=1-b.yaw;b.x*=1-b.yaw;
      if(!archer){b.fx=mix(b.fx,0,b.yaw);b.fy=mix(b.fy,-78,b.yaw)}
      if(!p.ground){
        // Foreshorten the reaching leg around the ball of the boot. On a
        // reversed somersault both knees stay folded until the turn clears.
        const width=9.5+abs(b.lead.x-b.back.x)*.089;
        const midY=.5*(b.lead.y+b.back.y)-16.84*fold;
        b.lead.x=mix(b.lead.x,width,b.yaw);
        b.back.x=mix(b.back.x,-width,b.yaw);
        b.lead.y=mix(b.lead.y,midY,b.yaw);
        b.back.y=mix(b.back.y,midY,b.yaw);
        b.lead.rot=mix(b.lead.rot,.267+.517*fold,b.yaw);
        b.back.rot=mix(b.back.rot,.267+.593*fold,b.yaw);
      }
      b.turn*=1-.84*b.yaw;
      b.flex*=1-b.yaw;b.twist*=1-b.yaw;b.torque*=1-b.yaw;b.advance*=1-b.yaw;
    }
    if(archer&&s.pivot){
      // Hands travel in street space as the chest turns. Show the bow
      // only as it clears the shoulder, before the arrow reaches the string.
      if(face!==p.face){b.fx=b.bow.fx=-b.fx;b.gx=b.bow.gx=-b.gx}
      b.bow.visible*=smooth((u-.079)/.076);
    }
    // The ferry bench is at hip height. Lower the pelvis first and keep
    // both soles on the planks, so the same leg IK can fold the knees.
    if(p.bench){
      const k=smooth(p.bench),lean=sin(k*PI);
      b.x=mix(b.x,-9,k);b.y=mix(b.y,-50+.68*sin(time*2.2),k);
      b.lean=mix(b.lean,.062+.01*sin(time),k)+lean*.36;
      b.head-=.08*k;b.hipRoll*=1-k;b.torque*=1-k;b.flex*=1-k;
      b.lead=baseFoot(mix(b.lead.x,37,k),mix(b.lead.y,0,k),b.lead.rot*(1-k));
      b.back=baseFoot(mix(b.back.x,20,k),mix(b.back.y,0,k),b.back.rot*(1-k));
      b.billow*=1-k;
    }
    const spine=spinePose(b,s,p,time);
    const {girdle:{x:chestX,y:chestY},neck:{x:neckX,y:neckY},chestAngle:upperSpine}=spine;
    const advance=b.advance, coupled=track===cuts[2];
    const high=coupled?smooth((u-.076)/.062)*(1-smooth((u-.204)/.082)):0;
    const leadArm=shoulderRig(spine,b,true,coupled,high,advance);
    leadArm.cyber=true;
    const trailArm=shoulderRig(spine,b,false,coupled,high,advance);
    const near=leadArm.shoulder,far=trailArm.shoulder;
    // Let the returning arm emerge on the opposite edge of the waistcoat.
    // The inner end of each collarbone stays with the rising sternum.
    const spread=b.yaw;
    if(spread){
      // Bring BOTH sockets into view. The raised side passes through
      // screen space without lifting the other shoulder as the hips catch up.
      const open=smooth((turn-.06)/.89);
      for(const arm of [leadArm,trailArm]){
        const sign=arm===leadArm?-1:1;
        const tilt=sign*face*b.orbit;
        const arc=sign*(19.5+2.8*tilt*turn);
        const {scapula,clavicle,shoulder}=arm;
        scapula.x=mix(scapula.x,chestX+arc*.41,open);
        clavicle.x=mix(clavicle.x,chestX+arc*.72,open);
        shoulder.x=mix(shoulder.x,chestX+arc,open);
        shoulder.y=mix(shoulder.y,chestY+3.2*tilt+2,open);
      }
    }
    const parry=a==='parry',blade=mount(b,u,track,parry);
    if(b.click){
      // The guard lifts clear of the throat along the scabbard's own axis.
      const {mouth}=blade,tilt=b.sayaTilt||0;
      if(tilt){
        const c=cos(tilt),z=sin(tilt),x=blade.grip.x-mouth.x,y=blade.grip.y-mouth.y;
        mouth.a+=tilt;blade.angle+=tilt;blade.grip.x=mouth.x+x*c-y*z;blade.grip.y=mouth.y+x*z+y*c;
      }
      blade.out=max(blade.out,b.click);blade.glint=max(blade.glint,b.clickGlow*.9);blade.shineAt=.06;
      blade.grip.x+=cos(mouth.a)*54*b.click;blade.grip.y+=sin(mouth.a)*54*b.click;
    }
    if(b.preDraw){
      const z=b.preDraw;
      b.gx=mix(b.gx,blade.grip.x,z)+15*z*(1-z);
      b.gy=mix(b.gy,blade.grip.y,z);
      b.angle=mix(b.angle,gripRotation(blade.angle),z);
    }
    // Treat two linked cuts as one guard change. The sword is already
    // outside the scabbard. Its last position is the starting point of
    // the new arc, including a late button tap halfway through recovery.
    const linked=p.ground&&track&&cuts.includes(track)&&!plunging(p);
    let gather=0;
    if(linked&&track!==cuts[2]){
      const lifting=track===cuts[1],z=smooth((u-.455)/.34);
      const weight=(s.link||0)*smooth((u-.451)/.221);
      if(weight>0){
        const lift=sin(PI*z);
        const x=lifting?mix(71,26,z)+3*lift:mix(p.crossCut?29:47,22,z)+6*lift;
        const y=lifting?mix(-65,-136,z)+7*lift:mix(-122,-133,z)-8*lift;
        const angle=lifting?mix(.62,-1.94,z)-.29*lift:mix(p.crossCut?-1.95:-.94,-2.29,z);
        // A late press may find the point already behind the shoulder.
        // Commit once to the nearer way round, even across the ±π seam.
        if(s.linkTurn===null||weight<.066)s.linkTurn=Math.round((blade.angle-angle)/TAU);
        sweepGuard(blade,x,y,angle+(s.linkTurn||0)*TAU,1,.95,weight,true);
        gather=lifting?weight*smooth((u-.52)/.257):0;
      }
    }
    const prior=s.edgeFrom;
    const follow=prior&&prior.face===face&&prior.action==='attack'&&track&&p.swingId===prior.id+1;
    if(follow&&linked&&prior.track===cuts[0]&&track===cuts[1]){
      // The elbow leads the returning edge around the shoulder. The wrist
      // opens on the approach, without re-drawing or crossing the face.
      const k=smooth(u/.283),rise=sin(PI*k);
      const weight=1-smooth((u-.121)/.15);
      const target=p.crossCut?-.87:-.58;
      // A late tap may find the edge a little beyond −π, stored on
      // the positive side of the seam. Carry it around the shoulder.
      // Going the other way draws a hook through the following cut.
      const angle=prior.angle>1?prior.angle-TAU:prior.angle;
      const a=mix(angle,.31,k)+target*rise;
      sweepGuard(blade,mix(prior.x,78,k)-19*rise,mix(prior.y,-93,k)-17*rise,
        a,mix(prior.out,1,smooth(u/.112)),mix(prior.projection,1,k),weight);
      gather*=1-weight;
    }else if(follow&&linked&&prior.track===cuts[1]&&track===cuts[2]){
      // Both palms climb together. Draw the wrists forward of the brow,
      // taking the weight of the long cut on the far palm at the apex.
      const k=smooth(u/.157),rise=sin(PI*k);
      const weight=1-smooth((u-.088)/.076);
      const angle=prior.angle>1?prior.angle-TAU:prior.angle;
      const x=mix(prior.x,-16,k)+8*rise;
      const y=mix(prior.y,-181,k)-6*rise;
      sweepGuard(blade,x,y,mix(angle,-2.87,k),mix(prior.out,1,smooth(u/.082)),mix(prior.projection,1,k),weight);
      gather=mix(prior.brace,1,smooth(u/.093));
    }else if(follow&&!p.ground&&prior.out>.35&&p.stroke?.type?.startsWith('air')){
      // Linked aerial cuts carry the drawn steel past the shoulder.
      // Leave the hand on its authored path well before contact.
      const lift=track===hammer,end=lift?.157:.134;
      if(u<end){
        const next=actionPath(p,track,end,sample(edgeTrack(p,track),end,previous),proximity(p,end));
        const k=smooth(u/end);
        const arc=atan2(sin(next.angle-prior.angle),cos(next.angle-prior.angle));
        const x=mix(prior.x,next.x,k)+(lift?8:-4)*sin(PI*k);
        const y=mix(prior.y,next.y,k)-(lift?7:3)*sin(PI*k);
        sweepGuard(blade,x,y,prior.angle+arc*k,mix(prior.out,1,k),
          mix(prior.projection,next.projection,k),1-smooth((u-end*.66)/(.34*end)));
      }
    }else if(prior&&(prior.face===face||s.pivot)&&prior.out>.025&&!hook&&!archer){
      // A late release or a cancelled step may catch the edge outside
      // its throat. Complete that last travel instead of hiding steel.
      const age=time-s.enter;
      const weight=1-smooth(age/(track||parry?.049:.073));
      if(weight>0){
        const side=prior.face*face;
        sweepGuard(blade,prior.x*side,prior.y,side>0?prior.angle:PI-prior.angle,prior.out,prior.projection,weight);
      }
    }
    // After releasing an arrow the string hand may still be at the
    // jaw. Let it find the hilt before withdrawing any steel. Rejoin
    // the normal edge track before the first damaging frame.
    let catchGrip=null;
    if(s.grasp&&(track||parry)){
      const end=coupled?.092:s.grasp.line?.128:.111;
      const reach=smooth(u/end),draw=smooth((u-end)/(s.grasp.line?.052:.073));
      if(draw<1){
        const rest=mount(b,0,null,false);
        sweepGuard(blade,rest.grip.x,rest.grip.y,rest.angle,0,rest.projection,1-draw);
        if(reach<1){
          const h=s.grasp;
          catchGrip={x:mix(h.x*face,blade.grip.x,reach),y:mix(h.y,blade.grip.y,reach)+4*sin(PI*reach)};
          b.angle=mix(h.pitch,gripRotation(blade.angle),reach);
        }
      }
    }
    const mouth=blade.mouth;
    if((a==='hurt'||a==='dead')&&blade.out>.001){
      // An interrupted cut brings the guard with the wrist.
      blade.grip.x=b.gx;blade.grip.y=b.gy;
    }
    const grip=catchGrip||(archer||hook||a==='dead'?{x:b.gx,y:b.gy}:
      b.cover>0?{x:mix(blade.grip.x,b.gx,b.cover),y:mix(blade.grip.y,b.gy,b.cover)}:blade.grip);
    const brace=parry?smooth((u-.011)/.238)*(1-smooth((u-.478)/.269)):track===cuts[2]?
      mix(gather,1,smooth((u-.06)/.06))*(1-smooth((u-.508)/.192)):gather;
    s.lastEdge={id:p.swingId,action:a,track,face,brace,x:blade.grip.x,y:blade.grip.y,
      angle:atan2(sin(blade.angle),cos(blade.angle)),out:blade.out,projection:blade.projection};
    const swing=track||parry?0:archer||hook||a==='hurt'||a==='dead'?1:clamp(b.run+b.air+(a==='dash'?1:0));
    const reachFront=fold>.22||s.wall>.5;
    const strideArm=!hook&&!archer&&!reachFront&&(a==='run'||a==='idle')&&p.ground;
    const pump=strideArm?smooth((swing-.08)/.81)*(1-spread):0;
    const rearLayer=!hook&&!archer&&!reachFront&&(strideArm?swing>.08:swing>.9);
    const stepping=rearLayer&&spread>.23;
    const free={
      x:mix(mix(mouth.x-8*cos(mouth.a)*(1-.75*b.yaw),b.fx,swing),grip.x-13*cos(blade.angle),brace),
      y:mix(mix(mouth.y-8*sin(mouth.a),b.fy,swing),grip.y-13*sin(blade.angle),brace)
    };
    if(parry){
      // Pass the open palm under the rising hilt. In the old pose it rode
      // the sheath backward and had to reverse by an entire forearm length.
      const rest=1-brace;
      const cradle=smooth((u-.03)/.175)*(1-smooth((u-.614)/.14));
      const hx=mix(b.x+22,b.gx-13*cos(b.angle),cradle);
      const hy=mix(b.y+9,b.gy-13*sin(b.angle),cradle);
      free.x=mix(b.x+6,hx,brace);
      free.y=mix(b.y-5,hy,brace)-12*brace*rest;
    }
    // Let the rear wrist clear the guard in a small arc, then meet the
    // scabbard as the stance settles. No snap back on the impact frame.
    if(coupled&&u>.508&&brace>0){
      const lift=sin(PI*brace);
      free.y-=6.75*lift;
      free.x-=2.4*lift;
    }
    // Swing from the socket. The elbow leads, the forearm follows with
    // a small phase lag and the knuckles turn with it, including at a jog.
    let elbowRun=null,handTilt=-.95;
    if(pump>0){
      const beat=TAU*s.phase+mix(-.31,.45,s.drive);
      // As the walk becomes a sprint the elbow folds and drives back,
      // then leads the fist forward. The forearm follows the upper arm.
      const upperPitch=mix(-.083,-.238,s.drive)-mix(.49,.982,s.drive)*cos(beat);
      const forePitch=mix(1.006,.052,s.drive)+mix(.405,.87,s.drive)*cos(beat-.39);
      const x=far.x+28*sin(upperPitch),y=far.y+28*cos(upperPitch);
      free.x=mix(free.x,x+26*cos(forePitch),pump);
      free.y=mix(free.y,y+26*sin(forePitch),pump);
      handTilt=mix(handTilt,forePitch-.4-.14*s.drive,pump);
      const relaxed=joint(far,free,29,27,-1);
      const weight=s.returnHand?pump*smooth((time-s.enter)/(s.returnHand.landing?.159:.106)):pump;
      elbowRun={x:mix(relaxed.x,x,weight),y:mix(relaxed.y,y,weight)};
    }
    if(b.armOut>.01&&!b.bridle){
      // Let go of the lacquer and use the arm for balance.
      const z=clamp(b.armOut)*(1-spread);
      free.x=mix(free.x,b.fx,z);free.y=mix(free.y,b.fy,z);
      if(elbowRun&&z>.5)elbowRun=null;
    }
    if(b.collarHand&&!b.handTo){
      const {k,tug=0,low}=b.collarHand;
      b.handTo=low?{...low,k}:{x:neckX+12+2.5*tug,y:neckY+8+4*tug,k};
      free.y+=8*sin(PI*k);
    }
    if(b.handGround>.01||b.handTo){
      const h=b.handTo||{x:b.fx,y:b.fy,k:b.handGround};
      free.x=mix(free.x,h.x,h.k);free.y=mix(free.y,h.y,h.k);
      if(elbowRun&&h.k>.4)elbowRun=null;
    }
    if(b.bridle){
      const {x,y,z}=b.bridle;
      const span=hypot(x-far.x,y-far.y);
      const reach=min(1,62/max(1,span));
      free.x=mix(free.x,far.x+(x-far.x)*reach,z);
      free.y=mix(free.y,far.y+(y-far.y)*reach,z);
    }
    if(s.returnHand){
      const leap=a==='jump'&&!p.secondJump;
      const settle=smooth((time-s.enter)/(leap?.15:s.returnHand.landing?.159:.106));
      const elbowLead=leap?sin(PI*settle):0;
      free.x=mix(s.returnHand.x*face,free.x,settle)+11*elbowLead;
      free.y=mix(s.returnHand.y,free.y,settle)-sin(PI*settle)*3+3.4*elbowLead;
      // Build this elbow against the interpolated hand, not the next
      // target. Also carry the actual elbow over a dash or footfall.
      const before=s.returnHand.from;
      if(before){
        const through=elbowRun||joint(far,free,29,27,-1);
        const strength=1-settle;
        elbowRun={x:mix(through.x,before.x*face,strength),y:mix(through.y,before.y,strength)};
      }
      if(settle===1)s.returnHand=null;
    }
    if(s.foldIn&&(track||parry)&&!(follow&&coupled&&prior.brace>.92)){
      const h=s.foldIn;
      const reach=smooth(u/(follow&&coupled?.082:h.span));
      // The off hand swings around the breastplate on an aerial cut.
      const round=h.airborne?sin(PI*reach):0;
      free.x=mix(h.x*face,free.x,reach)+5*round;
      free.y=mix(h.y,free.y,reach)+13*round-sin(PI*reach)*4;
    }
    // Open the guard as he pivots. The hand uncurls from the sheathed
    // sword and catches the hilt on the other side before drawing the edge.
    const release=turn&&!archer?smooth((turn-.1)/.85):0;
    const unsheathing=track||parry;
    // A hand that has just let go comes home over an eighth of a second.
    const gone=b.gripTo?0:s.gripAt===undefined||track||parry||archer||hook?1:smooth((time-s.gripAt)/.13);
    const clutch=b.gripTo||(gone<1&&s.gripWas?{x:s.gripWas.x*face,y:s.gripWas.y,rot:s.gripWas.rot,k:1-gone}:null);
    const iron=(release||clutch)&&!unsheathing&&blade.grip===grip?{...grip}:grip;
    if(clutch&&iron!==grip){iron.x=mix(iron.x,clutch.x,clutch.k);iron.y=mix(iron.y,clutch.y,clutch.k)}
    // A ledge or cable can be released before the grip has fully closed.
    // Save the reaching hands before a wall kick adds its own rotation.
    if(b.gripTo){
      s.gripWas={x:iron.x*face,y:iron.y,rot:b.gripTo.rot,fx:free.x*face,fy:free.y};
      s.gripAt=time;
    }
    {
      const c=cos(TAU*spin),z=sin(TAU*spin),x=iron.x,y=iron.y+85;
      const palm={x:face*(x*c-y*z),y:x*z+y*c-85},base=Object.getPrototypeOf(p);
      palms.set(p,palm);if(base&&base!==Object.prototype)palms.set(base,palm);
    }
    const aloft=clutch&&iron!==grip&&clutch.k>.35;
    let elbowTurn=null,elbowGuard=null;
    if(release){
      // 'catchSide' stays in screen space across the arm depth exchange.
      // The bracing elbow rises first. Its partner protects the obi.
      const catchSide=b.orbit*face;
      const place=(hand,socket,sign)=>{
        const rise=sign*catchSide;
        const lift=rise>0?12:-5;
        if(unsheathing&&hand===iron){
          // Direction changes never release a drawn or drawing katana.
          // Keep the wrist locked to the moving guard, using the rising
          // elbow to clear the buckle instead.
          return null;
        }
        const catchGrip=rise<0&&!unsheathing;
        hand.x=mix(hand.x,catchGrip?grip.x:chestX+sign*(18+rise*5),release);
        hand.y=mix(hand.y,catchGrip?grip.y:chestY+35-lift,release);
        return {x:socket.x+sign*(12+rise*3),y:socket.y+22.6-rise*3};
      };
      elbowTurn=place(iron,near,-1);
      elbowGuard=place(free,far,unsheathing?b.guardSide:1);
      trailArm.cyber=turn>.78;
      handTilt=mix(handTilt,-.53,release);
    }
    // During a leap the balancing hand is unconstrained by a prop.
    // Let its elbow give at full extension without stretching the sleeve.
    if(!hook&&!archer&&!b.bridle&&!b.handTo&&!b.handGround&&!s.pose&&
       (b.air>.01||s.returnHand||b.armOut>.01)&&brace<.1){
      const x=free.x-far.x,y=free.y-far.y,d=hypot(x,y);
      if(d>51){
        const k=(51+7*(1-Math.exp((51-d)/7)))/d;
        free.x=far.x+x*k;free.y=far.y+y*k;
      }
    }
    collar(near,iron);
    collar(far,free);
    if(elbowRun&&!archer&&!hook)projectElbow(elbowRun,far,free,0,0,0);
    const roll=gripRotation(blade.angle);
    const guardHand=b.bridle?mix(mouth.a,b.bridle.angle,b.bridle.z):mix(mouth.a,roll+.123,brace);
    let elbow=archer?drawElbow(b.bow,near,grip):null;
    if(catchGrip&&s.grasp.elbow){
      const prev=s.grasp.elbow,carry=1-smooth(u/.107);
      elbow=joint(near,iron,29,27,-1);
      projectElbow(elbow,near,iron,prev.x*face-near.x,prev.y-near.y,carry);
    }
    const sweepSide=coupled?-.98+.49*brace+1.34*high:-1;
    const guide=coupled?smooth((u-.051)/.039)*(1-smooth((u-.286)/.092)):0;
    if(guide)sample(crownElbows,u,elbows);
    armPose(leadArm,iron,-1,archer?b.bow.pitch:catchGrip||hook||a==='hurt'||a==='dead'?b.angle:aloft?mix(roll,clutch.rot,clutch.k):roll,elbow,guide,1);
    armPose(trailArm,free,mix(sweepSide,.941,spread),archer?b.bow.pitch:hook?b.cableAngle+.48:rearLayer?handTilt:guardHand,elbowRun,guide,3);
    if(release){
      // Blend against the wrist-corrected pose. Interpolating against the
      // opposite elbow pole caused a snap when a jump became a pivot.
      const orbit=(arm,target,rot)=>{
        const q=arm.elbow;
        q.x=mix(q.x,target.x,release);q.y=mix(q.y,target.y,release);
        armPose(arm,arm.palm,1,mix(rot,arm===leadArm?.53:-.53,release),q);
      };
      if(!unsheathing)orbit(leadArm,elbowTurn,roll);
      orbit(trailArm,elbowGuard,handTilt);
    }
    // Preserve the hands actually drawn for the next transition. During a
    // cut the free hand follows the guard, not the dormant animation channel.
    b.elbow={x:trailArm.elbow.x*face,y:trailArm.elbow.y};
    if(archer||clutch)b.leadElbow={x:leadArm.elbow.x*face,y:leadArm.elbow.y};
    b.fx=free.x;b.fy=free.y;b.gx=iron.x;b.gy=iron.y;s.last=b;
    // Tension and mass lag one another, so the lining can catch up after
    // the main body has already settled at the end of a cut.
    if(s.drape==null){s.drape=s.lining=b.billow;s.stole=b.peel;s.trailing=b.twist}
    s.stole=mix(s.stole,b.peel,1-Math.exp(-36*s.dt));
    s.trailing=mix(s.trailing,b.twist,1-Math.exp(-28*s.dt));
    s.drape=mix(s.drape,b.billow,1-Math.exp(-26*s.dt));
    s.lining=mix(s.lining,s.drape,1-Math.exp(-18*s.dt));
    // Five low-cost, time-based cloth joints. Each approaches the
    // previous joint analytically so a fast monitor cannot stiffen silk.
    const wave=s.clothWave??=new Float32Array(5);
    const drive=8*(s.drape-b.billow)+6*(s.trailing-b.twist)
      -4.6*s.inertia+4.7*clamp((p.vy||0)/720)*s.air;
    // Wet silk keeps moving after the body stops: the end of a cut, a
    // dash stop, a landing or a blow sends one damped swing through it.
    if(s.kickAction!==a||s.kickSwing!==p.swingId||s.kickGround!==p.ground||s.kickFace!==p.face){
      let hit=0;
      if(s.kickAction!==undefined){
        if(s.kickAction==='attack'&&a!=='attack')hit+=215;
        else if(a==='attack'&&s.kickSwing!==p.swingId)hit-=(p.swingId&1)?120:-120;
        if(s.kickAction==='dash'&&a!=='dash'){hit+=200;if(p.ground)s.skidAt=time}
        if(a==='hurt'&&s.kickAction!=='hurt')hit+=170;
        if(p.ground&&s.kickGround===false)hit-=130;
        else if(!p.ground&&s.kickGround===true)hit+=110;
        if(a==='parry'&&s.kickAction!=='parry')hit-=100;
        if(s.kickFace!==p.face)hit+=85;
      }
      s.kickV=(s.kickV||0)+hit;
      s.kickAction=a;s.kickSwing=p.swingId;s.kickGround=p.ground;s.kickFace=p.face;
    }
    // One travelling fold per *landed* stroke. The hit and ensuing stop
    // share one swing id, so neither hit-stop nor multi-hits pump the spring.
    if(contact&&s.foldStrike!==p.swingId){
      s.foldStrike=p.swingId;
      const torque=track===cuts[0]?1:track===reply?-.57:-1;
      s.kickV=(s.kickV||0)+torque*(metal?147:102)*(track===cuts[2]?1.24:1);
    }
    s.kickV=(s.kickV||0)-(300*(s.kickX||0)+7.2*s.kickV)*s.dt;
    s.kickX=max(-11,min(11,(s.kickX||0)+s.kickV*s.dt));
    const propagate=1-Math.exp(-31*s.dt);
    for(let j=4;j>=0;j--){
      const target=j?wave[j-1]:min(12,max(-12,drive+s.kickX));
      wave[j]+=propagate*(target-wave[j]);
    }
    s.knot=mix(s.knot??0,drive,1-Math.exp(-47*s.dt));
    b.flutter=s.knot;
    // The ribbon ends are a second, slower joint behind the knot, so a
    // stop or a cut sends a visible wave down the silk before it settles.
    s.tail=mix(s.tail??s.knot,s.knot,1-Math.exp(-15*s.dt));
    b.whip=max(-9,min(9,s.knot-s.tail));
    s.belt=mix(s.belt??b.sash,b.sash,1-Math.exp(-22*s.dt));
    b.tie=mix(b.sash,s.belt,.63);
    const flow=clamp(s.wind+(b.draft||0)-.86*turn);
    const mainLift=mix(b.billow,s.drape,.66), backLift=mix(b.billow,s.lining,.82);
    ctx.save();ctx.scale(face,1);ctx.lineCap='round';ctx.lineJoin='round';
    b.skull={x:neckX+2.6*(1-b.yaw),y:neckY-1.3+1.4*b.yaw};
    if(a==='dash'&&!calm())speedSmear(ctx,b,neckX,neckY,u,time);
    trackSlash(s,p,time,a,u,metal,blade,r<1?spin:0);
    slashes(ctx,s,p,time);
    if(r<1){
      ctx.translate(0,-85);ctx.rotate(TAU*spin);ctx.translate(0,85);
    }
    const pivot=b.yaw, capeScale=1-.16*pivot;
    const loose=.53*s.stole+.47*b.peel;
    const mantleShift=-loose*10.7-3.4*s.trailing;

    // At the half-turn the red panel passes behind the shoulder and falls
    // down the back. Move both the anchor and the visible edge of the silk.
    const behind=smooth((pivot-.16)/.83);
    if(behind){
      for(let i=-1;i<=1;i+=2){
        ctx.save();ctx.translate(neckX,neckY+6);
        ctx.rotate(-face*b.drag*.51*behind+.045*sin(time*9+i*face)*behind);
        ctx.scale(i*behind*(.985+.068*sin(4.7*time+i*face)),min(.91,(-neckY-10)/99));
        returnFold(ctx);ctx.restore();
      }
    }
    // Both sheets hang from the shoulder yoke in street space. The turn
    // and the somersault only change how the chain is seen.
    const silk=s.silk||(s.silk={face:strand(8,97,15,2500,2.5,.34),lining:strand(8,103,13.4,2400,2.3,.32),
      long:strand(7,47,26,2500,2.4,.2),short:strand(6,34,30,2500,3,.2)});
    silk.long.give=silk.short.give=.25;
    const baseX=(p.x||0)+(p.travelOrigin||0),baseY=travelHeight(p),rc=cos(TAU*spin),rs=sin(TAU*spin);
    const q={wind:-face*(24+50*max(0,gust(time)))*(1-pivot)-face*(b.draft||0)*330,
      toWorld:(x,y)=>r<1?{x:baseX+face*(x*rc-(y+85)*rs),y:baseY-85+x*rs+(y+85)*rc}:{x:baseX+face*x,y:baseY+y},
      toBody:(x,y)=>{const dx=(x-baseX)*face,dy=y-baseY;
        return r<1?{x:dx*rc+(dy+85)*rs,y:-85-dx*rs+(dy+85)*rc}:{x:dx,y:dy}}};
    const slack=70*pivot,lay=y=>{
      // Outline of the back: shoulder blade, seat, then the rear calf.
      const h=clamp((y-neckY)/max(12,b.y-neckY));
      const spineX=mix(neckX-7,b.x-10,h)-3*sin(PI*h);
      const heel=min(b.lead.x,b.back.x)+3;
      const v=clamp((y-b.y)/max(12,-b.y));
      return (y<neckY?neckX-7-(neckY-y)*.75:mix(spineX,min(spineX,mix(spineX,heel,.34)),v))+slack+24*(s.skid||0)*clamp((y-neckY)/40);
    };
    const under=p.ground?-5:400,firm=1-Math.exp(-34*s.dt)*.55;
    silk.face.wide=silk.lining.wide=30;
    s.floating=mix(s.floating||0,p.floatAt!==undefined&&time-p.floatAt<.12?1:0,1-Math.exp(-9*s.dt));
    s.towed=mix(s.towed||0,b.tether||0,1-Math.exp(-16*s.dt));
    const loft=420*b.billow+4300*(b.toss||0)+(a==='dash'?1500:0)+(2900+15*max(0,-(p.vy||0)))*s.floating+1300*s.towed;
    q.rise=r<1?9:mix(mix(.3,.92,s.air),1.25,s.floating);
    const backX=neckX-6-12*pivot+mantleShift*.72+9*behind,backY=neckY+5;
    const faceX=neckX-5-12*pivot+mantleShift+11*behind,faceY=neckY+4+2.9*loose;
    silk.lining.deck=under+3-backY;silk.face.deck=under+3.5-faceY;
    flutterStrand(silk.lining,q,backX,backY,s.dt,loft*.9,lay,under-1,firm);
    flutterStrand(silk.face,q,faceX,faceY,s.dt,loft,lay,under,firm);
    ctx.save();ctx.translate(backX,backY);
    readStrand(silk.lining,q,spineOfSilk,silkCount,backX,backY);
    if(turn)ctx.scale(1-.16*pivot,capeScale);
    cape(ctx,time,flow,backLift,b.lean,false,silk.lining,pivot,wave);ctx.restore();
    function turningCape(far){
      ctx.save();
      if(behind){
        // Split the two depths at the shoulder. This keeps the silk opaque
        // while both halves revolve around the spine.
        const edge=neckX+32-82*behind;
        ctx.beginPath();ctx.rect(far?edge:-240,-250,far?235-edge:240+edge,361);ctx.clip();
      }
      ctx.translate(faceX,faceY);
      readStrand(silk.face,q,spineOfSilk,silkCount,faceX,faceY);
      if(pivot)ctx.scale((1-.16*pivot)*(1-.498*behind),capeScale);
      cape(ctx,time,flow,mainLift,b.lean,true,silk.face,pivot,wave);
      ctx.restore();
    }
    if(behind)turningCape(true);
    if(rearLayer&&!stepping){
      arm(ctx,trailArm);
      const span=(a==='jump'||a==='fall')&&!p.secondJump?
        smooth((s.jumpAge-.046)/.12)*(1-smooth(((p.vy||0)-63)/415)):0;
      flyingHand(ctx,free,handTilt,span);
    }
    if(b.riding)arm(ctx,trailArm);
    // The leg moving through the stance can still be behind its partner
    // when a turn is interrupted. Match the hip spread to the actual boots.
    const stance=pivot&&p.ground?smooth(.5+(b.lead.x-b.back.x)/47):1;
    // On a pitched roof each boot finds its own height and angle.
    const deckAt=p.ground&&(p.surface?.slope||p.surface?.dome)&&window.RainParkour?.deckY;
    if(deckAt)for(const key of ['lead','back']){
      const q=b[key],x=(p.x||0)+face*q.x,span=6*face;
      const lift=max(-34,min(34,deckAt(p.surface,x)-p.y)),pitch=atan2(deckAt(p.surface,x+span)-deckAt(p.surface,x-span),12);
      b[key]=baseFoot(q.x,q.y+lift,q.rot+pitch);
    }
    const twist=mix((4+sin(b.hipRoll)*5+4*b.torque),8.45*(stance*2-1),pivot);
    const cant=mix(b.hipRoll*12+2.25*b.torque,face*b.orbit*1.9,pivot);
    let leadLeg,backLeg;
    // The crossing shin passes in front and then recedes. Keep the depth
    // order attached to the leg in world space at the centre of the arc.
    if(pivot>.4&&face===b.orbit){
      backLeg=leg(ctx,{x:b.x-twist,y:b.y-cant},b.back,true,p.ground,pivot,stance);
      leadLeg=leg(ctx,{x:b.x+twist,y:b.y+cant},b.lead,false,p.ground,pivot,stance);
    }else{
      leadLeg=leg(ctx,{x:b.x+twist,y:b.y+cant},b.lead,false,p.ground,pivot,stance);
      backLeg=leg(ctx,{x:b.x-twist,y:b.y-cant},b.back,true,p.ground,pivot,stance);
    }
    torso(ctx,b,time,spine);
    if(behind<1)turningCape(false);
    sheath(ctx,mouth,max(turn,fold*.68),b.preDraw);
    if(stepping||archer||(!hook&&!rearLayer&&swing<=.9))arm(ctx,trailArm,trailArm.cyber?b:null);
    if(!aloft)arm(ctx,leadArm,archer?null:b,archer);
    if(behind){
      ctx.save();ctx.translate(neckX,neckY+3);
      ctx.rotate(upperSpine*.64+face*b.orbit*.117*behind);
      ctx.scale(behind,1);
      yoke(ctx);ctx.restore();
    }
    if(behind<1){
      ctx.save();ctx.translate(neckX-1.87+mantleShift*.59,neckY+3.16+.36*b.slope);
      ctx.rotate(upperSpine*.617+.086*b.turn+.184*s.trailing+.014*b.slope);
      ctx.scale((.967-.167*loose)*(1-behind),.889-.162*loose);
      mantle(ctx);ctx.restore();
    }
    if(archer){
      forearm(ctx,leadArm);
      bow(ctx,b.bow);fist(ctx,free,b.bow.pitch);
      if(p.drawn>0&&!p.fired)ember(ctx,b.gx+34*cos(aim),b.gy+34*sin(aim),clamp(p.drawn/.36),time,p.heavyShot);
    }else if(s.lowerBow){
      const old=s.lowerBow,returning=smooth((time-old.at)/(track||parry?.043:.077));
      if(returning<1&&old.face===face){
        bow(ctx,{...old,free:true,fx:free.x,fy:free.y,
          pitch:old.pitch+.43*returning,bend:old.bend*(1-returning),
          nock:mix(old.nock,-15,returning),visible:old.visible*(1-returning)});
      }else s.lowerBow=null;
    }
    // The far shoulder leads the overhead motion. Keep the eyes visible
    // as the steel turns out of the picture plane on the way to the apex.
    const answer=p.hp>0&&p.riposteUntil>time?clamp((p.riposteUntil-time)/.65):0;
    if(!p.railSword)katana(ctx,blade,parry,p.bladeBlood||0,p.bloodCoat||0,metal?1-smooth((u-.34)/.42):0,answer);
    const skullX=neckX+2.6*(1-b.yaw),skullY=neckY-1.3+1.4*b.yaw;
    {
      const knot=(1-b.yaw)*cos(PI*(b.glance||0)),c=cos(b.head),z=sin(b.head),kx=skullX-10.4*knot*c+10.3*z,ky=skullY-10.4*knot*z-10.3*c;
      const free=y=>kx+3+60*b.yaw+(y>ky?2:0),rise=q.rise;
      if(rise<9)q.rise=mix(.75,2.4,s.air);
      flutterStrand(silk.long,q,kx,ky,s.dt,0,free,400,.8);
      flutterStrand(silk.short,q,kx,ky+1,s.dt,0,free,400,.8);
      q.rise=rise;
      headband(ctx,silk.short,q,kx,ky+1,1.9,'#b21628','#6d0f22','#fa5452');
      headband(ctx,silk.long,q,kx,ky,2.5,'#ed3031','#9c1526','#ffb077');
    }
    ctx.save();ctx.translate(skullX,skullY);
    if(turn>.02&&abs(b.gaze)<.95)pivotFace(ctx,b,time,flow);
    else {
      if(turn>.02&&b.gaze*face<0)ctx.scale(-1,1);
      else if(b.glance){const c=cos(PI*b.glance);ctx.scale(Math.sign(c||1)*max(.42,abs(c)),1)}
      headArt(ctx,b,time,flow,clamp((p.vy||0)/650)*s.air);
    }
    ctx.restore();
    if(hook){
      if(!b.riding)arm(ctx,trailArm);
      ctx.save();ctx.translate(free.x,free.y);ctx.rotate(b.cableAngle);
      if(b.riding) {
        shape(ctx,'M-24 -2.4L3 -2.4 7 -1.2 7 1.2 3 2.4 -24 2.4Z','#642b21','#100d20',1.26);
        shape(ctx,'M-21 -2L-9 2 M-18 -2L-6 2 M-15 -2L-3 2 M-12 -2L0 2',null,'#e19655',.91);
        shape(ctx,'M-24 -3.4L-21 -3.4 -21 3.4 -24 3.4Z M5 -3L8 -3 8 3 5 3Z','#c49651','#1a1422',.73);
        dot(ctx,9,0,3.12,'#3a2722');dot(ctx,9,0,1.75,'#ffcb61');dot(ctx,9,0,.92,'#7bfaff');
      }else shape(ctx,'M-11 -2 L7 -2 12 0 7 2 -11 2Z','#7c4129','#050d23',1.3);
      if(!b.riding)shape(ctx,'M7 -3 L6 3 M-9 -2 L-9 2 M6 -1 L10 0',null,'#ffd875',1.55);
      ctx.restore();fist(ctx,free,b.cableAngle+.48);
    }else if(!archer&&reachFront&&swing>.9){
      arm(ctx,trailArm);fist(ctx,free,-.77);
    }
    if(b.bridle?.open&&b.bridle.z>.46)balanceHand(ctx,free,guardHand,b.bridle.z);
    else if(stepping||!hook&&!archer&&!rearLayer&&swing<=.9)fist(ctx,free,stepping?handTilt:guardHand,trailArm.cyber);
    if(b.bridle?.lens){
      ctx.save();ctx.translate(free.x,free.y);ctx.rotate(guardHand);
      ctx.globalAlpha*=b.bridle.z;
      shape(ctx,'M1 -5L9 -3L11 0L9 3L1 4Z','#80502c',ink,1.3);
      dot(ctx,8,0,2.9,'#5bdee2');dot(ctx,8,0,1.28,'#edffff');
      const rays=2*b.bridle.pulse;
      for(let i=-1;i<=1;i++)line(ctx,13,i*3,17+rays,i*(4+rays),'#94e4e8',1.4);
      ctx.restore();
    }
    if(aloft)arm(ctx,leadArm,b);
    const locked=grip===blade.grip;
    if(archer)bowHand(ctx,b.bow,grip);else fist(ctx,iron,aloft?mix(roll,clutch.rot,clutch.k):mix(locked?roll:b.angle,.53,unsheathing?0:release),true);
    if(a==='charge')kindle(ctx,mouth,p.charge||0,time,p.charged);
    ctx.restore();
    // Standing still in the rain: drops gather on the brow and the low end
    // of the scabbard, fall to the deck and leave a small ring.
    s.still=mix(s.still||0,a==='idle'&&p.ground?1:0,1-Math.exp(-(a==='idle'?2.2:16)*s.dt));
    if(s.still>.05&&!calm()){
      ctx.save();ctx.fillStyle=ctx.strokeStyle='#bfe6ff';
      drip(ctx,face*(skullX+12.5),skullY-6,(time*.61+.13)%1,s.still);
      drip(ctx,face*(mouth.x-86*cos(mouth.a)),mouth.y-86*sin(mouth.a)+2,(time*.47+.58)%1,s.still);
      ctx.restore();
    }
    // Badly hurt: laboured breath shows as a small cold cloud at the mouth.
    if(p.hp>0&&p.hp<=.34*(p.maxHp||5)&&a!=='dead'&&!calm()){
      const g=(time*.72)%1;
      if(g<.6){
        const q=g/.6;
        ctx.save();ctx.fillStyle='#cfe6f2';ctx.globalAlpha=.36*sin(PI*q);
        ctx.beginPath();oval(ctx,face*(skullX+15+10*q),skullY-3-4*q,3+6*q,2.2+3.6*q);ctx.fill();
        ctx.globalAlpha=.24*sin(PI*q);
        ctx.beginPath();oval(ctx,face*(skullX+21+13*q),skullY-6-6*q,2.4+4.5*q,1.8+3*q);ctx.fill();
        ctx.restore();
      }
    }
    if(!calm())spray(ctx,p,s,b,time,face,mouth);
    // Skid at the end of a ground dash: a short fan of water off the boot.
    const skid=s.skidAt!==undefined?(time-s.skidAt)/.26:2;
    if(skid>=0&&skid<1&&p.ground&&!calm()){
      ctx.save();ctx.strokeStyle='#bfe6ff';ctx.lineCap='round';
      const lift=sin(PI*skid),fx=max(b.lead.x,b.back.x)+8;
      for(let i=0;i<5;i++){
        const reach=(9+5*i)*smooth(skid*1.6),h=(2.5+2.3*i)*lift;
        ctx.globalAlpha=.62*(1-skid);ctx.lineWidth=1.5-.18*i;
        ctx.beginPath();ctx.moveTo(face*(fx+reach*.55),-.8-h*.6);
        ctx.lineTo(face*(fx+reach),-.8-h);ctx.stroke();
      }
      ctx.restore();
    }
    // Deck-space contact for the scene's wet footfalls. The ankle turns
    // inside the shoe while the sole stays at this horizontal coordinate.
    b.lead.lift=max(0,floorOf(b.lead.rot)-b.lead.y);
    if(observe){
      const {pelvis,lumbar,ribs,sternum,girdle,neck}=spine;
      const head={x:skullX+9.1*sin(b.head)*(1-b.depth),y:skullY-9.1*cos(b.head)};
      observe({face,spin,pelvis,lumbar,ribs,sternum,girdle,neck,head,
        near:leadArm,far:trailArm,lead:leadLeg,back:backLeg});
    }
    return b.lead;
  }
  window.Ronin={ready,draw,hookHand,tetherHand,contact,turnPose,light,visit(s){district=s}};
})();
