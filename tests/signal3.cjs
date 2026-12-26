'use strict';
// node tests/signal3.cjs. All seven passenger scenes on the live streets.
// Staging uses the real survey marks. Every interaction uses normal actions.
global.window=global;
const assert=require('node:assert/strict');
for(const f of ['levels','sim','techniques','contraptions','journey','signal','passengers'])require('../rain/'+f+'.js');
const Signal=RainSignal,Sim=RainSim;
const noop=()=>{};
global.Path2D=class{constructor(d){assert(!/NaN|Infinity|undefined/.test(d),d)}};
const verbs=[],notes=[],stack=[];
const ctx=new Proxy({
  globalAlpha:1,
  save(){stack.push(this.globalAlpha)},
  restore(){assert(stack.length>0);this.globalAlpha=stack.pop()},
  fillText(t){notes.push(t)},
  measureText(t){return {width:9*t.length}},
  createLinearGradient(){return {addColorStop:noop}},
  createRadialGradient(){return {addColorStop:noop}}
},{get:(q,k)=>q[k]??((...values)=>values.forEach(v=>{if(typeof v==='number')assert(Number.isFinite(v),String(k))}))});
global.RainInput={device:'pad',label:k=>({bow:'RT',knot:'↑ + RT',parry:'LB',attack:'X'})[k]||k};
global.RainHud={words:()=>true};
global.RainFolk={actor(c,n,pose,t){
  verbs.push(n);assert(Number.isFinite(t));pose.hold?.(ctx,'far',pose.far);return true;
},keepsake(){return true}};
function paint(s){
  verbs.length=notes.length=0;
  Signal.draw(ctx,s,s.signal.x+s.signal.w*.5-640);Signal.hud(ctx,s);
  assert.equal(stack.length,0);assert.equal(ctx.globalAlpha,1);
  return notes.join(' ');
}
function trial(index,hz){
  let s;const paid=[],run={ids:[]};
  const event=(name,d)=>{
    Signal.event(s,name,d);
    if(name==='nameSaved'){paid.push(d);run.ids.push(d.id)}
  };
  s=Sim.create(index,{},event);
  const a=Signal.create(s,run),p=s.p;
  const b=s.level.works?.stage||s.level.platforms.find(v=>v.x===a.x-95);
  assert(b);RainArena.skip(s,b.x-10);RainJourney.restore(s,run);
  function stand(x){
    Object.assign(p,{ground:true,x,y:b.y,vx:0,vy:0,face:1,surface:b,safe:{x,y:b.y,surface:b}});
  }
  function tick(buttons={}){
    const keys={move:0,aim:NaN,...buttons};
    Signal.prepare(s,keys);Sim.update(s,keys,1/hz);Signal.update(s,1/hz);
  }
  function play(seconds,buttons={}){
    for(let i=0;i<Math.round(hz*seconds);i++)tick(buttons);
  }
  function arrow(index){
    const [x]=a.positions[index];
    stand(x-155);
    play(.24,{bow:true});play(.41);
    assert(a.switches[index],'failed to shoot '+index+' at '+hz+' Hz');
  }
  stand(a.x+62);tick();
  return {a,b,p,s,paid,run,stand,tick,play,arrow};
}
function retry(test){
  const {s,a,run,paid}=test;
  assert(a.done&&a.claimed);assert.equal(paid.length,1);assert.equal(paid[0].ward,true);
  const next=Sim.create(s.index,{});
  Signal.create(next,run);Signal.retry(next,s);paint(next);
  assert(next.signal.done&&next.signal.claimed,'unused protection should be kept');
  s.boss={};s.p.hp=0;s.emit('hurt',{lethal:true});assert.equal(s.p.hp,1);
  s.p.hp=0;s.emit('hurt',{lethal:true});assert.equal(s.p.hp,0);
  Signal.create(next,run);Signal.retry(next,s);paint(next);
  assert(next.signal.done&&!next.signal.claimed,'a spent ward must not return');
  assert(!next.countdown&&!next.signal.flood);
}
const stages=Signal.stages.slice(14,21);
assert.deepEqual(stages.map(row=>row[1]),['snare','silk','switch','echo','mirror','turn','catch']);
assert(/courier/i.test(stages[4][2]));assert(/childhood/.test(RainBook.people[18][2]));
let wins=0,vents=0;
for(const hz of [60,90,120,165,240]){
  for(let i=14;i<=20;i++){
    const trialRun=trial(i,hz),{s,a,p,stand,tick,play,arrow}=trialRun;
    const text=paint(s);
    if(i===18){assert.match(text,/CHILDHOOD NO DATA/);assert.match(text,/courier/)}
    if(i===16){
      assert(!s.countdown);assert.match(text,/RT.*both valves/);
      const first=hz===60||hz===165?1:0;
      arrow(first);assert.equal(a.hits,1);assert(s.countdown.until>s.time+7);
      assert.match(paint(s),/RT.*other valve/);
      arrow(1-first);
      assert(!s.countdown);assert.equal(a.hits,2);paint(s);
    }
    for(let n=0;n<8&&!a.done;n++){
      const k=a.positions.findIndex((_,j)=>!a.switches[j]);
      const x=a.positions[k]?.[0];
      switch(a.kind){
        case 'snare':stand(x-102);play(.36,{attack:true});break;
        case 'silk':stand(x-81);tick({jump:true});play(.135);play(.36,{attack:true});play(.55);break;
        case 'turn':case 'echo':
          stand(a.x+a.w*.42);
          for(let j=0;j<hz*10&&!a.done;j++){
            tick({parry:a.kind==='turn'?a.phase>.405&&a.phase<.52:a.phase>.79&&a.phase<.895});
            if(j%24===0)paint(s);
          }
          break;
        case 'catch':stand(a.x+a.w*(k?.77:.21));play(2.7);break;
        case 'mirror':
          if(!n){
            const miss=(a.mark+1)%3;
            stand(a.positions[miss][0]-85);play(.22,{attack:true});paint(s);
            assert(!a.done);assert.equal(a.wrong,miss);play(.55);
          }
          stand(a.positions[a.mark][0]-85);play(.42,{attack:true});break;
      }
    }
    assert(a.done,'unfinished rescue '+i+' at '+hz+' Hz');assert.equal(p.hp,p.maxHp);
    paint(s);play(.53);paint(s);retry(trialRun);wins++;
  }
  // Two missed windows, both orders. The clock stops offstage, each
  // valve counts once, a flooded cabin stays playable, no HP is lost.
  const test=trial(16,hz),{a,s,p,paid,stand,tick,play,arrow}=test;
  const home=p.x;
  for(let pass=0;pass<2;pass++){
    arrow(pass);paint(s);
    assert.equal(a.flood.left>7,true);
    const before=a.flood.left,base=p.x;
    p.x=a.x-600;Signal.update(s,10);assert(!a.visible&&!s.countdown);
    assert.equal(a.flood.left,before);
    stand(base);tick();assert.equal(s.countdown.span,8);
    const [x,y]=a.positions[pass];
    s.shots.push({x,y,kind:'arrow',life:1,friendly:true});
    Signal.update(s,0);
    assert.equal(a.hits,1);assert(a.flood.left<before);s.shots.pop();
    play(6.8);assert.equal(a.hits,1);paint(s);
    play(.99);assert(!s.countdown);assert.equal(a.hits,0);assert(!a.done);
    assert.equal(a.switches.length,0);assert(!a.claimed);assert.equal(p.hp,p.maxHp);
    assert.match(paint(s),/Valves reset/);assert.equal(paid.length,0);vents++;
    stand(home);
  }
  arrow(0);arrow(1);play(9);
  assert(!s.countdown);assert.equal(paid.length,1);assert(a.done&&a.claimed);retry(test);
}
// The earlier street's two electric coils keep their original unlimited timing.
{
  const {a,s}=trial(2,120);assert(!a.flood);
  const [x,y]=a.positions[0];
  s.shots.push({x,y,kind:'arrow',life:1,friendly:true});
  Signal.update(s,1/120);Signal.update(s,40);paint(s);
  assert.equal(a.hits,1);assert(a.switches[0]);assert(!s.countdown);
}
console.log(wins+' Chapter III rescues, '+vents+' safe flood resets, both valve orders and ward retries passed.');
