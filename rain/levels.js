/* Rain District. Coordinates are measured from the left, at the walking surface.
   A street has a continuous lower route and handmade upper detours. */
(() => {
  'use strict';
  const levels = [];
  function street(name, subtitle, material, layout) {
    const index = levels.length;
    const level = {
      id: 'rain-' + index, name, subtitle, platforms: [], hooks: [], encounters: [],
      streetLamps: [], crossings: [], pickups: [], hints: [], approaches: [], rails: [], cargo: [], bossKind: null
    };
    let edge = 0;
    let last;
    let legacyPickCount=0;
    function platform(x, y, w, kind, thin) {
      const surface = { x, y, w, h: thin ? 34 : 840 - y, kind, thin };
      level.platforms.push(surface);
      return surface;
    }
    function floor(gap, w, y, kind = material) {
      const surface = platform(edge + gap, y, w, kind, false);
      edge = surface.x + surface.w;
      last = surface;
      return surface;
    }
    function ride(gap, w, y, travel, kind, rise=0) {
      const card={x:edge+gap,w,y,travel,kind,rise,thin:true};
      level.crossings.push(card);edge=card.x+w+travel;
      return card;
    }
    function perch(base, offset, w, y, kind='sign', coins=0, coinLift=52) {
      const panel={x:base.x+offset,y,w,travel:0,kind,thin:true,rise:0};
      level.crossings.push(panel);
      // Credit these separately from the original street's tokens and memories.
      if(coins){
        const j=Math.floor(coins/2);
        const x=panel.x+w/2+49*(j-(coins-1)/2);
        level.pickups.push({x,y:y-coinLift-12*Math.sin((j+.5)*Math.PI/coins),kind:'coin',
          id:level.id+'-line-'+level.crossings.length+'-'+j,taken:false,
          ...(kind==='sling'?{carrier:level.crossings.length-1,dx:x-panel.x,dy:-55-12*Math.sin((j+.5)*Math.PI/coins)}:{})});
      }
      return panel;
    }
    function niche(base,offset,w,y,kind){
      // The old transit authority left a single token above the street.
      perch(base,offset,w,y,kind,1);
      level.niche=level.crossings.length-1;
      level.pickups[level.pickups.length-1].niche=true;
    }
    function harbor(east=false){
      // The waterline and the suspended pallets are two continuous routes.
      const west={x:edge},boats=[];
      const slips=east
        ? [[133,484,505,1.7],[765,833,525,4.5],[1733,545,510,.4]]
        : [[132,632,532,0],[927,567,526,2.1],[1655,623,519,4.2]];
      for(const [x,w,y,phase] of slips){
        const deck=perch(west,x,w,y,'skiff');
        deck.phase=phase;boats.push(deck);
      }
      const pallets=east
        ? [[154,442,191,4.87],[840,355,196,2.71],[1370,302,298,1.14],[1814,425,230,3.6]]
        : [[210,373,221,.6],[759,460,190,3.8],[1441,349,245,2.35],[1942,366,209,5.72]];
      for(const [x,w,y,phase] of pallets){
        const crane=perch(west,x,w,y,'sling',3);
        crane.phase=phase;
      }
      edge=west.x+2278;
      return boats;
    }
    function manifest(base,offset,y) {
      level.manifest={x:base.x+offset,y,id:level.id+'-manifest'};
    }
    function span(gap, w, y, kind = material) {
      const start = last;
      const end = floor(gap, w, y, kind);
      level.hooks.push({
        x: end.x - gap / 2, y: Math.max(112, Math.min(start.y,y) - 218),
        left: start, right: end
      });
      return end;
    }
    function shelf(base, offset, w, y, kind = 'steel') {
      return platform(base.x + offset, y, w, kind, true);
    }
    function place(base, offset, kind, lift = 0) {
      const encounter = {
        x: base.x + offset, y: base.y - lift, kind, surface: base,
        id: level.id + '-enemy-' + level.encounters.length
      };
      level.encounters.push(encounter);
      return encounter;
    }
    function streetLamp(base, offset = 116) {
      level.streetLamps.push({x:base.x+offset,y:base.y});
    }
    function pickup(base, offset, kind = 'coin', lift = 49) {
      const suffix = kind === 'relic' ? 'relic' : 'pick-' + legacyPickCount;
      legacyPickCount++;
      // Retired street hearts leave a hole in the old save's ID sequence.
      // Nothing picked up on a previous run can be credited again.
      if(kind==='retired')return;
      level.pickups.push({ x: base.x + offset, y: base.y - lift, kind, id: level.id + '-' + suffix, taken: false });
    }
    function ribbon(base, offset, count = 3) {
      // One token at the crest. Preserve the original ID for existing saves.
      const middle=Math.floor(count/2);
      legacyPickCount+=middle;
      pickup(base,offset+middle*55,'coin',base.thin?78:54);
      legacyPickCount+=count-middle-1;
    }
    function hint(base, offset, action, text, length=0, boardFirst=false) {
      const x=base.x+offset,y=base.y;
      // A split route needs a head start. Keep its cue through the apex
      // of a jump, but never carry it down to the street underneath.
      if(length)level.approaches.push({x,y,until:x+length,action,text,boardFirst});
      else level.hints.push({x,y,action,text});
    }
    function arena(kind, y) {
      const base = floor(80,1280,y);
      level.bossKind = kind;
      level.arenaX = base.x;
      place(base,945,kind);
      return base;
    }
    // Late additions have independent IDs so existing saves cannot pay twice.
    const guests=[];
    function visitor(base,offset,kind,lift=0){
      guests.push({x:base.x+offset,y:base.y-lift,kind,surface:base,
        id:level.id+'-enemy-guest-'+guests.length});
      return guests[guests.length-1];
    }
    function watch(base,offset,kind){
      const guard=visitor(base,offset,kind);
      guard.marked=true;
      guard.elite=true;
    }
    function cargo(floor,dx,y,variant){
      level.cargo.push({x:floor.x+dx,y,baseY:floor.y,variant});
    }
    function rail(left,right){
      // Retain the ordinary hook traversal as a safety net for airborne
      // players who fall short of a moving handle.
      const hook=level.hooks.find(h=>h.left===left&&h.right===right);
      hook.track=level.rails.length;
      level.rails.push({x:left.x+left.w-85,y:176,x2:right.x+222,y2:209,left,right});
    }
    layout({watch,niche,floor,ride,perch,harbor,manifest,span,shelf,place,visitor,streetLamp,pickup,ribbon,hint,arena,rail,cargo});
    level.encounters.push(...guests);
    level.width = edge;
    level.spawn = {x:index===0 ? 355 : 160,y:level.platforms[0].y};
    level.exit = {x:edge-95,y:last.y};
    level.platforms.sort((a,b)=>a.x-b.x);
    level.pickups.sort((a,b)=>a.x-b.x);
    level.nicheToken=level.pickups.findIndex(p=>p.niche);
    levels.push(level);
  }

  street('Rain Street', 'Catch the night train.', 'roof',
    ({niche,floor,manifest,ride,perch,span,shelf,place,visitor,streetLamp,pickup,ribbon,hint,cargo}) => {
      const wash = floor(0,460,450,'laundry');
      hint(wash,346,'grapple','Ride the cable to the train');
      const train = span(440,1080,455,'train');
      ribbon(train,155);
      hint(train,384,'attack','Cut through the patrol');
      place(train,800,'guard').marked=true;
      hint(train,1000,'jump','Ride the tram or take the high line');
      const line = ride(150,790,471,1270,'tram');
      manifest(line,905,160);
      perch(line,92,247,246,'sign',2);
      perch(line,543,285,195,'crane',3);
      perch(line,1060,297,249,'sign',2);
      perch(line,1570,319,212,'crane',3);
      visitor({x:line.x+704,w:line.travel+56,y:line.y},670,'drone',107);
      const roofs = floor(172,620,365);
      hint(roofs,48,'jump','Jump twice to climb');
      ribbon(roofs,84);
      const annex = floor(110,925,493,'laundry');
      place(annex,565,'guard');
      const balcony = shelf(roofs,447,256,228,'market');
      ribbon(balcony,57);
      const skylight = shelf(annex,245,385,262,'glass');
      pickup(skylight,190,'relic',63);
      pickup(annex,795,'heart');
      const landing = span(555,765,456,'train');
      streetLamp(landing);
      hint(landing,193,'bow','Aim at the lantern drone');
      place(landing,630,'drone',141);
      const steps = floor(118,400,360);
      ribbon(steps,139);
      const ramp = floor(153,930,450,'market');
      place(ramp,470,'guard');
      pickup(ramp,780,'retired');
      const station = floor(127,865,401,'steel');
      place(station,315,'viper');
      ribbon(station,565);
      // Telegraph Row. Catch the night express below the skyline, or chain
      // the suspended signs above it. The routes meet at the patrol house.
      const relay=floor(145,742,484,'laundry');
      perch(relay,30,239,219,'sign',1);
      perch(relay,485,270,211,'crane',1);
      hint(relay,130,'jump','High line · jump twice at the edge',728);
      const express=ride(132,760,460,1650,'tram');
      for(const [x,y,w,kind] of [[101,224,333,'sign'],[673,271,358,'crane'],[1140,200,327,'sign'],[1688,239,322,'crane'],[2157,219,267,'sign']]){
        const high=perch(express,x,w,y,kind,x===1140?1:0);
        // Two counterweights travel in opposite directions over the express.
        if(kind==='crane')high.lift={span:x<1000?54:-52,tempo:1.69};
      }
      visitor({x:express.x+425,w:1390,y:express.y},1020,'drone',128);
      const patrol=floor(136,1190,406,'train');
      visitor(patrol,594,'warden').marked=true;
      cargo(patrol,600,174,'port');
      const depot=span(520,780,460,'steel');
      streetLamp(depot,134);
      pickup(depot,295,'heart');
      const chimneys=floor(167,544,334,'roof');
      const dormers=floor(231,1045,482,'laundry');
      perch(chimneys,189,293,186,'crane',1);
      perch(dormers,53,258,221,'sign');
      perch(dormers,514,301,288,'balcony',1);
      visitor(dormers,608,'shade');
      const overlook=floor(198,885,373,'roof');
      visitor(overlook,466,'hunter');
      const stepsEast=span(568,679,446,'market');
      niche(stepsEast,254,268,204,'balcony');
      const arcade=floor(215,842,482,'market');
      visitor(arcade,400,'viper');
      // The porter holds the low approach while the lookout covers the
      // open end of the train. Leave space to board before either advances.
      visitor(patrol,1074,'hunter');
    });

  street('Lantern Market', 'Find the missing dispatch.', 'market',
    ({niche,floor,perch,span,shelf,place,visitor,streetLamp,pickup,ribbon,hint,cargo,watch}) => {
      const gate = floor(0,1120,482);
      hint(gate,243,'parry','Reflect the incoming shot');
      place(gate,805,'hunter');
      const stalls = floor(95,580,388);
      place(stalls,331,'guard');
      const yard = floor(121,1130,522);
      place(yard,450,'viper');
      place(yard,942,'guard').marked=true;
      const a = shelf(stalls,324,278,253);
      ribbon(a,63);
      const b = shelf(yard,72,320,315,'glass');
      pickup(b,176,'heart');
      const c = shelf(yard,472,337,229);
      pickup(c,240,'relic',56);
      // Silk Row. A low back alley under the stall roofs, a springing canopy
      // and an optional upper gallery that can be reached with a well-timed jump.
      const silk = floor(128,1320,550,'market');
      perch(silk,93,332,355,'awning',1);
      perch(silk,529,278,137,'balcony',3,66);
      perch(silk,925,289,316,'awning',2);
      hint(silk,-550,'jump','Awning · jump twice at the edge',750);
      visitor(silk,728,'viper');
      cargo(silk,651,209,'silk');
      const tea = floor(145,734,443,'roof');
      perch(tea,21,330,188,'balcony',2);
      visitor(tea,466,'guard');
      const bridge = floor(129,520,385,'steel');
      ribbon(bridge,147,4);
      const tower = span(610,944,403,'roof');
      streetLamp(tower);
      pickup(tower,282,'retired');
      place(tower,771,'hunter');
      const shops = floor(148,1070,485);
      place(shops,350,'drone',170);
      place(shops,754,'guard');
      const shade = shelf(shops,481,340,294,'market');
      ribbon(shade,90);
      const ledge = floor(174,495,390,'laundry');
      hint(ledge,-40,'dash','Dash at the peak',832,true);
      const tram = floor(318,770,398,'train');
      ribbon(tram,65);
      place(tram,444,'viper');
      // An awning route weaves in and out of the upper tea houses. Staying
      // below gives room for parries and a clear shot at the hanging rolls.
      const arcade=floor(122,1910,530);
      perch(arcade,28,337,342,'awning');
      perch(arcade,523,336,154,'balcony',1,74);
      perch(arcade,1020,334,287,'awning',1);
      perch(arcade,1487,361,148,'balcony',1,69);
      visitor(arcade,820,'shade');
      visitor(arcade,1573,'hunter');
      const teaHouse=floor(118,660,383,'roof');
      hint(teaHouse,165,'jump','Spring across the dye yard');
      const yardEast=floor(220,1268,502);
      watch(yardEast,718,'warden');
      cargo(yardEast,686,195,'silk');
      const arch=span(567,843,478,'steel');
      streetLamp(arch,131);
      pickup(arch,302,'heart');
      const bazaar=floor(129,1680,539);
      perch(bazaar,72,354,337,'awning');
      perch(bazaar,599,334,200,'balcony',1);
      perch(bazaar,1144,316,306,'awning',1);
      visitor(bazaar,610,'guard');
      visitor(bazaar,1135,'shade');
      const lanterns=floor(156,871,401,'market');
      visitor(lanterns,515,'reaper');
      const crossing=span(614,777,485,'steel');
      niche(crossing,335,292,275,'sign');
      // A striped spring takes the runner across the shot line and up
      // behind the rooftop sentry. The street below still leads to the tram.
      perch(tower,339,257,213,'awning');
      perch(shops,31,272,202,'balcony',1);
      perch(ledge,48,255,221,'awning');
      perch(tram,184,342,124,'balcony',1);
      hint(tower,340,'jump','Vault over the sentry');
    });

  street('Switchyard', 'Follow the signal east.', 'train',
    ({niche,floor,manifest,ride,perch,span,shelf,place,visitor,streetLamp,pickup,ribbon,hint,rail}) => {
      const platform = floor(0,745,485,'steel');
      ribbon(platform,355);
      const express = span(522,960,425);
      place(express,442,'viper').marked=true;
      place(express,813,'drone',185);
      // Leave a visible lip to wall-jump from after duelling the drone
      // in midair. The far edge, heart, and cable stay at the same marks.
      const freight = floor(118,714,498);
      pickup(freight,348,'heart');
      const car = floor(153,675,389);
      place(car,386,'guard');
      const cable = shelf(freight,129,310,294,'steel');
      hint(cable,-24,'dash','Jump, then dash over the gap',686);
      ribbon(cable,104);
      const beam = shelf(car,72,289,205,'steel');
      pickup(beam,177,'relic');
      const depot = span(620,1110,468,'steel');
      streetLamp(depot);
      pickup(depot,300,'retired');
      place(depot,780,'hunter');
      const upper = shelf(depot,430,309,292,'glass');
      ribbon(upper,87);
      hint(upper,150,'down','Drop through a walkway');
      // The bell calls the high freight siding. A separate service gantry
      // above the line lets an experienced runner bypass the lift.
      const hoist=ride(149,602,517,1060,'winch',204);
      manifest(hoist,840,210);
      perch(hoist,34,252,254,'sign',1);
      perch(hoist,480,271,173,'sign',2);
      // Keep the tokens in the high jump arc as well as within reach on foot.
      perch(hoist,947,268,146,'crane',3,86);
      const flat = floor(148,710,346);
      place(flat,330,'viper');
      const slow = floor(155,1040,463);
      hint(slow,351,'grapple','Rail ahead · strike mid-ride',628);
      place(slow,272,'drone',170);
      place(slow,761,'guard');
      const turn = span(560,884,430,'steel');
      rail(slow,turn);
      ribbon(turn,156);
      // Meet the first flying cut at dismount range. The hunter starts
      // closer but still winds up at the usual point during the ride.
      place(turn,410,'hunter').entryDelay=.55;
      // Freight sidings. A relay of overhead trolleys
      // alternates with platforms high enough to bypass the engineers.
      const yard=floor(168,1350,513,'steel');
      visitor(yard,675,'engineer');
      visitor(yard,956,'drone',138);
      perch(yard,56,353,285,'sign',1);
      perch(yard,622,311,192,'crane',1);
      perch(yard,1082,240,239,'sign');
      const bay=span(608,900,465);
      rail(yard,bay);
      visitor(bay,493,'heavy').marked=true;
      const gantry=span(574,744,425,'steel');
      rail(bay,gantry);
      streetLamp(gantry,131);
      pickup(gantry,329,'heart');
      const lower=floor(131,749,506);
      visitor(lower,418,'guard');
      const crate=ride(144,579,506,1300,'winch',177);
      perch(crate,29,284,291,'sign');
      perch(crate,500,342,192,'crane',1);
      perch(crate,1030,296,156,'sign',1,82);
      niche(crate,1522,325,221,'crane');
      const roof=floor(140,644,347,'steel');
      const customs=floor(205,1156,465);
      visitor(customs,556,'ronin');
      const exit=span(580,673,440,'roof');
      rail(customs,exit);
      // Hoist relay high above the engineer's patrol, with a landing
      // ledge at the far end for a deliberate drop back to the rail.
      perch(lower,60,311,296,'crane').lift={span:66,tempo:1.79};
      perch(lower,466,253,179,'sign',1);
      perch(customs,109,322,251,'crane').lift={span:-71,tempo:1.62};
      perch(customs,598,281,154,'sign',1);
      visitor(customs,936,'hunter');
    });

  street('Tollhouse', 'Break the Collector’s blockade.', 'steel',
    ({niche,floor,span,shelf,place,streetLamp,pickup,ribbon,arena,visitor,perch,cargo,hint}) => {
      const entry = floor(0,1100,440,'roof');
      place(entry,665,'guard');
      const tower = floor(195,794,338);
      place(tower,574,'hunter');
      const toll = floor(152,1105,505,'market');
      place(toll,450,'viper');
      place(toll,912,'guard');
      const wire = shelf(tower,620,317,218);
      ribbon(wire,85);
      const booth = shelf(toll,463,313,290,'glass');
      pickup(booth,170,'relic');
      const stairs = floor(133,514,402);
      pickup(stairs,255,'retired');
      const court = span(550,765,468,'roof');
      streetLamp(court,165);
      pickup(court,370,'retired');
      ribbon(court,522);
      // Stairwell inside the tollhouse. Ascend the filing galleries,
      // drop onto the guard and use the customs press to break its escort.
      const files=floor(168,1385,498,'market');
      perch(files,70,364,284,'balcony',1);
      perch(files,575,318,184,'balcony',1);
      perch(files,1089,285,272,'balcony',1);
      visitor(files,675,'warden');
      visitor(files,1021,'hunter');
      const mezz=floor(185,729,351);
      visitor(mezz,442,'shade');
      const balcony=floor(137,596,246);
      hint(balcony,281,'jump','Leap onto the gallery above the press');
      const hall=floor(149,1496,410);
      niche(hall,50,381,210,'balcony');
      visitor(hall,705,'heavy');
      cargo(hall,715,157,'port');
      visitor(hall,1186,'engineer');
      const lobby=floor(141,878,480,'roof');
      visitor(lobby,513,'ronin').watch=true;
      const waiting=span(552,812,480);
      streetLamp(waiting,152);
      pickup(waiting,423,'heart');
      arena('collector',480);
      // The bailiff's firing ledge splits the stairs from the trap below.
      // Stay on the upper walk to face him, or drop at the gallery door.
      const lookout=perch(hall,899,428,164,'balcony',1);
      // Let the press guard and mechanic open first. The lookout then
      // covers their recovery instead of hiding his bolt in the first shot.
      visitor(lookout,240,'hunter').entryDelay=2.8;
      perch(lobby,83,246,293,'balcony');
      hint(lookout,72,'down','Drop behind the machinery');
      // Move the old court heart to the end of the customs press. Both
      // routes can drop back for it before taking on the last duellist.
      pickup(hall,1368,'heart');
    });

  street('Glass Alley', 'Trace the stolen current.', 'glass',
    ({niche,floor,span,shelf,place,streetLamp,pickup,ribbon,perch,hint,visitor,cargo,watch}) => {
      const porch = floor(0,820,499,'market');
      ribbon(porch,500);
      const panes = floor(137,543,398);
      place(panes,332,'viper');
      const roof = floor(157,620,310);
      place(roof,409,'hunter').marked=true;
      const arcade = floor(84,1930,545,'market');
      const firstPane=perch(arcade,9,333,326,'glass',3);
      hint(firstPane,-90,'jump','Shards stun guards below',978);
      hint(firstPane,888,'dash','Glass recharges dash',920);
      perch(arcade,444,326,276,'glass',3);
      perch(arcade,958,360,321,'glass',3);
      perch(arcade,1476,353,276,'glass',3);
      visitor(arcade,574,'viper');
      visitor(arcade,1528,'guard');
      const plaza = floor(91,1290,515,'roof');
      place(plaza,621,'guard');
      cargo(plaza,555,176,'glass');
      place(plaza,960,'viper');
      const high = shelf(plaza,69,390,242);
      ribbon(high,94,4);
      const side = shelf(plaza,696,262,322,'glass');
      pickup(side,144,'heart');
      const shop = floor(133,478,428,'market');
      ribbon(shop,180);
      const gallery = span(610,1070,397);
      streetLamp(gallery);
      pickup(gallery,323,'retired');
      place(gallery,800,'hunter');
      const garden = floor(221,970,459,'roof');
      place(garden,345,'drone',166);
      place(garden,690,'guard');
      const hinge = shelf(gallery,810,320,231);
      ribbon(hinge,85);
      const prism = shelf(garden,257,360,255,'glass');
      pickup(prism,211,'relic');
      const port = floor(173,543,365,'steel');
      ribbon(port,125);
      const lift = span(580,922,489,'dock');
      place(lift,510,'viper');
      // Conservatory. The brittle upper panes are a fast path across two
      // glass houses. A failed crossing deposits you in a patrolled nursery.
      const nursery=floor(127,2290,534,'glass');
      // The entrance must leave a running double jump enough room
      // to see the fissures and connect the first cut before stepping off.
      for(const [x,y,w=300] of [[-11,337,496],[535,252],[995,191],[1476,283],[1931,342]])
        perch(nursery,x,w,y,'glass',x===995?1:0).linked=true;
      visitor(nursery,505,'shade');
      visitor(nursery,1310,'hunter');
      visitor(nursery,1706,'guard');
      const atrium=floor(177,1380,407,'roof');
      watch(atrium,765,'reaper');
      cargo(atrium,740,169,'glass');
      const lab=span(540,748,470,'glass');
      streetLamp(lab);
      pickup(lab,339,'heart');
      const steps=floor(173,605,342);
      floor(155,645,265,'roof');
      perch(steps,131,270,147,'glass',1,70);
      const winter=floor(226,1736,425,'glass');
      perch(winter,86,328,200,'glass',1);
      perch(winter,659,309,266,'glass');
      niche(winter,1196,332,184,'glass');
      visitor(winter,626,'heavy');
      visitor(winter,1098,'engineer');
      const bay=span(590,1188,507,'dock');
      visitor(bay,620,'shade');
      hint(lift,395,'jump','Land on glass, then strike',700);
    });

  street('Last Pier', 'Reach the outer breakwater.', 'dock',
    ({niche,floor,span,shelf,place,streetLamp,pickup,ribbon,hint,harbor,manifest,cargo,perch,watch,visitor}) => {
      const pier = floor(0,968,507);
      place(pier,578,'viper');
      cargo(pier,526,190,'port');
      const berth = floor(132,720,424);
      place(berth,506,'hunter');
      const pierhead = span(570,993,510,'steel');
      place(pierhead,387,'guard').marked=true;
      place(pierhead,802,'drone',175);
      const crane = shelf(pierhead,364,297,338);
      ribbon(crane,70);
      const deck = floor(215,530,421);
      pickup(deck,207,'heart');
      hint(deck,0,'jump','Pallets · jump again at the peak',705);
      const tenders=harbor();
      manifest(tenders[1],395,172);
      const boat = floor(148,1130,499);
      streetLamp(boat);
      pickup(boat,234,'retired');
      place(boat,782,'hunter');
      const bridge = floor(120,840,386,'steel');
      place(bridge,444,'guard');
      const mast = shelf(boat,466,284,290);
      ribbon(mast,78);
      const boom = shelf(bridge,43,340,216);
      pickup(boom,167,'relic');
      const boardwalk = floor(167,640,472);
      place(boardwalk,321,'viper');
      const quay = span(609,1100,496);
      const service=perch(boardwalk,boardwalk.w,609,473,'bridge');
      service.switchX=boardwalk.x+boardwalk.w-42;
      service.switchY=boardwalk.y-108;
      place(quay,370,'guard');
      place(quay,801,'hunter');
      ribbon(quay,908);
      // Customs basin. The second inlet is staggered, with low gangplanks
      // and an irregular chain of swinging slings above them.
      const wharf=floor(155,1290,496);
      watch(wharf,756,'heavy');
      cargo(wharf,754,190,'port');
      const light=floor(189,780,404,'steel');
      streetLamp(light,168);
      pickup(light,322,'heart');
      const east=harbor(true);
      const jetty=floor(157,1154,499);
      visitor(jetty,565,'reaper');
      visitor(jetty,915,'hunter');
      const bollard=floor(204,663,391,'steel');
      const pierEast=span(598,1345,480,'dock');
      visitor(pierEast,660,'ronin');
      perch(pierEast,52,373,288,'crane',1);
      niche(pierEast,692,337,211,'crane');
      const cabin=floor(197,882,419,'steel');
      visitor(cabin,492,'shade');
      floor(159,540,480,'dock');
      // A flying sentry moves over the far basin. Players on the boats
      // can deflect its shots, those on the slings can meet it in midair.
      visitor({x:east[1].x-128,w:east[1].w+286,y:520},673,'drone',168);
      hint(light,80,'jump','Pallets · jump again at the peak',805);
    });

  street('The Ferry Gate', 'Face the Iron Ferryman.', 'dock',
    ({floor,streetLamp,pickup,ribbon,arena,visitor,span,cargo,perch}) => {
      const gate = floor(0,985,480);
      streetLamp(gate,514);
      ribbon(gate,250);
      pickup(gate,655,'heart');
      // The last watch. Empty boat slips force a leap between frontal
      // patrols. The last lamp lights the approach to the duel.
      const rampart=floor(167,1320,509,'steel');
      visitor(rampart,572,'warden');
      visitor(rampart,936,'engineer');
      cargo(rampart,607,205,'port');
      perch(rampart,136,334,326,'crane',1);
      const stairs=floor(180,628,394,'dock');
      const quay=span(553,1489,500);
      visitor(quay,533,'ronin').watch=true;
      visitor(quay,1080,'shade');
      perch(quay,614,389,272,'crane',1);
      const rest=floor(132,795,480);
      streetLamp(rest,233);
      pickup(rest,405,'heart');
      pickup(rest,546,'retired');
      arena('ferryman',480);
      // A hanging service run can take the player over the customs press.
      // Rejoin the dock before the hook, without bypassing the final duel.
      perch(rampart,813,275,263,'crane').lift={span:67,tempo:1.91};
      perch(stairs,123,282,162,'sign',1);
    });
  // The Sunken Empire. Each section is one continuous space, with a low
  // combat path and optional runs across the rigging, eaves and galleries.
  function empire(name, subtitle, material, build) {
    street(name, subtitle, material, tools => {
      const {floor,span,place,perch,pickup,rail,streetLamp} = tools;
      function path(gap,w,y,kind,patrol=[]){
        const deck = (gap>=400 ? span : floor)(gap,w,y,kind);
        for(const [id,dx,marked] of patrol){
          const unit=place(deck,dx,id,id==='leech'||id==='peacock'?145:0);
          if(marked)unit.marked=true;
        }
        return deck;
      }
      function high(base,...panels) {
        for(const [x,y,w,kind,coin=0,dy=0] of panels){
          const surface=perch(base,x,w,y,kind,coin);
          if(kind==='sling')surface.phase=(x*.017+y*.009)%(Math.PI*2);
          if(dy)surface.lift={span:dy,tempo:1.63+x%13*.03};
        }
      }
      function haven(base,dx=132) {
        streetLamp(base,dx);
        pickup(base,dx+130,'heart');
      }
      function railTo(left,...args){
        const right=path(...args);
        rail(left,right);
        return right;
      }
      build({...tools,path,high,haven,railTo});
    });
  }

  empire('Ghost Harbour', 'Follow the wake through the fog.', 'dock',
    ({path,high,harbor,niche,hint,pickup,manifest,shelf,railTo,haven,cargo,ribbon}) => {
      const bow=path(0,1320,474,'dock',[['drowned',845]]);
      hint(bow,305,'parry','Catch the diver on the rise');
      high(bow,[350,273,300,'crane',1],[855,231,310,'sling']);
      const landing=path(152,880,529,'steel',[['leech',474]]);
      hint(landing,602,'jump','Skiffs below · swinging cargo above');
      harbor(true);
      const customs=path(155,1370,463,'dock',[['drowned',504],['bronze',1005,true]]);
      cargo(customs,1030,173,'port');
      high(customs,[215,301,280,'crane',1],[619,204,246,'crane']);
      const station=path(545,1330,425,'steel',[['palace',888]]);
      haven(station);
      manifest(station,627,146);
      high(station,[360,249,318,'sign',1],[882,172,330,'balcony']);
      const crane=path(146,890,515,'dock',[['leech',580]]);
      high(crane,[190,286,298,'crane',1,53]);
      const viaduct=railTo(crane,592,1410,484,'train',[['drowned',657],['drowned',1175]]);
      cargo(viaduct,682,184,'port');
      const mast=shelf(viaduct,728,292,265);
      pickup(mast,164,'relic');
      const lock=path(191,680,394,'steel');
      ribbon(lock,169);
      const ships=path(160,1024,511,'dock',[['palace',548]]);
      high(ships,[30,242,275,'crane'],[536,318,293,'sling',1]);
      harbor();
      const fuel=path(128,1360,494,'steel',[['bronze',569],['leech',1070]]);
      high(fuel,[245,312,317,'crane',1],[848,227,309,'sign']);
      const craneTwo=path(170,988,409,'dock',[['drowned',512]]);
      const breakwater=path(530,1497,497,'dock',[['drowned',484],['palace',1018,true]]);
      cargo(breakwater,990,194,'port');
      high(breakwater,[39,311,248,'sling',1],[510,216,307,'sling'],[1138,278,258,'crane']);
      const stairs=path(169,804,419,'steel');
      haven(stairs);
      niche(stairs,359,302,223,'crane');
      railTo(stairs,560,1262,460,'train',[['bronze',833]]);
      path(147,902,495,'roof',[['drowned',446]]);
    });

  empire('The Silent Palace', 'Breach the ivory guard.', 'market',
    ({path,high,niche,pickup,shelf,hint,arena,haven,cargo,ribbon}) => {
      const gate=path(0,1440,490,'market',[['palace',741],['peacock',1167]]);
      hint(gate,260,'bow','Aim above the palace guard');
      high(gate,[372,287,326,'balcony',1],[947,222,348,'balcony']);
      const plane=path(155,841,405,'roof',[['silk',472]]);
      high(plane,[190,175,265,'awning',1]);
      const garden=path(135,1820,540,'market',[['palace',634],['bronze',1430]]);
      hint(garden,46,'jump','Spring from silk · dive into the guard');
      high(garden,[130,352,294,'awning'],[632,171,336,'balcony',1],[1183,319,297,'awning']);
      cargo(garden,644,255,'silk');
      const tower=path(560,1130,441,'roof',[['silk',765]]);
      haven(tower);
      const cloister=path(173,1640,526,'market',[['peacock',509],['palace',1128]]);
      high(cloister,[92,313,288,'awning',1],[555,128,306,'balcony'],[1040,279,310,'awning',1]);
      const arch=shelf(cloister,1474,240,249,'roof');
      pickup(arch,122,'relic');
      const nest=path(130,726,390,'roof',[['bronze',436]]);
      const pool=path(520,1230,482,'steel',[['silk',595]]);
      niche(pool,810,299,248,'balcony');
      const west=path(187,932,417,'roof');
      ribbon(west,196);
      high(west,[486,213,287,'balcony',1]);
      const court=path(183,1660,531,'market',[['palace',526],['silk',1136]]);
      high(court,[270,324,282,'awning'],[829,181,300,'balcony',1],[1305,324,291,'awning']);
      cargo(court,1118,240,'silk');
      const hall=path(165,909,467,'roof');
      haven(hall);
      hint(hall,526,'dash','Watch the ivory blade');
      arena('janissary',481);
    });

  empire('Beneath the Crown', 'Pursue the Crimson Crane.', 'roof',
    ({path,high,niche,pickup,shelf,hint,arena,haven,railTo,cargo}) => {
      const square=path(0,1470,518,'market',[['silk',729],['bronze',1190]]);
      high(square,[369,322,310,'awning',1],[864,165,328,'balcony',1]);
      const dome=path(158,957,407,'roof',[['duelist',604]]);
      hint(dome,688,'grapple','Cross the wire between spires');
      const roof=railTo(dome,620,1240,388,'roof',[['peacock',683]]);
      high(roof,[480,199,340,'balcony',1]);
      const arcade=path(178,1880,513,'market',[['silk',795],['palace',1514]]);
      hint(arcade,49,'dash','Glass gives way · dash across');
      high(arcade,[167,337,297,'glass',1],[583,239,299,'glass'],[1005,155,325,'glass',1],[1484,285,298,'glass']);
      cargo(arcade,813,218,'glass');
      const west=path(152,836,425,'roof');
      haven(west);
      niche(west,361,294,207,'balcony');
      const east=railTo(west,590,1270,454,'roof',[['duelist',637],['peacock',1093]]);
      const tents=path(140,1605,539,'market',[['silk',560],['bronze',1065]]);
      high(tents,[43,354,334,'awning'],[529,170,347,'glass',1],[1001,257,312,'awning']);
      pickup(shelf(tents,1415,250,257,'roof'),132,'relic');
      const needle=path(186,752,396,'roof');
      const vault=railTo(needle,603,1341,455,'roof',[['silk',701],['silk',1116]]);
      high(vault,[381,244,250,'glass'],[830,167,345,'balcony',1]);
      const night=path(193,948,475,'roof');
      haven(night);
      hint(night,592,'parry','Read the arc of the twin blades');
      arena('cranequeen',475);
    });

  empire('The Drowned Cathedral', 'Silence the Basilisk.', 'steel',
    ({path,high,niche,pickup,shelf,hint,arena,haven,cargo,manifest,harbor}) => {
      const well=path(0,1240,401,'roof',[['sentinel',844]]);
      const drain=path(167,948,525,'steel',[['leech',579]]);
      hint(drain,743,'jump','Take the floating planks or the slings');
      harbor();
      const columns=path(151,1435,498,'steel',[['drowned',553],['leech',1101]]);
      high(columns,[207,306,334,'crane',1,46],[858,228,313,'sling']);
      manifest(columns,659,154);
      const plinth=path(145,1130,382,'roof',[['sentinel',704]]);
      haven(plinth);
      const crypt=path(564,1640,512,'steel',[['drowned',522],['drowned',1205]]);
      cargo(crypt,1190,223,'port');
      high(crypt,[109,313,324,'sling'],[672,190,331,'sling',1],[1180,312,302,'sling']);
      const heads=path(206,713,428,'roof',[['leech',367]]);
      const pool=path(159,1186,526,'dock',[['sentinel',642]]);
      high(pool,[62,299,285,'crane',1,68]);
      pickup(shelf(pool,601,315,251),146,'relic');
      harbor(true);
      const breach=path(131,1269,470,'steel',[['drowned',646]]);
      niche(breach,779,316,210,'crane');
      const eye=path(534,926,477,'steel');
      haven(eye);
      hint(eye,552,'dash','Keep moving between the pillars');
      arena('basilisk',481);
    });

  empire('The Forgotten Line', 'Catch the last armoured train.', 'train',
    ({path,high,niche,pickup,shelf,hint,ride,haven,railTo,cargo,ribbon}) => {
      const platform=path(0,1270,468,'steel',[['railhunter',818]]);
      const van=path(159,1150,508,'train',[['mantis',679]]);
      hint(van,825,'dash','Dash on the carriage roof for speed');
      const express=ride(154,773,485,1885,'tram');
      high(express,[97,267,328,'sign',1],[632,153,326,'crane'],[1177,237,346,'sign',1],[1736,174,315,'crane'],[2260,297,299,'sign',1]);
      const motor=path(132,1590,484,'train',[['railhunter',664],['bronze',1154,true]]);
      cargo(motor,1166,172,'glass');
      const switchBox=path(185,1040,416,'steel');
      haven(switchBox);
      niche(switchBox,503,325,192,'sign');
      const signals=railTo(switchBox,610,1390,495,'steel',[['mantis',645],['leech',1046]]);
      high(signals,[439,261,270,'glass',1],[918,157,302,'sign',1]);
      const flat=path(215,870,420,'train',[['railhunter',490]]);
      const lights=path(137,1430,522,'steel',[['bronze',497],['palace',1041]]);
      high(lights,[93,314,301,'crane',1,68],[531,236,327,'glass']);
      pickup(shelf(lights,871,220,235),112,'relic');
      const north=path(149,692,458,'train');
      ribbon(north,122);
      const local=ride(120,823,494,1458,'tram');
      high(local,[48,275,342,'sign',1],[560,195,316,'glass'],[1022,294,342,'crane',1,70],[1516,161,331,'sign'],[1934,262,329,'glass',1]);
      const tunnel=path(139,1660,502,'train',[['railhunter',689],['railhunter',1242]]);
      cargo(tunnel,718,206,'port');
      const cables=path(169,904,406,'steel',[['leech',574]]);
      const barricade=railTo(cables,561,1620,468,'train',[['duelist',705],['mantis',1264,true]]);
      high(barricade,[371,243,333,'glass',1],[989,180,305,'sign',1]);
      const yard=path(171,962,505,'steel');
      haven(yard);
      const baggage=path(503,1067,463,'train',[['railhunter',651]]);
      cargo(baggage,675,148,'port');
      path(157,961,500,'steel',[['brute',484]]);
    });

  empire('The Black Arsenal', 'Break the assembly line.', 'steel',
    ({path,high,niche,pickup,shelf,hint,ride,haven,railTo,cargo,manifest}) => {
      const press=path(0,1430,506,'steel',[['brute',875]]);
      cargo(press,883,211,'port');
      hint(press,288,'bow','Drop the freight onto the armour');
      const kiln=path(177,1230,446,'train',[['mantis',583],['peacock',968]]);
      const belts=railTo(kiln,594,1550,526,'steel',[['railhunter',661],['brute',1180,true]]);
      high(belts,[380,330,303,'crane',1,65],[888,234,295,'crane',0,-70]);
      cargo(belts,1171,190,'port');
      const bell=path(127,831,519,'steel');
      haven(bell);
      hint(bell,610,'attack','Strike the bell on the lift');
      const gantry=ride(140,618,515,1338,'winch',177);
      high(gantry,[285,244,331,'crane',1],[830,165,323,'crane',1],[1340,193,302,'glass']);
      const silo=path(140,1159,393,'steel',[['bronze',748]]);
      const forge=path(156,1590,534,'steel',[['sentinel',561],['mantis',1108]]);
      high(forge,[207,306,329,'crane',1,-53],[722,201,298,'glass',1]);
      manifest(forge,592,144);
      cargo(forge,1115,234,'port');
      const ladder=path(149,821,416,'train');
      pickup(shelf(ladder,310,304,209),141,'relic');
      const vault=railTo(ladder,600,1430,501,'steel',[['brute',743],['leech',1160]]);
      high(vault,[367,289,283,'crane',1,62],[927,167,294,'sign']);
      const loader=path(139,659,482,'steel');
      hint(loader,172,'attack','Ring the second hoist');
      const cage=ride(151,604,514,1130,'winch',142);
      high(cage,[80,249,345,'crane'],[632,180,327,'glass',1],[1100,216,302,'crane',1,-49]);
      const stores=path(149,1290,427,'train',[['mantis',635],['bronze',1004]]);
      const batteries=railTo(stores,570,1550,507,'steel',[['palace',634],['immortal',1174,true]]);
      cargo(batteries,1140,197,'port');
      const armoury=path(163,972,459,'steel');
      haven(armoury);
      niche(armoury,547,290,229,'crane');
      const chutes=path(188,1140,516,'train',[['duelist',681]]);
      high(chutes,[64,320,313,'crane',1,65],[673,240,283,'crane',1,-74]);
    });

  empire("The Emperor's Tomb", 'End the reign of the Immortal Emperor.', 'roof',
    ({path,high,niche,hint,arena,haven,railTo,cargo,ribbon}) => {
      // Seven towers, a final test of each traversal technique.
      const first=path(0,1510,505,'market',[['palace',818],['peacock',1237]]);
      high(first,[268,316,319,'awning'],[771,165,368,'balcony',1]);
      const second=path(158,1168,401,'roof',[['immortal',678]]);
      const third=railTo(second,609,1492,489,'roof',[['silk',606],['bronze',1156]]);
      high(third,[446,257,301,'glass',1],[910,203,291,'glass']);
      cargo(third,612,174,'silk');
      const fourth=path(146,1473,539,'steel',[['sentinel',1027]]);
      haven(fourth);
      high(fourth,[470,332,307,'sling',1],[989,210,336,'sling']);
      const fifth=path(169,1174,413,'roof',[['duelist',671]]);
      niche(fifth,445,307,172,'balcony');
      const sixth=railTo(fifth,544,1590,476,'steel',[['mantis',686],['immortal',1222]]);
      high(sixth,[440,255,314,'crane',1,51],[977,183,323,'balcony']);
      const last=path(151,1204,465,'roof');
      haven(last);
      ribbon(last,473);
      hint(last,864,'parry','Wait for the Emperor to strike');
      arena('emperor',476);
    });
  window.RainLevels = levels;
})();
