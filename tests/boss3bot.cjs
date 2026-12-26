'use strict';
// Local playthrough, also used by the whole-street runner. Only sends player
// inputs. Uses the same visible targets and timing information as the paint.
module.exports=function lastMortal(s,style='normal'){
  const p=s.p,e=s.boss;
  if(s.cleared&&s.mortal?.kind==='siege'&&p.x<s.mortal.R+32){
    // The new sloping decks don't exist in the map computed at street entry.
    // Watch the collapse from the approach, then simply walk over all three.
    const b=s.mortal;
    if(!b.drawbridge||b.rise<74)return {move:p.x>b.L+480?-1:0};
    return {move:1};
  }
  if(!e?.mortal||e.hp<=0)return null;
  const {abs,sign}=Math,i={move:0},t=s.time-e.at,left=e.until-s.time;
  const melee=style==='melee',archer=style==='bow';
  const go=(x,gap=14)=>i.move=abs(x-p.x)>gap?sign(x-p.x):0;
  const jump=()=>{if(p.ground)i.jump=true};
  function shoot(f,manual=false){
    if(p.duration||p.energy<21||s.shots.some(o=>o.kind==='arrow'&&(o.fixture===f||o.freeAim)))return;
    i.bow=true;
    if(manual)i.aim=Math.atan2(f.y-p.y+114,f.x-p.x);
  }
  function slash(x,pad=118){
    const dx=x-p.x;
    go(x,76);
    if(abs(dx)<=pad){
      if(sign(dx)!==p.face&&abs(dx)>12)i.move=sign(dx);
      i.attack=!p.lastAttack;
    }
  }
  function interact(f,manual=false){
    if(!f)return;
    if(melee||!archer&&abs(f.x-p.x)<140)slash(f.x,131);
    else shoot(f,manual);
  }
  const target=()=>e.nodes.filter(f=>f.live&&!f.broken&&!f.manual)
    .sort((a,b)=>abs(p.x-a.x)-abs(p.x-b.x))[0];
  if(e.move==='intro'){go(e.C-183);return i}
  if(e.duel){
    const a=e.swing,d=abs(e.x-p.x);
    if(e.move==='shoulder'&&a){
      if(left<.131&&d<=a.reach+abs(a.landing-a.origin)+18&&p.action!=='parry'){
        if(!p.parryCd&&!melee)i.parry=true;
        else if(!p.dashCd){i.move=-a.dir;i.dash=true}
      }
      return i;
    }
    if(e.move==='edge'){
      if(!p.parryCd&&!p.dashCd&&p.action!=='dash'&&p.action!=='parry'&&t<.12&&d>125)i.parry=true;
      return i;
    }
    if(archer&&e.hp>1&&p.energy>=21&&d>125)shoot(e);
    else slash(e.x,155);
    return i;
  }
  switch(e.kind){
    case 'siege':{
      if(e.move==='lock'||e.move==='lob'||e.move==='barrage'){
        if(e.move==='lock'&&t>.08&&t<.16&&!p.dashCd){
          i.move=e.shotX<e.C?1:-1;i.dash=true;
        }
        if(e.move==='lob'&&e.heat.some(x=>abs(p.x-x)<111))jump();
        break;
      }
      if(e.move==='piston'||e.move==='shock'){
        const until=abs(p.x-e.pinion.x)/705+(e.move==='piston'?left:-t);
        if(until<.27&&until>=-.05)jump();
      }
      if(e.pinion&&!e.pinion.broken){
        if(archer&&p.energy>=21)shoot(e.pinion);else slash(e.pinion.x);
      }else go(e.L+(e.round===1?412:905));
      break;
    }
    case 'nermin':{
      if(e.move==='vault'&&left<.29)jump();
      else if(e.move==='snag')slash(e.x);
      else if(e.move==='stitch'){
        if(melee&&!target())go(e.C-120);
        else interact(target());
        const threat=e.threads.some(f=>!f.broken&&f.snap>s.time&&f.snap-s.time<.265&&
          p.x>Math.min(f.from,f.x)-19&&p.x<Math.max(f.from,f.x)+19&&abs(p.x-f.x)>43);
        if(threat){jump();i.attack=i.bow=false}
      }
      break;
    }
    case 'rauf':{
      if(e.move==='roll'){
        const crane=e.craneX-e.rollDir*(t/1.25-.47)*1200;
        if(abs(p.x-crane)<129&&!p.dashCd){i.move=e.rollDir;i.dash=true}
      }else if(e.move==='engine'&&left<.55&&abs(e.target-p.x)<116){
        if(!p.dashCd){i.move=sign(e.C-p.x)||1;i.dash=true}
      }else if(e.move==='board'&&!melee&&!p.hook){
        go(e.C,98);if(s.nearHook){i.grapple=true;i.up=true}else slash(e.C);
      }else if(e.move==='fire'&&t<.19)jump();
      else interact(target());
      break;
    }
    case 'leyla':{
      const f=e.cars?.[e.real];
      if(!f)break;
      if(e.move==='tune')go(f.x,74);
      if(e.move==='onair')interact(f,true);
      if(e.move==='exit'&&e.hp>e.floorHP){
        if(archer&&p.energy>=21)shoot(e);else slash(e.x);
        if(p.y-e.y>141&&p.ground&&abs(p.x-e.x)<190)jump();
      }
      if(e.move==='broadcast'&&left<.25||e.move==='signal'&&abs(abs(p.x-e.speaker)-t*816)<247)jump();
      break;
    }
    case 'kenji':{
      if(e.move==='record'){
        const next=e.columns.find(k=>!k.broken&&!e.cuts.some(q=>k.x>=Math.min(q.x,q.X)-19&&k.x<=Math.max(q.x,q.X)+19));
        if(next){
          if(archer)shoot(next,true);else slash(next.x);
        }else go(e.L+140);
      }else if(e.move==='playback'||e.move==='rewind')go(e.L+136);
      else if(e.move==='split'&&left<.27){i.move=p.x<e.C?1:-1;i.dash=true}
      break;
    }
    case 'suna':{
      if(e.move==='listen'&&!e.redirect){
        const f=target();
        if(!melee)shoot(f);else if(f)slash(f.x);
      }else if(e.move==='lower'){
        if(left<.16&&abs(p.x-e.x)<348)jump();
      }else if(e.move==='gallop'){
        if((p.x-e.x)*e.face<436&&(p.x-e.x)*e.face>36)jump();
        if(!p.dashCd&&(p.x-e.x)*e.face<276&&(p.x-e.x)*e.face>66&&p.y>e.G-136){
          i.move=-e.face;i.dash=true;
        }
      }else if(e.move==='pinned')interact(target());
      if(e.move==='water'||e.move==='bore'){
        const until=abs(p.x-e.x)/760+(e.move==='water'?left:-t);
        if(until<.24&&until>-.08)jump();
      }
      break;
    }
    case 'sinan':
      if(e.move==='focus')go(e.shadow,30);
      else if(e.move==='junction'||e.move==='flash'||e.move==='lastlink')interact(e.joint);
      else if(e.move==='shadow'&&left<.38&&abs(e.target-p.x)<140){
        i.move=sign(e.C-p.x)||1;i.dash=true;
      }else if(e.move==='plant'||e.move==='retrieve')slash(e.railX);
      else if(e.move==='unlock')interact(e.catch);
      break;
  }
  return i;
};
