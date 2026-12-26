/* The decks themselves: bodies that run down out of frame, and small perches
   that always hang from, stand on or grow out of something. Uses ground.js. */
(() => {
  'use strict';
  const G=window.RainGround;
  const {sin,cos,abs,min,max,PI,floor,ceil,round,rnd,sat,still,bake,art,fill,ink,box,bar,ramp,halo,grit,streaks,stones,bricks,pane,rail,rivets,slope,leafage,water,prop,sheets}=G.kit;
  const navy='#070c1b';
  const facades=()=>art('facades');
  // A walked surface seen just from above: wet, with the far edge in shadow.
  function tread(c,w,d,tone,lit,joints=0,seed=1){
    c.fillStyle=ramp(c,0,-d,0,0,'#0a1122',tone);c.fillRect(0,-d,w,d);
    for(let i=0;i<w/7;i++){const x=rnd(seed+i)*w;box(c,x,-d+1+rnd(seed+i*3)*(d-2),4+rnd(i+seed)*18,.8,i%4?'#b9d9ea40':'#ffc27a6e')}
    if(joints)for(let x=joints*.5;x<w;x+=joints)bar(c,x+2,-d,x,0,1.1,'#050a18');
    box(c,0,-.6,w,2.3,lit);box(c,0,1.7,w,1.2,'#03071490');
  }
  function crop(c,im,sx,sy,sw,sh,x,y,w,h){if(im&&im.naturalWidth)c.drawImage(im,sx,sy,sw,sh,x,y,w,h);else box(c,x,y,w,h,'#1a2338')}
  // Street-level frontages reused beneath several roofs: [x,y,w,h] in facades.webp
  const front={flat:[836,62,836,408],shop:[0,528,836,413],mill:[836,520,836,421],wash:[0,36,836,434]};

  const S={
    tiles:{w:470,up:9,h:338,depth:5,chips:'tile',props:['chimney','dish','aerial','nest','chimney','tank'],ivy:.8,
      paint(c,w,v){
        slope(c,0,3,w,4,26,21,v*400+3,.035);
        // Ridge caps: one bright broken line to run along.
        for(let x=-8,i=0;x<w;x+=37,i++){
          const q=v*77+i,lift=(rnd(q)-.5)*2;
          c.save();c.beginPath();c.rect(0,-9,w,26);c.clip();
          c.fillStyle=ramp(c,0,-6,0,12,'#f2a071','#b34d39','#4a1c2a');fill(c,c.fillStyle,`M${x} ${12+lift}V${-2+lift}Q${x+2} ${-5+lift} ${x+7} ${-5+lift}H${x+34}Q${x+41} ${-5+lift} ${x+41} ${1+lift}V${12+lift}Z`);
          bar(c,x+5,-4+lift,x+36,-4+lift,1.5,'#ffdcb0');bar(c,x+1,0+lift,x+1,12+lift,1.6,'#1b0c1a');bar(c,x+3,11.5+lift,x+40,11.5+lift,1.2,'#1b0c1ab0');
          c.restore();
        }
        for(let k=0;k<3;k++){const x=40+rnd(v*9+k)*(w-90),y=30+rnd(v*7+k)*40;for(let i=0;i<14;i++)fill(c,['#2d5138','#47704a','#6d9152'][i%3],`M${x+rnd(i+k)*34} ${y+rnd(i*3+k)*12}q4 -4 7 1q-4 4 -7 -1`)}
        // Carved eave, gutter and its brackets.
        box(c,0,87,w,16,'#100b17');box(c,0,88,w,2,'#caa06c');box(c,0,98,w,5,'#33404f');box(c,0,98,w,1.2,'#a9bdc6');
        for(let x=14;x<w;x+=34){fill(c,'#2b1a1f',`M${x} 101h9v9q-1 9 -9 10Z`);bar(c,x+1,102,x+1,118,.8,'#a5744c')}
        crop(c,facades(),...front.flat,0,103,w,235);
        c.fillStyle=ramp(c,0,101,0,142,'#040817d0','#04081700');c.fillRect(0,101,w,41);
        for(let x=14;x<w;x+=34)fill(c,'#1c1119',`M${x} 101h9v9q-1 9 -9 10Z`);
        streaks(c,0,103,w,60,v+2);
      },
      floor:{h:270,paint(c,w){crop(c,facades(),836,0,836,470,0,0,w,270)}}},
    timber:{w:420,up:10,h:318,depth:9,chips:'wood',props:['aerial','pots','chimney','lamp','dish'],ivy:.5,
      paint(c,w,v){
        const coat=[['#1d4a48','#2a6560','#123332'],['#7a3230','#9a463a','#4a1e25'],['#565064','#6e6979','#343248']][v%3];
        c.translate(0,0);tread(c,w,10,'#33303a','#ffd29a',0,v+4);for(let x=0;x<w;x+=23)bar(c,x+2,-10,x,0,1,'#080b18');
        box(c,0,2,w,9,'#4d2f2a');box(c,0,2.6,w,1.4,'#d99c68');
        box(c,0,11,w,307,coat[2]);
        for(let y=30,j=0;y<318;y+=11,j++){box(c,0,y,w,9.6,coat[j%2]);box(c,0,y,w,1,'#d8e8e02e');box(c,0,y+8,w,2.6,'#040a18a0');for(let k=0;k<3;k++)bar(c,rnd(j*5+k+v)*w,y,rnd(j*5+k+v)*w+1,y+9,1,'#0508188c')}
        const im=art('houses');
        for(let i=0;i<2;i++){
          const x=22+i*(w/2),bw=w/2-46,top=48;
          c.fillStyle='#03071680';c.fillRect(x-4,top+6,bw+16,208);
          box(c,x-6,top-8,bw+12,216,navy);
          crop(c,im,348,282+(i+v)%2*284,214,268,x-2,top,bw+4,204);
          fill(c,'#24141b',`M${x-12} ${top-6}h${bw+24}l-8 -14h${-bw-8}Z`);slope(c,x-10,top-18,bw+20,1,15,14,i+v*9,0);
          for(const u of [x+4,x+bw-20])fill(c,'#1d1219',`M${u} ${top+206}h16v10q-3 18 -16 24Z`),bar(c,u+1,top+207,u+1,top+238,1,'#b77f51');
        }
        // Lace boards below the eave.
        for(let x=0;x<w;x+=15){fill(c,'#1b0f16',`M${x} 11h15v9l-7.5 13l-7.5 -13Z`);fill(c,'#8a5638',`M${x+1} 11h13v7.5l-6.5 11l-6.5 -11Z`);c.fillStyle='#160c14';c.beginPath();c.arc(x+7.5,17,2.3,0,7);c.fill()}
        c.fillStyle=ramp(c,0,28,0,58,'#030716b0','#03071600');c.fillRect(0,28,w,30);
        for(const x of [2,w/2-3,w-8]){box(c,x,11,7,307,'#231722');box(c,x,11,1.4,307,'#c0875866')}
        grit(c,0,0,w,318,v+31,.8);
      },
      floor:{h:250,paint(c,w){
        for(let y=0,j=0;y<250;y+=11,j++){box(c,0,y,w,9.6,j%2?'#2b2c3d':'#323246');box(c,0,y,w,1,'#d8e8e022');box(c,0,y+8,w,2.6,'#040a18a0')}
        for(const x of [54,184,314]){pane(c,x,44,52,96,x);box(c,x-9,142,70,6,'#5c4034');box(c,x-9,142,70,1.4,'#dba36d')}
        grit(c,0,0,w,250,87)}}},
    lead:{w:420,up:10,h:330,depth:9,chips:'metal',props:['dome','dome','dome','lamp','dome'],ivy:.25,back:1,
      paint(c,w,v){
        tread(c,w,10,'#4c6176','#e3f3fb',0,v+9);
        // Lead sheet rolled over the vault.
        c.fillStyle=ramp(c,0,1,0,62,'#8ba1b2','#51667c','#27374f','#141f35');c.fill(new Path2D(`M0 1H${w}V54Q${w*.75} 66 ${w/2} 54Q${w*.25} 66 0 54Z`));
        for(let x=0;x<=w;x+=30){ink(c,'#0b1428',2.4,`M${x} 1Q${x+2} 30 ${x} 60`);ink(c,'#dcecf57a',1,`M${x+1.8} 2Q${x+4} 30 ${x+2} 58`)}
        for(const y of [21,41])for(let x=(y>30?15:0);x<w;x+=60)bar(c,x,y,x+30,y+1,1.4,'#0d182c');
        for(let i=0;i<14;i++)box(c,rnd(i+v*3)*w,4+rnd(i*7+v)*46,1+rnd(i)*1.6,8+rnd(i*5)*16,i%2?'#d7ecf633':'#0a142a66');
        box(c,0,1,w,1.6,'#f0fbff');
        box(c,0,56,w,14,'#565463');box(c,0,56,w,1.6,'#c6c2bb');box(c,0,68,w,4,'#0a0f20');
        for(let x=0;x<w;x+=14)fill(c,'#23263b',`M${x} 70h14l-3 9h-8Z`),box(c,x+1,70,11,1.2,'#a4a3a7');
        stones(c,0,79,w,251,22,v*31+6,['#474a5a','#505160','#3e4356','#575361']);
        for(let i=0;i<3;i++){
          const x=22+i*(w/3),aw=w/3-44;
          fill(c,navy,`M${x-8} 296V${92+aw*.5}Q${x-6} ${102} ${x+aw/2} 88Q${x+aw+6} 102 ${x+aw+8} ${92+aw*.5}V296Z`);
          for(let k=0;k<7;k++){const a=PI+k*PI/6;ink(c,k%2?'#8d5146':'#8b8a90',7,`M${x+aw/2+cos(a)*(aw/2+1)} ${148+sin(a)*47}l${cos(a)*9} ${sin(a)*9}`)}
          if(i===1){pane(c,x+8,122,aw-16,150,v+i,'ogee');for(let g=0;g<5;g++)bar(c,x+14+g*(aw-28)/4,132,x+14+g*(aw-28)/4,270,1.5,'#0b1122');for(const y of [170,200,230])bar(c,x+8,y,x+aw-8,y,1.5,'#0b1122')}
          else{stones(c,x+4,148,aw-8,148,18,i+v*5,['#23293d','#292e42']);pane(c,x+aw/2-16,182,32,60,v*3+i,'arch',i!==v)}
          c.fillStyle='#0308188a';c.fillRect(x-2,140,8,156);
        }
        box(c,0,296,w,7,'#686673');box(c,0,296,w,1.3,'#d0c9bf');streaks(c,0,79,w,120,v+12);grit(c,0,0,w,330,v+55,.7);
      },
      floor:{h:240,paint(c,w){stones(c,0,0,w,240,24,91,['#31364a','#3a3d50','#2b3146']);for(const x of [60,200,340]){pane(c,x,70,34,74,x,'arch');bar(c,x+17,70,x+17,144,1.6,navy)}grit(c,0,0,w,240,9)}}},
    arch:{w:400,up:10,h:400,depth:9,chips:'stone',open:1,props:['lamp','pots','aerial'],ivy:1,
      paint(c,w,v){
        tread(c,w,10,'#4b4b55','#ffe0b4',44,v+2);
        const whole=new Path2D(`M0 1H${w}V400H0Z M26 176V112A72 72 0 0 1 174 112V176Z M226 176V112A72 72 0 0 1 374 112V176Z M44 400V290A66 66 0 0 1 156 290V400Z M244 400V290A66 66 0 0 1 356 290V400Z`);
        c.save();c.clip(whole,'evenodd');
        stones(c,0,1,w,399,19,v*91+4,['#5b5560','#655b5f','#4d4c5a','#6d605d','#514a58']);
        for(const y of [186])bricks(c,0,y,w,16,v+y);
        c.fillStyle=ramp(c,0,0,0,400,'#10183000','#0a122a66','#070d22d8');c.fillRect(0,0,w,400);
        c.restore();
        const ring=(x,y,r,n)=>{for(let k=0;k<=n;k++){const a=PI+k*PI/n;c.save();c.translate(x+cos(a)*(r+7),y+sin(a)*(r+7));c.rotate(a);box(c,-8,-6,16,12,navy);box(c,-7,-5,14,10.4,k%2?'#7b3e38':'#8f8783');box(c,-7,-5,14,1.4,'#ffdcb644');c.restore()}};
        for(const x of [100,300]){ring(x,112,72,13);ring(x,290,56,11)}
        // Inner thickness of each opening, lit from the street below.
        for(const x of [26,226]){c.fillStyle='#050a1a';c.fillRect(x,112,9,64);box(c,x+8,112,1.5,64,'#c0855288')}
        for(const x of [44,244]){c.fillStyle='#050a1a';c.fillRect(x,290,10,110);box(c,x+9,290,1.5,110,'#c08552aa')}
        for(const y of [12,176]){box(c,0,y,w,11,'#6c6568');box(c,0,y,w,1.8,'#ecd0a8');box(c,0,y+10,w,3,'#050a18')}
        for(let x=5;x<w;x+=20)box(c,x,24,9,6,'#3a3946');
        for(let i=0;i<5;i++){const x=rnd(v*5+i)*w;ink(c,'#060a18aa',1.1,`M${x} 14l${(rnd(i)-.5)*18} 20l${(rnd(i+4)-.5)*16} 18l3 14`)}
        c.save();c.clip(whole,'evenodd');streaks(c,0,12,w,150,v+3);grit(c,0,0,w,400,v+7,.8);c.restore();
      },
      floor:{h:320,paint(c,w){
        const whole=new Path2D(`M0 0H44V320H0Z M156 0H244V320H156Z M356 0H400V320H356Z`);c.save();c.clip(whole);
        stones(c,0,0,w,320,20,66,['#3b3c4e','#454354','#33374b']);c.fillStyle='#070d2280';c.fillRect(0,0,w,320);c.restore();
        for(const x of [44,244])box(c,x-2,0,2,320,'#b27d5077'),box(c,x-14,0,12,320,'#040817aa');
      }}},
    rampart:{w:440,up:10,h:330,depth:9,chips:'stone',props:['lamp','hatch','lamp','aerial'],ivy:.7,
      paint(c,w,v){
        tread(c,w,10,'#52505a','#ffe3b8',52,v+6);
        const set=['#5f5a63','#6a6164','#545263','#73675f'];
        stones(c,0,1,w,60,21,v*13+1,set);
        // Machicolation: teeth hang in front, night between them.
        box(c,0,56,w,28,navy);
        for(let x=-6;x<w;x+=44){stones(c,x+4,50,30,28,14,x+v,set);fill(c,'#4d4956',`M${x+4} 78h30l-6 14h-18Z`);box(c,x+4,50,30,1.8,'#e8cda4');box(c,x+30,52,5,38,'#04081788')}
        for(let y=90,j=0;y<330;y+=62,j++){stones(c,0,y,w,42,21,v*17+j*5,['#4c4a59','#565061','#434459','#5d5559']);bricks(c,0,y+42,w,20,v+j)}
        for(const x of [70,218,366]){fill(c,'#050914',`M${x-13} 214V140Q${x} 118 ${x+13} 140V214Z`);fill(c,x===218?'#ffb653':'#152039',`M${x-5} 206V146Q${x} 136 ${x+5} 146V206Z`);if(x===218)halo(c,x,176,46,'#ff9a3c',.55);ink(c,'#b9a89a',1.4,`M${x-14} 214V139Q${x} 116 ${x+14} 139V214`)}
        ink(c,'#05091699',2.4,`M${40+v*130} 62l12 30l-16 34l22 40l-8 34l14 52`);ink(c,'#c9b8a53a',.8,`M${42+v*130} 62l12 30l-16 34l22 40l-8 34l14 52`);
        c.fillStyle=ramp(c,0,86,0,330,'#070d2200','#070d2299');c.fillRect(0,86,w,244);
        streaks(c,0,60,w,150,v+8);grit(c,0,0,w,330,v+17);
      },
      floor:{h:248,paint(c,w){for(let j=0;j<4;j++){stones(c,0,j*62,w,42,21,500+j*5,['#30334a','#3a3a4d','#2b3047']);bricks(c,0,j*62+42,w,20,40+j,5.4,['#45253a','#4e2b39','#392138'])}grit(c,0,0,w,248,3)}}},
    jetty:{w:360,up:11,h:250,depth:10,chips:'wood',open:1,flex:1,wet:1,props:['bollard','crates','lamp','bollard','nest'],
      paint(c,w,v){
        for(let x=0,i=0;x<w;i++){
          const q=v*60+i,l=min(w-x,19+rnd(q)*8),dip=rnd(q+3)*1.6;
          c.fillStyle=ramp(c,0,-11,0,0,'#131522','#5a463f');c.fillRect(x,-11+dip*.6,l-1.6,11);
          c.fillStyle=ramp(c,0,0,0,13,'#c28b5e','#74503d','#3a2628');c.fillRect(x,dip*.6-.4,l-1.6,11+3*rnd(q+4));
          box(c,x,dip*.6-.6,l-1.6,1.7,'#ffdcab');bar(c,x+4,4,x+l-5,5,.8,'#2c1a20');box(c,x+l*.5-1,3,2,2,'#0a0d17');
          if(rnd(q+6)>.6)box(c,x+2,-8,l*.6,1,'#bfe5f570');x+=l;
        }
        box(c,0,14,w,13,'#0c0e1a');box(c,0,15,w,9,'#4f3732');box(c,0,15,w,1.4,'#b98259');
        for(const x of [30,150,270]){
          for(const [a,b] of [[x+7,x+113],[x+113,x+7]]){bar(c,a,34,b,142,9,navy);bar(c,a,34,b,142,5,'#3f2d2f');bar(c,a-1,33,b-1,141,1,'#94694c99')}
        }
        for(const x of [30,150,270]){
          box(c,x-3,14,22,236,navy);c.fillStyle=ramp(c,x,0,x+16,0,'#241a24','#7a5644','#93684b','#33232a');c.fillRect(x,14,16,236);
          for(let i=0;i<9;i++)bar(c,x+2+rnd(i+x)*12,30+rnd(i)*180,x+2+rnd(i+x)*12,46+rnd(i)*190,.9,'#1b1119');
          c.fillStyle=ramp(c,0,150,0,250,'#17392f00','#1d4a3a','#0b2226');c.fillRect(x,150,16,100);
          for(let i=0;i<14;i++){c.fillStyle=i%3?'#0d1420':'#7b8f91';c.beginPath();c.ellipse(x+rnd(i*3+x)*16,172+rnd(i*7)*50,2.6,1.7,1,0,7);c.fill()}
        }
        // Tyres and rope along the string piece.
        for(const x of [92,212]){c.strokeStyle='#04070f';c.lineWidth=13;c.beginPath();c.arc(x,50,16,0,7);c.stroke();c.strokeStyle='#2c3444';c.lineWidth=8;c.beginPath();c.arc(x,50,16,0,7);c.stroke();c.strokeStyle='#8da0ac66';c.lineWidth=1.4;c.beginPath();c.arc(x,50,19,3.4,5.6);c.stroke();bar(c,x-3,18,x-5,36,2.4,'#b68d5e');bar(c,x+3,18,x+5,36,2.4,'#b68d5e')}
        ink(c,'#130e16',5,`M0 22Q${w*.25} 50 ${w*.5} 24T${w} 22`);ink(c,'#a98355',2.6,`M0 22Q${w*.25} 50 ${w*.5} 24T${w} 22`);
        c.save();c.globalCompositeOperation='source-atop';c.fillStyle=ramp(c,0,20,0,250,'#050a1c00','#050a1cb8');c.fillRect(0,20,w,230);c.restore();grit(c,0,-11,w,261,v+5,.8);
      },
      floor:{h:250,paint(c){for(const x of [30,150,270]){box(c,x-3,0,22,250,navy);box(c,x,0,16,250,'#1c2330');box(c,x+9,0,2,250,'#51605f66')}}}},
    ferrydeck:{w:480,up:10,h:250,depth:9,chips:'wood',wet:1,props:['hatch','lamp','bollard','nest','hatch'],
      paint(c,w,v){
        tread(c,w,10,'#6a4f3c','#fff0cd',0,v+2);for(let y=-8;y<0;y+=2.7)box(c,0,y,w,.7,'#160f17a0');
        box(c,0,2,w,8,'#6e4128');box(c,0,2.4,w,1.6,'#f2b878');box(c,0,9,w,3,'#0a0e1a');
        c.fillStyle=ramp(c,0,12,0,190,'#d9dcd6','#a9b4bb','#77879a','#46566f');c.fillRect(0,12,w,178);
        for(let y=12;y<190;y+=44)for(let x=(y%88?60:0);x<w;x+=120){bar(c,x,y,x,y+44,1,'#33415a77');box(c,x+1,y,1,44,'#ffffff44')}
        for(const y of [56,100,144])bar(c,0,y,w,y,1,'#33415a66');
        // Lounge windows over the painted band.
        for(let i=0;i<6;i++){const x=14+i*80;box(c,x-4,22,62,50,'#1b2438');fill(c,'#5e3b27',`M${x-1} 25h56v44h-56Z`);c.fillStyle=ramp(c,0,26,0,68,'#ffe3a0','#ffb851','#bb6028');c.fillRect(x+2,28,50,38);
          const q=v*20+i;if(rnd(q)>.35){c.fillStyle='#4c2428';c.beginPath();c.arc(x+16+rnd(q+1)*20,45,5,0,7);c.fill();c.fillRect(x+8+rnd(q+1)*20,51,16,16)}
          box(c,x+2,28,50,5,'#7e2d2466');bar(c,x+27,28,x+27,66,2,'#3a2a2a');ink(c,'#fff8df99',1,`M${x+4} 60L${x+16} 30M${x+9} 64L${x+24} 30`);box(c,x-5,73,64,3,'#e8dcc3')}
        box(c,0,84,w,7,'#e2a13a');box(c,0,91,w,9,'#1a1c2b');box(c,0,84,w,1.4,'#ffdf9a');
        for(let i=0;i<8;i++){const x=30+i*60;for(const [r,t] of [[12,'#1a2134'],[10,'#b07a3f'],[7.6,'#241d28'],[6.6,i%3===v?'#24415c':'#ffc566']]){c.fillStyle=t;c.beginPath();c.arc(x,124,r,0,7);c.fill()}ink(c,'#fff3cc',1.1,`M${x-7} 118a9 9 0 0 1 9 -4`)}
        rivets(c,0,108,w,11);rivets(c,0,146,w,11);
        // One life ring in the arms of the ship.
        for(const x of [w*.5-20]){for(const [lw,t] of [[14,'#0a1020'],[11,'#f0ece0']]){c.strokeStyle=t;c.lineWidth=lw;c.beginPath();c.arc(x,122,16,0,7);c.stroke()}for(let k=0;k<4;k++){c.strokeStyle='#cf3a31';c.lineWidth=11;c.beginPath();c.arc(x,122,16,k*PI/2-.3,k*PI/2+.3);c.stroke()}}
        for(let i=0;i<16;i++)streaks(c,rnd(i+v)*w,134,6,50,i,'#8b4526');
        c.fillStyle=ramp(c,0,186,0,250,'#8e2f2c','#4e1d2a','#170f20');c.fillRect(0,186,w,64);box(c,0,186,w,2,'#f2b27a');box(c,0,192,w,1,'#30121b');
        c.fillStyle=ramp(c,0,70,0,190,'#0b132c00','#0b132c70');c.fillRect(0,70,w,120);grit(c,0,-10,w,260,v+88,.7);
      },
      floor:{h:200,sea:1}},
    bazaar:{w:430,up:10,h:318,depth:8,chips:'wood',props:['lamp','pots','crates','pots','aerial'],ivy:.4,
      paint(c,w,v){
        tread(c,w,10,'#54382c','#ffd9a0',36,v+7);
        box(c,0,2,w,13,'#4a2c25');box(c,0,2.4,w,1.6,'#e6a76c');for(let x=9;x<w;x+=26)fill(c,'#c98d46',`M${x} 5l6 4l-6 4l-6 -4Z`);
        crop(c,facades(),...front.shop,0,78,w,240);
        // Goods in the open: spice cones, fruit and hammered copper.
        box(c,0,232,w,86,'#1c1220');box(c,0,232,w,3,'#c9884f');for(let x=0;x<w;x+=22){box(c,x,238,20,78,x%44?'#4b2e29':'#583731');box(c,x,238,20,1,'#ffcf9a44')}
        const stock=['#e2552f','#f2a42f','#d8c33a','#7b2a2a','#6b8f3a','#c9622b','#3b8d86'];
        for(let i=0;i<9;i++){const x=22+i*48,tone=stock[(i+v*3)%7];
          fill(c,navy,`M${x-22} 238h44l-4 -10h-36Z`);
          if((i+v)%3){fill(c,tone,`M${x-18} 228Q${x-4} 204 ${x} 202Q${x+4} 204 ${x+18} 228Z`);fill(c,'#fff0c055',`M${x-2} 204Q${x-12} 216 ${x-13} 227h5Q${x-6} 214 ${x-1} 204Z`)}
          else for(let k=0;k<15;k++){const u=x-15+(k%6)*6+(k>5?3:0)+(k>10?3:0),y=225-(k>10?10:k>5?5:0);c.fillStyle=navy;c.beginPath();c.arc(u,y,4,0,7);c.fill();c.fillStyle=tone;c.beginPath();c.arc(u,y,3.3,0,7);c.fill();box(c,u-1.6,y-2,1.4,1.2,'#fff4cf')}
        }
        // Awnings: each stall its own cloth.
        const cloth=[['#b3262f','#f3dcb1'],['#1d7772','#f1d9a6'],['#d98a28','#5a1f2f'],['#334f86','#efd8b4']];
        const n=3,sw=w/n;
        for(let i=0;i<n;i++){
          const [a,b]=cloth[(i+v)%4],x=i*sw,k=8,q=sw/k,drop=78+6*rnd(i+v);
          for(let j=0;j<k;j++){
            c.fillStyle=j%2?a:b;c.beginPath();c.moveTo(x+j*q,15);c.lineTo(x+j*q+q,15);c.lineTo(x+j*q+q+(j-k/2+1)*.8,drop);c.arc(x+j*q+q/2+(j-k/2+.5)*.8,drop,q/2,0,PI);c.closePath();c.fill();
          }
          c.fillStyle=ramp(c,0,15,0,96,'#050a1c99','#ffdca022','#02061688');c.fillRect(x,15,sw,82);
          bar(c,x,17,x+sw,17,2,'#1a0f18');ink(c,'#00000055',1,`M${x} 34q${sw/2} 8 ${sw} 0M${x} 58q${sw/2} 9 ${sw} 0`);
          box(c,x-2.5,12,5,220,'#150f1b');box(c,x-1.6,12,1.3,220,'#b4794f');
        }
        c.fillStyle='#04081766';c.fillRect(0,96,w,14);grit(c,0,0,w,318,v+61,.6);
      },
      floor:{h:270,paint(c,w){crop(c,facades(),836,0,836,470,0,0,w,270)}}},
    skylight:{w:420,up:9,h:330,depth:6,chips:'glass',props:['aerial','lamp','pots'],ivy:.7,glowing:'#6fe0b8',
      paint(c,w,v){
        c.fillStyle=ramp(c,0,0,0,330,'#1c4a4c','#2f6f5d','#5b7a45','#143038');c.fillRect(0,0,w,330);
        for(let i=0;i<26;i++){const x=rnd(i+v*9)*w,y=120+rnd(i+4)*150;c.fillStyle=['#ffcf6b22','#6fffcf1c','#ff9b5222'][i%3];c.beginPath();c.arc(x,y,20+rnd(i)*46,0,7);c.fill()}
        for(let i=0;i<9;i++){const x=20+i*48+rnd(i+v)*20,h=70+rnd(i*3+v)*90;ink(c,'#0b2525',4,`M${x} 330Q${x+8} ${330-h*.5} ${x} ${330-h}`);
          for(let k=0;k<9;k++){const a=-PI/2+(k-4)*.42;ink(c,k%2?'#0c2f2b':'#1c5a41',4.4,`M${x} ${330-h}q${cos(a)*22} ${sin(a)*26} ${cos(a)*40} ${sin(a)*18+14}`)}
          if(i%3===0){c.fillStyle='#ff6f61';c.beginPath();c.arc(x+7,330-h+6,4,0,7);c.fill()}}
        // Pitched lights over an arched glasshouse wall.
        c.fillStyle=ramp(c,0,0,0,96,'#c5f4ec3d','#7fd0d51f','#0a1f3088');c.fillRect(0,4,w,92);
        for(let x=0,i=0;x<w;x+=42,i++){
          fill(c,i%3===v?'#ffe7a642':'#d9fff52b',`M${x+5} 88L${x+24} 12h13L${x+20} 88Z`);
          bar(c,x,2,x,96,6,navy);bar(c,x-1.4,2,x-1.4,96,1.3,'#8fd0c4');
        }
        for(const y of [50,96]){bar(c,0,y,w,y,6,navy);bar(c,0,y-1.6,w,y-1.6,1.4,'#a4e0d2')}
        for(let i=0;i<3;i++){const x=i*140;ink(c,navy,10,`M${x+8} 330V190A62 62 0 0 1 ${x+132} 190V330`);ink(c,'#6bb3a9',2,`M${x+6} 330V190A64 64 0 0 1 ${x+134} 190V330`);
          for(const u of [40,70,100])bar(c,x+u,u===70?128:140,x+u,330,3.4,navy);for(const y of [190,240,290])bar(c,x+8,y,x+132,y,3.4,navy);
          fill(c,'#e6fff82e',`M${x+14} 300L${x+60} 150h16L${x+30} 330h-16Z`);
          fill(c,navy,`M${x} 96h140v34Q${x+132} 120 ${x+70} 118Q${x+8} 120 ${x} 130Z`);ink(c,'#c38f51',1.6,`M${x+20} 108q12 -10 24 0t24 0t24 0t24 0`)}
        // Cast ridge with finials cut low, so the run line stays clean.
        box(c,0,-9,w,18,navy);c.fillStyle=ramp(c,0,-9,0,9,'#22393f','#5b9288','#1a3037');c.fillRect(0,-7,w,14);box(c,0,-1,w,2.2,'#d6fff0');
        for(let x=21;x<w;x+=42){c.fillStyle='#c99550';c.beginPath();c.arc(x,5,2.6,0,7);c.fill()}
        grit(c,0,0,w,330,v+44,.5);
      },
      floor:{h:260,paint(c,w){box(c,0,0,w,260,'#13262f');for(let x=0;x<w;x+=70){c.fillStyle=ramp(c,0,0,0,260,'#2c6a5a88','#0d2a3466');c.fillRect(x+6,8,58,244);bar(c,x,0,x,260,7,navy);bar(c,x+2,0,x+2,260,1,'#6bb3a966')}for(const y of [0,130])bar(c,0,y,w,y,7,navy);grit(c,0,0,w,260,8,.6)}}},
    foundry:{w:420,up:10,h:330,depth:9,chips:'metal',embers:1,props:['tank','hatch','tank','lamp'],glowing:'#ff7a26',
      paint(c,w,v){
        tread(c,w,10,'#3d4352','#ffcf98',0,v+3);for(let x=0;x<w;x+=9)bar(c,x+2,-9,x,0,1.6,'#070b16');
        box(c,0,1,w,24,'#0a0e1a');
        // Bars of the grating with the furnace showing between them.
        c.fillStyle=ramp(c,0,4,0,22,'#ff9a35','#c43c1b');c.fillRect(0,5,w,15);for(let x=0;x<w;x+=11){box(c,x,3,6.6,20,'#1a2030');box(c,x+.8,3,1.2,20,'#8d6b58')}
        box(c,0,1,w,4,'#677484');box(c,0,1,w,1.4,'#ffe0b2');box(c,0,20,w,7,'#2a3446');box(c,0,20,w,1.4,'#b08463');rivets(c,0,24,w,16);
        bricks(c,0,27,w,303,v*7+2,8,['#2e2230','#3a2731','#271f30','#43292f']);
        for(let i=0;i<2;i++){
          const x=30+i*210;
          fill(c,'#05070f',`M${x-10} 250V130A85 80 0 0 1 ${x+160} 130V250Z`);
          c.fillStyle=ramp(c,0,60,0,250,'#3a1218','#a5311a','#ff8a2a','#fff0a0');c.fill(new Path2D(`M${x} 250V132A75 72 0 0 1 ${x+150} 132V250Z`));
          for(let k=0;k<11;k++){const a=PI+k*PI/10;ink(c,'#0a0c16',12,`M${x+75+cos(a)*76} ${132+sin(a)*74}l${cos(a)*12} ${sin(a)*12}`);ink(c,'#7a4335',8,`M${x+75+cos(a)*78} ${132+sin(a)*76}l${cos(a)*9} ${sin(a)*9}`)}
          if((i+v)%2){ // ladle pouring
            bar(c,x+75,62,x+75,118,4,navy);fill(c,'#0c0f1a',`M${x+38} 116h76l-10 46h-54Z`);ink(c,'#d2763d',2,`M${x+40} 117h72`);fill(c,'#fff3b0',`M${x+108} 122q12 6 12 40v88h-9v-84q0 -30 -9 -36Z`);halo(c,x+116,240,50,'#ffb03a',.9);
          }else for(let k=0;k<3;k++){fill(c,'#120f18',`M${x+16+k*42} 250v-52h30v52Z`);box(c,x+18+k*42,200,26,3,'#ff9d42');fill(c,'#ffd873',`M${x+22+k*42} 198q9 -26 9 -34q8 14 9 34Z`)}
          for(let g=0;g<6;g++)bar(c,x+8+g*27,208,x+8+g*27,250,4,'#0b0d16');bar(c,x,210,x+150,210,5,'#0b0d16');bar(c,x,208.6,x+150,208.6,1.2,'#ffb36a');
        }
        for(const x of [4,204,402]){box(c,x-2,27,18,303,navy);c.fillStyle=ramp(c,x,0,x+14,0,'#1a2232','#5d6c7b','#232c3d');c.fillRect(x,27,14,303);for(let y=40;y<330;y+=22)box(c,x+5,y,3,3,'#c7a981')}
        for(const [y,r] of [[284,16],[308,9]]){c.fillStyle=ramp(c,0,y-r/2,0,y+r/2,'#4d3a3a','#b87a55','#3a2630');c.fillRect(0,y-r/2,w,r);for(let x=60;x<w;x+=130)box(c,x,y-r/2-2,8,r+4,'#24202c')}
        for(const x of [150]){c.strokeStyle='#0a0d17';c.lineWidth=6;c.beginPath();c.arc(x,284,17,0,7);c.stroke();c.strokeStyle='#c2412f';c.lineWidth=3.4;c.beginPath();c.arc(x,284,17,0,7);c.stroke();for(let k=0;k<4;k++)bar(c,x,284,x+17*cos(k*1.57+.4),284+17*sin(k*1.57+.4),2.4,'#c2412f')}
        grit(c,0,0,w,330,v+71,.8);
      },
      floor:{h:240,paint(c,w){bricks(c,0,0,w,240,83,8,['#1d1a2a','#26202e','#1a1929','#2c2130']);for(const x of [4,204,402])box(c,x-2,0,18,240,navy),box(c,x+4,0,3,240,'#46536466');for(const x of [90,300]){fill(c,'#06080f',`M${x-22} 160V90A22 22 0 0 1 ${x+22} 90V160Z`);fill(c,'#b9431f',`M${x-16} 160V92A16 16 0 0 1 ${x+16} 92V160Z`);for(let k=-1;k<2;k++)bar(c,x+k*10,74,x+k*10,160,3,'#0a0c15')}grit(c,0,0,w,240,5)}}},
    cistern:{w:380,up:10,h:380,depth:9,chips:'stone',open:1,wet:1,props:['lamp','hatch','pots'],ivy:.5,
      paint(c,w,v){
        tread(c,w,10,'#4f5a5e','#d9f7e9',42,v+8);
        const vault=new Path2D(`M0 1H${w}V132H${w-16}Q${w-20} 70 ${w*.75} 62Q${w*.5+20} 70 ${w*.5+16} 132H${w*.5-16}Q${w*.5-20} 70 ${w*.25} 62Q20 70 16 132H0Z`);
        c.save();c.clip(vault);bricks(c,0,1,w,132,v+3,6.4,['#6a4340','#77504a','#593a42','#815749','#4d3440']);
        c.fillStyle=ramp(c,0,0,0,132,'#0a1a2800','#0a1a28aa');c.fillRect(0,0,w,132);c.restore();
        box(c,0,1,w,13,'#6e7a7a');box(c,0,1,w,1.8,'#eafff1');box(c,0,13,w,3,'#060d18');for(let x=6;x<w;x+=16)box(c,x,5,8,4,'#46545a');
        for(const x of [w*.25,w*.75])for(let k=0;k<=12;k++){const a=PI+k*PI/12;c.save();c.translate(x+cos(a)*82,132+sin(a)*66);c.rotate(a);box(c,-7,-5.5,14,11,navy);box(c,-6,-4.6,12,9.4,k%2?'#8d5a48':'#a2948a');c.restore()}
        for(const x of [0,w*.5,w]){
          // Acanthus capital, drum and a ring of algae at the tide mark.
          fill(c,navy,`M${x-30} 128h60v12l-12 8l-4 34h-28l-4 -34l-12 -8Z`);fill(c,'#9aa49b',`M${x-28} 130h56v8h-56Z`);box(c,x-28,130,56,1.6,'#f0ffee');
          c.fillStyle=ramp(c,x-22,0,x+22,0,'#3d4a52','#b4bcae','#6d7a7a','#2b3743');c.fill(new Path2D(`M${x-24} 139h48q-2 10 -9 13l-3 28h-24l-3 -28q-7 -3 -9 -13Z`));
          for(const d of [-12,-4,4,12])ink(c,'#26323ecc',1.5,`M${x+d} 180Q${x+d*1.4} 160 ${x+d*1.7} 146q-5 2 -5 7`);
          c.fillStyle=ramp(c,x-14,0,x+14,0,'#1c2836','#93a09a','#c2c6b4','#53626a','#17222f');c.fillRect(x-13,182,26,198);box(c,x-15,180,30,5,'#7c8a88');
          for(let i=0;i<8;i++)bar(c,x-9+rnd(i+x)*18,190+rnd(i*3)*120,x-9+rnd(i+x)*18+3,215+rnd(i*3)*130,.8,'#17242f88');
          c.fillStyle=ramp(c,0,260,0,380,'#1d4a4200','#24604f','#0c2b30');c.fillRect(x-13,260,26,120);
        }
        c.save();c.globalCompositeOperation='source-atop';c.fillStyle=ramp(c,0,130,0,380,'#04101f00','#04101f9c');c.fillRect(0,130,w,250);c.restore();grit(c,0,-10,w,390,v+23,.7);
      },
      floor:{h:260,paint(c,w){for(const x of [0,w*.5,w]){c.fillStyle=ramp(c,x-14,0,x+14,0,'#0d1624','#344a50','#40565a','#0c1522');c.fillRect(x-13,0,26,260)}}}},
    wagon:{w:520,up:9,h:224,depth:7,chips:'metal',open:1,props:['hatch','hatch','tank'],
      paint(c,w,v){
        const coat=[['#6c2430','#93343a'],['#1c4a55','#296a71'],['#5c4a2a','#80683a']][v%3];
        fill(c,navy,`M6 20Q8 -7 40 -8H${w-40}Q${w-8} -7 ${w-6} 20Z`);
        c.fillStyle=ramp(c,0,-8,0,24,'#4a5a6b','#8295a3','#3b4a5e','#1a2436');c.fill(new Path2D(`M9 21Q12 -5 42 -6H${w-42}Q${w-12} -5 ${w-9} 21Z`));
        for(let x=44;x<w-30;x+=36){bar(c,x,-5,x,20,2,'#142034');bar(c,x+1.6,-5,x+1.6,20,.8,'#cfe3ec88')}box(c,34,-1,w-68,2,'#eaf8ff');
        box(c,4,20,w-8,7,'#c08b50');box(c,4,20,w-8,1.4,'#ffe2a8');box(c,4,26,w-8,3,'#0a0e1a');
        c.fillStyle=ramp(c,0,28,0,132,coat[1],coat[0],'#1c1526');c.fillRect(8,28,w-16,104);
        for(let x=16;x<w-20;x+=17){bar(c,x,30,x,130,1.4,'#0a0c1a88');bar(c,x+1.4,30,x+1.4,130,.7,'#ffd6a22a')}
        // Sliding door between two lit slats and a stencilled tulip.
        box(c,w/2-62,30,124,102,navy);c.fillStyle=ramp(c,0,30,0,130,coat[1],'#2a1a26');c.fillRect(w/2-58,34,116,94);ink(c,'#0c0f1c',8,`M${w/2-56} 126L${w/2+56} 36`);ink(c,'#7d5a42',4.4,`M${w/2-56} 126L${w/2+56} 36`);bar(c,w/2-70,31,w/2+70,31,4,'#8a97a0');
        for(const x of [70,w-170]){box(c,x-4,46,108,30,navy);c.fillStyle=ramp(c,0,48,0,74,'#ffd482','#d6762d');c.fillRect(x,50,100,22);for(let k=0;k<7;k++)box(c,x+k*16,48,4,26,'#17131f');halo(c,x+50,62,60,'#ff9c3e',.35)}
        ink(c,'#ffd08a',2.4,`M${w-120} 118V104M${w-132} 88q0 16 12 16t12 -16l-7 7l-5 -11l-5 11Z`);
        box(c,2,130,w-4,14,navy);box(c,4,131,w-8,8,'#465468');box(c,4,131,w-8,1.4,'#b9c8d0');rivets(c,6,136,w-12,18);
        for(const x of [84,150,w-150,w-84]){for(const [r,t] of [[25,navy],[22,'#5d6a78'],[18,'#1b2435'],[6,'#c08b50'],[3,navy]]){c.fillStyle=t;c.beginPath();c.arc(x,162,r,0,7);c.fill()}for(let k=0;k<6;k++)bar(c,x+6*cos(k*1.047),162+6*sin(k*1.047),x+18*cos(k*1.047),162+18*sin(k*1.047),3,'#4a5868');ink(c,'#dceaf0',1.4,`M${x-16} 150a20 20 0 0 1 16 -9`)}
        for(const x of [117,w-117]){fill(c,'#0c1322',`M${x-52} 142h104l-14 16h-76Z`);bar(c,x-40,150,x+40,150,2,'#7e6a58')}
        box(c,0,186,w,8,'#0a0f1c');box(c,0,186,w,2,'#c4d2d8');for(let x=0;x<w;x+=26)box(c,x+3,193,16,7,'#3a2a2c');
        c.fillStyle=ramp(c,0,198,0,224,'#2c3950','#0d1526');c.fillRect(0,199,w,25);box(c,0,199,w,1.6,'#7d8c9c');for(let x=0;x<w;x+=40)ink(c,'#0a1020',4,`M${x} 222l20 -20l20 20`);
        grit(c,0,-9,w,233,v+19,.8);
      },
      floor:{h:220,paint(c,w){for(const x of [70,330]){box(c,x-2,0,64,220,navy);stones(c,x,0,60,220,20,x,['#333a50','#3c4156','#2a3148']);box(c,x+50,0,10,220,'#04081799')}for(const x of [130,390])ink(c,navy,8,`M${x} 0q60 6 130 -2`)}}},
    tower:{w:300,up:10,h:300,depth:9,chips:'stone',one:1,props:[],ivy:1,
      paint(c,w,v){
        tread(c,w,10,'#55525b','#ffe3b8',0,v+1);
        stones(c,0,1,w,299,20,v*7+2,['#5c5761','#676063','#4f4e5e','#70655f']);
        box(c,0,1,w,16,'#6a6368');box(c,0,1,w,1.8,'#fff0cd');box(c,0,16,w,4,navy);for(let x=0;x<w;x+=25){fill(c,'#5b5661',`M${x+3} 19h19l-4 15h-11Z`);box(c,x+3,19,19,1.4,'#e0c7a2')}
        c.fillStyle='#04081788';c.fillRect(0,34,w,7);
        pane(c,w*.5-26,86,52,104,v+5,'arch');for(const y of [218]){bricks(c,0,y,w,18,v);box(c,0,y+20,w,8,'#6d666b');box(c,0,y+20,w,1.5,'#e6cba6')}
        fill(c,'#3f3b48',`M${w*.5-40} 190h80l-8 12h-64Z`);box(c,w*.5-40,190,80,1.6,'#e8cda4');
        c.fillStyle=ramp(c,0,0,w,0,'#050a1ccc','#ffd8a512','#00000000','#050a1ce8');c.fillRect(0,1,w,299);streaks(c,0,20,w,120,v);grit(c,0,0,w,300,v+4);
      },
      floor:{h:260,paint(c,w){stones(c,0,0,w,260,20,77,['#484658','#524e5d','#3e4055']);fill(c,'#050914',`M${w*.5-14} 150V92Q${w*.5} 70 ${w*.5+14} 92V150Z`);fill(c,'#ffb653',`M${w*.5-7} 146V96Q${w*.5} 82 ${w*.5+7} 96V146Z`);bricks(c,0,206,w,18,4);c.fillStyle=ramp(c,0,0,w,0,'#050a1ccc','#ffd8a50c','#00000000','#050a1ce8');c.fillRect(0,0,w,260);grit(c,0,0,w,260,14)}}},
    minaret:{w:200,up:10,h:260,depth:8,chips:'stone',one:1,open:1,props:[],
      paint(c,w){minaretHead(c,w,0)},
      floor:{h:240,paint(c,w){shaft(c,w,0,240)}}}
  };
  function shaft(c,w,y,h){
    const r=w*.27,x=w/2;
    c.fillStyle=ramp(c,x-r,0,x+r,0,'#171d30','#6f6c74','#bdb3a6','#726c74','#1a1f33');c.fillRect(x-r,y,r*2,h);
    for(const u of [-.62,-.25,.2,.58]){bar(c,x+u*r,y,x+u*r,y+h,1.6,'#141a2caa');bar(c,x+u*r+1.5,y,x+u*r+1.5,y+h,.7,'#fff0d033')}
    for(let v=y;v<y+h;v+=24)bar(c,x-r,v,x+r,v,1,'#1319296e');
    bar(c,x-r,y,x-r,y+h,2.4,navy);bar(c,x+r,y,x+r,y+h,2.4,navy);
    fill(c,navy,`M${x-7} ${y+h*.62}v-26q7 -13 14 0v26Z`);fill(c,'#ffb653',`M${x-4} ${y+h*.62-2}v-22q4 -8 8 0v22Z`);
  }
  function minaretHead(c,w,y){
    const x=w/2;shaft(c,w,y+66,194);
    c.save();c.translate(0,y);tread(c,w,9,'#5a5860','#fff0cd',0,3);c.restore();
    // Pierced parapet in front, then three rows of stalactite work.
    box(c,1,y+1,w-2,24,navy);c.fillStyle=ramp(c,0,0,w,0,'#4a4854','#a89f97','#c9bdab','#5c5862');c.fillRect(3,y+2,w-6,21);box(c,2,y+1,w-4,2,'#fff4d8');
    for(let u=8;u<w-14;u+=17){fill(c,'#ffbb5c',`M${u+2} ${y+19}v-8q5 -8 10 0v8Z`);ink(c,navy,1.4,`M${u+2} ${y+19}v-8q5 -8 10 0v8ZM${u+7} ${y+7}v12`)}
    for(let j=0;j<4;j++){
      const l=w*(.48-.065*j),yy=y+25+j*11,n=9-j;
      for(let i=0;i<n;i++){const u=x-l+i*2*l/n,q=2*l/n;fill(c,navy,`M${u} ${yy}h${q}l${-q*.2} 9q${-q*.3} 5 ${-q*.6} 0Z`);fill(c,abs(i-n/2+.5)<n*.28?'#a39a93':'#5d5a67',`M${u+1} ${yy}h${q-2}l${-q*.2} 7q${-q*.25} 4 ${-q*.5} 0Z`);box(c,u+1.5,yy,q-3,1.3,'#ffe9c4aa')}
    }
    grit(c,0,y,w,260,41,.5);
  }

  // ---- live state: where weight has just landed
  const press=[];let seen=null,last=null,lastStep=0,lastLand=9,now=0;
  function tick(s){
    if(seen!==s){seen=s;press.length=0;last=null}
    now=s.time;
    const p=s.p,b=p.ground?p.surface:null;
    if(b){
      if(b!==last&&last!==undefined||p.landTime<lastLand-.01&&p.landTime<.1)push(b,p.x,min(1.4,.35+max(0,p.landingSpeed||0)/900));
      else if(abs(p.x-lastStep)>46)push(b,p.x,.26);
    }
    last=b;lastLand=p.landTime??9;
    while(press.length&&now-press[0].at>1.5)press.shift();
  }
  function push(b,x,power){lastStep=x;press.push({b,x,at:now,power});if(press.length>14)press.shift()}
  function shove(b,x,reach=150){
    let v=0;for(const q of press)if(q.b===b){const d=abs(q.x-x);if(d<reach)v+=q.power*(1-d/reach)*Math.exp(-(now-q.at)*3.4)*sin((now-q.at)*17)}
    return v;
  }
  function ivy(c,x,y,k,len,b,t,width=1){
    const im=leafage(k%4),sway=still?0:sin(t*1.25+x*.013)*.045+shove(b,x)*.16;
    c.save();c.translate(x,y);c.transform(width,0,sway,1,0,0);c.drawImage(im,-32,-3,64,len);c.restore();
  }
  function drops(c,x,y,h,seed,t,tone='#c6efff'){
    if(still)return;const u=(t*(.7+rnd(seed)*.5)+rnd(seed+1))%1,r=u*u*h;
    c.globalAlpha=.75*(1-u);box(c,x,y+r,1.3,4+u*9,tone);c.globalAlpha=1;
    if(u<.35){c.globalAlpha=.9;box(c,x-.6,y,2.4,1.5+u*8,tone);c.globalAlpha=1}
  }
  function lamp(c,x,y,l,b,t,tone='#ffab4a',shade=0){
    const a=(still?0:sin(t*1.4+x)*.05)+shove(b,x,220)*.35;
    c.save();c.translate(x,y);c.rotate(a);bar(c,0,0,0,l,1.4,'#0a0f1c');c.drawImage(lampArt(shade),-9,l-2,18,26);halo(c,0,l+12,36,tone,.5+.06*sin(t*5+x));c.restore();
  }
  function lampArt(k){
    return bake('hang'+k,18,26,c=>{
      const tone=[['#ffdf95','#e0752f'],['#9ff3e2','#1f8a90'],['#ffb0a0','#b3262f']][k%3];
      fill(c,navy,'M9 0L15 6Q18 13 15 19L11 23H7L3 19Q0 13 3 6Z');c.fillStyle=ramp(c,0,4,0,22,...tone);c.fill(new Path2D('M9 3L13.5 7Q16 13 13.5 18L10.5 21H7.5L4.5 18Q2 13 4.5 7Z'));
      ink(c,'#3a1a20',1,'M9 3V21M5 7Q9 10 13 7M3 13Q9 16 15 13');box(c,6,0,6,3,'#c08b50');box(c,7.5,22,3,4,'#c08b50');
    },3);
  }
  // Chips, splashes and sparks thrown by a landing; soft give under a step.
  const chipTone={tile:['#d0674a','#8f3a33','#f0a071'],stone:['#8e8a8c','#5b5863','#c4b8a6'],wood:['#a5744c','#5b3d33','#d6a26c'],metal:['#ffd48a','#ff8a35','#fff2c2'],glass:['#c4fff0','#7fe3d8','#ffffff']};
  function reaction(c,p,k,t,y){
    for(const q of press){
      if(q.b!==p)continue;
      const u=now-q.at;if(u>1.1)continue;
      const hard=q.power>.5,tones=chipTone[k.chips]||chipTone.stone;
      if(k===S.tiles){
        // The very cap that was stepped on rocks in its bed, then lies still.
        if(u<.6&&!p.slope){
          const n=max(1,round(p.w/k.w)),mw=p.w/n,z=mw/k.w,i=min(n-1,floor((q.x-p.x)/mw)),flip=(i+floor(abs(p.x)*.37))%2,at=(q.x-p.x-i*mw)/z,own=flip?k.w-at:at;
          const sx=floor((own+6)/36)*36-6,l=min(36,k.w-sx),mid=p.x+i*mw+(flip?k.w-sx-l/2:sx+l/2)*z,im=G.decks.sheet('tiles',0),r=im.width/k.w,a=(q.x<mid?-1:1)*q.power*.13*Math.exp(-u*6)*cos(u*26);
          if(sx>=0&&l>20&&abs(a)>.004){c.save();c.beginPath();c.rect(mid-l*z/2,y-6,l*z,20);c.fillStyle='#170b14';c.fillRect(mid-l*z/2+1,y-3,l*z-2,16);c.translate(mid,y+13);c.rotate(a);c.drawImage(im,sx*r,(k.up-7)*r,l*r,21*r,-l*z/2,-20,l*z,21);c.restore()}
        }
      }
      const n=hard?9:k.chips==='metal'&&!k.embers?0:2;
      for(let i=0;i<n;i++){
        const z=q.x*3+i*7+floor(q.at*60),v=(40+130*rnd(z))*q.power,x=q.x+(rnd(z+1)-.5)*34+(rnd(z+2)-.5)*220*q.power*u,dy=k.chips==='metal'?-v*u*1.6+90*u*u:-v*u*.9+620*u*u;
        const a=1-u/(k.chips==='metal'?.6:1.1);if(a<=0)continue;
        c.globalAlpha=min(1,a*1.6);c.save();c.translate(x,y+4+dy);c.rotate(u*(rnd(z)*18-9));
        const r=1.4+rnd(z+4)*2.8;box(c,-r,-r*.5,r*2,r,tones[i%3]);c.restore();
      }
      if(k.wet&&hard)for(let i=0;i<10;i++){const z=i*11+floor(q.at*60),d=i%2?1:-1,x=q.x+d*(8+90*rnd(z)*u*2),dy=-190*rnd(z+3)*u+520*u*u;if(dy>26)continue;c.globalAlpha=sat(1-u*1.7);bar(c,x,y-2+dy,x-d*3,y+2+dy,1.5,'#c9f4ff')}
      if(k.embers&&u<1){c.save();c.globalCompositeOperation='lighter';halo(c,q.x,y+12,56,'#ff8a2e',(1-u)*.7*q.power);c.restore()}
      c.globalAlpha=1;
    }
  }
  function sheet(name,v){
    const k=S[name];
    return bake(name+v,k.w,k.up+k.h,c=>{c.translate(0,k.up);k.paint(c,k.w,v)});
  }
  function below(name){
    const k=S[name],f=k.floor;
    return bake(name+'-low',k.w,f.h,c=>f.paint(c,k.w));
  }
  const veil=()=>bake('veil',4,256,c=>{c.fillStyle=ramp(c,0,0,0,256,'#050b2000','#050b201c','#07102a58','#08123096');c.fillRect(0,0,4,256)},1);
  const edgeShade=()=>bake('edge',32,4,c=>{c.fillStyle=ramp(c,0,0,32,0,'#02061799','#02061740','#02061700');c.fillRect(0,0,32,4)},1);
  function solid(c,s,p,name,view,t){
    const k=S[name];if(!k)return false;
    const {x,y,w}=p,limit=p.solid?y+p.h:Infinity,end=min(view.bottom,limit);
    const n=k.one?max(1,round(w/420)):max(1,round(w/k.w)),mw=w/n,seed=floor(abs(x)*.37);
    // What stands behind the runner on this roof.
    if(k.props.length&&w>240&&!p.slope&&!p.indoor){
      const gap=k.back?190:260,m=floor((w-90)/gap);
      for(let i=0;i<=m;i++){
        const u=x+60+(m?i*(w-(k.back?230:150))/max(1,m):0)+(k.back?0:rnd(seed+i)*50);
        if(u<view.left-160||u>view.right+20||(!k.back&&rnd(seed+i*5)<.2))continue;
        if(s.level.streetLamps.some(q=>abs(q.x-u-20)<95&&abs(q.y-y)<30))continue;
        const what=k.props[(seed+i*3)%k.props.length],im=prop(what),pw=im.width/2,ph=im.height/2;
        c.drawImage(im,u,y-ph-(k.depth-3)+(what==='dome'?4:0),pw,ph);
        if(what==='lamp')halo(c,u+23,y-k.depth-57,54,'#ffa43f',.55+.05*sin(t*7+u));
      }
    }
    c.save();
    if(limit<Infinity){c.beginPath();c.rect(x-40,y-120,w+80,limit-y+120);c.clip()}
    for(let i=0;i<n;i++){
      const mx=x+i*mw;if(mx>view.right||mx+mw<view.left)continue;
      const flip=k.one&&!k.mural?0:(i+seed)%2,im=G.decks.sheet(name,k.mural?0:k.one?seed%2:k.vars?(seed+i)%k.vars:(floor(rnd(seed+i*7)*97))%(name==='timber'||name==='wagon'?3:2));
      const put=(a,yy,hh)=>{if(flip){c.save();c.translate(mx+mw,yy);c.scale(-1,1);c.drawImage(a,0,0,mw+.4,hh);c.restore()}else c.drawImage(a,mx,yy,mw+.4,hh)};
      if(p.slope){c.save();c.transform(1,p.slope/w,0,1,0,-x*p.slope/w);put(im,y-k.up,k.up+k.h);c.restore()}
      else if(k.flex&&press.some(q=>q.b===p&&now-q.at<.7&&q.x>mx-60&&q.x<mx+mw+60)){
        // Planks give, then spring back.
        const cut=24,m=ceil(mw/cut),sc=im.width/mw,dens=im.height/(k.up+k.h);
        for(let j=0;j<m;j++){
          const u=mx+(j+.5)*mw/m;let dy=0;for(const q of press)if(q.b===p){const d=abs(q.x-u);if(d<90)dy+=q.power*7*(1-d/90)**2*Math.exp(-(now-q.at)*6)*cos((now-q.at)*19)}
          const sx=flip?im.width-(j+1)*mw/m*sc:j*mw/m*sc;
          c.save();c.translate(u,y-k.up+max(-2,dy));if(flip)c.scale(-1,1);c.drawImage(im,sx,0,mw/m*sc,26*dens,-mw/m/2-.3,0,mw/m+.6,26);c.restore();
        }
        c.save();c.beginPath();c.rect(mx-1,y-k.up+24,mw+2,k.h);c.clip();put(im,y-k.up,k.up+k.h);c.restore();
      }else put(im,y-k.up,k.up+k.h);
      if(!k.floor.sea){
        const low=G.decks.below(name);
        for(let yy=y+k.h;yy<end;yy+=k.floor.h)if(yy+k.floor.h>view.top)put(low,yy-1.5,k.floor.h+2); // overlaps, so no sky shows between courses
      }
    }
    // Haze gathers in the street far below.
    if(!k.open&&y+90<end)c.drawImage(veil(),x,y+90,w,max(560,end-y-90));
    if(!k.open||name==='rampart')for(const d of [0,1]){c.save();c.translate(d?x+w:x,y+10);c.scale(d?-1:1,1);c.drawImage(edgeShade(),0,0,26,max(0,end-y-10));c.restore()}
    if(k.wet&&(k.open||k.floor.sea)){
      // One tide for the whole street, however high the deck stands above it.
      const line=max(y+(name==='ferrydeck'?200:150),650);
      if(name==='ferrydeck'&&line>y+250){
        // The tall side of a moored ship: riveted plates, rust, portholes, one lit seam.
        const to=min(line,end),im=bake('shipside',256,256,q=>{
          q.fillStyle='#1b2438';q.fillRect(0,0,256,256);G.kit.tex?.(q,'demir',0,0,256,256,256,2,.38);
          for(const v of [0,128]){box(q,0,v,256,3,'#070b18');box(q,0,v+3,256,1.2,'#7d8ca244');for(let u=8;u<256;u+=16){box(q,u,v+8,2.6,2.6,'#070b18');box(q,u,v+7.4,2,1.2,'#9aa8b866')}}
          for(const [u,v] of [[72,0],[200,128]])box(q,u,v,2.4,128,'#070b18');
          for(let i=0;i<16;i++){const u=rnd(i+3)*250,v=(i%2)*128+10;q.fillStyle=ramp(q,0,v,0,v+90,'#8a452a66','#8a452a00');q.fillRect(u,v,2+rnd(i)*6,30+rnd(i+9)*60)}
          for(const [u,v,on] of [[34,66,1],[136,66,0],[96,194,0],[230,194,1]]){q.fillStyle='#070b18';q.beginPath();q.arc(u,v,17,0,7);q.fill();q.fillStyle='#55617a';q.beginPath();q.arc(u,v,14.5,0,7);q.fill();q.fillStyle=on?'#ffb45a':'#101a30';q.beginPath();q.arc(u,v,10.5,0,7);q.fill();q.fillStyle=on?'#ffe3a0':'#3a4a68';q.beginPath();q.arc(u-3,v-3,3.4,0,7);q.fill()}
        });
        c.save();c.beginPath();c.rect(x,y+182,w,to-y-182);c.clip();
        for(let v=y+182;v<to;v+=255)if(v+256>view.top)for(let u=x;u<x+w;u+=255)if(u<view.right&&u+256>view.left)c.drawImage(im,u,v,256,256);
        box(c,x,y+311,w,1.6,G.air.neon+'90');c.restore();
      }
      if(line<end){const im=water(),off=still?0:(t*13)%256;c.save();c.beginPath();c.rect(name==='ferrydeck'?x-30:x,line,w+(name==='ferrydeck'?60:0),end-line);c.clip();c.globalAlpha=name==='ferrydeck'?1:.78;for(let u=x-off-256;u<x+w+40;u+=256)if(u<view.right&&u+256>view.left)c.drawImage(im,u,line+(still?0:sin(t*1.7)*2),256.5,130);c.globalAlpha=1;bar(c,x,line+1,x+w,line+1,1.6,'#9fdcec70');c.restore()}
    }
    window.RainUnity?.wall?.(c,s,p,name,view,end);
    c.restore();
    live(c,s,p,k,name,view,t,seed,n,mw);
    reaction(c,p,k,t,y);
    return true;
  }
  function live(c,s,p,k,name,view,t,seed,n,mw){
    const {x,y,w}=p,see=u=>u>view.left-60&&u<view.right+60;
    if(k.ivy){
      const spots=[[x+16,1],[x+w-14,1]];for(let i=1;i<n;i++)if(rnd(seed+i*13)<.55)spots.push([x+i*mw+30*rnd(seed+i),.8]);
      spots.forEach(([u,f],i)=>{if(see(u)&&rnd(seed+i*3+1)<k.ivy)ivy(c,u,y+(name==='tiles'?86:name==='timber'?28:name==='bazaar'?12:6),seed+i,(90+70*rnd(seed+i*5))*f,p,t)});
    }
    if(k.glowing){c.save();c.globalCompositeOperation='lighter';for(let u=x+80;u<x+w;u+=210)if(see(u))halo(c,u,y+(name==='foundry'?190:150),150,k.glowing,.28+.09*sin(t*(name==='foundry'?6.3:1.7)+u));c.restore()}
    if(k.embers&&!still){for(let i=0;i<w/46;i++){const u=(t*(.24+.2*rnd(seed+i))+rnd(seed+i*3))%1,q=x+rnd(seed+i*7)*w+sin(t*2+i)*7;if(!see(q))continue;c.globalAlpha=(1-u)*.85;box(c,q,y+14-u*74,1.5,2.6,i%3?'#ff9a3c':'#ffe08a')}c.globalAlpha=1}
    if(name==='bazaar')for(let i=0;i<n;i++){const u=x+(i+.5)*w/n;if(see(u))lamp(c,u,y+100,18+12*rnd(seed+i),p,t,['#ffab4a','#59e2d2','#ff7a5c'][(i+seed)%3],(i+seed)%3)}
    if(name==='cistern')for(let i=0;i<n;i++){const u=x+(i+.62)*mw;if(see(u)&&rnd(seed+i)<.8)lamp(c,u,y+(name==='jetty'?26:62),22,p,t,'#ffab4a',0)}
    if(name==='arch')for(let i=0;i<n;i++){const u=x+(i+(rnd(seed+i)<.5?.25:.75))*mw;if(see(u))lamp(c,u,y+42,16,p,t)}
    if(name==='timber'&&w>330){const a=x+w*.14,b=a+min(230,w*.5);if(see(a)||see(b))laundry(c,a,y+(k.mural?168:240),b,p,t,seed)}
    if(name==='rampart'&&!k.mural)for(let i=0;i<n;i++){const u=x+(i+.5)*mw+70;if(see(u))torch(c,u,y+150,t)}
    G.wired?.(c,s,p,name,view,t,seed);
    for(let i=0;i<w/85;i++){const u=x+8+rnd(seed+i*17)*(w-16);if(see(u))drops(c,u,y+(name==='tiles'?103:name==='timber'?33:name==='bazaar'?96:name==='ferrydeck'?12:name==='rampart'?92:26),name==='arch'||name==='cistern'?230:130,seed+i,t)}
    if(name==='ferrydeck'&&!still){for(let i=0;i<w/30;i++){const u=x+rnd(i+seed)*w+sin(t*1.8+i)*5;if(see(u))box(c,u,max(y+200,650)+sin(t*2.4+i)*2.4-2,16+10*rnd(i),1.6,'#d7f4fb88')}}
  }
  function torch(c,x,y,t){
    bar(c,x,y+26,x,y,5,navy);bar(c,x,y+25,x,y+2,2,'#9a6a40');fill(c,navy,`M${x-8} ${y-2}h16l-4 10h-8Z`);
    const f=still?0:sin(t*13+x)*2.5+sin(t*23+x)*1.6;
    fill(c,'#ff6a1f',`M${x-6} ${y-1}Q${x-9} ${y-14} ${x+f} ${y-27}Q${x+9} ${y-12} ${x+6} ${y-1}Z`);fill(c,'#ffd873',`M${x-3} ${y-1}Q${x-4} ${y-9} ${x+f*.6} ${y-17}Q${x+5} ${y-8} ${x+3} ${y-1}Z`);halo(c,x,y-10,66,'#ff8a35',.62+f*.03);
  }
  const wear=['#c8453d','#e6d9bd','#2d6b74','#d79a3a','#6b4a7c'];
  function cloth(k){
    return bake('wash'+k,30,40,c=>{
      const d=['M4 2H26L30 11L24 14L24 36Q15 39 6 36V14L0 11Z','M3 2H27V37Q18 34 14 38Q8 34 3 37Z','M6 2H24L27 38L17 37L15 14L13 37L3 38Z','M2 2H28L25 26Q15 32 5 26Z','M5 2H25V34L15 39L5 34Z'][k%5];
      ink(c,navy,2.4,d);fill(c,wear[k%5],d);c.save();c.clip(new Path2D(d));fill(c,'#05091c66','M20 0H31V40H23Q19 20 20 0');fill(c,'#ffffff44','M5 3L9 3L8 30L6 34Z');if(k%5===4)for(let i=0;i<5;i++)box(c,4,6+i*6,24,2.4,'#e6d9bd');c.fillStyle=ramp(c,0,0,0,40,'#141a3a50','#141a3a9c');c.fillRect(0,0,30,40);for(let i=0;i<4;i++)bar(c,5+i*6,6,4+i*6.4,36,1.1,i%2?'#050a1c38':'#ffe6c424');c.restore();
    },2);
  }
  function laundry(c,x,y,X,b,t,seed,sag=20){
    const at=u=>y+sag*4*u*(1-u)*(1+shove(b,x+(X-x)*u)*.5);
    ink(c,'#0a0f1c',2.2,`M${x} ${y}Q${(x+X)/2} ${y+sag*2} ${X} ${y}`);ink(c,'#98a3a8',.7,`M${x} ${y-.6}Q${(x+X)/2} ${y+sag*2-.6} ${X} ${y-.6}`);
    const n=max(2,floor((X-x)/38));
    for(let i=0;i<n;i++){const u=(i+.5)/n,px=x+(X-x)*u,k=floor(rnd(seed+i*3)*5),a=still?0:sin(t*2.1+i*1.3)*.1+shove(b,px)*.3;c.save();c.translate(px,at(u));c.transform(1,0,a,1,0,0);c.drawImage(cloth(k),-14,-1,28,37);c.restore()}
  }
  G.decks={S,solid,tick,press,shove,ivy,drops,lamp,torch,laundry,sheet,below,reaction,minaretHead,shaft,chipTone,tread,halo};
  // Paint what a street needs in idle slices; drop what it no longer uses.
  let previous=-1;
  G.chores=(level,next)=>{
    const want=new Set(),each=[];
    for(const l of [level,next])if(l){const mine=new Set();for(const p of l.platforms){const k=G.skin(l,p);if(S[k]){want.add(k);mine.add(k)}}each.push([G.streetOf(l),mine])}
    const current=G.streetOf(level),ahead=next?G.streetOf(next):-1;
    for(const [key,im] of sheets){
      if(key.startsWith('tex-')){
        // Keep the prior span until both sides of its join have left view.
        if(im.street!==previous&&im.street!==current&&im.street!==ahead)sheets.delete(key);
        continue;
      }
      const at=/@(\d+)$/.exec(key),k=key.replace(/@\d+$/,'').replace(/^mural-/,'').replace(/(\d+|-low|-top)$/,'');
      if(S[k]&&!want.has(k)||at&&+at[1]!==current&&+at[1]!==ahead)sheets.delete(key);
    }
    previous=current;
    window.RainUnity?.keep?.([level,next].filter(Boolean).map(G.streetOf));
    // In the order a runner meets them, so paint stays ahead of the feet.
    const jobs=[],dry=document.createElement('canvas').getContext('2d'),done=new Set();dry.canvas.width=dry.canvas.height=2;
    for(const l of [level,next])if(l){
      const air=G.streetOf(l),push=(id,f)=>{id+='@'+air;if(done.has(id))return;done.add(id);jobs.push(()=>{const was=G.air.k;G.breathe(air);try{f()}finally{G.breathe(was)}})};
      for(const p of [...l.platforms].sort((a,b)=>a.x-b.x)){
        const k=G.skin(l,p);if(!k)continue;
        if(S[k]){
          const n=S[k].mural?1:S[k].vars||(k==='timber'||k==='wagon'?3:2);
          for(let v=0;v<n;v++)push(k+v,()=>G.decks.sheet(k,v));
          if(S[k].floor.paint)push(k+'low',()=>G.decks.below(k));
          for(const q of new Set(S[k].props))push('prop'+q,()=>prop(q));
          for(const [id,f] of window.RainUnity?.chores?.(air,p,k)||[])push(id,f);
        }
        // Domes, shafts and footholds are cut to size: draw each once off screen.
        if(p.dome||p.thin||p.solid&&p.w<150)push(k+round(p.w)+'x'+(p.dome||0)+(p.thin?floor(abs(p.x)*.71)%4:''),()=>{
          const s={level:l,time:0,p:{x:p.x,y:p.y,vx:0,surface:null}},view={left:p.x-20,right:p.x+p.w+20,top:p.y-300,bottom:p.y+700};
          p.thin?G.slim(dry,s,p,G.slimKinds.has(k)?k:'ledge',view,0):G.decks.solid(dry,s,p,k,view,0);
        });
      }
    }
    return jobs;
  };
})();
