// Renderer checks, running the game's own body and accessory drawing in a
// clean context. Read existing pose cache only here; no game debug hooks.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..','rain');
let frames=0,held=0,skids=0,maxSlip=0,maxWrist=0,stack=0;
const pass=()=>{};
const gradient={addColorStop:pass};
function finite(...values){
  for(const v of values)if(typeof v==='number')assert.ok(Number.isFinite(v),'nonfinite transform');
}
const ctx=new Proxy({
  globalAlpha:1,save(){++stack},restore(){--stack},
  createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
  translate:finite,rotate:finite,transform:finite,scale:finite,drawImage:finite,
  lineTo:finite,moveTo:finite,arc:finite,quadraticCurveTo:finite,bezierCurveTo:finite
},{get:(obj,name)=>obj[name]??pass});
const world={console,URL,Path2D:class{},Image:class{width=512;height=512;naturalWidth=512;naturalHeight=512;set src(url){this.onload()}},
  document:{currentScript:{src:'https://local.invalid/rain/foes.js'},createElement:()=>({getContext:()=>ctx})}};
world.window=world;
const js=fs.readFileSync(process.argv[2]||path.join(root,'foes.js'),'utf8');
world.knees=[];world.boots=[];
vm.runInNewContext(js.replace('window.RainFoes={','window.RainFoes={poses,')
  .replace('segment(c,atlas[0],hip,knee,31*bulk);',
    'window.knees[far?1:0]=knee;window.boots[far?1:0]=foot;$&'),world);
const kneeStats={};
const soles={tested:0,maxGap:0,maxDepth:0,maxDrift:0};
function contactOf(f,heavy){
  // Support points measured along the alpha edge of both boot sprites.
  const shape=heavy?[[-10.51,11.61],[-8.24,11.92],[-2.26,12.13],[15.46,11.92],[18.45,11.51],[19.58,11.2],[20.71,10.79]]:
    [[-5.82,9.21],[-4.61,9.40],[6.84,9.79],[12.61,9.69],[15.14,9.31],[16.46,9.02],[17.88,8.44]];
  const a=f.pitch, c=Math.cos(a),s=Math.sin(a);
  const px=a>0?(heavy?19.6:16.4):(heavy?-9.5:-5.6);
  const py=a>0?(heavy?11.2:9):(heavy?11.76:9.33);
  return {x:f.x+px*(c-1)-py*s,y:f.y+Math.max(...shape.map(([x,y])=>x*s+y*c))};
}
const {RainFoes}=world;
for(const file of ['levels.js','levels-a.js','levels-b.js','levels-c.js','levels-d.js','sim.js','parkour.js','newfoes.js','boss1.js','boss2.js'])vm.runInNewContext(fs.readFileSync((/^levels/.test(file)?path.join(__dirname,'sabit',file):path.join(root,file)),'utf8'),world);
const {RainSim}=world;
const actors={};
for(const [index] of RainSim.levels.entries())
  for(const e of RainSim.create(index).enemies)
    if(!actors[e.kind]||!e.elite)actors[e.kind]=e.stats;
const options={guard:['slash'],warden:['slash'],ronin:['slash','lunge'],reaper:['chain','slash'],
  shade:['lunge'],viper:['lunge'],hunter:['shot'],engineer:['shot'],drone:['shot'],
  heavy:['slam','slash'],collector:['rush','volley','slam'],ferryman:['rush','volley','slam']};
