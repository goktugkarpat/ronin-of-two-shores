'use strict';
// Events heard by the 2D effects pass in both motion modes. In particular,
// decorative rings have no instance when the OS has turned movement down.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=process.argv[2]||path.resolve(__dirname,'../rain');
const read=name=>fs.readFileSync(path.resolve(dir,name+'.js'),'utf8');
global.window=global;
require(path.resolve(dir,'levels.js'));
require(path.resolve(dir,'sim.js'));
let draws=0,failures=[];
for(const reduced of [true,false]){
  const room={matchMedia:()=>({matches:reduced}),RainSim};
  let used=0;
  function canvas(){
    const board={width:1280,height:720},grad={addColorStop(){}};
    const mock={
      canvas:board,globalAlpha:1,getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      createRadialGradient:()=>grad,createLinearGradient:()=>grad,
      drawImage(el,...args){
        assert(el);
        assert(args.every(Number.isFinite),'a non-finite particle was painted');
        if(el===room.RainFeel?.atlas){
          const [x,y,w,h]=args;
          assert(x>=0&&x+w<=el.width&&y>=0&&y+h<=el.height,'sprite outside atlas');
        }
        draws++;
      },
      save(){used++},restore(){assert(--used>=0)}
    };
    const context=new Proxy(mock,{get(o,key){return o[key]??(()=>{})}});
    board.getContext=()=>context;return board;
  }
  for(const name of ['fall','feel','impact'])if(fs.existsSync(path.resolve(dir,name+'.js'))){
    new Function('window','document','Path2D','matchMedia',read(name))(room,{createElement:canvas},class{},room.matchMedia);
  }
  const c=canvas().getContext(),actor=canvas().getContext();
  const fx=room.RainImpact,fp=room.RainFeel,casts=new Set(),voices=new Set();
  function go(s,event,msg){
    try{fx.trigger(event,msg,s)}
    catch(error){failures.push([reduced,event,error.message])}
  }
  const test=RainSim.create(0);
  const loc={x:test.p.x,y:test.p.y,face:1,wall:true,level:.85,power:.9};
  for(const event of ['unleash','crash','splashdown','bow','guard','tether','tetherpull','dash','slam','through','finisher','coin','phase','victory','land'])go(test,event,loc);
  const materials={};
  for(let i=0;i<RainLevels.length;i++){
    const s=RainSim.create(i,{},(event,d)=>go(s,event,d));s.time=1;
    if(i===0){
      // The porter's rider joins only once his carrier falls.
      const b=s.enemies[0].surface;
      s.enemies.push(RainSim.enlist(s,{kind:'cirak',x:b.x+80,y:b.y,surface:b},70));
    }
    for(const e of s.enemies){
      if(e.boss||casts.has(e.kind))continue;
      const pos={x:e.x,y:e.y,face:1,kind:e.kind,combo:2,source:'blade',material:e.material,power:.48,lethal:true,angle:.55};
      fx.clear();s.p.x=e.x-82;s.p.y=e.y;s.p.surface=e.surface;
      go(s,'hit',{...pos,y:e.y-e.stats.height*.55});
      go(s,'break',pos);
      Object.assign(e,{action:'dead',duration:1.25,hp:0,hitAt:s.time,hitPower:184,hitCombo:2,hitDir:1});
      room.RainFall?.start(s,e);
      for(let k=0;k<=80;k++){
        s.time+=1/64;e.actionTime=k/64;e.progress=k/80;
        fx.advance(1/64);
        fp.under(c,s,s.time,0);fp.back(c);fp.skin(actor,e);
        fx.draw(c);fp.front(c);assert.equal(used,0,e.kind+' paint stack');
      }
      casts.add(e.kind);voices.add(e.material);materials[e.kind]=e.material;
    }
  }
  if(!failures.length){
    assert(casts.size>=46,'full street roster');
    assert.deepEqual([...voices].sort(),['armor','flesh','machine']);
    assert.equal(materials.soundhound,'machine');assert.equal(materials.ticket,'armor');
    assert.equal(materials.shade,'flesh');
  }
  console.log({reduced,types:casts.size,draws});
}
assert.deepEqual(failures,[]);
