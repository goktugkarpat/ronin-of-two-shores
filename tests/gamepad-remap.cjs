'use strict';
// Run with node tests/gamepad-remap.cjs. A virtual browser drives the exact
// controls shipped with the game. No physical input, storage or audio.
// Add --routes for a full 21-street input replay through the simulation.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../rain/controls.js'),'utf8');
function target(){
  const hooks=new Map();
  return {addEventListener(type,fn){if(!hooks.has(type))hooks.set(type,[]);hooks.get(type).push(fn)},
    send(type,e={}){for(const fn of hooks.get(type)||[])fn({preventDefault(){},...e})}};
}
const button=(value=0,pressed=value>.5)=>({value,pressed});
const xbox=(params={})=>({index:0,id:'Xbox Wireless Controller',connected:true,mapping:'standard',
  axes:[0,0,0,0],buttons:Array.from({length:17},()=>button()),...params});
function harness(playing=true,pad=xbox()){
  const window=target(),stage=target(),document=Object.assign(target(),{hidden:false,hasFocus:()=>true});
  let now=0;
  const commands=[],pads=[pad];
  const game={window,document,stage,pad,pads,commands,playing};
  const navigator={getGamepads:()=>pads};game.navigator=navigator;
  vm.runInNewContext(src,{window,document,navigator,performance:{now:()=>now}});
  const input=game.input=window.RainInput;
  input.init(stage,()=>game.playing,action=>{
    if(action!=='device')commands.push(action);
    game.onCommand?.(action);
  });
  game.tick=(ms=16)=>{now+=ms;input.poll()};
  game.read=()=>input.read({x:110,y:550},0);
  game.set=(i,n=1,b)=>{pad.buttons[i]=button(n,b)};
  game.press=(i,n=1,b)=>{game.set(i,n,b);game.tick()};
  game.release=i=>game.press(i,0);
  game.tap=i=>{game.press(i);game.release(i)};
  game.key=code=>{window.send('keydown',{code});window.send('keyup',{code})};
  game.tick();
  return game;
}
const labels=['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','↑','↓','←','→'];
const fresh={jump:0,dash:1,attack:2,atlas:3,parry:4,grapple:5,bow:7,controls:8,
  pause:9,mute:11,up:12,down:13,left:14,right:15,fps:null};
