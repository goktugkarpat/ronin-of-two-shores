'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
// Place in tests/ next to rota.cjs, then run node tests/street-motion.cjs --live.
// An optional JS path substitutes only the renderer. --baseline reports pre-fix metrics.
const base='..';
const {play}=require(path.resolve(__dirname,base,'tests/rota.cjs'));
const root=path.resolve(__dirname,base,'rain');
const enforce=!process.argv.includes('--baseline');
const source=fs.readFileSync(path.resolve(process.argv.slice(2).find(v=>!v.startsWith('--'))||root+'/newfoes.js'),'utf8');
const read=f=>fs.readFileSync(root+'/'+f+'.js','utf8');
const pass=()=>{},gradient={addColorStop:pass};let stack=0,count=0;
function finite(...args){for(const v of args)if(typeof v==='number'&&!Number.isFinite(v))throw Error('Nonfinite transform')}
let padMax=-Infinity,padMin=Infinity,pads=0;
const ctx=new Proxy({globalAlpha:1,save(){stack++},restore(){stack--},scale:finite,translate:finite,rotate:finite,transform:finite,drawImage(im,...args){
 finite(...args);
 if(world.pad&&world.pad.image===im){
  const {fy,ay,curl}=world.pad;
  const [x,y,w,h]=args,angle=-.26*curl;
  const maxY=ay+Math.max(x*Math.sin(angle),(x+w)*Math.sin(angle))+(y+h)*Math.cos(angle);
  padMax=Math.max(padMax,maxY);if(fy===0)padMin=Math.min(padMin,maxY);pads++;world.pad=null;
 }
},moveTo:finite,lineTo:finite,arc:finite,bezierCurveTo:finite,quadraticCurveTo:finite,createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(a,k)=>a[k]??pass});
let world={console,URL,RainSim,RainNewFoes:{...RainNewFoes},Path2D:class{},Image:class{width=1024;height=1024;naturalWidth=1024;naturalHeight=1024;set src(url){this.onload()}},document:{currentScript:{src:'https://local.invalid/rain/foes.js'},createElement:()=>({getContext:()=>ctx})}};
world.window=world;
vm.runInNewContext(read('foes').replace('window.RainFoes={','window.RainFoes={poses,'),world);
const drawing=source.slice(source.indexOf('/* Drawing.'));
vm.runInNewContext(drawing.replace('c.drawImage(far?q.padFar:q.pad,','window.pad={image:far?q.padFar:q.pad,fy,ay,curl};c.drawImage(far?q.padFar:q.pad,')
 .replace('window.RainNewFoes.join=F=>{','window.minds=minds;window.springs=springs;window.RainNewFoes.join=F=>{').replace('function biped(c,o){','function biped(c,o){window.hands=o.hands;window.feet=o.feet;').replace('for(const i of [2,0])dogLeg','window.feet=legs.map(q=>q.slice(2,4));for(const i of [2,0])dogLeg').replace('c.scale(e.face<0?-1:1,1);','c.scale(window.turnX=(e.face<0?-1:1),1);').replace('c.scale(facing,1);','c.scale(window.turnX=facing,1);'),world);
