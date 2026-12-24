// Run across every seam on foot and in midair, including the height
// difference at the Tollhouse. No fixture is shipped in the game itself.
global.window=global;
require('./sabit.cjs');
require('../rain/levels.js');
require('../rain/sim.js');
const assert=require('node:assert/strict');
const {levels,create,update,camera,cross}=RainSim;
let passes=0;
for(const hz of [60,120,180,200])for(let i=0;i<levels.length-1;i++)for(const jump of [false,true]){
  if(i===6){assert.ok(!create(i).level.link);continue;}
  const s=create(i),p=s.p,last=levels[i].platforms.at(-1);
  assert.deepEqual(s.level.hooks,levels[i].hooks);
  Object.assign(s,{cleared:true,enemies:[],gate:null,nextTarget:null,targetsLeft:0});
  Object.assign(p,{x:levels[i].width-100,y:last.y,surface:last,hp:3});
  let cam=p.x-450;
  for(let k=0;k<18*hz&&!s.done;k++){
    update(s,{move:1,jump:jump&&p.ground&&s.level.exit.x-p.x<157},1/hz);
    cam=camera(s,cam,1/hz);
    if(p.x>=s.level.link.start)assert(!s.nearHook);
  }
  assert(s.done);assert.equal(p.ground,!jump);
  const x=p.x-cam,y=p.y+p.frameLift,speed=p.vx,step=p.gait;
  const next=cross(s,{},()=>{});
  cam-=s.level.link.origin;
  assert.equal(next.p,p);assert.equal(p.hp,3);assert.equal(p.gait,step);
  assert.equal(p.vx,speed);assert(Math.abs(p.x-cam-x)<.001);
  assert(Math.abs(p.y+p.frameLift-y)<.001);
  for(let k=0;k<3*hz;k++){
    update(next,{move:1},1/hz);
    const before=cam;cam=camera(next,cam,1/hz);
    assert(Math.abs(cam-before)<10);
  }
  assert(p.x>0&&p.ground);passes++;
}
console.log(passes,'continuous crossings verified');
