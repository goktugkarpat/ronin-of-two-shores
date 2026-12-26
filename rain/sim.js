/* Rain District: browser-independent game simulation. All times are seconds,
   world units are 1280-wide logical screen pixels, positions are at the feet. */
(() => {
  'use strict';
  const levels = window.RainLevels;
  const {abs, min, max, sin, cos, atan2, PI} = Math;
  const clamp = (x,lo,hi) => min(hi,max(lo,x));
  const approach = (from,to,by) => from + clamp(to-from,-by,by);
  const tick = (n,dt) => max(0,n-dt);
  const unit = (n,fallback=1) => n < 0 ? -1 : n > 0 ? 1 : fallback;
  const RUN = 430, GRAVITY = 2200, JUMP = 864, AIR_JUMP = 790;
  const TIMER_KEYS = ['dashCd','parryCd','flash','invulnerable','coyote','regenWait','grip','comboWindow',
    'inputJump','inputStrike','inputBow','inputHook','inputParry','inputDash'];
  const actors = {
    guard:     { hp:7,  height:140, r:30, speed:123, reach:136, wind:.60, duration:.26, wait:.76 },
    viper:     { hp:6,  height:136, r:27, speed:210, reach:275, wind:.50, duration:.31, wait:.73 },
    hunter:    { hp:5,  height:144, r:28, speed:100, reach:620, wind:.86, duration:.32, wait:1.15 },
    drone:     { hp:4,  height:76,  r:31, speed:112, reach:475, wind:.83, duration:.32, wait:1.12 },
    warden:    { hp:10, height:160, r:34, speed:129, reach:142, wind:.55, duration:.32, wait:.67 },
    shade:     { hp:7,  height:134, r:26, speed:251, reach:298, wind:.45, duration:.36, wait:.62 },
    reaper:    { hp:9,  height:157, r:31, speed:147, reach:302, wind:.67, duration:.46, wait:.75 },
    ronin:     { hp:11, height:150, r:29, speed:203, reach:235, wind:.49, duration:.28, wait:.63 },
    engineer:  { hp:7,  height:146, r:29, speed:118, reach:583, wind:.74, duration:.33, wait:.93 },
    heavy:     { hp:16, height:186, r:47, speed:106, reach:178, wind:.81, duration:.52, wait:.88 },
    collector: { hp:72, height:190, r:45, speed:185, reach:172, wind:.66, duration:.42, wait:.68 },
    ferryman:  { hp:126,height:238, r:60, speed:170, reach:214, wind:.78, duration:.47, wait:.74 }
  };
  // Chapter II. Each combatant has a unique identity but moves on a proven
  // skeleton. Keep the pose role separate from rewards, colliders and hit sounds.
  const roles={};
  function dynasty(kind,role,stats,material){
    roles[kind]=role;
    actors[kind]={...actors[role],...stats};
    surfacesByKind[kind]=material||surfacesByKind[role];
  }
  const combos = [
    {duration:.345, contact:.07125, reach:143, damage:2, push:136, drive:72},
    {duration:.385, contact:.07875, reach:149, damage:2, push:183, drive:104},
    {duration:.500, contact:.166, reach:159, damage:3, push:428, drive:184}
  ];

  // Dash and draw: the body carries straight through its target.
  const passCut={type:'through',duration:.42,contact:.081,reach:154,damage:2,push:120,drive:0,power:.6,last:true,loft:[36,-290]};
  // Named strokes outside the grounded chain. `loft` is the flight given to a
  // light patrol on a clean contact: horizontal and vertical speed.
  const strokes={
    rise:{type:'rise',duration:.46,contact:.112,reach:152,damage:3,push:90,drive:110,power:.7,loft:[64,-800],launch:true},
    air1:{type:'air1',duration:.33,contact:.064,reach:152,damage:2,push:70,drive:0,power:.36},
    air2:{type:'air2',duration:.34,contact:.066,reach:156,damage:2,push:80,drive:0,power:.42},
    air3:{type:'air3',duration:.46,contact:.118,reach:168,damage:3,push:190,drive:0,power:.85,last:true,slam:true},
    plunge:{type:'plunge',duration:.5,contact:.166,reach:159,damage:3,push:240,drive:184,power:.85,last:true,slam:true},
    reply:{type:'reply',duration:.43,contact:.07125,reach:178,damage:3,push:430,drive:270,power:.8,last:true,loft:[470,-250]},
    finisher:{type:'finisher',duration:.62,contact:.098,reach:172,damage:2,push:0,drive:210,power:.5,finisher:true}
  };
  const beats=['cut1','cut2','cut3'],force=[.3,.42,.68];
  const chargeTime=.5;
  function chargedCut(level){
    return {type:'charged',duration:.58,contact:.078,reach:176+58*level,damage:3+Math.round(4*level),push:320+300*level,
      drive:230+170*level,power:.72+.28*level,last:true,charged:true,level,loft:[330+250*level,-230-130*level]};
  }
  // The same surface chooses the strike sound, debris and coat on the blade.
  const surfacesByKind={
    heavy:'machine',engineer:'machine',hunter:'machine',drone:'machine',ferryman:'machine',
    collector:'armor',warden:'armor',guard:'armor',ronin:'armor',
    viper:'flesh',shade:'flesh',reaper:'flesh'
  };
  dynasty('drowned','viper',{hp:8,speed:190,wind:.58,duration:.34},'machine');
  dynasty('palace','warden',{hp:12,wind:.59});
  dynasty('silk','shade',{hp:8,speed:237,wind:.52});
  dynasty('bronze','hunter',{hp:7,wind:.92,wait:1.37},'armor');
  dynasty('peacock','drone',{hp:6,wind:.97,wait:1.35});
  dynasty('sentinel','heavy',{hp:18,speed:84,wind:.90},'armor');
  dynasty('leech','drone',{hp:5,speed:150,reach:404,wind:.81});
  dynasty('railhunter','viper',{hp:10,speed:287,reach:329,duration:.40,wind:.58},'machine');
  dynasty('brute','heavy',{hp:20,wind:.78,speed:136});
  dynasty('duelist','ronin',{hp:13,wind:.53});
  dynasty('mantis','reaper',{hp:12,speed:178,wind:.63},'machine');
  dynasty('immortal','warden',{hp:14,reach:155,speed:161,wind:.54},'machine');
  dynasty('janissary','ferryman',{hp:82,height:215,speed:145,wind:.86,wait:.83},'armor');
  dynasty('cranequeen','collector',{hp:215,height:169,r:34,speed:246,wind:.63,duration:.375,wait:.65},'flesh');
  dynasty('basilisk','ferryman',{hp:205,height:247,wind:.87,wait:.88});
  dynasty('emperor','ferryman',{hp:440,height:253,wind:.85,wait:.74});
  // Street foes with their own body and behaviour register here (newfoes.js).
  // mind.step replaces enemyStep; mind.struck may alter or refuse a wound.
  const minds={};
  function foe(kind,stats,material,mind,role){
    actors[kind]=stats;surfacesByKind[kind]=material;minds[kind]=mind;
    if(role)roles[kind]=role;
  }
  const cutOf=p=>p.passSwing===p.swingId?passCut:p.strokeId===p.swingId?p.stroke:combos[p.combo-1];
  // A captain with a brain of its own (boss1.js, boss2.js) replaces the shared
  // pattern below. Anything it leaves out keeps the ordinary behaviour.
  const brains=window.RainBoss=window.RainBoss||{layers:[]};
  // The downward impulse survives a buffered follow-up until landing.
  // A fresh spring, dodge, guard or second leap cancels that commitment.
  const canopyDive=p=>p.canopy&&p.plungeSwing>p.canopyStart;
  // Fixed vertical origin per street. Keep the lower decks above the prompt
  // strip and draw the ronin, his targets and the street at the same native size.
  const streetOrigin=[144,112,134,144,116,108,72,96,112,110,96,116,106,72,94,108,80,96,82,108,88];
  // A common 6000-unit promenade. The incoming end overlaps the previous
  // street so the camera and the player can change origin in the same tick.
  const length=6000, handoff=1064;
  function recruit(level,index,spot,i){
    const base=actors[spot.kind];
    // Faster pursuits and shorter recovery in the later streets. Keep
    // the tells, active windows and damage identical for learned parries.
    const pressure=spot.kind===level.bossKind?.075:[.095,.125,.155,.165,.18,.20,.215,.15,.155,.16,.165,.18,.19,.20,.15,.16,.17,.18,.175,.19,.20][index];
    const stats={...base,speed:base.speed*(1+pressure),
      wind:base.wind*(spot.kind===level.bossKind?.965:1-.042-.005*min(index,13)),
      wait:base.wait*(spot.elite?.81:1)*(1-pressure)};
    if(spot.elite){stats.hp+=9;stats.height+=14}
    return {...spot, role:roles[spot.kind]||spot.kind, material:surfacesByKind[spot.kind], stats, hp:stats.hp, maxHp:stats.hp, face:-1, phase:1, aim:PI, vx:0,vy:0,
      originX:spot.x, originY:spot.y, seed:i*2.96, action:'idle', progress:0, duration:0, actionTime:0,
      flash:0, push:0, stridePx:0, hitAt:-5, hitCombo:0, hitSource:'', cooldown:spot.entryDelay??.22, attackNumber:0, lastSwing:-1,
      boss:spot.kind===level.bossKind, move:'', range:stats.reach, hit:false, awake:false
    };
  }
  // A fighter called up in the middle of a street (encounters.js).
  const enlist=(s,spot,i)=>recruit(s.level,s.index,spot,i);
  function create(index, upgrades={}, emit=()=>{}, arriving=false) {
    const source = levels[index];
    const level = {...source, pickups:source.pickups.map(p=>({...p}))};
    const first=source.platforms[0];
    if(arriving){
      const apron=Array.from({length:5},(_,i)=>({...first,x:(i-5)*600,w:600}));
      level.platforms=source.platforms.concat(apron);
    }
    if(index%7!==6&&index+1<levels.length){
      const last=source.platforms.at(-1),next=levels[index+1];
      const origin=source.width+length;
      const spans=Array.from({length:10},(_,i)=>({...last,x:source.width+i*600,w:600,kind:i>=6?next.platforms[0].kind:last.kind}));
      level.link={origin,start:source.width,floor:last.y,arrival:next.platforms[0].y};
      level.width=origin;
      level.exit={x:origin-handoff+24,y:last.y};
      level.platforms=level.platforms.concat(spans);
    }
    const power = clamp(upgrades.power|0,0,2);
    const focus = clamp(upgrades.focus|0,0,2);
    const maxHp = 5+clamp(upgrades.heart|0,0,2);
    const maxEnergy = 100+focus*10;
    const p = {
      ...level.spawn, vx:0, vy:0, face:1, aim:0, hp:maxHp, maxHp, energy:maxEnergy, maxEnergy,
      power, focus, riposte:clamp(upgrades.riposte|0,0,2), flow:clamp(upgrades.flow|0,0,2),
      wind:clamp(upgrades.wind|0,0,1), extraDashUsed:false, ground:true, surface:level.platforms[0], coyote:.112, airJump:true, airDash:true,
      action:'idle', actionTime:0, duration:0, progress:0, combo:1, comboWindow:0, chainBonus:0, swingId:0, passSwing:-1, plungeSwing:-1,
      frameLift:streetOrigin[index], baseLift:streetOrigin[index], frameScale:1, stridePx:0, gait:0, stepDir:0, stepAt:0, turnBrake:0,
      landTime:10, landingSpeed:0, jumpTime:10, secondJump:false, roll:1, rollFace:1, rollExit:0,
      deflected:false, braceFace:1, counterAt:-5, counterFace:1, riposteSwing:-1, aerialSwing:-1, aerialHigh:false, riposteUntil:-1,
      hitDir:0, hitAt:-5, contactAt:-5, contactPhase:0, stepCooldown:0,
      contactSwing:-1, contactDistance:180, contactHeight:82, contactMetal:false, sheathing:false, bladeBlood:0, bloodCoat:0, liftScale:1,
      dashCd:0, parryCd:0, flash:0, invulnerable:0, regenWait:0, grip:0, wall:0,
      inputJump:0, inputStrike:0, strikeMode:'', inputDash:0, inputHook:0, inputParry:0, inputBow:0,
      hook:null, canopy:false, canopyStart:-1, safe:{...level.spawn, surface:level.platforms[0]}
    };
    const enemies = level.encounters.map((spot,i)=>recruit(level,index,spot,i));
    const rides=level.crossings.map(b=>({...b,startX:b.x,startY:b.y,
      age:0,vx:0,vy:0,active:false,docked:false,dir:1,ride:true}));
    const bridge=rides.find(b=>b.kind==='bridge');
    if(bridge){bridge.goneUntil=Infinity;bridge.openAt=null}
    const s = {
      arriving, rides, surfaces:level.platforms.concat(rides),
      rails:[],nearRail:null,
      cargo:level.cargo.map(c=>({...c,openAt:null,spent:false})),bridge,
      post:level.manifest?{...level.manifest,open:false,unsealed:-10}:null,
      level, index, emit, p, enemies, shots:[], time:0, done:false, nearHook:null,
      flair:false, slingOrigin:null,
      boss:null, cleared:!level.bossKind, lockX:null, bossLinger:0, finishDelay:0,
      gridPower:level.bossKind&&index!==6?.15:.1, restoreTime:-1
    };
    s.knots=s.cargo.map(c=>({x:c.x,y:c.y,load:c}));
    if(bridge)s.knots.push({x:bridge.switchX,y:bridge.switchY,load:bridge});
    for(const c of s.cargo){
      const guard=enemies.find(e=>abs(e.x-c.x)<128&&abs(e.y-c.baseY)<34&&!e.boss);
      if(guard)guard.sentry=c;
    }
    window.RainParkour?.setup?.(s);
    if(index>=14){s.level.hooks=source.hooks.slice();window.RainFoes3?.setup(s);window.RainMortal?.setup(s)}
    window.RainArena?.setup(s);
    return s;
  }

  function action(a,name,duration=0) {
    a.action=name; a.duration=duration; a.actionTime=0; a.progress=0;
    if(a.backstepPx){a.backstepPx=0;a.backstep=0}
  }
  function advance(a,dt) {
    a.actionTime+=dt;
    if(!a.duration)return;
    a.progress=min(1,a.actionTime/a.duration);
    // The added time belongs to the recovery, not input latency. Keep the
    // original first impact instant, then let the blade complete its return.
    if(a.action==='attack'&&a.swingId){
      const hit=cutOf(a).contact;
      a.progress=a.actionTime<hit?.275*a.actionTime/hit:
        .275+.725*min(1,(a.actionTime-hit)/(a.duration-hit));
    }
    // Compress the first portion of the follow-through on real blade contact.
    // The clock, movement, input windows and total combo duration never stop.
    if(a.action==='attack'&&a.swingId&&a.contactSwing===a.swingId){
      const f=a.progress, u=clamp((f-a.contactPhase)/(1-a.contactPhase),0,1);
      const weight=a.combo===3?.92:a.combo===2?.8:.64;
      a.progress=f-(1-a.contactPhase)*weight*u*(1-u)**3;
    }
  }
  function points(a) {return {x:a.x, y:a.y, face:a.face}}
  // One optional signature move per street. The normal token ledger also
  // remembers the street ID on retries, independently of patrol rewards.
  const signatures=['chain','canopy','chain','seal','glass','skycut','echo','chain','canopy','slide','slide','chain','skycut','echo','ram','unpick','salvo','live','record','pipes','spare'];
  function flair(s,kind){
    if(s.flair||s.p.hp<=0||signatures[s.index]!==kind)return;
    s.flair=true;
    s.emit('coin',{id:s.level.id+'-flair',flair:kind,amount:1,x:s.p.x,y:s.p.y-105});
  }
  function trick(s,kind,x,y,face,count=0) {
    s.emit('trick',{kind,x,y,face,count});
    if(['chain','skycut','slide'].includes(kind)||(kind==='canopy'||kind==='glass')&&count)flair(s,kind);
  }
  const prompts={
    spring:{action:'jump',text:'Spring, then dive'},
    canopy:{action:'dive',text:'Dive onto a guard'},
    sentry:{action:'parry',text:'Parry his counter'},
    seal:{action:'parry',text:'Parry his seal',ready:false},
    cascade:{action:'attack',text:'Shatter the row'},
    lift:{action:'jump',text:'Leap from the rising platform'},
    sling:{action:'jump',text:'Leap to the next pallet'},
    stopEcho:{action:'parry',text:'Parry the first wave',ready:false},
    echo:{action:'jump',text:'Jump the echo'}
  };
  const sealNow={...prompts.seal,ready:true},waveNow={...prompts.stopEcho,ready:true};
  const guardLead=.25, guardPace=.21, groundAccel=3600;
  function guardDrift(p,dir){
    // The prompt must still work when a runner brakes on the button.
    // Approaching, use stopping distance under the normal ground step.
    // Retreating, allow for continuing to back away at the guard pace.
    if(!p.ground||!p.vx)return 0;
    const v=p.vx*dir;
    if(v<0)return v*max(0,-v-groundAccel/120)/(2*groundAccel);
    const pace=RUN*guardPace;
    return pace*guardLead+max(0,v-pace)**2/(2*groundAccel);
  }
  // Leave enough time to read the move, then cue the approach to impact.
  // A bolt may take another second to arrive, or spawn at the player's feet.
  function guardTime(s,e,seal,preparing){
    const p=s.p;
    if(preparing&&e.move===(seal?'volley':'slam')){
      const contact=(e.action==='windup'?e.duration:0)-e.actionTime+.28*e.stats.duration;
      const gap=(p.x-e.x)*e.face;
      if(seal){
        if(gap< -6&&(e.action==='attack'||e.progress>=.63))return Infinity;
        return contact+max(0,gap-70+guardDrift(p,e.face))/410;
      }
      const d=abs(gap-98)+guardDrift(p,e.face*unit(gap-98));
      return contact+(d<=64?0:(d-44)/(342+34*e.phase));
    }
    let soon=Infinity;
    for(const q of s.shots){
      if(q.source!==e||q.friendly||!q.vx)continue;
      // The first wave can still be approaching a distant player
      // after its rebound has already left the point of impact.
      if(seal?q.kind!=='bolt':q.kind!=='wave'||!q.echo||q.echo.guarded)continue;
      const front=(p.x-q.x)/q.vx;
      if(front<0)continue;
      const drift=guardDrift(p,unit(q.vx));
      const t=max(0,front+(drift-30-q.r)/abs(q.vx));
      if(seal){
        // A fan can leave several spent bolts below a jumping player.
        // Do not flash the prompt again as those pass harmlessly by.
        const feet=min(e.y,p.y+p.vy*t+GRAVITY*.5*t*t*(p.vy<0?p.liftScale:1));
        const dy=q.y+q.vy*t-feet;
        if(dy< -130-q.r||dy>q.r)continue;
      }
      soon=min(soon,t);
    }
    return soon;
  }
  const reboundSpeed=365;
  function echoApproaching(s,e){
    if(!s.p.ground)return false;
    // A normal jump clears a whole wave if made about half a second
    // before arrival. Jumping at the distant flash can land on it.
    const lead=.49,x=s.p.x;
    if(e.echo){
      const travel=max(0,abs(x-e.echo.x)-44)/reboundSpeed;
      if(e.echo.at-s.time+travel<=lead)return true;
    }
    return s.shots.some(q=>q.rebound&&q.source===e&&!q.friendly&&
      (x-q.x)*q.vx>0&&abs(x-q.x)<=44+lead*reboundSpeed);
  }
  // Only surface the local opportunity while it is available. The main
  // HUD still prioritises ropes, bells and the dispatch lantern.
  function trickHint(s){
    const p=s.p,b=p.surface;
    if(p.hp<=0||p.action==='hurt'||p.action==='dash'||p.hook)return null;
    // Not every awning has a patrol beneath it. The long market gap
    // needs a midair dash there, never an invitation to dive into it.
    if(!s.flair&&(b?.kind==='awning'||p.canopy)&&s.enemies.some(e=>
       e.hp>0&&e.role!=='drone'&&e.y>p.y+20&&(e.x-p.x)*p.face>=-185&&(e.x-p.x)*p.face<425)){
      if(b?.kind==='awning')return prompts.spring;
      if(!p.ground&&!p.duration&&!canopyDive(p))return prompts.canopy;
    }
    if(s.enemies.some(e=>e.watch&&e.hp>0&&abs(p.x-e.x)<380))return prompts.sentry;
    if(b?.linked&&b.stress&&s.rides.some(a=>a.linked&&(a.x-b.x)*p.face>0&&!a.stress&&!a.goneUntil&&!a.chainAt))
      return prompts.cascade;
    if(b?.lift&&b.vy<-20)return prompts.lift;
    if(s.boss?.hp>0){
      const e=s.boss,preparing=e.action==='windup'||e.action==='attack'&&!e.launched;
      const cue=brains[e.kind]?.hint?.(s,e);if(cue!==undefined)return cue; // undefined: ordinary cue below
      // The useful moment to parry is after release. Wait until the
      // projectile actually passes before switching to a jump warning.
      if(e.rite&&e.rite.hit==null&&s.time-e.rite.at<=e.rite.limit)return e.rite.prompt;
      const seal=e.role==='collector';
      if(seal||e.phase>=2||e.kind==='emperor'){
        if(p.action==='parry'&&p.deflected)return null;
        const until=guardTime(s,e,seal,preparing);
        if(until<Infinity){
          // The guard lasts 265ms. Keep the earlier tell visible but
          // light the key only once an immediate press can catch it.
          const ready=until<=guardLead&&(!p.parryCd||p.action==='parry'&&s.trick?.ready===true);
          return seal?(ready?sealNow:prompts.seal):(ready?waveNow:prompts.stopEcho);
        }
        if(!seal&&echoApproaching(s,e))return prompts.echo;
      }
    }
    if(p.face>0)for(const h of s.level.approaches){
      // The springboard follows another jump. Asking for a dash on the
      // inbound arc would spend it before the longer outbound crossing.
      if(h.boardFirst&&!p.ground&&p.safe.x<h.x)continue;
      if(h.action==='dash'&&(p.dashCd||!p.airDash))continue;
      if(p.x>=h.x&&p.x<h.until&&p.y<h.y+70)return h;
    }
    return null;
  }
  function shot(s,x,y,angle,speed,friendly,source,damage=1,kind='bolt',rebound=false) {
    s.shots.push({x,y,vx:cos(angle)*speed,vy:sin(angle)*speed,friendly,source,
      damage,kind,life:friendly?1.22:2.8,r:kind==='wave'?14:8,
      echo:kind==='wave'?source.echo:null,rebound});
  }
  function take(s,amount,id,x,y) {
    s.emit('coin',{x,y,amount,id});
  }
  function heal(s,x,y) {
    const p=s.p;
    if(p.hp>=p.maxHp) return false;
    p.hp++;
    s.emit('heal',{x,y,amount:1});
    return true;
  }
  function reward(s,e) {
    const amount=e.boss?5:e.elite?2:1;
    take(s,amount,e.id,e.x,e.y-50);
    s.emit('break',{...points(e),kind:e.kind,boss:e.boss});
    if(e.boss){
      e.trap=null;
      const farewell=brains[e.kind];
      s.cleared=true; s.clearedAt=s.time; s.finishDelay=farewell?.farewell||(s.index===6?3.5:2.4); s.bossLinger=farewell?.linger||.62;
      if(s.index===6)s.restoreTime=0;
      s.shots.length=0;
      s.emit('victory',{...points(e),kind:e.kind});
    }
  }
  // An exposed posture is a short, optional way to break a committed
  // attack. Tie the bonus to the technique actually begun, never combo #3.
  function opening(e){
    if(e.hp<=0||e.shiftTo!=null||e.action!=='windup'||e.progress<.12)return '';
    if(e.boss&&brains[e.kind]?.opening)return brains[e.kind].opening(e);
    if(e.finish&&e.move==='slash')return e.finish.opener;
    if(e.move==='rush'||e.move==='lunge'||e.move==='chain')return 'pass';
    if(e.move==='slam'||e.role==='guard'||e.role==='warden')return 'crown';
    if(e.role==='ronin'||e.role==='drone'||(e.role==='reaper'&&e.setFeet))return 'air';
    if(e.move==='shot'||e.move==='volley')return 'pass';
    return '';
  }
  // The enamel joint, visor and exposed pressure chamber are intended
  // targets for free aim. Auto aim still reaches the body on a moving deck.
  function weakPoint(e){
    if(e.hp<=0||e.shiftTo!=null||(e.boss&&!e.awake)||
       (e.action!=='windup'&&e.action!=='run'&&e.action!=='idle'))return null;
    if(e.kind==='drowned'&&e.ventAt==null)return .65;
    if(e.role==='warden')return .90;
    if(e.role==='drone')return .58;
    if(e.role==='heavy')return .64;
    if(e.role==='engineer'&&e.patient)return .69;
    if(e.boss&&brains[e.kind]?.weak!=null)return brains[e.kind].weak;
    if(e.action!=='windup'||e.progress<.25)return null;
    if(e.boss)return e.kind==='basilisk'?.79:.68;
    if(e.move==='chain'||e.move==='shot')return .73;
    return null;
  }
  function disrupt(s,e,span){
    if(e.hp<=0||e.shiftTo!=null)return;
    e.crackAt=s.time;e.guardUntil=s.time+span+.35;
    e.vx=0;e.echo=null;
    if(e.trap&&!e.trap.spent)e.trap=null;
    action(e,'stunned',span);
  }
  // A reflected industrial bolt grounds nearby machinery. A returning arrow
  // or a pressure wave must never cascade through the same group twice.
  function discharge(s,e){
    e.dischargeAt=s.time;
    const reach=e.kind==='drowned'?510:335;
    for(const ally of s.enemies){
      if(ally===e||ally.hp<=0||ally.boss||surfacesByKind[ally.kind]!=='machine')continue;
      if((ally.x-e.x)**2+(ally.y-e.y)**2>reach*reach)continue;
      ally.arcFrom={x:e.x,y:e.y-e.stats.height*.58,at:s.time};
      disrupt(s,ally,.88);
    }
  }
  // ---------- Bodies in flight ----------
  // A heavy contact hands a patrol to these few lines until it stands again.
  // Captains keep their feet. Weight, elites and a long juggle shorten the arc.
  const FALL=1750;
  const canFling=e=>!e.boss&&e.shiftTo==null&&!e.stats.anchored&&minds[e.kind]?.fling!==false;
  const bulk=e=>e.role==='heavy'?.46:e.elite?.72:1;
  function fling(s,e,vx,vy,slam=false){
    const k=bulk(e),n=e.juggle||0;
    e.fling={vx:vx*k,vy:vy<0?vy*k*max(.42,1-.1*n):vy,slam,at:s.time,from:e.y};
    e.juggle=n+1;
    e.vx=0;e.push=0;e.trap=null;e.echo=null;e.sentry=null;e.plantBy=0;e.setFeet=false;
    e.backstepPx=0;e.backstep=0;e.leakAt=-9;
    if(e.hp>0)action(e,'launch',max(.3,2*abs(min(0,e.fling.vy))/FALL+.12));
  }
  // Solid street furniture beside a flying body: a facade, a tower, a curtain.
  function backstop(s,e,prevX){
    const r=min(24,e.stats.r*.7),f=e.fling,dir=unit(f.vx);
    if(s.arena&&e.fight===s.arena.n){
      if(prevX>=s.arena.x0+r&&e.x<s.arena.x0+r)return s.arena.x0+r;
      if(prevX<=s.arena.x1-r&&e.x>s.arena.x1-r)return s.arena.x1-r;
    }
    if(s.lockX!=null){
      if(e.x<s.lockX+r)return s.lockX+r;
      if(e.x>s.lockX+1280-r)return s.lockX+1280-r;
    }
    for(const b of s.surfaces){
      if(b.thin||b.ride||b.goneUntil||b===e.surface||b.slope||b.dome)continue;
      const top=b.y,foot=b.solid?b.y+b.solid:Infinity;
      if(e.y<top+26||e.y-e.stats.height*.6>foot)continue;
      const face=dir>0?b.x-r:b.x+b.w+r;
      if((prevX-face)*dir<=1&&(e.x-face)*dir>0)return face;
    }
    return null;
  }
  function crash(s,e,power,wall){
    s.emit('crash',{x:e.x+(wall?unit(e.hitDir)*e.stats.r*.6:0),y:wall?e.y-e.stats.height*.5:e.y,face:unit(e.hitDir||1),
      kind:e.kind,power,wall,surface:e.surface.kind});
  }
  // Neighbours caught by a falling body or by the blade point in the deck.
  function tremor(s,x,y,radius,amount,dir,power,skip){
    let count=0;
    for(const o of s.enemies){
      if(o===skip||o.hp<=0||o.hidden||o.boss&&!o.awake||o.fling||o.role==='drone'||o.lastSwing===s.p.swingId)continue;
      if(abs(o.x-x)>radius+o.stats.r||abs(o.y-y)>46)continue;
      o.lastSwing=s.p.swingId;count++;
      const side=unit(o.x-x,dir);
      wound(s,o,amount,side,210,'blade',{type:'quake',power,loft:power>.6?[150,-300]:null,angle:-PI/2});
    }
    return count;
  }
  function flungStep(s,e,dt){
    const f=e.fling,a=e.stats,floating=e.role==='drone';
    if(!f){
      if(e.hp<=0||e.action!=='down'&&e.action!=='rise'&&e.action!=='wall')return false;
      e.flash=tick(e.flash,dt);e.cooldown=tick(e.cooldown,dt);
      advance(e,dt);
      e.push=approach(e.push,0,dt*1150);
      e.x=clamp(e.x+e.push*dt,e.surface.x+min(a.r,20),e.surface.x+e.surface.w-min(a.r,20));
      if(e.surface.slope||e.surface.dome)e.y=window.RainParkour?.deckY?.(e.surface,e.x)??e.y;
      if(e.progress>=1){
        if(e.action!=='rise')action(e,'rise',e.role==='heavy'?.64:.44);
        else{
          if(floating)e.lag=e.y-e.originY;
          e.juggle=0;e.finished=false;e.vy=0;e.cooldown=max(e.cooldown,.2);
          e.guardUntil=max(e.guardUntil||0,s.time+.5);
          action(e,'idle');
        }
      }
      return true;
    }
    e.flash=tick(e.flash,dt);e.cooldown=tick(e.cooldown,dt);
    advance(e,dt);
    const prevX=e.x,prevY=e.y;
    f.vy=min(1500,f.vy+FALL*dt);
    e.x+=f.vx*dt;e.y+=f.vy*dt;e.vy=f.vy;e.vx=0;
    const stop=f.vx?backstop(s,e,prevX):null;
    if(stop!=null){
      const speed=abs(f.vx);
      e.x=stop;f.vx=0;
      if(speed>190&&!f.wall){
        f.wall=true;f.vy=max(f.vy*.2,40);
        const power=clamp(speed/620,.35,1);
        crash(s,e,power,true);
        if(e.hp>0){
          wound(s,e,2,unit(e.hitDir),0,'blade',{type:'crash',power,settle:true});
          if(e.hp>0)action(e,'wall',.5);
        }
        if(e.hp<=0)window.RainFall?.rebound?.(e);
        if(e.removed)return true;
      }
    }
    // Elites and sentries belong to their post. Others can be cut clean off
    // the roof.
    const own=e.surface,r=min(a.r,24);
    if(e.elite||e.patrol){
      const x=clamp(e.x,own.x+r,own.x+own.w-r);
      if(x!==e.x){e.x=x;f.vx=0}
    }
    let floor=null,fy=Infinity;
    if(f.vy>=0)for(const b of s.surfaces){
      if(b.goneUntil||e.x<b.x-8||e.x>b.x+b.w+8||b.ride&&b!==own)continue;
      const y=window.RainParkour?.deckY?.(b,e.x)??b.y;
      const before=b===own&&(b.slope||b.dome)?y:b.ride?b.prevY??y:y;
      if(prevY<=before+3&&e.y>=y&&y<fy){floor=b;fy=y}
    }
    if(!floor){
      if(e.y>max(f.from,own.y)+640||e.y>930){
        // Off the roof and out of the picture.
        e.fling=null;e.removed=true;
        if(e.hp>0){e.hp=0;e.fell=true;reward(s,e)}
      }
      return true;
    }
    const speed=f.vy;
    e.y=fy;e.surface=floor;
    if(!floating)e.originY=fy;
    const power=clamp(speed/1150,.2,1);
    if(speed>240)crash(s,e,f.slam?max(.85,power):power,false);
    if(f.slam){
      f.slam=false;
      const alive=e.hp>0;
      if(alive)wound(s,e,2,unit(e.hitDir),0,'blade',{type:'crash',power:.85,settle:true});
      tremor(s,e.x,e.y,120,1,unit(e.hitDir),.45,e);
      f.vy=-330*bulk(e);f.vx*=.45;f.from=e.y;f.bounced=true;
      if(e.hp<=0)window.RainFall?.rebound?.(e);
      return true;
    }
    if(!f.bounced&&speed>520){
      f.bounced=true;f.vy=-speed*.24;f.vx*=.55;f.from=e.y;
      if(e.hp<=0)window.RainFall?.rebound?.(e);
      return true;
    }
    if(e.hp<=0&&!e.boss)window.RainFall?.land(e);
    e.push=f.vx*.62;e.fling=null;e.vy=0;
    if(e.hp>0){
      action(e,'down',.3+.22*power);
      e.cooldown=max(e.cooldown,.3);
    }
    return true;
  }
  // The body's answer to one blow. Returns true when flight replaces a flinch.
  function react(s,e,dir,blow,source){
    if(!canFling(e)){return false}
    if(e.fling){
      if(blow.settle)return true;
      const f=e.fling;
      if(blow.slam){f.vy=1180;f.vx=dir*90;f.slam=true;f.bounced=false;f.from=e.y;e.juggle=(e.juggle||0)+1;action(e,'launch',.4);return true}
      if(blow.loft){fling(s,e,dir*blow.loft[0],blow.loft[1]);return true}
      // Each further stroke holds a light body up for one more beat.
      const n=e.juggle=(e.juggle||0)+1;
      f.vy=min(f.vy,source==='bow'?-210:-300*max(.35,1-.07*n)*(.55+.45*bulk(e)));
      f.vx=dir*(source==='bow'?120:46);f.wall=false;f.slam=false;f.bounced=false;
      action(e,'launch',.42);
      return true;
    }
    if(blow.settle)return true;
    const heavy=e.role==='heavy',steady=heavy&&e.action!=='stunned';
    if(blow.loft&&(!steady||blow.power>=.9)){fling(s,e,dir*blow.loft[0],blow.loft[1]);return true}
    if(blow.slam&&e.y<e.surface.y-26){fling(s,e,dir*90,1180,true);return true}
    if(blow.slam&&!steady){fling(s,e,dir*250,-240);return true}
    if(blow.type==='cut3'&&!heavy&&!e.elite&&e.action!=='stunned'){fling(s,e,dir*330,-270);return true}
    return false;
  }
  const defaults={parry:{type:'parry',power:.5},bow:{type:'arrow',power:.32},blade:{type:'cut1',power:.35}};
  function wound(s,e,amount,dir,push,source,blow) {
    if(e.hp<=0) return;
    blow=blow||defaults[source]||defaults.blade;
    const mind=minds[e.kind];
    if(mind?.struck&&!(amount=mind.struck(s,e,amount,dir,push,source)))return;
    const p=s.p, brain=e.boss&&brains[e.kind];
    if(brain?.armor){amount=brain.armor(s,e,amount,dir,source);if(amount==null)return}
    const stagger=source==='parry';
    if(stagger&&e.trap&&!e.trap.spent&&e.kind!=='emperor')e.trap=null;
    const combo=p.combo;
    const precise=source==='bow'&&e.pin?.precise;
    if(source==='blade'&&e.openBack>s.time&&dir===e.face){
      amount+=e.boss?5:3;e.openBack=0;e.crackAt=s.time;
      e.guardUntil=s.time+1.3;
    }
    const posture=source==='blade'?opening(e):'';
    const broken=posture&&(posture==='crown'?(p.crownSwing===p.swingId||p.plungeSwing===p.swingId):
      posture==='air'?p.aerialSwing===p.swingId:p.passSwing===p.swingId);
    // A frontal guard has a visible recharge. A plunge, a counter or a
    // finishing swing bypasses it. The duellist answers a light cut in kind.
    const duel=e.role==='ronin'&&source==='blade';
    if((e.role==='warden'||duel)&&!stagger&&!broken&&!precise&&dir===-e.face&&
       s.time>=(e.guardUntil||0)&&e.action!=='stunned'&&e.action!=='recover'&&
       e.action!=='hurt'&&e.action!=='attack'&&!(source==='blade'&&(combo===3||p.riposteSwing===p.swingId||!p.ground))){
      e.guardAt=s.time;
      e.guardUntil=s.time+(e.elite?1.85:2.6);
      e.pin=null;
      s.emit('guard',{...points(e),kind:e.kind,blocked:true,height:e.stats.height});
      if(duel){
        e.move='slash';e.range=144;e.attackNumber++;e.vx=0;
        // The answer never lands on the same beat as another patrol's
        // blow: hold the tell until 0.26 s after a blade already raised.
        let tell=.32;
        for(const o of s.enemies){
          if(o===e||o.boss||o.hp<=0||o.action!=='windup'||o.move==='shot')continue;
          const left=o.duration-o.actionTime;
          if(abs(tell-left)<.26)tell=left+.26;
        }
        action(e,'windup',tell);
        s.emit('windup',{...points(e),kind:e.kind,move:e.move});
      }
      return;
    }
    if(precise){
      amount+=e.boss?3:2;e.guardUntil=s.time+1.5;
      s.emit('guard',{...points(e),kind:e.kind,puncture:true,height:e.stats.height});
      if(e.role==='engineer'||e.role==='drone')discharge(s,e);
    }
    if(broken){
      e.crackAt=s.time;e.guardUntil=s.time+1.42;
      p.energy=min(p.maxEnergy,p.energy+12);
      amount+=e.boss?4:2;
      e.trap=null;
      s.emit('guard',{...points(e),kind:e.kind,broken:posture,height:e.stats.height});
    }
    // A diver's pressure vessel has one charge. A first interruption
    // springs the valve, a second hit releases it. Cut the strap from
    // behind, pass through, deflect or aim at the tank for an instant vent.
    const tank=e.kind==='drowned'&&e.ventAt==null;
    const leak=tank&&s.time<(e.leakAt??-1)+.68;
    if(tank&&(stagger||broken||precise||leak||dir===e.face)){
      e.ventAt=s.time;e.ventFace=e.face;
      discharge(s,e);
    }
    // A counter shatters a gold heart before it can restart. Other lethal
    // blows leave its bearer re-forming, defenceless and open to a finisher.
    const restart=e.kind==='immortal'&&!e.restarted&&amount>=e.hp&&!stagger;
    if(brain?.limit&&!(amount=brain.limit(s,e,amount,dir,source)))return;
    amount=min(e.hp,amount);
    e.hpBefore=e.hp;
    e.hp-=amount;
    if(restart){e.restarted=true;e.relitAt=s.time;e.hp=4;}
    e.flash=.098;
    if(source==='blade'&&!p.ground)window.RainParkour?.refresh(s,e.x,e.y-e.stats.height*.5,'foe',!!(e.hover||e.fling||e.role==='drone'));
    e.hitDir=dir;e.hitPower=push;
    e.hitCombo=source==='blade'?combo:0;e.hitAt=s.time;e.hitSource=source;
    e.hitCrossCut=source==='blade'&&!!p.crossCut;
    e.hitRiposte=source==='blade'&&p.riposteSwing===p.swingId;
    e.hitPassCut=source==='blade'&&p.passSwing===p.swingId;
    e.hitPlunge=source==='blade'&&p.plungeSwing===p.swingId;
    e.hitAir=source==='blade'&&p.aerialSwing===p.swingId;
    e.hitHigh=e.hitAir&&p.aerialHigh;
    e.push=dir*push*(e.boss?.30:e.role==='heavy'?.38:e.elite?.6:1);
    e.hitZone=blow.zone||'';e.blow=blow;
    const flown=!restart&&(e.hp<=0?canFling(e)&&(blow.loft||blow.slam||e.fling||blow.power>=.6):!brain&&!precise&&!broken||blow.launch)&&!e.boss;
    s.emit('hit',{power:clamp(blow.power*(e.hp<=0?1.15:1),0,1),stroke:blow.type,move:blow.type,last:!!blow.last,charged:!!blow.charged,perfect:!!blow.perfect,
      finisher:!!blow.finisher,launch:!!(blow.loft&&canFling(e)),slam:!!blow.slam,juggle:e.juggle||0,swing:p.swingId,
      angle:blow.angle??(source==='blade'?(dir>0?0:PI):atan2(-.1,dir)),height:blow.height||'mid',vx:dir*(blow.loft?.[0]??push),vy:blow.loft?.[1]??(blow.slam?1180:0),
      material:surfacesByKind[e.kind],crossCut:e.hitCrossCut,broken,precise,restart,
      riposte:e.hitRiposte,passCut:e.hitPassCut,plunge:e.hitPlunge,air:e.hitAir,x:e.x+(source==='bow'&&e.pin?e.pin.x:0),y:e.y+(source==='bow'&&e.pin?e.pin.y:-e.stats.height*.55),face:dir,kind:e.kind,amount,source,combo,lethal:e.hp<=0,boss:e.boss});
    if(restart){
      action(e,'stunned',1.04);e.vx=0;
      e.guardUntil=s.time+1.3;
      return;
    }
    if(e.hp<=0){
      e.vx=0;
      const airborne=!!e.fling;
      action(e,'dead',brain?.deathTime||(e.boss?.79:1.25));
      // The last blow is the one that carries the body away.
      if(flown&&!blow.settle){
        const loft=blow.loft||(blow.slam?[120,airborne||e.y<e.surface.y-26?1180:-230]:airborne?[150,-260]:[blow.type==='cut3'?360:240,-250]);
        fling(s,e,dir*loft[0],loft[1],!!blow.slam&&loft[1]>0);
      }
      if(!e.boss)window.RainFall?.start(s,e);
      reward(s,e);
      return;
    }
    if(brain?.phases){
      if(e.hp<=e.maxHp*(brain.phases[e.phase-1]??-1)){
        e.phase++;e.trap=null;e.echo=null;e.rite=null;
        s.emit('phase',{...points(e),kind:e.kind,phase:e.phase,height:e.stats.height,power:1});
        brain.phase(s,e,e.phase);
      }else brain.struck?.(s,e,source,{broken,precise,stagger,dir,amount});
      return;
    }
    const phase=e.hp<=e.maxHp*.333?3:e.hp<=e.maxHp*.67?2:1;
    if(e.boss && phase>e.phase){
      e.trap=null;
      e.phase=phase;
      if(e.kind==='emperor'){
        // Shedding the throne exposes a smaller and faster swordsman.
        e.oldHeight=e.stats.height;e.oldRadius=e.stats.r;
        Object.assign(e.stats,phase===2?{wind:.755,speed:227}:
          {wind:.69,speed:278,duration:.388,wait:.54});
      }
      e.echo=null;
      // Yield ground at each phase, then lead with a ranged counter. The
      // dropped heart sits in reach of either build but still needs a detour.
      const dir=s.p.x<e.surface.x+640?1:-1;
      e.shiftTo=e.surface.x+(dir>0?1110:170);
      // A heavy gunner sets his mortar down within a bow shot. He can
      // retreat or cross the player, but cannot skate across a whole arena.
      if(e.kind==='janissary')e.shiftTo=s.p.x+dir*335;
      if(e.kind==='basilisk')e.shiftTo=s.p.x+dir*351;
      e.shiftFrom=e.x;
      castRite(s,e,dir);
      e.attackNumber=1;
      e.cooldown=0;
      e.move='';e.finish=null;e.yielding=null;
      e.hit=true;
      action(e,'run',.66);
      if(phase===3)s.level.pickups.push({kind:'heart',x:e.surface.x+(dir>0?95:1185),y:e.surface.y-54,
        id:e.id+'-phase-'+phase,taken:false});
      s.emit('phase',{...points(e),kind:e.kind,phase,height:e.stats.height});
      return;
    }
    if(flown&&react(s,e,dir,blow,source))return;
    if(blow.settle)return;
    if(tank&&e.ventAt===s.time&&!precise&&!broken&&!stagger){
      disrupt(s,e,.61);return;
    }
    if(precise&&e.shiftTo==null){disrupt(s,e,e.boss?.5:.79);return}
    if(broken&&e.shiftTo==null){
      action(e,'stunned',e.boss?.64:.92);
      e.vx=0;e.cooldown=.35;return;
    }
    if(e.action==='stunned'&&(!stagger||e.duration-e.actionTime>.64))return;
    // A shield or paired hook can steady its next warning after being
    // interrupted. All hits still deal full damage. A heavy stroke, rear
    // attack or successful opening always breaks through.
    const warning=e.action==='windup';
    const brace=warning&&e.setFeet;
    const force=stagger||e.hitCombo===3||e.hitRiposte||e.hitPlunge||dir===e.face;
    if(brace&&!force){e.push=0;return}
    const commit=e.role==='heavy'?.12:e.elite?.35:e.role==='shade'?.41:.58;
    if(e.shiftTo==null && (stagger||brace||(!e.boss&&!(e.action==='attack'||(warning&&e.progress>commit))))) {
      if(warning&&!brace&&!force&&(e.role==='reaper'||e.role==='warden'))e.plantBy=s.time+.92;
      else if(force)e.plantBy=0;
      const hiss=tank&&e.ventAt==null&&warning;
      if(hiss)e.leakAt=s.time;
      action(e,'hurt',stagger?.64:hiss?.41:e.hitCombo===3||blow.power>=.6?.36:e.hitCombo===2?.25:.2);
      e.vx=0;
      e.cooldown=max(e.cooldown,stagger?.35:.15);
    }
  }
  // A retreat still braces towards the incoming hit. This is a pose
  // choice on button-down only. Never steer, turn mid-guard, or change
  // the facing used by the player's next command.
  function braceSide(s){
    const p=s.p;
    let soon=p.duration,side=p.face;
    for(const q of s.shots){
      if(q.friendly||!q.vx)continue;
      const front=(p.x-q.x)/q.vx;
      const t=max(0,front-(30+q.r)/abs(q.vx)),dy=q.y+q.vy*t-p.y;
      if(front<0||t>soon||dy< -130-q.r||dy>q.r)continue;
      soon=t;side=unit(-q.vx);
    }
    for(const e of s.enemies){
      if(e.hp<=0||e.action!=='windup'&&!(e.action==='attack'&&!e.hit))continue;
      const release=(e.move==='slam'||e.move==='volley')?.28:.18;
      const wait=e.action==='windup'?e.duration-e.actionTime:-e.actionTime;
      const ranged=e.move==='shot'||e.move==='volley',d=(p.x-e.x)*e.face;
      if(ranged&&e.action==='attack'&&e.launched)continue;
      const t=max(0,wait+release*e.stats.duration)+(ranged?max(0,d-70)/410:0);
      if(t>soon||d< -12||d>e.range+20||abs(p.y-e.y)>e.stats.height)continue;
      soon=t;side=unit(e.x-p.x,p.face);
    }
    return side;
  }
  function counter(s,source,side) {
    const p=s.p;
    // A single guard can turn several projectiles from the same slam.
    // Each returns independently. Feedback and recovery belong to the guard.
    if(p.deflected)return;
    p.deflected=true;
    p.counterAt=s.time;p.counterFace=side;
    // A guard raised on the very last beat answers harder and stays open longer.
    const perfect=p.action==='parry'&&p.actionTime<=.1;
    p.perfectAt=perfect?s.time:-9;
    p.riposteUntil=s.time+(perfect?.9:.65);
    if(p.inputStrike)p.inputStrike=max(p.inputStrike,p.duration-p.actionTime+.04);
    p.energy=min(p.maxEnergy,p.energy+28+p.flow*10+(perfect?14:0));
    p.invulnerable=max(p.invulnerable,.32);
    p.dashCd=0; p.parryCd=.14;
    s.emit('parry',{x:p.x+side*51, y:p.y-90, face:side, kind:source?.kind, perfect, power:perfect?1:.55});
  }
  function hurt(s,dir) {
    const p=s.p;
    if(p.hp<=0 || p.invulnerable>0 || p.hook || p.action==='dash') return;
    if(window.RainLanterns?.guard(s,dir))return;
    p.hp--; p.flash=.14;p.hitAt=s.time;p.hitDir=dir;
    p.invulnerable=1.2;
    p.vx=dir*285; p.vy=-238; p.ground=false; p.surface=null;p.liftScale=1;
    p.comboWindow=0;p.riposteUntil=-1;p.canopy=false;s.slingOrigin=null;p.park=null;p.pose='';p.flung=0;
    p.inputStrike=0; p.inputBow=0;
    s.emit('hurt',{x:p.x, y:p.y-84, face:dir, amount:1, lethal:!p.hp});
    action(p,p.hp?'hurt':'dead',p.hp?.185:.8);
  }
  const nearestHook=(s,dir)=>window.RainParkour.anchorFor(s,dir);
  // The cord of light also catches people. A light foe is snatched off his
  // feet into the blade's reach; anyone too heavy to move pulls the ronin in.
  function tetherFoe(s,dir){
    const p=s.p;
    if(p.hook||p.action==='hurt'||s.time<(p.foeCordAt||0))return null;
    let found=null,best=Infinity;
    for(const e of s.enemies){
      if(e.hp<=0||e.hidden||e.shiftTo!=null||e.boss&&!e.awake)continue;
      const dx=(e.x-p.x)*dir,dy=e.y-p.y;
      if(dx<135||dx>500||abs(dy)>(e.role==='drone'||e.fling?330:210)||dy>70&&p.ground)continue;
      const d=dx+abs(dy)*.8+(e.fling?-90:0);
      if(d<best){best=d;found=e}
    }
    return found;
  }
  const yields=e=>canFling(e)&&e.role!=='heavy'&&e.role!=='drone'&&!e.elite;
  function castAt(s,e,dir){
    const p=s.p,light=yields(e),X=e.x,Y=e.y-e.stats.height*.55,d=Math.hypot(X-p.x,Y-p.y+84);
    const slack=.055,pull=light?.17:clamp(d/1700,.13,.27);
    p.hook={tether:true,foe:e,light,x:X,y:Y,skin:'foe',anchor:{x:X,y:Y,skin:'foe'},dir,t:0,u:0,slack,pull,sx:p.x,sy:p.y};
    p.face=dir;p.inputHook=0;p.inputStrike=0;p.strikeMode='';p.foeCordAt=s.time+.55;p.sheathing=false;p.canopy=false;
    s.nearHook=null;s.nearFoe=null;
    if(light)p.vx*=.25;
    else{
      p.ground=false;p.surface=null;p.coyote=0;p.wall=0;p.drift=0;p.park=null;p.pose='';p.flung=0;p.grip=0;p.vy=0;
      p.airJump=true;p.airDash=true;p.extraDashUsed=false;p.dashCd=0;
    }
    action(p,'grapple',slack+pull);
    s.emit('tether',{x:p.x,y:p.y,face:dir,targetX:X,targetY:Y,kind:'foe',foe:e.kind});
  }
  function haulFoe(s,dt){
    const p=s.p,h=p.hook,e=h.foe,was=h.t,dir=h.dir;
    h.t=min(h.slack+h.pull,h.t+dt);h.u=clamp((h.t-h.slack)/h.pull,0,1);
    h.x=h.anchor.x=e.x;h.y=h.anchor.y=e.y-e.stats.height*.55;
    p.aim=atan2(h.y-(p.y-106),h.x-p.x);
    if(p.inputStrike>0){h.armed=true;p.inputStrike=0}
    if(was<h.slack&&h.t>=h.slack){
      s.emit('tetherpull',{x:p.x,y:p.y,face:dir,targetX:h.x,targetY:h.y,kind:'foe',foe:e.kind});
      if(h.light&&e.hp>0){
        // One clean arc that ends an arm's length ahead of him.
        const T=.34;
        fling(s,e,0,-200);
        e.fling.vx=(p.x+dir*84-e.x)/T;
        e.fling.vy=clamp((p.y-(p.ground?46:16)-e.y)/T-FALL*T/2,-900,-160);
        e.hitDir=-dir;e.reeledAt=s.time;p.prey=e;
      }
    }
    if(!h.light&&h.t>h.slack){
      const u=h.u,k=u*u*(2.2-1.2*u),gap=e.stats.r+62;
      const tx=e.x-dir*gap,ty=min(h.sy,e.role==='drone'||e.fling?e.y+34:e.y-34);
      const x=h.sx+(tx-h.sx)*k,y=h.sy+(ty-h.sy)*k;
      if(window.RainParkour.solidAt?.(s,x,y,90))return dropCord(s,dir,0,0);
      p.vx=(x-p.x)/dt;p.vy=(y-p.y)/dt;p.x=x;p.y=y;
    }
    if(h.t>=h.slack+h.pull-1e-9||p.inputJump>0)dropCord(s,dir,h.light?p.vx:h.armed?760:300,h.light?p.vy:-170);
  }
  function dropCord(s,dir,vx,vy){
    const p=s.p,h=p.hook;
    p.hook=null;
    if(!h.light){p.vx=dir*vx;p.vy=vy;p.cordEnd=s.time;p.jumpTime=0;p.secondJump=false;p.roll=1;p.rollExit=0;p.jumpCut=false;p.liftScale=1}
    p.invulnerable=max(p.invulnerable,.12);
    action(p,p.ground?'idle':p.vy<0?'jump':'fall');
    if(h.armed){p.inputStrike=.2;p.strikeMode=''}
    s.emit('tetherdrop',{x:p.x,y:p.y,face:dir,vx:p.vx,vy:p.vy,how:h.armed?'cut':'foe',kind:'foe'});
  }
  function ride(s,dt) {
    const p=s.p, h=p.hook, t=p.progress;
    if(h.tether)return window.RainParkour.haul(s,dt);
    // Hermite easing keeps the release velocity continuous with the run.
    const v=RUN*p.duration/abs(h.endX-h.startX);
    const k=t*t*(3-v+(v-2)*t);
    let nextX=h.startX+(h.endX-h.startX)*k;
    const lift=sin(PI*t);
    let nextY=h.startY+(h.endY-h.startY)*t*t*(3-2*t)-h.lift*lift*lift;
    p.vx=(nextX-p.x)/dt; p.vy=(nextY-p.y)/dt;
    p.x=nextX; p.y=nextY;
    p.aim=atan2(h.y-(p.y-106),h.x-p.x);
    if(t>=1 || t>.38 && p.inputJump>0){
      p.hook=null; p.vx=p.face*RUN;
      if(t>=1){
        p.vy=24;
      }
      else {
        // A deliberate dismount is a new takeoff, even if the player
        // caught the cable after a double jump. Keep the air jump spare.
        p.jumpTime=0;p.secondJump=false;
        launch(p,AIR_JUMP);
        s.emit('jump',{...points(p),second:false,wall:false,release:true,surface:'steel'});
      }
      p.grip=.09;p.invulnerable=max(p.invulnerable,.13);
      p.inputJump=0;
      action(p,p.vy<0?'jump':'fall');
    }
  }
  function target(s) {
    const p=s.p;
    let found=null,best=Infinity;
    for(const e of s.enemies) {
      if(e.hp<=0 || e.hidden || (e.boss&&!e.awake)) continue;
      const dx=e.x-p.x, dy=e.y-e.stats.height*.52-(p.y-84);
      if(abs(dx)>870 || abs(dy)>435) continue;
      const d=abs(dx)+abs(dy)*.58+(dx*p.face<0?295:0);
      if(d<best){best=d;found=e}
    }
    return found;
  }
  // A direct pointer or stick angle always wins. Automatic fire can be
  // redirected for one shot by holding up, even in enemies-first mode.
  function fixtureAhead(s,boarding=false){
    const p=s.p;
    let found=null,best=Infinity;
    function consider(o){
      const dx=(o.x-p.x)*p.face,dy=abs(o.y-p.y+114);
      // Transit moves before input. Keep a fixture offered last frame
      // targetable for that press, even if the tram just passed under it.
      const give=boarding&&p.surface?.ride&&(o===s.nearKnot||o===s.post&&o.near)
        ?(p.surface.kind==='tram'?32:16):0;
      if(dx< -give||dx>685+give||dy>=400+give||s.shots.some(q=>q.fixture===o))return;
      const score=dx+dy*.35;
      if(score<best){found=o;best=score}
    }
    for(const k of s.knots)if(k.load.openAt==null)consider(k);
    if(s.post&&!s.post.open)consider(s.post);
    return found;
  }
  function clickedFixture(s,input){
    const x=input.aimX,y=input.aimY;
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(input.aim))return null;
    // Preserve the exact clicked world point while the rider moves.
    // Never snap a manual shot to a centre or pass through a patrol.
    const inside=(o,r)=>(o.x-x)**2+(o.y-y)**2<r*r;
    const light=window.RainLanterns?.live(s);
    if(light&&inside(light,36))return {x,y};
    if((s.post&&!s.post.open&&inside(s.post,35))||s.knots.some(k=>k.load.openAt==null&&inside(k,30)))return {x,y};
    return null;
  }
  function prepareBow(s,input,high) {
    const p=s.p;
    p.clicked=p.inputBow?p.queuedClick:clickedFixture(s,input);
    let aim=p.clicked?atan2(p.clicked.y-p.y+114,p.clicked.x-p.x):input.aim;
    const auto=!Number.isFinite(aim);
    const objective=auto&&s.boss&&brains[s.boss.kind]?.aim?.(s,s.boss);
    const fixture=objective||auto&&((high&&(window.RainLanterns?.aim(s)||(s.index>=14&&window.RainFoes3?.aim(s))))||fixtureAhead(s,true));
    const e=auto&&!objective&&(!fixture||s.enemiesFirst&&!high)?target(s):null;
    const goal=e?null:fixture;
    const postal=!!goal&&goal===s.post;
    p.knotAim=goal&&!postal?goal:null;
    if(goal)aim=atan2(goal.y-p.y+114,goal.x-p.x);
    p.aim=Number.isFinite(aim)?aim:e?atan2(e.y-e.stats.height*.52-p.y+114,e.x-p.x):p.face<0?PI:0;
    p.face=unit(cos(p.aim),p.face);
    p.inputBow=0;
    p.postAim=postal;p.drawTarget=postal?null:e;p.fired=false;p.freeAim=!auto;
    s.emit('nock',points(p));
    p.drawn=0;p.heavyShot=false;p.holdBow=!p.clicked&&!goal&&!p.thunder;
    action(p,'bow',.34);
  }
  function releaseBow(s) {
    const p=s.p;
    const heavy=p.heavyShot;
    p.fired=true;p.energy=max(0,p.energy-(heavy?30:21));p.regenWait=.46;
    const x=p.x+cos(p.aim)*63, y=p.y-114+sin(p.aim)*63;
    shot(s,x,y,p.aim,1050,true,null,2,'arrow');
    const arrow=s.shots[s.shots.length-1];
    arrow.trail=0;arrow.a=p.aim;arrow.freeAim=p.freeAim;
    arrow.fixture=p.knotAim||(p.postAim?s.post:null);
    if(p.thunder)arrow.chain=p.thunder;
    if(heavy){
      // Full draw: a war arrow that goes on through whoever it meets.
      arrow.heavy=true;arrow.damage=5;arrow.pierced=[];
      p.vx-=cos(p.aim)*(p.ground?190:260);
      if(!p.ground)p.vy=min(p.vy,-120);
    }
    s.emit('bow',{x,y,face:p.face,aim:p.aim,charged:heavy,power:heavy?1:.4});
  }
  function bladeHeight(p,e) {
    // The sweep can meet a torso, a hanging drone or the head of a lower
    // opponent during a jump. Avoid invisible hits on a different storey.
    const h=p.y-e.y;
    return clamp(h+e.stats.height*.55, max(h+9,14), min(h+e.stats.height-6,166));
  }
  function inSweep(p,e) {
    return e.hp>0&&!e.hidden&&(!e.boss||e.awake)&&e.y>=p.y-157&&e.y-e.stats.height<=p.y-20;
  }
  function knotInReach(p,k,cut){
    const dx=(k.x-p.x)*p.face,dy=p.y-k.y;
    return k.load.openAt==null&&dx>=-10&&dx<cut.reach+22&&dy>12&&dy<(p.combo===3?214:176);
  }
  function reachBell(p){
    const b=p.surface;
    if(!b?.waiting)return 0;
    return Math.abs(b.x+b.w*.5-p.x)<=169 ? unit(b.x+b.w*.5-p.x,p.face):0;
  }
  function depart(s,b){
    b.active=true;b.waiting=false;b.docked=false;b.age=0;b.boostAt=0;
    s.emit('departure',{x:b.x,y:b.y,kind:b.kind});
  }
  function startAttack(s,dir,mode='') {
    const p=s.p;
    const reply=s.time<=p.riposteUntil;
    // Striking off the cord turns the flight itself into a passing cut.
    const sky=!mode&&!p.ground&&!reply&&s.time-(p.cordEnd??-9)<.24&&abs(p.vx)>240;
    const passing=(mode==='pass'&&p.ground||sky)&&!reply;
    const plunge=mode==='plunge'&&!p.ground&&!reply;
    const bell=reachBell(p);
    const crown=mode==='crown'&&p.ground&&!reply&&!bell;
    const special=mode==='charged'||mode==='finisher';
    p.combo=mode==='charged'?3:mode==='finisher'?1:passing||reply?1:crown||plunge?3:p.comboWindow>0?p.combo%3+1:1;
    // Only linked cuts earn Folded steel. An isolated overhead or dive
    // also uses animation 3 but is not a completed combo.
    p.chainBonus=(!crown&&!plunge&&((p.combo===3&&p.power>=1)||(p.combo===2&&p.power>=2)))?1:0;
    // Alternate the two cross-body accents without changing combo windows.
    const ordinary=p.ground&&!reply&&!passing&&!crown&&!plunge;
    if(ordinary&&p.combo===1)p.cutCycle=(p.cutCycle||0)+1;
    p.crossCut=ordinary&&p.combo===((p.cutCycle&1)?2:1);
    p.swingId++;p.inputStrike=0;p.strikeMode='';
    // The stroke that owns this swing. The grounded chain keeps its own table.
    const stroke=mode==='charged'?chargedCut(p.charge||0):mode==='finisher'?strokes.finisher:
      reply?strokes.reply:crown?strokes.rise:plunge?strokes.plunge:!p.ground&&!passing?strokes['air'+p.combo]:null;
    p.stroke=stroke;p.strokeId=stroke?p.swingId:-1;p.secondCut=false;
    p.perfectReply=reply&&s.time-(p.perfectAt??-9)<1.2;
    if(passing){p.throughX=p.x;p.throughFace=dir||p.face}
    if(!p.ground)p.aerialSwing=p.swingId;
    if(crown)p.crownSwing=p.swingId;
    if(reply){p.riposteSwing=p.swingId;p.riposteUntil=-1}
    if(passing){
      p.passSwing=p.swingId;
      if(sky){
        p.cordEnd=-9;p.flung=max(p.flung||0,300);
        p.vx=p.face*clamp(abs(p.vx)*1.08,760,960);p.vy=clamp(p.vy,-320,40);
      }else p.vx=p.face*1120;
      p.throughPace=abs(p.vx);
    }
    if(plunge){
      p.plungeSwing=p.swingId;p.liftScale=1;
      // More distance under the boots after a second jump or an awning.
      // Build downward speed while the body folds, never warp to a target.
      let drop=Infinity;
      for(const deck of s.surfaces)if(!deck.goneUntil&&deck.y>p.y&&p.x>=deck.x-18&&p.x<=deck.x+deck.w+18)
        drop=min(drop,deck.y-p.y);
      p.deepDive=clamp((drop-158+max(0,-p.vy)*.10)/102,0,1);
    }
    const cut=cutOf(p);
    p.comboWindow=cut.duration+.25;p.cutAt=cut.contact;
    // A runner can cross the exact centre of a lift between the input
    // and the contact frame. Remember the bell already inside this cut.
    p.bellTarget=bell?p.surface:null;
    if(bell)p.face=bell;
    else if(dir) p.face=dir;
    else {
      // Keep the facing of a jumping cut aimed at a lamp. A foe behind
      // the player must not steal the automatic turn on the contact frame.
      const lamp=s.arena&&!p.ground&&window.RainLanterns?.aim(s);
      const e=lamp&&abs(lamp.x-p.x)<cut.reach+22&&abs(lamp.y-p.y+86)<99?null:target(s);
      if(e && abs(e.x-p.x)<159) p.face=unit(e.x-p.x,p.face);
    }
    p.contactDistance=180;p.contactHeight=82;p.sheathing=false;p.tracked=null;
    for(const e of s.enemies){
      // Anticipate the subject below a dive before the first valid
      // overlap. The damage window remains subject to inSweep in strike().
      const below=plunge&&e.hp>0&&(!e.boss||e.awake)&&e.y>=p.y&&e.y-p.y<=360;
      if(!below&&!inSweep(p,e))continue;
      const d=(e.x-p.x)*p.face;
      if(d>=0 && d<p.contactDistance){
        p.tracked=e;
        p.contactDistance=d;
        p.contactHeight=max(14,bladeHeight(p,e));
      }
    }
    if(!p.tracked){
      for(const k of s.knots)if(knotInReach(p,k,cut)){
        p.contactDistance=abs(k.x-p.x);p.contactHeight=p.y-k.y;
        break;
      }
    }
    action(p,'attack',cut.duration);
    p.aim=p.face===1?0:PI;
    p.aerialHigh=!p.ground&&!plunge&&p.contactHeight>115;
    if(passing)s.emit('through',{x:p.x,y:p.y,face:p.face});
    s.emit('swing',{stroke:cut.type||beats[p.combo-1],power:cut.power??force[p.combo-1],crossCut:p.crossCut,riposte:p.riposteSwing===p.swingId,plunge,passCut:passing,air:p.aerialSwing===p.swingId,x:p.x,y:p.y-82,face:p.face,combo:p.combo,duration:cut.duration,contactAt:cut.contact/cut.duration});
  }
  function strike(s) {
    const p=s.p, c=cutOf(p), through=p.passSwing===p.swingId;
    cutRite(s,p,c);
    if(s.wake)window.RainWake?.cut(s);
    if(s.index>=14){
      if(s.boss)brains[s.boss.kind]?.cut?.(s,s.boss,c);
      else window.RainFoes3?.cut(s,p,c);
    }
    if(s.arena)window.RainLanterns?.strike(s,c);
    const type=c.type||beats[p.combo-1],second=p.secondCut;
    const blow={type,power:c.power??force[p.combo-1],last:!!c.last||p.combo===3&&!c.type,charged:!!c.charged,finisher:!!c.finisher,
      launch:!!c.launch,slam:!!c.slam,loft:c.loft,perfect:p.perfectReply&&type==='reply',
      zone:type==='cut2'||type==='air3'?'head':through?'legs':'body'};
    if(blow.perfect){blow.power=1;blow.loft=[640,-330]}
    if(second){blow.power=.95;blow.last=true;blow.loft=[70,-470]}
    // Heading of the edge in world space, for sparks and spray.
    const heading={cut1:p.crossCut?-1.25:-.75,cut2:p.crossCut?.35:.85,cut3:1.2,rise:-1.4,air1:.75,air2:-.35,air3:1.3,plunge:1.45,charged:-.06,through:0,reply:-.04,finisher:second?.72:-.72}[type]||0;
    blow.angle=p.face>0?heading:PI-heading;
    const pane=p.surface;
    if(pane?.linked&&pane.lastSwing!==p.swingId){
      pane.lastSwing=p.swingId;
      // Strike along the nursery gallery to send a travelling fracture
      // ahead of you. The ground route remains open when the glass falls.
      for(const b of s.rides){
        const d=(b.x-pane.x)*p.face;
        if(!b.linked||d<=0||b.stress||b.goneUntil)continue;
        b.chainAt=min(b.chainAt||Infinity,s.time+d/1560);
        b.contactX=b.x+(p.face>0?22:b.w-22);
      }
    }
    for(const k of s.knots){
      if(!knotInReach(p,k,c))continue;
      if(!p.tracked&&p.contactSwing!==p.swingId){
        p.contactAt=s.time;p.contactPhase=p.progress;p.contactSwing=p.swingId;
        p.contactDistance=abs(k.x-p.x);p.contactHeight=p.y-k.y;p.contactMetal=true;
      }
      releaseKnot(s,k);
    }
    if(reachBell(p)===p.face||(p.surface?.waiting&&p.surface===p.bellTarget)){
      const b=p.surface;
      b.rungAt=s.time;
      p.contactAt=s.time;p.contactPhase=p.progress;p.contactSwing=p.swingId;
      p.contactDistance=abs(b.x+b.w*.5-p.x);p.contactHeight=103;p.contactMetal=true;
      s.emit('bell',{x:b.x+b.w*.5,y:b.y-103,face:p.face});
      depart(s,b);
    }
    for(const e of s.enemies) {
      if(e.lastSwing===(second?-p.swingId:p.swingId) || !inSweep(p,e)) continue;
      const dx=(e.x-p.x)*p.face;
      // Quantize only the final overlap, never the motion of either actor.
      if(dx<(through?-e.stats.r-30:second?-130:e.fling?-46:0) || Math.round(dx)>c.reach+e.stats.r)continue;
      e.lastSwing=second?-p.swingId:p.swingId;
      const metal=surfacesByKind[e.kind]==='machine';
      if(p.contactSwing!==p.swingId){
        p.contactAt=s.time;p.contactPhase=p.progress;p.contactSwing=p.swingId;
        p.contactDistance=abs(dx);p.contactHeight=bladeHeight(p,e);
        p.contactMetal=metal;
      }
      const before=e.hp;
      const bonus=p.riposteSwing===p.swingId?p.riposte*2:0;
      // The counter cut answers a caught blow, so it drives the foe back harder.
      const amount=second?(e.boss?2:6):c.finisher?min(c.damage,max(1,e.hp-1)):c.damage+p.chainBonus+bonus-(c.charged&&e.boss?1:0);
      blow.height=e.y-e.stats.height*.55<p.y-120?'high':p.y-e.y<-20?'low':'mid';
      wound(s,e,amount,p.face,c.push,'blade',blow);
      if(e.hp===before){p.contactMetal=true;continue}
      if(p.plungeSwing===p.swingId&&canopyDive(p))flair(s,'canopy');
      if(!metal){
        p.bladeBlood=1;
        p.bloodCoat=min(1,p.bloodCoat+.29);
      }
      p.energy=min(p.maxEnergy,p.energy+7);
      if(!p.ground){
        if(!c.slam&&!through)hang(p,e);
      }
      else if(c.launch&&e.fling)p.prey=e;
    }
  }
  // A clean cut in the air buys a beat of hang time and keeps the pair
  // together. It pays less with every stroke, so nobody lives up there.
  function hang(p,e){
    const n=p.airHits=(p.airHits||0)+1;
    if(n<=6)p.vy=min(p.vy,-245+34*n);
    p.liftScale=1;p.airDash=true;
    if(e.fling){
      const gap=(e.x-p.x)*p.face;
      p.vx=p.face*clamp((gap-64)*7,-170,360);
    }
  }
  // The prey is overhead: spring after it. The blade is already moving.
  function pursueUp(s){
    const p=s.p,e=p.prey;
    if(!e?.fling||e.hp<=0||e.y>p.y-34||abs(e.x-p.x)>230||!p.ground)return false;
    p.face=unit(e.x-p.x,p.face);
    const peak=e.y-max(0,-e.fling.vy)**2/(2*FALL);
    p.jumpTime=0;p.secondJump=false;p.roll=1;p.rollFace=p.face;p.rollExit=0;
    if(p.surface?.ride)p.drift=p.surface.vx;
    p.liftScale=1;p.vy=-Math.sqrt(2*GRAVITY*clamp(p.y-peak+6,120,330));
    p.vx=p.face*clamp((abs(e.x-p.x)-62)*4.6,-120,420);
    p.ground=false;p.surface=null;p.coyote=0;p.airJump=true;p.airDash=true;p.airHits=0;
    p.combo=3;p.comboWindow=0;p.prey=null;
    s.emit('jump',{...points(p),second:false,wall:false,surface:p.safe.surface.kind,chase:true});
    return true;
  }
  // A foe that can no longer answer, near enough for one step.
  function helpless(s,dir){
    const p=s.p;
    if(!p.ground)return null;
    let found=null,best=168;
    for(const e of s.enemies){
      if(e.hp<=0||e.hidden||e.finished||e.fling||e.shiftTo!=null||e.boss&&!e.awake||e.action!=='stunned'&&e.action!=='wall')continue;
      if(e.action==='stunned'&&e.actionTime<.1||e.role==='drone'||abs(e.y-p.y)>40)continue;
      const dx=e.x-p.x,d=abs(dx);
      if(d<best&&(!dir||dx*dir>=-20)){best=d;found=e}
    }
    return found;
  }
  function finish(s,e){
    const p=s.p;
    e.finished=true;
    p.face=unit(e.x-p.x,p.face);
    startAttack(s,p.face,'finisher');
    p.victim=e;
    if(!e.boss){e.vx=0;e.push=0;if(e.duration-e.actionTime<.42){const at=e.actionTime;e.duration=at+.42}}
    p.invulnerable=max(p.invulnerable,.5);
    s.emit('finisher',{x:e.x,y:e.y,face:p.face,kind:e.kind});
  }
  function brakeForContact(s) {
    // Ease the attacking step into blade range. Dashes, jumps and deliberate
    // cross-throughs outside the combo remain free.
    const p=s.p;
    if(p.passSwing===p.swingId||p.strokeId===p.swingId&&p.stroke.finisher&&p.progress>.4)return;
    for(const e of s.enemies){
      if(e.hp<=0 || e.role==='drone' || abs(e.y-p.y)>40 || e.shiftTo!=null || e.fling)continue;
      const d=(e.x-p.x)*p.face;
      if(d<0 || d>155)continue;
      const reach=54+e.stats.r;
      // If a dash ended inside a target, shift weight to the rear foot
      // during the draw only. Leave room to plant it before an edge.
      let speedLimit=max(0,d-reach)*12;
      if(d<56 && p.progress<.275 && p.surface) {
        const space=p.face>0?p.x-p.surface.x:p.surface.x+p.surface.w-p.x;
        speedLimit=-min((56-d)*12,205,max(0,space-23)*11);
      }
      p.vx=p.face*min(p.vx*p.face,speedLimit);
    }
  }
  function launch(p,speed) {
    // The camera follows upward now. Every rooftop earns the same full arc.
    p.liftScale=1;p.vy=-speed;
  }
  function leap(s,wallDir=0) {
    const p=s.p;
    const second=!p.ground && !p.coyote && !wallDir;
    const surface=p.surface?.kind??p.safe.surface.kind;
    const spring=p.surface?.kind==='awning'&&!wallDir;
    const sling=p.surface?.kind==='sling'&&!wallDir;
    if(!second||canopyDive(p))p.canopy=spring;
    if(spring)p.canopyStart=p.swingId;
    if(!second)p.skyline=spring||!!(p.surface?.thin&&(!p.surface.travel||p.surface.docked||p.surface.waiting)&&p.y<345);
    if(p.surface?.ride)p.drift=p.surface.vx;
    // A clean transfer always earns the route mark. Timing the leap
    // with the swing also grants extra reach and refreshes the dash.
    if(sling)s.slingOrigin=p.surface;
    if(sling&&p.surface.vx*p.face>18){
      p.drift+=p.face*255;
      p.dashCd=0;
    }
    p.jumpTime=0;p.secondJump=second;
    p.roll=second&&(!p.duration||p.action==='dash')?0:1;
    p.rollFace=p.face;p.rollExit=0;
    if(second) p.airJump=false;
    // Carry a rising hoist's velocity into the leap. Descending decks
    // never weaken a normal jump, and the skyline still limits headroom.
    const hoist=p.surface?.lift&&!wallDir?max(0,-p.surface.vy):0;
    launch(p,spring?1210:second?AIR_JUMP:JUMP+hoist);
    if(spring){
      p.surface.springV=-174;
      p.launchAt=s.time;
      s.emit('spring',{...points(p),surface:p.surface.kind});
    }
    if(wallDir){p.vx=-wallDir*342;p.face=-wallDir;p.grip=.17;p.airJump=true;p.wallAt=-1}
    // A short tap makes a short hop. Leaving a dash or a slide keeps its pace.
    p.jumpCut=!spring;
    if(!wallDir&&(p.surface?.slope||p.surface?.dome)&&abs(p.vx)>560&&p.vx*p.face>0)trick(s,'slide',p.x,p.y,p.face);
    if(!wallDir&&(p.action==='dash'||abs(p.vx)>RUN+40))p.flung=p.action==='dash'?1180:620;
    p.ground=false; p.surface=null; p.wall=0; p.inputJump=0;p.coyote=0;
    p.airHits=0;
    if(p.action==='dash'||p.action==='charge'||p.action==='attack'&&(p.progress>.36||p.plungeSwing===p.swingId))action(p,'jump');
    s.emit('jump',{...points(p),second,wall:!!wallDir,surface});
  }
  function inputStep(s,input,dt) {
    const p=s.p;
    for(const key of TIMER_KEYS) p[key]=tick(p[key],dt);
    p.bladeBlood=tick(p.bladeBlood,dt/.45);
    // The bright wet trace drains first, then the rain washes off the stain.
    if(!p.bladeBlood)p.bloodCoat=tick(p.bloodCoat,dt/16);
    if(!p.regenWait && p.action!=='bow') p.energy=min(p.maxEnergy,p.energy+dt*(21+p.focus*2));
    if(input.jump) p.inputJump=.148;
    if(input.dash) p.inputDash=.16;
    if(input.parry) p.inputParry=.15;
    if(input.grapple) p.inputHook=.22;
    // A deliberate second tap during a cut queues exactly one follow-up.
    // Treat an attack held through the seated pose as a queued strike.
    // A release on the final display frame must not drop beat three at 60 Hz.
    if(input.attack && p.action==='attack' && p.progress>=.96 && (p.combo<3||p.strokeId===p.swingId))p.inputStrike=max(p.inputStrike,.05);
    if(!p.inputStrike)p.strikeMode='';
    if(input.attack && !p.lastAttack) {
      p.strikeMode=input.up?'crown':input.down?'plunge':'';
      const canChain=p.action==='attack'||(p.action==='parry'&&s.time<=p.riposteUntil);
      p.inputStrike=canChain?max(.15,p.duration-p.actionTime+.04):.15;
    }
    if(input.bow&&!p.lastBow){
      p.inputBow=.14;p.highBow=input.up;p.queuedClick=clickedFixture(s,input);
    }
    p.lastAttack=!!input.attack;p.lastBow=!!input.bow;
  }
  // Earliest moment a fresh tap may cut a follow-through short.
  function cancelAt(p){
    // Against a crowned enemy every beat is played out in full: the new
    // flow buys movement and defence there, never a shorter duel.
    if(p.tracked?.boss)return p.duration;
    if(p.passSwing===p.swingId)return .25;
    if(p.strokeId===p.swingId)return ({air1:.2,air2:.21,air3:.36,rise:.3,reply:.31,charged:.44,finisher:.5,plunge:.42})[p.stroke.type]??.4;
    return [.265,.295,.42][p.combo-1];
  }
  function controls(s,input,dt) {
    const p=s.p;
    advance(p,dt);
    if(p.machineMounted&&p.hp>0)return;
    inputStep(s,input,dt);
    if(p.hp<=0) return;
    if(p.hook){p.hook.foe?haulFoe(s,dt):ride(s,dt);return}
    if(p.park&&window.RainParkour.hold(s,input,dt))return;
    if(!p.sheathing && (p.action==='attack'||p.action==='parry') && p.progress>=.72){
      p.sheathing=true;
      const linked=p.action==='attack'&&p.ground&&(p.lastAttack||p.inputStrike>0);
      s.emit('sheathe',{...points(p),linked,combo:p.combo,source:p.action==='attack'?'blade':'parry',remaining:max(0,p.duration-p.actionTime)});
    }
    const chained=p.action==='attack'&&p.progress>=1&&p.ground&&p.combo===3&&p.strokeId!==p.swingId;
    if(p.duration && p.progress>=1 && p.action!=='charge') action(p,p.ground?'idle':'fall');
    const ax=clamp(input.move||0,-1,1), dir=abs(ax)>.08?unit(ax):0;
    if(p.action==='hurt')return;
    if(dir && !p.duration && !p.grip)p.face=dir;
    s.nearHook=nearestHook(s,dir||p.face);
    // Standing, the cord takes a foe before an anchor that is farther away.
    // In the air, or with Up held, the way onward comes first.
    s.nearFoe=tetherFoe(s,dir||p.face);
    if(p.inputHook&&s.nearFoe&&(!s.nearHook||p.ground&&!input.up&&abs(s.nearFoe.x-p.x)<abs(s.nearHook.x-p.x))){castAt(s,s.nearFoe,dir||p.face);return}
    if(p.inputHook && s.nearHook){window.RainParkour.cast(s,s.nearHook,dir||p.face);return}
    if(p.inputJump){
      if(input.down && p.ground && p.surface?.thin){
        p.inputJump=0;p.coyote=0;p.ground=false;p.surface=null;
        p.y+=8;p.vy=180;
      } else if(p.ground || p.coyote || p.wall || p.airJump) leap(s,p.wall||(!p.ground&&s.time-(p.wallAt??-1)<.09?p.wallSide:0));
    }
    const canCancel=p.action!=='dash'||p.progress>.60;
    if(p.inputParry && !p.parryCd && canCancel){
      if(canopyDive(p))p.canopy=false;
      p.inputParry=0; p.inputStrike=0; p.parryCd=.48;
      if(dir)p.face=dir;
      p.sheathing=false;p.deflected=false;
      action(p,'parry',.265);
      p.braceFace=braceSide(s);
      s.emit('guard',{...points(p),face:p.braceFace});
    } else if(p.inputDash && !p.dashCd && (p.airDash||p.ground||p.wind&&!p.extraDashUsed)) {
      if(canopyDive(p))p.canopy=false;
      p.inputDash=0;
      p.inputStrike=input.attack&&p.ground?.18:0;p.strikeMode='';
      if(dir)p.face=dir;
      const chainDash=!p.ground&&p.airDash&&p.wind;
      if(!p.ground){p.extraDashUsed=!p.airDash;p.airDash=false}
      p.dashCd=chainDash?.22:.56;p.vx=1100*p.face;p.vy=0;
      action(p,'dash',.162);
      s.emit('dash',{...points(p),air:!p.ground});
    } else if(p.action==='dash'&&p.ground&&p.progress>.48&&p.inputStrike>0){
      // A fresh press during the dash commits to the low passing cut.
      // Keeping attack held from an earlier combo must not trigger it.
      // The cut inherits what was left of the dash's cover, so answering a
      // blow with dash-then-strike is as safe as the dash alone.
      const cover=p.duration-p.actionTime;
      startAttack(s,p.face,'pass');
      p.invulnerable=max(p.invulnerable,cover,.2);
    } else if(p.action==='charge') {
      if(dir)p.face=dir;
      p.charge=clamp((p.actionTime-.1)/(chargeTime-.1),0,1);
      if(!p.ground)action(p,'fall');
      else if(!input.attack||p.actionTime>chargeTime+.22){
        const full=p.actionTime>=.16;
        if(full)s.emit('unleash',{x:p.x,y:p.y,face:p.face,level:p.charge});
        startAttack(s,dir,full?'charged':'');
      }else if(p.progress>=1&&!p.charged){
        p.charged=true;
        s.emit('charged',{x:p.x,y:p.y,face:p.face});
      }
    } else if(p.action==='attack'&&p.inputStrike>0&&p.contactAt>=0&&p.progress>.4&&p.prey&&pursueUp(s)) {
      startAttack(s,p.face);
    } else if(p.action==='attack'&&p.inputStrike>0&&p.actionTime>=cancelAt(p)) {
      // A fresh tap takes the next beat early. The follow-through still reads.
      const e=!p.strikeMode&&s.time>p.riposteUntil&&helpless(s,dir);
      if(e)finish(s,e);
      else startAttack(s,dir,p.strikeMode==='plunge'&&p.ground?'':p.strikeMode);
    } else if(p.action==='bow'&&p.fired&&p.inputStrike>0&&p.progress>.5) {
      // The arrow is away: the free hand is already on the hilt.
      startAttack(s,dir,p.strikeMode);
    } else if(p.action==='attack'&&p.ground&&dir&&!input.attack&&!p.inputStrike&&p.progress>.82) {
      action(p,'run');
    } else if(!p.duration) {
      if(p.inputBow && p.energy>=21)prepareBow(s,input,input.up||p.highBow);
      else if(p.inputStrike>0&&p.prey&&pursueUp(s))startAttack(s,p.face);
      else if((p.inputStrike||input.attack)&&p.ground&&!p.stormy&&(chained&&!p.inputStrike||p.strikeMode==='plunge')&&!reachBell(p)&&s.time>p.riposteUntil){
        // Hold after the third beat, or hold down and strike, to gather.
        p.inputStrike=0;p.strikeMode='';p.charged=false;p.charge=0;
        if(dir)p.face=dir;
        action(p,'charge',chargeTime);
        s.emit('charge',{x:p.x,y:p.y,face:p.face,bow:false});
      }
      else if(p.inputStrike>0&&!p.strikeMode&&s.time>p.riposteUntil&&helpless(s,dir))finish(s,helpless(s,dir));
      else if(p.inputStrike || input.attack)startAttack(s,dir,p.strikeMode||(input.up?'crown':input.down?'plunge':''));
      else if(input.bow && p.energy>=21) prepareBow(s,input,input.up);
    }
    if(p.action==='dash') return;
    if(p.action==='attack' && p.contactSwing!==p.swingId && p.tracked?.hp>0 && p.progress<.335){
      p.contactHeight=max(14,bladeHeight(p,p.tracked));
      p.contactDistance=abs(p.tracked.x-p.x);
    }
    if(p.action==='attack'){
      const diving=p.plungeSwing===p.swingId;
      if(diving&&!p.ground&&p.progress<.54)
        p.vy=approach(p.vy,840+320*p.deepDive,dt*(p.vy<0?8700+4400*p.deepDive:3300+5300*p.deepDive));
      const wide=p.passSwing===p.swingId?.6:p.strokeId===p.swingId&&(p.stroke.charged?.37:!p.ground&&!diving?.36:0);
      if(p.progress>=.275&&p.progress<=(diving?.48:wide||(p.combo===2?.318:.332)))strike(s);
      if(p.strokeId===p.swingId&&p.stroke.finisher){
        // One step in, one step through. Two cuts cross on the same body.
        const e=p.victim;
        if(e&&!e.boss&&e.hp>0&&!e.fling){e.vx=0;e.push=0}
        if(p.progress>=.52&&p.progress<.6){p.secondCut=true;strike(s)}
      }
    }
    if(p.action==='bow'&&!p.fired){
      const e=p.drawTarget;
      if(p.clicked||p.knotAim||p.postAim||(e?.hp>0&&(e.x-p.x)*p.face>=24)){
        const goal=p.clicked||p.knotAim||(p.postAim?s.post:e);
        const angle=atan2(goal.y-(goal===e?e.stats.height*.52:0)-p.y+114,goal.x-p.x);
        // Keep the actor's turn continuous until the release frame.
        p.aim+=clamp(atan2(sin(angle-p.aim),cos(angle-p.aim)),-dt*6,dt*6);
      }
      // Keep holding to bend the bow further. Anything earlier flies light.
      if(p.progress>=.28&&p.holdBow&&input.bow&&p.energy>=30&&p.drawn<.5){
        if(!p.drawn)s.emit('charge',{x:p.x,y:p.y,face:p.face,bow:true});
        p.actionTime=.28*p.duration;p.progress=.28;p.drawn+=dt;
        if(p.drawn>=.36&&!p.heavyShot){p.heavyShot=true;s.emit('charged',{x:p.x,y:p.y,face:p.face,bow:true})}
      }else if(p.progress>=.30)releaseBow(s);
    }
    if(window.RainParkour?.steer(s,input,dt))return;
    if(!p.grip){
      let speed=RUN*(1+(p.crosswind||0))*(p.pace||1);
      if(p.ground){
        if(p.action==='parry')speed*=guardPace;
        if(p.action==='bow')speed*=.51;
        if(p.action==='charge')speed*=.3;
        if(p.action==='attack')speed*=.64;
      }
      // The step into the swing crests just before contact. Keep standing
      // finishers from carrying the player over a roof edge.
      const runout=p.ground && p.surface && (p.face>0?p.surface.x+p.surface.w-p.x:p.x-p.surface.x);
      const drive=p.action==='attack'&&p.progress<.42&&runout>20
        ? cutOf(p).drive*p.face*sin(PI*p.progress/.42):0;
      // Rapid equal left/right taps must not ratchet the hero off a roof.
      // Brake the outgoing slide, fading into a normal turn for inputs
      // held for 200–300 ms. Air, attacks and dash exits keep their arcs.
      if(!p.ground||p.duration||p.grip||p.comboWindow||abs(p.vx)>RUN){
        p.stepDir=0;p.turnBrake=0;
      }else if(dir&&dir!==p.stepDir){
        const u=p.stepDir?clamp((.30-(s.time-p.stepAt))/.10,0,1):0;
        p.turnBrake=u*u*(3-2*u);p.stepDir=dir;p.stepAt=s.time;
      }
      const brake=p.turnBrake&&dir*p.vx<0?abs(p.vx)*p.turnBrake*10:0;
      const sail=!p.ground&&p.flung&&dir*p.vx>speed;
      if(p.action==='attack'&&p.passSwing===p.swingId&&p.progress<.5){
        // Carried by the dash, through the body and out behind it. A roof
        // edge still catches the rear foot.
        const pace=(p.throughPace||1120)*(1-(p.ground?.72:.4)*clamp((p.progress-.3)/.2,0,1));
        p.vx=p.face*(p.ground?min(pace,max(0,runout-22)*13):pace);
      }else if(p.action==='attack'&&p.strokeId===p.swingId&&p.stroke.finisher&&p.progress>.42&&p.progress<.72){
        p.vx=p.face*min(p.progress<.6?1080:1080*(1-(p.progress-.6)/.12),max(0,runout-22)*13);
      }else p.vx=approach(p.vx,dir?ax*speed+drive:drive,(p.ground?groundAccel+brake:sail?p.flung:2300)*dt);
      if(p.ground && p.action==='attack')brakeForContact(s);
    }
  }
  function fallBack(s) {
    const p=s.p, a=p.safe;
    s.slingOrigin=null;
    p.x=a.x; p.y=a.y;p.surface=a.surface;
    p.vx=0;p.vy=0;p.ground=true;p.airJump=true;p.airDash=true;p.extraDashUsed=false;p.wall=0;p.hook=null;p.drift=0;
    p.park=null;p.pose='';p.flung=0;p.roll=1;p.skyline=false;p.canopy=false;p.invulnerable=1.1;p.dashCd=0;p.grip=0;p.face=1;
    action(p,'idle');
    s.emit('rescue',points(p));
  }
  // Platforms advance in simulation time. Their deck and every passenger
  // share exactly the same displacement, even on the last step of a trip.
  function releaseKnot(s,knot){
    const b=knot.load;
    if(b.openAt!=null)return;
    b.openAt=s.time;
    const bridge=b===s.bridge;
    if(bridge)b.goneUntil=s.time+.74;
    s.emit(bridge?'bridge':'rope',{x:knot.x,y:knot.y,face:s.p.face});
  }
  // Environmental impacts only interrupt patrols. They neither grant a
  // kill nor overwrite a longer stun already earned from the freight.
  function stunPatrol(s,x,y,radius,seconds,source){
    let count=0;
    for(const e of s.enemies){
      if(e.boss||e.hp<=0||abs(e.x-x)>radius)continue;
      if(source==='glass'?e.y<y+20||e.y>y+365:abs(e.y-y)>=34)continue;
      if(e.action==='stunned'&&e.duration-e.actionTime>=seconds)continue;
      e.hitAt=s.time;e.hitDir=unit(e.x-x,-e.face);e.hitPower=185;e.hitSource=source;
      e.hitCombo=0;e.hitCrossCut=e.hitPlunge=e.hitPassCut=e.hitRiposte=e.hitAir=e.hitHigh=false;
      e.flash=.085;e.push=e.hitDir*185;e.vx=0;e.sentry=null;
      action(e,'stunned',seconds);
      count++;
    }
    return count;
  }
  function transitStep(s,dt){
    if(s.bridge&&s.time>=s.bridge.goneUntil&&s.bridge.goneUntil){
      s.bridge.goneUntil=0;
      s.emit('latch',{x:s.bridge.x+s.bridge.w,y:s.bridge.y});
    }
    for(const c of s.cargo){
      if(c.spent||c.openAt==null||s.time-c.openAt<.44)continue;
      c.spent=true;
      const count=stunPatrol(s,c.x,c.baseY,155,1.30,'cargo');
      s.emit('cargo',{x:c.x,y:c.baseY,variant:c.variant,count});
    }
    const p=s.p;
    for(const b of s.rides){
      b.prevY=b.y;
      if(b.move){window.RainParkour.carry(s,b,dt);continue}
      if(b.lift){
        b.y=b.startY+b.lift.span*sin(s.time*b.lift.tempo);
        b.vy=(b.y-b.prevY)/dt;
        if(p.surface===b)p.y=b.y;
        if(p.safe.surface===b)p.safe.y=b.y;
        continue;
      }
      if(b.kind==='skiff'||b.kind==='sling'){
        const oldX=b.x,weight=p.surface===b,skiff=b.kind==='skiff';
        // Follow the swell without quantizing deck or passenger coordinates.
        // Damp the local kick from a landing separately from the tide.
        const phase=s.time*(skiff?1.84:1.32)+b.phase;
        const dy=(weight?(skiff?6:3):0)-(b.load||0);
        b.loadV=((b.loadV||0)+dy*142*dt)*Math.exp(-7.9*dt);
        b.load=(b.load||0)+b.loadV*dt;
        b.x=b.startX+(skiff?18:33)*sin(phase);
        b.y=b.startY+b.load+(skiff?12*cos(phase*1.08)+3*sin(phase*2.3):22*cos(phase)+3*sin(phase*1.6));
        b.vx=(b.x-oldX)/dt;b.vy=(b.y-b.prevY)/dt;
        if(weight){p.x+=b.x-oldX;p.y=b.y}
        if(p.safe.surface===b){p.safe.x+=b.x-oldX;p.safe.y=b.y}
        continue;
      }
      if(b.kind==='glass'){
        if(b.chainAt&&s.time>=b.chainAt){
          b.chainAt=0;
          if(!b.stress&&!b.goneUntil){
            b.stress=s.time;
            s.emit('crack',{x:b.contactX,y:b.y,face:p.face});
          }
        }
        if(b.goneUntil){
          if(s.time>=b.goneUntil)b.goneUntil=0;
        }else if(b.stress&&s.time-b.stress>=.69){
          b.stress=0;b.goneUntil=s.time+2.18;
          if(p.surface===b)p.coyote=.154;
          s.emit('shatter',{x:b.contactX,y:b.y});
          const count=stunPatrol(s,b.x+b.w*.5,b.y,b.w*.5+15,.92,'glass');
          if(count)trick(s,'glass',b.x+b.w*.5,b.y,p.face,count);
        }
        continue;
      }
      if(b.kind==='awning'){
        const loaded=p.surface===b;
        const dy=(loaded?11:0)-(b.y-b.startY);
        b.springV=((b.springV||0)+dy*414*dt)*Math.exp(-15*dt);
        b.y=clamp(b.y+dt*b.springV,b.startY-6,b.startY+19);
        b.vy=(b.y-b.prevY)/dt;
        if(loaded)p.y=b.y;
        if(p.safe.surface===b)p.safe.y=b.y;
      }
      if(!b.travel)continue;
      // If the player took the high line, the car still has to meet them on
      // the return trip. The same rule also recovers a missed boarding.
      if(!b.active || b.docked){
        let dir=0;
        if(p.ground && !p.surface?.ride && !p.surface?.thin){
          if(b.x===b.startX&&p.x>=b.startX+b.travel+b.w-18)dir=1;
          if(b.x===b.startX+b.travel&&p.x<=b.startX+18)dir=-1;
        }
        if(!dir)continue;
        b.dir=dir;b.active=true;b.waiting=false;b.docked=false;b.age=0;b.boostAt=0;
      }
      const x=b.x,y=b.y;
      // One surge per departure, introduced and released continuously so
      // feet, dispatch lantern and camera stay in their original spaces.
      const pulse=b.boostAt?clamp((s.time-b.boostAt)/1.52,0,1):0;
      b.age+=dt*(1+.78*sin(PI*pulse)**2);
      const u=clamp(b.age/(b.travel/(b.kind==='winch'?407:550)+.32),0,1);
      const arrival=u*u*(3-2*u),progress=b.dir===1?arrival:1-arrival;
      b.x=b.startX+progress*b.travel;
      b.y=b.startY-progress*b.rise;
      b.vx=(b.x-x)/dt;b.vy=(b.y-y)/dt;
      if(p.surface===b){p.x+=b.x-x;p.y+=b.y-y}
      if(p.safe.surface===b){p.safe.x+=b.x-x;p.safe.y+=b.y-y}
      if(u===1){
        b.docked=true;b.vx=b.vy=0;
        s.emit('arrival',{x:b.x,y:b.y,kind:b.kind});
      }
    }
  }
  function walk(s,input,dt) {
    const p=s.p;
    if(p.hook||p.park?.hang||p.machineMounted&&p.hp>0) return;
    const park=window.RainParkour,deckY=park?.deckY||(b=>b.y);
    const prevX=p.x, prevY=p.y, wasGround=p.ground;
    if(p.action!=='dash') p.vy=min(1210,p.vy+GRAVITY*dt*(p.vy<0?p.liftScale:1));
    if(p.drift){
      p.x+=p.drift*dt;
      p.drift=approach(p.drift,0,dt*920);
    }
    p.x+=p.vx*dt;p.y+=p.vy*dt;
    if(wasGround&&p.surface?.travel&&!p.surface.docked){
      const b=p.surface;
      // When the leading roof is still beyond jumping distance, let the
      // passenger lean into the ride instead of running off the moving car.
      if(b.dir>0&&b.startX+b.travel-b.x>172&&p.x>b.x+b.w-38){
        p.x=b.x+b.w-38;p.vx=0;
      }else if(b.dir<0&&b.x-b.startX>172&&p.x<b.x+38){p.x=b.x+38;p.vx=0}
    }
    const lock=s.lockX;
    p.x=clamp(p.x,lock===null?(s.arriving?-2010:22):lock+27,lock===null?((s.level.link&&s.level.bossKind&&!s.cleared?levels[s.index].width:s.level.width)-21):lock+1253);
    let floor=null,floorY=0;
    p.wall=0;
    const diving=canopyDive(p);
    for(const b of s.surfaces){
      // A deliberate canopy dive breaks through the thin shop galleries.
      // A normal jump still lands on them for the upper route.
      if(diving&&b.thin&&!b.brittle)continue;
      if(b.goneUntil || p.x+18<b.x || p.x-18>b.x+b.w) continue;
      const curved=b.slope||b.dome,top=curved?deckY(b,p.x):b.y;
      const from=curved?deckY(b,prevX):b.ride&&p.surface!==b?b.prevY:b.y;
      // Boots stay on a falling roof line until a jump lifts them.
      const stuck=curved&&wasGround&&p.vy>=0&&(p.surface===b||p.y>top-26);
      if((p.vy>=0||b.ride&&p.vy>=b.vy) && (stuck||prevY<=from+2 && p.y>=top) && (!floor||top<floorY)){
        floor=b;floorY=top;
      } else if(!b.thin && p.y>top+2 && prevY>top+2 && prevY<b.y+(b.solid??max(258,800-b.y))){
        const side=prevX<=b.x-17.9?1:prevX>=b.x+b.w+17.9?-1:0;
        if(side && side*p.vx>=0){
          // Catching a toe on the lip is a step, not a collision.
          if(p.y-top<27&&(input.move||0)*side>0&&p.hp>0&&p.vy>-300){
            floor=b;floorY=top;p.x+=side*4;p.vy=0;continue;
          }
          p.x=side>0?b.x-18:b.x+b.w+18;
          p.vx=0;
          if((input.move||0)*side>0 && p.hp>0) {
            p.wall=side;p.wallSide=side;p.wallAt=s.time;p.flung=0;p.vy=min(185,p.vy);
            if(park?.catchLedge?.(s,b,side,top,input))return;
          }
        }
      }
    }
    if(floor&&floor.brittle&&park.breakDeck(s,floor))floor=null;
    p.ground=!!floor;p.surface=floor;
    if(floor) {
      p.y=floorY;p.drift=0;p.flung=0;p.links=p.cuts=0;
      if(s.slingOrigin){
        s.slingOrigin=null;
      }
      if(p.canopy&&!wasGround){
        if(diving&&p.vy>200){
          const count=stunPatrol(s,p.x,p.y,245,1.12,'canopy');
          trick(s,'canopy',p.x,p.y,p.face,count);
        }
        p.canopy=false;
      }
      if(floor.ride && floor===s.rides[s.level.niche] && !floor.discovered){
        floor.discovered=true;
        s.emit('passage',{id:s.level.id+'-passage'});
      }
      if(floor.ride&&floor.kind==='glass'&&!floor.stress){
        floor.stress=s.time;floor.contactX=clamp(p.x,floor.x+10,floor.x+floor.w-10);
        p.dashCd=0;
        s.emit('crack',{...points(p)});
      }
      if(floor.ride&&floor.travel&&(!floor.active||floor.docked)&&!wasGround){
        const nextDir=floor.x===floor.startX?1:-1;
        if(nextDir*(p.safe.x-(floor.x+floor.w/2))<0 && p.safe.surface!==floor){
          floor.dir=nextDir;
          if(floor.kind==='winch'){
            floor.waiting=true;floor.active=false;floor.docked=false;
          }else depart(s,floor);
        }
      }
      if(!wasGround && p.vy>130 && p.hp>0){
        if(floor.kind==='skiff'||floor.kind==='sling'){
          floor.loadV=min(floor.kind==='skiff'?157:86,p.vy*.182);floor.splash=s.time;
        }
        if(floor.kind==='awning')floor.springV=min(249,p.vy*.31);
        // The same forward boot that touches down starts the following
        // stride. Do not resume an arbitrary pre-jump step in midair.
        p.gait=0;p.landTime=0;p.landingSpeed=p.vy;p.stepCooldown=.11;
        if(p.action==='attack'&&p.plungeSwing===p.swingId&&p.vy>380){
          const power=clamp(.55+.45*(p.deepDive||0),0,1);
          const count=tremor(s,p.x+p.face*40,p.y,92+58*(p.deepDive||0),1+(p.deepDive>.6?1:0),p.face,power);
          s.emit('quake',{x:p.x+p.face*46,y:p.y,face:p.face,power,count,surface:floor.kind});
        }
        p.airHits=0;p.prey=null;
        s.emit('land',{...points(p),velocity:p.vy,surface:floor.kind,plunge:diving||p.action==='attack'&&p.plungeSwing===p.swingId});
      }
      // Anchor the foot cycle and material sounds to distance travelled.
      if(wasGround&&abs(p.vx)>22&&p.action!=='dash'&&p.action!=='hurt'&&p.hp>0){
        const dx=abs(p.x-prevX),speed=abs(p.vx),old=p.gait;
        p.stridePx+=dx;
        const stride=126+98*clamp((speed-110)/320,0,1);
        p.gait=(p.gait+dx/stride)%1;
        if((p.gait>=.5)!==(old>=.5)&&!p.stepCooldown&&p.action!=='attack'){
          p.stepCooldown=.1;
          s.emit('step',{...points(p),surface:floor.kind,speed,foot:p.gait<.5?0:1});
        }
      }
      p.vy=0;p.coyote=.112;p.airJump=true;p.airDash=true;p.extraDashUsed=false;p.wall=0;
      if(!(floor.ride&&floor.kind==='glass')&&!floor.unsafe&&p.x>floor.x+22 && p.x<floor.x+floor.w-22){
        p.safe.x=clamp(p.x,floor.x+96,floor.x+floor.w-96);
        p.safe.y=deckY(floor,p.safe.x);p.safe.surface=floor;
      }
    }
    park?.touch?.(s,input,dt,prevX,prevY,wasGround);
    if(p.hp>0&&(p.y>837||p.vy>300&&park?.lost?.(s)))fallBack(s);
    if(!p.duration){
      const name=p.ground?(abs(p.vx)>22?'run':'idle'):(p.vy<0?'jump':'fall');
      if(p.action!==name)action(p,name);
    }
  }

  // Palace side attacks are anchored to the deck at launch. Never retarget a
  // warning, continue a defeated boss's attack or stack two hits in one step.
  // Each phase drops a piece of the boss's equipment on the old line.
  // It is an opportunity, never an extra source of damage. Catching it
  // prevents the next attack. Ignoring it preserves the entire duel.
  const rites={
    collector:['watch','parry','Parry the toll'],
    ferryman:['anchor','jump','Clear the anchor chain'],
    janissary:['powder','attack','Slice the fuse'],
    cranequeen:['plume','attack','Jump and cut the feather'],
    basilisk:['pearl','bow','Shoot the pearl'],
    emperor:['diadem','dash','Dash through the crown']
  };
  function castRite(s,e,dir){
    const [type,action,text]=rites[e.kind];
    const y=e.surface.y,p=s.p;
    const x=clamp(p.x,e.surface.x+45,e.surface.x+1235);
    const t=type==='watch'||type==='anchor';
    const at=s.time,beat=e.phase===2?1.13:1;
    const distance=type==='pearl'?192:type==='diadem'?149:113;
    e.rite={type,at,dir,impact:beat,limit:t?beat+.14:e.phase===2?1.48:1.31,
      cx:x,cy:y,x:x+dir*distance,y:y-94,distance,from:e.x,fromY:e.y-.55*e.stats.height,
      prompt:{action,text,ready:false},initialSwing:p.swingId};
    riteStep(s,e); // Seed the first painted frame at the launch point.
  }
  function crackRite(s,e,r){
    if(r.hit!=null||e.hp<=0)return;
    r.hit=s.time;
    const p=s.p;
    if(r.type==='watch')counter(s,e,r.dir);
    else{
      p.energy=min(p.maxEnergy,p.energy+22);
      s.emit('guard',{x:r.x,y:r.y,face:r.dir,kind:e.kind,rite:r.type});
    }
    e.crackAt=s.time;
    // A shift owns its motion until the boss lands. He can stagger on
    // landing, but must never freeze in the middle of the arena.
    if(e.shiftTo==null)disrupt(s,e,.86);
  }
  function riteStep(s,e){
    const r=e.rite,p=s.p,t=s.time-r.at,a=t/r.impact;
    if(e.hp<=0||t>=r.limit+.38||(e.shiftTo==null&&r.hit!=null&&s.time-r.hit>=.38)){
      e.rite=null;return;
    }
    if(r.hit!=null||t>r.limit)return;
    const v=clamp(t/.36,0,1),w=1-(1-v)**3;
    const k=r.type;
    if(k==='anchor'||k==='watch'){
      // The returning brass travels in from a visible point. Intersect
      // it with the actual ronin: leaving the original mark is allowed.
      const run=k==='watch'?309:422;
      const high=k==='watch'?107:22;
      const old=r.x;
      r.x=r.cx+r.dir*run*(1-a);
      r.y=r.cy-high-(k==='watch'?103*sin(PI*min(a,1)):0);
      if(t<.22)return;
      const toward=(r.x-p.x)*r.dir;
      const near=abs(toward)<35||(r.x-p.x)*(old-p.x)<0;
      if(k==='watch'){
        r.prompt.ready=toward<.24*run/r.impact+31&&toward>=-35&&!p.parryCd;
        if(near&&p.action==='parry'&&p.y-r.y>=0&&p.y-r.y<145)crackRite(s,e,r);
      }else{
        r.prompt.ready=toward<.53*run/r.impact&&toward>0;
        if(near&&r.cy-p.y>62&&!p.ground)crackRite(s,e,r);
      }
      return;
    }
    // The crane's quill flutters down through the jump arc. It is
    // reachable late in the window, but still needs an airborne cut.
    const drop=k==='plume'?clamp((t-.30)/(r.limit-.30),0,1):0;
    const lift=k==='plume'?214-52*drop+4*sin(11*drop):k==='diadem'?77:k==='pearl'?108+9*sin(5*t):83;
    r.x=r.from+(r.cx+r.dir*(r.distance+(drop?11*sin(drop*7):0))-r.from)*w;
    r.y=r.fromY+(r.cy-lift-r.fromY)*w-62*sin(PI*v);
    const ready=t>=.25;
    const reach=abs(p.x-r.x);
    if(k==='plume'){
      r.prompt.action=p.ground?'jump':'attack';
      r.prompt.text=p.ground?'Leap for the feather':'Cut the feather';
      r.prompt.ready=p.ground||reach<166&&p.y-r.y>=-56&&p.y-r.y<=164;
    }else if(k==='diadem'){
      r.prompt.ready=ready&&reach<=210&&!p.dashCd&&(p.ground||p.airDash||p.wind&&!p.extraDashUsed);
      if(ready&&p.action==='dash'&&reach<38&&abs(p.y-r.y)<102)crackRite(s,e,r);
    }else if(k==='pearl'){
      r.prompt.action=p.energy<21?'attack':'bow';
      r.prompt.text=p.energy<21?(reach>=166?'Close in and cut':'Cut the pearl'):'Shoot the pearl';
      r.prompt.ready=ready&&reach<(p.energy<21?166:700);
    }
    else r.prompt.ready=ready&&reach<166;
  }
  function cutRite(s,p,c){
    const e=s.boss,r=e?.rite;
    if(!r||r.hit!=null||r.initialSwing===p.swingId||s.time-r.at<.25||s.time-r.at>r.limit)return;
    if(r.type!=='powder'&&r.type!=='plume'&&r.type!=='pearl')return;
    if(r.type==='plume'&&p.ground)return;
    const dx=(r.x-p.x)*p.face,dy=p.y-r.y;
    if(dx< -22||dx>c.reach+25||dy< -56||dy>164)return;
    p.contactAt=s.time;p.contactPhase=p.progress;p.contactSwing=p.swingId;
    p.contactDistance=max(14,dx);p.contactHeight=max(14,dy);p.contactMetal=true;
    crackRite(s,e,r);
  }
  function deployTrap(s,e){
    if(e.trap||!e.boss)return;
    const x=e.surface.x, y=e.surface.y, toDeck=v=>clamp(v,x+70,x+1210);
    const marker=toDeck(s.p.x);
    let style,centres,width,duration,top;
    switch(e.kind){
      case 'janissary':
        if(e.move!=='volley')return;
        // Brownout at the marked position. A short jump clears the blast.
        style='mortar';centres=[marker];width=66;duration=1.29;top=74;
        break;
      case 'cranequeen':
        if(e.move!=='rush')return;
        // Her abandoned scabbard flicks a second sword behind the dash.
        style='feather';centres=[toDeck(e.x+e.face*40)];width=79;duration=.91;top=135;
        break;
      case 'basilisk':
        if(e.move!=='slam')return;
        // Two pressure vents at a fixed distance from the jaw.
        style='gusher';centres=[e.x-291,e.x+291].filter(q=>q>x+50&&q<x+1230);
        width=59;duration=1.07;top=181;
        break;
      case 'emperor':{
        if(e.phase===3||e.move!=='volley')return;
        // The throne closes both flanks. Stand your ground between the blades
        // and return the spread, or dash beyond one of the outer swords.
        style='edict';centres=[marker-169,marker+169].filter(q=>q>x+40&&q<x+1240);
        width=43;duration=1.16;top=260;
        break;
      }
      default:return;
    }
    e.trap={style,centres,width,y,top,duration,at:s.time,spent:false};
  }
  function trapStep(s,e) {
    const f=e.trap;
    if(!f)return;
    const age=s.time-f.at;
    if(age>=f.duration+.4||e.hp<=0||e.shiftTo!=null){e.trap=null;return}
    if(age<f.duration||f.spent)return;
    f.spent=true;
    const p=s.p;
    let touch=false;
    for(const x of f.centres){
      s.emit('slam',{x,y:f.y,kind:e.kind,face:e.face});
      if(abs(p.x-x)<f.width&&p.y>f.y-f.top&&p.y<f.y+60)touch=true;
    }
    if(!touch)return;
    if(p.action==='parry'){
      counter(s,e,unit(e.x-p.x,p.braceFace));f.returned=true;
      wound(s,e,3,-e.face,235,'parry');
    }else hurt(s,unit(p.x-e.x,e.face));
  }
  function spawnVolley(s,e) {
    const x=e.x+e.face*32, y=e.y-e.stats.height*.58;
    const n=e.lanes??(e.phase>=2?2:1);
    for(let i=-n;i<=n;i++){
      const speed=e.role==='collector'?410:378;
      shot(s,x,y,e.aim+i*(e.spread??.17),speed,false,e);
    }
    s.emit('fire',{x,y,kind:e.kind,face:e.face});
  }
  function parryWave(s,e,wave){
    // The first impact and both travelling halves share one guard.
    // A rebound already released at long range cannot be called back.
    wave.guarded=true;
    if(e.echo===wave)e.echo=null;
    flair(s,'echo');
  }
  function strikeGround(s,e) {
    const x=e.x+e.face*98, y=e.y-24;
    // A later tide rebounds at the original contact, never at a new target.
    // Both waves reference this specific echo, so returning an old wave
    // cannot cancel the next one.
    if(e.role==='ferryman'&&(e.phase>=2||e.kind==='emperor'))
      e.echo={x,y,at:s.time+(e.phase===2?.86:.76),face:e.face};
    for(const dir of [-1,1]){
      shot(s,x,y,dir===1?0:PI,342+e.phase*34,false,e,1,'wave');
    }
    s.emit('slam',{x,y:e.y,kind:e.kind,face:e.face,power:e.boss?1:.75});
  }
  function rushSpeed(e) {
    return e.move==='rush' ? 885+46*e.phase : 681;
  }
  // The captains' grounded answers replace a close-range wave. The same
  // data governs the blade path, jump clearance and the damage interval.
  const finishes={
    collector:{high:96,reach:139,style:'cane',opener:'pass'},
    ferryman:{high:58,reach:177,style:'trawl',opener:'air'},
    janissary:{high:84,reach:157,style:'kilij',opener:'air'},
    cranequeen:{high:125,reach:143,style:'cross',opener:'pass'},
    basilisk:{high:73,reach:148,style:'bite',opener:'air'},
    emperor:{high:116,reach:133,style:'draw',opener:'pass'}
  };
  function signature(e,distance){
    if(e.phase<2||e.move==='volley')return null;
    const criterion=finishes[e.kind];
    if(!criterion||distance>criterion.reach)return null;
    const n=e.attackNumber;
    switch(e.kind){
      case 'collector':return n%4===2?criterion:null;
      case 'ferryman':return n%3===2?criterion:null;
      case 'janissary':return n%5===3?criterion:null;
      case 'cranequeen':return n%5===2?criterion:null;
      case 'basilisk':return n%6===2?criterion:null;
      case 'emperor':return e.phase===3&&n%3!==2?criterion:null;
    }
    return null;
  }
  function planAttack(s,e,dx) {
    const a=e.stats;
    e.face=unit(dx,e.face);
    e.evaded=false;
    e.vaultGap=abs(dx);
    if(e.boss){
      // Different rhythms give the two guardians different tells, even at low HP.
      const pattern=e.kind==='janissary'?['slam','volley','slam','rush','slam']:
        e.kind==='cranequeen'?['rush','volley','rush','rush','slam']:
        e.kind==='basilisk'?['volley','slam','rush','volley','slam','slam']:
        e.kind==='emperor'?[
          ['slam','volley','volley','slam'],
          ['slam','volley','rush','slam','rush'],
          ['rush','rush','slam','rush']
        ][e.phase-1]:
        e.role==='collector'
        ? ['rush','volley','rush','slam']
        : ['slam','volley','rush','slam','rush','volley'];
      e.move=pattern[e.attackNumber%pattern.length];
      if(e.move==='slam' && abs(dx)>a.reach+90) e.move='rush';
      if(e.move==='rush' && abs(dx)<132) e.move='slam';
      if(e.phase===3&&e.attackNumber%3===2)e.move=abs(dx)<168?'slam':'rush';
      e.finish=signature(e,abs(dx));
      if(e.finish)e.move='slash';
    } else if(e.role==='guard'||e.role==='warden') e.move='slash';
    else if(e.role==='viper'||e.role==='shade') e.move='lunge';
    else if(e.role==='ronin') e.move=abs(dx)>145?'lunge':'slash';
    else if(e.role==='reaper') e.move=abs(dx)<120?'slash':'chain';
    else if(e.role==='heavy') e.move=e.attackNumber%2?'slash':'slam';
    else e.move='shot';
    // These lanes are shared by the pre-shot tell and the launch itself.
    // A gunner has one deliberate shot plus his marked mortar.
    // Narrow the other salvos so the deflection lane remains visible.
    e.lanes=e.move==='volley'?(e.kind==='janissary'?0:
      e.kind==='basilisk'?1:e.kind==='cranequeen'||e.kind==='emperor'?1:e.phase>=2?2:1):
      e.kind==='bronze'||e.kind==='peacock'?1:0;
    // At distance the Peacock first parts its feathers into a V. Holding
    // the centreline lets the first pair pass. A full fan follows next time.
    e.parted=e.kind==='peacock'&&abs(dx)>292&&!(e.attackNumber%2);
    e.spread=e.kind==='bronze'?.145:e.parted?.43:e.kind==='peacock'?.31:e.kind==='basilisk'?.30:e.kind==='cranequeen'?.24:.17;
    e.range=e.finish?e.finish.reach:e.move==='slash'?min(155,a.reach):a.reach;
    if(e.move==='rush' || e.move==='lunge'){
      // Integrate the sine-shaped lunge so the danger line matches contact.
      const edge=e.face>0?e.surface.x+e.surface.w-e.x:e.x-e.surface.x;
      const travel=rushSpeed(e)*a.duration*1.37*2/(PI*1.10);
      e.range=(e.move==='rush'?113:80)+max(0,min(travel,edge-a.r));
    }
    e.setFeet=e.plantBy>s.time;
    e.plantBy=0;
    e.aim=atan2(s.p.y-76-(e.y-a.height*.58),dx);
    e.vx=0;
    e.attackNumber++;
    if(!e.boss&&e.move!=='shot'){s.turnBy=e;s.turnAt=s.time}
    const extra=e.move==='volley'?.08:e.move==='rush'?.06:0;
    action(e,'windup',a.wind+extra-.062*(e.phase-1));
    s.emit('windup',{...points(e),kind:e.kind,move:e.move});
  }
  // Feet relative to the attacker at the upper and lower extent of
  // each running cut. Use the animated strike, not the actor's height.
  const chargeBand={
    collector:[-118,44],ferryman:[-126,60],ronin:[-100,65],
    viper:[-91,65],shade:[-91,65]
  };
  function attackEnemy(s,e) {
    const p=s.p, a=e.stats;
    const rush=e.move==='rush', charge=rush||e.move==='lunge';
    if(charge){
      e.vx=e.face*rushSpeed(e)*sin(PI*min(1,e.progress*1.10))*1.37;
    }
    const slam=e.move==='slam',release=(slam||e.move==='volley')?.28:.18;
    const launching=e.progress>=release&&!e.launched;
    if(launching){
      e.launched=true;
      deployTrap(s,e);
      if(e.move==='shot') {
        const x=e.x+e.face*29,y=e.y-a.height*.58;
        // The chasing camera normally leaves roughly 416 px behind the
        // runner. Don't fire out of view if a dash took them past the tell.
        if(p.x-e.x>372||e.x-p.x>700){e.vx=0;action(e,'recover',.4);return}
        if(!e.parted)shot(s,x,y,e.aim,(e.role==='hunter'?407:338)*(1.055+.012*s.index),false,e);
        if(e.kind==='peacock'||e.kind==='bronze'){
          const spread=e.spread;
          for(const sign of [-1,1])shot(s,x,y,e.aim+spread*sign,344,false,e);
        }
        s.emit('fire',{x,y,face:e.face,kind:e.kind});
      } else if(e.move==='volley') spawnVolley(s,e);
      else if(e.move==='slam') strikeGround(s,e);
      else s.emit('swipe',{...points(e),kind:e.kind});
    }
    if(!e.evaded&&charge&&p.action==='dash'&&p.face===-e.face&&
      e.progress>=.10&&e.progress<.89&&abs(p.x-e.x)<80&&abs(p.y-e.y)<130){
      // Passing a committed charge is a different opening from a parry:
      // the pursuer finishes moving and remains vulnerable from behind.
      e.evaded=true;e.openBack=s.time+.83;p.energy=min(p.maxEnergy,p.energy+8);
    }
    if(!e.hit && e.progress>=release && e.progress<=(charge?.9:.59) && e.move!=='shot' && e.move!=='volley'){
      const gap=(p.x-e.x)*e.face;
      const reach=charge?(rush?113:80):e.range;
      // The ground strike lands once on the marked point. After that
      // only the two moving waves can catch a landing or a cross-over.
      const band=charge&&chargeBand[e.role],dy=p.y-e.y;
      const finish=e.finish&&e.move==='slash';
      const contact=slam
        ? launching&&abs(gap-98)<=64&&dy> -64&&dy<72
        : finish ? gap>=0&&gap<=reach&&dy>=-e.finish.high&&dy<80
        : gap>=-12&&gap<=reach&&(band?dy>=band[0]&&dy<=band[1]:dy> -a.height*.88&&dy<114);
      if(contact){
        e.hit=true;
        if(p.action==='parry'){
          counter(s,e,unit(e.x-p.x,p.braceFace));
          // A guard on the outer edge may expire before the wave
          // arrives. A lethal counter also clears shots immediately.
          if(slam&&e.echo)parryWave(s,e,e.echo);
          wound(s,e,e.boss?3:2,-e.face,290,'parry');
        } else {
          const hp=p.hp;
          hurt(s,unit(p.x-e.x,e.face)*(e.move==='chain'?-1:1));
          e.connected=p.hp<hp;
        }
      }
    }
    // The Viper's blade reaches the player before the body does. Once it
    // connects, decelerate into the stagger instead of skating through it.
    // A dodge or a deliberate cross-over still goes through freely.
    if(e.move==='lunge'&&e.connected&&e.action==='attack'&&p.action!=='dash'&&e.kind!=='railhunter'){
      const space=(p.x-e.x)*e.face;
      if(space>=0 && abs(p.y-e.y)<114)
        e.vx=e.face*min(e.vx*e.face,max(0,space-50)*18);
    }
    if(e.progress>=1 && e.action==='attack'){
      e.vx=0;
      action(e,'recover',a.wait-(e.phase-1)*.10);
      // When the serpent reaches a wall, let the spine recoil as the bite
      // ends. Open a punishable gap while the original recovery clock runs.
      if(e.kind==='basilisk'&&e.move==='rush'&&abs(p.x-e.x)<129){
        const wall=p.x-e.surface.x<168?-1:e.surface.x+e.surface.w-p.x<168?1:0;
        if(wall&&wall===e.face){
          e.backstepPx=139-(p.x-e.x)*wall;
          e.backstep=0;
        }
      }
      // A missed hammer beside the curtain leaves both figures stacked
      // against it. Catch the weight on the rear foot and reset one
      // blade apart during the usual recovery. Keep the player's space.
      if(!e.connected&&e.role==='heavy'&&s.arena&&e.fight===s.arena.n&&
          s.arena.x1-p.x<100&&e.face===1&&p.x>=e.x&&p.x-e.x<(a.reach-5)){
        const room=e.x-e.surface.x-a.r;
        e.backstepPx=max(0,min(108,a.reach-(p.x-e.x),room));
        e.backstep=0;
      }
      // A missed jet charge exhausts the rail hunter. Leave its back
      // facing the runner for one punishable beat instead of snapping
      // round in place. Other fighters keep their normal catch step.
      if(e.kind==='railhunter'&&e.move==='lunge'&&!e.connected){
        e.exhaustAt=s.time;
        if((p.x-e.x)*e.face<0){e.openBack=s.time+a.wait;return}
      }
      // A lunge may end inside the player's silhouette. Step back on the
      // same deck, within normal recovery. A new hit interrupts the step.
      if(!e.evaded&&e.move==='lunge' && abs(p.x-e.x)<77 && abs(p.y-e.y)<105){
        e.face=unit(p.x-e.x,e.face);
        const room=e.face>0?e.x-e.surface.x-a.r:e.surface.x+e.surface.w-a.r-e.x;
        e.backstepPx=max(0,min(60,77-abs(p.x-e.x),room));
        e.backstep=0;
      }
    }
  }
  // Distance to a melee patrol on the same deck that stands nearer the
  // player than this one, when the two are close enough to overlap.
  function crowded(s,e,d){
    for(const o of s.enemies){
      if(o===e||o.hp<=0||o.boss||o.surface!==e.surface||
         o.role==='drone'||o.role==='hunter'||o.role==='engineer')continue;
      const gap=abs(o.x-e.x), od=abs(s.p.x-o.x);
      if(gap<64&&(od<d||od===d&&o.seed<e.seed))return gap;
    }
    return Infinity;
  }
  function chase(s,e,dx,dy,dt) {
    const a=e.stats, d=abs(dx);
    const far=e.role==='hunter'||e.role==='drone'||e.role==='engineer';
    // Do not pin the runner to either lock. Reclaim one sword length of
    // floor on the boss's OWN feet between blows, never during a live tell.
    // The endpoint is fixed at commitment so a dash out cannot drag him.
    if(e.boss){
      const left=e.surface.x,right=left+e.surface.w;
      const wall=s.p.x-left<168?-1:right-s.p.x<168?1:0;
      if(!e.yielding&&wall&&d<136&&s.time>=(e.yieldUntil||0)){
        const space=e.kind==='basilisk'?186:161;
        e.yielding={side:wall,x:s.p.x-wall*space,until:s.time+.86};
        e.yieldUntil=s.time+1.2;
      }
      if(e.yielding){
        const b=e.yielding,gap=(e.x-b.x)*b.side;
        if(gap>3&&s.time<b.until&&wall===b.side){
          e.face=unit(dx,e.face);e.push=0;
          e.vx=-b.side*min(448,gap*13,abs(e.vx)+dt*3200);
          return;
        }
        e.vx=0;e.yielding=null;
      }
    }
    const targetY=abs(dy);
    const within=e.boss?d<660:far?dx<=372&&d<a.reach&&targetY<390:d<a.reach-5&&targetY<133;
    if(e.kind==='sentinel'&&!e.woken){
      if(d>395&&e.hp===e.maxHp){e.vx=0;return}
      e.woken=true;e.cooldown=max(e.cooldown,.16);
    }
    if(e.sentry){
      if(d>385&&e.hp===e.maxHp&&!e.sentry.spent){e.face=unit(dx,e.face);e.vx=0;return}
      e.sentry=null;
    }
    // Melee patrols take turns: a second blade waits a beat after another
    // patrol's tell instead of starting on the same frame.
    let turn=e.boss||far||s.turnBy===e||!(s.turnBy?.hp>0)||s.time-(s.turnAt??-9)>=.26;
    // Tells differ in length, so spacing the starts is not enough: a short
    // tell begun after a long one could land on the same beat. Keep this
    // blow at least 0.26 s behind every blade that is already winding up.
    if(turn&&!e.boss&&!far&&e.cooldown===0&&within){
      for(const o of s.enemies){
        if(o===e||o.boss||o.hp<=0||o.action!=='windup'||o.move==='shot')continue;
        if(a.wind<o.duration-o.actionTime+.26){turn=false;break}
      }
    }
    if(e.cooldown===0 && within && turn){
      // A visible service pulse replaces a shot. Each mechanic carries two
      // cells, so there is no infinite healing loop between patrols.
      if(e.role==='engineer'&&(e.repairs||0)<2){
        for(const ally of s.enemies){
          if(ally.hp<=0||ally.hp>=ally.maxHp||!['drone','hunter','heavy'].includes(ally.kind))continue;
          if(abs(e.x-ally.x)>410||abs(e.y-ally.y)>255)continue;
          ally.hp=min(ally.hp+2,ally.maxHp);
          e.repairs=(e.repairs||0)+1;e.repairAt=s.time;e.patient=ally;
          e.face=unit(ally.x-e.x,e.face);e.vx=0;e.cooldown=1.35;
          action(e,'idle');return;
        }
      }
      planAttack(s,e,dx);
      return;
    }
    e.face=unit(dx,e.face);
    const spacing=far?330:e.boss?105:62;
    let speed=(d>spacing?e.face:0)*a.speed;
    if(far && d<170) speed=-e.face*a.speed;
    if(!far && targetY>240 && !e.boss) speed=0;
    // Two blades never stand inside each other. The patrol further from
    // the player holds a pace behind the nearer one, and eases back if a
    // lunge or a ledge has left them overlapping. Reach covers the gap.
    if(!far && !e.boss){
      // Stop at 46 units and stay stopped until 64, so a rear patrol
      // does not stutter while the one in front shuffles.
      const gap=crowded(s,e,d);
      if(gap<46)e.held=true;
      else if(gap>=64)e.held=false;
      if(gap<30)e.parting=true;
      else if(gap>=40)e.parting=false;
      if(e.parting)speed=-e.face*a.speed*.55;
      else if(e.held&&speed*e.face>0)speed=0;
    }
    e.vx=approach(e.vx,speed,dt*1100);
  }
  function wakeBoss(s,e){
    const p=s.p;
    if(p.x<s.level.arenaX+35||!p.ground)return false;
    e.awake=true;s.boss=e;s.lockX=s.level.arenaX;
    p.safe={x:e.surface.x+112,y:e.surface.y,surface:e.surface};
    s.emit('boss',{...points(e),kind:e.kind});
    brains[e.kind]?.wake?.(s,e);
    return true;
  }
  function enemyStep(s,e,dt) {
    // On the way in from a roof, a doorway or a cable (encounters.js).
    if(e.entry&&window.RainArena.enter(s,e,dt))return;
    // A sleeping guard (scenes-c.js) neither sees nor steps.
    if(e.doze&&e.hp>0){e.flash=tick(e.flash,dt);e.vx=0;if(e.action!=='idle')action(e,'idle');return}
    if(e.boss&&brains[e.kind]?.step){
      e.flash=tick(e.flash,dt);
      if(e.hp<=0||e.awake||wakeBoss(s,e))brains[e.kind].step(s,e,dt);
      return;
    }
    if((e.fling||e.hp>0&&(e.action==='down'||e.action==='rise'||e.action==='wall'))&&flungStep(s,e,dt))return;
    const mind=minds[e.kind];
    if(mind){mind.step(s,e,dt);return}
    const p=s.p, a=e.stats;
    e.flash=tick(e.flash,dt);
    // Fan dancers vault instead of skating over a ground opponent. During
    // the apex a crouched silhouette clears the blade. An interrupted vault
    // descends in the original world, not relative to a moved target.
    if(e.kind==='silk'||e.kind==='cranequeen'){
      const vault=e.action==='attack'&&(e.move==='lunge'||e.move==='rush');
      const h=e.kind==='silk'?87:(e.vaultGap??0)>300?74:48;
      const y=vault?e.originY-h*sin(PI*clamp((e.progress+.03)/.90,0,1)):
        min(e.originY,e.y+650*dt);
      e.vy=(y-e.y)/dt;e.y=y;
    }
    if(e.hp<=0){
      e.echo=null;
      advance(e,dt);
      // Carry the impact through the collapse, including the killing blow.
      const side=e.role==='drone'?85:-a.r;
      e.x=clamp(e.x+e.push*dt,e.surface.x-side,e.surface.x+e.surface.w+side);
      e.push=approach(e.push,0,dt*1510);
      // Bring the mirror origin down with a fallen flier so its body and
      // loose wings stay inside the actor layer as they reach the roof.
      if(e.role==='drone')window.RainFall?.descend?.(e,dt,s);
      if(e.progress>=1)e.removed=true;
      return;
    }
    const dx=p.x-e.x, dy=p.y-e.y;
    if(e.rite)riteStep(s,e);
    if(e.trap)trapStep(s,e);
    if(e.hp<=0)return;
    if(e.echo&&s.time>=e.echo.at){
      const {x,y,face}=e.echo;
      e.echo=null;
      for(const dir of [-1,1])shot(s,x,y,dir===1?0:PI,reboundSpeed,false,e,1,'wave',true);
      trick(s,'echo',x,y+24,face);
    }
    if(e.boss && !e.awake && !wakeBoss(s,e))return;
    if(!e.boss && (abs(dx)>965 || s.lockX!==null)){
      e.vx=0;
      if(e.action!=='idle')action(e,'idle');
      return;
    }
    advance(e,dt);
    if(e.shiftTo!=null){
      const t=e.progress;
      if(e.kind==='emperor'){
        const u=t*t*(3-2*t);
        e.stats.height=e.oldHeight+((e.phase===2?213:171)-e.oldHeight)*u;
        e.stats.r=e.oldRadius+((e.phase===2?47:33)-e.oldRadius)*u;
      }
      const next=e.shiftFrom+(e.shiftTo-e.shiftFrom)*t*t*(3-2*t);
      e.vx=(next-e.x)/dt;
      e.face=unit(e.vx,e.face);
      e.stridePx+=abs(next-e.x);
      e.x=next;
      if(t===1){
        e.vx=0;e.shiftTo=null;e.face=unit(s.p.x-e.x,e.face);
        if(e.rite?.hit!=null)disrupt(s,e,.86);
        else action(e,'idle');
      }
      return;
    }
    e.cooldown=tick(e.cooldown,dt);
    const flying=e.role==='drone';
    if(flying){
      const height=e.originY+sin(s.time*2.6+e.seed)*19+
        (e.kind==='leech'?24*sin(s.time*1.7+e.seed):0)+(e.lag||0);
      if(e.lag)e.lag=approach(e.lag,0,dt*210);
      e.vy=(height-e.y)/dt;
      e.y=height;
    }
    if(e.action==='windup'){
      // A blade commits when lifted. Only sights can track a sidestep.
      if(e.progress<.63 && (e.move==='shot'||e.move==='volley')){
        e.face=unit(dx,e.face);
        // Lead a runner only during the visible aiming window. Freeze before release.
        const lead=e.move==='shot'&&p.ground&&abs(dx)>240?clamp(p.vx*(.11+.014*s.index),-75,75):0;
        e.aim=atan2(p.y-76-(e.y-a.height*.58),dx+lead);
      }
      if(e.progress>=1){
        // A marksman never looses a bolt at a target that has left the
        // screen during the tell. He lowers the weapon and aims afresh.
        if(e.move==='shot'&&(dx>372||dx< -700)){
          e.vx=0;e.cooldown=max(e.cooldown,.4);
          action(e,'idle');
        }else{
          e.launched=false;e.hit=false;e.connected=false;
          action(e,'attack',a.duration);
        }
      }
    } else if(e.action==='attack') {
      attackEnemy(s,e);
      // A contact parry can start a phase change inside this step.
      // The slide owns its clock now. Ordinary gait would see zero
      // velocity, reset it to idle and leave the boss pinned in place.
      if(e.shiftTo!=null)return;
    }
    else if(e.action==='recover'||e.action==='hurt'||e.action==='stunned'){
      if(e.backstepPx && e.backstep<1){
        const t=min(1,e.actionTime/(e.role==='heavy'?0.54:.31)), u=t*t*(3-2*t);
        e.x-=e.face*e.backstepPx*(u-e.backstep);
        e.backstep=u;
      }
      // Patrols that attack in place never reach the chase. Ease the rear
      // one back during its own recovery so the pair reads as two figures.
      if(!e.boss&&!flying&&e.move!=='shot'){
        const back=e.action==='recover'&&!(e.backstepPx&&e.backstep<1)&&crowded(s,e,abs(dx))<30;
        if(back)e.vx=approach(e.vx,-unit(dx,e.face)*a.speed*.55,dt*1100);
        else if(e.easing)e.vx=0;
        e.easing=back;
      }
      if(e.progress>=1)action(e,'idle');
    } else if(abs(dx)<750 || e.boss) chase(s,e,dx,dy,dt);
    else e.vx=0;
    e.push=approach(e.push,0,dt*830);
    const side=flying?85:-a.r;
    const low=e.surface.x-side, high=e.surface.x+e.surface.w+side;
    const next=e.x+(e.vx+e.push)*dt;
    const lastX=e.x;
    e.x=clamp(next,low,high);
    // Decide gait after the world has constrained movement. At an edge,
    // pressing forward cannot restart the idle animation every frame.
    if(e.action==='run'||e.action==='idle'){
      const moving=abs(e.vx)>8&&e.x!==lastX;
      if(moving!==(e.action==='run'))action(e,moving?'run':'idle');
      if(moving)e.stridePx+=abs(e.x-lastX);
    }
    if(next!==e.x){e.vx=0;e.push=0;if(e.action==='run')action(e,'idle')}
  }
  function shotsStep(s,dt) {
    const p=s.p;
    for(let i=s.shots.length-1;i>=0;i--){
      const q=s.shots[i];
      if(!q)continue;
      q.life-=dt;
      if(q.tick)q.tick(s,q,dt);
      q.x+=q.vx*dt;q.y+=q.vy*dt;
      if(q.kind==='arrow'){
        // Include the first stretch from the hero out to the drawn point. Find
        // the nearest intersection even when two silhouettes overlap.
        const span=dt+(q.trail===0?63/1050:0);
        q.trail=min(1,q.trail+dt*11);
        let near=span,enemy=null;
        // The highlighted rigging hangs in front of the patrol.
        if(!q.fixture)for(const e of s.enemies){
          if(e.hp<=0 || e.hidden || (e.boss&&!e.awake) || q.pierced?.includes(e))continue;
          const r=e.stats.r+5;
          if(abs(e.x-q.x)>r+abs(q.vx)*span)continue;
          const x0=(q.x-e.x-r)/(q.vx||1e-9),x1=(q.x-e.x+r)/(q.vx||1e-9);
          const y0=(q.y-e.y-5)/(q.vy||1e-9),y1=(q.y-e.y+e.stats.height+5)/(q.vy||1e-9);
          const entry=max(0,min(x0,x1),min(y0,y1)),leave=min(span,max(x0,x1),max(y0,y1));
          if(entry<=leave&&span-leave<=near){near=span-leave;enemy=e}
        }
        if(s.index>=14&&(s.boss?brains[s.boss.kind]?.arrow?.(s,s.boss,q,span,near):window.RainFoes3?.arrow(s,q,span,near))){q.life=0;enemy=null}
        if(q.life>0&&s.arena&&window.RainLanterns?.arrow(s,q,span,near)){q.life=0;enemy=null}
        if(q.life>0)for(const k of s.knots){
          if(k.load.openAt!=null||(q.fixture&&q.fixture!==k))continue;
          const dx=k.x-q.x,dy=k.y-q.y;
          const back=clamp(-(dx*q.vx+dy*q.vy)/(1050*1050),0,span);
          if(back>=span-near&&(dx+back*q.vx)**2+(dy+back*q.vy)**2<30**2){
            releaseKnot(s,k);q.life=0;enemy=null;break;
          }
        }
        if(q.life>0&&s.post&&!s.post.open&&(!q.fixture||q.fixture===s.post)){
          const m=s.post,dx=m.x-q.x,dy=m.y-q.y;
          const back=clamp(-(dx*q.vx+dy*q.vy)/(1050*1050),0,span);
          if(back>=span-near&&(dx+back*q.vx)**2+(dy+back*q.vy)**2<35**2){
            m.unsealed=s.time;m.open=true;q.life=0;enemy=null;
            take(s,4,m.id,m.x,m.y);
            s.emit('manifest',{x:m.x,y:m.y,face:p.face});
          }
        }
        const r=s.boss?.rite;
        if(q.life>0&&r?.type==='pearl'&&r.hit==null&&s.time-r.at>=.25&&s.time-r.at<=r.limit){
          const dx=r.x-q.x,dy=r.y-q.y;
          const back=clamp(-(dx*q.vx+dy*q.vy)/(1050*1050),0,span);
          if(back>=span-near&&(dx+back*q.vx)**2+(dy+back*q.vy)**2<35**2){
            crackRite(s,s.boss,r); // Piercing a hollow pearl never consumes the shot.
          }
        }
        if(enemy){
          const e=enemy;
          if(q.pierced)q.pierced.push(e);else q.life=0;
          const offX=(q.x-q.vx*(span-near)-e.x)*.55,offY=clamp(q.y-q.vy*(span-near)-e.y,-e.stats.height+8,-14);
          const weak=q.freeAim?weakPoint(e):null;
          const precise=weak!=null&&abs(offY+e.stats.height*weak)<15;
          e.pin={x:offX,y:offY,angle:q.a,at:s.time,precise,metal:surfacesByKind[e.kind]==='machine'};
          wound(s,e,q.heavy&&e.boss?q.damage-1:q.damage,unit(q.vx),q.heavy?420:174,'bow',{type:q.heavy?'heavyArrow':'arrow',power:q.heavy?.8:.32,charged:!!q.heavy,
            last:!!q.heavy,angle:q.a,loft:q.heavy?[360,-250]:null});
          if(q.chain)q.chain(s,e,q);
        }
      }else if(q.friendly){
        for(const e of s.enemies){
          if(e.hp<=0 || e.hidden || (e.boss&&!e.awake) || abs(e.x-q.x)>e.stats.r+q.r) continue;
          if(q.y>e.y+q.r || q.y<e.y-e.stats.height-q.r) continue;
          q.life=0;
          if(q.source===e&&(e.role==='drone'||e.role==='engineer')&&q.returnOf==='bolt')discharge(s,e);
          wound(s,e,q.damage,unit(q.vx),174,'parry');
          const seal=q.source===e&&e.role==='collector'&&q.returnOf==='bolt';
          if(seal)flair(s,'seal');
          if(seal&&e.hp>0&&e.shiftTo==null&&s.time-(e.sealAt??-2)>1.1){
            e.sealAt=s.time;e.vx=0;
            action(e,'stunned',1.14);
            trick(s,'seal',e.x,e.y-e.stats.height*.55,e.face);
          }
          break;
        }
      } else if(abs(q.x-p.x)<30+q.r && q.y>p.y-130-q.r && q.y<p.y+q.r){
        if(q.mortal==='needle'||q.mortal==='rivet'){
          if(p.action==='dash'||p.hook)q.slipped=true;
          if(q.slipped)continue;
        }
        // A dodged pin must carry on to the wall. It becomes a grapple
        // point or a step, rather than evaporating on contact with a dash.
        // Reflect every half caught by the same guard. A later contact
        // with the already guarded wave can neither hurt nor pay twice.
        if(p.action==='parry'&&(!q.echo?.guarded||p.deflected)){
          if(q.kind==='wave'&&q.echo&&!q.echo.guarded)parryWave(s,q.source,q.echo);
          counter(s,q.source,unit(-q.vx,p.braceFace));
          const dest=q.source;
          const angle=dest?atan2(dest.y-dest.stats.height*.56-q.y,dest.x-q.x):atan2(-q.vy,-q.vx);
          q.friendly=true;q.vx=cos(angle)*870;q.vy=sin(angle)*870;
          q.returnOf=q.kind;q.kind='return';q.life=1.7;q.damage=3;
          if(dest?.boss && abs(dest.x-q.x)<135) dest.hit=true;
        } else {
          if(!q.echo?.guarded){
            const hp=p.hp;
            hurt(s,unit(q.vx));
            if(q.source?.kind==='leech'&&p.hp<hp){
              const target=q.source;
              if(target.hp>0&&p.energy>=16){
                target.siphon={at:s.time,x:p.x,y:p.y-82};
                target.hp=min(target.maxHp,target.hp+2);
              }
              p.energy=max(0,p.energy-16);
            }
          }
          q.life=0;
        }
      }
      if(q.life<=0 || q.y>775 || q.y<min(-300,p.y-700) || abs(q.x-p.x)>1420)s.shots.splice(i,1);
    }
  }
  function interact(s) {
    const p=s.p, level=s.level;
    for(const item of level.pickups){
      if(item.taken || abs(item.x-p.x)>53 || item.y<p.y-156 || item.y>p.y+11)continue;
      if(item.kind==='heart' && !heal(s,item.x,item.y))continue;
      item.taken=true;
      if(item.kind==='coin')take(s,1,item.id,item.x,item.y);
      else if(item.kind==='relic')s.emit('relic',{x:item.x,y:item.y,id:item.id,amount:5});
    }
    if(s.cleared && !s.finishDelay && p.x>=level.exit.x-24 && (level.link || (p.ground && abs(p.y-level.exit.y)<4))){
      s.done=true;
      s.emit('exit',{index:s.index,x:p.x,y:p.y});
    }
  }
  function update(s,input,dt) {
    if(s.done||dt<=0)return;
    const p=s.p;
    s.time+=dt;
    p.jumpTime+=dt;p.landTime+=dt;p.stepCooldown=tick(p.stepCooldown,dt);
    s.finishDelay=tick(s.finishDelay,dt);
    // Power creeps back along the line with each sealed district. The ferry
    // has a deliberate, frame-rate independent progression after victory.
    if(s.restoreTime>=0){
      s.restoreTime+=dt;
      const u=min(1,s.restoreTime/2.6);
      s.gridPower=.10+.90*u*u*(3-2*u);
    }else{
      const goal=s.cleared?1:s.index===6?.10:s.level.bossKind?
        (s.boss?.phase===3?.50:s.boss?.phase===2?.32:.15):s.arenasLeft===1?.5:.1;
      s.gridPower+=(goal-s.gridPower)*(1-Math.exp(-dt*2.7));
    }
    if(s.bossLinger){
      s.bossLinger=tick(s.bossLinger,dt);
      if(!s.bossLinger){s.boss=null;if(s.index%7!==6)s.lockX=null}
    }
    transitStep(s,dt);
    if(s.index===5||s.index===7||s.index===10)for(const item of s.level.pickups){
      if(item.carrier!=null&&!item.taken){
        const deck=s.rides[item.carrier];
        item.x=deck.x+item.dx;item.y=deck.y+item.dy;
      }
    }
    controls(s,input,dt);
    walk(s,input,dt);
    window.RainArena?.hold(s);
    // A visual somersault cannot postpone a command or change a jump arc.
    // Keep turning in the launch direction even when steering back in the air.
    if(p.roll<1){
      if(p.ground)p.roll=1;
      else {
        if(!p.rollExit && (p.duration || p.wall || p.hook))
          p.rollExit=(p.roll<.18?-p.roll:1-p.roll)/.049;
        const next=p.roll+dt*(p.rollExit||1/.397);
        p.roll=next<=0?1:min(1,next);
      }
    }
    if(p.hp<=0) {
      if(p.progress>=1){s.done=true;s.emit('death',points(p))}
      return;
    }
    for(let i=s.enemies.length-1;i>=0;i--){
      const e=s.enemies[i];
      enemyStep(s,e,dt);
      if(e.removed)s.enemies.splice(i,1);
    }
    if(s.index>=14){window.RainFoes3?.step(s,dt);window.RainMortal?.step(s,dt,input)}
    window.RainArena?.step(s,dt);
    if(s.arena)window.RainLanterns?.step(s);
    if(s.wake||s.wakes?.length)window.RainWake?.step(s,dt);
    shotsStep(s,dt);
    if(p.hp>0)interact(s);
    const fixture=(s.knots.length||s.post)?fixtureAhead(s):null;
    s.nearKnot=fixture&&fixture!==s.post?fixture:null;
    if(s.post)s.post.near=fixture===s.post;
    s.bowMark=fixture&&(!s.enemiesFirst||!target(s))?fixture:null;
    s.trick=trickHint(s);
  }

  // At the end of a rush the two figures can share the last metre of
  // the arena. Keep a little room on that side without moving a collider.
  // Ease back towards the centre before a phase change splits the pair.
  function edgeWeight(gap){
    const u=clamp((215-gap)/165,0,1);
    return u*u*(3-2*u);
  }
  function camera(s,cam,dt){
    const link=s.level.link;
    let lift=streetOrigin[s.index];
    if(link){
      const u=clamp((s.p.x-link.start-1200)/3000,0,1);
      lift+=(streetOrigin[s.index+1]+link.arrival-link.floor-lift)*u*u*(3-2*u);
    }
    // Vertical framing lives in parkour.js: baseLift is the street's resting
    // height, frameLift the live one. Both are offsets added to world y.
    s.p.baseLift=lift;
    if(window.RainParkour?.lens)window.RainParkour.lens(s,dt);else s.p.frameLift=lift;
    if(s.arriving&&cam>=0&&s.p.x>510)s.arriving=false;
    const edge=link?s.level.width:s.level.width-1280;
    // The chain pulls the Ferryman beyond the stage. Follow its last arc
    // out over the water, leaving the living swordsman inside the frame.
    const ferry=s.b1;
    if(ferry?.kind==='ferryman'&&ferry.yankAt!=null&&ferry.deadAt!=null&&s.cleared){
      const t=s.time-ferry.deadAt-ferry.yankAt;
      if(t>=.38&&t<2.12){
        const d=ferry.sinkDir;
        const u=clamp((t-.38)/.70,0,1),v=clamp((t-1.66)/.46,0,1);
        const stage=s.level.arenaX;
        const room=(d>0?s.p.x-stage:stage+1280-s.p.x)-74;
        const lean=d*clamp(room,0,220)*u*u*(3-2*u)*(1-v*v*(3-2*v));
        return cam+(stage+lean-cam)*(1-Math.exp(-dt*11));
      }
    }
    if(s.level.bossKind&&s.cleared&&s.p.x>=edge+920){
      const offset=clamp((s.p.x-edge-994)/220,0,1);
      return cam+(edge+offset*offset*(3-2*offset)*100-cam)*(1-Math.exp(-dt*7));
    }
    if(s.lockX==null){
      const extra=640/s.p.frameScale-640,scene=s.arriving?null:window.RainArena?.lens(s,cam,dt);
      if(scene)return clamp(cam+(scene.x-cam)*(1-Math.exp(-scene.rate*dt)),extra,edge-extra);
      return clamp(cam+(s.p.x-416-cam)*(1-Math.exp(-8*dt)),s.arriving?-2500:extra,edge-extra);
    }
    const x=s.p.x-s.lockX,enemy=s.boss;
    let side=0;
    if(enemy&&enemy.hp>0){
      const other=enemy.x-s.lockX, left=min(x,other),right=max(x,other);
      const pad=100;
      // Competing edges cancel out. Never trim a warning at the far wall.
      const lean=pad*(edgeWeight(1280-right)-edgeWeight(left));
      side=clamp(lean,min(0,right-1280+pad),max(0,left-pad));
    }
    return cam+(s.lockX+side-cam)*(1-Math.exp(-dt*9));
  }

  function cross(old,upgrades,emit){
    const {origin,arrival,floor}=old.level.link,p=old.p,dy=arrival-floor;
    const s=create(old.index+1,upgrades,emit,true);
    s.p=p;s.time=old.time;
    // The blade, cape and feet retain their world-space history. A
    // district can change altitude just as much as horizontal origin.
    p.travelOrigin=(p.travelOrigin||0)+origin;
    p.travelOriginY=(p.travelOriginY||0)-dy;
    p.x-=origin;p.y+=dy;p.frameLift-=dy;p.baseLift=streetOrigin[s.index];p.lens=null;
    const apron=s.level.platforms.find(b=>b.x<=p.x&&b.x+b.w>p.x&&!b.thin);
    p.surface=p.ground?apron:null;
    p.safe={x:p.x,y:arrival,surface:apron};
    // Enemies and their fixtures belong to the previous street. Free
    // projectiles and motion in the shared passage belong to the player.
    const shift=q=>({...q,x:q.x-origin,y:q.y+dy});
    for(const q of old.shots)if(q.friendly&&q.kind==='arrow'&&q.life>0){
      const a=shift(q);
      a.fixture=null;a.source=null;
      if(a.pierced)a.pierced=[];
      s.shots.push(a);
    }
    if(old.wakes?.length)s.wakes=old.wakes.map(q=>({
      ...shift(q),hits:[],flash:q.flash.map(shift)
    }));
    if(old.wake&&!old.wake.spent&&old.time<=old.wake.until)
      s.wake={...old.wake,origin:old.wake.origin-origin,y:old.wake.y+dy,anchor:shift(old.wake.anchor)};
    if(Number.isFinite(p.throughX))p.throughX-=origin;
    if(p.clicked)p.clicked=shift(p.clicked);
    if(p.queuedClick)p.queuedClick=shift(p.queuedClick);
    p.drawTarget=p.knotAim=p.tracked=p.prey=p.cordAt=null;
    p.postAim=false;
    if(p.hook){
      const h=p.hook;
      // A live tether uses the Hermite control points sx, ax and X.
      // Support older rails too without inventing NaN endpoints.
      for(const k of ['x','sx','ax','X','startX','endX'])if(Number.isFinite(h[k]))h[k]-=origin;
      for(const k of ['y','sy','ay','Y','startY','endY'])if(Number.isFinite(h[k]))h[k]+=dy;
      if(h.anchor)h.anchor=shift(h.anchor);
    }
    return s;
  }
  window.RainSim={levels,trick,create,cross,update,camera,wound,opening,enlist,weakPoint,hurt,action,launch,fallBack,stunPatrol,foe,
    kit:{castRite,flair,parryWave,heal,combos,actors,roles,minds,action,advance,points,hurt,counter,shot,trick,take,opening,disrupt,discharge,stunPatrol,crowded,approach,tick,clamp,unit}};
})();
if(typeof module!=='undefined'&&module.exports)for(const part of ['encounters','lanterns','wake','parkour','fall','newfoes','mortal-art','mortal','foes3','wallguns','patrol','boss1','boss2','boss3','acts-d','scenes-b','scenes-c'])require('./'+part+'.js');
