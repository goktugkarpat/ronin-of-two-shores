/* The living skyline of the first seven streets. Sky, megacity, holograms,
   air traffic, weather and foreground silhouettes, each at its own depth.
   Everything here is painted once and then copied. No simulation state. */
window.RainBoroughs=kit=>{
  'use strict';
  const {bg,images,cutout,glow,random,wrap,ease,scintillation}=kit;
  const {sin,cos,abs,max,min,exp,floor,ceil,PI}=Math;
  // Lit panes surveyed on each shore: x, y, w, h in source pixels.
  const panes=[[0,412,8,3,21,398,3,4,136,405,4,6,150,384,2,6,170,367,2,6,172,341,2,6,205,345,4,3,215,254,4,6,267,408,4,4,280,407,5,5,290,335,3,4,290,348,3,7,299,335,4,4,324,407,2,5,361,408,3,5,387,314,2,4,420,289,4,3,425,277,5,9,427,365,2,10,431,369,1,10,434,332,2,4,441,280,4,2,453,370,2,9,457,293,3,5,475,409,5,8,536,361,5,5,557,360,4,6,562,319,3,9,575,385,4,6,596,364,2,4,600,232,4,4,600,247,3,4,610,330,4,4,616,237,1,7,621,329,3,4,633,143,7,1,636,172,3,10,636,291,5,11,644,293,2,7,653,199,4,5,685,169,3,4,688,378,4,9,689,363,4,5,697,222,2,8,719,378,5,9,739,298,5,6,740,394,3,5,749,299,2,4,752,393,4,6,759,345,3,5,771,345,4,5,785,346,2,4,791,393,3,7,797,254,2,7,803,323,4,2,803,326,4,6,804,292,2,4,814,327,3,6,824,255,2,4,826,276,4,4,839,255,3,5,847,323,4,8,853,401,1,9,860,412,2,4,904,409,3,3,908,373,4,2,908,376,4,8,958,385,4,6,970,402,4,4,976,402,5,4,982,385,5,6,982,400,3,6,992,419,4,3,993,325,4,6,993,400,4,6,998,403,4,3,1004,402,5,4,1021,405,2,6,1031,409,8,8,1045,416,3,4,1064,333,3,5,1102,410,5,5,1119,307,5,3,1124,307,5,6,1131,308,4,3,1146,400,3,10,1156,399,4,9,1194,413,4,3,1247,348,3,4,1252,361,2,11],[24,266,3,8,31,256,3,4,32,266,5,8,53,266,2,8,68,214,3,6,72,263,3,3,80,254,2,5,88,225,2,5,104,381,2,5,118,226,4,6,120,331,3,5,168,357,4,5,187,301,4,2,187,305,4,6,253,307,4,9,264,298,3,4,267,247,3,3,294,319,3,5,297,355,2,10,364,305,4,4,367,356,2,10,368,351,4,4,370,356,2,10,394,309,9,8,398,216,7,6,405,299,5,6,407,290,3,4,421,328,2,5,425,300,3,3,466,258,4,6,477,295,3,6,485,254,4,11,505,292,3,10,508,288,7,3,511,293,3,9,529,344,3,4,532,284,9,4,533,304,5,3,554,247,6,5,556,222,4,2,601,321,3,3,620,358,3,4,679,275,2,5,692,275,2,4,708,350,5,3,709,275,2,4,718,342,3,4,749,294,3,5,769,342,2,4,778,224,4,4,793,359,4,2,881,156,5,5,881,167,6,7,895,204,4,6,901,331,2,5,914,193,7,3,922,201,4,2,940,171,2,4,943,233,2,4,945,171,2,4,945,302,2,5,950,233,2,4,953,215,4,3,974,274,4,4,999,195,9,4,1001,200,7,1,1003,341,3,5,1013,376,8,6,1021,169,9,7,1021,358,4,11,1022,163,6,5,1026,378,2,6,1037,310,3,5,1041,215,4,11,1045,311,3,4,1046,214,3,8,1106,376,4,7,1107,184,8,8,1116,237,4,3,1125,286,2,4,1130,305,3,3,1135,285,2,5,1135,302,2,5,1136,237,3,6,1154,235,3,6,1158,286,2,5,1206,300,3,3,1222,368,4,8,1239,259,3,4,1251,375,3,4],[46,226,2,5,87,328,3,6,94,328,3,5,102,197,2,4,104,324,4,10,112,324,3,10,112,345,3,11,115,250,2,4,125,349,2,5,132,324,3,10,132,345,3,10,132,368,3,5,139,324,3,10,139,367,3,10,144,372,2,6,145,345,3,11,146,329,2,6,154,346,3,10,156,226,3,3,161,326,4,10,161,346,4,3,161,350,4,6,161,368,2,9,192,282,5,6,198,282,3,6,198,374,7,3,205,282,5,3,209,248,2,4,215,363,3,4,248,292,2,8,262,308,4,5,272,377,4,3,298,228,6,4,303,359,2,7,333,358,2,8,336,370,9,3,337,264,6,2,337,270,2,4,341,208,8,3,341,360,1,7,343,270,7,5,360,140,7,4,360,183,5,2,366,358,2,9,382,288,3,5,387,213,4,4,390,209,7,3,393,213,4,2,412,224,5,3,434,229,4,2,436,315,2,4,440,316,4,4,468,319,3,4,498,244,4,3,515,370,6,5,516,307,2,7,521,327,2,6,527,327,2,4,534,328,2,6,538,376,3,3,574,340,3,4,577,337,2,5,622,364,2,9,626,363,3,10,633,363,4,10,639,363,3,10,645,364,3,9,652,364,2,9,657,363,2,9,663,365,2,7,672,270,7,3,673,364,2,10,677,301,9,3,692,301,4,3,750,300,3,3,783,280,7,5,805,361,2,5,809,361,3,4,828,360,3,8,831,360,3,9,835,360,2,8,838,363,2,5,868,317,4,2,898,340,5,4,936,324,5,2,973,301,7,3,1117,308,3,5,1127,304,3,8,1191,333,7,3,1229,347,9,3],[15,280,4,6,20,281,4,5,36,282,3,5,40,224,3,3,41,282,2,5,43,330,7,6,56,321,2,4,72,271,2,5,73,332,4,4,74,320,3,6,79,332,1,8,82,273,4,4,84,368,1,11,87,271,2,6,89,368,3,11,98,273,6,6,99,371,1,9,99,381,4,3,117,369,2,8,137,342,3,9,137,361,3,8,144,342,3,8,151,341,4,10,157,342,5,9,158,352,4,2,164,342,4,9,169,261,2,5,172,342,3,5,174,272,2,8,177,342,3,9,182,261,3,5,182,342,2,9,186,342,3,9,187,261,2,5,193,263,2,5,193,343,3,9,236,271,4,2,275,301,5,5,278,253,3,3,296,267,4,5,298,213,9,2,340,257,5,10,340,270,5,5,341,288,2,4,346,273,3,4,408,280,8,2,431,264,3,4,442,282,5,2,488,268,4,4,522,374,2,8,533,282,7,3,536,334,4,2,542,274,4,3,565,274,6,6,585,285,4,3,590,276,5,4,613,278,5,5,632,289,4,2,645,318,4,4,658,316,6,4,665,295,9,2,666,312,4,2,670,317,3,3,674,354,5,3,712,316,5,3,741,340,5,4,752,290,4,4,822,307,5,2,830,331,5,4,831,381,3,3,892,374,5,2,906,373,4,3,978,310,1,11,1002,370,4,3,1041,321,3,3,1055,356,4,5,1138,313,5,3,1177,371,9,2,1181,377,4,3,1191,376,1,8,1200,293,3,3,1215,292,4,3,1238,303,5,2,1246,297,4,3],[13,212,4,5,16,227,3,3,21,195,6,3,39,215,3,3,39,284,5,5,41,323,8,2,42,291,5,5,61,331,3,3,74,304,3,9,78,221,4,3,81,185,3,5,85,321,5,3,88,266,8,1,90,318,9,1,91,272,8,2,93,315,6,2,97,267,8,1,106,273,7,2,124,268,9,1,131,289,6,5,148,304,1,8,152,203,5,3,153,198,4,4,167,306,1,7,169,276,4,2,178,305,1,11,182,207,5,4,184,319,5,2,184,322,7,1,202,306,2,11,208,320,4,2,241,208,4,6,244,322,7,2,246,208,5,6,252,208,4,5,261,208,4,6,266,210,5,6,273,295,6,2,277,221,2,5,279,210,3,5,283,211,8,5,321,226,4,5,340,249,6,4,347,249,4,3,347,254,5,6,373,249,3,5,377,249,3,5,381,305,2,5,391,249,4,2,397,304,3,4,406,292,2,4,424,241,3,3,439,296,3,4,448,220,3,5,491,320,3,4,496,321,4,4,502,321,3,4,507,322,3,3,559,324,4,6,563,314,4,6,564,324,8,9,574,313,5,5,575,323,6,11,596,324,2,10,598,311,5,7,618,322,3,3,624,321,3,4,625,314,4,2,628,266,5,2,653,246,9,6,655,268,4,6,696,274,4,3,704,334,3,3,711,270,4,4,713,274,7,2,740,319,4,8,767,241,3,9,778,279,4,3,808,238,2,5,816,235,3,3,825,224,4,3,825,231,4,6,866,217,4,6,878,214,3,4,892,268,5,4,939,318,6,6,968,284,3,3,971,201,4,3,975,331,6,3,1008,188,3,6],[2,194,3,4,20,146,4,5,28,147,3,5,37,270,2,8,48,278,3,9,50,141,2,5,52,292,9,2,54,198,7,5,55,273,3,4,56,279,2,5,82,278,2,7,88,198,5,5,121,161,3,3,121,265,6,2,126,259,4,5,129,142,3,3,132,154,6,4,134,262,2,6,138,206,5,2,138,276,2,11,142,287,8,3,143,250,8,1,167,258,8,2,170,277,2,9,171,206,3,4,180,292,7,8,184,204,3,3,189,204,3,5,200,217,4,4,204,248,4,3,216,138,4,2,219,216,3,4,241,216,3,4,250,204,4,4,265,182,3,3,294,199,3,3,296,190,3,3,315,240,3,4,323,191,3,3,328,174,4,4,333,175,3,6,338,262,3,9,339,255,5,3,358,241,3,6,365,298,8,3,366,241,1,7,386,307,1,7,433,268,4,5,440,293,2,5,468,187,4,4,499,222,3,4,508,275,6,6,540,211,4,4,556,294,3,8,561,236,3,4,564,297,3,5,648,247,2,6,677,264,4,8,681,241,3,3,682,265,5,5,682,297,5,2,696,203,4,2,709,196,6,2,715,306,4,8,727,304,3,4,727,310,3,5,764,280,5,6,777,306,2,4,778,280,3,4,780,293,3,3,789,292,3,3,791,214,5,4,796,255,2,4,803,291,6,3,828,212,5,4,847,210,7,4,865,300,3,3,870,186,4,6,894,291,3,4,914,193,4,4,921,288,6,6,924,180,2,9,931,195,6,2,937,260,3,3,938,253,3,4,953,193,5,5,977,292,4,3,981,274,4,3,989,304,1,7,1014,187,2,5],[2,276,3,3,31,270,7,5,36,182,4,11,38,193,3,4,54,274,3,3,55,228,8,4,55,234,8,5,64,222,5,3,65,228,3,3,74,188,3,3,80,233,7,4,98,277,4,4,108,188,3,3,108,196,4,4,108,206,3,4,113,195,5,6,119,196,4,5,126,196,3,4,147,232,4,2,168,262,5,9,170,226,6,2,177,254,4,3,181,230,9,3,183,254,2,5,186,234,8,5,187,262,3,3,197,183,5,11,216,260,3,4,225,261,4,3,229,262,3,4,256,261,6,3,286,251,9,4,288,276,3,5,306,270,3,4,326,245,7,3,347,240,2,4,354,234,2,8,373,272,4,4,382,219,6,3,389,220,5,2,395,225,4,3,464,227,9,2,475,220,7,5,514,230,9,2,524,230,7,1,540,234,4,6,541,277,2,4,582,235,2,8,611,230,1,7,611,239,5,7,624,237,6,3,638,235,5,5,638,243,5,5,643,218,3,4,654,218,2,6,663,276,4,3,664,221,6,4,671,238,3,4,760,245,4,7,767,242,4,11]];
  // One colour identity per street.
  //  wash   ink laid over the shore        sky    anchor of the cloud plate
  //  mega   height of the far towers       storm  seconds between strikes
  const looks=[
    {wash:'#04163a',haze:'#3d74c8',neon:['#46dcff','#ffb14a','#ff5f7a'],mega:.62,sky:800,rain:.85,fog:.55,storm:23,bolt:'#cfe6ff'},
    {wash:'#240a2c',haze:'#c4569c',neon:['#ff5a7c','#ffc65c','#7be0ff'],mega:.5,sky:520,rain:.32,fog:.4,storm:0},
    {wash:'#04252e',haze:'#2f7480',neon:['#4affd8','#ff9b4a','#8fd0ff'],mega:.66,sky:600,rain:.4,fog:1,storm:0},
    {wash:'#1d0b2c',haze:'#8d3f86',neon:['#ff4d8c','#ffb060','#8c7bff'],mega:.6,sky:520,rain:.5,fog:.62,storm:0},
    {wash:'#021c3a',haze:'#2f8fd6',neon:['#3df0ff','#b76bff','#ffcf66'],mega:1,sky:630,rain:1,fog:.45,storm:8.5,bolt:'#aef4ff'},
    {wash:'#04211f',haze:'#2b6a68',neon:['#6dffc0','#ffd27a','#ff6a5a'],mega:.74,sky:560,rain:1.15,fog:.7,storm:6.5,bolt:'#e0fff0'},
    {wash:'#23112e',haze:'#ff9a7c',neon:['#ff9a6a','#8fd8ff','#ffd98a'],mega:.3,sky:500,rain:.2,fog:.75,storm:0}
  ];
  const calm=()=>kit.still();
  // Climbing eases off, so the horizon sinks but never leaves the frame.
  const climb=r=>r>0?1500*(1-exp(-r/1500)):r;
  const seaDrop=r=>climb(r)*.27;
  const depth=(r,k)=>climb(r)*k;

  /* ---------- Sky ---------- */
  function sky(i,cam,t,rise){
    const look=looks[i],im=images['sky-'+i];
    bg.fillStyle=look.wash;bg.fillRect(0,0,1280,720);
    if(!im?.naturalWidth)return;
    const w=1600,h=w*im.naturalHeight/im.naturalWidth;
    const y=min(0,look.sky-h+depth(rise,rise>0?.245:.2));
    const o=-wrap(cam*.016+(calm()?0:t*2.6)+i*233+(i===4?-620:0),w);
    for(let x=o;x<1280;x+=w)bg.drawImage(im,x,y,w+1,h);
    if(rise>90){
      // Above the rain there are stars, and one very slow satellite.
      const k=ease((rise-90)/420);
      bg.fillStyle='#e8f2ff';
      for(let j=0;j<64;j++){
        const sx=random(j+711)*1280,sy=random(j+733)*330;
        bg.globalAlpha=k*(1-sy/360)*(.24+.4*random(j+9))*(.7+.3*sin(t*(1.1+random(j))+j*4));
        const r=j%11===0?1.9:1.1;bg.fillRect(sx,sy,r,r);
      }
      bg.globalAlpha=k*.8;bg.fillStyle='#fff2c8';
      const u=wrap(t*7,1500)-90;bg.fillRect(u,70+u*.05,2.2,2.2);
      bg.globalAlpha=1;
    }
  }

  /* ---------- Weather in the clouds ----------
     Strikes are read from the clock, so a paused or replayed frame agrees. */
  function strike(i,t){
    const gap=looks[i].storm;
    if(!gap||calm())return null;
    const n=floor(t/gap),at=(n+.15+.6*random(n*7+i))*gap,age=t-at;
    if(age<0||age>1.5)return null;
    const pulse=exp(-age*5.2)+.55*exp(-abs(age-.27)*15);
    return {n,age,power:min(1,pulse),x:120+1040*random(n*3+i+5)};
  }
  function boltArt(k,tone){
    return cutout('bolt-'+k+tone,220,360,c=>{
      const path=(x,y,end,step,seed)=>{
        const p=[[x,y]];
        for(let j=0;y<end;j++){x+=(random(seed+j)-.5)*step*2.1;y+=step*(.5+.8*random(seed+j+40));p.push([x,y])}
        return p;
      };
      const trunk=path(110,4,340,17,k*61+3);
      const stroke=(p,w,color,a)=>{
        c.globalAlpha=a;c.strokeStyle=color;c.lineWidth=w;c.lineJoin='round';c.beginPath();
        p.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
      };
      const limbs=[trunk];
      for(let j=0;j<4;j++){
        const q=trunk[3+j*4];if(!q)continue;
        limbs.push(path(q[0],q[1],q[1]+50+60*random(j+k),12,k*97+j*31).map(([x,y],n)=>[x+(j%2?1:-1)*n*9,y]));
      }
      limbs.forEach((p,j)=>{
        stroke(p,j?9:17,tone,.09);stroke(p,j?4:7,tone,.26);stroke(p,j?1.1:2.3,'#ffffff',j?.7:.96);
      });
    },1);
  }
  function thunder(i,t,rise){
    const s=strike(i,t);if(!s)return 0;
    const look=looks[i],y=depth(rise,.2);
    bg.save();bg.globalCompositeOperation='lighter';
    // The cloud lights from inside. The city never flashes white.
    bg.globalAlpha=.58*s.power;
    const halo=sprite('flash'+look.bolt,look.bolt);
    bg.drawImage(halo,s.x-520,y-260,1040,620);
    bg.globalAlpha=.4*s.power;bg.drawImage(halo,s.x-210,y-80,420,330);
    if(s.age<.42){
      bg.globalAlpha=s.age<.1||s.age>.22?s.power:.35*s.power;
      bg.drawImage(boltArt(s.n&3,look.bolt),s.x-110,y+6,220,320);
    }
    bg.restore();return s.power;
  }
  function sprite(key,tone){
    return cutout(key,128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,tone+'c8');g.addColorStop(.35,tone+'52');g.addColorStop(1,tone+'00');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    },1);
  }

  /* ---------- The towers of Levent and Maslak ---------- */
  // Cut from the same paintings as the shores, then steeped in the street's
  // own air. Rows never repeat inside one screen.
  const span=2048,tall=430;
  function towers(i,row){
    const look=looks[i];
    return cutout('mega-'+i+row,span,tall,c=>{
      const im=images[row?'mega-front':'mega-back'];
      if(!im?.naturalWidth)return;
      c.drawImage(im,0,0,span,tall);
      c.globalCompositeOperation='source-atop';
      c.fillStyle=mix(look.wash,look.haze,row?.18:.4)+(row?'70':'a0');c.fillRect(0,0,span,tall);
      const f=c.createLinearGradient(0,tall*.2,0,tall);
      f.addColorStop(0,look.haze+'00');f.addColorStop(1,look.haze+(row?'48':'70'));
      c.fillStyle=f;c.fillRect(0,0,span,tall);
    },1);
  }
  const beacons=[[669,145,0],[1276,183,0],[384,292,0],[1117,193,0],[706,225,0],[61,284,0],[577,252,0],[1353,274,0],[1854,259,0],[1246,251,0],[1128,240,1],[1865,295,1],[478,292,1],[1438,296,1],[935,266,1]];
  const hex=a=>[1,3,5].map(k=>parseInt(a.slice(k,k+2),16));
  function mix(a,b,u){
    const p=hex(a),q=hex(b);
    return '#'+p.map((v,k)=>Math.round(v+(q[k]-v)*u).toString(16).padStart(2,'0')).join('');
  }

  /* ---------- Holograms ---------- */
  // World space along the far shore: position in the street, height over the
  // water, size, words. Turkish above, English below, as on the ferries.
  const boards=[
    [[.06,268,1,'cay','ÇAY 24/7','HOT TEA'],[.34,300,.8,'fish','BALIK EKMEK','GALATA'],[.78,286,.9,'cat','KEDİ NET','9 LIVES DATA']],
    [[.1,300,.85,'tulip','LALE DEVRİ 2.0','BLOOM AGAIN'],[.5,322,.7,'cay','KAPALIÇARŞI','OPEN ALL NIGHT'],[.86,300,.9,'eye','NAZAR OS','YOU ARE SAFE']],
    [[.12,288,.9,'gull','SON TREN 00:13','LAST TRAIN'],[.55,300,.9,'cat','HAYDARPAŞA','PLATFORM 9'],[.9,280,.8,'eye','GÖZ BANKASI','EYE BANK']],
    [[.2,290,.8,'eye','GEÇİŞ ÜCRETİ','PAY THE TOLL'],[.66,300,.9,'cat','KÖPRÜ KAPALI','BRIDGE CLOSED']],
    [[.08,318,1.05,'tulip','NEON LALE','GLASS GARDEN'],[.42,320,1,'eye','RÜYA A.Ş.','DREAMS LTD'],[.84,310,.95,'cay','ELEKTRİK ÇAY','DRINK THE CURRENT']],
    [[.14,300,.95,'gull','FIRTINA UYARISI','STORM WARNING'],[.6,300,.9,'fish','LÜFER ZAMANI','BLUEFISH SEASON'],[.93,290,.8,'cat','İSKELE KAPALI','PIER CLOSED']],
    [[.16,250,.8,'gull','İLK VAPUR 05:47','FIRST FERRY'],[.7,240,.7,'tulip','GÜNAYDIN','GOOD MORNING']]
  ];
  function emblem(c,kind,tone){
    const l=(w,p,a=1)=>{c.globalAlpha=a;c.lineWidth=w;c.stroke(new Path2D(p))};
    c.strokeStyle=tone;c.lineCap=c.lineJoin='round';
    const art={
      cay:'M-17 -24H17M-15 -24Q-19 -8 -9 2Q-15 14 -12 25H12Q15 14 9 2Q19 -8 15 -24M-13 -12H13M-23 29Q0 36 23 29',
      fish:'M-30 0Q-8 -20 18 0Q-8 20 -30 0M18 0L32 -13L27 0L32 13ZM-18 -3h.1M-6 -9Q0 0 -6 9M3 -7Q8 0 3 7',
      cat:'M-20 26V-6L-24 -28L-10 -17H10L24 -28L20 -6V26ZM-9 -2V3M9 -2V3M-3 9L0 12L3 9M-30 6L-15 9M-30 15L-15 13M30 6L15 9M30 15L15 13',
      tulip:'M0 30V4M0 5Q-22 -2 -15 -29Q-7 -20 0 -31Q7 -20 15 -29Q22 -2 0 5M0 -30Q-9 -12 0 4Q9 -12 0 -30M0 26Q-19 22 -20 4Q-4 9 0 26Q19 22 20 4Q4 9 0 26',
      eye:'M-31 0Q0 -29 31 0Q0 29 -31 0M-13 0A13 13 0 1 0 13 0A13 13 0 1 0 -13 0M-5 0A5 5 0 1 0 5 0A5 5 0 1 0 -5 0',
      gull:'M-33 -8Q-16 -23 -1 0Q14 -26 34 -13Q14 -12 4 8Q-3 14 -12 8M-1 0L4 8'
    }[kind];
    l(9,art,.13);l(4.5,art,.3);l(1.8,art,1);
    c.strokeStyle='#ffffff';l(.7,art,.8);
  }
  function board(q,tone,alt){
    const [, , ,kind,words,small]=q;
    return cutout('holo-'+words,210,150,c=>{
      c.translate(105,0);
      c.save();c.translate(0,44);c.scale(1.12,1.12);emblem(c,kind,tone);c.restore();
      c.textAlign='center';c.font='800 21px "Trebuchet MS",system-ui';
      const fit=min(1,190/c.measureText(words).width);
      c.save();c.translate(0,107);c.scale(fit,1);
      c.fillStyle=tone;c.globalAlpha=.25;c.fillText(words,1.8,1.4);c.fillText(words,-1.8,-1);
      c.globalAlpha=1;c.fillText(words,0,0);c.fillStyle='#ffffff';c.globalAlpha=.55;c.fillText(words,0,0);c.restore();
      c.globalAlpha=.95;c.fillStyle=alt;c.font='700 11px "Trebuchet MS",system-ui';c.fillText(small,0,125);
      c.fillRect(-46,133,92,1.4);c.fillRect(-46,87,16,1.4);c.fillRect(30,87,16,1.4);
      // Scan lines cut out of the light, not painted over it.
      c.globalCompositeOperation='destination-out';c.globalAlpha=.34;c.fillStyle='#000';
      for(let y=0;y<150;y+=3)c.fillRect(-105,y,210,1.1);
    },2);
  }
  function holograms(i,cam,n,t,y0,rise){
    const look=looks[i],par=.115,tt=calm()?2:t;
    bg.save();
    boards[i].forEach((q,j)=>{
      const x=640+(q[0]*n-cam)*par;
      if(x< -190||x>1470)return;
      const tone=look.neon[j%3],alt=look.neon[(j+1)%3],art=board(q,tone,alt);
      const k=q[2]*1.02,w=210*k,h=150*k,y=y0-q[1]-46+depth(rise,-.04)+3*sin(tt*.8+j*2);
      // A tired tube: long steady stretches, then one short stutter.
      const beat=wrap(tt+j*3.7,7.3),bad=beat>6.9&&sin(tt*61)>.1;
      const a=(bad?.3:.8+.08*sin(tt*2.2+j));
      bg.globalCompositeOperation='lighter';
      bg.globalAlpha=.34*a;bg.drawImage(sprite('halo'+tone,tone),x-w*.8,y-h*.35,w*1.6,h*1.75);
      // The projector's cone, planted behind the roofs.
      bg.globalAlpha=.17*a;bg.fillStyle=tone;bg.beginPath();
      bg.moveTo(x-5,y+h+140);bg.lineTo(x-w*.42,y+h*.9);bg.lineTo(x+w*.42,y+h*.9);bg.lineTo(x+5,y+h+140);bg.fill();
      // Ink first, light second: it keeps its colour against a bright cloud.
      bg.globalCompositeOperation='source-over';bg.globalAlpha=a*.8;
      if(beat<=6.5||beat>=6.9){bg.drawImage(art,x-w/2,y,w,h);bg.globalCompositeOperation='lighter';bg.globalAlpha=a*.5}
      if(beat>6.5&&beat<6.9){
        // Tear three bands sideways instead of blinking the whole sign.
        for(let b=0;b<6;b++){
          const off=b%2?9*sin(tt*47+b*3):0;
          bg.drawImage(art,0,b*50,420,50,x-w/2+off,y+h*b/6,w,h/6);
        }
      }else bg.drawImage(art,x-w/2,y,w,h);
    });
    bg.restore();
  }
  // Whirling dervish of light, over the bridge. Eleven skirt folds, one turn
  // every four seconds, the way the hall in Galata still does it.
  function semazen(x,y,size,t,tone,gold){
    const a=(calm()?1:t)*1.9;
    bg.save();bg.translate(x,y);bg.scale(size,size);bg.globalCompositeOperation='lighter';
    bg.globalAlpha=.3;bg.drawImage(sprite('halo'+tone,tone),-190,-200,380,400);
    bg.lineCap='round';
    const sway=3*sin(a*.5);
    bg.rotate(sway*.004);
    // Skirt: an open bell whose hem ripples as it turns.
    const hem=[];
    for(let j=0;j<=44;j++){
      const q=j/44*PI*2,r=106+9*sin(q*5-a*3);
      hem.push([r*cos(q),66+(20+4*sin(q*5-a*3))*sin(q)-7*sin(q*3+a*2)]);
    }
    const trace=()=>{bg.beginPath();hem.forEach(([u,v],j)=>j?bg.lineTo(u,v):bg.moveTo(u,v))};
    trace();bg.globalAlpha=.09;bg.fillStyle=tone;bg.fill();
    bg.strokeStyle=tone;
    for(const [w,al] of [[7,.12],[2,.85]]){bg.lineWidth=w;bg.globalAlpha=al;trace();bg.stroke()}
    bg.lineWidth=1.3;
    for(let j=0;j<22;j++){
      const q=j/22*PI*2+a,front=sin(q);
      bg.globalAlpha=front>0?.62:.2;
      const k=hem[floor(wrap(q/(PI*2),1)*44)];
      bg.beginPath();bg.moveTo(13*cos(q),-14+3*front);bg.quadraticCurveTo(30*cos(q),30+6*front,k[0],k[1]);bg.stroke();
    }
    // Torso, sash and the two hands: one open to the sky, one to the ground.
    const body='M-14 -15Q-19 -45 -15 -62Q-8 -72 0 -72Q8 -72 15 -62Q19 -45 14 -15ZM-15 -20Q0 -13 15 -20'+
      'M-14 -61Q-46 -66 -68 -99Q-74 -104 -79 -101M-68 -99L-69 -108M-15 -50Q-44 -52 -62 -86'+
      'M14 -61Q46 -62 74 -47Q80 -41 84 -44M15 -50Q42 -50 68 -38M74 -47L83 -36'+
      'M-9 -76Q-11 -91 0 -94Q11 -91 9 -76Q0 -68 -9 -76';
    const hat='M-10 -92L-8 -121Q0 -127 8 -121L10 -92Q0 -87 -10 -92Z';
    const p=new Path2D(body),q=new Path2D(hat);
    for(const [w,al] of [[6,.14],[1.9,.95]]){bg.lineWidth=w;bg.globalAlpha=al;bg.strokeStyle=tone;bg.stroke(p);bg.strokeStyle=gold;bg.stroke(q)}
    bg.globalAlpha=.16;bg.fillStyle=gold;bg.fill(q);bg.fillStyle=tone;bg.fill(p);
    bg.restore();
  }
  // A school of light. Bluefish cross the storm above the glass towers.
  function shoal(x,y,size,t,tone,alt){
    const tt=calm()?1:t;
    const fish=cutout('lufer'+tone,150,64,c=>{
      c.translate(75,32);c.lineCap=c.lineJoin='round';
      const p='M58 0Q34 -22 -6 -17Q-32 -13 -44 -3L-62 -18L-55 0L-62 18L-44 3Q-32 13 -6 17Q34 22 58 0Z';
      const rib='M46 -3a2 2 0 1 0 .1 0M33 -12Q26 0 33 12M20 -14Q13 0 20 14M7 -15Q0 0 7 15M-6 -14Q-13 0 -6 14M-19 -11Q-25 0 -19 11M12 -17Q0 -30 -14 -25L-8 -17M8 17Q-2 27 -12 23L-8 17';
      c.fillStyle=tone;c.globalAlpha=.16;c.fill(new Path2D(p));c.strokeStyle=tone;
      for(const [w,a] of [[7,.12],[2,1]]){c.globalAlpha=a;c.lineWidth=w;c.stroke(new Path2D(p))}
      c.globalAlpha=.8;c.lineWidth=1.3;c.strokeStyle=alt;c.stroke(new Path2D(rib));
    },2);
    bg.save();bg.globalCompositeOperation='lighter';
    for(let j=0;j<9;j++){
      const lead=j===0,row=ceil(j/2),side=j%2?1:-1;
      const fx=x-(lead?0:row*86+18*sin(tt*.7+j))*size,fy=y+(side*row*31+13*sin(tt*.9+j*1.7))*size;
      const k=size*(lead?1.7:.95-.08*row),beat=sin(tt*4.4+j*1.3);
      bg.save();bg.translate(fx,fy);bg.rotate(.07*cos(tt*.9+j*1.7));
      bg.globalAlpha=.2;bg.drawImage(sprite('halo'+tone,tone),-90*k,-60*k,180*k,120*k);
      bg.globalAlpha=lead?.95:.72;
      // The tail half trails the stroke, so the body bends as it swims.
      for(let b=0;b<10;b++){
        const u=b/9,bend=beat*9*(1-u)*(1-u);
        bg.drawImage(fish,b*30,0,30.5,128,(-75+b*15)*k,(-32+bend)*k,15.4*k,64*k);
      }
      bg.restore();
    }
    bg.restore();
  }

  /* ---------- Air traffic ---------- */
  function lanes(i,cam,t,y0,rise){
    const look=looks[i],tt=calm()?3:t;
    bg.save();bg.globalCompositeOperation='lighter';
    for(let lane=0;lane<3;lane++){
      const dir=lane%2?-1:1,y=y0-250-lane*52+depth(rise,-.05),count=9+lane*2;
      for(let j=0;j<count;j++){
        const x=wrap((j+.4*random(j+lane*9+i))*(1500/count)+dir*tt*(26+lane*9)-cam*.05,1500)-110;
        const yy=y+16*sin(x*.006+lane*2)+4*sin(j*5);
        bg.globalAlpha=.8;bg.fillStyle=dir>0?'#ffe9b8':'#ff6358';bg.fillRect(x,yy,2.4,1.7);
        bg.globalAlpha=.26;bg.fillRect(x-dir*15,yy+.3,15,1.1);
        bg.globalAlpha=.5;bg.fillStyle=look.neon[0];bg.fillRect(x-dir*5,yy+2,3,1);
      }
    }
    bg.restore();
  }
  // Night couriers: four rotors, a simit box and somebody's dinner.
  function droneArt(k){
    const cargo=[['#c84532','#ffd58a'],['#1f6f86','#9ff4ff'],['#7a4a96','#ffc3f0']][k%3];
    return cutout('kurye-'+k,124,78,(c,p,l)=>{
      c.translate(62,30);
      l('#0a1224',6,'M-44 -10L-16 0H16L44 -10');l('#50688a',1.6,'M-44 -12L-16 -3H16L44 -12');
      p('#0c1628','M-24 -8Q0 -19 24 -8L20 8H-20Z');p('#33507a','M-22 -8Q0 -17 22 -8L20 -5Q0 -12 -20 -5Z');
      p('#9ff4ff','M12 -3L21 -4L19 3L11 3Z');
      for(const x of [-44,44]){p('#0a1224','M'+(x-4)+' -13h8v9h-8z');l('#e6b271',1.3,'M'+x+' -13v-6')}
      l('#0a1224',2,'M-13 8V15M13 8V15');
      p('#160f1c','M-19 14H19V41H-19Z');p(cargo[0],'M-17 16H17V39H-17Z');p(cargo[1],'M-17 24H17V27H-17Z');
      c.strokeStyle=cargo[1];c.lineWidth=2.6;c.beginPath();c.arc(0,31.5,4.6,0,7);c.stroke();
      l('#ffffff',.8,'M-17 16.5H17');
    },2);
  }
  function drones(i,cam,t,rise){
    const tt=calm()?2:t,look=looks[i];
    for(let j=0;j<4;j++){
      const dir=j%2?-1:1,par=.16+.055*j,k=.36+.13*j;
      const x=wrap(j*611+i*177+dir*tt*(44+15*j)-cam*par,2300)-180;
      if(x< -80||x>1360)continue;
      const y=112+j*47+15*sin(tt*.6+j*2)+5*sin(tt*1.9+j)+depth(rise,.2+.06*j)-(rise>0?0:0);
      bg.save();bg.translate(x,y);bg.scale(k*dir,k);bg.rotate(.09+.04*sin(tt*.9+j));
      bg.globalAlpha=.92;bg.drawImage(droneArt(j%3),-62,-30,124,78);
      bg.globalAlpha=.5;bg.fillStyle='#cfe4ff';
      for(const m of [-44,44]){const w=8+20*abs(sin(tt*31+m+j));bg.fillRect(m-w,-20,w*2,1.4)}
      bg.globalAlpha=1;
      glow(bg,15,0,26,look.neon[0],.5);
      if(wrap(tt+j*.37,1.2)<.16)glow(bg,-44,-8,17,'#ff4a3c',.9);
      bg.restore();
    }
  }

  /* ---------- Behind the hills ---------- */
  function far(i,cam,n,t,y0,rise,travel){
    const look=looks[i],m=look.mega;
    const lit=thunder(i,t,rise);
    for(let row=0;row<2;row++){
      const art=towers(i,row),k=(row?1:.86)*(.62+.42*m),w=span*k,h=tall*k;
      const o=-wrap(cam*(row?.05:.03)+row*430+i*211,w);
      const y=y0-(row?112:128)-h*(row?.93:.96)+(1-m)*60+depth(rise,row?-.035:-.06);
      bg.globalAlpha=row?.97:.86;
      for(let x=o;x<1280;x+=w){
        bg.drawImage(art,x,y,w,h);
        if(row)for(const [a,b,tone] of beacons){
          const px=x+a*k;if(px<-20||px>1300)continue;
          glow(bg,px,y+b*k,(tone?26:15)*k,tone?look.neon[0]:'#ff3a34',tone?.3+.16*sin(t*.9+a):.25+.7*max(0,sin(t*1.7+a))**6);
        }
        bg.globalAlpha=row?.97:.86;
      }
    }
    bg.globalAlpha=1;
    if(kit.wet())lanes(i,cam,t,y0+(1-m)*50,rise);
    holograms(i,cam,n,t,y0,rise);
    if(i===3){
      const x=640+(.42*n-cam)*.16,y=y0-262;
      bg.save();bg.globalCompositeOperation='lighter';
      const beam=cutout('semazen-beam',240,150,c=>{
        const g=c.createLinearGradient(0,150,0,0);g.addColorStop(0,look.neon[0]+'80');g.addColorStop(1,look.neon[0]+'08');
        c.fillStyle=g;c.beginPath();c.moveTo(114,150);c.lineTo(8,10);c.quadraticCurveTo(120,-12,232,10);c.lineTo(126,150);c.fill();
      },1);
      bg.globalAlpha=.5+.08*sin(t*2.7);bg.drawImage(beam,x-120,y+64,240,132);
      glow(bg,x,y+192,30,look.neon[0],.9);bg.restore();
    }
    if(i===3)semazen(640+(.42*n-cam)*.16,y0-262,1,t,look.neon[0],look.neon[1]);
    if(i===4)shoal(wrap(300+(calm()?0:t*34)-cam*.12,2500)-300,y0-300,1.02,t,look.neon[0],look.neon[1]);
    // Haze pools between the towers and the first hill.
    const band=cutout('hazeband-'+i,8,128,c=>{
      const g=c.createLinearGradient(0,0,0,128);
      g.addColorStop(0,look.haze+'00');g.addColorStop(.62,look.haze+'5c');g.addColorStop(1,look.haze+'00');
      c.fillStyle=g;c.fillRect(0,0,8,128);
    },1);
    bg.globalAlpha=.62*look.fog;bg.drawImage(band,0,y0-330,1280,300);bg.globalAlpha=1;
    return lit;
  }
  // Rooms go dark, and somebody comes home. Measured on the painting.
  // Lamps go out and screens flicker as light on the paint, never as a cut-out.
  const lampShade=(name,color)=>cutout('pane-'+name,32,32,c=>{
    const g=c.createRadialGradient(16,16,1,16,16,16);g.addColorStop(0,color);g.addColorStop(.45,color+'b0');g.addColorStop(1,color+'00');c.fillStyle=g;c.fillRect(0,0,32,32);
  },1);
  function windows(i,t,dx,top,w,H){
    const off=lampShade('off','#1a1a30'),tv=lampShade('tv','#8fe6ff');
    const im=images['coast'+i],kx=w/im.naturalWidth,ky=H/im.naturalHeight,a=panes[i],tt=calm()?1:t;
    for(let j=0;j<a.length;j+=4){
      const x=dx+a[j]*kx;if(x< -12||x>1290)continue;
      const y=top+a[j+1]*ky,ww=a[j+2]*kx,hh=a[j+3]*ky;
      const u=sin(tt*(.11+.23*random(j+5))+random(j)*40);
      if(u>.38){bg.globalAlpha=min(1,(u-.38)*5)*.42;bg.drawImage(off,x-ww*.4,y-hh*.4,ww*1.8,hh*1.8)}
      else if(j%16===0){
        // Televisions and one bad fluorescent.
        bg.globalAlpha=.24+.16*sin(tt*(5+random(j)*7)+j);bg.drawImage(tv,x-ww*.6,y-hh*.6,ww*2.2,hh*2.2);
      }
    }
    bg.globalAlpha=1;
  }
  // Metrobuses and night traffic follow the painted deck of the bridge.
  const decks={3:[[282,297],[338,306],[520,309],[660,317],[800,325],[930,332],[1012,337]],4:[[698,275],[774,258],[850,236],[930,214],[1023,190]]};
  function bridgeRoad(i,t,dx,top,w,H){
    const road=decks[i];if(!road)return;
    const im=images['coast'+i],kx=w/im.naturalWidth,ky=H/im.naturalHeight,tt=calm()?2:t;
    const at=u=>{
      const x=road[0][0]+u*(road[road.length-1][0]-road[0][0]);
      let j=1;while(j<road.length-1&&road[j][0]<x)j++;
      const a=road[j-1],b=road[j];
      return [dx+x*kx,top+(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]))*ky];
    };
    bg.save();bg.globalCompositeOperation='lighter';
    for(let j=0;j<30;j++){
      const dir=j%2?1:-1,u=wrap(j/30+dir*tt*(.012+.006*random(j+4)),1),p=at(u),k=i===3?1.3-u*.6:.7+u;
      bg.globalAlpha=.85;bg.fillStyle=dir>0?'#fff0c4':'#ff4f46';bg.fillRect(p[0],p[1]-3*k+(dir>0?1.4:0),3.4*k,1.7*k);
      bg.globalAlpha=.22;bg.fillRect(p[0]-7*k,p[1]-3*k,15*k,3*k);
    }
    if(i===3){
      // The Collector reads every plate: two scan curtains patrol the deck.
      const fan=cutout('toll-fan',64,150,c=>{
        const g=c.createLinearGradient(0,150,0,0);g.addColorStop(0,'#46f2ffb0');g.addColorStop(.5,'#46f2ff38');g.addColorStop(1,'#46f2ff00');
        c.fillStyle=g;c.beginPath();c.moveTo(27,150);c.lineTo(0,0);c.lineTo(64,0);c.lineTo(37,150);c.fill();
        c.fillStyle='#d8fdff';for(let q=0;q<10;q++){c.globalAlpha=.16;c.fillRect(6,q*15,52,1)}
      },1);
      for(let j=0;j<2;j++){
        const u=.5+.42*sin(tt*(.23+j*.07)+j*2.4),p=at(u),k=1.35-u*.6,hot=j?'#ff4d8c':'#46f2ff';
        bg.globalAlpha=.6+.1*sin(tt*9+j);bg.save();bg.translate(p[0],p[1]);bg.rotate(.09*sin(tt*.8+j));bg.drawImage(fan,-26*k,-118*k,52*k,118*k);bg.restore();
        bg.globalAlpha=.9;bg.fillStyle=hot;bg.fillRect(p[0]-34*k,p[1]-1.5*k,68*k,1.5*k);glow(bg,p[0],p[1]-2,30*k,hot,.6);
      }
    }
    for(let j=0;j<3;j++){
      const u=wrap(j*.37+tt*.021,1.1);if(u>.94)continue;
      const k=i===3?1.35-u*.6:.7+u;
      bg.globalAlpha=1;
      for(let b=0;b<9;b++){
        const p=at(min(1,u+b*.0062*k));
        bg.fillStyle=b===8?'#e8ffff':b%4===0?'#2b7f92':'#ffe2a0';bg.fillRect(p[0],p[1]-6.4*k,4.1*k,3.1*k);
        bg.fillStyle='#46e8ff';bg.fillRect(p[0],p[1]-2.7*k,4.6*k,.9*k);
      }
      const p=at(min(1,u+.05*k));glow(bg,p[0]+7*k,p[1]-4*k,12*k,'#bff6ff',.7);
    }
    bg.restore();
  }

  /* ---------- Rain and fog between the layers ---------- */
  function rainSheet(k){
    return cutout('veil-'+k,640,512,c=>{
      c.lineCap='round';
      for(let j=0;j<(k?150:280);j++){
        const x=random(j*3+k)*640,y=random(j*7+k+3)*512,len=(k?34:17)*(.6+random(j)),a=(k?.3:.2)*(.35+.65*random(j+77));
        c.strokeStyle='rgba(196,224,255,'+a.toFixed(3)+')';c.lineWidth=k?1.3:.8;
        for(const ox of [-640,0,640])for(const oy of [-512,0,512]){
          if(x+ox< -20||x+ox>660||y+oy>520||y+oy+len< -5)continue;
          c.beginPath();c.moveTo(x+ox,y+oy);c.lineTo(x+ox-len*.2,y+oy+len);c.stroke();
        }
      }
    },1);
  }
  function veil(i,cam,t,k,rise){
    const a=looks[i].rain*(k?.85:1);
    if(a<.05||!kit.wet())return;
    const art=rainSheet(k),tt=calm()?0:t,v=k?760:430;
    // Gusts lean on the squall streets.
    const gust=.8+.2*sin(tt*.7+i)*sin(tt*.31);
    const ox=-wrap(cam*(k?.34:.12)+tt*v*.2,640),oy=wrap(tt*v+rise*(k?.6:.3),512)-512;
    bg.globalAlpha=min(1,a*gust);
    for(let x=ox;x<1280;x+=640)for(let y=oy;y<720;y+=512)bg.drawImage(art,x,y,640,512);
    bg.globalAlpha=1;
  }
  function surfaceFog(i,cam,t,y,sheet){
    const a=looks[i].fog;if(a<=0)return;
    const tt=calm()?0:t;
    for(let j=0;j<2;j++){
      const w=1180+j*260,o=-wrap(tt*(j?-9:6)+cam*(.1+.07*j)+j*500,w);
      bg.globalAlpha=a*(j?.5:.62);
      for(let x=o;x<1280;x+=w)bg.drawImage(sheet,x,y-(j?46:88),w,j?150:120);
    }
    bg.globalAlpha=1;
  }

  /* ---------- Foreground ----------
     Unlit shapes between the lens and the street. They live at the edges of
     the frame, pass quickly, and step aside for the ronin and for bosses. */
  let tone=0;
  const inkRim='rim',ink=()=>mix(looks[tone].wash,'#02040c',.42),rim=()=>mix(looks[tone].haze,'#c8dcff',.22);
  function soft(c,px){if('filter' in c)c.filter='blur('+px+'px)'}
  function shade(key,w,h,draw,blur=1.6){
    const dark=ink(),edge=rim(),dye=q=>q==='#040a18'?dark:q===inkRim?edge:q;
    return cutout('near-'+key+'-'+tone,w,h,c=>{
      const a=document.createElement('canvas');a.width=w*1.5;a.height=h*1.5;
      const b=a.getContext('2d');b.scale(1.5,1.5);b.lineJoin=b.lineCap='round';
      const p=(d,f='#040a18')=>{b.fillStyle=dye(f);b.fill(new Path2D(d))};
      const l=(d,s,f='#040a18')=>{b.strokeStyle=dye(f);b.lineWidth=s;b.stroke(new Path2D(d))};
      draw(b,p,l,dark);
      // Wear, wet streaks and light from the street behind.
      b.globalCompositeOperation='source-atop';
      for(let q=0;q<90;q++){b.fillStyle=q%3?'#00020a40':edge+'22';const u=random(q+w)*w,v=random(q*3+h)*h;b.fillRect(u,v,1+2*random(q),6+26*random(q+7))}
      const g=b.createLinearGradient(0,0,0,h);g.addColorStop(0,looks[tone].haze+'30');g.addColorStop(.5,looks[tone].haze+'00');g.addColorStop(1,looks[tone].neon[1]+'14');
      b.fillStyle=g;b.fillRect(0,0,w,h);b.globalCompositeOperation='source-over';
      soft(c,blur);c.drawImage(a,0,0,w,h);
      if('filter' in c)c.filter='none';
    },1.5);
  }
  const dressing={
    // Teneke saksi: geraniums in olive tins along a parapet.
    pots:()=>shade('pots',430,96,(b,p,l)=>{
      l('M0 84H430',5);l('M0 81H430',1.2,inkRim);
      for(let j=0;j<5;j++){
        const x=34+j*88,h=25+j%2*7;
        for(let q=0;q<13;q++){
          const a=-PI*(.08+.84*q/12),r=20+18*random(q+j*17);
          l('M'+x+' '+(84-h)+'Q'+(x+cos(a)*r*.5)+' '+(84-h-r*.8)+' '+(x+cos(a)*r)+' '+(84-h+sin(a)*r),2.2);
          b.fillStyle=q%4===1?'#5e1a2c':ink();b.beginPath();b.arc(x+cos(a)*r,84-h+sin(a)*r,4+3*random(q+j),0,7);b.fill();
        }
        p('M'+(x-15)+' '+(84-h)+'h30l-3 '+h+'h-24z');b.fillStyle=looks[tone].neon[0];b.globalAlpha=.55;b.fillRect(x-12,86-h+h*.5,24,1.6);b.globalAlpha=1;l('M'+(x-14)+' '+(84-h)+'h28',1.4,inkRim);
      }
    }),
    // Ottoman cast-iron rail with a lamp on the newel.
    rail:()=>shade('rail',470,92,(b,p,l)=>{
      l('M0 34H470M0 88H470',5);l('M0 31.6H470',1.2,inkRim);
      for(let x=18;x<470;x+=36){
        l('M'+x+' 34V88',3);
        l('M'+(x+18)+' 80C'+(x+2)+' 72 '+(x+4)+' 46 '+(x+18)+' 42C'+(x+32)+' 46 '+(x+34)+' 72 '+(x+18)+' 80M'+(x+18)+' 42V80',2.1);
      }
      for(const x of [6,234,464]){p('M'+(x-6)+' 20h12v72h-12z');b.fillStyle=ink();b.beginPath();b.arc(x,14,8,0,7);b.fill();l('M'+(x-5)+' 10Q'+x+' 4 '+(x+5)+' 10',1.3,inkRim)}
    }),
    roof:()=>shade('roof',520,118,(b,p,l)=>{
      p('M0 118V94L96 72H240L300 90H520V118Z');l('M0 93L96 71H240L300 89H520',1.5,inkRim);
      p('M118 74V36h26v38zM112 30h38v8h-38z');p('M190 74V46h18v28z');
      l('M330 90V34M308 42H352M314 52H346M330 34L322 26M330 34L338 26',2.6);
      p('M398 90q-6 -34 22 -42q14 18 -4 42zM408 66l24 -14');l('M399 82Q396 56 420 48',1.4,inkRim);
      // Ears, shoulders, a tail that hangs over the gutter.
      p('M250 78q-4 -24 8 -30l-1 -11l7 6h6l7 -6l0 12q8 10 3 29z');l('M279 78q16 4 14 22q0 8 7 9',4);
      b.fillStyle='#ffd16a';b.fillRect(260,49,2,2.4);b.fillRect(269,49,2,2.4);
    }),
    rods:()=>shade('rods',470,150,(b,p,l)=>{
      l('M0 118H470M0 146H470',6);l('M0 115H470',1.2,inkRim);for(let x=12;x<470;x+=30)l('M'+x+' 118V146',2.6);
      for(let j=0;j<4;j++){
        const x=60+j*112;
        // Flat caps, turned collars and patience.
        p('M'+(x-17)+' 150q-5 -40 7 -52q10 -7 22 0q12 14 8 52z');b.beginPath();b.fillStyle=ink();b.arc(x+1,86,9.5,0,7);b.fill();
        p('M'+(x-11)+' 83q9 -13 23 -3l8 2v3z');l('M'+(x-8)+' 77q8 -7 17 0',1.3,inkRim);
        l('M'+(x+13)+' 116L'+(x+66)+' '+(24+j%2*14),2);l('M'+(x+66)+' '+(24+j%2*14)+'L'+(x+76)+' 150',.7,'#6f8fb4');
      }
    }),
    wire:()=>shade('wire',960,86,(b,p,l)=>{
      l('M0 10Q480 92 960 10',3.4);l('M0 26Q480 74 960 22',2);l('M0 9Q480 91 960 9',.9,inkRim);
      for(let j=0;j<6;j++){
        const u=.34+j*.035+(j>3?.05:0),x=960*u,y=10+164*u*(1-u)-1;
        p('M'+(x-7)+' '+y+'q1 -13 8 -14q4 -7 8 -3l5 2l-5 1q1 9 -7 14l-10 6z');
      }
    }),
    tram:()=>shade('tram',960,70,(b,p,l)=>{
      l('M0 14H960',3);l('M0 38Q240 24 480 38T960 38',2.6);for(let x=40;x<960;x+=80)l('M'+x+' 14V'+(31+6*sin(x)),1.4);
      p('M452 4h56v16h-56z');l('M452 4h56',1.3,inkRim);
    }),
    lamps:()=>shade('lamps',960,150,(b,p,l)=>{
      l('M0 6Q480 96 960 6',2.8);
      for(let j=1;j<8;j++){
        const u=j/8,x=960*u,y=6+180*u*(1-u),r=13+4*(j%3);
        l('M'+x+' '+y+'v14',1.6);
        const hot=['#e2602c','#e89a3c','#c23a3a'][j%3],cy=y+14+r;
        const g=b.createRadialGradient(x,cy,0,x,cy,r*1.15);g.addColorStop(0,hot);g.addColorStop(.45,mix(hot,'#1a0a18',.55));g.addColorStop(1,'#120a18');
        b.fillStyle=g;b.beginPath();b.ellipse(x,cy,r*.86,r*1.15,0,0,7);b.fill();
        for(const q of [.3,.62,.86]){b.strokeStyle='#0a0714';b.lineWidth=1.1;b.beginPath();b.ellipse(x,cy,r*q,r*1.15,0,0,7);b.stroke()}
        for(const q of [-.6,0,.6])l('M'+(x-r*.7)+' '+(cy+q*r)+'h'+r*1.4,.9);
        p('M'+(x-6)+' '+(y+12)+'h12v5h-12zM'+(x-5)+' '+(y+13+r*2)+'h10l-5 14z');
      }
    }),
    vines:()=>shade('vines',620,170,(b,p,l)=>{
      l('M0 6Q310 44 620 4',4);
      for(let j=0;j<26;j++){
        const x=12+j*24,y=6+70*(x/620)*(1-x/620),n=5+floor(random(j+90)*11);
        for(let q=0;q<n;q++){b.fillStyle=q%3?'#120d2a':'#33204f';b.beginPath();b.ellipse(x+5*sin(q*1.7+j),y+q*8.6,8*(1-q/(n+3)),5.4,0,0,7);b.fill()}
      }
    }),
    ropes:()=>shade('ropes',960,120,(b,p,l)=>{
      l('M0 4Q300 70 640 12T960 30',5);l('M0 2Q300 68 640 10',1.2,inkRim);
      for(const x of [190,430,770]){l('M'+x+' 30V74',2);
        // Ship's lantern: caged glass, hot wick, warm spill on the cap.
        const g=b.createRadialGradient(x,90,0,x,90,34);g.addColorStop(0,'#ffb65cb0');g.addColorStop(1,'#ff8a3000');b.fillStyle=g;b.fillRect(x-36,54,72,66);
        const h=b.createRadialGradient(x,92,1,x,90,17);h.addColorStop(0,'#fff0c0');h.addColorStop(.35,'#f0a044');h.addColorStop(1,'#6a2c22');
        b.fillStyle=h;b.beginPath();b.roundRect(x-12,78,24,26,7);b.fill();
        p('M'+(x-15)+' 79q4 -11 15 -12q11 1 15 12zM'+(x-13)+' 103h26l-4 6h-18z');
        l('M'+(x-6)+' 79V104M'+(x+6)+' 79V104M'+(x-13)+' 91h26',1.3);l('M'+(x-13)+' 77.5q5 -8 13 -9',1.2,inkRim)}
    }),
    pole:()=>shade('pole',150,760,(b,p,l)=>{
      p('M66 0H84L88 760H62Z');l('M67 0L64 760',1.6,inkRim);
      p('M55 120h40v12h-40zM57 430h36v10h-36z');l('M75 128Q30 122 20 168M75 60H146',5);
      p('M6 166h28l-5 30h-18z');
      p('M92 250h46v66h-46z');b.fillStyle='#1b3b58';b.fillRect(96,254,38,58);
    },2.2)
  };
  const signs=[['SİMİT','ÇAY'],['BAHARAT','LOKUM'],['PERON 7','TCDD'],['GEÇİŞ','HGS'],['ECZANE','CAM'],['BALIK','İSKELE'],['VAPUR','05:47']];
  function shopSign(i,k){
    const tint=looks[i].neon[k?1:0],word=signs[i][k];
    return shade('tabela-'+i+k,196,166,(b,p,l)=>{
      l('M58 0V40M138 0V40M30 40H166',3.4);l('M57 0V40M137 0V40',1,inkRim);
      l('M166 46q16 6 10 30t6 46',2.4);l('M160 46q12 10 8 34',1.6);
      const g=b.createLinearGradient(14,42,40,122);g.addColorStop(0,mix(looks[i].wash,looks[i].haze,.42));g.addColorStop(.4,mix(looks[i].wash,'#03050d',.3));g.addColorStop(1,mix(looks[i].wash,'#03050d',.6));
      b.fillStyle=g;b.fill(new Path2D('M20 42H172L180 50V112L172 120H20L12 112V50Z'));
      l('M20 42H172L180 50V112L172 120H20L12 112V50Z',2.2,'#6e4a36');l('M22 43.5H170',1,inkRim);
      b.fillStyle='#04060e';b.globalAlpha=.6;b.fillRect(20,52,152,60);b.globalAlpha=1;
      for(const [x,y] of [[19,49],[173,49],[19,113],[173,113]]){b.fillStyle='#a4714a';b.beginPath();b.arc(x,y,1.9,0,7);b.fill()}
      // A wet tube: wide bleed, hot core, a stain of colour on the frame.
      b.textAlign='center';b.lineJoin='round';b.font='800 32px "Trebuchet MS",system-ui';
      const f=min(1,132/b.measureText(word).width);
      b.save();b.translate(96,93);b.scale(f,1);b.strokeStyle=tint;
      for(const [w,a] of [[15,.10],[9,.16],[4,.3]]){b.lineWidth=w;b.globalAlpha=a;b.strokeText(word,0,0)}
      b.globalAlpha=1;b.fillStyle=tint;b.fillText(word,0,0);b.lineWidth=.9;b.strokeStyle='#fff6e6';b.globalAlpha=.7;b.strokeText(word,0,0);b.restore();
      b.globalAlpha=.8;b.fillStyle=looks[i].neon[k?0:1];b.fillRect(26,105,140,1.8);b.globalAlpha=.2;b.fillRect(20,102,152,7);
      b.globalAlpha=.5;for(let j=0;j<9;j++){b.fillStyle=j%2?tint:rim();b.fillRect(24+j*17,121,1,4+17*random(j+i))}
      b.globalAlpha=1;
    },.7);
  }
  // [low strips, high strips] per street.
  const sets=[
    [['rail','pots','roof'],['wire','tram']],[['pots','roof','pots'],['lamps','lamps']],[['roof','rail','roof'],['tram','wire']],
    [['rail','rods','rail'],['wire','ropes']],[['pots','rail','roof'],['wire','lamps']],[['rods','rail','rods'],['ropes','wire']],[['rail','rods','pots'],['ropes','lamps']]
  ];
  const quiet=new WeakMap();
  function front(ctx,s,cam,t,rise){
    const i=s.index;
    if(i>6||!kit.wet()||!s.p)return;
    const p=s.p,z=p.frameScale||1,tt=calm()?1:t;
    const end=s.level.link?.start??s.level.width;
    if(cam< -200||cam>end-700)return;
    // A duel clears the stage.
    const old=quiet.get(s)||{q:1,at:s.time},duel=s.lockX!=null||s.boss&&s.boss.hp>0&&abs(s.boss.x-p.x)<1100;let q=old.q+((duel?0:1)-old.q)*(1-Math.exp(-max(0,s.time-old.at)*(duel?9:3)));quiet.set(s,{q,at:s.time});
    // Nearby awnings clear the promenade gradually. A chamber exit must
    // never paste a whole foreground sign into the sky in a single frame.
    q*=ease((cam+200)/200)*ease((end-700-cam)/460);
    if(q<.03)return;
    const feet=(p.y+(p.frameLift||0))*z,px=640+(p.x-cam-640)*z;
    const [low,high]=sets[i];tone=i;
    ctx.save();
    // Low: sinks with the street as the ronin climbs.
    const lowY=720+max(0,rise)*1.35;
    if(lowY<860&&rise>-60){
      const step=1180,par=1.36,o=cam*par;
      for(let j=floor((o-560)/step);j*step-o<1330;j++){
        if(j<0||random(j*5+i*31)<.24)continue;
        const art=dressing[low[wrap(j,3)]](),w=art.width/1.5,h=art.height/1.5;
        const x=j*step+random(j+i*7)*420-o,k=1.08;
        if(x>1300||x+w*k< -20)continue;
        const top=lowY-h*k*.62;
        const near=feet>top-10?ease((abs(px-(x+w*k/2))-w*k*.5)/150):1;
        ctx.globalAlpha=q*(.2+.76*near)*ease((rise+60)/60);
        ctx.drawImage(art,x,top,w*k,h*k);
      }
    }
    // High: one wire, sign or vine for every storey, so a climb passes them.
    for(let row=0;row<4;row++){
      const step=1420+row*160,par=1.24,o=cam*par+row*530;
      const y=-14-row*470+rise*1.24;
      if(y>740||y< -170)continue;
      for(let j=floor((o-1000)/step);j*step-o<1300;j++){
        const r=random(j*11+i*19+row*53);if(r<.2||j<0)continue;
        const sign=r>.66,art=sign?shopSign(i,j&1):dressing[high[wrap(j+row,2)]]();
        const w=art.width/1.5,h=art.height/1.5,x=j*step+random(j+row)*330-o;
        if(x>1300||x+w< -20)continue;
        const hy=y+h*.5,py=feet-70,hit=ease((abs(py-hy)-h*.5-50)/90),side=ease((abs(px-x-w/2)-w*.5)/130);
        ctx.globalAlpha=q*(.16+.76*max(hit,side))*(1-.62*ease((y-70)/150))*(sign&&y<96?ease((x-250)/110)*ease((1090-x-w)/90):1)*(sign&&wrap(tt+j*2.3,9)>8.7&&sin(tt*50)>0?.55:1);
        if(sign){ctx.save();ctx.translate(x+w/2,y);ctx.rotate(.028*sin(tt*1.1+j));ctx.drawImage(art,-w/2,0,w,h);ctx.restore()}
        else ctx.drawImage(art,x,y+2*sin(tt*.8+j),w,h);
      }
    }
    // A mast wipes past the lens. Thin, quick, and seldom.
    const step=4300,o=cam*1.62;
    for(let j=floor((o-160)/step);j*step-o<1300;j++){
      if(j<0)continue;
      const x=j*step+900+random(j+i*3)*900-o;
      if(x< -160||x>1290)continue;
      // Only at a run: standing still, a blurred mast would read as a seam.
      const go=ease((abs(p.vx||0)-120)/160);if(go<=0)continue;
      ctx.globalAlpha=q*go*(.12+.38*ease((abs(px-x-36)-40)/160));
      ctx.drawImage(dressing.pole(),x,-30+max(-20,rise*.3),72,780);
    }
    ctx.restore();
  }
  const near=r=>r>0?climb(r)*.52:r*.2;
  // Looking down past the last deck: wet street light far below.
  function deep(i,rise){
    if(rise>-40)return;
    const look=looks[i],k=ease((-rise-40)/200);
    bg.globalAlpha=.86*k;
    bg.drawImage(cutout('deep-'+i,8,128,c=>{
      const g=c.createLinearGradient(0,0,0,128);
      g.addColorStop(0,look.wash+'00');g.addColorStop(.6,look.wash+'c0');g.addColorStop(1,look.wash);
      c.fillStyle=g;c.fillRect(0,0,8,128);
    },1),0,520,1280,200);bg.globalAlpha=1;
  }
  // Painted buildings of the quarter, close enough to walk past: name, place
  // on the street, depth, waterline over the shore's own, height on screen.
  const places=[
    [['near-bridge',.13,.3,122,236],['near-pier',.62,.34,96,250]],
    [['near-pier',.3,.36,104,262]],
    [['near-haydarpasa',.3,.33,92,345],['near-pier',.88,.36,100,235]],
    [['near-pier',.8,.34,96,232]],
    [['near-pier',.52,.36,100,248]],
    [['near-pier',.3,.36,104,262]],
    []
  ];
  // One treatment for every monument: the street's air over the stone, a
  // broken reflection under it and mist across the join.
  function stone(name,i,h){
    // The bridge tiles: two spans, so its ends stay far apart.
    const low=name==='near-bridge',im=images[name],one=Math.round(h*im.naturalWidth/im.naturalHeight),w=low?one*2:one,look=looks[i];
    return cutout('stone-'+name+i+'-'+h,w,h,c=>{
      for(let x=0;x<w;x+=one)c.drawImage(im,x,0,one,h);
      c.globalCompositeOperation='source-atop';
      let g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,look.wash+(low?'40':'9c'));g.addColorStop(.5,look.wash+(low?'20':'62'));g.addColorStop(1,look.wash+(low?'60':'8c'));
      c.fillStyle=g;c.fillRect(0,0,w,h);
      g=c.createLinearGradient(0,0,0,h);g.addColorStop(.3,look.haze+'00');g.addColorStop(1,look.haze+'3a');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      c.globalCompositeOperation='destination-out';
      g=c.createLinearGradient(0,h*.955,0,h);g.addColorStop(0,'#0000');g.addColorStop(1,'#000b');
      c.fillStyle=g;c.fillRect(0,h*.95,w,h*.05+1);
      // The painted quay runs out into the air instead of ending in a cut.
      for(const d of [0,1]){
        g=c.createLinearGradient(d?w:0,0,d?w*.86:w*.14,0);g.addColorStop(0,'#000');g.addColorStop(.3,'#000a');g.addColorStop(1,'#0000');
        c.fillStyle=g;c.fillRect(d?w*.86:0,low?0:h*.42,w*.14,h);
      }
    },1.6);
  }
  // A lone bank of mist has to end somewhere: it thins out to the sides.
  const thinned=sheet=>cutout('mist-soft',sheet.width,sheet.height,c=>{
    c.drawImage(sheet,0,0,sheet.width,sheet.height);c.globalCompositeOperation='destination-in';
    const g=c.createLinearGradient(0,0,sheet.width,0);
    g.addColorStop(0,'#0000');g.addColorStop(.26,'#000');g.addColorStop(.74,'#000');g.addColorStop(1,'#0000');
    c.fillStyle=g;c.fillRect(0,0,sheet.width,sheet.height);
  },1);
  function monument(name,i,x,foot,h,t,sheet){
    const art=stone(name,i,h),w=art.width/1.6;
    if(x+w/2<-60||x-w/2>1340||foot-h>720)return;
    const left=x-w/2;
    if(foot<720){
      for(let j=0;j<18;j++){
        const u=j/18,sy=art.height*(1-(u+.055)*.86);
        bg.globalAlpha=.46*(1-u)*(1-u*.35);
        bg.drawImage(art,0,sy,art.width,art.height*.05,left+sin(t*2.1+j*1.3)*(.7+j*.36),foot-2+j*h*.032,w,h*.034+1);
      }
      bg.globalCompositeOperation='lighter';
      for(let j=0;j<6;j++){bg.globalAlpha=.34;bg.drawImage(scintillation(j===4?'ice':'gold'),left+w*(.13+.145*j)-20+sin(t*1.7+j)*2,foot-3,40,h*.4)}
      bg.globalCompositeOperation='source-over';
    }
    bg.globalAlpha=1;bg.drawImage(art,left,foot-h,w,h);
    if(sheet){sheet=thinned(sheet);const thin=name==='near-bridge';bg.globalAlpha=thin?.42:.75;bg.drawImage(sheet,left-w*.2+9*sin(t*.3),foot-(thin?16:h*.13+22),w*1.4,thin?54:h*.18+58);bg.globalAlpha=1}
  }
  // Where a street turns a corner and another shore opens.
  const second={
    0:{cut:.27,art:'far-bosphorus',line:.655,zoom:[1.12,1.42]},
    1:{cut:.52,art:'coast6',line:.599,zoom:[1.34,1.12]},
    2:{cut:.5,art:'far-harbor',line:.7,zoom:[1.08,1.26]},
    5:{cut:.54,art:'coast3',line:.66,zoom:[1.02,1.3]}
  };
  function fogbank(i,cam,t,y,k,sheet){
    const a=sin(PI*k),tt=calm()?0:t;
    for(let j=0;j<5;j++){
      const w=1500-j*120,o=-wrap(tt*(j%2?-14:11)+cam*(.12+.05*j)+j*377,w);
      bg.globalAlpha=min(1,a*1.15)*(.95-.08*j);
      for(let x=o;x<1280;x+=w)bg.drawImage(sheet,x,y-330+j*62,w,250);
    }
    bg.globalAlpha=1;
  }
  // Rain Street climbs a real tower. The deck and masonry belong to the
  // street; the gallery and the lead cone close it from behind.
  function crown(s,left,right,t){
    if(s.index!==0||!has('near-galata'))return;
    const b=s.level.platforms.find(p=>p.kind==='tower'&&p.w>300);
    if(!b||b.x>right+200||b.x+b.w<left-200)return;
    const im=images['near-galata'],k=(b.w+18)/474,w=im.naturalWidth*k,h=im.naturalHeight*k;
    const x=b.x+b.w/2-w*.501,y=b.y-900*k;
    bg.drawImage(im,x,y,w,h);
    bg.save();bg.globalCompositeOperation='lighter';
    for(let j=0;j<5;j++)glow(bg,b.x+b.w*(.12+.19*j),y+745*k,70,'#ff9a35',.3+.05*sin(t*1.7+j*2));
    glow(bg,x+w*.5,y+6,46,'#ffd58a',.5+.2*sin(t*1.3));bg.restore();
  }
  const has=name=>images[name]?.naturalWidth>0;
  function landmarks(i,cam,n,t,rise,sea,sheet){
    for(const [name,pos,par,base,h] of places[i]){
      if(!has(name))continue;
      const x=640+(pos*n-cam)*par;
      if(x< -700||x>1980)continue;
      monument(name,i,x,sea+base+depth(rise,par-.27),h,t,sheet);
    }
  }
  function prime(i,sight){
    if(i>6)return [];
    const dress=f=>()=>{tone=i;f()};
    const look=looks[i],list=[()=>towers(i,0),()=>towers(i,1)];
    // The first near monument is visible before the player leaves the arcade.
    if(sight&&has('near-'+sight[0]))list.push(()=>stone('near-'+sight[0],i,sight[2]));
    list.push(()=>rainSheet(0),()=>rainSheet(1),()=>droneArt(0),()=>droneArt(1),()=>droneArt(2));
    boards[i].forEach((q,j)=>list.push(()=>board(q,look.neon[j%3],look.neon[(j+1)%3])));
    for(const k of new Set([...sets[i][0],...sets[i][1],'pole']))list.push(dress(dressing[k]));
    for(const q of places[i])if(has(q[0]))list.push(()=>stone(q[0],i,q[4]));
    list.push(dress(()=>shopSign(i,0)),dress(()=>shopSign(i,1)));
    return list;
  }
  return window.RainBoroughsLive={looks,sky,far,drones,windows,bridgeRoad,veil,surfaceFog,front,prime,strike,seaDrop,climb,depth,near,deep,landmarks,monument,has,second,fogbank,crown};
};
