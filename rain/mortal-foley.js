/* The Last Mortal. One-shot mechanical cues through the game's own
   distance, effects and limiter buses. No audio context or clocks here. */
(()=>{
  'use strict';
  const {min,max}=Math;
  // A gesture starts with a close, recognisable transient and leaves a
  // moving resonance behind it. The last four values are start and end
  // frequencies in Hz, decay time in seconds and resonant level.
  const street={
    ram:         ['tellHeavy',.78,.68, 114, 52,.36,.099],
    beetle:      ['tellServo',1.38,.43, 312,814,.21,.054],
    spool:       ['tellChain',1.15,.53, 202,561,.39,.067],
    needle:      ['bowdraw',1.22,.48, 1290,1900,.23,.043],
    riveter:     ['metalLand',1.19,.41, 441,187,.17,.073],
    scrapper:    ['gear',.74,.51, 81,221,.56,.087],
    ticket:      ['tellThumb',1.28,.61, 984,410,.09,.048],
    projector:   ['gear',1.62,.39, 167,246,.30,.054],
    facade:      ['crack1',1.42,.51, 1720,1648,.35,.049],
    echo:        ['tellBlade',1.13,.52, 722,377,.22,.048],
    soundhound:  ['growl',1.26,.54, 173,118,.24,.084],
    burrower:    ['debris3',.88,.45, 69,128,.42,.094],
    lamplighter: ['tellServo',.76,.50, 776,821,.32,.051],
    halfprint:   ['tellQuick',.84,.6, 188,729,.14,.057]
  };
  const masters={
    siege:['gate',.66,.54,93,46,.44,.091],
    nermin:['tellChain',1.38,.48,314,541,.37,.062],
    rauf:['horn',1.33,.28,137,87,.54,.074],
    leyla:['trambell',1.31,.31,981,906,.35,.047],
    kenji:['veil',1.36,.47,920,181,.35,.063],
    suna:['growl',.76,.42,139,61,.43,.082],
    sinan:['tellBlade',.79,.53,538,247,.39,.071]
  };
  // Mechanical accents of the seven arenas. Independent of windup, so
  // a lock, hammer fall or string coming taut sounds at its actual contact.
  const accent={
    gear:['gear',1.12,185,91],tick:['metal',1.6,1190,827],
    clang:['shield',.92,785,554],lock:['seat4',.76,1820,1230],
    mortar:['gun',.70,166,48],plant:['metalLand',.83,190,72],
    march:['stoneLand',.72,134,64],leap:['gale',1.38,410,103],
    whirl:['air',1.31,256,918],throw:['loose',1.2,550,132],
    taut:['bowdraw',1.81,552,1032],castoff:['slit',.82,1150,341],
    horn:['horn',1.24,107,94],gate:['gate',.93,134,71],
    catch:['tellChain',1.45,813,562],gallery:['metalLand',1.31,650,309],
    dud:['wood',.83,185,61],rumble:['debris3',.63,69,46],
    swell:['splash',.76,183,85],anchor:['tellChain',.66,130,49],
    torch:['steam',1.13,206,413],eyes:['zap',1.44,981,1411],
    charge:['tellCharge',.96,134,424],steel:['draw2',.95,1047,830],
    whoosh:['air',.83,453,143],shade:['vanish',1.46,976,278],
    hiss:['hiss',.91,754,249],roar:['growl',.86,172,62],
    splash:['splash',.91,156,70],overdue:['seat2',.73,997,342],
    deck:['woodLand',1.24,162,84],cloth:['coat',.83,263,127],
    sweepLow:['tellHeavy',1.14,226,68],stile:['shield',1.34,577,297],
    crack:['glassbreak',1.45,1372,1251]
  };
  const impacts={
    crack:['crack1',.85,224,76],collapse:['debris3',.7,111,32],
    land:['slam',.89,142,42],gallery:['woodbreak',1.17,198,81],
    anchor:['mach',.71,134,44],coal:['steam',.82,165,57],
    beam:['zap',.73,1315,83],steel:['armor',.81,678,166],
    swell:['splash',.86,161,47]
  };
  const falls={keel:['metalLand',.62,130,31],castoff:['woodbreak',.83,241,59],
    silent:['powerdown',1.2,720,54],shade:['vanish',.79,519,67],fallen:['debris3',.9,126,40]};
  const owns=(map,key)=>Object.hasOwn(map,key);
  function play(name,d,t,bank){
    const k=d.kind,master=owns(masters,k);
    if(!master&&!owns(street,k)&&name!=='wallGun'&&!(name==='bell'&&d.street))return false;
    const dir=d.face<0?-1:1,at=bank.place(d,dir);
    const warning=name==='windup'||name==='wallGun'&&d.phase!=='impact'||name==='bossCue'&&d.name==='lock';
    const g=warning?.44+.56*at.near:at.near;
    const pan=at.pan,side=max(-.94,min(.94,pan+dir*.24));
    // Even when the local sample bank has not decoded yet, the filtered
    // air and pressure sweeps keep each cue audible.
    const tap=(key,vol,rate,after=0,hold=.31,to=pan)=>bank.sample(key,t+after,vol*g,
      {pan,to,rate,hold,rank:warning?3:2});
    const ring=(f,end,len,vol,after=0,type='sine',attack=.003,p=pan)=>
      bank.note(bank.fx,t+after,type,f,end,len,vol*g,attack,p);
    const air=(f,end,len,vol,after=0,q=.93,p=pan)=>bank.hiss(bank.room,t+after,f,end,len,vol*g,q,p);
    function mark(row){
      const [key,rate,level,f,end,len,vol]=row;
      tap(key,level,rate,0,len+.14);
      ring(f,end,len,vol,0,f<330?'triangle':'sine');
    }
    function contact(row,power,heavy=false){
      const [key,rate,f,end]=row;
      const amount=.32+.68*max(0,min(1,power??.61));
      const decay=heavy?.43:f>800?.21:.26;
      tap(key,(heavy?.65:.43)*amount,rate,0,decay+.1);
      ring(f,end,decay,(heavy?.127:.069)*amount,.003,f>510?'sine':'triangle');
      air(f>400?4500:1100,heavy?128:640,heavy?.29:.098,(heavy?.254:.142)*amount);
      if(heavy&&g>.54)bank.duck(t,1-.28*amount,.105);
    }
    if(name==='wallGun'){
      if(d.phase==='load'){
        // A breech slides, then the locking dog seats.
        tap('gear',.47,.76,0,.38);air(219,869,.34,.24);
        tap('metalLand',.35,.81,.175,.17);ring(265,73,.21,.096,.175,'triangle');
      }else if(d.phase==='lock'){
        // Identical short double click for the gun on the garden wall
        // and the lock of the siege engine that follows.
        contact(accent.lock,1);
        tap('seat4',.38,1.33,.074,.083);
        ring(1447,1170,.17,.063,.076);air(6120,810,.13,.13,.074);
      }else if(d.phase==='impact'){
        // The crash event already supplies the masonry. Add the report,
        // a low pressure wave, and one distant reflection.
        contact(accent.mortar,.96,true);
        air(4800,175,.31,.26,.013);tap('gun',.24,.57,.119,.34,-pan*.42);
      }else return false;
      return true;
    }
    if(name==='bell'&&d.street){
      tap('mach',.47,1.39,0,.14);
      ring(372,366,.65,.093);ring(1119,1107,.44,.052,.004);
      ring(1783,1760,.34,.036,.006);air(7240,427,.112,.176);
      return true;
    }
    if(name==='windup'){
      if(master){
        // The leading transient identifies the body, the envelope the move.
        if(k==='rauf'&&(d.move==='ports'||d.move==='heel')){
          // Same brass whistle. Two short blasts announce the gun ports,
          // one long blast announces the rolling deck.
          const long=d.move==='heel',span=long?1.04:.229;
          for(const at of long?[0]:[0,.29]){
            ring(1253,1277,span,.089,at,'sine',span*.22);
            ring(2549,2558,span*.81,.026,at,'sine',span*.18);
            air(2830,1207,span,.223,at,4.12,side);
          }
          if(long)bank.duck(t,.47,.33);
          return true;
        }
        if(d.move==='shoulder'){
          tap('tellThumb',.5,k==='sinan'?.96:1.21);
          air(456,2500,.21,.193);ring(332,128,.105,.063);
          return true;
        }
        if(d.move==='lock')return play('wallGun',{...d,phase:'lock'},t,bank);
        mark(masters[k]);
        switch(d.move){
          case 'sight':air(710,2200,.46,.168,0,3);break;
          case 'piston':air(180,1210,.32,.21);tap('steam',.21,1.16,.07);break;
          case 'stitch':case 'salvo':
            for(const a of [0,.081,.19])air(3680,1483,.073,.21,a,1.9);break;
          case 'vault':case 'heel':air(2340,162,.39,.23);break;
          case 'engine':air(171,1643,.51,.28);break;
          case 'onair':case 'record':case 'listen':
            air(3770,614,.26,.16,0,2.8);air(418,3030,.18,.15,.139,2.8,side);break;
          case 'broadcast':case 'focus':ring(192,855,.51,.059,0,'triangle',.082);air(369,3214,.44,.19);break;
          case 'split':case 'shadow':air(5118,157,.27,.23,.012,.81,side);break;
          case 'lower':ring(142,72,.37,.085,.018,'triangle');break;
          case 'water':air(161,1173,.49,.29,0,.53);break;
          default:air(1710,427,.26,.15);
        }
        return true;
      }
      if(d.move==='slash'&&(k==='needle'||k==='riveter'||k==='lamplighter')){
        tap('tellQuick',.53,1.13);air(431,3570,.135,.24);ring(338,87,.15,.066);return true;
      }
      mark(street[k]);
      switch(k){
        case 'ram':
          tap('shield',.32,.76,.139,.18);air(240,1380,.26,.235,.035);break;
        case 'beetle':
          for(let j=0;j<3;j++)air(737,2400,.085,.16,j*.06,1.6);break;
        case 'spool':
          air(1700,4230,.33,.17,0,1.5);tap('creak',.24,1.51,.105,.21);break;
        case 'needle':
          air(1761,4680,.27,.18,0,2);tap('ting',.22,1.56,.04,.17);break;
        case 'riveter':
          // Two separate chambers in the pneumatic tool.
          tap('metalLand',.4,1.34,.139,.125);
          air(3177,741,.14,.24);air(4145,754,.15,.23,.139);break;
        case 'scrapper':
          ring(84,229,.45,.048,.011,'triangle',.065);air(410,980,.45,.212,0,2.7);break;
        case 'ticket':
          tap('slit',.32,1.23,.072,.12);air(6410,1800,.089,.22,.06);break;
        case 'projector':
          for(let j=0;j<4;j++)air(1910,660,.054,.16,j*.059,1.3);break;
        case 'facade':
          ring(2138,2034,.25,.041,.023);air(7800,1217,.115,.164);break;
        case 'echo':
          air(1430,3770,.16,.16);
          if(d.move==='repeat'){
            tap('tellBlade',.256,1.05,.128,.19,side);air(3970,1021,.21,.164,.122,1.1,side);
          }
          break;
        case 'soundhound':
          air(763,162,.18,.22);air(487,110,.14,.2,.091);break;
        case 'burrower':
          air(1120,175,.41,.26,0,.57);tap('stone',.32,.67,.097,.17);break;
        case 'lamplighter':
          tap('steam',.31,1.49,.076,.25);air(910,7020,.27,.149,.057);break;
        case 'halfprint':
          for(const a of [0,.054,.143])air(3120,621,.065,.193,a,1.31);break;
      }
      return true;
    }
    if(master){
      if(name==='bossCue'){
        if(d.name==='name'){mark(masters[k]);return true}
        if(k==='rauf'&&d.name==='horn'){
          // The valve seats as the whistle sounds. Its length comes from
          // the accompanying windup, which knows which ports will open.
          tap('gear',.38,1.36,0,.116);air(3840,2380,.085,.18);return true;
        }
        if(!owns(accent,d.name))return false;
        // The engine has already made the double click during windup.
        if(d.name==='lock'&&k==='siege')return true;
        contact(accent[d.name],d.power,d.name==='mortar');
      }else if(name==='bossImpact')contact(owns(impacts,d.name)?impacts[d.name]:impacts.land,d.power,true);
      else if(name==='bossOpen'){
        tap('shield',.51,1.28);air(2850,216,.217,.19);ring(1180,391,.29,.077);
      }else if(name==='bossFall'){
        contact(owns(falls,d.name)?falls[d.name]:falls.fallen,d.power,true);
        air(870,78,.62,.218,.055,.58);
      }else return false;
      return true;
    }
    if(name==='fire'){
      if(k==='needle'){tap('loose',.46,1.48,0,.19,side);air(5560,738,.21,.234)}
      else if(k==='riveter'){tap('gun',.41,1.47,0,.17,side);ring(293,72,.16,.089);air(2427,414,.154,.23)}
      else if(k==='scrapper')contact(impacts.anchor,.61);
      else if(k==='projector'||k==='echo'){tap('zap',.38,k==='echo'?1.4:.83,0,.18,side);ring(1338,212,.19,.064)}
      else return false;
    }else if(name==='snap'){
      if(k==='spool')contact(accent.taut,.89);
      else if(k==='lamplighter')contact(accent.crack,.68);
      else if(k==='needle')contact(accent.tick,.86);
      else contact(accent.clang,.67);
    }else if(name==='bound'){
      if(k==='soundhound'){tap('bark',.49,.93);air(1960,240,.147,.22)}
      else if(k==='ram'){tap('stoneLand',.41,.78);ring(176,61,.225,.083,0,'triangle')}
      else{tap('air',.43,1.3,0,.19,side);air(2687,173,.196,.23)}
    }else if(name==='paws')contact(accent.plant,k==='ram'?.76:.48);
    else if(name==='pop'&&k==='scrapper')contact(impacts.coal,.84);
    else if(name==='snare'&&k==='lamplighter')contact(accent.catch,.78);
    else return false;
    return true;
  }
  window.RainMortalFoley={play};
})();
