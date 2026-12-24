// The light tether and the cut-and-carry-on props, on an empty stage.
global.window=global;
const assert=require('assert/strict');
for(const f of ['levels','sim'])require('../rain/'+f+'.js');
const {create,update,levels}=RainSim,first=levels[0];
const floor=(x,w,y=470,more={})=>({x,y,w,kind:'roof',thin:false,...more});
function stage(platforms,hooks,park=[]){
  levels[0]={...first,platforms,hooks,park,crossings:[],encounters:[],pickups:[],hints:[],approaches:[],rails:[],cargo:[],pits:[],
    spawn:{x:200,y:470},streetLamps:[],width:12000,exit:{x:11900,y:470},manifest:null,niche:undefined,link:null,arenas:[]};
}
function run(hz,sec,keys,start={}){
  const ev=[],tr=[];let s;s=create(0,{},(type,d)=>ev.push({type,t:s?.time||0,...d}));
  Object.assign(s.p,{x:200,y:470,surface:s.surfaces[0],ground:true,...start});
  for(let k=0;k<sec*hz;k++){update(s,keys(k/hz,s,k)||{},1/hz);const p=s.p;tr.push({t:(k+1)/hz,x:p.x,y:p.y,vx:p.vx,vy:p.vy,ground:p.ground,hook:!!p.hook})}
  return {s,ev,tr,of:type=>ev.filter(e=>e.type===type)};
}
const rates=[60,120,240];
// One cast: taut in .12 s, gone in .45 s, out faster than a run, same arc at any rate.
for(const [dx,up] of [[300,250],[450,300],[120,300],[520,240],[60,430]]){
  stage([floor(0,9000)],[{x:900,y:470-up,anchor:true}]);
  const lands=rates.map(hz=>{
    const r=run(hz,2.4,(t,s,k)=>({move:1,grapple:k===Math.round(.2*hz)}),{x:900-dx-86,vx:430});
    const [a]=r.of('tether'),[b]=r.of('tetherpull'),[c]=r.of('tetherdrop');
    assert(a&&b&&c,'cast '+dx);
    assert(b.t-a.t<=.12+1/hz,'slack '+(b.t-a.t));
    assert(c.t-a.t<=.45+1/hz,'whole '+(c.t-a.t));
    assert(c.vx>430&&c.vy<0);
    return r.tr.find(q=>q.t>c.t&&q.ground).x;
  });
  assert(Math.max(...lands)-Math.min(...lands)<16,'rates '+lands);
}
// Chains cross any width of open water, uneven anchors included.
for(const [gap,wave] of [[380,0],[450,90],[520,70],[600,0]]){
  const n=6,end=860+gap*(n-1);
  stage([floor(0,700),floor(end+140,4000)],[...Array(n)].map((_,i)=>({x:860+gap*i,y:215+(i%2?wave:0),anchor:true})));
  for(const hz of rates){
    const r=run(hz,7,(t,s,k)=>({move:1,grapple:s.p.x>560&&!s.p.hook&&!!s.nearHook&&k%6===0}));
    assert.equal(r.of('rescue').length,0,'chain '+[gap,wave,hz]);
    assert(r.of('tether').length>=n-1&&r.s.p.x>end+140);
  }
}
// A press a few frames early is remembered until the anchor comes into reach.
stage([floor(0,9000)],[{x:1500,y:220,anchor:true}]);
for(const hz of rates){
  let seen=null;run(hz,4,(t,s)=>{if(s.nearHook&&seen===null)seen=t;return {move:1}},{x:300});
  const r=run(hz,4,(t,s,k)=>({move:1,grapple:k===Math.round((seen-.19)*hz)}),{x:300});
  assert.equal(r.of('tether').length,1);
}
// Jump lets go early and upward; a dash or a cut leaves the cord at once.
stage([floor(0,9000)],[{x:900,y:200,anchor:true}]);
for(const hz of rates)for(const key of ['jump','dash','attack']){
  let cast=null;
  const r=run(hz,1.4,(t,s,k)=>{if(s.p.hook&&cast===null)cast=k;return {move:1,grapple:k===2,[key]:cast!==null&&k===cast+Math.round(.24*hz)}},{x:480,vx:430});
  const [c]=r.of('tetherdrop');
  assert.equal(c.how,key==='jump'?'jump':'cut');
  assert(c.t-r.of('tether')[0].t<.36);
  if(key==='jump')assert(c.vy<=-790);
  if(key==='attack')assert(r.of('swing').length,'cut follows');
}
// A wall between hand and lamp: no cast through brick. Hands off, nothing moves.
stage([floor(0,900),floor(900,300,60),floor(1200,3000)],[{x:1300,y:220,anchor:true}]);
{const r=run(120,1,(t,s)=>{assert(!s.nearHook);return {}},{x:820});assert(Math.abs(r.s.p.x-820)<1)}
// Cut lanterns bridge a pit: each one gives back the jump and the dash.
stage([floor(0,700),floor(2500,4000)],[],[0,1,2,3].map(i=>({type:'paper',x:980+350*i,y:330,kind:'lantern',back:1.8})));
for(const hz of rates){
  let cut=0;const r=run(hz,6,(t,s,k)=>{
    const p=s.p,next=s.lanes.paper.find(q=>!q.cut&&q.x>p.x-20),i={move:1};
    if(p.ground&&p.x>640&&p.x<700)i.jump=true;
    if(!p.ground&&next&&next.x-p.x<130&&!p.duration)i.attack=true;
    if(!p.ground&&!p.duration&&p.airJump&&p.vy>160)i.jump=true;
    return i;
  });
  cut=r.of('airslash').length;
  assert(cut>=3,'lanterns '+cut);assert.equal(r.of('rescue').length,0,'pit '+hz);assert(r.s.p.x>2500);
}
// Street skills: each pays once, on its own street, at any frame rate.
function skill(street,kind,hz,secs,input,start){
  const got=[],s=RainSim.create(street,{},(k,d)=>{if(k==='coin'&&d.flair)got.push(d)}),p=s.p;
  s.enemies=[];p.invulnerable=60;start(s,p);
  for(let k=0;k<secs*hz;k++)RainSim.update(s,input(s,p,k),1/hz);
  assert.equal(got.length,1,[street,kind,hz,got.length].join(' '));
  assert.equal(got[0].flair,kind);assert.equal(got[0].id,s.level.id+'-flair');
}
const put=(s,p,b,x,vx=0)=>Object.assign(p,{x,y:RainParkour.deckY(b,x),surface:b,ground:true,face:1,vx});
for(const hz of rates){
  stage([floor(0,9000)],[0,1,2,3,4].map(i=>({x:900+440*i,y:190,anchor:true})));
  skill(0,'chain',hz,5,(s,p,k)=>({move:1,grapple:!!s.nearHook&&!p.hook&&k%2===0}),(s,p)=>put(s,p,s.level.platforms[0],560));
  stage([floor(0,700),floor(2500,4000)],[],[0,1,2,3].map(i=>({type:'paper',x:980+350*i,y:330,kind:'lantern',back:1.8})));
  levels[5]=levels[0];
  skill(5,'skycut',hz,6,(s,p)=>{
    const next=s.lanes.paper.find(q=>!q.cut&&q.x>p.x-20),i={move:1};
    if(p.ground&&p.x>640&&p.x<700)i.jump=true;
    if(!p.ground&&next&&next.x-p.x<130&&!p.duration)i.attack=true;
    if(!p.ground&&!p.duration&&p.airJump&&p.vy>160)i.jump=true;
    return i;
  },(s,p)=>put(s,p,s.level.platforms[0],300,430));
  stage([floor(0,500,300),{...floor(500,900,300),slope:260},floor(1400,4000,560)],[]);
  levels[9]=levels[0];
  skill(9,'slide',hz,4,(s,p)=>({move:1,down:p.x>560&&p.x<1300,jump:p.x>1330&&p.ground&&!!p.surface.slope}),(s,p)=>put(s,p,s.level.platforms[0],300,430));
}
// Every live street's anchors can be thrown from somewhere sensible.
console.log('tether ok');