world.RainNewFoes.join(world.RainFoes);
const actors={};
for(let i=0;i<14;i++)for(let e of RainSim.create(i).enemies)if(!e.boss)actors[e.kind]=e;
function render(e,t){const before=stack;world.feet=world.hands=undefined;world.RainFoes.draw(ctx,e,t,t);assert.equal(stack,before,e.kind);count++;return world.feet}
function probe(){
 const results={};let highest=0;
 for(let kind of ['hamal','angler','cirak','hezarfen','kangal'])for(const hz of [60,120,240])for(const face of [1,-1])for(const dir of [1,-1]){
  const v={hamal:92,angler:112,cirak:268,hezarfen:119,kangal:120}[kind];
  const e={...actors[kind],kind,action:'run',move:'',hp:10,progress:0,stridePx:0,x:0,y:0,vx:v*face*dir,face,mode:'ground',stats:{height:138},seed:1};
  let prev,sum=0,steps=0,worst=0;
  for(let n=0;n<2*hz;n++){
    let dx=e.vx/hz;e.x+=dx;e.stridePx+=Math.abs(dx);
    const feet=render(e,n/hz);if(!feet)continue;
    if(prev)for(let i=0;i<feet.length;i++){
      let [x,y]=feet[i],[px,py]=prev[i];if(y!==0||py!==0)continue;
      const slip=Math.abs(dx+face*(x-px));sum+=slip;steps++;worst=Math.max(worst,slip);
    }
    prev=feet;
  }
  if(!steps)continue;
  const ratio=sum*hz/(v*steps);highest=Math.max(highest,ratio);
  let row=results[kind]??={steps:0,maxRatio:0,maxSlip:0};row.steps+=steps;row.maxRatio=Math.max(row.maxRatio,ratio);row.maxSlip=Math.max(row.maxSlip,worst)
 }
 console.table(results);
 const test={kind:'angler',action:'idle'};world.springs(test,0).to('dip',0,12);const eased=world.springs(test,1/60).to('dip',20,12);console.log('spring: 0 -> 20 in one frame at 60Hz',eased);
 console.log('Kangal contact, toe sprite rectangles in local deck space',pads,padMin,padMax);
 let speedPeak=0;
 for(let offset of [0,550,1500,5000]){
  let e={...actors.kangal,kind:'kangal',action:'run',progress:0,face:1,stridePx:offset,x:0,y:0};let prev,peak=0;
  for(let i=0;i<65;i++){e.vx=125+i*4;e.stridePx+=e.vx/120;const feet=render(e,i/120);
   if(prev)for(let j=0;j<feet.length;j++)peak=Math.max(peak,Math.hypot(feet[j][0]-prev[j][0],feet[j][1]-prev[j][1]));prev=feet}
  speedPeak=Math.max(peak,speedPeak);console.log('kangal peak paw movement at 120 Hz',offset,peak.toFixed(2));
 }
 let peak=0;
 for(let kind of ['angler','hamal','kangal']){
   const e={...actors[kind],action:'idle',progress:0,x:0,y:0,vx:0,face:1,stridePx:0};
   let prev,maxGap=0,minScale=1;
   for(let i=0;i<45;i++){
    e.face=i<5?1:-1;render(e,i/120);
    const m=world.minds.get(e),p=kind==='angler'?m.tip:kind==='hamal'?world.hands[1]:null;
    minScale=Math.min(minScale,Math.abs(world.turnX));
    if(p){
     const current=[world.turnX*p[0],p[1]];
     if(prev)maxGap=Math.max(maxGap,Math.hypot(current[0]-prev[0],current[1]-prev[1]));
     prev=current;
    }
   }
   console.log('turn @120Hz',kind,'min global scale',minScale,'peak tip/hand delta',prev?maxGap:'n/a');
   peak=Math.max(peak,maxGap);if(enforce){assert.ok(minScale>=.76);assert.equal(world.turnX,-1)}
 }
 for(let hz of [60,120,240]){
  const e={...actors.angler,action:'windup',move:'slash',face:1,progress:0,x:0,y:0,vx:0,stridePx:0};let elapsed=0,prev,maxTip=0;
  for(let [action,duration] of [['windup',.42],['attack',.32],['recover',.8]]){
   for(let i=0;i<=Math.ceil(hz*duration);i++){e.action=action;e.progress=Math.min(1,i/(duration*hz));render(e,elapsed+=1/hz);
    const tip=world.minds.get(e).tip;
    if(action==='attack'&&i===Math.floor(.2*hz*duration)+1){
      console.log('slash contact @',hz,tip.map(x=>x.toFixed(1)));
      if(enforce)assert.ok(Math.hypot(tip[0]-146.2,tip[1]+108.6)<1);
    }
    if(prev)maxTip=Math.max(maxTip,Math.hypot(tip[0]-prev[0],tip[1]-prev[1]));prev=tip
   }
  }console.log('max rod tip displacement @',hz,maxTip.toFixed(1))
 }
 for(let hz of [60,120,240]){
   const e={...actors.chainmaw,kind:'chainmaw',action:'attack',move:'lunge',face:1,pool:null,out:1,stridePx:0,progress:(Math.floor(.2*hz*.44)+1)/(hz*.44)};
   render(e,0);
   const hx=world.minds.get(e).v.hx;
   console.log('Chainmaw first active frame, skull origin X @',hz,hx.toFixed(1));if(enforce)assert.ok(hx>122)
 }
 if(enforce){
  assert.equal(Object.keys(results).length,5);assert.ok(highest<.035);assert.ok(speedPeak<10);assert.ok(peak<23);
  assert.ok(eased>0&&eased<10);assert.ok(pads>0&&padMin>-.6&&padMax<.5)
 }
}
world.RainFoes.ready.then(()=>{
 probe();
 if(process.argv.includes('--live')){
 const kinds=new Set(),screens=[];
 for(let i=0;i<14;i++){
  const seen=new Set;let n=0;
  let {outcome}=play(i,120,'any',{wrap(s,input,dt){
   RainSim.update(s,input,dt);if(n++%2)return;
   for(let e of s.enemies)if(!e.boss&&!e.hidden&&!e.removed&&Math.abs(e.x-s.p.x)<840){seen.add(e.kind);kinds.add(e.kind);render(e,s.time)}
  }});
  screens.push([i+1,outcome.done,seen.size]);assert.ok(outcome.done)
 }
 console.log(JSON.stringify({screens,kinds:[...kinds].sort(),draws:count}))
 }
})
