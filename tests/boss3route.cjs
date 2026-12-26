'use strict';
// Start in the first street. Follow every actual hand-off, including the
// 2,000-pixel approach to the next scene. No forced teleports or free health.
// node tests/boss3route.cjs [all|bare|bow|full|challenge] [hz] [start]
// LOG=1 includes every hit and every boss time.
const route=require('./rota.cjs');
const full={power:2,focus:2,heart:2,riposte:2,flow:2,wind:1};
const {min,max,abs,sign}=Math;
const steer=(p,x)=>abs(x-p.x)<8?0:min(1,max(-1,(x-p.x)/56));
const trips=new WeakMap();
function passenger(s){
  const p=s.p,a=s.signal,b=s.level.works?.stage;
  if(!a?.visible||a.done||!b||p.x<b.x+15||p.x>b.x+b.w+15)return;
  if(p.park?.hang||p.hook||p.y<b.y-273)return;
  if(a.kind==='turn'||a.kind==='echo'){
    const move=steer(p,a.x+a.w*.45);
    const parry=a.kind==='turn'?a.phase>.368&&a.phase<.52:a.phase>.78&&a.phase<.895;
    return {move,parry:parry&&!p.parryCd};
  }
  const i=a.kind==='mirror'?a.mark:a.positions.findIndex((_,k)=>!a.switches[k]);
  const X=a.positions[i]?.[0];if(X==null)return;
  if(a.kind==='catch')return {move:steer(p,X)};
  if(a.kind==='switch')return {move:steer(p,X-170),bow:abs(p.x-X+170)<60&&p.energy>=21&&!p.duration,up:true};
  const near=abs(p.x-X+92)<36;
  const input={move:steer(p,X-92)};
  if(!near)return input;
  if(p.face<0)input.move=1;
  if(a.kind==='silk'){
    if(p.ground)input.jump=true;
    else if(p.y<b.y-75&&!p.lastAttack)input.attack=true;
  }else if(!p.lastAttack)input.attack=true;
  return input;
}
function habits(s,style){
  const p=s.p,e=s.boss;
  const challenge=style==='challenge',bare=style==='bare';
  let notes=trips.get(s);
  if(!notes)trips.set(s,notes={});
  if(challenge){
    const a=passenger(s);
    if(a)return a;
    if(e?.kind==='nermin'&&!s.flair&&!e.round){
      if(e.move==='intro')return {move:steer(p,e.L+140)};
      if(e.move==='stitch'){
        if(!notes.cast&&s.time-e.born>3.12){
          notes.cast=true;return {move:1,grapple:true,up:true};
        }
        if(notes.cast&&!notes.cut&&s.wake&&s.time-s.wake.start>.046){
          notes.cut=true;return {move:1,attack:true};
        }
        if(!notes.cut&&s.time-e.born<4.4)return {};
      }
    }
  }
  const ideal=bare?'melee':style==='bow'?'bow':'any';
  const i=route.controller(s,ideal);
  if(e?.mortal||s.cleared){
    const l=s.level.link;
    if(l&&s.cleared&&p.x-l.start>1750&&p.x-l.start<1850){
      if(style==='bow')i.up=true;
      if(style==='full')i.down=true;
    }
    return i;
  }
  if(bare&&i.bow){
    i.bow=false;
    const foe=s.enemies.find(e=>e.hp>0&&!e.boss&&abs(e.x-p.x)<360&&abs(e.y-p.y)<200);
    if(foe&&abs(foe.x-p.x)<194)i.attack=!p.lastAttack;
  }
  const shot=s.wallGun?.call;
  if(bare&&shot?.lock&&!shot.demo&&shot.fire-s.time<.33&&abs(shot.x-p.x)<132&&p.ground){
    i.attack=false;i.jump=true;
    if(!p.dashCd&&shot.fire-s.time<.14){i.jump=false;i.dash=true;i.move=1}
  }
  if(style==='bow'&&p.ground&&!i.grapple&&!i.jump&&!i.dash&&!i.parry&&!i.noFight&&p.energy>=21){
    const target=s.enemies.filter(q=>q.hp>0&&!q.boss&&!q.entry?.hidden&&abs(q.x-p.x)<594&&abs(q.y-p.y)<183)
      .sort((a,b)=>abs(a.x-p.x)-abs(b.x-p.x))[0];
    if(target&&abs(target.x-p.x)>107){
      i.bow=!p.duration&&!p.lastBow;i.attack=false;
    }
  }
  return i;
}
module.exports={habits,full};