const plain=q=>JSON.parse(JSON.stringify(q));
{
  const {input:k}=harness();
  assert.equal(k.padConnected,true);assert.equal(k.padId,'Xbox Wireless Controller');
  assert.deepEqual(plain(k.padBindings()),fresh);
  assert.deepEqual(labels.map((v,i)=>k.padButtonName(i)),labels);
  const copy=k.padBindings();copy.attack=4;
  assert.equal(k.padName('attack'),'X');assert.equal(k.padName('fps'),'—');
  for(const bad of [undefined,null,'oops',true,{},[],{left:15},{pause:16},{jump:'0'},{attack:1.5},{bow:0}])
    assert.deepEqual(plain(k.configurePad(bad)),fresh,'reject a corrupted save');
  k.bind('jump','KeyJ');
  k.bindPad('attack',0);
  assert.equal(k.padName('attack'),'A');assert.equal(k.padName('jump'),'X');
  const saved=plain(k.bindPad('parry',6));
  assert.equal(saved.parry,6);assert.equal(k.padName('parry'),'LT');
  assert.deepEqual(plain(k.configurePad(saved)),saved);
  saved.attack=9;assert.equal(k.padName('attack'),'A');
  k.configurePad();assert.equal(k.keyName('jump'),'J');
  for(const [action,index] of [['unknown',0],['jump',null],['__proto__',2],['attack',-1],['jump',16],['jump',false],['mute','1']])
    assert.deepEqual(plain(k.bindPad(action,index)),fresh);
  const a=k.bindPad('fps',9);
  assert.equal(a.fps,9);assert.equal(a.pause,6);assert.equal(k.padName('pause'),'LT');
  k.bindPad('fps',null);assert.equal(k.padName('fps'),'—');
}
// All 15 actions, every supported Xbox button, every collision and swap.
// Feed each resulting action into the same input reader used in gameplay.
let cases=0;
for(const action of Object.keys(fresh))for(let index=0;index<16;index++){
  const {input:k,commands,press,read,tick,release}=harness();
  const m=k.bindPad(action,index);
  const inUse=Object.values(m).filter(Number.isInteger);
  assert.equal(new Set(inUse).size,inUse.length);
  assert(Number.isInteger(m.pause));assert.equal(m[action],index);
  const other=Object.keys(fresh).find(k=>fresh[k]===index);
  if(other&&action!=='fps')assert.equal(m[other],fresh[action]);
  const restored=plain(m);k.configurePad();k.configurePad(restored);
  press(index,.8,false);
  assert.equal(k.device,'pad');assert.equal(k.padName(action),labels[index]);
  const frame=read();tick();const held=read();
  if(['controls','atlas','pause','mute','fps'].includes(action))assert.deepEqual(commands,[action]);
  else if(action==='left'||action==='right')assert.equal(frame.move,action==='left'?-1:1);
  else {
    assert.equal(frame[action],true,action+' on '+index);
    if(['jump','dash','parry','grapple'].includes(action))assert.equal(held[action],false);
    else assert.equal(held[action],true);
    if(action==='jump')assert(held.jumpHeld);
  }
  release(index);
  const off=read();
  assert(!off.move&&!off.attack&&!off.jumpHeld&&!off.up&&!off.down&&!off.bow);
  cases++;
}
{
  const {input:k,read,pad,set,tick,press,release}=harness();
  k.bindPad('jump',3);k.bindPad('attack',6);k.bindPad('up',4);k.bindPad('down',5);k.bindPad('bow',10);
  set(3);set(6);set(5);tick();
  assert.equal(k.label('down'),'RB + Y');assert.equal(k.label('dive'),'RB + LT');
  assert.equal(k.label('knot'),'LB + LS');
  const fall=read();assert(fall.down&&fall.jump&&fall.attack);
  for(const i of [3,6,5])release(i);
  set(10);set(4);pad.axes=[-.6,0,.6,-.6];tick();
  const aim=read();
  assert(aim.bow&&aim.up&&Math.abs(aim.move+.5)<1e-6&&Math.abs(aim.aim+Math.PI/4)<1e-6);
  pad.axes=[.12,.3,.12,.12];release(4);release(10);
  assert(Number.isNaN(read().aim));assert.equal(read().move,0);
  pad.axes=[0,-.8,0,0];tick();assert(read().up);
  pad.axes=[0,.8,0,0];tick();assert(read().down);
  pad.axes=[0,0,0,0];tick();
  press(6,.42,false);assert(read().attack);
  press(6,.31,false);assert(read().attack,'trigger jitter should not release attack');
  press(6,.20,false);assert(!read().attack);
  press(3);release(3);assert(k.tapped('jump'));assert(read().jump);assert(!k.tapped('jump'));
}
// Menu buttons stay physical even after swapping A, B, Menu and directions.
{
  const {input:k,commands,tap,press,release,tick,pad}=harness(false);
  k.bindPad('attack',0);k.bindPad('bow',1);k.bindPad('mute',9);k.bindPad('grapple',13);
  tap(0);tap(1);tap(9);tap(12);tap(13);tap(14);tap(15);
  assert.deepEqual(commands,['jump','dash','pause','up','down','left','right']);
  commands.length=0;
  press(13);tick(360);assert.deepEqual(commands,['down']);
  tick(21);tick(121);assert.equal(commands.length,3);
  release(13);pad.axes[0]=1;tick();tick(400);pad.axes[0]=0;tick();
  assert.deepEqual(commands.slice(-2),['right','right']);
}
// The controls sheet must never advertise a map button borrowed by
// menu navigation. In play every valid binding still opens the map.
for(let i=0;i<labels.length;i++){
  const {input:k,commands,tap,key}=harness(false);
  k.bindPad('atlas',i);tap(i);
  assert.equal(k.mapShortcut(),commands[0]==='atlas'?labels[i]:'');
  for(const code of ['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Tab','KeyK']){
    commands.length=0;k.bind('atlas',code);key(code);
    assert.equal(k.mapShortcut(),commands[0]==='atlas'?k.keyName('atlas'):'');
  }
}
for(const cancel of [1,9]){
  const {input:k,commands,tap}=harness(false),got=[];
  k.listen(code=>got.push(code));tap(2);tap(cancel);
  assert.deepEqual(got,[null]);assert.deepEqual(commands,[]);
  tap(0);assert.deepEqual(commands,['jump']);
}
{
  const {input:k,commands,pad,tick,tap}=harness(false),got=[];
  pad.axes[2]=1;k.listenPad(v=>got.push(v));tick();assert.deepEqual(got,[]);
  for(const v of [0,.38,.82]){pad.axes[2]=v;tick()}
  assert.deepEqual(got,[]);pad.axes[2]=.94;tick();
  assert.deepEqual(got,[null]);assert.deepEqual(commands,[]);
  pad.axes[2]=0;tick();k.listenPad(v=>got.push(v));tap(1);
  assert.deepEqual(got,[null,1]);
}
// Capture starts during A/Select, handles index zero, blocks held triggers,
// and does not let any of those inputs spill back into menus or gameplay.
{
  const g=harness(false),{input:k,commands,set,tick,press,release,tap,key,window,stage}=g,got=[];
  const capture=()=>k.listenPad(v=>got.push(v));
  g.onCommand=action=>{if(action==='jump')capture()};
  set(7,.7);set(0);tick();tick(800);release(0);tick(800);
  assert.deepEqual(got,[]);
  press(7,.3);press(7,.9);assert.deepEqual(got,[]);
  release(7);press(7,.43,false);tick(900);release(7);
  assert.deepEqual(got,[7]);assert.deepEqual(commands,['jump']);
  capture();tap(0);assert.deepEqual(got,[7,0]);
  capture();press(13);tick(900);tick(900);release(13);
  assert.equal(got.at(-1),13);assert.deepEqual(commands,['jump']);
  capture();key('Enter');key('KeyA');key('Escape');assert.equal(got.at(-1),null);
  assert.deepEqual(commands,['jump']);
  capture();k.listenPad(null);tap(5);assert.equal(got.length,4);
  capture();stage.send('contextmenu',{button:2});assert.equal(got.length,5);assert.equal(got.at(-1),null);
  press(7,.25,false);capture();press(7,.9,false);assert.equal(got.length,5);
  release(7);press(7,.8,false);assert.equal(got.at(-1),7);release(7);
  capture();window.send('blur');assert.equal(got.at(-1),null);
  const n=commands.length;
  window.send('focus');press(0);tick(800);assert.equal(commands.length,n);release(0);
  capture();g.pads.length=0;tick();assert.equal(got.length,8);assert.equal(got.at(-1),null);
  assert.equal(k.padConnected,false);
}
{
  // On connection an analog trigger may already be squeezed. A released
  // trigger and then a fresh pull should produce exactly one assignment.
  const g=harness(false,null),{input:k,window,tick,pads}=g;
  const pad=xbox({index:1}),got=[];
  assert(!k.padConnected);
  k.listenPad(v=>got.push(v));
  pad.buttons[7]=button(.85);pads.push(pad);
  window.send('gamepadconnected',{gamepad:pad});tick();tick(500);
  assert(k.padConnected);assert.deepEqual(got,[]);
  pad.buttons[7]=button();tick();pad.buttons[7]=button(.57);tick();
  assert.deepEqual(got,[7]);assert.equal(g.commands.length,0);
}
{
  // Map A to Pause. The opening A press cannot also activate Resume,
  // and B used to back out should never leak as a dash into gameplay.
  const g=harness(),{input:k,press,release,tick,read,commands}=g;
  k.bindPad('pause',0);
  g.onCommand=action=>{
    if(action==='pause')g.playing=false;
    else if(action==='jump'||action==='dash')g.playing=true;
    else return;
    k.clear();
  };
  press(0);tick(700);assert(!g.playing);assert.deepEqual(commands,['pause']);
  release(0);press(1);tick(700);assert(g.playing);assert(!read().dash);release(1);
  press(9);assert(read().jump);release(9);
  press(0);release(0);press(0);assert(g.playing);assert(!read().jump);
}
{
  // A changing snapshot should not make a half-pulled trigger count as
  // a new button merely because there was no poll just before capture.
  const g=harness(false),got=[],freshPad=xbox();
  freshPad.buttons[6]=button(.28,false);g.pads[0]=freshPad;
  g.input.listenPad(v=>got.push(v));
  freshPad.buttons[6]=button(.76);g.tick();assert.deepEqual(got,[]);
  freshPad.buttons[6]=button();g.tick();freshPad.buttons[6]=button(.68);g.tick();
  assert.deepEqual(got,[6]);
}
{
  const g=harness(true,xbox({axes:[0,0,0,0,0,0]}));
  g.input.bindPad('grapple',6);
  g.pad.axes[4]=.6;g.pad.axes[5]=.88;g.tick();
  const f=g.read();assert(f.grapple&&f.bow);
}
{
  const g=harness(true),{input:k,pad,pads,window,commands,set,tick,read,key,release}=g;
  pad.axes=[1,1,.5,.5];set(7);tick();assert(read().bow);
  window.send('gamepaddisconnected',{gamepad:{index:3}});
  assert(k.padConnected);
  g.onCommand=a=>{if(a==='pause')g.playing=false};
  pads.length=0;window.send('gamepaddisconnected',{gamepad:pad});tick();
  assert.equal(k.device,'keyboard');assert.equal(k.padConnected,false);
  assert.deepEqual(commands,['pause']);assert(!read().down&&!read().move&&!read().bow);
  assert(Number.isNaN(read().aim));
  pads.push(pad);set(0);window.send('gamepadconnected',{gamepad:pad});tick();tick(700);
  assert.deepEqual(commands,['pause'],'reconnecting with A held cannot resume');
  release(0);release(7);pad.axes=[0,0,0,0];tick();
  g.playing=true;key('Space');assert(read().jump);
  k.rumble(.5,30);pad.vibrationActuator={playEffect:()=>{throw Error('unsupported')}};
  set(2);tick();k.rumble(.5,30);assert(read().attack);
}
{
  // A keypress while holding the controller does not release its
  // trigger. An unplug still pauses, but removing an idle pad during
  // keyboard-only play must leave movement alone.
  const g=harness(),{input:k,pads,tick,key,commands,read,press}=g;
  press(7);assert(read().bow);
  key('KeyD');assert.equal(k.device,'keyboard');
  pads.length=0;tick();assert.deepEqual(commands,['pause']);
  assert(!read().bow);
  const idle=harness();idle.window.send('keydown',{code:'KeyD'});
  idle.pads.length=0;idle.tick();assert.deepEqual(idle.commands,[]);assert.equal(idle.read().move,1);
}
{
  const g=harness(),{input:k,navigator,tick,key,read}=g;
  navigator.getGamepads=()=>{throw Object.assign(Error('denied'),{name:'SecurityError'})};
  tick();tick();key('Space');assert(read().jump);assert.equal(k.padConnected,false);
  const code=[];k.listen(x=>code.push(x));key('KeyZ');assert.deepEqual(code,['KeyZ']);
}
for(const split of [false,true]){
  const axes=split?[0,0,-1,0,0,-1]:[0,0,0,0,-1,-1];
  const g=harness(true,xbox({mapping:'',buttons:Array.from({length:15},()=>button()),axes}));
  const {input:k,commands,tick,read,tap}=g;
  assert(Number.isNaN(read().aim));k.bindPad('parry',6);
  axes[split?2:4]=.3;axes[5]=.2;
  axes[split?3:2]=.5;axes[split?4:3]=.5;tick();
  const f=read();assert(f.parry&&f.bow&&Math.abs(f.aim-Math.PI/4)<1e-6);
  axes[split?2:4]=axes[5]=-1;tick();assert(!read().bow);
  tap(7);assert.deepEqual(commands,['pause'],'raw Menu');
  g.press(14);assert.equal(read().move,1,'raw d-pad');
}
console.log(cases+' remapped Xbox actions, menu isolation, capture, hot-plug, focus, analog triggers and stick aim passed.');

