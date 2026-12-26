'use strict';
const {load,game,metrics,d}=require('./hero-grips.cjs'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const hero=load(process.argv[2]||path.join(__dirname,'../rain/hero.js'));
require(path.join(root,'rain/parkour.js'));
require('../rain/alive.js');
new Function('window',fs.readFileSync(process.argv[3]||path.join(__dirname,'../rain/cats.js'),'utf8').replace('window.RainCats={','window.RainCats={rig,headSize,SCALE,'))(global);
const stats={count:0,contact:0,maxGap:-99,maxInset:0,forearm:0,bicep:0,drift:0};
function run(i=0,face=1,hz=60,kit=false){
 const s=game(i,face),p=s.p;s.shots=[];s.level.encounters=[];s.arenas=[];s.cargo=[];s.lanes={};s.hazards=[];s.level.hazards=[];
 RainCats.draw(null,s,-1e6,0,false);
 const c=RainCats.list().find(c=>!c.stray&&!!c.kit===kit&&(kit||c.role==='walk')&&!c.b.thin&&c.b.w>225&&c.x>1000&&c.x<s.level.width-640);
 if(!c)return;
 const b=c.b,x=Math.round(Math.max(b.x+112,Math.min(c.x,b.x+b.w-138))),size=c.size*RainCats.SCALE;
 Object.assign(p,{x,y:b.y,face,vx:0,vy:0,surface:b,ground:true});
 c.x=x-42*face;
 RainCats.list().splice(0,RainCats.count,c);
 for(let j=1;j<=hz*6.5;j++){
  s.enemies=[];s.shots=[];p.invulnerable=99;const now=metrics(hero,s,hz,{down:true},()=>RainCats.draw(null,s,-1e6,s.time,false));
  if(c.mode!=='pet'||now.q.s.petting<.999||j<hz*2.5)continue;
  const q=RainCats.rig(c,s.time),y=b.y+c.row-c.lift-p.y,arm=now.q.far,hand=now.paints.palm;
  assert(hand);assert(d(now.far,hand)<1e-7);
  const point=i=>[c.x-p.x+size*q.spine[i],y+size*(q.spine[i+1]-q.spine[i+2])];
  const [x0,y0]=point(6),[x1,y1]=point(3);
  const t=(hand.x-x0)/(x1-x0),k=Math.max(0,Math.min(1,t));
  const fur=y0+k*(y1-y0),gap=fur-hand.y-5,drift=Math.abs(hand.x-(x0+k*(x1-x0)));
  stats.contact++;stats.maxGap=Math.max(stats.maxGap,gap);stats.maxInset=Math.max(stats.maxInset,-gap);stats.drift=Math.max(stats.drift,drift);
  stats.forearm=Math.max(stats.forearm,d(arm.wrist,arm.elbow));stats.bicep=Math.max(stats.bicep,d(arm.elbow,arm.shoulder));
  if(!i&&face===1&&!kit&&[189,319].includes(j))console.log({j,hand,fur,gap});
 }
 stats.count++;
}
for(let i=0;i<14;i++)for(const face of [-1,1])for(const kit of [false,true])run(i,face,60,kit);
console.log(stats);
assert(stats.contact>1500&&stats.maxGap<.5&&stats.drift<1&&stats.maxInset<3.5&&stats.forearm<24&&stats.bicep<32);