if(require.main===module){
  const assert=require('node:assert/strict');
  for(const file of ['journey','signal','bloom','finale'])require('../rain/'+file+'.js');
  function campaign(style,hz,start=14){
    const run={ids:[],index:start};
    const skills=style==='full'?full:{};
    let s,report,trouble;
    function event(type,d){
      RainFinale.event(s,type,d);
      RainBloom.event(s,type,d);
      if(RainJourney.event(s,type,d)||RainSignal.event(s,type,d))return;
      report[type]=(report[type]||0)+1;
      if(type==='hurt')report.hits.push([Math.round(s.p.x),Math.round(s.time),s.mortal?.move||'street']);
      if(type==='victory')report.wonAt=s.time;
      if(type==='boss')report.battle=s.time;
      if(type==='nameSaved'||type==='coin'||type==='relic'){
        if(!run.ids.includes(d.id))run.ids.push(d.id);
        if(type==='nameSaved')s.journey.rescued++;
      }
    }
    const notes=[];
    for(let n=start;n<=20;n++){
      report={index:n,hits:[]};
      if(!s)s=RainSim.create(n,skills,event);
      else {RainJourney.depart(s,run);s=RainSim.cross(s,skills,event)}
      assert.equal(s.index,n);
      run.index=n;
      RainJourney.restore(s,run);RainSignal.create(s,run);RainPatrol.setup(s);RainBloom.create(s);RainFinale.create(s);
      const a=s.time,p=s.p,dt=1/hz;
      let trace=[];
      for(let f=0;f<hz*180&&!s.done;f++){
        const i={move:0,aim:NaN,...habits(s,style)};
        RainJourney.advance(s,i);RainSignal.prepare(s,i);
        RainSim.update(s,i,dt);RainSignal.update(s,dt);RainFinale.step(s,dt);RainBloom.step(s);
        assert.ok(Number.isFinite(p.x+p.y+p.vx+p.vy));
        if(f%(hz/2)===0)trace.push([+s.time.toFixed(1),Math.round(p.x),Math.round(p.y),p.action,p.hp,
          s.mortal?.move||s.signal?.visible&&s.signal.kind||p.surface?.kind,+!!i.attack,+!!i.bow,i.move&&Math.sign(i.move)].join('/'));
      }
      const r=report,ok=s.done&&p.hp>0&&r.victory===1&&r.exit===1;
      const text=[style,hz,n,ok?'won':'failed',+(s.time-a).toFixed(1)+'s','hp'+p.hp,
        'fought'+(r.wonAt-r.battle).toFixed(1),'arrows'+(r.bow||0),'hits'+r.hits.length,
        s.journey.gift||'-',s.flair?'flair':'-',s.signal?.done?'saved':'-'].join(' ');
      if(process.env.LOG||!ok)console.log(text,JSON.stringify(r.hits));
      notes.push(text);
      if(!ok){console.log(trace.slice(-19));trouble=text;break}
      if(style==='bare')assert.equal(r.bow||0,0);
      if(n===20){assert.equal(s.mortal.people,17);assert.equal(s.mortal.hitSource,'blade')}
      if(style==='challenge'&&(!s.flair||!s.signal?.done))trouble=text;
      if(style==='full')assert.ok(p.maxHp>=7);
    }
    return {notes,trouble};
  }
  const modes=process.argv[2]&&process.argv[2]!=='all'?[process.argv[2]]:['bare','bow','full','challenge'];
  const failures=[];
  for(const style of modes){
    const {notes,trouble}=campaign(style,+process.argv[3]||120,+process.argv[4]||14);
    if(trouble)failures.push(trouble);
    else console.log(style,'passed',notes.length,'streets');
  }
  assert.deepEqual(failures,[]);
}
