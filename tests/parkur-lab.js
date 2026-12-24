/* A street with one of everything from the traversal kit. Node: tests/parkur.cjs.
   Browser: python tests/cek.py x.png --sokak 0 --js "$(cat tests/parkur-lab.js)" */
()=>{
  const {street,levels}=window.RainStreets,keep=levels.slice(),at={};
  levels.length=0;
  street('Workshop','Everything that moves.','roof',({floor,park,works})=>{
    const a=floor(0,1600,450);at.start=a;
    at.slope=park.slope(700,250,520,200,'tiles');
    park.steps(330,390,3,120,-50,'ledge');
    const b=floor(500,1500,450);at.zipEnd=b;
    at.dome=park.dome(2700,450,560,200);
    const c=floor(1200,1400,450);at.c=c;                    // 4800
    at.swings=[park.swing(3860,20,240,{kind:'lantern'}),park.swing(4180,20,240,{kind:'silk'}),park.swing(4500,20,240,{kind:'chain'})];
    at.bars=[park.bar(5000,170),park.bar(5290,170),park.bar(5580,170)];
    at.shaft=park.shaft(5900,-500,450,180,{kind:'tower'});
    const d=floor(900,2200,450);at.d=d;                     // 7100
    at.top=park.block(6140,-500,420,60,'rampart');
    at.ladder=park.climb(6500,-500,440,{kind:'ladder',folded:true});
    at.mast=park.climb(7200,-150,445,{kind:'mast'});
    at.crumble=park.crumble(7300,230,200,'plank');
    at.bounce=park.crumble(7560,260,200,'awning',{bounce:1000});
    at.stall=park.stall(7820,260,200);
    at.semazen=park.semazen(8160,260);
    at.press=park.press(8400,160,40,330);
    at.vent=park.vent(8700,120,-200,450);
    at.balloon=park.balloon(8980,250);
    const e=floor(1400,2400,450);at.e=e;                    // 10700
    at.wall=park.wall(11600,250,40,200);
    at.shutter=park.shutter(11900,200,450);
    at.beam=park.beam(12000,12900,355);
    const f=floor(1500,2600,450);at.f=f;                    // 14600
    at.wallrun=park.wallrun(13180,150,420,260);
    at.sink=park.sink(14150,470,220);
    at.wind=park.wind(14700,-100,500,560,{vx:300});
    at.door=park.door(15300,450,16000,450);
    at.belt=park.belt(park.block(15400,300,300,50,'steel'),220);
    at.sky=park.skylight(16300,230,260);
    at.climb=park.climb(17000,100,445,{kind:'chain'});
    works({machine:{x:100,end:15000,start:a,dock:f},stage:e,stretches:[],chimes:[],finale:{x:16900,y:300}});
    park.pit(12950,14600,700);
  });
  const lab=levels[0];levels.length=0;levels.push(...keep);
  lab.lab=at;lab.id='lab';levels[0]=lab;
  if(window.Dene){const s=window.Dene.open(0);s.enemies.length=0;window.LAB=at}
  return lab;
}
