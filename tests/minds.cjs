'use strict';
// Street patrols: every technique in every guild, its honest warning, the
// answer it asks for, footing between decks, group turns and quiet life.
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels.js');
require('../rain/sim.js');
require('../rain/patrol.js');
const {levels,create,update}=RainSim,{PEOPLE,TECH}=RainPatrol,{actors,roles}=RainSim.kit;
// An empty, endless roof with one or more fighters standing on it.
function stage(list,{index=0,decks=[],px=1000}={}){
  const events=[],s=create(index,{},(type,d)=>events.push({type,at:s?.time??0,...d}));
  const roof={x:0,y:500,w:2600,h:340,kind:'roof',thin:false};
  s.surfaces=[roof,...decks];s.rides=[];s.rails=[];s.cargo=[];s.knots=[];s.post=null;s.bridge=null;s.gate=null;s.nextTarget=null;s.level={...s.level,hooks:[],pickups:[],approaches:[],hints:[],width:5000,link:null};
  s.machine=null;s.arenas=[];s.arena=null;
  s.enemies=list.map((o,i)=>{
    const a={...actors[o.kind]},deck=o.deck||roof,y=deck.y-(roles[o.kind]==='drone'||o.kind==='drone'?145:0);
    return {kind:o.kind,role:roles[o.kind]||o.kind,stats:a,hp:a.hp,maxHp:a.hp,face:-1,phase:1,aim:Math.PI,vx:0,vy:0,x:o.x,y,originX:o.x,originY:y,
      surface:deck,seed:i*2.96+.4,action:'idle',progress:0,duration:0,actionTime:0,flash:0,push:0,stridePx:0,hitAt:-5,hitCombo:0,hitSource:'',
      cooldown:0,attackNumber:0,lastSwing:-1,boss:false,move:'',range:a.reach,hit:false,awake:false,id:'t'+i,...o.set};
  });
  Object.assign(s.p,{x:px,y:roof.y,surface:roof,ground:true,safe:{x:px,y:roof.y,surface:roof},hp:9,maxHp:9});
  return {s,p:s.p,events,roof,e:s.enemies[0]};
}
const seconds=(s,t,input=()=>({}),hz=120)=>{for(let i=0;i<t*hz;i++)if(update(s,input(i/hz)||{},1/hz)===false)break};
module.exports={stage,seconds};
if(require.main!==module)return;

/* 1. Each guild shows at least two different techniques and none of them
   lands before a readable warning, on a ronin who only stands and watches. */
const seen={},perKind={};
for(const kind of Object.keys(PEOPLE)){
  const used=new Set();
  for(const gap of [90,170,260,340]){
    const {s,p,e,events}=stage([{kind,x:1000+gap}],{index:Math.min(13,7)});
    e.woken=true;
    let up=null,hp=p.hp;
    for(let i=0;i<9*120;i++){
      p.hp=9;p.x=1000;p.vx=0;p.ground=true;p.y=500;p.surface=s.surfaces[0];if(p.action==='hurt')p.action='idle';
      const before=e.action,tech=e.tech;
      update(s,{},1/120);
      assert(Number.isFinite(e.x+e.y+e.vx+e.vy+e.progress),kind);
      if(e.action==='windup'&&before!=='windup'){up={tech:e.tech,at:s.time,peril:e.peril};used.add(e.tech)}
      if(e.action==='windup'&&e.tech!==up?.tech){up={tech:e.tech,at:s.time,peril:e.peril};used.add(e.tech)}
      if(p.hp<9){
        assert(up,kind+' struck without a warning');
        const told=s.time-up.at;
        assert(told>=.27,kind+' '+up.tech+' gave '+told.toFixed(2));
        seen[up.tech]=Math.min(seen[up.tech]??9,told);
      }
      assert(e.air||e.x>=-90&&e.x<=2690);
      if(!e.air&&e.role!=='drone')assert(kind==='silk'?e.y>=410&&e.y<=500:e.y===500,kind+' floats');
    }
  }
  perKind[kind]=[...used];
  assert(used.size>=2,kind+' repeats itself: '+[...used]);
}
console.log(perKind);
console.log('shortest warnings',Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,+v.toFixed(2)])));

/* 2. Every opening move can be answered, and different moves want different
   answers. Rehearse each one from its first warned frame with a real pad. */
