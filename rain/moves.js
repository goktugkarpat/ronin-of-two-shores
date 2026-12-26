/* The move list. Beside the page a real ronin performs the chosen move on a
   quiet deck, against a real guard: the ordinary simulation on a short loop,
   with nothing to win, lose or save. */
(() => {
  'use strict';
  if(typeof document==='undefined')return;
  const {min,max}=Math;
  // keys: [word, action] pairs joined into key caps by the page.
  const tap=(t,...at)=>at.some(a=>t>=a&&t<a+.035);
  const list=[
    {name:'Light tether',keys:['grapple'],text:'Throw the line at a light in reach. It flings you onward with all your speed.',tether:true,span:2.6,
      play:t=>({move:t>.35&&t<2?1:0,grapple:tap(t,.62)})},
    {name:'Wake cut',keys:['grapple','attack'],text:'Strike as you fly off a light. The red arc cuts through a bolt or two guards.',tether:true,wake:true,gap:736,span:2.3,
      play:t=>({move:t>.34&&t<1.19?1:0,grapple:tap(t,.48),attack:tap(t,.77)})},
    {name:'Tether a foe',keys:['grapple','attack'],text:'A light one flies to your blade. To a heavy one, you fly.',gap:330,
      play:t=>({grapple:tap(t,.5),attack:tap(t,.86)})},
    {name:'Three cuts',keys:['attack','attack','attack'],text:'Land all three. The third throws them back.',gap:92,
      play:t=>({attack:tap(t,.5,.84,1.2)})},
    {name:'Rising cut',keys:['up+attack'],text:'Lifts a light foe off the boards.',gap:88,
      play:t=>({up:t>.4&&t<.75,attack:tap(t,.5)})},
    {name:'Sky chain',keys:['up+attack','attack','attack','attack'],text:'Follow them up. The last cut drives them down.',gap:88,span:3.4,
      play:t=>({up:t>.4&&t<.62,attack:tap(t,.5,.86,1.12,1.4)})},
    {name:'Falling edge',keys:['jump','down+attack'],text:'Dive from any height. The ground shakes on impact.',gap:104,
      play:t=>({jump:tap(t,.45),jumpHeld:t>.45&&t<.8,move:t>.45&&t<.85?1:0,down:t>.8&&t<1.3,attack:tap(t,.86)})},
    {name:'Gathered cut',keys:['down+attack …'],text:'Hold until the blade glows, then let go. Cuts everything around you.',gap:120,foes:2,span:3.2,
      play:t=>({down:t>.4&&t<.62,attack:t>.48&&t<1.2})},
    {name:'Passing cut',keys:['dash','attack'],text:'Straight through, out the other side.',gap:170,
      play:t=>({move:t>.4&&t<.62?1:0,dash:tap(t,.5),attack:tap(t,.58)})},
    {name:'Parry and reply',keys:['parry','attack'],text:'Turn the blow aside at the last moment. The reply bites deeper.',gap:96,span:3.6,live:true,
      play:(t,s,m)=>{
        const e=s.enemies[0];
        if(e&&e.action==='attack'&&!m.turned&&t>.3){m.turned=t;return {parry:true}}
        return {attack:!!m.turned&&tap(t,m.turned+.16)};
      }},
    {name:'Finisher',keys:['attack'],text:'Beside a reeling foe one press ends it in two crossing cuts.',gap:84,reel:true,
      play:t=>({attack:tap(t,.62)})},
    {name:'Bow',keys:['bow'],text:'A quick arrow. Hold it for a heavy one that pierces and knocks down.',gap:400,span:3.4,
      play:t=>({bow:tap(t,.4)||t>1.15&&t<1.75})},
    {name:'Tulip cut',keys:['× 3','dash'],text:'Land three different moves and the tulip opens. Dash through a foe to spend it.',gap:150,span:3,bloom:true,
      play:t=>({move:t>.6&&t<.9?1:0,dash:tap(t,.7)})},
    // The Sunken Empire
    {name:'Lightning arrow',keys:['down+bow'],text:'Leaps from the first foe to the next two. 35 energy.',gap:300,foes:3,empire:true,
      play:t=>({down:t>.35&&t<.8,bow:tap(t,.5)})},
    {name:'Blade storm',keys:['down+attack'],text:'On the ground, with full energy. Jump or dash to stop.',gap:110,foes:2,empire:true,span:3.6,
      play:t=>({down:t>.4&&t<.62,attack:tap(t,.5)})}
  ];

  let demo=null,index=0,at=0,cam=0,memo={};
  // Pictures and sparks only: no sound, tokens, hints or progress.
  function show(type,d){
    if(!demo||type==='coin'||type==='relic'||type==='heal')return;
    RainBloom.event(demo,type,d);
    RainScene.effect(type,d);RainImpact.trigger(type,d,demo);
  }
  function build(){
    const m=list[index],street=m.empire?7:0;
    demo=null;RainScene.clear();RainImpact.clear();
    const s=RainSim.create(street,{},show),p=s.p;
    // The widest open deck of the street, away from its first and last yards.
    const deck=s.level.platforms.filter(b=>!b.thin&&b.x<s.level.width&&!b.shape).sort((a,b)=>min(b.w,1700)-min(a.w,1700))[0];
    const x=deck.x+max(320,deck.w*(m.tether?.12:.36));
    Object.assign(p,{x,y:deck.y,surface:deck,ground:true,face:1,safe:{x,y:deck.y,surface:deck}});
    const mould=s.enemies.find(e=>e.kind==='guard')||s.enemies.find(e=>!e.boss&&(e.role||e.kind)!=='drone');
    s.enemies.length=0;
    for(let i=0;i<(m.foes||1)&&mould;i++){
      const side=m.name==='Gathered cut'||m.name==='Blade storm'?(i%2?-1:1):1;
      s.enemies.push({...mould,stats:{...mould.stats},id:'demo-'+i,elite:false,awake:true,patrol:false,
        x:x+side*(m.gap||100)+(side>0?i*130:0),y:deck.y,surface:deck,originX:x+(m.gap||100),face:-side,hp:14,maxHp:14,cooldown:m.live?.5:99,seed:i*2.9});
    }
    s.level={...s.level,hints:[],hooks:m.tether?[{x:x+330,y:deck.y-250,skin:'drone',anchor:true}]:[],pickups:[]};if(m.tether&&!m.wake)s.enemies.length=0;s.arena=null;s.arenas=[];s.cargo=[];s.knots=[];
    RainBloom.create(s);
    if(m.bloom){Object.assign(s.bloom,{full:true,chain:[0,1,2],charged:0})}
    demo=s;memo={};at=0;
    cam=p.x-770;RainSim.camera(s,p.x-416,1);
  }
  function open(i){index=(i+list.length)%list.length;build();return list[index]}
  function step(dt){
    if(!demo)return;
    const m=list[index],n=max(1,Math.ceil(dt*120));
    at+=dt;
    for(let i=0;i<n;i++){
      const u=dt/n,t=at-dt+u*(i+1);
      RainScene.advance(u);RainImpact.advance(u);
      if(window.RainFeel?.hold?.(u))continue;
      const p=demo.p;
      if(!m.live)for(const e of demo.enemies)e.cooldown=max(e.cooldown,1);
      if(m.reel&&t>.3&&!memo.reeled){memo.reeled=true;const e=demo.enemies[0];if(e)RainSim.kit.action(e,'stunned',1.4)}
      if(p.hp<p.maxHp)p.hp=p.maxHp;
      RainSim.update(demo,{move:0,aim:NaN,...m.play(t,demo,memo)},u);
      RainBloom.step(demo);
    }
    RainSim.camera(demo,p0(),dt);
    // The pair stays in the open half of the picture, right of the page.
    cam+=(demo.p.x-770-cam)*(1-Math.exp(-dt*3.2));
    if(at>(m.span||2.8))build();
  }
  const p0=()=>demo.p.x-416;
  // Lift the street a little so the caption lies on the water, not the boards.
  function draw(time,save){
    if(!demo)return;
    const p=demo.p,lift=p.frameLift;p.frameLift=lift-104;
    RainScene.draw(demo,cam,time,save,0,false);p.frameLift=lift;
  }
  function close(){demo=null;RainScene.clear();RainImpact.clear()}
  window.RainMoves={list,open,step,draw,close,get demo(){return demo}};
})();
