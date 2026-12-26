const test=require('node:assert/strict');
global.window=global;require('../rain/levels.js');require('../rain/sim.js');
const bot=require('./boss3bot.cjs'),full={power:2,focus:2,heart:2,riposte:2,flow:2,wind:1};
function arena(index,talents={},emit=()=>{},offset=140){
  const s=RainSim.create(index,talents,emit),e=s.enemies.find(o=>o.boss);
  const b=e.surface,p=s.p;
  Object.assign(p,{surface:b,x:b.x+offset,y:b.y,ground:true,safe:{surface:b,x:b.x+offset,y:b.y}});
  RainArena.skip(s,p.x);
  s.enemies=[e];return {s,e,p};
}
function play(index,hz,style='normal',log=false,offset){
  let prev='',last=0,events=[],damage=[],phases=new Set(),lastHP;
  const {s,e,p}=arena(index,style==='full'?full:{},(k,d)=>{
    if(k==='hurt')damage.push([+s.time.toFixed(2),e.move,Math.round(p.x-e.L)]);
    events.push([k,d]);
  },offset);
  const dt=1/hz;
  while(!s.done&&s.time<135&&p.hp>0&&!s.cleared){
    const key=style==='idle'?{}:bot(s,style)||{};
    RainSim.update(s,key,dt);
    test.ok(Number.isFinite(p.x+p.y+e.x+e.y+e.hp+p.hp));
    phases.add(e.phase);
    if(log&&(lastHP!==e.hp||p.hp!==last||prev!==e.move)){
      console.log(...[s.time,e.move,e.hp,e.x-e.L,p.hp,p.x-e.L,p.y-e.G,p.action,key].map(k=>typeof k==='number'?+k.toFixed(2):k));
      prev=e.move;last=p.hp;lastHP=e.hp;
    }
  }
  const won=s.cleared&&p.hp>0;
  if(log||process.argv[2])console.log(e.kind,hz,style,won?'WON':'lost',s.time.toFixed(1),e.hp,p.hp,e.move,s.flair,JSON.stringify(damage));
  return {s,e,p,events,phases,damage,won};
}
module.exports={play,arena};
if(require.main===module){
  for(const id of +process.argv[2]?[+process.argv[2]]:[14,15,16,17,18,19,20]){
    for(const style of process.argv[3]?[process.argv[3]]:['normal','melee','bow','full','idle']){
      for(const hz of +process.argv[4]?[+process.argv[4]]:[30,60,90,120,165,240]){
        const r=play(id,hz,style,!!process.argv[5]);
        if(!process.argv[2]){
          test.equal(r.won,style!=='idle',[id,style,hz,r.e.move,r.e.hp,r.p.hp]);
          if(r.won){
            test.equal(r.phases.size,1+RainBoss[r.e.kind].phases.length);
            test.equal(r.events.filter(q=>q[0]==='victory').length,1);
            if(style==='normal'&&id>=16){
              test.equal(r.s.flair,true);
              test.equal(r.events.filter(q=>q[1]?.flair).length,1);
            }
            if(id===20)test.equal(r.e.hitSource,'blade');
          }
          else test.equal(r.p.hp,0);
        }
      }
    }
  }
}