function step(e,t){
  const entry=stack;
  RainFoes.draw(ctx,e,t,t);
  ++frames;
  assert.equal(stack,entry);
  if(e.kind==='drone')return;
  const q=RainFoes.poses.get(e);
  for(const limb of [q.hand,q.front,q.lead,q.rear,q.hip])finite(limb.x,limb.y);
  return q;
}
function trial(kind,face,rate,move,seq){
  const stats=actors[kind],scale=stats.height/150;
  const e={kind,x:0,y:0,hp:stats.hp,maxHp:stats.hp,face,stats,seed:1.25,range:stats.reach,
    phase:1,boss:kind==='collector'||kind==='ferryman',aim:face===1?-.2:Math.PI+.2,
    watch:kind==='ronin',marked:face===-1,
    stridePx:0,attackNumber:seq,move};
  let t=0,previous;
  const maxima=new Map();
  function simulate(action,duration,dir=0){
    Object.assign(e,{action,duration,vx:stats.speed*e.face*dir});
    const steps=Math.ceil(duration*rate);
    for(let i=0;i<steps;i++){
      e.progress=i/steps;e.actionTime=duration*e.progress;
      const truck=e.vx/rate;
      e.x+=truck;e.stridePx+=Math.abs(truck);
      const q=step(e,t);t+=1/rate;
      if(!q)continue;
      // Both endpoints must be past the 206ms captain pivot.
      if(action==='run'&&i-1>=rate*.206){
        for(let leg=0;leg<2;leg++){
          const a=previous.knees[leg],b=world.knees[leg],key=kind+'-'+rate;
          const m=kneeStats[key]??={v:0,a:0};
          b.vx=b.x-a.x;b.vy=b.y-a.y;
          if(a.vx!=null){
            m.v=Math.max(m.v,Math.hypot(b.vx,b.vy));
            m.a=Math.max(m.a,Math.hypot(b.vx-a.vx,b.vy-a.vy));
          }
        }
        let slip=Infinity;
        const heavy=kind==='heavy'||kind==='ferryman';
        for(const foot of ['lead','rear']){
          const a=previous[foot],b=q[foot];
          const id=foot==='lead'?1:0;
          const shoe=contactOf(world.boots[id],heavy);
          soles.maxDepth=Math.max(soles.maxDepth,shoe.y);
          if(a.y===b.y&&b.y===(heavy?-12:-10)){
            const old=contactOf(previous.boots[id],heavy);
            const drift=Math.abs(truck+e.face*scale*(shoe.x-old.x));
            soles.maxGap=Math.max(soles.maxGap,-shoe.y);
            soles.maxDrift=Math.max(soles.maxDrift,drift);
            ++soles.tested;
          }
          if(Math.abs(a.y-b.y)<.002&&Math.abs(b.pitch)<.03)
            slip=Math.min(slip,Math.abs(truck+e.face*scale*(b.x-a.x)));
        }
        if(Number.isFinite(slip)){
          ++held;maxSlip=Math.max(maxSlip,slip);
          if(slip>.04){
            ++skids;
            if(process.env.FOE_SKID)console.log(kind,rate,i/rate,slip,q.lead,q.rear);
          }
        }
      }
      if(previous&&action==='attack'&&i===0)maxWrist=Math.max(maxWrist,
        Math.hypot(q.hand.x-previous.hand.x,q.hand.y-previous.hand.y)*rate/60);
      if(process.env.FOE_TRACE&&face===1){
        const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
        const abspt=v=>({x:q.hip.x+v.x*Math.cos(q.lean)-v.y*Math.sin(q.lean),
                        y:q.hip.y+v.x*Math.sin(q.lean)+v.y*Math.cos(q.lean)});
        const pos=abspt(q.hand),palm=abspt(q.front),theta=q.angle+q.lean;
        if(previous&&['windup','attack','recover'].includes(action)){
          const dt=theta-previous.theta,da=Math.abs(Math.atan2(Math.sin(dt),Math.cos(dt)));
          const tag=action+(i===0?'*':'');
          const record=(val,id)=>{
            const key=tag+id;
            if(val>(maxima.get(key)?.v||0))maxima.set(key,{v:val,p:e.progress});
          };
          record(delta(pos,previous.pos),'H');record(delta(palm,previous.palm),'P');record(da,'A');
        }
        previous={pos,palm,theta};
      }else previous={};
      Object.assign(previous,{hand:{...q.hand},lead:{...q.lead},rear:{...q.rear},
        knees:world.knees.slice(),boots:world.boots.slice()});
    }
  }
  simulate('idle',.12);simulate('run',1.65,1);
  if(kind==='hunter'||kind==='engineer')simulate('run',.95,-1);
  simulate('windup',stats.wind);simulate('attack',stats.duration);simulate('recover',stats.wait);
  e.face*=-1;simulate('run',.48,1);
  for(const hit of [1,2,3]){
    Object.assign(e,{hitAt:t,hitSource:'blade',hitPower:[0,136,189,328][hit],hitDir:face,hitCombo:hit,hitCrossCut:hit<3&&face===-1});
    simulate('hurt',hit===3?.27:.165);simulate('idle',.14);
  }
  Object.assign(e,{hitAt:t,hitSource:'parry',hitPower:290,hitDir:face,hitCombo:0});
  simulate('hurt',.64);e.hitAt=t;e.hp=0;simulate('dead',.79);
  if(maxima.size)console.log(kind,move,rate,...[...maxima]
    .filter(([key,{v}])=>v>(key.endsWith('A')?.38:15)*60/rate)
    .map(([key,{v,p}])=>key+' '+v.toFixed(2)+' @'+p.toFixed(3)));
}
// Verify the world-space contact point at the simulated release. A heavy
// shares the captain's bones but is shorter and lands on the corner of
// its square press. The telegraph stays 98 game pixels from both actors.
function contact(){
  for(const face of [-1,1])for(const phase of [1,2,3]){
    for(const [kind,rim,tip] of [['collector',0,63.5],['ferryman',0,81],['heavy',19,84]]){
      const stats=actors[kind],scale=stats.height/150;
      const e={kind,face,phase,stats,x:500,y:500,boss:kind!=='heavy',move:'slam',attackNumber:2,
        hp:stats.hp,maxHp:stats.hp,action:'attack',duration:stats.duration,progress:.28,actionTime:.28*stats.duration};
      // Thirty milliseconds before the wave, the lowest edge must
      // still be moving into contact, not already resting on the deck.
      const preview=step({...e,progress:.22,actionTime:.22*stats.duration},1.97);
      const low=preview.hip.y+preview.hand.y*Math.cos(preview.lean)+preview.hand.x*Math.sin(preview.lean);
      const a=preview.angle+preview.lean;
      const edge=kind==='ferryman'?[[0,81],[16,75],[29,65],[37,53],[39,46],[27,29]]:
        kind==='heavy'?[[19,84],[30,77]]:[[0,63.5]];
      assert.ok(edge.every(([x,y])=>scale*(low+x*Math.sin(a)-y*Math.cos(a))< -12),kind+' early ground strike');
      const q=step(e,2),theta=q.angle+q.lean;
      const x=q.hip.x+q.hand.x*Math.cos(q.lean)-q.hand.y*Math.sin(q.lean)+rim*Math.cos(theta)+tip*Math.sin(theta);
      const y=q.hip.y+q.hand.y*Math.cos(q.lean)+q.hand.x*Math.sin(q.lean)+rim*Math.sin(theta)-tip*Math.cos(theta);
      if(process.env.FOE_CONTACT)console.log(kind,x*scale,y*scale);
      assert.ok(Math.abs(x*scale-98)<1,kind+' missed the marker');
      assert.ok(Math.abs(y*scale)<2,kind+' missed the deck');
      for(const combo of [1,2,3]){
        Object.assign(e,{hitDir:1,hitCombo:combo,hitAt:1.939,hitPower:280,hitCrossCut:combo<3,hitPlunge:combo===3});
        const s=step(e,2),a=s.angle+s.lean;
        const tx=s.hip.x+s.hand.x*Math.cos(s.lean)-s.hand.y*Math.sin(s.lean)+rim*Math.cos(a)+tip*Math.sin(a);
        const ty=s.hip.y+s.hand.y*Math.cos(s.lean)+s.hand.x*Math.sin(s.lean)+rim*Math.sin(a)-tip*Math.cos(a);
        if(process.env.FOE_CONTACT)console.log(kind,combo,tx*scale,ty*scale);
        assert.ok(Math.abs(tx*scale-98)<3&&Math.abs(ty*scale)<3,kind+' lost a marked hit under pressure');
      }
    }
    for(const move of ['slash','chain']){
      const stats=actors.reaper,range=move==='slash'?155:stats.reach;
      const e={kind:'reaper',face,phase,stats,x:100,y:500,move,range,attackNumber:phase,
        hp:stats.hp,maxHp:stats.hp,action:'attack',duration:stats.duration,progress:.18,actionTime:.18*stats.duration};
      const hook=step(e,2).hook;
      assert.ok(Math.abs(hook.x*stats.height/150-range)<20,'hook missed');
      Object.assign(e,{action:'hurt',duration:.64,progress:0,actionTime:0,hitAt:2.01,hitDir:-face,hitSource:'parry'});
      const caught=step(e,2.01).hook;
      assert.ok(Math.hypot(hook.x-caught.x,hook.y-caught.y)<1,'hook jumped during parry');
    }
    for(const kind of ['ronin','shade','viper','engineer','hunter','collector','ferryman']){
      const boss=kind==='collector'||kind==='ferryman';
      const move=boss?'volley':kind==='engineer'||kind==='hunter'?'shot':'lunge';
      const a=actors[kind],stats={...a,height:a.height+(phase===3&&!boss?14:0)};
      const e={kind,face,phase,stats,x:0,y:0,boss,move,attackNumber:phase,
        aim:face>0?-.21:Math.PI+.21,hp:a.hp,action:'attack',duration:a.duration,
        progress:boss?.28:.18,actionTime:(boss?.28:.18)*a.duration};
      const q=step(e,2),a0=q.lean,scale=stats.height/150,grip=boss?q.front:q.hand;
      const x=scale*(q.hip.x+grip.x*Math.cos(a0)-grip.y*Math.sin(a0));
      const y=scale*(q.hip.y+grip.x*Math.sin(a0)+grip.y*Math.cos(a0));
      if(move==='lunge'){
        const [tx,ty]=kind==='ronin'?[-13,-79]:[12.22,-44.89];
        const edge=x+scale*(tx*Math.cos(a0+q.angle)-ty*Math.sin(a0+q.angle));
        assert.ok(Math.abs(edge-88)<1,kind+' lunge length');
      }else{
        const a=a0+q.barrel;
        const dx=boss?0:36*Math.cos(a)+2*Math.sin(a),dy=boss?0:36*Math.sin(a)-2*Math.cos(a);
        const gap=Math.hypot(x+dx*scale-(boss?32:29),y+dy*scale+stats.height*.58);
        assert.ok(gap<1,kind+' emitted a floating spark');
      }
    }
  }
}
function slashes(){
  // Measure the two arcs, including late arrivals through 59% of the
  // swing. The central hero silhouette reaches 28px beyond its origin.
  for(const kind of ['guard','warden','ronin','reaper','heavy'])
  for(const attackNumber of [1,2])for(const pressure of [0,1,-1]){
    const stats=actors[kind],duration=stats.duration,range=Math.min(155,stats.reach);
    const e={kind,stats,attackNumber,face:1,x:0,y:0,move:'slash',phase:1,range,duration,action:'attack'};
    for(let t=18;t<=59;t++){
      e.progress=t/100;e.actionTime=e.progress*duration;
      // Rush through a glancing hit with the swing already committed.
      // The face and collar take it, the live edge cannot leave the hero.
      const now=2+e.actionTime;
      if(pressure)Object.assign(e,{hitDir:pressure,hitAt:now-.089,hitCombo:3,hitSource:'blade',hitPower:428});
      const q=step(e,now),a=q.lean+q.angle;
      const hand=q.hip.x+q.hand.x*Math.cos(q.lean)-q.hand.y*Math.sin(q.lean);
      const reach=(x,y)=>hand+x*Math.cos(a)+y*Math.sin(a);
      const edge=kind==='heavy'?Math.max(reach(-34,75),reach(-21,84)):
        kind==='reaper'?q.hook.x+10:kind==='ronin'?reach(-13,79):reach(0,63.5);
      assert.ok(edge*stats.height/150+5>=range-28,kind+' withdrew before the hit window ended');
      assert.ok(Math.hypot(q.hand.x-q.near.x,q.hand.y-q.near.y)<62,kind+' overstretched sleeve');
    }
  }
}
function lateHit(){
  // With the same time and impact, the end of the committed action
  // and the beginning of recovery must agree on the support pose.
  for(const [kind,moves] of Object.entries(options)){
    if(kind==='drone')continue;
    const stats=actors[kind];
    for(const move of moves)for(const hitCombo of [1,3])for(const hitDir of [-1,1]){
      const e={kind,move,stats,hitCombo,hitDir,boss:kind==='collector'||kind==='ferryman',
        face:1,x:0,y:0,attackNumber:1,phase:2,range:stats.reach,hitSource:'blade',hitAt:3.94,
        hitPower:224,aim:.2,action:'attack',duration:stats.duration,progress:1,actionTime:stats.duration};
      const {hip,lean,hand}=step(e,4);
      Object.assign(e,{action:'recover',progress:0,actionTime:0,duration:.61});
      const q=step(e,4);
      assert.ok(Math.hypot(q.hip.x-hip.x,q.hip.y-hip.y,q.lean-lean,q.hand.x-hand.x,q.hand.y-hand.y)<1e-5,
        kind+' lost support after late hit');
    }
  }
}
function followUp(){
  // The game keeps the captain's counter window open through the next
  // hit. Sample halfway between frames so the incoming pose must move.
  for(const kind of ['ferryman','collector'])for(const face of [1,-1])
  for(const action of ['hurt','stunned'])for(const frame of [5,7,10,14]){
    const stats=actors[kind],duration=action==='hurt'?.64:1.14;
    const e={kind,face,stats,boss:true,phase:2,x:0,y:0,seed:.4,move:'slam',action,duration,
      hitAt:1,hitDir:-face,hitPower:290,hitCombo:0,hitSource:'parry'};
    let previous;
    for(let i=0;i<=frame+9;i++){
      const time=1+i/60;
      e.actionTime=i/60;e.progress=e.actionTime/duration;
      if(i===frame)Object.assign(e,{hitAt:time-1/120,hitSource:'blade',hitPower:220,hitCombo:1});
      const q=step(e,time),c=Math.cos(q.lean),s=Math.sin(q.lean);
      const point=({x,y})=>[q.hip.x+x*c-y*s,q.hip.y+x*s+y*c];
      const current=[point(q.hand),point(q.front),[q.hip.x,q.hip.y]];
      if(i===frame)current.forEach(([x,y],j)=>{
        assert.ok(Math.hypot(x-previous[j][0],y-previous[j][1])<4,kind+' snapped on follow-up');
      });
      previous=current;
    }
  }
}
// Render a second pass at an identical clock for wet-floor reflections,
// and interrupt active poses with service, cargo stun, parry and pivots.
function repeat(){
  const details=['lead','rear','hip','hand','front','far','near','hook'];
  const sample=q=>q&&[q.angle,q.lean,q.viewFace,q.spin||0,q.second,q.barrel,q.neck,q.nod,q.veil||0,
    ...details.flatMap(k=>q[k]?[q[k].x,q[k].y,q[k].pitch||0]:[])];
  for(const [kind,moves] of Object.entries(options)){
    const stats=actors[kind];
    const e={kind,stats,face:1,phase:2,x:150,y:340,seed:1.2,range:stats.reach,move:moves[0],
      hp:stats.hp,maxHp:stats.hp,boss:kind==='collector'||kind==='ferryman',attackNumber:2,
      watch:kind==='ronin',marked:true,action:'idle',actionTime:0,duration:1,guardAt:-1,
      aim:.22,stridePx:0,vx:0};
    for(let i=0;i<158;i++){
      const t=1+i/60;
      if(i===0&&kind==='engineer')Object.assign(e,{repairAt:t,patient:{x:357,y:250,stats:actors.drone,hp:3}});
      if(i===0&&kind==='ferryman')e.echo={at:t+.86};
      if(i===0&&kind==='warden')e.guardAt=t;
      if(i===14||i===40||i===45)e.face*=-1;
      const change=(action,duration)=>Object.assign(e,{action,duration,actionTime:0});
      if(i===30)change('windup',stats.wind);
      if(i===57)change('attack',stats.duration);
      if(i===66){
        change('stunned',1.14);
        Object.assign(e,{sealAt:kind==='collector'?t:undefined,hitAt:t,hitDir:-1,
          hitSource:kind==='collector'?'parry':'cargo',echo:null});
      }
      if(i===111){
        change('run',.66);
        if(e.boss)e.shiftTo=750;
      }
      if(i>=111&&i<151){
        e.vx=e.boss?500:stats.speed;
        e.x+=e.vx/60;e.stridePx+=e.vx/60;
      }
      if(i===151){change('idle',1);e.shiftTo=null;e.vx=0}
      e.progress=Math.min(1,e.actionTime/e.duration);
      const a=sample(step(e,t)),b=sample(step(e,t));
      if(a)assert.ok(a.every((v,j)=>Math.abs(v-b[j])<1e-6),kind+' advanced while paused at '+i);
      e.actionTime+=1/60;
    }
  }
}
// Distinct silhouettes remain readable through a run and return to the
// same world-space markers on release (checked separately in contact).
function uniforms(){
  const read=(kind,face,moving)=>{
    const stats=actors[kind],speed=moving?stats.speed:0;
    const e={kind,stats,face,hp:4,x:0,y:320,seed:1.13,phase:1,move:'',action:moving?'run':'idle',
      duration:2,progress:0,attackNumber:1,vx:face*speed,stridePx:0};
    let crown=0,sight=0;
    for(let i=0;i<120;i++){
      e.actionTime=i/120;e.x+=e.vx/120;e.stridePx+=speed/120;
      const q=step(e,e.actionTime);
      crown-=q.hip.y-72*Math.cos(q.lean);
      const a=q.lean+q.barrel;
      sight+=q.hip.y+q.hand.x*Math.sin(q.lean)+q.hand.y*Math.cos(q.lean)+36*Math.sin(a)-2*Math.cos(a);
      if(kind==='shade')assert.ok(q.veil>=0&&q.veil<=.34);
    }
    if(kind==='shade'&&moving){
      let last=.33;
      e.action='windup';e.move='lunge';e.duration=stats.wind;e.vx=0;
      for(let i=0;i<=30;i++){
        e.progress=i/30;e.actionTime=e.progress*e.duration;
        const q=step(e,1+e.actionTime);
        assert.ok(q.veil<=last+1e-8,'veil obscured the tell');
        last=q.veil;
      }
      assert.ok(last<.01);
    }
    return {crown:crown/120,sight:sight/120};
  };
  for(const face of [-1,1])for(const moving of [false,true]){
    const height=read('viper',face,moving).crown-read('shade',face,moving).crown;
    const elevation=read('engineer',face,moving).sight-read('hunter',face,moving).sight;
    assert.ok(height>8,'scouts share a posture');
    assert.ok(elevation>30,'rail pair share a sightline');
    if(process.env.FOE_STYLE)console.log({face,moving,height,elevation});
  }
}
// Track a target above and below the patrol, then pass through the line
// of sight in a single tick. The simulation freezes tracking at .63.
function elevations(){
  const m={measurements:0,socket:0,wrist:0,muzzle:0,release:0};
  const {sin,cos,atan2,hypot,max}=Math;
  for(const kind of ['hunter','engineer'])for(const face of [1,-1]){
    const stats=actors[kind],scale=stats.height/150;
    for(const [x,y,vx,vy] of [[0,-45,0,1200],[0,-15,0,500],[0,-230,-800,500],[15,-230,-800,-1200],
       [15,170,-800,1200],[15,45,-800,-1200],[0,10,0,0],[66,37,0,0],[79,112,0,0],[18,-160,0,0]]){
      const e={kind,face,stats,hp:stats.hp,maxHp:stats.hp,x:0,y:300,action:'windup',
        move:'shot',attackNumber:1,duration:stats.wind,phase:1};
      const dt=e.duration/120;
      let last=null;
      for(let i=0;i<=121;i++){
        if(i===121){e.action='attack';e.duration=stats.duration}
        e.progress=i<=120?i/120:.18;
        e.actionTime=e.progress*e.duration;
        if(i<76){
          const t=(e.progress-.58)*stats.wind;
          const dx=(x+vx*t)*face,dy=y+vy*t;
          e.face=dx===0?face:dx<0?-1:1;
          e.aim=atan2(dy,dx);
        }
        const q=step(e,i<=120?i*dt:stats.wind+e.actionTime);
        const a=q.lean+q.barrel,c=cos(q.lean),s=sin(q.lean);
        const xx=q.hip.x+q.hand.x*c-q.hand.y*s,yy=q.hip.y+q.hand.y*c+q.hand.x*s;
        const grip={x:xx*q.viewFace,y:yy};
        const light={x:(xx+36*cos(a)+2*sin(a))*q.viewFace,y:yy+36*sin(a)-2*cos(a)};
        m.socket=max(m.socket,hypot(q.near.x-q.hand.x,q.near.y-q.hand.y));
        if(last&&i<=120){
          m.wrist=max(m.wrist,hypot(grip.x-last.grip.x,grip.y-last.grip.y)/(dt*120));
          m.muzzle=max(m.muzzle,hypot(light.x-last.light.x,light.y-last.light.y)/(dt*120));
        }
        if(i>=101){
          m.release=max(m.release,hypot(light.x*scale-e.face*29,light.y+87));
          assert.ok(Math.abs(a-atan2(sin(e.aim),cos(e.aim)*e.face))<.001);
        }
        last={grip,light};m.measurements++;
      }
    }
  }
  if(process.env.FOE_STYLE)console.log({elevations:m});
  assert.ok(m.release<.2&&m.socket<62,'rail tracking missed at steep pitch');
  assert.ok(m.wrist<12&&m.muzzle<22,'rail tool snapped on crossover');
}
function jitter(){
  const stats={roles:0,flips:0,worstResponse:0,commits:0,maxShake:0};
  for(const [kind,moves] of Object.entries(options)){
    const e={kind,stats:actors[kind],face:1,hp:9,phase:1,x:0,y:0,action:'idle',move:moves[0],stridePx:0,vx:0,
      boss:kind==='collector'||kind==='ferryman',attackNumber:1,progress:0,range:150};
    const dt=1/120;
    let last=1,lastDepth;
    for(let i=0;i<156;i++){
      e.actionTime=i*dt;
      e.face=i<72?(i%8)<4?1:-1:(i%24)<12?1:-1;
      const q=step(e,1+i*dt)||RainFoes.poses.get(e);
      if(lastDepth!=null)stats.maxShake=Math.max(stats.maxShake,Math.abs(q.lead.x-lastDepth));
      lastDepth=q.lead?.x;
      if(q.viewFace!==last)stats.flips++;
      last=q.viewFace;
    }
    let response=-1;
    e.face=-1;
    for(let i=0;i<48;i++){
      e.actionTime=(156+i)*dt;
      const q=step(e,1+e.actionTime)||RainFoes.poses.get(e);
      if(response<0&&q.viewFace===-1)response=i*dt;
    }
    stats.worstResponse=Math.max(stats.worstResponse,response);
    assert.ok(response>=0&&response<.22,kind+' missed a sustained turn');
    Object.assign(e,{action:'windup',duration:kind==='ronin'?.32:e.stats.wind});
    for(let i=0;i<Math.ceil(120*e.duration);i++){
      e.actionTime=i*dt;e.progress=e.actionTime/e.duration;
      if(e.progress>=.59)e.face=1;
      const q=step(e,2.7+e.actionTime)||RainFoes.poses.get(e);
      if(e.progress>=.85){
        assert.equal(q.viewFace,1,kind+' faced away during a tell');
        stats.commits++;
      }
    }
    stats.roles++;
  }
  console.log({jitter:stats});
  assert.equal(stats.flips,0);
  assert.equal(stats.maxShake,0);
}
function landing(){
  const stats={peaks:{},depth:0,maxAnkle:0,peakY:0};
  for(const [kind,moves] of Object.entries(options)){
    if(kind==='drone')continue;
    for(const face of [-1,1])for(const hitCombo of [1,3])for(const action of ['hurt','dead']){
      const a=actors[kind];
      const e={kind,stats:a,face,hp:action==='dead'?0:3,phase:1,x:0,y:0,action,move:moves[0],stridePx:0,vx:0,
        boss:kind==='collector'||kind==='ferryman',attackNumber:1,progress:0,range:150,
        hitAt:1,hitDir:1,hitPower:180,hitCombo,hitSource:'blade',duration:action==='dead'?.79:hitCombo===1?.165:.27};
      const m=stats.peaks[kind]??={hurt:0,dead:0};
      let oldY=0;
      for(let i=0;i<=120;i++){
        e.progress=i/120;e.actionTime=e.progress*e.duration;
        const t=1+e.actionTime,q=step(e,t),lift=RainFoes.lift(e,t);
        m[action]=Math.max(m[action],Math.round(lift));
        const boot=world.boots.map(f=>contactOf(f,kind==='heavy'||kind==='ferryman').y-lift);
        const foot=Math.max(...boot);
        stats.depth=Math.max(stats.depth,foot);
        if(i===120)stats.maxAnkle=Math.max(stats.maxAnkle,-foot);
        const y=q.hip.y-lift;
        if(action==='dead'&&(kind==='shade'||kind==='viper')){
          const a=q.lean+q.second;
          const edge=q.hip.y+q.front.x*Math.sin(q.lean)+q.front.y*Math.cos(q.lean)+
            12.22*Math.sin(a)-44.89*Math.cos(a);
          assert.ok(edge<0,kind+' second hand clipped below deck');
          if(i>=93)assert.ok(edge>-13,kind+' second hand left raised');
        }
        if(i>0&&Math.abs(y-oldY)/e.duration*2>stats.peakY){
          stats.peakY=Math.abs(y-oldY)/e.duration*2;
          stats.frame=[kind,action,i,hitCombo,face];
        }
        oldY=y;
        if(process.env.FOE_DROP===kind&&action==='dead'&&i%10===0&&face===-1)
          console.log(kind,hitCombo,i,...[y,q.lean,...boot,...world.knees.map(k=>k.y-lift)].map(n=>n.toFixed(2)));
      }
    }
  }
  if(process.env.FOE_DROP)console.log(stats);
  assert.ok(stats.depth<1&&stats.maxAnkle<1,'fall disconnected from deck');
  assert.ok(stats.peaks.heavy.hurt<stats.peaks.warden.hurt&&stats.peaks.warden.hurt<stats.peaks.shade.hurt);
  assert.equal(stats.peaks.collector.dead+stats.peaks.ferryman.dead,0);
}
function ledges(){
  const m={tested:0,tilts:0,worstSupport:0};
  for(const [kind,moves] of Object.entries(options)){
    if(kind==='drone')continue;
    const a=actors[kind],scale=a.height/150;
    const boss=kind==='collector'||kind==='ferryman';
    for(const face of [-1,1])for(const hitDir of [-1,1]){
      const sample=(gap,ride=false)=>{
        const surface={x:70,w:680,y:480,ride};
        const x=surface.x+(hitDir>0?surface.w-gap:gap);
        const e={kind,stats:a,face,x,y:480,boss,hp:0,vx:0,stridePx:0,phase:1,
          move:moves[0],range:a.reach,attackNumber:1,action:'dead',duration:.79,
          hitAt:1,hitDir,hitCombo:3,hitSource:'blade',hitPower:224,surface};
        let old=0,q;
        for(let f=0;f<=40;f++){
          e.progress=f/50;e.actionTime=e.duration*e.progress;
          q=step(e,1+e.actionTime);
          assert.ok(!f||Math.abs(q.lean-old)<.215,kind+' edge rotation jump');
          assert.equal(e.x,x);assert.equal(e.y,480);
          old=q.lean;
        }
        const heel=Math.max(...world.boots.map(f=>contactOf(f,kind==='heavy'||kind==='ferryman').y));
        m.worstSupport=Math.max(m.worstSupport,Math.abs(heel));
        ++m.tested;
        return [q.hip.x,q.hip.y,q.lean];
      };
      const flat=sample(340);
      assert.deepEqual(sample(84*scale),flat);
      assert.deepEqual(sample(a.r,true),flat);
      const rim=sample(a.r);
      if(boss)assert.deepEqual(rim,flat);
      else{
        const dir=face*hitDir;
        assert.ok(dir*(rim[2]-flat[2])>.5,kind+' missing roll over pier');
        assert.ok(dir*rim[0]+15<=a.r/scale,kind+' belt past the edge');
        ++m.tilts;
      }
    }
  }
  assert.ok(m.worstSupport<1);
  if(process.env.FOE_DROP)console.log({ledges:m});
}
// Read the drone's local origin before its first bank. Above a real
// drop, it must pass the deck height instead of bouncing off open air.
function lanternFalls(){
  const saved=ctx.translate,rotate=ctx.rotate;
  let y,body;
  try{
    ctx.translate=(x,dy)=>{saved(x,dy);y+=dy};
    ctx.rotate=a=>{rotate(a);body??=y};
    for(const hitDir of [1,-1])for(const clear of [false,true]){
      const e={kind:'drone',stats:actors.drone,face:1,x:clear?325+hitDir*290:325,y:300,
        action:'dead',duration:.79,hitAt:1,hitDir,hitCombo:3,hitPower:224,hitSource:'blade',
        surface:{x:75,y:450,w:500,h:390,kind:'steel'}};
      for(let i=0;i<=86;i++){
        y=0;body=null;
        e.progress=i/100;e.actionTime=e.duration*e.progress;
        step(e,1+e.actionTime);
        assert.ok(Number.isFinite(body));
      }
      if(clear)assert.ok(body>190,'lantern bounced over open water');
      else assert.ok(body>110&&body<150,'lantern missed the deck');
    }
  }finally{ctx.translate=saved;ctx.rotate=rotate}
}
function retreat(){
  const metrics=[0,1].map(()=>({planted:0,air:0,peakSlide:0,maxStep:0}));
  for(const kind of ['viper','shade','ronin'])
  for(const face of [-1,1])for(const reversing of [false,true]){
    const m=metrics[+reversing],stats=actors[kind];
    const e={kind,stats,face,hp:8,x:0,y:200,phase:1,move:'lunge',action:'attack',
      duration:stats.duration,actionTime:.99*stats.duration,progress:.99,attackNumber:1};
    step(e,1);
    if(reversing)e.face*=-1;
    e.action='recover';e.duration=stats.wait;e.backstepPx=60;
    let old;
    for(let i=0;i<=45;++i){
      e.actionTime=i/120;
      const u=Math.min(1,e.actionTime/.31);
      e.progress=e.actionTime/e.duration;
      e.backstep=u*u*(3-2*u);e.x=-e.face*60*e.backstep;
      const q=step(e,1+1/120+e.actionTime);
      const points=world.boots.map(foot=>{
        const a=contactOf(foot,false);
        return {x:e.x+q.viewFace*a.x*stats.height/150,y:a.y};
      }).sort((a,b)=>a.x-b.x);
      if(old){
        let nearest=Infinity;
        for(let k=0;k<2;k++){
          const point=points[k],from=old[k];
          const drift=Math.abs(from.x-point.x);
          m.maxStep=Math.max(m.maxStep,drift);
          if(point.y<-.9||from.y<-.9)continue;
          nearest=Math.min(nearest,drift);
        }
        if(nearest<Infinity){m.planted++;m.peakSlide=Math.max(m.peakSlide,nearest)}
        else m.air++;
      }
      if(process.env.FOE_BACK===kind&&face===1)
        console.log(kind,reversing,i,...points.flatMap(a=>[a.x.toFixed(2),a.y.toFixed(2)]));
      old=points;
    }
  }
  if(process.env.FOE_BACK)console.log({retreat:metrics});
  for(const m of metrics){
    assert.ok(m.planted>=225&&m.peakSlide<.25,'backstep skating');
  }
}
// Same run, pause, reverse sequence as the actor reel. Exercise a hard
// velocity clamp with no state change as well as a genuine stop to idle.
function kneeBrake(){
  // Either foot may be in front when the patrol plants for a windup.
  for(const [kind,[move]] of Object.entries(options)){
    if(kind==='drone')continue;
    const stats=actors[kind];
    for(let stridePx=0;stridePx<176;stridePx+=7){
      const e={kind,stats,face:1,x:30,y:0,stridePx,vx:stats.speed,boss:kind==='collector'||kind==='ferryman',
        action:'run',actionTime:.4,progress:0,attackNumber:1};
      step(e,1);
      const knees=world.knees.slice();
      Object.assign(e,{action:'windup',actionTime:0,move,duration:stats.wind,vx:0});
      step(e,1+1/120);
      const match=i=>world.knees.every(({x,y},j)=>Math.hypot(x-knees[j^i].x,y-knees[j^i].y)<.1);
      assert.ok(match(0)||match(1),kind+' knee disconnected on stop');
    }
  }
}
function stopAndTurn(){
  for(const hz of [30,60,120,240]){
    let foot=0,grip=0;
    for(const kind of Object.keys(options)){
      if(kind==='drone')continue;
      const a=actors[kind],speed=Math.min(a.speed,145);
      const e={kind,stats:a,face:1,x:0,y:0,action:'run',progress:0,move:'',seed:1.25,
        stridePx:0,boss:kind==='collector'||kind==='ferryman'};
      let prev;
      for(let i=0;i<1.95*hz;i++){
        const t=i/hz;
        e.face=t>=.78?-1:1;
        e.action=t<1.77?'run':'idle';
        e.actionTime=t<1.77?t:t-1.77;
        e.vx=(t<.69||t>=1.01&&t<1.77)?e.face*speed:0;
        const forward=Math.min(.69,t),back=Math.max(0,Math.min(t,1.77)-1.01);
        e.stridePx=speed*(forward+back);e.x=speed*(forward-back);
        const q=step(e,t);
        if(prev&&(t>=.69&&t<.78||t>=1.01&&t<1.15)){
          const delta=b=>Math.hypot(q[b].x-prev[b].x,q[b].y-prev[b].y)*a.height/150;
          foot=Math.max(foot,delta('lead'),delta('rear'));grip=Math.max(grip,delta('hand'));
        }
        if(t>1.79&&q.lead.y>-13&&q.rear.y>-13)
          assert.ok(q.lead.x-q.rear.x>9,'crossed planted boots '+kind);
        prev={lead:q.lead,rear:q.rear,hand:q.hand};
      }
    }
    if(process.env.FOE_BRAKE)console.log({hz,foot,grip});
    assert.ok(foot*hz<880&&grip*hz<550,'snapped on stop or resume');
  }
}
function pivot(){
  for(const moving of [false,true]){
    const worst={planted:0,skid:0,both:0,who:'',step:0};
    for(const [kind,moves] of Object.entries(options)){
      if(kind==='drone')continue;
      const a=actors[kind];
      for(const initial of [0,20,65,101]){
        const e={kind,stats:a,face:1,x:0,y:0,action:moving?'run':'idle',actionTime:.32,progress:0,move:moves[0],
          stridePx:initial,boss:kind==='collector'||kind==='ferryman'};
        let prev;
        for(let i=0;i<=36;i++){
          if(i===1)e.face=-1;
          e.vx=moving?e.face*a.speed:0;e.actionTime+=1/120;
          e.stridePx+=Math.abs(e.vx/120);e.x+=e.vx/120;
          const q=step(e,i/120);
          const pairs=world.boots.map(f=>{
            const p=contactOf(f,kind==='heavy'||kind==='ferryman');
            return {x:e.x+q.viewFace*p.x*a.height/150,y:p.y};
          }).sort((a,b)=>a.x-b.x);
          if(prev){
            let slip=Infinity;
            for(let j=0;j<2;j++){
              const dx=Math.abs(pairs[j].x-prev[j].x);
              if(dx>worst.step){worst.step=dx;worst.stepWho=[kind,initial,i].join('/')}
              if(pairs[j].y>-.9&&prev[j].y>-.9)slip=Math.min(slip,dx);
            }
            if(Number.isFinite(slip)){
              worst.planted++;
              if(slip>worst.skid){
                worst.skid=slip;worst.who=[kind,initial,i].join('/');
              }
            }else worst.both++;
          }
          if(process.env.FOE_PIVOT===kind&&moving)
            console.log(initial,i,...pairs.flatMap(p=>[p.x.toFixed(1),p.y.toFixed(1)]));
          prev=pairs;
        }
      }
    }
    if(process.env.FOE_PIVOT)console.log({moving,worst});
    assert.ok(worst.skid<(moving?.7:.1)&&worst.both<(moving?100:1),'pivot skating');
  }
}
function replay(style='normal'){
  // Replay the route solver in an isolated module; sample every other
  // simulation tick. This catches rapid transitions and interrupted tells.
  const tags=new Set(),summaries=[],maxima={},prev=new WeakMap();
  const crowded={checks:0,overlaps:0,telling:0,peak:0,record:''};
  const obscured=new Map();
  const start=frames;
  const play=fs.readFileSync(path.join(__dirname,'play.cjs'),'utf8');
  const module={};
  let tick=0;
  const scope={module,require:k=>k==='assert/strict'?assert:undefined,console,RainSim:{...RainSim,
    update(s,i,dt){
      RainSim.update(s,i,dt);
      if(++tick%2)return;
      const group=[];
      for(const e of s.enemies){
        if(Math.abs(e.x-s.p.x)>690)continue;
        if(e.hp>0&&(!e.boss||e.awake))group.push(e);
        tags.add(e.kind);
        const q=step(e,s.time)||RainFoes.poses.get(e);
        if(e.action==='attack'||e.action==='windup'&&e.progress>=.85)
          assert.equal(q.viewFace,e.face,'locked aim mismatch '+e.kind);
        if(e.kind==='drone')continue;
        const old=prev.get(e);
        const hand={x:q.viewFace*(q.hip.x+q.hand.x*Math.cos(q.lean)-q.hand.y*Math.sin(q.lean)),
          y:q.hip.y+q.hand.x*Math.sin(q.lean)+q.hand.y*Math.cos(q.lean)};
        if(process.env.FOE_SPOT){
          const [index,kind,t]=process.env.FOE_SPOT.split('/');
          if(s.index===+index&&kind===e.kind&&Math.abs(s.time-t)<.092)
            console.log(kind,...[s.time,e.action,e.progress,e.hitAt,e.face,q.viewFace,q.lean,q.hip.x,q.hip.y,hand.x,hand.y].map(v=>typeof v==='number'?v.toFixed(3):v));
        }
        if(old&&tick-old.tick===2){
          const gap=Math.hypot(hand.x-old.x,hand.y-old.y);
          const name=old.a+'→'+e.action;
          if(gap>(maxima[name]?.gap||0))maxima[name]={gap,kind:e.kind,stage:s.index,t:s.time};
        }
        prev.set(e,{...hand,a:e.action,tick});
      }
      for(let j=0;j<group.length;j++)for(let k=j+1;k<group.length;k++){
        const a=group[j],b=group[k];
        const x=Math.abs(a.x-b.x),h=Math.min(a.stats.height,b.stats.height);
        const y=Math.abs(a.y-a.stats.height*.52-b.y+b.stats.height*.52);
        if(x>240||y>h*.75)continue;
        crowded.checks++;
        if(x>(a.stats.r+b.stats.r)*.68||y>h*.55)continue;
        crowded.overlaps++;
        if([a,b].some(e=>e.action==='windup'||e.action==='attack'))crowded.telling++;
        const id=[s.index,a.id,b.id].join('-');
        const last=obscured.get(id), span=last?.tick===tick-2?last.span+dt*2:dt*2;
        if(span>crowded.peak){
          crowded.record=[s.index,a.kind,b.kind,s.time.toFixed(2)].join('/');
          crowded.peak=span;
        }
        obscured.set(id,{tick,span});
      }
    }
  }};
  scope.window=scope.global=scope;
  vm.runInNewContext(play,scope);
  for(let j=0;j<RainSim.levels.length;j++)summaries.push(module.exports(j,120,style).outcome.result);
  console.log({style,rendered:frames-start,roles:tags.size,outcomes:summaries,crowded});
  for(const [key,v] of Object.entries(maxima).sort((a,b)=>b[1].gap-a[1].gap).slice(0,10))
    console.log(key,v.kind,v.gap.toFixed(2),v.stage,v.t.toFixed(3));
}
RainFoes.ready.then(()=>{
  contact();
  slashes();
  lateHit();
  followUp();
  repeat();
  uniforms();
  elevations();
  jitter();
  landing();
  ledges();
  lanternFalls();
  retreat();
  pivot();
  kneeBrake();
  stopAndTurn();
  for(const [kind,moves] of Object.entries(options))
    for(const move of moves)for(const face of [-1,1])for(const rate of (process.env.FOE_RATE||'60,120').split(',').map(Number))
      trial(kind,face,rate,move,rate===60?1:2);
  for(const [key,s] of Object.entries(kneeStats)){
    if(process.env.FOE_KNEE)console.log(key,s.v.toFixed(2),s.a.toFixed(2));
    const hz=+key.split('-')[1];
    assert.ok(s.a<7*(60/hz)**1.77,key+' knee snapped');
  }
  console.log({kinds:Object.keys(options).length,frames,held,skids,maxSlip,maxWrist,soles});
  assert.ok(soles.maxGap<.65&&soles.maxDepth<.3&&soles.maxDrift<.01);
  assert.ok(held>1500);
  if(process.env.FOE_REPLAY)
    for(const style of process.env.FOE_REPLAY.split(','))replay(style==='1'?'normal':style);
  assert.equal(skids,0,'planted foot jumped on a straight run');
  assert.ok(maxWrist<15,'discontinuity across attack states');
});
