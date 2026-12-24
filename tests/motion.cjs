// Inspect actual sprite placements, independently of collision coordinates.
// No browser or downloads are required. Run with node tests/motion.cjs.
require('./sabit.cjs');
const assert=require('node:assert/strict');
require('./play.cjs');
global.RainTextures={'hero-head.webp':'head','hero-cloth.webp':'cloth'};
global.Image=class {naturalWidth=32;naturalHeight=32;set src(value){this.id=value;this.onload()}};
global.Path2D=class {};
require('../rain/hero.js');

// Track the same 2D coordinate stack the browser uses for the head and boots.
const stack=[];
let m=[1,0,0,1,0,0], head, feet;
const c={
  save(){stack.push(m.slice())},
  restore(){m=stack.pop()},
  translate(x,y){m[4]+=m[0]*x+m[2]*y;m[5]+=m[1]*x+m[3]*y},
  scale(x,y){m[0]*=x;m[1]*=x;m[2]*=y;m[3]*=y},
  rotate(rad){
    const s=Math.sin(rad),q=Math.cos(rad),[a,b,c,d]=m;
    m[0]=a*q+c*s;m[1]=b*q+d*s;m[2]=c*q-a*s;m[3]=d*q-b*s;
  },
  drawImage(img,x,y){
    assert.ok(m.every(Number.isFinite));
    if(img.id==='head')head=m[5];
    // The heel and forefoot are separate drawings now. Measure the
    // corresponding contact in each sprite's actual transform.
    if(img.id==='cloth'&&y===366){
      if(x===548)feet.push(m[5]+m[3]*7.7-m[1]*6.1);
      if(x===690)feet.push(m[5]+m[3]*3.5+m[1]*6.6);
    }
  }
};
for(const k of ['arc','beginPath','bezierCurveTo','clip','closePath','fill','lineTo','moveTo','quadraticCurveTo','rect','stroke'])c[k]=()=>{};
let poses=0;
// Two full chains from either side, the second on a fresh press. The accents
// swap slots while the impact landmark, damage window and duration stay on
// the same beat. Holding on after the third beat gathers a charged cut.
for(const face of [-1,1]){
  const s=RainSim.create(0),p=s.p,base=s.enemies[0].surface,order=[];
  s.enemies=[];s.gate=null;
  Object.assign(p,{surface:base,ground:true,x:base.x+base.w*.5,y:base.y,face});
  for(let i=0;i<300;i++){
    RainSim.update(s,{attack:i<215},1/120);
    const now=p.action==='attack'?p.strokeId===p.swingId?p.stroke.type:'cut'+p.combo:p.action;
    if(order.at(-1)!==now)order.push(now);
  }
  assert.deepEqual(order,['cut1','cut2','cut3','charge','charged','idle']);
  assert.ok(p.charged&&p.charge===1);
}
for(const face of [-1,1]){
  const events=[],s=RainSim.create(0,{},(k,d)=>{if(k==='sheathe')events.push(d.linked)});
  const p=s.p,base=s.enemies[0].surface;
  s.enemies=[];s.gate=null;
  Object.assign(p,{surface:base,ground:true,x:base.x+base.w*.5,y:base.y,face});
  const seen=[];
  for(let i=0;i<330;i++){
    RainSim.update(s,{attack:i<125||i>=146&&i<250},1/120);
    if(p.action!=='attack'||p.swingId===seen.length)continue;
    seen.push(p.crossCut);
    assert.equal(p.duration,[.345,.385,.5][p.combo-1]);
    if(p.combo===3)continue;
    const wrist=(progress,crossCut)=>Ronin.contact({...p,progress,crossCut});
    const hit=wrist(.275,true),reference=wrist(.275,false);
    for(const key of Object.keys(hit))assert.ok(Math.abs(hit[key]-reference[key])<1e-9,key);
    const phase=p.combo===1?.431:.172;
    assert.ok(Math.abs(wrist(phase,true).angle-wrist(phase,false).angle)>.45);
  }
  assert.deepEqual(seen,[false,true,false,true,false,false]);
  assert.deepEqual(events,[true,true,false,true,true,false]);
}
for(const rate of [60,90,120,144,165,200,240])for(const side of [-1,1]){
  for(const deck of ['still','contact','tram','skiff']){
    const s=RainSim.create(deck==='skiff'?5:0),p=s.p,e=s.enemies[0];
    const base=s.rides.find(r=>r.kind===deck)||e.surface;
    s.enemies=deck==='contact'?[e]:[];
    if(base.ride){s.gate=null;base.active=true}
    Object.assign(p,{surface:base,ground:true,x:base.x+base.w*.45,y:base.y,face:side,invulnerable:2});
    e.x=p.x+side*103;
    const count=[0,0,0];
    let last;
    for(let i=0;i<rate*1.23;i++){
      const steps=Math.ceil(120/rate);
      for(let j=0;j<steps;j++)RainSim.update(s,{attack:i<rate*1.04},1/(rate*steps));
      head=undefined;feet=[];
      let observed;
      Ronin.draw(c,p,s.time,null,joints=>{observed=joints});
      const {pelvis,lumbar,ribs,sternum,girdle,neck,head:skull,near,far,lead,back}=observed;
      const points=[pelvis,lumbar,ribs,sternum,girdle,neck,skull];
      for(const a of [near,far])points.push(a.scapula,a.clavicle,a.shoulder,a.elbow,a.wrist,a.palm);
      for(const l of [lead,back])points.push(l.hip,l.knee,l.ankle,l.ball,l.toe);
      assert.equal(new Set(points).size,29);
      for(const pt of points)assert.ok(Number.isFinite(pt.x)&&Number.isFinite(pt.y));
      assert.equal(stack.length,0);
      if(p.action!=='attack')continue;
      const id=[rate,side,deck,p.combo,i].join('/');
      assert.ok(p.ground&&p.surface===base&&p.y===base.y,id+' left deck');
      assert.equal(feet.length,4,id);
      assert.ok(Math.abs(Math.max(...feet))<.25,id+' feet '+feet);
      assert.ok(Number.isFinite(head),id);
      if(last!=null)assert.ok(Math.abs(head-last)<340/rate+.85,id+' head jump '+(head-last));
      last=head;count[p.combo-1]++;poses++;
    }
    assert.ok(count.every(n=>n>rate*.27));
    if(deck==='contact')assert.ok(e.hp<=0);
  }
}