if(process.argv.includes('--routes')){
  const run=require('./rota.cjs');
  let rescues=0;
  for(let id=0;id<=20;id++){
    const g=harness(),k=g.input;
    const map=k.configurePad({attack:0,jump:2,dash:3,atlas:1,grapple:4,parry:5,bow:6,
      controls:10,pause:11,mute:9,up:7,down:8,left:15,right:14,fps:12});
    const wrap=(s,i,dt)=>{
      // Full leaps hold the button up to the apex, including a buffered
      // press just before landing. A second jump needs a fresh edge.
      if(g.pad.buttons[map.jump].pressed)i.jump=(!s.p.ground&&s.p.vy<-300)||s.p.inputJump>0;
      for(const key of ['attack','parry','jump','dash','bow','grapple','up','down'])g.set(map[key],Number(!!i[key]));
      const x=i.move||0;
      g.pad.axes[0]=x*.8+.2*Math.sign(x);
      g.pad.axes[2]=Math.cos(i.aim)||0;
      g.pad.axes[3]=Math.sin(i.aim)||0;
      g.tick(dt*1000);
      RainSim.update(s,k.read(s.p,0),dt);
    };
    const {outcome:r}=run.play(id,120,'any',{wrap});
    assert(r.done&&!r.death,'street '+id+': '+JSON.stringify(r));
    assert.equal(k.device,'pad');assert.deepEqual(g.commands,[]);
    rescues+=r.rescue;
  }
  console.log('21 streets cleared at 120 Hz with remapped Xbox input, no upgrades, pit recoveries = '+rescues+'.');
}
