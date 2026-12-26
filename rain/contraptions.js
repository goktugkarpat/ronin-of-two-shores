/* The street's one hidden verb: drop through a high deck and cut on the way
   down. A clean ambush strikes everyone below once and restores the dash. */
(() => {
  'use strict';
  const sim=window.RainSim;
  const {abs,sign,max,min,atan2,hypot,PI}=Math;
  const clamp=(x,lo=0,hi=1)=>min(hi,max(lo,x));
  const key=a=>window.RainInput?.label?.(a)||a.toUpperCase();
  const down=()=>window.RainInput?.device==='pad'?RainInput.padName('down'):window.RainInput?.keyName?.('down')||'↓';
  const gold='#efad55',ivory='#fff2bd',aqua='#68f2e4';
  function path(c,fill,edge,w,...points){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  }
  const line=(c,color,w,...a)=>path(c,null,color,w,...a);
  function shine(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+'98');g.addColorStop(.43,color+'3a');g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function accent(s,a,x,y,kind,color=aqua,tx=0,ty=0){
    a.fx.push({x,y,tx,ty,time:s.time,color,kind});
  }
  function caption(s,a,text,duration=.15,good=false){
    if(a.praiseUntil>s.time&&!good)return;
    a.prompt=text;a.until=s.time+duration;
    if(good){a.praiseUntil=a.until;a.tone=aqua}
  }
  // A grounded drop remains a plain drop. Only cutting during its first
  // beat opens the return edge. The landing sweep shares the original
  // strike id, armour rules, recoil and damage; a guard is never hit twice.
  // Any firm high deck will do. Glass, cloth, boats and wires will not.
  const frail=new Set(['glass','skylight','awning','skiff','ferry','cable','light','mahya','tram','winch','bridge']);
  function ambushFloor(s,p,b){
    if(!b?.thin||b.travel||b.move||b.goneUntil||frail.has(b.kind))return;
    if(p.duration||p.hook||s.signal?.visible||s.arriving||s.lockX!=null)return;
    for(const e of s.enemies){
      const f=e.surface;
      if(!f||f.thin||e.hp<=0||e.boss||abs(e.x-p.x)>142||abs(e.y-f.y)>20||
        f.y-b.y<144||f.y-b.y>420||p.x<f.x+110||p.x>f.x+f.w-110||window.RainArena.apart(s,e.x))continue;
      if(!s.rides.some(o=>o!==b&&!o.goneUntil&&o.thin&&o.y>b.y&&o.y<f.y&&
        o.x-85<p.x&&o.x+o.w+85>p.x))return f;
    }
  }
  function ambush(s,a,i,prev){
    const p=s.p;
    if(a.perch&&a.perch===prev&&i.down&&i.jump&&!p.ground&&p.vy>0){
      a.drop={floor:a.floor,x:p.x,y:prev.y,at:s.time};
      a.until=0;
    }
    a.perch=null;
    const d=a.drop;
    if(d){
      if(p.hook||p.vy<0||p.action==='hurt'||p.duration&&p.action!=='attack'||s.time-d.at>.64||abs(d.x-p.x)>186){
        a.drop=null;
        return;
      }
      if(!d.swing&&p.action==='attack'&&p.plungeSwing===p.swingId){
        d.swing=p.swingId;a.learnedDrop=true;
        accent(s,a,d.x,d.y,'burst',gold);
      }
      if(!p.ground)return;
      a.drop=null;
      if(!d.swing||p.surface!==d.floor||p.action!=='attack'||d.swing!==p.swingId)return;
      let hit=false;
      for(const e of s.enemies){
        if(e.surface!==d.floor||e.boss||abs(e.y-p.y)>28||abs(e.x-p.x)>147||window.RainArena.apart(s,e.x))continue;
        if(e.lastSwing===d.swing){hit=true;continue}
        if(e.hp<=0)continue;
        const dir=sign(e.x-p.x)||p.face,hp=e.hp;
        e.lastSwing=d.swing;
        sim.wound(s,e,3,dir,411,'blade');
        if(e.hp<hp)hit=true;
      }
      for(const dir of [-1,1])accent(s,a,p.x,p.y-45,'slash',gold,p.x+dir*132,p.y-56);
      if(hit){
        p.dashCd=0;
        accent(s,a,p.x,p.y-32,'burst',aqua);
        caption(s,a,'Ambush   ·   Dash restored',.66,true);
      }
      return;
    }
    if(p.ground){
      const f=ambushFloor(s,p,p.surface);
      if(f){
        a.perch=p.surface;a.floor=f;
        if(!a.learnedDrop)caption(s,a,down()+' + '+key('jump')+'   then   '+key('attack')+'   Ambush',.23);
      }
    }
  }
  function ambushArt(c,s,a){
    const d=a.drop;
    if(!d?.swing)return;
    const p=s.p;
    c.save();
    for(let j=-1;j<=1;j++){
      const x=32*j;
      const h=(p.y-d.y)*(.48+.16*j);
      c.beginPath();
      c.moveTo(d.x+x*1.4,p.y-87-h);
      c.quadraticCurveTo(p.x+x*.5,p.y-81-h*.26,p.x+x,p.y-24);
      c.lineTo(p.x+x+4,p.y-44);
      c.closePath();c.fillStyle=j===0?'#ffffdbe6':'#fca353bf';c.fill();
    }
    c.restore();
  }
  function streetStep(s,input,prev){
    if(s.done||s.p.hp<=0||s.boss||s.journey?.active)return;
    const a=s.streetWorks||(s.streetWorks={fx:[],prompt:null});
    if(a.fx.length&&s.time-a.fx[0].time>.6)a.fx.shift();
    ambush(s,a,input,prev);
  }
  function traces(c,a,t){
    for(const f of a.fx){
      const u=clamp((t-f.time)/.52);
      if(u>=1)continue;
      c.save();c.globalAlpha=1-u;
      if(f.kind==='slash'){
        c.translate(f.x,f.y);c.rotate(atan2(f.ty-f.y,f.tx-f.x));
        const r=hypot(f.ty-f.y,f.tx-f.x);
        c.globalAlpha=1-clamp(u*2.5);
        c.beginPath();c.moveTo(-32,38);
        c.quadraticCurveTo(r*.68,38,r+36,-55);
        c.quadraticCurveTo(r*.7,9,-32,38);
        c.fillStyle=ivory;c.fill();c.strokeStyle=f.color;c.lineWidth=2;c.stroke();
      }else{
        c.translate(f.x,f.y);shine(c,0,0,92,f.color);
        for(let j=0;j<12;j++){
          c.rotate(PI/6);
          line(c,f.color,2,15+u*69,0,29+u*(79+j%4*6),0);
        }
      }
      c.restore();
    }
  }
  function draw(c,s){
    const a=s.streetWorks;
    if(!a||s.journey?.active)return;
    c.save();c.lineCap=c.lineJoin='round';ambushArt(c,s,a);traces(c,a,s.time);c.restore();
  }
  const step=sim.update;
  sim.update=function(s,input,dt){
    const prev=s.p.surface;
    // Let go of Down once through the roof. A fresh attack still dives.
    const d=s.streetWorks?.drop;
    if(d&&!d.swing&&s.time-d.at<.32&&!s.p.ground&&input.attack&&!input.up&&
      !input.jump&&!s.p.hook&&s.p.vy>0&&!s.p.duration)input={...input,down:true};
    step(s,input,dt);
    if(dt>0)streetStep(s,input,prev);
  };
  window.RainMachines={draw,front(){}};
})();
