// The captains of boss2.js publish the soonest danger and its answer
// (RainBoss.advice). Follow it the way a careful player would: hold the
// stroke, guard on the beat, leave the marked ground, then take the opening.
module.exports=function(s){
  const {p}=s,e=s.boss,brains=globalThis.RainBoss;
  if(!e||!(e.hp>0)||!e.haz||!brains?.advice||!brains[e.kind]?.step)return null;
  const i={move:0},a=brains.advice(s),d=e.x-p.x,dist=Math.abs(d);
  const go=(x,near=12)=>{const g=x-p.x;i.move=Math.abs(g)>near?Math.sign(g):0;return Math.abs(g)<=near};
  let calm=true;
  for(const q of s.shots){
    if(q.friendly)continue;
    if(q.vy>90&&q.kind!=='wave'){
      // Falling at him from a mask or a perch: judge the nearest approach.
      const rx=p.x-q.x,ry=p.y-62-q.y,v2=q.vx*q.vx+q.vy*q.vy,n=(rx*q.vx+ry*q.vy)/v2,miss=Math.abs(rx*q.vy-ry*q.vx)/Math.sqrt(v2);
      if(n>0&&miss<62){const left=n-50/Math.sqrt(v2);if(left<.5)calm=false;if(left<.1&&!p.parryCd)i.parry=true}
      continue;
    }
    if(!q.vx||(p.x-q.x)*q.vx<=0)continue;
    const t=(Math.abs(p.x-q.x)-38)/Math.abs(q.vx),y=q.y+q.vy*Math.max(0,t);
    if(y<p.y-135||y>p.y+12||t>.6)continue;
    if(t<.5)calm=false;
    if(q.kind==='wave'){if(t<.2&&p.ground)i.jump=true}
    else if(t<.1&&!p.parryCd)i.parry=true;
  }
  const t=a?a.in:9;
  if(a&&a.act==='parry'){
    if(t<.55)calm=false;
    if(t<.115&&!p.parryCd)i.parry=true;
    else if(t<.1&&p.parryCd>.02&&p.action!=='parry'&&!p.dashCd){i.dash=true;i.move=Math.sign(d)||1}
  }else if(a&&a.act==='jump'){
    if(t<.5)calm=false;
    if(t<.2&&p.ground)i.jump=true;
    // Caught in the air mid-stroke: no leap left, so meet it with the blade.
    else if(t<.115&&!p.parryCd)i.parry=true;
  }else if(a&&(a.act==='go'||a.act==='stay')){
    const there=go(a.x,a.act==='stay'?30:12);
    if(!there){calm=false;if(Math.abs(a.x-p.x)/430>t-.05&&!p.dashCd)i.dash=true}
  }else if(a&&(a.act==='climb'||a.act==='hop')){
    calm=false;const gap=Math.abs(a.x-p.x);go(a.x,20);
    if(p.ground&&(a.act==='hop'||gap<210))i.jump=true;
    if(!p.ground&&p.airJump&&p.vy>-60&&(p.y>a.y-30||gap>110))i.jump=true;
  }
  if(!calm||e.hidden||e.sealed)return i;
  const level=e.y>=p.y-150&&e.y-e.stats.height<=p.y-24;
  const free=!a||a.safe||a.act==='stay'||t>(a.act==='go'?.5+Math.abs(a.x-p.x)/390:.62);
  if(a&&a.act==='bow'){i.move=0;i.bow=p.energy>=21&&!p.duration;return i}
  if(level&&!(a&&a.act==='stay'&&dist>150)){
    if(!a||!i.move)i.move=dist>e.stats.r+70?Math.sign(d):0;
    if(dist<e.stats.r+120&&free){if(dist<40)i.move=0;i.attack=!p.lastAttack}
    else if(dist>330&&p.energy>=60&&free)i.bow=!p.duration;
  }else if(p.energy>=21&&free&&!p.duration&&p.ground)i.bow=true;
  if(a&&a.act==='stay'&&Math.abs(a.x-p.x)>30)i.move=Math.sign(a.x-p.x);
  return i;
};
