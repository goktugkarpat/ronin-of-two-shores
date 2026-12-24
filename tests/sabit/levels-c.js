/* Ghost Harbour, The Silent Palace, Beneath the Crown, The Drowned Cathedral. Built with the shared street tools in levels.js. */
(() => {
  'use strict';
  const {empire}=window.RainStreets;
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
})();
