'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
require(path.join(root,'tests/play.cjs'));
require(path.join(root,'rain/alive.js'));
function test(file,fixed){
 const window={RainAlive};new Function('window',fs.readFileSync(file,'utf8'))(window);const cats=window.RainCats;
 for(const hz of [30,60,120]){
  for(const noise of [true,false]){
   RainAlive.clear();
   const s=RainSim.create(1);s.enemies=[];s.boss=null;cats.draw(null,s,-1e6,0,false);
   const a=RainAlive.acts.find(a=>a.type==='balik'),cat=cats.list().find(c=>!c.stray&&!c.kit&&c.b===a.b);
   Object.assign(s.p,{x:a.x+195,y:a.b.y,vx:0});
   let hit=false,steal=false,ate=false,edge=0,switched=false;
   const ctx={save(){},restore(){}};
   for(let j=0;j<hz*(noise?40:23);j++){
    s.time+=1/hz;
    RainAlive.draw(ctx,s,-1e6,s.time);cats.draw(null,s,-1e6,s.time,false);
    if(cat.mode==='steal'){
      steal=true;
      if(noise&&!hit){cats.event('hit',{x:a.x+340,y:a.b.y});hit=true}
      if(cat.x===a.b.x+a.b.w-20)edge++;
    }
    if(hit&&s.p.x<2900){s.p.x+=430/hz;s.p.vx=430}
    if(RainAlive.stall()?.b!==a.b)switched=true;
    if(cat.mode==='eat')ate=true;
   }
   console.log({fixed,hz,noise,steal,ate,edgeSeconds:edge/hz,action:cat.mode});
   assert(steal);
   if(!noise)assert(ate);
   else if(fixed){assert(switched);assert(!edge&&!ate&&cat.mode!=='steal')}
  }
 }
}
test(process.argv[2]||path.join(root,'rain/cats.js'),true);