// A high cut must lift the hands above the head, wind the upper trunk
// independently from the hips and extend it through the point of contact.
for(const lift of [false,true])for(const hz of [60,90,120,144,165,200,240])for(const dir of [-1,1]) {
  const s=RainSim.create(0),p=s.p,surface=s.enemies[0].surface;
  Object.assign(p,{x:surface.x+surface.w*.45,y:surface.y,surface,ground:true,face:dir});
  s.enemies=[];
  let high=-Infinity,load=Infinity,follow=-Infinity,torsoLo=Infinity,torsoHi=-Infinity,bladeError=0,contactFrames=0;
  for(let i=0;i<hz*(lift?.90:1.55);i++){
    const steps=Math.ceil(120/hz);
    // Up and strike throws the edge skyward. The falling cut is the third beat.
    for(let j=0;j<steps;j++)RainSim.update(s,lift?{attack:i===Math.round(hz*.15),up:true}:{attack:i<hz*.9},1/(hz*steps));
    feet=[];
    Ronin.draw(c,p,s.time,null,pose=>{
      if(p.action!=='attack'||!lift&&p.combo<3)return;
      assert.equal(p.combo,3);assert.equal(p.strokeId===p.swingId&&p.stroke.launch===true,lift);
      const {head,pelvis,near,far,sternum,lumbar}=pose;
      const lean=head.x-pelvis.x;
      const trunk=sternum.x-lumbar.x;
      if(p.progress<.275){
        // The launcher unfolds the other way: coiled over the knee, then open.
        if(!lift)high=Math.max(high,head.y-Math.max(near.palm.y,far.palm.y));
        load=lift?Math.min(load,-lean):Math.min(load,lean);
        torsoLo=Math.min(torsoLo,lift?-trunk:trunk);
      }else if(p.progress<.62){
        if(lift)high=Math.max(high,head.y-near.palm.y);
        follow=Math.max(follow,lift?-lean:lean);
        torsoHi=Math.max(torsoHi,lift?-trunk:trunk);
        if(p.progress<=.332){
          const contact=Ronin.contact(p);
          bladeError=Math.max(bladeError,Math.hypot(near.palm.x-contact.x,near.palm.y-contact.y));
          contactFrames++;
        }
      }
    });
    assert.equal(stack.length,0);
  }
  const label=(lift?'Launcher':'Overhead')+' at '+hz+' Hz facing '+dir;
  assert.ok(high>25,label+' did not raise both hands above the head');
  assert.ok(follow-load>42&&torsoHi-torsoLo>17,label+' trunk stayed rigid');
  assert.ok(contactFrames>0&&bladeError<.5,label+' contact drift '+bladeError);
}

