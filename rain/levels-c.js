/* Ghost Harbour, The Silent Palace, Beneath the Crown, The Drowned Cathedral.
   Drawn on one large sheet in absolute coordinates: x along the street, y down
   from the skyline. Set pieces named in `scene` live in scenes-c.js. */
(() => {
  'use strict';
  const {empire,levels}=window.RainStreets;
  const origin={x:0,y:0};
  // Tokens known to older saves keep their IDs, left to right. Anything beyond
  // that list is new and carries the street's own prefix.
  function chapter(name,subtitle,material,saved,patrols,build){
    empire(name,subtitle,material,t=>{
      let edge=0,placed=0;
      const coins=[],scene={};
      function block(x,y,w,kind,more){
        const b=t.floor(x-edge,w,y,kind);
        edge=x+w;
        return Object.assign(b,more);
      }
      function span(x,y,w,kind,more){
        const b=t.span(x-edge,w,y,kind);
        edge=x+w;
        return Object.assign(b,more);
      }
      function deck(x,y,w,kind,more){
        const b=t.perch(origin,x,w,y,kind);
        if(kind==='sling'||kind==='skiff')b.phase=(x*.017+y*.009)%(Math.PI*2);
        return Object.assign(b,more);
      }
      function foe(base,dx,kind,lift=0,more){
        // The first units keep the reward IDs of the original garrison.
        const e=(placed++<patrols?t.place:t.visitor)(base,dx,kind,lift);
        return Object.assign(e,more);
      }
      const fight=(x0,x1,y,...waves)=>t.arena(x0,x1,{y,waves});
      function boss(kind,y,w=1280){
        const hall=t.arena(kind,y);
        edge=hall.x+hall.w;
        return hall;
      }
      // One coin, or an arc of them over a leap.
      const coin=(x,y,...more)=>{coins.push([x,y]);for(let i=0;i<more.length;i+=2)coins.push([more[i],more[i+1]])};
      const heart=(x,y,id)=>t.token(x,y,id,'heart');
      const relic=(x,y)=>t.token(x,y,'relic','relic');
      // Light-hook holds: always a real thing on the street, never a marker.
      const hold=(skin,...at)=>{for(let i=0;i<at.length;i+=2)t.park.anchor(at[i],at[i+1],{skin})};
      // Drifting things to cut in mid-air: each one renews the leap.
      const paper=(kind,...at)=>{for(let i=0;i<at.length;i+=2)t.park.paper(at[i],at[i+1],{kind})};
      build({...t,scene,hold,paper,fight,block,span,deck,foe,boss,coin,heart,relic,end:()=>edge});
      coins.sort((a,b)=>a[0]-b[0]);
      coins.forEach(([x,y],i)=>t.token(x,y,saved[i]||'way-'+(i-saved.length)));
      t.works({scene});
    });
    return levels[levels.length-1];
  }

  // The old vehicles are gone from these streets; their berth stays shut.
  const idle=dock=>({x:-9000,end:-8000,start:dock,dock});

  /* 7. A ship nobody steers comes out of the fog. Board her, climb her masts
     and leap from her bowsprit to the breakwater. */
  chapter('Ghost Harbour','Follow the wake through the fog.','dock',
    ['line-1-0','line-6-1','line-7-1','line-8-1','line-9-1','line-10-0','line-12-0','line-14-0','pick-3',
      'line-16-0','line-20-1','line-21-1','line-22-1','line-23-1','line-24-0','line-26-0','line-29-0'],16,
    ({level,works,scene,hold,paper,fight,block,deck,foe,coin,heart,relic,hint,streetLamp,manifest,park})=>{
      // I. The sleeping quay: everything afloat gives way underfoot.
      const quay=block(0,500,760,'jetty');
      hint(quay,300,'jump','Boats sink · keep moving');
      park.sink(840,535,230,{depth:130});deck(1140,515,210,'skiff');
      const ferry=block(1430,430,960,'ferrydeck');
      foe(ferry,480,'drowned');foe(ferry,790,'leech',150);
      deck(1600,285,230,'plank');deck(1920,165,190,'balcony');
      coin(1715,232,2015,112);
      // Cargo hooks carry the high road straight to the customs roof.
      hold('crane',2310,-110,2750,-140);
      coin(2445,22);
      const customs=block(2510,320,400,'timber');
      const loft=block(2910,150,340,'tiles');
      foe(loft,190,'bronze');
      const clock=block(3340,-60,190,'tower');
      park.climb(3322,-60,150,{kind:'pipe'});
      coin(3435,-118);
      const yard=block(3560,505,1240,'jetty');
      foe(yard,430,'drowned');foe(yard,700,'angler');foe(yard,960,'bronze');
      fight(3650,4770,505,[],['palace','leech']);
      deck(3760,300,230,'plank');deck(4500,250,240,'balcony');
      coin(3990,-75,4620,195);
      // II. The crane yard: up the scaffolds or along the lit hoarding, out on
      // the jib, then one long fall from hook to hook.
      const store=block(4930,430,560,'bazaar');
      streetLamp(store,130);heart(5200,381,'pick-0');
      const stack=block(5560,262,250,'foundry');
      foe(stack,150,'leech',140);
      park.wallrun(5830,-330,320,230);hold('crane',5990,-550);
      deck(5600,70,170,'scaffold');deck(5570,-110,200,'grate');deck(5620,-270,170,'scaffold');
      coin(5670,-164);
      const jib=deck(6160,-300,1220,'crane',{long:true});
      foe(jib,420,'palace');foe(jib,900,'leech',130);
      coin(6420,-352,6900,-352);
      deck(5960,-520,170,'scaffold');coin(6045,-575);
      manifest(origin,7040,-420);
      // The low way round: hulls and rafts between the crane's legs.
      deck(5880,540,200,'skiff');park.sink(6150,515,210,{depth:110});
      const raft=block(6440,520,420,'jetty');
      foe(raft,250,'drowned');
      deck(6940,545,220,'skiff');park.sink(7230,510,200,{depth:120});deck(7500,540,240,'skiff');
      foe(raft,420,'chainmaw',0,{pool:{x0:6862,x1:7480,y:700}});
      hold('crane',7610,-560,8040,-480,8470,-340);
      deck(7500,-120,220,'grate');deck(7800,60,200,'plank');deck(7540,240,240,'scaffold');
      coin(7610,-175,7910,5,7650,185);
      const slip=block(8060,470,1010,'jetty');
      const depot=block(9170,330,430,'foundry');
      foe(depot,250,'bronze');
      deck(9260,130,200,'neon');coin(9360,78);
      // Harbour drones over open water: cut one, leap again, never touch down.
      deck(9690,455,150,'skiff',{buoy:true});deck(9960,430,150,'skiff',{buoy:true});
      deck(10230,455,150,'skiff',{buoy:true});deck(10480,410,150,'skiff',{buoy:true});
      paper('drone',9780,250,10090,205,10390,235);hold('drone',9760,-140,10220,-100);
      coin(9900,120,10190,55,10500,20);
      const pier=block(10700,455,1440,'jetty');
      streetLamp(pier,150);heart(10980,406,'pick-5');
      deck(10700,140,210,'plank');deck(11240,130,230,'serefe');
      park.climb(11355,130,455,{kind:'ladder'});coin(11355,76);
      foe(pier,760,'drowned');foe(pier,1010,'angler');
      // The station halls stand on masonry; over water the sky stays open.
      level.vistas=[[8060,9600,'emp7b'],[17500,20750,'emp7b']];
      // III. The ghost ship. Everything flagged `hull` drifts in as one body.
      const hull={hull:true};
      const stern=deck(12330,300,600,'hull',hull);
      const waist=deck(12930,484,1960,'hull',hull);
      const fore=deck(14890,300,640,'hull',hull);
      hint(stern,80,'up','Climb the rigging');
      foe(stern,380,'drowned');foe(waist,560,'drowned');foe(waist,1060,'chainmaw');
      const mate=foe(waist,1260,'palace',0,{elite:true});fight(13010,14420,484,[],['drowned','drowned'],[mate]).kind='steam';foe(fore,380,'leech',150);
      const yards=[
        [12500,110,260],[12540,-90,180],
        [13120,290,210],[13480,120,560],[13560,-90,400],[13620,-290,280],[13675,-480,170],
        [14330,250,460],[14390,20,340],[14450,-180,220]
      ].map(([x,y,w])=>deck(x,y,w,'yard',hull));
      const sail=deck(14080,300,190,'awning',{...hull,sail:true});
      const rig=[park.climb(13760,-480,484,{kind:'mast'}),park.climb(14560,-180,484,{kind:'rope'}),park.climb(12630,-90,300,{kind:'rope'})];
      for(const q of rig)q.rigged=true;
      // Hooks on her stays, then harbour drones from the bowsprit to the light.
      for(const [x,y] of [[12980,-268],[14170,-398]])rig.push(park.anchor(x,y,{skin:'beam'}));
      hold('drone',14960,-410,15400,-330,15850,-210);
      foe(yards[4],200,'leech',150);
      relic(13760,-560);
      coin(12630,56,13225,206,13600,66,13900,66,13760,-344,14060,-310,14560,-236,15150,-100);
      deck(15590,240,240,'yard',hull);deck(15900,175,230,'yard',hull);coin(16015,120);
      scene.ghost={trigger:10700,moor:11980,from:1700,x0:12240,x1:15600,deck:waist,stern,fore,yards,sail,rig,
        masts:[[12630,300,-190],[13760,484,-560],[14560,484,-300]]};
      // Off the bowsprit onto the breakwater, up the light and home over the roofs.
      const mole=block(16260,480,1180,'rampart');
      foe(mole,470,'bronze');foe(mole,860,'tessera');
      deck(16440,290,230,'plank');park.swing(16860,-40,250,{kind:'lantern'});deck(17100,120,220,'balcony');
      coin(16860,170,17210,66);
      fight(16310,17390,480,[],['palace','leech']);
      const steps=block(17530,330,750,'arch');
      park.shaft(17960,-330,150,190,{kind:'tower'});scene.houses=[[17880,-350,350,680,1]];
      deck(17640,160,190,'ledge');deck(17600,-20,190,'ledge');deck(17650,-190,180,'ledge');
      coin(18055,-60,17695,-76);
      const shed=block(18290,-300,620,'skylight');
      foe(shed,320,'palace');
      const slide=park.slope(18970,-260,760,400,'tiles');
      coin(19350,-120,19620,20);
      const track=block(19950,360,760,'wagon');
      foe(track,460,'angler');
      deck(20130,175,240,'neon');coin(20250,120);
      const hall=block(20830,270,480,'tiles');
      const last=block(21430,495,760,'jetty');
      foe(last,420,'drowned');
      works({machine:idle(quay),stage:slip,
        stretches:[],chimes:[],wire:null,finale:{x:last.x+330,y:last.y}});
    });

  /* 8. The palace sleeps. Cross it over the walls and through the branches
     without waking the lanterns, or wake them and fight. */
  chapter('The Silent Palace','Breach the ivory guard.','market',
    ['line-1-0','line-3-0','line-5-0','line-7-0','line-9-0','line-10-0','pick-3','line-11-0','line-13-0'],12,
    ({works,scene,hold,paper,fight,block,deck,foe,boss,coin,heart,relic,hint,streetLamp,park})=>{
      const gate=block(0,520,1060,'timber');
      hint(gate,560,'jump','Up through the plane tree');
      deck(300,370,300,'bough');deck(690,235,250,'bough');deck(420,95,240,'bough');deck(780,-20,260,'bough');
      coin(810,180,540,42);
      const wall=block(1130,-60,900,'rampart');
      park.climb(1112,-60,330,{kind:'ivy'});
      foe(wall,520,'palace');foe(wall,760,'peacock',145);
      fight(1160,2000,-60,[],['palace'],['silk']);
      const bastion=block(2030,-190,240,'tower');
      coin(2150,-246);
      // Silk between the treetops: over the garden without touching it.
      park.swing(2480,-470,250,{kind:'silk'});hold('lamp',2860,-450);park.swing(3150,-440,250,{kind:'silk',phase:2.3});
      coin(2650,-250,2985,-240);
      deck(3330,-150,260,'eave');coin(3460,-204);
      hold('lamp',3800,-420,4220,-260);deck(3840,20,210,'eave');
      deck(2370,-10,230,'bough');deck(2670,140,250,'bough');deck(2360,250,220,'bough');deck(2690,370,240,'bough');
      const garden=block(2420,540,1660,'bazaar');
      foe(garden,640,'palace');foe(garden,980,'silk');foe(garden,1330,'bronze');
      deck(3080,360,240,'awning');deck(3420,170,280,'balcony');deck(3790,330,230,'awning');
      coin(3560,116);
      const rest=block(4180,420,520,'lead');
      streetLamp(rest,130);heart(4440,371,'pick-0');
      // II. The court of lanterns. Sleepers on the flagstones, beams above.
      const court=block(4800,540,2050,'arch');
      const doze={doze:true};
      foe(court,470,'palace',0,doze);foe(court,1000,'topac',0,doze);foe(court,1520,'palace',0,doze);
      deck(4960,365,230,'eave');deck(5290,220,250,'eave');
      park.wallrun(5570,40,330,190);deck(5930,190,260,'eave');deck(5640,360,220,'balcony');deck(6370,310,240,'balcony');
      park.bar(6330,30);coin(5415,165,6060,135,6330,120);
      // Trunk, foot and crown of the three planes that carry the boughs.
      scene.trees=[[650,524,-150],[2600,544,-120],[7240,334,-380]];
      scene.lanterns={x0:4800,x1:6850,floor:540,
        lamps:[[5210,120,.42,0],[5800,90,.5,1.7],[6480,110,.45,3.4]]};
      // The Tower of Justice: a chimney for the quick, a tree for the patient.
      const kitchens=block(6930,330,900,'tiles');
      foe(kitchens,280,'silk');
      deck(7000,150,210,'bough');deck(7260,10,220,'bough');deck(6990,-130,210,'bough');deck(7270,-270,220,'bough');
      coin(7095,-186);
      park.shaft(7590,-380,140,180,{kind:'tower'});scene.houses=[[7510,-400,320,730,1]];coin(7680,-120);
      const justice=block(7840,-400,420,'tower');
      deck(7960,-600,170,'serefe');relic(8045,-650);
      hint(justice,60,'jump','The whole Golden Horn');
      // The long way down: silk, canopies, water.
      const chute=park.slope(8300,-360,420,230,'tiles');
      park.swing(8980,-400,260,{kind:'silk'});coin(8980,-190);
      deck(8860,20,230,'awning');deck(9230,-60,240,'balcony');coin(9350,-116);
      const pool=block(9570,130,720,'skylight');
      foe(pool,300,'peacock',150);foe(pool,540,'silk');
      const steps=block(10370,330,380,'lead');
      heart(10560,281,'rest-0');
      const tulips=block(10840,535,1600,'bazaar');
      foe(tulips,540,'palace');foe(tulips,900,'tessera');foe(tulips,1260,'bronze');
      deck(11020,350,230,'balcony');deck(11400,230,200,'ledge');hold('lamp',11600,-50);deck(11780,90,240,'balcony');deck(12130,250,230,'awning');
      coin(11480,190,11900,34);
      fight(10980,12320,535,[],['topac'],['silk'],['bronze','tessera']);
      // III. War drums, then a staircase of canopies to the last terrace.
      const drums=block(12540,440,960,'arch');
      foe(drums,640,'topac');
      deck(13580,360,220,'awning');deck(13900,190,220,'awning');deck(14220,20,230,'awning');
      coin(14010,120,14330,-60);paper('lantern',13800,190,14130,20,14440,-150);
      const terrace=block(14540,-120,640,'rampart');
      foe(terrace,480,'silk');
      const fall=park.slope(15220,-90,620,350,'tiles');
      coin(15560,40);
      // The slide lands on open boards: a breath before the ivory blade.
      const kiosk=block(15980,330,380,'timber');
      const hall=block(16440,470,880,'lead');
      streetLamp(hall,130);heart(16700,421,'pick-5');
      hint(hall,526,'dash','Watch the ivory blade');
      boss('janissary',481);
      works({machine:idle(gate),stage:drums,
        stretches:[],chimes:[],wire:null});
    });

  /* 9. Slide from dome to dome, climb a minaret on the outside, and cross the
     festival lights between the balconies. */
  chapter('Beneath the Crown','Pursue the Crimson Crane.','roof',
    ['line-1-0','line-2-0','line-3-0','line-4-0','line-6-0','line-8-0','line-10-0','line-13-0'],12,
    ({works,scene,hold,paper,fight,block,span,deck,foe,boss,coin,heart,relic,hint,streetLamp,park})=>{
      const square=block(0,520,1180,'bazaar');
      foe(square,760,'silk');
      deck(420,350,250,'awning');deck(780,190,240,'balcony');
      coin(900,136);
      const plinth=block(1280,360,300,'arch');
      const needle=block(1660,170,170,'tower');
      deck(1330,150,190,'ledge');coin(1425,94);
      // The first dome is small on purpose.
      const first=park.dome(1930,330,560,150);
      hint(first,150,'down','Slide the far side');
      const landing=block(2540,330,260,'lead');
      foe(landing,150,'duelist');
      const arcade=block(2880,500,1400,'skylight');
      foe(arcade,480,'silk');foe(arcade,980,'palace');
      deck(2960,300,300,'glass');deck(3340,170,280,'glass');deck(3700,290,290,'glass');deck(4040,150,220,'balcony');
      coin(3480,116,4150,96);
      const rest=block(4370,340,470,'lead');
      streetLamp(rest,130);heart(4630,291,'pick-0');
      // II. The cascade: quarter domes, half domes, then the crown.
      const small=park.dome(4900,330,440,130);
      const half=park.dome(5400,190,600,190);
      const drum=block(6060,-20,460,'lead');
      foe(drum,260,'duelist');
      deck(6200,-220,170,'ledge');coin(5700,-60,6285,-276);
      const crown=park.dome(6560,-60,980,300);
      coin(7050,-420);
      const back=park.dome(7600,80,520,160);
      const chute=park.slope(8180,60,440,250,'lead');
      coin(7860,-140,8420,120);
      const yard=block(8760,530,1160,'bazaar');
      foe(yard,460,'palace');foe(yard,740,'bronze');foe(yard,980,'silk');
      deck(9010,340,240,'awning');deck(9360,190,250,'eave');deck(9680,330,220,'awning');
      coin(9485,136);
      fight(8800,9880,530,[],['duelist','peacock']);
      const terrace=block(10010,400,760,'arch');
      foe(terrace,480,'hezarfen',250);
      const far=span(11330,430,1180,'arch');
      streetLamp(far,430);heart(11920,381,'pick-2');
      fight(11390,12450,430,['palace','tessera'],['duelist','silk']);
      // III. The minaret, on the outside.
      const base=block(12590,280,330,'timber');
      foe(base,200,'silk');
      const shaft=block(13010,-760,190,'minaret');
      park.climb(12992,-40,250,{kind:'minaret'});deck(12800,-40,170,'serefe');
      deck(12640,115,150,'ledge');deck(12600,-190,160,'ledge');deck(12810,-330,170,'ledge');
      park.climb(12992,-600,-330,{kind:'minaret'});deck(12800,-600,170,'serefe');
      coin(12680,-246,12890,-656,12970,-470);
      // Festival lights strung between the balconies: walk them or fly them.
      hold('lamp',13470,-1030);paper('lantern',13760,-880,14060,-860);hold('lamp',14330,-960);
      deck(13300,-690,200,'mahya');deck(13610,-650,200,'mahya');deck(13920,-640,200,'mahya');deck(14210,-600,180,'mahya');
      coin(13500,-790,13800,-750,14100,-706);
      scene.mahya={x0:13200,y0:-900,x1:14460,y1:-740};
      const second=block(14460,-560,190,'minaret');
      deck(14470,-760,170,'serefe');relic(14555,-815);
      const b1=park.dome(14760,-300,460,140);
      const b2=park.dome(15290,-140,540,170);
      const b3=block(15890,0,380,'lead');
      foe(b3,220,'peacock',150);
      const b4=park.slope(16330,30,560,300,'tiles');
      coin(14990,-500,15560,-370,16600,110);
      const b5=block(17000,370,460,'tiles');
      foe(b5,280,'duelist');
      const hall=block(17560,475,880,'lead');
      hint(hall,592,'parry','Read the arc of the twin blades');
      boss('cranequeen',475);
      works({machine:idle(square),stage:arcade,
        stretches:[],chimes:[],wire:null});
    });

  /* 10. The cistern fills. Leap the capitals, read the dark by lantern light,
     face the inverted Medusa and outclimb the water. */
  chapter('The Drowned Cathedral','Silence the Basilisk.','steel',
    ['line-4-1','line-5-1','line-6-1','line-7-1','line-8-0','line-11-0','line-13-0','line-17-1','line-18-1','line-19-1','line-20-1','line-21-0'],10,
    ({works,scene,hold,paper,fight,block,deck,foe,boss,coin,heart,relic,hint,streetLamp,manifest,park})=>{
      // I. Down the old well, away from the moon.
      const street=block(0,-420,620,'arch');
      hint(street,240,'jump','Down the old well');
      const nave=block(620,520,1940,'cistern');
      deck(700,-270,190,'ledge');deck(990,-130,180,'ledge');deck(690,20,200,'ledge');deck(980,170,190,'ledge');deck(700,330,210,'ledge');
      park.block(1240,-420,300,700,'arch');
      coin(1080,-186,790,-36,1075,114);
      foe(nave,1180,'sentinel');foe(nave,1500,'drowned');
      deck(1700,330,140,'capital');deck(1930,210,140,'capital');deck(2170,310,150,'capital');coin(2000,156);
      fight(1570,2510,520,[],['drowned','palace']);
      // Capitals over black water. Lanterns on chains hang above.
      [[2660,470,150],[2880,395,140],[3110,460,130],[3300,340,150],[3560,430,140],[3790,350,130],[4030,440,150],[4260,360,140],[4500,450,150],[4740,390,140]]
        .forEach(([x,y,w])=>deck(x,y,w,'capital'));
      park.swing(3480,-60,240,{kind:'lantern'});park.swing(3800,-90,240,{kind:'lantern',phase:1.6});
      hold('beam',4340,-200);
      deck(4020,60,220,'ledge');deck(4360,120,200,'balcony');
      coin(2950,341,3375,286,3480,150,3800,120,4130,4,4460,66);
      foe(nave,1940,'chainmaw',0,{pool:{x0:2562,x1:3700,y:720}});
      manifest(origin,4460,-70);
      const rest=block(4960,430,560,'cistern');
      streetLamp(rest,130);heart(5230,381,'pick-0');
      // II. The old walkway gives way course by course. Do not stop.
      const quay=block(5600,500,940,'cistern');
      foe(quay,520,'drowned');
      [[6590,430,180],[6815,345,160],[7020,262,170],[7235,205,150],[7440,150,190]].forEach(([x,y,w],i)=>park.crumble(x,y,w,i%2?'capital':'ledge',{hold:.55}));
      hold('beam',6880,70,7320,-70);
      coin(6895,290,7315,150);
      scene.tide={x0:6540,x1:7720,low:612,high:560,period:9,boats:[]};
      const gallery=block(7720,140,620,'arch');
      foe(gallery,380,'sentinel');
      // The inverted Medusa. Her gaze sweeps the floor between the pillars.
      const court=block(8420,500,2180,'cistern');
      foe(court,420,'drowned');foe(court,1720,'tessera');
      deck(8760,330,140,'capital');deck(9040,200,140,'capital');deck(9340,70,330,'ledge');deck(9860,190,140,'capital');deck(10130,320,150,'capital');
      coin(8830,276,9110,146,9930,136);relic(9505,10);
      scene.medusa={x:9505,y:330,x0:8560,x1:10460,floor:500,shade:[[8900,120],[9230,110],[9780,110],[10100,120]]};
      const calm=block(10680,470,560,'cistern');
      streetLamp(calm,130);heart(10950,421,'pick-2');
      // III. The flood. Nothing below is safe once the sluice breaks.
      const sluice=block(11240,520,1180,'cistern');
      const rise=[[11420,360,170,'capital'],[11700,220,190,'ledge'],[12010,90,170,'capital'],[11760,-60,180,'ledge'],[11450,-170,190,'capital']];
      rise.forEach(([x,y,w,k])=>deck(x,y,w,k));
      park.crumble(11720,-300,200,'ledge',{hold:.7});deck(12030,-390,180,'capital');
      hold('beam',11970,-650);
      deck(11740,-540,190,'ledge');deck(11440,-660,190,'capital');deck(11730,-800,200,'ledge');deck(12040,-900,190,'capital');
      park.climb(11330,-660,360,{kind:'chain'});
      coin(11795,166,12095,36,11545,-226,12120,-446,11535,-716,12135,-956);
      scene.flood={x0:11240,x1:12420,trigger:11560,from:760,to:-790,speed:66};
      // One breath of night air on the aqueduct, then the overflow.
      const bridge=block(12420,-960,1220,'arch');
      foe(bridge,560,'palace');foe(bridge,900,'peacock',150);
      coin(12800,-1015);
      fight(12500,13590,-960,[],['tessera','sentinel']);
      const s1=park.slope(13720,-930,820,430,'cistern');
      const s2=park.slope(14720,-430,760,380,'cistern');
      const s3=park.slope(15640,30,780,340,'cistern');
      coin(14100,-780,14420,-600,14620,-560,15100,-300,15560,-110,16050,160);
      scene.flume=[s1,s2,s3];
      const hall=block(16560,480,900,'cistern');
      foe(hall,420,'drowned');
      hint(hall,592,'dash','Keep moving between the pillars');
      boss('basilisk',481);
      works({machine:idle(street),stage:quay,
        stretches:[],chimes:[],wire:null});
    });
})();
