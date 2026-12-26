/* Mina's signal. One living encounter in the middle of each street.
   A recovered name thins the next ambush, mends a wound, or buys an extra life
   from the captain at the end of the street.
   No blocking panel, no new key and no mid-street respawn. */
(() => {
 'use strict';
 const {min,max,abs,round,sin,cos,PI,hypot}=Math,ta=PI*2;
 const clamp=(x,a=0,b=1)=>min(b,max(a,x));
 const stages=[
  [9065,'snare','The lamplighter','Cut the red tether','attack',1],
  [10673,'relay','Paper chase','Dash through the lanterns','dash',3],
  [11093,'switch','Borrowed current','Charge both coils with arrows','bow',2],
  [8657,'turn','Return to sender','Reflect the toll shot','parry',1],
  [11499,'mirror','One true flower','Strike the glass that blooms','attack',1],
  [10060,'catch','Man overboard','Catch the falling paper boats',null,2],
  [5454,'echo','A familiar rhythm','Parry when the bells meet','parry',2],
  [12099,'shroud','The lost diver','Dash through the searchlight','dash',1],
  [6254,'drum','Ivory drums','Drop onto the two war drums','jump',2],
  [9491,'silk','The weaver','Sever the high silk in the air','attack',2],
  [14371,'koi','Gold among the reeds','Shoot the leaping golden fish','bow',1],
  [16371,'order','A stolen carriage','Cross the switches in order',null,3],
  [12650,'hammer','Break the mould','Parry the falling pistons','parry',2],
  [8443,'name','The last name','Cut the shell, then fire inside','attack',2],
  [0,'snare','The unmarked list','Cut the clerk’s red tether','attack',1],
  [0,'silk','The tulip pattern','Cut the two silk knots in the air','attack',2],
  [0,'switch','Below the waterline','Shoot both valves before the cabin floods','bow',2],
  [0,'echo','The missing tape','Parry as the sound waves meet','parry',2],
  [0,'mirror','The courier’s file','Strike the blooming pane to free the courier','attack',1],
  [0,'turn','A buried blade','Reflect the pulse back into the lock','parry',1],
  [0,'catch','The first crossing','Catch the two paper boats',null,2]
 ];
 function create(s,run){
    const [edge,kind,title,hint,key,total]=stages[s.index];
    const b=s.level.works?.stage||s.level.platforms.find(x=>x.x===edge&&!x.thin);
    if(!b)return;
    const id=s.level.id+'-rescue';
    const done=run.ids.includes(id);
    const a=s.signal={id,kind,title,hint,key,total,x:b.x+95,y:b.y,w:b.w-190,age:0,hits:0,mark:-1,done,visible:false,off:0,
      t:0,start:-1,cut:-1,swing:-1,last:0,switches:[],lastParry:-5,positions:[],spawn:-1,claimed:false};
    if(done)a.hits=total;
    else if(s.index===16)a.flood={left:0,reset:-9,clock:{label:'CABIN FLOOD',until:0,span:8}};
    return a;
 }
 // A lantern retry carries the unused protection. An already spent
 // ward cannot be collected again by dying or reopening a street.
 function retry(s,old){
   const a=s.signal,prior=old?.signal;
   if(a?.done&&a.id===prior?.id&&prior.claimed)a.claimed=true;
 }
 // Only the first valve starts the pump. Time runs while the cabin is
 // playable. A flooded chamber vents and can be tried again immediately.
 function pressure(s,a,dt){
   const f=a.flood;
   if(!f)return;
   if(a.visible&&a.hits===1&&!a.done){
     f.left=max(0,f.left-dt);
     if(f.left>1e-7){
       f.clock.until=s.time+f.left;
       if(!s.countdown||s.countdown===f.clock||s.countdown.until<=s.time)s.countdown=f.clock;
       return;
     }
     a.hits=0;a.switches.length=0;a.flash=null;
     f.left=0;f.reset=a.t;
   }
   if(s.countdown===f.clock)s.countdown=null;
 }
 function clear(s,a){
   if(a.done)return;
   a.done=true;a.won=s.time;a.visible=false;
   if(a.flood)pressure(s,a,0);
   const p=s.p;
   // Word gets round: one wave of the next ambush never turns up.
   let thinned=false;
   if(s.level.bossKind)a.claimed=true;
   else if(!(thinned=RainArena.mercy(s)))RainSim.kit.heal(s,p.x,p.y-100);
   p.energy=p.maxEnergy;p.regenWait=0;
   s.emit('nameSaved',{id:a.id,x:p.x,y:p.y-100,thinned,title:a.title,ward:a.claimed});
 }
 function point(s,a,i,x,y){
   if(a.done||a.switches[i]||a.off>s.time)return false;
   a.hits++;a.switches[i]=true;a.flash=s.time;a.litX=x;a.litY=y;
   if(a.flood&&a.hits===1){
     a.flood.left=a.flood.clock.span;a.flood.reset=-9;
     pressure(s,a,0);
   }
   s.emit('bell',{x,y,face:s.p.face});
   if(a.hits>=a.total)clear(s,a);
   return true
 }
 function event(s,k,d){
   const a=s?.signal;
   if(!a)return;
   const p=s.p;
   if(k==='hurt'&&d.lethal&&a.claimed&&s.boss){
      a.claimed=false;a.savedAt=s.time;p.hp=1;p.invulnerable=2;p.energy=p.maxEnergy;
      s.emit('lastFerry',{x:p.x,y:p.y-90});return true
   }
 }
 function targets(a){
   const {kind,x,y,t,w}=a;
   if(kind==='snare')return [[x+w*.77,y-91]];
   if(kind==='mirror'||kind==='order'||kind==='relay')return [.11,.5,.89].map(u=>[x+w*u,y-86]);
   if(kind==='switch'||kind==='silk'||kind==='drum')return [.19,.81].map((u,i)=>[x+w*u,kind==='drum'?y-6:
     kind==='silk'?y-231-18*cos(2*t+i*PI):y-(i?238:169)]);
   if(kind==='koi')return [[x+w*(.55+.27*sin(t*1.7)),y-70-198*abs(sin(t*1.68))]];
   if(kind==='catch')return [.21,.77].map((u,i)=>[x+w*u+sin(t*2+i)*40,y-310+248*((t*.39+i*.5)%1)]);
   if(kind==='shroud')return [[x+w*(.58+.21*sin(t*2)),y-78]];
   if(kind==='name')return [[x+w*.56,y-(a.hits?246:108)]];
   if(kind==='turn')return [[x+w*.84,y-94]];
   return [[x+w*.55,y-103]];
 }
 function practice(s,a,p,dt){
   const [tx,ty]=a.positions[0],clock=a.kind==='echo',returner=a.kind==='turn';
   if(a.beat==null&&abs(p.x-tx)<(returner?a.w*.85:361)){
     a.beat=a.t;a.struck=false;
     a.lane=returner?tx:(clock?tx:p.x);
   }
   if(a.beat==null)return;
   const span=returner?1.65:clock?1.34:1.08;
   const f=(a.t-a.beat)/span;
   a.phase=f;
   const x=returner?tx-f*a.w*.87:a.lane;
   a.orb=x;
   const near=abs(x-p.x)<(clock?215:returner?68:103)&&abs(p.y-a.y)<160;
   if(near&&(returner?f>.08&&f<1:f>=.86&&f<=1.16)&&!a.struck){
      if(p.action==='parry'&&s.time-a.lastParry>.36){
         a.lastParry=s.time;a.struck=true;point(s,a,a.hits,x,ty)
      }else if(!returner&&f>1.07)a.struck=true;
   }
   if(f>1.32){a.beat=null;a.phase=-1}
 }
 function update(s,dt){
   const a=s.signal,p=s.p;
   if(!a||s.done||p.hp<=0||a.done)return;
   const {x,y,w,kind}=a;
   const near=s.lockX==null&&p.x>x-525&&p.x<x+w+460&&!s.machine?.active&&abs(p.y-y)<456;
   a.inFrame=p.x>x-1200&&p.x<x+w+1020;
   if(!near&&a.inFrame){a.t+=dt;a.positions=targets(a)}
   a.visible=near;
   if(a.flood)pressure(s,a,dt);
   if(!near){a.beat=null;a.phase=-1;return}
   a.t+=dt;
   a.positions=targets(a);
   if(kind==='turn'||kind==='hammer'||kind==='echo'){practice(s,a,p,dt);return}
   if(kind==='mirror')a.mark=[1,2,0,2][Math.floor(a.t/2.35)%4];
   for(const [i,[tx,ty]] of a.positions.entries()){
     const dir=(tx-p.x)*p.face,dist=abs(tx-p.x);
     if(a.switches[i]&&kind!=='name'||a.done)continue;
     const hit=(n=i)=>point(s,a,n,tx,ty);
     if(kind==='relay'||kind==='shroud'){
       if(p.action==='dash'&&dist<=65&&abs(ty-p.y+80)<96)hit();
     }else if(kind==='order'){
       if(p.ground&&abs(p.y-y)<22&&dist<66){
         const order=[0,2,1];
         if(i===order[a.hits])hit()
       }
     }else if(kind==='catch'){
       if(dist<59&&ty<p.y+14&&ty>p.y-153)hit()
     }else if(kind==='drum'){
       if((p.vy>80||p.landTime<.08)&&dist<87&&abs(p.y-y)<25&&hit()){
         p.airJump=true;p.airDash=true;
         p.vy=-746;p.ground=false;p.surface=null;p.jumpTime=0;p.liftScale=1;p.secondJump=false;
       }
     }else if(kind==='switch'||kind==='koi'||kind==='name'&&a.hits===1){
       for(const q of s.shots){
         if(q.kind!=='arrow'||q.life<=0||!q.friendly)continue;
         if(hypot(q.x-tx,q.y-ty)<=47&&hit(kind==='name'?1:i)){q.life=0;break}
       }
     }else if(p.action==='attack'&&p.progress>=.24&&p.progress<=.78&&a.swing!==p.swingId&&dir>=-54&&dir<164&&abs(ty-p.y+93)<100){
       if(kind==='silk'&&p.ground)continue;
       a.swing=p.swingId;
       if(kind==='mirror'&&i!==a.mark){
          if(s.index===18)a.wrong=i;
          a.off=s.time+.33;s.emit('guard',{x:tx,y:ty,face:p.face});
       }else hit();
     }
   }
 }
 // Resolve the visible name target for keyboard and neutral-stick shots.
 // Leaving the cursor or stick aimed explicitly always wins.
 function armed(a){return a.kind==='switch'||a.kind==='koi'||a.kind==='name'&&a.hits===1}
 function focus(s,a){
    const p=s.p;
    let dist=711,n=-1;
    for(let i=0;i<a.positions.length;i++){
       const [x]=a.positions[i],d=abs(x-p.x);
       if((!a.switches[i]||a.kind==='name')&&d<dist){dist=d;n=i}
    }
    return n
 }
 function prepare(s,keys){
    const a=s.signal,p=s.p;
    if(!a||a.done||!a.visible||!keys.bow||Number.isFinite(keys.aim)||!armed(a))return;
    if(!keys.up&&s.enemies.some(e=>e.hp>0&&abs(e.x-p.x)<275))return;
    const n=focus(s,a);
    if(n===-1)return;
    let [x,y]=a.positions[n];
    const px=p.x+clamp(p.vx,-210,210)*.094,py=p.y-114+clamp(p.vy,-650,430)*.067;
    // Estimate the fish's arc at contact, including the bow's draw time.
    if(a.kind==='koi'){
      for(let i=0;i<4;i++){
        const t=a.t+.102+max(0,hypot(x-px,y-py)-63)/1050;
        x=a.x+a.w*(.55+.27*sin(t*1.7));y=a.y-70-198*abs(sin(t*1.68))
      }
    }
    keys.aim=Math.atan2(y-py,x-px)
 }
 // Enamel, hammered copper, indigo porcelain and paper.
 const ink='#100f20',navy='#162337',gold='#e2a254',bone='#ffe1a2',mint='#89fff0',red='#f13e27';
 function path(c,d,fill,stroke=ink,w=2){
   const p=new Path2D(d);
   if(fill){c.fillStyle=fill;c.fill(p)}
   if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}
 }
 function ring(c,x,y,r,fill,stroke=ink,w=2){
   c.beginPath();c.arc(x,y,r,0,ta);
   if(fill){c.fillStyle=fill;c.fill()}
   if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
 }
 function thread(c,x,y,v,u,col,sw=1.4){
   c.beginPath();c.moveTo(x,y);c.lineTo(v,u);c.strokeStyle=col;c.lineWidth=sw;c.stroke()
 }
 function light(c,x,y,r,color){
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,color+'9a');g.addColorStop(.47,color+'2f');g.addColorStop(1,color+'00');
   c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 function boat(c,x,y,f=1,t=0){
   c.save();c.translate(x,y);c.rotate(.12*sin(2*t));c.scale(f,f);
   light(c,0,0,68,'#fa792a');
   path(c,'M-23 2L0 -30L21 4Z',bone);
   path(c,'M0 -29L3 3L22 7Z','#d87639',null);
   path(c,'M-46 -11L0 4L46 -11L26 17L-26 17Z','#ffedc1');
   path(c,'M-45 -10L27 17H-26Z','#df9354',null);
   path(c,'M-26 17L0 4L29 16Z','#964138',null);
   thread(c,2,3,43,-10,'#fff9dc',2.5);
   thread(c,-21,14,21,14,bone,1.4);
   ring(c,0,6,5,red,bone,1);
   c.restore()
 }
 // Street fittings share the bridge's brushed gunmetal, enamel and riveted brass.
 function pin(c,x,y,r=3){
   ring(c,x,y,r,navy,ink,1.3); ring(c,x-.6,y-.5,r*.62,'#eba866',null);
   thread(c,x-r*.4,y-.9,x+r*.15,y-1.1,bone,.8)
 }
 function metal(c,l,r,hot=false){
   const g=c.createLinearGradient(l,0,r,1);
   const a=hot?['#3b1a1c','#9c4229','#fece82','#884126','#522032','#df9044','#3a1d25']:
     ['#171329','#4a5260','#c6abb0','#55566a','#262039','#7c7480','#151429'];
   a.forEach((v,i)=>g.addColorStop([0,.1,.23,.36,.75,.92,1][i],v));return g;
 }
 function socket(c,x,y,w,hot){
   c.save();c.translate(x,y);c.scale(w/40,1);
   path(c,'M-43 2L-42 -6L-36 -8L-24 -24H24L36 -8L42 -6L43 2Z',metal(c,-40,40,hot));
   path(c,'M-28 -20L-22 -27L21 -27L28 -20Z',navy);
   thread(c,-36,-8,36,-8,ink,4);
   thread(c,-30,-9,30,-9,hot?mint:gold,1.7);
   for(const dx of [-33,-17,17,33])pin(c,dx,-4,2.8);
   c.restore()
 }
 function standard(c,h,lit){
   path(c,'M-17 '+h+'L-11 41L-16 33V9H16V33L11 41L17 '+h+'Z',metal(c,-15,15));
   const col=lit?mint:gold;
   for(let y=53;y<h-12;y+=38){
     path(c,'M-14 '+y+'l5 -6h18l5 6l1 8h-30Z','#3b2834');
     thread(c,-13,y+1,13,y+1,col,1.5);pin(c,0,y+3);
     thread(c,-6,y+14,-6,min(y+29,h-11),'#baa18b',1.5)
   }
   socket(c,0,h,37,lit)
 }
 function cable(c,x,y,cap=true){
   thread(c,x,-740,x,y,ink,3.6);
   thread(c,x+1,-740,x+1,y,'#b8967cc0',1.1);
   if(cap){
     path(c,'M'+(x-4)+' '+(y-17)+'h8l2 13h-12Z',gold,ink,1.25);
     ring(c,x,y,5,ink,gold,1.4)
   }
 }
 function relayLine(c,a,t){
   // Cable is fixed at both ends. Each hook pivots from the actual catenary.
   const y=a.y-279,x0=a.positions[0][0]-135,x1=a.positions[2][0]+135,l=x1-x0;
   const yAt=u=>y+124*u*(1-u);
   for(const x of [x0,x1]){
      cable(c,x,y);
      ring(c,x,y,8,navy,gold,2);pin(c,x,y,4)
   }
   for(let i=0;i<2;i++){
     c.beginPath();c.moveTo(x0,y-i*2);c.quadraticCurveTo((x0+x1)*.5,y+62-i*2,x1,y-i*2);
     c.lineWidth=i?1.4:4;c.strokeStyle=i?'#98614d':ink;c.stroke()
   }
   for(let j=1;j<24;j++){
     const u=j/24,x=x0+l*u,yy=yAt(u);
     if(a.positions.some(([tx])=>abs(x-tx)<23))continue;
     const k=j%3===0;
     thread(c,x,yy,x,yy+(k?14:7),ink,2.4);
     if(k)light(c,x,yy+16,24,'#ff901e');
     ring(c,x,yy+(k?16:7),k?3.4:2,j%2?gold:bone,ink,1)
   }
   a.positions.forEach(([x,py],i)=>{
      const top=yAt((x-x0)/l),u=.08*sin(t*2-i),rise=sin(t*2+i)*8;
      const ex=x+49*sin(u),ey=py+rise-49*cos(u);
      for(const d of [-1,1]){
        thread(c,x+d*7,top,ex+d*1.5,ey,ink,3.2);
        thread(c,x+d*7+1,top,ex+d*1.5+1,ey,d<0?gold:'#b15838',1.1)
      }
      path(c,'M'+(x-10)+' '+(top-6)+'h20v10h-20Z',navy);
      pin(c,x-6,top,3.5);pin(c,x+6,top,3.5)
   })
 }
 function tether(c,t){
   const d=sin(t*2)*5;
   path(c,'M-63 90L-60 76L-49 70V-133L-60 -142L-57 -151H21L29 -146L21 -135H-31V73L-20 81V90Z',navy);
   path(c,'M-55 -148H20L8 -143H-54ZM-49 -131H-43V69L-49 72Z','#97623f',null);
   path(c,'M-42 -94L-3 -141H5L-42 -82Z','#794632');
   for(const y of [-123,-42,35,65])path(c,'M-52 '+y+'h23v7h-23Z',gold,ink,1.6);
   for(const x of [-43,4])ring(c,x,-143,3,bone);
   thread(c,0,-139,d,-26,ink,5);thread(c,0,-138,d,-26,'#ff6946',2.6);
   c.translate(d,0);
   ring(c,0,-34,11,red,ink,3);ring(c,0,-34,6,ink,bone,2);
   path(c,'M-37 -12L0 -30L36 -12L27 28L-29 28Z',navy);
   path(c,'M-39 -10L-13 -16L35 -8L34 0L-37 -1Z',gold);
   for(let i=-2;i<=2;i++)thread(c,i*14,-9,i*11,27,'#b07844',4);
   boat(c,0,9,.66,t);
   c.translate(-d,0);
 }
 function koi(c,t){
   const a=t*1.68;
   c.save();c.scale(cos(t*1.7)>0?1:-1,1);
   c.rotate(-Math.atan2(330*cos(a)*Math.sign(sin(a)),300*abs(cos(t*1.7))+.001));
   light(c,0,-2,81,'#ff9c2e');
   c.save();c.translate(-26,1);c.rotate(sin(t*13)*.38);
   path(c,'M4 -6Q-16 -22 -43 -18Q-17 -7 -26 18Q-1 15 5 2Z','#b93322',ink,1.6);
   path(c,'M0 -1Q-15 -13 -39 -17Q-19 -11 -16 -1Q-18 10 -25 16Q-7 6 0 -1Z','#f38528',null);
   c.restore();
   path(c,'M-22 -4Q-18 -26 -12 -27Q-9 -18 16 -22L22 -11M2 7L-19 24Q-8 24 14 8','#a53b29',ink,1.8);
   path(c,'M-39 0Q-9 -22 20 -16Q40 -10 43 1Q36 13 17 15Q-10 14 -39 0Z','#ffd678');
   path(c,'M-29 0Q-4 -21 26 -12Q11 -7 10 6Q-9 4 -29 0Z','#f45a21',null);
   path(c,'M-34 0Q11 12 40 4Q14 25 -34 0','#fff3c0',null);
   for(let j=0;j<3;j++)for(let i=0;i<4;i++){
     const x=-18-j*2+i*8,y=-6+j*5;
     c.beginPath();c.arc(x,y,4,-1,1);
     c.strokeStyle='#9c3322ac';c.lineWidth=1.24;c.stroke()
   }
   path(c,'M21 -15Q7 -3 20 14Q11 6 18 -5Z','#e77727',null);
   ring(c,29,-4,4,ink,bone,1.2);ring(c,30,-5,1.5,'white',null);
   path(c,'M38 4Q55 6 61 18M39 1Q52 3 58 -3',null,gold,1.3);
   c.restore();
   for(let i=1;i<=6;i++){
      const k=(i*.618+t*1.4)%1;
      c.globalAlpha=1-k;ring(c,cos(i*12.35+t)*56,11+k*80,1+i*.46,null,'#ccf6f9',1)
   }
 }
 function beam(c,t){
   const a=sin(t*2)*.35;c.save();
   cable(c,-a*230,-230);c.translate(-a*230,-205);
   c.rotate(-a);
   path(c,'M-16 8L-92 315Q0 350 92 315L16 8Z','#ffc97044',null);
   path(c,'M-3 10L-41 307Q0 314 41 307L3 10Z','#fff89428',null);
   light(c,0,14,84,'#ffd16a');
   path(c,'M-28 -16L-14 -30H14L28 -16L22 7H-22Z',navy);
   path(c,'M-22 10L-32 1H32L22 10Z',bone);
   for(const x of [-20,-7,6,19])thread(c,x,-12,x*.8,-21,gold,3);
   c.restore();
   path(c,'M-36 -5L-16 9L-36 23M-11 -5L9 9L-11 23M14 -5L34 9L14 23',null,bone,4);
 }
 function gong(c,a,x,y){
   const bell=a.kind==='echo',hammer=a.kind==='hammer',dx=(a.lane??x)-x;
   const f=max(0,a.phase||0);
   if(hammer){
     const j=clamp((f-.55)/.43);
     const drop=-260+272*j*j*(1-clamp((f-1)*3));
     c.save();c.translate(dx,drop);
     thread(c,0,-740,0,0,ink,23);thread(c,-3,-740,-3,0,'#64434a',13);thread(c,-9,-740,-9,0,gold,1.7);
     path(c,'M-38 -56L-21 -80H21L38 -56L40 -9H-40Z',metal(c,-38,38));
     for(let i=0;i<5;i++){
        path(c,'M-16 '+(-78-15*i)+'l-3 -4v-5h38v5l-3 4Z',metal(c,-19,19,true));
     }
     for(let j of [-1,1]){
       pin(c,18*j,-68,4);thread(c,33*j,-50,37*j,-17,gold,2);
       path(c,'M'+(j*38-6)+' -43h12v30h-12Z',metal(c,j*38-6,j*38+6,true));
     }
     path(c,'M-41 -53H41V-20H-41Z','#792a24');
     for(let i=-1;i<=1;i++)path(c,'M'+(i*23-8)+' -45l8 9l8 -9v7l-8 9l-8 -9Z',bone,ink,1);
     path(c,'M-52 -14H52V1H-52Z',metal(c,-52,52,true));
     for(let i=-4;i<=4;i++)pin(c,11*i,-7,3);
     thread(c,-49,1,49,1,bone,2.4);
     c.restore();
     if(!a.struck)thread(c,dx-63,101,dx+63,101,f>.76?mint:'#ff8549',4)
   }else if(bell){
     c.save();c.translate(0,-74);
     const amp=22+137*abs(cos(f*1.569));
     for(const dir of [-1,1]){
       const x=dir*amp;
       c.save();c.translate(x,-21*cos(f*PI));c.rotate(dir*.28*cos(f*PI));
       thread(c,0,-464,0,-39,ink,4);thread(c,1,-463,1,-39,gold);
       ring(c,0,-33,6,ink,bone);
       ring(c,0,22,6,gold);
       path(c,'M-24 20L-17 7Q-14 -31 0 -29Q14 -31 17 7L24 20Z','#944f2d');
       path(c,'M-13 -10Q0 -5 13 -10L15 1Q0 5 -15 1Z',navy);
       path(c,'M-18 8H18L24 18H-24Z',bone);
       thread(c,-8,-15,-10,5,bone,3);
       if(f>.77&&f<1.19)light(c,0,16,59,'#70eeff');c.restore()
     }
     c.restore()
   }else{
     path(c,'M-29 94L-18 77L-13 -3H13L18 77L29 94Z',navy);
     for(let i=0;i<4;i++)thread(c,-17,35+i*9,17,35+i*9,gold,2.5);
     ring(c,0,0,42,navy,gold,3);
     ring(c,0,0,31,'#853627',bone);
     path(c,'M-9 -21L-21 0L-9 21L-1 11H21V-11H-1Z',bone);
     if(a.phase>=0){
       const q=a.orb-x;
       thread(c,0,0,-a.w*.85,0,'#ffd08550');
       if(!a.struck){
         light(c,q,0,57,'#32ecff');thread(c,q,0,q+54,0,'#67cbe7',4);
         ring(c,q,0,11,mint,ink,2);ring(c,q-3,-2,5,'#fff3c8',null)
       }
     }
   }
   if(!a.struck&&a.phase>=0&&a.kind!=='turn'){
     const r=27+min(80,abs(1-f)*90);
     ring(c,dx,0,r,null,f>.84&&f<1.15?mint:bone,2);
     ring(c,dx,0,24,'#1022368f',mint,2);
   }
 }
 function silk(c,t,lit,i,y){
   const k=sin(2*t+i*PI)*.12;
   c.save();c.rotate(k);
   path(c,'M-12 -565H9L18 -92Q22 -36 3 6Q-19 -16 -10 -118Z','#b8193b');
   path(c,'M-3 -383L0 -54L12 -11L8 -103Z','#ff5462',null);
   for(let j=0;j<12;j++){
      const y=-48-j*27;
      path(c,'M-8 '+y+'l10 7l10 -7',null,gold,1.7)
   }
   if(!lit){
     path(c,'M-5 0C-23 37 18 119 -53 168L-31 181Q25 136 6 -2Z','#b92841');
     light(c,1,0,66,'#ff2529');path(c,'M-22 -11L-5 -3L0 0L6 -7L25 -12L16 14L0 5L-21 11Z',gold);
     thread(c,-28,10,33,-16,'#fff3d6',3)
   }
   c.restore()
 }
 function lotus(c,t,dark=false){
   c.save();c.scale(1,.94+.07*sin(t*3));
   for(let i=-1;i<=1;i++){
     c.save();c.rotate(i*.78);
     path(c,'M0 12Q-24 0 0 -23Q24 0 0 12Z',dark?'#654674':i?'#ce2640':'#ff7354',dark?'#aa82a8':bone,1.6);
     thread(c,0,6,0,-13,dark?navy:'#fff1b3',1.4);
     c.restore()
   }
   path(c,'M0 8Q-3 2 -23 4Q-17 13 -3 12L0 23L3 12Q19 15 23 4Q5 4 0 8Z','#1c9992',ink,1.7);
   c.restore()
 }
 function runner(c,t,i,lit){
   c.save();
   const rise=sin(t*2+i)*8;
   c.translate(0,rise);
   c.rotate(.08*sin(t*2-i));light(c,0,0,92,lit?'#13ddb5':'#ff4127');
   ring(c,0,-47,8,ink,gold,1.2);
   ring(c,0,-49,6,gold);
   const a=lit?'#16e1c6':'#fa4930';
   const g=c.createLinearGradient(-31,0,31,0);
   g.addColorStop(0,lit?'#083041':'#53152c');g.addColorStop(.4,a);g.addColorStop(.68,lit?'#208889':'#b31828');g.addColorStop(1,'#361233');
   path(c,'M-18 -40Q-32 -32 -32 0Q-32 32 -18 40H18Q32 32 32 0Q32 -32 18 -40Z',g);
   for(let j=-3;j<=3;j++){
     const w=31-j*j*.75;
     c.beginPath();c.moveTo(-w,10*j);c.quadraticCurveTo(-1,10*j+6,w,10*j);
     c.strokeStyle='#39071f98';c.lineWidth=1.6;c.stroke()
   }
   for(const y of [-44,37]){
      path(c,'M-20 '+y+'h40v8h-40Z',navy);
      thread(c,-20,y+2,20,y+2,gold,2)
   }
   for(let i=-2;i<=2;i++){
      const y=62+4*cos(i*6)+i*2;
      thread(c,i*2,44,i*3-5*sin(t*4+i*.2),y,i%2?red:gold,2)
   }
   path(c,lit?'M-15 -2L-4 11L16 -12':'M-13 -13L6 0L-13 13M3 -13L18 0L3 13',null,bone,4.5);
   c.restore()
 }
 function coil(c,t,live){
   path(c,'M-8 0L-6 65L-15 75L0 96L15 75L6 65L8 0Z',navy,gold);
   const col=live?mint:'#ff914e';
   for(let n=0;n<6;n++)thread(c,-10,32+n*6,11,29+n*6,n%2?gold:col,3);
   light(c,0,0,74,live?'#03cdff':'#e9392b');
   ring(c,0,0,38,navy,gold,3);
   for(let i=0;i<12;i++){
     c.save();c.rotate(i*ta/12);thread(c,0,-36,0,-29,i%2?bone:gold,2);c.restore()
   }
   ring(c,0,0,26,ink,col,2);
   path(c,'M10 -19L-14 4H-3L-8 19L14 -4H4Z',col,null);
   ring(c,0,0,43+4*sin(t*5),null,live?'#6ffbe599':'#ff81499b',1.25)
 }
 function glass(c,t,real,wrong){
   path(c,'M-42 81L-38 -52Q-38 -64 0 -91Q38 -64 38 -52L42 81Z','#3c2b3d',ink,4);
   path(c,'M-34 69V-45Q-32 -55 0 -78Q32 -55 34 -45V69Z','#133444',gold);
   path(c,'M-32 -23L19 -61L25 -55L-32 -12ZM-32 22L32 -30V-24L-32 29Z','#a8ddff3f',null);
   path(c,'M-54 86L-44 68H45L54 86Z',navy);
   thread(c,-45,71,46,71,gold,3);
   if(real)light(c,0,0,87,'#ffc052');
   if(real)lotus(c,t);
   else {path(c,'M0 -24L18 0L0 24L-18 0Z',ink,'#756682');ring(c,0,0,5,'#737693')}
   if(wrong)path(c,'M-36 -45L6 -12L-27 -18M6 -12L18 43L-15 69M10 8L34 -12',null,'#ffd7cfb0')
 }
 function drum(c,t,done){
   c.save();c.translate(0,done?10:1);
   path(c,'M-62 -5L-55 -37Q0 -54 55 -37L62 -5Z',done?'#107779':'#a41d2f');
   path(c,'M-57 -36Q-4 -56 57 -36Q-2 -13 -57 -36Z',done?mint:bone);
   for(let n=-4;n<=4;n++){ring(c,n*11,-23-n*n*.33,3,gold,ink,1)}
   path(c,'M-67 5V-8H67V5Z','#362038');
   if(!done){c.translate(0,-39+sin(t*4)*6);path(c,'M-14 -22L0 -8L14 -22M-12 -34L0 -22L12 -34',null,bone,3.4)}
   c.restore()
 }
 // A brass switch moves down when planted, then the rail carries a pulse.
 function switchplate(c,t,i,done,next){
   c.save();c.translate(0,86);
   const col=done?mint:next?bone:'#ad8d64';
   path(c,'M-78 1L-71 -12L-55 -16H55L71 -12L78 1Z',metal(c,-77,77));
   thread(c,-64,-11,64,-11,ink,7);
   for(let i=-2;i<=2;i++)pin(c,i*28,-5,3.2);
   c.save();c.translate(0,done?5:0);
   path(c,'M-62 -13L-58 -20H58L62 -13Z',navy,ink);
   thread(c,-57,-19,57,-19,col,3);
   if(next||done)light(c,0,-21,76,done?'#1abfb0':'#f68c2a');
   c.restore();
   c.translate(0,-70+sin(t*3)*5);
   const r=next?25:20;
   ring(c,0,0,r+4,navy,ink,2);
   ring(c,0,0,r,done?'#153438':next?'#5e281b':'#1d2531',col,2);
   if(next)for(let j=0;j<4;j++){
     c.rotate(PI/2);pin(c,0,-r-2,2.8);
   }
   c.fillStyle=col;c.textAlign='center';c.font='bold 20px Georgia';c.fillText(done?'✓':['I','III','II'][i],0,7);c.restore()
 }
 function track(c,s,a,cam){
   const j=[0,2,1][a.hits],tx=a.positions[j][0];
   const x=a.positions[0][0],end=a.positions[2][0],y=a.y-4;
   thread(c,x,y,end,y,ink,5); thread(c,x,y,end,y,'#aa7251',2);
   const last=a.hits?a.litX:x;
   if(last!==tx){
     for(let i=0;i<9;i++){
       const m=(i/9+a.t*.32)%1,px=last+(tx-last)*m;
       thread(c,px,y,px+14*Math.sign(tx-last),y,i%3?mint:bone,3)
     }
   }
   const sx=clamp(tx,cam+83,cam+1197),sy=y-119+4*sin(a.t*4);
   c.save();c.translate(sx,sy);
   if(sx!==tx)c.rotate((sx<tx?-1:1)*PI/2);
   path(c,'M-13 -13L0 -5L13 -13L9 2L0 11L-9 2Z',bone,ink,2.6);
   c.restore()
 }
 function reticle(c,t,hot){
   c.save();
   const r=43+2.3*cos(6*t);
   for(let i=0;i<4;i++){
     c.rotate(PI*.5);
     path(c,'M'+(-r+12)+' '+(-r)+'h-12v12',null,ink,5);
     path(c,'M'+(-r+12)+' '+(-r)+'h-12v12',null,hot?mint:bone,2)
   }
   c.restore()
 }
 // The cabin is part of the pressure hull. The sailor, moving water and
 // gauge share a clock; neither the panel nor its plumbing blocks the deck.
 function occupant(c,id,x,y,t,z,pose){
   const folk=window.RainFolk;
   if(!folk)return;
   c.save();c.translate(x,y);c.scale(-z,z);
   if(!folk.actor?.(c,id,pose,t)){
     c.scale(-.8,.8);folk.painter?.(c,id,t,0);
   }
   c.restore()
 }
 function valve(c,a,i,t,gap){
   const lit=a.switches[i],alert=a.hits&&!lit;
   const col=lit?mint:alert?bone:'#ff9256';
   if(i===0)standard(c,169,lit);
   else {
     // The right wheel rests on the low scaffold, not through its deck.
     path(c,'M-7 22H7L12 57H-12Z',metal(c,-10,10));socket(c,0,62,30,lit);
   }
   light(c,0,0,alert?106:70,lit?'#21e8da':alert?'#ff9c2d':'#ec4321');
   ring(c,0,0,42,navy,ink,3);
   ring(c,0,0,38,null,lit?'#429588':'#9d3028',8);
   ring(c,0,0,41,null,col,2);
   c.save();c.rotate(lit?clamp(gap/.46)*2.45:i*.6);
   for(let n=0;n<6;n++){
     c.rotate(ta/6);
     thread(c,0,-37,0,-12,ink,9);
     thread(c,0,-37,0,-12,lit?'#21a598':'#e75934',6);
     pin(c,0,-38,3.7)
   }
   c.restore();ring(c,0,0,22,ink,col,2);
   if(lit)path(c,'M-11 -1L-3 8L11 -8',null,mint,4);
   else {
     path(c,'M0 -15Q-12 1 -10 6C-7 18 10 16 10 4Q10 0 0 -15Z',col,null);
     path(c,'M-5 1Q-8 7 -2 8',null,ink,2);
   }
   if(alert){
     const u=.5+.5*sin(t*7);
     ring(c,0,0,48+u*4,null,'#ffca77a8',2);
   }
 }
 function cabin(c,a,t,age=-1){
   const f=a.flood,opened=age>=0,release=opened?clamp(age/.72):0;
   const pressure=a.hits?1-f.left/f.clock.span:clamp(1-(t-f.reset)/1.08);
   const k=(.11+.87*pressure)*(1-release);
   const col=opened?mint:pressure>.69?'#ff6e50':bone;
   const x=a.x+a.w*.5;
   c.save();c.translate(x,a.y);
   if(opened)c.globalAlpha*=clamp((1.25-age)*2.2);
   // The tall pipe bends around the scaffold, clear of its climbing chain.
   if(!opened)for(const dir of [-1,1]){
     const end=dir*(a.w*.31-(dir<0?12:82));
     for(const [paint,w,dy] of [[ink,12,0],['#98553b',8,0],['#ffca77',1.6,-3]]){
       c.beginPath();c.moveTo(78*dir,-36+dy);c.lineTo(end-dir*21,-36+dy);
       c.quadraticCurveTo(end,-36+dy,end,-55+dy);
       if(dir>0){
         c.lineTo(end,-215+dy);c.quadraticCurveTo(end,-238+dy,end+23,-238+dy);
         c.lineTo(a.w*.31-29,-238+dy);
       }
       c.strokeStyle=paint;c.lineWidth=w;c.stroke()
     }
     for(let j=0;j<3;j++){
       const px=dir*(120+(dir<0?75:53)*j);
       thread(c,px,-42,px,-30,ink,7);thread(c,px-1,-42,px-1,-30,gold,3)
     }
   }
   path(c,'M-91 0V-213L-65 -240H65L91 -213V0Z',metal(c,-102,103),ink,4);
   path(c,'M-83 -5V-211L-61 -232H61L83 -211V-5Z','#193345',gold,2);
   path(c,'M-58 -15V-195L-43 -213H43L58 -195V-15Z','#1c1d2d','#85664a',4);
   for(let i=0;i<4;i++){
     const y=-193+42*i;
     pin(c,72,y,4);thread(c,63,y-7,79,y-7,ink,3);
     thread(c,63,y+6,79,y+6,ink,3)
   }
   // Door slides aside when the pump catches. The painted sailor is the
   // same passenger who steps onto the deck after both valves are open.
   c.save();c.beginPath();c.roundRect(-54,-205,108,185,16);c.clip();
   const sea=c.createLinearGradient(0,-202,0,-28);
   sea.addColorStop(0,'#c68045');sea.addColorStop(.4,'#905231');sea.addColorStop(1,'#191f37');
   c.fillStyle=sea;c.fillRect(-55,-207,110,190);
   light(c,5,-171,100,'#ffd379');
   for(let x=-42;x<55;x+=21)thread(c,x,-202,x,-25,'#362b3c6a',2);
   if(!opened){
     const tap=sin(t*5.6),reach=sin(t*2.2);
     occupant(c,16,-3,-37,t,1.29,{near:[-28,-99+7*tap],greeting:true,
       far:[28,-76+5*reach],nearBend:-1,nod:-.12+.06*reach,lean:.056*tap});
   }
   const top=-20-180*k;
   c.beginPath();c.moveTo(-59,-18);
   for(let x=-59;x<=62;x+=3)c.lineTo(x,top+sin(.11*x+t*3.8)*2.3+cos(.04*x-t*4)*1.8);
   c.lineTo(62,-18);
   c.fillStyle='#006087a9';c.fill();c.lineWidth=2.5;c.strokeStyle=mint;c.stroke();c.clip();
   for(let i=0;i<18;i++){
     const u=(i*.761+t*.43)%1,xx=44*sin(i*7.2)+sin(t*4+i)*4,yy=-14-203*u;
     if(i%3)thread(c,xx,yy,xx+14,yy+.7,'#96fff850',1.4);
     else ring(c,xx,yy,2+i%4,null,'#9ce5e8bd',1.2)
   }
   c.restore();
   if(!opened)path(c,'M-51 -155L30 -203H42L-50 -137ZM-51 -112L52 -179V-173L-51 -104Z','#e9ffff2c',null);
   // Eight mechanical ticks remain legible without the colour cue.
   for(let i=0;i<8;i++){
     const y=-30-i*22;
     thread(c,-75,y,-63,y,ink,7);
     thread(c,-75,y,-63,y,k*8>i?mint:'#546579',3.3);
   }
   const lamp=opened?'#28f8e7':a.hits?'#ff572f':'#ffe388';
   light(c,0,-235,45+13*sin(t*7),lamp);
   path(c,'M-23 -228V-240L-18 -246H18L23 -240V-228Z',ink,gold);
   thread(c,-15,-237,15,-237,col,5);
   pin(c,-49,-222);pin(c,49,-222);
   for(const dir of [-1,1]){
     const px=dir*(60+28*release);
     thread(c,px,-192,px,-17,ink,6);thread(c,px,-192,px,-17,gold,2);
     if(opened){
       for(let j=0;j<9;j++){
         const u=(j*.318+age*2.1)%1;
         thread(c,dir*(58+u*57),-27+21*u*u,dir*(63+u*57),-27+24*u*u,'#a7fbeacc',1.6)
       }
     }
   }
   path(c,'M-99 1L-91 -15H91L99 1Z',metal(c,-100,100));
   thread(c,-87,-11,87,-11,gold,1.6);
   c.restore()
 }
 // On the third shore the passenger is already at work when we arrive.
 // The same hand that holds the ticket or pattern will wave after rescue.
 function counter(c,s,a,t){
   const clerk=s.index===14,cutter=s.index===15;
   const x=clerk?a.positions[0][0]+105:a.x+a.w*(cutter?.54:.565);
   const phase=t*(clerk?3.4:cutter?5.6:2.6);
   const pen=sin(phase),stroke=cos(phase);
   c.save();c.translate(x,a.y);
   if(a.done)c.globalAlpha*=clamp(1-(s.time-a.won)/.69);
   if(clerk||cutter)light(c,28,-108,82,clerk?'#d59553':'#f2ae66');
   if(!clerk&&!cutter){
     // A brass punch under the narrow awning of the old ticket window.
     for(const side of [-1,1]){
       thread(c,side*73,-4,side*73,-180,ink,10);
       thread(c,side*73-2,-4,side*73-2,-180,gold,2);
     }
     path(c,'M-83 -165L-66 -181H66L83 -165V-154H-83Z','#2f5559');
     for(let n=-4;n<=4;n++)path(c,'M'+(17*n-8)+' -163h16v8q-8 13 -16 0Z',n%2?'#922732':bone);
     light(c,0,-136,94,'#e9a36c');
     thread(c,-62,-175,62,-175,gold,1.8)
   }
   const grip=clerk?[27+7*pen,-67]:cutter?[29,-69+2*stroke]:[31,-80+4*pen];
   if(!a.done)occupant(c,s.index,26,-2,t,1.16,{far:grip,near:[-16,-61+2*pen],nearBend:-1,
     lean:clerk?.11+.034*pen:cutter?.13+.04*stroke:.055,
     nod:clerk?.14+.06*pen:cutter?.16+.04*stroke:-.05+.05*pen,
     hold(g,side,b){
       if(side!=='far')return;
       g.translate(...b);g.scale(-1,1);
       if(clerk){
         g.rotate(.33+.2*pen);
         path(g,'M-1 11L-1 -16L2 -24L3 -16L1 11Z',gold,ink,1);
         path(g,'M0 -11Q-6 -26 9 -31Q10 -13 0 -11Z',bone,'#683632',1)
       }else if(cutter){
         for(const sign of [-1,1]){
           g.save();g.rotate(-.18+sign*(.12+.12*pen));
           path(g,'M-1 0L-26 -3L-15 1L1 2Z','#a7cfce',ink,1);
           ring(g,4,sign*3,3.4,null,gold,1.6);g.restore()
         }
       }else{
         g.rotate(-.17+.12*pen);
         if(!window.RainFolk?.keepsake?.(g,2,-40,-13,43,21))
           path(g,'M-37 -10H0V8H-37Z',bone)
       }
     }});
   const trim=cutter?'#713443':clerk?'#194545':'#313955';
   const panel=c.createLinearGradient(0,-60,0,-3);
   panel.addColorStop(0,'#11182c');panel.addColorStop(.43,trim);panel.addColorStop(1,'#201824');
   path(c,'M-70 -2L-67 -67H67L70 -2Z',panel);
   for(let n=-2;n<=2;n++)thread(c,n*29,-55,n*29,-7,'#141826af',2);
   path(c,'M-78 -59V-71H78V-59Z',metal(c,-74,74,true));
   thread(c,-67,-7,67,-7,gold,2);
   for(const dx of [-61,61]){pin(c,dx,-65,3);pin(c,dx,-12)}
   if(clerk){
     // The blank lines on the evacuation roll have all been struck out.
     c.translate(-18,-72);c.rotate(.04*sin(t*2));
     path(c,'M-31 0H32L27 54L-28 58Z','#e6cc98');
     for(let i=0;i<5;i++){
       thread(c,-21,i*9+9,20,i*9+9,'#80533e',1.25);
       thread(c,-21,i*9+12,-17,i*9+12,'#80533e',1.2)
     }
     thread(c,-22,46,19,4,'#ae252d',3);thread(c,-21,6,18,46,'#ae252d',2.5);
     ring(c,16,46,5,'#c93b35',gold,1);
   }else if(cutter){
     c.translate(-10,-72);
     path(c,'M-57 0H57L51 61Q35 54 16 66L-28 62L-54 67Z','#851b3e');
     path(c,'M-33 0H34L26 19L32 54L-25 59L-32 22Z','#f9dea2');
     for(let j=0;j<6;j++)thread(c,-24,7+j*8,-24,10+j*8,'#785040',1);
     c.translate(1,29);c.scale(.93,.93);lotus(c,t);
   }else{
     c.translate(-1,-34);
     for(let i=0;i<2;i++){
       const col=a.switches[i]?mint:bone;
       ring(c,i*48-24,0,17,ink,gold,1);
       if(a.switches[i])path(c,'M'+(i*48-32)+' 0l6 6l10 -12',null,mint,3);
       else {
         const p=i*48-24;
         path(c,'M'+(p-12)+' -4l12 5l12 -5l-6 11h-12Z',col,null);
         path(c,'M'+(p-6)+' -3l6 -7l6 7l-6 2Z',col,null)
       }
     }
   }
   c.restore()
 }
 function playback(c,a,t){
   const f=max(0,a.phase||0),lit=f>=.83&&f<=1.16;
   const tone=a.struck?mint:lit?'#fff3b7':gold;
   // Derya cups one ear and rides the fader with her other hand.
   c.save();c.translate(206,103);light(c,34,-104,76,'#ed915b');
   const lever=sin(4*t);
   occupant(c,17,34,-2,t,1.13,{near:[-10,-104],far:[29,-74+4*lever],
     nearBend:-1,nod:.12+.07*lever,lean:.095});
   path(c,'M-35 0V-70L-28 -81H15L23 -70V0Z',metal(c,-40,24));
   path(c,'M-31 -4V-66H18V-4Z','#1b2030');
   for(let j=0;j<4;j++){
     const x=-22+j*10,y=-35+13*cos(4*t+j);
     thread(c,x,-56,x,-12,'#070915',4);thread(c,x-2,y,x+2,y,gold,4);
   }
   c.restore();
   for(const side of [-1,1])cable(c,side*124,-208);
   path(c,'M-148 -99V-198L-136 -210H136L148 -198V-99L133 -87H-133Z','#3d202e',ink,4);
   path(c,'M-142 -104V-194L-133 -204H133L141 -194V-104L133 -94H-133Z',navy,gold,1.5);
   for(const side of [-1,1]){
     const dx=88*side;
     thread(c,dx,-119,side*38,-109,'#8a755b',3);
     c.save();c.translate(dx,-154);
     c.rotate(t*side*2.15);
     ring(c,0,0,40,'#342132',ink,3);
     ring(c,0,0,35+sin(t*.7+side)*2,null,'#8d5032',4);
     ring(c,0,0,30,'#24182a','#604b3d',2);
     for(let n=0;n<6;n++){
       c.rotate(ta/6);
       path(c,'M-4 -7L-9 -36H9L4 -7Z','#b98a63',ink,1.2);
       thread(c,-5,-30,0,-15,bone,1.4);
     }
     ring(c,0,0,38,null,'#ebc786',2.6);
     ring(c,0,0,10,ink,gold,2);pin(c,0,0,5);
     c.restore();
     ring(c,side*34,-110,5,'#29212d',tone);
     pin(c,side*132,-196);pin(c,side*132,-103)
   }
   path(c,'M-39 -187H39V-123H-39Z',ink,'#75594a',1.7);
   for(let j=-6;j<=6;j++){
     const y=4+13*abs(sin(5*t+j)*cos(4*t+j*2));
     thread(c,5*j,-155-y,5*j,-155+y,tone,2.4)
   }
   for(let i=0;i<2;i++)ring(c,i*20-10,-107,4,a.hits>i?mint:'#75503a',ink,1);
   // The two wave fronts meet in the same frame as the parry window.
   if(a.phase>=0&&!a.struck){
     const r=24+min(78,abs(1-f)*104);
     light(c,0,0,lit?86:54,lit?'#66eeff':'#ff924d');
     for(const side of [-1,1]){
       const q=side*r;
       for(let j=-5;j<=5;j++){
         const h=(1-abs(j)/6)*(8+18*abs(cos(j*1.56+t*3)));
         thread(c,q+j*5,-h,q+j*5,h,lit?mint:bone,2.1)
       }
     }
     ring(c,0,0,r,null,lit?mint:bone,2);
     ring(c,0,0,24,'#162135ad',mint,2)
   }
 }
 // Emi's file has an empty childhood field. She carries her first
 // photograph when she steps out of the glass.
 function archive(c,a,t,i,wrong){
   const live=i===a.mark,bar=live?'#f2c373':'#70988e';
   path(c,'M-53 75V-122L-42 -133H36L53 -115V75Z','#121f38',ink,4);
   path(c,'M-47 67V-120L-40 -126H33L47 -112V67Z',live?'#205367':'#172d40',bar,2);
   path(c,'M-46 -65L30 -125H34L43 -116L-46 -41ZM-46 21L46 -52V-46L-46 31Z','#b1ecf625',null);
   c.save();c.beginPath();c.rect(-45,-120,90,185);c.clip();
   if(live){
     light(c,0,-35,99,'#5bffff');
     occupant(c,18,1,63,t,1.2,{far:[23,-77+4*sin(t*2.8)],near:[-22,-69],
       nod:.13+.13*cos(t*2.8),lean:.034*sin(t*3.5),nearBend:-1});
     for(let y=-81;y<66;y+=4)thread(c,-46,y,46,y,'#4585a788',1.1);
     c.fillStyle='#08132eeb';c.fillRect(-45,-123,90,38);
     c.textAlign='center';c.textBaseline='middle';c.font='600 11px monospace';
     c.fillStyle='#9feadc';c.fillText('CHILDHOOD',0,-112);
     c.fillStyle=bone;c.font='bold 14px monospace';c.fillText('NO DATA',0,-96);
   }else{
     for(let i=0;i<3;i++)thread(c,-26,-108+6*i,22-i*9,-108+6*i,'#588396',1.6);
     path(c,'M0 -27L19 0L0 27L-19 0Z',ink,'#6e7694');
     ring(c,0,0,5,'#7279a1');
   }
   const y=-83+147*((t*.7+i*.31)%1);
   thread(c,-44,y,44,y,live?'#83ffec88':'#598f9a50',1.4);
   if(live){
     light(c,0,1,79,'#ffba49');
     ring(c,0,0,27,'#112436c8',bone,1.5);lotus(c,t);
   }
   if(wrong)path(c,'M-44 -61L0 -12L-31 -17M0 -12L17 39L-14 67M8 11L46 -24',null,'#ffb075',2.8);
   c.restore();
   path(c,'M-65 86L-54 67H54L65 86Z',metal(c,-54,54));
   thread(c,-43,74,43,74,bar,3);pin(c,-49,79);pin(c,49,79)
 }
 function roots(c,a,t,age=-1){
   const x=a.positions[0][0],y=a.y,open=age>=0;
   c.save();c.translate(x,y);
   if(open)c.globalAlpha=clamp((2.12-age)*2.6);
   const reach=open?clamp(age/.45):0;
   light(c,68,-87,103,open?'#42ffec':'#ffb74c');
   c.save();c.translate(49,-10-42*reach);c.rotate(PI+.35-.26*reach);
   if(!window.RainFolk?.keepsake?.(c,1,-25,0,50,199)){
     path(c,'M0 0L-8 22V142H8V22Z','#d8e5e7',ink,2);
     thread(c,0,138,0,192,gold,11);thread(c,-20,145,20,145,'#c8864a',9)
   }
   c.restore();
   for(const [x,y,h,dir] of [[-46,-3,31,-1],[27,-7,46,1],[74,-4,42,-1]]){
     c.save();c.translate(x,y);c.scale(dir,h/43);
     path(c,'M-48 3Q-13 -3 -21 -15Q-29 -39 9 -42Q-17 -31 -6 -20Q-2 -34 22 -29Q-2 -27 14 -15Q36 -13 43 4Q30 -8 16 -3L5 1Q-14 -4 -31 4Z','#3a2725',ink,1.6);
     path(c,'M-38 0Q-14 -4 -17 -18Q-24 -34 4 -40M-7 -18Q-5 -9 13 -10Q30 -14 39 0M-3 -5L-12 -12M3 -15Q1 -25 15 -27',null,'#945837',2);
     path(c,'M-31 -4Q-16 -7 -18 -17M12 -12Q24 -14 30 -9M-5 -17Q-6 -24 3 -28',null,'#c19c55',1.2);
     for(let j=0;j<3;j++){
       c.save();c.translate(-9+j*9,-22);c.rotate(-.8+j*.68+.08*sin(t*2+j));
       path(c,'M0 0Q-14 -9 -5 -22Q7 -12 0 0Z',j?'#305b3b':'#44723c','#13292c',1);
       thread(c,0,0,-4,-18,'#a5a252',1);c.restore()
     }
     c.restore()
   }
   if(open){
     const v=clamp(age/.31),dx=(a.litX-x)*(1-v);
     if(v<1){
       light(c,dx,-94,54,'#7effea');ring(c,dx,-94,10,mint,bone);
       thread(c,dx,-94,dx-46,-94,mint,3)
     }else{
       light(c,61,-174,106,'#76fff6');
       c.textAlign='center';c.font='italic bold 21px Georgia';
       c.lineWidth=4;c.strokeStyle=ink;c.strokeText('Mina lived.',44,-236);
       c.fillStyle=bone;c.fillText('Mina lived.',44,-236)
     }
   }
   c.restore()
 }
 function draw(c,s,cam){
   const a=s.signal;
   if(a&&a.savedAt!=null&&s.time-a.savedAt<1.28){
     const u=(s.time-a.savedAt)/1.28;
     c.save();c.globalAlpha=1-u*u;
     boat(c,s.p.x+60*sin(u*PI),s.p.y-146-70*u,.68+.24*u,s.time);
     c.restore()
   }
   if(!a||abs(a.x-cam-640)>1050+a.w)return;
   c.save();c.lineCap='round';c.lineJoin='round';
   const t=a.t;
   if(a.done){
      const u=s.time-a.won;
      if(u>=0&&u<.69&&(s.index===14||s.index===15||s.index===20))counter(c,s,a,t+u);
      if(a.flood&&u>=0&&u<1.25)cabin(c,a,t+u,u);
      if(s.index===19&&u>=0&&u<2.12)roots(c,a,t+u,u);
      if(u<2.85){
        c.globalAlpha=clamp((2.85-u)*2);
        const x=a.litX+115*u,y=a.litY-u*82+sin(4*u)*9;
        for(let i=0;i<22;i++){
           const k=i/22;ring(c,x-150*k*u,y+u*k*(62+24*sin(i*213.06)),1.6+1.4*sin(i*6.7+u*5),i%2?bone:mint,null)
        }
        boat(c,x,y,.84,u)
      }
      c.restore();return
   }
   if(!a.inFrame){c.restore();return}
   if(s.index===14||s.index===15||s.index===20)counter(c,s,a,t);
   if(s.index===19)roots(c,a,t);
   if(a.flood)cabin(c,a,t);
   if(a.kind==='relay')relayLine(c,a,t);
   if(a.kind==='order')track(c,s,a,cam);
   const lock=a.visible&&armed(a)&&s.p.energy>=21&&window.RainInput?.device!=='mouse'&&
       !s.enemies.some(e=>e.hp>0&&abs(e.x-s.p.x)<275)?focus(s,a):-1;
   for(const [i,[x,y]] of a.positions.entries()){
      c.save();c.translate(x,y);
      const done=a.switches[i];
      if(a.kind==='snare')tether(c,t);
      else if(a.kind==='relay')runner(c,t,i,done);
      else if(a.flood)valve(c,a,i,t,s.time-a.flash);
      else if(a.kind==='switch'){standard(c,a.y-y,done);coil(c,t,done)}
      else if(s.index===17)playback(c,a,t);
      else if(s.index===18)archive(c,a,t,i,a.wrong===i&&s.time<a.off);
      else if(a.kind==='mirror')glass(c,t,a.mark===i,s.time<a.off);
      else if(a.kind==='drum')drum(c,t,done);
      else if(a.kind==='order')switchplate(c,t,i,done,[0,2,1][a.hits]===i);
      else if(a.kind==='catch'){
        if(!done){
          thread(c,-32,25,32,25,'#cbfff188',1.4);
          c.globalAlpha=clamp((a.y-y-61)/27,.28,1)*clamp((y-a.y+310)/24,.22,1);
          boat(c,0,0,.83,t)
        }
      }else if(a.kind==='koi')koi(c,t);
      else if(a.kind==='silk')silk(c,t,done,i,y);
      else if(a.kind==='shroud')beam(c,t);
      else if(a.kind==='name'){
        standard(c,a.y-y,a.hits);if(a.hits)coil(c,t,false);
        else {ring(c,0,0,54,navy,gold);lotus(c,t);path(c,'M-30 22L33 -27',null,bone,3.5)}
      }
      else gong(c,a,x,y);
      if(i===lock)reticle(c,t,s.p.action==='bow');
      c.restore()
   }
   if(a.flash!=null&&s.time-a.flash<.5){
     const k=(s.time-a.flash)*2;
     c.globalAlpha=1-k;
     for(let i=0;i<11;i++){
       const f=i*ta/11;thread(c,a.litX+cos(f)*63*k,a.litY+sin(f)*63*k,a.litX+cos(f)*(63*k+15),a.litY+sin(f)*(63*k+15),i%3?mint:bone,2.5)
     }
   }
   c.restore()
 }
 function ward(c,x,y,t){
    c.save();c.translate(x,y);c.lineJoin='round';
    path(c,'M-22 -16L0 -26L22 -16L19 10L0 28L-19 10Z',ink,mint,1.6);
    path(c,'M-17 4L0 18L17 4L0 23Z','#2c908d',null);
    boat(c,0,-1+sin(2*t),.39,t);c.restore()
 }
 function hud(c,s){
   const a=s.signal;
   if(!window.RainHud?.words()||!a?.visible||a.done||s.p.hp<=0||s.machine?.active||s.p.hook)return;
   const order=a.kind==='order';
   const nearFoe=armed(a)&&s.enemies.some(e=>e.hp>0&&abs(e.x-s.p.x)<275);
   const desc=a.flood&&a.hits?'Shoot the other valve to drain the cabin':
     a.flood&&a.t-a.flood.reset<1.55?'Valves reset. Shoot either one to try again':
     s.index===18?'The courier has no childhood memories. Strike the blooming pane':
     order?(a.hits===0?'Step on I':a.hits===1?'Find II on the right  →':'←  Turn back to III'):
     a.kind==='name'&&a.hits?'Shoot the open seal':a.hint;
   const key=nearFoe?'knot':a.kind==='name'&&a.hits?'bow':a.key;
   const text=(key?RainInput.label(key)+'    ':'')+desc+(a.total>1?'    '+a.hits+' / '+a.total:'');
   c.save();c.translate(640,678);c.textAlign='center';c.textBaseline='middle';
   c.font='600 17px system-ui';
   const b=Math.ceil(c.measureText(text).width*.5)+33;
   c.fillStyle='#071526ee';c.fillRect(-b,-20,b*2,40);
   thread(c,-b,-20,b,-20,gold,1.4);thread(c,-b,20,b,20,'#865944',1);
   c.fillStyle=bone;c.fillText(text,0,0);
   boat(c,-b,0,.42,a.t);c.restore()
 }
 window.RainSignal={create,retry,event,prepare,update,draw,hud,ward,stages};
})();

