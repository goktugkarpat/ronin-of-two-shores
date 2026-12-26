// All seven quarters. Validate live artwork, climb and approach extremes,
// support beneath the pedestrians, fixed landmarks and reduced motion.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {pathToFileURL,fileURLToPath}=require('node:url');
global.window=global;
require('../rain/levels.js');
const source=path.resolve(__dirname,'../rain/city3.js');
const script=fs.readFileSync(source,'utf8'),art=path.resolve(path.dirname(source),'art');
const files=new Set(),stats={streets:0,frames:0,visitors:0,passages:0};
class Sprite{
  set src(value){
    const file=fileURLToPath(value);
    assert.equal(path.dirname(file),art);
    this.name=path.basename(file,'.webp');files.add(this.name);
    const data=fs.readFileSync(file);
    assert.equal(data.toString('ascii',8,12),'WEBP');
    if(data.toString('ascii',12,16)==='VP8X'){
      this.width=data.readUIntLE(24,3)+1;
      this.height=data.readUIntLE(27,3)+1;
    }else{
      assert.equal(data.toString('ascii',12,16),'VP8 ');
      this.width=data.readUInt16LE(26);this.height=data.readUInt16LE(28);
    }
    if(/^mortal-(court-)?\d+$/.test(this.name)){
      assert(this.width>=1280&&this.height>=720,'small plate '+this.name);
    }
  }
  decode(){return Promise.resolve()}
}
function canvas(){
  const stack=[],trace=[],pics=[];
  const sheet={width:1280,height:720};
  const calls=new Proxy({canvas:sheet,globalAlpha:1,
    save(){stack.push(this.globalAlpha)},
    restore(){assert(stack.length>0);this.globalAlpha=stack.pop()},
    drawImage(im,...points){
      assert(im?.height&&im?.width,'unloaded texture');
      assert(points.every(Number.isFinite));
      if(im.name)pics.push([im.name,...points]);
      trace.push(['image',im.name,...points]);
    }
  },{
    get(o,k){
      if(k in o)return o[k];
      return (...args)=>{
        for(const x of args)if(typeof x==='number')assert(Number.isFinite(x),k);
        if(k==='ellipse'||k==='arc')assert(args[2]>=0);
        trace.push([k,...args]);
        return {addColorStop(x){assert(x>=0&&x<=1)}};
      };
    },
    set(o,k,v){
      if(k==='globalAlpha')assert(v>=0&&v<=1,'alpha='+v);
      if(typeof v==='string')assert(!/NaN|undefined|Infinity/.test(v),k+'='+v);
      o[k]=v;return true;
    }
  });
  sheet.getContext=()=>calls;
  return {sheet,calls,stack,trace,pics};
}
function load(reduced,inline=false){
  const window={matchMedia:()=>({matches:reduced})};
  if(inline)window.RainTextures=Object.fromEntries(fs.readdirSync(art).map(n=>[n,pathToFileURL(path.join(art,n)).href]));
  const document={currentScript:{src:inline?'':pathToFileURL(source).href},createElement:()=>canvas().sheet};
  class Path2D{constructor(d){assert(!/NaN|undefined|Infinity/.test(d),d);this.d=d}}
  vm.runInNewContext(script,{window,Image:Sprite,document,Path2D,URL});
  return window.RainMortalCity;
}
function render(api,s,q,t,rise,preview=false){
  const cam=q*s.level.arenaX;
  const {calls,stack,trace,pics}=canvas();
  if(!preview){s.p.x=cam+407;s.p.frameLift=s.p.baseLift+rise}
  api.draw(calls,s,cam,t,rise);
  api.front(calls,s,cam,t);
  assert.equal(stack.length,0);
  assert.equal(calls.globalAlpha,1);
  const first=pics[0];
  assert.equal(first[0],'mortal-'+s.index);
  assert(first[1]<=0&&first[2]<=0&&first[1]+first[3]>=1280&&first[2]+first[4]>=720);
  stats.frames++;return {trace,pics};
}
function passage(api,i){
  const {calls,stack,pics}=canvas(),room=api.room(i+1);
  assert.equal(room.name,'mortal-court-'+(i+1));
  const paint=(color,path)=>{calls.fillStyle=color;assert(!/NaN|undefined|Infinity/.test(path))};
  api.arcadeBay(calls,i,paint,(color,n,d)=>paint(color,d));
  for(const k of [0,1,2,3,8,9,10,11]){
    const mid=k<4?900+k*400:3900+(k-8)*400;
    for(const t of [0,3.65]){
      api.fixture(calls,i,k,mid,t,mid+210,api.palette(i+1).neon);
    }
  }
  for(const left of [-3700,-2418,-2360,-2302,-1020]){
    api.passage(calls,i,left,3.65,room);
    const [name,x,y,w,h]=pics.at(-1);
    assert.equal(name,room.name);
    assert(x<=left+2300&&x+w>=left+3700&&y<=0&&y+h>=650);
  }
  assert.equal(stack.length,0);
  assert.equal(calls.globalAlpha,1);
  const outgoing={index:i,level:{arenaX:14000,link:{start:15280}}};
  const incoming={index:i+1,arriving:true,level:RainLevels[i+1]};
  assert.equal(api.shelter(outgoing,15280+2360),1);
  for(const local of [-1910,-1500,-1170,-480,-130]){
    assert.equal(api.shelter(outgoing,15280+6000+local),api.shelter(incoming,local));
  }
  stats.passages++;
}
async function rigs(inline){
  const keys=['1b','2a','4b','5a','6a','6b'];
  const window={RainMortalPoses:Object.fromEntries(keys.map(id=>[id,()=>assert.fail('undrawn '+id)]))};
  if(inline)window.RainTextures=Object.fromEntries(fs.readdirSync(art).map(n=>[n,pathToFileURL(path.join(art,n)).href]));
  const document={currentScript:{src:inline?'':pathToFileURL(source).href},createElement:()=>canvas().sheet};
  class Path2D{constructor(d){assert(!/NaN|undefined|Infinity/.test(d),d);this.d=d}}
  for(const file of ['folk','mortal-beasts','mortal']){
    const src=fs.readFileSync(path.resolve(art,'../'+file+'.js'),'utf8');
    vm.runInNewContext(src,{window,Image:Sprite,document,Path2D,URL});
  }
  const {RainFolk:crowd,RainMortalArt:model,RainMortalBeasts:beasts}=window;
  assert(await beasts.ready);assert(await crowd.ready&&crowd.painted);
  const track=new Set(),portraits=new Set(),jackets=new Set();
  const paint=fn=>{
    const {calls,stack,pics}=canvas();
    fn(calls);assert.equal(stack.length,0);assert.equal(calls.globalAlpha,1);
    for(const [sheet,x,y,w,h] of pics){
      assert(x>=0&&y>=0&&w>0&&h>0);
      track.add(sheet);
      if(sheet.startsWith('folk-')){
        assert(x+w<=1280.001&&y+h<=640.001);
        if(/shore|empire|cameos/.test(sheet))portraits.add([sheet,x,y].join('/'));
        if(/doublets|jackets|clothes/.test(sheet))jackets.add([sheet,x,y].join('/'));
      }
    }
    return pics
  };
  for(let i=0;i<21;i++){
    for(let j=0;j<24;j++){
      const k=j/23,t=i+j/15,phase=2*Math.PI*k;
      const frame=paint(c=>crowd.traveller(c,i,t,k,true,phase,false,j>=12));
      assert(frame.some(p=>p[0]==='folk-limbs'));
      assert.equal(frame.some(p=>/tokens|trades|keepsakes/.test(p[0])),j<12);
      const head=frame.find(p=>/shore|empire|cameos/.test(p[0]));
      assert(head&&head[0]==='folk-'+['shore','empire','cameos'][Math.floor(i/7)]);
    }
    paint(c=>crowd.painter(c,i,0,0,true));
  }
  const passengers=portraits.size;
  assert.equal(passengers,21);assert.equal(jackets.size,21);
  for(const name of ['simitci','balikci','cayci','dede','amca','olta','saz','teyze','w0','w1','w2','w3','w4']){
    for(const sit of [false,true]){
      let calls=0;
      paint(c=>assert(crowd.actor(c,name,{sit,hip:[0,sit?-34:-55],far:[15,-55],near:[17,-83],
        hold(c,side,point){calls++;assert.deepEqual(point,side==='far'?[15,-55]:[17,-83])}
      },2.13)));
      assert.equal(calls,2)
    }
  }
  for(let i=0;i<8;i++)paint(c=>crowd.furniture(c,i,0,0,23,28));
  for(const id of keys)for(const face of [-1,1])for(let j=0;j<=28;j++){
    const p=j/28,t=3.5*p,s=Math.sin(Math.PI*p);
    const opts={face,walk:p,sprint:p,turn:s,travel:t*210,land:s,recover:s,air:s,brace:p,glass:j%2===0};
    const frame=paint(c=>model.draw(c,id,t,p,Math.max(0,p-.25),opts));
    assert(frame.some(q=>q[0]==='beast-'+id),'missing '+id);
  }
  assert.equal(track.size,19);
  return {passengers,workers:13,beastPoses:keys.length*2*29,rigSheets:track.size}
}
(async()=>{
  require('../rain/alive.js');
  assert.equal(RainLevels.length,21);
  const api=load(false),reduced=load(true,true);
  assert.equal(api.palette(13),undefined);
  assert.equal(await api.prime(21),false);
  for(let i=14;i<21;i++){
    const level=RainLevels[i],s={index:i,level,p:{x:160,y:492,baseLift:90}};
    const now=api.prime(i);
    assert.equal(api.prime(i),now);assert(await now);assert(api.ready(i));
    assert(await reduced.prime(i));
    assert.equal(api.shelter(s,0),0);
    assert.equal(api.shelter(s,level.arenaX*.51),1);
    assert.equal(api.shelter(s,level.arenaX),0);
    assert(render(api,s,.51,0,0).pics.some(a=>a[0]==='mortal-court-'+i));
    render(api,{level,index:i},-.2,1.21,0,true);
    for(let n=-1;n<=42;n++){
      const q=n/40,rise=[-740,-188,0,75,410,1720][(n+1)%6];
      const a=render(api,s,q,2.74,rise),b=render(api,s,q,5.36,rise);
      const anchors=frame=>frame.pics.filter(a=>!/tram|boat|glass|lay-gemi|railcar/.test(a[0]));
      assert.deepEqual(anchors(a),anchors(b),'moving masonry '+i+' at '+q);
    }
    const early=render(reduced,s,.052,.13,55),late=render(reduced,s,.052,15,55);
    assert.deepEqual(early.trace,late.trace,'motion preference ignored on '+i);
    const c=render(api,s,.24,.13,0),d=render(api,s,.24,2.03,0);
    assert.notDeepEqual(c.trace,d.trace,'world stopped moving on '+i);
    RainAlive.tones(s);
    if(i===19)assert.equal(RainAlive.acts.length,0);
    for(const a of RainAlive.acts){
      assert(!a.b.slope&&!a.b.move&&!a.b.lift&&!a.b.thin);
      assert(a.x>=a.b.x&&a.x<=a.b.x+a.b.w&&a.x<level.arenaX);
      if(a.type!=='cumba')assert.equal(a.row+(a.type==='olta'?4:0),0);
      assert(!level.arenas.some(z=>z.x0<a.x&&a.x<z.x1));
      stats.visitors++;
    }
    stats.streets++;
    if(i<20){
      await api.prime(i+1);
      assert(api.ready(i)&&api.ready(i+1));
      passage(api,i);
    }
  }
  for(const n of ['gate','tailor','tram','glass','oak','boat'])assert(files.has('mortal-'+n),'unused '+n);
  assert.equal(files.size,25);
  const figures=await rigs(false);
  assert.deepEqual(await rigs(true),figures);
  assert.equal(files.size,44);
  console.log({...stats,...figures,sheets:files.size});
})().catch(e=>{console.error(e);process.exitCode=1});
