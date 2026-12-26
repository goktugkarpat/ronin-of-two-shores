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
  ['#dec570','#fff28e','#8e462b','#d72942','#221932','hood','boat'],
  ['#2e7265','#87aba2','#122d37','#c4813e','#423333','knot','list'],
  ['#873054','#de768c','#4a2038','#de9354','#2b1a35','shawl','pattern'],
  ['#316498','#79b2cb','#112544','#ddb46b','#5b4432','sailor','log'],
  ['#792346','#d54373','#341338','#7ddadd','#231929','studio','tape'],
  ['#1e5074','#39b3be','#0e2342','#ffab47','#36304a','visor','photo'],
  ['#39634c','#84a863','#1a342c','#e4a34d','#45363a','hood','blade'],
  ['#363c56','#737a91','#1d203c','#b5523c','#d6cbb7','guard','ticket']
 ];
 // Each passenger has a portrait and a garment of their own. The same coat
 // travels from a balcony to the ferry, the last quay and the carnet stamp.
 // Coordinates are in the 1774x887 original drawings, before WebP packing.
 const boxes={
   shore:[[55,4,346,429],[482,0,386,431],[926,9,360,423],[1382,0,374,431],[47,455,379,423],[479,448,376,429],[927,448,374,429],[1363,451,386,428]],
   empire:[[36,10,371,421],[472,4,354,428],[924,14,385,419],[1375,0,377,436],[25,450,394,431],[462,444,415,433],[928,456,373,420],[1369,447,362,439]],
   cameos:[[40,9,387,423],[491,21,364,407],[938,9,342,420],[1357,17,404,414],[64,455,363,421],[492,453,370,421],[920,444,378,434],[1350,457,379,417]],
   neighbors:[[40,6,360,432],[493,7,355,433],[935,0,339,440],[1377,5,365,435],[30,445,389,438],[478,456,377,431],[906,451,422,432],[1372,450,377,433]],
   doublets:[[107,7,234,437],[542,7,241,424],[992,7,234,424],[1433,7,239,426],[100,450,250,431],[545,450,232,424],[990,450,238,426],[1427,446,251,428]],
   jackets:[[117,9,242,417],[541,8,246,418],[986,8,241,417],[1424,9,231,418],[114,453,227,420],[544,450,243,425],[988,457,235,406],[1425,451,237,425]],
   clothes:[[102,6,245,428],[535,5,243,431],[989,6,235,428],[1430,6,243,430],[103,450,247,427],[537,449,243,432],[986,448,237,433],[1430,448,240,431]],
   street:[[13,120,422,244],[480,40,366,382],[878,124,463,215],[1400,20,341,404],[20,514,402,332],[497,452,341,408],[910,453,384,408],[1358,476,381,369]],
   tokens:[[103,5,239,426],[503,7,313,434],[1006,7,204,426],[1404,8,297,426],[72,446,301,433],[471,493,392,335],[987,446,241,429],[1368,455,370,415]],
   trades:[[94,38,269,379],[575,0,182,436],[993,11,234,426],[1353,90,397,240],[89,447,267,424],[460,498,411,354],[961,461,299,397],[1373,474,357,375]],
   keepsakes:[[86,58,310,353],[614,13,107,422],[911,146,389,192],[1381,7,326,418],[151,453,147,426],[452,465,426,401],[891,465,434,402],[1362,474,363,350]],
   limbs:[[171,4,128,430],[610,5,130,430],[1048,5,133,429],[1490,5,138,429],[131,457,175,423],[567,457,173,424],[920,542,361,265],[1401,462,268,403]]
 };
 const source=Object.create(null),root=typeof document!=='undefined'&&document.currentScript?.src;
 let costumesReady=false;
 const ready=Promise.all(Object.keys(boxes).map(async key=>{
   if(typeof Image==='undefined')return false;
   const im=new Image(),file='folk-'+key+'.webp';
   im.src=window.RainTextures?.[file]||(root?new URL('art/'+file,root).href:'rain/art/'+file);
   await im.decode();
   source[key]=boxes[key].map(rect=>[im,...rect.map(n=>n*im.width/1774)]);
   // The simit in the seller's hand spans only 13 game pixels. Downsample
   // just that prop once, rather than filtering the entire street atlas
   // under a rotating wrist every frame. Keep the original for fallbacks.
   if(key==='street'&&typeof createImageBitmap==='function'){
     const [image,x,y,w,h]=source.street[7];
     try{
       const bread=await createImageBitmap(image,Math.round(x),Math.round(y),Math.round(w),Math.round(h),
          {resizeWidth:64,resizeHeight:62,resizeQuality:'high'});
       source.street[7]=[bread,0,0,bread.width,bread.height];
     }catch{} // Browsers without bitmap resizing use the original artwork.
   }
   return true
 })).then(ok=>costumesReady=ok.every(Boolean)).catch(()=>false);
 const wardrobe={
   simitci:['neighbors',0,'jackets',7,3,5,1.12],
   balikci:['neighbors',1,'clothes',7,2,5,1.08],
   cayci:['neighbors',2,'doublets',2,3,4,.89],
   dede:['neighbors',3,'doublets',7,2,5],
   amca:['empire',7,'jackets',7,1,5,1.11],
   olta:['cameos',7,'clothes',2,0,5,1.07],
   saz:['neighbors',4,'clothes',6,2,4,.96],
   teyze:['neighbors',5,'clothes',1,1,4,1.05],
   w0:['neighbors',6,'jackets',2,1,4,.93],
   w1:['shore',7,'clothes',7,0,5,1.11],
   w2:['neighbors',7,'clothes',4,2,4,.91],
   w3:['shore',3,'clothes',3,1,4,.95],
   w4:['cameos',7,'doublets',7,3,5,1.02]
 };
 for(let i=0;i<21;i++){
   const j=Math.floor(i/7);
   wardrobe[i]=[['shore','empire','cameos'][j],i%7,['doublets','jackets','clothes'][j],i%7,
     [0,1,2,1,2,3,3,0,0,1,2,2,0,3,0,1,2,1,2,0,2][i],
     [0,2,5,7,8,12,13,14,16,19].includes(i)?5:4,
     i===7?1.14:i===5||i===16?1.09:[1,3,4,9,13,14,17,18].includes(i)?.93:1]
 }
 // The two segments meet at the elbow or knee. Work targets are supplied
 // by the stall, boat or street so, for example, a server keeps his tray level.
 function hinge(A,B,l,r,side){
   const dx=B[0]-A[0],dy=B[1]-A[1],d=max(.01,Math.hypot(dx,dy)),k=min(d,l+r-.1);
   const m=(l*l-r*r+k*k)/(2*k),h=Math.sqrt(max(0,l*l-m*m))*side;
   return [A[0]+(dx*m-dy*h)/d,A[1]+(dy*m+dx*h)/d]
 }
 function segment(c,p,A,B,w,u,v,center,cap,end){
   const dx=B[0]-A[0],dy=B[1]-A[1];
   c.save();c.translate(A[0],A[1]);c.rotate(Math.atan2(-dx,dy));c.scale(-1,1);
   const h=Math.hypot(dx,dy)+cap+end;
   if(c.roundRect){
     c.beginPath();c.roundRect(-w*center,-cap,w,h,min(h*.3,w*.35));c.clip()
   }
   c.drawImage(p[0],p[1],p[2]+u*p[4],p[3],(v-u)*p[4],-w*center,-cap,w,h);
   c.restore()
 }
 function actor(c,id,P,t){
   if(!costumesReady||!wardrobe[id])return false;
   const [hp,hi,cp,ci,sleeve,pants,broad=1]=wardrobe[id],head=source[hp][hi],coat=source[cp][ci],art=source.limbs;
   const [hx,hy]=P.hip||[0,-55],lean=P.lean||0,st=sin(lean),ct=cos(lean);
   const up=(x,y)=>[hx+x*ct-y*st,hy+x*st+y*ct];
   const breath=P.still?0:.68*sin(t*1.9+(P.phase||0)),diver=id===7;
   const feet=P.feet||[[8,0],[-7,0]];
   c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';c.lineJoin=c.lineCap='round';
   function arm(far){
     const side=far?'far':'near',hand=P[side];
     if(hand===null)return;
     const A=up((far?6:-8)*broad,-31-breath),B=hand||up(far?13:6,far?2:4);
     const E=hinge(A,B,20,20,(far?P.farBend:P.nearBend)||1);
     const w=(far?12.5:14)*broad,p=art[sleeve],open=!far&&(P.wave>.46||P.greeting);
     if(!far&&P.wave>0){
       // Swing from the shoulder first, then lift and turn the forearm.
       // Tracking the two angles avoids flipping the elbow through the ear.
       const k=P.wave,a=Math.atan2(E[0]-A[0],E[1]-A[1]),b=Math.atan2(B[0]-E[0],B[1]-E[1]);
       const r=a+(-1.63-a)*Math.sqrt(k),s=b+(-PI-b+.28*sin(t*6.7))*k;
       E[0]=A[0]+20*sin(r);E[1]=A[1]+20*cos(r);
       B[0]=E[0]+20*sin(s);B[1]=E[1]+20*cos(s)
     }
     segment(c,p,A,E,w,0,.53,.535,6.5,4);
     segment(c,p,E,B,w,.39,.804,.50,4,-1);
     if(P.hold){c.save();P.hold(c,side,B);c.restore()}
     c.save();c.translate(B[0],B[1]);
     if(open){
       c.rotate(.45*sin(t*6.7));c.drawImage(...art[7],-5,-13,10,15)
     }else{
       c.rotate(Math.atan2(E[0]-B[0],B[1]-E[1]));c.scale(-1,1);
       c.drawImage(p[0],p[1],p[2]+.755*p[4],p[3],.245*p[4],-w*.385,-5,w,10.5)
     }
     c.restore()
   }
   arm(true);
   if(!P.noLegs)for(let i=0;i<2;i++){
     const f=feet[i],A=[hx+(i?-4:4)*broad,hy+2],B=[f[0]-1,f[1]-6];
     const K=hinge(A,B,24,24,-1),p=art[pants],w=(i?19.5:18)*broad;
     segment(c,p,A,K,w,0,.54,.57,3,4);
     segment(c,p,K,B,w,.41,.846,.589,4,4);
     c.save();c.translate(f[0],f[1]);c.rotate(f[2]||0);c.scale(-1,1);c.drawImage(...art[6],-12,-11,16,11);c.restore()
   }
   c.save();c.translate(hx,hy);c.rotate(lean);c.scale(-1,1);
   const w=34*broad,h=P.sit?51:57;
   c.save();c.translate(0,-43-breath);c.rotate(.037*(P.sway||0));c.drawImage(...coat,-w*.5,0,w,h);c.restore();
   const height=diver?37:id===13?31:27,width=height*head[3]/head[4];
   c.translate(diver?-1:-2,-36-breath);c.rotate(-(P.nod||0));
   c.drawImage(...head,-width*.53,-height,width,height);
   c.restore();arm(false);
   if(P.grip&&P.far){
     const p=art[sleeve];
     c.save();c.translate(...P.far);c.rotate(.9);
     c.drawImage(p[0],p[1],p[2]+.76*p[4],p[3],.24*p[4],-5,-4,13,9);
     c.restore()
   }
   c.restore();
   return true
 }
 function traveller(c,i,t=0,wave=0,moving=false,phase=0,poster=false,handsFree=false){
   if(!costumesReady)return passenger(c,i,t,wave,poster);
   if(!coats[i])return false;
   const walking=moving&&!poster;
   const step=walking?sin(phase):0,lift=walking?cos(phase):0;
   // The planted foot recedes under the body. The returning foot rolls
   // toe-first through the arc while its opposite arm swings forward.
   const stride=Math.asin(.953*step)*14,stance=walking?3:7;
   const toes=sign=>.28*max(0,lift*sign)*(.28-sign*step);
   const u=poster?0:wave,bob=poster?0:.65*sin(t*2.3+i)+1.3*abs(step);
   const z=i===13?.842:i===7?1.135:[0,1,12,15,20].includes(i)?1.145:[2,8,19].includes(i)?1.235:1.186;
   const hip=[0,-55+bob];
   const far=handsFree?[9-15*step,-49+bob-4*abs(step)]:[35+step*3,-62+bob+(poster?0:sin(t*2.6+i)*1.6)];
   const near=handsFree?[-7+15*step,-49+bob-4*abs(step)]:[-13+13*step+4*sin(i*1.7),-49+bob];
   c.save();c.scale(-z,z);
   actor(c,i,{hip,near,far,phase:i,wave:u,still:poster,
     feet:[[stance+stride,-7*max(0,lift),toes(1)],[-stance-stride,-7*max(0,-lift),toes(-1)]],
     lean:(moving?.084:0)+([0,10,20].includes(i)?.065:0),sway:step,
     nod:poster?.035:.052*sin(t*2.4+i)+.13*sin(PI*u),
     nearBend:-1,
     hold(c,side,h){
       if(handsFree||side!=='far')return;
       c.translate(...h);c.scale(-.86,.86);c.rotate(poster?0:sin(t*2.2+i)*.08);trade(c,coats[i][6],t)
     }
   },t);
   c.restore();return true
 }
 // Every prop is registered to its handle, allowing the wrist to lead the
 // object as the figure moves. Glass, watch, bell and keys hang below it.
 const props={
   lantern:['tokens',0,-10,-3,20,36],kite:['tokens',1,-24,-61,41,57],torch:['tokens',2,-9,-3,18,37],
   watch:['tokens',3,-11,-3,22,31],glass:['tokens',4,-14,-37,28,42],rope:['tokens',5,-17,-4,34,29],
   bell:['tokens',6,-9,-6,18,32],branch:['tokens',7,-7,-39,39,43],
   spool:['trades',0,-12,-20,24,34],fish:['trades',1,-8,-2,16,39],hammer:['trades',2,-12,-30,24,43],
   boat:['trades',3,-20,-20,40,24],list:['trades',4,-11,-31,22,35],pattern:['trades',5,-17,-26,34,29],
   log:['trades',6,-12,-27,24,32],tape:['trades',7,-15,-15,30,30],photo:['keepsakes',0,-12,-24,24,27],
   blade:['keepsakes',1,-9,-55,18,68],ticket:['keepsakes',2,-17,-14,34,17]
 };
 function toolArt(c,tool,t){
   const [sheet,i,x,y,w,h]=props[tool];
   if(tool==='lantern'||tool==='torch')glow(c,0,19,25,tool==='torch'?'#ff7332':'#30ffee');
   if(tool==='boat')glow(c,0,-8,23,'#a7f2fe');
   if(tool==='kite'){
     c.rotate(-.13+.12*sin(t*2));
     c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-16,-3,-4,-21);
     c.strokeStyle=paper;c.lineWidth=.7;c.stroke()
   }
   if(tool==='photo')c.rotate(-.21);
   if(tool==='blade')c.rotate(-.46);
   if(tool==='ticket')c.rotate(.16);
   if(tool==='tape'){c.translate(-2,-12);c.rotate(.42*t)}
   c.drawImage(...source[sheet][i],x,y,w,h)
 }
 function furniture(c,id,x,y,w,h){
   if(!costumesReady)return false;
   c.drawImage(...source.street[id],x,y,w,h);return true
 }
 function keepsake(c,id,x,y,w,h){
   if(!costumesReady)return false;
   c.drawImage(...source.keepsakes[id],x,y,w,h);return true
 }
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
    if(costumesReady&&props[tool])return toolArt(c,tool,t);
    const p=(...a)=>shape(c,...a),o=(...a)=>orb(c,...a);
    switch(tool){
    case 'list':
      p('M-12 -31H11L15 2L-11 5Z','#6d3b27',gold);
      p('M-10 -27H9L12 -2L-9 1Z',paper);
      p('M-6 -20H6M-6 -15H6M-6 -10H6M-6 -5H6',null,'#9d795d',1);
      p('M-6 -5L6 -24M-4 -31H4V-25H-4Z','#a43f36','#a43f36',2);
      break;
    case 'pattern':
      p('M-21 -32Q-12 -35 1 -31L15 -36L17 -3L3 -1L-16 1Z','#f6d8a4');
      p('M0 -30L3 -3M-18 -28L-15 -3L13 -5',null,'#9d6653',.85);
      p('M-2 -12Q-13 -13 -12 -25L-6 -22L-3 -28L1 -22L7 -26Q8 -14 -2 -12Z','#ba233e');
      p('M-2 -12L-1 -6M-2 -9L-8 -12M-1 -8L4 -13',null,'#236656',1.5);
      break;
    case 'log':
      p('M-16 -25L10 -23L9 5L-17 2Z','#623531');
      p('M-10 -22L9 -21V2L-12 1Z','#8c5140',gold,1);
      p('M-13 -22L-14 1M-2 -16V-5M-9 -9Q-4 0 5 -9M-7 -13L3 -13',null,'#edd29c',1.5);
      o(-2,-17,1.8,null,gold,1);break;
    case 'tape':
      p('M0 -15Q-24 -20 -20 1Q-10 22 -22 30',null,'#522630',2.2);
      c.save();c.translate(0,-16);c.rotate(.6*t);
      o(0,0,16,'#baa285');o(0,0,12,'#372337');o(0,0,4,gold);
      for(let k=0;k<3;k++){c.rotate(2*PI/3);p('M-2 -3L-4 -14L3 -14L2 -3Z','#cfa852',null)}
      c.restore();break;
    case 'photo':
      c.rotate(-.21);
      p('M-14 -28H10V2H-14Z',paper);
      p('M-11 -25H7V-6H-11Z','#6c90b8',null);
      o(0,-16,4,'#ffc372',null);
      p('M-11 -6V-13L-5 -11L-4 -15L-1 -12L7 -13V-6Z','#374b69',null);
      break;
    case 'blade':
      c.rotate(-.52);
      p('M-3 1L-3 -49L2 -58L3 0Z','#747f85');
      p('M0 -8L0 -49L2 -57',null,'#f7efc9',1.6);
      p('M-3 -15L0 -21L-3 -29ZM1 -35L3 -39V-28Z','#8e4f36',null);
      p('M-11 -5H9M-2 2V13',null,gold,3);break;
    case 'ticket':
      c.rotate(.18);
      p('M-17 -21L11 -20V-14Q6 -12 11 -9V-4L-17 -5V-10Q-12 -12 -17 -15Z','#ffda8a');
      p('M-9 -20V-6M-4 -8H6',null,'#904939',1);
      p('M-5 -17L2 -16L6 -13H-4Z','#ac303a',null);
      o(1,-15,2,'#73324c',null);break;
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
    if(i===0||i===2||i===10||i===11||i===16||i===19||i===20){
        p('M-17 -2L-10 -4L-8 0L3 -7L-1 4L-6 11L-15 12L-18 3L-12 1Z',hair);
        p('M-13 5L-12 10M-7 3L-8 8',null,'#e2ae7c',.65)
    }
    if(hat==='sailor'){
      p('M-20 -20Q-32 -36 -4 -40Q21 -41 23 -27L14 -18Z','#ecdcac');
      p('M-20 -26L18 -24L13 -18H-25Z',dark);
      p('M-19 -26L18 -24',null,gold,1.4);o(-7,-22,2.4,gold);
    }else if(hat==='studio'){
      p('M-11 -30Q-14 -45 5 -37Q17 -36 11 -8',null,ink,5);
      p('M-12 -34Q0 -47 12 -25',null,lit,2.3);
      o(9,-12,10,'#291c35',gold);o(9,-12,6,'#112336',belt);
      p('M8 -11Q7 6 -15 0',null,ink,1.8);o(-15,0,2.3,belt);
    }else if(hat==='rail'||hat==='guard'){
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
    if(i===5||i===7||i===12||i===3||i===14||i===19){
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
    }else if(i===9||i===1||i===4||i===6||i===15){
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
    }else if(i===16){
      p('M-22 -91L-13 -93L-6 -76L14 -93L23 -86L8 -63L-6 -72Z','#e9d8b4');
      p('M-17 -90L-6 -73L14 -90M-13 -67L9 -65',null,dye,2);
      p('M-19 -91L-11 -79L-6 -60L1 -80L19 -93',null,'#efaf42',2);
    }else if(i===17){
      p('M-23 -78L9 -66L16 -33L2 -27L-5 -56L-26 -72Z',dark);
      p('M-16 -76Q11 -63 2 -39T-2 -32',null,belt,1);
      p('M-14 -56H9V-33H-14Z','#251d34',gold);
      o(-3,-46,7,'#856947');o(-3,-46,4,'#ebbf66');
      p('M-8 -36H5',null,belt,2);
    }else if(i===8||i===2||i===11||i===18||i===20){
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
    if(costumesReady)return traveller(c,i,t,wave,false,0,poster);
    const mood=i===0||i===10||i===20;
    const [dye,lit,dark,belt,hair,hat]=coats[i];
    c.save();
    c.scale(i===13?.73:i===5||i===7||i===16?1.11:i===9||i===4||i===3||i===14||i===18?.9:1,
        i===13?.72:i===2||i===8||i===19?1.045:i===1||i===0||i===12||i===15||i===20?.94:1);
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
    if(i===18){
      p('M12 -86L25 -94L36 -85L35 -46L13 -42Z',dark);
      p('M27 -82L34 -80L33 -55L25 -54Z',belt);
      p('M27 -66H33',null,sea,2);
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
    c.save();c.translate(x,s.index>=14?y:y-3);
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
 window.RainFolk={ready,get painted(){return costumesReady},actor,keepsake,furniture,traveller,painter:passenger,home,stamp,depart};
})();
