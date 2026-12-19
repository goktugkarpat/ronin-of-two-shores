// Exercise the actual simulation and pose math without adding test
// properties to the browser build. No display or audio device required.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../rain/cats.js'),'utf8')
  .replace('window.RainCats={','window.RainCats={rig,advance,make,pivot,');
const get=reduced=>{
  const window={matchMedia:()=>({matches:reduced})};
  vm.runInNewContext(src,{window});
  return window.RainCats;
};
const cats=get(false),deck={x:0,y:420,w:780,kind:'roof'};
const s={index:2,time:0,level:{spawn:{x:114,y:420},platforms:[deck],encounters:[],width:780},
  p:{x:1150,y:420,vx:0,hp:5,ground:true,face:1},enemies:[]};
let scales=0,previous,stack=0,checked=0,axes=0;
const ctx=new Proxy({globalAlpha:1},{
  get(c,k){
    if(k in c)return c[k];
    return (...a)=>{
      for(const n of a)assert(Number.isFinite(n),k);
      if(k==='save')stack++;
      if(k==='restore')stack--;
      if(k==='ellipse')assert(a[2]>=0&&a[3]>=0);
      if(k==='scale'){assert(a[0]>.2);scales++}
    };
  }
});
for(const hz of [30,60,120,240]){
  for(const pose of ['walk','sit','loaf','kit']){
    const c=cats.make(deck,500,1,pose,123,()=>.42,1);
    let front=false,rear=false;
    for(const goal of [-1,1]){
      c.face=goal;previous=null;
      for(let n=0;n<hz*.66;n++){
        cats.pivot(c,1/hz);
        const q=cats.rig(c,n/hz);
        front||=q.z>.97;rear||=q.z<-.97;
        assert(q.rx>=8.4&&q.ry>=6.5);
        assert.equal(q.legs.length,4);
        assert(q.legs.every(l=>Number.isFinite(l.px+l.py+l.ax+l.ay)));
        if(!q.lo)assert(Math.abs(Math.max(...q.legs.map(l=>l.py))+1.52)<.001);
        if(previous)assert(Math.abs(previous.headX-q.headX)<8.4);
        previous=q;checked++;
      }
      assert(Math.abs(c.turn-goal)<1e-6);
    }
    assert(front&&rear);
  }
  cats.clear();s.time=0;
  cats.draw(ctx,s,0,0,true);
  const c=cats.list()[0];
  c.mode=c.role='walk';c.stand=1;c.face=1;c.yaw=c.headYaw=c.tailYaw=0;c.x=500;
  cats.event('hit',{x:525,y:420});
  for(let n=0;n<=hz;n++){
    s.time+=1/hz;cats.advance(1/hz,s);
    if(c.lift>3){assert(Math.cos(c.yaw)<-.8);axes++}
    assert(c.x>=deck.x+20&&c.x<=deck.x+deck.w-20);
  }
  assert.equal(c.lift,0);
  assert.equal(c.mode,'wary');
}
for(let id=0;id<14;id++)for(let j=0;j<16;j++){
  cats.passing(ctx,20,180,j*.09,1.08,id,150,.2,Math.PI/2-.12,id%3,id%2);
}
const reduced=get(true);
reduced.draw(ctx,s,0,0,true);
const idle=reduced.list()[0],x=idle.x;
reduced.event('hit',{x,y:420});
reduced.advance(.05,s);
assert.equal(idle.mode,'sit');
assert.equal(x,idle.x);
assert.equal(stack,0);
assert(axes>0&&scales>0);
console.log(checked+' body poses, '+axes+' airborne faces and 224 scenery frames passed.');