const answers={
  parry:(t,at)=>({parry:t>=at&&t<at+.009}),jump:(t,at)=>({jump:t>=at&&t<at+.009}),
  through:(t,at,f)=>({dash:t>=at&&t<at+.009,move:t>=at&&t<at+.17?f:0}),
  away:(t,at,f)=>({dash:t>=at&&t<at+.009,move:t>=at?-f:0}),
  back:(t,at,f)=>({move:-f}),ahead:(t,at,f)=>({move:f}),
  drift:(t,at,f)=>({jump:t>=at&&t<at+.009,move:t>=at?f:0})
};
const wanted={},opened={};
for(const kind of Object.keys(PEOPLE))for(let n=0;n<PEOPLE[kind].seq.length;n++){
  for(const gap of [100,205,300]){
    const setup=()=>{const o=stage([{kind,x:1200+gap,set:{attackNumber:n,woken:true}}],{index:7,px:1200});update(o.s,{},1/120);return o};
    const first=setup(),name=first.e.tech;
    if(first.e.action!=='windup'||wanted[kind+' '+name])continue;
    const span=first.e.duration+first.e.stats.duration*(TECH[name].d||1)+1.1,good=new Set();
    let idle=0;
    for(const [how,pad] of Object.entries(answers))for(let at=.1;at<span-.2;at+=.045){
      if((how==='back'||how==='ahead')&&at>.1)continue;
      const {s,p,e}=setup(),hp=p.hp;let t=0,over=false;
      while(t<span&&p.hp===hp){
        // Only this one technique is on trial, not whatever he does next.
        if(e.action==='recover'||e.action==='hurt'||e.action==='idle'&&!e.hidden)over=true;
        if(over&&!e.air&&e.action!=='attack')e.cooldown=5;
        update(s,pad(t,at,1),1/120);t+=1/120;
      }
      if(p.hp===hp)good.add(how);
    }
    { const {s,p}=setup();const hp=p.hp;for(let t=0;t<span;t+=1/120){update(s,{},1/120)}idle=hp-p.hp; }
    wanted[kind+' '+name]={answers:[...good].join(' '),idle};
    opened[name]=true;
    assert(good.size,kind+' '+name+' has no answer');
    if(TECH[name].peril&&TECH[name].peril!=='push')assert(!good.has('parry')||name==='stomp',name+' should not be parried');
  }
}
console.table(wanted);

/* 3. A crowd takes turns. Two blows never share a beat, everyone gets a go,
   and nothing is thrown from outside the picture. */
const mobs=[['guard','guard','guard','hunter'],['viper','guard','drone','warden'],['palace','silk','bronze','silk'],
  ['duelist','mantis','brute','peacock'],['railhunter','railhunter','leech','heavy'],['shade','reaper','engineer','ronin']];
const pressure={};
for(const mob of mobs)for(const index of [1,8]){
  const {s,p,events}=stage(mob.map((kind,i)=>({kind,x:1310+i*95})),{index,px:1000});
  const blows=[],who=new Map();let sides=0,frames=0;
  for(let i=0;i<24*120;i++){
    const busy=s.enemies.map(e=>e.action);
    p.hp=9;p.invulnerable=0;if(p.action==='hurt')p.action='idle';p.x=1000;p.y=500;p.vx=p.vy=0;p.ground=true;p.surface=s.surfaces[0];
    update(s,{},1/120);
    s.enemies.forEach((e,j)=>{
      if(e.action==='attack'&&busy[j]==='windup'){
        const dx=p.x-e.x;
        assert(e.tech==='elbow'||dx<=430&&dx>=-760,e.kind+' '+e.tech+' from off screen '+dx);
        if(e.role!=='drone'&&e.move!=='shot'&&e.move!=='toss'&&!TECH[e.tech].start){blows.push(s.time);who.set(e.id,(who.get(e.id)||0)+1)}
      }
    });
    const near=s.enemies.filter(e=>Math.abs(e.x-p.x)<340&&!PEOPLE[e.kind].far);
    if(near.length>1){frames++;if(near.some(e=>e.x<p.x)&&near.some(e=>e.x>p.x))sides++}
    // Bodies may cross, but never settle inside each other.
  }
  for(let i=1;i<blows.length;i++)assert(blows[i]-blows[i-1]>.24,mob+' two blows at once '+(blows[i]-blows[i-1]).toFixed(3));
  const melee=mob.filter(k=>!PEOPLE[k].far).length;
  assert(who.size===melee,mob+' leaves someone idle '+[...who]);
  pressure[mob.join(' ')+' '+index]={blows:blows.length,shares:[...who.values()].join('/'),flanked:+(sides/Math.max(1,frames)).toFixed(2),hurts:events.filter(e=>e.type==='hurt').length};
}
console.table(pressure);

/* 4. Footing. They follow by real hops, never leave the boards, and a
   sealed sentry stays on the deck that holds the gate. */