function releasedKnots(hz,direction,delay){
  const events=[];
  const {s,e,p}=arena(15,{},(k,d)=>events.push([k,d]),direction===1?140:1140);
  let cast=false,cut=false;
  while(s.time<4.65&&!s.flair){
    let key={};
    if(!cast&&s.time>=3.10){cast=true;key={move:direction,up:true,grapple:true}}
    else if(!cut&&((delay<0&&p.hook?.u>.42)||(s.wake&&s.time-s.wake.start>=delay))){
      cut=true;key={move:direction,attack:true};
    }
    RainSim.update(s,key,1/hz);
  }
  test.equal(e.hp,48);
  test.equal(e.limbs.filter(x=>!x).length,2);
  test.equal(events.filter(q=>q[0]==='wakeCut').length,1);
  test.equal(events.filter(q=>q[1]?.flair==='unpick').length,1);
}
function crossing(hz,wait){
  const {s,e,p}=play(14,hz);
  const time=s.time;
  let high=0;
  while(p.x<e.R+2&&s.time-time<11&&!s.done){
    const move=s.time-time<wait?(p.x>e.L+484?-1:0):1;
    RainSim.update(s,{move},1/hz);
    high=Math.max(high,e.G-p.y);
    test.ok(p.ground,'bridge step at '+(p.x-e.L)+' dropped a foot at '+hz+'Hz');
  }
  test.ok(p.x>=e.R+2);
  test.equal(Math.round(p.y),e.G);
  test.ok(e.drawbridge);
  if(wait)test.equal(high,74);
}
function repeatPipe(hz,side){
  const awards=[];
  const {s,e,p}=arena(19,{},(k,d)=>{if(k==='coin'&&d.flair==='pipes')awards.push(d)});
  const order=[side,side,1-side];
  let landed=0;
  while(s.time<65&&p.hp>0&&!s.cleared&&landed<order.length){
    let input=bot(s)||{};
    const move=e.move;
    if(move==='listen'&&landed<2){
      // Strike the same pipe twice with the blade. Let the ordinary
      // archer target the opposite pipe on the third charge.
      const dx=e.pipes[order[landed]].x-p.x;
      input=e.redirect?{}:{move:Math.abs(dx)>35?Math.sign(dx):0,
        attack:Math.abs(dx)<150&&!p.duration&&!p.lastAttack};
    }
    RainSim.update(s,input,1/hz);
    if(move==='gallop'&&e.move==='pinned'){
      test.equal(e.redirect?.id,order[landed]);
      landed++;
      test.equal(awards.length,landed===3?1:0);
      test.equal(s.flair,landed===3);
    }
  }
  test.equal(landed,3,'Suna failed '+order.join('–')+' at '+hz+' Hz');
}
function guardCue(index,hz){
  const {s,e,p}=arena(index);
  // Stand at the first lunge's natural range. Parry the instant the
  // key lights, including the independent heavy return after the opening.
  let guards=0,pressedAt=null,hp;
  while(s.time<76&&p.hp>0&&guards<2){
    let input=e.duel?{}:bot(s)||{};
    if(e.duel&&s.trick?.action==='parry'&&s.trick.ready&&pressedAt==null){
      hp=p.hp;pressedAt=s.time;input={parry:true};
      test.equal(e.swing.heavy,guards===1);
    }
    RainSim.update(s,input,1/hz);
    if(pressedAt==null)continue;
    test.equal(p.hp,hp,'early guard cue '+index+' at '+hz+' Hz');
    test.ok(s.time-pressedAt<.31,'guard did not catch '+index+' at '+hz+' Hz');
    if(e.move==='opening'){guards++;pressedAt=null}
  }
  test.equal(guards,2,'missing guard cue '+index+' at '+hz+' Hz');
}
function oath(hz){
  const {s,e,p}=arena(20);
  let bladeOut=false,park=0,cf=0;
  while(s.time<66&&p.hp>0&&!s.cleared){
    if(e.move==='plant'&&park<.7){
      RainSim.update(s,{},1/hz);park+=1/hz;
      test.equal(e.move,'plant');test.ok(!p.railSword);
      continue;
    }
    if(e.move==='crossing'||e.move==='unlock'||e.move==='lastlink'){
      test.equal(p.railSword,true);test.ok(p.plantSwing>0&&p.plantSwing<=p.swingId);
    }
    if(e.people>cf){test.equal(e.people,cf+1);cf++}
    if(e.move==='retrieve'){
      test.equal(cf,17);test.ok(e.bare&&!e.duel);test.equal(p.railSword,true);bladeOut=true;
    }
    if(e.duel){test.ok(bladeOut);test.equal(p.railSword,false);test.equal(p.plantSwing,-1)}
    if(e.duel&&e.hp===1){
      RainSim.wound(s,e,400,1,0,'bow');test.equal(e.hp,1);
      RainSim.wound(s,e,400,1,0,'parry');test.equal(e.hp,1);
    }
    const a=e.swing,d=a?.dir;
    RainSim.update(s,bot(s)||{},1/hz);
    if(a&&a===e.swing&&['shoulder','edge'].includes(e.move))test.equal(e.face,d);
  }
  test.ok(s.cleared&&p.hp>0&&bladeOut,[hz,e.move,e.hp,p.hp,bladeOut,s.time].join(" "));
  test.equal(e.hitSource,'blade');
  test.equal(e.limbs.some(Boolean),false);
}
if(require.main===module&&!process.argv[2]){
  for(const hz of [30,60,90,120,165,240]){
    for(const direction of [1,-1])for(const delay of [-1,0,.075,.15,.26])releasedKnots(hz,direction,delay);
    for(const wait of [0,4])crossing(hz,wait);
    for(const side of [0,1])repeatPipe(hz,side);
    for(const index of [18,20])guardCue(index,hz);
    oath(hz);
  }
}
