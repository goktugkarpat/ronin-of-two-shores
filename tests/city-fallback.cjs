'use strict';
// node tests/city-fallback.cjs
// Exercise the actual Canvas city, passages and reflection source selection
// with no browser, no WebGL context and no third-party test dependencies.
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
global.window=global;
require('../rain/levels.js');require('../rain/sim.js');
const root=path.resolve(__dirname,'../rain'),assets=path.join(root,'art');
const files=new Set(),calls=[],surfaces=new Map();
let frames=0,links=0,webgl=0;
let unreadable='';
const idle=()=>0;
class Picture{
  set src(value){
    this.file=path.basename(value);files.add(this.file);
    const file=path.join(assets,this.file);
    assert(fs.existsSync(file),'Missing city art '+this.file);
    this.url=value;
    const b=fs.readFileSync(file);
    assert.equal(b.toString('ascii',8,12),'WEBP',this.file);
    const ext=b.toString('ascii',12,16)==='VP8X';
    this.width=this.naturalWidth=ext?b.readUIntLE(24,3)+1:b.readUInt16LE(26);
    this.height=this.naturalHeight=ext?b.readUIntLE(27,3)+1:b.readUInt16LE(28);
    this.onload?.();
  }
  get src(){return this.url}
  decode(){return this.file===unreadable?Promise.reject(Error('Interrupted decode')):Promise.resolve()}
}
function canvas(id=''){
  const stack=[],sheet={width:1280,height:720,id,style:{},addEventListener:idle};
  const gradient={addColorStop:idle};
  const context=new Proxy({
    canvas:sheet,globalAlpha:1,stack,
    save(){stack.push(this.globalAlpha)},
    restore(){assert(stack.length,'unbalanced restore');this.globalAlpha=stack.pop()},
    getTransform(){return {a:1,b:0,c:0,d:1,e:0,f:0}},
    createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
    measureText(text){return {width:text.length*9}},
    createLinearGradient(){return gradient},createRadialGradient(){return gradient},
    createPattern(){return {setTransform:idle}},
    drawImage(im,...v){
      assert(im?.width&&im?.height,'empty source in '+id);
      if(id==='city')calls.push([im,...v]);
      assert(v.every(Number.isFinite),'non-finite projection '+id+' '+im.file);
    }
  },{get:(target,key)=>target[key]??idle});
  sheet.getContext=type=>{
    if(type==='webgl2'){webgl++;return null}
    return context;
  };
  return sheet;
}
Object.assign(global,{
  Image:Picture,Path2D:class{constructor(){return new Proxy(this,{get:()=>idle})}},
  THREE:{},Nocturne:{active:false},setTimeout:idle,requestIdleCallback:idle,requestAnimationFrame:idle,
  document:{currentScript:{src:pathToFileURL(path.join(root,'city.js')).href},
    createElement:()=>canvas(),getElementById(id){if(!surfaces.has(id))surfaces.set(id,canvas(id));return surfaces.get(id)}}
});
for(const part of ['boroughs','city3','city','empire','passage','ground','decks','murals','perches','shapes','mortal-ground'])require('../rain/'+part+'.js');
(async()=>{
  await Promise.all([RainCity.ready,RainPassage.ready,RainGround.ready]);
  assert.equal(RainCity.three,false);assert(webgl>0);
  const c=surfaces.get('city').getContext('2d');
  function frame(s,cam,wet){
    calls.length=0;
    RainCity.draw(s,cam,4,wet,s.p.frameLift);
    assert(calls.length,'empty city at '+s.index+'/'+cam);
    assert.equal(c.stack.length,0,'city transform leak at '+s.index);
    frames++;
  }
  // Menu previews race one another. A late result must not reinstall
  // stale artwork or replace a decoded district with an empty painting.
  const skies=()=>Object.keys(RainCity.images).filter(k=>k.startsWith('sky-')).sort();
  await Promise.all(Array.from({length:49},(_,i)=>RainCity.preload(i%3)));
  assert.deepEqual(skies(),['sky-0']);
  unreadable='sky-3.webp';
  assert.equal(await RainCity.preload(3),false);
  frame(RainSim.create(3),0,true);
  assert(calls.some(([im])=>im.file==='shore3.webp'),'missing reserve horizon');
  unreadable='';
  frame(RainSim.create(0),0,true);
  assert(await RainCity.preload(3));
  frame(RainSim.create(3),0,true);
  assert(calls.some(([im])=>im.file==='sky-3.webp'),'sky not restored');
  unreadable='empire2.webp';
  assert.equal(await RainCity.preload(9),false);
  frame(RainSim.create(9),0,true);
  assert(!RainCity.images.empire2.painted,'invalid plate marked ready');
  unreadable='';
  frame(RainSim.create(0),0,true);
  assert(await RainCity.preload(9));
  assert(RainCity.images.empire2.painted,'second shore not restored');
  for(let i=0;i<RainLevels.length;i++){
    const s=RainSim.create(i),p=s.p,l=s.level.link;
    assert(await RainCity.preload(i));
    if(i>=14)await RainMortalCity.prime(i);
    frame(s,0,true);
    assert(skies().length<=4,'retained distant skies');
    if(i>=7)assert.deepEqual(skies(),['sky-0']);
    if(!l)continue;
    links++;
    if(i>=14)await RainMortalCity.prime(i+1);
    Object.assign(s,{cleared:true,enemies:[],boss:null,lockX:null});
    for(const d of [-400,260,1360,2360,3610,4440]){
      const cam=l.start+d;
      Object.assign(p,{x:cam+416,y:l.floor,ground:true,lens:null,
        surface:s.level.platforms.find(b=>b.x<=cam+416&&cam+416<b.x+b.w&&!b.thin)});
      RainSim.camera(s,cam,0);
      frame(s,cam,false);frame(s,cam,true);
      assert(calls.some(([im,...v])=>im.file&&v.length===8&&v[2]===im.width&&v[3]===im.height*.043),
        'no painted reflection at '+i+'/'+d);
    }
    frame(RainSim.cross(s,{},idle),-1560,true);
  }
  RainCity.invalidate();frame(RainSim.create(0),0,true);
  console.log({streets:RainLevels.length,links,frames,files:files.size,webgl:false});
})().catch(error=>{console.error(error);process.exitCode=1});
