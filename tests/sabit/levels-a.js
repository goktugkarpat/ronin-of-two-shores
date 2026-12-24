/* Rain Street, Lantern Market, Switchyard, Tollhouse. Built with the shared street tools in levels.js. */
(() => {
  'use strict';
  const {street}=window.RainStreets;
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
})();
