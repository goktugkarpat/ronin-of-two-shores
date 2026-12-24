// Random button masher. node tests/maymun.cjs [seed] [street] [seconds]
// Every street gets a minute of nonsense input spread over its whole length.
// Nothing may throw, turn into NaN, leave the world, freeze or pile up.
'use strict';
require('./play.cjs');
for(const f of ['techniques','contraptions','journey','signal','bloom','patrol','finale'])require('../rain/'+f+'.js');
const seed0=+process.argv[2]||1,only=process.argv[3]?+process.argv[3]:null,seconds=+process.argv[4]||60;
const problems=new Map(),tally={streets:0,frames:0,deaths:0,rescues:0,exits:0,jumps:0,cuts:0};
const fin=Number.isFinite;
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function note(key,text){const o=problems.get(key);if(o)o.n++;else problems.set(key,{n:1,text})}
function session(i,part,parts,span){
  const seed=seed0*7919+i*101+part,R=rng(seed),hz=[60,120,165][part%3],dt=1/hz,run={ids:[]};
  let s,over='',last=[],falls=[];
  const emit=(t,d)=>{
    if(t==='rescue'){tally.rescues++;falls.push(s.time)}
    if(t==='jump')tally.jumps++;if(t==='swing')tally.cuts++;
    RainBloom.event(s,t,d);
    if(RainJourney.event?.(s,t,d)||RainSignal.event(s,t,d))return;
    if(t==='exit'||t==='death')over=t;
    if(t==='nameSaved')run.ids.push(d.id);
  };
  const open=()=>{
    over='';s=RainSim.create(i,{wind:part%2,focus:part%3},emit);
    RainJourney.restore(s,run);RainSignal.create(s,run);RainFinale.create(s);RainBloom.create(s);RainPatrol.setup(s);
    if(part){ // Start somewhere along the street, on the lowest solid deck there.
      const p=s.p,x=RainLevels[i].width*part/parts;
      const b=s.surfaces.filter(b=>!b.goneUntil&&b.x+40<=x&&b.x+b.w-40>=x).sort((a,b)=>b.y-a.y)[0]||
        s.level.platforms.reduce((m,b)=>Math.abs(b.x-x)<Math.abs(m.x-x)?b:m);
      p.x=Math.max(b.x+40,Math.min(b.x+b.w-40,x));p.y=b.y;p.surface=b;p.ground=true;p.safe={x:p.x,y:b.y,surface:b};
      s.enemies=s.enemies.filter(e=>e.boss||e.x>p.x-60);RainArena.skip(s,p.x);
    }
  };
  open();
  let input={},until=0,frozen=0,mark='',hookAt=0,mountAt=0,boxX=0,boxY=0,boxAt=0,tries=0;const slow=new Map();
  const where=()=>`sokak ${i} x=${Math.round(s.p.x)} y=${Math.round(s.p.y)} t=${s.time.toFixed(2)} ${s.p.action} (tohum ${seed0}, parça ${part}, ${hz} Hz)`;
  for(let n=0;n<span*hz;n++){
    const p=s.p;
    if(s.time>=until){
      const go=R();until=s.time+.05+R()*R()*.9;
      input={move:go<.55?1:go<.8?-1:0,up:R()<.18,down:R()<.18,attack:R()<.35,bow:R()<.15,aim:R()<.3?(R()-.5)*6.28:NaN};
    }
    const keys={...input,jump:R()<4/hz,dash:R()<1.6/hz,parry:R()<1/hz,grapple:R()<1.5/hz};
    if(p.hp<3&&R()<.01)p.hp=p.maxHp;
    try{
      RainJourney.advance(s,keys);RainSignal.prepare(s,keys);
      RainSim.update(s,keys,dt);
      if(!over){RainSignal.update(s,dt);RainFinale.step(s,dt);RainBloom.step(s)}
    }catch(e){
      const at=(e.stack||'').split('\n').slice(1,5).map(l=>l.trim().replace(/\(?.*[\\/](rain|tests)[\\/]/,'$1/').replace(/\)$/,'')).join(' < ');
      note('istisna '+e.message+at.split(' < ')[0],`İSTİSNA ${e.message}  ${where()}\n      ${at}`);return;
    }
    tally.frames++;
    for(const k of ['x','y','vx','vy','energy','progress','hp','frameLift','frameScale'])if(!fin(p[k])){note('nan '+k+i,`NaN oyuncu.${k}  ${where()}`);return}
    for(const e of s.enemies){
      if(!fin(e.x+e.y+e.vx+e.hp+e.progress)){note('nan '+e.kind,`NaN düşman ${e.kind} ${e.action}/${e.move}  ${where()}`);return}
      if(e.hp<=0||e.boss&&!e.awake)continue;
      if(e.y>1400||e.y<-3200||e.x<-2600||e.x>s.level.width+200)note('dis '+e.kind+i,`DÜNYADAN ÇIKTI ${e.kind} (${Math.round(e.x)},${Math.round(e.y)}) ${e.action}/${e.move}  ${where()}`);
      const b=e.surface;
      if(b&&!b.ride&&!e.hover&&!/drone/.test(e.role)&&e.ground!==false&&e.y===b.y&&(e.x<b.x-60||e.x>b.x+b.w+60))note('zemin '+e.kind+i,`ZEMİNİNDEN TAŞTI ${e.kind} x=${Math.round(e.x)} zemin ${Math.round(b.x)}..${Math.round(b.x+b.w)}  ${where()}`);
      if(['idle','run'].includes(e.action)||!e.duration)slow.delete(e);else{
        const o=slow.get(e);if(!o||o.a!==e.action||e.actionTime<o.t)slow.set(e,{a:e.action,t:e.actionTime,since:s.time});
        else{if(e.actionTime>o.t){o.t=e.actionTime;if(e.actionTime<e.duration+.5)o.since=s.time}
          if(s.time-o.since>3)note('donuk '+e.kind+e.action,`DONDU ${e.kind} ${e.action}/${e.move} 3 sn'dir ilerlemiyor  ${where()}`)}
      }
    }
    if(p.y>900+(s.level.depth||0)&&p.hp>0)note('dibe '+i,`DİBE DÜŞTÜ, kurtarılmadı  ${where()}`);
    // A timed action that no longer advances.
    const now=p.action+p.actionTime;
    if(p.duration&&now===mark&&!p.hook&&!p.machineMounted){if(++frozen>hz)note('oyuncu donuk'+p.action,`OYUNCU DONDU ${p.action}  ${where()}`)}else frozen=0;
    mark=now;
    if(p.hook){if(!hookAt)hookAt=s.time;if(s.time-hookAt>9)note('kanca'+i,`KANCADA KALDI 9 sn  ${where()}`)}else hookAt=0;
    if(p.machineMounted){if(!mountAt)mountAt=s.time;if(s.time-mountAt>40)note('makine'+i,`MAKİNEDE KALDI 40 sn  ${where()}`)}else mountAt=0;
    // Mashing for ten seconds must move the hero out of a hand-sized box.
    if(Math.abs(p.x-boxX)>26||Math.abs(p.y-boxY)>26||p.machineMounted){boxX=p.x;boxY=p.y;boxAt=s.time}
    else if(s.time-boxAt>10){note('sikisti'+i+Math.round(p.x/80),`SIKIŞTI 10 sn aynı yerde  ${where()}`);boxAt=s.time}
    falls=falls.filter(t=>s.time-t<6);if(falls.length>=6){note('dongu'+i+Math.round(p.x/200),`DÜŞME DÖNGÜSÜ 6 sn'de ${falls.length}  ${where()}`);falls=[]}
    if(n%hz===0)for(const [k,v] of [...Object.entries(s),...Object.entries(s.tech||{})])if(Array.isArray(v)&&v.length>500)note('yigin '+k,`YIĞILMA s.${k} ${v.length} öğe  ${where()}`);
    if(over){tally[over==='exit'?'exits':'deaths']++;open();until=0;hookAt=mountAt=0;slow.clear()}
  }
}
const began=Date.now();
for(let i=0;i<RainLevels.length;i++){
  if(only!=null&&i!==only)continue;
  tally.streets++;const parts=10;
  for(let k=0;k<parts;k++)session(i,k,parts,seconds/parts);
}
console.log(tally,((Date.now()-began)/1000).toFixed(1)+' sn');
if(problems.size){
  console.error('Error: maymun '+problems.size+' sorun buldu');
  for(const {n,text} of [...problems.values()].slice(0,14))console.error('  '+(n>1?n+'x ':'')+text);
  process.exit(1);
}
