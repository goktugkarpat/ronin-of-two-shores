'use strict';
// Real input bindings, real approach detection, HUD rendered into a text
// recorder. No display, storage, network, or audio device required.
const assert=require('node:assert/strict');
global.window=global;
require('../rain/levels');
require('../rain/sim');
require('../rain/controls');
global.Path2D=class{};
global.matchMedia=()=>({matches:false});
const nop=()=>{},gradient=()=>({addColorStop:nop});
const drawn=[],stack=[];
const c=new Proxy({
  globalAlpha:1,save(){stack.push(this.globalAlpha)},restore(){assert(stack.length);this.globalAlpha=stack.pop()},
  measureText(s){return {width:String(s).length*9}},
  createLinearGradient:gradient,createRadialGradient:gradient,
  fillText(label,x,y){
    assert(Number.isFinite(x+y));
    if(this.globalAlpha>.08)drawn.push({label,x,y});
  }
},{get:(o,k)=>o[k]??nop});
global.document={createElement:()=>({getContext:()=>c})};
require('../rain/hud');
const H=RainHud,profile={cash:9,textSize:1.3,hints:''};
H.bind(profile,nop);
RainInput.configure({grapple:'KeyZ',bow:'KeyL',dash:'KeyF'});
function paint(s){
  drawn.length=0;
  H.draw(c,s,Math.max(0,s.p.x-411),profile);
  assert.equal(stack.length,0);
  return drawn.map(o=>o.label);
}
function show(s,q,yes=true){
  paint(s);H.advance(.35);
  const labels=paint(s);
  assert.equal(labels.includes(q.text),yes,s.index+' '+q.text+' '+JSON.stringify(labels));
  if(!yes)return;
  assert(labels.includes(RainInput.label(q.action)),q.action+' should use the remapped key');
  const hint=drawn.find(o=>o.label===q.text);
  assert(hint.y>668&&hint.y<712,'instruction outside the lower strip');
  assert.equal(labels.filter(x=>x===q.text).length,1);
}
const action={jump:'jump',dash:'dash',attack:'swing',grapple:'hook',bow:'bow',knot:'bow',parry:'parry'};
let checks=0;
for(let i=14;i<=20;i++){
  assert(RainSim.levels[i].approaches.length,'missing the opening lesson '+i);
  for(let n=0;n<RainSim.levels[i].approaches.length;n++){
    H.clear();profile.hints='';
    const s=RainSim.create(i,{},nop),p=s.p,q=s.level.approaches[n];
    const x=(q.x+q.until)/2,y=q.y;
    const b=s.surfaces.find(o=>o.x<=x&&x<=o.x+o.w&&o.y===y);
    assert(b,'approach outside its own deck '+q.text);
    Object.assign(p,{x,y,surface:b,ground:true,face:1,safe:{x,y,surface:b}});
    RainSim.update(s,{},1/120);
    assert.equal(s.trick,q,'approach not selected '+q.text);
    H.place('III',s.level.name,'');
    profile.learned[q.action]=4;
    delete profile.learned[q.action+'|'+q.text];
    show(s,q);
    assert.equal(H.card.kind,'street');
    H.event(action[q.action]);show(s,q,false);
    assert.equal(profile.learned[q.action+'|'+q.text],1);
    profile.hints='always';s.nearHook={x:x+57,y:y-215};show(s,q);
    profile.hints='off';show(s,q,false);
    profile.hints='always';H.place('','Rival','','boss');show(s,q,false);
    H.clear();p.hook={x,y};show(s,q,false);
    p.hook=null;s.nearHook=null;p.face=-1;
    RainSim.update(s,{},1/120);
    assert.notEqual(s.trick,q,'turning back left a stale hint');
    show(s,q,false);
    checks++;
  }
}
assert(checks>=7);
console.log(checks+' approach cues checked against real controls, Quiet, Full, Never, street and boss titles');
