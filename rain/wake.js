/* Wake cut. The release, not a new button, stores the line's momentum.
   Travel time, collisions and the brushstroke share one centreline. */
(()=>{
 'use strict';
 const {sin,cos,hypot,max,min,abs,PI}=Math;
 const clamp=x=>max(0,min(1,x));
 const blocked=s=>s.boss&&s.boss.kind!=='nermin';
 function arm(s,h,how){
   if(!how||how==='jump'||!h.anchor||blocked(s))return;
   const p=s.p;
   s.wake={start:s.time,until:s.time+.52,spent:false,dir:h.dir,origin:p.x,y:p.y-90,anchor:h.anchor};
 }
 function cut(s){
   const w=s.wake,p=s.p;
   if(!w||w.spent||p.ground||s.time>w.until||p.face!==w.dir||p.plungeSwing===p.swingId||blocked(s)||s.done)return;
   w.spent=true;
   const x=p.x+p.face*54,y=p.y-89;
   // The blade can lean toward a patrol below the arc, but cannot turn
   // around, chase a target behind a shutter, or see through the roof.
   let slope=.30,best=710;
   for(const e of s.enemies){
     if(!allowed(s,e))continue;
     const dx=(e.x-x)*w.dir,dy=e.y-e.stats.height*.57-y;
     if(dx<102||dx>594||dy>380||dy< -212)continue;
     const dist=hypot(dx,dy);if(dist>=best)continue;
     best=dist;slope=max(-.6,min(1.32,dy/dx));
   }
   const vx=1380/hypot(1,slope);
   const q={x,y,dir:w.dir,dx:vx*w.dir,dy:slope*vx,swing:p.swingId,t:s.time,travel:0,hits:[],flash:[],done:0};
   (s.wakes||(s.wakes=[])).push(q);
   s.emit('wakeCut',{x,y,face:w.dir});
 }
 function allowed(s,e){
   return e.hp>0&&!e.boss&&!e.hidden&&!e.entry&&!e.removed&&e.shiftTo==null&&
     (!s.arena||e.fight===s.arena.n)&&!RainArena.apart(s,e.x)
 }
 function step(s,dt){
   if(s.wake&&(s.p.ground||s.p.hp<=0||s.time>s.wake.until||s.p.hook||s.p.action==='hurt'))s.wake=null;
   const list=s.wakes;if(!list?.length)return;
   for(let i=list.length-1;i>=0;i--){
     const w=list[i];
     if(w.done){if(s.time-w.done>.26)list.splice(i,1);continue}
     const steps=max(1,Math.ceil(dt*1380/13));
     for(let j=0;j<steps&&!w.done;j++){
       const x=w.x+w.dx*dt/steps,y=w.y+w.dy*dt/steps;
       w.travel+=dt*1380/steps;
       if(w.travel>605||blocked(s)||s.p.hp<=0||s.done||RainArena.apart(s,x)||RainParkour.solidAt(s,x,y,7)){
          w.done=s.time;break
       }
       w.x=x;w.y=y;
       if(s.boss?.kind==='nermin')RainBoss.nermin.wakeHit(s,s.boss,w);
       for(let k=s.shots.length-1;k>=0;k--){
         const bolt=s.shots[k];
         if(bolt.life<=0||bolt.friendly||bolt.kind!=='bolt'||bolt.source?.boss||abs(bolt.x-x)>23||abs(bolt.y-y)>50)continue;
         s.shots.splice(k,1);
         w.flash.push({x:bolt.x,y:bolt.y,t:s.time});
         s.emit('guard',{x:bolt.x,y:bolt.y,face:w.dir})
       }
       for(const e of s.enemies){
         if(!allowed(s,e)||w.hits.includes(e)||abs(e.x-x)>e.stats.r+12||y<e.y-e.stats.height-24||y>e.y+18)continue;
         // A single sword swing never deals its melee damage twice.
         if(e.lastSwing===w.swing||e.hitSource==='blade'&&s.time-e.hitAt<.24)continue;
         w.hits.push(e);w.flash.push({x,y,t:s.time});
         RainSim.wound(s,e,2,w.dir,112,'wake',{type:'wake',angle:Math.atan2(w.dy,w.dx),power:.44});
         // A fast runner can catch the same target a frame after the wave.
         if(s.p.swingId===w.swing&&e.hitAt===s.time&&e.hitSource==='wake')e.lastSwing=w.swing;
         if(w.hits.length===2){w.done=s.time;break}
       }
     }
   }
 }
 window.RainWake={arm,cut,step};
 if(typeof document==='undefined')return;
 const wing=new Path2D('M-112 -77 Q36 -23 -52 69 Q4 -7 -112 -77Z');
 const edge=new Path2D('M-97 -71 Q25 -13 -50 67 Q10 -11 -97 -71Z');
 const flare=new Path2D('M-148 -92 Q7 -35 -10 13 Q-24 -29 -148 -92Z');
 const speck=new Path2D('M-6 0Q-3 -5 7 0L2 3Z');
 function draw(c,s,cam,quiet){
   const p=s.p,t=s.time,l=s.wake;
   if(l&&!l.spent&&!quiet){
     const alpha=clamp((l.until-t)*9),span=min(140,max(7,(p.x-l.origin)*l.dir));
     c.save();c.globalAlpha*=alpha;c.translate(p.x,p.y-87);c.scale(l.dir,1);
     for(let j=0;j<3;j++){
       const y=j*7-7;
       c.beginPath();c.moveTo(-21,y);c.quadraticCurveTo(-span*.5,y+18*sin((t-l.start)*12+j),-span-j*15,y+(l.y-p.y+82)*.56);
       c.strokeStyle=['#ff513ae0','#ffde90ec','#ffd36b90'][j];c.lineWidth=2.4-j*.65;c.stroke()
     }
     c.restore()
   }
   if(!s.wakes?.length)return;
   for(const q of s.wakes){
     if(abs(cam+640-q.x)>930)continue;
     c.save();c.translate(q.x,q.y);c.scale(q.dir,1);c.rotate(Math.atan2(q.dy,abs(q.dx)));
     const age=t-q.t,f=q.done?clamp(1-(t-q.done)*7):1;
     c.globalAlpha*=f;c.scale(.73+.27*clamp(age*12),.65+.35*clamp(age*9));
     if(!quiet){
       c.fillStyle='#ff441d7a';c.fill(flare);
       c.save();c.translate(-20,0);c.fillStyle='#a31b326f';c.fill(wing);c.restore();
       c.strokeStyle='#ffce7e54';c.lineWidth=1;c.stroke(wing)
     }
     c.fillStyle='#ee392c';c.fill(wing);c.fillStyle='#fff3bc';c.fill(edge);
     c.strokeStyle='#fffeec';c.lineWidth=1.65;c.stroke(edge);
     if(!quiet)for(let j=0;j<12;j++){
       const r=(age*2.5+j*.618)%1;
       c.save();c.translate(-r*156-19,sin(j*2.399+age*4)*(43+27*r));c.rotate(-.32+sin(j)*.38);
       c.globalAlpha*=1-r;c.fillStyle=j%2?'#ff684d':'#ffe99a';c.fill(speck);c.restore()
     }
     c.restore();
     for(const g of q.flash){
       const u=(t-g.t)/.23;if(u>1)continue;
       c.save();c.translate(g.x,g.y);c.globalAlpha*=1-u;c.fillStyle='#fff3ba';
       for(let i=0;i<7;i++){c.rotate(2.399);c.fillRect(6+u*(26+i*3),-1,12-7*u,2)}
       c.restore()
     }
   }
 }
 RainWake.draw=draw;
})();