const upper={x:1500,y:350,w:500,h:34,kind:'balcony',thin:true},far={x:2760,y:470,w:600,h:300,kind:'roof'};
const hops={};
for(const kind of Object.keys(PEOPLE).filter(k=>PEOPLE[k].jump)){
  const {s,p,e,events,roof}=stage([{kind,x:1300,set:{woken:true}}],{decks:[upper,far],px:1700});
  const stand=(b,x)=>Object.assign(p,{x,y:b.y,surface:b,ground:true,vx:0,vy:0,hp:9,action:p.action==='hurt'?'idle':p.action,invulnerable:3,safe:{x,y:b.y,surface:b}});
  const run=(t,b,x)=>{for(let i=0;i<t*120;i++){stand(b,x);const old={x:e.x,y:e.y},gone=e.hidden;update(s,{},1/120);assert(gone||Math.abs(e.y-old.y)<16&&Math.abs(e.x-old.x)<16,kind+' teleports '+e.tech);
    if(!e.air&&e.action!=='attack')assert(kind==='silk'&&e.y<e.surface.y||s.surfaces.some(b=>e.y===b.y&&e.x>=b.x-1&&e.x<=b.x+b.w+1),kind+' off the boards')}};
  run(9,upper,1700);const up=e.surface===upper;
  run(9,roof,2300);const down=e.surface===roof;
  run(7,far,2860);const over=e.surface===far;
  hops[kind]={climbs:up,crosses:over,returns:down,jumps:events.filter(q=>q.type==='foeJump').length};
  if(!PEOPLE[kind].far){assert.equal(up,PEOPLE[kind].jump[0]>=150,kind+' climb');assert(down,kind+' stranded')}
  const w=stage([{kind,x:1300,set:{woken:true,marked:true}}],{decks:[upper,far],px:1700});
  for(let i=0;i<5*120;i++){Object.assign(w.p,{x:1700,y:350,surface:upper,ground:true,hp:9,invulnerable:3});update(w.s,{},1/120)}
  assert.equal(w.e.surface,w.roof,kind+' deserted the gate');
}
console.table(hops);
{ // The marksman changes roofs between volleys and hops clear of a rush.
  const {s,p,e,events}=stage([{kind:'hunter',x:1420,set:{woken:true}}],{decks:[{...upper,y:310}],px:1040});let rose=false;
  for(let i=0;i<16*120;i++){Object.assign(p,{x:1040,y:500,ground:true,surface:s.surfaces[0],hp:9,invulnerable:2,vx:0});update(s,{},1/120);rose||=e.surface.thin}
  assert(rose,'hunter stays put');
  const q=stage([{kind:'hunter',x:1500,set:{woken:true}}],{px:1370});let gap=0;
  for(let i=0;i<4*120;i++){Object.assign(q.p,{hp:9,invulnerable:2});update(q.s,{},1/120);gap=Math.max(gap,q.e.x-q.p.x)}
  assert(q.events.some(a=>a.type==='foeJump')&&gap>240,'hunter lets himself be cornered '+gap);
}

for(const kind of ['drone','peacock','leech']){ // Nobody hangs over the ronin's head.
  const {s,p,e}=stage([{kind,x:1150,set:{woken:true}}],{index:7,px:1100});let over=0,n=0;
  for(let i=0;i<20*120;i++){Object.assign(p,{hp:9,invulnerable:1,x:1100,y:500,vx:0,ground:true,surface:s.surfaces[0]});update(s,{},1/120);n++;if(Math.abs(e.x-1100)<90)over++}
  assert(over/n<.35,kind+' hovers overhead '+over/n);
}

/* 5. Off duty and caught out. */
const habits=new Set();let noticed=0,swapped=0,snuck=0;
for(const kind of Object.keys(PEOPLE)){
  const {s,p,e,events}=stage([{kind,x:2300},{kind,x:2050}],{px:1120});
  const posts=s.enemies.map(e=>e.originX);
  for(let i=0;i<60*120;i++){p.x=1120;update(s,{},1/120);for(const o of s.enemies)if(o.bit)habits.add(o.bit)}
  if(e.post!=null&&e.post!==posts[0])swapped++;
  assert(s.enemies.every(o=>o.mode==='patrol'||o.mode==='statue'),kind+' saw through a district');
  s.enemies.length=1;e.x=1800;e.face=-1;p.x=1800-560;
  if(!PEOPLE[kind].statue){
    for(let i=0;i<14;i++)update(s,{},1/120);
    assert.equal(e.mode,'notice',kind);noticed++;
    assert(events.some(q=>q.type==='notice'));
    // Out of sight he searches, then goes back to his round.
    seconds(s,1.2);assert.equal(e.mode,'fight');
    p.x=60;p.safe.x=60;e.x=1200;const modes=new Set();
    for(let i=0;i<12*120;i++){p.x=60;p.y=-80;p.vx=p.vy=0;p.ground=false;update(s,{},1/120);modes.add(e.mode)}
    assert(modes.has('search')&&e.mode==='patrol',kind+' never gave up '+[...modes]);
  }
  if(PEOPLE[kind].far||PEOPLE[kind].statue)continue;
  const q=stage([{kind,x:1300,set:{face:1,beat:{to:1300,until:99}}}],{px:1180});
  update(q.s,{},1/120);assert(q.e.openBack>q.s.time,kind+' back');
  const hp=q.e.hp;RainSim.wound(q.s,q.e,2,1,100,'blade');
  assert(hp-q.e.hp>=Math.min(hp,5),kind+' sneak');assert.equal(q.e.mode,'fight');snuck++;
}
for(const bit of ['smoke','phone','look','chat','tea','kata','fix','sharpen','stretch'])assert(habits.has(bit),bit);
console.log({habits:[...habits].join(' '),noticed,swapped,snuck});

