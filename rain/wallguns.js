/* Belgradkapı • first a range finder, then the gun on the garden wall.
   The callipers close as the lock takes. A solid ray never follows the player. */
(()=>{
  'use strict';
  const {sin,cos,abs,min,max,PI}=Math,ink='#170f20',hot='#ff4d32',core='#fff2b4';
  const sat=u=>min(1,max(0,u));
  function setup(s){
    if(!s.level.shells)return;
    s.wallGun={debris:[],seen:false,blast:-10,call:null,ready:.28};
  }
  function fire(s,a,b){
    let {x,y,demo}=b;
    a.blast=s.time;a.x=x;a.y=y;a.call=null;
    a.ready=s.time+(demo?.41:2.42);
    s.emit('crash',{x,y,kind:'ram',power:demo?.51:.81,wall:true,surface:'stone',face:-1});
    s.emit('wallGun',{x,y,phase:'impact'});
    if(demo)a.broken=true;
    else{
      const p=s.p,dir=p.x<x?-1:1;
      const stripped=RainFoes3.shell(s,x,y,136);
      if(abs(x-p.x)<123&&p.y>=y-98&&p.y<=y+154)RainSim.hurt(s,dir);
      if(stripped)s.emit('guard',{x,y,kind:'ram',height:169,puncture:true});
    }
  }
  function step(s,dt){
    const a=s.wallGun;
    if(!a||s.boss||s.done)return;
    const {time:t,p}=s;
    if(a.call){
      const b=a.call;
      if(!b.lock){
        if(!b.demo)b.x=p.x;
        if(t>=b.fix){
          b.lock=true;
          s.emit('wallGun',{phase:'lock',x:b.x,y:b.y});
        }
      }else if(t>=b.fire)fire(s,a,b);
      return;
    }
    if(a.ready>t||p.hp<=0)return;
    const zone=s.level.shells.find(q=>q.demo?!a.seen:p.x>=q.x-260&&p.x<=q.end&&p.y>q.y-230);
    if(!zone)return;
    const demo=!!zone.demo;
    if(demo)a.seen=true;
    a.call={demo,x:demo?zone.x:p.x,y:zone.y-(demo?200:0),at:t,
      fix:t+(demo?.51:.76),fire:t+(demo?.91:1.42),lock:false};
    s.emit('wallGun',{phase:'load',x:a.call.x,y:zone.y});
  }
  window.RainMortal={setup,step};
  if(typeof document==='undefined')return;
  function stroke(c,d,tint,w){
    c.strokeStyle=tint;c.lineWidth=w;c.stroke(d);
  }
  function line(c,x,y,u,v,color,w){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
    c.lineWidth=w;c.strokeStyle=color;c.stroke();
  }
  function stone(c,x,y,w,h,clad){
    c.fillStyle='#211a29';c.fillRect(x,y,w,h);
    c.fillStyle=clad?'#664444':'#4c3542';c.fillRect(x+1,y+1,w-3,h-3);
    c.fillStyle=clad?'#a46350':'#754d4b';c.fillRect(x+1,y+1,w-3,h*.49);
    c.fillStyle='#d18558';c.fillRect(x+2,y+1,w-6,1.6);
    c.fillStyle='#342132';c.fillRect(x+w-7,y+2,5,h-4);
    c.fillRect(x+3,y+h-5,w*.4,1.5);
  }
  // The ruined garden arch frames a slit of light. It stays broken on
  // backtracking, and its voussoirs fall into the moat, behind the street.
  function port(c,x,y,fallen,u){
    c.save();c.translate(x,y);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      for(let j=0;j<7;j++)stone(c,67+(j%2)*2,-20*(j+1),37,20,j%3===1);
      stone(c,61,-148,48,10,true);stone(c,58,-151,53,4,false);
      for(let j=0;j<7;j++){
        const down=fallen&&j>=2,age=max(0,u-(6-j)*.026);
        if(down&&age>.7)continue;
        c.save();
        if(down){
          c.globalAlpha=sat((.71-age)*6);
          c.translate(-age*(110+26*sin(j)),age*(910*age-176-40*cos(j)));
        }
        c.translate(0,-151);c.rotate(-.108-j*.214);c.translate(85,0);
        if(down)c.rotate(4*age);
        stone(c,-19,-10,38,20,j%2===1);c.restore();
      }
      c.restore();
    }
    if(!fallen){
      stone(c,-9,-261,18,44,true);
      c.fillStyle='#41172a';c.fillRect(-6,-256,12,32);
      line(c,-3,-239,0,-251,core,1.7);line(c,0,-251,3,-239,core,1.7);
    }
    c.restore();
  }
  const small=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function back(c,s,cam){
    const a=s.wallGun;if(!a)return;
    const demo=s.level.shells[0],now=s.time;
    if(abs(cam+640-demo.x)<982)port(c,demo.x,demo.y,a.broken,now-a.blast);
    const b=a.call;
    if(!b||abs(b.x-cam-640)>1020)return;
    c.save();c.translate(b.x,b.y);
    const q=sat((b.fire-now)/(b.fire-b.fix)),r=122;
    const aim=b.lock?hot:'#ffcc71';
    const g=c.createLinearGradient(0,-125,0,0);
    g.addColorStop(0,'#ff651000');g.addColorStop(1,b.lock?'#ea25134f':'#f8791711');
    if(!b.demo){
      c.fillStyle=g;c.fillRect(-r,-125,r*2,125);
      for(const d of [-1,1]){
        c.save();c.scale(d,1);
        line(c,0,-3,r,-3,ink,8);line(c,0,-3,r,-3,aim,3);
        for(let j=0;j<6;j++){
          const x=r-j*18;
          line(c,x,-4,x-6,-12,aim,j?1.7:3);
        }
        line(c,r,-2,r,-30,core,2);
        c.restore();
      }
    }
    if(!b.lock){c.setLineDash([13,10]);c.lineDashOffset=small?0:-now*80}
    line(c,375,-935,0,-14,ink,5);
    line(c,375,-935,0,-14,aim,b.lock?3:2);
    c.setLineDash([]);
    if(b.lock){
      const tr=6+q*580;
      line(c,tr*.4,-tr,tr*.4+17,-tr-42,hot,10);line(c,tr*.4,-tr,tr*.4+10,-tr-25,core,4);
    }
    c.translate(0,-24);
    for(let j=0;j<4;j++){
      c.rotate(PI/2);
      const x=12+q*18;
      line(c,x,-7,x,7,ink,5);line(c,x,-7,x,7,core,2);
      line(c,x,0,x+9,0,aim,2);
    }
    c.restore();
  }
  function front(c,s,cam){
    const a=s.wallGun;
    if(!a)return;
    const dt=s.time-a.blast;
    if(dt<0||dt>.85||abs(a.x-cam-640)>1030)return;
    c.save();c.translate(a.x,a.y);
    const alpha=sat(1-dt*1.21);
    c.globalAlpha=alpha;
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      const x=dt*315;
      for(let j=0;j<7;j++){
        const r=4+(j*7%9)+26*dt;
        c.fillStyle=j%2?'#b672426e':'#7741398c';
        c.beginPath();c.ellipse(x*.57+j*6,-r*.6-(dt*j*17),1.2*r,.76*r,0,0,PI*2);c.fill();
      }
      if(dt<.28&&!small){
        line(c,10,-5,dt*460,-5,hot,6*alpha);
        line(c,7,-8,dt*370,-8,core,3*alpha);
      }
      for(let j=0;j<(small?4:18);j++){
        const vx=50+(j*77)%308,vy=-135-(j*217)%489,
          px=vx*dt,py=dt*(vy+858*dt);
        if(py>8)continue;
        if(j%3){
          line(c,px,py,px-vx*.026,py-(vy+1716*dt)*.027,j%4?core:'#ff7149',2);
        }else{
          c.save();c.translate(px,py);c.rotate(j+dt*7);stone(c,-6,-4,10+j*.6,8+j*.3,j%2);c.restore();
        }
      }
      c.restore();
    }
    c.restore();
  }
  RainBoss.layers.push({back,front});
})();
