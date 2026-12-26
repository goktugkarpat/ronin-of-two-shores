// Rendered only on opening the map or changing the inspected street.
(() => {
  'use strict';
  // Local equirectangular projection near 41°N. Coordinates in thousandths
  // of a degree east of 28°E and north of 41°N. Shorelines simplified for scale.
  const project=([u,v])=>[Math.round((u-955)*9),Math.round((56-v)*11.94)];
  const pins=[[59,362,1],[112,286,1],[246,202,1],[540,71,-1],[927,196,-1],[769,263,1],[649,389,1]];
  const names=['Eminönü','Karaköy','Kabataş','Ortaköy','Beylerbeyi','Kuzguncuk','Üsküdar'];
  const stops=[[970.5,18.6],[976.7,21.9],[994,33],[1026.6,47.5],[1044.1,44.3],[1029.8,36.8],[1016.5,28.7]].map(project);
  const path=pts=>'M'+pts.map(p=>p.join(' ')).join('L');
  // Independent polylines for each playable street and each connecting
  // passage. This keeps both crossings in their own playable time windows.
  const legs=[
    [[966,20],[967,19.3],[970.5,18.6],[972,17.7]],
    [[972,17.7],[974.1,22.3]],
    [[974.1,22.3],[976.7,21.9],[979.7,22.7],[982,24],[983,25.4],[985,26.4]],
    [[985,26.4],[987.7,28.2],[991.2,30.4]],
    [[991.2,30.4],[993.1,31.4],[994,33],[993.9,34.3],[995.8,36.3],[998.7,38.3],[1002,39.8]],
    [[1002,39.8],[1004,40.5],[1005.4,40.3],[1008,41.4],[1010,41.6],[1013,43.1],[1016.5,44.2]],
    [[1016.5,44.2],[1019,45.4],[1023,47],[1026.6,47.5],[1028.1,48.3]],
    [[1028.1,48.3],[1040.8,42.25]],
    [[1040.8,42.25],[1043,43.3],[1044.1,44.3],[1045.2,43.1],[1041.9,42.3],[1038.4,40.6],[1034,39.8]],
    [[1034,39.8],[1032.4,39.3],[1031,38]],
    [[1031,38],[1029.8,36.8],[1028.1,36.5],[1026.6,35.4],[1024.8,34.9],[1023,33.6],[1021.7,31.5]],
    [[1021.7,31.5],[1020.1,30.7],[1018,30.3]],
    [[1018,30.3],[1016.5,28.7],[1015.8,27.2],[1013.3,26.5],[1012.9,25.3],[1011.4,24.8]]
  ].map(leg=>leg.map(project));
  function itinerary(state,legs,names,offset){
    let i=2*(state.index-offset),x=state.p.x,start=RainLevels[state.index].width;
    let t=x/start;
    if(x<0&&i){i--;t=1+x/6000}
    else if(x>start&&state.level.link){i++;t=(x-start)/(state.level.link.origin-start)}
    const points=legs[i],d=[0];
    for(let j=1;j<points.length;j++)d.push(d[j-1]+Math.hypot(points[j][0]-points[j-1][0],points[j][1]-points[j-1][1]));
    const dist=Math.max(0,Math.min(1,t))*d.at(-1);
    let j=1;
    while(d[j]<dist)j++;
    const tip=points[j].map((z,k)=>points[j-1][k]+(z-points[j-1][k])*(dist-d[j-1])/(d[j]-d[j-1]));
    const crossing=offset===14?['Ayvansaray','Golden Horn','Şişhane','Taksim • M2','Bahçeköy','Kilyos']:offset?['Gülhane Park','Imperial Gate','Hagia Sophia','Kumkapı tunnels','Cerrahpaşa','Land walls']:['Galata Bridge','Tophane','Beşiktaş','Bosphorus Bridge','Nakkaştepe','Paşalimanı'];
    return {tip,location:i%2?crossing[(i-1)/2]:names[i/2],done:path([...legs.slice(0,i).flat(),...points.slice(0,j),tip])}
  }
  const land=[
    // Galata bank and European shore
    [[948,28],[952,26.5],[958,25.7],[962,24.8],[966,23.4],[970,22.6],[972,22],[974,21.9],[976.6,21.55],[979.5,22.1],[982.4,23.7],[983.7,25.1],[986,26.3],[988.8,28.3],[992.4,30.4],[994.35,32.1],[994.4,33.1],[994.1,34],[996.2,36.05],[999,38.1],[1003.1,39.65],[1005.7,39.8],[1008.7,41.1],[1010.4,41.3],[1013.5,42.8],[1017.1,43.95],[1021.1,46.1],[1024.8,46.95],[1026.8,47.3],[1028.5,48.3],[1031,49],[1032.7,50.8],[1034.3,53.3],[1039,55.2],[1041,60],[948,60]],
    // Peninsula south of Golden Horn and Sarayburnu
    [[948,25.9],[953,23.7],[958,21.6],[962,20.9],[966,20.3],[970.4,18.95],[972,18],[975,17.55],[978,16.45],[982.5,16.8],[985,17.25],[986.3,16.9],[986.5,14.1],[985.9,12.8],[983.3,9.1],[981,7.8],[975,5.1],[965,4],[948,3]],
    // Asian shore, south from Çengelköy
    [[1053,60],[1052,53.5],[1051,51.7],[1047.3,48.5],[1046.9,46.3],[1044,44.35],[1040,42.6],[1037.6,40.9],[1033,40.1],[1031.6,39],[1029.6,36.95],[1026.7,36.2],[1025.6,35.6],[1022.2,34.2],[1021.3,32],[1019.8,31],[1017,30.7],[1015.8,29.9],[1016,28.8],[1015.25,27.3],[1013,26.9],[1012,25.1],[1010.2,24.9],[1008.1,23.4],[1008,21.4],[1010,19],[1010.2,17],[1012,14.8],[1016,11],[1016,6],[1075,6],[1075,60]]
  ].map(bank=>bank.map(project));

  const gold='#ffcd83',red='#ff5245',ice='#88ebee',milk='#fff2da',muted='#9aafbf';
  const photos=[...stops,...stops].map((_,i)=>{
    const name='map'+i+'.jpg';
    return window.RainTextures?.[name]||'rain/art/'+name;
  });
  let atlasBase,secondBase,thirdBase;
  const routes=[
    'Swing three anchors without landing.',
    'Dive from an awning to stun a patrol.',
    'Slide down a slope and leap off its end.',
    'Parry a bill back at the Collector.',
    'Drop a glass pane onto a guard.',
    'Cut two lanterns or foes in one leap.',
    'Parry wave one. Up close, stop its echo too.'
  ];
  const routeIcons=[
   'M-12-3Q-7-13-2-3Q3-13 8-3M-12-3V-6M-2-3V-6M8-3V-6M8-3Q12 3 6 9M10 9H5V4',
   'M-6-10H6M-6 9H6M0 9V13M-5-7Q-12 0-5 6H5Q12 0 5-7ZM-1-6V5',
   'M-12-7Q-3-6 1 2T12 8M-12 11H12M-1-9L6-6L3 0M9-8L12-11',
   'M-10-5L-4-2L0-10L4-2L10-5L8 6H-8ZM-7 10H7',
   'M-10-4L-5-10H5L10-4L0 11ZM-10-4H10M-4-4L0 11L4-4L0-10Z',
   'M-9-2a4 5 0 1 0 .1 0M-9-2V-6M9-6a4 5 0 1 0 .1 0M9-6V-10M-12 12Q2 11 12-1',
   'M-11 1L0-2L11 1L7 8H-7ZM-7-1V-7H7V-1M0-7V-11M-10 11H10'];
  const line=(d,c,w=1,extra='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" '+extra+'/>';
  const textAt=(x,y,str,size,c=milk,anchor='start',style='')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+size+'" text-anchor="'+anchor+'" style="'+style+'">'+str+'</text>';
  const micro=(x,y,s,c=gold,a='start')=>textAt(x,y,s,15,c,a,'font-family:monospace;font-weight:bold;letter-spacing:2px');
  const titleAt=(x,y,s,size)=>textAt(x,y,s,size,milk,'start','font: bold '+size+'px Georgia,serif');
  function chart(second=false,third=false){
    let seed=1917;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    let blocks='',lights='',wakes='',coast=third?channel:second?coastII:land.map(p=>path(p)+'Z').join('');
    for(let y=-120;y<720;y+=32){
      for(let x=-200;x<1240;){
        const w=10+rand()*39,h=10+rand()*18;
        blocks+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+['#142837','#243744','#193143','#1b2c39','#253543'][Math.floor(rand()*5)]+'" stroke="#344456" stroke-width=".65"/>';
        if(rand()<.43)lights+=line('M'+x+' '+y+'h'+w*.38,rand()<.63?'#d89054':'#67dce5',1);
        x+=w+4+rand()*5
      }
    }
    for(let i=0;i<750;i++)wakes+=line('M'+(rand()*1030)+' '+(rand()*560)+'l'+(4+rand()*18)+' -2','#5ed7df',.65);
    let roads='';
    for(const d of ['M-40 303Q180 323 295 127T540 89L703 120','M55 510Q177 366 363 380L624 80','M110 0L296 175L509 236','M583 535L942 206L1040 48','M1000 510Q845 364 922 98L950 0','M-20 482L256 169L240 0','M710 305Q870 220 1040 384','M0 204Q204 188 402 300L458 465']){
      roads+=line(d,'#091720',11)+line(d,'#43505b',3)+line(d,'#c49259',1,'stroke-dasharray="1 9"')
    }
    const bridge=third?'M568 320L651 300M620 222L703 217':second?'M695 64L746 0':path(legs[1])+path(legs[7]);
    const landmarks=third?'M241 475L267 446L259 417L289 375L312 355':second?'M85 541L105 457L68 319L94 192L208 0':[ [960,22.3,962,25.2],[965.6,20.6,967.4,23.2] ].map(b=>path([project(b.slice(0,2)),project(b.slice(2))])).join('');

    return `<defs>
      <clipPath id="shore"><path d="${coast}"/></clipPath>
      <clipPath id="mapbox"><path d="M0 0H1018V550H0Z"/></clipPath>
      <linearGradient id="water" x2="0.42" y2="1"><stop stop-color="#071827"/><stop offset=".55" stop-color="#0c4152"/><stop offset="1" stop-color="#061622"/></linearGradient>
      <radialGradient id="shade"><stop offset=".48" stop-color="#040d17" stop-opacity=".05"/><stop offset="1" stop-color="#020915" stop-opacity=".84"/></radialGradient>
      <linearGradient id="shadeR" x2="0" y2="1"><stop stop-color="#05101d" stop-opacity=".03"/><stop offset=".6" stop-color="#06111e" stop-opacity=".1"/><stop offset="1" stop-color="#06111e"/></linearGradient>
      <filter id="bloom" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
      </defs><g clip-path="url(#mapbox)"><rect width="1020" height="550" fill="url(#water)"/><g opacity=".23">${wakes}</g>
      ${[10,28,47].map(w=>line(coast,'#59bac6',w,'opacity=".08"')).join('')}
      <g clip-path="url(#shore)"><rect width="1020" height="550" fill="#0a1927"/><g transform="rotate(-23 500 270)">${blocks}<g opacity=".5">${lights}</g></g>${roads}${third?forest():''}</g>
      ${line(coast,'#53929b',2)}
      ${line(landmarks,'#8096a2',4)}${line(bridge,'#06101b',16)}${line(bridge,'#ccac8c',12)}${line(bridge,'#16222c',9)}
      ${third?'':line('M680 95l-12 20M765 148l-12 20','#fb774f',5)}
      <rect width="1020" height="550" fill="url(#shade)"/>
      ${third?`
      ${micro(752,53,'BLACK SEA',ice,'middle')}${micro(469,490,'MARMARA',ice,'middle')}
      <g transform="translate(639 311) rotate(-65)">${micro(0,0,'BOSPHORUS',ice,'middle')}</g>
      ${line('M755 152l16 -66 25 64','#ffd288',1,'opacity=".5"')}
      <path d="M748 135L771 86L812 98Z" fill="#ffc15f" opacity=".13"/>
      <circle cx="771" cy="86" r="8" fill="#ffdfac" filter="url(#bloom)"/>`:second?`<g transform="translate(605 438)">${textAt(0,0,'SEA OF MARMARA',18,'#9beaf1','middle','letter-spacing:4px;font-family:Georgia')}</g>
      ${micro(764,32,'GOLDEN HORN',ice)}${micro(305,169,'OLD CITY',gold)}${line('M808 480v7h150v-7',gold,2)}${micro(883,472,'1 KM',gold,'middle')}`:`      <g transform="translate(513 229) rotate(-32)">${textAt(0,0,'BOSPHORUS',18,'#9beaf1','middle','letter-spacing:4px;font-family:Georgia')}</g>
      <path d="M164 423L196 445H227" stroke="#aae2ee" stroke-width="1.4" fill="none"/><g transform="translate(292 450)">${textAt(0,0,'GOLDEN HORN',13,'#aae2ee','middle','letter-spacing:1.4px;font-family:Georgia')}</g>
      <g transform="translate(442 417)"><path d="M-6 6H6L4 -9H-4ZM-8 -9H8L0 -18Z" fill="#ffcc82"/><circle cy="-5" r="2" fill="#fff5ca"/>${line('M-14 9h28M-8 13H8',ice,1.4)}${textAt(0,34,'Maiden’s Tower',15,ice,'middle')}</g>
      ${micro(113,157,'EUROPE','#adc3c9')}${micro(874,363,'ASIA','#adc3c9')}
      ${line('M848 500v7h107v-7',gold,2)}${micro(902,495,'1 KM',gold,'middle')}
`}
      <g transform="translate(950 68)">${micro(0,-26,'N',gold,'middle')}<circle r="21" stroke="#b69767" fill="none"/><path d="M0-21L7 12L0 6L-7 12Z" fill="#edb674"/>${line('M-28 0H-14M14 0H28M0 14V27',gold)}</g>
      ${line('M48 46h33',red,3)}${micro(94,51,third?'NEW BOSPHORUS    /    03':second?'NEW BOSPHORUS    /    02':'NEW BOSPHORUS    /    01')}${titleAt(46,108,third?'The Last Mortal':second?'The Sunken Empire':'Rain District',second?41:44)}
      </g>`;
  }

  const symbols={
    passage:['#85e7b4','M-8 8V-1A8 8 0 0 1 8-1V8H4V-1A4 4 0 0 0-4-1V8ZM-2 8H2','Hidden passage'],
    memory:['#72ceff','M0 4Q-9 3-9-7L-4-3L0-10L4-3L9-7Q9 3 0 4V11M0 10L-6 6M0 9L6 5','Memory'],
    boss:['#ff7568',routeIcons[3],'Boss']
  };
  const keepsakes=['Paper boat','Market token','Conductor’s whistle','Closing order','Tulip pattern','Shore photograph',null,'Station clock','Plane leaf','Silk knot','Bronze scale','Blue lamp','Gold mask',null,'Death certificates','Paper tulip','Seventeen berths','Spliced tape','The contract','Inscribed blade','Paper ticket'];
  function badge(kind,x,y,name){
    const [c,d,label]=symbols[kind];
    return '<g data-mark="'+kind+'" transform="translate('+x+' '+y+')"><title>'+(name||label)+'</title><circle r="14" stroke="'+c+'" fill="#05101e"/>'+line(d,c,2,'class="ink" pathLength="1"')+'</g>';
  }
  // A street cat keeping the traveller company on the current marker.
  const catShape='<path d="M-7 0C-8.4-6-5-11-1-12C4-12 7.4-7 7 0Z"/><circle cx="-1" cy="-15" r="4.7"/><path d="M-5.4-16.6L-5-22.4L-1.7-19.2ZM3.4-16.6L3-22.4L-.3-19.2Z"/>';
  const catTail='M5.5-1.4Q13.5-1.2 12.6-9.5';
  const cat='<g class="cat" transform="translate(37 24) scale(1.38)" aria-hidden="true"><ellipse cx="1" cy=".6" rx="10" ry="1.8" fill="#02060c" opacity=".55"/>'+
    '<g class="ctail" fill="none" stroke-linecap="round"><path d="'+catTail+'" stroke="#86b4c6" stroke-width="3.5" opacity=".7"/><path d="'+catTail+'" stroke="#03070d" stroke-width="2.3"/></g>'+
    '<g fill="#86b4c6" stroke="#9cc9da" stroke-width="1.2" stroke-linejoin="round" opacity=".85">'+catShape+'</g><g fill="#03070d">'+catShape+'</g>'+
    '<g class="ceye" fill="#ffb94d"><ellipse cx="-2.9" cy="-15.2" rx=".95" ry="1.15"/><ellipse cx=".9" cy="-15.2" rx=".95" ry="1.15"/></g></g>';
  const motion='@media(prefers-reduced-motion:no-preference){'+
    '.pulse{transform-box:fill-box;transform-origin:center;animation:apulse 2.6s ease-out infinite backwards}.pulse.b{animation-delay:1.3s}'+
    '@keyframes apulse{from{transform:scale(1);opacity:.8}to{transform:scale(2.15);opacity:0}}'+
    '.sel{animation:aglide .28s cubic-bezier(.2,.8,.2,1)}@keyframes aglide{from{transform:translate(var(--gx,0px),var(--gy,0px))}to{transform:none}}'+
    '.spin{transform-box:fill-box;transform-origin:center;animation:aspin 16s linear infinite}@keyframes aspin{to{transform:rotate(360deg)}}'+
    '.intro .ink{stroke-dasharray:1;animation:aink .8s ease-out backwards}@keyframes aink{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}'+
    '.intro .pin .rim{animation:arim .45s ease-out backwards}@keyframes arim{from{opacity:0}to{opacity:1}}'+
    '.bob{animation:abob 1.4s ease-in-out infinite alternate}@keyframes abob{to{transform:translateY(-3px)}}'+
    '.ctail{transform-box:fill-box;transform-origin:0% 100%;animation:atail 3.2s ease-in-out infinite alternate}@keyframes atail{from{transform:rotate(-8deg)}to{transform:rotate(10deg)}}'+
    '.ceye{transform-box:fill-box;transform-origin:center;animation:ablink 5.4s infinite}@keyframes ablink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}}';
  let shown=-1,opened=null;
  function marksFor(l,i,profile){
    const result=[],token=l.pickups[l.nicheToken],ids=profile.run.ids;
    if(token&&(ids.includes(l.id+'-passage')||ids.includes(token.id)))
      result.push({kind:'passage',x:token.x,y:l.crossings[l.niche].y,label:'Hidden passage'});
    const relic=l.pickups.find(p=>p.kind==='relic');
    if(relic&&profile.album.includes(relic.id))
      result.push({kind:'memory',x:relic.x,y:relic.y,label:keepsakes[i]});
    if(l.bossKind){
      const boss=l.encounters.find(e=>e.kind===l.bossKind);
      result.push({kind:'boss',x:boss.x,y:boss.y,label:({siege:'Siege Engine',nermin:'Nermin',rauf:'Rauf',leyla:'Leyla',kenji:'Kenji',suna:'Suna',sinan:'Sinan',collector:'The Collector',janissary:'Ivory Janissary',cranequeen:'Crimson Crane',basilisk:'Basilisk',emperor:'Immortal Emperor'})[l.bossKind]||'Iron Ferryman'});
    }
    return result;
  }
  // Which skill each street asks for: the order of signatures in sim.js.
  const pick=(list,order)=>order.map(i=>list[i]),asks=[[0,1,0,3,4,5,6],[0,1,2,2,0,5,6]];
  const north={pins,names,stops,legs,routes:pick(routes,asks[0]),routeIcons:pick(routeIcons,asks[0])};
  // North-up peninsula. Local longitude/latitude in thousandths of a degree.
  // 1 km = 150 px at 41 degrees north. The buried connection is fictional.
  const peninsula=([lon,lat])=>[Math.round((lon-915)*12.60),Math.round((22-lat)*16.70)];
  const southStops=[[977.222,15],[984,13],[976.94,5.28],[977.78,8.06],[952.50,4.72],[933.06,-.28],[923.093,-6.648]].map(peninsula);
  const coastII=path([[910,30],[947,30],[957,24],[965,20],[970.6,17.9],[976.2,17.3],[981,17.4],[986,16.8],[986.8,15.5],[985.8,11.2],[985.8,7.4],[984.2,4.7],[980,1.9],[973.8,1.4],[968,1.6],[965,1.25],[961,1.5],[957,.7],[955,-1.4],[951,-2.5],[946,-2.4],[944,-1.8],[941,-2.4],[936,-3.1],[934,-4.2],[930,-6.6],[927,-9.9],[925,-11.4],[920,-12.5],[910,-14]].map(peninsula))+'Z';
  const [gar,palace,square,cistern,rail,forge,keep]=southStops;
  const south={stops:southStops,names:['Sirkeci','Topkapı','Sultanahmet','Yerebatan','Yenikapı','Samatya','Yedikule'],
    pins:[[696,92,-1],[984,250,-1],[984,358,-1],[657,205,-1],[486,350,-1],[289,275,-1],[48,345,1]],
    routeIcons:pick(routeIcons,asks[1]),routes:pick(routes,asks[1]),
    legs:[[gar,[798,131]],[[798,131],peninsula([980.5,12.7]),palace],[palace,[853,189]],[[853,189],[815,228],[787,254],square],[square,[767,270]],[[767,270],[773,240],cistern],[cistern,[767,221]],[[767,221],[699,239],[613,297],[559,302],rail],[rail,[426,283]],[[426,283],[354,304],[298,337],forge],[forge,[194,396]],[[194,396],[143,445],keep],[keep,[91,467]]]};
  function draw(ui,state,profile,selected,input,inspectStreet,play){
    const all=RainLevels.map((l,i)=>marksFor(l,i,profile)),marks=all[selected];
    const pad=input.device==='pad',shortcut=input.mapShortcut?.()??input.keyName('atlas');
    const cur=state.index,l=RainLevels[selected],here=cur===selected,seen=selected<=cur;
    const offset=7*Math.floor(cur/7),{pins,names,stops,legs,routes,routeIcons}=offset===14?last:offset?south:north;
    let s=offset===14?(thirdBase??=chart(false,true)):offset?(secondBase??=chart(true)):(atlasBase??=chart());
    const keep=!!ui.firstElementChild?.dataset?.atlas;

    const {tip,done,location}=itinerary(state,legs,names,offset);
    const course=path(legs.flat());
    s+=line(course,'#051522',9)+line(course,'#c1e6f0',3.4,'stroke-dasharray="5 7"');
    s+=line(done,'#ff9632',9,'filter="url(#bloom)" opacity=".65"')+line(done,gold,4.5,'class="ink" pathLength="1"');
    // Labels and the selectable street emblems sit inland on leader lines.
    // Only the small port rings denote geographic locations.

    // Plates first, then every leader, then the lettering: no line crosses a name.
    pins.forEach(([px,py,dir],i)=>{
      const n=RainLevels[i+offset].name.length,w=34+n*(n>17?8:n>16?8.4:n>14?9:10.6);
      s+='<rect x="'+(px+(dir>0?20:-20-w))+'" y="'+(py-27)+'" width="'+w+'" height="54" rx="7" fill="#061425" opacity=".81"/>';
    });
    stops.forEach(([x,y],i)=>{
      const [px,py]=pins[i],now=i+offset===cur,c=now?milk:i+offset<cur?gold:'#bfd4df';
      const leader='M'+px+' '+py+(offset===14?'':offset?['','V150','V318'][i]||'':['','V328H232','','','V140'][i]||'')+'L'+x+' '+y;
      s+=line(leader,'#041323',4)+line(leader,now?'#ff6c59':c,1.5);
    });
    stops.forEach(([x,y],i)=>{
      const [px,py,dir]=pins[i],on=i+offset===selected,now=i+offset===cur,c=now?milk:i+offset<cur?gold:'#bfd4df',label=RainLevels[i+offset].name;
      const anchor=dir<0?'end':'start',lx=dir*39;
      s+='<circle cx="'+x+'" cy="'+y+'" r="6" fill="#071820" stroke="'+c+'" stroke-width="3"/>';
      const letters='font-weight:700;paint-order:stroke;stroke:#061321;stroke-width:6px';
      s+='<g class="pin" data-pin="'+(i+offset)+'" transform="translate('+px+' '+py+')" role="button" aria-label="'+label+' · '+names[i]+'">'+
       '<rect x="'+(dir>0?20:-198)+'" y="-27" width="178" height="54" fill="transparent"/>'+
       (on?'<g class="sel"><circle r="33" fill="none" stroke="'+(now?red:gold)+'" stroke-width="2"/><circle class="spin" r="29" fill="none" stroke="'+milk+'" stroke-dasharray="1 7"/></g>':'')+
       '<circle class="rim" r="23" fill="'+(now?'#ba202d':'#081624')+'" stroke="'+c+'" stroke-width="2" style="animation-delay:'+(i*.07).toFixed(2)+'s"/>'+line(routeIcons[i],c,2,'class="ink" pathLength="1" style="animation-delay:'+(.12+i*.07).toFixed(2)+'s"')+
       all[i+offset].map((m,j)=>badge(m.kind,dir*(53+j*33),offset===14?(i===0||i===5||i===6?-42:41):offset?(i===3?-42:39):i===1||i===2?-42:42,m.label)).join('')+
       textAt(lx,-4,label,label.length>17?14:label.length>16?15:label.length>14?16:19,on?milk:c,anchor,letters)+
       textAt(lx,17,names[i].toLocaleUpperCase('tr-TR'),14,on?gold:ice,anchor,'letter-spacing:1.5px;font-weight:600')+
       (now?'<g transform="translate(-38 -58)">'+cat+'</g>':'')+'</g>'
    });
    s+='<g transform="translate('+tip.join(' ')+')" pointer-events="none"><title>YOU ARE HERE</title><circle class="pulse" r="13" fill="none" stroke="#ff6144" stroke-width="3"/><circle r="11" fill="#e5372d" stroke="#fff7cf" stroke-width="2.7"/><circle r="4" fill="#fff8db"/></g>';
    s+='<circle cx="467" cy="509" r="7" fill="#e5372d" stroke="#fff7cf" stroke-width="2"/>'+micro(486,515,'NOW',milk)+textAt(534,515,location,20,gold,'start','font-weight:bold');
    s+=line('M48 510h38',gold,4)+micro(98,515,'TRAVELLED',milk)+line('M261 510h40',muted,3,'stroke-dasharray="6 6"')+micro(312,515,'AHEAD',muted);
    s+='<image x="1018" y="0" width="422" height="268" preserveAspectRatio="xMidYMid slice" href="'+photos[selected]+'"/><rect x="1018" width="422" height="268" fill="url(#shadeR)"/>'+line('M1018 0V550','#6c6457')+
     micro(1054,267,'STREET  0'+(selected-offset+1)+'   /   07')+titleAt(1051,316,l.name,l.name.length>16?29:41)+textAt(1054,350,l.subtitle,Math.min(20,654/l.subtitle.length),'#c9d9df')+line('M1054 370H1404','#3a4856')+
     '<circle cx="1062" cy="396" r="6" fill="'+(here?red:seen?gold:muted)+'"/>'+micro(1082,402,here?'YOU ARE HERE':seen?'CLEARED':'UP AHEAD',here?'#ff7965':seen?gold:muted);
    const goal=l.bossKind&&!state.cleared?'Next  /  Boss arena':'Next  /  Street exit';
    const stamped=profile.run.ids.includes('rain-'+selected+'-flair');
    s+=micro(1403,402,stamped?'BONUS EARNED':selected<cur?'BONUS MISSED':'BONUS  +1',stamped?ice:selected<cur?muted:gold,'end');
    s+=textAt(1054,434,here?goal:seen?'Street completed':l.bossKind?'Boss arena':'Open street',20);
    const defeated=selected<cur||(here&&state.cleared);
    marks.forEach((m,j)=>{
      const y=463+j*32;
      s+=badge(m.kind,1067,y,m.label)+textAt(1091,y+6,m.label+(m.kind==='boss'&&defeated?'  ·  Defeated':''),18,symbols[m.kind][0]);
    });
    s+=line('M0 550H1440M48 744H1392','#384757')+micro(48,587,'0'+(selected-offset+1)+'   /   '+l.name.toUpperCase())+micro(1052,587,'STREET EXIT',gold)+micro(1282,587,'TETHER',ice);
    s+=badge('passage',492,581)+micro(515,587,'PASSAGE',symbols.passage[0])+badge('memory',680,581)+micro(703,587,'MEMORY',symbols.memory[0])+badge('boss',853,581)+micro(875,587,'BOSS',symbols.boss[0]);
    function exitIcon(x,y){return '<g transform="translate('+x+' '+y+')">'+line('M4 -6V-10H-8V10H4V6M-3 0H11M7 -4L11 0L7 4',gold,2)+'</g>'}
    s+=exitIcon(1031,582)+line('M1259 574l7 7-7 7-7-7Z',ice,2);
    // Tall streets are drawn smaller, so the whole climb fits the strip.
    const ys=l.platforms.map(p=>p.y),top=Math.min(120,...ys),deep=Math.max(560,...ys);
    const rise=Math.min(.212,102/(deep-top)),X=x=>50+1338*x/l.width,Y=y=>725-(deep-y)*rise;
    const aid=window.RainSignal?.stages?.[selected];
    if(aid){
      const b=l.works?.stage||l.platforms.find(p=>!p.thin&&p.x===aid[0]);
      const sx=X((b?.x??aid[0])+(b?.w||0)*.5),rescued=profile.run.ids.includes('rain-'+selected+'-rescue');
      const col=rescued?ice:milk;
      const paper=(x,y)=>'<g transform="translate('+x+' '+y+')"><path d="M-15 -4L-9 7H9L15 -4L0 1Z M-7 -2L0 -9L7 -2" fill="#051f2e" stroke="'+col+'" stroke-width="2"/></g>';
      s+='<path d="M1041 195h270l-9 42h-270Z" fill="#051220e6"/>'+paper(1067,216)+micro(1092,222,rescued?'NAME RECOVERED':aid[2].toUpperCase(),col);
      s+=line('M'+sx+' 636V730',col,1.25,'stroke-dasharray="3 5"')+paper(sx,635);
    }
    for(const p of l.platforms){
      const x=X(p.x),y=Y(p.y),w=p.w*1338/l.width;
      if(!p.thin)s+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+Math.max(0,730-y)+'" fill="#142836"/>';
      s+=line('M'+x+' '+y+'h'+w,p.thin?'#598891':'#90aaba',p.thin?2:3)
    }
    for(const [i,p] of l.crossings.entries()){
      if(i===l.niche&&!marks.some(m=>m.kind==='passage'))continue;
      const b=here?state.rides[i]:p;
      if(b.kind==='bridge'&&(!here||b.goneUntil>state.time))continue;
      s+=line('M'+X(b.x)+' '+Y(b.y)+'h'+b.w*1338/l.width,i===l.niche?symbols.passage[0]:'#538594',3);
    }
    for(const h of l.hooks)s+=line('M'+X(h.x)+' '+Y(h.y)+'l5 5-5 5-5-5Z',ice,1.7);
    s+=exitIcon(X(l.exit.x),Y(l.exit.y)-11);
    for(const m of marks){
      const x=X(m.x);
      s+=line('M'+x+' 626V'+Math.max(627,Y(m.y)),symbols[m.kind][0],1.5,'stroke-dasharray="3 3"')+badge(m.kind,x,613,m.label);
    }
    if(here){
      const x=X(Math.max(0,Math.min(l.width,state.p.x))),y=Math.min(710,Y(state.p.y));
      s+=line('M'+x+' '+(y+3)+'V729',red,1.5)+'<path class="bob" d="M'+x+' '+(y+4)+'l-10 15h20Z" fill="'+red+'" stroke="#ffdfad" stroke-width="1.6"/>'
    }
    s+=micro(48,785,pad?'D-PAD':'←  →',gold)+micro(137,785,'INSPECT STREET',milk)+(pad?'':micro(429,785,'HOME',gold)+micro(500,785,'MY LOCATION',milk))+ '<g class="pin" data-pin="exit"><rect x="1114" y="749" width="290" height="60" fill="transparent"/>'+micro(1254,785,pad?'B':shortcut?shortcut.toUpperCase()+' / ESC':'ESC',gold,'end')+micro(1280,785,'RESUME',milk)+'</g>';
    // The route tip changes with the inspected street, not the current one.
    s+='<g transform="translate(725,779)" stroke="'+(stamped?ice:gold)+'" stroke-width="1.7" fill="none"><path d="'+(stamped?'M-9 0L-3 6L10-8':routeIcons[selected-offset])+'"/></g>'+
      textAt(751,785,routes[selected-offset],17,milk);
    ui.innerHTML='<svg viewBox="0 0 1440 810" style="background:#06111e;width:100%;height:100%;display:block" xmlns="http://www.w3.org/2000/svg"><style>.pin{cursor:pointer}.pin:hover .rim{stroke:white;stroke-width:4px}.pin:hover text{fill:white}'+motion+'</style>'+s+'</svg>';
    // Presentation only: first opening inks the marks in; later the ring glides from the last stop.
    const svg=ui.firstElementChild,was=opened===svg?.parentNode&&keep?shown:-1;
    if(svg?.classList){
      if(!keep)svg.classList.add('intro');
      const ring=svg.querySelector('.sel');
      if(ring&&was>=0&&was!==selected){
        ring.style.setProperty('--gx',(pins[was%7][0]-pins[selected%7][0])+'px');
        ring.style.setProperty('--gy',(pins[was%7][1]-pins[selected%7][1])+'px');
      }
      svg.dataset.atlas='1';opened=svg.parentNode;
    }
    shown=selected;
    for(const pin of ui.querySelectorAll('[data-pin]'))pin.onclick=()=>pin.dataset.pin==='exit'?play():inspectStreet(+pin.dataset.pin)
  }
  // The same seven seals as on the map, punched into the brass ticket
  // from the opening story. No additional save or unlock state.
  function ticket(ids,offset=0){
    const earned=routeIcons.map((_,i)=>ids.includes('rain-'+(i+offset)+'-flair'));
    const count=earned.filter(Boolean).length;
    const edge='M5 2H474L478 6V26Q464 36 478 46V66L474 70H5L2 66V46Q16 36 2 26V6Z';
    let s='<svg class="fare" viewBox="0 0 480 72" role="img" aria-label="'+count+' of 7 street tricks">'+
       '<style>@media(prefers-reduced-motion:no-preference){.fare .pring{transform-box:fill-box;transform-origin:center;animation:pring .5s ease-out both}@keyframes pring{0%{opacity:0;transform:scale(.9)}30%{opacity:.95}100%{opacity:0;transform:scale(1.75)}}}</style>'+
      '<defs><linearGradient id="brass" x2=".94" y2=".23"><stop stop-color="#d9a965"/><stop offset=".36" stop-color="#ffe2a3"/><stop offset=".63" stop-color="#edc282"/><stop offset="1" stop-color="#c5924e"/></linearGradient></defs>'+
      '<path d="'+edge+'" fill="url(#brass)" stroke="#ffe3ad" stroke-width="1.1"/>';
    for(let i=0;i<9;i++)s+=line('M22 '+(43+i*2.4)+'q60 -29 111 -6t105 -1t105 2t111 -6','#916037',.65,'opacity=".27"');
    s+=line('M15 21V8H465V21M15 51V64H465V51','#8c5626',1)+
       line('M111 4V69','#704226',1.5,'stroke-dasharray="2 4"')+
       textAt(61,30,'TRICKS',13,'#54321f','middle','font: 800 13px monospace;letter-spacing:2px')+
       textAt(61,54,count+' / 7',21,'#43251c','middle','font-weight:bold');
    for(let i=0;i<7;i++){
      const hit=earned[i],col=hit?'#802722':'#826442';
      s+='<g transform="translate('+(144+i*49)+',36) rotate('+(hit?[-7,4,-3,5,-6,2,-4][i]:0)+')"><g'+(hit?' class="punched" style="animation-delay:'+i*.073+'s"':'')+'>'+
        '<circle r="18" fill="'+(hit?'#932c21':'none')+'" stroke="'+col+'" stroke-width="1.4" '+(hit?'':'stroke-dasharray="3 3"')+'/>'+
        (hit?'<circle r="16.2" fill="none" stroke="#edc58d" stroke-width=".9"/>':'')+
        line((offset===14?last:offset?south:north).routeIcons[i],hit?'#ffe8b2':col,hit?1.95:1.4)+'</g>'+
        (hit?'<circle class="pring" r="18" fill="none" stroke="#fff3d2" stroke-width="1.6" opacity="0" style="animation-delay:'+(.16+i*.073).toFixed(3)+'s"/>':'')+'</g>';
    }
    return s+'</svg>';
  }
  const lastNames=['Kara Surları','Balat','Haliç Tersaneleri','İstiklal','Levent','Belgrad Ormanı','Rumeli Feneri'];
  const lastRoutes=['Break two walls with one ram.','Wake Cut two arms at once.','Shoot both ports on the first salvo.','Hit only Leyla on the first three broadcasts.','Break two posts in one recording.','Lure two charges to different pipes.','Spare every reserve body.'];
  // This is a transit chart. Enlarge the Old City to show the short walks,
  // compress the long M2 ride and keep the north bank on the correct side.
  const channel='M-30 -50L95 15 153 13 197 37 260 52 305 49 400 83 484 84 517 69 572 74 610 52 667 49 701 66 729 61 776 85 752 128 735 129 691 157 675 196 620 211 630 232 607 252 590 285 566 291 578 316 554 352 502 369 464 401 404 374 365 367 297 336 270 321 300 353 340 384 415 411 442 430 447 459 391 463 368 481 312 474 266 488 160 486 -30 563Z M1020 142L934 149 876 116 819 146 781 164 775 200 709 214 679 254 686 288 646 309 638 355 581 387 563 440 576 461 649 481 691 492 751 556 1050 581Z';
  function forest(){
    let out='<path d="M120 -50H980L746 166 613 210 501 207 393 284 281 260 167 157Z" fill="#123134" opacity=".92"/>';
    for(let i=0;i<22;i++)out+=line('M'+(214+i*6)+' 24q-30 69 90 116t190 6t174 -30','#6eab8a',1,'opacity=".22"');
    return out;
  }
  const lastLegs=[
    [[249,476],[267,446],[259,417],[289,375]],[[289,375],[306,369],[325,379]],
    [[325,379],[352,397]],[[352,397],[364,373],[359,354]],
    [[359,354],[395,349]],[[395,349],[433,353],[448,343]],
    [[448,343],[474,324]],[[474,324],[487,294],[522,265]],
    [[522,265],[536,238]],[[536,238],[525,192],[473,162]],
    [[473,162],[439,127]],[[439,127],[550,106],[617,73],[677,76]],
    [[677,76],[720,92],[771,86]]];
  const last={names:lastNames,routes:lastRoutes,legs:lastLegs,
    stops:[[263,432],[335,386],[383,350],[461,333],[530,252],[451,138],[771,86]],
    pins:[[222,436,-1],[222,307,-1],[281,188,-1],[705,434,1],[744,287,1],[484,138,1],[731,173,1]],
    routeIcons:['M-15 8H-4V-5H-15M4 -7V9H14V-6M-5 -12L-1 -4L-6 1L1 6L-3 13','M-15 5C3 -23 2 18 14 -5M-12 13L10 -9M5 -10L13 -13L10 -5','M-14 10L-9 -4L8 -10L12 -3L-5 5Z M-8 3L-2 11M-11 11H9','M-9 3V-7Q0 -17 9 -7V3Q0 15 -9 3ZM-14 0Q0 21 14 0M0 10V15','M-13 -11V11L-3 7V-7ZM3 -7V7L13 11V-11ZM-9 -1H9','M-12 12V-8H-5V12M1 10V-13H8V10M-15 -2H-2M-1 -6H12','M-13 9L-4 -8L3 9Z M2 -11L13 -5L7 7M-4 -3L8 -12']};
  for(let i=14;i<=20;i++)photos[i]='rain/art/mortal-'+i+'.webp';
  window.RainAtlas={draw,ticket,info:i=>i>=14?{name:lastNames[i-14],photo:photos[i],hint:lastRoutes[i-14]}:({name:(i<7?names:south.names)[i%7],photo:photos[i],hint:(i<7?north:south).routes[i%7]})};
})();
