// The live streets, one by one: layout sanity, reachability, saved-game ids
// and complete playthroughs with the whole game stack.
//   node tests/gecis.cjs [street|all] [log]
'use strict';
global.window=global;
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const rota=require('./rota.cjs');
for(const f of ['techniques','contraptions','journey','signal','bloom','patrol','finale'])require('../rain/'+f+'.js');
const old=(()=>{const w={console};w.window=w;
  for(const f of ['levels','levels-a','levels-b','levels-c','levels-d'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'sabit',f+'.js'),'utf8'),w);
  return w.RainLevels})();
const {abs,round,max,min}=Math,log=process.argv[3]==='log';
const top=(b,x)=>window.RainParkour?.deckY?.(b,x)??b.y;
const tag=b=>b?`${b.kind} ${round(b.x)},${round(b.y)} w${round(b.w)}`:'yok';
function stack(i,emit,run={ids:[]},from=null){
  const s=from?RainSim.cross(from,{},emit):RainSim.create(i,{},emit);
  RainJourney.restore(s,run);RainSignal.create(s,run);RainBloom.create(s);RainPatrol.setup(s);RainFinale.create(s);return s;
}
function layout(i,bad){
  const l=RainLevels[i],o=old[i],s=RainSim.create(i),ids=[...l.pickups,...l.encounters].map(p=>p.id);
  const twice=ids.filter((d,k)=>ids.indexOf(d)!==k);
  if(twice.length)bad('KİMLİK iki kez: '+[...new Set(twice)].join(', '));
  for(const p of o?.pickups||[])if((p.kind==='relic')&&!l.pickups.some(q=>q.id===p.id))bad('HATIRA kayboldu: '+p.id);
  if(o?.manifest&&l.manifest?.id!==o.manifest.id)bad('FENER (manifest) kayboldu: '+o.manifest.id);
  if(o&&o.bossKind!==l.bossKind)bad('BOSS değişti: '+o.bossKind+' → '+l.bossKind);
  for(const p of l.pickups)if(!Number.isFinite(p.x+p.y))bad('NaN eşya '+p.id);
  // AKIS.md 3: two to four street fights, each on real ground, none overlapping.
  const fights=l.arenas||[],n=fights.length;
  if(!l.bossKind&&(n<2||n>4))bad(`DÖVÜŞ ALANI sayısı ${n} (2–4 olmalı)`);
  [...fights].sort((q,r)=>q.x0-r.x0).forEach((q,k,all)=>{
    const at=`${round(q.x0)}..${round(q.x1)}`;
    if(!(q.x1-q.x0>=600))bad(`DÖVÜŞ ALANI çok dar: ${at}`);
    if(k&&q.x0<all[k-1].x1+100)bad(`DÖVÜŞ ALANLARI iç içe: ${at}`);
    const lowest=q.y??0,held=[...l.platforms,...l.crossings.filter(b=>!b.travel)].filter(b=>b.x<q.x1&&b.x+b.w>q.x0&&(q.y==null||abs(b.y-lowest)<=60));
    if(!held.length)bad(`DÖVÜŞ ALANI zeminsiz: ${at} y=${q.y}`);
    if(!(q.waves||[]).some(w=>w.length)&&!l.encounters.some(e=>e.x>q.x0&&e.x<q.x1))bad(`DÖVÜŞ ALANI boş: ${at}`);
  });
  for(const e of s.enemies){
    const b=e.surface;
    if(!b){bad('DÜŞMAN zeminsiz: '+e.id);continue}
    if(e.x<b.x-4||e.x>b.x+b.w+4)bad(`DÜŞMAN zemininin dışında: ${e.kind} ${e.id} x=${round(e.x)} zemin ${tag(b)}`);
  }
  for(const p of l.streetLamps)if(!l.platforms.some(b=>!b.thin&&b.x<=p.x&&p.x<=b.x+b.w&&abs(top(b,p.x)-p.y)<3))bad(`LAMBA boşlukta x=${round(p.x)} y=${round(p.y)}`);
  for(const h of l.hooks)if(!h.anchor&&(!l.platforms.includes(h.left)||!l.platforms.includes(h.right)))bad(`KANCA ucu kayıp x=${round(h.x)}`);
  // A solid deck that swallows a walkable one makes an invisible wall.
  const q=rota.reach(s);
  const lost=q.lost.filter(t=>!t.startsWith('bridge ')); // the bridge only lands once its knot is cut
  if(lost.length)bad(`ULAŞILAMAYAN ${lost.length} parça: `+lost.slice(0,6).join(' | '));
  const ys=s.surfaces.filter(b=>b.x>=0&&b.x<l.width+4e4).map(b=>b.y),kinds=new Set(s.surfaces.map(b=>b.kind));
  return {parca:s.surfaces.length,tur:kinds.size,dikey:round(max(...ys)-min(...ys)),dusman:s.enemies.length};
}
function play(i,hz,style,mercy=true){
  let s,over='',where='',falls=[],hurts=0,revived=0,still=0;
  const run={ids:[]},c={},emit=(t,d)=>{
    c[t]=(c[t]||0)+1;
    if(t==='rescue')falls.push(`${round(s.p.x)}`);
    if(t==='hurt')hurts++;
    RainBloom.event(s,t,d);
    if(RainJourney.event?.(s,t,d)||RainSignal.event(s,t,d))return;
    if(t==='exit'||t==='death')over=t;
    if(t==='nameSaved')run.ids.push(d.id);
  };
  s=stack(i,emit,run);const p=s.p;let best=p.x,bestAt=0,air=0,flat=0,ylo=p.y,yhi=p.y;
  for(let n=0;n<340*hz&&!over;n++){
    const keys={move:0,aim:NaN,...rota.controller(s,style)};
    RainJourney.advance(s,keys);RainSignal.prepare(s,keys);RainSim.update(s,keys,1/hz);
    if(!over){RainSignal.update(s,1/hz);RainFinale.step(s,1/hz);RainBloom.step(s)}
    if(!Number.isFinite(p.x+p.y+p.vx+p.vy+p.energy+p.frameLift))return {ok:false,why:'NaN',t:s.time,x:p.x};
    if(mercy&&p.hp<=1&&!over){p.hp=p.maxHp;revived++}
    if(p.ground)flat++;else air++;
    ylo=min(ylo,p.y);yhi=max(yhi,p.y);
    if(p.x>best+50||s.boss||s.enemies.some(e=>e.hp>0&&e.hitAt>s.time-1.5)){best=max(best,p.x);bestAt=s.time}
    if(s.time-bestAt>45){over='takıldı';break}
  }
  return {ok:over==='exit',why:over||'süre bitti',t:round(s.time),x:round(p.x),y:round(p.y),surface:tag(p.surface),action:p.action,falls,hurts,revived,air:+(air/(air+flat)).toFixed(2),climb:round(yhi-ylo),arena:s.arena&&`${round(s.arena.x0)}..${round(s.arena.x1)} dalga ${s.arena.wave} kalan ${s.enemies.filter(e=>e.arena===s.arena.n&&e.hp>0).map(e=>e.kind+' '+round(e.x)+','+round(e.y)).join(' ')}`,c};
}
let failed=0;
function street(i){
  const issues=[],bad=t=>issues.push(t);let info={};
  try{info=layout(i,bad)}catch(e){bad('YERLEŞİM istisnası: '+e.message+' '+(e.stack||'').split('\n').slice(1,4).join(' < ').replace(/\s+at /g,' '))}
  const seen=[];
  for(const [hz,style] of [[120,'any'],[60,'low'],[165,'high']]){
    try{
      const r=play(i,hz,style);seen.push([hz,style,r]);
      const at=`${style}/${hz} Hz: ${r.why} t=${r.t} x=${r.x} y=${r.y} ${r.action} zemin ${r.surface}${r.arena?' dövüş alanı '+r.arena:''}`;
      if(!r.ok)bad('GEÇİLEMEDİ '+at);
      if(r.falls?.length>4)bad(`ÇOK DÜŞÜYOR ${style}/${hz}: ${r.falls.length} kez, x=${r.falls.slice(0,8).join(' ')}`);
      if(r.ok&&r.revived>3)bad(`ÇOK SERT ${style}/${hz}: oyuncu ${r.revived+1} kez ölürdü (${r.hurts} darbe)`);
    }catch(e){bad(`İSTİSNA ${style}/${hz}: ${e.message} `+(e.stack||'').split('\n').slice(1,5).join(' < ').replace(/\s+at /g,' ').replace(/\S*[\\/](rain|tests)[\\/]/g,'$1/'))}
  }
  const a=seen[0]?.[2]||{};
  console.log(`sokak ${i} ${RainLevels[i].name}: ${JSON.stringify({...info,sure:a.t,havada:a.air,tirmanis:a.climb,darbe:a.hurts,dusus:a.falls?.length})}`);
  if(log)for(const [hz,style,r] of seen)console.log(' ',hz,style,JSON.stringify({...r,c:undefined}));
  if(issues.length){failed++;console.error('Error: sokak '+i+' '+RainLevels[i].name+'\n  '+issues.join('\n  '))}
}
const which=process.argv[2]??'all';
for(const i of which==='all'?RainLevels.keys():[+which])street(i);
process.exit(failed?1:0);
