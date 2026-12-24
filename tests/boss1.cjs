/* How a careful player answers the Collector, the Ferryman and the Janissary.
   Reads only what the screen shows: marks, tells, hazards. null: not our boss. */
const {abs,sign,min,max}=Math,clamp=(x,a,b)=>min(b,max(a,x));
module.exports=function(s){
  const b=s.b1,p=s.p,e=b?.e;
  if(!b||!s.boss||e!==s.boss||e.hp<=0||p.hp<=0||p.hook)return null;
  const i={move:0},t=h=>s.time-h.at;
  if(b.intro)return i;
  const d=e.x-p.x,on=p.ground&&p.surface,lo=b.x+44,hi=b.x+b.w-44;
  // ---- ground that is about to hurt
  const bad=[];let leapNow=false,guard=false;
  const zone=(x,r)=>bad.push([x-r,x+r]);
  for(const h of b.haz){
    const q=t(h),near=abs(h.x-p.x);
    if(h.type==='pour'&&!h.burst&&q<h.tell+h.live)zone(h.x,h.w+26);
    if(h.type==='stile'&&!h.off&&q>-.1&&q<h.tell+.2&&near<88){if(q>h.tell-.17)leapNow=true}
    if(h.type==='mark')zone(h.x,h.r+(h.lock?52:20));
    if(h.type==='crash'&&!h.on)zone(h.x+h.w/2,h.w/2+30);
    if(h.type==='shell'&&!h.back&&!(h.dud&&q>h.fly&&q<h.fly+h.dud-.55)&&q>h.fly-.75)zone(h.x1,h.r+28);
    if(h.type==='fire'&&q<h.live)zone(h.x,h.w+22);
    if(h.type==='lane'&&q>h.tell-.45&&q<h.tell+.16)zone(h.x+h.w/2,h.w/2+4);
    if(h.type==='swell'&&q>h.tell){const g=(p.x-h.x)*h.dir;if(g>0&&g<150)leapNow=true;if(g>-60&&g<60&&!on&&p.vy>-60&&p.airJump)i.jump=true}
    if(h.type==='ring'&&!h.back){const g=(p.x-h.x)*(h.vx||h.dir);if(near<120&&g>0)near<86?guard=true:0}
    if(h.type==='barrel'&&!h.broken&&!h.back&&near<74&&h.y>b.y-90)guard=true;
    if(h.type==='kazan'&&!h.back&&near<118)guard=true;
    if(h.type==='volley'&&q>h.tell-.14&&q<h.tell+.09){if(h.lift<100)leapNow=true;else if(on)guard=true}
    if(h.type==='hand'&&h.on){const x=h.x+Math.tan(h.a)*(p.y-70-h.y);if(abs(x-p.x)<74)guard=true}
  }
  if(b.spinning)zone(e.x,338);
  if(b.spinning&&b.anchor){const a=b.anchor,low=b.spinning.low;const turn=b.spinning.k%2?b.spinning.side:-b.spinning.side,g=(p.x-a.x)*turn;if(low&&g>-20&&g<235&&on)leapNow=true}
  for(const q of s.shots)if(!q.friendly&&(q.x-p.x)*q.vx<0&&abs(q.x-p.x)<83)guard=true;
  // ---- climb out of the coins
  const tide=b.haz.find(h=>h.type==='tide');
  if(tide&&t(tide)<tide.tell+tide.live+.6){
    const deck=b.decks.filter(q=>q.slot!==1).sort((m,n)=>abs(m.x+150-p.x)-abs(n.x+150-p.x))[0];
    if(deck){
      if(p.surface===deck){i.move=abs(p.x-deck.x-150)>90?sign(deck.x+150-p.x):0;if(guard&&!p.parryCd)i.parry=true;else if(p.energy>40)i.bow=true;return i}
      const g=clamp(p.x,deck.x+40,deck.x+260)-p.x;i.move=abs(g)<8?0:sign(g);
      if(on&&abs(g)<90)i.jump=true;else if(!p.ground&&p.vy>-120&&p.y>deck.y-10&&p.airJump)i.jump=true;
      return i;
    }
  }
  // ---- his blade
  if(!e.hidden&&abs(e.y-p.y)<80){
    const left=e.action==='windup'?(1-e.progress)*e.duration:9,reach=e.move==='rush'?260:182;
    if((e.move==='slam'||e.move==='slash'||e.move==='rush')&&b.tell!==false&&abs(d)<reach&&left<.09)guard=true;
  }
  if(leapNow&&on){i.jump=true;return i}
  if(guard&&!p.parryCd){i.parry=true;return i}
  // ---- openings the stage hands out
  const a=b.anchor;
  if(a?.m==='stuck'){if(abs(a.x-p.x)<620)i.grapple=true;i.move=sign(a.x-p.x);return i}
  if(a&&(a.m==='pin'||a.m==='pinned')&&e.action!=='stunned')return i;
  let goal=e.hidden?p.x:clamp(p.x,e.x-104,e.x+104),hit=!e.hidden&&abs(d)<152&&abs(e.y-p.y)<120;
  const dud=b.haz.find(h=>h.type==='shell'&&h.dud&&!h.back&&t(h)>h.fly&&t(h)<h.fly+h.dud-.5);
  const flag=b.sancak&&!b.sancak.fell&&!b.sancak.gone?b.sancak:null;
  if(dud&&abs(dud.x-p.x)<420){goal=clamp(p.x,dud.x-86,dud.x+86);hit=abs(dud.x-p.x)<112}
  else if(flag&&abs(flag.x-p.x)<500&&abs(d)>150){goal=clamp(p.x,flag.x-80,flag.x+80);hit=abs(flag.x-p.x)<110}
  const face=dud?dud.x:flag&&abs(d)>150&&abs(flag.x-p.x)<110?flag.x:e.x;
  const gold=s.nearKnot;
  if(gold&&p.energy>=21&&!p.duration&&!hit&&on)i.bow=true;
  // ---- stand where nothing lands
  const safe=x=>x>lo&&x<hi&&!bad.some(z=>x>z[0]&&x<z[1]);
  if(!safe(goal)){let best=null;for(let k=0;k<=640;k+=12)for(const g of [-1,1])if(best==null&&safe(p.x+k*g))best=p.x+k*g;if(best!=null)goal=best}
  const gap=goal-p.x;
  i.move=abs(gap)<8?0:sign(gap);
  if(!i.move&&hit){i.attack=true;if((face-p.x)*p.face<0)i.move=sign(face-p.x)}
  if(i.move&&on&&b.haz.some(h=>h.type==='fire'&&(h.x-p.x)*i.move>0&&(h.x-p.x)*i.move<h.w+44))i.jump=true;
  if(!safe(p.x)&&abs(gap)>90&&!p.dashCd&&bad.length)i.dash=true;
  if(!hit&&!i.move&&!i.bow&&!e.hidden&&abs(d)>160&&p.energy>60)i.bow=true;
  if(p.wall)i.jump=true;
  return i;
};
