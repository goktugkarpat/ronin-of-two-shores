/* Glass Alley, Last Pier, The Ferry Gate. Built with the shared street tools in levels.js. */
(() => {
  'use strict';
  const {street}=window.RainStreets;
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
})();
