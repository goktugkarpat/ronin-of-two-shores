/* Glass Alley, Last Pier, The Ferry Gate. Built with the shared street tools in
   levels.js; their one-off machinery is played by scenes-b.js. */
(() => {
  'use strict';
  const {street,levels}=window.RainStreets;
  // Everything here is placed on the map directly. Rewards keep the ids of the
  // first edition, whatever roof they have moved to, so no save is paid twice.
  function build(name,subtitle,material,legacy,compose){
    const prefix='rain-'+levels.length;
    const tokens=[];
    let edge=0,scene=null;
    street(name,subtitle,material,tools=>{
      const {floor,perch,visitor}=tools,here={x:0,y:0};
      function ground(x,w,y,kind,extra){
        const b=floor(x-edge,w,y,kind);edge=x+w;return Object.assign(b,extra);
      }
      const token=(id,base,dx,kind='coin',lift=54)=>tokens.push({x:base.x+dx,y:base.y-lift,kind,id:prefix+'-'+id,taken:false});
      const air=(x,w,y,kind,coins=0,extra)=>Object.assign(perch(here,x,w,y,kind,coins),extra);
      const foe=(id,base,dx,kind,lift=0,extra)=>Object.assign(visitor(base,dx,kind,lift),{id:prefix+'-enemy-'+id},extra);
      // The same deck on its own iron column (or on one it shares).
      const post=(x,w,y,kind,coins=0,at=x+w/2,extra)=>air(x,w,y,kind,coins,{mast:at,...extra});
      // Tether points for the light hook, hung on whatever the street offers.
      const anchors=(skin,...points)=>{for(const [x,y] of points)tools.park.anchor?.(x,y,{skin})};
      // Paper things that hang in the air: cut one and the leap is given back.
      const papers=(kind,...points)=>{for(const [x,y] of points)tools.park.paper?.(x,y,{kind})};
      compose({...tools,ground,air,post,foe,token,anchors,papers,scenes:o=>{scene={...scene,...o}}});
    });
    const level=levels.at(-1);
    level.sceneB=scene;
    const free=[...legacy];
    let spare=0;
    for(const p of level.pickups)if(p.id.includes('-line-'))p.id=free.length?prefix+'-line-'+free.shift():prefix+'-lume-'+spare++;
    level.pickups.push(...tokens);
    level.pickups.sort((a,b)=>a.x-b.x);
    level.nicheToken=level.pickups.findIndex(p=>p.niche);
    return level;
  }

  /* 4. The alley is a stack of glasshouses. Struck mirrors turn lamplight into
     floors, and the great atrium comes down behind whoever climbs it. */
  build('Glass Alley','Climb the light.','glass',
    ['1-1','2-1','3-1','4-1','7-0','10-0','11-0','13-0'],
    ({park,ground,air,post,foe,token,anchors,papers,scenes,works,niche,shelf,streetLamp,hint,arena})=>{
      // I. The arcade: glass above a crowded market.
      const porch=ground(0,900,499,'bazaar');
      token('pick-1',porch,615);
      const house=ground(1015,470,392,'timber');
      foe('0',house,300,'viper');
      const eave=air(1230,190,236,'eave');
      const tiles=ground(1600,560,262,'tiles');
      foe('1',tiles,380,'hunter');
      // Slide the long tiled eave into the arcade, or leap from it to the glass.
      ground(2160,430,262,'tiles',{slope:250});
      const arcade=ground(2590,2015,545,'bazaar');
      park.balloon(3010,500);
      const first=post(2650,330,330,'glass',3);
      post(2995,300,246,'glass',3);
      post(3410,350,326,'glass',3);
      post(3910,320,236,'glass',3);
      hint(first,-150,'jump','Shards stun guards below',900);
      arena(2720,3980,{y:545,waves:[
        [foe('guest-0',arcade,420,'viper')],
        [foe('guest-1',arcade,960,'guard'),foe('new-0',arcade,1250,'kestane')]]});
      hint(arcade,1560,'attack','Strike the mirror',220);
      // The first mirror: a wall too high to leap, and a lamp beside it.
      const a1=air(4430,150,404,'light'),a2=air(4245,150,282,'light'),a3=air(4450,160,150,'light');
      const gable=ground(4680,640,20,'timber');
      const beam1={lamp:{x:4140,y:452},mirrors:[{x:4335,y:430,drop:340}],decks:[a1,a2,a3]};
      streetLamp(gable,150);
      token('pick-5',gable,540);
      // II. Over the winter gardens, then down through them.
      const lead=ground(5430,760,-74,'skylight');
      foe('2',lead,470,'guard',0,{patrol:true});
      foe('5',lead,560,'drone',178);
      post(5590,230,-262,'neon',1);
      const dome=ground(6320,560,-130,'dome',{dome:150});
      foe('3',dome,330,'viper');
      token('pick-9',dome,280,'coin',204);
      const aloft=ground(7410,540,-120,'arch');
      // Loose planks below for a missed swing: keep running or fall with them.
      park.crumble(6930,170,-70,'plank',{hold:.5});
      park.crumble(7180,160,-104,'plank',{hold:.5});
      anchors('lamp',[7090,-420],[7530,-400]);
      papers('lantern',[7240,-300]);
      park.swing(7050,-530,225,{kind:'silk'});
      park.swing(7290,-530,225,{kind:'silk',phase:1.6});
      foe('new-1',aloft,300,'weaver',0);
      air(7560,260,-330,'balcony');
      // The well: seven hundred feet of glass to fall through.
      post(8050,300,60,'glass',0,8205);
      post(8340,280,220,'glass');
      post(8060,290,372,'glass',0,8205);
      const nursery=ground(8035,2330,560,'skylight');
      foe('guest-2',nursery,900,'shade');
      foe('guest-3',nursery,1440,'hunter');
      foe('guest-4',nursery,1790,'guard');
      for(const [x,y,w] of [[8700,336,280],[9500,350,280]])
        post(x,w,y,'glass',x===9500?1:0,x+w/2,{linked:true});
      park.balloon(8480,520);
      anchors('neon',[8930,50],[9360,-30],[9800,10]);
      park.climb(9470,350,560,{kind:'ivy'});
      token('pick-7',nursery,520,'heart',49);
      // Two mirrors now, and the light only holds for a while.
      const c1=air(10220,160,430,'light'),c2=air(10060,150,302,'light'),c3=air(10250,170,205,'light');
      const boiler=ground(10490,420,110,'foundry');
      token('boiler',boiler,210);
      const beam3={lamp:{x:9560,y:440},mirrors:[{x:9780,y:445,drop:300},{x:9990,y:445,drop:300}],decks:[c1,c2,c3],hold:9};
      // III. The reaper's hall and the atrium behind it.
      const hall=ground(11020,1330,430,'cistern');
      arena(hall,{waves:[['guard','viper'],[foe('guest-5',hall,760,'reaper',0,{elite:true})]]});
      air(11210,300,250,'balcony');
      const well=ground(12480,1000,520,'skylight');
      streetLamp(well,120);
      const panes=[[12920,378,240],[13210,238,240],[12880,96,230],[12870,-196,240],[12630,-344,220],[12960,-470,220],[12910,-716,230],[13210,-842,200]]
        .map(([x,y,w],i)=>post(x,w,y,'glass',i===4||i===6?1:0,x>13100?13330:x<12700?12740:13010));
      const rest1=post(13190,270,-40,'grate',0,13330),rest2=post(13230,240,-590,'grate',0,13330);
      const crown=ground(13480,880,-960,'lead');
      token('pick-13',crown,235);
      foe('4',crown,470,'hunter');
      foe('new-2',crown,650,'hezarfen',230);
      const spire=shelf(crown,300,300,-1190,'serefe');
      token('relic',spire,150,'relic',49);
      // The last mirror pours the whole tower's light down the alley.
      const road=[[14500,-890,250],[14880,-770,240],[15260,-640,250],[15650,-520,240],[16040,-390,250],[16440,-250,240],[16830,-110,250],[17210,20,230]]
        .map(([x,y,w],i)=>air(x,w,y,'light',i===2||i===5?1:0));
      const beam2={lamp:{x:13800,y:-1062},mirrors:[{x:14260,y:-1050,drop:150}],decks:road,beat:.13};
      // Those who slip land in the old cold frames.
      const frames=ground(14470,1480,545,'skylight');
      foe('guest-6',frames,560,'heavy');
      foe('guest-7',frames,980,'engineer');
      token('pick-19',frames,300,'heart',49);
      const step=ground(16080,420,400,'timber');
      token('pick-17',step,245);
      const loft=ground(16620,700,262,'tiles');
      foe('6',loft,380,'guard');
      niche({x:0},16690,240,90,'glass');
      const market=ground(17450,980,330,'market',{skin:'bazaar'});
      arena(market,{early:1,waves:[[foe('7',market,520,'viper'),'hunter'],[foe('new-3',market,700,'topac'),'guard']]});
      anchors('lamp',[14860,270],[15290,230],[15730,170],[16160,110],[17380,10],[18600,60],[18990,150]);
      papers('lantern',[14520,-1060],[16250,-420],[18790,190]);
      park.swing(18620,-60,230);
      park.swing(18830,-40,230,{phase:1.4});
      park.crumble(18550,170,384,'plank',{hold:.5});
      park.crumble(18780,150,430,'plank',{hold:.5});
      const bay=ground(18990,1500,507,'dock');
      foe('guest-8',bay,640,'shade');
      works({machine:null,stage:nursery,
        stretches:[['ice',2590,4560],['ice',8660,10320]],chimes:[],wire:null,finale:{x:bay.x+145,y:507}});
      scenes({beams:[beam1,beam3,beam2],
        falls:[{x0:12620,x1:13480,y0:520,y1:-960,lead:110,speed:122,panes,wall:true}]});
      void eave;void rest1;void rest2;
    });

  /* 5. The storm owns the pier. Read the swell, ride it, then light the tower. */
  build('Last Pier','Light the breakwater.','dock',
    ['4-1','5-1','6-1','7-1','12-1','13-1','14-1','15-1','16-0','17-0'],
    ({park,ground,air,post,foe,token,anchors,papers,scenes,works,niche,shelf,streetLamp,hint,manifest,arena})=>{
      const swells=[],gusts=[];
      // I. A breakwater under the waves.
      const pier=ground(0,940,507,'jetty');
      foe('0',pier,578,'viper');
      const boathouse=ground(1070,520,386,'timber');
      foe('1',boathouse,330,'hunter');
      post(1180,210,214,'plank');
      const mole=ground(1700,1640,556,'rampart');
      arena(1880,3160,{y:556,waves:[
        [foe('2',mole,1090,'guard')],
        [foe('3',mole,1310,'drone',205),'viper']]});
      for(const [x,w,y] of [[1960,130,424],[2350,120,410],[2990,130,420]])air(x,w,y,'ledge');
      post(2560,290,262,'crane');
      swells.push({x0:1700,x1:3340,y:556,height:112,lift:18,speed:470,period:6.2,phase:1.4});
      park.swing(2880,120,220,{kind:'hook'});
      park.swing(3340,60,230,{kind:'hook',phase:1.2});
      const slip=ground(3460,470,430,'jetty');
      token('pick-3',slip,235,'heart',49);
      anchors('crane',[2260,270],[2690,120],[3130,160],[3560,150]);
      const boats=[[3950+70,560,536,.2],[4650,540,528,2.1],[5270,560,524,4.2]].map(([x,w,y,phase])=>air(x,w,y,'skiff',0,{phase}));
      // Above them a run of washing planks and signs that never waits for the sea.
      [[4110,300,236,'plank'],[4540,340,120,'neon'],[5010,300,40,'cable'],[5450,300,168,'plank']].map(([x,w,y,k])=>post(x,w,y,k,3));
      anchors('drone',[4420,-20],[4880,-120],[5330,-150]);
      papers('kite',[4180,330],[4600,300],[5230,300]);
      manifest(boats[1],250,150);
      swells.push({x0:3960,x1:5860,y:560,height:84,lift:20,speed:300,period:8.4,phase:3,calmOnly:true});
      // II. Up through the container yard.
      const yard=ground(5960,1140,499,'jetty');
      streetLamp(yard,130);
      foe('4',yard,640,'angler');
      const boxA=ground(7100,400,352,'steel');
      foe('6',boxA,240,'viper');
      const boxB=ground(7500,330,186,'steel');
      const boxC=ground(7830,560,20,'steel');
      foe('5',boxC,330,'guard');
      const cage=shelf(boxC,120,280,-220,'scaffold');
      token('relic',cage,140,'relic',49);
      token('pick-1',boxB,165);
      const boom=[[8290,360,-170],[8650,360,-170],[9010,360,-170]].map(([x,w,y])=>post(x,w,y,'crane'));
      post(9520,250,20,'crane',1);
      anchors('crane',[9600,-430],[10040,-320]);
      papers('drone',[9240,250]);
      // The old slipway: slide it flat out and let the end throw you over.
      ground(8390,700,20,'steel',{slope:440});
      ground(9360,300,486,'jetty');
      park.balloon(9225,470);
      const quay=ground(9789,1500,496,'dock');
      arena(9900,11180,{y:496,waves:[
        [foe('7',quay,420,'guard')],
        [foe('8',quay,1180,'hunter'),foe('new-0',quay,1000,'kangal')],
        [foe('guest-0',quay,800,'heavy',0,{elite:true})]]});
      token('pick-6',quay,300);
      const office=ground(11420,960,410,'timber');
      streetLamp(office,150);
      token('pick-12',office,420,'heart',49);
      niche({x:0},11620,250,200,'balcony');
      // III. Foundering tenders, then the lighthouse in the wind.
      for(const [x,w,y,phase] of [[12500,300,520,.4],[12900,280,512,2],[13290,300,520,3.4],[13700,280,510,5]])
        air(x,w,y,'skiff',0,{phase,sink:1.9});
      foe('guest-5',{x:12500,w:1500,y:520},720,'drone',176);
      swells.push({x0:12440,x1:14060,y:560,height:74,lift:16,speed:330,period:6.8,phase:0,calmOnly:true});
      anchors('drone',[12650,130],[13070,60],[13500,50],[13930,150]);
      papers('kite',[12860,300],[13260,280],[13660,300]);
      const rocks=ground(14080,1180,512,'rampart');
      foe('guest-1',rocks,430,'reaper',0,{patrol:true});
      foe('guest-2',rocks,740,'hunter');
      const stairs=[[14990,372,220],[14690,232,220],[15000,92,210],[14700,-50,210],[14420,-180,200],[14710,-316,210],[15010,-450,200],[14720,-590,210],[15020,-728,190]]
        .map(([x,y,w],i)=>post(x,w,y,['grate','plank','grate','cable'][i%4],i===4||i===7?1:0,x>14900?15105:x<14600?14520:14800));
      const tower=ground(15260,330,-860,'tower');
      park.climb(15236,-590,60,{kind:'chain'});
      // Once the lamp is lit, its beam picks out the way down: one long flight.
      anchors('drone',[15850,-1120],[16280,-1000],[16710,-870],[17140,-740]);
      gusts.push({x0:14300,x1:15259,y0:-820,y1:210,dir:-1,force:205,period:4.6,on:.4,phase:0});
      const shore=ground(15650,860,500,'rampart');
      token('extra-heart',shore,180,'heart',49);
      const outer=ground(16660,2280,470,'jetty');
      token('pick-10',outer,1040);
      foe('new-1',outer,420,'angler');
      arena(17700,18860,{y:470,waves:[
        [foe('guest-4',outer,1560,'shade')],
        [foe('guest-3',outer,1900,'ronin')]]});
      const last=ground(19090,1180,480,'dock');
      works({machine:null,stage:yard,stretches:[],chimes:[],wire:null,
        finale:{x:last.x+620,y:480}});
      scenes({swells,gusts,beacon:{x:15425,y:-968}});
      void boats;void stairs;void boom;void tower;void last;
    });

  /* 6. The last ferry is casting off, on the wrong side of the turnstiles. */
  build('The Ferry Gate','Catch the last ferry.','dock',
    ['1-0','4-0','2-0'],
    ({park,ground,air,post,foe,token,anchors,papers,scenes,works,streetLamp,hint,arena})=>{
      // I. The ticket hall. Its glass turnstiles are shut: go through them.
      const gate=ground(0,985,480,'dock');
      streetLamp(gate,514);
      token('pick-1',gate,305);
      token('pick-3',gate,655,'heart',49);
      const customs=ground(1110,1240,509,'rampart');
      hint(customs,10,'attack','Cut through',150);
      park.wall(1270,319,34,190,{kind:'glass'});
      park.wall(2262,319,34,190,{kind:'glass'});
      arena(1300,2250,{y:509,waves:[
        [foe('guest-0',customs,560,'warden')],
        [foe('guest-1',customs,900,'engineer'),'guard']]});
      post(1290,300,330,'crane',1);
      air(1690,240,190,'neon',1);
      ground(2350,330,250,'timber');
      air(2100,190,60,'awning');
      post(2440,210,70,'plank');
      air(2250,170,-90,'eave');
      // Up the clock tower, then down its roof at full tilt.
      const tower=ground(2800,420,-190,'tower');
      foe('new-0',tower,230,'hezarfen',190);
      ground(3330,620,-90,'tiles',{slope:260});
      anchors('lamp',[3480,-450],[3900,-330],[4330,-200],[4760,-70],[5190,30]);
      // II. The quay. Out on the water the last ferry is already moving.
      const quay=ground(4060,2340,500,'jetty');
      foe('new-1',quay,470,'kestane');
      park.block(4860,372,440,128,'wagon');
      foe('new-2',quay,1420,'guard');
      foe('new-3',quay,1780,'kangal');
      park.crumble(5420,190,250,'neon',{hold:.5});
      park.crumble(5720,170,170,'plank',{hold:.5});
      post(6010,230,120,'cable',1);
      token('quay',quay,2160);
      // Old steamers lie moored nose to tail: a road, for whoever is quick.
      const steamer=ground(6460,1240,440,'ferry',{moored:true});
      // She is fought on her saloon roof. Wheelhouse and forecastle carry on.
      const upper=[air(7462,236,383,'ferry'),air(7722,300,546,'ferry')];
      arena(steamer,{y:440,waves:[
        [foe('guest-2',steamer,620,'ronin')],
        [foe('guest-3',steamer,900,'shade'),'viper']]});
      anchors('drone',[7600,130],[8020,60],[8430,-50]);
      papers('drone',[7880,210],[8260,150]);
      park.crumble(8075,140,390,'plank',{hold:.55});
      park.crumble(8255,140,305,'plank',{hold:.5});
      const pier=ground(8440,330,210,'rampart');
      token('pier',pier,165);
      park.wallrun(8790,20,400,260,'neon');
      anchors('neon',[9010,-60],[9440,50]);
      papers('lantern',[9000,170]);
      ground(9190,700,430,'ferrydeck');
      foe('new-4',{x:9190,w:700,y:430},420,'hunter');
      // III. Ashore. Nothing moves in the landing hall.
      ground(10010,380,480,'jetty',{slope:-140});
      const hall=ground(10390,640,340,'arch');
      token('hall',hall,320);
      ground(11030,360,340,'tiles',{slope:140});
      const rest=ground(11390,860,480,'dock');
      streetLamp(rest,250);
      token('pick-4',rest,430,'heart',49);
      arena('ferryman',480);
      works({machine:null,stage:rest,stretches:[],chimes:[],wire:null});
      scenes({steamers:[{deck:steamer,parts:upper}],race:{from:3700,x0:3900,x1:11300,y:470,lead:330},
        sea:[[6390,8440],[8770,10010]]});
    });
})();
