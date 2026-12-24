/* Rain Street, Lantern Market, Switchyard, Tollhouse. Built with the shared street tools in levels.js. */
(() => {
  'use strict';
  const {street}=window.RainStreets;
  // Every street here is drawn on graph paper: a deck is placed by its corner,
  // not by the gap before it, so towers and courtyards can stack.
  const O={x:0,y:0},{abs}=Math;
  function draft(t){
    let end=0;
    return {
      solid(x,y,w,kind){const b=t.floor(x-end,w,y,kind);end=x+w;return b},
      across(x,y,w,kind){const b=t.span(x-end,w,y,kind);end=x+w;return b},
      thin(x,y,w,kind){return t.perch(O,x,w,y,kind)},
      anchor(x,y,skin){return t.park.anchor?.(x,y,{skin})},
      // A fight with walls: the crew arrives in waves, then the way opens.
      ring(x0,x1,waves,floor,kind){return t.arena(x0,x1,{waves,kind,y:floor.y})},
      coin(x,y,id){t.token(x,y,id)},
      heart(b,dx,id){t.token(b.x+dx,b.y-49,id,'heart')}
    };
  }

  // I. Slide down the roofs, climb the outside of the Galata Tower in the
  // storm, then leap off it and cross the city from light to light.
  street('Rain Street', 'Catch the night train.', 'roof', t => {
    const {solid,across,thin,anchor,ring,coin,heart}=draft(t);
    const {place,visitor,hint,pickup,manifest,niche,streetLamp,shelf,works,park}=t;
    // Nothing to read yet, only speed: the first roof already runs away.
    const attic=solid(0,30,560,'tiles');
    park.slope(560,30,430,255,'tiles');coin(1090,205,'pick-1');
    const gable=solid(1240,352,600,'tiles');
    hint(gable,60,'attack','Cut through the patrol');
    place(gable,390,'guard');
    // The washing yard. Drop in, clear it, leave by balcony or ivy.
    const yard=solid(1840,645,1070,'arch');
    niche(O,1935,200,190,'eave','line-17-0');
    ring(1860,2890,[['viper','guard'],['guard','viper']],yard,'scan');
    hint(yard,170,'jump','Jump twice to climb');
    thin(2020,505,220,'balcony');coin(2130,440,'line-2-1');
    thin(2370,392,200,'scaffold');
    thin(2640,300,165,'cable');coin(2722,235,'line-3-1');
    const eaves=solid(2910,205,440,'timber');
    park.climb(2888,205,620,{kind:'ivy'});
    heart(yard,560,'pick-10');
    // Steep Hill. Over the signs on a thread of light, or straight through the stalls.
    hint(eaves,230,'grapple','Throw the light');
    anchor(3620,-40,'neon');anchor(4090,-70,'neon');anchor(4560,30,'neon');
    const hill=solid(3430,520,1350,'bazaar');
    thin(3560,398,235,'awning');
    hint(O,3580,'jump','Spring off the awning');
    thin(3880,150,240,'neon');coin(4000,84,'line-4-1');
    thin(4330,262,260,'sign');coin(4530,196,'line-5-1');
    visitor(hill,520,'guard');
    visitor(hill,1010,'hunter');
    // Galata Square, at the foot of the tower.
    const square=solid(4780,425,1360,'lead');
    ring(4800,6120,[['viper','guard'],['kangal','hunter']],square,'scan');
    // Up the outside. Masonry, scaffold, a mason's basket and wet rope.
    const tower=solid(6140,-840,430,'tower');
    hint(O,5700,'jump','Climb the tower');
    thin(5760,292,255,'scaffold');coin(5890,226,'pick-4');
    thin(5985,150,155,'ledge');
    park.crumble(5660,38,215,'plank',{hold:.8,back:2.4});coin(5768,-28,'pick-7');
    thin(5950,-120,190,'ledge');
    anchor(5830,-330,'lamp');
    thin(5965,-326,175,'ledge');
    thin(5630,-420,225,'cable');coin(5742,-486,'pick-12');
    thin(5340,-505,180,'eave');coin(5430,-570,'pick-16');
    visitor({x:5380,w:720,y:-420},390,'drone',150);
    park.swing(5830,-790,225,{kind:'rope',amp:.42});
    thin(5975,-575,165,'balcony');
    park.crumble(5690,-690,205,'scaffold',{hold:.8,back:2.4});
    // The view. Rest, light, and the keeper's keepsake under the cone.
    const cone=shelf(tower,110,205,-1062,'ledge');
    pickup(cone,100,'relic',58);
    streetLamp(tower,64);
    heart(tower,300,'pick-18');
    // Leap. Lamp, sign, drone and crane, a thousand metres of night below.
    // The hanging roofs and the lane catch a miss.
    hint(tower,360,'grapple','Leap · throw the light');
    for(const [x,y,skin] of [[6850,-960,'drone'],[7260,-830,'neon'],[7660,-640,'drone'],[8010,-400,'crane'],[8330,-120,'neon']])anchor(x,y,skin);
    const lane=solid(6570,500,1330,'market');
    visitor(lane,590,'shade');
    thin(6700,-560,240,'cable');
    thin(7050,-400,225,'eave');coin(7162,-468,'line-6-0');
    thin(7360,-190,210,'sign');
    const nest=thin(7640,40,300,'balcony');coin(7790,-28,'line-7-0');
    visitor(nest,170,'hunter');
    thin(7330,350,250,'awning');
    // The terminus. The night train has been held; run along its back.
    const terminus=solid(7985,322,690,'steel');
    place(terminus,500,'guard');
    const held=solid(8800,455,1180,'wagon');
    visitor(held,760,'viper');
    manifest(O,9790,176);
    thin(8985,236,240,'neon');
    thin(9420,262,275,'scaffold');coin(9557,196,'line-11-0');
    thin(9905,188,215,'cable');
    const second=across(10440,430,800,'wagon');
    visitor(second,420,'shade');
    thin(10560,240,260,'sign');coin(10690,175,'line-14-0');
    // The patrol house. They have been waiting for this train too.
    const house=solid(11465,402,1130,'lead');
    ring(11485,12575,[['guard','viper'],['warden','hunter']],house,'shutter');
    const pier=across(13120,470,620,'jetty');
    streetLamp(pier,130);
    heart(pier,270,'heart-a');
    // The glass quarter. Along one facade, off a drone, along the next.
    park.wallrun(13770,130,420,300,'neon');
    thin(14210,390,230,'balcony');
    park.crumble(14570,440,230,'scaffold',{hold:.6,back:3});
    park.crumble(14930,350,220,'plank',{hold:.6,back:3});
    anchor(14650,120,'neon');anchor(15080,90,'drone');
    visitor({x:14570,w:600,y:440},260,'drone',215);
    const deck=solid(15290,400,640,'skylight');
    visitor(deck,400,'hunter');coin(15610,172,'line-16-0');
    park.wallrun(15960,80,400,290,'neon');
    thin(16390,330,230,'neon');
    park.crumble(16760,300,220,'scaffold',{hold:.6,back:3});
    anchor(16840,40,'crane');
    // Down the last roof to the water.
    const ridge=solid(17290,340,420,'tiles');
    visitor(ridge,250,'shade');
    park.slope(17710,340,520,205,'tiles');
    thin(17900,205,210,'eave');
    const slip=solid(18230,560,700,'timber');
    visitor(slip,420,'kangal');
    thin(18600,408,190,'scaffold');
    const quay=solid(18930,482,1130,'market');
    visitor(quay,480,'viper');
    works({stage:hill,machine:null,stretches:[],chimes:[],wire:null,finale:{x:19560,y:482}});
  });

  // II. Three storeys of bazaar on cloth. It carries you, throws you, and at
  // the end folds up under your feet.
  street('Lantern Market', 'Find the missing dispatch.', 'market', t => {
    const {solid,across,thin,anchor,ring,coin,heart}=draft(t);
    const {place,visitor,hint,pickup,niche,streetLamp,shelf,works,park}=t;
    const gate=solid(0,482,860,'rampart');
    hint(gate,243,'parry','Reflect the incoming shot');
    place(gate,640,'hunter');
    // Stall Row. Every roof is a spring; the alley below is the slow way.
    const stalls=solid(940,570,1330,'bazaar');
    const first=thin(960,425,260,'awning');
    hint(O,1000,'jump','Spring off the awning');
    place(stalls,560,'viper');
    place(stalls,1060,'guard');
    park.balloon(1370,300);coin(1370,190,'pick-1');
    park.stall(1540,270,215,{kind:'eave'});
    thin(1850,395,210,'balcony');coin(1955,330,'line-1-0');
    thin(1620,60,240,'neon');coin(1740,-6,'line-2-1');
    thin(2085,235,175,'ledge');
    anchor(2060,-10,'lamp');
    // The Han. An old inn around a yard, four galleries high.
    const west=solid(2270,75,430,'lead');
    const yard=solid(2700,650,1490,'arch');
    ring(2720,4170,[['viper','guard'],['hamal','viper']],yard,'shutter');
    thin(2700,215,290,'balcony');
    thin(2700,362,220,'ledge');coin(2850,298,'line-3-1');
    thin(2700,508,330,'balcony');
    park.swing(3170,-75,250,{kind:'lantern'});
    park.swing(3510,-95,250,{kind:'lantern',phase:1.6});
    niche(O,3270,190,-200,'eave','line-12-0');anchor(3080,-290,'lamp');
    thin(3255,300,240,'eave');coin(3375,140,'line-4-1');
    const gallery=thin(3850,205,340,'balcony');
    visitor(gallery,170,'hunter');
    thin(3960,352,230,'ledge');
    thin(3830,505,320,'balcony');coin(4020,440,'pick-7');
    heart(yard,1330,'pick-3');
    const east=solid(4190,55,470,'lead');
    park.climb(4168,55,620,{kind:'ivy'});
    // The cut rope. The whole canopy folds, one tent after another.
    const alley=solid(4660,590,1230,'bazaar');
    const tents=[
      [4760,130,250,'awning',820],[5130,40,210,'plank',0],[5440,175,280,'awning',900],
      [5840,-60,230,'eave',0],[6170,95,270,'awning',820],[6540,220,220,'plank',0],
      [6850,40,260,'awning',900],[7230,-110,240,'eave',0]];
    for(const [x,y,w,kind,bounce] of tents)park.crumble(x,y,w,kind,{hold:bounce?.42:.62,back:4,bounce});
    coin(5235,-30,'line-14-0');coin(5960,-128,'pick-11');coin(6660,152,'line-16-0');
    hint(east,250,'jump','Do not stop on the cloth');
    visitor(alley,430,'viper');
    visitor(alley,900,'kestane');
    const cross=solid(5970,505,640,'timber');
    visitor(cross,330,'shade');
    const lower=solid(6700,610,1210,'market');
    visitor(lower,560,'hamal');
    thin(7350,470,220,'balcony');
    thin(7640,345,200,'scaffold');
    // The tea house. Somebody left the samovar on.
    const tea=solid(7910,205,860,'tiles');
    streetLamp(tea,150);
    heart(tea,330,'pick-16');
    place(tea,640,'drone',170);
    // Dye Yard. Run along the wet silk, or fight between the vats.
    anchor(8900,-20,'lamp');
    const dye=solid(8850,600,1640,'foundry');
    visitor(dye,420,'shade');
    ring(9560,10470,[['guard','shade'],['hamal','viper']],dye,'steam');
    thin(9010,430,200,'cable');
    park.wallrun(9190,20,400,330,'silk');coin(9390,60,'line-6-0');
    thin(9250,270,190,'scaffold');
    anchor(9420,-60,'lamp');anchor(9880,-20,'lamp');anchor(10320,60,'lamp');
    thin(9660,392,200,'cable');
    thin(9930,235,230,'cable');coin(10045,168,'line-7-0');
    const vat=shelf(dye,1300,220,385,'ledge');
    pickup(vat,110,'relic',58);
    // Under the old arch, then over the lead domes of the covered bazaar.
    const arch=solid(10570,455,640,'arch');
    visitor(arch,410,'viper');
    const domes=solid(11210,560,1370,'lead');
    park.dome(11270,440,430,170);coin(11485,200,'line-8-0');
    park.dome(11720,430,330,105);
    park.dome(12080,440,460,190);coin(12310,180,'pick-14');
    visitor(domes,700,'shade');
    const court=solid(12580,400,860,'market');
    ring(12600,13420,[['viper','kestane'],['warden']],court,'shutter');
    // Lantern Hall. Draughts under the silk, dervishes over the crowd.
    const hall=solid(13540,600,1640,'bazaar');
    const silks=[thin(13570,430,300,'awning'),thin(14060,300,250,'awning'),thin(14560,420,290,'awning')];
    coin(14185,150,'line-10-0');
    park.semazen(15000,300,{w:220});
    visitor(hall,560,'guard');
    visitor(hall,1180,'hamal');
    const roof=solid(15230,330,690,'tiles');
    streetLamp(roof,120);
    visitor(roof,430,'reaper');
    thin(15420,120,240,'neon');coin(15540,54,'line-11-0');
    anchor(16080,60,'lamp');
    const last=across(16450,485,1280,'market');
    visitor(last,960,'hunter');
    works({stage:lower,machine:null,stretches:[['wind',13540,15230]],chimes:[],wire:null,finale:{x:17050,y:485}});
  });

  // III. The yard is shut and every train is standing. Only the signals still
  // move: throw the light from one to the next and never touch the ground.
  street('Switchyard', 'Follow the signal east.', 'train', t => {
    const {solid,across,thin,anchor,ring,coin,heart}=draft(t);
    const {place,visitor,hint,pickup,manifest,niche,streetLamp,shelf,works,park}=t;
    const platform=solid(0,485,760,'steel');
    coin(480,425,'pick-1');
    hint(platform,430,'grapple','Throw the light');
    const bay=across(1290,430,650,'wagon');
    place(bay,430,'viper');
    // Freight stacked like stairs, then the coal chute.
    const stack=solid(2030,290,340,'wagon');
    place(stack,200,'drone',190);
    solid(2370,120,310,'roof');coin(2525,54,'pick-5');
    park.slope(2680,120,440,275,'roof');
    const sump=solid(3200,520,520,'foundry');
    place(sump,310,'guard');
    heart(sump,430,'pick-3');
    for(const [x,y] of [[2920,-70],[3210,-95],[3500,-60]])park.bar(x,y);
    thin(3730,75,230,'scaffold');coin(3800,8,'pick-10');
    // The Fan. Ground, two broken trestles, and the signal heads above them.
    const bed=solid(3720,690,3960,'timber');
    place(bed,700,'hunter');
    place(bed,1780,'viper');
    visitor(bed,2900,'engineer');
    for(const [x,w] of [[3760,520],[4420,620],[5200,480],[5830,640],[6620,520],[7250,330]])thin(x,525,w,'train');
    for(const [x,w] of [[4100,360],[4680,420],[5400,380],[6050,420],[6800,420]])thin(x,350,w,'train');
    [[4330,60],[4780,20],[5230,70],[5680,-40],[6130,60],[6580,20],[7030,75],[7470,95]].forEach(([x,y])=>anchor(x,y,'lamp'));
    visitor({x:5200,w:480,y:525},260,'shade');
    visitor({x:6800,w:420,y:350},230,'viper');
    coin(4555,-20,'line-2-0');coin(5455,-20,'line-3-1');coin(6355,-20,'line-4-1');
    niche(O,5760,240,-35,'sign','line-12-0');
    park.climb(4960,525,690,{kind:'ladder'});
    park.climb(7664,325,690,{kind:'ladder'});
    // Signal box, then the open pit. Two stranded cars lie at the bottom.
    const box=solid(7680,325,780,'steel');
    ring(7690,8452,[['guard','hunter'],['viper','viper']],box,'scan');
    solid(8640,505,560,'wagon');
    thin(8800,250,230,'sign');coin(8915,184,'pick-13');
    solid(9460,430,520,'wagon');
    manifest(O,9740,200);coin(9210,120,'line-5-0');
    for(const [x,y] of [[8720,70],[9210,30],[9700,20]])anchor(x,y,'lamp');
    // The control tower. Up the slot between the stair wall and the stone.
    const foot=across(10340,262,390,'steel');
    place(foot,210,'drone',170);
    solid(10730,560,360,'foundry');
    thin(10800,100,140,'scaffold');
    park.block(10840,-330,60,430,'tower');
    hint(O,10700,'jump','Leap from wall to wall');
    const control=park.block(11090,-430,540,1230,'tower');
    visitor(control,390,'hunter');
    streetLamp(control,90);
    const mast=shelf(control,170,210,-650,'ledge');
    pickup(mast,105,'relic',58);
    // Coal chutes. Slide, fly, slide again, and land among them.
    hint(control,470,'down','Slide');
    park.slope(11690,-360,560,330,'roof');
    anchor(12350,-210,'crane');coin(12335,-120,'line-6-0');
    park.slope(12420,40,520,330,'roof');
    const coal=solid(13000,520,1000,'foundry');
    ring(13020,13980,[['viper','engineer'],['viper','viper','engineer']],coal,'steam');
    thin(13180,350,240,'scaffold');
    thin(13600,225,230,'sign');
    const siding=across(14420,465,760,'wagon');
    visitor(siding,470,'heavy');
    const gantry=across(15600,425,700,'steel');
    streetLamp(gantry,131);
    heart(gantry,329,'pick-15');
    // The mail cars end in mid-air. Cut the lamp-drone, keep the height.
    const mail=solid(16400,470,700,'wagon');
    visitor(mail,430,'guard');
    park.crumble(17180,390,220,'crane',{hold:.6,back:3});
    park.crumble(17570,320,210,'plank',{hold:.6,back:3});
    anchor(17330,110,'lamp');anchor(17780,70,'lamp');
    coin(17330,250,'line-14-0');coin(17560,40,'line-10-0');
    visitor({x:17180,w:600,y:390},300,'drone',170);
    const customs=solid(18060,395,930,'steel');
    ring(18080,18970,[['viper','hunter'],['ronin']],customs,'shutter');
    thin(18420,190,240,'sign');coin(18540,124,'line-11-0');
    park.wallrun(19030,60,400,270,'neon');
    const exit=across(19480,440,760,'roof');
    visitor(exit,470,'hunter');coin(19690,380,'line-16-0');
    works({stage:gantry,sidings:690,machine:null,stretches:[],chimes:[],wire:null,finale:{x:16700,y:352}});
  });

  // IV. Break in from the top. Over the wall, through the glass, and down
  // through every floor of the counting house to the man who owns it.
  street('Tollhouse', 'Break the Collector’s blockade.', 'steel', t => {
    const {solid,across,thin,anchor,ring,coin,heart}=draft(t);
    const {place,visitor,hint,pickup,niche,streetLamp,shelf,arena,works,park,level}=t;
    const road=solid(0,440,1010,'rampart');
    place(road,640,'guard');
    park.shutter(960,250,440,{open:2,shut:1.3});
    // Toll plaza. Booths to vault, then a wall with no door.
    const plaza=solid(1010,515,1220,'market');
    ring(1030,1900,[['viper','guard'],['viper','hunter']],plaza,'shutter');
    thin(1290,350,250,'glass');coin(1415,284,'pick-1');
    thin(1650,300,210,'neon');
    thin(1920,310,142,'scaffold');
    park.block(1960,-10,62,320,'rampart');
    anchor(1650,80,'neon');anchor(2110,-190,'neon');
    const wall=solid(2230,-60,400,'rampart');
    place(wall,240,'hunter');
    park.climb(2206,-60,330,{kind:'rope'});
    hint(O,2070,'jump','Leap from wall to wall');
    coin(2126,150,'pick-7');
    // Over the roofs. Lead, tile, and the searchlight.
    const roofs=solid(2720,-215,760,'tiles');
    park.climb(2700,-215,60,{kind:'chain'});
    place(roofs,470,'guard');
    niche(O,2900,190,-440,'eave','line-4-0');
    // The counting house, cut open. Each floor opens on the other side.
    const indoor=(x,y,w,kind)=>{const b=park.block(x,y,w,40,kind);b.indoor=true;return b};
    const left=park.block(3480,-330,860,40,'lead');
    visitor(left,470,'hunter');
    park.skylight(4340,-330,300,'glass');
    park.block(4640,-330,760,40,'lead');coin(5700,-1072,'line-1-0');
    hint(left,640,'down','Dive through the glass');
    park.block(3480,-290,46,930,'tower');
    park.block(5600,-1010,200,1450,'tower'); // the long way over, for whoever insists
    // One pane under another, all the way down. Dive, and keep diving.
    const storey=(x,y,kind,skin)=>{
      const a=indoor(x,y,4340-x,kind),b=indoor(4640,y,(y===155?5326:5600)-4640,kind);
      return [a,park.skylight(4340,y,300,skin),b];
    };
    const files=storey(3740,-95,'timber','glass');
    visitor(files[2],180,'shade');
    visitor(files[0],430,'weaver',150);
    park.stall(4060,-222,200,{kind:'eave'});
    coin(5380,-155,'line-2-0');
    const count=storey(3526,155,'foundry','glass');
    visitor(count[2],140,'engineer');
    thin(4030,20,180,'scaffold');
    visitor(count[0],620,'viper');
    coin(3640,95,'line-3-0');
    const vault=storey(3780,395,'rampart','glass');
    visitor(vault[2],240,'warden');
    park.shutter(4180,195,395,{open:1.9,shut:1.3});
    park.wall(5290,195,40,200,{kind:'brick'});
    coin(5460,335,'line-5-0');
    const hall=solid(3480,640,2360,'cistern');hall.indoor=true;
    const safe=shelf(hall,90,170,468,'ledge');
    pickup(safe,85,'relic',58);
    visitor(hall,1000,'heavy');
    visitor(hall,1700,'viper');
    heart(hall,2160,'pick-10');
    // Air. Wisteria, a fountain, and the last honest guard.
    solid(5840,560,240,'ledge');
    const court=solid(6080,468,1180,'arch');
    streetLamp(court,140);
    ring(6100,7240,[['viper','hunter'],['weaver','guard'],['heavy']],court,'scan');
    thin(6900,300,240,'scaffold');
    park.wallrun(7290,110,420,290,'neon');
    const lobby=across(7780,470,900,'roof');
    visitor(lobby,560,'ronin');
    streetLamp(lobby,120);
    heart(lobby,250,'pick-9');
    arena('collector',480);
    // The test player reads decks, not ceilings. Tell it which way each floor opens.
    level.botEdges=(s,edges)=>{
      const floors=[files,count,vault,[hall]],walk=(to,dir)=>({to,type:'drop',cost:2,custom(s,i){
        i.move=dir;
        const w=s.level.park.find(q=>q.type==='wall');
        if(abs(s.p.x-w.x)<130&&abs(s.p.y-395)<30)i.attack=s.time%.5<.1;
        return i;
      }});
      const at=b=>floors.findIndex(f=>f.some(q=>q.y===b.y&&b.x>=q.x-2&&b.x<=q.x+2));
      const deck=(b)=>[...edges.keys()].find(q=>q.x===b.x&&q.y===b.y);
      for(const [a,out] of edges){
        const n=at(a);
        const side=(to,dir)=>({...walk(to,dir),cost:60}); // reachable, never the plan
        edges.set(a,n===3?[...out.filter(e=>e.to.x>=5800),side(deck(safe),-1)]:
          n>=0?[walk(deck(floors[n+1][n%2?2:0]),n%2?1:-1),...floors[n].filter(q=>deck(q)!==a).map(q=>side(deck(q),deck(q).x>a.x?1:-1))]:
          out.filter(e=>at(e.to)<0&&e.to!==safe));
        if(a.x===4640&&a.y===-330)edges.set(a,[walk(deck(files[2]),1),side(deck({x:5600,y:-1010}),1)]);
        if(a.x===safe.x&&a.y===safe.y)edges.set(a,[walk(hall,1)]);
      }
    };
    works({
      stage:lobby,machine:null,stretches:[],chimes:[],wire:null,
      rooms:[{x:3526,y:-290,w:2074,h:730,style:'shell'},{x:3526,y:-290,w:2074,h:195,style:'files'},
        {x:3526,y:-55,w:2074,h:210,style:'count'},{x:3526,y:195,w:2074,h:200,style:'vault'},
        {x:3526,y:435,w:2314,h:205,style:'hall'}]
    });
  });
})();
