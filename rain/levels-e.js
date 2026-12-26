/* III • The Last Mortal. From the land walls to the Black Sea. */
(()=>{
  'use strict';
  const {empire}=RainStreets;
  const fight=(t,b,kind,...waves)=>t.arena(b.x+85,b.x+b.w-86,{kind,waves,y:b.y});
  const hooks=(p,skin,...pairs)=>{for(const [x,y] of pairs)p.anchor(x,y,{skin})};
  function cache(t,b,dx,y,kind='balcony'){
    const loft=t.perch(b,dx,370,y,kind);
    t.pickup(loft,274,'relic');t.niche(b,dx-177,180,y-134,'sign','eaves');
    return loft;
  }
  empire('The Breach','Turn the guns on the siege engine.','rampart',t=>{
    const {floor,place,perch,park,level,haven,arena,hint,works,pickup,niche}=t;
    const gate=floor(0,2190,486);
    level.shells=[{x:700,y:486,demo:true},{x:1320,y:486,end:2130}];
    hint(gate,754,'dash','When the line locks, dash away',560);
    place(gate,1690,'ram');
    const stones=floor(90,1900,525);
    place(stones,380,'beetle',120);
    perch(stones,360,285,300,'balcony',1);
    park.anchor(stones.x+785,138,{skin:'lamp'});
    const walls=level.breakwalls=[];
    for(const dx of [1300,1445])walls.push({x:stones.x+dx,y:stones.y});
    place(stones,1620,'ram');
    const arch=floor(80,1360,450,'arch');haven(arch);
    park.climb(arch.x+450,132,450);
    perch(arch,365,300,140,'scaffold');
    const shed=perch(arch,800,520,60,'balcony');
    pickup(shed,410,'relic');niche(arch,840,170,-118,'sign');
    const clerk=floor(60,1130,495,'timber');
    works({stage:clerk});
    const field=floor(55,2280,570);
    for(const dx of [955,1100])walls.push({x:field.x+dx,y:field.y});
    place(field,1275,'ram');place(field,1880,'beetle',120);
    level.shells.push({x:field.x+480,y:570,end:field.x+2050});
    perch(field,115,480,356,'scaffold',1);
    park.crumble(field.x+730,284,243);
    perch(field,1240,450,242,'balcony',1);
    const rise=field.x+field.w;
    park.slope(rise+38,569,710,-196,'tiles');
    const turrets=floor(850,770,373,'tower');
    t.pickup(turrets,100,'heart');
    place(turrets,440,'beetle',120);
    park.wallrun(turrets.x+840,129,375,250,'brick');
    const bastion=floor(462,1830,488,'arch');
    hooks(park,'lamp',[turrets.x+960,109]);
    fight(t,bastion,'shutter',['ram'],['beetle','ram']);
    perch(bastion,516,210,320,'scaffold');
    perch(bastion,1020,216,270,'capital',1);
    const east=floor(80,970,486);haven(east);
    arena('siege',486);
  });

  // Balat • a pair of facing houses. The spool's own work makes the
  // shortest jump. On the way down, the washing lines turn into a slide.
  empire('The Red Thread','Follow the red silk through Balat.','timber',t=>{
    const {floor,place,perch,park,haven,arena,hint,works,token}=t;
    function laundry(b,dx){
      place(b,dx,'spool');
      for(const d of [-1,1])perch(b,dx+d*224-90,180,b.y-143,'balcony');
    }
    const lane=floor(0,1450,472,'bazaar');laundry(lane,820);
    const yard=floor(95,1200,509);place(yard,835,'needle');
    hint(yard,205,'grapple','Catch a pin after it strikes the wall',470);
    park.climb(yard.x+1060,208,509,{kind:'rope'});
    perch(yard,971,188,216,'eave');
    const roof=floor(164,850,321,'tiles');laundry(roof,416);
    park.swing(roof.x+996,-55,183,{kind:'lantern'});
    const row=floor(327,1320,235,'tiles');
    place(row,596,'needle');haven(row,940);
    park.slope(row.x+1380,255,528,262,'tiles');
    const shop=floor(708,1260,522);works({stage:shop});
    const stair=floor(10,940,555,'arch');
    park.climb(stair.x+106,306,555);
    perch(stair,45,364,316,'balcony',1);
    cache(t,stair,555,135);park.door(stair.x+737,555,stair.x+681,135);
    const hall=floor(70,1700,455,'bazaar');
    laundry(hall,690);place(hall,1440,'needle');
    perch(hall,984,266,177,'eave',1);
    park.paper(hall.x+1866,248,{kind:'kite'});
    const line=floor(414,1150,387,'tiles');
    haven(line);place(line,874,'spool');
    perch(line,418,230,228,'cable');
    hooks(park,'lamp',[line.x+1360,140]);
    const court=floor(374,1740,495);
    fight(t,court,'shutter',['needle'],['spool','needle']);
    for(const dx of [418,1010])perch(court,dx,239,340,'balcony');
    const porch=floor(82,800,472,'arch');
    token(porch.x+380,424,'rest','heart');
    arena('nermin',472);
  });

  // The Golden Horn • across a repair dock, under the plating press and
  // into a second hull. The submerged cabin is optional, never a soft lock.
  empire('Deadweight','Silence the guns and board the floating dock.','foundry',t=>{
    const {floor,place,perch,park,haven,arena,hint,works,pickup}=t;
    const slip=floor(0,1570,500,'jetty');
    place(slip,975,'riveter');
    hint(slip,370,'jump','Climb the rivets after they cool',510);
    const hull=floor(155,1410,397);
    hint(hull,80,'grapple','Pull hot scrap into the magnet',515);
    place(hull,744,'scrapper');perch(hull,780,285,183,'crane',1);
    park.sink(hull.x+1535,458,208,{depth:88});
    const beam=floor(432,1690,505);
    place(beam,405,'riveter');place(beam,1200,'scrapper');
    park.press(beam.x+734,209,142,426,{period:3.8});
    perch(beam,550,186,306,'grate');
    const landing=floor(115,780,548,'ferrydeck');haven(landing);
    const bay=floor(65,1260,638,'cistern');works({stage:bay});
    park.climb(bay.x+1052,295,638,{kind:'chain'});
    cache(t,bay,525,315,'grate');perch(bay,901,252,462,'scaffold');
    const crane=floor(70,1250,496);
    place(crane,730,'riveter');
    const lip=crane.x+crane.w;
    park.crumble(lip+120,415,182,'grate',{hold:.76});
    park.crumble(lip+454,348,197,'grate',{hold:.69});
    park.sink(lip+787,454,215);
    hooks(park,'crane',[lip+278,81],[lip+778,41]);
    const aft=floor(1180,1140,436,'ferrydeck');haven(aft);
    place(aft,809,'scrapper');
    const slipway=floor(125,1800,505);
    fight(t,slipway,'steam',['riveter'],['scrapper','riveter']);
    perch(slipway,961,245,306,'crane',1);
    const bow=floor(80,920,500,'ferrydeck');pickup(bow,602,'heart');
    arena('rauf',500);
  });

  // İstiklal • a tram snakes past the arcade. Rain under the feet, the
  // springs and the cable tell the truth even with bloom disabled.
  empire('On Air','Find the voice that moves the tram.','wagon',t=>{
    const {floor,place,perch,park,haven,arena,hint,works,pickup}=t;
    const tunnel=floor(0,1470,484,'arch');place(tunnel,960,'ticket');
    hint(tunnel,404,'attack','Only the real boots splash',500);
    const car=floor(96,1540,449);
    place(car,947,'projector');perch(car,382,288,267,'neon',1);
    const vx=car.x+car.w;
    park.slope(vx+55,432,626,-201,'lead');
    park.bar(vx+846,24);
    const gallery=floor(1100,1395,280,'tiles');
    place(gallery,644,'ticket');
    park.shutter(gallery.x+1055,30,280);
    const arcade=floor(90,870,505,'bazaar');haven(arcade);
    park.climb(arcade.x+605,262,505);
    perch(arcade,443,332,282,'balcony');
    const studio=floor(70,1290,525,'bazaar');works({stage:studio});
    cache(t,studio,207,123,'eave');
    park.door(studio.x+1108,525,studio.x+368,123);
    const strip=floor(96,1800,501);
    place(strip,490,'ticket');place(strip,1285,'projector');
    perch(strip,657,414,288,'sign',1);
    const rush=strip.x+strip.w;
    park.belt(floor(64,1080,484),-98);
    park.beam(rush+85,rush+1120,352,{every:3.1,speed:-489});
    hooks(park,'neon',[rush+602,97],[rush+1325,168]);
    const red=floor(337,1060,446);
    haven(red);place(red,715,'ticket');
    const square=floor(84,1950,499,'arch');
    fight(t,square,'scan',['projector'],['ticket','projector']);
    perch(square,467,294,301,'neon');perch(square,1229,219,272,'balcony');
    const terminus=floor(70,880,484);pickup(terminus,515,'heart');
    arena('leyla',484);
  });

  // Levent • express lifts, breakable office glass and a gust across the
  // skybridge. Either the atrium floor or the window cleaners' route.
  empire('The Man I Was','Break the archive before it learns your blade.','skylight',t=>{
    const {floor,place,perch,park,haven,arena,hint,works,high}=t;
    const metro=floor(0,1460,498,'tower');place(metro,895,'facade');
    hint(metro,375,'dash','Watch the star in the glass',470);
    const tower=floor(60,1390,467);
    hint(tower,115,'dash','Step out of your last attack',500);
    place(tower,815,'echo');
    high(tower,[930,277,263,'winch',0,95]);
    park.wallrun(tower.x+1458,167,349,270,'glass');
    const bank=floor(391,1300,362,'tower');
    place(bank,692,'facade');
    const by=bank.x+bank.w;
    for(let i=0;i<3;i++)park.skylight(by+63+265*i,367+49*i,228);
    hooks(park,'neon',[by+353,68],[by+782,192]);
    const lounge=floor(923,878,572,'timber');haven(lounge);
    high(lounge,[430,323,211,'winch',1,132]);
    const records=floor(50,1290,533,'skylight');works({stage:records});
    const office=floor(40,1170,470,'tower');
    park.climb(office.x+175,245,470);
    perch(office,68,340,251,'grate');
    cache(t,office,539,80,'neon');
    const shaft=floor(120,1860,452);
    place(shaft,535,'echo');place(shaft,1490,'facade');
    high(shaft,[681,247,195,'winch',0,90],[1055,134,213,'neon',1]);
    const end=shaft.x+shaft.w;
    park.wind(end,62,1015,468,{vx:222,on:2.4,off:1.6});
    park.crumble(end+246,403,188,'grate');
    hooks(park,'neon',[end+355,72],[end+779,48]);
    park.skylight(end+642,366,213);
    const mirror=floor(982,1830,473);
    haven(mirror,61);fight(t,mirror,'scan',['echo'],['facade','echo']);
    perch(mirror,687,211,276,'neon');
    const lift=floor(105,888,498,'tower');haven(lift,334);
    arena('kenji',498);
  });

  // Belgrad forest • a quiet upper route, and resonant irrigation pipes on
  // the forest floor. The aqueduct keeps a second path over the same water.
  empire('The Last Green','Lead the blind keeper to the dam.','arch',t=>{
    const {floor,place,perch,park,haven,arena,hint,works,level}=t;
    const pipes=level.pipes=[];
    const chime=(b,x)=>pipes.push({x:b.x+x,y:b.y-126});
    const track=floor(0,1860,472,'timber');
    place(track,1060,'soundhound');chime(track,596);chime(track,1520);
    hint(track,218,'knot','Aim high at a pipe to draw the hound away',647);
    const bank=floor(77,1340,534,'cistern');
    place(bank,744,'burrower');chime(bank,1020);
    const bridge=floor(89,1950,496);
    place(bridge,774,'soundhound');place(bridge,1525,'burrower');chime(bridge,358);chime(bridge,1320);
    const x=bridge.x;
    perch(bridge,273,235,313,'plank');perch(bridge,1260,285,225,'plank',1);
    hooks(park,'lamp',[x+587,39],[x+1064,-34],[x+1658,-30]);
    const tree=floor(130,756,444,'timber');haven(tree);
    const roots=floor(96,1160,515,'timber');works({stage:roots});
    park.climb(roots.x+265,291,515,{kind:'rope'});
    perch(roots,170,224,310,'plank');cache(t,roots,593,134,'plank');
    const run=roots.x+roots.w;
    park.slope(run+59,525,586,142,'arch');
    const channel=floor(698,1890,660,'cistern');
    place(channel,610,'burrower');place(channel,1530,'soundhound');
    chime(channel,248);chime(channel,1148);
    for(let i=0;i<3;i++)perch(channel,333+520*i,235,434-i*71,'capital',i===2?1:0);
    const dam=floor(92,982,515);
    haven(dam);park.vent(dam.x+550,155,106,515,{on:2.3,off:1.35,kind:'water'});
    const weir=floor(108,1870,462);
    chime(weir,304);chime(weir,1460);
    fight(t,weir,'steam',['burrower'],['soundhound','burrower']);
    perch(weir,510,277,242,'capital');perch(weir,1042,222,315,'plank');
    hooks(park,'lamp',[weir.x+956,42]);
    const ford=floor(82,762,472,'timber');haven(ford,210);
    arena('suna',472);
  });

  // The cape • boat shadows make safe pockets in the sweeps of the lamp.
  // Last ascent by the fishing winches and the ruins of the old fort.
  empire('The Last Mortal','Hold the gate for seventeen passengers.','rampart',t=>{
    const {floor,place,perch,park,haven,arena,hint,works,level}=t;
    const cover=(b,dx,w=205)=>level.shadows.push({x:b.x+dx,y:b.y,w});
    level.shadows=[];
    const port=floor(0,1690,492,'jetty');
    cover(port,538);place(port,1160,'lamplighter');
    hint(port,154,'bow','Hide by a boat or shoot the lamp',605);
    const coast=floor(107,1440,530);
    hint(coast,200,'attack','Strike the joint before the blade forms',550);
    place(coast,935,'halfprint');perch(coast,384,228,319,'scaffold',1);
    const boat=floor(140,1670,565,'ferrydeck');
    cover(boat,380);cover(boat,1210);place(boat,860,'lamplighter');
    const sea=boat.x+boat.w;
    park.sink(sea+102,552,212);park.sink(sea+439,486,234);
    hooks(park,'crane',[sea+465,147]);
    const pier=floor(856,833,470,'jetty');haven(pier);
    const cabin=floor(72,1180,512,'timber');works({stage:cabin});
    park.door(cabin.x+185,512,cabin.x+366,105);cache(t,cabin,206,105,'scaffold');
    const embank=cabin.x+cabin.w;
    park.slope(embank+44,526,712,-222,'foundry');
    const fort=floor(825,1850,327);
    place(fort,546,'halfprint');place(fort,1414,'lamplighter');cover(fort,952);
    perch(fort,604,288,85,'capital',1);
    park.climb(fort.x+1704,70,327,{kind:'chain'});
    const sail=fort.x+fort.w;
    park.swing(sail+185,-72,173,{kind:'lantern'});
    hooks(park,'crane',[sail+384,66]);
    const tower=floor(527,997,386,'tower');haven(tower);
    const light=floor(86,2020,489);
    cover(light,455);cover(light,1405);
    fight(t,light,'shutter',['halfprint'],['lamplighter','halfprint']);
    const last=floor(80,981,492,'jetty');haven(last,366);
    arena('sinan',492);
  });
})();