// Screen-space continuity at a U-turn. As the camera sees the other side,
// the leading foot may become the trailing one. Test both assignments as
// complete pairs so that two legs collapsing to the same point still fail.
// Also reverse in the middle of an airborne stride. The brief stop can
// otherwise cause the releasing boot to be blended from its plant twice.
for(const hz of [60,90,120,144,165,200,240])for(const side of [-1,1])for(const beat of [0,.15,.18,.20,.245]){
  const s=RainSim.create(0),p=s.p,surface=s.enemies[0].surface;
  Object.assign(p,{x:surface.x+surface.w*.5,y:surface.y,surface,ground:true,face:side});
  s.enemies=[];s.gate=null;
  let last,changes=0;
  for(let i=0;i<hz*1.6;i++){
    const steps=Math.ceil(120/hz);
    const reverse=beat?Math.floor(i/Math.round(beat*hz))%2:i/hz>.53&&i/hz<1.22;
    const move=reverse?-side:side;
    for(let j=0;j<steps;j++)RainSim.update(s,{move},1/(hz*steps));
    feet=[];
    Ronin.draw(c,p,s.time,null,pose=>{
      const project=q=>({x:q.x*pose.face,y:q.y});
      const pair=key=>[project(pose.lead[key]),project(pose.back[key])];
      const now={face:pose.face,knee:pair('knee'),toe:pair('toe')};
      if(last){
        if(now.face!==last.face)changes++;
        for(const key of ['knee','toe']){
          const jump=(i,j)=>Math.hypot(now[key][i].x-last[key][j].x,now[key][i].y-last[key][j].y);
          const step=Math.min(Math.max(jump(0,0),jump(1,1)),Math.max(jump(0,1),jump(1,0)));
          assert.ok(step<2550/hz+1.5,'Turn '+key+' jumped '+step+' at '+hz+' Hz');
        }
      }
      last=now;
    });
  }
  if(beat)assert.ok(changes>=4,'Could not complete quick turns at '+hz+' Hz');
  else assert.equal(changes,2);
}
console.log('Verified '+poses+' grounded poses, 14 overhead swings, 14 launchers, 28 turns and 56 sidestep sequences.');