/* 6. A sealed fight: the wave comes on stage, harmless until its boots are
   down, keeps inside the curtain and works from both sides. */
for(const mob of [['guard','guard','viper'],['duelist','brute','silk','hunter'],['heavy','palace','mantis','leech'],
  ['shade','reaper','ronin'],['engineer','bronze','drowned'],['sentinel','railhunter','peacock','immortal'],['warden','drone','guard']]){
  const {s,p,events}=stage([],{index:7,px:1300});
  s.arenas=[{n:0,x0:1050,x1:1950,y:500,kind:'scan',plan:[mob],early:0,state:'wait',wave:-1,left:0,at:0,next:0,edgeAt:-9,used:[]}];
  let both=0,n=0;const from={'-1':0,1:0};
  for(let i=0;i<25*120;i++){
    const busy=s.enemies.map(e=>e.action);
    Object.assign(p,{hp:9,x:1500,y:500,vx:0,vy:0,ground:true,surface:s.surfaces[0],invulnerable:1});
    update(s,{},1/120);
    s.enemies.forEach((e,j)=>{
      if(e.entry)assert(e.action!=='windup'&&e.action!=='attack',e.kind+' swings while entering');
      else if(!e.hidden&&e.role!=='drone')assert(e.x>=1050&&e.x<=1950,e.kind+' walks through the curtain '+e.x);
      if(busy[j]==='windup'&&e.action==='attack')from[Math.sign(e.x-p.x)||1]++;
    });
    if(i>5*120){n++;if(s.enemies.some(e=>e.x<1500)&&s.enemies.some(e=>e.x>1500))both++}
  }
  assert.equal(s.enemies.length,mob.length);assert(s.enemies.every(e=>!e.entry&&e.mode==='fight'),mob+' '+s.enemies.map(e=>e.mode));
  assert(from[-1]&&from[1],mob+' one-sided');assert(both/n>.5,mob+' never surrounds '+both/n);
}
for(const kind of ['guard','viper','warden','duelist']){
  // Run past an open-street foe: he follows, gives up, walks home, forgets.
  const {s,p,e,events,roof}=stage([{kind,x:1500,set:{face:-1}}],{px:1300});roof.w=5000;
  const modes=[];let far=0;
  for(let i=0;i<22*120;i++){
    p.hp=9;p.invulnerable=1;if(p.x>4300){p.x=4300}
    update(s,{move:1},1/120);far=Math.max(far,e.x-1500);
    if(modes.at(-1)!==e.mode)modes.push(e.mode);
  }
  assert(far>120,kind+' never gave chase '+far);
  assert(events.some(q=>q.type==='lost')&&e.mode==='patrol',kind+' still chasing '+modes);
}
console.log('arena and pursuit ok');

/* 7. On a pitched roof a man who is thrown, or who jumps, really leaves the
   tiles and comes down on them again. */
for(const kind of ['viper','guard','heavy','silk'])for(const shape of ['slope','dome']){
  const pitched={x:3000,y:460,w:900,h:300,kind:'roof',[shape]:shape==='slope'?120:90},{s,p,e}=stage([{kind,deck:pitched,x:3400,set:{woken:true}}],{decks:[pitched],px:2500});
  const at=x=>RainParkour.deckY(pitched,x);
  e.y=at(e.x);let up=0;
  RainSim.wound(s,e,1,1,300,'blade',{type:'rise',power:1,launch:true,loft:[120,-700]});
  for(let i=0;i<5*120;i++){
    p.hp=9;p.invulnerable=1;update(s,{},1/120);if(!s.enemies.includes(e))break;up=Math.max(up,at(e.x)-e.y);
    if(e.action==='launch')assert(e.actionTime<3,kind+' hangs over the '+shape);
    if(e.surface===pitched&&!e.air&&!e.fling&&e.mode&&(e.action==='run'||e.action==='idle'))assert(Math.abs(e.y-at(e.x))<14,kind+' walks off the tiles '+(e.y-at(e.x)));
  }
  assert(e.removed||!e.fling&&!['launch','down'].includes(e.action),kind+' '+e.action);
  if(kind==='viper')assert(up>40,'viper never left the '+shape+' '+up);
}
console.log('pitched roofs ok');
