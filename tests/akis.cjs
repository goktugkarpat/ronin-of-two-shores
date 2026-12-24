// AKIS.md, checked on the live streets:
//   1. let go of the keys and nothing carries the hero anywhere
//   2. no invisible walls and no trace of the old gates outside a fight
//   node tests/akis.cjs [street|all|kaynak] [sart]
// Streets listed in STRICT (or all of them with "sart") fail the run.
'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./rota.cjs');
for(const f of ['techniques','contraptions','journey','signal','bloom','patrol','finale'])require('../rain/'+f+'.js');
const STRICT=new Set([...Array(14).keys(),'kaynak']),all=process.argv.includes('sart');
const {abs,round,max,min}=Math,SWAY=24.5,hz=120;
const tag=b=>`${b.kind} ${round(b.startX??b.x)},${round(b.startY??b.y)} w${round(b.w)}`;
function open(i){
  let over=false;const run={ids:[]};
  const s=RainSim.create(i,{},(t,d)=>{RainBloom.event(s,t,d);if(RainJourney.event?.(s,t,d)||RainSignal.event(s,t,d))return;if(t==='exit'||t==='death')over=true});
  RainJourney.restore(s,run);RainSignal.create(s,run);RainFinale.create(s);RainBloom.create(s);RainPatrol.setup(s);
  return {s,p:s.p,over:()=>over,step(keys){
    RainJourney.advance(s,keys);RainSignal.prepare(s,keys);RainSim.update(s,keys,1/hz);
    if(!over){RainSignal.update(s,1/hz);RainFinale.step(s,1/hz);RainBloom.step(s)}
  }};
}
const calm=s=>{s.enemies.length=0;s.shots.length=0};
function carried(i,add){
  const l=RainLevels[i],s0=open(i).s;
  for(const r of l.rails||[])add(`makara (rail) x=${round(r.x)}`);
  for(const c of l.cargo||[])add(`vinç yükü (cargo) x=${round(c.x)}`);
  for(const b of l.crossings||[]){
    if(b.travel)add(`binilen taşıt (ride) ${tag(b)} → ${b.travel} px`);
    if(['loop','path','wheel'].includes(b.move?.type))add(`taşıyan parça park.${b.move.type} ${tag(b)}`);
    if(b.lift&&b.lift.span>24)add(`lift ±${b.lift.span} px ${tag(b)}`);
  }
  for(const q of l.park||[])if(['zip','gull','hub'].includes(q.type))add(`park.${q.type} x=${round(q.x??q.x1)}`);
  for(const b of l.platforms)if(b.belt&&!(i===12&&abs(b.belt)<=150))add(`bant ${b.belt} px/sn ${tag(b)}`);
  // Whatever its name is: stand on every deck with empty hands for six
  // seconds, once untouched and once after trying Up, Strike and Grapple.
  for(let k=0;k<s0.surfaces.length;k++){let known='';for(const poke of [null,'up','attack','grapple']){
    const g=open(i),{s,p}=g,b=s.surfaces[k];
    if(i===6&&b?.kind==='ferry')continue; // the Ferryman's arena is his boat
    if(b?.sink||b?.move?.type==='sink')continue; // a hull that goes under the feet is a crumbling path
    if(!b||b.goneUntil||b.x+b.w<60||b.x>l.width||b.slope||b.dome||(b.belt&&i===12))continue;
    calm(s);s.level.bossKind&&(s.cleared=true);
    const x=b.x+b.w/2,y=window.RainParkour?.deckY?.(b,x)??b.y;
    Object.assign(p,{x,y,vx:0,vy:0,surface:b,ground:true,safe:{x,y,surface:b}});
    let x0=null,y0=0,lo=0,hi=0,ylo=0,yhi=0,how='';
    for(let n=0;n<hz*6&&!g.over();n++){
      calm(s);g.step(poke&&n<hz*.2?{[poke]:true}:{});
      if(n<hz*.75)continue; // the poke itself may swing or hop
      const held=p.machineMounted?'düzenek':p.hook?'kanca/makara':p.park?.hang?'park.'+p.park.kind:p.ground&&p.surface===b?'zemin':'';
      if(!held)break;
      if(x0==null||held!==how){x0=p.x;y0=p.y;lo=hi=ylo=yhi=0;how=held}
      lo=min(lo,p.x-x0);hi=max(hi,p.x-x0);ylo=min(ylo,p.y-y0);yhi=max(yhi,p.y-y0);
      // A short pendulum brings him back; it only has to stay short.
      if(held==='park.swing'&&hi-lo<420)continue;
      if(hi-lo>SWAY*2||yhi-ylo>SWAY*2){if(known!==how)add(`TUŞSUZ TAŞINIYOR (${how}${poke?', '+poke+' basınca':''}) ${tag(b)}: ${round(hi-lo)} px yana, ${round(yhi-ylo)} px dikey`);known=known||how;break}
    }
  }}
}
function walls(i,add){
  // Fly over the whole street, above every roof, both ways. Fights are
  // finished at once; anything that still stops the hero is invisible.
  const l=RainLevels[i],top=min(...l.platforms.map(b=>b.y),...l.crossings.map(b=>b.y))-260;
  for(const dir of [1,-1]){
    const g=open(i),{s,p}=g,seen=new Set();
    p.x=dir>0?60:l.width-1400;let still=0,last=p.x;
    if(l.bossKind)calm(s)
    for(let n=0;n<hz*140&&!g.over();n++){
      Object.assign(p,{y:top,vy:0,hp:p.maxHp,action:'fall',duration:0,ground:false,surface:null,invulnerable:1});
      g.step({move:dir});
      const fight=s.arena||s.lockX!=null;
      if(fight){for(const e of s.enemies)if(!e.boss||e.awake)e.hp=0}
      if(abs(p.x-last)<.5)still++;else still=0;last=p.x;
      if(p.x>l.width-1300&&dir>0||p.x<120&&dir<0)break;
      if(still>hz*(fight?14:.5)){
        const why=s.gate?'s.gate':fight?'dövüş alanı 14 sn açılmadı':'sebep bilinmiyor';
        if(!seen.has(why+round(p.x)))add(`GÖRÜNMEZ DUVAR x=${round(p.x)} yön ${dir>0?'sağ':'sol'} (${why})`);
        seen.add(why+round(p.x));p.x+=dir*70;still=0;if(seen.size>8)break;
      }
    }
  }
  for(const e of l.encounters)if(e.marked)add(`marked muhafız: ${e.kind} x=${round(e.x)}`);
}
const owners={'patrol.js':'kapi','scene.js':'kapi','passage.js':'kapi','atlas.js':'kapi','city.js':'kapi','signal.js':'kapi','sim.js':'kapi','levels.js':'parkur','parkour.js':'parkur','main.js':'arayuz'};
function traces(){
  const old=/\boldGate\b|\bs(?:tate)?\.gate\b|\bnextTarget\b|\btargetsLeft\b|\.marked\b|GATE SEALED|SEAL BROKEN|Seals left|gold mark/g;
  const ride=/['"`][^'"`\n]*(?:Hold [^'"`\n]{0,14} to ride|Ride the (?:line|spout|swell|rail)|Board a ride|Find a ride)[^'"`\n]*['"`]/g,out=[];
  for(const f of fs.readdirSync(path.join(__dirname,'../rain')).filter(f=>f.endsWith('.js')&&f!=='three.js')){
    const text=fs.readFileSync(path.join(__dirname,'../rain',f),'utf8').split('\n');
    for(const [name,re] of [['kapı kalıntısı',old],['binme yazısı',ride]]){
      const at=[];text.forEach((l,n)=>{if((l.replace(/\/\/.*$/,'').match(re)||[]).length)at.push(n+1)});
      if(at.length)out.push(`${f} (${owners[f]||'dosya sahibi'}): ${name} ${at.length} satır → ${at.slice(0,12).join(', ')}${at.length>12?' …':''}`);
    }
  }
  return out;
}
const which=process.argv[2]&&process.argv[2]!=='sart'?process.argv[2]:'all';let failed=0,total=0;
for(const i of which==='all'?RainLevels.keys():which==='kaynak'?[]:[+which]){
  const found=[],add=t=>{if(!found.includes(t))found.push(t)};
  try{carried(i,add);walls(i,add)}catch(e){add('İSTİSNA '+e.message+' '+(e.stack||'').split('\n').slice(1,4).join(' < ').replace(/\s+at /g,' '))}
  total+=found.length;const strict=all||STRICT.has(i);if(strict&&found.length)failed++;
  console[strict&&found.length?'error':'log'](`${strict&&found.length?'Error: ':''}sokak ${i} ${RainLevels[i].name}: ${found.length?found.length+' bulgu\n  '+found.slice(0,40).join('\n  '):'temiz'}`);
}
if(which==='all'||which==='kaynak'){const t=traces();total+=t.length;if(t.length){if(all||STRICT.has('kaynak'))failed++;console.log('KAYNAK TARAMASI\n  '+t.join('\n  '))}}
console.log(total?`RAPOR: ${total} bulgu`:'AKIŞ temiz');process.exit(failed?1:0);
