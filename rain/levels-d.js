/* The Forgotten Line, The Black Arsenal, The Emperor's Tomb. Built with the shared street tools in levels.js. */
(() => {
  'use strict';
  const {empire}=window.RainStreets;
  // A fight that closes over the street for as long as it lasts (encounters.js).
  const ring=(t,base,x0,x1,kind,waves,o)=>t.arena(base.x+x0,base.x+x1,{waves,kind,y:base.y,...o});
  const foes=t=>(base,dx,kind,o)=>Object.assign(t.place(base,dx,kind,o?.lift||0),o);
  const cords=(park,skin,...at)=>{for(let i=0;i<at.length;i+=2)park.anchor(at[i],at[i+1],{skin})};

  // A buried station wakes. Climb to the dispatcher, slide down his roofs
  // and run the length of a derailed armoured train while the tunnel falls.
  empire('The Forgotten Line', 'Outrun the falling tunnel.', 'steel',t=>{
      const {path,floor,perch,high,niche,pickup,shelf,hint,haven,works,level,park,token}=t,foe=foes(t);
      // ---- One: the dig. A ship under the platforms, a shaft of old brick ----
      const quay=path(0,790,468,'steel',[['railhunter',600]]);
      shelf(quay,860,170,560,'scaffold');
      const dig=floor(390,1196,690,'jetty');
      foe(dig,520,'kangal');foe(dig,800,'kangal');
      park.bar(quay.x+936,286);
      perch(quay,1130,190,352,'sign',2);perch(quay,1840,170,372,'sign');
      perch(dig,320,300,480,'scaffold');
      foe(dig,470,'weaver');
      const well=park.shaft(dig.x+dig.w-180,-30,506,180,{kind:'tower'});
      const crest=floor(0,650,60,'rampart');
      foe(crest,430,'bronze');
      pickup(well.left,28,'coin');
      high(crest,[150,-128,210,'sign',1]);
      // ---- Two: signal lamps over the drowned cistern, then the hall ----
      const cx=crest.x+crest.w;
      cords(park,'lamp',cx+250,-170,cx+690,-90,cx+1110,60);
      const pool=floor(70,760,690,'cistern');
      foe(pool,430,'leech',{lift:150});
      shelf(pool,820,120,622,'capital');shelf(pool,985,120,566,'capital');
      const hall=floor(390,1240,520,'steel');
      haven(hall);
      ring(t,hall,240,1180,'shutter',[['kangal'],['railhunter','duelist'],['railhunter']]);
      high(hall,[640,318,260,'crane',1]);
      // ---- The dispatcher's tower: on foot, by the walls ----
      const base=floor(90,1180,520,'cistern'),tx=base.x;
      park.climb(tx+130,286,520,{kind:'ladder'});
      shelf(base,60,420,286,'scaffold');
      foe(base,300,'weaver');
      park.shaft(tx+576,-150,330,170,{kind:'tower'});
      const clock=park.block(tx+40,-96,480,64,'rampart');
      foe(clock,250,'mantis');
      cords(park,'lamp',tx+330,-400);
      const gear=shelf(base,220,490,-330,'grate');
      park.shaft(tx+540,-770,-492,170,{kind:'tower'});
      const lookout=shelf(base,766,430,-770,'scaffold');
      pickup(shelf(base,300,170,-900,'balcony'),86,'relic');
      niche(base,880,170,-960,'sign');
      park.climb(tx+1140,-770,520,{kind:'chain',folded:true});
      hint(lookout,250,'down','Slide the station roof');
      // The station roof falls away in two long slides.
      const ridge=park.slope(tx+1290,-650,540,310,'lead');
      const eaves=park.slope(tx+2010,-190,480,320,'tiles');
      park.paper(tx+1930,-330,{kind:'drone'});
      cords(park,'lamp',tx+2760,-60);
      // ---- Three: the wreck. One breath from the last coach to the guns ----
      const caboose=floor(1920,620,470,'train');
      haven(caboose,140);
      const w0=caboose.x+caboose.w,at=dx=>w0+dx;
      const run=(gap,w,y,kind='train')=>floor(gap,w,y,kind);
      const rear=park.slope(at(60),470,560,-170,'train');
      park.crumble(at(850),330,190,'grate',{hold:.45});
      const bridge=run(1130,530,250,'train');
      foe(bridge,330,'railhunter');
      park.wallrun(at(1710),80,420,210,'coach');
      const nose=park.slope(at(2190),230,620,250,'train');
      cords(park,'lamp',at(3060),190,at(3480),150);
      park.paper(at(3690),260,{kind:'drone'});
      const long=run(2140,760,440,'train');
      foe(long,420,'topac');
      token(long.x+90,long.y-49,'rest-0','heart');
      park.crumble(at(4640),380,170,'grate',{hold:.45});park.crumble(at(4880),290,170,'plank',{hold:.45});park.crumble(at(5120),200,180,'grate',{hold:.45});
      cords(park,'lamp',at(5440),-60);
      const last=park.slope(at(5620),90,660,340,'train');
      cords(park,'lamp',at(6500),180);
      const guns=run(2240,1480,470,'train');
      haven(guns,110);
      ring(t,guns,330,1420,'steam',[['mantis','railhunter'],['bronze','kangal'],['hezarfen']]);
      perch(guns,560,280,280,'crane',1);
      const tender=floor(110,400,540,'wagon');
      const engine=floor(96,1320,455,'train');
      ring(t,engine,220,1280,'shutter',[[['duelist',760,{elite:true}]],['duelist','railhunter']]);
      const yard=floor(170,1750,500,'steel');
      haven(yard,1500);
      level.collapse={x0:caboose.x+430,x1:guns.x-60,from:caboose.x-260,speed:365};
      level.tunnel={x0:caboose.x-160,x1:engine.x+engine.w+60,rail:640};
      level.spires=[{x:tx+20,w:760,top:-800,base:520,style:'signal'}];
      works({machine:null,stage:hall,stretches:[],chimes:[],wire:null,finale:{x:yard.x+620,y:500}});
    });

  // The foundry treats the ronin like any other casting. Cross the pour,
  // climb the hoist wall and leave the works by the mouth of the great gun.
  empire('The Black Arsenal', 'Break the assembly line.', 'foundry',t=>{
      const {path,floor,perch,high,niche,pickup,shelf,hint,haven,manifest,works,level,park,token}=t,foe=foes(t);
      // ---- One: the stamping hall ----
      const gate=path(0,1090,506,'steel',[['brute',860]]);
      park.press(360,170,230,432,{period:3.4,phase:0});
      shelf(gate,570,300,226,'grate');
      const line=floor(130,1560,506,'foundry');park.belt(line,150);
      for(const [dx,phase] of [[250,0],[700,1.05],[1130,2.1]])park.press(line.x+dx,150,212,432,{period:3.2,phase});
      ring(t,line,170,1500,'steam',[['cirak','cirak'],['mantis'],['kestane']]);
      token(line.x+70,457,'rest-0','heart');
      high(line,[-150,330,170,'crane',1],[1240,250,250,'crane',1]);
      const kiln=floor(150,300,420,'steel');
      const loft=floor(110,860,300,'lead');
      foe(loft,520,'sentinel');
      token(loft.x+150,251,'rest-1','heart');
      perch(loft,360,290,82,'crane',1);
      // ---- Two: the pour. Hot grates give way, crane hooks do not ----
      const cast=floor(1680,1180,500,'steel'),rx=loft.x+loft.w;
      park.crumble(rx+80,350,190,'grate',{hold:.5});
      park.crumble(rx+390,430,170,'grate',{hold:.5});
      cords(park,'crane',rx+810,120);
      park.crumble(rx+930,400,190,'grate',{hold:.5});
      cords(park,'crane',rx+1330,110);
      shelf(loft,860+1470,150,430,'grate');
      token(rx+640,150,'pour-0');token(rx+1180,170,'pour-1');
      haven(cast);
      foe(cast,430,'topac');foe(cast,1060,'brute');
      // ---- The hoist wall: eleven hundred feet of iron, on your own legs ----
      const well=floor(120,1500,500,'foundry'),hx=well.x;
      token(hx+230,451,'rest-2','heart');
      foe(well,1130,'palace');
      foe(well,900,'weaver');
      park.shaft(hx+330,120,370,180,{kind:'tower'});
      const feed=park.belt(shelf(well,566,864,150,'grate'),-130);
      foe(feed,430,'bronze');
      cords(park,'crane',hx+860,-110);
      shelf(well,660,440,-160,'grate');
      park.climb(hx+600,-430,-150,{kind:'chain'});
      park.shaft(hx+1230,-430,0,200,{kind:'tower'});
      const loom=park.block(hx+640,-430,534,58,'rampart');
      foe(loom,290,'mantis',{elite:true});
      park.wall(hx+440,-640,30,212,{kind:'brick'});
      pickup(shelf(well,250,300,-430,'ledge'),90,'relic');
      perch(well,470,170,-430,'crane');
      // ---- Three: the battery on the sea wall ----
      const deck=floor(0,980,-560,'rampart');
      foe(deck,560,'railhunter');
      manifest(deck,420,-760);
      niche(deck,650,190,-770,'crane');
      const deck2=floor(190,1100,-520,'rampart');
      haven(deck2,90);
      ring(t,deck2,210,1050,'scan',[['cirak'],['palace','hezarfen'],['immortal']]);
      // Up the barrel, off the lip, over the roofs of Samatya.
      const muzzle=floor(150,760,-560,'steel'),mx=muzzle.x+muzzle.w;
      haven(muzzle,60);
      const barrel=park.slope(muzzle.x+330,-575,430,-185,'steel');
      hint(muzzle,200,'grapple','Run the barrel');
      cords(park,'crane',mx+300,-950,mx+750,-880);
      park.paper(mx+1010,-770,{kind:'lantern'});
      cords(park,'drone',mx+1300,-700);
      cords(park,'crane',mx+1740,-480);
      park.paper(mx+1990,-300,{kind:'lantern'});
      cords(park,'drone',mx+2250,-230);
      // Two crane plates catch whoever misses a cord.
      shelf(muzzle,760+840,250,-520,'crane');shelf(muzzle,760+1830,240,-50,'crane');
      const eave=park.slope(mx+2480,20,480,320,'lead');
      const fall=floor(3100,2700,480,'lead');
      [[300,-890],[750,-820],[1300,-640],[1740,-420],[2250,-170]].forEach(([dx,y],i)=>token(mx+dx,y,'shot-'+i));
      haven(fall,120);
      ring(t,fall,260,1250,'scan',[['kangal','duelist'],['kangal','railhunter'],[['duelist',760,{elite:true}]]]);
      level.cannon={x:muzzle.x+330,y:-560,lip:barrel.x+barrel.w,top:-760};
      level.molten=[{x0:rx-40,x1:cast.x+40,y:612}];
      level.pours=[{x:rx+640,w:74,y0:10,y1:612,every:3.9,on:1,phase:0},{x:rx+1190,w:74,y0:30,y1:612,every:3.9,on:1,phase:1.9}];
      level.guns=[{x:muzzle.x+250,y:-520,x0:deck.x+120,every:4.1,speed:430,phase:0}];
      level.spires=[{x:hx+420,w:1080,top:-640,base:500,style:'hoist'}];
      level.vistas=[[rx-120,cast.x+1180,'emp12b']];
      works({machine:null,stage:cast,stretches:[],chimes:[],wire:null,finale:{x:fall.x+1560,y:480}});
    });

  // Seven towers, seven trials, each one higher than the last. The seventh
  // is climbed from the outside, and its glass crown opens over the throne.
  empire("The Emperor's Tomb", 'End the reign of the Immortal Emperor.', 'rampart',t=>{
      const {path,floor,perch,high,niche,shelf,hint,arena,haven,works,level,park}=t,foe=foes(t);
      // I. The Gate: steel against steel.
      const one=path(0,1240,505,'rampart',[]);
      ring(t,one,330,1200,'scan',[['palace','peacock'],['immortal','palace']]);
      high(one,[300,290,380,'balcony',1]);
      // II. The Moat: watch lamps from wall to wall.
      cords(park,'lamp',1500,240,1900,40);
      shelf(one,1330,150,560,'ledge');park.crumble(1590,440,170,'plank');park.crumble(1870,330,170,'plank');
      const two=floor(980,560,130,'rampart');
      foe(two,330,'silk');
      // III. The Lanterns: one breath over the gardens.
      const lx=two.x+two.w;
      cords(park,'lamp',lx+260,-130,lx+700,-60);
      park.paper(lx+950,90,{kind:'lantern'});
      cords(park,'lamp',lx+1160,40);
      const three=floor(1480,900,400,'lead');
      foe(three,350,'silk');foe(three,640,'kangal');
      haven(three,120);
      // The sultans' domes: run the lead, slide the far side.
      const dx0=three.x+three.w;
      const roofA=park.dome(dx0+90,400,500,170);
      park.dome(dx0+650,300,320,110);
      const roofC=park.dome(dx0+1060,380,560,190);
      foe(roofA,250,'silk');foe(roofC,280,'immortal');
      // IV. The Dungeon: down where the ambassadors were kept.
      const cells=floor(1660,1420,690,'cistern');
      foe(cells,470,'topac');foe(cells,1000,'tessera');
      park.shutter(cells.x+300,470,690,{open:1.9,shut:1.3,phase:0});
      park.shutter(cells.x+760,470,690,{open:1.9,shut:1.3,phase:1.4});
      for(const [dx,w] of [[60,210],[330,190],[600,220],[880,190]])park.crumble(cells.x+dx,360-dx*.06,w,'plank');
      park.shaft(cells.x+1240,-60,500,180,{kind:'tower'});
      // V. The Bells: chains and cords across the void.
      const five=floor(0,520,40,'rampart');
      park.swing(five.x+690,-330,260,{kind:'chain',amp:.55});
      cords(park,'lamp',five.x+1030,-330);
      park.swing(five.x+1350,-420,260,{kind:'chain',phase:2.4,amp:.55});
      const bells=floor(1080,1000,-90,'rampart');
      haven(bells,70);
      foe(bells,560,'sentinel');
      niche(bells,120,190,-300,'balcony');
      // VI. The Mirror: glass that remembers every step.
      park.wallrun(bells.x+bells.w+20,-330,400,190,'tiles');
      high(bells,[1010,-150,230,'glass'],[1290,-210,220,'glass',1],[1560,-160,230,'glass']);
      const six=floor(860,1080,-230,'lead');
      haven(six,90);
      ring(t,six,210,1030,'scan',[['silk','duelist'],['duelist','hezarfen','silk']]);
      // The hanging lanterns: cut one, and the air holds you again.
      const sx=six.x+six.w;
      park.paper(sx+230,-430,{kind:'lantern'});park.paper(sx+480,-490,{kind:'lantern'});
      cords(park,'lamp',sx+760,-640);
      // VII. The Storm: up the outside, in the open.
      const foot=floor(1060,900,-190,'rampart');
      const keep=floor(0,430,-1150,'rampart'),kx=keep.x;
      haven(foot,80);
      foe(foot,430,'immortal',{elite:true});
      park.climb(kx-560,-400,-190,{kind:'chain'});
      shelf(foot,kx-foot.x-540,250,-400,'ledge');
      park.wind(kx-640,-620,560,260,{vx:-215,on:1.5,off:1.7});
      park.crumble(kx-230,-520,170,'plank');
      shelf(foot,kx-foot.x-500,200,-640,'ledge');
      foe(foot,kx-foot.x-380,'hezarfen',{lift:560});
      cords(park,'lamp',kx-190,-960);
      shelf(foot,kx-foot.x-480,230,-860,'ledge');
      park.climb(kx-120,-1010,-820,{kind:'rope'});
      shelf(foot,kx-foot.x-240,170,-1010,'ledge');
      hint(keep,200,'parry','Meet the lightning');
      const crown=perch(keep,430,560,-1150,'glass');
      const hall=arena('emperor',476);
      level.dome={x:crown.x,y:crown.y};
      level.storm={x0:foot.x+260,x1:keep.x+430,every:3.4};
      level.beacons=[[one,150],[two,90],[three,70],[cells,180],[bells,140],[six,150],[keep,120]].map(([b,dx])=>({x:b.x+dx,y:b.y}));
      level.spires=[{x:kx-560,w:640,top:-1090,base:-190,style:'keep'}];
      level.vistas=[[cells.x-40,cells.x+cells.w,'emp13b'],[hall.x-400,hall.x+2600,'emp13b']];
      works({machine:null,stage:bells,stretches:[],chimes:[],wire:null});
    });
})();
