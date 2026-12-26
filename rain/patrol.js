/* Street patrols of both chapters: senses, footing, group tactics and the
   signature techniques of every ordinary fighter. Captains live elsewhere.
   e.action and e.move keep the painter's vocabulary; e.tech names the move. */
(() => {
 'use strict';
 const sim=window.RainSim,kit=sim.kit;
 const {abs,min,max,sin,cos,atan2,hypot,sqrt,PI}=Math;
 const {action,advance,hurt,counter,shot,approach,tick,clamp,unit,crowded,points,minds}=kit;
 const G=2200;
 const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
 // Repeatable variety: a hash of the fighter and a counter, never a clock.
 const chance=(e,n)=>{const v=sin((e.seed+1.7)*12.9898+n*78.233)*43758.5453;return v-Math.floor(v)};
 const emit=(s,e,name,more)=>s.emit(name,{...points(e),kind:e.kind,...more});

 /* ---------- techniques ----------
    w,d,r  multiples of the fighter's own wind, duration and rest
    abs    fixed windup in seconds (follow-ups)      near,far  choice of distance
    reach,back,top,low  contact box                  step      ground covered
    rush   running cut at v px/s                     peril     cannot be parried
    then   follow-up while the ronin stays close     fire      release callback */
 const TECH={
  slash:{move:'slash'},lunge:{move:'lunge',rush:true},slam:{move:'slam'},chain:{move:'chain'},shot:{move:'shot',fire:bolt},
  baton:{move:'slash'},
  double:{move:'slash',far:150,step:34,d:.92,then:'double2'},
  double2:{move:'slash',abs:.34,step:46,r:1.15},
  bash:{move:'slash',peril:'push',w:1.12,d:1.5,over:.5,r:1.2,near:0,far:205,reach:88,step:128,top:.62,blow:{push:560,lift:210}},
  elbow:{move:'slash',rear:true,abs:.40,d:.9,reach:14,back:98,far:96},
  hurl:{move:'toss',w:1.25,near:0,far:620,high:true,fire:hurl},
  dart:{move:'lunge',rush:true},
  twin:{move:'slash',w:.92,far:158,step:52,d:.8,reach:112,then:'twin2'},
  twin2:{move:'slash',abs:.30,d:.8,step:38,reach:112,r:1.05},
  cross:{move:'lunge',leap:true,w:.72,near:84,far:255,room:true,start:crossOver},
  backstab:{move:'slash',abs:.42,reach:118,step:30,r:1.12},
  bolt:{move:'shot',fire:bolt},
  burst:{move:'shot',w:1.1,d:2.5,near:210,far:600,r:1.2,shots:[.18,.42,.66],fire:bolt},
  kick:{move:'slash',abs:.44,far:112,reach:98,step:22,r:.9,blow:{push:430,lift:190}},
  lob:{move:'toss',w:1.02,near:230,far:640,fire:lob},
  spread:{move:'shot',fire:bolt,lanes:1},
  dive:{move:'dive',w:.92,near:60,far:420,d:2.45,swoop:true,r:1.2},
  latch:{move:'dive',w:.95,near:50,far:400,d:2.3,swoop:true,drain:true,r:1.25},
  ray:{move:'ray',w:1.05,near:70,far:430,d:4.1,beam:true,r:1.25},
  plume:{move:'toss',w:.95,near:60,far:470,d:1.4,fire:plume},
  cut:{move:'slash'},
  fury:{move:'slash',w:.72,far:168,step:56,d:.86,then:'fury2'},
  fury2:{move:'slash',abs:.31,step:52,d:.86,then:'fury3'},
  fury3:{move:'slash',abs:.46,step:62,r:1.45},
  thrust:{move:'slash',w:1.06,near:110,far:226,reach:226,step:26,top:.66,back:-24},
  sweep:{move:'slash',peril:'low',w:1.1,far:178,reach:178,back:46,top:42,r:1.15},
  whirl:{move:'slash',peril:'low',w:1.08,far:150,reach:158,back:158,top:44,d:1.05,r:1.2},
  crescent:{move:'slash',w:1.18,near:120,far:470,fire:crescent},
  vanish:{move:'fade',abs:.34,near:0,far:380,start:vanish},
  emerge:{move:'slash',abs:.50,reach:126,step:30,r:1.18},
  star:{move:'shot',w:1.15,near:170,far:470,d:1.7,shots:[.18,.5],fire:star},
  fan:{move:'toss',w:1.2,near:120,far:430,fire:fan},
  hook:{move:'chain',near:118,then:'reap'},
  reap:{move:'slash',abs:.46,reach:150,step:20,r:1.1},
  pounce:{move:'lunge',leap:true,w:1.02,near:130,far:330,start:pounce},
  draw:{move:'lunge',rush:true,near:140},
  iai:{move:'lunge',rush:true,v:1080,d:1.12,w:1.72,near:150,far:430,r:1.3},
  reply:{move:'slash',abs:.34,reach:146,step:26},
  flurry:{move:'slash',w:.9,far:158,step:44,d:.86,then:'flurry2'},
  flurry2:{move:'slash',abs:.28,step:46,d:.86,then:'flurry3'},
  flurry3:{move:'slash',abs:.52,step:78,r:1.35},
  mine:{move:'toss',w:.95,near:110,far:520,fire:layMine},
  turret:{move:'toss',w:1.2,near:180,far:640,fire:setTurret},
  stomp:{move:'slam',peril:'quake',w:1.05,near:60,far:380,leap:true,start:stomp,r:1.2},
  charge:{move:'lunge',rush:true,peril:'push',w:1.22,d:1.75,v:620,near:150,far:470,r:1.1,blow:{push:690,lift:330}},
  tide:{move:'slam',w:1.12,near:110,far:430,fire:tide},
  jet:{move:'lunge',rush:true},
  jetback:{move:'lunge',rush:true,abs:.42,r:1.25}
 };
 /* ---------- people ----------
    seq    preferred order, first one that suits the distance wins
    close  favourite distance, breath = pause spent regaining it
    hold   distance kept while another blade has its turn
    jump   [climb, gap] in px, turn = reaction when someone slips behind */
 const PEOPLE={
  guard:{seq:['baton','bash','baton','double'],rear:'elbow',close:74,breath:0.12,hold:176,jump:[185,190],turn:.24,startle:.46,bits:['smoke','phone','look','stretch'],escape:'bash',throws:true,radio:true},
  viper:{seq:['dart','twin','cross','dart','twin'],close:165,breath:0.34,hold:205,jump:[320,330],turn:.09,startle:.30,bits:['kata','look','phone'],escape:'flip',flank:true},
  hunter:{seq:['bolt','burst','bolt'],far:true,roam:true,near:'kick',hold:345,jump:[250,300],turn:.16,startle:.40,bits:['look','smoke','tea'],escape:'hop',flee:.42},
  drone:{seq:['bolt','dive','bolt','ray'],far:true,fly:true,breath:.3,hold:250,turn:.08,startle:.34},
  warden:{seq:['cut','bash','cut','sweep'],mad:['fury','bash','cut'],shield:true,rear:'elbow',close:80,breath:0.1,hold:182,jump:[165,180],turn:.28,startle:.40,bits:['look','tea','stretch'],escape:'bash',throws:true},
  shade:{seq:['dart','vanish','star','dart','vanish'],close:190,breath:0.36,hold:225,jump:[340,340],turn:.07,startle:.26,bits:['look','kata'],escape:'vanish',flank:true},
  reaper:{seq:['hook','cut','whirl','hook','cut'],close:150,breath:0.2,hold:240,jump:[210,230],turn:.20,startle:.36,bits:['sharpen','look','smoke'],escape:'whirl'},
  ronin:{seq:['draw','cut','coil','iai','cut'],close:120,breath:0.22,hold:196,jump:[260,280],turn:.13,startle:.30,bits:['kata','tea','look'],flank:true},
  engineer:{seq:['bolt','mine','bolt','turret'],far:true,near:'kick',hold:330,jump:[175,190],turn:.24,startle:.50,bits:['fix','tea','phone'],escape:'hop',flee:.46},
  heavy:{seq:['slam','cut','stomp','sweep'],close:92,breath:0.18,hold:200,jump:[120,150],turn:.40,startle:.50,bits:['stretch','smoke','look'],throws:true,steady:true},
  drowned:{seq:['dart','tide','twin','dart','tide'],close:140,breath:0.34,hold:205,jump:[200,210],turn:.20,startle:.44,bits:['look','stretch','fix'],escape:'hop'},
  palace:{seq:['cut','thrust','sweep','cut','bash'],mad:['fury','thrust','bash'],shield:true,rear:'elbow',close:125,breath:0.16,hold:215,jump:[170,190],turn:.26,startle:.34,bits:['look','kata','tea'],escape:'bash',throws:true},
  silk:{seq:['dart','fan','vanish','dart','twin'],close:195,breath:0.36,hold:220,jump:[340,350],turn:.07,startle:.26,bits:['kata','look'],escape:'flip',flank:true},
  bronze:{seq:['spread','lob','spread'],far:true,near:'kick',hold:360,jump:[200,230],turn:.24,startle:.42,bits:['fix','look','tea'],escape:'hop'},
  peacock:{seq:['fan3','fan3','plume','dive'],far:true,fly:true,breath:.3,hold:290,turn:.10,startle:.34},
  sentinel:{seq:['slam','sweep','cut','stomp'],statue:true,close:100,breath:0.2,hold:210,jump:[100,120],turn:.52,startle:.60,steady:true,throws:true},
  leech:{seq:['bolt','latch','bolt'],far:true,fly:true,breath:.3,hold:215,turn:.06,startle:.24},
  railhunter:{seq:['jet','jet','stomp'],close:230,breath:0.26,hold:255,jump:[300,360],turn:.14,startle:.30,bits:['fix','look','stretch'],escape:'flip'},
  brute:{seq:['slam','cut','charge','stomp'],close:110,breath:0.16,hold:215,jump:[150,190],turn:.34,startle:.44,bits:['stretch','look','smoke'],throws:true,steady:true},
  duelist:{seq:['draw','cut','flurry','coil','iai'],close:130,breath:0.26,hold:200,jump:[280,300],turn:.11,startle:.28,bits:['kata','tea','look'],escape:'flip',flank:true},
  mantis:{seq:['hook','cut','pounce','whirl'],close:170,breath:0.24,hold:235,jump:[320,330],turn:.14,startle:.30,bits:['sharpen','look'],escape:'flip'},
  immortal:{seq:['cut','crescent','bash','thrust'],mad:['fury','crescent','thrust'],shield:true,rear:'elbow',close:110,breath:0.14,hold:205,jump:[210,230],turn:.20,startle:.30,bits:['kata','look'],escape:'bash',throws:true}
 };
 TECH.fan3={move:'shot',fire:bolt,lanes:1,peacock:true};
 const SPREAD={bronze:.145,peacock:.31};
 const flying=e=>e.role==='drone';
 const ranged=t=>t.move==='shot'||t.move==='toss';
 const alive=e=>e.hp>0&&!e.boss;
 // The chasing camera leaves about 416 px behind the runner and 860 ahead.
 // Nobody begins a warning, or releases a blow, outside that picture.
 const staged=(s,e)=>{const dx=s.p.x-e.x;return dx<=372&&dx>=-700&&abs(s.p.y-e.y)<340};
 function techOf(e){
  const t=TECH[e.tech];
  return t&&t.move===e.move?t:TECH[e.move]||TECH.slash;
 }

 /* ---------- modes ---------- */
 function mode(s,e,name){
  if(e.mode===name)return;
  e.mode=name;e.modeAt=s.time;e.bit='';e.mate=null;e.beat=null;
 }
 function engage(s,e){
  if(e.mode==='fight')return;
  mode(s,e,'fight');e.lostFor=0;e.seenX=s.p.x;
 }
 function startle(s,e){
  mode(s,e,'notice');e.vx=0;
  if(e.action==='run')action(e,'idle');
  emit(s,e,'notice');
  // Word travels along the deck, one voice after another.
  let n=0;
  for(const o of s.enemies)if(o!==e&&alive(o)&&PEOPLE[o.kind]&&(o.mode==='patrol'||!o.mode)&&
    abs(o.x-e.x)<540&&abs(o.y-e.y)<300)o.heard=s.time+.22+.17*n++;
 }
 function senses(s,e,dx,dy){
  const p=s.p,m=PEOPLE[e.kind],d=abs(dx),front=dx*e.face>=0;
  if(s.time-e.hitAt<.3)return 2;
  // A sealed fight is not his business, and a runner who got away is gone.
  if(s.arena&&!e.pen)return 0;
  // Inside one, everybody knows where he is; they turn round one by one.
  if(e.pen)return s.time>=(e.heard||0)?2:0;
  if(s.time<(e.boredUntil||0)&&d>150)return 0;
  if(e.hp<e.maxHp&&staged(s,e))return 2;
  if(e.heard&&s.time>=e.heard){e.heard=0;return d<300&&front?2:1}
  if(abs(dy)>360||!staged(s,e))return 0;
  if(e.mode==='statue')return d<395?1:0;
  if(e.sentry)return d<385||e.sentry.spent?2:0;
  if(front&&d<305)return 2;
  if(front&&d<(m.far?690:610))return 1;
  // Someone behind him is only given away by noise.
  if(d<120&&abs(p.vx)>250)return 1;
  if(d<330&&(p.action==='attack'||p.action==='bow'||p.landTime<.1&&p.landingSpeed>820))return 1;
  return !front&&d<62?1:0;
 }

 /* ---------- footing ---------- */
 const firm=b=>!b.goneUntil&&!b.travel&&!b.lift&&!b.loop&&!b.path&&!b.crumble&&!b.waiting&&b.w>=130&&
  !['glass','sling','skiff','awning','winch','tram'].includes(b.kind)&&!(b.ride&&(b.vx||b.vy));
 const solidBelow=(s,x)=>{let y=Infinity;for(const b of s.surfaces)if(!b.goneUntil&&x>=b.x&&x<=b.x+b.w)y=min(y,b.y);return y};
 // Pitched and domed roofs: the height under the boots, not of the ridge.
 const floorAt=(b,x)=>window.RainParkour?.deckY?.(b,x)??b.y;
 // Exact ballistics from the feet to a fixed landing. No one can fall short.
 function fly(s,e,x1,deck,rise,kind,late=0){
  if(e.pen&&min(deck.x+deck.w,e.pen.x1)-max(deck.x,e.pen.x0)>2*e.stats.r+60)x1=clamp(x1,max(deck.x,e.pen.x0)+e.stats.r+30,min(deck.x+deck.w,e.pen.x1)-e.stats.r-30);
  const y1=floorAt(deck,x1),top=min(e.y,y1)-rise;
  const up=e.y-top,T=sqrt(2*up/G)+sqrt(2*(y1-top)/G);
  e.air={x0:e.x,y0:e.y,x1,y1,v:-sqrt(2*G*up),t:0,T,kind,deck,u:0,vx:(x1-e.x)/T,vy:0,late};
  e.crouchAt=null;e.hop=null;e.vx=0;
  emit(s,e,'foeJump',{tech:kind});
 }
 function airStep(s,e,dt){
  const f=e.air;
  f.t=min(f.T,f.t+dt);f.u=f.t/f.T;
  const x=f.x0+(f.x1-f.x0)*f.u,y=f.y0+f.v*f.t+G*f.t*f.t/2;
  f.vx=(x-e.x)/dt;f.vy=e.vy=(y-e.y)/dt;
  e.x=x;e.y=y;
  if(f.t<f.T)return false;
  e.air=null;e.vy=0;e.vx=0;e.y=f.y1;e.surface=f.deck;e.originY=f.y1;
  e.landAt=s.time;e.landPow=clamp((f.y1-f.y0+f.v*f.v/(2*G))/300,.25,1)*(e.role==='heavy'?1:.62);
  emit(s,e,'foeLand',{power:e.landPow,surface:f.deck.kind});
  return true;
 }
 const leashed=(s,e)=>e.watch||e.elite||e.sentry||e.surface.w==null;
 const edgeRoom=(e,dir)=>{
  const low=max(e.surface.x,e.pen?e.pen.x0+30:-Infinity),high=min(e.surface.x+e.surface.w,e.pen?e.pen.x1-30:Infinity);
  return dir>0?high-e.x-e.stats.r:e.x-low-e.stats.r;
 };
 // One hop that brings him nearer to a point. Bounded by his own legs, his
 // district and the arena's edges; the hop itself is announced by a crouch.
 function route(s,e,gx,gy,home=false){
  const m=PEOPLE[e.kind],from=e.surface,r=e.stats.r+12;
  if(!m.jump||leashed(s,e)&&!home)return null;
  const cost=b=>abs(clamp(gx,b.x+r,b.x+b.w-r)-gx)+1.25*abs(b.y-gy);
  const base=e.home||from;
  let best=null,score=cost(from)-70;
  for(const b of s.surfaces){
   if(b===from||!firm(b)||b.x>from.x+from.w+m.jump[1]+60||b.x+b.w<from.x-m.jump[1]-60)continue;
   const rise=from.y-b.y;
   if(rise>m.jump[0]||rise<-430)continue;
   const c=cost(b);
   if(c>=score)continue;
   // Nearest pair of footholds on the two decks.
   const lo=max(from.x+r,b.x+r),hi=min(from.x+from.w-r,b.x+b.w-r);
   let off,on;
   if(lo<=hi){
    // Overlapping storeys: rise through a gallery or step off its lip.
    if(rise>0&&!b.thin)continue;
    off=on=clamp(e.x,lo,hi);
    if(rise<0&&!from.thin)continue;
   }else if(b.x>from.x){off=from.x+from.w-r;on=b.x+r+16}
   else{off=from.x+r;on=b.x+b.w-r-16}
   if(abs(on-off)>m.jump[1]+2*r)continue;
   if(!home&&!e.pen&&(on<base.x-640||on>base.x+base.w+640))continue;
   if(e.pen&&(on<e.pen.x0+30||on>e.pen.x1-30))continue;
   if(solidBelow(s,on)<b.y-1&&!b.thin&&solidBelow(s,on)>b.y-120)continue;
   best={deck:b,off,on};score=c;
  }
  return best;
 }
 // Walk to the lip, sink on the heels, then go. True while occupied.
 function travel(s,e,way,speed,dt){
  if(!way)return false;
  const d=way.off-e.x;
  if(abs(d)>12){walk(e,unit(d)*speed,dt);e.face=unit(d);return true}
  if(e.crouchAt==null){e.crouchAt=s.time;e.hop=way;e.vx=0;e.face=unit(way.on-e.x,e.face)}
  return true;
 }
 function walk(e,v,dt){e.vx=approach(e.vx,v,dt*1100)}

 /* ---------- the group ---------- */
 // One blade leads, the others surround and wait. Whoever struck last goes to
 // the back of the queue, so pressure comes in turns and from both sides.
 function squad(s){
  if(s.squad?.at===s.time)return s.squad;
  const blades=[],guns=[],p=s.p;
  for(const e of s.enemies){
   if(!alive(e)||e.mode!=='fight'||!PEOPLE[e.kind])continue;
   if(PEOPLE[e.kind].far)guns.push(e);
   else if(abs(e.y-p.y)<210&&abs(e.x-p.x)<640)blades.push(e);
  }
  const busy=e=>e.action==='windup'||e.action==='attack';
  const rank=e=>(busy(e)?-9:0)+(e.lastBlow!=null?max(0,3.2-(s.time-e.lastBlow)):0)+abs(e.x-p.x)/420+
   (e.action==='hurt'||e.action==='stunned'||e.action==='recover'?.9:0)+
   (s.turnSide===unit(e.x-p.x)?.45:0);
  for(const e of blades)e.rank=rank(e);
  blades.sort((a,b)=>a.rank-b.rank||a.seed-b.seed);
  blades.forEach((e,i)=>e.place=i);
  const lead=s.index>=5&&blades.length>=3?2:1;
  return s.squad={at:s.time,blades,guns,lead};
 }
 const spell=(e,t)=>t.abs??max(.3,e.stats.wind*(t.w||1));
 // No two blows may land on one beat, whoever throws them.
 function clearBeat(s,e,t){
  const air=ranged(t)||flying(e),mine=spell(e,t)+(air?abs(s.p.x-e.x)/390:0);
  for(const o of s.enemies){
   if(o===e||o.hp<=0||o.boss)continue;
   if(o.action==='windup'){
    const far=ranged(o)||flying(o);
    if(air&&far)return false;
    const left=o.duration-o.actionTime+(far?abs(s.p.x-o.x)/390:0);
    if(abs(left-mine)<.30||!air&&!far&&mine<left+.26)return false;
   }else if(!air&&o.action==='attack'&&!flying(o)&&!ranged(o)&&o.progress<.6&&mine<.34)return false;
  }
  if(air&&s.time-(s.shotAt??-9)<.62)return false;
  return air||s.turnBy===e||!(s.turnBy?.hp>0)||s.time-(s.turnAt??-9)>=.26;
 }

 const dashOf=(e,t)=>(t.v||681)*e.stats.duration*(t.d||1)*1.37*2/(PI*1.10);

 /* ---------- choosing and starting a technique ---------- */
 // A shield bearer sweeps with a shorter weapon than a hammer carrier.
 // Include the runner's leading boot, even when he is turning to retreat.
 function reachOf(e,t){
  if(t===TECH.sweep){
   if(e.kind==='warden')return 142;
   if(e.kind==='palace')return 150;
  }
  return t.reach??(t.move==='slash'?min(155,e.stats.reach):e.stats.reach);
 }
 function fits(s,e,name,d,dy){
  const t=TECH[name],a=e.stats,p=s.p;
  if(!t){
   // The waiting stance is not an attack. It invites one.
   return name==='coil'&&d<210&&d>70&&abs(dy)<60&&s.time>(e.coilAt??-9)+4;
  }
  const far=t===TECH.sweep?reachOf(e,t):t.far??(t.move==='slash'?min(155,a.reach)-5:a.reach-5);
  if(d>=far||d<(t.near||0))return false;
  if(ranged(t)||flying(e))return abs(dy)<(PEOPLE[e.kind].far||name==='hurl'?390:110);
  if(abs(dy)>=133)return false;
  if(t.leap&&!(p.ground&&abs(dy)<8))return false;
  if(t.rush&&d>dashOf(e,t)+62)return false;
  if(t.room&&edgeRoom({...e,x:p.x},unit(p.x-e.x))<120)return false;
  if(name==='vanish'&&s.time<(e.ghostAt??-9)+3.4)return false;
  if(name==='turret'&&s.gear?.some(g=>g.type==='turret'))return false;
  if(name==='mine'&&s.gear?.filter(g=>g.type==='mine').length>1)return false;
  if(name==='charge'&&edgeRoom(e,unit(p.x-e.x))<230)return false;
  return true;
 }
 function choose(s,e,d,dy){
  const m=PEOPLE[e.kind];
  if(m.near&&d<118&&abs(dy)<80)return m.near;
  const seq=e.rageUntil>s.time&&m.mad||m.seq;
  for(let i=0;i<seq.length;i++){
   const name=seq[(e.attackNumber+i)%seq.length];
   // A move he has just seen parried is not offered again at once.
   if(i<seq.length-1&&name===e.parriedTech&&s.time<e.wary)continue;
   if(fits(s,e,name,d,dy))return name;
  }
  return '';
 }
 function begin(s,e,name){
  const p=s.p,a=e.stats,dx=p.x-e.x;
  if(name==='coil'){
   e.tech='coil';e.stance='coil';e.coilAt=s.time;e.face=unit(dx,e.face);e.vx=0;e.attackNumber++;
   action(e,'idle');return;
  }
  const t=TECH[name];
  if(!t.rear)e.face=unit(dx,e.face);
  Object.assign(e,{tech:name,move:t.move,peril:t.peril||'',evaded:false,finish:null,vaultGap:abs(dx),
   stance:'',ray:null,mark:null,shotsLeft:0});
  // The same lanes are used by the warning and by the release.
  e.lanes=t.lanes||0;
  e.parted=!!t.peacock&&abs(dx)>292&&!(e.attackNumber%2);
  e.spread=e.parted?.43:SPREAD[e.kind]||.17;
  e.range=reachOf(e,t)+(t.step||0);
  if(t.rush){
   // Integrate the sine-shaped run so the danger line matches contact.
   e.range=80+max(0,min(dashOf(e,t),edgeRoom(e,e.face)));
  }
  e.setFeet=e.plantBy>s.time;e.plantBy=0;
  e.aim=atan2(p.y-76-(e.y-a.height*.58),dx);
  e.vx=0;e.attackNumber++;
  const far=ranged(t)||flying(e);
  if(far)s.shotAt=s.time+spell(e,t);
  else{s.turnBy=e;s.turnAt=s.time;e.lastBlow=s.time;s.turnSide=unit(e.x-p.x)}
  // Once caught, he holds the raised blade a beat longer to bait the guard.
  let w=spell(e,t);
  e.feint=!far&&!t.peril&&t.abs==null&&e.wary>s.time;
  if(e.feint)w+=.19;
  // Follow-ups and replies start on their own clock. Hold any of them back
  // until it stands clear of a blade that is already on its way.
  if(!far)for(let pass=0;pass<3;pass++)for(const o of s.enemies){
   if(o===e||o.boss||o.hp<=0||o.action!=='windup'||ranged(o)||flying(o))continue;
   const left=o.duration-o.actionTime;
   if(abs(w-left)<.27)w=left+.28;
  }
  action(e,'windup',w);
  emit(s,e,'windup',{move:e.move,tech:name,peril:e.peril});
  if(e.peril)emit(s,e,'peril',{tech:name});
  if(name==='dive'||name==='latch'||name==='ray')emit(s,e,'whirr',{tech:name});
 }

 /* ---------- releases ---------- */
 function muzzle(e){return {x:e.x+e.face*29,y:e.y-e.stats.height*.58}}
 function bolt(s,e){
  const {x,y}=muzzle(e),fast=(e.role==='hunter'?407:338)*(1.055+.012*s.index);
  if(!e.parted)shot(s,x,y,e.aim,fast,false,e);
  if(e.lanes)for(const sign of [-1,1])shot(s,x,y,e.aim+e.spread*sign,344,false,e);
  emit(s,e,'fire',{x,y});
 }
 function star(s,e,n){
  // The second star leaves flat along the boards: guard high, then leap.
  const {x}=muzzle(e),y=e.y-(n?34:88);
  shot(s,x,y,n?(e.face>0?0:PI):atan2(s.p.y-84-y,s.p.x-x),n?430:470,false,e);
  emit(s,e,'fire',{x,y});
 }
 function tide(s,e){
  shot(s,e.x+e.face*98,e.y-24,e.face>0?0:PI,330,false,e,1,'wave');
  emit(s,e,'slam',{x:e.x+e.face*98,y:e.y,tech:'tide'});
 }
 function crescent(s,e){
  shot(s,e.x+e.face*60,e.y-24,e.face>0?0:PI,455,false,e,1,'wave');
  emit(s,e,'swipe',{tech:'crescent'});
 }
 const gear=s=>s.gear||(s.gear=[]);
 function toss(s,e,type,x,T,more){
  const x0=e.x+e.face*22,y0=e.y-e.stats.height*.78,floor=s.p.ground&&s.p.surface?s.p.surface:s.p.safe?.surface||e.surface;
  const y=type==='mine'?e.y:abs(floor.y-e.y)<420?floor.y:e.y;
  gear(s).push({type,x:x0,y:y0,x0,y0,vx:(x-x0)/T,vy:(y-y0)/T-G*.62*T/2,g:G*.62,tx:x,ty:y,T,at:s.time,source:e,...more});
 }
 const lead=(s,t)=>clamp(s.p.vx*t*.55,-150,150);
 function lob(s,e){
  toss(s,e,'shell',e.mark??s.p.x,.92,{blast:70,style:'shell'});
  emit(s,e,'lob',muzzle(e));
 }
 function hurl(s,e){
  toss(s,e,'shell',e.mark??s.p.x,.78,{blast:38,style:'bottle'});
  emit(s,e,'swipe',{tech:'hurl'});
 }
 function layMine(s,e){
  const deck=e.surface,x=clamp(s.p.x-e.face*46,deck.x+30,deck.x+deck.w-30);
  toss(s,e,'mine',x,.58,{blast:86});
  emit(s,e,'mineSet');
 }
 function setTurret(s,e){
  const x=clamp(e.x+e.face*58,e.surface.x+30,e.surface.x+e.surface.w-30);
  gear(s).push({type:'turret',x,y:e.y,face:e.face,hp:2,at:s.time,next:s.time+1.15,left:3,source:e});
  emit(s,e,'turretUp',{x});
 }
 function plume(s,e){
  for(let i=-1;i<=1;i++)
   gear(s).push({type:'plume',x:e.mark+i*112,ty:e.markY,y:e.markY-300,at:s.time,drop:s.time+.52+.13*(i+1),source:e});
  emit(s,e,'swipe',{tech:'plume'});
 }
 function fan(s,e){
  gear(s).push({type:'fan',x:e.x+e.face*34,y:e.y-82,x0:e.x+e.face*34,h:82,dir:e.face,deck:e.y,at:s.time,span:min(430,abs(s.p.x-e.x)+110),source:e});
  emit(s,e,'swipe',{tech:'fan'});
 }
 function crossOver(s,e){
  const p=s.p,dir=unit(p.x-e.x,e.face),b=e.surface,r=e.stats.r+8;
  fly(s,e,clamp(p.x+dir*100,b.x+r,b.x+b.w-r),b,168,'cross');
 }
 function pounce(s,e){
  const b=e.surface,r=e.stats.r+8;
  fly(s,e,clamp(e.mark-e.face*34,b.x+r,b.x+b.w-r),b,150,'pounce');
 }
 function stomp(s,e){
  const b=e.surface,r=e.stats.r+6;
  fly(s,e,clamp(e.mark,b.x+r,b.x+b.w-r),b,e.role==='heavy'?172:220,'stomp');
 }
 function vanish(s,e){
  e.hidden=true;e.fadeOut=1;e.ghostAt=s.time;e.ghostX=e.x;e.ghost=null;e.vx=0;
  action(e,'idle');
  emit(s,e,'vanish');
 }
 // Out of sight for half a beat. A swirl marks the exact spot first.
 function ghostStep(s,e){
  const p=s.p,t=s.time-e.ghostAt,b=e.surface,r=e.stats.r+14;
  if(!e.ghost&&t>=.24){
   const same=(p.surface||p.safe.surface)===b,back=p.x-p.face*104,front=p.x+p.face*140;
   const inside=x=>x>b.x+r&&x<b.x+b.w-r&&!(e.pen&&(x<e.pen.x0+20||x>e.pen.x1-20));
   const x=!same?e.x:inside(back)?back:inside(front)?front:e.x;
   e.ghost={x:clamp(x,b.x+r,b.x+b.w-r),y:e.y,at:s.time};
   emit(s,e,'appear',{x:e.ghost.x,early:true});
  }
  if(t<.62)return;
  e.hidden=false;e.x=e.ghost.x;e.fadeOut=0;e.fadeAt=s.time;e.ghost=null;
  e.face=unit(p.x-e.x,e.face);
  if(abs(p.x-e.x)<190&&abs(p.y-e.y)<130)begin(s,e,'emerge');else action(e,'idle');
 }

 /* ---------- contact ---------- */
 function shove(p,dir,blow){
  if(!blow)return;
  p.vx=dir*blow.push;p.vy=-blow.lift;p.ground=false;p.surface=null;
 }
 function resolve(s,e,t,dir){
  const p=s.p;
  e.hit=true;
  if(p.action==='parry'&&!t.peril){
   counter(s,e,unit(e.x-p.x,p.braceFace));
   e.parriedTech=e.tech;e.wary=s.time+4.5;
   sim.wound(s,e,2,-e.face,290,'parry');
   return;
  }
  const hp=p.hp,guarded=p.action==='parry';
  if(guarded&&t.peril==='push'){
   // A shield breaks a planted guard: thrown back, but not cut.
   if(p.invulnerable>0||p.hook)return;
   p.parryCd=.5;p.invulnerable=max(p.invulnerable,.34);
   shove(p,dir,{push:430,lift:150});action(p,'hurt',.2);p.hitAt=s.time;p.hitDir=dir;
   emit(s,e,'bash',{x:p.x,y:p.y-80,guarded:true});
   return;
  }
  hurt(s,dir,t.blow&&{...t.blow,launch:t.blow.lift>300?1:.5});
  e.connected=p.hp<hp;
  if(!e.connected)return;
  if(p.hp>0)shove(p,dir,t.blow);
  if(t.peril==='push')emit(s,e,'bash',{x:p.x,y:p.y-80});
  if(t.move==='chain'){
   // The hook drags him into the short follow-up, within his reach to parry.
   p.vx=-e.face*430;p.vy=-190;
   emit(s,e,'yank',{x:p.x,y:p.y-80});
  }
  if(t.drain){
   e.siphon={at:s.time,x:p.x,y:p.y-82};
   if(p.energy>=16)e.hp=min(e.maxHp,e.hp+2);
   p.energy=max(0,p.energy-16);
  }
 }
 const bands={ronin:[-100,65],viper:[-91,65],shade:[-91,65]};
 function touches(s,e,t,launching){
  const p=s.p,a=e.stats,gap=(p.x-e.x)*e.face,dy=p.y-e.y;
  // The ground strike lands once on the marked point. After that only the
  // moving waves can catch a landing or a cross-over.
  if(t.move==='slam')return launching&&abs(gap-98)<=64&&dy>-64&&dy<72;
  if(t.rush){
   const band=bands[e.role]||[-a.height*.8,80];
   return gap>=-12&&gap<=80&&dy>=band[0]&&dy<=band[1];
  }
  const top=t.top?(t.top<1?t.top*a.height:t.top):a.height*.88;
  const reach=t.move==='slash'?reachOf(e,t):t.reach??(t.move==='chain'?a.reach:min(155,a.reach));
  return gap>=-(t.back??12)&&gap<=reach&&dy>-top&&dy<114;
 }
 function attackStep(s,e,dt){
  const p=s.p,a=e.stats,t=techOf(e),dur=e.duration;
  const release=t.move==='slam'?.28:.18;
  if(e.air){
   // Hold the raised pose until the feet come down on the mark.
   const f=e.air;
   e.progress=min(e.progress,release*.97*max(.2,f.u));e.actionTime=e.progress*dur;
   if(f.kind==='pounce'&&f.u>.72&&!e.hit&&abs(p.x-e.x)<62&&p.y-e.y>-96&&p.y-e.y<96){
    resolve(s,e,t,unit(p.x-e.x,e.face));
    e.air=e.air||f;
   }
   return;
  }
  if(t.start&&!e.started){
   e.started=true;t.start(s,e);
   if(e.air||e.hidden)return;
  }
  if(e.landed){
   const kind=e.landed;e.landed='';
   if(kind==='cross'){e.face=unit(p.x-e.x,e.face);begin(s,e,'backstab');return}
   if(kind==='stomp'){
    e.progress=release;e.actionTime=release*dur;e.launched=true;e.hit=true;
    emit(s,e,'slam',{tech:'stomp'});
    for(const dir of [-1,1])shot(s,e.x+dir*46,e.y-24,dir>0?0:PI,372,false,e,1,'wave');
    if(abs(p.x-e.x)<88&&p.y-e.y>-52&&p.y-e.y<72)resolve(s,e,t,unit(p.x-e.x,e.face));
    return;
   }
   if(kind==='pounce'){e.progress=.6;e.actionTime=.6*dur;e.launched=true;emit(s,e,'swipe',{tech:'pounce'});e.hit=true}
  }
  if(t.swoop){swoop(s,e,t,dt);return finish(s,e,t)}
  if(t.beam){beam(s,e,t);return finish(s,e,t)}
  if(t.rush)e.vx=e.face*(t.v||681)*sin(PI*min(1,e.progress*1.10))*1.37;
  else if(t.step){
   const k=t.over||.34;
   e.vx=e.progress<k?e.face*t.step*PI/(2*k*dur)*sin(PI*e.progress/k):0;
  }
  // A step never carries him through his man or off the boards.
  if(t.step&&!t.rear&&(p.x-e.x)*e.face<(t.peril==='push'?40:56)&&abs(p.y-e.y)<100)e.vx=0;
  const launching=e.progress>=release&&!e.launched;
  if(launching){
   e.launched=true;
   if(t.fire){
    if(ranged(t)&&!staged(s,e)){e.vx=0;action(e,'recover',.4);return}
    t.fire(s,e,0);e.fired=1;
   }else if(t.move==='slam'){
    const x=e.x+e.face*98;
    for(const dir of [-1,1])shot(s,x,e.y-24,dir>0?0:PI,376,false,e,1,'wave');
    emit(s,e,'slam',{x});
   }else emit(s,e,'swipe',{tech:e.tech,peril:e.peril});
  }else if(t.shots&&e.fired<t.shots.length&&e.progress>=t.shots[e.fired]){
   if(staged(s,e))t.fire(s,e,e.fired);
   e.fired++;
  }
  if(!e.evaded&&t.rush&&p.action==='dash'&&p.face===-e.face&&
    e.progress>=.10&&e.progress<.89&&abs(p.x-e.x)<80&&abs(p.y-e.y)<130){
   // Passing a committed charge leaves the pursuer's back open.
   e.evaded=true;e.openBack=s.time+.83;p.energy=min(p.maxEnergy,p.energy+8);
  }
  const live=!ranged(t)&&t.move!=='fade';
  if(live&&!e.hit&&e.progress>=release&&e.progress<=(t.rush?.9:.59)&&touches(s,e,t,launching)){
   const pull=t.move==='chain'?-1:1;
   resolve(s,e,t,unit(p.x-e.x,e.face)*pull);
   if(e.action!=='attack')return;
  }
  // Once the blade connects, ease into the stagger instead of skating on.
  if(t.rush&&t.peril!=='push'&&e.connected&&p.action!=='dash'&&e.kind!=='railhunter'){
   const space=(p.x-e.x)*e.face;
   if(space>=0&&abs(p.y-e.y)<114)e.vx=e.face*min(e.vx*e.face,max(0,space-50)*18);
  }
  if(e.tech==='charge'&&e.progress>.3&&!e.connected&&edgeRoom(e,e.face)<10){
   // The bull meets the end of his deck and has to catch his balance.
   emit(s,e,'bash',{wall:true});e.vx=0;e.push=-e.face*150;e.hitDir=-e.face;e.hitAt=s.time;e.hitPower=150;e.hitSource='edge';
   action(e,'stunned',1.05);return;
  }
  finish(s,e,t);
 }
 function finish(s,e,t){
  if(e.progress<1||e.action!=='attack')return;
  const p=s.p,a=e.stats,d=abs(p.x-e.x);
  e.vx=0;e.ray=null;
  if(e.kind==='railhunter'&&t.move==='lunge'&&!e.connected){
   // Every other missed charge brakes in a shower of sparks and returns.
   if(e.tech==='jet'&&e.attackNumber%2===0&&d<420&&staged(s,e)&&edgeRoom(e,unit(p.x-e.x))>110){
    begin(s,e,'jetback');return;
   }
   e.exhaustAt=s.time;
  }
  const follow=t.then&&TECH[t.then];
  if(follow&&d<(t.move==='chain'?e.connected?230:0:215)&&abs(p.y-e.y)<120&&(p.x-e.x)*e.face>-40){
   const n=e.attackNumber;begin(s,e,t.then);e.attackNumber=n;return;
  }
  action(e,'recover',a.wait*(t.r||1)*(e.rageUntil>s.time?.72:1));
  e.peril='';
  if(e.exhaustAt===s.time&&(p.x-e.x)*e.face<0){e.openBack=s.time+a.wait;return}
  // A missed hammer at a closed exit leaves both figures stacked against
  // the seal. Reset one blade apart during the usual recovery.
  if(!e.connected&&e.role==='heavy'&&e.pen&&
    e.pen.x1-p.x<100&&e.face===1&&p.x>=e.x&&p.x-e.x<(a.reach-5)){
   e.backstepPx=max(0,min(108,a.reach-(p.x-e.x),e.x-e.surface.x-a.r));e.backstep=0;
  }
  if(!e.evaded&&t.move==='lunge'&&d<77&&abs(p.y-e.y)<105){
   e.face=unit(p.x-e.x,e.face);
   e.backstepPx=max(0,min(60,77-d,edgeRoom(e,-e.face)));e.backstep=0;
  }
 }
 // The lantern folds its rotors and falls through a fixed arc.
 function swoop(s,e,t,dt){
  const p=s.p,f=e.dive;
  if(!f)return;
  const u=ease(e.progress/.92),x=f.x+(f.tx-f.x)*2*u,y=f.y+(f.ty-f.y)*sin(PI*u)**.9;
  const lo=e.surface.x-85,hi=e.surface.x+e.surface.w+85;
  const nx=clamp(x,lo,hi);
  e.vx=(nx-e.x)/dt;e.vy=(y-e.y)/dt;e.x=nx;e.y=y;e.swooping=true;
  if(!e.launched&&e.progress>.12){e.launched=true;emit(s,e,'swipe',{tech:e.tech})}
  if(!e.hit&&e.progress>.14&&e.progress<.8&&abs(p.x-e.x)<48&&abs(p.y-66-(e.y-38))<66)
   resolve(s,e,t,unit(e.vx,e.face));
 }
 // A strip of light walks along the deck from the lantern's own feet towards
 // the ronin and past him. Dash through it, outrun it, or turn it with steel.
 function beam(s,e,t){
  const p=s.p,f=e.sweepAt;
  if(!f)return;
  const u=clamp((e.progress-.08)/.84,0,1);
  if(!e.launched){e.launched=true;emit(s,e,'ray')}
  e.ray=e.progress<.08||e.progress>.92?null:{x:f.x+f.dir*f.span*u,y:f.y};
  if(!e.ray||e.hit)return;
  const ox=e.x,oy=e.y-30,h=clamp((p.y-62-oy)/max(1,e.ray.y-oy),0,1);
  const at=ox+(e.ray.x-ox)*h;
  if(abs(at-p.x)<25&&p.y>oy&&p.y<e.ray.y+30)resolve(s,e,t,f.dir);
 }

 /* ---------- moving gear: mines, shells, tripods, feathers, fans ---------- */
 function burst(s,g,friendly){
  const p=s.p,e=g.source;
  g.done=true;
  s.emit(g.type==='mine'?'mineBlast':g.style==='bottle'?'bottleBreak':'mineBlast',{x:g.x,y:g.y,face:1,kind:e.kind,style:g.style});
  if(friendly){
   for(const o of s.enemies)if(alive(o)&&abs(o.x-g.x)<g.blast+34&&abs(o.y-g.y)<90)sim.wound(s,o,4,unit(o.x-g.x,p.face),330,'parry');
   return;
  }
  if(abs(p.x-g.x)<g.blast&&p.y>g.y-88&&p.y<g.y+60){
   if(p.action==='parry'&&g.style==='bottle')counter(s,e,unit(g.x-p.x,p.braceFace));
   else hurt(s,unit(p.x-g.x,g.vx||1),g.blast>60?{push:330,lift:300,launch:.6}:undefined);
  }
 }
 function cutBy(s,g,h){
  // The live part of the hero's blade against a prop on the boards.
  const p=s.p;
  if(p.action!=='attack'||g.swing===p.swingId||p.progress<.27||p.progress>.36)return false;
  const dx=(g.x-p.x)*p.face,dy=p.y-(g.y-h);
  if(dx<-20||dx>168||dy<-30||dy>150)return false;
  g.swing=p.swingId;return true;
 }
 function gearStep(s,dt){
  const list=s.gear,p=s.p;
  if(!list?.length)return;
  for(let i=list.length-1;i>=0;i--){
   const g=list[i],age=s.time-g.at,e=g.source;
   if(g.type==='mine'||g.type==='shell'){
    if(!g.set){
     g.vy+=g.g*dt;g.x+=g.vx*dt;g.y+=g.vy*dt;
     if(age>=g.T&&!g.batted){
      g.x=g.tx;g.y=g.ty;
      if(g.type==='shell')burst(s,g);
      else{g.set=s.time;g.fuse=s.time+1.05;s.emit('mineTick',{x:g.x,y:g.y,face:1,kind:e.kind})}
     }else if(g.batted&&(age>1.4||s.enemies.some(o=>alive(o)&&abs(o.x-g.x)<o.stats.r+16&&g.y>o.y-o.stats.height&&g.y<o.y+10)||
        g.vy>0&&s.surfaces.some(b=>!b.goneUntil&&g.x>b.x&&g.x<b.x+b.w&&g.y>=b.y&&g.y<b.y+34)))burst(s,g,true);
    }else if(s.time>=g.fuse)burst(s,g);
    // A clean cut bats the charge back at the men who threw it.
    if(!g.done&&!g.batted&&cutBy(s,g,g.set?14:0)){
     Object.assign(g,{batted:true,set:0,at:s.time,vx:p.face*640,vy:-330,g:1500});
     s.emit('guard',{x:g.x,y:g.y-10,face:p.face,kind:e.kind,bat:true});
    }
   }else if(g.type==='turret'){
    if(cutBy(s,g,40)){
     g.hp--;g.hitAt=s.time;
     s.emit('guard',{x:g.x,y:g.y-44,face:p.face,kind:'engineer',prop:true});
     if(g.hp<=0){g.done=true;s.emit('turretBreak',{x:g.x,y:g.y-40,face:p.face,kind:'engineer'})}
    }
    if(!g.done&&s.time>=g.next){
     // Three level bolts at a steady beat, each preceded by its lamp.
     if(!g.left||e.hp<=0){g.done=true;s.emit('turretBreak',{x:g.x,y:g.y-40,face:g.face,kind:'engineer',spent:true})}
     else if(abs(p.x-g.x)<720&&p.x-g.x<372){
      shot(s,g.x+g.face*30,g.y-58,g.face>0?0:PI,372,false,e);
      s.emit('turretFire',{x:g.x+g.face*30,y:g.y-58,face:g.face,kind:'engineer'});
      g.left--;g.shotAt=s.time;g.next=s.time+1.02;
     }else g.next=s.time+.3;
    }
   }else if(g.type==='plume'){
    if(s.time>=g.drop&&!g.stuck){
     const old=g.y;g.y=min(g.ty,g.y+1180*dt);
     if(!g.hit&&abs(p.x-g.x)<31&&p.y-130<g.y&&p.y>old){
      g.hit=true;
      if(p.action==='parry'){counter(s,e,p.braceFace);g.done=true}
      else hurt(s,unit(p.x-g.x,1));
     }
     if(g.y>=g.ty){g.stuck=s.time;s.emit('quill',{x:g.x,y:g.y,face:1,kind:e.kind})}
    }else if(g.stuck&&s.time-g.stuck>.55)g.done=true;
   }else if(g.type==='fan'){
    // Out at the chest, home along the boards.
    const out=.62,back=.74,u=age<out?ease(age/out*.5+.0)*2:1;
    const old=g.x;
    if(age<out)g.x=g.x0+g.dir*g.span*min(1,sin(PI/2*age/out));
    else{const v=(age-out)/back;g.x=g.x0+g.dir*g.span*(1-v*v);g.h=82-50*ease(v*2.4);g.home=true}
    g.y=g.deck-g.h;
    if(g.home&&!g.turned){g.turned=true;g.hit=false}
    if(!g.hit&&(g.x-p.x)*(old-p.x)<=0||!g.hit&&abs(g.x-p.x)<26){
     if(g.y>p.y-128&&g.y<p.y+4){
      g.hit=true;
      if(p.action==='parry'){
       counter(s,e,unit(old-p.x,p.braceFace));g.done=true;
       if(e.hp>0)shot(s,g.x,g.y,atan2(e.y-e.stats.height*.55-g.y,e.x-g.x),820,true,e,3,'return');
      }else hurt(s,unit(g.x-old,1));
     }
    }
    if(age>=out+back)g.done=true;
   }
   if(g.done||age>9)list.splice(i,1);
  }
 }

 /* ---------- ordinary life ---------- */
 const strolling=e=>e.mode==='patrol'&&!flying(e)&&!e.sentry&&!PEOPLE[e.kind].statue;
 function patrol(s,e,dt){
  const m=PEOPLE[e.kind],b=e.surface;
  if(m.statue){e.vx=0;return}
  if(m.fly){
   // Lanterns keep a slow figure over their own stretch of roof.
   const x=e.originX+sin(s.time*.55+e.seed)*95;
   e.vx=clamp((x-e.x)*1.8,-62,62);
   if(abs(e.vx)>14)e.face=unit(e.vx);
   e.y=approach(e.y,e.originY+sin(s.time*2.6+e.seed)*15,dt*130);
   return;
  }
  e.post??=e.originX;
  const r=e.stats.r+26,walkTo=x=>clamp(x,b.x+r,b.x+b.w-r);
  let k=e.beat;
  if(!k){
   e.beats=(e.beats??0)+1;
   const span=e.sentry?0:e.watch?46:92;
   const side=e.beats%2?-1:1;
   k=e.beat={to:walkTo(e.post+side*span*(.6+.4*chance(e,e.beats))),still:false};
   // Now and then two of them drift together and trade a few words.
   if(e.beats%3===0&&!e.sentry)for(const o of s.enemies){
    if(o===e||!alive(o)||!PEOPLE[o.kind]||!strolling(o)||o.mate||o.surface!==b||abs(o.x-e.x)>430||o.beat?.meet)continue;
    const mid=(e.x+o.x)/2,left=e.x<o.x?-1:1;
    e.beat=k={to:walkTo(mid+left*45),meet:true};o.beat={to:walkTo(mid-left*45),meet:true};
    e.mate=o;o.mate=e;o.bit='';
    break;
   }
  }
  if(k.until){
   e.vx=0;
   if(e.mate&&e.mate.mode!=='patrol'){e.mate=null;k.until=0}
   if(s.time<k.until)return;
   if(k.meet&&e.mate&&!e.watch&&!e.mate.watch&&e.x<e.mate.x){
    // Change of the guard: each one goes on to the other's post.
    const post=e.post;e.post=e.mate.post;e.mate.post=post;
   }
   e.bit='';e.mate=null;e.beat=null;return;
  }
  const d=k.to-e.x;
  if(abs(d)>7&&!k.still){
   e.face=unit(d);walk(e,e.face*min(max(46,e.stats.speed*.42),abs(d)*4+20),dt);
   return;
  }
  e.vx=0;
  if(k.meet){
   if(e.mate?.mate!==e||e.mate.mode!=='patrol'){e.mate=null;e.beat=null;return}
   e.face=unit(e.mate.x-e.x,e.face);
   if(abs(e.mate.x-e.x)>104)return;
   e.bit='chat';e.bitAt=s.time;e.bitFor=3.1;
   k.until=(e.mate.beat?.until||s.time+3.1);
   if(!e.mate.beat?.until)emit(s,e,'chat');
   return;
  }
  const list=m.bits||['look'];
  e.bit=list[Math.floor(chance(e,e.beats+31)*list.length)%list.length];
  e.bitAt=s.time;e.bitFor=2.1+2.6*chance(e,e.beats+7);
  k.until=s.time+e.bitFor;
  if(e.bit==='smoke')emit(s,e,'lighter');
 }
 // Walk to the last place the ronin was seen, look both ways, go home.
 function search(s,e,dt){
  const t=s.time-e.modeAt,x=clamp(e.seenX,e.surface.x+e.stats.r+20,e.surface.x+e.surface.w-e.stats.r-20);
  if(flying(e)){hover(s,e,x,e.originY,dt,.6);if(t>3){mode(s,e,'patrol')}return}
  if(t<2.1&&abs(x-e.x)>26){e.face=unit(x-e.x);walk(e,e.face*e.stats.speed*.8,dt);return}
  e.vx=0;
  if(!e.bit){e.bit='look';e.bitAt=s.time;e.bitFor=1.5}
  const look=s.time-e.bitAt;
  if(look>.62&&look<.62+dt*1.5)e.face*=-1;
  if(look>1.5)mode(s,e,'return');
 }
 function goHome(s,e,dt){
  const home=e.home||e.surface;
  if(flying(e)||e.surface===home){mode(s,e,'patrol');return}
  const way=route(s,e,clamp(e.post??e.originX,home.x,home.x+home.w),home.y,true);
  if(way)travel(s,e,way,e.stats.speed*.8,dt);
  else{e.home=e.surface;e.post=e.x;mode(s,e,'patrol')}
 }
 function hover(s,e,x,y,dt,pace=1){
  const b=e.surface,a=e.stats;
  x=clamp(x,b.x-85,b.x+b.w+85);
  e.vx=approach(e.vx,clamp((x-e.x)*2.6,-a.speed*1.35*pace,a.speed*1.35*pace),dt*620);
  y+=sin(s.time*2.6+e.seed)*17+(e.kind==='leech'?22*sin(s.time*1.7+e.seed):0);
  const v=clamp((y-e.y)*5,-190,190);
  e.vy=v;e.y+=v*dt;
 }

 /* ---------- the fight ---------- */
 function escape(s,e){
  // Three quick cuts are plenty. He finds a way out of the fourth.
  const m=PEOPLE[e.kind],p=s.p;
  if(!m.escape||s.time<(e.escapeAt??0)||(e.combo??0)<3)return false;
  e.escapeAt=s.time+3.6;e.combo=0;
  const away=unit(e.x-p.x,-e.face),room=edgeRoom(e,away);
  if(m.escape==='flip'||m.escape==='hop'){
   if(room<70)return false;
   e.face=-away;action(e,'dodge',.42);
   fly(s,e,e.x+away*min(room-6,m.escape==='flip'?205:165),e.surface,m.escape==='flip'?112:58,m.escape==='flip'?'flip':'hop');
   return true;
  }
  if(m.escape==='vanish'&&!e.air){vanish(s,e);return true}
  if(fits(s,e,m.escape,abs(p.x-e.x),p.y-e.y)){begin(s,e,m.escape);return true}
  return false;
 }
 function mend(s,e){
  if(e.role!=='engineer'||(e.repairs||0)>=2)return false;
  for(const ally of s.enemies){
   if(ally===e||ally.hp<=0||ally.hp>=ally.maxHp||!['drone','hunter','heavy'].includes(ally.role))continue;
   if(abs(e.x-ally.x)>410||abs(e.y-ally.y)>255)continue;
   ally.hp=min(ally.hp+2,ally.maxHp);
   e.repairs=(e.repairs||0)+1;e.repairAt=s.time;e.patient=ally;e.tech='mend';
   e.face=unit(ally.x-e.x,e.face);e.vx=0;e.cooldown=1.35;
   action(e,'idle');return true;
  }
  return false;
 }
 function flee(s,e,dt){
  // Break contact, then turn round with the weapon already coming up.
  const away=unit(e.x-s.p.x,-e.face),room=edgeRoom(e,away);
  if(s.time-e.modeAt>1.25||room<24||abs(s.p.x-e.x)>430){
   const way=room<24&&route(s,e,e.x+away*500,e.y);
   if(way&&(way.on-e.x)*away>0&&s.time-e.modeAt<2.2){travel(s,e,way,e.stats.speed*1.7,dt);return}
   mode(s,e,'fight');e.cooldown=.12;return;
  }
  e.face=away;walk(e,away*e.stats.speed*2.05,dt);
 }
 function fight(s,e,dt,dx,dy){
  const p=s.p,a=e.stats,m=PEOPLE[e.kind],d=abs(dx),team=squad(s);
  const deck=p.surface||p.safe.surface;
  // Out of sight is not out of mind until a second and a half have passed.
  const hidden=d>880||abs(dy)>440||dx>520;
  e.lostFor=hidden&&!e.pen?(e.lostFor||0)+dt:0;
  // Outside a sealed fight anyone may simply be outrun: he gives chase for
  // a couple of roofs, pulls up, looks after the ronin and walks home.
  if(!e.pen){
   const base=e.home||e.surface,strayed=max(base.x-e.x,e.x-base.x-base.w,0);
   e.chase=d>250&&p.vx*dx>0&&abs(p.vx)>150?(e.chase||0)+dt:max(0,(e.chase||0)-dt*2);
   if(s.arena&&s.time-e.hitAt>4||e.chase>2.5||strayed>620&&d>210){
    e.chase=0;e.stance='';e.seenX=e.x;e.boredUntil=s.time+2.6;e.vx=0;
    mode(s,e,'search');emit(s,e,'lost');return;
   }
  }
  if(!hidden)e.seenX=p.x;
  if(e.lostFor>1.5){mode(s,e,'search');emit(s,e,'lost');return}
  // Slipping behind a heavier man buys real time.
  if(dx*e.face<0&&d>5){
   e.behind=(e.behind||0)+dt;
   if(m.rear&&d<92&&abs(dy)<60&&e.behind>.1&&e.behind<m.turn&&e.cooldown===0&&s.time>(e.elbowAt??-9)+2.6&&clearBeat(s,e,TECH.elbow)){
    e.elbowAt=s.time;begin(s,e,m.rear);return;
   }
   if(e.behind>=m.turn||d>240){e.face=unit(dx,e.face);e.behind=0}
  }else e.behind=0;
  if(e.stance==='coil'){
   e.vx=0;
   if(s.time-e.coilAt<1.15&&d<250)return;
   e.stance='';e.cooldown=.1;
   if(fits(s,e,'iai',d,dy)&&clearBeat(s,e,TECH.iai)){begin(s,e,'iai');return}
  }
  if(m.flee&&!e.fled&&e.hp<=e.maxHp*m.flee&&d<260){e.fled=true;mode(s,e,'flee');emit(s,e,'flee');return}
  if(m.radio&&!e.called&&e.hp<=e.maxHp*.45&&d>150&&!team.blades.some(o=>o!==e)){
   e.called=true;e.bit='radio';e.bitAt=s.time;e.bitFor=.95;e.cooldown=1;e.vx=0;
   emit(s,e,'radio');
  }
  if(e.bit==='radio'){
   e.vx=0;
   if(s.time-e.bitAt<e.bitFor)return;
   e.bit='';
   for(const o of s.enemies)if(o!==e&&alive(o)&&PEOPLE[o.kind]&&o.mode==='patrol'&&abs(o.x-e.x)<1150){o.heard=s.time+.2}
  }
  if(m.roam&&e.attackNumber>=(e.roamAt??3)&&s.time>=(e.routeAt||0)){
   // Never three shots from the same tiles. He takes the next roof along.
   const side=unit(e.x-p.x,-e.face);
   e.roamAt=e.attackNumber+2;e.routeAt=s.time+.3;
   e.way=route(s,e,p.x+side*390,p.y-170);e.wayUntil=s.time+2.6;
  }
  if(m.roam&&e.way&&s.time<e.wayUntil){travel(s,e,e.way,a.speed*1.9,dt);return}
  if(m.far&&!m.fly&&d<165&&abs(dy)<120&&s.time>(e.hopAt??-9)+2.8){
   const away=unit(e.x-p.x,-e.face),room=edgeRoom(e,away);
   if(room>120){
    e.hopAt=s.time;e.face=-away;action(e,'dodge',.36);
    fly(s,e,e.x+away*min(room-8,185),e.surface,62,'hop');return;
   }
  }
  // A flyer first wins back his distance; he never fires from overhead.
  e.near=m.fly&&d<m.hold*.62?(e.near||0)+dt:0;
  const ready=e.cooldown===0&&staged(s,e)&&p.hp>0&&!(e.near>0&&e.near<1.3);
  const mayLead=m.far||(e.place??0)<team.lead;
  if(ready&&mayLead&&!(dx*e.face<0&&d>5)){
   if(mend(s,e))return;
   const name=choose(s,e,d,dy);
   if(name&&(name==='coil'||clearBeat(s,e,TECH[name]))){begin(s,e,name);return}
  }
  if(m.fly){
   // Orbit, always leaving the ronin the ground under the lantern.
   const swing=sin(s.time*.8+e.seed*2)*70,side=e.x<p.x?-1:1;
   const y=deck===e.surface||abs(p.y-e.surface.y)<130?e.originY:min(e.originY+60,p.y-138);
   hover(s,e,p.x+side*(m.hold+swing),y,dt);
   return;
  }
  // Another storey: find the hop that leads there, else make him come down.
  const apart=abs(deck.y-e.surface.y)>(m.far?330:96)||!m.far&&(p.x<e.surface.x-40||p.x>e.surface.x+e.surface.w+40);
  if(apart&&p.ground&&deck!==e.surface){
   e.stuck=(e.stuck||0)+dt;
   if(s.time>=(e.routeAt||0)){e.routeAt=s.time+.22;e.way=route(s,e,p.x,p.y)}
   if(e.way&&e.stuck>.25&&(e.place??0)<3){travel(s,e,e.way,a.speed*1.35,dt);return}
   if(m.throws&&ready&&e.stuck>1.5&&d>90&&d<560&&dy<-96&&dx*e.face>=0&&clearBeat(s,e,TECH.hurl)){e.stuck=-1.4;begin(s,e,'hurl');return}
  }else{e.stuck=0;e.way=null}
  if(m.far){
   // A marksman wants air between them, and the high ground if there is any.
   if(d<190&&abs(dy)<150){
    const away=unit(e.x-p.x,-e.face),room=edgeRoom(e,away);
    if(room>20){walk(e,away*a.speed,dt);return}
    if(s.time>=(e.routeAt||0)){e.routeAt=s.time+.4;e.way=route(s,e,p.x+away*640,e.y-160)}
    if(e.way&&(e.way.on-p.x)*away>0){travel(s,e,e.way,a.speed*1.6,dt);return}
   }
   const goal=m.hold+26*sin(s.time*.7+e.seed);
   walk(e,abs(d-goal)<24?0:(d>goal?e.face:-e.face*.7)*a.speed,dt);
   return;
  }
  // Melee. The leader closes; the rest keep a restless ring and look for the
  // far side, so the ronin ends up between two blades rather than in a queue.
  let speed;
  const rage=e.rageUntil>s.time;
  if(mayLead){
   // Closes to his own favourite distance, and gives ground to regain it.
   const want=m.close||70;
   speed=d>want+14?e.face*a.speed*(rage?1.42:1):d<want-22&&e.cooldown>0&&!rage?-e.face*a.speed*.8:0;
   if(speed*e.face<0&&edgeRoom(e,-e.face)<16)speed=0;
   e.stance=m.shield&&!rage&&s.time>=(e.guardUntil||0)&&d<330?'shield':'';
   if(e.stance)speed*=.74;
  }else{
   const ring=m.hold+58*max(0,(e.place??1)-team.lead)+16*sin(s.time*1.3+e.seed);
   speed=abs(d-ring)<15?0:d>ring?e.face*a.speed:-e.face*a.speed*.62;
   if(speed*e.face<0&&edgeRoom(e,-e.face)<16)speed=0;
   e.stance=m.shield?'shield':'';
   if((m.flank||e.pen&&m.jump)&&p.ground&&deck===e.surface&&s.time>(e.crossAt??-9)+4.5&&d>90&&d<290&&!team.blades.some(o=>o.air?.kind==='cross')){
    const side=unit(e.x-p.x);
    const alone=team.blades.every(o=>o===e||unit(o.x-p.x)===side);
    const land=p.x-side*170;
    if(alone&&land>e.surface.x+60&&land<e.surface.x+e.surface.w-60&&!(e.pen&&(land<e.pen.x0+30||land>e.pen.x1-30))){
     e.crossAt=s.time;action(e,'dodge',.55);fly(s,e,land,e.surface,176,'cross');return;
    }
   }
  }
  // After a runner he drops his guard and simply sprints.
  if(e.chase>0&&speed*e.face>0){speed=e.face*a.speed*1.75;e.stance=''}
  if(abs(dy)>240)speed=0;
  // Two blades never stand inside each other.
  const gap=crowded(s,e,d);
  if(gap<46)e.held=true;else if(gap>=64)e.held=false;
  if(gap<30)e.parting=true;else if(gap>=40)e.parting=false;
  if(e.parting)speed=-e.face*a.speed*.55;
  else if(e.held&&speed*e.face>0)speed=0;
  walk(e,speed,dt);
 }

 /* ---------- one step ---------- */
 function collapse(s,e,dt){
  advance(e,dt);
  e.hidden=false;e.ray=null;e.peril='';
  const a=e.stats,side=flying(e)?85:-a.r;
  // A launch owns the body through landing. Never resume a patrol jump
  // interrupted by that launch when the landed body returns to us.
  if(e.air&&e.juggle)e.air=null;
  if(e.air){
   // Struck down in midair: finish the fall, never hang.
   airStep(s,e,dt);
  }else{
   const b=e.surface,carry=b.ride&&!b.goneUntil&&!flying(e)?b.vx||0:0;
   const x=e.x+(e.push+carry)*dt;
   e.x=b.goneUntil?x:clamp(x,b.x-side,b.x+b.w+side);
   // The same real floor catches a flier and a guard on a broken skylight.
   if(flying(e)||b.ride||b.goneUntil)window.RainFall?.descend?.(e,dt,s);
  }
  e.push=approach(e.push,0,dt*1510);
  if(e.progress>=1)e.removed=true;
 }
 function lock(s,e){
  // Freeze every anchor of a move at the same visible moment.
  const p=s.p,b=p.surface||p.safe.surface;
  if(e.tech==='stomp')e.mark=clamp(p.x+lead(s,.45),e.surface.x+e.stats.r+6,e.surface.x+e.surface.w-e.stats.r-6);
  else if(e.tech==='pounce')e.mark=p.x+lead(s,.3);
  else if(e.tech==='lob'||e.tech==='hurl')e.mark=p.x+lead(s,1);
  else if(e.tech==='plume'){e.mark=p.x+lead(s,.5);e.markY=b.y}
  else if(e.tech==='dive'||e.tech==='latch')e.dive={x:e.x,y:e.y,tx:p.x+lead(s,.35),ty:clamp(p.y-28,e.y+20,e.y+330)};
  else if(e.tech==='ray'){
   const dir=unit(p.x-e.x,e.face);
   e.sweepAt={x:p.x-dir*235,dir,span:500,y:b.y};
  }
 }
 function windupStep(s,e,dt,dx){
  const p=s.p,a=e.stats,t=techOf(e);
  if(e.progress<.63){
   if(ranged(t)||flying(e)){
    e.face=unit(dx,e.face);
    // Lead a runner only during the visible aiming window.
    const ahead=p.ground&&abs(dx)>240?clamp(p.vx*(.11+.014*s.index),-75,75):0;
    e.aim=atan2(p.y-76-(e.y-a.height*.58),dx+ahead);
   }
   e.locked=false;
  }else if(!e.locked){e.locked=true;lock(s,e)}
  if(flying(e))e.y=approach(e.y,(t.swoop?e.originY-26:e.originY)+sin(s.time*2.6+e.seed)*12,dt*70);
  if(e.tech==='vanish')e.fadeOut=ease((e.progress-.25)/.75);
  if(e.progress<1)return;
  // Nobody looses a bolt at a target that has left the screen.
  if(!staged(s,e)&&(ranged(t)||flying(e))){
   e.vx=0;e.cooldown=max(e.cooldown,.4);e.peril='';action(e,'idle');return;
  }
  Object.assign(e,{launched:false,hit:false,connected:false,started:false,landed:'',fired:0});
  if(e.dive&&t.swoop){e.dive.x=e.x;e.dive.y=e.y}
  action(e,'attack',a.duration*(t.d||1));
 }
 function settle(s,e,dt,dx){
  if(e.backstepPx&&e.backstep<1){
   const t=min(1,e.actionTime/(e.role==='heavy'?.54:.31)),u=t*t*(3-2*t);
   e.x-=e.face*e.backstepPx*(u-e.backstep);e.backstep=u;
  }
  if(flying(e)){
   // Winded after a dive: the lantern sags within reach of a grounded cut.
   const low=e.action==='recover'&&techOf(e).swoop?26:0;
   e.y=approach(e.y,e.originY+low+sin(s.time*2.6+e.seed)*12,dt*(e.action==='stunned'?60:170));
   e.vx=approach(e.vx,0,dt*900);
  }else if(!ranged(e)&&e.action!=='dodge'){
   const back=e.action==='recover'&&!(e.backstepPx&&e.backstep<1)&&crowded(s,e,abs(dx))<30;
   if(back)e.vx=approach(e.vx,-unit(dx,e.face)*e.stats.speed*.55,dt*1100);
   else if(e.easing)e.vx=0;
   e.easing=back;
  }
  if(e.progress<1||!e.duration)return;
  const was=e.action;
  action(e,'idle');
  if(was==='recover')e.cooldown=max(e.cooldown,(PEOPLE[e.kind].breath||0)*(e.rageUntil>s.time?.3:1)*(e.elite?.7:1));
  if(was==='hurt'&&e.mode==='fight'&&escape(s,e))return;
  if(was==='dodge'&&PEOPLE[e.kind].far&&staged(s,e)&&clearBeat(s,e,TECH.bolt))begin(s,e,PEOPLE[e.kind].seq[0]);
 }
 function step(s,e,dt){
  const p=s.p,a=e.stats,m=PEOPLE[e.kind];
  e.flash=tick(e.flash,dt);
  if(e.hp<=0){collapse(s,e,dt);return}
  // Someone else owned the body for a while (a launch, a cinematic).
  if(s.time-(e.thoughtAt??s.time)>.12){e.air=null;e.hidden=false;e.hop=null;e.crouchAt=null;e.stance='';e.originY=flying(e)?e.originY:floorAt(e.surface,e.x)}
  e.thoughtAt=s.time;
  // Members of a sealed fight share its bounds (see encounters.js).
  e.pen=s.arena&&e.fight===s.arena.n?s.arena:null;
  if(!e.mode){e.mode=m.statue&&!e.woken?'statue':'patrol';e.modeAt=s.time;e.home=e.surface}
  const dx=p.x-e.x,dy=p.y-e.y;
  if(s.lockX!==null||abs(dx)>1500&&!e.pen){
   e.vx=0;if(e.action!=='idle'&&!e.air)action(e,'idle');
   if(e.mode!=='patrol'&&e.mode!=='statue')mode(s,e,'return');
   if(e.mode==='return'&&abs(dx)>1500&&!e.air&&!flying(e)&&e.home&&!e.home.goneUntil&&abs(p.x-(e.post??e.originX))>1500){
    // Two screens away nobody watches the walk home.
    const b=e.home;e.surface=b;e.x=clamp(e.post??e.originX,b.x+a.r,b.x+b.w-a.r);e.y=e.originY=b.y;mode(s,e,'patrol');
   }
   e.hidden=false;
   if(e.air)airStep(s,e,dt);
   return;
  }
  advance(e,dt);
  e.cooldown=tick(e.cooldown,dt);
  if(e.fadeAt!=null){e.fadeIn=clamp((s.time-e.fadeAt)/.2,0,1);if(e.fadeIn===1)e.fadeAt=null}
  if(e.hidden){ghostStep(s,e);return}
  const b=e.surface;
  if(b.ride&&!e.air&&!flying(e)){e.y=b.y;if(b.vx)e.x+=b.vx*dt}
  if(e.action!=='windup'&&e.action!=='attack'){
   if(e.peril)e.peril='';
   if(e.ray)e.ray=null;
   if(e.fadeOut)e.fadeOut=0;
   if(e.action!=='idle'&&e.action!=='run'){e.hop=null;e.crouchAt=null;if(e.stance)e.stance=''}
  }
  if(s.time-e.hitAt>1.5)e.combo=0;
  if(e.crackAt===s.time||e.crackAt>(e.crackSeen??-1)){
   // A broken shield is thrown aside; its bearer stops being careful.
   e.crackSeen=e.crackAt;
   if(m.mad&&e.crackAt>0){e.rageUntil=s.time+6.5;emit(s,e,'rage')}
  }
  const act=e.action;
  let airborne=!!e.air;
  if(airborne&&airStep(s,e,dt)){
   airborne=false;
   if(e.action==='attack')e.landed=techOf(e).start===stomp?'stomp':techOf(e).start===pounce?'pounce':'cross';
   else if(e.action==='dodge')e.actionTime=max(e.actionTime,e.duration*.86);
  }
  e.swooping=false;
  if(act==='windup')windupStep(s,e,dt,dx);
  else if(act==='attack')attackStep(s,e,dt);
  else if(act==='idle'||act==='run'){
   if(e.air){/* a plain hop keeps its own arc */}
   else if(e.hop){
    e.vx=0;
    if(s.time-e.crouchAt>=.14){
     const h=e.hop,rise=max(46,min(78,40+abs(h.on-e.x)*.16));
     fly(s,e,h.on,h.deck,rise,h.deck.y<e.y-40?'climb':h.deck.y>e.y+40?'drop':'hop');
     e.way=null;e.routeAt=s.time+.7;e.stuck=0;
    }
   }else{
    if(e.mode==='patrol'||e.mode==='search'||e.mode==='return'||e.mode==='statue'){
     const seen=senses(s,e,dx,dy);
     // An unwary back is an invitation (see openBack in sim.js).
     if(!seen&&e.mode==='patrol'&&dx*e.face<0&&abs(dx)<430&&abs(dy)<90&&!flying(e))e.openBack=s.time+.06;
     if(e.sentry&&seen)e.sentry=null;
     if(seen===2){engage(s,e);if(m.statue){e.woken=true}}
     else if(seen)startle(s,e);
    }
    if(e.mode==='notice'){
     e.vx=0;
     const t=s.time-e.modeAt;
     if(t>m.startle*.42)e.face=unit(dx,e.face);
     if(m.statue)e.woken=true;
     if(t>=m.startle){engage(s,e);e.cooldown=max(e.cooldown,.12+.2*chance(e,3))}
    }
    if(e.mode==='patrol')patrol(s,e,dt);
    else if(e.mode==='statue')e.vx=0;
    else if(e.mode==='fight')fight(s,e,dt,dx,dy);
    else if(e.mode==='search')search(s,e,dt);
    else if(e.mode==='return')goHome(s,e,dt);
    else if(e.mode==='flee')flee(s,e,dt);
   }
  }else settle(s,e,dt,dx);
  if(e.air||e.hidden||e.hp<=0)return;
  if(!flying(e)){
   // Fan dancers vault as they lunge: the folded silhouette clears a blade.
   // An interrupted vault, like any other lost footing, simply falls.
   const vault=e.kind==='silk'&&e.action==='attack'&&techOf(e).rush,floor=floorAt(e.surface,e.x),old=e.y;
   e.y=vault?floor-87*sin(PI*clamp((e.progress+.03)/.90,0,1)):e.y<floor?min(floor,e.y+650*dt):floor;
   e.vy=(e.y-old)/dt;
  }
  e.push=approach(e.push,0,dt*830);
  if(e.swooping){e.vx=0;return}
  const side=flying(e)?85:-a.r;
  let low=e.surface.x-side,high=e.surface.x+e.surface.w+side;const last=e.x;
  if(e.pen){
   // Knocked onto a roof beyond the curtain he keeps to that roof
   // until a hop, or encounters.js, brings him back.
   const l=max(low,e.pen.x0+30),h=min(high,e.pen.x1-30);
   if(l<h){low=l;high=h}
  }
  const next=e.x+(e.vx+e.push)*dt;
  e.x=low<high?clamp(next,low,high):(low+high)/2;
  // Decide gait after the world has constrained movement. At an edge,
  // pressing forward cannot restart the idle animation every frame.
  if(e.action==='run'||e.action==='idle'){
   const moving=abs(e.vx)>8&&e.x!==last;
   if(moving!==(e.action==='run'))action(e,moving?'run':'idle');
   if(moving)e.stridePx+=abs(e.x-last);
  }
  if(next!==e.x){e.vx=0;e.push=0;if(e.action==='run')action(e,'idle')}
 }
 // Called before a hit is counted. Return 0 to turn it away.
 function struck(s,e,amount,dir,push,source){
  const p=s.p,m=PEOPLE[e.kind];
  if(e.hidden)return 0;
  if(e.hp>0&&e.mode!=='fight'){
   if(e.mode==='statue')e.woken=true;
   engage(s,e);
  }
  if(source==='blade'){e.combo=(e.combo||0)+1}
  if(e.stance==='coil'&&source==='blade'&&dir===-e.face&&p.combo!==3&&p.ground&&p.riposteSwing!==p.swingId&&p.plungeSwing!==p.swingId){
   // Striking first into a sheathed sword is exactly what he waits for.
   e.stance='';
   s.emit('guard',{...points(e),kind:e.kind,blocked:true,height:e.stats.height});
   e.guardAt=s.time;
   begin(s,e,'reply');
   return 0;
  }
  return amount;
 }
 for(const kind in PEOPLE)if(!minds[kind])minds[kind]={step,struck};

 const update=sim.update;
 sim.update=function(s,input,dt){
  const was=s.time;
  update(s,input,dt);
  if(s.gear&&!s.done&&s.time>was&&s.p.hp>0)gearStep(s,s.time-was);
 };

 function setup(s){
    for(const e of s.enemies)if(!e.boss&&e.duty){
      e.watch=true;e.patrol=true;
    }
 }


 /* ---------- signs over the street (browser only) ---------- */
 const GOLD='#ffc35c',INK='#15132c',RED='#ff3b46',WHITE='#fff5cb',AQUA='#74e8f2';
 const glows={};
 // Soft light is painted once per colour and stamped afterwards.
 function glow(c,x,y,r,tint,alpha=1){
  let g=glows[tint];
  if(!g){
   g=glows[tint]=document.createElement('canvas');g.width=g.height=96;
   const q=g.getContext('2d'),f=q.createRadialGradient(48,48,0,48,48,48);
   f.addColorStop(0,tint);f.addColorStop(.28,tint+'88');f.addColorStop(1,tint+'00');
   q.fillStyle=f;q.fillRect(0,0,96,96);
  }
  const old=c.globalAlpha;c.globalAlpha=old*clamp(alpha,0,1);
  c.drawImage(g,x-r,y-r,2*r,2*r);c.globalAlpha=old;
 }
 function trace(c,pts,tint,w,close){
  c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  if(close)c.closePath();
  c.lineWidth=w+3.2;c.strokeStyle=INK;c.stroke();c.lineWidth=w;c.strokeStyle=tint;c.stroke();
 }
 function plate(c,pts,fill,line,w=1.6){
  c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.closePath();c.fillStyle=fill;c.fill();if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke()}
 }
 function ring(c,x,y,r,flat,tint,w){
  c.beginPath();c.ellipse(x,y,max(.1,r),max(.1,r*flat),0,0,2*PI);
  c.lineWidth=w+3;c.strokeStyle=INK+'aa';c.stroke();c.lineWidth=w;c.strokeStyle=tint;c.stroke();
 }
 // Surprise is a struck spark, doubt is a slow hook. Neither is text.
 function thought(c,e,t){
  const age=t-(e.modeAt||0),top=e.y-e.stats.height-(e.elite?52:38);
  if(e.mode==='notice'&&age<.75){
   const u=clamp(age/.13,0,1),pop=u<1?.4+.95*u:1+.35*Math.exp(-(age-.13)*16);
   c.save();c.translate(e.x,top);c.scale(pop,pop);c.rotate(-.10);
   glow(c,0,-6,46,'#ff8a3a',.75);
   plate(c,[-6,-30,8,-32,4,-3,-3,-2],WHITE,INK,3);
   plate(c,[-4,4,4,3,5,11,-3,12],GOLD,INK,3);
   for(const d of [-1,1])trace(c,[d*15,-26,d*(24+8*(1-u)),-34],GOLD,2.4);
   c.restore();
  }else if(e.mode==='search'){
   const sway=sin(t*3)*2.5,a=clamp(age/.2,0,1);
   c.save();c.globalAlpha*=a;c.translate(e.x+sway,top-4);
   c.lineCap='round';c.beginPath();c.arc(0,-14,9,PI*1.05,PI*2.45);c.lineTo(0,2);
   c.strokeStyle=INK;c.lineWidth=7;c.stroke();c.strokeStyle=AQUA;c.lineWidth=3.2;c.stroke();
   c.beginPath();c.arc(0,10,3,0,2*PI);c.fillStyle=AQUA;c.strokeStyle=INK;c.lineWidth=2;c.stroke();c.fill();
   c.restore();
  }
 }
 // Red means steel will not stop it. The arrow says how to leave.
 function danger(c,e,t){
  if(!e.peril||e.action!=='windup')return;
  const u=e.progress,h=e.stats.height,y=e.y-h-(e.elite?56:42),beat=.5+.5*sin(t*26);
  const pop=1+.9*Math.exp(-e.actionTime*13);
  c.save();c.translate(e.x,y);c.scale(pop,pop);
  glow(c,0,0,54,'#ff2438',.55+.3*beat);
  c.save();c.rotate(PI/4);plate(c,[-14,-14,14,-14,14,14,-14,14],'#3a0716',RED,3.2);c.restore();
  c.lineCap=c.lineJoin='round';
  if(e.peril==='push'){
   const f=e.face;
   for(const o of [-5,3])trace(c,[f*(o-2),-6,f*(o+4),0,f*(o-2),6],WHITE,2.6);
  }else{
   trace(c,[-7,4,0,-4,7,4],WHITE,2.6);trace(c,[-7,-3,0,-11,7,-3],WHITE,2.2);
  }
  c.restore();
  // The strip of deck that will be swept.
  if(e.peril==='low'){
   const tech=TECH[e.tech]||{},a=e.x+e.face*e.range,b=e.x-e.face*(tech.back||0);
   c.save();c.globalAlpha*=.35+.55*u;c.lineCap='round';
   trace(c,[b,e.y-5,a,e.y-5],RED,3);
   const m=b+(a-b)*u;trace(c,[m,e.y-5,a,e.y-5],WHITE,1.6);
   for(let x=min(a,b)+14;x<max(a,b);x+=30)trace(c,[x-6,e.y-12,x,e.y-18-4*beat,x+6,e.y-12],RED,2);
   c.restore();
  }else if(e.peril==='push'){
   c.save();c.globalAlpha*=.3+.5*u;c.lineCap='round';
   const end=e.x+e.face*min(e.range,460);
   for(let q=0;q<4;q++){
    const x=e.x+(end-e.x)*((q+(t*2.2)%1)/4);
    trace(c,[x-e.face*7,e.y-16,x,e.y-9,x-e.face*7,e.y-2],RED,2.4);
   }
   c.restore();
  }
 }
 function marks(c,s,e,t){
  const prep=e.action==='windup',u=e.progress;
  if(e.tech==='stomp'&&(prep&&e.locked||e.action==='attack'&&e.air)&&e.mark!=null){
   const k=prep?.35*(u-.63)/.37:.35+.65*(e.air?.u||0),y=e.surface.y-3;
   glow(c,e.mark,y,96,'#ff2438',.35+.4*k);
   ring(c,e.mark,y,88,.13,RED,2.6);ring(c,e.mark,y,88*(1-k)+8,.13,WHITE,2);
   for(const d of [-1,1])trace(c,[e.mark+d*(100+10*k),y-6,e.mark+d*(112+10*k),y,e.mark+d*(100+10*k),y+5],RED,2.6);
  }else if(e.tech==='pounce'&&(prep&&e.locked||e.air)&&e.mark!=null){
   const y=e.surface.y-3;ring(c,e.mark,y,50,.15,GOLD,2.4);ring(c,e.mark,y,50*(1-(e.air?.u||0))+4,.15,WHITE,1.6);
  }else if((e.tech==='lob'||e.tech==='hurl')&&prep&&e.locked){
   const y=(s.p.surface||s.p.safe.surface).y-3;ring(c,e.mark,y,(e.tech==='lob'?70:38)*(1.5-.5*(u-.63)/.37),.14,e.tech==='lob'?RED:GOLD,2);
  }else if(e.tech==='plume'&&prep&&e.locked){
   for(let i=-1;i<=1;i++){const x=e.mark+i*112;c.save();c.globalAlpha*=(u-.63)/.37;ring(c,x,e.markY-3,24,.16,'#ff9138',2);c.restore()}
  }else if((e.tech==='dive'||e.tech==='latch')&&prep&&e.locked&&e.dive){
   // The whole arc of the coming swoop, drawn before it starts.
   const f=e.dive,tint=e.kind==='leech'?'#ff4e93':RED,k=(u-.63)/.37;
   c.save();c.globalAlpha*=.6+.4*k;c.lineCap='round';
   const way=[];for(let i=0;i<=20;i++){const v=i/20;way.push(f.x+(f.tx-f.x)*2*v,f.y-36+(f.ty-f.y)*sin(PI*v)**.9)}
   window.RainFeel?.beamPath(c,way,tint,k,t,1.5);
   ring(c,f.tx,f.ty-36,20-7*k,1,tint,2.4);c.restore();
  }else if(e.tech==='ray'){
   const f=e.sweepAt,ox=e.x,oy=e.y-30;
   if(prep&&e.locked&&f){
    const k=(u-.63)/.37;c.save();c.globalAlpha*=.6+.4*k;window.RainFeel?.beam(c,ox,oy,f.x,f.y,RED,k,t);
    for(let i=0;i<5;i++){const x=f.x+f.dir*(30+i*42);trace(c,[x-f.dir*7,f.y-11,x,f.y-5,x-f.dir*7,f.y+1],k*5>i?WHITE:RED,2)}
    c.restore();
   }
   const q=e.ray;
   if(q){
    const wob=1+.16*sin(t*71),dx=q.x-ox,dy=q.y-oy,n=hypot(dx,dy)||1,nx=-dy/n,ny=dx/n;
    c.save();c.globalCompositeOperation='lighter';
    for(const [w0,w1,tint] of [[7,26,'#ff183c30'],[4,13,'#ff465a78'],[1.6,4.6,'#fff0d8f0']]){
     c.beginPath();c.moveTo(ox+nx*w0,oy+ny*w0);c.lineTo(q.x+nx*w1*wob,q.y+ny*w1*wob);
     c.lineTo(q.x-nx*w1*wob,q.y-ny*w1*wob);c.lineTo(ox-nx*w0,oy-ny*w0);c.closePath();c.fillStyle=tint;c.fill();
    }
    glow(c,q.x,q.y,74*wob,'#ff5136',.95);glow(c,ox,oy,34,'#ff8a5a',.9);
    for(let i=0;i<9;i++){
     const k=(t*3.1+i*.37)%1,a=-PI*(.12+.76*((i*.618)%1));
     c.strokeStyle='#ffd28a';c.globalAlpha=1-k;c.lineWidth=2;c.beginPath();
     c.moveTo(q.x+cos(a)*k*58,q.y+sin(a)*k*46);c.lineTo(q.x+cos(a)*(k*58+11),q.y+sin(a)*(k*46+9));c.stroke();
    }
    c.restore();
   }
  }
  if(e.stance==='coil'){
   const age=t-e.coilAt,y=e.y-e.stats.height*.45,k=.5+.5*sin(t*9);
   c.save();glow(c,e.x+e.face*16,y,40+9*k,'#ffd98a',.55);
   c.globalAlpha*=clamp(age*6,0,1)*.8;
   ring(c,e.x,e.y-3,92-18*clamp(age/1.15,0,1),.12,GOLD,2);c.restore();
  }
  if(e.rageUntil>t&&e.hp>0){
   c.save();c.globalCompositeOperation='lighter';
   for(let i=0;i<5;i++){
    const k=(t*1.5+i*.2+e.seed)%1,x=e.x+sin(i*2.4+t*4)*22;
    c.globalAlpha=(1-k)*.7;c.strokeStyle='#ff5a36';c.lineWidth=2.4*(1-k)+.6;
    c.beginPath();c.moveTo(x,e.y-e.stats.height*(.5+.5*k));c.lineTo(x+sin(t*8+i)*5,e.y-e.stats.height*(.5+.5*k)-15);c.stroke();
   }
   c.restore();
  }
  if(e.hidden||e.ghost){
   const g=e.ghost,k=g?clamp((t-g.at)/.38,0,1):0;
   if(g){
    c.save();c.lineCap='round';
    glow(c,g.x,g.y-62,64,'#7a3bd0',.35+.45*k);
    for(let i=0;i<7;i++){
     const a=i*.9+t*9,r=(1-k)*62+10,x=g.x+cos(a)*r,y=g.y-66+sin(a)*r*.95;
     c.globalAlpha=.25+.6*k;c.strokeStyle=i%2?'#c69bff':'#ff5f86';c.lineWidth=2.2;
     c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(g.x+cos(a-.5)*r,g.y-66+sin(a-.5)*r,g.x+cos(a-.95)*r*.9,g.y-66+sin(a-.95)*r*.9);c.stroke();
    }
    c.restore();
   }
  }
 }
 function smoke(c,s,t){
  // A pair of silk rags left where the shade stood.
  for(const e of s.enemies)if(e.ghostAt!=null&&t-e.ghostAt<.55){
   const k=(t-e.ghostAt)/.55,x=e.ghostX??e.x,y=e.y-68;
   c.save();c.globalAlpha=(1-k)*.8;
   for(let i=0;i<9;i++){
    const a=i*.7+k*2.2,r=12+58*sqrt(k)*(.6+.4*((i*.618)%1));
    glow(c,x+cos(a)*r,y+sin(a)*r*.8-20*k,17+13*k,i%3?'#3a2260':'#8a2f5e',.8);
   }
   c.restore();
  }
 }
 // Off duty: an ember that brightens on the draw, a phone's blue face-light,
 // a radio's red lamp, three dots of talk that never become words.
 function habits(c,e,t){
  if(!e.bit||abs(e.vx)>12)return;
  const h=e.stats.height,age=t-e.bitAt,f=e.face;
  if(e.bit==='smoke'){
   const k=(age%2.3)/2.3,draw=clamp(1-abs(k-.16)*9,0,1),x=e.x+f*(15+16*clamp((k-.3)*5,0,1)),y=e.y-h*.845+34*clamp((k-.3)*5,0,1);
   glow(c,x,y,8+15*draw,'#ff8a3c',.55+.45*draw);
   c.fillStyle='#fff0c0';c.fillRect(x-1.2,y-1.2,2.4,2.4);
   for(let i=0;i<4;i++){
    const v=((age*.42+i*.25)%1);
    glow(c,x+f*v*13+sin(v*7+i)*5,y-7-v*52,5+v*13,'#aebbd6',.20*(1-v)*clamp(age*2,0,1));
   }
  }else if(e.bit==='phone'){
   const x=e.x+f*19,y=e.y-h*.66,k=.75+.25*sin(t*5.1)*sin(t*1.7);
   glow(c,x,y-14,33,'#68c8ff',.55*k);
   c.save();c.translate(x,y);c.rotate(f*.34);c.fillStyle='#0c1024';c.fillRect(-5,-9,10,18);c.fillStyle='#a9ecff';c.fillRect(-3.4,-7,6.8,13);c.restore();
  }else if(e.bit==='radio'){
   const k=t*9%1;
   glow(c,e.x+f*12,e.y-h*.86,17,'#ff3b46',k<.5?1:.3);
   for(let i=0;i<3;i++){
    const v=(age*1.7+i/3)%1;c.save();c.globalAlpha*=1-v;c.strokeStyle=RED;c.lineWidth=2;
    c.beginPath();c.arc(e.x+f*14,e.y-h*.9,10+v*34,-PI*.5-.7,-PI*.5+.7);c.stroke();c.restore();
   }
  }else if(e.bit==='chat'){
   const turn=(e.x<(e.mate?.x??e.x+1))===((age*.75|0)%2===0);
   if(turn)for(let i=0;i<3;i++){
    const k=clamp((age*.75%1)*4-i*.7,0,1),y=e.y-h-24-3*sin(t*7+i);
    c.globalAlpha=.85*k;c.fillStyle=INK;c.beginPath();c.arc(e.x+f*10+(i-1)*9,y,4.4,0,2*PI);c.fill();
    c.fillStyle='#ffe3ab';c.beginPath();c.arc(e.x+f*10+(i-1)*9,y,2.6,0,2*PI);c.fill();c.globalAlpha=1;
   }
  }
 }
 function props(c,s,t){
  for(const g of s.gear||[]){
   const age=t-g.at;
   c.save();
   if(g.type==='mine'||g.type==='shell'){
    const deck=g.ty;
    if(!g.set&&!g.batted){ring(c,g.tx,deck-3,g.blast*(1.3-.3*age/g.T),.13,g.style==='bottle'?GOLD:RED,2.2)}
    if(g.set){
     const k=clamp((t-g.set)/(g.fuse-g.set),0,1),blink=sin(PI*2*(k*k*7))>0;
     ring(c,g.x,deck-3,g.blast,.13,RED,1.6+k);ring(c,g.x,deck-3,g.blast*(1-k)+5,.13,WHITE,1.6);
     glow(c,g.x,g.y-14,blink?44:20,'#ff3040',blink?1:.5);
    }
    c.translate(g.x,g.y-(g.set?0:0));
    if(!g.set)c.rotate(age*(g.style==='bottle'?11:7));
    if(g.style==='bottle'){
     plate(c,[-5,9,5,9,5,-3,2,-7,2,-13,-2,-13,-2,-7,-5,-3],'#2f7a55','#0b1b1c',2);c.fillStyle='#b6ffd0';c.fillRect(-3,-2,2,8);
    }else if(g.type==='shell'){
     glow(c,0,0,30,'#ff8a3a',.8);plate(c,[-9,-6,5,-6,12,0,5,6,-9,6],'#7a3f25','#170b14',2.2);
     c.fillStyle='#ffd68a';c.fillRect(-4,-6,3,12);plate(c,[-9,-6,-16,-10,-13,0,-16,10,-9,6],'#c0803e','#170b14',1.8);
    }else{
     const o=g.set?-6:0;
     plate(c,[-17,o+6,17,o+6,12,o-4,6,o-8,-6,o-8,-12,o-4],'#3a3f58','#0b0d1c',2.4);
     plate(c,[-12,o-2,12,o-2,8,o-5,-8,o-5],'#c98944');plate(c,[-4,o-8,4,o-8,3,o-13,-3,o-13],g.set&&sin((t-g.set)**2*24)>0?'#ff4a4a':'#7d1f2d','#0b0d1c',1.8);
     for(const d of [-1,1])trace(c,[d*13,o+4,d*21,o+7],'#8b93b8',2);
    }
   }else if(g.type==='turret'){
    const up=ease(age/.55),f=g.face,kick=g.shotAt?12*Math.exp(-(t-g.shotAt)*15):0,left=g.next-t,charge=left<.5&&g.left?1-left/.5:0;
    const hit=g.hitAt?sin((t-g.hitAt)*50)*5*Math.exp(-(t-g.hitAt)*11):0;
    c.translate(g.x+hit,g.y);
    for(const d of [-1,.25,1])trace(c,[0,-34*up,d*24*up,0],'#6d7798',3.6);
    plate(c,[-9,-30*up,9,-30*up,6,-46*up,-6,-46*up],'#30364f','#0b0d1c',2.2);
    c.translate(-f*kick,-55*up);c.scale(f,1);
    if(charge>0){c.save();c.globalAlpha*=min(1,.45+charge);window.RainFeel?.beam(c,34,-3,230,-3,'#ff9538',charge,t,1.3);c.restore()}
    plate(c,[-22,-11,10,-13,20,-7,20,2,8,9,-20,8],'#555d7e','#0b0d1c',2.6);plate(c,[-18,-9,8,-10,12,-6,-18,-4],'#d08c44');
    plate(c,[18,-6,38,-5,38,0,18,1],'#262b42','#0b0d1c',2);
    glow(c,36,-3,12+26*charge,'#ff9538',.4+.6*charge);glow(c,-8,1,12,g.hp>1?'#74e8f2':'#ff3b46',.9);
    if(kick>3)glow(c,46,-3,40,'#ffd890',1);
   }else if(g.type==='plume'){
    const wait=g.drop-t,alpha=g.stuck?1-(t-g.stuck)/.55:1;c.globalAlpha*=clamp(alpha,0,1);
    if(!g.stuck){
     const k=clamp(1-wait/.52,0,1);
     ring(c,g.x,g.ty-3,27*(1.4-.4*k),.16,'#ff9138',2.2);
     c.save();c.globalAlpha*=.75+.25*k;window.RainFeel?.beam(c,g.x,g.y+20,g.x,g.ty,'#ffb36a',k,t,1.6);c.restore();
    }
    c.translate(g.x,g.y+(wait>0?sin(t*21)*2:0));
    glow(c,0,-20,34,'#3fe0b4',.7);
    c.beginPath();c.moveTo(0,4);c.quadraticCurveTo(-16,-24,-7,-58);c.quadraticCurveTo(0,-70,7,-58);c.quadraticCurveTo(16,-24,0,4);
    c.fillStyle='#1c7c78';c.fill();c.strokeStyle=INK;c.lineWidth=2.4;c.stroke();
    c.beginPath();c.ellipse(0,-46,7,10,0,0,2*PI);c.fillStyle='#ff9138';c.fill();c.beginPath();c.ellipse(0,-45,3.6,5.6,0,0,2*PI);c.fillStyle='#123a8c';c.fill();
    trace(c,[0,4,0,-36],'#fff0b5',1.4);
   }else if(g.type==='fan'){
    c.translate(g.x,g.y);c.rotate(age*21*g.dir);
    glow(c,0,0,46,'#ff4d7a',.75);
    for(let i=0;i<9;i++){
     c.save();c.rotate(i*2*PI/9);
     plate(c,[0,0,7,-25,-1,-29,-7,-24],i%2?'#c3224a':'#f0a14e',INK,1.5);c.restore();
    }
    c.beginPath();c.arc(0,0,5,0,2*PI);c.fillStyle='#ffe9b0';c.fill();
   }
   c.restore();
  }
 }
 function light(c,s,cam,t){
  const now=s.time;
  c.save();c.lineCap=c.lineJoin='round';
  smoke(c,s,now);props(c,s,now);
  for(const e of s.enemies){
   if(e.boss||!e.mode||abs(e.x-cam-640)>900)continue;
   if(e.hp>0){c.save();marks(c,s,e,now);c.restore()}
  }
  c.restore();
 }
 // Warnings and habits belong in front of the bodies.
 function signs(c,s,cam){
  const now=s.time;
  c.save();c.lineCap=c.lineJoin='round';
  for(const e of s.enemies){
   if(e.boss||!e.mode||e.hp<=0||e.hidden||abs(e.x-cam-640)>800)continue;
   c.save();habits(c,e,now);thought(c,e,now);danger(c,e,now);c.restore();
  }
  c.restore();
 }

 window.RainPatrol={setup,light,signs,PEOPLE,TECH};
})();
