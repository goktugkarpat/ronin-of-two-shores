/* Lanterns of the crossing. Each patrol has one breakable paper shell.
   Its own street geometry chooses the suspension point; no extra action,
   save key, collision volume or requirement to proceed. */
(()=>{
 'use strict';
 const {abs,hypot,min,max,cos,sin,PI}=Math,unit=x=>min(1,max(0,x)),mix=(a,b,k)=>a+(b-a)*k;
 const names=['Thunder','Firebirds','Sun guard'];
 const prize=['Stun nearby foes','Release two firebirds','Block the next blow'];
 const pattern=['012','102','021','21','120','201','02','102','20','01','12','021','120','10','0','1','2','0','2','1','0'];
 function make(s,a){
   const kind=+pattern[s.index][a.n]||0;
   const col=[.52,.43,.57,.48][(s.index+a.n)%4],aim=a.x0+(a.x1-a.x0)*col;
   let x=aim,y=a.y-229,score=Infinity;
   // Find a launch deck even on stepped roofs. Avoid hanging directly in
   // a platform, a knot or another lamp. Absolute height can be negative.
   for(const dx of [0,-56,60,-125,129,-192,195]){
     const u=aim+dx;
     if(u<a.x0+145||u>a.x1-145)continue;
     const b=RainArena.deckAt(s,u,a.y,130);
     if(!b)continue;
     const foot=window.RainParkour?.deckY?.(b,u)??b.y;
     for(const lift of [229,272,202]){
       const h=foot-lift;
       let cost=abs(dx)*.37+abs(foot-a.y)*1.1+abs(229-lift)*.44;
       if(u<b.x+40||u>b.x+b.w-40)cost+=220;
       for(const l of s.surfaces)if(u>l.x-53&&u<l.x+l.w+53&&abs(l.y-h)<73)cost+=210;
       for(const o of [...s.knots,...s.level.hooks,...s.level.pickups])if(abs(o.x-u)<82&&abs(o.y-h)<92)cost+=175;
       if(cost<score){score=cost;x=u;y=h}
     }
   }
   const l=a.lantern={n:a.n,kind,x,y,home:x,base:y,born:s.time,spent:false,burst:-8,tracks:[],shield:0,ready:false};
   return l
 }
 function live(s){
   const q=s.arena?.lantern;
   return q&&q.ready&&!q.spent&&s.p.hp>0&&!s.done?q:null
 }
 function aim(s){
   const q=live(s),p=s.p;
   return q&&abs(q.x-p.x)<680&&abs(q.y-p.y+114)<410&&(q.x-p.x)*p.face>=-30?q:null
 }
 function open(s,l){
   if(!l||live(s)!==l)return false;
   l.spent=true;l.burst=s.time;l.pending=l.kind!==2;
   const p=s.p;
   if(l.kind===2){l.shield=s.time+8;p.energy=p.maxEnergy;p.regenWait=0}
   if(!p.ground&&p.action==='attack')RainParkour.refresh(s,l.x,l.y,'lamp',true);
   s.emit('lanternOpen',{x:l.x,y:l.y,face:p.face,variant:l.kind});
   return true
 }
 function strike(s,cut){
   const q=live(s);if(!q)return;
   const p=s.p,dx=(q.x-p.x)*p.face,dy=p.y-q.y;
   if(p.plungeSwing===p.swingId)return; // downward cuts pass under the shell
   if(dx>=-24&&dx<cut.reach+27&&dy>-17&&dy<(p.crownSwing===p.swingId?249:p.ground?166:190))open(s,q);
 }
 function arrow(s,q,span,near){
   const l=live(s);if(!l||!q.friendly||q.life<=0||q.fixture&&q.fixture!==l)return false;
   const dx=l.x-q.x,dy=l.y-q.y;
   const t=min(span,max(0,-(dx*q.vx+dy*q.vy)/(q.vx*q.vx+q.vy*q.vy||1)));
   return t>=span-near&&(dx+t*q.vx)**2+(dy+t*q.vy)**2<37**2&&open(s,l)
 }
 function guard(s,dir){
   const l=s.arena?.lantern||s.lastArena?.lantern;
   if(!l||l.shield<=s.time||s.boss)return false;
   l.shield=0;l.saved=s.time;l.side=dir;
   const p=s.p;p.invulnerable=max(.55,p.invulnerable);
   s.emit('guard',{x:p.x-dir*34,y:p.y-79,face:-dir});
   return true
 }
 function valid(s,e,l){
    return e.hp>0&&!e.hidden&&!e.removed&&!e.entry&&!e.boss&&e.fight===l.n&&e.shiftTo==null&&
      e.x>s.arena.x0-35&&e.x<s.arena.x1+35
 }
 function step(s){
   const a=s.arena;if(!a||s.done||s.p.hp<=0)return;
   const q=a.lantern||make(s,a),t=s.time,age=t-q.born;
   if(!q.spent){
     q.x=q.home+sin(age*1.6)*12;q.y=q.base+sin(age*2.8)*5-52*(1-unit(age/.42))**3;
     q.ready=age>.21;
     return
   }
   if(q.kind===2||t-q.burst>3)return;
   const mid=e=>e.y-e.stats.height*.55;
   if(q.pending){
     const targets=s.enemies.filter(e=>valid(s,e,q));
     if(!targets.length)return;
     const d=e=>hypot(q.x-e.x,q.y-mid(e));
     targets.sort((a,b)=>d(a)-d(b));
     q.pending=false;
     const n=q.kind===0?min(3,targets.length):2;
     for(let i=0;i<n;i++){
       const e=targets[i%targets.length];
       q.tracks.push({e,i,x:q.x,y:q.y,tx:e.x,ty:mid(e),begin:t+i*(q.kind?.14:.061),span:q.kind?.36+.00021*d(e):.081});
     }
   }
   for(const r of q.tracks){
     if(r.done||t<r.begin)continue;
     let e=r.e;
     if(!valid(s,e,q)){
       if(!q.kind||!(e=s.enemies.find(e=>valid(s,e,q)))){r.done=true;continue}
       r.e=e
     }
     r.tx=e.x;r.ty=mid(e);
     if(t-r.begin<r.span)continue;
     r.done=true;r.at=t;
     // Damage passes through the ordinary material, shield and death rules.
     const dir=Math.sign(e.x-q.x)||s.p.face;
     RainSim.wound(s,e,q.kind?3:1,dir,q.kind?184:70,'lantern',{type:'spark',power:q.kind?.53:.35,angle:Math.atan2(r.ty-q.y,r.tx-q.x)});
     if(!q.kind&&e.hp>0&&!e.fling&&!e.air&&e.hitAt===t&&e.action!=='dead'){
       const left=e.action==='stunned'?e.duration-e.actionTime:0;
       e.vx=0;e.sentry=null;RainSim.kit.disrupt(s,e,max(left,.93));
     }
   }
 }
 window.RainLanterns={live,aim,step,strike,arrow,guard,names,prize};
 if(typeof document==='undefined')return;

 // The three lacquered shells have different profiles even in silhouette:
 // a lightning drum, a long silk cage and a round pierced brass sun.
 const palette=[
   ['#38dffb','#113762','#baffff','#1077bb'],
   ['#ff6247','#61152b','#fff0bd','#cd292c'],
   ['#ffbf50','#753910','#fff7c2','#db7826']
 ];
 const deep='#110f1b',edge='#f0ba79',ivory='#fff1d4',tau=2*PI;
 const inks=new Map(),paths=new Map();
 function path(c,d,fill,stroke,w=1){
   let p=paths.get(d);if(!p){p=new Path2D(d);paths.set(d,p)}
   if(fill){c.fillStyle=fill;c.fill(p)}
   if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(p)}
 }
 function line(c,x,y,u,v,col,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
 function oval(c,x,y,u,v,k,fill,stroke,w=1){
   c.beginPath();c.ellipse(x,y,u,v,k,0,tau);
   if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
 }
 function glow(c,x,y,r,kind,alpha){
   const key=kind+3;
   if(!inks.has(key)){
     const a=document.createElement('canvas');a.width=a.height=160;
     const g=a.getContext('2d'),f=g.createRadialGradient(80,80,0,80,80,80),base=palette[kind][0];
     for(const [n,b] of [[0,'ff'],[.25,'a4'],[.64,'31'],[1,'00']])f.addColorStop(n,base+b);
     g.fillStyle=f;g.fillRect(0,0,160,160);inks.set(key,a)
   }
   const a=c.globalAlpha;c.globalAlpha*=alpha;c.drawImage(inks.get(key),x-r,y-r,2*r,2*r);c.globalAlpha=a
 }
 function lampArt(k){
   if(inks.has(k))return inks.get(k);
   const a=document.createElement('canvas');a.width=224;a.height=224;
   const c=a.getContext('2d');c.scale(2,2);c.translate(56,56);c.lineJoin='round';c.lineCap='round';
   const [fire,wine,lit,mid]=palette[k];
   const lacquer=c.createLinearGradient(-36,-20,30,19);
   for(const [n,h] of [[0,'#251729'],[.2,'#925534'],[.29,'#edcc8b'],[.48,'#5e352a'],[.75,'#261925'],[1,'#be773e']])lacquer.addColorStop(n,h);
   const body=c.createRadialGradient(-5,-5,1,1,0,32);
   for(const [n,h] of [[0,lit],[.38,fire],[.72,mid],[1,wine]])body.addColorStop(n,h);
   oval(c,0,-36,6,8,0,deep,edge,1.65);
   for(const sign of [-1,1]){
     c.save();c.scale(sign,1);
     path(c,'M-1 -36L-11 -29L-27 -27L-32 -31L-29 -21L-13 -19L2 -23Z',lacquer,deep,2);
     path(c,'M-29 -26L-19 -23L-5 -27',null,edge,1.6);
     c.restore()
   }
   const outline=['M-21 -22L21 -22L31 -4L29 5L20 23L-20 23L-29 5L-31 -4Z','M-18 -25Q-36 -4 -16 26Q0 31 16 26Q35 -4 18 -25Z','M0 -28C38 -28 43 22 0 31C-43 22 -38 -28 0 -28Z'][k];
   path(c,outline,body,deep,4);path(c,outline,null,edge,1.2);
   c.save();c.clip(paths.get(outline));
   for(let i=-3;i<=3;i++){
     c.beginPath();c.moveTo(-32,i*6-3);c.quadraticCurveTo(-2,i*6+3,32,i*6-3);
     c.strokeStyle='#290c266a';c.lineWidth=1.4;c.stroke()
   }
   for(const f of [-1,1]){
     c.save();c.scale(f,1);path(c,'M12 -26Q32 -5 13 27L10 27Q29 -4 9 -27Z',wine,'#ffd88baf',.75);
     path(c,'M19 -25Q36 -1 18 27',null,deep,2);
     c.restore()
   }
   c.restore();
   for(const f of [-1,1]){
     c.save();c.scale(1,f);
     path(c,'M-21 21Q-1 26 21 21L18 28L0 31L-18 28Z',lacquer,deep,1.8);
     path(c,'M-17 24Q0 29 17 24',null,'#ffdb95',1.3);
     for(const x of [-11,-6,0,6,11])line(c,x,26-abs(x)*.1,x,28-abs(x)*.12,deep,1.25);
     c.restore()
   }
   const symbol=['M-2 -17L13 -17L2 -3L11 -3L-9 18L-4 4L-13 4Z','M-2 -4Q-6 -15 -18 -12L-12 -4L-16 -5Q-13 2 -4 3L-8 15L1 8L9 15L4 3Q12 1 16 -6L11 -3Q16 -8 18 -13Q6 -12 2 -4L0 -9Z','M0 -17Q8 -11 15 -11L14 0Q13 9 0 17Q-13 9 -14 0L-15 -11Q-8 -11 0 -17Z'][k];
   path(c,symbol,deep,lit,2);
   if(k===2)path(c,'M0 -12L0 12Q9 5 10 -7Z',lit);
   else if(k===0)path(c,'M2 -13L6 -13L-5 1Z',lit);
   else path(c,'M-2 -1L0 9L3 1L-1 -4Z',lit);
   oval(c,0,32,5,4,0,lacquer,deep,1.7);
   oval(c,0,32,2,1.7,0,lit);
   inks.set(k,a);return a
 }
 function shell(c,q,t,calm){
   const k=q.kind,[fire,ink,lit,mid]=palette[k],x=q.x,y=q.y;
   const a=unit((t-q.born)*4.3);
   c.save();c.globalAlpha*=a;c.translate(x,y);
   const hang=q.home-x-24,wind=calm?0:sin(t*2+q.n);
   const thread=c.createLinearGradient(0,-42,0,-365);
   thread.addColorStop(0,'#150f1bf2');thread.addColorStop(1,'#201b2600');
   line(c,0,-38,hang,-365,thread,3);
   line(c,0,-39,hang*.52,-207,'#f1c0837f',.8);
   for(let i=0;i<3;i++)oval(c,hang*(i*8+16)/320,-56-i*8,2.4,3,0,i===1?fire:edge,deep,1);
   glow(c,0,0,87+4*wind,k,.62);
   c.rotate(.04*wind);
   for(let j=-1;j<=1;j++){
     const wob=wind*8+sin(t*4+j*.9)*(calm?0:3),end=67-abs(j)*10;
     c.beginPath();c.moveTo(j*3,32);c.quadraticCurveTo(j*6,45,wob+j*7,end);
     c.strokeStyle=deep;c.lineWidth=4;c.stroke();c.strokeStyle=j?mid:lit;c.lineWidth=2;c.stroke();
     oval(c,wob+j*7,end,2,4,.1,fire,ink,1)
   }
   c.drawImage(lampArt(k),-56,-56,112,112);
   c.restore()
 }
 function bird(c,x,y,h,s,t,col){
   c.save();c.translate(x,y);c.rotate(h);c.scale(s,s);
   const flap=sin(t*24);
   c.save();c.scale(1,.82+flap*.54);
   path(c,'M6 -1L-11 -17L-21 -16L-37 -29L-23 -4L-6 4Z',col[3],col[0],1.4);
   path(c,'M6 -1L-37 -29L-14 -4Z',col[2]);
   c.restore();
   path(c,'M19 -2L7 -7L-12 -3L-35 -10L-19 1L-35 13L-6 5Z',col[0],col[2],1.5);
   c.save();c.scale(1,.74-flap*.58);
   path(c,'M7 0L-2 15L-31 28L-12 6Z',col[3],col[2],1.4);
   path(c,'M4 1L-30 27L-6 10Z',col[2]);c.restore();
   oval(c,8,-3,1.9,1.5,0,deep);c.restore()
 }
 function bolt(c,ax,ay,bx,by,salt,age){
   const dx=bx-ax,dy=by-ay,h=hypot(dx,dy)||1,amp=min(h*.09,15);
   c.beginPath();c.moveTo(ax,ay);
   for(let i=1;i<12;i++){
     const w=amp*sin(i*13.65+salt*22.1)*cos(i*4.29+salt)*sin(PI*i/12);
     c.lineTo(ax+dx*i/12+w*dy/h,ay+dy*i/12-w*dx/h)
   }
   c.lineTo(bx,by);c.strokeStyle='#268dff75';c.lineWidth=9;c.stroke();
   c.strokeStyle='#4deafd';c.lineWidth=4;c.stroke();c.strokeStyle=ivory;c.lineWidth=1.6;c.stroke()
 }
 function sparks(c,k,x,y,t,face,calm){
   if(t<0||t>.58)return;
   const u=t/.58,col=palette[k],n=calm?4:17;
   c.save();c.translate(x,y);c.globalAlpha*=1-u;
   glow(c,0,0,120*(1-u)+20,k,.66);
   for(let i=0;i<n;i++){
     const f=i*2.4,dx=cos(f)*(54+(i*27)%72)*(1-(1-u)**3),dy=sin(f)*u*(135+i*17%112)+u*u*110;
     c.save();c.translate(dx+u*face*41,dy);c.rotate(f+u*6);
     path(c,'M-7 -2L6 -3L8 1L-3 4Z',col[i%2?0:3],col[2],.8);c.restore()
   }
   c.restore()
 }
 function back(c,s,cam,calm){
   const q=s.arena?.lantern;
   if(!q||q.spent||abs(q.x-cam-640)>980)return;
   c.save();c.lineJoin='round';shell(c,q,s.time,calm);c.restore()
 }
 function front(c,s,cam,calm){
   const q=s.arena?.lantern||s.lastArena?.lantern;
   if(!q||!q.spent)return;
   const p=s.p,t=s.time,age=t-q.burst,k=q.kind;
   if(age>(k===2?8.7:3.6)||s.boss)return;
   c.save();c.lineCap='round';c.lineJoin='round';
   sparks(c,k,q.x,q.y,age,0,calm);
   for(const r of q.tracks){
     const d=t-r.begin;
     if(d<0||d>r.span+.48)continue;
     const u=unit(d/r.span);
     c.save();
     if(k===0){
       c.globalAlpha=unit(1-(d-r.span)/.27);
       bolt(c,q.x,q.y,mix(q.x,r.tx,u),mix(q.y,r.ty,u),r.i+1+(calm?0:Math.floor(t*20)),d)
     }else if(u<1){
       const i=r.i?1:-1,dx=r.tx-q.x,dy=r.ty-q.y;
       const pos=a=>[q.x+dx*a+i*132*sin(PI*a),q.y+dy*a-sin(PI*a)*(r.i?128:74)];
       const [x,y]=pos(u),[bx,by]=pos(u-.018);
       glow(c,x,y,53,k,.66);
       for(let j=0;j<2;j++){
         c.beginPath();
         for(let m=0;m<=10;m++){
           const [xx,yy]=pos(max(0,u-.024*m)),offset=j*7*sin(.25*m);
           c.lineTo(xx,yy+offset)
         }
         c.lineWidth=j?1.4:4;c.strokeStyle=j?'#fff3b8':'#ff471eae';c.stroke()
       }
       bird(c,x,y,Math.atan2(y-by,x-bx),.8+(1-u)*.2,calm?0:t,palette[k]);
     }
     if(r.at)sparks(c,k,r.tx,r.ty,t-r.at,Math.sign(r.tx-q.x),calm);
     c.restore()
   }
   if(k===2){
     const u=unit(age/.38);
     if(u<1){const x=mix(q.x,p.x,u),y=mix(q.y,p.y-75,u)-76*sin(PI*u);glow(c,x,y,49,k,.9);oval(c,x,y,7,7,0,'#ffec94',ivory)}
     if(q.shield>t){
       c.translate(p.x,p.y-80);c.globalAlpha=.68*unit((q.shield-t)*3);
       for(let i=0;i<3;i++){
         const a=t*2.7+tau*i/3,dx=cos(a)*49,dy=sin(a)*20;
         c.beginPath();c.ellipse(0,0,49,20,0,a-.91,a);c.lineWidth=1.6;c.strokeStyle='#ffcd71';c.stroke();
         c.save();c.translate(dx,dy);path(c,'M-4 0L0 -7L4 0L0 7Z','#ffc351','#fffbd6');c.restore()
       }
     }else if(q.saved)sparks(c,2,p.x-q.side*32,p.y-87,t-q.saved,-q.side,calm)
   }
   c.restore()
 }
 Object.assign(RainLanterns,{back,front})
})();
