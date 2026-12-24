/* The Sunken Empire. Techniques share the existing attack, cable and hit
   state machines. No profile changes or new buttons required. */
(() => {
  'use strict';
  const sim=window.RainSim, step=sim.update;
  const {abs,min,max,sign,hypot,PI}=Math;
  const live=e=>e.hp>0&&(!e.boss||e.awake);
  const center=e=>e.y-e.stats.height*.55;
  function pulse(s,type,x,y,dx=0,dy=0,span=.2) {
    s.tech.fx.push({type,x,y,dx,dy,span,t:s.time});
  }
  function chain(s,e,q){
    // Only an arrow that landed can conduct. Never through an arena's curtain.
    if(e.hitAt!==s.time||e.hitSource!=='bow')return;
    const used=[e];
    let x=e.x,y=center(e);
    pulse(s,'spark',x,y);
    for(let i=0;i<2;i++){
      let target=null,dist=570;
      for(const other of s.enemies){
        if(!live(other)||used.includes(other)||window.RainArena.apart(s,other.x))continue;
        const d=hypot(x-other.x,y-center(other));
        if(d<dist){dist=d;target=other}
      }
      if(!target)break;
      const x2=target.x,y2=center(target);
      pulse(s,'bolt',x,y,x2-x,y2-y,.25);
      used.push(target);
      sim.wound(s,target,3-i,sign(x2-x)||sign(q.vx)||1,132,'bow');
      x=x2;y=y2;
    }
  }
  function pursue(s,input){
    const p=s.p,dir=sign(input.move)||p.face;
    // Aim the cord at a patrol on clear ground. Ordinary grapple remains
    // available over open water, or if no one is in reach.
    let victim=null,range=512;
    for(const e of s.enemies){
      const d=(e.x-p.x)*dir;
      if(!live(e)||e.role==='drone'||d<158||d>=range||abs(e.y-p.y)>210||
         window.RainArena.apart(s,e.x)||e.surface?.thin)continue;
      victim=e;range=d;
    }
    if(!victim)return false;
    const e=victim,b=e.surface;
    if(!b||b.w<200)return false;
    const endX=min(b.x+b.w-38,max(b.x+38,e.x-dir*92));
    if((endX-p.x)*dir<58)return false;
    p.hook={x:e.x,y:center(e),startX:p.x,startY:p.y,endX,endY:b.y-9,lift:72};
    Object.assign(p,{action:'grapple',duration:max(.22,range/1340),actionTime:0,progress:0,
      ground:false,surface:null,face:dir,vx:0,vy:0,inputJump:0,inputHook:0,coyote:0,
      drift:0,canopy:false,wall:0,airJump:true,airDash:true,energy:p.energy-18,regenWait:.45});
    s.nearHook=s.nearRail=s.slingOrigin=null;
    s.tech.pull=e;
    s.emit('hook',{x:p.x,y:p.y,face:dir,targetX:e.x,targetY:center(e),rail:false});
    return true;
  }
  function danger(s){
    const p=s.p;
    return s.shots.some(q=>!q.friendly&&abs(q.x-p.x)<82&&abs(q.y-p.y+72)<86&&(q.x-p.x)*q.vx<0)||
      s.enemies.some(e=>live(e)&&e.action==='attack'&&!e.hit&&e.move!=='shot'&&e.move!=='volley'&&
        e.progress<.30&&abs(e.y-p.y)<128&&(p.x-e.x)*e.face>=-10&&abs(e.x-p.x)<e.range+24);
  }
  // Slipping a committed blow at the last moment pays at once, in full
  // speed: breath, cover and the next dash. Time itself never bends.
  function evade(s){
    const p=s.p;
    if(p.action!=='dash')return;
    p.energy=min(p.maxEnergy,p.energy+16);
    p.invulnerable=max(p.invulnerable,.3);p.dashCd=min(p.dashCd,.2);
    pulse(s,'echo',p.x,p.y-72,p.face,0,.25);
    s.emit('evade',{x:p.x,y:p.y,face:p.face});
  }
  sim.update=function(s,input,dt){
    if(s.done||dt<=0||s.p.hp<=0)return step(s,input,dt);
    const p=s.p,t=s.tech||(s.tech={fx:[],wall:0,storm:0});
    const dodge=input.dash&&!p.dashCd&&p.action!=='dash'&&danger(s);
    if(s.index<7){
      while(t.fx.length&&s.time-t.fx[0].t>t.fx[0].span)t.fx.shift();
      step(s,input,dt);
      if(dodge)evade(s);
      return;
    }
    while(t.fx.length&&s.time-t.fx[0].t>t.fx[0].span)t.fx.shift();
    if(p.ground)t.wall=0;
    if(p.wall&&input.up&&input.move*p.wall>0&&!input.jump&&!p.duration&&t.wall<.36){
      p.vy=-530;t.wall+=dt;
      if((t.dust||0)<s.time){
        pulse(s,'spark',p.x+p.wall*16,p.y-15);
        t.dust=s.time+.075;
      }
    }
    if(input.up&&input.grapple&&!p.duration&&!p.hook&&p.energy>=18&&pursue(s,input)){
      input={...input,grapple:false};
    }
    if(t.pull&&p.hook){p.hook.x=t.pull.x;p.hook.y=center(t.pull)}
    const counter=p.counterAt,air=!p.ground,oldSwing=p.swingId;
    const storm=input.down&&input.attack&&!p.lastAttack&&p.ground&&p.energy>=p.maxEnergy&&
      !p.duration&&!p.surface?.waiting&&!input.jump&&!input.parry&&!input.dash&&!input.bow;
    if(storm)p.comboWindow=0;
    if(t.storm){
      if(input.jump||input.parry||input.dash||input.grapple||p.action==='hurt'||!p.ground)t.storm=0;
      else input={...input,attack:true,up:false};
    }
    if(input.bow&&input.down&&p.energy>=35&&!p.duration)t.charge=s.time+.23;
    p.thunder=t.charge>s.time&&p.energy>=35?chain:null;
    p.stormy=storm||t.storm>0;
    const fired=p.fired;
    step(s,input,dt);
    if(p.thunder&&p.action==='bow'&&p.fired&&!fired){
      p.energy=max(0,p.energy-14);t.charge=0;
      pulse(s,'spark',p.x+p.face*55,p.y-112);
    }
    p.thunder=null;
    if(s.done||p.hp<=0)return;
    if(t.pull&&!p.hook){
      if(p.vy>=0&&p.action!=='hurt'){
        p.inputStrike=.21;p.strikeMode='';p.riposteUntil=s.time+.19;
        p.counterFace=p.face;
        pulse(s,'spark',p.x,p.y-84);
      }
      t.pull=null;
    }
    if(dodge)evade(s);
    if(air&&counter!==p.counterAt&&p.deflected){
      // Keep the ballistic arc intact so a ranged parry cannot spoil a landing.
      p.inputStrike=.32;
      pulse(s,'spark',p.x,p.y-115);
    }
    if(storm&&oldSwing!==p.swingId){
      p.energy=0;p.regenWait=.86;t.storm=3;
    }
    if(t.storm&&oldSwing!==p.swingId){
      p.duration*=.72;
      t.sweep=p.swingId;
      t.storm--;
    }
    if(t.sweep===p.swingId&&p.action==='attack'&&p.progress>=.275){
      t.sweep=null;
      pulse(s,'crescent',p.x,p.y-78,p.face,p.combo,.16);
      for(const e of s.enemies){
        if(!live(e)||abs(p.x-e.x)>218||abs(p.y-78-center(e))>145)continue;
        sim.wound(s,e,2,sign(e.x-p.x)||p.face,108,'blade');
      }
    }
  };
  function draw(c,s) {
    if(!s.tech)return;
    const {tech:t,p}=s;
    c.save();c.lineCap='round';
    for(const q of s.shots){
      if(!q.chain)continue;
      c.strokeStyle='#72f8ff';c.lineWidth=3;
      c.beginPath();c.moveTo(q.x,q.y);c.lineTo(q.x-q.vx*.065,q.y-q.vy*.065);c.stroke();
    }
    for(const f of t.fx){
      const k=(s.time-f.t)/f.span;
      if(k>=1)continue;
      c.save();c.translate(f.x,f.y);
      c.globalAlpha*=1-k*k;
      c.beginPath();
      if(f.type==='bolt'){
        c.moveTo(0,0);
        for(let j=1;j<=14;j++)c.lineTo(f.dx*j/14,f.dy*j/14+(j===14?0:(j%2?1:-1)*(6+j%5*2)));
      }else if(f.type==='spark'){
        for(let j=0;j<7;j++){
          c.rotate(2*PI/7);const r=4+24*k;
          c.moveTo(r,0);c.lineTo(r+15-j,2);
        }
      }else if(f.type==='echo'){
        for(let j=-2;j<=2;j++){
          c.moveTo(-35*f.dx,j*22);c.lineTo((p.x-f.x)*.84,j*17);
        }
      }else{
        c.scale(f.dx,1);c.rotate(f.dy===2?.25:-.24);
        c.ellipse(0,0,184+k*44,57+k*25,0,k*2-2.75,k*2+1.76);
      }
      c.lineWidth=7;c.strokeStyle=f.type==='crescent'?'#d34257':'#237ea9';c.stroke();
      c.lineWidth=2.5;c.strokeStyle=f.type==='crescent'?'#ffe9a6':'#c7ffff';c.stroke();
      c.restore();
    }
    c.restore();
  }
  window.RainTech={draw};
})();