// Chain locomotion and action changes through the actual pose solver.
// Rendering alone must never move the collision body or consume input.
let transitions=0;
const seen=new Set();
for(const hz of [60,90,120,144,165,180,200,240])for(const face of [-1,1]){
  const s=RainSim.create(0),p=s.p;
  const roof={x:0,y:482,w:18000,h:358,kind:'market'};
  Object.assign(s,{surfaces:[roof],gate:null,nextTarget:null,targetsLeft:0,
    enemies:[],rides:[],rails:[],cargo:[],knots:[],post:null,bridge:null});
  Object.assign(p,{x:11500,y:roof.y,face,surface:roof,safe:{surface:roof,x:11500,y:roof.y}});
  const steps=Math.ceil(120/hz),dt=1/(hz*steps);
  let last=null;
  for(let frame=0;frame<hz*7;frame++){
    const t=frame/hz;
    const tap=at=>frame===Math.round(hz*at);
    const move=t<.8?.32:t<4.2?1:0;
    for(let j=0;j<steps;j++){
      const first=j===0;
      RainSim.update(s,{move:face*move,jump:first&&(tap(1.39)||tap(1.65)||tap(5.58)),
        attack:t>2.92&&t<3.88||first&&tap(5.89),down:t>5.8,
        dash:first&&tap(2.61),parry:first&&tap(4.37),bow:first&&tap(4.96)},dt);
    }
    feet=[];const {x,y,action}=p;
    seen.add(action);if(p.secondJump&&p.roll<1)seen.add('roll');
    if(p.swingId&&p.plungeSwing===p.swingId)seen.add('plunge');
    Ronin.draw(c,p,s.time,null,q=>{
      for(const pt of [q.head,q.near.wrist,q.far.wrist,q.lead.toe,q.back.toe,q.pelvis]){
        assert.ok(Number.isFinite(pt.x+pt.y),action+' invalid joint');
      }
      // Check the transition to rest, independently of bow aim.
      if(action==='idle'&&last?.action==='bow'){
        const d=Math.hypot(q.far.palm.x-last.x,q.far.palm.y-last.y);
        assert.ok(d<600/hz+1,'Bow release jumped '+d+' at '+hz);
      }
      if(action==='run'&&last?.action==='dash'){
        const d=Math.hypot(q.far.palm.x-last.x,q.far.palm.y-last.y);
        assert.ok(d<850/hz+1,'Dash recovery jumped '+d+' at '+hz);
      }
      last={action,x:q.far.palm.x,y:q.far.palm.y};
    });
    assert.equal(x,p.x);assert.equal(y,p.y);assert.equal(action,p.action);
    assert.equal(stack.length,0);transitions++;
  }
}
for(const action of ['idle','run','dash','jump','roll','fall','parry','bow','attack','plunge'])
  assert.ok(seen.has(action),'Missing '+action);
console.log('Verified '+transitions+' mixed animation frames in both directions.');

// Compare the rendered hand with the actual cable endpoint across the catch.
let swings=0,peak=0;
for(const [i,level] of RainSim.levels.entries())for(const h of level.hooks)for(const dir of [-1,1]){
  const src=dir>0?h.left:h.right,x=dir>0?src.x+src.w-100:src.x+100;
  const game=RainSim.create(i),p=game.p;
  game.enemies=[];game.gate=null;
  Object.assign(p,{x,y:src.y,surface:src,safe:{x,y:src.y,surface:src}});
  for(let k=0;k<180;k++){
    RainSim.update(game,k===0?{move:dir,grapple:true}:{},1/120);
    if(!p.hook)break;
    // The cord of light is painted over him, so it reads the hand just drawn.
    let end=Ronin.hookHand(p),palm;
    feet=[];
    Ronin.draw(c,p,game.time,null,q=>{
      const hand=p.hook.tether?q.near.palm:q.far.palm;
      palm={x:p.x+q.face*hand.x,y:p.y+hand.y};
    });
    if(p.hook.tether)end=Ronin.hookHand(p);
    peak=Math.max(peak,Math.hypot(palm.x-end.x,palm.y-end.y));
    swings++;
  }
}
assert.ok(swings>0&&peak<.001,"Cable detached from hand by "+peak);
console.log("Verified "+swings+" cable contacts.");

// A coordinate change at an arcade must preserve world-space boot pins.
for(let i=0;i<RainSim.levels.length-1;i++){
  if(i===6){assert.ok(!RainSim.create(i).level.link);continue;} // The ferry boards via the epilogue.
  const game=RainSim.create(i),street=game.level,p=game.p;
  const roof=street.platforms.at(-1);
  Object.assign(game,{cleared:true,enemies:[],gate:null,nextTarget:null,targetsLeft:0});
  Object.assign(p,{x:street.width-100,y:roof.y,surface:roof});
  for(let k=0;k<2160&&!game.done;k++){
    RainSim.update(game,{move:1},1/120);
    feet=[];
    Ronin.draw(c,p,game.time);
  }
  assert.ok(game.done);
  const world=p.x+(p.travelOrigin||0);
  const next=RainSim.cross(game,{},()=>{});
  assert.ok(Math.abs(next.p.x+next.p.travelOrigin-world)<.001);
}
