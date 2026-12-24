// The fight rule, on every live street: a stretch closes, its waves come on
// quickly, and the way is open the moment the last one falls. Walls outside a
// fight are looked for by akis.cjs.  node tests/alan.cjs [street]
'use strict';
global.window=global;
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
for(const f of ['levels','sim','techniques'])require('../rain/'+f+'.js');
const only=process.argv[2],{abs,max,min,sign,round}=Math;
const EDGE=24;
function enter(i,j,hz){
  const log=[],s=RainSim.create(i,{heart:2,power:2},(type,d)=>log.push({type,at:s?.time??0,...d}));
  RainArena.skip(s,s.arenas[j].x0);
  const a=s.arenas[j],b=RainArena.deckAt(s,a.x0+20,a.y,900),p=s.p;
  assert(b,'no floor at the start');
  const x=max(b.x+30,min(b.x+b.w-30,a.x0+20));
  Object.assign(p,{x,y:b.y,surface:b,safe:{x,y:b.y,surface:b},maxHp:900,hp:900});
  const fight=()=>{
    const n=round(s.time*hz),every=t=>n%round(t*hz)===0;
    const e=s.enemies.filter(e=>e.fight===a.n&&!e.entry&&e.hp>0).sort((q,w)=>abs(q.x-p.x)-abs(w.x-p.x))[0];
    const d=e?e.x-p.x:a.state==='wait'?1:0,k={move:e&&abs(d)<95?0:sign(d)};
    if(a.state==='wait'&&n&&every(2/3))k.jump=true;
    if(e){
      if(abs(d)<140&&every(.2))k.attack=true;
      if(abs(d)>300&&every(.75))k.bow=true;
      if(e.y<p.y-140&&every(.5)||p.y>e.y+60&&every(2/3))k.jump=true;
      if(e.y>p.y+90&&every(.55))k.down=k.jump=true;
    }
    return k;
  };
  return {s,a,p,log,tick:k=>RainSim.update(s,k,1/hz),fight};
}
let fights=0,slowGap=0,slowOpen=0,longest=0;
for(let i=0;i<RainLevels.length;i++){
  if(only!=null&&+only!==i)continue;
  const count=RainSim.create(i).arenas.length;
  assert(count>0,'street '+i+' has no fight');
  for(let j=0;j<count;j++){
    const hz=120,at=`street ${i} fight ${j}`,g=enter(i,j,hz),{s,a,p,log}=g;
    let empty=0,gap=0;
    for(let n=0;n<hz*60&&a.state!=='done';n++){
      g.tick(g.fight());
      // How long the ring stands with nobody in it, not even on the way in.
      const busy=a.state!=='live'||s.enemies.some(e=>e.fight===a.n&&e.hp>0);
      empty=busy?0:empty+1/hz;gap=max(gap,empty);
      if(s.arena){assert(p.x>=a.x0+EDGE-1e-6||a.state!=='live',at+' leaked west');assert(p.x<=a.x1-EDGE+1e-6,at+' leaked east')}
    }
    assert.equal(a.state,'done',at+' never ended');
    assert(gap<=.8,at+' waves '+gap.toFixed(2)+' s apart');
    const of=t=>log.filter(d=>d.type===t&&(d.n==null||d.n===a.n));
    assert.equal(of('arenastart').length,1,at);assert.equal(of('arenaclear').length,1,at);
    // Open: nothing holds him, and he can stand beyond the old edge.
    const falls=s.enemies.filter(e=>e.fight===a.n),clear=of('arenaclear')[0].at;
    assert(!falls.some(e=>e.hp>0),at+' cleared with a man standing');
    const last=log.filter(d=>d.type==='break'&&d.at<=clear+.02).at(-1)?.at??clear;
    slowOpen=max(slowOpen,clear-last);assert(clear-last<=.6,at+' opened '+(clear-last).toFixed(2)+' s late');
    assert.equal(s.arena,null,at);
    const y=p.y;Object.assign(p,{x:a.x1+60,y:min(y,a.y)-200,vx:0,vy:0,ground:false,surface:null});g.tick({move:1});
    assert(p.x>a.x1+50,at+' still holds him');
    fights++;slowGap=max(slowGap,gap);longest=max(longest,clear-of('arenastart')[0].at);
  }
  { // The curtain turns him back unhurt; after a fall the stretch is clean.
    const g=enter(i,0,120),{s,a,p,log}=g;
    for(let n=0;n<120*8&&a.state!=='live';n++)g.tick(g.fight());
    assert.equal(a.state,'live','street '+i+' did not close');
    const hurt=log.filter(d=>d.type==='hurt').length;
    const hp=p.hp;p.x=a.x1+40;RainArena.hold(s);
    assert(p.x<=a.x1-EDGE&&p.hp===hp&&log.some(d=>d.type==='arenaedge'),'street '+i+' curtain');
    assert.equal(log.filter(d=>d.type==='hurt').length,hurt);
    const again=RainSim.create(i,{});RainArena.restore(again,s);
    assert(!again.arena&&again.arenas.every(q=>q.state==='wait'||s.arenas[q.n].state==='done'),'street '+i+' retry');
  }
}
// The old seal is gone for good.
const dir=path.join(__dirname,'../rain');
for(const f of fs.readdirSync(dir))if(f.endsWith('.js')&&f!=='three.js')
  assert(!/\bs\.gate\b|updateLocks\s*\(s\)|targetsLeft|nextTarget|\.marked\b/.test(fs.readFileSync(path.join(dir,f),'utf8')),f+' still knows the seal');
console.log({fights,slowGap:+slowGap.toFixed(2),slowOpen:+slowOpen.toFixed(2),longest:+longest.toFixed(1)});
