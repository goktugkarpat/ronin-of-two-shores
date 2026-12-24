/* The Forgotten Line, The Black Arsenal, The Emperor's Tomb. Built with the shared street tools in levels.js. */
(() => {
  'use strict';
  const {empire}=window.RainStreets;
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
})();
